/* ── ״אוטומציות״: what happens without a press, as data (slice 2, spec F7;
 * docs/study/review.md) ──
 *
 * The screen under ״שלי״ lists, in three sections, everything the app does
 * by itself, with whose budget it uses (never an amount: the group's
 * amounts show only in ״שלי״) and its limit. Slice 2 fills ״אישי״: the
 * review switch (the member's own, section D 2), the practice tips (kept on
 * the device, tipsStore) and the key facts of each summary (a switch only
 * the group's opener flips, in SQL; shown only). Later slices add rows here
 * without moving any; the screen renders whatever autoRows gives. Pure: no
 * React, no database. */

import type { Flags } from "./flags.js";

export type AutoSection = "group" | "personal" | "recent";

/** The sections, in the spec's order. */
export const AUTO_SECTIONS: ReadonlyArray<{ id: AutoSection; title: string }> = [
  { id: "group", title: "לכל הקבוצה" },
  { id: "personal", title: "אישי" },
  { id: "recent", title: "מה קרה לאחרונה" },
];

/** The flags a row reads (a build's flags, or any of them for tests). */
export type AutoFlags = Pick<Flags, "review" | "practiceFirst">;

export type AutoRow = {
  id: "review" | "tips" | "points";
  section: AutoSection;
  /** Whether the row shows in this build. */
  on: (f: AutoFlags) => boolean;
  name: string;
  /** What it does. */
  what: string;
  cost: string;
  /** Its limit. */
  cap: string;
  /** A line under it: where it is kept, or where it is switched. */
  note?: string;
  /** "switch": the member's own, saved for her; "device": a switch kept on
   *  this device; "readonly": its state (AUTO_STATE), switched elsewhere. */
  control: "switch" | "device" | "readonly";
};

/** A read-only row's state. */
export const AUTO_STATE = { on: "פועל", off: "כבוי" } as const;

export const AUTOS: readonly AutoRow[] = [
  {
    id: "review",
    section: "personal",
    on: (f) => f.review,
    name: "חזרה על הרצאות",
    what: "הרצאות שקראת חוזרות ב״החזרה של היום״ אחרי יום, 3, 7, 14 ו-30 ימים.",
    cost: "בחינם",
    cap: "עד 2 ביום, 4 או 8 שאלות בכל פעם.",
    control: "switch",
  },
  {
    id: "tips",
    section: "personal",
    on: (f) => f.practiceFirst,
    name: "טיפים לתרגול",
    what: "טיפ או תזכורת קצרה, כשזה מתאים.",
    cost: "בחינם",
    cap: "אחד ביום לכל היותר.",
    note: "נשמר במכשיר הזה.",
    control: "device",
  },
  {
    id: "points",
    section: "personal",
    on: () => true,
    name: "עובדות מרכזיות מכל סיכום",
    what: "מסמנים את העובדות המרכזיות בכל סיכום חדש, פעם אחת לכל הקבוצה.",
    cost: "מהתקציב החודשי של הקבוצה",
    cap: "ממשיכים עד התקרה החודשית, יחד עם הסיכום.",
    note: "את זה מפעילים ומכבים רק מי שפתחו את הקבוצה.",
    control: "readonly",
  },
];

/** A section's rows in this build, in order. */
export function autoRows(section: AutoSection, f: AutoFlags): AutoRow[] {
  return AUTOS.filter((r) => r.section === section && r.on(f));
}

/** Whether ״שלי״ shows ״אוטומציות״ at all (later: assoc, related, topics too). */
export const autosOn = (f: Pick<Flags, "review">): boolean => f.review;
