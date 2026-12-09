/* ── How a summary is written: the group's settings for one lecture ──
 *
 * docs/study/summaries.md. Chosen at upload ("איך לכתוב את הסיכום") for the
 * group's summary, or for a version of a ready summary in another length
 * ("לכתוב מחדש באורך אחר"), which is kept beside the group's text and never
 * replaces it.
 *
 *   length  "short" (תמציתי), "normal" (רגיל) or "long" (מפורט): the part's
 *           word target times LENGTH_FACTOR, and one line on how to spend it
 *   boxes   the "הרחבה (לא מהשקפים)" boxes of outside knowledge; on by default
 *   hebrew  the Hebrew term beside an English one, at its first mention
 *   exam    a "למבחן" box at the end of each part
 *
 * The default is the summary as it was always written. A lecture with the
 * default settings sends the writer exactly the request it got before: no
 * line is added and the word target is the same number, so the quality the
 * group knows cannot change (the unit test compares the requests byte for
 * byte). Every other setting adds lines after the request's word target and
 * before its last line; the system prompt and the deck, the cached prefix,
 * never change. The lines only narrow or redirect the system prompt's rules:
 * completeness and fidelity to the slides hold in every setting.
 *
 * The same rules are in SQL (study_private.style_ok, section SM): what a
 * lecture keeps in study_lectures.style and a version's key in
 * study_versions.style. */

import { STYLE_KEY } from "./styleKey.js";

export type SummaryLength = "short" | "normal" | "long";
export type SummaryStyle = { length: SummaryLength; boxes: boolean; hebrew: boolean; exam: boolean };

export const LENGTHS: readonly SummaryLength[] = ["short", "normal", "long"];
export const DEFAULT_STYLE: Readonly<SummaryStyle> = Object.freeze({ length: "normal", boxes: true, hebrew: false, exam: false });

/** The word target's factor: about 1.4 and 2.8 times the slide text instead of 2. */
export const LENGTH_FACTOR: Readonly<Record<SummaryLength, number>> = Object.freeze({ short: 0.7, normal: 1, long: 1.4 });

const KEYS = new Set(["length", "boxes", "hebrew", "exam"]);

/** A stored or sent style: an object whose keys are only these four, each of
 *  its kind, missing ones taking the default. Anything else is null, never a
 *  guess (the server answers 400, the database refuses the row). */
