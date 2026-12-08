// Remember over time's part of the e2e mock (slice 2, section D 2;
// docs/study/review.md), in memory. The shared mock loads it for every
// script (every plugin in e2e/study/mocks/ is), so a build with
// VITE_STUDY_REVIEW finds section D 2's two functions in any flow:
//   rpc/study_my_review   (p_group[, p_now, p_hidden]) the member's review rows, oldest due
//                         first: only the rows a script seeded, so every other script on
//                         the set "rv" sees none (slice 1's after-reading line, Today's
//                         rows and the guide's walks stay as they are); the questions in
//                         p_hidden are not key questions (D2-16b: never asked, never
//                         counted, and a row with fewer than 3 others has no review);
//   rpc/study_review_pref (p_group[, p_on, p_lecture, p_skip]) {review, skip: [{id, title}]},
//                         the stopped lectures newest first (newest last inside, 200 at most).
// It plays the SQL's rules (supabase/study-schema.sql, D2-4 to D2-6) over the
// practice mock's answers (mocks/practice.cjs's study_answer_question pushes
// each to db.practice.answers): the next study_my_review moves a due row by
// the member's answers to its questions recorded since the row was last read.
// The latest answers since the step was due count: at least min(4, n) right
// and none wrong → the step is done (the next one due today + its gap, or
// ״done״ after the fifth); otherwise the step stays open, due tomorrow
// (״later״), with key_left = the wrong ones and as many more as the step
// still needs, asked = how many were answered, and question_ids wrong
// first, then the unanswered, then the right ones. A row moved so is sat
// today (sat_today true, until nextDay). Days are study days (04:00 Israel
// time; mocks/practiceFirst.cjs's helpers). None while the switch is off;
// none for a stopped lecture, a deleted one or one not ready.
// Errors with the SQL's texts: 'not signed in', 'group not found',
// 'lecture not found'.
// Levers, on db.reviewMock:
//   seed(userId, rows)  the member's rows (partial: lecture_id and question_ids; the rest
//                       defaults: step 1, due today, read the day before, key_total n,
//                       key_left min(4, n), asked 0, no case, not sat today); replaces her rows
//   nextDay()           every row due tomorrow is due today (its read day a day further
//                       back), and none is sat today: the scripts' "next day"
//   failNext            "study_my_review", "study_review_pref" or true: the next such call
//                       fails with 'group not found' (one call only)
//   calls               every call ({ fn, who, body })
//   rows, prefs         Map<userId, Row[]>, Map<userId, { review, skip: lectureId[] }>
const { studyDay, dateOfDay, dayOfDate } = require("./practiceFirst.cjs");

const GAPS = [1, 3, 7, 14, 30];
const toDay = (x) => (typeof x === "number" ? x : dayOfDate(x));

function setup(db) {
  const R = {
    rows: new Map(),
    prefs: new Map(),
    calls: [],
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
          return {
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
            // The mock's own: the key questions in reading order, the latest answers since the
            // step was due, how many of db.practice.answers this row has seen, and the study
            // day it was last sat (sat_today).
            keys: ids,
            window: new Map(),
            mark,
            satDay: r.sat_today ? today : null,
          };
        }),
      );
    },
    nextDay() {
      const today = studyDay(Date.now());
      for (const rows of R.rows.values())
        for (const r of rows) {
          r.satDay = null;
          if (r.state !== "later" || dayOfDate(r.due_day) > today + 1) continue;
          r.state = "due";
          r.due_day = dateOfDay(today);
          r.read_day = dateOfDay(dayOfDate(r.read_day) - 1);
        }
    },
  };
  return R;
}

/** The member's answers since each due row was last read move it (D2-4's rule, played); the
 *  hidden questions are not key questions (D2-16b). */
function advance(db, me, hidden) {
  const R = db.reviewMock;
  const answers = db.practice?.answers ?? [];
  const today = studyDay(Date.now());
  for (const row of R.rows.get(me) ?? []) {
    const keys = row.keys.filter((id) => !hidden.has(id));
    const since = answers.slice(row.mark).filter((a) => a.user_id === me && keys.includes(a.question_id));
    row.mark = answers.length;
    if (row.state !== "due" || !since.length) continue;
    row.satDay = today;
    for (const a of since) row.window.set(a.question_id, a.correct === true);
    const need = Math.min(4, row.key_total - (row.keys.length - keys.length));
    const right = keys.filter((id) => row.window.get(id) === true).length;
    const wrong = keys.filter((id) => row.window.get(id) === false);
    const caseOf = new Map(row.question_ids.map((id, i) => [id, row.cases[i] === true]));
    const order = (ids) => ({ question_ids: ids.slice(0, 8), cases: ids.slice(0, 8).map((id) => caseOf.get(id) === true) });
    if (right >= need && wrong.length === 0) {
      if (row.step >= 5) {
        Object.assign(row, { state: "done", key_left: 0, asked: 0, question_ids: [], cases: [] });
        continue;
      }
      // The next step asks first what this one did not (D2-4: so the 10-minute days move on through the lecture).
      const ids = [...row.keys.filter((id) => !row.window.has(id)), ...row.keys.filter((id) => row.window.has(id))];
      Object.assign(row, { step: row.step + 1, state: "later", due_day: dateOfDay(today + GAPS[row.step]), key_left: need, asked: 0, ...order(ids) });
      row.window = new Map();
      continue;
    }
    const ids = [...wrong, ...row.keys.filter((id) => !row.window.has(id)), ...row.keys.filter((id) => row.window.get(id) === true)];
    Object.assign(row, { state: "later", due_day: dateOfDay(today + 1), key_left: wrong.length + Math.max(0, need - right - wrong.length), asked: keys.filter((id) => row.window.has(id)).length, ...order(ids) });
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
  const pref = prefOf(db, me);
  const hidden = new Set(Array.isArray(body.p_hidden) ? body.p_hidden : []);
  advance(db, me, hidden);
  if (!pref.review) return { ok: [] };
  const today = studyDay(Date.now());
  const live = (id) => db.lectures.some((l) => l.id === id && l.group_id === db.group.id && !l.deleted_at && l.status === "ready");
  const rows = (db.reviewMock.rows.get(me) ?? [])
    .filter((r) => live(r.lecture_id) && !pref.skip.includes(r.lecture_id))
    .map(({ keys, window, mark, satDay, ...r }) => {
      const total = r.key_total - keys.filter((id) => hidden.has(id)).length;
      const shown = r.question_ids.map((id, i) => [id, r.cases[i] === true]).filter(([id]) => !hidden.has(id));
      return { ...r, key_total: total, key_left: Math.min(r.key_left, total), question_ids: shown.map(([id]) => id), cases: shown.map(([, c]) => c), sat_today: satDay === today };
    })
    .filter((r) => r.key_total >= 3)
    .sort((a, b) => (a.due_day !== b.due_day ? (a.due_day < b.due_day ? -1 : 1) : a.lecture_id < b.lecture_id ? -1 : 1));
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
