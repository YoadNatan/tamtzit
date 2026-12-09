// הדוקטור's part of the e2e mock (docs/study/doctor.md; section DR 1 and op
// "chat" of /api/study/ai). The shared mock loads it for every script, and it
// answers nothing a build without VITE_STUDY_DOCTOR asks. It plays the SQL of
// part 15 (supabase/parts/15.sql) and server/study/chat.ts, with synthetic
// answers about the fixture lecture (no course material, no model):
//   - GET study_doctor_chats, study_doctor_messages, study_doctor_prefs: the
//     caller's own rows only (the owner's RLS); DELETE study_doctor_chats their
//     own (its messages and quick keys go with it). Nobody inserts or updates
//     them: the base mock's grants refuse that and record it;
//   - GET study_qsets: the group's sets, not deleted, with the query's
//     filters (the picker asks for the ready ones; the chips' words read
//     them too; mocks/sets.cjs plays the shelf's functions);
//   - rpc/study_doctor_pin, _prefs_set, _memory, _forget, _questions (the key
//     only of questions the caller answered, none an open live quiz holds:
//     db.practice.inQuiz), _quick_answer (the key only once answered: 'bad
//     choice' without a choice), and study_my_uses_today for p_kind 'chat';
//     the server's own functions (_room, _open, _add, _quick_key, _question)
//     are never the phone's: a call is kept in problems;
//   - POST /api/study/ai {op:"chat"}: the body checked as readChatInput does
//     (ids only, 400 "bad input"); the refusals before anything is stored
//     (403 off, 402 chat_line, 409 not answered or no questions, 429
//     daily_limit); then U+200B and the lines chat, ctx (the chips in the
//     server's words), q (a question in תרגול: the bank's first, with no model
//     call and nothing counted, else a quick one whose key stays here), a…
//     (the answer in pieces, tagged [ש' n] or [הרצאה n · ש' m]) and done
//     (follow-ups, the day's messages left). A stream the phone stops keeps
//     what was written, with stop "aborted".
// Levers, on db.doctor:
//   on         the switch (false: 403 off)
//   monthUsd   the chat's spend this month; cap (the month's cap, $80 since
//              8 Dec 2026: no line of its own): 402 chat_line
//   used       Map user id -> messages counted today (no count a day since
//              8 Dec 2026: left is null, never 429 daily_limit)
//   refuse     [status, code] once: the next message is refused so
//   pace       ms between an answer's pieces; pieces: the answer's pieces
//              for the next message (else written from the mode and the chips)
//   plan       the exam date the memory shows ('plan'), or null
//   noBank     true: "שאלה הבאה" never takes a bank question (a quick one)
//   calls      every op body (who, status); lines every streamed line;
//              rpcs every member function (fn, who, body); problems
const now = () => new Date().toISOString();
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const hex = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODES = ["practice", "explain", "deep"];
const LEVELS = ["basic", "normal", "advanced"];
const LETTERS = ["א", "ב", "ג", "ד", "ה", "ו"];
const DAILY = null; // no count a day since 8 Dec 2026 (server/study/budget.ts)
const TABLES = ["study_doctor_chats", "study_doctor_messages", "study_doctor_prefs"];
const MEMBER_FNS = ["study_doctor_pin", "study_doctor_prefs_set", "study_doctor_memory", "study_doctor_forget", "study_doctor_questions", "study_doctor_quick_answer"];
const SERVER_FNS = ["study_doctor_room", "study_doctor_open", "study_doctor_add", "study_doctor_quick_key", "study_doctor_question"];
const chars = (s) => [...s].length;
const cut = (s, n) => (chars(s) > n ? [...s].slice(0, n - 1).join("") + "…" : s);
const countLabel = (n) => (n === 1 ? "שאלה אחת" : `${n} שאלות`);
const stemLabel = (s) => cut(String(s).replace(/\s+/g, " ").trim(), 40);

/** PostgREST's filters the app uses here. */
function test(v, op) {
  if (op.startsWith("not.")) return !test(v, op.slice(4));
  const [k, ...rest] = op.split(".");
  const arg = rest.join(".");
  const s = v === null || v === undefined ? null : String(v);
  if (k === "eq") return s === arg;
  if (k === "neq") return s !== arg;
  if (k === "is") return arg === "null" ? v === null || v === undefined : String(v) === arg;
  if (k === "in") return arg.replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/^"|"$/g, "")).includes(s);
  if (k === "gte") return s !== null && s >= arg;
  if (k === "lte") return s !== null && s <= arg;
  throw new Error(`doctor mock: filter ${op}`);
}
/** Rows as PostgREST answers a read: filters, order (several keys), offset, limit, the columns. */
function read(rows, query, table, check, where) {
  let out = [...rows];
  for (const [k, v] of query) {
    if (["select", "order", "limit", "offset"].includes(k)) continue;
    check.cols(table, [k], where);
    out = out.filter((r) => test(r[k], v));
  }
  const order = query.get("order");
  if (order) {
    const keys = order.split(",").map((x) => {
      const [col, dir] = x.split(".");
      check.cols(table, [col], where);
      return [col, dir === "desc" ? -1 : 1];
    });
    out.sort((a, b) => {
      for (const [c, d] of keys) {
        if (a[c] === b[c]) continue;
        return (a[c] > b[c] ? 1 : -1) * d;
      }
      return 0;
    });
  }
  const offset = Number(query.get("offset") || 0);
  out = out.slice(offset, query.get("limit") ? offset + Number(query.get("limit")) : undefined);
  const cols = (query.get("select") || "*").split(",").map((c) => c.trim()).filter(Boolean);
  check.cols(table, cols.filter((c) => c !== "*"), where);
  return out.map((r) => (cols.includes("*") ? { ...r } : Object.fromEntries(cols.map((c) => [c, r[c] === undefined ? null : r[c]]))));
}

