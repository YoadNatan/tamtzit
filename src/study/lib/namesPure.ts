import { failText } from "./failText";

/* ── Names, "בוחרים את השם" (docs/study/names.md; SQL section I 2) ──
 * The words and the pure helpers: the join screen's names (the group's
 * link pasted, the 4-digit pad), the notices to a member's other devices,
 * the lock on "שלי", the opener's reset, the lab's gate and the iPhone's
 * first step to the home screen. Loaded lazily with
 * components/NamesParts.tsx (a test runs this file in Node). Every line is
 * impersonal, plural or unmarked, as docs/study/COPY.md asks. The join
 * screen's own two lines (״כבר בקבוצה? בוחרים את השם שלך״, ״עוד לא
 * בקבוצה? הצטרפות״) live in Join.tsx, in the entry chunk; the same words. */

/** The join screen's way in for a member, quoted alike everywhere. */
export const JOIN_NAMES = "כבר בקבוצה? בוחרים את השם שלך";
/** The paste button's words, quoted alike in the install steps and help. */
export const PASTE = "להדביק את קישור הקבוצה";

export const NM = {
  // The join screen: the names, and the group's link when the address has none.
  title: "בוחרים את השם שלך",
  pasteLine: "השמות נפתחים עם קישור הקבוצה. מעתיקים אותו מהוואטסאפ של הקבוצה, וחוזרים לכאן.",
  paste: PASTE,
  pasteHand: "לא הצלחנו לקרוא את מה שהועתק. אפשר להדביק כאן:",
  pasteOther: "מה שהועתק הוא לא קישור של קבוצה. אפשר להדביק כאן את הקישור:",
  field: "קישור הקבוצה או הקוד",
  go: "להמשיך",
  fieldBad: "זה לא נראה כמו קישור של קבוצה. הקוד הוא 6 תווים, בסוף הקישור.",
  otherLink: "להדביק קישור אחר",
  empty: "עוד אין שמות בקבוצה.",
  withLock: "עם נעילה",
  ownerNeeds: "צריך קודם נעילה, ממכשיר שכבר מחובר",
  signingIn: (name: string) => `נכנסים בתור ${name}…`,

  // The pad.
  padTitle: (name: string) => `הנעילה של ${name}`,
  padLabel: "נעילה של 4 ספרות",
  padTyped: (n: number) => `הוקלדו ${n} מתוך 4`,
  padDel: "מחיקת ספרה",
  padBack: "→ חזרה לשמות",
  wrong: (left?: number) =>
    left === 1 ? "נעילה שגויה. נשאר עוד ניסיון אחד." : left !== undefined && left > 1 ? `נעילה שגויה. נשארו עוד ${left} ניסיונות.` : "נעילה שגויה.",
  held: "היו יותר מדי ניסיונות שגויים. אפשר לנסות שוב בעוד רבע שעה.",
  forgot: "שכחת את הנעילה? מי שפתחו את הקבוצה יכולים לאפס אותה.",

  // A notice on the member's other devices (״היום״, and ״שלי״).
  signedIn: "נכנסו בשם שלך ממכשיר חדש",
  wrongTry: "ניסו להיכנס בשם שלך עם נעילה שגויה",
  more: (n: number) => (n === 1 ? "ועוד פעם אחת לפני כן." : `ועוד ${n} פעמים לפני כן.`),
  me: "זה אני",
  cut: "לנתק",
  cutAsk: "לנתק את כל המכשירים האחרים שמחוברים בשם שלך? הם ייצאו תוך שעה לכל היותר. המכשיר הזה נשאר מחובר.",
  cancel: "ביטול",
  cutDone: "המכשירים האחרים נותקו.",
  cutFailed: "הניתוק לא הושלם. אפשר לנסות שוב.",
  offerAdd: "כדי שלא ייכנסו שוב בשם שלך, כדאי להוסיף נעילה של 4 ספרות.",
  offerChange: "מי שנכנסו אולי יודעים את הנעילה. כדאי להחליף אותה.",
  addLock: "להוסיף נעילה",
  changeLock: "להחליף את הנעילה",
  notNow: "לא עכשיו",

  // An owner (the group's opener, or a lab admin) without a lock.
  ownerTitle: "צריך נעילה לשם שלך",
  ownerLine: "לשם שלך יש כלים של מי שפתחו את הקבוצה. בלי נעילה של 4 ספרות אי אפשר להיכנס בו ממכשיר אחר.",
  setLock: "להגדיר נעילה",

  // ״שלי״.
  meTitle: "הכניסה בשם שלך",
  meOff: "בלי נעילה, כל מי שבקבוצה יכולים להיכנס בשם שלך ממכשיר חדש.",
  meAdd: "להוסיף נעילה של 4 ספרות",
  meOn: "יש נעילה של 4 ספרות ✓",
  meOwnerKeep: "לשם שלך הנעילה חובה, אז אפשר רק להחליף אותה.",
  change: "להחליף",
  remove: "להסיר",
  lastSignin: (device: string, when: string) => `כניסה אחרונה ממכשיר אחר: ${device} · ${when}`,
  lastWrong: (device: string, when: string) => `ניסיון אחרון עם נעילה שגויה: ${device} · ${when}`,
  cutAll: "לנתק את המכשירים האחרים",

  // Setting, changing or removing the lock (a sheet).
  stepNew: "4 ספרות חדשות",
  stepAgain: "שוב, לאישור",
  stepCurrent: "הנעילה הנוכחית",
  newHint: "כדאי ספרות שקשה לנחש: לא 1234 ולא שנת לידה.",
  removeLine: "כדי להסיר, מקלידים את הנעילה הנוכחית.",
  mismatch: "הספרות לא תאמו. מתחילים שוב.",
  saved: "הנעילה נשמרה.",
  changed: "הנעילה הוחלפה.",
  removed: "הנעילה הוסרה.",
  notHereLock: "אי אפשר להגדיר כאן נעילה לשם הזה.",

  // Signing out (״יציאה מהמכשיר הזה״).
  outPlain: "לצאת מהמכשיר הזה? כדי לחזור, בוחרים את השם שלך במסך הכניסה.",
  outLock: "לצאת מהמכשיר הזה? כדי לחזור, בוחרים את השם שלך ומקלידים את הנעילה.",
  outOwner: "לצאת מהמכשיר הזה? בלי נעילה אי אפשר לחזור לשם שלך. כדאי להגדיר נעילה קודם.",

  // The opener's help for a member (״שלי״ ← ״הקבוצה״).
  reset: "לאפס נעילה ולנתק",
  resetAsk: (name: string) => `לאפס את הנעילה של ${name} ולנתק את כל המכשירים שמחוברים בשם הזה? אחר כך נכנסים בבחירת השם, בלי נעילה.`,
  resetYes: "לאפס ולנתק",
  resetDone: (name: string) => `הנעילה של ${name} אופסה, והמכשירים נותקו.`,

  // ״השוואת מודלים״ for an owner without a lock.
  labLine: "השוואת מודלים נפתחת רק אחרי שמגדירים נעילה של 4 ספרות לשם שלך.",

  // The iPhone's first step to the home screen (and another app's browser).
  installTitle: "1. מעתיקים את קישור הקבוצה",
  // Why copy it: the icon's own fallback (step 3 says what to tap), or the other browser's way in.
  installLineIcon: "אם האייקון לא יציג את השמות של הקבוצה, מדביקים בו את הקישור.",
  installLineOther: "איתו בוחרים את השם שלך גם בדפדפן אחר.",
  installCopy: "העתקה",
  installCopied: "הקישור הועתק ✓",
  installHand: "לא הצלחנו להעתיק. אפשר לסמן את הקישור ולהעתיק:",
  installLabel: "קישור הקבוצה",
  installFailed: "לא הצלחנו להכין את קישור הקבוצה. אפשר לנסות שוב בעוד רגע.",
} as const;

