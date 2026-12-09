# The server PDF (W3)

"שיתוף" → "קובץ PDF" turns a summary into an A4 PDF on the server: a title
page, a table of contents with page numbers, each part on a new page, a
running header ("<title> · תמצית") and "עמוד N מתוך M" on every page but the
first. One tap makes it ("מכינים PDF… (עד חצי דקה)", then "ה-PDF מוכן: N
עמודים"); "שליחה" hands the file to the phone's share sheet (WhatsApp, Files…),
also from the app on the iPhone's home screen; "שמירה", or a browser that
cannot share files, downloads it. "הדפסה מהמכשיר" stays beside it and needs
no server.

**On by default.** `flags.pdf` is `on(VITE_STUDY_PDF ?? "1")`
(`shared/study/flags.ts`): a build without the variable shows the option, and
`VITE_STUDY_PDF=0` (then a redeploy) hides it. It needs no SQL and no variable
of its own: the ledger kind `pdf` is section F's (`POLICY.pdf` in
`server/study/budget.ts`: no cap, 10 a member a day), and the function needs
only what every function has (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`,
`STUDY_WORKER_KEY`). There is no owner step.

## The request

`POST /api/study/pdf` with the member's token (`Authorization: Bearer …`) and
JSON `{ lectureId, html }`, where `html` is the print layout's
`.print-doc` element as PrintDoc renders it (`requestPdf` in
`src/study/lib/pdf-export.ts` sends `outerHTML`). PrintDoc and `requestPdf`
take the parts as data, so a layout of another length's parts goes the same way.
A version in another length ([`summaries.md`](summaries.md)) is sent so:
its own parts' text, PrintDoc's `variant` ("נוסח מפורט") as a line under the
title (`<p class="pd-meta pd-variant">`, which the cleaner keeps), and
`requestPdf`'s `suffix`, which names the file "{title} - נוסח מפורט.pdf" on
the phone. The function itself does not know versions: the lecture it checks
is the same, and so is the daily limit.

| Answer | When |
|---|---|
| 200, `application/pdf` (streamed in 64 KB chunks), `x-file-name` (URI-encoded `<title>.pdf`, `סיכום.pdf` without a title), `x-pages`, `cache-control: no-store` | the PDF |
| 400 `bad json`, `bad request`, `too long` | not JSON; no `lectureId` or `html` strings; `html` over 600,000 bytes of UTF-8 |
| 401 `not signed in`, `session expired`, `session expiring` | as every function (`postStudy` refreshes once on `session expiring`) |
| 404 `lecture not found` | not a lecture of the member's group (RLS), or deleted |
| 405 `POST only` | any other method (the smoke test's probe) |
| 429 `daily_limit` | the member's 11th PDF of the Israel day (`study_reserve`) |
| 403 `off`, `forbidden` | `study_reserve` without the server key, or not the group's |
| 500 `pdf` | the render failed (logged as `pdf <lecture id>: …`) |
| 503 `pdf`, `schema` | the instance's renderer stayed busy for 20 s; the database predates section F |

Every refusal is JSON `{ error }`; the share sheet shows it through
`failText(code, "pdf")`, whose fallback for the `pdf` area is `pdf:pdf`'s words
(so a timeout's non-JSON answer still offers device printing).

Order: the body, the member (`memberClient`), `assertSchema`, `loadLecture`,
the size, then `reserve` (kind `pdf`, estimate $0, daily 10, ref the lecture),
the render, and `settle` at $0 (model `pdf`) whatever the render did. A
refused request reserves nothing; a failed render still counts toward the 10.

## How it renders (`server/study/pdf.ts`)

1. **One at a time.** Renders in an instance wait in a queue (`serial`); one
   that waited 20 s gives up (503) before it starts. One browser per
   instance, launched on the first PDF and kept; each PDF gets a fresh
   context, closed after.
2. **Clean.** The member's HTML is parsed by Chromium's own `DOMParser` in a
   blank page (inert: nothing loads or runs) and kept through an allowlist:
   - dropped with their content: `script`, `style`, `noscript`, `template`,
     `iframe`, `frame(set)`, `object`, `embed`, `applet`, `link`, `base`,
     `meta`, `title`, `head`, `form` and its controls, media, `canvas`,
     `map`, `dialog`, `math`, comments, any foreign namespace;
   - kept: the text elements SummaryView and PrintDoc write (sections,
     headings, paragraphs, lists, tables, figures, `img`, `bdi`, inline
     marks) and inline SVG shapes (`svg`, `g`, `path`, `circle`, `rect`, …);
   - unknown elements (`button` included) give way to their children;
   - attributes: `class`, `id`, `dir`, `lang`, `title`, `role`, `alt`,
     table and list attributes, `data-*`, `aria-*`, SVG geometry;
     `href` only `#…` on `a`; `src` only `http(s):` or a `data:image/…` on
     `img`. No event handlers, no `style`.
3. **The page.** A fixed head first: the CSP, the document's title (the
   PDF's own Title, which viewers show; escaped), the fonts, `PRINT_CSS`
   (`shared/study/print-css.ts`, the same sheet as device printing) and the
   running header (the title as an escaped CSS string, one line, at most 80
   characters). Then the cleaned layout as the body. JavaScript is off.
4. **Pictures.** After the page's `load` (at most 20 s), a picture that did
   not load (refused, missing or slow) leaves the page, with its figure when
   it was the figure's only picture: no broken-image mark is printed.
5. **Print.** `page.pdf` (A4 from `@page`, backgrounds, tagged) once; pdf.js
   (the repo's `pdfjs-dist`, legacy build) reads the page of each heading's
   named destination; the numbers are written into the table of contents and
   the page is printed again; a third time only if that moved a heading.

## Security

- **Who.** The member's own client: RLS decides the lecture (404 otherwise),
  and the figure prefix is the lecture's group.
- **What runs.** Nothing of the member's: the allowlist above, JavaScript off
  for the context, service workers blocked, downloads refused, and
  @sparticuz's `--disable-web-security` and `--allow-running-insecure-content`
  left out of the launch (WebGL off too).
- **What loads.** The CSP `default-src 'none'; img-src data: <supabase origin>;
  style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action
  'none'` keeps every other site from being asked at all, and the request
  filter aborts everything but `data:` and a GET under
  `<supabase origin>/storage/v1/object/sign/study/<group id>/` (no encoded
  slashes). The signed link's token is the real permission (Storage checks
  it), so a layout can show only pictures a member of the group signed.
- **How much.** 600,000 bytes of HTML (Vercel's 4.5 MB body limit is above
  it), 10 PDFs a member a day, one render at a time, 60 s a call.
- **No cache.** A PDF is never stored in Storage. The spec's cache (§4.5
  step 3: `<group>/<lecture>/pdf/<rev>-<hash of the HTML>.pdf`, streamed when
  it is there) would sit under the group's prefix, where every member may add
  and delete files ("study files add" in `supabase/study-schema.sql`): one
  member could put a forged PDF at the name another member's HTML hashes to
  (a lecture without pictures lays out the same for everyone that day), and
  it would be served as that member's PDF. The HTML also carries freshly
  signed picture links, so a copy would seldom be found again. Every tap
  renders again; the daily 10 bounds the work.
