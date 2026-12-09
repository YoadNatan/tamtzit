/* ── The words of "לכתוב באורך אחר" (docs/study/summaries.md, section SM) ──
 * A version's refusals as its sheet says them: study_version_start's and
 * study_version_delete's codes. Pure, so the tests read the codes
 * (failText.test.ts: every code the SQL raises has words). */

/** The codes the sheet has its own words for. */
export const VERSION_FAIL_CODES: readonly string[] = ["same style", "not ready", "too many versions", "server off", "lecture not found", "busy", "forbidden"];

/** A version's refusal as the sheet says it (asking for one, or deleting it). */
export function versionFail(code: string, doing: "start" | "delete" = "start"): string {
  switch (code) {
    case "same style":
      return "הסיכום של הקבוצה כבר כתוב כך. אפשר לבחור אורך או אפשרות אחרת.";
    case "not ready":
      return "אפשר לבקש נוסח אחר כשכל חלקי הסיכום מוכנים.";
    case "too many versions":
      return "יש כבר 3 נוסחים להרצאה הזו. כדי לבקש עוד, צריך קודם למחוק אחד מהם.";
    case "server off":
      return "כתיבת הנוסחים לא זמינה כרגע. כדאי לנסות שוב מאוחר יותר.";
    case "lecture not found":
      return "ההרצאה נמחקה.";
    case "busy":
      return "חלק מהנוסח נכתב ממש עכשיו. אפשר למחוק אותו בעוד כמה דקות.";
    case "forbidden":
      if (doing === "delete") return "רק מי שביקש את הנוסח יכול למחוק אותו.";
      return "זה לא הצליח. כדאי לפתוח את ההרצאה מחדש ולנסות שוב.";
    default:
      return "זה לא הצליח. כדאי לבדוק את החיבור ולנסות שוב.";
  }
}
