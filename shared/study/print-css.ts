/* ── The print layout of a summary (spec §4.5, design-platform §3.7) ──
 * One stylesheet for both ways out of the app: the server's PDF (W3,
 * server/study/pdf.ts, which writes it into the page it renders) and
 * printing on the device ("הדפסה מהמכשיר", injected as <style
 * id="study-print-css"> while the share sheet prints). A4 with page numbers
 * in the footer ("עמוד N מתוך M"), a title page, a table of contents, each
 * part on a new page, boxes in their colours and pictures never split. Light
 * colours only: the app's dark tokens apply to the screen alone (study.css:
 * @media screen and (prefers-color-scheme: dark)). Device printing adds
 * .pd-local: WebKit has no @page margin boxes, so the table of contents
 * prints without numbers it cannot trust.
 *
 * The server's page has none of the app's style sheets, so everything
 * SummaryView draws is styled here, under .print-doc, with literal colours:
 * headings, paragraphs, lists, slide tags, the boxes (".a-callout": "הרחבה";
 * .warn "שימו לב"; .rec the lecturer and "מההקלטה"; .exam "למבחן"; .check
 * "לבדיקה"; .quiet any other quote, a neutral box), tables, pictures with
 * their captions, links as text and inline SVG. On the device these rules
 * win over the app's (one class more), so both prints look alike.
 *
 * Fonts: the server's PDF has IBM Plex Sans Hebrew, Frank Ruhl Libre and
 * "Tamtzit Symbols" (server/study/pdf-fonts.ts); the app loads none of them
 * (no font CDN at runtime), so device printing falls to "Rubik Variable",
 * the face the app itself self-hosts and has loaded. */

