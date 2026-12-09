import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import pdfApi from "../../api/study/pdf.js";
import { flagsFrom } from "../../shared/study/flags.js";
import { allowedRequest, closeBrowser, cssString, figurePrefix, headerTitle, MAX_HTML_BYTES, pageHtml, readPdf, renderPdf, runningHeader, serial } from "./pdf.js";
import { HttpError, REQUIRED_SCHEMA } from "./study.js";

/* W3, the server PDF (docs/study/pdf.md): server/study/pdf.ts renders a
 * print layout in a local Chromium (STUDY_PDF_CHROMIUM, else the one
 * Playwright keeps at /opt/pw-browsers/chromium; without either the render
 * tests are skipped), and api/study/pdf.ts runs against local mocks of Auth,
 * PostgREST and Storage. The PDFs are read back with the repo's pdf.js:
 * their pages, text, named destinations and fonts. Nothing leaves the
 * machine: the pictures come from the mocks, and a second local server
 * stands for every other site. */

const LOCAL_CHROMIUM = "/opt/pw-browsers/chromium";
if (!process.env.STUDY_PDF_CHROMIUM && existsSync(LOCAL_CHROMIUM)) process.env.STUDY_PDF_CHROMIUM = LOCAL_CHROMIUM;
const noBrowser = process.env.STUDY_PDF_CHROMIUM ? false : "no local Chromium: set STUDY_PDF_CHROMIUM";

const KEY = "k-0123456789abcdef0123456789abcdef";
const LECTURE = "11111111-0000-4000-8000-000000000001";
const GROUP = "22222222-0000-4000-8000-000000000002";
const OTHER_GROUP = "22222222-0000-4000-8000-0000000000ff";
const USER = "33333333-0000-4000-8000-000000000003";
const TITLE = "תרופות אנטי-פרזיטריות: Antiparasitic drugs";
const lecture = { id: LECTURE, group_id: GROUP, course: "פרמקולוגיה", title: TITLE, lecturer: "ד״ר דוגמה", lecture_date: null, source_kind: "pptx", slides: [] };
// A 1×1 PNG: what the mock's Storage answers for a picture.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

// ── The mocks: Supabase (Auth, PostgREST, Storage's signed links) and another site ──
type Hit = { path: string; method: string; body: string };
let hits: Hit[] = [];
let elsewhere: string[] = [];
let member = true;
let reservations: Array<Record<string, unknown>> = [];
let settled: Array<Record<string, unknown>> = [];
let SUPA = "";
let OTHER = "";

const readAll = (req: IncomingMessage) =>
  new Promise<string>((ok) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
  });
const send = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

const supabase = createServer(async (req, res) => {
  const body = await readAll(req);
  const url = new URL(req.url ?? "/", "http://x");
  const p = url.pathname;
  hits.push({ path: p, method: req.method ?? "", body });
  if (p === "/auth/v1/user") return send(res, 200, { id: USER, aud: "authenticated", role: "authenticated" });
  if (p === "/rest/v1/rpc/study_schema") return send(res, 200, { ...REQUIRED_SCHEMA });
  if (p === "/rest/v1/study_lectures" && req.method === "GET") return send(res, 200, member && url.searchParams.get("id") === `eq.${LECTURE}` ? [lecture] : []);
  if (p === "/rest/v1/rpc/study_reserve") {
    // study_reserve's daily count: the member's rows of the kind today.
    const a = JSON.parse(body) as Record<string, unknown>;
    const today = reservations.filter((r) => r.p_kind === a.p_kind).length;
    if (typeof a.p_daily === "number" && today >= a.p_daily) return send(res, 400, { code: "P0001", details: null, hint: null, message: "daily_limit" });
    reservations.push(a);
    return send(res, 200, 100 + reservations.length);
  }
  if (p === "/rest/v1/rpc/study_settle") {
    settled.push(JSON.parse(body) as Record<string, unknown>);
    return send(res, 200, true);
  }
  if (p.startsWith("/storage/v1/object/sign/study/")) {
    res.writeHead(200, { "content-type": "image/png" });
    return res.end(PNG);
  }
  send(res, 404, { message: `unmocked ${req.method} ${p}` });
});
// Every other site: nothing on the page may reach it.
const other = createServer((req, res) => {
  elsewhere.push(req.url ?? "/");
  res.writeHead(200, { "content-type": "image/png" });
  res.end(PNG);
});

