import { failText } from "./failText";

/* ── "כניסה עם Face ID": the words and this device's memory ──
 * (docs/study/passkey.md; docs/study/COPY.md "New words: כניסה עם Face ID")
 * Pure, so a test runs it in Node. `m` is how this device unlocks, as
 * lib/passkeyDevice.ts passkeyMethod names it: "Face ID" (iPhone, iPad),
 * "Touch ID" (Mac), "טביעת אצבע" (Android), "נעילת המסך" (anything else).
 * Loaded with the lazy parts only (components/PasskeyParts.tsx, lib/passkey.ts). */

export const PK = {
  /** The prompt (after joining or opening a group, and on "היום"). */
  ask: (m: string) => `לשמור כניסה עם ${m}?`,
  why: "ככה חוזרים לקבוצה בלחיצה, גם מהאייקון במסך הבית או מטלפון חדש. בלי סיסמה ובלי קוד.",
  save: "לשמור",
  later: "אחר כך",
  busy: "רגע…",
  /** After saving, the sheet's way on (its ✕ is "סגירה"; buttons are infinitives). */
  onward: "להמשיך",
  saved: (m: string) => `הכניסה עם ${m} נשמרה.`,
  already: (m: string) => `הכניסה עם ${m} כבר שמורה במכשיר הזה.`,
  /** The join screen and the home-screen app. */
  signIn: (m: string) => `כבר בקבוצה? כניסה עם ${m}`,
  miss: "לא נמצאה כניסה שמורה? פותחים את תמצית במכשיר שבו היא נשמרה, או מבקשים עזרה ממי שפתחו את הקבוצה.",
  /** "שלי". */
  title: (m: string) => `כניסה עם ${m}`,
  on: (m: string) => `הכניסה עם ${m} שמורה`,
  off: (m: string) => `לשמור כניסה עם ${m}`,
  alsoHere: "לשמור גם במכשיר הזה",
  used: (when: string) => `כניסה אחרונה: ${when}.`,
  remove: "הסרה",
  removeAsk: (m: string) => `להסיר את הכניסה עם ${m}? היא תפסיק לעבוד בכל המכשירים. אפשר לשמור אותה שוב אחר כך.`,
  removed: (m: string) => `הכניסה עם ${m} הוסרה.`,
  cancel: "ביטול",
  /** The iPhone's first step to the home screen (InstallScreen). */
  installTitle: (m: string) => `1. שומרים כניסה עם ${m}`,
  installLine: (m: string) => `באייקון נכנסים מחדש, והכניסה עם ${m} מחזירה לקבוצה עם כל ההתקדמות.`,
  installDone: (m: string) => `הכניסה עם ${m} שמורה ✓`,
} as const;

/** A failure's line, or "" when there is nothing to say (the member closed
 *  the device's sheet while saving). `signIn`: the join screen's. */
export function passkeyFailText(code: string, m: string, signIn = false): string {
  switch (code) {
    case "cancelled":
    case "unknown passkey":
      return signIn ? PK.miss : "";
    case "already":
      return PK.already(m);
    case "unsupported":
      return `המכשיר הזה לא תומך בכניסה עם ${m}.`;
    case "passkeys off":
      return `כניסה עם ${m} לא זמינה כרגע. אפשר לנסות שוב מאוחר יותר.`;
    case "host":
      return `כניסה עם ${m} לא זמינה בכתובת הזו.`;
    case "challenge":
      return "עבר יותר מדי זמן. אפשר לנסות שוב.";
    case "not verified":
      return "הכניסה לא אומתה. אפשר לנסות שוב.";
    case "too many passkeys":
      return `כבר נשמרו 20 כניסות. אפשר להסיר אותן ב״שלי״ ולשמור מחדש.`;
    case "not here":
      return signIn ? failText("sign-in failed") : `אי אפשר לשמור כאן כניסה עם ${m}.`;
    case "too many tries":
    case "network":
    case "not signed in":
    case "session expired":
    case "session ended":
    case "sign-in failed":
      return failText(code, "group");
    case "busy":
    case "taken":
    case "failed":
      return failText("sign-in failed");
    default:
      return failText("server");
  }
}

/* ── This device's memory (personal entries: api.ts PERSONAL) ── */
const SAVED = "study-passkey-saved:";
const LATER = "study-passkey-later:";
/** "אחר כך" on the prompt hides it for 14 days. */
export const LATER_MS = 14 * 86_400_000;
/** Tells the prompt, the sheet and "שלי" that the member's passkeys changed. */
export const PASSKEY_CHANGED = "study-passkey-changed";

export function passkeyChanged(): void {
  try {
    window.dispatchEvent(new Event(PASSKEY_CHANGED));
  } catch {
    /* no window (a test) */
  }
}

/** Whether a passkey of this member's was saved (or signed in with) on this device. */
export function savedHere(userId: string): boolean {
  try {
    return Boolean(localStorage.getItem(SAVED + userId));
  } catch {
    return false;
  }
}

export function markSaved(userId: string, saved = true, now = new Date()): void {
  try {
    if (saved) localStorage.setItem(SAVED + userId, now.toISOString());
    else localStorage.removeItem(SAVED + userId);
  } catch {
    /* private mode: the prompt comes back next time */
  }
}

/** "אחר כך": the prompt waits 14 days. */
export function laterNow(userId: string, now = Date.now()): void {
  try {
    localStorage.setItem(LATER + userId, String(now + LATER_MS));
  } catch {
    /* private mode: the prompt comes back next time */
  }
}

export function laterActive(userId: string, now = Date.now()): boolean {
  try {
    return Number(localStorage.getItem(LATER + userId) ?? 0) > now;
  } catch {
    return false;
  }
}

/** Whether the prompt shows: not saved on this device, and no "אחר כך" still waiting. */
export function promptDue(userId: string, now = Date.now()): boolean {
  return !savedHere(userId) && !laterActive(userId, now);
}
