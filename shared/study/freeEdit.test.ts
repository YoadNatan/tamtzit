import assert from "node:assert/strict";
import { test } from "node:test";
import { blockSources } from "./edits.js";
import { checkFreeEdit, fromEditor, glue, joinAt, segmentShape, sep, toolBold, toolLines } from "./freeEdit.js";

// A synthetic part (no course material): a heading, a paragraph, a tight
// list, a box, a table, a last paragraph.
const MD = [
  "## כותרת בדויה",
  "",
  "פסקה ראשונה בדויה. [ש' 1]",
  "",
  "- פריט א",
  "- פריט ב",
  "- פריט ג",
  "",
  "> **הרחבה:** תיבה בדויה.",
  "",
  "| א | ב |",
  "| --- | --- |",
  "| 1 | 2 |",
  "",
  "פסקה אחרונה בדויה.",
  "",
].join("\n");

test("the grammar counts what the renderer will number", () => {
  assert.deepEqual(segmentShape("פסקה אחת"), ["paragraph"]);
  assert.deepEqual(segmentShape("פסקה\n\n- א\n- ב\n\n> **הרחבה:** ג\n> ד"), ["paragraph", "item", "item", "box"]);
  assert.deepEqual(segmentShape("1. א\n2. ב"), ["item", "item"]);
  // two lines of a paragraph, two blank lines, an indent, a mixed list, a heading, a rule, a table
  for (const bad of ["א\nב", "א\n\n\nב", " א", "- א\n1. ב", "## כותרת", "---", "| א |", "א\n===", "", "\nא", "א\n", "- ", "<b>x</b>", "![x](fig:1-1)", "- ```"])
    assert.equal(segmentShape(bad), null, JSON.stringify(bad));
  // whatever it accepts, blockSources numbers the same blocks
  for (const ok of ["א", "- א\n- ב", "א\n\n1. ב\n2. ג\n\nד", "> **שימו לב:** א\n> ב\n\nג"]) {
    const kinds = blockSources(ok).map((b) => b.kind);
    assert.deepEqual(kinds, segmentShape(ok), ok);
  }
});

test("joining keeps lists tight and blank lines elsewhere", () => {
  assert.equal(sep("- א", "- ב", 0), "\n");
  assert.equal(sep("- א", "1. ב", 0), "\n\n");
  assert.equal(sep("א", "ב", 3), "\n\n\n");
  assert.equal(glue("- א", "- ב\n\nג"), "- א\n- ב\n\nג");
  assert.equal(glue("א", "- ב"), "א\n\n- ב");
  const at = MD.indexOf("- פריט ב");
  // an item becomes a paragraph: the list splits around it
  assert.equal(joinAt(MD, at, "- פריט ב".length, "פסקה"), MD.replace("- פריט א\n- פריט ב\n- פריט ג", "- פריט א\n\nפסקה\n\n- פריט ג"));
  // a deleted item: the items around it meet on one newline
  assert.equal(joinAt(MD, at, "- פריט ב".length, ""), MD.replace("- פריט ב\n", ""));
  // the first block deleted, and the last
  assert.equal(joinAt("א\n\nב\n", 0, 1, ""), "ב\n");
  assert.equal(joinAt("א\n\nב\n", 3, 1, ""), "א\n");
});

test("the editor's text is put in the grammar", () => {
  assert.equal(fromEditor("שורה אחת\nשורה שנייה"), "שורה אחת\n\nשורה שנייה");
  assert.equal(fromEditor("  - א\n\n- ב\n\n\nסוף  "), "- א\n- ב\n\nסוף");
  assert.equal(fromEditor("> **הרחבה:** א\n> ב\n\n> ג"), "> **הרחבה:** א\n> ב\n\n> ג");
  assert.equal(fromEditor("\r\nא\r\n"), "א");
});

test("an edit into three blocks moves what comes after", () => {
  const blocks = blockSources(MD);
  assert.equal(blocks.length, 8);
  const r = checkFreeEdit(MD, 1, "edit", fromEditor("פסקה ראשונה, מתוקנת. [ש' 1]\n- נקודה\n- ועוד נקודה"));
  assert.ok(r.ok);
  assert.equal(r.blocks, 3);
  assert.equal(r.first, 1);
  assert.equal(r.occurrence, 1);
  const nb = blockSources(r.md);
  assert.equal(nb.length, 10);
  assert.deepEqual(
    nb.map((b) => b.kind),
    ["heading", "paragraph", "item", "item", "item", "item", "item", "box", "table", "paragraph"],
  );
  assert.equal(nb[5].text, "- פריט ב");
  // the new items and the list after them are one tight list
  assert.ok(r.md.includes("- ועוד נקודה\n- פריט א"));
});

