import { readSources, type LectureSources, type Weight } from "../../../shared/study/sources";
import { sb } from "./api";

/* ── Files with weights in "סט חדש" (phase 1C, docs/study/weights.md) ──
 *
 * Section WT 1, VITE_STUDY_WEIGHTS: the lecture's course files
 * (study_lecture_sources), a file's weight for the whole group
 * (study_exam_weight_set), the files a set was written by
 * (study_qset_sources) and the member's own picked options on a ready set
 * (study_my_choices). Loaded only by lazy chunks ("סט חדש"'s list, the set
 * page and its question sheet, the upload). */

function client() {
  if (!sb) throw new Error("not-configured");
  return sb;
}
function fail(error: { message?: string }): never {
  throw error instanceof Error ? error : new Error(error.message || "unknown");
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isWeight = (v: unknown): v is Weight => v === "low" || v === "regular" || v === "high";

/** study_lecture_sources: the files of the lecture's course, newest first. */
export async function lectureSources(lectureId: string): Promise<LectureSources> {
  const { data, error } = await client().rpc("study_lecture_sources", { p_lecture: lectureId });
  if (error) fail(error);
  return readSources(data);
}

/** study_exam_weight_set: a file's weight, the same for everyone in the group
 *  (null puts it back to its kind's). Answers the weight now in force. */
export async function setFileWeight(examId: string, weight: Weight | null): Promise<Weight> {
  const { data, error } = await client().rpc("study_exam_weight_set", { p_exam: examId, p_weight: weight });
  if (error) fail(error);
  return isWeight(data) ? data : "regular";
}

/** A file a set was written by ("נכתב לפי"); kind "text": the example the group pasted. */
export type SetSource = { exam_id: string | null; kind: "exam" | "sheet" | "text"; title: string; weight: Weight; gone: boolean };

/** study_qset_sources: the files the set was written by, in the order chosen; [] before section WT's sets. */
export async function setSources(setId: string): Promise<SetSource[]> {
  const { data, error } = await client().rpc("study_qset_sources", { p_set: setId });
  if (error) fail(error);
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    exam_id: typeof r.exam_id === "string" && UUID.test(r.exam_id) ? r.exam_id : null,
    kind: r.kind === "sheet" ? "sheet" : r.kind === "text" ? "text" : "exam",
    title: typeof r.title === "string" ? r.title : "",
    weight: isWeight(r.weight) ? r.weight : "regular",
    gone: r.gone === true,
  }));
}

/** The member's latest answer to a question, as picked: the option (or the
 *  options), the number, or "לא יודעים" (none of them). */
export type MyChoice = { choice: number | null; choices: number[] | null; value: number | null; correct: boolean; dontKnow: boolean };

/** study_my_choices: the caller's latest answer to each of these questions (their own rows only), 400 ids a call. */
export async function myChoices(ids: readonly string[]): Promise<Map<string, MyChoice>> {
  const list = [...new Set(ids)].filter((x) => UUID.test(x));
  const out = new Map<string, MyChoice>();
  for (let i = 0; i < list.length; i += 400) {
    const { data, error } = await client().rpc("study_my_choices", { p_questions: list.slice(i, i + 400) });
    if (error) fail(error);
    for (const r of (data ?? []) as Array<Record<string, unknown>>) {
      if (typeof r.question_id !== "string") continue;
      out.set(r.question_id, {
        choice: typeof r.choice === "number" ? r.choice : null,
        choices: Array.isArray(r.choices) ? r.choices.filter((x): x is number => typeof x === "number") : null,
        value: r.value === null || r.value === undefined ? null : Number(r.value),
        correct: r.correct === true,
        dontKnow: r.dont_know === true,
      });
    }
  }
  return out;
}

/* ── "להעלות ולהשתמש": the file to choose once it is read, per lecture, in this tab ── */

const useKey = (lectureId: string) => `study-make-use:${lectureId}`;
export type UseFile = { exam: string; weight: Weight };

export function saveUse(lectureId: string, f: UseFile): void {
  try {
    sessionStorage.setItem(useKey(lectureId), JSON.stringify(f));
  } catch {
    /* the member checks it by hand */
  }
}
export function peekUse(lectureId: string): UseFile | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(useKey(lectureId)) ?? "null") as Partial<UseFile> | null;
    return v && typeof v.exam === "string" && UUID.test(v.exam) && isWeight(v.weight) ? { exam: v.exam, weight: v.weight } : null;
  } catch {
    return null;
  }
}
export function clearUse(lectureId: string): void {
  try {
    sessionStorage.removeItem(useKey(lectureId));
  } catch {
    /* nothing kept */
  }
}
