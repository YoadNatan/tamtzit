# תמצית, a lecture's names (section TL): the owner's steps

A lecture gets a title that names its topic in the deck's language, and a
short Hebrew line under it ([`titles.md`](titles.md)): a file named, say,
"CKD 26" becomes "Chronic Kidney Disease (CKD)" with ״שלבים, סיבות וטיפול״
under it. The uploader and the group's creator can rename a lecture
(״לשנות שם״), and the reader shows the file it came from (״קובץ: …״). Built
on `feat/titles`.

## Rules for all of it

- **Order:** the code is merged to `main` and deployed first (the flag is
  off, so nothing changes), then part 14, then the flag, then, if wanted,
  the backfill. Never the flag before part 14: `/api/study/health` would
  report TL missing (`"schemaOk": false`), and the app would show its schema
  notice instead of the screens.
- **What changes before the flag:** once part 14 has run, every lecture
  whose summary is written from then on is named from its content (its
  title only while it is still the file's name; a name typed at upload
  stays), with or without the flag. The Hebrew line, the file's name and
  ״לשנות שם״ show only with the flag.
- **Money:** a new lecture's names come in the outline's own call, well
  under a cent a lecture. The backfill (step 6) is one call per batch of up
  to 8 lectures of one group, from what is stored of them (no file is read
  again): about $0.05 a batch, at most about $0.07 reserved, charged to each
  group's monthly budget, and it stops at 80% of a group's month. Nothing
  else calls a model.
- Every step can be undone with step 8.

## The steps

1. **Before (read only).** In Supabase → SQL Editor:
   ```sql
   select public.study_schema() ->> 'F' as f, public.study_schema() ->> 'W' as w, public.study_schema() ->> 'TL' as tl;
   -- f and w: a number (1 or more); tl: null
   ```
   Parts 1 to 13 need no new run: only their first lines changed ("part N
   of 14"), and part 1's new lines matter only on a later run of part 1
   (they keep the upload's new column once part 14 has added it).
2. **GitHub: merge `feat/titles` into `main`**, and let Vercel deploy
   `main` to Production as usual. `VITE_STUDY_TITLES` is not set yet, so
   nothing changes on screen, and `/api/study/health` still says
   `"schemaOk": true`.
3. **Supabase → SQL Editor: run `supabase/parts/14.sql`** (section TL at 1;
   safe to run again), to the end. If it stops at its first line with
   `section TL needs F 1, W 1 first (run parts 1 to 13, then part 14)`, run
   parts 1 to 13 first, in order. Then check, read only:
   ```sql
   select public.study_schema() ->> 'TL' as tl;                                                                   -- 1
   select enabled from study_private.features where name = 'titles_backfill';                                      -- false
   select title_source, count(*) from public.study_lectures group by 1 order by 1;                                -- file and member, no content yet
   select has_column_privilege('authenticated', 'public.study_lectures', 'title_source', 'insert') as upload;      -- true
   select has_function_privilege('authenticated', 'public.study_lecture_rename(uuid, text)', 'execute') as rename; -- true
   select has_function_privilege('anon', 'public.study_lecture_rename(uuid, text)', 'execute') as anon;           -- false
   select has_function_privilege('authenticated', 'public.study_titles_claim(int, text)', 'execute') as claim;     -- false
   ```
   `file` is a title the upload filled in from the file (or its first
   slide); `member` one a member typed. From here on, new summaries name
   their lectures (the rules above).
4. **Vercel: the variable goes to Production only.** Vercel → `tamtzit-app`
   → Settings → Environment Variables → Add: `VITE_STUDY_TITLES` = `1`, with
   only **Production** ticked, never Preview (Preview shares the production
   database). After step 3 only: from here on, any deploy of `main` turns
   the flag on.
5. **Production: redeploy `main`** (the variable from step 4). Never before
   part 14. Then:
   - `/api/study/health`: `"schema"` has `"TL": 1` and `"schemaOk": true`;
   - on a phone, upload a lecture: the name field is filled in with the
     file's name (or a .pptx's first slide title) without its leftovers
     ("CKD 26.pptx" → "CKD") and says under it ״כשהסיכום יהיה מוכן, השם
     יתעדכן לפי התוכן של ההרצאה.״; once its summary is written,
     the library shows its new title with the Hebrew line under it; at the
     end of the lecture, ״קובץ: CKD 26.pptx״ and, for you, ״לשנות שם״.
6. **The backfill (optional, once): names for the lectures already
   there.** First, read only, what it would name:
   ```sql
   select count(*) from study_private.titles_due();
   select l.group_id, count(*) from study_private.titles_due() d join public.study_lectures l on l.id = d group by 1;
   ```
   The cost is about $0.05 for every 8 of them. Then turn it on and start
   it:
   ```sql
   update study_private.features set enabled = true, changed_at = now() where name = 'titles_backfill';
   select study_private.titles_kick();   -- true
   ```
   `false`: the switch is off, or server writing is not set up (pg_net and
   the Vault secrets `study_worker_key` and `study_site_url`: the README's
   first-time setup, step 4). Without server writing there is no backfill;
   new lectures are still named by their summaries.

   It names up to 8 lectures of one group in each call, oldest first, and
   starts the next call by itself as soon as one is done. A title a member
   typed stays (it gets a Hebrew line if it has none). Each lecture is tried
   once; when none is left, the switch turns itself off.
7. **Watch it (read only)**, every few minutes:
   ```sql
   select count(*) from study_private.titles_due();                            -- down to 0
   select enabled from study_private.features where name = 'titles_backfill';  -- false when it is done
   select title_source, count(*) from public.study_lectures group by 1 order by 1;
   ```
   If the count stops going down while the switch is still on, a group
   reached 80% of its month's budget (Vercel's logs: `study titles <group>:
   paused`): its batch went back unnamed, and the backfill waits. Start it
   again with `select study_private.titles_kick();` once that group's month
   starts over (the 1st), or right away for a pause with no such log line.
