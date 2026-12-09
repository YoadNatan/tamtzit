// Free editing of the group's summary, with history (docs/study/free-edit.md,
// section ED) on the shared mock: the fixture lecture (synthetic), members
// נועה and שוהם; mocks/freeEdit.cjs plays study_free_edit and
// study_edit_hold as the SQL does, and this script plays שוהם's other phone
// where a save must come in between.
//   1. a paragraph's actions read "לערוך"; its sheet's tab is "עריכה": "לערוך",
//      "להוסיף אחריה", "למחוק", "להציע תיקון (עם מקור ואישור)", an empty history;
//   2. the editor: the toolbar makes two lines a list, the preview, "מה
//      שיניתי"; while it is open שוהם's page shows "בעריכה אצל נועה" on the
//      paragraph; the save: one paragraph becomes three blocks, at once on
//      שוהם's page, the comments after it move two blocks down, the hold ends;
//   3. the history on שוהם's phone: "שינוי", "עריכה: נועה", the note, the diff;
//   4. a save in between on the same paragraph: "נשמר בינתיים נוסח אחר, של
//      שוהם", both texts, "להחיל את שלי מעליו" (שוהם's stays in the history);
//   5. a save in between on another paragraph: saved on the new version by
//      itself, no question asked;
//   6. "להוסיף אחריה", then "למחוק" with "ביטול" in the toast: the paragraph
//      and what sat on it come back;
//   7. "לשחזר" on the original: the three blocks back to the one paragraph;
//   8. "יומן התיקונים": the saves in the one log;
//   9. without section ED in the database: "תיקון" as before, nothing of ED
//      called.
// Screenshots (390 px, light and dark, deviceScaleFactor 2) and the a11y
// check at each step go to <out dir>.
//
//   NODE_PATH=$(npm root -g) E2E_FLAGS=ed node e2e/study/free-edit.cjs <dist of ed> <out dir>
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const FE = require("./mocks/freeEdit.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: NODE_PATH=$(npm root -g) E2E_FLAGS=ed node e2e/study/free-edit.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf();
const norm = (s) => String(s ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const tidy = (md) => md.replace(/(\d)\s*–\s*(\d)/g, "$1-$2").replace(/[‎‏‪-‮⁦-⁩]/g, "");

(async () => {
  if (!flags.freeEdit) throw new Error(`free-edit.cjs needs the set "ed" (E2E_FLAGS=ed), not ${flags.set}`);
  const mock = await createMock({ dist, flags: flags.set, members: ["נועה", "שוהם"] });
  const db = mock.db;
  const L = mock.LECTURE_ID;
  mock.seedLecture();
  const id = (name) => db.members.find((m) => m.name === name).user_id;
  const NOA = id("נועה");
  const SHOHAM = id("שוהם");
  // Comments on part 1: on "שימושים" (block 3) and on the "הרחבה" box (block 8).
  const comment = (anchor, quote, body) =>
    db.comments.push({ id: `c0ed0000-0000-4000-8000-00000000000${anchor}`, lecture_id: L, part_idx: 1, anchor, quote, body, author_id: SHOHAM, created_at: new Date().toISOString(), resolved: false, parent_id: null, kind: "comment" });
  comment(3, "שימושים", "על השימושים");
  comment(8, "הרחבה", "על ההרחבה");
  const at = (body) => db.comments.find((c) => c.body === body).anchor;
  const part1 = () => db.sections.find((s) => s.lecture_id === L && s.idx === 1);
  const lineOf = (start) => tidy(part1().markdown).split("\n").find((l) => l.startsWith(start));
  /** שוהם's other phone: a save, as the database makes it. */
  const otherSave = (anchor, before, after) => {
    const s = part1();
    const r = FE.edit(db, mock.notify, SHOHAM, { p_lecture: L, p_part: 1, p_anchor: anchor, p_op: "edit", p_before: before, p_after: after, p_base_rev: s.rev ?? 0, p_base_gen: s.gen ?? 0, p_occurrence: 1, p_note: "" });
    if (r.error) throw new Error(`שוהם's save: ${r.error}`);
    return r;
  };

  const browser = await chromium.launch();
  const steps = { flags: flags.set };
  const ok = [];
  const a11y = [];
  const pages = {};
  const open = async (who, p = `/?l=${L}`) => {
    if (pages[who]) await pages[who].context().close().catch(() => undefined);
    const { page } = await mock.open(browser, who, { path: p, deviceScaleFactor: 2 });
    pages[who] = page;
    await page.locator(p.includes("v=log") ? "main" : ".summary").first().waitFor({ timeout: 20000 });
    return page;
  };
  const expect = (cond, what) => {
    if (!cond) throw new Error(what);
    ok.push(what);
  };
  const until = async (what, f, ms = 15000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await pause(200)) if (await f().catch(() => false)) return ok.push(what);
    throw new Error(`waited ${ms / 1000} s for ${what}`);
  };
  const shot = async (page, name, o = {}) => a11y.push(...(await snap(page, out, name, o)));
  const blk = (n) => `[data-part="1"] [data-blk="${n}"]`;
  /** Taps a block and one of its actions. */
  const act = async (page, n, action) => {
    await page.locator(blk(n)).first().click({ position: { x: 12, y: 12 } });
    const btn = page.locator(".blk-actions").getByRole("button", { name: action, exact: true });
    await btn.waitFor({ timeout: 5000 });
    await btn.click();
  };
  const sheet = (page) => page.getByRole("dialog", { name: "מה יושב על הפסקה" });
  const close = async (page) => {
    await page.keyboard.press("Escape");
    await page.locator(".a-sheet").waitFor({ state: "detached", timeout: 5000 });
  };
  const toast = (page, t) => page.locator(".a-toast", { hasText: t }).waitFor({ timeout: 10000 });
  const noSideScroll = async (page, name) => {
    const size = page.viewportSize();
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width: 320, height: 700 });
      await page.waitForTimeout(150);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 1) throw new Error(`${name}: ${over} px of horizontal scroll at 320 px (${scheme})`);
    }
    await page.emulateMedia({ colorScheme: "light" });
    await page.setViewportSize(size);
    ok.push(`${name}: no horizontal scroll at 320 px`);
  };

  try {
    const MECH = lineOf("**מנגנון פעולה:**");
    const noa = await open("נועה");
    const shoham = await open("שוהם");

    /* ── 1. "לערוך" and the tab ── */
    await noa.locator(blk(2)).first().click({ position: { x: 12, y: 12 } });
    const labels = await noa.locator(".blk-actions button").allInnerTexts();
    steps.actions = labels;
    expect(labels.includes("לערוך") && !labels.includes("תיקון"), "a paragraph's action reads ״לערוך״");
    await noa.locator(".blk-actions").getByRole("button", { name: "לערוך", exact: true }).click();
    await sheet(noa).locator(".ed-panel").waitFor({ timeout: 10000 });
    const tabs = await sheet(noa).getByRole("tab").allInnerTexts();
    steps.tabs = tabs;
    expect(tabs.includes("עריכה") && (await sheet(noa).getByRole("tab", { name: "עריכה" }).getAttribute("aria-selected")) === "true", "the sheet opens on ״עריכה״");
    for (const b of ["לערוך", "להוסיף אחריה", "למחוק", "להציע תיקון (עם מקור ואישור)"]) await sheet(noa).getByRole("button", { name: b, exact: true }).waitFor({ timeout: 5000 });
    await sheet(noa).getByText("עוד לא שינו את הפסקה הזו.").waitFor({ timeout: 5000 });
    ok.push("its panel: ״לערוך״, ״להוסיף אחריה״, ״למחוק״, ״להציע תיקון (עם מקור ואישור)״ and an empty history");
    await shot(noa, "ed-1-panel");

    /* ── 2. the editor, the hold, the save ── */
    await sheet(noa).locator(".ed-panel").getByRole("button", { name: "לערוך", exact: true }).click();
    const field = noa.locator(".ed-text");
    await field.waitFor({ timeout: 5000 });
    expect(norm(await field.inputValue()) === norm(MECH), "the editor opens on the paragraph's text");
    await until("נועה's hold on the paragraph", async () => db.holds.some((h) => h.user_id === NOA && h.part_idx === 1 && h.anchor === 2 && Date.parse(h.until) > Date.now()));
    const lock = shoham.locator(`${blk(2)} .edit-dot.pending`);
    await until("שוהם's page: ״בעריכה אצל נועה״ on the paragraph", async () => norm(await lock.innerText()) === "בעריכה אצל נועה");
    await shoham.locator(blk(2)).scrollIntoViewIfNeeded();
    await shot(shoham, "ed-2-lock");
    await field.fill(`${MECH}\nנקודה חדשה בדויה\nעוד נקודה בדויה`);
    await field.evaluate((el) => {
      const i = el.value.indexOf("נקודה חדשה");
      el.setSelectionRange(i, el.value.length);
    });
    await sheet(noa).getByRole("button", { name: "• רשימה" }).click();
    await until("the toolbar makes the two lines a list", async () => (await field.inputValue()).endsWith("\n- נקודה חדשה בדויה\n- עוד נקודה בדויה"));
    await sheet(noa).locator(".k-preview li", { hasText: "עוד נקודה בדויה" }).waitFor({ timeout: 5000 });
    await sheet(noa).getByLabel("מה שיניתי (לא חובה)").fill("הוספתי שתי נקודות בדויות");
    ok.push("the preview shows the list");
    await shot(noa, "ed-3-editor");
    await noSideScroll(noa, "the editor");
    await sheet(noa).getByRole("button", { name: "לשמור", exact: true }).click();
    await toast(noa, "נשמר לכל הקבוצה.");
    const r1 = db.revisions.at(-1);
    steps.save1 = { op: r1.op, anchor: r1.anchor, blocks: r1.blocks, replaced: r1.replaced, note: r1.note };
    expect(r1.op === "edit" && r1.blocks === 3 && r1.author_id === NOA && r1.note === "הוספתי שתי נקודות בדויות", "one save, one revision: three blocks, who, the note");
    expect(at("על השימושים") === 5 && at("על ההרחבה") === 10, "the comments after it moved two blocks down");
    await shoham.locator(`[data-part="1"] li`, { hasText: "עוד נקודה בדויה" }).waitFor({ timeout: 15000 });
    ok.push("the new list is on שוהם's page at once");
    await until("the hold ended with the save", async () => (await lock.count()) === 0);
    const chip = shoham.locator(`${blk(2)} .edit-dot`).first();
    await until("שוהם's page: ״שינוי״ on the paragraph", async () => norm(await chip.innerText()) === "שינוי");

    /* ── 3. the history ── */
    await chip.click();
    await sheet(shoham).locator(".ed-history .k-row").first().waitFor({ timeout: 10000 });
    const line = norm(await sheet(shoham).locator(".ed-history .k-row").first().locator(".a-small.a-muted").first().innerText());
    steps.historyLine = line;
    expect(line === "עריכה: נועה", "the history: ״עריכה: נועה״");
    await sheet(shoham).getByText("הוספתי שתי נקודות בדויות").waitFor({ timeout: 5000 });
    await sheet(shoham).locator(".k-row.original").waitFor({ timeout: 5000 });
    ok.push("with the note, the change and the original text");
    await shot(shoham, "ed-4-history");
    await close(shoham);

    /* ── 4. a save in between on the same paragraph ── */
    await sheet(noa).locator(".ed-panel").getByRole("button", { name: "לערוך", exact: true }).click();
    await field.waitFor({ timeout: 5000 });
    await field.fill(`${MECH} תוספת של נועה.`);
    otherSave(2, MECH, `${MECH} תוספת של שוהם.`);
    await sheet(noa).getByText("הפסקה השתנתה עכשיו אצל מישהו מהקבוצה.", { exact: false }).waitFor({ timeout: 10000 });
    ok.push("the editor says the paragraph changed meanwhile");
    await sheet(noa).getByRole("button", { name: "לשמור", exact: true }).click();
    await sheet(noa).locator(".ed-conflict").waitFor({ timeout: 10000 });
    const said = norm(await sheet(noa).locator(".ed-conflict .a-callout").innerText());
    steps.conflict = said;
    expect(said === "נשמר בינתיים נוסח אחר, של שוהם.", "a save in between: ״נשמר בינתיים נוסח אחר, של שוהם.״");
    await sheet(noa).locator(".ed-conflict", { hasText: "תוספת של שוהם." }).waitFor({ timeout: 5000 });
    await sheet(noa).locator(".ed-conflict .k-mine", { hasText: "תוספת של נועה." }).waitFor({ timeout: 5000 });
    ok.push("both texts are shown");
    await noa.locator(".a-toast").waitFor({ state: "detached", timeout: 15000 }).catch(() => {}); // the first save's toast
    await shot(noa, "ed-5-conflict");
    const before4 = db.revisions.length;
    await sheet(noa).getByRole("button", { name: "להחיל את שלי מעליו" }).click();
    await until("״להחיל את שלי מעליו״ saved", async () => db.revisions.length === before4 + 1);
    await toast(noa, "נשמר לכל הקבוצה.");
    const r4 = db.revisions.at(-1);
    expect(db.revisions.length === before4 + 1 && r4.author_id === NOA && r4.before_text.endsWith("תוספת של שוהם.") && r4.after_text.endsWith("תוספת של נועה."), "״להחיל את שלי מעליו״ saves over it, and שוהם's text stays in the history");

    /* ── 5. a save in between on another paragraph ── */
    await close(noa);
    const USES = lineOf("**שימושים:**");
    await act(noa, 5, "לערוך");
    await sheet(noa).locator(".ed-panel").getByRole("button", { name: "לערוך", exact: true }).click();
    await field.waitFor({ timeout: 5000 });
    expect(norm(await field.inputValue()) === norm(USES), "the moved paragraph opens at its new place");
    await field.fill(`${USES} (בדוי)`);
    const BOX = lineOf("> **הרחבה");
    const other = otherSave(10, BOX, `${BOX} שורה בדויה.`);
    const calls5 = db.edCalls.length;
    const before5 = db.revisions.length;
    await sheet(noa).getByRole("button", { name: "לשמור", exact: true }).click();
    // The toast from step 4 may still be up: wait for the save itself.
    await until("the save after the retry", async () => db.revisions.length === before5 + 1);
    await toast(noa, "נשמר לכל הקבוצה.");
    const r5 = db.revisions.at(-1);
    steps.retry = db.edCalls.slice(calls5).map((c) => c.body?.p_base_rev);
    expect(r5.author_id === NOA && r5.base_rev === other.rev && (await sheet(noa).locator(".ed-conflict").count()) === 0, "another paragraph's save in between: saved on the new version by itself");

    /* ── 6. a paragraph added, deleted, and back with ״ביטול״ ── */
    await sheet(noa).getByRole("button", { name: "להוסיף אחריה", exact: true }).click();
    await field.waitFor({ timeout: 5000 });
    await field.fill("פסקה חדשה בדויה אחרי השימושים.");
    await sheet(noa).getByRole("button", { name: "לשמור", exact: true }).click();
    await toast(noa, "נוסף לסיכום של כל הקבוצה.");
    await noa.locator(blk(6), { hasText: "פסקה חדשה בדויה אחרי השימושים." }).waitFor({ timeout: 10000 });
    expect(at("על ההרחבה") === 11 && db.revisions.at(-1).op === "add", "״להוסיף אחריה״: a new paragraph after it; what follows moved down");
    await close(noa);
    await act(noa, 6, "לערוך");
    await sheet(noa).getByRole("button", { name: "למחוק", exact: true }).click();
    await sheet(noa).locator(".ed-confirm").waitFor({ timeout: 5000 });
    await shot(noa, "ed-6-delete");
    await sheet(noa).locator(".ed-confirm").getByRole("button", { name: "למחוק", exact: true }).click();
    await toast(noa, "הפסקה נמחקה. היא נשארת בהיסטוריה.");
    expect(!part1().markdown.includes("פסקה חדשה בדויה אחרי השימושים.") && at("על ההרחבה") === 10, "״למחוק״: gone for everyone, what follows moved up");
    await noa.locator(".a-toast").getByRole("button", { name: "ביטול" }).click();
    await toast(noa, "הפסקה חזרה.");
    expect(part1().markdown.includes("פסקה חדשה בדויה אחרי השימושים.") && at("על ההרחבה") === 11 && db.revisions.at(-1).op === "restore", "״ביטול״ in the toast brings it back where it stood");

    /* ── 7. "לשחזר" on the original ── */
    await act(shoham, 2, "לערוך");
    await sheet(shoham).locator(".ed-history").waitFor({ timeout: 10000 });
    await sheet(shoham).locator(".k-row.original").getByRole("button", { name: "לשחזר את הנוסח הזה" }).click();
    await shoham.locator(".ed-text").waitFor({ timeout: 5000 });
    expect(norm(await shoham.locator(".ed-text").inputValue()) === norm(MECH), "״לשחזר״ opens the editor on the original text");
    await shot(shoham, "ed-7-restore");
    await sheet(shoham).getByRole("button", { name: "לשמור", exact: true }).click();
    await toast(shoham, "נשמר לכל הקבוצה.");
    const r7 = db.revisions.at(-1);
    steps.restore = { op: r7.op, replaced: r7.replaced, blocks: r7.blocks };
    expect(r7.op === "restore" && r7.replaced === 3 && tidy(part1().markdown).includes(`${MECH}\n\n**שימושים:**`), "the paragraph's three blocks are one paragraph again (a new revision)");
    expect(at("על השימושים") === 3 && at("על ההרחבה") === 9, "and the comments after it are back two blocks up");
    await close(shoham);

    /* ── 8. the one log ── */
    await open("שוהם", `/?v=log&l=${L}`);
    const log = pages["שוהם"];
    await log.locator(".v-log-list").waitFor({ timeout: 15000 });
    const rows = (await log.locator(".v-log-row .m").allInnerTexts()).map(norm);
    steps.log = rows.filter((r) => /^(עריכה|פסקה חדשה|מחיקה|שחזור):/.test(r));
    for (const w of ["עריכה: נועה", "פסקה חדשה: נועה", "מחיקה: נועה", "שחזור: שוהם"]) expect(rows.some((r) => r.startsWith(w)), `the log lists ״${w}״`);
    await shot(log, "ed-8-log");

    /* ── 9. without section ED ── */
    delete db.schema.ED;
    const calls = db.edCalls.length;
    const reads = mock.calls.length;
    const bare = await open("נועה");
    await bare.locator(blk(2)).first().click({ position: { x: 12, y: 12 } });
    const bareLabels = await bare.locator(".blk-actions button").allInnerTexts();
    expect(bareLabels.includes("תיקון") && !bareLabels.includes("לערוך"), "without ED: ״תיקון״ as before");
    await bare.locator(".blk-actions").getByRole("button", { name: "תיקון", exact: true }).click();
    await sheet(bare).getByRole("tab", { name: "תיקון" }).waitFor({ timeout: 10000 });
    await pause(800);
    expect((await bare.locator(".ed-panel").count()) === 0, "and the corrections' tab, not ״עריכה״");
    const edReads = mock.calls.slice(reads).filter((c) => /study_revisions|study_edit_holds|study_free_edit|study_edit_hold/.test(c));
    expect(db.edCalls.length === calls && edReads.length === 0, "nothing of ED is read or called");
  } catch (e) {
    ok.push(`FAIL: ${e.message}`);
    for (const [who, p] of Object.entries(pages)) await p.screenshot({ path: path.join(out, `free-edit-fail-${who === "נועה" ? "noa" : "shoham"}.png`) }).catch(() => undefined);
  }
  await browser.close();
  await mock.close?.();
  steps.ok = ok;
  steps.a11y = a11y;
  steps.problems = mock.problems;
  console.log(JSON.stringify(steps, null, 2));
  const failed = ok.some((x) => x.startsWith("FAIL")) || a11y.length > 0 || mock.problems.length > 0;
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
