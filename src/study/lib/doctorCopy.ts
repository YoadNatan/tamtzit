/* ── הדוקטור's words (docs/study/doctor.md; COPY.md "הדוקטור", Dec 2026) ──
 * The app's chrome around the chat never says "I": buttons are infinitives,
 * facts are impersonal, the member's own things say "שלי". Only the doctor's
 * own answers, written by the model, speak in the first person (COPY.md).
 * הדוקטור is a masculine noun, as in Yoad's "הדוקטור חוזר מחר". No price
 * anywhere: the limit line counts messages, and the refusals of the budget
 * say when the doctor is back. Pinned by doctor.test.ts.
 *
 * Imported only by the chat's lazy chunk (DoctorScreen), never by the slot
 * module features/doctor.tsx: the words stay out of the study entry chunk.
 * The entry points in other screens ("הדוקטור", "לדבר על זה", "הדוקטור על
 * כל הקורס", "לעבור עליהן עם הדוקטור", the row on "יחד") write their few
 * words in place, as the app's screens do: importing this module there would
 * make it a shared chunk the entry chunk has to list. COPY.md has them all. */

import { failText } from "./failText";
import type { Act, Level, MemoryItem, Mode } from "./doctor";
import type { Pick } from "./doctorMode";
import type { Length, Size, Terms } from "./doctorStyle";

