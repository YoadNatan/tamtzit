import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_STYLE } from "./summaryStyle.js";
import { expectedSize, minutesText, pagesText, partSize, scaledSize, sizeLine, summarySize, WORDS_PER_MINUTE, WORDS_PER_PAGE } from "./summarySize.js";

/* How long a summary is (docs/study/summaries.md): pages as the PDF lays
 * them out, a study pace for reading, and the words as the reader shows them. */

const prose = (n: number) => Array.from({ length: n }, (_, i) => (i % 9 === 8 ? `מילה [ש' ${i % 30}]` : "מילה")).join(" ");

test("partSize: the words the reader shows, without source tags or Markdown marks; tables and pictures apart", () => {
  const md = [
    "## כותרת החלק",
    "",
    "משפט ראשון עם **הדגשה** ומונח Praziquantel [ש' 3]. משפט שני [ש׳ 4-6].",
    "",
    "> **הרחבה (לא מהשקפים):** משפט בתיבה.",
    "",
    "![מחזור החיים](fig:12-1)",
    "",
    "**טבלה: השוואה** [ש' 7]",
    "",
    "| תרופה | מנגנון |",
    "| --- | --- |",
    "| Albendazole | קושר טובולין |",
    "| Ivermectin | פותח תעלות כלוריד |",
  ].join("\n");
  const p = partSize(md);
  assert.equal(p.figures, 1);
  assert.equal(p.tableRows, 3, "the head row and two rows; the line under the head is not a row");
  assert.equal(p.tableWords, 2 + 3 + 4);
  // כותרת החלק (2), the two sentences without their tags (8), the box with its label (5), the caption (2), the table's caption line (2)
  assert.equal(p.words, 2 + 8 + 5 + 2 + 2);
  assert.equal(p.headings, 1);
  assert.equal(p.items, 0);
});

test("partSize: list items of every kind, and the headings the table of contents lists (## and ###)", () => {
  const md = ["## חלק", "### נושא", "#### עמוק יותר", "- פריט", "* פריט", "1. שלב", "2) שלב", "**שדה:** פסקה, לא פריט.", "> - בתוך תיבה"].join("\n");
  const p = partSize(md);
  assert.equal(p.headings, 2, "#### is not in the contents");
  assert.equal(p.items, 4);
});

test("summarySize: a title page and contents, each part from a new page; reading at a study pace", () => {
  const small = summarySize(["## א\n\n" + prose(50)]);
  assert.equal(small.pages, 3, "the title page, the contents, one page of text");
  assert.equal(small.minutes, 1);
  const two = summarySize(["## א\n\n" + prose(50), "## ב\n\n" + prose(50)]);
  assert.equal(two.pages, 4, "a second part starts a new page");
  const long = summarySize(["## א\n\n" + prose(WORDS_PER_PAGE * 3 - 60)]);
  assert.equal(long.pages, 2 + 3, "three pages of paragraphs");
  assert.equal(long.minutes, Math.round((WORDS_PER_PAGE * 3 - 59) / WORDS_PER_MINUTE));
  assert.equal(summarySize(["## א\n\n" + prose(300) + "\n\n![x](fig:1-1)\n\n![y](fig:2-1)"]).pages, 2 + 2, "two pictures and half a page of text");
  assert.deepEqual(summarySize([]), { words: 0, pages: 2, minutes: 1, front: 2 });
});

test("summarySize: a list or a table takes more room than the same words in paragraphs", () => {
  const paragraphs = summarySize(["## א\n\n" + prose(520)]);
  const list = summarySize(["## א\n\n" + Array.from({ length: 26 }, () => "- " + prose(20)).join("\n")]);
  const table = summarySize(["## א\n\n| א | ב |\n|---|---|\n" + Array.from({ length: 26 }, () => `| ${prose(10)} | ${prose(10)} |`).join("\n")]);
  assert.equal(paragraphs.pages, 2 + 1);
  assert.equal(list.pages, 2 + 2);
  assert.equal(table.pages, 2 + 2);
  assert.equal(list.words, paragraphs.words, "the same words");
});

test("summarySize: the table of contents takes a second page after 34 headings", () => {
  const parts = (n: number) => Array.from({ length: n }, (_, i) => `## חלק ${i + 1}\n\n` + prose(50));
  assert.equal(summarySize(parts(34)).front, 2);
  assert.equal(summarySize(parts(34)).pages, 2 + 34);
  assert.equal(summarySize(parts(35)).front, 3);
  assert.equal(summarySize(parts(35)).pages, 3 + 35);
});

test("expectedSize: a longer setting comes out longer, the default as the writer's own target", () => {
  const slides = Array.from({ length: 40 }, (_, i) => ({ words: 45, pictures: i % 4 === 0 ? 1 : 0 }));
  const short = expectedSize(slides, { ...DEFAULT_STYLE, length: "short" });
  const normal = expectedSize(slides, DEFAULT_STYLE);
  const long = expectedSize(slides, { ...DEFAULT_STYLE, length: "long" });
  assert.ok(short.words < normal.words && normal.words < long.words, `${short.words} < ${normal.words} < ${long.words}`);
  assert.ok(short.pages <= normal.pages && normal.pages < long.pages, `${short.pages} ≤ ${normal.pages} < ${long.pages}`);
  assert.ok(short.minutes < normal.minutes && normal.minutes < long.minutes);
  // 40 slides of 45 words, 10 pictures: 5 parts, each about 2 × 360 + 2 × 50 = 820 words of target.
  assert.ok(normal.words > 4_500 && normal.words < 6_500, String(normal.words));
  assert.ok(normal.pages >= 14 && normal.pages <= 26, String(normal.pages));
  assert.ok(expectedSize(slides, { ...DEFAULT_STYLE, exam: true }).words > normal.words, "an exam box in each part");
  assert.equal(expectedSize([], DEFAULT_STYLE).pages >= 3, true, "an empty deck still has a part");
});

test("scaledSize: a version's guess from the written summary, by the two lengths' factors", () => {
  const s = { words: 6_000, pages: 17, minutes: 40, front: 2 };
  const longer = scaledSize(s, DEFAULT_STYLE, { ...DEFAULT_STYLE, length: "long" });
  assert.deepEqual(longer, { words: 8_400, pages: 2 + 21, minutes: 56, front: 2 });
  assert.equal(scaledSize({ ...s, pages: 18, front: 3 }, DEFAULT_STYLE, { ...DEFAULT_STYLE, length: "long" }).pages, 3 + 21, "the same topics: the same contents");
  const shorter = scaledSize(longer, { ...DEFAULT_STYLE, length: "long" }, { ...DEFAULT_STYLE, length: "short" });
  assert.equal(shorter.words, 4_200);
  assert.equal(scaledSize(s, DEFAULT_STYLE, { ...DEFAULT_STYLE, exam: true }).pages, 17, "the same length: the same guess");
});

test("the line under the title", () => {
  assert.equal(pagesText(12.4), "כ-12 עמודים");
  assert.equal(minutesText(1), "כדקה");
  assert.equal(minutesText(25), "כ-25 דקות");
  assert.equal(minutesText(60), "כשעה");
  assert.equal(minutesText(71), "כשעה ו-10 דקות");
  assert.equal(minutesText(118), "כשעתיים");
  assert.equal(minutesText(128), "כשעתיים ו-10 דקות");
  assert.equal(minutesText(185), "כ-3 שעות ו-5 דקות");
  assert.equal(sizeLine({ pages: 12, minutes: 25 }), "כ-12 עמודים · זמן קריאה כ-25 דקות");
});
