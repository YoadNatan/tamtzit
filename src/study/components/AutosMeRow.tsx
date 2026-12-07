import type { Ctx } from "../features/types";
import { RouteLink } from "./Shell";

/* ── ״אוטומציות״ on ״שלי״ (slice 2, spec F7; package RV) ──
 * The one way to ?v=autos: a row of its own right after the notifications
 * row, drawn as ״שלי״'s other rows with a line under the name. Me is lazy,
 * so this is never in the study entry; Me shows it with flags.review. */

export default function AutosMeRow({ ctx }: { ctx: Ctx }) {
  return (
    <div className="a-list links-card rv-me">
      <RouteLink to={{ v: "autos" }} go={ctx.go} className="a-li row-link rv-me-row">
        <div>
          <b>אוטומציות</b>
          <span className="m">מה קורה בלי לחיצה, ומה כבוי</span>
        </div>
      </RouteLink>
    </div>
  );
}
