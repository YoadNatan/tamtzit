import assert from "node:assert/strict";
import { test } from "node:test";
import { dismiss, EMPTY_TIPS, LOW_SCORE, markShown, ORDER, pickTip, type TipFacts, type TipId, type TipMemory, type TipPlace, TIPS } from "./tips.js";

/* Slice 1's tips and nudges (docs/study/practice-first.md): the words, the
 * voice (docs/study/COPY.md, "The voice (Dec 2026)"), one a day for tips and
 * nudges together, the limits of days, ״הבנתי״ for good, and each tip's
 * facts. Pure: no clock, no device. */

const ALL: TipId[] = ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "N1", "N2"];
const PLACES: TipPlace[] = ["make", "setEnd", "today", "exam", "after", "reader"];
/** The tips with a sentence (N2, slice 2's, is only a link). */
const SAID: TipId[] = ALL.filter((id) => id !== "N2");
/** Facts under which every tip is eligible. */
const EVERY: TipFacts = {
  make: { recentSets: 4, courseExam: true },
  setEnd: { first: true, right: 2, total: 5, mistakes: true },
  today: { oneLecture: true },
  exam: { first: true },
  after: { read: true, unpractised: 3 },
  reader: { readBefore: true, mode: "normal" },
};
const DAY = 20_400;
/** Every place's facts but the reader's. */
const EVERY_BUT_READER: TipFacts = { ...EVERY, reader: undefined };

/** Shows whatever `place` offers on each of `days` days in a row from `from`, and returns the memory. */
const showDays = (m: TipMemory, place: TipPlace, facts: TipFacts, days: number, from = DAY): { m: TipMemory; shown: (TipId | null)[] } => {
  const shown: (TipId | null)[] = [];
  for (let d = from; d < from + days; d++) {
    const id = pickTip(place, facts, m, d);
    shown.push(id);
    if (id) m = markShown(m, id, d);
  }
  return { m, shown };
};

test("the words, exactly", () => {
  const texts = Object.fromEntries(ALL.map((id) => [id, TIPS[id].text(EVERY)]));
  assert.deepEqual(texts, {
    T1: "עדיף לפתור 5 שאלות אחרי כל הרצאה מאשר 50 בשבוע של המבחן.",
    T2: "ציון נמוך בפעם הראשונה זה צפוי. השאלות שטעית בהן חוזרות ב״הטעויות שלי״.",
    T3: "יש כבר 4 סטים על ההרצאה הזו. כדאי לתרגל הרצאה אחרת ולחזור לזו בעוד כמה ימים.",
    T4: "תרגול מכמה הרצאות קשה יותר, אבל מה שלומדים ככה נשאר בזיכרון יותר זמן.",
    T5: "כדאי לפזר את התרגול על הימים שנשארו, ולא להשאיר לסוף.",
    T6: "גם 5 שאלות מספיקות. העיקר לתרגל ביום הקריאה.",
    T7: "יש בקורס מבחן קודם. אפשר להדביק ממנו שאלה ב״דוגמה לסגנון״, והשאלות ייכתבו בסגנון שלו.",
    N1: "כדאי לתרגל עוד היום. לענות על שאלות עוזר לזכור יותר מלקרוא שוב.",
    N2: "",
  });
  assert.equal(TIPS.T3.text({ make: { recentSets: 3, courseExam: false } }), "יש כבר 3 סטים על ההרצאה הזו. כדאי לתרגל הרצאה אחרת ולחזור לזו בעוד כמה ימים.");
  assert.equal(TIPS.T4.link, "לתרגל מכמה הרצאות ‹");
  assert.equal(TIPS.N2.link, "לחזור על ההרצאה מהזיכרון ‹", "N2 is only its link (spec F6)");
  assert.deepEqual(
    ALL.filter((id) => TIPS[id].link !== undefined),
    ["T4", "N2"],
    "only T4 and N2 have a link",
  );
});

