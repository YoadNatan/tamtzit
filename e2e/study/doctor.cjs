// הדוקטור, phase 1 (docs/study/doctor.md; VITE_STUDY_DOCTOR, section DR 1)
// on the shared mock, with synthetic questions about the fixture lecture and
// the answers of mocks/doctor.cjs (no model, no real host). In order:
//   1. The button on the lecture (and the lecture's own "הדוקטור" in place of
//      "לשאול"); room under it; it covers neither the tab bar nor a bottom
//      bar's primary button.
//   2. A new chat: "אוטומטי" on the pill, a step of each mode, no chats yet;
//      while they type, the pill shows the mode their words ask for. הסבר: the
//      lecture's chip in the server's words, an answer streamed in pieces
//      with its mode's tag, its [ש' 6] opening the slide over the chat,
//      follow-ups with their modes' dots, no day's line. The op's body: ids
//      and their words only.
//   3. In the same chat, "אוטומטי" moves to העמקה by their words: the line
//      "עוברים להעמקה", the tag, the "לא מהשקפים" box. The pill's sheet: a
//      fixed mode and a level (remembered). "לעצור" keeps what arrived
//      ("התשובה נעצרה כאן.", stored with stop "aborted"). "נראה לי שזה לא נכון"
//      on an answer: the doctor checks again.
//   4. The picker ("+", "#"): their mistakes, the lectures, a course's topic, their
//      latest answers (never a question an open live quiz holds), the sets;
//      two lectures: "מקורות" under the answer, each opening its slide.
//   5. A new chat from the head: the latest chat on its start, one tap from
//      going on. תרגול picked: "לבחון אותי על זה", a bank question with no key
//      on the phone until they answer (study_answer_question counts it), "✗
//      טעות" with the key and why, its report sheet from "נראה לי שזה לא נכון",
//      "לדבר על זה" (הסבר, the pick follows), then "לבחון אותי על זה" under the
//      answer: a quick question from the material, answered right.
//   6. "יחד"'s row and the head's "השיחות שלי": their chats (pin; delete with a
//      confirm; the new chat under the list reads its latest chats again once
//      the list closes), a chat read back with its answered questions and each
//      message's mode.
//   7. The memory (from the pill's sheet): the switch, the picked mode and
//      level, a weak topic from their practice, the plan's exam; one item
//      deleted, then all.
//   8. "אוטומטי" again (the memory keeps no mode): a message that asks nothing
//      new goes on in the chat's last mode. No count a day (one month for
//      everything, 8 Dec 2026): many messages, no day's line; the refusals in
//      words, never a price: off, chat_line; the words go back to the field.
//   9. The library's ask bar ("הדוקטור: ״…״" sends at once) and the course
//      page ("הדוקטור על כל הקורס", a topic).
//  10. A practice session: no button; "לדבר על זה" after a wrong answer; the
//      round's "לעבור עליהן עם הדוקטור" asks from those mistakes.
//  11. How it answers, from a set's page: the set's own three steps; the
//      pill's sheet (מצב, התשובות, תצוגה): long answers, terms in Hebrew too,
//      a check at the end, large text, kept on the phone; the next message goes
//      with them (never the size or the follow-ups) and the answer shows
//      ״למבחן״ and ״לבדיקה״ in their boxes; ״תשובה אחרת״ and ״עוד״ (another
//      way, in its mode; the whole chat copied); the follow-ups off, then
//      everything as it comes again (no style in the body); ״לסוף השיחה״; the
//      chats' groups, search and filter.
//  12. Privacy: נועה sees none of שוהם's chats or memory; every op body has
//      ids and their own words only; no streamed line carries a key; the phone
//      never reads study_answers or the keys, never calls the server's
//      functions, never writes the doctor's tables; the doctor's calls are
//      all op chat (other /api/study/ai ops only the practice screens' own),
//      and nothing pushes.
// 320, 390, 820 and 1440 px, light and dark, with no sideways scroll; the
// a11y check (a11y.cjs snap) on every screenshot step. problems: [], a11y: [].
// Without VITE_STUDY_DOCTOR (a set without it, such as "nm"): no button anywhere, the lecture and
// the library keep "לשאול", "יחד" has no row, a wrong answer offers nothing,
// and nothing calls op chat or the doctor's tables.
//
//   E2E_FLAGS=dr NODE_PATH=$(npm root -g) node e2e/study/doctor.cjs <dist> <out dir>
//   (E2E_SCALE=2 for sharp screenshots)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const courses = require("./mocks/courses.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: E2E_FLAGS=dr node e2e/study/doctor.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf();
const norm = (s) => String(s).replace(/[⁦-⁩‎‏]/g, "").replace(/\s+/g, " ").trim();
const hex = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PHONE = { width: 390, height: 844 };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();

/** Synthetic bank questions about the fixture's slides (fictional wording, no course material). */
const ITEMS = [
  ["Loop diuretics", "איפה פועלת Furosemide לפי השקפים?", ["Thick ascending limb", "Proximal tubule", "DCT", "Collecting duct"], 0, [6]],
  ["Loop diuretics", "איזה טרנספורטר מעכבות Loop diuretics?", ["NKCC2", "NCC", "ENaC", "Carbonic anhydrase"], 0, [6]],
  ["Thiazides", "איפה פועלות Thiazides לפי השקפים?", ["DCT", "Thick ascending limb", "Proximal tubule", "Collecting duct"], 0, [9]],
  ["Thiazides", "מה עושות Thiazides לסידן בשתן?", ["מורידות את הפרשתו", "מעלות את הפרשתו", "לא משנות", "תלוי במינון"], 0, [10]],
  ["Acetazolamide", "איזה אנזים מעכבת Acetazolamide?", ["Carbonic anhydrase", "Na+/K+-ATPase", "NKCC2", "Aldosterone synthase"], 0, [4]],
  ["Mannitol", "איך ניתנת Mannitol לפי השקפים?", ["IV בלבד", "פומית", "תת-עורית", "בשאיפה"], 0, [15]],
];

