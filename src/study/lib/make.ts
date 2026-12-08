import { emptyFacts, addFacts, canStyle, MCQ_STYLES, weightOf, type PartFacts } from "../../../shared/study/forms";
import {
  coverageAfter,
  DEFAULT_STYLES,
  planRequest,
  plannedStyles,
  REQUEST_MAX,
  STYLES,
  type Difficulty,
  type Plan,
  type PlanAnswer,
  type PlanInputs,
  type Style,
} from "../../../shared/study/practice2";

/* ── "סט חדש" on the phone: the defaults, the preview and the rules (practice sets, slice A) ──
 *
 * The create screen asks action "plan" with `inputs: true` once per lecture
 * (on open and when the lecture changes, never on a size or type change: D13)
 * and computes everything else here, with the same shared planner the server
 * plans with (shared/study/practice2.ts): how many questions of which types,
 * the bank's coverage after the set, and the price on the button. The rules
 * that block the button (the monthly lines, the daily limit, a lecture that
 * is full or not written yet) are decided here too, from the same answer,
 * so the screen and its tests agree. Pure but for the device's memory of the
 * last size and types (`study-make:<user>`, every access in try/catch). */

/** The size control: 5 · 10 · 20, 10 by default; "מספר אחר" is 1-40. */
export const SIZES = [5, 10, 20] as const;
export const DEFAULT_SIZE = 10;
export const CUSTOM_MAX = REQUEST_MAX;
/** The lecture's limit of active questions (study_draft_keep's). */
export const BANK_MAX = 150;
/** Below this many dollars of headroom the preview says "נשאר מעט מהתקציב החודשי". */
export const LOW_USD = 3;
/** A set above this many dollars asks first (OD17). */
export const BIG_USD = 1;
/** Two batches' worst-case reservations in flight: a set needs its cost plus this much headroom. */
export const MARGIN_USD = 1;
/** "בבנק יש N שאלות שעוד לא נענו" from this many. */
export const FREE_MIN = 5;
/** The daily line shows when this many or fewer new sets are left today. */
export const DAILY_SHOW = 2;

/** What the member chose on the screen (the lecture is the route's). */
export type MakeChoices = {
  /** One of SIZES, or the custom number (1-40). */
  size: number;
  custom: boolean;
  difficulty: Difficulty;
  /** null: the lecture's defaults (the server's `defaults`, else DEFAULT_STYLES). */
  styles: Style[] | null;
  /** null: every part with points. */
  parts: number[] | null;
  focus: string;
  exampleText: string;
  exampleImage: boolean;
};

export const DEFAULT_CHOICES: MakeChoices = {
  size: DEFAULT_SIZE,
  custom: false,
  difficulty: "exam",
  styles: null,
  parts: null,
  focus: "",
  exampleText: "",
  exampleImage: false,
};

/* ── The device's memory: the last size and types (never the lecture's parts or the focus) ── */

export type Sticky = { size?: number; styles?: Style[] };
const stickyKey = (user: string) => `study-make:${user}`;

export function readSticky(user: string, storage: Pick<Storage, "getItem"> | null = safeStorage()): Sticky {
  try {
    const raw = storage?.getItem(stickyKey(user));
    const x = raw ? (JSON.parse(raw) as unknown) : null;
    if (!x || typeof x !== "object") return {};
    const o = x as Record<string, unknown>;
    const size = typeof o.size === "number" && Number.isInteger(o.size) && o.size >= 1 && o.size <= CUSTOM_MAX ? o.size : undefined;
    const styles = Array.isArray(o.styles) && o.styles.length && o.styles.every((s) => (STYLES as readonly unknown[]).includes(s)) ? (o.styles as Style[]) : undefined;
    return { ...(size ? { size } : {}), ...(styles ? { styles } : {}) };
  } catch {
    return {};
  }
}

