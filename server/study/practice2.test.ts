import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import ai from "../../api/study/ai.js";
import { POLICY, SETS_DAILY } from "./budget.js";
import { MODEL } from "./claude.js";
import { claimedParts, PIECE_MIN_MS, readPoints } from "./points.js";
import { autoKeep } from "./practice.js";
import { partFacts, setTitle, signStyle, tableParts, verifyStyle } from "./practice2.js";
import { POINTS_SYSTEM } from "./prompts/points.js";
import { QUESTIONS_SYSTEM, STYLE_READ_SYSTEM } from "./prompts/questions.js";
import { SOLVER_SYSTEM } from "./prompts/solver.js";
import type { Question } from "./questions.js";
import { normalize } from "./similar.js";
import { anthropic as anthropicClient, memberClient, REQUIRED_SCHEMA, type Lecture } from "./study.js";

/* Practice 2.0 through /api/study/ai (op "questions"; docs/study/practice-2-api.md),
 * against a local PostgREST and a local Anthropic that replays SSE: no
 * network, no key, no database. The actions: "points" (the points to know,
 * read once for the group: claim, a reservation of kind points, the save
 * with the ids of the points that stayed), "plan" (the setup screen's
 * numbers: free), "create" (a request and its batches from the plan),
 * "style" (an example read back, signed), "reword" (a member's "↻ לנסח
 * מחדש"); and a request's batch written as drafts, each checked by the
 * blind solver, one it gets wrong written again once and rejected if it
 * still fails. The SQL side of the same rules (who may keep, what a stranger
 * sees, the counts) is supabase/tests/study.sql's P2 checks. A synthetic
 * lecture (Exemplaria, Mockaquine…), no course content. */

const KEY = "k-0123456789abcdef0123456789abcdef";
const LECTURE = "11111111-0000-4000-8000-000000000001";
const GROUP = "22222222-0000-4000-8000-000000000002";
const USER = "33333333-0000-4000-8000-000000000003";
const REQ = "66666666-0000-4000-8000-000000000001";
const B_REQ = "44444444-0000-4000-8000-0000000000a1";
const DRAFT = "77777777-0000-4000-8000-000000000001";
/** A staged case's step (question types): never reworded. */
const DRAFT_STEP = "77777777-0000-4000-8000-000000000002";
const pid = (n: number) => `88888888-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** A practice set (section L 1). */
const QSET = "55555555-0000-4000-8000-000000000001";

// ── The lecture: 24 slides in two written parts; slide 20 has a table ──
const lecture: Lecture = {
  id: LECTURE,
  group_id: GROUP,
  course: "",
  title: "הרצאה לדוגמה",
  lecturer: "ד״ר דוגמה",
  lecture_date: null,
  source_kind: "pptx",
  slides: Array.from({ length: 24 }, (_, i) => ({
    n: i + 1,
    title: `נושא ${i + 1}`,
    lines: [`עובדה לדוגמה ${i + 1} על Mockaquine ו-Testoquine`],
    tables: i + 1 === 20 ? [[["תרופה", "שלב"], ["Mockaquine", "כבד"]]] : [],
    notes: "",
    figures: [],
  })),
};
const MD = [
  ["## מחזור החיים", "ה-dormozoite ישן בכבד, ורק Mockaquine פועלת עליו. [ש' 5]", "לפני Mockaquine בודקים FXR. [ש' 7]", "![מחזור החיים של Exemplaria (שקף 6)](fig:6-1)"].join("\n\n"),
  ["## מנגנונים", "Testoquine מצטברת בוואקואולה של הטפיל. [ש' 15]", "Fictemisinins לעולם לא ניתנות לבד. [ש' 20]"].join("\n\n"),
];
const SECTIONS = [
  { idx: 0, title: "מחזור החיים", slide_from: 1, slide_to: 12, gen: 1, markdown: MD[0] },
  { idx: 1, title: "מנגנונים", slide_from: 13, slide_to: 24, gen: 1, markdown: MD[1] },
];
/** The lecture's points: part 0 four (one red flag), part 1 two. */
const POINTS = [
  { id: pid(1), part_idx: 0, n: 1, kind: "indication", subject: "Mockaquine", text: "רק Mockaquine פועלת על ה-dormozoite.", red_flag: false, weight: 3, anchor: 1 },
  { id: pid(2), part_idx: 0, n: 2, kind: "contra", subject: "Mockaquine", text: "לפני Mockaquine בודקים FXR.", red_flag: true, weight: 3, anchor: 2 },
  { id: pid(3), part_idx: 0, n: 3, kind: "mechanism", subject: "Exemplaria", text: "ה-dormozoite ישן בכבד.", red_flag: false, weight: 2, anchor: 1 },
  { id: pid(4), part_idx: 0, n: 4, kind: "drug", subject: "Mockaquine", text: "Mockaquine שייכת לקבוצה לדוגמה.", red_flag: false, weight: 1, anchor: 1 },
  { id: pid(5), part_idx: 1, n: 1, kind: "mechanism", subject: "Testoquine", text: "Testoquine מצטברת בוואקואולה.", red_flag: false, weight: 3, anchor: 1 },
  { id: pid(6), part_idx: 1, n: 2, kind: "contra", subject: "Fictemisinins", text: "Fictemisinins לעולם לא ניתנות לבד.", red_flag: true, weight: 3, anchor: 2 },
];
const state = (current: boolean[]) =>
  SECTIONS.map((s, i) => ({
    part_idx: s.idx,
    title: s.title,
    slide_from: s.slide_from,
    slide_to: s.slide_to,
    summary: "ready",
    points: POINTS.filter((p) => p.part_idx === s.idx).length,
    red_flags: POINTS.filter((p) => p.part_idx === s.idx && p.red_flag).length,
    status: current[i] ? "ready" : "pending",
    current: current[i],
    busy: false,
    error: null,
  }));

// ── Stand-in questions for part 1 (slides 13-24) ──
const opt = (text: string, why: string, correct = false, when = "", tag = "", left = "") => ({ text, correct, why, when, tag, left });
const Q_CASE: Question = {
  topic: "Testoquine",
  aspect: "treatment",
  style: "case",
  points: [1],
  takeaway: "Testoquine מצטברת בוואקואולה של הטפיל. [ש' 15]",
  difficulty: 2,
  case: true,
  vignette: "גבר בן 40 חוזר מאי דמיוני עם חום, ובמשטח הדם נמצא Exemplaria. הרופאה שוקלת טיפול שפועל בתוך הוואקואולה של הטפיל.",
  question: "איזו תרופה מצטברת בוואקואולה של הטפיל?",
  options: [
    opt("Testoquine", "Testoquine מצטברת בוואקואולה של הטפיל. [ש' 15]", true, "", "Testoquine"),
    opt("Mockaquine", "Mockaquine פועלת על ה-dormozoite בכבד. [ש' 5]", false, "מתי כן: בשאלה על ה-dormozoite בכבד", "Mockaquine"),
    opt("Fictemisinins", "Fictemisinins ניתנות בשילוב בלבד. [ש' 20]"),
    opt("Placebrin", "Placebrin לא נזכרת בהקשר הזה בשקפים. [ש' 16]"),
    opt("Stubamide", "Stubamide לא נזכרת בהקשר הזה בשקפים. [ש' 17]"),
  ],
  para: 1,
  teaser: "Testoquine נתקעה בוואקואולה",
  figure: "",
  slides: [15, 16, 17],
  resolved: "",
  stages: [],
};
const Q_MECH: Question = {
  ...Q_CASE,
  style: "mechanism",
  points: [2],
  takeaway: "Fictemisinins לעולם לא ניתנות לבד. [ש' 20]",
  case: false,
  vignette: "",
  question: "מה נכון לגבי מתן Fictemisinins?",
  options: [
    opt("ניתנות תמיד בשילוב", "Fictemisinins לעולם לא ניתנות לבד. [ש' 20]", true),
    opt("ניתנות לבד בשבוע הראשון", "לפי השקף הן לעולם לא ניתנות לבד. [ש' 20]"),
    opt("ניתנות רק בהיריון", "השקפים לא מגבילים אותן להיריון. [ש' 21]"),
    opt("ניתנות רק לילדים", "השקפים לא מגבילים אותן לילדים. [ש' 22]"),
    opt("ניתנות רק בזריקה", "השקפים לא מזכירים דרך מתן כזו. [ש' 23]"),
  ],
  para: 2,
  teaser: "",
  slides: [20, 21, 22, 23],
};
/** The writer's second version of the case, after the solver chose otherwise. */
const Q_CASE2: Question = {
  ...Q_CASE,
  vignette: "אישה בת 35 חוזרת מאי דמיוני עם חום גבוה, ובמשטח נמצא Exemplaria. נדרשת תרופה שמצטברת בתוך הטפיל עצמו.",
  question: "לאיזו תרופה מתאים התיאור של הצטברות בוואקואולה?",
};

// ── The mocks: one log for both servers ──
type Logged = { seq: number; who: "rest" | "anthropic"; path: string; query: URLSearchParams; auth: string | null; body: string };
type GenReply = { items?: Question[]; status?: number; stop?: string };
type SolverReply = { wrong?: number[]; ambiguous?: number[] };
/** A points call's reply: for the call reading `part` (any call when unset),
 *  after `delay` ms; `hang` sends the start, then nothing for that long. */
type PointsReply = { part?: number; points?: unknown[]; stop?: string; status?: number; delay?: number; hang?: number };
type StyleReply = { styles?: unknown[]; stop?: string };
let log: Logged[] = [];
let seq = 0;
let schemaAnswer: unknown = { ...REQUIRED_SCHEMA, Q: 2 };
let claimRows: unknown[] | string = [];
let pointsState: unknown[] = state([true, true]);
let oldPoints: Array<Record<string, unknown>> = [];
/** The lecture's points as study_points answers them. */
let pointsList: Array<Record<string, unknown>> = POINTS;
let genReplies: GenReply[] = [];
let solverReplies: SolverReply[] = [];
let pointsReplies: PointsReply[] = [];
let styleReplies: StyleReply[] = [];
let served: Question[] = [];
type DraftCell = { answer: number; status: string; batch_id: string; style: string; check?: string; series?: string | null };
let drafts: Map<string, DraftCell> = new Map();
let draftSeq = 0;
let reserveRefusal: string | null = null;
/** Reservations granted before reserveRefusal applies (null: it applies to all). */
let reservesGranted: number | null = null;
let nextReservation = 100;
let createRefusal: string | null = null;
let rewordRefusal: string | null = null;
/** The draft's rewrites as study_draft_reword reads them. */
let rewordRewrites = 0;
/** Drafts a member removed while the solver read them: study_draft_check answers 'not pending'. */
let goneDrafts = new Set<string>();
/** Section L's auto-keep (study_qset_autokeep): false, the switch off (no
 *  rows, as shipped); true, it plays the SQL's rules over the drafts (a
 *  pending draft stored "ok", a staged case once every step is); a string,
 *  the RPC refuses with that message. */
let autoKeepOn: boolean | string = false;
let keptSeq = 0;
let createRows: (body: Record<string, unknown>) => unknown[] = () => [];
/** The request batch's styles (question types: a staged case). */
let batchStyles: string[] = ["case", "mechanism"];
// A round over several lectures (sources.md B6.7): the round's requests so far, and study_request_plan's answer.
let planRows: Array<{ lecture_id: string }> = [];
let planLink: number | string = 2;
// Practice sets (docs/study/sets.md): the bank's questions as planning reads them, the member's overview, section L's answers.
let bankRows: Array<{ points: string[]; hidden_at: string | null }> = [];
let overviewRows: unknown[] | string = [];
// Section L 1's answers (a string: the RPC refuses with that message).
let makingRows: unknown[] | string = [];
let shelfRows: unknown[] | string = [];
let roomRow: unknown = { sets_usd: 0, today: 0 };
let beginAnswer: unknown = { set_id: QSET, state: "making" };
let attachRefusal: string | null = null;
let qsetRows: unknown[] = [];
let groupSpent = 3.21;
let mySpent = 0.42;

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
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
const eqOf = (q: URLSearchParams, k: string) => /^eq\.(.*)$/.exec(q.get(k) ?? "")?.[1] ?? "";
const inOf = (q: URLSearchParams, k: string) => /^in\.\((.*)\)$/.exec(q.get(k) ?? "")?.[1].split(",").map((x) => x.replace(/^"|"$/g, "")) ?? null;
const newDraftId = () => `77777777-0000-4000-8000-${String(++draftSeq + 100).padStart(12, "0")}`;

const rest = createServer(async (req, res) => {
  const body = await readAll(req);
  const url = new URL(req.url ?? "/", "http://x");
  log.push({ seq: ++seq, who: "rest", path: url.pathname, query: url.searchParams, auth: req.headers.authorization ?? null, body });
  const p = url.pathname;
  const q = url.searchParams;
  const a = (body ? JSON.parse(body) : {}) as Record<string, any>;
  if (p === "/auth/v1/user") return send(res, 200, { id: USER, aud: "authenticated", role: "authenticated" });
  if (p === "/rest/v1/rpc/study_schema") return send(res, 200, schemaAnswer);
  if (p === "/rest/v1/study_lectures") return send(res, 200, eqOf(q, "id") === LECTURE ? [lecture] : []);
  if (p === "/rest/v1/study_sections") {
    const one = eqOf(q, "idx");
    const many = inOf(q, "idx");
    return send(res, 200, SECTIONS.filter((s) => (one ? String(s.idx) === one : many ? many.includes(String(s.idx)) : true)));
  }
  if (p === "/rest/v1/study_points") {
    const ids = inOf(q, "id");
    if (ids) return send(res, 200, POINTS.filter((x) => ids.includes(x.id)));
    const parts = inOf(q, "part_idx");
    if (parts) return send(res, 200, oldPoints.filter((x) => parts.includes(String(x.part_idx))));
    return send(res, 200, pointsList);
  }
  if (p === "/rest/v1/rpc/study_points_state") return send(res, 200, pointsState);
  if (p === "/rest/v1/rpc/study_points_claim") return typeof claimRows === "string" ? send(res, 400, pgError(claimRows)) : send(res, 200, claimRows);
  if (p === "/rest/v1/rpc/study_points_save") return send(res, 200, (a.p_points as unknown[]).length);
  if (p === "/rest/v1/rpc/study_points_fail") return send(res, 200, null);
  if (p === "/rest/v1/rpc/study_spent") return send(res, 200, groupSpent);
  if (p === "/rest/v1/rpc/study_my_spent") return send(res, 200, mySpent);
  if (p === "/rest/v1/rpc/study_reserve") {
    if (reserveRefusal && (reservesGranted === null || nextReservation - 100 >= reservesGranted)) return send(res, 400, pgError(reserveRefusal));
    return send(res, 200, ++nextReservation);
  }
  if (p === "/rest/v1/rpc/study_settle") return send(res, 200, true);
  if (p === "/rest/v1/rpc/study_request_create") return createRefusal ? send(res, 400, pgError(createRefusal)) : send(res, 200, createRows(a));
  if (p === "/rest/v1/study_question_batches") {
    return send(res, 200, eqOf(q, "id") === B_REQ ? [{ lecture_id: LECTURE, request_id: REQ, points: [pid(5), pid(6)], styles: batchStyles, part_idx: 1, heading: "מנגנונים", slide_from: 13, slide_to: 24 }] : []);
  }
  if (p === "/rest/v1/rpc/study_question_claim") {
    return send(res, 200, [{ lecture_id: LECTURE, round: 3, part_idx: 1, heading: "מנגנונים", slide_from: 13, slide_to: 24, wanted: 2, effort: "high" }]);
  }
  if (p === "/rest/v1/rpc/study_request_plan") return typeof planLink === "string" ? send(res, 400, pgError(planLink)) : send(res, 200, planLink);
  // A round's request: made and linked in one call; a refused link makes nothing.
  if (p === "/rest/v1/rpc/study_request_create_in_plan") {
    if (createRefusal) return send(res, 400, pgError(createRefusal));
    if (typeof planLink === "string") return send(res, 400, pgError(planLink));
    return send(res, 200, (createRows(a) as Array<Record<string, unknown>>).map((r) => ({ ...r, lectures: planLink })));
  }
  if (p === "/rest/v1/study_question_requests" && eqOf(q, "plan_id")) return send(res, 200, planRows);
  if (p === "/rest/v1/study_question_requests") {
    return send(res, 200, [{ id: REQ, difficulty: "hard", focus: "רק מה שבודקים לפני טיפול", style_note: "מקרה קצר עם גיל ומין, חמש אפשרויות.", style_example: "אישה בת 28 עם חום. מה הצעד הבא?" }]);
  }
  if (p === "/rest/v1/study_question_drafts") {
    if (eqOf(q, "id") === DRAFT_STEP) {
      return send(res, 200, [{ id: DRAFT_STEP, lecture_id: LECTURE, request_id: REQ, batch_id: B_REQ, part_idx: 1, style: "steps", points: [pid(5)], vignette: Q_CASE.vignette, question: Q_CASE.question, options: Q_CASE.options.map((o) => o.text), status: "pending", form: "one", layout: { kind: "steps", of: 2, lead: 0 }, series: "77777777-0000-4000-8000-0000000000ff" }]);
    }
    if (eqOf(q, "id") === DRAFT) {
      return send(res, 200, [{ id: DRAFT, lecture_id: LECTURE, request_id: REQ, batch_id: B_REQ, part_idx: 1, style: "case", points: [pid(5)], vignette: Q_CASE.vignette, question: Q_CASE.question, options: Q_CASE.options.map((o) => o.text), status: "pending" }]);
    }
    return send(res, 200, []);
  }
  if (p === "/rest/v1/study_questions" && q.get("select") === "points,hidden_at") {
    assert.equal(q.get("retired_at"), "is.null", "only active questions cover points");
    return send(res, 200, eqOf(q, "lecture_id") === LECTURE ? bankRows : []);
  }
  if (p === "/rest/v1/study_questions" || p === "/rest/v1/study_exams") return send(res, 200, []);
  const rpcOr = (rows: unknown) => (typeof rows === "string" ? send(res, 400, pgError(rows)) : send(res, 200, rows));
  if (p === "/rest/v1/rpc/study_practice_overview") return rpcOr(overviewRows);
  if (p === "/rest/v1/rpc/study_lecture_making") return rpcOr(makingRows);
  if (p === "/rest/v1/rpc/study_qsets_shelf") return rpcOr(shelfRows);
  if (p === "/rest/v1/rpc/study_qset_room") return rpcOr(roomRow);
  if (p === "/rest/v1/rpc/study_qset_begin") return rpcOr(beginAnswer);
  if (p === "/rest/v1/rpc/study_qset_attach") {
    if (attachRefusal) return send(res, 400, pgError(attachRefusal));
    return send(res, 200, (createRows(a) as Array<Record<string, unknown>>).map((r) => ({ set_id: a.p_set, ...r })));
  }
  if (p === "/rest/v1/rpc/study_qset_abandon" || p === "/rest/v1/rpc/study_qset_style") return send(res, 200, true);
  if (p === "/rest/v1/study_qsets") return send(res, 200, qsetRows.filter((r) => (r as { id: string }).id === eqOf(q, "id")));
  if (p === "/rest/v1/study_edits") return send(res, 404, { code: "PGRST205", details: null, hint: null, message: "no study_edits" });
  if (p === "/rest/v1/rpc/study_draft_save" || p === "/rest/v1/rpc/study_draft_replace") {
    const id = newDraftId();
    drafts.set(id, { answer: a.p_q.answer, status: "pending", batch_id: B_REQ, style: a.p_q.style, series: a.p_q.series ?? null, check: a.p_q.style === "label" ? "ok" : "checking" });
    if (a.p_draft) drafts.set(a.p_draft, { ...(drafts.get(a.p_draft) ?? { answer: 0, batch_id: B_REQ, style: "case" }), status: "replaced" });
    return send(res, 200, id);
  }
  if (p === "/rest/v1/rpc/study_draft_check") {
    if (goneDrafts.has(a.p_draft)) return send(res, 400, pgError("not pending"));
    const d = drafts.get(a.p_draft);
    const st = a.p_choice === null ? "unchecked" : d && a.p_choice === d.answer && a.p_ambiguous === false ? "ok" : "failed";
    if (d) d.check = st;
    return send(res, 200, st);
  }
  if (p === "/rest/v1/rpc/study_qset_autokeep") {
    if (typeof autoKeepOn === "string") return send(res, 400, pgError(autoKeepOn));
    if (!autoKeepOn) return send(res, 200, []);
    const rows: Array<{ draft_id: string; question_id: string }> = [];
    for (const id of new Set(a.p_drafts as string[])) {
      const d = drafts.get(id);
      if (!d || d.status !== "pending" || d.check !== "ok") continue;
      const whole = d.series ? [...drafts].filter(([, x]) => x.series === d.series && x.status === "pending") : [[id, d] as const];
      if (whole.some(([, x]) => x.check !== "ok")) continue;
      for (const [xid, x] of whole) {
        x.status = "kept";
        rows.push({ draft_id: xid, question_id: `99999999-0000-4000-8000-${String(++keptSeq).padStart(12, "0")}` });
      }
    }
    return send(res, 200, rows);
  }
  if (p === "/rest/v1/rpc/study_draft_reject" || p === "/rest/v1/rpc/study_draft_release") return send(res, 200, null);
  if (p === "/rest/v1/rpc/study_draft_reword") {
    if (rewordRefusal) return send(res, 400, pgError(rewordRefusal));
    return send(res, 200, [{ answer: 0, explanations: Q_CASE.options.map((o) => o.why), takeaway: Q_CASE.takeaway, whens: Q_CASE.options.map(() => ""), rewrites: rewordRewrites }]);
  }
  if (p === "/rest/v1/rpc/study_question_finish") {
    res.writeHead(204);
    return res.end();
  }
  send(res, 404, { message: `unmocked ${req.method} ${p}` });
});

const sse = (e: { type: string }) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`;
const stream = (text: string, stop: string, usage = { input_tokens: 300, cache_creation_input_tokens: 1200, cache_read_input_tokens: 0, output_tokens: 1 }, out = 400) => {
  let deltas = "";
  for (let i = 0; i < text.length; i += 17) deltas += sse({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: text.slice(i, i + 17) } } as { type: string });
  return [
    sse({ type: "message_start", message: { id: "m", type: "message", role: "assistant", model: MODEL, content: [], stop_reason: null, stop_sequence: null, usage } } as { type: string }),
    sse({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } as { type: string }),
    deltas,
    sse({ type: "content_block_stop", index: 0 }),
    sse({ type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: out } } as { type: string }),
    sse({ type: "message_stop" }),
  ].join("");
};
const systemOf = (raw: string) => (JSON.parse(raw) as { system: Array<{ text: string }> }).system[0].text;
function solverAnswers(raw: string, r: SolverReply): string {
  const text = (JSON.parse(raw) as { messages: Array<{ content: Array<{ text: string }> }> }).messages[0].content[0].text;
  const answers = text
    .split("\n\n")
    .slice(1)
    .map((b, i) => {
      const lines = b.split("\n");
      const at = lines.findIndex((l) => /^[א-ו]\. /.test(l));
      const opts = lines.filter((l) => /^[א-ו]\. /.test(l)).map((l) => l.slice(3));
      // A staged case's later step is one of a served item's stages.
      const asked = served.flatMap((x) => [x, ...(x.stages ?? [])]);
      const item = asked.find((x) => normalize(x.question) === normalize(lines[at - 1]));
      const key = item ? opts.findIndex((o) => normalize(o) === normalize(item.options.find((x) => x.correct)!.text)) : 0;
      return { id: `q${i + 1}`, choice: r.wrong?.includes(i + 1) ? (key + 1) % opts.length : key, ambiguous: r.ambiguous?.includes(i + 1) ?? false };
    });
  return JSON.stringify({ answers });
}
const anthropic = createServer(async (req, res) => {
  const raw = await readAll(req);
  log.push({ seq: ++seq, who: "anthropic", path: req.url ?? "", query: new URLSearchParams(), auth: null, body: raw });
  const sys = systemOf(raw);
  const fail = (status: number) => send(res, status, { type: "error", error: { type: "api_error", message: "mock" } });
  if (sys === SOLVER_SYSTEM) {
    res.writeHead(200, { "content-type": "text/event-stream" });
    return res.end(stream(solverAnswers(raw, solverReplies.shift() ?? {}), "end_turn"));
  }
  if (sys === POINTS_SYSTEM) {
    const part = Number(/\n\nPart (\d+)/.exec((JSON.parse(raw) as { messages: Array<{ content: Array<{ text: string }> }> }).messages[0].content[0].text)?.[1] ?? -1);
    const at = pointsReplies.findIndex((r) => r.part === undefined || r.part === part);
    const r = at >= 0 ? pointsReplies.splice(at, 1)[0] : { points: [] };
    if (r.delay) await pause(r.delay);
    if (r.status) return fail(r.status);
    res.writeHead(200, { "content-type": "text/event-stream" });
    const all = stream(JSON.stringify({ points: r.points ?? [] }), r.stop ?? "end_turn");
    if (r.hang) {
      const cut = all.indexOf("event: content_block_delta");
      res.write(all.slice(0, cut));
      const t = setTimeout(() => res.end(all.slice(cut)), r.hang);
      res.on("close", () => clearTimeout(t));
      return;
    }
    return res.end(all);
  }
  if (sys === STYLE_READ_SYSTEM) {
    const r = styleReplies.shift() ?? { styles: [] };
    res.writeHead(200, { "content-type": "text/event-stream" });
    return res.end(stream(JSON.stringify({ styles: r.styles ?? [] }), r.stop ?? "end_turn"));
  }
  assert.equal(sys, QUESTIONS_SYSTEM);
  const r = genReplies.shift() ?? { items: [] };
  if (r.status) return fail(r.status);
  served.push(...(r.items ?? []));
  res.writeHead(200, { "content-type": "text/event-stream" });
  res.end(stream(JSON.stringify({ questions: r.items ?? [] }, null, 1), r.stop ?? "end_turn", undefined, 2400));
});

