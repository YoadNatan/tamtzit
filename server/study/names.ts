/* Names, "בוחרים את השם" (docs/study/names.md, SQL section I 2).
 *
 * POST /api/study/names   (application/json only; no member token)
 *   { "code" }                          → 200 { names: [{ name, lock, owner }] }
 *   { "code", "name", "lock"?, "device"?, "touch"? }
 *                                       → 200 { access_token, refresh_token, expires_at, user_id, event }
 * GET /api/study/names?manifest=<invite code>
 *   → the app's manifest (public/manifest.webmanifest) with start_url
 *     "/?join=<code>": the iPhone's steps link it before "Add to Home
 *     Screen", so the home-screen app, whose storage is its own, opens on
 *     the group's names. The same id ("/"), so it is the same app.
 *
 * A device where nobody is signed in sends the group's invite code and gets
 * the members' names (whether each has a lock, whether it is an owner's).
 * A tap on a name (with its 4 digits, when it has a lock) signs that member
 * in: study_name_signin (the server key, the caller's address for the
 * limits, the device's own random id and what kind of device it is, from
 * the User-Agent) answers the code's one-time values, and the rest is the
 * code's own sign-in (signInOnce: Auth's password sign-in here, then
 * study_code_finish as the new session). Only the session goes back, with
 * the notice's id ("event"), so the new device skips the notices before it.
 *
 * Errors: 400 a missing or overlong code or name, bad JSON; 401 "lock
 * needed", "wrong lock" (with "left", the tries before the hold); 403 "not
 * here" (not a member a sign-in by name may serve), "owner needs lock";
 * 404 "group not found", "name not found"; 405; 413 a body over 4 KB; 415
 * "json only"; 429 "too many tries" (this address), "held" (5 wrong locks:
 * the name waits 15 minutes); 503 "names off" (a deployment without
 * VITE_STUDY_NAMES, the switch, the SQL not run yet, or Auth's email
 * sign-in off); 502 "sign-in failed"; 500 "server".
 * A log line is the step, the status and the error's code: never the body,
 * the invite code, a name, a lock, a device's id, the one-time values or
 * the tokens. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { flagsFrom } from "../../shared/study/flags.js";
import { clientIp, sessionBody, signInFailure, signInOnce, type Failure } from "./code.js";
import { json, keyed, serverClient, tokenClient } from "./study.js";

/** Longer than any invite code or link carrying one. */
export const CODE_MAX = 200;
/** study_members.name is 1-60 characters. */
export const NAME_MAX = 60;
const BODY_MAX = 4096;

/** What the handler needs from Supabase, injected by the tests and the e2e mock. */
export type NamesDeps = {
  /** The anon key, no session: the two RPCs and the password sign-in. */
  server: () => Pick<SupabaseClient, "rpc" | "auth">;
  /** A client calling as the just-signed-in session. */
  as: (accessToken: string) => Pick<SupabaseClient, "rpc">;
  log: (line: string) => void;
};

const realDeps: NamesDeps = {
  server: serverClient,
  as: tokenClient,
  log: (line) => console.error(line),
};

/** The kinds of device a notice names (the SQL keeps one of these, or ""). */
export const DEVICE_LABELS = ["iphone", "ipad", "android", "mac", "windows", "computer"] as const;
export type DeviceLabel = (typeof DEVICE_LABELS)[number] | "";

/** What kind of device, from its User-Agent. An iPad's Safari says
 *  "Macintosh": the page sends `touch` (a touch screen) to tell them apart. */
export function deviceLabel(ua: string, touch = false): DeviceLabel {
  if (/iPhone|iPod/.test(ua)) return "iphone";
  if (/iPad/.test(ua)) return "ipad";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh|Mac OS X/.test(ua)) return touch ? "ipad" : "mac";
  if (/Windows/.test(ua)) return "windows";
  if (/Linux|X11|CrOS/.test(ua)) return "computer";
  return "";
}

/** public/manifest.webmanifest as it is (names.test.ts compares them),
 *  but for start_url. */