export function writeSticky(user: string, s: Sticky, storage: Pick<Storage, "setItem" | "removeItem"> | null = safeStorage()): void {
  try {
    if (!s.size && !s.styles) storage?.removeItem(stickyKey(user));
    else storage?.setItem(stickyKey(user), JSON.stringify(s));
  } catch {
    // this device cannot keep it: the defaults next time
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The choices a screen opens with: the device's last size and types. */
export function initialChoices(sticky: Sticky): MakeChoices {
  const size = sticky.size ?? DEFAULT_SIZE;
  return { ...DEFAULT_CHOICES, size, custom: !(SIZES as readonly number[]).includes(size), styles: sticky.styles ?? null };
}

/* ── The lecture the screen opens on, without one in the route ── */

export type LectureLite = { id: string; title: string; course: string; status: string; created_at: string };

/** The last lecture the member marked read (study_reads), else the newest
 *  lecture whose summary is written, else the newest; null with none. */
export function defaultLecture(lectures: readonly LectureLite[], myReads: ReadonlyArray<{ lecture_id: string; read_at: string }>): string | null {
  const live = new Set(lectures.map((l) => l.id));
  const read = [...myReads].filter((r) => live.has(r.lecture_id)).sort((a, b) => Date.parse(b.read_at) - Date.parse(a.read_at))[0];
  if (read) return read.lecture_id;
  const newest = [...lectures].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return (newest.find((l) => l.status === "ready") ?? newest[0])?.id ?? null;
}

/** The lecture sheet's list: by course (lectures without one last), newest first in each, filtered by `q`. */
export function lectureGroups(lectures: readonly LectureLite[], q = ""): Array<{ course: string; lectures: LectureLite[] }> {
  const words = q.trim().toLowerCase();
  const by = new Map<string, LectureLite[]>();
  for (const l of [...lectures].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))) {
    if (words && !`${l.title} ${l.course}`.toLowerCase().includes(words)) continue;
    const k = l.course.trim();
    by.set(k, [...(by.get(k) ?? []), l]);
  }
  return [...by].sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "he"))).map(([course, ls]) => ({ course, lectures: ls }));
}

/* ── The types a lecture offers ── */

/** The styles this build offers: the question types only with their flag. */
export const shownStyles = (qtypes: boolean): readonly Style[] => (qtypes ? STYLES : STYLES.filter((s) => (MCQ_STYLES as readonly string[]).includes(s)));

/** The chosen parts' facts together (none known: null, every type offered). */
export function factsFor(answer: Pick<PlanAnswer, "facts">, parts: readonly number[]): PartFacts | null {
  if (!answer.facts) return null;
  return parts.reduce((a, p) => addFacts(a, answer.facts?.[String(p)] ?? emptyFacts()), emptyFacts());
}

/** The chips the screen shows: the build's styles the chosen parts can have
 *  (a label item may fall back to a picture question). */
export function offeredStyles(qtypes: boolean, facts: PartFacts | null): Style[] {
  return shownStyles(qtypes).filter((s) => !facts || canStyle(s, facts) || (s === "label" && canStyle("image", facts)));
}

/** The lecture's default types: the server's for the chosen parts, else the approved four (offered only). */
export function defaultStyles(answer: Pick<PlanAnswer, "defaults">, offered: readonly Style[]): Style[] {
  const from = (answer.defaults?.length ? answer.defaults : DEFAULT_STYLES).filter((s) => offered.includes(s));
  return from.length ? STYLES.filter((s) => from.includes(s)) : offered.slice(0, 4);
}

/** The types a set is written in, and where they come from ("ברירת מחדל" · "מהפעם הקודמת"). */
export function stylesOf(choices: Pick<MakeChoices, "styles">, answer: Pick<PlanAnswer, "defaults">, offered: readonly Style[]): { styles: Style[]; from: "default" | "last" } {
  const mine = choices.styles?.filter((s) => offered.includes(s)) ?? [];
  if (mine.length) return { styles: STYLES.filter((s) => mine.includes(s)), from: "last" };
  return { styles: defaultStyles(answer, offered), from: "default" };
}

/* ── The preview ── */

