import { bufferToBase64URLString, sendSignal, startAuthentication, startRegistration, WebAuthnError } from "@simplewebauthn/browser";
import { adoptSession, getSession, sb } from "./api";
import { markSaved, passkeyChanged } from "./passkeyPure";

/* ── Passkeys, "כניסה עם Face ID" (docs/study/passkey.md; SQL section I 2) ──
 * Loaded lazily, by components/PasskeyParts.tsx only (with
 * @simplewebauthn/browser): saving a passkey for the member signed in
 * here, signing in with one, the member's status and removal, and this
 * device's memory of both (a saved passkey, "אחר כך" on the prompt).
 *
 * The ceremony runs on the device, the checks on the server
 * (/api/study/passkey): this file only carries the options and the
 * answers, and throws Error(code) with the server's code, or with the
 * device's: "cancelled" (closed, timed out, or no passkey here: the browser
 * does not tell them apart), "already" (saved on this device before),
 * "unsupported" or "failed". passkeyPure.ts has the words and this
 * device's memory. */

/** What the server keeps for this member on this site (study_passkey_status). */
export type PasskeyStatus = { count: number; created_at: string | null; used_at: string | null; handle: string | null; ids: string[] };

/* ── The endpoint ── */
type Step = "register-options" | "register" | "signin-options" | "signin";

async function post<T>(step: Step, extra: Record<string, unknown>, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/study/passkey", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ step, ...extra }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error("network");
  }
  let body: { error?: unknown } = {};
  try {
    body = (await res.json()) as typeof body;
  } catch {
    /* not json: by its status */
  }
  if (!res.ok) {
    const code = typeof body.error === "string" ? body.error : "";
    throw new Error(code || (res.status === 429 ? "too many tries" : res.status === 503 ? "passkeys off" : res.status >= 500 ? "server" : "failed"));
  }
  return body as T;
}

/** The device's refusal as a code (a WebAuthnError carries the
 *  DOMException's name: NotAllowedError, InvalidStateError, …). */
