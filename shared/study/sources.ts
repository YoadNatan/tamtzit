/* ── Exam and practice files with weights in "סט חדש" (phase 1C,
 *    docs/study/weights.md; section WT 1, VITE_STUDY_WEIGHTS) ──
 *
 * A file is a past exam's row (kind "exam") or an uploaded practice file's
 * (kind "sheet"), and stays in its course: it can be chosen again for the
 * next set, and its own questions are practised as before. Each has a
 * weight, נמוך · רגיל · גבוה; none set, its kind's: an exam גבוה, a practice
 * file רגיל (decision 5a). Pure: the phone's preview and the server's plan
 * run the same functions on the same read (study_lecture_sources), so the
 * preview and the set agree. */

import type { SourcePick, Weight } from "./practice2.js";

export type { SourcePick, Weight } from "./practice2.js";
export { WEIGHTS } from "./practice2.js";

export const WEIGHT_HE: Record<Weight, string> = { low: "נמוך", regular: "רגיל", high: "גבוה" };
/** The weights as numbers, the same as SQL's study_private.wt_weight. */
export const WEIGHT_VALUE: Record<Weight, number> = { low: 0.5, regular: 1, high: 3 };
export type FileKind = "exam" | "sheet";
/** A kind's weight when the file has none of its own (decision 5a). */
export const kindWeight = (kind: string): Weight => (kind === "exam" ? "high" : "regular");
const isWeight = (v: unknown): v is Weight => v === "low" || v === "regular" || v === "high";
/** A file's weight: its own, else its kind's. */
export const fileWeight = (f: { kind: string; weight: string | null }): Weight => (isWeight(f.weight) ? f.weight : kindWeight(f.kind));

/** A file of the lecture's course, as study_lecture_sources lists it. */
export type CourseFile = {
  id: string;
  kind: FileKind;
  title: string;
  year: number | null;
  moed: string | null;
  /** uploading (under a day) · reading · linking · ready */
  status: string;
  /** Its own questions (source "exam", not retired). */
  items: number;
  /** Its own weight; null: its kind's. */
  weight: Weight | null;
  /** "לא לכלול בחישוב הנושאים": not chosen at first. */
  hidden: boolean;
  lecture_id: string | null;
  created_at: string;
  /** Once read (linking or ready): the lecture's points its questions mention; null before. */
  points: string[] | null;
};
export type LectureSources = { course_id: string | null; course: string; files: CourseFile[] };

/** At most this many files shape one set (study_request_sources_set's 6). */
export const SOURCES_MAX = 6;
/** A file that can be chosen: its questions are read (linking or ready). */
export const isRead = (f: Pick<CourseFile, "status">): boolean => f.status === "linking" || f.status === "ready";
/** A file still on its way (uploaded, being read): "בקריאה…", not chosen yet. */
export const isReading = (f: Pick<CourseFile, "status">): boolean => f.status === "uploading" || f.status === "reading";

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** study_lecture_sources' answer, every field checked (a row it cannot read is left out). */
export function readSources(raw: unknown): LectureSources {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const files = (Array.isArray(o.files) ? o.files : [])
    .filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === "object" && UUID.test(str((f as Record<string, unknown>).id)))
    .map(
      (f): CourseFile => ({
        id: str(f.id).toLowerCase(),
        kind: f.kind === "sheet" ? "sheet" : "exam",
        title: str(f.title),
        year: typeof f.year === "number" ? f.year : f.year === null || f.year === undefined || f.year === "" ? null : Number(f.year) || null,
        moed: typeof f.moed === "string" && f.moed ? f.moed : null,
        status: str(f.status),
        items: Math.max(0, Number(f.items) || 0),
        weight: isWeight(f.weight) ? f.weight : null,
        hidden: f.hidden === true,
        lecture_id: typeof f.lecture_id === "string" && UUID.test(f.lecture_id) ? f.lecture_id : null,
        created_at: str(f.created_at),
        points: Array.isArray(f.points) ? f.points.filter((p): p is string => typeof p === "string") : null,
      }),
    );
  return { course_id: typeof o.course_id === "string" && UUID.test(o.course_id) ? o.course_id : null, course: str(o.course), files };
}

