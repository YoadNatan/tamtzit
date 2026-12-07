import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import type { Ctx } from "../features/types";
import { flags } from "../lib/flags";
import { armOneTap } from "../lib/make";
import { afterState, DAILY_SETS, onePlan, oneTapShown, type AgainStep, type OnePlan, type PracticeStep, type TodayState } from "../lib/practiceFirst";
import { againGo, againLine, dailyLine, free, mixedLine, PF, readLine } from "../lib/practiceFirstCopy";
import { requestStart } from "../lib/practiceSession";
import { isolateLatin } from "../lib/rich";
import { Price } from "./MakeParts";
import { RouteLink } from "./Shell";
import TipLine from "./TipLine";
import "../styles/practiceFirst.css";

const ExamCard = lazy(() => import("./ExamCard"));

/* ── ״היום״'s practice card (slice 1, F2; package PF) ──
 * In today's PracticeCard's place (flags.practiceFirst), one card by the
 * first state that applies (lib/practiceFirst.ts's todayState, decided by
 * TodayScreen): the exam card (ExamCard), the member's set to solve again,
 * a lecture read and not practised (the card after reading's action), a
 * free round over the lectures read in one course, else today's card
 * (`card`, with T4's tip when it is due). Its button is the screen's
 * primary only while the queue is empty (`primary`); ״סט חדש ‹״ and
 * ״סטים חדשים בקבוצה (n) ‹״ stay as links. */

export default function TodayPractice({
  ctx,
  step,
  state,
  again,
  fresh,
  primary,
  card,
}: {
  ctx: Ctx;
  step: PracticeStep | null;
  state: TodayState;
  /** The set to solve again, as the shelf still shows it (sets.ts's entriesOf). */
  again: AgainStep | null;
  /** ״סטים חדשים בקבוצה (n)״ while others' sets are unopened (TodayScreen's useTodaySets), or null. */
  fresh: string | null;
  primary: boolean;
  /** Today's PracticeCard, with the tip to put under its title. */
  card: (tip: ReactNode) => ReactNode;
}) {
  const read = state === "read" ? step?.read ?? null : null;
  const lectureId = read && read.unanswered < 5 ? read.lecture_id : null;
  const [plan, setPlan] = useState<OnePlan | null>(null);
  useEffect(() => {
    if (!lectureId) return;
    let alive = true;
    setPlan(null);
    void onePlan(ctx.group.id, lectureId, ctx.userId, flags.qtypes).then((p) => alive && setPlan(p));
    return () => {
      alive = false;
    };
  }, [ctx.group.id, ctx.userId, lectureId]);

  // T4: practised from one lecture only lately; its link, a round over the course (or the practice hub).
  const one = step?.tips.one_lecture ?? null;
  const tip = step ? (
    <TipLine
      ctx={ctx}
      place="today"
      facts={{ today: { oneLecture: !!one } }}
      onLink={() => {
        if (!one?.course) return ctx.go({ v: "practice" });
        const r = { v: "practice" as const, s: `c.${one.course}`, n: "10" as const };
        requestStart(ctx.userId, r, false);
        ctx.go(r);
      }}
    />
  ) : null;

  if (state === "exam" && step?.exam)
    return (
      <Suspense fallback={<div className="pf-today-wait" aria-busy="true" />}>
        <ExamCard ctx={ctx} exam={step.exam} fresh={fresh} primary={primary} />
      </Suspense>
    );
  if (!step || state === "card" || state === "exam") return <>{card(tip)}</>;

  const btn = (extra: string) => `a-btn${primary ? " primary" : ""} ${extra}`;
  const go = (r: { v: "practice"; s: string; l?: string; n?: "10" }, pick?: { sources: Array<"new"> }) => {
    requestStart(ctx.userId, r, false, pick);
    ctx.go(r);
  };

  let line = "";
  let note = "";
  let action: ReactNode = null;
  let bank = false;
  let newFor: string | undefined;
  if (state === "again" && again) {
    newFor = again.lecture_id;
    line = againLine(again.lecture_title || again.title, again.days);
    action = (
      <button type="button" className={btn("pf-again")} onClick={() => go({ v: "practice", s: `k.${again.set_id}` })}>
        {againGo(again.size)}
      </button>
    );
  } else if (state === "read" && read) {
    newFor = read.lecture_id;
    line = readLine(read.title, read.answered);
    const n = Math.min(10, read.unanswered);
    const freeBtn = (cls: string) => (
      <button type="button" className={cls} onClick={() => go({ v: "practice", l: read.lecture_id, s: `l.${read.lecture_id}`, n: "10" }, { sources: ["new"] })}>
        {free(n)}
      </button>
    );
    if (read.unanswered >= 5) action = freeBtn(btn("pf-free"));
    else if (!plan) action = <span className="pf-today-wait" aria-busy="true" />;
    else {
      // The card after reading's action (F1), without its own set or today's answers.
      const s = afterState({ mine: false, block: plan.block, answeredToday: 0, unanswered: read.unanswered, planKnown: plan.known });
      if (s === "paused" || s === "off" || s === "daily") {
        note = s === "paused" ? PF.paused : s === "off" ? PF.off : dailyLine(DAILY_SETS);
        action = n > 0 ? freeBtn(btn("pf-free")) : null;
      } else if (oneTapShown({ state: s, planKnown: plan.known, block: plan.block, usd: plan.usd })) {
        bank = true;
        action = (
          <>
            <button
              type="button"
              className={btn("pf-one")}
              data-usd={plan.usd}
              onClick={() => {
                armOneTap(read.lecture_id, plan.usd);
                ctx.go({ v: "practice", l: read.lecture_id, x: "new" });
              }}
            >
              {PF.one} · <Price dollars={plan.usd} />
            </button>
            {n > 0 ? freeBtn("a-link pf-free") : null}
          </>
        );
      } else action = n > 0 ? freeBtn(btn("pf-free")) : null;
    }
  } else if (state === "mixed" && step.mixed) {
    const course = step.mixed.course;
    line = mixedLine(course);
    action = (
      <button type="button" className={btn("pf-go")} onClick={() => go({ v: "practice", s: `c.${course}`, n: "10" })}>
        {free(Math.min(10, step.mixed.questions))}
      </button>
    );
  } else return <>{card(tip)}</>;

  return (
    <section className="a-card flat t-practice pf-today" data-state={state} aria-labelledby="pf-today-h">
      <h2 id="pf-today-h" className="a-h2">
        {PF.todayTitle}
      </h2>
      <p className="a-small pf-line" dir="rtl">
        {isolateLatin(line, "pfl")}
      </p>
      {note ? <p className="a-small pf-line pf-note">{note}</p> : null}
      {tip}
      {bank ? <p className="a-small a-muted pf-bank">{PF.bank}</p> : null}
      {action ? <div className="a-row pf-actions">{action}</div> : null}
      <div className="a-row pf-links">
        <RouteLink to={newFor ? { v: "practice", x: "new", l: newFor } : { v: "practice", x: "new" }} go={ctx.go} className="a-link pf-new">
          {PF.newSet}
        </RouteLink>
        {fresh ? (
          <RouteLink to={{ v: "sets" }} go={ctx.go} className="a-link t-sets-new">
            {fresh} ‹
          </RouteLink>
        ) : null}
      </div>
    </section>
  );
}