/* ── What kind of device a notice names ── */

/** server/study/names.ts's labels, in words. */
export const DEVICE_NAMES: Readonly<Record<string, string>> = {
  iphone: "אייפון",
  ipad: "אייפד",
  android: "טלפון אנדרואיד",
  mac: "מחשב מק",
  windows: "מחשב",
  computer: "מחשב",
};

export function deviceName(label: string | null | undefined): string {
  return DEVICE_NAMES[label ?? ""] ?? "מכשיר";
}

/** "היום, 14:02", "אתמול, 14:02" or "8.12, 14:02", Israel time. */
export function whenText(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
  const time = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hour12: false });
  const at = day(d);
  if (at === day(now)) return `היום, ${time}`;
  if (at === day(new Date(now.getTime() - 86_400_000))) return `אתמול, ${time}`;
  const [, m, dd] = at.split("-");
  return `${Number(dd)}.${Number(m)}, ${time}`;
}

/* ── The group's link ── */

/** The group's invite code (6 letters and digits, upper case) a text
 *  carries, or null: the invite link (…?join=ABC123), the invite message
 *  (״…(קוד: ABC123)״) or the code alone. A personal code is not one. */
export function groupCodeFrom(raw: string | null | undefined): string | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const link = /[?&]join=([0-9A-Za-z]{6})(?![0-9A-Za-z])/.exec(text);
  if (link) return link[1].toUpperCase();
  const bare = text.replace(/[\s-]/g, "");
  if (/^[0-9A-Za-z]{6}$/.test(bare)) return bare.toUpperCase();
  const said = /קוד:\s*([0-9A-Za-z]{6})(?![0-9A-Za-z])/.exec(text);
  return said ? said[1].toUpperCase() : null;
}

