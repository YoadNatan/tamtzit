import { studyDay } from "../../../shared/study/day";
import { reviewItems, reviewQuestions, reviewSoonLine, type ReviewRow } from "../../../shared/study/review";
import { asMinutes, MINUTES_KEY, type Minutes, type QueueItem } from "../../../shared/study/today";
import { sb } from "./api";
import { loadHidden } from "./practiceSession";

/* ── Review over time: the reads (slice 2, docs/study/review.md; package RV) ──
 *
 * Section D 2's two functions as the screens use them: study_my_review (the
 * member's review rows: ״החזרה של היום״'s review rows, the session's
 * questions, its end line, the after-reading line) and study_review_pref
 * (her review switch and the lectures she stopped: ״אוטומציות״ and the
 * session's ״לא לחזור על ההרצאה הזו״). Loaded lazily everywhere (the bundle
 * check keeps package RV's modules out of the study entry chunk but its
 * slot). Errors are the database's codes ('not signed in', 'group not found',
 * 'lecture not found'), which failText words. */

function client() {
  if (!sb) throw new Error("not-configured");
  return sb;
}
function fail(error: { message?: string }): never {
  throw error instanceof Error ? error : new Error(error.message || "unknown");
}
const num = (x: unknown): number => (typeof x === "number" ? x : Number(x ?? 0) || 0);
const str = (x: unknown): string => (typeof x === "string" ? x : x === null || x === undefined ? "" : String(x));
/** A date as PostgREST sends it ("2026-12-07"), or the first 10 characters of a time. */
const date = (x: unknown): string => str(x).slice(0, 10);
const STATES = ["due", "later", "done"] as const;

function toRow(x: unknown): ReviewRow | null {
  const r = x && typeof x === "object" ? (x as Record<string, unknown>) : null;
  if (!r || typeof r.lecture_id !== "string") return null;
  const ids = Array.isArray(r.question_ids) ? r.question_ids.filter((q): q is string => typeof q === "string") : [];
  const cases = Array.isArray(r.cases) ? r.cases.map((c) => c === true) : [];
  return {
    lecture_id: r.lecture_id,
    title: str(r.title),
    step: num(r.step),
    due_day: date(r.due_day),
    state: (STATES as readonly string[]).includes(str(r.state)) ? (r.state as ReviewRow["state"]) : "later",
    key_total: num(r.key_total),
    key_left: num(r.key_left),
    asked: num(r.asked),
    question_ids: ids,
    cases: ids.map((_, i) => cases[i] === true),
    read_day: date(r.read_day),
    sat_today: r.sat_today === true,
    gone: r.gone === true,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** study_my_review's rows as sent, gone ones too, oldest due first. The
 *  questions hidden on this device (״להסתיר ממני״) go with the read: the
 *  database never asks them and never waits for them, while answers already
 *  given to them still count (ids only: anything else would fail the read;
 *  none hidden, the key is not sent). */
async function readRows(groupId: string, userId: string): Promise<ReviewRow[]> {
  const hidden = [...loadHidden(userId)].filter((id) => UUID.test(id));
  const { data, error } = await client().rpc("study_my_review", { p_group: groupId, ...(hidden.length ? { p_hidden: hidden } : {}) });
  if (error) fail(error);
  return (Array.isArray(data) ? data : []).map(toRow).filter((r): r is ReviewRow => r !== null);
}

/** The member's review rows in the group, oldest due first (study_my_review),
 *  without the gone ones (a lecture stopped or in the plan, sat today: only
 *  ״החזרה של היום״ counts those, through reviewToday). */
export async function myReview(groupId: string, userId: string): Promise<ReviewRow[]> {
  return (await readRows(groupId, userId)).filter((r) => !r.gone);
}

/** The after-reading card's ״ענית היום…״ line's end: when this lecture comes back (reviewSoonLine), or null. */
export async function reviewSoon(groupId: string, userId: string, lectureId: string): Promise<string | null> {
  const row = (await myReview(groupId, userId)).find((r) => r.lecture_id === lectureId);
  return reviewSoonLine(row, studyDay(Date.now()));
}

/** ״החזרה של היום״'s review rows (TODAY_SLOTS.review): the steps due by today's
 *  study day, and those sat today, gone ones too (they count toward the
 *  day's rows). */
export async function reviewToday(groupId: string, userId: string): Promise<QueueItem[]> {
  return reviewItems(await readRows(groupId, userId), studyDay(Date.now()));
}

/** The minutes chosen on ״היום״ on this device (lib/today.ts's, read here
 *  without loading Today's module into the session). */
export function reviewMinutes(): Minutes {
  try {
    return asMinutes(localStorage.getItem(MINUTES_KEY));
  } catch {
    return asMinutes(null);
  }
}

/** A review session's questions: the row's, as many as today's minutes ask, none hidden on this device. */
export const reviewSessionIds = (row: ReviewRow, hidden?: ReadonlySet<string>): string[] => reviewQuestions(row, reviewMinutes(), hidden);

export type ReviewPref = { review: boolean; skip: Array<{ id: string; title: string }> };

/** The member's review switch and stopped lectures (study_review_pref). With
 *  nothing given it only reads; `on` sets the switch; `lecture` with `skip`
 *  stops it (true) or brings it back (false). Only the given keys are sent. */
export async function reviewPref(groupId: string, o: { on?: boolean; lecture?: string; skip?: boolean } = {}): Promise<ReviewPref> {
  const { data, error } = await client().rpc("study_review_pref", {
    p_group: groupId,
    ...(o.on === undefined ? {} : { p_on: o.on }),
    ...(o.lecture === undefined ? {} : { p_lecture: o.lecture }),
    ...(o.skip === undefined ? {} : { p_skip: o.skip }),
  });
  if (error) fail(error);
  const d = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const skip = (Array.isArray(d.skip) ? d.skip : [])
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : null))
    .filter((x): x is Record<string, unknown> => x !== null && typeof x.id === "string")
    .map((x) => ({ id: str(x.id), title: str(x.title) }));
  return { review: d.review !== false, skip };
}
