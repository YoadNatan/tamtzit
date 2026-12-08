import assert from "node:assert/strict";
import { test } from "node:test";
import { handoffDone as useDone, mergeSources, type CourseFile } from "../../../shared/study/sources";
import { effectLine, fileLine, SRC, writtenByLine } from "./sourcesCopy";

/* Files with weights (phase 1C, docs/study/weights.md): the words of "לפי מה
 * לכתוב (לא חובה)", "איך זה ישפיע" and "נכתב לפי", and the list's choice
 * when it loads again. */

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const LECTURE = id(500);
let k = 0;
const file = (o: Partial<CourseFile> = {}): CourseFile => ({
  id: id(++k),
  kind: "exam",
  title: "מבחן 2024",
  year: 2024,
  moed: null,
  status: "ready",
  items: 40,
  weight: null,
  hidden: false,
  lecture_id: null,
  created_at: "2026-01-01T00:00:00Z",
  points: ["p1"],
  ...o,
});

test("a file's line: its questions in the course, or ״בקריאה…״", () => {
  assert.equal(fileLine({ items: 40, status: "ready" }), "40 שאלות · בקורס");
  assert.equal(fileLine({ items: 1, status: "linking" }), "שאלה אחת · בקורס");
  assert.equal(fileLine({ items: 0, status: "reading" }), "בקריאה…");
  assert.equal(fileLine({ items: 0, status: "uploading" }), "בקריאה…");
});

test("איך זה ישפיע: the heaviest files' style (and level with an exam), the topics, the rest, the pasted text", () => {
  const exam = file();
  const sheet = file({ kind: "sheet", title: "דף תרגילים 3", points: [] });
  const older = file({ title: "מועד א 2023" });
  assert.equal(effectLine([], [], false), "הסט ייכתב לפי ההרצאה בלבד.");
  assert.equal(effectLine([], [], true), "הניסוח יהיה לפי הטקסט שהודבק, והנושאים לפי ההרצאה.");
  assert.equal(effectLine([exam], [{ exam: exam.id, weight: "high" }], false), "הניסוח והרמה יהיו בעיקר כמו במבחן 2024. נושאים שחוזרים במבחן יקבלו יותר שאלות.");
  assert.equal(
    effectLine([exam, sheet], [
      { exam: exam.id, weight: "high" },
      { exam: sheet.id, weight: "regular" },
    ], true),
    "הניסוח והרמה יהיו בעיקר כמו במבחן 2024. נושאים שחוזרים במבחן יקבלו יותר שאלות. קובץ התרגול מוסיף גיוון, במשקל נמוך יותר. הטקסט שהודבק נחשב כמו קובץ במשקל רגיל.",
  );
  assert.equal(
    effectLine([exam, older], [
      { exam: exam.id, weight: "high" },
      { exam: older.id, weight: "high" },
    ], false),
    "הניסוח והרמה יהיו בעיקר כמו במבחן 2024 ובמועד א 2023. נושאים שחוזרים במבחנים יקבלו יותר שאלות.",
  );
  assert.equal(effectLine([sheet], [{ exam: sheet.id, weight: "regular" }], false), "הניסוח יהיה בעיקר כמו בדף תרגילים 3. הקובץ לא מזכיר נושאים מההרצאה הזאת, אז הוא משפיע רק על הניסוח.");
});

test("נכתב לפי: each file with its weight, the pasted text as רגיל, a deleted file says so; none for the lecture alone", () => {
  assert.equal(
    writtenByLine([
      { kind: "exam", title: "מבחן 2024", weight: "high", gone: false },
      { kind: "sheet", title: "דף תרגילים 3", weight: "regular", gone: false },
    ]),
    "נכתב לפי: מבחן 2024 (גבוה), דף תרגילים 3 (רגיל)",
  );
  assert.equal(
    writtenByLine([
      { kind: "exam", title: "מבחן 2023", weight: "low", gone: true },
      { kind: "text", title: "", weight: "regular", gone: false },
    ]),
    "נכתב לפי: מבחן 2023 (נמוך, נמחק), טקסט שהודבק (רגיל)",
  );
  assert.equal(writtenByLine([]), "");
});

test("no prices and no ״$״ in the words", () => {
  const all = JSON.stringify(SRC);
  assert.ok(!/[$₪]|מחיר|דולר|(?<![א-ת])עלות/.test(all), all);
});

test("the list loads again: the member's read picks stay, the uploaded file joins once read, another lecture starts from the defaults", () => {
  const a = file();
  const b = file({ kind: "sheet", title: "דף", points: [] });
  const c = file({ status: "reading" });
  const got = { course_id: id(900), course: "פרמקו", files: [a, b, c] };
  const first = mergeSources(null, got, LECTURE, null);
  assert.deepEqual(first.picks, [{ exam: a.id, weight: "high" }], "the defaults: read exams");
  const mine = { ...first, picks: [{ exam: b.id, weight: "low" as const }] };
  assert.deepEqual(mergeSources(mine, got, LECTURE, null).picks, [{ exam: b.id, weight: "low" }], "the member's choice stays");
  assert.deepEqual(mergeSources(mine, { ...got, files: [a, c] }, LECTURE, null).picks, [], "a file gone leaves the choice");
  assert.deepEqual(mergeSources(mine, got, id(501), null).picks, [{ exam: a.id, weight: "high" }], "another lecture: the defaults");
  // The uploaded file ("להעלות ולהשתמש"): chosen once read, at the weight picked on the upload.
  const use = { exam: c.id, weight: "regular" as const };
  assert.deepEqual(mergeSources(mine, got, LECTURE, use).picks, mine.picks, "still read: not yet");
  assert.equal(useDone(got, use), false);
  const read = { ...got, files: [a, b, { ...c, status: "ready" }] };
  assert.deepEqual(mergeSources(mine, read, LECTURE, use).picks, [use, ...mine.picks]);
  assert.equal(useDone(read, use), true);
  assert.equal(useDone({ files: [a] }, use), true, "gone (deleted, or its reading failed): done");
  assert.equal(useDone(got, null), false);
});
