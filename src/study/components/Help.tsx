import { useEffect, useState, type ReactNode } from "react";
import { groupSpent, health } from "../lib/api";
import { flags } from "../lib/flags";
import { matches } from "../lib/guide";
import { helpRows, providersLine } from "../lib/helpCopy";
import { isolateLatin } from "../lib/rich";
import { useCodesOn } from "../features/account";
import { usePasskeys } from "../features/passkey";
import { writingHelp } from "../features/writing";
import type { Ctx } from "../features/types";
import { Head } from "./Shell";

/** "$12.40", and a cap of "$33" without cents. */
const dollars = (n: number) => "$" + (Number.isInteger(n) ? String(n) : n.toFixed(2));

/** Help's footer for members: "השימוש של הקבוצה החודש: $12.40 מתוך $33";
 *  with VITE_STUDY_MODELS, the line on the companies the material is sent to
 *  (OD21, informational), from section Y's study_models (none without Y). */
export function HelpSpend({ ctx }: { ctx: Ctx }) {
  const [line, setLine] = useState("");
  const [sent, setSent] = useState("");
  useEffect(() => {
    if (!flags.models) return;
    let alive = true;
    void import("../lib/models")
      .then(async (m) => {
        const st = await m.readState(ctx.group.id);
        const inUse = m.routedProviders(st);
        const approved = Object.entries(st.providers)
          .filter(([, p]) => p.allowed)
          .map(([k]) => k);
        if (alive) setSent(providersLine({ inUse, approved }));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ctx.group.id]);
  useEffect(() => {
    let alive = true;
    Promise.all([groupSpent(ctx.group.id), health()])
      .then(([spent, h]) => {
        if (!alive) return;
        const cap = h?.budgetUsd;
        setLine("השימוש של הקבוצה החודש: " + "$" + spent.toFixed(2) + (cap ? " מתוך " + dollars(cap) : ""));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ctx.group.id]);
  return line || sent ? (
    <>
      {line}
      {line && sent ? <br /> : null}
      {sent}
    </>
  ) : null;
}

/* ── Help (spec §6.2: F renders) ──
 * The help screen (?v=help). The rows are lib/helpCopy.ts's, each shown with
 * its flag; what W has shipped comes from W's slot. */

const t = (s: string, k: string) => isolateLatin(s, k);

type HelpProps = {
  /** The top bar's back arrow (help opens only inside the app, for members). */
  back: ReactNode;
  /** The spend line ("השימוש של הקבוצה החודש: …"). */
  footer?: ReactNode;
  /** The guide's "איך עושים…?" for members (VITE_STUDY_GUIDE): its search also
   *  filters the rows below, which then come under "כל ההסברים" (`rows`: how
   *  many of them the query found, so its status line can point at them). */
  howto?: (query: string, onQuery: (q: string) => void, rows: number) => ReactNode;
};

export default function Help({ back, footer, howto }: HelpProps) {
  const [query, setQuery] = useState("");
  const codes = useCodesOn();
  const pk = usePasskeys();
  const rows = helpRows(flags, { ...writingHelp(), codes, passkey: pk?.save ? pk.label : "" });
  const shown = howto && query.trim() ? rows.filter((r) => matches(query, `${r.title} ${r.text}`)) : rows;
  return (
    <main className="help">
      <Head back={back} title="עזרה" />
      {howto ? howto(query, setQuery, shown.length) : null}
      {howto ? (
        <div className="a-sec">
          <h2>כל ההסברים</h2>
        </div>
      ) : null}
      <div className="a-list help-rows">
        {shown.map((r, i) => (
          <details key={r.title} open={false}>
            <summary>{r.title}</summary>
            <p className="a-para">{t(r.text, `h${i}`)}</p>
          </details>
        ))}
      </div>
      {footer ? <p className="a-small a-muted help-foot">{footer}</p> : null}
    </main>
  );
}
