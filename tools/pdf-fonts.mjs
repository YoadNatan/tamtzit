#!/usr/bin/env node
// Writes server/study/pdf-fonts.ts: the server PDF's fonts as data: woff2
// @font-face rules (docs/study/pdf.md). The PDF's page loads nothing from the
// network (its CSP allows fonts only as data:), and @sparticuz/chromium brings
// one system font (Open Sans, no Hebrew), so every face the layout names is
// embedded here:
//
//   - "IBM Plex Sans Hebrew" 400 and 700, the text: @fontsource's Hebrew,
//     Latin and Latin Extended cuts, unchanged, with their unicode-range;
//   - "Frank Ruhl Libre" 700, the title page's title: the same three cuts;
//   - "Tamtzit Symbols" 400 and 700, the fallback for what Plex lacks: Greek
//     (β), super- and subscripts, arrows, math, letterlike signs, shapes and
//     check marks, cut from DejaVu Sans (and its bold) with pyftsubset. It
//     also holds the Latin letters and digits, so a letter with a combining
//     mark Plex lacks (p̂) falls back as one cluster.
//
// Licences: IBM Plex Sans Hebrew and Frank Ruhl Libre are under the SIL Open
// Font License 1.1 (embedding in documents is allowed; the files are used as
// @fontsource ships them). DejaVu Sans is free (the Bitstream Vera licence
// for the original glyphs, the Arev licence for Tavmjong Bah's, public domain
// for DejaVu's changes): it may be modified and redistributed, a modified font
// must not be named "Bitstream", "Vera", "Arev" or "Tavmjong Bah", and the
// copyright and permission notices go with it, so the cut keeps every entry
// of the name table (licence included) and its name, "DejaVu Sans".
//
// The packages are devDependencies, read only here; the output is committed,
// so production never runs this. Run it again after a font package changes:
//
//   node tools/pdf-fonts.mjs
//
// It needs Python's fontTools with Brotli for the cut (pip install
// fonttools brotli; pyftsubset on the PATH).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const nm = (...p) => join(root, "node_modules", ...p);

/** @fontsource's ranges for its cuts (hebrew.css, latin.css, latin-ext.css of 5.3.0). */
const RANGES = {
  hebrew: "U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F",
  latin:
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  "latin-ext":
    "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
};

/** What "Tamtzit Symbols" holds (and its unicode-range). */
const SYMBOLS = [
  "U+0030-0039", // digits, for clusters (x², a combining mark on a digit)
  "U+0041-005A",
  "U+0061-007A", // Latin letters, for a letter with a combining mark Plex lacks
  "U+0300-036F", // combining marks (p̂, x̄)
  "U+0370-03FF", // Greek
  // General Punctuation that Plex lacks (Plex keeps its own – — ‘ ’ “ ” • …):
  "U+2000-200A", // spaces (thin, hair, figure…)
  "U+2010-2012", // ‐ ‑ ‒: the app writes 10‑90% and β‑lactam with a non-breaking hyphen (rich.tsx)
  "U+2015-2017",
  "U+201B",
  "U+201F",
  "U+2021",
  "U+2023-2025",
  "U+2027",
  "U+202F-205F", // narrow no-break space, per mille, primes (f′), other punctuation
  "U+2070-209F", // superscripts and subscripts
  "U+2100-214F", // letterlike (ℝ, ℓ, ℃)
  "U+2150-218F", // number forms (⅓, Ⅳ)
  "U+2190-21FF", // arrows
  "U+2200-22FF", // math operators
  "U+2300-23FF", // technical (⌀, ⌈ ⌉)
  "U+2460-24FF", // enclosed numbers
  "U+25A0-25FF", // shapes
  "U+2605-2606", // ★ ☆
  "U+2610-2612", // ☐ ☑ ☒
  "U+2640-2642", // ♀ ♂
  "U+26A0-26A1", // ⚠ ⚡
  "U+2713-2718", // ✓ ✔ ✕ ✖ ✗ ✘
  "U+27C0-27FF", // math brackets, long arrows
  "U+2980-29FF",
  "U+2A00-2AFF", // more math operators
].join(",");

const b64 = (file) => readFileSync(file).toString("base64");
const face = (family, weight, data, range) =>
  `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${data}) format("woff2");unicode-range:${range}}`;

const faces = [];
const sizes = [];
for (const [pkg, family, weights] of [
  ["ibm-plex-sans-hebrew", "IBM Plex Sans Hebrew", [400, 700]],
  ["frank-ruhl-libre", "Frank Ruhl Libre", [700]],
]) {
  for (const w of weights)
    for (const cut of ["hebrew", "latin", "latin-ext"]) {
      const file = nm("@fontsource", pkg, "files", `${pkg}-${cut}-${w}-normal.woff2`);
      const data = b64(file);
      sizes.push([`${pkg} ${cut} ${w}`, readFileSync(file).length]);
      faces.push(face(family, w, data, RANGES[cut]));
    }
}

const tmp = mkdtempSync(join(tmpdir(), "pdf-fonts-"));
try {
  for (const [ttf, w] of [
    ["DejaVuSans.ttf", 400],
    ["DejaVuSans-Bold.ttf", 700],
  ]) {
    const out = join(tmp, `symbols-${w}.woff2`);
    execFileSync(
      "pyftsubset",
      [
        nm("dejavu-fonts-ttf", "ttf", ttf),
        `--unicodes=${SYMBOLS}`,
        "--flavor=woff2",
        "--layout-features=*",
        "--name-IDs=*",
        "--name-legacy",
        "--name-languages=*",
        "--no-hinting",
        "--drop-tables+=FFTM",
        `--output-file=${out}`,
      ],
      { stdio: ["ignore", "ignore", "inherit"] },
    );
    sizes.push([`dejavu ${w}`, readFileSync(out).length]);
    faces.push(face("Tamtzit Symbols", w, b64(out), SYMBOLS));
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const version = (pkg) => JSON.parse(readFileSync(nm(...pkg.split("/"), "package.json"), "utf8")).version;
const header = `/* Generated by tools/pdf-fonts.mjs: do not edit by hand (docs/study/pdf.md).
 * The server PDF's fonts, as data: woff2 (its page loads nothing else):
 * IBM Plex Sans Hebrew 400/700 (@fontsource/ibm-plex-sans-hebrew ${version("@fontsource/ibm-plex-sans-hebrew")}) and
 * Frank Ruhl Libre 700 (@fontsource/frank-ruhl-libre ${version("@fontsource/frank-ruhl-libre")}), both SIL Open Font
 * License 1.1, unchanged; "Tamtzit Symbols" 400/700, a cut of DejaVu Sans and
 * DejaVu Sans Bold (dejavu-fonts-ttf ${version("dejavu-fonts-ttf")}: the Bitstream Vera and Arev
 * licences, DejaVu's changes public domain), its name table and notices kept. */
`;
const body = `${header}
export const FONT_FACES = ${JSON.stringify(faces.join("\n"))};
`;
writeFileSync(join(root, "server", "study", "pdf-fonts.ts"), body);
const total = sizes.reduce((n, [, s]) => n + s, 0);
for (const [name, s] of sizes) console.log(`${name.padEnd(36)} ${String(s).padStart(7)} B`);
console.log(`server/study/pdf-fonts.ts: ${faces.length} faces, ${total.toLocaleString("en")} B of woff2, ${Buffer.byteLength(body).toLocaleString("en")} B written`);
