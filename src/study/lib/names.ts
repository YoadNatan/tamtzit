import { adoptSession, sb, signOutOthers } from "./api";
import { flags } from "./flags";
import { noticesFrom, type NameNotice } from "./namesPure";

/* ── Names' calls, "בוחרים את השם" (docs/study/names.md; SQL section I 2) ──
 * Loaded lazily (components/NamesParts.tsx, and features/names.tsx once
 * names are on): the group's names and the sign-in by name
 * (/api/study/names, no member token), the member's own status, lock and
 * notices (section I 2's RPCs), the opener's reset, "לנתק", this device's
 * own random id (or its browser's, in a home-screen app that browser
 * added) and the notices it answered. A refusal throws NamesError:
 * its message is the server's code ("wrong lock", "held", "network", …),
 * `left` the tries before the hold when the server said. Nothing here
 * logs: not a lock, a device's id or a token. */

export class NamesError extends Error {
  left?: number;
  constructor(code: string, left?: number) {
    super(code);
    this.left = left;
  }
}

/** Whenever the lock or the answered notices change (the cards read again). */
export const NAMES_CHANGED = "study-names-changed";
const changed = () => window.dispatchEvent(new Event(NAMES_CHANGED));

export type NameRow = { name: string; lock: boolean; owner: boolean };
export type NameStatus = { on: boolean; lock: boolean; owner: boolean; held: boolean; set_at: string | null };

/* ── This device ── */

const DEVICE = "study-device-id";
let device = "";

/** This device's own random id (22 characters), made the first time names
 *  run here and kept (not a person's: it stays when members change). A
 *  notice never comes back to the device it came from. Without storage, one
 *  for this page. */
export function deviceId(): string {
  if (device) return device;
  try {
    const kept = localStorage.getItem(DEVICE);
    if (kept && /^[A-Za-z0-9_-]{16,64}$/.test(kept)) return (device = kept);
  } catch {
    /* private mode */
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  device = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  try {
    localStorage.setItem(DEVICE, device);
  } catch {
    /* private mode */
  }
  return device;
}

/** The id this phone's browser handed to the home-screen app added there
 *  (lib/iconHand.ts): the same device, so neither shows the other's
 *  sign-in as a new device's. Only before this app signs in. */
export function adoptDevice(id: string): void {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) return;
  device = id;
  try {
    localStorage.setItem(DEVICE, id);
  } catch {
    /* private mode: this page's id */
  }
}

/** A touch screen: an iPad's Safari says "Macintosh" (server/study/names.ts deviceLabel). */
const touch = () => typeof navigator !== "undefined" && navigator.maxTouchPoints > 1;

/* ── Signed out: the group's names, and signing in by one ── */

async function post(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch("/api/study/names", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new NamesError("network");
  }
  let data: Record<string, unknown> = {};
  try {
    data = ((await res.json()) ?? {}) as Record<string, unknown>;
  } catch {
    /* not json: by its status */
  }
  if (!res.ok) {
    const code = typeof data.error === "string" ? data.error : res.status === 429 ? "too many tries" : res.status === 503 ? "names off" : "sign-in failed";
    throw new NamesError(code, typeof data.left === "number" ? data.left : undefined);
  }
  return data;
}

/** The group's members by name (whether each has a lock, whether it is an owner's). */
export async function listNames(code: string): Promise<NameRow[]> {
  const r = await post({ code });
  if (!Array.isArray(r.names)) return [];
  return r.names
    .filter((n): n is { name: string; lock?: unknown; owner?: unknown } => Boolean(n && typeof (n as { name?: unknown }).name === "string"))
    .map((n) => ({ name: n.name, lock: n.lock === true, owner: n.owner === true }));
}

/** Signs this device in as the member of that name (with the 4 digits when
 *  it has a lock); another member's session here is signed out first. The
 *  notices before this sign-in are this device's answered ones. */
export async function signInByName(code: string, name: string, lock: string | null): Promise<{ userId: string; same: boolean }> {
  if (!sb) throw new NamesError("names off");
  const r = await post({ code, name, ...(lock ? { lock } : {}), device: deviceId(), touch: touch() });
  const s = await adoptSession(sb, r as { access_token?: string; refresh_token?: string; user_id?: string });
  if (typeof r.event === "number") markSeen(s.userId, r.event);
  return s;
}

/* ── Signed in: the member's own ── */

function client() {
  if (!sb) throw new NamesError("names off");
  return sb;
}

const failed = (error: { message?: string }) => new NamesError(error.message || "server");

/** Whether names are on, and the caller's lock (held after 5 wrong tries)
 *  and owner state. Without section I 2: off. */
export async function nameStatus(): Promise<NameStatus> {
  const { data, error } = await client().rpc("study_name_status");
  if (error) {
    if ((error as { code?: string }).code === "PGRST202") return { on: false, lock: false, owner: false, held: false, set_at: null };
    throw failed(error);
  }
  const d = (data ?? {}) as Partial<Record<keyof NameStatus, unknown>>;
  return { on: d.on === true, lock: d.lock === true, owner: d.owner === true, held: d.held === true, set_at: typeof d.set_at === "string" ? d.set_at : null };
}

/** Sets the lock to `next` (4 digits) or removes it (null); with a lock
 *  already there, `current` must be it. Answers whether there is one now. */
export async function setNameLock(current: string | null, next: string | null): Promise<boolean> {
  const { data, error } = await client().rpc("study_name_lock", { p_current: current, p_new: next });
  if (error) throw failed(error);
  const d = (data ?? {}) as { lock?: unknown; error?: unknown; left?: unknown };
  if (typeof d.error === "string") throw new NamesError(d.error, typeof d.left === "number" ? d.left : undefined);
  changed();
  return d.lock === true;
}

/** The member's notices of the last 14 days, newest first, except this device's own. */
export async function nameNotices(): Promise<NameNotice[]> {
  const { data, error } = await client().rpc("study_name_notices", { p_device: deviceId() });
  if (error) throw failed(error);
  return noticesFrom(data);
}

/* The notices this device answered ("זה אני", "לנתק"): the newest id, the
 * member's own (api.ts PERSONAL: they leave with the member). */
const SEEN = "study-names-seen:";

export function seenOf(userId: string): number {
  try {
    return Number(localStorage.getItem(SEEN + userId)) || 0;
  } catch {
    return 0;
  }
}

export function markSeen(userId: string, id: number): void {
  if (id <= seenOf(userId)) return;
  try {
    localStorage.setItem(SEEN + userId, String(id));
  } catch {
    /* private mode: the card asks again next time */
  }
  changed();
}

/** "לנתק": every other session of this member ends (Auth's refresh tokens
 *  go; a token already out works until it expires, an hour at most). Only
 *  this device keeps getting pushes (best effort). */
export async function cutOthers(): Promise<void> {
  await signOutOthers();
  if (flags.notify) void import("./notify").then((m) => m.keepOnlyThis()).catch(() => undefined);
}

/** The group's opener: the member's lock and wrong tries go, and every session of theirs ends. */
export async function resetMember(groupId: string, userId: string): Promise<void> {
  const { error } = await client().rpc("study_name_reset", { p_group: groupId, p_user: userId });
  if (error) throw failed(error);
}
