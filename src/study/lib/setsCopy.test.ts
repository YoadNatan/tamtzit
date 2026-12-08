import assert from "node:assert/strict";
import { test } from "node:test";
import * as C from "./setsCopy";

/* Practice sets' words (design §6.1): pinned, impersonal, no model's name,
 * never "נקודות" (coverage is a percentage). */

/** Second person and gendered verbs the copy never uses (design §6.1). */
const FORBIDDEN = /שלך|טעית|ענית|אליך|יצרה|יצר |שביקשת|העלית|פתר /;
const MODELS = /claude|opus|sonnet|haiku|gpt|gemini|deepseek|qwen|kimi|glm|openai|anthropic/i;

function strings(x: unknown, out: string[] = []): string[] {
  if (typeof x === "string") out.push(x);
  else if (x && typeof x === "object") for (const v of Object.values(x)) strings(v, out);
  return out;
}

const LINES = [
  ...strings(C.SETS),
  C.makeGo(10),
  C.makeGo(1),
  C.previewHead(10, "משתנים"),
  C.previewCover(89),
  C.previewFree(14),
  C.previewFree(1),
  C.previewDaily(1),
  C.previewDaily(2),
  C.makeOpen("שוהם", 6, 10),
  C.makeRecent("אתמול", 10, "נועה"),
  C.genTitle("משתנים"),
  C.genCount(6, 4),
  C.genCount(1, 9),
  C.genCount(0, 10),
  C.genCount(10, 0),
  C.genStart(6),
  C.genFailed(3),
  C.genBudgetStop(4),
  C.genBudgetStop(0),
  C.genCount(6, 4, true),
  C.genCount(0, 1, true),
  C.genDoneTitle("משתנים"),
  C.statsCounted(3),
  C.todaySolve("משתנים", 10),
  C.makeRecent("12.11", 1, ""),
  C.setFail("set not reading"),
  C.setFail("attempt finished"),
  C.genOfTotal(14, 3),
  C.genOfTotal(1, 0),
  C.mapOf(4, 14),
  C.mapQueue(2, 3),
  C.mapChip(C.SETS.map.chip.ready, 9),
  C.mapHead(4, "מקרה קליני", "שקף 6"),
  C.mapSlides(4, 6),
  C.needsDecide(3),
  C.needsDecide(1),
  C.needsDecideWhy(2, 1),
  C.needsDecideWhy(0, 3),
  C.needsNotWritten(3),
  C.needsPart("Thiazides"),
  C.notWrittenRetry("Thiazides"),
  C.basedOn(6, "Loop diuretics"),
  C.mistakesHead(3),
  C.mistakesHead(1),
  C.checkAdvice(null),
  C.checkAdvice({ unseen: true, ambiguous: false }),
  C.checkAdvice({ unseen: false, ambiguous: true }),
  C.checkAdvice({ unseen: false, ambiguous: false }),
  C.rewordNote({ unseen: false, ambiguous: true, why: "גם ג׳ נכונה [ש' 3]." }),
  C.resultLabel(3, "wrong", true),
  C.resultLabel(1, "right", false),
  C.resultLabel(2, "none", false),
  C.askAbout({ vignette: "", question: "באיזה מקטע פועל פורוסמיד?", options: ["א", "ב"] }, "ב"),
  C.genAddReady(2),
  C.genAdded(1),
  C.genResumeMine("משתנים"),
  C.setBy("שוהם", "היום 14:20"),
  C.setLinkText(10, "https://x.test/?v=sets"),
  C.setUnchecked(1),
  C.statsSolvers(4),
  C.statsAvg(7.1, 10),
  C.statsMine(7, 10),
  C.statsNames(["נועה", "עומר"]),
  C.todayRow(2),
  C.lectureSets(3),
];

test("no price in any of the sets' words: the group's amounts show only in ״שלי״", () => {
  for (const line of LINES) assert.doesNotMatch(line, /[$₪]/, line);
});

test("no second person, no gendered verb, no model's name, never 'נקודות'", () => {
  assert.ok(LINES.length > 100);
  for (const s of LINES) {
    assert.doesNotMatch(s, FORBIDDEN, s);
    assert.doesNotMatch(s, MODELS, s);
    assert.doesNotMatch(s, /נקודות|נקודה/, s);
    assert.doesNotMatch(s, /פותר עיוור/, `${s}: "הבדיקה"`);
  }
  assert.match("שאלות שלך", FORBIDDEN, "the pattern is not empty");
});

