import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { before, test } from "node:test";
import { SETS_DAILY } from "../../../server/study/budget";
import { coverageAfter, type PlanAnswer, type PlanInputs, type PlanPoint, type Style } from "../../../shared/study/practice2";
import type { Block, MakeChoices } from "./make";

/* Practice first (slice 1, docs/study/practice-first.md; package PF): the
 * pure rules of the card after reading, ״היום״'s practice and exam cards and
 * the sheet ״הרצאות בלי שאלות״, and the one tap's memory. The card's price
 * is the create screen's (previewOf and blockOf at 5 questions with the
 * member's sticky types); the day's sets are the server's; the coverage
 * percent is the one section D computes. Synthetic data, a fake storage, a
 * fake clock: no network. */

// practiceFirst.ts imports api.ts, which reads Vite's import.meta.env; bundled
// into this one file it shares this module's import.meta, set before the import.
(import.meta as unknown as { env: Record<string, string> }).env = {};

/** The device's storage, in memory (readSticky and pausedMark read the globals). */
function fakeStorage(): Storage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
  };
}
const local = fakeStorage();
const session = fakeStorage();
Object.assign(globalThis, { localStorage: local, sessionStorage: session });

let P: typeof import("./practiceFirst");
let M: typeof import("./make");
before(async () => {
  P = await import("./practiceFirst");
  M = await import("./make");
});