/** The preview's type groups, in this order: what the tiles and the legend show. */
export const TILE_GROUPS: ReadonlyArray<{ key: string; he: string; styles: readonly Style[] }> = [
  { key: "mcq", he: "אמריקאית", styles: ["mechanism", "drug_choice", "adverse_contra", "compare", "not_true"] },
  { key: "case", he: "מקרה", styles: ["case", "steps"] },
  { key: "table", he: "טבלה", styles: ["blank_table"] },
  { key: "picture", he: "תמונה", styles: ["image", "label"] },
  { key: "tf", he: "נכון/לא נכון", styles: ["tf"] },
  { key: "match", he: "התאמה", styles: ["match"] },
  { key: "order", he: "סידור", styles: ["order"] },
];

export type Preview = {
  plan: Plan;
  /** Questions the set writes. */
  total: number;
  /** Per type group with any: "6 אמריקאית · 3 מקרה". */
  groups: Array<{ key: string; he: string; n: number }>;
  cover: ReturnType<typeof coverageAfter>;
  /** The writing (weighted by type), the lecture's read when stale, the example's read. */
  usd: { questions: number; read: number; example: number; total: number };
  /** The parts the set takes (every part with points when none was chosen). */
  parts: number[];
  styles: Style[];
  stylesFrom: "default" | "last";
  /** No points read yet (all stale): the count and the price are the size's,
   *  planned once the generating screen has read the lecture. */
  estimated: boolean;
};

/** Rounded up to the cent, as the screens print a price. */
export const cents = (x: number): number => Math.ceil(Math.max(0, x) * 100 - 1e-9) / 100 || 0;

/** The parts with points, and the parts a set takes. */
export function partsOf(inputs: Pick<PlanInputs, "points">, chosen: readonly number[] | null, unread: readonly number[] = []): { all: number[]; chosen: number[] } {
  // A lecture never read has no points yet: its parts are the ones to be read (`unread`).
  const fromPoints = [...new Set(inputs.points.map((p) => p.part_idx))];
  const all = (fromPoints.length ? fromPoints : [...new Set(unread)]).sort((a, b) => a - b);
  const picked = chosen?.filter((p) => all.includes(p)) ?? [];
  return { all, chosen: picked.length ? picked : all };
}

/** The set the choices make, computed on the phone as the server will plan it
 *  (custom level, `size` questions, fresh first) with its price. */
/** The parts a lecture's points will come from: those with points, and those still to be read. */
export const partIdxsOf = (answer: { parts?: PlanAnswer["parts"]; points: Pick<PlanAnswer["points"], "stale"> }): number[] =>
  (answer.parts ?? []).filter((p) => p.points > 0 || answer.points.stale.includes(p.part_idx)).map((p) => p.part_idx);

export function previewOf(
  answer: Pick<PlanAnswer, "facts" | "defaults" | "points"> & { parts?: PlanAnswer["parts"] },
  inputs: PlanInputs,
  choices: MakeChoices,
  qtypes: boolean,
  /** Files with weights (phase 1C): the chosen files' boost per point (boostOf), as the server plans it. */
  boost?: ReadonlyMap<string, number>,
): Preview {
  const parts = partsOf(inputs, choices.parts, partIdxsOf(answer));
  const facts = factsFor(answer, parts.chosen);
  const offered = offeredStyles(qtypes, facts);
  const { styles, from } = stylesOf(choices, answer, offered);
  const partFacts = answer.facts ? new Map(Object.entries(answer.facts).map(([k, v]) => [Number(k), v])) : undefined;
  const plan = planRequest({
    points: inputs.points,
    level: "custom",
    count: Math.max(1, Math.min(CUSTOM_MAX, Math.round(choices.size) || 1)),
    parts: parts.chosen,
    styles,
    partFacts,
    covered: inputs.covered,
    boost,
  });
  const counts = new Map<Style, number>();
  for (const s of plannedStyles(plan)) counts.set(s, (counts.get(s) ?? 0) + 1);
  const groups = TILE_GROUPS.map((g) => ({ key: g.key, he: g.he, n: g.styles.reduce((n, s) => n + (counts.get(s) ?? 0), 0) })).filter((g) => g.n > 0);
  const size = Math.max(1, Math.min(CUSTOM_MAX, Math.round(choices.size) || 1));
  const estimated = plan.total === 0 && answer.points.stale.length > 0;
  const questions = cents((estimated ? size : weightOf(plannedStyles(plan))) * inputs.perQuestionUsd);
  const read = answer.points.stale.length ? cents(inputs.readUsd) : 0;
  const example = choices.exampleText.trim() || choices.exampleImage ? cents(inputs.styleUsd) : 0;
  return {
    plan,
    total: estimated ? size : plan.total,
    groups,
    cover: coverageAfter(inputs.points, inputs.covered, plan),
    usd: { questions, read, example, total: cents(questions + read + example) },
    parts: parts.chosen,
    styles,
    stylesFrom: from,
    estimated,
  };
}

