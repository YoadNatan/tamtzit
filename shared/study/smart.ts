/* ── ״תרגול חכם״ (package B; docs/study/smart.md): the member's next questions ──
 *
 * Pure. Section P 3's study_my_smart gives the facts, the member's own: each
 * eligible question's pool and rank (due again, from a weak topic, new in
 * the bank; with a lecture's part, the part's questions as due, new or the
 * rest), its last study day, last outcome and streak, and its topic's
 * numbers (readiness's evidence: the first answer per question per study
 * day, 28 days). This module chooses the session (compose), says why each
 * question comes (whyOf), the card's mix line, the end's line per topic,
 * the questions Today's queue already holds (skipOf), and the order of
 * ״הנושאים שלך״. The words follow COPY.md: no gendered singular address,
 * digits, ״ · ״ between facets. */

import { dayOfDate } from "./day.js";
import { READINESS_MIN } from "./meters.js";
import { CASE_SECONDS, REVIEW_SECONDS, type QueueItem } from "./today.js";

/** A row of study_my_smart (dates are study days, YYYY-MM-DD). */
export type SmartRow = {
  question_id: string;
  lecture_id: string;
  part_idx: number;
  /** The part's heading (study_sections.title), the topic's name. */
  heading: string;
  kind: string;
  series: string | null;
  step: number | null;
  pool: Pool;
  rank: number;
  last_day: string | null;
  last_right: boolean | null;
  /** Right study days in a row since the last wrong one (0 when the last was wrong, or never answered). */
  streak: number;
  due_day: string | null;
  /** The topic's answers and right ones in 28 days (study_my_readiness), 0 without any. */
  topic_n: number;
  topic_r: number;
};
export type Pool = "due" | "weak" | "new" | "rest";

/** One question of a session as chosen, with what its chip says. */
export type SmartPick = {
  id: string;
  lecture_id: string;
  part_idx: number;
  heading: string;
  pool: Pool;
  /** The reason chip (״טעית בה אתמול״, ״חוזרת אחרי 7 ימים״, ״נושא חלש: …״, ״חדשה בבנק״), or "". */
  why: string;
  streak: number;
  /** Its topic is weak (n ≥ 3 and under 70% right). */
  weak: boolean;
  case: boolean;
  series: string | null;
  step: number | null;
  /** Files with weights (phase 1C): its topic is one the course's files ask
   *  about most ("exam": a past exam among them, ״נושא ממבחן״; "sheet": only
   *  practice files, ״נושא מקובץ תרגול״). Absent otherwise. */
  hot?: "exam" | "sheet";
};

/* ── The session's size: 5 · 10 · 20 questions, per device ── */
export const SIZES = [5, 10, 20] as const;
export type Size = (typeof SIZES)[number];
export const DEFAULT_SIZE: Size = 10;
export const SIZE_KEY = "study-smart-size";
export const asSize = (v: unknown): Size => ((SIZES as readonly number[]).includes(Number(v)) ? (Number(v) as Size) : DEFAULT_SIZE);

/** study_private.smart_gap: a question right on k study days in a row comes back 3, 7, 14, then 30 days later. */
export const GAPS = [3, 7, 14, 30] as const;
export const gap = (k: number): number => GAPS[Math.min(GAPS.length, Math.max(1, Math.floor(k))) - 1];

/** A weak topic: at least 3 answers in 28 days and under 70% right (SQL's `r * 10 < n * 7`). */
export const WEAK_MIN = 3;
export const isWeak = (n: number, r: number): boolean => n >= WEAK_MIN && r * 10 < n * 7;

/** A topic's key: its lecture and part. */
export const topicOf = (r: { lecture_id: string; part_idx: number }): string => `${r.lecture_id}:${r.part_idx}`;

