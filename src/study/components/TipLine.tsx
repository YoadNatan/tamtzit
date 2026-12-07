import type { TipFacts, TipPlace } from "../../../shared/study/tips";
import type { Ctx } from "../features/types";
import { PF } from "../lib/practiceFirstCopy";
import { useTip } from "../lib/tipsStore";
import "../styles/practiceFirst.css";

/* ── One practice tip or nudge (slice 1, package PF; shared/study/tips.ts) ──
 * The line, its link when it has one and the screen gives a way (T4's
 * ״לתרגל מכמה הרצאות ‹״), and ״הבנתי״, which hides it for good on this
 * device. Nothing when no tip is due here today; `facts` null: not yet known.
 * A nudge that is only its link (N2, slice 2) has no words before it. */

export default function TipLine({ ctx, place, facts, onLink }: { ctx: Pick<Ctx, "userId">; place: TipPlace; facts: TipFacts | null; onLink?: () => void }) {
  const tip = useTip(ctx.userId, place, facts);
  if (!tip.id) return null;
  return (
    <p className="a-small pf-tip" role="note" data-tip={tip.id}>
      {tip.text ? <span>{tip.text}</span> : null}
      {tip.link && onLink ? (
        <button type="button" className="a-link pf-tip-go" onClick={onLink}>
          {tip.link}
        </button>
      ) : null}
      <button type="button" className="a-link pf-tip-ok" onClick={tip.ok}>
        {PF.ok}
      </button>
    </p>
  );
}
