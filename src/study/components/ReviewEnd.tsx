import { useEffect, useRef, useState } from "react";
import { studyDay } from "../../../shared/study/day";
import { reviewEndLine, type ReviewRow } from "../../../shared/study/review";
import type { Ctx } from "../features/types";
import { failText } from "../lib/failText";
import { myReview, reviewPref } from "../lib/reviewRows";

/* ── A review step's end (slice 2, spec F5; docs/study/review.md; package RV) ──
 *
 * Under the session's score: when the lecture comes back (the lecture's row
 * read again now, compared with the row the session started from), and
 * ״לא לחזור על ההרצאה הזו״, which stops it (study_review_pref): its line
 * then says so in place of the one about coming back, and takes the focus
 * (the link is gone); the toast's ״ביטול״ brings the lecture, the line and
 * the link back; ״שלי״ ← ״אוטומציות״ is the lasting way back. Nothing shows
 * while the row is read, so no wrong line flashes. Lazy: only a review
 * session loads it. */

const ALL_DONE = "סיימת את כל החזרות על ההרצאה.";
const STOPPED = "ההרצאה לא תחזור ב״החזרה של היום״. אפשר להחזיר אותה ב״שלי״ ← ״אוטומציות״.";
const codeOf = (e: unknown) => (e instanceof Error ? e.message : String(e ?? ""));

export default function ReviewEnd({ ctx, lecture, before }: { ctx: Ctx; lecture: string; before: ReviewRow | null }) {
  /** The lecture's row after the session: undefined while it is read, null when it has none. */
  const [after, setAfter] = useState<ReviewRow | null | undefined>(undefined);
  const [stopped, setStopped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  const lineRef = useRef<HTMLParagraphElement>(null);
  const linkRef = useRef<HTMLButtonElement>(null);
  /** Where the focus goes once `stopped` changes: the stopped line, or the link again after ״ביטול״. */
  const focusNext = useRef<"line" | "link" | null>(null);
  useEffect(() => {
    alive.current = true;
    myReview(ctx.group.id, ctx.userId)
      .then((rows) => alive.current && setAfter(rows.find((r) => r.lecture_id === lecture) ?? null))
      .catch(() => alive.current && setAfter(null));
    return () => {
      alive.current = false;
    };
  }, [ctx.group.id, ctx.userId, lecture]);
  useEffect(() => {
    const to = focusNext.current;
    focusNext.current = null;
    if (to === "line") lineRef.current?.focus();
    // After ״ביטול״ the toast is gone with its button: back to the link, unless the focus went on elsewhere.
    else if (to === "link" && (!document.activeElement || document.activeElement === document.body)) linkRef.current?.focus();
  }, [stopped]);

  if (!after) return null;
  // A step not sat today (every question passed over) is still due: no line about tomorrow.
  const line = after.state === "due" ? null : reviewEndLine(after, before, studyDay(Date.now()));

  const stop = async () => {
    setBusy(true);
    setError("");
    try {
      await reviewPref(ctx.group.id, { lecture, skip: true });
      if (alive.current) {
        focusNext.current = "line";
        setStopped(true);
      }
      ctx.say(STOPPED, {
        label: "ביטול",
        run: () =>
          void reviewPref(ctx.group.id, { lecture, skip: false }).then(
            () => {
              if (!alive.current) return;
              focusNext.current = "link";
              setStopped(false);
            },
            (e) => ctx.say(failText(codeOf(e), "practice")),
          ),
      });
    } catch (e) {
      if (alive.current) setError(failText(codeOf(e), "practice"));
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  return (
    <div className="a-stack rv-end">
      {stopped ? (
        <p className="a-para rv-end-stopped" tabIndex={-1} ref={lineRef}>
          {STOPPED}
        </p>
      ) : line ? (
        <p className="a-para rv-end-line">{line}</p>
      ) : null}
      {line === ALL_DONE || stopped ? null : (
        <p>
          <button type="button" className="a-link rv-stop" ref={linkRef} disabled={busy} onClick={() => void stop()}>
            לא לחזור על ההרצאה הזו
          </button>
        </p>
      )}
      {error ? (
        <p className="a-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
