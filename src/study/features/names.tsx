import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import ErrorBoundary from "../components/ErrorBoundary";
import { flags } from "../lib/flags";
import { healthOnce, namesKnownOn, rememberNames } from "../lib/personalCode";
import { retryImport } from "../lib/staleChunk";
import type { Ctx } from "./types";

/* ── Names' slot: "בוחרים את השם" (docs/study/names.md, section I 2,
 * VITE_STUDY_NAMES). In the entry chunk: whether names are on (the flag and
 * health's "names") and wrappers that are null until they are; the screens
 * and the calls load lazily (components/NamesParts.tsx, lib/names.ts).
 * Without the flag nothing here asks anything. ── */

let asked: Promise<boolean> | null = null;

/** Asked once a session (health is the code's ask too); again when health
 *  did not answer, meanwhile what this session heard before. Once on, this
 *  device's own id is made (lib/names.ts deviceId). */
export function namesOn(): Promise<boolean> {
  if (!flags.names) return Promise.resolve(false);
  asked ??= healthOnce().then((h) => {
    if (!h) asked = null;
    const on = h ? h.names === true : namesKnownOn();
    if (h) rememberNames(on);
    if (on) void import("../lib/names").then((m) => m.deviceId()).catch(() => undefined);
    return on;
  });
  return asked;
}

/** namesOn() in a screen: null until known (with the flag). */
export function useNamesOn(): boolean | null {
  const [on, setOn] = useState<boolean | null>(flags.names ? null : false);
  useEffect(() => {
    let alive = true;
    if (flags.names) void namesOn().then((o) => alive && setOn(o));
    return () => {
      alive = false;
    };
  }, []);
  return on;
}

/** A part of NamesParts, once names are on, in its own boundary. */
function part<P extends object>(name: keyof typeof import("../components/NamesParts")): ComponentType<P> {
  const C = lazy(retryImport(() => import("../components/NamesParts").then((m) => ({ default: m[name] as unknown as ComponentType<P> })))) as unknown as ComponentType<P>;
  return function Part(props: P) {
    return useNamesOn() ? (
      <ErrorBoundary reset={`names-${name}`} fallback="none">
        <Suspense fallback={null}>
          <C {...props} />
        </Suspense>
      </ErrorBoundary>
    ) : null;
  };
}

/** Takes in the member a name brought (StudyApp's, as the code's). */
export type NamesIn = (r: { userId: string; same: boolean }) => Promise<void>;

/** The join screen's names: the group's link when the address has none, the pad. */
export const NamesPanel = part<{ code: string; pick?: string; onIn: NamesIn; onCode?: (code: string) => void }>("NamesPanel");
/** "היום" (the library until Today): an owner's prompt for a lock, or the newest notice. */
export const NamesBanner = part<{ ctx: Ctx }>("NamesBanner");
/** "שלי": the lock and the notices. */
export const NamesMeCard = part<{ ctx: Ctx }>("NamesMeCard");
/** The iPhone's first step to the home screen (and another app's browser): the group's link. */
export const NamesInstallStep = part<{ groupId: string; icon?: boolean }>("NamesInstallStep");
