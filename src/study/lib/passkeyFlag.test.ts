import assert from "node:assert/strict";
import { after, before, test } from "node:test";

/* Passkeys with VITE_STUDY_PASSKEYS on (docs/study/passkey.md): whether
 * they work here (features/passkey.tsx passkeyCan: the flag, health's
 * "passkeys", what the device can), what this session remembers of it, and
 * the signed-out lines that name the join screen's button in the code's
 * place. The modules read Vite's import.meta.env: bundled into this one
 * file they share this module's, so the flag is set before they are first
 * evaluated (the dynamic imports in `before`). Nothing here imports them
 * statically. */

(import.meta as unknown as { env: Record<string, string> }).env = { VITE_STUDY_PASSKEYS: "1" };

type Slot = typeof import("../features/passkey");
let slot: Slot;
let failText: typeof import("./failText").failText;
let personal: typeof import("./personalCode");
let flags: typeof import("./flags").flags;

/** A Storage in memory, as the browser's. */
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

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
type G = { sessionStorage?: Storage; localStorage?: Storage; fetch: typeof fetch; PublicKeyCredential?: unknown; isSecureContext?: boolean };
const g = globalThis as unknown as G;
const saved = { session: g.sessionStorage, local: g.localStorage, fetch: g.fetch, pkc: g.PublicKeyCredential, secure: g.isSecureContext, nav: Object.getOwnPropertyDescriptor(globalThis, "navigator") };
/** What /api/study/health answers next (null: 503). */
let healthReply: Record<string, unknown> | null = null;
let healthAsks = 0;

before(async () => {
  g.sessionStorage = memoryStorage();
  g.localStorage = memoryStorage();
  g.fetch = (async (input: RequestInfo | URL) => {
    if (String(input) !== "/api/study/health") throw new Error(`unexpected fetch ${String(input)}`);
    healthAsks++;
    return healthReply ? new Response(JSON.stringify(healthReply), { status: 200, headers: { "content-type": "application/json" } }) : new Response("{}", { status: 503 });
  }) as typeof fetch;
  g.PublicKeyCredential = { isUserVerifyingPlatformAuthenticatorAvailable: async () => true };
  g.isSecureContext = true;
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: IPHONE, maxTouchPoints: 5 }, configurable: true, writable: true });
  ({ flags } = await import("./flags"));
  ({ failText } = await import("./failText"));
  personal = await import("./personalCode");
  slot = await import("../features/passkey");
});
after(() => {
  g.sessionStorage = saved.session;
  g.localStorage = saved.local;
  g.fetch = saved.fetch;
  g.PublicKeyCredential = saved.pkc;
  g.isSecureContext = saved.secure;
  if (saved.nav) Object.defineProperty(globalThis, "navigator", saved.nav);
});

test("the flag is read: passkeys on, and nothing else", () => {
  assert.equal(flags.passkeys, true);
  assert.equal(flags.account, false);
  assert.equal(flags.today, false);
});

test("passkeyCan: health not answering is unknown (asked again next time), meanwhile what this session heard; then health's answer, once a session", async () => {
  healthReply = null;
  assert.deepEqual(await slot.passkeyCan(), { on: false, save: false, signIn: false, label: "" }, "never heard: off");
  assert.equal(healthAsks, 1);
  g.sessionStorage!.setItem("study-passkeys-on", "Face ID"); // heard earlier this session
  assert.deepEqual(await slot.passkeyCan(), { on: true, save: true, signIn: true, label: "Face ID" }, "no answer, but heard before: on");
  assert.equal(healthAsks, 2, "asked again");
  healthReply = { ok: true, codes: true, passkeys: true, schema: { F: 1, I: 2 } };
  const can = await slot.passkeyCan();
  assert.deepEqual(can, { on: true, save: true, signIn: true, label: "Face ID" });
  assert.equal(healthAsks, 3);
  assert.equal(personal.passkeyKnown(), "Face ID", "remembered for failText");
  assert.equal(personal.codesKnownOn(), true, "one ask serves the code too");
  assert.equal(await personal.codesOn(), true);
  await slot.passkeyCan();
  await personal.codesOn();
  assert.equal(healthAsks, 3, "once a session");
});

test("signed out with passkeys known: the line names ״כבר בקבוצה? כניסה עם …״ in the code's place", () => {
  personal.rememberPasskey("Face ID");
  assert.equal(failText("not signed in"), "הכניסה במכשיר הזה פגה. נכנסים שוב עם ״כבר בקבוצה? כניסה עם Face ID״, או מצטרפים מחדש עם קוד הקבוצה.");
  assert.equal(failText("session expired", "cards"), failText("not signed in"));
  assert.equal(failText("session ended", "group"), "הכניסה במכשיר הזה נותקה. נכנסים שוב עם ״כבר בקבוצה? כניסה עם Face ID״.");
  assert.equal(failText("code not found"), "הקוד הזה לא נמצא. כדאי לבדוק אותו שוב, או לבקש קוד חדש ממי שפתחו את הקבוצה.", "the code's own lines stay");
  // A device that cannot sign in with one (rememberPasskey("")): the code's line, as before.
  personal.rememberPasskey("");
  g.sessionStorage!.setItem("study-codes-on", "1");
  assert.equal(failText("not signed in"), "הכניסה במכשיר הזה פגה. נכנסים שוב עם הקוד האישי, או מצטרפים מחדש עם קוד הקבוצה.");
  assert.equal(failText("session ended", "group"), "הכניסה במכשיר הזה נותקה. נכנסים שוב עם הקוד האישי.");
});
