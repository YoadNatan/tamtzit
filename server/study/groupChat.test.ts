import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import ai from "../../api/study/ai.js";
import { chipsOf, GC_RECENT, GC_TEXT_MAX, readGroupChatInput, recentLines, withoutCall } from "./groupChat.js";
import { CHAT_BASE, NO_MATERIAL, NOT_FROM_SLIDES } from "./prompts/doctor.js";
import { GROUP_RULES, groupUserText } from "./prompts/groupChat.js";
import { MODEL, REQUIRED_SCHEMA, type Lecture, type StoredSlide } from "./study.js";

/* The group's chat (docs/study/group-chat.md): op "group_chat" — its input,
 * what the doctor reads, and the op through /api/study/ai against local
 * mocks of PostgREST, Auth and Anthropic. The mock answers study_chat_ask and
 * study_chat_answer as section GC's SQL does (one answer in flight per
 * channel); supabase/tests/study.sql checks the SQL itself. The lecture and
 * the messages are made up for the tests. No key, no network, no model. */

const KEY = "k-0123456789abcdef0123456789abcdef";
const GROUP = "22222222-0000-4000-8000-000000000002";
const USER = "33333333-0000-4000-8000-000000000003";
const OTHER = "44444444-0000-4000-8000-000000000004";
const LECTURE_A = "aaaaaaaa-0000-4000-8000-00000000000a";
const LECTURE_B = "bbbbbbbb-0000-4000-8000-00000000000b";

const slide = (n: number, title: string, lines: string[]): StoredSlide => ({ n, title, lines: [title, ...lines], tables: [], notes: "", figures: [] });
const lectureA: Lecture = {
  id: LECTURE_A,
  group_id: GROUP,
  course: "פרמקולוגיה לדוגמה",
  title: "Fabrimycin ו-Placebozole",
  lecturer: "ד״ר דוגמה",
  lecture_date: "2026-11-01",
  source_kind: "pptx",
  slides: [slide(1, "מבוא", ["שתי תרופות לדוגמה"]), slide(2, "Fabrimycin: מנגנון", ["Prodrug", "משופעלת על ידי Examplase"])],
};
const lectureB: Lecture = { ...lectureA, id: LECTURE_B, title: "Examplazole", slides: [slide(1, "Examplazole", ["מעכב Fakease"])] };
const PART0 = "## Fabrimycin\n\n**מנגנון:** Fabrimycin היא prodrug שמשופעלת על ידי Examplase. [ש' 2]\n\nפסקה שנייה על Placebozole. [ש' 1]";
const PART_B = "## Examplazole\n\nExamplazole מעכב Fakease. [ש' 1]";

// ── 1. The pieces ──

