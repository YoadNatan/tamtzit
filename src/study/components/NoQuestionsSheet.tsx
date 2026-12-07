import { useEffect, useState } from "react";
import type { Ctx } from "../features/types";
import { flags } from "../lib/flags";
import { armOneTap } from "../lib/make";
import { courseCoverage, DAILY_SETS, onePlan, SHEET_PLAN_MS, sheetRow, sheetStop, type CoverageRow, type OnePlan } from "../lib/practiceFirst";
import { dailyLine, PF } from "../lib/practiceFirstCopy";
import { isolateLatin } from "../lib/rich";
import { Price } from "./MakeParts";
import { Loading, RouteLink, Sheet } from "./Shell";
import "../styles/practiceFirst.css";

/* ── ״הרצאות בלי שאלות״ (slice 1, F2 and F3; package PF) ──
 * The course's ready lectures that have no bank questions yet, each with
 * ״ליצור 5 שאלות · כ-$…״ (OD8: a set per lecture, never a course set), under
 * the budget's why. Each row's price is its own lecture's free plan, priced
 * as the create screen prices it (onePlan, as on the card after reading), so
 * the one tap goes straight through; the plans are asked up to 10 s each,
 * the first row's first, then the others a few at a time. While question
 * making is paused, off or the day's sets are used (the first row's plan
 * says), the sheet says so once and the rows have nothing to tap. A row
 * without its one tap (a plan that does not answer, a block, above $1) has
 * ״סט חדש ‹״ to the create screen, which asks for its own price. The list
 * failing: its line and ״לנסות שוב״. */

/** Plans asked at once after the first row's. */
const AT_ONCE = 3;

export default function NoQuestionsSheet({ ctx, courseId, onClose }: { ctx: Ctx; courseId: string; onClose: () => void }) {
  const [rows, setRows] = useState<CoverageRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [plans, setPlans] = useState<Record<string, OnePlan>>({});
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let alive = true;
    setRows(null);
    setFailed(false);
    setPlans({});
    const ask = async (r: CoverageRow) => {
      const p = await onePlan(ctx.group.id, r.id, ctx.userId, flags.qtypes, SHEET_PLAN_MS);
      if (alive) setPlans((m) => ({ ...m, [r.id]: p }));
      return p;
    };
    courseCoverage(courseId)
      .then(async (c) => {
        const none = c.lectures.filter((r) => r.questions === 0);
        if (!alive) return;
        setRows(none);
        if (!none.length) return;
        // The first row's plan says what holds for the whole sheet (paused, off, the day's sets, a plan that does not answer).
        const head = await ask(none[0]);
        if (!alive || !head.known || sheetStop(head)) return;
        const rest = none.slice(1);
        const next = async (): Promise<void> => {
          const r = rest.shift();
          if (!r || !alive) return;
          await ask(r);
          return next();
        };
        await Promise.all(Array.from({ length: AT_ONCE }, next));
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [courseId, ctx.group.id, ctx.userId, tries]);

  const head = rows?.length ? plans[rows[0].id] : undefined;
  const stop = sheetStop(head);
  const stopLine = stop === "paused" ? PF.paused : stop === "off" ? PF.off : stop === "daily" ? dailyLine(DAILY_SETS) : "";
  return (
    <Sheet label={PF.sheetTitle} className="pf-sheet" onClose={onClose} head={<h2 id="pf-sheet-h">{PF.sheetTitle}</h2>}>
      {(sheet) => (
        <div className="pf-sheet-body">
          <p className="a-small pf-sheet-why">{PF.sheetWhy}</p>
          {stopLine ? (
            <p className="a-small pf-sheet-paused" role="status">
              {stopLine}
            </p>
          ) : null}
          {failed ? (
            <div className="pf-sheet-failed">
              <p className="a-error" role="alert">
                {PF.sheetFailed}
              </p>
              <button type="button" className="a-btn pf-sheet-retry" onClick={() => setTries((n) => n + 1)}>
                {PF.retry}
              </button>
            </div>
          ) : !rows ? (
            <Loading />
          ) : (
            <ul className="a-list pf-rows">
              {rows.map((r) => {
                const own = plans[r.id];
                const way = sheetRow(head, own);
                return (
                  <li key={r.id} className="a-li pf-row">
                    <b className="pf-row-title" dir="rtl">
                      {isolateLatin(r.title, `pfr${r.id}`)}
                    </b>
                    {way === "go" && own ? (
                      <button
                        type="button"
                        className="a-btn small pf-row-go"
                        data-usd={own.usd}
                        onClick={() =>
                          sheet.closeThen(() => {
                            armOneTap(r.id, own.usd);
                            ctx.go({ v: "practice", l: r.id, x: "new" });
                          })
                        }
                      >
                        {PF.one} · <Price dollars={own.usd} />
                      </button>
                    ) : way === "link" ? (
                      <RouteLink to={{ v: "practice", l: r.id, x: "new" }} go={(to) => sheet.closeThen(() => ctx.go(to))} className="a-link pf-row-new">
                        {PF.newSet}
                      </RouteLink>
                    ) : way === "wait" ? (
                      <span className="pf-row-wait" aria-busy="true" />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" className="a-btn wide pf-sheet-close" onClick={sheet.close}>
            {PF.close}
          </button>
        </div>
      )}
    </Sheet>
  );
}