/* ── What blocks the button, and the lines under the preview ── */

export type Block = "notReady" | "full" | "cap" | "capMine" | "line" | "daily" | "tooBig" | "noTypes" | "noPoints" | "off";

/** The smallest headroom known (USD), or null when none is. */
export function smallestHeadroom(h: PlanInputs["headroom"]): number | null {
  const known = [h.group80, h.member40, h.line].filter((x): x is number => typeof x === "number");
  return known.length ? Math.min(...known) : null;
}

/** Why the button is off, first reason first, or null. A line already
 *  reached says so; a set too big for what is left says to make a smaller
 *  one (smaller sizes stay on). */
export function blockOf(answer: Pick<PlanAnswer, "parts" | "points">, inputs: PlanInputs, preview: Pick<Preview, "total" | "styles" | "usd">): Block | null {
  const written = answer.parts.some((p) => p.summary === "ready");
  if (!written) return "notReady";
  if (inputs.active >= BANK_MAX) return "full";
  const h = inputs.headroom;
  if (h.group80 !== null && h.group80 <= 0) return "cap";
  if (h.member40 !== null && h.member40 <= 0) return "capMine";
  if (h.line !== null && h.line <= 0) return "line";
  if (inputs.dailyLeft !== null && inputs.dailyLeft <= 0) return "daily";
  const room = smallestHeadroom(h);
  if (room !== null && room < preview.usd.total + MARGIN_USD) return "tooBig";
  if (!preview.styles.length) return "noTypes";
  // Points still to read: the generating screen reads them first, then plans.
  if (preview.total === 0 && !answer.points.stale.length) return "noPoints";
  return null;
}

/** The quiet lines under the preview: little headroom left, sets left today. */
export function notesOf(inputs: PlanInputs): { low: boolean; dailyLeft: number | null } {
  const room = smallestHeadroom(inputs.headroom);
  const d = inputs.dailyLeft;
  return { low: room !== null && room < LOW_USD, dailyLeft: d !== null && d > 0 && d <= DAILY_SHOW ? d : null };
}

/** The size a 402 or a refusal of "create" maps to (the screen's words for it), or null for another code. */
export function blockOfCode(code: string): Block | null {
  switch (code) {
    case "budget":
    case "reserve":
      return "cap";
    case "member_share":
      return "capMine";
    case "sets_line":
      return "line";
    case "daily_limit":
      return "daily";
    case "too_big":
      return "tooBig";
    case "off":
      return "off";
    case "summary not ready":
      return "notReady";
    case "lecture full":
    case "bank full":
      return "full";
    default:
      return null;
  }
}

/** The bank's free questions are worth a link from this many. */
export const freeWorthIt = (free: number | null): boolean => free !== null && free >= FREE_MIN;

/** A set above $1 asks first (OD17). */
export const isBig = (usd: number): boolean => usd > BIG_USD;

