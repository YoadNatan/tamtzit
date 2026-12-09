import { useEffect, useState } from "react";
import {
  DEFAULT_STYLE,
  isDefault,
  LENGTHS,
  readStyle,
  styleFromKey,
  styleKey,
  type SummaryLength,
  type SummaryStyle,
} from "../../../shared/study/summaryStyle";
import type { SlideCount } from "../../../shared/study/summarySize";
import { sb, type Lecture } from "./api";
import type { Slide } from "./pptx";
import { stylesOn } from "./stylesOn";
import { serverFigures, writerFigurePaths } from "./writing";

/* ── How a summary is written, and its versions in another length ──
 *
 * docs/study/summaries.md, section SM. The upload chooses how the group's
 * summary is written ("איך לכתוב את הסיכום"); a ready summary can be written
 * again in another length ("לכתוב באורך אחר"). That text is a version kept
 * beside the group's own, never in its place: comments, questions, cards and
 * corrections stay on the group's text. The server writes a version, part by
 * part, with the same writer and model as the summary.
 *
 * Everything here waits for the database: without section SM (part 17 not
 * run yet) the upload shows no choice and the reader no versions, and the
 * app is as it was. */

export { stylesOn };

/* ── The upload's choice, remembered on this device ── */

const LAST = "study-summary-style";

/** The style this device chose last (the default the first time). */
export function lastStyle(): SummaryStyle {
  try {
    const raw = localStorage.getItem(LAST);
    return (raw && readStyle(JSON.parse(raw))) || { ...DEFAULT_STYLE };
  } catch {
    return { ...DEFAULT_STYLE };
  }
}

export function rememberStyle(s: SummaryStyle): void {
  try {
    if (isDefault(s)) localStorage.removeItem(LAST);
    else localStorage.setItem(LAST, JSON.stringify(s));
  } catch {
    /* private mode: the default next time */
  }
}

/** Each slide's words and pictures as the writer counts them (a PDF's page
 *  renders repeat its text, so they add no words to the target). */
export function slideCounts(slides: Pick<Slide, "title" | "lines" | "tables" | "notes" | "images">[], kind: "pptx" | "pdf"): SlideCount[] {
  const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
  return slides.map((s) => ({
    words: words([s.title, ...s.lines.filter((l) => l !== s.title), ...s.tables.flat(2), s.notes].join(" ")),
    pictures: kind === "pdf" ? 0 : s.images.length,
  }));
}

/* ── The words ── */

export const LENGTH_NAME: Record<SummaryLength, string> = { short: "תמציתי", normal: "רגיל", long: "מפורט" };

/** "מפורט", "תמציתי · בלי הרחבות · למבחן", "רגיל · מונחים בעברית". */
export function styleName(s: SummaryStyle): string {
  return [LENGTH_NAME[s.length], s.boxes ? "" : "בלי הרחבות", s.hebrew ? "מונחים בעברית" : "", s.exam ? "דגש למבחן" : ""].filter(Boolean).join(" · ");
}

/** A version's name from its key ("long-exam": "מפורט · דגש למבחן"). */
export function keyName(key: string): string {
  const s = styleFromKey(key);
  return s ? styleName(s) : key;
}

/* ── A lecture's own style ── */

/** Each lecture's style, read once a session: it is chosen at the upload and never changes. */
const styles = new Map<string, Promise<SummaryStyle>>();

/** How the group's summary of this lecture was written (the default also on
 *  a database without section SM, or when it cannot be read: then it is
 *  asked again next time). */
export function lectureStyle(lectureId: string): Promise<SummaryStyle> {
  let p = styles.get(lectureId);
  if (!p) {
    p = (async () => {
      if (!sb || !(await stylesOn())) return { ...DEFAULT_STYLE };
      const { data, error } = await sb.from("study_lectures").select("style").eq("id", lectureId).maybeSingle();
      if (error || !data) {
        styles.delete(lectureId);
        return { ...DEFAULT_STYLE };
      }
      return readStyle((data as { style?: unknown }).style) ?? { ...DEFAULT_STYLE };
    })();
    styles.set(lectureId, p);
  }
  return p;
}

/** For the reader: whether versions can be asked for here (section SM),
 *  and how the group's summary was written (the default until it is read). */
