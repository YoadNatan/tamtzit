// ״תרגול חכם״'s part of the e2e mock (package B, section P 3; docs/study/smart.md), in memory.
// The shared mock loads it for every script (every plugin in e2e/study/mocks/ is), so a build
// with VITE_STUDY_SMART finds section P 3's function in any flow:
//   rpc/study_my_smart  (p_group[, p_now, p_hidden, p_lecture, p_part]) the member's pools, played
//                       as the SQL computes them (supabase/study-schema.sql, SM1-SM3) over the
//                       practice mock's questions, answers and flags (db.practice) and the base
//                       mock's lectures and parts:
//     - a question's outcome on a study day is the member's first answer to it that day (365 days);
//       due the next study day after a wrong last outcome, else 3, 7, 14 or 30 days after it for
//       k = 1, 2, 3, 4 and more right outcomes since the last wrong one;
//     - without a part: `due` (20 at most: a wrong last outcome first, then the most overdue, then
//       the oldest last answer), `weak` (20 at most: the 6 weakest topics by readiness, from 3
//       answers under 70% right, round-robin, the weakest first; in a topic the questions not
//       answered in 7 days and not due, never answered first in reading order, then the least
//       recently answered) and `new` (20 at most, never answered, outside the weak topics, the
//       newest first);
//     - with p_lecture and p_part: the part's every question, `due` (that order), `new` (reading
//       order), then `rest` (the least recently answered first);
//     - eligible: the group's questions with a lecture and a part, not retired, hidden, stale or
//       keyless, made by p_now, their lecture not deleted; not in p_hidden, not flagged by the
//       member, and not on Today's queue already: the danger list's rows due today and
//       ״בניסוח אחר״ (study_my_rewordings), each the question and what is asked instead, as
//       mocks/progress.cjs plays them;
//     - topic_n and topic_r: readiness's numbers (28 days), mocks/progress.cjs's.
// Days are study days (04:00 Israel time; mocks/practiceFirst.cjs's helpers). p_now, when sent,
// is the moment (the app sends none: the mock's clock is the real one, and scripts move answers).
// Errors with the SQL's texts: 'not signed in', 'group not found'.
// Levers, on db.smartMock:
//   failNext   true: the next call fails with 'group not found' (one call only)
//   calls      every call ({ who, body })
//   sent       Map<userId, Row[]>: the rows the member's last call sent
// The scripts' helper (on the module): smartRows(db, me, body[, nowMs]), the same rows.
const A2 = require("./progress.cjs");
const { studyDay, dateOfDay } = require("./practiceFirst.cjs");

const DAY = 86_400_000;
const INT_MAX = 2147483647;
const gap = (k) => (k <= 1 ? 3 : k === 2 ? 7 : k === 3 ? 14 : 30);
const has = (x) => x !== null && x !== undefined;
/** Postgres's ascending order: nulls last; false before true. */
function asc(a, b) {
  if (a === b) return 0;
  if (!has(a)) return has(b) ? 1 : 0;
  if (!has(b)) return -1;
  return a < b ? -1 : 1;
}
/** Compare by keys in turn: [value of a, value of b, "desc"?]. */
function by(...keys) {
  for (const [a, b, dir] of keys) {
    const c = asc(a, b);
    if (c) return dir === "desc" ? -c : c;
  }
  return 0;
}
const member = (db, me, group) => Boolean(group) && group === db.group.id && db.members.some((m) => m.user_id === me);

