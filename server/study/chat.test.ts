import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import ai from "../../api/study/ai.js";
import { POLICY } from "./budget.js";
import {
  actBody,
  answerLines,
  chatHistory,
  chatMessages,
  checkQuick,
  readChatInput,
  readStyle,
  renumber,
  type MessageRow,
} from "./chat.js";
import { CHAT_LIMITS, CHAT_MAX_TOKENS, DAILY_CHATS } from "./limits.js";
import {
  CHAT_BASE,
  CHECK_BOX,
  chatModeText,
  DEFAULT_STYLE,
  EXAM_BOX,
  followUps,
  hintText,
  memoryBlock,
  NO_MATERIAL,
  NOT_FROM_SLIDES,
  questionText,
  QUICK_TASK,
  talkText,
  WRONG_TASK,
  type ChatQuestion,
} from "./prompts/doctor.js";
import { lectureBlock, MODEL, REQUIRED_SCHEMA, type Lecture, type StoredSlide } from "./study.js";

/* הדוקטור (docs/study/doctor.md): the op "chat" — its input, the request
 * each act builds and the stream — first as pure functions, then through
 * /api/study/ai against local mocks of PostgREST, Auth and Anthropic. The
 * mock answers each RPC as section DR's SQL does (its keys only where the
 * member answered, a held question left out); supabase/tests/study.sql
 * checks the SQL itself. The lecture, the questions and the answers are made
 * up for the tests. No key, no network, no model. */

// ── The fixtures ──

const KEY = "k-0123456789abcdef0123456789abcdef";
const GROUP = "22222222-0000-4000-8000-000000000002";
const USER = "33333333-0000-4000-8000-000000000003";
const LECTURE_A = "aaaaaaaa-0000-4000-8000-00000000000a";
const LECTURE_B = "bbbbbbbb-0000-4000-8000-00000000000b";
const CHAT = "c4a70000-0000-4000-8000-000000000001";
const Q1 = "91000000-0000-4000-8000-000000000001";
const Q2 = "91000000-0000-4000-8000-000000000002";
const Q3 = "91000000-0000-4000-8000-000000000003";
const QH = "91000000-0000-4000-8000-0000000000ff";

const slide = (n: number, title: string, lines: string[]): StoredSlide => ({ n, title, lines: [title, ...lines], tables: [], notes: "", figures: [] });
const lectureA: Lecture = {
  id: LECTURE_A,
  group_id: GROUP,
  course: "פרמקולוגיה לדוגמה",
  title: "Fabrimycin ו-Placebozole",
  lecturer: "ד״ר דוגמה",
  lecture_date: "2026-11-01",
  source_kind: "pptx",
  slides: [
    slide(1, "מבוא", ["שתי תרופות לדוגמה"]),
    slide(2, "Fabrimycin: מנגנון", ["Prodrug", "משופעלת על ידי Examplase בתנאים אנאירוביים"]),
    slide(3, "Fabrimycin: תופעות לוואי", ["Metallic taste"]),
  ],
};
const lectureB: Lecture = { ...lectureA, id: LECTURE_B, title: "Examplazole", slides: [slide(1, "Examplazole", ["מעכב Fakease"])] };
const PART0 = "## Fabrimycin\n\n**מנגנון:** Fabrimycin היא prodrug שמשופעלת על ידי Examplase. [ש' 2]\n\n- **תופעות לוואי:** Metallic taste. [ש' 3]";
const PART_B = "## Examplazole\n\nExamplazole מעכב Fakease. [ש' 1]";

type Q = {
  id: string;
  lecture_id: string | null;
  vignette: string;
  question: string;
  options: string[];
  slides: number[];
  topic: string;
  answer: number;
  explanations: string[];
  takeaway: string;
  held: boolean;
};
const bankQ = (id: string, question: string, extra: Partial<Q> = {}): Q => ({
  id,
  lecture_id: LECTURE_A,
  vignette: "",
  question,
  options: ["Examplase", "Fakease", "Placebase", "Samplase"],
  slides: [2],
  topic: "מנגנון",
  answer: 0,
  explanations: ["SECRET-EXPL-A", "SECRET-EXPL-B", "SECRET-EXPL-C", "SECRET-EXPL-D"],
  takeaway: "SECRET-TAKEAWAY",
  held: false,
  ...extra,
});

// ── SSE, as the API streams it ──

type Ev = Record<string, unknown>;
const startEv = (): Ev => ({
  type: "message_start",
  message: { id: "msg_1", type: "message", role: "assistant", model: MODEL, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 60, output_tokens: 1 } },
});
const textEvs = (index: number, text: string, size = 7): Ev[] => {
  const ev: Ev[] = [{ type: "content_block_start", index, content_block: { type: "text", text: "" } }];
  for (let i = 0; i < text.length; i += size) ev.push({ type: "content_block_delta", index, delta: { type: "text_delta", text: text.slice(i, i + size) } });
  ev.push({ type: "content_block_stop", index });
  return ev;
};
const endEvs = (stop: string): Ev[] => [
  { type: "message_delta", delta: { stop_reason: stop, stop_sequence: null, stop_details: null }, usage: { output_tokens: 300 } },
  { type: "message_stop" },
];
const sse = (events: Ev[]) => events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
const reply = (text: string, stop = "end_turn") => [startEv(), ...textEvs(0, text), ...endEvs(stop)];

// ── 1. The pieces ──

