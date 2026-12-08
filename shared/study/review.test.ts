import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { dayOfDate } from "./day.js";
import { REVIEW_GAPS, reviewChip, reviewEndLine, reviewItems, reviewQuestions, reviewSoonLine, type ReviewRow } from "./review.js";
import { cutQueue } from "./today.js";

/* Slice 2 (spec F5; docs/study/review.md): study_my_review's rows as
 * ״החזרה של היום״'s items, a session's questions, its end line and the
 * after-reading line, in the spec's words and the voice of COPY.md. Pure. */

const TODAY = dayOfDate("2026-12-07");
const date = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10);
const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i + 1}`);
const row = (o: Partial<ReviewRow> = {}): ReviewRow => ({
  lecture_id: "l1",
  title: "Antiparasitics",
  step: 1,
  due_day: date(TODAY),
  state: "due",
  key_total: 10,
  key_left: 4,
  asked: 0,
  question_ids: ids(8),
  cases: Array(8).fill(false),
  read_day: date(TODAY - 1),
  sat_today: false,
  gone: false,
  ...o,
});

test("the gaps are SQL's (study_private.review_gap: 1, 3, 7, 14 and 30 days)", () => {
  assert.deepEqual([...REVIEW_GAPS], [1, 3, 7, 14, 30]);
  const sql = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8");
  const m = /function study_private\.review_gap\(p_step int\)[\s\S]*?select \(array\[([\d, ]+)\]\)\[p_step\]/.exec(sql);
  assert.ok(m, "study_private.review_gap is in the SQL");
  assert.deepEqual(m![1].split(",").map((x) => Number(x.trim())), [...REVIEW_GAPS]);
});

test("the chip: when she read it, as ״טעית לפני 3 ימים״", () => {
  assert.equal(reviewChip(1), "קראת אתמול");
  assert.equal(reviewChip(2), "קראת לפני יומיים");
  assert.equal(reviewChip(3), "קראת לפני 3 ימים");
  assert.equal(reviewChip(55), "קראת לפני 55 ימים");
  assert.equal(reviewChip(0), "קראת אתמול", "a lecture read today is never due: no ״היום״ chip");
});

test("reviewItems: only the rows due, oldest due first by `at`, each a session on its lecture", () => {
  const rows = [
    row({ lecture_id: "a", title: "הרצאה א׳", due_day: date(TODAY - 2), read_day: date(TODAY - 6), step: 2 }),
    row({ lecture_id: "b", title: "הרצאה ב׳", asked: 3, key_left: 2, cases: [true, false] }),
    row({ lecture_id: "c", state: "later", due_day: date(TODAY + 1) }),
    row({ lecture_id: "d", state: "done", step: 5 }),
  ];
  const items = reviewItems(rows, TODAY);
  assert.deepEqual(items.map((i) => i.key), ["review:a", "review:b"]);
  assert.deepEqual(items[0], {
    key: "review:a",
    kind: "review",
    seconds: 0,
    at: date(TODAY - 2),
    example: "הרצאה א׳",
    chip: "קראת לפני 6 ימים",
    ref: { route: { v: "practice", s: "u.a" }, cases: Array(8).fill(false), left: undefined, lecture: "a", ids: ids(8) },
  });
  assert.equal(items[1].chip, "קראת אתמול");
  assert.equal(items[1].ref?.left, 2, "a step begun: only what is left");
  assert.deepEqual(items[1].ref?.cases, [true, false]);
  assert.deepEqual(reviewItems([], TODAY), []);
});

test("reviewItems: a row sat today comes as a `sat` marker, never shown, whatever its state", () => {
  const rows = [
    row({ lecture_id: "a" }),
    // The open step answered today: due tomorrow.
    row({ lecture_id: "b", state: "later", due_day: date(TODAY + 1), asked: 2, sat_today: true }),
    // A step done today: the next one later.
    row({ lecture_id: "c", state: "later", step: 3, due_day: date(TODAY + 7), sat_today: true }),
    // The fifth done today.
    row({ lecture_id: "d", state: "done", step: 5, sat_today: true }),
    row({ lecture_id: "e", state: "later", due_day: date(TODAY + 1) }),
  ];
  const items = reviewItems(rows, TODAY);
  assert.deepEqual(items.map((i) => [i.key, i.sat === true]), [
    ["review:a", false],
    ["review:b", true],
    ["review:c", true],
    ["review:d", true],
  ]);
  assert.deepEqual(items[1], { key: "review:b", kind: "review", seconds: 0, at: date(TODAY + 1), sat: true }, "no title, chip or route: nothing to show");
});

test("reviewItems: a gone row (stopped or in the plan, sat today) is only a `sat` marker: it counts toward the day's rows, nothing shows it", () => {
  const rows = [
    // Sat today (the step done, the next in 3 days), then stopped.
    row({ lecture_id: "a", state: "later", step: 2, due_day: date(TODAY + 3), sat_today: true, gone: true }),
    row({ lecture_id: "b", due_day: date(TODAY - 1), read_day: date(TODAY - 2) }),
    // Never sent so (a gone row comes only while sat today): nothing.
    row({ lecture_id: "c", due_day: date(TODAY - 2), gone: true }),
  ];
  const items = reviewItems(rows, TODAY);
  assert.deepEqual(items.map((i) => [i.key, i.sat === true]), [
    ["review:a", true],
    ["review:b", false],
  ]);
  assert.deepEqual(items[0], { key: "review:a", kind: "review", seconds: 0, at: date(TODAY + 3), sat: true }, "no title, chip or route");
  // At 10 minutes it is the day's one: b waits for tomorrow; at 20, b is the second.
  const all = () => true;
  assert.deepEqual(cutQueue(items, 10, all).items, []);
  assert.equal(cutQueue(items, 10, all).rest, 1);
  assert.deepEqual(cutQueue(items, 20, all).items.map((i) => i.key), ["review:b"]);
});

test("reviewQuestions: 4 at 10 minutes, 8 at 20 or 45; a begun step only what is left, never more than the minutes ask", () => {
  assert.deepEqual(reviewQuestions(row(), 10), ids(4));
  assert.deepEqual(reviewQuestions(row(), 20), ids(8));
  assert.deepEqual(reviewQuestions(row(), 45), ids(8));
  assert.deepEqual(reviewQuestions(row({ asked: 2, key_left: 2 }), 20), ids(2));
  assert.deepEqual(reviewQuestions(row({ asked: 5, key_left: 6 }), 10), ids(4));
  assert.deepEqual(reviewQuestions(row({ asked: 0, key_left: 2 }), 10), ids(4), "nothing asked yet: the minutes'");
  assert.deepEqual(reviewQuestions(row({ question_ids: ids(3), cases: [false, false, false] }), 20), ids(3), "only the ones it has");
});

test("reviewQuestions: the questions hidden on this device are left out before the cut", () => {
  const hidden = new Set(["q1", "q3"]);
  assert.deepEqual(reviewQuestions(row(), 10, hidden), ["q2", "q4", "q5", "q6"]);
  assert.deepEqual(reviewQuestions(row(), 20, hidden), ["q2", "q4", "q5", "q6", "q7", "q8"]);
  assert.deepEqual(reviewQuestions(row({ asked: 2, key_left: 2 }), 20, hidden), ["q2", "q4"]);
  assert.deepEqual(reviewQuestions(row(), 10, new Set()), ids(4));
  assert.deepEqual(reviewQuestions(row(), 10, new Set(ids(8))), [], "all hidden: nothing to ask");
});

test("the session's end: the next review in {gap} days, all done, or the rest tomorrow; nothing without a row or with a gone one", () => {
  const before = row({ step: 1 });
  assert.equal(reviewEndLine(row({ step: 2, state: "later", due_day: date(TODAY + 3) }), before, TODAY), "החזרה הבאה על ההרצאה בעוד 3 ימים.");
  assert.equal(reviewEndLine(row({ step: 3, state: "later", due_day: date(TODAY + 7) }), row({ step: 2 }), TODAY), "החזרה הבאה על ההרצאה בעוד 7 ימים.");
  // After step 4, the fifth in 30 days.
  assert.equal(reviewEndLine(row({ step: 5, state: "later", due_day: date(TODAY + 30) }), row({ step: 4 }), TODAY), "החזרה הבאה על ההרצאה בעוד 30 ימים.");
  // A step overdue by more than its gap came merged (step 2 shown as 3): done, the 4th in 14 days.
  assert.equal(reviewEndLine(row({ step: 4, state: "later", due_day: date(TODAY + 14) }), row({ step: 3, due_day: date(TODAY - 9) }), TODAY), "החזרה הבאה על ההרצאה בעוד 14 ימים.");
  // The fifth done.
  assert.equal(reviewEndLine(row({ step: 5, state: "done", due_day: date(TODAY) }), row({ step: 5 }), TODAY), "סיימת את כל החזרות על ההרצאה.");
  // Questions left: the same step, due tomorrow.
  const left = row({ step: 2, state: "later", due_day: date(TODAY + 1), asked: 4, key_left: 1 });
  assert.equal(reviewEndLine(left, row({ step: 2 }), TODAY), "השאלות שנשארו יחזרו מחר ב״החזרה של היום״.");
  // Without the row before: a step due after tomorrow is the next review.
  assert.equal(reviewEndLine(row({ step: 3, state: "later", due_day: date(TODAY + 7) }), null, TODAY), "החזרה הבאה על ההרצאה בעוד 7 ימים.");
  assert.equal(reviewEndLine(left, null, TODAY), "השאלות שנשארו יחזרו מחר ב״החזרה של היום״.");
  assert.equal(reviewEndLine(null, before, TODAY), null, "no row after (the switch went off): no line");
  assert.equal(reviewEndLine(row({ step: 2, state: "later", due_day: date(TODAY + 3), sat_today: true, gone: true }), before, TODAY), null, "a gone row (stopped, in the plan): no line");
});

test("the after-reading line: tomorrow, in 2 days, in {d} days; nothing when due, done, missing or gone", () => {
  const later = (d: number) => row({ state: "later", due_day: date(TODAY + d) });
  assert.equal(reviewSoonLine(later(1), TODAY), "מחר ההרצאה תופיע שוב ב״החזרה של היום״.");
  assert.equal(reviewSoonLine(later(2), TODAY), "בעוד יומיים ההרצאה תופיע שוב ב״החזרה של היום״.");
  assert.equal(reviewSoonLine(later(3), TODAY), "בעוד 3 ימים ההרצאה תופיע שוב ב״החזרה של היום״.");
  assert.equal(reviewSoonLine(row(), TODAY), null, "due today");
  assert.equal(reviewSoonLine(row({ due_day: date(TODAY - 2) }), TODAY), null, "overdue");
  assert.equal(reviewSoonLine(row({ state: "done", step: 5, due_day: date(TODAY + 3) }), TODAY), null, "every review done");
  assert.equal(reviewSoonLine(null, TODAY), null);
  assert.equal(reviewSoonLine(row({ state: "later", due_day: date(TODAY + 3), sat_today: true, gone: true }), TODAY), null, "a gone row (stopped, in the plan)");
});

test("the voice: gershayim only, no ״!״, no ASCII quotes, no emoji, nothing gendered for the reader", () => {
  const lines = [
    reviewChip(1),
    reviewChip(2),
    reviewChip(9),
    reviewEndLine(row({ step: 2, state: "later", due_day: date(TODAY + 3) }), row(), TODAY)!,
    reviewEndLine(row({ state: "done", step: 5 }), row(), TODAY)!,
    reviewEndLine(row({ state: "later", due_day: date(TODAY + 1) }), row(), TODAY)!,
    reviewSoonLine(row({ state: "later", due_day: date(TODAY + 1) }), TODAY)!,
    reviewSoonLine(row({ state: "later", due_day: date(TODAY + 5) }), TODAY)!,
  ];
  for (const s of lines) {
    assert.ok(!s.includes("!"), s);
    assert.ok(!/["'`]/.test(s), `no ASCII quote: ${s}`);
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), `no emoji: ${s}`);
    assert.ok(!/ {2}|^\s|\s$/.test(s), `no stray spaces: ${s}`);
    assert.ok(!/(^|\s)(אתה|לחץ|לחצי|תבחר|תבחרי|מוכן|מוכנה)(\s|[.,]|$)/.test(s), `nothing gendered for the reader: ${s}`);
  }
});
