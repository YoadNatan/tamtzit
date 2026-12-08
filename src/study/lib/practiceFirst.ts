import { dayOfDate, studyDay } from "../../../shared/study/day";
import { plannedStyles, type PlanAnswer } from "../../../shared/study/practice2";
import { CASE_SECONDS } from "../../../shared/study/today";
import { sb } from "./api";
import type { Flags } from "./flags";
import { blockOf, blockOfCode, FREE_MIN, initialChoices, isBig, previewOf, readSticky, type Block, type Preview } from "./make";
import { askPlanInputs } from "./practice2";

/* ── Practice first (slice 1, docs/study/practice-first.md; package PF) ──
 *
 * The data and the rules of the card after reading, ״היום״'s practice and
 * exam cards, the course's coverage line and the sheet ״הרצאות בלי שאלות״:
 * section D's two reads (study_my_practice_step, study_course_coverage), and
 * the pure choices the screens make from them. The money comes from the free
 * plan of ״סט חדש״ (askPlanInputs) priced here exactly as the create screen
 * prices it: previewOf and blockOf at 5 questions with the member's sticky
 * types. Lazy everywhere (the bundle check keeps package PF out of the study
 * entry chunk). Nothing here spends: the one paid tap only arms the create
 * screen (make.ts's armOneTap), which asks the plan again before it creates. */

export type LectureStep = {
  id: string;
  title: string;
  course: string;
  ready: boolean;
  /** Practicable questions in the lecture's bank. */
  questions: number;
  /** Of them, the ones this member has not answered. */
  unanswered: number;
  /** Questions of the lecture this member answered today (the study day). */
  answered_today: number;
  read_at: string | null;
  /** The lecture's course has a ready past exam (T7). */
  course_exam: boolean;
};
export type Coverage = { points: number; covered: number; percent: number };
export type AgainStep = { set_id: string; lecture_id: string; lecture_title: string; title: string; size: number; finished_at: string; days: number };
export type ReadStep = { lecture_id: string; title: string; course: string; read_at: string; answered: number; unanswered: number; questions: number; points: number };
export type MixedStep = { course: string; lectures: number; questions: number };
export type ExamOther = { course_id: string; course: string; exam_date: string; days: number };
export type ExamStep = {
  course_id: string;
  course: string;
  exam_date: string;
  /** Israel's calendar days to the exam (1-21), as the course page counts them (its days_left). */
  days: number;
  lectures: number;
  with_questions: number;
  without: number;
  questions: number;
  /** A ready past exam with 5 questions or more. */
  simulation: boolean;
  other: ExamOther | null;
};
export type PracticeStep = {
  /** The study day the server answered for (shared/study/day.ts). */
  day: number;
  lecture: LectureStep | null;
  coverage: Coverage | null;
  again: AgainStep | null;
  read: ReadStep | null;
  mixed: MixedStep | null;
  exam: ExamStep | null;
  tips: { one_lecture: { lecture_id: string; course: string | null } | null; unpractised: number };
};
export type CoverageRow = { id: string; title: string; questions: number; points: number };
export type CourseCoverage = { course: { id: string; name: string; exam_date: string | null }; lectures: CoverageRow[] };

function client() {
  if (!sb) throw new Error("not-configured");
  return sb;
}
function fail(error: { message?: string }): never {
  throw error instanceof Error ? error : new Error(error.message || "unknown");
}
const num = (x: unknown): number => (typeof x === "number" ? x : Number(x ?? 0) || 0);
const str = (x: unknown): string => (typeof x === "string" ? x : x === null || x === undefined ? "" : String(x));
type Raw = Record<string, unknown> | null | undefined;
const obj = (x: unknown): Raw => (x && typeof x === "object" ? (x as Record<string, unknown>) : null);

