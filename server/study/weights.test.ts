import assert from "node:assert/strict";
import { test } from "node:test";
import { exampleQuotas, sourcesStyle, type SourceItemRow } from "./practice.js";
import { styleBlock, styleExamples } from "./prompts/questions.js";

/* Files with weights (phase 1C, docs/study/weights.md): the writer's style
 * from the files a set's request chose, weighted, and the system block that
 * says what each kind and weight changes. Never a file's title. */

const E1 = "00000000-0000-4000-8000-000000000001";
const S1 = "00000000-0000-4000-8000-000000000002";
const E2 = "00000000-0000-4000-8000-000000000003";
let k = 0;
const item = (o: Partial<SourceItemRow> = {}): SourceItemRow => ({
  id: `00000000-0000-4000-9000-${String(++k).padStart(12, "0")}`,
  exam_id: E1,
  exam_no: k,
  kind: "mcq",
  vignette: "",
  question: "Which drug is the first choice for amoebic liver abscess?",
  options: ["A", "B", "C", "D", "E"],
  has_key: true,
  exam_created_at: "2026-01-01T00:00:00Z",
  file_kind: "exam",
  weight: null,
  ...o,
});
const SNAP = [
  { exam: E1, kind: "exam", title: "מבחן 2024 מועד א", weight: "high" },
  { exam: S1, kind: "sheet", title: "דף תרגילים 3", weight: "regular" },
];

test("the examples out of 6, shared by weight: at least one for each file with keyed items while there is room, never more than it has", () => {
  assert.deepEqual(exampleQuotas([{ weight: "high", keyed: 10 }, { weight: "regular", keyed: 10 }]), [5, 1]);
  assert.deepEqual(exampleQuotas([{ weight: "high", keyed: 2 }, { weight: "regular", keyed: 10 }]), [2, 4], "a file gives what it has");
  assert.deepEqual(exampleQuotas([{ weight: "low", keyed: 10 }, { weight: "low", keyed: 10 }, { weight: "regular", keyed: 0 }]), [3, 3, 0]);
  assert.deepEqual(exampleQuotas([]), []);
});

test("sourcesStyle: null under 5 items; the counts weighted by the files' weights; examples tagged with kind and weight, the heaviest file first", () => {
  assert.equal(sourcesStyle("פרמקו", SNAP, [item(), item(), item(), item()]), null);
  const items = [
    ...Array.from({ length: 6 }, () => item({ exam_id: E1, options: ["A", "B", "C", "D", "E"] })),
    ...Array.from({ length: 6 }, (_, i) =>
      item({ exam_id: S1, file_kind: "sheet", options: ["A", "B", "C", "D"], vignette: i < 3 ? "A 40-year-old man returns from a trip with fever and right upper quadrant pain." : "" }),
    ),
  ];
  const style = sourcesStyle("פרמקו", SNAP, items)!;
  assert.ok(style);
  assert.equal(style.optionCount, 5, "the exam (×3) outweighs the practice file's four options");
  assert.equal(style.casePercent, 10, "3 cases at ×1 out of 24 (12 × their weight): 12.5%, rounded to 10");
  assert.deepEqual(style.sources, [
    { kind: "exam", weight: "high" },
    { kind: "sheet", weight: "regular" },
  ]);
  assert.equal(style.examples.length, 6);
  assert.deepEqual(
    style.examples.map((e) => e.tag),
    ["past exam · high", "past exam · high", "past exam · high", "past exam · high", "past exam · high", "practice file · regular"],
  );
  assert.ok(!JSON.stringify(style).includes("מבחן 2024") && !JSON.stringify(style).includes("דף תרגילים"), "no title of a file");
});

test("sourcesStyle: the request's snapshot weight counts over the file's own; a file without either is its kind's", () => {
  const items = [
    ...Array.from({ length: 3 }, () => item({ exam_id: E2, weight: "low", exam_created_at: "2026-05-01T00:00:00Z" })),
    ...Array.from({ length: 3 }, () => item({ exam_id: S1, file_kind: "sheet", weight: "low", options: ["A", "B", "C", "D"] })),
  ];
  const style = sourcesStyle("פרמקו", [{ exam: S1, kind: "sheet", title: "x", weight: "high" }], items)!;
  assert.deepEqual(style.sources, [
    { kind: "sheet", weight: "high" },
    { kind: "exam", weight: "low" },
  ]);
  assert.equal(style.optionCount, 4);
  assert.equal(style.examples[0].tag, "practice file · high");
});

test("styleBlock with the chosen files: what each kind and weight changes, the counts; never a title. Without them, as before", () => {
  const items = [...Array.from({ length: 6 }, () => item({ exam_id: E1 })), ...Array.from({ length: 2 }, () => item({ exam_id: S1, file_kind: "sheet", weight: "low" }))];
  const style = sourcesStyle("פרמקו", [SNAP[0], { ...SNAP[1], weight: "low" }], items)!;
  const block = styleBlock(style);
  assert.match(block, /^FILES THE GROUP CHOSE FOR THIS SET \("פרמקו"\): FOR STYLE ONLY/);
  assert.match(block, /The group chose a past exam \(high weight\), a practice file \(low weight\) to shape this set\./);
  assert.match(block, /A past exam sets the difficulty bar/);
  assert.match(block, /A practice file adds variety/);
  assert.match(block, /A file of low weight is only a light touch/);
  assert.match(block, /An example the group pasted, when the request has one, weighs as a file of regular weight/);
  assert.ok(!block.includes("מבחן 2024") && !block.includes("דף תרגילים"));
  const plain = styleBlock({ course: "פרמקו", optionCount: 5, casePercent: 30, stemWords: 20 });
  assert.ok(!plain.includes("FILES THE GROUP CHOSE"));
  const ex = styleExamples(style.examples);
  assert.match(ex, /^Real questions from the files the group chose, for style only/);
  assert.ok(ex.includes("[past exam · high] "));
  assert.match(styleExamples([{ vignette: "", question: "Q?", options: ["a", "b"] }]), /^Real questions from this course's past exams/, "untagged: as before");
});