test("the voice: no ״!״, no ASCII quotes, no emoji; gershayim around the names of screens; the link 1 to 3 words, an infinitive", () => {
  const lines = ALL.flatMap((id) => [...(id === "N2" ? [] : [TIPS[id].text(EVERY)]), ...(TIPS[id].link ? [TIPS[id].link!] : [])]);
  for (const s of lines) {
    assert.ok(!s.includes("!"), s);
    assert.ok(!/["'`]/.test(s), `no ASCII quote: ${s}`);
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), `no emoji: ${s}`);
    assert.ok(!/ {2}|^\s|\s$/.test(s), `no stray spaces: ${s}`);
    // (״את״ is left out: it is also the object marker, as in ״לפזר את התרגול״.)
    assert.ok(!/(^|\s)(אתה|לחץ|לחצי|תבחר|תבחרי|מוכן|מוכנה)(\s|[.,]|$)/.test(s), `nothing gendered for the reader: ${s}`);
  }
  for (const id of SAID) assert.ok(TIPS[id].text(EVERY).endsWith("."), `${id} is a sentence`);
  assert.ok(TIPS.T2.text(EVERY).includes("״הטעויות שלי״"));
  assert.ok(TIPS.T7.text(EVERY).includes("״דוגמה לסגנון״"));
  const words = TIPS.T4.link!.replace(" ‹", "").split(" ");
  assert.ok(words.length >= 1 && words.length <= 3 && words[0].startsWith("ל"), TIPS.T4.link);
  // N2 is the line under the title, all of it a link (the spec's words): an infinitive too.
  assert.ok(TIPS.N2.link!.startsWith("לחזור ") && TIPS.N2.link!.endsWith(" ‹"), TIPS.N2.link);
});

test("the table: each tip's id, kind, place and limit; ORDER holds every tip once, at its own place, T3 before T1 before T7 and T6 before N1", () => {
  assert.deepEqual(
    ALL.map((id) => [TIPS[id].id, TIPS[id].kind, TIPS[id].place, TIPS[id].max]),
    [
      ["T1", "tip", "make", 1],
      ["T2", "tip", "setEnd", 2],
      ["T3", "tip", "make", 2],
      ["T4", "tip", "today", 2],
      ["T5", "nudge", "exam", 1],
      ["T6", "tip", "after", 2],
      ["T7", "tip", "make", 2],
      ["N1", "nudge", "after", 3],
      ["N2", "nudge", "reader", 3],
    ],
  );
  assert.deepEqual(
    { ...ORDER },
    { make: ["T3", "T1", "T7"], setEnd: ["T2"], today: ["T4"], exam: ["T5"], after: ["T6", "N1"], reader: ["N2"] },
  );
  assert.deepEqual(PLACES.flatMap((p) => ORDER[p]).sort(), [...ALL].sort(), "every tip once");
  for (const p of PLACES) for (const id of ORDER[p]) assert.equal(TIPS[id].place, p, id);
  assert.deepEqual(EMPTY_TIPS, { day: null, today: null, counts: {}, dismissed: [], off: false });
  assert.ok(Object.isFrozen(EMPTY_TIPS) && Object.isFrozen(TIPS) && Object.isFrozen(ORDER));
});

test("the order at a place: T3, then T1, then T7 at מה ליצור; T6, then N1 after reading", () => {
  assert.equal(pickTip("make", EVERY, EMPTY_TIPS, DAY), "T3");
  assert.equal(pickTip("make", { make: { recentSets: 2, courseExam: true } }, EMPTY_TIPS, DAY), "T1");
  assert.equal(pickTip("make", { make: { recentSets: 2, courseExam: true } }, { ...EMPTY_TIPS, counts: { T1: 1 } }, DAY), "T7");
  assert.equal(pickTip("make", EVERY, { ...EMPTY_TIPS, dismissed: ["T3"] }, DAY), "T1");
  assert.equal(pickTip("after", EVERY, EMPTY_TIPS, DAY), "T6");
  assert.equal(pickTip("after", { after: { read: true, unpractised: 1 } }, EMPTY_TIPS, DAY), "N1");
  assert.equal(pickTip("after", EVERY, { ...EMPTY_TIPS, counts: { T6: 2 } }, DAY), "N1", "T6 used up: N1");
  assert.equal(pickTip("setEnd", EVERY, EMPTY_TIPS, DAY), "T2");
  assert.equal(pickTip("today", EVERY, EMPTY_TIPS, DAY), "T4");
  assert.equal(pickTip("exam", EVERY, EMPTY_TIPS, DAY), "T5");
});

test("one a day, tips and nudges together: after one shows, no other place shows one that day; the next day they may", () => {
  const m = markShown(EMPTY_TIPS, "T4", DAY);
  for (const p of PLACES.filter((x) => x !== "today")) assert.equal(pickTip(p, EVERY, m, DAY), null, p);
  assert.equal(pickTip("today", EVERY, m, DAY), "T4", "the same tip again, at its place");
  for (const p of PLACES.filter((x) => x !== "today")) assert.notEqual(pickTip(p, EVERY, m, DAY + 1), null, `${p} the next day`);
  // The other place's tip waits for another day even when it alone is eligible there.
  const n = markShown(EMPTY_TIPS, "N1", DAY);
  assert.equal(pickTip("make", {}, n, DAY), null, "T1 is always eligible, but not on a day N1 showed");
  assert.equal(pickTip("make", {}, n, DAY + 1), "T1");
});

