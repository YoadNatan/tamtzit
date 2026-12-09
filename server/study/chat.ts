import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";
import { blockSources } from "../../shared/study/edits.js";
import { TZ } from "../../shared/study/day.js";
import { answerContext, loadCourse, usesLeft } from "./ask.js";
import { chatMonthlyCap, reserve, settle } from "./budget.js";
import { cleanSchema, requestEstimate, run, settleFor, streamText } from "./claude.js";
import { selectContext, type CourseContext } from "./context.js";
import { ASK_LINE_MS, CHAT_EFFORT, CHAT_LIMITS, CHAT_MAX_TOKENS, COLLAB_TIME_LIMIT_MS, DAILY_CHATS } from "./limits.js";
import type { Op } from "./ops/types.js";
import { correctionsBlock } from "./prompts/collab.js";
import {
  CHAT_LENGTHS,
  CHAT_LEVELS,
  CHAT_MODES,
  CHAT_TERMS,
  CHAT_BASE,
  chatModeText,
  DEFAULT_STYLE,
  chatUserText,
  focusText,
  followUps,
  hintText,
  lecturesNote,
  memoryBlock,
  NO_MATERIAL,
  otherSummaryBlock,
  QUICK_TASK,
  questionBody,
  questionsBlock,
  talkText,
  topicBlock,
  WRONG_TASK,
  type ChatFocus,
  type ChatLength,
  type ChatLevel,
  type ChatMode,
  type ChatQuestion,
  type ChatStyle,
  type ChatTerms,
  type MemoryItem,
  type NumberedLecture,
} from "./prompts/doctor.js";
import { fallbackReserve, modelFor } from "./routes.js";
import { anthropic, HttpError, lectureBlock, loadLecture, memberClient, serverKey, slideText, textStream, tidyMarkdown, type Lecture } from "./study.js";

/* ── הדוקטור: op "chat" of /api/study/ai (docs/study/doctor.md) ──
 *
 * One personal chat with the study assistant. The phone sends ids only (the
 * context chips, the chat, the act); everything is read here with the
 * member's token (RLS: their group's, their own chats), and the chat's messages
 * are written by the server alone (study_doctor_add: their token and the
 * server key), so the history the model reads back is the server's own.
 *
 * Before anything is reserved or stored: 400 "bad input", 403 "off" (the
 * switch `doctor`), 402 "chat_line" (the group's chat spend this month has
 * reached STUDY_CHAT_MONTHLY_USD), 404 "not found", 409 "not answered" (talk
 * about a question they have not answered) or "no questions", and the
 * budget's own refusals (reserve: 402 budget/member_share, 429 daily_limit).
 * Then the chat is opened (or created) and their message stored, and the
 * answer streams as textStream()'s NDJSON:
 *   {"t":"chat","id","title"}
 *   {"t":"ctx","items":[{k,label,lecture?}],"lectures":[{n,id,title}]}
 *   {"t":"q","id","msg","stem","vignette","options","lecture","quick","mode"}   a practice question, never its key
 *   {"t":"a","d"}                                  at most every 80 ms; the follow-up line never
 *   {"t":"done","id","stop","follow","left"}       the doctor's message, stored
 * A refusal by the model is settled and stored as nothing ("ERROR refusal").
 *
 * The keys: a bank question offered in "תרגול" comes from
 * study_doctor_question (no key column); the questions of the context come
 * from study_doctor_questions, which leaves out every question a live quiz
 * holds and returns the key, the explanations and their choice only for those
 * they answered; a quick question's key goes to study_private through
 * study_doctor_quick_key and comes back only from study_doctor_quick_answer
 * after their answer is stored. So no key of a question they have not answered
 * reaches the model or the phone. */

// ── The request ──

export type Chip =
  | { k: "lecture"; id: string }
  | { k: "paragraph"; id: string; part: number; anchor: number }
  | { k: "slide"; id: string; n: number }
  | { k: "topic"; course: string; q: string }
  | { k: "question"; id: string }
  | { k: "questions"; ids: string[] }
  | { k: "set"; id: string }
  | { k: "exam"; id: string; no?: number }
  | { k: "mistakes" };
export type Act =
  | { k: "next" }
  | { k: "hint"; q: string; quick: boolean }
  | { k: "talk"; q: string; quick: boolean; choice: number | null }
  | { k: "wrong" };
export type ChatInput = { group: string; chat: string | null; mode: ChatMode; level: ChatLevel; style: ChatStyle; text: string; context: Chip[]; act: Act | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const chars = (s: string) => [...s].length;
const cutChars = (s: string, n: number) => (chars(s) > n ? [...s].slice(0, n - 1).join("") + "…" : s);
const bad = (): never => {
  throw new HttpError(400, "bad input");
};
const uuid = (v: unknown): string => (typeof v === "string" && UUID.test(v) ? v.toLowerCase() : bad());
const int = (v: unknown, min: number, max: number): number => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : bad());
const LECTURE_CHIPS = new Set(["lecture", "paragraph", "slide"]);

/** One context chip, ids only (anything else in it is dropped). */
export function readChip(v: unknown): Chip {
  if (!v || typeof v !== "object" || Array.isArray(v)) return bad();
  const o = v as Record<string, unknown>;
  switch (o.k) {
    case "lecture":
      return { k: "lecture", id: uuid(o.id) };
    case "paragraph":
      return { k: "paragraph", id: uuid(o.id), part: int(o.part, 0, 999), anchor: int(o.anchor, 0, 9999) };
    case "slide":
      return { k: "slide", id: uuid(o.id), n: int(o.n, 1, 9999) };
    case "topic": {
      const q = typeof o.q === "string" ? o.q.replace(/\s+/g, " ").trim() : "";
      if (!q || chars(q) > 120) return bad();
      return { k: "topic", course: uuid(o.course), q };
    }
    case "question":
      return { k: "question", id: uuid(o.id) };
    case "questions": {
      if (!Array.isArray(o.ids) || !o.ids.length || o.ids.length > CHAT_LIMITS.ids) return bad();
      return { k: "questions", ids: [...new Set((o.ids as unknown[]).map(uuid))] };
    }
    case "set":
      return { k: "set", id: uuid(o.id) };
    case "exam":
      return o.no === undefined || o.no === null ? { k: "exam", id: uuid(o.id) } : { k: "exam", id: uuid(o.id), no: int(o.no, 1, 500) };
    case "mistakes":
      return { k: "mistakes" };
    default:
      return bad();
  }
}

