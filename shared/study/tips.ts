/* ── Practice tips and nudges, pure (slice 1, practice first:
 * docs/study/practice-first.md) ──
 *
 * One short line at five places: מה ליצור ("make"), a set's end ("setEnd"),
 * ״היום״ ("today"), an exam's countdown ("exam") and the card after reading
 * ("after"). A tip says how to practise better; a nudge says to practise
 * now. At most one a day, tips and nudges together, on the member's device
 * (package PF keeps TipMemory in localStorage, study-tips:<user>): the tip
 * shown first that day may show again that day, at its place, without
 * counting again; ״הבנתי״ hides it for good. Each has a limit of days it
 * shows on (`max`): a tip 2, a nudge 3, T1 and T5 once (both are about the
 * first time). The facts come from the screens (section D's
 * study_my_practice_step and the set's result); nothing here reads a
 * database, a clock or the device. `off` is for slice 2's switch under
 * ״אוטומציות״ ← ״טיפים לתרגול״; nothing sets it in slice 1. Slice 2 adds a
 * sixth place, the reader ("reader"): N2, under the title of a lecture read
 * before today, in ״קריאה רגילה״, is only a link to ״חזרה מהזיכרון״ (its
 * text is empty). No React. */

export type TipId = "T1" | "T2" | "T3" | "T4" | "T5" | "T6" | "T7" | "N1" | "N2";
export type TipPlace = "make" | "setEnd" | "today" | "exam" | "after" | "reader";

/** What the screens know when they ask for a tip; each tip reads its own
 *  place's facts, and a place left out makes its tips (but T1) not eligible. */
export interface TipFacts {
  /** מה ליצור: sets made on the lecture in the last 7 days (the plan's
   *  inputs.recent), and whether the lecture's course has a past exam. */
  make?: { recentSets: number; courseExam: boolean };
  /** A set's end: the member's first try of it, the score, and whether any
   *  answer was wrong (so ״הטעויות שלי״ has something). */
  setEnd?: { first: boolean; right: number; total: number; mistakes: boolean };
  /** ״היום״: the member practised from one lecture only lately (section D's
   *  tips.one_lecture). */
  today?: { oneLecture: boolean };
  /** An exam's countdown, the first time the member sees it. */
  exam?: { first: boolean };
  /** The card after reading: the lecture was read, and how many lectures
   *  read in the last 14 days are not practised yet (tips.unpractised). */
  after?: { read: boolean; unpractised: number };
  /** The reader (slice 2): the member read the lecture before today, and
   *  the reading mode of ״תצוגה״. */
  reader?: { readBefore: boolean; mode: "normal" | "skim" | "recall" };
}

export interface Tip {
  id: TipId;
  kind: "tip" | "nudge";
  place: TipPlace;
  /** The days it may show on, at most. */
  max: number;
  /** Whether the facts call for it. */
  when: (f: TipFacts) => boolean;
  text: (f: TipFacts) => string;
  /** A link's words after the line (the place decides where it goes). */
  link?: string;
}

/** What the device remembers: the day of the last tip and which it was,
 *  how many days each has shown on, the ones hidden for good, the switch. */
export interface TipMemory {
  day: number | null;
  today: TipId | null;
  counts: Readonly<Partial<Record<TipId, number>>>;
  dismissed: readonly TipId[];
  off: boolean;
}

export const EMPTY_TIPS: TipMemory = Object.freeze({ day: null, today: null, counts: Object.freeze({}), dismissed: Object.freeze([]), off: false });

/** T2's line: a first try under this share of right answers. */
export const LOW_SCORE = 0.6;

