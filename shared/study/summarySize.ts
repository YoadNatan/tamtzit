import { LENGTH_FACTOR, styledTarget, type SummaryStyle } from "./summaryStyle.js";

/* ── How long a summary is: its pages and its reading time ──
 *
 * docs/study/summaries.md. The line under a summary's title ("כ-12 עמודים ·
 * זמן קריאה כ-25 דקות"), the same for a version in another length, and the
 * upload's guess for each length before anything is written.
 *
 * Pages are the PDF's (shared/study/print-css.ts): A4 at 11pt, a title page
 * and a table of contents (a line for each ## and ### heading), each part from
 * a new page, a picture at most 95 mm high and never split. They are counted
 * from the text, so they are "כ-": the PDF itself says its own number when it
 * is made. The numbers below were measured against the renderer
 * (server/study/pdf.ts) on 22 synthetic summaries of 176 parts in the
 * writer's shapes (paragraphs with lead-ins, lists, tables, boxes, pictures):
 * 162 parts came out exact and the rest within a page; 21 of the 22 summaries
 * within a page, the other within two (docs/study/summaries.md). Reading
 * is at a study pace, slower than a novel: about 150 words a minute, and a
 * little more for each picture and each table row.
 *
 * Pure, so the phone and the tests count alike. */

/** Words outside tables on a full page (11pt, line height 1.6), headings and list text included. */
export const WORDS_PER_PAGE = 570;
/** What a list item adds beyond its words (the rest of its last line, the gap
 *  to the next), and what a heading adds (its size and margins), in pages. */
const ITEM_PAGES = 0.017;
const HEADING_PAGES = 0.055;
/** A table: its words in narrow cells at 9.5pt, and each row's padding and rule. */
const TABLE_WORDS_PER_PAGE = 410;
const ROW_PAGES = 0.017;
/** A picture (at most 95 mm high) with its caption and margins. */
const FIGURE_PAGES = 0.42;
/** The table of contents' lines on a page, after the title page. */
const CONTENTS_LINES_PER_PAGE = 34;
/** A study pace, and what a picture or a table row adds to it. */
export const WORDS_PER_MINUTE = 150;
const FIGURE_MINUTES = 0.25;
const ROW_MINUTES = 0.1;

export type PartSize = { words: number; tableWords: number; tableRows: number; figures: number; items: number; headings: number };
/** front: the title page and the table of contents, in pages. */
export type SummarySize = { words: number; pages: number; minutes: number; front: number };

const words = (s: string): number => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

/** One part's text as the reader shows it: its words outside tables (the
 *  source tags and the Markdown marks left out), its tables' words and rows,
 *  its pictures, list items and ## or ### headings. */