export const DR = {
  name: "הדוקטור",
  modes: { practice: "תרגול", explain: "הסבר", deep: "העמקה" } satisfies Record<Mode, string>,
  levels: { basic: "בסיס", normal: "רגיל", advanced: "מעמיק" } satisfies Record<Level, string>,
  modeGroup: "מצב השיחה",
  levelGroup: "רמה",
  // how the doctor answers: the composer's pill and its sheet
  auto: "אוטומטי",
  how: "איך לענות",
  howTitle: "איך הדוקטור עונה",
  howWhat: {
    auto: "הדוקטור בוחר לכל הודעה הסבר, העמקה או תרגול, לפי מה שכתוב בה.",
    explain: "פשוט וצעד אחר צעד, מתוך השקפים.",
    deep: "מנגנונים, קשרים ומשמעות קלינית, גם מעבר לשקפים.",
    practice: "שאלה אחת בכל פעם, עם רמז כשצריך.",
  } satisfies Record<Pick, string>,
  howNote: "אפשר להחליף בכל רגע, באותה שיחה.",
  // the answer settings, in the same sheet (lib/doctorStyle.ts)
  setMode: "מצב",
  setAnswers: "התשובות",
  setLength: "אורך",
  lengths: { short: "קצר", normal: "רגיל", long: "מפורט" } satisfies Record<Length, string>,
  setTerms: "מונחים",
  terms: { en: "כמו בשקפים", he: "גם בעברית" } satisfies Record<Terms, string>,
  termsWhat: { en: "המונחים כמו שהם כתובים בשקפים.", he: "המונח מהשקפים, ובפעם הראשונה גם השם שלו בעברית." } satisfies Record<Terms, string>,
  setExam: "נקודה למבחן",
  setExamWhat: "משפט אחד מהחומר שכדאי לזכור למבחן, כשיש כזה.",
  setCheck: "שאלת בדיקה בסוף",
  setCheckWhat: "שאלה קצרה בסוף ההסבר, כדי לבדוק שהעיקר ברור.",
  setView: "תצוגה",
  setSize: "גודל הטקסט",
  sizes: { s: "קטן", m: "רגיל", l: "גדול" } satisfies Record<Size, string>,
  setFollow: "הצעות להמשך",
  setFollowWhat: "שאלות המשך שהדוקטור מציע אחרי כל תשובה.",
  setKept: "ההגדרות נשמרות במכשיר הזה.",
  setReset: "לחזור להגדרות הרגילות",
  setDone: "ההגדרות חזרו לרגילות.",
  // what the pill's row says is not as usual
  pillLength: { short: "תשובות קצרות", long: "תשובות מפורטות" } satisfies Record<Exclude<Length, "normal">, string>,
  pillTerms: "מונחים גם בעברית",
  shift: { practice: "עוברים לתרגול", explain: "עוברים להסבר", deep: "עוברים להעמקה" } satisfies Record<Mode, string>,
  // the start of a chat
  hello: "שואלים, מעמיקים ומתרגלים, באותה שיחה.",
  helloAuto: "הדוקטור מתאים כל תשובה למה שכותבים: הסבר, העמקה או תרגול. אפשר גם לבחור מצב קבוע, למטה.",
  startHere: "אפשר להתחיל מכאן",
  addFirst: "כדי שהתשובות יפנו לשקפים, כדאי להוסיף חומר: הרצאה, נושא או שאלות.",
  recent: "שיחות אחרונות",
  allChats: "לכל השיחות",
  myChats: "השיחות שלי",
  from: "מתוך:",
  fromNothing: "בלי חומר מסוים",
  add: "להוסיף חומר",
  memory: "מה הדוקטור זוכר",
  newChat: "שיחה חדשה",
  composer: "הודעה לדוקטור",
  placeholder: { auto: "לשאול, להעמיק או לתרגל", practice: "לענות, לבקש רמז או לשאול", explain: "לשאול את הדוקטור", deep: "לשאול לעומק" } satisfies Record<Pick, string>,
  send: "לשלוח",
  stop: "לעצור",
  check: "לבדוק",
  notSent: "אין חיבור. ההודעה לא נשלחה.",
  follow: "להמשיך",
  options: "התשובות",
  writing: "הדוקטור כותב…",
  loading: "טוען…",
  wrong: "נראה לי שזה לא נכון",
  next: "שאלה הבאה",
  hint: "רמז",
  talk: "לדבר על זה",
  stopped: "התשובה נעצרה כאן.",
  timeout: "התשובה נעצרה באמצע. אפשר לשאול שוב.",
  cut: "התשובה ארוכה מדי ונקטעה. אפשר לבקש אותה בקצרה.",
  sources: "מקורות",
  right: "✓ נכון",
  wrongMark: "✗ טעות",
  mine: "הבחירה שלי",
  quick: "שאלה חדשה מהחומר · לא נשמרת בבנק",
  copied: "התשובה הועתקה.",
  copy: "העתקה",
  // an answer's actions, and its "עוד" (lib/doctorMode.ts REDO)
  again: "תשובה אחרת",
  more: "עוד",
  moreTitle: "עוד על התשובה",
  moreWays: "בדרך אחרת",
  moreChat: "השיחה",
  copyChat: "להעתיק את כל השיחה",
  chatCopied: "השיחה הועתקה.",
  myMsg: "ההודעה שלי",
  chatWith: "שיחה עם הדוקטור",
  toEnd: "לסוף השיחה",
  privacy: "השיחה גלויה רק לך. היא נשמרת 30 יום מההודעה האחרונה, אלא אם מצמידים אותה.",
  intro: {
    practice: "שאלה אחת בכל פעם, מהבנק של הקבוצה או חדשה מהחומר. אפשר לבקש רמז לפני שעונים.",
    explain: "שואלים כל דבר על החומר. התשובות מפנות לשקפים, ומה שלא מהשקפים מסומן.",
    deep: "מעבר לשקפים: מנגנונים, קשרים בין נושאים ומשמעות קלינית. כל מה שלא מהשקפים מסומן.",
  } satisfies Record<Mode, string>,
  // the chats
  chatsTitle: "השיחות שלי עם הדוקטור",
  chatsSub: "גלויות רק לך",
  chatsEmpty: "עוד אין שיחות. שיחה חדשה נפתחת מכל מסך, בכפתור ״הדוקטור״.",
  chatsKeep: "שיחה שלא מצמידים נמחקת 30 יום אחרי ההודעה האחרונה.",
  chatsError: "השיחות לא נטענו. כדאי לבדוק את החיבור ולנסות שוב.",
  chatsFind: "לחפש בשיחות",
  chatsFilter: "לפי מצב",
  chatsNone: "אין שיחות שמתאימות לחיפוש.",
  when: { pinned: "מוצמדות", today: "היום", week: "השבוע", older: "קודם" },
  untitled: "שיחה בלי כותרת",
  pin: "להצמיד",
  unpin: "לבטל הצמדה",
  pinned: "מוצמדת",
  del: "למחוק",
  delAsk: "למחוק את השיחה? אי אפשר לשחזר אותה.",
  delYes: "למחוק את השיחה",
  keep: "לא למחוק",
  deleted: "השיחה נמחקה.",
  // the memory
  memTitle: "מה הדוקטור זוכר",
  memIntro: "מה שהדוקטור לוקח בחשבון בשיחות שלך, ומאיפה. גלוי רק לך.",
  memOn: "זיכרון פעיל",
  memOff: "הזיכרון כבוי: הדוקטור לא מקבל שום דבר מהרשימה הזו.",
  memEmpty: "עוד אין כאן כלום.",
  memError: "הרשימה לא נטענה. כדאי לבדוק את החיבור ולנסות שוב.",
  forget: "למחוק",
  forgetAll: "למחוק הכול",
  forgotAll: "הרשימה נמחקה.",
  sources_: { picked: "נבחר בשיחה", practice: "מהתרגול", plan: "מהתוכנית" } satisfies Record<MemoryItem["source"], string>,
  // the picker
  pickTitle: "על מה לדבר?",
  find: "לחפש הרצאה, נושא או שאלה",
  tabs: { all: "הכול", lectures: "הרצאות", topics: "נושאים", questions: "שאלות", files: "קבצים" },
  pickEmpty: "אין כאן עדיין מה לבחור.",
  pickFull: "אפשר עד 4 בבת אחת. כדי להוסיף, מסירים אחד.",
  pickError: "הרשימה לא נטענה. כדאי לבדוק את החיבור ולנסות שוב.",
};

