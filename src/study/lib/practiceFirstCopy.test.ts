import assert from "node:assert/strict";
import { test } from "node:test";
import { TIPS } from "../../../shared/study/tips";
import {
  ago,
  againGo,
  againLine,
  BANK_WHY,
  bankLine,
  cover,
  dailyLine,
  doneToday,
  examTitle,
  free,
  inDays,
  mixedLine,
  noneGo,
  noneLink,
  otherExam,
  PF,
  readLine,
  sizeLine,
} from "./practiceFirstCopy";
import { parseTips } from "./tipsStore";

/* Practice first's words (slice 1, package PF): every builder at its edges,
 * and the voice of docs/study/COPY.md, "The voice (Dec 2026)": no ״!״, no
 * ASCII quotes, no emoji, nothing gendered for the reader, gershayim around
 * names, buttons of 1 to 3 words. */

test("the builders, at their edges", () => {
  assert.deepEqual([1, 2, 5].map(inDays), ["מחר", "בעוד יומיים", "בעוד 5 ימים"]);
  assert.deepEqual([1, 2, 3].map(ago), ["מאתמול", "מלפני יומיים", "מלפני 3 ימים"]);
  assert.equal(readLine("משתנים", 0), "קראת את ״משתנים״, ועוד לא ענית על שאלות ממנה.");
  assert.equal(readLine("משתנים", 1), "קראת את ״משתנים״, וענית רק על שאלה אחת ממנה.");
  assert.equal(readLine("משתנים", 3), "קראת את ״משתנים״, וענית רק על 3 שאלות ממנה.");
  assert.equal(bankLine(0, 6), "עוד אין שאלות בבנק על ההרצאות של הקורס.");
  assert.equal(bankLine(6, 6), "בכל ההרצאות של הקורס יש שאלות בבנק.");
  assert.equal(bankLine(4, 6), "ב-4 מתוך 6 ההרצאות יש שאלות בבנק.");
  assert.equal(free(1), "לתרגל שאלה אחת · בחינם");
  assert.equal(free(10), "לתרגל 10 שאלות · בחינם");
  assert.equal(doneToday(5), "ענית היום על 5 שאלות מההרצאה.");
  assert.equal(cover(40), "40% מההרצאה מכוסה בבנק");
  assert.equal(againLine("משתנים", 1), "הסט על ״משתנים״ מאתמול. לפתור שוב אחרי יום עוזר לזכור.");
  assert.equal(againGo(5), "לפתור שוב · 5 שאלות · בחינם");
  assert.equal(mixedLine("פרמקולוגיה"), "שאלות מכמה הרצאות שקראת בקורס ״פרמקולוגיה״.");
  assert.equal(examTitle("פרמקולוגיה", 2), "המבחן ב״פרמקולוגיה״ · בעוד יומיים");
  assert.equal(otherExam("פתולוגיה", 9), "וגם ״פתולוגיה״ בעוד 9 ימים ‹");
  assert.equal(noneGo(3), "הרצאות בלי שאלות · 3 ‹");
  assert.equal(noneLink, "הרצאות בלי שאלות ‹");
  assert.equal(dailyLine(5), "יצרת היום 5 סטים. אפשר ליצור עוד מחר.");
  assert.equal(dailyLine(null), "אפשר ליצור עוד סטים מחר.", "no count a day (DAILY_SETS null): no number to name");
  // ״סט חדש״'s line: how many and about how long, never a price (amounts show only in ״שלי״).
  assert.equal(sizeLine(5, 6), "5 שאלות · כ-6 דק׳");
  assert.equal(sizeLine(1, 2), "שאלה אחת · כ-2 דק׳");
  assert.equal(PF.sheetWhy, BANK_WHY, "the sheet's why is help's sentence");
});

test("the voice: no ״!״, no ASCII quotes, no emoji, nothing gendered for the reader, buttons of 1 to 3 words", () => {
  const built = [
    ...[1, 2, 7].flatMap((n) => [inDays(n), ago(n), free(n), doneToday(n), againGo(n), noneGo(n), dailyLine(n), sizeLine(n, n + 1), cover(n)]),
    dailyLine(null),
    readLine("משתנים", 0),
    readLine("משתנים", 2),
    bankLine(0, 3),
    bankLine(1, 3),
    bankLine(3, 3),
    againLine("משתנים", 2),
    mixedLine("פרמקולוגיה"),
    examTitle("פרמקולוגיה", 5),
    otherExam("פתולוגיה", 1),
    noneLink,
    BANK_WHY,
  ];
  const lines = [...Object.values(PF), ...built];
  for (const s of lines) {
    assert.ok(!s.includes("!"), s);
    assert.ok(!/["'`]/.test(s), `no ASCII quote: ${s}`);
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), `no emoji: ${s}`);
    assert.ok(!/(^|\s)(אתה|לחץ|לחצי|תבחר|תבחרי|מוכן|מוכנה|תוכל|תוכלי)(\s|[.,]|$)/.test(s), `nothing gendered for the reader: ${s}`);
  }
  // Buttons and links: 1 to 3 words before the ״‹״ or the ״·״, the first an infinitive (or a screen's name).
  for (const b of [PF.making, PF.newSet, PF.one, PF.sim, PF.toCourse, PF.close, PF.ok, noneLink, free(5), againGo(5)]) {
    const words = b.split(" · ")[0].replace(/ ‹$/, "").split(" ");
    assert.ok(words.length >= 1 && words.length <= 3, `1 to 3 words: ${b}`);
  }
  for (const b of [PF.one, PF.close, free(5), againGo(5)]) assert.ok(b.startsWith("ל"), `an infinitive: ${b}`);
  // The names said by these lines are in gershayim, never ASCII quotes.
  assert.ok(readLine("א", 0).includes("״א״") && examTitle("א", 1).includes("״א״"));
});

test("the tips' memory on this device: anything that is not its shape is dropped", () => {
  const empty = { day: null, today: null, counts: {}, dismissed: [], off: false };
  for (const raw of [null, "", "nope", "[]", "3", "null"]) assert.deepEqual(parseTips(raw), empty, String(raw));
  assert.deepEqual(
    parseTips(JSON.stringify({ day: 20400, today: "T1", counts: { T1: 1, T2: -1, T9: 2, T3: 1.7, T4: "2" }, dismissed: ["T4", "T4", "X"], off: true })),
    { day: 20400, today: "T1", counts: { T1: 1, T3: 1 }, dismissed: ["T4"], off: true },
  );
  assert.equal(parseTips(JSON.stringify({ today: "T9" })).today, null, "an unknown tip");
  assert.ok(Object.keys(TIPS).length >= 8);
});
