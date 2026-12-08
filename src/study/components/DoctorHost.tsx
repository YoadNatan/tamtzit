import { lazy, Suspense, useEffect, useState } from "react";
import { listen } from "../features/doctor";
import type { Ctx } from "../features/types";
import type { DoctorOpen } from "../lib/doctor";
import { fabHidden, routeChips } from "../lib/doctorPlace";
import type { Route } from "../lib/route";
import { retryImport } from "../lib/staleChunk";
import { Icon } from "./Icon";
import "../styles/doctor.css";

/* ── הדוקטור's host (docs/study/doctor.md): the button, and the chat when open ──
 * Loaded by the slot (features/doctor.tsx) when VITE_STUDY_DOCTOR is on. The
 * button ("הדוקטור", with the sparkle) floats at the bottom corner, above
 * the tab bar and any bottom bar, inside the safe area; body.dr-fab-on gives
 * the screen room under it, so it never covers the last row or a primary
 * button. It stays off where it would cover answering or a clock
 * (lib/doctorPlace.ts fabHidden). A tap opens the chat with what is on the
 * screen (routeChips); the chat is a lazy chunk of its own. A request that
 * comes while the chat is open is dropped: the open chat stays. */

const Screen = lazy(retryImport(() => import("./DoctorScreen")));

export default function DoctorHost({ route, ctx }: { route: Route; ctx: Ctx }) {
  const [open, setOpen] = useState<DoctorOpen | null>(null);
  useEffect(() => listen((o) => setOpen((x) => x ?? o)), []);
  const fab = !fabHidden(route);
  useEffect(() => {
    document.body.classList.toggle("dr-fab-on", fab);
    return () => document.body.classList.remove("dr-fab-on");
  }, [fab]);
  return (
    <>
      {fab ? (
        <button type="button" className="dr-fab" onClick={() => setOpen({ chips: routeChips(route) })}>
          <Icon name="spark" size={18} />
          <span>הדוקטור</span>
        </button>
      ) : null}
      {open ? (
        <Suspense
          fallback={
            <div className="dr-backdrop">
              <p className="a-muted loading dr-wait">טוען…</p>
            </div>
          }
        >
          <Screen ctx={ctx} open={open} onClose={() => setOpen(null)} />
        </Suspense>
      ) : null}
    </>
  );
}
