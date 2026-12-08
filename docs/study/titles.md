# A lecture's names (section TL)

A lecture was named at upload after its file or its first slide, so the
library showed what the file's name had in it, as in these made-up names:
"PE", "CKD 26", "Pneumothorax 1-סטודנטים", "PANCREATITIS שנה ג", "Heart
Failure with Preserved Ejection Fraction (HFpEF) _250314_093012", "THE ACUTE
ABDOMEN -What the Surgeon Looks For", "IRON DEFICIENCY ANEMIA". From
section TL a lecture has two names: a title that names its topic in the
deck's language, the way a textbook or a syllabus does ("Chronic Kidney
Disease (CKD)"), and a short Hebrew line under it that says what the
lecture covers ("שלבים, סיבות וטיפול"). A name a member typed or saved is
never replaced.

- **Flag:** `VITE_STUDY_TITLES` (`flags.titles`, `shared/study/flags.ts`):
  the Hebrew line under the title in the library, on the course page and in
  the lecture's header; the file's name (״קובץ: …״) and ״לשנות שם״ under the
  reader; the upload's cleaned name with its hint; the batch's cleaned
  names. Unset, the screens are as before (one title; the upload fills in
  the file's name as it is; no renaming), and the app never reads the two
  new columns.
- **The server names without the flag.** Wherever section TL is loaded, the
  outline's call names each new lecture, flag or no flag (the server cannot
  see the app's flags): from part 14 on, new lectures get their content
  titles in the library, without the line until the flag is on. The
  backfill of the lectures already there runs only when the owner turns it
  on.
- **SQL:** section TL at 1, alone in part 14 (`supabase/parts/14.sql`): two
  columns on `study_lectures` (`title_source`, `subtitle`), a trigger,
  ״לשנות שם״ (`study_lecture_rename`), the server's naming function
  (`study_lecture_auto_title`), and the backfill's switch
  `titles_backfill` (inserted off), its table and its functions. The flag
  asks for TL 1 (`requiredSchema`), so with the flag on and part 14 not run,
  `/api/study/health` says `"schemaOk": false` and the app shows its schema
  notice. Part 1 changed too, for later runs only (W2's column grant keeps
  `title_source` once the column is there); parts 2 to 13 changed only in
  their header ("part N of 14").
- **Money:** a new lecture's names come in the outline's own call, a few
  hundred more tokens (the rules and the two names): well under a cent a
  lecture. The backfill is one call
  per batch of up to 8 lectures of one group, from what is stored (no file
  is read again), charged to the group's monthly budget as kind `titles`
  (it stops at the 80% line): about $0.05 a batch, at most about $0.07
  reserved, under a cent a lecture.
- **Package:** TL in `tools/study-bundle.mjs`, slot-only with no slot
  module: 0 B of the entry chunk (cap 300 B). The reader's file line,
  ״לשנות שם״ and its sheet are a lazy chunk (`LectureNames.tsx`), and the
  cleaner (`shared/study/titles.ts`) loads with the upload screens. The
  entry chunk with every flag on is 406,522 B (limit 410,000): 721 B more
  than at `02a5874`, all in F's library and reader (the line under the
  title, the two columns, the lazy import).
- **Owner's steps:** [`RELEASE-TL1.md`](RELEASE-TL1.md).
- **Built:** on `feat/titles` from `02a5874`, 8 December 2026: e670a8e
  the cleaner (with the batch's titles), 9efd5c3 the SQL (section TL,
  part 14), fedc04b the server's names and the backfill, bf98133 the flag,
  the screens and the e2e, then these documents, and after them the
  cleaner's wider list of abbreviations.

## A title's kind

`study_lectures.title_source` says whose the title is:

| Kind | What it is | Set by |
|---|---|---|
| `file` | the name the upload filled in: the file's name or the first slide's title (cleaned, with the flag) | the upload, when the name was left as it was filled in |
| `content` | the server's, from the lecture's content | `study_lecture_auto_title` only |
| `member` | a name a member typed at upload, or saved with ״לשנות שם״ | the upload, when the field was changed; ״לשנות שם״; any other change of the title |

