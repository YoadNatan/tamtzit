import type { Mem, Phase } from "../../../shared/study/fsrs";
import { postStudy, readLines } from "./api";
import {
  client,
  fail,
  type Card,
  type CardBatch,
  type CardEdit,
  type CardLine,
  type CardLite,
  type CardState,
  type CardTopic,
  type NewCard,
  type OutboxReview,
  type StateRow,
  type WireState,
} from "./cards";

/* ── Flashcards: the reads and writes of the lazy screens (WP1) ──
 * The deck, its rounds and history, the member's states and answers. Only
 * lazy screens and the libs they load import this module, so none of it is
 * in the entry; cards.ts keeps the types and what the entry needs, and must
 * never re-export from here. The bodies are cards.ts's as they were. */

const CARD_COLUMNS =
  "id, group_id, lecture_id, batch_id, source, part_idx, kind, front, back, extra, figure, slides, topic, aspect, version, created_by, created_at, updated_by, updated_at, deleted_at, deleted_by, anchor, quote, trap_key, stale_at, checked_by, checked_at, opens_at";
const BATCH_COLUMNS = "id, lecture_id, round, part_idx, heading, slide_from, slide_to, wanted, status, made, rejected, error, attempts, updated_at";
const EDIT_COLUMNS = "id, card_id, action, version, before, after, edited_by, edited_at";
const STATE_COLUMNS = "card_id, state, step, stability, difficulty, due, last_review, reps, lapses, suspended";

/** Every row of a query, a page at a time (PostgREST returns at most 1000). */
export async function pages<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message?: string } | null }>): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) fail(error);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < size) return out;
  }
}

export const chunks = <T>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/* ─────────────── the shared deck ─────────────── */

/** A lecture's cards, deleted ones included (K2 lists them under "נמחקו"), in deck order. */
export async function listCards(lectureId: string): Promise<Card[]> {
  return pages<Card>((from, to) =>
    client().from("study_cards").select(CARD_COLUMNS).eq("lecture_id", lectureId).order("part_idx").order("created_at").order("id").range(from, to),
  );
}

/** Cards by id (a review session's contents), 50 per request. */
export async function listCardsByIds(ids: string[]): Promise<Card[]> {
  const out: Card[] = [];
  for (const part of chunks([...new Set(ids)], 50)) {
    const { data, error } = await client().from("study_cards").select(CARD_COLUMNS).in("id", part);
    if (error) fail(error);
    out.push(...((data ?? []) as Card[]));
  }
  return out;
}

/** The group's active cards, light (for queues and counts). */
export async function listGroupCardsLite(groupId: string): Promise<CardLite[]> {
  return pages<CardLite>((from, to) =>
    client()
      .from("study_cards")
      .select("id, lecture_id, part_idx, created_at, deleted_at, source, created_by, stale_at")
      .eq("group_id", groupId)
      .is("deleted_at", null)
      .order("lecture_id")
      .order("part_idx")
      .order("created_at")
      .order("id")
      .range(from, to),
  );
}

/** A lecture's generation parts, every round. */
export async function listCardBatches(lectureId: string): Promise<CardBatch[]> {
  const { data, error } = await client().from("study_card_batches").select(BATCH_COLUMNS).eq("lecture_id", lectureId).order("round").order("part_idx");
  if (error) fail(error);
  return (data ?? []) as CardBatch[];
}

/** A card's history, newest first (K7). */
export async function listCardEdits(cardId: string): Promise<CardEdit[]> {
  const { data, error } = await client().from("study_card_edits").select(EDIT_COLUMNS).eq("card_id", cardId).order("edited_at", { ascending: false });
  if (error) fail(error);
  return (data ?? []) as CardEdit[];
}

/** Plans the lecture's next round, or returns the one still open (fresh: false). */
export async function planCardRound(lectureId: string): Promise<{ round: number; batches: number; wanted: number; fresh: boolean }> {
  const { data, error } = await client().rpc("study_card_round", { p_lecture: lectureId });
  if (error) fail(error);
  const row = (Array.isArray(data) ? data[0] : data) as { round: number; batches: number; wanted: number; fresh: boolean } | null;
  if (!row) throw new Error("no slides");
  return row;
}

/** Writes one part through op "cards": its lines as they arrive; a refusal
 *  before the stream (409 busy, 402 budget…) or after it (\0ERROR) throws
 *  Error(code). */
export async function runCardBatch(
  lectureId: string,
  batchId: string,
  on: { start(): void; card(c: CardLine): void; skip?(why: string): void },
): Promise<{ made: number; rejected: number; costUsd: number }> {
  const res = await postStudy("/api/study/ai", { op: "cards", lectureId, batchId });
  const done = { made: 0, rejected: 0, costUsd: 0 };
  await readLines(res, (line) => {
    const l = line as { t?: string; c?: CardLine; why?: string; made?: number; rejected?: number; costUsd?: number };
    if (l.t === "start") on.start();
    else if (l.t === "c" && l.c) on.card(l.c);
    else if (l.t === "skip") on.skip?.(String(l.why ?? ""));
    else if (l.t === "done") Object.assign(done, { made: Number(l.made ?? 0), rejected: Number(l.rejected ?? 0), costUsd: Number(l.costUsd ?? 0) });
  });
  return done;
}

