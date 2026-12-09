import { useEffect, useState } from "react";
import type { BlockState, Ctx } from "../features/types";
import type { Section } from "./api";
import { listEdits, listProposals, watchCorrections, type Edit, type Proposal } from "./collab";
import { edOn, listHolds, listRevisions, watchFreeEdit, type Hold, type Revision } from "./freeEdit";

/* ── One lecture's corrections, shared by the reader's hook and the sheet ──
 * (package K; §12.3.K). Loaded lazily by features/collab.tsx when
 * VITE_STUDY_CORRECTIONS is on, so the entry chunk carries none of it. The
 * store loads a lecture's corrections and open proposals and keeps them live
 * (Realtime on study_edits and study_edit_proposals, debounced); every phone
 * part that reads them (the reader's chips, the "תיקון" tab, the reader's
 * "אישור בקול") shares one store per lecture, so nothing is fetched twice. A
 * correction that arrives while the lecture is open flashes its paragraph for
 * 2 s.
 *
 * With free editing (section ED, docs/study/free-edit.md; its flag and
 * health's ED ≥ 1) the store also holds the lecture's saves (study_revisions)
 * and who is editing where (study_edit_holds), live: the chips count
 * corrections and saves as one ("2 שינויים"), a paragraph another member
 * edits shows "בעריכה אצל {שם}", and a save flashes the blocks it wrote. */

export type Corrections = {
  edits: Edit[];
  proposals: Proposal[];
  /** Section ED is on (flag and database): the free edits below are live. */
  ed: boolean;
  revisions: Revision[];
  holds: Hold[];
  /** Paragraphs changed while the lecture was open: "part:anchor" → until. */
  flash: Record<string, number>;
  loaded: boolean;
};
type Store = { data: Corrections; subs: Set<() => void>; users: number; reload: () => Promise<void>; stop: () => void };
const stores = new Map<string, Store>();
const EMPTY: Corrections = { edits: [], proposals: [], ed: false, revisions: [], holds: [], flash: {}, loaded: false };

function openStore(lectureId: string): Store {
  const have = stores.get(lectureId);
  if (have) {
    have.users += 1;
    return have;
  }
  const s: Store = { data: EMPTY, subs: new Set(), users: 1, reload: async () => undefined, stop: () => undefined };
  const emit = () => s.subs.forEach((f) => f());
  let alive = true;
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lapse: ReturnType<typeof setTimeout> | undefined;
  let unwatchEd: (() => void) | undefined;
  s.reload = async () => {
    const mine = ++seq;
    const ed = await edOn().catch(() => false);
    const [edits, proposals, revisions, holds] = await Promise.all([
      listEdits(lectureId),
      listProposals(lectureId),
      ed ? listRevisions(lectureId).catch(() => s.data.revisions) : Promise.resolve([] as Revision[]),
      ed ? listHolds(lectureId).catch(() => [] as Hold[]) : Promise.resolve([] as Hold[]),
    ]);
    if (!alive || mine !== seq) return;
    if (ed && !unwatchEd) unwatchEd = watchFreeEdit(lectureId, later);
    const known = new Set([...s.data.edits.map((e) => e.id), ...s.data.revisions.map((r) => r.id)]);
    const flash = { ...s.data.flash };
    const until = Date.now() + 2000;
    if (s.data.loaded) {
      for (const e of edits) if (!known.has(e.id)) flash[`${e.part_idx}:${e.anchor}`] = until;
      for (const r of revisions) if (!known.has(r.id)) for (let k = 0; k < Math.max(1, r.blocks); k++) flash[`${r.part_idx}:${r.anchor + k}`] = until;
    }
    s.data = { edits, proposals, ed, revisions, holds, flash, loaded: true };
    emit();
    // A hold lapses by itself: draw the page again when the first one does.
    clearTimeout(lapse);
    const next = Math.min(...holds.map((h) => Date.parse(h.until)));
    if (Number.isFinite(next)) lapse = setTimeout(emit, Math.max(1000, next - Date.now() + 500));
    if (Object.keys(flash).length) {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const now = Date.now();
        s.data = { ...s.data, flash: Object.fromEntries(Object.entries(s.data.flash).filter(([, t]) => t > now)) };
        emit();
      }, 2100);
    }
  };
  let debounce: ReturnType<typeof setTimeout> | undefined;
  function later() {
    clearTimeout(debounce);
    debounce = setTimeout(() => void s.reload().catch(() => undefined), 250);
  }
  const unwatch = watchCorrections(lectureId, later);
  void s.reload().catch(() => undefined);
  s.stop = () => {
    alive = false;
    clearTimeout(timer);
    clearTimeout(debounce);
    clearTimeout(lapse);
    unwatch();
    unwatchEd?.();
  };
  stores.set(lectureId, s);
  return s;
}