export const MANIFEST = {
  id: "/",
  name: "תמצית",
  short_name: "תמצית",
  description: "סיכום מלא לכל הרצאה, לקבוצת הלמידה.",
  lang: "he",
  dir: "rtl",
  start_url: "/",
  scope: "/",
  display: "standalone",
  background_color: "#f6f4fd",
  theme_color: "#f6f4fd",
  categories: ["education"],
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
  shortcuts: [
    { name: "היום", url: "/", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }] },
    { name: "ספרייה", url: "/?v=library", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }] },
    { name: "תרגול", url: "/?v=practice", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }] },
  ],
  screenshots: [
    { src: "/screenshots/narrow-lecture.png", sizes: "390x844", type: "image/png", form_factor: "narrow", label: "סיכום הרצאה, עם מספרי השקפים" },
    { src: "/screenshots/narrow-library.png", sizes: "390x844", type: "image/png", form_factor: "narrow", label: "הספרייה של הקבוצה" },
    { src: "/screenshots/wide-library.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "הספרייה של הקבוצה" },
    { src: "/screenshots/wide-lecture.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "סיכום הרצאה, עם מספרי השקפים" },
  ],
} as const;

/** An invite code as the app makes them (6 of A-Z, 2-9; any case here). */
export const INVITE_CODE = /^[0-9A-Za-z]{6}$/;

/** The manifest whose home-screen app opens on the group's names. */
export function manifestFor(code: string) {
  return { ...MANIFEST, start_url: `/?join=${encodeURIComponent(code.toUpperCase())}` };
}

type NameFailure = Failure & { left?: number };
const fail = (status: number, error: string, left?: number): NameFailure => (left === undefined ? { status, error } : { status, error, left });
const isFailure = (x: unknown): x is NameFailure => Boolean(x && typeof x === "object" && "status" in x && "error" in x);

/** An RPC of section I 2 with the server key: its answer, or the failure its error means. */
async function call(deps: NamesDeps, fn: "study_names" | "study_name_signin", args: Record<string, unknown>): Promise<Record<string, unknown> | NameFailure> {
  let data: unknown;
  let error: { code?: string; message?: string } | null;
  try {
    ({ data, error } = await deps.server().rpc(fn, keyed(args)));
  } catch {
    return fail(500, "server"); // keyed() without STUDY_WORKER_KEY, or the network
  }
  if (error) {
    if (error.code === "PGRST202") return fail(503, "names off"); // section I 2 not run yet
    if (error.message === "forbidden") return fail(500, "forbidden");
    return fail(500, "server");
  }
  const r = (data ?? {}) as Record<string, unknown>;
  switch (r.error) {
    case undefined:
      return r;
    case "names off":
      return fail(503, "names off");
    case "too many tries":
      return fail(429, "too many tries");
    case "held":
      return fail(429, "held");
    case "group not found":
      return fail(404, "group not found");
    case "name not found":
      return fail(404, "name not found");
    case "not here":
      return fail(403, "not here");
    case "owner needs lock":
      return fail(403, "owner needs lock");
    case "lock needed":
      return fail(401, "lock needed");
    case "wrong lock":
      return fail(401, "wrong lock", typeof r.left === "number" ? r.left : undefined);
    default:
      return fail(500, "server");
  }
}

type Body = { code?: unknown; name?: unknown; lock?: unknown; device?: unknown; touch?: unknown };

export async function handleNames(req: Request, deps: NamesDeps = realDeps): Promise<Response> {
  let step: "list" | "signin" | "manifest" | "-" = "-";
  const done = (status: number, body: Record<string, unknown>, code: string) => {
    deps.log(`study names: ${step} ${status} ${code}`);
    return json(status, body);
  };
  const failed = (f: NameFailure) => done(f.status, f.left === undefined ? { error: f.error } : { error: f.error, left: f.left }, f.error);

  // A deployment without the flag (a preview, or before the release) serves no names at all.
  if (!flagsFrom(process.env).names) return failed(fail(503, "names off"));
  if (req.method === "GET") {
    step = "manifest";
    const code = new URL(req.url).searchParams.get("manifest") ?? "";
    if (!INVITE_CODE.test(code)) return failed(fail(400, "bad code"));
    deps.log("study names: manifest 200 ok");
    return new Response(JSON.stringify(manifestFor(code)), {
      headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  }
  if (req.method !== "POST") return failed(fail(405, "POST only"));
  // JSON only: a page elsewhere can send a "simple" cross-site POST (text/plain,
  // no preflight) from its visitors' browsers and spend the limits on wrong
  // tries; application/json needs a preflight, which this endpoint never answers.
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return failed(fail(415, "json only"));
  let body: Body | null;
  try {
    const text = await req.text();
    if (text.length > BODY_MAX) return failed(fail(413, "too large"));
    body = JSON.parse(text) as Body | null;
  } catch {
    return failed(fail(400, "bad json"));
  }
  const code = body?.code;
  if (typeof code !== "string" || !code.trim()) return failed(fail(400, "code missing"));
  if (code.length > CODE_MAX) return failed(fail(400, "code too long"));
  const ip = clientIp(req.headers);

  if (body?.name === undefined) {
    step = "list";
    const r = await call(deps, "study_names", { p_code: code, p_ip: ip });
    if (isFailure(r)) return failed(r);
    if (!Array.isArray(r.names)) return failed(fail(500, "server"));
    const names = r.names
      .filter((n): n is { name: string; lock?: unknown; owner?: unknown } => Boolean(n && typeof (n as { name?: unknown }).name === "string"))
      .map((n) => ({ name: n.name, lock: n.lock === true, owner: n.owner === true }));
    return done(200, { names }, "ok");
  }

  step = "signin";
  const { name, lock, device, touch } = body;
  if (typeof name !== "string" || !name.trim()) return failed(fail(400, "name missing"));
  if (name.length > NAME_MAX * 2) return failed(fail(400, "name too long"));
  if (lock !== undefined && lock !== null && (typeof lock !== "string" || lock.length > 8)) return failed(fail(400, "bad lock"));
  if (device !== undefined && device !== null && (typeof device !== "string" || device.length > 64)) return failed(fail(400, "bad device"));
  const args = {
    p_code: code,
    p_name: name,
    p_lock: typeof lock === "string" && lock ? lock : null,
    p_device: typeof device === "string" ? device : "",
    p_label: deviceLabel(req.headers.get("user-agent") ?? "", touch === true),
    p_ip: ip,
  };
  // Two rounds at most, as the code's: another device signing in as the same
  // member at that moment replaces this round's one-time password.
  for (let round = 0; round < 2; round++) {
    const r = await call(deps, "study_name_signin", args);
    if (isFailure(r)) return failed(r);
    if (typeof r.email !== "string" || typeof r.password !== "string") return failed(fail(500, "server"));
    const s = await signInOnce(deps, { email: r.email, password: r.password }, "study names");
    if ("errCode" in s) {
      if (s.errCode === "invalid_credentials" && round === 0) continue;
      const f = signInFailure(s.errCode, "names off");
      if (f.status === 502) deps.log(`study names: sign-in ${s.errCode}`);
      return failed(f);
    }
    return done(200, { ...sessionBody(s.session), event: typeof r.event === "number" ? r.event : null }, "ok");
  }
  return failed(fail(502, "sign-in failed"));
}
