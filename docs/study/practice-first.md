# Practice first (slice 1)

Slice 1 of [`spec-d.md`](spec-d.md) (§4 F1 to F4): practise a lecture on the
day it is read. After a summary, a card offers the bank's questions for free,
or 5 new ones in one tap at their computed price. ״היום״ points at what to
practise now (a set to solve again, a lecture just read, several lectures of a
course, an exam that is coming), the course page says how much of the course
has questions in the bank, short tips say why, the guide teaches it, and help
has a row for it.

- **Flag:** `VITE_STUDY_PRACTICE_FIRST` (`flags.practiceFirst`, in
  `shared/study/flags.ts`): on only with practice and `VITE_STUDY_MAKE` too.
  Some parts need more flags: the member's own set in the making and ״לפתור
  שוב״ need `VITE_STUDY_SETS`; the exam card needs `VITE_STUDY_COURSES`; its
  ״סימולציה״ needs `VITE_STUDY_EXAMS`; the guide's step needs
  `VITE_STUDY_GUIDE`. Unset, the app is as before, with one exception that is
  a budget rule and not a feature: decision 4 (below).
- **SQL:** section D at version 1, read-only, alone in part 13
  (`supabase/parts/13.sql`). The flag asks for D 1 (`requiredSchema`), so
  `/api/study/health` reports it missing until part 13 runs.
- **Owner's steps:** [`RELEASE-D1.md`](RELEASE-D1.md).
- **Built:** on `dev`, December 2026, in three commits: A (data and logic,
  b7f92c3), B (the screens, 4a863ff), C (the e2e, the screenshots and these
  documents).

## The card after reading (F1)