An app from before TL sends no kind; the trigger then tells it from the
lecture's own data (`study_private.title_guess`): the file's name without
`.pptx` or `.pdf`, the name itself, or the first slide's title is `file`,
anything else `member`. Part 14 tells every lecture already there the same
way, once, before the column becomes not null. A title changed later by
anyone but the server's own function becomes a member's, and a member may
change it only on a lecture they uploaded or in a group they opened
(`forbidden` otherwise; the owner in the SQL editor too makes it a
member's).

`study_lectures.subtitle` is the Hebrew line: null until the server gives
one, at most 120 characters in the database (90 asked). Members never write
it.

## The cleaner (no model)

`cleanTitle()` in `shared/study/titles.ts` is pure: the same text always
gives the same title, and cleaning a clean title changes nothing. It
removes the file's leftovers and fixes the capitals:

- the extension, an upload stamp (`_250314_093012`), underscores, a name
  without spaces cut by dots or dashes (`deep-vein-thrombosis`);
- dates and years (`14.03.2025`, `2025-03-14`, `2025-2026`, a trailing year
  such as the `26` of "CKD 26", but not "Trisomy 21" or "Type 2": a number
  after a word such as type, class, part, chapter, trisomy, covid, il, cd,
  הרצאה or שיעור stays);
- versions and copies at the end (`final`, `v2`, `draft`, `copy`,
  `סופי`, `עותק`, `(1)`), and "Copy of" at the start;
- the year of study (`שנה ג`), the semester (`סמסטר א`), the Hebrew year
  (`תשפ"ו`), `סטודנטים` and `לסטודנטים` with what joins them (`1-`);
- a lecture's number before its name (`Lecture 3 -`, `הרצאה 4 -`, `01_`,
  `1.`): the course page numbers the lectures itself;
- a spaced dash or a bar between two parts becomes a colon (a comma after
  the first colon, and before "Part 2"); a dash inside a word stays
  (X-ray, COVID-19, anti-TNF);
- a title shouted in capitals, or written all in small letters, gets Title
  Case; medicine's abbreviations keep their own form wherever they stand
  (DVT, HLA, MRI, ACR/EULAR, IgG4, HbA1c, mRNA, NSAIDs, DOACs, nr-axSpA),
  and a title already in mixed case keeps its own. PsA and pH are not in
  the list: in capitals PSA is as often the prostate's antigen and PH
  pulmonary hypertension, so they stay in capitals;
- at most 200 characters, cut between words. A text that is only
  leftovers gives the text back (never an empty title).

| Uploaded as | Cleaned |
|---|---|
| PE | PE (an abbreviation: only the content can name it) |
| CKD 26 | CKD |
| Pneumothorax 1-סטודנטים | Pneumothorax |
| PANCREATITIS שנה ג | Pancreatitis |
| Heart Failure with Preserved Ejection Fraction (HFpEF) _250314_093012 | Heart Failure with Preserved Ejection Fraction (HFpEF) |
| THE ACUTE ABDOMEN -What the Surgeon Looks For | The Acute Abdomen: What the Surgeon Looks For |
| IRON DEFICIENCY ANEMIA | Iron Deficiency Anemia |
| Copy of DVT_final_v2.pptx | DVT |
| 01_Intro_to_Immunology_2025.pdf | Intro to Immunology |
| RA - Treatment 2026 שנה ד׳ סטודנטים | RA: Treatment |
| שנה ג - פרמקולוגיה - נוגדי קרישה | פרמקולוגיה: נוגדי קרישה |
| VASCULITIS - LARGE VESSEL | Vasculitis: Large Vessel |
| HEART FAILURE WITH REDUCED EF | Heart Failure with Reduced EF |
| dvt in pregnancy | DVT in Pregnancy |
| Trisomy 21 | Trisomy 21 |

The cleaner is used by the upload (the name it fills in), by the batch
(below), and by the server when the model's title is missing or not usable.
`contentTitle()` and `hebrewLine()` check what the model gives (below);
`namesFrom()` picks what to save.

### A batch

״העלאה של כמה קבצים״ names every file of the batch at once with
`batchTitles()`: each file's name cleaned, but files whose different names
would get one title keep the lecture's number ("שיעור 2 - משתנים" and
"שיעור 3 - משתנים" become "שיעור 2: משתנים" and "שיעור 3: משתנים", not
"משתנים" twice), and those still alike keep their names as they came
("Diuretics 25", "Diuretics 26"). It runs over the whole batch, a resumed
one too, so the files of one batch are named alike whichever run uploads
them. Every file of a batch is `file`.

