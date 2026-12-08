# Practice sets (VITE_STUDY_MAKE, VITE_STUDY_SETS, SQL section L)

Built on `dev` from 26 Nov 2026, in the design's slices. The design is
"practice sets, revision 2"; Yoad's answers and every open decision (OD1-OD22)
are in [`DECISIONS-2026-11-26.md`](DECISIONS-2026-11-26.md) ("Practice sets").
The server's API is [`practice-2-api.md`](practice-2-api.md); the practice
screens that already exist are [`practice.md`](practice.md).

One action and one thing: **"סט חדש"** creates a **סט** (a titled, fixed,
ordered list of bank questions, with an author and a date), and every set is
on the group's shelf, **"סטים של הקבוצה"**, from the moment it is created
(OD3). The questions still go to the group's single bank (decision 2): a set is
a view over bank questions.

## Status

| Slice | What | Flag | SQL | State |
|---|---|---|---|---|
| A | The generator: one create screen ("סט חדש") with the price on the button, the generating screen ("סט בהכנה"), the entry points, the fixes of the practice screens | `VITE_STUDY_MAKE` | none | Built (WP0-WP8): docs, bundle owner, shared planning and price, the server's `plan`, the flag and routes, the create and generating screens, the entry points and the fixes of the practice screens, and slice A's e2e (§14 steps 1-4, 12-13) |
| B | Sets and sharing: the shelf, the set page, set sessions `s=k.<set>`, group numbers, Today's row | `VITE_STUDY_SETS` | L 1 | Built (WP9-WP15): SQL section L 1 (part 10), the server's `create` with a set, the flag, routes and `lib/sets.ts`, the shelf, the set page and its numbers, set sessions, the entry points for sets, the e2e with two members and these docs. Yoad's steps: [`RELEASE-L1.md`](RELEASE-L1.md) |
| C | The notices `set_shared` and `set_solved` (WP17), with section R | (R's `VITE_STUDY_NOTIFY`) | L 1 (R 2 unchanged) | Built (WP17): in section L 1, through R's `notice_add`; the words in R's `notifyCopy.ts` |

Auto-keep (WP16) is wired with its switch off (OD15): after each check the
server stores as "ok", it calls `study_qset_autokeep` with its key (a label
draft, keyed by its picture, right after it is saved), and streams a `kept`
line for each draft it kept ([practice-2-api.md](practice-2-api.md)); the
writing phone shows those drafts kept at once, and "להתחיל לפתור" and the
author's keep at the end keep only what is left. While `qsets_auto_keep` is
off nothing changes; Yoad turns it on with one line ("The owner's snippets").
A refusal or a missing function is logged and the batch goes on.

**Auto-keep at release (Yoad, 8 Dec 2026):** new questions should be there
for practice right away, so `qsets_auto_keep` is turned on when package A
ships, without OD15's two weeks of measurement. OD15's model condition
stays: the solver's model must be the default, which it is while the switch
`routes` is off or the solver has no route of its own (`modelFor`; the
check is step 4 of [`smart.md`](smart.md)'s "Release", whose steps cover
packages A and B together). With every checked question kept, the note
under "להתחיל לפתור" says "השאלות שנבדקו כבר בבנק של הקבוצה" instead of
"…נכנסות לבנק של הקבוצה".

Not in this build: sheet sets
(WP18, with the exams design), server-driven writing and the `set_ready` push
(WP19, OD19), course sets (WP20, OD8), retiring the old generator (WP21, one
release after `MAKE`, OD22).

## Flags and switches

| Flag | Needs | Shows |
|---|---|---|
| `VITE_STUDY_MAKE` | `practice` | Slice A |
| `VITE_STUDY_SETS` | `make` | Slice B; `requiredSchema` gains `L: 1` |

Server switches (rows in `study_private.features`, from section L 1):
`questions_paid` (on; off stops every question-writing kind, OD14), `qsets`
(on; set features), `qsets_auto_keep` (created off, OD15; on at package
A's release, [`smart.md`](smart.md)'s "Release").

Server settings (Vercel): `STUDY_SETS_MONTHLY_USD`, the monthly line for sets
(default 12, OD12), the spend of kinds practice, solver, reword and style.
The daily limit is 5 new sets a member (`SETS_DAILY` in
`server/study/budget.ts`, the design's `POLICY.qsets.daily`, kept out of
`POLICY` so nothing can reserve a call as "qsets"; OD13).

## Release

Yoad's exact steps, the checks and the rollback are in
[`RELEASE-L1.md`](RELEASE-L1.md): run `supabase/parts/10.sql` (section L 1;
part 9, section R 2, must already be in), then `VITE_STUDY_MAKE=1` on
Production only and redeploy, then `VITE_STUDY_SETS=1` on Production only and
redeploy.

## The bundle (WP1)

The study entry chunk's limit is 410,000 B (notifications' OD2). This
design's static share of it is capped at **2,000 B**: bundle owner `QS` in
`tools/study-bundle.mjs`, which owns `src/study/features/qsets.tsx` (the slot:
`lazy()` stubs and flag conditions only, no Hebrew), the screens `MakeScreen`,
`MakeParts`, `MakeProgress`, `SetPage`, `SetsShelf`, `SetStats` and
`SetCard`, the libraries `make`, `setsCopy` and `sets`, and `styles/sets.css`.
`QS` keeps only its slot module in the entry chunk (`SLOT_ONLY`), and the
check fails when its share passes 2,000 B. The tool also turns on
`VITE_STUDY_MAKE` and `VITE_STUDY_SETS` with every other flag.

**7 Dec 2026, slice 2: this design's "6 kB" move is done** (WP1, before
slice 2's code; [`review.md`](review.md), "The bundle"). Rollup keeps a
module whole in the chunk of its first static importer, so code only lazy
screens use sat in the entry while the entry imported anything else from its
module. `src/study/lib/cards.ts` was split: the decks, pages, card states and
writes went to the new `lib/cardsData.ts` (types, `client`, `fail` and the
settings and counts the entry needs stayed), and `features/cards.tsx`'s two
rows, `CardsHubCard` and `ReviewHomeSetting`, went to the new
`components/CardsHome.tsx`; `shared/study/day.ts` left the entry with them.
The entry chunk went from **407,126 to 399,472 B** with every flag on and
from 406,216 to 398,562 B with every flag off (**−7,654 B** both ways; C's
share 15,699 → 5,263 B), so the plan cards (the optional third step) stayed
where they are. Nothing on the first screen loads later: every importer of
the moved code was already a lazy screen, or a module only lazy screens
import, and the e2e of cards, Today, the shell, devices, practice and the
plan passed unchanged. With slice 2 built the entry is 404,631 B (every flag
on, 5,369 B left) and 403,699 B (every flag off).

Measured on 26 Nov 2026 after the reviews' fixes: the entry chunk is
**403,227 B** with every flag on (6,773 B left) and 402,442 B with every
flag off. **The whole design's growth of the entry chunk is 2,829 B**
(400,398 → 403,227, minified), of which **QS's own share is 1,631 B** of
its 2,000 B cap. The rest is code of F's and Q's modules that every screen
loads: `?v=sets`, `k.` and the new steps in `route.ts`, the two flags in
`shared/study/flags.ts`, the lecture page's and the library chip's
conditions, the sign-in landing on a set's link (`StudyApp.tsx`) and one
line of `failText` (`sets_line`, which the older generator screens can now
meet). The set screens' own error words moved from `failText` to the lazy
`setsCopy.ts` (`setFail`), which took 452 B out of the entry chunk. The cap
as built measures QS's slot only (as the design's §10 and OD2 count it);
whether it should also count the design's lines in F's modules is the
owner's call (owner steps).

