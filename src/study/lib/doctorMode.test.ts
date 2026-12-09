import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mode } from "./doctor";
import { actMode, AGAIN, ALL_STARTERS, autoMode, chipMode, cueOf, keepPick, PICKS, PRACTICE_IT, readPick, REDO, startersFor, STARTERS, SUM_CHAT } from "./doctorMode";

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

test("a chat's start names what it is about, the most specific chip first; each step's words say its mode", () => {
  const texts = (chips: Parameters<typeof startersFor>[0]) => startersFor(chips).map((s) => s.text);
  assert.deepEqual(startersFor([]), STARTERS, "no chips: the lecture's (the field asks for material anyway)");
  assert.deepEqual(startersFor([{ k: "lecture", id: "a" }]), STARTERS);
  assert.deepEqual(texts([{ k: "lecture", id: "a" }, { k: "paragraph", id: "a", part: 1, anchor: 2 }]), ["להסביר את הפסקה בפשטות", "מה עומד מאחורי הפסקה לעומק?", "לבחון אותי על הפסקה"]);
  assert.deepEqual(texts([{ k: "slide", id: "a", n: 4 }]), ["להסביר את השקף בפשטות", "איך השקף קשור לשאר ההרצאה?", "לבחון אותי על השקף"]);
  assert.deepEqual(texts([{ k: "question", id: "q" }])[2], "לבחון אותי על השאלה");
  assert.deepEqual(texts([{ k: "exam", id: "e", no: 3 }])[0], "להסביר את השאלה בפשטות", "an exam's one question is a question");
  assert.deepEqual(texts([{ k: "exam", id: "e" }])[2], "לבחון אותי על שאלות מהמבחן");
  assert.deepEqual(texts([{ k: "questions", ids: ["a", "b"] }])[1], "מה הקשר בין השאלות?");
  assert.deepEqual(texts([{ k: "mistakes" }, { k: "lecture", id: "a" }])[0], "להסביר את הטעויות שלי בפשטות");
  assert.deepEqual(texts([{ k: "set", id: "s" }]), ["לסכם את הנושאים בסט בקצרה", "מה הקשר בין הנושאים בסט?", "לבחון אותי על שאלות מהסט"]);
  assert.deepEqual(texts([{ k: "topic", course: "c", q: "" }, { k: "lecture", id: "a" }])[0], "לסכם את הנושא בקצרה", "a topic before a lecture");
  assert.deepEqual(texts([{ k: "set", id: "s" }, { k: "slide", id: "a", n: 1 }])[0], "להסביר את השקף בפשטות", "a slide before a set");
  assert.equal(ALL_STARTERS.length, 27);
  for (const s of ALL_STARTERS) assert.equal(cueOf(s.text), s.mode, s.text);
  assert.equal(new Set(ALL_STARTERS.map((s) => s.text)).size, ALL_STARTERS.length, "no step twice");
});

test("״עוד״ on an answer: each way's words ask for its mode (a null one goes on in the answer's own); ״תשובה אחרת״ asks nothing new", () => {
  for (const r of REDO) assert.equal(cueOf(r.text), r.mode, r.text);
  assert.ok(REDO.some((r) => r.mode === null));
  assert.equal(cueOf(AGAIN), null, "the answer's own mode, not its words'");
  assert.equal(cueOf(SUM_CHAT), "explain");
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
