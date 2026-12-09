/* ── How the doctor answers, kept on this phone (docs/study/doctor.md, "Answers their way") ──
 * The answer settings (length, terms, the exam box, the self-check box) go
 * with each message to the server, only when one differs from the defaults
 * (styleBody), so a member who never opens the settings sends what was
 * always sent. The text size and the follow-ups stay on the phone. Every
 * read and write survives a phone with no storage. Imported only by the
 * chat's lazy chunk. Pinned by doctorStyle.test.ts. */

export type Length = "short" | "normal" | "long";
export type Terms = "en" | "he";
export type Size = "s" | "m" | "l";
export type Style = { length: Length; terms: Terms; exam: boolean; check: boolean; size: Size; follow: boolean };
/** What the server reads (server/study/chat.ts readStyle). */
export type StyleBody = Pick<Style, "length" | "terms" | "exam" | "check">;

export const LENGTHS: readonly Length[] = ["short", "normal", "long"];
export const TERMS: readonly Terms[] = ["en", "he"];
export const SIZES: readonly Size[] = ["s", "m", "l"];
export const DEFAULT_STYLE: Style = { length: "normal", terms: "en", exam: true, check: false, size: "m", follow: true };

const KEY = "study-dr-style";
const KEYS = Object.keys(DEFAULT_STYLE) as Array<keyof Style>;

/** The settings kept on this phone; anything missing or off is its default. */
export function readStyle(): Style {
  try {
    const raw = localStorage.getItem(KEY);
    const o: unknown = raw ? JSON.parse(raw) : null;
    if (!o || typeof o !== "object" || Array.isArray(o)) return DEFAULT_STYLE;
    const v = o as Record<string, unknown>;
    const one = <T>(x: unknown, all: readonly T[], d: T): T => (all.includes(x as T) ? (x as T) : d);
    const flag = (x: unknown, d: boolean) => (typeof x === "boolean" ? x : d);
    return {
      length: one(v.length, LENGTHS, DEFAULT_STYLE.length),
      terms: one(v.terms, TERMS, DEFAULT_STYLE.terms),
      exam: flag(v.exam, DEFAULT_STYLE.exam),
      check: flag(v.check, DEFAULT_STYLE.check),
      size: one(v.size, SIZES, DEFAULT_STYLE.size),
      follow: flag(v.follow, DEFAULT_STYLE.follow),
    };
  } catch {
    return DEFAULT_STYLE;
  }
}

/** Every setting as it comes (nothing to go back to). */
export const sameAsDefault = (s: Style): boolean => KEYS.every((k) => s[k] === DEFAULT_STYLE[k]);

/** Keeps the settings (the defaults leave nothing behind). */
export function keepStyle(s: Style): void {
  try {
    if (sameAsDefault(s)) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* a phone with no storage: the settings last until the chat closes */
  }
}

/** What goes to the server: the answer settings, or nothing when they are the defaults. */
export function styleBody(s: Style): StyleBody | null {
  const body: StyleBody = { length: s.length, terms: s.terms, exam: s.exam, check: s.check };
  return (Object.keys(body) as Array<keyof StyleBody>).every((k) => body[k] === DEFAULT_STYLE[k]) ? null : body;
}