function closeStore(lectureId: string) {
  const s = stores.get(lectureId);
  if (!s || --s.users > 0) return;
  s.stop();
  stores.delete(lectureId);
}

/** Opens (or joins) a lecture's store and calls `onChange` on each change; returns the unsubscribe. */
export function subscribe(lectureId: string, onChange: () => void): () => void {
  const s = openStore(lectureId);
  s.subs.add(onChange);
  onChange();
  return () => {
    s.subs.delete(onChange);
    closeStore(lectureId);
  };
}

/** A lecture's corrections now (empty and not loaded while nobody holds its store). */
export function current(lectureId: string): Corrections {
  return stores.get(lectureId)?.data ?? EMPTY;
}

/** Loads a lecture's corrections again (after this phone's own change). */
export function reload(lectureId: string): Promise<void> {
  return stores.get(lectureId)?.reload() ?? Promise.resolve();
}

/** A lecture's corrections, live, for the lazy screens (the "תיקון" tab). */
export function useCorrections(lectureId: string): Corrections & { reload: () => Promise<void> } {
  const [, tick] = useState(0);
  useEffect(() => subscribe(lectureId, () => tick((n) => n + 1)), [lectureId]);
  return { ...current(lectureId), reload: () => reload(lectureId) };
}

/** A paragraph's own saves (section ED): what wrote it or changed it, not a
 *  deletion of the block before it (that one sits on this anchor too). */
export const ownRevision = (r: Revision) => r.op !== "delete";

/** The paragraph's state on the page: corrections of the part's current
 *  generation, a proposal waiting for approval, the 2-s flash; with free
 *  editing, its saves counted with them ("שינוי", "2 שינויים"), "לערוך" for
 *  the action and "בעריכה אצל {שם}" while another member's hold lasts. */
export function blockStateOf(c: Corrections, s: Section, now: number, ctx?: Pick<Ctx, "userId" | "nameOf">): (anchor: number) => BlockState {
  const gen = s.gen ?? 0;
  const counts = new Map<number, number>();
  const add = (a: number) => counts.set(a, (counts.get(a) ?? 0) + 1);
  for (const e of c.edits) if (e.part_idx === s.idx && e.gen === gen && e.source_kind !== "undo" && !e.undo_of) add(e.anchor);
  if (c.ed) for (const r of c.revisions) if (r.part_idx === s.idx && r.gen === gen && ownRevision(r)) add(r.anchor);
  const pending = new Set(c.proposals.filter((p) => p.part_idx === s.idx && p.gen === gen && (p.state === "pending" || p.state === "disputed")).map((p) => p.anchor));
  const held = new Map<number, string>();
  if (c.ed)
    for (const h of c.holds)
      if (h.part_idx === s.idx && h.user_id !== ctx?.userId && Date.parse(h.until) > now) held.set(h.anchor, `בעריכה אצל ${ctx?.nameOf(h.user_id) || "מישהו מהקבוצה"}`);
  return (a) => {
    const st: BlockState = {};
    const n = counts.get(a);
    if (n) {
      st.edited = n;
      st.label = c.ed ? (n === 1 ? "שינוי" : `${n} שינויים`) : n === 1 ? "תיקון" : `${n} תיקונים`;
    }
    if (c.ed) st.act = "לערוך";
    if (pending.has(a)) st.pending = "תיקון ממתין לאישור";
    if (held.has(a)) st.pending = held.get(a);
    if ((c.flash[`${s.idx}:${a}`] ?? 0) > now) st.flash = true;
    return st;
  };
}