/** "נשארו היום 12 הודעות": the day's line, never a price. */
export function leftLine(n: number): string {
  return n <= 0 ? "ההודעות של היום נגמרו. הדוקטור חוזר מחר." : n === 1 ? "נשארה היום הודעה אחת" : `נשארו היום ${n} הודעות`;
}

/** What the member's side of an act says (the server's actBody, which stores it). */
export function actLine(act: Act | null, text: string, stem: string): string {
  if (text) return text;
  switch (act?.k) {
    case "next":
      return DR.next;
    case "hint":
      return DR.hint;
    case "talk": {
      const s = stem.replace(/\s+/g, " ").trim();
      const all = [...`לדבר על השאלה: ${s}`];
      return !s ? "לדבר על השאלה" : all.length > 120 ? `${all.slice(0, 119).join("")}…` : all.join("");
    }
    case "wrong":
      return DR.wrong;
    default:
      return "";
  }
}

/** "תשובות נכונות בשיחה: 2 מתוך 3", under the chat's practice. */
export const scoreLine = (right: number, all: number): string => `תשובות נכונות בשיחה: ${right} מתוך ${all}`;

/** A whole chat as text, to copy: its title, then each message under who wrote it. */
export function chatText(title: string, msgs: ReadonlyArray<{ role: "member" | "doctor"; mode?: Mode; body: string }>): string {
  const parts = msgs.flatMap((m) => {
    const body = m.body.trim();
    if (!body) return [];
    const who = m.role === "member" ? DR.myMsg : m.mode ? `${DR.name} · ${DR.modes[m.mode]}` : DR.name;
    return [`${who}:\n${body}`];
  });
  return [title.replace(/\s+/g, " ").trim() || DR.chatWith, ...parts].join("\n\n");
}

/** "להסיר: ההרצאה הזו", a chip's ✕. */
export const removeLabel = (label: string): string => `להסיר: ${label}`;

/** "התשובה הנכונה: ב". */
export const keyLine = (letter: string): string => `התשובה הנכונה: ${letter}`;

/** One memory item, as the sheet says it. */
export function memoryLine(m: MemoryItem): string {
  switch (m.kind) {
    case "mode":
      return `מצב: ${DR.modes[m.value as Mode] ?? m.value}`;
    case "level":
      return `רמה: ${DR.levels[m.value as Level] ?? m.value}`;
    case "topic":
      return `נושא שכדאי לחזק: ${m.value}`;
    case "exam": {
      const [y, mo, d] = m.value.split("-");
      return `המבחן: ${Number(d)}.${Number(mo)}.${y}`;
    }
  }
}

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
  // a fetch that never reached the server (codeOf's "network")
  network: "אין חיבור כרגע. כדאי לבדוק את החיבור ולנסות שוב.",
};
/** The codes worded here, not in failText (its coverage tests count them as worded for the doctor). */
export const DOCTOR_FAIL_CODES: readonly string[] = Object.keys(DOCTOR_FAIL);
/** An error's words in the doctor's screens. */
export const doctorFail = (code: string): string => DOCTOR_FAIL[code.trim()] ?? failText(code, "ask");
