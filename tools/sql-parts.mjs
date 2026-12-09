#!/usr/bin/env node
// supabase/study-schema.sql in 19 parts, for Supabase's SQL Editor, which
// does not take the whole file (about 1.5 MB) in one paste.
//
//   npm run sql:parts            writes supabase/parts/1.sql … 19.sql
//   node tools/sql-parts.mjs --check   exits 1 if those files are not what
//                                      the schema makes now (a unit test
//                                      runs this check)
//
// The parts are the file itself, cut only between its sections (the
// "-- ════ BEGIN SECTION X" lines, which are top-level comments) or at a
// section's own "-- ════ SECTION X CONTINUES · X n" line, so running
// parts 1 to 19 in order, each to the end, does exactly what running the
// whole file does. Every part is safe to run again, as the file is.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const SCHEMA = join(root, "supabase", "study-schema.sql");
const DIR = join(root, "supabase", "parts");

/** Each part after the first starts at this section. Sections added later
 *  go into the part of the section before them. Supabase's SQL Editor
 *  refuses a run much larger than about 170 KB, so each part stays at or
 *  under PART_MAX_BYTES (server/study/sqlParts.test.ts checks it). Part 10
 *  starts at L (practice sets): with I and R, part 9 would pass 170 KB.
 *  Section O (uploaded sheets) followed L in part 10 until its version 2
 *  (the sheet reader, open and numeric forms) took part 10 past 170 KB:
 *  O starts part 11. Section Y (models: routes and the comparison) follows
 *  O 3 in part 12, which stays under 170 KB with it. Section D (practice
 *  first, docs/study/practice-first.md) starts part 13: its versions D 1 to
 *  D 8 (the slices, and D 3, what the bank's check answered) come one at a
 *  time, and the owner runs part 13 again for each, so it is a part of its
 *  own. Section TL (a lecture's title and its Hebrew line,
 *  docs/study/titles.md) comes after D in the file and starts part 14, so
 *  part 13 stays D's alone. Section DR (הדוקטור, docs/study/doctor.md) comes
 *  after TL and starts part 15, so its release is one part that changes
 *  nothing before it. Section WT (exam and practice files with weights,
 *  docs/study/weights.md) comes after DR and starts part 16, the same way.
 *  Section SM (how a summary is written, and its versions in another
 *  length, docs/study/summaries.md) comes after WT and starts part 17.
 *  Section GC (the group's chat with the doctor) is part 18 and section ED
 *  (free editing, docs/study/free-edit.md) part 19: the two were built side
 *  by side, so each keeps its number whether or not the other is in the file
 *  yet (OPTIONAL); ED does not need GC, and comes after it when both are. */
const STARTS = ["Q", "Z", "C", "P", "V", "H", "S", "I", "L", "O", "O 3", "D", "TL", "DR", "WT", "SM", "GC", "ED"];
/** Sections that may not be in this file yet: their part's number stays
 *  theirs (no file is written for it) and the parts after keep their numbers. */
const OPTIONAL = new Set(["GC"]);
/** A part starts at a section's BEGIN line, or, for an entry such as
 *  "O 3", at the "-- ════ SECTION O CONTINUES · O 3 " line inside it: O 3
 *  (similar questions) would take part 11 past 170 KB, so the section goes
 *  on in part 12 (both run in order; the section's registry line for O 3 is
 *  at the end of part 12). */
const marker = (s) => (/^\w+$/.test(s) ? `-- ════ BEGIN SECTION ${s} ` : `-- ════ SECTION ${s.split(" ")[0]} CONTINUES · ${s} `);

/** 170,000 bytes, not 170 × 1024: whichever way the editor counts "170 KB",
 *  a part under this runs. */
export const PART_MAX_BYTES = 170_000;

/** The parts, by number: parts[k] is part k + 1, or null for an OPTIONAL
 *  section's part that this file does not have yet. */
