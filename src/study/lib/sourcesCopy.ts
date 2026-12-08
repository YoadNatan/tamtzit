import { fileWeight, WEIGHT_HE, WEIGHT_VALUE, type CourseFile, type SourcePick, type Weight } from "../../../shared/study/sources";

/* ── The words of files with weights (phase 1C, docs/study/weights.md) ──
 * "לפי מה לכתוב (לא חובה)" in "סט חדש", the upload's make mode, "נכתב לפי"
 * on a set's page. No prices anywhere. */

export const SRC = {
  head: "לפי מה לכתוב (לא חובה)",
  note: "מבחן קודם מראה איך ייראה המבחן הבא, ולכן מקבל משקל גבוה יותר.",
  upload: "⬆️ להעלות מבחן או קובץ תרגול",
  paste: "📋 להדביק טקסט",
  kind: { exam: "מבחן", sheet: "תרגול" } as const,
  reading: "בקריאה…",
  weight: "משקל",
  weightOf: (title: string) => `משקל: ${title}`,
  effect: "איך זה ישפיע:",
  max: "אפשר לבחור עד 6 קבצים.",
  noCourse: "להרצאה הזאת אין קורס, אז אין קבצים לבחור. אפשר להדביק טקסט.",
  empty: "עוד אין קבצים בקורס.",
  loadFail: "הקבצים לא נטענו.",
  retry: "לנסות שוב",
  // The upload in make mode (SheetUpload, ?v=exams&new=make&c=&l=).
  upTitle: "להעלות מבחן או קובץ תרגול",
  upKinds: { exam: "📝 מבחן קודם", sheet: "✏️ קובץ תרגול" } as const,
  upCover: "עמוד שער עם שם או ת״ז? אפשר להוריד אותו לפני הקריאה. הקובץ נשמר בקורס, וגם השאלות המקוריות שבו זמינות לתרגול.",
  upGo: "להעלות ולהשתמש",
  upBack: "→ סט חדש",
  // A set's page.
  writtenBy: "נכתב לפי:",
  pasted: "טקסט שהודבק",
  gone: "נמחק",
} as const;

/** "40 שאלות · בקורס", or "בקריאה…" while the file is read. */
export function fileLine(f: Pick<CourseFile, "items" | "status">): string {
  if (f.status !== "linking" && f.status !== "ready") return SRC.reading;
  return `${f.items === 1 ? "שאלה אחת" : `${f.items} שאלות`} · בקורס`;
}

/** "ב" before a Hebrew title, "ב-" before a number or a Latin one. */
const inTitle = (t: string) => (/^[֐-׿]/.test(t.trim()) ? `ב${t.trim()}` : `ב-${t.trim()}`);
function names(titles: string[]): string {
  if (titles.length === 1) return inTitle(titles[0]);
  if (titles.length === 2) return `${inTitle(titles[0])} ו${inTitle(titles[1])}`;
  return `ב-${titles.length} הקבצים שנבחרו`;
}

/** "איך זה ישפיע: …": what the chosen files (and a pasted text) change, in
 *  the order of the table "מה המשקל משנה": the style of the heaviest files
 *  (and the level when one is an exam), the topics they ask about (`hits`:
 *  the lecture's points they mention), the rest at a lower weight, the text. */
export function effectLine(files: readonly CourseFile[], picks: readonly SourcePick[], pasted: boolean): string {
  const byId = new Map(files.map((f) => [f.id, f]));
  const chosen = picks.map((p) => ({ f: byId.get(p.exam), w: p.weight })).filter((x): x is { f: CourseFile; w: Weight } => Boolean(x.f));
  const out: string[] = [];
  if (!chosen.length) {
    out.push(pasted ? "הניסוח יהיה לפי הטקסט שהודבק, והנושאים לפי ההרצאה." : "הסט ייכתב לפי ההרצאה בלבד.");
    return out.join(" ");
  }
  const top = Math.max(...chosen.map((x) => WEIGHT_VALUE[x.w]));
  const lead = chosen.filter((x) => WEIGHT_VALUE[x.w] === top);
  const rest = chosen.filter((x) => WEIGHT_VALUE[x.w] < top);
  const leadExam = lead.some((x) => x.f.kind === "exam");
  out.push(`${leadExam ? "הניסוח והרמה יהיו" : "הניסוח יהיה"} בעיקר כמו ${names(lead.map((x) => x.f.title))}.`);
  const hit = chosen.filter((x) => (x.f.points ?? []).length > 0);
  if (!hit.length) out.push(chosen.length === 1 ? "הקובץ לא מזכיר נושאים מההרצאה הזאת, אז הוא משפיע רק על הניסוח." : "הקבצים לא מזכירים נושאים מההרצאה הזאת, אז הם משפיעים רק על הניסוח.");
  else if (hit.some((x) => x.f.kind === "exam")) out.push(chosen.filter((x) => x.f.kind === "exam").length > 1 ? "נושאים שחוזרים במבחנים יקבלו יותר שאלות." : "נושאים שחוזרים במבחן יקבלו יותר שאלות.");
  else out.push("נושאים מקובץ התרגול יקבלו קצת יותר שאלות.");
  if (rest.length) {
    const sheets = rest.filter((x) => x.f.kind === "sheet").length;
    const exams = rest.length - sheets;
    if (!exams) out.push(sheets === 1 ? "קובץ התרגול מוסיף גיוון, במשקל נמוך יותר." : "קובצי התרגול מוסיפים גיוון, במשקל נמוך יותר.");
    else if (!sheets) out.push(exams === 1 ? "מבחן נוסף משפיע במשקל נמוך יותר." : `עוד ${exams} מבחנים משפיעים במשקל נמוך יותר.`);
    else out.push("שאר הקבצים מוסיפים גיוון, במשקל נמוך יותר.");
  }
  if (pasted) out.push("הטקסט שהודבק נחשב כמו קובץ במשקל רגיל.");
  return out.join(" ");
}

/** "נכתב לפי: מבחן 2024 (גבוה), דף תרגילים 3 (רגיל)", or "" for a set written by the lecture alone. */
export function writtenByLine(rows: ReadonlyArray<{ kind: string; title: string; weight: Weight; gone: boolean }>): string {
  if (!rows.length) return "";
  const parts = rows.map((r) => `${r.kind === "text" ? SRC.pasted : r.title.trim() || SRC.kind.exam} (${WEIGHT_HE[r.weight]}${r.gone ? `, ${SRC.gone}` : ""})`);
  return `${SRC.writtenBy} ${parts.join(", ")}`;
}

/** A file's weight as the list shows it (its own, else its kind's). */
export const shownWeight = (f: Pick<CourseFile, "kind" | "weight">): Weight => fileWeight(f);
