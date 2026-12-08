// Files with weights in "סט חדש" (phase 1C; docs/study/weights.md; VITE_STUDY_WEIGHTS, section
// WT 1) end to end, on the shared mock with synthetic files only (no course material). The
// fixture lecture's course has a past exam "מבחן 2024" (6 items: three on Furosemide, two on
// Mannitol, one on none of the lecture's topics), a practice file "דף תרגילים 3" (4 items on
// Digoxin, hidden from the topics as an uploaded sheet is at first) and an exam still uploading.
//   1. "לפי מה לכתוב (לא חובה)" in "סט חדש": the files newest first, each with "n שאלות · בקורס"
//      (or "בקריאה…", not to choose yet) and its kind; the exam chosen at first at "גבוה", the
//      practice file not; "איך זה ישפיע" for the exam; the practice file chosen ("רגיל"), its
//      weight set to "גבוה" and back (kept on the file for the group by study_exam_weight_set,
//      the kind's own stored as null); "📋 להדביק טקסט" opens the paste box and the line counts
//      the text; "⬆️ להעלות מבחן או קובץ תרגול" where "לצלם" was; no price;
//   2. "ליצור": "create" carries the chosen files with their weights (options.sources), the
//      request keeps the snapshot (each file's kind and title), the set's page opens;
//   3. a ready set written by files: "נכתב לפי: מבחן 2024 (גבוה), דף ישן (נמוך, נמחק), טקסט
//      שהודבק (רגיל)" (a file's title as it is now; a deleted one by its snapshot); the squares
//      ✓, ✕, "לא יודעים" and none; a wrong answer's sheet marks the option picked ("✗ הבחירה
//      שלך."), a "לא יודעים" one says so and not "✗ טעות" (study_my_choices);
//   4. the upload from "סט חדש" (?v=exams&new=make&c=&l=): its title, "→ סט חדש", the kinds
//      "📝 מבחן קודם" and "✏️ קובץ תרגול", the weight (the kind's until chosen), the cover line;
//      a synthetic PDF with a cover page: the cover left out (5 pages sent), "להעלות ולהשתמש",
//      back in "סט חדש" where the file is read and then chosen at the weight picked (kept on the
//      file); the file stays in the course (its row on the course page).
// Without VITE_STUDY_WEIGHTS (set dr): 5. "סט חדש" as before ("להדביק טקסט" and "לצלם" in "עוד
// אפשרויות", no list), new=make opens the usual upload, a set's page without "נכתב לפי" and a
// "לא יודעים" square a mistake (✕), and section WT is never called.
// Each screenshot step checks 360 px for sideways scroll; the a11y check runs on each. The
// screenshots (390 px, light and dark; E2E_DPR=2 for review pictures) and their list, index.txt,
// go to <out dir>.
//
//   NODE_PATH=$(npm root -g) E2E_FLAGS=wt node e2e/study/weights.cjs <dist of wt> <out dir>
//   NODE_PATH=$(npm root -g) E2E_FLAGS=dr node e2e/study/weights.cjs <dist of dr> <out dir>
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const { makeSheetFiles } = require("./fixtures/make-sheet.cjs");
const { ensure, keyOf } = require("./mocks/courses.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: NODE_PATH=$(npm root -g) E2E_FLAGS=wt node e2e/study/weights.cjs <dist> <out dir>");
  process.exit(2);
}
const flags = flagSetOf();
if (!["wt", "dr"].includes(flags.set)) {
  console.error("weights.cjs runs on E2E_FLAGS=wt (the flag on) or dr (the flag off)");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const norm = (s) => String(s ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const PHONE = { width: 390, height: 844 };
const HOUR = 3_600_000;
const DAY = 86_400_000;
const iso = (ms = Date.now()) => new Date(ms).toISOString();
const hex = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const FOOT_GO = ".make-screen > .ph-foot .mk-go";
// The practice mock's points (mocks/practice.cjs): per part, its count, and the drug each names.
const WORDS = ["Furosemide", "Acetazolamide", "Hydrochlorothiazide", "Spironolactone", "Mannitol", "Amiloride", "Digoxin", "Bumetanide"];
const KINDS = ["drug", "mechanism", "indication", "adverse", "contra", "number"];
const RED_FLAGS = [0, 1, 1, 1, 1, 1, 0, 0];
// The words this package pins (src/study/lib/sourcesCopy.ts, setsCopy.ts).
const T = {
  head: "לפי מה לכתוב (לא חובה)",
  upload: "⬆️ להעלות מבחן או קובץ תרגול",
  paste: "📋 להדביק טקסט",
  upTitle: "להעלות מבחן או קובץ תרגול",
  upBack: "→ סט חדש",
  upGo: "להעלות ולהשתמש",
  upCover: "עמוד שער עם שם או ת״ז? אפשר להוריד אותו לפני הקריאה. הקובץ נשמר בקורס, וגם השאלות המקוריות שבו זמינות לתרגול.",
  effect: "איך זה ישפיע:",
};

(async () => {
  const mock = await createMock({ dist, flags: flags.set });
  mock.seedLecture();
  const { db } = mock;
  const P = db.practice;
  P.notify = mock.notify;
  const M = db.examsMock;
  const Q = db.qsetsMock;
  const W = db.weightsMock;
  const L = mock.LECTURE_ID;
  const lecture = db.lectures.find((l) => l.id === L);
  const COURSE = lecture.course;
  const shoham = mock.people["שוהם"].user.id;
  const browser = await chromium.launch();
  const steps = { flags: flags.set };
  const a11y = [];
  const shots = [];
  const priced = [];
  let failures = 0;
  const check = (name, ok, detail) => {
    steps[name] = ok === true ? "ok" : `FAIL ${detail ?? ""}`;
    if (ok !== true) failures += 1;
  };
  const until = async (fn, ms = 15000, what = "condition") => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await fn().catch(() => false)) return true;
      await new Promise((ok) => setTimeout(ok, 100));
    }
    throw new Error(`timed out waiting for ${what}`);
  };
  const contexts = [];
  const noTips = (uid) => ({ [`study-tips:${uid}`]: JSON.stringify({ day: null, today: null, counts: {}, dismissed: [], off: true }) });
  const open = async (who, p) => {
    const { page, ctx } = await mock.open(browser, who, { viewport: PHONE, storage: noTips(mock.people[who].user.id) });
    contexts.push(ctx);
    if (p) await page.goto(mock.base + p);
    await page.locator("main").first().waitFor({ timeout: 15000 });
    return page;
  };
  const closeAll = async () => {
    for (const c of contexts.splice(0)) await c.close().catch(() => undefined);
  };
  const text = async (page, sel) => norm(await page.locator(sel).first().innerText({ timeout: 15000 }));
  const count = (page, sel) => page.locator(sel).count();
  const search = (page) => new URL(page.url()).searchParams;
  /** Sideways scroll at 360 px (0 or 1: none). */
  const sideways = async (page) => {
    const size = page.viewportSize();
    await page.setViewportSize({ width: 360, height: 640 });
    await page.waitForTimeout(250);
    const d = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.setViewportSize(size);
    await page.waitForTimeout(150);
    return d;
  };
  const noPrice = async (page, where) => {
    const t = norm(await page.evaluate(() => document.body.innerText));
    const m = /[$₪]\s?\d|\d\s?[$₪]|מחיר|דולר/.exec(t);
    if (m) priced.push(`${where}: …${t.slice(Math.max(0, m.index - 40), m.index + 20)}…`);
  };
  const shot = async (page, name, o = {}) => {
    const place = async () => {
      if (o.at) await page.locator(o.at).first().scrollIntoViewIfNeeded().catch(() => undefined);
      else await page.evaluate(() => window.scrollTo(0, 0));
    };
    await place();
    await page.waitForTimeout(250);
    const side = await sideways(page);
    check(`${name}: no sideways scroll at 360 px`, side <= 1, `${side} px`);
    await place();
    a11y.push(...(await snap(page, out, name, o.primary ? { primary: o.primary } : {})));
    shots.push(`${name}-light.png`, `${name}-dark.png`);
    await noPrice(page, name);
  };

  /* ── the lecture's points, read (as the practice mock reads them) ── */
  for (const s of db.sections.filter((x) => x.lecture_id === L)) {
    const n = P.pointsPer[s.idx] ?? 3;
    for (let i = 0; i < n; i++)
      P.points.push({
        id: hex("b0170000", ++P.seq.point), lecture_id: L, part_idx: s.idx, n: i, kind: KINDS[i % KINDS.length], subject: WORDS[(s.idx + i) % WORDS.length],
        text: `נקודה ${i + 1} של ${s.title}`, anchor: i, quote: "", slides: [s.slide_from], red_flag: i < (RED_FLAGS[s.idx] ?? 0), weight: i === 0 ? 3 : 2, created_at: iso(), updated_at: iso(),
      });
    P.pointParts.set(`${L}:${s.idx}`, { lecture_id: L, part_idx: s.idx, src_md5: "x", try_md5: "y", status: "ready", attempts: 0, lease_until: null, error: null, model: "mock", cost_usd: 0, updated_at: iso(), src: s.markdown });
  }
  ensure(db);
  const CID = db.coursesMock.rows.find((r) => r.name_key === keyOf(COURSE)).id;

  /* ── the course's files (synthetic) ── */
  const E = M.seed({ course: COURSE, title: "מבחן 2024", n: 6, year: 2024, created_at: iso(Date.now() - 2 * HOUR) });
  const about = ["Furosemide", "Furosemide", "Furosemide", "Mannitol", "Mannitol", "Mockacillin"];
  P.questions.filter((q) => q.exam_id === E.id).sort((a, b) => a.exam_no - b.exam_no).forEach((q, i) => (q.question = `שאלה ${i + 1} של המבחן: מה נכון לגבי ${about[i]}?`));
  const S = M.seed({ course: COURSE, title: "דף תרגילים 3", n: 4, created_at: iso(Date.now() - 3 * DAY) });
  Object.assign(S, { kind: "sheet", hide_from_profile: true, lecture_id: L, year: null, moed: null });
  P.questions.filter((q) => q.exam_id === S.id).forEach((q, i) => (q.question = `תרגיל ${i + 1}: מה נכון לגבי Digoxin?`));
  const U = {
    id: hex("e0e000ff", 1), group_id: db.group.id, course: COURSE, title: "מבחן 2023", year: 2023, moed: null, minutes: null, key_source: "marked", status: "uploading", error: null, skipped_open: 0,
    hide_from_profile: false, deleted_at: null, n_questions: 0, pages: 0, key_pages: 0, created_by: db.members[1].user_id, created_at: iso(Date.now() - 60_000), retries: 0,
  };
  M.exams.push(U);
  // A file deleted since a set was written by it (scenario 3's "נמחק").
  const GONE = { ...U, id: hex("e0e000ff", 2), title: "דף ישן", kind: "sheet", status: "ready", year: null, deleted_at: iso(Date.now() - DAY), created_at: iso(Date.now() - 20 * DAY) };
  M.exams.push(GONE);

  /** A ready set of 4 questions on the lecture, its request written by files (the snapshot), with שוהם's answers: right, wrong (option 2), "לא יודעים", none. */
  let qseq = 0;
  const readySet = (title, sources) => {
    const t0 = Date.now() - DAY;
    const rq = {
      id: hex("ae0000aa", ++qseq), group_id: db.group.id, lecture_id: L, round: 90 + qseq, level: "full", count: 4, parts: [0, 1, 2, 3], styles: ["mechanism"], difficulty: "exam",
      style_note: "מקרה קצר וחמש אפשרויות", style_example: "", focus: "", points: [], created_by: shoham, created_at: iso(t0), sources,
    };
    P.qrequests.push(rq);
    const s = Q.begin({ lectureId: L, request: rq, want: 4, by: shoham, state: "ready", title });
    const ids = [];
    for (let i = 0; i < 4; i++) {
      const sec = db.sections.find((x) => x.lecture_id === L && x.idx === i);
      const id = hex("9e000000", qseq * 10 + i);
      P.questions.push({
        id, group_id: db.group.id, lecture_id: L, batch_id: null, exam_id: null, exam_no: null, ref_lecture: null, source: "ai", part_idx: i, kind: "mcq", difficulty: 2, vignette: "",
        question: `שאלה ${i + 1} בסט: מה נכון לגבי ${WORDS[i]}?`, options: ["Fictazole", "Mockacillin", "Placebrin", "Stubamide"], slides: [sec.slide_from], topic: "", aspect: "other", has_key: true,
        model: "mock", created_by: shoham, created_at: iso(t0 + i), retired_at: null, retired_by: null, retire_note: "", anchor: null, quote: "", part_gen: 0, teaser: "", figure: "", option_tags: [],
        hidden_at: null, stale_at: null, fixed_at: null, style: "mechanism", form: "one", layout: null, series: null, step: null, points: [], request_id: rq.id,
      });
      P.keys.set(id, { answer: 1, explanations: ["Fictazole לא מתאימה כאן.", "Mockacillin היא התשובה לפי ההרצאה.", "Placebrin שייכת לנושא אחר.", "Stubamide לא נזכרת בהרצאה."], takeaway: "", whens: [], seq: null });
      Q.items.push({ set_id: s.id, question_id: id, pos: i + 1, added_at: iso(t0), auto_kept_at: null });
      ids.push(id);
    }
    const at = (k) => iso(Date.now() - HOUR + k * 1000);
    P.answers.push({ id: hex("a0000000", qseq * 10 + 1), user_id: shoham, question_id: ids[0], choice: 1, correct: true, mode: "lecture", ms: 1000, confidence: 2, answered_at: at(1), set_attempt: null });
    P.answers.push({ id: hex("a0000000", qseq * 10 + 2), user_id: shoham, question_id: ids[1], choice: 2, correct: false, mode: "lecture", ms: 1000, confidence: 2, answered_at: at(2), set_attempt: null });
    P.answers.push({ id: hex("a0000000", qseq * 10 + 3), user_id: shoham, question_id: ids[2], choice: null, correct: false, mode: "lecture", ms: 1000, confidence: null, answered_at: at(3), set_attempt: null });
    return { set: s, rq, ids };
  };
  const tiles = (page) => page.locator(".qs-map .qs-tile").evaluateAll((els) => els.map((e) => e.getAttribute("data-s")));
  const readSheet = (page) =>
    page.locator(".qs-sheet").evaluate((el) => {
      const t = (x) => (x?.innerText ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
      return {
        title: t(el.querySelector(".qs-sh-title")),
        verdict: t(el.querySelector(".pq-verdict h2")),
        key: t(el.querySelector(".pq-autopsy .a-opt.correct .x")),
        picked: [...el.querySelectorAll(".pq-autopsy .a-opt.picked")].map((o) => ({ x: t(o.querySelector(".x")), text: t(o.querySelector(".pq-text")) })),
      };
    });
  const sheetOf = async (page, n) => {
    await page.locator(".qs-map .qs-tile").nth(n - 1).click();
    await page.locator(".qs-sheet .pq-autopsy").waitFor({ timeout: 10000 });
    await page.waitForTimeout(200);
    return readSheet(page);
  };
  /** "לפי מה לכתוב"'s rows as shown. */
  const rows = (page) =>
    page.locator(".mk-src-row").evaluateAll((els) =>
      els.map((li) => {
        const t = (x) => (x?.textContent ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
        const box = li.querySelector("input[type=checkbox]");
        const sel = li.querySelector("select.mk-src-w");
        return {
          title: t(li.querySelector(".mk-src-name b")), line: t(li.querySelector(".mk-src-name small")), kind: t(li.querySelector(".mk-src-kind")), on: li.hasAttribute("data-on"),
          wait: li.hasAttribute("data-wait"), disabled: box ? box.disabled : null, weight: sel ? sel.value : null, label: sel ? sel.getAttribute("aria-label") : null,
          options: sel ? [...sel.options].map((o) => t(o)) : null,
        };
      }),
    );
  const rowOf = (page, title) => page.locator(".mk-src-row", { has: page.locator(".mk-src-name b", { hasText: title }) });
  const effect = (page) => text(page, ".mk-src-effect");
  const wtCalls = (fn) => W.calls.filter((c) => c.fn === fn);

  const scenarios = [
    {
      n: 1,
      name: "the list, the weights and the paste",
      async fn() {
        const page = await open("שוהם", `/?v=practice&l=${L}&x=new`);
        await until(async () => (await count(page, ".mk-src-row")) === 3, 20000, "the course's files");
        await until(async () => /^ליצור \d+ שאלות$/.test(norm(await page.locator(FOOT_GO).innerText())), 15000, "the create button");
        const r1 = await rows(page);
        const btns = (await page.locator(".mk-src-btns button").allInnerTexts()).map(norm);
        const main = norm(await page.locator("main").innerText());
        check(
          "1: 'לפי מה לכתוב (לא חובה)': the files newest first, 'n שאלות · בקורס' or 'בקריאה…' (not to choose yet), their kind; the exam chosen at 'גבוה', the practice file (hidden from the topics) not",
          (await text(page, "#mk-src-h")) === T.head &&
            JSON.stringify(r1.map((r) => [r.title, r.line, r.kind, r.on, r.wait, r.disabled, r.weight])) ===
              JSON.stringify([
                ["מבחן 2023", "בקריאה…", "מבחן", false, true, true, null],
                ["מבחן 2024", "6 שאלות · בקורס", "מבחן", true, false, false, "high"],
                ["דף תרגילים 3", "4 שאלות · בקורס", "תרגול", false, false, false, null],
              ]) &&
            r1[1].label === "משקל: מבחן 2024" && JSON.stringify(r1[1].options) === JSON.stringify(["נמוך", "רגיל", "גבוה"]),
          JSON.stringify(r1),
        );
        check(
          "1: '⬆️ להעלות מבחן או קובץ תרגול' and '📋 להדביק טקסט' under the list; no 'לצלם' on the screen",
          JSON.stringify(btns) === JSON.stringify([T.upload, T.paste]) && !main.includes("לצלם") && (await count(page, "details.mk-more .mk-ex-btns")) === 0,
          JSON.stringify(btns),
        );
        const e1 = await effect(page);
        check("1: 'איך זה ישפיע' for the exam: its wording and level lead, the topics it asks about get more questions", e1 === `${T.effect} הניסוח והרמה יהיו בעיקר כמו במבחן 2024. נושאים שחוזרים במבחן יקבלו יותר שאלות.`, e1);
        check("1: the list read study_lecture_sources for the lecture", wtCalls("study_lecture_sources").some((c) => c.body.p_lecture === L && c.who === shoham), JSON.stringify(W.calls.slice(0, 3)));
        await shot(page, "wt-01-sources", { at: ".mk-src" });

        // The practice file chosen: at its kind's weight, "רגיל"; then "גבוה", kept on the file for the group, and back.
        await rowOf(page, "דף תרגילים 3").locator("input[type=checkbox]").check();
        await until(async () => (await rows(page))[2].weight === "regular", 5000, "the practice file chosen");
        const e2 = await effect(page);
        check("1: the practice file chosen at 'רגיל': it adds variety at a lower weight", e2 === `${T.effect} הניסוח והרמה יהיו בעיקר כמו במבחן 2024. נושאים שחוזרים במבחן יקבלו יותר שאלות. קובץ התרגול מוסיף גיוון, במשקל נמוך יותר.`, e2);
        await rowOf(page, "דף תרגילים 3").locator("select").selectOption("high");
        await until(async () => S.weight === "high", 5000, "the weight kept on the file");
        const e3 = await effect(page);
        check(
          "1: 'גבוה' for the practice file: kept on the file for the group (study_exam_weight_set), and both lead the wording",
          W.weights.at(-1)?.exam === S.id && W.weights.at(-1)?.weight === "high" && e3 === `${T.effect} הניסוח והרמה יהיו בעיקר כמו במבחן 2024 ובדף תרגילים 3. נושאים שחוזרים במבחן יקבלו יותר שאלות.`,
          JSON.stringify({ w: W.weights.at(-1), e3 }),
        );
        await rowOf(page, "דף תרגילים 3").locator("select").selectOption("regular");
        await until(async () => W.weights.length === 2, 5000, "the weight back");
        check("1: back to 'רגיל', its kind's own: stored as none (the file follows its kind again)", S.weight === null && W.weights[1].weight === null && W.weights[1].stored === null, JSON.stringify(W.weights[1]));

        // The paste box, here and not in "עוד אפשרויות"; a pasted text counts as a file of regular weight.
        const pasteBtn = page.locator(".mk-src-btns button", { hasText: "להדביק טקסט" });
        await pasteBtn.click();
        await page.locator("#mk-example").fill("מטופלת בת 30 עם חום. מה הטיפול? א. ... ב. ...");
        await page.waitForTimeout(200);
        const e4 = await effect(page);
        check(
          "1: '📋 להדביק טקסט' opens the paste box under the list (aria-expanded), and the line counts the text as a file of regular weight",
          (await pasteBtn.getAttribute("aria-expanded")) === "true" &&
            (await count(page, ".mk-src #mk-example")) === 1 &&
            e4 === `${T.effect} הניסוח והרמה יהיו בעיקר כמו במבחן 2024. נושאים שחוזרים במבחן יקבלו יותר שאלות. קובץ התרגול מוסיף גיוון, במשקל נמוך יותר. הטקסט שהודבק נחשב כמו קובץ במשקל רגיל.`,
          e4,
        );
        await shot(page, "wt-02-weights-paste", { at: ".mk-src-effect" });

        /* ── 2. "ליצור": the files and their weights go with the set ── */
        await page.locator(FOOT_GO).click();
        await until(async () => search(page).get("v") === "sets" && Boolean(search(page).get("k")), 30000, "the set's page");
        const made = W.creates[0];
        const rq = P.qrequests.find((r) => r.id === made?.request);
        const link = Q.links.find((l) => l.request_id === rq?.id);
        check(
          "2: 'create' carries the chosen files with their weights (options.sources), in the order chosen",
          W.creates.length === 1 && JSON.stringify(made.sources) === JSON.stringify([{ exam: E.id, weight: "high" }, { exam: S.id, weight: "regular" }]),
          JSON.stringify(W.creates),
        );
        check(
          "2: the request keeps the snapshot (kind and title from the files) and its pasted text; the set opens",
          Boolean(rq) && rq.lecture_id === L && rq.created_by === shoham && rq.style_note.trim().length > 0 &&
            JSON.stringify(W.snaps.get(rq.id)) === JSON.stringify([{ exam: E.id, kind: "exam", title: "מבחן 2024", weight: "high" }, { exam: S.id, kind: "sheet", title: "דף תרגילים 3", weight: "regular" }]) &&
            link?.set_id === search(page).get("k"),
          JSON.stringify({ rq: rq && { id: rq.id, note: rq.style_note }, snap: rq && W.snaps.get(rq.id), link }),
        );
      },
    },
    {
      n: 3,
      name: "a ready set: written by, the option picked, לא יודעים",
      async fn() {
        const { set, ids } = readySet("סט לפי מבחן 2024", [
          { exam: E.id, kind: "exam", title: "מבחן 2024 (לפני השינוי)", weight: "high" },
          { exam: GONE.id, kind: "sheet", title: "דף ישן", weight: "low" },
        ]);
        const page = await open("שוהם", `/?v=sets&k=${set.id}`);
        await until(async () => (await count(page, ".qs-map .qs-tile")) === 4, 15000, "the ready set's map");
        await until(async () => (await tiles(page)).includes("dontknow"), 10000, "the choices read");
        const by = await text(page, ".qs-sources");
        const t1 = await tiles(page);
        const chips = (await page.locator(".qs-chip").allInnerTexts()).map(norm);
        const label3 = await page.locator(".qs-map .qs-tile").nth(2).getAttribute("aria-label");
        check(
          "3: 'נכתב לפי' names the files with their weights: the title a file has now, a deleted one by its snapshot ('נמחק'), then the pasted text",
          by === "נכתב לפי: מבחן 2024 (גבוה), דף ישן (נמוך, נמחק), טקסט שהודבק (רגיל)",
          by,
        );
        check(
          "3: the squares by her latest answer: ✓, ✕, 'לא יודעים' (its own, still among the mistakes) and none",
          JSON.stringify(t1) === JSON.stringify(["right", "wrong", "dontknow", "none"]) && label3 === "שאלה 3: לא יודעים" && chips.join("|") === "הכול 4|טעויות 2",
          JSON.stringify({ t1, label3, chips }),
        );
        check(
          "3: study_my_choices read her own latest choice for the set's questions; study_qset_sources for the set",
          wtCalls("study_my_choices").some((c) => c.who === shoham && ids.every((id) => c.body.p_questions.includes(id))) && wtCalls("study_qset_sources").some((c) => c.body.p_set === set.id),
          JSON.stringify(W.calls.map((c) => c.fn)),
        );
        await shot(page, "wt-03-ready-set");
        const s2 = await sheetOf(page, 2);
        check(
          "3: a wrong answer's sheet: '✗ טעות', the option she picked marked '✗ הבחירה שלך.' and the key '✓ התשובה הנכונה.'",
          s2.title === "שאלה 2 מתוך 4" && s2.verdict === "✗ טעות" && s2.picked.length === 1 && s2.picked[0].x.startsWith("✗ הבחירה שלך.") && s2.picked[0].text.startsWith("Placebrin") && s2.key.startsWith("✓ התשובה הנכונה."),
          JSON.stringify(s2),
        );
        await shot(page, "wt-04-wrong-picked", { at: ".qs-sheet .pq-autopsy" });
        await page.locator(".qs-sheet").getByRole("button", { name: "הבאה" }).click();
        await until(async () => (await readSheet(page)).title === "שאלה 3 מתוך 4", 5000, "the next question's sheet");
        await page.locator(".qs-sheet .pq-autopsy").waitFor({ timeout: 10000 });
        await page.waitForTimeout(200);
        const s3 = await readSheet(page);
        check("3: a 'לא יודעים' answer's sheet says 'לא יודעים', not '✗ טעות', with no option marked as hers", s3.verdict === "לא יודעים" && s3.picked.length === 0 && s3.key.startsWith("✓ התשובה הנכונה."), JSON.stringify(s3));
        await shot(page, "wt-05-dontknow-sheet", { at: ".qs-sheet .pq-verdict" });
      },
    },
    {
      n: 4,
      name: "the upload from סט חדש",
      async fn() {
        const files = await makeSheetFiles(browser, path.join(out, "files"));
        const page = await open("שוהם", `/?v=practice&l=${L}&x=new`);
        await until(async () => (await count(page, ".mk-src-row")) === 3, 20000, "the course's files");
        await page.locator(".mk-src-btns button", { hasText: "להעלות מבחן או קובץ תרגול" }).click();
        await until(async () => search(page).get("new") === "make", 10000, "the upload");
        await page.getByRole("heading", { level: 1, name: T.upTitle }).waitFor({ timeout: 15000 });
        const q = search(page);
        const radio = (name) => page.getByRole("radio", { name, exact: true });
        const route = q.get("v") === "exams" && q.get("c") === CID && q.get("l") === L;
        const back = await text(page, ".ph-head .back");
        const note = await text(page, ".sx-make-note");
        await page.locator('input[type=file][accept="application/pdf,.pdf"]').setInputFiles(files.pdf);
        await page.locator(".sx-pages").first().waitFor({ timeout: 60000 });
        const first = {
          route, back, note,
          exam: await radio("📝 מבחן קודם").getAttribute("aria-checked"),
          sheet: await radio("✏️ קובץ תרגול").getAttribute("aria-checked"),
          high: await radio("גבוה").getAttribute("aria-checked"),
          weightNote: await text(page, "#sx-weight-note"),
        };
        check(
          "4: '⬆️ להעלות…' opens the upload for the lecture's course (new=make): its title, '→ סט חדש', the cover line; with pages, '📝 מבחן קודם' at first with 'גבוה' and why",
          first.route && first.back === T.upBack && first.note === T.upCover && first.exam === "true" && first.sheet === "false" && first.high === "true" &&
            first.weightNote === "מבחן קודם מראה איך ייראה המבחן הבא, ולכן מקבל משקל גבוה יותר.",
          JSON.stringify(first),
        );
        await shot(page, "wt-06a-upload-kind", { at: ".sx-details" });
        await radio("✏️ קובץ תרגול").click();
        const follows = await radio("רגיל").getAttribute("aria-checked");
        await radio("גבוה").click();
        await page.getByRole("textbox", { name: "שם" }).fill("דף תרגילים 5");
        await page.locator(".sx-cover").waitFor({ timeout: 10000 });
        await page.getByRole("button", { name: "להוריד אותו" }).click();
        await page.locator(".sx-cover-off").waitFor({ timeout: 5000 });
        const btn = page.locator(".ph-foot .a-btn.primary");
        const ready = {
          follows,
          high: await radio("גבוה").getAttribute("aria-checked"),
          lecture: await page.getByRole("combobox", { name: "הרצאה (לא חובה)" }).inputValue(),
          pages: norm(await page.locator(".sx-count").innerText()),
          go: norm(await btn.innerText()),
        };
        check(
          "4: '✏️ קובץ תרגול': the weight follows its kind ('רגיל') until chosen ('גבוה'); the lecture chosen; the cover left out (5 pages); 'להעלות ולהשתמש'",
          ready.follows === "true" && ready.high === "true" && ready.lecture === L && ready.pages.startsWith("5 עמודים") && ready.go === T.upGo,
          JSON.stringify(ready),
        );
        await shot(page, "wt-06-upload-make", { primary: ".ph-foot .a-btn.primary" });
        const before = M.exams.length;
        await btn.click();
        await until(async () => search(page).get("x") === "new" && search(page).get("v") === "practice", 60000, "back in סט חדש");
        const N = M.exams.slice(before).find((e) => e.title === "דף תרגילים 5");
        const op = N && M.calls.find((c) => c.fn === "op exam_read" && c.body.examId === N.id && !c.body.action);
        check(
          "4: the file uploaded for the lecture's course as a practice file, its weight kept on it ('גבוה'); 5 pages sent, without the cover's lines",
          Boolean(N) && N.kind === "sheet" && N.lecture_id === L && N.weight === "high" && keyOf(N.course) === keyOf(COURSE) && op?.body.pages.length === 5 &&
            !/ת[.״"]?ז|תעודת זהות|מספר סטודנט/.test(op.body.pages.flatMap((x) => x.lines ?? []).join(" ")),
          JSON.stringify(N && { kind: N.kind, lecture: N.lecture_id === L, weight: N.weight, pages: op?.body.pages.length }),
        );
        await until(async () => (await count(page, ".mk-src-row")) === 4, 15000, "the new file in the list");
        const reading = (await rows(page))[0];
        await until(async () => (await rows(page))[0].on, 60000, "the file read and chosen");
        const r4 = await rows(page);
        const e4 = await effect(page);
        check(
          "4: back in 'סט חדש' the file is listed first, read there, then chosen at the weight picked; the exam stays chosen",
          reading.title === "דף תרגילים 5" && r4[0].title === "דף תרגילים 5" && r4[0].line.endsWith("· בקורס") && r4[0].kind === "תרגול" && r4[0].weight === "high" &&
            r4.find((r) => r.title === "מבחן 2024")?.on === true && e4.startsWith(`${T.effect} הניסוח והרמה יהיו בעיקר כמו בדף תרגילים 5 ובמבחן 2024.`),
          JSON.stringify({ reading, r4, e4 }),
        );
        await shot(page, "wt-07-back-chosen", { at: ".mk-src" });
        await page.goto(`${mock.base}/?v=course&c=${CID}&seg=exams`);
        await page.getByRole("tab", { name: "מבחנים ותרגילים" }).waitFor({ timeout: 15000 });
        await until(async () => norm(await page.locator("main").innerText()).includes("דף תרגילים 5"), 10000, "the file on the course page");
        check("4: the file stays in the course: its row on the course page", true);
      },
    },
  ];

  const flagOff = async () => {
    const page = await open("שוהם", `/?v=practice&l=${L}&x=new`);
    await until(async () => /^ליצור \d+ שאלות$/.test(norm(await page.locator(FOOT_GO).innerText())), 20000, "the create screen");
    await page.locator("details.mk-more > summary").click();
    const exBtns = (await page.locator("details.mk-more .mk-ex-btns button").allInnerTexts()).map(norm);
    check("5 off: 'סט חדש' as before: no 'לפי מה לכתוב', 'להדביק טקסט' and 'לצלם' in 'עוד אפשרויות'", (await count(page, ".mk-src")) === 0 && JSON.stringify(exBtns) === JSON.stringify(["להדביק טקסט", "לצלם"]), JSON.stringify(exBtns));
    await page.goto(`${mock.base}/?v=exams&new=make&c=${CID}&l=${L}`);
    await page.getByRole("heading", { level: 1, name: "העלאת מבחן או דף תרגילים" }).waitFor({ timeout: 15000 });
    check("5 off: new=make opens the usual upload (no weight, no 'להעלות ולהשתמש')", (await count(page, ".sx-weight")) === 0 && (await count(page, ".sx-make-note")) === 0, "");
    const { set } = readySet("סט בלי הדגל", [{ exam: E.id, kind: "exam", title: "מבחן 2024", weight: "high" }]);
    await page.goto(`${mock.base}/?v=sets&k=${set.id}`);
    await until(async () => (await count(page, ".qs-map .qs-tile")) === 4, 15000, "the ready set's map");
    await page.waitForTimeout(800);
    const t5 = await tiles(page);
    check("5 off: the set's page without 'נכתב לפי'; a 'לא יודעים' square a mistake (✕) as before", (await count(page, ".qs-sources")) === 0 && JSON.stringify(t5) === JSON.stringify(["right", "wrong", "wrong", "none"]), JSON.stringify(t5));
    const s3 = await sheetOf(page, 3);
    check("5 off: its sheet as before ('✗ טעות', no option marked)", s3.verdict === "✗ טעות" && s3.picked.length === 0, JSON.stringify(s3));
    check("5 off: section WT is never called", W.calls.length === 0 && W.creates.length === 0, JSON.stringify(W.calls.slice(0, 3)));
  };

  try {
    if (!flags.weights) {
      try {
        await flagOff();
      } catch (e) {
        check("5 off: ran to the end", false, e.message.split("\n")[0]);
      }
    } else {
      for (const s of scenarios) {
        const t0 = Date.now();
        try {
          await s.fn();
        } catch (e) {
          check(`${s.n} ${s.name}: ran to the end`, false, e.message.split("\n")[0]);
        }
        steps[`${s.n} ${s.name}: seconds`] = Math.round((Date.now() - t0) / 1000);
        await closeAll();
      }
    }
  } finally {
    await closeAll();
    await browser.close();
    await mock.close();
    fs.writeFileSync(path.join(out, "index.txt"), [...new Set(shots)].join("\n") + "\n");
    steps.a11y = a11y;
    steps.priced = priced;
    steps.problems = mock.problems;
    console.log(JSON.stringify(steps, null, 2));
    if (failures || a11y.length || priced.length || mock.problems.length) process.exitCode = 1;
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
