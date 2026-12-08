/* Passkeys, "כניסה עם Face ID" (docs/study/passkey.md, SQL section I 2).
 *
 * POST /api/study/passkey   (application/json only)
 *   { "step": "register-options" }              the member's token → 200 { options }
 *   { "step": "register", "response": … }       the member's token → 200 { ok: true, count }
 *   { "step": "signin-options" }                no token           → 200 { options }
 *   { "step": "signin", "response": … }         no token           → 200 { access_token, refresh_token, expires_at, user_id }
 *
 * The relying party is the request's own host, and only the production host
 * or one of this deployment's *.vercel.app hosts may be one (passkeyHosts);
 * its origin is https://<host>. Each challenge is made here (32 random
 * bytes) and kept in the database for 5 minutes as a hash; the first answer
 * that brings it uses it up, whatever the check below then says.
 *
 * Saving (a signed-in member): rpName "תמצית", the member's random handle
 * (SQL) as user.id and the member's name as user.name and displayName,
 * residentKey "required", userVerification "preferred", the device's own
 * authenticator (attachment "platform", hint "client-device"), attestation
 * "none", and the member's passkeys on this host as excludeCredentials.
 * The answer is checked with @simplewebauthn/server (challenge, origin, RP
 * ID, signature) before the SQL keeps the public key, counter and
 * transports.
 *
 * Signing in (nobody named): options without allowCredentials, so the
 * device offers what it has for the host. The answer's passkey is looked up
 * and checked (challenge, origin, RP ID, signature, the counter, and the
 * handle when the device sends one); then the personal code's one-time
 * sign-in (study_passkey_signin calls the code's own code_once), the
 * password sign-in on the server, and study_code_finish as the new session,
 * as /api/study/code does. Only the session goes back.
 *
 * Errors: 400 a bad step, body or answer; 401 "not signed in", "session
 * ended", "challenge" (unknown, used or past its 5 minutes), "unknown
 * passkey", "not verified" (the check failed: origin, RP ID, signature,
 * counter, handle); 403 "host" (no passkeys on this host), "not here" (not
 * a member the sign-in may serve); 409 "busy" (another device signed in
 * as the same member that moment), "taken"; 413 a body over 64 KB; 415
 * "json only"; 429 "too many tries"; 503 "passkeys off" (the switch, or
 * the SQL not run yet, or Auth's email sign-in off); 502 "sign-in failed";
 * 500 "server".
 * A log line is the step, the status and the error's code: never the body,
 * a challenge, a passkey's id or key, the one-time values or the tokens. */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { clientIp } from "./code.js";
import { json, keyed, serverClient, tokenClient } from "./study.js";

/** The production site's host (the deploy smoke test's default too). */
export const PRODUCTION_HOST = "tamtzit-app.vercel.app";
export const RP_NAME = "תמצית";
/** How long the device may take; the challenge itself lives 5 minutes. */
export const CEREMONY_MS = 180_000;
/** EdDSA, ES256 (Apple, Google), RS256 (Windows Hello). */
export const ALGORITHMS = [-8, -7, -257];
const BODY_MAX = 64 * 1024;

export type Rp = { id: string; origin: string };

/** What the handler needs, injected by the tests and the e2e mock. */
export type PasskeyDeps = {
  /** The anon key, no session: the sign-in RPCs and the password sign-in. */
  server: () => Pick<SupabaseClient, "rpc" | "auth">;
  /** A client calling as a token's holder (the member saving; the new session). */
  as: (accessToken: string) => Pick<SupabaseClient, "rpc">;
  /** The relying party for this request, or null when its host may not have passkeys. */
  rp: (req: Request) => Rp | null;
  log: (line: string) => void;
};

/** The hosts passkeys may be made for: the production host, Vercel's
 *  production URL for this project, and this deployment's own
 *  *.vercel.app names (VERCEL_URL, VERCEL_BRANCH_URL). */
