// Remember over time, slice 2 (docs/study/review.md; VITE_STUDY_REVIEW, section D 2) on the shared
// mock, with synthetic lectures and questions only (no course material): section D 2's two
// functions are played by mocks/review.cjs over the practice mock's answers (a member has review
// rows only where a scenario seeds them), the reader's lecture is the fixture's. Each scenario seeds
// its own member, so none leans on another (7, 10 and 24 share one on purpose):
//   1-2. ״החזרה של היום״ at 20 and 10 minutes: the review lines after every other row, ״חזרה על
//        ״{lecture}״״ with ״קראת לפני 9 ימים״, then ״קראת לפני 4 ימים״, the third rolling over,
//        the chip busy, no new card; at 10 minutes one line, the oldest due; the rows sat today
//        count toward the day's two (one sat: one more; both: no third);
//   3. the run: the review row with its label, chip and ״לתרגל״ opens ?v=practice&s=u.<lecture>;
//      8 questions at 20 minutes and 4 at 10, in the row's order;
//   4-6. the session's end: all right (the next review in 3 days, the stop link, the row leaves
//      Today); two wrong (what was left comes back tomorrow, and the next day asks exactly those
//      two, wrong first); the fifth step (every review done, no stop link);
//   7. ״לא לחזור על ההרצאה הזו״: the toast with ״ביטול״, and the end's line saying so, with the
//      focus, after the toast too; ״ביטול״ brings the lecture, the line and the link back; stopped
//      again, Today has no row for it;
//   8-13. ״אוטומציות״: ״שלי״'s row right after the notifications row, the screen (heading, intro,
//      one section ״אישי״, three rows with what, cost and cap), the stopped lecture (its English
//      apart) and ״להחזיר״ (named with the lecture),
//      the review switch (off: no review row on Today), the tips switch (off: no tip after
//      reading), the facts row (״פועל״, ״כבוי״, no switch);
//   14-19. the reader: the header ״תוכן״, ״תצוגה״, ״שיתוף״; the sheet (a dialog, focus inside,
//      ״גודל הטקסט״ then ״קריאה״, ״א+״ as ״שלי״'s size, Escape gives focus back);
//      ״חזרה מהזיכרון״ (the toast, the first 3 words, tables' header row and first column,
//      headings, no chips; a shut list item keeps its role, its words a button; a shut table a
//      button named by its header), a press opens a block and a second its actions, Enter on a
//      list item's button opens it in place, ״לפתוח הכול״ (the focus to the part's first block);
//      the mode after a reload and with a storage that throws; ״רק כותרות וטבלאות״;
//   20. N2 under the title (and not on an unread lecture, a day another tip showed, after
//      ״הבנתי״, or under the writing note); recall is the lecture's: another opens whole;
//   21. the after-reading line after 10 answers;
//   22. (rvr) ״להציג״ ← ״הערות מההקלטה״, the same setting as ״שלי״'s;
//   23. 320 px: the header's three buttons fit, each a 44 px target; ״אוטומציות״ has no sideways scroll;
//   24. errors: a failed switch rolls back with failText's line; a failed stop leaves the row;
//   26. a question hidden on this device: the read sends it, the session never asks it, and the
//      step is done without it (4 key questions, one hidden: 3 right are enough);
//   27. a step begun (3 right of 4): the next day one question, one not answered since the reading
//      (not one hidden on the device, not one already right), and one right answer ends the step
//      (a right answer to a question hidden later still counts);
//   28. at 10 minutes with two due: one sat (one wrong), then stopped on the end: on Today no
//      review row (the stopped one, sat today, is the day's one); the toast's ״ביטול״ brings its
//      usual row back; the next day the begun one comes first (due since its own due day): both at
//      20 minutes, it alone at 10;
//   29-31. a gone row (stopped or in the plan, sat today) outside Today: the after-reading line says
//      nothing about coming back (29: stopped on the end, and s=u.<lecture> lands on its practice;
//      31: in the group's active plan), nor the end of a session stopped on another device
//      meanwhile, which has no stop link either (30);
//   32. a step begun with one wrong, after two wrong on the reading day: the next day asks that one
//      first, and one right answer ends the step.
// Without VITE_STUDY_REVIEW (set pf): 25. the header keeps ״א-״ and ״א+״, ״שלי״ has no
// ״אוטומציות״, ?v=autos lands on Today and s=u.<id> on the lecture's practice with no notice,
// Today has no review row, the after-reading line is slice 1's, and section D 2 is never called.
// The screenshots (390 px light and dark; header and autos at 320 px too) and their list,
// index.txt, go to <out dir>; the a11y check runs on each.
//
//   NODE_PATH=$(npm root -g) E2E_FLAGS=rv node e2e/study/review.cjs <dist> <out dir>
//   NODE_PATH=$(npm root -g) E2E_FLAGS=rvr node e2e/study/review.cjs <dist of rvr> <out dir>
//   NODE_PATH=$(npm root -g) E2E_FLAGS=pf node e2e/study/review.cjs <dist of pf> <out dir>
// RV_ONLY=1,3,15 runs only those scenarios (the flag-on ones).
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const pfMock = require("./mocks/practiceFirst.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: NODE_PATH=$(npm root -g) E2E_FLAGS=rv node e2e/study/review.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf();
const ONLY = process.env.RV_ONLY ? new Set(process.env.RV_ONLY.split(",").map((x) => Number(x.trim()))) : null;
const norm = (s) => String(s ?? "").replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const PHONE = { width: 390, height: 844 };
const HOUR = 3_600_000;
// A VAPID public key's shape, as notify-push.cjs has it (nothing reads it here).
const VAPID = "B" + "A".repeat(86);
const iso = (ms) => new Date(ms).toISOString();
const hex = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const { studyDay, dayStart } = pfMock;

// The words this slice pins (shared/study/review.ts, autos.ts, ReviewEnd.tsx, ReaderParts.tsx, AutosScreen.tsx),
// and slice 1's T6 (shared/study/tips.ts).
const W = {
  next3: "החזרה הבאה על ההרצאה בעוד 3 ימים.",
  left: "השאלות שנשארו יחזרו מחר ב״החזרה של היום״.",
  allDone: "סיימת את כל החזרות על ההרצאה.",
  stop: "לא לחזור על ההרצאה הזו",
  stopped: "ההרצאה לא תחזור ב״החזרה של היום״. אפשר להחזיר אותה ב״שלי״ ← ״אוטומציות״.",
  undo: "ביטול",
  intro: "כאן כל מה שקורה בלי לחיצה: מה זה עושה ומתי זה נעצר.",
  stoppedH: "הרצאות שלא חוזרים עליהן",
  recallOn: "הפסקאות מוסתרות. מנסים להיזכר, ולוחצים כדי לפתוח.",
  nudge: "לחזור על ההרצאה מהזיכרון ‹",
  soon: "מחר ההרצאה תופיע שוב ב״החזרה של היום״.",
  done10: "ענית היום על 10 שאלות מההרצאה.",
  T6: "גם 5 שאלות מספיקות. העיקר לתרגל ביום הקריאה.",
  fail: "הקבוצה לא נמצאה. כדאי לרענן.",
};
const AUTOS = [
  { name: "חזרה על הרצאות", about: "הרצאות שקראת חוזרות ב״החזרה של היום״ אחרי יום, 3, 7, 14 ו-30 ימים. בחינם · עד 2 ביום, 4 או 8 שאלות בכל פעם." },
  { name: "טיפים לתרגול", about: "טיפ או תזכורת קצרה, כשזה מתאים. בחינם · אחד ביום לכל היותר. נשמר במכשיר הזה." },
  {
    name: "עובדות מרכזיות מכל סיכום",
    about: "מסמנים את העובדות המרכזיות בכל סיכום חדש, פעם אחת לכל הקבוצה. מהתקציב החודשי של הקבוצה · ממשיכים עד התקרה החודשית, יחד עם הסיכום. את זה מפעילים ומכבים רק מי שפתחו את הקבוצה.",
  },
];
/** src/study/lib/veil.ts's firstWords (k = 3): what a shut block shows before its "…". */
const firstWords = (t) => {
  const all = norm(String(t).replace(/\[ש['׳]\s?[\d\s,–-]+\]/g, " ")).split(" ").filter(Boolean);
  if (all.length <= 3) return null;
  const cut = all.slice(0, 3);
  cut[2] = cut[2].replace(/[.,;:!?־–-]+$/, "") || cut[2];
  return cut.join(" ");
};

(async () => {
  const mock = await createMock({ dist, flags: flags.set });
  mock.seedLecture();
  const { db } = mock;
  const P = db.practice;
  const R = db.reviewMock;
  db.features = { points_ahead: true };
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
    if (o.init) await ctx.addInitScript(o.init);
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
    else if (o.top) await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    a11y.push(...(await snap(page, out, name)));
    shots.push(`${name}-light.png`, `${name}-dark.png`);
  };
  /** A screenshot at 320 px (light), and no sideways scroll there. */
  const shot320 = async (page, name, o = {}) => {
    const size = page.viewportSize();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(300);
    if (o.top) await page.evaluate(() => window.scrollTo(0, 0));
    const side = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${name}: no sideways scroll at 320 px`, side <= 1, `${side} px`);
    const extra = o.measure ? await o.measure(page) : null;
    await page.screenshot({ path: path.join(out, `${name}-320-light.png`) });
    shots.push(`${name}-320-light.png`);
    await page.setViewportSize(size);
    return extra;
  };

  /* ── the seed: lectures, questions, answers, reads ── */
  const fx = db.lectures.find((l) => l.id === mock.LECTURE_ID);
  const fxSections = db.sections.filter((s) => s.lecture_id === mock.LECTURE_ID);
  const NOA = db.members.find((m) => m.name === "נועה")?.user_id;
  const member = (name) => mock.member(name).user.id;
  const today = () => studyDay(Date.now());
  /** Noon (16:00 at the latest) of the study day `d` days back, so never across 04:00. */
  const daysAgo = (d) => (d === 0 ? Math.max(dayStart(today()), Date.now() - 60_000) : d === 1 ? Math.min(dayStart(today()) - 60_000, Date.now() - 18 * HOUR - 60_000) : dayStart(today() - d) + 12 * HOUR);
  let lseq = 200;
  let qseq = 500;
  /** A ready lecture like the fixture's (its eight parts). */
  const addLecture = (title, o = {}) => {
    const id = hex("eeeeeeee", ++lseq);
    const t = iso(Date.now() - 86_400_000 + lseq * 1000);
    db.lectures.push({ ...fx, id, title, created_at: t, updated_at: t, ...o });
    for (const s of fxSections) db.sections.push({ ...s, lecture_id: id, ...(o.sectionsOf ? o.sectionsOf(s) : {}) });
    return id;
  };
  /** n keyed questions on the lecture ("שאלה k: …"), the right answer ״Mockacillin״. */
  const addQuestions = (lid, n) => {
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
        figure: "", option_tags: [], hidden_at: null, stale_at: null, fixed_at: null, style: "mechanism", form: "one", layout: null, series: null, step: null, points: [],
      });
      P.keys.set(id, { answer: 1, explanations: ["", "", "", ""], takeaway: "", whens: [], seq: null });
      ids.push(id);
    }
    return ids;
  };
  const stemOf = (id) => P.questions.find((q) => q.id === id)?.question ?? "";
  const answer = (uid, qid, at, correct = true) =>
    P.answers.push({ user_id: uid, question_id: qid, choice: correct ? 1 : 0, correct, mode: "lecture", ms: 1000, confidence: 2, answered_at: iso(at), set_attempt: null });
  const read = (uid, lid, at) => db.reads.push({ id: `rv${db.reads.length + 1}`, lecture_id: lid, user_id: uid, read_at: iso(at) });
  const minutes = (m) => ({ "study-today-minutes": String(m) });
  const tipsMem = (uid, m) => ({ [`study-tips:${uid}`]: JSON.stringify({ day: null, today: null, counts: {}, dismissed: [], off: false, ...m }) });
  const tipsOff = (uid) => tipsMem(uid, { off: true });
  const rowsOf = (uid) => R.rows.get(uid) ?? [];
  const lastPref = () => [...R.calls].reverse().find((c) => c.fn === "study_review_pref");
  const reset = () => {
    R.failNext = null;
    db.features = { points_ahead: true };
    Object.assign(db.notifyMock, { health: null, send: false });
  };

  /** The member's Today: its lines (kind, label, chip, chip classes) once the queue shows. */
  const todayLines = async (page) => {
    await page.locator(".t-queue, .t-empty").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    return page.locator("ul.t-queue li.t-row").evaluateAll((els) =>
      els.map((li) => ({ kind: li.dataset.kind, label: (li.querySelector("b")?.textContent ?? "").replace(/[‎‏⁦-⁩]/g, "").trim(), chip: li.querySelector(".a-chip")?.textContent?.trim() ?? "", tone: li.querySelector(".a-chip")?.className ?? "" })),
    );
  };
  const reviewLabels = async (page) => (await todayLines(page)).filter((l) => l.kind === "review").map((l) => l.label);
  const label = (title) => `חזרה על ״${title}״`;

  /** Answers a session to its end: wrong (״Fictazole״) where `wrong(stem)`, else right; the stems in order. */
  const solve = async (page, wrong = () => false) => {
    await page.locator(".pq-lead, .pq-end").first().waitFor({ timeout: 15000 });
    const stems = [];
    const positions = [];
    for (let guard = 0; guard < 60 && !(await count(page, ".pq-end")); guard++) {
      if (await count(page, ".pq-next")) {
        await page.locator(".pq-next").click();
        continue;
      }
      if (await count(page, ".pq-options button.a-opt")) {
        const stem = await text(page, ".pq-lead");
        stems.push(stem);
        positions.push(await page.locator(".pq-pos").getAttribute("aria-label").catch(() => null));
        await page.locator(".pq-options button.a-opt", { hasText: wrong(stem) ? "Fictazole" : "Mockacillin" }).first().click();
        await page.locator(".pq-bets").getByRole("radio").first().click().catch(() => undefined);
        await page.locator(".practice-session > .ph-foot .a-btn.primary").click();
      }
      await page.locator(".pq-next, .pq-end").first().waitFor({ timeout: 15000 });
    }
    await page.locator(".pq-end").waitFor({ timeout: 15000 });
    return { stems, positions };
  };
  /** The session's end line (ReviewEnd shows once the lecture's row is read again). */
  const endLine = async (page) => {
    await until(async () => (await count(page, ".rv-end-line")) > 0 || (await count(page, ".rv-stop")) > 0, 10000, "the end line").catch(() => undefined);
    return (await count(page, ".rv-end-line")) ? text(page, ".rv-end-line") : "";
  };
  /** The first n questions of a session at these minutes (its position line and stems). */
  const firstOf = async (page) => {
    await page.locator(".pq-lead").first().waitFor({ timeout: 15000 });
    return { pos: await page.locator(".pq-pos").getAttribute("aria-label"), stem: await text(page, ".pq-lead") };
  };

  const scenarios = [];
  const scenario = (n, name, fn) => scenarios.push({ n, name, fn });
  /** Shared between 7, 10 and 24: the member who stopped a lecture. */
  const stopper = { uid: null, lid: null, title: "" };

  /* ── 1-2. ״החזרה של היום״ at 20 and 10 minutes ── */
  scenario(1, "today rows", async () => {
    const uid = member("רון");
    const A = { title: "משתני לולאה (Loop diuretics)" };
    const B = { title: "משתנים תיאזידיים (Thiazides)" };
    const C = { title: "חוסמי בטא (Beta blockers)" };
    for (const [x, d] of [[A, 9], [B, 4], [C, 1]]) {
      x.id = addLecture(x.title);
      x.qs = addQuestions(x.id, 8);
      read(uid, x.id, daysAgo(d));
      x.read = d;
    }
    // Every other row: a question she got wrong yesterday in the quiz (T's row, before the reviews).
    db.todayMock.returns.push({ user_id: uid, question_id: A.qs[0], lecture_id: A.id, wrong_at: iso(daysAgo(1)), step: 1, choice: 0, bet: 2, fixed_in_discussion: false });
    let page = await open("רון", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const base = { lines: await todayLines(page), cards: await count(page, "main .a-card") };
    // A begun yesterday (2 left), B and C due: A's and B's lines fit 20 minutes after the quiz row.
    R.seed(uid, [
      { lecture_id: A.id, step: 2, due_day: today() - 4, read_day: today() - 9, question_ids: A.qs, asked: 6, key_left: 2 },
      { lecture_id: B.id, step: 1, due_day: today() - 3, read_day: today() - 4, question_ids: B.qs },
      { lecture_id: C.id, step: 1, due_day: today(), read_day: today() - 1, question_ids: C.qs },
    ]);
    page = await open("רון", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const lines = await todayLines(page);
    const rev = lines.filter((l) => l.kind === "review");
    const kinds = lines.map((l) => l.kind);
    const firstReview = kinds.indexOf("review");
    check(
      "1 today 20: two review lines after every other row: ״חזרה על ״A״״ with ״קראת לפני 9 ימים״, then B with ״קראת לפני 4 ימים״",
      rev.length === 2 && rev[0].label === label(A.title) && rev[0].chip === "קראת לפני 9 ימים" && rev[1].label === label(B.title) && rev[1].chip === "קראת לפני 4 ימים" && firstReview > 0 && kinds.slice(firstReview).every((k) => k === "review"),
      JSON.stringify(lines),
    );
    check("1 today 20: the third (C, due today) rolls over: not shown", !lines.some((l) => l.label === label(C.title)), JSON.stringify(lines.map((l) => l.label)));
    check("1 today 20: the review chips are busy", rev.every((l) => /\bbusy\b/.test(l.tone)), rev.map((l) => l.tone).join(" | "));
    const cards = await count(page, "main .a-card");
    check("1 today 20: no new card (the rows are rows in the queue; the cards are as without them)", cards === base.cards && base.lines.every((l) => l.kind !== "review"), `${base.cards} → ${cards}`);
    await shot(page, "today-20", { top: true });
    // 2. At 10 minutes: one review line, the oldest due.
    await page.getByRole("button", { name: "10 דקות" }).click();
    await page.waitForTimeout(500);
    const ten = await todayLines(page);
    const rev10 = ten.filter((l) => l.kind === "review");
    check("2 today 10: one review line, the oldest due (A)", rev10.length === 1 && rev10[0].label === label(A.title) && rev10[0].chip === "קראת לפני 9 ימים", JSON.stringify(ten));
    await shot(page, "today-10", { top: true });
    // The rows sat today count toward the day's two: A sat (its step done), one more at 20 minutes, B;
    // B sat too, no third (C stays for tomorrow), at 45 minutes neither. (Not its quiz question, qs[0].)
    for (const q of A.qs.slice(1, 5)) answer(uid, q, Date.now() - 60_000);
    page = await open("רון", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const one = await reviewLabels(page);
    check("1 today 20: A sat today, one more: B (C rolls over)", JSON.stringify(one) === JSON.stringify([label(B.title)]), JSON.stringify(one));
    for (const q of B.qs.slice(0, 4)) answer(uid, q, Date.now() - 60_000);
    page = await open("רון", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const two = await reviewLabels(page);
    const p45 = await open("רון", "/?v=today", { storage: { ...minutes(45), ...tipsOff(uid) } });
    const two45 = await reviewLabels(p45);
    check(
      "1 today 20 and 45: A and B sat today, no third review (C, due today, waits)",
      two.length === 0 && two45.length === 0 && rowsOf(uid).filter((r) => r.satDay === today()).length === 2,
      JSON.stringify({ two, two45 }),
    );
  });

  /* ── 3-4. The run, 8 questions in the row's order, all right ── */
  scenario(3, "run and all right", async () => {
    const uid = member("גל");
    const title = "משתנים חוסכי אשלגן (K-sparing)";
    const lid = addLecture(title);
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(1));
    // The row's order is not the questions' own: the session must ask in the row's.
    const order = [qs[5], qs[2], qs[7], qs[0], qs[3], qs[6], qs[1], qs[4]];
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: order }]);
    const page = await open("גל", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const lines = await todayLines(page);
    check("3 run: Today has the lecture's review line", lines.length === 1 && lines[0].kind === "review" && lines[0].label === label(title) && lines[0].chip === "קראת אתמול", JSON.stringify(lines));
    await page.locator(".t-start .a-btn.primary").click();
    await page.locator('main.t-session[data-kind="review"]').waitFor({ timeout: 15000 });
    const row = { label: await text(page, ".t-other b"), chip: await text(page, ".t-other .a-chip"), go: await text(page, ".ph-foot .a-btn.primary") };
    check("3 run: the review row shows ״חזרה על ״{lecture}״״, ״קראת אתמול״ and ״לתרגל״", row.label === label(title) && row.chip === "קראת אתמול" && row.go === "לתרגל", JSON.stringify(row));
    await shot(page, "run-row");
    await page.locator(".ph-foot .a-btn.primary").click();
    await until(async () => search(page).get("s") === `u.${lid}`, 10000, "the review session");
    check("3 run: ״לתרגל״ opens ?v=practice&s=u.<lecture>", search(page).get("v") === "practice" && search(page).get("s") === `u.${lid}`, page.url());
    const head = await text(page, "main h1, main h2").catch(() => "");
    const r = await solve(page);
    check("3 run: 8 questions at 20 minutes, in the row's order", r.stems.length === 8 && r.positions[0] === "שאלה 1 מתוך 8" && r.stems.every((s, i) => s === stemOf(order[i])), JSON.stringify({ head, positions: r.positions.slice(0, 2), stems: r.stems }));
    // 4. All right: the next review in 3 days, the stop link; back on Today the row is gone.
    const line = await endLine(page);
    const stop = (await count(page, ".rv-stop")) ? await text(page, ".rv-stop") : "";
    check("4 all right: ״החזרה הבאה על ההרצאה בעוד 3 ימים.״ and ״לא לחזור על ההרצאה הזו״", line === W.next3 && stop === W.stop, JSON.stringify({ line, stop }));
    await shot(page, "end-next", { at: ".rv-end" });
    await page.locator(".pq-review-on").click();
    await until(async () => search(page).get("v") === "today" || (await count(page, ".t-queue, .t-empty")) > 0, 10000, "Today");
    const after = await reviewLabels(page.url().includes("run=1") ? await open("גל", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } }) : page);
    check("4 all right: back on Today the lecture's row is gone", !after.includes(label(title)), JSON.stringify(after));
    // 3 at 10 minutes: 4 questions, the row's first four.
    const uid2 = member("גלית");
    const lid2 = addLecture("משתנים אוסמוטיים (Osmotic diuretics)");
    const qs2 = addQuestions(lid2, 8);
    read(uid2, lid2, daysAgo(2));
    const order2 = [...qs2].reverse();
    R.seed(uid2, [{ lecture_id: lid2, step: 1, due_day: today() - 1, read_day: today() - 2, question_ids: order2 }]);
    const p10 = await open("גלית", `/?v=practice&s=u.${lid2}`, { storage: { ...minutes(10), ...tipsOff(uid2) } });
    const r10 = await solve(p10);
    check("3 run: 4 questions at 10 minutes, the row's first four", r10.stems.length === 4 && r10.positions[0] === "שאלה 1 מתוך 4" && r10.stems.every((s, i) => s === stemOf(order2[i])), JSON.stringify(r10));
  });

  /* ── 5. Two wrong: what was left comes back tomorrow, wrong first ── */
  scenario(5, "two wrong", async () => {
    const uid = member("דנה");
    const title = "מעכבי אנהידרז פחמתי (CA inhibitors)";
    const lid = addLecture(title);
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(1));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs }]);
    const wrong = new Set([stemOf(qs[5]), stemOf(qs[2])]);
    let page = await open("דנה", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(20), ...tipsOff(uid) } });
    const r = await solve(page, (s) => wrong.has(s));
    const line = await endLine(page);
    check("5 two wrong: 8 asked, the end says ״השאלות שנשארו יחזרו מחר ב״החזרה של היום״.״", r.stems.length === 8 && line === W.left && (await count(page, ".rv-stop")) === 1, JSON.stringify({ line, n: r.stems.length }));
    await shot(page, "end-left", { at: ".rv-end" });
    // The next day: the row is due and asks exactly those two, wrong first (in the lecture's order: 3, then 6).
    R.nextDay();
    page = await open("דנה", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const lines = await todayLines(page);
    check("5 next day: Today has the lecture's review line again", lines.some((l) => l.kind === "review" && l.label === label(title)), JSON.stringify(lines));
    page = await open("דנה", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(20), ...tipsOff(uid) } });
    const r2 = await solve(page);
    check("5 next day: the session asks exactly the two wrong ones, in order", r2.stems.length === 2 && r2.positions[0] === "שאלה 1 מתוך 2" && r2.stems[0] === stemOf(qs[2]) && r2.stems[1] === stemOf(qs[5]), JSON.stringify(r2));
    const line2 = await endLine(page);
    check("5 next day: both right → the step is done (the next review in 3 days)", line2 === W.next3, line2);
  });

  /* ── 6. The fifth step ── */
  scenario(6, "fifth step", async () => {
    const uid = member("עמית");
    const lid = addLecture("נוגדי קרישה (Anticoagulants)");
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(60));
    R.seed(uid, [{ lecture_id: lid, step: 5, due_day: today(), read_day: today() - 60, question_ids: qs }]);
    const page = await open("עמית", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(10), ...tipsOff(uid) } });
    const r = await solve(page);
    const line = await endLine(page);
    check("6 fifth: ״סיימת את כל החזרות על ההרצאה.״ and no stop link", r.stems.length === 4 && line === W.allDone && (await count(page, ".rv-stop")) === 0, JSON.stringify({ line, n: r.stems.length }));
    await shot(page, "end-all", { at: ".rv-end" });
  });

  /* ── 7. ״לא לחזור על ההרצאה הזו״ ── */
  scenario(7, "stop", async () => {
    const uid = member("יעל");
    const title = "סטטינים (Statins)";
    const lid = addLecture(title);
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(1));
    Object.assign(stopper, { uid, lid, title });
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs }]);
    const page = await open("יעל", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(10), ...tipsOff(uid) } });
    await solve(page);
    const line0 = await endLine(page);
    await page.locator(".rv-stop").click();
    await page.locator(".a-toast").waitFor({ timeout: 10000 });
    const toast = { text: await text(page, ".a-toast span"), act: await text(page, ".a-toast .toast-act") };
    const call = lastPref();
    check(
      "7 stop: the toast ״ההרצאה לא תחזור ב״החזרה של היום״. אפשר להחזיר אותה ב״שלי״ ← ״אוטומציות״.״ with ״ביטול״; study_review_pref stopped it",
      toast.text === W.stopped && toast.act === W.undo && call?.body?.p_lecture === lid && call?.body?.p_skip === true && R.prefs.get(uid)?.skip.includes(lid),
      JSON.stringify({ toast, call: call?.body }),
    );
    check("7 stop: the link goes once stopped", (await count(page, ".rv-stop")) === 0, "");
    const endNow = () =>
      page.evaluate(() => ({
        stopped: document.querySelector(".rv-end-stopped")?.textContent ?? null,
        line: document.querySelector(".rv-end-line")?.textContent ?? null,
        focus: document.activeElement?.className ?? "",
      }));
    await until(async () => (await endNow()).stopped !== null, 5000, "the stopped line").catch(() => undefined);
    const e1 = await endNow();
    check("7 stop: the end's line says so in place of when it comes back, and takes the focus", norm(e1.stopped) === W.stopped && e1.line === null && /\brv-end-stopped\b/.test(e1.focus) && line0 === W.next3, JSON.stringify({ line0, e1 }));
    await shot(page, "stop-toast", { at: ".rv-end" });
    await page.locator(".a-toast .toast-act").click();
    await until(async () => (await count(page, ".rv-stop")) === 1, 10000, "the link back");
    await page.waitForTimeout(150);
    const e2 = await endNow();
    check(
      "7 stop: ״ביטול״ brings it back (p_skip false; the line about coming back, the link, the focus on it)",
      lastPref()?.body?.p_skip === false && !R.prefs.get(uid).skip.includes(lid) && e2.stopped === null && norm(e2.line) === line0 && /\brv-stop\b/.test(e2.focus),
      JSON.stringify({ pref: lastPref()?.body, e2 }),
    );
    await page.locator(".rv-stop").click();
    await until(async () => R.prefs.get(uid)?.skip.includes(lid), 10000, "stopped again");
    // The line lasts: the toast comes and goes, the line stays (until the screen does).
    await page.locator(".a-toast").waitFor({ timeout: 10000 });
    await page.locator(".a-toast").waitFor({ state: "detached", timeout: 10000 });
    const e3 = await endNow();
    check("7 stop: once the toast is gone the line stays", norm(e3.stopped) === W.stopped && (await count(page, ".rv-stop")) === 0, JSON.stringify(e3));
    // Days later its step would be due (and not sat that day): Today has no row for it.
    Object.assign(rowsOf(uid)[0], { state: "due", due_day: pfMock.dateOfDay(today()), satDay: null });
    const t = await open("יעל", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const labels = await reviewLabels(t);
    check("7 stop: stopped again, Today has no row for it (its step due)", !labels.includes(label(title)), JSON.stringify(labels));
  });

  /* ── 8-10. ״שלי״'s row, ״אוטומציות״, the stopped lecture ── */
  scenario(8, "autos", async () => {
    if (!stopper.uid) throw new Error("needs scenario 7");
    const uid = stopper.uid;
    // Pushes offered to this member, so ״שלי״ has its notifications row (as notify-push.cjs wires them).
    Object.assign(db.notifyMock, { health: { notify: true, vapid: VAPID }, send: true });
    // Tips as they start (on), so the screenshots show the screen as a member first finds it.
    const page = await open("יעל", "/?v=me", { storage: {} });
    await page.locator(".rv-me-row").waitFor({ timeout: 15000 });
    await page.locator(".ntf-links").waitFor({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(300);
    const order = await page.evaluate(() => {
      const row = document.querySelector(".rv-me");
      const prev = row?.previousElementSibling;
      return { prev: prev?.className ?? "", ntf: Boolean(document.querySelector(".ntf-links")), text: (row?.textContent ?? "").trim() };
    });
    check("8 ״שלי״: the row ״אוטומציות״ right after the notifications row", order.ntf && /\bntf-links\b/.test(order.prev) && norm(order.text) === "אוטומציותמה קורה בלי לחיצה, ומה כבוי".replace(/\s+/g, " "), JSON.stringify(order));
    await page.locator(".rv-me-row").click();
    await page.locator("main.rv-autos").waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    const tab = await page.evaluate(() => [...document.querySelectorAll('[aria-current="page"]')].map((e) => e.textContent.trim()));
    check("8 ״אוטומציות״: ?v=autos, the tab ״שלי״ marked, the back link ״→ שלי״", search(page).get("v") === "autos" && tab.includes("שלי") && (await text(page, ".ph-head .back")) === "→ שלי", JSON.stringify({ url: page.url(), tab }));
    // 9. The screen.
    const s = await page.evaluate(() => ({
      h1: document.querySelector("main h1")?.textContent?.trim() ?? "",
      intro: document.querySelector(".rv-intro")?.textContent ?? "",
      secs: [...document.querySelectorAll(".rv-sec h2")].map((h) => h.textContent.trim()),
      heads: [...document.querySelectorAll("main :is(h2, h3)")].map((h) => h.textContent.trim()),
      rows: [...document.querySelectorAll(".rv-auto")].map((r) => ({ name: r.querySelector(".rv-auto-text b")?.textContent ?? "", about: r.querySelector(".rv-auto-about")?.innerText ?? "" })),
      main: document.querySelector("main")?.innerText ?? "",
    }));
    check("9 autos: the heading ״אוטומציות״ and the intro word for word", s.h1 === "אוטומציות" && norm(s.intro) === W.intro, JSON.stringify({ h1: s.h1, intro: s.intro }));
    check("9 autos: one section, ״אישי״ (no ״לכל הקבוצה״, no ״מה קרה לאחרונה״)", JSON.stringify(s.secs) === JSON.stringify(["אישי"]) && !s.heads.some((h) => h.includes("לכל הקבוצה") || h.includes("מה קרה לאחרונה")) && !s.main.includes("מה קרה לאחרונה"), JSON.stringify(s.heads));
    check(
      "9 autos: ״חזרה על הרצאות״, ״טיפים לתרגול״, ״עובדות מרכזיות מכל סיכום״ in order, each with what it does, whose budget (never an amount) and its cap",
      s.rows.length === 3 && s.rows.every((r, i) => norm(r.name) === AUTOS[i].name && norm(r.about) === AUTOS[i].about),
      JSON.stringify(s.rows),
    );
    // 10. The stopped lecture, under ״הרצאות שלא חוזרים עליהן״.
    const listed = (await count(page, ".rv-stopped")) ? { h: await text(page, ".rv-stopped h3"), items: (await page.locator(".rv-stopped li").allInnerTexts()).map(norm) } : null;
    check("10 autos: the stopped lecture under ״הרצאות שלא חוזרים עליהן״, with ״להחזיר״", listed && listed.h === W.stoppedH && listed.items.length === 1 && listed.items[0] === `${stopper.title} להחזיר`, JSON.stringify(listed));
    const named = await page.evaluate(() => {
      const li = document.querySelector(".rv-stopped li");
      return { label: li?.querySelector("button")?.getAttribute("aria-label") ?? "", ltr: [...(li?.querySelectorAll('bdi bdi[dir="ltr"]') ?? [])].map((b) => b.textContent) };
    });
    check("10 autos: ״להחזיר״ is named with its lecture, and the title's English sits apart (left to right)", named.label === `להחזיר את ״${stopper.title}״` && named.ltr.length === 1 && named.ltr[0].includes("Statins"), JSON.stringify(named));
    await shot(page, "autos-stopped", { top: true });
    await page.locator(".rv-stopped button", { hasText: "להחזיר" }).click();
    await until(async () => (await count(page, ".rv-stopped")) === 0, 10000, "the list empty");
    check("10 autos: ״להחזיר״ removes it (p_skip false)", lastPref()?.body?.p_lecture === stopper.lid && lastPref()?.body?.p_skip === false && !R.prefs.get(uid).skip.includes(stopper.lid), JSON.stringify(lastPref()?.body));
    await shot(page, "autos", { top: true });
    // 23. 320 px: no sideways scroll.
    await shot320(page, "autos", { top: true });
    const t = await open("יעל", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    check("10 autos: back on Today, the lecture's row again", (await reviewLabels(t)).includes(label(stopper.title)), "");
  });

  /* ── 11. The review switch ── */
  scenario(11, "review switch", async () => {
    const uid = member("אורי");
    const title = "חוסמי ACE (ACE inhibitors)";
    const lid = addLecture(title);
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(2));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today() - 1, read_day: today() - 2, question_ids: qs }]);
    const page = await open("אורי", "/?v=autos", { storage: tipsOff(uid) });
    const sw = page.getByRole("switch", { name: "חזרה על הרצאות" });
    await until(async () => (await sw.isEnabled()) && (await sw.isChecked()), 10000, "the switch read");
    await sw.click();
    await until(async () => lastPref()?.body?.p_on === false, 10000, "the save");
    check("11 switch off: study_review_pref got p_on false; the switch shows off", (await sw.isChecked()) === false && R.prefs.get(uid)?.review === false, JSON.stringify(lastPref()?.body));
    await shot(page, "autos-off", { top: true });
    let t = await open("אורי", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    check("11 switch off: Today has no review row", (await reviewLabels(t)).length === 0, "");
    await sw.click();
    await until(async () => lastPref()?.body?.p_on === true, 10000, "the save");
    t = await open("אורי", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    check("11 switch on again: the row is back", (await reviewLabels(t)).includes(label(title)), "");
  });

  /* ── 12. The tips switch ── */
  scenario(12, "tips switch", async () => {
    const uid = member("מאיה");
    const L1 = addLecture("אנטיביוטיקה (Antibiotics) א");
    addQuestions(L1, 6);
    const L2 = addLecture("אנטיביוטיקה (Antibiotics) ב");
    addQuestions(L2, 6);
    const page = await open("מאיה", "/?v=autos", { storage: {} });
    const sw = page.getByRole("switch", { name: "טיפים לתרגול" });
    await sw.waitFor({ timeout: 10000 });
    await sw.click();
    const memOff = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), `study-tips:${uid}`)) || "{}");
    check("12 tips off: study-tips:<user> holds off: true", memOff.off === true && (await sw.isChecked()) === false, JSON.stringify(memOff));
    const tipAfterRead = async (lid) => {
      await page.goto(`${mock.base}/?l=${lid}`);
      await page.locator(".pf-after").waitFor({ timeout: 15000 });
      await page.locator(".read-mark button").click();
      await until(async () => db.reads.some((r) => r.lecture_id === lid && r.user_id === uid), 10000, "the read mark");
      let tip = "";
      await until(async () => {
        tip = (await count(page, ".pf-after .pf-tip")) ? await text(page, ".pf-after .pf-tip") : "";
        return tip.length > 0;
      }, 4000, "a tip").catch(() => undefined);
      return tip;
    };
    const off = await tipAfterRead(L1);
    check("12 tips off: after reading, the card shows no tip line", off === "", off);
    await page.goto(`${mock.base}/?v=autos`);
    await sw.waitFor({ timeout: 10000 });
    await sw.click();
    const memOn = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), `study-tips:${uid}`)) || "{}");
    const on = await tipAfterRead(L2);
    // Two read lectures with no practice yet (L1 and L2): T6 is the one the card offers (ORDER.after is T6, N1).
    const id = await page.locator(".pf-after .pf-tip").getAttribute("data-tip").catch(() => null);
    check("12 tips on again: off false, and a tip shows after reading (T6: two lectures read, none practised)", memOn.off === false && id === "T6" && on.startsWith(W.T6), JSON.stringify({ memOn, id, on }));
  });

  /* ── 13. The facts row ── */
  scenario(13, "facts row", async () => {
    const uid = member("ליאור");
    const page = await open("ליאור", "/?v=autos", { storage: tipsOff(uid) });
    const last = page.locator(".rv-auto").last();
    await until(async () => (await last.locator(".a-chip").count()) > 0, 10000, "the state");
    const on = await text(page, ".rv-auto:last-child .a-chip");
    db.features = { points_ahead: false };
    await page.reload();
    await page.locator("main.rv-autos").waitFor({ timeout: 15000 });
    await until(async () => (await page.locator(".rv-auto").last().locator(".a-chip").count()) > 0, 10000, "the state");
    const off = await text(page, ".rv-auto:last-child .a-chip");
    const inputs = await page.locator(".rv-auto").last().locator("input").count();
    check("13 facts: ״פועל״ with points_ahead on, ״כבוי״ with it off; no switch", on === "פועל" && off === "כבוי" && inputs === 0, JSON.stringify({ on, off, inputs }));
  });

  /* ── 14-19. The reader: the header, ״תצוגה״, the reading modes ── */
  const L = mock.LECTURE_ID;
  const lectureTitle = fx.title;
  /** The member's reader on the fixture lecture, its parts drawn. */
  const reader = async (who, o = {}) => {
    const page = await open(who, `/?v=lecture&l=${L}`, o);
    await page.locator(".lecture-body [data-blk]").first().waitFor({ timeout: 15000 });
    await page.locator(".head-tools button").first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(500);
    return page;
  };
  const headButtons = async (page) => (await page.locator(".head-tools button").allInnerTexts()).map(norm);
  const viewBtn = (page) => page.locator(".head-tools button", { hasText: "תצוגה" });
  const sheetOf = (page) => page.locator('.a-sheet[aria-label="תצוגה"]');
  const openSheet = async (page) => {
    await viewBtn(page).click();
    await sheetOf(page).waitFor({ timeout: 10000 });
    await page.waitForTimeout(200);
  };
  const closeSheet = async (page) => {
    await page.keyboard.press("Escape");
    await sheetOf(page).waitFor({ state: "detached", timeout: 10000 });
    await page.waitForTimeout(200);
  };
  const chooseMode = async (page, name) => {
    await openSheet(page);
    await sheetOf(page).getByRole("radio", { name }).click();
    await closeSheet(page);
  };
  const counts = (page) =>
    page.evaluate(() => ({
      veiled: document.querySelectorAll(".summary .veiled").length,
      tables: document.querySelectorAll(".summary .veiled-table").length,
      clamp: document.querySelectorAll(".summary .clamp").length,
      all: document.querySelectorAll(".veil-all").length,
      chips: document.querySelectorAll(".summary .note-dot, .summary .blk-extras, .summary .n-anchor, .summary [data-chip]").length,
    }));
  /** Each block of the parts as drawn now: part, anchor, tag, text, classes, and `words`: its text
   *  as the veil reads it (no slide tags, pictures or chips; veil.ts counts the summary's own words). */
  const blocks = (page) =>
    page.locator(".lecture-body section.part[data-part] [data-blk]").evaluateAll((els) =>
      els.map((e) => {
        const bare = e.cloneNode(true);
        bare.querySelectorAll(".a-tag[data-slides], figure, .note-dot, .blk-extras, .n-anchor, [data-chip], .veil-more").forEach((x) => x.remove());
        const flat = (t) => (t ?? "").replace(/\s+/g, " ").trim();
        return { part: e.closest("[data-part]").dataset.part, blk: e.dataset.blk, tag: e.tagName.toLowerCase(), text: flat(e.innerText), words: flat(bare.textContent), cls: e.className };
      }),
    );
  // A comment on part 1's first paragraph: its chip shows under it in ״קריאה רגילה״ only.
  db.comments.push({ id: "c0000009-0000-4000-8000-000000000009", lecture_id: L, part_idx: 1, anchor: 1, quote: "", kind: "comment", body: "הערה על הפסקה", parent_id: null, resolved: false, author_id: NOA, created_at: iso(Date.now() - HOUR) });

  scenario(14, "header and sheet", async () => {
    const uid = member("נגה");
    const page = await reader("נגה", { storage: tipsOff(uid) });
    const btns = await headButtons(page);
    check("14 header: ״תוכן״, ״תצוגה״, ״שיתוף״ in that order, no ״א-״ or ״א+״", JSON.stringify(btns) === JSON.stringify(["תוכן", "תצוגה", "שיתוף"]), JSON.stringify(btns));
    await shot(page, "header", { top: true });
    // 23. 320 px: the three buttons fit, apart, each a 44 px target. The pills are 38 px boxes in the
    // tray's 44 px (study.css .head-tools); the kit's .a-btn::after makes each 44 px to the finger
    // (kit.css), so the target is its padding box plus that ::after, and a press at its top and its
    // centre lands on it. (Its last few px below overlap ״להקריא לקבוצה״'s own ::after in the bar
    // under the header, as before this slice and with the flag off: build-C.md.)
    const fit = await shot320(page, "header", {
      top: true,
      measure: (p) =>
        p.locator(".head-tools button").evaluateAll((els) => {
          const w = document.documentElement.clientWidth;
          const r = els.map((e) => e.getBoundingClientRect());
          const each = els.map((e, i) => {
            const cs = getComputedStyle(e);
            const a = getComputedStyle(e, "::after");
            const bt = parseFloat(cs.borderTopWidth);
            const target = r[i].height - bt - parseFloat(cs.borderBottomWidth) - parseFloat(a.top) - parseFloat(a.bottom);
            const x = r[i].left + r[i].width / 2;
            const on = (y) => document.elementFromPoint(x, y)?.closest("button") === e;
            return { box: Math.round(r[i].height), target: Math.round(target * 10) / 10, top: on(r[i].top + bt + parseFloat(a.top) + 0.5), mid: on(r[i].top + r[i].height / 2) };
          });
          return { inside: r.every((x) => x.left >= 0 && x.right <= w + 0.5), row: r.every((x) => Math.abs(x.top - r[0].top) < 1), apart: r.every((x, i) => r.every((y, j) => i === j || x.right <= y.left + 0.5 || y.right <= x.left + 0.5)), each };
        }),
    });
    check("23 320 px: the header's three buttons fit in one row, apart, each a 44 px target", fit.inside && fit.row && fit.apart && fit.each.length === 3 && fit.each.every((b) => b.target >= 44 && b.top && b.mid), JSON.stringify(fit));
    // 15. The sheet.
    const size0 = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".lecture-body .summary p")).fontSize));
    await openSheet(page);
    const s = await page.evaluate(() => {
      const sheet = document.querySelector('.a-sheet[aria-label="תצוגה"]');
      return {
        dialog: sheet?.getAttribute("role") === "dialog" && sheet?.getAttribute("aria-modal") === "true",
        focus: Boolean(document.activeElement?.closest('.a-sheet[aria-label="תצוגה"]')),
        heads: [...(sheet?.querySelectorAll("h3") ?? [])].map((h) => h.textContent.trim()),
        radios: [...(sheet?.querySelectorAll('[role="radio"]') ?? [])].map((r) => `${r.textContent.trim()}:${r.getAttribute("aria-checked")}`),
        size: sheet?.querySelector(".size-now")?.textContent?.trim() ?? "",
      };
    });
    const heads = flags.recordings ? ["גודל הטקסט", "קריאה", "להציג"] : ["גודל הטקסט", "קריאה"];
    check(
      `15 sheet: a dialog with focus inside; ״גודל הטקסט״ then ״קריאה״${flags.recordings ? " then ״להציג״" : ", no ״להציג״"}; the three modes, ״קריאה רגילה״ on`,
      s.dialog && s.focus && JSON.stringify(s.heads) === JSON.stringify(heads) && JSON.stringify(s.radios) === JSON.stringify(["קריאה רגילה:true", "רק כותרות וטבלאות:false", "חזרה מהזיכרון:false"]),
      JSON.stringify(s),
    );
    await shot(page, "sheet");
    await sheetOf(page).getByRole("button", { name: "טקסט גדול יותר" }).click();
    await page.waitForTimeout(300);
    const size1 = await text(page, '.a-sheet[aria-label="תצוגה"] .size-now');
    const px1 = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".lecture-body .summary p")).fontSize));
    await closeSheet(page);
    const focus = await page.evaluate(() => ({ text: document.activeElement?.textContent?.trim() ?? "", inHead: Boolean(document.activeElement?.closest(".head-tools")) }));
    check("15 sheet: ״א+״ grows the text", Number(size1) > Number(s.size) && px1 > size0, JSON.stringify({ before: s.size, after: size1, px: [size0, px1] }));
    check("15 sheet: Escape closes it and focus returns to ״תצוגה״", focus.text === "תצוגה" && focus.inHead, JSON.stringify(focus));
    // A mode chosen in the sheet: Escape gives focus back to ״תצוגה״ too.
    await chooseMode(page, "רק כותרות וטבלאות");
    const focus2 = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
    check("15 sheet: after choosing a mode, Escape gives focus back to ״תצוגה״", focus2 === "תצוגה", focus2);
    await chooseMode(page, "קריאה רגילה");
    await page.goto(`${mock.base}/?v=me`);
    await page.locator(".me-screen .size-now").waitFor({ timeout: 15000 });
    const meSize = await text(page, ".me-screen .size-now");
    check("15 sheet: ״שלי״'s size control shows the same size", meSize === size1, `${meSize} vs ${size1}`);
  });

  scenario(16, "recall", async () => {
    const uid = member("שחר");
    const page = await reader("שחר", { storage: tipsOff(uid) });
    const before = await blocks(page);
    const chips0 = (await counts(page)).chips;
    await openSheet(page);
    await sheetOf(page).getByRole("radio", { name: "חזרה מהזיכרון" }).click();
    await page.locator(".a-toast").waitFor({ timeout: 10000 });
    const toast = await text(page, ".a-toast span");
    await closeSheet(page);
    check("16 recall: the toast ״הפסקאות מוסתרות. מנסים להיזכר, ולוחצים כדי לפתוח.״", toast === W.recallOn, toast);
    const after = await blocks(page);
    const byKey = new Map(before.map((b) => [`${b.part}:${b.blk}`, b]));
    const bad = [];
    let veiled = 0;
    for (const b of after) {
      const was = byKey.get(`${b.part}:${b.blk}`);
      if (!was) continue;
      const words = firstWords(was.words);
      if (["p", "li", "aside"].includes(b.tag)) {
        if (words === null) {
          if (/\bveiled\b/.test(b.cls)) bad.push(`${b.part}:${b.blk} short but veiled`);
        } else if (!/\bveiled\b/.test(b.cls) || norm(b.text) !== `${words}…`) bad.push(`${b.part}:${b.blk} ${b.tag} "${b.text}" ≠ "${words}…"`);
        else veiled += 1;
      }
      if (/^h[1-6]$/.test(b.tag) && (b.text !== was.text || /\bveiled\b/.test(b.cls))) bad.push(`${b.part}:${b.blk} heading changed`);
    }
    check("16 recall: each paragraph, list item and ״שימו לב״ box shows its first 3 words and ״…״; headings stay", bad.length === 0 && veiled > 20, `${veiled} veiled; ${bad.slice(0, 4).join(" | ")}`);
    const tables = await page.locator(".summary .veiled-table").evaluateAll((els) =>
      els.map((t) => {
        const clear = (el) => getComputedStyle(el).color !== "rgba(0, 0, 0, 0)";
        return {
          head: [...t.querySelectorAll("thead th")].every(clear),
          first: [...t.querySelectorAll("tbody tr > :first-child")].every(clear),
          rest: [...t.querySelectorAll("tbody td:not(:first-child)")].every((td) => !clear(td)),
          n: t.querySelectorAll("tbody td:not(:first-child)").length,
        };
      }),
    );
    check("16 recall: tables keep their header row and first column, the rest hidden", tables.length >= 3 && tables.every((t) => t.head && t.first && t.rest && t.n > 0), JSON.stringify(tables));
    const c = await counts(page);
    check("16 recall: no chips or notes under the paragraphs (one showed in ״קריאה רגילה״)", chips0 > 0 && c.chips === 0, JSON.stringify({ chips0, c }));
    // A shut list item stays a list item (no role or tab stop of its own): its words are the button.
    // A shut table is a button named by its first header.
    const roles = await page.evaluate(() => {
      const lis = [...document.querySelectorAll(".summary li.veiled")];
      return {
        lis: lis.length,
        bad: lis
          .filter((li) => {
            const b = li.querySelector(":scope > [role=button]");
            return li.hasAttribute("role") || li.hasAttribute("tabindex") || !b || b.getAttribute("aria-expanded") !== "false" || b.tabIndex !== 0;
          })
          .map((li) => li.outerHTML.slice(0, 120)),
        tables: [...document.querySelectorAll(".summary .veiled-table")].map((t) => `${t.getAttribute("role")}|${t.getAttribute("aria-expanded")}|${t.getAttribute("aria-label")}|${t.tabIndex}`),
      };
    });
    check(
      "16 recall: a shut list item keeps its role, its words a button (aria-expanded false, a tab stop); a shut table is a button named ״טבלה מוסתרת: {its first header}״",
      roles.lis > 3 && roles.bad.length === 0 && roles.tables.length >= 3 && roles.tables.every((t) => /^button\|false\|טבלה מוסתרת: \S.*\|0$/.test(t)),
      JSON.stringify(roles).slice(0, 600),
    );
    await shot(page, "recall", { top: true });
    // 17. A press opens one block in full; a second press opens its actions.
    const first = page.locator('section.part[data-part="1"] p.veiled').first();
    const blk = await first.getAttribute("data-blk");
    const full = byKey.get(`1:${blk}`)?.text ?? "";
    await first.click();
    const el = page.locator(`section.part[data-part="1"] [data-blk="${blk}"]`).first();
    await until(async () => !(await el.getAttribute("class")).includes("veiled"), 5000, "the block open");
    const opened = norm(await el.innerText());
    check("17 press: one block opens in full", opened.startsWith(full.slice(0, 40)) && opened.length >= full.length - 2 && (await counts(page)).veiled === c.veiled - 1, JSON.stringify({ opened: opened.slice(0, 60), full: full.slice(0, 60) }));
    await el.click();
    await until(async () => (await el.getAttribute("class")).includes("blk-selected"), 5000, "the actions");
    check("17 press: a second press opens its actions (today's press)", (await page.locator(`section.part[data-part="1"] .blk-actions`).count()) === 1, "");
    await shot(page, "recall-open", { at: `section.part[data-part="1"] [data-blk="${blk}"]` });
    // From the keyboard: Enter on a shut list item's button, or on a shut paragraph, opens it, and the focus stays on it
    // (each redraw draws the blocks anew: the focus must come back after every one). Escape lets the selected block
    // go first, and each target is scrolled to before it takes the focus: a selected block scrolled away lets go,
    // which redraws the summary (as it always has), and a block focused just before such a redraw loses the focus.
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    const byKeyboard = async (target) => {
      const at = await target.evaluate((b) => ({ part: b.closest("[data-part]").dataset.part, blk: b.closest("[data-blk]").getAttribute("data-blk") }));
      await target.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await target.focus();
      await page.keyboard.press("Enter");
      const el = page.locator(`section.part[data-part="${at.part}"] [data-blk="${at.blk}"]`).first();
      await until(async () => !(await el.getAttribute("class")).includes("veiled"), 5000, "the block open");
      await page.waitForTimeout(600);
      return page.evaluate((x) => {
        const a = document.activeElement;
        return { tag: a?.tagName ?? "", ok: a?.getAttribute("data-blk") === x.blk && a?.closest("[data-part]")?.dataset.part === x.part, x };
      }, at);
    };
    const kLi = await byKeyboard(page.locator(".summary li.veiled > .veil-press").first());
    const kP = await byKeyboard(page.locator('section.part[data-part="3"] p.veiled').first());
    check("17 keyboard: Enter on a shut list item's button, or on a shut paragraph, opens it in full, the focus on the block", kLi.tag === "LI" && kLi.ok && kP.tag === "P" && kP.ok, JSON.stringify({ kLi, kP }));
    // ״לפתוח הכול״ after part 2 opens all of that part, and only it; the focus goes to its first block.
    const in3 = await page.locator('section.part[data-part="3"] .veiled').count();
    await page.locator('section.part[data-part="2"] .veil-all').click();
    await page.waitForTimeout(300);
    const left2 = await page.locator('section.part[data-part="2"] .veiled, section.part[data-part="2"] .veiled-table').count();
    check("17 ״לפתוח הכול״: part 2 opens whole, part 3 stays veiled", left2 === 0 && (await page.locator('section.part[data-part="2"] .veil-all').count()) === 0 && (await page.locator('section.part[data-part="3"] .veiled').count()) === in3 && in3 > 0, JSON.stringify({ left2, in3 }));
    const allFocus = await page.evaluate(() => {
      const a = document.activeElement;
      const first = document.querySelector('[data-part="2"] [data-blk][tabindex]');
      return { part: a?.closest("[data-part]")?.dataset.part ?? null, blk: a?.getAttribute("data-blk") ?? null, first: a === first };
    });
    check("17 ״לפתוח הכול״: the button goes, and the focus moves to the part's first block", allFocus.part === "2" && allFocus.blk !== null && allFocus.first, JSON.stringify(allFocus));
    // 18. After a reload the mode is still ״חזרה מהזיכרון״, veiled from the first paint.
    await page.reload();
    await page.locator(".lecture-body [data-blk]").first().waitFor({ timeout: 15000 });
    const first2 = await counts(page);
    check("18 reload: still ״חזרה מהזיכרון״ (veiled from the first paint), kept with the lecture", first2.veiled > 20 && (await page.evaluate(() => localStorage.getItem("study-read-mode"))) === `recall:${L}`, JSON.stringify(first2));
    await chooseMode(page, "קריאה רגילה");
    check("18 back to ״קריאה רגילה״: nothing veiled", (await counts(page)).veiled === 0, "");
    // With a storage that throws (on the mode's key): the reader opens in ״קריאה רגילה״, and the sheet still switches.
    const throwing = await reader("שחר", {
      storage: { ...tipsOff(uid), "study-read-mode": `recall:${L}` },
      init: () => {
        const get = Storage.prototype.getItem;
        const set = Storage.prototype.setItem;
        Storage.prototype.getItem = function (k) {
          if (k === "study-read-mode") throw new Error("SecurityError");
          return get.call(this, k);
        };
        Storage.prototype.setItem = function (k, v) {
          if (k === "study-read-mode") throw new Error("QuotaExceededError");
          return set.call(this, k, v);
        };
      },
    });
    const t0 = await counts(throwing);
    await chooseMode(throwing, "חזרה מהזיכרון");
    const t1 = await counts(throwing);
    check("18 storage that throws: the reader opens in ״קריאה רגילה״, and the sheet still switches", t0.veiled === 0 && t0.clamp === 0 && t1.veiled > 20, JSON.stringify({ t0, t1 }));
  });

  scenario(19, "skim", async () => {
    const uid = member("תמר");
    const page = await reader("תמר", { storage: tipsOff(uid) });
    const before = await blocks(page);
    await chooseMode(page, "רק כותרות וטבלאות");
    const s = await page.evaluate(() => {
      const one = (el) => {
        const line = el.querySelector(".clamp-line") ?? el;
        const lh = parseFloat(getComputedStyle(line).lineHeight) || 24;
        return line.getBoundingClientRect().height <= lh * 1.5;
      };
      const ps = [...document.querySelectorAll(".summary p.clamp")];
      const lists = [...document.querySelectorAll(".summary :is(ul, ol).clamp")];
      return {
        ps: ps.length,
        psOne: ps.every(one),
        lists: lists.length,
        listsOne: lists.every((l) => [...l.children].filter((li) => getComputedStyle(li).display !== "none").length === 1 && one(l.children[0])),
        heads: [...document.querySelectorAll(".summary :is(h2, h3, h4)")].every((h) => !h.classList.contains("clamp") && !h.classList.contains("veiled")),
        tables: [...document.querySelectorAll(".summary table")].every((t) => !t.closest(".veiled-table") && [...t.querySelectorAll("td")].every((td) => getComputedStyle(td).color !== "rgba(0, 0, 0, 0)")),
        boxes: [...document.querySelectorAll(".summary aside")].every((a) => !a.classList.contains("clamp") && !a.classList.contains("veiled")),
        nBoxes: document.querySelectorAll(".summary aside").length,
        veiled: document.querySelectorAll(".summary .veiled").length,
      };
    });
    check("19 skim: headings, tables and boxes in full; each paragraph and each list one line tall", s.ps > 10 && s.psOne && s.lists > 3 && s.listsOne && s.heads && s.tables && s.boxes && s.nBoxes > 0 && s.veiled === 0, JSON.stringify(s));
    await shot(page, "skim", { top: true });
    const p = page.locator('section.part[data-part="1"] p.clamp').first();
    const blk = await p.getAttribute("data-blk");
    const h0 = await p.evaluate((e) => e.getBoundingClientRect().height);
    await p.click();
    const el = page.locator(`section.part[data-part="1"] [data-blk="${blk}"]`).first();
    await until(async () => !(await el.getAttribute("class")).includes("clamp"), 5000, "the paragraph open");
    const h1 = await el.evaluate((e) => e.getBoundingClientRect().height);
    const full = before.find((b) => b.part === "1" && b.blk === blk)?.text ?? "";
    check("19 skim: a press opens a paragraph in full", h1 > h0 && norm(await el.innerText()).startsWith(full.slice(0, 40)), JSON.stringify({ h0, h1 }));
    await chooseMode(page, "קריאה רגילה");
  });

  /* ── 20. N2 under the title ── */
  scenario(20, "nudge", async () => {
    const uid = member("רותם");
    read(uid, L, daysAgo(1));
    let page = await reader("רותם", { storage: {} });
    await page.locator('.pf-tip[data-tip="N2"]').waitFor({ timeout: 10000 }).catch(() => undefined);
    const tip = (await count(page, '.pf-tip[data-tip="N2"]')) ? await text(page, '.pf-tip[data-tip="N2"]') : "";
    const under = await page.evaluate(() => {
      const t = document.querySelector('.pf-tip[data-tip="N2"]');
      const h = document.querySelector("main.lecture h1");
      return Boolean(t && h && h.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING && t.getBoundingClientRect().top < (document.querySelector(".lecture-body [data-blk]")?.getBoundingClientRect().top ?? 1e9));
    });
    check("20 nudge: on a lecture read yesterday, in ״קריאה רגילה״, ״לחזור על ההרצאה מהזיכרון ‹״ under the title", tip.startsWith(W.nudge) && under, JSON.stringify({ tip, under }));
    await shot(page, "nudge", { top: true });
    await page.locator('.pf-tip[data-tip="N2"]').getByText(W.nudge).click();
    await page.locator(".a-toast").waitFor({ timeout: 10000 });
    const toast = await text(page, ".a-toast span");
    await page.waitForTimeout(300);
    check("20 nudge: pressing it turns recall on with its toast, and the line goes", toast === W.recallOn && (await counts(page)).veiled > 20 && (await count(page, '.pf-tip[data-tip="N2"]')) === 0, JSON.stringify({ toast }));
    // Recall is kept with its lecture: another one, not read yet, opens whole; back here, still veiled.
    const other = addLecture("נוגדי היסטמין (Antihistamines)");
    const drawn = async (lid) => {
      await page.goto(`${mock.base}/?v=lecture&l=${lid}`);
      await page.locator(".lecture-body [data-blk]").first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(500);
      return counts(page);
    };
    const elsewhere = await drawn(other);
    const backHere = await drawn(L);
    const keptAs = await page.evaluate(() => localStorage.getItem("study-read-mode"));
    check(
      "20 nudge: recall is this lecture's: another lecture opens whole, and this one is still veiled",
      elsewhere.veiled === 0 && elsewhere.tables === 0 && elsewhere.all === 0 && backHere.veiled > 20 && keptAs === `recall:${L}`,
      JSON.stringify({ elsewhere, backHere, keptAs }),
    );
    // Not on an unread lecture.
    const uid2 = member("עדי");
    page = await reader("עדי", { storage: {} });
    await page.waitForTimeout(1500);
    check("20 nudge: not on an unread lecture", (await count(page, '.pf-tip[data-tip="N2"]')) === 0, "");
    // Not on a day another tip showed.
    const uid3 = member("הילה");
    read(uid3, L, daysAgo(2));
    page = await reader("הילה", { storage: tipsMem(uid3, { day: today(), today: "N1", counts: { N1: 1 } }) });
    await page.waitForTimeout(1500);
    check("20 nudge: not on a day another tip showed", (await count(page, '.pf-tip[data-tip="N2"]')) === 0, "");
    // Not after ״הבנתי״.
    const uid4 = member("ענבר");
    read(uid4, L, daysAgo(1));
    page = await reader("ענבר", { storage: {} });
    await page.locator('.pf-tip[data-tip="N2"]').waitFor({ timeout: 10000 });
    await page.locator('.pf-tip[data-tip="N2"]').getByRole("button", { name: "הבנתי" }).click();
    await page.waitForTimeout(300);
    const gone = await count(page, '.pf-tip[data-tip="N2"]');
    await page.reload();
    await page.locator(".lecture-body [data-blk]").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    check("20 nudge: not after ״הבנתי״ (gone at once, and after a reload)", gone === 0 && (await count(page, '.pf-tip[data-tip="N2"]')) === 0, "");
    // Not while the writing note is under the title.
    const uid5 = member("ירדן");
    const WL = addLecture("לקסטיבים (Laxatives)", { status: "writing", queued_at: iso(Date.now() - HOUR), sectionsOf: (s) => (s.idx >= 7 ? { status: "pending", markdown: "" } : {}) });
    read(uid5, WL, daysAgo(1));
    page = await open("ירדן", `/?v=lecture&l=${WL}`, { storage: {} });
    await page.locator(".server-note").waitFor({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    check("20 nudge: not while the writing note is under the title", (await count(page, ".server-note")) === 1 && (await count(page, '.pf-tip[data-tip="N2"]')) === 0, `${await count(page, ".server-note")} notes`);
  });

  /* ── 21. The after-reading line ── */
  scenario(21, "after reading", async () => {
    const uid = member("אביב");
    const lid = addLecture("משככי כאבים (Analgesics)");
    const qs = addQuestions(lid, 12);
    read(uid, lid, Date.now() - 20 * 60_000);
    qs.slice(0, 10).forEach((q, i) => answer(uid, q, Math.max(dayStart(today()) + 1000 * i, Date.now() - 10 * 60_000 + 1000 * i)));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today() + 1, read_day: today(), question_ids: qs.slice(0, 8) }]);
    const page = await open("אביב", `/?l=${lid}`, { storage: tipsOff(uid) });
    await page.locator(".pf-after").waitFor({ timeout: 15000 });
    let line = "";
    await until(async () => {
      line = await text(page, ".pf-after");
      return line.includes(W.soon);
    }, 8000, "the line").catch(() => undefined);
    check("21 after reading: ״ענית היום על 10 שאלות מההרצאה. מחר ההרצאה תופיע שוב ב״החזרה של היום״.״", line.includes(`${W.done10} ${W.soon}`), line);
    await shot(page, "after-reading", { at: ".pf-after" });
  });

  /* ── 22. ״להציג״ ← ״הערות מההקלטה״ (rvr) ── */
  scenario(22, "recording notes", async () => {
    if (!flags.recordings) return;
    const uid = member("ספיר");
    (db.recordings ??= []).push({ id: "aaaaaaaa-0000-4000-8000-0000000000b1", lecture_id: L, source: "file", source_name: "zoom.vtt", link_url: null, duration_s: 6700, has_times: true, status: "ready", created_by: NOA });
    (db.recordingNotes ??= []).push({ id: "aaaaaaaa-0000-4000-8000-0000000000b2", lecture_id: L, part_idx: 1, status: "ready", error: null, lease_until: null, items: [{ anchor: 3, quote: "", at_s: 2470, text: "בהרצאה הוסבר שזה הבסיס לכל המשתנים בהמשך." }] });
    const page = await reader("ספיר", { storage: tipsOff(uid) });
    await page.locator("aside.rec-note").first().waitFor({ timeout: 15000 });
    await openSheet(page);
    const box = sheetOf(page).getByRole("checkbox", { name: "הערות מההקלטה" });
    const was = await box.isChecked();
    await shot(page, "sheet-rec");
    await box.click();
    await page.waitForTimeout(200);
    const notes = await count(page, "aside.rec-note");
    check("22 rvr: ״להציג״ ← ״הערות מההקלטה״ ticked; unticking hides the notes at once", was === true && (await box.isChecked()) === false && notes === 0, JSON.stringify({ was, notes }));
    await closeSheet(page);
    await page.goto(`${mock.base}/?v=me`);
    const me = page.getByRole("checkbox", { name: "להציג הערות מההקלטה" });
    await me.waitFor({ timeout: 15000 });
    check("22 rvr: ״שלי״'s box is unticked too", (await me.isChecked()) === false, "");
  });

  /* ── 24. Errors ── */
  scenario(24, "errors", async () => {
    const uid = member("קשת");
    const title = "נוגדי דיכאון (Antidepressants)";
    const lid = addLecture(title);
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(1));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs }]);
    let page = await open("קשת", "/?v=autos", { storage: tipsOff(uid) });
    const sw = page.getByRole("switch", { name: "חזרה על הרצאות" });
    await until(async () => (await sw.isEnabled()) && (await sw.isChecked()), 10000, "the switch read");
    R.failNext = "study_review_pref";
    await sw.click();
    await page.locator(".rv-auto-error").waitFor({ timeout: 10000 });
    await page.waitForTimeout(200);
    check("24 errors: the switch failing rolls back (still on) with failText's line", (await sw.isChecked()) === true && (await text(page, ".rv-auto-error")) === W.fail && R.prefs.get(uid)?.review !== false, await text(page, ".rv-auto-error"));
    page = await open("קשת", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(10), ...tipsOff(uid) } });
    await solve(page);
    await endLine(page);
    R.failNext = "study_review_pref";
    await page.locator(".rv-stop").click();
    await page.locator(".rv-end .a-error").waitFor({ timeout: 10000 });
    check(
      "24 errors: ״לא לחזור…״ failing leaves the row (the link stays, an error line, nothing stopped)",
      (await count(page, ".rv-stop")) === 1 && (await text(page, ".rv-end .a-error")) === W.fail && !(R.prefs.get(uid)?.skip ?? []).includes(lid),
      await text(page, ".rv-end .a-error"),
    );
  });

  /* ── 26. A question hidden on this device ── */
  scenario(26, "hidden question", async () => {
    const uid = member("שגיא");
    const lid = addLecture("נוגדי פטריות (Antifungals)");
    // Four key questions, the first hidden (״להסתיר ממני״ on this device): three are the step.
    const qs = addQuestions(lid, 4);
    read(uid, lid, daysAgo(1));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs }]);
    const page = await open("שגיא", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(10), ...tipsOff(uid), [`study-question-hidden:${uid}`]: JSON.stringify([qs[0], "x-not-an-id"]) } });
    const r = await solve(page);
    const line = await endLine(page);
    const mine = R.calls.filter((c) => c.fn === "study_my_review" && c.who === uid);
    const others = R.calls.filter((c) => c.fn === "study_my_review" && c.who !== uid && c.body && "p_hidden" in c.body);
    check(
      "26 hidden: every read sends the device's hidden question (ids only); no other member's read sends any",
      mine.length >= 2 && mine.every((c) => JSON.stringify(c.body.p_hidden) === JSON.stringify([qs[0]])) && others.length === 0,
      JSON.stringify({ mine: mine.map((c) => c.body), others: others.length }),
    );
    check("26 hidden: the session asks the other three, never the hidden one", r.stems.length === 3 && r.positions[0] === "שאלה 1 מתוך 3" && r.stems.every((x, i) => x === stemOf(qs[i + 1])), JSON.stringify(r));
    check("26 hidden: three right without it are the step (the next review in 3 days)", line === W.next3 && rowsOf(uid)[0].step === 2, JSON.stringify({ line, step: rowsOf(uid)[0].step }));
  });

  /* ── 27. A step begun: the next day asks what is not right yet, and one right answer ends it ── */
  scenario(27, "step begun", async () => {
    const uid = member("אלון");
    const lid = addLecture("מרחיבי סימפונות (Bronchodilators)");
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(1));
    // qs[0] answered right on the reading day: since the last review (the reading), before the step was due.
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs, seen: { [qs[0]]: true } }]);
    // The step's day: three right in the lecture's practice, one short of the four the step needs.
    for (const q of qs.slice(1, 4)) answer(uid, q, Date.now() - 60_000);
    let page = await open("אלון", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const day1 = await reviewLabels(page);
    const row1 = (R.sent.get(uid) ?? []).find((r) => r.lecture_id === lid);
    check(
      "27 begun: three right of the four the step needs: one left for tomorrow, sat today (no review line today)",
      day1.length === 0 && row1?.state === "later" && row1.key_left === 1 && row1.asked === 3 && row1.sat_today === true && row1.gone === false,
      JSON.stringify({ day1, row1 }),
    );
    // The next day, with one of the three hidden on this device (״להסתיר ממני״).
    R.nextDay();
    const hide = { [`study-question-hidden:${uid}`]: JSON.stringify([qs[1]]) };
    page = await open("אלון", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(20), ...tipsOff(uid), ...hide } });
    const r = await solve(page);
    check(
      "27 next day: one question, one not answered since the reading (not the hidden one, not those already right)",
      r.stems.length === 1 && r.positions[0] === "שאלה 1 מתוך 1" && r.stems[0] === stemOf(qs[4]),
      JSON.stringify({ r, want: stemOf(qs[4]) }),
    );
    const line = await endLine(page);
    check(
      "27 next day: one right answer ends the step (the hidden question's right answer still counts): the next review in 3 days",
      line === W.next3 && rowsOf(uid)[0].step === 2,
      JSON.stringify({ line, step: rowsOf(uid)[0].step }),
    );
  });

  /* ── 28. Sat today, then stopped: it still fills the day's review ── */
  scenario(28, "stopped after sitting", async () => {
    const uid = member("נטע");
    const A = { title: "חוסמי תעלות סידן (Calcium channel blockers)" };
    const B = { title: "דיגוקסין (Digoxin)" };
    for (const [x, d] of [[A, 3], [B, 2]]) {
      x.id = addLecture(x.title);
      x.qs = addQuestions(x.id, 8);
      read(uid, x.id, daysAgo(d));
    }
    R.seed(uid, [
      { lecture_id: A.id, step: 1, due_day: today() - 2, read_day: today() - 3, question_ids: A.qs },
      { lecture_id: B.id, step: 1, due_day: today() - 1, read_day: today() - 2, question_ids: B.qs },
    ]);
    const store = { ...minutes(10), ...tipsOff(uid) };
    let t = await open("נטע", "/?v=today", { storage: store });
    const first = await reviewLabels(t);
    check("28 10 minutes, two due: one review line, the oldest (A)", JSON.stringify(first) === JSON.stringify([label(A.title)]), JSON.stringify(first));
    // A sat (one wrong: what is left comes back tomorrow), then stopped on the end.
    const wrong = stemOf(A.qs[1]);
    const end = await open("נטע", `/?v=practice&s=u.${A.id}`, { storage: store });
    await solve(end, (x) => x === wrong);
    const line0 = await endLine(end);
    await end.locator(".rv-stop").click();
    await end.locator(".a-toast .toast-act").waitFor({ timeout: 10000 });
    // Today, while the end's toast (with ״ביטול״) is still up.
    t = await open("נטע", "/?v=today", { storage: store });
    const stopped = await reviewLabels(t);
    const rowA = () => (R.sent.get(uid) ?? []).find((r) => r.lecture_id === A.id);
    const a1 = rowA();
    check(
      "28 stopped after sitting: on Today no review row (A, sat today, is the day's one: B does not take its place)",
      line0 === W.left && stopped.length === 0 && R.prefs.get(uid)?.skip.includes(A.id) && a1?.gone === true && a1.sat_today === true,
      JSON.stringify({ line0, stopped, a1 }),
    );
    // ״ביטול״: A is not stopped; the end's line and link come back, and so does its usual row.
    const act = (await count(end, ".a-toast .toast-act")) ? await text(end, ".a-toast .toast-act") : "";
    if (act) await end.locator(".a-toast .toast-act").click();
    await until(async () => (await count(end, ".rv-stop")) === 1, 10000, "the link back").catch(() => undefined);
    const line1 = (await count(end, ".rv-end-line")) ? await text(end, ".rv-end-line") : "";
    t = await open("נטע", "/?v=today", { storage: store });
    const back = await reviewLabels(t);
    const a2 = rowA();
    check(
      "28 ״ביטול״: A not stopped, the end's line back, its row as before (sat today, not gone): still no review row today",
      act === W.undo && !R.prefs.get(uid).skip.includes(A.id) && line1 === line0 && back.length === 0 && a2?.gone === false && a2.sat_today === true,
      JSON.stringify({ act, line1, back, a2 }),
    );
    // The next day: A first (its step, begun yesterday, keeps its own due day, older than B's), then B; at 10 minutes A alone.
    R.nextDay();
    t = await open("נטע", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const next = await reviewLabels(t);
    t = await open("נטע", "/?v=today", { storage: store });
    const next10 = await reviewLabels(t);
    check(
      "28 the next day: A (begun, due since its own due day), then B at 20 minutes; A alone at 10",
      JSON.stringify(next) === JSON.stringify([label(A.title), label(B.title)]) && JSON.stringify(next10) === JSON.stringify([label(A.title)]),
      JSON.stringify({ next, next10 }),
    );
  });

  /** The member's study_my_review reads so far, and a wait for the next one (then the screen settles). */
  const readsOf = (uid) => R.calls.filter((c) => c.fn === "study_my_review" && c.who === uid).length;
  const readAfter = async (uid, n) => {
    await until(async () => readsOf(uid) > n, 15000, "a study_my_review read").catch(() => undefined);
    await new Promise((ok) => setTimeout(ok, 1200));
  };
  const sentRow = (uid, lid) => (R.sent.get(uid) ?? []).find((x) => x.lecture_id === lid);
  const brief = (row) => row && { state: row.state, step: row.step, due_day: row.due_day, key_left: row.key_left, asked: row.asked, sat_today: row.sat_today, gone: row.gone };

  /* ── 29. Sat today, then stopped: the after-reading line says nothing about coming back ── */
  scenario(29, "stopped, then the lecture's page", async () => {
    const uid = member("סתיו");
    const lid = addLecture("חוסמי קולטני אנגיוטנסין (ARBs)");
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(1));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs }]);
    const end = await open("סתיו", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(20), ...tipsOff(uid) } });
    const r = await solve(end);
    const line0 = await endLine(end);
    await end.locator(".rv-stop").click();
    await end.locator(".a-toast .toast-act").waitFor({ timeout: 10000 });
    const n = readsOf(uid);
    const page = await open("סתיו", `/?l=${lid}`, { storage: tipsOff(uid) });
    await page.locator(".pf-after").waitFor({ timeout: 15000 });
    await readAfter(uid, n);
    const line = await text(page, ".pf-after");
    const row = sentRow(uid, lid);
    check(
      "29 stopped after a review today: the lecture's page says ״ענית היום על 8 שאלות…״ and nothing about coming back (its row sent gone, sat today)",
      r.stems.length === 8 && line0 === W.next3 && R.prefs.get(uid)?.skip.includes(lid) === true && line.includes("ענית היום על 8 שאלות מההרצאה.") && !line.includes("ההרצאה תופיע שוב") && row?.gone === true && row.sat_today === true,
      JSON.stringify({ n: r.stems.length, line0, line, row: brief(row) }),
    );
    const p2 = await open("סתיו", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(20), ...tipsOff(uid) } });
    await until(async () => search(p2).get("s") !== `u.${lid}`, 10000, "the lecture's practice").catch(() => undefined);
    check("29 stopped: s=u.<lecture> lands on the lecture's practice", search(p2).get("v") === "practice" && search(p2).get("l") === lid && search(p2).get("s") !== `u.${lid}`, p2.url());
  });

  /* ── 30. Stopped on another device while the session runs: its end says nothing about coming back ── */
  scenario(30, "stopped elsewhere mid-session", async () => {
    const uid = member("עדי");
    const lid = addLecture("מעכבי ACE (ACE inhibitors)");
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(1));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs }]);
    const page = await open("עדי", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(10), ...tipsOff(uid) } });
    await page.locator(".pq-lead").first().waitFor({ timeout: 15000 });
    // Another device stops it now (as its study_review_pref would).
    R.prefs.set(uid, { review: true, skip: [lid] });
    const n = readsOf(uid);
    const r = await solve(page);
    await readAfter(uid, n);
    const got = { line: (await count(page, ".rv-end-line")) ? await text(page, ".rv-end-line") : null, stop: await count(page, ".rv-stop") };
    const row = sentRow(uid, lid);
    check(
      "30 stopped on another device mid-session: the end has no line about coming back and no stop link (its row sent gone, sat today)",
      r.stems.length === 4 && got.line === null && got.stop === 0 && row?.gone === true && row.sat_today === true,
      JSON.stringify({ n: r.stems.length, got, row: brief(row) }),
    );
  });

  /* ── 31. In the group's active plan, its step answered today: the after-reading line says nothing about coming back ── */
  scenario(31, "in the plan, sat today", async () => {
    const uid = member("רוני");
    const lid = addLecture("נוגדי טסיות (Antiplatelets)");
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(2));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today() - 1, read_day: today() - 2, question_ids: qs }]);
    for (const q of qs.slice(0, 6)) answer(uid, q, Date.now() - 60_000);
    const plan = { id: hex("9a9a0000", 31), group_id: db.group.id, title: "תוכנית בדויה לחזרה", state: "active", exam_date: pfMock.dateOfDay(today() + 10), lecture_ids: [lid], slips: [], version: 1, created_by: NOA };
    db.planMock.plans.push(plan);
    try {
      const n = readsOf(uid);
      const page = await open("רוני", `/?l=${lid}`, { storage: tipsOff(uid) });
      await page.locator(".pf-after").waitFor({ timeout: 15000 });
      await readAfter(uid, n);
      const line = await text(page, ".pf-after");
      const row = sentRow(uid, lid);
      check(
        "31 in the active plan, sat today: the lecture's page says ״ענית היום על 6 שאלות…״ and nothing about coming back (its row sent gone)",
        line.includes("ענית היום על 6 שאלות מההרצאה.") && !line.includes("ההרצאה תופיע שוב") && row?.gone === true && row.sat_today === true,
        JSON.stringify({ line, row: brief(row) }),
      );
    } finally {
      db.planMock.plans = db.planMock.plans.filter((p) => p !== plan);
    }
  });

  /* ── 32. What holds a step goes first: the wrong ones of the reading day wait behind the step's own ── */
  scenario(32, "what holds the step first", async () => {
    const uid = member("מעיין");
    const lid = addLecture("מעכבי משאבת פרוטונים (PPIs)");
    const qs = addQuestions(lid, 8);
    read(uid, lid, daysAgo(1));
    // The first two answered wrong on the reading day: since the last review, before the step was due.
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs, seen: { [qs[0]]: false, [qs[1]]: false } }]);
    // The step's day: the 3rd to 5th right and the 6th wrong in the lecture's practice, then left.
    for (const q of qs.slice(2, 5)) answer(uid, q, Date.now() - 60_000);
    answer(uid, qs[5], Date.now() - 50_000, false);
    let page = await open("מעיין", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    await todayLines(page);
    const row1 = sentRow(uid, lid);
    check(
      "32 begun with one wrong: one left for tomorrow, the step's wrong one first, then those wrong on the reading day",
      row1?.state === "later" && row1.key_left === 1 && row1.asked === 4 && row1.sat_today === true && JSON.stringify(row1.question_ids.slice(0, 3)) === JSON.stringify([qs[5], qs[0], qs[1]]),
      JSON.stringify({ row: brief(row1), first: row1?.question_ids.slice(0, 3), want: [qs[5], qs[0], qs[1]] }),
    );
    R.nextDay();
    page = await open("מעיין", `/?v=practice&s=u.${lid}`, { storage: { ...minutes(20), ...tipsOff(uid) } });
    const r = await solve(page);
    const line = await endLine(page);
    check(
      "32 the next day: one question, the step's wrong one, and one right answer ends the step (the next review in 3 days)",
      r.stems.length === 1 && r.stems[0] === stemOf(qs[5]) && line === W.next3 && rowsOf(uid)[0].step === 2,
      JSON.stringify({ r, line, step: rowsOf(uid)[0].step }),
    );
  });

  /* ── 25. Without the flag ── */
  const flagOff = async () => {
    const uid = member("פלג");
    const title = "בלי הדגל: הרצאה";
    const lid = addLecture(title);
    const qs = addQuestions(lid, 12);
    read(uid, lid, Date.now() - 20 * 60_000);
    qs.slice(0, 10).forEach((q, i) => answer(uid, q, Math.max(dayStart(today()) + 1000 * i, Date.now() - 10 * 60_000 + 1000 * i)));
    R.seed(uid, [{ lecture_id: lid, step: 1, due_day: today(), read_day: today() - 1, question_ids: qs.slice(0, 8) }]);
    let page = await reader("פלג", { storage: { ...tipsOff(uid), "study-read-mode": `recall:${L}` } });
    const btns = await headButtons(page);
    check("25 off: the header has ״א-״ and ״א+״ and no ״תצוגה״; nothing veiled with a stored mode", JSON.stringify(btns) === JSON.stringify(["תוכן", "א-", "א+", "שיתוף"]) && (await counts(page)).veiled === 0, JSON.stringify(btns));
    await shot(page, "header-off", { top: true });
    page = await open("פלג", "/?v=me", { storage: tipsOff(uid) });
    await page.waitForTimeout(1500);
    check("25 off: ״שלי״ has no ״אוטומציות״", (await count(page, ".rv-me-row")) === 0 && !(await page.locator("main").innerText()).includes("אוטומציות"), "");
    page = await open("פלג", "/?v=autos", { storage: tipsOff(uid) });
    await page.waitForTimeout(1500);
    const h1 = await text(page, "main h1").catch(() => "");
    check("25 off: ?v=autos lands on Today with no notice", h1.startsWith("היום") && (await count(page, ".a-toast, main .a-error")) === 0 && (await count(page, "main.rv-autos")) === 0, h1);
    page = await open("פלג", `/?v=practice&s=u.${lid}`, { storage: tipsOff(uid) });
    await page.waitForTimeout(1500);
    const main = norm(await page.locator("main").first().innerText());
    check("25 off: ?v=practice&s=u.<id> lands on the lecture's practice", main.includes(`תרגול · ${title}`) && !main.includes("חזרה על") && (await count(page, ".a-toast")) === 0, main.slice(0, 120));
    page = await open("פלג", "/?v=today", { storage: { ...minutes(20), ...tipsOff(uid) } });
    const lines = await todayLines(page);
    check("25 off: Today has no review row (one is due)", lines.every((l) => l.kind !== "review"), JSON.stringify(lines));
    page = await open("פלג", `/?l=${lid}`, { storage: tipsOff(uid) });
    await page.locator(".pf-after").waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    const line = await text(page, ".pf-after");
    check("25 off: the after-reading line is slice 1's", line.includes(W.done10) && !line.includes(W.soon), line);
    check("25 off: section D 2 is never called", R.calls.length === 0, JSON.stringify(R.calls.slice(0, 3)));
  };

  try {
    if (!flags.review) {
      try {
        await flagOff();
      } catch (e) {
        check("25 off: ran to the end", false, e.message.split("\n")[0]);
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