/* ── The one tap (practice first, slice 1): ״ליצור 5 שאלות״ on a card arms
 *  this screen for its lecture and its price (never shown); the screen asks
 *  the plan again and creates at once only when nothing blocks, the set is
 *  not big, and the fresh price is at most the tapped one. Kept in this
 *  page's memory for 60 s; the first take consumes it (whatever its
 *  lecture), so a reload, a second mount or a later visit never creates. ── */

export const ONE_TAP_MS = 60_000;
let armed: { lecture: string; usd: number; at: number } | null = null;

export function armOneTap(lectureId: string, usd: number, now = Date.now()): void {
  armed = { lecture: lectureId, usd, at: now };
}

/** The tapped price for this lecture, if armed in the last 60 s; null otherwise. */
export function takeOneTap(lectureId: string, now = Date.now()): number | null {
  const t = armed;
  armed = null;
  return t && t.lecture === lectureId && now - t.at >= 0 && now - t.at <= ONE_TAP_MS ? t.usd : null;
}

/* ── The keyboard (pointer: fine): ←/→ the size, Enter creates ── */

export type KeyTarget = { tag: string; type?: string; editable?: boolean; isButtonGo?: boolean; isBody?: boolean };

/** What a key does on the create screen: "smaller", "bigger", "go", or null.
 *  In a right-to-left row the sizes run from the right (5) to the left (20):
 *  ← is bigger. Nothing while focus is in a text or number field, a select
 *  or a text area; Enter creates only from the page's body or the button. */
export function keyAction(key: string, t: KeyTarget, mods: { alt?: boolean; ctrl?: boolean; meta?: boolean; shift?: boolean } = {}): "smaller" | "bigger" | "go" | null {
  if (mods.alt || mods.ctrl || mods.meta) return null;
  const tag = t.tag.toUpperCase();
  if (t.editable || tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && !["radio", "checkbox", "button"].includes((t.type ?? "text").toLowerCase()))) return null;
  if (key === "Enter") return t.isButtonGo || t.isBody ? "go" : null;
  if (tag === "BUTTON" && !t.isButtonGo && !t.isBody && key !== "ArrowLeft" && key !== "ArrowRight") return null;
  if (key === "ArrowLeft") return "bigger";
  if (key === "ArrowRight") return "smaller";
  return null;
}

/** The next size in the control (5 · 10 · 20), from a custom number to its nearest. */
export function stepSize(size: number, dir: "smaller" | "bigger"): number {
  if (dir === "bigger") return SIZES.find((s) => s > size) ?? SIZES[SIZES.length - 1];
  return [...SIZES].reverse().find((s) => s < size) ?? SIZES[0];
}

/* ── The generating screen: "מפת הסט", a place per question ── */

export type TileBatch = { id: string; wanted: number; made: number; status: "pending" | "writing" | "ready" | "failed"; error?: string | null; attempts?: number };
export type TileDraft = { id: string; batch_id: string | null; status: string; check_state: string; series?: string | null; step?: number | null };

/** A draft that counts as a question ready to solve: pending or kept, the
 *  check passed or could not run; a staged case's later steps not counted. */
export const readyDraft = (d: TileDraft): boolean =>
  (d.status === "pending" || d.status === "kept") && (d.check_state === "ok" || d.check_state === "unchecked") && !(d.series && (d.step ?? 1) > 1);

/** The drafts as a screen shows them: those this phone's writing heard the
 *  server keep (section L's auto-keep, a "kept" line: LocalRequest.kept)
 *  are kept at once, before the database's own row arrives. A row the
 *  database already decided stays as it says. The same array when nothing
 *  changes, so a memo keeps its value. */
export function withKept<T extends { id: string; status: string; question_id?: string | null }>(drafts: T[], kept: Readonly<Record<string, string>>): T[] {
  let out: T[] | null = null;
  drafts.forEach((d, i) => {
    const q = d.status === "pending" ? kept[d.id] : undefined;
    if (!q) return;
    out ??= [...drafts];
    out[i] = { ...d, status: "kept", question_id: q } as T;
  });
  return out ?? drafts;
}

