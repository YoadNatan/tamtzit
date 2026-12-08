# ״תרגול חכם״ (package B)

One private session that picks a member's next questions from the group's
bank by the member's own answers: the questions that come back today,
questions from weak topics, and new questions. ״היום״'s practice card holds
it, ״ההתקדמות שלי״'s topic list leads to it topic by topic, and nobody else
sees any of it. Nothing in it calls a model: it costs $0, and it adds no
table.

- **Flag:** `VITE_STUDY_SMART` (`flags.smart`, in `shared/study/flags.ts`):
  on only with practice, Today, progress and `VITE_STUDY_MAKE` (the create
  screen, for ״סט חדש ‹״ on the card). Unset, the app is as before:
  ״היום״'s practice card, the readiness list ״מוכנות לפי נושא״, no ״לפי
  נושא ‹״ on the practice hub, a link to `s=s.<group>` lands on practice
  and one to `s=n.<lecture>.<part>` on the lecture's practice, with no
  notice, and section P 3 is never called.
- **SQL:** section P at version 3, at the end of section P in part 5
  (`supabase/parts/5.sql`): `public.study_my_smart` and its helper
  `study_private.smart_gap`. Functions only, re-runnable. The flag asks for
  P 3 (`requiredSchema`), so `/api/study/health` reports it missing until
  part 5 runs again.
- **Package:** SM in `tools/study-bundle.mjs`, slot-only like PF (cap 300 B
  of the entry): 0 B there, everything of it in lazy chunks. The entry
  chunk grows by 147 B with every flag on (the flag, `requiredSchema` and
  the routes): 408,538 of 410,000 B, from `dev`'s 408,387.
- **Owner's steps:** "Release" below, with package A's (the server keeps a
  set's checked questions) in the same list.
- **Built:** on `feat/smart-practice`, 8 December 2026, after package A
  (209ff04, WP16) and `dev`'s merge (fb645fd). Yoad's answers to the
  design's three open points: ״בניסוח אחר״ stays in the queue and ״תרגול
  חכם״ leaves its questions out; ״הנושאים שלך״ replaces the readiness list
  (one list); a question whose last answer was wrong comes before the most
  overdue ones.

## The choice

The facts are SQL's (section P 3), the choice is `shared/study/smart.ts`'s
(pure and unit-tested).

- **Study day and topic.** A study day starts at 04:00 Israel time
  (`public.study_day`). A topic is a lecture's part (its heading
  `study_sections.title`), the same ״נושא״ as readiness's rows. Only
  questions with a lecture and a part take part.
- **A day's outcome.** For each question and study day, the member's first
  answer that day (any session or a quiz vote, as readiness counts), over
  the last 365 days.
- **When a question comes back.** After a wrong last outcome, the next
  study day. Otherwise k is the number of right outcomes since the last
  wrong one (so on k different days), and it comes back 3, 7, 14 or 30
  days after the last outcome for k = 1, 2, 3, 4 and more.
- **Weak topic.** Readiness's evidence (the first answer per question per
  study day, last 28 days): 3 answers or more and under 70% right.
- **Eligible.** The group's questions that are not retired, hidden, stale
  or without a key, whose lecture is not deleted; not hidden on this device
  (״להסתיר ממני״), not flagged by the member, and not on ״היום״'s queue
  today, cut or not: the danger list's rows due today and ״בניסוח אחר״ (the
  question and what is asked instead, left out by SQL), and the quiz
  returns, review rows and battles' questions (left out by the app, which
  sends them in `p_hidden`). The queue keeps those, so nothing is asked
  twice in a day.
- **A consequence of ״בניסוח אחר״.** Q-2 keeps every open mistake from an
  earlier study day as a ״בניסוח אחר״ row, so ״תרגול חכם״ asks a question
  whose last answer was wrong only once that mistake is closed another way
  (a right answer to another question on its paragraph). Its chip then says
  when: ״טעית בה לפני יומיים״.