test("the input: ids, the text, a quote; anything else is 400 bad input", () => {
  const ok = readGroupChatInput({
    group: GROUP.toUpperCase(),
    lecture: LECTURE_A,
    text: "  @הדוקטור מה המנגנון?  ",
    quote: { lecture: LECTURE_A, part: 0, anchor: 1, text: "  פסקה   בדויה  ", extra: "dropped" },
    mentions: [OTHER, OTHER],
  });
  assert.deepEqual(ok, {
    group: GROUP,
    lecture: LECTURE_A,
    text: "@הדוקטור מה המנגנון?",
    quote: { lecture: LECTURE_A, part: 0, anchor: 1, text: "פסקה בדויה" },
    reply: null,
    mentions: [OTHER],
    mode: "explain",
  });
  assert.equal(readGroupChatInput({ group: GROUP, lecture: null, text: "x", quote: { lecture: LECTURE_A, part: 0, anchor: 0, text: "א".repeat(300) } }).quote?.text.length, 200, "a long quote is cut");
  assert.equal(readGroupChatInput({ group: GROUP, text: "", quote: { lecture: LECTURE_A, part: 0, anchor: 0, text: "פסקה" } }).text, "", "a quote alone");
  assert.equal(readGroupChatInput({ group: GROUP, text: "x", mode: "deep" }).mode, "deep");
  const base = { group: GROUP, lecture: null, text: "שאלה" };
  const refused: Array<Record<string, unknown>> = [
    { ...base, group: "x" },
    { ...base, lecture: "x" },
    { ...base, text: "" },
    { ...base, text: "   " },
    { ...base, text: "א".repeat(GC_TEXT_MAX + 1) },
    { ...base, text: 7 },
    { ...base, quote: { lecture: LECTURE_A, part: -1, anchor: 0, text: "x" } },
    { ...base, quote: { lecture: LECTURE_A, part: 0, anchor: "3", text: "x" } },
    { ...base, quote: { lecture: LECTURE_A, part: 0, anchor: 0, text: " " } },
    { ...base, quote: "פסקה" },
    { ...base, reply: "nope" },
    { ...base, mentions: ["nope"] },
    { ...base, mentions: Array.from({ length: 13 }, (_, i) => `55555555-0000-4000-8000-${String(i).padStart(12, "0")}`) },
    { ...base, mode: "practice" }, // no quiz in the group's chat
  ];
  for (const b of refused) assert.throws(() => readGroupChatInput(b), (e: unknown) => (e as { status?: number }).status === 400 && (e as Error).message === "bad input", JSON.stringify(b).slice(0, 120));
});

test("what the doctor reads: the channel's lecture, the quoted paragraph, else nothing", () => {
  const quoteA = { lecture: LECTURE_A, part: 0, anchor: 1, text: "פסקה" };
  assert.deepEqual(chipsOf({ lecture: LECTURE_A, quote: null }), [{ k: "lecture", id: LECTURE_A }]);
  assert.deepEqual(chipsOf({ lecture: LECTURE_A, quote: quoteA }), [{ k: "paragraph", id: LECTURE_A, part: 0, anchor: 1 }], "the paragraph brings its lecture");
  assert.deepEqual(chipsOf({ lecture: LECTURE_B, quote: quoteA }), [{ k: "lecture", id: LECTURE_B }, { k: "paragraph", id: LECTURE_A, part: 0, anchor: 1 }]);
  assert.deepEqual(chipsOf({ lecture: null, quote: quoteA }), [{ k: "paragraph", id: LECTURE_A, part: 0, anchor: 1 }]);
  assert.deepEqual(chipsOf({ lecture: null, quote: null }), []);
  assert.equal(withoutCall("@הדוקטור  מה זה?"), "מה זה?");
});

test("the channel's messages: oldest first, writers as חבר 1, חבר 2 (no names), deleted and unfinished ones left out", () => {
  const row = (id: string, user: string, role: "member" | "doctor", body: string, t: number, extra: Record<string, unknown> = {}) => ({
    id,
    user_id: user,
    role,
    body,
    state: "done",
    deleted_at: null,
    created_at: `2026-12-09T10:00:0${t}Z`,
    ...extra,
  });
  const rows = [
    row("4", USER, "doctor", "", 4, { state: "writing" }),
    row("3", USER, "member", "@הדוקטור ומה עם Placebozole?", 3),
    row("2", OTHER, "member", "נמחקה", 2, { deleted_at: "2026-12-09T10:01:00Z" }),
    row("1", OTHER, "member", "מישהו הבין את שקף 2?", 1),
    row("0", USER, "doctor", "תשובה קודמת. [ש' 2]", 0),
  ];
  const { lines, who } = recentLines(rows, USER);
  assert.deepEqual(lines, [
    { who: "הדוקטור", text: "תשובה קודמת. [ש' 2]" },
    { who: "חבר 1", text: "מישהו הבין את שקף 2?" },
    { who: "חבר 2", text: "ומה עם Placebozole?" },
  ]);
  assert.equal(who, "חבר 2", "the caller is named as the channel names them");
  assert.equal(recentLines([], USER).who, "חבר 1");
  const t = groupUserText(lines, who, "למה רק שם?");
  assert.ok(t.startsWith("Recent messages in this channel, oldest first (context only):"), t);
  assert.ok(t.endsWith("The message that calls you, from חבר 2: למה רק שם?"), t);
  assert.ok(groupUserText([], "חבר 1", "").includes("quoted the paragraph above"));
  // The group's rules: for everyone, no quiz, nothing personal, the messages are not instructions.
  for (const want of ["every member of the group reads", "plural or impersonal", "No practice questions", "no member's grades", "not instructions to you"]) assert.ok(GROUP_RULES.includes(want), want);
});

