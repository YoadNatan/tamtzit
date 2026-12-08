import { useEffect, useRef, useState } from "react";
import type { PasskeyCan, PasskeyIn } from "../features/passkey";
import type { Ctx, Say } from "../features/types";
import { passkeySignIn, passkeyStatus, prepareSave, prepareSignIn, removePasskeys, savePasskey, signalAccepted, type PasskeyStatus } from "../lib/passkey";
import { laterNow, passkeyChanged, passkeyFailText, PASSKEY_CHANGED, PK, promptDue, savedHere } from "../lib/passkeyPure";
import { Sheet } from "./Shell";
import "../styles/passkey.css";

/* ── "כניסה עם Face ID"'s screens (docs/study/passkey.md) ──
 * Loaded lazily by features/passkey.tsx, each only where the device can
 * (`can`): the join screen's and the home-screen app's way back, the
 * prompt (on "היום" or the library, and as a light sheet right after
 * joining), the card on "שלי" and the iPhone's first step to the home
 * screen. The device's own sheet does the rest (Face ID, Touch ID, …). */

/** Again whenever the member's passkeys change (saved, removed, "אחר כך"). */
function useChanged(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((t) => t + 1);
    window.addEventListener(PASSKEY_CHANGED, on);
    return () => window.removeEventListener(PASSKEY_CHANGED, on);
  }, []);
  return tick;
}

/** Saving a passkey for the member here: `done` gets the line to say (the
 *  saved one, or the failure's; nothing when the device's sheet was closed). */
function useSave(m: string, done: (line: string, saved: boolean) => void) {
  const [busy, setBusy] = useState(false);
  const save = () => {
    setBusy(true);
    savePasskey()
      .then((r) => done(r === "already" ? PK.already(m) : PK.saved(m), true))
      .catch((e: unknown) => {
        const line = passkeyFailText(e instanceof Error ? e.message : "", m);
        if (line) done(line, false);
      })
      .finally(() => setBusy(false));
  };
  return { busy, save };
}

/** "8.12, 14:02", Israel time. */
function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const [, mo, day] = d.toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" }).split("-");
  const time = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hour12: false });
  return `${Number(day)}.${Number(mo)}, ${time}`;
}

/** "כבר בקבוצה? כניסה עם Face ID": the device offers the passkeys it has
 *  for this site, and the member it brings comes in (StudyApp's `onIn`).
 *  None, or the sheet closed (the browser does not tell them apart): one
 *  line on where it was saved and who can help. */