export function passkeyHosts(env: Record<string, string | undefined>): string[] {
  const host = (v: string | undefined) =>
    (v ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/:?#].*$/, "");
  const out = new Set([PRODUCTION_HOST]);
  const prod = host(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(prod) && prod.includes(".")) out.add(prod);
  for (const v of [env.VERCEL_URL, env.VERCEL_BRANCH_URL]) {
    const h = host(v);
    if (/^[a-z0-9]([a-z0-9-]*[a-z0-9])?\.vercel\.app$/.test(h)) out.add(h);
  }
  return [...out];
}

/** The request's host as the relying party: https only (no port), and only
 *  a host passkeyHosts names. */
export function rpFor(url: string, hosts: readonly string[]): Rp | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const id = u.hostname.toLowerCase();
  if (u.port || (u.protocol !== "https:" && u.protocol !== "http:") || !hosts.includes(id)) return null;
  return { id, origin: `https://${id}` };
}

const realDeps: PasskeyDeps = {
  server: serverClient,
  as: tokenClient,
  rp: (req) => rpFor(req.url, passkeyHosts(process.env)),
  log: (line) => console.error(line),
};

export const toHex = (u: Uint8Array) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
export const fromHex = (h: string) => new Uint8Array((h.match(/../g) ?? []).map((b) => parseInt(b, 16)));

/** The challenge an answer carries (its clientDataJSON's), or "" when the
 *  answer has none of the right shape. Only for finding the stored one:
 *  the check compares it again. */
export function answerChallenge(response: unknown): string {
  try {
    const cd = (response as { response?: { clientDataJSON?: unknown } }).response?.clientDataJSON;
    if (typeof cd !== "string" || cd.length > 4096) return "";
    const c = (JSON.parse(isoBase64URL.toUTF8String(cd)) as { challenge?: unknown }).challenge;
    return typeof c === "string" && /^[A-Za-z0-9_-]{43}$/.test(c) ? c : "";
  } catch {
    return "";
  }
}

const B64URL = /^[A-Za-z0-9_-]+$/;
const str = (v: unknown, max: number) => typeof v === "string" && v.length > 0 && v.length <= max && B64URL.test(v);

function registrationShape(r: unknown): r is RegistrationResponseJSON {
  const x = r as RegistrationResponseJSON | null;
  return Boolean(
    x && typeof x === "object" && x.type === "public-key" && str(x.id, 1400) && str(x.rawId, 1400) &&
      x.response && str(x.response.clientDataJSON, 4096) && str(x.response.attestationObject, 32768),
  );
}

function authenticationShape(r: unknown): r is AuthenticationResponseJSON {
  const x = r as AuthenticationResponseJSON | null;
  return Boolean(
    x && typeof x === "object" && x.type === "public-key" && str(x.id, 1400) && str(x.rawId, 1400) &&
      x.response && str(x.response.clientDataJSON, 4096) && str(x.response.authenticatorData, 8192) &&
      str(x.response.signature, 2048) && (x.response.userHandle === undefined || x.response.userHandle === null || str(x.response.userHandle, 128)),
  );
}

type Failure = { status: number; error: string; code?: string };
const fail = (status: number, error: string, code?: string): Failure => ({ status, error, code });
const isFailure = (x: unknown): x is Failure => Boolean(x && typeof x === "object" && "status" in x && "error" in x);

/** An RPC of section I 2: its answer, or the failure its error means. */
async function call(client: Pick<SupabaseClient, "rpc">, fn: string, args: Record<string, unknown>): Promise<Record<string, unknown> | Failure> {
  let data: unknown;
  let error: { code?: string; message?: string } | null;
  try {
    ({ data, error } = await client.rpc(fn, keyed(args)));
  } catch {
    return fail(500, "server", "network"); // keyed() without STUDY_WORKER_KEY, or the network
  }
  if (error) {
    if (error.code === "PGRST202") return fail(503, "passkeys off", "no section I 2");
    if (error.message === "forbidden") return fail(500, "server", "forbidden");
    if (error.code === "PGRST301" || error.code === "PGRST303" || /jwt/i.test(error.message ?? "")) return fail(401, "session ended", "jwt");
    return fail(500, "server", error.code ?? "rpc");
  }
  const r = (data ?? {}) as Record<string, unknown>;
  switch (r.error) {
    case undefined:
      return r;
    case "passkeys off":
      return fail(503, "passkeys off");
    case "too many tries":
      return fail(429, "too many tries");
    case "challenge":
      return fail(401, "challenge");
    case "unknown passkey":
      return fail(401, "unknown passkey");
    case "counter":
      return fail(401, "not verified", "counter");
    case "not signed in":
      return fail(401, "not signed in");
    case "session ended":
      return fail(401, "session ended");
    case "not here":
      return fail(403, "not here");
    case "taken":
      return fail(409, "taken");
    case "too many":
      return fail(409, "too many passkeys");
    case "bad request":
      return fail(400, "bad request");
    default:
      return fail(500, "server", "answer");
  }
}

