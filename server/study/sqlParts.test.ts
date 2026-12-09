import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

// The tool itself, loaded at run time (not bundled into the test, where it
// would take the test's file for its own command line).
const tool = (): Promise<{ PART_MAX_BYTES: number; sqlParts: (text: string) => Array<string | null> }> =>
  import(pathToFileURL(join(process.cwd(), "tools", "sql-parts.mjs")).href);

// supabase/parts/1.sql … 19.sql are study-schema.sql cut for the SQL Editor
// (tools/sql-parts.mjs). A schema change without `npm run sql:parts` would
// leave someone running the old SQL in parts. Part 18 is section GC's, built
// on its own branch: until it is in the file, there is no 18.sql, and ED keeps 19.
const GC_HERE = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8").includes("-- ════ BEGIN SECTION GC ");
test("supabase/parts is study-schema.sql as it is now, in 19 parts (18 is GC's, when it is there)", () => {
  const r = spawnSync(process.execPath, [join(process.cwd(), "tools", "sql-parts.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  assert.match(r.stdout, GC_HERE ? /\(19 of 19 parts\)/ : /\(18 of 19 parts\)/);
});

// Supabase's SQL Editor does not run a much bigger paste: every part,
// as made now and as written in supabase/parts, is at most 170 KB.
test("every part is at most 170 KB", async () => {
  const { PART_MAX_BYTES, sqlParts } = await tool();
  assert.equal(PART_MAX_BYTES, 170_000, "the smaller reading of 170 KB");
  const all = sqlParts(readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8"));
  assert.equal(all.length, 19);
  assert.equal(all[17] === null, !GC_HERE, "part 18 is there exactly when section GC is");
  const parts = all.map((p) => p ?? "");
  all.forEach((p, k) => p !== null && assert.match(p, new RegExp(`^-- ═══ study-schema\\.sql, part ${k + 1} of 19 \\(`), `part ${k + 1}'s header`));
  all.forEach((p, k) => {
    if (p === null) return;
    const made = Buffer.byteLength(p);
    const written = readFileSync(join(process.cwd(), "supabase", "parts", `${k + 1}.sql`)).length;
    assert.ok(made <= PART_MAX_BYTES, `part ${k + 1} is ${made} bytes`);
    assert.ok(written <= PART_MAX_BYTES, `parts/${k + 1}.sql is ${written} bytes`);
  });
  assert.match(parts[7], /^-- ═══ study-schema\.sql, part 8 of 19 \(section S\) ═══/);
  // Part 9: the personal code, then notifications (R), which ship before the
  // wave's other sections (Yoad, 26 Nov 2026).
  assert.match(parts[8], /^-- ═══ study-schema\.sql, part 9 of 19 \(sections I, R\) ═══/);
  // Part 10: practice sets (L), which would take part 9 past 170 KB.
  assert.match(parts[9], /^-- ═══ study-schema\.sql, part 10 of 19 \(section L\) ═══/);
  // Part 11: uploaded sheets (O). O 1 followed L in part 10; O 2 (the sheet
  // reader, open and numeric forms) would take part 10 past 170 KB.
  assert.match(parts[10], /^-- ═══ study-schema\.sql, part 11 of 19 \(section O\) ═══/);
  // Part 12: section O goes on at O 3 (similar questions), which would take
  // part 11 past 170 KB; the cut is O's own "SECTION O CONTINUES · O 3" line.
  // Section Y (models: routes and the comparison) follows O 3 in part 12, which stays under 170 KB with it.
  assert.match(parts[11], /^-- ═══ study-schema\.sql, part 12 of 19 \(section O, continued: O 3; section Y\) ═══/);
  assert.match(parts[11], /^-- ════ SECTION O CONTINUES · O 3 /m);
  assert.match(parts[11], /insert into study_private\.schema_sections \(section, version\) values \('O', 3\)/);
  assert.match(parts[11], /^-- ════ END SECTION O ════$/m);
  const y = parts[11].indexOf("-- ════ BEGIN SECTION Y ");
  assert.ok(y > parts[11].indexOf("-- ════ END SECTION O ════"), "Y after O 3");
  assert.match(parts[11].slice(y), /insert into study_private\.schema_sections \(section, version\) values \('Y', 1\)\non conflict[^\n]*\n-- ════ END SECTION Y ════\n$/);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16]) assert.ok(!parts[k].includes("BEGIN SECTION Y"), `section Y only in part 12, not ${k + 1}`);
  // Part 13: section D (practice first), alone, so the owner can run it again
  // for each slice (D 1 to D 7); it starts with a check that names any section
  // it needs and does not find, and ends with D's registry line.
  assert.match(parts[12], /^-- ═══ study-schema\.sql, part 13 of 19 \(section D\) ═══/);
  assert.match(parts[12], /^-- Next: part 14\.$/m);
  assert.match(parts[12], /^-- ════ BEGIN SECTION D /m);
  assert.match(parts[12], /raise exception 'section D needs % first \(run parts 1 to 12, then part 13\)'/);
  assert.match(parts[12], /insert into study_private\.schema_sections \(section, version\) values \('D', 3\)\non conflict[^\n]*\n-- ════ END SECTION D ════\n$/);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16]) assert.ok(!parts[k].includes("SECTION D "), `section D only in part 13, not ${k + 1}`);
  // Part 14: section TL (a lecture's title and its Hebrew line), after D, so
  // part 13 stays D's alone; it starts with a check that names the sections it
  // needs, and ends with TL's registry line.
  assert.match(parts[13], /^-- ═══ study-schema\.sql, part 14 of 19 \(section TL\) ═══/);
  assert.match(parts[13], /^-- Next: part 15\.$/m);
  assert.match(parts[13], /^-- ════ BEGIN SECTION TL /m);
  assert.match(parts[13], /raise exception 'section TL needs % first \(run parts 1 to 13, then part 14\)'/);
  assert.match(parts[13], /insert into study_private\.schema_sections \(section, version\) values \('TL', 1\)\non conflict[^\n]*\n-- ════ END SECTION TL ════\n$/);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16]) assert.ok(!parts[k].includes("SECTION TL "), `section TL only in part 14, not ${k + 1}`);
  // Part 15: section DR (הדוקטור, docs/study/doctor.md), alone after TL, so its
  // release is one part; it starts with the check of the sections it needs,
  // and ends with DR's registry line.
  assert.match(parts[14], /^-- ═══ study-schema\.sql, part 15 of 19 \(section DR\) ═══/);
  assert.match(parts[14], /^-- Next: part 16\.$/m);
  assert.match(parts[14], /raise exception 'section DR needs % first \(run parts 1 to 14, then part 15\)'/);
  assert.match(parts[14], /insert into study_private\.schema_sections \(section, version\) values \('DR', 1\)\non conflict[^\n]*\n-- ════ END SECTION DR ════\n$/);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16]) assert.ok(!parts[k].includes("SECTION DR "), `section DR only in part 15, not ${k + 1}`);
  // Part 16: section WT (exam and practice files with weights, docs/study/weights.md),
  // alone after DR, so its release is one part; it starts with the check of the
  // sections it needs, and ends with WT's registry line.
  assert.match(parts[15], /^-- ═══ study-schema\.sql, part 16 of 19 \(section WT\) ═══/);
  assert.match(parts[15], /^-- Next: part 17\.$/m);
  assert.match(parts[15], /raise exception 'section WT needs % first \(run parts 1 to 15, then part 16\)'/);
  assert.match(parts[15], /insert into study_private\.schema_sections \(section, version\) values \('WT', 1\)\non conflict[^\n]*\n-- ════ END SECTION WT ════\n$/);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17]) assert.ok(!parts[k].includes("SECTION WT "), `section WT only in part 16, not ${k + 1}`);
  // Part 17: section SM (how a summary is written, and its versions,
  // docs/study/summaries.md), alone after WT, so its release is one part; it
  // starts with the check of the sections it needs, and ends with SM's registry line.
  assert.match(parts[16], /^-- ═══ study-schema\.sql, part 17 of 19 \(section SM\) ═══/);
  assert.match(parts[16], GC_HERE ? /^-- Next: part 18\.$/m : /^-- Next: part 19\.$/m, "the next part there is");
  assert.match(parts[16], /raise exception 'section SM needs % first \(run parts 1 to 16, then part 17\)'/);
  assert.match(parts[16], /insert into study_private\.schema_sections \(section, version\) values \('SM', 1\)\non conflict[^\n]*\n-- ════ END SECTION SM ════\n$/);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18]) assert.ok(!parts[k].includes("SECTION SM "), `section SM only in part 17, not ${k + 1}`);
  // Part 18: section GC (the group's chat, docs/study/group-chat.md), alone
  // after SM, when it is there: the check of the sections it needs, and GC's
  // registry line at its end.
  if (GC_HERE) {
    assert.match(parts[17], /^-- ═══ study-schema\.sql, part 18 of 19 \(section GC\) ═══/);
    assert.match(parts[17], /^-- Next: part 19\.$/m);
    assert.match(parts[17], /raise exception 'section GC needs % first \(run parts 1 to 17, then part 18\)'/);
    assert.match(parts[17], /insert into study_private\.schema_sections \(section, version\) values \('GC', 1\)\non conflict[^\n]*\n-- ════ END SECTION GC ════\n$/);
    for (let k = 0; k < 19; k++) if (k !== 17) assert.ok(!parts[k].includes("SECTION GC "), `section GC only in part 18, not ${k + 1}`);
  }
  // Part 19: section ED (free editing, docs/study/free-edit.md), alone, after
  // SM (and after GC's part 18 when it is there; ED does not need it): the
  // check of the sections it needs, and ED's registry line at its end.
  assert.match(parts[18], /^-- ═══ study-schema\.sql, part 19 of 19 \(section ED\) ═══/);
  assert.ok(!parts[18].includes("-- Next: part"), "the last part names no next part");
  assert.match(parts[18], /raise exception 'section ED needs % first \(run parts 1 to 17, then part 19\)'/);
  assert.match(parts[18], /values \(1, 'F', 1\), \(2, 'W', 2\), \(3, 'K', 2\)\) n\(ord, section, version\)/);
  assert.ok(!/\('GC', \d+\)\) n\(ord/.test(parts[18]), "ED does not need GC");
  assert.match(parts[18], /insert into study_private\.schema_sections \(section, version\) values \('ED', 1\)\non conflict[^\n]*\n-- ════ END SECTION ED ════\n$/);
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]) assert.ok(!parts[k].includes("SECTION ED "), `section ED only in part 19, not ${k + 1}`);
  const text = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8");
  assert.ok(text.includes("-- ════ END SECTION Y ════\n\n-- ════ BEGIN SECTION D "), "one blank line between Y's end and D");
  assert.ok(text.includes("-- ════ END SECTION D ════\n\n-- ════ BEGIN SECTION TL "), "one blank line between D's end and TL");
  assert.ok(text.includes("-- ════ END SECTION TL ════\n\n-- ════ BEGIN SECTION DR "), "one blank line between TL's end and DR");
  assert.ok(text.includes("-- ════ END SECTION DR ════\n\n-- ════ BEGIN SECTION WT "), "one blank line between DR's end and WT");
  assert.ok(text.includes("-- ════ END SECTION WT ════\n\n-- ════ BEGIN SECTION SM "), "one blank line between WT's end and SM");
  assert.ok(text.includes(GC_HERE ? "-- ════ END SECTION GC ════\n\n-- ════ BEGIN SECTION ED " : "-- ════ END SECTION SM ════\n\n-- ════ BEGIN SECTION ED "), "one blank line before ED");
  assert.ok(text.endsWith("-- ════ END SECTION ED ════\n"), "ED ends the file");
});

