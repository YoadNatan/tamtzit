import { waitUntil } from "@vercel/functions"; // 3.10.5, pinned
import type { SupabaseClient } from "@supabase/supabase-js";
import { usesLeft } from "./ask.js";
import { chatMonthlyCap, reserve, settle } from "./budget.js";
import { gather, chatMessages, chatSystem, type Chip } from "./chat.js";
import { requestEstimate, settleFor, streamText } from "./claude.js";
import { CHAT_EFFORT, CHAT_MAX_TOKENS, COLLAB_TIME_LIMIT_MS, DAILY_CHATS } from "./limits.js";
import type { Op } from "./ops/types.js";
import { DEFAULT_STYLE, focusText, followUps, type ChatMode } from "./prompts/doctor.js";
import { GROUP_RULES, groupUserText, type ChannelLine } from "./prompts/groupChat.js";
import { fallbackReserve, modelFor } from "./routes.js";
import { anthropic, detachedStream, HttpError, memberClient, serverKey } from "./study.js";

/* ── The group's chat: op "group_chat" of /api/study/ai (docs/study/group-chat.md) ──
 *
 * A member's message that calls "@הדוקטור" in a channel of the group (the
 * group's, lecture null, or a lecture's). Members' other messages never come
 * here: the app sends them with study_chat_send. The answer is for the
 * whole channel, grounded as the personal chat is (./chat.ts: gather,
 * chatSystem): a lecture's channel reads that lecture's slides and the
 * group's summary; a quote adds its paragraph (in the group's channel, its
 * lecture is the material); else nothing is attached and the answer is
 * general, in a "לא מהשקפים" box. No memory, no questions, no keys, no
 * names: the channel's last messages go in as "חבר 1", "חבר 2".
 *
 * Before anything is stored (the text goes back into the composer): 400
 * "bad input", 403 "off" (the switch `doctor`, or `group_chat`), 402
 * "chat_line" (the chat's monthly line), the budget's 402/429, 404 "not
 * found", 409 "busy" (an answer is being written in this channel), 429
 * "too_many" (20 messages a minute). Then study_chat_ask stores the
 * member's message and the doctor's row (writing) together, and the answer
 * is written into that row as it comes (at most every GC_SAVE_MS), so the
 * whole channel sees it grow through Realtime. The phone that asked reads
 * NDJSON, which goes on without it (detachedStream):
 *   {"t":"sent","id","answer"}               the member's message and the doctor's row
 *   {"t":"done","id","stop","left"}          the answer stored (done)
 * A refusal by the model or a failure marks the row failed, its text
 * dropped (the app says the doctor could not answer). */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const chars = (s: string) => [...s].length;
const bad = (): never => {
  throw new HttpError(400, "bad input");
};
const uuid = (v: unknown): string => (typeof v === "string" && UUID.test(v) ? v.toLowerCase() : bad());
const int = (v: unknown, min: number, max: number): number => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : bad());

/** A member's text in the chat, at most (section GC's check). */
export const GC_TEXT_MAX = 1000;
/** A quote's first words, at most. */
export const GC_QUOTE_MAX = 200;
/** The doctor's text is saved into its row at most this often while it is written. */
export const GC_SAVE_MS = 1200;
/** The channel's earlier messages the doctor reads, and each one's length. */
export const GC_RECENT = 8;
export const GC_RECENT_CHARS = 400;

export type Quote = { lecture: string; part: number; anchor: number; text: string };
export type GroupChatInput = {
  group: string;
  lecture: string | null;
  text: string;
  quote: Quote | null;
  reply: string | null;
  mentions: string[];
  mode: Extract<ChatMode, "explain" | "deep">;
};