const pts = (part: number, n: number, red = 0): PlanPoint[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${part}-${i}`, part_idx: part, n: i, kind: "drug" as const, red_flag: i < red, weight: i === 0 ? 3 : 2 }));
const POINTS = [...pts(0, 6, 1), ...pts(1, 8, 2), ...pts(2, 4)];

function inputs(o: Partial<PlanInputs> = {}): PlanInputs {
  return {
    points: POINTS,
    covered: [],
    active: 12,
    free: 3,
    making: null,
    recent: null,
    headroom: { group80: 20, member40: 10, line: null },
    dailyLeft: null,
    perQuestionUsd: 0.04,
    readUsd: 0.14,
    styleUsd: 0.01,
    ...o,
  };
}
/** The plan's answer as onePreview reads it (the rest of PlanAnswer is not read). */
function answer(o: { inputs?: PlanInputs | undefined; stale?: number[]; defaults?: Style[] } = {}): PlanAnswer {
  return {
    facts: undefined,
    defaults: o.defaults ?? ["case", "mechanism", "drug_choice", "adverse_contra"],
    points: { total: POINTS.length, current: true, stale: o.stale ?? [], busy: false },
    parts: [0, 1, 2].map((i) => ({ part_idx: i, title: `חלק ${i}`, slide_from: i * 3 + 1, slide_to: i * 3 + 3, summary: "ready", points: 4, red_flags: 0, status: "ready", current: true, busy: false, error: null })),
    inputs: "inputs" in o ? o.inputs : inputs(),
  } as unknown as PlanAnswer;
}

/* ── the card after reading ── */

test("afterState: the first that applies, in the spec's order", () => {
  const base = { mine: false, block: null as Block | null, answeredToday: 0, unanswered: 0, planKnown: true };
  const all = { ...base, answeredToday: 9, unanswered: 9 };
  assert.equal(P.afterState(base), "make", "nothing in the bank, nothing answered: make 5");
  assert.equal(P.afterState({ ...base, unanswered: 4 }), "make", "4 unanswered are not enough for a round");
  assert.equal(P.afterState({ ...base, unanswered: 5 }), "free", "5 unanswered: the free round");
  assert.equal(P.afterState({ ...base, answeredToday: 4, unanswered: 5 }), "free");
  assert.equal(P.afterState({ ...base, answeredToday: 5, unanswered: 9 }), "done", "done before free");
  for (const b of ["cap", "capMine", "line", "tooBig"] as const) assert.equal(P.afterState({ ...all, block: b }), "paused", `${b}: paused before done and free`);
  assert.equal(P.afterState({ ...all, block: "off" }), "off");
  assert.equal(P.afterState({ ...all, block: "daily" }), "daily");
  assert.equal(P.afterState({ ...all, mine: true, block: "cap" }), "making", "the member's own set in the making before paused");
  assert.equal(P.afterState({ ...base, mine: true }), "making");
  // A block that does not stop the free ways is not a state of its own.
  for (const b of ["notReady", "full", "noTypes", "noPoints"] as const) {
    assert.equal(P.afterState({ ...base, block: b, unanswered: 5 }), "free", `${b}: the free round still`);
    assert.equal(P.afterState({ ...base, block: b }), "make", `${b}: make (the one tap hides itself)`);
  }
  // The plan unknown (late, refused): no block, so one of the last three.
  assert.equal(P.afterState({ ...base, planKnown: false }), "make");
  assert.equal(P.afterState({ ...base, planKnown: false, unanswered: 7 }), "free");
  assert.equal(P.afterState({ ...base, planKnown: false, answeredToday: 6 }), "done");
  assert.deepEqual([...P.PAUSED_BLOCKS], ["cap", "capMine", "line", "tooBig"]);
  assert.equal(P.isPausedBlock(null), false);
  assert.equal(P.isPausedBlock("off"), false, "off says its own line");
});

test("oneTapShown: state make, the plan known, nothing blocking, not above $1", () => {
  const one = { state: "make" as const, planKnown: true, block: null as Block | null, usd: 0.2 };
  assert.equal(P.oneTapShown(one), true);
  assert.equal(P.oneTapShown({ ...one, usd: 1 }), true, "$1 exactly is still one tap");
  assert.equal(P.oneTapShown({ ...one, usd: 1.01 }), false, "a big set asks first, on the create screen");
  assert.equal(P.oneTapShown({ ...one, planKnown: false }), false, "an unknown plan: the free ways only");
  for (const b of ["full", "noTypes", "noPoints", "notReady", "cap", "off", "daily"] as const) assert.equal(P.oneTapShown({ ...one, block: b }), false, b);
  for (const s of ["free", "done", "making", "paused", "off", "daily"] as const) assert.equal(P.oneTapShown({ ...one, state: s }), false, s);
});

test("onePreview is the create screen's preview at 5 questions with the member's sticky types (plain, a staged case, stale parts)", () => {
  const user = "u-pf";
  const key = `study-make:${user}`;
  const screen = (a: PlanAnswer, styles: Style[] | null, qtypes: boolean) => {
    const choices: MakeChoices = { ...M.DEFAULT_CHOICES, size: 5, styles };
    const preview = M.previewOf(a, a.inputs!, choices, qtypes);
    return { preview, block: M.blockOf(a, a.inputs!, preview) };
  };
  const cases: Array<[string, { size?: number; styles?: Style[] } | null, PlanAnswer, boolean]> = [
    ["no memory: the lecture's defaults", null, answer(), false],
    ["plain types, last size 10", { size: 10, styles: ["case", "mechanism"] }, answer(), false],
    ["a staged case, a custom size", { size: 7, styles: ["case", "steps"] }, answer(), true],
    ["a staged case without the question types: dropped", { styles: ["case", "steps"] }, answer(), false],
    ["stale parts: no points read yet", { size: 20, styles: ["case"] }, answer({ inputs: inputs({ points: [] }), stale: [0, 1, 2] }), false],
    ["too little left: tooBig", { styles: ["case"] }, answer({ inputs: inputs({ headroom: { group80: 0.5, member40: null, line: null } }) }), false],
  ];
  for (const [name, sticky, a, qtypes] of cases) {
    if (sticky) local.setItem(key, JSON.stringify(sticky));
    else local.removeItem(key);
    const got = P.onePreview(a, user, qtypes);
    assert.ok(got, name);
    assert.deepEqual(got, screen(a, sticky?.styles ?? null, qtypes), name);
    assert.equal(got!.preview.total, 5, `${name}: 5 questions`);
  }
  local.setItem(key, JSON.stringify({ styles: ["case", "steps"] }));
  const staged = P.onePreview(answer(), user, true)!;
  assert.ok(staged.preview.styles.includes("steps"), "the sticky staged case is kept");
  assert.ok(staged.preview.usd.total > P.onePreview(answer(), user, false)!.preview.usd.total, "and priced at its weight");
  local.setItem(key, JSON.stringify({ size: 20, styles: ["case"] }));
  const stale = P.onePreview(answer({ inputs: inputs({ points: [] }), stale: [0, 1, 2] }), user, false)!;
  assert.equal(stale.preview.estimated, true);
  assert.equal(stale.preview.usd.read, 0.14, "the read of the stale parts is in the price");
  assert.equal(P.onePreview(answer(), user, false)!.block, null);
  assert.equal(P.onePreview(answer({ inputs: inputs({ headroom: { group80: 0.5, member40: null, line: null } }) }), user, false)!.block, "tooBig");
  assert.equal(P.onePreview(answer({ inputs: undefined }), user, false), null, "no inputs: nothing to price");
  local.removeItem(key);
});

test("onePlan: no server here, so not known and no block (the free ways only)", async () => {
  assert.deepEqual(await P.onePlan("g1", "l1", "u1", false, 50), { known: false, block: null, usd: 0 });
});

/* ── ״היום״ ── */

const EXAM = { course_id: "c1", course: "פרמקולוגיה", exam_date: "2026-12-20", days: 10, lectures: 6, with_questions: 4, without: 2, questions: 40, simulation: true, other: null };
const AGAIN = { set_id: "k1", lecture_id: "l1", lecture_title: "משתנים", title: "סט", size: 5, finished_at: "2026-12-06T10:00:00Z", days: 1 };
const READ = { lecture_id: "l1", title: "משתנים", course: "פרמקולוגיה", read_at: "2026-12-06T10:00:00Z", answered: 0, unanswered: 10, questions: 10, points: 18 };
const MIXED = { course: "פרמקולוגיה", lectures: 3, questions: 30 };

test("todayState: an exam (with the course pages), then a set again (with the group's sets), a lecture read, several read, else the card", () => {
  const F = { courses: true, sets: true };
  const step = { exam: EXAM, read: READ, mixed: MIXED };
  assert.equal(P.todayState(step, { again: AGAIN }, F), "exam");
  assert.equal(P.todayState(step, { again: AGAIN }, { ...F, courses: false }), "again", "no course pages: no exam card");
  assert.equal(P.todayState({ ...step, exam: null }, { again: AGAIN }, F), "again");
  assert.equal(P.todayState({ ...step, exam: null }, { again: AGAIN }, { ...F, sets: false }), "read", "no group sets: no set to solve again");
  assert.equal(P.todayState({ ...step, exam: null }, { again: null }, F), "read", "the shelf hid it (entriesOf): the next");
  assert.equal(P.todayState({ exam: null, read: null, mixed: MIXED }, { again: null }, F), "mixed");
  assert.equal(P.todayState({ exam: null, read: null, mixed: null }, { again: null }, F), "card");
});

test("readAction (״היום״'s lecture read): the free round from 5, the plan's wait, the card after reading's action, or nothing to tap", () => {
  const plan = (o: Partial<{ known: boolean; block: Block | null; usd: number }> = {}) => ({ known: true, block: null as Block | null, usd: 0.2, ...o });
  assert.deepEqual(P.readAction(5, null), { action: "free", note: null }, "5 unanswered: the free round, no plan asked");
  assert.deepEqual(P.readAction(4, null), { action: "wait", note: null }, "the plan is asked");
  assert.deepEqual(P.readAction(4, plan()), { action: "one", note: null }, "the one tap (the free round as its link)");
  assert.deepEqual(P.readAction(0, plan()), { action: "one", note: null });
  for (const [b, note] of [["cap", "paused"], ["off", "off"], ["daily", "daily"]] as const) {
    assert.deepEqual(P.readAction(3, plan({ block: b })), { action: "free", note }, `${b}: its line and the free round`);
    assert.deepEqual(P.readAction(0, plan({ block: b })), { action: null, note }, `${b} with nothing unanswered: nothing to tap (the bar keeps the primary)`);
  }
  assert.deepEqual(P.readAction(0, plan({ known: false })), { action: null, note: null }, "a plan late, nothing unanswered: nothing to tap");
  assert.deepEqual(P.readAction(2, plan({ known: false })), { action: "free", note: null });
  for (const b of ["full", "noTypes", "noPoints", "notReady"] as const) assert.deepEqual(P.readAction(0, plan({ block: b })), { action: null, note: null }, b);
  assert.deepEqual(P.readAction(0, plan({ usd: 1.5 })), { action: null, note: null }, "above $1: the create screen asks first");
});

test("examAction at 8, 7, 4 and 3 days: the simulation within a week, the lectures without questions from 4 days, else the free round", () => {
  const on = { exams: true };
  const off = { exams: false };
  const e = (days: number, o: Partial<typeof EXAM> = {}) => ({ ...EXAM, days, ...o });
  assert.equal(P.examAction(e(8), on), "none", "8 days: no simulation yet; lectures still without questions");
  assert.equal(P.examAction(e(8, { without: 0 }), on), "free", "8 days, every lecture has questions");
  assert.equal(P.examAction(e(7), on), "sim", "7 days: the simulation");
  assert.equal(P.examAction(e(7), off), "none", "no past exams: no simulation");
  assert.equal(P.examAction(e(7, { simulation: false }), on), "none", "no ready past exam");
  assert.equal(P.examAction(e(4, { simulation: false }), on), "none", "4 days: still time to make questions");
  assert.equal(P.examAction(e(4), on), "sim");
  assert.equal(P.examAction(e(3, { simulation: false }), on), "free", "3 days: practise what there is");
  assert.equal(P.examAction(e(3), on), "sim");
  assert.equal(P.examAction(e(3), off), "free");
  assert.equal(P.examAction(e(3, { simulation: false, questions: 0, with_questions: 0, without: 6 }), on), "none", "a course with no question at all: the sheet, whatever the day");
  assert.equal(P.examAction(e(1, { simulation: false, without: 0 }), on), "free");
});

/* ── the sheet, the minutes, the coverage ── */

test("the sheet: the first row's plan says the stop once; each row has its own plan's one tap, else ״סט חדש ‹״", () => {
  const plan = (o: Partial<{ known: boolean; block: Block | null; usd: number }> = {}) => ({ known: true, block: null as Block | null, usd: 0.2, ...o });
  assert.equal(P.SHEET_PLAN_MS, 10_000, "longer than a card's 3 s: the member opened the sheet to create");
  assert.equal(P.sheetStop(undefined), null);
  assert.equal(P.sheetStop(plan()), null);
  for (const b of ["cap", "capMine", "line", "tooBig"] as const) assert.equal(P.sheetStop(plan({ block: b })), "paused", b);
  assert.equal(P.sheetStop(plan({ known: false, block: "off" })), "off", "a refusal with ״off״");
  assert.equal(P.sheetStop(plan({ block: "daily" })), "daily");
  for (const b of ["full", "noTypes", "noPoints", "notReady"] as const) assert.equal(P.sheetStop(plan({ block: b })), null, `${b}: one row's matter`);
  // A row's way on.
  assert.equal(P.sheetRow(undefined, undefined), "wait", "the first plan is asked");
  assert.equal(P.sheetRow(plan({ block: "cap" }), undefined), "none", "paused: the line says it once, the rows have nothing to tap");
  assert.equal(P.sheetRow(plan({ known: false, block: "off" }), undefined), "none");
  assert.equal(P.sheetRow(plan({ known: false }), undefined), "link", "a plan that does not answer: ״סט חדש ‹״, the create screen asks for itself");
  assert.equal(P.sheetRow(plan({ known: false }), plan({ known: false })), "link");
  assert.equal(P.sheetRow(plan(), undefined), "wait", "its own plan is asked");
  assert.equal(P.sheetRow(plan(), plan({ usd: 0.34 })), "go", "its own plan's price, not the first row's");
  assert.equal(P.sheetRow(plan(), plan({ known: false })), "link", "its own plan late");
  for (const b of ["full", "noTypes", "noPoints", "notReady", "cap", "daily"] as const) assert.equal(P.sheetRow(plan(), plan({ block: b })), "link", `its own block ${b}: the create screen says it`);
  assert.equal(P.sheetRow(plan(), plan({ usd: 1.01 })), "link", "above $1: the create screen asks first");
  assert.equal(P.sheetRow(plan(), plan({ usd: 0 })), "link", "no price: no one tap");
});

