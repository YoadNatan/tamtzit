import assert from "node:assert/strict";
import { after, before, test } from "node:test";

/* Names with VITE_STUDY_NAMES on (docs/study/names.md): whether they are on
 * (features/names.tsx namesOn: the flag and health's "names", once a
 * session), what this session remembers of it, the signed-out lines that
 * name the join screen's way in, this device's own id and the calls'
 * refusals (lib/names.ts). The modules read Vite's import.meta.env: bundled
 * into this one file they share this module's, so the flag is set before
 * they are first evaluated (the dynamic imports in `before`). Nothing here
 * imports them statically. */

(import.meta as unknown as { env: Record<string, string> }).env = { VITE_STUDY_NAMES: "1" };

type Slot = typeof import("../features/names");
let slot: Slot;
let names: typeof import("./names");
let failText: typeof import("./failText").failText;
let personal: typeof import("./personalCode");
let flags: typeof import("./flags").flags;
let required: typeof import("./flags").REQUIRED_SCHEMA;
let JOIN_NAMES: string;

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

type G = { sessionStorage?: Storage; localStorage?: Storage; fetch: typeof fetch; window?: unknown };
const g = globalThis as unknown as G;
const saved = { session: g.sessionStorage, local: g.localStorage, fetch: g.fetch, window: g.window };
/** What /api/study/health answers next (null: 503). */
let healthReply: Record<string, unknown> | null = null;
let healthAsks = 0;
/** What /api/study/names answers next: a status and a body (a string: not JSON), or "network". */
let namesReply: { status: number; body: unknown } | "network" = { status: 200, body: {} };
const sent: unknown[] = [];
let changes = 0;

before(async () => {
  g.sessionStorage = memoryStorage();
  g.localStorage = memoryStorage();
  g.window = { dispatchEvent: (e: Event) => (e.type === "study-names-changed" && changes++, true) };
  g.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === "/api/study/health") {
      healthAsks++;
      return healthReply ? new Response(JSON.stringify(healthReply), { status: 200, headers: { "content-type": "application/json" } }) : new Response("{}", { status: 503 });
    }
    if (url === "/api/study/names") {
      sent.push(JSON.parse(String(init?.body ?? "{}")));
      if (namesReply === "network") throw new TypeError("Failed to fetch");
      const { status, body } = namesReply;
      return new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
  ({ flags, REQUIRED_SCHEMA: required } = await import("./flags"));
  ({ failText } = await import("./failText"));
  ({ JOIN_NAMES } = await import("./namesPure"));
  personal = await import("./personalCode");
  slot = await import("../features/names");
  names = await import("./names");
});
after(() => {
  g.sessionStorage = saved.session;
  g.localStorage = saved.local;
  g.fetch = saved.fetch;
  g.window = saved.window;
});

const ticks = async (n = 5) => {
  for (let i = 0; i < n; i++) await new Promise((ok) => setTimeout(ok, 0));
};

test("the flag is read: names on, and nothing else; the build asks for section I 2", () => {
  assert.equal(flags.names, true);
  assert.equal(flags.account, false);
  assert.equal(flags.today, false);
  assert.equal(required.I, 2);
});

test("namesOn: health not answering is unknown (asked again next time), meanwhile what this session heard; then health's answer, once a session", async () => {
  healthReply = null;
  assert.equal(await slot.namesOn(), false, "never heard: off");
  assert.equal(healthAsks, 1);
  assert.equal(g.localStorage!.getItem("study-device-id"), null, "no id while off");
  personal.rememberNames(true); // heard earlier this session
  assert.equal(await slot.namesOn(), true, "no answer, but heard before: on");
  assert.equal(healthAsks, 2, "asked again");
  healthReply = { ok: true, codes: false, names: true, schema: { F: 1, I: 2 } };
  assert.equal(await slot.namesOn(), true);
  assert.equal(healthAsks, 3);
  assert.equal(personal.namesKnownOn(), true, "remembered for failText");
  assert.equal(personal.codesKnownOn(), false, "one ask serves the code too");
  assert.equal(await personal.codesOn(), false);
  await slot.namesOn();
  await personal.codesOn();
  assert.equal(healthAsks, 3, "once a session");
  await ticks();
  assert.match(g.localStorage!.getItem("study-device-id") ?? "", /^[A-Za-z0-9_-]{22}$/, "on: this device's id is made");
});

