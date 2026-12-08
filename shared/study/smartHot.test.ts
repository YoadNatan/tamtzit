import assert from "node:assert/strict";
import { test } from "node:test";
import { dayOfDate } from "./day.js";
import { compose, EXAM_GAPS, examGap, HOT_HE, hotTopics, type HeatRow, type SmartRow } from "./smart.js";

/* ״תרגול חכם״ with files with weights (phase 1C, docs/study/weights.md):
 * the topics the course's files ask about most come back more often. */

const TODAY = dayOfDate("2026-12-08");
const date = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10);
let n = 0;
const row = (o: Partial<SmartRow> = {}): SmartRow => ({
  question_id: `q${++n}`,
  lecture_id: "L",
  part_idx: 0,
  heading: "נושא",
  kind: "mcq",
  series: null,
  step: null,
  pool: "new",
  rank: n,
  last_day: null,
  last_right: null,
  streak: 0,
  due_day: null,
  topic_n: 0,
  topic_r: 0,
  ...o,
});
const heat = (part_idx: number, items: number, h: number, exam = true): HeatRow => ({ lecture_id: "L", part_idx, items, heat: h, exam });

test("the exam's gaps: 2, 5, 10, then 21 days", () => {
  assert.deepEqual([...EXAM_GAPS], [2, 5, 10, 21]);
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(examGap), [2, 2, 5, 10, 21, 21]);
  assert.deepEqual(HOT_HE, { exam: "נושא ממבחן", sheet: "נושא מקובץ תרגול" });
});

test("hot topics: at most 3, each asked by at least 2 questions, hottest first; ״נושא ממבחן״ when an exam asks", () => {
  const got = hotTopics([heat(0, 1, 9), heat(1, 3, 0.5, false), heat(2, 2, 2), heat(3, 5, 1), heat(4, 4, 0), heat(5, 2, 0.75)]);
  assert.deepEqual([...got], [
    ["L:2", "exam"],
    ["L:3", "exam"],
    ["L:5", "exam"],
  ]);
  assert.deepEqual([...hotTopics([heat(1, 3, 0.5, false)])], [["L:1", "sheet"]]);
  assert.equal(hotTopics([]).size, 0);
});

test("compose with hot topics: their questions first in each pool, chips say so; without them as before", () => {
  const rows = [row({ question_id: "n1", part_idx: 0, rank: 1 }), row({ question_id: "n2", part_idx: 1, rank: 2 }), row({ question_id: "n3", part_idx: 2, rank: 3 })];
  const plain = compose(rows, 2, { today: TODAY });
  assert.deepEqual(
    plain.map((p) => p.id),
    ["n1", "n2"],
  );
  assert.ok(plain.every((p) => !("hot" in p)));
  const hot = compose(rows, 2, { today: TODAY, hot: { topics: new Map([["L:2", "exam"]]) } });
  assert.deepEqual(hot.map((p) => p.id).sort(), ["n1", "n3"]);
  assert.equal(hot.find((p) => p.id === "n3")!.hot, "exam");
  assert.equal(hot.find((p) => p.id === "n1")!.hot, undefined);
  assert.deepEqual(compose(rows, 2, { today: TODAY, hot: { topics: new Map() } }), plain, "no hot topic: as before");
});

test("a hot part's own questions never answered join the new pool, after the pools' own", () => {
  const rows = [row({ question_id: "n1", part_idx: 0, rank: 1 })];
  const extra = [row({ question_id: "x1", part_idx: 2, pool: "rest", rank: 1 }), row({ question_id: "x2", part_idx: 2, pool: "rest", rank: 2, last_day: date(TODAY - 9), last_right: false })];
  const got = compose(rows, 5, { today: TODAY, hot: { topics: new Map([["L:2", "sheet"]]), rows: extra } });
  assert.deepEqual(got.map((p) => p.id).sort(), ["n1", "x1"], "x2 was answered: not new");
  assert.equal(got.find((p) => p.id === "x1")!.hot, "sheet");
});

test("a hot topic's question answered right comes back after the exam's gap, in the due pool's spare places only", () => {
  const back = row({ question_id: "e1", part_idx: 2, pool: "rest", last_day: date(TODAY - 2), last_right: true, streak: 1 });
  const soon = row({ question_id: "e2", part_idx: 2, pool: "rest", last_day: date(TODAY - 1), last_right: true, streak: 1 });
  const cold = row({ question_id: "e3", part_idx: 1, pool: "rest", last_day: date(TODAY - 30), last_right: true, streak: 1 });
  const hot = { topics: new Map([["L:2", "exam" as const]]) };
  const got = compose([back, soon, cold], 5, { today: TODAY, hot });
  assert.deepEqual(
    got.map((p) => p.id),
    ["e1"],
  );
  assert.equal(got[0].why, "חוזרת אחרי 2 ימים");
  assert.equal(got[0].hot, "exam");
  assert.equal(compose([back, soon, cold], 5, { today: TODAY }).length, 0, "without the files, a question in no pool stays out");
  // The due pool's own questions keep their places: none left, no early return.
  const due = Array.from({ length: 3 }, (_, i) => row({ question_id: `d${i}`, part_idx: 3 + i, pool: "due", rank: i + 1, last_day: date(TODAY - 9), last_right: false }));
  const full = compose([...due, back], 5, { today: TODAY, hot });
  assert.ok(!full.some((p) => p.id === "e1"), "D = 3 due questions: no spare place");
});
