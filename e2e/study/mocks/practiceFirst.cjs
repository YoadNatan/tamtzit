// Practice first's part of the e2e mock (slice 1, section D 1;
// docs/study/practice-first.md), in memory. The shared mock loads it for
// every script (every plugin in e2e/study/mocks/ is), so a build with
// VITE_STUDY_PRACTICE_FIRST finds section D's two reads in any flow. It
// plays the SQL's rules (supabase/study-schema.sql, SECTION D) over the
// other plugins' rows: the lectures, sections and reads (mock.cjs), the
// questions, answers and points (mocks/practice.cjs), the sets, their items,
// marks and attempts (mocks/sets.cjs), the courses (mocks/courses.cjs), the
// past exams (mocks/exams.cjs) and the group plans (mocks/plan.cjs):
//   rpc/study_my_practice_step  {day, lecture, coverage, again, read, mixed, exam, tips}:
//                               with p_lecture its bank, coverage and the member's read;
//                               without, ״היום״'s steps; always the two tips' facts;
//   rpc/study_course_coverage   {course, lectures}: each ready lecture of the course, its
//                               practicable questions and points.
// Errors with the SQL's texts: 'not signed in', 'group not found', 'lecture
// not found', 'course not found', 'off'. Days are study days (04:00 Israel
// time, shared/study/day.ts, ported here), except an exam's: Israel's
// calendar days, as the course page counts them (mocks/courses.cjs).
// Levers, on db.pf:
//   override   an object merged into the step's answer, or a function (answer, body) => answer
//   fail       true: both reads fail as on a database without section D (PGRST202, 404);
//              a function's name ("study_course_coverage"): that one only
//   switches   the SQL's feature switches the reads look at: { qsets, courses } (both on)
//   calls      every call (fn, who, body)
//   creates    every "create" of op "questions" ({ body, who, at }), seen before
//              mocks/practice.cjs answers it (apiGuard)
// The scripts' helpers (on the module): studyDay(ms), calendarDay(ms), dayStart(day),
// dateOfDay(day), dayOfDate(iso), keyOf(text).
const DAY_MS = 86_400_000;
const HOUR = 3_600_000;
const PARTS = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function wall(ms) {
  const p = {};
  for (const x of PARTS.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), min: Number(p.minute) };
}
/** shared/study/day.ts's studyDay: Israel's date, minus one before 04:00 (days since 1970-01-01). */
function studyDay(ms) {
  const w = wall(ms);
  const day = Date.UTC(w.y, w.m - 1, w.d) / DAY_MS;
  return w.h < 4 ? day - 1 : day;
}
/** Israel's calendar date (days since 1970-01-01): an exam's days count from it (study_private.pf_exam). */
function calendarDay(ms) {
  const w = wall(ms);
  return Date.UTC(w.y, w.m - 1, w.d) / DAY_MS;
}
/** The instant a study day starts: 04:00 Israel time on its date. */
function dayStart(day) {
  let t = day * DAY_MS + 4 * HOUR;
  for (let i = 0; i < 2; i++) {
    const w = wall(t);
    t += day * DAY_MS + 4 * HOUR - Date.UTC(w.y, w.m - 1, w.d, w.h, w.min);
  }
  return t;
}
const dateOfDay = (day) => new Date(day * DAY_MS).toISOString().slice(0, 10);
const dayOfDate = (iso) => Date.parse(`${String(iso).slice(0, 10)}T00:00:00Z`) / DAY_MS;
// shared/study/courseKey.ts (the SQL's study_private.course_key).
const keyOf = (s) => String(s ?? "").replace(/[​-‏‪-‮⁠⁦-⁩]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const at = (x) => (x ? Date.parse(x) : NaN);

/** Section D 1's reads over the mock's rows, for the member `me` in the group. */
function reads(db, me) {
  const P = db.practice ?? { questions: [], answers: [], points: [] };
  const group = db.group.id;
  const now = Date.now();
  const today = studyDay(now);
  const lectureOf = (id) => db.lectures.find((l) => l.id === id) ?? null;
  const live = (l) => l && l.group_id === group && !l.deleted_at;
  const ready = (l) => live(l) && l.status === "ready";
  // study_private.pf_bank_n: active, keyed, not hidden, not stale.
  const bank = (lid) => P.questions.filter((q) => q.lecture_id === lid && !q.retired_at && !q.hidden_at && !q.stale_at && q.has_key !== false);
  const mine = () => (P.answers ?? []).filter((a) => a.user_id === me);
  const answeredIds = () => new Set(mine().map((a) => a.question_id));
  const unanswered = (lid) => {
    const done = answeredIds();
    return bank(lid).filter((q) => !done.has(q.id)).length;
  };
  const qOf = (id) => P.questions.find((q) => q.id === id) ?? null;
  // study_private.pf_answered_since: each question once, whatever its state now.
  const answeredSince = (lid, since) => new Set(mine().filter((a) => qOf(a.question_id)?.lecture_id === lid && at(a.answered_at) >= at(since)).map((a) => a.question_id)).size;
  const pointsOf = (lid) => (P.points ?? []).filter((p) => p.lecture_id === lid);
  const myReads = () => db.reads.filter((r) => r.user_id === me);
  const exams = () => db.examsMock?.exams ?? [];
  const readyExam = (e) => e.group_id === group && (e.kind ?? "exam") === "exam" && e.status === "ready" && !e.deleted_at;
  return { P, group, now, today, lectureOf, live, ready, bank, unanswered, answeredSince, pointsOf, myReads, exams, readyExam, qOf, mine };
}

function lectureStep(db, me, l) {
  const r = reads(db, me);
  const pts = r.pointsOf(l.id);
  const covered = pts.filter((p) => r.P.questions.some((q) => q.lecture_id === l.id && !q.retired_at && !q.hidden_at && (q.points ?? []).includes(p.id))).length;
  const today = new Set(r.mine().filter((a) => r.qOf(a.question_id)?.lecture_id === l.id && studyDay(at(a.answered_at)) === r.today).map((a) => a.question_id)).size;
  const key = keyOf(l.course);
  const lecture = {
    id: l.id, title: l.title, course: l.course, ready: l.status === "ready",
    questions: r.bank(l.id).length,
    unanswered: r.unanswered(l.id),
    answered_today: today,
    read_at: db.reads.find((x) => x.lecture_id === l.id && x.user_id === me)?.read_at ?? null,
    course_exam: key !== "" && r.exams().some((e) => r.readyExam(e) && keyOf(e.course) === key),
  };
  // study_private.coverage_percent: 0 without points, 100 only when all are covered, else at most 99.
  const percent = (n, c) => (n <= 0 ? 0 : c >= n ? 100 : Math.min(99, Math.round((100 * Math.max(c, 0)) / n)));
  return { lecture, coverage: pts.length > 0 ? { points: pts.length, covered, percent: percent(pts.length, covered) } : null };
}

function againStep(db, me) {
  const Q = db.qsetsMock;
  if (!Q || db.pf.switches.qsets === false) return null;
  const r = reads(db, me);
  const rows = [];
  for (const s of Q.sets) {
    if (s.group_id !== r.group || (s.kind ?? "lecture") !== "lecture" || s.created_by !== me || s.state !== "ready" || s.deleted_at) continue;
    const l = r.lectureOf(s.lecture_id);
    if (!l || l.deleted_at) continue;
    const size = Q.items.filter((i) => i.set_id === s.id).length;
    const tries = Q.attempts.filter((a) => a.set_id === s.id && a.user_id === me);
    if (size <= 0 || tries.length !== 1 || !tries[0].finished_at) continue;
    const fin = at(tries[0].finished_at);
    if (fin > r.now - 18 * HOUR || fin < r.now - 4 * DAY_MS || studyDay(fin) >= r.today) continue;
    if (Q.marks.some((m) => m.set_id === s.id && m.user_id === me && m.hidden_at)) continue;
    rows.push({ set_id: s.id, lecture_id: s.lecture_id, lecture_title: l.title, title: s.title, size, finished_at: tries[0].finished_at, days: r.today - studyDay(fin), fin });
  }
  rows.sort((a, b) => a.fin - b.fin || (a.set_id < b.set_id ? -1 : 1));
  if (!rows.length) return null;
  const { fin, ...out } = rows[0];
  return out;
}

function readStep(db, me) {
  const r = reads(db, me);
  const rows = r
    .myReads()
    .map((x) => ({ x, l: r.lectureOf(x.lecture_id) }))
    .filter(({ x, l }) => r.ready(l) && at(x.read_at) >= r.now - 3 * DAY_MS)
    .map(({ x, l }) => ({ x, l, answered: r.answeredSince(l.id, x.read_at) }))
    .filter((o) => o.answered < 5)
    .sort((a, b) => at(b.x.read_at) - at(a.x.read_at) || (a.l.id < b.l.id ? -1 : 1));
  if (!rows.length) return null;
  const { x, l, answered } = rows[0];
  return { lecture_id: l.id, title: l.title, course: l.course, read_at: x.read_at, answered, unanswered: r.unanswered(l.id), questions: r.bank(l.id).length, points: r.pointsOf(l.id).length };
}

function mixedStep(db, me) {
  const r = reads(db, me);
  const per = new Map();
  for (const x of r.myReads()) {
    const l = r.lectureOf(x.lecture_id);
    if (!r.ready(l) || keyOf(l.course) === "" || r.bank(l.id).length <= 0) continue;
    const k = keyOf(l.course);
    const p = per.get(k) ?? { k, rows: [] };
    p.rows.push({ course: String(l.course).trim(), read_at: x.read_at });
    per.set(k, p);
  }
  const groups = [...per.values()]
    .filter((p) => p.rows.length >= 2)
    .map((p) => {
      const sorted = [...p.rows].sort((a, b) => at(b.read_at) - at(a.read_at));
      return { k: p.k, course: sorted[0].course, lectures: p.rows.length, last: at(sorted[0].read_at) };
    })
    .sort((a, b) => b.last - a.last || (a.k < b.k ? -1 : 1));
  if (!groups.length) return null;
  const g = groups[0];
  const questions = db.lectures.filter((l) => r.ready(l) && keyOf(l.course) === g.k).reduce((n, l) => n + r.bank(l.id).length, 0);
  return { course: g.course, lectures: g.lectures, questions };
}

function examStep(db, me) {
  const C = db.coursesMock;
  if (!C || db.pf.switches.courses === false) return null;
  require("./courses.cjs").ensure(db);
  const r = reads(db, me);
  const plans = (db.planMock?.plans ?? []).filter((p) => p.group_id === r.group && p.state === "active");
  const today = calendarDay(r.now);
  const ranked = C.rows
    .filter((c) => c.group_id === r.group && !c.deleted_at && c.exam_date)
    .map((c) => ({ c, days: dayOfDate(c.exam_date) - today }))
    .filter(({ days }) => days >= 1 && days <= 21)
    .filter(({ c }) => {
      const ids = db.lectures.filter((l) => r.live(l) && keyOf(l.course) === c.name_key).map((l) => l.id);
      return !plans.some((p) => (p.lecture_ids ?? []).some((id) => ids.includes(id)));
    })
    .map(({ c, days }) => {
      const ls = db.lectures.filter((l) => r.ready(l) && keyOf(l.course) === c.name_key).map((l) => r.bank(l.id).length);
      return { c, days, lectures: ls.length, with_q: ls.filter((n) => n > 0).length, questions: ls.reduce((a, b) => a + b, 0) };
    })
    .filter((x) => x.lectures > 0)
    .sort((a, b) => (a.c.exam_date < b.c.exam_date ? -1 : a.c.exam_date > b.c.exam_date ? 1 : a.c.name < b.c.name ? -1 : a.c.name > b.c.name ? 1 : a.c.id < b.c.id ? -1 : 1));
  if (!ranked.length) return null;
  const a = ranked[0];
  const b = ranked[1] ?? null;
  const simulation = r.exams().some((e) => r.readyExam(e) && keyOf(e.course) === a.c.name_key && r.P.questions.filter((q) => q.exam_id === e.id && !q.retired_at).length >= 5);
  return {
    course_id: a.c.id, course: a.c.name, exam_date: a.c.exam_date, days: a.days, lectures: a.lectures, with_questions: a.with_q, without: a.lectures - a.with_q,
    questions: a.questions, simulation, other: b ? { course_id: b.c.id, course: b.c.name, exam_date: b.c.exam_date, days: b.days } : null,
  };
}

function tipsStep(db, me) {
  const r = reads(db, me);
  const recent = r.mine().filter((a) => r.qOf(a.question_id)?.group_id === r.group && studyDay(at(a.answered_at)) > r.today - 7);
  let one = null;
  if (recent.length) {
    const days = new Set(recent.map((a) => studyDay(at(a.answered_at))));
    const lectures = recent.map((a) => r.qOf(a.question_id).lecture_id);
    const distinct = new Set(lectures.filter(Boolean));
    if (days.size >= 3 && distinct.size === 1 && lectures.every(Boolean)) {
      const id = [...distinct][0];
      const course = String(r.lectureOf(id)?.course ?? "").trim();
      one = { lecture_id: id, course: course || null };
    }
  }
  const unpractised = r
    .myReads()
    .map((x) => ({ x, l: r.lectureOf(x.lecture_id) }))
    .filter(({ x, l }) => r.ready(l) && at(x.read_at) >= r.now - 14 * DAY_MS && r.answeredSince(l.id, x.read_at) < 5).length;
  return { one_lecture: one, unpractised };
}

/** study_my_practice_step's answer, or an error's text. */
function practiceStep(db, me, body) {
  if (!me) return { error: "not signed in" };
  if (!body.p_group || body.p_group !== db.group.id || !db.members.some((m) => m.user_id === me)) return { error: "group not found" };
  const out = { day: dateOfDay(studyDay(Date.now())), lecture: null, coverage: null, again: null, read: null, mixed: null, exam: null, tips: null };
  if (body.p_lecture) {
    const l = db.lectures.find((x) => x.id === body.p_lecture && x.group_id === body.p_group && !x.deleted_at);
    if (!l) return { error: "lecture not found" };
    Object.assign(out, lectureStep(db, me, l));
  } else {
    out.again = againStep(db, me);
    out.read = readStep(db, me);
    out.mixed = mixedStep(db, me);
    out.exam = examStep(db, me);
  }
  out.tips = tipsStep(db, me);
  const o = db.pf.override;
  return { ok: typeof o === "function" ? o(out, body) : o ? { ...out, ...o } : out };
}

/** study_course_coverage's answer, or an error's text. */
function courseCoverage(db, me, body) {
  if (!me) return { error: "not signed in" };
  const C = db.coursesMock;
  if (C) require("./courses.cjs").ensure(db);
  const co = C?.rows.find((x) => x.id === body.p_course && !x.deleted_at) ?? null;
  if (!co || co.group_id !== db.group.id || !db.members.some((m) => m.user_id === me)) return { error: "course not found" };
  if (db.pf.switches.courses === false) return { error: "off" };
  const r = reads(db, me);
  const lectures = db.lectures
    .filter((l) => r.ready(l) && keyOf(l.course) === co.name_key)
    .sort((a, b) => {
      if (a.lecture_date !== b.lecture_date) {
        if (!a.lecture_date) return 1;
        if (!b.lecture_date) return -1;
        return a.lecture_date < b.lecture_date ? -1 : 1;
      }
      if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
      return a.id < b.id ? -1 : 1;
    })
    .map((l) => ({ id: l.id, title: l.title, questions: r.bank(l.id).length, points: r.pointsOf(l.id).length }));
  return { ok: { course: { id: co.id, name: co.name, exam_date: co.exam_date ?? null }, lectures } };
}

const FNS = { study_my_practice_step: practiceStep, study_course_coverage: courseCoverage };

module.exports = {
  studyDay,
  calendarDay,
  dayStart,
  dateOfDay,
  dayOfDate,
  keyOf,
  seed(db) {
    db.pf = { override: null, fail: false, switches: { qsets: true, courses: true }, calls: [], creates: [] };
  },

  async rest({ method, path, body, who, db, json: answer, refuse: deny, check }) {
    const m = /^\/rest\/v1\/rpc\/(study_my_practice_step|study_course_coverage)$/.exec(path);
    if (!m || !db.pf) return undefined;
    const fn = m[1];
    const where = `${method} ${path}`;
    check.rpc(fn, body, where);
    const me = who?.id ?? null;
    db.pf.calls.push({ fn, who: me, body });
    if (db.pf.fail === true || db.pf.fail === fn) {
      await answer({ code: "PGRST202", details: null, hint: null, message: `Could not find the function public.${fn} in the schema cache` }, 404);
      return true;
    }
    const r = FNS[fn](db, me, body ?? {});
    if (r.error) await deny(r.error);
    else await answer(r.ok);
    return true;
  },

  /** Logs "create" of op "questions" (the one tap's proof) before mocks/practice.cjs answers it. */
  async apiGuard(req, res, db, body) {
    if (!db.pf || !body || body.op !== "questions" || body.action !== "create") return undefined;
    const p = new URL(req.url, "http://x").pathname;
    if (p !== "/api/study/ai" || req.method !== "POST") return undefined;
    const m = /^Bearer tok-(\d+)$/.exec(req.headers.authorization || "");
    const who = m ? `${m[1].padStart(8, "0")}-0000-4000-8000-${m[1].padStart(12, "0")}` : null;
    db.pf.creates.push({ body, who, at: Date.now() });
    return undefined;
  },
};
