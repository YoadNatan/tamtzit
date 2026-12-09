// The group's chat (docs/study/group-chat.md; VITE_STUDY_GROUP_CHAT, section
// GC 1) on the shared mock, with synthetic messages about the fixture lecture
// and the doctor's answers of mocks/groupChat.cjs (no model, no real host).
// In order:
//   1. ״יחד״: the card, ״כל הקבוצה״ with its unread count and the "@" of a
//      call, the lecture's channel under it.
//   2. ״כל הקבוצה״: the messages, a reply shows what it answers, a call is
//      marked; the channel is read on opening.
//   3. "@": הדוקטור first, then the members; a member called live on the
//      other phone (Realtime), marked ״קראו לך״, with a chat_mention notice,
//      seen once that channel is read.
//   4. The lecture: the chip ״צ׳אט · n״; a paragraph's sheet ״לצטט בצ׳אט״
//      opens the lecture's channel with the paragraph in the composer.
//   5. @הדוקטור with the quote: the line over the composer, the answer grows
//      on both phones as it is written, its [ש' 6] opens the slide, the
//      ״לא מהשקפים״ box; the op's body has ids and their words only.
//   6. One answer at a time per channel: a second call while one is written
//      is refused in words (״הדוקטור כבר עונה כאן…״), the text stays.
//   7. Reply to the doctor; delete one's own (asked once; live on the other
//      phone as ״ההודעה נמחקה״).
//   8. A quote opens its paragraph; Back says ״→ לצ׳אט״ and goes back.
//   9. ״כל הקבוצה״ with @הדוקטור and no quote: a general answer, marked.
//  10. Refusals in words: the day's limit, the doctor off, the chat off.
//  11. ״יחד״ again: read, no badges. No horizontal scroll at 320-1440 px.
//  12. The phone never calls the server's functions nor writes the table.
//  13. Section GC missing from the database (health): nothing shows.
// Without VITE_STUDY_GROUP_CHAT (set "wt"): no card, no chip, no
// ״לצטט בצ׳אט״, a channel link goes to ״יחד״, and nothing calls the chat.
// Screenshots at 390 px, light and dark, deviceScaleFactor 2; the a11y check
// (a11y.cjs snap) on every screenshot step. problems: [], a11y: [].
//
//   E2E_FLAGS=gc NODE_PATH=$(npm root -g) node e2e/study/group-chat.cjs <dist> <out dir>
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: E2E_FLAGS=gc node e2e/study/group-chat.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf();
const norm = (s) => String(s).replace(/[⁦-⁩‎‏]/g, "").replace(/\s+/g, " ").trim();
const PHONE = { width: 390, height: 844 };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const MECH = `[data-part="2"] [data-blk="2"]`;

