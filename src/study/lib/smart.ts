import { studyDay } from "../../../shared/study/day";
import { asSize, compose, DEFAULT_SIZE, hotTopics, partPicks, SIZE_KEY, skipOf, type HeatRow, type Hot, type Size, type SmartPick, type SmartRow } from "../../../shared/study/smart";
import type { QueueItem } from "../../../shared/study/today";
import { sb } from "./api";
import { flags } from "./flags";
import { loadHidden } from "./practiceSession";

/* ── ״תרגול חכם״'s data (package B; docs/study/smart.md) ──
 *
 * study_my_smart (section P 3): the member's own facts, never anyone
 * else's; shared/study/smart.ts chooses from them. The plan a session
 * started with (its questions, why each comes and what its end says) is
 * kept for the study day in sessionStorage, beside the person's sessions
 * (study-session:<user>:smart:<key>|<size>, forgotten with them on another
 * user's sign-in, §5.9), so a reload shows the same reasons; on another
 * day or device the session is chosen again. The size (5 · 10 · 20) is
 * kept per device (study-smart-size). Loaded only by the lazy chunks of
 * ״היום״'s card, the session and ״הנושאים שלך״. */

function client() {
  if (!sb) throw new Error("not-configured");
  return sb;
}
function fail(error: { message?: string }): never {
  throw error instanceof Error ? error : new Error(error.message || "unknown");
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (x: unknown) => Number(x ?? 0);

/** study_my_smart: the pools (or, with a lecture and its part, that part's questions), without `hidden`. */
export async function mySmart(groupId: string, o: { hidden?: Iterable<string>; lecture?: string; part?: number } = {}): Promise<SmartRow[]> {
  const hidden = [...new Set(o.hidden ?? [])].filter((x) => UUID.test(x));
  const { data, error } = await client().rpc("study_my_smart", {
    p_group: groupId,
    p_hidden: hidden.length ? hidden : null,
    p_lecture: o.lecture ?? null,
    p_part: o.lecture ? (o.part ?? 0) : null,
  });
  if (error) fail(error);
  return ((data ?? []) as SmartRow[]).map((r) => ({
    ...r,
    part_idx: num(r.part_idx),
    heading: r.heading ?? "",
    kind: r.kind ?? "mcq",
    series: r.series ?? null,
    step: r.step === null || r.step === undefined ? null : num(r.step),
    rank: num(r.rank),
    last_day: r.last_day ? String(r.last_day).slice(0, 10) : null,
    last_right: r.last_right ?? null,
    streak: num(r.streak),
    due_day: r.due_day ? String(r.due_day).slice(0, 10) : null,
    topic_n: num(r.topic_n),
    topic_r: num(r.topic_r),
  }));
}

/* ── The size, per device ── */
export function readSize(): Size {
  try {
    return asSize(localStorage.getItem(SIZE_KEY) ?? DEFAULT_SIZE);
  } catch {
    return DEFAULT_SIZE;
  }
}
export function saveSize(n: Size): void {
  try {
    localStorage.setItem(SIZE_KEY, String(n));
  } catch {
    /* private mode: the chips still work on this screen */
  }
}

/* ── The plan, for the study day ── */
export type SmartPlan = { v: 1; day: number; picks: SmartPick[] };
type R = { s?: string; n?: string };
const planKey = (user: string, r: R) => `study-session:${user}:smart:${r.s ?? ""}|${r.n ?? "10"}`;

export function savePlan(user: string, r: R, picks: SmartPick[], now = Date.now()): SmartPlan {
  const plan: SmartPlan = { v: 1, day: studyDay(now), picks };
  try {
    sessionStorage.setItem(planKey(user, r), JSON.stringify(plan));
  } catch {
    /* private mode: the reasons live on this screen only */
  }
  return plan;
}
/** The plan this session key started with today, or null (another day, another device, none). */
export function loadPlan(user: string, r: R, now = Date.now()): SmartPlan | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(planKey(user, r)) ?? "null") as SmartPlan | null;
    return p && p.v === 1 && p.day === studyDay(now) && Array.isArray(p.picks) ? p : null;
  } catch {
    return null;
  }
}

