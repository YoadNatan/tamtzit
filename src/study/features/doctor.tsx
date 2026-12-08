import { lazy, Suspense, type ReactNode } from "react";
import { Icon } from "../components/Icon";
import { retryImport } from "../lib/staleChunk";
import type { DoctorOpen } from "../lib/doctor";
import type { Route } from "../lib/route";
import type { Ctx } from "./types";

/* ── הדוקטור's slot (docs/study/doctor.md; VITE_STUDY_DOCTOR, section DR) ──
 * The only module of package DR in the study entry chunk (capped by
 * tools/study-bundle.mjs): no data, one word. The shell mounts DoctorSlot
 * behind the flag, which loads components/DoctorHost.tsx lazily: the button
 * on every screen where it covers nothing, and the chat itself (a lazy chunk
 * of its own, with its words, its data and its styles). openDoctor is how
 * every entry point opens it (the lecture's chip and paragraphs, the
 * library's ask bar, the course page, "לדבר על זה", the mistakes): ids
 * only, never content. Without the flag nothing renders, and nothing calls
 * openDoctor. */

let ear: ((o: DoctorOpen) => void) | null = null;
let waiting: DoctorOpen | null = null;

/** Opens הדוקטור over the screen (a request before the host loaded waits for it). */
export function openDoctor(o: DoctorOpen = {}): void {
  if (ear) ear(o);
  else waiting = o;
}

/** The host's ear: a request that came first is handed over at once. */
export function listen(f: (o: DoctorOpen) => void): () => void {
  ear = f;
  if (waiting) f(waiting);
  waiting = null;
  return () => {
    if (ear === f) ear = null;
  };
}

/** "הדוקטור" with the sparkle: opens it with what the button is about. */
export function DoctorButton({ open, className = "a-btn small", children = "הדוקטור" }: { open: DoctorOpen; className?: string; children?: ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => openDoctor(open)}>
      <Icon name="spark" size={14} />
      {children}
    </button>
  );
}

const Host = lazy(retryImport(() => import("../components/DoctorHost")));

/** In the shell, on every screen (behind flags.doctor): the button and the chat. */
export function DoctorSlot({ route, ctx }: { route: Route; ctx: Ctx }) {
  return (
    <Suspense fallback={null}>
      <Host route={route} ctx={ctx} />
    </Suspense>
  );
}