test("the design's strings, pinned", () => {
  assert.equal(C.SETS.entry, "סט חדש");
  assert.equal(C.SETS.make.title, "סט חדש");
  assert.equal(C.SETS.make.howMany, "כמה שאלות");
  assert.equal(C.SETS.make.more, "עוד אפשרויות");
  assert.equal(C.SETS.make.offline, "אין חיבור כרגע. המסך יתעדכן כשהחיבור יחזור.");
  assert.equal(C.SETS.make.loadFail, "המסך לא נטען. כדאי לבדוק את החיבור ולנסות שוב.");
  // One month, one line (8 Dec 2026): the month's cap and the sets line (now the cap) say the same.
  assert.equal(C.SETS.make.cap, "התקציב של החודש נגמר, ומתחדש ב-1 בחודש. בינתיים אפשר לפתור סטים קיימים.");
  assert.equal(C.SETS.make.line, C.SETS.make.cap);
  assert.equal(C.SETS.make.capMine, "החלק האישי בתקציב נגמר החודש. אפשר לפתור סטים של הקבוצה.");
  assert.equal(C.SETS.make.tooBig, "לסט בגודל הזה לא נשאר מספיק תקציב החודש. אפשר ליצור סט קטן יותר.");
  assert.equal(C.SETS.make.daily, "המכסה היומית של סטים חדשים נגמרה. אפשר שוב מחר.");
  assert.equal(C.SETS.make.off, "יצירת שאלות כבויה כרגע. אפשר לפתור סטים קיימים.");
  assert.equal(C.SETS.preview.check, "כל שאלה נבדקת לפני שהיא נכנסת לבנק");
  assert.equal(C.SETS.preview.read, "כולל קריאת ההרצאה (פעם אחת לכל הקבוצה)");
  assert.equal(C.SETS.gen.reading, "קוראים את ההרצאה · כ-2 דקות, פעם אחת לכל הקבוצה");
  assert.equal(C.SETS.gen.styleFail, "הדוגמה לא נקראה, אז השאלות נכתבות בסגנון הרגיל.");
  assert.equal(C.SETS.gen.keepOpen, "הסט נכתב כל עוד האפליקציה פתוחה במכשיר הזה. אם סוגרים אותה, הכתיבה נעצרת, ואפשר להמשיך כשחוזרים.");
  assert.equal(C.SETS.gen.offline, "אין חיבור. מה שכבר נטען נשאר כאן.");
  assert.equal(C.makeGo(10), "ליצור 10 שאלות");
  assert.equal(C.makeGo(1), "ליצור שאלה אחת");
  assert.equal(C.previewCover(89), "אחרי הסט: 89% מההרצאה מכוסה בבנק");
  assert.equal(C.previewDaily(1), "אפשר ליצור עוד סט אחד היום");
  assert.equal(C.previewDaily(2), "אפשר ליצור עוד 2 סטים היום");
  assert.equal(C.genTitle("משתנים"), "סט בהכנה · משתנים");
  assert.equal(C.genCount(6, 4), "6 מוכנות · עוד 4 בדרך");
  assert.equal(C.genCount(1, 9), "שאלה אחת מוכנה · עוד 9 בדרך");
  assert.equal(C.genCount(9, 1), "9 מוכנות · עוד אחת בדרך");
  assert.equal(C.genCount(0, 10), "10 שאלות בדרך");
  assert.equal(C.genCount(10, 0), "10 שאלות מוכנות");
  assert.equal(C.genStart(6), "להתחיל לפתור (6)");
  assert.equal(C.genFailed(3), "3 שאלות לא יצאו");
  assert.equal(C.genBudgetStop(4), "הסט נעצר כי התקציב נגמר · 4 שאלות מוכנות");
  assert.equal(C.slideWord(12), "שקף 12");
  assert.equal(C.setLinkText(10, "U"), "סט תרגול בתמצית · 10 שאלות U", "no title, no lecture");
  assert.equal(C.statsSolvers(1), "פותרים: 1");
  // The entry points (WP14).
  assert.equal(C.todayRow(2), "סטים חדשים בקבוצה (2)");
  assert.equal(C.SETS.today.solveNew, "לפתור סט חדש");
  assert.equal(C.genResumeMine("משתנים"), "הסט על ״משתנים״ נעצר באמצע · להמשיך ליצור");
  // The review's fixes: a stopped set never says "בדרך"; a budget stop at 0 says only that; the done title.
  assert.equal(C.genCount(6, 4, true), "6 מוכנות · 4 עוד לא נכתבו");
  assert.equal(C.genCount(0, 5, true), "5 שאלות עוד לא נכתבו");
  assert.equal(C.genBudgetStop(0), "הסט נעצר כי התקציב נגמר");
  assert.equal(C.genDoneTitle("משתנים"), "הסט מוכן · משתנים");
  assert.equal(C.makeRecent("אתמול", 10, "נועה"), "יש סט מאתמול על ההרצאה · 10 שאלות · מאת נועה");
  assert.equal(C.makeRecent("12.11", 10, "נועה"), "יש סט מ-12.11 על ההרצאה · 10 שאלות · מאת נועה");
  assert.equal(C.todaySolve("משתנים", 10), "לפתור: משתנים · 10 שאלות");
  assert.equal(C.SETS.make.custom, "מספר אחר (עד 40)");
  assert.equal(C.setFail("set not found"), "הסט לא נמצא. אולי נמחק.");
  assert.equal(C.lectureSets(3), "סטים על ההרצאה (3)");
  assert.equal(C.SETS.entryMistakesNew, "שאלות חדשות על הטעויות");
  assert.equal(C.SETS.make.big, "זה סט גדול, והוא משתמש ביותר מהתקציב החודשי של הקבוצה.");
  assert.equal(C.SETS.me.names, C.SETS.stats.optin, "the same words in שלי as at the round's end");
});

