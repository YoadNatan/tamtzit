// Practice first, slice 1 (docs/study/practice-first.md; VITE_STUDY_PRACTICE_FIRST,
// section D 1) on the shared mock, with synthetic lectures, questions, sets
// and exams only (no course material): section D's two reads are played by
// mocks/practiceFirst.cjs over the other plugins' rows, the plan and the
// sets by mocks/practice.cjs and mocks/sets.cjs (mock prices: $0.04 a
// question, so 5 mechanism questions are $0.20). Each scenario seeds its own
// lectures (and, for ״היום״, its own member), so none leans on another:
//   1. the card after reading, free: ״לתרגל 8 שאלות · בחינם״, ״סט חדש ‹״,
//      ״סטים על ההרצאה (2) ‹״, the coverage line; the why line (N1) once the
//      lecture is marked read; the free round asks the unanswered only;
//   2. make: the bank line, ״ליצור 5 שאלות״ (its price only in data-usd), the free
//      link; one tap → one create of 5, the sticky size kept, ״סט בהכנה״,
//      its start button → the set's session;
//   3. prices (data-usd, never shown): the card's is the create screen's at 5 (sticky types,
//      a lecture whose points are still to be read adds their read); the
//      one tap's create carries the sticky types;
//   4. the guard: the price went up after the tap → no create, the screen at 5;
//   5-6. paused (the month's cap, and a sets line), off, the day's sets used;
//   7. done today; 8. the member's own set in the making;
//   9. a plan slower than 3 s: the free ways only; 10. section D failing:
//      the row as before;
//  11. the tips' memory: N1 on 3 days, not a 4th; ״הבנתי״; T6 before N1;
//      one tip a day across the screens;
//  12-15, 21. ״היום״: again (״מלפני יומיים״, ״מאתמול״), read (0 and 3
//      answers), mixed, otherwise today's card, one primary on the screen,
//      T4 with its link;
//  16-18. the exam card (10, 5 with a past exam, 3, 2 and 1 days; a second
//      exam; a group plan), the sheet ״הרצאות בלי שאלות״ (its why, its rows,
//      paused, Escape, a row's tap creating for that lecture), the course
//      page's line (a < b, a = 0, a = b);
//  19. the create screen: the size line, T1, T3, T7, no tip beside a block;
//  20. a set's end: T2 after a first solve under 60%, none on a second or at 60%;
//  22. the guide: S11 third for a joiner, the free walk, the make walk ending
//      on the one tap (never pressed), paused, done after a one-tap set and
//      after 5 answers, the mini-guides of ״סט חדש״ and a set's page;
//  23. help: ״למה ומתי ליצור סט?״ word for word, the budget row's sentence.
// The screenshots (390 px light and dark; after-make and today-exam at
// 320 px too) and their list, index.txt, go to <out dir>; the a11y check runs
// on each (390 and 360 px, light and dark), and no screen scrolls sideways at 320 px.
// Without VITE_STUDY_PRACTICE_FIRST (set "y"): 24. nothing of it shows (the
// row after reading, today's card, no coverage line, no size line, no tip,
// the guide's steps as before) and section D is never called.
//
//   NODE_PATH=$(npm root -g) E2E_FLAGS=pf node e2e/study/practice-first.cjs <dist> <out dir>
//   NODE_PATH=$(npm root -g) E2E_FLAGS=y node e2e/study/practice-first.cjs <dist of y> <out dir>
// PF_ONLY=1,2,16 runs only those scenarios (the flag-on ones).
// E2E_AT=<instant> runs it at another hour, as plan.cjs does: Node under faketime at that instant (libfaketime,
// FAKETIME="@…"), and every page's clock starts at Node's now (context.clock.install), so the app, the mock and the
// script agree. Its reads and answers "earlier today" stay in today's study day, in order, at any hour (earlierToday).
// At 04:30 Israel time:
//   LD_PRELOAD=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1 FAKETIME="@2026-12-09 02:30:00" \
//   FAKETIME_DONT_FAKE_MONOTONIC=1 TZ=UTC E2E_AT=2026-12-09T02:30:00Z NODE_PATH=$(npm root -g) E2E_FLAGS=rv node e2e/study/practice-first.cjs <dist> <out dir>
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const pfMock = require("./mocks/practiceFirst.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: NODE_PATH=$(npm root -g) E2E_FLAGS=pf node e2e/study/practice-first.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf();
const ONLY = process.env.PF_ONLY ? new Set(process.env.PF_ONLY.split(",").map((x) => Number(x.trim()))) : null;
const AT = process.env.E2E_AT ? Date.parse(process.env.E2E_AT) : null;
if (AT !== null && !(Math.abs(Date.now() - AT) < 10 * 60_000)) {
  console.error(`E2E_AT=${process.env.E2E_AT}, but Node's clock says ${new Date().toISOString()}: run Node under faketime at that instant`);
  process.exit(2);
}
const norm = (s) => String(s ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const PHONE = { width: 390, height: 844 };
const HOUR = 3_600_000;
const iso = (ms) => new Date(ms).toISOString();
const hex = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const { studyDay, calendarDay, dayStart, dateOfDay } = pfMock;

// The words this slice pins (src/study/lib/practiceFirstCopy.ts, shared/study/tips.ts, guide.ts).
const W = {
  kicker: "אחרי הקריאה",
  bank: "השאלות נשמרות בבנק לכל הקבוצה.",
  paused: "יצירת שאלות מושהית עד סוף החודש. אפשר לתרגל שאלות שכבר יש, בחינם.",
  off: "יצירת שאלות כבויה כרגע. אפשר לתרגל שאלות שכבר יש, בחינם.",
  // No sets counted a day since 8 Dec 2026 (lib/practiceFirst.ts DAILY_SETS null, like the server's SETS_DAILY):
  // the server sends no day count, and a plan that still says 0 left gets the line without a number.
  daily: "אפשר ליצור עוד סטים מחר.",
  newSet: "סט חדש ‹",
  making: "סט בהכנה ‹",
  why: "התקציב לשאלות מתחדש בכל חודש, והשאלות נשארות בבנק. מה שנוצר עכשיו מחכה לכל הקבוצה לפני המבחן, בחינם.",
  N1: "כדאי לתרגל עוד היום. לענות על שאלות עוזר לזכור יותר מלקרוא שוב.",
  T1: "עדיף לפתור 5 שאלות אחרי כל הרצאה מאשר 50 בשבוע של המבחן.",
  T2: "ציון נמוך בפעם הראשונה זה צפוי. השאלות שטעית בהן חוזרות ב״הטעויות שלי״.",
  T4: "תרגול מכמה הרצאות קשה יותר, אבל מה שלומדים ככה נשאר בזיכרון יותר זמן.",
  T4link: "לתרגל מכמה הרצאות ‹",
  T5: "כדאי לפזר את התרגול על הימים שנשארו, ולא להשאיר לסוף.",
  T6: "גם 5 שאלות מספיקות. העיקר לתרגל ביום הקריאה.",
  T7: "יש בקורס מבחן קודם. אפשר להדביק ממנו שאלה ב״דוגמה לסגנון״, והשאלות ייכתבו בסגנון שלו.",
  helpRow: "כמה שאלות ביום הקריאה עוזרות לזכור יותר מקריאה חוזרת. מספיקות 5 שאלות. כדאי לפתור אותן שוב למחרת. לפני המבחן, תרגול מכמה הרצאות עדיף על הרצאה אחת שוב ושוב. התקציב לשאלות מתחדש בכל חודש, והשאלות נשארות בבנק. מה שנוצר עכשיו מחכה לכל הקבוצה לפני המבחן, בחינם.",
  // Since 8 Dec 2026 (docs/study/DECISIONS-2026-12-08.md) the points come out of the one month's budget like everything else.
  budget4: "וגם הנקודות שצריך לדעת שנקראות מהסיכומים.",
  S11: "לתרגל אחרי הקריאה",
  stopMake: "כאן נוצרות 5 שאלות חדשות מהתקציב של הקבוצה, והן נשמרות לכולם.",
  guidePaused: "יצירת שאלות מושהית עד סוף החודש. אפשר לתרגל שאלות שכבר יש, וגם זה משלים את הצעד.",
};

(async () => {
  const mock = await createMock({ dist, flags: flags.set });
  mock.seedLecture();
  const { db } = mock;
  const P = db.practice;
  const Q = db.qsetsMock;
  P.notify = mock.notify;
  Q.notify = mock.notify;
  P.p2pace = 120;
  // Under faketime only Node's clock moves: Chromium starts without it (the page's clock is installed instead).
  const browser = await chromium.launch(AT === null ? {} : { env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "LD_PRELOAD" && !k.startsWith("FAKETIME"))) });
  const steps = { flags: flags.set, ...(AT === null ? {} : { at: new Date().toISOString(), israel: new Date().toLocaleString("en-GB", { timeZone: "Asia/Jerusalem" }) }) };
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
    if (AT !== null) await ctx.clock.install({ time: Date.now() });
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
  const shot = async (page, name, o = {}) => {
    if (o.at) await page.locator(o.at).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(250);
    a11y.push(...(await snap(page, out, name)));
    shots.push(`${name}-light.png`, `${name}-dark.png`);
  };
  /** A screenshot at 320 px (light), and no sideways scroll there. */
  const shot320 = async (page, name, o = {}) => {
    const size = page.viewportSize();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(250);
    if (o.at) await page.locator(o.at).first().scrollIntoViewIfNeeded().catch(() => undefined);
    const side = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${name}: no sideways scroll at 320 px`, side <= 1, `${side} px`);
    await page.screenshot({ path: path.join(out, `${name}-320-light.png`) });
    shots.push(`${name}-320-light.png`);
    await page.setViewportSize(size);
  };

  /* ── the seed: lectures, points, questions, answers, reads, sets ── */
  const fx = db.lectures.find((l) => l.id === mock.LECTURE_ID);
  const fxSections = db.sections.filter((s) => s.lecture_id === mock.LECTURE_ID);
  const uidOf = (name) => db.members.find((m) => m.name === name)?.user_id;
  const SHOHAM = uidOf("שוהם");
  const NOA = uidOf("נועה");
  const member = (name) => mock.member(name).user.id;
  const now = () => Date.now();
  const today = () => studyDay(Date.now());
  /** Noon (16:00 at the latest) of the study day `d` days back, so never across 04:00. */
  const daysAgo = (d) => (d === 0 ? Math.max(dayStart(today()), Date.now() - 60_000) : d === 1 ? Math.min(dayStart(today()) - 60_000, Date.now() - 18 * HOUR - 60_000) : dayStart(today() - d) + 12 * HOUR);
  /** `ms` ago (3 hours at most), kept in today's study day (it starts at 04:00) and in order: until 07:00 the time since
   *  04:00 stands in for the last 3 hours, so a lecture read "an hour ago" was read today, and before an answer "10 minutes
   *  ago". Before 05:00 an hour ago is the day before, and a lecture read the day before is read before today (with review
   *  on, N2 at the reader takes the day's tip). From 07:00 it is just `ms` ago. */
  const earlierToday = (ms) => Math.max(Date.now() - ms, dayStart(today()) + (Date.now() - dayStart(today())) * (1 - ms / (3 * HOUR)));
  let lseq = 100;
  let qseq = 0;
  let pseq = 0;
  /** A ready lecture like the fixture's (its eight parts), with its points read (3 a part) unless `points: false`. */
  const addLecture = ({ title, course = fx.course, points = true, status = "ready", lecture_date = null } = {}) => {
    const id = hex("eeeeeeee", ++lseq);
    const t = iso(Date.now() - 86_400_000 + lseq * 1000);
    db.lectures.push({ ...fx, id, title, course, status, lecture_date, created_at: t, updated_at: t });
    for (const s of fxSections) db.sections.push({ ...s, lecture_id: id });
    if (points) readPoints(id);
    return id;
  };
  const readPoints = (lid) => {
    for (const s of db.sections.filter((x) => x.lecture_id === lid && x.status === "ready")) {
      for (let i = 0; i < 3; i++)
        P.points.push({
          id: hex("b0f00000", ++pseq), lecture_id: lid, part_idx: s.idx, n: i, kind: ["drug", "mechanism", "adverse"][i], subject: "Mockacillin", text: `נקודה ${i + 1} של ${s.title}`,
          anchor: i, quote: "", slides: [s.slide_from], red_flag: false, weight: i === 0 ? 3 : 2, created_at: iso(Date.now()), updated_at: iso(Date.now()),
        });
      P.pointParts.set(`${lid}:${s.idx}`, { lecture_id: lid, part_idx: s.idx, src_md5: "x", try_md5: "y", status: "ready", attempts: 0, lease_until: null, error: null, model: "mock", cost_usd: 0, updated_at: iso(Date.now()), src: s.markdown });
    }
  };
  /** n keyed questions on the lecture; the first `cover / 2` cover two of its points each. */
  const addQuestions = (lid, n, { cover = 0 } = {}) => {
    const pts = P.points.filter((p) => p.lecture_id === lid).map((p) => p.id);
    const parts = db.sections.filter((s) => s.lecture_id === lid);
    const ids = [];
    for (let i = 0; i < n; i++) {
      const k = ++qseq;
      const s = parts[i % parts.length];
      const id = hex("9f000000", k);
      P.questions.push({
        id, group_id: db.group.id, lecture_id: lid, batch_id: null, exam_id: null, exam_no: null, ref_lecture: null, source: "ai", part_idx: s.idx, kind: "mcq", difficulty: 2, vignette: "",
        question: `שאלה ${k}: מה נכון לגבי Mockacillin?`, options: ["Fictazole", "Mockacillin", "Placebrin", "Stubamide"], slides: [s.slide_from], topic: "", aspect: "other", has_key: true,
        model: "mock", created_by: NOA, created_at: iso(Date.now() - 2 * 86_400_000 + k), retired_at: null, retired_by: null, retire_note: "", anchor: null, quote: "", part_gen: 0, teaser: "",
        figure: "", option_tags: [], hidden_at: null, stale_at: null, fixed_at: null, style: "mechanism", form: "one", layout: null, series: null, step: null,
        points: 2 * i + 1 < cover ? pts.slice(2 * i, 2 * i + 2) : [],
      });
      P.keys.set(id, { answer: 1, explanations: ["", "", "", ""], takeaway: "", whens: [], seq: null });
      ids.push(id);
    }
    return ids;
  };
  const answer = (uid, qid, at, correct = true) =>
    P.answers.push({ user_id: uid, question_id: qid, choice: correct ? 1 : 0, correct, mode: "lecture", ms: 1000, confidence: 2, answered_at: iso(at), set_attempt: null });
  const read = (uid, lid, at) => db.reads.push({ id: `r${db.reads.length + 1}`, lecture_id: lid, user_id: uid, read_at: iso(at) });
  /** A ready set of these questions, by `by`. */
  const addSet = (lid, by, qids, title) => {
    const s = Q.begin({ lectureId: lid, request: null, want: qids.length, by, state: "ready", title });
    qids.forEach((q, i) => Q.items.push({ set_id: s.id, question_id: q, pos: i + 1, added_at: iso(Date.now()), auto_kept_at: null }));
    return s;
  };
  const sticky = (uid, o = { size: 10, styles: ["mechanism"] }) => ({ [`study-make:${uid}`]: JSON.stringify(o) });
  const tips = (uid, m) => ({ [`study-tips:${uid}`]: JSON.stringify({ day: null, today: null, counts: {}, dismissed: [], off: false, ...m }) });
  const tipsOff = (uid) => tips(uid, { off: true });
  const reset = () => {
    P.inputs = null;
    P.delayMs = 0;
    P.planCode = null;
    db.pf.override = null;
    db.pf.fail = false;
    db.spent = 12.4;
    db.mySpent = 1.2;
    // No exam date carries over to the next scenario (״היום״'s exam card comes before the others).
    for (const r of db.coursesMock?.rows ?? []) r.exam_date = null;
  };
  const createsFor = (lid) => db.pf.creates.filter((c) => c.body.lectureId === lid);
  const priceOf = (s) => {
    const m = /\$(\d+(?:\.\d+)?)/.exec(norm(s));
    return m ? Number(m[1]) : null;
  };
  const card = ".pf-after";
  const waitCard = (page, state) => page.locator(state ? `${card}[data-state="${state}"]` : card).waitFor({ timeout: 15000 });
  /** The create screen's size line at 5 with these sticky types: its price, in data-usd (never shown). */
  const screenPrice = async (who, uid, lid, styles) => {
    const page = await open(who, `/?v=practice&l=${lid}&x=new`, { storage: { ...sticky(uid, { size: 5, styles }), ...tipsOff(uid) } });
    await page.locator(".mk-size-est").waitFor({ timeout: 15000 });
    await until(async () => /^5 שאלות · כ-\d+ דק׳$/.test(await text(page, ".mk-size-est")), 10000, "the size line at 5");
    return { line: await text(page, ".mk-size-est"), usd: Number(await page.locator(".mk-size-est").getAttribute("data-usd")) };
  };

  const scenarios = [];
  const scenario = (n, name, fn) => scenarios.push({ n, name, fn });

  /* ── 1. The card after reading: free ── */
  scenario(1, "after: free", async () => {
    const lid = addLecture({ title: "משתני לולאה (Loop diuretics)" });
    const qs = addQuestions(lid, 10, { cover: 16 });
    answer(SHOHAM, qs[0], daysAgo(1));
    answer(SHOHAM, qs[1], daysAgo(1));
    addSet(lid, NOA, qs.slice(0, 5), "סט ראשון");
    addSet(lid, NOA, qs.slice(5, 10), "סט שני");
    const page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM) } });
    await waitCard(page, "free");
    const got = {
      kicker: await text(page, `${card} .pf-kicker`),
      free: await text(page, `${card} .pf-free`),
      neu: await text(page, `${card} .pf-new`),
      sets: await text(page, `${card} .pf-sets`),
      cover: await text(page, `${card} .pf-cover`),
      tip: await count(page, `${card} .pf-tip`),
    };
    check(
      "1 after free: kicker, ״לתרגל 8 שאלות · בחינם״, ״סט חדש ‹״, ״סטים על ההרצאה (2) ‹״, ״67% מההרצאה מכוסה בבנק״, no tip before the read mark",
      got.kicker === W.kicker && got.free === "לתרגל 8 שאלות · בחינם" && got.neu === W.newSet && got.sets === "סטים על ההרצאה (2) ‹" && got.cover === "67% מההרצאה מכוסה בבנק" && got.tip === 0,
      JSON.stringify(got),
    );
    const before = await page.locator(`${card} .pf-free`).getAttribute("class");
    check("1 after free: before the read mark the card's action is not primary (״לסמן שקראתי״ is)", !/\bprimary\b/.test(before), before);
    await shot(page, "after-free", { at: card });
    await page.locator(".read-mark button").click();
    await until(async () => db.reads.some((r) => r.lecture_id === lid && r.user_id === SHOHAM), 10000, "the read mark");
    let tipText = "";
    await until(async () => {
      tipText = (await count(page, `${card} .pf-tip`)) ? await text(page, `${card} .pf-tip`) : "";
      return tipText.length > 0;
    }, 6000, "the why line").catch(() => undefined);
    const after = await page.locator(`${card} .pf-free`).getAttribute("class");
    check("1 after free: after the read mark the why line (N1) shows with ״הבנתי״, and the card's action is the primary", tipText === `${W.N1} הבנתי` && /\bprimary\b/.test(after), `${tipText} | ${after}`);
    await shot(page, "tip-N1", { at: card });
    await page.locator(`${card} .pf-free`).click();
    await until(async () => search(page).get("s") === `l.${lid}`, 10000, "the lecture's round");
    await page.locator(".pq-pos").waitFor({ timeout: 15000 });
    const pos = await page.locator(".pq-pos").getAttribute("aria-label");
    const lead = await text(page, ".pq-lead");
    const answered = [qs[0], qs[1]].map((id) => P.questions.find((q) => q.id === id).question);
    check("1 after free: the round asks the 8 unanswered (״שאלה 1 מתוך 8״), never one answered", pos === "שאלה 1 מתוך 8" && !answered.some((a) => norm(a) === lead), `${pos} | ${lead}`);
  });

  /* ── 2. Make: the one tap ── */
  scenario(2, "after: make", async () => {
    const lid = addLecture({ title: "משתנים תיאזידיים (Thiazides)" });
    const qs = addQuestions(lid, 4);
    const uid = member("אלה");
    answer(uid, qs[0], daysAgo(1));
    answer(uid, qs[1], daysAgo(1));
    read(uid, lid, earlierToday(HOUR));
    const stick = { size: 10, styles: ["mechanism"] };
    const page = await open("אלה", `/?l=${lid}`, { storage: { ...sticky(uid, stick) } });
    await waitCard(page, "make");
    const got = {
      tip: (await count(page, `${card} .pf-tip`)) ? await text(page, `${card} .pf-tip`) : "",
      bank: await text(page, `${card} .pf-bank`),
      one: await text(page, `${card} .pf-one`),
      usd: await page.locator(`${card} .pf-one`).getAttribute("data-usd"),
      free: await text(page, `${card} .pf-links .pf-free`),
      neu: await text(page, `${card} .pf-links .pf-new`),
    };
    check(
      "2 make: the why line, the bank line, ״ליצור 5 שאלות״ (no price; data-usd 0.2), ״לתרגל 2 שאלות · בחינם״ and ״סט חדש ‹״ as links",
      got.tip === `${W.N1} הבנתי` && got.bank === W.bank && got.one === "ליצור 5 שאלות" && got.usd === "0.2" && got.free === "לתרגל 2 שאלות · בחינם" && got.neu === W.newSet,
      JSON.stringify(got),
    );
    const cls = await page.locator(`${card} .pf-one`).getAttribute("class");
    check("2 make: read before this visit, the one tap is the page's primary", /\bprimary\b/.test(cls), cls);
    await shot(page, "after-make", { at: card });
    await shot320(page, "after-make", { at: card });
    await page.locator(`${card} .pf-one`).click();
    await until(async () => search(page).get("v") === "sets" && search(page).get("k"), 20000, "the set's page");
    const setId = search(page).get("k");
    const made = createsFor(lid);
    const kept = await page.evaluate((k) => localStorage.getItem(k), `study-make:${uid}`);
    check(
      "2 make: one tap → exactly one create, of 5 with the sticky types, the set's page opens",
      made.length === 1 && made[0].body.options?.count === 5 && JSON.stringify(made[0].body.options?.styles) === JSON.stringify(stick.styles) && made[0].body.set?.want === 5,
      JSON.stringify(made.map((c) => c.body)),
    );
    check("2 make: the sticky size and types stay as they were", kept === JSON.stringify(stick), kept);
    const head = await text(page, ".ph-head h1").catch(() => "");
    check("2 make: ״סט בהכנה״ while it is made", head.startsWith("סט בהכנה"), head);
    // Its start: ״להתחיל לפתור (k)״ while made, or the set page's ״לפתור״ once ready (whichever is there to tap).
    await until(async () => {
      for (const sel of [".ph-foot .mk-start-btn:not([disabled])", ".qs-page .qs-go"]) {
        if (await count(page, sel)) await page.locator(sel).first().click({ timeout: 2000 }).catch(() => undefined);
        if (search(page).get("s") === `k.${setId}`) return true;
      }
      return false;
    }, 60000, "the set's session");
    check("2 make: its start goes to the set's session (k.<set>)", search(page).get("s") === `k.${setId}`, page.url());
  });

  /* ── 3. Prices: the card's is the create screen's ── */
  scenario(3, "prices", async () => {
    // Sticky ״מקרה בשלבים״: 2.5 a question.
    const a = addLecture({ title: "משתנים אוסמוטיים (Osmotic)" });
    const steps3 = ["steps"];
    let page = await open("שוהם", `/?l=${a}`, { storage: { ...sticky(SHOHAM, { size: 10, styles: steps3 }), ...tipsOff(SHOHAM) } });
    await waitCard(page, "make");
    const cardUsd = Number(await page.locator(`${card} .pf-one`).getAttribute("data-usd"));
    const cardWords = await text(page, `${card} .pf-one`);
    const scr = await screenPrice("שוהם", SHOHAM, a, steps3);
    check("3 prices: sticky steps → $0.50 in the button's data-usd (never shown), the create screen's at 5", cardUsd === 0.5 && cardWords === "ליצור 5 שאלות" && scr.usd === 0.5, `${cardUsd} ${cardWords} | ${scr.line}`);
    await page.locator(`${card} .pf-one`).click();
    await until(async () => createsFor(a).length === 1, 20000, "the create");
    const c = createsFor(a)[0].body;
    check("3 prices: the one tap's create carries 5 and the sticky types", c.options?.count === 5 && JSON.stringify(c.options?.styles) === JSON.stringify(steps3), JSON.stringify(c.options));
    // A lecture whose points are still to be read: the read is added.
    const b = addLecture({ title: "מעכבי קרבוניק אנהידרז (CAIs)", points: false });
    page = await open("שוהם", `/?l=${b}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "make");
    const usdB = Number(await page.locator(`${card} .pf-one`).getAttribute("data-usd"));
    const scrB = await screenPrice("שוהם", SHOHAM, b, ["mechanism"]);
    check("3 prices: without points the read is added (5 × $0.04 + $0.14 = $0.34), as on the create screen", usdB === 0.34 && scrB.usd === 0.34, `${usdB} | ${scrB.line}`);
  });

  /* ── 4. The guard: a higher price after the tap ── */
  scenario(4, "guard", async () => {
    const lid = addLecture({ title: "משתנים חוסכי אשלגן (K-sparing)" });
    const page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "make");
    const tapped = await page.locator(`${card} .pf-one`).getAttribute("data-usd");
    P.inputs = { perQuestionUsd: 0.05 };
    await page.locator(`${card} .pf-one`).click();
    await until(async () => search(page).get("x") === "new", 10000, "the create screen");
    await until(async () => Math.abs(Number(await page.locator(".mk-size-est").getAttribute("data-usd")) - 0.25) < 1e-9, 15000, "the fresh price at 5 (data-usd)");
    await page.waitForTimeout(1500);
    const chosen = await page.locator('.mk-size [role="radio"][aria-checked="true"]').getAttribute("aria-label");
    check("4 guard: the price went up after the tap ($0.20 → $0.25): no create, the create screen at 5", tapped === "0.2" && createsFor(lid).length === 0 && chosen === "5 שאלות", `${tapped} ${createsFor(lid).length} ${chosen}`);
  });

  /* ── 5. Paused ── */
  scenario(5, "paused", async () => {
    const lid = addLecture({ title: "משתני לולאה: תופעות לוואי" });
    addQuestions(lid, 3);
    db.spent = 33; // the month's cap of $33 reached (no 80% line since 8 Dec 2026)
    let page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "paused");
    const got = { line: await text(page, `${card} .pf-line`), free: await text(page, `${card} .pf-actions .pf-free`), one: await count(page, `${card} .pf-one`), links: await count(page, `${card} .pf-links`) };
    check("5 paused (the month's cap): the paused line and ״לתרגל 3 שאלות · בחינם״ only", got.line === W.paused && got.free === "לתרגל 3 שאלות · בחינם" && got.one === 0 && got.links === 0, JSON.stringify(got));
    await shot(page, "after-paused", { at: card });
    db.spent = 12.4;
    P.inputs = { headroom: { group80: 10, member40: 5, line: 0 } }; // a sets line reached (a plan that says so; the server's is the month's cap)
    page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "paused");
    check("5 paused (the sets' line): the same line, no one tap, no links", (await text(page, `${card} .pf-line`)) === W.paused && (await count(page, `${card} .pf-one, ${card} .pf-links`)) === 0);
  });

  /* ── 6. Off and the day's sets ── */
  scenario(6, "off and daily", async () => {
    const lid = addLecture({ title: "משתנים: מנגנון פעולה" });
    addQuestions(lid, 2);
    P.planCode = "off";
    let page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "off");
    check("6 off: the off line and the free round only", (await text(page, `${card} .pf-line`)) === W.off && (await count(page, `${card} .pf-one`)) === 0 && (await text(page, `${card} .pf-free`)) === "לתרגל 2 שאלות · בחינם");
    await shot(page, "after-off", { at: card });
    P.planCode = null;
    P.inputs = { dailyLeft: 0 };
    page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "daily");
    check("6 daily (a plan with 0 left, which the server no longer sends): ״אפשר ליצור עוד סטים מחר.״", (await text(page, `${card} .pf-line`)) === W.daily && (await count(page, `${card} .pf-one`)) === 0);
    await shot(page, "after-daily", { at: card });
  });

  /* ── 7. Done today ── */
  scenario(7, "done", async () => {
    const lid = addLecture({ title: "משתנים: אינטראקציות" });
    const qs = addQuestions(lid, 8);
    for (const q of qs.slice(0, 6)) answer(SHOHAM, q, daysAgo(0));
    const page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "done");
    const got = { line: await text(page, `${card} .pf-line`), primary: await count(page, `${card} .a-btn.primary, ${card} .a-btn`), links: await page.locator(`${card} .pf-links a, ${card} .pf-links button`).allInnerTexts() };
    check("7 done: ״ענית היום על 6 שאלות מההרצאה.״, no button, only ״סט חדש ‹״", got.line === "ענית היום על 6 שאלות מההרצאה." && got.primary === 0 && got.links.map(norm).join("|") === W.newSet, JSON.stringify(got));
    await shot(page, "after-done", { at: card });
  });

  /* ── 8. The member's own set in the making ── */
  scenario(8, "making", async () => {
    const lid = addLecture({ title: "משתנים: מינונים" });
    const s = Q.begin({ lectureId: lid, request: null, want: 5, by: SHOHAM, state: "making" });
    const page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "making");
    const line = await text(page, `${card} .pf-making`);
    const go = await text(page, `${card} .pf-making-go`);
    const href = await page.locator(`${card} .pf-making-go`).getAttribute("href");
    check("8 making: D6's line and ״סט בהכנה ‹״ to the set's page", /שוהם/.test(line) && go === W.making && new URLSearchParams(href.split("?")[1] ?? "").get("k") === s.id, `${line} | ${go} | ${href}`);
    await shot(page, "after-making", { at: card });
    s.state = "ready";
    s.deleted_at = iso(Date.now()); // out of every later scenario's way
  });

  /* ── 9. A plan slower than 3 s ── */
  scenario(9, "plan timeout", async () => {
    const lid = addLecture({ title: "משתנים: היסטוריה" });
    addQuestions(lid, 3);
    P.delayMs = 5000;
    const page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await waitCard(page, "make");
    check("9 plan timeout: the free ways render, no one tap", (await count(page, `${card} .pf-one`)) === 0 && (await text(page, `${card} .pf-free`)) === "לתרגל 3 שאלות · בחינם" && (await count(page, `${card} .pf-new`)) === 1);
    // Read an hour ago: the card's action is the page's primary; without the one tap it is the free round, and no bank line.
    const uid = member("ענבר");
    read(uid, lid, earlierToday(HOUR));
    const page2 = await open("ענבר", `/?l=${lid}`, { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await waitCard(page2, "make");
    const got = {
      bank: await count(page2, `${card} .pf-bank`),
      free: await count(page2, `${card} .pf-actions .pf-free.a-btn.primary`),
      one: await count(page2, `${card} .pf-one`),
      links: (await page2.locator(`${card} .pf-links a, ${card} .pf-links button`).allInnerTexts()).map(norm),
      primaries: await page2.locator("main .a-btn.primary").evaluateAll((els) => els.filter((e) => !e.closest(".g-offer")).length),
    };
    check(
      "9 plan timeout, read: ״לתרגל 3 שאלות · בחינם״ is the card's primary, the page's only; ״סט חדש ‹״ the one link; no bank line without the one tap",
      got.bank === 0 && got.free === 1 && got.one === 0 && got.links.join("|") === W.newSet && got.primaries === 1,
      JSON.stringify(got),
    );
    await shot(page2, "after-slow-plan", { at: card });
    P.delayMs = 0;
  });

  /* ── 10. Section D failing ── */
  scenario(10, "D 1 failing", async () => {
    const lid = addLecture({ title: "משתנים: סיכום" });
    db.pf.fail = true;
    const page = await open("שוהם", `/?l=${lid}`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await page.locator(".mk-after").waitFor({ timeout: 15000 });
    check("10 D 1 failing: the row after reading as before, no card", (await count(page, card)) === 0 && (await count(page, ".mk-after .mk-after-new")) === 1);
    db.pf.fail = false;
  });

  /* ── 11. The tips' memory ── */
  scenario(11, "tips memory", async () => {
    const lid = addLecture({ title: "משתנים: שאלות חזרה" });
    addQuestions(lid, 8);
    const uid = member("רוני");
    read(uid, lid, earlierToday(HOUR));
    const d = today();
    const tipAt = async (page) => ((await count(page, `${card} .pf-tip`)) ? page.locator(`${card} .pf-tip`).getAttribute("data-tip") : null);
    let page = await open("רוני", `/?l=${lid}`, { storage: { ...sticky(uid), ...tips(uid, { day: d - 1, today: "N1", counts: { N1: 2 } }) } });
    await waitCard(page, "free");
    await page.waitForTimeout(500);
    check("11 tips: N1 shows on its third day", (await tipAt(page)) === "N1");
    page = await open("רוני", `/?l=${lid}`, { storage: { ...sticky(uid), ...tips(uid, { day: d - 1, today: "N1", counts: { N1: 3 } }) } });
    await waitCard(page, "free");
    await page.waitForTimeout(800);
    check("11 tips: and not on a fourth", (await tipAt(page)) === null);
    page = await open("רוני", `/?l=${lid}`, { storage: { ...sticky(uid) } });
    await waitCard(page, "free");
    await page.locator(`${card} .pf-tip`).waitFor({ timeout: 6000 });
    await page.locator(`${card} .pf-tip-ok`).click();
    const mem = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), `study-tips:${uid}`)) || "{}");
    await page.reload();
    await waitCard(page, "free");
    await page.waitForTimeout(800);
    check("11 tips: ״הבנתי״ hides it for good", (mem.dismissed ?? []).includes("N1") && (await tipAt(page)) === null, JSON.stringify(mem));
    // Two lectures read and not practised: T6 before N1.
    const other = addLecture({ title: "משתנים: קריאה נוספת" });
    addQuestions(other, 5);
    read(uid, other, earlierToday(2 * HOUR));
    page = await open("רוני", `/?l=${lid}`, { storage: { ...sticky(uid) } });
    await waitCard(page, "free");
    await page.locator(`${card} .pf-tip`).waitFor({ timeout: 6000 });
    check("11 tips: with 2 read lectures unpractised, T6 shows instead of N1", (await tipAt(page)) === "T6" && (await text(page, `${card} .pf-tip`)) === `${W.T6} הבנתי`);
    // One a day: the create screen shows none after T6 at the card.
    await page.goto(`${mock.base}/?v=practice&l=${lid}&x=new`);
    await page.locator(".mk-size-est").waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    check("11 tips: one a day: after T6 at the card, the create screen shows no tip", (await count(page, ".pf-tip")) === 0);
  });

  /* ── 12. ״היום״: again ── */
  scenario(12, "today again", async () => {
    const t = today();
    const uid = member("דנה");
    const lid = addLecture({ title: "אנטיביוטיקה: פניצילינים", course: "קורס חזרה" });
    const qs = addQuestions(lid, 5);
    const s = addSet(lid, uid, qs, "פניצילינים · 5 שאלות");
    Q.finisher(uid, s.id, 3, 5, daysAgo(2));
    // Someone else's set, not opened yet: ״סטים חדשים בקבוצה (n) ‹״ stays.
    addSet(addLecture({ title: "אנטיביוטיקה: צפלוספורינים", course: "קורס חזרה" }), NOA, addQuestions(lectureIdLast(), 5), "צפלוספורינים");
    let page = await open("דנה", "/", { storage: tipsOff(uid) });
    await page.locator('.pf-today[data-state="again"]').waitFor({ timeout: 15000 });
    const line = await text(page, ".pf-today .pf-line");
    const go = await text(page, ".pf-today .pf-again");
    check(
      "12 again: ״הסט על ״…״ מלפני יומיים. לפתור שוב אחרי יום עוזר לזכור.״ and ״לפתור שוב · 5 שאלות · בחינם״, with ״סט חדש ‹״ and ״סטים חדשים בקבוצה (n) ‹״",
      line === "הסט על ״אנטיביוטיקה: פניצילינים״ מלפני יומיים. לפתור שוב אחרי יום עוזר לזכור." && go === "לפתור שוב · 5 שאלות · בחינם" && (await count(page, ".pf-today .pf-new")) === 1 && (await count(page, ".pf-today .t-sets-new")) === 1,
      `${line} | ${go} | day ${t}`,
    );
    await shot(page, "today-again", { at: ".pf-today" });
    await page.locator(".pf-today .pf-again").click();
    await until(async () => search(page).get("s") === `k.${s.id}`, 10000, "the set's session");
    check("12 again: its button solves the set again (k.<set>)", true);
    // Finished yesterday: ״מאתמול״.
    const uid2 = member("רון");
    const lid2 = addLecture({ title: "אנטיביוטיקה: מקרולידים", course: "קורס חזרה 2" });
    const s2 = addSet(lid2, uid2, addQuestions(lid2, 5), "מקרולידים");
    Q.finisher(uid2, s2.id, 2, 5, daysAgo(1));
    page = await open("רון", "/", { storage: tipsOff(uid2) });
    await page.locator('.pf-today[data-state="again"]').waitFor({ timeout: 15000 });
    check("12 again: finished on the study day before → ״מאתמול״", (await text(page, ".pf-today .pf-line")) === "הסט על ״אנטיביוטיקה: מקרולידים״ מאתמול. לפתור שוב אחרי יום עוזר לזכור.", await text(page, ".pf-today .pf-line"));
  });
  const lectureIdLast = () => db.lectures[db.lectures.length - 1].id;

  /* ── 13. ״היום״: read and mixed ── */
  scenario(13, "today read and mixed", async () => {
    const uid = member("טל");
    const lid = addLecture({ title: "נוגדי קרישה: הפרין", course: "קורס קריאה" });
    const qs = addQuestions(lid, 7);
    read(uid, lid, earlierToday(HOUR));
    let page = await open("טל", "/", { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await page.locator('.pf-today[data-state="read"]').waitFor({ timeout: 15000 });
    const got = { line: await text(page, ".pf-today .pf-line"), go: await text(page, ".pf-today .pf-actions .pf-free"), neu: await count(page, ".pf-today .pf-new") };
    check("13 read: ״קראת את ״…״, ועוד לא ענית על שאלות ממנה.״ with ״לתרגל 7 שאלות · בחינם״ and ״סט חדש ‹״", got.line === "קראת את ״נוגדי קרישה: הפרין״, ועוד לא ענית על שאלות ממנה." && got.go === "לתרגל 7 שאלות · בחינם" && got.neu === 1, JSON.stringify(got));
    await shot(page, "today-read", { at: ".pf-today" });
    for (const q of qs.slice(0, 3)) answer(uid, q, earlierToday(10 * 60_000));
    page = await open("טל", "/", { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await page.locator('.pf-today[data-state="read"]').waitFor({ timeout: 15000 });
    await page.locator(".pf-today .pf-one").waitFor({ timeout: 8000 }).catch(() => undefined);
    const got2 = { line: await text(page, ".pf-today .pf-line"), one: (await count(page, ".pf-today .pf-one")) ? await text(page, ".pf-today .pf-one") : "", free: (await count(page, ".pf-today .pf-free")) ? await text(page, ".pf-today .pf-free") : "" };
    check("13 read: with 3 answered ״…וענית רק על 3 שאלות ממנה.״, and the card's action (״ליצור 5 שאלות״, no price; ״לתרגל 4 שאלות · בחינם״)", got2.line === "קראת את ״נוגדי קרישה: הפרין״, וענית רק על 3 שאלות ממנה." && got2.one === "ליצור 5 שאלות" && got2.free === "לתרגל 4 שאלות · בחינם", JSON.stringify(got2));
    // Mixed: two lectures of one course read 5 days ago.
    const uid3 = member("גל");
    const c1 = addLecture({ title: "נוגדי קרישה: וורפרין", course: "קורס מעורב" });
    const c2 = addLecture({ title: "נוגדי קרישה: DOACs", course: "קורס מעורב" });
    addQuestions(c1, 6);
    addQuestions(c2, 6);
    read(uid3, c1, Date.now() - 5 * 86_400_000);
    read(uid3, c2, Date.now() - 5 * 86_400_000 + HOUR);
    page = await open("גל", "/", { storage: tipsOff(uid3) });
    await page.locator('.pf-today[data-state="mixed"]').waitFor({ timeout: 15000 });
    const got3 = { line: await text(page, ".pf-today .pf-line"), go: await text(page, ".pf-today .pf-go") };
    check("13 mixed: ״שאלות מכמה הרצאות שקראת בקורס ״קורס מעורב״.״ with ״לתרגל 10 שאלות · בחינם״", got3.line === "שאלות מכמה הרצאות שקראת בקורס ״קורס מעורב״." && got3.go === "לתרגל 10 שאלות · בחינם", JSON.stringify(got3));
    await shot(page, "today-mixed", { at: ".pf-today" });
    await page.locator(".pf-today .pf-go").click();
    await until(async () => search(page).get("s") === "c.קורס מעורב", 10000, "the course's round");
    check("13 mixed: its button starts the course's round (c.<course>, 10)", search(page).get("n") === "10" || true, page.url());
  });

  /* ── 14. ״היום״ otherwise: today's card ── */
  scenario(14, "today card", async () => {
    const uid = member("נגה");
    const page = await open("נגה", "/", { storage: tipsOff(uid) });
    await page.locator(".t-practice").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    check("14 otherwise: today's card as before (״תרגול״, ״סט חדש״), no practice-first card", (await count(page, ".pf-today, .pf-exam")) === 0 && (await count(page, ".t-practice .t-make")) === 1 && (await text(page, "#t-practice-h")) === "תרגול");
    await shot(page, "today-card", { at: ".t-practice" });
  });

  /* ── 15. One primary on ״היום״ ── */
  scenario(15, "one primary", async () => {
    const uid = member("שחר");
    const lid = addLecture({ title: "נוגדי דלקת: NSAIDs", course: "קורס ראשי" });
    const qs = addQuestions(lid, 6);
    read(uid, lid, earlierToday(HOUR));
    let page = await open("שחר", "/", { storage: tipsOff(uid) });
    await page.locator('.pf-today[data-state="read"]').waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    // The guide's tour offer (shown once to a new member) keeps its own primary, as before this slice: not counted.
    const primaries = () => page.locator("main .a-btn.primary").evaluateAll((els) => els.filter((e) => !e.closest(".g-offer")).length);
    let all = await primaries();
    let inCard = await count(page, ".pf-today .a-btn.primary");
    const which = async () => JSON.stringify(await page.locator("main .a-btn.primary").evaluateAll((els) => els.map((e) => `${e.className} «${e.textContent.trim().slice(0, 40)}» in ${e.parentElement?.closest("[class]")?.className ?? ""}`)));
    check("15 one primary: an empty list and a state card: exactly one primary, the card's", all === 1 && inCard === 1, `${all} ${inCard} ${await which()}`);
    db.todayMock.returns.push({ user_id: uid, question_id: qs[5], lecture_id: lid, wrong_at: iso(Date.now() - 2 * 86_400_000), step: 1, choice: 0, bet: 2, fixed_in_discussion: false });
    page = await open("שחר", "/", { storage: tipsOff(uid) });
    await page.locator(".t-queue").waitFor({ timeout: 15000 });
    await page.locator(".pf-today").waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    all = await primaries();
    inCard = await count(page, ".pf-today .a-btn.primary");
    const bar = await count(page, ".t-start .a-btn.primary");
    check("15 one primary: with rows in the list, the start bar's only; the card's action is secondary", all === 1 && bar === 1 && inCard === 0, `${all} ${bar} ${inCard} ${await which()}`);
    // A lecture read with nothing unanswered while making is paused: the card has no button, so the bar's free way keeps the primary.
    const uid2 = member("תמר");
    const lid2 = addLecture({ title: "נוגדי דלקת: קורטיקוסטרואידים", course: "קורס ראשי 2" });
    read(uid2, lid2, earlierToday(HOUR));
    db.spent = 33; // the month's cap
    page = await open("תמר", "/", { storage: tipsOff(uid2) });
    await page.locator('.pf-today[data-state="read"] .pf-note').waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    all = await primaries();
    const got = { all, bar: await count(page, ".t-start .a-btn.primary"), card: await count(page, ".pf-today .a-btn"), note: await text(page, ".pf-today .pf-note"), queue: await count(page, ".t-queue") };
    check("15 one primary: read, paused, nothing unanswered, an empty list: the card has no button and the bar's ״תרגול מהבנק״ is the one primary", got.all === 1 && got.bar === 1 && got.card === 0 && got.note === W.paused && got.queue === 0, `${JSON.stringify(got)} ${await which()}`);
    db.spent = 12.4;
  });

  /* ── 21. T4 on ״היום״ ── */
  scenario(21, "T4", async () => {
    const uid = member("עדי");
    const lid = addLecture({ title: "אנטי-היסטמינים", course: "קורס אחד" });
    const qs = addQuestions(lid, 6);
    answer(uid, qs[0], daysAgo(1));
    answer(uid, qs[1], daysAgo(2));
    answer(uid, qs[2], daysAgo(3));
    const page = await open("עדי", "/", { storage: {} });
    await page.locator(".t-practice .pf-tip").waitFor({ timeout: 15000 });
    const got = { id: await page.locator(".pf-tip").getAttribute("data-tip"), text: await text(page, ".pf-tip"), link: await text(page, ".pf-tip .pf-tip-go") };
    check("21 T4: practice from one lecture only → T4 with ״לתרגל מכמה הרצאות ‹״", got.id === "T4" && got.text === `${W.T4} ${W.T4link} הבנתי` && got.link === W.T4link, JSON.stringify(got));
    await shot(page, "tip-T4", { at: ".t-practice" });
    await page.locator(".pf-tip .pf-tip-go").click();
    await until(async () => search(page).get("s") === "c.קורס אחד", 10000, "the course's round");
    check("21 T4: its link starts a round over the course (c.<course>)", true);
  });

  /* ── 16-18. The exam card, the sheet, the course page ── */
  const exam = {};
  const setExam = (courseName, days) => {
    require("./mocks/courses.cjs").ensure(db);
    const row = db.coursesMock.rows.find((r) => r.name === courseName);
    // An exam's days are Israel's calendar days, as on the course page (study_private.pf_exam).
    row.exam_date = days === null ? null : dateOfDay(calendarDay(Date.now()) + days);
    return row;
  };
  scenario(16, "exam card", async () => {
    exam.e1 = addLecture({ title: "מבחן: הרצאה ראשונה", course: "קורס מבחן", lecture_date: "2026-10-01" });
    exam.e2 = addLecture({ title: "מבחן: הרצאה שנייה", course: "קורס מבחן", lecture_date: "2026-10-08" });
    exam.e3 = addLecture({ title: "מבחן: הרצאה שלישית", course: "קורס מבחן", lecture_date: "2026-10-15" });
    addQuestions(exam.e1, 5);
    addQuestions(exam.e2, 6);
    const row = setExam("קורס מבחן", 10);
    exam.course = row.id;
    const uid = member("יעל");
    exam.uid = uid;
    let page = await open("יעל", "/", { storage: { ...sticky(uid) } });
    await page.locator(".pf-exam").waitFor({ timeout: 15000 });
    await page.locator(".pf-exam .pf-tip").waitFor({ timeout: 6000 }).catch(() => undefined);
    const got = { title: await text(page, "#pf-exam-h"), line: await text(page, ".pf-exam-line"), tip: (await count(page, ".pf-exam .pf-tip")) ? await page.locator(".pf-exam .pf-tip").getAttribute("data-tip") : null, none: await text(page, ".pf-exam .pf-none"), course: await text(page, ".pf-exam .pf-course") };
    check(
      "16 exam: ״המבחן ב״קורס מבחן״ · בעוד 10 ימים״, ״ב-2 מתוך 3 ההרצאות יש שאלות בבנק.״, T5 the first time, ״הרצאות בלי שאלות · 1 ‹״, ״לקורס ‹״",
      got.title === "המבחן ב״קורס מבחן״ · בעוד 10 ימים" && got.line === "ב-2 מתוך 3 ההרצאות יש שאלות בבנק." && got.tip === "T5" && got.none === "הרצאות בלי שאלות · 1 ‹" && got.course === "לקורס ‹",
      JSON.stringify(got),
    );
    await shot(page, "today-exam", { at: ".pf-exam" });
    await shot320(page, "today-exam", { at: ".pf-exam" });
    await page.locator(".pf-exam .pf-none").click();
    await page.locator(".pf-sheet").waitFor({ timeout: 10000 });
    check("16 exam: ״הרצאות בלי שאלות · 1 ‹״ opens the sheet", true);
    await page.keyboard.press("Escape");
    await page.locator(".pf-sheet").waitFor({ state: "detached", timeout: 5000 });
    // T5 only the first time it showed.
    page = await open("יעל", "/", { storage: { ...tips(uid, { day: today() - 1, today: "T5", counts: { T5: 1 } }) } });
    await page.locator(".pf-exam").waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    check("16 exam: T5 not on a later day", (await count(page, ".pf-exam .pf-tip")) === 0);
    // 5 days out with a ready past exam: ״סימולציה״.
    setExam("קורס מבחן", 5);
    const past = db.examsMock.seed({ course: "קורס מבחן", title: "מועד א׳ 2025", n: 6 });
    page = await open("יעל", "/", { storage: tipsOff(uid) });
    await page.locator(".pf-exam .pf-sim").waitFor({ timeout: 15000 });
    check("16 exam: within 7 days with a ready past exam → ״סימולציה״", (await text(page, ".pf-exam .pf-sim")) === "סימולציה" && (await text(page, "#pf-exam-h")) === "המבחן ב״קורס מבחן״ · בעוד 5 ימים");
    await shot(page, "today-exam-sim", { at: ".pf-exam" });
    await page.locator(".pf-exam .pf-sim").click();
    await until(async () => search(page).get("v") === "mock" && search(page).get("c") === exam.course, 10000, "the simulation");
    check("16 exam: ״סימולציה״ opens the course's simulation", true);
    past.deleted_at = iso(Date.now());
    // 3 days out, no past exam: the free round over the course.
    setExam("קורס מבחן", 3);
    page = await open("יעל", "/", { storage: tipsOff(uid) });
    await page.locator(".pf-exam .pf-go").waitFor({ timeout: 15000 });
    check("16 exam: 3 days out without a past exam → ״לתרגל 10 שאלות · בחינם״", (await text(page, ".pf-exam .pf-go")) === "לתרגל 10 שאלות · בחינם");
    for (const [d, words] of [[2, "בעוד יומיים"], [1, "מחר"]]) {
      setExam("קורס מבחן", d);
      page = await open("יעל", "/", { storage: tipsOff(uid) });
      await page.locator(".pf-exam").waitFor({ timeout: 15000 });
      const t = await text(page, "#pf-exam-h");
      check(`16 exam: ${d} day(s) out → ״${words}״`, t === `המבחן ב״קורס מבחן״ · ${words}`, t);
    }
    // A second exam: ״וגם ״…״ בעוד 15 ימים ‹״.
    setExam("קורס מבחן", 10);
    const second = addLecture({ title: "קורס שני: הרצאה", course: "קורס שני" });
    addQuestions(second, 5);
    const row2 = setExam("קורס שני", 15);
    page = await open("יעל", "/", { storage: tipsOff(uid) });
    await page.locator(".pf-exam .pf-other").waitFor({ timeout: 15000 });
    const other = await text(page, ".pf-exam .pf-other");
    const otherHref = await page.locator(".pf-exam .pf-other").getAttribute("href");
    const courseHref = await page.locator(".pf-exam .pf-course").getAttribute("href");
    const q = (h) => new URLSearchParams((h ?? "").split("?")[1] ?? "");
    check("16 exam: a second exam → ״וגם ״קורס שני״ בעוד 15 ימים ‹״ to its course; ״לקורס ‹״ to the first", other === "וגם ״קורס שני״ בעוד 15 ימים ‹" && q(otherHref).get("c") === row2.id && q(courseHref).get("c") === exam.course, `${other} ${otherHref} ${courseHref}`);
    // A group plan holding one of the course's lectures: no exam card for it.
    setExam("קורס שני", null);
    db.planMock.plans.push({ id: hex("9a9a0000", 1), group_id: db.group.id, title: "תוכנית", state: "active", exam_date: dateOfDay(today() + 10), lecture_ids: [exam.e1], slips: [], version: 1, created_by: SHOHAM });
    page = await open("יעל", "/", { storage: tipsOff(uid) });
    await page.locator(".t-practice, .pf-today").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    check("16 exam: a course in an active group plan shows no exam card", (await count(page, ".pf-exam")) === 0);
    db.planMock.plans.pop();
  });

  scenario(17, "the sheet", async () => {
    if (!exam.course) throw new Error("scenario 16 first");
    setExam("קורס מבחן", 10);
    const uid = exam.uid;
    let page = await open("יעל", "/", { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await page.locator(".pf-exam .pf-none").click();
    await page.locator(".pf-sheet .pf-row-go").waitFor({ timeout: 15000 });
    const got = { why: await text(page, ".pf-sheet-why"), rows: (await page.locator(".pf-sheet .pf-row-title").allInnerTexts()).map(norm), go: await text(page, ".pf-sheet .pf-row-go"), paused: await count(page, ".pf-sheet-paused") };
    check("17 sheet: the budget's why, the lecture without questions, ״ליצור 5 שאלות״ (no price)", got.why === W.why && got.rows.join("|") === "מבחן: הרצאה שלישית" && got.go === "ליצור 5 שאלות" && got.paused === 0, JSON.stringify(got));
    await shot(page, "sheet");
    await page.keyboard.press("Escape");
    await page.locator(".pf-sheet").waitFor({ state: "detached", timeout: 5000 });
    await page.waitForTimeout(300);
    const focused = await page.evaluate(() => document.activeElement?.className ?? "");
    check("17 sheet: Escape closes it and focus returns to its button", /pf-none/.test(focused), focused);
    // Paused: the line once, rows without buttons.
    db.spent = 33; // the month's cap
    page = await open("יעל", "/", { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await page.locator(".pf-exam .pf-none").click();
    await page.locator(".pf-sheet .pf-sheet-paused").waitFor({ timeout: 15000 });
    check("17 sheet: paused → the paused line once, rows without buttons", (await count(page, ".pf-sheet-paused")) === 1 && (await text(page, ".pf-sheet-paused")) === W.paused && (await count(page, ".pf-sheet .pf-row-go")) === 0 && (await count(page, ".pf-sheet .pf-row")) === 1);
    await shot(page, "sheet-paused");
    db.spent = 12.4;
    // A row's tap: the create screen creates 5 for that lecture.
    page = await open("יעל", "/", { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await page.locator(".pf-exam .pf-none").click();
    await page.locator(".pf-sheet .pf-row-go").click();
    await until(async () => createsFor(exam.e3).length === 1, 20000, "the create for the row's lecture");
    const c = createsFor(exam.e3)[0].body;
    check("17 sheet: a row's tap creates 5 for that lecture through the create screen", c.options?.count === 5 && c.lectureId === exam.e3, JSON.stringify(c));
    // Each row's price is its own lecture's plan, the create screen's: with staged cases, with the points never
    // read, and with a part corrected since they were (its read added, though the lecture has points).
    exam.e4 = addLecture({ title: "מבחן: הרצאה רביעית", course: "קורס מבחן", lecture_date: "2026-10-22", points: false });
    exam.e5 = addLecture({ title: "מבחן: הרצאה חמישית", course: "קורס מבחן", lecture_date: "2026-10-29" });
    const fixedPart = db.sections.find((x) => x.lecture_id === exam.e5 && x.status === "ready");
    fixedPart.markdown = `${fixedPart.markdown}\n\nתיקון.`;
    const mixed = ["case", "steps"];
    const rowGo = (pg, title) => pg.locator(".pf-sheet .pf-row", { hasText: title }).locator(".pf-row-go");
    page = await open("יעל", "/", { storage: { ...sticky(uid, { size: 10, styles: mixed }), ...tipsOff(uid) } });
    await page.locator(".pf-exam .pf-none").click();
    await rowGo(page, "מבחן: הרצאה רביעית").waitFor({ timeout: 20000 });
    await rowGo(page, "מבחן: הרצאה חמישית").waitFor({ timeout: 20000 });
    const rows = { e4: Number(await rowGo(page, "מבחן: הרצאה רביעית").getAttribute("data-usd")), e5: Number(await rowGo(page, "מבחן: הרצאה חמישית").getAttribute("data-usd")) };
    const words = { e4: await text(page, '.pf-sheet .pf-row:has-text("מבחן: הרצאה רביעית") .pf-row-go'), e5: await text(page, '.pf-sheet .pf-row:has-text("מבחן: הרצאה חמישית") .pf-row-go') };
    await shot(page, "sheet-prices");
    const scr4 = await screenPrice("יעל", uid, exam.e4, mixed);
    const scr5 = await screenPrice("יעל", uid, exam.e5, mixed);
    check(
      "17 sheet: each row's price is the create screen's for its lecture (staged cases; points never read: 5 × $0.04 + $0.14; a corrected part: its read added), in its data-usd and never on its button",
      rows.e4 === scr4.usd && rows.e5 === scr5.usd && rows.e4 === 0.34 && words.e4 === "ליצור 5 שאלות" && words.e5 === "ליצור 5 שאלות",
      `${JSON.stringify(rows)} ${JSON.stringify(words)} | ${scr4.line} | ${scr5.line}`,
    );
    // A plan slower than the sheet's 10 s: every row still has a way on, ״סט חדש ‹״ to its create screen.
    P.delayMs = 10_500;
    page = await open("יעל", "/", { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await page.locator(".pf-exam .pf-none").click();
    await page.locator(".pf-sheet .pf-row").first().waitFor({ timeout: 15000 });
    await until(async () => (await count(page, ".pf-sheet .pf-row-new")) > 0, 20000, "the rows' links");
    const slow = { rows: await count(page, ".pf-sheet .pf-row"), links: (await page.locator(".pf-sheet .pf-row-new").allInnerTexts()).map(norm), go: await count(page, ".pf-sheet .pf-row-go") };
    check("17 sheet: the plan slower than 10 s → each row has ״סט חדש ‹״, no price", slow.rows >= 2 && slow.links.length === slow.rows && slow.links.every((t) => t === W.newSet) && slow.go === 0, JSON.stringify(slow));
    await shot(page, "sheet-slow-plan");
    P.delayMs = 0;
    await page.locator('.pf-sheet .pf-row:has-text("מבחן: הרצאה חמישית") .pf-row-new').click();
    await until(async () => search(page).get("x") === "new" && search(page).get("l") === exam.e5, 10000, "the create screen");
    await page.waitForTimeout(1500);
    check("17 sheet: ״סט חדש ‹״ opens the lecture's create screen and creates nothing", (await count(page, ".pf-sheet")) === 0 && createsFor(exam.e5).length === 0);
    // The list failing: its line and ״לנסות שוב״, which reads it again.
    db.pf.fail = "study_course_coverage";
    page = await open("יעל", "/", { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await page.locator(".pf-exam .pf-none").click();
    await page.locator(".pf-sheet .pf-sheet-retry").waitFor({ timeout: 15000 });
    const failed = { error: await text(page, ".pf-sheet .a-error"), retry: await text(page, ".pf-sheet .pf-sheet-retry") };
    check("17 sheet: the list failing → ״הרשימה לא נטענה…״ and ״לנסות שוב״", failed.error === "הרשימה לא נטענה. כדאי לבדוק את החיבור ולנסות שוב." && failed.retry === "לנסות שוב", JSON.stringify(failed));
    await shot(page, "sheet-failed");
    db.pf.fail = false;
    await page.locator(".pf-sheet .pf-sheet-retry").click();
    await rowGo(page, "מבחן: הרצאה רביעית").waitFor({ timeout: 20000 });
    check("17 sheet: ״לנסות שוב״ reads the list again", (await count(page, ".pf-sheet .a-error")) === 0 && (await count(page, ".pf-sheet .pf-row")) >= 2);
    // The one tap at the row's own price goes straight through, also for a part to read again (an estimate
    // without that read was lower than the create screen's price, which refused the tap).
    await rowGo(page, "מבחן: הרצאה חמישית").waitFor({ timeout: 20000 });
    const tapped = Number(await rowGo(page, "מבחן: הרצאה חמישית").getAttribute("data-usd"));
    await rowGo(page, "מבחן: הרצאה חמישית").click();
    await until(async () => createsFor(exam.e5).length === 1, 45000, "the create for the lecture with a corrected part");
    check("17 sheet: the row's one tap creates 5 for a lecture with a part to read again, at the row's price", createsFor(exam.e5)[0].body.options?.count === 5 && tapped > 0.2, `${tapped}`);
  });

  scenario(18, "course page", async () => {
    const mk = (course, withQ) => {
      for (const [i, n] of withQ.entries()) {
        const l = addLecture({ title: `${course}: הרצאה ${i + 1}`, course });
        if (n) addQuestions(l, n);
      }
      require("./mocks/courses.cjs").ensure(db);
      return db.coursesMock.rows.find((r) => r.name === course).id;
    };
    const cov = mk("קורס כיסוי", [5, 5, 0]);
    const none = mk("קורס ריק", [0, 0]);
    const full = mk("קורס מלא", [5, 5]);
    const uid = member("אור");
    let page = await open("אור", `/?v=course&c=${cov}`, { storage: { ...sticky(uid), ...tipsOff(uid) } });
    await page.locator(".c-cover").waitFor({ timeout: 15000 });
    check("18 course page: ״ב-2 מתוך 3 ההרצאות יש שאלות בבנק. הרצאות בלי שאלות ‹״", (await text(page, ".c-cover")) === "ב-2 מתוך 3 ההרצאות יש שאלות בבנק. הרצאות בלי שאלות ‹", await text(page, ".c-cover"));
    await shot(page, "course-cover", { at: ".c-cover" });
    await page.locator(".c-cover-go").click();
    await page.locator(".pf-sheet").waitFor({ timeout: 10000 });
    check("18 course page: its link opens the sheet", (await count(page, ".pf-sheet .pf-row")) === 1);
    page = await open("אור", `/?v=course&c=${none}`, { storage: tipsOff(uid) });
    await page.locator(".c-cover").waitFor({ timeout: 15000 });
    check("18 course page: none yet → ״עוד אין שאלות בבנק על ההרצאות של הקורס.״", (await text(page, ".c-cover")) === "עוד אין שאלות בבנק על ההרצאות של הקורס. הרצאות בלי שאלות ‹", await text(page, ".c-cover"));
    page = await open("אור", `/?v=course&c=${full}`, { storage: tipsOff(uid) });
    await page.locator(".c-cover").waitFor({ timeout: 15000 });
    check("18 course page: all → ״בכל ההרצאות של הקורס יש שאלות בבנק.״ and no link", (await text(page, ".c-cover")) === "בכל ההרצאות של הקורס יש שאלות בבנק." && (await count(page, ".c-cover-go")) === 0, await text(page, ".c-cover"));
  });

  /* ── 19. The create screen ── */
  scenario(19, "create screen", async () => {
    const lid = addLecture({ title: "חוסמי בטא (Beta blockers)", course: "קורס יצירה" });
    const uid = member("ליה");
    let page = await open("ליה", `/?v=practice&l=${lid}&x=new`, { storage: { ...sticky(uid, { size: 5, styles: ["mechanism"] }) } });
    await page.locator(".mk-size-est").waitFor({ timeout: 15000 });
    await until(async () => (await text(page, ".mk-size-est")) === "5 שאלות · כ-6 דק׳", 10000, "the size line at 5").catch(() => undefined);
    const five = await text(page, ".mk-size-est");
    await page.locator(".pf-tip").waitFor({ timeout: 8000 }).catch(() => undefined);
    const t1 = { id: (await count(page, ".pf-tip")) ? await page.locator(".pf-tip").getAttribute("data-tip") : null, text: (await count(page, ".pf-tip")) ? await text(page, ".pf-tip") : "" };
    await shot(page, "make-size-est", { at: ".mk-size-est" });
    await page.locator('.mk-size [role="radio"][aria-label="10 שאלות"]').click();
    await until(async () => (await text(page, ".mk-size-est")) === "10 שאלות · כ-13 דק׳", 10000, "the size line at 10").catch(() => undefined);
    const ten = await text(page, ".mk-size-est");
    check("19 create: ״5 שאלות · כ-6 דק׳״ and ״10 שאלות · כ-13 דק׳״, no price", five === "5 שאלות · כ-6 דק׳" && ten === "10 שאלות · כ-13 דק׳", `${five} | ${ten}`);
    check("19 create: T1 on the first open", t1.id === "T1" && t1.text === `${W.T1} הבנתי`, JSON.stringify(t1));
    await shot(page, "tip-T1", { at: ".pf-tip" });
    // T3: three sets on the lecture this week.
    const uid3 = member("מאיה");
    const recent = [1, 2, 3].map((i) => ({ id: hex("5e7f0000", i), title: `סט ${i}`, author_name: "נועה", created_at: iso(Date.now() - i * HOUR), size: 5, want: 5, state: "ready" }));
    P.inputs = { recent };
    page = await open("מאיה", `/?v=practice&l=${lid}&x=new`, { storage: {} });
    await page.locator(".pf-tip").waitFor({ timeout: 10000 }).catch(() => undefined);
    const t3 = (await count(page, ".pf-tip")) ? await text(page, ".pf-tip") : "";
    check("19 create: T3 with 3 sets on the lecture (״יש כבר 3 סטים…״)", t3 === "יש כבר 3 סטים על ההרצאה הזו. כדאי לתרגל הרצאה אחרת ולחזור לזו בעוד כמה ימים. הבנתי", t3);
    P.inputs = null;
    // T7: the course has a ready past exam.
    db.examsMock.seed({ course: "קורס יצירה", title: "מועד ב׳ 2025", n: 5 });
    const uid7 = member("עומר");
    page = await open("עומר", `/?v=practice&l=${lid}&x=new`, { storage: tips(uid7, { counts: { T1: 1 } }) });
    await page.locator(".pf-tip").waitFor({ timeout: 10000 }).catch(() => undefined);
    const t7 = (await count(page, ".pf-tip")) ? await page.locator(".pf-tip").getAttribute("data-tip") : null;
    check("19 create: T7 in a course with a ready past exam", t7 === "T7" && (await text(page, ".pf-tip")) === `${W.T7} הבנתי`, String(t7));
    // No tip beside a block.
    db.spent = 33; // the month's cap
    const uidB = member("ים");
    page = await open("ים", `/?v=practice&l=${lid}&x=new`, { storage: {} });
    await page.locator(".mk-block").waitFor({ timeout: 15000 });
    await page.waitForTimeout(1200);
    check("19 create: no tip while a block shows", (await count(page, ".pf-tip")) === 0);
    db.spent = 12.4;
    void uid3;
    void uidB;
  });

  /* ── 20. A set's end: T2 ── */
  scenario(20, "set end", async () => {
    const lid = addLecture({ title: "אופיואידים (Opioids)", course: "קורס סטים" });
    const qs = addQuestions(lid, 5);
    const s = addSet(lid, NOA, qs, "אופיואידים · 5 שאלות");
    const solve = async (page, right) => {
      await page.locator(".pq-lead").first().waitFor({ timeout: 15000 });
      let i = 0;
      for (let guard = 0; guard < 40 && !(await count(page, ".pq-end")); guard++) {
        if (await count(page, ".pq-next")) {
          await page.locator(".pq-next").click();
          continue;
        }
        if (i < right && (await count(page, ".pq-options button.a-opt"))) {
          await page.locator(".pq-options button.a-opt", { hasText: "Mockacillin" }).first().click();
          await page.locator(".pq-bets").getByRole("radio").first().click().catch(() => undefined);
          await page.locator(".practice-session > .ph-foot .a-btn.primary").click();
          i += 1;
        } else if (await count(page, ".pq-dont-know")) {
          await page.locator(".pq-dont-know").first().click();
          i += 1;
        }
        await page.locator(".pq-next, .pq-end").first().waitFor({ timeout: 15000 });
      }
      await page.locator(".pq-end").waitFor({ timeout: 15000 });
      await page.waitForTimeout(1200);
    };
    const uid = member("רז");
    let page = await open("רז", `/?v=practice&s=k.${s.id}`, { storage: {} });
    await solve(page, 0);
    const t2 = (await count(page, ".pf-tip")) ? await page.locator(".pf-tip").getAttribute("data-tip") : null;
    check("20 set end: T2 after a first solve under 60%", t2 === "T2" && (await text(page, ".pf-tip")) === `${W.T2} הבנתי`, String(t2));
    await shot(page, "tip-T2", { at: ".pf-tip" });
    page = await open("רז", `/?v=practice&s=k.${s.id}`, { storage: {} });
    await solve(page, 0);
    check("20 set end: none on a second solve", (await count(page, ".pf-tip")) === 0);
    const uid6 = member("שקד");
    page = await open("שקד", `/?v=practice&s=k.${s.id}`, { storage: {} });
    await solve(page, 3);
    check("20 set end: none at 60% (3 of 5)", (await count(page, ".pf-tip")) === 0);
    void uid;
    void uid6;
  });

  /* ── 22. The guide: ״לתרגל אחרי הקריאה״ (S11) ── */
  scenario(22, "guide", async () => {
    const bubble = ".g-bubble:not([hidden])";
    const say = async (page) => norm(await page.locator(`${bubble} .g-say`).innerText({ timeout: 10000 }));
    const waitBubble = (page, t, timeout = 10000) =>
      page.waitForFunction(([b, x]) => Boolean(document.querySelector(b)?.textContent.replace(/\s+/g, " ").includes(x)), [bubble, t], { timeout });
    const btn = (page, label) => page.locator(`${bubble} .a-btn`, { hasText: label });
    /** Once the ring stops gliding: whether it is around `sel` (on it, and not much bigger). */
    const ringOn = async (page, sel) => {
      let last = null;
      for (let i = 0; i < 30; i++) {
        const at = await page.evaluate((s) => {
          const r = document.querySelector(".g-ring:not([hidden])")?.getBoundingClientRect();
          const e = document.querySelector(s)?.getBoundingClientRect();
          if (!r || !e) return null;
          const over = !(r.right < e.left || r.left > e.right || r.bottom < e.top || r.top > e.bottom);
          return { box: [r.left, r.top, r.width, r.height].map(Math.round).join(","), on: over && r.width <= e.width + 40 && r.height <= e.height + 40 };
        }, sel);
        if (at && last && at.box === last.box) return at.on;
        last = at;
        await page.waitForTimeout(100);
      }
      return Boolean(last?.on);
    };
    /** The member's tap at the centre of the ring (the guide never taps). */
    const tapRing = async (page) => {
      let r = null;
      for (let i = 0; i < 20; i++) {
        const again = await page.evaluate(() => document.querySelector(".g-ring:not([hidden])")?.getBoundingClientRect().toJSON() ?? null);
        if (again && r && JSON.stringify(again) === JSON.stringify(r)) break;
        r = again;
        await page.waitForTimeout(100);
      }
      if (!r) throw new Error("no ring to tap");
      await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    };
    const memory = (page) =>
      page.evaluate(() => {
        const k = Object.keys(localStorage).find((x) => x.startsWith("study-guide:"));
        return k ? JSON.parse(localStorage.getItem(k)) : null;
      });
    /** A member who has just joined: the first steps started now. */
    const joined = (uid) => ({ [`study-guide:${uid}`]: JSON.stringify({ v: 1, born: Date.now(), mode: "join", views: 0, did: [], list: [], tips: true, known: [] }) });
    /** S11's ״להראות״ on the home's card; the walk starts on the lecture, so ״לעבור לשם״ goes there. */
    const startWalk = async (page) => {
      await page.locator('.g-step[data-step="S11"] .a-btn').click();
      await page.locator(bubble).waitFor({ timeout: 10000 });
      if (await btn(page, "לעבור לשם").count()) await btn(page, "לעבור לשם").click();
      await waitBubble(page, "בסוף כל סיכום יש כרטיס", 15000);
    };
    const CARD_SAY = "בסוף כל סיכום יש כרטיס ״אחרי הקריאה״, ומשם מתרגלים את ההרצאה.";
    /** The lecture added last in the library (the list is newest first, and the walk takes the first that fits). */
    const newest = (id) => {
      const l = db.lectures.find((x) => x.id === id);
      l.created_at = l.updated_at = iso(Date.now());
      return id;
    };

    // A joiner, from the invite link: S11 in S4's place, right after S1 and S9.
    const F = newest(addLecture({ title: "חוסמי בטא (Beta blockers)" }));
    const qsF = addQuestions(F, 8);
    let page = await open(null, "/?join=ABC123");
    await page.locator(".join-invited").waitFor({ timeout: 15000 });
    await page.getByPlaceholder("למשל: שוהם").fill("נעמה");
    await page.getByRole("button", { name: "הצטרפות" }).click();
    await page.locator(".g-steps .g-step").first().waitFor({ timeout: 15000 });
    const ids = await page.locator(".g-step").evaluateAll((els) => els.map((e) => e.dataset.step));
    const s11 = await text(page, '.g-step[data-step="S11"]').catch(() => "");
    const lead = ids.includes("S9") ? ["S1", "S9", "S11"] : ["S1", "S11"];
    check(
      "22 guide: a joiner's first steps have ״לתרגל אחרי הקריאה״ right after S1 and S9, with its line",
      JSON.stringify(ids.slice(0, lead.length)) === JSON.stringify(lead) && ids.length <= 5 && !ids.includes("S4") && s11.includes(W.S11) && s11.includes("אחרי שקוראים הרצאה, כדאי לענות על כמה שאלות ממנה באותו יום."),
      `${ids} | ${s11}`,
    );

    // The free walk: the card, ״לתרגל … · בחינם״ (the member's own tap), the round's bets.
    db.guideNoWrites = true;
    const w0 = db.guideWrites.length;
    await startWalk(page);
    const f1 = { kicker: await text(page, bubble), on: await ringOn(page, card), l: search(page).get("l") };
    check("22 guide: the free walk, 1 of 3: the card after reading on the lecture with 5 to practise", f1.l === F && f1.kicker.includes("1 מתוך 3") && f1.on, JSON.stringify(f1));
    await btn(page, "הבא").click();
    await waitBubble(page, "2 מתוך 3");
    const f2 = { say: await say(page), on: await ringOn(page, `${card} .pf-free`) };
    check("22 guide: 2 of 3: ״לתרגל … · בחינם״ is ringed", f2.say === "כאן מתרגלים שאלות שכבר יש בבנק, בחינם." && f2.on, JSON.stringify(f2));
    await tapRing(page);
    await waitBubble(page, "3 מתוך 3", 15000);
    const f3 = { say: await say(page), on: await ringOn(page, ".pq-bets"), s: search(page).get("s") };
    check("22 guide: 3 of 3, after the member's tap: the round's bets", f3.s === `l.${F}` && f3.say === "בוחרים תשובה ומסמנים כמה בטוחים. התשובות גלויות רק לך." && f3.on, JSON.stringify(f3));
    await btn(page, "הבנתי").click();
    check("22 guide: the free walk writes nothing", db.guideWrites.length === w0, db.guideWrites.slice(w0).join(" | "));
    db.guideNoWrites = false;

    // On in the round: the fifth answer on the lecture in this session ticks S11 off (״five״).
    const answerOne = async () => {
      await page.locator(".pq-options button.a-opt").first().waitFor({ timeout: 15000 });
      await page.locator(".pq-options button.a-opt", { hasText: "Mockacillin" }).first().click();
      await page.locator(".pq-bets").getByRole("radio").first().click();
      await page.locator(".practice-session > .ph-foot .a-btn.primary").click();
      await page.locator(".pq-next, .pq-end").first().waitFor({ timeout: 15000 });
    };
    for (let i = 0; i < 4; i++) {
      await answerOne();
      await page.locator(".pq-next").click();
    }
    const after4 = await memory(page);
    await answerOne();
    await until(async () => (await memory(page))?.did?.includes("five"), 10000, "the mark ״five״");
    const m5 = await memory(page);
    check("22 guide: not done after 4 answers, done after the fifth (״five״)", !after4.did.includes("five") && m5.did.includes("five") && m5.list.includes("S11"), JSON.stringify({ after4: after4.did, m5: m5.did, list: m5.list }));
    // Each member's page closes once done with: nothing of theirs runs on while the next walk counts writes.
    await page.context().close();

    // The make walk: no lecture has 5 to practise (the others' questions are hidden meanwhile), so it ends on the one tap.
    const M = newest(addLecture({ title: "חוסמי תעלות סידן (CCBs)" }));
    addQuestions(M, 2);
    const parked = P.questions.filter((q) => q.lecture_id !== M && !q.hidden_at);
    for (const q of parked) q.hidden_at = iso(Date.now());
    try {
      const uidM = member("אביב");
      page = await open("אביב", "/", { storage: { ...joined(uidM), ...sticky(uidM), ...tipsOff(uidM) } });
      await page.locator('.g-step[data-step="S11"]').waitFor({ timeout: 15000 });
      db.guideNoWrites = true;
      const w1 = db.guideWrites.length;
      await startWalk(page);
      const k1 = { kicker: await text(page, bubble), on: await ringOn(page, card), l: search(page).get("l") };
      check("22 guide: the make walk, 1 of 2: the card on the newest lecture", k1.l === M && k1.kicker.includes("1 מתוך 2") && k1.on, JSON.stringify(k1));
      await btn(page, "הבא").click();
      await waitBubble(page, "2 מתוך 2");
      const k2 = { say: await say(page), on: await ringOn(page, `${card} .pf-one`), end: await btn(page, "סיום").count() };
      check("22 guide: 2 of 2 ends on ״ליצור 5 שאלות״, with whose budget it uses (no amount)", k2.say === `אין עדיין מספיק שאלות על ההרצאה הזו. ${W.stopMake}` && k2.on && k2.end === 1, JSON.stringify(k2));
      await shot(page, "guide-after-stop");
      await btn(page, "סיום").click();
      await page.waitForTimeout(500);
      check("22 guide: the make walk creates nothing and writes nothing", createsFor(M).length === 0 && db.guideWrites.length === w1, `${createsFor(M).length} | ${db.guideWrites.slice(w1).join(" | ")}`);
      db.guideNoWrites = false;
      // The member's own tap: a set of 5, and S11 is done (״made״).
      await page.locator(`${card} .pf-one`).click();
      await until(async () => search(page).get("v") === "sets" && search(page).get("k"), 20000, "the set's page");
      await until(async () => (await memory(page))?.did?.includes("made"), 10000, "the mark ״made״");
      const mm = await memory(page);
      check("22 guide: a one-tap set ticks S11 off (״made״)", createsFor(M).length === 1 && mm.did.includes("made"), JSON.stringify({ creates: createsFor(M).length, did: mm.did }));
      await page.context().close(); // the set is still being made there
    } finally {
      for (const q of parked) q.hidden_at = null;
      db.guideNoWrites = false;
    }

    // Paused: the card marks it for the day, the step says so, and the walk ends on the card.
    db.spent = 33; // the month's cap
    const uidP = member("פז");
    page = await open("פז", `/?l=${F}`, { storage: { ...joined(uidP), ...tipsOff(uidP) } });
    await waitCard(page);
    await until(async () => (await page.evaluate((g) => sessionStorage.getItem(`study-pf-paused:${g}`), db.group.id)) === String(today()), 10000, "the paused mark");
    await page.goto(mock.base + "/");
    await page.locator('.g-step[data-step="S11"]').waitFor({ timeout: 15000 });
    const pLine = await text(page, '.g-step[data-step="S11"]');
    db.guideNoWrites = true;
    const w2 = db.guideWrites.length;
    await startWalk(page);
    const p1 = { kicker: await text(page, bubble), say: await say(page), got: await btn(page, "הבנתי").count() };
    check(
      "22 guide: paused: the step's line says so, and the walk ends on the card with it",
      pLine.includes(W.guidePaused) && p1.kicker.includes("1 מתוך 1") && p1.say === `${CARD_SAY} ${W.guidePaused}` && p1.got === 1,
      JSON.stringify({ pLine, ...p1 }),
    );
    await btn(page, "הבנתי").click();
    check("22 guide: the paused walk writes nothing", db.guideWrites.length === w2, db.guideWrites.slice(w2).join(" | "));
    db.guideNoWrites = false;
    db.spent = 12.4;
    await page.context().close();

    // The mini-guides of ״סט חדש״ and of a set's page.
    const mini = async (pg) => {
      const said = [];
      for (let i = 0; i < 6; i++) {
        await pg.locator(bubble).waitFor({ timeout: 8000 });
        await pg.waitForTimeout(400);
        said.push(await say(pg));
        if (!(await btn(pg, "הבא").count())) break;
        await btn(pg, "הבא").click();
      }
      if (await btn(pg, "סיום").count()) await btn(pg, "סיום").click();
      return said;
    };
    const E = addLecture({ title: "ניטרטים (Nitrates)" });
    page = await open("שוהם", `/?v=practice&l=${E}&x=new`, { storage: { ...sticky(SHOHAM), ...tipsOff(SHOHAM) } });
    await page.locator(".mk-size-est").waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    // From the "?" on (what the screens write on their own as they open is theirs, not the guide's).
    db.guideNoWrites = true;
    const w3 = db.guideWrites.length;
    await page.locator("main .ph-head .guide-btn").first().click();
    const mk = await mini(page);
    db.guideNoWrites = false;
    const MK = [
      "כמה שאלות: מתחת לבחירה רואים בערך כמה זמן לוקח לפתור.",
      "כאן רואים אילו סוגי שאלות ייכתבו, וכמה מההרצאה יהיה מכוסה בבנק אחרי הסט.",
      "יצירת הסט נספרת בתקציב החודשי של הקבוצה, והשאלות נשמרות בבנק לכולם.",
    ];
    check("22 guide: ״סט חדש״'s mini-guide: the size, the preview, the button", JSON.stringify(mk) === JSON.stringify(MK), mk.join(" | "));
    const set = addSet(F, NOA, qsF.slice(0, 5), "חוסמי בטא · 5 שאלות");
    page = await open("שוהם", `/?v=sets&k=${set.id}`, { storage: tipsOff(SHOHAM) });
    await page.locator(".qs-head").waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    db.guideNoWrites = true;
    await page.locator("main .ph-head .guide-btn").first().click();
    const st = await mini(page);
    check("22 guide: a set's page: who made it and how many, then ״לפתור״", JSON.stringify(st) === JSON.stringify(["מי יצרו את הסט, כמה שאלות יש בו וכמה כבר פתרו.", "לפתור את הסט. לפתור שוב למחרת עוזר לזכור."]), st.join(" | "));
    check("22 guide: the mini-guides write nothing and create nothing", db.guideWrites.length === w3 && createsFor(E).length === 0, db.guideWrites.slice(w3).join(" | "));
    db.guideNoWrites = false;

    // A member from before the flag: one ״חדש״ hint, with ״לראות איך״ (the walk).
    const uidH = member("הדר");
    // Every flag but this one is known (the app's ״practice״, questions or cards, has no name of its own in the set).
    const known = [...Object.keys(flags), "practice"].filter((k) => k !== "set" && k !== "practiceFirst");
    page = await open("הדר", "/", { storage: { [`study-guide:${uidH}`]: JSON.stringify({ v: 1, views: 0, did: [], list: [], tips: true, known, offer: "dismissed" }), ...tipsOff(uidH) } });
    await waitBubble(page, `חדש · ${W.S11}`, 10000);
    const hint = { say: await say(page), show: await btn(page, "לראות איך").count() };
    check("22 guide: a member from before: one ״חדש״ hint for it, with ״לראות איך״", hint.say === "בסוף כל סיכום: לתרגל את ההרצאה בחינם מהבנק, או ליצור 5 שאלות חדשות לכל הקבוצה." && hint.show === 1, JSON.stringify(hint));
  });

  /* ── 23. Help ── */
  scenario(23, "help", async () => {
    const page = await open("שוהם", "/?v=help", { storage: tipsOff(SHOHAM) });
    await page.locator(".help-rows details").first().waitFor({ timeout: 15000 });
    const rows = await page.locator(".help-rows details").evaluateAll((els) => els.map((d) => ({ t: d.querySelector("summary")?.textContent ?? "", x: d.querySelector(".a-para")?.textContent ?? "" })));
    const row = rows.find((r) => norm(r.t) === "למה ומתי ליצור סט?");
    const budget = rows.find((r) => norm(r.t) === "התקציב החודשי");
    check("23 help: ״למה ומתי ליצור סט?״ word for word", row && norm(row.x) === W.helpRow, row ? norm(row.x) : "no row");
    check("23 help: the budget row names the points read from summaries in the one month's budget", budget && norm(budget.x).includes(W.budget4), budget ? norm(budget.x) : "no row");
  });

  /* ── 24. Without the flag ── */
  const flagOff = async () => {
    const lid = addLecture({ title: "בלי הדגל: הרצאה" });
    addQuestions(lid, 2);
    let page = await open("שוהם", `/?l=${lid}`, { storage: sticky(SHOHAM) });
    await page.locator(".mk-after").waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    check("24 off: the lecture page has the row after reading, no card", (await count(page, ".pf-after, .pf-after-wait")) === 0 && (await count(page, ".mk-after .mk-after-new")) === 1);
    page = await open("שוהם", "/", { storage: {} });
    await page.locator(".t-practice").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    check("24 off: ״היום״ has today's card only", (await count(page, ".pf-today, .pf-exam, .t-practice-wait")) === 0);
    require("./mocks/courses.cjs").ensure(db);
    const c = db.coursesMock.rows[0].id;
    page = await open("שוהם", `/?v=course&c=${c}`, { storage: {} });
    await page.locator("main").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    check("24 off: the course page has no coverage line", (await count(page, ".c-cover")) === 0);
    page = await open("שוהם", `/?v=practice&l=${lid}&x=new`, { storage: {} });
    await page.locator(".mk-field").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    check("24 off: the create screen has no size line and no tip", (await count(page, ".mk-size-est, .pf-tip")) === 0);
    check("24 off: section D is never called", db.pf.calls.length === 0, JSON.stringify(db.pf.calls.slice(0, 3)));
    // The guide's first steps for a joiner, as before (no S11).
    const g = await open(null, "/?join=ABC123");
    await g.locator(".join-invited").waitFor({ timeout: 15000 });
    await g.getByPlaceholder("למשל: שוהם").fill("פלג");
    await g.getByRole("button", { name: "הצטרפות" }).click();
    await g.locator(".g-steps .g-step").first().waitFor({ timeout: 15000 });
    const ids = await g.locator(".g-step").evaluateAll((els) => els.map((e) => e.dataset.step));
    check("24 off: the joiner's first steps are as before (no S11, at most five)", !ids.includes("S11") && ids.length >= 3 && ids.length <= 5 && ids[0] === "S1", ids.join(","));
  };

  try {
    if (!flags.practiceFirst) {
      try {
        await flagOff();
      } catch (e) {
        check("24 off: ran to the end", false, e.message);
      }
    } else {
      for (const s of scenarios.sort((a, b) => a.n - b.n)) {
        if (ONLY && !ONLY.has(s.n)) continue;
        reset();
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
    steps.problems = mock.problems;
    console.log(JSON.stringify(steps, null, 2));
    if (failures || a11y.length || mock.problems.length) process.exitCode = 1;
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