/** The body of op "chat", checked as server/study/chat.ts readChatInput does. */
function readInput(b) {
  const bad = () => {
    throw Object.assign(new Error("bad input"), { status: 400 });
  };
  const uuid = (v) => (typeof v === "string" && UUID.test(v) ? v.toLowerCase() : bad());
  const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : bad());
  const group = uuid(b.group);
  const chat = b.chat === undefined || b.chat === null ? null : uuid(b.chat);
  const mode = MODES.includes(b.mode) ? b.mode : bad();
  const level = LEVELS.includes(b.level) ? b.level : bad();
  const text = b.text === undefined || b.text === null ? "" : typeof b.text === "string" ? b.text.trim() : bad();
  if (chars(text) > 1000) bad();
  const raw = b.context === undefined || b.context === null ? [] : Array.isArray(b.context) ? b.context : bad();
  if (raw.length > 4) bad();
  const context = raw.map((o) => {
    if (!o || typeof o !== "object" || Array.isArray(o)) return bad();
    switch (o.k) {
      case "lecture":
        return { k: "lecture", id: uuid(o.id) };
      case "paragraph":
        return { k: "paragraph", id: uuid(o.id), part: int(o.part, 0, 999), anchor: int(o.anchor, 0, 9999) };
      case "slide":
        return { k: "slide", id: uuid(o.id), n: int(o.n, 1, 9999) };
      case "topic": {
        const q = typeof o.q === "string" ? o.q.replace(/\s+/g, " ").trim() : "";
        if (!q || chars(q) > 120) return bad();
        return { k: "topic", course: uuid(o.course), q };
      }
      case "question":
        return { k: "question", id: uuid(o.id) };
      case "questions":
        if (!Array.isArray(o.ids) || !o.ids.length || o.ids.length > 10) return bad();
        return { k: "questions", ids: [...new Set(o.ids.map(uuid))] };
      case "set":
        return { k: "set", id: uuid(o.id) };
      case "exam":
        return o.no === undefined || o.no === null ? { k: "exam", id: uuid(o.id) } : { k: "exam", id: uuid(o.id), no: int(o.no, 1, 500) };
      case "mistakes":
        return { k: "mistakes" };
      default:
        return bad();
    }
  });
  const keys = context.map((c) => JSON.stringify(c));
  if (new Set(keys).size !== keys.length) bad();
  if (context.filter((c) => c.k === "topic").length > 1 || context.filter((c) => c.k === "mistakes").length > 1) bad();
  if (context.reduce((n, c) => n + (c.k === "questions" ? c.ids.length : c.k === "question" ? 1 : 0), 0) > 10) bad();
  let act = null;
  if (b.act !== undefined && b.act !== null) {
    const o = b.act;
    if (typeof o !== "object" || Array.isArray(o)) bad();
    const quick = o.quick === true;
    if (o.k === "next") act = mode === "practice" ? { k: "next" } : bad();
    else if (o.k === "hint") act = { k: "hint", q: uuid(o.q), quick };
    else if (o.k === "talk") act = { k: "talk", q: uuid(o.q), quick, choice: o.choice === undefined || o.choice === null ? null : int(o.choice, 0, 5) };
    else if (o.k === "wrong") act = { k: "wrong" };
    else bad();
  }
  if (!act && !text) bad();
  if (!chat && (act?.k === "wrong" || ((act?.k === "hint" || act?.k === "talk") && act.quick))) bad();
  return { group, chat, mode, level, style: readStyle(b.style, bad), text, context, act };
}

/** The answers' settings, as chat.ts readStyle checks them: absent is null here (the server reads the defaults). */
function readStyle(v, bad) {
  if (v === undefined || v === null) return null;
  if (typeof v !== "object" || Array.isArray(v) || Object.keys(v).some((k) => !["length", "terms", "exam", "check"].includes(k))) bad();
  const pick = (x, all, d) => (x === undefined ? d : all.includes(x) ? x : bad());
  const flag = (x, d) => (x === undefined ? d : typeof x === "boolean" ? x : bad());
  return { length: pick(v.length, ["short", "normal", "long"], "normal"), terms: pick(v.terms, ["en", "he"], "en"), exam: flag(v.exam, true), check: flag(v.check, false) };
}

