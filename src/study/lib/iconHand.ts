import type { Env } from "./install";

/* ── The home-screen icon signs in by itself (docs/study/names.md) ──
 * A home-screen app on an iPhone or an iPad (and a Mac's Dock app) starts
 * with storage of its own, empty: the member signed in to Safari is not
 * signed in there. But as it is added, Safari copies the site's cookies
 * into it (iOS and iPadOS 17.2 and later). So while a member is signed in
 * to a browser on such a device, one cookie, "study-icon", holds what the
 * icon needs to sign in by name, as the join screen's names do: the
 * group's invite code, the member's name and this device's own id (the
 * icon is the same phone: neither shows the other's sign-in as a new
 * device's, lib/names.ts adoptDevice). The icon reads it once, as its
 * join screen's names first come with nobody signed in (NamesPanel), and
 * drops it. Nothing secret is in it: the invite link carries the code, the
 * group sees the names, a name with a lock still asks for its 4 digits and
 * an owner's name without one stays closed. Where the cookie does not come
 * along (an older iOS), the manifest's start_url still carries the group
 * (pointManifest), so the icon opens on its names. Written and dropped by
 * iconHandSync.ts; none of it is in the entry chunk. */

export const HAND_COOKIE = "study-icon";
/** Safari keeps a cookie that a page wrote for 7 days at most; every visit writes it again. */
export const HAND_DAYS = 7;

/** What the icon signs in with: the invite code, the member's name, this device's id ("" if none). */
export type Hand = { code: string; name: string; device: string };

const CODE = /^[0-9A-Za-z]{6}$/;
const DEVICE = /^[A-Za-z0-9_-]{16,64}$/;
/** study_members.name is 1-60 characters. */
const NAME_MAX = 60;

/** The cookie's value: versioned JSON, URI-encoded (a name is Hebrew, with spaces). */
export function encodeHand(h: Hand): string {
  return encodeURIComponent(JSON.stringify({ v: 1, c: h.code.toUpperCase(), n: h.name, d: h.device }));
}

/** A cookie's value back, or null when it is not one of ours, as written. */
export function decodeHand(raw: string | null | undefined): Hand | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(decodeURIComponent(raw)) as { v?: unknown; c?: unknown; n?: unknown; d?: unknown } | null;
    if (!o || o.v !== 1 || typeof o.c !== "string" || !CODE.test(o.c) || typeof o.n !== "string") return null;
    const name = o.n.trim();
    if (!name || name.length > NAME_MAX) return null;
    return { code: o.c.toUpperCase(), name, device: typeof o.d === "string" && DEVICE.test(o.d) ? o.d : "" };
  } catch {
    return null;
  }
}

/** The hand in a cookie header's text (document.cookie), or null. */
export function handIn(cookies: string): Hand | null {
  for (const part of cookies.split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === HAND_COOKIE) return decodeHand(part.slice(at + 1).trim());
  }
  return null;
}

/** The line for document.cookie: the hand for a week, or (null) its removal.
 *  Strict: no other site's link carries it; Secure on https (the app's own). */
export function handCookie(h: Hand | null, secure: boolean): string {
  const tail = `; Path=/; SameSite=Strict${secure ? "; Secure" : ""}`;
  return h ? `${HAND_COOKIE}=${encodeHand(h)}; Max-Age=${HAND_DAYS * 86_400}${tail}` : `${HAND_COOKIE}=; Max-Age=0${tail}`;
}

/** Whether an icon added from this browser starts with storage of its own
 *  and Safari's cookies: an iPhone's or an iPad's browser (Safari, or
 *  Chrome, Edge or Firefox, which add it the same way), or Safari on a Mac
 *  (its Dock). Never another app's built-in browser (it cannot add to the
 *  home screen), Android (the installed app shares the browser's storage,
 *  cookies too: a member who signed out there would be signed in again) or
 *  a computer's other browsers. */
export function handWanted(env: Env, ua: string): boolean {
  if (env.kind === "ios-safari" || env.kind === "ios-browser") return true;
  return env.kind === "desktop" && /Macintosh/.test(ua) && /Version\/[\d.]+.* Safari\//.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua);
}

/* ── This browser ── */

const secure = () => typeof location !== "undefined" && location.protocol === "https:";

/** The hand this browser holds, or null. */
export function readHand(): Hand | null {
  try {
    return handIn(document.cookie);
  } catch {
    return null;
  }
}

/** Written again on each visit, so the week starts again. */
export function writeHand(h: Hand): void {
  try {
    document.cookie = handCookie(h, secure());
  } catch {
    /* cookies off */
  }
}

export function dropHand(): void {
  try {
    if (document.cookie.includes(`${HAND_COOKIE}=`)) document.cookie = handCookie(null, secure());
  } catch {
    /* cookies off */
  }
}

/** The manifest of the group's invite code (server/study/names.ts
 *  manifestFor): an icon added from this page starts on "/?join=CODE",
 *  the group's names, even where the cookie does not come along. */
export function pointManifest(code: string): void {
  try {
    const href = `/api/study/names?manifest=${encodeURIComponent(code.toUpperCase())}`;
    let tag = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!tag) {
      tag = document.createElement("link");
      tag.rel = "manifest";
      document.head.appendChild(tag);
    }
    if (tag.getAttribute("href") !== href) tag.setAttribute("href", href);
  } catch {
    /* no document */
  }
}