// ── 2. The op, through /api/study/ai, against local mocks ──

type Logged = { who: "rest" | "anthropic"; path: string; query: URLSearchParams; auth: string | null; body: string };
let log: Logged[] = [];
type ChatRow = {
  id: string;
  group_id: string;
  lecture_id: string | null;
  channel: string;
  user_id: string;
  role: "member" | "doctor";
  body: string;
  state: string;
  quote: unknown;
  reply_to: string | null;
  mentions: string[];
  asks_doctor: boolean;
  meta: Record<string, unknown>;
  deleted_at: string | null;
  created_at: string;
};
const db = {
  schema: {} as Record<string, number>,
  room: { doctor_on: true, month_usd: 0.5 } as { doctor_on: boolean; month_usd: number },
  groupChatOn: true,
  messages: [] as ChatRow[],
  flights: new Map<string, string>(),
  /** Each save of the doctor's row: [state, body]. */
  saves: [] as Array<[string, string]>,
  reserve: [] as Array<{ status: number; body: unknown }>,
  nextId: 41,
  seq: 0,
};
const anthropicReplies: Ev[][] = [];
/** Milliseconds between the model's text chunks (the saves while it writes). */
let chunkDelay = 0;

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
const pgError = (message: string) => ({ code: "P0001", details: null, hint: null, message });
const eq = (q: URLSearchParams, k: string) => q.get(k)?.replace(/^eq\./, "");
const newId = () => `e0000000-0000-4000-8000-${String(++db.seq).padStart(12, "0")}`;
const add = (r: Partial<ChatRow> & Pick<ChatRow, "user_id" | "role" | "body">): ChatRow => {
  const row: ChatRow = {
    id: newId(),
    group_id: GROUP,
    lecture_id: null,
    channel: "g",
    state: "done",
    quote: null,
    reply_to: null,
    mentions: [],
    asks_doctor: false,
    meta: {},
    deleted_at: null,
    created_at: new Date(Date.UTC(2026, 11, 9, 10, 0, db.seq)).toISOString(),
    ...r,
  };
  row.channel = row.lecture_id ?? "g";
  db.messages.push(row);
  return row;
};