export const PRINT_CSS = `@page { size: A4; margin: 16mm 15mm 18mm;
  @bottom-center { content: "עמוד " counter(page) " מתוך " counter(pages); direction: rtl;
                   font-family: "IBM Plex Sans Hebrew", "Rubik Variable", sans-serif; font-size: 9pt; color: #5d6573; } }   /* tested */
@page :first { @bottom-center { content: none; } @top-center { content: none; } }            /* bottom: tested */
.print-doc { display: none; }
@media print {
  body > :not(.print-doc) { display: none !important; }
  html, body { background: #fff; }
  .print-doc { display: block; color: #1d2128; background: #fff; font-family: "IBM Plex Sans Hebrew", "Rubik Variable", "Tamtzit Symbols", sans-serif; }
  .pd-title { break-after: page; min-height: 240mm; display: grid; align-content: center; gap: 6mm; text-align: center; }
  .pd-title h1 { font: 700 28pt/1.25 "Frank Ruhl Libre", "Rubik Variable", "Tamtzit Symbols", serif; margin: 0; }
  .pd-eyebrow, .pd-meta, .pd-foot { color: #5d6573; font-size: 11pt; margin: 0; }
  .pd-toc { break-after: page; }
  .pd-toc h2 { font-size: 16pt; font-weight: 700; margin: 0 0 6mm; }
  .pd-toc ol { list-style: none; margin: 0; padding: 0; }
  .pd-toc li { display: flex; align-items: baseline; gap: 3mm; padding: 1.2mm 0; font-size: 11pt; break-inside: avoid; }
  .pd-toc li.l3 { padding-inline-start: 8mm; font-size: 10pt; color: #5d6573; }
  .pd-toc a { color: inherit; text-decoration: none; }
  .pd-dots { flex: 1; border-bottom: 1px dotted #8b93a1; }
  .pd-pg { min-width: 8mm; text-align: left; font-variant-numeric: tabular-nums; }
  .pd-local .pd-pg, .pd-local .pd-dots { display: none; }        /* device printing: no numbers we can trust */
  .print-doc .part { break-before: page; }
  .summary { font-size: 11pt; line-height: 1.6; }
  .summary p, .summary li { max-width: none; orphans: 2; widows: 2; }
  .summary h2, .summary h3 { break-after: avoid; }
  .a-callout, .slide-figure, .summary tr { break-inside: avoid; }                                             /* tested */
  .table-wrap { overflow: visible; border: 1px solid #e2ded4; }
  .summary thead { display: table-header-group; }
  .slide-figure img { max-height: 95mm; }
  .a-callout, .summary th, .src-tag { -webkit-print-color-adjust: exact; print-color-adjust: exact; }       /* tested */
  .note-dot, .note-add, .rec-time-btn { display: none !important; }

  /* What SummaryView draws, for a page with no other style sheet. */
  .print-doc .summary { color: #1d2128; font-weight: 400; overflow-wrap: break-word; }
  .print-doc .summary h1, .print-doc .summary h2, .print-doc .summary h3 { color: #1d2128; font-weight: 700; line-height: 1.3; }
  .print-doc .summary h1 { font-size: 17pt; margin: 0 0 3mm; }
  .print-doc .summary h2 { font-size: 14pt; margin: 6mm 0 2mm; }
  .print-doc .summary h3 { font-size: 12pt; margin: 4.5mm 0 1.5mm; }
  .print-doc .summary > :first-child { margin-top: 0; }
  .print-doc .summary p { margin: 0.5em 0; color: #1d2128; }
  .print-doc .summary strong, .print-doc .summary b { font-weight: 700; }
  .print-doc .summary em { font-style: italic; }
  .print-doc .summary ul, .print-doc .summary ol { margin: 0.5em 0; padding-inline-start: 1.3em; }
  .print-doc .summary li + li { margin-top: 0.2em; }
  .print-doc .summary li > ul, .print-doc .summary li > ol { margin: 0.2em 0; }
  .print-doc .summary li.blk-extras { list-style: none; }
  .print-doc .summary hr { border: 0; border-top: 1px solid #e2ded4; margin: 5mm 0; }
  .print-doc .summary code { font-size: 0.92em; padding: 0 1mm; border-radius: 1mm; background: #f3f1ec; }
  .print-doc .summary pre { white-space: pre-wrap; padding: 2mm 3mm; border-radius: 1.5mm; background: #f3f1ec; }
  .print-doc .summary pre code { padding: 0; }
  .print-doc .link-text bdi { color: #5d6573; }
  .print-doc svg { max-width: 100%; }
  .print-doc svg:not([width]) { width: 1em; height: 1em; }

  .print-doc .a-tag { display: inline-block; margin-inline-start: 1mm; padding: 0 1.4mm; border: 0; border-radius: 1mm; background: #ece9f6;
                      color: #3b3561; font-size: 0.72em; font-weight: 700; line-height: 1.6; vertical-align: 0.1em; white-space: nowrap;
                      box-shadow: none; transform: none; }
  .print-doc .a-tag.bad { background: transparent; color: #5d6573; text-decoration: line-through; }

  .print-doc .a-callout { display: block; margin: 4mm 0; padding: 2.6mm 3.6mm; border: 0; border-inline-start: 1.1mm solid #9db8e0;
                          border-radius: 2mm; background: #eaf1fb; color: #1d2128; font-size: 0.95em; }
  .print-doc .a-callout p { margin: 0.3em 0; }
  .print-doc .a-callout > :first-child { margin-top: 0; }
  .print-doc .a-callout > :last-child { margin-bottom: 0; }
  .print-doc .a-callout.warn { background: #fdf3dc; border-color: #e0b252; }
  .print-doc .a-callout.rec { background: #fbe9ec; border-color: #d98a99; }
  .print-doc .a-callout.exam { background: #fdf3dc; border-color: #c98f16; }
  .print-doc .a-callout.check { background: #efebff; border-color: #8f7cf0; }
  .print-doc .a-callout.quiet { background: #f6f5f1; border-color: #bdb6a8; }
  .print-doc .rec-note .rec-head { display: flex; align-items: baseline; gap: 2mm; margin: 0; }
  .print-doc .rec-time { padding: 0 1.4mm; border-radius: 1mm; background: #fff; color: #1d2128; font-size: 0.8em; font-variant-numeric: tabular-nums; }

  .print-doc .table-wrap { margin: 4mm 0; border-radius: 0; background: #fff; }
  .print-doc .summary table { width: 100%; border-collapse: collapse; font-size: 9.5pt; line-height: 1.45; }
  .print-doc .summary th, .print-doc .summary td { padding: 1.5mm 2.2mm; border: 0; border-bottom: 1px solid #e2ded4; text-align: start; vertical-align: top; overflow-wrap: anywhere; }
  .print-doc .summary th + th, .print-doc .summary td + td { border-inline-start: 1px solid #e2ded4; }
  .print-doc .summary th { background: #f3f1ec; color: #1d2128; font-weight: 700; }
  .print-doc .summary tr:last-child td { border-bottom: 0; }

  .print-doc .slide-figure { margin: 4mm 0; text-align: center; }
  .print-doc .slide-figure img { display: inline-block; max-width: 100%; height: auto; border: 1px solid #e2ded4; border-radius: 1.5mm; background: #fff; filter: none; }
  .print-doc .slide-figure figcaption { margin-top: 1.5mm; color: #5d6573; font-size: 9pt; }
}`;
