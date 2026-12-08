// ״תרגול חכם״ (package B; docs/study/smart.md; VITE_STUDY_SMART, section P 3) end to end, on the
// shared mock with synthetic questions only (no course material) on the fixture lecture's parts:
// section P 3's study_my_smart is played by mocks/smart.cjs over the practice mock's answers. Each
// scenario seeds its own member and questions, and retires its questions when it ends, so none leans
// on another:
//   1. ״היום״ with nothing in the queue: the card ״תרגול״ in the practice card's place, its mix
//      (״תרגול חכם · 10 שאלות · 6 חוזרות · 3 מנושא חלש · אחת חדשה״), the sizes 5 · 10 · 20 (the
//      line and the minutes follow; the choice kept after a reload), ״לתרגל · כ-13 דק׳״ the screen's
//      one primary;
//   2. the session ?v=practice&s=s.<group>&n=10, ״תרגול חכם״: the card's plan in its order (topic
//      after topic), each question's reason (״טעית בה לפני יומיים״, ״חוזרת אחרי 3 ימים״, ״חוזרת
//      אחרי 7 ימים״, ״חדשה בבנק״, ״נושא חלש: Loop diuretics״); a reload keeps the question and its
//      reason; the end: the score, a line per topic (right out of asked, ״נושא חלש״, ״טעות חוזרת
//      מחר״ or ״חוזרת בעוד n ימים״), ״עוד סבב״ (chosen again: what was just answered is not in it)
//      and ״חזרה להיום״;
//   3. the next study day (her answers a day earlier, the round saved ״yesterday״): the round is
//      chosen afresh; yesterday's two mistakes are ״היום״'s ״בניסוח אחר״ row and never in ״תרגול
//      חכם״; the queue's ״להתחיל״ is the one primary;
//   4. with a queue: its danger row (the question and the one it asks) and a quiz return, and a
//      question hidden on this device, are sent in p_hidden and never chosen; the queue's ״להתחיל״
//      is the one primary;
//   5. (sm, practice first) precedence: a lecture read today: its card, not ״תרגול חכם״; an exam in
//      10 days: the exam card; with neither, ״תרגול חכם״;
//   6. nothing to choose (every question answered today) and a failed read: the practice card as
//      before, no error; the session opened by its link says why it is empty and goes back to ״היום״;
//   7. ״הנושאים שלך״ on ״ההתקדמות שלי״: weakest first (a range from 20 answers, ״r/n״ from 3, ״2
//      תשובות״ below), the ״חלש״ chip, what weak means and readiness's meter; ?v=progress&x=topics
//      opens at it, and the hub's ״לפי נושא ‹״ leads there; ״לתרגל ‹״ on a weak topic: ״תרגול ·
//      Loop diuretics״ (s=n.<lecture>.<part>), due first, then never answered (״עוד לא ענית
//      עליה״), then the rest; its end goes back to the topics.
// Every screenshot step checks 360 px for sideways scroll, and the a11y check runs on each.
// Without VITE_STUDY_SMART (set ps): 8. ״היום״'s practice card as before, ?v=practice&s=s.<group>
// lands on practice and s=n.<lecture>.<part> on the lecture's (no notice), the readiness list as
// before, no ״לפי נושא״ on the hub, and section P 3 is never called.
// The screenshots (390 px light and dark; E2E_SCALE=2 for review pictures) and their list,
// index.txt, go to <out dir>.
//
//   NODE_PATH=$(npm root -g) E2E_FLAGS=sm node e2e/study/smart.cjs <dist> <out dir>
//   NODE_PATH=$(npm root -g) E2E_FLAGS=sm0 node e2e/study/smart.cjs <dist of sm0> <out dir>
//   NODE_PATH=$(npm root -g) E2E_FLAGS=ps node e2e/study/smart.cjs <dist of ps> <out dir>
// SM_ONLY=1,4 runs only those scenarios (1 runs 1 to 3).
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const pfMock = require("./mocks/practiceFirst.cjs");
const A2 = require("./mocks/progress.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: NODE_PATH=$(npm root -g) E2E_FLAGS=sm node e2e/study/smart.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf();
const ONLY = process.env.SM_ONLY ? new Set(process.env.SM_ONLY.split(",").map((x) => Number(x.trim()))) : null;
const norm = (s) => String(s ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const PHONE = { width: 390, height: 844 };
const HOUR = 3_600_000;
const DAY = 86_400_000;
const iso = (ms) => new Date(ms).toISOString();
const hex = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const { studyDay, dayStart, dateOfDay, calendarDay } = pfMock;

// The words this package pins (shared/study/smart.ts, SmartCard, SmartEnd, SmartTopics, PracticeSession).
const W = {
  title: "תרגול חכם",
  empty: "אין כרגע שאלות ל״תרגול חכם״. שאלות שענית עליהן חוזרות ביום שלהן, ושאלות חדשות בבנק נכנסות לכאן.",
  back: "חזרה להיום",
  backTopics: "חזרה לנושאים",
  again: "עוד סבב",
  topics: "הנושאים שלך",
  only: "רק לך · 28 ימים",
  note: "חלש: פחות מ-70% נכונות, מ-3 תשובות.",
  byTopic: "לפי נושא ‹",
};

(async () => {
  const mock = await createMock({ dist, flags: flags.set });
  mock.seedLecture();
  const { db } = mock;
  const P = db.practice;
  const M = db.smartMock;
  const G = db.group.id;
  const L = mock.LECTURE_ID;
  const browser = await chromium.launch();
  const steps = { flags: flags.set };
  const a11y = [];
  const shots = [];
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
  const open = async (who, p, o = {}) => {
    const { page, ctx } = await mock.open(browser, who, { viewport: o.viewport ?? PHONE, storage: o.storage ?? {}, colorScheme: o.scheme ?? "light" });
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
  const shot = async (page, name, o = {}) => {
    if (o.at) await page.locator(o.at).first().scrollIntoViewIfNeeded().catch(() => undefined);
    else if (o.top) await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    const side = await sideways(page);
    check(`${name}: no sideways scroll at 360 px`, side <= 1, `${side} px`);
    if (o.at) await page.locator(o.at).first().scrollIntoViewIfNeeded().catch(() => undefined);
    else if (o.top) await page.evaluate(() => window.scrollTo(0, 0));
    a11y.push(...(await snap(page, out, name)));
    shots.push(`${name}-light.png`, `${name}-dark.png`);
  };
  /** The visible primary buttons and links in the screen (their classes). The guide's tour offer
   *  (shown once to a new member) keeps its own primary, as in e2e/study/practice-first.cjs: not counted. */
  const primaries = (page) =>
    page
      .locator("main .a-btn.primary")
      .evaluateAll((els) => els.filter((e) => !e.closest(".g-offer") && e.offsetParent !== null && getComputedStyle(e).visibility !== "hidden").map((e) => `${e.className} «${(e.textContent ?? "").trim().slice(0, 30)}»`));

  /* ── the bank: synthetic questions on the fixture lecture's parts ── */
  const today = () => studyDay(Date.now());
  /** Noon of the study day `d` days back (d ≥ 1), plus `min` minutes. */
  const at = (d, min = 0) => dayStart(today() - d) + 12 * HOUR + min * 60_000;
  /** Earlier on this study day, `min` minutes after it began or a minute ago, whichever is earlier. */
  const earlierToday = (min = 0) => Math.min(dayStart(today()) + min * 1000, Date.now() - 60_000);
  const HEAD = (part) => db.sections.find((s) => s.lecture_id === L && s.idx === part)?.title ?? "";
  const author = db.members[0].user_id;
  let qseq = 0;
  let aseq = 0;
  /** A keyed question on a part (״שאלה k: …״), the right answer ״Mockacillin״. */
  const addQ = (part, o = {}) => {
    const k = ++qseq;
    const id = hex("5a000000", k);
    const s = db.sections.find((x) => x.lecture_id === L && x.idx === part);
    P.questions.push({
      id, group_id: G, lecture_id: L, batch_id: null, exam_id: null, exam_no: null, ref_lecture: null, source: "ai", part_idx: part, kind: "mcq", difficulty: 2, vignette: "",
      question: `שאלה ${k}: מה נכון לגבי Mockacillin?`, options: ["Fictazole", "Mockacillin", "Placebrin", "Stubamide"], slides: [s.slide_from], topic: "", aspect: "other", has_key: true,
      model: "mock", created_by: author, created_at: iso(Date.now() - 40 * DAY + k * 1000), retired_at: null, retired_by: null, retire_note: "", anchor: null, quote: "", part_gen: 0, teaser: "",
      figure: "", option_tags: [], hidden_at: null, stale_at: null, fixed_at: null, style: "mechanism", form: "one", layout: null, series: null, step: null, points: [], request_id: null, ...o,
    });
    P.keys.set(id, { answer: 1, explanations: ["", "", "", ""], takeaway: "", whens: [], seq: null });
    return id;
  };
  const answer = (uid, qid, ms, correct = true, confidence = 2) =>
    P.answers.push({ id: hex("5a600000", ++aseq), user_id: uid, question_id: qid, choice: correct ? 1 : 0, correct, mode: "lecture", ms: 1000, confidence, answered_at: iso(ms), set_attempt: null });
  const qOf = (id) => P.questions.find((q) => q.id === id);
  const num = (id) => Number(/^שאלה (\d+):/.exec(qOf(id)?.question ?? "")?.[1] ?? 0);
  const idOfStem = (stem) => {
    const s = norm(stem);
    return (P.questions.find((q) => norm(q.question) === s) ?? P.questions.find((q) => s.includes(norm(q.question))))?.id ?? null;
  };
  const named = (ids) => ids.map((id) => (id ? `q${num(id)}` : "?")).join(",");
  const member = (name) => mock.member(name).user.id;
  const sentTo = (uid) => M.sent.get(uid) ?? [];
  const lastCall = (uid) => [...M.calls].reverse().find((c) => c.who === uid) ?? null;
  const noTips = (uid) => ({ [`study-tips:${uid}`]: JSON.stringify({ day: null, today: null, counts: {}, dismissed: [], off: true }) });

  /** The question on screen: its id, position and reason chip. */
  const onScreen = async (page) => {
    await page.locator(".pq-options button.a-opt").first().waitFor({ timeout: 15000 });
    const stem = await text(page, ".pq-lead");
    return {
      id: idOfStem(stem),
      pos: await page.locator(".pq-pos").getAttribute("aria-label").catch(() => null),
      why: (await count(page, ".pq-why")) ? await text(page, ".pq-why") : "",
      whyClass: (await count(page, ".pq-why")) ? await page.locator(".pq-why").first().getAttribute("class") : "",
    };
  };
  /** Answers the question on screen (right: ״Mockacillin״, else ״Fictazole״), ״נראה לי״, and checks it. */
  const answerOne = async (page, right) => {
    await page.locator(".pq-options button.a-opt", { hasText: right ? "Mockacillin" : "Fictazole" }).first().click();
    await page.locator(".pq-bets").getByRole("radio", { name: "נראה לי" }).click().catch(() => undefined);
    await page.locator(".practice-session > .ph-foot .a-btn.primary").click();
    await page.locator(".pq-next, .pq-end").first().waitFor({ timeout: 15000 });
  };
  const toNext = async (page) => {
    if (await count(page, ".pq-next")) await page.locator(".pq-next").click();
    await page.locator(".pq-options button.a-opt, .pq-end").first().waitFor({ timeout: 15000 });
  };
  /** Answers to the end: wrong where wrong(id), else right. Each question as asked (id, position, reason). */
  const solve = async (page, wrong = () => false) => {
    const asked = [];
    for (let guard = 0; guard < 60 && !(await count(page, ".pq-end")); guard++) {
      if (await count(page, ".pq-next")) {
        await toNext(page);
        continue;
      }
      const q = await onScreen(page);
      asked.push(q);
      await answerOne(page, !wrong(q.id));
    }
    await page.locator(".pq-end").waitFor({ timeout: 15000 });
    return asked;
  };
  const retireAll = () => {
    for (const q of P.questions) q.retired_at = q.retired_at ?? iso(Date.now());
  };

  const scenarios = [];
  const scenario = (n, name, fn) => scenarios.push({ n, name, fn });

  /* ── 1-3. ״היום״'s card, the session and its end, the next day ── */
  scenario(1, "card, session, next day", async () => {
    const uid = member("טל");
    // K⁺-sparing (part 4): X wrong two days ago; Y, on its paragraph, right yesterday (X's mistake is
    // cleared, so it is not ״בניסוח אחר״: due with its last outcome wrong).
    const X = addQ(4, { anchor: 3 });
    const Y = addQ(4, { anchor: 3 });
    answer(uid, X, at(2), false);
    answer(uid, Y, at(1), true);
    // Loop diuretics (part 2), weak: LD1-4 wrong 10 days ago and right 9 days ago (4 of 8); LD5-7 never answered.
    const LD = [0, 1, 2, 3, 4, 5, 6].map(() => addQ(2));
    LD.slice(0, 4).forEach((q, i) => {
      answer(uid, q, at(10, i), false);
      answer(uid, q, at(9, i), true);
    });
    // Carbonic anhydrase inhibitors (part 1): CA1-2 right 14 and 7 days ago (back after 7 days: today);
    // CA3-5 right 3 days ago (back after 3: today).
    const CA = [0, 1, 2, 3, 4].map(() => addQ(1));
    CA.slice(0, 2).forEach((q, i) => {
      answer(uid, q, at(14, i), true);
      answer(uid, q, at(7, i), true);
    });
    CA.slice(2).forEach((q, i) => answer(uid, q, at(3, i), true));
    // Thiazides (part 3): six never answered, new (the newest first). Osmotic (part 5): two right yesterday (in no pool).
    const TH = [0, 1, 2, 3, 4, 5].map(() => addQ(3));
    [0, 1].map(() => addQ(5)).forEach((q, i) => answer(uid, q, at(1, 10 + i), true));

    /* 1. The card */
    let page = await open("טל", "/?v=today", { storage: noTips(uid) });
    await page.locator(".sm-card").waitFor({ timeout: 15000 });
    const mix = await text(page, ".sm-card .sm-mix");
    check("1 card: ״תרגול״ with its mix, ״10 שאלות״ chosen", mix === "תרגול חכם · 10 שאלות · 6 חוזרות · 3 מנושא חלש · אחת חדשה" && (await text(page, ".sm-sizes [aria-pressed=true]")) === "10 שאלות", mix);
    const go = await text(page, ".sm-card .sm-go");
    check("1 card: ״לתרגל · כ-13 דק׳״ (75 s a question)", go === "לתרגל · כ-13 דק׳", go);
    check("1 card: in the practice card's place (no other ״תרגול״ card)", (await count(page, "main .t-practice")) === 1 && (await count(page, "main .t-empty")) === 1, String(await count(page, "main .t-practice")));
    let prim = await primaries(page);
    check("1 card: an empty queue, the card's button is the screen's one primary", prim.length === 1 && /\bsm-go\b/.test(prim[0]), JSON.stringify(prim));
    const call = lastCall(uid);
    check("1 card: one read of study_my_smart, the pools (no part)", Boolean(call) && call.body.p_group === G && call.body.p_lecture === null && call.body.p_part === null, JSON.stringify(call?.body));
    await shot(page, "smart-01-today", { at: ".sm-card" });
    // The sizes: 5 and 20, the line and the minutes follow.
    await page.getByRole("button", { name: "5 שאלות" }).click();
    const mix5 = await text(page, ".sm-card .sm-mix");
    check("1 sizes: 5: ״5 שאלות · 3 חוזרות · אחת מנושא חלש · אחת חדשה״, כ-7 דק׳", mix5 === "תרגול חכם · 5 שאלות · 3 חוזרות · אחת מנושא חלש · אחת חדשה" && (await text(page, ".sm-card .sm-go")) === "לתרגל · כ-7 דק׳", mix5);
    await page.getByRole("button", { name: "20 שאלות" }).click();
    const mix20 = await text(page, ".sm-card .sm-mix");
    check("1 sizes: 20: as many as there are (19), כ-24 דק׳", mix20 === "תרגול חכם · 19 שאלות · 10 חוזרות · 3 מנושא חלש · 6 חדשות" && (await text(page, ".sm-card .sm-go")) === "לתרגל · כ-24 דק׳", mix20);
    check("1 sizes: no new read for another size", M.calls.filter((c) => c.who === uid).length === 1, String(M.calls.filter((c) => c.who === uid).length));
    await page.getByRole("button", { name: "5 שאלות" }).click();
    await page.reload();
    await page.locator(".sm-card").waitFor({ timeout: 15000 });
    check("1 sizes: the size is kept after a reload (״5 שאלות״ pressed)", (await text(page, ".sm-sizes [aria-pressed=true]")) === "5 שאלות" && (await text(page, ".sm-card .sm-mix")).includes("5 שאלות"), await text(page, ".sm-sizes [aria-pressed=true]"));
    await page.getByRole("button", { name: "10 שאלות" }).click();

    /* 2. The session */
    await page.locator(".sm-card .sm-go").click();
    await until(async () => search(page).get("s") === `s.${G}` && search(page).get("n") === "10", 15000, "the session's route");
    const first = await onScreen(page);
    const title = await text(page, ".ph-head h1");
    check("2 session: ?v=practice&s=s.<group>&n=10, titled ״תרגול חכם״, 10 questions", title === W.title && first.pos === "שאלה 1 מתוך 10", `${title} · ${first.pos}`);
    const plan = [X, LD[0], CA[0], TH[5], LD[1], LD[2], LD[3], LD[4], LD[5], LD[6]];
    const reasons = ["טעית בה לפני יומיים", "חוזרת אחרי 3 ימים", "חוזרת אחרי 7 ימים", "חדשה בבנק", "חוזרת אחרי 3 ימים", "חוזרת אחרי 3 ימים", "חוזרת אחרי 3 ימים", "נושא חלש: Loop diuretics", "נושא חלש: Loop diuretics", "נושא חלש: Loop diuretics"];
    check("2 session: the first is the mistake whose paragraph was cleared, ״טעית בה לפני יומיים״ (busy)", first.id === X && first.why === reasons[0] && /\bbusy\b/.test(first.whyClass ?? ""), JSON.stringify(first));
    await shot(page, "smart-03-question-reason", { top: true });
    await answerOne(page, true);
    await toNext(page);
    const second = await onScreen(page);
    await answerOne(page, false); // LD1 wrong
    await toNext(page);
    const third = await onScreen(page);
    await page.reload();
    const again3 = await onScreen(page);
    check("2 session: a reload keeps the question and its reason", again3.id === third.id && again3.pos === "שאלה 3 מתוך 10" && again3.why === third.why && third.why === reasons[2], JSON.stringify([third, again3]));
    const rest = await solve(page, (id) => id === TH[5]);
    const asked = [first, second, ...rest];
    check(
      "2 session: the plan's order, topic after topic (K⁺-sparing, Loop diuretics, Carbonic anhydrase, Thiazides, then Loop diuretics' due and weak ones)",
      named(asked.map((q) => q.id)) === named(plan),
      `${named(asked.map((q) => q.id))} ≠ ${named(plan)}`,
    );
    check("2 session: each question's reason", JSON.stringify(asked.map((q) => q.why)) === JSON.stringify(reasons), JSON.stringify(asked.map((q) => q.why)));
    check("2 session: a weak topic's chip is warn", asked.filter((q) => q.why.startsWith("נושא חלש")).every((q) => /\bwarn\b/.test(q.whyClass ?? "")), JSON.stringify(asked.map((q) => q.whyClass)));
    // The end
    const score = await text(page, ".pq-score");
    const lines = (await page.locator(".sm-end .sm-end-row").allInnerTexts()).map(norm);
    const wantLines = [
      `${HEAD(4)} · 1 מתוך 1 · חוזרת בעוד 3 ימים`,
      `${HEAD(2)} · 6 מתוך 7 · נושא חלש · טעות חוזרת מחר`,
      `${HEAD(1)} · 1 מתוך 1 · חוזרת בעוד 14 ימים`,
      `${HEAD(3)} · 0 מתוך 1 · טעות חוזרת מחר`,
    ].map(norm);
    check("2 end: the score, 8 of 10", score.startsWith("8 מתוך 10 נכונות"), score);
    check("2 end: a line per topic in the order asked", JSON.stringify(lines) === JSON.stringify(wantLines), JSON.stringify(lines));
    const endBtns = { again: await text(page, ".pq-smart-again"), againPrimary: await page.locator(".pq-smart-again").evaluate((e) => e.classList.contains("primary")), back: await text(page, ".pq-back") };
    check("2 end: ״עוד סבב״ the primary, and ״חזרה להיום״", endBtns.again === W.again && endBtns.againPrimary && endBtns.back === W.back, JSON.stringify(endBtns));
    steps["2 end lines"] = lines;
    await shot(page, "smart-04-end", { top: true });
    // ״עוד סבב״: chosen again; what was answered is not in it (CA2-5 still due, TH1-5 new).
    const calls0 = M.calls.filter((c) => c.who === uid).length;
    await page.locator(".pq-smart-again").click();
    const r2 = await onScreen(page);
    const round2 = sentTo(uid);
    check(
      "2 again: ״עוד סבב״ reads the pools again: 9 questions, CA2 first; none of the round just answered",
      M.calls.filter((c) => c.who === uid).length === calls0 + 1 && r2.pos === "שאלה 1 מתוך 9" && r2.id === CA[1] && !round2.some((x) => plan.includes(x.question_id)),
      JSON.stringify({ r2, sent: named(round2.map((x) => x.question_id)) }),
    );
    await answerOne(page, true); // CA2
    await toNext(page);
    await answerOne(page, true); // TH5
    await toNext(page);

    /* 3. The next study day: her answers a day earlier, and the round saved a day earlier */
    for (const a of P.answers) if (a.user_id === uid) a.answered_at = iso(Date.parse(a.answered_at) - DAY);
    const key = `study-session:${uid}:s.${G}|10`;
    const moved = await page.evaluate((k) => {
      const s = JSON.parse(sessionStorage.getItem(k) || "null");
      if (!s) return false;
      s.shownAt -= 86_400_000;
      sessionStorage.setItem(k, JSON.stringify(s));
      return true;
    }, key);
    await page.reload();
    const n1 = await onScreen(page);
    const sentNext = sentTo(uid).map((x) => x.question_id);
    const rew = A2.reads(db, uid, G, new Date().toISOString()).rewordings().map((w) => w.question_id);
    check(
      "3 next day: the round saved yesterday is over; a new one, chosen afresh (7: CA3 first)",
      moved && n1.pos === "שאלה 1 מתוך 7" && n1.id === CA[2],
      JSON.stringify({ moved, n1, sent: named(sentNext) }),
    );
    check(
      "3 next day: yesterday's two mistakes are ״בניסוח אחר״ and never in ״תרגול חכם״",
      rew.includes(LD[0]) && rew.includes(TH[5]) && !sentNext.includes(LD[0]) && !sentNext.includes(TH[5]),
      JSON.stringify({ rew: named(rew), sent: named(sentNext) }),
    );
    page = await open("טל", "/?v=today", { storage: noTips(uid) });
    await page.locator(".sm-card").waitFor({ timeout: 15000 });
    const rows = (await page.locator("ul.t-queue li.t-row").allInnerTexts()).map(norm);
    check("3 next day: ״היום״ has ״2 טעויות בניסוח אחר״", rows.some((r) => r.includes("2 טעויות בניסוח אחר")), JSON.stringify(rows));
    const mixNext = await text(page, ".sm-card .sm-mix");
    check("3 next day: the card counts only its own (7: 3 back, 4 new)", mixNext === "תרגול חכם · 7 שאלות · 3 חוזרות · 4 חדשות", mixNext);
    prim = await primaries(page);
    check("3 next day: with a queue, ״להתחיל״ is the one primary (the card's button is not)", prim.length === 1 && !/\bsm-go\b/.test(prim[0]) && !(await page.locator(".sm-go").evaluate((e) => e.classList.contains("primary"))), JSON.stringify(prim));
  });

  /* ── 4. With a queue: its questions are left out ── */
  scenario(4, "queue left out", async () => {
    const uid = member("גיל");
    const CA = [0, 1, 2, 3, 4].map(() => addQ(1));
    CA.forEach((q, i) => answer(uid, q, at(3, i), true)); // all back today
    const TH = [0, 1, 2].map(() => addQ(3));
    // Today's queue: the danger row (CA1, asked as CA2) and a quiz return (CA3); CA4 hidden on this device.
    db.todayMock.danger.push({ user_id: uid, question_id: CA[0], ask_id: CA[1], lecture_id: L, wrong_at: iso(at(1)) });
    db.todayMock.returns.push({ user_id: uid, question_id: CA[2], lecture_id: L, wrong_at: iso(at(1)), step: 1, choice: 0, bet: 2, fixed_in_discussion: false });
    const page = await open("גיל", "/?v=today", { storage: { ...noTips(uid), [`study-question-hidden:${uid}`]: JSON.stringify([CA[3]]) } });
    await page.locator(".sm-card").waitFor({ timeout: 15000 });
    const call = lastCall(uid);
    const hidden = call?.body.p_hidden ?? [];
    check("4 queue: the danger row's two questions, the quiz return and the hidden one are sent in p_hidden", [CA[0], CA[1], CA[2], CA[3]].every((id) => hidden.includes(id)), named(hidden));
    const mix = await text(page, ".sm-card .sm-mix");
    check("4 queue: the card counts only what is left (CA5 back, three new)", mix === "תרגול חכם · 4 שאלות · אחת חוזרת · 3 חדשות", mix);
    const prim = await primaries(page);
    check("4 queue: ״להתחיל״ is the one primary; the card is under the queue", prim.length === 1 && !/\bsm-go\b/.test(prim[0]) && (await count(page, "ul.t-queue li.t-row")) >= 2, JSON.stringify(prim));
    await shot(page, "smart-02-today-with-queue", { at: ".sm-card" });
    await page.locator(".sm-card .sm-go").click();
    await until(async () => search(page).get("s") === `s.${G}`, 15000, "the session");
    const asked = await solve(page);
    check("4 queue: the session asks CA5 and the three new ones, none of the queue's or the hidden one", named(asked.map((q) => q.id)) === named([CA[4], TH[2], TH[1], TH[0]]), named(asked.map((q) => q.id)));
  });

  /* ── 5. Practice first's cards come first ── */
  scenario(5, "practice first first", async () => {
    if (!flags.practiceFirst) return;
    const uid = member("עדי");
    [0, 1, 2].map(() => addQ(3));
    db.reads.push({ id: `sm${db.reads.length + 1}`, lecture_id: L, user_id: uid, read_at: iso(Date.now() - 2 * 60_000) });
    let page = await open("עדי", "/?v=today", { storage: noTips(uid) });
    await page.locator(".pf-today").waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    check("5 first: a lecture read today: its card, not ״תרגול חכם״ (not read)", (await page.locator(".pf-today").getAttribute("data-state")) === "read" && (await count(page, ".sm-card")) === 0 && !lastCall(uid), String(await page.locator(".pf-today").getAttribute("data-state")));
    require("./mocks/courses.cjs").ensure(db);
    const course = db.coursesMock.rows.find((r) => r.name_key === pfMock.keyOf(db.lectures.find((l) => l.id === L).course));
    course.exam_date = dateOfDay(calendarDay(Date.now()) + 10);
    try {
      page = await open("עדי", "/?v=today", { storage: noTips(uid) });
      await page.locator(".pf-exam").waitFor({ timeout: 15000 });
      await page.waitForTimeout(800);
      check("5 first: an exam in 10 days: the exam card, not ״תרגול חכם״", (await count(page, ".pf-exam")) === 1 && (await count(page, ".sm-card")) === 0 && !lastCall(uid), String(await count(page, ".sm-card")));
    } finally {
      course.exam_date = null;
    }
    db.reads = db.reads.filter((r) => r.user_id !== uid);
    page = await open("עדי", "/?v=today", { storage: noTips(uid) });
    await page.locator(".sm-card").waitFor({ timeout: 15000 });
    check("5 first: with neither, ״תרגול חכם״", (await text(page, ".sm-card .sm-mix")) === "תרגול חכם · 3 שאלות · 3 חדשות", await text(page, ".sm-card .sm-mix"));
  });

  /* ── 6. Nothing to choose, and a failed read ── */
  scenario(6, "nothing to choose", async () => {
    const uid = member("רון");
    const qs = [0, 1, 2].map(() => addQ(1));
    qs.forEach((q, i) => answer(uid, q, earlierToday(i), true));
    let page = await open("רון", "/?v=today", { storage: noTips(uid) });
    await page.locator("main .t-practice").first().waitFor({ timeout: 15000 });
    await until(async () => Boolean(lastCall(uid)), 15000, "the read");
    await page.waitForTimeout(600);
    let prim = await primaries(page);
    check("6 none: every question answered today: the practice card as before, one primary", (await count(page, ".sm-card")) === 0 && (await count(page, "main [aria-labelledby=t-practice-h]")) === 1 && prim.length === 1, JSON.stringify(prim));
    M.failNext = true;
    page = await open("רון", "/?v=today", { storage: noTips(uid) });
    await page.locator("main .t-practice").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    prim = await primaries(page);
    check("6 failed: a failed read: the practice card, no error line, one primary", !M.failNext && (await count(page, ".sm-card")) === 0 && (await count(page, "main .a-error, main [role=alert]")) === 0 && prim.length === 1, JSON.stringify(prim));
    page = await open("רון", `/?v=practice&s=s.${G}&n=10`, { storage: noTips(uid) });
    await page.getByText(W.empty).waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: W.back }).click();
    await until(async () => search(page).get("v") === "today" || new URL(page.url()).search === "", 15000, "Today");
    await page.locator("main.today .t-practice").first().waitFor({ timeout: 15000 });
    check("6 empty: the session says why, and ״חזרה להיום״ goes back", (await count(page, "main.today .t-practice")) > 0, page.url());
  });

  /* ── 7. ״הנושאים שלך״ ── */
  scenario(7, "topics", async () => {
    const uid = member("מאיה");
    // Thiazides (part 3): 22 questions, 18 right 5 days ago (a range). Loop diuretics (part 2): 3 of 7 right
    // 10 days ago (weak), with one due, two never answered. Carbonic anhydrase (part 1): 4 of 4. Osmotic (part 5): 2.
    const TH = Array.from({ length: 22 }, () => addQ(3));
    TH.forEach((q, i) => answer(uid, q, at(5, i), i >= 4));
    const LD = Array.from({ length: 9 }, (_, i) => addQ(2, i >= 7 ? { anchor: 9 - i } : {}));
    LD.slice(0, 7).forEach((q, i) => answer(uid, q, at(10, i), i < 3));
    const CA = Array.from({ length: 4 }, () => addQ(1));
    CA.forEach((q, i) => answer(uid, q, at(2, i), true));
    [0, 1].map(() => addQ(5)).forEach((q, i) => answer(uid, q, at(1, i), true));
    const ready = A2.reads(db, uid, G, new Date().toISOString()).readiness();
    const th = ready.find((r) => r.part_idx === 3);

    let page = await open("מאיה", "/?v=progress", { storage: noTips(uid) });
    await page.locator(".sm-topics .sm-topic").first().waitFor({ timeout: 15000 });
    const head = await text(page, ".sm-topics .a-sec");
    const rows = await page.locator(".sm-topics .sm-topic").evaluateAll((els) =>
      els.map((e) => ({ name: (e.querySelector(".sm-topic-name bdi")?.textContent ?? "").replace(/[‎‏⁦-⁩]/g, "").trim(), weak: Boolean(e.querySelector(".sm-weak")), tile: (e.querySelector(":scope > b")?.textContent ?? "").trim(), go: e.querySelector(".sm-topic-go")?.getAttribute("href") ?? "" })),
    );
    steps["7 rows"] = rows;
    check("7 topics: ״הנושאים שלך״ with ״רק לך · 28 ימים״, instead of the readiness list", head.includes(W.topics) && head.includes(W.only) && (await count(page, ".progress-screen .pr-ready")) === 1 && !(await page.locator(".progress-screen").innerText()).includes("מוכנות לפי נושא"), head);
    check(
      "7 topics: weakest first: Loop diuretics (3/7, ״חלש״), Thiazides (its range), Carbonic anhydrase (4/4), then under 3 answers",
      rows.length === 4 && rows[0].name === HEAD(2) && rows[0].weak && rows[0].tile === "3/7" && rows[1].name === HEAD(3) && rows[1].tile === `${th.lo}–${th.hi}%` && !rows[1].weak &&
        rows[2].name === HEAD(1) && rows[2].tile === "4/4" && rows[3].name === HEAD(5) && rows[3].tile === "2 תשובות",
      JSON.stringify(rows),
    );
    const note = await text(page, ".sm-topics-note");
    check("7 topics: what weak means, and readiness's meter", note.startsWith(W.note) && note.includes(`הכי קרוב: ${HEAD(2)}, עוד 13 תשובות.`), note);
    check("7 topics: each ״לתרגל ‹״ opens its part's round", rows.every((r) => /[?&]s=n\.[0-9a-f-]{36}\.\d+/.test(decodeURIComponent(r.go))) && decodeURIComponent(rows[0].go).includes(`s=n.${L}.2`), JSON.stringify(rows.map((r) => r.go)));
    await shot(page, "smart-05-topics", { at: ".sm-topics" });
    // ?v=progress&x=topics opens at the list; the hub's ״לפי נושא ‹״ leads there.
    page = await open("מאיה", "/?v=practice", { storage: noTips(uid) });
    await page.getByRole("link", { name: "לפי נושא" }).click();
    await until(async () => search(page).get("v") === "progress" && search(page).get("x") === "topics", 15000, "?v=progress&x=topics");
    await page.locator(".sm-topics .sm-topic").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    const place = await page.evaluate(() => {
      const top = document.querySelector(".sm-topics")?.getBoundingClientRect().top ?? 9999;
      const head = document.querySelector(".ph-head")?.getBoundingClientRect().bottom ?? 0;
      return { top: Math.round(top), head: Math.round(head), y: Math.round(window.scrollY), room: document.documentElement.scrollHeight - innerHeight };
    });
    check("7 topics: the hub's ״לפי נושא ‹״ opens ?v=progress&x=topics at the list", place.top <= Math.max(place.head, 0) + 24 || (place.room <= place.y + 2 && place.top < 400), JSON.stringify(place));
    // ״לתרגל ‹״ on the weak topic: due first, then never answered in reading order, then the rest.
    await page.locator(".sm-topic", { hasText: HEAD(2) }).locator(".sm-topic-go").click();
    await until(async () => search(page).get("s") === `n.${L}.2`, 15000, "the topic's round");
    const first = await onScreen(page);
    const title = await text(page, ".ph-head h1");
    check("7 round: ״תרגול · Loop diuretics״", title === `תרגול · ${HEAD(2)}`, title);
    const asked = [first.id ? first : null];
    // LD answered 10 days ago: the 4 wrong ones are ״בניסוח אחר״ (left out); the 3 right ones are due (3 days after).
    const plan = [LD[0], LD[1], LD[2], LD[8], LD[7]];
    const whys = ["חוזרת אחרי 3 ימים", "חוזרת אחרי 3 ימים", "חוזרת אחרי 3 ימים", "עוד לא ענית עליה", "עוד לא ענית עליה"];
    const all = await solve(page);
    check("7 round: due first, then never answered in reading order (״עוד לא ענית עליה״); the mistakes stay ״בניסוח אחר״", named(all.map((q) => q.id)) === named(plan) && JSON.stringify(all.map((q) => q.why)) === JSON.stringify(whys), `${named(all.map((q) => q.id))} ${JSON.stringify(all.map((q) => q.why))}`);
    const call = lastCall(uid);
    check("7 round: the part's read (p_lecture, p_part)", call?.body.p_lecture === L && call?.body.p_part === 2, JSON.stringify(call?.body));
    const back = await text(page, ".pq-back");
    await page.locator(".pq-back").click();
    await until(async () => search(page).get("v") === "progress" && search(page).get("x") === "topics", 15000, "back to the topics");
    check("7 round: its end goes back to the topics (״חזרה לנושאים״)", back === W.backTopics && asked.length === 1, back);
  });

  /* ── 8. Without the flag ── */
  const flagOff = async () => {
    const uid = member("פלג");
    const qs = [0, 1, 2].map(() => addQ(1));
    qs.forEach((q, i) => answer(uid, q, at(3, i), true));
    let page = await open("פלג", "/?v=today", { storage: noTips(uid) });
    await page.locator("main .t-practice").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    check("8 off: ״היום״'s practice card as before", (await count(page, ".sm-card")) === 0 && (await count(page, "main .t-practice")) >= 1, "");
    // The gate shows the nearest route that is on while rendering (as review's s=u.<lecture>): practice,
    // with no notice, so the address is left as it was.
    page = await open("פלג", `/?v=practice&s=s.${G}&n=10`, { storage: noTips(uid) });
    await page.locator("main.practice-home").waitFor({ timeout: 15000 });
    check("8 off: ?v=practice&s=s.<group> lands on practice, with no notice", (await text(page, ".ph-head h1")) === "תרגול" && (await count(page, ".practice-session, .a-toast")) === 0, await text(page, ".ph-head h1"));
    page = await open("פלג", `/?v=practice&s=n.${L}.1&n=10`, { storage: noTips(uid) });
    await page.locator("main.practice-lecture").waitFor({ timeout: 15000 });
    check("8 off: ?v=practice&s=n.<lecture>.<part> lands on the lecture's practice", (await count(page, ".practice-session, .a-toast")) === 0, page.url());
    page = await open("פלג", "/?v=progress&x=topics", { storage: noTips(uid) });
    await page.locator(".progress-screen .pr-ready").waitFor({ timeout: 15000 });
    const main = await page.locator(".progress-screen").innerText();
    check("8 off: the readiness list as before", main.includes("מוכנות לפי נושא") && !main.includes(W.topics), "");
    page = await open("פלג", "/?v=practice", { storage: noTips(uid) });
    await page.waitForTimeout(1500);
    check("8 off: no ״לפי נושא״ on the hub", (await count(page, ".practice-topics")) === 0, "");
    check("8 off: section P 3 is never called", M.calls.length === 0, JSON.stringify(M.calls.slice(0, 2)));
  };

  try {
    if (!flags.smart) {
      try {
        await flagOff();
      } catch (e) {
        check("8 off: ran to the end", false, e.message.split("\n")[0]);
      }
    } else {
      for (const s of scenarios.sort((a, b) => a.n - b.n)) {
        if (ONLY && !ONLY.has(s.n)) continue;
        M.failNext = false;
        const t0 = Date.now();
        try {
          await s.fn();
        } catch (e) {
          check(`${s.n} ${s.name}: ran to the end`, false, e.message.split("\n")[0]);
        }
        steps[`${s.n} ${s.name}: seconds`] = Math.round((Date.now() - t0) / 1000);
        retireAll();
        await closeAll();
      }
    }
  } finally {
    await closeAll();
    await browser.close();
    await mock.close();
    fs.writeFileSync(path.join(out, "index.txt"), [...new Set(shots)].join("\n") + "\n");
    steps.a11y = a11y;
    steps.problems = mock.problems;
    console.log(JSON.stringify(steps, null, 2));
    if (failures || a11y.length || mock.problems.length) process.exitCode = 1;
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