/** The stem and the options, as the chat stores a question (prompts/doctor.ts questionBody). */
const questionBody = (q) => [String(q.vignette ?? "").trim(), String(q.question).trim(), ...q.options.map((o, i) => `${LETTERS[i]}. ${String(o).trim()}`)].filter(Boolean).join("\n");

/** What the member's side of an act says (chat.ts actBody). */
function actBody(act, text, stem) {
  if (text) return text;
  switch (act?.k) {
    case "next":
      return "שאלה הבאה";
    case "hint":
      return "רמז";
    case "talk":
      return stem ? cut(`לדבר על השאלה: ${stem.replace(/\s+/g, " ").trim()}`, 120) : "לדבר על השאלה";
    case "wrong":
      return "נראה לי שזה לא נכון";
    default:
      return "";
  }
}

/** The synthetic answer: about the fixture's slides, its tags in the chat's numbering. */
function answerOf(input, m, about) {
  const tag = (lectureN, slide) => (m.multi ? `[הרצאה ${lectureN} · ש' ${slide}]` : `[ש' ${slide}]`);
  const act = input.act;
  if (!m.lectures.length && !m.pools.length && !act)
    return ["השקפים שנבחרו לא עוסקים בזה, כי לא נבחר חומר. ", "\n\n> **לא מהשקפים:** ", "Furosemide היא loop diuretic שמעכבת את NKCC2."];
  if (act?.k === "hint") return ["רמז: כדאי לחשוב באיזה מקטע של הנפרון נספג רוב ה-Na+ המסונן. ", tag(1, 2)];
  if (act?.k === "talk") {
    const L = LETTERS;
    const chose = about?.choice !== null && about?.choice !== undefined ? `הבחירה הייתה ${L[about.choice]}, ` : "";
    const key = about?.answer !== null && about?.answer !== undefined ? `והתשובה הנכונה היא ${L[about.answer]}. ` : "";
    return [`${chose}${key}`, "Loop diuretics מעכבות את NKCC2 ב-thick ascending limb, ", `ולכן הן המשתנים החזקים ביותר. ${tag(1, 6)}`, "\n\nכדאי לזכור: האתר קובע את הכוח. ", tag(1, 19)];
  }
  if (act?.k === "wrong") return ["בדקתי שוב מול השקפים: ", "Furosemide מעכבת את NKCC2, כפי שנכתב. ", tag(1, 6), "\n\nהשקף לא נותן מספר מדויק של מינון, ולכן התשובה לא מביאה אחד."];
  const out = [
    "Loop diuretics מעכבות את NKCC2 ב-thick ascending limb, ",
    `ולכן הן המשתנים החזקים ביותר. ${tag(1, 6)}`,
    "\n\nבמקטע הזה נספג עד 25% מה-Na+ המסונן, ",
    `ועיכוב שלו משפיע יותר על ההפרשה. ${tag(1, 2)}`,
    `\n\n- Thiazides פועלות ב-DCT, שם נספג רק כ-5%. ${tag(m.lectures.length > 1 ? 2 : 1, 9)}`,
  ];
  if (input.mode === "deep") out.push("\n\n> **לא מהשקפים:** ", "NKCC2 קיים רק בכליה, ", "בעוד ש-NKCC1 נמצא ברקמות רבות.");
  if (input.level === "basic") out.unshift("בקצרה: ");
  // The answers' settings (prompts/doctor.ts styleLines), only when the phone sent them.
  const st = input.style;
  if (!st) return out;
  if (st.length === "short") out.splice(2, out.length - 2);
  if (st.length === "long") out.push("\n\n| מקטע | ספיגת Na+ |\n|---|---|\n| thick ascending limb | עד 25% |\n| DCT | כ-5% |");
  if (st.terms === "he") {
    const i = out.findIndex((x) => x.includes("Loop diuretics"));
    if (i >= 0) out[i] = out[i].replace("Loop diuretics", "Loop diuretics (משתני לולאה)");
  }
  if (input.mode !== "practice" && st.exam) out.push(`\n\n> **למבחן:** Loop diuretics מעכבות את NKCC2, ולכן הן החזקות ביותר. ${tag(1, 6)}`);
  if (input.mode !== "practice" && st.check) out.push("\n\n> **לבדיקה:** איפה פועלות Thiazides, ולמה הן חלשות יותר?");
  return out;
}
const FOLLOW = {
  practice: ["עוד שאלה על Loop diuretics"],
  explain: ["ומה ההבדל בין Furosemide ל-Thiazides?", "איך זה משפיע על האשלגן?"],
  deep: ["איך זה מתקשר ל-hypokalemia?", "למה Mannitol פועלת אחרת?"],
};

