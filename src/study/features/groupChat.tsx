import { lazy, Suspense } from "react";
import { flags } from "../lib/flags";
import { retryImport } from "../lib/staleChunk";
import type { LectureCtx, LectureExt } from "./types";

/* ── Package GC's slot: the group's chat (docs/study/group-chat.md) ──
 * The entry carries only these lines (tools/study-bundle.mjs: GC). With
 * flags.groupChat the lecture's row of actions gets ״צ׳אט״ (its channel,
 * with its unread count), lazy from components/GroupChatParts.tsx, which
 * renders nothing until health says section GC 1. ״יחד״'s card and the
 * channel itself (?v=group&c=) are Group.tsx's, already lazy; ״לצטט בצ׳אט״
 * is the paragraph's sheet's. Without the flag: nothing. */

const Chip = lazy(retryImport(() => import("../components/GroupChatParts").then((m) => ({ default: m.LectureChat }))));

export function useLectureGC(lc: LectureCtx): LectureExt {
  if (!flags.groupChat) return {};
  return {
    chips: (
      <Suspense fallback={null}>
        <Chip lc={lc} />
      </Suspense>
    ),
  };
}