## Named from the content

The outline's call (`server/study/writer.ts`, both paths: the worker and a
phone's `/api/study/outline`) asks, in the same structured answer as the
parts, for the lecture's names (`TITLE_RULES` in
`server/study/prompts/titles.ts`):

- **title:** the topic as a textbook or a syllabus names it, in the
  slides' language, in normal capitals, at most 60 characters, with the
  field's common abbreviation in parentheses when there is one; never the
  file's leftovers (dates, years, versions, course codes, the year of
  study, "students", the lecturer, "Lecture").
- **subtitle:** one short Hebrew line that says what the lecture covers, at
  most 90 characters, no full stop, English terms kept in English: a phrase
  of nouns, never a sentence to the reader, so it reads the same to
  everyone.

The request also says what the lecture was uploaded as (often the file's
name names the topic: "CKD 26"). The answer is checked before it is saved:
`contentTitle()` cleans the title and refuses one that names nothing (no
letters, one generic word such as "Lecture", "מבוא", "סיכום") or one longer
than about 70 characters that cannot be cut at its colon; `hebrewLine()`
keeps one line that is mostly Hebrew (6 Hebrew letters at least, more than
Latin ones), cuts a long one after a comma, drops a final full stop, and
refuses the title again. A title that is not usable leaves the file's own,
cleaned (kind `file`).

Once the parts are saved, the server calls `study_lecture_auto_title` with
the key (only where section TL is there: `schemaHas`). It replaces the
title only while it is still the file's (`file`): a member's title, or a
content title given earlier, stays. It saves the line only while the
lecture has none. It never changes `updated_at`. When the call fails, a
file's title is still cleaned (kind `file`), with no line; when only the
title is not usable, the file's cleaned title goes with the line.

## ״לשנות שם״

The lecture's uploader and the group's creator can rename it, under the
reader: ״לשנות שם״ opens a sheet with the name (״שם ההרצאה״, ״השם משתנה
לכל הקבוצה.״) and ״לשמור״. `study_lecture_rename` tidies the spaces, saves
the name as the member's (`member`: the server never replaces it again) and
returns it; the reader then says ״השם נשמר.״. Errors: `forbidden` (״רק מי
שהעלו את ההרצאה או מי שפתחו את הקבוצה יכולים לשנות לה את השם.״), `bad title`
(empty, or over 200 characters: ״השם ארוך מדי (עד 200 תווים).״), `lecture
not found` and `not signed in` (the app's usual words). Other members see
the file's name and no button. A deleted lecture has no button.

## The backfill

The lectures already there are named once, cheaply, without reading their
files again. The owner turns the switch on and kicks it
([`RELEASE-TL1.md`](RELEASE-TL1.md), step 6):

1. `study_private.titles_kick()` posts `{"titles": true}` to
   `/api/study/work` with the worker's key (through pg_net, as section W's
   kicks; false when server writing is not set up or the switch is off).
2. The worker (`server/study/titlesBackfill.ts`) claims one group's batch:
   at most 8 lectures, oldest first, that are not deleted and still have a
   file's title or no Hebrew line, each claimed for good
   (`study_titles_claim`, the key alone, no member).
3. It reserves one call through the group's budget (kind `titles`, the
   outline's model, stops at 80% of the month). A refusal gives the batch
   back (`study_titles_release`) and stops; a later kick names it.
4. It asks for every lecture's names from what is stored of it: the title
   it was uploaded with, the file's name, the course, up to 12 of its
   parts' headings and its first three slides' text (cut at 1,200
   characters). The rules are the outline's (`TITLE_RULES`).
5. It saves each through `study_lecture_auto_title` (the same rules as a
   new lecture: a member's title stays, and gets a line if it has none). A
   call that fails saves the file's titles cleaned, without a line.
6. When more are left it kicks the next batch (`study_titles_next`). When
   none is left, the claim turns the switch off by itself.

Each lecture is tried once: one whose call failed is not tried again (only
a batch the budget refused goes back), so the backfill never loops. Nothing
runs on a deploy or by itself. What is left, read only:
`select count(*) from study_private.titles_due();`.

## On screen (with `VITE_STUDY_TITLES`)

- **The library:** each card shows the Hebrew line under the title
  (`.lc-sub`, small); the search finds a lecture by its line too.
- **The course page:** each lecture's row shows the line under its title
  (`.c-sub`).
- **The lecture:** the line under the header's title (`.lecture-sub`); at
  the reader's end, ״קובץ: {the file's name}״ and, for the uploader and the
  group's creator, ״לשנות שם״.
