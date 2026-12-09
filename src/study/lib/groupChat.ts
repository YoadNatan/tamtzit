import { tidy } from "../../../shared/study/blocks";
import { blockSources } from "../../../shared/study/edits";
import { getSections, postStudy, readLines, sb, type Member } from "./api";
import { healthOnce } from "./personalCode";

/* ── The group's chat: the data (docs/study/group-chat.md; SQL section GC 1, op group_chat) ──
 *
 * A channel is the group's ("g") or a lecture's (its id). Members read every
 * channel of their group (RLS); a member's message goes through
 * study_chat_send, one that calls "@הדוקטור" through op group_chat, which
 * stores it with the doctor's row and writes the answer into that row as it
 * comes, so every phone sees it grow through Realtime. Nothing here is in
 * the entry chunk. Every wrapper throws Error(code) with the server's code,
 * which the screens word with gcFail (lib/groupChatCopy.ts). */

export const DOCTOR_CALL = "@הדוקטור";
export const TEXT_MAX = 1000;
const PAGE = 60;

export type Quote = { lecture: string; part: number; anchor: number; text: string };
export type Msg = {
  id: string;
  group_id: string;
  lecture_id: string | null;
  channel: string;
  user_id: string;
  role: "member" | "doctor";
  body: string;
  quote: Quote | null;
  reply_to: string | null;
  mentions: string[];
  asks_doctor: boolean;
  state: "done" | "writing" | "failed";
  meta: { lecture?: string | null; lectures?: Array<{ n: number; id: string }>; multi?: boolean; stop?: string } | null;
  deleted_at: string | null;
  created_at: string;
};
export type Unread = { channel: string; lecture_id: string | null; unread: number; mine: number; last_at: string };

const COLS = "id, group_id, lecture_id, channel, user_id, role, body, quote, reply_to, mentions, asks_doctor, state, meta, deleted_at, created_at";

function client() {
  if (!sb) throw new Error("not-configured");
  return sb;
}
function fail(error: { message?: string }): never {
  throw error instanceof Error ? error : new Error(error.message || "unknown");
}
/** An error's code: fetch's own failures (a dropped connection) are "network". */
export function codeOf(e: unknown): string {
  if (e instanceof TypeError) return "network";
  const m = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return /failed to fetch|networkerror|load failed/i.test(m) ? "network" : m;
}

/** Whether the database has section GC: health's schema, asked once a session. */
export function chatOn(): Promise<boolean> {
  return healthOnce().then((h) => Number(h?.schema?.GC ?? 0) >= 1);
}

/** A channel's key: "g", or the lecture's id. */
export const channelOf = (lecture: string | null): string => lecture ?? "g";
export const lectureOf = (channel: string): string | null => (channel === "g" ? null : channel);

/** A channel's messages, oldest first: the last PAGE, or the PAGE before `before`. */
export async function loadChannel(group: string, channel: string, before?: string): Promise<Msg[]> {
  let q = client().from("study_chat_messages").select(COLS).eq("group_id", group).eq("channel", channel);
  if (before) q = q.lt("created_at", before);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(PAGE);
  if (error) fail(error);
  return ((data ?? []) as Msg[]).reverse();
}
export const PAGE_SIZE = PAGE;

/** A member's message (no doctor). */
export async function sendMessage(o: { group: string; lecture: string | null; body: string; quote: Quote | null; reply: string | null; mentions: string[] }): Promise<Msg> {
  const { data, error } = await client().rpc("study_chat_send", {
    p_group: o.group,
    p_lecture: o.lecture,
    p_body: o.body,
    p_quote: o.quote,
    p_reply: o.reply,
    p_mentions: o.mentions,
  });
  if (error) fail(error);
  return (Array.isArray(data) ? data[0] : data) as Msg;
}

/** A message that calls the doctor: resolves once the server has stored it
 *  (``sent``), and goes on reading until the answer is stored. */
export async function askDoctor(
  o: { group: string; lecture: string | null; text: string; quote: Quote | null; reply: string | null; mentions: string[] },
  onSent: (ids: { id: string; answer: string }) => void,
): Promise<void> {
  const res = await postStudy("/api/study/ai", { op: "group_chat", ...o });
  await readLines(res, (l) => {
    const x = l as { t?: string; id?: string; answer?: string };
    if (x && x.t === "sent" && x.id && x.answer) onSent({ id: x.id, answer: x.answer });
  });
}