export function partSize(markdown: string): PartSize {
  const out: PartSize = { words: 0, tableWords: 0, tableRows: 0, figures: 0, items: 0, headings: 0 };
  for (const raw of markdown.split("\n")) {
    const line = raw
      .replace(/\[ש['׳]\s?[\d\s,–-]+\]/g, " ") // a source tag: "[ש' 12]", "[ש׳ 12-14]"
      .replace(/!\[([^\]]*)\]\(fig:[^)]*\)/g, (_m, cap: string) => {
        out.figures += 1;
        return ` ${cap} `;
      })
      .replace(/[#>*_`|]/g, " ");
    if (/^\s*\|/.test(raw)) {
      if (/^\s*\|[\s:|-]+\|?\s*$/.test(raw)) continue; // the line under a table's head
      out.tableRows += 1;
      out.tableWords += words(line);
      continue;
    }
    out.words += words(line);
    if (/^ {0,3}#{2,3}\s/.test(raw)) out.headings += 1;
    else if (/^\s*([-*+]|\d+[.)])\s/.test(raw)) out.items += 1;
  }
  return out;
}

/** A part's pages; one a line or two over a page is within the count's error. */
function partPages(p: PartSize): number {
  const fill =
    p.words / WORDS_PER_PAGE +
    p.tableWords / TABLE_WORDS_PER_PAGE +
    p.tableRows * ROW_PAGES +
    p.items * ITEM_PAGES +
    p.headings * HEADING_PAGES +
    p.figures * FIGURE_PAGES;
  return Math.max(1, Math.ceil(fill - 0.02));
}

/** The title page and the table of contents (at least a page, a line for each heading). */
function frontPages(headings: number): number {
  return 1 + Math.max(1, Math.ceil(headings / CONTENTS_LINES_PER_PAGE));
}

function sizeOf(sizes: PartSize[]): SummarySize {
  const all = sizes.reduce((n, p) => n + p.words + p.tableWords, 0);
  const front = frontPages(sizes.reduce((n, p) => n + p.headings, 0));
  const pages = front + sizes.reduce((n, p) => n + partPages(p), 0);
  const minutes = all / WORDS_PER_MINUTE + sizes.reduce((n, p) => n + p.figures * FIGURE_MINUTES + p.tableRows * ROW_MINUTES, 0);
  return { words: all, pages, minutes: Math.max(1, Math.round(minutes)), front };
}

/** The whole summary from its parts' texts (each part starts a new page). */
export function summarySize(parts: string[]): SummarySize {
  return sizeOf(parts.map(partSize));
}

/** One slide as the phone read it: its words (title, lines, tables, notes)
 *  and its pictures. */
export type SlideCount = { words: number; pictures: number };

/** Slides a part covers, as the outline plans them (about eight). */
const SLIDES_PER_PART = 8;
/** What a part writes beyond its word target: tables, captions and boxes
 *  are not counted in it, and the writer stays within 20% of it. */
const BEYOND_TARGET = 1.25;
/** Of a part's tables, about a row for this many words of its prose. */
const WORDS_PER_ROW = 45;
/** The writer's shape: mostly paragraphs (a list item for about this many
 *  words of prose), a ### for each topic (one for about this many). */
const WORDS_PER_ITEM = 50;
const WORDS_PER_HEADING = 160;

/** Before anything is written: about how long the summary of these slides
 *  comes out in this style (the writer's own word target, server/study/
 *  prompts/summary.ts's targetWords, per part of about eight slides). */
export function expectedSize(slides: SlideCount[], style: SummaryStyle): SummarySize {
  const n = Math.max(1, Math.round(slides.length / SLIDES_PER_PART));
  const per = Math.ceil(Math.max(1, slides.length) / n);
  const parts: PartSize[] = [];
  for (let i = 0; i < n; i++) {
    const own = slides.slice(i * per, (i + 1) * per);
    const w = own.reduce((t, s) => t + Math.max(0, s.words), 0);
    const pics = own.reduce((t, s) => t + Math.max(0, s.pictures), 0);
    const target = styledTarget(Math.max(250, Math.round((w * 2 + pics * 50) / 50) * 50), style);
    const prose = Math.round(target * BEYOND_TARGET) + (style.exam ? 60 : 0);
    const rows = Math.round(prose / WORDS_PER_ROW / 4);
    const items = Math.round(prose / WORDS_PER_ITEM);
    const headings = 1 + Math.round(prose / WORDS_PER_HEADING);
    parts.push({ words: prose, tableWords: rows * 8, tableRows: rows, figures: Math.min(pics, 2), items, headings });
  }
  return sizeOf(parts);
}

/** A written summary's size in another length, before that version is
 *  written: the same topics (so the same table of contents), more or less
 *  text in each. */
export function scaledSize(s: SummarySize, from: SummaryStyle, to: SummaryStyle): SummarySize {
  const f = LENGTH_FACTOR[to.length] / LENGTH_FACTOR[from.length];
  const body = Math.max(1, s.pages - s.front);
  return { words: Math.round(s.words * f), pages: s.front + Math.max(1, Math.round(body * f)), minutes: Math.max(1, Math.round(s.minutes * f)), front: s.front };
}

/** "כ-12 עמודים". */
export function pagesText(pages: number): string {
  return `כ-${Math.max(1, Math.round(pages))} עמודים`;
}

/** "כ-25 דקות", "כשעה ו-10 דקות", "כשעתיים", "כ-3 שעות ו-5 דקות". */
export function minutesText(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m === 1) return "כדקה";
  if (m < 60) return `כ-${m} דקות`;
  let h = Math.floor(m / 60);
  let r = Math.round((m - h * 60) / 5) * 5;
  if (r === 60) {
    h += 1;
    r = 0;
  }
  const hours = h === 1 ? "כשעה" : h === 2 ? "כשעתיים" : `כ-${h} שעות`;
  return r ? `${hours} ו-${r} דקות` : hours;
}

/** The line under the title: "כ-12 עמודים · זמן קריאה כ-25 דקות". */
export function sizeLine(s: Pick<SummarySize, "pages" | "minutes">): string {
  return `${pagesText(s.pages)} · זמן קריאה ${minutesText(s.minutes)}`;
}
