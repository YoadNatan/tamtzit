// Files with weights' part of the e2e mock (phase 1C, docs/study/weights.md;
// section WT 1, VITE_STUDY_WEIGHTS). The shared mock loads it for every
// script, so a build with the flag finds section WT's RPCs in any flow. It
// plays supabase/study-schema.sql's section WT over the exams mock's files
// (mocks/exams.cjs), the practice mock's points, requests and answers
// (mocks/practice.cjs) and the sets mock (mocks/sets.cjs):
//   - rpc/study_lecture_sources: the lecture's course files, newest first (at
//     most 40): read, being read, or uploading for a day; each with its items,
//     weight (null: by its kind), hidden and, once read (linking or ready),
//     the lecture's points its items mention, matched by the English words of
//     study_private.wt_tokens (the stop words read from the SQL itself)
//   - rpc/study_exam_weight_set: a file's weight for the group, the kind's own
//     stored as null ('bad weight', 'file not found')
//   - rpc/study_qset_sources: "נכתב לפי", the files of the set's first request
//     in their order (the title the file has now; the snapshot's and gone once
//     it is deleted), then the pasted text (kind 'text') when the request has one
//   - rpc/study_my_choices: the caller's latest answer per question (dont_know:
//     no option, options or number)
//   - rpc/study_exam_heat: per lecture part, the read files' items that ask
//     about it and Σ weight × share (hidden files are not counted)
//   - rpc/study_request_sources_set: the server's ('forbidden' from a phone)
//   - POST /api/study/ai {op:"questions", action:"create"} with options.sources,
//     as server/study/practice2.ts checks them before mocks/practice.cjs makes
//     the request (apiGuard): at most 6 {exam, weight}, each named once (400
//     "bad sources"), section WT (503 "schema"), each a file of the lecture's
//     course (400 "bad sources") and read (409 "source not ready"). The
//     request's snapshot [{exam, kind, title, weight}] is kept for it, as
//     study_request_sources_set keeps it.
// Records and helpers, on db.weightsMock: calls (every RPC: fn, who, body),
// creates (each create with sources: who, lectureId, sources, request id),
// refusals, weights (each study_exam_weight_set), snaps (request id →
// snapshot), sourcesOf(lectureId) (what study_lecture_sources answers) and
// tokens(text) (study_private.wt_tokens).
const fs = require("fs");
const path = require("path");
const { ensure, keyOf } = require("./courses.cjs");