test("the set's map and its sheet: counts, the queue, the needs card, the source line", () => {
  assert.equal(C.genOfTotal(14, 3), "מתוך 14 שאלות בסט · 3 לא נכתבו");
  assert.equal(C.genOfTotal(14, 1), "מתוך 14 שאלות בסט · אחת לא נכתבה");
  assert.equal(C.genOfTotal(10, 0), "מתוך 10 שאלות בסט");
  assert.equal(C.mapOf(4, 14), "שאלה 4 מתוך 14");
  assert.equal(C.mapQueue(1, 3), "מחכה להחלטה · 1 מתוך 3");
  assert.equal(C.mapChip("מוכנות", 9), "מוכנות 9");
  assert.equal(C.mapHead(4, "מקרה קליני", null, "שקף 6"), "שאלה 4 · מקרה קליני · שקף 6");
  assert.equal(C.mapSlides(4, 6), "שקפים 4-6");
  assert.equal(C.mapSlides(4, 4), "שקף 4");
  assert.equal(C.mapSlides(null, null), "");
  assert.equal(C.needsDecide(3), "3 שאלות מחכות להחלטה");
  assert.equal(C.needsDecideWhy(2, 1), "ב-2 הבדיקה ענתה אחרת, ואחת לא נבדקה.");
  assert.equal(C.needsDecideWhy(1, 2), "באחת הבדיקה ענתה אחרת, ו-2 לא נבדקו.", "a hyphen between ו and a number");
  assert.equal(C.needsDecideWhy(1, 0), "באחת הבדיקה ענתה אחרת.");
  assert.equal(C.needsDecideWhy(0, 2), "2 לא נבדקו.");
  assert.equal(C.needsNotWritten(3), "3 שאלות לא נכתבו");
  assert.equal(C.needsPart("Thiazides"), "החלק ״Thiazides״. הכתיבה נעצרה באמצע.");
  assert.equal(C.basedOn(6, "Loop diuretics"), "מבוסס על שקף 6 · Loop diuretics");
  assert.equal(C.basedOn(6, ""), "מבוסס על שקף 6");
  assert.equal(C.mistakesHead(3), "3 שאלות עם טעות");
  assert.equal(C.SETS.map.chip.wrong, "טעויות", "never 'טעיתי' (second person)");
  assert.equal(C.resultLabel(3, "wrong", true), "שאלה 3: טעות, קשה לקבוצה");
});

test("the reword note from what the check found: the fix, then its sentence without tags, at most 200", () => {
  assert.equal(C.rewordNote(null), "");
  assert.equal(C.rewordNote({ unseen: false, ambiguous: true, why: "גם ג׳ נכונה: **הזרוע העולה** היא חלק מהלולאה [ש' 3]." }), "שתהיה רק תשובה נכונה אחת. גם ג׳ נכונה: הזרוע העולה היא חלק מהלולאה.");
  assert.equal(C.rewordNote({ unseen: true, ambiguous: false, why: "" }), "שהשאלה תעמוד בפני עצמה, בלי להפנות לשקף, לטבלה או לאיור.");
  assert.equal(C.rewordNote({ unseen: false, ambiguous: false, why: "לפי [שקף 12] התשובה היא ב׳." }), "שהתשובה במפתח תהיה היחידה שנכונה לפי השקפים. לפי התשובה היא ב׳.");
  const long = C.rewordNote({ unseen: false, ambiguous: false, why: "א".repeat(400) });
  assert.equal(long.length, 200);
  assert.ok(long.endsWith("…"));
  assert.match(C.checkAdvice({ unseen: false, ambiguous: true }), /^מה כדאי: .*תשובה נכונה אחת\.$/);
});

test("the question as the first message of לשאול: at most 500 letters, the key only once answered", () => {
  const q = { vignette: "מטופל בן 62.", question: "**איזה** שינוי צפוי?", options: ["היפרקלמיה", "היפוקלמיה"] };
  assert.equal(C.askAbout(q, null), "אפשר להסביר את השאלה הזו? ״מטופל בן 62. איזה שינוי צפוי?״ א. היפרקלמיה ב. היפוקלמיה");
  assert.equal(C.askAbout(q, "ב"), "אפשר להסביר את השאלה הזו? ״מטופל בן 62. איזה שינוי צפוי?״ א. היפרקלמיה ב. היפוקלמיה התשובה הנכונה: ב.");
  const big = C.askAbout({ vignette: "ו".repeat(900), question: "?", options: ["x".repeat(60), "y".repeat(60)] }, "א");
  assert.ok(big.length <= 500, String(big.length));
  assert.ok(big.endsWith("התשובה הנכונה: א."));
  const huge = C.askAbout({ vignette: "", question: "ש".repeat(100), options: Array.from({ length: 6 }, () => "z".repeat(100)) }, "א");
  assert.ok(huge.length <= 500, String(huge.length));
});