/** Deletes one's own message: its words go, its place stays. */
export async function removeMessage(id: string): Promise<void> {
  const { error } = await client().rpc("study_chat_delete", { p_id: id });
  if (error) fail(error);
}

/** The channel is read now (and its notices with it). */
export async function markSeen(group: string, channel: string): Promise<void> {
  const { error } = await client().rpc("study_chat_seen", { p_group: group, p_channel: channel });
  if (error) fail(error);
}

/** Each channel with messages: unread, unread that call this member, the last message's time. */
export async function unreadOf(group: string): Promise<Unread[]> {
  const { data, error } = await client().rpc("study_chat_unread", { p_group: group });
  if (error) fail(error);
  return (data ?? []) as Unread[];
}

/** Every new or changed message of the group, live (RLS: only the group's). */
export function liveChat(group: string, onRow: (m: Msg) => void): () => void {
  const c = client();
  const ch = c
    .channel(`gc:${group}:${Math.random().toString(36).slice(2, 8)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "study_chat_messages", filter: `group_id=eq.${group}` }, (p) => {
      const row = p.new as Partial<Msg> | undefined;
      if (row && typeof row.id === "string") onRow(row as Msg);
    })
    .subscribe();
  return () => {
    void c.removeChannel(ch);
  };
}

/** A list with this message in it (in time order), or the same list. */
export function merge(list: readonly Msg[], m: Msg): Msg[] {
  const i = list.findIndex((x) => x.id === m.id);
  if (i >= 0) {
    const next = [...list];
    next[i] = { ...list[i], ...m };
    return next;
  }
  return [...list, m].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
}

/* ── Quotes ── */

/** A paragraph's first words, plain (no marks, no tags), at most `max` characters. */
export function plain(md: string, max = 160): string {
  const t = md
    .replace(/\[(?:הרצאה\s*\d+\s*·\s*)?ש['׳][^\]]*\]/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:[-*+]|\d+\.|>|#{1,6})\s+/gm, "")
    .replace(/[*_`|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const cps = [...t];
  return cps.length > max ? cps.slice(0, max - 1).join("").trimEnd() + "…" : t;
}

/** The quote a paragraph's sheet hands over (״לצטט בצ׳אט״), once. */
let seed: Quote | null = null;
export function seedQuote(q: Quote): void {
  seed = q;
}
/** The quote for a link's paragraph: the sheet's, else read from the summary. */
export async function quoteFor(lecture: string, part: number, anchor: number): Promise<Quote | null> {
  if (seed && seed.lecture === lecture && seed.part === part && seed.anchor === anchor) {
    const q = seed;
    seed = null;
    return q;
  }
  const sections = await getSections(lecture);
  const s = sections.find((x) => x.idx === part);
  if (!s?.markdown) return null;
  const b = blockSources(tidy(s.markdown))[anchor];
  const text = b ? plain(b.text) : "";
  return text ? { lecture, part, anchor, text } : null;
}

/* ── Calls by name ── */

/** Who "@" offers: the doctor (when it is on), then the members but oneself, by name. */
export function callables(members: readonly Member[], me: string): Member[] {
  return members.filter((m) => m.user_id !== me && m.name.trim()).sort((a, b) => a.name.localeCompare(b.name, "he"));
}

/** The members a text calls: "@name" still in it, for each one picked. */
export function mentionsIn(text: string, picked: ReadonlyMap<string, string>): string[] {
  return [...picked].filter(([, name]) => text.includes(`@${name}`)).map(([id]) => id);
}

/** The "@" word being typed at the caret, or null ("@" then up to 20 letters, no space). */
export function callAt(text: string, caret: number): { from: number; q: string } | null {
  const before = text.slice(0, caret);
  const m = /(^|\s)@([^\s@]{0,20})$/.exec(before);
  return m ? { from: caret - m[2].length - 1, q: m[2] } : null;
}

/** Whether a text calls the doctor. */
export const callsDoctor = (text: string): boolean => text.includes(DOCTOR_CALL);
