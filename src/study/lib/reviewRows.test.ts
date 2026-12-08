import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import { dateOfDay, studyDay } from "../../../shared/study/day";

/* lib/reviewRows.ts in Node, against a local mock of PostgREST's
 * rpc/study_my_review (slice 2, docs/study/review.md): what the screens make
 * of a gone row (a lecture stopped or in the group's active plan, sat today).
 * ״החזרה של היום״ (reviewToday) counts it as sat and shows nothing of it; the
 * session's end (myReview) and the after-reading line (reviewSoon) leave it
 * out, so neither says when it comes back. Only gone: true is gone: a
 * database from before the column (D 2's second form) sends none, and every
 * row stays. The device's hidden questions go with the read, ids only. */

type Logged = { path: string; body: string };
let log: Logged[] = [];
let rows: unknown[] = [];

const readAll = (req: IncomingMessage) =>
  new Promise<string>((ok) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
  });
const send = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};
const server = createServer(async (req, res) => {
  const path = new URL(req.url ?? "/", "http://x").pathname;
  log.push({ path, body: await readAll(req) });
  if (req.method === "POST" && path === "/rest/v1/rpc/study_my_review") return send(res, 200, rows);
  send(res, 404, { message: `unmocked ${req.method} ${path}` });
});

/** A Storage in memory (Node has none): the device's ״להסתיר ממני״ list. */
const store = new Map<string, string>();
const memory = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
};

type Lib = typeof import("./reviewRows");
let lib: Lib;
before(async () => {
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", () => ok()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  // api.ts reads Vite's import.meta.env; bundled into this one file it shares this module's import.meta,
  // so the mock's address is set before the module is first evaluated (the dynamic import below).
  (import.meta as unknown as { env: Record<string, string> }).env = { VITE_SUPABASE_URL: base, VITE_SUPABASE_ANON_KEY: "anon-key" };
  (globalThis as unknown as { localStorage: typeof memory }).localStorage = memory;
  lib = await import("./reviewRows");
});
after(() => server.close());
beforeEach(() => {
  log = [];
  rows = [];
  store.clear();
});

const GROUP = "aaaaaaaa-0000-4000-8000-000000000001";
const ME = "33333333-0000-4000-8000-000000000003";
const L1 = "eeeeeeee-0000-4000-8000-000000000001";
const L2 = "eeeeeeee-0000-4000-8000-000000000002";
const L3 = "eeeeeeee-0000-4000-8000-000000000003";
const Q = (n: number) => `9f000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const today = () => studyDay(Date.now());
/** A row as study_my_review sends it: sat today, its next step tomorrow, unless given. */
const row = (lecture: string, o: Record<string, unknown> = {}) => ({
  lecture_id: lecture,
  title: `הרצאה ${lecture.slice(-1)}`,
  step: 1,
  due_day: dateOfDay(today() + 1),
  state: "later",
  key_total: 6,
  key_left: 1,
  asked: 4,
  question_ids: [Q(1), Q(2), Q(3), Q(4), Q(5), Q(6)],
  cases: [false, false, false, false, false, false],
  read_day: dateOfDay(today() - 1),
  sat_today: true,
  gone: false,
  ...o,
});
const reads = () => log.filter((l) => l.path === "/rest/v1/rpc/study_my_review").map((l) => JSON.parse(l.body) as Record<string, unknown>);

test("a gone row counts on Today as sat and nowhere else: the session's end and the after-reading line leave it out", async () => {
  // L1 stopped after it was sat today (gone), L2 sat today and still reviewed, L3 due and not sat.
  rows = [row(L1, { gone: true }), row(L2), row(L3, { due_day: dateOfDay(today() - 1), state: "due", sat_today: false, asked: 0, key_left: 4 })];
  const items = await lib.reviewToday(GROUP, ME);
  assert.deepEqual(
    items.map((i) => [i.key, i.sat === true]),
    [[`review:${L1}`, true], [`review:${L2}`, true], [`review:${L3}`, false]],
    "Today: both rows sat today are sat markers (the gone one too: they fill the day's 1 or 2), the due one a line",
  );
  assert.equal(items[0].ref, undefined, "the gone row is only a marker: nothing to open");
  const mine = await lib.myReview(GROUP, ME);
  assert.deepEqual(mine.map((r) => r.lecture_id), [L2, L3], "the session's end reads no row for the gone lecture");
  assert.equal(mine.every((r) => r.gone === false), true);
  assert.equal(await lib.reviewSoon(GROUP, ME, L1), null, "after reading: nothing about coming back for the gone lecture");
  assert.equal(await lib.reviewSoon(GROUP, ME, L2), "מחר ההרצאה תופיע שוב ב״החזרה של היום״.", "the other one still says when");
  assert.equal(reads().length, 4, "each of them reads study_my_review");
  assert.deepEqual(reads()[0], { p_group: GROUP }, "nothing hidden on the device: no p_hidden");
});

test("only gone: true is gone: a database without the column, or any other value, keeps the row", async () => {
  const old = row(L1) as Record<string, unknown>;
  delete old.gone;
  rows = [old, row(L2, { gone: "true" }), row(L3, { gone: null })];
  const mine = await lib.myReview(GROUP, ME);
  assert.deepEqual(mine.map((r) => [r.lecture_id, r.gone]), [[L1, false], [L2, false], [L3, false]]);
  assert.equal(await lib.reviewSoon(GROUP, ME, L1), "מחר ההרצאה תופיע שוב ב״החזרה של היום״.");
});

test("the questions hidden on this device go with the read, ids only", async () => {
  store.set(`study-question-hidden:${ME}`, JSON.stringify([Q(2), "x-not-an-id", Q(5)]));
  rows = [row(L1)];
  await lib.myReview(GROUP, ME);
  assert.deepEqual(reads()[0], { p_group: GROUP, p_hidden: [Q(2), Q(5)] });
  store.set(`study-question-hidden:${ME}`, JSON.stringify(["x-not-an-id"]));
  await lib.reviewToday(GROUP, ME);
  assert.deepEqual(reads()[1], { p_group: GROUP }, "none left that is an id: no p_hidden");
});