module.exports = {
  seed(db) {
    db.doctor = {
      chats: [],
      messages: [],
      prefs: [],
      quickKeys: new Map(),
      used: new Map(),
      calls: [],
      lines: [],
      rpcs: [],
      problems: [],
      on: true,
      monthUsd: 0,
      cap: 80,
      refuse: null,
      pace: 90,
      pieces: null,
      plan: null,
      noBank: false,
      writing: 0,
      seq: 0,
      clock: 0,
    };
  },

  async rest({ method, path, query, body, who, db, single, json: answer, refuse: deny, check }) {
    const D = db.doctor;
    if (!D) return undefined;
    const json = async (b, s) => (await answer(b, s), true);
    const refuse = async (m, s) => (await deny(m, s), true);
    const where = `${method} ${path}`;
    const me = who?.id ?? null;
    const member = (g) => Boolean(me && g === db.group.id && db.members.some((x) => x.user_id === me));
    const table = path.replace(/^\/rest\/v1\//, "");

    if (TABLES.includes(table)) {
      if (method === "GET") {
        // The owner's RLS: their own rows, whatever the query asks.
        const all = table === "study_doctor_chats" ? D.chats : table === "study_doctor_messages" ? D.messages : D.prefs;
        const rows = read(all.filter((r) => r.user_id === me), query, table, check, where);
        return single ? (rows.length === 1 ? json(rows[0]) : json({ message: "JSON object requested, multiple (or no) rows returned" }, 406)) : json(rows);
      }
      if (method === "DELETE" && table === "study_doctor_chats") {
        const gone = read(D.chats.filter((r) => r.user_id === me), query, table, check, where).map((r) => r.id);
        D.chats = D.chats.filter((c) => !gone.includes(c.id));
        for (const m of D.messages.filter((x) => gone.includes(x.chat_id))) D.quickKeys.delete(m.id);
        D.messages = D.messages.filter((x) => !gone.includes(x.chat_id));
        D.rpcs.push({ fn: "DELETE study_doctor_chats", who: me, body: gone });
        return json(null);
      }
      return undefined; // the grants (the base mock) refuse a member's insert or update
    }
    if (table === "study_qsets" && method === "GET") {
      const rows = (db.qsetsMock?.sets ?? []).filter((s) => !s.deleted_at && member(s.group_id));
      return json(read(rows, query, table, check, where));
    }

    if (!path.startsWith("/rest/v1/rpc/")) return undefined;
    const fn = path.slice("/rest/v1/rpc/".length);
    if (fn === "study_my_uses_today" && body?.p_kind === "chat") {
      check.rpc(fn, body, where);
      return json(D.used.get(me) ?? 0);
    }
    if (SERVER_FNS.includes(fn)) {
      D.problems.push(`the phone called the server's ${fn}`);
      return refuse("forbidden");
    }
    if (!MEMBER_FNS.includes(fn)) return undefined;
    check.rpc(fn, body, where);
    D.rpcs.push({ fn, who: me, body });
    if (!me) return refuse("not signed in", 401);
    const P = db.practice ?? { questions: [], keys: new Map(), answers: [], inQuiz: new Set() };
    const prefsOf = (g) => D.prefs.find((p) => p.user_id === me && p.group_id === g) ?? null;

    switch (fn) {
      case "study_doctor_pin": {
        const c = D.chats.find((x) => x.id === body.p_chat && x.user_id === me);
        if (!c) return refuse("chat not found");
        c.pinned = Boolean(body.p_pinned);
        return json(null);
      }
      case "study_doctor_prefs_set": {
        if (!member(body.p_group)) return refuse("group not found");
        if ((body.p_mode != null && !MODES.includes(body.p_mode)) || (body.p_level != null && !LEVELS.includes(body.p_level))) return refuse("bad input");
        let p = prefsOf(body.p_group);
        if (!p) {
          p = { user_id: me, group_id: body.p_group, mode: body.p_mode ?? null, level: body.p_level ?? null, memory_on: body.p_memory ?? true, hidden: [], updated_at: now() };
          D.prefs.push(p);
        } else Object.assign(p, { mode: body.p_mode ?? p.mode, level: body.p_level ?? p.level, memory_on: body.p_memory ?? p.memory_on, updated_at: now() });
        return json(p);
      }
      case "study_doctor_memory": {
        if (!member(body.p_group)) return refuse("group not found");
        return json(memoryOf(db, me, body.p_group));
      }
      case "study_doctor_forget": {
        if (!member(body.p_group)) return refuse("group not found");
        const item = body.p_item;
        if (typeof item !== "string" || !(["mode", "level", "exam", "*"].includes(item) || /^topic:[0-9a-f]{32}$/.test(item))) return refuse("bad input");
        const more = item === "*" ? memoryOf(db, me, body.p_group).filter((x) => x.kind === "topic" || x.kind === "exam").map((x) => x.item) : item === "exam" || item.startsWith("topic:") ? [item] : [];
        let p = prefsOf(body.p_group);
        if (!p) {
          p = { user_id: me, group_id: body.p_group, mode: null, level: null, memory_on: true, hidden: [], updated_at: now() };
          D.prefs.push(p);
        }
        if (item === "mode" || item === "*") p.mode = null;
        if (item === "level" || item === "*") p.level = null;
        p.hidden = [...new Set([...p.hidden, ...more])];
        p.updated_at = now();
        return json(null);
      }
      case "study_doctor_questions": {
        if (!member(body.p_group)) return refuse("group not found");
        if ((body.p_ids ?? []).length > 30) return refuse("bad input");
        return json(questionsOf(db, me, body.p_group, body.p_ids ?? []));
      }
      case "study_doctor_quick_answer": {
        const msg = D.messages.find((x) => x.id === body.p_message && x.user_id === me);
        const k = msg && D.quickKeys.get(msg.id);
        if (!k) return refuse("message not found");
        if (k.answered_at === null) {
          const c = body.p_choice;
          if (c === null || c === undefined || !Number.isInteger(c) || c < 0 || c > 5) return refuse("bad choice");
          Object.assign(k, { choice: c, answered_at: now() });
        }
        return json([{ answer: k.answer, correct: k.choice === k.answer, why: k.why, choice: k.choice }]);
      }
    }
    return undefined;
  },

  async api(req, res, db, b, { users }) {
    const p = new URL(req.url, "http://x").pathname;
    if (p !== "/api/study/ai" || !b || b.op !== "chat") return undefined;
    const D = db.doctor;
    const me = users.get((req.headers.authorization || "").replace(/^Bearer /, "")) ?? null;
    const call = { who: me?.id ?? null, body: b, status: 200, at: Date.now() };
    D.calls.push(call);
    const fail = (status, code) => {
      call.status = status;
      call.error = code;
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: code }));
      return true;
    };
    if (!me) return fail(401, "not signed in");
    let input;
    try {
      input = readInput(b);
    } catch {
      return fail(400, "bad input");
    }
    const uid = me.id;
    if (input.group !== db.group.id || !db.members.some((x) => x.user_id === uid)) return fail(404, "not found");
    // The switch and the chat's monthly line, before anything else.
    if (D.on === false) return fail(403, "off");
    if (D.monthUsd >= D.cap) return fail(402, "chat_line");
    // The chat so far, and what the act is about.
    const chat0 = input.chat ? D.chats.find((c) => c.id === input.chat && c.user_id === uid && c.group_id === input.group) : null;
    if (input.chat && !chat0) return fail(404, "not found");
    const rows = chat0 ? D.messages.filter((m) => m.chat_id === chat0.id).sort((x, y) => (x.created_at < y.created_at ? -1 : 1)) : [];
    const act = input.act;
    let about = null;
    if (act?.k === "hint" || act?.k === "talk") {
      if (!act.quick) {
        const row = questionsOf(db, uid, input.group, [act.q])[0];
        if (!row) return fail(404, "not found");
        about = { ...row, quick: false };
      } else {
        const msg = rows.find((x) => x.id === act.q && x.role === "doctor" && x.meta?.quick);
        if (!msg) return fail(404, "not found");
        const k = D.quickKeys.get(msg.id);
        const done = k && k.answered_at !== null;
        about = { id: msg.id, question: msg.meta.quick.stem, options: msg.meta.quick.options, lecture_id: null, answered: Boolean(done), choice: done ? k.choice : null, answer: done ? k.answer : null, quick: true };
      }
      if (act.k === "talk" && !about.answered) return fail(409, "not answered");
    }
    if (act?.k === "wrong" && !rows.some((x) => x.role === "doctor" && x.body.trim())) return fail(400, "bad input");
    let m;
    try {
      m = gather(db, uid, input, about && !about.quick ? about.lecture_id : null);
    } catch (e) {
      return fail(e.status ?? 500, e.message);
    }
    const asked = new Set(rows.filter((x) => x.role === "doctor" && x.question_id).map((x) => x.question_id));
    const left = () => (DAILY === null ? null : Math.max(0, DAILY - (D.used.get(uid) ?? 0)));
    const memberMeta = act ? { act: act.k, ...(act.k === "talk" && act.choice !== null ? { choice: act.choice } : {}) } : {};
    const meta = { ctx: m.items, lectures: m.lectures.map((l) => ({ n: l.n, id: l.id })), multi: m.multi };
    const ctxLine = { t: "ctx", items: m.items, lectures: m.lectures.map((l) => ({ n: l.n, id: l.id, title: l.title })) };
    const write = (line) => {
      D.lines.push(line);
      try {
        res.write(`${JSON.stringify(line)}\n`);
      } catch {
        /* gone */
      }
    };
    const start = () => {
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      res.write("​");
    };

    // "תרגול", next: a bank question, with no model call and nothing counted.
    if (act?.k === "next") {
      const next = D.noBank ? null : nextQuestion(db, uid, input.group, m, asked);
      if (next) {
        const { chat, title } = openAndStore(D, uid, input, chat0, actBody(act, input.text, null), null, memberMeta);
        const msg = add(D, uid, input, chat.id, "doctor", questionBody(next.row), next.row.id, { ...meta, q: { id: next.row.id, mode: next.mode } });
        start();
        write({ t: "chat", id: chat.id, title });
        write(ctxLine);
        write({ t: "q", id: next.row.id, msg, stem: next.row.question, vignette: next.row.vignette ?? "", options: next.row.options, lecture: next.row.lecture_id, quick: false, mode: next.mode });
        write({ t: "done", id: msg, stop: null, follow: [], left: left() });
        res.end();
        return true;
      }
      if (!m.lectures.length) return fail(409, "no questions");
    }
    // A model call: the reservation (no count a day), then their message.
    if (DAILY !== null && (D.used.get(uid) ?? 0) >= DAILY) return fail(429, "daily_limit");
    if (D.refuse) {
      const [status, code] = D.refuse;
      D.refuse = null;
      return fail(status, code);
    }
    D.used.set(uid, (D.used.get(uid) ?? 0) + 1);
    const { chat, title } = openAndStore(D, uid, input, chat0, actBody(act, input.text, about?.question ?? null), about && !about.quick ? about.id : null, memberMeta);
    start();
    write({ t: "chat", id: chat.id, title });
    write(ctxLine);
    if (act?.k === "next") {
      // A quick question from the material: its key goes only to the private table (here).
      await pause(D.pace);
      const q = { stem: "איזה מקטע בנפרון סופג את רוב ה-Na+ המסונן?", options: ["Proximal tubule", "Thick ascending limb", "DCT", "Collecting duct"], answer: 0, why: "כ-65% מה-Na+ נספג ב-Proximal tubule. [ש' 2]" };
      const msg = add(D, uid, input, chat.id, "doctor", questionBody({ vignette: "", question: q.stem, options: q.options }), null, { ...meta, quick: { stem: q.stem, options: q.options } });
      D.quickKeys.set(msg, { answer: q.answer, why: q.why, choice: null, answered_at: null });
      write({ t: "q", id: msg, msg, stem: q.stem, vignette: "", options: q.options, lecture: m.deck, quick: true, mode: null });
      write({ t: "done", id: msg, stop: "end_turn", follow: [], left: left() });
      res.end();
      return true;
    }
    // The answer, in pieces; a stop keeps what was written.
    const pieces = D.pieces ?? answerOf(input, m, about);
    D.pieces = null;
    let gone = false;
    res.on("close", () => {
      if (!res.writableEnded) gone = true;
    });
    let text = "";
    D.writing += 1;
    try {
      for (const d of pieces) {
        await pause(D.pace);
        if (gone) break;
        text += d;
        write({ t: "a", d });
      }
    } finally {
      D.writing -= 1;
    }
    const stop = gone ? "aborted" : "end_turn";
    const follow = gone ? [] : FOLLOW[input.mode];
    const id = text ? add(D, uid, input, chat.id, "doctor", text, about && !about.quick ? about.id : null, { ...meta, follow, stop }) : null;
    if (gone) return true;
    write({ t: "done", id, stop, follow, left: left() });
    res.end();
    return true;
  },
};