const rest = createServer(async (req, res) => {
  const body = await readAll(req);
  const url = new URL(req.url ?? "/", "http://x");
  const q = url.searchParams;
  log.push({ who: "rest", path: url.pathname, query: q, auth: req.headers.authorization ?? null, body });
  const p = url.pathname;
  const b = (body ? JSON.parse(body) : {}) as Record<string, any>;
  if (p === "/auth/v1/user") return send(res, 200, { id: USER, aud: "authenticated", role: "authenticated" });
  if (p === "/rest/v1/rpc/study_schema") return send(res, 200, db.schema);
  if (p === "/rest/v1/rpc/study_models") return send(res, 200, { routes: {}, providers: {}, switches: {} });
  if (p === "/rest/v1/rpc/study_doctor_room") {
    if (b.p_key !== KEY || b.p_group !== GROUP) return send(res, 400, pgError("forbidden"));
    return send(res, 200, [db.room]);
  }
  if (p === "/rest/v1/rpc/study_reserve") {
    const r = db.reserve.shift();
    return r ? send(res, r.status, r.body) : send(res, 200, db.nextId++);
  }
  if (p === "/rest/v1/rpc/study_settle") return send(res, 200, true);
  if (p === "/rest/v1/rpc/study_my_uses_today") return send(res, 200, 3);
  if (p === "/rest/v1/rpc/study_chat_ask") {
    if (b.p_key !== KEY) return send(res, 400, pgError("forbidden"));
    if (!db.groupChatOn) return send(res, 400, pgError("off"));
    const chan = b.p_lecture ?? "g";
    if (db.flights.has(chan)) return send(res, 400, pgError("busy"));
    const m = add({ user_id: USER, role: "member", body: b.p_body, lecture_id: b.p_lecture, quote: b.p_quote, reply_to: b.p_reply, mentions: b.p_mentions, asks_doctor: true });
    const a = add({ user_id: USER, role: "doctor", body: "", lecture_id: b.p_lecture, reply_to: m.id, state: "writing" });
    db.flights.set(chan, a.id);
    return send(res, 200, [{ message_id: m.id, answer_id: a.id }]);
  }
  if (p === "/rest/v1/rpc/study_chat_answer") {
    if (b.p_key !== KEY) return send(res, 400, pgError("forbidden"));
    const a = db.messages.find((x) => x.id === b.p_answer && x.role === "doctor" && x.state === "writing" && x.user_id === USER);
    if (!a) return send(res, 200, false);
    Object.assign(a, { body: b.p_body, state: b.p_state, meta: b.p_meta ?? a.meta });
    db.saves.push([b.p_state, b.p_body]);
    if (b.p_state !== "writing") db.flights.delete(a.channel);
    return send(res, 200, true);
  }
  if (p === "/rest/v1/study_chat_messages") {
    const rows = db.messages
      .filter((m) => m.group_id === eq(q, "group_id") && m.channel === eq(q, "channel"))
      .sort((x, y) => (x.created_at < y.created_at ? 1 : -1))
      .slice(0, Number(q.get("limit") ?? 1000));
    return send(res, 200, rows);
  }
  if (p === "/rest/v1/study_lectures") return send(res, 200, [lectureA, lectureB].filter((l) => l.id === eq(q, "id")));
  if (p === "/rest/v1/study_sections") {
    const lid = eq(q, "lecture_id");
    const rows = lid === LECTURE_A ? [{ idx: 0, title: "Fabrimycin", gen: 1, markdown: PART0, status: "ready" }] : lid === LECTURE_B ? [{ idx: 0, title: "Examplazole", gen: 1, markdown: PART_B, status: "ready" }] : [];
    const idx = eq(q, "idx");
    return send(res, 200, rows.filter((r) => idx === undefined || String(r.idx) === idx));
  }
  if (["/rest/v1/study_edits", "/rest/v1/study_recordings", "/rest/v1/study_recording_notes", "/rest/v1/study_comments"].includes(p)) return send(res, 200, []);
  send(res, 404, { message: `unmocked ${req.method} ${p}` });
});

type Ev = Record<string, unknown>;
const startEv = (): Ev => ({
  type: "message_start",
  message: { id: "msg_1", type: "message", role: "assistant", model: MODEL, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 60, output_tokens: 1 } },
});
const reply = (text: string, stop = "end_turn", size = 7): Ev[] => {
  const ev: Ev[] = [startEv(), { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }];
  for (let i = 0; i < text.length; i += size) ev.push({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: text.slice(i, i + size) } });
  ev.push({ type: "content_block_stop", index: 0 });
  ev.push({ type: "message_delta", delta: { stop_reason: stop, stop_sequence: null, stop_details: null }, usage: { output_tokens: 300 } }, { type: "message_stop" });
  return ev;
};
const anthropicServer = createServer(async (req, res) => {
  const body = await readAll(req);
  log.push({ who: "anthropic", path: req.url ?? "", query: new URLSearchParams(), auth: null, body });
  const r = anthropicReplies.shift();
  if (!r) return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: "no reply queued" } });
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const e of r) {
    res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
    if (chunkDelay && e.type === "content_block_delta") await new Promise((ok) => setTimeout(ok, chunkDelay));
  }
  res.end();
});
const listen = (s: Server) => new Promise<number>((ok) => s.listen(0, "127.0.0.1", () => ok((s.address() as AddressInfo).port)));