const listen = (s: Server) => new Promise<number>((ok) => s.listen(0, "127.0.0.1", () => ok((s.address() as AddressInfo).port)));
before(async () => {
  const [a, b] = await Promise.all([listen(supabase), listen(other)]);
  SUPA = `http://127.0.0.1:${a}`;
  OTHER = `http://127.0.0.1:${b}`;
  delete process.env.VITE_STUDY_SUPABASE_URL;
  delete process.env.VITE_STUDY_SUPABASE_ANON_KEY;
  Object.assign(process.env, { VITE_SUPABASE_URL: SUPA, VITE_SUPABASE_ANON_KEY: "anon-key", STUDY_WORKER_KEY: KEY });
});
after(async () => {
  await closeBrowser();
  for (const s of [supabase, other]) {
    s.closeAllConnections();
    s.close();
  }
});
beforeEach(() => {
  hits = [];
  elsewhere = [];
  member = true;
  reservations = [];
  settled = [];
});

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const TOKEN = `${b64({ alg: "HS256" })}.${b64({ sub: USER, exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const post = (body: unknown, token: string | null = TOKEN) =>
  pdfApi.fetch(
    new Request("http://localhost/api/study/pdf", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

/* ── A print layout as PrintDoc lays one out ── */
const HEADS: Array<[id: string, level: number, text: string]> = [
  ["p-s0-h1", 2, "מנגנון פעולה"],
  ["p-s0-h2", 3, "פרמקוקינטיקה: t½ ו-β"],
  ["p-s1-h1", 2, "תופעות לוואי"],
  ["p-s1-h2", 3, "עמידות"],
];
const para = (i: number) =>
  `<p data-blk="${i}">פסקה ${i}: Chloroquine מצטברת בוואקואולה של הטפיל ומעכבת את פילמור ההם (heme polymerase); ריכוז בפלזמה 10⁻⁶ M, ‎Δt ≈ 2\u20113 שעות, יחס ≥ 3:1 → השפעה, 10\u201190%\u2009(K⁺\u2011sparing). α, β, γ, μ, σ², x̄, p̂, ∑ ∫ √ ∞ ≠ ± × ÷ ° ↑ ↓ ⇒ ✓ ✗ ♀ ♂ <strong>β-lactam ⇒ ✓</strong>.</p>`;
const paras = (from: number, n: number) => Array.from({ length: n }, (_, i) => para(from + i)).join("");
function layout(o: { part0?: string; part1?: string; long?: boolean } = {}): string {
  const toc = HEADS.map(([id, l, t]) => `<li class="l${l}"><a href="#${id}" dir="auto">${t}</a><span class="pd-dots"></span><span class="pd-pg" data-pg="${id}">00</span></li>`).join("");
  const n = o.long ? 30 : 4;
  return (
    `<div class="print-doc" dir="rtl" lang="he"><section class="pd-title"><p class="pd-eyebrow">סיכום הרצאה · תמצית</p><h1 dir="auto">${TITLE}</h1>` +
    `<p class="pd-meta" dir="auto">ד״ר דוגמה · פרמקולוגיה</p><p class="pd-meta">2 חלקים · 12 שקפים</p><p class="pd-foot">קבוצת לימוד · הופק ב-9.12.2026</p></section>` +
    `<nav class="pd-toc"><h2>תוכן העניינים</h2><ol>${toc}</ol></nav>` +
    `<section class="part" data-part="0"><div class="summary" dir="rtl" lang="he"><h1 id="p-s0-h0">חלק א</h1><h2 id="p-s0-h1">${HEADS[0][2]}</h2>${paras(1, n)}` +
    `<aside dir="rtl" class="a-callout exam" data-blk="90"><p><strong>למבחן:</strong> Chloroquine פועלת על השלב הדמי.</p></aside>` +
    `<h3 id="p-s0-h2">${HEADS[1][2]}</h3>${paras(100, n)}${o.part0 ?? ""}</div></section>` +
    `<section class="part" data-part="1"><div class="summary" dir="rtl" lang="he"><h1 id="p-s1-h0">חלק ב</h1><h2 id="p-s1-h1">${HEADS[2][2]}</h2>${paras(200, o.long ? 45 : n)}` +
    `<h3 id="p-s1-h2">${HEADS[3][2]}</h3>${paras(300, n)}${o.part1 ?? ""}<p>סוף הסיכום</p></div></section></div>`
  );
}
const prefix = () => figurePrefix(SUPA, GROUP);

/* ── Reading a PDF back with pdf.js ── */
type Item = { s: string; x: number; y: number };
type PageText = { items: Item[]; head: string; foot: string; text: string };
async function readBack(pdf: Uint8Array, ids: string[] = []): Promise<{ pages: PageText[]; dest: Record<string, number>; title: unknown }> {
  await readPdf(pdf, []); // pdf.js and its worker, loaded the module's way
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: new Uint8Array(pdf), disableFontFace: true, useSystemFonts: false, useWasm: false, useWorkerFetch: false, verbosity: 0 });
  try {
    const doc = await task.promise;
    const pages: PageText[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { height } = page.getViewport({ scale: 1 });
      const items = (await page.getTextContent()).items.flatMap((t) => ("str" in t && t.str.trim() ? [{ s: t.str, x: t.transform[4] as number, y: t.transform[5] as number }] : []));
      // pdf.js gives runs left to right; a Hebrew line reads right to left.
      const line = (pick: (t: Item) => boolean) =>
        items
          .filter(pick)
          .sort((a, b) => b.x - a.x)
          .map((t) => t.s)
          .join(" ");
      pages.push({ items, head: line((t) => t.y > height - 40), foot: line((t) => t.y < 40), text: items.map((t) => t.s).join(" ") });
    }
    const dest: Record<string, number> = {};
    for (const id of ids) {
      const d = await doc.getDestination(id);
      dest[id] = Array.isArray(d) && d[0] && typeof d[0] === "object" ? (await doc.getPageIndex(d[0] as never)) + 1 : 0;
    }
    const { info } = await doc.getMetadata();
    return { pages, dest, title: (info as { Title?: unknown }).Title };
  } finally {
    await task.destroy();
  }
}
/** Each embedded font's name (the subset's tag dropped) and whether its file is in the PDF. */
function fontsOf(pdf: Uint8Array): Map<string, boolean> {
  const raw = Buffer.from(pdf).toString("latin1");
  const out = new Map<string, boolean>();
  for (const m of raw.matchAll(/<<[^<>]*?\/FontDescriptor[^<>]*?>>/g)) {
    const name = /\/FontName\s*\/(?:[A-Z]{6}\+)?([\w-]+)/.exec(m[0])?.[1];
    if (name) out.set(name, (out.get(name) ?? false) || /\/FontFile[23]?\s/.test(m[0]));
  }
  return out;
}

/* ── Pure parts ── */

test("the flag: the server PDF is on unless VITE_STUDY_PDF is \"0\" (production needs no variable)", () => {
  assert.equal(flagsFrom({}).pdf, true);
  assert.equal(flagsFrom({ VITE_STUDY_PDF: "1" }).pdf, true);
  assert.equal(flagsFrom({ VITE_STUDY_PDF: "0" }).pdf, false);
});

test("pictures: data: and the group's signed Storage links only", () => {
  const p = figurePrefix("https://abc.supabase.co/", GROUP);
  assert.equal(p, `https://abc.supabase.co/storage/v1/object/sign/study/${GROUP}/`);
  assert.throws(() => figurePrefix("https://abc.supabase.co", "../x"), (e: unknown) => e instanceof HttpError && e.status === 500);
  const ok = [`${p}${LECTURE}/s3-1.jpg?token=abc`, "data:image/png;base64,iVBORw0KGgo=", "DATA:image/jpeg;base64,/9j/"];
  for (const u of ok) assert.ok(allowedRequest(u, p), u);
  const no = [
    `https://abc.supabase.co/storage/v1/object/sign/study/${OTHER_GROUP}/${LECTURE}/s3-1.jpg?token=abc`, // another group
    `https://abc.supabase.co/storage/v1/object/sign/study/${GROUP}/../${OTHER_GROUP}/x.jpg`, // a step out, as the URL parser reads it
    `https://abc.supabase.co/storage/v1/object/sign/study/${GROUP}/..%2F${OTHER_GROUP}/x.jpg`, // an encoded one
    `https://abc.supabase.co/storage/v1/object/sign/study/${GROUP}%2F..%2F${OTHER_GROUP}/x.jpg`,
    `https://abc.supabase.co/storage/v1/object/public/study/${GROUP}/x.jpg`, // not a signed link
    "https://abc.supabase.co/rest/v1/study_lectures",
    `https://evil.example/storage/v1/object/sign/study/${GROUP}/x.jpg`, // another origin
    `http://abc.supabase.co/storage/v1/object/sign/study/${GROUP}/x.jpg`, // another scheme
    `https://abc.supabase.co:444/storage/v1/object/sign/study/${GROUP}/x.jpg`, // another port
    `https://user:pw@abc.supabase.co/storage/v1/object/sign/study/${GROUP}/x.jpg`,
    "javascript:alert(1)",
    "blob:https://abc.supabase.co/1",
    "file:///etc/passwd",
    "not a url",
  ];
  for (const u of no) assert.equal(allowedRequest(u, p), false, u);
});