const listen = (s: Server) => new Promise<number>((ok) => s.listen(0, "127.0.0.1", () => ok((s.address() as AddressInfo).port)));
before(async () => {
  const [r, a] = await Promise.all([listen(rest), listen(anthropic)]);
  delete process.env.VITE_STUDY_SUPABASE_URL;
  delete process.env.VITE_STUDY_SUPABASE_ANON_KEY;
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
  rest.closeAllConnections();
  anthropic.closeAllConnections();
  rest.close();
  anthropic.close();
});
beforeEach(() => {
  log = [];
  batchStyles = ["case", "mechanism"];
  planRows = [];
  planLink = 2;
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 2 };
  claimRows = [];
  pointsState = state([true, true]);
  oldPoints = [];
  pointsList = POINTS;
  genReplies = [];
  solverReplies = [];
  pointsReplies = [];
  styleReplies = [];
  served = [];
  drafts = new Map([[DRAFT, { answer: 0, status: "pending", batch_id: B_REQ, style: "case" }]]);
  draftSeq = 0;
  reserveRefusal = null;
  reservesGranted = null;
  nextReservation = 100;
  createRefusal = null;
  rewordRefusal = null;
  rewordRewrites = 0;
  goneDrafts = new Set();
  autoKeepOn = false;
  keptSeq = 0;
  bankRows = [];
  overviewRows = [];
  makingRows = [];
  shelfRows = [];
  roomRow = { sets_usd: 0, today: 0 };
  beginAnswer = { set_id: QSET, state: "making" };
  attachRefusal = null;
  qsetRows = [];
  groupSpent = 3.21;
  mySpent = 0.42;
  createRows = (body) =>
    (body.p_batches as Array<{ part_idx: number; seq: number; wanted: number }>).map((b, i) => ({
      request_id: REQ,
      round: 3,
      batch_id: `44444444-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
      part_idx: b.part_idx,
      seq: b.seq,
      wanted: b.wanted,
    }));
});

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = `${b64({ alg: "HS256" })}.${b64({ sub: USER, exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const post = (body: unknown) =>
  ai.fetch(new Request("http://localhost/api/study/ai", { method: "POST", headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(body) }));
type Line = Record<string, any> & { t: string };
async function call(body: Record<string, unknown>): Promise<{ status: number; json: any; lines: Line[]; error: string | null }> {
  const res = await post({ op: "questions", lectureId: LECTURE, ...body });
  if (res.headers.get("content-type")?.startsWith("application/json")) return { status: res.status, json: await res.json(), lines: [], error: null };
  const raw = await res.text();
  assert.ok(raw.startsWith("​"));
  const [text, err] = raw.slice(1).split("\n\u0000ERROR ");
  return { status: res.status, json: null, lines: text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as Line), error: err ?? null };
}
const rpcs = (name: string) => log.filter((l) => l.who === "rest" && l.path === `/rest/v1/rpc/${name}`);
const args = (l: Logged) => JSON.parse(l.body) as Record<string, any>;
const models = (system?: string) => log.filter((l) => l.who === "anthropic" && (!system || systemOf(l.body) === system));
const userText = (l: Logged) => (JSON.parse(l.body) as { messages: Array<{ content: Array<{ text?: string; type: string }> }> }).messages[0].content.map((c) => c.text ?? `[${c.type}]`).join("\n\n");

// ═══ the gate: first, before a passing check is remembered for the instance ═══

test("every action needs section Q at version 2 (Q's end and practice 2.0)", async () => {
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 1 };
  for (const action of ["points", "plan", "create", "style", "reword"]) {
    const r = await call({ action });
    assert.deepEqual([r.status, r.json], [503, { error: "schema" }], action);
  }
});

test("create with a set needs section L 1: 503 schema and nothing begun (plan's inputs leave L's figures null)", async () => {
  const r = await call({ action: "create", options: { level: "custom", count: 3, parts: [0], styles: ["case"] }, set: { want: 3 } });
  assert.deepEqual([r.status, r.json], [503, { error: "schema" }]);
  assert.equal(rpcs("study_qset_begin").length + rpcs("study_request_create").length, 0);
});

// ═══ points ═══

const pointItem = (part: number, para: number, kind: string, text: string, slides: number[], red = false, weight = 2) => ({ part, para, kind, subject: "Mockaquine", text, slides, red_flag: red, weight });

test("points: nothing stale, nothing spent: a done line, no reservation, no model call", async () => {
  claimRows = [];
  const r = await call({ action: "points" });
  assert.deepEqual(r.lines, [{ t: "done", parts: 0, points: 0, costUsd: 0, unsettled: 0 }]);
  assert.deepEqual(args(rpcs("study_points_claim")[0]), { p_lecture: LECTURE, p_key: KEY });
  assert.equal(rpcs("study_reserve").length + models().length, 0);
});

const CLAIM2 = [
  { part_idx: 0, heading: "מחזור החיים", slide_from: 1, slide_to: 12, md5: "a".repeat(32) },
  { part_idx: 1, heading: "מנגנונים", slide_from: 13, slide_to: 24, md5: "b".repeat(32) },
];
const P0_ITEM = pointItem(0, 1, "indication", "רק Mockaquine פועלת על ה-dormozoite בכבד.", [5]);
const P1_ITEM = pointItem(1, 1, "mechanism", "Testoquine מצטברת בוואקואולה.", [15]);
const partLines = (lines: Line[]) => lines.filter((l) => l.t === "part" || l.t === "fail").map((l) => [l.t, l.part, l.t === "part" ? l.points : l.why]);

test("points: each stale part read in its own call, the calls at once; each reserved (the read's first as ref read) and settled; each part saved as its call ends, the ids that stayed kept", async () => {
  claimRows = CLAIM2;
  oldPoints = [{ id: pid(1), part_idx: 0, kind: "indication", subject: "Mockaquine", text: "רק Mockaquine פועלת על ה-dormozoite." }];
  pointsReplies = [
    {
      part: 0,
      delay: 400, // the longer part ends last
      points: [
        P0_ITEM,
        pointItem(0, 2, "contra", "לפני Mockaquine בודקים FXR.", [7], true, 3),
        pointItem(0, 1, "indication", "רק Mockaquine פועלת על ה-dormozoite בכבד!", [5]),
        pointItem(0, 9, "trivia", "נקודה עם סוג לא מוכר", [5]),
      ],
    },
    { part: 1, points: [P1_ITEM, pointItem(0, 1, "drug", "נקודה של חלק אחר בקריאה של חלק 1.", [5])] },
  ];
  const r = await call({ action: "points" });
  assert.equal(r.error, null);
  assert.deepEqual(r.lines.map((l) => l.t), ["start", "part", "part", "done"]);
  assert.deepEqual(
    partLines(r.lines),
    [
      ["part", 1, 1],
      ["part", 0, 2],
    ],
    "a part's line as soon as it is saved: part 1 first",
  );
  assert.deepEqual(r.lines.at(-1), { t: "done", parts: 2, points: 3, costUsd: r.lines.at(-1)!.costUsd, unsettled: 0 });
  assert.equal(models(POINTS_SYSTEM).length, 2, "one call per part");
  const calls = models(POINTS_SYSTEM);
  const texts = calls.map(userText);
  assert.ok(texts.some((t) => t.startsWith("The summary's part, paragraph by paragraph. List the points to know of it.\n\nPart 0: \"מחזור החיים\" (slides 1-12)\n¶0 מחזור החיים\n¶1 ה-dormozoite ישן בכבד") && !t.includes("Part 1")));
  assert.ok(texts.some((t) => t.includes('Part 1: "מנגנונים" (slides 13-24)') && !t.includes("Part 0")));
  const firstSave = rpcs("study_points_save")[0].seq;
  assert.ok(calls.every((m) => m.seq < firstSave), "both calls were made before either part was saved: in parallel");
  const reserves = rpcs("study_reserve").map(args);
  assert.deepEqual(
    reserves.map((x) => [x.p_kind, x.p_ref, x.p_daily, x.p_daily_ref, x.p_share, x.p_member_share, x.p_key, x.p_lecture]),
    [
      ["points", "read", POLICY.points.daily, POLICY.points.dailyRef, POLICY.points.share, POLICY.points.memberShare, KEY, LECTURE],
      ["points", "part 1", null, null, POLICY.points.share, POLICY.points.memberShare, KEY, LECTURE],
    ],
    "the read's first call is the read (ref read), its other calls are not; none is counted a day",
  );
  assert.deepEqual([reserves[0].p_daily, reserves[0].p_share, reserves[0].p_member_share], [null, 1, null], "one budget: the month's cap alone");
  assert.ok(rpcs("study_reserve")[0].seq < calls[0].seq, "reserved before the stream");
  assert.ok(rpcs("study_reserve")[1].seq < calls[1].seq);
  assert.deepEqual(
    rpcs("study_settle").map((l) => args(l).p_id).sort(),
    [101, 102],
    "each call settled against its own reservation",
  );
  const saves = rpcs("study_points_save").map(args);
  assert.deepEqual(
    saves.map((x) => [x.p_part, x.p_md5, x.p_key]),
    [
      [1, "b".repeat(32), KEY],
      [0, "a".repeat(32), KEY],
    ],
  );
  const s0 = saves[1];
  assert.equal(s0.p_points.length, 2, "the repeat is one point, the unknown kind is dropped");
  assert.equal(s0.p_points[0].id, pid(1), "the point that stayed keeps its id");
  assert.equal(s0.p_points[1].id, undefined, "a new point gets a new id");
  assert.deepEqual([s0.p_points[1].kind, s0.p_points[1].red_flag, s0.p_points[1].anchor], ["contra", true, 2]);
  assert.deepEqual(saves[0].p_points.map((x: any) => x.text), ["Testoquine מצטברת בוואקואולה."], "part 1's call keeps only part 1's points");
  assert.equal(rpcs("study_points_fail").length, 0);
});

test("points: one part's reply cut short or refused fails that part with the reason, as a try; the other parts are saved", async () => {
  for (const stop of ["max_tokens", "refusal"] as const) {
    log = [];
    claimRows = CLAIM2;
    pointsReplies = [
      { part: 0, points: [P0_ITEM] },
      { part: 1, points: [P1_ITEM], stop, delay: 100 },
    ];
    const r = await call({ action: "points" });
    assert.equal(r.error, null);
    assert.deepEqual(partLines(r.lines), [
      ["part", 0, 1],
      ["fail", 1, stop === "max_tokens" ? "truncated" : "refusal"],
    ]);
    assert.equal(r.lines.at(-1)!.t, "done");
    assert.deepEqual(rpcs("study_points_save").map((l) => args(l).p_part), [0]);
    assert.deepEqual(args(rpcs("study_points_fail")[0]).p_parts, [1]);
    assert.equal(args(rpcs("study_points_fail")[0]).p_refused, undefined, "a paid try counts toward 'gave up'");
    assert.equal(rpcs("study_settle").length, 2);
  }
});

test("points: busy, no summary and a refused reservation answer before any model call; the claimed parts fail", async () => {
  for (const [code, status] of [
    ["busy", 409],
    ["no summary", 409],
    ["summary not ready", 409],
    ["gave up", 409],
  ] as const) {
    claimRows = code;
    const r = await call({ action: "points" });
    assert.deepEqual([r.status, r.json], [status, { error: code }]);
  }
  claimRows = [{ part_idx: 0, heading: "מחזור החיים", slide_from: 1, slide_to: 12, md5: "a".repeat(32) }];
  reserveRefusal = "member_share";
  const r = await call({ action: "points" });
  assert.deepEqual([r.status, r.json], [402, { error: "member_share" }]);
  assert.deepEqual(
    rpcs("study_points_fail").map((l) => [args(l).p_parts, args(l).p_error, args(l).p_refused]),
    [[[0], "member_share", true]],
    "a refused reservation gives the claim's try back (nothing was asked of the model)",
  );
  assert.equal(models().length, 0);
});

test("points: a reservation refused mid-read stops new calls: the call in flight is saved, the parts never asked fail given back with the reason (a line each), and the stream ends with the code", async () => {
  claimRows = [...CLAIM2, { part_idx: 2, heading: "עוד", slide_from: 13, slide_to: 24, md5: "c".repeat(32) }];
  SECTIONS.push({ idx: 2, title: "עוד", slide_from: 13, slide_to: 24, gen: 1, markdown: MD[1] });
  try {
    reserveRefusal = "member_share";
    reservesGranted = 1; // the read's first reservation, before the stream
    pointsReplies = [{ part: 0, points: [P0_ITEM], delay: 100 }];
    const r = await call({ action: "points" });
    assert.equal(r.status, 200);
    assert.equal(r.error, "member_share");
    assert.deepEqual(partLines(r.lines), [
      ["fail", 1, "member_share"],
      ["fail", 2, "member_share"],
      ["part", 0, 1],
    ]);
    assert.equal(models(POINTS_SYSTEM).length, 1, "nothing asked after the refusal");
    assert.deepEqual(
      rpcs("study_points_fail").map((l) => [args(l).p_parts, args(l).p_error, args(l).p_refused]),
      [
        [[1], "member_share", true],
        [[2], "member_share", true],
      ],
      "a refused reservation gives the claim's try back",
    );
    assert.equal(rpcs("study_settle").length, 1);
  } finally {
    SECTIONS.pop();
  }
});

test("points: a model error fails its own part as a try and stops new calls; a call already in flight is saved; the stream ends with the error", async () => {
  claimRows = CLAIM2;
  pointsReplies = [
    { part: 0, status: 400 },
    { part: 1, points: [P1_ITEM], delay: 150 },
  ];
  const r = await call({ action: "points" });
  assert.equal(r.error, "api_400", "the stream ends with the model's error");
  assert.deepEqual(partLines(r.lines), [
    ["fail", 0, "api_400"],
    ["part", 1, 1],
  ]);
  assert.deepEqual(
    rpcs("study_points_fail").map((l) => [args(l).p_parts, args(l).p_refused ?? false]),
    [[[0], false]],
  );
});

/** readPoints itself, with the action's clients: the time limit and the bound on calls. */
async function readDirect(o: { parts: number[]; stopIn: number; concurrency?: number; pieceMinMs?: number }) {
  const req = new Request("http://localhost/", { headers: { authorization: `Bearer ${TOKEN}` } });
  const { sb } = await memberClient(req);
  const claim = CLAIM2.filter((c) => o.parts.includes(c.part_idx));
  const { parts, old } = await claimedParts(sb, LECTURE, claim);
  const lines: Line[] = [];
  let error: string | null = null;
  try {
    await readPoints({
      client: anthropicClient(),
      sb,
      lecture,
      parts,
      old,
      stopAt: Date.now() + o.stopIn,
      write: (l) => lines.push(JSON.parse(l)),
      concurrency: o.concurrency,
      pieceMinMs: o.pieceMinMs,
    });
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return { lines, error };
}

test("points: with one call at a time, a model error leaves the parts never asked failed and given back; the time limit fails a part not started in time, given back", async () => {
  pointsReplies = [{ part: 0, status: 400 }];
  const a = await readDirect({ parts: [0, 1], stopIn: 200_000, concurrency: 1 });
  assert.match(a.error ?? "", /400/);
  assert.deepEqual(partLines(a.lines), [
    ["fail", 0, "api_400"],
    ["fail", 1, "api_400"],
  ]);
  assert.deepEqual(
    rpcs("study_points_fail").map((l) => [args(l).p_parts, args(l).p_refused ?? false]),
    [
      [[0], false],
      [[1], true],
    ],
  );
  assert.equal(models(POINTS_SYSTEM).length, 1);
  // Part 0 takes 600 ms; then less than PIECE_MIN_MS is left before stopAt: part 1 is not started.
  log = [];
  pointsReplies = [{ part: 0, points: [P0_ITEM], delay: 600 }];
  const b = await readDirect({ parts: [0, 1], stopIn: PIECE_MIN_MS + 300, concurrency: 1 });
  assert.equal(b.error, null);
  assert.deepEqual(partLines(b.lines), [
    ["part", 0, 1],
    ["fail", 1, "timeout"],
  ]);
  assert.deepEqual(
    rpcs("study_points_fail").map((l) => [args(l).p_parts, args(l).p_error, args(l).p_refused]),
    [[[1], "timeout", true]],
  );
  assert.equal(models(POINTS_SYSTEM).length, 1);
  assert.equal(rpcs("study_reserve").length, 1, "no reservation for a part never started");
});

test("points: a call still running at the time limit is stopped; its part fails as a try (timeout), the others are saved", async () => {
  pointsReplies = [
    { part: 0, points: [P0_ITEM], hang: 8_000 },
    { part: 1, points: [P1_ITEM] },
  ];
  const t0 = Date.now();
  const r = await readDirect({ parts: [0, 1], stopIn: 5_000, pieceMinMs: 0 });
  assert.ok(Date.now() - t0 < 7_500, "stopped at the limit, not at the reply's end");
  assert.equal(r.error, null);
  assert.deepEqual(partLines(r.lines), [
    ["part", 1, 1],
    ["fail", 0, "timeout"],
  ]);
  assert.deepEqual(
    rpcs("study_points_fail").map((l) => [args(l).p_parts, args(l).p_error, args(l).p_refused]),
    [[[0], "timeout", undefined]],
  );
  assert.equal(rpcs("study_settle").length, 2, "the stopped call is settled too");
});

test("points: the reading goes on when the phone closes the stream (waitUntil keeps it): every part saved, every call settled", async () => {
  const CTX = Symbol.for("@vercel/request-context");
  const kept: Array<Promise<unknown>> = [];
  (globalThis as Record<symbol, unknown>)[CTX] = { get: () => ({ waitUntil: (p: Promise<unknown>) => kept.push(p) }) };
  try {
    claimRows = CLAIM2;
    pointsReplies = [
      { part: 0, points: [P0_ITEM], delay: 300 },
      { part: 1, points: [P1_ITEM], delay: 500 },
    ];
    const res = await post({ op: "questions", lectureId: LECTURE, action: "points" });
    const reader = res.body!.getReader();
    await reader.read(); // the first byte
    await reader.cancel(); // the phone is locked
    assert.equal(rpcs("study_points_save").length, 0, "nothing saved yet when the phone left");
    assert.equal(kept.length, 1, "the reading is handed to waitUntil");
    await Promise.all(kept);
    assert.deepEqual(rpcs("study_points_save").map((l) => args(l).p_part), [0, 1]);
    assert.equal(rpcs("study_settle").length, 2);
    assert.equal(rpcs("study_points_fail").length, 0);
  } finally {
    delete (globalThis as Record<symbol, unknown>)[CTX];
  }
});

// ═══ plan ═══

test("plan: the setup screen's numbers, free: parts and points, the three levels, the plan of the options, the estimates, the month", async () => {
  const r = await call({ action: "plan" });
  assert.equal(r.status, 200);
  const j = r.json;
  assert.deepEqual(j.lecture, { slides: 24 });
  assert.deepEqual(j.points, { total: 6, current: true, stale: [], busy: false });
  assert.deepEqual(j.levels, { focused: 2, full: 3, deep: 6 }, "ממוקד: a quarter, half up, every red flag; מלא: a half; מקיף: all");
  assert.deepEqual([j.plan.level, j.plan.total, j.plan.batches], ["full", 3, 2]);
  assert.deepEqual(j.estimate.readUsd, 0);
  assert.deepEqual([j.estimate.questionsUsd, j.estimate.solverUsd, j.estimate.totalUsd, j.estimate.perQuestionUsd, j.estimate.levels], [0.12, 0.02, 0.12, 0.04, { focused: 0.08, full: 0.12, deep: 0.24 }]);
  assert.deepEqual(j.spent, { groupUsd: 3.21, mineUsd: 0.42, capUsd: 33, share: POLICY.practice.share, memberShare: POLICY.practice.memberShare });
  assert.deepEqual([j.spent.share, j.spent.memberShare], [1, null], "one budget: the cap, nobody's share");
  assert.equal(rpcs("study_reserve").length + models().length, 0, "nothing spent");
  // A stale part: its reading's estimate, and the stale list.
  pointsState = state([true, false]);
  const s = await call({ action: "plan", options: { level: "custom", count: 2, parts: [1], styles: ["not_true"] } });
  assert.deepEqual([s.json.points.current, s.json.points.stale, s.json.plan.total, s.json.levels], [false, [1], 2, { focused: 1, full: 1, deep: 2 }]);
  assert.ok(s.json.estimate.readUsd > 0);
});

test("plan: bad options answer 400 with their code; a part not in the summary is bad parts", async () => {
  for (const [options, code] of [
    [{ level: "everything" }, "bad level"],
    [{ level: "custom", count: 0 }, "count out of range"],
    [{ styles: ["essay"] }, "bad styles"],
    [{ difficulty: "x" }, "bad difficulty"],
    [{ focus: "א".repeat(201) }, "focus too long"],
    [{ parts: [9] }, "bad parts"],
  ] as const) {
    const r = await call({ action: "plan", options });
    assert.deepEqual([r.status, r.json], [400, { error: code }], code);
  }
  assert.deepEqual((await call({ action: "nothing" })).json, { error: "bad action" });
  assert.deepEqual((await post({ op: "questions", action: "plan" }).then((r) => r.json())) as unknown, { error: "lectureId required" });
});

test("plan and create (no model call) serve a token with 2 minutes left; points and style still answer 401 session expiring, and under 30 s plan does too", async () => {
  const tokenFor = (secondsLeft: number) => `${b64({ alg: "HS256" })}.${b64({ sub: USER, exp: Math.floor(Date.now() / 1000) + secondsLeft })}.sig`;
  const send = (token: string, body: Record<string, unknown>) =>
    ai.fetch(
      new Request("http://localhost/api/study/ai", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ op: "questions", lectureId: LECTURE, ...body }),
      }),
    );
  const late = tokenFor(120);
  const plan = await send(late, { action: "plan" });
  assert.equal(plan.status, 200, "plan reads and answers in a second");
  const create = await send(late, { action: "create", options: { level: "full" } });
  assert.equal(create.status, 200, "create saves the request with one RPC");
  for (const body of [{ action: "points" }, { action: "style", text: "שאלה לדוגמה?" }]) {
    const r = await send(late, body);
    assert.deepEqual([r.status, await r.json()], [401, { error: "session expiring" }], `${body.action} calls the model and saves after it`);
  }
  assert.equal(models().length, 0, "no model call with a token about to end");
  const r = await send(tokenFor(20), { action: "plan" });
  assert.deepEqual([r.status, await r.json()], [401, { error: "session expiring" }], "under 30 s even plan refuses it");
});

test("plan: a slide saved without tables, a null slide or slides that are not a list plan with what there is (200, not a TypeError)", async () => {
  const slides = lecture.slides;
  try {
    lecture.slides = slides.map(({ tables: _t, ...s }, i) => (i === 19 ? { ...s, tables: [[["a"]]] } : s)) as unknown as Lecture["slides"];
    const r = await call({ action: "plan" });
    assert.equal(r.status, 200);
    assert.deepEqual([r.json.lecture, r.json.facts["0"].tables, r.json.facts["1"].tables], [{ slides: 24 }, false, true], "slide 20's table still counts");
    lecture.slides = [null, ...slides] as unknown as Lecture["slides"];
    assert.equal((await call({ action: "plan" })).status, 200);
    lecture.slides = null as unknown as Lecture["slides"];
    const n = await call({ action: "plan" });
    assert.deepEqual([n.status, n.json.lecture], [200, { slides: 0 }]);
  } finally {
    lecture.slides = slides;
  }
  const parts = [{ part_idx: 0, slide_from: 1, slide_to: 12 }];
  assert.deepEqual([...tableParts({ slides: [{ n: 3 }] as unknown as Lecture["slides"] }, parts)], []);
  assert.deepEqual([...tableParts({ slides: [{ n: 3, tables: [[["x"]]] }] as unknown as Lecture["slides"] }, parts)], [0]);
  assert.equal(partFacts({ slides: undefined } as unknown as Lecture, parts, [], []).get(0)?.tables, false);
});

// ═══ plan and create for practice sets (docs/study/sets.md; design-practice §8.1-§8.2) ═══

/** The bank: one question on points 1 and 2 (part 0), one hidden by two flags on point 3 (it covers nothing). */
const BANK = [
  { points: [pid(1), pid(2)], hidden_at: null },
  { points: [pid(3)], hidden_at: "2026-11-20T10:00:00Z" },
];

test("plan, fresh first: the bank's coverage plans uncovered points first, `covers` counts only new ones, and plan.styles counts the types", async () => {
  // One משלי question on part 0 takes two points: the red flag (point 2), then an uncovered one before the weightier covered point 1.
  const before = await call({ action: "plan", options: { level: "custom", count: 1, parts: [0], styles: ["case"] } });
  assert.deepEqual(before.json.plan.parts, [{ part_idx: 0, points: 4, red_flags: 1, questions: 1, covers: 2 }], "an empty bank: both points are new");
  assert.deepEqual(before.json.plan.styles, { case: 1 });
  bankRows = BANK;
  const r = await call({ action: "plan", options: { level: "custom", count: 1, parts: [0], styles: ["case"] } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.plan.parts, [{ part_idx: 0, points: 4, red_flags: 1, questions: 1, covers: 1 }], "point 2 is in the bank; point 3 is new (its question is hidden)");
  assert.equal(r.json.inputs, undefined, "the planning inputs only when asked");
  assert.equal(rpcs("study_practice_overview").length, 0);
  const mixed = await call({ action: "plan", options: { level: "full", styles: ["case", "mechanism"] } });
  assert.deepEqual(mixed.json.plan.styles, { case: 2, mechanism: 1 });
  assert.deepEqual(
    mixed.json.plan.parts.map((p: { covers: number }) => p.covers),
    [2, 2],
    "מלא covers part 0's two new points and part 1's two",
  );
  assert.equal(models().length + rpcs("study_reserve").length, 0, "nothing spent");
});

test("create, fresh first: the batches carry the uncovered points before the covered ones, as plan showed", async () => {
  bankRows = BANK;
  const r = await call({ action: "create", options: { level: "custom", count: 1, parts: [0], styles: ["case"] } });
  assert.equal(r.status, 200);
  const [c] = rpcs("study_request_create").map(args);
  assert.deepEqual(c.p_batches[0].points, [pid(2), pid(3)], "the red flag, then point 3 (new) before point 1 (in the bank)");
  bankRows = [];
  log = [];
  await call({ action: "create", options: { level: "custom", count: 1, parts: [0], styles: ["case"] } });
  assert.deepEqual(rpcs("study_request_create").map(args)[0].p_batches[0].points, [pid(1), pid(2)], "an empty bank: the weightiest, as before");
});

test("plan with inputs, before section L: the points and their coverage, the bank, what is free, the headroom, the prices; no sets yet", async () => {
  bankRows = BANK;
  overviewRows = [
    { lecture_id: LECTURE, exam_id: null, questions: 14, answered: 5, wrong_now: 1, last_at: null },
    { lecture_id: "11111111-0000-4000-8000-000000000099", exam_id: null, questions: 40, answered: 0, wrong_now: 0, last_at: null },
  ];
  const r = await call({ action: "plan", inputs: true });
  assert.equal(r.status, 200);
  const i = r.json.inputs;
  assert.deepEqual(
    i.points,
    POINTS.map((p) => ({ id: p.id, part_idx: p.part_idx, n: p.n, kind: p.kind, red_flag: p.red_flag, weight: p.weight })),
    "only what planning needs: no text",
  );
  assert.deepEqual(i.covered, [pid(1), pid(2)]);
  assert.equal(i.active, 2, "the 150 cap counts a hidden question too");
  assert.equal(i.free, 9, "14 keyed questions, 5 answered");
  assert.deepEqual([i.making, i.recent, i.dailyLeft], [null, null, null], "section L 1 is not installed");
  for (const f of ["study_lecture_making", "study_qsets_shelf", "study_qset_room"]) assert.equal(rpcs(f).length, 0, `${f} is L's`);
  assert.deepEqual(i.headroom, { group80: 29.79, member40: null, line: null }, "$33 − $3.21 to the cap; no member's share");
  assert.deepEqual([i.perQuestionUsd, i.readUsd, i.styleUsd], [0.04, 0, 0.01]);
  assert.equal(models().length + rpcs("study_reserve").length, 0, "nothing spent");
  // A stale part: the read's price is in the inputs too; an overview that fails is null, not a 500.
  pointsState = state([true, false]);
  overviewRows = "forbidden";
  const s = await call({ action: "plan", inputs: true });
  assert.equal(s.status, 200);
  assert.ok(s.json.inputs.readUsd > 0);
  assert.equal(s.json.inputs.readUsd, s.json.estimate.readUsd);
  assert.equal(s.json.inputs.free, null);
  // No row for the lecture: nothing to solve for free.
  overviewRows = [];
  assert.equal((await call({ action: "plan", inputs: true })).json.inputs.free, 0);
});

test("plan with inputs and section L 1: open and recent sets and the sets line (the month's cap); no day's sets left", async () => {
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 2, L: 1 };
  const now = Date.now();
  const iso = (daysAgo: number) => new Date(now - daysAgo * 86_400_000).toISOString();
  makingRows = [{ set_id: "s-1", author_name: "שוהם", made: "6", want: 10, state: "making", updated_at: iso(0), is_mine: false }];
  shelfRows = [
    { id: "s-2", title: "משתנים · 10 שאלות", author_name: "נועה", created_at: iso(2), size: 10, want: 10, state: "ready", is_hidden: false },
    { id: "s-3", title: "ישן", author_name: "נועה", created_at: iso(8), size: 5, want: 5, state: "ready", is_hidden: false },
    { id: "s-4", title: "הוסתר", author_name: "עומר", created_at: iso(1), size: 5, want: 5, state: "ready", is_hidden: true },
  ];
  roomRow = [{ sets_usd: 10.5, today: 3 }];
  const r = await call({ action: "plan", inputs: true });
  assert.equal(r.status, 200);
  const i = r.json.inputs;
  assert.deepEqual(i.making, [{ set_id: "s-1", author_name: "שוהם", made: 6, want: 10, state: "making", updated_at: iso(0) }]);
  assert.deepEqual(
    i.recent.map((x: { id: string }) => x.id),
    ["s-2"],
    "the last 7 days, not hidden",
  );
  assert.deepEqual([i.headroom.line, i.dailyLeft], [22.5, null], "$33 − $10.50; no sets a day");
  assert.deepEqual(args(rpcs("study_qsets_shelf")[0]), { p_group: GROUP, p_lecture: LECTURE, p_limit: 40 });
  assert.deepEqual(args(rpcs("study_lecture_making")[0]), { p_lecture: LECTURE });
  assert.deepEqual(args(rpcs("study_qset_room")[0]), { p_group: GROUP });
  // STUDY_SETS_MONTHLY_USD is not read: the line stays the cap, and today's sets are no count.
  process.env.STUDY_SETS_MONTHLY_USD = "8";
  roomRow = { sets_usd: 10.5, today: 7 };
  try {
    const o = await call({ action: "plan", inputs: true });
    assert.deepEqual([o.json.inputs.headroom.line, o.json.inputs.dailyLeft], [22.5, null]);
  } finally {
    delete process.env.STUDY_SETS_MONTHLY_USD;
  }
  // Past the cap: 0, never negative.
  roomRow = { sets_usd: 34, today: 0 };
  const past = await call({ action: "plan", inputs: true });
  assert.deepEqual([past.json.inputs.headroom.line, past.json.inputs.dailyLeft], [0, null]);
  // L's reads failing: those figures are null and the plan still answers.
  makingRows = "forbidden";
  shelfRows = "forbidden";
  roomRow = "forbidden";
  const f = await call({ action: "plan", inputs: true });
  assert.equal(f.status, 200);
  assert.deepEqual([f.json.inputs.making, f.json.inputs.recent, f.json.inputs.headroom.line, f.json.inputs.dailyLeft], [null, null, null, null]);
  assert.equal(f.json.inputs.headroom.group80, 29.79);
});

// ═══ create with a set (practice sets, section L 1; design-practice §8.3, §8.6) ═══

const SET_OPTIONS = { level: "custom", count: 3, parts: [0], styles: ["case"], difficulty: "exam", focus: "מה בודקים לפני טיפול" };
const L_SCHEMA = () => ({ ...REQUIRED_SCHEMA, Q: 2, L: 1 });
const lCalls = () => log.filter((l) => /^\/rest\/v1\/(rpc\/study_(qset|qsets|lecture_making)|study_qset)/.test(l.path)).map((l) => l.path);

test("create without a set takes today's path; with L installed it reads only the sets line (the month's cap since 8 Dec 2026), and past it is 402 sets_line", async () => {
  schemaAnswer = L_SCHEMA();
  const r = await call({ action: "create", options: SET_OPTIONS });
  assert.equal(r.status, 200);
  assert.equal(r.json.set, undefined);
  assert.equal(rpcs("study_request_create").length, 1);
  assert.deepEqual(lCalls(), ["/rest/v1/rpc/study_qset_room"], "one read of L: the line, never a set");
  // The old screens (OD22) and rounds cannot write past the sets line either: now the cap, not OD12's $12.
  roomRow = { sets_usd: 12, today: 0 };
  assert.equal((await call({ action: "create", options: SET_OPTIONS })).status, 200, "past the old $12 line, under the cap");
  log = [];
  roomRow = { sets_usd: 33, today: 0 };
  const past = await call({ action: "create", options: SET_OPTIONS });
  assert.deepEqual([past.status, past.json], [402, { error: "sets_line" }]);
  assert.equal(rpcs("study_request_create").length, 0);
  // The day's sets are not counted for a request without a set; a figure that cannot be read checks nothing.
  roomRow = { sets_usd: 1, today: 9 };
  assert.equal((await call({ action: "create", options: SET_OPTIONS })).status, 200);
  roomRow = "forbidden";
  assert.equal((await call({ action: "create", options: SET_OPTIONS })).status, 200);
});

test("create with a set: the lines checked, the set begun (no count a day, the sets line at the month's cap, no focus), then its request through study_qset_attach", async () => {
  schemaAnswer = L_SCHEMA();
  roomRow = [{ sets_usd: 1.25, today: 2 }];
  const r = await call({ action: "create", options: SET_OPTIONS, set: { want: 3 } });
  assert.equal(r.status, 200);
  const [b] = rpcs("study_qset_begin").map(args);
  assert.deepEqual(b, {
    p_lecture: LECTURE,
    p_set: { title: "הרצאה לדוגמה · 3 שאלות", want: 3, options: { level: "custom", difficulty: "exam", types: ["case"], parts: [0] } },
    p_phase: null,
    p_force: false,
    p_daily: SETS_DAILY,
    p_line: 33,
    p_key: KEY,
  });
  assert.equal(SETS_DAILY, null, "no sets a day: study_qset_begin skips the count");
  assert.ok(!JSON.stringify(b.p_set).includes("טיפול"), "the focus stays in the request (the group sees it there), never on the set");
  const [a] = rpcs("study_qset_attach").map(args);
  assert.equal(a.p_set, QSET);
  assert.equal(a.p_key, KEY);
  assert.deepEqual(a.p_request, { level: "custom", count: 3, parts: [0], styles: ["case"], difficulty: "exam", style_note: "", style_example: "", focus: "מה בודקים לפני טיפול" });
  assert.equal(rpcs("study_request_create").length, 0, "the request is made inside attach, under the round lock");
  assert.deepEqual(r.json.set, { id: QSET, state: "making" });
  assert.equal(r.json.request.id, REQ);
  assert.equal(r.json.batches.length, 1);
  assert.equal(models().length + rpcs("study_reserve").length, 0, "free: no model, no reservation");
  // The member's own title, its spaces tidied.
  await call({ action: "create", options: SET_OPTIONS, set: { want: 3, title: "  חזרה   לפני  המבחן " } });
  assert.equal(args(rpcs("study_qset_begin").at(-1)!).p_set.title, "חזרה לפני המבחן");
});

test("create with a set: a malformed set or a set in a round is 400 bad set", async () => {
  schemaAnswer = L_SCHEMA();
  for (const set of [{ want: 0 }, { want: 41 }, { want: 2.5 }, { want: 3, title: "x".repeat(81) }, { want: 3, phase: "write" }, { want: 3, id: "nope" }, "set"]) {
    const b = await call({ action: "create", options: SET_OPTIONS, set });
    assert.deepEqual([b.status, b.json], [400, { error: "bad set" }], JSON.stringify(set));
  }
  const round = await call({ action: "create", options: SET_OPTIONS, set: { want: 3 }, planId: "88888888-0000-4000-8000-000000000001" });
  assert.deepEqual([round.status, round.json], [400, { error: "bad set" }], "course sets are WP20");
  assert.equal(rpcs("study_qset_begin").length, 0);
});

test("create with a set and stale points: 409 points stale (nothing begun) unless the phone asks for the read phase; the second call with set.id attaches, never begins again", async () => {
  schemaAnswer = L_SCHEMA();
  pointsState = state([false, true]);
  // Points gone stale between plan and "ליצור": as without a set, the screen reads them first (MakeJob).
  const stale = await call({ action: "create", options: SET_OPTIONS, set: { want: 3 } });
  assert.deepEqual([stale.status, stale.json], [409, { error: "points stale" }]);
  assert.equal(rpcs("study_qset_begin").length, 0, "no set is begun that nobody would read for");
  const r = await call({ action: "create", options: SET_OPTIONS, set: { want: 3, phase: "read" } });
  assert.deepEqual([r.status, r.json], [200, { set: { id: QSET, state: "reading" }, phase: "read" }]);
  assert.equal(args(rpcs("study_qset_begin")[0]).p_phase, "read");
  assert.equal(rpcs("study_qset_attach").length + rpcs("study_request_create").length, 0, "no request before the points are read");
  // Still stale on the second call: 409, as without a set.
  const fresh = () => new Date().toISOString();
  qsetRows = [{ id: QSET, lecture_id: LECTURE, state: "reading", want: 3, updated_at: fresh(), options: {} }];
  const early = await call({ action: "create", options: SET_OPTIONS, set: { want: 3, id: QSET } });
  assert.deepEqual([early.status, early.json], [409, { error: "points stale" }]);
  // Read: the second call plans with the fresh points and attaches.
  pointsState = state([true, true]);
  log = [];
  const second = await call({ action: "create", options: SET_OPTIONS, set: { want: 3, id: QSET } });
  assert.equal(second.status, 200);
  assert.deepEqual(second.json.set, { id: QSET, state: "making" });
  assert.equal(rpcs("study_qset_begin").length, 0);
  assert.equal(args(rpcs("study_qset_attach")[0]).p_set, QSET);
  assert.deepEqual(args(rpcs("study_qset_room")[0]), { p_group: GROUP }, "the lines are checked again with the real plan");
  // Never more than the set began with: a set of 2 plans 2, whatever the options ask.
  log = [];
  qsetRows = [{ id: QSET, lecture_id: LECTURE, state: "reading", want: 2, updated_at: fresh(), options: {} }];
  assert.equal((await call({ action: "create", options: { ...SET_OPTIONS, count: 40 }, set: { want: 3, id: QSET } })).status, 200);
  assert.equal(args(rpcs("study_qset_attach")[0]).p_request.count, 2);
  // Past the sets line (the month's cap) the continuation is refused; past the old $12 line or with 5 sets today it goes on.
  roomRow = { sets_usd: 0, today: 5 };
  assert.equal((await call({ action: "create", options: SET_OPTIONS, set: { want: 3, id: QSET } })).status, 200);
  roomRow = { sets_usd: 12, today: 0 };
  assert.equal((await call({ action: "create", options: SET_OPTIONS, set: { want: 3, id: QSET } })).status, 200, "past the old $12 line, under the cap");
  roomRow = { sets_usd: 33, today: 0 };
  assert.deepEqual((await call({ action: "create", options: SET_OPTIONS, set: { want: 3, id: QSET } })).json, { error: "sets_line" });
  roomRow = { sets_usd: 0, today: 0 };
  // Not reading any more, or read more than 10 minutes ago: 409 set not reading.
  for (const row of [
    { state: "making", updated_at: fresh() },
    { state: "reading", updated_at: new Date(Date.now() - 11 * 60_000).toISOString() },
    { state: "reading", updated_at: null },
  ]) {
    qsetRows = [{ id: QSET, lecture_id: LECTURE, want: 3, options: {}, ...row }];
    const late = await call({ action: "create", options: SET_OPTIONS, set: { want: 3, id: QSET } });
    assert.deepEqual([late.status, late.json], [409, { error: "set not reading" }], JSON.stringify(row));
  }
  // Another lecture's set, or one the member cannot see.
  qsetRows = [{ id: QSET, lecture_id: "11111111-0000-4000-8000-000000000099", state: "reading", updated_at: fresh(), options: {} }];
  assert.deepEqual((await call({ action: "create", options: SET_OPTIONS, set: { want: 3, id: QSET } })).json, { error: "bad set" });
  qsetRows = [];
  const gone = await call({ action: "create", options: SET_OPTIONS, set: { want: 3, id: QSET } });
  assert.deepEqual([gone.status, gone.json], [404, { error: "set not found" }]);
});

test("create with a set and an example: phase style; the signature kept on the set; a second call with another style is 400 bad style", async () => {
  schemaAnswer = L_SCHEMA();
  const r = await call({ action: "create", options: SET_OPTIONS, set: { want: 3, phase: "style" } });
  assert.deepEqual(r.json, { set: { id: QSET, state: "reading" }, phase: "style" });
  assert.equal(args(rpcs("study_qset_begin")[0]).p_phase, "style");
  // The example read on the generating screen: action style with the set's id keeps the signature.
  qsetRows = [{ id: QSET, lecture_id: LECTURE, state: "reading", want: 3, updated_at: new Date().toISOString(), options: {} }];
  styleReplies = [{ styles: [{ description: "מקרה קצר עם גיל ומין.", example: "אישה בת 28 עם חום.\nמה הצעד הבא?", options: 4, case: true, readable: true }] }];
  const st = await call({ action: "style", text: "אישה בת 28 עם חום. מה הצעד הבא?", setId: QSET });
  assert.equal(st.status, 200);
  const [kept] = rpcs("study_qset_style").map(args);
  assert.deepEqual(kept, { p_set: QSET, p_sig: st.json.sig, p_key: KEY });
  assert.deepEqual((await call({ action: "style", text: "שאלה?", setId: "nope" })).json, { error: "bad set" });
  // A set on another lecture (or none the member sees) is refused before the paid read.
  const paid = models().length;
  qsetRows = [{ id: QSET, lecture_id: "11111111-0000-4000-8000-000000000099", state: "reading", options: {} }];
  assert.deepEqual((await call({ action: "style", text: "שאלה?", setId: QSET })).json, { error: "bad set" });
  qsetRows = [];
  assert.deepEqual((await call({ action: "style", text: "שאלה?", setId: QSET })).json, { error: "bad set" });
  assert.equal(models().length, paid, "no model call for a set that is not this lecture's");
  // The second call: the same style passes, another one signed for this lecture does not.
  qsetRows = [{ id: QSET, lecture_id: LECTURE, state: "reading", want: 3, updated_at: new Date().toISOString(), options: { style_sig: st.json.sig } }];
  const style = { description: st.json.description, example: st.json.example, sig: st.json.sig };
  const ok = await call({ action: "create", options: { ...SET_OPTIONS, style }, set: { want: 3, id: QSET } });
  assert.equal(ok.status, 200);
  assert.equal(args(rpcs("study_qset_attach").at(-1)!).p_request.style_note, "מקרה קצר עם גיל ומין.");
  const other = { description: "אחר", example: "שאלה?", sig: await signStyle(KEY, LECTURE, "אחר", "שאלה?") };
  const bad = await call({ action: "create", options: { ...SET_OPTIONS, style: other }, set: { want: 3, id: QSET } });
  assert.deepEqual([bad.status, bad.json], [400, { error: "bad style" }]);
});

test("create with a set: Q's refusal abandons the set and keeps Q's code", async () => {
  schemaAnswer = L_SCHEMA();
  for (const [code, status] of [
    ["enough questions", 409],
    ["bad parts", 400],
    ["set not found", 404],
  ] as const) {
    log = [];
    attachRefusal = code;
    const r = await call({ action: "create", options: SET_OPTIONS, set: { want: 3 } });
    assert.deepEqual([r.status, r.json], [status, { error: code }], code);
    assert.deepEqual(rpcs("study_qset_abandon").map(args), [{ p_set: QSET }], code);
  }
});

test("create with a set: an open set on the lecture is 409 already making with who and how far; force passes it on", async () => {
  schemaAnswer = L_SCHEMA();
  beginAnswer = { open: { set_id: "55555555-0000-4000-8000-000000000009", state: "making", want: 10, made: 6, author_name: "שוהם", mine: false } };
  const r = await call({ action: "create", options: SET_OPTIONS, set: { want: 3 } });
  assert.deepEqual([r.status, r.json], [
    409,
    { error: "already making", set_id: "55555555-0000-4000-8000-000000000009", author_name: "שוהם", made: 6, want: 10, state: "making", mine: false },
  ]);
  assert.equal(rpcs("study_qset_attach").length, 0);
  beginAnswer = { set_id: QSET, state: "making" };
  const f = await call({ action: "create", options: SET_OPTIONS, set: { want: 3 }, force: true });
  assert.equal(f.status, 200);
  assert.equal(args(rpcs("study_qset_begin").at(-1)!).p_force, true);
});

test("create with a set: one budget: past the old 80%, 40%, $12 and 5-a-day lines it goes on; 402 for the month's cap, the sets line at the cap, too big for what is left, off", async () => {
  schemaAnswer = L_SCHEMA();
  const refused = async (code: string) => {
    log = [];
    const r = await call({ action: "create", options: SET_OPTIONS, set: { want: 3 } });
    assert.deepEqual([r.status, r.json], [402, { error: code }], code);
  };
  const goesOn = async (what: string) => {
    log = [];
    const r = await call({ action: "create", options: SET_OPTIONS, set: { want: 3 } });
    assert.equal(r.status, 200, what);
    assert.equal(rpcs("study_qset_begin").length, 1, what);
  };
  // What each old line refused now goes on (decision of 8 Dec 2026).
  groupSpent = 33 * 0.8 + 0.5;
  await goesOn("the group past the old 80% line");
  groupSpent = 3.21;
  mySpent = 33 * 0.4 + 1;
  await goesOn("the member past the old 40% share: nobody's share");
  mySpent = 0.42;
  roomRow = { sets_usd: 12, today: 0 };
  await goesOn("the sets past the old $12 line");
  roomRow = { sets_usd: 0, today: 5 };
  await goesOn("a sixth set today: no count a day");
  roomRow = { sets_usd: 0, today: 0 };
  // The month's cap spent: 402 reserve, before the set is begun.
  groupSpent = 33;
  await refused("reserve");
  assert.equal(rpcs("study_qset_begin").length, 0, "checked before the set is begun");
  groupSpent = 3.21;
  // The sets line, now the month's cap.
  roomRow = { sets_usd: 33, today: 0 };
  await refused("sets_line");
  // $33 − $32.10 = $0.90 left to the cap: under 3 × $0.04 + $1.00.
  roomRow = { sets_usd: 0, today: 0 };
  groupSpent = 32.1;
  await refused("too_big");
  assert.equal(rpcs("study_qset_begin").length, 0);
  // $33 − $31.80 = $1.20: enough for $0.12 + $1.00.
  groupSpent = 31.8;
  assert.equal((await call({ action: "create", options: SET_OPTIONS, set: { want: 3 } })).status, 200);
  groupSpent = 3.21;
  // The database's own refusals under its lock (a race past the reads above, or the switches); with
  // p_daily null it never counts the day, so its daily_limit cannot come.
  for (const code of ["sets_line", "off"]) {
    beginAnswer = code;
    await refused(code);
  }
  // A figure that cannot be read checks nothing; begin still decides.
  beginAnswer = { set_id: QSET, state: "making" };
  roomRow = "forbidden";
  assert.equal((await call({ action: "create", options: SET_OPTIONS, set: { want: 3 } })).status, 200);
});

test("setTitle: the lecture's title and the size, cut to fit 80 characters", () => {
  assert.equal(setTitle("משתנים", 10), "משתנים · 10 שאלות");
  const long = setTitle("א".repeat(120), 20);
  assert.equal(long.length, 80);
  assert.ok(long.endsWith("… · 20 שאלות"));
});

// ═══ create ═══

test("create: the plan saved as a request and its batches (study_request_create, with the key)", async () => {
  const r = await call({ action: "create", options: { level: "deep", styles: ["case", "blank_table"], difficulty: "hard", focus: " מה בודקים לפני טיפול " } });
  assert.equal(r.status, 200);
  const [c] = rpcs("study_request_create").map(args);
  assert.equal(c.p_key, KEY);
  assert.deepEqual(c.p_request, {
    level: "deep",
    count: 6,
    parts: [0, 1],
    styles: ["case", "blank_table"],
    difficulty: "hard",
    style_note: "",
    style_example: "",
    focus: "מה בודקים לפני טיפול",
  });
  assert.deepEqual(
    c.p_batches.map((b: any) => [b.part_idx, b.seq, b.wanted, b.points.length]),
    [
      [0, 0, 4, 4],
      [1, 0, 2, 2],
    ],
  );
  // Part 0's slides have no table: its blank tables become cases; part 1 (slide 20) keeps its blank table.
  assert.deepEqual(c.p_batches[0].styles, ["case", "case", "case", "case"]);
  assert.deepEqual(c.p_batches[1].styles, ["case", "blank_table"]);
  assert.deepEqual(r.json.request, { id: REQ, round: 3, level: "deep", count: 6, parts: [0, 1], styles: ["case", "blank_table"], difficulty: "hard" });
  assert.equal(r.json.batches.length, 2);
  assert.deepEqual(r.json.estimate, { questionsUsd: 0.24 }, "6 × $0.04 (practice sets OD11)");
  assert.equal(models().length, 0, "no model: the batches are written one by one afterwards");
});

test("create: stale points are 409 points stale; no points in the parts is 400; a forged style is 400 bad style; a signed one travels", async () => {
  pointsState = state([false, true]);
  assert.deepEqual((await call({ action: "create", options: {} })).json, { error: "points stale" });
  pointsState = state([true, true]).map((p, i) => (i === 0 ? { ...p, summary: "writing", current: false } : p));
  assert.deepEqual((await call({ action: "create", options: {} })).json, { error: "summary not ready" }, "a part still being written: not stale, not yet");
  pointsState = state([false, true]);
  assert.equal((await call({ action: "create", options: { parts: [1] } })).status, 200, "only part 1 chosen: current");
  pointsState = state([true, true]);
  pointsList = POINTS.filter((p) => p.part_idx === 1);
  const none = await call({ action: "create", options: { parts: [0] } });
  assert.deepEqual([none.status, none.json], [400, { error: "no points" }], "part 0 is current, and has no points");
  pointsList = POINTS;
  const forged = await call({ action: "create", options: { style: { description: "מקרה", example: "שאלה?", sig: "0".repeat(64) } } });
  assert.deepEqual([forged.status, forged.json], [400, { error: "bad style" }]);
  const sig = await signStyle(KEY, LECTURE, "מקרה קצר", "שאלה?");
  const signed = await call({ action: "create", options: { style: { description: "מקרה קצר", example: "שאלה?", sig } } });
  assert.equal(signed.status, 200);
  const last = args(rpcs("study_request_create").at(-1)!);
  assert.deepEqual([last.p_request.style_note, last.p_request.style_example], ["מקרה קצר", "שאלה?"]);
});

// ═══ create in a round over several lectures (sources.md B6.7) ═══

const PLAN = "88888888-0000-4000-8000-000000000001";
const OTHER = (k: number) => `99999999-0000-4000-8000-${String(k).padStart(12, "0")}`;

test("create in a round: without section S, 503 schema and no request; a planId that is not an id, 400", async () => {
  // First, before a passing check of the same needs is remembered.
  const r = await call({ action: "create", options: { level: "deep" }, planId: PLAN });
  assert.deepEqual([r.status, r.json], [503, { error: "schema" }]);
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 2, S: 1 };
  const bad = await call({ action: "create", options: { level: "deep" }, planId: "round-1" });
  assert.deepEqual([bad.status, bad.json], [400, { error: "bad plan" }]);
  assert.equal(rpcs("study_request_create").length, 0);
  // Without a planId nothing of S is needed: the lecture's own request, as before.
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 2 };
  const own = await call({ action: "create", options: { level: "deep" } });
  assert.equal(own.status, 200);
  assert.equal(own.json.round, undefined);
  assert.equal(rpcs("study_request_plan").length, 0);
});

test("create in a round: the request is made as before and put in the round in one call (study_request_create_in_plan, with the key); caps unchanged", async () => {
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 2, S: 1 };
  planRows = [{ lecture_id: OTHER(1) }, { lecture_id: OTHER(1) }];
  const alone = await call({ action: "create", options: { level: "deep", styles: ["case", "blank_table"], difficulty: "hard" } });
  const [own] = rpcs("study_request_create").map(args);
  log = [];
  const r = await call({ action: "create", options: { level: "deep", styles: ["case", "blank_table"], difficulty: "hard" }, planId: PLAN });
  assert.equal(r.status, 200);
  // The request and its batches are exactly a lecture's own: the same plan, the same caps.
  const [c] = rpcs("study_request_create_in_plan").map(args);
  assert.deepEqual([c.p_request, c.p_batches, c.p_plan, c.p_key, c.p_lecture], [own.p_request, own.p_batches, PLAN, KEY, own.p_lecture]);
  assert.deepEqual({ ...r.json, round: undefined }, { ...alone.json, round: undefined });
  assert.deepEqual(r.json.round, { planId: PLAN, lectures: 2 });
  // One call: no request made apart from its link, nothing to undo when the link is refused.
  assert.equal(rpcs("study_request_create").length, 0);
  assert.equal(rpcs("study_request_plan").length, 0);
  assert.equal(models().length, 0, "no model");
});

