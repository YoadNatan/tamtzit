import type { StyleBody } from "./doctorStyle";
import { lectureTitles, postStudy, readLines, sb } from "./api";

/* ── הדוקטור: the data (docs/study/doctor.md; SQL section DR 1, op chat) ──
 *
 * The phone sends ids only (the chips) and the member's own words; the
 * server reads everything with their token. Their chats, their messages and their
 * prefs are theirs alone (RLS); the doctor's side of a chat is written only by
 * the server. Nothing here is in the entry chunk, nor in the button's
 * chunk (lib/doctorPlace.ts is): it loads with the chat (DoctorScreen).
 * Every wrapper throws Error(code) with the server's code, which the screens
 * word with doctorFail (lib/doctorCopy.ts). */

export type Mode = "practice" | "explain" | "deep";
export type Level = "basic" | "normal" | "advanced";
export const MODES: readonly Mode[] = ["practice", "explain", "deep"];
export const LEVELS: readonly Level[] = ["basic", "normal", "advanced"];

/** What the doctor reads, as op chat takes it (ids only). */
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
/** next: a question (תרגול); hint and talk ("לדבר על זה") about a question; wrong: "נראה לי שזה לא נכון". */
export type Act = { k: "next" } | { k: "hint"; q: string; quick?: boolean } | { k: "talk"; q: string; quick?: boolean } | { k: "wrong" };

/** What opens the doctor: its chips, a mode, an act or a first message sent
 *  at once, an existing chat, or one of its sheets. */
export type DoctorOpen = { chips?: Chip[]; mode?: Mode; act?: Act; text?: string; chat?: string; view?: "chats" | "memory" };

/** The most chips one message takes (the server's CHAT_LIMITS.chips), and its text. */
export const MAX_CHIPS = 4;
export const MAX_TEXT = 1000;
/** Messages a day to the doctor (the server's POLICY.chat.daily): none
 *  counted since Yoad's decision of 8 Dec 2026 (one month, one line), so
 *  there is no day's line; a number brings it back. */
export const DAILY: number | null = null;

function client() {
  if (!sb) throw new Error("not-configured");
  return sb;
}
function fail(error: { message?: string }): never {
  throw error instanceof Error ? error : new Error(error.message || "unknown");
}

/** An error's code for doctorFail: fetch's own failures (a dropped
 *  connection, a locked phone) are "network". */
export function codeOf(e: unknown): string {
  if (e instanceof TypeError) return "network";
  const m = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return /failed to fetch|networkerror|load failed/i.test(m) ? "network" : m;
}

/** The same chip (a chip is added once). */
export const chipKey = (c: Chip): string => JSON.stringify(c);
/** Adds a chip, once, keeping at most MAX_CHIPS (the newest win; one topic, one "הטעויות שלי"). */
export function addChip(list: readonly Chip[], c: Chip): Chip[] {
  const kept = list.filter((x) => chipKey(x) !== chipKey(c) && !(c.k === "topic" && x.k === "topic") && !(c.k === "mistakes" && x.k === "mistakes"));
  return [...kept, c].slice(-MAX_CHIPS);
}

/** The chips as sent: a course's chip asks about the message itself (its
 *  first 120 characters), or the course's name when there is no text. */
export function chipsToSend(chips: readonly Chip[], text: string, name: (c: Chip) => string): Chip[] {
  return chips.map((c) => {
    if (c.k !== "topic" || c.q) return c;
    const q = (text.replace(/\s+/g, " ").trim() || name(c)).slice(0, 120).trim();
    return { ...c, q: q || "הקורס" };
  });
}

/* ── The stream (op chat) ── */

export type CtxItem = { k: Chip["k"]; label: string; lecture?: string };
export type NumberedLecture = { n: number; id: string; title?: string };
export type QLine = {
  t: "q";
  id: string;
  msg: string;
  stem: string;
  vignette: string;
  options: string[];
  lecture: string | null;
  quick: boolean;
  mode: "lecture" | "mistakes" | null;
};
export type ChatLine =
  | { t: "chat"; id: string; title: string }
  | { t: "ctx"; items: CtxItem[]; lectures: NumberedLecture[] }
  | QLine
  | { t: "a"; d: string }
  | { t: "done"; id: string | null; stop: string | null; follow: string[]; left: number | null };

/** style: the answer settings, only when one differs from the defaults (lib/doctorStyle.ts). */
export type ChatBody = { group: string; chat: string | null; mode: Mode; level: Level; style?: StyleBody; text: string; context: Chip[]; act?: Act };