/** "הוספת כרטיסייה": a member's own card. Returns its id. From a paragraph
 *  (C's end) it also carries the part, the paragraph and its first words. */
export async function addCard(lectureId: string, c: NewCard & { part?: number; para?: number; quote?: string }): Promise<string> {
  const { data, error } = await client().rpc("study_add_card", { p_lecture: lectureId, p_card: c });
  if (error) fail(error);
  return String(data);
}

/** Fixes a card for the group; `version` is the one the member edited
 *  ("conflict" when someone changed it meanwhile). Returns the new version. */
export async function editCard(id: string, version: number, patch: Partial<NewCard>): Promise<number> {
  const { data, error } = await client().rpc("study_edit_card", { p_card: id, p_version: version, p_new: patch });
  if (error) fail(error);
  return Number(data);
}

/** Deletes a card for the group (soft), or restores it. */
export async function deleteCard(id: string, del: boolean): Promise<void> {
  const { error } = await client().rpc("study_delete_card", { p_card: id, p_delete: del });
  if (error) fail(error);
}

/** Puts back the text a card had before one edit. Returns the new version. */
export async function revertCardEdit(editId: string): Promise<number> {
  const { data, error } = await client().rpc("study_revert_card", { p_edit: editId });
  if (error) fail(error);
  return Number(data);
}

/* ─────────────── the member's own (private) ─────────────── */

export const fromRow = (r: StateRow): CardState => ({
  card_id: r.card_id,
  state: Math.max(0, Math.min(3, Number(r.state))) as Phase,
  step: Number(r.step),
  stability: Number(r.stability),
  difficulty: Number(r.difficulty),
  due: r.due ? Date.parse(r.due) : 0,
  lastReview: r.last_review ? Date.parse(r.last_review) : null,
  reps: Number(r.reps),
  lapses: Number(r.lapses),
  suspended: Boolean(r.suspended),
});

/** The member's memory of every card they have studied (their own rows only:
 *  RLS), a page at a time: one request where a list of ids would take many. */
export async function myStatesAll(): Promise<Map<string, CardState>> {
  const rows = await pages<StateRow>((from, to) => client().from("study_card_states").select(STATE_COLUMNS).order("card_id").range(from, to));
  return new Map(rows.map((r) => [r.card_id, fromRow(r)]));
}

/** The member's memory of these cards (their own rows only: RLS). */
export async function myStates(cardIds: string[]): Promise<Map<string, CardState>> {
  const out = new Map<string, CardState>();
  for (const part of chunks([...new Set(cardIds)], 50)) {
    const { data, error } = await client().from("study_card_states").select(STATE_COLUMNS).in("card_id", part);
    if (error) fail(error);
    for (const r of (data ?? []) as StateRow[]) out.set(r.card_id, fromRow(r));
  }
  return out;
}

/** A state as study_card_review takes it (WireState). */
export const toWire = (m: Mem): WireState => ({ state: m.state, step: m.step, stability: m.stability, difficulty: m.difficulty, due: new Date(m.due).toISOString(), lapses: m.lapses });

/** Records one answer: "ok", or "dup" when the database has it already. */
export async function sendReview(r: OutboxReview): Promise<"ok" | "dup"> {
  const { data, error } = await client().rpc("study_card_review", {
    p_review: r.id,
    p_card: r.card,
    p_rating: r.rating,
    p_reviewed_at: new Date(r.at).toISOString(),
    p_ms: r.ms,
    p_prev_reps: r.prevReps,
    p_next: r.next,
  });
  if (error) fail(error);
  return data === "dup" ? "dup" : "ok";
}

/** Takes back the member's latest answer to a card. */
export async function undoReview(reviewId: string): Promise<void> {
  const { error } = await client().rpc("study_card_undo", { p_review: reviewId });
  if (error) fail(error);
}

/** "להסתיר ממני" / "להציג שוב": this member's reviews only. */
export async function hideCard(id: string, hide: boolean): Promise<void> {
  const { error } = await client().rpc("study_card_hide", { p_card: id, p_hide: hide });
  if (error) fail(error);
}

/** "להתחיל מחדש": the member's states for the lecture go (the log stays). */
export async function resetLecture(lectureId: string): Promise<number> {
  const { data, error } = await client().rpc("study_card_reset", { p_lecture: lectureId });
  if (error) fail(error);
  return Number(data ?? 0);
}

/** Weak points per lecture, topic and aspect (for progress, item 7). */
export async function myCardTopics(groupId: string): Promise<CardTopic[]> {
  const { data, error } = await client().rpc("study_my_card_topics", { p_group: groupId });
  if (error) fail(error);
  return (data ?? []) as CardTopic[];
}
