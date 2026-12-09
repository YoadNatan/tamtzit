# תמצית, summaries your way, the PDF and the doctor's answers: Yoad's steps

One release of branch `feat/summaries` (9 Dec 2026), as Yoad asked ("הכול
(מומלץ)", then "שחרר את זה"):

- **Summaries** ([`summaries.md`](summaries.md), section SM 1): "איך לכתוב את
  הסיכום" at the upload (תמציתי, רגיל, מפורט, and three options), "כ-N
  עמודים · זמן קריאה כ-M דקות" under the title, and "באורך אחר": a
  version of a ready summary in another length, kept beside the group's
  text, read, shared and made into a PDF on its own.
- **The server PDF** ([`pdf.md`](pdf.md)): "שיתוף" → "קובץ PDF" makes an A4
  file with a title page, a table of contents with page numbers and "עמוד
  N מתוך M", on an iPhone too.
- **The doctor** ([`doctor.md`](doctor.md)): modes switch within one chat
  (and "אוטומטי" picks one for each message), the answers' settings,
  actions under each answer, starters for what the chat is about, and
  search in "השיחות שלי".

**One step for Yoad: part 17 of the SQL.** No Vercel variable, no key, no
switch. The PDF and the doctor need nothing. The usual summary is written
exactly as before, byte for byte (summaries.md, "The quality").

## Steps, in order

0. **Before anything (read only).** In Supabase → SQL Editor:
   ```sql
   select study_schema()->'S', study_schema()->'O', study_schema()->'WT';  -- 2, 3, 1
   ```
   Part 17 checks F 1, W 2, K 2, S 2 and O 3 itself and stops with "section
   SM needs … first" naming what is missing.
1. **Supabase → SQL Editor: run `supabase/parts/17.sql`** (33,692 bytes),
   to the end. It adds one nullable column, two tables, its functions and a
   pg_cron job; it changes nothing that is there but `group_live`, which now
   counts the versions' writers too, and `study_writing_input`, which now
   returns the lecture's style. Safe to run again. Then check, read only:
   ```sql
   select study_schema()->'SM';  -- 1
   select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'study_lectures' and column_name = 'style';  -- 1
   select to_regclass('public.study_versions') is not null;  -- true
   select count(*) from pg_proc where proname in ('study_version_start', 'study_version_delete',
     'study_version_claim', 'study_version_input', 'study_version_progress', 'study_version_finish');  -- 6
   select jobname, schedule from cron.job where jobname = 'study-version-dispatch';  -- one row, * * * * *
   ```
   It uses the secrets server writing already has (`study_site_url`,
   `study_worker_key`); nothing to add.
2. **Merge and deploy**: done by Claude after Yoad's yes (merge
   `feat/summaries` into `main`; Vercel deploys Production). Steps 1 and 2
   can come in either order: until part 17 runs, the app shows no choice at
   the upload and no "באורך אחר" (the size line and the PDF work either
   way), and `"schemaOk"` stays true.
3. **Check, read only:**
   - `https://tamtzit-app.vercel.app/api/study/health`: `"schemaOk": true`
     and, after step 1, `"SM": 1` under `schema`.
   - `GET https://tamtzit-app.vercel.app/api/study/pdf` answers 405 `{"error":"POST only"}`
     (the smoke workflow checks it too).
4. **A smoke test on a phone** (about 10 minutes; a version is paid for
   from the monthly budget as a summary is):
   - A lecture whose summary is ready: under the title, "כ-N עמודים · זמן
     קריאה כ-M דקות". "שיתוף" → "קובץ PDF": "ה-PDF מוכן: N עמודים" in about
     10 seconds the first time; open it: title page, contents with page
     numbers, "עמוד i מתוך N".
   - "באורך אחר" → "מפורט" → "לכתוב נוסח מפורט": its row says "בכתיבה, חלק
     אחרי חלק", "נכתבו 1 מתוך N חלקים" and so on, then "מוכן לקריאה"; "לקריאה" shows "נוסח מפורט" with "לקריאה
     בלבד…", and "שיתוף" there gives "קישור לנוסח" and its own PDF.
   - "העלאת הרצאה": "איך לכתוב את הסיכום" with the three lengths; leave
     "רגיל" for the usual summary.
   - The doctor: "איך לענות" over the composer, "אוטומטי" by default.

## Rolling back

- **Summaries**: revert the merge. The app stops offering the choice and
  versions, and the server stops writing them (its sweeper's calls find no
  such work). Nothing to undo in SQL: a nullable column and two tables that
  nothing else reads; the sweeper can stay or go with
  `select cron.unschedule('study-version-dispatch');`.
- **The PDF**: Vercel → Settings → Environment Variables:
  `VITE_STUDY_PDF` = `0`, Production only, then redeploy. "הדפסה מהמכשיר"
  stays.
- **The doctor**: revert the merge (no SQL, no variable).
