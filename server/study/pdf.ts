import type { Browser, BrowserContext, Page } from "playwright-core";
import { PRINT_CSS } from "../../shared/study/print-css.js";
import { FONT_FACES } from "./pdf-fonts.js";
import { HttpError } from "./study.js";

/* ── The server PDF of a summary (spec §4.5, design-platform §3.7; docs/study/pdf.md) ──
 * The share sheet's "קובץ PDF" sends the print layout's HTML (PrintDoc's
 * .print-doc, the reader's own rendering) to /api/study/pdf; this renders it
 * in Chromium (@sparticuz/chromium with playwright-core) as an A4 PDF with
 * the running header, "עמוד N מתוך M" on every page but the first, and the
 * table of contents' page numbers filled in.
 *
 * The HTML is the member's, so the page is bounded on every side:
 *   - a fixed head written first: a CSP (images only as data: or from the
 *     Supabase origin, styles inline, fonts data:), the fonts (pdf-fonts.ts),
 *     PRINT_CSS and the running header;
 *   - the member's HTML is parsed apart (DOMParser, inert: nothing loads or
 *     runs) and kept through an allowlist of elements and attributes before
 *     it becomes the page's body: no script, style, iframe, frame, object,
 *     embed, link, base, meta, form or SVG beyond plain shapes, no event
 *     handlers, no style attributes, links only inside the page;
 *   - JavaScript is off, and every request is aborted except data: and
 *     <supabase origin>/storage/v1/object/sign/study/<group id>/ (the CSP
 *     keeps other origins from asking at all); a picture that did not load
 *     leaves the page, so no broken-image mark is printed;
 *   - at most 600,000 bytes (api/study/pdf.ts) and one render at a time in an
 *     instance (a queue), with one browser kept per instance.
 * Nothing is cached in Storage: a cached copy keyed by the member's HTML
 * could be written by one member and served to another (docs/study/pdf.md).
 *
 * Only this module (through api/study/pdf.ts) loads Chromium or Playwright,
 * and only when a PDF is asked for; the app's bundle never does
 * (tools/study-bundle.mjs checks). */

export const MAX_HTML_BYTES = 600_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Where the group's pictures load from: its signed Storage links. */
export function figurePrefix(supabaseUrl: string, groupId: string): string {
  if (!UUID.test(groupId)) throw new HttpError(500, "pdf");
  return `${new URL(supabaseUrl).origin}/storage/v1/object/sign/study/${groupId}/`;
}

/** Whether the page may load a URL: data:, or one under the group's prefix
 *  (no encoded slashes or backslashes that a server could read as a step out). */
export function allowedRequest(url: string, prefix: string): boolean {
  if (/^data:/i.test(url)) return true;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const p = new URL(prefix);
  return (
    u.protocol === p.protocol &&
    u.origin === p.origin &&
    !u.username &&
    !u.password &&
    u.pathname.startsWith(p.pathname) &&
    !/%2f|%5c|\\/i.test(u.pathname)
  );
}

/** A CSS string: controls dropped; quotes, backslashes and angle brackets
 *  escaped, so a title cannot end the string or the style sheet. */
export function cssString(s: string): string {
  return `"${s.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").replace(/["\\<>]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}"`;
}

