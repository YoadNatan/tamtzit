/* ── The group's chat: every word (docs/study/group-chat.md; COPY.md) ──
 * Plain, impersonal or plural (docs/study/COPY.md): the app never says
 * ״אני״, only the doctor's own answers do. No price and no numbers of the
 * budget: a refusal only says when the doctor is back. Lazy, never in the
 * entry chunk (tools/study-bundle.mjs: package GC). */

export const GC = {
  card: "הצ׳אט של הקבוצה",
  cardNote: "כל הקבוצה רואה את ההודעות",
  all: "כל הקבוצה",
  allNote: "שיחה אחת לכל הקבוצה",
  lecturesNote: "הרצאות עם הודעות",
  noLectures: "לכל הרצאה יש שיחה משלה. פותחים אותה מההרצאה, בכפתור ״צ׳אט״.",
  unread: (n: number) => (n === 1 ? "הודעה חדשה" : `${n > 99 ? "99+" : n} הודעות חדשות`),
  called: "קראו לך",
  chip: "צ׳אט",
  chipCount: (n: number) => `צ׳אט · ${n > 99 ? "99+" : n}`,
  quoteAction: "לצטט בצ׳אט",
  back: "→ יחד",
  seen: "גלוי לכל הקבוצה",
  empty: "עוד אין כאן הודעות. אפשר לכתוב לקבוצה, או לקרוא לדוקטור עם @הדוקטור.",
  emptyLecture: "עוד אין כאן הודעות על ההרצאה. אפשר לשאול את הקבוצה, או לקרוא לדוקטור עם @הדוקטור.",
  older: "הודעות קודמות",
  loading: "טוען…",
  loadFail: "ההודעות לא נטענו. כדאי לבדוק את החיבור ולנסות שוב.",
  again: "לנסות שוב",
  noName: "ללא שם",
  deleted: "ההודעה נמחקה",
  label: "הודעה לקבוצה",
  placeholder: "הודעה לקבוצה",
  placeholderDoctor: "שאלה לדוקטור",
  send: "לשלוח",
  callButton: "לקרוא למישהו",
  callTitle: "לקרוא ל…",
  doctorNote: "עונה כאן לכל הקבוצה",
  doctorHint: (lecture: string | null, quote: boolean) =>
    quote ? "הדוקטור יענה לכל הקבוצה, מתוך הפסקה שצוטטה." : lecture ? `הדוקטור יענה לכל הקבוצה, מתוך ״${lecture}״.` : "הדוקטור יענה לכל הקבוצה. בלי הרצאה, התשובה לא מהשקפים.",
  quoteFrom: (lecture: string) => (lecture ? `ציטוט מ״${lecture}״` : "ציטוט מהסיכום"),
  quoteCancel: "לבטל את הציטוט",
  replyTo: (name: string) => `תשובה ל${name}`,
  replyDoctor: "תשובה לדוקטור",
  replyCancel: "לבטל את התשובה",
  toParagraph: "לפסקה בסיכום",
  actions: "פעולות על ההודעה",
  reply: "להשיב",
  copy: "להעתיק",
  copied: "ההודעה הועתקה.",
  remove: "למחוק",
  removeAsk: "למחוק את ההודעה? כולם יראו שהיא נמחקה.",
  removeYes: "למחוק את ההודעה",
  removeNo: "לא למחוק",
  removed: "ההודעה נמחקה.",
  cancel: "ביטול",
  writing: "הדוקטור כותב…",
  doctorFailed: "הדוקטור לא הצליח לענות כאן. אפשר לשאול שוב.",
  notFromSlides: "לא מהשקפים",
  sources: "מקורות",
  jumpEnd: "לסוף השיחה",
} as const;

/** A refusal's words (the server's code, or "network"). The text stays in the composer. */
const FAIL: Record<string, string> = {
  off: "הצ׳אט כבוי כרגע.",
  doctor_off: "הדוקטור לא זמין כרגע.",
  busy: "הדוקטור כבר עונה כאן. אפשר לקרוא שוב בעוד רגע.",
  chat_line: "הדוקטור חוזר בחודש הבא.",
  budget: "הדוקטור חוזר בחודש הבא.",
  member_share: "הדוקטור חוזר בחודש הבא.",
  daily_limit: "הדוקטור חוזר מחר.",
  too_many: "יותר מדי הודעות בדקה. אפשר לשלוח שוב בעוד רגע.",
  "too many": "יותר מדי הודעות בדקה. אפשר לשלוח שוב בעוד רגע.",
  "not found": "ההרצאה או ההודעה כבר לא נמצאות. כדאי לרענן.",
  "bad input": "ההודעה לא נשלחה. אפשר לקצר אותה ולנסות שוב.",
  network: "אין חיבור. ההודעה לא נשלחה.",
};
export const FAIL_CODES: readonly string[] = Object.keys(FAIL);
/** A refusal's words; `doctor`: the call was to the doctor (its switch is "off" too). */
export function gcFail(code: string, doctor = false): string {
  const c = code.trim();
  if (c === "off" && doctor) return FAIL.doctor_off;
  return FAIL[c] ?? "ההודעה לא נשלחה. אפשר לנסות שוב.";
}