- **The upload:** the name field is filled in with the cleaned name (the
  first slide's title of a .pptx, else the file's name). Under it: ״כשהסיכום
  יהיה מוכן, השם יתעדכן לפי התוכן של ההרצאה.״ while it is as filled in
  (sent as `file`), ״השם שכתבת יישאר כמו שהוא.״ once it is changed (sent as
  `member`).
- **The batch:** the cleaned names (above), and the line above the files:
  ״כל קובץ נהיה הרצאה בקורס, בשם של הקובץ ובלי מרצה ותאריך, לפי סדר השמות.
  כשהסיכום מוכן, השם מתעדכן לפי התוכן, ואפשר לשנות אותו גם אחר כך. כל
  הקבוצה רואה אותן בספרייה.״ (it said the name cannot be changed later).

The words are in [`COPY.md`](COPY.md) ("New words: a lecture's names").
Everywhere else (Today's rows, notifications, sharing, the PDF) the title
is the lecture's title, so a content title shows there too.

## Tests

- **Unit** (`npm run test:study`): `shared/study/titles.test.ts` (the
  cleaner on 64 made-up names, idempotence, the batch, the
  content title, the line, what to save), `server/study/prompts/titles.test.ts`
  (one set of rules for both calls; the backfill's request),
  `server/study/section.test.ts` and `server/study/work.test.ts` (the
  outline saves the names; the backfill's claim, budget refusal, failed
  call, next kick; mocked models only), `server/study/sqlParts.test.ts`
  (14 parts), `src/study/lib/route.test.ts` (the flag).
- **SQL** (`supabase/tests/study.sql`, TL-0 to TL-26): the guess, the
  grants, ״לשנות שם״'s people and errors, the server's names (a member's
  title stays, the line once, `updated_at` kept), the backfill's claim,
  order, groups, release, switch and keys. Run three ways on a local
  Postgres 16: the whole file twice, the 14 parts twice (and part 1 alone,
  then 2 to 14), and main's 13 parts with lectures followed by part 14
  twice and the 14 parts: 1,525 checks pass in each, 0 fail.
- **e2e** (`e2e/study/titles.cjs` with `mocks/titles.cjs`, the flag set
  `tl`): the line in the library, its search, the course page and the
  reader; the upload's cleaned name, its hints and kinds; the server's
  title after the outline and a typed one that stays; ״לשנות שם״ for the
  uploader and the creator only, its sheet, refusal and save; the batch's
  names, alike names keeping their numbers; no sideways scroll at 320 px;
  the a11y check, light and dark. With the set `rv` (no flag): nothing of
  it shows, the reads ask for neither column, no rename is called, and the
  server still names. Screens: `titles-*.png` at device scale 2.
- **Size:** `npm run test:bundle`: package TL at 0 B of its 300, the entry
  at 406,522 B with every flag on (above).

## Decisions and open points

1. **The server names wherever TL is loaded**, with no flag of its own: a
   title is data, and the server cannot see the app's flags. The cost is
   inside the outline's call.
2. **One file drops a lecture's number; a batch keeps it where the names
   would be alike.** The course page numbers lectures itself, so "Lecture
   3 - Gout" becomes "Gout"; a batch of "שיעור N - משתנים" keeps "שיעור N".
3. **Who renames:** the uploader and the group's creator, as asked (any
   member may still delete a lecture, as before).
4. **The backfill uses the outline's model** (the route that names a new
   lecture), one call per batch.
5. **Open:** when the model gives no usable title, the server's cleaned
   file title drops a lecture's number even where another lecture of the
   course has the same name (rare: the title is required in the answer).
6. **Open:** the backfill also gives a Hebrew line to lectures whose title
   a member typed (the title stays). If the owner prefers members' lectures
   left alone, `titles_due` can skip `member`.
