# Remember over time (slice 2)

Slice 2 of [`spec-d.md`](spec-d.md) (§4 F5, F6 and F7's personal part):
every lecture a member read comes back in ״החזרה של היום״ after 1, 3, 7, 14
and 30 days, as one row that asks its key questions; the lecture's header
gets ״תצוגה״, with the text size and three ways to read (one of them hides
the paragraphs, to recall them first); and ״שלי״ ← ״אוטומציות״ lists what
happens without a press, with its cost and its limit. Nothing in it calls a
model: it costs $0.

- **Flag:** `VITE_STUDY_REVIEW` (`flags.review`, in `shared/study/flags.ts`):
  on only with practice (the review session) and `VITE_STUDY_TODAY` (its
  rows). ״הערות מההקלטה״ in ״תצוגה״ needs `VITE_STUDY_RECORDINGS` too. Unset,
  the app is as before: the header keeps ״א-״ and ״א+״, Today has no review
  row, ״שלי״ has no ״אוטומציות״, a link to `?v=autos` lands on Today and one
  to `s=u.<lecture>` on the lecture's practice, with no notice, and section
  D 2 is never called.
- **SQL:** section D at version 2, still alone in part 13
  (`supabase/parts/13.sql`): two columns on `study_member_prefs`, three
  private helpers, two public functions. The flag asks for D 2
  (`requiredSchema`), so `/api/study/health` reports it missing until part
  13 runs again.
- **Package:** RV in `tools/study-bundle.mjs`, slot-only: 656 B of the entry
  (cap 700 B).
- **Owner's steps:** [`RELEASE-D2.md`](RELEASE-D2.md).
- **Built:** on `dev`, 7 and 8 December 2026, in three packages: A (data and
  logic: a21f778 WP1, acf1fdf the SQL, 6017ca6 the flag, e30aa39 the shared
  logic), B (the screens: fda29fc, d817c65, 3c0f6d1) and C (the proof, with
  the two app fixes it found: 46e5bd6, 3550393, a09eb08, and these
  documents); then the fixes after the slice's review (05f9159 the SQL,
  99e1e5d the app, and this document's update), and those after the fixes'
  review (fix round 1: the SQL, the app with its mock and e2e, and this
  document's update) and after fix round 1's review (fix round 2: 524e8ae
  the SQL, then the mock, e2e and tests, and this document's update).

## Review in ״החזרה של היום״ (F5)

### The step rule

A lecture comes back once the member marks it read (״✓ קראתי״), in five
steps. Step 1 is due the study day after the reading; each next step is due
its gap after the day the one before it was done: 3, 7, 14 and 30 days.
Days are study days (04:00 Israel time). A step asks the lecture's key
questions (`study_private.key_questions`, at least 3 or the lecture never
comes back), and:

- **Done:** on the first study day, from its due day on, with an answer to
  a key question, by which, counting each one's latest answer since the due
  day, at least min(4, n) key questions are right and none of those in view
  is wrong (n: the key questions in view on the device, below). Any practice
  counts, not only the review row; an answer on the due day itself counts.
- **Not done today:** a step sat today and still open is due tomorrow, so it
  does not come back on the same day's Today, and it still counts as one of
  that day's review rows (below). Tomorrow it asks only what is left: the
  questions in view answered wrong, then as many more as the step still
  needs, in the order below.
- **Late:** a step's lateness is the days from its due day to the day it was
  done (or today) on which the member answered none of its key questions
  (hidden ones too): days spent fixing it are not late. A step late by more
  than its own gap counts as the next step, again and again; the fifth, late
  by more than 30 days, ends the lecture's review. A backlog never piles up:
  on the day the flag goes on, only the reads of about the last month come
  back, merged into their later steps.
- **Which questions:** at most 8 of those in view, in five groups, each in
  reading order: those whose latest answer since the step was due is wrong
  (what holds the step); those whose latest answer since the last review
  (the reading, for step 1) is wrong and not answered since the step was
  due; those not answered since the last review; those answered right since
  it but not since the step was due; those right since the step was due. So
  a step begun and left asks, the next day, first what holds it and then
  questions that can still count (it asks only as many as are left, never
  one already right in the step), and answering them right finishes it; and
  a 10-minute day's 4 questions move on through the lecture from one step to
  the next.
- **Hidden on the device:** a question the member hid from their own
  practice (״להסתיר ממני״, kept on that device only) is never asked there and
  never waited for: n counts only the others, and its wrong answer never
  holds a step. Hiding works forward for what was right: the answers
  already given to it still count, a right one toward the step's min(4, n),
  any toward the days worked (lateness, sat today), so hiding never takes
  back a right answer, and a step one answer short stays one answer short.
  Its wrong answers stop holding any step, past ones too (the known edges
  below). The app sends the ids with each read (`p_hidden`); with fewer than
  3 others, the lecture has no review row on that device.

Nothing is stored per step: the steps are read from the member's own
answers each time, so a lecture whose key questions change (a question
hidden, a paragraph added) simply asks the new set.

**Known edges** (each rare, none leaves a row stuck):

- A step one answer short, with nothing in it wrong, asks first a question
  the member got wrong before the step was due (the second group): a wrong
  answer to it again holds the step a day, and it then comes first, as what
  holds the step. What holds a step always comes before the older wrong
  answers (D2-12c); until fix round 2 those came first, and a step begun
  and left could wait a day for each of them.
- The steps are read again with each read. Hiding a question whose wrong
  answer once held a step (or that leaves fewer than 4 in view) can move
  that past step's done day earlier, and the later steps' due days with it:
  a row `later` can come due, even overdue. A later step's days then start
  sooner and can take in a wrong answer to a question in view given before
  its old due day (practice outside the review, left wrong): a step done
  can be open again, and a finished lecture due again or, more than 30 days
  late, ended (D2-16f). Showing a hidden question again can do the reverse.
  The database cannot tell when a question was hidden, so it cannot both
  keep a past step's day and let a hidden question's wrong answer stop
  holding the open one (decision 38).
- A lecture that leaves the review because fewer than 3 key questions stay
  in view, because its course's exam date passed (the calendar day, at
  midnight, while the study day runs to 04:00), or because it was deleted,
  leaves at once, sat today or not: it is no longer counted toward that
  day's rows (below).

**One lecture, worked through** (6 key questions, 20 minutes a day; day 0 is
the study day the member marks it read):

| Day | What happens | What the member sees |
|---|---|---|
| 0 | reads, ״✓ קראתי״, answers 10 questions | after reading: ״מחר ההרצאה תופיע שוב ב״החזרה של היום״.״ |
| 1 | step 1 is due; the row asks all 6; 5 right, 1 wrong | the row ״חזרה על ״{lecture}״״ · ״קראת אתמול״; the end: ״השאלות שנשארו יחזרו מחר ב״החזרה של היום״.״ |
| 2 | the row asks only the wrong one; right: 6 right, none wrong, step 1 done | ״קראת לפני יומיים״; the end: ״החזרה הבאה על ההרצאה בעוד 3 ימים.״ |
| 5 | step 2 is due; the member does not open the app | (the row waits) |
| 11 | 6 days late, more than step 2's gap (3) and not more than step 3's (7): the row is step 3; the 5 not answered since day 2 come first; all right, done | ״קראת לפני 11 ימים״; the end: ״החזרה הבאה על ההרצאה בעוד 14 ימים.״ |
| 25 | step 4 is due | the row again |

Had step 4 waited instead: on day 40 it is 15 days late, more than its gap
(14), and the row is step 5; from day 56, more than 30 days late, the
review ends and the lecture has no row.

After the fifth step is done the row is `done`, and the end says ״סיימת את כל
החזרות על ההרצאה.״, with no stop link.

### Today's rows and their limits

- **The row:** ״חזרה על ״{lecture}״״ (״חזרה על הרצאה״ while the title loads),
  a line of its own with the chip of the reading day: ״קראת אתמול״, ״קראת
  לפני יומיים״, ״קראת לפני {d} ימים״, tone `busy`; its link ״לתרגל״ opens
  `?v=practice&s=u.<lecture>`.
- **Its place:** the last kind in `today.ts`'s ROWS, after the plan's lane
  rows (a commitment to the group comes first).
- **How many:** at most 1 a day at 10 minutes, 2 at 20 or 45, oldest due
  first; the rest roll over, and SQL merges what waits too long. A lecture
  whose review was sat today (`sat_today`: a step done today, or begun today
  and due tomorrow) counts toward the day's 1 or 2 and does not show again,
  so finishing or leaving a row never lets another lecture in that day; nor
  does stopping it that day, or the plan taking it: its row still comes,
  marked `gone`, only to be counted, and nothing else in the app shows it.
- **How long:** 4 key questions at 10 minutes, 8 at 20 or 45, or only those
  left of a step begun (never more than the minutes ask, and none hidden on
  the device); 75 s a question, 120 s a case. The row's seconds count in the
  day's minutes like any other row's.
- **Never shown:** with the member's switch off; a lecture the member stopped; a
  lecture in the group's active plan (the plan's rounds bring it back,
  `study_my_relearning`; these two still count on a day they were sat,
  above); a lecture of a course whose exam date is before today's Israel
  calendar day (the exam day itself still reviews); a lecture deleted or not
  `ready`; one with fewer than 3 key questions; one whose review ended.

### The session and its end

The scope `u.<lecture>` asks the row's questions in the row's order, under
the title ״חזרה על ״{lecture}״״ (the lecture chip on each question is left
out, as in a lecture's practice). A review session saved on an earlier study
day is dropped, and today's row asks afresh. A `u.` link with nothing due
opens the lecture's practice.

The end has one of three lines, read from the lecture's row after the
session:

- ״החזרה הבאה על ההרצאה בעוד {gap} ימים.״: the step is done (3, 7, 14 or 30);
- ״השאלות שנשארו יחזרו מחר ב״החזרה של היום״.״: a wrong answer, or not enough
  right ones;
- ״סיימת את כל החזרות על ההרצאה.״: the fifth step is done.

No line when every question was passed over (the step was not sat), and
none when the lecture has no row any more. Under the line, ״לא לחזור על
ההרצאה הזו״ stops it (`study_review_pref`) with the toast ״ההרצאה לא תחזור
ב״החזרה של היום״. אפשר להחזיר אותה ב״שלי״ ← ״אוטומציות״.״ and its ״ביטול״. The
same words then stay on the end in place of the line about coming back (the
link is gone) and take the focus, so the stop is still said once the toast
has gone; ״ביטול״ brings the line and the link back, with the focus on the
link. After the fifth step there is no link. The sticky button is ״להמשיך״,
back to Today, where the next row waits; there is no second round (it would
finish the step on the day its answers were wrong).

### After reading

When the card ״אחרי הקריאה״ shows its done line (the day's answers on the
lecture), it gains when the lecture comes back: ״מחר ההרצאה תופיע שוב
ב״החזרה של היום״.״, ״בעוד יומיים…״ or ״בעוד {d} ימים…״; nothing when the row is
due already, or done. The line shows at once and gains the sentence when the
row answers.

## ״תצוגה״ (F6)

The lecture's header reads ״תוכן״ ״תצוגה״ ״שיתוף״; ״תצוגה״ replaces ״א-״ and
״א+״. The button renders through RV's slot (lazily, so on a lecture's first
open it can appear a moment after the header) and opens a sheet (a dialog;
focus inside, Escape gives it back to the button):

- **״גודל הטקסט״:** ״א-״ ״א+״ (״טקסט קטן יותר״, ״טקסט גדול יותר״ for screen
  readers), the same size as ״שלי״ ← ״גודל הטקסט״.
- **״קריאה״:** ״קריאה רגילה״, ״רק כותרות וטבלאות״, ״חזרה מהזיכרון״. Choosing
  keeps the sheet open, so the text changes behind it.
- **״להציג״ ← ״הערות מההקלטה״:** only with recordings
  (`VITE_STUDY_RECORDINGS`), the same setting as ״שלי״'s. Slices 3 to 5 add
  their rows here (״אסוציאציות״, ״הרצאות קשורות״, ״חומר שנוסף״), each under
  its own flag; this slice has none of them, so without recordings the sheet
  has no ״להציג״.

**״רק כותרות וטבלאות״** (skim): headings, tables and boxes in full; each
paragraph and each list one line tall; a press opens a paragraph, or all of
a list's items. A one-line block's chips and what follows it show once it is
open.

**״חזרה מהזיכרון״** (recall): headings stay; each paragraph, list item and
box shows its first 3 words and ״…״ (a block of 3 words or fewer shows
whole); a table keeps its header row and first column. A press opens a
block, a second press opens its actions, as a press does today; ״לפתוח
הכול״ ends each part. No chips or notes under the paragraphs. Turning it on
says ״הפסקאות מוסתרות. מנסים להיזכר, ולוחצים כדי לפתוח.״ A block that a link
points at (`#a=`), or that is selected, stays open.

By keyboard and for screen readers, each hidden block is a button that is
not open (`aria-expanded="false"`): a paragraph or a box itself, a list item
through a button inside it (the item stays a list item), a table named
״טבלה מוסתרת: {its first header}״. Enter or Space opens it, and the focus
stays on the opened block; ״לפתוח הכול״ goes with the veil, so after it the
focus moves to the part's first block, where reading starts.

״רק כותרות וטבלאות״ is kept per device; ״חזרה מהזיכרון״ is kept with its
lecture on the device (`recall:<lecture>`, in the same localStorage key):
turning it on in one lecture hides no other, so a lecture not read yet
always opens readable. Every access is behind try/catch, falling back to
״קריאה רגילה״ (as does a plain `recall`, the first build's value), and a
reload paints the veil from the first frame.

**The nudge (N2):** ״לחזור על ההרצאה מהזיכרון ‹״ under the title of a lecture
read before today, in ״קריאה רגילה״, when no higher line claims the spot
(rule 4): not on a day another tip showed, not after ״הבנתי״, not under the
writing note. A press turns recall on, with its toast.

**The guide:** with the flag, the lecture's mini-guide says ״ב״תוכן״ עוברים
לחלק אחר, וב״תצוגה״ משנים את גודל הטקסט ואת אופן הקריאה, רק אצלך.״, the how-to
״להגדיל את הטקסט״ says ״בהרצאה ״תצוגה״ ← ״א+״, או ״שלי״ ← ״גודל הטקסט״. רק
במכשיר הזה.״, and a new how-to, ״לנסות להיזכר בלי לקרוא״, says ״בהרצאה ״תצוגה״
← ״חזרה מהזיכרון״. הפסקאות מוסתרות, ולוחצים כדי לפתוח.״

## ״אוטומציות״ (F7, the personal part)

A row of ״שלי״, right after the notifications row: ״אוטומציות״ · ״מה קורה
בלי לחיצה, ומה כבוי״. It opens `?v=autos` (lazy), with ״→ שלי״ back and the
tab ״שלי״ marked. The intro: ״כאן כל מה שקורה בלי לחיצה: מה זה עושה, כמה זה
עולה ומתי זה נעצר.״ Slice 2 has one section, ״אישי״, with three rows (name,
what it does, its cost · its limit, a note):

| Row | What it does | Cost · limit | Switch |
|---|---|---|---|
| ״חזרה על הרצאות״ | ״הרצאות שקראת חוזרות ב״החזרה של היום״ אחרי יום, 3, 7, 14 ו-30 ימים.״ | ״בחינם״ · ״עד 2 ביום, 4 או 8 שאלות בכל פעם.״ | the member's, in the database (`study_review_pref`), on by default (decision 2) |
| ״טיפים לתרגול״ | ״טיפ או תזכורת קצרה, כשזה מתאים.״ | ״בחינם״ · ״אחד ביום לכל היותר.״ | this device's (slice 1's tips memory); ״נשמר במכשיר הזה.״ |
| ״עובדות מרכזיות מכל סיכום״ | ״מסמנים את העובדות המרכזיות בכל סיכום חדש, פעם אחת לכל הקבוצה.״ | ״בערך רבע דולר להרצאה״ · ״ממשיכים עד התקרה החודשית, יחד עם הסיכום.״ | none: ״פועל״ or ״כבוי״ from health's `points_ahead`, the owner's switch in SQL; ״את זה מפעילים ומכבים רק מי שפתחו את הקבוצה.״ |

- The review switch shows on and disabled until its read answers, so it
  never flips on arrival. A save shows at once; when it fails, the switch
  goes back to the server's last answer, with failText's line.
- Under it, ״הרצאות שלא חוזרים עליהן״: the lectures the member stopped, newest
  first, each with ״להחזיר״ (named ״להחזיר את ״{lecture}״״ for screen
  readers; focus moves to the next ״להחזיר״, else the one before it, else
  the switch). A title's Latin words are isolated left to right
  (`isolateLatin`, as in Today's rows), so a title that wraps inside
  ״(Beta-lactam antibiotics)״ keeps its brackets and hyphen in place.
- **Where the tips' switch is kept, and why:** on this device, in slice 1's
  tips memory (localStorage `study-tips:<member>`, its `off`, every access
  behind try/catch), not in the database. Everything slice 1 knows about
  tips (which one showed on which day, ״הבנתי״) already lives there, and a
  database switch would need a column of its own and a sync for a one-line
  hint. The row says so (״נשמר במכשיר הזה.״); while it is off, neither the
  tips nor the recall nudge show on that device, and what each showed is
  kept for when it is on again.
- The facts row shows no chip when health did not answer.

**What slice 2b adds here** (section D 3, the header of `spec-d.md`): the
section ״לכל הקבוצה״ (group rows that any member switches, logged; among them
decision 1(b)'s ״סט ראשון לכל הרצאה חדשה״), the section ״מה קרה לאחרונה״
(the log's last 20 rows, with ״לבטל״ or ״להחזיר״), `study_group_autos`,
`study_auto_log`, `study_auto_set`, `study_auto_undo`, the daily inbox row
״שינויים בהגדרות של הקבוצה״ and the notify kind `auto_changed`.
`shared/study/autos.ts` already names the three sections, so 2b adds rows,
not a screen.

## Help

A row under the flag, ״חזרה על הרצאות״: ״אחרי ״קראתי״, ההרצאה חוזרת ב״החזרה של
היום״ אחרי יום, 3, 7, 14 ו-30 ימים, עם השאלות המרכזיות שלה: 4 ב-10 דקות, 8
ב-20 או ב-45. מה שטעית בו חוזר למחרת. לא חוזרות הרצאות מהתוכנית של הקבוצה,
מקורס שהמבחן שלו עבר, ולא הרצאות עם פחות מ-3 שאלות מרכזיות. מכבים ב״שלי״ ←
״אוטומציות״.״

## Section D 2 (SQL)

Added at the end of section D, part 13. Section D reads sections F, Q, M,
G, S, L, O and T; D 2 adds T 2 (its `study_member_prefs`) to the guard at
part 13's top, which names any section that is missing. Every statement can
run again, also with data: `add column if not exists`, `create or replace
function`, the grants, and the version row (`on conflict … do update`).
`review_steps` and `study_my_review` gained an argument and a column after
the slice's review (`p_hidden`, `sat_today`), and `study_my_review` the
column `gone` after the fixes' review. A function's result cannot change in
place, so the earlier forms are dropped first (`drop function if exists`, by
their arguments; on a rerun the current `study_my_review` too, and the
grants at the end of section D come back each time). Part 13 so runs on a
database with an earlier D 2 as well.

**Two columns on `public.study_member_prefs`** (own row only; T 2's policy
and grants are unchanged; written only through `study_review_pref`):

- `review boolean not null default true`: the member's switch (decision 2);
- `review_skip uuid[] not null default '{}'`, with the check
  `study_member_prefs_review_skip_x` (`cardinality(review_skip) <= 200`): the
  lectures the member stopped, newest last.

**Three private helpers** in `study_private`, plain (not security definer),
revoked from `public` and granted to no one (D2-24): only
`study_my_review` and the owner's measures call them.

- `review_gap(p_step int) returns int`: 1, 3, 7, 14, 30.
- `review_window(p_user, p_keys uuid[], p_from int, p_to int, p_now)`: a
  member's latest answer to each key question on study days p_from to p_to
  (through section Q's index `study_answers_mine`).
- `review_steps(p_user, p_lecture, p_now, p_hidden uuid[] default '{}')
  returns table (step, due_day, done_day, state, key_total, key_left, asked,
  question_ids, cases, read_day, sat_today)`: the steps as of p_now, oldest
  first, each done one with its day, then the open one (`due`, or `later`
  before its due day or when sat today); days as study-day numbers.
  `key_left` = the wrong ones + max(0, min(4, n) − right − wrong).
  `p_hidden` (the asking device's hidden questions) is never asked or waited
  for: n, the wrong answers that hold a step, `asked` and `question_ids`
  leave it out, while the right answers, the days with an answer (lateness)
  and `sat_today` count every key question. `question_ids` in the five
  groups above. `sat_today`: a step done today, or the open one, due by
  today, answered today.

**`study_my_review(p_group uuid, p_now timestamptz default now(), p_hidden
uuid[] default null)`**

```
returns table (
  lecture_id uuid, title text,
  step int,                  -- the open step, 1 to 5 (5 with state 'done': every review done)
  due_day date,              -- a study day
  state text,                -- 'due', 'later' or 'done'
  key_total int,             -- the lecture's key questions
  key_left int,              -- answers still needed for the step
  asked int,                 -- key questions answered since the step was due
  question_ids uuid[],       -- at most 8, in the order to ask them
  cases boolean[],           -- which of them are cases (120 s)
  read_day date,             -- the study day it was read
  sat_today boolean,         -- its review was sat today: one of the day's 1 or 2 rows
  gone boolean               -- stopped or in the active plan, and sat today: only counted
)
```

One row per lecture the member read, oldest due first. Stable, security definer,
membership check; none while the member's switch is off; skips what Today never
shows (above), except that a lecture left out only because it is stopped or
in the active plan still comes while sat today, with `gone` true (false on
every other row). The app counts such a row toward the day's rows and
shows it nowhere else (`myReview` leaves it out; only Today's loader keeps
it). `p_now` moves only the caller's own clock, as
`study_my_relearning`'s does. `p_hidden`: the questions hidden on the
asking device (the app sends their ids, and only when there are some).
Errors: `not signed in`, `group not found`.

**`study_review_pref(p_group uuid, p_on boolean default null, p_lecture uuid
default null, p_skip boolean default null) returns jsonb`**

With nothing to change (all null) it only reads. `p_on` sets the switch;
`p_skip` true stops `p_lecture` (added last; past 200 the oldest drops),
false lets it come back (a lecture deleted since can leave the list too).
Returns `{"review": true, "skip": [{"id", "title"}]}`, newest first, without
lectures deleted since. Volatile, security definer, membership check.
Errors: `not signed in`, `group not found`, `lecture not found` (stopping a
lecture that is not the group's, or deleted).

Both are revoked from `public` and `anon` and granted to `authenticated`
only. The schema registry says `D 2`. The checks are D2-1 to D2-27 in
`supabase/tests/study.sql` (fresh database, every upgrade path, twice),
with the fix stage's D2-9b (`sat_today`), D2-13b and D2-13c (lateness
counts only the days without an answer) and D2-16b (hidden questions), and
fix round 1's D2-9c and D2-16c to D2-16e (hiding works forward), D2-13d and
D2-13e (the due day itself, and only key questions, make a day worked),
D2-12b (the groups) and D2-15b and D2-19b (`gone`), and fix round 2's D2-12c
(what holds a step first), D2-13f and D2-13g (late days count from the due
day: not the reading day, nor practice between two reviews) and D2-16f
(hiding a question whose wrong answer held a step, the second known edge).

## The bundle

**WP1, done first (A0).** Rollup keeps a module whole in the chunk of its
first static importer, so code only lazy screens use still sat in the entry
when the entry imported anything else from its module.
`src/study/lib/cards.ts` was split (the decks, pages, states and writes went
to `lib/cardsData.ts`), and `features/cards.tsx`'s two rows
(`CardsHubCard`, `ReviewHomeSetting`) moved to `components/CardsHome.tsx`;
`shared/study/day.ts` left the entry with them. The entry chunk:

| Build | Every flag on | Every flag off |
|---|---|---|
| slice 1's dev (1d14d4a) | 407,126 B | 406,216 B |
| after WP1 (a21f778) | 399,472 B (−7,654) | 398,562 B (−7,654) |
| the slice (3c0f6d1, and the same at a09eb08) | 404,631 B | 403,699 B |
| after the review's fixes (99e1e5d) | 405,708 B (+1,077) | 404,776 B (+1,077) |

The plan cards (WP1's optional third step) did not need to move. Nothing on
the first screen loads later: every importer of the moved code was already
a lazy screen, or a module only lazy screens import.

**The slice's own growth**, against WP1's numbers: +5,159 B with every flag
on and +5,137 B with every flag off (A1 to A3's flag and logic: 73 B and
51 B of them).
In each package's share (rendered bytes, before minification's last pass):
F +7,154 B with every flag on, +7,128 B off (the generic veil in
SummaryView and LectureView, the header's tool slot and the slot mounts,
the routes `autos` and `u.`), W +824 B (`showRecNotes`, the setting that
״שלי״, the reader and writing share), T +323 B (Today's review slot), RV
656 B of its 700 B cap, L +6 B, R +10 B. 5,369 B of the 410,000 B limit are
left with every flag on. Package C added nothing to the entry.

**The review's fixes** added 1,077 B both ways: F +2,002 B rendered (recall's
buttons, names and focus in SummaryView and LectureView, recall kept per
lecture), T +12 B (the rows sat today); RV stays at 656 B. 4,292 B of the
limit are left with every flag on.

## The code

- **Package RV** (`tools/study-bundle.mjs`): the slot
  `src/study/features/review.tsx` (the stored mode, `part()` stubs);
  `components/ReaderParts.tsx` (the ״תצוגה״ button and sheet, the nudge,
  ״אוטומציות״'s route), `AutosScreen.tsx`, `AutosMeRow.tsx`,
  `ReviewEnd.tsx`; `lib/reviewRows.ts` (Today's loader, the minutes,
  `reviewSoon`); `shared/study/review.ts` and `autos.ts`;
  `styles/review.css`.
- **In F and the others:** `shared/study/flags.ts` (the flag),
  `shared/study/today.ts` (the kind, the ROWS row, the limits and seconds),
  `features/today.tsx` (TODAY_SLOTS's loader) and `lib/useToday.ts`,
  `TodaySession.tsx` and `PracticeSession.tsx` (scope `u.`, the end),
  `lib/practiceSession.ts`, `lib/route.ts` (`autos`, `u.<id>`, the back label
  ״→ לאוטומציות״), `features/types.ts` (the reader's `tool`, `titleLine` and
  `veil`), `LectureView.tsx` and `SummaryView.tsx` (the veil, the slot
  mounts), `Shell.tsx` (`stored()`), `lib/veil.ts`, `lib/showRecNotes.ts`
  (with `features/writing.tsx`), `lib/tipsStore.ts`, `shared/study/tips.ts`
  and `TipLine.tsx` (N2), `lib/guide.ts`, `lib/helpCopy.ts`,
  `AfterReading.tsx`, `Me.tsx`, `StudyApp.tsx`, `study.css` and
  `styles/tokens.css` (`--veil`).
- **Tests:** `review.test.ts`, `autos.test.ts`, `veil.test.ts`,
  `showRecNotes.test.ts`, `tipsStore.test.ts`, `reviewRows.test.ts` (the
  reads against a local PostgREST: a gone row only counts on Today, the
  end and the after-reading line leave it out), and additions to
  `today.test.ts`, `tips.test.ts`, `practiceSession.test.ts`,
  `route.test.ts`, `guide.test.ts`, `helpCopy.test.ts`, `sqlParts.test.ts`
  and `ai.test.ts`.

## End to end

`e2e/study/review.cjs`, on the shared mock with synthetic lectures and
questions only. `e2e/study/mocks/review.cjs` plays section D 2: a member has
rows only where a scenario seeds them, so every other script sees none; the
next read moves a due row by the answers the practice mock recorded (all
right: the next step; a wrong one: due tomorrow with what is left; the
questions in the SQL's five groups; a hidden question's right answer still
counting; a stopped or planned lecture sat today sent with `gone`), and
`nextDay()` moves a day on: every open row's dates a day back, so a row due
tomorrow is due today and a step begun keeps its own due day, as in the SQL.
It plays the rules as answers come (each read takes the answers since the
last one, with that read's hidden questions), where the SQL reads every
answer again each time: enough for the scenarios, not for re-reading the
past; and it counts no late days (a seeded step stays that step however
overdue). The flag sets: `rv` (`pf` with `VITE_STUDY_REVIEW`) and `rvr`
(`rv` with `VITE_STUDY_RECORDINGS`).

```
NODE_PATH=$(npm root -g) E2E_FLAGS=rv node e2e/study/review.cjs <dist> <out dir>
NODE_PATH=$(npm root -g) E2E_FLAGS=rvr node e2e/study/review.cjs <dist of rvr> <out dir>
NODE_PATH=$(npm root -g) E2E_FLAGS=pf node e2e/study/review.cjs <dist of pf> <out dir>
```

Scenarios 1 to 24 and 26 to 32 run with the flag: Today's review lines and
their limits at 20 and 10 minutes (with the rows sat today), the run and
its questions, the three end lines (with the next day asking exactly the
two wrong ones), the stop, its lasting line and its ״ביטול״, ״אוטומציות״
(its place in ״שלי״, the intro word for word, the three rows, ״להחזיר״ and
its name, the switches and what they change on Today and after reading),
the header and the sheet, recall and skim (by keyboard and for screen
readers too; recall in its own lecture only), a reload and a storage that
throws, the nudge and when it stays away, the after-reading line, the
recording notes (rvr), 320 px, failed saves, a question hidden on the
device (26: its id sent, never asked), a step begun (27: the next day one
question not right yet, and one right answer ends the step, a right answer
to a question hidden since counting), a lecture stopped after it was sat
(28: at 10 minutes the other due lecture does not take its place; ״ביטול״
brings its row back, and the next day it comes first, due since its own due
day), a gone row outside Today (29 and 31: the after-reading line says
nothing about coming back for a lecture stopped on the session's end, or in
the group's active plan; 30: the end of a session stopped on another device
meanwhile has no line and no stop link), and what holds a step first (32:
the next day asks the step's wrong one before the reading day's, and one
right answer ends the step). Scenario 25, on `pf`, checks that nothing of
it shows and section D 2 is never called. `RV_ONLY=1,3,15` runs only those.
The screenshots (390 px, light and dark; the header and ״אוטומציות״ at
320 px too) and `index.txt` go to the out dir; the slice's set was kept
outside the repository. The other screens' scripts (today, shell, wide, devices,
small-phones, guide, summary, plan, practice-first) also run on `rv`.

## The measures

Spec §12 item 3 and §8 row 2's gate, read from the database in Supabase's
SQL Editor as the owner. They read the members' answers through the private
helpers but return group totals only, never a member, and nothing for a
group under the pulse's floor of 3 members.

```sql
-- §12 item 3 and the §8 row 2 gate (c): review steps due 2 to 28 days ago, done within 2 days of their due day.
-- The lectures the review shows (review on, not stopped, not in an active plan); a step that came due after its
-- course's exam is left out: from the day after the exam the review no longer shows the lecture.
with s as (
  select m.group_id, m.user_id, st.step, st.due_day, st.done_day
    from public.study_members m
    left join public.study_member_prefs pr on pr.user_id = m.user_id and pr.group_id = m.group_id
    join public.study_reads r on r.user_id = m.user_id
    join public.study_lectures lx on lx.id = r.lecture_id and lx.group_id = m.group_id
                                  and lx.deleted_at is null and lx.status = 'ready'
    cross join lateral study_private.review_steps(m.user_id, lx.id, now()) st
   where coalesce(pr.review, true) and not (lx.id = any(coalesce(pr.review_skip, '{}')))
     and not exists (select 1 from public.study_group_plans gp
                      where gp.group_id = m.group_id and gp.state = 'active' and lx.id = any(gp.lecture_ids))
     and not exists (select 1 from public.study_courses co
                      where co.group_id = m.group_id and co.deleted_at is null
                        and co.name_key = study_private.course_key(lx.course) and co.exam_date < date '1970-01-01' + st.due_day)
)
select group_id, count(*) as due, count(*) filter (where done_day - due_day <= 2) as done_within_2,
       round(100.0 * count(*) filter (where done_day - due_day <= 2) / count(*)) as percent   -- target 60
  from s where due_day between public.study_day(now()) - 28 and public.study_day(now()) - 2
 group by group_id having count(distinct user_id) >= 3;

-- §12 item 6 (calm): review steps a member finished in one study day (at most 2 expected; 2 rows a day at most).
-- Tips and nudges are kept on each device (tipsStore), and new cards on ״היום״ are not stored: neither is in the
-- database, so this half of item 6 is checked by tips.test.ts and the e2e, not here.
select group_id, max(n) as most_in_a_day, count(*) filter (where n > 2) as days_over_2
  from (select m.group_id, m.user_id, st.done_day, count(*) as n
          from public.study_members m join public.study_reads r on r.user_id = m.user_id
          join public.study_lectures lx on lx.id = r.lecture_id and lx.group_id = m.group_id
          cross join lateral study_private.review_steps(m.user_id, lx.id, now()) st
         where st.done_day >= public.study_day(now()) - 28 group by 1, 2, 3) x
 group by group_id having count(distinct user_id) >= 3;

-- §8 row 2 gate (a) and (b): time on review a member-day within the largest choice (45 minutes; the chosen
-- minutes live on the device), and no lecture of an active plan in anyone's review.
select m.group_id,
       count(*) filter (where x.ms > 45 * 60000) as member_days_over_45,
       (select count(*) from public.study_group_plans gp join public.study_reads r2 on r2.lecture_id = any(gp.lecture_ids)
         cross join lateral study_private.review_steps(r2.user_id, r2.lecture_id, now()) st
         where gp.group_id = m.group_id and gp.state = 'active' and st.state in ('due', 'later')) as plan_lectures_in_review
  from public.study_members m
  left join lateral (select public.study_day(a.answered_at) as d, sum(a.ms) as ms
                       from public.study_answers a join public.study_questions q on q.id = a.question_id
                      where a.user_id = m.user_id and a.answered_at > now() - interval '28 days'
                        and a.question_id in (select study_private.key_questions(q.lecture_id))
                      group by 1) x on true
 group by m.group_id having count(distinct m.user_id) >= 3;
```

How to read them:

- Query 1 leaves out a step that came due after its course's exam: from the
  day after the exam the review no longer shows the lecture, so such a step
  was never offered, and counting it as missed would pull the share down
  after every exam. A step due before the exam still counts.
- Query 2 counts steps done by any answers, so a member who practises three
  read lectures on their own in one day shows as a day over 2; Today
  itself never offers more than 2 review rows a day, counting those already
  sat that day (`sat_today`; `today.test.ts`, `review.cjs` 1). A day over 2
  is read with that in mind.
- Query 3's minutes count every member's answers to key questions, review
  off included, and the time of any practice of them: an upper bound on
  time spent on review. Its `plan_lectures_in_review` counts the steps of a
  plan's lectures as `review_steps` sees them, which is what
  `study_my_review` hides (D2-15), not what members see; the plan's rows
  stay with `study_my_relearning`.
- The queries call `review_steps` without `p_hidden`: the questions a
  member hid live on their device, so the measures wait for every key
  question. Answers count the same in both (a hidden question's right
  answer counts in the app too), so the difference is mostly one way: a
  member who hid a question they had answered wrong, or who has fewer than
  4 key questions left in view, can finish a step in the app that the
  measures still see open (or done later). Through the second known edge it
  can also go the other way: a later step the measures see done can be open
  in the app, or the lecture's review ended there. With six members, a low
  query 1 is read with that in mind.

**Tested on invented data** (a throwaway database with parts 1 to 13, made-up
names and titles, every lecture with 6 key questions; the script and its
data stayed outside the repository). Group G1 has 4 members: one with
three lectures the review never shows (one stopped, one in the group's
active plan, one of a course whose exam passed) beside steps done on time
and late; one who never answered; one who finished three steps in one day;
one with review off and 60 minutes on one day. G2 has exactly 3 members,
G3 two.

| Query | G1 | G2 | G3 |
|---|---|---|---|
| 1: due, done within 2 days, % | 10, 7, 70% | 6, 3, 50% | not shown |
| 2: most in a day, days over 2 | 3, 1 | 1, 0 | not shown |
| 3: member-days over 45 min, plan lectures in review | 1, 2 | 0, 0 | not shown |

The query without the exam filter gives G1 11, 7, 64%: it counts a step that
came due the day after the exam. `study_my_review` for each G1 member shows
none of the stopped lecture, the plan's lecture or the lecture whose exam
passed, and nothing to the member with review off.

## Where the build differs from the spec, and why

1. `study_my_review` returns more columns than the spec's (`state`,
   `asked`, `cases`, `read_day`) and a `done` row: the chip needs the
   reading day, the seconds need which questions are cases, a resumed step
   asks only what is left, and the end line needs to know the fifth is done.
2. ״קראת לפני יומיים״ for 2 days, not ״קראת לפני 2 ימים״: COPY.md's rule
   (״מאתמול / מלפני יומיים״).
3. When a step is done: the spec does not say. Answers from the due day on;
   done when at least min(4, n) key questions have a right latest answer and
   none in view a wrong one (35). `study_my_relearning`'s rule (every key
   question right) is not used: a 10-minute day asks 4 of up to 12.
4. Merging, made exact as the spec words it: a step overdue by more than its
   own gap counts as the next, again and again (counted from its own due
   day: 2 days late is step 2, 4 days step 3, 8 days step 4); the fifth ends
   when more than 30 days late. The plan's version ("lateness reaches the
   next gap") moved on later (8 days late was still step 3) and was not
   built. A late day is one with no answer to a key question: the slice's
   review found that a member who fixed a step over a few days (a wrong
   answer today, right tomorrow) had those days counted late, and the step
   skipped on past its gap (logic-2).
5. What "left" means: a step sat today and not done is due tomorrow (not
   again today), asking the wrong ones plus what the step still needs
   (`key_left` = wrong + max(0, need − right − wrong): a wrong one redone
   right counts toward the need). It is still one of the day's 1 or 2 rows
   (`sat_today`): the review found that once a sat step moved to tomorrow,
   the next lecture's row took its place the same day, so a day could bring
   a third and a fourth (logic-1).
6. The questions' order counts from the last review (the reading for step
   1), not from the due day: from the due day every new step would start
   with nothing answered and ask the same first 4 questions each time.
7. A third end line, ״השאלות שנשארו יחזרו מחר ב״החזרה של היום״.״: the spec gives
   lines for the next step and the end only.
8. The end has ״להמשיך״ (back to Today) and no second round: a round right
   away would finish the step on the day its answers were wrong. No line
   when the step was not sat; nothing when the lecture has no row.
9. The stop toast has ״ביטול״, the app's one-tap undo; ״אוטומציות״ stays the
   lasting way back, as the spec says.
10. A stale `u.` link (nothing due) opens the lecture's practice; without
    the flag, `u.` and `?v=autos` go to the lecture's practice and Today
    with no notice (the member never saw the feature).
11. A review session saved on an earlier study day is dropped: resuming it
    would count yesterday's questions as today's step.
12. "Exam passed" is an exam date before today's Israel calendar day, as the
    course page counts: the exam day itself still reviews.
13. Only lectures that are `ready` (one still being written has no settled
    key questions) and not deleted; and a review that ended shows no row.
14. The private helpers are not security definer and are granted to no one:
    a definer helper that takes any user would hand out every member's
    answers if it were ever granted.
15. Letting a lecture back needs no lecture: one deleted after it was
    stopped can still leave the list (the plan refused it, which would have
    kept it in one of the 200 places for good).
16. `reviewAsk` never asks more than the minutes allow, even when more are
    left.
17. ״טיפים לתרגול״ is kept per device, as slice 1 keeps the tips' memory
    (a database switch would need its own column and a sync for a one-line
    hint); the row says ״נשמר במכשיר הזה.״
18. ״עובדות מרכזיות מכל סיכום״ sits under ״אישי״ for now, though §6 makes it
    the group's, with no switch (its switch is the owner's `points_ahead`,
    flipped in SQL); its lines are impersonal (״מסמנים…״, ״ממשיכים…״): a
    singular verb with no subject made the app a masculine subject. Its note
    is ״את זה מפעילים ומכבים רק מי שפתחו את הקבוצה.״: the first one sent
    members to app settings that do not exist (ux-4). The review also asked
    to move the row to a group section; that section is slice 2b's (its
    rows switched by any member and logged), so the row stays here until
    then.
19. The veil is F's: hiding blocks has to render inside SummaryView, so F
    has a generic veil and RV keeps the mode, the button, the sheet and the
    nudge (RV's entry share stays under 700 B).
20. Recall hides every box, not only ״שימו לב״; skim leaves boxes open.
    Headings stay. A link's target and a selected block stay open.
21. In skim a one-line block's chips and what follows it show once it is
    open: a chip on a clipped block points at text the member cannot see.
22. Choosing a mode keeps the sheet open; the sheet is a portal to the page
    (the header's `backdrop-filter` clipped it); its button is lazy, a ghost
    button 44 px tall.
23. The after-reading sentence says ״בעוד יומיים״ for 2 days and is left out
    when the row is due or done; it loads only when the done line shows.
24. Today's loader is in T's TODAY_SLOTS (one line), not in RV's module, so
    RV's entry share stays small.
25. ״אוטומציות״'s screen loads through RV's parts module, not a lazy of its
    own in the slot: that measured 767 B, over RV's cap; the part, 656 B.
26. Each row's name is a `<b>` in its switch's label (a heading cannot sit in
    a label; the whole row is the 44 px target); the review switch is
    disabled until its read answers; a failed save goes back to the
    server's last answer.
27. New strings in the voice, beyond the spec's: the fallback label, the
    third end line, the toast, ״אוטומציות״'s sub-line, back label and row
    lines, the help row, the how-to, and the guide's two lines that named
    ״א-״/״א+״ (they change with the flag).
28. WP1 was done in this slice, before slice 3 as §7.4 asks: the task asked
    for it now.
29. The measures read what SQL can see: tips and new cards live on the
    device, so that half of item 6 is checked by tests, not measured.
    Query 1 leaves out steps due after the course's exam (above).

After the slice's review (12 findings; the fix stage, on `dev`):

30. Questions hidden on the device (״להסתיר ממני״) are never asked or waited
    for there (`p_hidden`; their answers still count, 35): the spec does
    not say, and the review found such a question still asked in review,
    with a step that could wait for it for good (logic-3). The list lives on
    the device, so the app sends it; the measures cannot see it (above).
31. ״חזרה מהזיכרון״ is kept per lecture (`recall:<lecture>`), not per device
    as F6's Storage says: kept per device, it hid every lecture opened
    after it, ones not read yet too (ux-1). ״רק כותרות וטבלאות״ stays per
    device.
32. The stop leaves a lasting line on the end, the toast's words, with the
    focus, and the toast names the path, ״שלי״ ← ״אוטומציות״: the toast
    alone could go by unread, and ״אוטומציות״ is a row in ״שלי״, not a tab
    (ux-2, ux-7).
33. F7's intro is ״כאן כל מה שקורה בלי לחיצה: מה זה עושה, כמה זה עולה ומתי
    זה נעצר.״: the spec's said that what costs money is off until switched
    on, with a cap of its own, while the one paid row on the screen, the key
    facts, is on and shares the summaries' cap (ux-3).
34. Recall's hidden blocks are buttons for the keyboard and screen readers
    (a list item through a button inside it, a table named by its first
    header); the focus stays on a block opened by keyboard and moves to the
    part's first block after ״לפתוח הכול״; ״להחזיר״ is named with its
    lecture, and a stopped title's Latin words are isolated (ux-5, ux-6,
    ux-8, ux-9).

After the fixes' review (fix round 1, on `dev`):

35. Hiding works forward (F1): a hidden question is never asked and never
    waited for, but its answers still count (a right one toward the step,
    any toward the days worked). The fix stage had left it out altogether,
    so hiding a question already answered right took that answer away: a
    step one answer short could need two, and a step done could come back
    open.
36. The questions come in four groups (F1; five since decision 39): wrong
    since the last review, not answered since it, right since it but not
    since the step was due, right since then. With three groups, every
    question right since the last review sat in the last one in reading
    order, so a step begun and left could ask first a question already right
    in the step, which cannot finish it, ahead of one answered right only
    before the due day: with one left, the row asked that same question day
    after day.
37. A lecture stopped, or taken by the active plan, on a day its review was
    sat still comes that day as `gone` (F2): Today counts it and nothing
    shows it. It used to leave at once, and the next due lecture took its
    place: at 10 minutes, a second review the same day. A lecture that
    leaves for another reason (fewer than 3 key questions in view, its
    exam passed, deleted) still leaves at once (the known edges above).

After fix round 1's review (fix round 2, on `dev`):

38. Hiding stays as fix round 1 decided (brk-sql-2): a hidden question's
    wrong answer never holds a step, past ones included, so hiding one whose
    wrong answer once held a step can move that step's day and, through it,
    open or end a later one (the second known edge, D2-16f). The other way
    to keep past steps, a hidden wrong answer holding a day only when the
    question was answered again after it, rests on answers this device's
    list never filtered: the live quiz, a mock exam and another device all
    answer a question hidden here, and one such answer would make a past
    wrong answer hold again, so steps done on this device could vanish on
    the next read (the round's probe: one right answer on a second device,
    nearly a month after the hide, took away the three steps done on this
    device since: the old wrong answer held the step again until that
    answer, and the days between made it late). The edge needs practice
    outside the review, left wrong, just before a step's old due day, then a
    hide; in the round's natural flows hiding moved a done day by a day and
    opened nothing.
39. What holds a step comes first (brk-sql-1): its wrong answers since the
    due day, then those wrong only since the last review. A step begun and
    left asks, the next day, only as many questions as are left; with the
    older wrong answers (the reading day's, for step 1) first, one of them
    filled that place, and the step waited a day for each.

## The gate to slice 3

Spec §8 row 2: ״היום״ stays within the minutes chosen; the plan's rows are
untouched; review rows get finished; WP1's move done before slice 3. With
the flag on for 28 days:

- **Review rows get finished:** query 1 at **60% or more** in each group of
  3 or more members.
- **Calm:** no member-day over 2 review steps that came from Today's rows
  (query 2; read it as above).
- **The plan's rows untouched:** no lecture of an active plan in any
  member's `study_my_review` (D2-15 checks the function; query 3 counts what
  it hides), while the plan's rounds keep their rows.
- **Within the minutes:** query 3's member-days over 45 minutes, an upper
  bound; the day's cut is pinned by `today.test.ts` and `review.cjs` 1-3.
- **WP1:** done (above).

### The matrix's gaps, closed

Slice 1's full run had four known failures that were not its own. Each was
found, its cause named, and fixed, and the slice's run (every check and
every e2e script, one at a time) ends green.

- **(a) `small-phones.cjs` and `guide.cjs` on the `y` set.** With
  `VITE_STUDY_SHEETS` the exam upload is SheetUpload, and the scripts knew
  only ExamUpload's screen: the tests now take SheetUpload's path when the
  build has sheets (its heading, its inputs, the six page cards and each
  photo's four tools), every old check kept for builds without sheets. The
  guide's mock counted five stable reads of sections O, Y and D 2
  (`study_sheet_review`, `study_lab_owner`, `study_lab_todo`,
  `study_models`, `study_my_review`) as writes, so the exam review showed
  nothing during a walk; they are reads now, and "a walk writes nothing" is
  as strict as before. With sheets the upload's ״?״ has five steps once a
  page is picked, and with sheet forms the review's mark step comes first.
  One app bug was found: at 360×640, near the page's end, the guide's
  bubble covered the ring on the sheet upload's answers (a target the page
  cannot scroll clear of either dock); `GuideLayer`'s `place()` now keeps
  the ring beside the bubble, as it already did for a tall target. The `y`
  stage runs both scripts with `E2E_FLAGS=y`.
- **(b) `exams.cjs` on `y` waited for ״עוד אין מבחנים קודמים בקורס.״** It ran
  with the flags of `s2` (sheets off) on a build with sheets, where the
  course page says ״עוד אין כאן מבחנים או דפי תרגילים.״ and the upload is
  SheetUpload. The app is right; the script reads `flags.sheets` and takes
  SheetUpload's path, every later assertion unchanged, and runs with
  `E2E_FLAGS=y`.
- **(c) `extras.cjs` with `E2E_FLAGS=notify` on the `ps` build.** The build
  has `VITE_STUDY_MAKE`, which names a slide ״שקף 8״; the script takes ״שקף״
  or ״ש׳״ from the flag set it is told, and `notify` has no make. App and
  script are right; the run paired them wrong. It runs with `E2E_FLAGS=ps`.
- **(d) The time of day.**
  - SQL: M11 and SR4-2 (with T1c and T5b) failed between **03:50 and
    04:00** Israel time, not from midnight. Their fixtures put "yesterday"
    at now minus a day, so a meeting started at 03:55 and a tap ten minutes
    into it fell on two study days, and a started meeting moved five
    minutes later changed its day. Yesterday is now 18:00 Israel time on
    the previous study day, and SR4-2c moves the meeting five minutes
    earlier when later is the next study day; every assertion is
    unchanged. A sweep of 106 database clock times under libfaketime
    (23:17 to 04:30, every minute from 03:30, every second around 04:00) is
    clean, and the run has three night rows (02:30, 03:52, 03:59:52).
  - `plan.cjs`'s ״הוזז מאתמול״ failed between 04:00 and 09:30. The clock was
    not the cause, the app was: the plan saves the next days ahead as
    marathons (today's too, unless it started more than half an hour ago),
    and a saved day shows its own run-of-show, which never took the blocks
    of a day that slipped after it was saved. In real use the days are saved
    a week ahead, so a moved block showed only in the slip card's words.
    `shared/study/lane.ts` (`withMoved`, `movedToSaved`, `savedWithMoved`)
    and `saveLaneDays` now write a planned day's run-of-show once with the
    blocks that moved to it, through `study_marathon_save` at the day's
    version, keeping its title, time, place and note; a live or ended day is
    not touched. `plan.cjs` checks it, and `E2E_AT` runs it at another hour
    (Node under libfaketime, the page's clock installed at Node's): it
    passes at 05:00, 02:00 and 14:00 and on the real clock, and the run has
    rows at 05:00 and 02:00.
  - Seen and left as they are: the slip card's two prices (״עוד שעה ביום
    עד …״, ״לוותר על יום חזרה אחד״) change the lane but not the days already
    saved ahead (the same kind of gap, narrower: it needs a member to choose
    a price, and the days saved after it have it); and two slips in a row
    with no visit between them can lose blocks, by the lane's own design.
  - `practice-first.cjs` 2 and 11 failed on `rv` between 04:00 and 05:00
    Israel time (seen in the fix stage's run). They marked the lecture read
    an hour before the visit, which was then the study day before, so the
    reader's nudge (N2, a lecture read before today) took the day's one tip
    and the card's why line (N1) did not show. The app is right; the
    script's "an hour ago" was the cause. Its reads and answers "earlier
    today" now stay in that study day, in order (`earlierToday`: until
    07:00 the time since 04:00 stands in for the last 3 hours), every
    assertion unchanged, and `E2E_AT` runs the script at another hour as
    it runs `plan.cjs`. The run has a row at 04:30
    (`rv-e2e-practice-first-0430`).