/** D 1's answer as the screens read it (numbers may come as strings; a key left out is null). */
export function toStep(data: unknown): PracticeStep {
  const d = obj(data) ?? {};
  const l = obj(d.lecture);
  const c = obj(d.coverage);
  const a = obj(d.again);
  const r = obj(d.read);
  const m = obj(d.mixed);
  const e = obj(d.exam);
  const o = e ? obj(e.other) : null;
  const t = obj(d.tips);
  const one = t ? obj(t.one_lecture) : null;
  const day = typeof d.day === "string" && /^\d{4}-\d{2}-\d{2}/.test(d.day) ? dayOfDate(d.day.slice(0, 10)) : studyDay(Date.now());
  return {
    day,
    lecture: l
      ? {
          id: str(l.id),
          title: str(l.title),
          course: str(l.course),
          ready: l.ready === true,
          questions: num(l.questions),
          unanswered: num(l.unanswered),
          answered_today: num(l.answered_today),
          read_at: typeof l.read_at === "string" ? l.read_at : null,
          course_exam: l.course_exam === true,
        }
      : null,
    coverage: c ? { points: num(c.points), covered: num(c.covered), percent: num(c.percent) } : null,
    again: a
      ? { set_id: str(a.set_id), lecture_id: str(a.lecture_id), lecture_title: str(a.lecture_title), title: str(a.title), size: num(a.size), finished_at: str(a.finished_at), days: num(a.days) }
      : null,
    read: r
      ? {
          lecture_id: str(r.lecture_id),
          title: str(r.title),
          course: str(r.course),
          read_at: str(r.read_at),
          answered: num(r.answered),
          unanswered: num(r.unanswered),
          questions: num(r.questions),
          points: num(r.points),
        }
      : null,
    mixed: m ? { course: str(m.course), lectures: num(m.lectures), questions: num(m.questions) } : null,
    exam: e
      ? {
          course_id: str(e.course_id),
          course: str(e.course),
          exam_date: str(e.exam_date),
          days: num(e.days),
          lectures: num(e.lectures),
          with_questions: num(e.with_questions),
          without: num(e.without),
          questions: num(e.questions),
          simulation: e.simulation === true,
          other: o ? { course_id: str(o.course_id), course: str(o.course), exam_date: str(o.exam_date), days: num(o.days) } : null,
        }
      : null,
    tips: {
      one_lecture: one && one.lecture_id ? { lecture_id: str(one.lecture_id), course: typeof one.course === "string" && one.course.trim() ? one.course : null } : null,
      unpractised: num(t?.unpractised),
    },
  };
}

/* ─────────────────────────── the two reads ─────────────────────────── */

const STEP_MS = 20_000;
const steps = new Map<string, { at: number; p: Promise<PracticeStep> }>();

/** ״אחרי הקריאה״ (with a lecture) or ״היום״'s practice and exam (without):
 *  study_my_practice_step, kept 20 s per group and lecture on this page. */
export function myPracticeStep(groupId: string, lectureId?: string): Promise<PracticeStep> {
  const key = `${groupId}|${lectureId ?? ""}`;
  const hit = steps.get(key);
  if (hit && Date.now() - hit.at < STEP_MS) return hit.p;
  const p = (async () => {
    const { data, error } = await client().rpc("study_my_practice_step", { p_group: groupId, p_lecture: lectureId ?? null });
    if (error) fail(error);
    return toStep(data);
  })();
  steps.set(key, { at: Date.now(), p });
  p.catch(() => {
    if (steps.get(key)?.p === p) steps.delete(key);
  });
  return p;
}

/** A set was created, or a session ended: the next read is fresh. */
export function forgetPracticeStep(): void {
  steps.clear();
}

/** The course's ready lectures with their banks and points (study_course_coverage). */
export async function courseCoverage(courseId: string): Promise<CourseCoverage> {
  const { data, error } = await client().rpc("study_course_coverage", { p_course: courseId });
  if (error) fail(error);
  const d = obj(data) ?? {};
  const c = obj(d.course) ?? {};
  const rows = Array.isArray(d.lectures) ? (d.lectures as unknown[]) : [];
  return {
    course: { id: str(c.id), name: str(c.name), exam_date: typeof c.exam_date === "string" ? c.exam_date : null },
    lectures: rows
      .map(obj)
      .filter((r): r is Record<string, unknown> => r !== null)
      .map((r) => ({ id: str(r.id), title: str(r.title), questions: num(r.questions), points: num(r.points) })),
  };
}

