// Names' part of the e2e mock (SQL section I 2, docs/study/names.md).
// The shared mock loads it for every script (every plugin in e2e/study/mocks/
// is), so by default it changes nothing: db.names.on is false and
// /api/study/health has no "names", as on a database before section I 2.
// e2e/study/names.cjs turns it on:
//   /api/study/health    the base answer with section I at 2, "codes" as the
//                        code's plugin would say it, and "names" (false
//                        while db.names.switchOn is false: the switch off)
//   /api/study/names     the real handler, server/study/names.ts, compiled
//                        on first use, with its own checks (and the
//                        manifest's GET); its database is the in-memory
//                        section I 2 below (each argument checked against
//                        e2e/study/schema-dump.json), and the one-time
//                        password sign-in ends in the mock's auth.issue, as
//                        the server's does in Auth
//   rpc/study_name_status, study_name_lock, study_name_notices,
//   study_name_reset     the member's own ("שלי", "היום") and the opener's
// A lock is kept as its digits here (the SQL keeps a bcrypt hash); nothing
// in this file prints one. What the handler logs is kept in db.names.log
// (names.cjs checks that a line is the step, the status and the code).
const crypto = require("crypto");
const fs = require("fs");
const Module = require("module");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..", "..");
const SCHEMA = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "schema-dump.json"), "utf8"));
const now = () => new Date().toISOString();
const MIN = 60_000;
/** The e2e's own server key (STUDY_WORKER_KEY), never a real one. */
const KEY = "e2e-worker-key-for-names";
const LABELS = ["iphone", "ipad", "android", "mac", "windows", "computer"];

