import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  handoffDone,
  isRead,
  isReading,
  kindWeight,
  mergeSources,
  SOURCES_MAX,
  WEIGHT_HE,
  WEIGHTS,
  type CourseFile,
  type Src,
  type Weight,
} from "../../../shared/study/sources";
import type { ScreenProps } from "../features/types";
import { examUnit } from "../lib/exams";
import { clearUse, lectureSources, peekUse, setFileWeight } from "../lib/sources";
import { effectLine, fileLine, shownWeight, SRC } from "../lib/sourcesCopy";
import "../styles/weights.css";
import { drives, holdScreen, setDrive } from "./ExamParts";

/* ── "לפי מה לכתוב (לא חובה)" in "סט חדש" (phase 1C, docs/study/weights.md;
 *    VITE_STUDY_WEIGHTS, section WT 1) ──
 *
 * The lecture's course files: each with a checkbox, its title, "40 שאלות ·
 * בקורס", its kind (מבחן / תרגול) and, once chosen, its weight (נמוך · רגיל
 * · גבוה, saved on the file for the whole group). The read exams not hidden
 * from the profile are chosen at first (what shaped a set before); a file
 * still read says "בקריאה…" and waits. Under the list: "⬆️ להעלות מבחן או
 * קובץ תרגול" (the upload in make mode, which comes back here with the file
 * chosen once it is read) and "📋 להדביק טקסט" (the paste box, `children`),
 * then "איך זה ישפיע". While the phone reads an uploaded file (no server
 * worker), this list drives the reading as the upload's own screen would. */

export type { Src } from "../../../shared/study/sources";

const POLL_MS = 4_000;

