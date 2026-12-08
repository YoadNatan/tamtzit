import assert from "node:assert/strict";
import { test } from "node:test";
import { flagsFrom } from "./flags.js";
import {
  asMinutes,
  cutQueue,
  dayKey,
  dayTitle,
  DEFAULT_MINUTES,
  flameChip,
  flameLine,
  flameLit,
  groupQuestion,
  FLAME_LIT,
  FLAME_WINDOW,
  MINUTES,
  minutesOf,
  ordered,
  ROWS,
  rowLabel,
  rowLines,
  rowOf,
  REVIEW_SECONDS,
  reviewAsk,
  reviewLimit,
  reviewSeconds,
  secondsOf,
  TRAP_CHIP,
  type KindFlag,
  type QueueItem,
} from "./today.js";

/* T-2 (spec §12.4.T): cutQueue keeps the table's priority, skips greedily,
 * always gives at least one item, honours 10/20/45; a row whose flag is off
 * never appears; the day's key. And the words today.html s1 shows. */

const all = () => true;
const item = (kind: QueueItem["kind"], n: number, o: Partial<QueueItem> = {}): QueueItem => ({ key: `${kind}:${n}`, kind, seconds: 0, at: `2026-11-1${n % 10}T08:00:00Z`, ...o });

test("the table: its rows in the approved order, with their flags and estimates (slice 2's review row last, after the plan's)", () => {
  assert.deepEqual(
    ROWS.map((r) => `${r.kind}${r.step ?? ""}`),
    ["update", "quiz1", "danger", "again", "unclear", "card", "quiz2", "loot", "practice", "lane", "review"],
  );
  assert.deepEqual(
    ROWS.map((r) => r.flag),
    ["var", "quiz", "progress", "mistakes", "meeting", "cardsReview", "quiz", "boss", "pulse", "groupPlan", "review"],
  );
  assert.deepEqual(
    ROWS.map((r) => r.seconds),
    [30, 75, 75, 75, 90, 30, 75, 75, 180, 0, 0],
  );
  assert.deepEqual(ROWS[rowOf({ kind: "review" })], { kind: "review", flag: "review", seconds: 0, chip: "קראת אתמול", tone: "busy" });
  assert.equal(rowOf({ kind: "review" }), rowOf({ kind: "lane" }) + 1, "right after lane (spec F5)");
  // Every flag a row names is a real flag of the build.
  const f = flagsFrom({});
  for (const r of ROWS) assert.ok(r.flag in f, r.flag);
});

test("the order: by row, oldest first inside it; quiz step 2 after the cards", () => {
  const items = [
    item("card", 1, { at: "2026-11-17T09:00:00Z" }),
    item("quiz", 2, { step: 2 }),
    item("update", 3),
    item("card", 4, { at: "2026-11-17T08:00:00Z" }),
    item("quiz", 5, { step: 1 }),
    item("unclear", 6),
    item("danger", 7),
    item("practice", 8),
  ];
  assert.deepEqual(
    ordered(items, all).map((i) => i.key),
    ["update:3", "quiz:5", "danger:7", "unclear:6", "card:4", "card:1", "quiz:2", "practice:8"],
  );
  assert.equal(rowOf({ kind: "quiz" }), 1, "a quiz return without a step is step 1");
  assert.equal(rowOf({ kind: "quiz", step: 2 }), 6);
});

