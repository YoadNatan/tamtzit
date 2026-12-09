import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { scaledSize, sizeLine, summarySize } from "../../../shared/study/summarySize";
import { isDefault, styleKey, type SummaryLength, type SummaryStyle } from "../../../shared/study/summaryStyle";
import { figureUrls, type Lecture, type Section } from "../lib/api";
import {
  deleteVersion,
  getVersion,
  keyName,
  LENGTH_NAME,
  listVersions,
  startVersion,
  styleName,
  suggestedLength,
  useLectureStyle,
  versionFail,
  versionState,
  type Version,
} from "../lib/versions";
import type { Ctx } from "../features/types";
import { edOn, listRevisions } from "../lib/freeEdit";
import { Head, Sheet } from "./Shell";
import StylePicker from "./StylePicker";
import SummaryView from "./SummaryView";
import "../styles/summaries.css";

const ShareSheet = lazy(() => import("./ShareSheet"));
const noExtras = () => undefined;

/* ── "לכתוב באורך אחר": versions of a summary in another length ──
 *
 * docs/study/summaries.md, section SM. A ready summary can be written again
 * in another length or with other options. The new text is a version kept
 * beside the group's own, never in its place: the group's text keeps its
 * comments, questions, cards and corrections, and a version is read as it
 * is, with a way back to the group's. The server writes it part by part
 * with the same writer and model as the summary, and the group's
 * corrections go with each part; it draws on the group's monthly budget as
 * a summary does. At most 3 versions a lecture; whoever asked for one can
 * delete it.
 *
 *   LectureSize    the line under the title: pages, reading time, the style
 *   VersionChip    the action under the title, with the sheet behind it
 *   VersionReader  ?l=<lecture>&ver=<key>: one version, read only, with
 *                  "שיתוף" (its link, its PDF, printing: ShareSheet)
 *
 * Nothing here shows on a database without section SM (lib/versions.ts).
 * With free editing (section ED), a version written before the group's last
 * change says so under its banner: it keeps the text it was written with. */

/** While a version is written, the sheet and the reader look again this often. */
const POLL_MS = 8_000;

function useFigures(lecture: Lecture) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = lecture.slides.map((s) => s.figures.map((f) => f.path).join(",")).join(";");
  useEffect(() => {
    let alive = true;
    figureUrls(lecture.slides.flatMap((s) => s.figures.map((f) => f.path)))
      .then((u) => alive && setUrls(u))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
    // The figures' paths, not the lecture object, decide when to sign again.
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return useCallback(
    (slide: number, k: number) => {
      const f = lecture.slides.find((s) => s.n === slide)?.figures.find((x) => x.k === k);
      return f ? urls[f.path] : undefined;
    },
    [lecture, urls],
  );
}

/** Calls `tick` every POLL_MS while `on` and the page is in view. */
function usePoll(on: boolean, tick: () => void) {
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") tick();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [on, tick]);
}

/** A version's state in a few words: "מוכן", "נכתבו 2 מתוך 5 חלקים", "נעצר". */
function stateLine(v: Version): string {
  const s = versionState(v);
  if (s.done) return "מוכן לקריאה";
  if (s.stopped) return s.ready ? `נעצר: נכתבו ${s.ready} מתוך ${s.total} חלקים` : "נעצר לפני שנכתב";
  return s.ready ? `נכתבו ${s.ready} מתוך ${s.total} חלקים` : "בכתיבה, חלק אחרי חלק";
}

/* ─────────────── the line under the title ─────────────── */

/** About how long the summary is once it is all written ("כ-12 עמודים · זמן
 *  קריאה כ-25 דקות", without section SM too), and how it was asked to be
 *  written when that is not the usual way (from the start). */
export function LectureSize({ lectureId, sections, allReady }: { lectureId: string; sections: Section[]; allReady: boolean }) {
  const sm = useLectureStyle(lectureId);
  const size = useMemo(() => (allReady ? summarySize(sections.map((s) => s.markdown)) : null), [allReady, sections]);
  const styled = sm.on && !isDefault(sm.style);
  if (!size && !styled) return null;
  return (
    <p className="a-small a-muted lecture-size">
      {size ? <span>{sizeLine(size)}</span> : null}
      {styled ? <span className="lecture-style">{styleName(sm.style)}</span> : null}
    </p>
  );
}

/* ─────────────── the action under the title, and its sheet ─────────────── */

export function VersionChip(p: { ctx: Ctx; lecture: Lecture; sections: Section[] }) {
  // The group's own style, read before the chip shows: the sheet marks its length and never offers it.
  const sm = useLectureStyle(p.lecture.id);
  return sm.on ? <Chip {...p} own={sm.style} /> : null;
}

function Chip(p: { ctx: Ctx; lecture: Lecture; sections: Section[]; own: SummaryStyle }) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const load = useCallback(() => {
    listVersions(p.lecture.id)
      .then(setVersions)
      .catch(() => undefined);
  }, [p.lecture.id]);
  useEffect(load, [load]);
  const writing = versions.some((v) => !versionState(v).done && !versionState(v).stopped);
  usePoll(open || writing, load);
  const label = versions.length ? `באורך אחר · ${versions.length}` : "באורך אחר";
  return (
    <>
      <button type="button" className="a-btn small ver-chip" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {label}
        {writing ? <span className="dot" aria-label="נכתב עכשיו" /> : null}
      </button>
      {/* On the page itself: the row of actions it opens from scrolls and fades at its edge, which would clip it. */}
      {open ? createPortal(<VersionSheet {...p} versions={versions} reload={load} onClose={() => setOpen(false)} />, document.body) : null}
    </>
  );
}