/** The act: "next" (a practice question; תרגול only), "hint", "talk"
 *  ("לדבר על זה") about a bank question or a quick one, "wrong" ("נראה לי
 *  שזה לא נכון": the last answer checked again). */
export function readAct(v: unknown, mode: ChatMode): Act | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== "object" || Array.isArray(v)) return bad();
  const o = v as Record<string, unknown>;
  const quick = o.quick === true;
  switch (o.k) {
    case "next":
      return mode === "practice" ? { k: "next" } : bad();
    case "hint":
      return { k: "hint", q: uuid(o.q), quick };
    case "talk":
      return { k: "talk", q: uuid(o.q), quick, choice: o.choice === undefined || o.choice === null ? null : int(o.choice, 0, 5) };
    case "wrong":
      return { k: "wrong" };
    default:
      return bad();
  }
}

/** The member's answer settings: absent means the defaults (the phone sends
 *  them only when one differs); a key it does not know, or a value off, is bad input. */
export function readStyle(v: unknown): ChatStyle {
  if (v === undefined || v === null) return DEFAULT_STYLE;
  if (typeof v !== "object" || Array.isArray(v)) bad();
  const o = v as Record<string, unknown>;
  if (Object.keys(o).some((k) => !["length", "terms", "exam", "check"].includes(k))) bad();
  const pick = <T>(x: unknown, all: readonly T[], d: T): T => (x === undefined ? d : all.includes(x as T) ? (x as T) : bad());
  const flag = (x: unknown, d: boolean): boolean => (x === undefined ? d : typeof x === "boolean" ? x : bad());
  return {
    length: pick<ChatLength>(o.length, CHAT_LENGTHS, DEFAULT_STYLE.length),
    terms: pick<ChatTerms>(o.terms, CHAT_TERMS, DEFAULT_STYLE.terms),
    exam: flag(o.exam, DEFAULT_STYLE.exam),
    check: flag(o.check, DEFAULT_STYLE.check),
  };
}

/** The body of op "chat", checked (400 "bad input" for anything off). */
export function readChatInput(body: Record<string, unknown>): ChatInput {
  const group = uuid(body.group);
  const chat = body.chat === undefined || body.chat === null ? null : uuid(body.chat);
  const mode = CHAT_MODES.includes(body.mode as ChatMode) ? (body.mode as ChatMode) : bad();
  const level = CHAT_LEVELS.includes(body.level as ChatLevel) ? (body.level as ChatLevel) : bad();
  const style = readStyle(body.style);
  const text = body.text === undefined || body.text === null ? "" : typeof body.text === "string" ? body.text.trim() : bad();
  if (chars(text) > CHAT_LIMITS.text) bad();
  const raw = body.context === undefined || body.context === null ? [] : Array.isArray(body.context) ? body.context : bad();
  if (raw.length > CHAT_LIMITS.chips) bad();
  const context = raw.map(readChip);
  const keys = context.map((c) => JSON.stringify(c));
  if (new Set(keys).size !== keys.length) bad();
  if (context.filter((c) => c.k === "topic").length > 1 || context.filter((c) => c.k === "mistakes").length > 1) bad();
  const ids = context.reduce((n, c) => n + (c.k === "questions" ? c.ids.length : c.k === "question" ? 1 : 0), 0);
  if (ids > CHAT_LIMITS.ids) bad();
  const act = readAct(body.act, mode);
  if (!act && !text) bad();
  // "wrong" checks the chat's last answer, and a quick question lives in a chat.
  if (!chat && (act?.k === "wrong" || ((act?.k === "hint" || act?.k === "talk") && act.quick))) bad();
  return { group, chat, mode, level, style, text, context, act };
}

/** What their message says in the chat when they only tapped (member-facing copy). */
export function actBody(act: Act | null, text: string, stem: string | null): string {
  if (text) return text;
  switch (act?.k) {
    case "next":
      return "שאלה הבאה";
    case "hint":
      return "רמז";
    case "talk":
      return stem ? cutChars(`לדבר על השאלה: ${stem.replace(/\s+/g, " ").trim()}`, 120) : "לדבר על השאלה";
    case "wrong":
      return "נראה לי שזה לא נכון";
    default:
      return "";
  }
}

// ── Errors of the SQL, as the op's codes ──

const NOT_FOUND = new Set(["chat not found", "group not found", "question not found", "message not found", "lecture not found", "course not found"]);
function rpcError(e: { message: string }): HttpError {
  if (NOT_FOUND.has(e.message)) return new HttpError(404, "not found");
  if (e.message === "bad input" || e.message === "bad choice") return new HttpError(400, "bad input");
  if (e.message === "forbidden") return new HttpError(403, "forbidden");
  if (e.message === "not signed in") return new HttpError(401, "not signed in");
  return new HttpError(500, e.message);
}
/** A read that 404s ("lecture not found", "course not found") as the op's "not found". */
async function found<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) throw new HttpError(404, "not found");
    throw e;
  }
}
const firstRow = <T>(data: unknown): T | null => ((Array.isArray(data) ? data[0] : data) ?? null) as T | null;

// ── The chat so far ──

export type MessageRow = { id: string; role: "member" | "doctor"; body: string; question_id: string | null; meta: Record<string, unknown> | null };
type ChatRow = { id: string; group_id: string; title: string };

/** Their chat (RLS: their own) and its last messages, oldest first. */
async function readChat(sb: SupabaseClient, group: string, id: string): Promise<{ chat: ChatRow; messages: MessageRow[] }> {
  const c = await sb.from("study_doctor_chats").select("id, group_id, title").eq("id", id).maybeSingle();
  if (c.error) throw new HttpError(500, c.error.message);
  const chat = c.data as ChatRow | null;
  if (!chat || chat.group_id !== group) throw new HttpError(404, "not found");
  const m = await sb
    .from("study_doctor_messages")
    .select("id, role, body, question_id, meta")
    .eq("chat_id", id)
    .order("created_at", { ascending: false })
    .limit(CHAT_LIMITS.scan);
  if (m.error) throw new HttpError(500, m.error.message);
  return { chat, messages: ((m.data ?? []) as MessageRow[]).reverse() };
}

