# תמצית, files with weights (section WT 1): Yoad's steps

In "סט חדש", "לפי מה לכתוב (לא חובה)" lists the course's past exams and
practice files, each with a weight (נמוך, רגיל, גבוה): an exam is גבוה, a
practice file רגיל. "⬆️ להעלות מבחן או קובץ תרגול" replaces "לצלם"; a set's
page says "נכתב לפי: …"; a ready set's sheet shows the option picked and
"לא יודעים" as its own state. The design: [`weights.md`](weights.md). One SQL
part, one Vercel variable (Production only), no new key and no new switch.

No new model calls: a set is written with one call as before, and its 6
examples come from the chosen files instead of the course's exams. A file
uploaded from "סט חדש" is read as any upload is.

## What is in it

- **SQL section WT 1**: all of part 16 (`supabase/parts/16.sql`, 24,356
  bytes): two nullable columns (`study_exams.weight`,
  `study_question_requests.sources`) and seven functions. It changes nothing
  that is there and is safe to repeat.
- **The server**: `options.sources` on the op `questions` (create), checked
  (400 `bad sources`, 409 `source not ready`, 503 `schema` without WT), the
  boost in the plan, the snapshot kept with the server key, the writer's
  style from the chosen files.
- **The app, behind `VITE_STUDY_WEIGHTS`**: "לפי מה לכתוב", the upload's
  make mode ("להעלות ולהשתמש"), "נכתב לפי", the option picked and "לא
  יודעים", and (with "תרגול חכם") exam topics sooner.

## Steps, in order

0. **Before anything (read only).** Parts 1 to 15 must be in (the combined
   release runs them first). In the Supabase SQL Editor:
   ```sql
   select study_schema()->'L', study_schema()->'O', study_schema()->'DR';  -- 1, 2 or more, 1
   ```
   Part 16 checks F 1, Q 3, S 2, L 1 and O 2 itself and stops with "section
   WT needs … first" naming what is missing.
1. **Supabase → SQL Editor: run `supabase/parts/16.sql`**, to the end. Then
   check, read only:
   ```sql
   select study_schema()->'WT';  -- 1
   select count(*) from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'study_exams' and column_name = 'weight')
        or (table_name = 'study_question_requests' and column_name = 'sources'));  -- 2
   select count(*) from pg_proc where proname in ('study_exam_weight_set', 'study_lecture_sources',
     'study_request_sources_set', 'study_request_style_items', 'study_qset_sources',
     'study_my_choices', 'study_exam_heat');  -- 7
   ```
2. **Vercel → project `tamtzit-app` → Settings → Environment Variables:**
   `VITE_STUDY_WEIGHTS` = `1`, **Production only**. It works only with these
   on as well (production has them): `VITE_STUDY_QUESTIONS`,
   `VITE_STUDY_PRACTICE`, `VITE_STUDY_MAKE`, `VITE_STUDY_SETS`,
   `VITE_STUDY_COURSES`, `VITE_STUDY_EXAMS`, `VITE_STUDY_SHEETS`.
3. **Merge and deploy** as usual (or redeploy Production if it is already
   merged). The order matters: a build with the flag on a database without
   step 1 shows "העדכון של האפליקציה עוד לא הושלם" to everyone until part 16
   runs.
4. **Check** `https://tamtzit-app.vercel.app/api/study/health`:
   `"schemaOk": true`. False: part 16 did not run to the end (step 1).
5. **A smoke test on a phone** (about 10 minutes; it makes one set, as any
   set):
   - "סט חדש" on a lecture whose course has a past exam that was read: under
     "לפי מה לכתוב (לא חובה)" the exam is chosen at "גבוה", with "n שאלות ·
     בקורס", and "איך זה ישפיע:" says its wording and level lead.
   - Change its weight to "רגיל" and back: the line changes.
   - Make the set: its page says "נכתב לפי: <the exam> (גבוה)".
   - Answer one question wrong and one with "לא יודעים": on the ready set,
     the wrong one's sheet marks "✗ הבחירה שלך." on the option picked, and
     "לא יודעים" has its own square and verdict.
   - "⬆️ להעלות מבחן או קובץ תרגול" → a PDF → "✏️ קובץ תרגול" → "להעלות
     ולהשתמש": back in "סט חדש" it is listed as "בקריאה…", and chosen once it
     is read. It is also on the course's page.
   - Read only:
     ```sql
     select title, kind, weight from public.study_exams where deleted_at is null order by created_at desc limit 5;
     select sources from public.study_question_requests order by created_at desc limit 1;
     ```

## Rolling back

Turn `VITE_STUDY_WEIGHTS` off and redeploy. The app goes back to "להדביק
טקסט" and "לצלם", and stops sending files with a set; sets already made keep
their `sources`, which nothing shows. The columns and functions stay; there
is nothing to undo in SQL.