/* ── the SQL and the server, as this mock plays them ── */

/** An increasing timestamp (two messages of one call never share one). */
function stamp(D) {
  D.clock = Math.max(Date.now(), D.clock + 1);
  return new Date(D.clock).toISOString();
}

/** study_doctor_open and their message (study_doctor_add): the first one names the chat. */
function openAndStore(D, uid, input, chat0, body, question, meta) {
  let chat = chat0;
  const t = stamp(D);
  if (!chat) {
    chat = { id: hex("d0c00000", ++D.seq), user_id: uid, group_id: input.group, kind: "personal", title: "", mode: input.mode, level: input.level, context: input.context, pinned: false, created_at: t, updated_at: t };
    D.chats.push(chat);
  } else Object.assign(chat, { mode: input.mode, level: input.level, context: input.context, updated_at: t });
  const title = chat.title || [...body.replace(/\s+/g, " ").trim()].slice(0, 60).join("");
  add(D, uid, input, chat.id, "member", body, question, meta);
  if (!chat.title) chat.title = title;
  return { chat, title };
}

function add(D, uid, input, chatId, role, body, question, meta) {
  const id = hex("d0e00000", ++D.seq);
  D.messages.push({ id, chat_id: chatId, user_id: uid, role, agent: "doctor", mode: input.mode, level: input.level, body, context: input.context, question_id: question, meta, thread: null, created_at: stamp(D) });
  const c = D.chats.find((x) => x.id === chatId);
  if (c) c.updated_at = stamp(D);
  return id;
}