Measured on 26 Nov 2026 with WP14 (the entry points) and WP17 (the
notices, SQL and words only): the entry chunk is **403,679 B** with every
flag on (6,321 B left; +147 B: the personal code's sign-in landing on a
set's link, in `StudyApp.tsx`), QS's share still **1,631 B** of its 2,000
(the entry points are in lazy chunks: Today's rows read the shelf through a
dynamic import, the hub's list and "שלי"'s row are `SetsEntries.tsx`, the
lecture page's row is `MakeEntry.tsx`), and 402,894 B with every flag off.
The notices' words are R's `notifyCopy.ts`, which the bell's lazy inbox
loads.

Measured on 26 Nov 2026 with WP11-WP13 (the flag, the routes, the shelf,
the set page and set sessions): the entry chunk is **403,532 B** with every
flag on (6,468 B left; +1,152 B: `?v=sets` and `k.` in `route.ts`, the flag,
the help row's privacy line, and the slot's two new parts), QS's share
**1,631 B** of its 2,000 (the slot: `SetsRoute`, one `lazy()` stub for the
shelf and the set page together, `components/SetsScreen.tsx`, and
`SetJoinNote`, the condition for the line above Join, whose words load
lazily), and 402,747 B with every flag off. WP14's entry points have 369 B
of QS's cap left, so they must stay conditions and stubs.

Measured on 26 Nov 2026 with WP9-WP10 (section L and the server; no
client screen): the entry chunk is **402,380 B** with every flag on (7,620 B
left; +718 B: `failText`'s words for the set codes a member can meet, which
are F's and load with every screen), QS's share still **742 B**, and
401,615 B with every flag off.

Measured on 26 Nov 2026 with WP7 (the entry points and the fixes): the
entry chunk is **401,662 B** with every flag on (8,338 B left; +482 B: the
slot's lecture row wrapper, the library's "+ סט" chip in Q's slot and the
condition in the lecture page), QS's share **742 B** of its 2,000, and
400,897 B with every flag off. The Today card, the hub card, the fixes and
the row's words are in lazy chunks (TodayScreen, PracticeHome, the practice
screens, `MakeEntry`).

Measured on 26 Nov 2026 with WP4-WP6 (the flag, the routes, the slot and
the two screens): the entry chunk is **401,180 B** with every flag on (8,820
B left under the limit; +782 B), QS's share **291 B** of its 2,000 (the two
`lazy()` stubs), and 400,415 B with every flag off. Everything else of the
screens loads with them (MakeScreen, MakeParts, MakeProgress, make.ts,
setsCopy.ts, sets.css).

Measured on 26 Nov 2026, before any of the package's code (`npm run
test:bundle`, every flag on):

| | Bytes |
|---|---|
| The study entry chunk, every flag on | 400,398 |
| Left under the 410,000 B limit | 9,602 |
| The same with every flag off (`--flags off`) | 399,653 |
| `QS`'s share | 0 (no module yet; cap 2,000) |
| R's share (notifications, for comparison) | 747 (cap 1,200) |

The design's estimate of the package's entry code is about 1,900 B (the slot
about 900, and in F's modules `route.ts` about 600, `flags.ts` about 150,
`guideScreens.ts` about 100, the chip and card conditions about 150). Only the
slot counts toward `QS`'s cap; the rest is F's and counts toward the limit.
WP1's move of 6 kB of entry code to lazy chunks is not needed now (OD2): the
room left is enough for this wave's designs together (about 1.9 kB here, 1.5
notifications, 1 exams, 1 models).

## What a set costs (WP2)

**The price per question is not calibrated yet.** Until it is, every plan
uses **$0.04 a question** (OD11): `QUESTION_USD` in
`shared/study/practice2.ts`, read through `expectedQuestionUsd(model?)`. The
old constant, $0.025, was never checked against the ledger and is likely
about 45% low: a practice batch's token profile on `claude-opus-5-5` (8,000
cached tokens read, 4,000 in and 7,000 out) costs about $0.16 for 5 questions,
plus about $0.027 a solver call, so about $0.035-0.037 a question before
automatic rewrites. `expectedQuestionUsd(model)` scales the base by a
model's price for that same profile against `claude-opus-5-5` (once section Y
routes practice to another model).

| What | Cost at $0.04 a question |
|---|---|
| A 10-question set | ≈ $0.40 |
| + a stale lecture read (package B usually reads ahead) | + ≈ $0.10-0.24, once for the group |
| + an example read | + ≈ $0.01 |
| A 20-question set with a stale read | ≈ $1.00 (above $1: a confirmation, OD17) |

**Calibration (the owner, once, read-only).** In the Supabase SQL editor, on
production, after about a month of practice writing. It reads the ledger and
the drafts and changes nothing (checked on a local copy of the schema; it was
not run on production):

```sql
-- What a written question cost in the last 30 days: the writing calls
-- (practice), the blind solver (solver) and the members' rewrites (reword),
-- per question that reached a decision or is still waiting (a draft that a
-- rewrite replaced is not counted again: its rewrite is).
with spend as (
  select kind, count(*) as calls, sum(cost_usd) as usd
    from public.study_usage
   where kind in ('practice', 'solver', 'reword')
     and settled_at is not null
     and created_at >= now() - interval '30 days'
   group by kind
), made as (
  select count(*) filter (where status in ('kept', 'removed', 'rejected', 'pending')) as questions,
         count(*) filter (where status = 'kept') as kept,
         count(*) filter (where status in ('removed', 'rejected')) as dropped
    from public.study_question_drafts
   where created_at >= now() - interval '30 days'
)
select (select jsonb_object_agg(kind, jsonb_build_object('calls', calls, 'usd', round(usd, 2))) from spend) as by_kind,
       m.questions, m.kept, m.dropped,
       round((select sum(usd) from spend) / nullif(m.questions, 0), 4) as usd_per_question
  from made m;
```

`usd_per_question` is the base rate. It replaces `QUESTION_USD` (a
one-line change with its test) and is recorded here. Until then the base stays $0.04, which errs high. The old generator's
screens show the same $0.04 (its levels: ממוקד 12 ≈ $0.48, מלא 24 ≈ $0.96,
מקיף 40 ≈ $1.60). If design-models
moves the solver to Haiku (its O9), the rate falls to about $0.032.

## Planning (WP2, `shared/study/practice2.ts`)

- **Fresh first, always** (D5): the points no active bank question tests
  come first, after red flags (red flag → not covered → weight → the
  paragraphs' order). `planRequest({ …, covered })` takes the covered point
  ids (`plan` sends them, §"The server's plan").
- **Parts weighted by their uncovered points** (at least 1, so a covered part
  can still get a question when the size needs it): the custom level's share,
  and a level's share when it passes `REQUEST_MAX`. With no `covered`, every
  count is what it was.
- **`covers`** (`plan.parts[].covers`): the new points each part's questions
  are planned to cover; the custom level covers up to `CUSTOM_PER_POINT` (2)
  a question, so coverage comes from the plan, never one point a question.
- **`coverageAfter(points, covered, plan)`**: the preview's percentage of the
  lecture's points covered in the bank after the set ("אחרי הסט: {p}%
  מההרצאה מכוסה בבנק"), and whether the bank already covers everything
  ("הבנק כבר מכסה את כל ההרצאה"). It reads 100 only when every point is
  covered.
- **`styleCounts(plan)`**: how many items of each type a plan writes (the
  preview's tiles; the server's `plan.styles`).
- **A re-read part starts again at 0**: reading a part again gives its points
  new ids (the rows that were not kept are deleted, and
  `study_questions.points` has no foreign key), so its old questions no
  longer count as covering it. The create screen's help text says so (with
  the screens, WP4-WP5).

## The server's plan (WP3)

Action `plan` of op `questions` (`server/study/practice2.ts`) now:

- **plans fresh first, always** (D5): it reads the lecture's active bank
  questions (`bankCoverage`: not retired; a question hidden by two flags
  covers nothing) and plans with their points as `covered`, so
  `plan.parts[].covers` counts only new points. `create` plans the same way,
  so its batches are what `plan` showed;
- answers **`plan.styles`** (how many items of each type);
- with **`inputs: true`**, answers the planning inputs the create screen
  computes its preview from (D13: `plan` is called on open and when the
  lecture changes, never on a size or type change): the points (no text),
  `covered`, `active` (the 150 cap's count), `free`, the headroom to the 80%
  line and the member's 40% share, the per-question, read and style prices.
  Without `inputs` the answer is what it was (plus `styles` and the fresh
  `covers`), so the old screens pay for no extra reads.

`making`, `recent`, `headroom.line` and `dailyLeft` come from section L 1
(WP10 reads them in `planInputs` behind `schemaHas({ L: 1 })`):
`study_lecture_making`, `study_qsets_shelf` (the last 7 days, not hidden)
and `study_qset_room` (the sets line's spend this month and the sets the
member began today, since a member cannot read the ledger), with
`setsMonthlyCap()` (`STUDY_SETS_MONTHLY_USD`, default 12) and `SETS_DAILY`
(5) from `server/study/budget.ts`. Without L, or when a read fails, they are
`null`. The fields are in `practice-2-api.md` (`plan` → `inputs`).

## The flag, the routes and the words (WP4)

- **`flags.make`** = `practice && VITE_STUDY_MAKE` (`shared/study/flags.ts`).
  It needs no SQL section: the screens call practice 2.0's actions
  (`requiredSchema` is unchanged). Without it every route below is practice
  2.0's, so "flags off" is the app as it was (OD22 keeps the old screens one
  release).
- **Routes** (`src/study/lib/route.ts`): `?v=practice&x=new` may come
  without `l` (the screen opens on the last lecture the member marked read,
  else the newest written one, and writes it into the address), and with
  `from=m` (the member's open mistakes' parts prefilled). Both need
  `flags.make`; without it `allowed()` sends them to the hub or the
  lecture's old setup, with the usual line. A new step, **`x=review&r=`**,
  keeps the request's drafts one by one (practice 2.0's "הבנק נבנה" screen,
  with keep, reword and remove) reachable while `x=bank&r=` is "סט בהכנה".
  No tab changes (OD1).
- **`src/study/lib/make.ts`**: the sizes (5 · 10 · 20, 10 by default; "מספר
  אחר" 1-40), the device's memory of the last size and types
  (`study-make:<user>`; never the parts or the focus), the default lecture,
  the lecture sheet's grouping, the types a lecture offers, **the preview**
  (`previewOf`: the shared planner at the custom level, fresh first, so the
  phone shows the plan the server will make; the price is the planned
  questions weighted by type at `inputs.perQuestionUsd`, plus a stale read
  and an example's read), **what blocks the button** (`blockOf`: a summary
  still written, 150 questions, the 80% line, the 40% share, the sets line,
  the day's sets, a set too big for what is left with its $1.00 margin, no
  type, no material), the quiet lines (under $3 of headroom; 2 or fewer sets
  left today), the $1 confirmation (OD17), the keyboard rule and the
  generating screen's tiles. `make.test.ts` checks the preview against the
  server's `planRequest` for the same inputs.
- **`src/study/lib/setsCopy.ts`**: every string of the design's §6.1 except
  the notices (section R's `notifyCopy.ts`), imported only by the lazy
  screens. `setsCopy.test.ts` pins them and rejects second-person and
  gendered forms, model names and "נקודות".
- **`src/study/features/qsets.tsx`**: the slot, two `lazy()` stubs and no
  words (291 B of QS's 2,000). Package Q's slot (`features/practice.tsx`)
  routes `x=new` and `x=bank&r=` to them while the flag is on.

## The create screen, "סט חדש" (WP5)

`src/study/components/MakeScreen.tsx` and `MakeParts.tsx`
(`?v=practice&x=new[&l=…][&from=m]`). One screen, two decisions:

1. **The lecture**: one row with its hue, title and course, and "להחליף ‹",
   which opens **"בחירת הרצאה"** (`LectureSheet`: a search, the group's
   lectures by course as radios, each with its bank's size or "אין שאלות
   עדיין"; the kit's sheet, a 560 px dialog from 768 px).
2. **How many**: `5 · 10 · 20` (an `a-seg`; ←/→ on a computer).

Under them, **the preview** (`PreviewCard`), computed on the phone from one
free `plan` with `inputs: true`, asked on open and when the lecture changes,
never on a size or a type (D13): "10 שאלות · {lecture}", a small tile per
question coloured by type with the legend ("אמריקאית: 6 · מקרה: 2 ·
תמונה: 1"), "כל שאלה נבדקת לפני שהיא נכנסת לבנק", the coverage bar "אחרי הסט:
p% מההרצאה מכוסה בבנק" (or "הבנק כבר מכסה את כל ההרצאה"), "כולל קריאת
ההרצאה" when the points must be read first, and the bank line. **The price
is on the button**: "ליצור 10 שאלות · כ-$0.40". "בבנק יש N שאלות שעוד לא
נענו · לפתור בחינם ‹" (from 5) opens "סבב חדש". Everything else is closed
under **"עוד אפשרויות"** (its state remembered on the device): the level
(קלה · כמו במבחן · קשה), the types as one chip group ("ברירת מחדל" or
"מהפעם הקודמת" with "לחזור לברירת המחדל"; types the chosen parts cannot have
are hidden), the parts (names only), an example (paste or photograph, "לצלם
רק את השאלה, בלי שם או מספר זהות"; read later, as a phase), the focus (200
characters) and "מספר אחר (1–40)".

Whatever blocks the button says so in a callout with the way still open
(`blockOf`); a refusal of `create` maps to the same words (`blockOfCode`).
Offline the preview says "אין חיבור כרגע. המסך יתעדכן כשהחיבור יחזור."
and the button waits; a first load that fails shows "המסך לא נטען…" with
"לנסות שוב". A set above $1 asks first ("סט גדול · כ-$1.10 מתקציב
הקבוצה"). At L (≥ 1024 px) the screen has two columns inside
`--measure-wide`: the choices at the start, the preview sticky at the end
with the button inside it, and no bottom bar. The keyboard: ←/→ change the
size (← is bigger, right to left), Enter creates from the page's body or the
button, and nothing happens while a field has focus.

In slice A the preview's group line is "השאלות נכנסות לבנק של הקבוצה" (there
are no sets yet); slice B replaces it with "הסט ישותף עם הקבוצה".

## The generating screen, "סט בהכנה" (WP6)

`src/study/components/MakeProgress.tsx`.

- **Phase 0** (`MakeJob`): when the lecture's points must be read first, or
  an example was given, "ליצור" opens this screen before any request
  exists. It reads the points with the existing stream, once for the group
  ("קוראים את ההרצאה · כ-2 דקות, פעם אחת לכל הקבוצה"; another phone's read is
  waited for), then the example with action `style` ("קוראים את הדוגמה…";
  a failed or refused read says "הדוגמה לא נקראה, אז השאלות נכתבות בסגנון
  הרגיל." and the set is written in the usual style, D4), then creates the
  request and replaces itself with the second part. A refusal there (a
  budget line, a part that could not be read) is said in words, with
  "לנסות שוב".
- **The set being written** (`?v=practice&l=…&x=bank&r=<request>`): a ring
  and one line ("6 מוכנות · עוד 4 בדרך"), the callout "היצירה רצה מהמכשיר
  הזה…" while this phone writes (until server-driven writing, OD19), and
  **"להתחיל לפתור (k)"** as soon as one question is ready: one tap keeps the
  checked questions (the existing keep-all, D3; with auto-keep on, only
  those the server has not kept already) and
  starts a round of the lecture's new questions in the request's parts.
  "פרטים" (open from 1024 px) has a tile per question (בדרך · מוכנה · לא
  יצאה, each with its word for screen readers), the ready ones (type, a
  one-line stem, "שקף N") and "לעבור על השאלות אחת-אחת ‹" (`x=review`).
- **States**: a batch that failed: "N שאלות לא יצאו" with "לנסות שוב"; a
  budget line reached in the middle: "הסט נעצר כי התקציב נגמר · k שאלות
  מוכנות" and the line's own words, never "לנסות שוב"; nobody writing any
  more (a closed phone): "היצירה נעצרה באמצע" with "להמשיך ליצור" (and "העלות
  נרשמת על מי שממשיכים" for another member, OD16); offline: "אין חיבור. מה
  שכבר נטען נשאר כאן." with the tiles kept, and the set goes on when the
  connection is back (the phone that was writing it writes on by itself:
  a part the connection cut is written again). The screen follows Realtime and reads again every
  10 s. Its live region says the first ready question, each quarter and
  the end.

## The entry points and the fixes (WP7)

Every entry point says **"סט חדש"** (design §5.1), each only with `flags.make`
(without it every screen below is as it was):

| Place | What |
|---|---|
| Today (`TodayScreen`) | The card **"תרגול"** replaces the ghost "תרגול חופשי". With an empty queue the free primary in the bar is **"תרגול מהבנק"** (the hub's lectures: the glossary's name for practising from the bank) and the card holds "סט חדש" (secondary); with a queue the card is two quiet links, "סט חדש ‹" and "תרגול מהבנק ‹", so the queue keeps the screen's one primary. "סט חדש" opens the create screen without a lecture, which prefills the last one read: Today → a set is 2 taps (סט חדש → ליצור). The day's end in the session says "תרגול מהבנק" too |
| The library (`usePracticeChip`, Q's slot) | **"+ סט"** (named "סט חדש" for screen readers) beside "N שאלות" on every lecture whose summary is ready, also with no questions; it opens `?v=practice&l=…&x=new` |
| The lecture page (`LectureView`) | Under the summary, "סיימת לקרוא? לתרגל את ההרצאה" becomes one row (a group named "אחרי הקריאה"): **"סט חדש"** and the lecture's practice, **"לפתור"** once the lecture has a bank ("תרגול על ההרצאה" before). The row is `components/MakeEntry.tsx`, a lazy part of the slot with its own boundary (`MakeLectureRow`): the entry chunk holds only the condition |
| The hub (`PracticeHome`) | The **"סט חדש"** card first ("שאלות חדשות על הרצאה, וכל אחת נבדקת לפני שהיא נכנסת לבנק"), then the lectures under **"תרגול מהבנק"** with "סט חדש" where a lecture has no questions (was "יצירה"), and the group quiz last |
| A lecture's practice (`LecturePractice`) | "שאלות חדשות" → **"סט חדש"**; the card of an open request says "סט בהכנה" (or "הסט מוכן" once only decisions wait) with "לפתוח את הסט" |

Design §5.1's other rows wait for slice B: Today's "לפתור סט חדש" and
"סטים חדשים בקבוצה", the resume row, the hub's and the lecture page's sets,
and the mistakes end's paid secondary.

The fixes of the practice screens (§5.11), each with `flags.make`:

- **"סבב חדש"** (`PracticeRound`): the sources in one person, "שלא עניתי ·
  שטעיתי · שסימנתי לבדיקה · הכול" (a flag is "סימנתי לבדיקה", never a
  bookmark); the size "הכול (n)", shown only when the bank's count differs
  from 5 and 10 (it read "10 · הכול" beside "10").
- **The question at 390 px** (`PracticeSession`, `PracticeQuestion`): the
  session measures the bottom bar (and the tab bar under it) into
  `--pq-foot-h` on a layout effect, so the bet card's
  `scroll-margin-bottom` (the bar plus 16 px) is right in the frame where a
  pick scrolls it into view (`reveal()`); while an option is picked and no
  bet, the bar says **"קודם לסמן כמה בטוחים"** above "לבדוק" (its
  `aria-describedby`). "לפי ש׳ 12" → "לפי שקף 12".
- **"שאלה משלי"** (`ExtrasCard`): no "רק לך" chip (the question goes to
  everyone's bank); the heading's line reads "נכנסת לבנק של הקבוצה בלי שם".
- **The review's verdict** (`PracticeBank`, `x=review`): "בבדיקה, Claude
  ענה אחרת מהמפתח" → "הבדיקה ענתה אחרת מהמפתח" (no model's name in member
  copy); its slide tag "ש׳ 12" → "שקף 12".
- **"ש׳" in lists**: "שקף 12" in the review, the blank tables' rows and the
  question's line; the generating screen's list already said "שקף N".
- **A lecture without a table** shows no "טבלה ריקה" card (it was a dashed
  "אין טבלה למילוי" on every visit), and the group's other tables are not
  read for it.

Help gains the row **"סט חדש"** (`helpCopy.ts`, with the flag): where it is,
the two choices, what the preview shows before paying, the check before the
bank, starting while the rest is written, and that a re-read part's
coverage starts again at 0.

## The e2e (WP5-WP8)

`e2e/study/sets.cjs` with the flag set **`pm`** (`notify` with
`VITE_STUDY_MAKE`; `ps` adds `VITE_STUDY_SETS` for slice B; both in
`e2e/study/mock.cjs`'s `flagSetOf` and `SQL_SETS`) covers the design's §14
steps 1-4 and 12: the lecture page to "ליצור" in two interactions, with no
price on the button (amounts are only in ״שלי״), the read as a phase, the three tile states, a failed
batch and "לנסות שוב", "להתחיל לפתור" keeping and starting, a budget stop, a
failed example read, offline on both screens, and at 1280 px the keyboard,
the sticky preview and the 560 px sheet; each screen in light and dark
through `a11y.cjs`. WP7-WP8 added (step 1 now starts on the lecture page's
row): the library's "+ סט" on both lectures (a second, synthetic lecture with
no table and no questions), the hub's order, Today's card and "תרגול מהבנק"
with an empty queue and its way to the create screen with a lecture
prefilled, the lecture page's row, no "טבלה ריקה" card without a table, the
question at 390 px (the note above "לבדוק", the bet card above the bar),
"סבב חדש"'s words, "שאלה משלי", the review's verdict and "שקף N"; and step
13: the four tabs at 1280 px, and no horizontal scroll at 320×568 on the
create screen (with "עוד אפשרויות" open), the hub, Today and "סבב חדש". The
mock loads Today's plugin (`mocks/today.cjs`) beside practice's; slice A
needs no plugin of its own (`mocks/sets.cjs` comes with slice B's RPCs). The mock's action `plan` answers `inputs` (steered by
`db.practice.inputs`), and `db.practice.styleFail` refuses an example's read.
The build for it: every s2 flag with `VITE_STUDY_INSTALL`, `VITE_STUDY_NOTIFY`,
`VITE_STUDY_MAKE` and `VITE_STUDY_SETS`.

## SQL section L 1 (WP9)

`supabase/study-schema.sql`, after section R; **part 10** of
`supabase/parts` (62 KB; with I and R, part 9 would have been 177 KB, over
the SQL editor's 170 KB, so `tools/sql-parts.mjs` now cuts 10 parts and L
starts the last one; Y and O will follow L there). Registry `L: 1`.

**Tables.** `study_qsets` (kind `lecture`, and the seams `course` and
`sheet`; title, lecture, `want`, `options` with only level, difficulty,
types and parts, never a focus or points; state `reading`, `making` or
`ready`; `notified_at`; author; a soft delete), `study_qset_requests`,
`study_qset_items` (`pos` 1-200, `auto_kept_at`), `study_qset_attempts` (a
score per solve), `study_qset_marks` (seen, hidden for oneself),
`study_qset_prefs` (OD7's names choice, L's own) and one column on Q's
`study_answers`: `set_attempt`. Members read their group's live sets and
their items; attempts, marks and prefs are each member's own; nobody
writes a table directly. Realtime carries `study_qsets` and
`study_qset_items` only.

**The op's RPCs** (the server key and the member's token):
`study_qset_begin` (the switches `qsets` and `questions_paid` → `off`; the
member's sets today, Israel time, deleted ones included → `daily_limit`;
the group's practice, solver, reword and style spend this month →
`sets_line`; under the lecture's round lock, an open set on the lecture
answered as `{open: {set_id, author_name, made, want, state, mine}}`
unless forced; "open" is a set read in the last 10 minutes, written in the
last 30, or begun in the last 2 and not yet attached), `study_qset_attach`
(Q's `study_request_create` under the same lock, the author only, once),
`study_qset_abandon` (a set with no request and no questions goes),
`study_qset_style` (the example's signature while the set reads) and
`study_qset_autokeep` (nothing while `qsets_auto_keep` is off; else the
round lock before each draft row, as keep, only drafts the solver passed,
a staged case only when every step passed, never past 150).

**The member's RPCs:** `study_qsets_shelf`, `study_qset_open`,
`study_qset_progress` (state, made, size, failed, unchecked, paused),
`study_lecture_making`, `study_qset_room`, `study_qset_rename` (the author),
`study_qset_delete` (the author or the group's creator, soft),
`study_qset_hide`, `study_qset_seen`, `study_qset_attempt_start` (the
open attempt of the last 12 hours, or a new one), `study_qset_answer` and
`study_qset_answer_seq` (Q's and X's answer, then the attempt stamped on
the row that call added), `study_qset_attempt_finish` (the first answer per
question; an attempt with no answer is dropped), `study_qset_stats` and
`study_qset_names_pref`.

**Group numbers** (`study_qset_stats`, OD5): `solvers` and the caller's
`mine` always; `avg` (the share right over every finisher's first attempt)
and `per_q` (bands 1-3 over the others only, a band only where 3 others
answered) only when at least `pulse_floor()` (3) other members finished;
`names` only of those who chose it, never with a score; no best score.

**The trigger** `study_qset_items_from_bank` (after insert on
`study_questions` with a request): a kept question of a set's request
joins the set at the next place, whichever path kept it. It locks only the
set row, after the keep's round lock and draft row, and its body never
fails the keep (a warning, and the set misses that question; rollback in
the snippets below).

**Paused** (computed): a set being written whose newest pending or writing
batch has not moved for 6 minutes, or a set reading its lecture for 6
minutes. **Ready**: a set whose request has no batch pending or writing
(refreshed by progress, the set page and the shelf); the first time it is
ready with a question, `set_shared` goes out once through
`study_private.notice_set_shared` (WP17, below), and `notified_at` is
stamped either way, so R installed later never announces old sets. A
non-author's first finished attempt adds `set_solved` for the author
(WP17).

**Switches and `kind_on`:** `qsets` (on), `qsets_auto_keep` (off),
`questions_paid` (on): `kind_on` maps practice, solver, reword, style,
points and bank to it, with the same text in section F (a unit test
compares them). **Nightly** `study-qsets-clean` (03:29): sets left reading
for a day, unfinished attempts after a year, marks of deleted sets, sets
deleted 30 days ago that nobody solved.

**Seams:** `study_private.qset_of_request` (for a later "questions ready"
notice to skip a set's request; R has none today), `qset_for_similar`, `qset_add_items` and
`qset_similar_done` (the exams design's sheet sets, O 2). Nothing of the
exams or models designs is built.

**Tests:** `supabase/tests/study.sql` block L (70 checks, `LS1`-`LS15`, and
WP16's `LS12d`-`LS12g`: auto-keep as the op calls it, right after each
check, a staged case from its last step, keep-all after it), fresh, in
parts and over the schema of `baed964`;
`supabase/tests/qsets-concurrency.sh` (keep all against auto-keep on one
request, 50 rounds, no deadlock and no double keep; two begins on one
lecture at once, 10 rounds, one set); `server/study/sqlParts.test.ts` (10
parts, each at most 170 KB, F's and L's `kind_on` the same);
`e2e/study/schema-dump.json` regenerated by `npm run test:contract`.

## The server's "create" with a set (WP10)

`server/study/practice2.ts`, action `create` of op `questions`, documented
in [`practice-2-api.md`](practice-2-api.md) ("A practice set"):

- **Without `set`**, exactly the old path: no RPC of section L (D12; a test
  checks it with L installed).
- **With `set`** (503 `schema` before L 1): each line a set may not cross,
  402 in the create screen's order (`reserve`, `member_share`, `sets_line`,
  `daily_limit`, `too_big` under the expected cost plus $1.00), then
  `study_qset_begin` with `p_daily` 5 (`SETS_DAILY`) and `p_line`
  `setsMonthlyCap()`; 409 `already making` with the open set unless
  `force`; 402 `off`.
- **A phase:** stale points (instead of 409 `points stale`) or `set.phase:
  "style"` answer `{ set: { id, state: "reading" }, phase }`; the phone reads
  them, then calls again with `set.id`, which plans and attaches. Action
  `style` with `setId` keeps the signature on the set; a second call with
  another style is 400 `bad style`.
- **The request:** `study_qset_attach`; a refusal there abandons the set and
  keeps Q's code. The answer adds `set: { id, state: "making" }`.
- **The title:** the member's, or "{lecture} · {n} שאלות" cut to 80
  characters.
- `POLICY` is unchanged: the daily limit stays `SETS_DAILY` outside it (WP3:
  `POLICY` holds ledger kinds, and nothing reserves a call as "qsets").

## The flag, the routes and the set's data on the phone (WP11)

- **`flags.sets`** = `practice && VITE_STUDY_MAKE && VITE_STUDY_SETS`
  (`shared/study/flags.ts`); `requiredSchema` gains `L: 1`, so
  `/api/study/health` asks section L 1 of the database with the flag.
- **Routes** (`src/study/lib/route.ts`): `?v=sets` is the group's shelf
  (`l`: the sets on a lecture), `?v=sets&k=<set>` a set (being made, then
  its page), `?v=practice&s=k.<set>` solving it (`k.` is a keyed session
  key, an id). Without the flag `allowed()` sends all three to the practice
  hub (or the lecture's practice) with the usual line. No tab of its own
  (OD1): the shelf belongs where the hub does ("היום" with Today), a set's
  page has a back arrow ("→ סטים של הקבוצה"). A round of the set, and its
  `km.` round, say "→ לסט": Back goes to the set's page (`screenKey` keeps
  `?v=sets&k=` apart as "set"); a round started from a card on the shelf
  still says "→ סטים של הקבוצה".
- **`practiceSession.ts`**: the scope `{ kind: "set", set }`, recorded as a
  lecture's answers; its queue is the set's questions in the set's order,
  every one whatever `n` (no tiers); the session keeps its `attempt`; and
  `appendQueue` adds questions that became ready while solving at the end
  of the round, each with its own showing's order and clock, never twice.
  `r.` stays "another wording", and exams' `d.` is untouched.
- **Answers** (`lib/practice.ts`, `lib/answering.ts`): inside an attempt a
  one-answer question goes through `study_qset_answer` and a set question
  (tf, match, order) through `study_qset_answer_seq`, with `p_attempt`;
  otherwise Q's and X's functions as before.
- **`lib/sets.ts`**: section L's member RPCs (`shelf`, `openSet`,
  `setProgress`, `setStats`, `markSeen`, `hideSet`, `deleteSet`,
  `renameSet`, `attemptStart`, `attemptFinish`, `setNamesPref`, and the
  reads of `study_qset_requests` and the member's own `study_qset_prefs`),
  Realtime on `study_qsets` and `study_qset_items`, and the pure rules:
  the shelf's grouping, "paused" as L computes it, the average as "x/n"
  (one decimal), a band's words, a set's date ("היום 14:20", "אתמול",
  "12.11") and the share link (`?v=sets&k=`, text without a title or a
  lecture). Tests: `sets.test.ts`, `practiceSession.test.ts`,
  `route.test.ts`.

## The shelf, the set page and the group's numbers (WP12)

- **"סטים של הקבוצה"** (`SetsShelf.tsx`, `?v=sets[&l=]`): the sets a member
  has not opened first ("חדשים", with "חדש"), then by lecture (the lecture
  with the latest activity first), each a card (`SetCard.tsx`: the lecture
  with its hue, "10 שאלות · מאת שוהם · היום 14:20", "פותרים: 3 · שלי: עוד
  לא" or "בהכנה 6/10", "לפתור"); hidden sets fold at the end ("הוסתרו (n)",
  each with "להחזיר"); the filter "שלי" only above 20 sets; live. Empty:
  "עוד אין סטים בקבוצה · סט חדש ‹". Offline, what is loaded stays.
- **A set** (`SetPage.tsx`, `?v=sets&k=`): while it is made, or while checked
  questions still wait for "להתחיל לפתור" (auto-keep off; on, the server
  keeps each one the check passed as it is written, so a set still being
  made can be solved from its first kept question), the
  generating screen for the set's request (`MakeProgress` with `set`:
  "להתחיל לפתור" solves the set, Back goes to the shelf, another member's
  screen says "מאת {name}"). Then its page: the title, the author's avatar
  and "מאת {name} · {when}", the lecture and size, the group's numbers,
  "לעבור על השאלות (n)" (the stems, one line each), "{n} שאלות לא נבדקו ·
  לאשר או להסיר" (practice 2.0's review of the request), "איך" (the same
  choice as "סבב חדש", remembered on the device) and at the bottom "לפתור"
  and "לשלוח קישור" (the share sheet with "סט תרגול בתמצית · 10 שאלות
  {url}", else the clipboard: "הקישור הועתק"). The menu (⋯): "לשנות שם"
  (the author), "להסתיר אצלי" / "להחזיר" (anyone), "למחוק את הסט" (the
  author or the group's creator, with "למחוק את הסט? השאלות נשארות בבנק של
  הקבוצה."). Opening it clears "חדש". A deleted set: "הסט לא נמצא. אולי
  נמחק.".
- **The group's numbers** (`SetStats.tsx`, OD5): "פותרים: k" and "שלי: r/n"
  (a meter in the member's lane) always; "ממוצע הקבוצה x/n" and "התוצאות לפי
  שאלה" (רובם צדקו · חלקם צדקו · רובם טעו, "קשה לקבוצה" on the
  lowest band) only when at least 3 other members finished, as the server
  sends them; otherwise "הממוצע והתוצאות לפי שאלה יופיעו כשלפחות 3
  אחרים בקבוצה יפתרו את הסט.". No best score. "מי פתרו: …" only of members who chose it, never
  with a score.
- **"ליצור" with the flag**: `create` carries `set: { want }` (and `force`
  for a second set), and "ליצור" opens the set's page; when the lecture
  must be read first, the generating screen reads it and then creates the
  set (so a set is never left "reading" by this phone). A 409 "already
  making" shows the open set ("יש סט בהכנה על ההרצאה · מאת שוהם · 6/10")
  with "לפתוח את הסט" and "ליצור סט נוסף בכל זאת" (OD20). The preview says
  "הסט ישותף עם הקבוצה" ("…כמו כל סט, בלי לציין שהוא על טעויות" from the
  mistakes).
- **A set's link opened signed out** (`SetJoinNote.tsx`, through the slot):
  above Join, "הסט נמצא בקבוצה. מי שכבר בקבוצה נכנסים כאן עם הקוד האישי,
  או פותחים את תמצית מהאייקון ועוברים ל״סטים של הקבוצה״."; the address keeps `k`.
- **Privacy** (help's "סט חדש" row, with the flag): a set and its
  questions are visible to the whole group with the author's name; answers
  and scores stay private.

## Solving a set (WP13)

`PracticeSession.tsx` with `s=k.<set>`:

- The set's questions in its order; the round begins an attempt
  (`study_qset_attempt_start`: the member's open one of the last 12 hours,
  or a new one) and every answer carries it. An attempt that ended
  elsewhere is replaced once, and the answer is sent again.
- While the set is still being made, the screen asks
  `study_qset_progress` every 10 s: questions kept since join the end of
  the round ("נוספו n שאלות לסט"); checked ones not yet in the bank are
  offered once per count ("n שאלות חדשות מוכנות", with the button
  "להוסיף לסט", which runs the existing keep-all and adds them).
- **The round's end** (§5.10): the attempt is finished once (scored on the
  first answer per question), "רק לך" beside the score, the group's
  numbers (compact: no bands), the name opt-in asked once, at the member's
  first finished set ("להציג את השם שלי ברשימת מי פתרו": "להציג" · "לא
  עכשיו"), "לחזור על הטעויות" as the free primary (then "סבב נוסף", which
  begins a new attempt; the group counts the first), "שאלות חדשות על
  הטעויות ‹" (the create screen from the mistakes, whose button carries the
  price) and "לשלוח קישור ‹".
- `PracticeRound.tsx`: its "איך" is now `HowChoice`, which the set's page
  offers before "לפתור".

**e2e** (`e2e/study/sets-b.cjs`, flag set `ps`, two members, with
`mocks/sets.cjs`: section L's member RPCs in memory, and the practice
mock's hooks for `create` with a set, its 409, L's trigger on keep and the
answers' wrappers): create → the set's page as "סט בהכנה" → "להתחיל לפתור"
→ every answer through `study_qset_answer` with the attempt → the round's
end ("רק לך", "פותרים: 1", the floor's line, the opt-in, "לחזור על
הטעויות") → the second member's shelf ("חדשים", "מאת שוהם"), the set's
page and menu (no delete), hide and "להחזיר" → with 3 more finishers the
average and the bands → the link signed out → D6's callout, "לפתוח את
הסט" with "מאת שוהם" → the author renames and deletes. WP14-WP15 add Today's rows, the hub's and
the lecture page's sets, the mistakes end's paid secondary on "הטעויות
שלי", the `show_name` row in "שלי", and the e2e of those, of a paused set
and of the sign-in that lands on the set (below).

## The entry points for sets (WP14)

Each only with `VITE_STUDY_SETS` (design §5.1); without it every screen is
slice A's:

| Place | What |
|---|---|
| Today (`TodayScreen`) | In the card "תרגול", **one row "סטים חדשים בקבוצה (n) ‹"** (to the shelf) while sets someone else made are unopened and not hidden. With an empty queue the bar's free primary is **"לפתור סט חדש"** (the newest ready set someone else made that the member has not solved; one tap starts it), and "תרגול מהבנק ‹" moves into the card as a link; with no such set the primary stays "תרגול מהבנק". For each of the member's own sets paused in the middle, a row **"הסט {lecture} נעצר באמצע · להמשיך ליצור ‹"** (to the set). One read of the shelf's 6 newest (`study_qsets_shelf`, `lib/sets.ts` `entriesOf`), loaded lazily with its words; offline, nothing |
| The hub (`PracticeHome`) | After the "סט חדש" card, **"סטים של הקבוצה"**: the 3 newest sets the member did not hide, in a vertical list of set cards, and **"לכל הסטים ‹"**; nothing while the group has no set. Live (`SetsEntries.tsx` `HubSets`, its own boundary) |
| The lecture page (`MakeEntry`) | The row after reading gains **"סטים על ההרצאה (n) ‹"** (`?v=sets&l=`) once the lecture has sets, and, while a set is being made on it, D6's line **"יש סט בהכנה על ההרצאה · מאת {name} · k/n"** with **"לפתוח את הסט ‹"** (`study_lecture_making`) |
| The mistakes' end | At a set's end and at "הטעויות שלי"'s end (`s=m`, `s=m.<lecture>`), the free primary is **"לחזור על הטעויות"** and the paid secondary **"שאלות חדשות על הטעויות · כ-$0.40 ‹"** opens "סט חדש" on the lecture that holds most of the round's questions (`?v=practice&l=…&x=new&from=m`: the parts prefilled, never the points; "הסט ישותף עם הקבוצה כמו כל סט, בלי לציין שהוא על טעויות"). The price is the default size (10) at the planning rate ($0.04), without a stale read; the create screen shows the exact one. "רק הטעויות מהסבב" is not offered at "הטעויות שלי"'s end (going over the mistakes is the same round) |
| "שלי" (`Me`) | **"להציג את השם שלי ברשימת מי פתרו"** ("בסטים של הקבוצה: רק השם, בלי ציון"), OD7's choice after it was asked once at the first finished set (`SetsEntries.tsx` `MeNamesRow`, `study_qset_names_pref`) |
| A set's link, signed out | After the personal code's sign-in on `?v=sets&k=`, the app lands on that set (`StudyApp.tsx`), not on Today |

Not built: the Progress screen's paid secondary (the design's "and
Progress"): its danger list's primary is "לתרגל את מה שחוזר היום", and the
mistakes' end covers the path.

## The notices (WP17)

Section L 1 wires its two notices into section R without changing R's SQL
(R stays at 2, and the app's `requiredSchema` for notifications is
unchanged):

- **`set_shared`** (R's registry already reserved it: `mine`, 7 days,
  pushed): `study_private.notice_set_shared`, called once when a set is
  first ready with a question (`qset_announce`, `notified_at`). The group
  but the author gets **one row a member a day** (dedupe
  `qsets:<group>:<Israel date>`); a second set that day adds to the unseen
  row's count, its route becomes the shelf and its args are emptied (no
  lecture lingers in it). **At most one set_shared push a member a day
  (OD10):** once one went out today, a new or coalesced row stays in the
  inbox (its outbox row `sent` again, or `capped`). R's quiet hours, its
  6-a-day cap for "בשבילך", the switch `notify` and the member's settings
  apply as to any notice; "בשבילך" is on by default. `obj` is `qsets`:
  opening the shelf (`?v=sets`) sees it.
- **`set_solved`** (registered by L: `inapp`, 30 days, never pushed): the
  first finished attempt of someone other than the author adds or counts
  one row for the author (dedupe `qset_solved:<set>`, `obj` `qset:<set>`:
  opening the set's page sees it).
- **Words** (`shared/study/notifyCopy.ts`, R's one table): the lock screen
  says "סט תרגול חדש בקבוצה" or "{n} סטים חדשים בקבוצה" with "אפשר לפתור
  מ״סטים של הקבוצה״", **never the lecture or the author's name**; the inbox
  says "{lecture} · {k} שאלות · מאת {name}" for one set and the shelf for
  several; "הסט ״{title}״ נפתר פעם אחת" / "נפתר {k} פעמים" with "אפשר
  לראות את המספרים של הקבוצה". A push's link is the set (`/?v=sets&k=`) or
  the shelf (`notifyRoute.ts` knows `sets`).
- **No `questions_ready` skip is needed:** R sends nothing for questions
  being written (notifications' OD21), so a set's author never gets two
  notices for one set. `study_private.qset_of_request` stays as the seam
  for a later notice of that kind.
- Not built: `set_ready` (with server-driven writing, OD19).

Tests: `supabase/tests/study.sql` LS7d-LS7g (the rows, once, the
coalescing, no second push that day, `p_to`) and LS11 (`set_solved`);
`notifyCopy.test.ts` and `notifyRoute.test.ts`; the e2e below.

## The e2e of slice B and C (WP15)

Flag set **`ps`** (`notify` with `VITE_STUDY_MAKE` and `VITE_STUDY_SETS`;
`mock.cjs`'s `flagSetOf` and `SQL_SETS` have `pm` and `ps`), two members,
שוהם and נועה, synthetic Hebrew only, screenshots outside the repo:

- `e2e/study/sets-b.cjs` (WP12-WP13): create → the set's page → solving
  with an attempt → the round's end; the shelf, hide and "להחזיר", the
  group's numbers from 3 other finishers, the link signed out, D6, rename
  and delete; then WP16 with the switch on (the practice mock's
  `autoKeep`): a second set whose checked questions the server keeps while
  the rest waits to be written ("kept" lines, `auto_kept_at`, a rewrite
  too), נועה's shelf with "לפתור" on the set still "בהכנה", her "להתחיל
  לפתור (k)" keeping only the draft the solver could not run on, an answer
  in the set while it is made, and the end with every question once, the
  author's phone with nothing to keep and no error.
- `e2e/study/sets-entries.cjs` (WP14, WP15, WP17): the §4 tap counts below,
  Today's row and primary (step 6), the inbox's set_shared and set_solved,
  both mistakes' ends (step 10), the hub's list, the lecture page's row and
  D6's line, a paused set on Today and for another member (step 9), "שלי"'s
  names row, the caps (step 11: the 80% line, the 40% share, the sets line,
  the day's sets) and a set's link in a fresh browser through the personal
  code to the same set (step 7).
- The mocks: `mocks/sets.cjs` adds set_shared and set_solved to the
  notifications' mock (`mocks/notify.cjs`) as section L does.

**§4's tap counts, measured** (`sets-entries.cjs`, 26 Nov 2026):

| Path | Design | Measured |
|---|---|---|
| The lecture page with no questions → the first question on screen | 3 | **3** (סט חדש → ליצור → להתחיל לפתור) |
| Today → a new set, the lecture prefilled | 2 | **2** (סט חדש → ליצור) |
| Made → visible to the group | 0 | **0** (Today's row and the inbox, with no step) |
| Another member: Today's row → solving the new set | 3 | **3** (the row → the set → לפתור); 1 with Today's primary "לפתור סט חדש" on an empty queue |

Also run with these builds: `sets.cjs` (`pm`), `notify.cjs`,
`notify-push.cjs`, `notify-asks.cjs`, `shell.cjs`, `wide.cjs` and
`small-phones.cjs` on the `ps` build with the flag set `notify`,
`notify.cjs` on a build without MAKE and SETS, `today.cjs`, `progress.cjs`
and `code.cjs` with `ps`, and `practice.cjs` (the old flow). Until the
reviews' fixes `qtypes.cjs` failed on every build with MAKE on (its step 1
waited for the old screen's chips); it now takes the flag sets `pm` and `ps`
and walks "סט חדש" (the types under "עוד אפשרויות", "ליצור", the drafts one
by one at `x=review` while the set is still written), and passes with `ps`
and `pm` (the final run's logs and summary are listed in the build's
report).

After the reviews' fixes the author's own device keeps a set's checked
questions when its writing ends (see "The reviews' fixes" below), so the
first path's third tap is the set page's "לפתור" (or "להתחיל לפתור" when it
is tapped before the end): still **3**. "Made → visible to the group" is
**0** whether the author stays or not: when the author stays, the set is
kept, filled and announced; when the author leaves first, the shelf shows it
as "מוכן לפתרון" with "לפתור" (any member's "להתחיל לפתור" keeps it).

## The owner's snippets (from section L 1)

To be run in the Supabase SQL editor once part 10 (section L) is installed
(each was run on a local copy of the schema; none on production):

```sql
-- Stop all question spending now (no redeploy):
update study_private.features set enabled = false, changed_at = now() where name = 'questions_paid';
-- Turn set features off (the shelf empties; questions stay):
update study_private.features set enabled = false, changed_at = now() where name = 'qsets';
-- Auto-keep on (at package A's release, after smart.md's check of the solver's model):
update study_private.features set enabled = true, changed_at = now() where name = 'qsets_auto_keep';
-- Auto-keep off again (drafts wait for a member's keep, as before):
update study_private.features set enabled = false, changed_at = now() where name = 'qsets_auto_keep';
-- What the month spent by kind (read before changing the sets line):
select kind, round(sum(cost_usd), 2) from public.study_usage
 where created_at >= date_trunc('month', now()) group by 1 order by 2 desc;
-- Retire auto-kept questions of one set, or since a date:
update public.study_questions q set retired_at = now()
 where q.retired_at is null and q.id in (select i.question_id from public.study_qset_items i
       where i.auto_kept_at is not null and (i.set_id = '<set>' or i.auto_kept_at >= '<date>'));
-- Full rollback of L's trigger (sets stop filling; nothing else changes):
alter table public.study_questions disable trigger study_qset_items_from_bank;
-- New sets stay in the inbox but are never pushed (set_shared; undo: push = true).
-- Run it again after any later re-run of part 9: R's kind registry insert
-- sets push back to true (on conflict ... push = excluded.push).
update study_private.notice_kinds set push = false where kind = 'set_shared';
-- What the group heard about sets in the last day (read-only):
select kind, count(*) as rows, sum(count) as events from public.study_notices
 where kind in ('set_shared', 'set_solved') and created_at >= now() - interval '1 day' group by 1;
```

**Weekly check** (read-only): sets made and their writing cost per week. The
writing calls (`practice`) and a batch's blind solver use the batch id as
their ledger `ref`; a member's rewrite (`reword`) and its solver use the
draft id, so both joins are needed:

```sql
with refs as (
  select r.set_id, qb.id::text as ref
    from public.study_qset_requests r
    join public.study_question_batches qb on qb.request_id = r.request_id
  union all
  select r.set_id, d.id::text
    from public.study_qset_requests r
    join public.study_question_drafts d on d.request_id = r.request_id
)
select date_trunc('week', s.created_at) as wk, count(distinct s.id) as sets,
       round(sum(u.cost_usd) filter (where u.kind = 'practice'), 2) as writing_usd,
       round(sum(u.cost_usd) filter (where u.kind in ('solver', 'reword')), 2) as checks_usd
  from public.study_qsets s
  left join refs on refs.set_id = s.id
  left join public.study_usage u on u.ref = refs.ref
 group by 1 order by 1;
```

## Rollback

1. `questions_paid` off when spending is the problem (seconds, no redeploy).
2. `qsets` off when sets misbehave (the shelf empties; `create` without a set
   is untouched).
3. Unset `VITE_STUDY_SETS` and/or `VITE_STUDY_MAKE` and redeploy: the old
   generator is still there (OD22).
4. Disable the items trigger (the snippet above) only if it fails writes,
   which its wrapper should prevent. `study_answers.set_attempt` and L's
   tables can stay: they are unused without the flag.
5. The notices alone: `set_shared`'s `push = false` (the snippet above) keeps
   new sets in the inbox only (run it again after any re-run of part 9, whose
   registry insert turns `push` back on); R's `notify_hooks` off stops every
   notice of every package ([`notify.md`](notify.md)).

## Privacy

A set and its questions are visible to the whole group with the author's
name (one informational line in help's privacy text, not a gate). Answers and
scores stay private: the group sees "פותרים: k", and an average and
per-question bands only from 3 other members who finished (OD5). After the
security review both are computed over a fixed bucket (the first 3, 6, … of
the other members Pulse counts to finish: 7 days in the group, not opted out
of Pulse, still members), without the viewer, the average rounded to 0.1, so
one more finisher moves nothing until the next 3 and nobody's score can be
read off two calls made before and after their finish (`study.sql` LS10f).
The first answer per question is recorded on the attempt when it is given,
so deleting one's own answer and answering again changes no score (LS9h).

## The reviews' fixes (26 Nov 2026)

Three reviews (correctness, security and privacy, UX) of `baed964..0de429e`.
What changed, beyond the lines above:

- **Stale points between "plan" and "ליצור"** are 409 "points stale" with a
  set too (the screen reads them first, then creates); the server begins a
  "reading" set only when the phone asks (`set.phase: "read"`, which no
  screen sends in v1). The second call with `set.id` needs a set still
  reading, moved in the last 10 minutes (409 "set not reading"), plans at
  most the set's size and checks the lines again (not the day's count).
- **A set begun and never attached** (the call between begin and attach
  died) shows as paused after 2 minutes ("היצירה נעצרה באמצע", with "למחוק
  את הסט" for its author or the group's creator) and the nightly clean-up
  removes it after an hour, when it also stops counting toward the day's 5.
- **The sets line** also holds for "create" without a set once L 1 is
  installed (the older screens, OD22, and rounds over several lectures:
  402 `sets_line`). It is compared with recorded spend: several sets begun
  within seconds of each other can each pass before their first batch is
  charged. Accepted for a group of six (each set is at most 40 questions,
  about $1.60, and the 80% group and 40% member reserves still hold every
  batch); the line moves back under the cap with the next set.
- **The example's style** can be kept only on the author's own lecture set
  (`study_qset_style`), and the server checks the set's lecture before the
  paid read. `study_qset_open` no longer strips `options.style_sig` (a
  member reads the row directly anyway; it is an HMAC of the style).
- **set_shared:** a push being sent counts as the day's push (`again`
  cleared), so a set that coalesces into it is not sent a second time; each
  member's row is its own step in `notice_set_shared`.
- **When a set is announced:** once it is ready with a question, on the
  next call that refreshes it (the author's own keep when writing ends, any
  member's shelf, set page or the generating screen's progress). A set whose
  author left before the end waits for the next member's screen; that
  member then sees it on the shelf as "מוכן לפתרון" (design §7.2's wording;
  the latency is not bounded, and is accepted).
- **A finished set round** never reopens: the set's 10-second poll stops at
  the round's end and nothing is appended to a finished round.
- **Back online while a part is still failing** (found by the final e2e
  run, `sets.cjs` step 4): the generating screen remembers that the
  connection came back during the round and writes on once the round stops,
  instead of waiting for "להמשיך ליצור".

Rejected, with the reason: the silent fallback for `x=new` without a lecture
and for `x=review` when MAKE is off (the review's nit) would break the app's
rule that a replaced route always says why (review UX-1, pinned by
`route.test.ts`), so both keep the notice; "רק אצלי" everywhere (the second
person "רק לך" is the app's convention on many screens outside this design;
the set screens use "רק אצלי"); the lecture sheet's coverage percentage
(the sheet has no per-lecture coverage without one "plan" call per
lecture; not added).

## Practice first (slice 1, 7 Dec 2026)

With `VITE_STUDY_PRACTICE_FIRST` ([`practice-first.md`](practice-first.md));
with the flag off, the create screen is as above.

- **The one tap.** The card ״אחרי הקריאה״, ״היום״'s practice card and the
  exam sheet's rows offer ״ליצור 5 שאלות · כ-$…״ at the price this screen
  would show for 5 at the member's remembered types (`onePreview`: the same
  free plan, so staged cases cost about $0.50 and a lecture whose points are
  not read yet adds the read). A tap arms this screen (`armOneTap` in
  `lib/make.ts`: the lecture and that price, in the page's memory for 60 s)
  and opens `?v=practice&l=…&x=new`. On open the screen takes the arm once
  (`takeOneTap`; the first take consumes it, so a reload, a second mount or a
  later visit never creates), asks the plan again, sets the size to 5, and
  creates at once only when nothing blocks, the set is not big (OD17) and the
  fresh price is at most the tapped one. Otherwise it stays open at 5, with
  its usual button and block line. The one tap never writes the remembered
  size or types (`writeSticky` is skipped), so ״סט חדש״ still opens as the
  member left it. A create, by the one tap or the button, ticks the guide's
  `made` and makes the cards read afresh (`forgetPracticeStep`); then
  ״סט בהכנה״ as after any create.
- **The size line** (`.mk-size-est`), under ״כמה שאלות״: ״5 שאלות · כ-$0.20 ·
  כ-6 דק׳״: the size, the preview's price (isolated, as every price) and the
  time to solve it (`previewMinutes`: the planned types' minutes, or multiple
  choice while the plan is estimated). It follows the size and the preview,
  and asks the server nothing.
- **Paused.** When the plan says question making is paused (the 80% stop),
  the screen marks it for the study day (`pausedMark`, sessionStorage
  `study-pf-paused:<group>`), which the guide's step reads.
- **Tips** on this screen (`place: "make"`, T7 among them) wait for a fresh
  plan and never show while the one tap creates.
- **The guide**: ״סט חדש״ and a set's page have their own "?" mini-guides
  ([`guide.md`](guide.md), "Practice first").