test("the sheet's row arms the card's price: one plan per lecture, priced by onePreview (the create screen's), never shown", () => {
  const src = readFileSync(join(process.cwd(), "src", "study", "components", "NoQuestionsSheet.tsx"), "utf8");
  assert.ok(src.includes("onePlan(ctx.group.id, r.id, ctx.userId, flags.qtypes, SHEET_PLAN_MS)"), "each row asks its own lecture's plan");
  assert.ok(src.includes("armOneTap(r.id, own.usd)") && src.includes("data-usd={own.usd}"), "the row arms and marks its own plan's price");
  assert.ok(!src.includes("<Price") && !src.includes("usd("), "and never shows it: the group's amounts show only in ״שלי״");
  assert.ok(!("sheetRowUsd" in P), "no estimate of its own");
});

test("minutesOf: 75 s a question, 120 s a case or a staged case; previewMinutes counts the size while the points are not read", () => {
  const plain = (n: number) => Array.from({ length: n }, () => "mechanism");
  assert.equal(P.QUESTION_SECONDS, 75);
  assert.equal(P.minutesOf(plain(5)), 6, "5 plain: 6¼ minutes");
  assert.equal(P.minutesOf([...plain(3), "case", "case"]), 8, "3 plain + 2 cases: 7¾");
  assert.equal(P.minutesOf([...plain(4), "steps"]), 7, "a staged case counts as a case");
  assert.equal(P.minutesOf(plain(10)), 13, "10 plain: 12½, rounded up");
  assert.equal(P.minutesOf([]), 1, "never 0");
  const plan = { level: "custom", total: 5, parts: [], batches: [{ part_idx: 0, styles: ["case", "case", "mechanism", "mechanism", "mechanism"] }] } as never;
  assert.equal(P.previewMinutes({ plan, total: 5, estimated: false }), 8, "the planned types");
  assert.equal(P.previewMinutes({ plan: { level: "custom", total: 0, parts: [], batches: [] } as never, total: 5, estimated: true }), 6, "estimated: the size, plain");
});

