import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { beforeEach, test } from "node:test";
import names from "../../api/study/names.js";
import { deviceLabel, handleNames, MANIFEST, manifestFor, type NamesDeps } from "./names.js";

/* /api/study/names (server/study/names.ts) with injected Supabase clients:
 * study_names and study_name_signin's answers, Auth's password sign-in and
 * study_code_finish (the code's own sign-in, signInOnce). */

const KEY = "k-0123456789abcdef0123456789abcdef";
const GROUP = "ICODE1";
const LOCK = "4821";
const DEVICE = "dev-0123456789abcdef0123";
const ONE_TIME = { email: "c-0011223344556677aa@code.tamtzit.invalid", password: "ab".repeat(24) };
const SESSION = { access_token: "access.jwt.token", refresh_token: "refresh-token-1", expires_at: 1_900_000_000, user: { id: "u-ori" } };
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

type RpcAnswer = { data: unknown; error: { code?: string; message?: string } | null };
let answers: RpcAnswer[];
let signIns: Array<{ data: { session: unknown }; error: { code?: string; status?: number; message: string } | null }>;
let finishAnswer: RpcAnswer | "throw";
let calls: Array<{ what: string; args?: unknown; token?: string }>;
let logs: string[];

const deps = (): NamesDeps => ({
  server: () =>
    ({
      rpc: async (fn: string, args: unknown) => {
        calls.push({ what: fn, args });
        return answers.shift() ?? { data: { error: "group not found" }, error: null };
      },
      auth: {
        signInWithPassword: async (creds: unknown) => {
          calls.push({ what: "signIn", args: creds });
          return signIns.shift() ?? { data: { session: SESSION }, error: null };
        },
      },
    }) as unknown as ReturnType<NamesDeps["server"]>,
  as: (token) =>
    ({
      rpc: async (fn: string) => {
        calls.push({ what: fn, token });
        if (finishAnswer === "throw") throw new Error("fetch failed");
        return finishAnswer;
      },
    }) as unknown as ReturnType<NamesDeps["as"]>,
  log: (line) => logs.push(line),
});

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://x/api/study/names", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const signin = (extra: Record<string, unknown> = {}) => ({ code: GROUP, name: "אורי", lock: LOCK, device: DEVICE, ...extra });
const SIGNED = { ...ONE_TIME, event: 41 };

beforeEach(() => {
  process.env.STUDY_WORKER_KEY = KEY;
  process.env.VITE_STUDY_NAMES = "1";
  answers = [];
  signIns = [];
  finishAnswer = { data: null, error: null };
  calls = [];
  logs = [];
});

test("the kind of device, from its User-Agent (an iPad's Safari says Macintosh: the page's touch tells)", () => {
  assert.equal(deviceLabel(IPHONE), "iphone");
  assert.equal(deviceLabel("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), "ipad");
  assert.equal(deviceLabel("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15"), "mac");
  assert.equal(deviceLabel("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", true), "ipad");
  assert.equal(deviceLabel("Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36"), "android");
  assert.equal(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), "windows");
  assert.equal(deviceLabel("Mozilla/5.0 (X11; Linux x86_64)"), "computer");
  assert.equal(deviceLabel(""), "");
  assert.equal(deviceLabel("curl/8.0"), "");
});

test("the manifest: public/manifest.webmanifest as it is, but for start_url; the same id, so the same app", async () => {
  const file = JSON.parse(readFileSync(join(process.cwd(), "public", "manifest.webmanifest"), "utf8")) as Record<string, unknown>;
  assert.deepEqual(JSON.parse(JSON.stringify(MANIFEST)), file, "names.ts's copy is the file: change both");
  const res = await handleNames(new Request("http://x/api/study/names?manifest=icode1"), deps());
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /^application\/manifest\+json/);
  const body = (await res.json()) as Record<string, unknown>;
  assert.deepEqual(body, { ...file, start_url: "/?join=ICODE1" });
  assert.equal(body.id, "/");
  assert.deepEqual(manifestFor("abc234").start_url, "/?join=ABC234");
  for (const bad of ["", "ICODE", "ICODE12", "ICO DE", "<b>x</b>", "ICODE1&x=1"]) {
    const r = await handleNames(new Request(`http://x/api/study/names?manifest=${encodeURIComponent(bad)}`), deps());
    assert.equal(r.status, 400, bad);
  }
  assert.equal((await handleNames(new Request("http://x/api/study/names"), deps())).status, 400);
  assert.equal(calls.length, 0, "the manifest asks the database nothing");
});