test("cutQueue: greedy skip, at least one, the 10/20/45 boundaries", () => {
  // 30 cards of 30 s = 15 min; one practice topic of 3 min.
  const cards = Array.from({ length: 30 }, (_, i) => item("card", i, { at: `2026-11-17T08:${String(i).padStart(2, "0")}:00Z` }));
  const ten = cutQueue(cards, 10, all);
  assert.equal(ten.items.length, 20, "10 minutes: exactly 20 cards of 30 s");
  assert.equal(ten.seconds, 600);
  assert.equal(ten.rest, 10, "the rest rolls over");
  assert.equal(cutQueue(cards, 20, all).items.length, 30);
  assert.equal(cutQueue(cards, 45, all).rest, 0);
  // Greedy skip: a 3-min topic that does not fit is skipped, a 30-s card after it still goes.
  const mixed = [item("unclear", 1), item("practice", 2), item("lane", 3, { seconds: 600 }), ...cards.slice(0, 2)];
  const cut = cutQueue(mixed, 2, all); // 120 s: unclear 90 + one card 30
  assert.deepEqual(cut.items.map((i) => i.key), ["unclear:1", "card:0"]);
  assert.equal(cut.seconds, 120);
  // At least one item, even when the first is longer than the budget.
  const one = cutQueue([item("lane", 1, { seconds: 1800 }), item("lane", 2, { seconds: 1700 })], 10, all);
  assert.deepEqual(one.items.map((i) => i.key), ["lane:1"], "nothing fits: the first item still goes");
  assert.equal(cutQueue([], 20, all).items.length, 0, "an empty queue stays empty");
  // A lane row keeps its own estimate; a case question its 120 s.
  assert.equal(secondsOf({ kind: "lane", seconds: 1200 }), 1200);
  assert.equal(secondsOf({ kind: "quiz", step: 1, seconds: 0 }), 75);
});

test("a row whose flag is off never appears", () => {
  const items = [item("update", 1), item("quiz", 2), item("danger", 3), item("again", 4), item("unclear", 5), item("card", 6), item("loot", 7), item("practice", 8), item("lane", 9, { seconds: 60 })];
  for (const off of ["var", "quiz", "progress", "mistakes", "meeting", "cardsReview", "boss", "pulse", "groupPlan"] as KindFlag[]) {
    const on = (f: KindFlag) => f !== off;
    const got = cutQueue(items, 45, on).items;
    for (const i of got) assert.notEqual(ROWS[rowOf(i)].flag, off, `${off} off: ${i.key} must not appear`);
    assert.equal(got.length, items.length - 1, `${off} off: only its row leaves`);
  }
  // From a build's flags: with only VITE_STUDY_TODAY and the cards, only cards are queued.
  const f = flagsFrom({ VITE_STUDY_TODAY: "1", VITE_STUDY_CARDS: "1", VITE_STUDY_CARDS_REVIEW: "1" });
  const kinds = cutQueue(items, 45, (k) => Boolean(f[k])).items.map((i) => i.kind);
  assert.deepEqual(kinds, ["card"]);
});

test("the minute chips and the day's key", () => {
  assert.deepEqual([...MINUTES], [10, 20, 45]);
  assert.equal(DEFAULT_MINUTES, 20);
  assert.equal(asMinutes("45"), 45);
  assert.equal(asMinutes("30"), 20, "a value no chip has is the default");
  assert.equal(asMinutes(null), 20);
  assert.equal(minutesOf(0), 1);
  assert.equal(minutesOf(61), 2);
  assert.equal(minutesOf(1200), 20);
  assert.equal(dayKey("u1", 20409), "study-today:u1:20409");
  assert.ok(dayKey("u1", 20409).startsWith("study-"), "under F's study- prefix (another user's is forgotten)");
  // 2026-11-17 is a Tuesday: "יום ג׳" (today.html s1).
  assert.equal(dayTitle(Date.UTC(2026, 10, 17) / 86_400_000), "היום · יום ג׳");
  assert.equal(dayTitle(Date.UTC(2026, 10, 21) / 86_400_000), "היום · שבת");
  assert.equal(dayTitle(Date.UTC(2026, 10, 22) / 86_400_000), "היום · יום א׳");
});

test("the flame: lit from 4 of the last 7, its words", () => {
  assert.equal(FLAME_LIT, 4);
  assert.equal(FLAME_WINDOW, 7);
  assert.equal(flameLit(3), false);
  assert.equal(flameLit(4), true);
  assert.equal(flameChip(4), "ימי למידה 4/7");
  assert.equal(flameChip(9), "ימי למידה 7/7", "never more than the window");
  assert.equal(flameLine(4), "למדת 4 מתוך 7 הימים האחרונים. מ-4 ימים הסמל נדלק, ויום אחד בלי ללמוד לא מאפס את הספירה. גלוי רק לך.");
});

