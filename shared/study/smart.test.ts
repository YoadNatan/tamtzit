import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { dayOfDate } from "./day.js";
import {
  asSize,
  compose,
  cutHeading,
  endLines,
  gap,
  GAPS,
  isWeak,
  mixLine,
  partPicks,
  secondsOf,
  skipOf,
  topicsOrder,
  topicTile,
  TOPICS_NOTE,
  whyOf,
  type SmartRow,
} from "./smart.js";

/* ״תרגול חכם״ (package B, docs/study/smart.md): the session's choice, its
 * reasons, the card's line, the end's lines and ״הנושאים שלך״'s order, in the
 * words of COPY.md. Pure; SQL (section P 3, supabase/tests/study.sql SM1–SM9)
 * holds the facts. */

const TODAY = dayOfDate("2026-12-08");
const date = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10);
let n = 0;
const row = (o: Partial<SmartRow> = {}): SmartRow => ({
  question_id: `q${++n}`,
  lecture_id: "L",
  part_idx: 0,
  heading: "שריר הלב",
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
/** n rows of a pool, ranked 1…n, each on its own part unless given. */
const rows = (pool: SmartRow["pool"], count: number, o: (i: number) => Partial<SmartRow> = () => ({})) =>
  Array.from({ length: count }, (_, i) => row({ pool, rank: i + 1, question_id: `${pool}${i + 1}`, part_idx: i, ...o(i) }));

test("the gaps are SQL's (study_private.smart_gap: 3, 7, 14 and 30 days)", () => {
  assert.deepEqual([...GAPS], [3, 7, 14, 30]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(gap), [3, 3, 7, 14, 30, 30, 30]);
  const sql = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8");
  const m = /function study_private\.smart_gap\(p_k int\)[\s\S]*?select case when p_k <= 1 then (\d+) when p_k = 2 then (\d+) when p_k = 3 then (\d+) else (\d+) end/.exec(sql);
  assert.ok(m, "study_private.smart_gap is in the SQL");
  assert.deepEqual(m!.slice(1).map(Number), [...GAPS]);
});

test("study_my_smart's columns are SmartRow's, in order", () => {
  const sql = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8");
  const m = /create or replace function public\.study_my_smart\([\s\S]*?\)\s*returns table \(([\s\S]*?)\)\s*language/.exec(sql);
  assert.ok(m, "study_my_smart is in the SQL");
  const cols = m![1].split(",").map((c) => c.trim().split(/\s+/)[0]);
  assert.deepEqual(cols, Object.keys(row()));
});

test("weak: at least 3 answers and under 70% right; exactly 70% is not weak", () => {
  assert.equal(isWeak(2, 0), false, "2 answers: not yet");
  assert.equal(isWeak(3, 2), true, "2 of 3");
  assert.equal(isWeak(10, 7), false, "exactly 70%");
  assert.equal(isWeak(10, 6), true);
  assert.equal(isWeak(20, 13), true, "65%");
});

test("the sizes: 5 · 10 · 20, 10 by default", () => {
  assert.equal(asSize("5"), 5);
  assert.equal(asSize(20), 20);
  assert.equal(asSize(null), 10);
  assert.equal(asSize("7"), 10);
});

test("compose at 5, 10 and 20: 60% due, 30% weak, new for the rest", () => {
  const all = [...rows("due", 30), ...rows("weak", 30), ...rows("new", 30)];
  for (const [size, d, w, f] of [
    [5, 3, 1, 1],
    [10, 6, 3, 1],
    [20, 12, 6, 2],
  ]) {
    const picks = compose(all, size, { today: TODAY });
    assert.equal(picks.length, size, `${size}: full`);
    const count = (p: string) => picks.filter((x) => x.pool === p).length;
    assert.deepEqual([count("due"), count("weak"), count("new")], [d, w, f], `${size}: due, weak, new`);
    assert.deepEqual(
      picks.filter((x) => x.pool === "due").map((x) => x.id),
      Array.from({ length: d }, (_, i) => `due${i + 1}`),
      `${size}: the due ones are SQL's first, in its order`,
    );
  }
});

test("compose: new fills what due and weak leave; then more due, then more weak; then shorter", () => {
  const few = compose([...rows("due", 2), ...rows("weak", 1), ...rows("new", 30)], 10, { today: TODAY });
  assert.deepEqual([few.filter((x) => x.pool === "due").length, few.filter((x) => x.pool === "weak").length, few.filter((x) => x.pool === "new").length], [2, 1, 7]);
  const noNew = compose([...rows("due", 20), ...rows("weak", 20)], 10, { today: TODAY });
  assert.deepEqual([noNew.filter((x) => x.pool === "due").length, noNew.filter((x) => x.pool === "weak").length], [7, 3], "more due first");
  const weakOnly = compose(rows("weak", 20), 10, { today: TODAY });
  assert.equal(weakOnly.length, 10, "more weak");
  const short = compose([...rows("due", 1), ...rows("new", 2)], 20, { today: TODAY });
  assert.equal(short.length, 3, "no filler");
  assert.deepEqual(compose([], 10, { today: TODAY }), []);
});

test("compose: Today's questions are left out first, and a question comes once", () => {
  const all = [...rows("due", 8), ...rows("new", 8)];
  const picks = compose(all, 5, { today: TODAY, skip: new Set(["due1", "due2"]) });
  assert.deepEqual(
    picks.filter((x) => x.pool === "due").map((x) => x.id),
    ["due3", "due4", "due5"],
  );
  const twice = compose([row({ question_id: "x", pool: "due", rank: 1, last_day: date(TODAY - 1), last_right: false }), row({ question_id: "x", pool: "new", rank: 1 })], 5, { today: TODAY });
  assert.deepEqual(
    twice.map((x) => [x.id, x.pool]),
    [["x", "due"]],
  );
});

test("compose: by topic in turn, topics by their best pick; a case's steps together, in step order", () => {
  const a = { lecture_id: "A", part_idx: 0, heading: "א" };
  const b = { lecture_id: "B", part_idx: 0, heading: "ב" };
  const c = { lecture_id: "C", part_idx: 0, heading: "ג" };
  const picks = compose(
    [
      row({ question_id: "a1", pool: "due", rank: 1, ...a }),
      row({ question_id: "a2", pool: "due", rank: 2, ...a }),
      row({ question_id: "b1", pool: "due", rank: 3, ...b }),
      row({ question_id: "a3", pool: "new", rank: 1, ...a }),
      row({ question_id: "c1", pool: "weak", rank: 1, ...c }),
    ],
    10,
    { today: TODAY },
  );
  assert.deepEqual(
    picks.map((p) => p.id),
    ["a1", "b1", "c1", "a2", "a3"],
  );
  const steps = compose(
    [
      row({ question_id: "s2", pool: "due", rank: 1, series: "S", step: 2, kind: "case", ...a }),
      row({ question_id: "b1", pool: "due", rank: 2, ...b }),
      row({ question_id: "s1", pool: "new", rank: 1, series: "S", step: 1, kind: "case", ...a }),
    ],
    10,
    { today: TODAY },
  );
  assert.deepEqual(
    steps.map((p) => p.id),
    ["s1", "s2", "b1"],
  );
  assert.equal(secondsOf(steps), 120 + 120 + 75, "a case's step 120 s, a question 75 s");
});

test("the reasons, in COPY.md's words", () => {
  const due = (days: number, right: boolean, streak = right ? 1 : 0) => whyOf(row({ pool: "due", last_day: date(TODAY - days), last_right: right, streak }), TODAY);
  assert.equal(due(1, false), "טעית בה אתמול");
  assert.equal(due(2, false), "טעית בה לפני יומיים");
  assert.equal(due(5, false), "טעית בה לפני 5 ימים");
  assert.equal(due(3, true, 1), "חוזרת אחרי 3 ימים");
  assert.equal(due(9, true, 2), "חוזרת אחרי 7 ימים");
  assert.equal(due(40, true, 6), "חוזרת אחרי 30 ימים");
  assert.equal(whyOf(row({ pool: "weak", heading: "כליה" }), TODAY), "נושא חלש: כליה");
  assert.equal(whyOf(row({ pool: "weak", heading: "" }), TODAY), "נושא חלש");
  assert.equal(whyOf(row({ pool: "weak", heading: "Pharmacokinetics of the antiparasitic drugs" }), TODAY), "נושא חלש: Pharmacokinetics of the…");
  assert.equal(whyOf(row({ pool: "new" }), TODAY), "חדשה בבנק");
  assert.equal(whyOf(row({ pool: "new" }), TODAY, true), "עוד לא ענית עליה", "a part's session: never answered");
  assert.equal(whyOf(row({ pool: "rest", last_day: date(TODAY - 2), last_right: true }), TODAY, true), "");
  assert.equal(cutHeading("קצר"), "קצר");
});

test("the card's line: zero parts drop out; one is ״אחת״; one weak topic is ״מנושא חלש״", () => {
  const p = (pool: SmartRow["pool"], part = 0) => ({ pool, lecture_id: "L", part_idx: part });
  assert.equal(
    mixLine([...Array(4)].map(() => p("due")).concat([p("weak", 1), p("weak", 2), p("weak", 3)], [...Array(3)].map(() => p("new")))),
    "תרגול חכם · 10 שאלות · 4 חוזרות · 3 מנושאים חלשים · 3 חדשות",
  );
  assert.equal(mixLine([p("due"), p("weak", 1), p("new")]), "תרגול חכם · 3 שאלות · אחת חוזרת · אחת מנושא חלש · אחת חדשה");
  assert.equal(mixLine([p("weak", 1), p("weak", 1)]), "תרגול חכם · 2 שאלות · 2 מנושא חלש");
  assert.equal(mixLine([p("new")]), "תרגול חכם · שאלה אחת · אחת חדשה");
  for (const line of [mixLine([p("due")]), mixLine([p("new"), p("new")])]) assert.ok(!/ · 0 /.test(line) && !line.includes("!"), line);
});

test("the end: a line per topic, as asked; a mistake comes back tomorrow, else the smallest next gap", () => {
  const a = { lecture_id: "A", part_idx: 0, heading: "מחזור הלב" };
  const b = { lecture_id: "B", part_idx: 1, heading: "אנטומיה של הלב" };
  const w = { lecture_id: "C", part_idx: 2, heading: "פרמקולוגיה ב׳", topic_n: 5, topic_r: 2 };
  const picks = compose(
    [
      row({ question_id: "a1", pool: "due", rank: 1, last_day: date(TODAY - 1), last_right: false, ...a }),
      row({ question_id: "b1", pool: "due", rank: 2, last_day: date(TODAY - 3), last_right: true, streak: 1, ...b }),
      row({ question_id: "b2", pool: "new", rank: 1, ...b }),
      row({ question_id: "a2", pool: "new", rank: 2, ...a }),
      row({ question_id: "w1", pool: "weak", rank: 1, ...w }),
      row({ question_id: "w2", pool: "weak", rank: 2, ...w }),
      row({ question_id: "a3", pool: "new", rank: 3, ...a }),
    ],
    10,
    { today: TODAY },
  );
  const lines = endLines(picks, [
    { id: "a1", correct: true },
    { id: "b1", correct: true },
    { id: "w1", correct: false },
    { id: "a2", correct: false },
    { id: "b2", correct: true },
    { id: "w2", correct: false },
    { id: "a3", correct: true },
  ]);
  assert.deepEqual(
    lines.map((l) => `${l.heading} · ${l.rest}`),
    ["מחזור הלב · 2 מתוך 3 · טעות חוזרת מחר", "אנטומיה של הלב · 2 מתוך 2 · חוזרות בעוד 3 ימים", "פרמקולוגיה ב׳ · 0 מתוך 2 · נושא חלש · 2 טעויות חוזרות מחר"],
  );
  const one = endLines(compose([row({ question_id: "z", pool: "due", rank: 1, last_day: date(TODAY - 7), last_right: true, streak: 2, ...b })], 5, { today: TODAY }), [{ id: "z", correct: true }]);
  assert.deepEqual(
    one.map((l) => l.rest),
    ["1 מתוך 1 · חוזרת בעוד 14 ימים"],
    "right on a third day in a row: 14 days",
  );
  assert.deepEqual(endLines(picks, []), [], "nothing answered: no line");
});

test("skipOf: the questions Today's queue holds (quiz returns, the danger row, loot, a review row's)", () => {
  const skip = skipOf([
    { ref: { question: "q1", ask: "q1", chosen: 2 } },
    { ref: { question: "q2", ask: "q3" } },
    { ref: { question: "q4", loot: true } },
    { ref: { route: { v: "practice", s: "u.L" }, ids: ["q5", "q6"] } },
    { ref: { route: { v: "practice", s: "r.G" } } },
    {},
  ]);
  assert.deepEqual([...skip].sort(), ["q1", "q2", "q3", "q4", "q5", "q6"]);
});

test("a part's session: every eligible question in SQL's order, with its reason", () => {
  const picks = partPicks(
    [
      row({ question_id: "r", pool: "rest", rank: 3, last_day: date(TODAY - 2), last_right: true, streak: 1 }),
      row({ question_id: "d", pool: "due", rank: 1, last_day: date(TODAY - 1), last_right: false }),
      row({ question_id: "n", pool: "new", rank: 2 }),
    ],
    { today: TODAY, skip: new Set(["none"]) },
  );
  assert.deepEqual(
    picks.map((p) => [p.id, p.why]),
    [
      ["d", "טעית בה אתמול"],
      ["n", "עוד לא ענית עליה"],
      ["r", ""],
    ],
  );
});

test("״הנושאים שלך״: weakest first, under 3 answers last; the tile and the bar", () => {
  const t = (heading: string, answers: number, right_n: number, lo: number | null = null, hi: number | null = null) => ({ heading, answers, right_n, lo, hi });
  const order = topicsOrder([t("ג", 2, 0), t("א", 7, 3), t("ב", 24, 16, 52, 79), t("ד", 1, 1), t("ה", 7, 3), t("ו", 10, 3)]);
  assert.deepEqual(
    order.map((r) => r.heading),
    ["ו", "א", "ה", "ב", "ג", "ד"],
  );
  assert.deepEqual(topicTile(t("ב", 24, 16, 52, 79)), { text: "52–79%", bar: { kind: "range", lo: 52, hi: 79 } });
  assert.deepEqual(topicTile(t("א", 7, 3)), { text: "3/7", bar: { kind: "share", pct: 43 } });
  assert.deepEqual(topicTile(t("ג", 2, 0)), { text: "2 תשובות", bar: { kind: "count", pct: 10 } });
  assert.equal(topicTile(t("ד", 1, 1)).text, "תשובה אחת");
  assert.equal(TOPICS_NOTE, "חלש: פחות מ-70% נכונות, מ-3 תשובות.");
});
