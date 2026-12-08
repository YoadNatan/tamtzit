// Passkeys' part of the e2e mock (SQL section I 2, docs/study/passkey.md).
// The shared mock loads it for every script (every plugin in e2e/study/mocks/
// is), so by default it changes nothing: db.passkeys.on is false and
// /api/study/health has no "passkeys", as on a database before section I 2.
// e2e/study/passkey.cjs turns it on:
//   /api/study/health    the base answer with section I at 2, "codes" as the
//                        code's plugin would say it, and "passkeys" (false
//                        while db.passkeys.switchOn is false: the switch off)
//   /api/study/passkey   the real handler, server/study/passkey.ts, compiled
//                        on first use: its own checks with the real
//                        @simplewebauthn/server, for the relying party
//                        "localhost" and this server's origin; its database
//                        is the in-memory section I 2 below (each argument
//                        checked against e2e/study/schema-dump.json), and the
//                        one-time password sign-in ends in the mock's
//                        auth.issue, as the server's does in Auth
//   rpc/study_passkey_status, study_passkey_remove   the member's own ("שלי")
// What the handler logs is kept in db.passkeys.log (passkey.cjs checks that
// a line is the step, the status and the code, nothing else).
const crypto = require("crypto");
const fs = require("fs");
const Module = require("module");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..", "..");
const SCHEMA = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "schema-dump.json"), "utf8"));
const now = () => new Date().toISOString();
/** The e2e's own server key (STUDY_WORKER_KEY), never a real one. */
const KEY = "e2e-worker-key-for-passkeys";

let handler = null;
/** server/study/passkey.ts, compiled once with the repo's esbuild (packages external). */
function realHandler() {
  if (handler) return handler;
  const { buildSync } = require(path.join(ROOT, "node_modules", "esbuild"));
  const entry = path.join(ROOT, "server", "study", "passkey.ts");
  const out = buildSync({ entryPoints: [entry], bundle: true, platform: "node", format: "cjs", target: "node22", packages: "external", write: false, logLevel: "error" });
  const filename = path.join(ROOT, "server", "study", "passkey.e2e.cjs");
  const m = new Module(filename, module);
  m.filename = filename;
  m.paths = Module._nodeModulePaths(path.dirname(filename));
  m._compile(out.outputFiles[0].text, filename);
  handler = m.exports;
  return handler;
}

/** An RPC call's arguments against the real SQL's signature (as the mock's checkRpc). */
function argsOk(fn, args) {
  const sigs = SCHEMA.functions[fn];
  if (!sigs) return false;
  const keys = Object.keys(args || {});
  return sigs.some((s) => keys.every((k) => s.args.includes(k)) && s.args.slice(0, s.required).every((a) => keys.includes(a)));
}