test("the input: ids only, the limits, the acts; anything else is 400 bad input", () => {
  const ok = readChatInput({
    group: GROUP.toUpperCase(),
    chat: null,
    mode: "explain",
    level: "normal",
    text: "  מה המנגנון?  ",
    context: [{ k: "lecture", id: LECTURE_A, label: "dropped", body: "never read" }, { k: "mistakes" }],
  });
  assert.deepEqual(ok, {
    group: GROUP,
    chat: null,
    mode: "explain",
    level: "normal",
    style: DEFAULT_STYLE,
    text: "מה המנגנון?",
    context: [{ k: "lecture", id: LECTURE_A }, { k: "mistakes" }],
    act: null,
  });
  const base = { group: GROUP, mode: "practice", level: "basic", text: "x" };
  assert.deepEqual(readChatInput({ ...base, text: "", act: { k: "next" } }).act, { k: "next" });
  assert.deepEqual(readChatInput({ ...base, text: "", act: { k: "talk", q: Q1, choice: 2 } }).act, { k: "talk", q: Q1, quick: false, choice: 2 });
  assert.deepEqual(readChatInput({ ...base, chat: CHAT, act: { k: "hint", q: Q1, quick: true } }).act, { k: "hint", q: Q1, quick: true });
  const refused: Array<Record<string, unknown>> = [
    { ...base, group: "x" },
    { ...base, mode: "chat" },
    { ...base, level: "expert" },
    { ...base, text: "" }, // nothing to answer
    { ...base, text: "א".repeat(CHAT_LIMITS.text + 1) },
    { ...base, text: 7 },
    { ...base, chat: "not-a-chat" },
    { ...base, context: [{ k: "lecture" }] },
    { ...base, context: [{ k: "file", id: LECTURE_A }] },
    { ...base, context: [{ k: "paragraph", id: LECTURE_A, part: -1, anchor: 0 }] },
    { ...base, context: [{ k: "topic", course: LECTURE_A, q: "" }] },
    { ...base, context: [{ k: "lecture", id: LECTURE_A }, { k: "lecture", id: LECTURE_A }] },
    { ...base, context: [{ k: "mistakes" }, { k: "mistakes" }] },
    { ...base, context: [1, 2, 3, 4, 5].map((n) => ({ k: "slide", id: LECTURE_A, n })) },
    { ...base, context: [{ k: "questions", ids: Array.from({ length: 11 }, (_, i) => `91000000-0000-4000-8000-${String(i).padStart(12, "0")}`) }] },
    { ...base, mode: "explain", act: { k: "next" } }, // a question only in תרגול
    { ...base, act: { k: "talk", q: "x" } },
    { ...base, act: { k: "talk", q: Q1, choice: 9 } },
    { ...base, act: { k: "wrong" } }, // no chat to check
    { ...base, act: { k: "hint", q: Q1, quick: true } }, // a quick question lives in a chat
    { ...base, act: { k: "sing" } },
    { ...base, style: "short" },
    { ...base, style: [] },
    { ...base, style: { length: "huge" } },
    { ...base, style: { terms: "fr" } },
    { ...base, style: { exam: "yes" } },
    { ...base, style: { check: 1 } },
    { ...base, style: { voice: "calm" } }, // a setting the server does not know
  ];
  for (const b of refused) assert.throws(() => readChatInput(b), (e: unknown) => (e as { status?: number; message?: string }).status === 400 && (e as Error).message === "bad input", JSON.stringify(b).slice(0, 120));
});

test("the answer settings: absent is the defaults, each key on its own, nothing else", () => {
  assert.deepEqual(DEFAULT_STYLE, { length: "normal", terms: "en", exam: true, check: false });
  assert.deepEqual(readStyle(undefined), DEFAULT_STYLE);
  assert.deepEqual(readStyle(null), DEFAULT_STYLE);
  assert.deepEqual(readStyle({}), DEFAULT_STYLE);
  assert.deepEqual(readStyle({ length: "short" }), { ...DEFAULT_STYLE, length: "short" });
  assert.deepEqual(readStyle({ length: "long", terms: "he", exam: false, check: true }), { length: "long", terms: "he", exam: false, check: true });
  const base = { group: GROUP, mode: "explain", level: "normal", text: "x" };
  assert.deepEqual(readChatInput({ ...base, style: { check: true } }).style, { ...DEFAULT_STYLE, check: true });
  // The defaults add only the exam box; each setting adds its own line to the last block.
  const plain = chatModeText("explain", "normal");
  assert.ok(plain.includes(`"> **${EXAM_BOX}:** ..."`) && !plain.includes("LENGTH:") && !plain.includes("TERMS:") && !plain.includes(CHECK_BOX), plain);
  const all = chatModeText("deep", "advanced", { length: "short", terms: "he", exam: true, check: true });
  for (const want of ["LENGTH: short", "TERMS:", "(משתני לולאה)", `"> **${EXAM_BOX}:** ..."`, `"> **${CHECK_BOX}:** ...?"`, "Never give its answer"]) assert.ok(all.includes(want), want);
  assert.ok(chatModeText("explain", "normal", { ...DEFAULT_STYLE, length: "long" }).includes("LENGTH: detailed"));
  assert.ok(!chatModeText("explain", "normal", { ...DEFAULT_STYLE, exam: false }).includes(EXAM_BOX), "the exam box off");
  // תרגול asks its own questions: no exam box and no self-check there.
  const practice = chatModeText("practice", "normal", { ...DEFAULT_STYLE, check: true });
  assert.ok(!practice.includes(EXAM_BOX) && !practice.includes(CHECK_BOX), practice);
});

test("what a tap says in the chat: gender-neutral, the talk names its question", () => {
  assert.equal(actBody({ k: "next" }, "", null), "שאלה הבאה");
  assert.equal(actBody({ k: "hint", q: Q1, quick: false }, "", null), "רמז");
  assert.equal(actBody({ k: "wrong" }, "", null), "נראה לי שזה לא נכון");
  assert.equal(actBody({ k: "talk", q: Q1, quick: false, choice: 1 }, "", "מה   מפעיל את\nFabrimycin?"), "לדבר על השאלה: מה מפעיל את Fabrimycin?");
  assert.equal(actBody({ k: "next" }, "עוד אחת", null), "עוד אחת", "their own words win");
});

test("follow-ups: the last line becomes chips (at most 3), the text keeps the rest; a cut line is dropped", () => {
  assert.deepEqual(followUps("תשובה. [ש' 2]\n\n[[המשך: לתת דוגמה | מה ההבדל מ-Tinidazole? | להסביר שוב]]"), {
    text: "תשובה. [ש' 2]",
    follow: ["לתת דוגמה", "מה ההבדל מ-Tinidazole?", "להסביר שוב"],
  });
  assert.deepEqual(followUps("תשובה.\n[[המשך: א | ב | ג | ד]]").follow, ["א", "ב", "ג"]);
  assert.deepEqual(followUps("תשובה בלי שורה. [ש' 2]"), { text: "תשובה בלי שורה. [ש' 2]", follow: [] });
  assert.deepEqual(followUps("תשובה שנעצרה.\n[[המשך: לתת דו"), { text: "תשובה שנעצרה.", follow: [] });
  // The frozen text asks for the line, and allows the first person only ungendered.
  assert.match(CHAT_BASE, /\[\[המשך: first \| second \| third\]\]/);
  assert.match(CHAT_BASE, /Never a present-tense first person/);
  assert.ok(CHAT_BASE.includes(`"> **${NOT_FROM_SLIDES}:** ..."`), "the box beyond the slides");
  // Each mode and level is its own last block, which says earlier answers may follow another mode.
  const texts = (["explain", "deep", "practice"] as const).map((mode) => chatModeText(mode, "normal"));
  assert.equal(new Set(texts).size, 3);
  for (const [i, mode] of (["הסבר", "העמקה", "תרגול"] as const).entries()) {
    assert.ok(texts[i].startsWith("THIS ANSWER\n") && texts[i].includes(`MODE: ${mode}`) && texts[i].includes("LEVEL: רגיל"), texts[i]);
    assert.match(texts[i], /earlier answers in this chat may follow another mode/);
  }
  assert.ok(!CHAT_BASE.includes("MODE:") && !CHAT_BASE.includes("LEVEL:"), "the frozen text is the same for every mode and level");
});