function deviceCode(e: unknown): string {
  if (e instanceof WebAuthnError && e.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") return "already";
  const err = (e ?? {}) as { name?: unknown; message?: unknown };
  const name = typeof err.name === "string" ? err.name : "";
  if (name === "InvalidStateError") return "already";
  if (name === "NotAllowedError" || name === "AbortError") return "cancelled";
  if (name === "NotSupportedError" || /not support/i.test(typeof err.message === "string" ? err.message : "")) return "unsupported";
  return "failed";
}

const rpId = () => location.hostname;

/* ── Saving ── */

/** Started early (the button's pointerdown): the options a tap will use. */
let early: { at: number; options: Promise<{ options: unknown }>; token: string } | null = null;

async function token(): Promise<{ token: string; userId: string }> {
  const s = await getSession();
  if (!s) throw new Error("not signed in");
  return { token: s.access_token, userId: s.user.id };
}

/** Asks for the options a moment before the tap (one at a time; used within 4 minutes). */
export function prepareSave(): void {
  if (early && Date.now() - early.at < 240_000) return;
  void token()
    .then(({ token: t }) => {
      const options = post<{ options: unknown }>("register-options", {}, t);
      options.catch(() => undefined);
      early = { at: Date.now(), options, token: t };
    })
    .catch(() => undefined);
}

/** Saves a passkey for the member signed in here: "saved", or "already"
 *  when this device holds one of theirs (excludeCredentials). Throws a code. */
export async function savePasskey(): Promise<"saved" | "already"> {
  const { token: t, userId } = await token();
  const mine = early && early.token === t && Date.now() - early.at < 240_000 ? early.options : null;
  early = null;
  // An early ask that failed is asked again, once.
  const { options } = (mine && (await mine.catch(() => null))) || (await post<{ options: unknown }>("register-options", {}, t));
  let response;
  try {
    response = await startRegistration({ optionsJSON: options as Parameters<typeof startRegistration>[0]["optionsJSON"] });
  } catch (e) {
    const code = deviceCode(e);
    if (code === "already") {
      markSaved(userId);
      passkeyChanged();
      return "already";
    }
    throw new Error(code);
  }
  await post("register", { response }, t);
  markSaved(userId);
  passkeyChanged();
  return "saved";
}

/* ── Signing in ── */

let earlySignIn: { at: number; options: Promise<{ options: unknown }> } | null = null;

export function prepareSignIn(): void {
  if (earlySignIn && Date.now() - earlySignIn.at < 240_000) return;
  const options = post<{ options: unknown }>("signin-options", {});
  options.catch(() => undefined);
  earlySignIn = { at: Date.now(), options };
}

/** Signs this device in with a passkey the device offers: the member, and
 *  whether that member was already signed in here. Throws a code ("cancelled"
 *  also when the device has none for this site). */
export async function passkeySignIn(): Promise<{ userId: string; same: boolean }> {
  if (!sb) throw new Error("not-configured");
  const mine = earlySignIn && Date.now() - earlySignIn.at < 240_000 ? earlySignIn.options : null;
  earlySignIn = null;
  const { options } = (mine && (await mine.catch(() => null))) || (await post<{ options: unknown }>("signin-options", {}));
  let response;
  try {
    response = await startAuthentication({ optionsJSON: options as Parameters<typeof startAuthentication>[0]["optionsJSON"] });
  } catch (e) {
    const code = deviceCode(e);
    throw new Error(code === "unsupported" || code === "failed" ? code : "cancelled");
  }
  let body: { access_token?: string; refresh_token?: string; user_id?: string };
  try {
    body = await post("signin", { response });
  } catch (e) {
    // A passkey the server no longer has (removed in "שלי", or its member
    // left): the device is told, so it stops offering it (best effort).
    if (e instanceof Error && e.message === "unknown passkey") {
      void sendSignal({ signalName: "unknownCredential", rpID: rpId(), credentialID: response.id }).catch(() => undefined);
    }
    throw e;
  }
  const r = await adoptSession(sb, body);
  // The device's own passkey (not a phone's nearby): it is saved here.
  if (response.authenticatorAttachment !== "cross-platform") markSaved(r.userId);
  return r;
}

/* ── The member's passkeys ── */

export async function passkeyStatus(): Promise<PasskeyStatus> {
  if (!sb) throw new Error("not-configured");
  const { data, error } = await sb.rpc("study_passkey_status", { p_rp_id: rpId() });
  if (error) throw new Error(error.message || "failed");
  const d = (data ?? {}) as Partial<PasskeyStatus>;
  return {
    count: Number(d.count ?? 0),
    created_at: d.created_at ?? null,
    used_at: d.used_at ?? null,
    handle: typeof d.handle === "string" ? d.handle : null,
    ids: Array.isArray(d.ids) ? d.ids.filter((x): x is string => typeof x === "string") : [],
  };
}

/** The member's handle (hex in SQL) as the device knows it (base64url). */
function userIdOf(handle: string): string {
  const bytes = new Uint8Array(handle.match(/../g)?.map((h) => parseInt(h, 16)) ?? []);
  return bufferToBase64URLString(bytes.buffer);
}

/** Tells this device which of the member's passkeys the site still accepts
 *  (none after a removal), so its password manager drops the others. Best
 *  effort: browsers without the Signal API ignore it. */
export function signalAccepted(status: Pick<PasskeyStatus, "handle" | "ids">): void {
  if (!status.handle) return;
  void sendSignal({ signalName: "allAcceptedCredentials", rpID: rpId(), userID: userIdOf(status.handle), allAcceptedCredentialIDs: status.ids }).catch(
    () => undefined,
  );
}

/** Removes every passkey of the member's (on every device): how many. */
export async function removePasskeys(userId: string, handle: string | null): Promise<number> {
  if (!sb) throw new Error("not-configured");
  const { data, error } = await sb.rpc("study_passkey_remove");
  if (error) throw new Error(error.message || "failed");
  markSaved(userId, false);
  signalAccepted({ handle, ids: [] });
  passkeyChanged();
  return Number(data ?? 0);
}
