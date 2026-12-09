import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { decodeHand, encodeHand, HAND_COOKIE, handCookie, handIn, handWanted, type Hand } from "./iconHand";
import { detect, type Probe } from "./install";

/* The home-screen icon signs in by itself (lib/iconHand.ts): the cookie
 * Safari copies into an icon as it is added, and where it is written. */

const P = (ua: string, o: Partial<Probe> = {}): Probe => ({ ua, platform: "", touch: 0, standalone: false, ...o });
const UA = {
  ios26: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
  ipadOs: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15",
  crios: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  wkwebview: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  igios: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.30.109 (iPhone15,2; iOS 18_6; he_IL; he; scale=3.00; 1179x2556; 664380519)",
  android: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15",
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  macFirefox: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0",
};
const wanted = (ua: string, o: Partial<Probe> = {}) => handWanted(detect(P(ua, o)), ua);

const NOA: Hand = { code: "ABC123", name: "נועה כהן", device: "dev-0123456789abcdefABCD" };

test("the cookie's value goes back as it was: a Hebrew name with a space, the code in capitals", () => {
  assert.deepEqual(decodeHand(encodeHand(NOA)), NOA);
  assert.deepEqual(decodeHand(encodeHand({ ...NOA, code: "abc123" })), NOA);
  // Only what a cookie's value may hold: no space, comma or semicolon.
  assert.match(encodeHand(NOA), /^[A-Za-z0-9%._~!*'()-]+$/);
});

test("a value that is not one of ours, as written, is no hand", () => {
  const raw = (o: unknown) => encodeURIComponent(JSON.stringify(o));
  for (const bad of [
    "",
    null,
    undefined,
    "not json",
    "%E0%A4%A", // a broken escape
    raw(null),
    raw({ c: "ABC123", n: "נועה", d: NOA.device }), // no version
    raw({ v: 2, c: "ABC123", n: "נועה", d: NOA.device }),
    raw({ v: 1, c: "ABC12", n: "נועה", d: NOA.device }), // 5 characters
    raw({ v: 1, c: "ABC12!", n: "נועה", d: NOA.device }),
    raw({ v: 1, c: "ABC123", n: "   ", d: NOA.device }),
    raw({ v: 1, c: "ABC123", n: "א".repeat(61), d: NOA.device }),
    raw({ v: 1, c: "ABC123", n: 7, d: NOA.device }),
  ])
    assert.equal(decodeHand(bad as string), null, String(bad));
});

test("a device's id that is not one keeps the hand, without it", () => {
  const raw = (d: unknown) => encodeURIComponent(JSON.stringify({ v: 1, c: "ABC123", n: " נועה ", d }));
  assert.deepEqual(decodeHand(raw("short")), { code: "ABC123", name: "נועה", device: "" });
  assert.deepEqual(decodeHand(raw("has space in it 1234")), { code: "ABC123", name: "נועה", device: "" });
  assert.deepEqual(decodeHand(raw(undefined)), { code: "ABC123", name: "נועה", device: "" });
});

test("the hand among the page's cookies, by its name only", () => {
  const v = encodeHand(NOA);
  assert.deepEqual(handIn(`a=1; ${HAND_COOKIE}=${v}; b=2`), NOA);
  assert.deepEqual(handIn(`${HAND_COOKIE}=${v}`), NOA);
  assert.equal(handIn(`x${HAND_COOKIE}=${v}`), null);
  assert.equal(handIn(`${HAND_COOKIE}x=${v}`), null);
  assert.equal(handIn(""), null);
  assert.equal(handIn(`${HAND_COOKIE}=`), null);
});

test("the cookie's line: a week, the whole app, this site only, Secure on https", () => {
  const line = handCookie(NOA, true);
  assert.ok(line.startsWith(`${HAND_COOKIE}=${encodeHand(NOA)}; `), line);
  assert.match(line, /; Max-Age=604800; Path=\/; SameSite=Strict; Secure$/);
  assert.match(handCookie(NOA, false), /; Max-Age=604800; Path=\/; SameSite=Strict$/);
  assert.equal(handCookie(null, true), `${HAND_COOKIE}=; Max-Age=0; Path=/; SameSite=Strict; Secure`);
});

test("written where an icon gets Safari's cookies: an iPhone's or an iPad's browser, a Mac's Safari", () => {
  assert.equal(wanted(UA.ios26), true);
  assert.equal(wanted(UA.ipadOs, { platform: "MacIntel", touch: 5 }), true); // an iPad says it is a Mac
  assert.equal(wanted(UA.crios), true);
  assert.equal(wanted(UA.macSafari, { platform: "MacIntel" }), true);
});

test("never in the icon itself, another app's browser, Android or a computer's other browsers", () => {
  assert.equal(wanted(UA.ios26, { standalone: true }), false);
  assert.equal(wanted(UA.wkwebview), false);
  assert.equal(wanted(UA.igios), false);
  assert.equal(wanted(UA.android), false); // the installed app shares the browser's cookies: a sign-out would not hold
  assert.equal(wanted(UA.windows), false);
  assert.equal(wanted(UA.macChrome, { platform: "MacIntel" }), false);
  assert.equal(wanted(UA.macFirefox, { platform: "MacIntel" }), false);
});

test("the entry's gate (features/names.tsx): this cookie, and every browser a hand is written in", () => {
  const src = readFileSync(join(process.cwd(), "src", "study", "features", "names.tsx"), "utf8");
  assert.ok(src.includes(`"${HAND_COOKIE}="`), "useIconHand looks for the cookie by its name");
  const m = /\/([^/\n]+)\/\.test\(navigator\.userAgent\)/.exec(src);
  assert.ok(m, "useIconHand's coarse look at the browser");
  const gate = new RegExp(m[1]);
  // Wherever handWanted writes a hand, the gate loads the writer …
  for (const [ua, o] of [[UA.ios26], [UA.ipadOs, { platform: "MacIntel", touch: 5 }], [UA.crios], [UA.macSafari]] as Array<[string, Partial<Probe>?]>) {
    assert.ok(wanted(ua, o), ua);
    assert.ok(gate.test(ua), ua);
  }
  // … and on Android or Windows, never.
  for (const ua of [UA.android, UA.windows]) assert.ok(!gate.test(ua), ua);
});