test("the stream never shows the follow-up line, and sends the final text exactly", async () => {
  const got: string[] = [];
  const lines = answerLines((l) => got.push(l), 5);
  const full = "Fabrimycin [ש' 2] היא [[לא שורה]] prodrug.\n[[המשך: עוד | ועוד]]";
  for (let i = 0; i < full.length; i += 3) lines.push(full.slice(i, i + 3));
  lines.end(followUps(full).text);
  const shown = got.map((l) => JSON.parse(l) as { t: string; d: string }).map((l) => l.d).join("");
  assert.equal(shown, "Fabrimycin [ש' 2] היא [[לא שורה]] prodrug.");
  assert.ok(!shown.includes("המשך"));
});

test("the history: the last 8, cut, one side at a time, starting with theirs; tags renumbered to this request", () => {
  const rows: MessageRow[] = [
    { id: "0", role: "doctor", body: "שאלה ראשונה של הדוקטור", question_id: Q1, meta: null },
    { id: "1", role: "member", body: "x".repeat(CHAT_LIMITS.historyChars + 50), question_id: null, meta: {} },
    { id: "2", role: "doctor", body: "תשובה. [הרצאה 2 · ש' 5] ועוד [הרצאה 1 · ש' 2]", question_id: null, meta: { lectures: [{ n: 1, id: LECTURE_A }, { n: 2, id: LECTURE_B }], multi: true } },
    { id: "3", role: "member", body: "ניסיון שנכשל", question_id: null, meta: {} },
    { id: "4", role: "member", body: "ועכשיו?", question_id: null, meta: {} },
    { id: "5", role: "doctor", body: "רק הרצאה אחת. [ש' 2]", question_id: null, meta: { lectures: [{ n: 1, id: LECTURE_A }], multi: false } },
  ];
  const now = { list: [{ n: 1, id: LECTURE_B }, { n: 2, id: LECTURE_A }], multi: true };
  const h = chatHistory(rows, now, new Map([["5", "(a note)"]]));
  assert.deepEqual(
    h.map((m) => m.role),
    ["user", "assistant", "user", "assistant"],
  );
  assert.equal([...(h[0].content as string)].length, CHAT_LIMITS.historyChars, "cut at 4,000 characters");
  assert.equal(h[1].content, "תשובה. [הרצאה 1 · ש' 5] ועוד [הרצאה 2 · ש' 2]");
  assert.equal(h[2].content, "ניסיון שנכשל\n\nועכשיו?", "two of theirs in a row are one turn");
  assert.equal(h[3].content, "רק הרצאה אחת. [הרצאה 2 · ש' 2]\n\n(a note)");
  // A lecture no longer in the material loses its number; one lecture now keeps the plain tag.
  assert.equal(renumber("[הרצאה 2 · ש' 5]", { list: [{ n: 2, id: LECTURE_B }], multi: true }, { list: [{ n: 1, id: LECTURE_A }], multi: false }), "[ש' 5]");
  assert.equal(renumber("[ש' 5]", { list: [{ n: 1, id: LECTURE_A }], multi: false }, { list: [{ n: 1, id: LECTURE_A }], multi: false }), "[ש' 5]");
  // The new turn joins a last turn of theirs (an answer that failed).
  assert.deepEqual(chatMessages([{ role: "user", content: "קודם" }], "עכשיו"), [{ role: "user", content: "קודם\n\nעכשיו" }]);
  assert.equal(rows.slice(-CHAT_LIMITS.history).length <= 8, true);
});

