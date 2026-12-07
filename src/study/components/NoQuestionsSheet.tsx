import { useEffect, useState } from "react";
import type { Ctx } from "../features/types";
import { flags } from "../lib/flags";
import { armOneTap } from "../lib/make";
import { courseCoverage, DAILY_SETS, isPausedBlock, onePlan, sheetRowUsd, type CoverageRow, type OnePlan } from "../lib/practiceFirst";
import { dailyLine, PF } from "../lib/practiceFirstCopy";
import { isolateLatin } from "../lib/rich";
import { Price } from "./MakeParts";
import { Loading, Sheet } from "./Shell";
import "../styles/practiceFirst.css";

/* ── ״הרצאות בלי שאלות״ (slice 1, F2 and F3; package PF) ──
 * The course's ready lectures that have no bank questions yet, each with
 * ״ליצור 5 שאלות · כ-$…״ (OD8: a set per lecture, never a course set), under
 * the budget's why. The prices are estimates from one free plan (the first
 * row's): its price of a question, the member's types and, for a lecture
 * whose points are not read yet, their reading; the create screen asks
 * the plan again before it creates (the one tap, make.ts). While question
 * making is paused, off or the day's sets are used, the sheet says so once
 * and the rows have no buttons; a plan that does not answer leaves the
 * rows without buttons. */

export default function NoQuestionsSheet({ ctx, courseId, onClose }: { ctx: Ctx; courseId: string; onClose: () => void }) {
  const [rows, setRows] = useState<CoverageRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [plan, setPlan] = useState<OnePlan | null>(null);
  useEffect(() => {
    let alive = true;
    courseCoverage(courseId)
      .then(async (c) => {
        const none = c.lectures.filter((r) => r.questions === 0);
        if (!alive) return;
        setRows(none);
        const p = none.length ? await onePlan(ctx.group.id, none[0].id, ctx.userId, flags.qtypes) : null;
        if (alive) setPlan(p);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [courseId, ctx.group.id, ctx.userId]);

  const stop = plan?.block ?? null;
  const pausedLine = isPausedBlock(stop) ? PF.paused : stop === "off" ? PF.off : stop === "daily" ? dailyLine(DAILY_SETS) : "";
  const buttons = !!plan?.known && !pausedLine;
  return (
    <Sheet label={PF.sheetTitle} className="pf-sheet" onClose={onClose} head={<h2 id="pf-sheet-h">{PF.sheetTitle}</h2>}>
      {(sheet) => (
        <div className="pf-sheet-body">
          <p className="a-small pf-sheet-why">{PF.sheetWhy}</p>
          {pausedLine ? (
            <p className="a-small pf-sheet-paused" role="status">
              {pausedLine}
            </p>
          ) : null}
          {failed ? (
            <p className="a-error" role="alert">
              {PF.sheetFailed}
            </p>
          ) : !rows ? (
            <Loading />
          ) : (
            <ul className="a-list pf-rows">
              {rows.map((r) => {
                const usd = plan ? sheetRowUsd(r, plan.perQuestionUsd, plan.styles) : 0;
                return (
                  <li key={r.id} className="a-li pf-row">
                    <b className="pf-row-title" dir="rtl">
                      {isolateLatin(r.title, `pfr${r.id}`)}
                    </b>
                    {buttons ? (
                      <button
                        type="button"
                        className="a-btn small pf-row-go"
                        data-usd={usd}
                        onClick={() =>
                          sheet.closeThen(() => {
                            armOneTap(r.id, usd);
                            ctx.go({ v: "practice", l: r.id, x: "new" });
                          })
                        }
                      >
                        {PF.one} · <Price dollars={usd} />
                      </button>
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
