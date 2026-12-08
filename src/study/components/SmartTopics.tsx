import { useEffect, useState } from "react";
import { READINESS_MIN, readinessMeter, type ReadinessRow } from "../../../shared/study/progress";
import { isWeak, topicsOrder, topicTile, TOPICS_NOTE } from "../../../shared/study/smart";
import type { Ctx } from "../features/types";
import type { Route } from "../lib/route";
import { requestStart } from "../lib/practiceSession";
import { barLabel, isolateLatin } from "../lib/rich";
import { RouteLink } from "./Shell";
import "../styles/smart.css";

/* ── ״הנושאים שלך״ (package B, docs/study/smart.md; bundle owner SM) ──
 * Readiness's list in ״ההתקדמות שלי״, merged with ״תרגול חכם״'s topics:
 * every part answered in 28 days, weakest first (the right share; a part
 * under 3 answers last), each with its range from 20 answers, its right
 * ones from 3, else how many answers; ״חלש״ on a weak one (under 70% right,
 * from 3 answers), and ״לתרגל ‹״, a session of the part's questions (due
 * again and wrong first, then never answered in reading order, then the
 * least recently answered: s=n.<lecture>.<part>). Under it, what weak
 * means and readiness's meter (the topic nearest to a range, decision 3).
 * The member's own. */

const SHOWN = 8;

export default function SmartTopics({
  ctx,
  rows,
  name,
  titles,
  onShown,
}: {
  ctx: Ctx;
  rows: readonly ReadinessRow[];
  /** A part's heading (Progress's: the part's title, else the lecture's). */
  name: (r: ReadinessRow) => string;
  titles: Record<string, string>;
  /** Called once the list is on screen (?v=progress&x=topics scrolls to it). */
  onShown?: () => void;
}) {
  const [all, setAll] = useState(false);
  useEffect(() => onShown?.(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const ordered = topicsOrder(rows);
  const meter = readinessMeter(rows);
  const shown = all ? ordered : ordered.slice(0, SHOWN);
  // ״לתרגל״ starts a fresh round on the part, as a lecture's ״להתחיל״ does.
  const go = (r: Route, o?: { replace?: boolean }) => {
    if (r.v === "practice") requestStart(ctx.userId, r, false);
    ctx.go(r, o);
  };
  return (
    <section className="a-stack pr-ready sm-topics" aria-labelledby="sm-topics-h">
      <div className="a-sec">
        <h2 id="sm-topics-h">הנושאים שלך</h2>
        <span className="a-small a-muted">רק לך · 28 ימים</span>
      </div>
      {ordered.length ? (
        <>
          <div className="a-bars">
            {shown.map((r) => {
              const topic = name(r);
              const t = topicTile(r);
              const weak = isWeak(r.answers, r.right_n);
              const said =
                t.bar.kind === "range"
                  ? `${topic}: ${t.text}`
                  : t.bar.kind === "share"
                    ? `${topic}: ${r.right_n} נכונות מתוך ${r.answers}`
                    : `${topic}: ${r.answers} מתוך ${READINESS_MIN} תשובות`;
              return (
                <div key={`${r.lecture_id}:${r.part_idx}`} className="r sm-topic" data-weak={weak ? "" : undefined} title={titles[r.lecture_id] ?? undefined}>
                  <span className="sm-topic-name">
                    <span>
                      <bdi>{barLabel(topic, `st${r.lecture_id}${r.part_idx}`)}</bdi>
                      {weak ? <span className="a-chip warn sm-weak">חלש</span> : null}
                    </span>
                    <RouteLink to={{ v: "practice", s: `n.${r.lecture_id}.${r.part_idx}`, n: "10" }} go={go} className="a-link sm-topic-go" label={`לתרגל: ${topic}`}>
                      לתרגל ‹
                    </RouteLink>
                  </span>
                  <span className="a-bar pr-range" role="img" aria-label={said}>
                    {t.bar.kind === "range" ? (
                      <i style={{ marginInlineStart: `${t.bar.lo}%`, width: `${Math.max(2, t.bar.hi - t.bar.lo)}%` }} />
                    ) : (
                      <i className={t.bar.kind === "count" ? "pr-count" : "sm-share"} style={{ width: `${Math.max(2, t.bar.pct)}%` }} />
                    )}
                  </span>
                  <b>
                    <bdi dir={t.bar.kind === "count" ? "rtl" : "ltr"}>{t.text}</bdi>
                  </b>
                </div>
              );
            })}
          </div>
          {ordered.length > SHOWN ? (
            <button type="button" className="a-link pr-more" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? "פחות נושאים" : `כל ${ordered.length} הנושאים`}
            </button>
          ) : null}
          <p className="a-small a-muted sm-topics-note">
            {TOPICS_NOTE}
            {meter ? (
              <>
                {" "}
                טווח מופיע אחרי {READINESS_MIN} תשובות בנושא. הכי קרוב: <bdi>{isolateLatin(meter.heading || "נושא", "stm")}</bdi>, עוד{" "}
                {meter.left === 1 ? "תשובה אחת" : `${meter.left} תשובות`}.
              </>
            ) : null}
          </p>
        </>
      ) : (
        <div className="a-card dashed empty pr-empty">
          <p>עוד אין תשובות ב-28 הימים האחרונים.</p>
          <p className="a-small a-muted">נושא מופיע כאן אחרי התשובה הראשונה בו.</p>
          <RouteLink to={{ v: "today" }} go={ctx.go} className="a-btn small">
            לתרגל
          </RouteLink>
        </div>
      )}
    </section>
  );
}
