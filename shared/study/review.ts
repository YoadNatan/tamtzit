/* ── Review over time: the rows, the questions, the lines (slice 2, spec F5;
 * docs/study/review.md) ──
 *
 * study_my_review gives one row per lecture the member read: its open step
 * (1 to 5, after 1, 3, 7, 14 and 30 days), the day it is due, and the key
 * questions to ask, those not answered right since the last review first.
 * This module turns the rows into ״החזרה של היום״'s items, picks a
 * session's questions for the chosen minutes, and words the session's end
 * and the after-reading line. Pure: the screens pass the study day
 * (shared/study/day.ts, 04:00 Israel); no React, no database. */

import { dayOfDate } from "./day.js";
import { reviewAsk, type QueueItem } from "./today.js";

/** The gaps between successive reviews, in study days (SQL's study_private.review_gap). */
export const REVIEW_GAPS = [1, 3, 7, 14, 30] as const;

/** A row of study_my_review (dates as PostgREST sends them, "2026-12-07"). */
export type ReviewRow = {
  lecture_id: string;
  title: string;
  /** The open step, 1 to 5 (5 with state "done": every review is done). */
  step: number;
  due_day: string;
  /** "due" today or before; "later" (not yet, or begun today: tomorrow); "done" after the fifth. */
  state: "due" | "later" | "done";
  key_total: number;
  /** Key questions still to answer right for the step. */
  key_left: number;
  /** Key questions answered since the step was due. */
  asked: number;
  /** Up to 8, in the order to ask them. */
  question_ids: string[];
  /** Whether each of question_ids is a case question (120 s). */
  cases: boolean[];
  /** The study day she read the lecture. */
  read_day: string;
  /** She worked on the lecture's review today (a step done today, or the open
   *  one answered today): ״החזרה של היום״ counts it toward the day's rows. */
  sat_today: boolean;
  /** The lecture is stopped or in the group's active plan, and the row comes
   *  only because it was sat today: ״החזרה של היום״ counts it toward the
   *  day's rows, and nothing else shows it. */
  gone: boolean;
};

/** "מחר", "בעוד יומיים", "בעוד {d} ימים" (practiceFirstCopy's rule; shared cannot import src). */
const inDays = (d: number): string => (d === 1 ? "מחר" : d === 2 ? "בעוד יומיים" : `בעוד ${d} ימים`);

/** The row's chip: when she read the lecture (as the shipped ״טעית לפני 3 ימים״). */
export function reviewChip(days: number): string {
  const d = Math.max(1, Math.round(days));
  return d === 1 ? "קראת אתמול" : d === 2 ? "קראת לפני יומיים" : `קראת לפני ${d} ימים`;
}

/** ״החזרה של היום״'s review items: the rows due by `today` (a study day), each
 *  a session on its lecture (scope u.<lecture>), and the rows sat today, as
 *  items marked `sat` that are never shown (a gone row only so). today.ts's
 *  cutQueue keeps the oldest due of them, as many as the day has left, and
 *  sizes each to the minutes. */
export function reviewItems(rows: readonly ReviewRow[], today: number): QueueItem[] {
  return rows
    .filter((r) => r.sat_today || (r.state === "due" && !r.gone))
    .map((r) =>
      r.sat_today
        ? { key: `review:${r.lecture_id}`, kind: "review" as const, seconds: 0, at: r.due_day, sat: true }
        : {
            key: `review:${r.lecture_id}`,
            kind: "review" as const,
            seconds: 0,
            at: r.due_day,
            example: r.title,
            chip: reviewChip(today - dayOfDate(r.read_day)),
            // ids: the row's key questions, which ״תרגול חכם״ leaves to the review (shared/study/smart.ts's skipOf).
            ref: { route: { v: "practice", s: `u.${r.lecture_id}` }, cases: r.cases, left: r.asked > 0 ? r.key_left : undefined, lecture: r.lecture_id, ids: r.question_ids },
          },
    );
}

/** The questions a review session asks at these minutes: 4 at 10, 8 at 20 or
 *  45, or only those left of a step already begun; those hidden on this
 *  device (״להסתיר ממני״) left out before the cut. */
export function reviewQuestions(row: Pick<ReviewRow, "question_ids" | "asked" | "key_left">, minutes: number, hidden?: ReadonlySet<string>): string[] {
  const ids = hidden ? row.question_ids.filter((id) => !hidden.has(id)) : row.question_ids;
  return ids.slice(0, reviewAsk(minutes, row.asked > 0 ? row.key_left : undefined));
}

/** The session's end line, from the lecture's row before and after it (null
 *  when it has no row after, or a gone one: the switch went off, a plan took
 *  it…). A later step than before is the next review; without the row
 *  before, a step due after tomorrow is (one begun and not done is due
 *  tomorrow). */
export function reviewEndLine(after: ReviewRow | null | undefined, before: ReviewRow | null | undefined, today: number): string | null {
  if (!after || after.gone) return null;
  if (after.state === "done") return "סיימת את כל החזרות על ההרצאה.";
  const gap = dayOfDate(after.due_day) - today;
  if (before ? after.step > before.step : gap > 1) return `החזרה הבאה על ההרצאה ${inDays(Math.max(1, gap))}.`;
  return "השאלות שנשארו יחזרו מחר ב״החזרה של היום״.";
}

/** The after-reading card's line: when the lecture comes back, or null (no
 *  row or a gone one, every review done, or due already). */
export function reviewSoonLine(row: ReviewRow | null | undefined, today: number): string | null {
  if (!row || row.gone || row.state === "done") return null;
  const d = dayOfDate(row.due_day) - today;
  if (d < 1) return null;
  return `${inDays(d)} ההרצאה תופיע שוב ב״החזרה של היום״.`;
}
