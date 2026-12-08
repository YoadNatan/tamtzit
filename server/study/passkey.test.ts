import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign as cryptoSign, type KeyObject } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { beforeEach, test } from "node:test";
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL, isoCBOR } from "@simplewebauthn/server/helpers";
import passkeyFn from "../../api/study/passkey.js";
import { answerChallenge, handlePasskey, passkeyHosts, PRODUCTION_HOST, rpFor, type PasskeyDeps, type Rp } from "./passkey.js";

/* /api/study/passkey (server/study/passkey.ts): real WebAuthn answers from a
 * software authenticator (P-256, as a phone's), checked by the real
 * @simplewebauthn/server; the database is a small stand-in for section I 2's
 * RPCs (the SQL's own checks are in supabase/tests/study.sql, I20-I29). */

const KEY = "k-0123456789abcdef0123456789abcdef";
const HOST = PRODUCTION_HOST;
const RP: Rp = { id: HOST, origin: `https://${HOST}` };
const URL_ = `https://${HOST}/api/study/passkey`;

/* ── A software authenticator ── */
const sha256 = (b: Uint8Array) => new Uint8Array(createHash("sha256").update(b).digest());
const utf8 = (s: string) => new TextEncoder().encode(s);
const b64 = (u: Uint8Array) => isoBase64URL.fromBuffer(u);
const u32 = (n: number) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

type Cred = { id: Uint8Array; key: KeyObject; rpId: string; user: Uint8Array; counter: number };

/** counterStep 0: a passkey that syncs between devices (its counter stays 0). */
class SoftAuthenticator {
  creds: Cred[] = [];
  constructor(private readonly counterStep = 1) {}

  create(o: PublicKeyCredentialCreationOptionsJSON, origin: string, over: { rpId?: string } = {}): RegistrationResponseJSON {
    const rpId = over.rpId ?? o.rp.id ?? "";
    const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const jwk = publicKey.export({ format: "jwk" }) as { x: string; y: string };
    const cose = isoCBOR.encode(
      new Map<number, number | Uint8Array>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, isoBase64URL.toBuffer(jwk.x)],
        [-3, isoBase64URL.toBuffer(jwk.y)],
      ]) as never,
    );
    const id = crypto.getRandomValues(new Uint8Array(16));
    const counter = this.counterStep === 0 ? 0 : 1;
    const flags = 0x01 | 0x04 | 0x40; // user present, user verified, attested credential data
    const authData = concat(sha256(utf8(rpId)), new Uint8Array([flags]), u32(counter), new Uint8Array(16), new Uint8Array([0, id.length]), id, cose);
    const clientData = utf8(JSON.stringify({ type: "webauthn.create", challenge: o.challenge, origin, crossOrigin: false }));
    const attestation = isoCBOR.encode(
      new Map<string, unknown>([
        ["fmt", "none"],
        ["attStmt", new Map()],
        ["authData", authData],
      ]) as never,
    );
    this.creds.push({ id, key: privateKey, rpId: o.rp.id ?? "", user: isoBase64URL.toBuffer(o.user.id), counter });
    return {
      id: b64(id),
      rawId: b64(id),
      type: "public-key",
      response: { clientDataJSON: b64(clientData), attestationObject: b64(attestation), transports: ["internal", "hybrid"] },
      clientExtensionResults: {},
      authenticatorAttachment: "platform",
    };
  }

  get(
    o: PublicKeyCredentialRequestOptionsJSON,
    origin: string,
    over: { rpId?: string; counter?: number; cred?: Cred; userHandle?: Uint8Array | null } = {},
  ): AuthenticationResponseJSON {
    const c = over.cred ?? this.creds.find((x) => x.rpId === o.rpId) ?? this.creds[0];
    if (over.counter !== undefined) c.counter = over.counter;
    else c.counter += this.counterStep;
    const authData = concat(sha256(utf8(over.rpId ?? o.rpId ?? "")), new Uint8Array([0x01 | 0x04]), u32(c.counter));
    const clientData = utf8(JSON.stringify({ type: "webauthn.get", challenge: o.challenge, origin, crossOrigin: false }));
    const signature = new Uint8Array(cryptoSign("sha256", concat(authData, sha256(clientData)), c.key));
    const user = over.userHandle === undefined ? c.user : over.userHandle;
    return {
      id: b64(c.id),
      rawId: b64(c.id),
      type: "public-key",
      response: {
        clientDataJSON: b64(clientData),
        authenticatorData: b64(authData),
        signature: b64(signature),
        ...(user ? { userHandle: b64(user) } : {}),
      },
      clientExtensionResults: {},
      authenticatorAttachment: "platform",
    };
  }
}

/* ── A stand-in for section I 2's RPCs and Auth's password sign-in ── */
type RpcAnswer = { data: unknown; error: { code?: string; message?: string } | null };
type Try = { id: number; ok: boolean; cred: string; at: number };

