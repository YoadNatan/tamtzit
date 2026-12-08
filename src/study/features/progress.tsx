import { lazy } from "react";
import type { Route } from "../lib/route";
import type { Ctx, LectureCtx, LectureExt } from "./types";

/* ── Package A's progress slot (spec §5.3; §12.2.3): progress, marathons ──
 * Package A (A2) owns this file. The plan moved to G's features/plan.tsx: A2
 * builds no private plan (review F-7). A keeps its screens in files it loads
 * lazily (review F-8): "ההתקדמות שלי" is components/Progress.tsx; the rows on
 * "שלי" (MeRows) and the marathons card on "יחד" (MarathonsCard) are in
 * components/ProgressRows.tsx, which only those two lazy screens import, so
 * neither they nor shared/study/progress.ts sit in the entry chunk; the rows
 * read one count call (lib/progress.ts, itself loaded lazily).
 * Yoad's decision 1 (17 Nov 2026): everything here is the device's member's,
 * with no account. */

/** "ההתקדמות שלי" (?v=progress; progress-pulse.html s1). */
export const ProgressScreen = lazy(() => import("../components/Progress"));

/** The exam-eve view (?v=eve&l=; A2, phase 3). */
export const EveScreen = lazy(() => import("../components/EveScreen"));

/** Marathons (?v=marathon: the list, m one marathon, new / edit; section P's).
 *  Wave 5's package G built them with the group's plan, whose days they are. */
export const MarathonScreen = lazy(() => import("../components/Marathon"));

/** The live banner's marathon line (lowest priority), or null. */
export function MarathonBannerLine(_p: { ctx: Ctx; route: Route }) {
  return null;
}

/** A2's additions to the lecture ("להמשיך מהמקום שבו עצרת"). */
export function useLectureA(_lc: LectureCtx): LectureExt {
  return {};
}