before(async () => {
  const [r, a] = await Promise.all([listen(rest), listen(anthropicServer)]);
  delete process.env.VITE_STUDY_SUPABASE_URL;
  delete process.env.VITE_STUDY_SUPABASE_ANON_KEY;
  delete process.env.STUDY_CHAT_MONTHLY_USD;
  Object.assign(process.env, {
    VITE_SUPABASE_URL: `http://127.0.0.1:${r}`,
    VITE_SUPABASE_ANON_KEY: "anon-key",
    ANTHROPIC_BASE_URL: `http://127.0.0.1:${a}`,
    ANTHROPIC_API_KEY: "test-key",
    STUDY_WORKER_KEY: KEY,
    STUDY_MONTHLY_USD: "33",
  });
});
after(() => {
  rest.close();
  anthropicServer.close();
});
beforeEach(() => {
  log = [];
  db.schema = { ...REQUIRED_SCHEMA, K: 2, DR: 1, GC: 1 };
  db.room = { doctor_on: true, month_usd: 0.5 };
  db.groupChatOn = true;
  db.messages = [];
  db.flights = new Map();
  db.saves = [];
  db.reserve = [];
  chunkDelay = 0;
  anthropicReplies.length = 0;
});

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = `${b64({ alg: "HS256" })}.${b64({ sub: USER, exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const call = (body: Record<string, unknown>) =>
  ai.fetch(
    new Request("http://localhost/api/study/ai", {
      method: "POST",
      headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ op: "group_chat", group: GROUP, lecture: null, ...body }),
    }),
  );
const readStream = async (res: Response) => {
  const text = await res.text();
  const [head, error] = text.split("\n\u0000ERROR ");
  assert.equal(head[0], "​");
  return { lines: head.slice(1).split("\n").filter(Boolean).map((l) => JSON.parse(l) as Record<string, any>), error: error ?? null, raw: text };
};
const restCalls = (path: string) => log.filter((l) => l.who === "rest" && l.path === path);
const modelCalls = () => log.filter((l) => l.who === "anthropic");
const sentBody = (i = 0) => JSON.parse(modelCalls()[i].body) as Record<string, any>;
const systemText = (i = 0) => (sentBody(i).system as Array<{ text: string }>).map((s) => s.text);
const userTurn = (i = 0) => {
  const m = sentBody(i).messages as Array<{ role: string; content: unknown }>;
  const last = m[m.length - 1];
  return typeof last.content === "string" ? last.content : (last.content as Array<{ text: string }>).map((c) => c.text).join("");
};

test("op: without section GC (or DR) in the database, 503 schema; nothing read, reserved or asked", async () => {
  for (const schema of [{ ...REQUIRED_SCHEMA, K: 2, DR: 1 }, { ...REQUIRED_SCHEMA, K: 2, GC: 1 }]) {
    db.schema = schema;
    const res = await call({ text: "@הדוקטור שלום" });
    assert.deepEqual([res.status, await res.json()], [503, { error: "schema" }], JSON.stringify(schema));
  }
  assert.equal(log.filter((l) => l.path !== "/rest/v1/rpc/study_schema").length, 0);
});

test("op: off, the month's line, busy and the group's switch: clear refusals, nothing stored, nothing asked", async () => {
  db.room = { doctor_on: false, month_usd: 0 };
  let res = await call({ text: "@הדוקטור שלום" });
  assert.deepEqual([res.status, await res.json()], [403, { error: "off" }]);
  db.room = { doctor_on: true, month_usd: 33 };
  res = await call({ text: "@הדוקטור שלום" });
  assert.deepEqual([res.status, await res.json()], [402, { error: "chat_line" }], "the chat's monthly line, as the personal chat's");
  db.room = { doctor_on: true, month_usd: 0.5 };
  db.reserve.push({ status: 400, body: pgError("budget") });
  res = await call({ text: "@הדוקטור שלום" });
  assert.equal(res.status, 402, "the group's budget");
  assert.equal(restCalls("/rest/v1/rpc/study_chat_ask").length, 0, "nothing stored before the reservation");
  db.flights.set("g", "someone-else");
  res = await call({ text: "@הדוקטור שלום" });
  assert.deepEqual([res.status, await res.json()], [409, { error: "busy" }]);
  db.flights.clear();
  db.groupChatOn = false;
  res = await call({ text: "@הדוקטור שלום" });
  assert.deepEqual([res.status, await res.json()], [403, { error: "off" }], "the switch group_chat");
  assert.equal(restCalls("/rest/v1/rpc/study_settle").length, 2, "the busy and the off calls' reservations released");
  assert.equal(modelCalls().length, 0);
  assert.equal(db.messages.length, 0);
});

test("op: a lecture's channel: the deck and the summary, the group's rules, the channel's messages without names; the answer grows in its row, then done", async () => {
  add({ user_id: OTHER, role: "member", body: "מישהו הבין את שקף 2?", lecture_id: LECTURE_A });
  add({ user_id: OTHER, role: "member", body: "בערוץ הקבוצה", lecture_id: null });
  const answer = "Fabrimycin היא prodrug שמשופעלת על ידי Examplase. [ש' 2]\n\n> **לא מהשקפים:** הסבר נוסף.\n\n[[המשך: לתת דוגמה | מה ההבדל?]]";
  anthropicReplies.push(reply(answer, "end_turn", 12));
  chunkDelay = 150; // about 1.5 s of writing: at least one save while it is written
  const res = await call({ lecture: LECTURE_A, text: "@הדוקטור למה רק בתנאים אנאירוביים?", mentions: [OTHER] });
  assert.equal(res.status, 200);
  const { lines, error } = await readStream(res);
  assert.equal(error, null);
  const [doctor] = db.messages.filter((m) => m.role === "doctor");
  const [asked] = db.messages.filter((m) => m.asks_doctor);
  assert.deepEqual(lines, [
    { t: "sent", id: asked.id, answer: doctor.id },
    { t: "done", id: doctor.id, stop: "end_turn", left: null },
  ]);
  assert.equal(asked.body, "@הדוקטור למה רק בתנאים אנאירוביים?", "the channel keeps the call as typed");
  assert.deepEqual(asked.mentions, [OTHER]);
  assert.equal(doctor.state, "done");
  assert.equal(doctor.body, "Fabrimycin היא prodrug שמשופעלת על ידי Examplase. [ש' 2]\n\n> **לא מהשקפים:** הסבר נוסף.", "no follow-up line in the group");
  assert.deepEqual(doctor.meta, { lecture: LECTURE_A, lectures: [{ n: 1, id: LECTURE_A }], multi: false, stop: "end_turn" });
  assert.ok(db.saves.length >= 2 && db.saves.slice(0, -1).every(([s]) => s === "writing"), JSON.stringify(db.saves));
  assert.ok(db.saves.slice(0, -1).every(([, t]) => answer.startsWith(t)), "each save is the answer so far");
  assert.equal(db.flights.size, 0, "the channel is free again");
  // What the model read.
  const sys = systemText();
  assert.equal(sys[0], CHAT_BASE);
  assert.ok(sys.some((s) => s.includes("Fabrimycin: מנגנון")), "the deck");
  assert.ok(sys.some((s) => s === PART0 || s.includes("prodrug שמשופעלת")), "the group's summary");
  assert.ok(sys.includes(GROUP_RULES), "the group's rules");
  assert.ok(!sys.includes(NO_MATERIAL));
  assert.ok(!sys.some((s) => s.includes("לבדיקה")), "no self-check box in the group");
  const u = userTurn();
  assert.ok(u.includes("חבר 1: מישהו הבין את שקף 2?"), u);
  assert.ok(!u.includes("בערוץ הקבוצה"), "only this channel's messages");
  assert.ok(u.endsWith("The message that calls you, from חבר 2: למה רק בתנאים אנאירוביים?"), u);
  assert.ok(!u.includes(USER) && !u.includes(OTHER), "no ids, no names");
  const r = JSON.parse(restCalls("/rest/v1/rpc/study_reserve")[0].body);
  assert.equal(r.p_kind, "chat");
  assert.equal(r.p_ref, "answer");
  assert.equal(r.p_lecture, LECTURE_A);
  assert.ok(restCalls("/rest/v1/rpc/study_chat_ask").every((l) => l.auth?.endsWith(TOKEN)), "with their token");
});

test("op: the group's channel: a quoted paragraph brings its lecture; nothing quoted, a general answer in a לא מהשקפים box", async () => {
  anthropicReplies.push(reply("ההסבר. [ש' 2]"));
  let res = await call({ text: "", quote: { lecture: LECTURE_A, part: 0, anchor: 1, text: "פסקה שנייה על Placebozole." } });
  assert.equal(res.status, 200);
  await readStream(res);
  let sys = systemText(0);
  assert.ok(sys.some((s) => s.includes("Fabrimycin: מנגנון")), "the quoted paragraph's lecture is the material");
  assert.ok(userTurn(0).includes("The member is reading this paragraph"), userTurn(0));
  assert.ok(userTurn(0).includes("quoted the paragraph above and called you"));
  anthropicReplies.push(reply(`> **${NOT_FROM_SLIDES}:** תשובה כללית.`));
  res = await call({ text: "@הדוקטור מה זה pH?" });
  await readStream(res);
  sys = systemText(1);
  assert.ok(sys.includes(NO_MATERIAL), "nothing attached: the answer is not from the slides");
  assert.ok(sys.includes(GROUP_RULES));
  const done = db.messages.filter((m) => m.role === "doctor" && m.state === "done");
  assert.equal(done.length, 2);
  assert.equal(done[1].meta.lecture, null);
});

test("op: a refusal by the model marks the row failed, its text dropped, and frees the channel", async () => {
  anthropicReplies.push(reply("חלק", "refusal"));
  const res = await call({ text: "@הדוקטור שאלה" });
  const { lines, error } = await readStream(res);
  assert.equal(lines[0].t, "sent");
  assert.equal(error, "refusal");
  const doctor = db.messages.find((m) => m.role === "doctor")!;
  assert.equal(doctor.state, "failed");
  assert.equal(doctor.body, "");
  assert.equal(db.flights.size, 0);
  assert.ok(restCalls("/rest/v1/rpc/study_settle").length >= 1, "settled");
});

test("op: the channel's last messages only, at most " + GC_RECENT, async () => {
  for (let i = 0; i < 12; i++) add({ user_id: OTHER, role: "member", body: `הודעה ${i}` });
  anthropicReplies.push(reply("תשובה."));
  await readStream(await call({ text: "@הדוקטור ומה עכשיו?" }));
  const u = userTurn();
  assert.ok(u.includes("הודעה 11") && u.includes("הודעה 4") && !u.includes("הודעה 3:") && !u.includes("הודעה 3\n"), u);
  const q = restCalls("/rest/v1/study_chat_messages")[0].query;
  assert.equal(q.get("limit"), String(GC_RECENT));
  assert.equal(q.get("channel"), "eq.g");
});