class FakeDb {
  clock = 0;
  on = true;
  members = new Map<string, string>([
    ["u-dana", "דנה"],
    ["u-ori", "אורי"],
  ]);
  liveSessions = new Set(["s-dana", "s-ori"]);
  handles = new Map<string, Uint8Array>();
  passkeys = new Map<string, { user: string; rp: string; key: string; counter: number; transports: string[] }>();
  challenges = new Map<string, { kind: string; user: string | null; rp: string; until: number }>();
  tries: Try[] = [];
  once = new Map<string, { email: string; password: string }>();
  calls: Array<{ fn: string; args: Record<string, unknown>; as: string | null }> = [];
  /** A one-shot answer in place of the next call to a function. */
  override = new Map<string, RpcAnswer>();
  /** Members' tokens: "t-dana" → u-dana (session s-dana); new sessions are added as they are made. */
  tokens = new Map<string, { user: string; session: string }>([
    ["t-dana", { user: "u-dana", session: "s-dana" }],
    ["t-ori", { user: "u-ori", session: "s-ori" }],
  ]);
  private n = 0;

  rpc(fn: string, args: Record<string, unknown>, token: string | null): RpcAnswer {
    this.calls.push({ fn, args, as: token });
    const o = this.override.get(fn);
    if (o) {
      this.override.delete(fn);
      return o;
    }
    const ok = (data: unknown): RpcAnswer => ({ data, error: null });
    const err = (e: string) => ok({ error: e });
    const who = token ? this.tokens.get(token) : undefined;
    if (fn === "study_code_finish") return ok(null);
    if (args.p_key !== KEY) return { data: null, error: { code: "P0001", message: "forbidden" } };
    const member = () => {
      if (!who) return "not signed in";
      if (!this.liveSessions.has(who.session)) return "session ended";
      if (!this.on) return "passkeys off";
      if (!this.members.has(who.user)) return "not here";
      return null;
    };
    const take = (kind: string, user: string | null) => {
      const t: Try = { id: ++this.n, ok: false, cred: String(args.p_id), at: this.clock };
      this.tries.push(t);
      const c = this.challenges.get(String(args.p_challenge));
      if (c && c.kind === kind && (kind === "signin" || c.user === user)) this.challenges.delete(String(args.p_challenge));
      if (!c || c.kind !== kind || (kind === "register" && c.user !== user) || c.rp !== args.p_rp_id || c.until < this.clock) return null;
      return t;
    };
    const fresh = (id: unknown, cred: unknown) => this.tries.find((t) => t.id === id && !t.ok && t.cred === cred && this.clock - t.at <= 300_000);
    switch (fn) {
      case "study_passkey_register_options": {
        const e = member();
        if (e) return err(e);
        if (!/^[A-Za-z0-9_-]{43}$/.test(String(args.p_challenge))) return err("bad request");
        const me = who!.user;
        if (!this.handles.has(me)) this.handles.set(me, crypto.getRandomValues(new Uint8Array(32)));
        this.challenges.set(String(args.p_challenge), { kind: "register", user: me, rp: String(args.p_rp_id), until: this.clock + 300_000 });
        const exclude = [...this.passkeys.entries()].filter(([, p]) => p.user === me && p.rp === args.p_rp_id).map(([id, p]) => ({ id, transports: p.transports }));
        return ok({ handle: Buffer.from(this.handles.get(me)!).toString("hex"), name: this.members.get(me), exclude });
      }
      case "study_passkey_register_take": {
        const e = member();
        if (e) return err(e);
        const t = take("register", who!.user);
        return t ? ok({ try: t.id }) : err("challenge");
      }
      case "study_passkey_register_save": {
        const e = member();
        if (e) return err(e);
        const t = fresh(args.p_try, args.p_id);
        if (!t) return err("challenge");
        t.ok = true;
        const had = this.passkeys.get(String(args.p_id));
        if (had && had.user !== who!.user) return err("taken");
        if (!had)
          this.passkeys.set(String(args.p_id), {
            user: who!.user,
            rp: String(args.p_rp_id),
            key: String(args.p_public_key),
            counter: Number(args.p_counter),
            transports: (args.p_transports as string[]) ?? [],
          });
        return ok({ ok: true, count: [...this.passkeys.values()].filter((p) => p.user === who!.user).length });
      }
      case "study_passkey_signin_options":
        if (!this.on) return err("passkeys off");
        this.challenges.set(String(args.p_challenge), { kind: "signin", user: null, rp: String(args.p_rp_id), until: this.clock + 300_000 });
        return ok({ ok: true });
      case "study_passkey_signin_take": {
        if (!this.on) return err("passkeys off");
        const t = take("signin", null);
        if (!t) return err("challenge");
        const p = this.passkeys.get(String(args.p_id));
        if (!p || p.rp !== args.p_rp_id || !this.members.has(p.user)) return err("unknown passkey");
        return ok({ try: t.id, handle: Buffer.from(this.handles.get(p.user)!).toString("hex"), public_key: p.key, counter: p.counter, transports: p.transports });
      }
      case "study_passkey_signin": {
        if (!this.on) return err("passkeys off");
        const t = fresh(args.p_try, args.p_id);
        if (!t) return err("challenge");
        const p = this.passkeys.get(String(args.p_id));
        if (!p) return err("unknown passkey");
        const c = Number(args.p_counter);
        if ((c > 0 || p.counter > 0) && c <= p.counter) return err("counter");
        p.counter = c;
        t.ok = true;
        const v = { email: `c-${++this.n}@code.tamtzit.invalid`, password: `pw-${this.n}-${"x".repeat(40)}` };
        this.once.set(p.user, v);
        return ok(v);
      }
    }
    return { data: null, error: { code: "PGRST202", message: `no function ${fn}` } };
  }