test("the same tip again the same day is not counted again (a screen drawn twice, or opened again)", () => {
  let m = markShown(EMPTY_TIPS, "T6", DAY);
  assert.deepEqual(m, { day: DAY, today: "T6", counts: { T6: 1 }, dismissed: [], off: false });
  const again = markShown(m, "T6", DAY);
  assert.equal(again, m, "idempotent: the same memory");
  assert.equal(pickTip("after", EVERY, m, DAY), "T6");
  m = markShown(markShown(m, "T6", DAY), "T6", DAY);
  assert.equal(m.counts.T6, 1);
  m = markShown(m, "T6", DAY + 1);
  assert.deepEqual(m.counts, { T6: 2 }, "another day counts");
  assert.deepEqual(EMPTY_TIPS.counts, {}, "nothing changed in place");
  // At its limit of days, today's tip still shows again today: the limit is of days.
  const t1 = markShown(EMPTY_TIPS, "T1", DAY);
  assert.equal(pickTip("make", {}, t1, DAY), "T1");
  assert.equal(pickTip("make", {}, t1, DAY + 1), null);
});

test("the limits of days: N1 on 3 days and not a 4th, T6 on 2, T1 and T5 once", () => {
  const read = { after: { read: true, unpractised: 0 } };
  assert.deepEqual(showDays(EMPTY_TIPS, "after", read, 5).shown, ["N1", "N1", "N1", null, null]);
  const t6 = showDays(EMPTY_TIPS, "after", EVERY, 4);
  assert.deepEqual(t6.shown, ["T6", "T6", "N1", "N1"], "T6 twice, then N1");
  assert.deepEqual(t6.m.counts, { T6: 2, N1: 2 });
  assert.deepEqual(showDays(EMPTY_TIPS, "make", {}, 3).shown, ["T1", null, null]);
  assert.deepEqual(showDays(EMPTY_TIPS, "exam", EVERY, 3).shown, ["T5", null, null]);
  assert.deepEqual(showDays(EMPTY_TIPS, "make", EVERY, 7).shown, ["T3", "T3", "T1", "T7", "T7", null, null]);
  assert.deepEqual(showDays(EMPTY_TIPS, "setEnd", EVERY, 3).shown, ["T2", "T2", null]);
  assert.deepEqual(showDays(EMPTY_TIPS, "today", EVERY, 3).shown, ["T4", "T4", null]);
});

test("״הבנתי״ hides a tip for good, that day too; the place moves on to its next tip another day", () => {
  let m = markShown(EMPTY_TIPS, "T3", DAY);
  m = dismiss(m, "T3");
  assert.deepEqual(m.dismissed, ["T3"]);
  assert.equal(pickTip("make", EVERY, m, DAY), null, "one a day: not another tip once today's is hidden");
  assert.equal(pickTip("make", EVERY, m, DAY + 1), "T1");
  for (let d = DAY + 2; d < DAY + 40; d++) assert.notEqual(pickTip("make", EVERY, m, d), "T3");
  assert.equal(dismiss(m, "T3"), m, "hiding twice changes nothing");
  assert.deepEqual(dismiss(dismiss(EMPTY_TIPS, "N1"), "T6").dismissed, ["N1", "T6"]);
  assert.deepEqual(EMPTY_TIPS.dismissed, [], "nothing changed in place");
  assert.equal(pickTip("after", { after: { read: true, unpractised: 0 } }, dismiss(EMPTY_TIPS, "N1"), DAY), null);
});

