import { lazy, Suspense, useEffect, useState } from "react";
import type { Ctx } from "../features/types";
import { courseCoverage } from "../lib/practiceFirst";
import { bankLine, noneLink } from "../lib/practiceFirstCopy";
import "../styles/practiceFirst.css";

const NoQuestionsSheet = lazy(() => import("./NoQuestionsSheet"));

/* ── The course page's coverage line (slice 1, F3; package PF) ──
 * Under the course's actions: how many of its ready lectures have bank
 * questions, and ״הרצאות בלי שאלות ‹״ (the exam card's sheet) while some
 * have none. No money here (״התקציב החודשי״ has it). Nothing for a course
 * without ready lectures, or offline. */

export default function CourseCoverage({ ctx, courseId }: { ctx: Ctx; courseId: string }) {
  const [counts, setCounts] = useState<{ a: number; b: number } | null>(null);
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    let alive = true;
    setCounts(null);
    courseCoverage(courseId)
      .then((c) => alive && setCounts({ a: c.lectures.filter((r) => r.questions > 0).length, b: c.lectures.length }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [courseId]);
  if (!counts || counts.b === 0) return null;
  return (
    <>
      <p className="a-small c-cover">
        {bankLine(counts.a, counts.b)}
        {counts.a < counts.b ? (
          <>
            {/* The sentence ends with its period; the link follows it, or wraps under it whole (no ״·״ left at a line's end). */}
            {" "}
            <button type="button" className="a-link c-cover-go" aria-haspopup="dialog" onClick={() => setSheet(true)}>
              {noneLink}
            </button>
          </>
        ) : null}
      </p>
      {sheet ? (
        <Suspense fallback={null}>
          <NoQuestionsSheet ctx={ctx} courseId={courseId} onClose={() => setSheet(false)} />
        </Suspense>
      ) : null}
    </>
  );
}
