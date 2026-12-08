import { Fragment, useEffect, useState, type ReactNode } from "react";
import type { Ctx } from "../features/types";
import { flags } from "../lib/flags";
import { armOneTap, FREE_MIN } from "../lib/make";
import { afterState, DAILY_SETS, myPracticeStep, onePlan, oneTapShown, type OnePlan, type PracticeStep } from "../lib/practiceFirst";
import { cover, dailyLine, doneToday, free, PF } from "../lib/practiceFirstCopy";
import { requestStart } from "../lib/practiceSession";
import type { Making } from "../lib/sets";
import { lectureSets, makeOpen, SETS } from "../lib/setsCopy";
import { Price } from "./MakeParts";
import { RouteLink } from "./Shell";
import TipLine from "./TipLine";
import "../styles/practiceFirst.css";

/* ── ״אחרי הקריאה״: the card after reading (slice 1, F1; package PF) ──
 * Under the summary, in MakeEntry's place (flags.practiceFirst): one line
 * and one primary, by the first state that applies (lib/practiceFirst.ts's
 * afterState): the member's own set in the making, question making paused,
 * off or the day's sets used (the free round only), enough answered today
 * (quiet), enough unanswered in the bank (the free round), else 5 new
 * questions for the group in one tap. The bank's coverage under the
 * buttons, and D6's line while another member makes a set here. The price
 * is the create screen's own (onePreview); a plan that does not answer in
 * 3 s leaves the free ways only, and without the one tap (late, blocked,
 * above $1) the free round is the card's action, as on ״היום״. Section D's
 * read failing: MakeEntry's row (`fallback`), as before this card. With
 * flags.review (slice 2), ״ענית היום…״ also says when the lecture comes
 * back to ״החזרה של היום״ (its review row, read once, lazily). */