- **Not covered.** Playwright's filter sees the first request of a redirect;
  Storage's signed links do not redirect, and the CSP still checks each
  hop's origin.

## Fonts

The page loads no font from anywhere: `server/study/pdf-fonts.ts` holds them
as `data:` woff2 (196,832 bytes of fonts in a 266,721-byte module), generated
by `tools/pdf-fonts.mjs` from devDependencies (`pip install fonttools brotli`,
then `node tools/pdf-fonts.mjs`; the output is byte-for-byte reproducible):

| Family | Faces | From | Licence |
|---|---|---|---|
| IBM Plex Sans Hebrew | 400, 700 (hebrew, latin, latin-ext cuts) | `@fontsource/ibm-plex-sans-hebrew` 5.3.0, unchanged | SIL OFL 1.1 |
| Frank Ruhl Libre | 700 (the title) | `@fontsource/frank-ruhl-libre` 5.3.0, unchanged | SIL OFL 1.1 |
| Tamtzit Symbols | 400, 700 | a cut of DejaVu Sans / Sans Bold (`dejavu-fonts-ttf` 2.37.3): Greek, combining marks (x̄, p̂), super- and subscripts, arrows, math, ✓ ✗ ♀ ♂, and the punctuation Plex lacks: the non-breaking hyphen the app writes in 10‑90% and β‑lactam (`rich.tsx`), thin and narrow spaces, ‡, primes | Bitstream Vera and Arev licences, DejaVu's changes public domain; the name table and notices kept, and neither "Bitstream", "Vera" nor "Arev" is in a name |