test("each tip's facts: T1 always; T2 a first low score with mistakes (3 of 5 is not under 60%); T3 3 sets; T4 one lecture; T5 the first time; T6 read and 2 unpractised; T7 a past exam; N1 read", () => {
  const at = (place: TipPlace, f: TipFacts) => pickTip(place, f, EMPTY_TIPS, DAY);
  assert.equal(at("make", {}), "T1");
  assert.equal(at("make", { make: { recentSets: 0, courseExam: false } }), "T1");

  assert.equal(LOW_SCORE, 0.6);
  const end = (o: Partial<NonNullable<TipFacts["setEnd"]>>) => at("setEnd", { setEnd: { first: true, right: 2, total: 5, mistakes: true, ...o } });
  assert.equal(end({}), "T2", "2 of 5");
  assert.equal(end({ right: 3 }), null, "3 of 5 is 60%, not under");
  assert.equal(end({ right: 5, total: 9 }), "T2", "5 of 9 is under");
  assert.equal(end({ first: false }), null, "not the first try");
  assert.equal(end({ mistakes: false }), null, "nothing in ״הטעויות שלי״");
  assert.equal(end({ right: 0, total: 0 }), null, "nothing answered");
  assert.equal(at("setEnd", {}), null);

  assert.equal(at("make", { make: { recentSets: 3, courseExam: false } }), "T3");
  assert.equal(pickTip("make", { make: { recentSets: 2, courseExam: false } }, { ...EMPTY_TIPS, counts: { T1: 1 } }, DAY), null, "2 sets, no past exam");

  assert.equal(at("today", { today: { oneLecture: true } }), "T4");
  assert.equal(at("today", { today: { oneLecture: false } }), null);
  assert.equal(at("today", {}), null);

  assert.equal(at("exam", { exam: { first: true } }), "T5");
  assert.equal(at("exam", { exam: { first: false } }), null);

  assert.equal(at("after", { after: { read: true, unpractised: 2 } }), "T6");
  assert.equal(at("after", { after: { read: true, unpractised: 1 } }), "N1");
  assert.equal(at("after", { after: { read: false, unpractised: 5 } }), null, "not read: neither");
  assert.equal(at("after", {}), null);

  assert.equal(pickTip("make", { make: { recentSets: 0, courseExam: true } }, { ...EMPTY_TIPS, counts: { T1: 1 } }, DAY), "T7");

  // Today's tip shows again only while its facts still call for it.
  const m = markShown(EMPTY_TIPS, "T6", DAY);
  assert.equal(pickTip("after", { after: { read: true, unpractised: 1 } }, m, DAY), null, "T6's facts no longer hold, and N1 waits for tomorrow");
  // A place's tips read only their own place's facts.
  assert.equal(at("after", { make: EVERY.make, today: EVERY.today }), null);
});

test("off: no tip anywhere, whatever the memory", () => {
  const off = { ...EMPTY_TIPS, off: true };
  for (const p of PLACES) assert.equal(pickTip(p, EVERY, off, DAY), null, p);
  assert.equal(pickTip("after", EVERY, { ...markShown(EMPTY_TIPS, "T6", DAY), off: true }, DAY), null, "not even today's");
});

test("N2 (slice 2): at the reader, a lecture read before today in ״קריאה רגילה״; 3 days at most; ״הבנתי״ and the switch hide it", () => {
  const at = (f: TipFacts, m: TipMemory = EMPTY_TIPS, day = DAY) => pickTip("reader", f, m, day);
  const before = (mode: "normal" | "skim" | "recall"): TipFacts => ({ reader: { readBefore: true, mode } });
  assert.equal(at(before("normal")), "N2");
  assert.equal(at(before("skim")), null, "not in ״רק כותרות וטבלאות״");
  assert.equal(at(before("recall")), null, "not in ״חזרה מהזיכרון״ itself");
  assert.equal(at({ reader: { readBefore: false, mode: "normal" } }), null, "not on the first reading");
  assert.equal(at({}), null);
  assert.equal(at(EVERY_BUT_READER), null, "the reader reads only its own facts");
  assert.deepEqual(showDays(EMPTY_TIPS, "reader", before("normal"), 5).shown, ["N2", "N2", "N2", null, null]);
  assert.equal(at(before("normal"), dismiss(EMPTY_TIPS, "N2")), null, "״הבנתי״: for good");
  assert.equal(at(before("normal"), { ...EMPTY_TIPS, off: true }), null, "the switch off");
});

test("N2 shares the one a day: a tip shown today elsewhere keeps it away, and once it showed, the other places wait", () => {
  const read = { reader: { readBefore: true, mode: "normal" as const } };
  const t4 = markShown(EMPTY_TIPS, "T4", DAY);
  assert.equal(pickTip("reader", read, t4, DAY), null, "T4 showed today on ״היום״");
  assert.equal(pickTip("reader", read, t4, DAY + 1), "N2", "the next day it may");
  const n2 = markShown(EMPTY_TIPS, "N2", DAY);
  assert.equal(pickTip("reader", read, n2, DAY), "N2", "again today, at the reader, not counted again");
  assert.equal(markShown(n2, "N2", DAY).counts.N2, 1);
  for (const p of PLACES.filter((x) => x !== "reader")) assert.equal(pickTip(p, EVERY, n2, DAY), null, `${p} waits for tomorrow`);
  for (const p of PLACES.filter((x) => x !== "reader")) assert.notEqual(pickTip(p, EVERY, n2, DAY + 1), null, `${p} the next day`);
});
