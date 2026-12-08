import { useEffect, useMemo, useState, type ReactNode } from "react";
import { studyDay } from "../../../shared/study/day";
import { compose, mixLine, secondsOf, SIZES, skipOf, type Size, type SmartRow } from "../../../shared/study/smart";
import { minutesOf, type QueueItem } from "../../../shared/study/today";
import type { Ctx } from "../features/types";
import { requestStart } from "../lib/practiceSession";
import { readSize, savePlan, saveSize, smartPools } from "../lib/smart";
import { RouteLink } from "./Shell";
import "../styles/smart.css";

/* ── ״תרגול חכם״ on ״היום״ (package B, docs/study/smart.md; bundle owner SM) ──
 * In the practice card's place (TodayScreen decides: with practice first,
 * after its exam card, a set to solve again and a lecture read): the
 * session's mix in one line, the sizes 5 · 10 · 20 (per device), ״לתרגל ·
 * כ-{n} דק׳״ and the practice card's links. Its button is the screen's
 * primary only while the queue is empty. Today's questions are left out
 * (skipOf), so nothing is asked twice in a day. With no question to ask, or
 * a failed read, the card is the one it replaces (`fallback`). `onHas`
 * tells TodayScreen (null while it reads), whose start bar keeps the
 * primary when there is none. */

export default function SmartCard({
  ctx,
  items,
  queue,
  fresh,
  bank,
  fallback,
  onHas,
}: {
  ctx: Ctx;
  /** Today's queue, cut or not: its questions stay there. */
  items: readonly QueueItem[];
  /** The queue has rows: its ״להתחיל״ is the screen's one primary. */
  queue: boolean;
  /** ״סטים חדשים בקבוצה (n)״ while others' sets are unopened, or null. */
  fresh: string | null;
  /** Whether the card links to ״תרגול מהבנק״ (the start bar has it otherwise). */
  bank: boolean;
  fallback: ReactNode;
  onHas: (has: boolean | null) => void;
}) {
  const skip = useMemo(() => skipOf(items), [items]);
  const skipKey = [...skip].sort().join(",");
  const [rows, setRows] = useState<SmartRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState<Size>(() => readSize());
  useEffect(() => {
    let alive = true;
    setRows(null);
    setFailed(false);
    smartPools(ctx.group.id, ctx.userId, skip)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [ctx.group.id, ctx.userId, skipKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = studyDay(Date.now());
  const picks = useMemo(() => (rows ? compose(rows, size, { today, skip }) : []), [rows, size, today, skip]);
  const has = failed ? false : rows === null ? null : picks.length > 0;
  useEffect(() => onHas(has), [has, onHas]);

  if (has === null) return <div className="t-practice-wait" aria-busy="true" />;
  if (!has) return <>{fallback}</>;
  const choose = (n: Size) => {
    setSize(n);
    saveSize(n);
  };
  const start = () => {
    const r = { v: "practice" as const, s: `s.${ctx.group.id}`, n: String(size) as `${Size}` };
    savePlan(ctx.userId, r, picks);
    requestStart(ctx.userId, r, false);
    ctx.go(r);
  };
  return (
    <section className="a-card flat t-practice sm-card" aria-labelledby="sm-card-h">
      <h2 id="sm-card-h" className="a-h2">
        תרגול
      </h2>
      <p className="a-small sm-mix">{mixLine(picks)}</p>
      <span className="a-row t-minutes sm-sizes" role="group" aria-label="כמה שאלות">
        {SIZES.map((n) => (
          <button key={n} type="button" className={`a-chip${n === size ? " busy" : ""}`} aria-pressed={n === size} aria-label={`${n} שאלות`} onClick={() => choose(n)}>
            {n === size ? `${n} שאלות` : n}
          </button>
        ))}
      </span>
      <div className="a-row sm-actions">
        <button type="button" className={`a-btn${queue ? "" : " primary"} sm-go`} onClick={start}>
          לתרגל · כ-{minutesOf(secondsOf(picks))} דק׳
        </button>
      </div>
      <div className="a-row t-practice-go">
        <RouteLink to={{ v: "practice", x: "new" }} go={ctx.go} className="a-link t-make">
          סט חדש ‹
        </RouteLink>
        {bank ? (
          <RouteLink to={{ v: "practice" }} go={ctx.go} className="a-link t-free">
            תרגול מהבנק ‹
          </RouteLink>
        ) : null}
        {fresh ? (
          <RouteLink to={{ v: "sets" }} go={ctx.go} className="a-link t-sets-new">
            {fresh} ‹
          </RouteLink>
        ) : null}
      </div>
    </section>
  );
}
