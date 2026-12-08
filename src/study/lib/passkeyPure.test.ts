import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { flagsFrom } from "./flags";
import { failText } from "./failText";
import { appTour, howTos } from "./guide";
import { helpRows } from "./helpCopy";
import { installHelp, installHowTo, passkeyEntry } from "./installCopy";
import { passkeyDevice, passkeyMethod } from "./passkeyDevice";
import { LATER_MS, laterActive, laterNow, markSaved, passkeyFailText, PK, promptDue, savedHere } from "./passkeyPure";

/* Passkeys' words and this device's memory (docs/study/passkey.md): how the
 * method is named on each platform, whether a device can save or sign in,
 * every code the endpoint or the device can end with as a line, the
 * prompt's 14 days, and the button's words quoted the same in help, the
 * guide and the install steps. With every flag off here: passkeyFlag.test.ts
 * runs with VITE_STUDY_PASSKEYS. */

const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  ipadDesktop: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  linux: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

test("the method's name by platform: Face ID on an iPhone or iPad, Touch ID on a Mac, טביעת אצבע on Android, else נעילת המסך", () => {
  assert.equal(passkeyMethod(UA.iphone, 5), "Face ID");
  assert.equal(passkeyMethod(UA.ipadDesktop, 5), "Face ID", "an iPad's Safari says Macintosh, with a touch screen");
  assert.equal(passkeyMethod(UA.ipadDesktop, 0), "Touch ID", "a Mac's Safari");
  assert.equal(passkeyMethod(UA.macChrome), "Touch ID");
  assert.equal(passkeyMethod(UA.android, 5), "טביעת אצבע");
  assert.equal(passkeyMethod(UA.windows), "נעילת המסך");
  assert.equal(passkeyMethod(UA.linux), "נעילת המסך");
  assert.equal(passkeyMethod(""), "נעילת המסך");
});

type Pkc = { isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>; getClientCapabilities?: () => Promise<Record<string, boolean>> };

/** Runs `f` with this PublicKeyCredential (undefined: none) and secure context. */
async function withDevice<T>(pkc: Pkc | undefined, secure: boolean, f: () => Promise<T>): Promise<T> {
  const g = globalThis as unknown as { PublicKeyCredential?: Pkc; isSecureContext?: boolean };
  const before = { pkc: g.PublicKeyCredential, secure: g.isSecureContext };
  g.PublicKeyCredential = pkc;
  g.isSecureContext = secure;
  try {
    return await f();
  } finally {
    g.PublicKeyCredential = before.pkc;
    g.isSecureContext = before.secure;
  }
}

test("passkeyDevice: saving needs the device's own authenticator; signing in also a phone nearby (hybrid); nothing without WebAuthn or outside a secure context", async () => {
  const iphone = { userAgent: UA.iphone, maxTouchPoints: 5 };
  const yes = async () => true;
  const no = async () => false;
  assert.deepEqual(await withDevice(undefined, true, () => passkeyDevice(iphone)), { save: false, signIn: false, label: "Face ID" }, "no PublicKeyCredential");
  assert.deepEqual(await withDevice({ isUserVerifyingPlatformAuthenticatorAvailable: yes }, true, () => passkeyDevice(iphone)), { save: true, signIn: true, label: "Face ID" });
  assert.deepEqual(await withDevice({ isUserVerifyingPlatformAuthenticatorAvailable: yes }, false, () => passkeyDevice(iphone)), { save: false, signIn: false, label: "Face ID" }, "http: no WebAuthn");
  const desktop = { userAgent: UA.windows, maxTouchPoints: 0 };
  assert.deepEqual(
    await withDevice({ isUserVerifyingPlatformAuthenticatorAvailable: no, getClientCapabilities: async () => ({ hybridTransport: true }) }, true, () => passkeyDevice(desktop)),
    { save: false, signIn: true, label: "נעילת המסך" },
    "a computer without Windows Hello: signing in with a phone, no saving",
  );
  assert.deepEqual(
    await withDevice({ isUserVerifyingPlatformAuthenticatorAvailable: no, getClientCapabilities: async () => ({ hybridTransport: false }) }, true, () => passkeyDevice(desktop)),
    { save: false, signIn: false, label: "נעילת המסך" },
  );
  assert.deepEqual(
    await withDevice({ isUserVerifyingPlatformAuthenticatorAvailable: () => Promise.reject(new Error("x")), getClientCapabilities: () => Promise.reject(new Error("x")) }, true, () => passkeyDevice(desktop)),
    { save: false, signIn: false, label: "נעילת המסך" },
    "a question that throws is a no",
  );
  assert.deepEqual(await withDevice({}, true, () => passkeyDevice(desktop)), { save: false, signIn: false, label: "נעילת המסך" }, "an old browser without the questions");
});