export function useLectureStyle(lectureId: string): { on: boolean; style: SummaryStyle } {
  const [state, setState] = useState<{ on: boolean; style: SummaryStyle }>({ on: false, style: { ...DEFAULT_STYLE } });
  useEffect(() => {
    let live = true;
    void stylesOn().then(async (on) => {
      if (!on || !live) return;
      const style = await lectureStyle(lectureId);
      if (live) setState({ on, style });
    });
    return () => {
      live = false;
    };
  }, [lectureId]);
  return state;
}

/* ── Versions ── */

export type VersionStatus = "pending" | "writing" | "ready" | "failed";
export type VersionPart = {
  idx: number;
  status: VersionStatus;
  error: string | null;
  attempts: number;
  retry_at: string | null;
  lease_until: string | null;
  markdown?: string;
};
export type Version = {
  /** The key: "short", "long-exam"… */
  key: string;
  style: SummaryStyle;
  createdBy: string | null;
  createdAt: string;
  parts: VersionPart[];
};

type Row = VersionPart & { style: string; created_by: string | null; created_at: string };

const COLUMNS = "style, idx, status, error, attempts, retry_at, lease_until, created_by, created_at";

function group(rows: Row[]): Version[] {
  const by = new Map<string, Version>();
  for (const r of rows) {
    const style = styleFromKey(r.style);
    if (!style) continue;
    let v = by.get(r.style);
    if (!v) {
      v = { key: r.style, style, createdBy: r.created_by, createdAt: r.created_at, parts: [] };
      by.set(r.style, v);
    }
    const { style: _k, created_by: _c, created_at: _t, ...part } = r;
    v.parts.push(part);
  }
  for (const v of by.values()) v.parts.sort((a, b) => a.idx - b.idx);
  return [...by.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.key.localeCompare(b.key));
}

/** The lecture's versions, oldest first, without their text. */
export async function listVersions(lectureId: string): Promise<Version[]> {
  if (!sb) return [];
  const { data, error } = await sb.from("study_versions").select(COLUMNS).eq("lecture_id", lectureId).order("idx");
  if (error) throw new Error(error.message || "unknown");
  return group((data ?? []) as Row[]);
}

/** One version with its text. */
export async function getVersion(lectureId: string, key: string): Promise<Version | null> {
  if (!sb) return null;
  const { data, error } = await sb.from("study_versions").select(`${COLUMNS}, markdown`).eq("lecture_id", lectureId).eq("style", key).order("idx");
  if (error) throw new Error(error.message || "unknown");
  return group((data ?? []) as Row[])[0] ?? null;
}

/** Where a version's writing is: how many parts are ready of how many, and
 *  whether it stopped (a part failed for good: four tries). */
export function versionState(v: Pick<Version, "parts">): { ready: number; total: number; done: boolean; stopped: boolean } {
  const ready = v.parts.filter((p) => p.status === "ready").length;
  const stopped = v.parts.some((p) => p.status === "failed" && (p.attempts >= 4 || !p.retry_at));
  return { ready, total: v.parts.length, done: v.parts.length > 0 && ready === v.parts.length, stopped };
}

/** Asks for a version of a ready summary (or for the failed parts of one
 *  again). The pictures go with it, signed for 48 hours, as with the queue.
 *  Refusals: "same style", "not ready", "too many versions", "server off",
 *  "lecture not found", "forbidden". */
export async function startVersion(lecture: Pick<Lecture, "id" | "source_kind" | "slides">, style: SummaryStyle): Promise<{ style: string; parts: number; ready: number }> {
  if (!sb) throw new Error("not-configured");
  const { figures, until } = await serverFigures(writerFigurePaths(lecture));
  const { data, error } = await sb.rpc("study_version_start", { p_lecture: lecture.id, p_style: styleKey(style), p_figures: figures, p_until: until });
  if (error) throw new Error(error.message || "unknown");
  return data as { style: string; parts: number; ready: number };
}

/** "למחוק את הנוסח": by whoever asked for it. False when it was not there. */
export async function deleteVersion(lectureId: string, key: string): Promise<boolean> {
  if (!sb) throw new Error("not-configured");
  const { data, error } = await sb.rpc("study_version_delete", { p_lecture: lectureId, p_style: key });
  if (error) throw new Error(error.message || "unknown");
  return data === true;
}

/** The lengths a member can ask for: all but the one already written in
 *  this exact style; the first one other than the lecture's own length. */
export function suggestedLength(own: SummaryStyle, taken: string[]): SummaryLength {
  const free = LENGTHS.filter((l) => l !== own.length && !taken.includes(styleKey({ ...own, length: l })));
  return free[0] ?? (own.length === "long" ? "normal" : "long");
}

export { versionFail } from "./versionsCopy";
