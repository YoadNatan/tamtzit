import { questionsWord } from "./setsCopy";

/* ── Practice first's words (slice 1, docs/study/practice-first.md; package PF) ──
 * Every new string of the card after reading, ״היום״'s practice and exam
 * cards, the course's coverage line and the sheet ״הרצאות בלי שאלות״, in the
 * voice of docs/study/COPY.md: gender-neutral, buttons in the infinitive,
 * gershayim, no "!". A price is never written here: the screens put
 * MakeParts' <Price> (״כ-$0.20״, its own LTR run) after these words. Counts go
 * through questionsWord (״שאלה אחת״). The tips' own lines are in
 * shared/study/tips.ts. */

/** The budget's why, said once for the sheet and for help's row ״למה ומתי ליצור סט?״ (lib/helpCopy.ts imports it). */
export const BANK_WHY = "התקציב לשאלות מתחדש בכל חודש, והשאלות נשארות בבנק. מה שנוצר עכשיו מחכה לכל הקבוצה לפני המבחן, בחינם.";

export const PF = {
  kicker: "אחרי הקריאה",
  bank: "השאלות נשמרות בבנק לכל הקבוצה.",
  paused: "יצירת שאלות מושהית עד סוף החודש. אפשר לתרגל שאלות שכבר יש, בחינם.",
  off: "יצירת שאלות כבויה כרגע. אפשר לתרגל שאלות שכבר יש, בחינם.",
  making: "סט בהכנה ‹",
  newSet: "סט חדש ‹",
  /** Before the price: ״ליצור 5 שאלות · כ-$0.20״. */
  one: "ליצור 5 שאלות",
  todayTitle: "תרגול",
  sheetTitle: "הרצאות בלי שאלות",
  sheetWhy: BANK_WHY,
  sheetFailed: "הרשימה לא נטענה. כדאי לבדוק את החיבור ולנסות שוב.",
  retry: "לנסות שוב",
  sim: "סימולציה",
  toCourse: "לקורס ‹",
  close: "לסגור",
  ok: "הבנתי",
} as const;

/** The day's sets used up (`n`: lib/practiceFirst.ts's DAILY_SETS). */
export const dailyLine = (n: number): string => `יצרת היום ${n} סטים. אפשר ליצור עוד מחר.`;
export const free = (n: number): string => `לתרגל ${questionsWord(n)} · בחינם`;
export const doneToday = (n: number): string => `ענית היום על ${questionsWord(n)} מההרצאה.`;
export const cover = (p: number): string => `${p}% מההרצאה מכוסה בבנק`;
export const inDays = (d: number): string => (d === 1 ? "מחר" : d === 2 ? "בעוד יומיים" : `בעוד ${d} ימים`);
export const ago = (d: number): string => (d === 1 ? "מאתמול" : d === 2 ? "מלפני יומיים" : `מלפני ${d} ימים`);
export const againLine = (lecture: string, d: number): string => `הסט על ״${lecture}״ ${ago(d)}. לפתור שוב אחרי יום עוזר לזכור.`;
export const againGo = (n: number): string => `לפתור שוב · ${questionsWord(n)} · בחינם`;
export const readLine = (lecture: string, answered: number): string =>
  answered === 0 ? `קראת את ״${lecture}״, ועוד לא ענית על שאלות ממנה.` : `קראת את ״${lecture}״, וענית רק על ${questionsWord(answered)} ממנה.`;
export const mixedLine = (course: string): string => `שאלות מכמה הרצאות שקראת בקורס ״${course}״.`;
export const examTitle = (course: string, d: number): string => `המבחן ב״${course}״ · ${inDays(d)}`;
export const bankLine = (a: number, b: number): string =>
  a === 0 ? "עוד אין שאלות בבנק על ההרצאות של הקורס." : a === b ? "בכל ההרצאות של הקורס יש שאלות בבנק." : `ב-${a} מתוך ${b} ההרצאות יש שאלות בבנק.`;
export const noneGo = (k: number): string => `הרצאות בלי שאלות · ${k} ‹`;
export const noneLink = "הרצאות בלי שאלות ‹";
export const otherExam = (course: string, d: number): string => `וגם ״${course}״ ${inDays(d)} ‹`;
/** ״סט חדש״'s line under the size: ״5 שאלות · כ-$0.20 · כ-6 דק׳״ (the price between the two). */
export const sizeHead = (n: number): string => `${questionsWord(n)} · `;
export const sizeTime = (minutes: number): string => ` · כ-${minutes} דק׳`;