/** Sends one message; each line of the answer goes to onLine as it arrives. */
export async function chatStream(body: ChatBody, onLine: (l: ChatLine) => void, signal?: AbortSignal): Promise<void> {
  const res = await postStudy("/api/study/ai", { op: "chat", ...body }, { signal });
  await readLines(res, (l) => {
    if (l && typeof l === "object" && typeof (l as { t?: unknown }).t === "string") onLine(l as ChatLine);
  });
}

/* ── The chats, the messages ── */

export type ChatRow = { id: string; title: string; mode: Mode; level: Level; pinned: boolean; updated_at: string; context: Chip[] };
export type MessageRow = {
  id: string;
  role: "member" | "doctor";
  /** The mode the message was answered in (each message its own). */
  mode?: Mode;
  body: string;
  question_id: string | null;
  meta: {
    ctx?: CtxItem[];
    lectures?: NumberedLecture[];
    multi?: boolean;
    follow?: string[];
    stop?: string | null;
    q?: { id: string; mode: "lecture" | "mistakes" };
    quick?: { stem: string; options: string[] };
    act?: string;
  } | null;
  created_at: string;
};

/** The member's chats in this group: pinned first, then the newest. */
export async function listChats(group: string): Promise<ChatRow[]> {
  const { data, error } = await client()
    .from("study_doctor_chats")
    .select("id, title, mode, level, pinned, updated_at, context")
    .eq("group_id", group)
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(60);
  if (error) fail(error);
  return (data ?? []) as ChatRow[];
}

/** One chat of theirs (null: not theirs, or gone). */
export async function getChat(chat: string): Promise<ChatRow | null> {
  const { data, error } = await client().from("study_doctor_chats").select("id, title, mode, level, pinned, updated_at, context").eq("id", chat).maybeSingle();
  if (error) fail(error);
  return (data as ChatRow | null) ?? null;
}

/** The chips a chat was left with, as the chat goes on: a course's chip
 *  asks about each new message again (its q is the message's own). */
export function chatChips(row: Pick<ChatRow, "context">): Chip[] {
  const list = Array.isArray(row.context) ? row.context : [];
  return list
    .filter((c): c is Chip => Boolean(c) && typeof (c as { k?: unknown }).k === "string")
    .map((c) => (c.k === "topic" ? { ...c, q: "" } : c))
    .slice(0, MAX_CHIPS);
}

/** A chat's messages, oldest first (the last 200). */
export async function chatMessages(chat: string): Promise<MessageRow[]> {
  const { data, error } = await client()
    .from("study_doctor_messages")
    .select("id, role, mode, body, question_id, meta, created_at")
    .eq("chat_id", chat)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) fail(error);
  return ((data ?? []) as MessageRow[]).reverse();
}

export async function pinChat(chat: string, pinned: boolean): Promise<void> {
  const { error } = await client().rpc("study_doctor_pin", { p_chat: chat, p_pinned: pinned });
  if (error) fail(error);
}

/** Deletes the chat and its messages at once (the owner's RLS). */
export async function deleteChat(chat: string): Promise<void> {
  const { error } = await client().from("study_doctor_chats").delete().eq("id", chat);
  if (error) fail(error);
}

/* ── Prefs and memory ── */

export type Prefs = { mode: Mode | null; level: Level | null; memory_on: boolean };

export async function getPrefs(group: string): Promise<Prefs> {
  const { data, error } = await client().from("study_doctor_prefs").select("mode, level, memory_on").eq("group_id", group).maybeSingle();
  if (error) fail(error);
  const p = data as Partial<Prefs> | null;
  return { mode: p?.mode ?? null, level: p?.level ?? null, memory_on: p?.memory_on !== false };
}

/** Remembers the mode, the level, or the memory's switch (null: unchanged). */
export async function setPrefs(group: string, p: { mode?: Mode; level?: Level; memory?: boolean }): Promise<void> {
  const { error } = await client().rpc("study_doctor_prefs_set", { p_group: group, p_mode: p.mode ?? null, p_level: p.level ?? null, p_memory: p.memory ?? null });
  if (error) fail(error);
}

export type MemoryItem = { item: string; kind: "mode" | "level" | "topic" | "exam"; value: string; source: "picked" | "practice" | "plan" };

export async function getMemory(group: string): Promise<MemoryItem[]> {
  const { data, error } = await client().rpc("study_doctor_memory", { p_group: group });
  if (error) fail(error);
  return (data ?? []) as MemoryItem[];
}