test("the page's head: the CSP names the Supabase origin; a title cannot end its CSS string or the style sheet", () => {
  assert.equal(cssString('a"b\\c</style><script>'), '"a\\22 b\\5c c\\3c /style\\3e \\3c script\\3e "');
  assert.equal(cssString("x\ny\u0085z"), '"x y z"');
  assert.equal(headerTitle("  כותרת‮  ארוכה\n\tמאוד  "), "כותרת ארוכה מאוד");
  const long = headerTitle(`${"מילה ".repeat(30)}סוף`);
  assert.ok(long.length <= 80 && long.endsWith("…") && !long.includes("מיל…"), long);
  assert.match(runningHeader(""), /content: "תמצית";/);
  const html = pageHtml("<p>גוף</p>", { title: 'שם "עם" </style><script>alert(1)</script>', imgPrefix: prefix() });
  assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: ${SUPA}; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">`), html.slice(0, 300));
  assert.equal(html.match(/<\/style>/g)?.length, 1, "one style sheet, ended once");
  assert.ok(!/<script/i.test(html), "the title stays a CSS string");
  assert.ok(html.endsWith("<body><p>גוף</p></body></html>"));
  assert.ok(html.includes("<title>שם &quot;עם&quot; &lt;/style>&lt;script>alert(1)&lt;/script></title>"), "the document's title, escaped");
  assert.ok(pageHtml("", { title: " ", imgPrefix: prefix() }).includes("<title>סיכום</title>"));
  assert.ok(html.includes('@font-face{font-family:"Tamtzit Symbols"') && html.includes("@bottom-center"), "the fonts and PRINT_CSS");
});

