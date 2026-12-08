// Practice sets, slice A (docs/study/sets.md; the design's §14 e2e steps 1-4
// and 12), against the mock (mocks/practice.cjs: practice 2.0's actions, with
// "plan"'s inputs): "סט חדש" from a lecture page in at most two interactions,
// never a price (amounts are only in ״שלי״), the preview's types and its
// coverage as a percentage, "עוד אפשרויות" closed; the lecture read first as
// the generating screen's phase ("קוראים את ההרצאה · כ-2 דקות"); "סט בהכנה"
// with its ring and count, "מפת הסט" with a square in each state at once
// (ready, found wrong by the check, unchecked, rewritten, checked, written,
// in line, not written, removed), a square's sheet per state, what waits
// for a decision ("לעבור עליהן": keep, the reword with the check's notes
// filled in) and a part not written ("לנסות שוב", off while this phone
// writes), a question removed from its sheet, "השאלות" and its filters, and
// "להתחיל לפתור (k)" keeping the checked questions and starting a round; a
// budget line reached mid-set ("הסט נעצר כי התקציב נגמר", never "לנסות
// שוב"); an example whose read fails ("הדוגמה לא נקראה"), the set written in
// the usual style; offline on both screens and back; at 1280 px the keyboard
// (←/→ the size, Enter on the body creates, typing in "מיקוד" never does),
// the sticky preview with its button and no bottom bar, the lecture sheet as
// a 560 px dialog, and the map beside the list with a square's tooltip.
// WP7-WP8 (§5.1, §5.11, §14 step 13): the entry points, one name "סט חדש"
// (Today's card "תרגול", the library's chip "+ סט" also on a lecture with no
// questions, the lecture page's row after reading, the hub's card); the
// fixes of the practice screens ("סבב חדש"'s sources in one person and
// "הכול (n)", "קודם לבחור כמה בטוחים" above "לבדוק" with the bet card clear
// of the bottom bar at 390 px, "שקף" for "ש׳", "שאלה משלי" without "רק לך",
// "הבדיקה ענתה אחרת מהמפתח" with "מה הבדיקה ענתה ולמה" under it (section
// D 3: closed until tapped, also while the draft is rewritten), no "טבלה ריקה" card on a lecture without a
// table); the create screen at 320×568 without a horizontal scroll, and the
// four tabs unchanged at 1280 px.
// Synthetic Hebrew content only; screenshots stay out of the repo.
//
//   <every s2 flag> VITE_STUDY_INSTALL=1 VITE_STUDY_NOTIFY=1 VITE_STUDY_MAKE=1 \
//   VITE_SUPABASE_URL=https://mock.supabase.test VITE_SUPABASE_ANON_KEY=mock-anon-key \
//     npx vite build --outDir <dist>
//   NODE_PATH=$(npm root -g) node e2e/study/sets.cjs <dist> <out dir> [pm]
const fs = require("fs");
const { chromium } = require("playwright");
const { createMock } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");
const plugin = require("./mocks/practice.cjs");
const todayPlugin = require("./mocks/today.cjs");

