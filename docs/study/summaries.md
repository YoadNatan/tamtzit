# תמצית: how a summary is written, how long it is, and its versions (section SM)

Yoad's question (9 Dec 2026, with a WhatsApp screenshot): "האם ניתן לייצא
לPDF והאם ניתן לשלוט באורך הסיכום ועוד פרמטרים שונים להתאמה אישית שלו
לצורך?" The answer approved was "הכול (מומלץ)": a PDF button that works on
an iPhone, pages and reading time on the summary, the length and options at
the upload and in "באורך אחר", and versions in another length drawing on
the monthly budget. With one condition: "חשוב מאוד שזה לא יפגע באיכות שלהם
ורק ישפר אותם".

The PDF is its own page: [`pdf.md`](pdf.md). This page is the rest. Yoad's
steps are in [`RELEASE-SM.md`](RELEASE-SM.md).

## What members see

1. **The upload** ("העלאת הרצאה"): "איך לכתוב את הסיכום", three tiles with
   a line under the one chosen:
   - **תמציתי**: "כל העובדות מהשקפים, במשפטים קצרים. בערך שליש פחות מילים."
   - **רגיל** (the default): "כמו שהסיכומים נכתבים תמיד."
   - **מפורט**: "כל מנגנון מוסבר צעד אחר צעד. בערך 40% יותר מילים."

   Once the slides are read, the line also says about how long the length
   picked comes out for them ("כ-17 עמודים · זמן קריאה כ-40 דקות"). "עוד
   אפשרויות" folds three options, open by itself when one of them is not
   the default:
   - **תיבות ״הרחבה״** (on): knowledge that was not said in the lecture,
     in its own box. Off, the summary keeps only what is on the slides.
   - **מונחים גם בעברית** (off): the Hebrew term in parentheses, the first
     time an English term appears.
   - **דגש למבחן** (off): at the end of each part, a "למבחן" box with what
     is most likely to be asked.

   "איפוס האפשרויות" (once one differs) puts the three back. The choice is kept on the
   lecture, and the phone remembers it for its next upload
   (`study-summary-style` in local storage; nothing for the default).
2. **"העלאה של כמה קבצים"**: the same choice in the card above the button
   ("איך לכתוב את הסיכומים"), saved on every lecture of the batch. The
   card's cost line counts the length chosen.
3. **The reader**: under the title, once every part is written, "כ-N עמודים
   · זמן קריאה כ-M דקות", and how the summary was asked to be written when
   it is not the usual way ("מפורט · דגש למבחן"), from the start.
4. **"באורך אחר"**, a button in the row under the title ("באורך אחר · 2"
   once there are versions, with a dot while one is being written). Its
   sheet, "לכתוב באורך אחר":
   - a line on what a version is: "נוסח נוסף של הסיכום, באורך או
     באפשרויות אחרות. הוא נשמר ליד הסיכום של הקבוצה ולא במקומו: ההערות,
     השאלות והתיקונים נשארים על הסיכום של הקבוצה."
   - the lecture's versions, each with its name, its state ("מוכן לקריאה",
     "נכתבו 3 מתוך 8 חלקים", "נעצר: …") and "לבקשת {name}" when another
     member asked for it; "לקריאה", "להמשיך" for a stopped one, "למחוק" for
     one's own;
   - the same picker ("באיזה אורך לכתוב", "נוסח חדש" once there is one),
     with the group's own length marked "של הקבוצה" and each length's size
     scaled from the group's written text; the first other length without a
     version is picked; "לכתוב נוסח {length}";
   - "הנוסח נכתב באותה דרך של הסיכום, עם התיקונים של הקבוצה, ונכנס
     לתקציב החודשי כמו סיכום. אפשר לסגור את האפליקציה בינתיים."
   - with 3 versions: "יש כבר 3 נוסחים להרצאה הזו. כדי לבקש נוסח אחר, צריך
     קודם למחוק אחד מהם."
5. **A version** (`?l=<lecture>&ver=<key>`), read only: "נוסח מפורט, לבקשת
   נועה. לקריאה בלבד: ההערות, השאלות והתיקונים של הקבוצה נמצאים בסיכום של
   הקבוצה.", a switch between the versions, "לסיכום של הקבוצה" and
   "שיתוף". Parts appear as they are written; the others say "בתור",
   "בכתיבה" or "נעצר". Its size line once it is all written.
