/* ── הדוקטור's words (docs/study/doctor.md; COPY.md "הדוקטור", Dec 2026) ──
 * The app's chrome around the chat never says "I": buttons are infinitives,
 * facts are impersonal, the member's own things say "שלי". Only the doctor's
 * own answers, written by the model, speak in the first person (COPY.md).
 * No price anywhere: the limit line counts messages, and the refusals of
 * the budget say when the doctor is back.
 *
 * Imported only by the lazy doctor chunk, never by the slot module
 * features/doctor.tsx: the words stay out of the study entry chunk. */

import { failText } from "./failText";

/** The doctor's own error codes (failText's "ask" words for the rest). */
const DOCTOR_FAIL: Record<string, string> = {
  // The day's 40 messages, and the month's line or budget: no price, no numbers (decision 5).
  daily_limit: "הדוקטור חוזר מחר.",
  chat_line: "הדוקטור חוזר בחודש הבא.",
  budget: "הדוקטור חוזר בחודש הבא.",
  reserve: "הדוקטור חוזר בחודש הבא.",
  member_share: "הדוקטור חוזר בחודש הבא.",
  off: "הדוקטור לא זמין כרגע.",
  // op chat's refusals before it starts
  "not found": "משהו ממה שנבחר לשיחה כבר לא נמצא. אפשר להסיר אותו ולנסות שוב.",
  "not answered": "קודם עונים על השאלה, ואז אפשר לדבר עליה.",
  "no questions": "אין כאן עדיין חומר לשאלות. אפשר לבחור הרצאה עם סיכום דרך ״+״.",
  "no chat": "השיחה לא נפתחה. אפשר לנסות שוב.",
  // a quick question that did not come out whole
  "bad question": "השאלה לא יצאה כמו שצריך. אפשר לבקש שאלה אחרת.",
  truncated: "השאלה נקטעה באמצע. אפשר לבקש שאלה אחרת.",
  // section DR's functions, called from the chat, the chats list and the memory
  "chat not found": "השיחה הזו כבר לא נמצאת. אולי נמחקה.",
  "message not found": "ההודעה הזו כבר לא נמצאת. כדאי לרענן.",
  "bad input": "משהו השתבש בבקשה. כדאי לרענן ולנסות שוב.",
};
/** The codes worded here, not in failText (its coverage tests count them as worded for the doctor). */
export const DOCTOR_FAIL_CODES: readonly string[] = Object.keys(DOCTOR_FAIL);
/** An error's words in the doctor's screens. */
export const doctorFail = (code: string): string => DOCTOR_FAIL[code.trim()] ?? failText(code, "ask");
