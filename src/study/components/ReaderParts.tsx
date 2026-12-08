import { lazy, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { studyDay } from "../../../shared/study/day";
import type { TipFacts } from "../../../shared/study/tips";
import { MODE_KEY, type ReaderProps, type ReadMode } from "../features/review";
import type { LectureCtx, ScreenProps } from "../features/types";
import { flags } from "../lib/flags";
import { radioProps } from "../lib/radios";
import { saveShowRecNotes, useShowRecNotes } from "../lib/showRecNotes";
import { retryImport } from "../lib/staleChunk";
import { Sheet, SIZES } from "./Shell";
import TipLine from "./TipLine";
import "../styles/review.css";

/* ── The reader's ״תצוגה״ (slice 2 of docs/study/spec-d.md, F6; package RV) ──
 * Loaded lazily by RV's slot (features/review.tsx), so none of it is in the
 * study entry; the reader gives each part a Suspense boundary.
 *  - Tool: the header's ״תצוגה״ (between ״תוכן״ and ״שיתוף״) and its bottom
 *    sheet, the app's Sheet (a dialog, focus inside, Escape, the backdrop
 *    and ✕ close it, focus back to the button), drawn over the page (the
 *    header blurs what is under it, which would hold a sheet drawn in it):
 *    ״גודל הטקסט״ (״א-״ and ״א+״, as the header had them), ״קריאה״ (the
 *    three modes, a radiogroup) and ״להציג״ (״הערות מההקלטה״ with
 *    recordings; slices 3-5 add their rows behind their own flags).
 *  - Nudge: N2 under the title of a lecture read before today, in
 *    ״קריאה רגילה״ (shared/study/tips.ts decides; slice 1's TipLine draws).
 *  - Autos: ?v=autos, ״אוטומציות״ (F7), whose screen (AutosScreen) is a lazy
 *    chunk of its own, so the reader never loads it.
 * The slot holds the mode as stored; choosing one here saves it on this
 * device (localStorage, behind try/catch: a refused write keeps the mode
 * until the reader closes) and, for ״חזרה מהזיכרון״, says the toast.
 * ״רק כותרות וטבלאות״ is the device's; ״חזרה מהזיכרון״ is kept with its
 * lecture ("recall:<lecture>"), so a lecture not read yet never opens
 * hidden: any other lecture reads normally, and a plain "recall" (kept
 * before) is read as ״קריאה רגילה״. */

const MODES: ReadonlyArray<{ m: ReadMode; label: string }> = [
  { m: "normal", label: "קריאה רגילה" },
  { m: "skim", label: "רק כותרות וטבלאות" },
  { m: "recall", label: "חזרה מהזיכרון" },
];
/** Said on switching ״חזרה מהזיכרון״ on (the spec's words). */
export const RECALL_ON = "הפסקאות מוסתרות. מנסים להיזכר, ולוחצים כדי לפתוח.";

/** The mode as the reader shows it, and how a part chooses another. */
function modeOf({ lx, mode: stored, setMode }: ReaderProps) {
  const recall = `recall:${lx.lecture.id}`;
  const mode: ReadMode = stored === "skim" ? "skim" : stored === recall ? "recall" : "normal";
  const choose = (m: ReadMode) => {
    if (m === mode) return;
    const keep = m === "recall" ? recall : m;
    setMode(keep);
    try {
      localStorage.setItem(MODE_KEY, keep);
    } catch {
      /* this device only: the mode holds until the reader closes */
    }
    if (m === "recall") lx.ctx.say(RECALL_ON);
  };
  return { mode, choose };
}

/** ״תצוגה״ in the reader's header, and its sheet. */
export function Tool(p: ReaderProps) {
  const [open, setOpen] = useState(false);
  const { mode, choose } = modeOf(p);
  return (
    <>
      <button className="a-btn ghost" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        תצוגה
      </button>
      {open ? createPortal(<ViewSheet lx={p.lx} mode={mode} choose={choose} close={() => setOpen(false)} />, document.body) : null}
    </>
  );
}

function ViewSheet({ lx, mode, choose, close }: { lx: LectureCtx; mode: ReadMode; choose: (m: ReadMode) => void; close: () => void }) {
  const recNotes = useShowRecNotes();
  const size = lx.font.size;
  const on = MODES.findIndex((x) => x.m === mode);
  return (
    <Sheet label="תצוגה" className="rv-sheet" head={<h2>תצוגה</h2>} onClose={close}>
      <div className="a-stack rv-view">
        <section className="rv-size" aria-labelledby="rv-size-h">
          <h3 id="rv-size-h">גודל הטקסט</h3>
          <span className="size-ctl">
            <button type="button" className="a-btn small" onClick={() => lx.font.step(-1)} aria-label="טקסט קטן יותר" disabled={size === SIZES[0]}>
              א-
            </button>
            <bdi dir="ltr" className="size-now">
              {size}
            </bdi>
            <button type="button" className="a-btn small" onClick={() => lx.font.step(1)} aria-label="טקסט גדול יותר" disabled={size === SIZES[SIZES.length - 1]}>
              א+
            </button>
          </span>
        </section>
        <section className="a-stack rv-read" aria-labelledby="rv-read-h">
          <h3 id="rv-read-h">קריאה</h3>
          <div className="a-seg rv-modes" role="radiogroup" aria-labelledby="rv-read-h">
            {MODES.map((x, i) => (
              <button key={x.m} type="button" className="a-btn" {...radioProps(i, on, MODES.length, (j) => choose(MODES[j].m))} onClick={() => choose(x.m)}>
                {x.label}
              </button>
            ))}
          </div>
        </section>
        {flags.recordings ? (
          <section className="a-stack rv-show" aria-labelledby="rv-show-h">
            <h3 id="rv-show-h">להציג</h3>
            <label className="a-li setting-row setting-check">
              <span>הערות מההקלטה</span>
              <input type="checkbox" checked={recNotes} onChange={(e) => saveShowRecNotes(e.target.checked)} />
            </label>
          </section>
        ) : null}
      </div>
    </Sheet>
  );
}

/** N2 under the title: ״לחזור על ההרצאה מהזיכרון ‹״ in a lecture read before today. */
export function Nudge(p: ReaderProps) {
  const { mode, choose } = modeOf(p);
  const readAt = p.lx.readAt;
  // Not known until the read marks load (null facts: TipLine waits).
  const facts = useMemo<TipFacts | null>(
    () => (readAt === undefined ? null : { reader: { readBefore: readAt !== null && studyDay(Date.parse(readAt)) < studyDay(Date.now()), mode } }),
    // Picked once (TipLine's useTip): the mode at that moment decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [readAt],
  );
  // Once ״חזרה מהזיכרון״ or ״רק כותרות וטבלאות״ is on, the nudge has done its work.
  if (mode !== "normal") return null;
  return <TipLine ctx={p.lx.ctx} place="reader" facts={facts} onLink={() => choose("recall")} />;
}

const AutosScreen = lazy(retryImport(() => import("./AutosScreen")));

/** ״אוטומציות״ (?v=autos): RV's route, through the slot's parts. */
export function Autos(p: ScreenProps<"autos">) {
  return <AutosScreen {...p} />;
}
