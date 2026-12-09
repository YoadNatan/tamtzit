# תמצית, the group's chat with @הדוקטור (section GC 1): Yoad's steps

״הצ׳אט של הקבוצה״ on ״יחד״: one channel for the whole group and one for
each lecture, with unread counts; ״צ׳אט״ in the lecture's row of actions;
״לצטט בצ׳אט״ in a paragraph's sheet. Messages with a quote of a paragraph,
replies, deleting one's own, live for everyone. "@" calls a member (marked
for them, with a notice ״קראו לך בצ׳אט״) or הדוקטור, whose answer is
written into the channel for everyone, from the lecture's slides and
summary. The design: [`group-chat.md`](group-chat.md). One SQL part, one
Vercel variable (Production only), no new key. The personal chats with the
doctor do not change.

Cost: a doctor's answer here is a call of the personal chat's kind, paid from
the same monthly line, by the member who called it (the same daily count,
none today). One answer at a time in each channel. Messages between members
cost nothing.

## What is in it

- **SQL section GC 1**: all of part 18 (`supabase/parts/18.sql`, 19,406
  bytes): two tables (`study_chat_messages`, `study_chat_reads`), one private
  table (the answer in flight per channel), the switch `group_chat` (on), the
  notice kind `chat_mention`, four member functions and two the server calls
  with its key. Members read through RLS and write only through the
  functions; the doctor's rows only with the server key. It adds the
  messages to Realtime. It changes nothing that is there, does not need part
  19, and is safe to repeat.
- **The server**: op `group_chat` on `/api/study/ai` (no new function), 503
  `schema` without GC.
- **The app, behind `VITE_STUDY_GROUP_CHAT`**: the card, the chip, the
  quote's action and the channel screen. Nothing shows until health says
  GC 1, so the flag can never break the app.

## Steps, in order

0. **Before anything (read only).** Parts 1 to 17 must be in. In the
   Supabase SQL Editor:
   ```sql
   select study_schema()->'K', study_schema()->'DR', study_schema()->'R';  -- 2, 1, 1
   ```
   Part 18 checks F 1, K 2 and DR 1 itself and stops with "section GC needs
   … first" naming what is missing. Without R (notifications) it still runs;
   calls by name are then only marked in the chat.
1. **Supabase → SQL Editor: run `supabase/parts/18.sql`**, to the end. Then
   check, read only:
   ```sql
   select study_schema()->'GC';  -- 1
   select count(*) from pg_proc where proname in ('study_chat_send', 'study_chat_delete',
     'study_chat_seen', 'study_chat_unread', 'study_chat_ask', 'study_chat_answer');  -- 6
   select name, enabled from study_private.features where name = 'group_chat';  -- true
   select count(*) from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'study_chat_messages';  -- 1
   ```
   If the last one is 0, the notice "no supabase_realtime publication" was
   shown: the chat still works, but a message shows for the others only when
   they open the channel again.
2. **Vercel → project `tamtzit-app` → Settings → Environment Variables:**
   `VITE_STUDY_GROUP_CHAT` = `1`, **Production only**. @הדוקטור in the chat
   needs `VITE_STUDY_DOCTOR` too (production has it); without it the chat
   works between members only.
3. **Merge and deploy** as usual (or redeploy Production if it is already
   merged). The order does not matter for the app (it waits for GC 1), but
   the chat shows only after both.
4. **Check** `https://tamtzit-app.vercel.app/api/study/health`:
   `"schemaOk": true` and `"GC": 1` under `schema`.
5. **A smoke test on two phones** (about 10 minutes; it makes one or two
   doctor answers):
   - ״יחד״: ״הצ׳אט של הקבוצה״ with ״כל הקבוצה״. Open it, write a message:
     it shows on the other phone at once, and the card there counts it.
   - "@" → a member → send: on their phone the message is marked ״קראו
     לך״, and (with notifications on) the bell has ״קראו לך בצ׳אט״.
   - A lecture → ״צ׳אט״ opens its channel. Back to the summary → a paragraph
     → ״לכתוב לקבוצה״ → ״לצטט בצ׳אט״: the paragraph is in the composer.
     "@" → הדוקטור → a question → send: the line over the composer says the
     doctor answers everyone; the answer grows on both phones, its [ש׳ n]
     opens the slide, and what is not from the slides is marked.
   - While it is written, ask the doctor again from the other phone: ״הדוקטור
     כבר עונה כאן. אפשר לקרוא שוב בעוד רגע.״, and the text stays.
   - Tap the quote in a message: the paragraph opens; Back says ״→ לצ׳אט״.
   - ״…״ on one's own message → ״למחוק״: it says ״ההודעה נמחקה״ for everyone.
   - Read only:
     ```sql
     select role, state, left(body, 40), created_at from public.study_chat_messages order by created_at desc limit 5;
     select kind, ref, count(*), sum(cost_usd) from public.study_usage where created_at > now() - interval '1 hour' group by kind, ref;
     ```

## Turning it off

- **At once, for everyone, no deploy** (the switch):
  ```sql
  update study_private.features set enabled = false, changed_at = now() where name = 'group_chat';
  ```
  Sending says ״הצ׳אט כבוי כרגע.״ and the doctor answers nowhere in the
  chat; the messages stay readable. `true` turns it back on. The doctor's own
  switch (`doctor`) also stops it answering here, and so does the chat's
  monthly line.
- **Hide it**: turn `VITE_STUDY_GROUP_CHAT` off and redeploy. The card, the
  chip and the quote's action go; a channel's link opens ״יחד״. The tables
  and functions stay; there is nothing to undo in SQL.
