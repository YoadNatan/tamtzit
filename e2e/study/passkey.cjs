// Passkeys, "כניסה עם Face ID" (docs/study/passkey.md; SQL section I 2;
// VITE_STUDY_PASSKEYS), on a mocked Supabase, in Chromium with the DevTools
// WebAuthn virtual authenticator (ctap2, "internal": the device's own, with a
// resident key and user verification) standing in for Face ID. The mock's
// plugin (mocks/passkey.cjs) runs the real server handler and its checks.
//
//   1. A visitor joins as דנה: the light question right after joining (in the
//      code's place, though codes are on), "לשמור", saved; nothing of the
//      code; a lecture marked as read.
//   2. Device B, a fresh browser that got the passkey by "sync" (the
//      credential copied: WebAuthn.getCredentials / addCredential): the join
//      screen starts with "כבר בקבוצה? כניסה עם Face ID", one tap, in as דנה
//      on a fresh page with the toast, the read mark there; "שלי" says it is
//      saved, and signing out says how to come back.
//   3. The home-screen app (display-mode standalone): the same button,
//      primary; in as דנה.
//   4. A device with none saved: the line on where it was saved and who
//      helps; "name taken" there points to the passkey.
//   5. A copy that fell behind (its counter at an old value): refused.
//   6. נועה, a member without one: the question on "היום" (not the code's),
//      "אחר כך" for 14 days; "שלי" saves it, then removes it everywhere;
//      signing out offers to save one first, even after "אחר כך".
//   7. דנה removes hers: a device that still holds it gets the line.
//   8. The iPhone's install steps start by saving it.
//   9. Help names it in the code's place; a device without passkeys keeps the
//      code's way; with the switch off nothing of passkeys shows.
//  10. What the server logged: the step, the status and the code only.
//
//   NODE_PATH=$(npm root -g) node e2e/study/passkey.cjs <dist> <out dir>
//
// The build needs VITE_STUDY_PASSKEYS (E2E_FLAGS "pk", the default). The
// screenshots are <out>/passkey-*-<scheme>.png, 390 px wide (a11y.cjs at each).
const fs = require("fs");
const { chromium, devices } = require("playwright");
const { createMock, flagSetOf, LECTURE_ID } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");

const [dist, out] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: node e2e/study/passkey.cjs <dist> <out dir>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf(process.env.E2E_FLAGS || "pk");

const IPHONE = devices["iPhone 15 Pro"];
const IOS26 = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const PHONE = { device: IPHONE, userAgent: IOS26, viewport: { width: 390, height: 844 } };
const DAY = 86_400_000;

const T = {
  ask: "לשמור כניסה עם Face ID?",
  save: "לשמור",
  later: "אחר כך",
  saved: "הכניסה עם Face ID נשמרה.",
  onward: "ממשיכים",
  signIn: "כבר בקבוצה? כניסה עם Face ID",
  codeWay: "כבר בקבוצה? כניסה עם הקוד האישי",
  miss: "לא נמצאה כניסה שמורה? פותחים את תמצית במכשיר שבו היא נשמרה, או מבקשים עזרה ממי שפתחו את הקבוצה.",
  notVerified: "הכניסה לא אומתה. אפשר לנסות שוב.",
  welcome: "חזרה לקבוצה בתור דנה.",
  on: "הכניסה עם Face ID שמורה",
  off: "לשמור כניסה עם Face ID",
  remove: "הסרה",
  removeAsk: "להסיר את הכניסה עם Face ID? היא תפסיק לעבוד בכל המכשירים. אפשר לשמור אותה שוב אחר כך.",
  removed: "הכניסה עם Face ID הוסרה.",
  signOut: "יציאה מהמכשיר הזה",
  signOutWith: "לצאת מהמכשיר הזה? חוזרים עם ״כבר בקבוצה? כניסה עם Face ID״.",
  signOutSave: "לצאת מהמכשיר הזה? בלי כניסה שמורה אי אפשר לחזור לשם הזה ולהתקדמות. כדאי לשמור כניסה עם Face ID קודם.",
  saveFirst: "לשמור כניסה",
  installTitle: "1. שומרים כניסה עם Face ID",
  installDone: "הכניסה עם Face ID שמורה ✓",
  installAdd: "באייקון בוחרים ״כבר בקבוצה? כניסה עם Face ID״.",
  codePrompt: "חדש: קוד אישי.",
  codeSheet: "הקוד האישי שלך",
  helpRow: "כניסה עם Face ID",
  nameTaken: "השם הזה כבר בשימוש בקבוצה. זה השם שלך? נכנסים עם Face ID. אחרת אפשר להוסיף אות או שם משפחה.",
};
/** A log line: the step, the status and the error's code (server/study/passkey.ts), nothing else. */
const LOG_LINE = /^study passkey: (register-options|register|signin-options|signin|-) \d{3} [a-z -]+( \([a-z0-9_ -]+\))?$/;