/** The title as the running header prints it: one line, at most 80 characters. */
export function headerTitle(title: string): string {
  const t = title
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length <= 80) return t;
  const cut = t.slice(0, 79);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 50 ? cut.lastIndexOf(" ") : 79)}…`;
}

/** "<title> · תמצית" at the top of every page but the first (PRINT_CSS's @page :first has none). */
export function runningHeader(title: string): string {
  const t = headerTitle(title);
  return `@page { @top-center { content: ${cssString(t ? `${t} · תמצית` : "תמצית")}; direction: rtl;
  font-family: "IBM Plex Sans Hebrew", "Tamtzit Symbols", sans-serif; font-size: 8.5pt; color: #8b93a1; } }`;
}

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The page Chromium prints: the fixed head, then the cleaned layout as its body.
 *  The CSP names the Supabase origin; the request filter narrows it to the group. */
export function pageHtml(body: string, o: { title: string; imgPrefix: string }): string {
  const csp = `default-src 'none'; img-src data: ${new URL(o.imgPrefix).origin}; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'`;
  return (
    `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="${attr(csp)}">` +
    // the PDF's own title (a viewer's window, the file's properties); without it, "about:blank"
    `<title>${attr(headerTitle(o.title) || "סיכום")}</title>` +
    `<style>${FONT_FACES}\n${PRINT_CSS}\n${runningHeader(o.title)}</style></head><body>${body}</body></html>`
  );
}

/* ── The allowlist, run inside Chromium (its own parser: no parser of ours to
 * disagree with the one that renders). The member's HTML is parsed with
 * DOMParser, which loads and runs nothing; disallowed elements go with what
 * is inside them, unknown ones give way to their children, and only listed
 * attributes stay. It answers the cleaned HTML and the table of contents'
 * ids. Plain JavaScript in a string, so no compiler adds helpers to it. ── */
const CLEAN_JS = String.raw`
const DROP = new Set(["script", "style", "noscript", "template", "iframe", "frame", "frameset", "object", "embed", "applet", "param",
  "link", "base", "meta", "title", "head", "form", "input", "select", "option", "optgroup", "textarea", "datalist", "output",
  "video", "audio", "source", "track", "picture", "canvas", "map", "area", "portal", "fencedframe", "xmp", "plaintext", "noembed",
  "noframes", "dialog", "slot", "marquee", "math"]);
const KEEP = new Set(["div", "section", "nav", "aside", "article", "header", "footer", "main", "p", "h1", "h2", "h3", "h4", "h5", "h6",
  "ol", "ul", "li", "dl", "dt", "dd", "a", "span", "strong", "b", "em", "i", "u", "s", "del", "ins", "mark", "small", "sub", "sup",
  "code", "pre", "kbd", "samp", "var", "blockquote", "q", "cite", "abbr", "time", "hr", "br", "wbr", "table", "caption", "colgroup",
  "col", "thead", "tbody", "tfoot", "tr", "th", "td", "figure", "figcaption", "img", "bdi", "bdo"]);
const SVG = new Set(["svg", "g", "path", "circle", "ellipse", "line", "polyline", "polygon", "rect", "title", "desc"]);
const ATTRS = new Set(["class", "id", "dir", "lang", "title", "role", "alt", "colspan", "rowspan", "scope", "headers", "start",
  "reversed", "value", "width", "height", "datetime"]);
const SVG_ATTRS = new Set(["viewbox", "d", "fill", "fill-rule", "fill-opacity", "clip-rule", "stroke", "stroke-width", "stroke-linecap",
  "stroke-linejoin", "stroke-dasharray", "stroke-opacity", "opacity", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2",
  "points", "transform", "width", "height", "preserveaspectratio", "xmlns", "class", "role", "aria-hidden", "aria-label", "focusable"]);
const HTML_NS = "http://www.w3.org/1999/xhtml";
const SVG_NS = "http://www.w3.org/2000/svg";
const doc = new DOMParser().parseFromString(html, "text/html");
function keepAttrs(el, svg) {
  for (const a of [...el.attributes]) {
    const n = a.name.toLowerCase();
    let ok;
    if (svg) ok = SVG_ATTRS.has(n) || /^data-[a-z0-9-]+$/.test(n);
    else if (n === "href") ok = el.localName === "a" && /^#[^\s]*$/.test(a.value);
    else if (n === "src") ok = el.localName === "img" && /^(https?:|data:image\/(png|jpe?g|gif|webp);)/i.test(a.value.trim());
    else ok = ATTRS.has(n) || /^(data|aria)-[a-z0-9-]+$/.test(n);
    if (!ok) el.removeAttribute(a.name);
  }
}
function clean(node) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === 3) continue;
    if (child.nodeType !== 1) {
      child.remove();
      continue;
    }
    const name = child.localName;
    const ns = child.namespaceURI;
    if (ns === SVG_NS) {
      if (!SVG.has(name)) {
        child.remove();
        continue;
      }
      keepAttrs(child, true);
      clean(child);
      continue;
    }
    if (ns !== HTML_NS || DROP.has(name)) {
      child.remove();
      continue;
    }
    clean(child);
    if (KEEP.has(name)) keepAttrs(child, false);
    else child.replaceWith(...child.childNodes);
  }
}
clean(doc.body);
const ids = [...doc.body.querySelectorAll(".pd-pg[data-pg]")].map((el) => el.getAttribute("data-pg"));
return { html: doc.body.innerHTML, ids };`;

/** Pictures that did not load (blocked, missing or too slow) leave the page,
 *  with their figure when it held only them. Answers how many went. */
const UNLOADED_JS = String.raw`
let n = 0;
for (const img of [...document.images]) {
  if (img.complete && img.naturalWidth > 0) continue;
  const fig = img.closest("figure");
  if (fig && fig.querySelectorAll("img").length === 1) fig.remove();
  else img.remove();
  n += 1;
}
return n;`;

/** The table of contents' numbers, written into the printed page (pass 2 and 3). */
const FILL_JS = String.raw`
for (const el of document.querySelectorAll(".pd-pg[data-pg]")) {
  const n = pages[el.getAttribute("data-pg")];
  el.textContent = n ? String(n) : "";
}
return true;`;

// eslint-disable-next-line @typescript-eslint/no-implied-eval -- page code, built once from a constant
const cleanInPage = new Function("html", CLEAN_JS) as (html: string) => { html: string; ids: string[] };
// eslint-disable-next-line @typescript-eslint/no-implied-eval -- page code, built once from a constant
const fillInPage = new Function("pages", FILL_JS) as (pages: Record<string, number>) => boolean;
// eslint-disable-next-line @typescript-eslint/no-implied-eval -- page code, built once from a constant
const unloadedInPage = new Function(UNLOADED_JS) as () => number;
/** Waits for the page's fonts (data: woff2, decoded as the layout first needs them). */
// eslint-disable-next-line @typescript-eslint/no-implied-eval -- page code, built once from a constant
const fontsInPage = new Function("return document.fonts.ready.then(() => document.fonts.size);") as () => Promise<number>;

/* ── One render at a time in an instance ──
 * Fluid compute can run two invocations in one instance (2 GB), and one
 * Chromium needs most of it, so renders wait their turn. A job that has
 * waited `waitMs` gives up ("pdf", 503) before it starts. */
let tail: Promise<unknown> = Promise.resolve();
const noop = () => undefined;
export function serial<T>(job: () => Promise<T>, waitMs = Number.POSITIVE_INFINITY): Promise<T> {
  const ahead = tail;
  let gaveUp = false;
  const run = ahead.then(() => (gaveUp ? Promise.reject(new HttpError(503, "pdf")) : job()));
  tail = run.then(noop, noop);
  if (!Number.isFinite(waitMs)) return run;
  return new Promise<T>((ok, no) => {
    const timer = setTimeout(() => {
      gaveUp = true;
      no(new HttpError(503, "pdf"));
    }, waitMs);
    void ahead.then(() => clearTimeout(timer));
    run.then(ok, no);
  });
}

/* ── The browser ──
 * @sparticuz/chromium's headless shell (extracted to /tmp on the first
 * call), or STUDY_PDF_CHROMIUM, a local Chromium for tests and development.
 * Two of @sparticuz's flags are left out: --disable-web-security and
 * --allow-running-insecure-content would weaken the page's limits. */
const UNSAFE_ARGS = new Set(["--disable-web-security", "--allow-running-insecure-content"]);
let browser: Promise<Browser> | null = null;

async function launch(): Promise<Browser> {
  const { chromium: pw } = await import("playwright-core");
  const local = process.env.STUDY_PDF_CHROMIUM?.trim();
  if (local) return pw.launch({ executablePath: local, headless: true, args: ["--font-render-hinting=none", "--disable-gpu"] });
  const { default: chromium } = await import("@sparticuz/chromium");
  chromium.setGraphicsMode = false;
  return pw.launch({ executablePath: await chromium.executablePath(), headless: true, args: chromium.args.filter((a) => !UNSAFE_ARGS.has(a)) });
}

async function getBrowser(): Promise<Browser> {
  if (browser) {
    const b = await browser.catch(() => null);
    if (b?.isConnected()) return b;
    browser = null;
  }
  browser = launch();
  return browser;
}

/** Closes the instance's browser (tests; a crashed one is replaced on the next render). */
export async function closeBrowser(): Promise<void> {
  const b = browser;
  browser = null;
  if (b) await (await b.catch(() => null))?.close().catch(noop);
}

/* ── Page numbers from the PDF itself ──
 * Chromium writes a named destination for every link target in the page:
 * the table of contents' headings. pdf.js (the repo's pdfjs-dist, legacy
 * build for Node, its worker in this thread) reads each one's page. */
type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let pdfjs: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  pdfjs ??= (async () => {
    const g = globalThis as { pdfjsWorker?: unknown };
    // A static specifier, so Vercel's tracing ships the worker with the function.
    // @ts-expect-error -- pdf.js ships no types for its worker module
    g.pdfjsWorker ??= await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
    return import("pdfjs-dist/legacy/build/pdf.mjs");
  })();
  return pdfjs;
}