  signIn(email: string, password: string) {
    const hit = [...this.once.entries()].find(([, v]) => v.email === email && v.password === password);
    if (!hit) return { data: { session: null }, error: { code: "invalid_credentials", status: 400, message: "Invalid login credentials" } };
    this.once.delete(hit[0]);
    const n = ++this.n;
    const s = { access_token: `at-${hit[0]}-${n}`, refresh_token: `rt-${hit[0]}-${n}`, expires_at: 1_900_000_000, user: { id: hit[0] } };
    this.tokens.set(s.access_token, { user: hit[0], session: `s-new-${n}` });
    this.liveSessions.add(`s-new-${n}`);
    return { data: { session: s }, error: null };
  }
}

let db: FakeDb;
let logs: string[];
let signIns: Array<{ data: { session: unknown }; error: { code?: string; status?: number; message: string } | null }>;

const deps = (rp: Rp | null = RP): PasskeyDeps => ({
  server: () =>
    ({
      rpc: async (fn: string, args: Record<string, unknown>) => db.rpc(fn, args, null),
      auth: {
        signInWithPassword: async ({ email, password }: { email: string; password: string }) => signIns.shift() ?? db.signIn(email, password),
      },
    }) as unknown as ReturnType<PasskeyDeps["server"]>,
  as: (token) => ({ rpc: async (fn: string, args: Record<string, unknown>) => db.rpc(fn, args ?? {}, token) }) as unknown as ReturnType<PasskeyDeps["as"]>,
  rp: () => rp,
  log: (line) => logs.push(line),
});

const post = (body: unknown, headers: Record<string, string> = {}, url = URL_) =>
  new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": "9.9.9.9", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const as = (token: string) => ({ authorization: `Bearer ${token}` });

async function call(body: unknown, headers: Record<string, string> = {}, d: PasskeyDeps = deps()) {
  const res = await handlePasskey(post(body, headers), d);
  return { status: res.status, body: (await res.json()) as Record<string, any> };
}

/** Saves a passkey for the token's member with the authenticator; the answer's status and body. */
async function save(auth: SoftAuthenticator, token = "t-dana", origin = RP.origin, over: { rpId?: string } = {}) {
  const o = await call({ step: "register-options" }, as(token));
  assert.equal(o.status, 200, JSON.stringify(o.body));
  const response = auth.create(o.body.options, origin, over);
  return call({ step: "register", response }, as(token));
}

/** A sign-in with the authenticator: options, then its answer. */
async function signin(auth: SoftAuthenticator, over: Parameters<SoftAuthenticator["get"]>[2] = {}, origin = RP.origin) {
  const o = await call({ step: "signin-options" });
  assert.equal(o.status, 200, JSON.stringify(o.body));
  const response = auth.get(o.body.options, origin, over);
  return { ...(await call({ step: "signin", response })), response, options: o.body.options };
}

beforeEach(() => {
  process.env.STUDY_WORKER_KEY = KEY;
  db = new FakeDb();
  logs = [];
  signIns = [];
});

test("the hosts: production, Vercel's production URL and this deployment's own *.vercel.app names; nothing else", () => {
  const hosts = passkeyHosts({
    VERCEL_PROJECT_PRODUCTION_URL: "tamtzit-app.vercel.app",
    VERCEL_URL: "tamtzit-app-abc123-team.vercel.app",
    VERCEL_BRANCH_URL: "https://tamtzit-app-git-dev-team.vercel.app/",
  });
  assert.deepEqual(hosts.sort(), ["tamtzit-app-abc123-team.vercel.app", "tamtzit-app-git-dev-team.vercel.app", "tamtzit-app.vercel.app"]);
  assert.deepEqual(passkeyHosts({}), [PRODUCTION_HOST], "the production host even without Vercel's names");
  assert.deepEqual(passkeyHosts({ VERCEL_URL: "evil.example.com", VERCEL_BRANCH_URL: "x.vercel.app.evil.com" }), [PRODUCTION_HOST], "only *.vercel.app names besides production");
  assert.deepEqual(rpFor(`https://${HOST}/api/study/passkey`, hosts), RP);
  assert.deepEqual(rpFor("https://tamtzit-app-git-dev-team.vercel.app/api/study/passkey", hosts), {
    id: "tamtzit-app-git-dev-team.vercel.app",
    origin: "https://tamtzit-app-git-dev-team.vercel.app",
  });
  assert.equal(rpFor("https://other-app.vercel.app/api/study/passkey", hosts), null, "another project's host");
  assert.equal(rpFor(`https://${HOST}:8443/api/study/passkey`, hosts), null, "a port");
  assert.equal(rpFor("not a url", hosts), null);
});

