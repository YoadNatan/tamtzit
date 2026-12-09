import assert from "node:assert/strict";
import { test } from "node:test";
import { VERSION_FAIL_CODES, versionFail } from "./versionsCopy";

test("the versions' sheet: each of its codes has its own words, and deleting another member's version says whose it is to delete", () => {
  const fallback = versionFail("anything else");
  for (const c of VERSION_FAIL_CODES) assert.notEqual(versionFail(c), fallback, c);
  assert.equal(versionFail("forbidden", "delete"), "רק מי שביקש את הנוסח יכול למחוק אותו.");
  assert.notEqual(versionFail("forbidden"), versionFail("forbidden", "delete"));
  for (const c of [...VERSION_FAIL_CODES, "x"]) assert.doesNotMatch(versionFail(c), /!|אני |ביקשת|תוכלי|תוכל /, c);
});