test("section D's coverage percent is coverageAfter's rule (0 without points, 100 only when all are covered, else at most 99)", () => {
  const sql = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8");
  const at = sql.indexOf("function study_private.coverage_percent(p_points int, p_covered int)");
  assert.ok(at > 0, "D1-1 is in the schema");
  const body = sql.slice(at, sql.indexOf("$$;", at));
  assert.match(body, /when coalesce\(p_points, 0\) <= 0 then 0/);
  assert.match(body, /when coalesce\(p_covered, 0\) >= p_points then 100/);
  assert.match(body, /least\(99, round\(100\.0 \* greatest\(coalesce\(p_covered, 0\), 0\) \/ p_points\)::int\)/);
  // The SQL above, as JS (round: half away from zero, the same as Math.round for these positive values).
  const sqlPercent = (p: number, c: number) => (p <= 0 ? 0 : c >= p ? 100 : Math.min(99, Math.round((100 * Math.max(c, 0)) / p)));
  const edges: Array<[number, number]> = [[0, 0], [1, 0], [1, 1], [3, 1], [3, 2], [8, 4], [200, 1], [201, 1], [200, 199], [1000, 994], [1000, 995], [1000, 999], [7, 7]];
  for (const [p, c] of edges) {
    const points = Array.from({ length: p }, (_, i) => ({ id: `p${i}` }));
    const covered = points.slice(0, c).map((x) => x.id);
    assert.equal(coverageAfter(points, covered, { parts: [] }).percent, sqlPercent(p, c), `${c} of ${p}`);
  }
});