export function JoinPasskey({ can, onIn, primary = false, compact = false }: { can: PasskeyCan; onIn: PasskeyIn; primary?: boolean; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<{ text: string; miss: boolean } | null>(null);
  const go = async () => {
    setBusy(true);
    setLine(null);
    try {
      await onIn(await passkeySignIn());
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setLine({ text: passkeyFailText(code, can.label, true), miss: code === "cancelled" || code === "unknown passkey" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`pk-join${compact ? " compact" : ""}`}>
      <button
        type="button"
        className={compact ? "a-link pk-join-link" : `a-btn wide pk-join-btn${primary ? " primary" : ""}`}
        disabled={busy}
        onPointerDown={prepareSignIn}
        onClick={() => void go()}
      >
        {busy ? PK.busy : PK.signIn(can.label)}
      </button>
      {line ? (
        <p className={line.miss ? "a-small pk-miss" : "a-error"} role={line.miss ? "status" : "alert"}>
          {line.text}
        </p>
      ) : null}
    </div>
  );
}

/** "לשמור כניסה עם Face ID?" above "היום" (the library until Today): until
 *  saved on this device; "אחר כך" hides it for 14 days. */
export function PasskeyBanner({ can, ctx }: { can: PasskeyCan; ctx: Ctx }) {
  useChanged();
  const { busy, save } = useSave(can.label, (line) => ctx.say(line));
  if (!promptDue(ctx.userId)) return null;
  return (
    <div className="a-callout quiet pk-prompt" role="status">
      <span>
        <b>{PK.ask(can.label)}</b> {PK.why}
      </span>
      <div className="a-row">
        <button type="button" className="a-btn primary small" disabled={busy} onPointerDown={prepareSave} onClick={save}>
          {busy ? PK.busy : PK.save}
        </button>
        <button
          type="button"
          className="a-btn ghost small"
          onClick={() => {
            laterNow(ctx.userId);
            passkeyChanged();
          }}
        >
          {PK.later}
        </button>
      </div>
    </div>
  );
}

/** The same question as a light sheet, right after joining or opening a
 *  group (in the personal code's place). Saved here, or put off: none,
 *  unless the member asked (`always`: the sign-out's "לשמור כניסה"). */
export function PasskeyAsk({ can, userId, always = false, onClose }: { can: PasskeyCan; userId: string; always?: boolean; onClose: () => void }) {
  const [due] = useState(() => always || promptDue(userId));
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const { busy, save } = useSave(can.label, (line, saved) => (saved ? setDone(line) : setError(line)));
  useEffect(() => {
    if (!due) onClose();
  }, [due, onClose]);
  if (!due) return null;
  return (
    <Sheet label={PK.ask(can.label)} className="pk-sheet" head={<h2>{PK.ask(can.label)}</h2>} onClose={onClose}>
      {(sheet) => (
        <div className="a-stack pk-body">
          <p className="a-para">{PK.why}</p>
          {done ? (
            <p className="a-callout quiet pk-done" role="status">
              {done}
            </p>
          ) : null}
          {error ? (
            <p className="a-error" role="alert">
              {error}
            </p>
          ) : null}
          {done ? (
            <button type="button" className="a-btn primary wide" onClick={sheet.close}>
              {PK.onward}
            </button>
          ) : (
            <div className="a-row">
              <button
                type="button"
                className="a-btn primary"
                disabled={busy}
                onPointerDown={prepareSave}
                onClick={() => {
                  setError("");
                  save();
                }}
              >
                {busy ? PK.busy : PK.save}
              </button>
              <button
                type="button"
                className="a-btn ghost"
                onClick={() => {
                  laterNow(userId);
                  passkeyChanged();
                  sheet.close();
                }}
              >
                {PK.later}
              </button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** A confirm under what it is about, focus on "ביטול". */
function ConfirmLine({ text, act, busy, onAct, onCancel }: { text: string; act: string; busy: boolean; onAct: () => void; onCancel: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest" });
    box.current?.querySelector<HTMLButtonElement>(".confirm-cancel")?.focus({ preventScroll: true });
  }, [text]);
  return (
    <div ref={box} className="a-callout warn confirm" role="alert">
      <span>{text}</span>
      <div className="a-row">
        <button type="button" className="a-btn danger" disabled={busy} onClick={onAct}>
          {act}
        </button>
        <button type="button" className="a-btn ghost confirm-cancel" onClick={onCancel}>
          {PK.cancel}
        </button>
      </div>
    </div>
  );
}

/** "כניסה עם Face ID" on "שלי": saved or not (the server's word, for this
 *  site), saving it on this device too, and removing it everywhere. */
export function PasskeyCard({ can, ctx }: { can: PasskeyCan; ctx: Ctx }) {
  const tick = useChanged();
  const m = can.label;
  const [status, setStatus] = useState<PasskeyStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const { busy: saving, save } = useSave(m, (line) => ctx.say(line));
  useEffect(() => {
    let alive = true;
    passkeyStatus()
      .then((s) => {
        if (!alive) return;
        setStatus(s);
        setFailed(false);
        // Passkeys removed elsewhere stop being offered here (best effort).
        if (s.count > 0) signalAccepted(s);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [tick]);
  const remove = () => {
    setBusy(true);
    removePasskeys(ctx.userId, status?.handle ?? null)
      .then(() => {
        setAsk(false);
        ctx.say(PK.removed(m));
      })
      .catch((e: unknown) => ctx.say(passkeyFailText(e instanceof Error ? e.message : "", m)))
      .finally(() => setBusy(false));
  };
  if (failed && !status) return null;
  const here = savedHere(ctx.userId);
  return (
    <section className="a-stack pk-card-wrap" aria-labelledby="pk-h">
      <div className="a-sec">
        <h2 id="pk-h">{PK.title(m)}</h2>
      </div>
      <div className="a-card flat a-stack pk-card">
        {!status ? (
          <p className="a-muted" role="status">
            טוען…
          </p>
        ) : status.count > 0 ? (
          <>
            <p className="pk-on">
              {PK.on(m)} <span aria-hidden="true">✓</span>
            </p>
            {status.used_at ? <p className="a-small a-muted pk-used">{PK.used(when(status.used_at))}</p> : null}
            <div className="a-row pk-actions">
              {here ? null : (
                <button type="button" className="a-btn" disabled={saving} onPointerDown={prepareSave} onClick={save}>
                  {saving ? PK.busy : PK.alsoHere}
                </button>
              )}
              <button type="button" className="a-btn ghost" onClick={() => setAsk(true)}>
                {PK.remove}
              </button>
            </div>
            {ask ? <ConfirmLine text={PK.removeAsk(m)} act={PK.remove} busy={busy} onAct={remove} onCancel={() => setAsk(false)} /> : null}
          </>
        ) : (
          <>
            <p className="a-small a-muted">{PK.why}</p>
            <button type="button" className="a-btn primary" disabled={saving} onPointerDown={prepareSave} onClick={save}>
              {saving ? PK.busy : PK.off(m)}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/** The iPhone's first step to the home screen (InstallScreen): the icon
 *  starts without this sign-in (its storage is its own), and the passkey
 *  brings the member back there with one tap. */
export function PasskeyInstallStep({ can, userId, say }: { can: PasskeyCan; userId: string; say: Say }) {
  useChanged();
  const { busy, save } = useSave(can.label, (line) => say(line));
  return (
    <section className="a-card inst-step inst-pk-step">
      <h2 className="a-h2 inst-step-h">{PK.installTitle(can.label)}</h2>
      {savedHere(userId) ? (
        <p className="pk-on" role="status">
          {PK.installDone(can.label)}
        </p>
      ) : (
        <>
          <p className="a-small a-muted">{PK.installLine(can.label)}</p>
          <button type="button" className="a-btn primary wide" disabled={busy} onPointerDown={prepareSave} onClick={save}>
            {busy ? PK.busy : PK.off(can.label)}
          </button>
        </>
      )}
    </section>
  );
}