/** The questions Today's queue holds now (its sources, as ״היום״ loads them),
 *  for a session started without ״היום״'s card (a link, another device, ״עוד
 *  סבב״). A source that fails leaves nothing out: the server already leaves
 *  out the danger list's and ״בניסוח אחר״'s questions. */
async function todaySkip(groupId: string, userId: string): Promise<Set<string>> {
  const items: QueueItem[] = [];
  await Promise.all([
    import("./today").then(async (T) => items.push(...T.todayItems(await T.loadToday(groupId), null))).catch(() => undefined),
    flags.review ? import("./reviewRows").then(async (V) => items.push(...(await V.reviewToday(groupId, userId)))).catch(() => undefined) : null,
  ]);
  return skipOf(items);
}

/** ״היום״'s card: the pools without Today's questions and those hidden on this device. */
export async function smartPools(groupId: string, userId: string, skip: ReadonlySet<string>): Promise<SmartRow[]> {
  return mySmart(groupId, { hidden: [...loadHidden(userId), ...skip] });
}

/** A new plan for a session key: s.<group> (the pools, Today's questions
 *  left out) or n.<lecture>.<part> (the part's questions), kept for the day. */
export async function newPlan(o: { groupId: string; userId: string; r: R; lecture?: string; part?: number }): Promise<SmartPlan> {
  const today = studyDay(Date.now());
  const size = o.r.n === "all" ? Infinity : asSize(o.r.n);
  if (o.lecture) {
    const rows = await mySmart(o.groupId, { hidden: loadHidden(o.userId), lecture: o.lecture, part: o.part });
    const picks = partPicks(rows, { today });
    return savePlan(o.userId, o.r, Number.isFinite(size) ? picks.slice(0, size) : picks);
  }
  const skip = await todaySkip(o.groupId, o.userId);
  const rows = await smartPools(o.groupId, o.userId, skip);
  const hot = flags.weights ? await hotOf(o.groupId, o.userId, rows, skip) : undefined;
  return savePlan(o.userId, o.r, compose(rows, Number.isFinite(size) ? size : DEFAULT_SIZE, { today, skip, hot }));
}

/* ── Files with weights: exam topics sooner (section WT 1, docs/study/weights.md) ── */

/** study_exam_heat: how much the read files of each lecture's course ask about its parts (a high weight counts more). */
export async function examHeat(groupId: string, lectures: readonly string[]): Promise<HeatRow[]> {
  const list = [...new Set(lectures)].filter((x) => UUID.test(x)).slice(0, 60);
  if (!list.length) return [];
  const { data, error } = await client().rpc("study_exam_heat", { p_group: groupId, p_lectures: list });
  if (error) fail(error);
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    lecture_id: String(r.lecture_id ?? ""),
    part_idx: num(r.part_idx),
    items: num(r.items),
    heat: num(r.heat),
    exam: r.exam === true,
  }));
}

/** The hot topics of the pools' lectures, with their parts' questions not in the pools yet (at most 3 topics).
 *  Nothing hot when the heat fails: the session is the plain ״תרגול חכם״. */
async function hotOf(groupId: string, userId: string, rows: readonly SmartRow[], skip: ReadonlySet<string>): Promise<Hot | undefined> {
  try {
    const topics = hotTopics(await examHeat(groupId, rows.map((r) => r.lecture_id)));
    if (!topics.size) return undefined;
    const hidden = [...loadHidden(userId), ...skip];
    const extra = await Promise.all(
      [...topics.keys()].map((k) => {
        const [lecture, part] = k.split(":");
        return mySmart(groupId, { hidden, lecture, part: Number(part) }).catch(() => [] as SmartRow[]);
      }),
    );
    return { topics, rows: extra.flat() };
  } catch {
    return undefined;
  }
}
