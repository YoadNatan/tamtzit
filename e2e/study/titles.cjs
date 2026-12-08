// A lecture's names (docs/study/titles.md; VITE_STUDY_TITLES, section TL 1) on
// the shared mock, with synthetic lectures only (no course material);
// mocks/titles.cjs plays "לשנות שם" and the server's names at the outline.
// Members: שוהם (who opened the group), נועה and דנה.
//   1. the library: a card shows the Hebrew line under its title (none for a
//      lecture that has no line yet), and the search finds a lecture by a word
//      of its line;
//   2. the course page: the line under the title in the lecture's row;
//   3. the upload: a file named "DIURETICS 26_final.pdf" fills in "Diuretics",
//      the line under the field says the name will follow the content, and
//      another once it is typed over (and the first again when it is put
//      back); the lecture is saved with title_source "file", and once its
//      outline is planned it has the content's name and the line under it,
//      with "קובץ: DIURETICS 26_final.pdf" under the reader;
//   4. a typed name ("member") stays after the outline; the line comes all the same;
//   5. "לשנות שם": not for דנה (neither the uploader nor the creator); for נועה
//      (the uploader) and שוהם (the creator); the sheet saves the name for the
//      group (title_source "member", the toast, the title); a refusal stays in
//      the sheet with its own words;
//   6. "העלאה של כמה קבצים": the line above the files says the name follows the
//      content and can be changed, and "01_Intro_to_Immunology_2025.pptx" and
//      "PHARMACOLOGY_ANTICOAGULANTS_250314_093012.pptx" become "Intro to
//      Immunology" and "Pharmacology Anticoagulants", each "file"; "שיעור 2 -
//      משתנים.pptx" and "שיעור 3 - משתנים.pptx", alike once cleaned, keep their
//      numbers ("שיעור 2: משתנים", "שיעור 3: משתנים");
//   7. 320 px: a long file's name under the reader and a long line in the
//      library never scroll the page sideways.
// Without VITE_STUDY_TITLES (set rv): 8. no line, no file's name, no "לשנות
// שם", the upload fills in the file's name as it is and sends no kind, the
// reads ask for neither column, and the server's name still replaces a file's
// title after the outline (it names wherever section TL is there).
// Screenshots (390 px, light and dark, at device scale 2) and the a11y check
// at each step go to <out dir>.
//
//   NODE_PATH=$(npm root -g) E2E_FLAGS=tl node e2e/study/titles.cjs <dist of tl> <out dir>
//   NODE_PATH=$(npm root -g) E2E_FLAGS=rv node e2e/study/titles.cjs <dist of rv> <out dir>
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const { makePptx } = require("./fixtures/make-pptx.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: NODE_PATH=$(npm root -g) E2E_FLAGS=tl node e2e/study/titles.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf();
const norm = (s) => String(s ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* Synthetic names (spec review FE-10). */
const L2 = "eeeeeeee-0000-4000-8000-000000000016";
const L3 = "eeeeeeee-0000-4000-8000-000000000017";
const LINE1 = "איפה כל משתן פועל בנפרון, ההשפעה על האלקטרוליטים ותופעות הלוואי";
const LINE3 = "שאלות חזרה על כל הנושאים של השבוע, עם דגש על מנגנונים";
const LONG_FILE = "Pulmonary_Arterial_Hypertension_(PAH)_250314_093012_final_v2_copy_of_copy.pptx";
const NAMES_A = { title: "Diuretics: Classes and Sites of Action", subtitle: "המשתנים לפי מקום הפעולה בנפרון והשימושים הקליניים" };
const NAMES_B = { title: "Gout: Diagnosis and Treatment", subtitle: "התקפים, גבישים בנוזל המפרק והטיפול לטווח ארוך" };

(async () => {
  const mock = await createMock({ dist, flags: flags.set, members: ["שוהם", "נועה", "דנה"] });
  const db = mock.db;
  const T = db.titlesMock;
  const [shoham, noa, dana] = db.members.map((m) => m.user_id);
  const L1 = mock.LECTURE_ID;
  const COURSE = mock.fixture.outline.course;
  // The fixture lecture, named from its content and uploaded by נועה.
  mock.seedLecture({ title: "Diuretics: Classes and Sites of Action", title_source: "content", subtitle: LINE1, source_name: "DIURETICS 26_final.pptx", created_by: noa });
  const t0 = new Date(Date.now() - 3600_000).toISOString();
  const lecture = (id, title, extra) => ({
    id, group_id: db.group.id, course: COURSE, title, lecturer: "", lecture_date: null, source_name: `${title}.pptx`, source_kind: "pptx", status: "new", error: null,
    created_by: shoham, created_at: t0, updated_at: t0, queued_at: null, deleted_at: null, deleted_by: null, slides: [{ n: 1, title, lines: ["שורה"], tables: [], notes: "", figures: [] }],
    ...extra,
  });
  // A lecture named from its file before the line came (no line yet), and a member's own name with a line.
  db.lectures.push(lecture(L2, "Gout", { title_source: "file", subtitle: null, source_name: "Gout 2025.pptx" }));
  db.lectures.push(lecture(L3, "הסיכום שלי לחזרה", { title_source: "member", subtitle: LINE3, source_name: LONG_FILE }));

  const pdf = path.join(out, "titles-deck.pdf");
  {
    const p = await (await chromium.launch()).newPage();
    await p.setContent('<h1>Loop diuretics</h1><p>Synthetic page one</p><div style="page-break-after:always"></div><h1>Thiazides</h1><p>Synthetic page two</p>');
    await p.pdf({ path: pdf });
    await p.context().browser().close();
  }
  const pdfBytes = fs.readFileSync(pdf);
  const pdfFile = (name) => ({ name, mimeType: "application/pdf", buffer: pdfBytes });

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
  const expect = (cond, what) => {
    if (!cond) throw new Error(what);
    ok.push(what);
  };
  const shot = async (name, o = {}) => a11y.push(...(await snap(page, out, name, o)));
  const go = async (p) => {
    await page.goto(`${mock.base}${p}`);
    await page.locator("main").first().waitFor({ timeout: 15000 });
  };
  const card = (id) => page.locator(`.lc[data-anchor="lecture-${id}"]`);
  const row = (id) => db.lectures.find((l) => l.id === id);
  /** Uploads one file on the upload screen; returns the new lecture's row once the reader shows it. */
  const uploadOne = async (file, typed) => {
    const before = db.lectures.length;
    await go("/?v=upload");
    await page.locator('input[type="file"]').setInputFiles(file);
    await page.locator(".drop", { hasText: /שקפים/ }).waitFor({ timeout: 30000 });
    if (typed !== undefined) await page.getByLabel("שם ההרצאה").fill(typed);
    await page.getByRole("button", { name: "יצירת סיכום" }).click();
    await page.waitForURL(/\/\?l=/, { timeout: 60000 });
    for (let i = 0; i < 100 && db.lectures.length === before; i++) await pause(100);
    return db.lectures[db.lectures.length - 1];
  };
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
    ok.push(`${name}: no horizontal scroll at 320 px, light and dark`);
  };

  try {
    if (flags.titles) {
      /* ── 1. the library ── */
      await open("דנה", "/?v=library");
      await card(L1).waitFor({ timeout: 15000 });
      expect(norm(await card(L1).locator(".lc-sub").innerText()) === LINE1, "a card shows the Hebrew line under its title");
      expect((await card(L1).locator(".lc-sub").getAttribute("dir")) === "rtl", "the line is laid out right to left, its English terms inside it");
      expect(
        await card(L1).evaluate((el) => el.querySelector(".lc-title")?.nextElementSibling?.classList.contains("lc-sub") === true),
        "the line comes right under the title, before the lecturer and the date",
      );
      expect((await card(L2).locator(".lc-sub").count()) === 0, "a lecture with no line yet shows its title alone");
      expect(norm(await card(L3).locator(".lc-sub").innerText()) === LINE3, "a member's own title keeps the line under it");
      await shot("titles-1-library");
      await page.getByRole("searchbox", { name: "לשאול או לחפש בהרצאות" }).fill("אלקטרוליטים");
      const hits = (await page.locator(".ask-hits .ask-hit").allInnerTexts()).map(norm);
      expect(hits.some((h) => h === norm(row(L1).title)), `a word of the line finds its lecture: ${hits.join(" | ")}`);
      await page.getByRole("searchbox", { name: "לשאול או לחפש בהרצאות" }).fill("");
      await noSideScroll("titles-library");

      /* ── 2. the course page ── */
      await page.locator(".lib-course", { hasText: COURSE }).first().click();
      await page.waitForURL(/v=course/, { timeout: 15000 });
      const courseRow = page.locator(".c-row", { hasText: row(L1).title });
      await courseRow.waitFor({ timeout: 15000 });
      expect(norm(await courseRow.locator(".c-sub").innerText()) === LINE1, "the course page's row shows the line under the title");
      expect((await page.locator(".c-row", { hasText: "Gout" }).locator(".c-sub").count()) === 0, "and none where there is none");
      await shot("titles-2-course");

      /* ── 3. the upload: the file's name cleaned, then the content's ── */
      T.names = NAMES_A;
      await open("שוהם", "/?v=upload");
      await page.locator('input[type="file"]').setInputFiles(pdfFile("DIURETICS 26_final.pdf"));
      await page.locator(".drop", { hasText: /שקפים/ }).waitFor({ timeout: 30000 });
      const field = page.getByLabel("שם ההרצאה");
      expect((await field.inputValue()) === "Diuretics", `the name filled in is the file's, cleaned: ${await field.inputValue()}`);
      const hint = page.locator("#up-title-hint");
      expect(norm(await hint.innerText()) === "כשהסיכום יהיה מוכן, השם יתעדכן לפי התוכן של ההרצאה.", "the line under the field: the name follows the content");
      expect((await field.getAttribute("aria-describedby")) === "up-title-hint", "the field is described by that line");
      await shot("titles-3-upload", { primary: ".ph-foot .a-btn.primary" });
      await field.fill("משתנים שלי");
      expect(norm(await hint.innerText()) === "השם שכתבת יישאר כמו שהוא.", "a typed name: it stays as it is");
      await field.fill("Diuretics");
      expect(norm(await hint.innerText()).startsWith("כשהסיכום יהיה מוכן"), "put back, it is the file's again");
      const n0 = db.lectures.length;
      await page.getByRole("button", { name: "יצירת סיכום" }).click();
      await page.waitForURL(/\/\?l=/, { timeout: 60000 });
      for (let i = 0; i < 100 && db.lectures.length === n0; i++) await pause(100);
      const up = db.lectures[db.lectures.length - 1];
      expect(up.source_name === "DIURETICS 26_final.pdf", "the file's own name is kept as the source");
      await page.locator(".lecture-sub").waitFor({ timeout: 60000 });
      steps.uploaded = T.named[0];
      expect(T.named[0]?.before === "Diuretics" && T.named[0]?.kind === "file", `saved as "Diuretics", the file's: ${JSON.stringify(T.named[0])}`);
      expect(norm(await page.locator(".lecture-title h1").innerText()) === NAMES_A.title, "after the outline the reader has the content's name");
      expect(norm(await page.locator(".lecture-sub").innerText()) === NAMES_A.subtitle, "and the Hebrew line under it");
      expect(up.title === NAMES_A.title && up.title_source === "content" && up.subtitle === NAMES_A.subtitle, "saved as the server's ('content')");
      await shot("titles-4-lecture");
      await page.locator(".lecture-names").scrollIntoViewIfNeeded();
      expect(norm(await page.locator(".lecture-file").innerText()) === "קובץ: DIURETICS 26_final.pdf", "under the reader: the file it was uploaded from");
      expect((await page.locator(".lecture-names").getByRole("button", { name: "לשנות שם" }).count()) === 1, "the uploader may rename it");

      /* ── 4. a typed name stays ── */
      T.names = NAMES_B;
      const typed = await uploadOne(pdfFile("Gout 2025.pdf"), "גאוט: הסיכום של הקבוצה");
      await page.locator(".lecture-sub").waitFor({ timeout: 60000 });
      expect(T.named[1]?.kind === "member" && typed.title_source === "member", "a typed name is the member's");
      expect(norm(await page.locator(".lecture-title h1").innerText()) === "גאוט: הסיכום של הקבוצה" && typed.title === "גאוט: הסיכום של הקבוצה", "and stays after the outline");
      expect(norm(await page.locator(".lecture-sub").innerText()) === NAMES_B.subtitle, "the line comes all the same");
      T.names = null;

      /* ── 5. "לשנות שם": who may, the sheet, a refusal ── */
      await open("דנה", `/?l=${L1}`);
      await page.locator(".lecture-sub").waitFor({ timeout: 15000 });
      expect(norm(await page.locator(".lecture-sub").innerText()) === LINE1, "the reader shows the seeded line");
      await page.locator(".lecture-names").waitFor({ timeout: 15000 });
      await pause(400); // the creator's answer has come
      expect((await page.locator(".lecture-names button").count()) === 0, "not for a member who neither uploaded it nor opened the group");
      expect(norm(await page.locator(".lecture-file").innerText()) === "קובץ: DIURETICS 26_final.pptx", "the file's name is there for everyone");
      await open("נועה", `/?l=${L1}`);
      await page.locator(".lecture-names").getByRole("button", { name: "לשנות שם" }).waitFor({ timeout: 15000 });
      ok.push("the uploader may rename it");
      await open("שוהם", `/?l=${L1}`);
      const renameBtn = page.locator(".lecture-names").getByRole("button", { name: "לשנות שם" });
      await renameBtn.waitFor({ timeout: 15000 });
      ok.push("the group's creator may rename it");
      await renameBtn.scrollIntoViewIfNeeded();
      await shot("titles-5-names");
      await renameBtn.click();
      const sheet = page.getByRole("dialog", { name: "לשנות שם" });
      await sheet.waitFor({ timeout: 10000 });
      const input = sheet.getByLabel("שם ההרצאה");
      expect((await input.inputValue()) === row(L1).title, "the sheet starts from the name as it is");
      expect(norm(await sheet.locator("#rename-hint").innerText()) === "השם משתנה לכל הקבוצה.", "it says the name changes for the group");
      await input.fill("  משתנים:   סיכום לחזרה ");
      await shot("titles-6-rename");
      T.fail = "forbidden";
      await sheet.getByRole("button", { name: "לשמור" }).click();
      const refused = sheet.getByRole("alert");
      await refused.waitFor({ timeout: 10000 });
      expect(norm(await refused.innerText()) === "רק מי שהעלו את ההרצאה או מי שפתחו את הקבוצה יכולים לשנות לה את השם.", "a refusal stays in the sheet, in its own words");
      expect(row(L1).title_source === "content", "nothing saved");
      await sheet.getByRole("button", { name: "לשמור" }).click();
      await sheet.waitFor({ state: "detached", timeout: 10000 });
      await page.locator(".a-toast", { hasText: "השם נשמר." }).waitFor({ timeout: 10000 });
      const last = T.renames[T.renames.length - 1];
      expect(last.p_lecture === L1 && last.p_title === "  משתנים:   סיכום לחזרה " && last.by === shoham, "the rename sends the lecture and the name as typed");
      expect(row(L1).title === "משתנים: סיכום לחזרה" && row(L1).title_source === "member", "saved tidied, as the member's");
      await page.locator(".lecture-title h1", { hasText: "משתנים: סיכום לחזרה" }).waitFor({ timeout: 10000 });
      ok.push("the reader shows the new name");
      expect(norm(await page.locator(".lecture-sub").innerText()) === LINE1, "the line stays");

      /* ── 6. העלאה של כמה קבצים ── */
      const deck = path.join(out, "titles-deck.pptx");
      await makePptx(deck);
      const bytes = fs.readFileSync(deck);
      const pptx = (name) => ({ name, mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", buffer: bytes });
      await go("/?v=library");
      await page.locator(".lib-course", { hasText: COURSE }).first().click();
      await page.getByRole("link", { name: "העלאה של כמה קבצים" }).click();
      await page.getByRole("heading", { level: 1, name: "העלאה של כמה קבצים" }).waitFor({ timeout: 15000 });
      const what = norm(await page.locator(".u-what").innerText());
      expect(
        what === "כל קובץ נהיה הרצאה בקורס, בשם של הקובץ ובלי מרצה ותאריך, לפי סדר השמות. כשהסיכום מוכן, השם מתעדכן לפי התוכן, ואפשר לשנות אותו גם אחר כך. כל הקבוצה רואה אותן בספרייה.",
        `the line above the files: ${what}`,
      );
      const n1 = db.lectures.length;
      const files = ["01_Intro_to_Immunology_2025.pptx", "PHARMACOLOGY_ANTICOAGULANTS_250314_093012.pptx", "שיעור 2 - משתנים.pptx", "שיעור 3 - משתנים.pptx"];
      await page.locator('input[type="file"]').setInputFiles(files.map(pptx));
      const go2 = page.getByRole("button", { name: "העלאה (4 קבצים)" });
      await go2.waitFor({ timeout: 90000 });
      await go2.click();
      for (let i = 0; i < 900 && db.lectures.length < n1 + 4; i++) await pause(100);
      await page.locator(".u-row", { hasText: "✓ הועלה" }).nth(3).waitFor({ timeout: 60000 });
      const batch = db.lectures.slice(n1).map((l) => [l.source_name, l.title, l.title_source]);
      steps.batch = batch;
      expect(
        batch.some(([f, t, k]) => f === "01_Intro_to_Immunology_2025.pptx" && t === "Intro to Immunology" && k === "file") &&
          batch.some(([f, t, k]) => f === "PHARMACOLOGY_ANTICOAGULANTS_250314_093012.pptx" && t === "Pharmacology Anticoagulants" && k === "file"),
        `each file's name cleaned, as the file's: ${JSON.stringify(batch)}`,
      );
      expect(
        batch.some(([f, t, k]) => f === "שיעור 2 - משתנים.pptx" && t === "שיעור 2: משתנים" && k === "file") &&
          batch.some(([f, t, k]) => f === "שיעור 3 - משתנים.pptx" && t === "שיעור 3: משתנים" && k === "file"),
        "two files alike once cleaned keep their numbers, so no two get one title",
      );

      /* ── 7. 320 px ── */
      await go(`/?l=${L3}`);
      await page.locator(".lecture-names").waitFor({ timeout: 15000 });
      await page.locator(".lecture-names").scrollIntoViewIfNeeded();
      await noSideScroll("titles-reader-long-file");
      steps.renames = T.renames.length;
    } else {
      /* ── 8. without VITE_STUDY_TITLES ── */
      await open("שוהם", "/?v=library");
      await card(L1).waitFor({ timeout: 15000 });
      expect((await page.locator(".lc-sub").count()) === 0, "no line in the library");
      await go(`/?l=${L1}`);
      await page.locator(".lecture-title h1").waitFor({ timeout: 15000 });
      await pause(400);
      expect((await page.locator(".lecture-sub").count()) === 0 && (await page.locator(".lecture-names").count()) === 0, "no line, no file's name and no ״לשנות שם״ in the reader");
      T.names = NAMES_A;
      const n0 = db.lectures.length;
      await go("/?v=upload");
      await page.locator('input[type="file"]').setInputFiles(pdfFile("DIURETICS 26_final.pdf"));
      await page.locator(".drop", { hasText: /שקפים/ }).waitFor({ timeout: 30000 });
      expect((await page.getByLabel("שם ההרצאה").inputValue()) === "DIURETICS 26_final", "the upload fills in the file's name as it is");
      expect((await page.locator("#up-title-hint").count()) === 0, "with no line under the field");
      await page.getByRole("button", { name: "יצירת סיכום" }).click();
      await page.waitForURL(/\/\?l=/, { timeout: 60000 });
      for (let i = 0; i < 100 && db.lectures.length === n0; i++) await pause(100);
      const up = db.lectures[db.lectures.length - 1];
      await page.locator(".lecture-title h1", { hasText: NAMES_A.title }).waitFor({ timeout: 60000 });
      expect(T.named[0]?.kind === "file", "the upload sent no kind, and the SQL tells it from the file's name");
      ok.push("the server's name replaces the file's after the outline, the flag off too");
      expect(up.title === NAMES_A.title && (await page.locator(".lecture-sub").count()) === 0, "and the reader shows no line");
      const reads = mock.calls.filter((c) => /study_lectures\?/.test(String(c)));
      expect(reads.length > 0 && !reads.some((c) => /title_source|subtitle/.test(String(c))), "no read asks for the kind or the line");
      expect(T.renames.length === 0, "״לשנות שם״ is never called");
      T.names = null;
    }
  } catch (e) {
    ok.push(`FAIL: ${e.message}`);
    if (page) await page.screenshot({ path: path.join(out, "titles-fail.png") }).catch(() => undefined);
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