- **A session of N** (5, 10 or 20; 10 by default; the choice kept per
  device in `study-smart-size`):
  1. due, in SQL's order: wrong last first, then the most overdue, then the
     oldest last answer; up to round(0.6 N) (3, 6, 12);
  2. from weak topics, not answered in the last 7 days: never answered
     first, in reading order, then the least recently answered; in turn over
     the weak topics, the weakest first; up to floor(0.3 N) (1, 3, 6);
  3. new in the bank (never answered, outside the weak topics), the newest
     first, for the rest;
  4. still short: more due, then more weak; after that the session is
     simply shorter.
  The picks then go by topic, the topics in the order of their best pick,
  one topic after another in turn; a staged case's chosen steps stay
  together in step order.
- **Why each question comes** (a chip over the question): ״טעית בה אתמול״,
  ״טעית בה לפני יומיים״, ״טעית בה לפני {d} ימים״; ״חוזרת אחרי {3, 7, 14
  או 30} ימים״; ״נושא חלש: {heading}״ (warn); ״חדשה בבנק״. In a topic's
  session a question never answered says ״עוד לא ענית עליה״.

## ״היום״

The queue is as before: danger, ״בניסוח אחר״, review rows, quiz returns,
cards, the pulse, the lane. ״תרגול חכם״ takes the practice card's place
(`SmartCard`, in the card ״תרגול״):

```
תרגול
תרגול חכם · 10 שאלות · 6 חוזרות · 3 מנושא חלש · אחת חדשה
[5] [10 שאלות] [20]
[ לתרגל · כ-13 דק׳ ]
סט חדש ‹    תרגול מהבנק ‹
```

- Its counts are its own picks only; a part with none drops out of the
  line. Singular forms: ״שאלה אחת״, ״אחת חוזרת״, ״אחת מנושא חלש״, ״אחת
  חדשה״; ״מנושא חלש״ when every weak pick is from one topic. The minutes:
  75 s a question, 120 s a case's step.
- With practice first, practice first's exam card, a set to solve again
  and a lecture read today come first; ״תרגול חכם״ replaces only the
  `mixed` and `card` states. With nothing to choose, or when the read
  fails, the card is the practice card as before, with no error.
- One primary, as before: the queue's ״להתחיל״ while it has rows,
  otherwise the card's ״לתרגל״.
- The card reads `study_my_smart` once per load; another size is chosen
  again from the same rows.

## The session and its end

`?v=practice&s=s.<group>&n=10` (the session key `s.<group>`), titled
״תרגול חכם״. The plan it started with (its questions, why each comes and
what its end says) is kept for the study day in sessionStorage
(`study-session:<user>:smart:s.<group>|<n>`), so a reload shows the same
question and chip; on another study day or device it is chosen again.
Answers are saved as in every session.

```
8 מתוך 10 נכונות
משתנים חוסכי אשלגן (K⁺-sparing) · 1 מתוך 1 · חוזרת בעוד 3 ימים
Loop diuretics · 6 מתוך 7 · נושא חלש · טעות חוזרת מחר
Thiazides · 0 מתוך 1 · טעות חוזרת מחר
[ עוד סבב ]                    חזרה להיום
```

A line per topic, in the order asked: right out of asked; ״נושא חלש״ for a
weak topic; with a wrong answer ״טעות חוזרת מחר״ or ״{n} טעויות חוזרות
מחר״, otherwise when the first of them comes back (the smallest gap after
today's answer). ״עוד סבב״ reads the pools again (what was just answered
is not in them). With nothing to ask, the session says ״אין כרגע שאלות
ל״תרגול חכם״. שאלות שענית עליהן חוזרות ביום שלהן, ושאלות חדשות בבנק נכנסות
לכאן.״ and ״חזרה להיום״.

## ״הנושאים שלך״ on ״ההתקדמות שלי״

