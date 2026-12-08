// Practice sets, slice B (docs/study/sets.md; WP11-WP13, the design's §14
// steps 5-8 and the set sessions), against the mock (mocks/practice.cjs for
// the requests, batches, drafts and answers; mocks/sets.cjs for section L 1),
// with two members, שוהם and נועה:
//  - שוהם: "ליצור" makes a set (create with `set`) and opens its page,
//    ?v=sets&k=…, as "סט בהכנה"; "להתחיל לפתור" keeps the checked questions
//    and solves the set (s=k.…) in its order, each answer through
//    study_qset_answer with the attempt; the round's end: "רק אצלי", the
//    group's numbers ("פותרים: 1", the floor's line, no average), the opt-in
//    to show the name (asked once), "לחזור על הטעויות" as the free primary,
//    "שאלות חדשות על הטעויות" and "לשלוח קישור";
//  - the ready set for שוהם after her round: a square per question in the
//    set's order, ✓ or ✕ by her latest answer, "n שאלות עם טעות" with
//    "לתרגל אותן שוב", the chips הכול and טעויות (one filters the list); a
//    question's sheet: her answer against the key with the explanations,
//    "הבאה", "⚑ לדווח על בעיה" (a flag to the group) and "💬 לשאול על השאלה
//    הזו" (the ask screen, the question asked once); the mistakes again as
//    a round of their own (s=km.<set>): only the wrong ones, in the set's
//    order, with no attempt, and the map after it;
//  - נועה: the shelf "סטים של הקבוצה" with the set under "חדשים" ("חדש",
//    "מאת שוהם"), its page ("פותרים: 1 · שלי: עוד לא"), "חדש" cleared once
//    opened, "להסתיר אצלי" folding it under "הוסתרו (1)" and "להחזיר", no
//    delete for a member who neither made it nor made the group;
//  - group numbers (OD5): with 3 more finishers the average and the bands
//    appear for נועה, never a best score; names only of who chose; the two
//    most of them got wrong are "קשות לקבוצה" on her map, chip and sheet;
//  - a set's link opened signed out: the line above Join;
//  - D6/OD20: נועה's "ליצור" while שוהם's set is open answers with the open
//    set, "לפתוח את הסט" opens it with "מאת שוהם", "ליצור סט נוסף בכל זאת"
//    makes a second one;
//  - the author's menu: rename and delete (the set leaves the shelf);
//  - no price anywhere: the button reads "ליצור 10 שאלות", and no screen or
//    sheet here shows an amount (only ״שלי״ does);
//  - WP16, the switch qsets_auto_keep on (P.autoKeep): the server keeps a
//    set's checked questions while the set is still being written ("kept"
//    lines, auto_kept_at; a rewrite too, never a draft the solver could not
//    run on); נועה's shelf offers "לפתור" on the set still "בהכנה";
//    "להתחיל לפתור (k)" keeps only what is left and the set has k
//    questions; the note under it says "נכנסות לבנק" while one is left to
//    keep, and "כבר בבנק" once every checked one is kept; when writing ends
//    the author's phone has nothing to keep, with no error and every
//    question once.
// Synthetic Hebrew content only; screenshots stay out of the repo.
//
//   <every s2 flag> VITE_STUDY_INSTALL=1 VITE_STUDY_NOTIFY=1 VITE_STUDY_MAKE=1 VITE_STUDY_SETS=1 \
//   VITE_SUPABASE_URL=https://mock.supabase.test VITE_SUPABASE_ANON_KEY=mock-anon-key \
//     npx vite build --outDir <dist>
//   NODE_PATH=$(npm root -g) node e2e/study/sets-b.cjs <dist> <out dir> [ps]

const fs = require("fs");
const { chromium } = require("playwright");
const { createMock } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const plugin = require("./mocks/practice.cjs");
const setsPlugin = require("./mocks/sets.cjs");
const todayPlugin = require("./mocks/today.cjs");

const [dist, out, flagSet = process.env.E2E_FLAGS || "ps"] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: node e2e/study/sets-b.cjs <dist> <out dir> [ps]");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const norm = (s) => String(s).replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const FOOT_GO = ".make-screen > .ph-foot .mk-go";
const START = ".ph-foot .mk-start-btn";