Text outside these (emoji, other scripts) falls back to the machine's fonts:
@sparticuz ships Open Sans only, so such a character may print as a box. The
summaries' prompts forbid emoji. Device printing uses the phone's fonts
(`PRINT_CSS` names Plex first and falls back to the app's Rubik).

## Chromium

`@sparticuz/chromium` 153.0.0 (a headless shell built for Lambda-like Linux)
with `playwright-core` 1.63.0, both pinned exactly; they are `dependencies`,
loaded with `import()` only by `server/study/pdf.ts`, and only when a PDF is
asked for. `tools/study-bundle.mjs` fails if any chunk of the app holds
Chromium, Playwright or `server/` code.

- **Shipped.** Vercel traces the function with `@vercel/nft`; run the same
  way here, `api/study/pdf.ts` takes 693 files, 84.8 MB unpacked (of 250 MB):
  @sparticuz/chromium 70.1 MB (its four `bin/*.br` files, traced without a
  `vercel.json` `includeFiles`), playwright-core 6.5 MB, pdfjs-dist 3.5 MB,
  @anthropic-ai/sdk 2.9 MB (the shared server code), the rest under 1 MB.
  It is function 8 of Hobby's 12.
- **Cold start.** The first PDF of an instance inflates `chromium.br` to
  `/tmp/chromium` (209 MB of /tmp's 500 MB) with its fonts and, on Vercel
  (`VERCEL` set, Node 22), the AL2023 libraries: 2.8 s for a 6-page sample
  here, inflating included; warm, 1.1–1.3 s, and 10 short PDFs in a row 3.4 s.
- **Tests and development.** `STUDY_PDF_CHROMIUM` names any Chromium
  executable instead (the tests use `/opt/pw-browsers/chromium` when it is
  there). @sparticuz's own binary rendered the same sample to the same pages,
  fonts and pixels (page 3 compared).

## Verifying

- Here: `npm run test:study -- server/study/pdf.test` (11 tests: the flag,
  the filter, the head, the queue; with a local Chromium the PDF's title, header,
  "עמוד i מתוך N" on pages 2..N, the table of contents against the named
  destinations, the embedded fonts and no others, pictures of another group,
  another path or another site never requested, a script and its kin leaving
  no trace, two renders in turn; the function's 200, refusals and the 11th of
  a day). `e2e/study/writing.cjs` B1–B5 run in every flag set (`E2E_PDF=0`
  for a build with `VITE_STUDY_PDF=0`) and write the layout they sent to
  `writing-8-pdf-body.json` in their output folder. That layout (the mock
  lecture, 9,727 bytes, one picture), rendered here: 5 pages, the table of
  contents 3 3 4 4 5 5 in 2 passes, 1.2 s with the browser's launch, only
  the page's own fonts; that is how the missing non-breaking hyphen was
  found.
- Production, read-only: the smoke workflow's `GET /api/study/pdf` answers
  405 `{"error":"POST only"}` once the function deploys (Chromium is not
  started for it). Then a member taps "שיתוף" → "קובץ PDF" on a lecture
  whose parts are all written: the file is ready in about 10 s the first
  time an instance makes one and 2-3 s after; open it and check the title
  page, that the table of contents' numbers are the headings' pages, and
  "עמוד i מתוך N" from page 2. Vercel → Logs for `/api/study/pdf`: no
  `pdf <id>:` lines; Usage: Active CPU after a few PDFs. Each tap is one of
  the member's 10 a day and a $0 row in the ledger.

## Files

| What | File |
|---|---|
| The function | `api/study/pdf.ts` |
| The renderer, the allowlist, the queue, pdf.js | `server/study/pdf.ts` |
| The fonts (generated) and their generator | `server/study/pdf-fonts.ts`, `tools/pdf-fonts.mjs` |
| The print style sheet (server and device) | `shared/study/print-css.ts` |
| The flag | `shared/study/flags.ts` |
| The share sheet, the layout, the request | `src/study/components/ShareSheet.tsx`, `PrintDoc.tsx`, `src/study/lib/pdf-export.ts` |
| Tests | `server/study/pdf.test.ts`, `e2e/study/writing.cjs` (B1–B5), `e2e/study/mocks/writing.cjs` |
| The bundle rule, the smoke probe | `tools/study-bundle.mjs`, `.github/workflows/smoke.yml` |
