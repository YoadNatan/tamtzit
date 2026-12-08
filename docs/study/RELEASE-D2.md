# תמצית, remember over time (section D 2): Yoad's steps

Slice 2 of [`spec-d.md`](spec-d.md): review rows in ״החזרה של היום״, ״תצוגה״
with its three ways to read, and ״שלי״ ← ״אוטומציות״ with the member's own
rows ([`review.md`](review.md)). Decision 2's answer: the review switch is
on for every member until they turn it off. Built on `dev`; nothing shows
before the flag.

## Rules for all of it

- **Order:** the code is merged to `main` and deployed first (the flag is
  off, so nothing changes), then part 13, then the flag. Never the flag
  before part 13: `/api/study/health` would report D 2 missing
  (`"schemaOk": false`), and the app would show its schema notice instead of
  the screens.
- **Money:** none. Section D 2 adds two columns and two functions that read
  the members' own answers; the review asks questions already in the bank,
  and nothing calls a model.
- Every step can be undone with step 5.

## The steps

1. **Before: section D is at 1.** In Supabase → SQL Editor, read only:
   ```sql
   select public.study_schema() ->> 'D' as d;   -- 1
   ```
   1 means slice 1's release ran part 13 ([`RELEASE-D1.md`](RELEASE-D1.md)).
   Parts 1 to 12 have not changed since then (they are byte for byte slice
   1's), so there is nothing to run again before part 13. If it says null,
   slice 1 is not released yet: do RELEASE-D1.md's step 1 first; part 13 then
   loads D 1 and D 2 together, and RELEASE-D1.md's checks apply too. Part 13
   now also needs section T at 2 (where the members' preferences live); if
   anything is missing, it stops at its first line with a message naming
   it, for example:
   ```
   section D needs L 1, O 1 first (run parts 1 to 12, then part 13)
   ```
2. **Supabase → SQL Editor: run `supabase/parts/13.sql`** (section D at 2;
   safe to run again, also with members' rows), to the end. Then check, read
   only:
   ```sql
   select public.study_schema() ->> 'D' as d;                                                                            -- 2
   select has_function_privilege('anon', 'public.study_my_review(uuid, timestamptz, uuid[])', 'execute') as anon;        -- false
   select has_function_privilege('authenticated', 'public.study_my_review(uuid, timestamptz, uuid[])', 'execute') as auth; -- true
   select has_function_privilege('anon', 'public.study_review_pref(uuid, boolean, uuid, boolean)', 'execute') as anon;   -- false
   select has_function_privilege('authenticated', 'public.study_review_pref(uuid, boolean, uuid, boolean)', 'execute') as auth; -- true
   select column_name, data_type, column_default, is_nullable
     from information_schema.columns
    where table_schema = 'public' and table_name = 'study_member_prefs' and column_name in ('review', 'review_skip')
    order by column_name;
   -- review      | boolean | true         | NO
   -- review_skip | ARRAY   | '{}'::uuid[] | NO
   ```
3. **Preview, Yoad's choice.** Preview shares the production database:
   whatever Yoad answers there, and the review switch and stopped lectures
   there, are Yoad's real ones (all free). Either:
   - set `VITE_STUDY_REVIEW=1` on Preview **scoped to the `dev` branch
     only** and redeploy `dev`; `/api/study/health` on the preview says
     `"schemaOk": true`; then, on a phone: ״היום״'s review rows (from the
     lectures Yoad marked read in the last month), a lecture's ״תצוגה״, and
     ״שלי״ ← ״אוטומציות״; or
   - skip Preview and go to step 4.
4. **Production: set `VITE_STUDY_REVIEW=1` and redeploy `main`.** Never
   before part 13. It shows only where practice (`VITE_STUDY_PRACTICE`) and
   ״היום״ (`VITE_STUDY_TODAY`) are on; ״הערות מההקלטה״ in ״תצוגה״ needs
   `VITE_STUDY_RECORDINGS`. Then:
   - `/api/study/health`: `"schema"` has `"D": 2` and `"schemaOk": true`;
   - on a phone: ״היום״ has a row ״חזרה על ״…״״ with ״קראת לפני … ימים״ (for a
     lecture read in the last month with at least 3 key questions); its
     ״לתרגל״ asks the lecture's key questions (at most 4 at 10 minutes, 8
     at 20 or 45) and ends with when the lecture comes back; a lecture's
     header reads ״תוכן״ ״תצוגה״ ״שיתוף״; ״שלי״ has ״אוטומציות״.

   **What to expect on day one:** every member's reads of about the last
   month come back at once, merged into their later steps (a step left
   alone for more than its gap counts as the next one), at most 1 row a day
   at 10 minutes and 2 at 20 or 45, counting the rows practised that day;
   the rest wait for the next days. Lectures of a course whose exam passed,
   or with fewer than 3 key questions, do not come back; nor do the lectures
   of the group's active plan while it is active (its own rounds bring them
   back).
5. **Rollback:** remove the variable and redeploy; the screens are as
   before. The SQL can stay: nothing calls it. The members' switches and
   stopped lectures are kept, so turning the flag on again picks up where it
   was.

## After it is on

For 28 days, measure the review (the gate to slice 3, spec §8 row 2 and
§12 item 3): the three queries are in [`review.md`](review.md), "The
measures". Target: 60% of the due review steps finished within 2 days, in
each group of 3 or more members.