8. **Rollback:**
   - the screens: remove the variable and redeploy; the line, the file's
     name and ״לשנות שם״ are gone, and the titles stay as they are;
   - the backfill: `update study_private.features set enabled = false,
     changed_at = now() where name = 'titles_backfill';` (a call already
     running finishes its batch);
   - the server's names for new lectures, if they ever need to stop:
     ```sql
     revoke execute on function public.study_lecture_auto_title(uuid, text, text, text, text) from anon, authenticated;
     ```
     (the summaries are written as before, and each title stays as it was
     uploaded; running part 14 again gives the names back);
   - one title: the uploader or the group's creator with ״לשנות שם״, or in
     the SQL Editor `update public.study_lectures set title = '…' where id
     = '…';` (it is then a member's title, never replaced).

   The SQL can stay.

## What it is

- **SQL:** section TL 1, part 14 alone: `study_lectures.title_source` and
  `subtitle`, the trigger that keeps a title's kind, `study_lecture_rename`,
  `study_lecture_auto_title`, the switch `titles_backfill` (inserted off),
  `study_private.title_tries`, `titles_due`, `titles_kick`,
  `study_titles_claim`, `study_titles_release`, `study_titles_next`.
  Behaviour checks TL-0 to TL-26 in `supabase/tests/study.sql`.
- **Server:** the outline's call asks for the names
  (`server/study/prompts/titles.ts`, `writer.ts`); `/api/study/work` with
  `{"titles": true}` runs a backfill step (`server/study/titlesBackfill.ts`,
  budget kind `titles`).
- **App:** `VITE_STUDY_TITLES` (`shared/study/flags.ts`, needs TL 1); the
  cleaner `shared/study/titles.ts`; the screens in `Library.tsx`,
  `CourseScreen.tsx`, `LectureView.tsx`, `LectureNames.tsx`, `Upload.tsx`,
  `UploadMany.tsx`.
- **Commits on `feat/titles`** (from `02a5874`): e670a8e, 9efd5c3,
  fedc04b, bf98133, the documents' and the cleaner's wider list of
  abbreviations after them ([`titles.md`](titles.md), "Built", says what
  each holds).
