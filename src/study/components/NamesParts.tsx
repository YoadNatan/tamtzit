import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { namesOn, type NamesIn } from "../features/names";
import type { Ctx, Say } from "../features/types";
import { groupCode } from "../lib/api";
import { dropHand, pointManifest, readHand } from "../lib/iconHand";
import { copyText, standalone } from "../lib/personalCode";
import { APP_PATH, routeUrl, shareUrl } from "../lib/route";
import {
  adoptDevice,
  cutOthers,
  listNames,
  markSeen,
  nameNotices,
  nameStatus,
  NAMES_CHANGED,
  NamesError,
  seenOf,
  setNameLock,
  signInByName,
  type NameRow,
  type NameStatus,
} from "../lib/names";
import { deviceName, groupCodeFrom, namesFail, NM, unanswered, whenText, type NameNotice } from "../lib/namesPure";
import { Loading, Sheet } from "./Shell";
import "../styles/names.css";

/* ── "בוחרים את השם"'s screens (docs/study/names.md) ──
 * Loaded lazily by features/names.tsx once names are on: the join
 * screen's names (with the group's link pasted when the address has none,
 * and the pad of a locked name), the card on "היום" (an owner's prompt for
 * a lock, or the newest notice from another device with "זה אני" and
 * "לנתק"), the card on "שלי" (the lock, the last sign-in elsewhere,
 * "לנתק"), the lock's sheet, the lab's gate and the iPhone's first step to
 * the home screen. Me.tsx and ModelsScreen.tsx load LockSheet and LabGate
 * from here lazily themselves. */

const codeOf = (e: unknown) => (e instanceof Error ? e.message : "");
const leftOf = (e: unknown) => (e instanceof NamesError ? e.left : undefined);

/** Again whenever the lock or the answered notices change. */
function useChanged(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((t) => t + 1);
    window.addEventListener(NAMES_CHANGED, on);
    return () => window.removeEventListener(NAMES_CHANGED, on);
  }, []);
  return tick;
}

/** A lock, beside a name that has one (decorative: the words say it). */
function LockIcon() {
  return (
    <svg className="nm-lock-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

/* ── The pad: 4 digits, sent as the 4th is pressed ── */

type PadError = { text: string; n: number; held?: boolean };

/** Four dots and a phone's keypad (left to right, as every phone's), the
 *  keyboard's digits too. `onDone` gets the 4 digits; the dots clear when
 *  it settles. A failure (`error.n` counts them) shakes the dots. */
function LockPad({ title, error, busy = false, onDone }: { title?: string; error?: PadError | null; busy?: boolean; onDone: (digits: string) => unknown }) {
  const [digits, setDigits] = useState("");
  const sending = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;
  const off = busy || Boolean(error?.held);
  const offRef = useRef(off);
  offRef.current = off;
  const press = (d: string) => {
    if (offRef.current || sending.current) return;
    setDigits((p) => (p.length < 4 ? p + d : p));
  };
  const del = () => {
    if (!sending.current) setDigits((p) => p.slice(0, -1));
  };
  useEffect(() => {
    if (digits.length !== 4 || sending.current) return;
    sending.current = true;
    void Promise.resolve()
      .then(() => done.current(digits))
      .catch(() => undefined)
      .finally(() => {
        sending.current = false;
        setDigits("");
      });
  }, [digits]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        press(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        del();
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  return (
    <div className="nm-pad">
      {title ? (
        <h2 className="a-h2 nm-pad-title nm-focus" tabIndex={-1}>
          {title}
        </h2>
      ) : null}
      <div key={error?.n ?? 0} className={`nm-dots${error ? " shake" : ""}`} role="img" aria-label={`${NM.padLabel}. ${NM.padTyped(digits.length)}`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i < digits.length ? "on" : ""} />
        ))}
      </div>
      <p className={`nm-pad-line${error ? " a-error" : ""}`} role="alert">
        {error?.text ?? ""}
      </p>
      <div className="nm-keys" dir="ltr" role="group" aria-label={NM.padLabel}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" className="a-btn nm-key" disabled={off} onClick={() => press(d)}>
            {d}
          </button>
        ))}
        <span aria-hidden="true" />
        <button type="button" className="a-btn nm-key" disabled={off} onClick={() => press("0")}>
          0
        </button>
        <button type="button" className="a-btn ghost nm-key nm-del" disabled={off || !digits} onClick={del} aria-label={NM.padDel}>
          ⌫
        </button>
      </div>
    </div>
  );
}