function VersionSheet({
  ctx,
  lecture,
  sections,
  own,
  versions,
  reload,
  onClose,
}: {
  ctx: Ctx;
  lecture: Lecture;
  sections: Section[];
  own: SummaryStyle;
  versions: Version[];
  reload: () => void;
  onClose: () => void;
}) {
  const taken = versions.map((v) => v.key);
  const [pick, setPick] = useState<SummaryStyle>(() => ({ ...own, length: suggestedLength(own, taken) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const size = useMemo(() => summarySize(sections.map((s) => s.markdown)), [sections]);
  const sizeOf = (length: SummaryLength) => (length === own.length ? sizeLine(size) : sizeLine(scaledSize(size, own, { ...pick, length })));
  const key = styleKey(pick);
  const same = key === styleKey(own);
  const exists = versions.find((v) => v.key === key);
  const full = versions.length >= 3;

  const run = async (f: () => Promise<unknown>, doing: "start" | "delete", said?: string) => {
    setBusy(true);
    setError("");
    try {
      await f();
      if (said) ctx.say(said);
    } catch (e) {
      setError(versionFail(e instanceof Error ? e.message : "", doing));
    } finally {
      setBusy(false);
      reload();
    }
  };
  const read = (v: Version) => {
    onClose();
    ctx.go({ v: "lecture", l: lecture.id, ver: v.key });
  };

  return (
    <Sheet label="לכתוב באורך אחר" head={<h2>לכתוב באורך אחר</h2>} className="ver-sheet" onClose={onClose}>
      <p className="a-small a-muted">
        נוסח נוסף של הסיכום, באורך או באפשרויות אחרות. הוא נשמר ליד הסיכום של הקבוצה ולא במקומו: ההערות, השאלות והתיקונים נשארים על הסיכום של
        הקבוצה.
      </p>
      {versions.length ? (
        <ul className="a-list ver-list" aria-label="הנוסחים של ההרצאה">
          {versions.map((v) => {
            const s = versionState(v);
            const mine = !v.createdBy || v.createdBy === ctx.userId;
            return (
              <li key={v.key} className="a-li ver-row">
                <span className="ver-row-text">
                  <span className="ver-row-name">{keyName(v.key)}</span>
                  <span className="a-small a-muted">
                    {stateLine(v)}
                    {v.createdBy && v.createdBy !== ctx.userId && ctx.nameOf(v.createdBy) ? ` · לבקשת ${ctx.nameOf(v.createdBy)}` : ""}
                  </span>
                </span>
                <span className="ver-row-acts">
                  {s.ready ? (
                    <button type="button" className="a-btn small" onClick={() => read(v)}>
                      לקריאה
                    </button>
                  ) : null}
                  {s.stopped ? (
                    <button type="button" className="a-btn small" disabled={busy} onClick={() => void run(() => startVersion(lecture, v.style), "start", "הנוסח ממשיך להיכתב.")}>
                      להמשיך
                    </button>
                  ) : null}
                  {mine ? (
                    <button
                      type="button"
                      className="a-link danger a-small"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`למחוק את הנוסח ״${keyName(v.key)}״? הסיכום של הקבוצה לא משתנה.`)) void run(() => deleteVersion(lecture.id, v.key), "delete", "הנוסח נמחק.");
                      }}
                    >
                      למחוק
                    </button>
                  ) : null}
                </span>
                {!s.done && !s.stopped ? (
                  <div className="a-bar" aria-hidden="true">
                    <i style={{ width: `${Math.round((100 * s.ready) / Math.max(1, s.total))}%` }} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {full && !exists ? (
        <p className="a-callout quiet">יש כבר 3 נוסחים להרצאה הזו. כדי לבקש נוסח אחר, צריך קודם למחוק אחד מהם.</p>
      ) : (
        <>
          <StylePicker value={pick} onChange={setPick} sizeOf={sizeOf} ownLength={own.length} disabled={busy} title={versions.length ? "נוסח חדש" : "באיזה אורך לכתוב"} />
          {same ? <p className="a-small ver-own">כך כתוב הסיכום של הקבוצה. אפשר לבחור אורך או אפשרות אחרת.</p> : null}
          {exists && !same ? <p className="a-small ver-own">הנוסח הזה כבר קיים ברשימה למעלה.</p> : null}
          <button
            type="button"
            className="a-btn primary wide"
            disabled={busy || same || Boolean(exists)}
            onClick={() => void run(() => startVersion(lecture, pick), "start", "הנוסח נכתב עכשיו, חלק אחרי חלק.")}
          >
            {busy ? "שולחים…" : `לכתוב נוסח ${LENGTH_NAME[pick.length]}`}
          </button>
          <p className="a-small a-muted">
            הנוסח נכתב באותה דרך של הסיכום, עם התיקונים של הקבוצה, ונכנס לתקציב החודשי כמו סיכום. אפשר לסגור את האפליקציה בינתיים.
          </p>
        </>
      )}
      {error ? (
        <p className="a-error a-small" role="alert">
          {error}
        </p>
      ) : null}
    </Sheet>
  );
}

/* ─────────────── one version, read only ─────────────── */

export default function VersionReader({ ctx, lecture, sections, versionKey, back }: { ctx: Ctx; lecture: Lecture; sections: Section[]; versionKey: string; back: ReactNode }) {
  const [version, setVersion] = useState<Version | null | undefined>(undefined);
  const [sharing, setSharing] = useState(false);
  const [others, setOthers] = useState<Version[]>([]);
  const [error, setError] = useState("");
  const figureUrl = useFigures(lecture);
  const load = useCallback(() => {
    getVersion(lecture.id, versionKey)
      .then((v) => {
        setVersion(v);
        setError("");
      })
      .catch(() => setError("הנוסח לא נטען. כדאי לבדוק את החיבור ולנסות שוב."));
    listVersions(lecture.id)
      .then(setOthers)
      .catch(() => undefined);
  }, [lecture.id, versionKey]);
  useEffect(load, [load]);
  const state = version ? versionState(version) : null;
  // Free editing (section ED): the group's text changed after this version was written.
  const [older, setOlder] = useState(false);
  const since = version?.createdAt;
  useEffect(() => {
    if (!since) return;
    let alive = true;
    edOn()
      .then((on) => (on ? listRevisions(lecture.id) : []))
      .then((r) => alive && setOlder(r.some((x) => x.created_at > since)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [since, lecture.id]);
  usePoll(Boolean(state && !state.done && !state.stopped), load);
  const size = useMemo(
    () => (version && state?.done ? summarySize(version.parts.map((p) => p.markdown ?? "")) : null),
    [version, state?.done],
  );
  const toGroup = () => ctx.go({ v: "lecture", l: lecture.id });
  /** "שיתוף": the version's parts as the share sheet lays them out, each the
   *  group's part (its title and slides) with the version's text. */
  const shared = useMemo<Section[]>(
    () =>
      (version?.parts ?? []).map((p) => {
        const own = sections.find((s) => s.idx === p.idx);
        const ready = p.status === "ready" && Boolean(p.markdown);
        const base = own ?? { lecture_id: lecture.id, idx: p.idx, title: "", slide_from: 0, slide_to: 0, markdown: "", status: "pending" as const, error: null, updated_at: "" };
        return { ...base, markdown: ready ? (p.markdown ?? "") : "", status: ready ? ("ready" as const) : ("pending" as const) };
      }),
    [version, sections, lecture.id],
  );

  return (
    <main className="lecture version">
      <Head back={back} />
      <article className="lecture-body">
        <header className="lecture-title">
          <h1 className="a-h1" dir="auto">
            {lecture.title}
          </h1>
          {size ? <p className="a-small a-muted lecture-size">{sizeLine(size)}</p> : null}
          <div className="a-callout ver-banner" role="note">
            <p>
              <b>נוסח {keyName(versionKey)}</b>
              {version?.createdBy && version.createdBy !== ctx.userId && ctx.nameOf(version.createdBy) ? `, לבקשת ${ctx.nameOf(version.createdBy)}` : ""}. לקריאה בלבד: ההערות, השאלות
              והתיקונים של הקבוצה נמצאים בסיכום של הקבוצה.
            </p>
            {older ? <p className="a-small ver-older">הנוסח נכתב לפני שינויים בסיכום של הקבוצה.</p> : null}
            {others.length > 1 ? (
              <nav className="ver-switch" aria-label="נוסחים">
                {others
                  .filter((o) => versionState(o).ready > 0)
                  .map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      className="a-btn small"
                      aria-pressed={o.key === versionKey}
                      onClick={() => o.key !== versionKey && ctx.go({ v: "lecture", l: lecture.id, ver: o.key }, { replace: true })}
                    >
                      {keyName(o.key)}
                    </button>
                  ))}
              </nav>
            ) : null}
            <div className="ver-banner-acts">
              <button type="button" className="a-btn small primary" onClick={toGroup}>
                לסיכום של הקבוצה
              </button>
              {version ? (
                <button type="button" className="a-btn small" onClick={() => setSharing(true)}>
                  שיתוף
                </button>
              ) : null}
            </div>
          </div>
        </header>

        {error ? (
          <p className="a-error" role="alert">
            {error}
          </p>
        ) : version === undefined ? (
          <p className="a-muted loading">טוען…</p>
        ) : version === null ? (
          <div className="a-card dashed part-wait">
            <p>הנוסח הזה נמחק.</p>
            <button type="button" className="a-btn small" onClick={toGroup}>
              לסיכום של הקבוצה
            </button>
          </div>
        ) : (
          version.parts.map((part) => {
            const title = sections.find((s) => s.idx === part.idx)?.title ?? "";
            if (part.status === "ready" && part.markdown)
              return (
                <section key={part.idx} className="part" data-part={part.idx}>
                  <SummaryView markdown={part.markdown} figureUrl={figureUrl} idPrefix={`v${part.idx}-`} />
                </section>
              );
            return (
              <section key={part.idx} className="part part-wait" data-part={part.idx}>
                <h2 dir="auto">{title}</h2>
                <p className="a-small a-muted">
                  {part.status === "failed" && (part.attempts >= 4 || !part.retry_at) ? (
                    <span className="a-chip warn">נעצר</span>
                  ) : part.status === "writing" ? (
                    <span className="a-chip busy">בכתיבה</span>
                  ) : (
                    <span className="a-chip">בתור</span>
                  )}
                </p>
              </section>
            );
          })
        )}
        {state?.stopped ? (
          <div className="a-callout warn" role="status">
            <p>חלק מהנוסח לא נכתב. אפשר להמשיך אותו מ״באורך אחר״ שבסיכום של הקבוצה.</p>
          </div>
        ) : null}
      </article>
      {sharing && version ? (
        <Suspense fallback={null}>
          <ShareSheet
            lecture={lecture}
            sections={shared}
            groupName={ctx.group.name}
            say={ctx.say}
            hasNotes={false}
            extrasFor={noExtras}
            onClose={() => setSharing(false)}
            version={{ key: version.key, name: keyName(version.key) }}
          />
        </Suspense>
      ) : null}
    </main>
  );
}