/** Their latest answer per question (study_answers, read only by the SQL). */
function latestOf(db, uid) {
  const by = new Map();
  for (const a of db.practice?.answers ?? []) {
    if (a.user_id !== uid) continue;
    const cur = by.get(a.question_id);
    if (!cur || a.answered_at >= cur.answered_at) by.set(a.question_id, a);
  }
  return by;
}

/** Whether "תרגול" may ask a bank question (active, keyed, one answer, no figures, not held). */
function practicable(db, q) {
  const P = db.practice;
  const k = P?.keys.get(q.id);
  const lecture = db.lectures.find((l) => l.id === (q.lecture_id ?? q.ref_lecture));
  return Boolean(
    k && k.answer !== null && k.answer !== undefined && !q.retired_at && !q.hidden_at && !q.stale_at && q.has_key !== false && (q.form ?? "one") === "one" && !q.figure && !q.layout && !q.series && !P.inQuiz?.has(q.id) && (!lecture || !lecture.deleted_at),
  );
}

/** study_doctor_questions: in the order given, the group's only, none an open live quiz holds; the key only if they answered. */
function questionsOf(db, uid, group, ids) {
  const P = db.practice;
  if (!P) return [];
  const latest = latestOf(db, uid);
  const out = [];
  for (const id of [...new Set(ids)]) {
    const q = P.questions.find((x) => x.id === id && x.group_id === group);
    if (!q || P.inQuiz?.has(q.id)) continue;
    const a = latest.get(q.id);
    const k = P.keys.get(q.id);
    out.push({
      id: q.id, lecture_id: q.lecture_id ?? q.ref_lecture ?? null, exam_id: q.exam_id ?? null, exam_no: q.exam_no ?? null, vignette: q.vignette ?? "", question: q.question, options: q.options, slides: q.slides ?? [], topic: q.topic ?? "",
      practice: practicable(db, q), answered: Boolean(a), choice: a ? a.choice : null, correct: a ? a.correct : null,
      answer: a && k ? k.answer : null, explanations: a && k ? k.explanations : null, takeaway: a && k ? k.takeaway : null,
    });
  }
  return out;
}

