#!/usr/bin/env node
// Loads every Vercel function the way production loads it.
//
// Vercel's Node builder compiles api/, server/ and shared/ one file at a time
// and keeps every import specifier as written. Node 22's ESM loader then needs
// the extension on each relative import: "./batch" fails where "./batch.js"
// loads. tsc (moduleResolution "bundler") and the unit tests (tsx) resolve
// both, so on 19 Nov 2026 an import without ".js" in shared/study/examPrice.ts
// passed every check and took /api/study/ai and /api/study/work down live
// (FUNCTION_INVOCATION_FAILED) until 08614db.
//
// This does the same here: each .ts file under api/, server/ and shared/
// (tests excluded) is compiled on its own with esbuild, no bundling, into a
// throwaway folder; then it
//   - lists every relative import or export specifier without an extension
//     (with the source file it is in), and
//   - imports each api/study function in Node and checks that its default
//     export has a fetch handler, as `export default { fetch }` promises.
// Any failure exits 1.
//
//   npm run test:contract       (runs this after the SQL contract)
//   node tools/study-functions.mjs
//   STUDY_FN_KEEP=1 to keep the compiled folder for a look afterwards
import { transformSync } from "esbuild";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = mkdtempSync(join(tmpdir(), "study-functions-"));
const problems = [];

function walk(dir, visit) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, visit);
    else visit(p);
  }
}

// Relative specifiers in static imports and exports, side-effect imports and
// dynamic import("…") with a string literal. Compiled output only, so type-only
// imports (erased by esbuild, as by Vercel) never count.
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])(\.{1,2}\/[^"']*)\1/g;
const HAS_EXT = /\.(?:m?js|cjs|json)$/;

let compiled = 0;
for (const top of ["api", "server", "shared"]) {
  walk(join(root, top), (p) => {
    if (!p.endsWith(".ts") || p.endsWith(".test.ts") || p.endsWith(".d.ts")) return;
    const rel = relative(root, p);
    let code;
    try {
      ({ code } = transformSync(readFileSync(p, "utf8"), { loader: "ts", format: "esm", target: "es2022", sourcefile: rel }));
    } catch (e) {
      problems.push(`${rel}: does not compile on its own: ${String(e?.message ?? e).split("\n")[0]}`);
      return;
    }
    for (const m of code.matchAll(SPECIFIER)) {
      if (!HAS_EXT.test(m[2])) problems.push(`${rel}: imports "${m[2]}" without an extension (write "${m[2]}.js")`);
    }
    const o = join(out, rel).replace(/\.ts$/, ".js");
    mkdirSync(dirname(o), { recursive: true });
    writeFileSync(o, code);
    compiled++;
  });
}
writeFileSync(join(out, "package.json"), '{ "type": "module" }\n');
symlinkSync(join(root, "node_modules"), join(out, "node_modules"), "dir");

const fnDir = join(out, "api", "study");
const fns = readdirSync(fnDir).filter((f) => f.endsWith(".js")).sort();
const loaded = [];
for (const f of fns) {
  const name = `api${sep}study${sep}${f.replace(/\.js$/, ".ts")}`;
  try {
    const mod = await import(pathToFileURL(join(fnDir, f)).href);
    if (typeof mod.default?.fetch !== "function") problems.push(`${name}: loads, but its default export has no fetch handler`);
    else loaded.push(f.replace(/\.js$/, ""));
  } catch (e) {
    const first = String(e?.message ?? e).split("\n")[0].replaceAll(out + sep, "");
    problems.push(`${name}: does not load in Node: ${e?.code ? `${e.code}: ` : ""}${first}`);
  }
}

if (process.env.STUDY_FN_KEEP) console.log(`compiled files kept in ${out}`);
else rmSync(out, { recursive: true, force: true });

if (problems.length) {
  console.error(`study functions: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`study functions: ${compiled} files compiled one by one; ${loaded.length} of ${fns.length} functions load in Node with a fetch handler (${loaded.join(", ")})`);
process.exit(0);