test("a question's text has its key only when they answered it", () => {
  const q: ChatQuestion = {
    where: "this lecture, slides 2",
    vignette: "",
    question: "מה מפעיל את Fabrimycin?",
    options: ["Examplase", "Fakease"],
    answered: false,
    choice: null,
    correct: null,
    answer: null,
    explanations: null,
    takeaway: null,
  };
  const open = questionText(q);
  assert.match(open, /א\. Examplase\nב\. Fakease/);
  assert.match(open, /has not answered it: its key is not given/);
  assert.doesNotMatch(open, /correct answer/);
  const done = questionText({ ...q, answered: true, choice: 1, correct: false, answer: 0, explanations: ["כי", "לא"], takeaway: "לזכור" });
  assert.match(done, /The member answered ב \(wrong\)\.\nThe correct answer: א\./);
  assert.match(done, /Takeaway: לזכור/);
  assert.match(hintText(q, ""), /^Write one hint/);
  assert.match(hintText({ ...q, answered: true, answer: 0, choice: 1 }, ""), /do not give it away/);
  assert.match(talkText({ ...q, answered: true, answer: 0, choice: 1 }, "למה?"), /The member's message: למה\?$/);
});

test("a quick question is kept only with four distinct options and a key among them", () => {
  const good = { stem: "מה מפעיל את Fabrimycin?", options: ["Examplase", "Fakease", "Placebase", "Samplase"], answer: 2, why: "כך כתוב. [ש' 2]" };
  assert.deepEqual(checkQuick(JSON.stringify(good)), good);
  assert.equal(checkQuick(JSON.stringify({ ...good, options: good.options.slice(0, 3) })), null);
  assert.equal(checkQuick(JSON.stringify({ ...good, answer: 4 })), null);
  assert.equal(checkQuick(JSON.stringify({ ...good, options: ["א", "א", "ב", "ג"] })), null);
  assert.equal(checkQuick('{"stem": "cut sh'), null);
});

test("the memory block: their weak topics and the days to their exam, nothing else", () => {
  const b = memoryBlock(
    [
      { kind: "topic", value: "אמבות" },
      { kind: "exam", value: "2026-12-28" },
    ],
    "2026-12-08",
  );
  assert.match(b!, /mostly wrong: אמבות\./);
  assert.match(b!, /exam is in 20 days \(2026-12-28\)/);
  assert.equal(memoryBlock([], "2026-12-08"), null);
});

// ── 2. The op, through /api/study/ai, against local mocks ──

type Logged = { who: "rest" | "anthropic"; path: string; query: URLSearchParams; auth: string | null; body: string };
let log: Logged[] = [];
type Msg = { id: string; chat_id: string; role: string; body: string; question_id: string | null; meta: Record<string, unknown>; created_at: string };
const db = {
  schema: {} as Record<string, number>,
  room: { doctor_on: true, month_usd: 0.5 } as { doctor_on: boolean; month_usd: number },
  chats: [] as Array<{ id: string; group_id: string; user_id: string; title: string; mode: string; level: string; context: unknown; pinned: boolean }>,
  messages: [] as Msg[],
  quickKeys: new Map<string, { answer: number; why: string; choice: number | null }>(),
  questions: [] as Q[],
  /** Their answers: question → their last choice. */
  answers: new Map<string, number>(),
  mistakes: [] as string[],
  prefs: null as null | { memory_on: boolean },
  memory: [] as Array<{ item: string; kind: string; value: string; source: string }>,
  reserve: [] as Array<{ status: number; body: unknown }>,
  nextId: 41,
  uses: 3,
  seq: 0,
};
const anthropicReplies: Ev[][] = [];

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
const pgError = (message: string) => ({ status: 400, body: { code: "P0001", details: null, hint: null, message } });
const eq = (q: URLSearchParams, k: string) => q.get(k)?.replace(/^eq\./, "");
const newId = () => `e0000000-0000-4000-8000-${String(++db.seq).padStart(12, "0")}`;

/** study_doctor_questions as the SQL answers it: the group's, in the order
 *  asked, never a held one; the key and their choice only where they answered. */
const doctorQuestions = (ids: string[]) =>
  ids
    .map((id) => db.questions.find((q) => q.id === id))
    .filter((q): q is Q => !!q && !q.held)
    .map((q) => {
      const answered = db.answers.has(q.id);
      const choice = answered ? db.answers.get(q.id)! : null;
      return {
        id: q.id,
        lecture_id: q.lecture_id,
        exam_id: null,
        exam_no: null,
        vignette: q.vignette,
        question: q.question,
        options: q.options,
        slides: q.slides,
        topic: q.topic,
        practice: true,
        answered,
        choice,
        correct: answered ? choice === q.answer : null,
        answer: answered ? q.answer : null,
        explanations: answered ? q.explanations : null,
        takeaway: answered ? q.takeaway : null,
      };
    });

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
    if (b.p_key !== KEY || b.p_group !== GROUP) return send(res, 400, pgError("forbidden").body);
    return send(res, 200, [db.room]);
  }
  if (p === "/rest/v1/rpc/study_reserve") {
    const r = db.reserve.shift();
    return r ? send(res, r.status, r.body) : send(res, 200, db.nextId++);
  }
  if (p === "/rest/v1/rpc/study_settle") return send(res, 200, true);
  if (p === "/rest/v1/rpc/study_my_uses_today") return send(res, 200, db.uses);
  if (p === "/rest/v1/rpc/study_doctor_open") {
    if (b.p_key !== KEY) return send(res, 400, pgError("forbidden").body);
    if (b.p_chat) {
      const c = db.chats.find((x) => x.id === b.p_chat && x.user_id === USER);
      if (!c) return send(res, 400, pgError("chat not found").body);
      Object.assign(c, { mode: b.p_mode, level: b.p_level, context: b.p_context });
      return send(res, 200, c);
    }
    const c = { id: newId(), group_id: b.p_group, user_id: USER, title: "", mode: b.p_mode, level: b.p_level, context: b.p_context, pinned: false };
    db.chats.push(c);
    return send(res, 200, c);
  }
  if (p === "/rest/v1/rpc/study_doctor_add") {
    if (b.p_key !== KEY) return send(res, 400, pgError("forbidden").body);
    const c = db.chats.find((x) => x.id === b.p_chat);
    if (!c) return send(res, 400, pgError("chat not found").body);
    const m: Msg = { id: newId(), chat_id: c.id, role: b.p_role, body: b.p_body, question_id: b.p_question, meta: b.p_meta, created_at: new Date(Date.now() + db.seq).toISOString() };
    db.messages.push(m);
    if (!c.title && b.p_role === "member") c.title = String(b.p_body).replace(/\s+/g, " ").trim().slice(0, 60);
    return send(res, 200, m.id);
  }
  if (p === "/rest/v1/rpc/study_doctor_quick_key") {
    if (b.p_key !== KEY) return send(res, 400, pgError("forbidden").body);
    db.quickKeys.set(b.p_message, { answer: b.p_answer, why: b.p_why, choice: null });
    return send(res, 200, null);
  }
  if (p === "/rest/v1/rpc/study_doctor_quick_answer") {
    const k = db.quickKeys.get(b.p_message);
    if (!k) return send(res, 400, pgError("message not found").body);
    if (k.choice === null) {
      if (b.p_choice === null || b.p_choice === undefined) return send(res, 400, pgError("bad choice").body);
      k.choice = b.p_choice;
    }
    return send(res, 200, [{ answer: k.answer, correct: k.choice === k.answer, why: k.why, choice: k.choice }]);
  }
  if (p === "/rest/v1/rpc/study_doctor_question") {
    const skip = new Set<string>(b.p_skip ?? []);
    const row = db.questions.find((x) => !x.held && !skip.has(x.id) && (b.p_lectures as string[]).includes(x.lecture_id ?? ""));
    return send(res, 200, row ? [{ id: row.id, lecture_id: row.lecture_id, vignette: row.vignette, question: row.question, options: row.options, slides: row.slides, topic: row.topic }] : []);
  }
  if (p === "/rest/v1/rpc/study_doctor_questions") return send(res, 200, doctorQuestions(b.p_ids));
  if (p === "/rest/v1/rpc/study_my_mistakes") return send(res, 200, db.mistakes.map((id, i) => ({ question_id: id, wrong_at: `2026-12-0${i + 1}T10:00:00Z` })));
  if (p === "/rest/v1/rpc/study_doctor_memory") return send(res, 200, db.memory);
  if (p === "/rest/v1/study_doctor_prefs") return send(res, 200, db.prefs ? [db.prefs] : []);
  if (p === "/rest/v1/study_doctor_chats") return send(res, 200, db.chats.filter((c) => c.id === eq(q, "id") && c.user_id === USER));
  if (p === "/rest/v1/study_doctor_messages") {
    let rows = db.messages.filter((m) => (!eq(q, "chat_id") || m.chat_id === eq(q, "chat_id")) && (!eq(q, "id") || m.id === eq(q, "id")) && (!eq(q, "role") || m.role === eq(q, "role")));
    rows = [...rows].sort((x, y) => (x.created_at < y.created_at ? 1 : -1)).slice(0, Number(q.get("limit") ?? 1000));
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
const anthropicServer = createServer(async (req, res) => {
  const body = await readAll(req);
  log.push({ who: "anthropic", path: req.url ?? "", query: new URLSearchParams(), auth: null, body });
  const r = anthropicReplies.shift();
  if (!r) return send(res, 400, { type: "error", error: { type: "invalid_request_error", message: "no reply queued" } });
  res.writeHead(200, { "content-type": "text/event-stream" });
  res.end(sse(r));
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
  db.schema = { ...REQUIRED_SCHEMA, K: 2, DR: 1 };
  db.room = { doctor_on: true, month_usd: 0.5 };
  db.chats = [];
  db.messages = [];
  db.quickKeys = new Map();
  db.questions = [bankQ(Q1, "מה מפעיל את Fabrimycin?"), bankQ(Q2, "איזו תופעת לוואי של Fabrimycin?"), bankQ(QH, "שאלה של חידון פתוח?", { held: true })];
  db.answers = new Map();
  db.mistakes = [];
  db.prefs = null;
  db.memory = [];
  db.reserve = [];
  db.uses = 3;
  anthropicReplies.length = 0;
});

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = `${b64({ alg: "HS256" })}.${b64({ sub: USER, exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const chat = (body: Record<string, unknown>) =>
  ai.fetch(
    new Request("http://localhost/api/study/ai", {
      method: "POST",
      headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ op: "chat", group: GROUP, mode: "explain", level: "normal", ...body }),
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
const userTurn = (i = 0) => {
  const m = sentBody(i).messages as Array<{ role: string; content: unknown }>;
  const last = m[m.length - 1];
  return typeof last.content === "string" ? last.content : (last.content as Array<{ text: string }>).map((c) => c.text).join("");
};
const adds = () => restCalls("/rest/v1/rpc/study_doctor_add").map((l) => JSON.parse(l.body) as Record<string, any>);
const lecture = { k: "lecture", id: LECTURE_A };

test("op: without section DR (or K's end) in the database, 503 schema; nothing read, reserved or asked", async () => {
  for (const schema of [{ ...REQUIRED_SCHEMA, K: 2 }, { ...REQUIRED_SCHEMA, K: 1, DR: 1 }]) {
    db.schema = schema;
    const res = await chat({ text: "שלום", context: [lecture] });
    assert.deepEqual([res.status, await res.json()], [503, { error: "schema" }], JSON.stringify(schema));
  }
  assert.equal(log.filter((l) => l.path !== "/rest/v1/rpc/study_schema").length, 0);
});

test("op: the switch off is 403 off; the chat line is the month's cap (STUDY_CHAT_MONTHLY_USD not read), spent it is 402 chat_line; nothing reserved, stored or asked", async () => {
  db.room = { doctor_on: false, month_usd: 0 };
  let res = await chat({ text: "שלום", context: [lecture] });
  assert.deepEqual([res.status, await res.json()], [403, { error: "off" }]);
  // $20 of the doctor this month: the old $20 line is gone, the answer goes on.
  db.room = { doctor_on: true, month_usd: 20 };
  anthropicReplies.push(reply("תשובה. [ש' 2]"));
  res = await chat({ text: "שלום", context: [lecture] });
  assert.equal(res.status, 200, "past the old $20 line, under the cap");
  await res.text();
  // The doctor alone spent the month's cap: 402 chat_line, whatever STUDY_CHAT_MONTHLY_USD says.
  db.room = { doctor_on: true, month_usd: 33 };
  for (const line of [undefined, "50"]) {
    if (line === undefined) delete process.env.STUDY_CHAT_MONTHLY_USD;
    else process.env.STUDY_CHAT_MONTHLY_USD = line;
    try {
      res = await chat({ text: "שלום", context: [lecture] });
      assert.deepEqual([res.status, await res.json()], [402, { error: "chat_line" }], `STUDY_CHAT_MONTHLY_USD ${line ?? "unset"}`);
    } finally {
      delete process.env.STUDY_CHAT_MONTHLY_USD;
    }
  }
  // Nor does a lower variable stop it under the cap.
  db.room = { doctor_on: true, month_usd: 32.5 };
  process.env.STUDY_CHAT_MONTHLY_USD = "5";
  try {
    anthropicReplies.push(reply("תשובה. [ש' 2]"));
    res = await chat({ text: "שלום", context: [lecture] });
    assert.equal(res.status, 200, "STUDY_CHAT_MONTHLY_USD is not read");
    await res.text();
  } finally {
    delete process.env.STUDY_CHAT_MONTHLY_USD;
  }
  const room = JSON.parse(restCalls("/rest/v1/rpc/study_doctor_room")[0].body);
  assert.deepEqual(room, { p_group: GROUP, p_key: KEY });
  assert.equal(restCalls("/rest/v1/rpc/study_reserve").length, 2, "only the calls that passed");
  assert.equal(modelCalls().length, 2);
  assert.equal(restCalls("/rest/v1/rpc/study_doctor_open").length, 2, "nothing stored for a refusal");
});

test("op: an answer about a lecture: reserved as chat/answer, the deck and summary cached, streamed without the follow-up line, both sides stored", async () => {
  anthropicReplies.push(reply("Fabrimycin היא prodrug שמשופעלת על ידי Examplase. [ש' 2]\n\n[[המשך: לתת דוגמה | מה ההבדל מ-Placebozole?]]"));
  const res = await chat({ chat: null, text: "  מה   המנגנון של Fabrimycin?", context: [lecture] });
  assert.equal(res.status, 200);
  const { lines, error, raw } = await readStream(res);
  assert.equal(error, null);
  assert.ok(!raw.includes("המשך"), "the follow-up line never reaches the phone as text");
  assert.equal(lines[0].t, "chat");
  assert.equal(lines[0].title, "מה המנגנון של Fabrimycin?");
  assert.deepEqual(lines[1], { t: "ctx", items: [{ k: "lecture", label: lectureA.title, lecture: LECTURE_A }], lectures: [{ n: 1, id: LECTURE_A, title: lectureA.title }] });
  assert.equal(
    lines
      .filter((l) => l.t === "a")
      .map((l) => l.d)
      .join(""),
    "Fabrimycin היא prodrug שמשופעלת על ידי Examplase. [ש' 2]",
  );
  const done = lines[lines.length - 1];
  // One budget: no answers a day, so no count left and none read.
  assert.equal(DAILY_CHATS, POLICY.chat.daily);
  assert.deepEqual(done, { t: "done", id: done.id, stop: "end_turn", follow: ["לתת דוגמה", "מה ההבדל מ-Placebozole?"], left: null });
  assert.equal(restCalls("/rest/v1/rpc/study_my_uses_today").length, 0, "no day's count read");
  // The reservation: kind chat, ref answer, the month's cap with nobody's share and no count a day.
  const r = JSON.parse(restCalls("/rest/v1/rpc/study_reserve")[0].body);
  assert.deepEqual(
    [r.p_group, r.p_lecture, r.p_kind, r.p_ref, r.p_cap, r.p_share, r.p_member_share, r.p_daily, r.p_daily_ref, r.p_key],
    [GROUP, LECTURE_A, "chat", "answer", 33, POLICY.chat.share, POLICY.chat.memberShare, POLICY.chat.daily, "answer", KEY],
  );
  assert.deepEqual([r.p_share, r.p_member_share, r.p_daily], [1, null, null]);
  const order = log
    .filter((l) => ["/rest/v1/rpc/study_reserve", "/rest/v1/rpc/study_doctor_open", "/rest/v1/rpc/study_settle"].includes(l.path) || l.who === "anthropic")
    .map((l) => (l.who === "anthropic" ? "model" : l.path.split("_").pop()));
  assert.deepEqual(order, ["reserve", "open", "model", "settle"]);
  // The request: the frozen text, the deck and the summary (each cached), the mode last, their words last.
  const b = sentBody();
  assert.equal(b.system[0].text, CHAT_BASE);
  assert.equal(b.system.at(-1).text, chatModeText("explain", "normal"));
  assert.equal(b.system.at(-1).cache_control, undefined);
  assert.equal(b.system[1].text, lectureBlock(lectureA));
  assert.deepEqual(b.system[1].cache_control, { type: "ephemeral" });
  assert.match(b.system[2].text, /^The group's summary of this lecture/);
  assert.deepEqual(b.system[2].cache_control, { type: "ephemeral" });
  assert.ok(!b.system.some((x: { text: string }) => x.text === NO_MATERIAL));
  assert.equal(userTurn(), "מה   המנגנון של Fabrimycin?");
  assert.equal(b.max_tokens, CHAT_MAX_TOKENS);
  // Stored: their message, then the doctor's without the follow-up line, both with the server key.
  const a = adds();
  assert.deepEqual(
    a.map((x) => [x.p_role, x.p_body, x.p_key]),
    [
      ["member", "מה   המנגנון של Fabrimycin?", KEY],
      ["doctor", "Fabrimycin היא prodrug שמשופעלת על ידי Examplase. [ש' 2]", KEY],
    ],
  );
  assert.deepEqual(a[1].p_meta.follow, ["לתת דוגמה", "מה ההבדל מ-Placebozole?"]);
  assert.deepEqual(a[1].p_context, [{ k: "lecture", id: LECTURE_A }], "ids only");
  assert.ok(restCalls("/rest/v1/rpc/study_doctor_add").every((l) => l.auth?.endsWith(TOKEN)), "with their token");
});

test("op: a chat goes on: its last messages are the history, read from the server's table; another's chat is 404", async () => {
  db.chats.push({ id: CHAT, group_id: GROUP, user_id: USER, title: "שיחה", mode: "explain", level: "normal", context: [], pinned: false });
  db.messages.push(
    { id: "m1", chat_id: CHAT, role: "member", body: "מה זה prodrug?", question_id: null, meta: {}, created_at: "2026-12-08T10:00:00Z" },
    { id: "m2", chat_id: CHAT, role: "doctor", body: "תרופה שמשופעלת בגוף. [ש' 2]", question_id: null, meta: { lectures: [{ n: 1, id: LECTURE_A }], multi: false }, created_at: "2026-12-08T10:00:01Z" },
  );
  anthropicReplies.push(reply("כי Examplase פועל רק בתנאים אנאירוביים. [ש' 2]"));
  const res = await chat({ chat: CHAT, text: "ולמה רק שם?", context: [lecture] });
  const { lines } = await readStream(res);
  assert.equal(lines[0].title, "שיחה");
  assert.deepEqual(sentBody().messages, [
    { role: "user", content: "מה זה prodrug?" },
    { role: "assistant", content: "תרופה שמשופעלת בגוף. [ש' 2]" },
    { role: "user", content: "ולמה רק שם?" },
  ]);
  db.chats[0].user_id = "someone else";
  const other = await chat({ chat: CHAT, text: "שוב", context: [lecture] });
  assert.deepEqual([other.status, await other.json()], [404, { error: "not found" }]);
});

test("op: the answer settings go in the last block only, so they keep every cached block too", async () => {
  db.chats.push({ id: CHAT, group_id: GROUP, user_id: USER, title: "שיחה", mode: "explain", level: "normal", context: [], pinned: false });
  anthropicReplies.push(reply("תרופה שמשופעלת בגוף. [ש' 2]"), reply("בקצרה: תרופה לא פעילה. [ש' 2]"));
  await readStream(await chat({ chat: CHAT, text: "מה זה prodrug?", context: [lecture] }));
  const style = { length: "short", terms: "he", exam: false, check: true } as const;
  await readStream(await chat({ chat: CHAT, text: "ושוב, בקצרה", context: [lecture], style }));
  const [a, b] = [sentBody(0).system, sentBody(1).system] as Array<Array<{ text: string; cache_control?: unknown }>>;
  assert.deepEqual(a.slice(0, -1), b.slice(0, -1), "the same cached bytes before the last block");
  assert.deepEqual([a.at(-1)?.text, b.at(-1)?.text], [chatModeText("explain", "normal"), chatModeText("explain", "normal", style)]);
  const off = await chat({ chat: CHAT, text: "שוב", context: [lecture], style: { tone: "warm" } });
  assert.deepEqual([off.status, await off.json()], [400, { error: "bad input" }], "a setting the server does not know");
});

test("op: a switch of mode in the same chat keeps every cached block; only the last block, the mode, changes", async () => {
  db.chats.push({ id: CHAT, group_id: GROUP, user_id: USER, title: "שיחה", mode: "explain", level: "normal", context: [], pinned: false });
  anthropicReplies.push(reply("תרופה שמשופעלת בגוף. [ש' 2]"), reply("כי Examplase פועל רק בתנאים אנאירוביים. [ש' 2]"));
  await readStream(await chat({ chat: CHAT, mode: "explain", text: "מה זה prodrug?", context: [lecture] }));
  await readStream(await chat({ chat: CHAT, mode: "deep", text: "ולמה רק שם?", context: [lecture] }));
  const [a, b] = [sentBody(0).system, sentBody(1).system] as Array<Array<{ text: string; cache_control?: unknown }>>;
  assert.deepEqual(a.slice(0, -1), b.slice(0, -1), "the frozen text, the deck and the summary: the same bytes");
  assert.ok(a.slice(0, -1).some((x) => x.cache_control), "the cached blocks come before the mode");
  assert.deepEqual([a.at(-1)?.text, b.at(-1)?.text], [chatModeText("explain", "normal"), chatModeText("deep", "normal")]);
  assert.deepEqual(
    adds().map((x) => `${x.p_role}:${x.p_mode}`),
    ["member:explain", "doctor:explain", "member:deep", "doctor:deep"],
    "each message keeps the mode it was answered in",
  );
});

test("op, תרגול: the next question comes from the bank with no model call and nothing counted; never its key", async () => {
  db.answers.set(Q1, 1); // answered (wrong): the key exists for them, and still never goes to the phone here
  const res = await chat({ mode: "practice", text: "", context: [lecture], act: { k: "next" } });
  const { lines, raw } = await readStream(res);
  assert.equal(modelCalls().length, 0, "no model call");
  assert.equal(restCalls("/rest/v1/rpc/study_reserve").length, 0, "nothing reserved");
  const q = lines.find((l) => l.t === "q")!;
  assert.deepEqual(Object.keys(q).sort(), ["id", "lecture", "mode", "msg", "options", "quick", "stem", "t", "vignette"]);
  assert.equal(q.id, Q1);
  assert.equal(q.quick, false);
  assert.equal(q.mode, "lecture");
  assert.ok(!/SECRET|"answer"|explanations/.test(raw), "no key, no explanation");
  const a = adds();
  assert.deepEqual(
    a.map((x) => [x.p_role, x.p_body, x.p_question]),
    [
      ["member", "שאלה הבאה", null],
      ["doctor", "מה מפעיל את Fabrimycin?\nא. Examplase\nב. Fakease\nג. Placebase\nד. Samplase", Q1],
    ],
  );
  assert.ok(!JSON.stringify(a[1].p_meta).includes("SECRET"));
  // The next one skips what this chat already asked.
  const chatId = lines[0].id;
  const res2 = await chat({ chat: chatId, mode: "practice", text: "", context: [lecture], act: { k: "next" } });
  const l2 = (await readStream(res2)).lines;
  assert.equal(l2.find((l) => l.t === "q")!.id, Q2);
  const picked = JSON.parse(restCalls("/rest/v1/rpc/study_doctor_question")[1].body);
  assert.deepEqual(picked.p_skip, [Q1]);
});

test("op, תרגול over their mistakes: their own, the most recent first, answered in mode mistakes", async () => {
  db.mistakes = [Q1, Q2]; // Q2 is the most recent
  db.answers.set(Q1, 1).set(Q2, 2);
  const res = await chat({ mode: "practice", text: "", context: [{ k: "mistakes" }], act: { k: "next" } });
  const { lines } = await readStream(res);
  const q = lines.find((l) => l.t === "q")!;
  assert.deepEqual([q.id, q.mode], [Q2, "mistakes"]);
  assert.deepEqual(lines[1].items, [{ k: "mistakes", label: "הטעויות שלי · 2 שאלות" }]);
  assert.equal(modelCalls().length, 0);
});

test("op, תרגול with no bank question left: one quick question; its key goes only to study_doctor_quick_key", async () => {
  db.questions = [];
  const quick = { stem: "מה מפעיל את Fabrimycin?", options: ["Examplase", "Fakease", "Placebase", "Samplase"], answer: 0, why: "כך כתוב. [ש' 2]" };
  anthropicReplies.push(reply(JSON.stringify(quick)));
  const res = await chat({ mode: "practice", text: "", context: [lecture], act: { k: "next" } });
  const { lines, raw, error } = await readStream(res);
  assert.equal(error, null);
  const b = sentBody();
  assert.equal(b.output_config.format.type, "json_schema", "a structured call");
  assert.ok(userTurn().startsWith(QUICK_TASK));
  const q = lines.find((l) => l.t === "q")!;
  assert.deepEqual([q.quick, q.stem, q.options], [true, quick.stem, quick.options]);
  assert.ok(!raw.includes('"answer"') && !raw.includes("כך כתוב"), "neither the key nor the why reaches the phone");
  const key = JSON.parse(restCalls("/rest/v1/rpc/study_doctor_quick_key")[0].body);
  assert.deepEqual([key.p_message, key.p_answer, key.p_why, key.p_key], [q.id, 0, quick.why, KEY]);
  const stored = adds()[1];
  assert.deepEqual(stored.p_meta.quick, { stem: quick.stem, options: quick.options });
  assert.ok(!JSON.stringify(stored).includes("כך כתוב"));
  assert.equal(restCalls("/rest/v1/rpc/study_reserve").length, 1, "the quick question is one of the 40");
});

test("op: a hint for a question they have not answered: the model gets the stem and options, never the key", async () => {
  anthropicReplies.push(reply("רמז: מה קורה בתנאים אנאירוביים? [ש' 2]"));
  const res = await chat({ mode: "practice", text: "", context: [lecture], act: { k: "hint", q: Q1 } });
  const { error } = await readStream(res);
  assert.equal(error, null);
  const u = userTurn();
  assert.ok(u.startsWith("Write one hint"));
  assert.match(u, /מה מפעיל את Fabrimycin\?\nא\. Examplase/);
  assert.match(u, /has not answered it: its key is not given/);
  const everything = modelCalls()[0].body;
  assert.ok(!everything.includes("SECRET"), "no key, explanation or takeaway anywhere in the request");
  assert.ok(!everything.includes("The correct answer"));
  assert.equal(restCalls("/rest/v1/rpc/study_question_feedback").length, 0, "keys come from study_doctor_questions only");
});

test('op: "לדבר על זה" needs their answer (409 not answered); then the key, the explanations and their choice', async () => {
  let res = await chat({ text: "", context: [{ k: "question", id: Q1 }], act: { k: "talk", q: Q1, choice: 1 } });
  assert.deepEqual([res.status, await res.json()], [409, { error: "not answered" }]);
  assert.equal(restCalls("/rest/v1/rpc/study_reserve").length, 0);
  db.answers.set(Q1, 1);
  anthropicReplies.push(reply("Fakease לא מפעיל את Fabrimycin. [ש' 2]"));
  res = await chat({ text: "", context: [{ k: "question", id: Q1 }], act: { k: "talk", q: Q1, choice: 1 } });
  const { lines, error } = await readStream(res);
  assert.equal(error, null);
  const u = userTurn();
  assert.ok(u.startsWith("The member answered the practice question below"));
  assert.match(u, /The member answered ב \(wrong\)\.\nThe correct answer: א\./);
  assert.match(u, /SECRET-EXPL-A/);
  // Their message names the question (and the chat), both sides point at it; the deck is the question's lecture.
  const a = adds();
  assert.equal(a[0].p_body, "לדבר על השאלה: מה מפעיל את Fabrimycin?");
  assert.deepEqual([a[0].p_question, a[1].p_question], [Q1, Q1]);
  assert.equal(sentBody().system[1].text, lectureBlock(lectureA));
  assert.equal(lines[0].title, "לדבר על השאלה: מה מפעיל את Fabrimycin?");
});

test("op: a question an open live quiz holds is not found, and never reaches the model", async () => {
  db.answers.set(QH, 0);
  for (const act of [{ k: "talk", q: QH, choice: 0 }, { k: "hint", q: QH }]) {
    const res = await chat({ mode: "practice", text: "", context: [lecture], act });
    assert.deepEqual([res.status, await res.json()], [404, { error: "not found" }], act.k);
  }
  // As a chip, it is left out of the material.
  anthropicReplies.push(reply("השקפים לא עוסקים בזה."));
  const res = await chat({ text: "מה התשובה?", context: [{ k: "question", id: QH }] });
  await readStream(res);
  assert.ok(!modelCalls()[0].body.includes("שאלה של חידון פתוח"));
  assert.equal(modelCalls().length, 1);
});

test("op: the memory goes to the model only while it is on; off, it is not even read", async () => {
  db.memory = [
    { item: "topic:x", kind: "topic", value: "אמבות", source: "practice" },
    { item: "mode", kind: "mode", value: "deep", source: "picked" },
  ];
  anthropicReplies.push(reply("א. [ש' 2]"), reply("ב. [ש' 2]"));
  await (await chat({ text: "שאלה", context: [lecture] })).text();
  const sys = sentBody(0).system as Array<{ text: string }>;
  assert.match(sys[sys.length - 2].text, /mostly wrong: אמבות\./);
  assert.equal(sys[sys.length - 1].text, chatModeText("explain", "normal"), "the mode after the memory");
  db.prefs = { memory_on: false };
  const before = restCalls("/rest/v1/rpc/study_doctor_memory").length;
  await (await chat({ text: "שאלה", context: [lecture] })).text();
  assert.equal(restCalls("/rest/v1/rpc/study_doctor_memory").length, before, "not read");
  assert.ok(!(sentBody(1).system as Array<{ text: string }>).some((s) => s.text.includes("What the app knows")));
});

test("op: the month's cap spent (the reservation refused): 402 budget, and nothing is stored", async () => {
  db.reserve = [pgError("budget")];
  const res = await chat({ text: "שאלה", context: [lecture] });
  assert.deepEqual([res.status, await res.json()], [402, { error: "budget" }]);
  assert.equal(restCalls("/rest/v1/rpc/study_doctor_open").length, 0);
  assert.equal(adds().length, 0);
  assert.equal(modelCalls().length, 0);
});

test("op: a refusal by the model is settled and stored as nothing (their message stays)", async () => {
  anthropicReplies.push(reply("", "refusal"));
  const res = await chat({ text: "שאלה", context: [lecture] });
  const { error } = await readStream(res);
  assert.equal(error, "refusal");
  assert.deepEqual(
    adds().map((x) => x.p_role),
    ["member"],
  );
  assert.equal(restCalls("/rest/v1/rpc/study_settle").length, 1);
});

test('op: "נראה לי שזה לא נכון" checks the last answer again; with nothing to check it is 400', async () => {
  db.chats.push({ id: CHAT, group_id: GROUP, user_id: USER, title: "שיחה", mode: "explain", level: "normal", context: [], pinned: false });
  let res = await chat({ chat: CHAT, text: "", context: [lecture], act: { k: "wrong" } });
  assert.deepEqual([res.status, await res.json()], [400, { error: "bad input" }]);
  db.messages.push(
    { id: "m1", chat_id: CHAT, role: "member", body: "מה מפעיל?", question_id: null, meta: {}, created_at: "2026-12-08T10:00:00Z" },
    { id: "m2", chat_id: CHAT, role: "doctor", body: "Fakease. [ש' 2]", question_id: null, meta: {}, created_at: "2026-12-08T10:00:01Z" },
  );
  anthropicReplies.push(reply("טעיתי: Examplase מפעיל אותה. [ש' 2]"));
  res = await chat({ chat: CHAT, text: "", context: [lecture], act: { k: "wrong" } });
  await readStream(res);
  assert.equal(userTurn(), WRONG_TASK);
  assert.equal(adds()[0].p_body, "נראה לי שזה לא נכון");
});

test("op: two lectures are numbered for the chat; the second brings its summary only", async () => {
  anthropicReplies.push(reply("Examplazole מעכב Fakease. [הרצאה 2 · ש' 1]"));
  const res = await chat({ text: "מה ההבדל?", context: [lecture, { k: "lecture", id: LECTURE_B }] });
  const { lines } = await readStream(res);
  assert.deepEqual(lines[1].lectures, [
    { n: 1, id: LECTURE_A, title: lectureA.title },
    { n: 2, id: LECTURE_B, title: lectureB.title },
  ]);
  const sys = (sentBody().system as Array<{ text: string }>).map((s) => s.text);
  assert.ok(sys.some((t) => t.startsWith("LECTURES IN THIS MATERIAL") && t.includes("2. «Examplazole» (the group's summary only)")));
  assert.ok(sys.some((t) => t.startsWith("Lecture 2 «Examplazole»: the group's summary")));
  assert.equal(sys.filter((t) => t.startsWith("The full lecture")).length, 1, "one deck a request");
  assert.deepEqual(adds()[1].p_meta.lectures, [
    { n: 1, id: LECTURE_A },
    { n: 2, id: LECTURE_B },
  ]);
});

test("op: with nothing attached, the answer is all in one box beyond the slides", async () => {
  anthropicReplies.push(reply(`> **${NOT_FROM_SLIDES}:** הסבר כללי.`));
  const res = await chat({ text: "מה זה prodrug?", context: [] });
  await readStream(res);
  const sys = (sentBody().system as Array<{ text: string }>).map((s) => s.text);
  assert.deepEqual(sys, [CHAT_BASE, NO_MATERIAL, chatModeText("explain", "normal")]);
  assert.equal(JSON.parse(restCalls("/rest/v1/rpc/study_reserve")[0].body).p_lecture, null);
});