test("saving: options with the member's handle and name, residentKey required, userVerification preferred, the device's own authenticator, no attestation", async () => {
  const o = await call({ step: "register-options" }, as("t-dana"));
  assert.equal(o.status, 200);
  const opt = o.body.options as PublicKeyCredentialCreationOptionsJSON;
  assert.deepEqual(opt.rp, { name: "תמצית", id: HOST });
  assert.equal(opt.user.name, "דנה");
  assert.equal(opt.user.displayName, "דנה");
  assert.equal(opt.user.id, isoBase64URL.fromBuffer(db.handles.get("u-dana")!), "user.id is the member's random handle");
  assert.notEqual(opt.user.id, isoBase64URL.fromUTF8String("u-dana"), "never the auth id");
  assert.equal(opt.authenticatorSelection?.residentKey, "required");
  assert.equal(opt.authenticatorSelection?.requireResidentKey, true);
  assert.equal(opt.authenticatorSelection?.userVerification, "preferred");
  assert.equal(opt.authenticatorSelection?.authenticatorAttachment, "platform");
  assert.deepEqual(opt.hints, ["client-device"]);
  assert.equal(opt.attestation, "none");
  assert.deepEqual(opt.excludeCredentials, []);
  assert.deepEqual(opt.pubKeyCredParams.map((p) => p.alg), [-8, -7, -257]);
  assert.match(opt.challenge, /^[A-Za-z0-9_-]{43}$/, "32 random bytes");
  const rpc = db.calls.find((c) => c.fn === "study_passkey_register_options")!;
  assert.deepEqual(rpc.args, { p_challenge: opt.challenge, p_rp_id: HOST, p_ip: "9.9.9.9", p_key: KEY }, "the challenge is the one the database keeps");
  assert.equal(rpc.as, "t-dana", "as the member");
  // Once saved, the next options exclude it.
  const auth = new SoftAuthenticator();
  assert.equal((await save(auth)).status, 200);
  const again = await call({ step: "register-options" }, as("t-dana"));
  assert.deepEqual(again.body.options.excludeCredentials, [{ id: b64(auth.creds[0].id), type: "public-key", transports: ["internal", "hybrid"] }]);
  assert.equal(again.body.options.user.id, opt.user.id, "the same handle every time");
});

test("a good registration, then a good sign-in: the same member's session, finished as the new session", async () => {
  const auth = new SoftAuthenticator();
  const saved = await save(auth);
  assert.deepEqual([saved.status, saved.body], [200, { ok: true, count: 1 }]);
  const kept = db.passkeys.get(b64(auth.creds[0].id))!;
  assert.equal(kept.user, "u-dana");
  assert.equal(kept.rp, HOST);
  assert.equal(kept.counter, 1);
  assert.deepEqual(kept.transports, ["internal", "hybrid"]);
  assert.match(kept.key, /^a5010203262001215820[0-9a-f]{64}225820[0-9a-f]{64}$/, "the COSE public key, as hex");

  const s = await signin(auth);
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.deepEqual(Object.keys(s.body).sort(), ["access_token", "expires_at", "refresh_token", "user_id"], "only the session");
  assert.equal(s.body.user_id, "u-dana");
  assert.deepEqual((s.options as PublicKeyCredentialRequestOptionsJSON).allowCredentials, [], "no allowCredentials: the device offers what it has");
  assert.equal(s.options.rpId, HOST);
  assert.equal(s.options.userVerification, "preferred");
  const finish = db.calls.find((c) => c.fn === "study_code_finish")!;
  assert.equal(finish.as, s.body.access_token, "study_code_finish runs as the new session");
  assert.equal(db.passkeys.get(b64(auth.creds[0].id))!.counter, 2, "the counter moves on");
  const take = db.calls.find((c) => c.fn === "study_passkey_signin_take")!;
  assert.equal(take.as, null, "the sign-in calls carry no member token");
  assert.equal(take.args.p_ip, "9.9.9.9");
  // A passkey that syncs (its counter stays 0) signs in every time.
  const synced = new SoftAuthenticator(0);
  assert.equal((await save(synced, "t-ori")).status, 200);
  for (let i = 0; i < 3; i++) {
    const r = await signin(synced);
    assert.deepEqual([r.status, r.body.user_id], [200, "u-ori"]);
  }
});

