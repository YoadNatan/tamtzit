import assert from "node:assert/strict";
import { test } from "node:test";
import { firstWords } from "./veil";

/* The veil's words (slice 2, ״חזרה מהזיכרון״): a block shows its first 3
 * words and a "…" when it has more. */

test("the first words of a Hebrew paragraph, and whether there is more", () => {
  assert.deepEqual(firstWords("Primaquine גורמת להמוליזה בחסר G6PD, ולכן בודקים לפני הטיפול.", 3), { words: "Primaquine גורמת להמוליזה", more: true });
  assert.deepEqual(firstWords("שלוש מילים בדיוק", 3), { words: "שלוש מילים בדיוק", more: false }, "nothing hidden: no …");
  assert.deepEqual(firstWords("שתי מילים", 3), { words: "שתי מילים", more: false }, "fewer than k");
  assert.deepEqual(firstWords("", 3), { words: "", more: false });
});

test("punctuation: a cut word drops its comma, colon or full stop; the words keep theirs", () => {
  assert.deepEqual(firstWords("שימו לב: התרופה אסורה בהיריון.", 3), { words: "שימו לב: התרופה", more: true });
  assert.deepEqual(firstWords("ראשית, הטיפול: שני שלבים.", 2), { words: "ראשית, הטיפול", more: true });
  assert.deepEqual(firstWords("הטיפול ניתן לשבועיים. אחר כך בודקים.", 3), { words: "הטיפול ניתן לשבועיים", more: true });
  assert.deepEqual(firstWords("(Chloroquine) נגד P. vivax", 2), { words: "(Chloroquine) נגד", more: true }, "brackets stay");
});

test("source tags are not words, and extra spaces collapse", () => {
  assert.deepEqual(firstWords("[ש׳ 12] המנגנון   של\n התרופה [ש' 12-14] הוא עיכוב", 3), { words: "המנגנון של התרופה", more: true });
  assert.deepEqual(firstWords("  רווחים \t  מסביב  ", 3), { words: "רווחים מסביב", more: false });
  assert.deepEqual(firstWords("מילה [ש׳ 3]", 3), { words: "מילה", more: false }, "a tag alone is nothing more");
});

test("k: at least one word", () => {
  assert.deepEqual(firstWords("אחת שתיים שלוש", 0), { words: "אחת", more: true });
  assert.deepEqual(firstWords("אחת שתיים שלוש", 1.7), { words: "אחת", more: true });
});
