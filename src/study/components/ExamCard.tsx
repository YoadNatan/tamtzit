import { lazy, Suspense, useState } from "react";
import type { Ctx } from "../features/types";
import { flags } from "../lib/flags";
import { examAction, type ExamStep } from "../lib/practiceFirst";
import { bankLine, examTitle, free, noneGo, otherExam, PF } from "../lib/practiceFirstCopy";
import { requestStart } from "../lib/practiceSession";
import { isolateLatin } from "../lib/rich";
import { RouteLink } from "./Shell";
import TipLine from "./TipLine";
import "../styles/practiceFirst.css";

const NoQuestionsSheet = lazy(() => import("./NoQuestionsSheet"));

/* ── ״היום״'s exam card (slice 1, F2; package PF) ──
 * 21 days to 1 before a course's exam (section D picks the nearer of two
 * and names the other), in place of the practice card: the title with the
 * days left, how many of the course's lectures have bank questions, T5's
 * nudge the first time, and one action (lib/practiceFirst.ts's
 * examAction): the simulation within a week, the lectures without
 * questions (their sheet) from 4 days out, else a free round over the
 * course. ״לקורס ‹״ and the other exam go to the course pages. */

export default function ExamCard({ ctx, exam, fresh, primary }: { ctx: Ctx; exam: ExamStep; fresh: string | null; primary: boolean }) {
  const [sheet, setSheet] = useState(false);
  const act = examAction(exam, flags);
  const btn = (extra: string) => `a-btn${primary ? " primary" : ""} ${extra}`;
  const n = Math.min(10, exam.questions);
  const action =
    act === "sim" ? (
      <RouteLink to={{ v: "mock", c: exam.course_id }} go={ctx.go} className={btn("pf-sim")}>
        {PF.sim}
      </RouteLink>
    ) : act === "none" ? (
      <button type="button" className={btn("pf-none")} aria-haspopup="dialog" onClick={() => setSheet(true)}>
        {noneGo(exam.without)}
      </button>
    ) : n > 0 ? (
      <button
        type="button"
        className={btn("pf-go")}
        onClick={() => {
          const r = { v: "practice" as const, s: `c.${exam.course}`, n: "10" as const };
          requestStart(ctx.userId, r, false);
          ctx.go(r);
        }}
      >
        {free(n)}
      </button>
    ) : null;
  return (
    <section className="a-card flat pf-exam" aria-labelledby="pf-exam-h">
      <h2 id="pf-exam-h" className="a-h2" dir="rtl">
        {isolateLatin(examTitle(exam.course, exam.days), "pfe")}
      </h2>
      <p className="a-small pf-exam-line">{bankLine(exam.with_questions, exam.lectures)}</p>
      <TipLine ctx={ctx} place="exam" facts={{ exam: { first: true } }} />
      {action ? <div className="a-row pf-actions">{action}</div> : null}
      <div className="a-row pf-links">
        <RouteLink to={{ v: "course", c: exam.course_id }} go={ctx.go} className="a-link pf-course">
          {PF.toCourse}
        </RouteLink>
        {exam.other ? (
          <RouteLink to={{ v: "course", c: exam.other.course_id }} go={ctx.go} className="a-link pf-other">
            {/* One flex item: .a-link is inline-flex, and the line's runs as separate items lose their spaces. */}
            <span>{isolateLatin(otherExam(exam.other.course, exam.other.days), "pfo")}</span>
          </RouteLink>
        ) : null}
        {fresh ? (
          <RouteLink to={{ v: "sets" }} go={ctx.go} className="a-link t-sets-new">
            {fresh} ‹
          </RouteLink>
        ) : null}
      </div>
      {sheet ? (
        <Suspense fallback={null}>
          <NoQuestionsSheet ctx={ctx} courseId={exam.course_id} onClose={() => setSheet(false)} />
        </Suspense>
      ) : null}
    </section>
  );
}