test("create in a round: a sixth lecture, or fewer than 4 questions, is refused before any request; the RPC's refusals are their statuses", async () => {
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 2, S: 1 };
  planRows = [1, 2, 3, 4, 5].map((k) => ({ lecture_id: OTHER(k) }));
  const sixth = await call({ action: "create", options: { level: "deep" }, planId: PLAN });
  assert.deepEqual([sixth.status, sixth.json], [409, { error: "round full" }]);
  // This lecture already in the round counts once.
  planRows = [1, 2, 3, 4].map((k) => ({ lecture_id: OTHER(k) })).concat([{ lecture_id: LECTURE }]);
  assert.equal((await call({ action: "create", options: { level: "deep" }, planId: PLAN })).status, 200);
  planRows = [];
  log = [];
  const few = await call({ action: "create", options: { level: "custom", count: 3 }, planId: PLAN });
  assert.deepEqual([few.status, few.json], [400, { error: "too few questions" }]);
  assert.equal(rpcs("study_request_create").length, 0, "nothing made");
  for (const [code, status] of [
    ["round full", 409],
    ["bad plan", 400],
    ["request not found", 404],
  ] as const) {
    planLink = code;
    const res = await call({ action: "create", options: { level: "deep" }, planId: PLAN });
    assert.deepEqual([res.status, res.json], [status, { error: code }], code);
  }
});