test("wrong origin: neither saved nor signed in (401 not verified), and the challenge is used up", async () => {
  const auth = new SoftAuthenticator();
  const bad = await save(auth, "t-dana", "https://evil.example");
  assert.deepEqual([bad.status, bad.body], [401, { error: "not verified" }]);
  assert.equal(db.passkeys.size, 0);
  assert.equal(db.challenges.size, 0, "the answer used its challenge up");
  assert.equal(db.tries.filter((t) => !t.ok).length, 1, "and counts as a failed answer");
  assert.equal((await save(auth)).status, 200);
  const s = await signin(auth, { cred: auth.creds[1] }, "https://tamtzit-app.vercel.app.evil.example");
  assert.deepEqual([s.status, s.body], [401, { error: "not verified" }]);
  const s2 = await signin(auth, { cred: auth.creds[1] }, "http://tamtzit-app.vercel.app");
  assert.deepEqual([s2.status, s2.body], [401, { error: "not verified" }], "http is not the origin");
  assert.equal(db.calls.filter((c) => c.fn === "study_passkey_signin").length, 0, "no one-time sign-in");
});

test("wrong RP ID: a passkey made for another site is neither saved nor accepted", async () => {
  const auth = new SoftAuthenticator();
  const bad = await save(auth, "t-dana", RP.origin, { rpId: "evil.example" });
  assert.deepEqual([bad.status, bad.body], [401, { error: "not verified" }]);
  assert.equal(db.passkeys.size, 0);
  assert.equal((await save(auth)).status, 200);
  const s = await signin(auth, { cred: auth.creds[1], rpId: "vercel.app" });
  assert.deepEqual([s.status, s.body], [401, { error: "not verified" }]);
  // Options asked on one host, answered on another (the database keeps the host with the challenge).
  const o = await call({ step: "signin-options" });
  const response = auth.get(o.body.options, "https://tamtzit-app-git-dev-team.vercel.app", { cred: auth.creds[1], rpId: "tamtzit-app-git-dev-team.vercel.app" });
  const other = await handlePasskey(post({ step: "signin", response }), deps({ id: "tamtzit-app-git-dev-team.vercel.app", origin: "https://tamtzit-app-git-dev-team.vercel.app" }));
  assert.deepEqual([other.status, await other.json()], [401, { error: "challenge" }]);
});

test("a reused challenge: the second answer is refused, saving and signing in", async () => {
  const auth = new SoftAuthenticator();
  const o = await call({ step: "register-options" }, as("t-dana"));
  const response = auth.create(o.body.options, RP.origin);
  assert.equal((await call({ step: "register", response }, as("t-dana"))).status, 200);
  const again = await call({ step: "register", response }, as("t-dana"));
  assert.deepEqual([again.status, again.body], [401, { error: "challenge" }]);
  const s = await signin(auth);
  assert.equal(s.status, 200);
  const replay = await call({ step: "signin", response: s.response });
  assert.deepEqual([replay.status, replay.body], [401, { error: "challenge" }], "the same answer again");
  // A fresh signature on a used challenge is refused too.
  const forged = auth.get(s.options, RP.origin);
  const r2 = await call({ step: "signin", response: forged });
  assert.deepEqual([r2.status, r2.body], [401, { error: "challenge" }]);
  // A challenge made for saving does not sign in.
  const reg = await call({ step: "register-options" }, as("t-dana"));
  const r3 = await call({ step: "signin", response: auth.get({ challenge: reg.body.options.challenge, rpId: HOST } as PublicKeyCredentialRequestOptionsJSON, RP.origin) });
  assert.deepEqual([r3.status, r3.body], [401, { error: "challenge" }]);
});

test("an expired challenge (past its 5 minutes): refused, saving and signing in", async () => {
  const auth = new SoftAuthenticator();
  const o = await call({ step: "register-options" }, as("t-dana"));
  const response = auth.create(o.body.options, RP.origin);
  db.clock += 300_001;
  const late = await call({ step: "register", response }, as("t-dana"));
  assert.deepEqual([late.status, late.body], [401, { error: "challenge" }]);
  assert.equal((await save(auth)).status, 200);
  const so = await call({ step: "signin-options" });
  const answer = auth.get(so.body.options, RP.origin, { cred: auth.creds[1] });
  db.clock += 300_001;
  const r = await call({ step: "signin", response: answer });
  assert.deepEqual([r.status, r.body], [401, { error: "challenge" }]);
});

