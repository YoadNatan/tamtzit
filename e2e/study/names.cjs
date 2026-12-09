// Names, "בוחרים את השם" (docs/study/names.md; SQL section I 2;
// VITE_STUDY_NAMES), on a mocked Supabase, in Chromium as an iPhone (its
// Safari, and the home-screen app by display-mode standalone). The mock's
// plugin (mocks/names.cjs) runs the real server handler, server/study/names.ts.
//
//   1. The home-screen app whose start carries the group (?join=): the names
//      first, the owner's name closed until it has a lock; a tap on נועה, in
//      as נועה on a fresh page with the toast; this device's own id.
//   2. נועה's own phone: the notice "נכנסו בשם שלך ממכשיר חדש" with "זה אני"
//      and "לנתק"; "לנתק" asks, signs out the others (scope=others) and
//      offers a lock. The new device itself shows no notice.
//   3. "שלי" without a lock, adding one (entered twice, a mismatch first),
//      changing it (the current one first, a wrong one counted), signing out.
//   4. Safari: "כבר בקבוצה? בוחרים את השם שלך" at the top; the names; the pad;
//      a wrong lock (the tries left), then the right one; the notices on the
//      other phone (the newest, "ועוד …"; a wrong lock's own words).
//   5. "name taken" offers to sign in by that name (the pad at once).
//   6. The home-screen app with nothing in its start: "להדביק את קישור
//      הקבוצה" (the clipboard; by hand where it cannot be read; a link that
//      leads nowhere).
//   7. A set's link opened signed out: the names' words, the paste, and the
//      sign-in lands on the set; an exam's link: its card's way in, the same.
//   8. The group's opener: the card on "היום" (no "later"), the sign-out's
//      words, the lab's gate, setting the lock there; "שלי" keeps it (no
//      removing); then the name opens on a new device, with the lock.
//   9. The opener's "לאפס נעילה ולנתק" for נועה.
//  10. The iPhone's install steps start by copying the group's link, and the
//      icon's start (the manifest and the address) carries the group.
//  11. The icon signs in by itself: Safari keeps the member's hand (the
//      cookie "study-icon": the group, the name, the phone's id) and points
//      the manifest at the group; an icon added there gets Safari's cookies
//      (iOS 17.2+), and starts in as that member with no tap, the same
//      phone's id, no notice on either; a name with a lock gets its pad at
//      once; an owner's name with no lock stays closed; an icon signed in
//      already keeps its member; nobody signed in, or Android: no hand.
//  12. Help and "איך עושים…?" name the way in; with the switch off nothing of
//      names shows; the server's log: the step, the status and the code only.
//
//   E2E_FLAGS=nm NODE_PATH=$(npm root -g) node e2e/study/names.cjs <dist> <out dir> [set]
//
// The build needs VITE_STUDY_NAMES (the set "nm", the default). The
// screenshots are <out>/names-*-<scheme>.png, 390 px wide (a11y.cjs at each).
const fs = require("fs");
const { chromium, devices } = require("playwright");
const { createMock, flagSetOf } = require("./mock.cjs");
const { snap } = require("./a11y.cjs");