/** Every code /api/study/passkey answers (server/study/passkey.ts), read from its source. */
const SERVER_CODES = [...new Set([...readFileSync(join(process.cwd(), "server", "study", "passkey.ts"), "utf8").matchAll(/\b\d{3}, "([a-z][a-z -]*)"/g)].map((m) => m[1]))];
/** The client's own (lib/passkey.ts post and deviceCode). */
const CLIENT_CODES = ["network", "failed", "cancelled", "already", "unsupported"];

test("every code the endpoint or the device ends with has a Hebrew line, saving and signing in", () => {
  assert.ok(SERVER_CODES.length >= 19, `the server's codes: ${SERVER_CODES.join(", ")}`);
  for (const code of [...SERVER_CODES, ...CLIENT_CODES])
    for (const signIn of [false, true]) {
      const line = passkeyFailText(code, "Face ID", signIn);
      if (line === "") {
        assert.ok(!signIn && (code === "cancelled" || code === "unknown passkey"), `${code}: only closing the device's sheet while saving says nothing`);
        continue;
      }
      assert.match(line, /[֐-׿]/, `${code}: Hebrew`);
      assert.doesNotMatch(line, /\b(?:passkey|undefined|null|error)\b/i, `${code}: ${line}`);
    }
});

test("the lines: the miss on the join screen, already saved, the server's switch and address, too many", () => {
  assert.equal(passkeyFailText("cancelled", "Face ID", true), PK.miss, "no passkey here or closed: the browser does not tell them apart");
  assert.equal(passkeyFailText("unknown passkey", "Face ID", true), PK.miss, "removed on the server");
  assert.equal(PK.miss, "לא נמצאה כניסה שמורה? פותחים את תמצית במכשיר שבו היא נשמרה, או מבקשים עזרה ממי שפתחו את הקבוצה.");
  assert.equal(passkeyFailText("already", "Touch ID"), "הכניסה עם Touch ID כבר שמורה במכשיר הזה.");
  assert.equal(passkeyFailText("passkeys off", "Face ID", true), "כניסה עם Face ID לא זמינה כרגע. אפשר לנסות שוב מאוחר יותר.");
  assert.equal(passkeyFailText("host", "Face ID"), "כניסה עם Face ID לא זמינה בכתובת הזו.");
  assert.equal(passkeyFailText("challenge", "Face ID"), "עבר יותר מדי זמן. אפשר לנסות שוב.");
  assert.equal(passkeyFailText("too many passkeys", "Face ID"), "כבר נשמרו 20 כניסות. אפשר להסיר אותן ב״שלי״ ולשמור מחדש.");
  assert.equal(passkeyFailText("not here", "Face ID"), "אי אפשר לשמור כאן כניסה עם Face ID.");
  assert.equal(passkeyFailText("not here", "Face ID", true), failText("sign-in failed"));
  assert.equal(passkeyFailText("too many tries", "Face ID", true), failText("too many tries", "group"));
  assert.equal(passkeyFailText("network", "Face ID", true), failText("network", "group"));
  assert.equal(passkeyFailText("taken", "Face ID", true), failText("sign-in failed"));
  assert.equal(passkeyFailText("bad json", "Face ID"), failText("server"));
});

/** A Storage in memory, as the browser's localStorage. */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