/** study_my_smart's rows for the member `me`, as the SQL computes them. */
function smartRows(db, me, body, nowMs) {
  const P = db.practice ?? { questions: [], keys: new Map(), answers: [], flags: [] };
  const now = has(body.p_now) ? Date.parse(body.p_now) : (nowMs ?? Date.now());
  const nowIso = new Date(now).toISOString();
  const today = studyDay(now);
  const lecture = body.p_lecture ?? null;
  const part = has(body.p_part) ? Number(body.p_part) : null;
  const hidden = new Set(Array.isArray(body.p_hidden) ? body.p_hidden : []);
  const r = A2.reads(db, me, body.p_group, nowIso);

  // On Today's queue already: the danger list's rows due today and ״בניסוח אחר״, each both ids.
  const skip = new Set();
  for (const d of r.danger()) if (d.due_day <= dateOfDay(today)) for (const id of [d.question_id, d.ask_id]) skip.add(id);
  for (const w of r.rewordings()) for (const id of [w.question_id, w.ask_question]) if (id) skip.add(id);

  const live = (lid) => db.lectures.some((l) => l.id === lid && !l.deleted_at);
  const el = P.questions.filter(
    (q) =>
      q.group_id === body.p_group && has(q.lecture_id) && has(q.part_idx) && !q.retired_at && !q.hidden_at && !q.stale_at && q.has_key !== false &&
      Date.parse(q.created_at) <= now && live(q.lecture_id) &&
      (lecture === null || (q.lecture_id === lecture && q.part_idx === part)) &&
      !hidden.has(q.id) && !(P.flags ?? []).some((f) => f.question_id === q.id && f.user_id === me) && !skip.has(q.id),
  );
  const ids = new Set(el.map((q) => q.id));
  const ans = (P.answers ?? [])
    .filter((a) => a.user_id === me && ids.has(a.question_id) && Date.parse(a.answered_at) <= now && Date.parse(a.answered_at) > now - 365 * DAY)
    .map((a, i) => ({ ...a, t: Date.parse(a.answered_at), d: studyDay(Date.parse(a.answered_at)), i }))
    .sort((a, b) => a.t - b.t || asc(String(a.id ?? ""), String(b.id ?? "")) || a.i - b.i);
  // h: each question's last study day and outcome, k, its last answer.
  const h = new Map();
  for (const q of el) {
    const mine = ans.filter((a) => a.question_id === q.id);
    if (!mine.length) continue;
    const days = new Map();
    for (const a of mine) if (!days.has(a.d)) days.set(a.d, a.correct === true);
    const list = [...days].sort((a, b) => a[0] - b[0]);
    const wrongs = list.filter(([, ok]) => !ok).map(([d]) => d);
    const wrongD = wrongs.length ? Math.max(...wrongs) : null;
    const [lastD, lastRight] = list[list.length - 1];
    h.set(q.id, { last_d: lastD, last_right: lastRight, k: list.filter(([d, ok]) => ok && (wrongD === null || d > wrongD)).length, last_at: Math.max(...mine.map((a) => a.t)) });
  }
  const st = el.map((q) => {
    const x = h.get(q.id);
    const due_d = x ? (x.last_right ? x.last_d + gap(x.k) : x.last_d + 1) : null;
    return { q, last_d: x?.last_d ?? null, last_right: x ? x.last_right : null, k: x?.k ?? 0, last_at: x?.last_at ?? null, due_d };
  });
  const rd = r.readiness();
  const wk = rd
    .filter((t) => t.answers >= 3 && t.right_n * 10 < t.answers * 7)
    .sort((a, b) => by([a.right_n / a.answers, b.right_n / b.answers], [a.answers, b.answers, "desc"], [a.heading, b.heading], [a.lecture_id, b.lecture_id], [a.part_idx, b.part_idx]))
    .slice(0, 6)
    .map((t, i) => ({ lecture_id: t.lecture_id, part_idx: t.part_idx, t: i + 1 }));
  const wkOf = (s) => wk.find((w) => w.lecture_id === s.q.lecture_id && w.part_idx === s.q.part_idx);
  const isDue = (s) => s.due_d !== null && s.due_d <= today;
  const ranked = (rows) => rows.map((s, i) => ({ s, rk: i + 1 }));

  const picks = [];
  if (lecture === null) {
    const due = ranked(st.filter(isDue).sort((a, b) => by([a.last_right, b.last_right], [a.due_d, b.due_d], [a.last_at, b.last_at], [a.q.id, b.q.id])));
    const inTopic = new Map();
    for (const s of st) {
      const w = wkOf(s);
      if (!w || isDue(s) || !(s.last_at === null || s.last_at <= now - 7 * DAY)) continue;
      inTopic.set(w.t, [...(inTopic.get(w.t) ?? []), s]);
    }
    const weak = [];
    for (const [t, list] of inTopic) {
      list.sort((a, b) =>
        by(
          [a.last_at === null, b.last_at === null, "desc"],
          [a.last_at === null ? (a.q.anchor ?? INT_MAX) : null, b.last_at === null ? (b.q.anchor ?? INT_MAX) : null],
          [a.last_at === null ? a.q.created_at : null, b.last_at === null ? b.q.created_at : null],
          [a.last_at, b.last_at],
          [a.q.step ?? null, b.q.step ?? null],
          [a.q.id, b.q.id],
        ),
      );
      list.forEach((s, i) => weak.push({ s, order: i * wk.length + t }));
    }
    weak.sort((a, b) => a.order - b.order);
    const fresh = ranked(st.filter((s) => s.last_at === null && !wkOf(s)).sort((a, b) => by([a.q.created_at, b.q.created_at, "desc"], [a.q.id, b.q.id])));
    for (const x of due.slice(0, 20)) picks.push({ pool: "due", ...x });
    weak.slice(0, 20).forEach((x, i) => picks.push({ pool: "weak", s: x.s, rk: i + 1 }));
    for (const x of fresh.slice(0, 20)) picks.push({ pool: "new", ...x });
  } else {
    const tier = (s) => (isDue(s) ? 0 : s.last_at === null ? 1 : 2);
    const list = [...st].sort((a, b) =>
      by(
        [tier(a), tier(b)],
        [isDue(a) ? a.last_right : null, isDue(b) ? b.last_right : null],
        [isDue(a) ? a.due_d : null, isDue(b) ? b.due_d : null],
        [a.last_at === null ? (a.q.anchor ?? INT_MAX) : null, b.last_at === null ? (b.q.anchor ?? INT_MAX) : null],
        [a.last_at === null ? a.q.created_at : null, b.last_at === null ? b.q.created_at : null],
        [a.last_at, b.last_at],
        [a.q.step ?? null, b.q.step ?? null],
        [a.q.id, b.q.id],
      ),
    );
    list.forEach((s, i) => picks.push({ pool: ["due", "new", "rest"][tier(s)], s, rk: i + 1 }));
  }
  const TIER = { due: 0, weak: 1, new: 2, rest: 3 };
  return picks
    .sort((a, b) => TIER[a.pool] - TIER[b.pool] || a.rk - b.rk)
    .map(({ pool, s, rk }) => {
      const t = rd.find((x) => x.lecture_id === s.q.lecture_id && x.part_idx === s.q.part_idx);
      return {
        question_id: s.q.id, lecture_id: s.q.lecture_id, part_idx: s.q.part_idx,
        heading: db.sections.find((x) => x.lecture_id === s.q.lecture_id && x.idx === s.q.part_idx)?.title ?? "",
        kind: s.q.kind, series: s.q.series ?? null, step: has(s.q.step) ? s.q.step : null, pool, rank: rk,
        last_day: s.last_d === null ? null : dateOfDay(s.last_d), last_right: s.last_right, streak: s.k,
        due_day: s.due_d === null ? null : dateOfDay(s.due_d), topic_n: t?.answers ?? 0, topic_r: t?.right_n ?? 0,
      };
    });
}

module.exports = {
  seed(db) {
    db.smartMock = { failNext: false, calls: [], sent: new Map() };
  },

  async rest({ method, path, body, who, db, json: answer, refuse: deny, check }) {
    if (method !== "POST" || path !== "/rest/v1/rpc/study_my_smart" || !db.smartMock) return undefined;
    check.rpc("study_my_smart", body, `${method} ${path}`);
    const me = who?.id ?? null;
    const M = db.smartMock;
    M.calls.push({ who: me, body: body ?? {} });
    if (M.failNext) {
      M.failNext = false;
      await deny("group not found");
      return true;
    }
    if (!me) {
      await deny("not signed in");
      return true;
    }
    if (!member(db, me, body?.p_group)) {
      await deny("group not found");
      return true;
    }
    const rows = smartRows(db, me, body);
    M.sent.set(me, rows);
    await answer(rows);
    return true;
  },

  smartRows,
};