/** The files chosen at first: the course's read exams not hidden from the
 *  profile, newest first, at most 6, each at its weight. This is what
 *  shaped a set before (the course's exams lead the style); a practice file
 *  is chosen by hand. */
export function defaultPicks(files: readonly CourseFile[]): SourcePick[] {
  return files
    .filter((f) => f.kind === "exam" && !f.hidden && isRead(f))
    .slice(0, SOURCES_MAX)
    .map((f) => ({ exam: f.id, weight: fileWeight(f) }));
}

/** The server's check of a set's files against the course's list: each one
 *  listed (400 "bad sources") and read (409 "source not ready"). */
export function checkPicks(files: readonly Pick<CourseFile, "id" | "status">[], picks: readonly SourcePick[]): null | "bad sources" | "source not ready" {
  const byId = new Map(files.map((f) => [f.id, f]));
  for (const p of picks) {
    const f = byId.get(p.exam);
    if (!f) return "bad sources";
    if (!isRead(f)) return "source not ready";
  }
  return null;
}

/** The most a file's topics weigh in the plan: a topic every chosen file asks about gets three times its share. */
export const BOOST_MAX = 3;

/** Per point of the lecture, how much more the set asks about it:
 *  1 + 2·e/max(E, 3), where e is the weight of the chosen files that mention
 *  it and E the weight of all the chosen files. One exam at גבוה that asks
 *  about a topic: ×3; a practice file at רגיל alone: ×1.67; a file at נמוך:
 *  ×1.33. Two exams, one asking: ×2. Never below 1 or above 3; a point no
 *  chosen file mentions is left out (×1). planRequest takes it as `boost`. */
export function boostOf(files: readonly Pick<CourseFile, "id" | "points">[], picks: readonly SourcePick[]): Map<string, number> {
  const byId = new Map(files.map((f) => [f.id, f]));
  const hits = new Map<string, number>();
  let all = 0;
  for (const p of picks) {
    const f = byId.get(p.exam);
    if (!f) continue;
    const w = WEIGHT_VALUE[p.weight];
    all += w;
    for (const id of new Set(f.points ?? [])) hits.set(id, (hits.get(id) ?? 0) + w);
  }
  const out = new Map<string, number>();
  const room = Math.max(all, 3);
  for (const [id, e] of hits) out.set(id, Math.min(BOOST_MAX, 1 + (2 * e) / room));
  return out;
}

/** "לפי מה לכתוב"'s state in "סט חדש": the lecture's course files and the ones chosen. */
export type Src = { lectureId: string; courseId: string | null; files: CourseFile[]; picks: SourcePick[] };

/** The list after a read: the member's picks kept (those still read), the
 *  first read's defaults, and the uploaded file once it is read. */
export function mergeSources(prev: Src | null, got: LectureSources, lectureId: string, use: { exam: string; weight: Weight } | null): Src {
  let picks = prev && prev.lectureId === lectureId ? prev.picks.filter((p) => got.files.some((f) => f.id === p.exam && isRead(f))) : defaultPicks(got.files);
  const f = use ? got.files.find((x) => x.id === use.exam) : undefined;
  if (use && f && isRead(f) && !picks.some((p) => p.exam === f.id)) picks = [{ exam: f.id, weight: use.weight }, ...picks].slice(0, SOURCES_MAX);
  return { lectureId, courseId: got.course_id, files: got.files, picks };
}

/** The uploaded file's hand-off is done once the file is read, or gone from the list (deleted, or its reading failed). */
export function handoffDone(got: Pick<LectureSources, "files">, use: { exam: string } | null): boolean {
  if (!use) return false;
  const f = got.files.find((x) => x.id === use.exam);
  return !f || isRead(f);
}

/** A weighted median (the writer's stem length): the smallest value at which
 *  the weights reach half; 0 without any. */
export function weightedMedian(values: ReadonlyArray<{ v: number; w: number }>): number {
  const list = values.filter((x) => x.w > 0).sort((a, b) => a.v - b.v);
  const total = list.reduce((s, x) => s + x.w, 0);
  if (!total) return 0;
  let at = 0;
  for (const x of list) {
    at += x.w;
    if (at * 2 >= total - 1e-9) return x.v;
  }
  return list[list.length - 1].v;
}
