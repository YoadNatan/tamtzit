import assert from "node:assert/strict";
import { test } from "node:test";
import { OUTLINE_INSTRUCTIONS } from "./summary.js";
import { TITLE_RULES, TITLES_SYSTEM, titlesRequest } from "./titles.js";

// Section TL (docs/study/titles.md): the outline's call and the backfill's ask
// for a lecture's names with the same rules.
test("the outline's call and the backfill's ask for the title and the Hebrew line with the same rules", () => {
  assert.ok(OUTLINE_INSTRUCTIONS.endsWith(`Also name the lecture, as the group's library will show it:\n${TITLE_RULES}`));
  assert.ok(TITLES_SYSTEM.endsWith(TITLE_RULES));
  assert.doesNotMatch(OUTLINE_INSTRUCTIONS, /short Hebrew title/, "the old Hebrew title is gone: the title is in the slides' language");
  for (const field of ['"title"', '"subtitle"']) assert.ok(TITLE_RULES.includes(field), field);
  assert.match(TITLE_RULES, /Deep Vein Thrombosis \(DVT\)/);
  assert.match(TITLE_RULES, /at most 60 characters/);
  assert.match(TITLE_RULES, /at most 90 characters/);
  assert.match(TITLE_RULES, /סוגי אנמיה, המנגנונים ודוגמאות קליניות/);
  assert.match(TITLE_RULES, /never a sentence to the reader/, "the line reads the same to everyone (the app's copy is gender-neutral)");
});

test("the backfill's request: each lecture numbered, with what is stored of it and nothing of the file", () => {
  const text = titlesRequest([
    {
      title: "  DVT   26 ",
      source_name: "DVT 26.pptx",
      course: "רפואה פנימית",
      headings: ["קרישים ואבחנה", "", 7, "הריון וטיפול"],
      slides: [
        { n: 1, title: "Deep vein thrombosis", lines: ["Deep vein thrombosis", "  Dr   X ", null, 3], tables: [["a"]], notes: "הערות", figures: [{ k: 1 }] },
        { n: 2, title: "", lines: ["Wells score"] },
        { n: 3, title: "Criteria", lines: [] },
        { n: 4, title: "Treatment", lines: ["Warfarin"] },
      ],
    },
    { title: "PANCREATITIS שנה ג", source_name: null, course: null, headings: null, slides: "not slides" },
  ]);
  assert.equal(
    text,
    [
      "## Lecture 1",
      'Uploaded as: "DVT 26"',
      'File: "DVT 26.pptx"',
      'Course: "רפואה פנימית"',
      "Parts: קרישים ואבחנה · הריון וטיפול",
      "First slides:",
      "[1] Deep vein thrombosis\nDr X\n\n[2]\nWells score\n\n[3] Criteria",
      "",
      "## Lecture 2",
      'Uploaded as: "PANCREATITIS שנה ג"',
    ].join("\n"),
  );
});

test("the backfill's request stays short: twelve headings at most, three slides cut at 1,200 characters", () => {
  const long = "Long line about the disease ".repeat(30).trim();
  const text = titlesRequest([
    {
      title: "Vasculitis",
      headings: Array.from({ length: 20 }, (_, i) => `חלק ${i + 1}`),
      slides: Array.from({ length: 3 }, (_, i) => ({ n: i + 1, title: `Slide ${i + 1}`, lines: [long] })),
    },
  ]);
  assert.match(text, /Parts: חלק 1 · [^\n]* · חלק 12\n/);
  assert.doesNotMatch(text, /חלק 13/);
  const slides = text.slice(text.indexOf("First slides:\n") + "First slides:\n".length);
  assert.equal(slides.length, 1_201, "1,200 characters and the ellipsis");
  assert.ok(slides.endsWith("…"));
});