/** How many questions a keep added, from the draft ids it answered: a
 *  staged case's steps count once (its series), as the bank counts it. */
export function keptCount(ids: readonly string[], drafts: readonly Pick<TileDraft, "id" | "series">[]): number {
  const byId = new Map(drafts.map((d) => [d.id, d]));
  return new Set(ids.map((id) => byId.get(id)?.series ?? id)).size;
}

/** A place on the set's map while the set is made:
 *  - ready: the check solved it to the key, or it is in the set already;
 *  - failed: the check answered otherwise and its batch is over (a decision waits);
 *  - unchecked: the check never ran on it (a decision waits; "להתחיל לפתור" keeps it);
 *  - rewriting: the server rewrites it (failed while its batch is open), or a
 *    member's reword holds it;
 *  - checking, writing (the batch's next one, its writer alive), queued;
 *  - notwritten: its batch failed, the check rejected its question twice, or
 *    the batch ended short;
 *  - removed. */
export type SlotState = "ready" | "failed" | "unchecked" | "rewriting" | "checking" | "writing" | "queued" | "notwritten" | "removed";
export type TileState = SlotState;
export type SlotBatch = TileBatch & { updated_at?: string | null };
export type SlotDraft = TileDraft & { replaces?: string | null; lease_until?: string | null };
export type Slot = {
  /** Its number in the set, from 1, in batch order. */
  n: number;
  state: SlotState;
  batch: string;
  /** The draft in the place now (the newest wording of a rewritten one; a
   *  staged case's first step), or null before one is written. */
  draft: string | null;
  /** The check solved it to the key (a kept draft may be in the set unchecked). */
  checked: boolean;
  /** Why a place was not written: its batch failed, the check rejected its question, the batch ended short. */
  why: "failed" | "rejected" | "short" | null;
};

/** A writer that updated its batch within this long is still writing it (practice2.ts writable()). */
const WRITER_MS = 6 * 60_000;
const leasedAt = (d: SlotDraft, now: number) => Boolean(d.lease_until && Date.parse(d.lease_until) > now);

/** A written place's state: its draft's status and check, a staged case's
 *  steps together (a step failed, being checked or unchecked decides it). */
function placeState(d: SlotDraft, steps: readonly SlotDraft[], open: boolean, now: number): SlotState {
  if (d.status === "kept") return "ready";
  if (d.status === "removed") return "removed";
  // Its new wording is not read yet: it is being rewritten.
  if (d.status === "replaced") return "rewriting";
  const live = steps.filter((x) => x.status === "pending");
  if (live.some((x) => leasedAt(x, now))) return "rewriting";
  const checks = live.map((x) => x.check_state);
  // A staged case is never rewritten: a failed step rejects it whole, right after its check.
  if (checks.includes("failed")) return d.series ? (open ? "checking" : "failed") : open ? "rewriting" : "failed";
  if (checks.includes("checking")) return "checking";
  if (checks.includes("unchecked")) return "unchecked";
  return "ready";
}

/** The set's places in batch order, one per question its batches want (more
 *  when a batch made more): a rewrite takes its original's place (the drafts'
 *  `replaces`), a staged case is one place, a rejected question leaves its
 *  place to the batch (not written once the batch is over), and the places a
 *  batch has not written yet are being written (the next one, while its
 *  writer is alive) or wait their turn. */
