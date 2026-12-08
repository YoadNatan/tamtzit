import { lazy, useState, type ComponentType } from "react";
import { stored } from "../components/Shell";
import { flags } from "../lib/flags";
import { retryImport } from "../lib/staleChunk";
import type { LectureCtx, LectureExt, ScreenProps } from "./types";

/* ── Package RV's slot (slice 2 of docs/study/spec-d.md): remember over time ──
 * Package RV owns this file; the study entry carries only these lines
 * (tools/study-bundle.mjs: RV ≤ 700 B). With flags.review the reader's
 * header shows ״תצוגה״ in place of ״א-״ and ״א+״ (F6): the button with its
 * sheet (text size, the three reading modes, what to show) and the recall
 * nudge under the title (N2) are parts of components/ReaderParts.tsx, one
 * lazy chunk, which also saves a chosen mode and says the toast; the reader
 * gives them a Suspense boundary (LectureView, F). The mode is read here,
 * once, as stored, so a stored one veils the parts from the first frame:
 * the reader veils them by `ext.veil` (F's): "skim" every lecture,
 * "recall:<lecture>" that lecture only (recall kept for the device hid
 * every lecture opened after it, unread ones too), anything else ״קריאה
 * רגילה״. It is this device's (localStorage, read behind try/catch).
 * Without the flag: nothing, and the reader keeps ״א-״ and ״א+״.
 * ?v=autos (״אוטומציות״, F7) is AutosRoute, a part too, whose
 * screen is a lazy chunk of its own (allowed() sends the route home without
 * the flag). */

export type ReadMode = "normal" | "skim" | "recall";
export const MODE_KEY = "study-read-mode";
/** What the reader's parts get: the lecture, and the mode as stored ("skim", "recall:<lecture>"…). */
export type ReaderProps = { lx: LectureCtx; mode: string | null; setMode: (m: string) => void };

type Parts = typeof import("../components/ReaderParts");
/** One of RV's parts, loaded lazily from components/ReaderParts.tsx (tried once more on a dropped connection). */
function part<P extends object>(name: keyof Parts): ComponentType<P> {
  return lazy(retryImport(() => import("../components/ReaderParts").then((m) => ({ default: m[name] as unknown as ComponentType<P> })))) as unknown as ComponentType<P>;
}

const Tool = part<ReaderProps>("Tool");
const Nudge = part<ReaderProps>("Nudge");
export const AutosRoute = part<ScreenProps<"autos">>("Autos");

export function useLectureRV(lx: LectureCtx): LectureExt {
  const [mode, setMode] = useState(() => stored(MODE_KEY));
  if (!flags.review) return {};
  const p = { lx, mode, setMode };
  return { tool: <Tool {...p} />, veil: mode, titleLine: <Nudge {...p} /> };
}