test("the lines of התור שלי, in today.html s1's words", () => {
  const cut = [
    item("quiz", 1, { step: 1, example: "Miltefosine: עד מתי אמצעי מניעה?", slides: [16] }),
    item("quiz", 2, { step: 1 }),
    item("danger", 3, { otherWording: true, example: "Paromomycin: luminal או tissue?" }),
    item("unclear", 4, { example: "איך Miltefosine נכנסת לטפיל?" }),
    ...Array.from({ length: 7 }, (_, i) => item("card", 10 + i, { example: i === 0 ? "Pentostam: איך היא הופכת לפעילה?" : undefined })),
    item("quiz", 20, { step: 2 }),
    item("practice", 21, { example: "Primaquine · התוויות נגד" }),
  ];
  const lines = rowLines(cut);
  assert.deepEqual(
    lines.map((l) => `${l.label} | ${l.chip}`),
    [
      "2 מהמבחן הקבוצתי | טעית אתמול",
      "1 מטעויות ׳על בטוח׳, בניסוח חדש | על בטוח",
      "פסקה שסימנת ׳לא ברור׳ | מהפגישה",
      "7 כרטיסיות | הגיע הזמן",
      "1 מהמבחן הקבוצתי | טעית לפני 3 ימים",
      "תרגול קצר · Primaquine · התוויות נגד | קשה לך, לא לקבוצה",
    ],
  );
  assert.equal(lines[0].example, "Miltefosine: עד מתי אמצעי מניעה?", "the first item's example");
  assert.deepEqual(lines[0].slides, [16]);
  assert.equal(lines[5].example, undefined, "a topic's line is its label");
  // Trap cards only: the trap's chip.
  assert.equal(rowLines([item("card", 1, { trap: true })])[0].chip, TRAP_CHIP);
  assert.equal(rowLabel("card", 1), "כרטיסייה אחת");
  assert.equal(rowLabel("unclear", 2), "2 פסקאות שסימנת ׳לא ברור׳");
  assert.equal(rowLabel("update", 3), "3 עדכונים בסיכום");
  assert.equal(rowLabel("again", 1), "טעות אחת בניסוח אחר");
});

/* Slice 2 (spec F5): review rows. Each item's `at` is its due day; `ref.cases`
 * says which of its questions are cases, `ref.left` how many of a begun step
 * are left. */
const review = (n: number, due: string, o: { cases?: boolean[]; left?: number; title?: string; chip?: string } = {}): QueueItem =>
  item("review", n, { at: due, example: o.title ?? `הרצאה ${n}`, chip: o.chip, ref: { cases: o.cases ?? Array(8).fill(false), left: o.left, lecture: `l${n}` } });

test("review rows: 1 a day at 10 minutes, 2 at 20 or 45, the oldest due first; the rest roll over", () => {
  const three = [review(1, "2026-12-06"), review(2, "2026-12-01"), review(3, "2026-12-04")];
  const at = (m: number) => cutQueue(three, m, all);
  assert.deepEqual(at(10).items.map((i) => i.key), ["review:2"], "10: the oldest due");
  assert.equal(at(10).rest, 2, "the two others roll over");
  assert.deepEqual(at(20).items.map((i) => i.key), ["review:2", "review:3"]);
  assert.equal(at(20).rest, 1);
  assert.deepEqual(at(45).items.map((i) => i.key), ["review:2", "review:3"]);
  assert.equal(at(45).rest, 1);
  assert.equal(reviewLimit(10), 1);
  assert.equal(reviewLimit(20), 2);
  assert.equal(reviewLimit(45), 2);
});