/** 4 digits, as the lock is. */
export const lockOk = (s: string) => /^[0-9]{4}$/.test(s);

/* ── The notices ── */

export type NameNotice = { id: number; kind: "signin" | "wrong"; label: string; at: string };

/** The server's rows as notices (anything else dropped), newest first. */
export function noticesFrom(data: unknown): NameNotice[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === "object"))
    .filter((n) => typeof n.id === "number" && (n.kind === "signin" || n.kind === "wrong") && typeof n.at === "string")
    .map((n) => ({ id: n.id as number, kind: n.kind as "signin" | "wrong", label: typeof n.label === "string" ? n.label : "", at: n.at as string }))
    .sort((a, b) => b.id - a.id);
}

/** The notices this device has not answered yet (after `seen`), newest first. */
export function unanswered(notices: NameNotice[], seen: number): NameNotice[] {
  return notices.filter((n) => n.id > seen);
}

/* ── Failures ── */

const FAIL: Readonly<Record<string, string>> = {
  "group not found": "הקישור הזה לא מוביל לקבוצה. אולי קוד ההזמנה הוחלף: מבקשים מהקבוצה קישור חדש.",
  "name not found": "השם הזה כבר לא בקבוצה.",
  "not here": "אי אפשר להיכנס מכאן בשם הזה. מי שפתחו את הקבוצה יכולים לעזור.",
  "owner needs lock": "קודם מגדירים נעילה לשם הזה, במכשיר שכבר מחובר.",
  "names off": "כניסה בבחירת השם לא זמינה כרגע. אפשר לנסות שוב מאוחר יותר.",
  "too many tries": "היו יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה.",
  held: NM.held,
  "sign-in failed": "הכניסה לא הושלמה. אפשר לנסות שוב.",
  owner: "לשם שלך הנעילה חובה. אפשר להחליף אותה, לא להסיר.",
  "bad lock": "הנעילה היא 4 ספרות.",
};

/** Every code the names' endpoint and RPCs answer with words of their own here. */
export const NAMES_FAIL_CODES: readonly string[] = [...Object.keys(FAIL), "wrong lock"];

/** A refusal of names in words (`left`: the tries before the hold; `lock`:
 *  the member's own lock, where "not here" is about setting one); anything
 *  else (the network, a session that ended) as failText words it. */
export function namesFail(code: string, left?: number, lock = false): string {
  if (code === "wrong lock") return NM.wrong(left);
  if (lock && code === "not here") return NM.notHereLock;
  return Object.prototype.hasOwnProperty.call(FAIL, code) ? FAIL[code] : failText(code, "group");
}