export function sqlParts(text) {
  const lines = text.split("\n");
  const cuts = STARTS.map((s) => {
    const i = lines.findIndex((l) => l.startsWith(marker(s)));
    if (i < 0 && !OPTIONAL.has(s)) throw new Error(`study-schema.sql has no "${marker(s).trim()}" line`);
    return i < 0 ? null : i;
  });
  const present = cuts.filter((c) => c !== null);
  for (let k = 1; k < present.length; k++) if (present[k] <= present[k - 1]) throw new Error(`section ${STARTS[cuts.indexOf(present[k])]} comes before ${STARTS[cuts.indexOf(present[k - 1])]}`);
  // Part k + 1 starts at starts[k]; a missing optional part has none.
  const starts = [0, ...cuts];
  const n = starts.length;
  const endOf = (k) => starts.slice(k + 1).find((c) => c !== null) ?? lines.length;
  const nextOf = (k) => starts.findIndex((c, j) => j > k && c !== null);
  return Array.from({ length: n }, (_, k) => {
    if (starts[k] === null) return null;
    const body = lines.slice(starts[k], endOf(k)).join("\n");
    const sections = [...body.matchAll(/^-- ════ BEGIN SECTION (\w+) /gm)].map((m) => m[1]);
    const goesOn = /^-- ════ SECTION (\w+) CONTINUES · (\w+ \d+) /.exec(body);
    // A part that starts inside a section (its CONTINUES line) names that
    // first, then any section that begins after it (part 12: O 3, then Y).
    const begun = `${sections.length === 1 ? "section" : "sections"} ${sections.join(", ")}`;
    const firstBegin = body.search(/^-- ════ BEGIN SECTION /m);
    const startsInside = goesOn && (firstBegin < 0 || goesOn.index < firstBegin);
    const what = startsInside ? `section ${goesOn[1]}, continued: ${goesOn[2]}${sections.length ? `; ${begun}` : ""}` : begun;
    const head =
      `-- ═══ study-schema.sql, part ${k + 1} of ${n} (${k === 0 ? "the start, " : ""}${what}) ═══\n` +
      `-- Generated by tools/sql-parts.mjs from supabase/study-schema.sql; do not edit.\n` +
      `-- Run parts 1 to ${n} in order, each to the end, in Supabase → SQL Editor.\n` +
      (nextOf(k) < 0 ? "" : `-- Next: part ${nextOf(k) + 1}.\n`) +
      "\n";
    // Every part ends with a newline, as the file's lines did.
    return head + body + (body.endsWith("\n") ? "" : "\n");
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const parts = sqlParts(readFileSync(SCHEMA, "utf8"));
  const name = (k) => join(DIR, `${k + 1}.sql`);
  if (process.argv.includes("--check")) {
    const stale = parts.map((p, k) => (p === null || (existsSync(name(k)) && readFileSync(name(k), "utf8") === p) ? null : `${k + 1}.sql`)).filter(Boolean);
    const extra = existsSync(DIR) ? readdirSync(DIR).filter((f) => /\.sql$/.test(f) && !parts.some((p, k) => p !== null && f === `${k + 1}.sql`)) : [];
    if (stale.length || extra.length) {
      console.error(`supabase/parts is out of date (${[...stale, ...extra].join(", ")}): run npm run sql:parts`);
      process.exit(1);
    }
    console.log(`ok: supabase/parts matches study-schema.sql (${parts.filter((p) => p !== null).length} of ${parts.length} parts)`);
  } else {
    mkdirSync(DIR, { recursive: true });
    parts.forEach((p, k) => p !== null && writeFileSync(name(k), p));
    for (const [k, p] of parts.entries()) if (p !== null) console.log(`supabase/parts/${k + 1}.sql  ${Buffer.byteLength(p).toLocaleString("en")} bytes  ${p.split("\n", 1)[0].replace(/^-- ═══ |═══$/g, "").trim()}`);
  }
}
