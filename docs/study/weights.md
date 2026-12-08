# Files with weights in "סט חדש" (phase 1C)

Phase 1C of the chat proposal (`docs/study/proposal`, sections ט and י, the
table "מה המשקל משנה" and its requirements), decision 5a: a past exam weighs
**גבוה** (×3), a practice file **רגיל** (×1), a pasted text **רגיל**, and each
file can be set to **נמוך**, **רגיל** or **גבוה**. The flag is
`VITE_STUDY_WEIGHTS`; the SQL is section WT 1, part 16; Yoad's steps are in
[`RELEASE-WT.md`](RELEASE-WT.md). Branch `feat/files-weights`, 8 Dec 2026.

## What a member sees

### "סט חדש"

Under the lecture and the count, **"לפי מה לכתוב (לא חובה)"** lists the
files of the lecture's course (`MakeSources`, lazy), newest first:

- each with its title, its kind ("מבחן" or "תרגול") and "40 שאלות · בקורס",
  or "בקריאה…" while it is read (it cannot be chosen yet);
- the files chosen at first: the read exams that are not hidden from the
  topics ("לא לכלול בחישוב הנושאים"); a practice file is chosen by hand;
- a chosen file shows **"משקל"**: נמוך / רגיל / גבוה. The weight is kept on
  the file, for the whole group (`study_exam_weight_set`); a weight equal to
  the kind's own is stored as null ("by kind");
- at most 6 files ("אפשר לבחור עד 6 קבצים.");
- **"⬆️ להעלות מבחן או קובץ תרגול"** (it replaces "לצלם") and **"📋 להדביק
  טקסט"** (as before: the pasted text is the set's example);
- **"איך זה ישפיע:"**, one line in the order of the table below, e.g. "איך
  זה ישפיע: הניסוח והרמה יהיו בעיקר כמו במבחן 2024. נושאים שחוזרים במבחן
  יקבלו יותר שאלות. קובץ התרגול מוסיף גיוון, במשקל נמוך יותר."

The preview's counts per part already include the boost (below), computed on
the phone from the same read the server plans with. A lecture with no course
shows "להרצאה הזאת אין קורס, אז אין קבצים לבחור. אפשר להדביק טקסט."; a
course with no files "עוד אין קבצים בקורס.".

### Uploading from "סט חדש"

"⬆️ להעלות מבחן או קובץ תרגול" opens the upload in its make mode
(`?v=exams&new=make&c=<course>&l=<lecture>`, `SheetUpload`): the usual PDF or
photos, then "מה זה?" with "📝 מבחן קודם" or "✏️ קובץ תרגול", its weight
(following the kind until changed), the cover line ("עמוד שער עם שם או ת״ז?
אפשר להוריד אותו לפני הקריאה. הקובץ נשמר בקורס, וגם השאלות המקוריות שבו
זמינות לתרגול."), and **"להעלות ולהשתמש"**. Back in "סט חדש" ("→ סט חדש")
the file is listed as "בקריאה…" and chosen at that weight once it is read.
It stays in the course like any upload: it can be chosen again, and its
original questions are practised as an uploaded exam's or sheet's are. A
cover page is offered for removal as in the usual upload.

### A set's page and a ready set's sheet

- **"נכתב לפי:"** under the set's title (`study_qset_sources`): the files of
  its first request in the order chosen, each with its weight, a deleted one
  by the title it had ("דף ישן (נמוך, נמחק)"), then the pasted text ("טקסט
  שהודבק (רגיל)"). A set written by the lecture alone shows nothing.
- A wrong answer's sheet marks **the option picked** ("✗ הבחירה שלך."), and
  **"לא יודעים"** is its own state: its own square on the map, "שאלה 3: לא
  יודעים" for a screen reader, and the verdict "לא יודעים" instead of "✗
  טעות". It still counts among the mistakes ("טעויות"). Both read the
  member's own latest answer (`study_my_choices`).

### Smart practice

With "תרגול חכם" on too, the topics the course's files ask about most (the 3
hottest, each asked by at least 2 items; `study_exam_heat`) come back sooner:
2, 5, 10 and then 21 days after a right answer, instead of 3, 7, 14 and 30.
Their questions carry the chip "נושא ממבחן".

## What the weight changes

| | How |
|---|---|
| Style | The heaviest files lead. The writer gets 6 keyed examples from the chosen files, shared out by weight (the largest remainder, at least one per file with keyed items while there is room), the heaviest file first; the option count is the most weighted one, the share of clinical cases is weighted (rounded to 10), and the stem length is the weighted median. The files' titles never reach the prompt (members' words). |
| Topics | Per point of the lecture: **1 + 2·e / max(E, 3)**, at most 3, where e is the weight of the chosen files that mention the point and E the weight of all the chosen files. One exam at גבוה that asks about a topic: ×3; a practice file at רגיל alone: ×1.67; a file at נמוך: ×1.33; two exams, one asking: ×2. `questionsPerPart` shares a level's total by the boosted share. |
| Difficulty | When an exam is among the files, the prompt says "a past exam sets the difficulty bar". A practice file may add one or two warm-up questions; a file at נמוך is only a light touch. |
| Smart practice | The exam topics come back sooner (above). |