test("the names: the invite code with the key and the address; each name with its lock and owner flags only", async () => {
  answers = [{ data: { names: [{ name: "פותחת", lock: true, owner: true, extra: "x" }, { name: "אורי", lock: false, owner: false }, { nope: 1 }] }, error: null }];
  const res = await handleNames(post({ code: " icode1 " }, { "x-real-ip": "9.9.9.9", "x-forwarded-for": "6.6.6.6" }), deps());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), { names: [{ name: "פותחת", lock: true, owner: true }, { name: "אורי", lock: false, owner: false }] });
  assert.deepEqual(calls, [{ what: "study_names", args: { p_code: " icode1 ", p_ip: "9.9.9.9", p_key: KEY } }]);
  assert.deepEqual(logs, ["study names: list 200 ok"]);
});

test("the names' refusals map to statuses", async () => {
  const cases: Array<[RpcAnswer, number, string]> = [
    [{ data: { error: "group not found" }, error: null }, 404, "group not found"],
    [{ data: { error: "too many tries" }, error: null }, 429, "too many tries"],
    [{ data: { error: "names off" }, error: null }, 503, "names off"],
    [{ data: null, error: { code: "PGRST202", message: "Could not find the function public.study_names" } }, 503, "names off"],
    [{ data: null, error: { code: "P0001", message: "forbidden" } }, 500, "forbidden"],
    [{ data: null, error: { code: "57014", message: "canceling statement" } }, 500, "server"],
    [{ data: { surprise: true }, error: null }, 500, "server"],
  ];
  for (const [answer, status, error] of cases) {
    answers = [answer];
    const res = await handleNames(post({ code: GROUP }), deps());
    assert.equal(res.status, status, error);
    assert.deepEqual(await res.json(), { error });
  }
});

test("a sign-in by name: the name, lock, device and its kind to the SQL; the code's sign-in; finish as the new session; the session and the notice's id out", async () => {
  answers = [{ data: SIGNED, error: null }];
  const res = await handleNames(post(signin({ touch: false }), { "x-real-ip": "9.9.9.9", "user-agent": IPHONE }), deps());
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    access_token: SESSION.access_token,
    refresh_token: SESSION.refresh_token,
    expires_at: SESSION.expires_at,
    user_id: "u-ori",
    event: 41,
  });
  assert.deepEqual(calls, [
    { what: "study_name_signin", args: { p_code: GROUP, p_name: "אורי", p_lock: LOCK, p_device: DEVICE, p_label: "iphone", p_ip: "9.9.9.9", p_key: KEY } },
    { what: "signIn", args: ONE_TIME },
    { what: "study_code_finish", token: SESSION.access_token },
  ]);
  // No lock and no device: null and "" (the SQL keeps "" for a device of another shape too).
  answers = [{ data: SIGNED, error: null }];
  calls = [];
  await handleNames(post({ code: GROUP, name: "אורי" }), deps());
  assert.deepEqual(calls[0].args, { p_code: GROUP, p_name: "אורי", p_lock: null, p_device: "", p_label: "", p_ip: "", p_key: KEY });
});

test("the sign-in's refusals map to statuses, and none reaches Auth", async () => {
  const cases: Array<[RpcAnswer, number, Record<string, unknown>]> = [
    [{ data: { error: "lock needed" }, error: null }, 401, { error: "lock needed" }],
    [{ data: { error: "wrong lock", left: 3 }, error: null }, 401, { error: "wrong lock", left: 3 }],
    [{ data: { error: "held" }, error: null }, 429, { error: "held" }],
    [{ data: { error: "too many tries" }, error: null }, 429, { error: "too many tries" }],
    [{ data: { error: "owner needs lock" }, error: null }, 403, { error: "owner needs lock" }],
    [{ data: { error: "not here" }, error: null }, 403, { error: "not here" }],
    [{ data: { error: "name not found" }, error: null }, 404, { error: "name not found" }],
    [{ data: { error: "group not found" }, error: null }, 404, { error: "group not found" }],
    [{ data: { error: "names off" }, error: null }, 503, { error: "names off" }],
    [{ data: null, error: { code: "PGRST202", message: "Could not find the function" } }, 503, { error: "names off" }],
    [{ data: { event: 1 }, error: null }, 500, { error: "server" }],
  ];
  for (const [answer, status, body] of cases) {
    answers = [answer];
    calls = [];
    const res = await handleNames(post(signin()), deps());
    assert.equal(res.status, status, JSON.stringify(body));
    assert.deepEqual(await res.json(), body);
    assert.equal(calls.filter((c) => c.what === "signIn").length, 0);
  }
});