/* ── The join screen: the group's names ── */

/** The icon's hand is offered once a page: not again once its names were shown. */
let handSeen = false;

/** The names of the group whose link this device has (`code`, the
 *  address's or the form's), else the way to paste it; a tap signs in (the
 *  pad first for a locked name), and StudyApp's `onIn` takes the member
 *  in. `pick`: the name the join form found taken, picked at once. In the
 *  home-screen app, the hand it came with (lib/iconHand.ts) brings its group
 *  and its name, picked at once too, and its browser's device id (the same
 *  phone), taken before that sign-in; the hand is used up then, whatever the
 *  name turns out to need. */
export function NamesPanel({ code: given, pick = "", onIn, onCode }: { code: string; pick?: string; onIn: NamesIn; onCode?: (code: string) => void }) {
  const [hand] = useState(() => (!handSeen && standalone() ? readHand() : null));
  const [code, setCode] = useState<string | null>(() => groupCodeFrom(hand?.code || given));
  const [names, setNames] = useState<NameRow[] | null>(null);
  const [error, setError] = useState("");
  const [paste, setPaste] = useState<"" | "hand" | "other" | "bad">("");
  const [typed, setTyped] = useState("");
  const [pad, setPad] = useState<NameRow | null>(null);
  const [padError, setPadError] = useState<PadError | null>(null);
  const [busy, setBusy] = useState("");
  const picked = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!code) return;
    let alive = true;
    setNames(null);
    listNames(code)
      .then((n) => alive && setNames(n))
      .catch((e: unknown) => {
        if (!alive) return;
        setError(namesFail(codeOf(e)));
        if (codeOf(e) === "group not found") setCode(null); // the way to paste another link
        else setNames([]);
      });
    return () => {
      alive = false;
    };
  }, [code]);

  // The pad and the list take the focus as they come (a screen reader starts there).
  useEffect(() => {
    box.current?.querySelector<HTMLElement>(".nm-focus")?.focus({ preventScroll: true });
  }, [pad]);

  const enter = async (row: NameRow, lock: string | null) => {
    if (!code) return;
    setBusy(row.name);
    try {
      await onIn(await signInByName(code, row.name, lock));
    } catch (e) {
      const c = codeOf(e);
      const fail = (text: string, held = false) => setPadError((p) => ({ text, n: (p?.n ?? 0) + 1, held }));
      if (c === "wrong lock" || c === "held") fail(namesFail(c, leftOf(e)), c === "held");
      else if (c === "lock needed") {
        // The list was older than the lock: the pad, as for any locked name.
        setNames((ns) => ns?.map((n) => (n.name === row.name ? { ...n, lock: true } : n)) ?? ns);
        setPadError(null);
        setPad({ ...row, lock: true });
      } else if (lock) fail(namesFail(c, leftOf(e)));
      else {
        if (c === "owner needs lock") setNames((ns) => ns?.map((n) => (n.name === row.name ? { ...n, owner: true, lock: false } : n)) ?? ns);
        setError(namesFail(c, leftOf(e)));
      }
    } finally {
      setBusy("");
    }
  };

  const act = (row: NameRow) => {
    if (busy || (row.owner && !row.lock)) return;
    setError("");
    if (row.lock) {
      setPadError(null);
      setPad(row);
    } else void enter(row, null);
  };

  // The hand's group is the join form's too (its "הצטרפות").
  useEffect(() => {
    if (!hand) return;
    handSeen = true;
    onCode?.(hand.code);
    // Once, as the panel first comes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The hand's name, while its group's names are the ones shown.
  const mine = hand && code === hand.code ? hand : null;
  const want = pick || (mine?.name ?? "");
  useEffect(() => {
    if (!names || !want || picked.current) return;
    picked.current = true;
    if (mine && !pick) {
      if (mine.device) adoptDevice(mine.device);
      dropHand();
    }
    const row = names.find((n) => n.name.trim().toLowerCase() === want.trim().toLowerCase());
    if (row) act(row);
    // Once, when the names first come.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names, want]);

  const choose = (c: string) => {
    setError("");
    setPaste("");
    setCode(c);
    onCode?.(c);
  };
  const readClip = async () => {
    let text = "";
    try {
      text = (await navigator.clipboard?.readText?.()) ?? "";
    } catch {
      text = "";
    }
    const c = groupCodeFrom(text);
    if (c) return choose(c);
    setError("");
    setPaste(text.trim() ? "other" : "hand");
    setTimeout(() => field.current?.focus(), 0);
  };
  const submitTyped = (e: FormEvent) => {
    e.preventDefault();
    const c = groupCodeFrom(typed);
    if (c) choose(c);
    else setPaste("bad");
  };

  if (pad)
    return (
      <div ref={box} className="nm-panel">
        <button
          type="button"
          className="a-link nm-back"
          disabled={Boolean(busy)}
          onClick={() => {
            setPad(null);
            setPadError(null);
          }}
        >
          {NM.padBack}
        </button>
        <LockPad title={NM.padTitle(pad.name)} error={padError} busy={Boolean(busy)} onDone={(d) => enter(pad, d)} />
        <p className="a-small a-muted nm-forgot">{NM.forgot}</p>
      </div>
    );

  if (!code)
    return (
      <div ref={box} className="nm-panel">
        <h2 className="a-h2 nm-focus" tabIndex={-1}>
          {NM.title}
        </h2>
        {error ? (
          <p className="a-error" role="alert">
            {error}
          </p>
        ) : (
          <p className="a-small a-muted">{NM.pasteLine}</p>
        )}
        <button type="button" className="a-btn primary wide nm-paste" onClick={() => void readClip()}>
          {NM.paste}
        </button>
        {paste ? (
          <form className="a-stack nm-field" onSubmit={submitTyped}>
            <p className="a-small" role="status">
              {paste === "other" ? NM.pasteOther : paste === "bad" ? NM.fieldBad : NM.pasteHand}
            </p>
            <label className="a-field">
              <span>{NM.field}</span>
              <input
                ref={field}
                className="a-input"
                dir="ltr"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                maxLength={300}
              />
            </label>
            <button className="a-btn">{NM.go}</button>
          </form>
        ) : null}
      </div>
    );

  return (
    <div ref={box} className="nm-panel">
      <h2 className="a-h2 nm-focus" tabIndex={-1}>
        {NM.title}
      </h2>
      {error ? (
        <p className="a-error" role="alert">
          {error}
        </p>
      ) : null}
      {!names ? (
        <p className="a-muted" role="status">
          טוען…
        </p>
      ) : names.length === 0 ? (
        error ? null : <p className="a-muted">{NM.empty}</p>
      ) : (
        <ul className="nm-names">
          {names.map((n, i) => {
            const off = n.owner && !n.lock;
            return (
              <li key={n.name}>
                <button
                  type="button"
                  className="a-btn nm-name"
                  disabled={off || Boolean(busy)}
                  aria-describedby={off ? `nm-own-${i}` : undefined}
                  onClick={() => act(n)}
                >
                  <bdi className="nm-name-t">{n.name}</bdi>
                  {n.lock ? (
                    <>
                      <LockIcon />
                      <span className="sr-only">{NM.withLock}</span>
                    </>
                  ) : null}
                </button>
                {off ? (
                  <span className="a-small a-muted nm-own" id={`nm-own-${i}`}>
                    {NM.ownerNeeds}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {busy ? (
        <p className="a-small" role="status">
          {NM.signingIn(busy)}
        </p>
      ) : null}
    </div>
  );
}

/* ── The lock: setting, changing, removing (a sheet) ── */

type Mode = "set" | "change" | "remove";
type Step = "current" | "new" | "again";

/** The steps a mode asks, one pad each: the lock there is (to change or
 *  remove it), the new one, and the new one again. */
export function LockSheet({ mode, say, onClose }: { mode: Mode; say: Say; onClose: () => void }) {
  const steps: Step[] = mode === "set" ? ["new", "again"] : mode === "change" ? ["current", "new", "again"] : ["current"];
  const [i, setI] = useState(0);
  const current = useRef("");
  const first = useRef("");
  const [error, setError] = useState<PadError | null>(null);
  const [busy, setBusy] = useState(false);
  const step = steps[i];
  const title = step === "new" ? NM.stepNew : step === "again" ? NM.stepAgain : NM.stepCurrent;
  const fail = (text: string, held = false) => setError((p) => ({ text, n: (p?.n ?? 0) + 1, held }));

  const save = async (next: string | null, close: () => void) => {
    setBusy(true);
    try {
      await setNameLock(mode === "set" ? null : current.current, next);
      say(mode === "remove" ? NM.removed : mode === "change" ? NM.changed : NM.saved);
      close();
    } catch (e) {
      const c = codeOf(e);
      if (c === "wrong lock") {
        current.current = "";
        first.current = "";
        setI(0);
      }
      fail(namesFail(c, leftOf(e), true), c === "held");
    } finally {
      setBusy(false);
    }
  };

  const done = async (d: string, close: () => void) => {
    if (step === "current") {
      current.current = d;
      if (mode === "remove") return save(null, close);
      setError(null);
      setI(i + 1);
    } else if (step === "new") {
      first.current = d;
      setError(null);
      setI(i + 1);
    } else if (d !== first.current) {
      first.current = "";
      setI(steps.indexOf("new"));
      fail(NM.mismatch);
    } else return save(d, close);
  };

  return (
    <Sheet label={NM.padLabel} className="nm-sheet" head={<h2>{title}</h2>} onClose={onClose}>
      {(sheet) => (
        <div className="a-stack nm-sheet-body">
          {step === "new" ? <p className="a-small a-muted">{NM.newHint}</p> : mode === "remove" ? <p className="a-small a-muted">{NM.removeLine}</p> : null}
          <LockPad key={step} error={error} busy={busy} onDone={(d) => done(d, sheet.close)} />
          {step === "current" ? <p className="a-small a-muted nm-forgot">{NM.forgot}</p> : null}
        </div>
      )}
    </Sheet>
  );
}

/* ── Signed in: the status and the notices ── */

/** The member's status and notices, again whenever they change; `seen`
 *  is the newest notice this device answered. */
function useNames(userId: string) {
  const tick = useChanged();
  const [status, setStatus] = useState<NameStatus | null>(null);
  const [notices, setNotices] = useState<NameNotice[]>([]);
  const [seen, setSeen] = useState(() => seenOf(userId));
  useEffect(() => {
    let alive = true;
    setSeen(seenOf(userId));
    nameStatus()
      .then((s) => alive && setStatus(s))
      .catch(() => undefined);
    nameNotices()
      .then((n) => alive && setNotices(n))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId, tick]);
  return { status, notices, fresh: unanswered(notices, seen) };
}

/** The newest notice this device has not answered: "זה אני" answers it
 *  (and the ones before it); "לנתק", after its confirm, ends every other
 *  session and offers the lock (`onLock`). */
function NoticeCard({ ctx, fresh, status, onLock }: { ctx: Ctx; fresh: NameNotice[]; status: NameStatus; onLock: (m: Mode) => void }) {
  const n = fresh[0];
  const [step, setStep] = useState<"" | "ask" | "offer">("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (step === "ask") box.current?.querySelector<HTMLButtonElement>(".confirm-cancel")?.focus({ preventScroll: true });
    if (step === "offer") box.current?.querySelector<HTMLButtonElement>(".nm-offer-btn")?.focus({ preventScroll: true });
  }, [step]);
  const answer = () => markSeen(ctx.userId, n.id);
  const cut = async () => {
    setBusy(true);
    try {
      await cutOthers();
      ctx.say(NM.cutDone);
      setStep("offer");
    } catch {
      ctx.say(NM.cutFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div ref={box} className="a-callout warn nm-notice" role="status">
      <b>{n.kind === "wrong" ? NM.wrongTry : NM.signedIn}</b>
      <span className="a-small nm-when">
        {deviceName(n.label)} · {whenText(n.at)}
      </span>
      {fresh.length > 1 ? <span className="a-small">{NM.more(fresh.length - 1)}</span> : null}
      {step === "offer" ? (
        <>
          <span>{status.lock ? NM.offerChange : NM.offerAdd}</span>
          <div className="a-row">
            <button
              type="button"
              className="a-btn small nm-offer-btn"
              onClick={() => {
                answer();
                onLock(status.lock ? "change" : "set");
              }}
            >
              {status.lock ? NM.changeLock : NM.addLock}
            </button>
            <button type="button" className="a-btn ghost small" onClick={answer}>
              {NM.notNow}
            </button>
          </div>
        </>
      ) : step === "ask" ? (
        <>
          <span>{NM.cutAsk}</span>
          <div className="a-row">
            <button type="button" className="a-btn danger small" disabled={busy} onClick={() => void cut()}>
              {busy ? "רגע…" : NM.cut}
            </button>
            <button type="button" className="a-btn ghost small confirm-cancel" disabled={busy} onClick={() => setStep("")}>
              {NM.cancel}
            </button>
          </div>
        </>
      ) : (
        <div className="a-row">
          <button type="button" className="a-btn small" onClick={answer}>
            {NM.me}
          </button>
          <button type="button" className="a-btn danger small" onClick={() => setStep("ask")}>
            {NM.cut}
          </button>
        </div>
      )}
    </div>
  );
}

/** "היום" (the library until Today): an owner without a lock is asked to
 *  set one (no "later": their name is closed to other devices until then);
 *  otherwise the newest notice from another device, until answered here. */
export function NamesBanner({ ctx }: { ctx: Ctx }) {
  const { status, fresh } = useNames(ctx.userId);
  const [lock, setLock] = useState<Mode | null>(null);
  const sheet = lock ? <LockSheet mode={lock} say={ctx.say} onClose={() => setLock(null)} /> : null;
  if (!status?.on) return sheet;
  if (status.owner && !status.lock)
    return (
      <>
        <div className="a-callout warn nm-owner" role="status">
          <b>{NM.ownerTitle}</b>
          <span>{NM.ownerLine}</span>
          <div className="a-row">
            <button type="button" className="a-btn primary small" onClick={() => setLock("set")}>
              {NM.setLock}
            </button>
          </div>
        </div>
        {sheet}
      </>
    );
  return (
    <>
      {fresh.length ? <NoticeCard ctx={ctx} fresh={fresh} status={status} onLock={setLock} /> : null}
      {sheet}
    </>
  );
}

/** "שלי": the lock (adding, changing, removing; an owner's cannot be
 *  removed), the newest notice or the last sign-in from another device,
 *  and "לנתק" for every other device. */
export function NamesMeCard({ ctx }: { ctx: Ctx }) {
  const { status, notices, fresh } = useNames(ctx.userId);
  const [lock, setLock] = useState<Mode | null>(null);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const askBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ask) askBox.current?.querySelector<HTMLButtonElement>(".confirm-cancel")?.focus({ preventScroll: true });
  }, [ask]);
  if (!status?.on) return null;
  const last = notices[0];
  const cutAll = async () => {
    setBusy(true);
    try {
      await cutOthers();
      if (last) markSeen(ctx.userId, last.id);
      ctx.say(NM.cutDone);
      setAsk(false);
    } catch {
      ctx.say(NM.cutFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="a-stack nm-me-wrap" aria-labelledby="nm-me-h">
      <div className="a-sec">
        <h2 id="nm-me-h">{NM.meTitle}</h2>
      </div>
      <div className="a-card flat a-stack nm-me">
        {status.lock ? <p className="nm-on">{NM.meOn}</p> : <p>{status.owner ? NM.ownerLine : NM.meOff}</p>}
        {status.held ? (
          <p className="a-small nm-held" role="status">
            {NM.held}
          </p>
        ) : null}
        <div className="a-row nm-acts">
          {status.lock ? (
            <>
              <button type="button" className="a-btn" disabled={status.held} onClick={() => setLock("change")}>
                {NM.change}
              </button>
              {status.owner ? null : (
                <button type="button" className="a-btn ghost" disabled={status.held} onClick={() => setLock("remove")}>
                  {NM.remove}
                </button>
              )}
            </>
          ) : (
            <button type="button" className={`a-btn${status.owner ? " primary" : ""}`} onClick={() => setLock("set")}>
              {status.owner ? NM.setLock : NM.meAdd}
            </button>
          )}
        </div>
        {status.lock && status.owner ? <p className="a-small a-muted">{NM.meOwnerKeep}</p> : null}
        {fresh.length ? (
          <NoticeCard ctx={ctx} fresh={fresh} status={status} onLock={setLock} />
        ) : last ? (
          <p className="a-small a-muted nm-last">{(last.kind === "wrong" ? NM.lastWrong : NM.lastSignin)(deviceName(last.label), whenText(last.at))}</p>
        ) : null}
        {ask ? (
          <div ref={askBox} className="a-callout warn confirm" role="alert">
            <span>{NM.cutAsk}</span>
            <div className="a-row">
              <button type="button" className="a-btn danger" disabled={busy} onClick={() => void cutAll()}>
                {busy ? "רגע…" : NM.cut}
              </button>
              <button type="button" className="a-btn ghost confirm-cancel" disabled={busy} onClick={() => setAsk(false)}>
                {NM.cancel}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="a-link nm-cut-all" onClick={() => setAsk(true)}>
            {NM.cutAll}
          </button>
        )}
      </div>
      {lock ? <LockSheet mode={lock} say={ctx.say} onClose={() => setLock(null)} /> : null}
    </section>
  );
}

/* ── "השוואת מודלים": an owner's lock first ── */

/** With names on, an owner without a lock gets one line and the way to set
 *  it, in the screen's place (the server refuses the lab's actions until
 *  then: "lock needed"); anyone else, or names off, the screen itself. */
export function LabGate({ ctx, head, children }: { ctx: Ctx; head: ReactNode; children: ReactNode }) {
  const tick = useChanged();
  const [status, setStatus] = useState<NameStatus | "open" | null>(null);
  const [lock, setLock] = useState(false);
  useEffect(() => {
    let alive = true;
    void namesOn()
      .then((on) => (on ? nameStatus() : null))
      .then((s) => alive && setStatus(s?.on ? s : "open"))
      .catch(() => alive && setStatus("open"));
    return () => {
      alive = false;
    };
  }, [tick]);
  if (status === null) return <Loading />;
  if (status === "open" || !status.owner || status.lock) return <>{children}</>;
  return (
    <main className="md-screen nm-lab-screen">
      {head}
      <div className="a-card flat a-stack nm-lab">
        <p>{NM.labLine}</p>
        <button type="button" className="a-btn primary" onClick={() => setLock(true)}>
          {NM.setLock}
        </button>
      </div>
      {lock ? <LockSheet mode="set" say={ctx.say} onClose={() => setLock(false)} /> : null}
    </main>
  );
}

/* ── The iPhone's first step to the home screen ── */

/** The home-screen app, added from this page, opens on the group's names:
 *  the manifest's start_url carries the invite code (server/study/names.ts),
 *  and so does the address (iOS has taken either as the icon's start). The
 *  address goes back when the step leaves, if it is still this one. */
function startOnNames(code: string): () => void {
  pointManifest(code);
  const here = `${APP_PATH}?join=${encodeURIComponent(code)}`;
  const before = location.pathname + location.search;
  if (before !== here) history.replaceState(history.state, "", here + location.hash);
  return () => {
    if (location.pathname + location.search === here) history.replaceState(history.state, "", routeUrl({ v: "install" }));
  };
}

/** "1. מעתיקים את קישור הקבוצה": the icon starts without this sign-in (its
 *  storage is its own), opens on the names when it carries the group, and
 *  takes the pasted link when it does not. `icon`: the icon is added from
 *  this page next (Safari, or another browser on the iPhone). */
export function NamesInstallStep({ groupId, icon = false }: { groupId: string; icon?: boolean }) {
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState<"" | "yes" | "hand">("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let alive = true;
    let undo: (() => void) | null = null;
    groupCode(groupId)
      .then((code) => {
        if (!alive) return;
        if (!code) return setLink("");
        setLink(shareUrl(`?join=${code}`));
        if (icon) undo = startOnNames(code);
      })
      .catch(() => alive && setLink(""));
    return () => {
      alive = false;
      undo?.();
    };
  }, [groupId, icon]);
  const copy = async () => {
    if (!link) return;
    if (await copyText(link)) setCopied("yes");
    else {
      setCopied("hand");
      setTimeout(() => field.current?.select(), 0);
    }
  };
  return (
    <section className="a-card inst-step nm-inst">
      <h2 className="a-h2 inst-step-h">{NM.installTitle}</h2>
      <p className="a-small a-muted">{icon ? NM.installLineIcon : NM.installLineOther}</p>
      {link === null ? (
        <p className="a-small a-muted" role="status">
          טוען…
        </p>
      ) : !link ? (
        <p className="a-error">{NM.installFailed}</p>
      ) : (
        <>
          {copied === "hand" ? (
            <>
              <p className="a-small">{NM.installHand}</p>
              <input ref={field} className="a-input nm-link" dir="ltr" readOnly value={link} aria-label={NM.installLabel} onFocus={(e) => e.currentTarget.select()} />
            </>
          ) : null}
          <button type="button" className={`a-btn wide nm-copy${copied === "yes" ? "" : " primary"}`} onClick={() => void copy()}>
            {copied === "yes" ? NM.installCopied : NM.installCopy}
          </button>
        </>
      )}
    </section>
  );
}