test("an unknown passkey (removed, or never saved here): 401 unknown passkey, no one-time sign-in", async () => {
  const auth = new SoftAuthenticator();
  assert.equal((await save(auth)).status, 200);
  db.passkeys.clear();
  const s = await signin(auth);
  assert.deepEqual([s.status, s.body], [401, { error: "unknown passkey" }]);
  const stranger = new SoftAuthenticator();
  const reg = await call({ step: "register-options" }, as("t-ori"));
  stranger.create(reg.body.options, RP.origin); // made on the device, never sent
  const s2 = await signin(stranger);
  assert.deepEqual([s2.status, s2.body], [401, { error: "unknown passkey" }]);
  assert.equal(db.calls.filter((c) => c.fn === "study_passkey_signin").length, 0);
});

test("counter regression: an answer whose counter did not grow is refused; one that grew signs in", async () => {
  const auth = new SoftAuthenticator();
  assert.equal((await save(auth)).status, 200); // counter 1
  assert.equal((await signin(auth, { counter: 7 })).status, 200);
  const same = await signin(auth, { counter: 7 });
  assert.deepEqual([same.status, same.body], [401, { error: "not verified" }], "7 after 7 (a copied passkey)");
  const lower = await signin(auth, { counter: 3 });
  assert.deepEqual([lower.status, lower.body], [401, { error: "not verified" }], "3 after 7");
  const zero = await signin(auth, { counter: 0 });
  assert.deepEqual([zero.status, zero.body], [401, { error: "not verified" }], "0 after 7");
  assert.equal(db.passkeys.get(b64(auth.creds[0].id))!.counter, 7, "kept at 7");
  const up = await signin(auth, { counter: 8 });
  assert.deepEqual([up.status, up.body.user_id], [200, "u-dana"]);
  // The SQL's own check under the row lock (two answers at once): its "counter" is the same 401.
  db.override.set("study_passkey_signin", { data: { error: "counter" }, error: null });
  const raced = await signin(auth);
  assert.deepEqual([raced.status, raced.body], [401, { error: "not verified" }]);
  assert.ok(logs.some((l) => l === "study passkey: signin 401 not verified (counter)"), logs.join("\n"));
});

test("the handle: an answer that names another member is not verified", async () => {
  const auth = new SoftAuthenticator();
  assert.equal((await save(auth)).status, 200);
  const s = await signin(auth, { userHandle: crypto.getRandomValues(new Uint8Array(32)) });
  assert.deepEqual([s.status, s.body], [401, { error: "not verified" }]);
  const noHandle = await signin(auth, { userHandle: null });
  assert.equal(noHandle.status, 200, "a device that sends no handle is checked by its signature alone");
});

test("another member never takes a passkey over; saving needs a token, a live session and a member", async () => {
  const auth = new SoftAuthenticator();
  assert.equal((await save(auth)).status, 200);
  const o = await call({ step: "register-options" }, as("t-ori"));
  const r = auth.create(o.body.options, RP.origin);
  r.id = b64(auth.creds[0].id);
  r.rawId = r.id;
  const taken = await call({ step: "register", response: r }, as("t-ori"));
  assert.equal(taken.status, 401, "the attestation names another credential than the answer's id");
  const none = await call({ step: "register-options" });
  assert.deepEqual([none.status, none.body], [401, { error: "not signed in" }]);
  db.liveSessions.delete("s-ori");
  const ended = await call({ step: "register-options" }, as("t-ori"));
  assert.deepEqual([ended.status, ended.body], [401, { error: "session ended" }]);
  db.members.delete("u-dana");
  const left = await call({ step: "register-options" }, as("t-dana"));
  assert.deepEqual([left.status, left.body], [403, { error: "not here" }]);
});

test("requests: POST and application/json only, a known step, an answer of the right shape, a host that may have passkeys", async () => {
  const get = await handlePasskey(new Request(URL_), deps());
  assert.equal(get.status, 405);
  const plain = await handlePasskey(new Request(URL_, { method: "POST", headers: { "content-type": "text/plain" }, body: '{"step":"signin-options"}' }), deps());
  assert.deepEqual([plain.status, await plain.json()], [415, { error: "json only" }]);
  assert.deepEqual((await call("{not json")).status, 400);
  assert.deepEqual((await call({ step: "other" })).body, { error: "bad step" });
  assert.deepEqual((await call({})).body, { error: "bad step" });
  const big = await call({ step: "signin", response: { pad: "x".repeat(70_000) } });
  assert.deepEqual([big.status, big.body], [413, { error: "too large" }]);
  const shapeless = await call({ step: "signin", response: { id: "abc", type: "public-key" } });
  assert.deepEqual([shapeless.status, shapeless.body], [400, { error: "bad answer" }]);
  const regShapeless = await call({ step: "register", response: { id: "abc" } }, as("t-dana"));
  assert.deepEqual([regShapeless.status, regShapeless.body], [400, { error: "bad answer" }]);
  const host = await call({ step: "signin-options" }, {}, deps(null));
  assert.deepEqual([host.status, host.body], [403, { error: "host" }]);
  assert.equal(db.calls.length, 0, "none of these reached the database");
  assert.equal(answerChallenge({ response: { clientDataJSON: b64(utf8('{"challenge":"short"}')) } }), "");
});