/** Removes one item ("*": all of them). */
export async function forget(group: string, item: string): Promise<void> {
  const { error } = await client().rpc("study_doctor_forget", { p_group: group, p_item: item });
  if (error) fail(error);
}

/* ── Questions in the chat ── */

/** A question as the chat shows it; its key only once they answered it. */
export type ChatQ = {
  id: string;
  /** The doctor's message that shows it. */
  msg: string;
  stem: string;
  vignette: string;
  options: string[];
  lecture: string | null;
  quick: boolean;
  /** How a bank question is answered (study_answer_question's mode). */
  mode: "lecture" | "mistakes" | null;
  /** After the answer: their choice, the key, and why. */
  done?: { choice: number; answer: number; correct: boolean; why: string };
};

type QuestionRow = {
  id: string;
  lecture_id: string | null;
  vignette: string | null;
  question: string;
  options: string[] | null;
  answered: boolean;
  choice: number | null;
  correct: boolean | null;
  answer: number | null;
  explanations: string[] | null;
  takeaway: string | null;
};

/** Bank questions by id (study_doctor_questions: the key only of the ones they answered, none held by a live quiz). */
export async function questionsById(group: string, ids: string[]): Promise<Map<string, QuestionRow>> {
  if (!ids.length) return new Map();
  const { data, error } = await client().rpc("study_doctor_questions", { p_group: group, p_ids: ids.slice(0, 30) });
  if (error) fail(error);
  return new Map(((data ?? []) as QuestionRow[]).map((r) => [r.id, r]));
}

/** Why the key is the key: the key's own explanation and "מה לזכור". */
const whyOf = (r: Pick<QuestionRow, "answer" | "explanations" | "takeaway">): string =>
  [r.answer !== null ? (r.explanations?.[r.answer] ?? "").trim() : "", (r.takeaway ?? "").trim()].filter(Boolean).join("\n\n");

/** A bank question's answer, through study_answer_question (practice and mistakes count it). */
export async function answerBank(q: ChatQ, choice: number, ms: number): Promise<ChatQ["done"]> {
  const { data, error } = await client().rpc("study_answer_question", {
    p_question: q.id,
    p_choice: choice,
    p_mode: q.mode ?? "lecture",
    p_ms: Math.max(0, Math.min(3_600_000, Math.round(ms))),
    p_confidence: null,
  });
  if (error) fail(error);
  const row = (Array.isArray(data) ? data[0] : data) as { answer: number; explanations: string[] | null; takeaway: string | null; correct: boolean } | undefined;
  if (!row) throw new Error("question not found");
  const answer = Number(row.answer);
  return { choice, answer, correct: Boolean(row.correct), why: whyOf({ answer, explanations: row.explanations, takeaway: row.takeaway }) };
}

/** A quick question's answer (study_doctor_quick_answer: its key comes back only now). */
export async function answerQuick(msg: string, choice: number): Promise<ChatQ["done"]> {
  const { data, error } = await client().rpc("study_doctor_quick_answer", { p_message: msg, p_choice: choice });
  if (error) fail(error);
  const r = (Array.isArray(data) ? data[0] : data) as { answer: number; correct: boolean; why: string | null; choice: number } | undefined;
  if (!r) throw new Error("message not found");
  return { choice: Number(r.choice), answer: Number(r.answer), correct: Boolean(r.correct), why: (r.why ?? "").trim() };
}

/** A quick question's answer when they already gave one, else null ('bad choice': not answered). */
async function quickDone(msg: string): Promise<ChatQ["done"] | null> {
  const { data, error } = await client().rpc("study_doctor_quick_answer", { p_message: msg, p_choice: null });
  if (error) return null;
  const r = (Array.isArray(data) ? data[0] : data) as { answer: number; correct: boolean; why: string | null; choice: number } | undefined;
  return r ? { choice: Number(r.choice), answer: Number(r.answer), correct: Boolean(r.correct), why: (r.why ?? "").trim() } : null;
}

