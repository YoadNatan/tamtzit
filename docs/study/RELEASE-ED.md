# תמצית, free editing with history (section ED 1): Yoad's steps

Any member changes the group's summary directly: "לערוך" on a paragraph
opens "עריכה" in its sheet (the text with a toolbar and a live preview, a
table cell by cell, a heading's words), "להוסיף אחריה" and "למחוק". Every
save is kept: the paragraph's "היסטוריה" with "לשחזר", and "יומן התיקונים".
While a member edits, others see "בעריכה אצל {שם}"; a save in between is
never overwritten silently. Corrections with a source and approval stay, as
"להציע תיקון (עם מקור ואישור)". The design: [`free-edit.md`](free-edit.md).
One SQL part, one Vercel variable (Production only), no new key, no switch,
no model calls.

## What is in it

- **SQL section ED 1**: all of part 19 (`supabase/parts/19.sql`, 33,538
  bytes): two tables (`study_revisions`, `study_edit_holds`, members read
  their group's rows, nothing writes them but the functions), one private
  table (`study_private.revision_moves`), the grammar and anchor helpers in
  `study_private`, and two member functions, `study_free_edit` and
  `study_edit_hold`. It adds the two tables to Realtime. It changes nothing
  that is there and is safe to repeat. It does not need part 18 (section
  GC): it runs after part 17 with or without it.
- **The app, behind `VITE_STUDY_FREE_EDIT`** (it needs
  `VITE_STUDY_CORRECTIONS`, whose sheet tab it lives in) and health's
  `schema.ED`: until part 19 runs, the app shows corrections as before and
  calls nothing new, even with the flag on. ED is not in the build's
  required schema, so `schemaOk` stays true either way.

## Steps, in order

0. **Before anything (read only).** Parts 1 to 17 must be in. In the
   Supabase SQL Editor:
   ```sql
   select study_schema()->'F', study_schema()->'W', study_schema()->'K';  -- 1, 2 or more, 2 or more
   ```
   Part 19 checks F 1, W 2 and K 2 itself and stops with "section ED needs
   … first" naming what is missing.
1. **Supabase → SQL Editor: run `supabase/parts/19.sql`**, to the end. Then
   check, read only:
   ```sql
   select study_schema()->'ED';  -- 1
   select count(*) from pg_tables where schemaname = 'public'
      and tablename in ('study_revisions', 'study_edit_holds');  -- 2
   select count(*) from pg_proc where proname in ('study_free_edit', 'study_edit_hold');  -- 2
   select count(*) from pg_publication_tables where pubname = 'supabase_realtime'
      and tablename in ('study_revisions', 'study_edit_holds');  -- 2
   ```
2. **Check** `https://tamtzit-app.vercel.app/api/study/health`: `"schema"`
   has `"ED": 1` and `"schemaOk"` is still true.
3. **Vercel → project `tamtzit-app` → Settings → Environment Variables:**
   `VITE_STUDY_FREE_EDIT` = `1`, **Production only**. Production has
   `VITE_STUDY_CORRECTIONS` on; without it the flag does nothing.
4. **Merge and deploy** as usual (or redeploy Production if it is already
   merged). The order of steps 1 and 3 does not matter: the app waits for
   `ED` in health.
5. **A smoke test with two phones** (about 10 minutes; it changes a real
   lecture's text, so pick one the group agrees to, and use "לשחזר" at the
   end):
   - On a paragraph: the action reads "לערוך", the sheet opens on "עריכה".
   - Phone A: "לערוך". Phone B: the paragraph shows "בעריכה אצל {A}".
   - Phone A: select two lines, "• רשימה", see the list in "כך זה ייראה",
     write a note, "לשמור". Phone B gets the new text at once, and the
     paragraph's chip reads "שינוי"; its "היסטוריה" shows "עריכה: {A}"
     with the note.
   - Both open the editor on one paragraph; B saves first; A's "לשמור"
     shows "נשמר בינתיים נוסח אחר, של {B}." with both texts; "להחיל את
     שלי מעליו" saves A's, and B's stays in the history.
   - "למחוק" a paragraph with a comment on it: the comment moves to the
     paragraph before; "ביטול" in the toast brings both back.
   - "לשחזר את הנוסח הזה" on the oldest row: the paragraph is back as it
     was, as a new row "שחזור: …".
   - "יומן התיקונים" lists the saves with "לפסקה".
   - Read only:
     ```sql
     select op, anchor, replaced, blocks, note, created_at from public.study_revisions order by created_at desc limit 10;
     select part_idx, anchor, until > now() as live from public.study_edit_holds order by until desc limit 5;
     ```

## Rolling back

Turn `VITE_STUDY_FREE_EDIT` off and redeploy. The paragraph's tab is
"תיקון" again and nothing reads or calls section ED; the text as edited
stays the group's text (corrections apply to it as to any text), and the
history stays in `study_revisions`, unseen. The tables and functions stay;
there is nothing to undo in SQL.

## Open questions

- **A part written again** (a new generation) starts with the writer's text:
  corrections are handed to the writer, edits are not. Rare for a ready
  part; the old history stays in the log.
- **Pictures** are left out of v1 (a summary's picture is a slide's figure;
  a phone photo has no slide). A caption can be edited and a picture
  deleted and restored.
- **The anchor of the edited block** is the phone's (the database does not
  parse Markdown, it checks the block's text at that anchor). An altered
  phone could only misplace rows within its own group's lecture.