test("bad requests: 400 for no code or name, an overlong one, a bad lock or device, bad JSON; 405; 413 over 4 KB; 415 for a body not sent as JSON", async () => {
  for (const body of [{}, { code: "" }, { code: "  " }, { code: 5 }, { code: "x".repeat(201) }, "{", signin({ name: "" }), signin({ name: 7 }),
    signin({ name: "א".repeat(121) }), signin({ lock: 1234 }), signin({ lock: "123456789" }), signin({ device: "d".repeat(65) }), signin({ device: 5 })]) {
    const res = await handleNames(post(body), deps());
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal((await handleNames(new Request("http://x/api/study/names", { method: "PUT" }), deps())).status, 405);
  assert.equal((await handleNames(post({ code: GROUP, pad: "x".repeat(5000) }), deps())).status, 413);
  for (const type of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x", ""]) {
    const res = await handleNames(new Request("http://x/api/study/names", { method: "POST", headers: type ? { "content-type": type } : {}, body: JSON.stringify(signin()) }), deps());
    assert.equal(res.status, 415, type);
    assert.deepEqual(await res.json(), { error: "json only" });
  }
  assert.equal(calls.length, 0, "no RPC, so no try is counted");
});

test("another device took the one-time password in between: one more round, then the session; twice: 502", async () => {
  answers = [{ data: SIGNED, error: null }, { data: { ...SIGNED, password: "cd".repeat(24), event: 42 }, error: null }];
  signIns = [{ data: { session: null }, error: { code: "invalid_credentials", status: 400, message: "Invalid login credentials" } }];
  const res = await handleNames(post(signin()), deps());
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as { event: number }).event, 42, "the later notice's id: the new device skips both");
  assert.equal(calls.filter((c) => c.what === "study_name_signin").length, 2);
  const bad = { data: { session: null }, error: { code: "invalid_credentials", status: 400, message: "Invalid login credentials" } };
  answers = [{ data: SIGNED, error: null }, { data: SIGNED, error: null }, { data: SIGNED, error: null }];
  signIns = [bad, bad, bad];
  calls = [];
  const res2 = await handleNames(post(signin()), deps());
  assert.deepEqual([res2.status, await res2.json()], [502, { error: "sign-in failed" }]);
  assert.equal(calls.filter((c) => c.what === "study_name_signin").length, 2);
});

test("Auth's email sign-in off: 503 names off; Auth's own limit: 429; finish failing is only logged", async () => {
  answers = [{ data: SIGNED, error: null }];
  signIns = [{ data: { session: null }, error: { code: "email_provider_disabled", status: 400, message: "Email logins are disabled" } }];
  let res = await handleNames(post(signin()), deps());
  assert.deepEqual([res.status, await res.json()], [503, { error: "names off" }]);
  answers = [{ data: SIGNED, error: null }];
  signIns = [{ data: { session: null }, error: { code: "over_request_rate_limit", status: 429, message: "Request rate limit reached" } }];
  res = await handleNames(post(signin()), deps());
  assert.deepEqual([res.status, await res.json()], [429, { error: "too many tries" }]);
  answers = [{ data: SIGNED, error: null }];
  finishAnswer = "throw";
  res = await handleNames(post(signin()), deps());
  assert.equal(res.status, 200);
  assert.ok(logs.includes("study names: finish failed network"));
});

test("nothing secret is logged: not the invite code, a name, a lock, the device's id, the one-time values or the tokens", async () => {
  const seen: string[] = [];
  const orig = { error: console.error, log: console.log, warn: console.warn };
  console.error = (...a: unknown[]) => void seen.push(a.map(String).join(" "));
  console.log = console.error;
  console.warn = console.error;
  try {
    const viaConsole: NamesDeps = { ...deps(), log: (line) => console.error(line) };
    answers = [{ data: { names: [{ name: "אורי", lock: true, owner: false }] }, error: null }];
    await handleNames(post({ code: GROUP }), viaConsole);
    answers = [{ data: SIGNED, error: null }, { data: SIGNED, error: null }];
    signIns = [{ data: { session: null }, error: { code: "invalid_credentials", status: 400, message: "Invalid login credentials" } }];
    finishAnswer = { data: null, error: { code: "PGRST301", message: "JWT expired" } };
    await handleNames(post(signin()), viaConsole);
    answers = [{ data: { error: "wrong lock", left: 2 }, error: null }];
    await handleNames(post(signin({ lock: "9137" })), viaConsole);
    answers = [{ data: null, error: { code: "P0001", message: "forbidden" } }];
    await handleNames(post(signin()), viaConsole);
    await handleNames(new Request(`http://x/api/study/names?manifest=${GROUP}`), viaConsole);
  } finally {
    Object.assign(console, orig);
  }
  assert.ok(seen.length >= 5);
  const all = seen.join("\n") + logs.join("\n");
  for (const secret of [GROUP, "אורי", LOCK, "9137", DEVICE, ONE_TIME.email, ONE_TIME.password, SESSION.access_token, SESSION.refresh_token, KEY])
    assert.ok(!all.includes(secret), `the log has ${secret}`);
  assert.ok(seen.every((l) => /^study names: /.test(l)), seen.join("\n"));
});