At the end of a summary, in the place of the ״אחרי הקריאה״ row
(`MakeEntry`'s `.mk-after`), once the lecture is ready: `.pf-after`, with
the kicker ״אחרי הקריאה״. It waits for three reads, keeping its height
meanwhile (`.pf-after-wait`): section D's step for the lecture, the free plan
(3 s at most) and, with the sets, the lecture's sets in the making. If
section D fails (part 13 not run, offline), the old row shows instead.

The first state that applies wins (`afterState` in
`src/study/lib/practiceFirst.ts`; `data-state` on the card):

| State | When | Line | Action | Links |
|---|---|---|---|---|
| `making` | the member's own set on this lecture is being written (with the sets) | the set's existing line (״יש סט בהכנה על ההרצאה · מאת {name} · {made}/{want}״) | ״סט בהכנה ‹״ (`.pf-making-go`, the set's page) | none |
| `paused` | the plan blocks with `cap`, `capMine`, `line` or `tooBig` (the 80% stop, the member's share, the sets' $12 line) | ״יצירת שאלות מושהית עד סוף החודש. אפשר לתרגל שאלות שכבר יש, בחינם.״ | ״לתרגל {n} שאלות · בחינם״ when n > 0 | none |
| `off` | the server says question making is off (the switch) | ״יצירת שאלות כבויה כרגע. אפשר לתרגל שאלות שכבר יש, בחינם.״ | as paused | none |
| `daily` | the member made 5 sets today (`SETS_DAILY`) | ״יצרת היום 5 סטים. אפשר ליצור עוד מחר.״ | as paused | none |
| `done` | the member answered 5 or more of the lecture's questions today | ״ענית היום על {n} שאלות מההרצאה.״ | none | ״סט חדש ‹״ |
| `free` | 5 or more bank questions the member never answered (`FREE_MIN`) | (the tip line) | ״לתרגל {n} שאלות · בחינם״, n at most 10 (`s=l.<lecture>`, source new) | ״סט חדש ‹״, ״סטים על ההרצאה ({n}) ‹״ |
| `make` | fewer than 5 | ״השאלות נשמרות בבנק לכל הקבוצה.״ (only with the one tap) | ״ליצור 5 שאלות · כ-$0.20״ (`.pf-one`, `data-usd`); without the one tap, ״לתרגל {n} שאלות · בחינם״ when n > 0 | with the one tap: ״לתרגל {n} שאלות · בחינם״ when n > 0, ״סט חדש ‹״; without it: ״סט חדש ‹״ |

- **One primary on the page.** Until the member marks the lecture read on
  this page, ״לסמן שקראתי״ is the page's primary and the card's action is a
  plain button; after the mark, the card's action is the primary.
- **No one-tap button** when the plan is unknown (slower than 3 s, or a
  refusal other than off), when it blocks for any other reason (a full bank,
  no types, no points, a summary still being written), or when 5 questions
  would cost more than $1 (a big set asks first, on the create screen). The
  free paths stay: the free round (when n > 0) is then the card's action
  (the page's primary once the lecture is read, as on ״היום״), and the bank's
  line, the one tap's caption, is not said.
- **Coverage.** When the lecture has points: ״{p}% מההרצאה מכוסה בבנק״
  (`.pf-cover`), the share of the lecture's points that the bank's questions
  cover, from section D (the same rule as `coverageAfter`'s `before`).
- **Tips here:** T6, else N1 (below), in the free and make states only, and
  only once the lecture is read (on this visit or before). Marking it read on
  the page asks again, so the why line comes with the mark.

### The one tap

״ליצור 5 שאלות״ makes a set with what the create screen would make: 5
questions, the member's last types (the sticky choices, or the default mix),
every part with points. Its price is the create screen's own preview at size
5: `requestUsd` for those types (׳steps׳ weighs 2.5), plus reading the points
when the lecture has none yet. With the mock's prices that is $0.20 for 5
questions at $0.04, $0.50 for staged cases and $0.34 when the points are read
first.

1. **Arm.** The tap arms the create screen (`armOneTap` in
   `src/study/lib/make.ts`, in memory, for 60 s) with the lecture and the
   price it showed, and opens ״סט חדש״ (`x=new`).
2. **Recheck.** The create screen asks the plan again. It creates at once,
   without showing its preview, only when nothing blocks, the set is not big,
   the price is above $0 and at most the price that was tapped. Otherwise it
   stays open as usual with 5 chosen (the guard: a price that rose between the
   tap and the screen never spends).
3. **No sticky write.** The one tap never changes the member's sticky size or
   types; the next ״סט חדש״ opens with them as they were.
4. **Then** ״סט בהכנה״ and on into solving (`k.<set>`), as any new set.

It is practice sets' existing action, from the sets' $12 line: the 5 sets a
day, no confirmation under $1 (OD17), the soft block on a second set the same
day (OD20), shared with the group (OD3), no notice when ready (OD21).

## ״היום״ (F2)

One card in today's practice card's place, below ״החזרה של היום״. The first
that applies (`todayState`):

| State | When | Line | Action |
|---|---|---|---|
| `exam` | an exam within 21 days (Israel's calendar days, as the course page counts them; with the courses) | the exam card, below | |
| `again` | the member's own set, solved once, 18 hours to 4 days ago, on an earlier study day (with the sets) | ״הסט על ״{lecture}״ מאתמול. לפתור שוב אחרי יום עוזר לזכור.״ (״מלפני יומיים״, ״מלפני {d} ימים״) | ״לפתור שוב · {n} שאלות · בחינם״ (`k.<set>`) |
| `read` | the latest lecture the member read in the last 3 days, with fewer than 5 answers since | ״קראת את ״{lecture}״, ועוד לא ענית על שאלות ממנה.״ (with 1 to 4: ״…וענית רק על {n} שאלות ממנה.״) | as on the card after reading: the free round from 5 unanswered, else the one tap and ״השאלות נשמרות בבנק לכל הקבוצה.״; when paused, off or the day's sets are used, that line under it |
| `mixed` | 2 or more read lectures of one course with bank questions | ״שאלות מכמה הרצאות שקראת בקורס ״{course}״.״ | ״לתרגל 10 שאלות · בחינם״ (`c.<course>`; fewer when the course has fewer) |
| `card` | none of these | today's card, unchanged (with T4 under its title) | |

- The again, read and mixed states carry ״סט חדש ‹״, and every state keeps
  ״סטים חדשים בקבוצה ({n}) ‹״ while others' sets are unopened.
- **One primary on the screen.** The card's action is the primary only when
  the list of ״החזרה של היום״ is empty and the state is again, read, mixed or
  exam; then the start bar's ״לפתור״ and ״תרגול מהבנק״ lose `primary`. With
  rows in the list, the bar keeps its primary and the card's action is a plain
  button. While section D answers (3 s at most) a placeholder keeps the place
  (`.t-practice-wait`) and neither shows a primary. A read card can have no
  button (nothing unanswered, and no one tap: paused, off, the day's sets, a
  plan late or blocked; `readAction`): it tells the screen (`onAction`), and
  the start bar keeps its primary. The guide's one-time offer of the app tour
  (״להתחיל סיור״) has its own primary, as before this slice.

### The exam card and ״הרצאות בלי שאלות״

From 21 days to 1 before a course's exam date (`study_courses.exam_date`), in
Israel's calendar days as the course page counts them (its ״המבחן היום״ and
the card never disagree between midnight and 04:00),
for a course with a ready lecture, unless an active group plan holds any of the
course's lectures (its rows already do the job). With two exams in that time
the nearer one's card shows, and the other is a line in it.

- ״המבחן ב״{course}״ · בעוד {n} ימים״ (״מחר״, ״בעוד יומיים״), then
  ״ב-{a} מתוך {b} ההרצאות יש שאלות בבנק.״ (a = 0: ״עוד אין שאלות בבנק על
  ההרצאות של הקורס.״; a = b: ״בכל ההרצאות של הקורס יש שאלות בבנק.״).
- T5 the first time it shows (״כדאי לפזר את התרגול על הימים שנשארו, ולא
  להשאיר לסוף.״).
- The action (`examAction`): ״סימולציה״ within 7 days when the course has a
  ready past exam with at least 5 questions; else ״הרצאות בלי שאלות · {k} ‹״
  from 4 days out (or when the course has no bank question yet); else
  ״לתרגל 10 שאלות · בחינם״ (`c.<course>`).
- Links: ״לקורס ‹״, and ״וגם ״{course}״ בעוד {n} ימים ‹״ for the other exam.
- **The sheet** (`NoQuestionsSheet`, ״הרצאות בלי שאלות״) opens with the
  budget's why (״התקציב לשאלות מתחדש בכל חודש, והשאלות נשארות בבנק. מה שנוצר
  עכשיו מחכה לכל הקבוצה לפני המבחן, בחינם.״) and lists the course's ready
  lectures that have no bank question, each with ״ליצור 5 שאלות · כ-${x}״
  (OD8: a set per lecture, never a course set). Each row's price is its own
  lecture's free plan, priced as the card and the create screen price it
  (`onePlan`: the sticky types' weight, a stale part's read), so its tap, which
  arms the one tap for that lecture, goes straight through. The plans are asked
  up to 10 s each (`SHEET_PLAN_MS`; the member opened the sheet to create): the
  first row's first, then the others three at a time, a placeholder in each
  row until its own answers. Paused, off or the day's sets used (the first
  row's plan says): the sheet says so once at its top and the rows have no
  button. A row without its one tap (a plan that does not answer, a block,
  above $1) has ״סט חדש ‹״ to its create screen, which asks for its own price
  (`sheetRow`). The list failing: ״הרשימה לא נטענה. כדאי לבדוק את החיבור
  ולנסות שוב.״ and ״לנסות שוב״, which reads it again. Escape closes it and
  focus goes back.

## The course page (F3)

Under the course's actions (`.c-cover`): ״ב-{a} מתוך {b} ההרצאות יש שאלות
בבנק.״, and while some have none, ״הרצאות בלי שאלות ‹״, which opens the same
sheet. Nothing for a course without a ready lecture. No money line here
(״התקציב החודשי״ has it).

## The create screen

Under the size, one line for the chosen size (`.mk-size-est`): ״5 שאלות ·
כ-$0.20 · כ-6 דק׳״, ״10 שאלות · כ-$0.40 · כ-13 דק׳״ (today.ts's times: 75 s a
question, 120 s a case or a staged case). The size buttons keep only the
number. The create screen's tips are T3, T1 and T7, never beside a block.

## Tips and nudges (F4)

One pure registry, `shared/study/tips.ts` (package PF; unit tests in
`tips.test.ts`), and the device's memory in `localStorage`
(`study-tips:<user>`: the day, the day's tip, the days each showed on, the
ones hidden, and `off`; `src/study/lib/tipsStore.ts`, every access in
try/catch).

- At most one a day on a device, tips and nudges together (the study day,
  04:00 Israel time). The day's tip may show again that day at its own place
  while its facts still hold, without counting again.
- Each shows on a limited number of days: a tip on 2, a nudge on 3, T1 and T5
  once (both are about the first time).
- ״הבנתי״ hides it for good on that device.
- Never on a money, error or simulation screen (no tip beside a block on the
  create screen).
- `off` is for slice 2's switch, ״אוטומציות״ ← ״טיפים לתרגול״; nothing sets
  it in slice 1.

| Id | Kind | Where | When |
|---|---|---|---|
| T1 | tip | ״סט חדש״ | the first time it opens |
| T2 | tip | a set's end | the member's first solve of the set scored under 60%, with a mistake |
| T3 | tip | ״סט חדש״ | 3 or more sets on the lecture in the last 7 days (the line says the real count) |
| T4 | tip | ״היום״'s card | answers on 3 or more study days of the last 7, all from one lecture (with ״לתרגל מכמה הרצאות ‹״ when the lecture has a course) |
| T5 | nudge | the exam card | the first time it shows |
| T6 | tip | the card after reading | the lecture is read and 2 or more lectures read in the last 14 days are not practised |
| T7 | tip | ״סט חדש״ | the lecture's course has a ready past exam |
| N1 | nudge | the card after reading | the lecture is read (the why line: ״כדאי לתרגל עוד היום. לענות על שאלות עוזר לזכור יותר מלקרוא שוב.״) |

Where two apply, the place's order decides: ״סט חדש״ T3, T1, T7; the card
after reading T6, N1.

## The guide (F4)

- **The step ״לתרגל אחרי הקריאה״ (S11)** takes S4's place, which taught the
  same: a joiner's list is S1, S9, S11, S2, S8 (S9 stays second for Safari's
  7-day purge), a creator's has it after the paragraph. S4 is never added
  under the flag, but a list that already shows it keeps it. Its line:
  ״אחרי שקוראים הרצאה, כדאי לענות על כמה שאלות ממנה באותו יום. אם אין עדיין
  שאלות, אפשר ליצור 5, והן נשמרות לכל הקבוצה.״; while question making is
  paused today: ״יצירת שאלות מושהית עד סוף החודש. אפשר לתרגל שאלות שכבר יש,
  וגם זה משלים את הצעד.״
- **Done** when the member creates a set (the mark `made`) or answers 5
  questions of one lecture in one session (`five`); reading is not checked.
- **Its walk (`after`)** goes to the first ready lecture with 5 questions
  the member never answered, else to the newest:
  - with them: the card (״בסוף כל סיכום יש כרטיס ״אחרי הקריאה״, ומשם
    מתרגלים את ההרצאה.״), ״לתרגל … · בחינם״ (the member's own tap), then the
    round's confidence marks (״בוחרים תשובה ומסמנים כמה בטוחים. התשובות
    גלויות רק לך.״), what S4 taught;
  - without them: the card, then it ends on ״ליצור 5 שאלות״ with a stop of
    the new kind `make`: ״אין עדיין מספיק שאלות על ההרצאה הזו. כאן נוצרות 5
    שאלות חדשות, כ-$0.20 מהתקציב של הקבוצה, והן נשמרות לכולם.״, the price as
    the button shows it (`data-usd`). The guide never presses it;
  - paused: the card only, with the paused line.
- **The paused fact** comes from the cards: a card or the create screen that
  saw question making paused writes `sessionStorage`
  `study-pf-paused:<group>` = the study day (`pausedMark`), and the guide's
  facts read it (no read of their own).
- **STOP:** `.pf-after .pf-one` is in `STOP_SELECTORS`; `STOP_LINE.cost`
  stays for every other paid button (״סט חדש״ itself spends nothing).
- **Mini-guides** (the ״?״) on ״סט חדש״ (the size and its line, the preview,
  the button) and on a set's page (who made it and how many, then ״לפתור״).
- **A ״חדש״ hint** for a member from before the flag: ״בסוף כל סיכום: לתרגל
  את ההרצאה בחינם מהבנק, או ליצור 5 שאלות חדשות לכל הקבוצה.״ with ״לראות
  איך״ (the walk).
- Under the flag, the guide says ״סט חדש״ where it said ״שאלות חדשות״ (the
  practice mini-guide, the empty line, the cost how-to).

## Help

The row ״למה ומתי ליצור סט?״ after ״סט חדש״: ״כמה שאלות ביום הקריאה עוזרות
לזכור יותר מקריאה חוזרת. מספיקות 5 שאלות. כדאי לפתור אותן שוב למחרת. לפני
המבחן, תרגול מכמה הרצאות עדיף על הרצאה אחת שוב ושוב. התקציב לשאלות מתחדש בכל
חודש, והשאלות נשארות בבנק. מה שנוצר עכשיו מחכה לכל הקבוצה לפני המבחן,
בחינם.״

## Decision 4: points go on to the cap (unflagged)

The points read ahead, as part of writing a summary (no member, ref `ahead`,
then its per-part reads), reserve with share 1 (`POLICY.points.aheadShare`) and
go on to the cap like the summaries; before, they stopped at 80%. A member's
own ״לקרוא את הנקודות״ keeps 80% of the group, 40% of the member and 20 a
day. The budget row in help says ״סיכומים, וגם הנקודות שצריך לדעת שנקראות
מהם, ממשיכים עד התקרה.״ (when the build shows the points). No SQL logic
changed: `study_reserve` stops at 80% only when `p_share < 1`. The points stay
on their model until Yoad moves them in ״השוואת מודלים״ (OD11).

## Section D 1 (SQL)

Read-only: two public functions and five private helpers
(`study_private.coverage_percent`, `pf_bank_n`, `pf_unanswered_n`,
`pf_answered_since`, `pf_exam`), no table, no switch. Both functions are
stable, security definer, check membership, skip deleted lectures, exams and
courses, and are granted to `authenticated` only (never `anon`). Days are
study days (04:00 Israel time, `study_private.day_of`), except an exam's:
`pf_exam(p_group, p_at)` counts Israel's calendar days, as the course page's
`study_course_overview` does. Part 13 starts with a guard: run before
the sections it reads, it stops with `section D needs <list> first (run parts
1 to 12, then part 13)`. The behaviour checks are D1-1 to D1-15 in
`supabase/tests/study.sql`.

**`study_my_practice_step(p_group uuid, p_lecture uuid default null) returns jsonb`**

```
{
  "day": "2026-12-07",                       -- the study day
  "lecture": {                               -- with p_lecture, else null
    "id", "title", "course", "ready",
    "questions",                             -- the bank's live questions
    "unanswered",                            -- of those, never answered by the member
    "answered_today",                        -- distinct questions answered today
    "read_at",                               -- the member's read, or null
    "course_exam"                            -- the course has a ready past exam
  },
  "coverage": { "points", "covered", "percent" },   -- only when the lecture has points
  "again": { "set_id", "lecture_id", "lecture_title", "title", "size", "finished_at", "days" },
  "read":  { "lecture_id", "title", "course", "read_at", "answered", "unanswered", "questions", "points" },
  "mixed": { "course", "lectures", "questions" },
  "exam":  { "course_id", "course", "exam_date", "days", "lectures", "with_questions",
             "without", "questions", "simulation",
             "other": { "course_id", "course", "exam_date", "days" } | null },
  "tips":  { "one_lecture": { "lecture_id", "course" } | null, "unpractised" }
}
```

Every key is present, null where it does not apply; `again`, `read`, `mixed`
and `exam` only without `p_lecture`. `again.days` counts study days;
`exam.days` (and its 1-to-21 window) counts Israel's calendar days, as
`study_course_overview`'s `days_left` does, so at 01:30 on the exam day there
is no card and the course page says ״המבחן היום״ (D1-9h pins it).
`exam.course` is the course's name; `mixed.course` is the
latest read lecture's own spelling (what `c.<course>` matches without the
courses). Errors: `not signed in`, `group not found`, `lecture not found`.

**`study_course_coverage(p_course uuid) returns jsonb`**

```
{
  "course": { "id", "name", "exam_date" },
  "lectures": [ { "id", "title", "questions", "points" } ]
}
```

The course's ready lectures, ordered by date, then creation; `[]` when there
is none. The sheet prices each row with its lecture's own plan, so no price
input comes from here. Errors: `not signed in`, `course not found` (also deleted, or
another group's), `off` (the switch `courses`).

Section D's later versions come one at a time, each a new run of part 13:
D 2 slice 2, D 3 what the bank's check answered ([`practice.md`](practice.md)),
D 4 slice 2b, D 5 associations, D 6 related lectures, D 7 improve a summary,
D 8 topics (the header of [`spec-d.md`](spec-d.md)).

## The code

- **Package PF** (`tools/study-bundle.mjs`): `AfterReading`,
  `TodayPractice`, `ExamCard`, `NoQuestionsSheet`, `CourseCoverage`,
  `TipLine`; `src/study/lib/practiceFirst.ts` (the D 1 reads, the states, the
  prices, `onePlan`, the paused mark), `practiceFirstCopy.ts` (every string),
  `tipsStore.ts`; `shared/study/tips.ts`; `src/study/styles/practiceFirst.css`.
  All lazy, slot-only: 0 B of the entry (cap 300 B).
- **Where they mount:** `MakeEntry` (QS) holds the card after reading, with
  the old row as its fallback; `TodayScreen` holds ״היום״'s card; `CourseScreen`
  the coverage line; `MakeScreen` (QS) the size line, its tips and the one tap;
  `PracticeSession` T2 and the guide's ״five״.
- **The guide:** `src/study/lib/guide.ts` (S11, the walk `after`, the stop
  kind `make`, the mini-guides, the hint), `guideFacts.ts`, `guideMark.ts`,
  `guideScreens.ts`, `GuideLayer.tsx`.
- **Tests:** `practiceFirst.test.ts`, `practiceFirstCopy.test.ts`,
  `tips.test.ts`, and additions to `sets.test.ts`, `guide.test.ts`,
  `helpCopy.test.ts`, `route.test.ts`, `sqlParts.test.ts`, `budget.test.ts`
  and `bank.test.ts`.

## End to end

`e2e/study/practice-first.cjs`, flag set `pf` (`y` with
`VITE_STUDY_PRACTICE_FIRST`), on the shared mock with synthetic lectures,
questions, sets and exams only; `e2e/study/mocks/practiceFirst.cjs` plays
section D's two reads over the other plugins' rows.

```
NODE_PATH=$(npm root -g) E2E_FLAGS=pf node e2e/study/practice-first.cjs <dist> <out dir>
NODE_PATH=$(npm root -g) E2E_FLAGS=y node e2e/study/practice-first.cjs <dist of y> <out dir>
```

`E2E_AT=<instant>` runs it at another hour, as `plan.cjs` does: Node under
libfaketime at that instant and every page's clock installed at Node's (the
script's header has the command). Its reads and answers "earlier today"
stay in that study day, in order (`earlierToday`), so the early morning
(04:00 to 07:00) is like any other hour.

Scenarios 1 to 23 (the card's states, the one tap and its guard, prices,
paused, off, the day's sets, a plan slower than 3 s, section D failing, the
tips' memory, ״היום״'s states and its one primary, the exam card, the sheet,
the course page, the create screen, a set's end, the guide, help) run under
`pf`; scenario 24 under `y` checks that nothing of it shows and section D is
never called. `PF_ONLY=1,2,16` runs only those. The screenshots (390 px, light
and dark; the card's make state and the exam card at 320 px too) and their
list, `index.txt`, go to the out dir; slice 1's set was kept outside the
repository. The mock's levers: `db.pf.override`, `db.pf.fail`, `db.pf.calls`
and `db.pf.creates`; the practice mock's `P.inputs`, `P.delayMs` and
`P.planCode`.

## Where the build differs from the spec, and why

1. ״מכוסים״ → ״מכוסה״: it agrees with ״{p}% מההרצאה״, as COPY.md's sets
   glossary writes.
2. Exam days: ״מחר״ and ״בעוד יומיים״ for 1 and 2 (״בעוד 1 ימים״ is not
   Hebrew).
3. Again: ״מאתמול״ (1), ״מלפני יומיים״ (2), ״מלפני {d} ימים״ (3 and 4); the
   spec's rule left day 2 as ״מאתמול״.
4. The read line with 1 to 4 answers since reading: ״קראת את ״{lecture}״,
   וענית רק על {n} שאלות ממנה.״ (״ועוד לא ענית״ would be false).
5. A line of its own for the switch: ״יצירת שאלות כבויה כרגע. אפשר לתרגל
   שאלות שכבר יש, בחינם.״ (the switch is not "until the end of the month").
6. The coverage line's edge lines for a = 0 and a = b; and the line is a
   sentence with its period, then the link, with no ״ · ״ (it was left alone
   at a line's end when the link wrapped). The links on the cards are parted
   by space, not ״·״.
7. ״לתרגל 10 שאלות״ shows min(10, what there is); every count goes through
   ״שאלה אחת״ for one.
8. T3's ״3״ is the real count. T1 and T5 show once. T4 is answers on 3 or
   more study days of the last 7, all from one lecture (7 days of one
   lecture only would almost never happen).
9. The time beside the price is one line for the chosen size, not on each
   size button (they hold only the number).
10. The make line sits on the one-tap button (stop kind `make`), not on
    ״סט חדש״ and the empty practice page's button, which open the create
    screen and spend nothing.
11. The guide's ״סט חדש״ wording, empty line and cost how-to change only
    under the flag.
12. The step is a new id, S11; S4 stays valid (a member's kept list may hold
    it) and is never added under the flag.
13. ״answers 5 questions on a lecture they read״ is checked as 5 answers on
    one lecture in one session; reading is not checked.
14. New strings the spec did not give, in the voice: the walk's bubbles, the
    two mini-guides, the hint, ״לסגור״, the off, edge and read lines.
15. Section D 1 returns `tips` and `day` besides the spec's keys, through
    five private helpers.
16. The one tap goes through the create screen, armed for 60 s, not a new
    server call: it keeps practice sets' existing action (nothing harder for
    decision 1(b)).
17. ״עובדות מרכזיות״ enters COPY.md's glossary now; the screens keep ״הנקודות
    שצריך לדעת״ until one change renames every place.
18. Decision 4 keeps a member's own read of the points at 80%, 40% and 20 a
    day; only the read ahead goes to the cap.
19. The exam card is skipped when an active group plan holds any of the
    course's lectures (the spec's "covers the course" had no definition),
    and it needs a ready lecture.
20. The card's action is the primary only after the lecture is marked read
    on the page (one primary per screen: ״לסמן שקראתי״ is it before).
21. The prices print through the screens' `<Price>` (״כ-$0.20״, its own LTR
    run), so no string carries ״כ-״ before a price.
22. N1 and T6 are asked again when the member marks the lecture read on the
    page (a tip is picked once per showing), and the lecture just read counts
    among the unpractised.
23. The exam card counts Israel's calendar days, not study days, as the
    course page does: between midnight and 04:00 the two screens one tap
    apart said different days (the spec's 21 days, 7 and 4 hold, counted so).
24. The sheet's rows are priced by each lecture's own plan, not by one
    plan's estimate: the same set had two prices, and a row's tap that priced
    lower than the create screen was refused. A row without its one tap has
    ״סט חדש ‹״; the list failing has ״לנסות שוב״ (a string the spec did not
    give, in the voice).
25. The practice walk's empty line says no price: the spec's ״אפשר ליצור 5,
    כ-$0.20 מהתקציב של הקבוצה…״ printed a fixed price (5 × the default
    model's), while 5 questions cost what the lecture's plan says (the
    types, the group's route, the points' read), and the page under the line
    shows none. Now: ״עוד אין שאלות להרצאה הזו. אפשר ליצור 5 מהתקציב של
    הקבוצה, והן נשמרות לכל הקבוצה.״
26. Help's row ״הנקודות שצריך לדעת״ names the create screen ״סט חדש״ under
    the flag (it said ״שאלות חדשות״, a name the app no longer shows there).

## The gate to slice 2

Spec §12, measure 1, for two weeks after the flag goes on: of the reads marked
(״✓ קראתי״), the share followed by 5 or more answers on that lecture within 24
hours. Target: 50%. Group totals only, never per member, and nothing below
the pulse's floor of 3 members. Read only, in Supabase's SQL Editor:

```sql
-- Practising on reading day: the last 14 days' reads, per group.
with r as (
  select l.group_id, r.user_id, r.lecture_id, r.read_at
  from public.study_reads r
  join public.study_lectures l on l.id = r.lecture_id and l.deleted_at is null
  where r.read_at >= now() - interval '14 days'
), x as (
  select r.group_id, r.user_id,
         (select count(*) from public.study_answers a
            join public.study_questions q on q.id = a.question_id
           where a.user_id = r.user_id and q.lecture_id = r.lecture_id
             and a.answered_at >= r.read_at and a.answered_at < r.read_at + interval '24 hours') as answers
  from r
)
select group_id, count(*) as reads,
       count(*) filter (where answers >= 5) as practised,
       round(100.0 * count(*) filter (where answers >= 5) / count(*)) as percent
from x
group by group_id
having count(distinct user_id) >= 3;
```

A read is the member's latest mark on that lecture (one row per member and
lecture), so a lecture marked again counts from the new mark.