const SQL = fs.readFileSync(path.join(__dirname, "..", "..", "..", "supabase", "study-schema.sql"), "utf8");
/** study_private.wt_stop(), read from the SQL so the mock and the database match words alike. */
const STOP = (() => {
  const m = /function study_private\.wt_stop\(\)[\s\S]*?select array\[([\s\S]*?)\]::text\[\]/.exec(SQL);
  if (!m) throw new Error("mocks/weights.cjs: study_private.wt_stop() is not in supabase/study-schema.sql");
  return new Set([...m[1].replace(/--[^\n]*/g, "").matchAll(/'([^']*)'/g)].map((x) => x[1]));
})();
const WEIGHTS = ["low", "regular", "high"];
const VALUE = { low: 0.5, regular: 1, high: 3 };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FNS = ["study_lecture_sources", "study_exam_weight_set", "study_qset_sources", "study_my_choices", "study_exam_heat", "study_request_sources_set"];
const hex = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const byNewest = (a, b) => (a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? 1 : -1);

/** study_private.wt_tokens: the English words, lower case, a plural made singular, 3+ characters, not a number, not a stop word; distinct, in order. */
function tokens(text) {
  const out = new Set();
  for (const t of String(text ?? "").toLowerCase().split(/[^a-z0-9]+/)) {
    let w = t;
    if (w.length >= 5 && /ies$/.test(w)) w = `${w.slice(0, -3)}y`;
    else if (w.length >= 6 && /(us|ss|x|ch|sh)es$/.test(w)) w = w.slice(0, -2);
    else if (w.length >= 5 && /s$/.test(w) && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
    if (w.length >= 3 && !/^[0-9]+$/.test(w) && !STOP.has(w)) out.add(w);
  }
  return [...out].sort();
}
/** study_private.wt_item_tokens: an item's topic, case, question and options. */
const itemTokens = (q) => tokens([q.topic, q.vignette, q.question, Array.isArray(q.options) ? q.options.join(" ") : null].filter((x) => x !== null && x !== undefined).join(" "));
/** study_private.wt_weight: high 3, regular 1, low 0.5; null by the kind (an exam high, a practice file regular). */
const weightOf = (kind, weight) => VALUE[weight ?? (kind === "exam" ? "high" : "regular")] ?? 1;
const kindOf = (e) => e.kind ?? "exam";
const isRead = (e) => e.status === "linking" || e.status === "ready";
const itemsOf = (db, e) => (db.practice?.questions ?? []).filter((q) => q.exam_id === e.id && q.source === "exam" && !q.retired_at);
const nowMs = (db) => Date.now() + (db.examsMock?.offset ?? 0);

/** study_lecture_sources(p_lecture), for a member of the lecture's group (null: not found). */
function sourcesOf(db, lectureId) {
  const l = db.lectures.find((x) => x.id === lectureId && !x.deleted_at);
  if (!l) return null;
  const k = keyOf(l.course);
  if (!k) return { course_id: null, course: "", files: [] };
  if (db.coursesMock) ensure(db);
  const course = db.coursesMock?.rows.find((r) => r.group_id === l.group_id && r.name_key === k && !r.deleted_at) ?? null;
  const day = nowMs(db) - 86_400_000;
  const files = (db.examsMock?.exams ?? [])
    .filter((e) => e.group_id === l.group_id && !e.deleted_at && keyOf(e.course) === k && (["reading", "linking", "ready"].includes(e.status) || (e.status === "uploading" && Date.parse(e.created_at) > day)))
    .sort(byNewest)
    .slice(0, 40);
  const points = (db.practice?.points ?? []).filter((p) => p.lecture_id === lectureId).map((p) => ({ id: p.id, toks: tokens(p.subject) }));
  return {
    course_id: course?.id ?? null,
    course: String(l.course ?? "").trim(),
    files: files.map((e) => {
      const items = itemsOf(db, e);
      let hit = null;
      if (isRead(e)) {
        const words = new Set(items.flatMap(itemTokens));
        hit = points.filter((p) => p.toks.some((t) => words.has(t))).map((p) => p.id).sort();
      }
      return {
        id: e.id, kind: kindOf(e), title: e.title, year: e.year ?? null, moed: e.moed ?? null, status: e.status, items: items.length, weight: e.weight ?? null,
        hidden: Boolean(e.hide_from_profile), lecture_id: e.lecture_id ?? null, created_at: e.created_at, points: hit,
      };
    }),
  };
}

/** study_exam_heat(p_group, p_lectures): per lecture part, the distinct items of the read, counted files that ask about it, and Σ weight × items / the file's items. */
function heatOf(db, lectureIds) {
  const lec = db.lectures.filter((l) => lectureIds.includes(l.id) && l.group_id === db.group.id && !l.deleted_at && keyOf(l.course)).map((l) => ({ id: l.id, ck: keyOf(l.course) }));
  const keys = new Set(lec.map((l) => l.ck));
  const files = (db.examsMock?.exams ?? [])
    .filter((e) => e.group_id === db.group.id && !e.deleted_at && !e.hide_from_profile && isRead(e) && keys.has(keyOf(e.course)))
    .map((e) => ({ id: e.id, kind: kindOf(e), w: weightOf(kindOf(e), e.weight ?? null), ck: keyOf(e.course), items: itemsOf(db, e).map((q) => ({ id: q.id, toks: new Set(itemTokens(q)) })) }));
  const pts = (db.practice?.points ?? []).flatMap((p) => {
    const l = lec.find((x) => x.id === p.lecture_id);
    return l ? [{ lecture_id: p.lecture_id, part_idx: p.part_idx, ck: l.ck, toks: tokens(p.subject) }] : [];
  });
  const rows = new Map();
  for (const f of files) {
    if (!f.items.length) continue;
    for (const q of f.items) {
      const parts = new Set(pts.filter((p) => p.ck === f.ck && p.toks.some((t) => q.toks.has(t))).map((p) => `${p.lecture_id}|${p.part_idx}`));
      for (const key of parts) {
        const r = rows.get(key) ?? { items: new Set(), heat: 0, exam: false };
        r.items.add(q.id);
        r.heat += f.w / f.items.length;
        r.exam = r.exam || f.kind === "exam";
        rows.set(key, r);
      }
    }
  }
  return [...rows.entries()]
    .map(([key, r]) => {
      const [lecture_id, part] = key.split("|");
      return { lecture_id, part_idx: Number(part), items: r.items.size, heat: Math.round(r.heat * 1000) / 1000, exam: r.exam };
    })
    .sort((a, b) => b.heat - a.heat || (a.lecture_id < b.lecture_id ? -1 : a.lecture_id > b.lecture_id ? 1 : a.part_idx - b.part_idx));
}

module.exports = {
  tokens,
  sourcesOf,
  heatOf,
  STOP,
  seed(db) {
    const W = { calls: [], creates: [], refusals: [], weights: [], snaps: new Map() };
    W.tokens = tokens;
    W.sourcesOf = (lectureId) => sourcesOf(db, lectureId);
    W.heatOf = (lectureIds) => heatOf(db, lectureIds);
    db.weightsMock = W;
  },

  async rest({ method, path: p, body, who, db, json: reply, refuse: deny, check }) {
    const W = db.weightsMock;
    if (!W) return undefined;
    const m = /^\/rest\/v1\/rpc\/(study_[a-z_]+)$/.exec(p);
    if (!m || !FNS.includes(m[1])) return undefined;
    const json = async (b, s) => (await reply(b, s), true);
    const refuse = async (msg, s) => (await deny(msg, s), true);
    const fn = m[1];
    // Without section WT the functions are not there (PostgREST's answer for a missing function).
    if (!(Number(db.schema?.WT ?? 0) >= 1)) return json({ code: "PGRST202", details: null, hint: null, message: `Could not find the function public.${fn}` }, 404);
    check.rpc(fn, body, `${method} ${p}`);
    const me = who?.id ?? null;
    W.calls.push({ fn, who: me, body });
    const member = Boolean(me && db.members.some((x) => x.user_id === me));
    const P = db.practice;
    const M = db.examsMock;
    const Q = db.qsetsMock;
    const b = body ?? {};

    switch (fn) {
      case "study_lecture_sources": {
        if (!me) return refuse("not signed in");
        const got = member ? sourcesOf(db, b.p_lecture) : null;
        return got ? json(got) : refuse("lecture not found");
      }
      case "study_exam_weight_set": {
        if (!me) return refuse("not signed in");
        const w = b.p_weight ?? null;
        if (w !== null && !WEIGHTS.includes(w)) return refuse("bad weight");
        const e = M?.exams.find((x) => x.id === b.p_exam);
        if (!e || e.deleted_at || !member || e.group_id !== db.group.id) return refuse("file not found");
        const def = kindOf(e) === "exam" ? "high" : "regular";
        e.weight = w === def ? null : w;
        W.weights.push({ exam: e.id, weight: w, stored: e.weight, who: me });
        return json(w ?? def);
      }
      case "study_qset_sources": {
        if (!me) return refuse("not signed in");
        const s = Q?.sets.find((x) => x.id === b.p_set && !x.deleted_at);
        if (!s || !member) return refuse("set not found");
        const first = Q.links
          .filter((l) => l.set_id === s.id)
          .map((l) => (P?.qrequests ?? []).find((r) => r.id === l.request_id))
          .filter(Boolean)
          .sort((x, y) => (x.created_at === y.created_at ? (x.id < y.id ? -1 : 1) : x.created_at < y.created_at ? -1 : 1))[0];
        if (!first) return json([]);
        const snap = first.sources !== undefined ? first.sources : (W.snaps.get(first.id) ?? null);
        const rows = (Array.isArray(snap) ? snap : []).map((v) => {
          const e = M?.exams.find((x) => x.id === v.exam && !x.deleted_at);
          return { exam_id: v.exam, kind: v.kind ?? "exam", title: e?.title ?? v.title ?? "", weight: v.weight ?? "regular", gone: !e };
        });
        if (String(first.style_note ?? "").trim()) rows.push({ exam_id: null, kind: "text", title: "", weight: "regular", gone: false });
        return json(rows);
      }
      case "study_my_choices": {
        // Security invoker: the caller's own rows only, none for nobody or more than 400 questions.
        const ids = Array.isArray(b.p_questions) ? b.p_questions : [];
        if (!me || ids.length > 400) return json([]);
        const want = new Set(ids);
        const latest = new Map();
        for (const a of P?.answers ?? []) {
          if (a.user_id !== me || !want.has(a.question_id)) continue;
          const was = latest.get(a.question_id);
          if (!was || a.answered_at > was.answered_at || (a.answered_at === was.answered_at && String(a.id ?? "") > String(was.id ?? ""))) latest.set(a.question_id, a);
        }
        return json(
          [...latest.values()].map((a) => {
            const choice = a.choice ?? null;
            const choices = a.choices ?? null;
            const value = a.value ?? null;
            return { question_id: a.question_id, choice, choices, value, correct: Boolean(a.correct), dont_know: choice === null && choices === null && value === null, answered_at: a.answered_at };
          }),
        );
      }
      case "study_exam_heat": {
        if (!me) return refuse("not signed in");
        if (!member || b.p_group !== db.group.id) return refuse("group not found");
        const ids = Array.isArray(b.p_lectures) ? b.p_lectures : [];
        if (ids.length > 60) return refuse("too many lectures");
        return json(heatOf(db, ids));
      }
      case "study_request_sources_set":
        // The server's alone (its key); a member's token without it is refused.
        return refuse("forbidden");
    }
    return undefined;
  },

  /** "create" with options.sources: the server's checks (sourcesBoost) before mocks/practice.cjs makes the request, and its snapshot after. */
  async apiGuard(req, res, db, body) {
    if (!body || body.op !== "questions" || body.action !== "create" || !body.options || body.options.sources === undefined || body.options.sources === null) return undefined;
    if (new URL(req.url, "http://x").pathname !== "/api/study/ai" || req.method !== "POST") return undefined;
    const W = db.weightsMock;
    const P = db.practice;
    if (!W || !P) return undefined;
    const t = /^Bearer tok-(\d+)$/.exec(req.headers.authorization || "");
    const me = t ? `${t[1].padStart(8, "0")}-0000-4000-8000-${t[1].padStart(12, "0")}` : null;
    if (!me || !db.members.some((x) => x.user_id === me)) return undefined; // the practice mock answers "not signed in"
    const lectureId = String(body.lectureId || "").toLowerCase();
    const list = body.options.sources;
    const send = (error, status) => {
      W.refusals.push({ who: me, lectureId, sources: list, error });
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify({ error }));
      return true;
    };
    // readOptions (shared/study/practice2.ts): at most 6, each {exam: uuid, weight}, each file once.
    if (!Array.isArray(list) || list.length > 6) return send("bad sources", 400);
    const seen = new Set();
    for (const x of list) {
      const exam = typeof x?.exam === "string" ? x.exam.toLowerCase() : "";
      if (!UUID.test(exam) || !WEIGHTS.includes(x?.weight) || seen.has(exam)) return send("bad sources", 400);
      seen.add(exam);
    }
    if (!(Number(db.schema?.WT ?? 0) >= 1)) return send("schema", 503);
    let snap = [];
    if (list.length) {
      const got = sourcesOf(db, lectureId);
      if (!got) return undefined; // the practice mock answers "lecture not found"
      for (const x of list) {
        const f = got.files.find((y) => y.id === x.exam.toLowerCase());
        if (!f) return send("bad sources", 400);
        if (!isRead(f)) return send("source not ready", 409);
      }
      snap = list.map((x) => {
        const e = db.examsMock.exams.find((y) => y.id === x.exam.toLowerCase());
        return { exam: e.id, kind: kindOf(e), title: e.title, weight: x.weight };
      });
    }
    // The request the practice mock makes next (its ids count up); study_request_sources_set keeps the snapshot on it.
    const request = hex("ae000000", (P.seq?.request ?? 0) + 1);
    W.snaps.set(request, snap);
    W.creates.push({ who: me, lectureId, sources: list, request, at: Date.now() });
    return undefined;
  },
};