export function slotsOf(batches: readonly SlotBatch[], drafts: readonly SlotDraft[], now = Date.now()): Slot[] {
  const out: Slot[] = [];
  for (const b of batches) {
    const own = drafts.filter((d) => d.batch_id === b.id);
    const open = b.status === "pending" || b.status === "writing";
    const series = new Map<string, SlotDraft[]>();
    for (const d of own) if (d.series) series.set(d.series, [...(series.get(d.series) ?? []), d]);
    const heads = own.filter((d) => !(d.series && (d.step ?? 1) > 1));
    const ids = new Set(heads.map((d) => d.id));
    const newer = new Map<string, SlotDraft>();
    for (const d of heads) if (d.replaces && ids.has(d.replaces)) newer.set(d.replaces, d);
    const places: Array<Omit<Slot, "n">> = [];
    let rejected = 0;
    for (const root of heads.filter((d) => !(d.replaces && ids.has(d.replaces)))) {
      let d = root;
      for (let k = 0; newer.has(d.id) && k < 50; k++) d = newer.get(d.id)!;
      if (d.status === "rejected") {
        rejected += 1;
        continue;
      }
      const steps = d.series ? (series.get(d.series) ?? [d]) : [d];
      const checked = steps.every((x) => x.check_state === "ok");
      places.push({ state: placeState(d, steps, open, now), batch: b.id, draft: d.id, checked, why: null });
    }
    const alive = b.status === "writing" && (!b.updated_at || now - Date.parse(b.updated_at) <= WRITER_MS);
    for (let i = places.length, first = true; i < b.wanted; i++) {
      const empty = { batch: b.id, draft: null, checked: false };
      if (b.status === "failed") places.push({ ...empty, state: "notwritten", why: "failed" });
      else if (b.status === "ready") {
        places.push({ ...empty, state: "notwritten", why: rejected > 0 ? "rejected" : "short" });
        rejected = Math.max(0, rejected - 1);
      } else {
        places.push({ ...empty, state: alive && first ? "writing" : "queued", why: null });
        first = false;
      }
    }
    for (const p of places) out.push({ ...p, n: out.length + 1 });
  }
  return out;
}

export type SlotCounts = Record<SlotState, number> & {
  /** Waiting for a decision: the check answered otherwise, or never ran. */
  decide: number;
  /** On the way: rewritten, checked, written or waiting their turn. */
  coming: number;
  /** "להתחיל לפתור (k)": what the keep-all takes (checked or unchecked) with what is in the set. */
  solvable: number;
  /** The set's size as the map counts it (removed ones are not in it). */
  total: number;
};

export function slotCounts(slots: readonly Pick<Slot, "state">[]): SlotCounts {
  const c = { ready: 0, failed: 0, unchecked: 0, rewriting: 0, checking: 0, writing: 0, queued: 0, notwritten: 0, removed: 0 } as Record<SlotState, number>;
  for (const s of slots) c[s.state] += 1;
  return {
    ...c,
    decide: c.failed + c.unchecked,
    coming: c.rewriting + c.checking + c.writing + c.queued,
    solvable: c.ready + c.unchecked,
    total: slots.length - c.removed,
  };
}

/** The tiles in batch order with their counts (slotsOf's): `failed` counts
 *  the places not written, `decide` the drafts waiting for a decision. */
export function tilesOf(
  batches: readonly SlotBatch[],
  drafts: readonly SlotDraft[],
  now = Date.now(),
): { tiles: TileState[]; ready: number; coming: number; failed: number; unchecked: number; decide: number; removed: number } {
  const slots = slotsOf(batches, drafts, now);
  const c = slotCounts(slots);
  return { tiles: slots.map((s) => s.state), ready: c.ready, coming: c.coming, failed: c.notwritten, unchecked: c.unchecked, decide: c.decide, removed: c.removed };
}

/** The live region's moments: the first ready question, each 25% step and
 *  the end; the step a count is at (−1 before the first). */
export function progressStep(ready: number, total: number): number {
  if (total <= 0 || ready <= 0) return -1;
  if (ready >= total) return 4;
  return Math.floor((4 * ready) / total);
}

/** The round's size for k questions (?n=: 5, 10, 20, or all of them). */
export const roundSize = (k: number): "5" | "10" | "20" | "all" => (k <= 5 ? "5" : k <= 10 ? "10" : k <= 20 ? "20" : "all");

/** The codes that stop a set for the budget, which "לנסות שוב" cannot help. */
export const BUDGET_CODES: ReadonlySet<string> = new Set(["budget", "reserve", "member_share", "daily_limit", "sets_line", "off"]);