(async () => {
  const mock = await createMock({ dist, flags: flags.set, members: ["שוהם", "נועה", "דניאל"] });
  mock.seedLecture();
  const { db } = mock;
  const L = mock.LECTURE_ID;
  const G = db.gc;
  const id = (name) => mock.people[name].user.id;
  const [shoham, noa, daniel] = ["שוהם", "נועה", "דניאל"].map(id);
  const TITLE = db.lectures[0].title;

  // Synthetic messages: three in ״כל הקבוצה״ (one calls שוהם), one with a quote in the lecture's channel.
  const first = G.add({ user_id: noa, body: "מישהו מתחיל היום לחזור על משתנים?", created_at: ago(50) });
  G.add({ user_id: daniel, body: "בפנים, אחרי שש.", reply_to: first.id, created_at: ago(45) });
  G.add({ user_id: noa, body: "@שוהם הטבלה של המשתנים אצלך?", mentions: [shoham], created_at: ago(20) });
  G.add({ lecture_id: L, user_id: daniel, body: "למה זה גורם לחמצת?", quote: { lecture: L, part: 1, anchor: 2, text: "מעכב את ה-carbonic anhydrase ב-proximal tubule, ולכן פחות HCO₃⁻ נספג" }, created_at: ago(30) });

  const browser = await chromium.launch();
  const steps = { flags: flags.set };
  const ok = [];
  const a11y = [];
  const contexts = [];
  const open = async (who, p) => {
    const { page, ctx } = await mock.open(browser, who, { viewport: PHONE, deviceScaleFactor: 2 });
    contexts.push(ctx);
    await page.goto(mock.base + p);
    await page.locator("main").first().waitFor({ timeout: 15000 });
    return page;
  };
  const expect = (cond, what, detail) => {
    if (!cond) throw new Error(`${what}${detail !== undefined ? `: ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
    ok.push(what);
  };
  const shot = async (page, name, o = {}) => {
    await page.mouse.move(0, 0);
    a11y.push(...(await snap(page, out, name, o)));
  };
  const until = async (cond, what, ms = 20000) => {
    const t = Date.now();
    while (!(await cond())) {
      if (Date.now() - t > ms) throw new Error(`waited for ${what}`);
      await new Promise((r) => setTimeout(r, 120));
    }
  };
  const noSideScroll = async (page, name) => {
    const size = page.viewportSize();
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of [320, 390, 820, 1440]) {
        await page.setViewportSize({ width, height: width >= 820 ? 1000 : 700 });
        await page.waitForTimeout(150);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 1) throw new Error(`${name}: ${over} px of horizontal scroll at ${width} px (${scheme})`);
      }
    }
    await page.emulateMedia({ colorScheme: "light" });
    await page.setViewportSize(size);
    await page.waitForTimeout(150);
    ok.push(`${name}: no horizontal scroll at 320, 390, 820 and 1440 px, light and dark`);
  };
  const msgs = (page) => page.locator("ol.gc-msgs > li.gc-msg");
  const field = (page) => page.getByLabel("הודעה לקבוצה", { exact: true });
  const sendBtn = (page) => page.getByRole("button", { name: "לשלוח", exact: true });
  const doctorDone = (page) => until(async () => G.flights.size === 0 && (await page.locator(".gc-msg.dr .gc-typing").count()) === 0, "the doctor's answer to end");
  const chatCalls = () => mock.calls.filter((c) => /study_chat_|op":"group_chat/.test(c));

  try {
    if (!flags.groupChat) {
      /* ── Without VITE_STUDY_GROUP_CHAT: nothing of it ── */
      const p = await open("שוהם", "/?v=group");
      await p.waitForTimeout(800);
      expect((await p.locator(".gc-card").count()) === 0 && (await p.getByText("הצ׳אט של הקבוצה").count()) === 0, "off: no card on ״יחד״");
      await p.goto(`${mock.base}/?l=${L}`);
      await p.locator(".summary").first().waitFor({ timeout: 20000 });
      await p.waitForTimeout(600);
      expect((await p.locator(".gc-chip").count()) === 0, "off: no chip on the lecture");
      await p.locator(MECH).first().click({ position: { x: 12, y: 12 } });
      await p.locator(".blk-actions").getByRole("button", { name: "לכתוב לקבוצה", exact: true }).click();
      await p.locator(".k-sheet").waitFor({ timeout: 10000 });
      await p.waitForTimeout(400);
      expect((await p.getByText("לצטט בצ׳אט").count()) === 0, "off: no ״לצטט בצ׳אט״ in a paragraph's sheet");
      // allowed() shows the nearest route that is on while rendering (the link may keep its words).
      await p.goto(`${mock.base}/?v=group&c=g`);
      await p.locator(".ph-head h1.t").first().waitFor({ timeout: 15000 });
      await p.waitForTimeout(600);
      expect((await p.locator(".gc-screen").count()) === 0 && norm(await p.locator(".ph-head h1.t").first().innerText()) === "יחד", "off: a channel's link shows ״יחד״");
      expect(chatCalls().length === 0 && G.calls.length === 0 && G.rpcs.length === 0, "off: nothing calls the chat", chatCalls());
    } else {
      /* ── 1. ״יחד״: the card ── */
      const s = await open("שוהם", "/?v=group");
      const card = s.locator(".gc-card");
      await card.waitFor({ timeout: 15000 });
      const all = card.locator(".gc-row").first();
      await until(async () => (await all.locator(".gc-badge").count()) === 1, "the group's badge");
      expect(norm(await all.locator(".gc-badge").innerText()) === "3" && (await all.locator(".gc-at-badge").count()) === 1, "1 ״כל הקבוצה״: 3 unread and the ״@״ of a call");
      const lecRow = card.locator(".gc-row").nth(1);
      await until(async () => norm(await lecRow.innerText()).includes(TITLE), "the lecture's name on its row");
      expect(norm(await lecRow.locator(".gc-badge").innerText()) === "1", "1 the lecture's channel under it, 1 unread");
      await shot(s, "gc-01-together");

      /* ── 2. ״כל הקבוצה״ ── */
      await all.click();
      await s.waitForURL(/c=g/, { timeout: 10000 });
      await until(async () => (await msgs(s).count()) === 3, "three messages");
      expect(norm(await s.locator(".ph-head h1.t").first().innerText()).includes("כל הקבוצה"), "2 the channel's name");
      expect((await s.locator(".gc-msg .gc-ref").count()) === 1 && norm(await s.locator(".gc-msg .gc-ref").innerText()).includes("נועה"), "2 a reply shows what it answers");
      expect((await s.locator(".gc-msg.called .gc-tag").count()) === 1, "2 a call of שוהם is marked ״קראו לך״");
      await until(async () => G.reads.some((r) => r.user_id === shoham && r.channel === "g"), "the channel read");
      expect(true, "2 the channel is read on opening");

      /* ── 3. "@" and a member called, live ── */
      const n = await open("נועה", "/?v=group&c=g");
      await until(async () => (await msgs(n).count()) === 3, "נועה's three messages");
      await s.getByRole("button", { name: "לקרוא למישהו" }).click();
      const callers = s.getByRole("listbox", { name: "לקרוא ל…" });
      await callers.waitFor({ timeout: 5000 });
      const names = (await callers.getByRole("option").allInnerTexts()).map(norm);
      expect(names[0].startsWith("הדוקטור") && names.slice(1).join("|") === "דניאל|נועה", "3 ״@״: הדוקטור first, then the members (not oneself)", names);
      await shot(s, "gc-02-callers");
      await callers.getByRole("option").filter({ hasText: "נועה" }).getByRole("button").click();
      await field(s).pressSequentially("היא בסיכום, בחלק השני.");
      expect(norm(await field(s).inputValue()) === "@נועה היא בסיכום, בחלק השני.", "3 the name in the text", await field(s).inputValue());
      await sendBtn(s).click();
      await until(async () => (await msgs(s).count()) === 4, "the message sent");
      const sent = G.rpcs.filter((r) => r.fn === "study_chat_send").at(-1);
      expect(sent && JSON.stringify(sent.body.p_mentions) === JSON.stringify([noa]) && sent.body.p_lecture === null, "3 the call goes with its id", sent?.body);
      await until(async () => (await msgs(n).count()) === 4, "the message live on נועה's phone");
      expect((await msgs(n).last().locator(".gc-tag").innerText()) === "קראו לך", "3 live on the other phone, marked ״קראו לך״");
      const notice = db.notifyMock?.notices.find((x) => x.user_id === noa && x.kind === "chat_mention");
      expect(notice && notice.route.c === "g" && notice.obj === "chat:g", "3 a chat_mention notice to נועה", notice);
      await until(async () => Boolean(notice.seen_at), "the notice seen", 5000);
      expect(true, "3 the notice is seen once that channel is read");
      await shot(n, "gc-03-called");

      /* ── 4. The lecture: the chip, and ״לצטט בצ׳אט״ ── */
      await s.goto(`${mock.base}/?l=${L}`);
      await s.locator(".summary").first().waitFor({ timeout: 20000 });
      const chip = s.locator(".gc-chip");
      await until(async () => norm(await chip.innerText().catch(() => "")) === "צ׳אט · 1", "the chip's count");
      expect(true, "4 the lecture's chip: צ׳אט · 1");
      await s.locator(MECH).first().click({ position: { x: 12, y: 12 } });
      await s.locator(".blk-actions").getByRole("button", { name: "לכתוב לקבוצה", exact: true }).click();
      const quoteTo = s.locator(".k-sheet .gc-quote-to");
      await quoteTo.waitFor({ timeout: 10000 });
      await shot(s, "gc-04-paragraph-sheet");
      await quoteTo.click();
      await s.waitForURL((u) => u.search.includes(`c=${L}`) && !u.search.includes("at="), { timeout: 10000 });
      const pending = s.locator(".gc-pending");
      await pending.waitFor({ timeout: 10000 });
      await until(async () => norm(await pending.innerText()).includes(`ציטוט מ״${TITLE}״`), "the lecture's name over the quote", 5000);
      expect(true, "4 the paragraph in the composer, from the lecture");
      await until(async () => (await msgs(s).count()) === 1, "the lecture's channel");

      /* ── 5. @הדוקטור with the quote ── */
      const n2 = await open("נועה", `/?v=group&c=${L}`);
      await until(async () => (await msgs(n2).count()) === 1, "נועה in the lecture's channel");
      await s.getByRole("button", { name: "לקרוא למישהו" }).click();
      await s.getByRole("listbox", { name: "לקרוא ל…" }).getByRole("option").first().getByRole("button").click();
      await field(s).pressSequentially("למה זה חשוב למבחן?");
      expect(norm(await s.locator(".gc-hint").innerText()) === "הדוקטור יענה לכל הקבוצה, מתוך הפסקה שצוטטה.", "5 the line over the composer");
      expect((await field(s).getAttribute("placeholder")) === "שאלה לדוקטור", "5 the placeholder once it calls the doctor");
      await shot(s, "gc-05-ask");
      G.pace = 450;
      await sendBtn(s).click();
      await s.locator(".gc-msg.dr .gc-typing").waitFor({ timeout: 10000 });
      await n2.locator(".gc-msg.dr .gc-typing").waitFor({ timeout: 10000 });
      await until(async () => norm(await n2.locator(".gc-msg.dr").innerText()).includes("NKCC2"), "the answer growing on נועה's phone");
      expect(true, "5 the answer grows on both phones as it is written");
      await shot(n2, "gc-06-writing");
      G.pace = 60;
      await doctorDone(s);
      await doctorDone(n2);
      const call = G.calls.at(-1);
      expect(
        call.status === 200 && JSON.stringify(Object.keys(call.body).sort()) === JSON.stringify(["group", "lecture", "mentions", "op", "quote", "reply", "text"]) && call.body.lecture === L && call.body.quote?.lecture === L,
        "5 the op's body: ids and their words only",
        call.body,
      );
      const answer = s.locator(".gc-msg.dr").last();
      const answerText = norm(await answer.innerText());
      expect(answerText.includes("לא מהשקפים") && (await answer.locator(".src-link").count()) >= 2, "5 the answer: its tags open slides, the ״לא מהשקפים״ box", answerText);
      expect((await s.locator(".gc-msg.me").last().locator(".gc-quote").count()) === 1, "5 the question keeps its quote");
      await shot(s, "gc-07-answer");
      await answer.locator('.src-link[aria-label="שקף 6"]').click();
      await s.getByRole("dialog", { name: "שקף 6" }).waitFor({ timeout: 10000 });
      expect(true, "5 [ש' 6] opens the slide over the channel");
      await s.keyboard.press("Escape");
      await s.getByRole("dialog", { name: "שקף 6" }).waitFor({ state: "detached", timeout: 5000 });

      /* ── 6. One answer at a time ── */
      G.hold = true;
      await field(s).fill("@הדוקטור ומה עם Thiazides?");
      await sendBtn(s).click();
      await until(async () => G.flights.size === 1, "a flight");
      await field(n2).fill("@הדוקטור ואיפה פועל Mannitol?");
      await sendBtn(n2).click();
      const busy = n2.locator(".gc-note-bad");
      await busy.waitFor({ timeout: 10000 });
      expect(norm(await busy.innerText()) === "הדוקטור כבר עונה כאן. אפשר לקרוא שוב בעוד רגע." && (await field(n2).inputValue()).includes("Mannitol"), "6 a second call while one is written: refused in words, the text stays");
      expect(G.calls.at(-1).status === 409 && G.calls.at(-1).error === "busy", "6 409 busy");
      await shot(n2, "gc-08-busy");
      G.hold = false;
      await doctorDone(s);
      await field(n2).fill("");

      /* ── 7. Reply to the doctor; delete one's own ── */
      await n2.locator(".gc-msg.dr").last().getByRole("button", { name: "פעולות על ההודעה" }).click();
      const sheet = n2.getByRole("dialog", { name: "פעולות על ההודעה" });
      await sheet.waitFor({ timeout: 5000 });
      expect((await sheet.getByRole("button", { name: "למחוק" }).count()) === 0, "7 no ״למחוק״ on another's message");
      await sheet.getByRole("button", { name: "להשיב", exact: true }).click();
      expect(norm(await n2.locator(".gc-pending").innerText()).startsWith("תשובה לדוקטור"), "7 ״תשובה לדוקטור״ over the composer");
      await field(n2).fill("תודה, עכשיו ברור.");
      await sendBtn(n2).click();
      await until(async () => (await n2.locator(".gc-msg.me .gc-ref").count()) === 1, "the reply");
      const replied = G.rpcs.filter((r) => r.fn === "study_chat_send").at(-1);
      expect(replied.body.p_reply === G.messages.filter((m) => m.role === "doctor").at(-1).id, "7 the reply goes with the answer's id");
      const mine = s.locator(".gc-msg.me").last();
      await mine.getByRole("button", { name: "פעולות על ההודעה" }).click();
      const sSheet = s.getByRole("dialog", { name: "פעולות על ההודעה" });
      await sSheet.getByRole("button", { name: "למחוק", exact: true }).click();
      await sSheet.getByText("למחוק את ההודעה? כולם יראו שהיא נמחקה.").waitFor({ timeout: 5000 });
      await shot(s, "gc-09-delete");
      await sSheet.getByRole("button", { name: "למחוק את ההודעה", exact: true }).click();
      await until(async () => (await s.locator(".gc-msg.gone").count()) === 1, "the message gone");
      await until(async () => (await n2.locator(".gc-msg.gone").count()) === 1, "gone on נועה's phone");
      expect(norm(await n2.locator(".gc-msg.gone").innerText()).includes("ההודעה נמחקה"), "7 deleted: its place stays, live on the other phone");

      /* ── 8. A quote opens its paragraph; Back ── */
      await s.locator(".gc-msg .gc-quote").first().click();
      await s.waitForURL((u) => u.search.includes(`l=${L}`), { timeout: 10000 });
      await s.locator(".summary").first().waitFor({ timeout: 20000 });
      const back = s.locator("button.back").first();
      expect(norm(await back.innerText()) === "→ לצ׳אט", "8 a quote opens its paragraph, Back says ״→ לצ׳אט״", norm(await back.innerText()));
      await back.click();
      await s.waitForURL((u) => u.search.includes(`c=${L}`), { timeout: 10000 });
      await msgs(s).first().waitFor({ timeout: 10000 });
      expect(true, "8 Back goes to the channel");

      /* ── 9. ״כל הקבוצה״, @הדוקטור without a quote ── */
      await s.goto(`${mock.base}/?v=group&c=g`);
      await msgs(s).first().waitFor({ timeout: 15000 });
      await field(s).fill("@הדוקטור מה ההבדל בין המשתנים?");
      expect(norm(await s.locator(".gc-hint").innerText()) === "הדוקטור יענה לכל הקבוצה. בלי הרצאה, התשובה לא מהשקפים.", "9 the line: no lecture, not from the slides");
      await sendBtn(s).click();
      await s.locator(".gc-msg.dr").first().waitFor({ timeout: 10000 });
      await doctorDone(s);
      expect(G.calls.at(-1).body.lecture === null && G.calls.at(-1).body.quote === null && norm(await s.locator(".gc-msg.dr").last().innerText()).includes("לא מהשקפים"), "9 a general answer, marked ״לא מהשקפים״");
      await shot(s, "gc-10-general");

      /* ── 10. Refusals ── */
      const refusal = async (set, text, words, what) => {
        set();
        await field(s).fill(text);
        await sendBtn(s).click();
        const note = s.locator(".gc-note-bad");
        await until(async () => norm(await note.innerText().catch(() => "")) === words, what);
        expect((await field(s).inputValue()) === text, `10 ${what}: ״${words}״, the text stays`);
        await field(s).fill("");
      };
      await refusal(() => (G.refuse = [429, "daily_limit"]), "@הדוקטור עוד שאלה", "הדוקטור חוזר מחר.", "the day's limit");
      await refusal(() => (G.doctorOn = false), "@הדוקטור עוד שאלה", "הדוקטור לא זמין כרגע.", "the doctor off");
      G.doctorOn = true;
      await refusal(() => (G.on = false), "הודעה רגילה", "הצ׳אט כבוי כרגע.", "the chat off");
      G.on = true;
      await noSideScroll(s, "the channel");

      /* ── 11. ״יחד״ again: read ── */
      await s.goto(`${mock.base}/?v=group`);
      await s.locator(".gc-card").waitFor({ timeout: 15000 });
      await s.waitForTimeout(900);
      expect((await s.locator(".gc-card .gc-badge").count()) === 0 && (await s.locator(".gc-card .gc-at-badge").count()) === 0, "11 read: no badges on ״יחד״");
      await noSideScroll(s, "״יחד״ with the card");

      /* ── 12. Privacy ── */
      expect(G.problems.length === 0, "12 the phone never called the server's functions", G.problems);
      expect(!mock.calls.some((c) => / (POST|PATCH|DELETE) \/rest\/v1\/study_chat_/.test(c)), "12 the phone never wrote the chat's tables");
      expect(G.calls.every((c) => Object.keys(c.body).every((k) => ["op", "group", "lecture", "text", "quote", "reply", "mentions"].includes(k))), "12 every op body: ids and their words only");
      steps.calls = G.calls.map((c) => `${c.status}${c.error ? ` ${c.error}` : ""}`);

      /* ── 13. Section GC missing: nothing ── */
      const gc = db.schema.GC;
      delete db.schema.GC;
      const x = await open("דניאל", "/?v=group");
      await x.waitForTimeout(900);
      expect((await x.locator(".gc-card").count()) === 0, "13 no section GC: no card");
      await x.goto(`${mock.base}/?l=${L}`);
      await x.locator(".summary").first().waitFor({ timeout: 20000 });
      await x.waitForTimeout(600);
      expect((await x.locator(".gc-chip").count()) === 0, "13 no section GC: no chip");
      await x.goto(`${mock.base}/?v=group&c=g`);
      await x.waitForURL((u) => !u.search.includes("c="), { timeout: 15000 });
      expect(true, "13 no section GC: a channel's link goes to ״יחד״");
      db.schema.GC = gc;
    }

    steps.problems = mock.problems;
    steps.a11y = a11y;
    steps.ok = ok;
    fs.writeFileSync(path.join(out, "steps.json"), JSON.stringify(steps, null, 2));
    console.log(JSON.stringify({ flags: flags.set, ok: ok.length, problems: mock.problems, a11y }, null, 2));
    if (mock.problems.length || a11y.length) process.exitCode = 1;
  } catch (e) {
    console.error(e);
    for (const c of contexts) {
      const [pg] = c.pages();
      if (pg) await pg.screenshot({ path: path.join(out, `failure-${contexts.indexOf(c)}.png`), fullPage: true }).catch(() => undefined);
    }
    steps.error = String(e?.stack ?? e);
    steps.problems = mock.problems;
    steps.ok = ok;
    steps.a11y = a11y;
    steps.lastCalls = G.calls.slice(-3).map((c) => ({ status: c.status, error: c.error, body: c.body }));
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
