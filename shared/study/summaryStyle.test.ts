import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_STYLE,
  isDefault,
  LENGTHS,
  readStyle,
  STYLE_KEY,
  storedStyle,
  styledTarget,
  styleFromKey,
  styleKey,
  styleLines,
  type SummaryStyle,
} from "./summaryStyle.js";

/* How a summary is written (docs/study/summaries.md): the default adds
 * nothing to the writer's request, every other setting adds only its own
 * line, and what is stored or sent is read strictly. */

const ALL: SummaryStyle[] = LENGTHS.flatMap((length) =>
  [true, false].flatMap((boxes) => [false, true].flatMap((hebrew) => [false, true].map((exam) => ({ length, boxes, hebrew, exam })))),
);

test("readStyle: nothing is the default, missing keys take it, anything else is refused", () => {
  assert.deepEqual(readStyle(null), DEFAULT_STYLE);
  assert.deepEqual(readStyle(undefined), DEFAULT_STYLE);
  assert.deepEqual(readStyle({}), DEFAULT_STYLE);
  assert.deepEqual(readStyle({ length: "short" }), { ...DEFAULT_STYLE, length: "short" });
  assert.deepEqual(readStyle({ boxes: false, exam: true }), { ...DEFAULT_STYLE, boxes: false, exam: true });
  for (const bad of [[], "short", 3, { length: "huge" }, { length: 1 }, { boxes: "no" }, { exam: 1 }, { hebrew: null }, { note: "תכתבו בחרוזים" }, { length: "short", extra: true }])
    assert.equal(readStyle(bad), null, JSON.stringify(bad));
});

test("the default is stored as null; every other style keeps only what differs, and reads back the same", () => {
  assert.equal(storedStyle({ ...DEFAULT_STYLE }), null);
  assert.ok(isDefault({ ...DEFAULT_STYLE }));
  for (const s of ALL) {
    const kept = storedStyle(s);
    assert.equal(kept === null, isDefault(s));
    assert.deepEqual(readStyle(kept), s);
  }
});

test("a version's key: one per style, matching the SQL pattern, and back", () => {
  const keys = new Set(ALL.map(styleKey));
  assert.equal(keys.size, ALL.length);
  for (const s of ALL) {
    const k = styleKey(s);
    assert.ok(STYLE_KEY.test(k), k);
    assert.ok(k.length <= 40);
    assert.deepEqual(styleFromKey(k), s);
  }
  assert.equal(styleKey({ ...DEFAULT_STYLE }), "normal");
  assert.equal(styleKey({ length: "long", boxes: false, hebrew: true, exam: true }), "long-nobox-he-exam");
  for (const bad of ["", "normal-", "exam", "short-exam-he", "SHORT", "long-nobox-nobox", "medium"]) assert.equal(styleFromKey(bad), null, bad);
});

test("the word target: the default's own number, the others scaled to 50 words with a floor", () => {
  for (const t of [250, 300, 450, 1200, 3350]) {
    assert.equal(styledTarget(t, { ...DEFAULT_STYLE, exam: true }), t, "normal keeps the number");
    assert.equal(styledTarget(t, { ...DEFAULT_STYLE, length: "short" }) % 50, 0);
    assert.ok(styledTarget(t, { ...DEFAULT_STYLE, length: "short" }) < t || t <= 250);
    assert.ok(styledTarget(t, { ...DEFAULT_STYLE, length: "long" }) > t);
  }
  assert.equal(styledTarget(1000, { ...DEFAULT_STYLE, length: "short" }), 700);
  assert.equal(styledTarget(1000, { ...DEFAULT_STYLE, length: "long" }), 1400);
  assert.equal(styledTarget(250, { ...DEFAULT_STYLE, length: "short" }), 200, "the floor");
});

test("styleLines: none for the default; each setting adds its own line, which keeps completeness and fidelity", () => {
  assert.deepEqual(styleLines({ ...DEFAULT_STYLE }), []);
  for (const s of ALL.filter((x) => !isDefault(x))) {
    const lines = styleLines(s);
    assert.match(lines[0], /completeness and fidelity to the slides/);
    assert.equal(lines.some((l) => l.startsWith("- Concise")), s.length === "short");
    assert.equal(lines.some((l) => l.startsWith("- Detailed")), s.length === "long");
    assert.equal(lines.some((l) => l.startsWith("- No outside knowledge")), !s.boxes);
    assert.equal(lines.some((l) => l.startsWith("- Hebrew terms too")), s.hebrew);
    assert.equal(lines.some((l) => l.startsWith("- Exam focus")), s.exam);
    // Nothing here may invite facts that are not in the lecture.
    for (const l of lines) assert.doesNotMatch(l, /add facts|new facts are fine|outside the lecture is fine/i);
  }
  assert.match(styleLines({ ...DEFAULT_STYLE, exam: true }).join("\n"), /> \*\*למבחן:\*\*/);
  assert.match(styleLines({ ...DEFAULT_STYLE, length: "long" }).join("\n"), /never on new ones/);
});
