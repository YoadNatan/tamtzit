import type { RealtimeChannel } from "@supabase/supabase-js";
import { sb } from "./api";
import { flags } from "./flags";
import { healthOnce } from "./personalCode";

/* ── Free editing: the data (section ED; docs/study/free-edit.md) ──
 *
 * The history of a lecture's saves (study_revisions), the soft holds behind
 * "בעריכה אצל {שם}" (study_edit_holds) and the two calls that write:
 * study_free_edit and study_edit_hold. Never imported by the entry chunk:
 * the corrections' store, the sheet's tab, the log and the version reader
 * import it inside their own lazy chunks. Every wrapper throws Error(code)
 * with the database's code; failText(code, "freeEdit") words it. */

function client() {
  if (!sb) throw new Error("not-configured");
  return sb;
}
function fail(error: { message?: string }): never {
  throw error instanceof Error ? error : new Error(error.message || "unknown");
}

/** Free editing shows only with its flag and on a database with section ED
 *  (health's schema, asked once a session): until part 19 has run, nothing
 *  new shows and the "תיקון" tab is as it was. */
let known: boolean | undefined;
export function edOn(): Promise<boolean> {
  if (!flags.freeEdit) return Promise.resolve(false);
  if (known !== undefined) return Promise.resolve(known);
  return healthOnce().then((h) => {
    const on = Number(h?.schema?.ED ?? 0) >= 1;
    if (h) known = on;
    return on;
  });
}
/** The answer, once known this session (undefined before). */
export const edKnown = () => known;

export type RevisionOp = "edit" | "add" | "delete" | "restore";
export type Revision = {
  id: string;
  lecture_id: string;
  part_idx: number;
  gen: number;
  rev: number;
  base_rev: number;
  /** The first block it wrote (a deletion: the block after the one deleted); 9999: nowhere. */
  anchor: number;
  op: RevisionOp;
  kind: string | null;
  before_text: string;
  after_text: string;
  replaced: number;
  blocks: number;
  note: string;
  checked: boolean;
  restore_of: string | null;
  restored_at: string | null;
  author_id: string | null;
  created_at: string;
};
const COLUMNS = "id, lecture_id, part_idx, gen, rev, base_rev, anchor, op, kind, before_text, after_text, replaced, blocks, note, checked, restore_of, restored_at, author_id, created_at";

/** Every save of a lecture, oldest first. */
export async function listRevisions(lectureId: string): Promise<Revision[]> {
  const { data, error } = await client().from("study_revisions").select(COLUMNS).eq("lecture_id", lectureId).order("created_at").limit(2000);
  if (error) fail(error);
  return (data ?? []) as Revision[];
}

export type Hold = { lecture_id: string; part_idx: number; anchor: number; user_id: string; until: string };

/** Who is editing which paragraph of a lecture now (holds not yet expired). */
export async function listHolds(lectureId: string): Promise<Hold[]> {
  const { data, error } = await client()
    .from("study_edit_holds")
    .select("lecture_id, part_idx, anchor, user_id, until")
    .eq("lecture_id", lectureId)
    .gt("until", new Date().toISOString());
  if (error) fail(error);
  return (data ?? []) as Hold[];
}

/** Live: a save or a hold on this lecture (the text itself comes through study_sections). */
export function watchFreeEdit(lectureId: string, onChange: () => void): () => void {
  if (!sb) return () => undefined;
  const ch: RealtimeChannel = sb
    .channel(`study-free-edit-${lectureId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "study_revisions", filter: `lecture_id=eq.${lectureId}` }, onChange)
    .on("postgres_changes", { event: "*", schema: "public", table: "study_edit_holds", filter: `lecture_id=eq.${lectureId}` }, onChange)
    .subscribe();
  return () => void sb?.removeChannel(ch);
}

export type FreeEditInput = {
  lectureId: string;
  part: number;
  anchor: number;
  op: "edit" | "add" | "delete";
  before: string;
  after: string;
  baseRev: number;
  baseGen: number;
  occurrence: number;
  note?: string;
  where?: "after" | "before";
  restoreOf?: string | null;
  check?: boolean;
  /** An edit of several blocks at once (a restore over what a save wrote). */
  span?: number;
};
export type FreeEditSaved = { revision_id: string; rev: number; gen: number; anchor: number; blocks: number };

/** A save: applied at once for the whole group. Errors: "edit conflict" (the
 *  part changed since the editor opened), "part rewritten", "bad block", … */
export async function saveFreeEdit(p: FreeEditInput): Promise<FreeEditSaved> {
  const { data, error } = await client().rpc("study_free_edit", {
    p_lecture: p.lectureId,
    p_part: p.part,
    p_anchor: p.anchor,
    p_op: p.op,
    p_before: p.before,
    p_after: p.after,
    p_base_rev: p.baseRev,
    p_base_gen: p.baseGen,
    p_occurrence: p.occurrence,
    p_note: p.note ?? "",
    p_where: p.where ?? "after",
    p_restore_of: p.restoreOf ?? null,
    p_check: p.check ?? false,
    p_span: p.span ?? 1,
  });
  if (error) fail(error);
  return data as FreeEditSaved;
}

/** "בעריכה אצל {שם}": this member's hold on a paragraph, renewed while the
 *  editor is open (it lapses 90 s after the last renewal); `on` false lets go. */
export async function holdBlock(lectureId: string, part: number, anchor: number, on = true): Promise<void> {
  const { error } = await client().rpc("study_edit_hold", { p_lecture: lectureId, p_part: part, p_anchor: anchor, p_on: on });
  if (error) fail(error);
}

/** Renew the hold this often while the editor is open. */
export const HOLD_RENEW_MS = 40_000;