const [dist, out, flagSet = process.env.E2E_FLAGS || "pm"] = process.argv.slice(2);
if (!dist || !out || !["pm", "ps"].includes(flagSet)) {
  console.error("usage: node e2e/study/sets.cjs <dist> <out dir> [pm|ps]");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const norm = (s) => String(s).replace(/[‎‏⁦-⁩]/g, "").replace(/\s+/g, " ").trim();
const FOOT_GO = ".make-screen > .ph-foot .mk-go";
const START = ".ph-foot .mk-start-btn";

(async () => {
  const mock = await createMock({ dist, plugins: [plugin, todayPlugin], flags: flagSet });
  const { db, LECTURE_ID: L } = mock;
  const P = db.practice;
  P.notify = mock.notify;
  mock.seedLecture();
  // The deck stores a slide's tables as a list of tables (as extras.cjs wraps the fixture's): the lecture has three.
  for (const sl of db.lectures[0].slides) if (Array.isArray(sl.tables) && sl.tables.length && typeof sl.tables[0]?.[0] === "string") sl.tables = [sl.tables];
  // A second lecture, written, with no table in its slides and no questions yet.
  const L0 = "0e0e0e0e-0000-4000-8000-0000000000a0";
  db.lectures.push({ ...db.lectures[0], id: L0, title: "משתנים: הרצאה בלי טבלה", slides: db.lectures[0].slides.map((x) => ({ ...x, tables: [] })) });
  for (const sec of db.sections.filter((x) => x.lecture_id === L)) db.sections.push({ ...sec, lecture_id: L0 });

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
  /** Every text these elements ever showed on the page (a line can last a moment). */
  const record = async (page, sel) => {
    const install = (s) => {
      const seen = () => {
        for (const el of document.querySelectorAll(s)) {
          const t = (el.textContent || "").replace(/\s+/g, " ").trim();
          const all = sessionStorage.getItem("e2e-seen") || "";
          if (t && !all.includes(t)) sessionStorage.setItem("e2e-seen", `${all}${t}\n`);
        }
      };
      new MutationObserver(seen).observe(document, { childList: true, subtree: true, characterData: true });
    };
    await page.addInitScript(install, sel);
    await page.evaluate(install, sel);
  };
  const seenTexts = (page) => page.evaluate(() => sessionStorage.getItem("e2e-seen") || "");
  const creates = () => P.p2calls.filter((c) => c.action === "create");
  /** "מפת הסט": each square's state, in the set's order. */
  const tiles = (page) => page.locator(".qs-map .qs-tile").evaluateAll((els) => els.map((e) => e.getAttribute("data-s")));
  /** Opens the sheet of square n (from 1) and reads it: its title, the box, the question, the actions. */
  const sheetOf = async (page, n) => {
    await page.locator(".qs-map .qs-tile").nth(n - 1).click();
    const sh = page.locator(".qs-sheet");
    await sh.waitFor({ timeout: 5000 });
    await page.waitForTimeout(200);
    return sh.evaluate((el) => {
      const t = (x) => (x?.innerText ?? "").replace(/\s+/g, " ").trim();
      return {
        title: t(el.querySelector(".qs-sh-title")),
        box: t(el.querySelector(".qs-box .t")),
        boxText: t(el.querySelector(".qs-box")),
        tone: el.querySelector(".qs-box")?.getAttribute("data-t") ?? "",
        q: Boolean(el.querySelector(".qs-sh-q")),
        none: t(el.querySelector(".qs-sh-none")),
        acts: [...el.querySelectorAll(".qs-sh-foot button")].map((b) => `${t(b)}${b.disabled ? " (off)" : ""}`),
      };
    });
  };
  const closeSheet = async (page) => {
    await page.keyboard.press("Escape");
    await until(async () => (await page.locator(".qs-sheet").count()) === 0, 5000, "the sheet closed");
  };
  /** Amounts are only in ״שלי״: every screen and sheet here is read for one ($ or ₪ beside a number). */
  const priced = [];
  const noPrice = async (page, where) => {
    const t = norm(await page.evaluate(() => document.body.innerText));
    const m = /[$₪]\s?\d|\d\s?[$₪]/.exec(t);
    if (m) priced.push(`${where}: …${t.slice(Math.max(0, m.index - 40), m.index + 20)}…`);
  };
  /** A wide screen as it is (a tooltip stays), light and dark. */
  const wideShot = async (page, name) => {
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${out}/${name}-${scheme}.png` });
    }
    await page.emulateMedia({ colorScheme: "light" });
  };

  try {
    const { page: shoham, ctx: shohamCtx } = await mock.open(browser, "שוהם", { path: "/?v=library" });
    await record(shoham, ".mk-hero h2, .mk-warn, .mk-count, .mk-offline");

    /* ── WP7: the entry points, one name ("סט חדש") ── */
    // The library: "+ סט" on each written lecture's card, also with no questions.
    await shoham.locator(".lc-set").first().waitFor({ timeout: 15000 });
    const chips = await shoham.locator(".lc").evaluateAll((cards) =>
      cards.map((c) => ({ set: c.querySelector(".lc-set")?.getAttribute("href") ?? "", name: c.querySelector(".lc-set")?.getAttribute("aria-label") ?? "", text: (c.querySelector(".lc-set")?.textContent ?? "").trim(), count: c.querySelector(".lc-chips .a-chip.busy") ? 1 : 0 })),
    );
    check(
      "WP7 library: '+ סט' on both written lectures (named 'סט חדש'), the one with no questions too, to the create screen",
      chips.length === 2 && chips.every((c) => c.text === "+ סט" && c.name === "סט חדש" && /x=new/.test(c.set)) && chips.some((c) => c.set.includes(L0) && c.count === 0),
      JSON.stringify(chips),
    );
    await shot(shoham, "sets-00-library");
    // The hub: the "סט חדש" card first, then "תרגול מהבנק" with "סט חדש" on a lecture without questions.
    await shoham.goto(`${mock.base}/?v=practice`);
    await shoham.locator(".practice-make-card").waitFor({ timeout: 15000 });
    await shoham.locator(".practice-row").first().waitFor({ timeout: 15000 });
    const hub = await shoham.evaluate(() => {
      const main = document.querySelector("main.practice-home");
      const kids = [...main.children].map((e) => e.className);
      return {
        first: kids.findIndex((c) => /practice-make-card/.test(c)),
        bank: kids.findIndex((c) => /practice-bank-h/.test(c)),
        quiz: kids.findIndex((c) => /practice-quiz-end/.test(c)),
        n: kids.length,
        go: main.querySelector(".practice-make-go")?.getAttribute("href") ?? "",
        rowNew: [...main.querySelectorAll(".practice-create")].map((a) => a.textContent.trim()),
        old: /יצירה/.test(main.innerText),
      };
    });
    check(
      "WP7 hub: the 'סט חדש' card before 'תרגול מהבנק', 'סט חדש' on lectures without questions, the group quiz last",
      hub.first >= 0 && hub.bank > hub.first && hub.quiz === hub.n - 1 && /x=new/.test(hub.go) && !/l=/.test(hub.go) && hub.rowNew.length === 2 && hub.rowNew.every((t) => t === "סט חדש") && !hub.old,
      JSON.stringify(hub),
    );
    await shot(shoham, "sets-00-hub");
    // Today, with an empty queue: the free primary "תרגול מהבנק", and the card "תרגול" with "סט חדש".
    await shoham.goto(`${mock.base}/`);
    await shoham.locator(".t-practice").waitFor({ timeout: 15000 });
    const today = {
      free: norm(await shoham.locator(".t-start .t-free").innerText()),
      card: norm(await shoham.locator(".t-practice").innerText()),
      old: (await shoham.getByText("תרגול חופשי").count()) === 0,
    };
    check("WP7 Today: 'תרגול מהבנק' as the free primary, the card 'תרגול' with 'סט חדש' (no 'תרגול חופשי')", today.free === "תרגול מהבנק" && today.card.startsWith("תרגול") && today.card.endsWith("סט חדש") && today.old, JSON.stringify(today));
    await shot(shoham, "sets-00-today");
    // Today → סט חדש: the lecture prefilled (§4: two taps to a set, סט חדש → ליצור).
    await shoham.locator(".t-practice .t-make").click();
    await until(async () => search(shoham).includes("x=new") && search(shoham).includes("l="), 15000, "the create screen with a lecture");
    await until(async () => norm(await shoham.locator(FOOT_GO).innerText()) === "ליצור 10 שאלות" && (await shoham.locator(FOOT_GO).isEnabled()), 15000, "the create screen from Today, ready");
    check("WP7 Today → 'סט חדש': the create screen with a lecture prefilled, 'ליצור' one tap away", (await shoham.locator(FOOT_GO).isEnabled()) && (await text(shoham, ".mk-lecture b")).length > 0, search(shoham));
    // The lecture without a table and without questions: the row after reading, and no "טבלה ריקה" card.
    await shoham.goto(`${mock.base}/?l=${L0}`);
    await shoham.locator(".mk-after").waitFor({ timeout: 15000 });
    const row0 = await shoham.locator(".mk-after a").allInnerTexts();
    check("WP7 lecture page: one row after reading, 'סט חדש' and the lecture's practice (no bank yet)", row0.map(norm).join("|") === "סט חדש|תרגול על ההרצאה", JSON.stringify(row0));
    await shoham.goto(`${mock.base}/?v=practice&l=${L0}`);
    await shoham.locator(".practice-empty").waitFor({ timeout: 15000 });
    await shoham.locator(".extras-traps").waitFor({ timeout: 15000 });
    const empty0 = {
      blank: await shoham.locator(".extras-blank").count(),
      go: norm(await shoham.locator(".practice-empty .a-btn.primary").innerText()),
      traps: norm(await shoham.locator(".extras-traps .a-sec").innerText()),
    };
    check(
      "§5.11 a lecture without a table: no 'טבלה ריקה' card; 'סט חדש'; 'שאלה משלי' says where it goes, without 'רק לך'",
      empty0.blank === 0 && empty0.go === "סט חדש" && empty0.traps === "שאלה משלי נכנסת לבנק של הקבוצה בלי שם",
      JSON.stringify(empty0),
    );
    await shot(shoham, "sets-00-lecture-practice-empty");

    /* ── 1. The lecture page → סט חדש → ליצור: two interactions, the price on the button ── */
    await shoham.goto(`${mock.base}/?l=${L}`);
    const plansBefore = P.p2calls.filter((c) => c.action === "plan" && c.body.inputs === true).length;
    await shoham.locator(".mk-after-new").click({ timeout: 15000 });
    await until(async () => search(shoham).includes("x=new") && search(shoham).includes(L), 10000, "the create screen");
    await shoham.locator(".mk-preview").waitFor({ timeout: 15000 });
    await until(async () => norm(await shoham.locator(FOOT_GO).innerText()) === "ליצור 10 שאלות" && (await shoham.locator(FOOT_GO).isEnabled()), 15000, "the button, ready");
    const one = {
      title: await text(shoham, ".ph-head h1"),
      button: norm(await shoham.locator(FOOT_GO).innerText()),
      enabled: await shoham.locator(FOOT_GO).isEnabled(),
      lecture: await text(shoham, ".mk-lecture b"),
      more: await shoham.locator("details.mk-more").evaluate((d) => d.open),
      read: await shoham.locator(".mk-preview", { hasText: "כולל קריאת ההרצאה (פעם אחת לכל הקבוצה)" }).count(),
      check: await shoham.locator(".mk-preview", { hasText: "כל שאלה נבדקת לפני שהיא נכנסת לבנק" }).count(),
      size: await shoham.locator(".mk-size [aria-checked=true]").innerText(),
      planCalls: P.p2calls.filter((c) => c.action === "plan" && c.body.inputs === true).length - plansBefore,
    };
    // Never read: the read is in the preview's words (once for the group), never a price on the button.
    check(
      "1 סט חדש: one screen, the lecture prefilled, 10 by default, 'עוד אפשרויות' closed, 'ליצור 10 שאלות' with no price, the read in the preview",
      one.title === "סט חדש" && one.button === "ליצור 10 שאלות" && one.enabled && one.lecture.length > 0 && !one.more && one.read === 1 && one.check === 1 && one.size === "10" && one.planCalls === 1,
      JSON.stringify(one),
    );
    await noPrice(shoham, "סט חדש");
    await shot(shoham, "sets-01-create-never-read", { primary: FOOT_GO });
    // A size or a type costs no call (D13).
    await shoham.locator(".mk-size").getByRole("radio", { name: "5 שאלות" }).click();
    await until(async () => norm(await shoham.locator(FOOT_GO).innerText()) === "ליצור 5 שאלות", 5000, "the button at 5");
    await shoham.locator(".mk-size").getByRole("radio", { name: "10 שאלות" }).click();
    check("1 a size changes the button's count on the phone, with no call", P.p2calls.filter((c) => c.action === "plan").length === one.planCalls + plansBefore, `${P.p2calls.filter((c) => c.action === "plan").length}`);

    /* ── 3. The read as the generating screen's phase, then 2. "סט בהכנה": "מפת הסט", the needs, "השאלות", a square's sheet ── */
    // The set (10: one question in parts 0, 1 and 4-7, two in parts 2 and 3): part 4's batch fails once (not
    // written, "לנסות שוב"); part 6's question is wrong twice (rejected: not written); the check never reaches
    // part 1's ("לא נבדקה"); parts 5 and 6 wait (held: "נכתבת עכשיו") and part 7 waits its turn ("בתור").
    P.p2pace = 400;
    P.fail = (b) => Boolean(b.request_id) && b.part_idx === 4;
    P.solverFails = (d, k) => d.part_idx === 6 && k === 0;
    P.solverStillFails = (d) => d.part_idx === 6;
    P.unchecked = (d, k) => d.part_idx === 1 && k === 0;
    const held = new Set([5, 6]);
    P.hold = (b) => Boolean(b.request_id) && held.has(b.part_idx);
    await shoham.locator(FOOT_GO).click(); // interaction 2
    await until(async () => (await seenTexts(shoham)).includes("קוראים את ההרצאה · כ-2 דקות, פעם אחת לכל הקבוצה"), 10000, "the read phase");
    check("3 the lecture is read first, as a phase: 'קוראים את ההרצאה · כ-2 דקות' (nothing created before the read)", P.pointReads?.length === 1, JSON.stringify(P.pointReads));
    await until(async () => /x=bank&r=/.test(search(shoham)), 20000, "the generating screen");
    const made = creates()[0];
    check(
      "1 ליצור: one request, the custom level at 10, two interactions after the lecture page",
      creates().length === 1 && made.body.options.level === "custom" && made.body.options.count === 10 && !made.body.options.style,
      JSON.stringify(made?.body?.options),
    );
    const rq = P.qrequests[P.qrequests.length - 1];
    const layout10 = P.batches.filter((b) => b.request_id === rq.id).map((b) => `${b.part_idx}:${b.wanted}`).join(" ");
    check("2 the set's parts as this script stages them (one question in parts 0, 1 and 4-7, two in 2 and 3)", layout10 === "0:1 1:1 2:2 3:2 4:1 5:1 6:1 7:1", layout10);
    await shoham.locator(".mk-ring").waitFor({ timeout: 10000 });
    const head = await text(shoham, ".ph-head h1");
    const keepOpen = await shoham.locator(".mk-keep", { hasText: "הסט נכתב כל עוד האפליקציה פתוחה במכשיר הזה" }).count();
    const seen = new Set();
    await until(async () => {
      const t = await tiles(shoham);
      for (const x of t) seen.add(x);
      return t.length === 10 && t.filter((x) => x === "writing").length === 2 && t[9] === "queued" && t[6] === "notwritten" && t[1] === "unchecked" && !t.includes("checking");
    }, 60000, "parts 0-4 over (4 not written), 5 and 6 being written, 7 in line").catch(async (e) => {
      throw new Error(`${e.message}: ${JSON.stringify(await tiles(shoham))}`);
    });
    const mid = await tiles(shoham);
    check(
      "2 סט בהכנה: the ring and count, the 'keep open' callout, 'מפת הסט' with a square per question, their states as they change (בבדיקה · מוכנה · לא נבדקה · נכתבת עכשיו · בתור · לא נכתבה)",
      head.startsWith("סט בהכנה · ") && keepOpen === 1 && mid.length === 10 && ["checking", "ready", "unchecked", "writing", "queued", "notwritten"].every((x) => seen.has(x)) && (await shoham.locator(".qs-map .qs-part").count()) === 8,
      JSON.stringify({ head, keepOpen, mid, seen: [...seen] }),
    );
    await noPrice(shoham, "סט בהכנה");
    // A square's sheet in the states of the moment: being written, in line, ready, unchecked, a part not written.
    const p4 = db.sections.find((x) => x.lecture_id === L && x.idx === 4).title;
    const sWriting = await sheetOf(shoham, 8);
    await closeSheet(shoham);
    const sQueued = await sheetOf(shoham, 10);
    await closeSheet(shoham);
    const sReady = await sheetOf(shoham, 3);
    await noPrice(shoham, "a ready question's sheet");
    await closeSheet(shoham);
    const sUnchecked = await sheetOf(shoham, 2);
    await closeSheet(shoham);
    const sPart = await sheetOf(shoham, 7);
    await shot(shoham, "sets-02a-sheet-not-written");
    await closeSheet(shoham);
    check(
      "2 a square opens its sheet, 'שאלה n מתוך 10', the state in plain words: 'נכתבת עכשיו' and 'בתור' (the question not written yet, nothing to do), 'נבדקה ✓' (the question, reword and remove)",
      sWriting.title === "שאלה 8 מתוך 10" && sWriting.box === "נכתבת עכשיו" && sWriting.tone === "busy" && sWriting.none === "השאלה עוד לא נכתבה" && sWriting.acts.length === 0 &&
        sQueued.title === "שאלה 10 מתוך 10" && sQueued.box === "בתור" && sQueued.none === "השאלה עוד לא נכתבה" && sQueued.acts.length === 0 &&
        sReady.box === "נבדקה ✓" && sReady.tone === "ok" && sReady.q && sReady.acts.join("|") === "↻ לנסח מחדש|✕ להוריד מהסט",
      JSON.stringify({ sWriting, sQueued, sReady }),
    );
    check(
      "2 'לא נבדקה': why to read it, that it joins with the rest without a decision, keep (first), reword or remove; a part not written: 'לא נכתבה', its part, 'לנסות שוב' off while this phone still writes",
      sUnchecked.box === "לא נבדקה" && sUnchecked.tone === "warn" && sUnchecked.boxText.includes("בלי החלטה, היא נכנסת לסט עם השאר ב״להתחיל לפתור״.") && sUnchecked.acts.join("|") === "✓ להשאיר בסט|↻ לנסח מחדש|✕ להוריד מהסט" &&
        sPart.box === "לא נכתבה" && sPart.tone === "bad" && sPart.boxText.includes(`הכתיבה של החלק ״${p4}״ נעצרה באמצע. אפשר לנסות שוב, והשאלות של החלק כולו ייכתבו.`) && sPart.acts.join("|") === "לנסות שוב (off)",
      JSON.stringify({ sUnchecked, sPart }),
    );
    // What waits: one decision, and part 4 (its "לנסות שוב" off while this phone writes).
    const needs1 = await shoham.locator(".qs-needs .qs-need").evaluateAll((els) =>
      els.map((e) => ({ k: e.getAttribute("data-k"), t: e.innerText.replace(/\s+/g, " ").trim(), off: e.querySelector("button")?.disabled ?? null })),
    );
    check(
      "2 the needs: 'שאלה אחת מחכה להחלטה · אחת לא נבדקה.' with 'לעבור עליה', and 'שאלה אחת לא נכתבה · החלק ״…״' with 'לנסות שוב' (off for now)",
      needs1.length === 2 && needs1[0].k === "decide" && needs1[0].t === "שאלה אחת מחכה להחלטה אחת לא נבדקה. לעבור עליה" && needs1[1].k === "part" && needs1[1].t === `שאלה אחת לא נכתבה החלק ״${p4}״. הכתיבה נעצרה באמצע. לנסות שוב` && needs1[1].off === true,
      JSON.stringify(needs1),
    );
    // Remove from a ready question's sheet (part 2's second): the sheet says so, the square too.
    const removedBefore = P.drafts.filter((d) => d.request_id === rq.id && d.status === "removed").length;
    await sheetOf(shoham, 4);
    await shoham.locator(".qs-sheet .qs-remove").click();
    await until(async () => (await text(shoham, ".qs-sheet .qs-box .t")) === "הוסרה מהסט", 10000, "the sheet after the removal");
    const rmBox = norm(await shoham.locator(".qs-sheet .qs-box").innerText());
    await closeSheet(shoham);
    await until(async () => (await tiles(shoham))[3] === "removed", 10000, "the square removed");
    check(
      "2 '✕ להוריד מהסט' on a ready question: removed (study_draft_remove), the sheet says 'הוסרה מהסט · היא לא תופיע בפתרון.', the square too",
      P.drafts.filter((d) => d.request_id === rq.id && d.status === "removed").length === removedBefore + 1 && rmBox === "הוסרה מהסט היא לא תופיע בפתרון.",
      rmBox,
    );
    // Every state at once (staged on the mock): part 3's first found wrong by the check (its notes), part 3's second
    // being checked, part 0's being rewritten on another phone.
    const draftOf = (part, k) => P.drafts.filter((d) => d.request_id === rq.id && d.part_idx === part && !d.replaces && !(d.series && d.step > 1)).sort((a, b) => (a.created_at < b.created_at ? -1 : 1))[k];
    const wrongOne = draftOf(3, 0);
    const checkingOne = draftOf(3, 1);
    const otherPhone = draftOf(0, 0);
    const wrongKey = P.draftKeys.get(wrongOne.id);
    const wrongChoice = (wrongKey.answer + 1) % wrongOne.options.length;
    P.checkNotes.set(wrongOne.id, { choice: wrongChoice, ambiguous: false, unseen: true, why: "השאלה מפנה ל**טבלת** התרופות, שלא מופיעה בה. [ש' 4]" });
    Object.assign(wrongOne, { check_state: "failed", rewrites: 1, updated_at: new Date().toISOString() });
    Object.assign(checkingOne, { check_state: "checking", updated_at: new Date().toISOString() });
    Object.assign(otherPhone, { lease_until: new Date(Date.now() + 600_000).toISOString(), updated_at: new Date().toISOString() });
    for (const d of [wrongOne, checkingOne, otherPhone]) mock.notify("study_question_drafts", "UPDATE", d);
    const ALL = ["rewriting", "unchecked", "ready", "removed", "failed", "checking", "notwritten", "writing", "writing", "queued"];
    await until(async () => JSON.stringify(await tiles(shoham)) === JSON.stringify(ALL), 15000, "every state at once").catch(async (e) => {
      throw new Error(`${e.message}: ${JSON.stringify(await tiles(shoham))}`);
    });
    const every = {
      count: await text(shoham, ".mk-count"),
      of: await text(shoham, ".mk-of"),
      chips: (await shoham.locator(".qs-chips .qs-chip").allInnerTexts()).map(norm),
      rows: await shoham.locator(".qs-rows .qs-row").count(),
      pills: (await shoham.locator(".qs-rows .qs-row .qs-st").allInnerTexts()).map(norm),
      quick: (await shoham.locator(".qs-rows .qs-quick button").allInnerTexts()).map(norm),
      hint: norm(await shoham.locator(".qs-map-wrap .qs-sec .a-small").innerText()),
    };
    check(
      "2 every state at once: the count ('שאלה אחת מוכנה · עוד 5 בדרך', 'מתוך 9 שאלות בסט · אחת לא נכתבה'), the chips with their counts, a row per question with its state, one action beside a row that waits",
      every.count === "שאלה אחת מוכנה · עוד 5 בדרך" && every.of === "מתוך 9 שאלות בסט · אחת לא נכתבה" &&
        every.chips.join("|") === "הכול 10|מוכנות 1|מחכות להחלטה 2|בדרך 5|לא נכתבו 1" && every.rows === 10 &&
        every.pills.join("|") === "נכתבת מחדש|לא נבדקה|נבדקה ✓|הוסרה|הבדיקה ענתה אחרת|בבדיקה|לא נכתבה|נכתבת עכשיו|נכתבת עכשיו|בתור" &&
        every.quick.join("|") === "✓ להשאיר בסט|↻ לנסח מחדש",
      JSON.stringify(every),
    );
    await shot(shoham, "sets-02-map-every-state", { primary: START });
    await shoham.locator(".qs-list-wrap").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await shot(shoham, "sets-02-list-every-state", { primary: START });
    await shoham.evaluate(() => scrollTo(0, 0));
    // Back to the ordinary: the check over, the other phone's rewrite released.
    Object.assign(checkingOne, { check_state: "ok", updated_at: new Date().toISOString() });
    Object.assign(otherPhone, { lease_until: null, updated_at: new Date().toISOString() });
    for (const d of [checkingOne, otherPhone]) mock.notify("study_question_drafts", "UPDATE", d);
    await until(async () => JSON.stringify(await tiles(shoham)) === JSON.stringify(["ready", "unchecked", "ready", "removed", "failed", "ready", "notwritten", "writing", "writing", "queued"]), 15000, "the check over");

    // The check answered otherwise: its four lines, read when the sheet shows (section D 3), and what to do.
    const reads0 = P.detailReads ?? 0;
    const sWrong = await sheetOf(shoham, 5);
    await shoham.locator(".qs-sheet .pb-check-lines li").first().waitFor({ timeout: 10000 });
    const wrongLines = (await shoham.locator(".qs-sheet .pb-check-lines li").allInnerTexts()).map(norm);
    const letterAt = (i) => "אבגדהו"[i];
    const adviceLine = norm(await shoham.locator(".qs-sheet .qs-advice").innerText());
    const wrongActs = (await shoham.locator(".qs-sheet .qs-sh-foot button").allInnerTexts()).map(norm);
    check(
      "2 'הבדיקה ענתה אחרת מהמפתח': what the check chose, the key, what is missing and why (its bold kept, 'שקף N'), the advice, and '↻ לנסח מחדש לפי מה שנמצא' or remove",
      sWrong.box === "הבדיקה ענתה אחרת מהמפתח" && sWrong.tone === "warn" && (P.detailReads ?? 0) === reads0 + 1 &&
        wrongLines.length === 4 &&
        wrongLines[0] === `הבדיקה בחרה: ${letterAt(wrongChoice)}. ${norm(wrongOne.options[wrongChoice])}` &&
        wrongLines[1] === `התשובה במפתח: ${letterAt(wrongKey.answer)}. ${norm(wrongOne.options[wrongKey.answer])}` &&
        wrongLines[2] === "חסר בשאלה: היא מפנה למשהו שלא מופיע בה, כמו מטופל, טבלה, איור או שקף." &&
        wrongLines[3] === "למה: השאלה מפנה לטבלת התרופות, שלא מופיעה בה. שקף 4" &&
        (await shoham.locator(".qs-sheet .pb-check-lines strong", { hasText: "טבלת" }).count()) === 1 &&
        adviceLine === "מה כדאי: לנסח אותה מחדש כך שתעמוד בפני עצמה, או להוריד אותה מהסט." &&
        wrongActs.join("|") === "↻ לנסח מחדש לפי מה שנמצא|✕ להוריד מהסט",
      JSON.stringify({ sWrong, wrongLines, adviceLine, wrongActs }),
    );
    await noPrice(shoham, "the check's sheet");
    await shot(shoham, "sets-02b-failed-check-sheet");
    await closeSheet(shoham);

    // "השאלות": the filter of what waits, then the queue ("לעבור עליהן"): keep the unchecked one, reword the other with the check's notes.
    await shoham.locator(".qs-chips .qs-chip[data-f=decide]").click();
    const decideRows = (await shoham.locator(".qs-rows .qs-row").allInnerTexts()).map(norm);
    const pressed = await shoham.locator(".qs-chips .qs-chip[data-f=decide]").getAttribute("aria-pressed");
    await shoham.locator(".qs-chips .qs-chip[data-f=decide]").click();
    const allBack = await shoham.locator(".qs-rows .qs-row").count();
    check(
      "2 'מחכות להחלטה' filters the list to its 2 rows (each with its action); tapped again, all 10",
      pressed === "true" && decideRows.length === 2 && /לא נבדקה/.test(decideRows[0]) && /✓ להשאיר בסט$/.test(decideRows[0]) && /הבדיקה ענתה אחרת/.test(decideRows[1]) && /↻ לנסח מחדש$/.test(decideRows[1]) && allBack === 10,
      JSON.stringify({ pressed, decideRows, allBack }),
    );
    await shoham.locator(".qs-need[data-k=decide] button").click();
    await shoham.locator(".qs-sheet").waitFor({ timeout: 5000 });
    const q1 = { title: await text(shoham, ".qs-sheet .qs-sh-title"), box: await text(shoham, ".qs-sheet .qs-box .t") };
    await shot(shoham, "sets-02c-queue");
    const keptBefore = P.drafts.filter((d) => d.request_id === rq.id && d.status === "kept").length;
    await shoham.locator(".qs-sheet .qs-sh-foot").getByRole("button", { name: "✓ להשאיר בסט" }).click();
    await until(async () => (await text(shoham, ".qs-sheet .qs-sh-title")) === "מחכה להחלטה · 2 מתוך 2", 10000, "the queue's next");
    const q2 = { box: await text(shoham, ".qs-sheet .qs-box .t"), kept: P.drafts.filter((d) => d.request_id === rq.id && d.status === "kept").length - keptBefore };
    check(
      "2 'לעבור עליהן': 'מחכה להחלטה · 1 מתוך 2' on the unchecked one; '✓ להשאיר בסט' keeps it (study_draft_keep) and moves on to 'מחכה להחלטה · 2 מתוך 2', the one the check answered otherwise",
      q1.title === "מחכה להחלטה · 1 מתוך 2" && q1.box === "לא נבדקה" && q2.box === "הבדיקה ענתה אחרת מהמפתח" && q2.kept === 1,
      JSON.stringify({ q1, q2 }),
    );
    await shoham.locator(".qs-sheet .pb-check-lines li").first().waitFor({ timeout: 10000 });
    await shoham.locator(".qs-sheet .qs-sh-foot").getByRole("button", { name: "↻ לנסח מחדש לפי מה שנמצא" }).click();
    await shoham.locator(".reword-sheet textarea").waitFor({ timeout: 5000 });
    const note = await shoham.locator(".reword-sheet textarea").inputValue();
    const prefilled = await shoham.locator(".reword-sheet .reword-prefilled").count();
    const WANT = "שהשאלה תעמוד בפני עצמה, בלי להפנות לשקף, לטבלה או לאיור. השאלה מפנה לטבלת התרופות, שלא מופיעה בה.";
    await noPrice(shoham, "the reword sheet");
    await shot(shoham, "sets-02d-reword-prefilled");
    await shoham.locator(".reword-sheet").getByRole("button", { name: "לנסח מחדש", exact: true }).click();
    await until(async () => (await shoham.locator(".qs-sheet, .reword-sheet").count()) === 0, 10000, "the queue over");
    const asked = (P.rewords ?? []).at(-1);
    check(
      "2 the reword from the check's sheet: the note filled from what the check found ('מילאנו לפי מה שהבדיקה מצאה'), sent with it; the queue ends and closes",
      note === WANT && prefilled === 1 && asked?.draft === wrongOne.id && asked?.note === WANT,
      JSON.stringify({ note, prefilled, asked }),
    );
    await until(async () => (await tiles(shoham))[4] === "ready", 20000, "the reworded question checked again");

    // The rest is written: part 6's question is rejected (not written, nothing to do), part 7 comes.
    held.clear();
    await until(async () => {
      const t = await tiles(shoham);
      return t.length === 10 && t.every((x) => ["ready", "removed", "notwritten"].includes(x)) && t.filter((x) => x === "notwritten").length === 2;
    }, 60000, "every batch over").catch(async (e) => {
      throw new Error(`${e.message}: ${JSON.stringify(await tiles(shoham))}`);
    });
    // Part 4 again, from the needs (on now: this phone is not writing).
    await until(async () => shoham.locator(".qs-need[data-k=part] button").isEnabled(), 10000, "'לנסות שוב' on");
    await shoham.locator(".qs-need[data-k=part] button").click();
    await until(async () => (await tiles(shoham))[6] === "ready", 30000, "part 4 written again");
    const sRejected = await sheetOf(shoham, 9);
    await closeSheet(shoham);
    check(
      "2 'לנסות שוב' writes part 4 again; the rejected question stays 'לא נכתבה' with its reason and no action, and nothing waits any more",
      sRejected.box === "לא נכתבה" && sRejected.boxText.includes("הבדיקה פסלה את השאלה שנכתבה כאן, והחלק נגמר בלי שאלה אחרת במקומה.") && sRejected.acts.length === 0 && (await shoham.locator(".qs-needs").count()) === 0,
      JSON.stringify(sRejected),
    );
    // The list's filters at the end: ready and not written.
    const chipsEnd = (await shoham.locator(".qs-chips .qs-chip").allInnerTexts()).map(norm);
    await shoham.locator(".qs-chips .qs-chip[data-f=notwritten]").click();
    const nwRows = (await shoham.locator(".qs-rows .qs-row").allInnerTexts()).map(norm);
    await shoham.locator(".qs-chips .qs-chip[data-f=ready]").click();
    const readyRows = await shoham.locator(".qs-rows .qs-row").count();
    const slideWords = (await shoham.locator(".qs-rows .qs-stag").allInnerTexts()).map(norm);
    await shoham.locator(".qs-chips .qs-chip[data-f=all]").click();
    check(
      "2 'השאלות' at the end: 'הכול 10 · מוכנות 8 · לא נכתבו 1'; 'לא נכתבו' shows the rejected one with its reason, 'מוכנות' the 8 with 'שקף N' (never 'ש׳')",
      chipsEnd.join("|") === "הכול 10|מוכנות 8|לא נכתבו 1" && nwRows.length === 1 && nwRows[0].includes("הבדיקה פסלה את השאלה שנכתבה כאן.") && readyRows === 8 && slideWords.length > 0 && slideWords.every((x) => /^שקף \d+$/.test(x)),
      JSON.stringify({ chipsEnd, nwRows, readyRows, slideWords }),
    );
    const count = await text(shoham, ".mk-count");
    const readyN = (await tiles(shoham)).filter((x) => x === "ready").length;
    const startLabel = norm(await shoham.locator(START).innerText());
    check("2 the count and the button agree: '8 שאלות מוכנות', 'להתחיל לפתור (8)'", count === "8 שאלות מוכנות" && startLabel === `להתחיל לפתור (${readyN})` && readyN === 8, JSON.stringify({ count, startLabel, readyN }));
    await noPrice(shoham, "the set made");
    await shot(shoham, "sets-03-made", { primary: START });
    const keepsBefore = mock.calls.filter((c) => c.includes("study_draft_keep_all")).length;
    await shoham.locator(START).click();
    await until(async () => /s=l\./.test(search(shoham)), 15000, "the round");
    await shoham.locator(".pq-lead").first().waitFor({ timeout: 15000 });
    const pendingLeft = P.drafts.filter((d) => d.request_id === rq.id && d.status === "pending" && (d.check_state === "ok" || d.check_state === "unchecked")).length;
    check(
      "2 'להתחיל לפתור' keeps the checked questions with one tap and starts a round",
      mock.calls.filter((c) => c.includes("study_draft_keep_all")).length === keepsBefore + 1 && pendingLeft === 0 && /n=10/.test(search(shoham)),
      JSON.stringify({ calls: mock.calls.filter((c) => c.includes("keep_all")), pendingLeft, s: search(shoham) }),
    );
    P.unchecked = () => false;
    P.hold = () => false;
    P.fail = () => false;
    P.solverFails = () => false;
    P.solverStillFails = () => false;

    /* ── §5.11: the question at 390 px ── */
    const based = norm(await shoham.locator(".pq-based").first().innerText());
    await shoham.locator(".pq-options button.a-opt").first().click();
    await shoham.locator(".pq-foot-note").waitFor({ timeout: 5000 });
    await new Promise((ok) => setTimeout(ok, 900)); // reveal()'s smooth scroll
    const q390 = await shoham.evaluate(() => {
      const bet = document.querySelector(".pq-bet").getBoundingClientRect();
      const foot = document.querySelector(".practice-session > .ph-foot");
      const btn = foot.querySelector(".a-btn.primary");
      return {
        betBottom: Math.round(bet.bottom),
        footTop: Math.round(foot.getBoundingClientRect().top),
        note: foot.querySelector(".pq-foot-note")?.textContent.trim(),
        describedBy: btn.getAttribute("aria-describedby"),
        disabled: btn.disabled,
        margin: getComputedStyle(document.querySelector(".pq-bet")).scrollMarginBottom,
      };
    });
    check(
      "§5.11 a pick at 390 px: 'קודם לסמן כמה בטוחים' above the waiting 'לבדוק', the bet card scrolled clear of the bottom bar; 'לפי שקף'",
      q390.note === "קודם לסמן כמה בטוחים" && q390.describedBy === "pq-check-why" && q390.disabled && q390.betBottom <= q390.footTop && parseFloat(q390.margin) > 16 && based.startsWith("לפי שקף "),
      JSON.stringify({ ...q390, based }),
    );
    await shot(shoham, "sets-11-question-390", { primary: ".practice-session > .ph-foot .a-btn.primary" });
    await shoham.locator(".pq-bets").getByRole("radio", { name: "נראה לי", exact: true }).click();
    await until(async () => (await shoham.locator(".pq-foot-note").count()) === 0, 5000, "the note gone with the bet");
    check("§5.11 with the bet the note goes and 'לבדוק' is on", await shoham.locator(".practice-session > .ph-foot .a-btn.primary").isEnabled(), "");

    /* ── §5.11: סבב חדש, the lecture's practice, the review ── */
    await shoham.goto(`${mock.base}/?v=practice&l=${L}&x=round`);
    await shoham.locator(".pr-sources button").first().waitFor({ timeout: 15000 });
    const bankN = P.questions.filter((x) => x.lecture_id === L && !x.retired_at).length;
    const round = {
      sources: (await shoham.locator(".pr-sources button").allInnerTexts()).map(norm),
      sizes: (await shoham.locator(".pr-size [role=radio]").allInnerTexts()).map(norm),
    };
    check(
      "§5.11 סבב חדש: the sources in one person ('שלא עניתי · שטעיתי · שסימנתי לבדיקה'), and 'הכול (n)'",
      round.sources.join("|") === `✓ שלא עניתי · ${bankN}|✓ שטעיתי · 0|שסימנתי לבדיקה · 0|הכול · ${bankN}` &&
        (bankN === 5 || bankN === 10 ? round.sizes.join("|") === "5|10" : round.sizes.join("|") === `5|10|הכול (${bankN})`),
      JSON.stringify({ ...round, bankN }),
    );
    await shot(shoham, "sets-12-round", { primary: ".ph-foot .a-btn.primary" });
    await shoham.goto(`${mock.base}/?v=practice&l=${L}`);
    await shoham.locator(".practice-ready").waitFor({ timeout: 15000 });
    await shoham.locator(".extras-traps").waitFor({ timeout: 15000 });
    const lp = {
      more: norm(await shoham.locator(".practice-more").innerText()),
      traps: norm(await shoham.locator(".extras-traps .a-sec").innerText()),
      slides: (await shoham.locator(".extras-blank .blank-row .m").allInnerTexts()).map(norm),
    };
    check(
      "§5.11 the lecture's practice: 'סט חדש'; 'שאלה משלי' without 'רק לך'; the tables' rows say 'שקף N'",
      lp.more === "סט חדש" && lp.traps === "שאלה משלי נכנסת לבנק של הקבוצה בלי שם" && lp.slides.length > 0 && lp.slides.every((t) => /^שקף \d+ · \d+ שורות$/.test(t)),
      JSON.stringify(lp),
    );
    await shot(shoham, "sets-13-lecture-practice");
    // A question the check answered otherwise, waiting in the request's drafts one by one.
    const kept = P.drafts.find((d) => d.request_id === rq.id && d.status === "kept" && (d.form ?? "one") === "one") ?? P.drafts.find((d) => d.request_id === rq.id && d.status === "kept");
    const FAILED = "dddddddd-0000-4000-8000-0000000000f1";
    P.drafts.push({ ...kept, id: FAILED, status: "pending", check_state: "failed", rewrites: 2 });
    const failedKey = P.draftKeys.get(kept.id);
    P.draftKeys.set(FAILED, failedKey);
    const chose = (failedKey.answer + 1) % kept.options.length;
    P.checkNotes.set(FAILED, { choice: chose, ambiguous: false, unseen: true, why: "השאלה מפנה ל**טבלת** התרופות, שלא מופיעה בה. [ש' 4]" });
    await shoham.goto(`${mock.base}/?v=practice&l=${L}&x=review&r=${rq.id}`);
    await shoham.locator(".pb-draft").first().waitFor({ timeout: 15000 });
    const review = norm(await shoham.locator("main").innerText());
    const tags = (await shoham.locator(".pb-draft .src-tag").allInnerTexts()).map(norm);
    check(
      "§5.11 the review: 'הבדיקה ענתה אחרת מהמפתח' (no model's name), 'שקף N' (never 'ש׳')",
      review.includes("הבדיקה ענתה אחרת מהמפתח") && !/Claude/.test(review) && tags.length > 0 && tags.every((t) => /^שקף [\d, -]+$/.test(t)),
      JSON.stringify({ tags, has: review.includes("הבדיקה ענתה אחרת") }),
    );
    await shot(shoham, "sets-14-review");
    // "מה הבדיקה ענתה ולמה" (section D 3): closed until tapped, then the check's choice, the key, what is missing and why.
    const fold = shoham.locator(`.pb-draft[data-draft="${FAILED}"] details.pb-check`);
    const readsR = P.detailReads ?? 0; // the set's own sheets read it before (the failed square, the queue)
    const closed = (await fold.count()) === 1 && !(await fold.evaluate((el) => el.open)) && (P.detailReads ?? 0) === readsR;
    await fold.locator("summary").click();
    await fold.locator(".pb-check-lines li").first().waitFor({ timeout: 10000 });
    const why = (await fold.locator(".pb-check-lines li").allInnerTexts()).map(norm);
    const letter = (i) => "אבגדהו"[i];
    check(
      "the review: under a failed draft, 'מה הבדיקה ענתה ולמה' is closed until tapped, then says what the check chose, the key, that the question refers to what it does not show, and the check's sentence (its bold kept, its tag 'שקף N')",
      closed &&
        P.detailReads === readsR + 1 &&
        why.length === 4 &&
        why[0] === `הבדיקה בחרה: ${letter(chose)}. ${norm(kept.options[chose])}` &&
        why[1] === `התשובה במפתח: ${letter(failedKey.answer)}. ${norm(kept.options[failedKey.answer])}` &&
        why[2] === "חסר בשאלה: היא מפנה למשהו שלא מופיע בה, כמו מטופל, טבלה, איור או שקף." &&
        why[3] === "למה: השאלה מפנה לטבלת התרופות, שלא מופיעה בה. שקף 4" &&
        (await fold.locator(".pb-check-lines strong", { hasText: "טבלת" }).count()) === 1,
      JSON.stringify({ closed, reads: P.detailReads - readsR, why }),
    );
    await fold.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await shot(shoham, "sets-14b-check-why");
    // The same draft while its batch rewrites it ("נכתבת מחדש אוטומטית."): no buttons, and the fold is still there.
    const REWRITE = "ba0000ff-0000-4000-8000-0000000000f1";
    const failedRow = P.drafts.find((d) => d.id === FAILED);
    const was = failedRow.batch_id;
    P.batches.push({
      id: REWRITE, lecture_id: L, round: rq.round ?? 1, part_idx: failedRow.part_idx, heading: "", slide_from: 1, slide_to: 1, wanted: 1, status: "writing", made: 0, rejected: 0,
      model: null, cost_usd: 0, error: null, attempts: 1, created_by: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), request_id: rq.id, seq: 99, points: [], styles: [failedRow.style],
    });
    failedRow.batch_id = REWRITE;
    await shoham.goto(`${mock.base}/?v=practice&l=${L}&x=review&r=${rq.id}`);
    const card = shoham.locator(`.pb-draft[data-draft="${FAILED}"]`);
    await card.waitFor({ timeout: 15000 });
    const fold2 = card.locator("details.pb-check");
    const rw = {
      text: norm(await card.innerText()).includes("נכתבת מחדש אוטומטית."),
      actions: await card.locator(".pb-actions").count(),
      folds: await fold2.count(),
      closed: (await fold2.count()) === 1 && !(await fold2.evaluate((el) => el.open)),
    };
    await fold2.locator("summary").click();
    await fold2.locator(".pb-check-lines li").first().waitFor({ timeout: 10000 });
    const why2 = (await fold2.locator(".pb-check-lines li").allInnerTexts()).map(norm);
    check(
      "the review: a failed draft that is being rewritten keeps 'מה הבדיקה ענתה ולמה' (closed until tapped, the same four lines), without the buttons",
      rw.text && rw.actions === 0 && rw.folds === 1 && rw.closed && P.detailReads === readsR + 2 && JSON.stringify(why2) === JSON.stringify(why),
      JSON.stringify({ ...rw, why2 }),
    );
    await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await shot(shoham, "sets-14c-check-why-rewriting");
    failedRow.batch_id = was;
    P.batches.splice(P.batches.findIndex((b) => b.id === REWRITE), 1);
    P.drafts.splice(P.drafts.findIndex((d) => d.id === FAILED), 1);
    P.draftKeys.delete(FAILED);
    P.checkNotes.delete(FAILED);

    /* ── 2. A budget line reached in the middle: the budget's words, not "לנסות שוב" ── */
    await shoham.goto(`${mock.base}/?v=practice&l=${L}&x=new`);
    await until(async () => /^ליצור \d+ שאלות$/.test(norm(await shoham.locator(FOOT_GO).innerText())) && (await shoham.locator(FOOT_GO).isEnabled()), 15000, "the create screen again");
    const second = norm(await shoham.locator(FOOT_GO).innerText());
    check("1 the points now read: no read in the preview, and still no price on the button", second === "ליצור 10 שאלות" && (await shoham.locator(".mk-preview", { hasText: "כולל קריאת" }).count()) === 0, second);
    const cover = norm(await shoham.locator(".mk-cover p").first().innerText());
    const typesLine = norm(await shoham.locator(".mk-legend").innerText());
    check("1 the preview: the types with their counts, the coverage as a percentage (never 'נקודות')", /^אחרי הסט: \d{1,3}% מההרצאה מכוסה בבנק$/.test(cover) && /\S: \d+/.test(typesLine) && !/נקודות/.test(await shoham.locator(".mk-preview").innerText()), JSON.stringify({ cover, typesLine }));
    await shot(shoham, "sets-04-create-read", { primary: FOOT_GO });
    P.budget = true;
    await shoham.locator(".mk-size").getByRole("radio", { name: "5 שאלות" }).click();
    await shoham.locator(FOOT_GO).click();
    await until(async () => /x=bank&r=/.test(search(shoham)), 15000, "the second set");
    await shoham.locator(".mk-budget").waitFor({ timeout: 20000 });
    const budget = norm(await shoham.locator(".mk-budget").innerText());
    const retry = await shoham.getByRole("button", { name: "לנסות שוב" }).count();
    check("2 a 402 mid-set: 'הסט נעצר כי התקציב נגמר' and the line's words, never 'לנסות שוב'", budget.startsWith("הסט נעצר כי התקציב נגמר") && budget.includes("מתחדש ב-1 בחודש") && retry === 0, JSON.stringify({ budget, retry }));
    await shot(shoham, "sets-05-budget-stop");
    P.budget = false;

    /* ── 3. An example whose read fails: the usual style, said so ── */
    P.styleFail = "daily_limit";
    await shoham.goto(`${mock.base}/?v=practice&l=${L}&x=new`);
    await until(async () => /^ליצור \d+ שאלות$/.test(norm(await shoham.locator(FOOT_GO).innerText())) && (await shoham.locator(FOOT_GO).isEnabled()), 15000, "the create screen");
    await shoham.locator("details.mk-more > summary").click();
    await shoham.getByRole("button", { name: "להדביק טקסט" }).click();
    await shoham.locator("#mk-example").fill("מטופלת בת 30 עם חום. מה הטיפול? א. ... ב. ...");
    await until(async () => (await shoham.locator(".mk-preview", { hasText: "כולל קריאת הדוגמה" }).count()) === 1, 5000, "the example in the preview");
    const withEx = norm(await shoham.locator(FOOT_GO).innerText());
    const createsBefore = creates().length;
    await shoham.locator(FOOT_GO).click();
    await until(async () => /x=bank&r=/.test(search(shoham)), 20000, "the set without the example's style");
    const exCreate = creates()[createsBefore];
    check(
      "3 a failed example read: 'הדוגמה לא נקראה, אז השאלות נכתבות בסגנון הרגיל.', and the set is written anyway, in the usual style",
      (await seenTexts(shoham)).includes("הדוגמה לא נקראה, אז השאלות נכתבות בסגנון הרגיל.") && (await seenTexts(shoham)).includes("קוראים את הדוגמה…") && exCreate && !exCreate.body.options.style && withEx === "ליצור 5 שאלות",
      JSON.stringify({ withEx, style: exCreate?.body?.options?.style ?? null, seen: await seenTexts(shoham) }),
    );
    P.styleFail = null;

    /* ── 4. Offline: the create screen waits; the generating screen keeps its tiles, then goes on ── */
    await shoham.goto(`${mock.base}/?v=practice&l=${L}&x=new`);
    await until(async () => /^ליצור \d+ שאלות$/.test(norm(await shoham.locator(FOOT_GO).innerText())) && (await shoham.locator(FOOT_GO).isEnabled()), 15000, "the create screen");
    await shohamCtx.setOffline(true);
    await shoham.locator(".mk-offline", { hasText: "אין חיבור כרגע. המסך יתעדכן כשהחיבור יחזור." }).waitFor({ timeout: 5000 });
    const offDisabled = await shoham.locator(FOOT_GO).isDisabled();
    await shot(shoham, "sets-06-create-offline", { primary: FOOT_GO });
    await shohamCtx.setOffline(false);
    await until(async () => shoham.locator(FOOT_GO).isEnabled(), 5000, "the button back");
    check("4 offline on the create screen: the line, and the button off until the connection is back", offDisabled === true, String(offDisabled));
    P.p2pace = 1500;
    await shoham.locator(".mk-size").getByRole("radio", { name: "5 שאלות" }).click();
    await shoham.locator(FOOT_GO).click();
    await until(async () => /x=bank&r=/.test(search(shoham)), 15000, "the offline set");
    await shoham.locator(".mk-ring").waitFor({ timeout: 10000 });
    await until(async () => (await tiles(shoham)).includes("ready"), 20000, "a first ready question");
    await shohamCtx.setOffline(true);
    await shoham.locator(".mk-offline", { hasText: "אין חיבור. מה שכבר נטען נשאר כאן." }).waitFor({ timeout: 5000 });
    const offTiles = await tiles(shoham);
    await shot(shoham, "sets-07-generating-offline");
    await new Promise((ok) => setTimeout(ok, 1500));
    await shohamCtx.setOffline(false);
    P.p2pace = 250;
    await until(async () => {
      const t = await tiles(shoham);
      return t.length === 5 && t.every((s) => s === "ready");
    }, 90000, "the set finished after the connection came back").catch(async (e) => {
      const rq = P.qrequests[P.qrequests.length - 1];
      throw new Error(`${e.message}: tiles ${JSON.stringify(await tiles(shoham))}, batches ${JSON.stringify(P.batches.filter((b) => b.request_id === rq.id).map((b) => [b.status, b.made, b.wanted, b.error, b.attempts]))}`);
    });
    check("4 offline on the generating screen: the line, the map's squares kept, and the set goes on when back", offTiles.length === 5 && offTiles.includes("ready"), JSON.stringify(offTiles));

    /* ── 12. 1280 px: the keyboard, the sticky preview with its button, the 560 px sheet ── */
    const { page: wide } = await mock.open(browser, "נועה", { path: `/?v=practice&l=${L}&x=new`, viewport: { width: 1280, height: 860 } });
    await until(async () => /^ליצור \d+ שאלות$/.test(norm(await wide.locator(".mk-go-card").innerText())), 15000, "the wide create screen");
    await noPrice(wide, "סט חדש at 1280");
    const layout = await wide.evaluate(() => ({
      foot: getComputedStyle(document.querySelector(".make-screen > .ph-foot")).display,
      sticky: getComputedStyle(document.querySelector(".mk-end")).position,
      card: !!document.querySelector(".mk-go-card")?.offsetParent,
      cols: getComputedStyle(document.querySelector(".mk-grid")).gridTemplateColumns.split(" ").length,
    }));
    check("12 L: two columns, the preview sticky with the button in it, no bottom bar", layout.foot === "none" && layout.sticky === "sticky" && layout.card && layout.cols === 2, JSON.stringify(layout));
    await wide.screenshot({ path: `${out}/sets-08-create-1280.png` });
    await shot(wide, "sets-08-create-wide", { primary: FOOT_GO }); // the check measures at 390 and 360, where the bar is back
    await wide.locator("body").click({ position: { x: 640, y: 830 } });
    await wide.evaluate(() => document.activeElement?.blur?.());
    await wide.keyboard.press("ArrowLeft");
    const big = await wide.locator(".mk-size [aria-checked=true]").innerText();
    await wide.keyboard.press("ArrowRight");
    await wide.keyboard.press("ArrowRight");
    const small = await wide.locator(".mk-size [aria-checked=true]").innerText();
    await wide.keyboard.press("ArrowLeft");
    await wide.locator("details.mk-more > summary").click();
    const before12 = creates().length;
    const focus = wide.getByRole("textbox", { name: "מיקוד" });
    await focus.fill("תופעות לוואי ומינונים");
    await focus.press("Enter");
    await focus.press("ArrowLeft");
    await new Promise((ok) => setTimeout(ok, 600));
    const typed = { creates: creates().length - before12, size: await wide.locator(".mk-size [aria-checked=true]").innerText(), x: search(wide) };
    check("12 ←/→ change the size on the body (← is bigger, right to left)", big === "20" && small === "5", JSON.stringify({ big, small }));
    check("12 typing in 'מיקוד' never creates, and its arrows move the caret", typed.creates === 0 && typed.size === "10" && /x=new/.test(typed.x), JSON.stringify(typed));
    // The lecture sheet: a 560 px dialog from 768 px.
    await wide.getByRole("button", { name: "להחליף ‹" }).click();
    await wide.locator(".mk-sheet").waitFor({ timeout: 5000 });
    await wide.screenshot({ path: `${out}/sets-09-sheet-1280.png` });
    const sheetW = (await wide.locator(".mk-sheet").boundingBox()).width;
    const opts = await wide.locator(".mk-lecture-opt").count();
    await shot(wide, "sets-09-lecture-sheet");
    await wide.keyboard.press("Escape");
    await until(async () => (await wide.locator(".mk-sheet").count()) === 0, 5000, "the sheet closed");
    check("12 the lecture sheet: a dialog about 560 px wide, the group's lectures as radios", sheetW >= 500 && sheetW <= 600 && opts >= 1, JSON.stringify({ sheetW, opts }));
    await wide.evaluate(() => document.activeElement?.blur?.());
    await wide.keyboard.press("Enter");
    await until(async () => /x=bank&r=/.test(search(wide)), 15000, "Enter on the body creates");
    const last = creates()[creates().length - 1];
    check("12 Enter on the body creates, with the focus written in", creates().length === before12 + 1 && last.body.options.focus === "תופעות לוואי ומינונים", JSON.stringify(last?.body?.options));
    await wide.locator(".mk-ring").waitFor({ timeout: 10000 });
    // L: "מפת הסט" beside "השאלות"; with a mouse a square's tooltip says its number, type, slide, the start of its stem and its state.
    await until(async () => (await tiles(wide))[0] === "ready", 30000, "the first question ready at 1280");
    const grid = await wide.evaluate(() => {
      const g = document.querySelector(".make-progress .qs-mapgrid");
      const [map, list] = [g.querySelector(".qs-map-wrap").getBoundingClientRect(), g.querySelector(".qs-listcol").getBoundingClientRect()];
      return { cols: getComputedStyle(g).gridTemplateColumns.split(" ").length, side: Math.abs(map.top - list.top) < 4 && map.left > list.right - 1, hint: document.querySelector(".qs-map-wrap .qs-sec .a-small")?.textContent.trim() };
    });
    const first = wide.locator(".qs-map .qs-tile").first();
    await first.hover();
    await wide.locator(".qs-tip.show").waitFor({ timeout: 5000 });
    await wide.waitForTimeout(200);
    const tip = await wide.evaluate(() => {
      const t = document.querySelector(".qs-tip.show");
      const r = t.getBoundingClientRect();
      const sq = document.querySelector(".qs-map .qs-tile").getBoundingClientRect();
      return {
        head: t.querySelector("b").textContent.trim(),
        stem: t.querySelector(".k")?.textContent.trim() ?? "",
        line: t.querySelector(":scope > span:last-child").textContent.trim(),
        by: document.querySelector(".qs-map .qs-tile").getAttribute("aria-describedby") === t.id,
        above: r.bottom <= sq.top + 1,
        inside: r.left >= 0 && r.right <= innerWidth,
      };
    });
    check(
      "12 L: 'מפת הסט' beside 'השאלות' (two columns), the hint for a mouse, and a square's tooltip on hover: 'שאלה 1 · type · שקף N', the start of its stem, its state; above the square, inside the screen, named by aria-describedby",
      grid.cols === 2 && grid.side && grid.hint === "מעבר עם העכבר מראה פרטים, לחיצה פותחת" &&
        /^שאלה 1 · \S.* · שקף \d+$/.test(tip.head) && tip.stem.length > 10 && tip.line === "מוכנה: הבדיקה פתרה אותה והגיעה לתשובה שבמפתח." && tip.by && tip.above && tip.inside,
      JSON.stringify({ grid, tip }),
    );
    await noPrice(wide, "סט בהכנה at 1280");
    await wideShot(wide, "sets-10-tooltip-1280");
    await wide.mouse.move(5, 5);
    await until(async () => (await wide.locator(".qs-tip.show").count()) === 0, 5000, "the tooltip gone");
    await new Promise((ok) => setTimeout(ok, 1500));
    await wide.screenshot({ path: `${out}/sets-10-generating-1280.png` });
    await shot(wide, "sets-10-generating-wide");

    /* ── 13. The four tabs unchanged at 1280 px (OD1); the create screen at 320×568 ── */
    await wide.goto(`${mock.base}/?v=practice`);
    await wide.locator(".practice-make-card").waitFor({ timeout: 15000 });
    const tabs = (await wide.locator(".ph-tabs .ph-tab").allInnerTexts()).map(norm);
    const current = norm(await wide.locator(".ph-tabs .ph-tab[aria-current=page]").innerText().catch(() => ""));
    check("13 1280: the tab bar is היום · ספרייה · יחד · שלי, practice under היום (no tab of its own)", tabs.join("|") === "היום|ספרייה|יחד|שלי" && current === "היום", JSON.stringify({ tabs, current }));
    await wide.screenshot({ path: `${out}/sets-15-hub-1280.png` });
    await shot(wide, "sets-15-hub-wide");
    const { page: tiny } = await mock.open(browser, "נועה", { path: `/?v=practice&l=${L}&x=new`, viewport: { width: 320, height: 568 } });
    await until(async () => /^ליצור \d+ שאלות$/.test(norm(await tiny.locator(FOOT_GO).innerText())), 15000, "the create screen at 320");
    const wide320 = async () => tiny.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: innerWidth }));
    const at320 = { create: await wide320() };
    await tiny.locator("details.mk-more > summary").click();
    at320.more = await wide320();
    await tiny.screenshot({ path: `${out}/sets-16-create-320.png`, fullPage: true });
    for (const [k, path] of [["hub", "/?v=practice"], ["today", "/"], ["round", `/?v=practice&l=${L}&x=round`]]) {
      await tiny.goto(`${mock.base}${path}`);
      await tiny.locator(k === "hub" ? ".practice-make-card" : k === "today" ? ".t-practice" : ".pr-sources").first().waitFor({ timeout: 15000 });
      at320[k] = await wide320();
    }
    check("13 320×568: no horizontal scroll on the create screen (with 'עוד אפשרויות' open), the hub, Today and סבב חדש", Object.values(at320).every((v) => v.scroll <= v.inner), JSON.stringify(at320));

    check("no price anywhere: a set's screens and sheets never show an amount (only ״שלי״ does)", priced.length === 0, JSON.stringify(priced));

    const problems = mock.problems;
    const failed = Object.entries(steps).filter(([, v]) => typeof v === "string" && v.startsWith("FAIL"));
    console.log(JSON.stringify({ flags: flagSet, errors: problems, steps, a11y }, null, 1));
    if (problems.length || a11y.length || failed.length) process.exitCode = 1;
  } catch (e) {
    console.error("FAILED:", e.message);
    console.error(JSON.stringify({ problems: mock.problems, steps, a11y, calls: mock.calls.slice(-14), p2: P.p2calls.slice(-6).map((c) => c.action) }, null, 1));
    process.exitCode = 1;
  } finally {
    await browser.close();
    await mock.close();
  }
})();