test("review rows sat today count toward the day's limit, never shown and never rolled over", () => {
  const sat = (n: number) => item("review", n, { at: "2026-12-08", sat: true });
  const due = [review(1, "2026-12-06"), review(2, "2026-12-01"), review(3, "2026-12-04")];
  const at = (xs: QueueItem[], m: number) => cutQueue(xs, m, all);
  // Two sat at 20 minutes: the day's two are done, the three due wait for tomorrow.
  assert.deepEqual(at([sat(7), sat(8), ...due], 20).items, []);
  assert.equal(at([sat(7), sat(8), ...due], 20).rest, 3);
  // One sat: one more, the oldest due.
  assert.deepEqual(at([sat(7), ...due], 20).items.map((i) => i.key), ["review:2"]);
  assert.equal(at([sat(7), ...due], 20).rest, 2);
  assert.deepEqual(at([sat(7), ...due], 45).items.map((i) => i.key), ["review:2"]);
  // At 10 minutes one sat is the day's one.
  assert.deepEqual(at([sat(7), ...due], 10).items, []);
  // The other rows are not touched; a sat marker is never an item, in the order or in the cut.
  const mixed = [sat(7), sat(8), item("card", 3), ...due];
  assert.deepEqual(at(mixed, 20).items.map((i) => i.key), ["card:3"]);
  assert.deepEqual(ordered(mixed, all).map((i) => i.key), ["card:3", "review:2", "review:3", "review:1"]);
  assert.deepEqual(at([sat(7)], 20), { items: [], seconds: 0, rest: 0 }, "only a sat row: nothing to do, nothing rolls over");
  // With the flag off, review rows are not there at all.
  assert.deepEqual(cutQueue([sat(7), ...due, item("card", 3)], 20, (f) => f !== "review").items.map((i) => i.key), ["card:3"]);
});

test("review rows are sized to the minutes: 4 questions at 10, 8 at 20 or 45, 75 s each, a case 120; a begun step only what is left", () => {
  assert.equal(REVIEW_SECONDS, 75);
  const one = (it: QueueItem, m: number) => cutQueue([it], m, all);
  assert.equal(one(review(1, "2026-12-06"), 10).seconds, 4 * 75);
  assert.equal(one(review(1, "2026-12-06"), 20).seconds, 8 * 75);
  assert.equal(one(review(1, "2026-12-06"), 45).seconds, 8 * 75);
  assert.equal(one(review(1, "2026-12-06", { cases: [true, false, false, false, false] }), 10).seconds, 120 + 3 * 75, "a case counts 120");
  assert.equal(one(review(1, "2026-12-06", { left: 2 }), 20).seconds, 150, "2 left: 2 questions");
  assert.equal(one(review(1, "2026-12-06", { cases: [false, false, false] }), 20).seconds, 3 * 75, "only the questions it has");
  // The item keeps its own seconds (secondsOf), and the input is not changed.
  const it = review(1, "2026-12-06");
  assert.equal(secondsOf(one(it, 10).items[0]), 300);
  assert.equal(it.seconds, 0);
  // The ask: the minutes', or what is left of a begun step, never more than the minutes ask.
  assert.equal(reviewAsk(10), 4);
  assert.equal(reviewAsk(20), 8);
  assert.equal(reviewAsk(45), 8);
  assert.equal(reviewAsk(20, 2), 2);
  assert.equal(reviewAsk(10, 6), 4, "6 left at 10 minutes: 4 now, the rest tomorrow");
  assert.equal(reviewAsk(20, 6), 6);
  assert.equal(reviewAsk(20, 0), 8, "nothing left is not a begun step");
  assert.equal(reviewSeconds([true, true], 4), 240);
  assert.equal(reviewSeconds(undefined, 4), 300, "no cases known: 75 each");
});

