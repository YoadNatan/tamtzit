# תמצית, practice first (section D 1): Yoad's steps

Slice 1 of [`spec-d.md`](spec-d.md): the card after reading, ״היום״'s practice
and exam cards, the course's coverage line, the tips, the guide's step and
help's row ([`practice-first.md`](practice-first.md)). Yoad's answers: every
recommended option of the spec's §9, and 1(b) for slice 2b (the header of
`spec-d.md`). Built on `dev`; nothing shows before the flag.

## Rules for all of it

- **Order:** the code is merged to `main` and deployed first (the flag is
  off, so nothing changes, except decision 4 in step 3), then part 13, then
  the flag. Never the flag before part 13: `/api/study/health` would report
  D 1 missing (`"schemaOk": false`).
- **Money:** section D spends nothing; it only reads. The one tap makes a set
  of 5 from the practice sets' $12 line (about $0.20; up to about $0.50 with
  staged cases, about $0.34 when the lecture's points are read first), the
  same action as ״סט חדש״. Everything else in this slice is free.
- Every step can be undone with step 7.

## The steps

1. **Before: dev's parts 1 to 12 are loaded.** Section D reads sections F, Q,
   M, G, S, L and O. If any is missing or older, part 13 stops at its first
   line with a message naming it, for example:
   ```
   section D needs O 1 first (run parts 1 to 12, then part 13)
   ```
   Then run `supabase/parts/1.sql` to `12.sql` in order (as their own release
   notes say) and part 13 again.
2. **Supabase → SQL Editor: run `supabase/parts/13.sql`** (section D at 1;
   safe to run again), to the end. Parts 1 to 12 changed only in their
   headers and section B's comment, so there is no need to run them again for
   this slice. Then check, read only:
   ```sql
   select public.study_schema() ->> 'D' as d;                                                              -- 1
   select has_function_privilege('anon', 'public.study_my_practice_step(uuid, uuid)', 'execute') as anon;   -- false
   select has_function_privilege('authenticated', 'public.study_course_coverage(uuid)', 'execute') as auth; -- true
   ```
3. **Decision 4 takes effect when the code deploys**: the points read ahead
   (part of writing a summary) go on to the cap, like the summaries. Nothing
   to set.
4. **Preview, Yoad's choice.** Preview shares the production database, and
   [`RELEASE-L1.md`](RELEASE-L1.md) keeps `VITE_STUDY_MAKE` and
   `VITE_STUDY_SETS` off Preview. Either:
   - set `VITE_STUDY_PRACTICE_FIRST=1` (with `VITE_STUDY_MAKE` and
     `VITE_STUDY_SETS`) on Preview **scoped to the `dev` branch only**, with
     Yoad alone trying it and using only the free paths (any set made there
     spends the real budget); or
   - skip Preview and go to step 5.
5. **Production: set `VITE_STUDY_PRACTICE_FIRST=1` and redeploy.** Never
   before part 13: the health check then reports D 1 missing. It shows only
   where practice and `VITE_STUDY_MAKE` are on; the member's own set in the
   making and ״לפתור שוב״ need `VITE_STUDY_SETS`, the exam card
   `VITE_STUDY_COURSES`, its ״סימולציה״ `VITE_STUDY_EXAMS`, the guide's step
   `VITE_STUDY_GUIDE`.
6. **Check on a phone:**
   - at the end of a summary, the card ״אחרי הקריאה״ (with 5 or more
     questions the member never answered, ״לתרגל … · בחינם״; with fewer,
     ״ליצור 5 שאלות · כ-$…״);
   - ״היום״: the practice card (or the exam card, when a course's exam is
     within 21 days);
   - a course page: ״ב-… מתוך … ההרצאות יש שאלות בבנק.״
   - `/api/study/health`: `"schema"` has `"D": 1` and `"schemaOk": true`.
7. **Rollback:** unset the flag and redeploy; the screens are as before.
   Section D is read-only and can stay. Decision 4: if the points' spending
   surprises, turn the read ahead off with its existing switch, in seconds:
   ```sql
   update study_private.features set enabled = false, changed_at = now() where name = 'points_ahead';
   ```
   (and `enabled = true` to turn it back on).

## After it is on

For two weeks, measure practising on reading day (the gate to slice 2, spec
§12): the query is at the end of [`practice-first.md`](practice-first.md).
Target: half of the reads followed by 5 answers within 24 hours.
