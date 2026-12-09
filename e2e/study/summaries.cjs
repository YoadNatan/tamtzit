// How a summary is written, how long it is, and its versions in another
// length (docs/study/summaries.md, section SM) on the shared mock, with
// synthetic lectures only; mocks/summaries.cjs plays study_version_start and
// study_version_delete, and this script plays the server that writes a
// version. Members: שוהם, נועה (who uploaded the fixture lecture) and דנה.
//   1. the upload: "איך לכתוב את הסיכום" with its three lengths, each with
//      its line and about how many pages and minutes it comes out; the options
//      folded under "עוד אפשרויות"; "מפורט" with "דגש למבחן" is saved on the
//      lecture as { length: "long", exam: true }, remembered on this phone for
//      the next upload, and shown by the title from the start; the default
//      sends no style at all (the same request as before);
//   2. "העלאה של כמה קבצים": the same choice in the card above the button,
//      saved on every lecture of the batch;
//   3. the reader: "כ-N עמודים · זמן קריאה כ-M דקות" under the title, and
//      "באורך אחר";
//   4. the sheet: the group's length marked, the first other length offered,
//      the group's own style refused before asking, "server off" in its words,
//      then a version: a row per part, written part by part (the script plays
//      the server), "לקריאה" once a part is ready;
//   5. the version, read only: the banner, the parts written so far and the
//      ones still waiting, then all of them with their size; "שיתוף": its PDF
//      (its own text, "נוסח מפורט" under the title and in the file's name)
//      and its link; back to the group's summary;
//   6. another member's version: "לבקשת נועה", no "למחוק" for it, and the
//      switch between versions in the reader;
//   7. three versions: no fourth is offered; deleting one being written is
//      refused in its words; a stopped one goes on with "להמשיך"; deleting
//      one's own; a deleted version's link says so;
//   8. without section SM: no choice at the upload, no "באורך אחר" and no
//      style by the title (the size line stays), and nothing reads the style
//      or the versions.
// Screenshots (390 px, light and dark) and the a11y check at each step go to <out dir>.
//
//   NODE_PATH=$(npm root -g) E2E_FLAGS=wt node e2e/study/summaries.cjs <dist of wt> <out dir>
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const { makePptx } = require("./fixtures/make-pptx.cjs");
const S = require("./mocks/summaries.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: NODE_PATH=$(npm root -g) E2E_FLAGS=wt node e2e/study/summaries.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf();
const norm = (s) => String(s ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** "כ-12 עמודים" → 12. */
const pagesIn = (t) => Number(/כ-(\d+) עמודים/.exec(t)?.[1] ?? NaN);
/** "זמן קריאה כ-25 דקות" → 25, "כשעה ו-10 דקות" → 70, "כדקה" → 1. */
const minutesIn = (t) => {
  const m = /זמן קריאה (.+?)\.?$/.exec(norm(t))?.[1] ?? "";
  if (m === "כדקה") return 1;
  const h = /^(?:כשעה|כשעתיים|כ-(\d+) שעות)/.exec(m);
  const d = /(?:^כ-|ו-)(\d+) דקות/.exec(m);
  return (h ? (h[1] ? Number(h[1]) * 60 : h[0] === "כשעה" ? 60 : 120) : 0) + (d ? Number(d[1]) : 0) || NaN;
};
/** Shorter to longer: never fewer pages, and more minutes each time. */
const grows = (...ts) => ts.every((t, i) => i === 0 || (pagesIn(t) >= pagesIn(ts[i - 1]) && minutesIn(t) > minutesIn(ts[i - 1])));
const sizes = (...ts) => ts.map((t) => `${pagesIn(t)} pages ${minutesIn(t)} min`).join(" < ");

(async () => {
  const deck = path.join(out, "summaries-deck.pptx");
  await makePptx(deck);
  const bytes = fs.readFileSync(deck);
  const pptx = (name) => ({ name, mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", buffer: bytes });

  const mock = await createMock({ dist, flags: flags.set, members: ["שוהם", "נועה", "דנה"] });
  const db = mock.db;
  const [, noa] = db.members.map((m) => m.user_id);
  const L = mock.LECTURE_ID;
  const COURSE = mock.fixture.outline.course;
  mock.seedLecture({ created_by: noa });

  const browser = await chromium.launch();
  const steps = { flags: flags.set };
  const ok = [];
  const a11y = [];
  let page = null;
  const open = async (who, p) => {
    if (page) await page.context().close().catch(() => undefined);
    ({ page } = await mock.open(browser, who, { path: p, deviceScaleFactor: 2 }));
    await page.locator("main").first().waitFor({ timeout: 15000 });
    return page;
  };
  const go = async (p) => {
    await page.goto(`${mock.base}${p}`);
    await page.locator("main").first().waitFor({ timeout: 15000 });
  };
  const expect = (cond, what) => {
    if (!cond) throw new Error(what);
    ok.push(what);
  };
  const shot = async (name, o = {}) => a11y.push(...(await snap(page, out, name, o)));
  const text = async (loc) => norm(await loc.innerText());
  /** Waits for a condition on the page (the sheet and the reader look again every 8 seconds). */
  const until = async (what, f, ms = 20000) => {
    for (const t0 = Date.now(); Date.now() - t0 < ms; await pause(250)) if (await f().catch(() => false)) return;
    throw new Error(`waited ${ms / 1000} s for ${what}`);
  };
  const toast = (t) => page.locator(".a-toast", { hasText: t }).waitFor({ timeout: 10000 });
  /** No horizontal scroll at 320 px, light and dark. */
  const noSideScroll = async (name) => {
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
  const picker = () => page.locator("fieldset.sum-style");
  const radio = (scope, name) => scope.getByRole("radio", { name: new RegExp(`^${name}`) });
  const noteOf = async (scope) => text(scope.locator(".sum-style-note"));
  const remembered = () => page.evaluate(() => localStorage.getItem("study-summary-style"));
  /** Uploads the deck on the upload screen; `choose` sets the picker first. Returns the new row. */
  const uploadOne = async (choose) => {
    const before = db.lectures.length;
    await go("/?v=upload");
    await page.locator('input[type="file"]').setInputFiles(deck);
    await page.locator(".drop", { hasText: /שקפים/ }).waitFor({ timeout: 30000 });
    await choose?.();
    await page.getByRole("button", { name: "יצירת סיכום" }).click();
    await page.waitForURL(/\/\?l=/, { timeout: 60000 });
    for (let i = 0; i < 100 && db.lectures.length === before; i++) await pause(100);
    return db.lectures[db.lectures.length - 1];
  };

  try {
    /* ── 1. the upload ── */
    await open("שוהם", "/?v=library");
    let firstNote = "";
    const up1 = await uploadOne(async () => {
      const f = picker();
      await f.waitFor({ timeout: 15000 });
      expect(norm(await f.locator("legend").innerText()) === "איך לכתוב את הסיכום", "the upload asks ״איך לכתוב את הסיכום״");
      expect((await f.getByRole("radio").count()) === 3, "three lengths");
      expect((await radio(f, "רגיל").getAttribute("aria-checked")) === "true", "״רגיל״ chosen at first");
      firstNote = await noteOf(f);
      expect(/^כמו שהסיכומים נכתבים תמיד\. כ-\d+ עמודים · זמן קריאה כ.+\.$/.test(firstNote), `its line, with about how long it comes out: ${firstNote}`);
      await radio(f, "תמציתי").click();
      const short = await noteOf(f);
      await radio(f, "מפורט").click();
      const long = await noteOf(f);
      steps.uploadNotes = { short, normal: firstNote, long };
      expect(short.startsWith("כל העובדות מהשקפים, במשפטים קצרים.") && long.startsWith("כל מנגנון מוסבר צעד אחר צעד."), "each length says what it means");
      expect(grows(short, firstNote, long), `longer by length: ${sizes(short, firstNote, long)}`);
      const more = f.locator("details.sum-style-more");
      expect(!(await more.evaluate((d) => d.open)), "the options folded at first");
      await f.locator("summary", { hasText: "עוד אפשרויות" }).click();
      const boxes = f.getByRole("switch", { name: "תיבות ״הרחבה״" });
      const exam = f.getByRole("switch", { name: "דגש למבחן" });
      expect((await boxes.isChecked()) && !(await f.getByRole("switch", { name: "מונחים גם בעברית" }).isChecked()) && !(await exam.isChecked()), "the options as the summaries are written today");
      await exam.check();
      await f.getByRole("button", { name: "איפוס האפשרויות" }).waitFor();
      await shot("summaries-upload");
    });
    steps.up1 = up1.style;
    expect(same(up1.style, { length: "long", exam: true }), `saved with the lecture: ${JSON.stringify(up1.style)}`);
    expect(same(JSON.parse((await remembered()) || "null"), { length: "long", boxes: true, hebrew: false, exam: true }), "remembered on this phone");
    await page.locator(".lecture-style", { hasText: "מפורט · דגש למבחן" }).waitFor({ timeout: 15000 });
    ok.push("the title shows how it was asked to be written, while it is written too");

    const up2 = await uploadOne(async () => {
      const f = picker();
      await f.waitFor({ timeout: 15000 });
      expect((await radio(f, "מפורט").getAttribute("aria-checked")) === "true", "the next upload starts from the last choice");
      expect((await f.locator("details.sum-style-more").evaluate((d) => d.open)) && (await f.getByRole("switch", { name: "דגש למבחן" }).isChecked()), "with its options open");
      await f.getByRole("button", { name: "איפוס האפשרויות" }).click();
      await radio(f, "רגיל").click();
      expect(!(await f.getByRole("switch", { name: "דגש למבחן" }).isChecked()), "״איפוס האפשרויות״ puts the options back");
    });
    expect(up2.style === undefined || up2.style === null, `the usual way sends no style: ${JSON.stringify(up2.style)}`);
    expect((await remembered()) === null, "and nothing is remembered for it");
    await page.locator(".lecture-title h1").waitFor({ timeout: 15000 });
    await pause(600);
    expect((await page.locator(".lecture-style").count()) === 0, "no style by the title of a summary written the usual way");

    /* ── 2. העלאה של כמה קבצים ── */
    await go("/?v=library");
    await page.locator(".lib-course", { hasText: COURSE }).first().click();
    await page.getByRole("link", { name: "העלאה של כמה קבצים" }).click();
    await page.getByRole("heading", { level: 1, name: "העלאה של כמה קבצים" }).waitFor({ timeout: 15000 });
    const n1 = db.lectures.length;
    await page.locator('input[type="file"]').setInputFiles(["Synthetic 1.pptx", "Synthetic 2.pptx"].map(pptx));
    const send = page.getByRole("button", { name: "העלאה (2 קבצים)" });
    await send.waitFor({ timeout: 90000 });
    const card = page.locator(".u-cost");
    expect(norm(await card.locator("legend").innerText()) === "איך לכתוב את הסיכומים", "the batch asks ״איך לכתוב את הסיכומים״ above the button");
    await radio(card, "תמציתי").click();
    await card.scrollIntoViewIfNeeded();
    await shot("summaries-batch");
    await send.click();
    for (let i = 0; i < 900 && db.lectures.length < n1 + 2; i++) await pause(100);
    const batch = db.lectures.slice(n1).map((l) => l.style);
    steps.batch = batch;
    expect(batch.length === 2 && batch.every((s) => same(s, { length: "short" })), `every lecture of the batch saved ״תמציתי״: ${JSON.stringify(batch)}`);

    /* ── 3. the reader ── */
    await go(`/?l=${L}`);
    const size = page.locator(".lecture-size");
    await size.waitFor({ timeout: 15000 });
    const groupSize = await text(size);
    steps.groupSize = groupSize;
    expect(/^כ-\d+ עמודים · זמן קריאה כ.+$/.test(groupSize), `the size under the title: ${groupSize}`);
    const chip = page.locator(".ver-chip");
    await chip.waitFor({ timeout: 15000 });
    expect((await text(chip)) === "באורך אחר", "and ״באורך אחר״");
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("summaries-reader");

    /* ── 4. the sheet ── */
    await chip.click();
    const sheet = page.getByRole("dialog", { name: "לכתוב באורך אחר" });
    await sheet.waitFor({ timeout: 10000 });
    expect(norm(await sheet.locator("legend").innerText()) === "באיזה אורך לכתוב", "the sheet asks ״באיזה אורך לכתוב״");
    expect((await text(radio(sheet, "רגיל"))) === "רגיל של הקבוצה", "the group's length is marked");
    expect((await radio(sheet, "תמציתי").getAttribute("aria-checked")) === "true", "the first other length is offered");
    const sNote = await noteOf(sheet);
    await radio(sheet, "רגיל").click();
    const own = await noteOf(sheet);
    expect(own.endsWith(`${groupSize}.`), `the group's length comes with the summary's own size: ${own}`);
    expect((await sheet.locator(".ver-own").count()) === 1 && (await sheet.getByRole("button", { name: "לכתוב נוסח רגיל" }).isDisabled()), "the group's own style is not asked for again");
    await radio(sheet, "מפורט").click();
    const lNote = await noteOf(sheet);
    expect(grows(sNote, groupSize, lNote), `the other lengths scaled from it: ${sizes(sNote, groupSize, lNote)}`);
    db.serverOn = false;
    await sheet.getByRole("button", { name: "לכתוב נוסח מפורט" }).click();
    await sheet.getByRole("alert").waitFor({ timeout: 10000 });
    expect((await text(sheet.getByRole("alert"))) === "כתיבת הנוסחים לא זמינה כרגע. כדאי לנסות שוב מאוחר יותר.", "server off: in its words");
    db.serverOn = true;
    await sheet.getByRole("button", { name: "לכתוב נוסח מפורט" }).click();
    await toast("הנוסח נכתב עכשיו, חלק אחרי חלק.");
    const start = db.versionsMock.starts.at(-1);
    expect(start.p_style === "long" && start.p_figures && typeof start.p_figures === "object" && !Array.isArray(start.p_figures), `asked for ״long״, with the pictures: ${JSON.stringify(start)}`);
    expect(db.versions.filter((v) => v.style === "long").length === mock.fixture.outline.parts.length, "a row for each part");
    const rowLong = sheet.locator(".ver-row", { hasText: "מפורט" });
    await rowLong.waitFor({ timeout: 10000 });
    expect((await text(rowLong)).includes("בכתיבה, חלק אחרי חלק") && (await rowLong.getByRole("button", { name: "לקריאה" }).count()) === 0, "its row: being written, nothing to read yet");
    expect((await sheet.getByRole("button", { name: "לכתוב נוסח מפורט" }).isDisabled()) && (await sheet.locator(".ver-own", { hasText: "הנוסח הזה כבר קיים ברשימה למעלה." }).count()) === 1, "the same version is not asked for twice");
    S.write(db, L, "long", 3);
    await until("three parts in the sheet", async () => (await text(rowLong)).includes("נכתבו 3 מתוך 8 חלקים"));
    ok.push("the sheet follows the writing: ״נכתבו 3 מתוך 8 חלקים״");
    expect((await chip.innerText()).includes("באורך אחר · 1") && (await chip.locator(".dot").count()) === 1, "the chip counts it, with a dot while it is written");
    await shot("summaries-sheet");
    await noSideScroll("the sheet");

    /* ── 5. the version, read only ── */
    await rowLong.getByRole("button", { name: "לקריאה" }).click();
    await page.waitForURL(/ver=long/, { timeout: 10000 });
    const banner = page.locator(".ver-banner");
    await banner.waitFor({ timeout: 15000 });
    expect((await text(banner.locator("p"))) === "נוסח מפורט. לקריאה בלבד: ההערות, השאלות והתיקונים של הקבוצה נמצאים בסיכום של הקבוצה.", "the banner says what it is");
    const parts = page.locator(".lecture.version .part");
    await until("the version's parts", async () => (await parts.count()) === 8);
    expect((await page.locator(".lecture.version .part:not(.part-wait)").count()) === 3, "the 3 parts written so far");
    expect((await page.locator(".part-wait .a-chip", { hasText: "בכתיבה" }).count()) === 1 && (await page.locator(".part-wait .a-chip", { hasText: "בתור" }).count()) === 4, "one being written, four waiting");
    expect((await text(page.locator(".lecture.version"))).includes("בהרחבה: המנגנון צעד אחר צעד"), "the version's own text");
    expect((await page.locator(".lecture.version .lecture-size").count()) === 0, "no size before it is all written");
    S.write(db, L, "long");
    await until("all of the version", async () => (await page.locator(".lecture.version .part-wait").count()) === 0, 25000);
    const vSize = await text(page.locator(".lecture.version .lecture-size"));
    steps.versionSize = vSize;
    expect(grows(groupSize, vSize), `written, with its own size: ${sizes(groupSize, vSize)}`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("summaries-version");
    await noSideScroll("the version");
    // "שיתוף" on the version: its PDF (its own text, its name under the title
    // and in the file's name) and its link.
    await page.evaluate(() => {
      window.__shared = [];
      navigator.canShare = (d) => Boolean(d && d.files && d.files.length);
      navigator.share = async (d) => {
        window.__shared.push(d.files ? { files: d.files.map((f) => f.name) } : { text: d.text });
      };
    });
    await page.locator(".ver-banner-acts").getByRole("button", { name: "שיתוף", exact: true }).click();
    const vsheet = page.locator('[role="dialog"][aria-label="שיתוף הנוסח"]');
    await vsheet.waitFor({ timeout: 10000 });
    const vnames = await vsheet.locator(".share-option .share-title").allInnerTexts();
    expect(same(vnames, ["קישור לנוסח", "קובץ PDF", "הדפסה מהמכשיר"]), `the version's share sheet: ${vnames.join(", ")}`);
    await shot("summaries-version-share");
    const asked = db.pdfBodies.length;
    await vsheet.locator(".share-option", { hasText: "קובץ PDF" }).click();
    await vsheet.getByText("ה-PDF מוכן: 9 עמודים").waitFor({ timeout: 20000 });
    const vbody = db.pdfBodies.at(-1);
    expect(db.pdfBodies.length === asked + 1 && vbody.lectureId === L, "one PDF, asked for the lecture");
    expect(
      vbody.html.includes('<p class="pd-meta pd-variant">נוסח מפורט</p>') && vbody.html.includes("בהרחבה: המנגנון צעד אחר צעד") && (vbody.html.match(/class="part"/g) || []).length === 8,
      "the PDF is the version: its name under the title, its own text, all 8 parts",
    );
    await vsheet.getByRole("button", { name: "שליחה" }).click();
    await until("the file shared", async () => (await page.evaluate(() => window.__shared.length)) === 1);
    const lectureTitle = db.lectures.find((l) => l.id === L).title;
    const sentFile = await page.evaluate(() => window.__shared[0]);
    expect(same(sentFile, { files: [`${lectureTitle} - נוסח מפורט.pdf`] }), `the file named for the version: ${JSON.stringify(sentFile)}`);
    await vsheet.locator(".share-option", { hasText: "קישור לנוסח" }).click();
    await until("the link shared", async () => (await page.evaluate(() => window.__shared.length)) === 2);
    const sentLink = await page.evaluate(() => window.__shared[1].text);
    expect(sentLink.startsWith(`${lectureTitle} (נוסח מפורט): `) && sentLink.includes(`?l=${L}&ver=long`), `the link opens the version: ${sentLink}`);
    await vsheet.waitFor({ state: "detached", timeout: 10000 });
    await page.getByRole("button", { name: "לסיכום של הקבוצה" }).first().click();
    await page.waitForURL((u) => !/ver=/.test(u.search), { timeout: 10000 });
    await page.locator(".lecture-size").waitFor({ timeout: 10000 });
    ok.push("״לסיכום של הקבוצה״ goes back to the group's summary");

    /* ── 6. another member's version ── */
    await open("נועה", `/?l=${L}`);
    await page.locator(".ver-chip").click();
    const sheetN = page.getByRole("dialog", { name: "לכתוב באורך אחר" });
    await sheetN.waitFor({ timeout: 10000 });
    expect(norm(await sheetN.locator("legend").innerText()) === "נוסח חדש", "with a version already, ״נוסח חדש״");
    expect((await radio(sheetN, "תמציתי").getAttribute("aria-checked")) === "true", "the first length not written yet is offered");
    await sheetN.locator("summary", { hasText: "עוד אפשרויות" }).click();
    await sheetN.getByRole("switch", { name: "דגש למבחן" }).check();
    await sheetN.getByRole("button", { name: "לכתוב נוסח תמציתי" }).click();
    await toast("הנוסח נכתב עכשיו, חלק אחרי חלק.");
    expect(db.versionsMock.starts.at(-1).p_style === "short-exam", "נועה asks for ״תמציתי · דגש למבחן״");
    S.write(db, L, "short-exam");
    await open("שוהם", `/?l=${L}`);
    await until("two versions on the chip", async () => (await text(page.locator(".ver-chip"))) === "באורך אחר · 2");
    await page.locator(".ver-chip").click();
    const sheet2 = page.getByRole("dialog", { name: "לכתוב באורך אחר" });
    const rowNoa = sheet2.locator(".ver-row", { hasText: "תמציתי · דגש למבחן" });
    await rowNoa.waitFor({ timeout: 10000 });
    expect((await text(rowNoa)).includes("מוכן לקריאה · לבקשת נועה"), "whose it is");
    expect((await rowNoa.getByRole("button", { name: "למחוק" }).count()) === 0 && (await sheet2.locator(".ver-row", { hasText: "מפורט" }).getByRole("button", { name: "למחוק" }).count()) === 1, "only its own can be deleted");
    await rowNoa.getByRole("button", { name: "לקריאה" }).click();
    await page.waitForURL(/ver=short-exam/, { timeout: 10000 });
    await page.locator(".ver-banner").waitFor({ timeout: 15000 });
    // The name comes with the group's members, which can land after the banner.
    const named = await until("the banner's name", async () => (await text(page.locator(".ver-banner p").first())).startsWith("נוסח תמציתי · דגש למבחן, לבקשת נועה."), 10000).then(() => true, () => false);
    if (!named) console.error("banner:", await text(page.locator(".ver-banner p").first()));
    expect(named, "its banner names who asked for it");
    const sw = page.getByRole("navigation", { name: "נוסחים" });
    await until("the switch between versions", async () => (await sw.getByRole("button").count()) === 2);
    expect((await sw.getByRole("button").count()) === 2 && (await sw.getByRole("button", { name: "תמציתי · דגש למבחן" }).getAttribute("aria-pressed")) === "true", "the switch between versions");
    await sw.getByRole("button", { name: "מפורט" }).click();
    await page.waitForURL(/ver=long/, { timeout: 10000 });
    await until("the other version", async () => (await text(page.locator(".ver-banner p").first())).startsWith("נוסח מפורט."));
    ok.push("the switch opens the other version");

    /* ── 7. three versions ── */
    await go(`/?l=${L}`);
    await page.locator(".ver-chip").click();
    const sheet3 = page.getByRole("dialog", { name: "לכתוב באורך אחר" });
    await sheet3.waitFor({ timeout: 10000 });
    await radio(sheet3, "רגיל").click();
    await sheet3.locator("summary", { hasText: "עוד אפשרויות" }).click();
    await sheet3.getByRole("switch", { name: "תיבות ״הרחבה״" }).uncheck();
    expect((await sheet3.locator(".ver-own").count()) === 0, "the group's length with another option is another style");
    await sheet3.getByRole("button", { name: "לכתוב נוסח רגיל" }).click();
    await toast("הנוסח נכתב עכשיו, חלק אחרי חלק.");
    expect(db.versionsMock.starts.at(-1).p_style === "normal-nobox", "״רגיל · בלי הרחבות״");
    S.writing(db, L, "normal-nobox", 0);
    await page.getByRole("button", { name: "סגירה" }).click();
    await page.locator(".ver-chip").click();
    const sheet4 = page.getByRole("dialog", { name: "לכתוב באורך אחר" });
    await sheet4.waitFor({ timeout: 10000 });
    expect((await sheet4.locator(".a-callout", { hasText: "יש כבר 3 נוסחים להרצאה הזו." }).count()) === 1 && (await sheet4.locator("fieldset").count()) === 0, "with 3 versions, no fourth is offered");
    await shot("summaries-sheet-full");
    const rowNb = sheet4.locator(".ver-row", { hasText: "רגיל · בלי הרחבות" });
    page.once("dialog", (d) => d.accept());
    await rowNb.getByRole("button", { name: "למחוק" }).click();
    await sheet4.getByRole("alert").waitFor({ timeout: 10000 });
    expect((await text(sheet4.getByRole("alert"))) === "חלק מהנוסח נכתב ממש עכשיו. אפשר למחוק אותו בעוד כמה דקות.", "a version being written is not deleted, in its words");
    S.stop(db, L, "normal-nobox", 0);
    await until("the stopped version", async () => (await text(rowNb)).includes("נעצר לפני שנכתב"));
    await rowNb.getByRole("button", { name: "להמשיך" }).click();
    await toast("הנוסח ממשיך להיכתב.");
    const nb0 = db.versions.find((v) => v.style === "normal-nobox" && v.idx === 0);
    expect(nb0.status === "pending" && nb0.attempts === 0, "״להמשיך״ starts the stopped part over");
    const rowL = sheet4.locator(".ver-row", { hasText: "מפורט" });
    page.once("dialog", (d) => d.accept());
    await rowL.getByRole("button", { name: "למחוק" }).click();
    await toast("הנוסח נמחק.");
    await until("the row gone", async () => (await sheet4.locator(".ver-row", { hasText: "מפורט" }).count()) === 0);
    expect(!db.versions.some((v) => v.style === "long") && db.versionsMock.deletes.at(-1).p_style === "long", "its own version deleted");
    expect((await sheet4.locator("fieldset").count()) === 1, "and a new one can be asked for again");
    await page.getByRole("button", { name: "סגירה" }).click();
    await go(`/?l=${L}&ver=long`);
    await page.getByText("הנוסח הזה נמחק.").waitFor({ timeout: 15000 });
    ok.push("a deleted version's link says so");

    /* ── 8. without section SM ── */
    delete db.schema.SM;
    await open("שוהם", `/?l=${L}`);
    await page.locator(".lecture-size").waitFor({ timeout: 15000 });
    const from = mock.calls.length;
    await pause(1500);
    expect((await page.locator(".ver-chip").count()) === 0 && (await page.locator(".lecture-style").count()) === 0, "no ״באורך אחר״ and no style by the title");
    await go(`/?l=${up1.id}`);
    await page.locator(".lecture-title h1").waitFor({ timeout: 15000 });
    await pause(800);
    expect((await page.locator(".lecture-style").count()) === 0, "not even for a lecture saved with a style");
    await go("/?v=upload");
    await page.locator('input[type="file"]').setInputFiles(deck);
    await page.locator(".drop", { hasText: /שקפים/ }).waitFor({ timeout: 30000 });
    expect((await page.locator("fieldset.sum-style").count()) === 0, "no choice at the upload");
    const reads = mock.calls.slice(from).map(String);
    expect(!reads.some((c) => /study_versions|select=style\b|select=style&/.test(c)), "nothing reads the style or the versions");
  } catch (e) {
    ok.push(`FAIL: ${e.message}`);
    if (page) await page.screenshot({ path: path.join(out, "summaries-fail.png") }).catch(() => undefined);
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