6. **"שיתוף" on a version**: the share sheet as for the summary, named
   "שיתוף הנוסח": "קישור לנוסח" (`?l=<lecture>&ver=<key>`, sent as
   "{title} (נוסח מפורט): <link>"), "קובץ PDF" (the version's own text,
   "נוסח מפורט" under the title on the title page, the file "{title} - נוסח
   מפורט.pdf") and "הדפסה מהמכשיר". No recording notes: those belong to the
   group's text.

## The quality: the usual summary does not change, and nothing gives up a fact

The settings are lines in the writer's request for each part, built by
`shared/study/summaryStyle.ts`:

- **The default sends exactly the request it always sent.** `styleLines`
  gives no line and `styledTarget` gives the same word target. The test
  "partRequest with the group's settings" (`server/study/writer.test.ts`)
  compares the default's request byte for byte, so a summary written the
  usual way cannot be affected.
- **The cached prefix never changes.** The system prompt and the deck are
  the same in every setting; a setting's lines go after the word target and
  before the request's last line, so a version's parts read the deck from
  the cache as the summary's parts do.
- **Every line names the one rule it changes and keeps the rest**, above
  all completeness and fidelity to the slides (each line says so):
  - תמציתי: the word target is 0.7 times the usual (rounded to 50, at least
    200), saved with the existing LENGTH rules' cuts only; every fact of
    the slides still appears, and at most one הרחבה box a part.
  - מפורט: 1.4 times (at least 250), spent on explaining the lecture's own
    facts (each mechanism as a causal chain, the reason for each rule);
    a fact that is not in the lecture still goes in a הרחבה box or nowhere,
    and the limits on boxes are the same.
  - בלי תיבות ״הרחבה״: no box, and no textbook reason where the last check
    would add one in a box. Everything comes from the lecture.
  - מונחים גם בעברית: standard Hebrew medical terms for structures,
    processes, cells, signs and concepts; never for drugs, organisms,
    genes, enzymes, receptors, molecules or abbreviations, never an English
    word in Hebrew letters; one parenthesis a sentence.
  - דגש למבחן: one "למבחן" box at the end of a part with 2 to 5 short
    sentences restating its most testable facts, each with its source tag,
    nothing new; not counted in the word target.
- **A version is written as the summary is**: the same writer, model and
  checks (`server/study/writer.ts`), the group's corrections of each part
  given to it (so a fixed mistake does not come back), and the pictures of
  the slides as the summary had them.
- **The group's text is never touched.** A version is a row per part in
  `study_versions`; comments, questions, cards, corrections and read marks
  stay on the group's summary.

## Cost and limits

- A version is paid for as a summary is, from the group's one monthly
  budget (`STUDY_MONTHLY_USD`, $80): each part reserved and settled through
  the ledger (kind `part`, ref `v:<key>:<part>`). Its cost is the summary's
  with the parts' text scaled by the length (`outputFactor`: 0.7, 1 or 1.4,
  and 0.1 more with "דגש למבחן"; `summaryUsd` in `shared/study/batch.ts`
  prices it). The upload's cost line uses the same factor.
- At most 3 versions a lecture; a version of the group's own style is
  refused ("same style"); only a summary whose parts are all written
  ("not ready" otherwise); only by the server ("server off" while server
  writing is off).
- Versions share the group's three writers with summaries, past exams and
  similar questions, and leave one to a lecture waiting to be written.
- Only the member who asked for a version may delete it, and not while a
  part of it is being written ("busy").

The refusals' words are in `src/study/lib/versionsCopy.ts` (every code the
SQL raises has words: `failText.test.ts`).

## Pages and reading time

`shared/study/summarySize.ts`, pure, so the phone and the tests count alike.
Pages are the PDF's: A4 at 11pt, a title page and a table of contents (a
line for each `##` and `###` heading), each part from a new page, a picture
at most 95 mm high and never split. Reading is at a study pace: 150 words a
minute, a quarter of a minute more for each picture and a tenth for each
table row.