test("the router logs a 500 and a refused session (op, action, status, code), never the token or the body; a 400 or 409 is not logged", async () => {
  const logged: unknown[][] = [];
  const real = console.error;
  console.error = (...a: unknown[]) => void logged.push(a);
  try {
    createRefusal = "enough questions";
    assert.equal((await call({ action: "create", options: { focus: "מה בודקים" } })).status, 409);
    createRefusal = null;
    assert.equal((await call({ action: "plan", options: { level: "everything" } })).status, 400);
    assert.deepEqual(logged, [], "a refusal the member can act on is not logged");
    createRows = () => [];
    assert.equal((await call({ action: "create", options: { focus: "מה בודקים" } })).status, 500);
    const late = `${b64({ alg: "HS256" })}.${b64({ sub: USER, exp: Math.floor(Date.now() / 1000) + 120 })}.sig`;
    const res = await ai.fetch(
      new Request("http://localhost/api/study/ai", {
        method: "POST",
        headers: { authorization: `Bearer ${late}`, "content-type": "application/json" },
        body: JSON.stringify({ op: "questions", action: "points", lectureId: LECTURE }),
      }),
    );
    assert.equal(res.status, 401);
  } finally {
    console.error = real;
  }
  assert.deepEqual(logged, [
    ["ai", "questions", "create", 500, "no request"],
    ["ai", "questions", "points", 401, "session expiring"],
  ]);
  const text = JSON.stringify(logged);
  for (const secret of [TOKEN, LECTURE, "מה בודקים", USER]) assert.ok(!text.includes(secret), "no token, id or input in the log");
});