/** The questions of a chat read back: the bank's through study_doctor_questions, the quick ones from their message. */
export async function chatQuestions(group: string, rows: MessageRow[]): Promise<Map<string, ChatQ>> {
  const out = new Map<string, ChatQ>();
  const bank = rows.filter((m) => m.role === "doctor" && m.meta?.q?.id);
  const byId = await questionsById(group, [...new Set(bank.map((m) => m.meta!.q!.id))]).catch(() => new Map<string, QuestionRow>());
  for (const m of bank) {
    const r = byId.get(m.meta!.q!.id);
    if (!r) continue;
    out.set(m.id, {
      id: r.id,
      msg: m.id,
      stem: r.question,
      vignette: r.vignette ?? "",
      options: r.options ?? [],
      lecture: r.lecture_id,
      quick: false,
      mode: m.meta!.q!.mode,
      done: r.answered && r.choice !== null && r.answer !== null ? { choice: r.choice, answer: r.answer, correct: r.choice === r.answer, why: whyOf(r) } : undefined,
    });
  }
  for (const m of rows) {
    const quick = m.role === "doctor" ? m.meta?.quick : undefined;
    if (!quick) continue;
    const done = await quickDone(m.id);
    out.set(m.id, { id: m.id, msg: m.id, stem: quick.stem, vignette: "", options: quick.options, lecture: null, quick: true, mode: null, done: done ?? undefined });
  }
  return out;
}

/* ── The day's line ── */

/** Messages left today, or null when they are not counted (DAILY null). */
export async function chatsLeft(group: string): Promise<number | null> {
  if (DAILY === null) return null;
  const { data, error } = await client().rpc("study_my_uses_today", { p_group: group, p_kind: "chat", p_ref: "answer" });
  if (error) fail(error);
  return Math.max(0, DAILY - Number(data ?? 0));
}

/* ── The picker ── */

export type PickRow = { chip: Chip; label: string; sub?: string; tab: "lectures" | "topics" | "questions" | "files" };

type ExamRow = { id: string; title: string; kind: string | null; course: string | null };
type SetRow = { id: string; title: string };

/** What the picker offers: "הטעויות שלי", the lectures, a topic in each
 *  course, the questions they answered lately, the ready sets, and the exams
 *  and sheets once read (status ready). None held by an open live quiz
 *  (study_doctor_questions). */
export async function pickerRows(group: string): Promise<PickRow[]> {
  const db = client();
  const [lectures, courses, sets, exams, mistakes, recent] = await Promise.all([
    db.from("study_lectures").select("id, title, course").eq("group_id", group).is("deleted_at", null).order("created_at", { ascending: false }).limit(80),
    db.rpc("study_courses_of", { p_group: group }),
    db.from("study_qsets").select("id, title").eq("group_id", group).eq("state", "ready").is("deleted_at", null).order("created_at", { ascending: false }).limit(30),
    db.from("study_exams").select("id, title, kind, course").eq("group_id", group).eq("status", "ready").is("deleted_at", null).order("created_at", { ascending: false }).limit(30),
    db.rpc("study_my_mistakes", { p_group: group }),
    db.rpc("study_my_latest", { p_group: group }),
  ]);
  const rows: PickRow[] = [];
  const n = ((mistakes.data ?? []) as unknown[]).length;
  if (!mistakes.error && n) rows.push({ chip: { k: "mistakes" }, label: "הטעויות שלי", sub: countLabel(n), tab: "questions" });
  for (const l of (lectures.data ?? []) as Array<{ id: string; title: string; course: string }>) rows.push({ chip: { k: "lecture", id: l.id }, label: l.title, sub: l.course.trim() || undefined, tab: "lectures" });
  for (const c of (courses.data ?? []) as Array<{ id: string; name: string }>) rows.push({ chip: { k: "topic", course: c.id, q: "" }, label: `נושא בקורס: ${c.name}`, sub: "עד 12 פסקאות מהסיכומים, לפי השאלה", tab: "topics" });
  // Their latest answer per question (study_my_latest; the app never reads study_answers itself), the newest 20.
  const latest = ((recent.data ?? []) as Array<{ question_id: string; answered_at: string }>).sort((a, b) => b.answered_at.localeCompare(a.answered_at));
  const ids = latest.map((r) => r.question_id).slice(0, 20);
  const qs = await questionsById(group, ids).catch(() => new Map<string, QuestionRow>());
  for (const id of ids) {
    const q = qs.get(id);
    if (q) rows.push({ chip: { k: "question", id }, label: stemLabel(q.question), sub: q.correct === false ? "טעית בה" : q.answered ? "ענית עליה" : undefined, tab: "questions" });
  }
  for (const s of (sets.data ?? []) as SetRow[]) rows.push({ chip: { k: "set", id: s.id }, label: s.title, sub: "סט", tab: "files" });
  for (const e of (exams.data ?? []) as ExamRow[]) rows.push({ chip: { k: "exam", id: e.id }, label: e.title, sub: e.kind === "sheet" ? "דף תרגול" : "מבחן", tab: "files" });
  return rows;
}

