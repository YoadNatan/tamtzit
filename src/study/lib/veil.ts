/* ── The reader's veil (slice 2, spec F6: ״חזרה מהזיכרון״) ──
 *
 * In ״חזרה מהזיכרון״ a paragraph, a list item or a box shows only its first
 * words until it is pressed. Pure, so SummaryView and its test read one rule:
 * the source tags ([ש׳ 12], [ש' 12-14]) never count as words, spaces collapse,
 * and a cut word keeps no trailing comma, colon or full stop before the "…"
 * the screen adds. */

/** A slide tag as the summaries write it (SummaryView's quoteOf strips the same). */
const SOURCE_TAG = /\[ש['׳]\s?[\d\s,–-]+\]/g;
/** Punctuation a cut word drops before the "…". */
const TRAILING = /[.,;:!?־–-]+$/;

/** The first `k` words of a block's text, and whether it has more. */
export function firstWords(text: string, k: number): { words: string; more: boolean } {
  const all = text.replace(SOURCE_TAG, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const n = Math.max(1, Math.floor(k));
  if (all.length <= n) return { words: all.join(" "), more: false };
  const cut = all.slice(0, n);
  cut[n - 1] = cut[n - 1].replace(TRAILING, "") || cut[n - 1];
  return { words: cut.join(" "), more: true };
}