/** The lectures an answer numbered (its meta), to read its tags back. */
export type Numbering = { list: Array<{ n: number; id: string }>; multi: boolean };
function numberingOf(meta: Record<string, unknown> | null): Numbering | null {
  const l = meta?.lectures;
  if (!Array.isArray(l)) return null;
  const list = l
    .filter((x): x is { n: number; id: string } => !!x && typeof x === "object" && Number.isInteger((x as { n?: unknown }).n) && typeof (x as { id?: unknown }).id === "string")
    .map((x) => ({ n: x.n, id: x.id }));
  return { list, multi: meta?.multi === true };
}

const MULTI_TAG = /\[הרצאה\s*(\d{1,3})\s*·\s*/g;
const PLAIN_TAG = /\[(?=ש['׳]\s?\d)/g;
/** An earlier answer's tags as this request numbers its lectures: a
 *  lecture's number then becomes its number now; a lecture no longer in the
 *  material loses its number (as ask's courseHistory); with one lecture
 *  then and several now, a plain [ש' n] gets that lecture's number. */
export function renumber(text: string, then: Numbering | null, now: Numbering): string {
  if (!then) return text;
  const nowN = new Map(now.list.map((l) => [l.id, l.n]));
  if (then.multi) {
    const thenId = new Map(then.list.map((l) => [l.n, l.id]));
    return text.replace(MULTI_TAG, (all, n: string) => {
      const id = thenId.get(Number(n));
      if (!id) return all;
      const m = nowN.get(id);
      return m !== undefined && now.multi ? `[הרצאה ${m} · ` : "[";
    });
  }
  const only = then.list[0];
  const m = only ? nowN.get(only.id) : undefined;
  return now.multi && m !== undefined ? text.replace(PLAIN_TAG, `[הרצאה ${m} · `) : text;
}

/** The chat's last messages as the model reads them: at most 8, each cut
 *  at 4,000 characters, the doctor's tags renumbered; two messages of the
 *  same side in a row (an answer that failed) joined; starting with theirs.
 *  `notes` adds a line to a message (their answer to a question it asked). */
export function chatHistory(rows: readonly MessageRow[], now: Numbering, notes: ReadonlyMap<string, string> = new Map()): Anthropic.Beta.BetaMessageParam[] {
  const out: Array<{ role: "user" | "assistant"; content: string }> = [];
  for (const r of rows.slice(-CHAT_LIMITS.history)) {
    const role = r.role === "member" ? "user" : "assistant";
    let text = cutChars(r.body ?? "", CHAT_LIMITS.historyChars);
    if (role === "assistant") text = renumber(text, numberingOf(r.meta), now);
    const note = notes.get(r.id);
    if (note) text = text ? `${text}\n\n${note}` : note;
    if (!text.trim()) continue;
    const prev = out[out.length - 1];
    if (prev && prev.role === role) prev.content += `\n\n${text}`;
    else out.push({ role, content: text });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

/** The history, then their new turn (joined to a last turn of theirs). */
export function chatMessages(history: Anthropic.Beta.BetaMessageParam[], userText: string): Anthropic.Beta.BetaMessageParam[] {
  const out = history.map((m) => ({ ...m }));
  const last = out[out.length - 1];
  if (last && last.role === "user" && typeof last.content === "string") last.content = `${last.content}\n\n${userText}`;
  else out.push({ role: "user", content: userText });
  return out;
}

// ── The context ──

/** One row of study_doctor_questions. */
export type QuestionRow = {
  id: string;
  lecture_id: string | null;
  exam_id: string | null;
  exam_no: number | null;
  vignette: string;
  question: string;
  options: string[];
  slides: number[];
  topic: string;
  practice: boolean;
  answered: boolean;
  choice: number | null;
  correct: boolean | null;
  answer: number | null;
  explanations: string[] | null;
  takeaway: string | null;
};

/** The questions, as study_doctor_questions gives them (never a held one;
 *  keys only where they answered), in the order asked, at most 30 a call. */
async function questionsOf(sb: SupabaseClient, group: string, ids: readonly string[]): Promise<QuestionRow[]> {
  if (!ids.length) return [];
  const { data, error } = await sb.rpc("study_doctor_questions", { p_group: group, p_ids: ids.slice(0, 30) });
  if (error) throw rpcError(error);
  return (data ?? []) as QuestionRow[];
}

/** A question as the prompts read it; `where` names its lecture in this chat. */
export function asChatQuestion(r: QuestionRow, where: string, choice: number | null = null): ChatQuestion {
  const c = choice ?? r.choice;
  return {
    where,
    vignette: r.vignette ?? "",
    question: r.question,
    options: r.options ?? [],
    answered: r.answered,
    choice: r.answered ? c : null,
    correct: r.answered && c !== null && r.answer !== null ? c === r.answer : r.correct,
    answer: r.answered ? r.answer : null,
    explanations: r.answered ? r.explanations : null,
    takeaway: r.answered ? r.takeaway : null,
  };
}

export type CtxItem = { k: Chip["k"]; label: string; lecture?: string };
type Pool = { ids: string[]; mode: "lecture" | "mistakes" };
type Deck = { lecture: Lecture; summary: string | null; corrections: Parameters<typeof correctionsBlock>[0]; notes: string | null; threads: string | null };
type Other = { id: string; title: string; summary: string | null };
type Topic = { course: string; q: string; ctx: CourseContext };
export type Material = {
  deck: Deck | null;
  focus: ChatFocus | null;
  others: Other[];
  topic: Topic | null;
  /** The attached questions, for the block (at most CHAT_LIMITS.questions). */
  questions: QuestionRow[];
  /** "תרגול"'s order: the chips' own questions, by chip. */
  pools: Pool[];
  items: CtxItem[];
  /** The lectures, numbered for this chat (deck first). */
  lectures: Array<{ n: number; id: string; title: string; part: NumberedLecture["part"] }>;
  multi: boolean;
};

/** A paragraph of a part of the group's summary (its numbered block), or null. */
async function paragraphOf(sb: SupabaseClient, lectureId: string, part: number, anchor: number): Promise<{ heading: string; text: string } | null> {
  const { data, error } = await sb.from("study_sections").select("title, markdown").eq("lecture_id", lectureId).eq("idx", part).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  const row = data as { title: string; markdown: string | null } | null;
  const block = row ? blockSources(tidyMarkdown(row.markdown ?? ""))[anchor] : undefined;
  return row && block?.text ? { heading: row.title, text: block.text } : null;
}

/** A lecture's title (RLS: their group's, not deleted), or 404. */
async function lectureTitle(sb: SupabaseClient, id: string): Promise<string> {
  const l = await sb.from("study_lectures").select("id, title").eq("id", id).is("deleted_at", null).maybeSingle();
  if (l.error) throw new HttpError(500, l.error.message);
  if (!l.data) throw new HttpError(404, "not found");
  return (l.data as { title: string }).title;
}

/** Another lecture: its title and the group's summary (ready parts; not
 *  read when `light`), or 404. */
async function otherLecture(sb: SupabaseClient, id: string, light: boolean): Promise<Other> {
  const title = await lectureTitle(sb, id);
  if (light) return { id, title, summary: null };
  const parts = await sb.from("study_sections").select("idx, markdown").eq("lecture_id", id).eq("status", "ready").order("idx");
  if (parts.error) throw new HttpError(500, parts.error.message);
  const md = ((parts.data ?? []) as Array<{ markdown: string | null }>)
    .map((p) => tidyMarkdown(p.markdown ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
  return { id, title, summary: md || null };
}

const stemLabel = (s: string) => cutChars(s.replace(/\s+/g, " ").trim(), 40);
const countLabel = (n: number) => (n === 1 ? "שאלה אחת" : `${n} שאלות`);

type LectureChip = Extract<Chip, { k: "lecture" | "paragraph" | "slide" }>;

/** Everything the chips (and an act's question) bring, read with their token.
 *  `deckFirst`: the lecture to read in full first (an act's question's).
 *  `light` ("תרגול"'s next bank question, no model call): the lectures'
 *  titles only, not their slides, summaries and the rest. */
export async function gather(sb: SupabaseClient, group: string, chips: readonly Chip[], deckFirst: string | null, light = false): Promise<Material> {
  const items: CtxItem[] = [];
  const label = (s: string) => cutChars(s, CHAT_LIMITS.label);
  // The lectures: the deck (the act's question's, else the first lecture-like chip), then the others' summaries.
  const lectureChips = chips.filter((c): c is LectureChip => LECTURE_CHIPS.has(c.k));
  const deckId = deckFirst ?? lectureChips[0]?.id ?? null;
  let deck: Deck | null = null;
  let deckTitle: string | null = null;
  if (deckId) {
    try {
      if (light) deckTitle = await lectureTitle(sb, deckId);
      else {
        const lecture = await loadLecture(sb, deckId);
        const ctx = await answerContext(sb, lecture, null);
        deck = { lecture, summary: ctx.summary, corrections: ctx.corrections, notes: ctx.notes, threads: ctx.threads };
        deckTitle = lecture.title;
      }
    } catch (e) {
      // An act's question whose lecture is gone still has its own text; a chip's lecture must exist.
      if (!(deckFirst && e instanceof HttpError && e.status === 404)) throw e instanceof HttpError && e.status === 404 ? new HttpError(404, "not found") : e;
    }
  }
  const deckRead = deckTitle !== null ? deckId : null;
  let focus: ChatFocus | null = null;
  const others: Other[] = [];
  const titles = new Map<string, string>();
  if (deckRead) titles.set(deckRead, deckTitle!);
  for (const c of lectureChips) {
    if (!titles.has(c.id)) {
      const o = await otherLecture(sb, c.id, light);
      others.push(o);
      titles.set(c.id, o.title);
    }
    const title = titles.get(c.id) ?? "";
    if (c.k === "lecture") items.push({ k: c.k, label: label(title), lecture: c.id });
    else if (c.k === "paragraph") {
      const p = await paragraphOf(sb, c.id, c.part, c.anchor);
      if (p && !focus && deck?.lecture.id === c.id) focus = { kind: "paragraph", heading: p.heading, text: p.text };
      items.push({ k: c.k, label: label(p ? `פסקה: ${p.heading}` : title), lecture: c.id });
    } else {
      const s = deck?.lecture.id === c.id ? deck.lecture.slides.find((x) => x.n === c.n) : undefined;
      if (s && !focus) focus = { kind: "slide", n: c.n, text: slideText(s) };
      items.push({ k: c.k, label: label(`${title} · שקף ${c.n}`), lecture: c.id });
    }
  }
  // A topic: the course's paragraphs chosen for it.
  let topic: Topic | null = null;
  const t = chips.find((c): c is Extract<Chip, { k: "topic" }> => c.k === "topic");
  if (t) {
    const course = await found(loadCourse(sb, t.course));
    if (course.group_id !== group) throw new HttpError(404, "not found");
    topic = { course: course.name, q: t.q, ctx: await selectContext(sb, course, t.q) };
  }
  // The questions: the chips' own, in their order.
  const pools: Pool[] = [];
  const blockIds: string[] = [];
  const want = (ids: readonly string[]) => {
    for (const id of ids) if (blockIds.length < CHAT_LIMITS.questions && !blockIds.includes(id)) blockIds.push(id);
  };
  const qItems = new Map<number, (rows: Map<string, QuestionRow>) => CtxItem>();
  for (const [i, c] of chips.entries()) {
    if (c.k === "question" || c.k === "questions") {
      const ids = c.k === "question" ? [c.id] : c.ids;
      pools.push({ ids, mode: "lecture" });
      want(ids);
      qItems.set(i, (rows) =>
        c.k === "question" ? { k: c.k, label: label(rows.get(c.id) ? `שאלה: ${stemLabel(rows.get(c.id)!.question)}` : "שאלה") } : { k: c.k, label: countLabel(c.ids.length) },
      );
    } else if (c.k === "set") {
      const s = await sb.from("study_qsets").select("id, title").eq("id", c.id).is("deleted_at", null).maybeSingle();
      if (s.error) throw new HttpError(500, s.error.message);
      if (!s.data) throw new HttpError(404, "not found");
      const it = await sb.from("study_qset_items").select("question_id, pos").eq("set_id", c.id).order("pos").limit(200);
      if (it.error) throw new HttpError(500, it.error.message);
      const ids = ((it.data ?? []) as Array<{ question_id: string }>).map((r) => r.question_id);
      pools.push({ ids, mode: "lecture" });
      want(ids);
      const title = (s.data as { title: string }).title;
      qItems.set(i, () => ({ k: c.k, label: label(title) }));
    } else if (c.k === "exam") {
      const ex = await sb.from("study_exams").select("id, title").eq("id", c.id).maybeSingle();
      if (ex.error) throw new HttpError(500, ex.error.message);
      if (!ex.data) throw new HttpError(404, "not found");
      let q = sb.from("study_questions").select("id, exam_no").eq("exam_id", c.id);
      if (c.no !== undefined) q = q.eq("exam_no", c.no);
      const qs = await q.order("exam_no").limit(200);
      if (qs.error) throw new HttpError(500, qs.error.message);
      const ids = ((qs.data ?? []) as Array<{ id: string }>).map((r) => r.id);
      pools.push({ ids, mode: "lecture" });
      want(ids);
      const title = (ex.data as { title: string }).title;
      qItems.set(i, () => ({ k: c.k, label: label(c.no !== undefined ? `${title} · שאלה ${c.no}` : title) }));
    } else if (c.k === "mistakes") {
      const m = await sb.rpc("study_my_mistakes", { p_group: group });
      if (m.error) throw rpcError(m.error);
      const ids = ((m.data ?? []) as Array<{ question_id: string }>).map((r) => r.question_id).reverse(); // the most recent first
      pools.push({ ids, mode: "mistakes" });
      want(ids.slice(0, CHAT_LIMITS.mistakes));
      qItems.set(i, () => ({ k: c.k, label: `הטעויות שלי · ${countLabel(ids.length)}` }));
    }
  }
  const questions = await questionsOf(sb, group, blockIds);
  const byId = new Map(questions.map((r) => [r.id, r]));
  // The ctx items in the chips' order.
  const ordered: CtxItem[] = [];
  let li = 0;
  for (const [i, c] of chips.entries()) {
    if (LECTURE_CHIPS.has(c.k)) ordered.push(items[li++]);
    else if (c.k === "topic") ordered.push({ k: "topic", label: label(`נושא: ${c.q}`) });
    else ordered.push(qItems.get(i)!(byId));
  }
  // The lectures, numbered: the deck, the others, the topic's.
  const lectures: Material["lectures"] = [];
  const add = (id: string, title: string, part: NumberedLecture["part"]) => {
    if (!lectures.some((l) => l.id === id)) lectures.push({ n: lectures.length + 1, id, title, part });
  };
  if (deckRead) add(deckRead, deckTitle!, "deck");
  for (const o of others) add(o.id, o.title, "summary");
  for (const l of topic?.ctx.lectures ?? []) add(l.id, l.title, "paragraphs");
  return { deck, focus, others, topic, questions, pools, items: ordered, lectures, multi: lectures.length > 1 || topic !== null };
}

/** Where a question is, as the prompts name it: its lecture's number (or
 *  title) in this chat, and its slides. */
function whereOf(r: Pick<QuestionRow, "lecture_id" | "slides" | "exam_no">, m: Pick<Material, "lectures" | "multi">): string {
  const l = m.lectures.find((x) => x.id === r.lecture_id);
  const slides = (r.slides ?? []).length ? `slides ${r.slides.join(", ")}` : "";
  const lec = l ? (m.multi ? `lecture ${l.n}` : "this lecture") : r.exam_no ? `a past exam, question ${r.exam_no}` : "";
  return [lec, l ? slides : ""].filter(Boolean).join(", ");
}

/** The system blocks: the frozen text (the same for every mode and level),
 *  the deck (cached, the same bytes as every feature's) and the summary
 *  (cached), then the blocks that change: the recording's notes, the
 *  corrections and the answered threads (as "לשאול"), the lectures' numbers,
 *  other lectures' summaries, a topic's paragraphs, the attached questions,
 *  the memory, and last the mode, level and settings of this message (a
 *  switch keeps the deck's cache). */
export function chatSystem(o: {
  mode: ChatMode;
  level: ChatLevel;
  /** The member's answer settings (the defaults when absent). */
  style?: ChatStyle;
  m: Material;
  memory: string | null;
  /** The act's bank question (in the user turn, not again in the block). */
  skip?: string | null;
  /** The act is about a question: its text is the material, never "nothing attached". */
  about?: boolean;
}): Anthropic.Beta.BetaTextBlockParam[] {
  const { m } = o;
  const blocks: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: CHAT_BASE }];
  if (m.deck) {
    blocks.push({ type: "text", text: lectureBlock(m.deck.lecture), cache_control: { type: "ephemeral" } });
    if (m.deck.summary) blocks.push({ type: "text", text: m.deck.summary, cache_control: { type: "ephemeral" } });
    if (m.deck.notes) blocks.push({ type: "text", text: m.deck.notes });
    if (m.deck.corrections.length) blocks.push({ type: "text", text: correctionsBlock(m.deck.corrections) });
    if (m.deck.threads) blocks.push({ type: "text", text: m.deck.threads });
  }
  if (m.multi) blocks.push({ type: "text", text: lecturesNote(m.lectures) });
  for (const x of m.others) {
    const n = m.lectures.find((l) => l.id === x.id)?.n ?? 0;
    if (x.summary) blocks.push({ type: "text", text: otherSummaryBlock(n, x.title, x.summary, CHAT_LIMITS.summaryChars) });
  }
  if (m.topic) {
    const num = new Map(m.lectures.map((l) => [l.id, l.n]));
    const title = new Map(m.topic.ctx.all.map((l) => [l.id, l.title]));
    blocks.push({
      type: "text",
      text: topicBlock({
        course: m.topic.course,
        q: m.topic.q,
        chosen: m.topic.ctx.chosen,
        total: m.topic.ctx.total,
        paragraphs: m.topic.ctx.paragraphs.map((p) => ({ lecture: num.get(p.lectureId) ?? p.lecture, title: title.get(p.lectureId) ?? "", heading: p.heading, text: p.text })),
      }),
    });
  }
  const qs = m.questions.filter((q) => q.id !== o.skip);
  if (qs.length) blocks.push({ type: "text", text: questionsBlock(qs.map((q) => asChatQuestion(q, whereOf(q, m)))) });
  if (!m.deck && !m.others.length && !m.topic && !qs.length && !o.about) blocks.push({ type: "text", text: NO_MATERIAL });
  if (o.memory) blocks.push({ type: "text", text: o.memory });
  blocks.push({ type: "text", text: chatModeText(o.mode, o.level, o.style) });
  return blocks;
}

// ── The memory ──

/** Israel's date today ("2026-12-08"). */
export const israelToday = (now = Date.now()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));

/** Their memory block, or null: when the switch is off (or cannot be read),
 *  nothing is read and the model gets no memory. */
async function memoryFor(sb: SupabaseClient, group: string): Promise<string | null> {
  const p = await sb.from("study_doctor_prefs").select("memory_on").eq("group_id", group).maybeSingle();
  if (p.error || (p.data as { memory_on?: boolean } | null)?.memory_on === false) return null;
  const m = await sb.rpc("study_doctor_memory", { p_group: group });
  if (m.error) return null;
  const items = ((m.data ?? []) as Array<{ kind: string; value: string }>).filter((i) => i.kind === "topic" || i.kind === "exam");
  return memoryBlock(items as MemoryItem[], israelToday());
}

// ── The quick question (act "next" when no bank question fits) ──

export const Quick = z.object({
  stem: z.string().describe("The question in Hebrew, at most 40 words"),
  options: z.array(z.string()).describe("Exactly four short options in Hebrew, one of them correct"),
  answer: z.number().int().describe("The index of the correct option, 0 to 3"),
  why: z.string().describe("One or two Hebrew sentences: why the answer is right, with the slide's tag"),
});
export type QuickQuestion = z.infer<typeof Quick>;
export const QUICK_FORMAT = { type: "json_schema" as const, schema: cleanSchema(zodOutputFormat(Quick).schema as Record<string, unknown>) };

/** The model's quick question, checked: four non-empty options, a key among
 *  them, sizes the chat can store; null otherwise. */
export function checkQuick(text: string): QuickQuestion | null {
  try {
    const p = Quick.safeParse(JSON.parse(text));
    if (!p.success) return null;
    const stem = p.data.stem.replace(/\s+/g, " ").trim();
    const options = p.data.options.map((o) => o.replace(/\s+/g, " ").trim());
    const why = p.data.why.trim();
    if (!stem || chars(stem) > 600 || options.length !== 4 || options.some((o) => !o || chars(o) > 200)) return null;
    if (new Set(options).size !== 4 || !Number.isInteger(p.data.answer) || p.data.answer < 0 || p.data.answer > 3) return null;
    return { stem, options, answer: p.data.answer, why: cutChars(why, 1200) };
  } catch {
    return null;
  }
}

// ── Streaming ──

/** {"t":"a"} lines at most every `ms`, holding back a possible follow-up
 *  line ("[[המשך: …]]", and the spaces before it) so the phone never shows
 *  it; `end` sends what is left of the final text (without the line). */
export function answerLines(write: (line: string) => void, ms: number) {
  let pending = "";
  let held = "";
  let sent = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    if (pending) write(JSON.stringify({ t: "a", d: pending }) + "\n");
    sent += pending;
    pending = "";
  };
  const queue = (d: string) => {
    if (!d) return;
    pending += d;
    timer ??= setTimeout(flush, ms);
  };
  return {
    push(d: string) {
      held += d;
      const i = held.indexOf("[[");
      let cut = i >= 0 ? i : held.endsWith("[") ? held.length - 1 : held.length;
      // The spaces before it wait too: they may lead to the follow-up line.
      while (cut > 0 && /\s/.test(held[cut - 1])) cut -= 1;
      queue(held.slice(0, cut));
      held = held.slice(cut);
    },
    /** The answer's final text: what the phone has not had yet of it. */
    end(final: string) {
      const have = sent + pending;
      if (final.startsWith(have)) queue(final.slice(have.length));
      flush();
    },
  };
}

// ── The op ──

type Ctx = { sb: SupabaseClient; key: string; input: ChatInput };

/** Opens (or creates) the chat and stores their message. */
async function openAndStore(o: Ctx & { body: string; question: string | null; meta: Record<string, unknown>; chat: ChatRow | null }): Promise<{ chat: ChatRow; title: string }> {
  const { sb, key, input } = o;
  const opened = await sb.rpc("study_doctor_open", {
    p_group: input.group,
    p_chat: input.chat,
    p_mode: input.mode,
    p_level: input.level,
    p_context: input.context,
    p_key: key,
  });
  if (opened.error) throw rpcError(opened.error);
  const chat = firstRow<ChatRow>(opened.data);
  if (!chat?.id) throw new HttpError(500, "no chat");
  await addMessage(o, chat.id, "member", o.body, o.question, o.meta);
  // The first message of theirs names the chat (study_doctor_add's rule).
  const title = chat.title || [...o.body.replace(/\s+/g, " ").trim()].slice(0, 60).join("");
  return { chat, title };
}

async function addMessage(o: Ctx, chatId: string, role: "member" | "doctor", body: string, question: string | null, meta: Record<string, unknown>): Promise<string> {
  const { data, error } = await o.sb.rpc("study_doctor_add", {
    p_chat: chatId,
    p_role: role,
    p_mode: o.input.mode,
    p_level: o.input.level,
    p_body: body,
    p_context: o.input.context,
    p_question: question,
    p_meta: meta,
    p_key: o.key,
  });
  if (error) throw rpcError(error);
  return String(data);
}

/** The ids of the bank questions this chat already asked. */
const askedIn = (rows: readonly MessageRow[]) => new Set(rows.filter((r) => r.role === "doctor" && r.question_id).map((r) => r.question_id as string));

/** "תרגול"'s next bank question: the chips' own (in their order, not yet
 *  asked here), then one of the lectures' (study_doctor_question). */
async function nextQuestion(sb: SupabaseClient, group: string, m: Material, asked: Set<string>): Promise<{ row: QuestionRow; mode: "lecture" | "mistakes" } | null> {
  for (const pool of m.pools) {
    const ids = pool.ids.filter((id) => !asked.has(id)).slice(0, 60);
    for (let i = 0; i < ids.length; i += 30) {
      const row = (await questionsOf(sb, group, ids.slice(i, i + 30))).find((r) => r.practice);
      if (row) return { row, mode: pool.mode };
    }
  }
  if (!m.lectures.length) return null;
  const { data, error } = await sb.rpc("study_doctor_question", { p_group: group, p_lectures: m.lectures.map((l) => l.id), p_skip: [...asked] });
  if (error) throw rpcError(error);
  const r = firstRow<{ id: string; lecture_id: string | null; vignette: string; question: string; options: string[]; slides: number[]; topic: string }>(data);
  if (!r?.id) return null;
  const row: QuestionRow = {
    ...r,
    exam_id: null,
    exam_no: null,
    practice: true,
    answered: false,
    choice: null,
    correct: null,
    answer: null,
    explanations: null,
    takeaway: null,
  };
  return { row, mode: "lecture" };
}

/** The question an act is about: a bank question (study_doctor_questions:
 *  404 when it is held or not the group's) or a quick one of this chat
 *  (its key through study_doctor_quick_answer, only once they answered). */
async function actQuestion(o: Ctx, act: Extract<Act, { k: "hint" | "talk" }>): Promise<{ row: QuestionRow; quick: boolean }> {
  const { sb, input } = o;
  if (!act.quick) {
    const row = (await questionsOf(sb, input.group, [act.q]))[0];
    if (!row) throw new HttpError(404, "not found");
    return { row, quick: false };
  }
  const msg = await sb.from("study_doctor_messages").select("id, meta").eq("id", act.q).eq("chat_id", input.chat!).eq("role", "doctor").maybeSingle();
  if (msg.error) throw new HttpError(500, msg.error.message);
  const quick = (msg.data as { meta?: { quick?: { stem?: unknown; options?: unknown } } } | null)?.meta?.quick;
  if (!quick || typeof quick.stem !== "string" || !Array.isArray(quick.options)) throw new HttpError(404, "not found");
  const ans = await sb.rpc("study_doctor_quick_answer", { p_message: act.q, p_choice: null });
  // 'bad choice' with no choice: they have not answered it, so nothing of its key comes back.
  if (ans.error && ans.error.message !== "bad choice") throw rpcError(ans.error);
  const k = ans.error ? null : firstRow<{ answer: number; correct: boolean; why: string; choice: number }>(ans.data);
  return {
    quick: true,
    row: {
      id: act.q,
      lecture_id: null,
      exam_id: null,
      exam_no: null,
      vignette: "",
      question: quick.stem,
      options: (quick.options as unknown[]).map(String),
      slides: [],
      topic: "",
      practice: false,
      answered: !!k,
      choice: k ? k.choice : null,
      correct: k ? k.correct : null,
      answer: k ? k.answer : null,
      explanations: null,
      takeaway: k ? k.why : null,
    },
  };
}

/** Their answer to the last question the chat asked, as a line the history
 *  adds to it (the key only because they answered: study_doctor_questions). */
async function answerNotes(o: Ctx, rows: readonly MessageRow[]): Promise<Map<string, string>> {
  const notes = new Map<string, string>();
  const last = [...rows.slice(-CHAT_LIMITS.history)].reverse().find((r) => r.role === "doctor" && (r.question_id || r.meta?.quick));
  if (!last) return notes;
  let q: QuestionRow | null = null;
  if (last.question_id) q = (await questionsOf(o.sb, o.input.group, [last.question_id]))[0] ?? null;
  else {
    const ans = await o.sb.rpc("study_doctor_quick_answer", { p_message: last.id, p_choice: null });
    const k = ans.error ? null : firstRow<{ answer: number; correct: boolean; choice: number }>(ans.data);
    if (k) q = { answered: true, choice: k.choice, correct: k.correct, answer: k.answer } as QuestionRow;
  }
  if (q?.answered && q.choice !== null && q.answer !== null) {
    const L = ["א", "ב", "ג", "ד", "ה", "ו"];
    notes.set(last.id, `(The member answered ${L[q.choice] ?? "?"}: ${q.correct ? "right" : "wrong"}. The correct answer is ${L[q.answer] ?? "?"}.)`);
  }
  return notes;
}

/** POST /api/study/ai { op: "chat", group, chat, mode, level, style?, text, context, act } */
export const chatOp: Op = async (req, body, started) => {
  const input = readChatInput(body);
  const { sb } = await memberClient(req);
  const key = serverKey();
  const o: Ctx = { sb, key, input };
  // The switch and the chat's monthly line, before anything else.
  const room = await sb.rpc("study_doctor_room", { p_group: input.group, p_key: key });
  if (room.error) throw rpcError(room.error);
  const r = firstRow<{ doctor_on: boolean; month_usd: number | string }>(room.data);
  if (!r || r.doctor_on === false) throw new HttpError(403, "off");
  if (Number(r.month_usd) >= chatMonthlyCap()) throw new HttpError(402, "chat_line");
  const safe = (write: (s: string) => void) => (line: string) => {
    try {
      write(line);
    } catch {
      /* the stream is gone */
    }
  };

  // The chat so far, and what the act is about.
  const prior = input.chat ? await readChat(sb, input.group, input.chat) : null;
  const rows = prior?.messages ?? [];
  const act = input.act;
  let about: { row: QuestionRow; quick: boolean } | null = null;
  if (act?.k === "hint" || act?.k === "talk") {
    about = await actQuestion(o, act);
    if (act.k === "talk" && !about.row.answered) throw new HttpError(409, "not answered");
  }
  if (act?.k === "wrong" && !rows.some((x) => x.role === "doctor" && x.body.trim())) throw new HttpError(400, "bad input");
  const deckFirst = about && !about.quick ? about.row.lecture_id : null;
  const memberMeta = act ? { act: act.k, ...(act.k === "talk" && act.choice !== null ? { choice: act.choice } : {}) } : {};
  const ctxOf = (m: Material) => ({
    meta: { ctx: m.items, lectures: m.lectures.map((l) => ({ n: l.n, id: l.id })), multi: m.multi },
    line: JSON.stringify({ t: "ctx", items: m.items, lectures: m.lectures.map((l) => ({ n: l.n, id: l.id, title: l.title })) }) + "\n",
  });

  // "תרגול", next: a bank question, with no model call and nothing counted.
  if (act?.k === "next") {
    const light = await gather(sb, input.group, input.context, null, true);
    const next = await nextQuestion(sb, input.group, light, askedIn(rows));
    if (next) {
      const { meta: metaBase, line: ctxLine } = ctxOf(light);
      const { chat, title } = await openAndStore({ ...o, chat: prior?.chat ?? null, body: actBody(act, input.text, null), question: null, meta: memberMeta });
      const q = next.row;
      const msg = await addMessage(o, chat.id, "doctor", questionBody(q), q.id, { ...metaBase, q: { id: q.id, mode: next.mode } });
      const left = await usesLeft(sb, input.group, "chat", "answer", DAILY_CHATS);
      return textStream(async (raw) => {
        const write = safe(raw);
        write(JSON.stringify({ t: "chat", id: chat.id, title }) + "\n");
        write(ctxLine);
        write(
          JSON.stringify({ t: "q", id: q.id, msg, stem: q.question, vignette: q.vignette ?? "", options: q.options, lecture: q.lecture_id, quick: false, mode: next.mode }) + "\n",
        );
        write(JSON.stringify({ t: "done", id: msg, stop: null, follow: [], left }) + "\n");
      });
    }
    // No bank question fits: a quick one, written from the material.
    if (!light.lectures.length) throw new HttpError(409, "no questions");
  }

  // A model call: what it reads, its worst case, the reservation.
  const m = await gather(sb, input.group, input.context, deckFirst);
  if (act?.k === "next" && !m.deck && !m.others.some((x) => x.summary) && !m.topic?.ctx.chosen) throw new HttpError(409, "no questions");
  const { meta: metaBase, line: ctxLine } = ctxOf(m);
  const lectures = metaBase.lectures;
  const memory = await memoryFor(sb, input.group);
  const notes = await answerNotes(o, rows);
  const numbering: Numbering = { list: lectures, multi: m.multi };
  const history = chatHistory(rows, numbering, notes);
  const where = about ? whereOf(about.row, m) : "";
  let task: string;
  if (act?.k === "hint") task = hintText(asChatQuestion(about!.row, where), input.text);
  else if (act?.k === "talk") task = talkText(asChatQuestion(about!.row, where, act.choice), input.text);
  else if (act?.k === "wrong") task = chatUserText(input.text, WRONG_TASK);
  else if (act?.k === "next") task = chatUserText(input.text, QUICK_TASK);
  else task = chatUserText(input.text, null);
  const userText = focusText(m.focus, task);
  const system = chatSystem({ mode: input.mode, level: input.level, style: input.style, m, memory, skip: about && !about.quick ? about.row.id : null, about: !!about });
  const messages = chatMessages(history, userText);
  const quick = act?.k === "next";
  const model = await modelFor(sb, input.group, "chat");
  const lectureId = m.deck?.lecture.id ?? null;
  const reservation = await reserve(sb, {
    groupId: input.group,
    lectureId,
    kind: "chat",
    ref: "answer",
    estimateUsd: requestEstimate(model, { system, messages, maxTokens: CHAT_MAX_TOKENS, ...(quick ? { format: QUICK_FORMAT } : {}) }),
  });
  let opened: { chat: ChatRow; title: string };
  try {
    opened = await openAndStore({
      ...o,
      chat: prior?.chat ?? null,
      body: actBody(act, input.text, about?.row.question ?? null),
      question: about && !about.quick ? about.row.id : null,
      meta: memberMeta,
    });
  } catch (e) {
    await settle(sb, reservation, { model, usage: null, cost: 0 });
    throw e;
  }
  const { chat, title } = opened;
  const client = anthropic();
  const stopAt = started + COLLAB_TIME_LIMIT_MS;
  const call = {
    client,
    model,
    kind: "chat",
    ref: "answer",
    system,
    messages,
    effort: CHAT_EFFORT,
    maxTokens: CHAT_MAX_TOKENS,
    stopAt,
    cacheTail: true,
    signal: req.signal,
    reserveFallback: fallbackReserve(sb, { groupId: input.group, lectureId, kind: "chat", ref: "answer" }),
    ledger: settleFor(sb, reservation),
  } as const;

  return textStream(async (raw) => {
    const write = safe(raw);
    write(JSON.stringify({ t: "chat", id: chat.id, title }) + "\n");
    write(ctxLine);
    if (quick) {
      let json = "";
      const res = await run({ ...call, format: QUICK_FORMAT, onText: (d) => (json += d) });
      if (res.stop === "refusal") throw new HttpError(502, "refusal");
      const q = checkQuick(json);
      if (!q && (res.stop === "max_tokens" || res.timedOut)) throw new HttpError(502, "truncated");
      if (!q) throw new HttpError(502, "bad question");
      const msg = await addMessage(o, chat.id, "doctor", questionBody({ vignette: "", question: q.stem, options: q.options }), null, {
        ...metaBase,
        quick: { stem: q.stem, options: q.options },
      });
      const k = await sb.rpc("study_doctor_quick_key", { p_message: msg, p_answer: q.answer, p_why: q.why, p_key: key });
      if (k.error) throw rpcError(k.error);
      write(JSON.stringify({ t: "q", id: msg, msg, stem: q.stem, vignette: "", options: q.options, lecture: lectureId, quick: true, mode: null }) + "\n");
      const left = await usesLeft(sb, input.group, "chat", "answer", DAILY_CHATS);
      write(JSON.stringify({ t: "done", id: msg, stop: res.stop, follow: [], left }) + "\n");
      return;
    }
    const lines = answerLines(write, ASK_LINE_MS);
    const res = await streamText({ ...call, write: lines.push });
    if (res.stop === "refusal") {
      lines.end("");
      throw new HttpError(502, "refusal"); // settled; nothing stored, the phone drops the partial text
    }
    const { text, follow } = followUps(res.text);
    lines.end(text);
    const id = text
      ? await addMessage(o, chat.id, "doctor", text, about && !about.quick ? about.row.id : null, { ...metaBase, follow, stop: res.stop })
      : null;
    const left = await usesLeft(sb, input.group, "chat", "answer", DAILY_CHATS);
    write(JSON.stringify({ t: "done", id, stop: res.stop, follow, left }) + "\n");
  });
};