/** A PDF's page count and the page of each named destination asked for (0: none). */
export async function readPdf(pdf: Uint8Array, ids: string[]): Promise<{ pages: number; at: Record<string, number> }> {
  const { getDocument } = await loadPdfJs();
  const task = getDocument({ data: new Uint8Array(pdf), disableFontFace: true, useSystemFonts: false, useWasm: false, useWorkerFetch: false, verbosity: 0 });
  try {
    const doc = await task.promise;
    const at: Record<string, number> = {};
    for (const id of new Set(ids)) {
      const dest = await doc.getDestination(id).catch(() => null);
      const ref = Array.isArray(dest) ? dest[0] : null;
      at[id] = ref && typeof ref === "object" ? (await doc.getPageIndex(ref as never)) + 1 : 0;
    }
    return { pages: doc.numPages, at };
  } finally {
    await task.destroy();
  }
}

export type RenderOptions = {
  /** The lecture's title, for the running header. */
  title: string;
  /** figurePrefix(): the one place pictures may load from. */
  imgPrefix: string;
  /** Milliseconds the pictures may take to load (then the PDF is made with what came). */
  loadMs?: number;
  /** Milliseconds to wait for the instance's renderer before giving up (503). */
  waitMs?: number;
};
export type Rendered = {
  pdf: Uint8Array;
  pages: number;
  /** The table of contents as printed: each heading's number ({} without one). */
  toc: Record<string, number>;
  /** Where each heading is in the final PDF (its named destination's page). */
  at: Record<string, number>;
  /** How many times the page was printed (1 without a table of contents, else 2 or 3). */
  passes: number;
  /** Requests the page made and the filter aborted. */
  blocked: string[];
  /** Pictures left out because they did not load. */
  dropped: number;
  started: number;
  ended: number;
};