(async () => {
  const mock = await createMock({ dist, flags: flags.set });
  mock.db.passkeys.on = true;
  mock.db.codes.on = true; // the personal code is offered too: passkeys come first
  mock.seedLecture();
  const browser = await chromium.launch();
  const steps = {};
  const a11y = [];
  let n = 0;
  const check = (name, ok, detail) => {
    n += 1;
    steps[`${String(n).padStart(2, "0")} ${name}`] = ok === true ? "ok" : `FAIL ${detail ?? ""}`;
  };
  const shot = async (page, name, o) => a11y.push(...(await snap(page, out, `passkey-${name}`, o)));
  const id = (name) => mock.people[name].user.id;
  const guideMem = (o) => JSON.stringify({ v: 1, views: 0, did: [], list: [], tips: true, ...o });
  /** A member whose guide memory is long past (no first steps, no tour offer). */
  const old = (name) => ({ [`study-guide:${id(name)}`]: guideMem({ born: Date.now() - 30 * DAY, mode: "join", views: 9, known: ["today"] }) });
  const userOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("study-auth") || "null")?.user?.id ?? null);
  const mem = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
  const homeReady = (page) => page.locator(".today .t-sec, main.library").first().waitFor({ timeout: 15000 });
  const joins = () => mock.calls.filter((c) => /\/rpc\/study_join\b/.test(c)).length;
  const credsOf = (userId) => [...mock.db.passkeys.creds.values()].filter((c) => c.user_id === userId);
  const contexts = [];

  /** A phone (or `o.none`: a browser without WebAuthn's platform authenticator)
   *  with the virtual authenticator added before the first page load, so the
   *  app's first question already sees it; `o.creds` copied into it ("sync"). */
  const device = async (who, o = {}) => {
    const { page, ctx } = await mock.open(browser, who, { ...PHONE, ...(o.standalone ? { standalone: true } : {}), storage: o.storage });
    contexts.push(ctx);
    let cdp = null;
    let authenticatorId = null;
    if (!o.none) {
      cdp = await ctx.newCDPSession(page);
      await cdp.send("WebAuthn.enable", { enableUI: false });
      ({ authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
        options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
      }));
      for (const credential of o.creds ?? []) await cdp.send("WebAuthn.addCredential", { authenticatorId, credential });
    }
    if (o.path) await page.goto(mock.base + o.path);
    const credentials = async () => (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials;
    return { page, ctx, credentials };
  };
  const signInHere = async (page) => {
    await page.evaluate(() => (window.__pageBefore = true));
    await page.getByRole("button", { name: T.signIn }).click();
    await page.locator(".ph-tabs").waitFor({ timeout: 20000 });
    await page.locator(".a-toast", { hasText: T.welcome }).waitFor({ timeout: 15000 });
  };

  try {
    // 1. A visitor joins as דנה: the passkey's question in the code's place.
    const A = await device(null, { path: "/?join=ABC123" });
    const a = A.page;
    await a.locator(".code-input").waitFor({ timeout: 15000 });
    await a.getByRole("textbox", { name: "השם שלך" }).fill("דנה");
    await a.getByRole("button", { name: "הצטרפות" }).click();
    const ask = a.getByRole("dialog", { name: T.ask });
    await ask.waitFor({ timeout: 15000 });
    check("join: the question right after joining", (await ask.getByRole("button", { name: T.save }).count()) === 1 && (await ask.getByRole("button", { name: T.later }).count()) === 1);
    check("join: not the code's sheet", (await a.getByRole("dialog", { name: T.codeSheet }).count()) === 0);
    await shot(a, "1-ask-after-joining");
    await ask.getByRole("button", { name: T.save }).click();
    await ask.locator(".pk-done", { hasText: T.saved }).waitFor({ timeout: 15000 });
    const dana = await userOf(a);
    check("join: דנה is a member", mock.db.members.some((m) => m.user_id === dana && m.name === "דנה"), dana);
    check("save: one passkey on the server, דנה's", credsOf(dana).length === 1 && mock.db.passkeys.creds.size === 1, String(mock.db.passkeys.creds.size));
    const onA = await A.credentials();
    const handle = mock.db.passkeys.handles.get(dana);
    check(
      "save: a resident passkey for localhost with דנה's handle",
      onA.length === 1 && onA[0].isResidentCredential === true && onA[0].rpId === "localhost" && Buffer.from(onA[0].userHandle, "base64").toString("hex") === handle,
      JSON.stringify(onA.map((c) => ({ rp: c.rpId, resident: c.isResidentCredential }))),
    );
    check("save: no personal code made", !mock.db.codes.byUser.has(dana));
    check("save: remembered on this device", Boolean(await mem(a, `study-passkey-saved:${dana}`)));
    await shot(a, "2-saved");
    await ask.getByRole("button", { name: T.onward }).click();
    await homeReady(a);
    await a.waitForTimeout(800);
    check("home: no question once saved here, and not the code's", (await a.locator(".pk-prompt").count()) === 0 && (await a.locator(".pc-prompt").count()) === 0);
    // Progress: the lecture marked as read.
    await a.goto(`${mock.base}/?v=lecture&l=${LECTURE_ID}`);
    await a.getByRole("button", { name: "לסמן שקראתי" }).click();
    await a.getByRole("button", { name: "✓ קראתי" }).waitFor({ timeout: 10000 });
    check("progress: the read mark is דנה's", mock.db.reads.some((r) => r.user_id === dana && r.lecture_id === LECTURE_ID));
    const membersBefore = mock.db.members.length;
    const joinsBefore = joins();

    // 2. Device B: the passkey arrived by sync; one tap, in as דנה.
    const B = await device(null, { creds: onA, path: "/" });
    const b = B.page;
    await b.getByRole("button", { name: T.signIn }).waitFor({ timeout: 15000 });
    check("join screen: the passkey's way first", (await b.locator(".join-card > .pk-join").count()) === 1 && (await b.locator(".join-card").evaluate((el) => el.firstElementChild?.classList.contains("pk-join"))) === true);
    check("join screen: not the code's link", (await b.getByRole("button", { name: T.codeWay }).count()) === 0);
    await shot(b, "3-join");
    await signInHere(b);
    check("sign-in: the same member", (await userOf(b)) === dana, `${await userOf(b)} vs ${dana}`);
    check("sign-in: a fresh page", (await b.evaluate(() => window.__pageBefore)) !== true);
    check("sign-in: no new member, no join", mock.db.members.length === membersBefore && joins() === joinsBefore, `${mock.db.members.length} ${joins()}`);
    check("sign-in: remembered as saved on this device", Boolean(await mem(b, `study-passkey-saved:${dana}`)));
    await b.goto(`${mock.base}/?v=lecture&l=${LECTURE_ID}`);
    await b.getByRole("button", { name: "✓ קראתי" }).waitFor({ timeout: 10000 });
    check("sign-in: the progress came along (the read mark)", true);
    await b.goto(`${mock.base}/?v=me`);
    const cardB = b.locator(".pk-card-wrap");
    await cardB.locator(".pk-on").waitFor({ timeout: 15000 });
    const cardBText = await cardB.innerText();
    check("שלי: saved, last used", cardBText.includes(T.on) && cardBText.includes("כניסה אחרונה:"), cardBText);
    check("שלי: no ״לשמור גם במכשיר הזה״ where it is saved", (await cardB.getByRole("button", { name: "לשמור גם במכשיר הזה" }).count()) === 0);
    check(
      "שלי: the passkey first, the code's card below it",
      (await b.locator(".pk-card-wrap, .pc-card-wrap").evaluateAll((els) => els.map((e) => (e.classList.contains("pk-card-wrap") ? "pk" : "pc")).join(","))) === "pk,pc",
    );
    await shot(b, "4-me-saved");
    await b.getByRole("button", { name: T.signOut }).click();
    const outB = b.locator(".confirm", { hasText: "לצאת מהמכשיר הזה?" });
    await outB.waitFor({ timeout: 10000 });
    check("sign-out: says how to come back", (await outB.locator("span").first().innerText()).trim() === T.signOutWith, await outB.innerText());
    await outB.getByRole("button", { name: "ביטול" }).click();

    // 3. The home-screen app: its own storage, the same passkey (B's copy, its counter current).
    const C = await device(null, { standalone: true, creds: await B.credentials(), path: "/" });
    const c = C.page;
    const primary = c.locator(".pk-join-btn.primary", { hasText: T.signIn });
    await primary.waitFor({ timeout: 15000 });
    check("home-screen app: the passkey's button, primary", true);
    check("home-screen app: not the code's callout", (await c.locator(".join-home").count()) === 0);
    await shot(c, "5-home-screen-app");
    await signInHere(c);
    check("home-screen app: in as דנה", (await userOf(c)) === dana);

    // 4. A device with no passkey for this site: one line, where and who.
    const D = await device(null, { path: "/" });
    const d = D.page;
    await d.getByRole("button", { name: T.signIn }).click();
    const missD = d.locator(".pk-miss");
    await missD.waitFor({ timeout: 20000 });
    check("none here: the line", (await missD.innerText()).trim() === T.miss, await missD.innerText());
    check("none here: still signed out", (await userOf(d)) === null);
    await shot(d, "6-not-found");
    // "name taken" there: the passkey's way, named, with its button under the line.
    await d.getByRole("tab", { name: "יש לי קוד קבוצה" }).click();
    await d.getByRole("textbox", { name: "השם שלך" }).fill("דנה");
    await d.locator(".code-input").fill("ABC123");
    await d.getByRole("button", { name: "הצטרפות" }).click();
    await d.locator("#join-error").waitFor({ timeout: 10000 });
    check("name taken: points to the passkey", (await d.locator("#join-error").innerText()).trim() === T.nameTaken, await d.locator("#join-error").innerText());
    check("name taken: its button under the line", (await d.locator(".pk-join.compact").getByRole("button", { name: T.signIn }).count()) === 1);

    // 5. A copy whose counter fell behind (A's, never used since): the server refuses it.
    const E = await device(null, { creds: onA, path: "/" });
    const e = E.page;
    await e.getByRole("button", { name: T.signIn }).click();
    await e.locator(".pk-join .a-error").waitFor({ timeout: 20000 });
    check("an old copy: refused, with its line", (await e.locator(".pk-join .a-error").innerText()).trim() === T.notVerified, await e.locator(".pk-join").innerText());
    check("an old copy: still signed out", (await userOf(e)) === null);
    check("an old copy: the server says counter", mock.db.passkeys.log.some((l) => l === "study passkey: signin 401 not verified (counter)"), mock.db.passkeys.log.join(" | "));

    // 6. נועה (no passkey) on her phone: the question on "היום", not the code's.
    const noa = id("נועה");
    const N = await device("נועה", { storage: old("נועה"), path: "/" });
    const p = N.page;
    await homeReady(p);
    const prompt = p.locator(".pk-prompt");
    await prompt.waitFor({ timeout: 15000 });
    check("היום: the question", (await prompt.innerText()).includes(T.ask));
    check("היום: not the code's prompt", (await p.locator(".pc-prompt").count()) === 0);
    await shot(p, "7-today-prompt");
    await prompt.getByRole("button", { name: T.later }).click();
    await prompt.waitFor({ state: "detached", timeout: 5000 });
    const later = Number(await mem(p, `study-passkey-later:${noa}`));
    check("אחר כך: 14 days", later > Date.now() + 13.9 * DAY && later < Date.now() + 14.1 * DAY, String(later));
    await p.reload();
    await homeReady(p);
    await p.waitForTimeout(1200);
    check("אחר כך: not back after a reload", (await p.locator(".pk-prompt").count()) === 0 && (await p.locator(".pc-prompt").count()) === 0);
    // "שלי": not saved yet; save it there.
    await p.goto(`${mock.base}/?v=me`);
    const cardN = p.locator(".pk-card-wrap");
    await cardN.getByRole("button", { name: T.off }).waitFor({ timeout: 15000 });
    await shot(p, "8-me-not-saved");
    await cardN.getByRole("button", { name: T.off }).click();
    await p.locator(".a-toast", { hasText: T.saved }).waitFor({ timeout: 15000 });
    await cardN.locator(".pk-on").waitFor({ timeout: 10000 });
    check("שלי: saved from there", credsOf(noa).length === 1 && (await cardN.innerText()).includes(T.on));
    // Removing it: a confirm, then gone everywhere.
    await cardN.getByRole("button", { name: T.remove }).click();
    const confirm = cardN.locator(".confirm");
    await confirm.waitFor({ timeout: 5000 });
    check("removal: asks first", (await confirm.locator("span").innerText()).trim() === T.removeAsk, await confirm.innerText());
    await shot(p, "9-remove-confirm");
    await confirm.getByRole("button", { name: T.remove }).click();
    await p.locator(".a-toast", { hasText: T.removed }).waitFor({ timeout: 10000 });
    await cardN.getByRole("button", { name: T.off }).waitFor({ timeout: 10000 });
    check("removal: none left on the server", credsOf(noa).length === 0);
    check("removal: this device forgets it", !(await mem(p, `study-passkey-saved:${noa}`)));
    // Signing out without one: offers to save one first, even after "אחר כך".
    await p.getByRole("button", { name: T.signOut }).click();
    const outN = p.locator(".confirm", { hasText: "לצאת מהמכשיר הזה?" });
    await outN.waitFor({ timeout: 10000 });
    check("sign-out without one: says so", (await outN.locator("span").first().innerText()).trim() === T.signOutSave, await outN.innerText());
    await outN.getByRole("button", { name: T.saveFirst }).click();
    const askN = p.getByRole("dialog", { name: T.ask });
    await askN.waitFor({ timeout: 10000 });
    check("sign-out's ״לשמור כניסה״: the question, though ״אחר כך״ waits", true);
    await askN.getByRole("button", { name: T.later }).click();
    await askN.waitFor({ state: "detached", timeout: 5000 });

    // 7. דנה removes hers on B: the device that still holds it gets the line.
    await b.goto(`${mock.base}/?v=me`);
    await b.locator(".pk-card-wrap .pk-on").waitFor({ timeout: 15000 });
    await b.locator(".pk-card-wrap").getByRole("button", { name: T.remove }).click();
    await b.locator(".pk-card-wrap .confirm").getByRole("button", { name: T.remove }).click();
    await b.locator(".a-toast", { hasText: T.removed }).waitFor({ timeout: 10000 });
    check("removal: דנה's gone from the server", credsOf(dana).length === 0);
    const F = await device(null, { creds: await C.credentials(), path: "/" });
    await F.page.getByRole("button", { name: T.signIn }).click();
    await F.page.locator(".pk-miss").waitFor({ timeout: 20000 });
    check("removed: a device that holds it gets the line", (await F.page.locator(".pk-miss").innerText()).trim() === T.miss);
    check("removed: the server said unknown passkey", mock.db.passkeys.log.some((l) => l === "study passkey: signin 401 unknown passkey"));
    check("removed: still signed out", (await userOf(F.page)) === null);

    // 8. The iPhone's install steps: saving the passkey first.
    const I = await device("שוהם", { storage: old("שוהם"), path: "/?v=install" });
    const ins = I.page;
    const step1 = ins.locator(".inst-pk-step");
    await step1.waitFor({ timeout: 15000 });
    check("install: the first step saves the passkey", (await step1.innerText()).includes(T.installTitle) && (await ins.locator(".inst-step", { hasText: "הקוד האישי" }).count()) === 0, await step1.innerText());
    check("install: the icon's way back is the passkey's", (await ins.getByText(T.installAdd).count()) === 1);
    await shot(ins, "10-install");
    await step1.getByRole("button", { name: T.off }).click();
    await step1.getByText(T.installDone).waitFor({ timeout: 15000 });
    check("install: saved", credsOf(id("שוהם")).length === 1);

    // 9. Help: the passkey's row in the code's place.
    await ins.goto(`${mock.base}/?v=help`);
    await ins.locator("main.help").waitFor({ timeout: 15000 });
    const row = ins.locator(".help-rows details", { has: ins.locator("summary", { hasText: T.helpRow }) });
    await row.waitFor({ timeout: 10000 });
    await row.locator("summary").click();
    const rowText = await row.innerText();
    const titles = await ins.locator(".help-rows summary").allInnerTexts();
    check("help: the passkey's row, not the code's", rowText.includes("לוחצים ״כבר בקבוצה? כניסה עם Face ID״") && !titles.includes("הקוד האישי"), `${titles.join(", ")} | ${rowText}`);
    await shot(ins, "11-help");
    // A browser without a platform authenticator: the code's way, as before.
    const G = await device(null, { none: true, path: "/" });
    await G.page.getByRole("button", { name: T.codeWay }).waitFor({ timeout: 15000 });
    check("no passkeys on this device: the code's link, no passkey", (await G.page.getByRole("button", { name: T.signIn }).count()) === 0);
    // The switch off (health's "passkeys" false): nothing of passkeys, the code as before.
    mock.db.passkeys.switchOn = false;
    const H = await device("נועה", { storage: old("נועה"), path: "/" });
    await homeReady(H.page);
    await H.page.locator(".pc-prompt").waitFor({ timeout: 15000 });
    check("switch off: the code's prompt is back, no passkey question", (await H.page.locator(".pk-prompt").count()) === 0);
    await H.page.goto(`${mock.base}/?v=me`);
    await H.page.locator(".pc-card-wrap").waitFor({ timeout: 15000 });
    check("switch off: שלי has the code, no passkey card", (await H.page.locator(".pk-card-wrap").count()) === 0);
    const H2 = await device(null, { path: "/" });
    await H2.page.getByRole("button", { name: T.codeWay }).waitFor({ timeout: 15000 });
    check("switch off: the join screen's code link, no passkey", (await H2.page.getByRole("button", { name: T.signIn }).count()) === 0);
    mock.db.passkeys.switchOn = true;

    // 10. The server's log and the mock's checks.
    const log = mock.db.passkeys.log;
    const secrets = [...mock.db.passkeys.handles.values(), ...onA.map((x) => x.credentialId), ...[...mock.db.passkeys.creds.keys()]];
    check("log: one line a request, step status code only", log.length > 0 && log.every((l) => LOG_LINE.test(l)), log.filter((l) => !LOG_LINE.test(l)).join(" | "));
    check("log: no handle or passkey id in it", !log.some((l) => secrets.some((s) => s && l.includes(s))));
    check("the handler's database calls match the SQL's signatures", mock.db.passkeys.problems.length === 0, mock.db.passkeys.problems.join(" | "));
    steps.log = [...new Set(log)].join(" | ");
  } catch (e) {
    check("no exception", false, e.stack || String(e));
  } finally {
    for (const ctx of contexts) await ctx.close().catch(() => undefined);
    await browser.close();
    await mock.close();
  }
  const fails = Object.entries(steps).filter(([, v]) => v.startsWith("FAIL"));
  const problems = [...mock.problems, ...a11y];
  console.log(JSON.stringify({ flags: flags.set, steps, problems }, null, 2));
  process.exit(fails.length || problems.length ? 1 : 0);
})();