test("adding after an item, before a paragraph, and deleting", () => {
  const add = checkFreeEdit(MD, 2, "add", "- פריט חדש");
  assert.ok(add.ok);
  assert.equal(add.first, 3);
  assert.ok(add.md.includes("- פריט א\n- פריט חדש\n- פריט ב"));
  const before = checkFreeEdit(MD, 7, "add", "פסקה לפני", { where: "before" });
  assert.ok(before.ok);
  assert.equal(before.first, 7);
  assert.equal(blockSources(before.md)[8].text, "פסקה אחרונה בדויה.");
  const del = checkFreeEdit(MD, 5, "delete", "");
  assert.ok(del.ok);
  assert.equal(del.blocks, 0);
  assert.equal(blockSources(del.md).length, 7);
  assert.equal(blockSources(del.md)[5].kind, "table");
});

test("a restore over the blocks a save wrote, and a deleted table brought back", () => {
  const three = checkFreeEdit(MD, 1, "edit", "פסקה\n\n- א\n- ב");
  assert.ok(three.ok);
  const back = checkFreeEdit(three.md, 1, "edit", "פסקה ראשונה בדויה. [ש' 1]", { span: 3 });
  assert.ok(back.ok);
  assert.equal(back.md, MD);
  assert.equal(back.before, "פסקה\n\n- א\n- ב");
  const why = (r: ReturnType<typeof checkFreeEdit>) => (r.ok ? "ok" : r.why);
  assert.equal(why(checkFreeEdit(MD, 5, "edit", "x", { span: 2 })), "shape"); // a box and a table are not one text of the grammar
  const table = "| א | ב |\n| --- | --- |\n| 1 | 2 |";
  const gone = checkFreeEdit(MD, 6, "delete", "");
  assert.ok(gone.ok);
  assert.equal(why(checkFreeEdit(gone.md, 6, "add", table, { where: "before" })), "bad block");
  const again = checkFreeEdit(gone.md, 6, "add", table, { where: "before", back: true });
  assert.ok(again.ok);
  assert.equal(again.md, MD);
});

test("what is refused", () => {
  const why = (r: ReturnType<typeof checkFreeEdit>) => (r.ok ? "ok" : r.why);
  assert.equal(why(checkFreeEdit(MD, 0, "delete", "")), "bad block"); // a heading stays
  assert.equal(why(checkFreeEdit(MD, 0, "edit", "## כותרת\n\nפסקה")), "bad block"); // a heading stays one heading
  assert.equal(why(checkFreeEdit(MD, 0, "edit", "## כותרת חדשה")), "ok");
  assert.equal(why(checkFreeEdit(MD, 1, "edit", "פסקה ראשונה בדויה. [ש' 1]")), "no change");
  assert.equal(why(checkFreeEdit(MD, 1, "edit", "ראו https://example.com")), "link");
  assert.equal(why(checkFreeEdit(MD, 1, "edit", "א\nב")), "bad block");
  assert.equal(why(checkFreeEdit(MD, 6, "edit", "| א | ב |\n| --- | --- |\n| 1 | 3 |")), "ok"); // a cell
  assert.equal(why(checkFreeEdit(MD, 6, "edit", "| א | ב |\n| --- | --- |\n| 1 | 2 |\n| 3 | 4 |")), "bad block"); // rows stay
  assert.equal(why(checkFreeEdit(MD, 99, "edit", "x")), "not editable");
  assert.equal(why(checkFreeEdit(MD, 1, "edit", "א".repeat(8001))), "too long");
});

test("the toolbar", () => {
  assert.deepEqual(toolBold({ text: "אבג דה", start: 0, end: 3 }), { text: "**אבג** דה", start: 2, end: 5 });
  assert.equal(toolBold({ text: "א ", start: 2, end: 2 }).text, "א **מודגש**");
  assert.equal(toolLines({ text: "א\nב\nג", start: 0, end: 3 }, "bullet").text, "- א\n- ב\nג");
  assert.equal(toolLines({ text: "- א\n- ב", start: 0, end: 7 }, "bullet").text, "א\nב");
  assert.equal(toolLines({ text: "א\nב", start: 0, end: 3 }, "number").text, "1. א\n2. ב");
  assert.equal(toolLines({ text: "א\nב", start: 2, end: 2 }, "box").text, "א\n> **הרחבה:** ב");
  assert.equal(toolLines({ text: "> **הרחבה:** ב", start: 3, end: 3 }, "box").text, "ב");
});