test("POLICY: practice 2.0's kinds, the writer and the solver: one budget, each open to the month's cap (no 80% line, no member's share, no count a day)", () => {
  // aheadShare: the points read ahead go on to the cap (decision 4, bank.ts); since 8 Dec 2026 a member's read does too.
  assert.deepEqual(POLICY.points, { share: 1, memberShare: null, daily: null, dailyRef: "read", aheadShare: 1 });
  assert.deepEqual(POLICY.style, { share: 1, memberShare: null, daily: null });
  assert.deepEqual(POLICY.reword, { share: 1, memberShare: null, daily: null });
  assert.deepEqual(POLICY.practice, { share: 1, memberShare: null, daily: null });
  assert.deepEqual(POLICY.solver, { share: 1, memberShare: null, daily: null });
});

test("create: the database's refusals keep their codes; an empty answer is no request", async () => {
  for (const [code, status] of [
    ["enough questions", 409],
    ["bad parts", 400],
    ["bad request", 400],
  ] as const) {
    createRefusal = code;
    const r = await call({ action: "create", options: {} });
    assert.deepEqual([r.status, r.json], [status, { error: code }], code);
  }
  createRefusal = null;
  createRows = () => [];
  const r = await call({ action: "create", options: {} });
  assert.deepEqual([r.status, r.json], [500, { error: "no request" }]);
});

