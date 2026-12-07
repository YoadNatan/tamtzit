import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTO_SECTIONS, AUTO_STATE, AUTOS, autoRows, autosOn } from "./autos.js";
import { flagsFrom } from "./flags.js";

/* Slice 2 (spec F7; docs/study/review.md): ״אוטומציות״ as data. The three
 * sections in the spec's order, slice 2's rows under ״אישי״, each with what
 * it does, its cost and its limit, in the voice of COPY.md. */

const ON = { review: true, practiceFirst: true };

test("the sections, in the spec's order", () => {
  assert.deepEqual(
    AUTO_SECTIONS.map((s) => `${s.id}:${s.title}`),
    ["group:לכל הקבוצה", "personal:אישי", "recent:מה קרה לאחרונה"],
  );
});

test("slice 2's rows: ״אישי״ has review, tips and the summary's key facts, in that order; the other sections are empty", () => {
  assert.deepEqual(autoRows("personal", ON).map((r) => r.id), ["review", "tips", "points"]);
  assert.deepEqual(autoRows("group", ON), []);
  assert.deepEqual(autoRows("recent", ON), []);
  assert.deepEqual(
    AUTOS.map((r) => [r.id, r.control]),
    [
      ["review", "switch"],
      ["tips", "device"],
      ["points", "readonly"],
    ],
  );
  const by = Object.fromEntries(AUTOS.map((r) => [r.id, r]));
  assert.deepEqual(
    [by.review.name, by.review.what, by.review.cost, by.review.cap],
    ["חזרה על הרצאות", "הרצאות שקראת חוזרות ב״החזרה של היום״ אחרי יום, 3, 7, 14 ו-30 ימים.", "בחינם", "עד 2 ביום, 4 או 8 שאלות בכל פעם."],
  );
  assert.deepEqual(
    [by.tips.name, by.tips.what, by.tips.cost, by.tips.cap, by.tips.note],
    ["טיפים לתרגול", "טיפ או תזכורת קצרה, כשזה מתאים.", "בחינם", "אחד ביום לכל היותר.", "נשמר במכשיר הזה."],
  );
  assert.deepEqual(
    [by.points.name, by.points.cost, by.points.note],
    ["עובדות מרכזיות מכל סיכום", "בערך רבע דולר להרצאה", "את זה מפעילים ומכבים בהגדרות של האפליקציה, לא כאן."],
  );
  assert.deepEqual({ ...AUTO_STATE }, { on: "פועל", off: "כבוי" });
});

test("rows leave with their flags: tips without practice first, review without review; the key facts always", () => {
  assert.deepEqual(autoRows("personal", { review: true, practiceFirst: false }).map((r) => r.id), ["review", "points"]);
  assert.deepEqual(autoRows("personal", { review: false, practiceFirst: true }).map((r) => r.id), ["tips", "points"]);
  // From a build's flags.
  const f = flagsFrom({ VITE_STUDY_QUESTIONS: "1", VITE_STUDY_PRACTICE: "1", VITE_STUDY_TODAY: "1", VITE_STUDY_REVIEW: "1" });
  assert.deepEqual(autoRows("personal", f).map((r) => r.id), ["review", "points"]);
  assert.equal(autosOn(f), true);
  assert.equal(autosOn(flagsFrom({})), false, "״שלי״ has no ״אוטומציות״ row with review off");
});

test("the voice: no ״!״, gershayim only, no emoji, nothing gendered for the reader, the app never a masculine subject", () => {
  const texts = [
    ...AUTO_SECTIONS.map((s) => s.title),
    ...AUTOS.flatMap((r) => [r.name, r.what, r.cost, r.cap, ...(r.note ? [r.note] : [])]),
    AUTO_STATE.on,
    AUTO_STATE.off,
  ];
  for (const s of texts) {
    assert.ok(!s.includes("!"), s);
    assert.ok(!/["'`]/.test(s), `no ASCII quote: ${s}`);
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), `no emoji: ${s}`);
    assert.ok(!/ {2}|^\s|\s$/.test(s), `no stray spaces: ${s}`);
    assert.ok(!/(^|\s)(אתה|לחץ|לחצי|תבחר|תבחרי|מוכן|מוכנה|מסמן|ממשיך)(\s|[.,]|$)/.test(s), `nothing gendered: ${s}`);
  }
  for (const r of AUTOS) for (const s of [r.what, r.cap, ...(r.note ? [r.note] : [])]) assert.ok(s.endsWith("."), `a sentence: ${s}`);
});