export const TIPS: Readonly<Record<TipId, Tip>> = Object.freeze({
  T1: {
    id: "T1",
    kind: "tip",
    place: "make",
    max: 1,
    when: () => true,
    text: () => "עדיף לפתור 5 שאלות אחרי כל הרצאה מאשר 50 בשבוע של המבחן.",
  },
  T2: {
    id: "T2",
    kind: "tip",
    place: "setEnd",
    max: 2,
    when: (f) => !!f.setEnd && f.setEnd.first && f.setEnd.total > 0 && f.setEnd.right / f.setEnd.total < LOW_SCORE && f.setEnd.mistakes,
    text: () => "ציון נמוך בפעם הראשונה זה צפוי. השאלות שטעית בהן חוזרות ב״הטעויות שלי״.",
  },
  T3: {
    id: "T3",
    kind: "tip",
    place: "make",
    max: 2,
    when: (f) => (f.make?.recentSets ?? 0) >= 3,
    text: (f) => `יש כבר ${f.make?.recentSets ?? 0} סטים על ההרצאה הזו. כדאי לתרגל הרצאה אחרת ולחזור לזו בעוד כמה ימים.`,
  },
  T4: {
    id: "T4",
    kind: "tip",
    place: "today",
    max: 2,
    when: (f) => !!f.today?.oneLecture,
    text: () => "תרגול מכמה הרצאות קשה יותר, אבל מה שלומדים ככה נשאר בזיכרון יותר זמן.",
    link: "לתרגל מכמה הרצאות ‹",
  },
  T5: {
    id: "T5",
    kind: "nudge",
    place: "exam",
    max: 1,
    when: (f) => !!f.exam?.first,
    text: () => "כדאי לפזר את התרגול על הימים שנשארו, ולא להשאיר לסוף.",
  },
  T6: {
    id: "T6",
    kind: "tip",
    place: "after",
    max: 2,
    when: (f) => !!f.after?.read && f.after.unpractised >= 2,
    text: () => "גם 5 שאלות מספיקות. העיקר לתרגל ביום הקריאה.",
  },
  T7: {
    id: "T7",
    kind: "tip",
    place: "make",
    max: 2,
    when: (f) => !!f.make?.courseExam,
    text: () => "יש בקורס מבחן קודם. אפשר להדביק ממנו שאלה ב״דוגמה לסגנון״, והשאלות ייכתבו בסגנון שלו.",
  },
  N1: {
    id: "N1",
    kind: "nudge",
    place: "after",
    max: 3,
    when: (f) => !!f.after?.read,
    text: () => "כדאי לתרגל עוד היום. לענות על שאלות עוזר לזכור יותר מלקרוא שוב.",
  },
  N2: {
    id: "N2",
    kind: "nudge",
    place: "reader",
    max: 3,
    when: (f) => !!f.reader?.readBefore && f.reader.mode === "normal",
    text: () => "",
    link: "לחזור על ההרצאה מהזיכרון ‹",
  },
});

/** Which tip a place offers first, when more than one is eligible. */
export const ORDER: Readonly<Record<TipPlace, readonly TipId[]>> = Object.freeze({
  make: ["T3", "T1", "T7"],
  setEnd: ["T2"],
  today: ["T4"],
  exam: ["T5"],
  after: ["T6", "N1"],
  reader: ["N2"],
});

/** The tip to show at `place` on study day `day` (shared/study/day.ts), or
 *  null. One a day for tips and nudges together: once a tip showed today,
 *  only it may show again today, at its own place, while the facts still
 *  call for it and it is not hidden. Otherwise the first in ORDER[place]
 *  the facts call for, not hidden and under its limit of days. */
export function pickTip(place: TipPlace, facts: TipFacts, m: TipMemory, day: number): TipId | null {
  if (m.off) return null;
  const hidden = (id: TipId) => m.dismissed.includes(id);
  if (m.day === day && m.today) {
    const t = TIPS[m.today];
    return t && t.place === place && !hidden(t.id) && t.when(facts) ? t.id : null;
  }
  for (const id of ORDER[place]) {
    const t = TIPS[id];
    if (t.when(facts) && !hidden(id) && (m.counts[id] ?? 0) < t.max) return id;
  }
  return null;
}

/** The memory after `id` showed on `day`: counted once a day (a screen that
 *  draws twice, or comes back to it, does not count it again). */
export function markShown(m: TipMemory, id: TipId, day: number): TipMemory {
  if (m.day === day && m.today === id) return m;
  return { ...m, day, today: id, counts: { ...m.counts, [id]: (m.counts[id] ?? 0) + 1 } };
}

/** ״הבנתי״: the tip never shows again on this device. */
export function dismiss(m: TipMemory, id: TipId): TipMemory {
  return m.dismissed.includes(id) ? m : { ...m, dismissed: [...m.dismissed, id] };
}