test("renders wait their turn; one that waited too long gives up before it starts (503 pdf)", async () => {
  const order: string[] = [];
  const job = (name: string, ms: number) => () => new Promise<string>((ok) => {
    order.push(`${name}+`);
    setTimeout(() => {
      order.push(`${name}-`);
      ok(name);
    }, ms);
  });
  const first = serial(job("a", 120));
  const late = serial(job("late", 5), 30); // queued behind a, which takes 120 ms
  const results = await Promise.allSettled([first, late, serial(job("b", 10)), serial(() => Promise.reject(new Error("boom"))), serial(job("c", 5))]);
  assert.deepEqual(order, ["a+", "a-", "b+", "b-", "c+", "c-"], "one at a time, in order; the late one never ran");
  assert.equal(results[0].status === "fulfilled" && results[0].value, "a");
  assert.ok(results[1].status === "rejected" && results[1].reason instanceof HttpError && results[1].reason.status === 503 && results[1].reason.message === "pdf");
  assert.ok(results[3].status === "rejected", "a failed job fails alone");
  assert.equal(results[4].status === "fulfilled" && results[4].value, "c", "and the queue goes on");
});

/* ── Rendering, in a local Chromium ── */

test("a summary's PDF: the running header and page numbers, the table of contents' numbers are the headings' pages, its own fonts", { skip: noBrowser }, async () => {
  const r = await renderPdf(layout({ long: true }), { title: TITLE, imgPrefix: prefix() });
  assert.equal(Buffer.from(r.pdf.subarray(0, 5)).toString("latin1"), "%PDF-");
  const ids = HEADS.map(([id]) => id);
  const { pages, dest, title } = await readBack(r.pdf, ids);
  assert.equal(r.pages, pages.length);
  assert.equal(title, TITLE, "the PDF's own title");
  assert.ok(pages.length >= 6, `${pages.length} pages`);
  // "עמוד i מתוך N" and "<title> · תמצית" on every page but the title page.
  assert.equal(pages[0].foot, "", "the title page has no number");
  assert.equal(pages[0].head, "", "nor the running header");
  for (let i = 2; i <= pages.length; i++) {
    assert.equal(pages[i - 1].foot, `עמוד ${i} מתוך ${pages.length}`, `page ${i}`);
    for (const w of ["תרופות", "Antiparasitic drugs", "תמצית"]) assert.ok(pages[i - 1].head.includes(w), `page ${i}'s header: ${pages[i - 1].head}`);
  }
  // The table of contents (page 2): each heading's number is the page its named destination is on.
  assert.deepEqual(r.toc, dest, "what was printed is where the headings are");
  assert.ok(new Set(Object.values(dest)).size >= 3 && Object.values(dest).every((n) => n >= 3), JSON.stringify(dest));
  const toc = pages[1].items;
  for (const [id, , text] of HEADS) {
    const word = text.split(/[\s:]/)[0];
    const at = toc.find((t) => t.s.includes(word));
    assert.ok(at, `"${word}" in the table of contents`);
    const printed = toc.filter((t) => Math.abs(t.y - at.y) < 2 && /^\d+$/.test(t.s)).map((t) => Number(t.s));
    assert.deepEqual(printed, [dest[id]], `${text}: printed ${printed}, on page ${dest[id]}`);
  }
  assert.ok(r.passes === 2 || r.passes === 3, `${r.passes} passes`);
  // The Hebrew, the title's and the symbols' faces are in the file, and no font of the machine.
  const fonts = fontsOf(r.pdf);
  for (const f of ["IBMPlexSansHebrew-Regular", "IBMPlexSansHebrew-Bold", "FrankRuhlLibre-Bold", "DejaVuSans", "DejaVuSans-Bold"]) assert.equal(fonts.get(f), true, `${f} embedded: ${[...fonts.keys()]}`);
  assert.deepEqual([...fonts.keys()].filter((f) => !/^(IBMPlexSansHebrew-(Regular|Bold)|FrankRuhlLibre-Bold|DejaVuSans(-Bold)?)$/.test(f)), [], "only the page's own fonts");
  assert.ok(pages[3].text.includes("β") && pages[3].text.includes("⇒") && pages[3].text.includes("10"), "symbols are text");
  // The app joins 10-90% and K⁺-sparing with a non-breaking hyphen (rich.tsx): Plex has none, the symbols' face has.
  assert.equal(elsewhere.length, 0);
});