// ═══ style ═══

test("style: a pasted example read back as the style, reserved as kind style, signed so create takes it back unchanged", async () => {
  styleReplies = [{ styles: [{ description: "מקרה של 2-3 שורות עם גיל, מין ונסיעה, חמש אפשרויות.", example: "אישה בת 28 עם חום.\nמה הצעד הבא?\nא. לבדוק FXR", options: 5, case: true, readable: true }] }];
  const r = await call({ action: "style", text: "אישה בת 28 עם חום. מה הצעד הבא? א. לבדוק FXR" });
  assert.equal(r.status, 200);
  assert.equal(r.json.description, "מקרה של 2-3 שורות עם גיל, מין ונסיעה, חמש אפשרויות.");
  assert.equal(r.json.example, "אישה בת 28 עם חום.\nמה הצעד הבא?\nא. לבדוק FXR", "the example keeps its lines");
  assert.deepEqual([r.json.optionCount, r.json.case], [5, true]);
  assert.ok(await verifyStyle(KEY, LECTURE, r.json));
  assert.ok(!(await verifyStyle(KEY, LECTURE, { ...r.json, description: "אחר" })), "another description is not this signature");
  const [reserve] = rpcs("study_reserve").map(args);
  assert.deepEqual([reserve.p_kind, reserve.p_key], ["style", KEY]);
  assert.equal(rpcs("study_settle").length, 1);
  assert.ok(userText(models(STYLE_READ_SYSTEM)[0]).includes('"אישה בת 28 עם חום. מה הצעד הבא? א. לבדוק FXR"'), "the pasted text, as a JSON string");
});

test("style: a photo goes as an image block; bad input is 400 bad example; nothing readable is 422 no example", async () => {
  styleReplies = [{ styles: [{ description: "שאלה ישירה קצרה, ארבע אפשרויות.", example: "מה המנגנון?\nא. x", options: 4, case: false, readable: true }] }];
  const r = await call({ action: "style", image: { mediaType: "image/jpeg", data: Buffer.from("not really a jpeg").toString("base64") } });
  assert.equal(r.status, 200);
  const sent = JSON.parse(models(STYLE_READ_SYSTEM)[0].body) as { messages: Array<{ content: Array<{ type: string }> }> };
  assert.deepEqual(
    sent.messages[0].content.map((c) => c.type),
    ["image", "text"],
  );
  for (const body of [{}, { text: "א".repeat(3001) }, { image: { mediaType: "image/tiff", data: "AAAA" } }, { image: { mediaType: "image/png", data: "not base64!" } }, { text: 5 }]) {
    const bad = await call({ action: "style", ...body });
    assert.deepEqual([bad.status, bad.json], [400, { error: "bad example" }], JSON.stringify(body).slice(0, 60));
  }
  styleReplies = [{ styles: [{ description: "", example: "", options: 0, case: false, readable: false }] }];
  const none = await call({ action: "style", text: "סתם טקסט בלי שאלה" });
  assert.deepEqual([none.status, none.json], [422, { error: "no example" }]);
});

// ═══ a request's batch: drafts, the solver, the automatic rewrite ═══

const write = () => call({ batchId: B_REQ });

test("drafts: each question saved as a draft at once with its points' ids and style, then the solver's verdict; nothing enters the bank", async () => {
  genReplies = [{ items: [Q_CASE, Q_MECH] }];
  const r = await write();
  assert.equal(r.error, null);
  assert.deepEqual(
    r.lines.map((l) => l.t),
    ["start", "draft", "draft", "check", "check", "done"],
  );
  const d = r.lines.filter((l) => l.t === "draft").map((l) => l.d);
  assert.deepEqual(
    d.map((x) => [x.style, x.points, x.check_state, x.request_id, x.batch_id]),
    [
      ["case", [pid(5)], "checking", REQ, B_REQ],
      ["mechanism", [pid(6)], "checking", REQ, B_REQ],
    ],
  );
  for (const l of r.lines.filter((x) => x.t === "draft")) assert.ok(!/"answer"|"explanations"|"takeaway"|"why"|"whens?"|"correct"/.test(JSON.stringify(l)), "no key in a draft line");
  assert.deepEqual(
    r.lines.filter((l) => l.t === "check").map((l) => l.state),
    ["ok", "ok"],
  );
  assert.equal(rpcs("study_save_question").length, 0, "a request's batch never writes the bank");
  const saves = rpcs("study_draft_save").map(args);
  assert.deepEqual(
    saves.map((s) => [s.p_batch, s.p_key, s.p_q.style, s.p_q.points]),
    [
      [B_REQ, KEY, "case", [pid(5)]],
      [B_REQ, KEY, "mechanism", [pid(6)]],
    ],
  );
  assert.equal(saves[0].p_q.whens.length, 5, "מתי כן per option, saved with the key");
  assert.equal(saves[0].p_q.anchor, undefined);
  assert.equal(saves[0].p_q.para, 1, "the paragraph that answers it");
  // The request: the batch's styles, the level, the points to know, the focus, the group's style example.
  const text = userText(models(QUESTIONS_SYSTEM)[0]);
  assert.ok(text.startsWith("The group gave an example of the style they want, for style only"));
  assert.ok(text.includes("Write the questions in these styles: 1 case, 1 mechanism."));
  assert.ok(text.includes("Level: hard."));
  assert.ok(text.includes("1. [mechanism · Testoquine] Testoquine מצטברת בוואקואולה. (¶1)"));
  assert.ok(text.includes("2. [contra · Fictemisinins · red flag] Fictemisinins לעולם לא ניתנות לבד. (¶2)"));
  assert.ok(text.includes("«רק מה שבודקים לפני טיפול»"));
  assert.ok(text.includes("¶1 Testoquine מצטברת בוואקואולה של הטפיל. [ש' 15]"), "the part, paragraph by paragraph");
  assert.equal((JSON.parse(models(QUESTIONS_SYSTEM)[0].body) as { output_config: { effort: string } }).output_config.effort, "high", "קשה");
  assert.deepEqual(
    rpcs("study_reserve").map((l) => args(l).p_kind),
    ["practice", "solver"],
  );
  const [finish] = rpcs("study_question_finish").map(args);
  assert.deepEqual([finish.p_status, finish.p_solver_rejected], ["ready", 0]);
  assert.deepEqual([r.lines.at(-1)!.made, r.lines.at(-1)!.solverRejected], [2, 0]);
});

