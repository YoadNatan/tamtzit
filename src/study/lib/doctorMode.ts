/* ── הדוקטור's modes, message by message (docs/study/doctor.md "Modes") ──
 *
 * One chat holds every mode: each message is answered in its own mode, and
 * the answer shows which. The member picks one, or "אוטומטי" (the default):
 * then each message is answered in the mode its words ask for, and a message
 * that asks nothing new goes on in the chat's last mode. The rules read the
 * words only (no model call): instant, free, the same while they type (the
 * composer's pill shows the mode coming) and when they send. Pinned by
 * doctorMode.test.ts. Imported only by the chat's lazy chunk. */

import type { Act, Mode } from "./doctor";

/** The member's choice: one mode, or "auto" (each message's own). */
export type Pick = Mode | "auto";
export const PICKS: readonly Pick[] = ["auto", "explain", "deep", "practice"];
const isPick = (v: unknown): v is Pick => PICKS.includes(v as Pick);

const norm = (s: string) =>
  s
    .replace(/[֑-ׇ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** "לבחון אותי", "תשאלו אותי", "תנו לי שאלה", "לתרגל", "שאלה הבאה", "quiz". */
const PRACTICE = [
  /תרגל|תרגול/,
  /(?:^|[\sו])(?:ת?שאל[יו]?|לשאול|ת?בחנ[יו]|ת?בחן|לבחון) אות(?:י|נו)(?=$|[\s.,?])/,
  /(?:^|[\sו])(?:ת[ןנ][יו]?|לתת) לי (?:\S+ )?שאל(?:ה|ות)(?=$|[\s.,?])/,
  /שאלה הבאה|קוויז|quiz|test me/,
];
/** Simpler, shorter, again: "בפשטות", "לא הבנתי", "בקצרה", "לסכם". */
const SIMPLER = /בפשטות|פשוט יותר|במילים פשוטות|לא הבנתי|לא מבי[ןנ]|לא ברור|מבולבל|בקצרה|לסכם|תסכ[םמ]/;
/** Beyond the slides: mechanisms, links, comparisons, the clinic. */
const DEEP =
  /לעומק|להעמיק|העמקה|תעמיק|מנגנו[ןנ]|פתופיזיולוג|פתוגנז|קשר בין|מתקשר|קשור(?:ה|ים|ות)? ל|ההבדל|הבדלים|להשוות|השוואה|לעומת|קליני|משמעות|מעבר לשקפים/;
/** A plain explanation: "להסביר", "מה זה", "מהו", "דוגמה". */
const EXPLAIN = /הסבר|הסביר|תסביר|דוגמ|(?:^|\s)מה (?:זה|זו|זאת)(?=$|[\s.,?])|(?:^|\s)מה[וי](?=$|[\s.,?])/;

/** The mode a message's words ask for, or null when they ask nothing new.
 *  Practice first ("לבחון אותי על המנגנון" is practice), then simpler ("לא
 *  הבנתי את המנגנון" is an explanation), then deeper, then a plain question. */
export function cueOf(text: string): Mode | null {
  const t = norm(text);
  if (!t) return null;
  if (PRACTICE.some((r) => r.test(t))) return "practice";
  if (SIMPLER.test(t)) return "explain";
  if (DEEP.test(t)) return "deep";
  if (EXPLAIN.test(t)) return "explain";
  return null;
}

/** "אוטומטי": the words' mode, else the chat's last, else הסבר. */
export function autoMode(text: string, last: Mode | null): Mode {
  return cueOf(text) ?? last ?? "explain";
}

/** An act's own mode: a question and its hint are practice, "לדבר על זה"
 *  explains, "נראה לי שזה לא נכון" goes on in the last mode. */
export function actMode(act: Act, last: Mode | null, fallback: Mode): Mode {
  switch (act.k) {
    case "next":
    case "hint":
      return "practice";
    case "talk":
      return "explain";
    default:
      return last ?? fallback;
  }
}

/** A suggestion's mode (a follow-up, a starter): its words', else the pick's. */
export function chipMode(text: string, pick: Pick, last: Mode | null): Mode {
  return cueOf(text) ?? (pick === "auto" ? (last ?? "explain") : pick);
}

/** Where a chat's start points: one of each mode, in the member's words. */
export const STARTERS: ReadonlyArray<{ mode: Mode; text: string }> = [
  { mode: "explain", text: "להסביר את העיקר בקצרה" },
  { mode: "deep", text: "מה חשוב להבין כאן לעומק?" },
  { mode: "practice", text: "לבחון אותי על זה" },
];
/** The practice starter, and the step to practice after an answer. */
export const PRACTICE_IT = STARTERS[2].text;

const KEY = "study-dr-pick";
/** The pick on this phone ("auto" until another is chosen). */
export function readPick(): Pick {
  try {
    const v = localStorage.getItem(KEY);
    return isPick(v) ? v : "auto";
  } catch {
    return "auto";
  }
}
export function keepPick(p: Pick): void {
  try {
    if (p === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, p);
  } catch {
    /* private mode: the pick lasts this visit */
  }
}