const [dist, out, setArg] = process.argv.slice(2);
if (!dist || !out) {
  console.error("usage: node e2e/study/names.cjs <dist> <out dir> [set]");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const flags = flagSetOf(setArg || process.env.E2E_FLAGS || "nm");

const IPHONE = devices["iPhone 15 Pro"];
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const PHONE = { device: IPHONE, userAgent: IOS, viewport: { width: 390, height: 844 } };
const DAY = 86_400_000;
const CLIP = ["clipboard-read", "clipboard-write"];

const T = {
  names: "כבר בקבוצה? בוחרים את השם שלך",
  joinNew: "עוד לא בקבוצה? הצטרפות",
  title: "בוחרים את השם שלך",
  ownerNeeds: "צריך קודם נעילה, ממכשיר שכבר מחובר",
  withLock: "עם נעילה",
  paste: "להדביק את קישור הקבוצה",
  pasteLine: "השמות נפתחים עם קישור הקבוצה. מעתיקים אותו מהוואטסאפ של הקבוצה, וחוזרים לכאן.",
  pasteHand: "לא הצלחנו לקרוא את מה שהועתק. אפשר להדביק כאן:",
  fieldBad: "זה לא נראה כמו קישור של קבוצה. הקוד הוא 6 תווים, בסוף הקישור.",
  field: "קישור הקבוצה או הקוד",
  go: "להמשיך",
  groupGone: "הקישור הזה לא מוביל לקבוצה. אולי קוד ההזמנה הוחלף: מבקשים מהקבוצה קישור חדש.",
  welcome: (n) => `חזרה לקבוצה בתור ${n}.`,
  padTitle: (n) => `הנעילה של ${n}`,
  padBack: "→ חזרה לשמות",
  forgot: "שכחת את הנעילה? מי שפתחו את הקבוצה יכולים לאפס אותה.",
  wrong: (left) => (left === 1 ? "נעילה שגויה. נשאר עוד ניסיון אחד." : `נעילה שגויה. נשארו עוד ${left} ניסיונות.`),
  signedIn: "נכנסו בשם שלך ממכשיר חדש",
  wrongTry: "ניסו להיכנס בשם שלך עם נעילה שגויה",
  more1: "ועוד פעם אחת לפני כן.",
  me: "זה אני",
  cut: "לנתק",
  cutAsk: "לנתק את כל המכשירים האחרים שמחוברים בשם שלך? הם ייצאו תוך שעה לכל היותר. המכשיר הזה נשאר מחובר.",
  cutDone: "המכשירים האחרים נותקו.",
  offerAdd: "כדי שלא ייכנסו שוב בשם שלך, כדאי להוסיף נעילה של 4 ספרות.",
  addLock: "להוסיף נעילה",
  notNow: "לא עכשיו",
  meTitle: "הכניסה בשם שלך",
  meOff: "בלי נעילה, כל מי שבקבוצה יכולים להיכנס בשם שלך ממכשיר חדש.",
  meAdd: "להוסיף נעילה של 4 ספרות",
  meOn: "יש נעילה של 4 ספרות ✓",
  meOwnerKeep: "לשם שלך הנעילה חובה, אז אפשר רק להחליף אותה.",
  change: "להחליף",
  remove: "להסיר",
  cutAll: "לנתק את המכשירים האחרים",
  lastSignin: "כניסה אחרונה ממכשיר אחר: אייפון · היום, ",
  stepNew: "4 ספרות חדשות",
  stepAgain: "שוב, לאישור",
  stepCurrent: "הנעילה הנוכחית",
  mismatch: "הספרות לא תאמו. מתחילים שוב.",
  saved: "הנעילה נשמרה.",
  changed: "הנעילה הוחלפה.",
  ownerTitle: "צריך נעילה לשם שלך",
  ownerLine: "לשם שלך יש כלים של מי שפתחו את הקבוצה. בלי נעילה של 4 ספרות אי אפשר להיכנס בו ממכשיר אחר.",
  setLock: "להגדיר נעילה",
  signOut: "יציאה מהמכשיר הזה",
  outPlain: "לצאת מהמכשיר הזה? כדי לחזור, בוחרים את השם שלך במסך הכניסה.",
  outLock: "לצאת מהמכשיר הזה? כדי לחזור, בוחרים את השם שלך ומקלידים את הנעילה.",
  outOwner: "לצאת מהמכשיר הזה? בלי נעילה אי אפשר לחזור לשם שלך. כדאי להגדיר נעילה קודם.",
  labLine: "השוואת מודלים נפתחת רק אחרי שמגדירים נעילה של 4 ספרות לשם שלך.",
  reset: "לאפס נעילה ולנתק",
  resetAsk: (n) => `לאפס את הנעילה של ${n} ולנתק את כל המכשירים שמחוברים בשם הזה? אחר כך נכנסים בבחירת השם, בלי נעילה.`,
  resetYes: "לאפס ולנתק",
  resetDone: (n) => `הנעילה של ${n} אופסה, והמכשירים נותקו.`,
  nameTaken: "השם הזה כבר בשימוש בקבוצה. אפשר להוסיף אות או שם משפחה.",
  takenLink: (n) => `זה השם שלך? להיכנס בתור ${n}`,
  deepNames: "להמשיך כאן: בוחרים את השם שלך",
  deepLine: "הקישור נפתח אחרי הכניסה. הוא לחברי הקבוצה.",
  setLine: "הסט נמצא בקבוצה. מי שכבר בקבוצה בוחרים כאן את השם שלהם, והסט נפתח אחרי הכניסה. אפשר גם לפתוח את תמצית מהאייקון ולעבור ל״סטים של הקבוצה״.",
  installTitle: "1. מעתיקים את קישור הקבוצה",
  installCopy: "העתקה",
  installCopied: "הקישור הועתק ✓",
  installAdd: "באייקון בוחרים את השם שלך. אין שמות? לוחצים ״להדביק את קישור הקבוצה״.",
  helpRow: "בוחרים את השם",
  howTo: "בכניסה ← ״כבר בקבוצה? בוחרים את השם שלך״ ← השם שלך. לשם עם נעילה מקלידים גם את 4 הספרות.",
};
/** A log line: the step, the status and the error's code (server/study/names.ts), nothing else. */
const LOG_LINE = /^study names: ((list|signin|manifest|-) \d{3} [a-z -]+|sign-in [a-z_]+)$/;

(async () => {
  const mock = await createMock({ dist, flags: flags.set });
  const N = mock.db.names;
  N.on = true;
  mock.seedLecture();
  const browser = await chromium.launch();
  const steps = {};
  const a11y = [];
  let n = 0;
  const check = (name, ok, detail) => {
    n += 1;
    steps[`${String(n).padStart(2, "0")} ${name}`] = ok === true ? "ok" : `FAIL ${detail ?? ""}`;
  };
  let shots = 0;
  const shot = async (page, name, o) => a11y.push(...(await snap(page, out, `names-${String(++shots).padStart(2, "0")}-${name}`, o)));
  const id = (name) => mock.people[name].user.id;
  const guideMem = (o) => JSON.stringify({ v: 1, views: 0, did: [], list: [], tips: true, ...o });
  /** A member whose guide memory is long past (no first steps, no tour offer). */
  const old = (name) => ({ [`study-guide:${id(name)}`]: guideMem({ born: Date.now() - 30 * DAY, mode: "join", views: 9, known: ["today"] }) });
  const userOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("study-auth") || "null")?.user?.id ?? null);
  const mem = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);
  const homeReady = (page) => page.locator(".today .t-sec, main.library").first().waitFor({ timeout: 15000 });
  const joins = () => mock.calls.filter((c) => /\/rpc\/study_join\b/.test(c)).length;
  const toast = (page, text) => page.locator(".a-toast", { hasText: text }).waitFor({ timeout: 15000 });
  const text = async (loc) => (await loc.innerText()).replace(/\s+/g, " ").trim();
  const contexts = [];
  const device = async (who, o = {}) => {
    const { page, ctx } = await mock.open(browser, who, { ...PHONE, ...(o.standalone ? { standalone: true } : {}), ...(o.clip ? { permissions: CLIP } : {}), storage: o.storage });
    contexts.push(ctx);
    if (o.path) await page.goto(mock.base + o.path);
    return page;
  };
  /** Presses digits on the pad that is on screen. */
  const typePad = async (page, digits) => {
    for (const d of digits) await page.locator(".nm-keys").getByRole("button", { name: d, exact: true }).click();
  };
  const sheetHead = (page) => page.getByRole("dialog", { name: "נעילה של 4 ספרות" }).locator(".a-sheet-head h2");
  /** The lock's sheet: waits for its step, then the digits. */
  const sheetStep = async (page, step, digits) => {
    await page.getByRole("dialog", { name: "נעילה של 4 ספרות" }).locator(".a-sheet-head h2", { hasText: step }).waitFor({ timeout: 10000 });
    await typePad(page, digits);
  };
  /** A tap on a name of the join screen's list, and the fresh page it ends in. */
  const signInAs = async (page, name, lock) => {
    await page.evaluate(() => (window.__pageBefore = true));
    await page.locator(".nm-names").getByRole("button", { name: new RegExp(`^${name}`) }).click();
    if (lock) {
      await page.locator(".nm-pad-title", { hasText: T.padTitle(name) }).waitFor({ timeout: 10000 });
      await typePad(page, lock);
    }
    await page.locator(".ph-tabs").waitFor({ timeout: 20000 });
    await toast(page, T.welcome(name));
  };
  const lockTries = (user) => N.tries.filter((t) => t.kind === "lock" && !t.ok && t.user_id === user).length;
  const eventsOf = (user) => N.events.filter((e) => e.user_id === user);

  try {
    const noa = id("נועה");
    const shoham = id("שוהם");
    const membersBefore = mock.db.members.length;

    /* ── 1. The home-screen app whose start carries the group ── */
    const p1 = await device(null, { standalone: true, path: "/?join=ABC123" });
    const list1 = p1.locator(".nm-names");
    await list1.waitFor({ timeout: 15000 });
    check("home-screen app: the names first, no join form", (await p1.locator(".code-input").count()) === 0 && (await p1.locator(".nm-panel h2").innerText()).trim() === T.title);
    const ownerBtn = list1.getByRole("button", { name: /^שוהם/ });
    check("home-screen app: the owner's name closed until it has a lock", (await ownerBtn.isDisabled()) && (await text(p1.locator(".nm-own"))) === T.ownerNeeds, await text(list1));
    check("home-screen app: נועה's name open, no lock", !(await list1.getByRole("button", { name: /^נועה/ }).isDisabled()) && (await list1.locator(".nm-lock-icon").count()) === 0);
    check("home-screen app: ״עוד לא בקבוצה? הצטרפות״ under the names", (await p1.getByRole("button", { name: T.joinNew }).count()) === 1);
    const dev1 = await mem(p1, "study-device-id");
    check("this device's own id, made once names are on: 22 random characters", /^[A-Za-z0-9_-]{22}$/.test(dev1 ?? ""), String(dev1));
    await shot(p1, "home-screen-app");
    const joinsBefore = joins();
    await signInAs(p1, "נועה");
    check("sign-in by name: the same member, on a fresh page", (await userOf(p1)) === noa && (await p1.evaluate(() => window.__pageBefore)) !== true, String(await userOf(p1)));
    check("sign-in by name: no new member, no join", mock.db.members.length === membersBefore && joins() === joinsBefore);
    check("sign-in by name: the address is the app's own", new URL(p1.url()).search === "", p1.url());
    check("the id kept across the sign-in (not a member's)", (await mem(p1, "study-device-id")) === dev1);
    const ev1 = eventsOf(noa).at(-1);
    check("the server keeps the sign-in: an iPhone, this device's id", ev1?.kind === "signin" && ev1.label === "iphone" && ev1.device === dev1, JSON.stringify(ev1));
    check("this device answered the notices up to its own sign-in", Number(await mem(p1, `study-names-seen:${noa}`)) === ev1?.id);
    await homeReady(p1);
    await p1.waitForTimeout(800);
    check("the new device shows no notice of its own sign-in", (await p1.locator(".nm-notice").count()) === 0);

    /* ── 2. נועה's own phone: the notice ── */
    const a = await device("נועה", { storage: old("נועה"), path: "/" });
    await homeReady(a);
    const notice = a.locator(".nm-notice");
    await notice.waitFor({ timeout: 15000 });
    const noticeText = await text(notice);
    check("the notice: its words, the device and the time", noticeText.startsWith(T.signedIn) && noticeText.includes("אייפון · היום, "), noticeText);
    check("the notice: ״זה אני״ and ״לנתק״", (await notice.getByRole("button", { name: T.me }).count()) === 1 && (await notice.getByRole("button", { name: T.cut }).count()) === 1);
    await notice.scrollIntoViewIfNeeded();
    await shot(a, "notice");
    await notice.getByRole("button", { name: T.cut }).click();
    await notice.getByText(T.cutAsk).waitFor({ timeout: 5000 });
    check("לנתק: asks first, says this device stays", (await notice.getByRole("button", { name: "ביטול" }).count()) === 1);
    await notice.scrollIntoViewIfNeeded();
    await shot(a, "cut-confirm");
    const logoutsBefore = mock.calls.filter((c) => /POST \/auth\/v1\/logout\?scope=others$/.test(c)).length;
    await notice.getByRole("button", { name: T.cut }).click();
    await toast(a, T.cutDone);
    check("לנתק: every other session signed out (scope=others)", mock.calls.filter((c) => /POST \/auth\/v1\/logout\?scope=others$/.test(c)).length === logoutsBefore + 1, mock.calls.filter((c) => c.includes("logout")).join(" | "));
    check("לנתק: still signed in here", (await userOf(a)) === noa);
    await notice.getByText(T.offerAdd).waitFor({ timeout: 5000 });
    check("לנתק: then the lock is offered", (await notice.getByRole("button", { name: T.addLock }).count()) === 1);
    await notice.getByRole("button", { name: T.notNow }).click();
    await notice.waitFor({ state: "detached", timeout: 5000 });
    check("לא עכשיו: the notice is answered on this device", Number(await mem(a, `study-names-seen:${noa}`)) === ev1.id);

    /* ── 3. "שלי": the lock ── */
    await a.goto(`${mock.base}/?v=me`);
    const card = a.locator(".nm-me-wrap");
    await card.locator(".nm-me").waitFor({ timeout: 15000 });
    const cardText = await text(card);
    check("שלי: the section first, no lock yet", cardText.startsWith(T.meTitle) && cardText.includes(T.meOff) && (await card.getByRole("button", { name: T.meAdd }).count()) === 1, cardText);
    check("שלי: the last sign-in from another device", cardText.includes(T.lastSignin), cardText);
    check("שלי: ״לנתק את המכשירים האחרים״", (await card.getByRole("button", { name: T.cutAll }).count()) === 1);
    check(
      "שלי: names first, above the rest",
      await a.evaluate(() => {
        const nm = document.querySelector(".nm-me-wrap");
        return Boolean(nm && nm.previousElementSibling?.classList.contains("ph-head"));
      }),
    );
    await shot(a, "me-no-lock");
    // Signing out without a lock: how to come back.
    await a.getByRole("button", { name: T.signOut }).click();
    const out1 = a.locator(".confirm", { hasText: "לצאת מהמכשיר הזה?" });
    await out1.waitFor({ timeout: 10000 });
    check("sign-out without a lock: by name", (await text(out1.locator("span").first())) === T.outPlain, await text(out1));
    await out1.getByRole("button", { name: "ביטול" }).click();
    // Adding the lock: 4 digits twice, a mismatch first.
    await card.getByRole("button", { name: T.meAdd }).click();
    await sheetStep(a, T.stepNew, "2580");
    await shot(a, "lock-sheet");
    await sheetStep(a, T.stepAgain, "2581");
    await a.locator(".nm-sheet .nm-pad-line", { hasText: T.mismatch }).waitFor({ timeout: 5000 });
    check("a mismatch: back to the new digits, with its line", (await sheetHead(a).innerText()).trim() === T.stepNew);
    await sheetStep(a, T.stepNew, "2580");
    await sheetStep(a, T.stepAgain, "2580");
    await toast(a, T.saved);
    await card.locator(".nm-on").waitFor({ timeout: 10000 });
    check("the lock saved (the server keeps it)", N.locks.get(noa)?.digits === "2580");
    check("שלי: the lock, to change or remove", (await text(card.locator(".nm-on"))) === T.meOn && (await card.getByRole("button", { name: T.change }).count()) === 1 && (await card.getByRole("button", { name: T.remove }).count()) === 1);
    await shot(a, "me-lock");
    // Changing it: the current one first (a wrong one counts), then the new one twice.
    await card.getByRole("button", { name: T.change }).click();
    await sheetStep(a, T.stepCurrent, "1111");
    await sheetStep(a, T.stepNew, "1357");
    await sheetStep(a, T.stepAgain, "1357");
    await a.locator(".nm-sheet .nm-pad-line", { hasText: T.wrong(4) }).waitFor({ timeout: 10000 });
    check("a wrong current lock: refused, the tries left, back to the current one", (await sheetHead(a).innerText()).trim() === T.stepCurrent && N.locks.get(noa)?.digits === "2580");
    check("a wrong current lock: counted, no notice (no device signing in)", lockTries(noa) === 1 && eventsOf(noa).every((e) => e.kind === "signin"));
    await sheetStep(a, T.stepCurrent, "2580");
    await sheetStep(a, T.stepNew, "1357");
    await sheetStep(a, T.stepAgain, "1357");
    await toast(a, T.changed);
    check("the lock changed", N.locks.get(noa)?.digits === "1357");
    await a.getByRole("button", { name: T.signOut }).click();
    const out2 = a.locator(".confirm", { hasText: "לצאת מהמכשיר הזה?" });
    await out2.waitFor({ timeout: 10000 });
    check("sign-out with a lock: the name and the lock", (await text(out2.locator("span").first())) === T.outLock, await text(out2));
    await out2.getByRole("button", { name: "ביטול" }).click();

    /* ── 4. Safari: the names behind "כבר בקבוצה? בוחרים את השם שלך" ── */
    const s = await device(null, { path: "/?join=ABC123" });
    const way = s.getByRole("button", { name: T.names });
    await way.waitFor({ timeout: 15000 });
    check("Safari: the join form, the names' way at its top", (await s.locator(".code-input").count()) === 1 && (await s.locator(".join-card").evaluate((el) => el.firstElementChild?.classList.contains("join-names"))) === true);
    check("Safari: no code's way with names on", (await s.getByRole("button", { name: "כבר בקבוצה? כניסה עם הקוד האישי" }).count()) === 0);
    await shot(s, "safari-join");
    await way.click();
    const list2 = s.locator(".nm-names");
    await list2.waitFor({ timeout: 15000 });
    check("Safari: נועה's name with its lock", (await list2.getByRole("button", { name: /^נועה/ }).locator(".nm-lock-icon").count()) === 1 && (await list2.getByRole("button", { name: /^נועה/ }).getByText(T.withLock).count()) === 1);
    await shot(s, "safari-names");
    await list2.getByRole("button", { name: /^נועה/ }).click();
    await s.locator(".nm-pad-title", { hasText: T.padTitle("נועה") }).waitFor({ timeout: 10000 });
    check("the pad: its title, 4 dots, the keys, the way back, who resets it", (await s.locator(".nm-dots span").count()) === 4 && (await s.locator(".nm-keys button").count()) === 11 && (await s.getByRole("button", { name: T.padBack }).count()) === 1 && (await text(s.locator(".nm-forgot"))) === T.forgot);
    await shot(s, "pad");
    const left = 5 - (lockTries(noa) + 1);
    await typePad(s, "0000");
    await s.locator(".nm-pad-line", { hasText: T.wrong(left) }).waitFor({ timeout: 10000 });
    check("a wrong lock: the line, the tries left, still signed out", (await userOf(s)) === null);
    const devS = await mem(s, "study-device-id");
    const evWrong = eventsOf(noa).at(-1);
    check("a wrong lock: a notice for נועה's devices, from this device", evWrong?.kind === "wrong" && evWrong.device === devS && evWrong.label === "iphone", JSON.stringify(evWrong));
    await shot(s, "wrong-lock");
    // The keyboard's digits work too.
    await s.evaluate(() => (window.__pageBefore = true));
    await s.keyboard.type("1357");
    await s.locator(".ph-tabs").waitFor({ timeout: 20000 });
    await toast(s, T.welcome("נועה"));
    check("the right lock: in as נועה", (await userOf(s)) === noa && (await s.evaluate(() => window.__pageBefore)) !== true);
    // נועה's phone: the newest notice, and the one before it.
    await a.goto(`${mock.base}/`);
    await homeReady(a);
    await notice.waitFor({ timeout: 15000 });
    const notice2 = await text(notice);
    check("the other phone: the newest notice, and one more before it", notice2.startsWith(T.signedIn) && notice2.includes(T.more1), notice2);
    await notice.getByRole("button", { name: T.me }).click();
    await notice.waitFor({ state: "detached", timeout: 5000 });
    check("זה אני: answered up to the newest", Number(await mem(a, `study-names-seen:${noa}`)) === eventsOf(noa).at(-1).id);
    // A wrong lock alone: its own words.
    const w = await device(null, { path: "/?join=ABC123" });
    await w.getByRole("button", { name: T.names }).click();
    await w.locator(".nm-names").getByRole("button", { name: /^נועה/ }).click();
    await w.locator(".nm-pad-title").waitFor({ timeout: 10000 });
    await typePad(w, "9999");
    await w.locator(".nm-pad-line.a-error").waitFor({ timeout: 10000 });
    await a.reload();
    await homeReady(a);
    await notice.waitFor({ timeout: 15000 });
    check("a wrong lock's notice: its own words", (await text(notice)).startsWith(T.wrongTry), await text(notice));
    await notice.scrollIntoViewIfNeeded();
    await shot(a, "wrong-notice");
    await notice.getByRole("button", { name: T.me }).click();

    /* ── 5. "name taken": sign in by that name instead ── */
    const t = await device(null, { path: "/?join=ABC123" });
    await t.locator(".code-input").waitFor({ timeout: 15000 });
    await t.getByRole("textbox", { name: "השם שלך" }).fill("נועה");
    await t.getByRole("button", { name: "הצטרפות", exact: true }).click();
    await t.locator("#join-error").waitFor({ timeout: 10000 });
    check("name taken: the line", (await text(t.locator("#join-error"))) === T.nameTaken, await text(t.locator("#join-error")));
    const taken = t.getByRole("button", { name: T.takenLink("נועה") });
    check("name taken: ״זה השם שלך? להיכנס בתור נועה״", (await taken.count()) === 1);
    await taken.click();
    await t.locator(".nm-pad-title", { hasText: T.padTitle("נועה") }).waitFor({ timeout: 10000 });
    check("name taken: the pad of that name at once", true);
    await t.getByRole("button", { name: T.padBack }).click();
    await t.locator(".nm-names").waitFor({ timeout: 5000 });
    check("→ חזרה לשמות: the names", true);

    /* ── 6. The home-screen app with nothing in its start: the paste ── */
    const p2 = await device(null, { standalone: true, clip: true, path: "/" });
    const pasteBtn = p2.getByRole("button", { name: T.paste });
    await pasteBtn.waitFor({ timeout: 15000 });
    check("nothing in the start: the paste, its line", (await text(p2.locator(".nm-panel p").first())) === T.pasteLine && (await p2.locator(".nm-paste.primary").count()) === 1);
    await shot(p2, "paste");
    await p2.bringToFront();
    await p2.evaluate((u) => navigator.clipboard.writeText(`מצטרפים לתמצית: ${u}/?join=abc123`), mock.base);
    await pasteBtn.click();
    await p2.locator(".nm-names").waitFor({ timeout: 10000 });
    check("the paste: the group's link read, the names", (await p2.locator(".nm-names button").count()) === 2);
    // Where the clipboard cannot be read: by hand.
    const p3 = await device(null, { standalone: true, path: "/" });
    await p3.getByRole("button", { name: T.paste }).click();
    await p3.getByText(T.pasteHand).waitFor({ timeout: 10000 });
    const fieldP3 = p3.getByRole("textbox", { name: T.field });
    await fieldP3.fill("hello");
    await p3.getByRole("button", { name: T.go }).click();
    await p3.getByText(T.fieldBad).waitFor({ timeout: 5000 });
    check("by hand: not a link, its line", true);
    await fieldP3.fill("ZZZ999");
    await p3.getByRole("button", { name: T.go }).click();
    await p3.getByText(T.groupGone).waitFor({ timeout: 10000 });
    check("a link that leads nowhere: its line, the paste again", (await p3.getByRole("button", { name: T.paste }).count()) === 1);
    await p3.getByRole("button", { name: T.paste }).click();
    await fieldP3.fill("abc123");
    await p3.getByRole("button", { name: T.go }).click();
    await p3.locator(".nm-names").waitFor({ timeout: 10000 });
    check("by hand: the code, the names", true);

    /* ── 7. A set's link opened signed out ── */
    if (flags.set === "nm") {
      const setPath = "/?v=sets&k=ffffffff-0000-4000-8000-000000000001";
      const k = await device(null, { clip: true, path: setPath });
      const line = k.locator(".join-set");
      await line.waitFor({ timeout: 15000 });
      check("a set's link signed out: the names' words", (await text(line)) === T.setLine, await text(line));
      await k.getByRole("button", { name: T.names }).click();
      await k.getByRole("button", { name: T.paste }).waitFor({ timeout: 10000 });
      await k.bringToFront();
      await k.evaluate((u) => navigator.clipboard.writeText(`${u}/?join=ABC123`), mock.base);
      await k.getByRole("button", { name: T.paste }).click();
      await k.locator(".nm-names").waitFor({ timeout: 10000 });
      await k.locator(".nm-names").getByRole("button", { name: /^נועה/ }).click();
      await typePad(k, "1357");
      await toast(k, T.welcome("נועה")).catch(async (e) => {
        await k.screenshot({ path: `${out}/debug-set.png` });
        throw e;
      });
      check("a set's link: the sign-in lands on the set", new URL(k.url()).search === setPath.slice(1) && (await userOf(k)) === noa, k.url());
      // An exam's (or a sheet's) link: the landing card's way in is the names too.
      const examId = mock.db.examsMock.seed({ course: mock.fixture.outline.course, title: "מועד א׳ 2024", n: 3 }).id;
      const x = await device(null, { clip: true, path: `/?v=exams&e=${examId}` });
      const deep = x.locator(".join-deep");
      await deep.waitFor({ timeout: 15000 });
      const deepText = await text(deep);
      check("an exam's link signed out: the card says the link opens after signing in", deepText.includes(T.deepLine) && !deepText.includes("הקוד האישי"), deepText);
      await deep.getByRole("button", { name: T.deepNames }).click();
      await x.getByRole("button", { name: T.paste }).waitFor({ timeout: 10000 });
      await x.bringToFront();
      await x.evaluate((u) => navigator.clipboard.writeText(`${u}/?join=ABC123`), mock.base);
      await x.getByRole("button", { name: T.paste }).click();
      await x.locator(".nm-names").getByRole("button", { name: /^נועה/ }).click();
      await typePad(x, "1357");
      await toast(x, T.welcome("נועה"));
      const landed = new URL(x.url());
      check("an exam's link: the sign-in lands on the exam", landed.searchParams.get("v") === "exams" && landed.searchParams.get("e") === examId && (await userOf(x)) === noa, x.url());
    }

    /* ── 8. The group's opener ── */
    const o = await device("שוהם", { storage: old("שוהם"), path: "/" });
    await homeReady(o);
    const ownerCard = o.locator(".nm-owner");
    await ownerCard.waitFor({ timeout: 15000 });
    const ownerText = await text(ownerCard);
    check("היום: the opener's card, no ״later״", ownerText.startsWith(T.ownerTitle) && ownerText.includes(T.ownerLine) && (await ownerCard.locator(".a-btn").count()) === 1 && (await ownerCard.locator(".a-btn.primary", { hasText: T.setLock }).count()) === 1, ownerText);
    await ownerCard.scrollIntoViewIfNeeded();
    await shot(o, "owner-prompt");
    await o.goto(`${mock.base}/?v=me`);
    await o.locator(".nm-me").waitFor({ timeout: 15000 });
    await o.getByRole("button", { name: T.signOut }).click();
    const out3 = o.locator(".confirm", { hasText: "לצאת מהמכשיר הזה?" });
    await out3.waitFor({ timeout: 10000 });
    check("an owner's sign-out without a lock: the lock first", (await text(out3.locator("span").first())) === T.outOwner && (await out3.locator(".a-btn.primary", { hasText: T.setLock }).count()) === 1 && (await out3.getByRole("button", { name: "יציאה בכל זאת" }).count()) === 1, await text(out3));
    await out3.getByRole("button", { name: "ביטול" }).click();
    // The lab waits for the lock.
    await o.goto(`${mock.base}/?v=models`);
    const gate = o.locator(".nm-lab");
    await gate.waitFor({ timeout: 15000 });
    check("השוואת מודלים: the gate's line and its button, not the tabs", (await text(gate.locator("p"))) === T.labLine && (await o.getByRole("tablist").count()) === 0);
    await shot(o, "lab-gate");
    await gate.getByRole("button", { name: T.setLock }).click();
    await sheetStep(o, T.stepNew, "4826");
    await sheetStep(o, T.stepAgain, "4826");
    await toast(o, T.saved);
    await o.getByRole("tablist", { name: "השוואת מודלים" }).waitFor({ timeout: 15000 });
    check("the lock set: the lab opens", N.locks.get(shoham)?.digits === "4826");
    await o.goto(`${mock.base}/`);
    await homeReady(o);
    await o.waitForTimeout(800);
    check("היום: the card is gone with the lock", (await o.locator(".nm-owner").count()) === 0);
    await o.goto(`${mock.base}/?v=me`);
    const oCard = o.locator(".nm-me-wrap");
    await oCard.locator(".nm-on").waitFor({ timeout: 15000 });
    check("שלי: an owner changes the lock, never removes it", (await oCard.getByRole("button", { name: T.change }).count()) === 1 && (await oCard.getByRole("button", { name: T.remove }).count()) === 0 && (await text(oCard)).includes(T.meOwnerKeep));

    /* ── 9. The opener's "לאפס נעילה ולנתק" ── */
    const row = o.locator("li.member", { hasText: "נועה" });
    await row.getByRole("button", { name: T.reset }).click();
    const resetBox = o.locator(".confirm", { hasText: T.resetAsk("נועה") });
    await resetBox.waitFor({ timeout: 10000 });
    await resetBox.scrollIntoViewIfNeeded();
    await shot(o, "reset-confirm");
    await resetBox.getByRole("button", { name: T.resetYes }).click();
    await toast(o, T.resetDone("נועה"));
    check("reset: נועה's lock gone, her sessions ended (the opener's call)", !N.locks.has(noa) && N.resets.some((r) => r.by === shoham && r.user === noa) && lockTries(noa) === 0);
    // A new device: the opener's name open with its lock, נועה's without one.
    const v = await device(null, { path: "/?join=ABC123" });
    await v.getByRole("button", { name: T.names }).click();
    const list3 = v.locator(".nm-names");
    await list3.waitFor({ timeout: 15000 });
    check(
      "after both: the opener's name open with its lock, נועה's with none",
      !(await list3.getByRole("button", { name: /^שוהם/ }).isDisabled()) && (await list3.getByRole("button", { name: /^שוהם/ }).locator(".nm-lock-icon").count()) === 1 && (await list3.getByRole("button", { name: /^נועה/ }).locator(".nm-lock-icon").count()) === 0,
    );
    await signInAs(v, "שוהם", "4826");
    check("the opener signs in with the lock", (await userOf(v)) === shoham);

    /* ── 10. The iPhone's install steps ── */
    const i = await device("נועה", { storage: old("נועה"), clip: true, path: "/?v=install" });
    const step1 = i.locator(".nm-inst");
    await step1.waitFor({ timeout: 15000 });
    await step1.getByRole("button", { name: T.installCopy }).waitFor({ timeout: 10000 });
    check("install: the first step copies the group's link, no code", (await text(step1.locator("h2"))) === T.installTitle && (await i.locator(".inst-step", { hasText: "הקוד האישי" }).count()) === 0);
    check("install: the icon opens on the names", (await i.getByText(T.installAdd).count()) === 1);
    const manifest = await i.evaluate(async () => {
      const href = document.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? "";
      const m = await fetch(href).then((r) => r.json());
      return { href, start: m.start_url, id: m.id, search: location.search };
    });
    check("install: the manifest's start carries the group, the same app", manifest.href === "/api/study/names?manifest=ABC123" && manifest.start === "/?join=ABC123" && manifest.id === "/", JSON.stringify(manifest));
    check("install: so does the address", manifest.search === "?join=ABC123", manifest.search);
    await shot(i, "install");
    await i.bringToFront();
    await step1.getByRole("button", { name: T.installCopy }).click();
    await step1.getByRole("button", { name: T.installCopied }).waitFor({ timeout: 10000 });
    const copied = await i.evaluate(() => navigator.clipboard.readText());
    check("install: the group's link copied", /\?join=ABC123$/.test(copied), copied);
    await i.locator(".ph-head .back").first().click();
    await i.locator(".me-screen").waitFor({ timeout: 10000 });
    check("install: back to שלי, the group's code gone from the address", new URL(i.url()).searchParams.get("v") === "me" && !i.url().includes("join="), i.url());

    /* ── 11. The icon signs in by itself (lib/iconHand.ts) ── */
    // Safari, נועה signed in: the hand, written for an icon added from here.
    const seenAll = String(Math.max(0, ...N.events.map((e) => e.id)));
    const { page: sf, ctx: sfCtx } = await mock.open(browser, "נועה", { ...PHONE, storage: { ...old("נועה"), [`study-names-seen:${noa}`]: seenAll }, path: "/" });
    contexts.push(sfCtx);
    await homeReady(sf);
    const handOf = async (c) => (await c.cookies()).find((k) => k.name === "study-icon");
    const until = async (what, ms = 10000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sf.waitForTimeout(100)) if (await what()) return true;
      return false;
    };
    await until(async () => Boolean(await handOf(sfCtx)));
    const hand = await handOf(sfCtx);
    const devSafari = await mem(sf, "study-device-id");
    const handVal = hand ? JSON.parse(decodeURIComponent(hand.value)) : null;
    check("Safari: the hand, the group's code, נועה and this phone's id", handVal?.v === 1 && handVal.c === "ABC123" && handVal.n === "נועה" && handVal.d === devSafari && /^[A-Za-z0-9_-]{22}$/.test(devSafari ?? ""), JSON.stringify(handVal));
    const days = hand ? (hand.expires * 1000 - Date.now()) / DAY : 0;
    check("Safari: the hand for a week, the whole app, this site only", hand?.path === "/" && hand.sameSite === "Strict" && days > 6.9 && days <= 7, JSON.stringify(hand));
    const sfManifest = await sf.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? "");
    check("Safari: the manifest's start at the group, the address as it was", sfManifest === "/api/study/names?manifest=ABC123" && new URL(sf.url()).search === "", `${sfManifest} ${sf.url()}`);
    const copied1 = (await sfCtx.cookies()).filter((k) => k.name === "study-icon");
    /** A home-screen app added from that Safari: nobody signed in, Safari's cookies copied in (iOS 17.2+). */
    const icon = async (cookies, o = {}) => {
      const { page, ctx } = await mock.open(browser, o.who ?? null, { ...PHONE, standalone: true, storage: o.storage });
      contexts.push(ctx);
      await ctx.addCookies(cookies);
      await page.goto(mock.base + (o.path ?? "/"));
      return { page, ctx };
    };
    const joinsBefore2 = joins();
    const { page: ic, ctx: icCtx } = await icon(copied1);
    await ic.locator(".ph-tabs").waitFor({ timeout: 20000 });
    await toast(ic, T.welcome("נועה"));
    check("the icon: in as נועה by itself, no tap, no join", (await userOf(ic)) === noa && joins() === joinsBefore2 && mock.db.members.length === membersBefore, String(await userOf(ic)));
    check("the icon: the hand used up", !(await handOf(icCtx)));
    check("the icon: the same phone's id as its Safari", (await mem(ic, "study-device-id")) === devSafari);
    const evIcon = eventsOf(noa).at(-1);
    check("the icon's sign-in: an iPhone, its Safari's id", evIcon?.kind === "signin" && evIcon.label === "iphone" && evIcon.device === devSafari && evIcon.id > Number(seenAll), JSON.stringify(evIcon));
    await homeReady(ic);
    await ic.waitForTimeout(800);
    check("the icon: no notice of its own sign-in", (await ic.locator(".nm-notice").count()) === 0);
    await sf.reload();
    await homeReady(sf);
    await sf.waitForTimeout(800);
    check("Safari: no notice of its own phone's icon", (await sf.locator(".nm-notice").count()) === 0);
    await shot(ic, "icon-by-itself");
    // An owner's hand: the name's lock at once (שוהם has 4826, step 8).
    const { page: so, ctx: soCtx } = await mock.open(browser, "שוהם", { ...PHONE, storage: old("שוהם"), path: "/" });
    contexts.push(soCtx);
    await homeReady(so);
    await until(async () => Boolean(await handOf(soCtx)));
    const ownerHand = (await soCtx.cookies()).filter((k) => k.name === "study-icon");
    const { page: io } = await icon(ownerHand);
    await io.locator(".nm-pad-title", { hasText: T.padTitle("שוהם") }).waitFor({ timeout: 15000 });
    check("the icon, a name with a lock: its pad at once, nothing tapped", (await io.locator(".nm-names").count()) === 0);
    await shot(io, "icon-pad");
    await typePad(io, "4826");
    await io.locator(".ph-tabs").waitFor({ timeout: 20000 });
    check("the icon: in as שוהם with the lock", (await userOf(io)) === shoham);
    // An owner's name with no lock stays closed: the names, nothing signed in.
    const keep = N.locks.get(shoham);
    N.locks.delete(shoham);
    const { page: in2, ctx: in2Ctx } = await icon(ownerHand);
    await in2.locator(".nm-names").waitFor({ timeout: 15000 });
    await in2.waitForTimeout(800);
    check("the icon, an owner with no lock: the names, the name closed, nobody in", (await in2.locator(".nm-own").count()) === 1 && (await userOf(in2)) === null && !(await handOf(in2Ctx)));
    N.locks.set(shoham, keep);
    // An icon already signed in keeps its member; the hand goes.
    const { page: in3, ctx: in3Ctx } = await icon(copied1, { who: "שוהם", storage: old("שוהם") });
    await homeReady(in3);
    await until(async () => !(await handOf(in3Ctx)));
    check("an icon already signed in: its own member, the hand gone", (await userOf(in3)) === shoham && !(await handOf(in3Ctx)));
    // Signed out in Safari: no hand there.
    const { page: so2, ctx: so2Ctx } = await mock.open(browser, null, PHONE);
    contexts.push(so2Ctx);
    await so2Ctx.addCookies(copied1);
    await so2.goto(`${mock.base}/?join=ABC123`);
    await so2.locator(".code-input").waitFor({ timeout: 15000 });
    await until(async () => !(await handOf(so2Ctx)));
    check("a browser with nobody signed in: no hand", !(await handOf(so2Ctx)));
    // Android: the installed app shares Chrome's storage, so no hand and the manifest as it is.
    const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
    const { page: an, ctx: anCtx } = await mock.open(browser, "נועה", { userAgent: ANDROID, isMobile: true, hasTouch: true, viewport: { width: 412, height: 915 }, storage: old("נועה"), path: "/" });
    contexts.push(anCtx);
    await homeReady(an);
    await an.waitForTimeout(1500);
    const anManifest = await an.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? "");
    check("Android: no hand, the app's own manifest", !(await handOf(anCtx)) && anManifest === "/manifest.webmanifest", anManifest);

    /* ── 12. Help, "איך עושים…?", the switch off, the log ── */
    await i.goto(`${mock.base}/?v=help`);
    await i.locator("main.help").waitFor({ timeout: 15000 });
    const helpRow = i.locator(".help-rows details", { has: i.locator("summary", { hasText: T.helpRow }) });
    await helpRow.waitFor({ timeout: 10000 });
    await helpRow.locator("summary").click();
    const titles = await i.locator(".help-rows summary").allInnerTexts();
    check("help: the names' row (the code's switch is off here: no code's row)", (await text(helpRow)).includes("נעילה של 4 ספרות") && !titles.includes("הקוד האישי"), titles.join(", "));
    if (flags.guide) {
      await i.getByRole("searchbox").first().fill("טלפון אחר");
      const q = i.locator(".howto-q", { hasText: "להיכנס מטלפון אחר" });
      await q.waitFor({ timeout: 10000 });
      await q.click();
      check("איך עושים…?: ״להיכנס מטלפון אחר״ by name", (await text(i.locator(".howto-a").first())).includes(T.howTo), await text(i.locator(".howto-a").first()));
    }
    // The switch off: nothing of names.
    N.switchOn = false;
    const x1 = await device(null, { path: "/?join=ABC123" });
    await x1.locator(".code-input").waitFor({ timeout: 15000 });
    await x1.waitForTimeout(600);
    check("switch off: the join screen as before", (await x1.getByRole("button", { name: T.names }).count()) === 0);
    const x2 = await device(null, { standalone: true, path: "/?join=ABC123" });
    await x2.locator(".code-input").waitFor({ timeout: 15000 });
    check("switch off: the home-screen app's join form", (await x2.locator(".nm-names").count()) === 0);
    const x3 = await device("נועה", { storage: old("נועה"), path: "/?v=me" });
    await x3.locator(".me-screen").waitFor({ timeout: 15000 });
    await x3.waitForTimeout(800);
    check("switch off: שלי without names", (await x3.locator(".nm-me-wrap").count()) === 0);
    N.switchOn = true;

    const log = N.log;
    const secrets = ["נועה", "שוהם", "ABC123", "abc123", "2580", "1357", "4826", dev1, devS, ...N.events.map((e) => e.device).filter(Boolean)];
    check("log: one line a request, step status code only", log.length > 0 && log.every((l) => LOG_LINE.test(l)), log.filter((l) => !LOG_LINE.test(l)).join(" | "));
    check("log: no name, code, lock or device id in it", !log.some((l) => secrets.some((x) => x && l.includes(x))));
    check("the handler's database calls match the SQL's signatures", N.problems.length === 0, N.problems.join(" | "));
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