test("a deployment without VITE_STUDY_NAMES: 503 names off, for the list, a sign-in and the manifest, and nothing asked", async () => {
  delete process.env.VITE_STUDY_NAMES;
  for (const req of [post({ code: GROUP }), post(signin()), new Request(`http://x/api/study/names?manifest=${GROUP}`)]) {
    const res = await handleNames(req, deps());
    assert.deepEqual([res.status, await res.json()], [503, { error: "names off" }]);
  }
  assert.equal(calls.length, 0);
  assert.equal(signIns.length, 0);
  assert.deepEqual(logs, ["study names: - 503 names off", "study names: - 503 names off", "study names: - 503 names off"]);
});

test("no server key on Vercel: 500, and no RPC", async () => {
  delete process.env.STUDY_WORKER_KEY;
  const res = await handleNames(post(signin()), deps());
  assert.deepEqual([res.status, await res.json()], [500, { error: "server" }]);
  assert.equal(calls.length, 0);
});

test("the function itself, with the real Supabase clients, against a local PostgREST and Auth", async () => {
  const seen: Array<{ path: string; auth: string; apikey: string; body: string }> = [];
  const readAll = (req: IncomingMessage) =>
    new Promise<string>((ok) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
    });
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    const body = await readAll(req);
    seen.push({ path: url.pathname + url.search, auth: String(req.headers.authorization ?? ""), apikey: String(req.headers.apikey ?? ""), body });
    const send = (status: number, b: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(b));
    };
    if (url.pathname === "/rest/v1/rpc/study_names") return send(200, { names: [{ name: "אורי", lock: true, owner: false }] });
    if (url.pathname === "/rest/v1/rpc/study_name_signin") return send(200, SIGNED);
    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      const c = JSON.parse(body) as { email: string; password: string };
      if (c.email !== ONE_TIME.email || c.password !== ONE_TIME.password) return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      return send(200, { access_token: SESSION.access_token, refresh_token: SESSION.refresh_token, expires_in: 3600, expires_at: SESSION.expires_at, token_type: "bearer", user: { id: "u-ori", aud: "authenticated", is_anonymous: true } });
    }
    if (url.pathname === "/rest/v1/rpc/study_code_finish") return send(200, null);
    send(404, { message: "unmocked" });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", () => ok()));
  const saved = { ...process.env };
  try {
    delete process.env.VITE_STUDY_SUPABASE_URL;
    delete process.env.VITE_STUDY_SUPABASE_ANON_KEY;
    process.env.VITE_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    process.env.VITE_SUPABASE_ANON_KEY = "anon-key";
    const quiet = console.error;
    console.error = () => {};
    let list: Response;
    let res: Response;
    try {
      list = await names.fetch(post({ code: GROUP }, { "x-real-ip": "9.9.9.9" }));
      res = await names.fetch(post(signin(), { "x-real-ip": "9.9.9.9", "user-agent": IPHONE }));
    } finally {
      console.error = quiet;
    }
    assert.deepEqual([list.status, await list.json()], [200, { names: [{ name: "אורי", lock: true, owner: false }] }]);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { access_token: SESSION.access_token, refresh_token: SESSION.refresh_token, expires_at: SESSION.expires_at, user_id: "u-ori", event: 41 });
    assert.deepEqual(seen.map((s) => s.path), [
      "/rest/v1/rpc/study_names",
      "/rest/v1/rpc/study_name_signin",
      "/auth/v1/token?grant_type=password",
      "/rest/v1/rpc/study_code_finish",
    ]);
    assert.deepEqual(JSON.parse(seen[0].body), { p_code: GROUP, p_ip: "9.9.9.9", p_key: KEY });
    assert.deepEqual(JSON.parse(seen[1].body), { p_code: GROUP, p_name: "אורי", p_lock: LOCK, p_device: DEVICE, p_label: "iphone", p_ip: "9.9.9.9", p_key: KEY });
    assert.equal(seen[3].auth, `Bearer ${SESSION.access_token}`, "finish runs as the new session");
    assert.ok(seen.every((s) => s.apikey === "anon-key"));
  } finally {
    process.env = saved;
    server.close();
  }
});