test("the database's answers map to statuses: passkeys off, too many tries, the SQL not run yet, a wrong server key", async () => {
  db.on = false;
  assert.deepEqual(Object.values(await call({ step: "signin-options" })), [503, { error: "passkeys off" }]);
  assert.deepEqual(Object.values(await call({ step: "register-options" }, as("t-dana"))), [503, { error: "passkeys off" }]);
  db.on = true;
  db.override.set("study_passkey_signin_options", { data: { error: "too many tries" }, error: null });
  assert.deepEqual(Object.values(await call({ step: "signin-options" })), [429, { error: "too many tries" }]);
  db.override.set("study_passkey_signin_options", { data: null, error: { code: "PGRST202", message: "Could not find the function" } });
  assert.deepEqual(Object.values(await call({ step: "signin-options" })), [503, { error: "passkeys off" }], "section I 2 not run yet");
  db.override.set("study_passkey_signin_options", { data: null, error: { code: "P0001", message: "forbidden" } });
  assert.deepEqual(Object.values(await call({ step: "signin-options" })), [500, { error: "server" }]);
  db.override.set("study_passkey_register_options", { data: null, error: { code: "PGRST301", message: "JWT expired" } });
  assert.deepEqual(Object.values(await call({ step: "register-options" }, as("t-dana"))), [401, { error: "session ended" }]);
});

test("Auth's answers: another device signed in that moment (409 busy), email sign-in off (503), its own limit (429), anything else (502)", async () => {
  const auth = new SoftAuthenticator();
  assert.equal((await save(auth)).status, 200);
  const cases: Array<[{ code?: string; status?: number; message: string }, number, string]> = [
    [{ code: "invalid_credentials", status: 400, message: "Invalid login credentials" }, 409, "busy"],
    [{ code: "email_provider_disabled", status: 400, message: "Email logins are disabled" }, 503, "passkeys off"],
    [{ code: "over_request_rate_limit", status: 429, message: "slow down" }, 429, "too many tries"],
    [{ code: "unexpected_failure", status: 500, message: "boom" }, 502, "sign-in failed"],
  ];
  for (const [error, status, text] of cases) {
    signIns = [{ data: { session: null }, error }];
    const r = await signin(auth);
    assert.deepEqual([r.status, r.body], [status, { error: text }], error.code);
  }
  const finishFails = new SoftAuthenticator();
  assert.equal((await save(finishFails, "t-ori")).status, 200);
  db.override.set("study_code_finish", { data: null, error: { code: "PGRST301", message: "JWT expired" } });
  const r = await signin(finishFails);
  assert.equal(r.status, 200, "finish failing is not fatal (the SQL's sweep puts the user back)");
  assert.ok(logs.includes("study passkey: finish failed PGRST301"));
});

test("no server key on Vercel: 500, and nothing reaches the database", async () => {
  delete process.env.STUDY_WORKER_KEY;
  const r = await call({ step: "signin-options" });
  assert.deepEqual([r.status, r.body], [500, { error: "server" }]);
  assert.equal(db.calls.length, 0);
});