```
הנושאים שלך                                  רק לך · 28 ימים
Loop diuretics   חלש   ▓▓▓░░░░   3/7       לתרגל ‹
Thiazides              ░▓▓▓░░░   70–90%    לתרגל ‹
Osmotic diuretics      ▓░░░░░░   2 תשובות  לתרגל ‹
חלש: פחות מ-70% נכונות, מ-3 תשובות. טווח מופיע אחרי 20 תשובות בנושא. הכי
קרוב: Loop diuretics, עוד 13 תשובות.
```

It replaces the readiness list (`SmartTopics`): every topic answered in 28
days, weakest first (the right share; topics under 3 answers last). The
range from 20 answers is readiness's, ״r/n״ shows from 3, and a weak topic
gets the chip ״חלש״. The note says what weak means, then readiness's meter
(the nearest topic to a range). ״לתרגל ‹״ opens the topic's session,
`s=n.<lecture>.<part>&n=10`, titled ״תרגול · {heading}״: due first, then
never answered in reading order, then the rest, the least recently answered
first; its end goes back to the list (״חזרה לנושאים״). `?v=progress&x=topics`
opens at the list, and the practice hub's ״לפי נושא ‹״ leads there.

## SQL: section P 3

`public.study_my_smart(p_group uuid, p_now timestamptz default now(),
p_hidden uuid[] default null, p_lecture uuid default null, p_part int
default null)` returns `(question_id, lecture_id, part_idx, heading, kind,
series, step, pool, rank, last_day, last_right, streak, due_day, topic_n,
topic_r)`:

- without a part, the pools: `due` (at most 20), `weak` (at most 20, from
  the 6 weakest topics) and `new` (at most 20), each ranked in the order
  above;
- with `p_lecture` and `p_part`, every eligible question of that part as
  `due`, `new` or `rest`, ranked in the topic session's order.

