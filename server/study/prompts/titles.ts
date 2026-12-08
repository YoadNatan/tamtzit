/* ── A lecture's names (section TL, docs/study/titles.md) ──
 * What the model is asked for a lecture's title and the Hebrew line under it:
 * in the outline's own call (OUTLINE_INSTRUCTIONS, summary.ts) for a new
 * lecture, and in the backfill's call (server/study/titlesBackfill.ts) for the
 * lectures already there, from what is stored of them. What comes back is
 * checked by shared/study/titles.ts (contentTitle, hebrewLine); a title that
 * is missing or not usable leaves the file's own, cleaned. */

/** The two fields' rules, the same in both calls. */
export const TITLE_RULES = `- "title": the lecture's topic as a textbook or a course syllabus names it, in the language of the slides (English slides, an English title), in normal capitals (never all capitals), at most 60 characters. Add the field's common abbreviation in parentheses when there is one. Examples: "Deep Vein Thrombosis (DVT)", "Chronic Kidney Disease (CKD)", "Iron Deficiency Anemia", "Pancreatitis", "Heart Failure: Classification and Treatment". Never the file's leftovers: no dates, years, version marks, file names, course codes, the year of study, "students", the lecturer's name, or words such as "Lecture" or "Presentation".
- "subtitle": one short line in Hebrew under the title that says what the lecture covers, at most 90 characters, with no full stop at its end: a phrase of nouns, never a sentence to the reader (no "you", no verb in the second person), so that it reads the same to everyone. Keep English terms in English. Do not repeat the title. Example: "סוגי אנמיה, המנגנונים ודוגמאות קליניות".`;

/** A lecture as the backfill's claim gives it (study_titles_claim). */
export type TitleLecture = {
  title: string;
  source_name?: string | null;
  course?: string | null;
  headings?: unknown;
  slides?: unknown;
};

/** The backfill's instructions: one call names a batch of one group's lectures. */
export const TITLES_SYSTEM = `You name the lectures of a medical school course in a Hebrew study app. For each lecture below you get what is stored of it: the title it was uploaded with (often its file's name), the file's name, its course, the headings of its summary's parts and the text of its first slides. Give every lecture its names, with its number as "n":
${TITLE_RULES}`;

/** At most this much of a lecture's first slides goes into the request. */
const SLIDES_CHARS = 1_200;
/** At most this many of its parts' headings. */
const MAX_HEADINGS = 12;

const str = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

/** A stored slide's title and lines, without its tables, notes or pictures. */
function slideLines(s: unknown): string {
  if (!s || typeof s !== "object") return "";
  const o = s as { n?: unknown; title?: unknown; lines?: unknown };
  const title = str(o.title);
  const out = [`[${typeof o.n === "number" ? o.n : "?"}]${title ? ` ${title}` : ""}`];
  for (const line of Array.isArray(o.lines) ? o.lines : []) {
    const t = str(line);
    if (t && t !== title) out.push(t);
  }
  return out.length > 1 || title ? out.join("\n") : "";
}

/** The backfill's request: each lecture numbered from 1, with what is stored of it. */
export function titlesRequest(lectures: TitleLecture[]): string {
  return lectures
    .map((l, i) => {
      const lines = [`## Lecture ${i + 1}`, `Uploaded as: "${str(l.title)}"`];
      if (str(l.source_name)) lines.push(`File: "${str(l.source_name)}"`);
      if (str(l.course)) lines.push(`Course: "${str(l.course)}"`);
      const headings = (Array.isArray(l.headings) ? l.headings : []).map(str).filter(Boolean).slice(0, MAX_HEADINGS);
      if (headings.length) lines.push(`Parts: ${headings.join(" · ")}`);
      const slides = (Array.isArray(l.slides) ? l.slides : []).slice(0, 3).map(slideLines).filter(Boolean).join("\n\n");
      if (slides) lines.push("First slides:", slides.length > SLIDES_CHARS ? `${slides.slice(0, SLIDES_CHARS)}…` : slides);
      return lines.join("\n");
    })
    .join("\n\n");
}
