// Remember over time's part of the e2e mock (slice 2, section D 2;
// docs/study/review.md), in memory. The shared mock loads it for every
// script (every plugin in e2e/study/mocks/ is), so a build with
// VITE_STUDY_REVIEW finds section D 2's two functions in any flow:
//   rpc/study_my_review   (p_group[, p_now, p_hidden]) the member's review rows, oldest due
//                         first: only the rows a script seeded, so every other script on
//                         the set "rv" sees none (slice 1's after-reading line, Today's
//                         rows and the guide's walks stay as they are); the questions in
//                         p_hidden are never asked and not counted in key_total (fewer
//                         than 3 others: no row), while their answers still count (D2-4);
//                         a lecture stopped or in the group's active plan (mocks/plan.cjs)
//                         comes only while sat today, with gone true (D2-5);
//   rpc/study_review_pref (p_group[, p_on, p_lecture, p_skip]) {review, skip: [{id, title}]},
//                         the stopped lectures newest first (newest last inside, 200 at most).
// It plays the SQL's rules (supabase/study-schema.sql, D2-4 to D2-6) over the
// practice mock's answers (mocks/practice.cjs's study_answer_question pushes
// each to db.practice.answers): the next study_my_review moves a row by the
// member's answers to its key questions recorded since the row was last read.
// Every answer counts since the last review; while the step is open and due
// by today, the latest answers since the step was due count for it: at least
// min(4, n) right, n the visible key questions (a right answer to a hidden one
// counts: hiding works forward), and none of the visible ones wrong (a hidden
// one's wrong answer never blocks) → the step is done (the next one due today
// + its gap, or ״done״ after the fifth); otherwise it stays open, due tomorrow
// (״later״), with key_left = the visible wrong ones and as many more as the
// step still needs, and asked = how many visible ones were answered. A row so
// answered is sat today (sat_today true, until nextDay), hidden questions'
// answers too. question_ids in the SQL's five tiers, each in the row's order:
// wrong since the step was due, wrong since the last review (not answered
// since the step was due), not answered since the last review, answered since
// it but not since the step was due, right since then. Days are study days
// (04:00 Israel time; mocks/practiceFirst.cjs's helpers). It counts no late
// days: a row's step moves only by answers (a seeded step stays that step
// however overdue, where the SQL would count it as the next). None while the
// switch is off; none for a deleted lecture or one not ready.
// Errors with the SQL's texts: 'not signed in', 'group not found',
// 'lecture not found'.
// Levers, on db.reviewMock:
//   seed(userId, rows)  the member's rows (partial: lecture_id and question_ids; the rest
//                       defaults: step 1, due today, read the day before, key_total n,
//                       key_left min(4, n), asked 0, no case, not sat today; seen: the
//                       latest answers since the last review, before the step was due,
//                       { questionId: right }); replaces the member's rows
//   nextDay()           a day passes: every open row's dates move a day back (its step's own
//                       due day, the day it is sent as due, its read day), so a row due
//                       tomorrow is due today and a step begun today is due since its own due
//                       day, as in the SQL; none is sat today: the scripts' "next day"
//   failNext            "study_my_review", "study_review_pref" or true: the next such call
//                       fails with 'group not found' (one call only)
//   calls               every call ({ fn, who, body })
//   sent                Map<userId, Row[]>: the rows the member's last study_my_review sent
//   rows, prefs         Map<userId, Row[]>, Map<userId, { review, skip: lectureId[] }>
const { studyDay, dateOfDay, dayOfDate } = require("./practiceFirst.cjs");

const GAPS = [1, 3, 7, 14, 30];
const toDay = (x) => (typeof x === "number" ? x : dayOfDate(x));

