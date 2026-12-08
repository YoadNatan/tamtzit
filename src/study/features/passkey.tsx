import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import ErrorBoundary from "../components/ErrorBoundary";
import { flags } from "../lib/flags";
import { healthOnce, passkeyKnown, rememberPasskey } from "../lib/personalCode";
import type { Ctx, Say } from "./types";

/* ── Passkeys' slot: "כניסה עם Face ID" (docs/study/passkey.md, section I 2,
 * VITE_STUDY_PASSKEYS). In the entry chunk: whether passkeys work here and
 * wrappers that are null until they do; the screens, the ceremonies and
 * @simplewebauthn/browser load lazily (components/PasskeyParts.tsx). Without
 * the flag nothing here asks anything. ── */

export type PasskeyCan = {
  /** The flag and health's "passkeys": the code's prompts step aside. */
  on: boolean;
  /** The device's own authenticator can save one. */
  save: boolean;
  /** It can sign in with one: its own, or a phone's nearby. */
  signIn: boolean;
  /** passkeyMethod's name for it. */
  label: string;
};
const OFF: PasskeyCan = { on: false, save: false, signIn: false, label: "" };

let asked: Promise<PasskeyCan> | null = null;

/** Asked once a session (health is the code's ask too); again when health
 *  did not answer, meanwhile what this session heard before. The device's
 *  side (lib/passkeyDevice.ts) loads only once passkeys are on. */
export function passkeyCan(): Promise<PasskeyCan> {
  if (!flags.passkeys) return Promise.resolve(OFF);
  asked ??= healthOnce().then(async (h) => {
    if (!h) asked = null;
    let can = OFF;
    if (h ? h.passkeys === true : passkeyKnown()) {
      const d = await import("../lib/passkeyDevice").then((m) => m.passkeyDevice()).catch(() => OFF);
      can = { ...d, on: true };
    }
    if (h) rememberPasskey(can.signIn ? can.label : "");
    return can;
  });
  return asked;
}

/** passkeyCan() in a screen: null until known (with the flag). */
export function usePasskeys(): PasskeyCan | null {
  const [can, setCan] = useState<PasskeyCan | null>(flags.passkeys ? null : OFF);
  useEffect(() => {
    let alive = true;
    if (flags.passkeys) void passkeyCan().then((c) => alive && setCan(c));
    return () => {
      alive = false;
    };
  }, []);
  return can;
}

/** A part of PasskeyParts where the device can (`need`), in its own boundary. */
function part<P extends object>(name: keyof typeof import("../components/PasskeyParts"), need: "save" | "signIn"): ComponentType<P> {
  type Q = ComponentType<P & { can: PasskeyCan }>;
  const C = lazy(() => import("../components/PasskeyParts").then((m) => ({ default: m[name] as unknown as Q }))) as unknown as Q;
  return function Part(props: P) {
    const can = usePasskeys();
    return can?.[need] ? (
      <ErrorBoundary reset={`passkey-${name}`} fallback="none">
        <Suspense fallback={null}>
          <C {...props} can={can} />
        </Suspense>
      </ErrorBoundary>
    ) : null;
  };
}

/** Takes in the member a passkey brought (StudyApp's, as the code's). */
export type PasskeyIn = (r: { userId: string; same: boolean }) => Promise<void>;

/** "כבר בקבוצה? כניסה עם Face ID": the join screen and the home-screen app. */
export const PasskeyJoin = part<{ onIn: PasskeyIn; primary?: boolean; compact?: boolean }>("JoinPasskey", "signIn");
/** "לשמור כניסה עם Face ID?" on "היום" (the library until Today). */
export const PasskeyBanner = part<{ ctx: Ctx }>("PasskeyBanner", "save");
/** The same, as a light sheet right after joining (AccountLayer's "new"; `always`: asked for). */
export const PasskeyAsk = part<{ userId: string; always?: boolean; onClose: () => void }>("PasskeyAsk", "save");
/** "שלי": saved or not, and removing it. */
export const PasskeyCard = part<{ ctx: Ctx }>("PasskeyCard", "save");
/** The iPhone's first step to the home screen. */
export const PasskeyInstallStep = part<{ userId: string; say: Say }>("PasskeyInstallStep", "save");