test("drafts: one the solver gets wrong is written again once and solved again; the new version replaces it", async () => {
  genReplies = [{ items: [Q_CASE, Q_MECH] }, { items: [Q_CASE2] }];
  solverReplies = [{ wrong: [1] }];
  const r = await write();
  assert.equal(r.error, null);
  assert.deepEqual(
    r.lines.map((l) => (l.t === "check" ? `check:${l.state}` : l.t)),
    ["start", "draft", "draft", "check:failed", "check:ok", "draft", "check:ok", "done"],
  );
  const rewrite = r.lines.filter((l) => l.t === "draft")[2];
  const first = r.lines.filter((l) => l.t === "draft")[0].d.id;
  assert.equal(rewrite.replaces, first);
  assert.equal(rewrite.d.rewrites, 1);
  const [rep] = rpcs("study_draft_replace").map(args);
  assert.deepEqual([rep.p_draft, rep.p_auto, rep.p_key], [first, true, KEY]);
  // The rewrite's request: the question with its key, what the solver chose.
  const again = userText(models(QUESTIONS_SYSTEM)[1]);
  assert.ok(again.includes("Write again 1 question about slides 13-24"));
  assert.ok(again.includes("(the key)") && /The student chose [א-ה]\./.test(again));
  assert.deepEqual(
    rpcs("study_reserve").map((l) => args(l).p_kind),
    ["practice", "solver", "practice", "solver"],
  );
  assert.equal(rpcs("study_draft_reject").length, 0);
  assert.deepEqual(r.lines.at(-1)!.made, 2);
});

test("drafts: still wrong after the rewrite: rejected (a drop line); the batch counts it as the solver's", async () => {
  genReplies = [{ items: [Q_CASE, Q_MECH] }, { items: [Q_CASE2] }];
  solverReplies = [{ wrong: [1] }, { wrong: [1] }];
  const r = await write();
  const drop = r.lines.find((l) => l.t === "drop")!;
  const rewrite = r.lines.filter((l) => l.t === "draft")[2];
  assert.equal(drop.id, rewrite.d.id);
  assert.deepEqual(
    rpcs("study_draft_reject").map((l) => args(l).p_draft),
    [rewrite.d.id],
  );
  assert.deepEqual([r.lines.at(-1)!.made, r.lines.at(-1)!.solverRejected], [1, 1]);
  assert.equal(args(rpcs("study_question_finish")[0]).p_solver_rejected, 0, "a draft's rejection is counted by study_draft_reject itself");
});

test("drafts: the solver could not run (its reservation refused): unchecked, keepable, and no rewrite", async () => {
  genReplies = [{ items: [Q_CASE] }];
  reserveRefusal = "reserve";
  reservesGranted = 1; // the writer's, made by the op before the stream
  const r = await write();
  assert.deepEqual(
    r.lines.filter((l) => l.t === "check").map((l) => l.state),
    ["unchecked"],
  );
  assert.equal(models(SOLVER_SYSTEM).length, 0);
  assert.deepEqual([args(rpcs("study_draft_check")[0]).p_choice, args(rpcs("study_draft_check")[0]).p_ambiguous], [null, null]);
  assert.equal(models(QUESTIONS_SYSTEM).length, 1, "and no second call: its reservation is refused too");
  assert.deepEqual([r.lines.at(-1)!.made, args(rpcs("study_question_finish")[0]).p_status], [1, "ready"]);
});

test("drafts: a draft a member removes while the solver reads it gets no check line and no paid rewrite", async () => {
  genReplies = [{ items: [Q_CASE, Q_MECH] }, { items: [Q_CASE2] }];
  solverReplies = [{ wrong: [1] }];
  goneDrafts = new Set(["77777777-0000-4000-8000-000000000101"]); // the first draft saved
  const r = await write();
  assert.equal(r.error, null);
  assert.deepEqual(
    r.lines.map((l) => (l.t === "check" ? `check:${l.state}` : l.t)),
    ["start", "draft", "draft", "check:ok", "done"],
  );
  assert.equal(models(QUESTIONS_SYSTEM).length, 1, "no rewrite call for a removed draft");
  assert.deepEqual(
    rpcs("study_reserve").map((l) => args(l).p_kind),
    ["practice", "solver"],
  );
  assert.equal(rpcs("study_draft_replace").length + rpcs("study_draft_reject").length, 0);
});

test("drafts: the batch's one rewrite used by the first call: the second call's failures are left for a member, not rejected", async () => {
  // wanted 2: the first call writes one (wrong, rewritten, then right); the second writes the other, which the solver gets wrong.
  genReplies = [{ items: [Q_CASE] }, { items: [Q_CASE2] }, { items: [Q_MECH] }];
  solverReplies = [{ wrong: [1] }, {}, { wrong: [1] }];
  const r = await write();
  assert.equal(r.error, null);
  assert.deepEqual(
    r.lines.map((l) => (l.t === "check" ? `check:${l.state}` : l.t)),
    ["start", "draft", "check:failed", "draft", "check:ok", "start", "draft", "check:failed", "done"],
  );
  assert.equal(models(QUESTIONS_SYSTEM).length, 3, "one rewrite call a batch");
  assert.equal(rpcs("study_draft_reject").length, 0, "no rewrite was tried for the second call's draft");
  assert.deepEqual([r.lines.at(-1)!.made, r.lines.at(-1)!.solverRejected], [2, 0]);
});

// ═══ reword ═══

test("reword: claims the draft, writes it again with its key and the member's note, replaces it, has the solver check it", async () => {
  genReplies = [{ items: [Q_CASE2] }];
  const r = await call({ action: "reword", draftId: DRAFT, note: "פחות ארוך" });
  assert.equal(r.error, null);
  assert.deepEqual(
    r.lines.map((l) => (l.t === "check" ? `check:${l.state}` : l.t)),
    ["start", "draft", "check:ok", "done"],
  );
  assert.deepEqual(args(rpcs("study_draft_reword")[0]), { p_draft: DRAFT, p_key: KEY });
  const [rep] = rpcs("study_draft_replace").map(args);
  assert.deepEqual([rep.p_draft, rep.p_auto], [DRAFT, false]);
  assert.equal(r.lines[1].replaces, DRAFT);
  const reserves = rpcs("study_reserve").map(args);
  assert.deepEqual(
    reserves.map((x) => [x.p_kind, x.p_ref]),
    [
      ["reword", DRAFT],
      ["solver", r.lines[1].d.id],
    ],
  );
  const text = userText(models(QUESTIONS_SYSTEM)[0]);
  assert.ok(text.includes("The group asked for another wording"));
  assert.ok(text.includes("«פחות ארוך»"));
  assert.ok(text.includes("Testoquine (the key)"));
  assert.equal(rpcs("study_draft_release").length, 0);
  assert.deepEqual(r.lines.at(-1)!.made, 1);
});

test("reword: busy, the limit and a draft no longer waiting answer 409; a rewrite that fails its checks frees the draft", async () => {
  for (const code of ["busy", "reword limit", "not pending"]) {
    rewordRefusal = code;
    const r = await call({ action: "reword", draftId: DRAFT });
    assert.deepEqual([r.status, r.json], [409, { error: code }]);
  }
  rewordRefusal = null;
  assert.deepEqual((await call({ action: "reword", draftId: "x" })).json, { error: "lectureId and draftId required" });
  assert.deepEqual((await call({ action: "reword", draftId: DRAFT, note: "א".repeat(201) })).json, { error: "note too long" });
  log = [];
  const bad = structuredClone(Q_CASE2);
  bad.options[1].correct = true;
  genReplies = [{ items: [bad] }];
  const r = await call({ action: "reword", draftId: DRAFT });
  assert.deepEqual(
    r.lines.map((l) => l.t),
    ["start", "skip", "done"],
  );
  assert.deepEqual(r.lines.at(-1)!.made, 0);
  assert.deepEqual(
    rpcs("study_draft_release").map((l) => args(l).p_draft),
    [DRAFT],
  );
  assert.equal(rpcs("study_draft_replace").length, 0);
});

test("reword: a version the solver gets wrong is written again once only while the draft's history allows an automatic rewrite", async () => {
  const Q_CASE3 = { ...Q_CASE, vignette: "נער בן 16 חוזר מאי דמיוני עם צמרמורות, ובמשטח נמצא Exemplaria. נדרשת תרופה שנאגרת בתוך הוואקואולה.", question: "איזו תרופה נאגרת בוואקואולה של Exemplaria?" };
  // A draft with no rewrites yet: its reworded version may still be rewritten automatically.
  genReplies = [{ items: [Q_CASE2] }, { items: [Q_CASE3] }];
  solverReplies = [{ wrong: [1] }, {}];
  const fresh = await call({ action: "reword", draftId: DRAFT });
  assert.equal(fresh.error, null);
  assert.equal(models(QUESTIONS_SYSTEM).length, 2);
  assert.deepEqual(
    rpcs("study_draft_replace").map((l) => args(l).p_auto),
    [false, true],
  );
  // A draft the batch already rewrote once (rewrites 1): the new version has 2, which the database would refuse to rewrite automatically.
  log = [];
  served = [];
  rewordRewrites = 1;
  genReplies = [{ items: [Q_CASE2] }, { items: [Q_CASE3] }];
  solverReplies = [{ wrong: [1] }];
  const r = await call({ action: "reword", draftId: DRAFT });
  assert.equal(r.error, null);
  assert.deepEqual(
    r.lines.map((l) => (l.t === "check" ? `check:${l.state}` : l.t)),
    ["start", "draft", "check:failed", "done"],
  );
  assert.equal(r.lines[1].d.rewrites, 2);
  assert.equal(models(QUESTIONS_SYSTEM).length, 1, "no second, paid call the database would throw away");
  assert.deepEqual(
    rpcs("study_reserve").map((l) => args(l).p_kind),
    ["reword", "solver"],
  );
  assert.deepEqual(
    rpcs("study_draft_replace").map((l) => args(l).p_auto),
    [false],
  );
  assert.equal(rpcs("study_draft_reject").length, 0, "left failed, for a member to reword or remove");
  assert.deepEqual(r.lines.at(-1)!.made, 1);
});

test("reword: a version a member removes while the solver reads it is not rewritten", async () => {
  genReplies = [{ items: [Q_CASE2] }, { items: [Q_CASE] }];
  solverReplies = [{ wrong: [1] }];
  goneDrafts = new Set(["77777777-0000-4000-8000-000000000101"]); // the reworded version
  const r = await call({ action: "reword", draftId: DRAFT });
  assert.equal(r.error, null);
  assert.deepEqual(
    r.lines.map((l) => l.t),
    ["start", "draft", "done"],
  );
  assert.equal(models(QUESTIONS_SYSTEM).length, 1);
  assert.equal(rpcs("study_draft_replace").length, 1);
});

// ═══ Question types (docs/study/question-types.md) ═══

test("question types: plan answers each part's facts and the defaults, and weighs the estimate by the planned types", async () => {
  const r = await call({ action: "plan" });
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.json.facts).sort(), ["0", "1"]);
  assert.equal(r.json.facts["1"].tables, true, "part 1's slide 20 has a table");
  assert.ok(Array.isArray(r.json.defaults) && r.json.defaults[0] === "case" && r.json.defaults.includes("tf"));
  const plain = r.json.estimate.questionsUsd;
  const steps = await call({ action: "plan", options: { level: "full", styles: ["steps"] } });
  assert.ok(steps.json.estimate.questionsUsd > plain, "a staged case weighs 2.5 questions");
});

test("question types: create with a new type answers 409 schema until the database has section X; then it plans them", async () => {
  const no = await call({ action: "create", options: { styles: ["case", "tf"] } });
  assert.deepEqual([no.status, no.json], [409, { error: "schema" }]);
  assert.equal(rpcs("study_request_create").length, 0);
  assert.equal((await call({ action: "create", options: { styles: ["case"] } })).status, 200, "plain types on an older database still work");
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 3, X: 1 };
  const ok = await call({ action: "create", options: { styles: ["case", "tf"] } });
  assert.equal(ok.status, 200);
  const last = args(rpcs("study_request_create").at(-1)!);
  assert.deepEqual(last.p_request.styles, ["case", "tf"]);
  assert.ok(last.p_batches.flatMap((b: { styles: string[] }) => b.styles).includes("tf"));
});

test("question types: a staged case is never reworded (409 not for steps), before anything is claimed or spent", async () => {
  schemaAnswer = { ...REQUIRED_SCHEMA, Q: 3, X: 1 };
  const r = await call({ action: "reword", draftId: DRAFT_STEP });
  assert.deepEqual([r.status, r.json], [409, { error: "not for steps" }]);
  assert.equal(rpcs("study_draft_reword").length + rpcs("study_reserve").length + models().length, 0);
});