type Session = { access_token: string; refresh_token: string; expires_at?: number; user: { id: string } };

async function registerOptions(deps: PasskeyDeps, token: string, rp: Rp, ip: string) {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const r = await call(deps.as(token), "study_passkey_register_options", {
    p_challenge: isoBase64URL.fromBuffer(challenge),
    p_rp_id: rp.id,
    p_ip: ip,
  });
  if (isFailure(r)) return r;
  const handle = typeof r.handle === "string" && /^[0-9a-f]{64}$/.test(r.handle) ? fromHex(r.handle) : null;
  const name = typeof r.name === "string" && r.name.trim() ? r.name.trim() : RP_NAME;
  if (!handle) return fail(500, "server", "handle");
  const exclude = (Array.isArray(r.exclude) ? r.exclude : [])
    .filter((c): c is { id: string; transports?: unknown } => Boolean(c && typeof (c as { id?: unknown }).id === "string"))
    .map((c) => ({ id: c.id, transports: Array.isArray(c.transports) ? c.transports.filter((t): t is string => typeof t === "string") : undefined }));
  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID: rp.id,
    userName: name,
    userDisplayName: name,
    userID: handle,
    challenge,
    timeout: CEREMONY_MS,
    attestationType: "none",
    excludeCredentials: exclude,
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
    preferredAuthenticatorType: "localDevice",
    supportedAlgorithmIDs: ALGORITHMS,
  });
  return { options };
}

async function register(deps: PasskeyDeps, token: string, rp: Rp, ip: string, response: unknown) {
  if (!registrationShape(response)) return fail(400, "bad answer");
  const challenge = answerChallenge(response);
  if (!challenge) return fail(400, "bad answer", "no challenge");
  const member = deps.as(token);
  const taken = await call(member, "study_passkey_register_take", { p_challenge: challenge, p_id: response.id, p_rp_id: rp.id, p_ip: ip });
  if (isFailure(taken)) return taken;
  let info;
  try {
    const v = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.id,
      requireUserVerification: false, // userVerification "preferred"
      supportedAlgorithmIDs: ALGORITHMS,
    });
    if (!v.verified) return fail(401, "not verified");
    info = v.registrationInfo;
  } catch {
    return fail(401, "not verified", "check");
  }
  const { credential } = info;
  const saved = await call(member, "study_passkey_register_save", {
    p_try: taken.try,
    p_id: credential.id,
    p_public_key: toHex(credential.publicKey),
    p_counter: credential.counter,
    p_transports: (credential.transports ?? response.response.transports ?? []).slice(0, 8),
    p_rp_id: rp.id,
  });
  if (isFailure(saved)) return saved;
  return { ok: true, count: typeof saved.count === "number" ? saved.count : 1 };
}

async function signinOptions(deps: PasskeyDeps, rp: Rp, ip: string) {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const r = await call(deps.server(), "study_passkey_signin_options", {
    p_challenge: isoBase64URL.fromBuffer(challenge),
    p_rp_id: rp.id,
    p_ip: ip,
  });
  if (isFailure(r)) return r;
  const options = await generateAuthenticationOptions({
    rpID: rp.id,
    challenge,
    timeout: CEREMONY_MS,
    userVerification: "preferred",
    allowCredentials: [],
  });
  return { options };
}