export function readStyle(v: unknown): SummaryStyle | null {
  if (v === null || v === undefined) return { ...DEFAULT_STYLE };
  if (typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (Object.keys(o).some((k) => !KEYS.has(k))) return null;
  const length = o.length ?? DEFAULT_STYLE.length;
  if (typeof length !== "string" || !(LENGTHS as readonly string[]).includes(length)) return null;
  const out: SummaryStyle = { ...DEFAULT_STYLE, length: length as SummaryLength };
  for (const k of ["boxes", "hebrew", "exam"] as const) {
    if (o[k] === undefined) continue;
    if (typeof o[k] !== "boolean") return null;
    out[k] = o[k] as boolean;
  }
  return out;
}

export function isDefault(s: SummaryStyle): boolean {
  return s.length === DEFAULT_STYLE.length && s.boxes === DEFAULT_STYLE.boxes && s.hebrew === DEFAULT_STYLE.hebrew && s.exam === DEFAULT_STYLE.exam;
}

/** What a lecture keeps: only what differs from the default; null for the default. */
export function storedStyle(s: SummaryStyle): Partial<SummaryStyle> | null {
  const out: Partial<SummaryStyle> = {};
  if (s.length !== DEFAULT_STYLE.length) out.length = s.length;
  if (s.boxes !== DEFAULT_STYLE.boxes) out.boxes = s.boxes;
  if (s.hebrew !== DEFAULT_STYLE.hebrew) out.hebrew = s.hebrew;
  if (s.exam !== DEFAULT_STYLE.exam) out.exam = s.exam;
  return Object.keys(out).length ? out : null;
}

export { STYLE_KEY };

export function styleKey(s: SummaryStyle): string {
  return [s.length, s.boxes ? "" : "nobox", s.hebrew ? "he" : "", s.exam ? "exam" : ""].filter(Boolean).join("-");
}

export function styleFromKey(key: string): SummaryStyle | null {
  const m = STYLE_KEY.exec(key);
  if (!m) return null;
  return { length: m[1] as SummaryLength, boxes: !m[2], hebrew: !!m[3], exam: !!m[4] };
}

/** How much text a part writes in this style, against the default's: its
 *  length's factor, and a little more for the "למבחן" box (shared/study/
 *  batch.ts prices a batch with it). */
export function outputFactor(s: SummaryStyle): number {
  return LENGTH_FACTOR[s.length] + (s.exam ? 0.1 : 0);
}

/** The part's word target in this length: the default's own number for
 *  "normal" (byte-identical requests), else scaled and rounded to 50 words. */
export function styledTarget(target: number, s: SummaryStyle): number {
  if (s.length === "normal") return target;
  return Math.max(s.length === "short" ? 200 : 250, Math.round((target * LENGTH_FACTOR[s.length]) / 50) * 50);
}

/** The settings' lines in the part's request, after its word target; [] for
 *  the default. Each one narrows or redirects a rule of the system prompt
 *  and says so; none of them loosens completeness or fidelity. */
export function styleLines(s: SummaryStyle): string[] {
  if (isDefault(s)) return [];
  const out = [
    "The study group chose how this lecture's summary is written. Each setting below changes only what it names; every other rule still holds, above all completeness and fidelity to the slides:",
  ];
  if (s.length === "short")
    out.push(
      "- Concise: the word target above is lower than usual on purpose. Every fact of your slides still appears. Save the words with the LENGTH rules' cuts, all of them: no bridge between facts beyond what the reader needs to follow, an explanation only for a term a third-year student is unlikely to know, at most one short clause of meaning per fact, and at most one הרחבה box in this part.",
    );
  if (s.length === "long")
    out.push(
      "- Detailed: the word target above is higher than usual on purpose. Spend it on explaining the lecture's own facts, never on new ones: spell out each mechanism as a causal chain, step by step; connect facts with the bridges the LENGTH rules allow; explain every term a third-year student may not know; and give each rule on the slides its reason. A specific fact that is not in the lecture still goes in a הרחבה box or nowhere, and the limits on boxes are unchanged.",
    );
  if (!s.boxes)
    out.push(
      '- No outside knowledge: write no "> **הרחבה (לא מהשקפים):**" box in this part. Everything comes from the lecture. Where the BEFORE YOU FINISH step would give a textbook reason in a box, leave that reason out.',
    );
  if (s.hebrew)
    out.push(
      "- Hebrew terms too: at the first mention in your part of an English term for a structure, process, cell, life stage, sign or general concept that has a standard Hebrew medical term, add the Hebrew term after it in parentheses, as in ה-food vacuole (בועית המזון). Not for names of drugs, brands, organisms, genes, enzymes, receptors or other molecules, not for abbreviations, and not where the Hebrew would only be the English word in Hebrew letters. A term that also needs its short explanation gets one parenthesis with both, the Hebrew term first. Keep to one parenthesis per sentence: when a sentence would need two, give the Hebrew term to the less familiar one.",
    );
  if (s.exam)
    out.push(
      '- Exam focus: end the part (in the last part, before "## טבלאות השוואה") with one box that starts "> **למבחן:**", then 2 to 5 short sentences that restate the facts of this part an exam is most likely to test: mechanisms, numbers, first-line choices, contraindications, distinguishing features and classic clinical clues. Each sentence ends with its tag, and nothing in the box is new. The label says what the box is for, so its sentences state the facts without calling them important. It is the only box besides the two the format names, and it is not counted in the word target.',
    );
  return out;
}