It reads only `auth.uid()`'s answers, takes the topics' numbers from
readiness, and is `stable security definer` with `search_path = public`;
errors 'not signed in' and 'group not found'; execute only for
`authenticated`. `study_private.smart_gap(k)` is 3, 7, 14 or 30. Part 5 is
158,637 B (the SQL Editor's limit is 170,000). The tests SM1-SM9 in
`supabase/tests/study.sql` (the gaps, the day's first answer, 03:59 and
04:00, every order, every exclusion, the part mode, privacy, the grants and
P 3) pass on a fresh install, on the parts and on an upgrade from `main`'s
schema. The contract (`e2e/study/schema-dump.json`) has the function.

## Tests and e2e

- **Unit:** `shared/study/smart.test.ts` (the gaps, reasons, sizes, fill
  order, topics in turn, case steps, the skip, the mix line, the end lines,
  the topics' order and tiles), `review.test.ts` (the review rows' question
  ids), `practiceSession.test.ts` (the scopes), `route.test.ts` (the
  routes and the flag, P 3), `helpCopy.test.ts` (the help row).
- **e2e:** `e2e/study/smart.cjs`, with `e2e/study/mocks/smart.cjs` playing
  `study_my_smart` over the practice mock's answers. On the flag set `sm`
  (`rv` with `VITE_STUDY_SMART`) it covers ״היום״'s card, its mix and sizes
  (kept after a reload) and the one primary with and without a queue; the
  session's order, chips, a reload and the end; the next study day
  (yesterday's mistakes are ״בניסוח אחר״ and never in it); the queue's
  questions and a hidden one never asked; practice first's precedence;
  nothing to choose and a failed read; ״הנושאים שלך״, its order, chip, note,
  `x=topics` and a topic's session. `sm0` (`ps` with the flag) runs the same
  without practice first; `ps` checks that nothing of it shows without the
  flag. Every screenshot step checks 360 px for sideways scroll, and the
  a11y check runs on each.

  ```
  NODE_PATH=$(npm root -g) E2E_FLAGS=sm E2E_SCALE=2 node e2e/study/smart.cjs <dist> <out dir>
  ```
- **Screenshots** (390 px, light and dark): smart-01-today,
  smart-02-today-with-queue, smart-03-question-reason, smart-04-end,
  smart-05-topics.

## Help

The row ״תרגול חכם״ (`helpCopy.ts`, on with the flag): ״ב״תרגול חכם״ השאלות
נבחרות מהבנק לפי התשובות שלך, וזה גלוי רק לך: שאלות שחוזרות היום, שאלות
מנושאים חלשים ושאלות חדשות. שאלה שענית עליה נכון חוזרת אחרי 3, 7, 14 ו-30
ימים, לפי כמה ימים ברצף ענית עליה נכון. שאלה שטעית בה חוזרת ביום הלימוד הבא
ב״החזרה של היום״. נושא חלש: פחות מ-70% נכונות ב-28 הימים האחרונים, מ-3
תשובות. שאלה שכבר ב״החזרה של היום״ לא נשאלת ב״תרגול חכם״ באותו יום.
ב״ההתקדמות שלי״ אפשר לתרגל נושא אחד. יום לימוד מתחיל ב-04:00. בלי עלות.״

## Release (packages A and B)

Package A (WP16: the server keeps a set's checked questions as they are
written) needs no SQL: its switch `qsets_auto_keep` is already in
production, off. Yoad wants new questions available for practice right
away, so it is turned on at release, without the two weeks of measurement
OD15 asked for. OD15's other condition, the solver's model, holds when the
solver's route is the default model: `modelFor` gives the default for every
key while the switch `routes` is off (`server/study/routes.test.ts`, "the
switch routes off"), and also for a key with no route row. On 8 December
2026 production's `study_private.features` had no `routes` row, so `routes`
is on there (no row: on), and step 4 checks the solver's route.

1. **Merge** into `main` (Vercel deploys Production). It went out with
   the titles, the set screen and names together (branch `rel/all`); names
   took the passkeys out, so none of their code ships.
2. **Supabase → SQL Editor: run `supabase/parts/5.sql`, then every part
   after it, in order, through `15.sql`** (each whole; all safe to run
   again). Not part 5 alone: it also holds section M, whose
   `study_private.meeting__hot_spot` part 6 (section U) defines again as the
   pulse's hook in the meeting's agenda, and part 5 alone puts M's empty
   one back (the README's rule: every run goes on through the last part).
3. **Check** (read only):
   ```sql
   select study_schema()->'P';  -- 3
   ```
4. **The solver's model** (read only):
   ```sql
   select not study_private.feature_on('routes')
          or not exists (select 1 from public.study_model_routes where route = 'solver') as solver_on_default;  -- true
   ```
   If it says false, the solver has a route of its own: turn routes off
   (every kind back to the default model), then check again:
   ```sql
   insert into study_private.features (name, enabled) values ('routes', false)
   on conflict (name) do update set enabled = false, changed_at = now();
   ```
5. **Auto-keep on:**
   ```sql
   update study_private.features set enabled = true, changed_at = now() where name = 'qsets_auto_keep';
   select enabled from study_private.features where name = 'qsets_auto_keep';  -- true
   ```
6. **Vercel → Settings → Environment Variables → Production only:**
   `VITE_STUDY_SMART` = `1`. Never on Preview: Preview shares the
   production database.
7. **Redeploy** Production, so the build takes the flag. Then
   `/api/study/health` says `"schemaOk": true`, and ״היום״ shows ״תרגול חכם
   · …״ in the practice card (with nothing to choose, the practice card as
   before).

**Rollback.** ״תרגול חכם״: unset `VITE_STUDY_SMART` and redeploy (the
function stays, unused). Auto-keep, in seconds and with no redeploy:
```sql
update study_private.features set enabled = false, changed_at = now() where name = 'qsets_auto_keep';
```
(Questions the server already kept stay in the bank; `sets.md`'s snippets
retire them by set or since a date.)