Weights as numbers: גבוה 3, רגיל 1, נמוך 0.5. A pasted text weighs as a file at
רגיל.

## How it works

**Shared rules** (`shared/study/sources.ts`): the weights and their defaults
(`kindWeight`, `fileWeight`), the read of `study_lecture_sources`
(`readSources`), the default picks, `checkPicks` ("bad sources", "source not
ready"), `boostOf` and `SOURCES_MAX` (6). `shared/study/practice2.ts` takes the
boost into the plan; `shared/study/smart.ts` has the hot topics (`HOT_MAX` 3,
`HOT_MIN_ITEMS` 2) and `examGap`.

**The server** (`server/study/practice.ts`, `practice2.ts`,
`prompts/questions.ts`): the op `questions`, action `create`, takes
`options.sources`: `[]` (the lecture alone) or at most 6 `{exam, weight}`.
Without section WT it answers 503 `schema`; a bad list 400 `bad sources`; a
file not read yet 409 `source not ready`. It reads the lecture's sources once
for the plan's boost, and right after the request is made keeps the snapshot
with the server key (`study_request_sources_set`). The writer's style then
comes from `study_request_style_items` (`styleFor`, `sourcesStyle`,
`exampleQuotas`); a request with `sources` null keeps the old style (the
course's exams).

**The app**: `src/study/lib/sources.ts` (the reads and the weight's write),
`sourcesCopy.ts` (every word above, `effectLine`, `writtenByLine`),
`components/MakeSources.tsx`, the make mode of `SheetUpload.tsx`,
`SetPage.tsx`, `SetSheet.tsx`, `PracticeQuestion.tsx` and
`styles/weights.css`. `MakeScreen` sends `sources` only when the course has
files, and reloads the list when the lecture's points arrive.

## SQL section WT 1 (part 16)

Last in `supabase/study-schema.sql`, after DR; `supabase/parts/16.sql`
(24,356 bytes) starts there. It needs F 1, Q 3, S 2, L 1 and O 2 and names any
that is missing. Two nullable columns and functions: every statement can run
again, and nothing that is there changes.

- `study_exams.weight`: 'low', 'regular' or 'high'; null is by kind.
- `study_question_requests.sources`: null (as before), `[]`, or the snapshot
  `[{exam, kind, title, weight}]` (at most 6).
- Topic matching, nothing stored: `study_private.wt_tokens` takes the English
  words (lower case, 3+ characters, not a number, plurals made singular,
  without the stop words of `wt_stop`), so "P. falciparum" in an item finds
  the point "Plasmodium falciparum". `wt_item_tokens` reads an item's topic,
  case, question and options; `wt_weight` gives 3, 1 or 0.5.
- Members: `study_exam_weight_set(exam, weight)`,
  `study_lecture_sources(lecture)` (at most 40 files, with each read file's
  matching points), `study_request_style_items(request)`,
  `study_qset_sources(set)`, `study_my_choices(questions)` (security invoker,
  at most 400) and `study_exam_heat(group, lectures)` (at most 60 lectures;
  heat = Σ weight × the file's matching items / its items).
- The server only: `study_request_sources_set(request, sources, key)` refuses
  without the server key ('forbidden').
- Checks WT-1 to WT-17 in `supabase/tests/study.sql`.

## The flag and the bundle

`VITE_STUDY_WEIGHTS` is on only with practice (`VITE_STUDY_QUESTIONS` and
`VITE_STUDY_PRACTICE`), `VITE_STUDY_MAKE`, `VITE_STUDY_SETS`,
`VITE_STUDY_COURSES`, `VITE_STUDY_EXAMS` and `VITE_STUDY_SHEETS`; its
`requiredSchema` is WT 1. Off, the screens are as before ("להדביק טקסט" and
"לצלם", no "נכתב לפי", a "לא יודעים" answer shown as "✗ טעות"). Bundle owner
WT, capped at 300 B of the entry chunk: `MakeSources` loads lazily inside "סט
חדש".

## Tests

- Unit: `shared/study/sources.test.ts`, `smartHot.test.ts`,
  `server/study/weights.test.ts`, `src/study/lib/sourcesCopy.test.ts`,
  `route.test.ts`; `failText` has the words of "bad sources" and "source not
  ready".
- e2e: `e2e/study/weights.cjs` on the flag set `wt` (= `dr` with the flag)
  and `dr` (the flag off), with `e2e/study/mocks/weights.cjs` playing section
  WT and the server's checks of `options.sources`. Screenshots `wt-01` to
  `wt-07`, light and dark, at 390 px.

## Limits and open questions

- An exam uploaded in make mode still asks for its year, as any exam upload.
- A practice file is hidden from the topics by default, so it is left out of
  the heat and of the default picks; chosen by hand, it counts.
- Topics are matched by English words only; a Hebrew-only item matches
  nothing and changes only the style.
- The list shows the course's 40 newest files.
- The cover page is offered for removal, never removed by itself.
- The chip "נושא ממבחן" is tested in unit tests only (the set `wt` has no
  smart practice).