test("pictures: the group's load; another group's, another path and another site are never asked for, and leave no mark", { skip: noBrowser }, async () => {
  const pic = (src: string, cap: string) => `<figure class="slide-figure"><img src="${src}" alt="${cap}"><figcaption dir="rtl">${cap}</figcaption></figure>`;
  const ours = `${SUPA}/storage/v1/object/sign/study/${GROUP}/${LECTURE}/s3-1.jpg?token=t1`;
  const theirs = `${SUPA}/storage/v1/object/sign/study/${OTHER_GROUP}/${LECTURE}/s3-1.jpg?token=t2`;
  const api = `${SUPA}/rest/v1/study_lectures?select=*`;
  const site = `${OTHER}/pixel.png`;
  const html = layout({
    part0:
      pic(ours, "התמונה של הקבוצה") +
      pic(theirs, "תמונה של קבוצה אחרת") +
      pic(api, "כתובת אחרת") +
      pic(site, "אתר אחר") +
      pic(`data:image/png;base64,${PNG.toString("base64")}`, "תמונה מוטמעת") +
      `<p><img src="${site}?inline">מילים ליד תמונה</p>`,
  });
  const r = await renderPdf(html, { title: TITLE, imgPrefix: prefix() });
  const asked = hits.map((h) => h.path);
  assert.deepEqual(asked, [`/storage/v1/object/sign/study/${GROUP}/${LECTURE}/s3-1.jpg`], "only the group's picture reached Storage");
  assert.deepEqual(elsewhere, [], "no other site was asked (the CSP)");
  assert.deepEqual(r.blocked.sort(), [api, theirs].sort(), "the filter aborted the Supabase origin's other paths");
  assert.equal(r.dropped, 4, "the pictures that did not load left the page");
  const { pages } = await readBack(r.pdf);
  const text = pages.map((p) => p.text).join(" ");
  for (const shown of ["התמונה של הקבוצה", "תמונה מוטמעת", "מילים ליד תמונה"]) assert.ok(text.includes(shown.split(" ")[0]) && text.includes(shown.split(" ").at(-1)!), shown);
  for (const gone of ["אחרת", "אחר"]) assert.ok(!text.split(" ").includes(gone), `${gone}: its figure went with its picture`);
});