test("the day's sets are the server's (SETS_DAILY)", () => {
  assert.equal(P.DAILY_SETS, SETS_DAILY);
});

/* ── the one tap (make.ts) and the paused mark ── */

test("the one tap: armed for a lecture and a price, consumed by the first take, gone after 60 s", () => {
  const t0 = 1_000_000;
  assert.equal(M.ONE_TAP_MS, 60_000);
  assert.equal(M.takeOneTap("L1", t0), null, "nothing armed");
  M.armOneTap("L1", 0.2, t0);
  assert.equal(M.takeOneTap("L1", t0 + 60_000), 0.2, "within 60 s: the tapped price");
  assert.equal(M.takeOneTap("L1", t0 + 60_000), null, "consumed once: a reload or a second mount never creates");
  M.armOneTap("L1", 0.2, t0);
  assert.equal(M.takeOneTap("L1", t0 + 60_001), null, "after 60 s: nothing");
  assert.equal(M.takeOneTap("L1", t0 + 1), null, "and the late take consumed it");
  M.armOneTap("L1", 0.2, t0);
  assert.equal(M.takeOneTap("L2", t0 + 1), null, "another lecture's screen takes nothing");
  assert.equal(M.takeOneTap("L1", t0 + 2), null, "and consumed it, whatever its lecture");
  M.armOneTap("L1", 0.3, t0);
  M.armOneTap("L2", 0.25, t0 + 5);
  assert.equal(M.takeOneTap("L1", t0 + 10), null, "a second tap replaces the first");
  M.armOneTap("L1", 0.3, t0);
  assert.equal(M.takeOneTap("L1", t0 - 1), null, "a clock gone back");
});