// Part 1 revokes the members' insert on study_lectures and gives back the
// upload's columns (W2). Section TL's title_source is one of them once TL has
// run, so running part 1 again (as a later section's release may ask) keeps
// the upload working.
test("part 1 gives title_source back to the upload once section TL is there", async () => {
  const { sqlParts } = await tool();
  const parts = sqlParts(readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8"));
  const w2 = parts[0].indexOf("revoke insert on public.study_lectures from authenticated;");
  assert.ok(w2 > 0);
  const after = parts[0].slice(w2, w2 + 900);
  assert.match(after, /attname = 'title_source'[\s\S]*grant insert \(title_source\) on public\.study_lectures to authenticated;/);
  assert.match(parts[13], /^grant insert \(title_source\) on public\.study_lectures to authenticated;$/m);
});

// The same for section SM's style: part 1 gives it back to the upload once
// SM has run, and the writer's input returns it in both texts of
// study_writing_input (W's in part 1 and SM's in part 17), so running part 1
// again never writes a lecture in the default style it was not asked for.
test("part 1 gives style back to the upload, and both writer inputs return it", async () => {
  const { sqlParts } = await tool();
  const text = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8");
  const parts = sqlParts(text);
  const w2 = parts[0].indexOf("revoke insert on public.study_lectures from authenticated;");
  const after = parts[0].slice(w2, w2 + 1400);
  assert.match(after, /attname = 'style'[\s\S]*grant insert \(style\) on public\.study_lectures to authenticated;/);
  assert.match(parts[16], /^grant insert \(style\) on public\.study_lectures to authenticated;$/m);
  const defs = [...text.matchAll(/create or replace function public\.study_writing_input\(p_lecture uuid, p_with_transcript boolean default false, p_key text default null\)\n[\s\S]*?\n\$\$;/g)].map((m) => m[0]);
  assert.equal(defs.length, 2, "one in W, one in SM");
  assert.equal(defs[0], defs[1]);
  assert.match(defs[0], /'style', to_jsonb\(l\) -> 'style'\)/);
  assert.ok(text.indexOf(defs[0]) < text.indexOf("-- ════ BEGIN SECTION Q ") && text.lastIndexOf(defs[0]) > text.indexOf("-- ════ BEGIN SECTION SM "));
});

// Section L (practice sets, OD14) redefines study_private.kind_on so the
// question-writing kinds obey the switch questions_paid, and section F
// carries the same text: running part 1 again after part 10 keeps it.
test("kind_on: section F and section L define it with the same text", () => {
  const text = readFileSync(join(process.cwd(), "supabase", "study-schema.sql"), "utf8");
  const defs = [...text.matchAll(/create or replace function study_private\.kind_on\(p_kind text\)\n[\s\S]*?\n\$\$;/g)].map((m) => m[0]);
  assert.equal(defs.length, 2, "one in F, one in L");
  assert.equal(defs[0], defs[1]);
  assert.match(defs[0], /'practice', 'solver', 'reword', 'style', 'points', 'bank'\) then study_private\.feature_on\('questions_paid'\)/);
  // Section O 3: the similar questions' kind obeys the switch similar (D22), in both texts.
  assert.match(defs[0], /when p_kind = 'similar' then study_private\.feature_on\('similar'\)/);
  const f = text.indexOf("-- ════ BEGIN SECTION F");
  const l = text.indexOf("-- ════ BEGIN SECTION L ");
  assert.ok(f >= 0 && l > f && text.indexOf(defs[0]) < l && text.lastIndexOf(defs[0]) > l);
});