function setup(db) {
  const R = {
    rows: new Map(),
    prefs: new Map(),
    calls: [],
    sent: new Map(),
    failNext: null,
    seed(userId, rows) {
      const today = studyDay(Date.now());
      const mark = db.practice?.answers?.length ?? 0;
      R.rows.set(
        userId,
        rows.map((r) => {
          const ids = [...(r.question_ids ?? [])];
          const due = toDay(r.due_day ?? today);
          const lecture = db.lectures.find((l) => l.id === r.lecture_id);
          const row = {
            lecture_id: r.lecture_id,
            title: r.title ?? lecture?.title ?? "",
            step: r.step ?? 1,
            due_day: dateOfDay(due),
            state: r.state ?? (due <= today ? "due" : "later"),
            key_total: r.key_total ?? ids.length,
            key_left: r.key_left ?? Math.min(4, ids.length),
            asked: r.asked ?? 0,
            question_ids: ids,
            cases: r.cases ?? ids.map(() => false),
            read_day: dateOfDay(toDay(r.read_day ?? due - 1)),
            // The mock's own: the key questions in the row's order and which are cases, the open
            // step's due day, the latest answers since the last review (prev), since the step was
            // due (window) and today (day), how many of db.practice.answers this row has seen, and
            // the study day it was last sat (sat_today).
            keys: ids,
            caseOf: new Map(ids.map((id, i) => [id, (r.cases ?? [])[i] === true])),
            vd: due,
            prev: new Map(Object.entries(r.seen ?? {})),
            window: new Map(),
            day: new Map(),
            mark,
            satDay: r.sat_today ? today : null,
          };
          // Answers seen before the step was due put the row in the SQL's tiers from the start.
          if (r.seen) row.question_ids = tiered(row);
          return row;
        }),
      );
    },
    nextDay() {
      const today = studyDay(Date.now());
      for (const rows of R.rows.values())
        for (const r of rows) {
          r.satDay = null;
          r.day = new Map();
          if (r.state === "done") continue;
          // Not sat the next day, an open step is sent with its own due day (the SQL's v_d).
          r.vd -= 1;
          r.due_day = dateOfDay(r.vd);
          r.state = r.vd <= today ? "due" : "later";
          r.read_day = dateOfDay(dayOfDate(r.read_day) - 1);
        }
    },
  };
  return R;
}

/** The row's key questions in the SQL's five tiers (D2-4), each in the row's order. */
function tiered(row) {
  const tier = (id) => (row.window.get(id) === false ? 0 : !row.prev.has(id) ? 2 : row.prev.get(id) === false ? 1 : !row.window.has(id) ? 3 : 4);
  return row.keys
    .map((id, i) => [id, i])
    .sort((a, b) => tier(a[0]) - tier(b[0]) || a[1] - b[1])
    .map(([id]) => id);
}

/** The member's answers since each row was last read move it (D2-4's rule, played): every key
 *  question's answer counts (a hidden one's right answer toward the step, any toward the day sat);
 *  only the visible ones are asked, and only their wrong answers block. */
function advance(db, me, hidden) {
  const R = db.reviewMock;
  const answers = db.practice?.answers ?? [];
  const today = studyDay(Date.now());
  for (const row of R.rows.get(me) ?? []) {
    const since = answers.slice(row.mark).filter((a) => a.user_id === me && row.keys.includes(a.question_id));
    row.mark = answers.length;
    if (!since.length || row.state === "done") continue;
    for (const a of since) {
      row.prev.set(a.question_id, a.correct === true);
      row.day.set(a.question_id, a.correct === true);
    }
    // Only an open step due by today takes them (a script may set a row due outright).
    if (row.state !== "due" && row.vd > today) {
      row.question_ids = tiered(row);
      continue;
    }
    row.satDay = today;
    for (const a of since) row.window.set(a.question_id, a.correct === true);
    const visible = row.keys.filter((id) => !hidden.has(id));
    const need = Math.min(4, row.key_total - (row.keys.length - visible.length));
    const right = row.keys.filter((id) => row.window.get(id) === true).length;
    const wrong = visible.filter((id) => row.window.get(id) === false).length;
    if (right >= need && wrong === 0) {
      if (row.step >= 5) {
        Object.assign(row, { state: "done", key_left: 0, asked: 0, question_ids: [], cases: [] });
        continue;
      }
      // The next step: due its gap after today; the last review is today's.
      row.vd = today + GAPS[row.step];
      row.window = new Map();
      row.prev = new Map(row.day);
      Object.assign(row, { step: row.step + 1, state: "later", due_day: dateOfDay(row.vd), key_left: need, asked: 0, question_ids: tiered(row) });
      continue;
    }
    Object.assign(row, {
      state: "later",
      due_day: dateOfDay(today + 1),
      key_left: wrong + Math.max(0, need - right - wrong),
      asked: visible.filter((id) => row.window.has(id)).length,
      question_ids: tiered(row),
    });
  }
}

