import { useEffect, useRef, useState } from "react";
import { AUTO_SECTIONS, AUTO_STATE, autoRows, type AutoRow } from "../../../shared/study/autos";
import type { ScreenProps } from "../features/types";
import { health } from "../lib/api";
import { failText } from "../lib/failText";
import { flags } from "../lib/flags";
import { reviewPref, type ReviewPref } from "../lib/reviewRows";
import { isolateLatin } from "../lib/rich";
import { readTips, setTipsOff } from "../lib/tipsStore";
import { BackLink, Head } from "./Shell";
import "../styles/review.css";

/* ── ״אוטומציות״ (slice 2, spec F7; docs/study/review.md; package RV) ──
 * Under ״שלי״, at ?v=autos (lazy, through RV's slot): everything the app
 * does without a press, each with what it does, its cost and its limit, as
 * shared/study/autos.ts lists them. A section shows only with rows: slice 2
 * fills ״אישי״, and slice 2b's group rows and log join the same list.
 *  - ״חזרה על הרצאות״: the member's own switch (study_review_pref), saved at
 *    once and rolled back with failText's line when the save fails; under it
 *    the lectures she stopped, each with ״להחזיר״.
 *  - ״טיפים לתרגול״: a switch kept on this device (tipsStore).
 *  - ״עובדות מרכזיות מכל סיכום״: a switch only the group's opener flips
 *    (health's points_ahead), its state shown, no switch here.
 * The rows show at once; the review switch waits for its read, which goes
 * out with health's together. */

const INTRO = "כאן כל מה שקורה בלי לחיצה: מה זה עושה, כמה זה עולה ומתי זה נעצר.";
const STOPPED = "הרצאות שלא חוזרים עליהן";
const SWITCH_ID = "rv-review-switch";
const codeOf = (e: unknown) => (e instanceof Error ? e.message : String(e ?? ""));

export default function AutosScreen({ ctx }: ScreenProps<"autos">) {
  const g = ctx.group.id;
  /** The review switch and the stopped lectures, as last shown: null until read. */
  const [pref, setPref] = useState<ReviewPref | null>(null);
  /** health's points_ahead: undefined while it is read, null when health did not answer. */
  const [ahead, setAhead] = useState<boolean | null | undefined>(undefined);
  const [tipsOn, setTipsOn] = useState(() => !readTips(ctx.userId).off);
  const [error, setError] = useState("");
  /** The server's last answer: what a failed save goes back to. */
  const saved = useRef<ReviewPref | null>(null);
  const seq = useRef(0);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    reviewPref(g).then(
      (p) => {
        saved.current = p;
        if (alive.current) setPref(p);
      },
      (e) => alive.current && setError(failText(codeOf(e), "today")),
    );
    void health().then((h) => alive.current && setAhead(h ? h.features?.points_ahead === true : null));
    return () => {
      alive.current = false;
    };
  }, [g]);

  /** Shows `next` at once and saves `change`; the latest save's answer wins, and a failure goes back. */
  const save = async (change: { on?: boolean; lecture?: string; skip?: boolean }, next: ReviewPref) => {
    const n = ++seq.current;
    setPref(next);
    setError("");
    try {
      const p = await reviewPref(g, change);
      saved.current = p;
      if (alive.current && n === seq.current) setPref(p);
    } catch (e) {
      if (alive.current && n === seq.current) {
        setPref(saved.current);
        setError(failText(codeOf(e), "today"));
      }
    }
  };

  const bringBack = (id: string, i: number) => {
    if (!pref) return;
    void save({ lecture: id, skip: false }, { ...pref, skip: pref.skip.filter((x) => x.id !== id) });
    // The row leaves the list: focus moves to the next ״להחזיר״, else back to the switch.
    requestAnimationFrame(() => {
      const left = [...document.querySelectorAll<HTMLButtonElement>(".rv-stopped button")];
      (left[i] ?? left[i - 1] ?? document.getElementById(SWITCH_ID))?.focus();
    });
  };

  const row = (r: AutoRow) => {
    const name = `rv-${r.id}-n`;
    const line = `rv-${r.id}-d`;
    const text = (
      <span className="rv-auto-text">
        <b id={name}>{r.name}</b>
        <span className="rv-auto-about" id={line}>
          <span className="m">{r.what}</span>
          <span className="m rv-auto-cost">
            {r.cost} · {r.cap}
          </span>
          {r.note ? <span className="m">{r.note}</span> : null}
        </span>
      </span>
    );
    // The switch's name is the row's name; the rest of the row describes it.
    const sw = { type: "checkbox", role: "switch", "aria-labelledby": name, "aria-describedby": line } as const;
    if (r.control === "readonly")
      return (
        <div key={r.id} className="rv-auto">
          <div className="a-li setting-row rv-auto-row">
            {text}
            {typeof ahead === "boolean" ? <span className={ahead ? "a-chip ok" : "a-chip"}>{ahead ? AUTO_STATE.on : AUTO_STATE.off}</span> : null}
          </div>
        </div>
      );
    if (r.control === "device")
      return (
        <div key={r.id} className="rv-auto">
          <label className="a-li setting-row setting-check rv-auto-row">
            {text}
            <input
              {...sw}
              checked={tipsOn}
              onChange={(e) => {
                setTipsOff(ctx.userId, !e.target.checked);
                setTipsOn(e.target.checked);
              }}
            />
          </label>
        </div>
      );
    // The review switch: on by default (decision 2), so it waits for its read showing on.
    return (
      <div key={r.id} className="rv-auto">
        <label className="a-li setting-row setting-check rv-auto-row">
          {text}
          <input {...sw} id={SWITCH_ID} checked={pref ? pref.review : true} disabled={!pref} onChange={(e) => pref && void save({ on: e.target.checked }, { ...pref, review: e.target.checked })} />
        </label>
        {pref && pref.skip.length ? (
          <section className="rv-stopped" aria-labelledby="rv-stopped-h">
            <h3 id="rv-stopped-h">{STOPPED}</h3>
            <ul>
              {pref.skip.map((l, i) => (
                <li key={l.id}>
                  <span>
                    <bdi>{isolateLatin(l.title, `st${l.id}`)}</bdi>
                  </span>
                  <button type="button" className="a-btn ghost small" aria-label={`להחזיר את ״${l.title}״`} onClick={() => bringBack(l.id, i)}>
                    להחזיר
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {error ? (
          <p className="a-error rv-auto-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <main className="rv-autos">
      <Head back={<BackLink go={ctx.go} fallback={{ v: "me" }} />} title="אוטומציות" />
      <p className="a-para rv-intro">{INTRO}</p>
      {AUTO_SECTIONS.map((s) => {
        const rows = autoRows(s.id, flags);
        if (!rows.length) return null;
        return (
          <section key={s.id} className="a-stack rv-sec" aria-labelledby={`rv-sec-${s.id}`}>
            <div className="a-sec">
              <h2 id={`rv-sec-${s.id}`}>{s.title}</h2>
            </div>
            <div className="a-list settings rv-autos-list">{rows.map(row)}</div>
          </section>
        );
      })}
    </main>
  );
}