test("the prompt: shown until saved on this device; ״אחר כך״ hides it for 14 days, per member", () => {
  const g = globalThis as unknown as { localStorage?: Storage };
  const before = g.localStorage;
  g.localStorage = memoryStorage();
  try {
    const now = Date.parse("2026-12-08T10:00:00Z");
    assert.equal(LATER_MS, 14 * 86_400_000);
    assert.ok(promptDue("u1", now));
    laterNow("u1", now);
    assert.ok(laterActive("u1", now + 13 * 86_400_000));
    assert.ok(!promptDue("u1", now + 13 * 86_400_000), "13 days later: still waiting");
    assert.ok(promptDue("u1", now + LATER_MS + 1), "after 14 days it comes back once");
    assert.ok(promptDue("u2", now), "another member on the same device");
    markSaved("u2", true, new Date(now));
    assert.ok(savedHere("u2"));
    assert.ok(!promptDue("u2", now + 400 * 86_400_000), "saved here: never again");
    assert.equal(g.localStorage.getItem("study-passkey-saved:u2"), "2026-12-08T10:00:00.000Z");
    markSaved("u2", false);
    assert.ok(!savedHere("u2") && promptDue("u2", now), "removed: it may ask again");
  } finally {
    g.localStorage = before;
  }
  assert.ok(promptDue("u3"), "no storage (private mode): no throw");
  assert.ok(!savedHere("u3"));
  laterNow("u3"); // no throw
  markSaved("u3"); // no throw
});

test("the join screen's words, quoted the same in help, the guide and the install steps", () => {
  for (const m of ["Face ID", "Touch ID", "טביעת אצבע", "נעילת המסך"]) {
    assert.equal(PK.signIn(m), `כבר בקבוצה? כניסה עם ${m}`);
    assert.equal(passkeyEntry(m), PK.signIn(m), "installCopy's");
    assert.equal(PK.ask(m), `לשמור כניסה עם ${m}?`);
    assert.equal(PK.on(m), `הכניסה עם ${m} שמורה`);
    assert.equal(PK.off(m), `לשמור כניסה עם ${m}`);
  }
  const f = flagsFrom({ VITE_STUDY_INSTALL: "1", VITE_STUDY_GUIDE: "1" });
  const rows = (w: { codes?: boolean; passkey?: string }) => helpRows(f, { serverWrites: true, devicePrint: false, ...w }); // the rows that show
  const titles = (w: { codes?: boolean; passkey?: string }) => rows(w).map((r) => r.title);
  // With the code alone (passkeys off, or a device that cannot save one): the code's row, as before.
  assert.ok(titles({ codes: true }).includes("הקוד האישי"));
  assert.ok(!titles({ codes: true }).some((t) => t.startsWith("כניסה עם")));
  // With passkeys: their row in the code's place, even while codes is on.
  for (const w of [{ codes: true, passkey: "Face ID" }, { codes: false, passkey: "Face ID" }]) {
    assert.ok(!titles(w).includes("הקוד האישי"), "the code's row steps aside");
    const row = rows(w).find((r) => r.title === "כניסה עם Face ID");
    assert.ok(row, "the passkey's row");
    assert.ok(row.text.includes(`״${PK.signIn("Face ID")}״`), row.text);
    assert.ok(row.text.includes("ב״שלי״"), "where to save and remove it");
  }
  const install = rows({ codes: true, passkey: "Face ID" }).find((r) => r.text.includes("באייפון"));
  assert.ok(install && install.text === installHelp(true, true) && install.text.includes(`״${PK.signIn("Face ID")}״`) && !install.text.includes("הקוד האישי"));
  assert.ok(installHelp(true, false).includes("הקוד האישי"), "the code's iPhone steps without passkeys");
  assert.ok(installHowTo(true).includes(`״${PK.signIn("Face ID")}״`) && !installHowTo(true).includes("הקוד"));
  // The guide's how-to: the passkey's way in the code's place; off with neither.
  const code = (x: { codes?: boolean; passkey?: string }) => howTos(f, x).find((h) => h.key === "code");
  assert.equal(code({}), undefined, "neither: no how-to");
  assert.ok(code({ codes: true })?.answer.includes("הקוד האישי"));
  assert.ok(code({ passkey: "Touch ID" }), "passkeys without the code");
  assert.equal(code({ codes: true, passkey: "Touch ID" })?.answer, "בכניסה ← ״כבר בקבוצה? כניסה עם Touch ID״. שומרים אותה קודם ב״שלי״, במכשיר שכבר נכנסים בו.");
  assert.ok(howTos(f, { passkey: "Face ID" }).find((h) => h.key === "install")?.answer.includes(PK.signIn("Face ID")));
  const tour = JSON.stringify(appTour(f, { codes: true, passkey: "Face ID" }));
  assert.ok(tour.includes("הכניסה עם Face ID") && !tour.includes("הקוד האישי"), "the app tour's ״שלי״");
});