/** Section I 2's functions, in memory: as the SQL answers them (supabase/parts/9.sql). */
function sql(db, who, token) {
  const S = db.passkeys;
  const ok = (data) => ({ data, error: null });
  const member = (id) => db.members.some((m) => m.user_id === id);
  const mine = (id, rp) => [...S.creds.values()].filter((c) => c.user_id === id && (!rp || c.rp_id === rp)).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const memberError = () => (!who ? "not signed in" : !S.switchOn ? "passkeys off" : !member(who.id) ? "not here" : null);
  return async (fn, args = {}) => {
    S.calls.push(fn);
    if (!argsOk(fn, args)) S.problems.push(`bad arguments to ${fn}: ${Object.keys(args).join(", ")}`);
    if (token && !who) return { data: null, error: { code: "PGRST301", message: "JWT expired" } };
    if (fn === "study_code_finish") return ok(null);
    if (args.p_key !== KEY) return { data: null, error: { code: "P0001", message: "forbidden" } };
    const take = () => {
      const t = ++S.seq;
      S.tries.set(t, { ok: false, cred: args.p_id, at: Date.now() });
      const ch = S.challenges.get(args.p_challenge);
      S.challenges.delete(args.p_challenge); // used up, whatever the check says
      return { t, ch };
    };
    switch (fn) {
      case "study_passkey_register_options": {
        const err = memberError();
        if (err) return ok({ error: err });
        if (!/^[A-Za-z0-9_-]{43}$/.test(args.p_challenge ?? "")) return ok({ error: "bad request" });
        if (!S.handles.has(who.id)) S.handles.set(who.id, crypto.randomBytes(32).toString("hex"));
        S.challenges.set(args.p_challenge, { kind: "register", user_id: who.id, rp_id: args.p_rp_id, until: Date.now() + 300_000 });
        return ok({
          handle: S.handles.get(who.id),
          name: db.members.find((m) => m.user_id === who.id)?.name ?? null,
          exclude: mine(who.id, args.p_rp_id).map((c) => ({ id: c.id, transports: c.transports })),
        });
      }
      case "study_passkey_register_take": {
        const err = memberError();
        if (err) return ok({ error: err });
        const { t, ch } = take();
        if (!ch || ch.kind !== "register" || ch.user_id !== who.id || ch.rp_id !== args.p_rp_id || ch.until < Date.now()) return ok({ error: "challenge" });
        return ok({ try: t });
      }
      case "study_passkey_register_save": {
        const err = memberError();
        if (err) return ok({ error: err });
        const t = S.tries.get(args.p_try);
        if (!t || t.ok || t.cred !== args.p_id) return ok({ error: "challenge" });
        t.ok = true;
        const owner = S.creds.get(args.p_id)?.user_id;
        if (owner && owner !== who.id) {
          t.ok = false;
          return ok({ error: "taken" });
        }
        if (!owner) {
          if (mine(who.id).length >= 20) return ok({ error: "too many" });
          S.creds.set(args.p_id, { id: args.p_id, user_id: who.id, rp_id: args.p_rp_id, public_key: args.p_public_key, counter: args.p_counter, transports: args.p_transports ?? [], created_at: now(), last_used_at: null });
          S.events.push({ user: who.id, event: "saved" });
        }
        return ok({ ok: true, count: mine(who.id).length });
      }
      case "study_passkey_signin_options":
        if (!S.switchOn) return ok({ error: "passkeys off" });
        if (!/^[A-Za-z0-9_-]{43}$/.test(args.p_challenge ?? "")) return ok({ error: "bad request" });
        S.challenges.set(args.p_challenge, { kind: "signin", rp_id: args.p_rp_id, until: Date.now() + 300_000 });
        return ok({ ok: true });
      case "study_passkey_signin_take": {
        if (!S.switchOn) return ok({ error: "passkeys off" });
        const { t, ch } = take();
        if (!ch || ch.kind !== "signin" || ch.rp_id !== args.p_rp_id || ch.until < Date.now()) return ok({ error: "challenge" });
        const c = S.creds.get(args.p_id);
        if (!c || c.rp_id !== args.p_rp_id || !member(c.user_id)) return ok({ error: "unknown passkey" });
        return ok({ try: t, handle: S.handles.get(c.user_id), public_key: c.public_key, counter: c.counter, transports: c.transports });
      }
      case "study_passkey_signin": {
        if (!S.switchOn) return ok({ error: "passkeys off" });
        const t = S.tries.get(args.p_try);
        if (!t || t.ok || t.cred !== args.p_id) return ok({ error: "challenge" });
        const c = S.creds.get(args.p_id);
        if (!c || !member(c.user_id)) return ok({ error: "unknown passkey" });
        if ((args.p_counter > 0 || c.counter > 0) && args.p_counter <= c.counter) return ok({ error: "counter" });
        c.counter = args.p_counter;
        c.last_used_at = now();
        t.ok = true;
        // The personal code's one-time values (code_once): an address and a password for 3 minutes.
        const email = `once-${++S.seq}@passkey.e2e.invalid`;
        const password = crypto.randomBytes(18).toString("base64url");
        S.once.set(email, { user_id: c.user_id, password });
        S.events.push({ user: c.user_id, event: "signin" });
        return ok({ email, password });
      }
    }
    S.problems.push(`an RPC the passkey handler should not call: ${fn}`);
    return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${fn}` } };
  };
}

module.exports = {
  seed(db) {
    db.passkeys = {
      on: false,
      switchOn: true,
      handles: new Map(), // user id → handle (hex), study_private.passkey_users
      creds: new Map(), // credential id → { id, user_id, rp_id, public_key, counter, transports, created_at, last_used_at }
      challenges: new Map(), // challenge → { kind, user_id?, rp_id, until }
      tries: new Map(),
      once: new Map(), // one-time address → { user_id, password }
      seq: 0,
      calls: [],
      events: [],
      log: [],
      problems: [],
    };
  },
  // Health answers before the code's plugin (mocks/code.cjs), so one answer has both "codes" and "passkeys".
  async apiGuard(req, res, db) {
    if (!db.passkeys.on || new URL(req.url, "http://x").pathname !== "/api/study/health") return undefined;
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(
      JSON.stringify({
        ok: true, anthropicKey: true, supabase: true, worker: true, workerOk: true, budgetUsd: db.budgetUsd,
        schema: { ...db.schema, I: 2 }, schemaOk: true, features: {},
        codes: db.codes?.on === true,
        passkeys: db.passkeys.switchOn,
      }),
    );
    return true;
  },
  async rest({ path: p, body, who, db, json: answer, refuse: deny, check }) {
    if (!db.passkeys.on) return undefined;
    const fn = p.startsWith("/rest/v1/rpc/") ? p.slice("/rest/v1/rpc/".length) : "";
    if (fn !== "study_passkey_status" && fn !== "study_passkey_remove") return undefined;
    const json = async (b, s) => (await answer(b, s), true);
    const refuse = async (m, s) => (await deny(m, s), true);
    check.rpc(fn, body, `POST ${p}`);
    if (!who) return refuse("not signed in");
    const S = db.passkeys;
    if (fn === "study_passkey_status") {
      const mine = [...S.creds.values()].filter((c) => c.user_id === who.id && c.rp_id === body?.p_rp_id).sort((a, b) => a.created_at.localeCompare(b.created_at));
      const used = mine.map((c) => c.last_used_at).filter(Boolean).sort();
      return json({ count: mine.length, created_at: mine.at(-1)?.created_at ?? null, used_at: used.at(-1) ?? null, handle: S.handles.get(who.id) ?? null, ids: mine.map((c) => c.id) });
    }
    let n = 0;
    for (const [id, c] of S.creds) if (c.user_id === who.id) (S.creds.delete(id), n++);
    if (n) S.events.push({ user: who.id, event: "removed" });
    return json(n);
  },
  async api(req, res, db, body, { auth, users }) {
    if (!db.passkeys.on || new URL(req.url, "http://x").pathname !== "/api/study/passkey") return undefined;
    process.env.STUDY_WORKER_KEY = KEY;
    const { handlePasskey } = realHandler();
    const origin = `http://${req.headers.host}`;
    const headers = { "x-real-ip": "127.0.0.1" };
    if (req.headers["content-type"]) headers["content-type"] = req.headers["content-type"];
    if (req.headers.authorization) headers.authorization = req.headers.authorization;
    const request = new Request(origin + req.url, { method: req.method, headers, body: req.method === "POST" ? JSON.stringify(body) : undefined });
    const signInWithPassword = async ({ email, password }) => {
      const o = db.passkeys.once.get(email);
      if (!o || o.password !== password) return { data: { session: null }, error: { code: "invalid_credentials", status: 400 } };
      db.passkeys.once.delete(email); // study_code_finish removes the values
      const s = auth.issue(o.user_id);
      return { data: { session: { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, user: { id: s.user_id } } }, error: null };
    };
    const deps = {
      server: () => ({ rpc: sql(db, null, ""), auth: { signInWithPassword } }),
      as: (token) => ({ rpc: sql(db, users.get(token) ?? null, token) }),
      rp: () => ({ id: "localhost", origin }),
      log: (line) => db.passkeys.log.push(line),
    };
    const r = await handlePasskey(request, deps);
    res.writeHead(r.status, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(await r.text());
    return true;
  },
};