export default function MakeSources({
  ctx,
  lectureId,
  value,
  onChange,
  pasted,
  pasteOpen,
  onPaste,
  points,
  children,
}: {
  ctx: ScreenProps<"practice">["ctx"];
  lectureId: string;
  value: Src | null;
  onChange: (f: (prev: Src | null) => Src | null) => void;
  /** A text is pasted (it counts as a file of regular weight). */
  pasted: boolean;
  pasteOpen: boolean;
  onPaste: () => void;
  /** How many points the lecture has (the plan's): once its points are read, the files' topics are read again. */
  points?: number;
  /** The paste box, under the buttons. */
  children?: ReactNode;
}) {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">(value ? "ready" : "loading");
  const [full, setFull] = useState(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  const load = useCallback(async (): Promise<CourseFile[] | null> => {
    try {
      const got = await lectureSources(lectureId);
      if (!alive.current) return null;
      const use = peekUse(lectureId);
      onChange((prev) => mergeSources(prev, got, lectureId, use));
      if (handoffDone(got, use)) clearUse(lectureId);
      setPhase("ready");
      return got.files;
    } catch {
      if (alive.current) setPhase((p) => (p === "ready" ? p : "error"));
      return null;
    }
  }, [lectureId]);

  useEffect(() => {
    setPhase(value && value.lectureId === lectureId ? "ready" : "loading");
    void load();
  }, [lectureId]);
  // The lecture's points read meanwhile (the first set of a lecture): which of them each file asks about.
  const seenPoints = useRef(points ?? 0);
  useEffect(() => {
    if ((points ?? 0) === seenPoints.current) return;
    seenPoints.current = points ?? 0;
    void load();
  }, [points, load]);

  const files = value && value.lectureId === lectureId ? value.files : null;
  const picks = value && value.lectureId === lectureId ? value.picks : [];
  const waiting = Boolean(files?.some(isReading));

  // A file on its way: read the list again every few seconds (while the screen is seen).
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [waiting, load]);

  // The phone reads a file the server does not (no worker): this screen drives it, one at a time.
  const driveId = files?.find((f) => f.status === "reading" && drives(f.id))?.id ?? null;
  useEffect(() => {
    if (!driveId) return;
    let on = true;
    void holdScreen(true);
    (async () => {
      try {
        for (let i = 0; i < 200 && on; i++) {
          const r = await examUnit(driveId);
          if (!r.claimed && r.status !== "reading") break;
          if (!r.claimed) await new Promise((ok) => setTimeout(ok, 3_000));
          void load();
        }
      } catch {
        // A refusal ends the phone's reading: the list shows where the file stands.
      } finally {
        void holdScreen(false);
        const now = await load();
        if (now && now.find((f) => f.id === driveId)?.status !== "reading") setDrive(driveId, false);
      }
    })();
    return () => {
      on = false;
    };
  }, [driveId]);

  const toggle = (f: CourseFile) => {
    const on = picks.some((p) => p.exam === f.id);
    if (!on && picks.length >= SOURCES_MAX) return setFull(true);
    setFull(false);
    onChange((prev) =>
      prev
        ? {
            ...prev,
            picks: on ? prev.picks.filter((p) => p.exam !== f.id) : [...prev.picks.filter((p) => p.exam !== f.id), { exam: f.id, weight: shownWeight(f) }].slice(0, SOURCES_MAX),
          }
        : prev,
    );
  };
  const weigh = (f: CourseFile, w: Weight) => {
    const own = w === kindWeight(f.kind) ? null : w;
    onChange((prev) =>
      prev
        ? {
            ...prev,
            files: prev.files.map((x) => (x.id === f.id ? { ...x, weight: own } : x)),
            picks: prev.picks.map((p) => (p.exam === f.id ? { ...p, weight: w } : p)),
          }
        : prev,
    );
    // One weight per file, the group's: kept on the file (the set uses the pick's either way).
    void setFileWeight(f.id, own).catch(() => undefined);
  };

  const courseId = value?.lectureId === lectureId ? value.courseId : null;
  const upload = () => {
    if (courseId) ctx.go({ v: "exams", isNew: "make", c: courseId, l: lectureId });
  };

  return (
    <section className="mk-src" aria-labelledby="mk-src-h">
      <div className="a-sec">
        <h2 id="mk-src-h">{SRC.head}</h2>
      </div>
      {phase === "loading" && !files ? (
        <p className="a-small a-muted" role="status">
          …
        </p>
      ) : phase === "error" && !files ? (
        <p className="a-small">
          {SRC.loadFail}{" "}
          <button type="button" className="a-link" onClick={() => void load()}>
            {SRC.retry}
          </button>
        </p>
      ) : files && files.length ? (
        <ul className="mk-src-list">
          {files.map((f) => {
            const pick = picks.find((p) => p.exam === f.id);
            const read = isRead(f);
            return (
              <li key={f.id} className="mk-src-row" data-on={pick ? "" : undefined} data-wait={read ? undefined : ""}>
                <label className="mk-src-pick">
                  <input type="checkbox" checked={Boolean(pick)} disabled={!read} onChange={() => toggle(f)} />
                  <span className="mk-src-name">
                    <b dir="auto">{f.title}</b>
                    <small>{fileLine(f)}</small>
                  </span>
                </label>
                <span className="a-chip mk-src-kind" data-kind={f.kind}>
                  {SRC.kind[f.kind]}
                </span>
                {pick ? (
                  <select className="a-input mk-src-w" aria-label={SRC.weightOf(f.title)} value={pick.weight} onChange={(e) => weigh(f, e.target.value as Weight)}>
                    {WEIGHTS.map((w) => (
                      <option key={w} value={w}>
                        {WEIGHT_HE[w]}
                      </option>
                    ))}
                  </select>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : files ? (
        <p className="a-small a-muted">{courseId ? SRC.empty : SRC.noCourse}</p>
      ) : null}
      {full ? (
        <p className="a-small" role="status">
          {SRC.max}
        </p>
      ) : null}
      <div className="a-row mk-src-btns">
        {courseId ? (
          <button type="button" className="a-btn" onClick={upload}>
            {SRC.upload}
          </button>
        ) : null}
        <button type="button" className="a-btn" aria-expanded={pasteOpen} onClick={onPaste}>
          {SRC.paste}
        </button>
      </div>
      {children}
      {files ? (
        <p className="a-small mk-src-effect" aria-live="polite">
          <b>{SRC.effect}</b> {effectLine(files, picks, pasted)}
        </p>
      ) : null}
    </section>
  );
}