test("signed out with names known: the lines name ״כבר בקבוצה? בוחרים את השם שלך״ in the code's place", () => {
  personal.rememberNames(true);
  assert.equal(failText("not signed in"), `הכניסה במכשיר הזה פגה. נכנסים שוב עם ״${JOIN_NAMES}״.`);
  assert.equal(failText("session expired", "cards"), failText("not signed in"));
  assert.equal(failText("session ended", "group"), `הכניסה במכשיר הזה נותקה. נכנסים שוב עם ״${JOIN_NAMES}״.`, "after ״לנתק״ on another device");
  assert.equal(failText("code not found"), "הקוד הזה לא נמצא. כדאי לבדוק אותו שוב, או לבקש קוד חדש ממי שפתחו את הקבוצה.", "the code's own lines stay");
  assert.equal(failText("not here", "group"), "אי אפשר לאפס את הנעילה של השם הזה.", "the opener's reset of another group's member");
  // Names off on the server (heard this session), codes on: the code's lines, as before.
  personal.rememberNames(false);
  g.sessionStorage!.setItem("study-codes-on", "1");
  assert.equal(failText("not signed in"), "הכניסה במכשיר הזה פגה. נכנסים שוב עם הקוד האישי, או מצטרפים מחדש עם קוד הקבוצה.");
  assert.equal(failText("session ended", "group"), "הכניסה במכשיר הזה נותקה. נכנסים שוב עם הקוד האישי.");
  g.sessionStorage!.removeItem("study-codes-on");
  personal.rememberNames(true);
});

test("deviceId: 22 characters, made once and kept", () => {
  const id = names.deviceId();
  assert.match(id, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(names.deviceId(), id);
  assert.equal(g.localStorage!.getItem("study-device-id"), id);
});

test("the group's names: only rows with a name; the refusals with the tries left; the network", async () => {
  namesReply = { status: 200, body: { names: [{ name: "דנה", lock: true, owner: false }, { name: "יואב", owner: true }, { bad: 1 }, null] } };
  sent.length = 0;
  assert.deepEqual(await names.listNames("ABC123"), [
    { name: "דנה", lock: true, owner: false },
    { name: "יואב", lock: false, owner: true },
  ]);
  assert.deepEqual(sent, [{ code: "ABC123" }], "only the code: no device, no lock");
  const refused = async (reply: typeof namesReply, code: string, left?: number) => {
    namesReply = reply;
    await assert.rejects(names.listNames("ABC123"), (e: unknown) => {
      assert.ok(e instanceof names.NamesError);
      assert.equal(e.message, code);
      assert.equal(e.left, left);
      return true;
    });
  };
  await refused({ status: 401, body: { error: "wrong lock", left: 2 } }, "wrong lock", 2);
  await refused({ status: 404, body: { error: "group not found" } }, "group not found");
  await refused({ status: 429, body: "<html>" }, "too many tries");
  await refused({ status: 503, body: "" }, "names off");
  await refused({ status: 500, body: {} }, "sign-in failed");
  await refused("network", "network");
  namesReply = { status: 200, body: {} };
  assert.deepEqual(await names.listNames("ABC123"), [], "no list: none");
});

test("the notices this device answered: per member, only forward, and the cards hear it", () => {
  const before = changes;
  names.markSeen("u1", 5);
  assert.equal(names.seenOf("u1"), 5);
  assert.equal(g.localStorage!.getItem("study-names-seen:u1"), "5", "api.ts PERSONAL's key: it leaves with the member");
  assert.equal(changes, before + 1);
  names.markSeen("u1", 3);
  assert.equal(names.seenOf("u1"), 5, "never back");
  assert.equal(changes, before + 1, "nothing changed, nothing said");
  assert.equal(names.seenOf("u2"), 0);
});