(async () => {
  const mock = await createMock({ dist, flags: flags.set, members: ["שוהם", "נועה"] });
  mock.seedLecture();
  const { db } = mock;
  const L = mock.LECTURE_ID;
  const D = db.doctor;
  const P = db.practice;
  const shoham = mock.people["שוהם"].user.id;
  // A second lecture (two lectures: "מקורות"), the same slides under another title.
  const L2 = hex("eeeeeeee", 61);
  db.lectures.push({ ...db.lectures[0], id: L2, title: "משתנים: חזרה", created_at: ago(30), updated_at: ago(30) });
  for (const sec of db.sections.filter((x) => x.lecture_id === L)) db.sections.push({ ...sec, lecture_id: L2 });
  // The bank: six questions on L with keys; שוהם answered three (two of one topic wrong), one more a live quiz holds.
  const Q = ITEMS.map(([topic, question, options, answer, slides], i) => {
    const q = {
      id: hex("9d000000", i + 1), group_id: db.group.id, lecture_id: L, batch_id: null, exam_id: null, exam_no: null, ref_lecture: null, source: "ai", part_idx: 2, kind: "mcq", difficulty: 1,
      vignette: "", question, options, slides, topic, aspect: "other", has_key: true, model: "mock", created_by: null, created_at: ago(200 - i), retired_at: null, retired_by: null,
      retire_note: "", anchor: 0, quote: "", part_gen: 0, teaser: "", figure: "", option_tags: [], hidden_at: null, stale_at: null, fixed_at: null, style: "case", form: "one", layout: null, series: null, step: null,
    };
    P.questions.push(q);
    P.keys.set(q.id, { answer, explanations: options.map((o, j) => (j === answer ? `${o}: כך בשקף ${slides[0]}.` : `${o} לא מתאימה כאן.`)), takeaway: `לזכור: ${options[answer]}.`, whens: [] });
    return q;
  });
  const answer = (q, choice, min) => P.answers.push({ user_id: shoham, question_id: q.id, choice, correct: choice === P.keys.get(q.id).answer, mode: "lecture", ms: 9000, confidence: null, answered_at: ago(min), set_attempt: null });
  answer(Q[0], 1, 90);
  answer(Q[1], 2, 80);
  answer(Q[2], 0, 70);
  answer(Q[5], 1, 60);
  P.inQuiz.add(Q[5].id); // an open live-quiz round holds it: never in the chat or the picker
  // A ready set of three, and the plan's exam for the memory.
  const SET = db.qsetsMock.begin({ lectureId: L, request: null, want: 3, by: shoham, state: "ready", title: "סט לדוגמה: משתנים" });
  [Q[2], Q[3], Q[4]].forEach((q, i) => db.qsetsMock.items.push({ set_id: SET.id, question_id: q.id, pos: i + 1, added_at: ago(50), auto_kept_at: null }));
  D.plan = "2027-01-20";
  courses.ensure(db);
  const COURSE = db.coursesMock.rows[0];

  // Every /api/study/ai call's op (a guard sees each request before any plugin answers it).
  const aiOps = [];
  mock.load({
    apiGuard(req, res, _db, b) {
      if (new URL(req.url, "http://x").pathname === "/api/study/ai") aiOps.push(b?.op === "chat" ? "chat" : `${b?.op ?? null}${b?.action ? `:${b.action}` : ""}`);
      return undefined;
    },
  });
  const browser = await chromium.launch();
  const steps = { flags: flags.set };
  const ok = [];
  const a11y = [];
  let page = null;
  let context = null;
  const open = async (who, p, o = {}) => {
    if (context) await context.close().catch(() => undefined);
    ({ page, ctx: context } = await mock.open(browser, who, { viewport: o.viewport ?? PHONE }));
    await page.goto(mock.base + p);
    await page.locator("main").first().waitFor({ timeout: 15000 });
    return page;
  };
  const expect = (cond, what, detail) => {
    if (!cond) throw new Error(`${what}${detail !== undefined ? `: ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
    ok.push(what);
  };
  const shot = async (name, o = {}) => {
    await page.mouse.move(0, 0); // no hover left from the last tap in the picture
    a11y.push(...(await snap(page, out, name, o)));
  };
  const until = async (cond, what, ms = 20000) => {
    const t = Date.now();
    while (!(await cond())) {
      if (Date.now() - t > ms) throw new Error(`waited for ${what}`);
      await new Promise((r) => setTimeout(r, 120));
    }
  };
  /** 320, 390, 820 and 1440 px, light and dark: no sideways scroll (a screenshot at 1440). */
  const noSideScroll = async (name) => {
    const size = page.viewportSize();
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of [320, 390, 820, 1440]) {
        await page.setViewportSize({ width, height: width >= 820 ? 1000 : 700 });
        await page.waitForTimeout(150);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 1) throw new Error(`${name}: ${over} px of horizontal scroll at ${width} px (${scheme})`);
        if (width === 1440 && scheme === "light") await page.screenshot({ path: path.join(out, `${name}-1440-${scheme}.png`) });
      }
    }
    await page.emulateMedia({ colorScheme: "light" });
    await page.setViewportSize(size);
    await page.waitForTimeout(150);
    ok.push(`${name}: no horizontal scroll at 320, 390, 820 and 1440 px, light and dark`);
  };
  const layer = () => page.locator("section.dr-layer");
  const field = () => layer().getByLabel("הודעה לדוקטור");
  /** The answer being written is done (the send button is back). */
  const settled = async () => {
    await until(async () => (await layer().getByRole("button", { name: "לעצור", exact: true }).count()) === 0 && (await layer().locator(".dr-a[aria-busy=true]").count()) === 0, "the answer to end");
  };
  const say = async (text) => {
    await field().fill(text);
    await field().press("Enter");
    await layer().locator(".dr-me", { hasText: text }).first().waitFor({ timeout: 10000 });
    await settled();
  };
  const lastCall = () => D.calls.at(-1);
  const lastAnswer = () => layer().locator(".dr-a").last();
  /** How the doctor answers: the pill over the composer, and its sheet. */
  const pill = () => layer().locator(".dr-pill");
  const how = () => page.getByRole("dialog", { name: "איך הדוקטור עונה" });
  /** Picks in the pill's sheet: a mode closes it, a level keeps it open. */
  const choose = async (...names) => {
    await pill().click();
    await how().waitFor({ timeout: 5000 });
    for (const name of names) await how().getByRole("radio", { name, exact: true }).click();
    await how().waitFor({ state: "detached", timeout: 5000 });
  };
  /** The chips' words (without their ✕). */
  const chipTexts = async () => (await layer().locator(".dr-chip").allInnerTexts()).map((t) => norm(t).replace(/\s*✕$/, ""));
  /** A practice question on screen (PracticeQuestion): pick an option that is not the key, bet if asked, check. */
  const answerWrongInSession = async () => {
    const lead = norm(await page.locator(".pq-lead").first().innerText());
    const q = P.questions.find((x) => norm(x.question) === lead);
    if (!q) throw new Error(`no question "${lead}"`);
    const right = norm(q.options[P.keys.get(q.id).answer]);
    const texts = (await page.locator(".pq-options button.a-opt .pq-text").allInnerTexts()).map(norm);
    await page.locator(".pq-options button.a-opt").nth(texts[0] === right ? 1 : 0).click();
    if (await page.locator(".pq-bets").count()) await page.locator(".pq-bets").getByRole("radio", { name: "ניחוש", exact: true }).click();
    await page.locator(".ph-foot .a-btn.primary").click();
    await page.locator(".pq-verdict").waitFor({ timeout: 10000 });
    return q;
  };

  try {
    if (!flags.doctor) {
      /* ── Without VITE_STUDY_DOCTOR: nothing of it ── */
      await open("שוהם", `/?l=${L}`);
      await page.locator(".summary").first().waitFor({ timeout: 20000 });
      expect((await page.locator(".dr-fab").count()) === 0, "off: no button on the lecture");
      expect((await page.getByRole("button", { name: "הדוקטור" }).count()) === 0, "off: no הדוקטור on the lecture");
      if (flags.ask) expect((await page.getByText("לשאול", { exact: true }).count()) > 0, "off: the lecture keeps ״לשאול״");
      await page.goto(`${mock.base}/?v=group`);
      await page.locator("main").first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(600);
      expect((await page.getByText("השיחות שלי עם הדוקטור").count()) === 0 && (await page.locator(".dr-fab").count()) === 0, "off: ״יחד״ has no doctor's row and no button");
      await page.goto(`${mock.base}/?v=library`);
      const bar = page.locator(".ask-bar input[type=search]");
      if (flags.ask) {
        await bar.fill("Furosemide");
        await page.locator(".ask-row").waitFor({ timeout: 10000 });
        // The row as it was (its flex spreads the three parts, so no spaces compared).
        const row = norm(await page.locator(".ask-row").innerText()).replace(/\s/g, "");
        expect(row.startsWith("לשאול:״Furosemide״"), "off: the library's ask bar keeps ״לשאול״", row);
      }
      await page.goto(`${mock.base}/?v=practice&s=l.${L}&n=5`);
      await page.locator(".pq-lead").first().waitFor({ timeout: 15000 });
      await answerWrongInSession();
      expect((await page.locator(".pq-talk").count()) === 0, "off: a wrong answer offers no ״לדבר על זה״");
      expect(D.calls.length === 0 && D.rpcs.length === 0 && !mock.calls.some((c) => /study_doctor_/.test(c)), "off: nothing calls op chat or the doctor's tables and functions");
    } else {
      /* ── 1. The button on the lecture ── */
      await open("שוהם", `/?l=${L}`);
      await page.locator(".summary").first().waitFor({ timeout: 20000 });
      const fab = page.locator(".dr-fab");
      await fab.waitFor({ timeout: 10000 });
      expect(norm(await fab.innerText()) === "הדוקטור", "1 the button says הדוקטור, with the sparkle");
      expect((await page.locator("button:not(.dr-fab)", { hasText: "הדוקטור" }).count()) >= 1 && (await page.getByText("לשאול", { exact: true }).count()) === 0, "1 the lecture's own ״הדוקטור״ in place of ״לשאול״");
      const room = await page.evaluate(() => {
        const f = document.querySelector(".dr-fab").getBoundingClientRect();
        const main = document.querySelector("main");
        return { right: innerWidth - f.right, bottom: innerHeight - f.bottom, pad: parseFloat(getComputedStyle(main).paddingBottom), h: f.height };
      });
      expect(room.bottom > 0 && room.pad >= room.h, "1 inside the screen, with room under the last row", room);
      await shot("doctor-1-button-lecture");
      await noSideScroll("doctor-lecture");
      // Over the tab bar and a bottom bar's primary button, never on them.
      await page.goto(`${mock.base}/?v=library`);
      await page.locator(".ph-tabs").waitFor({ timeout: 15000 });
      await page.locator(".dr-fab").waitFor({ timeout: 10000 });
      const tabs = await page.evaluate(() => {
        const f = document.querySelector(".dr-fab").getBoundingClientRect();
        const t = document.querySelector(".ph-tabs").getBoundingClientRect();
        return { fab: f.bottom, tabs: t.top };
      });
      expect(tabs.fab <= tabs.tabs, "1 above the tab bar", tabs);

      /* ── 2. הסבר: the lecture, streamed ── */
      await page.goto(`${mock.base}/?l=${L}`);
      await page.locator(".summary").first().waitFor({ timeout: 20000 });
      await page.locator(".dr-fab").click();
      await layer().waitFor({ timeout: 10000 });
      await layer().locator(".dr-intro").waitFor({ timeout: 10000 });
      await until(async () => (await chipTexts()).includes(db.lectures[0].title), "the lecture's chip");
      await layer().locator(".dr-starters").waitFor({ timeout: 10000 });
      const starters = (await layer().locator(".dr-start").evaluateAll((els) => els.map((e) => [e.textContent, e.dataset.mode]))).map(([t, m]) => [norm(t), m]);
      expect(
        (await pill().getAttribute("aria-label")) === "איך לענות: אוטומטי" &&
          JSON.stringify(starters) === JSON.stringify([["להסביר את העיקר בקצרה", "explain"], ["מה חשוב להבין כאן לעומק?", "deep"], ["לבחון אותי על זה", "practice"]]) &&
          (await layer().locator(".dr-recent").count()) === 0 &&
          (await layer().getByRole("button", { name: "השיחות שלי" }).count()) === 1 &&
          (await layer().getByRole("button", { name: "שיחה חדשה" }).count()) === 0,
        "2 a new chat: אוטומטי, a step of each mode, no chats yet, ״השיחות שלי״ in the head",
        starters,
      );
      await shot("doctor-1-start");
      await field().fill("לבחון אותי על המנגנון");
      await until(async () => (await pill().getAttribute("aria-label")) === "איך לענות: אוטומטי · תרגול" && (await pill().getAttribute("data-mode")) === "practice", "the pill: practice");
      await field().fill("לא הבנתי את המנגנון");
      await until(async () => (await pill().getAttribute("aria-label")) === "איך לענות: אוטומטי · הסבר", "the pill: explain");
      await field().fill("");
      await until(async () => (await pill().getAttribute("aria-label")) === "איך לענות: אוטומטי" && (await pill().getAttribute("data-mode")) === "auto", "the pill: auto");
      expect(true, "2 while they type, the pill shows the mode their words ask for");
      await say("למה Loop diuretics הכי חזקים?");
      const c1 = lastCall();
      expect(
        c1.status === 200 && JSON.stringify(Object.keys(c1.body).sort()) === JSON.stringify(["chat", "context", "group", "level", "mode", "op", "text"]) && c1.body.chat === null && c1.body.mode === "explain" && c1.body.level === "normal" && JSON.stringify(c1.body.context) === JSON.stringify([{ k: "lecture", id: L }]),
        "2 the op's body: ids and their words only",
        c1.body,
      );
      expect((await lastAnswer().innerText()).includes("NKCC2") && (await lastAnswer().locator(".src-link").count()) >= 2, "2 the answer streamed, its tags open slides");
      expect((await layer().locator(".dr-follow .dr-f").count()) >= 2 && (await layer().locator(".dr-left").count()) === 0, "2 follow-ups after the answer, and no day's line (no count a day)");
      const dots = (await layer().locator(".dr-follow .dr-f:not(.dr-wrong)").evaluateAll((els) => els.map((e) => [e.textContent, e.dataset.mode]))).map(([t, m]) => [norm(t), m]);
      expect(
        norm(await lastAnswer().locator(".dr-tag").innerText()) === "הסבר" &&
          JSON.stringify(dots) === JSON.stringify([["ומה ההבדל בין Furosemide ל-Thiazides?", "deep"], ["איך זה משפיע על האשלגן?", "explain"], ["לבחון אותי על זה", "practice"]]),
        "2 the answer's tag; each step's dot says its mode, and one step practices",
        dots,
      );
      await shot("doctor-2-explain");
      await lastAnswer().locator('.src-link[aria-label="שקף 6"]').click();
      await page.getByRole("dialog", { name: "שקף 6" }).waitFor({ timeout: 10000 });
      expect(true, "2 [ש' 6] opens the slide over the chat");
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "שקף 6" }).waitFor({ state: "detached", timeout: 5000 });
      expect(await layer().isVisible(), "2 the chat stays under the slide");
      await noSideScroll("doctor-chat");

      /* ── 3. The same chat in העמקה, the pick, the stop, "נראה לי שזה לא נכון" ── */
      await say("ומה המנגנון ב-NKCC1?");
      expect(lastCall().body.mode === "deep" && lastCall().body.chat === D.chats[0].id && D.chats.length === 1, "3 אוטומטי: their words ask for depth, in the same chat");
      expect(
        norm(await layer().locator(".dr-shift").last().innerText()) === "עוברים להעמקה" && norm(await lastAnswer().locator(".dr-tag").innerText()) === "העמקה",
        "3 the line where the chat changes mode, and the answer's tag",
      );
      expect(norm(await lastAnswer().locator(".a-callout").first().innerText()).startsWith("לא מהשקפים:"), "3 what is not from the slides is in its box");
      await say("ומה עם NKCC1?");
      expect(lastCall().body.mode === "deep" && (await layer().locator(".dr-shift").count()) === 1, "3 a message that asks nothing new goes on in העמקה");
      await shot("doctor-3-deep");
      await pill().click();
      await how().waitFor({ timeout: 5000 });
      expect((await how().getByRole("radio", { name: "אוטומטי", exact: true }).getAttribute("aria-checked")) === "true", "3 the sheet: אוטומטי picked");
      await shot("doctor-3-how");
      await how().getByRole("radio", { name: "מעמיק", exact: true }).click();
      await how().getByRole("radio", { name: "העמקה", exact: true }).click();
      await how().waitFor({ state: "detached", timeout: 5000 });
      await until(async () => D.prefs.some((p) => p.user_id === shoham && p.mode === "deep" && p.level === "advanced"), "the mode and level remembered");
      expect((await pill().getAttribute("aria-label")) === "איך לענות: העמקה" && norm(await layer().locator(".dr-pickrow").innerText()).includes("רמה: מעמיק"), "3 a fixed mode and a level, remembered, on the pill");
      D.pace = 500;
      D.pieces = ["Thiazides פועלות ב-DCT. [ש' 9]", " שם נספג רק כ-5% מה-Na+. [ש' 2]", " ולכן", " הן", " חלשות", " יותר", ". [ש' 19]"];
      await field().fill("ו-Thiazides?");
      await field().press("Enter");
      await until(async () => (await lastAnswer().innerText()).includes("DCT"), "the first piece");
      await layer().getByRole("button", { name: "לעצור", exact: true }).click();
      await settled();
      await until(() => D.messages.some((m) => m.role === "doctor" && m.meta?.stop === "aborted"), "the stop stored");
      const stopped = D.messages.filter((m) => m.role === "doctor").at(-1);
      expect(
        norm(await lastAnswer().innerText()).includes("התשובה נעצרה כאן.") && stopped.meta.stop === "aborted" && stopped.body.startsWith("Thiazides") && !stopped.body.includes("[ש' 19]"),
        "3 ״לעצור״ keeps what arrived, and so does the server",
        stopped,
      );
      D.pace = 90;
      await layer().locator(".dr-wrong").click();
      await layer().locator(".dr-me", { hasText: "נראה לי שזה לא נכון" }).waitFor({ timeout: 10000 });
      await settled();
      expect(lastCall().body.act?.k === "wrong" && (await lastAnswer().innerText()).includes("בדקתי שוב"), "3 ״נראה לי שזה לא נכון״ on an answer: checked again");

      /* ── 4. The picker ── */
      await layer().getByRole("button", { name: "להוסיף חומר" }).last().click();
      const pick = page.getByRole("dialog", { name: "על מה לדבר?" });
      await pick.waitFor({ timeout: 10000 });
      await pick.locator(".dr-pick-list").waitFor({ timeout: 10000 });
      const rows = (await pick.locator(".dr-pick-list .a-li").allInnerTexts()).map(norm);
      expect(
        rows.some((r) => r.startsWith("הטעויות שלי")) &&
          rows.some((r) => r.startsWith("משתנים: חזרה")) &&
          rows.some((r) => r.startsWith(`נושא בקורס: ${COURSE.name}`)) &&
          rows.some((r) => r.startsWith(norm(Q[0].question)) && r.includes("טעית בה")) &&
          rows.some((r) => r.startsWith("סט לדוגמה: משתנים")) &&
          !rows.some((r) => r.includes(norm(Q[5].question))),
        "4 the picker: their mistakes, the lectures, a topic, their latest answers, the sets; never a question a live quiz holds",
        rows,
      );
      await shot("doctor-4-picker");
      await noSideScroll("doctor-picker");
      await pick.locator(".dr-pick-list .a-li", { hasText: "משתנים: חזרה" }).click();
      await pick.waitFor({ state: "detached", timeout: 5000 });
      await until(async () => (await chipTexts()).includes("משתנים: חזרה"), "the second lecture's chip");
      await field().fill("#");
      await page.getByRole("dialog", { name: "על מה לדבר?" }).waitFor({ timeout: 5000 });
      expect((await field().inputValue()) === "", "4 ״#״ in an empty field opens the picker");
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "על מה לדבר?" }).waitFor({ state: "detached", timeout: 5000 });
      await say("מה ההבדל בין שתי ההרצאות?");
      expect(JSON.stringify(lastCall().body.context.map((c) => c.id)) === JSON.stringify([L, L2]), "4 both lectures, ids only", lastCall().body.context);
      const sources = (await lastAnswer().locator(".dr-sources .a-chip").allInnerTexts()).map(norm);
      expect(sources.includes("הרצאה 1 · ש׳ 6") && sources.includes("הרצאה 2 · ש׳ 9"), "4 two lectures: ״מקורות״ under the answer", sources);
      await lastAnswer().locator(".dr-sources .a-chip", { hasText: "הרצאה 2 · ש׳ 9" }).click();
      await page.getByRole("dialog", { name: "שקף 9" }).waitFor({ timeout: 10000 });
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "שקף 9" }).waitFor({ state: "detached", timeout: 5000 });
      const chat1 = D.chats[0].id;

      /* ── 5. A new chat from the head, תרגול ── */
      await layer().getByRole("button", { name: "שיחה חדשה" }).click();
      await layer().locator(".dr-intro").waitFor({ timeout: 5000 });
      const recent = layer().locator(".dr-recent");
      await recent.waitFor({ timeout: 10000 });
      const recentRows = (await recent.locator(".dr-line").allInnerTexts()).map(norm);
      expect(recentRows.length === 1 && recentRows[0].startsWith("למה Loop diuretics הכי חזקים?") && recentRows[0].includes("העמקה"), "5 the latest chat on a new chat's start, with its last mode", recentRows);
      await shot("doctor-5-recent");
      await choose("תרגול");
      await until(async () => D.prefs.some((p) => p.user_id === shoham && p.mode === "practice"), "תרגול remembered");
      await layer().getByRole("button", { name: "לבחון אותי על זה" }).click();
      const card = layer().locator(".dr-q").last();
      await card.waitFor({ timeout: 10000 });
      await settled();
      expect(
        lastCall().body.act?.k === "next" && lastCall().body.text === "לבחון אותי על זה" && lastCall().body.mode === "practice" && lastCall().body.chat === null && norm(await card.locator(".dr-tag").innerText()) === "תרגול",
        "5 ״לבחון אותי על זה״: a question from the chips' material, in a new chat",
        lastCall().body,
      );
      const asked = P.questions.find((q) => q.id === D.messages.filter((m) => m.role === "doctor").at(-1).question_id);
      const key = P.keys.get(asked.id);
      expect(
        Boolean(asked) && asked.id !== Q[5].id && (await card.locator(".a-opt.correct").count()) === 0 && !(await layer().innerText()).includes(key.explanations[key.answer]) && lastCall().body.act?.k === "next",
        "5 a bank question, with no key on the phone before the answer",
        asked?.question,
      );
      await shot("doctor-5-practice");
      const wrongPick = key.answer === 0 ? 1 : 0;
      await card.getByRole("radio").nth(wrongPick).click();
      await card.getByRole("button", { name: "לבדוק" }).click();
      await card.locator(".a-chip.bad").waitFor({ timeout: 10000 });
      const mine = P.answers.filter((a) => a.user_id === shoham && a.question_id === asked.id).at(-1);
      expect(
        norm(await card.locator(".a-chip.bad").innerText()) === `✗ טעות · התשובה הנכונה: ${["א", "ב", "ג", "ד"][key.answer]}` && mine?.mode === "lecture" && mine.choice === wrongPick && (await card.locator(".dr-why").count()) === 1,
        "5 ✗ with the key and why; practice counts the answer",
        mine,
      );
      await shot("doctor-6-practice-answered");
      await layer().locator(".dr-wrong").click();
      await page.getByRole("dialog", { name: "מה לא בסדר בשאלה?" }).waitFor({ timeout: 10000 });
      expect(true, "5 ״נראה לי שזה לא נכון״ on a bank question: its report sheet");
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "מה לא בסדר בשאלה?" }).waitFor({ state: "detached", timeout: 5000 });
      await card.getByRole("button", { name: "לדבר על זה" }).click();
      await layer().locator(".dr-me", { hasText: "לדבר על השאלה:" }).waitFor({ timeout: 10000 });
      await settled();
      expect(
        lastCall().body.act?.k === "talk" && lastCall().body.act.q === asked.id && lastCall().body.mode === "explain" && (await lastAnswer().innerText()).includes("התשובה הנכונה"),
        "5 ״לדבר על זה״: הסבר about their answer",
        lastCall().body,
      );
      expect((await pill().getAttribute("aria-label")) === "איך לענות: הסבר" && norm(await layer().locator(".dr-shift").last().innerText()) === "עוברים להסבר", "5 the pick follows the step taken, and the chat shows the change");
      await shot("doctor-7-talk");
      D.noBank = true;
      await layer().locator(".dr-follow").getByRole("button", { name: "לבחון אותי על זה" }).click();
      const quick = layer().locator(".dr-q").last();
      await quick.getByText("שאלה חדשה מהחומר · לא נשמרת בבנק").waitFor({ timeout: 10000 });
      await settled();
      D.noBank = false;
      const quickMsg = D.messages.filter((m) => m.role === "doctor").at(-1);
      expect(Boolean(quickMsg.meta.quick) && D.quickKeys.has(quickMsg.id), "5 a quick question from the material, its key kept on the server");
      await quick.getByRole("radio").first().click();
      await quick.getByRole("button", { name: "לבדוק" }).click();
      await quick.locator(".a-chip.ok").waitFor({ timeout: 10000 });
      expect(norm(await quick.locator(".a-chip.ok").innerText()) === "✓ נכון" && (await quick.innerText()).includes("Proximal tubule"), "5 answered right: ✓ and why");
      const chat2 = D.chats.at(-1).id;

      /* ── 6. "יחד": their chats ── */
      await page.goto(`${mock.base}/?v=group`);
      const row = page.getByRole("button", { name: /השיחות שלי עם הדוקטור/ });
      await row.waitFor({ timeout: 15000 });
      expect(norm(await row.innerText()).includes("גלויות רק לך"), "6 ״יחד״: their chats' row, visible only to them");
      await row.click();
      const chats = page.getByRole("dialog", { name: "השיחות שלי עם הדוקטור" });
      await chats.locator(".dr-chat-list").waitFor({ timeout: 10000 });
      expect((await chats.locator(".dr-chat-row").count()) === 2, "6 both chats, the newest first");
      await shot("doctor-8-chats");
      await noSideScroll("doctor-chats");
      await chats.locator(".dr-chat-row").first().getByRole("button", { name: "להצמיד" }).click();
      await until(() => D.chats.find((c) => c.id === chat2)?.pinned === true, "the pin");
      await chats.locator(".dr-chat-row", { hasText: "מוצמדת" }).waitFor({ timeout: 5000 });
      const other = chats.locator(".dr-chat-row").filter({ hasNotText: "מוצמדת" });
      await other.getByRole("button", { name: "למחוק", exact: true }).click();
      await other.getByText("למחוק את השיחה? אי אפשר לשחזר אותה.").waitFor({ timeout: 5000 });
      await other.getByRole("button", { name: "למחוק את השיחה" }).click();
      await page.locator(".a-toast", { hasText: "השיחה נמחקה." }).waitFor({ timeout: 10000 });
      expect(!D.chats.some((c) => c.id === chat1) && !D.messages.some((m) => m.chat_id === chat1) && D.chats.length === 1, "6 deleted with its messages, after a confirm");
      // Closed, the new chat under it reads its latest chats again: the deleted one gone, the pinned one marked.
      await page.keyboard.press("Escape");
      await chats.waitFor({ state: "detached", timeout: 5000 });
      await until(async () => (await layer().locator(".dr-recent .dr-line").count()) === 1, "the latest chats read again");
      expect(norm(await layer().locator(".dr-recent .dr-line").first().innerText()).includes("מוצמדת"), "6 a new chat's latest chats, read again once the list closes");
      await layer().getByRole("button", { name: "לכל השיחות" }).click();
      await chats.locator(".dr-chat-list").waitFor({ timeout: 10000 });
      await chats.locator(".dr-chat-row").first().getByRole("button").first().click();
      await chats.waitFor({ state: "detached", timeout: 5000 });
      await layer().locator(".dr-q").first().waitFor({ timeout: 10000 });
      const tags = (await layer().locator(".dr-tag").allInnerTexts()).map(norm);
      expect(
        (await layer().locator(".dr-q .a-chip.bad").count()) === 1 &&
          (await layer().locator(".dr-q .a-chip.ok").count()) === 1 &&
          JSON.stringify(tags) === JSON.stringify(["תרגול", "הסבר", "תרגול"]) &&
          JSON.stringify((await layer().locator(".dr-shift").allInnerTexts()).map(norm)) === JSON.stringify(["עוברים להסבר", "עוברים לתרגול"]),
        "6 a chat read back: its questions as answered, each message's mode, the changes",
        tags,
      );
      // The head's "השיחות שלי": the same list, over the chat.
      await layer().getByRole("button", { name: "השיחות שלי" }).click();
      const fromHead = page.getByRole("dialog", { name: "השיחות שלי עם הדוקטור" });
      await fromHead.locator(".dr-chat-list").waitFor({ timeout: 10000 });
      expect((await fromHead.locator(".dr-chat-row").count()) === 1 && (await fromHead.locator('.a-li[aria-current="true"]').count()) === 1, "6 ״השיחות שלי״ from the head: their chats, this one marked");
      await page.keyboard.press("Escape");
      await fromHead.waitFor({ state: "detached", timeout: 5000 });

      /* ── 7. The memory ── */
      await pill().click();
      await how().getByRole("button", { name: "מה הדוקטור זוכר" }).click();
      const mem = page.getByRole("dialog", { name: "מה הדוקטור זוכר" });
      await mem.locator("ul.a-list .a-li").first().waitFor({ timeout: 10000 });
      const items = (await mem.locator("ul.a-list .a-li").allInnerTexts()).map(norm);
      expect(
        items.some((t) => t.startsWith("מצב: תרגול") && t.includes("נבחר בשיחה")) &&
          items.some((t) => t.startsWith("רמה: מעמיק")) &&
          items.some((t) => t.startsWith("נושא שכדאי לחזק: Loop diuretics") && t.includes("מהתרגול")) &&
          items.some((t) => t.startsWith("המבחן: 20.1.2027") && t.includes("מהתוכנית")) &&
          (await mem.getByRole("switch", { name: "זיכרון פעיל" }).isChecked()),
        "7 the memory: the picked mode and level, a weak topic from their practice, the plan's exam; the switch on",
        items,
      );
      await page.locator(".a-toast").waitFor({ state: "detached", timeout: 10000 }); // the delete's toast (3.5 s) gone from the picture
      await shot("doctor-9-memory");
      await noSideScroll("doctor-memory");
      await mem.getByRole("switch", { name: "זיכרון פעיל" }).click();
      await mem.getByText("הזיכרון כבוי: הדוקטור לא מקבל שום דבר מהרשימה הזו.").waitFor({ timeout: 5000 });
      await until(() => D.prefs.find((p) => p.user_id === shoham)?.memory_on === false, "the switch off");
      await mem.getByRole("switch", { name: "זיכרון פעיל" }).click();
      await until(() => D.prefs.find((p) => p.user_id === shoham)?.memory_on === true, "the switch on");
      expect(true, "7 the switch, stored");
      await mem.getByRole("button", { name: "למחוק: נושא שכדאי לחזק: Loop diuretics" }).click();
      await until(async () => !(await mem.innerText()).includes("Loop diuretics"), "the topic gone");
      expect((D.prefs.find((p) => p.user_id === shoham)?.hidden ?? []).length === 1, "7 one item deleted (hidden for them)");
      await mem.getByRole("button", { name: "למחוק הכול" }).click();
      await mem.getByText("עוד אין כאן כלום.").waitFor({ timeout: 10000 });
      const pr = D.prefs.find((p) => p.user_id === shoham);
      expect(pr.mode === null && pr.level === null && pr.hidden.includes("exam"), "7 ״למחוק הכול״: the mode, the level and the exam too", pr);
      await page.keyboard.press("Escape");
      await mem.waitFor({ state: "detached", timeout: 5000 });

      /* ── 8. No count a day, and the refusals ── */
      D.used.set(shoham, 100);
      await choose("אוטומטי");
      await until(() => D.rpcs.some((r) => r.fn === "study_doctor_forget" && r.body.p_item === "mode"), "אוטומטי keeps no mode");
      await say("מה עושה Mannitol?");
      expect(lastCall().body.mode === "practice", "8 אוטומטי: a message that asks nothing new goes on in the chat's last mode (תרגול)", lastCall().body);
      expect(lastCall().status === 200 && (await layer().locator(".dr-left").count()) === 0, "8 a hundred messages today: answered, and no day's line");
      const refused = async (code, words) => {
        await field().fill("ועוד שאלה");
        await field().press("Enter");
        await layer().locator(".dr-foot .a-error").waitFor({ timeout: 10000 });
        const t = norm(await layer().locator(".dr-foot .a-error").innerText());
        expect(t === words && lastCall().error === code && (await field().inputValue()) === "ועוד שאלה" && !/\$|₪|דולר/.test(t), `8 ${code}: ״${words}״, the words back in the field`, t);
        await field().fill("");
      };
      D.used.set(shoham, 0);
      D.on = false;
      await refused("off", "הדוקטור לא זמין כרגע.");
      D.on = true;
      D.monthUsd = D.cap;
      await refused("chat_line", "הדוקטור חוזר בחודש הבא.");
      await page.locator(".a-toast").waitFor({ state: "detached", timeout: 10000 }); // "למחוק הכול"'s toast gone from the picture
      await shot("doctor-10-limit");
      D.monthUsd = 0;
      expect(!D.messages.some((m) => m.body === "ועוד שאלה"), "8 nothing stored when refused");

      /* ── 9. The library's ask bar, the course page ── */
      await page.goto(`${mock.base}/?v=library`);
      await page.locator(".ask-bar input[type=search]").fill("Furosemide");
      const askRow = page.locator(".ask-row");
      await askRow.waitFor({ timeout: 10000 });
      const askWords = norm(await askRow.innerText());
      expect(askWords === "הדוקטור: ״Furosemide״", "9 the ask bar: ״הדוקטור: ״Furosemide״״", JSON.stringify([...askWords].map((c) => c.charCodeAt(0).toString(16))));
      await askRow.click();
      await layer().locator(".dr-me", { hasText: "Furosemide" }).waitFor({ timeout: 10000 });
      await settled();
      expect(lastCall().body.text === "Furosemide" && lastCall().body.context.length === 0 && (await lastAnswer().locator(".a-callout").count()) === 1, "9 sent at once, with no chips; nothing from the slides is boxed");
      await page.goto(`${mock.base}/?v=course&c=${COURSE.id}`);
      const whole = page.getByRole("button", { name: "הדוקטור על כל הקורס" });
      await whole.waitFor({ timeout: 15000 });
      await whole.click();
      await layer().waitFor({ timeout: 10000 });
      await until(async () => (await chipTexts()).includes(`הקורס: ${COURSE.name}`), "the course's chip");
      await say("מה עושות Thiazides?");
      const topic = lastCall().body.context[0];
      expect(topic.k === "topic" && topic.course === COURSE.id && topic.q === "מה עושות Thiazides?", "9 the course as a topic: the message is its question", lastCall().body.context);
      expect((await lastAnswer().locator(".dr-sources .a-chip").count()) >= 1, "9 a course's answer cites its lectures (״מקורות״)");

      /* ── 10. A practice session ── */
      P.inQuiz.delete(Q[5].id); // the live quiz's round ended: its question is practice's again
      await page.goto(`${mock.base}/?v=practice&s=l.${L}&n=5`);
      await page.locator(".pq-lead").first().waitFor({ timeout: 15000 });
      expect((await page.locator(".dr-fab").count()) === 0, "10 no button in a practice session");
      const first = await answerWrongInSession();
      const talk = page.locator(".pq-talk").getByRole("button", { name: "לדבר על זה" });
      await talk.waitFor({ timeout: 5000 });
      await shot("doctor-11-talk-button");
      await talk.click();
      await layer().waitFor({ timeout: 10000 });
      await settled();
      expect(lastCall().body.act?.k === "talk" && lastCall().body.act.q === first.id && lastCall().body.mode === "explain" && JSON.stringify(lastCall().body.context) === JSON.stringify([{ k: "question", id: first.id }]), "10 ״לדבר על זה״ from the session: הסבר on that question", lastCall().body);
      await shot("doctor-12-talk-chat");
      await page.keyboard.press("Escape");
      await layer().waitFor({ state: "detached", timeout: 5000 });
      expect((await page.locator(".pq-verdict").count()) === 1, "10 closing the chat leaves the session where it was");
      const wrongIds = [first.id];
      for (;;) {
        const label = norm(await page.locator(".ph-foot .a-btn.primary").innerText());
        await page.locator(".ph-foot .a-btn.primary").click();
        if (label === "לסיכום הסבב") break;
        await page.locator(".pq-options button.a-opt").first().waitFor({ timeout: 10000 });
        wrongIds.push((await answerWrongInSession()).id);
      }
      await page.getByRole("heading", { name: "סוף הסבב" }).waitFor({ timeout: 10000 });
      await page.getByRole("button", { name: "לעבור עליהן עם הדוקטור" }).click();
      await layer().locator(".dr-q").last().waitFor({ timeout: 10000 });
      await settled();
      const ctxSent = lastCall().body.context[0];
      const nextQ = D.messages.filter((m) => m.role === "doctor").at(-1).question_id;
      expect(lastCall().body.mode === "practice" && ctxSent.k === "questions" && wrongIds.every((id) => ctxSent.ids.includes(id)) && wrongIds.includes(nextQ), "10 ״לעבור עליהן עם הדוקטור״: תרגול from the round's mistakes", { ctxSent, nextQ });

      /* ── 11. How it answers: a set's start, the settings, an answer's actions, the chats' search ── */
      await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: mock.base });
      await page.goto(`${mock.base}/?v=sets&k=${SET.id}`);
      await page.locator(".dr-fab").click();
      await layer().locator(".dr-starters").waitFor({ timeout: 10000 });
      const setStarts = (await layer().locator(".dr-start").evaluateAll((els) => els.map((e) => [e.textContent, e.dataset.mode]))).map(([t, m]) => [norm(t), m]);
      expect(
        JSON.stringify(setStarts) === JSON.stringify([["לסכם את הנושאים בסט בקצרה", "explain"], ["מה הקשר בין הנושאים בסט?", "deep"], ["לבחון אותי על שאלות מהסט", "practice"]]),
        "11 a set's chat starts from the set: its own three steps, one of each mode",
        setStarts,
      );
      await pill().click();
      await how().waitFor({ timeout: 5000 });
      const seg = (name) => how().getByRole("radiogroup", { name, exact: true });
      const sw = (name) => how().getByRole("switch", { name, exact: true });
      expect(
        (await seg("אורך").getByRole("radio", { name: "רגיל" }).getAttribute("aria-checked")) === "true" &&
          (await seg("גודל הטקסט").getByRole("radio", { name: "רגיל" }).getAttribute("aria-checked")) === "true" &&
          (await sw("נקודה למבחן").isChecked()) &&
          !(await sw("שאלת בדיקה בסוף").isChecked()) &&
          (await sw("הצעות להמשך").isChecked()) &&
          (await how().getByRole("button", { name: "לחזור להגדרות הרגילות" }).count()) === 0,
        "11 the settings as they come: רגיל, the exam's point on, no check, the follow-ups on, nothing to go back to",
      );
      await seg("אורך").getByRole("radio", { name: "מפורט" }).click();
      await seg("מונחים").getByRole("radio", { name: "גם בעברית" }).click();
      await sw("שאלת בדיקה בסוף").click();
      await seg("גודל הטקסט").getByRole("radio", { name: "גדול" }).click();
      await how().getByText("המונח מהשקפים, ובפעם הראשונה גם השם שלו בעברית.").waitFor({ timeout: 5000 });
      await how().getByRole("button", { name: "לחזור להגדרות הרגילות" }).waitFor({ timeout: 5000 });
      await shot("doctor-13-settings");
      await noSideScroll("doctor-settings");
      await page.keyboard.press("Escape");
      await how().waitFor({ state: "detached", timeout: 5000 });
      const keptStyle = JSON.parse(await page.evaluate(() => localStorage.getItem("study-dr-style")));
      expect(
        JSON.stringify(keptStyle) === JSON.stringify({ length: "long", terms: "he", exam: true, check: true, size: "l", follow: true }) &&
          norm(await layer().locator(".dr-notes").innerText()) === "תשובות מפורטות · מונחים גם בעברית" &&
          (await layer().getAttribute("data-size")) === "l",
        "11 kept on the phone; beside the pill, what is not as usual; the chat's text large",
        keptStyle,
      );
      await layer().locator(".dr-start", { hasText: "לסכם את הנושאים בסט בקצרה" }).click();
      await layer().locator(".dr-me", { hasText: "לסכם את הנושאים בסט בקצרה" }).waitFor({ timeout: 10000 });
      await settled();
      const styled = lastCall().body;
      expect(
        JSON.stringify(styled.style) === JSON.stringify({ length: "long", terms: "he", exam: true, check: true }) && styled.mode === "explain" && JSON.stringify(styled.context) === JSON.stringify([{ k: "set", id: SET.id }]),
        "11 the next message goes with the answers' settings, never the size or the follow-ups",
        styled,
      );
      const bigText = await lastAnswer().locator(".summary").evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      expect(
        (await lastAnswer().locator(".a-callout.exam").count()) === 1 &&
          (await lastAnswer().locator(".a-callout.check").count()) === 1 &&
          (await lastAnswer().locator("table").count()) === 1 &&
          (await lastAnswer().innerText()).includes("משתני לולאה") &&
          bigText >= 17.5,
        "11 the answer: detailed, the terms in Hebrew too, the exam's point and the check in their boxes, in large text",
        bigText,
      );
      await shot("doctor-14-styled");
      await lastAnswer().getByRole("button", { name: "תשובה אחרת" }).click();
      await layer().locator(".dr-me", { hasText: "לענות שוב, בדרך אחרת" }).waitFor({ timeout: 10000 });
      await settled();
      expect(lastCall().body.text === "לענות שוב, בדרך אחרת" && lastCall().body.mode === "explain" && (await layer().locator(".dr-a").nth(-2).getByRole("button", { name: "תשובה אחרת" }).count()) === 0, "11 ״תשובה אחרת״: asked again in the answer's mode; only the last answer offers it", lastCall().body);
      await lastAnswer().getByRole("button", { name: "עוד" }).click();
      const more = page.getByRole("dialog", { name: "עוד על התשובה" });
      await more.waitFor({ timeout: 5000 });
      const ways = (await more.locator(".dr-more .a-li").evaluateAll((els) => els.map((e) => [e.querySelector(".dr-more-t").textContent, e.dataset.mode ?? null]))).map(([t, m]) => [norm(t), m]);
      expect(
        JSON.stringify(ways) ===
          JSON.stringify([
            ["להסביר שוב בפשטות", "explain"],
            ["לסכם בקצרה, בנקודות", "explain"],
            ["לסדר את זה בטבלה", "explain"],
            ["להרחיב לעומק", "deep"],
            ["לתת דוגמה קלינית", "deep"],
            ["לבחון אותי על זה", "practice"],
            ["לסכם את השיחה עד כאן", "explain"],
            ["להעתיק את כל השיחה", null],
          ]),
        "11 ״עוד״: other ways, each with the mode it leads to (the table in the answer's own); the chat in short; copy it",
        ways,
      );
      await shot("doctor-15-more");
      await more.getByRole("button", { name: "להרחיב לעומק" }).click();
      await more.waitFor({ state: "detached", timeout: 5000 });
      await layer().locator(".dr-me", { hasText: "להרחיב לעומק" }).waitFor({ timeout: 10000 });
      await settled();
      expect(lastCall().body.text === "להרחיב לעומק" && lastCall().body.mode === "deep" && norm(await lastAnswer().locator(".dr-tag").innerText()) === "העמקה", "11 another way: sent in its mode", lastCall().body);
      await lastAnswer().getByRole("button", { name: "עוד" }).click();
      await more.waitFor({ timeout: 5000 });
      await more.getByRole("button", { name: "להעתיק את כל השיחה" }).click();
      await page.locator(".a-toast", { hasText: "השיחה הועתקה." }).waitFor({ timeout: 10000 });
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(
        copied.startsWith("לסכם את הנושאים בסט בקצרה\n\nההודעה שלי:\nלסכם את הנושאים בסט בקצרה\n\nהדוקטור · הסבר:\n") && copied.includes("ההודעה שלי:\nלהרחיב לעומק") && copied.includes("הדוקטור · העמקה:"),
        "11 the whole chat copied: its title, then each message under who wrote it",
        copied.slice(0, 160),
      );
      await page.locator(".a-toast").waitFor({ state: "detached", timeout: 10000 });
      // The follow-ups off: the doctor's suggestions go, the chat's own steps stay.
      await pill().click();
      await sw("הצעות להמשך").click();
      await page.keyboard.press("Escape");
      await how().waitFor({ state: "detached", timeout: 5000 });
      const steps11 = (await layer().locator(".dr-follow .dr-f").allInnerTexts()).map(norm);
      expect(!steps11.some((t) => t.includes("Thiazides") || t.includes("Mannitol")) && steps11.includes("לבחון אותי על זה") && steps11.includes("נראה לי שזה לא נכון"), "11 ״הצעות להמשך״ off: no suggestions, the chat's own steps stay", steps11);
      // Everything as it comes again: nothing kept, nothing sent.
      await pill().click();
      await how().getByRole("button", { name: "לחזור להגדרות הרגילות" }).click();
      await page.locator(".a-toast", { hasText: "ההגדרות חזרו לרגילות." }).waitFor({ timeout: 10000 });
      await page.keyboard.press("Escape");
      await how().waitFor({ state: "detached", timeout: 5000 });
      expect(
        (await page.evaluate(() => localStorage.getItem("study-dr-style"))) === null && (await layer().getAttribute("data-size")) === "m" && (await layer().locator(".dr-notes").count()) === 0,
        "11 back as they come: nothing kept on the phone, nothing beside the pill",
      );
      await say("ומה עם Mannitol?");
      expect(!("style" in lastCall().body) && (await layer().locator(".dr-follow .dr-f", { hasText: "Mannitol" }).count()) >= 1, "11 the next body has no settings, the suggestions are back", lastCall().body);
      // Scrolled up: "לסוף השיחה" brings the end back.
      await page.locator(".a-toast").waitFor({ state: "detached", timeout: 10000 }); // the reset's toast gone from the pictures
      await layer().locator(".dr-msgs").evaluate((e) => e.scrollTo({ top: 0 }));
      const down = layer().getByRole("button", { name: "לסוף השיחה" });
      await down.waitFor({ timeout: 5000 });
      await shot("doctor-16-scrolled");
      await down.click();
      await down.waitFor({ state: "detached", timeout: 5000 });
      await until(async () => layer().locator(".dr-msgs").evaluate((e) => e.scrollHeight - e.scrollTop - e.clientHeight < 80), "the end of the chat");
      expect(true, "11 ״לסוף השיחה״ shows once scrolled up, and goes back to the end");
      // The chats: groups, a search by title, a filter by the last mode.
      await layer().getByRole("button", { name: "השיחות שלי" }).click();
      const all = page.getByRole("dialog", { name: "השיחות שלי עם הדוקטור" });
      await all.locator(".dr-chat-list").first().waitFor({ timeout: 10000 });
      const heads = (await all.locator(".dr-chat-group h3").allInnerTexts()).map(norm);
      const total = await all.locator(".dr-chat-row").count();
      expect(JSON.stringify(heads) === JSON.stringify(["מוצמדות", "היום"]) && total === D.chats.filter((c) => c.user_id === shoham).length && total > 3, "11 the chats in groups: pinned, today", { heads, total });
      await all.getByRole("searchbox", { name: "לחפש בשיחות" }).fill("furosemide");
      await until(async () => (await all.locator(".dr-chat-row").count()) === 1, "the search");
      expect(norm(await all.locator(".dr-chat-row b").first().innerText()) === "Furosemide", "11 the search: by title, any case");
      await all.getByRole("searchbox", { name: "לחפש בשיחות" }).fill("");
      await all.getByRole("group", { name: "לפי מצב" }).getByRole("button", { name: "תרגול" }).click();
      const practiced = (await all.locator(".dr-chat-row .m").allInnerTexts()).map(norm);
      expect(practiced.length >= 1 && practiced.length < total && practiced.every((t) => t.startsWith("תרגול")), "11 the filter: the chats whose last mode is תרגול", practiced);
      await shot("doctor-17-chats-search");
      await all.getByRole("searchbox", { name: "לחפש בשיחות" }).fill("אין כזו שיחה");
      await all.getByText("אין שיחות שמתאימות לחיפוש.").waitFor({ timeout: 5000 });
      expect(true, "11 nothing found: says so");
      await page.keyboard.press("Escape");
      await all.waitFor({ state: "detached", timeout: 5000 });

      /* ── 12. Where the button stays off, and privacy ── */
      await page.goto(`${mock.base}/?v=ask&l=${L}`);
      await page.locator("main").first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(500);
      expect((await page.locator(".dr-fab").count()) === 0, "12 no button on ״לשאול״'s own screen (old links still open it)");
      await open("נועה", "/?v=group");
      await page.getByRole("button", { name: /השיחות שלי עם הדוקטור/ }).click();
      const theirs = page.getByRole("dialog", { name: "השיחות שלי עם הדוקטור" });
      await theirs.getByText("עוד אין שיחות.", { exact: false }).waitFor({ timeout: 10000 });
      await page.keyboard.press("Escape");
      await pill().click();
      await how().getByRole("button", { name: "מה הדוקטור זוכר" }).click();
      const herMem = page.getByRole("dialog", { name: "מה הדוקטור זוכר" });
      await herMem.locator("ul.a-list .a-li").first().waitFor({ timeout: 10000 });
      const herItems = (await herMem.locator("ul.a-list .a-li").allInnerTexts()).map(norm);
      // The group's plan is the group's (its exam shows to each member, hidden per member); nothing of שוהם's.
      expect(herItems.length === 1 && herItems[0].startsWith("המבחן: 20.1.2027"), "12 נועה sees none of שוהם's chats, nor their memory (only the group plan's exam)", herItems);
      const CHIP_KEYS = { lecture: ["id", "k"], paragraph: ["anchor", "id", "k", "part"], slide: ["id", "k", "n"], topic: ["course", "k", "q"], question: ["id", "k"], questions: ["ids", "k"], set: ["id", "k"], exam: ["id", "k", "no"], mistakes: ["k"] };
      const BODY_KEYS = ["act", "chat", "context", "group", "level", "mode", "op", "style", "text"];
      const STYLE_KEYS = ["check", "exam", "length", "terms"];
      const typed = new Set([
        "למה Loop diuretics הכי חזקים?",
        "ומה המנגנון ב-NKCC1?",
        "ומה עם NKCC1?",
        "ו-Thiazides?",
        "מה ההבדל בין שתי ההרצאות?",
        "לבחון אותי על זה",
        "מה עושה Mannitol?",
        "ועוד שאלה",
        "Furosemide",
        "מה עושות Thiazides?",
        "לסכם את הנושאים בסט בקצרה",
        "לענות שוב, בדרך אחרת",
        "להרחיב לעומק",
        "ומה עם Mannitol?",
        "",
      ]);
      const badBodies = D.calls.filter(
        (c) =>
          !Object.keys(c.body).every((k) => BODY_KEYS.includes(k)) ||
          (c.body.style !== undefined && JSON.stringify(Object.keys(c.body.style).sort()) !== JSON.stringify(STYLE_KEYS)) ||
          !c.body.context.every((x) => Object.keys(x).every((k) => (CHIP_KEYS[x.k] ?? []).includes(k))) ||
          !typed.has(c.body.text) ||
          (c.who !== shoham && c.who !== mock.people["נועה"].user.id),
      );
      expect(badBodies.length === 0, "12 every op body: ids and their own words, nothing else", badBodies.map((c) => c.body));
      const Q_KEYS = ["id", "lecture", "mode", "msg", "options", "quick", "stem", "t", "vignette"];
      const keyLines = D.lines.filter((l) => (l.t === "q" && !Object.keys(l).every((k) => Q_KEYS.includes(k))) || /"(answer|explanations|takeaway|why)"/.test(JSON.stringify(l)));
      expect(keyLines.length === 0 && D.lines.some((l) => l.t === "q" && l.quick) && D.lines.some((l) => l.t === "q" && !l.quick), "12 no streamed line carries a key (bank or quick)", keyLines);
      // The doctor posts op "chat" only; the screens it opens from (the
      // lecture's practice tab) still post their own op "questions".
      const others = aiOps.filter((op) => op !== "chat");
      steps.otherOps = others;
      expect(
        aiOps.filter((op) => op === "chat").length === D.calls.length && others.every((op) => /^questions(:|$)/.test(op)),
        `12 the doctor's calls were all op chat (${D.calls.length}); other ops only the practice screens' own (${others.join(", ") || "none"}); no push`,
        others,
      );
      expect(D.problems.length === 0 && !mock.calls.some((c) => / (POST|PATCH) \/rest\/v1\/study_doctor_/.test(c)), "12 the phone never called the server's functions nor wrote the doctor's tables", D.problems);
      expect(!mock.calls.some((c) => /\/rest\/v1\/(study_answers|study_question_keys)\b/.test(c)), "12 the phone never read study_answers or the keys");
      const pushes = mock.calls.filter((c) => /rpc\/study_(push_|notify_test)|\/api\/study\/work/.test(c));
      expect(pushes.length === 0, "12 no push: no push RPC, no notify test, no /api/study/work", pushes);
      steps.calls = D.calls.length;
      steps.lines = D.lines.length;
    }

    steps.problems = mock.problems;
    steps.a11y = a11y;
    steps.ok = ok;
    fs.writeFileSync(path.join(out, "steps.json"), JSON.stringify(steps, null, 2));
    console.log(JSON.stringify({ flags: flags.set, ok: ok.length, problems: mock.problems, a11y }, null, 2));
    if (mock.problems.length || a11y.length) process.exitCode = 1;
  } catch (e) {
    console.error(e);
    if (page) await page.screenshot({ path: path.join(out, "failure.png"), fullPage: true }).catch(() => undefined);
    steps.error = String(e?.stack ?? e);
    steps.problems = mock.problems;
    steps.ok = ok;
    steps.a11y = a11y;
    steps.lastCalls = D.calls.slice(-3).map((c) => ({ status: c.status, error: c.error, body: c.body }));
    fs.writeFileSync(path.join(out, "steps.json"), JSON.stringify(steps, null, 2));
    process.exitCode = 1;
  } finally {
    await browser.close();
    await mock.close?.();
  }
  process.exit(process.exitCode ?? 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