const PDF_OPTIONS = { preferCSSPageSize: true, printBackground: true, tagged: true, outline: false } as const;

/** The PDF of a print layout: queued, then rendered in a fresh context of the instance's browser. */
export function renderPdf(html: string, o: RenderOptions): Promise<Rendered> {
  return serial(() => renderNow(html, o), o.waitMs);
}

async function renderNow(html: string, o: RenderOptions): Promise<Rendered> {
  const started = Date.now();
  const blocked: string[] = [];
  let context: BrowserContext | null = null;
  try {
    const b = await getBrowser();
    context = await b.newContext({ javaScriptEnabled: false, serviceWorkers: "block", acceptDownloads: false });
    await context.route("**/*", (route) => {
      const r = route.request();
      if (r.method() === "GET" && allowedRequest(r.url(), o.imgPrefix)) return route.continue();
      blocked.push(r.url());
      return route.abort("blockedbyclient");
    });
    const page: Page = await context.newPage();
    const cleaned = await page.evaluate(cleanInPage, html);
    // Print media from the start: the layout shows only in print, and its fonts load with the first layout.
    await page.emulateMedia({ media: "print" });
    await page.setContent(pageHtml(cleaned.html, o), { waitUntil: "domcontentloaded", timeout: 15_000 });
    await page.waitForLoadState("load", { timeout: o.loadMs ?? 20_000 }).catch(noop); // a slow picture: print what came
    const dropped = await page.evaluate(unloadedInPage);
    await page.evaluate(fontsInPage);
    const ids = cleaned.ids.filter((id): id is string => typeof id === "string" && id.length > 0);
    let pdf = await page.pdf(PDF_OPTIONS);
    let read = await readPdf(pdf, ids);
    let passes = 1;
    let toc: Record<string, number> = {};
    // Pass 2 writes the numbers; a pass 3 when writing them moved a heading (a longer table of contents).
    while (ids.length && passes < 3) {
      toc = read.at;
      await page.evaluate(fillInPage, toc);
      pdf = await page.pdf(PDF_OPTIONS);
      read = await readPdf(pdf, ids);
      passes += 1;
      if (ids.every((id) => read.at[id] === toc[id])) break;
    }
    return { pdf, pages: read.pages, toc, at: read.at, passes, blocked, dropped, started, ended: Date.now() };
  } catch (e) {
    // A browser that died with the render is replaced on the next one.
    if (!(await browser?.catch(() => null))?.isConnected()) browser = null;
    throw e;
  } finally {
    await context?.close().catch(noop);
  }
}