/** The request: ids, the text, the quote; anything else is 400. */
export function readGroupChatInput(body: Record<string, unknown>): GroupChatInput {
  const group = uuid(body.group);
  const lecture = body.lecture === null || body.lecture === undefined ? null : uuid(body.lecture);
  if (typeof body.text !== "string") return bad();
  const text = body.text.trim();
  if (chars(text) > GC_TEXT_MAX) return bad();
  let quote: Quote | null = null;
  if (body.quote !== null && body.quote !== undefined) {
    const q = body.quote as Record<string, unknown>;
    if (typeof q !== "object" || Array.isArray(q) || typeof q.text !== "string") return bad();
    const qt = q.text.replace(/\s+/g, " ").trim();
    if (!qt) return bad();
    quote = { lecture: uuid(q.lecture), part: int(q.part, 0, 999), anchor: int(q.anchor, 0, 9999), text: chars(qt) > GC_QUOTE_MAX ? [...qt].slice(0, GC_QUOTE_MAX - 1).join("") + "…" : qt };
  }
  if (!text && !quote) return bad();
  const reply = body.reply === null || body.reply === undefined ? null : uuid(body.reply);
  const raw = body.mentions ?? [];
  if (!Array.isArray(raw) || raw.length > 12) return bad();
  const mentions = [...new Set(raw.map(uuid))];
  const mode = body.mode === undefined || body.mode === null ? "explain" : body.mode === "explain" || body.mode === "deep" ? body.mode : bad();
  return { group, lecture, text, quote, reply, mentions, mode };
}

/** What the doctor reads: the channel's lecture, and the quoted paragraph. */
export function chipsOf(i: Pick<GroupChatInput, "lecture" | "quote">): Chip[] {
  const para: Chip[] = i.quote ? [{ k: "paragraph", id: i.quote.lecture, part: i.quote.part, anchor: i.quote.anchor }] : [];
  if (!i.lecture) return para;
  if (i.quote?.lecture === i.lecture) return para;
  return [{ k: "lecture", id: i.lecture }, ...para];
}

/** "@הדוקטור" out of the text the model reads (the channel keeps it). */
export const withoutCall = (s: string) => s.replace(/@הדוקטור/g, " ").replace(/\s+/g, " ").trim();

type Row = { id: string; user_id: string; role: "member" | "doctor"; body: string; state: string; deleted_at: string | null; created_at: string };

/** The channel's last messages, oldest first, their writers "חבר 1", "חבר 2"
 *  in the order they appear; the caller's own name among them is theirs too. */
export function recentLines(rows: readonly Row[], me: string): { lines: ChannelLine[]; who: string } {
  const names = new Map<string, string>();
  const name = (u: string) => {
    if (!names.has(u)) names.set(u, `חבר ${names.size + 1}`);
    return names.get(u)!;
  };
  const lines: ChannelLine[] = [];
  for (const r of [...rows].sort((a, b) => (a.created_at < b.created_at ? -1 : 1))) {
    if (r.deleted_at || (r.role === "doctor" && r.state !== "done")) continue;
    const t = r.role === "doctor" ? r.body : withoutCall(r.body);
    if (!t.trim()) continue;
    const cut = chars(t) > GC_RECENT_CHARS ? [...t].slice(0, GC_RECENT_CHARS - 1).join("") + "…" : t;
    lines.push({ who: r.role === "doctor" ? "הדוקטור" : name(r.user_id), text: cut.replace(/\s+/g, " ").trim() });
  }
  return { lines, who: name(me) };
}

const RPC_ERRORS: Record<string, [number, string]> = {
  "not found": [404, "not found"],
  "bad input": [400, "bad input"],
  off: [403, "off"],
  busy: [409, "busy"],
  "too many": [429, "too_many"],
  forbidden: [403, "forbidden"],
};
const rpcError = (e: { message: string }) => {
  const m = RPC_ERRORS[e.message];
  return m ? new HttpError(m[0], m[1]) : new HttpError(500, e.message);
};

async function recent(sb: SupabaseClient, group: string, channel: string): Promise<Row[]> {
  const { data, error } = await sb
    .from("study_chat_messages")
    .select("id, user_id, role, body, state, deleted_at, created_at")
    .eq("group_id", group)
    .eq("channel", channel)
    .order("created_at", { ascending: false })
    .limit(GC_RECENT);
  if (error) throw new HttpError(500, error.message);
  return (data ?? []) as Row[];
}