let handler = null;
/** server/study/names.ts, compiled once with the repo's esbuild (packages external). */
function realHandler() {
  if (handler) return handler;
  const { buildSync } = require(path.join(ROOT, "node_modules", "esbuild"));
  const entry = path.join(ROOT, "server", "study", "names.ts");
  const out = buildSync({ entryPoints: [entry], bundle: true, platform: "node", format: "cjs", target: "node22", packages: "external", write: false, logLevel: "error" });
  const filename = path.join(ROOT, "server", "study", "names.e2e.cjs");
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

/** Section I 2's helpers, as the SQL has them (supabase/parts/9.sql). */
function helpers(db) {
  const S = db.names;
  const member = (id) => db.members.some((m) => m.user_id === id);
  const owner = (id) => db.group.created_by === id || S.labAdmins.has(id);
  const device = (d) => (/^[A-Za-z0-9_-]{16,64}$/.test(d ?? "") ? d : "");
  const label = (l) => (LABELS.includes(l) ? l : "");
  const recent = (t, ms) => Date.parse(t.at) > Date.now() - ms;
  const limited = (ip) =>
    S.tries.filter((t) => !t.ok && t.ip === ip && recent(t, 15 * MIN)).length >= 10 ||
    S.tries.filter((t) => !t.ok && t.kind === "group" && recent(t, 60 * MIN)).length >= 1000;
  const event = (user, kind, dev, lbl) => {
    const e = { id: ++S.seq, user_id: user, kind, device: dev, label: lbl, at: now() };
    S.events.push(e);
    return e.id;
  };
  /** A wrong lock: counted (and, from a device signing in, a notice); the 5th in 15 minutes holds the name. */
  const wrong = (user, ip, dev, lbl) => {
    S.tries.push({ at: now(), kind: "lock", ok: false, ip, user_id: user });
    if (dev !== null) event(user, "wrong", dev, lbl);
    const n = S.tries.filter((t) => t.kind === "lock" && !t.ok && t.user_id === user && recent(t, 15 * MIN)).length;
    if (n >= 5) {
      const l = S.locks.get(user);
      if (l) l.held_until = new Date(Date.now() + 15 * MIN).toISOString();
      return { error: "held" };
    }
    return { error: "wrong lock", left: 5 - n };
  };
  const held = (l) => Boolean(l?.held_until && Date.parse(l.held_until) > Date.now());
  return { S, member, owner, device, label, limited, event, wrong, held };
}

/** The server key's two RPCs (and the new session's study_code_finish), as the SQL answers them. */
function sql(db, who, token) {
  const { S, member, owner, device, label, limited, event, wrong, held } = helpers(db);
  const ok = (data) => ({ data, error: null });
  return async (fn, args = {}) => {
    S.calls.push(fn);
    if (!argsOk(fn, args)) S.problems.push(`bad arguments to ${fn}: ${Object.keys(args).join(", ")}`);
    if (token && !who) return { data: null, error: { code: "PGRST301", message: "JWT expired" } };
    if (fn === "study_code_finish") return ok(null);
    if (args.p_key !== KEY) return { data: null, error: { code: "P0001", message: "forbidden" } };
    const ip = `ip:${args.p_ip ?? ""}`;
    const group = () => {
      if (String(args.p_code ?? "").trim().toUpperCase() === db.group.join_code) return true;
      S.tries.push({ at: now(), kind: "group", ok: false, ip, user_id: null });
      return false;
    };
    switch (fn) {
      case "study_names": {
        if (!S.switchOn) return ok({ error: "names off" });
        if (limited(ip)) return ok({ error: "too many tries" });
        if (!group()) return ok({ error: "group not found" });
        return ok({ names: db.members.filter((m) => member(m.user_id)).map((m) => ({ name: m.name, lock: S.locks.has(m.user_id), owner: owner(m.user_id) })) });
      }
      case "study_name_signin": {
        if (!S.switchOn) return ok({ error: "names off" });
        if (limited(ip)) return ok({ error: "too many tries" });
        if (!group()) return ok({ error: "group not found" });
        const m = db.members.find((x) => x.name.trim().toLowerCase() === String(args.p_name ?? "").trim().toLowerCase());
        if (!m) return ok({ error: "name not found" });
        const l = S.locks.get(m.user_id);
        const dev = device(args.p_device);
        const lbl = label(args.p_label);
        if (!l) {
          if (owner(m.user_id)) return ok({ error: "owner needs lock" });
        } else {
          if (held(l)) return ok({ error: "held" });
          if (!args.p_lock) return ok({ error: "lock needed" });
          if (!/^[0-9]{4}$/.test(args.p_lock) || args.p_lock !== l.digits) return ok(wrong(m.user_id, ip, dev, lbl));
        }
        // The personal code's one-time values (code_once): an address and a password for 3 minutes.
        const email = `once-${++S.seq}@names.e2e.invalid`;
        const password = crypto.randomBytes(18).toString("base64url");
        S.once.set(email, { user_id: m.user_id, password });
        return ok({ email, password, event: event(m.user_id, "signin", dev, lbl) });
      }
    }
    S.problems.push(`an RPC the names handler should not call: ${fn}`);
    return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${fn}` } };
  };
}

module.exports = {
  seed(db) {
    db.names = {
      on: false,
      switchOn: true,
      labAdmins: new Set(), // study_private.lab_admins
      locks: new Map(), // user id → { digits, set_at, held_until }
      events: [], // { id, user_id, kind, device, label, at }
      tries: [], // { at, kind, ok, ip, user_id }
      once: new Map(), // one-time address → { user_id, password }
      resets: [], // the opener's "לאפס נעילה ולנתק": { by, user }
      seq: 0,
      calls: [],
      log: [],
      problems: [],
    };
  },
  // Health answers before the code's plugin (mocks/code.cjs), so one answer has both "codes" and "names".
  async apiGuard(req, res, db) {
    if (!db.names.on || new URL(req.url, "http://x").pathname !== "/api/study/health") return undefined;
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(
      JSON.stringify({
        ok: true, anthropicKey: true, supabase: true, worker: true, workerOk: true, budgetUsd: db.budgetUsd,
        schema: { ...db.schema, I: 2 }, schemaOk: true, features: {},
        providers: db.providers ?? { anthropic: true, openai: false, google: false, openrouter: false }, stalePrices: [],
        codes: db.codes?.on === true,
        names: db.names.switchOn,
      }),
    );
    return true;
  },
  async rest({ path: p, body, who, db, json: answer, refuse: deny, check }) {
    if (!db.names.on) return undefined;
    const fn = p.startsWith("/rest/v1/rpc/") ? p.slice("/rest/v1/rpc/".length) : "";
    if (!/^study_name_(status|lock|notices|reset)$/.test(fn)) return undefined;
    const json = async (b, s) => (await answer(b, s), true);
    const refuse = async (m, s) => (await deny(m, s), true);
    check.rpc(fn, body, `POST ${p}`);
    if (!who) return refuse("not signed in");
    const { S, member, owner, wrong, held } = helpers(db);
    S.calls.push(fn);
    const me = who.id;
    switch (fn) {
      case "study_name_status": {
        const l = S.locks.get(me);
        return json({ on: S.switchOn, lock: Boolean(l), owner: owner(me), held: held(l), set_at: l?.set_at ?? null });
      }
      case "study_name_lock": {
        if (!member(me)) return json({ error: "not here" });
        const next = body?.p_new ?? null;
        if (next !== null && !/^[0-9]{4}$/.test(next)) return json({ error: "bad lock" });
        if (next === null && owner(me)) return json({ error: "owner" });
        const l = S.locks.get(me);
        if (l) {
          if (held(l)) return json({ error: "held" });
          if (body?.p_current !== l.digits) return json(wrong(me, "", null, null));
        }
        if (next === null) {
          S.locks.delete(me);
          return json({ ok: true, lock: false });
        }
        S.locks.set(me, { digits: next, set_at: now(), held_until: null });
        return json({ ok: true, lock: true });
      }
      case "study_name_notices": {
        const dev = /^[A-Za-z0-9_-]{16,64}$/.test(body?.p_device ?? "") ? body.p_device : "";
        const rows = S.events
          .filter((e) => e.user_id === me && Date.parse(e.at) > Date.now() - 14 * 86_400_000 && (dev === "" || e.device !== dev))
          .sort((a, b) => b.id - a.id)
          .slice(0, 20)
          .map((e) => ({ id: e.id, kind: e.kind, label: e.label, at: e.at }));
        return json(rows);
      }
      case "study_name_reset": {
        if (db.group.created_by !== me || body?.p_group !== db.group.id) return refuse("not the creator");
        if (body.p_user === me) return refuse("not yourself");
        if (!db.members.some((m) => m.user_id === body.p_user)) return refuse("member not found");
        S.locks.delete(body.p_user);
        S.tries = S.tries.filter((t) => t.user_id !== body.p_user);
        S.resets.push({ by: me, user: body.p_user });
        return json({ ok: true, sessions: 1 });
      }
    }
    return undefined;
  },
  async api(req, res, db, body, { auth, users }) {
    if (!db.names.on || new URL(req.url, "http://x").pathname !== "/api/study/names") return undefined;
    process.env.STUDY_WORKER_KEY = KEY;
    process.env.VITE_STUDY_NAMES = "1"; // the deployment's flag, as on Production
    const { handleNames } = realHandler();
    const origin = `http://${req.headers.host}`;
    const headers = { "x-real-ip": "127.0.0.1" };
    for (const h of ["content-type", "user-agent"]) if (req.headers[h]) headers[h] = req.headers[h];
    const request = new Request(origin + req.url, { method: req.method, headers, body: req.method === "POST" ? JSON.stringify(body) : undefined });
    const signInWithPassword = async ({ email, password }) => {
      const o = db.names.once.get(email);
      if (!o || o.password !== password) return { data: { session: null }, error: { code: "invalid_credentials", status: 400 } };
      db.names.once.delete(email); // study_code_finish removes the values
      const s = auth.issue(o.user_id);
      return { data: { session: { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, user: { id: s.user_id } } }, error: null };
    };
    const deps = {
      server: () => ({ rpc: sql(db, null, ""), auth: { signInWithPassword } }),
      as: (token) => ({ rpc: sql(db, users.get(token) ?? null, token) }),
      log: (line) => db.names.log.push(line),
    };
    const r = await handleNames(request, deps);
    const type = r.headers.get("content-type") ?? "application/json";
    res.writeHead(r.status, { "content-type": type, "cache-control": r.headers.get("cache-control") ?? "no-store" });
    res.end(await r.text());
    return true;
  },
};