test("the paused mark: today's study day per group, cleared when making is not paused, read by the guide under the same key", () => {
  session.clear();
  P.pausedMark("g1", true);
  assert.equal(P.pausedToday("g1"), true);
  assert.equal(P.pausedToday("g2"), false, "per group");
  assert.match(session.getItem("study-pf-paused:g1") ?? "", /^\d+$/, "the study day");
  session.setItem("study-pf-paused:g1", "1");
  assert.equal(P.pausedToday("g1"), false, "another day's mark is stale");
  P.pausedMark("g1", true);
  P.pausedMark("g1", false);
  assert.equal(session.getItem("study-pf-paused:g1"), null, "not paused: removed");
  const facts = readFileSync(join(process.cwd(), "src", "study", "lib", "guideFacts.ts"), "utf8");
  assert.ok(facts.includes("`study-pf-paused:${groupId}`"), "guideFacts.ts reads the key practiceFirst.ts writes");
});

/* ── D 1's answer as the screens read it ── */

test("toStep: numbers that come as text are numbers, a missing part is null, the day is the server's", () => {
  const s = P.toStep({
    day: "2026-12-07",
    lecture: { id: "l1", title: "משתנים", course: "פרמקולוגיה", ready: true, questions: "12", unanswered: "5", answered_today: 0, read_at: null, course_exam: true },
    coverage: { points: "18", covered: 9, percent: "50" },
    again: null,
    exam: { ...EXAM, days: "6", other: { course_id: "c2", course: "פתולוגיה", exam_date: "2026-12-30", days: "20" } },
    tips: { one_lecture: { lecture_id: "l1", course: "  " }, unpractised: "2" },
  });
  assert.equal(s.lecture?.questions, 12);
  assert.equal(s.lecture?.unanswered, 5);
  assert.equal(s.lecture?.course_exam, true);
  assert.deepEqual(s.coverage, { points: 18, covered: 9, percent: 50 });
  assert.equal(s.again, null);
  assert.equal(s.read, null, "left out: null");
  assert.equal(s.mixed, null);
  assert.equal(s.exam?.days, 6);
  assert.equal(s.exam?.other?.days, 20);
  assert.deepEqual(s.tips, { one_lecture: { lecture_id: "l1", course: null }, unpractised: 2 }, "a blank course is none");
  const today = P.toStep({ day: "2026-12-07T00:00:00" }).day;
  assert.equal(P.toStep({ day: "2026-12-08" }).day, today + 1, "the server's day, as a study day");
  assert.deepEqual(P.toStep(null).tips, { one_lecture: null, unpractised: 0 }, "nothing at all: an empty step");
});

test("withTimeout: the value in time, null when late, the error as it is", async () => {
  assert.equal(await P.withTimeout(Promise.resolve(3), 50), 3);
  assert.equal(await P.withTimeout(new Promise<number>(() => undefined), 5), null);
  await assert.rejects(P.withTimeout(Promise.reject(new Error("off")), 50), /off/);
});