export const groupChatOp: Op = async (req, body, started) => {
  const input = readGroupChatInput(body);
  const { sb, userId } = await memberClient(req);
  const key = serverKey();
  // The doctor's switch and the chat's monthly line, before anything else.
  const room = await sb.rpc("study_doctor_room", { p_group: input.group, p_key: key });
  if (room.error) throw rpcError(room.error);
  const r = ((Array.isArray(room.data) ? room.data[0] : room.data) ?? null) as { doctor_on: boolean; month_usd: number | string } | null;
  if (!r || r.doctor_on === false) throw new HttpError(403, "off");
  if (Number(r.month_usd) >= chatMonthlyCap()) throw new HttpError(402, "chat_line");

  // What it reads: the material, the channel's last messages (before this one).
  const channel = input.lecture ?? "g";
  const m = await gather(sb, input.group, chipsOf(input), null);
  const { lines, who } = recentLines(await recent(sb, input.group, channel), userId);
  const system = chatSystem({ mode: input.mode, level: "normal", style: { ...DEFAULT_STYLE, check: false }, m, memory: GROUP_RULES });
  const messages = chatMessages([], focusText(m.focus, groupUserText(lines, who, withoutCall(input.text))));
  const model = await modelFor(sb, input.group, "chat");
  const lectureId = m.deck?.lecture.id ?? null;
  const reservation = await reserve(sb, {
    groupId: input.group,
    lectureId,
    kind: "chat",
    ref: "answer",
    estimateUsd: requestEstimate(model, { system, messages, maxTokens: CHAT_MAX_TOKENS }),
  });

  // The member's message and the doctor's row, together (or busy).
  const asked = await sb.rpc("study_chat_ask", {
    p_group: input.group,
    p_lecture: input.lecture,
    p_body: input.text,
    p_quote: input.quote,
    p_reply: input.reply,
    p_mentions: input.mentions,
    p_key: key,
  });
  const ids = ((Array.isArray(asked.data) ? asked.data[0] : asked.data) ?? null) as { message_id: string; answer_id: string } | null;
  if (asked.error || !ids) {
    await settle(sb, reservation, { model, usage: null, cost: 0 });
    throw asked.error ? rpcError(asked.error) : new HttpError(500, "not stored");
  }
  const meta = { lecture: lectureId, lectures: m.lectures.map((l) => ({ n: l.n, id: l.id })), multi: m.multi };
  const save = (text: string, state: "writing" | "done" | "failed", extra?: Record<string, unknown>) =>
    sb.rpc("study_chat_answer", { p_answer: ids.answer_id, p_body: text, p_state: state, p_meta: extra ? { ...meta, ...extra } : null, p_key: key });

  return detachedStream(async (write) => {
    write(JSON.stringify({ t: "sent", id: ids.message_id, answer: ids.answer_id }) + "\n");
    let text = "";
    let savedAt = Date.now();
    let chain: Promise<unknown> = Promise.resolve();
    let saving = false;
    try {
      const res = await streamText({
        client: anthropic(),
        model,
        kind: "chat",
        ref: "answer",
        system,
        messages,
        effort: CHAT_EFFORT,
        maxTokens: CHAT_MAX_TOKENS,
        stopAt: started + COLLAB_TIME_LIMIT_MS,
        cacheTail: true,
        reserveFallback: fallbackReserve(sb, { groupId: input.group, lectureId, kind: "chat", ref: "answer" }),
        ledger: settleFor(sb, reservation),
        write: (d) => {
          text += d;
          if (saving || Date.now() - savedAt < GC_SAVE_MS) return;
          saving = true;
          savedAt = Date.now();
          const now = followUps(text).text;
          chain = chain
            .then(() => save(now, "writing"))
            .catch(() => undefined) // the next save, or the last, carries the text
            .finally(() => (saving = false));
        },
      });
      await chain;
      if (res.stop === "refusal") throw new HttpError(502, "refusal");
      const done = followUps(res.text).text;
      if (!done) throw new HttpError(502, "empty");
      const w = await save(done, "done", { stop: res.stop });
      if (w.error) throw new HttpError(500, w.error.message);
      const left = await usesLeft(sb, input.group, "chat", "answer", DAILY_CHATS);
      write(JSON.stringify({ t: "done", id: ids.answer_id, stop: res.stop, left }) + "\n");
    } catch (e) {
      await chain.catch(() => undefined);
      await save("", "failed", { stop: "failed" });
      throw e;
    }
  }, waitUntil);
};