**How the constants were measured.** 22 synthetic summaries in the
writer's shapes (paragraphs with lead-ins, lists, tables, boxes, pictures;
176 parts, no course material) were rendered by the server's own renderer
(`server/study/pdf.ts` with a local Chromium), and each part's first page
was read from the PDF's named destinations. A least-squares fit gave:

| | Pages |
|---|---|
| Words outside tables | 570 a page |
| Words in tables | 410 a page |
| A list item, beyond its words | 0.017 |
| A `##` or `###` heading | 0.055 |
| A table row | 0.017 |
| A picture with its caption | 0.42 |
| A part | its total less 0.02, rounded up, at least 1 |
| The front | the title page, and a contents page for each 34 lines (at least one) |

**Before and after**: the first count (400 words a page, two front pages)
put 77 of 104 held-out parts on the right number and was 3 to 4 pages short
on some summaries. Now 162 of 176 parts are exact and the rest within a
page; 21 of the 22 summaries are within a page and the other within two.
The fixture lecture: 10 pages counted, 10 in its PDF.

Before anything is written, the upload guesses from the slides
(`expectedSize`: the word target in that length, its share of list items
and headings, the pictures), and "באורך אחר" scales the group's written
text (`scaledSize`, keeping its front pages). Both say "כ-": the PDF says
its own number when it is made. Each part takes at least a page, so a small
deck can show the same number for all three lengths.

## Without section SM

Everything waits for the database: `stylesOn()` (`src/study/lib/stylesOn.ts`)
reads health's `schema.SM` once a session. Until part 17 runs, the upload
shows no choice and sends no style (the insert is the one it always was),
the reader shows no "באורך אחר" and no style, and nothing reads the style or
the versions. The size line needs nothing and shows either way. SM is not
in the build's required schema, so the app keeps working, and
`/api/study/health` keeps `"schemaOk": true`, before part 17.

## The data (section SM 1, part 17)

- `study_lectures.style` (jsonb, null for the default): only what differs,
  `{length: "short"|"long", boxes: false, hebrew: true, exam: true}`;
  checked by `public.study_style_ok`, sent with the lecture's insert (added
  to its grant), returned by `study_writing_input`.
- `study_versions`: a row per part of a version, keyed by (lecture, style
  key, part). The key names the style in a fixed order:
  `^(short|normal|long)(-nobox)?(-he)?(-exam)?$` ("short", "long-exam",
  "normal-nobox-he"). Members read their group's; only the functions write.
- Members: `study_version_start` (refusals `forbidden`, `lecture not
  found`, `bad style`, `same style`, `not ready`, `bad figures`, `server
  off`, `too many versions`; asked again, its failed parts start over) and
  `study_version_delete` (`forbidden`, `busy`).
- The server (the server key only): `study_version_claim`,
  `study_version_input`, `study_version_progress`, `study_version_finish`;
  `api/study/work.ts`'s `{version}` branch writes one part. The sweeper
  `study_private.version_dispatch` has its own pg_cron job
  (`study-version-dispatch`); a finished part kicks the next at once.
  `group_live` is redefined to count the versions' writers.

## Tests and files

- Unit: `shared/study/summaryStyle.test.ts`, `shared/study/summarySize.test.ts`,
  `server/study/writer.test.ts` (the default's request byte for byte),
  `server/study/work.test.ts` (the `{version}` branch), `server/study/batch.test.ts`,
  `src/study/lib/versionsCopy.test.ts`, `src/study/lib/failText.test.ts`;
  SQL in `supabase/tests/study.sql` and `server/study/sqlParts.test.ts`.
- e2e: `e2e/study/summaries.cjs` with `e2e/study/mocks/summaries.cjs`, on the
  flag set `wt` (68 checks: the upload, the batch, the reader, the sheet,
  a version written part by part, its share sheet, PDF and link, another
  member's version, three versions and deleting, and the app without SM).
- The app: `src/study/components/StylePicker.tsx`, `VersionView.tsx` (the
  size line, "באורך אחר", its sheet and the version reader, all lazy),
  `src/study/lib/versions.ts`, `stylesOn.ts`, `src/study/styles/summaries.css`.
  The entry chunk holds only their lazy imports and `stylesOn`.