/** Their open mistakes, the most recent first (study_my_mistakes, as the server reverses it). */
function mistakesOf(db, uid, group) {
  return [...latestOf(db, uid).values()]
    .filter((a) => !a.correct && db.practice.questions.some((q) => q.id === a.question_id && q.group_id === group && !q.retired_at))
    .sort((x, y) => (x.answered_at < y.answered_at ? 1 : -1))
    .map((a) => a.question_id);
}

/** What the chips bring (chat.ts gather): the ctx items in the server's words, the numbered lectures, the pools of questions. */
function gather(db, uid, input, deckFirst) {
  const notFound = () => {
    throw Object.assign(new Error("not found"), { status: 404 });
  };
  const live = (id) => db.lectures.find((l) => l.id === id && l.group_id === input.group && !l.deleted_at);
  const items = [];
  const pools = [];
  const lectures = [];
  const addLecture = (id) => {
    const l = live(id);
    if (l && !lectures.some((x) => x.id === id)) lectures.push({ n: lectures.length + 1, id, title: l.title });
  };
  const lectureChips = input.context.filter((c) => ["lecture", "paragraph", "slide"].includes(c.k));
  if (deckFirst) addLecture(deckFirst);
  let topic = null;
  for (const c of input.context) {
    if (c.k === "lecture" || c.k === "paragraph" || c.k === "slide") {
      const l = live(c.id);
      if (!l) notFound();
      addLecture(c.id);
      if (c.k === "lecture") items.push({ k: c.k, label: cut(l.title, 60), lecture: c.id });
      else if (c.k === "paragraph") {
        const s = db.sections.find((x) => x.lecture_id === c.id && x.idx === c.part);
        items.push({ k: c.k, label: cut(s ? `פסקה: ${s.title}` : l.title, 60), lecture: c.id });
      } else items.push({ k: c.k, label: cut(`${l.title} · שקף ${c.n}`, 60), lecture: c.id });
    } else if (c.k === "topic") {
      const course = db.coursesMock?.rows.find((r) => r.id === c.course && !r.deleted_at);
      if (!course) notFound();
      topic = course;
      items.push({ k: c.k, label: cut(`נושא: ${c.q}`, 60) });
    } else if (c.k === "question" || c.k === "questions") {
      const ids = c.k === "question" ? [c.id] : c.ids;
      pools.push({ ids, mode: "lecture" });
      const q = c.k === "question" ? questionsOf(db, uid, input.group, [c.id])[0] : null;
      items.push(c.k === "question" ? { k: c.k, label: q ? cut(`שאלה: ${stemLabel(q.question)}`, 60) : "שאלה" } : { k: c.k, label: countLabel(c.ids.length) });
    } else if (c.k === "set") {
      const s = (db.qsetsMock?.sets ?? []).find((x) => x.id === c.id && x.group_id === input.group && !x.deleted_at);
      if (!s) notFound();
      pools.push({ ids: (db.qsetsMock.items ?? []).filter((i) => i.set_id === s.id).sort((x, y) => x.pos - y.pos).map((i) => i.question_id), mode: "lecture" });
      items.push({ k: c.k, label: cut(s.title, 60) });
    } else if (c.k === "exam") {
      const e = (db.examsMock?.exams ?? []).find((x) => x.id === c.id && x.group_id === input.group);
      if (!e) notFound();
      pools.push({ ids: (db.practice?.questions ?? []).filter((q) => q.exam_id === e.id && (c.no === undefined || q.exam_no === c.no)).map((q) => q.id), mode: "lecture" });
      items.push({ k: c.k, label: cut(c.no !== undefined ? `${e.title} · שאלה ${c.no}` : e.title, 60) });
    } else if (c.k === "mistakes") {
      const ids = mistakesOf(db, uid, input.group);
      pools.push({ ids, mode: "mistakes" });
      items.push({ k: c.k, label: `הטעויות שלי · ${countLabel(ids.length)}` });
    }
  }
  // The topic's paragraphs come from the course's ready lectures (selectContext).
  const { keyOf } = require("./courses.cjs");
  if (topic) for (const l of db.lectures.filter((x) => x.group_id === input.group && !x.deleted_at && x.status === "ready" && keyOf(x.course) === topic.name_key)) addLecture(l.id);
  const deck = deckFirst ?? lectureChips[0]?.id ?? null;
  return { items, pools, lectures, deck: deck && live(deck) ? deck : null, multi: lectures.length > 1 || topic !== null };
}