/** A heading cut at a word for a chip (never by CSS: an ellipsis in a right-to-left line cuts a Latin name's start). */
export function cutHeading(text: string, max = 24): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trim()}…`;
}

/** "אתמול", "לפני יומיים", "לפני {d} ימים". */
const ago = (d: number): string => (d <= 1 ? "אתמול" : d === 2 ? "לפני יומיים" : `לפני ${d} ימים`);

/* ── Files with weights (phase 1C, docs/study/weights.md): exam topics ── */

/** A hot exam topic's question answered right comes back sooner: 2, 5, 10, then 21 days. */
export const EXAM_GAPS = [2, 5, 10, 21] as const;
export const examGap = (k: number): number => EXAM_GAPS[Math.min(EXAM_GAPS.length, Math.max(1, Math.floor(k))) - 1];
/** The hot topics: the 3 the course's files ask about most, each asked by at least 2 questions. */
export const HOT_MAX = 3;
export const HOT_MIN_ITEMS = 2;
/** A row of study_exam_heat: how much the course's read files ask about a lecture's part. */
export type HeatRow = { lecture_id: string; part_idx: number; items: number; heat: number; exam: boolean };
/** The chip of a hot topic's question. */
export const HOT_HE: Record<NonNullable<SmartPick["hot"]>, string> = { exam: "נושא ממבחן", sheet: "נושא מקובץ תרגול" };

/** The hot topics (topicOf keys), hottest first: heat descending, then the topic's key. */
export function hotTopics(heat: readonly HeatRow[]): Map<string, "exam" | "sheet"> {
  const list = heat
    .filter((h) => h.items >= HOT_MIN_ITEMS && h.heat > 0)
    .sort((a, b) => b.heat - a.heat || topicOf(a).localeCompare(topicOf(b)))
    .slice(0, HOT_MAX);
  return new Map(list.map((h) => [topicOf(h), h.exam ? "exam" : "sheet"]));
}

/** What compose takes for the hot topics: the topics, and their parts' own
 *  rows (study_my_smart for a lecture and its part), which bring their
 *  never-answered questions into the new pool and their early returns. */
export type Hot = { topics: ReadonlyMap<string, "exam" | "sheet">; rows?: readonly SmartRow[] };

/** Why a question comes: a mistake (when), a spaced return (its gap), a weak
 *  topic, new in the bank. In a part's session (״לתרגל״ on a topic) a
 *  question never answered is ״עוד לא ענית עליה״ and the rest have no chip. */
export function whyOf(r: Pick<SmartRow, "pool" | "last_day" | "last_right" | "streak" | "heading">, today: number, part = false): string {
  if (r.pool === "due" && r.last_day) {
    if (r.last_right === false) return `טעית בה ${ago(today - dayOfDate(r.last_day))}`;
    return `חוזרת אחרי ${gap(r.streak)} ימים`;
  }
  if (r.pool === "weak") return r.heading.trim() ? `נושא חלש: ${cutHeading(r.heading)}` : "נושא חלש";
  if (r.pool === "new") return part ? "עוד לא ענית עליה" : "חדשה בבנק";
  return "";
}

const pickOf = (r: SmartRow, today: number, part: boolean, hot?: "exam" | "sheet"): SmartPick => ({
  id: r.question_id,
  lecture_id: r.lecture_id,
  part_idx: r.part_idx,
  heading: r.heading,
  pool: r.pool,
  why: whyOf(r, today, part),
  streak: r.streak,
  weak: isWeak(r.topic_n, r.topic_r),
  case: r.kind === "case",
  series: r.series,
  step: r.step,
  ...(hot ? { hot } : {}),
});

/** A staged case's steps that were chosen together, in step order, where the first of them comes. */
function stepsTogether(items: SmartPick[]): SmartPick[] {
  const bySeries = new Map<string, SmartPick[]>();
  for (const p of items) if (p.series) bySeries.set(p.series, [...(bySeries.get(p.series) ?? []), p]);
  if (!bySeries.size) return items;
  for (const list of bySeries.values()) list.sort((a, b) => (a.step ?? 1) - (b.step ?? 1));
  const out: SmartPick[] = [];
  const done = new Set<string>();
  for (const p of items) {
    if (!p.series) out.push(p);
    else if (!done.has(p.series)) {
      done.add(p.series);
      out.push(...bySeries.get(p.series)!);
    }
  }
  return out;
}

const TIER: Record<Pool, number> = { due: 0, weak: 1, new: 2, rest: 3 };

/** ״תרגול חכם״'s session of `size` from study_my_smart's pools, Today's
 *  questions (`skip`) left out first:
 *  1. due again, in SQL's order (wrong-last first, then the most overdue), up to round(0.6 N);
 *  2. from weak topics, in SQL's order (round-robin, weakest topic first), up to floor(0.3 N);
 *  3. new in the bank, newest first, for the rest;
 *  4. still short: more due, then more weak; then the session is shorter (no filler).
 *  The picks then go by topic, topics in the order of their best pick (tier,
 *  then rank), one topic after another in turn; a staged case's chosen steps
 *  stay together in step order.
 *  With `hot` (files with weights, phase 1C): within each pool the hot
 *  topics' questions come first; their never-answered questions join the
 *  new pool; and one answered right comes back after EXAM_GAPS instead of
 *  GAPS, in the due pool's spare places only. Without it, as before. */
export function compose(rows: readonly SmartRow[], size: number, o: { today: number; skip?: ReadonlySet<string>; hot?: Hot }): SmartPick[] {
  const seen = new Set<string>();
  const hotOf = (r: Pick<SmartRow, "lecture_id" | "part_idx">) => o.hot?.topics.get(topicOf(r));
  const isHot = (r: SmartRow) => (hotOf(r) ? 1 : 0);
  // The hot parts' own rows: their never-answered questions as new, after the pools' own (rank).
  const known = new Set(rows.map((r) => r.question_id));
  const extra = (o.hot?.rows ?? []).filter((r) => hotOf(r) && !known.has(r.question_id));
  const all = [...rows, ...extra.filter((r) => r.last_day === null).map((r) => ({ ...r, pool: "new" as const, rank: 1e6 + r.rank }))];
  const pool = (p: Pool) =>
    all
      .filter((r) => r.pool === p && !o.skip?.has(r.question_id))
      .sort((a, b) => isHot(b) - isHot(a) || a.rank - b.rank)
      .filter((r) => !seen.has(r.question_id) && Boolean(seen.add(r.question_id)));
  const due = pool("due");
  const weak = pool("weak");
  const fresh = pool("new");
  const n = Math.max(0, Math.floor(size));
  const D = Math.round(0.6 * n);
  const W = Math.floor(0.3 * n);
  // A hot topic's question answered right, back after the shorter gap: only in the due pool's spare places.
  const early = (o.hot ? [...rows, ...extra] : [])
    .filter(
      (r) =>
        hotOf(r) &&
        r.pool !== "due" &&
        r.last_right === true &&
        r.last_day !== null &&
        r.streak >= 1 &&
        !o.skip?.has(r.question_id) &&
        !seen.has(r.question_id) &&
        o.today - dayOfDate(r.last_day) >= examGap(r.streak),
    )
    .sort((a, b) => o.today - dayOfDate(b.last_day!) - examGap(b.streak) - (o.today - dayOfDate(a.last_day!) - examGap(a.streak)) || a.rank - b.rank)
    .filter((r) => !seen.has(r.question_id) && Boolean(seen.add(r.question_id)))
    .map((r) => ({ ...r, pool: "due" as const, early: true }));
  const dueAll = [...due, ...early.slice(0, Math.max(0, D - due.length))];
  const picked = [...dueAll.slice(0, D), ...weak.slice(0, W)].slice(0, n);
  picked.push(...fresh.slice(0, n - picked.length));
  if (picked.length < n) picked.push(...dueAll.slice(D, D + n - picked.length));
  if (picked.length < n) picked.push(...weak.slice(W, W + n - picked.length));
  // By topic, round-robin; within a topic, by tier and rank.
  const byTier = [...picked].sort((a, b) => TIER[a.pool] - TIER[b.pool] || a.rank - b.rank);
  const topics = new Map<string, SmartRow[]>();
  for (const r of byTier) topics.set(topicOf(r), [...(topics.get(topicOf(r)) ?? []), r]);
  const queues = [...topics.values()];
  const out: SmartRow[] = [];
  while (queues.some((x) => x.length)) for (const x of queues) if (x.length) out.push(x.shift()!);
  return stepsTogether(
    out.map((r) => {
      const p = pickOf(r, o.today, false, hotOf(r));
      // An early return says its own gap (״חוזרת אחרי 5 ימים״).
      return "early" in r && r.early ? { ...p, why: `חוזרת אחרי ${examGap(r.streak)} ימים` } : p;
    }),
  );
}

/** A part's session (״לתרגל״ on a topic, s=n.<lecture>.<part>): every eligible question of the part in SQL's order. */
export function partPicks(rows: readonly SmartRow[], o: { today: number; skip?: ReadonlySet<string> }): SmartPick[] {
  return stepsTogether(
    [...rows]
      .filter((r) => !o.skip?.has(r.question_id))
      .sort((a, b) => a.rank - b.rank)
      .map((r) => pickOf(r, o.today, true)),
  );
}

/** The questions Today's queue already holds, cut or not (a quiz return and
 *  its question, the danger row's question and the one it asks, a battle's
 *  loot, a review row's key questions): the queue keeps them, so ״תרגול חכם״
 *  never asks one of them on the same day. */
export function skipOf(items: readonly Pick<QueueItem, "ref">[]): Set<string> {
  const out = new Set<string>();
  for (const it of items) {
    const ref = it.ref ?? {};
    for (const k of ["question", "ask"]) if (typeof ref[k] === "string" && ref[k]) out.add(ref[k] as string);
    if (Array.isArray(ref.ids)) for (const id of ref.ids) if (typeof id === "string" && id) out.add(id);
  }
  return out;
}

/** The estimate: 75 s a question, 120 s a case's step (today.ts's). */
export const secondsOf = (picks: readonly Pick<SmartPick, "case">[]): number => picks.reduce((s, p) => s + (p.case ? CASE_SECONDS : REVIEW_SECONDS), 0);

/** The card's line: ״תרגול חכם · 10 שאלות · 4 חוזרות · 3 מנושאים חלשים · 3 חדשות״, a part with none left out. */
export function mixLine(picks: readonly Pick<SmartPick, "pool" | "lecture_id" | "part_idx">[]): string {
  const n = picks.length;
  const due = picks.filter((p) => p.pool === "due").length;
  const weak = picks.filter((p) => p.pool === "weak");
  const fresh = picks.filter((p) => p.pool === "new").length;
  const oneTopic = new Set(weak.map(topicOf)).size === 1;
  const parts = ["תרגול חכם", n === 1 ? "שאלה אחת" : `${n} שאלות`];
  if (due) parts.push(due === 1 ? "אחת חוזרת" : `${due} חוזרות`);
  if (weak.length) parts.push(weak.length === 1 ? "אחת מנושא חלש" : `${weak.length} ${oneTopic ? "מנושא חלש" : "מנושאים חלשים"}`);
  if (fresh) parts.push(fresh === 1 ? "אחת חדשה" : `${fresh} חדשות`);
  return parts.join(" · ");
}

/** The end's line for one topic: its heading and the rest
 *  (״2 מתוך 3 · נושא חלש · טעות חוזרת מחר״). */
export type EndLine = { key: string; heading: string; rest: string };

/** The end, a line per topic in the order the session asked them: right out
 *  of asked; a weak topic says so; any wrong answer comes back the next
 *  study day (״טעות חוזרת מחר״ · ״{n} טעויות חוזרות מחר״); otherwise when
 *  the first of them comes back: the smallest gap(streak + 1), since none of
 *  them had an answer earlier that study day. */
export function endLines(picks: readonly SmartPick[], results: ReadonlyArray<{ id: string; correct: boolean }>): EndLine[] {
  const byId = new Map(picks.map((p) => [p.id, p]));
  const topics = new Map<string, { heading: string; weak: boolean; right: number; asked: number; gaps: number[] }>();
  for (const r of results) {
    const p = byId.get(r.id);
    if (!p) continue;
    const k = topicOf(p);
    const t = topics.get(k) ?? { heading: p.heading, weak: p.weak, right: 0, asked: 0, gaps: [] };
    t.asked += 1;
    if (r.correct) {
      t.right += 1;
      // A hot exam topic's question comes back after the shorter gap (files with weights).
      t.gaps.push(p.hot ? examGap(p.streak + 1) : gap(p.streak + 1));
    }
    topics.set(k, t);
  }
  return [...topics].map(([key, t]) => {
    const wrong = t.asked - t.right;
    const facets = [`${t.right} מתוך ${t.asked}`];
    if (t.weak) facets.push("נושא חלש");
    if (wrong) facets.push(wrong === 1 ? "טעות חוזרת מחר" : `${wrong} טעויות חוזרות מחר`);
    else facets.push(`${t.asked === 1 ? "חוזרת" : "חוזרות"} בעוד ${Math.min(...t.gaps)} ימים`);
    return { key, heading: t.heading, rest: facets.join(" · ") };
  });
}

/* ── ״הנושאים שלך״ (״ההתקדמות שלי״, readiness's rows) ── */

type TopicRow = { heading: string; answers: number; right_n: number; lo: number | null; hi: number | null };

/** Weakest first: the right share ascending; a topic under 3 answers last
 *  (more answers first); then more answers, then the heading. */
export function topicsOrder<T extends Pick<TopicRow, "heading" | "answers" | "right_n">>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => {
    const sa = a.answers >= WEAK_MIN;
    const sb = b.answers >= WEAK_MIN;
    if (sa !== sb) return sa ? -1 : 1;
    const share = sa ? a.right_n * b.answers - b.right_n * a.answers : 0;
    return share || b.answers - a.answers || a.heading.localeCompare(b.heading, "he");
  });
}

/** What a topic's row shows: the range from 20 answers (״55–75%״), the
 *  right ones from 3 (״3/7״), else how many answers (״2 תשובות״); the bar
 *  likewise (a range, the right share, the count toward 20). */
export function topicTile(r: TopicRow): { text: string; bar: { kind: "range"; lo: number; hi: number } | { kind: "share" | "count"; pct: number } } {
  if (r.answers >= READINESS_MIN && r.lo !== null && r.hi !== null) return { text: `${r.lo}–${r.hi}%`, bar: { kind: "range", lo: r.lo, hi: r.hi } };
  if (r.answers >= WEAK_MIN) return { text: `${r.right_n}/${r.answers}`, bar: { kind: "share", pct: Math.round((100 * r.right_n) / r.answers) } };
  return { text: r.answers === 1 ? "תשובה אחת" : `${r.answers} תשובות`, bar: { kind: "count", pct: Math.min(100, Math.round((100 * r.answers) / READINESS_MIN)) } };
}

/** The line under ״הנושאים שלך״ (readiness's meter follows it: the nearest topic to a range). */
export const TOPICS_NOTE = `חלש: פחות מ-70% נכונות, מ-${WEAK_MIN} תשובות.`;