const STAGED: Question = {
  ...({} as Question),
  topic: "Testoquine",
  aspect: "treatment",
  style: "steps",
  points: [1],
  takeaway: "Testoquine מצטברת בוואקואולה של הטפיל. [ש' 15]",
  difficulty: 3,
  case: true,
  vignette: "גבר בן 40 חוזר מאי דמיוני עם חום של שלושה ימים. במשטח הדם נמצאו טפילים בתוך תאי הדם האדומים.",
  question: "איזו תרופה מצטברת בוואקואולה של הטפיל?",
  options: [
    opt("Testoquine", "Testoquine מצטברת בוואקואולה של הטפיל. [ש' 15]", true),
    opt("Mockaquine", "Mockaquine פועלת על ה-dormozoite בכבד. [ש' 5]"),
    opt("Fictemisinins", "Fictemisinins ניתנות בשילוב בלבד. [ש' 20]"),
    opt("Placebrin", "Placebrin לא נזכרת בהקשר הזה בשקפים. [ש' 16]"),
    opt("Stubamide", "Stubamide לא נזכרת בהקשר הזה בשקפים. [ש' 17]"),
  ],
  para: 1,
  teaser: "",
  figure: "",
  slides: [15, 16, 17, 20],
  resolved: "הוחלט לתת Testoquine.",
  stages: [
    {
      update: "אחרי יומיים החום חוזר.",
      question: "מה ניתן בשילוב לפי השקפים?",
      options: [
        opt("Fictemisinins", "Fictemisinins ניתנות בשילוב בלבד. [ש' 20]", true),
        opt("Mockaquine", "Mockaquine פועלת בכבד. [ש' 5]"),
        opt("Placebrin", "לא נזכרת. [ש' 16]"),
        opt("Stubamide", "לא נזכרת. [ש' 17]"),
        opt("Examplomycin", "לא בהקשר הזה. [ש' 18]"),
      ],
      resolved: "ניתנו Fictemisinins בשילוב.",
    },
  ],
};

test("question types: a staged case is saved step by step in one series and counted once; a failed step rejects it whole, never rewritten", async () => {
  batchStyles = ["steps", "mechanism"];
  genReplies = [{ items: [STAGED, Q_MECH] }];
  solverReplies = [{ ambiguous: [3] }];
  const r = await write();
  assert.equal(r.error, null);
  const saves = rpcs("study_draft_save").map(args);
  assert.deepEqual(
    saves.map((s) => [s.p_q.style, s.p_q.step ?? null]),
    [
      ["steps", 1],
      ["steps", 2],
      ["mechanism", null],
    ],
  );
  assert.equal(saves[0].p_q.series, saves[1].p_q.series);
  assert.match(saves[1].p_q.vignette, /הוחלט לתת Testoquine\. אחרי יומיים החום חוזר\.$/);
  // The solver read all three; step 2 was ambiguous: the case is rejected through that step, the plain question kept.
  assert.equal(rpcs("study_draft_reject").length, 1);
  assert.equal(args(rpcs("study_draft_reject")[0]).p_draft, r.lines.filter((l) => l.t === "draft")[1].d.id);
  assert.ok(!models(QUESTIONS_SYSTEM).some((m) => userText(m).startsWith("Write again")), "no rewrite call for a staged case (a second call asks for the rest)");
  assert.deepEqual([r.lines.at(-1)!.made, r.lines.at(-1)!.solverRejected], [1, 1], "the case counted once, then dropped");
  // The writer's reservation scales with the case (2.5 questions): max_tokens of the call.
  assert.equal((JSON.parse(models(QUESTIONS_SYSTEM)[0].body) as { max_tokens: number }).max_tokens, 4_000 + Math.ceil(2_500 * 3.5));
});

// ═══ Section L's auto-keep (WP16; the switch qsets_auto_keep, off until Yoad turns it on) ═══

const lineTags = (r: { lines: Line[] }) => r.lines.map((l) => (l.t === "check" ? `check:${l.state}` : l.t));

test("auto-keep: each draft the database judged ok is offered at once with the server key; a kept line follows its check; a failed one never", async () => {
  autoKeepOn = true;
  genReplies = [{ items: [Q_CASE, Q_MECH] }, { items: [Q_CASE2] }];
  solverReplies = [{ wrong: [1] }];
  const r = await write();
  assert.equal(r.error, null);
  assert.deepEqual(lineTags(r), ["start", "draft", "draft", "check:failed", "check:ok", "kept", "draft", "check:ok", "kept", "done"]);
  const [first, second, rewrite] = r.lines.filter((l) => l.t === "draft").map((l) => l.d.id as string);
  assert.deepEqual(
    rpcs("study_qset_autokeep").map(args),
    [
      { p_drafts: [second], p_key: KEY },
      { p_drafts: [rewrite], p_key: KEY },
    ],
    "the solver's failure is never offered; its rewrite is, once it passes",
  );
  assert.ok(!rpcs("study_qset_autokeep").some((l) => args(l).p_drafts.includes(first)));
  assert.deepEqual(
    r.lines.filter((l) => l.t === "kept").map((l) => [l.id, l.question_id]),
    [
      [second, "99999999-0000-4000-8000-000000000001"],
      [rewrite, "99999999-0000-4000-8000-000000000002"],
    ],
  );
  // Kept or not, the batch counts what it made; nothing is written to the bank by the op itself.
  assert.deepEqual([r.lines.at(-1)!.made, args(rpcs("study_question_finish")[0]).p_status], [2, "ready"]);
  assert.equal(rpcs("study_save_question").length + rpcs("study_draft_keep_all").length, 0);
});

test("auto-keep: the switch off (no rows) changes nothing; unchecked drafts are never offered", async () => {
  genReplies = [{ items: [Q_CASE, Q_MECH] }];
  const r = await write();
  assert.deepEqual(lineTags(r), ["start", "draft", "draft", "check:ok", "check:ok", "done"]);
  assert.equal(rpcs("study_qset_autokeep").length, 2, "asked, and the database said nothing");
  // The solver could not run: unchecked, which only a member keeps.
  log = [];
  served = [];
  autoKeepOn = true;
  genReplies = [{ items: [Q_CASE] }];
  reserveRefusal = "reserve";
  reservesGranted = 1; // the writer's, made by the op before the stream
  nextReservation = 100;
  const u = await write();
  assert.deepEqual(lineTags(u), ["start", "draft", "check:unchecked", "done"]);
  assert.equal(rpcs("study_qset_autokeep").length, 0);
});

test("auto-keep: a refusal or an error is logged and the batch goes on as with the switch off", async () => {
  for (const refusal of ["forbidden", "deadlock detected"]) {
    log = [];
    served = [];
    draftSeq = 0;
    autoKeepOn = refusal;
    genReplies = [{ items: [Q_CASE, Q_MECH] }, { items: [Q_CASE2] }];
    solverReplies = [{ wrong: [1] }];
    const r = await write();
    assert.equal(r.error, null, refusal);
    assert.deepEqual(lineTags(r), ["start", "draft", "draft", "check:failed", "check:ok", "draft", "check:ok", "done"], refusal);
    assert.equal(rpcs("study_qset_autokeep").length, 2, `${refusal}: asked again for the next draft (only a missing function waits)`);
    assert.deepEqual([r.lines.at(-1)!.made, args(rpcs("study_question_finish")[0]).p_status], [2, "ready"]);
  }
});

test("auto-keep: a staged case is kept whole once its last step passed, a line for each step", async () => {
  autoKeepOn = true;
  batchStyles = ["steps", "mechanism"];
  genReplies = [{ items: [STAGED, Q_MECH] }];
  solverReplies = [{}];
  const r = await write();
  assert.equal(r.error, null);
  const [step1, step2, mech] = r.lines.filter((l) => l.t === "draft").map((l) => l.d.id as string);
  assert.deepEqual(lineTags(r), ["start", "draft", "draft", "draft", "check:ok", "check:ok", "kept", "kept", "check:ok", "kept", "done"]);
  assert.deepEqual(
    rpcs("study_qset_autokeep").map((l) => args(l).p_drafts),
    [[step1], [step2], [mech]],
    "step 1 alone waits for step 2; step 2's ok keeps the case",
  );
  assert.deepEqual(
    r.lines.filter((l) => l.t === "kept").map((l) => l.id),
    [step1, step2, mech],
  );
  // A failed step: the case is rejected, never kept.
  log = [];
  served = [];
  genReplies = [{ items: [STAGED, Q_MECH] }];
  solverReplies = [{ ambiguous: [3] }];
  const f = await write();
  const ids = f.lines.filter((l) => l.t === "draft").map((l) => l.d.id as string);
  assert.deepEqual(
    f.lines.filter((l) => l.t === "kept").map((l) => l.id),
    [ids[2]],
    "only the plain question",
  );
  assert.equal(rpcs("study_draft_reject").length, 1);
});

/** A labelled picture on slide 15 (part 1), five labels well apart (question types' "סימון על תמונה"). */
const LABEL_GEO = {
  v: 1 as const,
  src: "pptx" as const,
  stage: { w: 400, h: 300 },
  img: { x: 0.1, y: 0.1, w: 0.8, h: 0.8 },
  labels: [
    { t: "Vacuole", b: { x: 0.1, y: 0.1, w: 0.12, h: 0.05 } },
    { t: "Nucleus", b: { x: 0.6, y: 0.12, w: 0.12, h: 0.05 } },
    { t: "Membrane", b: { x: 0.45, y: 0.5, w: 0.15, h: 0.05 } },
    { t: "Cytoplasm", b: { x: 0.8, y: 0.75, w: 0.15, h: 0.05 } },
    { t: "Ribosome", b: { x: 0.05, y: 0.85, w: 0.15, h: 0.05 } },
  ],
  lines: [],
  baked: false,
};
const Q_LABEL: Question = {
  ...Q_MECH,
  style: "label",
  figure: "fig:15-1",
  question: "מה זה?",
  takeaway: "Testoquine מצטברת בוואקואולה של הטפיל. [ש' 15]",
  points: [1],
  slides: [15],
  options: [
    opt("Vacuole", "הוואקואולה של הטפיל. [ש' 15]", true),
    opt("Nucleus", "הגרעין. [ש' 15]"),
    opt("Membrane", "הממברנה. [ש' 15]"),
    opt("Cytoplasm", "הציטופלזמה. [ש' 15]"),
    opt("Ribosome", "הריבוזום. [ש' 15]"),
  ],
};

test("auto-keep: a label draft, saved ok with no solver, is offered as soon as it is saved", async () => {
  const slide = lecture.slides[14];
  const was = slide.figures;
  slide.figures = [{ k: 1, path: "g/15-1.png", w: 400, h: 300, geo: LABEL_GEO }];
  try {
    autoKeepOn = true;
    batchStyles = ["label", "mechanism"];
    genReplies = [{ items: [Q_LABEL, Q_MECH] }];
    const r = await write();
    assert.equal(r.error, null);
    const [label, mech] = r.lines.filter((l) => l.t === "draft").map((l) => l.d);
    assert.deepEqual([label.style, mech.style], ["label", "mechanism"]);
    assert.deepEqual(lineTags(r), ["start", "draft", "kept", "draft", "check:ok", "kept", "done"]);
    assert.deepEqual(
      rpcs("study_qset_autokeep").map((l) => args(l).p_drafts),
      [[label.id], [mech.id]],
    );
    assert.equal(models(SOLVER_SYSTEM).length, 1, "the solver reads the other question only");
  } finally {
    slide.figures = was;
  }
});

test("auto-keep: a member's reword that passes the check is offered too (the new version)", async () => {
  autoKeepOn = true;
  genReplies = [{ items: [Q_CASE2] }];
  const r = await call({ action: "reword", draftId: DRAFT, note: "פחות ארוך" });
  assert.equal(r.error, null);
  assert.deepEqual(lineTags(r), ["start", "draft", "check:ok", "kept", "done"]);
  const version = r.lines[1].d.id as string;
  assert.deepEqual(rpcs("study_qset_autokeep").map(args), [{ p_drafts: [version], p_key: KEY }]);
  assert.equal(r.lines[3].id, version);
  // A version the solver gets wrong, written again and still wrong: never offered.
  log = [];
  served = [];
  genReplies = [{ items: [Q_CASE2] }, { items: [Q_CASE] }];
  solverReplies = [{ wrong: [1] }, { wrong: [1] }];
  const w = await call({ action: "reword", draftId: DRAFT });
  assert.deepEqual(lineTags(w), ["start", "draft", "check:failed", "draft", "check:failed", "drop", "done"]);
  assert.equal(rpcs("study_qset_autokeep").length, 0);
});

test("autoKeep: a missing function waits 10 minutes; a refusal or a throw never escapes; rows become kept lines", async () => {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  let answer: () => Promise<{ data: unknown; error: { message: string; code?: string } | null }> = async () => ({ data: [], error: null });
  const sb = {
    rpc: (fn: string, a: Record<string, unknown>) => {
      calls.push({ fn, args: a });
      return answer();
    },
  } as unknown as Parameters<typeof autoKeep>[0];
  const key = (a: Record<string, unknown>) => ({ ...a, p_key: "K" });
  const out: string[] = [];
  const w = (s: string) => out.push(s);
  // A clock of its own, an hour after 1970: far from both the memo's start and the real clock the batches above use.
  const T = 60 * 60_000;
  // Nothing to offer: no call.
  assert.deepEqual(await autoKeep(sb, key, [], w, T), []);
  assert.equal(calls.length, 0);
  // Rows: a line each; a row that is not one is skipped.
  answer = async () => ({ data: [{ draft_id: "d1", question_id: "q1" }, { draft_id: 5 }, null, { draft_id: "d2", question_id: "q2" }], error: null });
  assert.deepEqual(await autoKeep(sb, key, ["d1", "d2"], w, T), ["d1", "d2"]);
  assert.deepEqual(calls.at(-1), { fn: "study_qset_autokeep", args: { p_drafts: ["d1", "d2"], p_key: "K" } });
  assert.deepEqual(
    out.map((l) => JSON.parse(l)),
    [
      { t: "kept", id: "d1", question_id: "q1" },
      { t: "kept", id: "d2", question_id: "q2" },
    ],
  );
  assert.ok(out.every((l) => l.endsWith("\n")));
  // A refusal: logged, nothing kept, asked again next time.
  answer = async () => ({ data: null, error: { message: "forbidden", code: "P0001" } });
  assert.deepEqual(await autoKeep(sb, key, ["d3"], w, T + 1_000), []);
  // A throw (the network): nothing kept, never thrown.
  answer = async () => {
    throw new Error("fetch failed");
  };
  assert.deepEqual(await autoKeep(sb, key, ["d3"], w, T + 2_000), []);
  assert.equal(calls.length, 3, "a refusal or a throw is asked again the next time");
  // Missing (part 10 not run): asked again only 10 minutes later.
  answer = async () => ({ data: null, error: { message: "Could not find the function public.study_qset_autokeep(p_drafts, p_key) in the schema cache", code: "PGRST202" } });
  const before = calls.length;
  assert.deepEqual(await autoKeep(sb, key, ["d4"], w, T + 10_000), []);
  assert.deepEqual(await autoKeep(sb, key, ["d4"], w, T + 10_000 + 9 * 60_000), []);
  assert.equal(calls.length, before + 1, "not asked again within 10 minutes");
  answer = async () => ({ data: [], error: null });
  assert.deepEqual(await autoKeep(sb, key, ["d4"], w, T + 10_000 + 10 * 60_000), []);
  assert.equal(calls.length, before + 2, "asked again after 10 minutes");
  assert.equal(out.length, 2, "no line for anything not kept");
});