export default function AfterReading({
  ctx,
  lectureId,
  read,
  sets,
  making,
  fallback,
}: {
  ctx: Ctx;
  lectureId: string;
  /** The member marked the lecture read on this page (LectureView's iRead): the card's action is then the page's primary. */
  read: boolean;
  /** The sets on this lecture the shelf shows (with flags.sets). */
  sets: number;
  /** The lecture's sets in the making (study_lecture_making, with flags.sets); null: not read yet. */
  making: Making[] | null;
  fallback: ReactNode;
}) {
  const groupId = ctx.group.id;
  const [step, setStep] = useState<PracticeStep | null>(null);
  const [failed, setFailed] = useState(false);
  const [plan, setPlan] = useState<OnePlan | null>(null);

  useEffect(() => {
    let alive = true;
    setStep(null);
    setFailed(false);
    setPlan(null);
    myPracticeStep(groupId, lectureId)
      .then((s) => alive && setStep(s))
      .catch(() => alive && setFailed(true));
    void onePlan(groupId, lectureId, ctx.userId, flags.qtypes).then((p) => alive && setPlan(p));
    return () => {
      alive = false;
    };
  }, [groupId, lectureId, ctx.userId]);

  // Slice 2: once enough was answered today (the ״done״ line), when the lecture comes back.
  const [soon, setSoon] = useState<string | null>(null);
  const answeredEnough = flags.review && (step?.lecture?.answered_today ?? 0) >= FREE_MIN;
  useEffect(() => {
    setSoon(null);
    if (!answeredEnough) return;
    let alive = true;
    import("../lib/reviewRows")
      .then((m) => m.reviewSoon(groupId, ctx.userId, lectureId))
      .then((line) => alive && setSoon(line))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [groupId, lectureId, ctx.userId, answeredEnough]);

  const lecture = step?.lecture ?? null;
  if (failed || (step && !lecture)) return <>{fallback}</>;
  if (!step || !lecture || !plan || making === null) return <div className="pf-after-wait" aria-busy="true" />;

  const mine = flags.sets ? making.find((m) => m.is_mine) ?? null : null;
  const other = making.find((m) => !m.is_mine && m.author_name) ?? null;
  const state = afterState({ mine: !!mine, block: plan.block, answeredToday: lecture.answered_today, unanswered: lecture.unanswered, planKnown: plan.known });
  const n = Math.min(10, lecture.unanswered);
  const one = oneTapShown({ state, planKnown: plan.known, block: plan.block, usd: plan.usd });
  const tip = state === "free" || state === "make";
  // One primary on the page (design-system.md): until the member marks the
  // lecture read, ״לסמן שקראתי״ above is it, and the card's action waits.
  const lead = read ? "a-btn primary" : "a-btn";
  const readNow = read || !!lecture.read_at;

  const startFree = () => {
    const r = { v: "practice" as const, l: lectureId, s: `l.${lectureId}`, n: "10" as const };
    requestStart(ctx.userId, r, false, { sources: ["new"] });
    ctx.go(r);
  };
  const oneTap = () => {
    armOneTap(lectureId, plan.usd);
    ctx.go({ v: "practice", l: lectureId, x: "new" });
  };
  const freeBtn = (primary: boolean) => (
    <button type="button" className={primary ? `${lead} pf-free` : "a-link pf-free"} onClick={startFree}>
      {free(n)}
    </button>
  );
  const newLink = (
    <RouteLink to={{ v: "practice", l: lectureId, x: "new" }} go={ctx.go} className="a-link pf-new">
      {PF.newSet}
    </RouteLink>
  );

  let line: ReactNode = null;
  let primary: ReactNode = null;
  let links: ReactNode[] = [];
  switch (state) {
    case "making":
      line = mine ? makeOpen(mine.author_name || "", mine.made, mine.want) : null;
      primary = mine ? (
        <RouteLink to={{ v: "sets", k: mine.set_id }} go={ctx.go} className={`${lead} pf-making-go`}>
          {PF.making}
        </RouteLink>
      ) : null;
      break;
    case "paused":
    case "off":
    case "daily":
      line = state === "paused" ? PF.paused : state === "off" ? PF.off : dailyLine(DAILY_SETS);
      primary = n > 0 ? freeBtn(true) : null;
      break;
    case "done":
      line = soon ? `${doneToday(lecture.answered_today)} ${soon}` : doneToday(lecture.answered_today);
      links = [newLink];
      break;
    case "free":
      primary = freeBtn(true);
      links = [newLink];
      if (sets > 0)
        links.push(
          <RouteLink key="sets" to={{ v: "sets", l: lectureId }} go={ctx.go} className="a-link pf-sets">
            {lectureSets(sets)} ‹
          </RouteLink>,
        );
      break;
    case "make":
      // Without the one tap the free round (when there is one) is the action, and the bank's line goes with the tap.
      primary = one ? (
        <button type="button" className={`${lead} pf-one`} data-usd={plan.usd} onClick={oneTap}>
          {PF.one} · <Price dollars={plan.usd} />
        </button>
      ) : n > 0 ? (
        freeBtn(true)
      ) : null;
      links = one && n > 0 ? [freeBtn(false), newLink] : [newLink];
      break;
  }

  return (
    <section className="a-card flat pf-after" data-state={state} aria-labelledby="pf-after-h">
      <h3 id="pf-after-h" className="pf-kicker">
        {PF.kicker}
      </h3>
      {line ? (
        <p className={`a-small pf-line${state === "making" ? " pf-making" : ""}`} role={state === "making" ? "status" : undefined}>
          {line}
        </p>
      ) : null}
      {tip ? (
        // Marking the lecture read on this page asks again (a tip is picked once per mount): the
        // why line follows the mark, and the lecture just read counts among the unpractised (T6).
        <TipLine
          key={readNow ? "read" : "unread"}
          ctx={ctx}
          place="after"
          facts={{ after: { read: readNow, unpractised: step.tips.unpractised + (read && !lecture.read_at ? 1 : 0) } }}
        />
      ) : null}
      {state === "make" && one ? <p className="a-small a-muted pf-bank">{PF.bank}</p> : null}
      {primary ? <div className="a-row pf-actions">{primary}</div> : null}
      {links.length ? (
        <div className="a-row pf-links">
          {/* The row's gap parts the links, as on ״היום״'s cards: a ״·״ between them would read as part of ״לתרגל {n} שאלות · בחינם״. */}
          {links.map((l, i) => (
            <Fragment key={i}>{l}</Fragment>
          ))}
        </div>
      ) : null}
      {step.coverage ? <p className="a-small a-muted pf-cover">{cover(step.coverage.percent)}</p> : null}
      {other ? (
        <p className="a-small mk-after-open" role="status">
          {makeOpen(other.author_name || "", other.made, other.want)}{" "}
          <RouteLink to={{ v: "sets", k: other.set_id }} go={ctx.go} className="a-link mk-after-open-go">
            {SETS.make.openGo} ‹
          </RouteLink>
        </p>
      ) : null}
    </section>
  );
}