/** "תרגול"'s next bank question: the chips' own pools first, then the lectures' (study_doctor_question's order). */
function nextQuestion(db, uid, group, m, asked) {
  const P = db.practice;
  if (!P) return null;
  for (const pool of m.pools) {
    const row = questionsOf(db, uid, group, pool.ids.filter((id) => !asked.has(id)).slice(0, 60)).find((r) => r.practice);
    if (row) return { row, mode: pool.mode };
  }
  if (!m.lectures.length) return null;
  const ids = new Set(m.lectures.map((l) => l.id));
  const latest = latestOf(db, uid);
  const rank = (q) => {
    const a = latest.get(q.id);
    return !a ? 0 : !a.correct ? 1 : 2;
  };
  const q = P.questions
    .filter((x) => x.group_id === group && ids.has(x.lecture_id ?? x.ref_lecture) && practicable(db, x) && !asked.has(x.id))
    .sort((x, y) => rank(x) - rank(y) || String(latest.get(x.id)?.answered_at ?? "").localeCompare(String(latest.get(y.id)?.answered_at ?? "")))[0];
  if (!q) return null;
  return { row: questionsOf(db, uid, group, [q.id])[0], mode: "lecture" };
}

/** study_doctor_memory: the picked mode and level, their weak topics (answered at least twice, under 60% right now), the plan's exam. */
function memoryOf(db, uid, group) {
  const D = db.doctor;
  const p = D.prefs.find((x) => x.user_id === uid && x.group_id === group) ?? null;
  const hidden = p?.hidden ?? [];
  const out = [];
  if (p?.mode) out.push({ item: "mode", kind: "mode", value: p.mode, source: "picked" });
  if (p?.level) out.push({ item: "level", kind: "level", value: p.level, source: "picked" });
  const by = new Map();
  for (const a of latestOf(db, uid).values()) {
    const q = db.practice.questions.find((x) => x.id === a.question_id && x.group_id === group);
    const t = (q?.topic ?? "").trim();
    if (!t) continue;
    const row = by.get(t) ?? { a: 0, c: 0 };
    row.a += 1;
    row.c += a.correct ? 1 : 0;
    by.set(t, row);
  }
  const md5 = (s) => require("crypto").createHash("md5").update(s).digest("hex");
  [...by.entries()]
    .filter(([t, r]) => r.a >= 2 && r.c / r.a < 0.6 && !hidden.includes(`topic:${md5(t.toLowerCase())}`))
    .sort((x, y) => x[1].c / x[1].a - y[1].c / y[1].a || y[1].a - x[1].a || x[0].localeCompare(y[0]))
    .slice(0, 3)
    .forEach(([t]) => out.push({ item: `topic:${md5(t.toLowerCase())}`, kind: "topic", value: t, source: "practice" }));
  if (D.plan && !hidden.includes("exam")) out.push({ item: "exam", kind: "exam", value: D.plan, source: "plan" });
  return out;
}