const prefOf = (db, me) => {
  const R = db.reviewMock;
  if (!R.prefs.has(me)) R.prefs.set(me, { review: true, skip: [] });
  return R.prefs.get(me);
};
const member = (db, me, group) => Boolean(group) && group === db.group.id && db.members.some((m) => m.user_id === me);

/** study_my_review's rows, or an error's text. */
function myReview(db, me, body) {
  if (!me) return { error: "not signed in" };
  if (!member(db, me, body.p_group)) return { error: "group not found" };
  const R = db.reviewMock;
  const pref = prefOf(db, me);
  const hidden = new Set(Array.isArray(body.p_hidden) ? body.p_hidden : []);
  advance(db, me, hidden);
  if (!pref.review) {
    R.sent.set(me, []);
    return { ok: [] };
  }
  const today = studyDay(Date.now());
  const live = (id) => db.lectures.some((l) => l.id === id && l.group_id === db.group.id && !l.deleted_at && l.status === "ready");
  const inPlan = (id) => (db.planMock?.plans ?? []).some((p) => p.group_id === db.group.id && p.state === "active" && (p.lecture_ids ?? []).includes(id));
  const rows = (R.rows.get(me) ?? [])
    .filter((r) => live(r.lecture_id))
    .map(({ keys, caseOf, vd, prev, window, day, mark, satDay, ...r }) => {
      const total = r.key_total - keys.filter((id) => hidden.has(id)).length;
      const shown = r.question_ids.filter((id) => !hidden.has(id)).slice(0, 8);
      const gone = pref.skip.includes(r.lecture_id) || inPlan(r.lecture_id);
      return { ...r, key_total: total, key_left: Math.min(r.key_left, total), question_ids: shown, cases: shown.map((id) => caseOf.get(id) === true), sat_today: satDay === today, gone };
    })
    .filter((r) => r.key_total >= 3 && (!r.gone || r.sat_today))
    .sort((a, b) => (a.due_day !== b.due_day ? (a.due_day < b.due_day ? -1 : 1) : a.lecture_id < b.lecture_id ? -1 : 1));
  R.sent.set(me, rows);
  return { ok: rows };
}

/** study_review_pref's answer, or an error's text. */
function reviewPref(db, me, body) {
  if (!me) return { error: "not signed in" };
  if (!member(db, me, body.p_group)) return { error: "group not found" };
  const lecture = body.p_lecture ?? null;
  const skip = body.p_skip ?? null;
  if (lecture && skip === true && !db.lectures.some((l) => l.id === lecture && l.group_id === db.group.id && !l.deleted_at)) return { error: "lecture not found" };
  const pref = prefOf(db, me);
  if (typeof body.p_on === "boolean") pref.review = body.p_on;
  if (lecture && typeof skip === "boolean") {
    pref.skip = pref.skip.filter((id) => id !== lecture);
    if (skip) pref.skip = [...pref.skip, lecture].slice(-200);
  }
  const titled = pref.skip
    .map((id) => db.lectures.find((l) => l.id === id && l.group_id === db.group.id && !l.deleted_at))
    .filter(Boolean)
    .map((l) => ({ id: l.id, title: l.title }))
    .reverse();
  return { ok: { review: pref.review, skip: titled } };
}

const FNS = { study_my_review: myReview, study_review_pref: reviewPref };

module.exports = {
  seed(db) {
    db.reviewMock = setup(db);
  },

  async rest({ method, path, body, who, db, json: answer, refuse: deny, check }) {
    const m = /^\/rest\/v1\/rpc\/(study_my_review|study_review_pref)$/.exec(path);
    if (!m || !db.reviewMock) return undefined;
    const fn = m[1];
    check.rpc(fn, body, `${method} ${path}`);
    const me = who?.id ?? null;
    const R = db.reviewMock;
    R.calls.push({ fn, who: me, body });
    if (R.failNext === true || R.failNext === fn) {
      R.failNext = null;
      await deny("group not found");
      return true;
    }
    const r = FNS[fn](db, me, body ?? {});
    if (r.error) await deny(r.error);
    else await answer(r.ok);
    return true;
  },
};
