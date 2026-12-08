# Decision, 8 Dec 2026: one month, one line

Yoad's decision: the group's spending has one limit, the monthly cap
(`STUDY_MONTHLY_USD`, $80 from this release). Anyone may use anything
until the month's money is gone; then every paid action stops until the
1st, summaries of new lectures included.

## What went

| Was | Now |
| --- | --- |
| Optional kinds stop at 80% of the cap (the last 20% kept for summaries) | every kind may reach the cap (`POLICY[kind].share` 1) |
| One member's optional spend at most 40% of the cap (402 `member_share`) | no member's share (`memberShare` null) |
| Paid calls counted a day per member (asks 20, הדוקטור 40, exams 3, sets 5, similar 10, drafts 5, points 20, rewordings 40, checks …) | not counted (`daily` null, `SETS_DAILY` null); no "נשארו היום" line |
| Feature lines: sets $12 (`STUDY_SETS_MONTHLY_USD`), הדוקטור $20 (`STUDY_CHAT_MONTHLY_USD`), sheets $6 (`STUDY_SHEETS_MONTHLY_USD`), similar $5 (`STUDY_SIMILAR_MONTHLY_USD`) | each line is the whole cap; the four variables are no longer read |

## What stays

- The cap itself: `study_reserve` refuses a call that would pass it (402 `budget`).
- Limits that guard something other than money: PDF exports (10 a day,
  free), wall posts (30 a day) and new traps (10 a day) in their SQL,
  request sizes, a set's size, similar questions per question (6) and one
  whole-sheet similar run a day, a summary part's retries.
- "השוואת מודלים" (the owner's tool) keeps section Y's own settings: its
  month's line, a run's cap and runs a day (`lab_settings`), and
  `study_lab_plan`'s own stop at 80% of the cap (in its SQL, so changing it
  needs a SQL step; not done here).

## Where

- `server/study/budget.ts`: `POLICY` (one `OPEN` row per kind; `pdf` keeps
  its count), the four feature lines return `monthlyCap()`, `SETS_DAILY`
  null. `study_reserve` and `study_qset_begin` still take every limit as a
  parameter, so a line can come back by changing this file alone; no SQL
  changed.
- `server/study/limits.ts` (`DAILY_*` null), `server/study/ask.ts`
  (`usesLeft` null without a read), `server/study/practice2.ts` (no
  `member40`, no `dailyLeft`), `server/study/ops/exams.ts` (the month is
  checked before the sheets line).
- The app: the day lines are gone, הדוקטור's (`src/study/lib/doctor.ts`
  `DAILY` null), "לשאול"'s (`src/study/lib/collab.ts` `DAILY_ASKS`) and the
  wall drafts' (`src/study/lib/wall.ts` `DAILY_DRAFTS`), with no call to
  count them; `src/study/lib/practiceFirst.ts` `DAILY_SETS` is null like
  the server's `SETS_DAILY`; the copy that named a limit a day or a share (the exam and sheet
  upload notes, the guide's ask and exam steps, help's "התקציב החודשי" and
  traps rows, a re-read's note, the month's refusals for sets and sheets).

Supersedes the lines and counts in `docs/study/sets.md` (OD12, OD13),
`docs/study/sheets.md`, `docs/study/doctor.md` (decision 5's $20 and 40 a
day), `docs/study/practice-2-api.md`, `docs/study/RELEASE-L1.md`,
`docs/study/RELEASE-O.md` and `docs/study/DECISIONS-2026-11-26.md`.