test("nothing secret is logged: no answer, challenge, passkey id or key, handle, one-time value or token (also through console.error)", async () => {
  const seen: string[] = [];
  const orig = { error: console.error, log: console.log, warn: console.warn };
  console.error = (...a: unknown[]) => void seen.push(a.map(String).join(" "));
  console.log = console.error;
  console.warn = console.error;
  const secrets: string[] = [KEY, "t-dana"];
  try {
    const viaConsole: PasskeyDeps = { ...deps(), log: (line) => console.error(line) };
    const run = (body: unknown, headers: Record<string, string> = {}) => handlePasskey(post(body, headers), viaConsole).then(async (r) => ({ status: r.status, body: (await r.json()) as Record<string, any> }));
    const auth = new SoftAuthenticator();
    const o = await run({ step: "register-options" }, as("t-dana"));
    const reg = auth.create(o.body.options, RP.origin);
    await run({ step: "register", response: reg }, as("t-dana"));
    await run({ step: "register", response: reg }, as("t-dana")); // reused
    const so = await run({ step: "signin-options" });
    const ans = auth.get(so.body.options, RP.origin);
    const ok = await run({ step: "signin", response: ans });
    await run({ step: "signin", response: auth.get(so.body.options, "https://evil.example") });
    signIns = [{ data: { session: null }, error: { code: "unexpected_failure", status: 500, message: "boom" } }];
    const so2 = await run({ step: "signin-options" });
    await run({ step: "signin", response: auth.get(so2.body.options, RP.origin) });
    secrets.push(
      o.body.options.challenge,
      o.body.options.user.id,
      so.body.options.challenge,
      reg.id,
      reg.response.attestationObject,
      ans.response.signature,
      db.passkeys.get(reg.id)!.key,
      Buffer.from(db.handles.get("u-dana")!).toString("hex"),
      ok.body.access_token,
      ok.body.refresh_token,
    );
    const once = db.calls.filter((c) => c.fn === "study_passkey_signin");
    assert.ok(once.length >= 2);
  } finally {
    Object.assign(console, orig);
  }
  assert.ok(seen.length >= 7, "each request logs a line");
  const all = seen.join("\n") + logs.join("\n");
  for (const s of secrets) assert.ok(!all.includes(s), `the log has ${s.slice(0, 12)}…`);
  assert.ok(!/@code\.tamtzit\.invalid|pw-\d/.test(all), "no one-time value");
  assert.ok(seen.every((l) => /^study passkey: /.test(l)), seen.join("\n"));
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
    const authz = String(req.headers.authorization ?? "");
    seen.push({ path: url.pathname + url.search, auth: authz, apikey: String(req.headers.apikey ?? ""), body });
    const send = (status: number, b: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(b));
    };
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      const token = authz.replace(/^Bearer /, "");
      const a = db.rpc(url.pathname.slice("/rest/v1/rpc/".length), body ? JSON.parse(body) : {}, token === "anon-key" ? null : token);
      return a.error ? send(400, { ...a.error, details: null, hint: null }) : send(200, a.data);
    }
    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      const c = JSON.parse(body) as { email: string; password: string };
      const s = db.signIn(c.email, c.password);
      if (!s.data.session) return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      const ss = s.data.session;
      return send(200, { access_token: ss.access_token, refresh_token: ss.refresh_token, expires_in: 3600, expires_at: ss.expires_at, token_type: "bearer", user: { id: ss.user.id, aud: "authenticated", is_anonymous: true } });
    }
    send(404, { message: "unmocked" });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", () => ok()));
  const saved = { ...process.env };
  const quiet = console.error;
  try {
    delete process.env.VITE_STUDY_SUPABASE_URL;
    delete process.env.VITE_STUDY_SUPABASE_ANON_KEY;
    process.env.VITE_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    process.env.VITE_SUPABASE_ANON_KEY = "anon-key";
    process.env.VERCEL_URL = "tamtzit-app-abc123-team.vercel.app";
    console.error = () => {};
    const site = "https://tamtzit-app-abc123-team.vercel.app";
    const fn = async (body: unknown, headers: Record<string, string> = {}, url = `${site}/api/study/passkey`) => {
      const r = await passkeyFn.fetch(post(body, headers, url));
      return { status: r.status, body: (await r.json()) as Record<string, any> };
    };
    const auth = new SoftAuthenticator();
    const o = await fn({ step: "register-options" }, as("t-dana"));
    assert.equal(o.status, 200, JSON.stringify(o.body));
    assert.equal(o.body.options.rp.id, "tamtzit-app-abc123-team.vercel.app", "the RP is the deployment's own host");
    const reg = await fn({ step: "register", response: auth.create(o.body.options, site) }, as("t-dana"));
    assert.deepEqual([reg.status, reg.body], [200, { ok: true, count: 1 }]);
    const so = await fn({ step: "signin-options" });
    const r = await fn({ step: "signin", response: auth.get(so.body.options, site) });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.user_id, "u-dana");
    const other = await fn({ step: "signin-options" }, {}, "https://someone-else.vercel.app/api/study/passkey");
    assert.deepEqual([other.status, other.body], [403, { error: "host" }]);
    const paths = seen.map((s) => s.path);
    assert.deepEqual(paths, [
      "/rest/v1/rpc/study_passkey_register_options",
      "/rest/v1/rpc/study_passkey_register_take",
      "/rest/v1/rpc/study_passkey_register_save",
      "/rest/v1/rpc/study_passkey_signin_options",
      "/rest/v1/rpc/study_passkey_signin_take",
      "/rest/v1/rpc/study_passkey_signin",
      "/auth/v1/token?grant_type=password",
      "/rest/v1/rpc/study_code_finish",
    ]);
    assert.ok(seen.slice(0, 3).every((s) => s.auth === "Bearer t-dana"), "saving runs as the member");
    assert.ok(seen.slice(3, 6).every((s) => s.auth === "Bearer anon-key"), "signing in runs with the anon key only");
    assert.equal(seen[7].auth, `Bearer ${r.body.access_token}`, "finish runs as the new session");
    assert.ok(seen.every((s) => s.apikey === "anon-key"));
    for (const s of seen.filter((x) => x.path.startsWith("/rest/v1/rpc/study_passkey_"))) assert.equal(JSON.parse(s.body).p_key, KEY);
  } finally {
    console.error = quiet;
    process.env = saved;
    server.close();
  }
});