/** The promise's value, or null when it takes longer than `ms` (its error passes through). */
export function withTimeout<T>(p: Promise<T>, ms = 3000): Promise<T | null> {
  return new Promise<T | null>((resolve, reject) => {
    const t = setTimeout(() => resolve(null), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/* ─────────────────────────── the card after reading ─────────────────────────── */

export type AfterState = "making" | "paused" | "off" | "daily" | "done" | "free" | "make";

/** The blocks that mean "paused until the month's end" (a line reached, or too little left for 5). */
export const PAUSED_BLOCKS: readonly Block[] = ["cap", "capMine", "line", "tooBig"];
export const isPausedBlock = (b: Block | null): boolean => b !== null && PAUSED_BLOCKS.includes(b);

/** The card's state, first that applies: the member's own set in the making
 *  (only with flags.sets: the caller says), paused, off, the day's sets used,
 *  enough answered today, enough unanswered in the bank, else make 5. An
 *  unknown plan has no block: its state is one of the last three. */
export function afterState(x: { mine: boolean; block: Block | null; answeredToday: number; unanswered: number; planKnown: boolean }): AfterState {
  if (x.mine) return "making";
  if (isPausedBlock(x.block)) return "paused";
  if (x.block === "off") return "off";
  if (x.block === "daily") return "daily";
  if (x.answeredToday >= FREE_MIN) return "done";
  if (x.unanswered >= FREE_MIN) return "free";
  return "make";
}

/** Whether ״ליצור 5 שאלות״ shows: state make, the plan known, nothing
 *  blocks (a full bank, no types, no points, a summary still written: none),
 *  and not above $1 (a big set asks first, on the create screen). */
export function oneTapShown(x: { state: AfterState; planKnown: boolean; block: Block | null; usd: number }): boolean {
  return x.state === "make" && x.planKnown && x.block === null && !isBig(x.usd);
}

/** 5 questions with the member's sticky types, priced and checked as the
 *  create screen does (its preview at size 5): the card's price is its price. */
export function onePreview(answer: PlanAnswer, user: string, qtypes: boolean): { preview: Preview; block: Block | null } | null {
  const inputs = answer.inputs;
  if (!inputs) return null;
  const preview = previewOf(answer, inputs, { ...initialChoices(readSticky(user)), size: 5, custom: false, exampleImage: false }, qtypes);
  return { preview, block: blockOf(answer, inputs, preview) };
}

export type OnePlan = {
  /** The plan answered in time, with its inputs: `block` and `usd` are the create screen's. */
  known: boolean;
  block: Block | null;
  /** 5 questions' price (0 when not known). */
  usd: number;
};

const codeOf = (e: unknown) => (e instanceof Error ? e.message : String(e ?? ""));

/** The free plan of ״סט חדש״ for the lecture, at most `ms` long (3 s), priced
 *  by onePreview, and the paused mark it implies (pausedMark). Not in time,
 *  or no inputs: not known (the free ways only). A refusal: not known, but
 *  ״off״ when the server says question making is off. */
export async function onePlan(groupId: string, lectureId: string, user: string, qtypes: boolean, ms = 3000): Promise<OnePlan> {
  const unknown: OnePlan = { known: false, block: null, usd: 0 };
  try {
    const a = await withTimeout(askPlanInputs(lectureId), ms);
    const one = a ? onePreview(a, user, qtypes) : null;
    if (!a?.inputs || !one) return unknown;
    pausedMark(groupId, isPausedBlock(one.block));
    return { known: true, block: one.block, usd: one.preview.usd.total };
  } catch (e) {
    return blockOfCode(codeOf(e)) === "off" ? { ...unknown, block: "off" } : unknown;
  }
}

/* ─────────────────────────── ״היום״ ─────────────────────────── */

export type TodayState = "exam" | "again" | "read" | "mixed" | "card";

/** ״היום״'s practice card, first that applies: an exam within 21 days (with
 *  the course pages), a set to solve again (with the group's sets, and while
 *  the shelf still shows it: sets.ts's entriesOf), a lecture read and not
 *  practised, several lectures read in one course, else today's card. */
export function todayState(step: Pick<PracticeStep, "exam" | "read" | "mixed">, entries: { again: AgainStep | null }, f: Pick<Flags, "courses" | "sets">): TodayState {
  if (step.exam && f.courses) return "exam";
  if (entries.again && f.sets) return "again";
  if (step.read) return "read";
  if (step.mixed) return "mixed";
  return "card";
}

/** ״היום״'s card for a lecture read and not practised: the card after
 *  reading's action (F1) without the member's own set or today's answers.
 *  "wait" while the plan is asked; null when there is nothing to tap (none
 *  left unanswered, and no one tap: paused, off, the day's sets, a plan late
 *  or blocked), so the start bar's free way stays the screen's primary
 *  (TodayScreen). `note`: the line paused, off or the day's sets says. */
export function readAction(unanswered: number, plan: OnePlan | null): { action: "free" | "one" | "wait" | null; note: "paused" | "off" | "daily" | null } {
  const free = unanswered > 0 ? "free" : null;
  if (unanswered >= FREE_MIN) return { action: "free", note: null };
  if (!plan) return { action: "wait", note: null };
  const s = afterState({ mine: false, block: plan.block, answeredToday: 0, unanswered, planKnown: plan.known });
  if (s === "paused" || s === "off" || s === "daily") return { action: free, note: s };
  if (oneTapShown({ state: s, planKnown: plan.known, block: plan.block, usd: plan.usd })) return { action: "one", note: null };
  return { action: free, note: null };
}

/** The exam card's action: the simulation within a week (a ready past exam),
 *  the lectures without questions from 4 days out (or when the course has
 *  none yet), else practising what the course has, free. */
export function examAction(e: Pick<ExamStep, "days" | "simulation" | "without" | "questions">, f: Pick<Flags, "exams">): "sim" | "none" | "free" {
  if (e.days <= 7 && e.simulation && f.exams) return "sim";
  if (e.without > 0 && (e.days >= 4 || e.questions <= 0)) return "none";
  return "free";
}

/* ─────────────────────────── ״הרצאות בלי שאלות״ ─────────────────────────── */

/** The sheet's plans may take longer than a card's 3 s: the member opened it to create. */
export const SHEET_PLAN_MS = 10_000;

/** What stops question making for the whole sheet, said once above its rows
 *  (the first row's plan tells): paused, off, or the day's sets used. */
export function sheetStop(plan: OnePlan | null | undefined): "paused" | "off" | "daily" | null {
  const b = plan?.block ?? null;
  return isPausedBlock(b) ? "paused" : b === "off" ? "off" : b === "daily" ? "daily" : null;
}

/** A row's way on, from the first row's plan (`head`) and its own: "wait"
 *  while they are asked; "none" while the sheet's stop holds; "go", the one
 *  tap at its own plan's price (the create screen's: onePreview); else
 *  "link", ״סט חדש ‹״ to the create screen, which asks for its own price
 *  and says what blocks (a plan that does not answer, a block, above $1). */
export function sheetRow(head: OnePlan | undefined, own: OnePlan | undefined): "wait" | "none" | "go" | "link" {
  if (!head) return "wait";
  if (sheetStop(head)) return "none";
  if (!head.known) return "link";
  if (!own) return "wait";
  return own.usd > 0 && oneTapShown({ state: "make", planKnown: own.known, block: own.block, usd: own.usd }) ? "go" : "link";
}

/** A question's time to solve (today.ts's rows: 75 s; a case or staged case 120 s). */
export const QUESTION_SECONDS = 75;

/** About how many minutes the planned questions take to solve. */
export function minutesOf(styles: readonly string[]): number {
  const seconds = styles.reduce((n, s) => n + (s === "case" || s === "steps" ? CASE_SECONDS : QUESTION_SECONDS), 0);
  return Math.max(1, Math.round(seconds / 60));
}

/** The preview's minutes: its planned types, or the size at 75 s while the points are still to be read. */
export const previewMinutes = (p: Pick<Preview, "plan" | "total" | "estimated">): number =>
  p.estimated ? minutesOf(Array.from({ length: p.total }, () => "mcq")) : minutesOf(plannedStyles(p.plan));

/** New paid sets a member may start in a day (server/study/budget.ts's
 *  SETS_DAILY): none counted since 8 Dec 2026, so a plan's block is never
 *  "daily" and dailyLine's number is not shown. */
export const DAILY_SETS: number | null = null;

/* ─────────────────────────── paused, for the guide ─────────────────────────── */

const pausedKey = (groupId: string) => `study-pf-paused:${groupId}`;

/** What a card or the create screen saw: question making is paused today
 *  (the guide's step says so: lib/guideFacts.ts reads the same key). */
export function pausedMark(groupId: string, paused: boolean): void {
  try {
    if (paused) sessionStorage.setItem(pausedKey(groupId), String(studyDay(Date.now())));
    else sessionStorage.removeItem(pausedKey(groupId));
  } catch {
    /* no storage: the guide says the usual line */
  }
}

export function pausedToday(groupId: string): boolean {
  try {
    return sessionStorage.getItem(pausedKey(groupId)) === String(studyDay(Date.now()));
  } catch {
    return false;
  }
}