test("the member's HTML: scripts, noscript, frames, forms, styles, javascript: links, base and foreign SVG leave no trace", { skip: noBrowser }, async () => {
  const bad =
    `<script>document.body.append("PWNED1")</script><noscript>PWNED2</noscript><template><p>PWNED3</p></template>` +
    `<img src="data:image/png;base64,AAAA" onerror="document.body.append('PWNED4')">` +
    `<iframe srcdoc="<p>PWNED5</p>"></iframe><iframe src="${OTHER}/frame"></iframe><object data="${OTHER}/obj"></object><embed src="${OTHER}/embed">` +
    `<svg viewBox="0 0 10 10"><script>document.body.append("PWNED6")</script><foreignObject><p>PWNED7</p></foreignObject><image href="${OTHER}/svg.png"/><circle cx="5" cy="5" r="4"/></svg>` +
    `<math><mtext>PWNED8</mtext></math>` +
    `<style>.summary { display: none }</style><link rel="stylesheet" href="${OTHER}/x.css"><base href="${OTHER}/">` +
    `<meta http-equiv="refresh" content="0;url=${OTHER}/refresh"><form action="${OTHER}/form"><input value="PWNED9"><button>שליחה</button></form>` +
    `<p style="display:none" onclick="x()">גלוי לגמרי</p><p><a href="javascript:alert(1)">קישור רע</a> <a href="${OTHER}/away">קישור חוצה</a> <a href="#p-s0-h1">קישור פנימי</a></p>` +
    `<video src="${OTHER}/v.mp4"></video><audio src="${OTHER}/a.mp3"></audio><div background="${OTHER}/bg.png">רקע</div>` +
    `<p>עוד</p></div></section><script>document.body.append("PWNED10")</script><section><div>`;
  const r = await renderPdf(layout({ part1: bad }), { title: TITLE, imgPrefix: prefix() });
  const { pages } = await readBack(r.pdf);
  const text = pages.map((p) => p.text).join(" ");
  assert.ok(!text.includes("PWNED"), text.match(/PWNED\d+/g)?.join(", "));
  for (const kept of ["גלוי", "קישור", "פנימי", "חוצה", "סוף"]) assert.ok(text.includes(kept), kept);
  assert.deepEqual(elsewhere, [], "no other site was asked");
  assert.deepEqual(r.blocked, []);
  const raw = Buffer.from(r.pdf).toString("latin1");
  for (const action of ["/URI", "/JavaScript", "/JS ", "/Launch", "/SubmitForm", "/AcroForm", "/EmbeddedFile"]) assert.ok(!raw.includes(action), action);
});

test("two renders at once run one after the other in an instance", { skip: noBrowser }, async () => {
  const [a, b] = await Promise.all([renderPdf(layout(), { title: TITLE, imgPrefix: prefix() }), renderPdf(layout(), { title: "שני", imgPrefix: prefix() })]);
  const [first, second] = a.started <= b.started ? [a, b] : [b, a];
  assert.ok(second.started >= first.ended, `the second started ${second.started - first.ended} ms after the first ended`);
  assert.ok(a.pages >= 4 && b.pages >= 4);
});

/* ── POST /api/study/pdf ── */