/** "שאלה אחת", "7 שאלות". */
export const countLabel = (n: number): string => (n === 1 ? "שאלה אחת" : `${n} שאלות`);
/** A question's first words, for a chip or a row. */
export const stemLabel = (s: string): string => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > 60 ? `${t.slice(0, 57).trimEnd()}…` : t;
};

/** The chips' words before the server says them (its ctx line, as
 *  server/study/chat.ts words them, replaces them): a lecture's title, the
 *  course's name, a set's or an exam's title. */
export async function chipLabels(group: string, chips: readonly Chip[]): Promise<Map<string, string>> {
  const db = client();
  const lectureIds = [...new Set(chips.flatMap((c) => (c.k === "lecture" || c.k === "paragraph" || c.k === "slide" ? [c.id] : [])))];
  const [titles, courses, sets, exams, qs] = await Promise.all([
    lectureTitles(lectureIds).catch(() => ({}) as Record<string, string>),
    chips.some((c) => c.k === "topic") ? db.rpc("study_courses_of", { p_group: group }) : null,
    chips.some((c) => c.k === "set") ? db.from("study_qsets").select("id, title").in("id", chips.flatMap((c) => (c.k === "set" ? [c.id] : []))) : null,
    chips.some((c) => c.k === "exam") ? db.from("study_exams").select("id, title").in("id", chips.flatMap((c) => (c.k === "exam" ? [c.id] : []))) : null,
    questionsById(group, chips.flatMap((c) => (c.k === "question" ? [c.id] : []))).catch(() => new Map<string, QuestionRow>()),
  ]);
  const named = (res: { data: unknown } | null) => new Map(((res?.data ?? []) as Array<{ id: string; title?: string; name?: string }>).map((r) => [r.id, r.title ?? r.name ?? ""]));
  const course = named(courses);
  const set = named(sets);
  const exam = named(exams);
  const out = new Map<string, string>();
  for (const c of chips) out.set(chipKey(c), labelOf(c, { titles, course, set, exam, qs }));
  return out;
}

function labelOf(
  c: Chip,
  o: { titles: Record<string, string>; course: Map<string, string>; set: Map<string, string>; exam: Map<string, string>; qs: Map<string, QuestionRow> },
): string {
  switch (c.k) {
    case "lecture":
      return o.titles[c.id] || "ההרצאה";
    case "paragraph":
      return o.titles[c.id] ? `פסקה · ${o.titles[c.id]}` : "פסקה";
    case "slide":
      return o.titles[c.id] ? `${o.titles[c.id]} · שקף ${c.n}` : `שקף ${c.n}`;
    case "topic":
      return c.q ? `נושא: ${c.q}` : `הקורס: ${o.course.get(c.course) || "הקורס"}`;
    case "question": {
      const q = o.qs.get(c.id);
      return q ? `שאלה: ${stemLabel(q.question)}` : "שאלה";
    }
    case "questions":
      return countLabel(c.ids.length);
    case "set":
      return o.set.get(c.id) || "סט";
    case "exam": {
      const t = o.exam.get(c.id) || "מבחן";
      return c.no ? `${t} · שאלה ${c.no}` : t;
    }
    case "mistakes":
      return "הטעויות שלי";
  }
}

/* ── Citations ── */

export type Cite = { key: string; lecture: string; n: number; slide: number };
const MULTI = /\[הרצאה\s?(\d{1,2})\s?·\s?ש['׳]\s?(\d{1,4})(?:\s?[-–]\s?\d{1,4})?(?:\s?,\s?\d{1,4})*\]/g;

/** The sources of an answer about several lectures: each [הרצאה 2 · ש' 12]
 *  once, in order, with the lecture's id from the chat's numbering. */
export function cites(text: string, lectures: readonly NumberedLecture[]): Cite[] {
  const out: Cite[] = [];
  for (const m of text.matchAll(MULTI)) {
    const n = Number(m[1]);
    const slide = Number(m[2]);
    const l = lectures.find((x) => x.n === n);
    const key = `${n}:${slide}`;
    if (l && !out.some((c) => c.key === key)) out.push({ key, lecture: l.id, n, slide });
  }
  return out;
}

/** A citation [הרצאה 7 · ש׳ 14] never breaks across lines. */
export const keepCites = (a: string): string => a.replace(/\[הרצאה[^\]]{1,40}\]/g, (m) => m.replace(/ /g, " "));