test("review rows never displace the other rows: last in the order, cut first when time runs out", () => {
  const items = [review(1, "2026-12-01"), item("lane", 2, { seconds: 120, example: "שבוע 3" }), item("card", 3), item("practice", 4)];
  assert.deepEqual(ordered(items, all).map((i) => i.key), ["card:3", "practice:4", "lane:2", "review:1"]);
  const full = cutQueue(items, 20, all);
  assert.deepEqual(full.items.map((i) => i.key), ["card:3", "practice:4", "lane:2", "review:1"]);
  assert.equal(full.seconds, 30 + 180 + 120 + 600);
  // 18 cards fill 9 of 10 minutes: the review (5 minutes) waits.
  const cards = Array.from({ length: 18 }, (_, i) => item("card", 10 + i));
  const tight = cutQueue([review(1, "2026-12-01"), ...cards], 10, all);
  assert.equal(tight.items.length, 18);
  assert.ok(tight.items.every((i) => i.kind === "card"));
  assert.equal(tight.rest, 1);
});

test("review rows: flag off, none; the build's flag is review", () => {
  const items = [review(1, "2026-12-01"), review(2, "2026-12-02"), item("card", 3)];
  const got = cutQueue(items, 45, (f) => f !== "review");
  assert.deepEqual(got.items.map((i) => i.key), ["card:3"]);
  assert.equal(got.rest, 0, "a row whose flag is off is not rolled over either");
  const on = flagsFrom({ VITE_STUDY_QUESTIONS: "1", VITE_STUDY_PRACTICE: "1", VITE_STUDY_TODAY: "1", VITE_STUDY_REVIEW: "1" });
  assert.deepEqual(cutQueue(items, 45, (k) => Boolean(on[k])).items.map((i) => i.key), ["review:1", "review:2"]);
  const off = flagsFrom({ VITE_STUDY_QUESTIONS: "1", VITE_STUDY_PRACTICE: "1", VITE_STUDY_TODAY: "1" });
  assert.deepEqual(cutQueue(items, 45, (k) => Boolean(off[k])).items, []);
});

test("review rows in התור שלי: one line each, ״חזרה על ״{lecture}״״ with the item's own chip", () => {
  const lines = rowLines([
    item("lane", 1, { seconds: 120, example: "שבוע 3" }),
    review(2, "2026-12-01", { title: "הרצאה א׳", chip: "קראת לפני 4 ימים" }),
    review(3, "2026-12-03", { title: "הרצאה ב׳", chip: "קראת אתמול" }),
  ]);
  assert.deepEqual(
    lines.map((l) => `${l.label} | ${l.chip} | ${l.tone} | ${l.n}`),
    ["שבוע 3 | מהמסלול שלך | busy | 1", "חזרה על ״הרצאה א׳״ | קראת לפני 4 ימים | busy | 1", "חזרה על ״הרצאה ב׳״ | קראת אתמול | busy | 1"],
  );
  assert.ok(lines.every((l) => l.example === undefined), "a review's line is its label");
  assert.deepEqual(lines[1].keys, ["review:2"]);
  // Without a title or a chip of its own: the fallbacks.
  const bare = rowLines([item("review", 9, { at: "2026-12-01" })]);
  assert.equal(bare[0].label, "חזרה על הרצאה");
  assert.equal(bare[0].chip, "קראת אתמול");
  assert.equal(rowLabel("review", 1, { topic: "Antiparasitics" }), "חזרה על ״Antiparasitics״");
});

test("Today shows an open question once: not in \"בקבוצה\" when \"הקבוצה צריכה אותך\" has it (review UI-3)", () => {
  const open = { id: "c1", body: "למה Furosemide עובדת גם כשה-GFR נמוך?" };
  const needs = [{ kind: "question", comment_id: "c1" }, { kind: "approval", proposal_id: "p1" }];
  assert.equal(groupQuestion(open, needs, true), null, "the same question: only under \"הקבוצה צריכה אותך\"");
  assert.equal(groupQuestion(open, needs, false), open, "the needs-me card is off: \"בקבוצה\" keeps it");
  assert.equal(groupQuestion(open, [{ kind: "question", comment_id: "c2" }], true), open, "another question: both show");
  assert.equal(groupQuestion(open, [], true), open);
  assert.equal(groupQuestion(null, needs, true), null);
});