test("POST /api/study/pdf: the PDF with its name and page count, reserved and settled at 0 in the ledger", { skip: noBrowser }, async () => {
  const pic = `${SUPA}/storage/v1/object/sign/study/${GROUP}/${LECTURE}/s2-1.jpg?token=t`;
  const res = await post({ lectureId: LECTURE, html: layout({ part0: `<figure class="slide-figure"><img src="${pic}" alt="ציור"><figcaption>ציור</figcaption></figure>` }) });
  assert.equal(res.status, 200, await res.clone().text());
  assert.equal(res.headers.get("content-type"), "application/pdf");
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.equal(decodeURIComponent(res.headers.get("x-file-name") ?? ""), `${TITLE}.pdf`);
  const pdf = new Uint8Array(await res.arrayBuffer());
  assert.equal(Buffer.from(pdf.subarray(0, 5)).toString("latin1"), "%PDF-");
  const { pages } = await readBack(pdf);
  assert.equal(res.headers.get("x-pages"), String(pages.length));
  assert.equal(reservations.length, 1);
  assert.deepEqual(
    { kind: reservations[0].p_kind, group: reservations[0].p_group, lecture: reservations[0].p_lecture, ref: reservations[0].p_ref, estimate: reservations[0].p_estimate, daily: reservations[0].p_daily, key: reservations[0].p_key },
    { kind: "pdf", group: GROUP, lecture: LECTURE, ref: LECTURE, estimate: 0, daily: 10, key: KEY },
  );
  assert.deepEqual(settled.map((s) => ({ id: s.p_id, model: s.p_model, cost: s.p_cost })), [{ id: 101, model: "pdf", cost: 0 }]);
  assert.equal(hits.filter((h) => h.path.startsWith("/storage/")).length, 1, "the lecture's group's picture loaded");
});

test("refusals: no token 401, a bad body 400, another group's lecture 404, over 600,000 bytes 400 (nothing reserved, nothing rendered)", async () => {
  const json = async (r: Response) => ({ status: r.status, body: (await r.json()) as unknown });
  assert.deepEqual(await json(await post({ lectureId: LECTURE, html: "<p>x</p>" }, null)), { status: 401, body: { error: "not signed in" } });
  assert.deepEqual(await json(await post("{not json")), { status: 400, body: { error: "bad json" } });
  for (const body of [{}, { lectureId: LECTURE }, { lectureId: LECTURE, html: "" }, { lectureId: 7, html: "<p>x</p>" }, { lectureId: LECTURE, html: ["<p>x</p>"] }]) {
    assert.deepEqual(await json(await post(body)), { status: 400, body: { error: "bad request" } }, JSON.stringify(body));
  }
  member = false;
  assert.deepEqual(await json(await post({ lectureId: LECTURE, html: "<p>x</p>" })), { status: 404, body: { error: "lecture not found" } });
  member = true;
  // 600,000 bytes of UTF-8: a Hebrew letter is two.
  const at = (bytes: number) => `<p>${"א".repeat((bytes - 7) / 2)}</p>`;
  assert.equal(new TextEncoder().encode(at(MAX_HTML_BYTES + 1)).length, MAX_HTML_BYTES + 1);
  assert.deepEqual(await json(await post({ lectureId: LECTURE, html: at(MAX_HTML_BYTES + 1) })), { status: 400, body: { error: "too long" } });
  assert.equal(reservations.length, 0, "nothing reserved");
  const get = await pdfApi.fetch(new Request("http://localhost/api/study/pdf"));
  assert.deepEqual({ status: get.status, body: await get.json() }, { status: 405, body: { error: "POST only" } });
});

test("the 11th PDF of a member's day is refused (429 daily_limit) before anything renders", { skip: noBrowser }, async () => {
  const html = layout();
  for (let i = 1; i <= 10; i++) {
    const res = await post({ lectureId: LECTURE, html });
    assert.equal(res.status, 200, `PDF ${i}`);
    await res.arrayBuffer();
  }
  const started = Date.now();
  const res = await post({ lectureId: LECTURE, html });
  assert.deepEqual({ status: res.status, body: await res.json() }, { status: 429, body: { error: "daily_limit" } });
  assert.ok(Date.now() - started < 1_000, "refused before the queue and the browser");
  assert.equal(reservations.length, 10);
  assert.equal(settled.length, 10, "each PDF settled");
});