async function signin(deps: PasskeyDeps, rp: Rp, ip: string, response: unknown) {
  if (!authenticationShape(response)) return fail(400, "bad answer");
  const challenge = answerChallenge(response);
  if (!challenge) return fail(400, "bad answer", "no challenge");
  const server = deps.server();
  const taken = await call(server, "study_passkey_signin_take", { p_challenge: challenge, p_id: response.id, p_rp_id: rp.id, p_ip: ip });
  if (isFailure(taken)) return taken;
  const handle = typeof taken.handle === "string" ? isoBase64URL.fromBuffer(fromHex(taken.handle)) : "";
  // The device names whose passkey it is: it has to be the one the SQL has.
  if (response.response.userHandle && response.response.userHandle !== handle) return fail(401, "not verified", "handle");
  if (typeof taken.public_key !== "string" || typeof taken.counter !== "number") return fail(500, "server", "passkey");
  let newCounter: number;
  try {
    const v = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.id,
      credential: {
        id: response.id,
        publicKey: fromHex(taken.public_key),
        counter: taken.counter,
        transports: Array.isArray(taken.transports) ? taken.transports.filter((t): t is string => typeof t === "string") : undefined,
      },
      requireUserVerification: false, // userVerification "preferred"
    });
    if (!v.verified) return fail(401, "not verified");
    newCounter = v.authenticationInfo.newCounter;
  } catch (e) {
    return fail(401, "not verified", /counter/i.test(String((e as Error)?.message)) ? "counter" : "check");
  }
  const once = await call(server, "study_passkey_signin", { p_try: taken.try, p_id: response.id, p_counter: newCounter });
  if (isFailure(once)) return once;
  if (typeof once.email !== "string" || typeof once.password !== "string") return fail(500, "server", "answer");
  let session: Session | null = null;
  let errCode = "";
  try {
    const s = await server.auth.signInWithPassword({ email: once.email, password: once.password });
    session = (s.data?.session as Session | null) ?? null;
    errCode = s.error ? String((s.error as { code?: unknown }).code ?? s.error.status ?? "error") : "";
  } catch {
    errCode = "network";
  }
  if (!session) {
    // Another device signed in as the same member that very moment and
    // replaced the one-time password; a new tap goes through.
    if (errCode === "invalid_credentials") return fail(409, "busy", errCode);
    if (errCode === "email_provider_disabled") return fail(503, "passkeys off", errCode);
    if (errCode === "over_request_rate_limit" || errCode === "429") return fail(429, "too many tries", errCode);
    return fail(502, "sign-in failed", errCode || "no session");
  }
  try {
    const { error } = await deps.as(session.access_token).rpc("study_code_finish");
    if (error) deps.log(`study passkey: finish failed ${error.code ?? ""}`.trim());
  } catch {
    deps.log("study passkey: finish failed network");
  }
  return { access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at ?? null, user_id: session.user.id };
}

const STEPS = ["register-options", "register", "signin-options", "signin"] as const;
type Step = (typeof STEPS)[number];

export async function handlePasskey(req: Request, deps: PasskeyDeps = realDeps): Promise<Response> {
  let step: Step | "-" = "-";
  const done = (status: number, body: Record<string, unknown>, code: string) => {
    deps.log(`study passkey: ${step} ${status} ${code}`);
    return json(status, body);
  };
  const failed = (f: Failure) => done(f.status, { error: f.error }, f.code ? `${f.error} (${f.code})` : f.error);
  if (req.method !== "POST") return failed(fail(405, "POST only"));
  // JSON only: a page elsewhere can send a "simple" cross-site POST (text/plain,
  // no preflight) from its visitors' browsers and spend the limits;
  // application/json needs a preflight, which this endpoint never answers.
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return failed(fail(415, "json only"));
  let body: { step?: unknown; response?: unknown } | null;
  try {
    const text = await req.text();
    if (text.length > BODY_MAX) return failed(fail(413, "too large"));
    body = JSON.parse(text) as typeof body;
  } catch {
    return failed(fail(400, "bad json"));
  }
  const s = body?.step;
  if (typeof s !== "string" || !(STEPS as readonly string[]).includes(s)) return failed(fail(400, "bad step"));
  step = s as Step;
  const rp = deps.rp(req);
  if (!rp) return failed(fail(403, "host"));
  const ip = clientIp(req.headers);
  const token = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
  if ((step === "register-options" || step === "register") && !token) return failed(fail(401, "not signed in"));

  let out: Record<string, unknown> | Failure;
  try {
    if (step === "register-options") out = await registerOptions(deps, token, rp, ip);
    else if (step === "register") out = await register(deps, token, rp, ip, body?.response);
    else if (step === "signin-options") out = await signinOptions(deps, rp, ip);
    else out = await signin(deps, rp, ip, body?.response);
  } catch {
    out = fail(500, "server", "throw");
  }
  if (isFailure(out)) return failed(out);
  return done(200, out, "ok");
}