(async () => {
  const mock = await createMock({ dist, plugins: [plugin, setsPlugin, todayPlugin], flags: flagSet });
  const { db, LECTURE_ID: L } = mock;
  const P = db.practice;
  const Q = db.qsetsMock;
  P.notify = mock.notify;
  Q.notify = mock.notify;
  mock.seedLecture();
  P.p2pace = 200;

  const browser = await chromium.launch();
  const steps = {};
  const a11y = [];
  const check = (name, ok, detail) => {
    steps[name] = ok === true ? "ok" : `FAIL ${detail ?? ""}`;
  };
  const search = (page) => new URL(page.url()).search;
  const until = async (fn, ms = 20000, what = "condition") => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await fn()) return true;
      await new Promise((ok) => setTimeout(ok, 100));
    }
    throw new Error(`timed out waiting for ${what}`);
  };
  const shot = async (page, name, o = {}) => a11y.push(...(await snap(page, out, name, o)));
  const text = async (page, sel) => norm(await page.locator(sel).first().innerText({ timeout: 15000 }));
  const calls = (fn) => Q.calls.filter((c) => c.fn === fn);
  const tiles = (page) => page.locator(".qs-map .qs-tile").evaluateAll((els) => els.map((e) => e.getAttribute("data-s")));
  /** The open question sheet as read: its title, the box, the group's line, her answer against the key, the actions. */
  const readSheet = (page) =>
    page.locator(".qs-sheet").evaluate((el) => {
      const t = (x) => (x?.innerText ?? "").replace(/[\u200e\u200f\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
      return {
        title: t(el.querySelector(".qs-sh-title")),
        box: t(el.querySelector(".qs-box .t")),
        boxText: t(el.querySelector(".qs-box")),
        band: t(el.querySelector(".qs-band-line")),
        q: Boolean(el.querySelector(".qs-sh-q")),
        verdict: t(el.querySelector(".pq-verdict h2")),
        key: t(el.querySelector(".pq-autopsy .a-opt.correct .x")),
        keyText: t(el.querySelector(".pq-autopsy .a-opt.correct .pq-text")),
        picked: el.querySelectorAll(".pq-autopsy .a-opt.picked").length,
        acts: [...el.querySelectorAll(".qs-sh-foot button")].map((b) => `${t(b)}${b.disabled ? " (off)" : ""}`),
      };
    });
  /** Opens the sheet of square n (from 1); an answered question waits for its key and explanations. */
  const sheetOf = async (page, n, answered = false) => {
    await page.locator(".qs-map .qs-tile").nth(n - 1).click();
    await page.locator(".qs-sheet").waitFor({ timeout: 5000 });
    if (answered) await page.locator(".qs-sheet .pq-autopsy").waitFor({ timeout: 10000 });
    await page.waitForTimeout(200);
    return readSheet(page);
  };
  const closeSheet = async (page) => {
    await page.keyboard.press("Escape");
    await until(async () => (await page.locator(".qs-sheet").count()) === 0, 5000, "the sheet closed");
  };
  /** A one-answer question answered right ("נראה לי"): its id (null when the key was not found among the options).
   *  Each showing has its own option order: the key is found by its words. */
  const answerRight = async (page) => {
    const qid = ((await page.locator(".pq-lead").first().getAttribute("id")) ?? "").replace(/^lead-/, "");
    const q = P.questions.find((x) => x.id === qid);
    const want = norm(String(q?.options[P.keys.get(qid)?.answer ?? -1] ?? "").replace(/\*\*/g, ""));
    const shown = (await page.locator(".pq-options button.a-opt .pq-text").allInnerTexts()).map(norm);
    const at = want ? shown.findIndex((t) => t === want) : -1;
    await page.locator(".pq-options button.a-opt").nth(Math.max(0, at)).click();
    await page.locator(".pq-bets").getByRole("radio", { name: "נראה לי", exact: true }).click();
    await page.locator(".practice-session > .ph-foot .a-btn.primary").click();
    await page.locator(".pq-next").waitFor({ timeout: 15000 });
    return at >= 0 ? qid : null;
  };
  const mistakesHead = (n) => (n === 1 ? "שאלה אחת עם טעות" : `${n} שאלות עם טעות`);
  /** Amounts are only in ״שלי״: every screen and sheet here is read for one ($ or ₪ beside a number). */
  const priced = [];
  const noPrice = async (page, where) => {
    const t = norm(await page.evaluate(() => document.body.innerText));
    const m = /[$₪]\s?\d|\d\s?[$₪]/.exec(t);
    if (m) priced.push(`${where}: …${t.slice(Math.max(0, m.index - 40), m.index + 20)}…`);
  };
  // WP16's counts, printed with the steps.
  const wp16 = {};

  try {
    const { page: shoham } = await mock.open(browser, "שוהם", { path: `/?v=practice&l=${L}&x=new` });
    const shohamId = db.members.find((m) => m.name === "שוהם").user_id;

    /* ── WP12: "ליצור" makes a set and opens its page as "סט בהכנה" ── */
    await until(async () => norm(await shoham.locator(FOOT_GO).innerText()) === "ליצור 10 שאלות" && (await shoham.locator(FOOT_GO).isEnabled()), 15000, "the create button");
    const shared = await shoham.locator(".mk-preview", { hasText: "הסט ישותף עם הקבוצה" }).count();
    check("create: the preview says the set is shared with the group (OD3); the button 'ליצור 10 שאלות', with no price", shared === 1, String(shared));
    await noPrice(shoham, "the create screen");
    // Written at a pace a person sees (the first ready question before the last).
    P.p2pace = 1200;
    await shoham.locator(FOOT_GO).click();
    await until(async () => /v=sets&k=/.test(search(shoham)), 30000, "the set's page");
    const setId = new URL(shoham.url()).searchParams.get("k");
    const made = P.p2calls.filter((c) => c.action === "create").pop();
    check("create: with VITE_STUDY_SETS 'create' carries the set ({want}) and opens ?v=sets&k=", made?.body?.set?.want === 10 && Q.sets.length === 1 && Q.sets[0].id === setId, JSON.stringify(made?.body));
    await shoham.locator(".mk-ring").waitFor({ timeout: 15000 });
    const genHead = await text(shoham, ".ph-head h1");
    // The button as soon as one question is ready (read at once: the author's keep may follow quickly).
    let startWords = "";
    await until(async () => {
      startWords = (await shoham.locator(START).count()) ? norm(await shoham.locator(START).first().innerText({ timeout: 1000 }).catch(() => "")) : "";
      return Boolean(startWords);
    }, 60000, "the first question ready");
    if (await shoham.locator(START).count()) await shot(shoham, "setsb-01-generating", { primary: START });
    await noPrice(shoham, "the set being made");
    check("set page while made: 'סט בהכנה' with the ring and 'להתחיל לפתור (k)' from the first ready question", genHead.startsWith("סט בהכנה") && /להתחיל לפתור \(\d+\)/.test(startWords), `${genHead} · ${startWords}`);

    P.p2pace = 250;
    /* ── review UX-1: when writing ends, the author's device keeps the checked questions itself (auto-keep ships off, OD15) ── */
    await until(async () => (await shoham.locator(".qs-page .qs-go").count()) > 0, 90000, "the set page after the author's own keep");
    const keptAuto = Q.items.filter((i) => i.set_id === setId).length;
    const pageHead = norm(await shoham.locator(".qs-head h1").innerText());
    check(
      "writing ended on the author's device: the checked questions joined the set with no tap, and the set page took over with 'לפתור' (one h1: the set's title)",
      keptAuto >= 5 && (await shoham.locator("h1").count()) === 1 && /שאלות$/.test(pageHead) && norm(await shoham.locator(".qs-go").innerText()) === "לפתור",
      JSON.stringify({ keptAuto, pageHead }),
    );
    await shot(shoham, "setsb-01b-ready-author", { primary: ".qs-go" });

    /* ── WP13: "לפתור" solves the set (s=k.) with an attempt ── */
    await shoham.locator(".qs-go").click();
    await until(async () => search(shoham).includes(`s=k.${setId}`), 15000, "the set's session");
    await shoham.locator(".pq-lead").first().waitFor({ timeout: 15000 });
    const items = Q.items.filter((i) => i.set_id === setId).length;
    const att = calls("study_qset_attempt_start").length;
    check("session: the kept questions joined the set (L's trigger) and an attempt began", items >= 5 && att === 1, JSON.stringify({ items, att }));
    // The first question answered right with a bet; the rest "לא יודעים" (the ready set's map shows both).
    let answered = 0;
    let rightQ = null;
    if (await shoham.locator(".pq-options button.a-opt").count()) {
      rightQ = await answerRight(shoham);
      await shoham.locator(".pq-next").click();
      answered += 1;
    }
    for (let i = 0; i < 40 && !(await shoham.locator(".pq-end").count()); i++) {
      const dk = shoham.locator(".pq-dont-know");
      if (await dk.count()) {
        await dk.first().click();
        await shoham.locator(".pq-next").waitFor({ timeout: 15000 });
        answered += 1;
      }
      await shoham.locator(".pq-next").click();
      await until(async () => (await shoham.locator(".pq-end").count()) > 0 || (await shoham.locator(".pq-dont-know").count()) > 0, 10000, "the next question");
    }
    await shoham.locator(".pq-end").waitFor({ timeout: 15000 });
    const stamped = P.answers.filter((a) => a.user_id === shohamId && a.set_attempt).length;
    const viaWrapper = mock.calls.filter((c) => /study_qset_answer/.test(c)).length;
    check("session: every answer of the round went through study_qset_answer with the attempt", stamped === answered && answered === items && viaWrapper >= answered, JSON.stringify({ stamped, answered, items, viaWrapper }));
    await until(async () => (await shoham.locator(".qs-stats").count()) > 0, 15000, "the group's numbers at the end");
    const end = {
      only: await shoham.locator(".pq-score .a-chip").innerText(),
      stats: norm(await shoham.locator(".qs-stats").innerText()),
      optin: await shoham.locator(".qs-optin").count(),
      primary: norm(await shoham.locator(".practice-session > .ph-foot .a-btn.primary").innerText()),
      links: norm(await shoham.locator(".pq-set-links").innerText()),
      finished: calls("study_qset_attempt_finish").length,
    };
    check(
      "round end (§5.10): 'רק לך', 'פותרים: 1' with the floor's line and no average, the opt-in once, 'לחזור על הטעויות' as primary, new questions on the mistakes and the link",
      end.only === "רק לך" && /פותרים: 1/.test(end.stats) && /יופיעו כשלפחות 3 אחרים בקבוצה יפתרו את הסט/.test(end.stats) && !/ממוצע הקבוצה/.test(end.stats) && end.optin === 1 && end.primary === "לחזור על הטעויות" && /שאלות חדשות על הטעויות/.test(end.links) && /לשלוח קישור/.test(end.links) && end.finished === 1,
      JSON.stringify(end),
    );
    await shot(shoham, "setsb-02-round-end");
    await noPrice(shoham, "the round's end");
    await shoham.locator(".qs-optin").getByRole("button", { name: "להציג" }).click();
    await until(async () => /מי פתרו: שוהם/.test(norm(await shoham.locator(".qs-stats").innerText())), 10000, "the name shown");
    check("OD7: the opt-in shows the name among who solved, without a score", Q.prefs.get(shohamId)?.show_name === true, "");

    /* ── the ready set, its solver: a square per question by her latest answer, its sheet, a flag, a question asked, the mistakes again ── */
    const order = Q.items.filter((i) => i.set_id === setId).sort((x, y) => x.pos - y.pos).map((i) => i.question_id);
    const latestOf = (uid, qid) => P.answers.filter((a) => a.user_id === uid && a.question_id === qid).reduce((m, a) => (!m || a.answered_at >= m.answered_at ? a : m), null);
    const resultsOf = (uid) => order.map((qid) => { const a = latestOf(uid, qid); return !a ? "none" : a.correct ? "right" : "wrong"; });
    const formOf = (qid) => P.questions.find((q) => q.id === qid)?.form ?? "one";
    await shoham.goto(`${mock.base}/?v=sets&k=${setId}`);
    await until(async () => (await shoham.locator(".qs-map .qs-tile").count()) === order.length, 15000, "the ready set's map");
    const want1 = resultsOf(shohamId);
    const wrongN = want1.filter((x) => x === "wrong").length;
    const ready1 = {
      tiles: await tiles(shoham),
      head: norm(await shoham.locator(".qs-again-t b").innerText()),
      note: norm(await shoham.locator(".qs-again-t p").innerText()),
      btn: norm(await shoham.locator(".qs-again-btn").innerText()),
      chips: (await shoham.locator(".qs-chip").allInnerTexts()).map(norm),
      rows: await shoham.locator(".qs-rows .qs-row").count(),
      hard: await shoham.locator(".qs-map .qs-tile .hard").count(),
      label: await shoham.locator(".qs-map .qs-tile").first().getAttribute("aria-label"),
    };
    check(
      "the ready set (its solver): a square per question in the set's order, ✓ or ✕ by her latest answer; 'n שאלות עם טעות' with 'לתרגל אותן שוב'; the chips הכול and טעויות (no 'קשות לקבוצה' before 3 others solved)",
      rightQ === order[0] && JSON.stringify(ready1.tiles) === JSON.stringify(want1) && want1[0] === "right" && wrongN === order.length - 1 &&
        ready1.head === mistakesHead(wrongN) && ready1.note === "סבב קצר רק שלהן, עם ההסברים" && ready1.btn === "לתרגל אותן שוב" &&
        ready1.chips.join("|") === `הכול ${order.length}|טעויות ${wrongN}` && ready1.rows === order.length && ready1.hard === 0 && ready1.label === "שאלה 1: נכון",
      JSON.stringify({ ...ready1, want1, rightQ: rightQ === order[0] }),
    );
    await shot(shoham, "setsb-02b-ready-map");
    await noPrice(shoham, "the ready set");
    await shoham.locator('.qs-chip[data-f="wrong"]').click();
    const onlyWrong = await shoham.locator(".qs-rows .qs-num").evaluateAll((els) => els.map((e) => e.getAttribute("data-s")));
    await shoham.locator('.qs-chip[data-f="wrong"]').click();
    const allAgain = await shoham.locator(".qs-rows .qs-row").count();
    check("'טעויות' filters the list to the wrong ones; tapped again, all", onlyWrong.length === wrongN && onlyWrong.every((x) => x === "wrong") && allAgain === order.length, JSON.stringify({ onlyWrong, allAgain }));
    // Her right answer: the key marked as her choice; "הבאה" moves on.
    const sRight = await sheetOf(shoham, 1, true);
    await shoham.locator(".qs-sheet").getByRole("button", { name: "הבאה" }).click();
    await until(async () => (await readSheet(shoham)).title === `שאלה 2 מתוך ${order.length}`, 5000, "the next question's sheet");
    await closeSheet(shoham);
    // A wrong one-answer question: the key with its explanation, against "✗ טעות".
    const wrongAt = order.findIndex((qid, i) => want1[i] === "wrong" && formOf(qid) === "one");
    const wrongQ = order[wrongAt];
    const wq = P.questions.find((q) => q.id === wrongQ);
    const wk = P.keys.get(wrongQ);
    const sWrong = await sheetOf(shoham, wrongAt + 1, true);
    const plain = (t) => norm(String(t).replace(/\*\*/g, ""));
    // The key's explanation as it begins (before a slide's tag, which shows as "שקף N").
    const why0 = plain(wk.explanations[wk.answer] ?? "").split("[")[0].trim().slice(0, 20);
    check(
      "a question's sheet on the ready set: 'שאלה n מתוך N', her answer against the key ('✓ נכון', the key 'הבחירה שלך'; '✗ טעות', the key with its explanation), '💬 לשאול על השאלה הזו' and '⚑ לדווח על בעיה'",
      sRight.title === `שאלה 1 מתוך ${order.length}` && sRight.verdict === "✓ נכון" && sRight.key.startsWith("✓ התשובה הנכונה · הבחירה שלך.") && sRight.picked === 1 &&
        sWrong.title === `שאלה ${wrongAt + 1} מתוך ${order.length}` && sWrong.verdict === "✗ טעות" && sWrong.picked === 0 &&
        sWrong.keyText.startsWith(plain(wq.options[wk.answer]).slice(0, 12)) && sWrong.key.startsWith("✓ התשובה הנכונה. ") && sWrong.key.includes(why0) &&
        sWrong.acts.join("|") === "💬 לשאול על השאלה הזו|⚑ לדווח על בעיה" && !sWrong.band,
      JSON.stringify({ sRight, sWrong, wrongAt }),
    );
    await shot(shoham, "setsb-02c-wrong-sheet");
    await noPrice(shoham, "a ready question's sheet");
    // "⚑ לדווח על בעיה": a reason, sent to the group; the sheet stays.
    const flags0 = P.flags.length;
    await shoham.locator(".qs-sheet .qs-flag").click();
    await shoham.locator(".flag-sheet").waitFor({ timeout: 5000 });
    await shoham.locator(".flag-sheet label.a-choice", { hasText: "השאלה לא ברורה" }).click();
    await shoham.locator(".flag-sheet").getByRole("button", { name: "לשלוח לקבוצה" }).click();
    await until(async () => P.flags.length === flags0 + 1 && (await shoham.locator(".flag-sheet").count()) === 0, 10000, "the flag sent");
    const sent = P.flags.at(-1);
    const toast = norm(await shoham.locator(".a-toast").innerText({ timeout: 5000 }));
    await shoham.locator(".qs-sheet .qs-flag").click();
    await shoham.locator(".flag-sheet .flag-mine").waitFor({ timeout: 5000 });
    const mine = norm(await shoham.locator(".flag-sheet .flag-mine p").innerText());
    await shoham.keyboard.press("Escape");
    await until(async () => (await shoham.locator(".flag-sheet").count()) === 0, 5000, "the flag sheet closed");
    check(
      "'⚑ לדווח על בעיה' from the sheet: a reason sent to the group ('נשלח לקבוצה.'), and the flag sheet then shows hers",
      sent.question_id === wrongQ && sent.user_id === shohamId && sent.reason === "unclear" && toast === "נשלח לקבוצה." && mine === "הדיווח שלך: השאלה לא ברורה." && (await shoham.locator(".qs-sheet").count()) === 1,
      JSON.stringify({ sent: { q: sent.question_id === wrongQ, reason: sent.reason }, toast, mine }),
    );
    // "💬 לשאול על השאלה הזו": the ask screen, the question with its options and its key asked once (the answer is this script's own).
    const askBodies = [];
    await shoham.route("**/api/study/ai", async (route) => {
      let b = null;
      try {
        b = JSON.parse(route.request().postData() || "null");
      } catch {
        b = null;
      }
      if (!b || b.op !== "ask") return route.continue();
      askBodies.push(b);
      const lines = [
        "\u200b" + JSON.stringify({ t: "turn", u: `The question:\n${b.question}` }),
        JSON.stringify({ t: "a", d: "לפי השקפים הבדויים, " }),
        JSON.stringify({ t: "a", d: "זו התשובה הנכונה כי היא מה שהשקף מתאר." }),
        JSON.stringify({ t: "done", stop: "end_turn", badTags: [], model: "mock", left: 19, sig: "sig:mock" }),
      ];
      return route.fulfill({ status: 200, contentType: "text/plain; charset=utf-8", body: lines.join("\n") + "\n" });
    });
    await shoham.locator(".qs-sheet .qs-sh-foot").getByRole("button", { name: "💬 לשאול על השאלה הזו" }).click();
    await until(async () => new URL(shoham.url()).searchParams.get("v") === "ask", 10000, "the ask screen");
    await shoham.locator(".k-answer", { hasText: "זו התשובה הנכונה כי היא מה שהשקף מתאר." }).waitFor({ timeout: 15000 });
    const askUrl = new URL(shoham.url()).searchParams;
    const firstQ = askUrl.get("first") ?? "";
    const stem = plain(`${wq.vignette} ${wq.question}`);
    const ask = {
      l: askUrl.get("l") === L,
      sent: askBodies.length,
      same: askBodies[0]?.question === firstQ,
      lecture: askBodies[0]?.lectureId === L,
      head: firstQ.startsWith("אפשר להסביר את השאלה הזו? ״"),
      stem: norm(firstQ).includes(stem.slice(0, 30)),
      key: firstQ.endsWith(` התשובה הנכונה: ${"אבגדהו"[wk.answer]}.`),
      bubble: norm(await shoham.locator(".a-bubble.me").first().innerText()).startsWith(`אפשר להסביר את השאלה הזו? ״${stem.slice(0, 20)}`),
    };
    check(
      "'💬 לשאול על השאלה הזו' opens the ask screen on the set's lecture, the question (its stem, options and key) asked once and shown as hers",
      Object.values(ask).every((x) => x === true || x === 1),
      JSON.stringify({ ...ask, firstQ }),
    );
    await shot(shoham, "setsb-02d-ask");
    await noPrice(shoham, "the ask screen");
    await shoham.unroute("**/api/study/ai");

    /* ── "לתרגל אותן שוב": the set's mistakes as a round of their own (s=km.<set>) ── */
    await shoham.goto(`${mock.base}/?v=sets&k=${setId}`);
    await shoham.locator(".qs-again-btn").waitFor({ timeout: 15000 });
    const starts = calls("study_qset_attempt_start").length;
    const answers0 = P.answers.length;
    await shoham.locator(".qs-again-btn").click();
    await until(async () => search(shoham).includes(`s=km.${setId}`), 15000, "the mistakes round");
    await shoham.locator(".pq-lead").first().waitFor({ timeout: 15000 });
    const kmTitle = await text(shoham, ".ph-head h1");
    await shot(shoham, "setsb-02e-mistakes-round");
    const kmAsked = [];
    let kmRight = null;
    for (let i = 0; i < 40 && !(await shoham.locator(".pq-end").count()); i++) {
      kmAsked.push(((await shoham.locator(".pq-lead").first().getAttribute("id")) ?? "").replace(/^lead-/, ""));
      if (!kmRight && (await shoham.locator(".pq-options button.a-opt").count())) kmRight = await answerRight(shoham);
      else {
        await shoham.locator(".pq-dont-know").first().click();
        await shoham.locator(".pq-next").waitFor({ timeout: 15000 });
      }
      await shoham.locator(".pq-next").click();
      await until(async () => (await shoham.locator(".pq-end").count()) > 0 || (await shoham.locator(".pq-dont-know").count()) > 0, 10000, "the next question");
    }
    await shoham.locator(".pq-end").waitFor({ timeout: 15000 });
    const kmAnswers = P.answers.slice(answers0);
    const km = {
      title: kmTitle === "הטעויות בסט",
      asked: JSON.stringify(kmAsked) === JSON.stringify(order.filter((_, i) => want1[i] === "wrong")),
      starts: calls("study_qset_attempt_start").length - starts,
      answers: kmAnswers.length,
      noAttempt: kmAnswers.every((a) => a.user_id === shohamId && !a.set_attempt),
      primary: norm(await shoham.locator(".practice-session > .ph-foot .a-btn.primary").innerText()),
      stats: await shoham.locator(".qs-stats").count(),
    };
    check(
      "the mistakes round (s=km.<set>): 'הטעויות בסט', only the wrong questions in the set's order, no attempt (its answers are not the set's), 'לחזור על הטעויות' at the end and no group numbers",
      km.title && km.asked && km.starts === 0 && km.answers === wrongN && km.noAttempt && km.primary === "לחזור על הטעויות" && km.stats === 0 && kmRight !== null,
      JSON.stringify({ ...km, kmTitle, n: kmAsked.length }),
    );
    await shot(shoham, "setsb-02f-mistakes-end");
    await noPrice(shoham, "the mistakes round's end");
    await shoham.goto(`${mock.base}/?v=sets&k=${setId}`);
    await until(async () => (await shoham.locator(".qs-map .qs-tile").count()) === order.length, 15000, "the ready set's map again");
    await until(async () => (await tiles(shoham))[order.indexOf(kmRight)] === "right", 10000, "the square answered right");
    const want2 = resultsOf(shohamId);
    const after = { tiles: await tiles(shoham), head: norm(await shoham.locator(".qs-again-t b").innerText()) };
    check(
      "after the round the map follows her latest answers: the one answered right is ✓, and the card says one mistake fewer",
      JSON.stringify(after.tiles) === JSON.stringify(want2) && want2[order.indexOf(kmRight)] === "right" && after.head === mistakesHead(wrongN - 1),
      JSON.stringify({ ...after, want2 }),
    );

    /* ── WP12: נועה's shelf, the set's page, "חדש" cleared, hide and bring back ── */
    const { page: noa } = await mock.open(browser, "נועה", { path: "/?v=sets" });
    await noa.locator(".qs-card").first().waitFor({ timeout: 15000 });
    const shelf1 = {
      head: norm(await noa.locator(".qs-group .a-sec h2").first().innerText()),
      badge: await noa.locator(".qs-card .qs-new").count(),
      meta: norm(await noa.locator(".qs-card-meta").first().innerText()),
      nums: norm(await noa.locator(".qs-card-nums").first().innerText()),
    };
    check("shelf: the set under 'חדשים' with 'חדש', 'מאת שוהם', 'פותרים: 1 · שלי: עוד לא'", shelf1.head === "חדשים" && shelf1.badge === 1 && /מאת שוהם/.test(shelf1.meta) && shelf1.nums === "פותרים: 1 · שלי: עוד לא", JSON.stringify(shelf1));
    await shot(noa, "setsb-03-shelf");
    await noa.locator(".qs-card-link").first().click();
    await until(async () => search(noa).includes(`k=${setId}`), 10000, "the set's page");
    await noa.locator(".qs-head").waitFor({ timeout: 15000 });
    const page1 = { by: norm(await noa.locator(".qs-by").innerText()), stats: norm(await noa.locator(".qs-stats").innerText()), del: 0 };
    await noa.locator(".qs-menu").click();
    await noa.locator(".qs-menu-sheet").waitFor({ timeout: 5000 });
    page1.menu = norm(await noa.locator(".qs-menu-sheet .a-list").innerText());
    page1.del = await noa.locator(".qs-menu-sheet .qs-delete").count();
    check("set page: 'מאת שוהם', 'פותרים: 1', 'שלי: עוד לא', the floor's line; the menu has hide and no delete for נועה", /מאת שוהם/.test(page1.by) && /פותרים: 1/.test(page1.stats) && /שלי: עוד לא/.test(page1.stats) && /יופיעו כשלפחות 3 אחרים בקבוצה יפתרו את הסט/.test(page1.stats) && /להסתיר אצלי/.test(page1.menu) && page1.del === 0 && !/לשנות שם/.test(page1.menu), JSON.stringify(page1));
    await shot(noa, "setsb-04-menu");
    await noa.locator(".qs-menu-sheet").getByRole("button", { name: "להסתיר אצלי" }).click();
    await until(async () => /v=sets$/.test(search(noa)) || search(noa) === "?v=sets", 10000, "back on the shelf");
    await noa.locator(".qs-hidden > summary").waitFor({ timeout: 10000 });
    const hidden = { summary: norm(await noa.locator(".qs-hidden > summary").innerText()), fresh: await noa.locator(".qs-group").count(), seen: Q.marks.find((m) => m.set_id === setId && m.user_id !== shohamId)?.seen_at ? 1 : 0 };
    check("hide for oneself: the set folds under 'הוסתרו (1)'; opening it cleared 'חדש'", hidden.summary === "הוסתרו (1)" && hidden.fresh === 0 && hidden.seen === 1, JSON.stringify(hidden));
    await noa.locator(".qs-hidden > summary").click();
    await noa.locator(".qs-hidden").getByRole("button", { name: "להחזיר" }).click();
    await until(async () => (await noa.locator(".qs-hidden").count()) === 0 && (await noa.locator(".qs-card").count()) === 1, 10000, "the set back");
    check("'להחזיר' brings it back, no longer new", (await noa.locator(".qs-card .qs-new").count()) === 0, "");

    /* ── OD5: the group's numbers from 3 other finishers ── */
    const others = ["עומר", "דנה", "יעל"].map((name, i) => {
      const id = `0f0f0f0f-0000-4000-8000-00000000000${i + 1}`;
      db.members.push({ group_id: db.group.id, user_id: id, name });
      return id;
    });
    const total = Q.items.filter((i) => i.set_id === setId).length;
    // The 3 who count for נועה are the first 3 others to finish: שוהם, עומר and דנה. דנה misses the last two,
    // שוהם (her first answers) missed every one but the first: on the last two only עומר is right ("קשות לקבוצה").
    Q.finisher(others[0], setId, total, total);
    Q.finisher(others[1], setId, total - 2, total);
    Q.finisher(others[2], setId, 0, total);
    await noa.goto(`${mock.base}/?v=sets&k=${setId}`);
    await noa.locator(".qs-stats").waitFor({ timeout: 15000 });
    await until(async () => /ממוצע הקבוצה/.test(norm(await noa.locator(".qs-stats").innerText())), 10000, "the average");
    await noa.locator(".qs-perq > summary").click();
    const nums = { stats: norm(await noa.locator(".qs-stats").innerText()), bands: await noa.locator(".qs-band").count() };
    check("OD5: with 4 other finishers the average and the per-question bands appear; never a best score; names only of who chose", /פותרים: 4/.test(nums.stats) && /ממוצע הקבוצה \d+(\.\d)?\/\d+/.test(nums.stats) && nums.bands === total && /שאלה 1 (רובם צדקו|חלקם צדקו|רובם טעו)/.test(nums.stats) && !/הגבוה/.test(nums.stats) && /מי פתרו: שוהם$|מי פתרו: שוהם /.test(nums.stats) && !/עומר/.test(nums.stats), JSON.stringify(nums));
    await shot(noa, "setsb-05-numbers");
    await noPrice(noa, "the set's numbers");
    // "קשות לקבוצה" on her map: the squares' mark, the legend, the chip, the sheet's line.
    await until(async () => (await noa.locator(".qs-map .qs-tile .hard").count()) === 2, 10000, "the hard squares");
    const hardMap = {
      tiles: await tiles(noa),
      hardAt: await noa.locator(".qs-map .qs-tile").evaluateAll((els) => els.map((e, i) => (e.querySelector(".hard") ? i + 1 : 0)).filter(Boolean)),
      legend: norm(await noa.locator(".qs-legend").innerText()),
      chips: (await noa.locator(".qs-chip").allInnerTexts()).map(norm),
      label: await noa.locator(".qs-map .qs-tile").nth(total - 1).getAttribute("aria-label"),
    };
    await noa.locator('.qs-chip[data-f="hard"]').click();
    hardMap.rows = await noa.locator(".qs-rows .qs-row").count();
    hardMap.st = (await noa.locator(".qs-rows .qs-row .qs-st").allInnerTexts()).map(norm);
    await noa.locator('.qs-chip[data-f="hard"]').click();
    const hardSheet = await sheetOf(noa, total);
    check(
      "OD5 'קשות לקבוצה' for נועה: the last two marked on the map, the legend, the chip filters to them; their sheet: 'עוד בלי תשובה' and 'בקבוצה: רוב מי שפתרו טעו בה. היא קשה לקבוצה.'",
      hardMap.tiles.length === total && hardMap.tiles.every((x) => x === "none") && hardMap.hardAt.join(",") === `${total - 1},${total}` &&
        hardMap.legend === "קשה לקבוצה: רוב מי שפתרו טעו בה" && hardMap.chips.join("|") === `הכול ${total}|קשות לקבוצה 2` && hardMap.label === `שאלה ${total}: עוד בלי תשובה, קשה לקבוצה` &&
        hardMap.rows === 2 && hardMap.st.join("|") === "עוד בלי תשובה|קשה לקבוצה|עוד בלי תשובה|קשה לקבוצה" &&
        hardSheet.title === `שאלה ${total} מתוך ${total}` && hardSheet.box === "עוד בלי תשובה" && hardSheet.boxText.endsWith("עוד בלי תשובה. התשובה וההסבר מופיעים אחרי הפתרון.") &&
        hardSheet.band === "בקבוצה: רוב מי שפתרו טעו בה. היא קשה לקבוצה." && hardSheet.q && hardSheet.acts.join("|") === "💬 לשאול על השאלה הזו|⚑ לדווח על בעיה",
      JSON.stringify({ ...hardMap, hardSheet }),
    );
    await shot(noa, "setsb-05b-hard-sheet");
    await noPrice(noa, "a hard question's sheet");
    await closeSheet(noa);

    /* ── a set's link opened signed out: the line above Join ── */
    const anon = await browser.newContext({ locale: "he-IL" });
    const out1 = await anon.newPage();
    await out1.goto(`${mock.base}/?v=sets&k=${setId}`);
    await out1.locator(".join-set").waitFor({ timeout: 15000 });
    const line = norm(await out1.locator(".join-set").innerText());
    check("signed out on ?v=sets&k=: 'הסט נמצא בקבוצה…' above Join, the address kept", line.startsWith("הסט נמצא בקבוצה. מי שכבר בקבוצה נכנסים כאן עם הקוד האישי") && search(out1).includes(`k=${setId}`), line);
    await anon.close();

    /* ── D6/OD20: an open set on the lecture ── */
    const t = new Date().toISOString();
    const rq = { id: "ae0000ff-0000-4000-8000-0000000000ff", lecture_id: L };
    P.batches.push({ id: "ba0000ff-0000-4000-8000-0000000000ff", lecture_id: L, round: 99, part_idx: 0, heading: "", slide_from: 1, slide_to: 1, wanted: 5, status: "writing", made: 0, rejected: 0, error: null, attempts: 1, created_by: shohamId, created_at: t, updated_at: t, request_id: rq.id, seq: 0, points: [], styles: [] });
    const open = Q.begin({ lectureId: L, request: rq, want: 10, by: shohamId });
    await noa.goto(`${mock.base}/?v=practice&l=${L}&x=new`);
    await until(async () => /^ליצור \d+ שאלות$/.test(norm(await noa.locator(FOOT_GO).innerText())) && (await noa.locator(FOOT_GO).isEnabled()), 15000, "noa's create screen");
    const before = Q.sets.length;
    await noa.locator(FOOT_GO).click();
    await noa.locator(".mk-open").waitFor({ timeout: 15000 });
    const callout = norm(await noa.locator(".mk-open").innerText());
    check("D6: 'ליצור' during שוהם's set shows it: 'יש סט בהכנה על ההרצאה · מאת שוהם', open it or make another", /^יש סט בהכנה על ההרצאה · מאת שוהם · \d+\/10/.test(callout) && /לפתוח את הסט/.test(callout) && /ליצור סט נוסף בכל זאת/.test(callout) && Q.sets.length === before, callout);
    await shot(noa, "setsb-06-open-set");
    await noPrice(noa, "the open set's callout");
    await noa.locator(".mk-open").getByRole("link", { name: "לפתוח את הסט" }).click();
    await until(async () => search(noa).includes(`k=${open.id}`), 10000, "the open set");
    await noa.locator(".mk-by").waitFor({ timeout: 15000 });
    check("'לפתוח את הסט' opens it as 'סט בהכנה' with 'מאת שוהם'", /מאת שוהם/.test(norm(await noa.locator(".mk-by").innerText())), "");
    P.batches.find((b) => b.request_id === rq.id).status = "ready";

    /* ── the author's menu: rename, then delete (the set leaves the shelf) ── */
    await shoham.goto(`${mock.base}/?v=sets&k=${setId}`);
    await shoham.locator(".qs-menu").click();
    await shoham.locator(".qs-menu-sheet").getByRole("button", { name: "לשנות שם" }).click();
    await shoham.locator(".a-sheet input.a-input").fill("סט לחזרה לפני המבחן");
    await shoham.locator(".a-sheet").getByRole("button", { name: "לשמור" }).click();
    await until(async () => (await text(shoham, ".qs-head h1")) === "סט לחזרה לפני המבחן", 10000, "the new title");
    await shoham.locator(".qs-menu").click();
    await shoham.locator(".qs-menu-sheet").getByRole("button", { name: "למחוק את הסט" }).click();
    const confirm = norm(await shoham.locator(".a-sheet").last().innerText());
    await shoham.locator(".a-sheet").last().getByRole("button", { name: "למחוק את הסט" }).click();
    await until(async () => search(shoham) === "?v=sets", 10000, "the shelf");
    await shoham.waitForTimeout(500);
    const gone = await shoham.locator(`.qs-card-link[href*="${setId}"]`).count();
    check("the author renames and deletes; the set leaves the shelf, its questions stay in the bank", /השאלות נשארות בבנק של הקבוצה/.test(confirm) && gone === 0 && Q.sets.find((s) => s.id === setId).deleted_at && P.questions.filter((q) => q.request_id).length >= total, JSON.stringify({ confirm, gone }));
    await shot(shoham, "setsb-07-shelf-after");
    await noPrice(shoham, "the shelf");
    check("no price anywhere: a set's screens and sheets never show an amount (only ״שלי״ does)", priced.length === 0, JSON.stringify(priced));

    /* ── WP16, the switch qsets_auto_keep on: the server keeps a set's checked questions while it is still being written ── */
    // The first two batches the author's phone writes run; the rest wait (P.hold) until נועה has started solving.
    // The solver cannot run on the first draft it meets in the second batch (never auto-kept: נועה's
    // "להתחיל לפתור" keeps it), and gets one plain draft of a later batch wrong once (its rewrite is auto-kept).
    // A draft the solver could not run on that is left when writing ends is not played here: the author's phone
    // keeps it, or the set page takes over first and offers it for review ("שאלה אחת לא נבדקה"), whichever is first.
    P.autoKeep = true;
    const oldRequests = new Set(P.qrequests.map((r) => r.id));
    const fresh = (x) => Boolean(x.request_id) && !oldRequests.has(x.request_id);
    const early = [];
    let released = false;
    let leftId = null;
    let failId = null;
    P.hold = (b) => {
      if (released || !fresh(b)) return false;
      if (!early.includes(b.id) && early.length < 2) early.push(b.id);
      return !early.includes(b.id);
    };
    P.unchecked = (d) => fresh(d) && d.batch_id === early[1] && (leftId ??= d.id) === d.id;
    P.solverFails = (d) => fresh(d) && !d.series && !early.includes(d.batch_id) && (failId ??= d.id) === d.id;
    P.p2pace = 400;
    const linesFrom = P.lines.length;
    const keptLines = () => P.lines.slice(linesFrom).filter((l) => l.startsWith('{"t":"kept"')).map((l) => JSON.parse(l));
    const keepAllBy = (name) => mock.calls.filter((c) => c.startsWith(`${name} POST /rest/v1/rpc/study_draft_keep_all`)).length;
    const keepAll0 = { shoham: keepAllBy("שוהם"), noa: keepAllBy("נועה") };
    const readyDrafts = (b) => P.drafts.filter((d) => d.batch_id === b.id && ["pending", "kept"].includes(d.status) && ["ok", "unchecked"].includes(d.check_state) && !(d.series && d.step > 1)).length;
    const units = (qids) => new Set(qids.map((id) => P.questions.find((q) => q.id === id)?.series ?? id)).size;

    await shoham.goto(`${mock.base}/?v=practice&l=${L}&x=new`);
    await until(async () => /^ליצור \d+ שאלות$/.test(norm(await shoham.locator(FOOT_GO).innerText())) && (await shoham.locator(FOOT_GO).isEnabled()), 15000, "the create screen again");
    await shoham.locator(FOOT_GO).click();
    await until(async () => {
      const k = new URL(shoham.url()).searchParams.get("k");
      return Boolean(k) && k !== setId && k !== open.id;
    }, 30000, "the new set's page");
    const set2 = new URL(shoham.url()).searchParams.get("k");
    const rq2 = Q.links.find((l) => l.set_id === set2)?.request_id;
    const batches2 = P.batches.filter((b) => b.request_id === rq2);
    let during = null;
    await until(async () => {
      if (early.length < 2 || !early.every((id) => P.batches.find((b) => b.id === id)?.status === "ready")) return false;
      const s2 = Q.sets.find((s) => s.id === set2);
      const items = Q.items.filter((i) => i.set_id === set2);
      during = {
        batches: batches2.map((b) => b.wanted), items: items.length, auto: items.filter((i) => i.auto_kept_at).length, lines: keptLines().length,
        state: s2.state, busy: Q.facts(s2).busy, leftover: Boolean(leftId),
      };
      return true;
    }, 60000, "the first two batches written and checked");
    check(
      "WP16: with the switch on, the server keeps a set's checked questions while it is still being written (a 'kept' line each, auto_kept_at; the set still 'making')",
      batches2.length >= 4 && during.auto >= 1 && during.auto === during.items && during.lines === during.auto && during.state === "making" && during.busy > 0 && during.leftover,
      JSON.stringify(during),
    );
    wp16.during = during;

    // נועה: the set still being made is on her shelf with "לפתור", and "להתחיל לפתור (k)" on its page.
    const noaId = db.members.find((m) => m.name === "נועה").user_id;
    await noa.goto(`${mock.base}/?v=sets`);
    const card2 = noa.locator(".qs-card", { has: noa.locator(`.qs-card-link[href*="${set2}"]`) });
    await card2.waitFor({ timeout: 15000 });
    await until(async () => (await card2.locator(".qs-solve").count()) > 0, 15000, "'לפתור' on the set being made");
    const shelf2 = { nums: norm(await card2.locator(".qs-card-nums").innerText()), solve: norm(await card2.locator(".qs-solve").innerText()) };
    check("WP16: on another member's shelf the set still 'בהכנה k/n' can be solved already ('לפתור')", /^בהכנה \d+\/\d+$/.test(shelf2.nums) && shelf2.solve === "לפתור", JSON.stringify(shelf2));
    await shot(noa, "setsb-08-made-and-solvable");
    await card2.locator(".qs-card-link").click();
    await until(async () => search(noa).includes(`k=${set2}`), 10000, "the set's page");
    await noa.locator(START).waitFor({ timeout: 15000 });
    const readyNow = batches2.reduce((n, b) => n + Math.min(b.wanted, readyDrafts(b)), 0);
    await until(async () => norm(await noa.locator(START).innerText()) === `להתחיל לפתור (${readyNow})`, 15000, `'להתחיל לפתור (${readyNow})'`);
    // The note under the button: the draft the solver could not run on is still to keep.
    const noteBefore = norm(await noa.locator(".mk-start-note").innerText());
    await noa.locator(START).click();
    await until(async () => search(noa).includes(`s=k.${set2}`), 15000, "נועה's session of the set");
    await noa.locator(".pq-lead").first().waitFor({ timeout: 15000 });
    const leftA = P.drafts.find((d) => d.id === leftId);
    const items2 = Q.items.filter((i) => i.set_id === set2);
    const startNoa = {
      ready: readyNow, units: units(items2.map((i) => i.question_id)), keepAll: keepAllBy("נועה") - keepAll0.noa,
      left: { status: leftA?.status, byNoa: leftA?.decided_by === noaId, auto: items2.find((i) => i.question_id === leftA?.question_id)?.auto_kept_at ?? null },
      errors: await noa.locator(".a-error").count(),
    };
    check(
      "'להתחיל לפתור (k)' after the server kept some: the member's keep takes only what is left (the draft the solver could not run on, auto_kept_at null), the set then has k questions, no error",
      startNoa.units === startNoa.ready && startNoa.keepAll === 1 && startNoa.left.status === "kept" && startNoa.left.byNoa && startNoa.left.auto === null && startNoa.errors === 0,
      JSON.stringify(startNoa),
    );
    wp16.start = startNoa;
    // The author's phone, the set still being written: every checked question is kept now, so the note says so.
    let noteAfter = "";
    await until(async () => (noteAfter = norm(await shoham.locator(".mk-start-note").innerText())) === "השאלות שנבדקו כבר בבנק של הקבוצה", 20000, "the author's note").catch(() => false);
    check(
      "WP16: the note under 'להתחיל לפתור': 'נכנסות לבנק' while one is left to keep, 'כבר בבנק' once the server and נועה's start kept every checked one",
      noteBefore === "השאלות שנבדקו נכנסות לבנק של הקבוצה" && noteAfter === "השאלות שנבדקו כבר בבנק של הקבוצה",
      JSON.stringify({ noteBefore, noteAfter }),
    );
    wp16.notes = { before: noteBefore, after: noteAfter };
    await until(async () => (await noa.locator(".pq-dont-know").count()) > 0, 15000, "a question to answer");
    await noa.locator(".pq-dont-know").first().click();
    await noa.locator(".pq-next").waitFor({ timeout: 15000 });
    const noaAnswers = P.answers.filter((a) => a.user_id === noaId && a.set_attempt && Q.attempts.some((x) => x.id === a.set_attempt && x.set_id === set2)).length;
    check("WP16: נועה solves the set while it is still being made (her answer with the set's attempt)", noaAnswers === 1 && Q.sets.find((s) => s.id === set2).state === "making", String(noaAnswers));

    // The rest is written: the server keeps all of it (the rewrite too), so the author's phone has nothing to keep at the end.
    released = true;
    await until(async () => (await shoham.locator(".qs-page .qs-go").count()) > 0, 90000, "the author's set page once the rest was written");
    await until(async () => P.drafts.every((d) => d.request_id !== rq2 || d.status !== "pending" || !["ok", "unchecked"].includes(d.check_state)), 15000, "nothing left to keep");
    const ds2 = P.drafts.filter((d) => d.request_id === rq2);
    const final = Q.items.filter((i) => i.set_id === set2);
    const lines2 = keptLines();
    const manual = final.filter((i) => !i.auto_kept_at).map((i) => i.question_id).sort();
    const unchecked2 = ds2.filter((d) => d.check_state === "unchecked").map((d) => d.question_id).sort();
    const again = ds2.find((d) => failId && d.replaces === failId);
    const endState = {
      drafts: ds2.length, kept: ds2.filter((d) => d.status === "kept").length, items: final.length, unique: new Set(final.map((i) => i.question_id)).size,
      auto: final.filter((i) => i.auto_kept_at).length, lines: lines2.length,
      linesOk: lines2.every((x) => {
        const d = ds2.find((y) => y.id === x.id);
        return d?.status === "kept" && d.question_id === x.question_id && final.some((i) => i.question_id === x.question_id && i.auto_kept_at);
      }),
      manualIsUnchecked: manual.length > 0 && JSON.stringify(manual) === JSON.stringify(unchecked2),
      rewrite: { old: ds2.find((d) => d.id === failId)?.status ?? null, again: again?.status ?? null, line: lines2.some((x) => x.id === again?.id) },
      keepAll: { shoham: keepAllBy("שוהם") - keepAll0.shoham, noa: keepAllBy("נועה") - keepAll0.noa },
      errors: (await shoham.locator(".a-error").count()) + (await noa.locator(".a-error").count()),
    };
    check(
      "WP16 end: every checked question in the set once; those the server kept carry auto_kept_at and a 'kept' line (a rewrite too); only the one the solver could not run on was a member's keep (נועה's start); the author's phone had nothing to keep; no error",
      endState.items === endState.kept && endState.unique === endState.items && endState.auto === endState.lines && endState.linesOk && endState.manualIsUnchecked &&
        endState.rewrite.old === "replaced" && endState.rewrite.again === "kept" && endState.rewrite.line && endState.keepAll.shoham === 0 && endState.keepAll.noa === 1 && endState.errors === 0,
      JSON.stringify(endState),
    );
    wp16.end = endState;
    await shot(shoham, "setsb-09-auto-kept-ready", { primary: ".qs-go" });
    Object.assign(P, { autoKeep: false, hold: () => false, unchecked: () => false, solverFails: () => false });

    const problems = mock.problems;
    const failed = Object.entries(steps).filter(([, v]) => typeof v === "string" && v.startsWith("FAIL"));
    console.log(JSON.stringify({ flags: flagSet, errors: problems, steps, a11y, wp16 }, null, 1));
    if (problems.length || a11y.length || failed.length) process.exitCode = 1;
  } catch (e) {
    console.error("FAILED:", e.message);
    console.error(JSON.stringify({ problems: mock.problems, steps, a11y, calls: mock.calls.slice(-20), q: Q.calls.slice(-10).map((c) => c.fn) }, null, 1));
    process.exitCode = 1;
  } finally {
    await browser.close();
    await mock.close();
  }
})();
