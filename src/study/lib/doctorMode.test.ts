import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mode } from "./doctor";
import { actMode, autoMode, chipMode, cueOf, keepPick, PICKS, PRACTICE_IT, readPick, STARTERS } from "./doctorMode";

/* הדוקטור's modes, message by message (docs/study/doctor.md "Modes"): what
 * "אוטומטי" reads in a message's words, what an act and a suggestion bring,
 * and the pick kept on the phone. */

const cases: Array<[string, Mode | null]> = [
  // practice: asked to be tested, to practice, the next question
  ["לבחון אותי על זה", "practice"],
  ["תבחני אותי על Loop diuretics", "practice"],
  ["תשאלו אותי שאלה על המנגנון", "practice"],
  ["בוא נתרגל את זה", "practice"],
  ["תרגול על ההרצאה", "practice"],
  ["תן לי שאלה על Thiazides", "practice"],
  ["תני לי עוד שאלה", "practice"],
  ["שאלה הבאה", "practice"],
  ["quiz me", "practice"],
  // simpler beats deeper: "I did not get the mechanism" wants it plain
  ["לא הבנתי את המנגנון", "explain"],
  ["להסביר שוב בפשטות", "explain"],
  ["אפשר בקצרה?", "explain"],
  ["לסכם את ההרצאה", "explain"],
  // deeper: mechanisms, links, comparisons, the clinic
  ["מה חשוב להבין כאן לעומק?", "deep"],
  ["להסביר את המנגנון", "deep"],
  ["מה ההבדל בין Furosemide ל-Thiazides?", "deep"],
  ["איך זה מתקשר ל-hypokalemia?", "deep"],
  ["לתת דוגמה קלינית", "deep"],
  ["מה הקשר בין שתי ההרצאות?", "deep"],
  ["מה המנגנונים של NKCC2?", "deep"],
  // a plain explanation
  ["להסביר את העיקר בקצרה", "explain"],
  ["מה זה prodrug?", "explain"],
  ["מהו NKCC2?", "explain"],
  ["לתת דוגמה", "explain"],
  // nothing new: the chat goes on in its mode
  ["ומה עם NKCC1?", null],
  ["למה Loop diuretics הכי חזקים?", null],
  ["ב", null],
  ["מה עושה Mannitol?", null],
  ["יש לי שאלה על הסיכום", null],
  ["מה חשוב למבחן?", null],
  ["", null],
];

test("אוטומטי reads the words: practice, then simpler, then deeper, then a plain question; else nothing new", () => {
  for (const [text, want] of cases) assert.equal(cueOf(text), want, text);
  assert.equal(cueOf("עדיין לא מבין"), "explain", "a final letter (ן) as well as its plural");
  assert.equal(cueOf("אפשר לא מבינה את זה"), "explain");
  assert.equal(cueOf("תסכם בבקשה"), "explain");
  assert.equal(cueOf("לָבחון אותי"), "practice", "niqqud does not hide a word");
  assert.equal(cueOf("  להעמיק  "), "deep");
  assert.equal(cueOf("ממבחן אותי"), null, "״מבחן״ is not ״לבחון״");
});

test("a message that asks nothing new goes on in the chat's last mode, else הסבר", () => {
  assert.equal(autoMode("ומה עם NKCC1?", "deep"), "deep");
  assert.equal(autoMode("ב", "practice"), "practice");
  assert.equal(autoMode("למה Loop diuretics הכי חזקים?", null), "explain");
  assert.equal(autoMode("לבחון אותי על זה", "deep"), "practice", "the words win over the last mode");
  assert.equal(autoMode("לא הבנתי", "practice"), "explain");
});

test("an act's own mode, and a suggestion's", () => {
  assert.equal(actMode({ k: "next" }, "explain", "deep"), "practice");
  assert.equal(actMode({ k: "hint", q: "x" }, "explain", "deep"), "practice");
  assert.equal(actMode({ k: "talk", q: "x" }, "practice", "deep"), "explain");
  assert.equal(actMode({ k: "wrong" }, "deep", "explain"), "deep", "checked again in the last mode");
  assert.equal(actMode({ k: "wrong" }, null, "explain"), "explain");
  // A suggestion's words lead; else the pick, or in אוטומטי the last mode.
  assert.equal(chipMode("להעמיק במנגנון", "explain", "explain"), "deep");
  assert.equal(chipMode("עוד שאלה על Loop diuretics", "auto", "practice"), "practice");
  assert.equal(chipMode("איך זה משפיע על האשלגן?", "auto", "explain"), "explain");
  assert.equal(chipMode("איך זה משפיע על האשלגן?", "deep", "explain"), "deep");
  assert.equal(chipMode("איך זה משפיע על האשלגן?", "auto", null), "explain");
});

test("the starters are one of each mode, and their words say so", () => {
  assert.deepEqual(
    STARTERS.map((s) => s.mode),
    ["explain", "deep", "practice"],
  );
  for (const s of STARTERS) assert.equal(cueOf(s.text), s.mode, s.text);
  assert.equal(PRACTICE_IT, "לבחון אותי על זה");
  assert.deepEqual(PICKS, ["auto", "explain", "deep", "practice"]);
});

test("the pick: אוטומטי until another is chosen, kept on the phone; no storage is no error", () => {
  const store = new Map<string, string>();
  const g = globalThis as unknown as { localStorage?: unknown };
  const had = g.localStorage;
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  try {
    assert.equal(readPick(), "auto");
    keepPick("deep");
    assert.equal(readPick(), "deep");
    keepPick("auto");
    assert.equal(readPick(), "auto");
    assert.equal(store.size, 0, "אוטומטי stores nothing");
    store.set("study-dr-pick", "loud");
    assert.equal(readPick(), "auto", "a value it does not know");
    g.localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    assert.equal(readPick(), "auto");
    assert.doesNotThrow(() => keepPick("practice"));
  } finally {
    g.localStorage = had;
  }
});
