import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { chosenPoints, DEFAULT_STYLES, planRequest, readOptions, type PlanPoint } from "./practice2.js";
import {
  boostOf,
  checkPicks,
  defaultPicks,
  fileWeight,
  isRead,
  isReading,
  kindWeight,
  readSources,
  SOURCES_MAX,
  WEIGHT_HE,
  WEIGHT_VALUE,
  weightedMedian,
  WEIGHTS,
  type CourseFile,
} from "./sources.js";

/* Files with weights in "סט חדש" (phase 1C, docs/study/weights.md): the
 * weights, the first choice, the server's check, the boost per point and
 * what it does to the plan. Pure; SQL (section WT 1) holds the files. */

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
let k = 0;
const file = (o: Partial<CourseFile> = {}): CourseFile => ({
  id: id(++k),
  kind: "exam",
  title: `מבחן ${2020 + k}`,
  year: 2020 + k,
  moed: "א׳",
  status: "ready",
  items: 20,
  weight: null,
  hidden: false,
  lecture_id: null,
  created_at: `2026-0${(k % 9) + 1}-01T00:00:00Z`,
  points: [],
  ...o,
});

/** n points in a part, the first `red` of them red flags, weights 3, 2, 1 in turn (practice2.test.ts's). */
function part(idx: number, n: number, red = 0): PlanPoint[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${idx}-${i + 1}`,
    part_idx: idx,
    n: i + 1,
    kind: (["drug", "mechanism", "indication", "adverse", "contra", "number"] as const)[i % 6],
    red_flag: i < red,
    weight: ([3, 2, 1] as const)[i % 3],
  }));
}
const EXAMPLE: PlanPoint[] = [...part(0, 6, 1), ...part(1, 9, 1), ...part(2, 22, 4), ...part(3, 9, 1)];

test("the weights: נמוך · רגיל · גבוה, as numbers 0.5 · 1 · 3, the same as SQL's study_private.wt_weight; an exam is גבוה and a practice file רגיל by default", () => {
  assert.deepEqual([...WEIGHTS], ["low", "regular", "high"]);
  assert.deepEqual(WEIGHT_HE, { low: "נמוך", regular: "רגיל", high: "גבוה" });
  assert.equal(kindWeight("exam"), "high");
  assert.equal(kindWeight("sheet"), "regular");
  assert.equal(fileWeight({ kind: "exam", weight: null }), "high");
  assert.equal(fileWeight({ kind: "sheet", weight: "low" }), "low", "its own weight first");
  const sql = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8");
  const m = /function study_private\.wt_weight\(p_kind text, p_weight text\)[\s\S]*?case coalesce\(p_weight, case when p_kind = 'exam' then '(\w+)' else '(\w+)' end\)\s*when 'high' then ([\d.]+)::numeric when 'low' then ([\d.]+)::numeric else ([\d.]+)::numeric end/.exec(sql);
  assert.ok(m, "study_private.wt_weight is in the SQL");
  assert.deepEqual([m![1], m![2]], [kindWeight("exam"), kindWeight("sheet")]);
  assert.deepEqual(m!.slice(3).map(Number), [WEIGHT_VALUE.high, WEIGHT_VALUE.low, WEIGHT_VALUE.regular]);
});

test("readSources: every field checked, a row without an id left out, ids lower case", () => {
  const got = readSources({
    course_id: id(900),
    course: "פרמקו",
    files: [
      { id: id(901).toUpperCase(), kind: "sheet", title: "דף 3", year: null, moed: "", status: "reading", items: "7", weight: "huge", hidden: 1, lecture_id: "nope", created_at: "x", points: null },
      { id: "not-an-id", kind: "exam" },
      null,
      { id: id(902), kind: "exam", title: "מבחן 2024", year: "2024", moed: "א׳", status: "ready", items: 40, weight: "low", hidden: true, lecture_id: id(903), created_at: "2026-01-01", points: ["a", 3, "b"] },
    ],
  });
  assert.equal(got.course_id, id(900));
  assert.equal(got.files.length, 2);
  assert.deepEqual(got.files[0], {
    id: id(901),
    kind: "sheet",
    title: "דף 3",
    year: null,
    moed: null,
    status: "reading",
    items: 7,
    weight: null,
    hidden: false,
    lecture_id: null,
    created_at: "x",
    points: null,
  });
  assert.equal(got.files[1].year, 2024);
  assert.equal(got.files[1].weight, "low");
  assert.equal(got.files[1].hidden, true);
  assert.deepEqual(got.files[1].points, ["a", "b"]);
  assert.deepEqual(readSources(null), { course_id: null, course: "", files: [] });
  assert.ok(isRead({ status: "linking" }) && isRead({ status: "ready" }) && !isRead({ status: "reading" }));
  assert.ok(isReading({ status: "uploading" }) && isReading({ status: "reading" }) && !isReading({ status: "failed" }));
});

test("the first choice: the course's read exams not hidden from the profile, in the list's order (newest first), at most 6, each at its weight", () => {
  const files = [
    file({ kind: "sheet" }),
    file({ weight: "regular" }),
    file({ status: "reading" }),
    file({ hidden: true }),
    ...Array.from({ length: 6 }, () => file()),
  ];
  const picks = defaultPicks(files);
  assert.equal(picks.length, SOURCES_MAX);
  assert.deepEqual(picks[0], { exam: files[1].id, weight: "regular" });
  assert.deepEqual(
    picks.slice(1).map((p) => p.exam),
    files.slice(4, 9).map((f) => f.id),
  );
  assert.ok(picks.slice(1).every((p) => p.weight === "high"));
  assert.deepEqual(defaultPicks([file({ kind: "sheet" })]), [], "a practice file is chosen by hand");
});

test("the server's check: each file listed (400 bad sources) and read (409 source not ready)", () => {
  const ready = file();
  const reading = file({ status: "reading" });
  assert.equal(checkPicks([ready, reading], [{ exam: ready.id, weight: "high" }]), null);
  assert.equal(checkPicks([ready, reading], [{ exam: reading.id, weight: "high" }]), "source not ready");
  assert.equal(checkPicks([ready], [{ exam: id(999), weight: "low" }]), "bad sources");
  assert.equal(checkPicks([], []), null);
});

test("the boost: 1 + 2·e/max(E, 3), between ×1 and ×3; one exam at גבוה ×3, a practice file at רגיל alone ×1.67, נמוך ×1.33, two exams with one asking ×2", () => {
  const a = file({ points: ["p1", "p2", "p2"] });
  const b = file({ points: ["p2"] });
  const s = file({ kind: "sheet", points: ["p3"] });
  const one = boostOf([a], [{ exam: a.id, weight: "high" }]);
  assert.deepEqual([...one], [["p1", 3], ["p2", 3]], "a point once per file");
  assert.equal(boostOf([s], [{ exam: s.id, weight: "regular" }]).get("p3")!.toFixed(2), "1.67");
  assert.equal(boostOf([s], [{ exam: s.id, weight: "low" }]).get("p3")!.toFixed(2), "1.33");
  const two = boostOf([a, b], [
    { exam: a.id, weight: "high" },
    { exam: b.id, weight: "high" },
  ]);
  assert.equal(two.get("p1"), 2, "asked by one of two exams");
  assert.equal(two.get("p2"), 3, "asked by both");
  assert.equal(boostOf([a], [{ exam: id(999), weight: "high" }]).size, 0, "a file not listed counts for nothing");
  assert.equal(boostOf([file({ points: null })], []).size, 0);
});

test("weightedMedian: the smallest value at which the weights reach half", () => {
  assert.equal(weightedMedian([]), 0);
  assert.equal(weightedMedian([{ v: 10, w: 1 }]), 10);
  assert.equal(weightedMedian([{ v: 10, w: 1 }, { v: 40, w: 3 }]), 40, "the heavy file's length");
  assert.equal(weightedMedian([{ v: 10, w: 1 }, { v: 20, w: 1 }]), 10);
  assert.equal(weightedMedian([{ v: 30, w: 0 }, { v: 5, w: 1 }]), 5, "no weight, no say");
});

test("the plan with a boost: the level's total stays, a topic the exam asks about takes up to three times its share; ×1 everywhere is the plan as before", () => {
  const base = { points: EXAMPLE, level: "full" as const, parts: [0, 1, 2, 3], styles: [...DEFAULT_STYLES] };
  const plain = planRequest(base);
  assert.deepEqual(planRequest({ ...base, boost: new Map(EXAMPLE.map((p) => [p.id, 1])) }), plain, "×1 everywhere: as before");
  assert.deepEqual(planRequest({ ...base, boost: new Map() }), plain, "no point boosted: as before");
  const exam = file({ points: part(0, 6).map((p) => p.id) });
  const boost = boostOf([exam], [{ exam: exam.id, weight: "high" }]);
  const hot = planRequest({ ...base, boost });
  const q = (p: typeof plain, i: number) => p.parts.find((x) => x.part_idx === i)!.questions;
  assert.equal(hot.total, plain.total, "the same total (מלא)");
  assert.ok(q(hot, 0) > q(plain, 0), `אמבות, asked by the exam: ${q(plain, 0)} → ${q(hot, 0)}`);
  // Per point, the exam's topic gets three times the others' share (within rounding).
  const per = (p: typeof plain, i: number, n: number) => q(p, i) / n;
  assert.ok(per(hot, 0, 6) / per(hot, 1, 9) > 2.4 && per(hot, 0, 6) / per(hot, 1, 9) < 3.6, `×${(per(hot, 0, 6) / per(hot, 1, 9)).toFixed(2)}`);
  assert.equal(
    hot.batches.reduce((s, b) => s + b.wanted, 0),
    hot.total,
  );
  // A practice file at רגיל: a smaller push.
  const sheet = file({ kind: "sheet", points: part(0, 6).map((p) => p.id) });
  const mild = planRequest({ ...base, boost: boostOf([sheet], [{ exam: sheet.id, weight: "regular" }]) });
  assert.ok(q(mild, 0) > q(plain, 0) && q(mild, 0) < q(hot, 0), `${q(plain, 0)} < ${q(mild, 0)} < ${q(hot, 0)}`);
  // משלי: the boosted part's room grows with its boost (2 a point at ×3: 36).
  const custom = planRequest({ ...base, level: "custom", count: 12, parts: [0, 1], boost });
  assert.equal(custom.total, 12);
  assert.ok(q(custom, 0) >= 8, `custom: ${q(custom, 0)} of 12 on אמבות`);
});

test("inside a part: after the red flags, the most boosted points come first", () => {
  const pts = part(2, 22, 4);
  const got = chosenPoints("focused", pts, 6, undefined, new Map([["p2-20", 3], ["p2-21", 2]]));
  assert.deepEqual(
    got.map((p) => p.id),
    ["p2-1", "p2-2", "p2-3", "p2-4", "p2-20", "p2-21"],
  );
  const without = chosenPoints("focused", pts, 6);
  assert.ok(!without.some((p) => p.id === "p2-20"));
});

test("options: sources are at most 6 files, each an id once at a known weight; [] is the lecture alone; absent is as before", () => {
  const code = (o: unknown) => {
    const r = readOptions(o);
    return r.ok ? "ok" : r.code;
  };
  const r = readOptions({ sources: [{ exam: id(1).toUpperCase(), weight: "high" }, { exam: id(2), weight: "low" }] });
  assert.ok(r.ok);
  assert.deepEqual(r.options.sources, [
    { exam: id(1), weight: "high" },
    { exam: id(2), weight: "low" },
  ]);
  const none = readOptions({ sources: [] });
  assert.ok(none.ok);
  assert.deepEqual(none.options.sources, []);
  const plain = readOptions({});
  assert.ok(plain.ok);
  assert.equal("sources" in plain.options, false, "absent: as before");
  assert.equal(code({ sources: Array.from({ length: 7 }, (_, i) => ({ exam: id(i + 1), weight: "high" })) }), "bad sources");
  assert.equal(code({ sources: [{ exam: id(1), weight: "high" }, { exam: id(1), weight: "low" }] }), "bad sources", "a file twice");
  assert.equal(code({ sources: [{ exam: id(1), weight: "huge" }] }), "bad sources");
  assert.equal(code({ sources: [{ exam: "x", weight: "high" }] }), "bad sources");
  assert.equal(code({ sources: "all" }), "bad sources");
});
