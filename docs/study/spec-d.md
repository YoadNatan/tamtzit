# תמצית: practice first, summary tools, topics, associations, related lectures

## Yoad's answers, the build order and section D's versions

Recorded on 7 Dec 2026, in slice 1's run. Where the spec below differs, this header holds.

- **Yoad's answers to the eight decisions (§9):** every recommended option, 2(a) to 8(a), and for decision 1 option **(b)**: 1(a)'s one tap (5 questions at their computed price, about $0.20, from the practice sets line), plus a group automation ״סט ראשון לכל הרצאה חדשה״, off by default, about $0.20-0.32 a lecture from the practice sets line ($12), which any member can switch, logged (decision 8(a)). It reverses Decision 2 only for a group that switches it on, so §6's "Not adopted" line no longer applies to it.
- **The build order:** slice 1 (practice first), slice 2 (remember over time), then **slice 2b**: the base for group automations (which the spec puts in slice 3: F7's ״לכל הקבוצה״ rows, study_group_autos, study_auto_log, `study_auto_set`, `study_auto_undo`, the notify kind `auto_changed`) and decision 1(b), with its sets written on the server; then slices 3 to 7 in §8's order.
- **Section D's versions, shifted by slice 2b and by the bank's check note:** D 1 = slice 1, D 2 = slice 2, D 3 = what the bank's check answered on a failed draft (8 Dec 2026, not a slice: [`practice.md`](practice.md)), D 4 = slice 2b, D 5 = associations (the spec's D 3), D 6 = related lectures (its D 4), D 7 = improve a summary (its D 5), D 8 = topics (its D 6). Below (§4, §7.1, §7.2, §8), read the version named for slices 3 to 6 two higher; F7's group rows, written as D 3, come with D 4, in slice 2b.
- **Built so far:** slice 1, in [`practice-first.md`](practice-first.md), with Yoad's release steps in [`RELEASE-D1.md`](RELEASE-D1.md); slice 2 (remember over time: review rows, ״תצוגה״, ״אוטומציות״'s personal rows; WP1's move out of the entry came first), in [`review.md`](review.md), with Yoad's release steps in [`RELEASE-D2.md`](RELEASE-D2.md). Where slice 2's build differs from F5 to F7 below, `review.md` says why.
- **Flags go on Production only, never on Preview:** Preview shares the production database ([`README.md`](../../README.md)'s release flags, [`RELEASE-D1.md`](RELEASE-D1.md) step 4, [`RELEASE-D2.md`](RELEASE-D2.md) step 3), so §3.4 item 2's and §8's "on Preview" no longer hold: each slice's flag goes to Production, with its release.
- The spec is copied as it was written for approval (6 Dec 2026). Its inputs (design-calm.md, design-auto.md, design-science.md, map-summaries.md, map-practice.md, critic.md) and the visual proposal (proposal.html) stayed in the design workspace and are not in this repository.

---

The synthesised spec, revised after the critic · 6 Dec 2026 · for Yoad's approval · designed for dev (production runs main, eed179e)

Inputs: design-calm.md, design-auto.md, design-science.md, map-summaries.md and map-practice.md, with their claims checked against dev's code; then critic.md's 26 findings, recomputed from the code. They are applied here; what was applied only in part, and why, is listed at the end ("Critic: rejected"). UI strings are in Hebrew and follow COPY.md's "The voice (Dec 2026)". Everything else is in English. The visual proposal for the owner is proposal.html, beside this file.

---

## 0. How the base was chosen

The weights are: never overwhelming ×3, phone ×3, learning value ×3, money ×2, fit with the app ×2, effort and risk ×1. The maximum is 140.

| Criterion (weight) | Calm | Auto | Science |
|---|---|---|---|
| Never overwhelming (×3) | **8**: explicit surface rules (one primary per card, one card on ״היום״), but many small additions in the reader | **5**: the busiest design: a nudge slot, weekly and daily exam cards, 8 tips, coverage lines everywhere, automatic sets and topics | **7**: sensible defaults, but more new concepts and two extra rows on ״היום״ |
| Phone (×3) | **8**: the one-tap set, chips and a diff preview all work with a thumb | **7**: sets written on the server survive a locked phone, but the sheets are long | **8**: recall mode, one-tap practice and review rounds are all thumb-sized |
| Learning value (×3) | **7**: practice comes at the right moments, but a skim view and a merged-text topic summary add little | **7**: an early first set, but no spacing | **9**: retrieval, spacing, interleaving, generation and mnemonics for arbitrary facts, each tied to a screen |
| Money (×2) | **7**: two new lines, counts on the lab line dropping in February, Opus everywhere | **6**: spends without a tap by default, and is sized for 15 members and the lab drop | **8**: mostly $0, with a 70/75/80% stop order; also counts on the lab drop |
| Fit with the app (×2) | **8**: respects Decision 2, OD1, OD21 and the 80% stop; "תצוגה" replaces a shipped control | **5**: reverses Decision 2, pulls OD19 forward, needs WP1, and names a bundle package D (the guide's) | **8**: reuses relearning, BlankTable, recording notes and comments; but associations never reach the page |
| Effort and risk (×1) | **6**: a big build with no job backbone | **4**: the largest build (a job backbone, server-written sets, remapping) | **7**: the free slices come first and the risky rewrite last |
| **Weighted total / 140** | **105** | **83** | **111** |

**The base is Science.** From Calm it takes the surface rules, the one-tap set, "תצוגה", the diff preview and versions, and the association line under its paragraph. From Auto it takes the single entry "לשפר את הסיכום", material shown beside paragraphs with a "differs" path into corrections, automatic filing into topics, list-mode associations, and the word הפניה (never קישור).

**Corrections checked against the code:**

1. The model comparison line stays at **$3.30 every month** (OD4 as Yoad changed it, DECISIONS-2026-11-26.md:1170). No money is freed in February.
2. The group has about **six** members.
3. The bundle owner **D is the guide's** (tools/study-bundle.mjs:89, 105); new packages take other names. The **SQL section D is free**.
4. **Decision 2 stands**: nothing writes questions or cards without a tap. **OD19 stands**: sets are written as today. WP1 is not assumed.
5. The `notes` kind has no member share (POLICY in budget.ts), so material needs its own kind.
6. Wording the voice forbids is replaced: ״נוגעים״, ״התור״, a button as the subject of a sentence, ״סט פתיחה״ (it collides with the meeting's ״שאלות פתיחה״).
7. study_points has nine kinds: drug, mechanism, indication, adverse, contra, number, structure, process and finding (study-schema.sql:4151).
8. **The month is sized on the approved example, 20 lectures** (spec/addendum/addendum.md:9274-9288: the month sits at the $33 cap and reaches 80% around day 24). 12 lectures is the light month (§5).

---

## 1. Vision

1. A lecture is done when it is remembered, not when it is read. Read it, answer questions on it the same day, and meet it again after 1, 3, 7, 14 and 30 days.
2. Practice is the obvious next step everywhere: one tap after reading, one card on ״היום״, one list before the exam. The free path comes first, and making questions early is explained as what it is: the bank keeps them for the whole group, free, before the exam.
3. The summary is the group's living booklet. Members add material, set the course's instructions and rewrite a part in another style or with the added material. Every new text is previewed, approved by a second member, signed and undoable.
4. Lectures connect. Topics bundle them for practice, a booklet and a synthesis; ״גם ב-״ points across lectures; the group's associations sit under the paragraph they help, asked for or (if switched on) suggested weekly.
5. Quiet by default. No new tab, one primary per card, one line under a lecture's title. Free automations start on; paid ones start off with their own caps, and all of them live on one screen.

---

## 2. Rules that keep it calm

1. **No new tab** (OD1). New things appear where the need is: after reading, at the end of a round, in the paragraph sheet, on the course page.
2. **One primary button per card or screen.** On ״היום״ the start bar keeps the screen's primary while ״החזרה של היום״ has rows; a card's action is then a secondary button (TodayScreen.tsx's rule).
3. **״היום״ gains at most one new card at a time**: the exam card, or else the practice card, in the place of today's PracticeCard. Review adds no card: it is a row in ״החזרה של היום״.
4. **The reader stays quiet.**
   - Under a lecture's title, **one line at most**, the first that applies: a part rewritten in the last 14 days (F17), material added in the last 7 days (F14), a topic (F15), the recall nudge (F6). The rest wait in ״תוכן״ or the footer.
   - Under a paragraph, **at most two extra lines, each one line**: a material box opens on a press. More collapse into ״+{n}״, which opens the paragraph sheet.
   - **At most 8 association lines and 8 material lines in a lecture**, by weight; the rest sit behind ״+{n}״.
   - Every kind of extra has a switch in ״תצוגה״, and ״חזרה מהזיכרון״ hides them all.
5. **Every paid button shows its price**, computed from what it will send. Nothing spends without a tap, except an automation a member switched on; its cap is beside it.
6. **The free path is the primary when one exists**: bank questions from 5 up, the booklet, the free topic suggestions, a search of the wall. The paid path is the fallback.
7. **At most one tip a day, and every nudge counts as one**: the tips, the after-reading why line, the recall nudge and the exam card's first-time line all live in tips.ts under the same cap. Never on money, an error or the simulation.
8. **All automations and their log are on one screen**, reached one way: ״שלי״ ← ״אוטומציות״.

**The new words, counted honestly.** A member meets about 16 new words, each where it is used and each an action or a place: ״תצוגה״, the three reading modes, ״חזרה על ״…״״, ״אוטומציות״, ״גם ב-״, ״הרצאות קשורות״, ״לשפר את הסיכום״, ״להוסיף חומר״, ״הנחיות לסיכום״, ״לכתוב את החלק מחדש״, ״נוסח חדש״, ״גרסאות קודמות״, ״נושאים״, ״סיכום נושא״, ״לקרוא ברצף״ (the glossary rows are in §7.5). Words that only named a state are gone, replaced by sentences: ״הצעה מוכנה״, ״הצעות מהניסיון״, ״תוספות בלי מקום״, ״הערות בלי מקום אחרי השינוי״, ״תרגול מעורב״ as a title.

---

## 3. Journeys

### 3.1 A new member, day 1

1. They join with the group's code. The guide's five steps are S1, S9 (the home screen), the new step ״לתרגל אחרי הקריאה״ in place of S4, then S2 and S8 (§F4).
2. They open a lecture and read it. Under one paragraph is a quiet line, ״אסוציאציה · …״: the group's best association there.
3. At the end they press ״לסמן שקראתי״. The footer card says ״כדאי לתרגל עוד היום. לענות על שאלות עוזר לזכור יותר מלקרוא שוב.״ The bank has 12 questions they never answered, so the primary is ״לתרגל 10 שאלות · בחינם״.
4. They answer 10. The card then reads ״ענית היום על 10 שאלות מההרצאה. מחר ההרצאה תופיע שוב ב״החזרה של היום״.״ The guide marks its step done.
5. Next morning ״החזרה של היום״ has the row ״חזרה על ״{lecture}״״ with the chip ״קראת אתמול״: 8 questions at 20 minutes.
6. Nothing was spent. One nudge appeared, once.

### 3.2 After a lecture

1. A lecture was uploaded that morning. A member reads it on the bus and presses ״לסמן שקראתי״.
2. The bank has 2 questions on it, fewer than 5, so the primary is ״ליצור 5 שאלות · כ-$0.20״, with ״השאלות נשמרות בבנק לכל הקבוצה.״ under it. They press it: ״סט בהכנה״, then straight into solving. The set is shared (OD3).
3. They get two wrong. The round's end screen has one line, ״אסוציאציות לטעויות של הסבב · 2 ‹״. One of the two paragraphs has no association yet, so its row offers ״להציע אסוציאציה ‹״. That paragraph is a list of 4 side effects, so the drafts are ״ראשי תיבות״, ״סיפור לפי הסדר״ and ״סצנה הזויה״ (״תנו לי 3 מצחיקות · כ-$0.03״). They post one to the wall.
4. A paragraph ends with the chip ״גם ב-2 הרצאות״. They press it, see the Vancomycin lecture's paragraph, and choose ״לתרגל את ׳Vancomycin׳ · 7 שאלות · בחינם״.
5. Someone photographed the board in class: ״לשפר את הסיכום ‹״ ← ״להוסיף חומר״ ← ״צילום״, 3 photos named ״שיעור תרגול 4״, ״להוסיף · כ-$0.12״. Under the lecture's title: ״נוספו 6 קטעים מ״שיעור תרגול 4״ ‹״. Under their paragraphs, one-line boxes ״מ״שיעור תרגול 4״: …״ open on a press. One reads ״שונה מהסיכום״, and its ״להציע תיקון״ starts the usual correction with its source.
6. Three days later another member opens ״לשפר את הסיכום״ ← ״לכתוב חלק מחדש״ on that part, with ״יותר טבלאות״ and ״לשלב את החומר שנוסף (6)״, for ״כ-$0.27״. The preview's ״מה נשמר בנוסח החדש״ is all ✓, and the new text goes to ״הקבוצה צריכה אותך״. A second member approves; the material is now in the text, and its boxes are gone (״שולב״ on the material's page).
7. On ״היום״ the practice card reads ״הסט על ״{lecture}״ מאתמול. לפתור שוב אחרי יום עוזר לזכור.״ with ״לפתור שוב · 5 שאלות · בחינם״, a secondary button while the start bar has rows.

### 3.3 A week before the exam

1. Since 21 days out, ״היום״ has had the exam card: ״המבחן ב״פרמקולוגיה״ · בעוד 7 ימים״ and ״ב-19 מתוך 22 ההרצאות יש שאלות בבנק.״
2. The course has a past exam, so its action is ״סימולציה״. Two weeks earlier it was ״הרצאות בלי שאלות · 3 ‹״, whose sheet opens with ״התקציב לשאלות מתחדש בכל חודש, והשאלות נשארות בבנק. מה שנוצר עכשיו מחכה לכל הקבוצה לפני המבחן, בחינם.״ and lists each lecture with ״ליצור 5 שאלות · כ-$0.20״.
3. The course page's ״נושאים״ has ״אנטיביוטיקה״ (6 lectures). Its page offers ״לתרגל את הנושא · 64 שאלות · בחינם״, ״לקרוא ברצף״ and ״סיכום נושא״: comparison tables, ״מה מתבלבלים״ and key points, each line citing ״[הרצאה 7 · ש׳ 14]״. Someone wrote it last week for about $0.20; opening it is free, and they print it.
4. Review rows keep coming after the plan's rows: at most 2 a day, 8 questions each at 20 or 45 minutes; a missed step merges into the next.
5. The night before, they read the hardest lecture in ״חזרה מהזיכרון״: each paragraph hidden after its first words, opened by a press.

### 3.4 The owner

1. They answer the 8 decisions in §9.
2. For each slice they run `supabase/parts/13.sql` in the SQL editor (idempotent; slice 3 also reruns parts 1 and 10 once) and set that slice's flag on Vercel Preview (dev). The flag goes to Production with the next release.
3. Each month ״שלי״ ← ״התקציב החודשי״ lists every line (״שאלות · כ-$3.10 מתוך $12״, ״שיפור סיכומים ונושאים · כ-$0.80 מתוך $4״, ״הצעות אסוציאציה · כ-$0.40 מתוך $1.50״, …) and says plainly that in a heavy month the paid tools stop around day 21. ״שלי״ ← ״אוטומציות״ ← ״מה קרה לאחרונה״ shows what ran.
4. ״מי כותב מה״ shows four new kinds of work, each with a Hebrew name. In ״השוואת מודלים״ they can compare points (OD11) and added material on Sonnet 5.5.
5. Every paid automation and tool has a kill switch in `study_private.features` (§7.2).

---

## 4. Features

Each feature lists: flow · screens and labels · server · model · cost, cap and budget line · SQL and RLS · flag and package. "Package" is the bundle owner, slot-only with a hard entry cap (§7.4). Feature numbers are kept from the first spec so critic.md's references hold; F17 now ships in slice 5.

### Slice 1: practice first

#### F1. The after-reading card

- **Where.** The lecture footer, replacing the content of MakeEntry's ״אחרי הקריאה״ row (QS, lazy), once the summary is ready.
- **States.** The first match wins; each has one primary.

| State | Line | Primary | Links |
|---|---|---|---|
| The member's own set on this lecture is being written | the existing line for a set in the making | ״סט בהכנה ‹״ | none |
| Question writing is paused (the $12 line or the 80% stop) | ״יצירת שאלות מושהית עד סוף החודש. אפשר לתרגל שאלות שכבר יש, בחינם.״ | ״לתרגל {n} שאלות · בחינם״ when n > 0 | none |
| The member started 5 sets today (SETS_DAILY) | ״יצרת היום 5 סטים. אפשר ליצור עוד מחר.״ | ״לתרגל {n} שאלות · בחינם״ when n > 0 | none |
| The member answered 5 or more on this lecture today | ״ענית היום על {n} שאלות מההרצאה.״ and, with F5 on, ״מחר ההרצאה תופיע שוב ב״החזרה של היום״.״ (or ״בעוד {d} ימים…״, from `study_my_review`) | none (quiet) | ״סט חדש ‹״ |
| **5 or more** bank questions on the lecture the member never answered | the why line* | ״לתרגל {n} שאלות · בחינם״, n = the unanswered, at most 10 (`l.<lecture>`, source ׳new׳) | ״סט חדש ‹״ · ״סטים על ההרצאה ({n}) ‹״ |
| Fewer than 5 | the why line*, then ״השאלות נשמרות בבנק לכל הקבוצה.״ | ״ליצור 5 שאלות · כ-${x}״ | ״לתרגל {n} שאלות · בחינם״ when n > 0 · ״סט חדש ‹״ |

  \*The why line, ״כדאי לתרגל עוד היום. לענות על שאלות עוזר לזכור יותר מלקרוא שוב.״, is a nudge in tips.ts: it counts as the day's tip and shows at most 3 times per device. The threshold of 5 is make.ts's FREE_MIN.
- **Coverage.** Under the buttons, when the lecture has points: ״{p}% מההרצאה מכוסים בבנק״, the `before` value of `coverageAfter` (practice2.ts:389). It comes back from `study_my_practice_step`, not from a second read.
- **The one tap.** ״ליצור 5 שאלות״ starts a set with the create screen's defaults: 5 questions, the member's last styles (or the default mix), every part that has points. No preview: straight to ״סט בהכנה״ and on into solving (`k.<set>`). It keeps SETS_DAILY = 5, no confirmation under $1 (OD17), the soft block on a second set the same day (OD20), sharing (OD3) and no notice when ready (OD21).
- **Its price is computed**, never fixed: `requestUsd(styles)` (practice2.ts), plus `pointsUsd` when the lecture has no points yet. Usually ״כ-$0.20״; up to about $0.50 when the last styles hold staged cases (׳steps׳ weighs 2.5 in forms.ts:54); about $0.32-0.44 when the points must be read first.
- **Server and model.** Nothing new: practice sets' existing action.
- **Cost.** From the **practice sets line ($12)**. The free path is $0.
- **SQL.** `study_my_practice_step` (D 1, F2), which also returns the coverage.
- **Flag:** `practiceFirst`. **Package:** QS (existing), with PF for the shared pieces.

#### F2. ״היום״: the practice card and the exam card

Below ״החזרה של היום״ sits **one** card, in today's PracticeCard's place: the exam card when it applies, otherwise the practice card.

- **Its action.** While the start bar has its primary (the list has rows), the card's action is a secondary button. It becomes the primary only when the list is empty, as today.
- **The group's sets.** Every state keeps ״סטים חדשים בקבוצה ({n}) ‹״ while others' sets are unopened.

**The practice card.** Title ״תרגול״. The first match wins.

1. **Your own set, again.** A set the member made and solved once, 18 hours to 4 days ago.
   - Line: ״הסט על ״{lecture}״ מאתמול. לפתור שוב אחרי יום עוזר לזכור.״ (״מלפני {d} ימים״ after the second day).
   - Action: ״לפתור שוב · {n} שאלות · בחינם״ (`k.<set>`).
   - It comes from a new `again` entry in `entriesOf` (src/study/lib/sets.ts). The `solve` entry, which drives the start bar's primary, is unchanged.
2. **Read, not yet practised.** The latest lecture the member read in the last 3 days, with fewer than 5 answers since.
   - Line: ״קראת את ״{lecture}״, ועוד לא ענית על שאלות ממנה.״
   - Action: as in F1 (the free round from 5 questions, else ״ליצור 5 שאלות · כ-${x}״ with ״השאלות נשמרות בבנק לכל הקבוצה.״).
3. **Several lectures.** The member read 2 or more lectures of a course that have bank questions.
   - Line: ״שאלות מכמה הרצאות שקראת בקורס ״{course}״.״
   - Action: ״לתרגל 10 שאלות · בחינם״ (`c.<course>`, 10). Course sessions already interleave (`interleave` in practiceSession.ts).
4. **Otherwise** today's PracticeCard, unchanged: ״סט חדש״, ״תרגול מהבנק״ and the group's new sets.

States 1-3 also carry the link ״סט חדש ‹״.

**The exam card.** 21 to 1 days before `study_courses.exam_date`, unless a group plan covers the course (its rows already do the job). With two exams within 21 days, the nearer one's card shows, with the other as a line inside it: ״וגם ״{course}״ בעוד {n} ימים ‹״.

- Title: ״המבחן ב״{course}״ · בעוד {n} ימים״. Line: ״ב-{a} מתוך {b} ההרצאות יש שאלות בבנק.״
- The first time, a nudge (tips.ts, T5): ״כדאי לפזר את התרגול על הימים שנשארו, ולא להשאיר לסוף.״
- Action, the first that applies:
  1. 7 days or fewer and a ready past exam: ״סימולציה״.
  2. 4 days or more and lectures without questions: ״הרצאות בלי שאלות · {k} ‹״. Its sheet opens with ״התקציב לשאלות מתחדש בכל חודש, והשאלות נשארות בבנק. מה שנוצר עכשיו מחכה לכל הקבוצה לפני המבחן, בחינם.״ and lists the lectures, each with ״ליצור 5 שאלות · כ-${x}״ (OD8: per lecture, never a course set). While writing is paused, the sheet says so once at its top (״יצירת שאלות מושהית עד סוף החודש. אפשר לתרגל שאלות שכבר יש, בחינם.״) and the rows lose their buttons.
  3. Otherwise: ״לתרגל 10 שאלות · בחינם״ (`c.<course>`).
- Link: ״לקורס ‹״.

**Rest of the feature.**

- **Server and model:** none. **Cost:** $0, except one-tap sets as in F1.
- **SQL (D 1):** `study_my_practice_step(p_group uuid, p_lecture uuid default null) returns jsonb` `{again, read, mixed, exam, lecture, coverage}`. Stable, security definer, membership check (`study_is_member`). It reads study_reads, study_answers, study_qsets with study_qset_attempts, study_questions, study_points, study_courses, study_exams and study_group_plans; creates no table; granted to authenticated.
- **Flag:** `practiceFirst`. **Package:** PF, with T (TodayScreen, lazy) rendering the card.

#### F3. Course page: coverage

- Under the course actions: ״ב-{a} מתוך {b} ההרצאות יש שאלות בבנק · הרצאות בלי שאלות ‹״, which opens the exam card's sheet.
- No money line here: ״התקציב החודשי״ has it, and `study_qset_room` ignores the 80% stop and the member's share.
- **SQL (D 1):** `study_course_coverage(p_course) returns jsonb`: per lecture, its active bank questions. Stable, security definer, membership check.
- **Cost:** $0. **Flag:** `practiceFirst`. **Package:** S (CourseScreen, lazy).

#### F4. Tips, the guide and help

**Tips and nudges.** One pure registry, `shared/study/tips.ts`, with unit tests. Rules:
- at most one a day per device, tips and nudges together;
- a tip at most twice, a nudge at most 3 times;
- ״הבנתי״ hides it for good;
- never on a money, error or simulation screen;
- switched off under ״אוטומציות״ ← ״טיפים לתרגול״ once slice 2 ships that screen.

| # | When | Where | Text |
|---|---|---|---|
| T1 | ״סט חדש״ opened for the first time | create screen | ״עדיף לפתור 5 שאלות אחרי כל הרצאה מאשר 50 בשבוע של המבחן.״ |
| T2 | the first solve of a set scored under 60% | the set's end | ״ציון נמוך בפעם הראשונה זה צפוי. השאלות שטעית בהן חוזרות ב״הטעויות שלי״.״ |
| T3 | a 3rd set on the same lecture within 7 days | create screen | ״יש כבר 3 סטים על ההרצאה הזו. כדאי לתרגל הרצאה אחרת ולחזור לזו בעוד כמה ימים.״ |
| T4 | 7 days of practice from one lecture only | ״היום״'s card | ״תרגול מכמה הרצאות קשה יותר, אבל מה שלומדים ככה נשאר בזיכרון יותר זמן.״ with ״לתרגל מכמה הרצאות ‹״ |
| T5 | the exam card's first showing | exam card | its first-time line (F2) |
| T6 | a second lecture read without practice | after-reading card | ״גם 5 שאלות מספיקות. העיקר לתרגל ביום הקריאה.״ |
| T7 | create screen, in a course with a ready past exam | create screen | ״יש בקורס מבחן קודם. אפשר להדביק ממנו שאלה ב״דוגמה לסגנון״, והשאלות ייכתבו בסגנון שלו.״ |
| N1 | after reading (F1) | after-reading card | the why line |
| N2 | a lecture already read (F6) | under the title | ״לחזור על ההרצאה מהזיכרון ‹״ |

**The guide** (D's GuideSteps; the text lives in guide.ts). It lands after the copy-rewrite workflow merges, since that workflow rewrites the same strings.
- The new step ״לתרגל אחרי הקריאה״ **replaces S4**, which taught the same thing. A joiner's five become S1, S9, the new step, S2, S8. S9 stays second: Safari clears a site's stored data after 7 days without a visit, so installing early matters (guide.ts:280-282).
- Text: ״אחרי שקוראים הרצאה, כדאי לענות על כמה שאלות ממנה באותו יום. אם אין עדיין שאלות, אפשר ליצור 5, והן נשמרות לכל הקבוצה.״
- Its walk goes to the after-reading card. With bank questions it continues into answering with the confidence marks (what S4 taught). Without them it ends on the one-tap button. The guide still never presses a paid button for a member.
- Done when the member creates a set, or answers 5 questions on a lecture they read. While writing is paused: ״יצירת שאלות מושהית עד סוף החודש. אפשר לתרגל שאלות שכבר יש, וגם זה משלים את הצעד.״
- **No more talking members out of it.** On the make buttons (STOP_SELECTORS `.practice-more` and `.practice-empty .a-btn.primary`, guide.ts:432-434) STOP_LINE.cost gives way to ״כאן נוצרות 5 שאלות חדשות, כ-$0.20 מהתקציב של הקבוצה, והן נשמרות לכולם.״, with the price computed as on the button. STOP_LINE.cost stays for the other paid buttons.
- The practice walk's empty line (guide.ts:654) becomes ״עוד אין שאלות להרצאה הזו. אפשר ליצור 5, כ-$0.20 מהתקציב של הקבוצה, והן נשמרות לכל הקבוצה.״
- ״שאלות חדשות״ becomes ״סט חדש״ throughout guide.ts: the mini-guides (961-962) and the cost how-to (1287).
- A "?" mini-guide on MakeScreen and on the set page, and a HINTS row for `practiceFirst`.

**Help.** A new row, ״למה ומתי ליצור סט?״:
- ״כמה שאלות ביום הקריאה עוזרות לזכור יותר מקריאה חוזרת.״
- ״מספיקות 5 שאלות. כדאי לפתור אותן שוב למחרת.״
- ״לפני המבחן, תרגול מכמה הרצאות עדיף על הרצאה אחת שוב ושוב.״
- ״התקציב לשאלות מתחדש בכל חודש, והשאלות נשארות בבנק. מה שנוצר עכשיו מחכה לכל הקבוצה לפני המבחן, בחינם.״

**The create screen.** Each size shows its time beside its price: ״5 שאלות · כ-$0.20 · כ-6 דק׳״ (today.ts's estimates: 75 s a question, 120 s a case).

**Rest of the feature.** Cost $0. No SQL. **Flag:** `practiceFirst`. **Packages:** PF (tips.ts), D (the guide's text only), QS (the create screen).

### Slice 2: remember over time

#### F5. Review in ״החזרה של היום״

- **What it does.** Every lecture the member read comes back as **one row** after 1, 3, 7, 14 and 30 days.
  - The row asks the lecture's key questions (`study_private.key_questions`), those not answered right since the last review first: **4 at 10 minutes, 8 at 20 or 45**.
  - Wrong answers keep the review due the next day, with what is left: the successive relearning `study_my_relearning` already does for plans, for lectures outside a plan.
  - A step overdue by more than its own gap merges into the next step, so the rows cannot pile up before an exam.
- **The row.**
  - Label ״חזרה על ״{lecture}״״; chip ״קראת אתמול״ or ״קראת לפני {d} ימים״ (as the shipped ״טעית לפני 3 ימים״), tone `busy`.
  - Place in today.ts's ROWS: **after `lane`**, so the plan's rows, a commitment to the group, always come first.
  - Its seconds are its own (75 a question, 120 a case).
- **Limits.**
  - At most 1 row a day at 10 minutes, 2 at 20 or 45, oldest due first; the rest roll over (and merge).
  - Skipped: lectures in a group plan (their rows bring them back), courses whose exam date has passed, lectures with fewer than 3 key questions (F2 offers to create questions instead).
- **The session.** Scope `u.<lecture>`. The end line: ״החזרה הבאה על ההרצאה בעוד {gap} ימים.״, after the fifth ״סיימת את כל החזרות על ההרצאה.״ The link ״לא לחזור על ההרצאה הזו״ stops it; undo in ״אוטומציות״.
- **Switch.** ״אוטומציות״ ← ״חזרה על הרצאות״: personal, on (decision 2).
- **Server and model:** none. **Cost:** $0.
- **SQL (D 2).**
  - study_member_prefs gains `review boolean not null default true` and `review_skip uuid[] not null default '{}'` (at most 200).
  - `study_my_review(p_group, p_now default now()) returns table (lecture_id, title, step, due_day, key_total, key_left, question_ids uuid[])`, up to 8 ids (the client cuts to 4 at 10 minutes). Stable, security definer, membership check; reads study_reads, study_answers, `study_private.key_questions`; skips plan lectures, past exams and review_skip.
  - `study_review_pref(p_group, p_on, p_lecture, p_skip)`. RLS unchanged: prefs are own-row only.
- **Code.** today.ts: `Kind` gains `"review"`, `KindFlag` gains `"review"`, a ROWS row after `lane`, `rowLabel`; practiceSession.ts: `parseScope` gains tag `u`; today.test.ts pins the row and its place.
- **Flag:** `review`. **Package:** RV.

#### F6. ״תצוגה״: text size, reading modes, what to show

- **The header** becomes ״תוכן · תצוגה · שיתוף״; ״תצוגה״ replaces ״א- · א+״. The button renders through RV's slot; LectureView keeps only the mount.
- **The sheet.**
  - ״גודל הטקסט״: ״א-״ · ״א+״, first, as today.
  - ״קריאה״: ״קריאה רגילה״ | ״רק כותרות וטבלאות״ | ״חזרה מהזיכרון״.
  - ״להציג״: ״הערות מההקלטה״ (the same setting as ״שלי״ ← ״הגדרות״), ״אסוציאציות״ (slice 3), ״הרצאות קשורות״ (slice 4), ״חומר שנוסף״ (slice 5), each only when its flag is on.
- **״רק כותרות וטבלאות״**: a free way to read an existing summary in another style. Headings, tables and ״שימו לב״ boxes stay; each paragraph and list shrinks to its first line; a press opens it. $0, no model.
- **״חזרה מהזיכרון״.** Headings stay. Paragraphs, items and boxes hide after their first 3 words; tables keep their header row and first column. A press opens a block; a second press opens the paragraph sheet, as today. ״לפתוח הכול״ ends each part. On switching it on: ״הפסקאות מוסתרות. מנסים להיזכר, ולוחצים כדי לפתוח.״
- **The nudge (N2).** In a lecture the member already read, when no higher line claims the spot under the title (rule 4): ״לחזור על ההרצאה מהזיכרון ‹״.
- **Storage.** Per device, in localStorage behind try/catch; falls back to ״קריאה רגילה״.
- **Rest.** Cost $0. No SQL. **Flag:** `review` (same slice). **Package:** RV (the button through its slot, the sheet lazy).

#### F7. ״אוטומציות״

- **Where.** ״שלי״ ← ״אוטומציות״, a row of its own in ״שלי״ (the one path); a screen at `?v=autos` (lazy).
- **Intro.** ״כאן כל מה שקורה בלי לחיצה. מה שעולה כסף כבוי עד שמפעילים אותו, ויש לו תקרה חודשית משלו.״
- **Sections.** ״לכל הקבוצה״, ״אישי״ and ״מה קרה לאחרונה״ (20 log rows, each with ״לבטל״ or ״להחזיר״ where possible). Each row: its name, one line on what it does, its cost and cap, a switch. The rows are in §6.
- **Who switches.** Personal rows: the member. Group rows: any member (decision 8), logged.
- **The inbox, once a day at most.** Changes to group rows and to a course's ״הנחיות לסיכום״ (F13) collect into one inbox row a day for the group: title ״שינויים בהגדרות של הקבוצה״, one line per change (״׳הצעות אסוציאציה׳ · פועל · {name}״, ״הנחיות לסיכום ב״{course}״ · עודכנו · {name}״), at most 5 and then ״ועוד {n}״.
- **Caps** are fixed in code and SQL; shown, not edited.
- **SQL.** Personal rows need D 2; group rows D 3:
  - `study_group_autos (group_id, name, on, changed_by, changed_at)`, primary key (group_id, name), name in wall_auto, related, topic_filing;
  - `study_auto_log (id, group_id, name, what ≤200, ref jsonb, cost numeric, undo jsonb, by uuid null, at)`, kept 90 days by a daily pg_cron delete;
  - `study_auto_set(p_group, p_name, p_on)` and `study_auto_undo(p_log)`, security definer with a membership check;
  - RLS: members select; no member insert, update or delete; writes only through these functions and the server key;
  - the notify kind `auto_changed`, in section R's list too (notifyCopy KINDS and its SQL check), upserted once per group a day.
- **Flag:** shown when `review`, `assoc`, `related` or `topics` is on. **Package:** RV.

### Slice 3: associations

#### F8. The group's association under its paragraph

- **What shows.** Under a paragraph, one quiet line, ״אסוציאציה · {body}״: the paragraph's best wall entry that passed its check (״נבדקה״), has no report, and has **at least 1 ״נתקע לי״ from someone other than its author**, most votes first. Its author always sees their own entry there. A sketch shows ״אסוציאציה · ציור ‹״, a meme ״אסוציאציה · תמונה ‹״. A press opens the paragraph sheet's ״אסוציאציה״ tab.
- **A draft waiting.** When an F10 draft waits for the paragraph and nothing is posted, the same place shows ״טיוטה של Claude לאסוציאציה ‹״. A draft is never posted on its own.
- **Quiet.** Hidden in ״חזרה מהזיכרון״ until the paragraph opens. Switch: ״תצוגה״ ← ״אסוציאציות״ (on). At most 8 lines a lecture, by votes.
- **In practice.** Nothing is added between an answer and ״הבא״. The round's end screen has one line, ״אסוציאציות לטעויות של הסבב · {n} ‹״, when a wrong answer's paragraph has an entry or can get one. Its sheet lists each paragraph with its association, or ״להציע אסוציאציה ‹״.
- **In cards.** CardHint shows an entry as today. After a card's second lapse with no entry, it offers ״להציע אסוציאציה ‹״.
- **Server and model:** none. **Cost:** $0.
- **SQL (D 3):** `study_wall_best(p_lecture) returns table (part_idx, anchor, aid_id, kind, body, stuck_n, mine)`, one row per paragraph from study_aids; stable, security definer, membership check.
- **Flag:** `assoc`. **Package:** MN, rendered through `blockExtras` like the ״מההקלטה״ notes.

#### F9. Asking for an association

- **Lists.** In the paragraph sheet's ״אסוציאציה״ tab, a block that is a list (a run of items) or holds 3 or more comma-separated items gets list-mode drafts: ״ראשי תיבות״, ״סיפור לפי הסדר״ and ״סצנה הזויה״. Other blocks keep today's: ״משחק מילים״, ״חרוז״, ״סצנה הזויה״. The member does not choose a mode.
- **One name.** The paid drafts are ״תנו לי 3 מצחיקות״ everywhere (COPY.md:127), with the price beside them: ״· כ-$0.03״.
- **On the wall.** A field at the top, ״מה קשה לזכור?״, placeholder ״למשל: הסדר של עצבי הגולגולת״. ״לחפש״ searches the wall for free: ״נמצאו בקיר {n} אסוציאציות״ (one: ״נמצאה בקיר אסוציאציה אחת״); none: ״אין עדיין בקיר.״ with ״תנו לי 3 מצחיקות · כ-$0.03״. Posting shows ״תופיע ליד: ״{quote}״ · לשנות״: the best-matching paragraph in the chosen lecture (by default the last one opened).
- **Server.** Op `mnemonic` (ai.ts) accepts `{text?}` and chooses list mode itself. `WALL_LIST_SYSTEM` sits beside `WALL_DRAFTS_SYSTEM`, pinned in wall.test.ts. A free-text request finds its paragraph by word overlap in pure TypeScript and returns `{part, anchor, quote}` with the drafts. **The drafts' cache key hashes the block's text with the request text and the mode**, so a request never gets another request's old drafts.
- **Model:** route `mnemonic` (Opus 5.5).
- **Cost:** about $0.03-0.04 a request (effort medium with thinking), kind `mnemonic` as today (POLICY 0.8 / 0.4 / 5 a day). No line, as today.
- **SQL (D 3):** study_aid_drafts gains `src_text text` (at most 300) and `auto boolean not null default false`.
- **Flag:** `assoc`. **Packages:** J (existing lazies) and Q (the end-of-round line).

#### F10. Automatic association suggestions (off by default)

- **What it does.** Once a week, drafts for paragraphs that are hard to remember:
  - for each lecture finished that week, up to 3 paragraphs whose points are of kind number, adverse, contra or drug, or that are lists of 4 or more items;
  - up to 4 paragraphs from the pulse's ״נושא קשה״ topics, read through the pulse's floor of 3 members (pulse.md, Decision 3; `study_private.pulse_floor()`), never from raw answers;
  - skipping paragraphs that have an entry or a draft;
  - **at most 10 paragraphs a run.**
- **Where the drafts show.** In the paragraph sheet's tab, as ״טיוטה של Claude״ with ״לפרסם בקיר״ · ״לא צריך״, and as F8's line. Never posted on their own; no notification.
- **Switch.** ״אוטומציות״ ← ״הצעות אסוציאציה״: group, off (decision 5).
- **The dry run.** ״לנסות · 2 הרצאות · כ-$0.30״, once a week per group, charged to the presser's member share. Its drafts show in the tabs like any draft, and the row says ״נכתבו {n} טיוטות ‹״.
- **When the line is used up**, the row says ״$1.50 לחודש הזה נוצלו. ההצעות יחזרו ב-1 בחודש.״
- **Server.** work.ts branch `wall_auto`: claims a group, picks paragraphs (`study_private.wall_auto_pick`), writes drafts through the mnemonic writer, **reserves per paragraph**, stops 25 s before the deadline. pg_cron runs Sunday `17 1 * * 0` UTC and calls /api/study/work through pg_net with the server key from Vault, as the notification hooks do. The dry run is op `wall_try` (ai.ts), which queues 2 lectures.
- **Model:** route `mnemonic`.
- **Cost.** About $0.03-0.04 a paragraph (limits.ts:67-68: WALL_DRAFTS_EFFORT medium, WALL_DRAFTS_MAX_TOKENS 3,000; list mode writes longer), so $0.30-0.40 a run and about $1.50 a month. A paragraph's reservation is `estimateUsd(model, system + request, 3,000)`, about $0.07-0.08.
- **Cap.** Its own line, **״הצעות אסוציאציה״, $1.50 a month** (`STUDY_SUGGEST_MONTHLY_USD`, default 1.5); 10 paragraphs a run; it stops at **65%** of the group cap (POLICY `wall_auto` and `wall_try`, §5). The row's meter: ״החודש: כ-$0.40 מתוך $1.50״.
- **SQL (D 3):** study_group_autos, study_auto_log and study_auto_set (F7); `study_private.wall_auto_pick(p_group, p_limit)`; the kind_features rows (§5); the feature `wall_auto` set to true (the group row starts off); the cron job.
- **Flag:** `assoc`. **Package:** MN.

### Slice 4: related lectures

#### F11. ״גם ב-״ and ״הרצאות קשורות״

- **Chips.** At the end of a paragraph holding a point whose subject also appears in other lectures of the group: ״גם ב-{n} הרצאות״, or ״גם בהרצאה אחת״.
  - At most one chip a part and 8 a lecture, by point weight × rarity.
  - Once the group has 5 or more lectures, subjects in more than 40% of them are left out.
- **Matching.** The subject key is normalised by `study_subject_key(text)`: lower case, parentheses with their contents and punctuation dropped, spaces collapsed, a plain English singular (-ies → -y, a final -s dropped). So "Vancomycin (IV)" meets "Vancomycin", and "Aminoglycosides" meets "aminoglycoside". Before slice 4's release, recall is measured on 3 real courses (pairs found against pairs a member marks by hand).
- **The sheet.**
  - Title ״{subject} · גם ב-{n} הרצאות״.
  - Rows: ״״{lecture}״״, its quote, and ״לפתוח ‹״, which opens that lecture at the paragraph. This is a הפניה; קישור stays for URLs.
  - Primary, when q ≥ 3: ״לתרגל את ׳{subject}׳ · {q} שאלות · בחינם״ (scope `o.<subject key>`).
  - ״ליצור נושא מההרצאות״, when topics are on and the lectures share a course.
  - The link ״לא קשור״ hides the pair for the group, with the toast ״הוסתר לכל הקבוצה · לבטל״, and is logged.
- **The footer line.** ״הרצאות קשורות: ״{a}״ · ״{b}״ · ״{c}״״: the top 3 by shared weight.
- **Switches.** The group row ״הרצאות קשורות״ in ״אוטומציות״ (on); the personal ״תצוגה״ ← ״הרצאות קשורות״.
- **Server and model:** none. **Cost:** $0. It reads the points already read ahead; a lecture with no points has no chips (decision 4 keeps points coming after the 80% stop).
- **SQL (D 4).**
  - `study_subject_key(text)` (immutable) and an index on `study_points (study_subject_key(subject))`.
  - `study_related(p_lecture) returns jsonb {chips, lectures}`: matches the lecture's current points against other lectures' in the group, applies rarity, leaves out hidden pairs; stable, security definer, membership check.
  - `study_related_hidden (group_id, lecture_a, lecture_b, subject_key, hidden_by, hidden_at)`, primary key over the first four, and `study_related_hide(p_lecture, p_other, p_key, p_hidden)`, which writes to the log.
  - `study_subject_questions(p_group, p_key)`: ids of questions testing points with that key.
  - RLS: members select; writes only through these functions.
- **Flag:** `related` (depends on `practice`, since its primary is practice). **Package:** XR.

### Slice 5: improve a summary

#### F12. ״לשפר את הסיכום״, the one entry

- **The footer row**, above ״מחיקת ההרצאה״: ״לשפר את הסיכום ‹״. Its sheet:
  - ״להוסיף חומר״ · ״מצגת, צילום או טקסט״;
  - ״לכתוב חלק מחדש״ · ״בסגנון אחר, או עם החומר שנוסף״ (when the feature `rewrite` is on);
  - ״הנחיות לסיכום״ · ״לכל ההרצאות החדשות ב״{course}״״;
  - from slice 7: ״לכתוב את כל ההרצאה מחדש לפי ההנחיות · כ-${x}״ (about $1.05 for 5 parts), the way to bring the course's instructions to an existing summary;
  - ״גרסאות קודמות״, when there are any; ״חומר שנוסף · {n}״, when there is any.
- **In the paragraph sheet's ״תיקון״ tab:** ״להוסיף חומר לחלק ‹״ and ״לכתוב את החלק מחדש ‹״.
- **Cost:** $0. **SQL:** none. **Flag:** `improve`. **Package:** SM.

#### F13. ״הנחיות לסיכום״

- **The course sheet**, also in ״הגדרות הקורס״ under ״הנחיות לסיכום״.
  - Title ״הנחיות לסיכום · ״{course}״״.
  - Line ״חלות על כל הרצאה חדשה בקורס ועל ״לכתוב את החלק מחדש״. סיכומים קיימים לא משתנים מעצמם.״
  - ״אורך״, one of three: ״קצר יותר״ · ״רגיל״ · ״מפורט יותר״. Under ״מפורט יותר״: ״כל סיכום חדש בקורס יעלה כ-20% יותר.״
  - ״דגש״, up to 2: ״יותר טבלאות״ · ״דגש על מנגנונים״ · ״דגש על מספרים״ · ״דגש קליני״.
  - ״הנחיות נוספות״, up to 500 characters, placeholder ״למשל: לכל תרופה מנגנון, התוויות ותופעות לוואי״.
  - ״לשמור״, and under it ״עודכן · {name} · {date}״. A change goes into the day's inbox row (F7).
- **On upload.** An optional field ״הנחיות להרצאה הזו״ (up to 300 characters), with the read-only line ״הנחיות הקורס: {choices}״ above it. It is **sent with the lecture's insert**, so the automatic start of writing can never beat it.
- **Server.**
  - `study_writing_input` returns the course and lecture instructions.
  - `sectionRequest` adds a block ״הנחיות הקבוצה״ after the cached deck, where the corrections block goes (writer.ts:472-474), so the cache holds.
  - SUMMARY_SYSTEM gains one rule: the group's instructions change emphasis, order and length, never accuracy or coverage of the slides.
  - **The length factor** (0.85 · 1 · 1.2, at most ×1.2) feeds `summaryUsd`, `partReserveUsd` and `batchCost` (batch.ts), so upload prices and the check behind "none is refused half way" (batch.ts:23) use the true size.
  - The `part` route gains `memberText` in ROUTE_RULES, since members' words now reach the writer.
- **Model:** the part writer, unchanged.
- **Cost.** About 100 tokens a part. ״מפורט יותר״ on every course adds about $2.04 a month at 12 lectures and $3.40 at 20, inside the protected summaries; the sheet says so.
- **SQL (D 5).**
  - study_courses gains `instructions jsonb not null default '{}'`: `{length, chips ≤2, note ≤500, by, at}`.
  - study_lectures gains `instructions text` with a check of 300 characters, added to study_lectures' insert grant (its comment: "A column the upload adds must be added here too").
  - `study_course_instructions_set(p_course, p_length, p_chips, p_note)`: any member, logged.
  - `study_writing_input` is extended. RLS unchanged.
- **Flag:** `improve`. **Packages:** SM and S (course settings).

#### F14. ״להוסיף חומר״

- **The screen.** `?v=improve&l=<lecture>&t=add`, lazy. Title ״להוסיף חומר״, ״״{lecture}״״ under it, and a segment ״טקסט״ | ״צילום״ | ״קובץ״.
  - Text: up to 20,000 characters, placeholder ״למשל: הערות מהשיעור, או פסקה מספר״, counter ״{n} מתוך 20,000 תווים״.
  - Photo: up to 10, through ״לצלם או לבחור״, scaled to 1,500 px as exam pages are.
  - File: ״PDF או PowerPoint, עד 15 עמודים״. Longer: ״הקובץ ארוך מ-15 עמודים. כדאי להעלות אותו כהרצאה נפרדת.״ with ״להעלות כהרצאה ‹״.
  - ״מאיפה זה?״, placeholder ״למשל: שיעור תרגול 3״, prefilled from the file's name.
  - ״כל הקבוצה תראה את החומר. כדאי להוסיף רק חומר שמותר לשתף.״
  - The button ״להוסיף · כ-${x}״, priced from the input.
  - While it runs: ״קוראים את החומר…״, then ״דקה-שתיים. אפשר לחזור להרצאה בינתיים.״
- **When it is done.** The line under the title (rule 4): ״נוספו {n} קטעים מ״{name}״ ‹״, which opens the material's page.
- **In the reader.** Boxes are named by their source, as recording notes are.
  - Under a paragraph, a one-line box ״מ״{name}״: {first words}… ‹״. A press opens it: the text (at most 80 words), ״מאת {member}״, and ״המקור״ (the quote and the page).
  - An item that differs reads ״מ״{name}״ · שונה מהסיכום ‹״. Opened, it has ״להציע תיקון״, which opens EditPanel filled in: source ״חיצוני״, the material's name as the source note, the item as a starting point. The correction and ״מחלוקת״ flow decides.
  - Items without a place are listed on the material's page under ״בלי מקום בסיכום · {n}״, not in the reader.
  - Each box's menu has ״להסתיר מהקבוצה״ (any member, logged; ״להחזיר״ on the material's page).
- **״חומר שנוסף״.** Rows: the name, who added it, the date, the item count; its author can ״להסיר״. Items a rewrite merged into the text (F17) are marked ״שולב״ there, and their boxes go.
- **When the line is used up:** ״הוספת חומר מושהית עד סוף החודש.״
- **Server.**
  - Op `material` (ai.ts) validates the input, checks the line (`study_tools_begin`) and queues the job.
  - work.ts branch `material` runs **one unit per 5 pages, 5 photos or 6,000 characters, with max_tokens 4,000 a unit**; each unit reserves its true worst case as it starts. Files and photos go to storage under `<group>/material/<id>/`; PDF and PPTX go through the existing readers.
  - A unit sends the lecture's paragraphs (anchors and text, written to the cache once per material) and its share of the material. The answer is checked with zod: `{part, anchor|null, kind: adds|differs, text, quote ≤300, page|null}`.
  - Items are inserted with the server key, and re-anchor by quote after a rewrite.
- **Model.** Route `material`, with the rules `pictures` and `memberText`: Opus 5.5. It may move to Sonnet 5.5 from ״מי כותב מה״ after the owner's comparison; slice 5 builds the material adapter for ״השוואת מודלים״.
- **Cost.** About $0.12 for 3 photos and $0.30 for 15 pages; the worst case is about $0.45.
- **Cap.** 3 materials a member a day (POLICY `material`); at most 20,000 characters, 10 photos or 15 pages; the ״שיפור סיכומים ונושאים״ line; it stops at **70%**.
- **SQL (D 5).**
  - `study_materials (id, group_id, lecture_id, name ≤80, source text|photo|file, pages, chars, state making|ready|failed|held|removed, cost, by, created_at)`.
  - `study_material_items (id, material_id, lecture_id, part_idx, anchor null, gen, kind adds|differs, body ≤600, quote ≤300, page null, hidden_by null, merged_by uuid null, created_at)`.
  - `study_material_hide(p_item, p_hidden)` and `study_material_remove(p_material)` (its author only).
  - `study_tools_begin(p_group, p_kind, p_worst)` and `study_tools_room(p_group)`, which also returns the features `rewrite` and `rewrite_all` for the client.
  - The kind_features rows; the feature `material` set to true.
  - RLS: members of the lecture's group select; no member insert or update; items are written by the server. Storage is private to the group, read through signed URLs as slides are.
- **Copy.** One help row; one line in the privacy page: the material is read by the writer, as pasted recording text is.
- **Flag:** `improve`. **Package:** SM; the boxes render through `blockExtras`.

#### F17. ״לכתוב את החלק מחדש״: a new text, what it kept, approval, versions and undo

One part at a time ships here, in slice 5; the whole lecture comes in slice 7.

- **Entry.** ״לשפר את הסיכום״ ← ״לכתוב חלק מחדש״ (then the part), or the ״תיקון״ tab's ״לכתוב את החלק מחדש ‹״.
- **The sheet.**
  - Title ״לכתוב את החלק מחדש״, with ״החלק ״{part}״״ under it.
  - ״אורך״ and ״דגש״, as in F13.
  - ״לשלב את החומר שנוסף ({n})״, on by default when the part has material items.
  - ״מה לשנות?״, up to 300 characters, placeholder ״למשל: לאחד את שתי הטבלאות של התרופות״.
  - The line ״הנחיות הקורס חלות גם כאן: {choices}״.
  - The button ״ליצור נוסח חדש · כ-${x}״, about $0.27.
- **When it is blocked.**
  - An open correction in the part (`study_edit_proposals_open`): ״יש הצעת תיקון פתוחה בחלק הזה. אפשר לכתוב אותו מחדש אחרי שהיא תוכרע.״
  - A new text for the part is already open: ״כבר יש נוסח חדש לחלק הזה ‹״.
  - The lecture is still being written.
- **While it is written.** ״כותבים נוסח חדש…״, then ״דקה-שתיים. אפשר לחזור להרצאה בינתיים.״ When ready, the requester's footer shows ״נוסח חדש מוכן ‹״. No notification.
- **The preview.**
  - Title ״נוסח חדש · ״{part}״״. A segment ״אחרי״ | ״שינויים״ | ״לפני״; ״שינויים״ is a diff by block.
  - ״מה נשמר בנוסח החדש״, each ✓ or ״חסרים {n}: …״: ״שקפים״ (every slide tag), ״מספרים וערכים״ (every number with its unit), ״מונחים באנגלית״ (every English term), ״תיקונים שאושרו״ (every applied correction's text), ״עובדות מרכזיות״ (each point's quote, matched loosely).
  - Primary ״לשלוח לאישור״, with ״הנוסח יחליף את החלק אחרי אישור מהקבוצה.״ When something is missing, the line before it: ״חסרות עובדות בנוסח החדש. כדאי לבדוק לפני ששולחים.״ Secondary ״לבטל את הנוסח״; the money spent is not returned.
- **Approval (decision 6).** It arrives as a ״הקבוצה צריכה אותך״ approval row (T-2's `approval` kind gains a rewrite variant) and in the inbox: ״נוסח חדש לאישור · ״{part}״״. Any member except the requester presses ״לאשר ולהחליף״ or ״לא לאשר״; what is missing is shown to them first.
- **After the change.**
  - For 14 days, the line under the lecture's title (rule 4's first priority): ״החלק ״{part}״ נכתב מחדש ב-{date} · מאת {name} · לחזור לנוסח הקודם״.
  - **Undo shows only while the rewrite is the part's latest change**, as a correction's ״ביטול״ does (review SEC-1). Undo asks ״לחזור לנוסח הקודם? החלק יחזור לגרסה שלפני השינוי.״ with ״לחזור לנוסח הקודם״ · ״להשאיר״.
  - ״גרסאות קודמות · ״{part}״״ keeps 5 versions a part, each ״{date} · {why}״ with ״לשחזר״. A restore is a new request ($0), approved like one, so it never erases later work silently.
- **What is anchored in the part.**
  - Comments, ׳לא ברור׳ marks, wall entries (study_aids), material items, the edit history, and the anchors of questions and cards move to the new text by their quote. Comments that find no place: a line at the part's end, ״{n} תגובות לא מצאו מקום בנוסח החדש ‹״.
  - Questions and cards stay active when every check passed and their quote is found; only those whose quote is gone are marked stale (as `study_edits_spread` does for corrections, by anchor and part_gen).
  - Point ids carry across by kind, subject and the quote found in the new text, so coverage holds and the planner does not buy questions the bank already has.
  - Material items merged into the text are marked ״שולב״.
- **Server.**
  - Op `rewrite` (ai.ts) validates the request, checks the line and creates the request with its `study_rewrites` rows in the state `making`. **Each part reserves as its unit starts** (worst about $0.49).
  - work.ts branch `rewrite` writes each part through the writer: corrections, course instructions, length and emphasis, the note, and the material items when asked. Its max_tokens is the part writer's own cap for that part (PART_OUT_BASE plus 450 a slide, times the length factor), so a unit takes the time the writer already takes.
  - The points are read again inside the unit, **under kind `rewrite`**, before the checks run (`shared/study/rewriteChecks.ts`, pure and unit-tested; the client renders them with it).
  - The change is applied by `study_private.rewrite_apply`, server key only (W2): a new generation, the old text into study_section_versions, the anchor map, the remap, the point ids.
- **Model.** Route `rewrite`, following `part` (Opus 5.5), with `memberText`.
- **Cost.** About $0.27 a part: the deck written to the cache $0.075, pictures $0.026, the old text $0.008, about 5.1k tokens out $0.102, points read again about $0.05. Worst about $0.49.
- **Cap.** **2 requests a member a day** (POLICY `rewrite`; `dailyRef` is the request): a request is one part in slice 5 and a whole lecture in slice 7. The ״שיפור סיכומים ונושאים״ line; it stops at **70%**.
- **SQL (D 5).**
  - `study_rewrites (id, request_id, lecture_id, part_idx, gen_from, length, chips, note ≤300, with_material, state making|ready|waiting|applied|undone|dropped|failed|held, draft jsonb, checks jsonb, cost, requested_by, approved_by, applied_gen, undo_until, created_at, decided_at)`.
  - `study_section_versions (lecture_id, part_idx, gen, body, made_by writer|rewrite|undo, rewrite_id, created_at; pk (lecture_id, part_idx, gen))`.
  - `study_anchor_maps (lecture_id, part_idx, gen_from, gen_to, map jsonb)`.
  - `study_rewrite_approve(p_id, p_yes)`, which refuses the requester; `study_rewrite_undo(p_id)`, any member within 14 days and only while the rewrite is the part's latest change.
  - `study_private.rewrite_apply`.
  - The features `rewrite` and `rewrite_all`, both **false** until the owner has tried one part (and, for slice 7, the whole lecture).
  - RLS: members of the lecture's group select rewrites and versions. Members never write study_sections; the server does.
- **Flag:** `improve`; its rows show while the feature `rewrite` is on (read through `study_tools_room`). **Package:** SM.

### Slice 6: topics

#### F15. ״נושאים״ in a course, and automatic filing

- **The segment.** The course page gets ״נושאים״ beside ״הרצאות״ and ״מבחנים ותרגילים״. The segment row shows when `exams` or `topics` is on.
- **Empty state.** ״אפשר לחלק את הקורס לנושאים, כמו ׳אנטיביוטיקה׳ או ׳כליה׳. נושא מאגד כמה הרצאות לתרגול ולקריאה ברצף.״
  - The free suggestions show inline, each with ״להוסיף״ · ״להסתיר״.
  - Primary: ״נושא חדש״.
  - Only when the free suggestions find nothing: ״להציע חלוקה · כ-$0.05״.
- **A row.** ״{topic}״ and ״{n} הרצאות · {q} שאלות״.
- **The ״נושא חדש״ sheet.** ״שם הנושא״ (up to 60 characters); ״הרצאות״, the course's lectures as checkboxes; ״לשמור״. Editing: ״לערוך את הנושא״. Deleting: ״למחוק את הנושא״, which asks ״למחוק את הנושא? ההרצאות נשארות בקורס.״
- **Free suggestions.** `study_topic_suggest_free(p_course)` groups lectures that share 3 or more subject keys (Jaccard ≥ 0.2), named after the most shared subject.
- **Paid suggestions.** Op `topics` (ai.ts) reads the lecture titles and part headings and returns the same kind of suggestion: about $0.05 on Opus, 2 a member a day, from the ״שיפור סיכומים ונושאים״ line.
- **Automatic filing.** A group automation, **on**, free.
  - When a lecture's points are read, `study_private.topic_file` files it into the course topic with the most shared subjects: at least 3, and at least 25% of its subject keys. The topic gets `how='auto'`.
  - The line under the lecture's title (rule 4): ״נוספה לנושא ״{topic}״ · להוציא״ for 7 days, then ״בנושא ״{topic}״ ‹״.
  - Every filing is logged with undo; the automation is ״אוטומציות״ ← ״שיוך לנושאים בקורס״.
- **The word.** ״נושא״ is a topic in a course, as the shipped ״חישוב הנושאים של הקורס״ (ExamView) already uses it. The pulse keeps ״נושא קשה״. Where the context is thin the string says ״נושא בקורס״ (the automation row). The exam unit kind `'topics'` (exam_jobs) is planned, not built; later it counts past-exam questions by these topics.
- **SQL (D 6).**
  - `study_topics (id, group_id, course_id, name ≤60, created_by, created_at, updated_at; unique (course_id, lower(name)))`.
  - `study_topic_lectures (topic_id, lecture_id, position, how hand|auto, added_by, added_at; pk (topic_id, lecture_id))`.
  - `study_topic_save(p_course, p_id, p_name, p_lectures)`, `study_topic_delete(p_id)`, `study_topic_suggest_free(p_course)` and `study_topic_questions(p_topic)` (for the scope `n.<topic>`).
  - `study_private.topic_file(p_lecture)`: server key only, called by the points step.
  - The kind_features rows `topic_sum` and `topics`; the feature `topics` set to true.
  - RLS: members of the course's group select; writes only through these functions, logged.
- **Flag:** `topics`. **Packages:** TP and S.

#### F16. The topic page, ״לקרוא ברצף״ and ״סיכום נושא״

- **The topic page.** `?v=topic&t=<id>`, lazy.
  - Title ״{topic}״, with ״״{course}״ · {n} הרצאות״ under it, and the lectures in date order.
  - Primary ״לתרגל את הנושא · {q} שאלות · בחינם״ (`n.<topic>`, mixed as course sessions are).
  - Secondary ״לקרוא ברצף״: the booklet, the lectures' summaries one after another with a contents list and ״להדפיס״ through PrintDoc. $0, no cap on lectures.
- **The ״סיכום נושא״ card.**
  - Before it is written: ״טבלאות השוואה, מה מתבלבלים ונקודות עיקריות מכל ההרצאות בנושא. כל שורה מפנה להרצאה ולשקף.״ with ״לכתוב סיכום נושא · כ-${x}״.
  - Lectures without points are named on the card: ״בלי ״{a}״ ו-״{b}״: עוד אין בהן עובדות מרכזיות.״
  - While written: ״כותבים את סיכום הנושא…״ and ״דקה-שתיים.״
  - Out of date: ״ההרצאות בנושא השתנו מאז שהסיכום נכתב.״ with ״לכתוב מחדש · כ-${x}״.
  - With more than 8 lectures: ״סיכום נושא נכתב על עד 8 הרצאות. אפשר לחלק לשני נושאים.״ The booklet still works.
- **The topic summary screen.** Title ״סיכום נושא · {topic}״. Sections: ״סקירה״ (at most 120 words), ״טבלאות השוואה״ (1 to 3), ״מה מתבלבלים״ (pairs and how to tell them apart), ״נקודות עיקריות״ (up to 8 a lecture). Every line carries a citation, ״[הרצאה 7 · ש׳ 14]״, which opens the lecture at that slide's paragraph. ״להדפיס״ · ״לתרגל את הנושא״. Opening it again is free.
- **The course.** ״הגדרות הקורס״ gains ״להדפיס את כל הקורס״ (PrintDoc over every ready lecture, $0).
- **Server.**
  - Op `topic_sum` checks the line and queues the job; work.ts branch `topic` runs one unit.
  - **״נקודות עיקריות״ come straight from study_points**: up to 8 a lecture by weight, with their slides. The model writes only the overview, the tables and the confusions: about 3-4.7k tokens, 60-95 s at 50 tokens a second. max_tokens 6,000; the reservation is `estimateUsd(input, 6,000)`.
  - Input per lecture: the points (subject, kind, text, slides), part headings, the summary's tables. Output, checked with zod: `{overview, tables[{title, columns, rows, cites}], confusions[{a, b, how, cites}]}`.
  - **Out of date only when** lectures are added or removed, a part is rewritten, or more than 15% of the topic's points changed. Not for a correction to one paragraph.
- **Model.** Route `topic_sum`, Opus 5.5.
- **Cost.** About $0.20 for 4 lectures and $0.30 for 8 (about 5.5k tokens in a lecture); the worst case is about $0.30.
- **Cap.** 2 a member a day (POLICY `topic_sum`); at most 8 lectures; the ״שיפור סיכומים ונושאים״ line; it stops at **70%**.
- **SQL (D 6).** `study_topic_summaries (topic_id, src_hash, points_seen int, state making|ready|failed|held, body jsonb, cost, by, created_at; pk (topic_id, src_hash))`, where src_hash covers the lecture ids and their generations. Only the server writes; members select.
- **Flag:** `topics`. **Package:** TP.

### Slice 7: the whole lecture at once

- F17's sheet gains the scope ״כל ההרצאה״, and F12's sheet the row ״לכתוב את כל ההרצאה מחדש לפי ההנחיות · כ-${x}״: the way to apply the course's instructions (F13) to an existing summary.
- Over $1, the confirmation (OD17): ״לכתוב מחדש {n} חלקים?״, ״כ-${x} מהתקציב החודשי.״, ״לכתוב״ · ״ביטול״.
- One request, counted once in the daily 2. The deck is cached once: about $1.05 for 5 parts. Each part reserves as its unit starts; parts that cannot start because the line is used up wait, and the request says ״{k} חלקים לא נכתבו, כי התקציב לשיפור סיכומים נגמר החודש.״
- Each part has its own preview; the approver can ״לאשר את כל החלקים שנשמרו בהם כל העובדות״ in one press.
- **SQL:** none new (`request_id` is in D 5). **Flag:** none new: `improve`, with the feature `rewrite_all` switched on after slice 5's gate. **Package:** SM.

---

## 5. Money

The total is **$33 a month**. Lines are caps on kinds of spending, not money set aside; every line draws on the same pool.

### 5.1 The month it is sized on

| | Light month (12 lectures) | Heavy month (20 lectures, the approved example) |
|---|---|---|
| Summaries (about $0.85 each: a 40-slide deck, batch.ts) | $10.20 | $17.00 |
| Points read ahead (about $0.24 each on Opus; about $0.12 on Sonnet 5.5) | $2.88 (Sonnet $1.44) | $4.80 (Sonnet $2.40) |
| **Spent before any member taps** | **$13.08, 40%** (Sonnet $11.64, 35%) | **$21.80, 66%** (Sonnet $19.40, 59%) |
| Left under the 80% stop ($26.40) for members' taps and the tools | $13.32 (Sonnet $14.76) | $4.60 (Sonnet $7.00) |

Said plainly, in this spec and in ״התקציב החודשי״: **in a heavy month, the paid tools and automations work in about the first three weeks.** The suggestions stop around day 19, the tools around day 21, and the last week belongs to practice.

### 5.2 Lines

| Line | Cap | Kinds | Stops at (group spend vs $33) |
|---|---|---|---|
| Summaries (protected) | none | outline, part (share 1); notes 0.8; points, with decision 4 | 100% |
| Practice sets | $12 | practice, solver, reword, style | 80% |
| Uploaded sheets | $6 | the sheet units | 80% |
| Similar questions | $5 | similar | 80% |
| Model comparison | **$3.30, fixed** (OD4 as changed) | lab | 80% |
| **New: ״שיפור סיכומים ונושאים״** | **$4** (`STUDY_TOOLS_MONTHLY_USD`, default 4) | material, rewrite, topic_sum, topics | **70%** |
| **New: ״הצעות אסוציאציה״** | **$1.50** (`STUDY_SUGGEST_MONTHLY_USD`, default 1.5) | wall_auto, wall_try | **65%** |
| No line (existing) | none | mnemonic, ask, var, … | 80% |

### 5.3 The stop order

- **65% ($21.45):** automatic association suggestions and their dry run stop.
- **70% ($23.10):** the summary tools stop. **The last $3.30 before the 80% stop is left for members' own taps**: sets, sheets, similar questions. That is about 16 one-tap sets for the weeks before an exam.
- **80% ($26.40):** every member tap stops.
- **100%:** summaries, and with decision 4 the points read with them.

A unit's worst case is checked before it starts by `study_tools_begin`, as `study_similar_begin` does for similar questions; units reserve as they start (per paragraph, per material unit, per part), and a unit that has started always finishes. The free path comes first in every tool: the booklet before ״סיכום נושא״, the free topic suggestions before the paid ones, the wall's search before drafts, bank questions before a new set.

### 5.4 Points (decision 4)

Six features now depend on the points read ahead: F1's coverage, F11's chips, F15's filing, F16's input, F17's last check and F10's picks. Today they skip from 80%, so a lecture uploaded late in a heavy month gets none of these. The recommendation: compare Sonnet 5.5 for points now (OD11 already names it), move them when the comparison holds (about $0.12 a lecture, saving $1.44-2.40 a month), and let points continue to 100% as part of writing a summary.

### 5.5 New POLICY rows (budget.ts), each a reservation kind

| Kind | Share | Member share | Per day | Notes |
|---|---|---|---|---|
| `material` | 0.7 | 0.4 | 3 | units reserve as they start |
| `rewrite` | 0.7 | 0.4 | 2 | per request (`dailyRef`); parts reserve as they start; the points read again are charged here |
| `topic_sum` | 0.7 | 0.4 | 2 | |
| `topics` | 0.7 | 0.4 | 2 | |
| `wall_auto` | 0.65 | none | none | per paragraph |
| `wall_try` | 0.65 | 0.4 | 1 | once a week per group, by the log |

Alongside them: `toolsMonthlyCap()`, `TOOLS_LINE_KINDS`, `suggestMonthlyCap()` and `SUGGEST_LINE_KINDS`.

**kind_on.** Changed once, the same in sections F and L: it reads a table, `study_private.kind_features (kind primary key, feature)`, seeded with today's cases. Section D only inserts rows: `material` → material, `rewrite` → rewrite, `topic_sum` and `topics` → topics, `wall_auto` and `wall_try` → wall_auto. The owner reruns parts 1 and 10 once, with slice 3 (the first slice that adds a paid kind), and sqlParts.test.ts pins the table instead of two copies of the text. A new kind can no longer fall to `else true` and lose its kill switch silently.

### 5.6 Each feature: cost per use, cap and the monthly worst case (6 members)

| Feature | Cost per use | Cap | Line | Expected a month | Worst a month |
|---|---|---|---|---|---|
| Free round after reading, review rows, the reading modes, related chips, filing, tips, association lines, free topic suggestions, the booklet | $0 | — | — | $0 | $0 |
| One-tap set (5 questions) | about $0.20; up to $0.50 with staged cases; +$0.12-0.24 when the lecture has no points yet | 5 sets a member a day; 40% member share | Practice sets | about $3 | $12 (the line) |
| Association drafts on request (existing kind) | about $0.03-0.04 | 5 a member a day | no line | about $0.60 | unchanged |
| Automatic association suggestions | $0.03-0.04 a paragraph, 10 a run, weekly | stops at 65% | ״הצעות אסוציאציה״ | about $1.50 if on; $0 off | $1.50 |
| Their dry run | about $0.30 | once a week per group; the presser's share | same | — | inside the $1.50 |
| Add material | about $0.12 (3 photos) to $0.30 (15 pages); worst $0.45 | 3 a member a day | ״שיפור סיכומים ונושאים״ | about $1.20 | inside the $4 |
| Rewrite a part | about $0.27; worst $0.49 | 2 requests a member a day; a second member approves | same | about $1.35 | inside the $4 |
| Rewrite a whole lecture (slice 7) | about $1.05 for 5 parts | one request; a confirmation over $1 | same | — | inside the $4 |
| Topic summary | about $0.20 (4 lectures) to $0.30 (8) | 2 a member a day; 8 lectures | same | about $0.80 | inside the $4 |
| Paid topic suggestions | about $0.05 | 2 a member a day; only when the free ones find nothing | same | about $0.10 | inside the $4 |
| ״מפורט יותר״ in a course's instructions | +20% a new summary (about $0.17) | ×1.2 at most | Summaries (protected) | $0 unless chosen | +$2.04 (12 lectures), +$3.40 (20) |
| Points past 80% (decision 4) | about $0.12 a lecture on Sonnet 5.5 | one read a lecture | Summaries (protected) | — | about $0.50-1.00 (the lectures after day 24) |

At the counts above (8 materials, 5 parts rewritten, 4 topic summaries, 2 paid suggestions) the tools come to $3.20-6.15, so the $4 line binds in a busy month, as a cap should. **The new lines' worst case together is $5.50 a month** ($4 + $1.50), all inside the $33. No money is freed in February: the lab line stays $3.30.

**״התקציב החודשי״ in ״שלי״** lists every line, ״שאלות״, ״דפי תרגילים״, ״שאלות דומות״, ״השוואת מודלים״, ״שיפור סיכומים ונושאים״ and ״הצעות אסוציאציה״, each ״כ-$x מתוך $y״, and one plain line: ״בחודש עם הרבה הרצאות, הכלים לשיפור סיכומים נעצרים כשהשימוש של הקבוצה מגיע ל-70%, כדי שיישאר מקום לשאלות לפני המבחן.״ It renders as a lazy slot (SM).

---

## 6. Automations

All of them are on ״שלי״ ← ״אוטומציות״. Under them is the owner's kill switch, `study_private.features`.

| Name (label) | Default | What it does | Cost | Cap | Where it is switched |
|---|---|---|---|---|---|
| ״עובדות מרכזיות מכל סיכום״ (existing read-ahead) | on | marks the key facts of each new summary, once for the group; coverage, ״גם ב-״, filing and topic summaries are built from them | about $0.24 a lecture on Opus, $0.12 on Sonnet 5.5 | with decision 4, continues to 100% with the summary; otherwise skips from 80% | shown read-only; the owner's `points_ahead` |
| ״חזרה על הרצאות״ | on, personal | the rows ״חזרה על ״…״״ after 1, 3, 7, 14 and 30 days | $0 | 1-2 a day, 4 or 8 questions, after the plan's rows | ״אישי״ |
| ״טיפים לתרגול״ | on, personal | one tip or nudge when it applies | $0 | 1 a day; a tip twice at most | ״אישי״ |
| ״הרצאות קשורות״ | on, group | the ״גם ב-״ chips and the footer line | $0 | 8 chips a lecture; ״לא קשור״ hides a pair | ״לכל הקבוצה״ (owner: `related`) |
| ״שיוך לנושאים בקורס״ | on, group; acts once a course has topics | files a new lecture into its best topic | $0 | one topic a lecture; undo | ״לכל הקבוצה״ (owner: `topics`) |
| ״הצעות אסוציאציה״ | **off**, group | weekly drafts for hard-to-remember paragraphs; never posted | $0.03-0.04 a paragraph, $0.30-0.40 a run | **$1.50 a month**, its own line; 10 paragraphs a run; stops at 65% | ״לכל הקבוצה״, after ״לנסות · 2 הרצאות · כ-$0.30״ (owner: `wall_auto`) |

Not adopted: an automatic first set for each new lecture (Decision 2; decision 1(b) is the option), and notifications for drafts, sets or suggestions (in the spirit of OD21).

---

## 7. Build notes

### 7.1 Flags (shared/study/flags.ts)

Six flags, one a slice (slice 7 needs none). Every new screen is lazy and behind its flag.

| Flag (env) | Depends on | Needs SQL section D at |
|---|---|---|
| `practiceFirst` (VITE_STUDY_PRACTICE_FIRST) | `make` | 1 |
| `review` (VITE_STUDY_REVIEW) | `practice`, `today` | 2 |
| `assoc` (VITE_STUDY_ASSOC) | `wall` | 3 |
| `related` (VITE_STUDY_RELATED) | `practice` | 4 |
| `improve` (VITE_STUDY_IMPROVE) | `corrections` (course instructions also need `courses`) | 5 |
| `topics` (VITE_STUDY_TOPICS) | `courses` | 6 |

`review` is named apart from `quizRounds`. The rewrite rows sit behind `improve` and the server features `rewrite` and `rewrite_all`. `requiredSchema` maps each flag to its version of D, and /api/study/health reports it.

### 7.2 SQL: section D, starting part 13

- Section D goes at the end of study-schema.sql. Add `"D"` to `STARTS` in tools/sql-parts.mjs. Part 12 is 136,508 B of the 170,000 limit and D is about 60-80 KB, so it gets a part of its own.
- Each version adds to the last; the owner reruns part 13 for each slice (it is idempotent).
- Slice 3 also changes `kind_on` in sections F and L (§5.5), so the owner reruns parts 1 and 10 once then.

| Version | Slice | Contents |
|---|---|---|
| D 1 | 1 | `study_my_practice_step` (with coverage), `study_course_coverage` (read-only) |
| D 2 | 2 | study_member_prefs: `review`, `review_skip`; `study_my_review`, `study_review_pref` |
| D 3 | 3 | `study_wall_best`; study_aid_drafts: `src_text`, `auto`; study_group_autos, study_auto_log (90 days), `study_auto_set`, `study_auto_undo`; `study_private.wall_auto_pick`; `study_private.kind_features` and its rows; feature `wall_auto`; the cron jobs; notify kind `auto_changed` (also in section R's list) |
| D 4 | 4 | `study_subject_key`, its index, `study_related`, study_related_hidden, `study_related_hide`, `study_subject_questions`; feature `related` |
| D 5 | 5 | study_courses.instructions, study_lectures.instructions (in the insert grant), `study_course_instructions_set`, `study_writing_input` extended; study_materials, study_material_items, `study_material_hide`, `study_material_remove`; `study_tools_begin`, `study_tools_room`; study_rewrites (with request_id), study_section_versions, study_anchor_maps, `study_rewrite_approve`, `study_rewrite_undo`, `study_private.rewrite_apply`; features `material` (true), `rewrite` and `rewrite_all` (false) |
| D 6 | 6 | study_topics, study_topic_lectures, study_topic_summaries, `study_topic_save`, `study_topic_delete`, `study_topic_suggest_free`, `study_topic_questions`, `study_private.topic_file`; feature `topics` |

**RLS pattern, the same for every new table:** RLS enabled; the select policy is `study_is_member(group_id)`, or membership through the lecture; no member insert, update or delete policies; members change data only through security-definer functions that check membership and write to the log; what the server writes (sections, material items, topic summaries, drafts, rewrites) goes through the server key and `study_private` functions, which are not exposed; per-member data (study_member_prefs) stays own-row only; every function is granted to `authenticated`, nothing to `anon`.

### 7.3 Server

- No new Vercel functions: api/study keeps 6 of Hobby's 12.
- New ops in ai.ts's OPS map, each with `assertSchema`: `material`, `topics`, `topic_sum`, `rewrite`, `wall_try`. The existing `mnemonic` gains `{text?}`.
- New branches in work.ts: `material`, `topic`, `rewrite`, `wall_auto`. They keep maxDuration 300, stop 25 s before the deadline, never run past 270 s, keep the 330 s lease, and each unit's worst output finishes within 120 s (sheets.md:69-70): material 4k tokens, topic 6k, a rewritten part at the part writer's own cap.
- **Routes.** New keys `material` (pictures, memberText), `rewrite` (follows `part`, memberText), `topic_sum` and `topics`, added to section Y's `study_model_set` list (ROUTE_KEYS, read by models.test.ts) and to ROUTE_NAMES with COPY rows: ״קריאת חומר שנוסף״, ״כתיבת חלק מחדש״, ״סיכום נושא״, ״הצעת נושאים״. `part` gains `memberText`. Under OD10 they may move only to another Claude model until a comparison exists. Slice 5 builds the `material` adapter for ״השוואת מודלים״ (the owner rates it; OD6 keeps members on short answers).
- Every new kind has a POLICY row (§5.5); without one, reserve answers 500.
- New pure modules with unit tests: `shared/study/tips.ts`, `shared/study/rewriteChecks.ts`, the subject key (shared with SQL's `study_subject_key`), and today.ts's new row.

### 7.4 Bundle: entry 406,983 of 410,000 B (3,017 B left), before the copy rewrite merges

- **Re-measure after the copy merge.** If less than 2.5 KB is left then, WP1's planned 6 kB move out of the entry goes **before slice 1**; otherwise before slice 3.
- **Packages** (new owners, slot-only, hard entry caps): PF 300 B (tips, PracticeCard, ExamCard), RV 700 B (the ״תצוגה״ button through its slot, the reading modes, AutosScreen, review rows), MN 300 B (WallLine, the suggestion pieces), XR 300 B (RelatedChips, RelatedSheet), SM 400 B (ImproveSheet, MaterialScreen, MaterialBox, InstructionsSheet, RewriteScreen, VersionsSheet, the budget lines), TP 200 B (TopicsTab, TopicScreen, TopicSummaryScreen). None is named D, which is the guide's.
- **What lands in F**, the entry, which no package cap sees: six flags with their requiredSchema entries, the routes (`?v=autos`, `improve`, `topic`) and their back labels, the six slot mounts. About 0.6-1.0 KB, for **2.1-3.2 KB in all**.
- tools/study-bundle.mjs gains the six packages in SLOT, COMPONENT, LIB, SHARED, PACKAGE_CAP and SLOT_ONLY, with shared/study/tips.ts under PF and rewriteChecks.ts under SM; otherwise `ownerOf` books them to F. LectureView is in no COMPONENT list, which is why the ״תצוגה״ button renders through RV's slot.
- `study-bundle` runs on every slice.

### 7.5 Copy

- Glossary rows in COPY.md: ״אחרי הקריאה״; ״ליצור 5 שאלות״; bank rounds ״לתרגל {n} שאלות · בחינם״ against sets' ״לפתור״; ״חזרה על ״…״״ with ״קראת אתמול״; ״תצוגה״ and ״קריאה רגילה · רק כותרות וטבלאות · חזרה מהזיכרון״; ״אוטומציות״; ״אסוציאציה · …״ and ״טיוטה של Claude״ (existing); ״אסוציאציות לטעויות של הסבב״; ״גם ב-״, ״הרצאות קשורות״ and הפניה (never קישור); ״לשפר את הסיכום״; ״להוסיף חומר״ and boxes named ״מ״{name}״״; ״הנחיות לסיכום״ with ״אורך״ and ״דגש״; ״לכתוב את החלק מחדש״, ״נוסח חדש״, ״מה נשמר בנוסח החדש״, ״עובדות מרכזיות״; ״גרסאות קודמות״ and ״לחזור לנוסח הקודם״; ״נושא״ in a course (״נושא בקורס״ where the context is thin); ״סיכום נושא״; ״לקרוא ברצף״; the budget lines ״שיפור סיכומים ונושאים״ and ״הצעות אסוציאציה״.
- The route names (§7.3) get COPY rows too.
- No new jokes.
- These strings, and the guide's (F4), land after the copy-rewrite workflow merges.

---

## 8. Release slices, in order

| # | Slice | Members get | Flag | SQL | What the owner does | Gate to the next slice |
|---|---|---|---|---|---|---|
| 1 | Practice first | the after-reading card (free from 5 questions; one tap of 5 at its computed price), ״היום״'s practice card and exam card, course coverage, tips and nudges, the guide's step in place of S4 and its new lines, the help row | VITE_STUDY_PRACTICE_FIRST | D 1 (read-only) | answer decisions 1 and 4; after the copy merge, check the entry room (WP1's move first if under 2.5 KB); run part 13; set the flag on Preview; try it on a phone | same-day practice measured for 2 weeks (§12) |
| 2 | Remember over time | review rows, ״תצוגה״ with its three reading modes, ״אוטומציות״ (personal rows) | VITE_STUDY_REVIEW | D 2 | answer decision 2; rerun part 13; set the flag | ״היום״ stays within the minutes chosen; the plan's rows are untouched; review rows get finished; WP1's move done before slice 3 (engineering) |
| 3 | Associations | lines under paragraphs, Claude's draft line, list mode, ״מה קשה לזכור?״ on the wall, the round's end line, the cards' ask, automatic suggestions (off) with a dry run | VITE_STUDY_ASSOC | D 3, with the cron jobs and kind_features | answer decisions 5 and 8; rerun part 13, and parts 1 and 10 once; check that Vault holds the server key (it does for notifications); set the flag | the owner reviews one dry run's drafts before anyone switches suggestions on |
| 4 | Related lectures | ״גם ב-״, the footer line, practice by subject | VITE_STUDY_RELATED | D 4 | rerun part 13; set the flag | recall measured on 3 real courses before release; ״לא קשור״ under 15% of chips |
| 5 | Improve a summary | ״לשפר את הסיכום״, course and upload instructions, ״להוסיף חומר״, ״לכתוב את החלק מחדש״ (one part, with the added material merged), approval, versions, undo, the budget lines in ״שלי״ | VITE_STUDY_IMPROVE | D 5 | answer decisions 3 and 6; rerun part 13; optionally set STUDY_TOOLS_MONTHLY_USD; set the flag; rewrite one part of one lecture, then switch the feature `rewrite` on | material placed correctly in a review of 3 lectures; rewrites undone under 10% in the first month |
| 6 | Topics | ״נושאים״, filing, the topic page, ״לקרוא ברצף״, ״סיכום נושא״, the course print | VITE_STUDY_TOPICS | D 6 | answer decision 7; rerun part 13; set the flag | one topic summary checked against its lectures |
| 7 | The whole lecture at once | ״כל ההרצאה״ in the rewrite sheet; ״לכתוב את כל ההרצאה מחדש לפי ההנחיות״ | none (improve) | none | rewrite one whole lecture, then switch the feature `rewrite_all` on | — |

Every slice lands on dev behind its flag, with unit tests and an e2e flag set, and goes to production with the next release (main is at eed179e).

---

## 9. Owner decisions (8)

1. **How practice starts after reading.**
   - (a) **One tap, 5 questions, about $0.20 (the price computed), from the sets line.** Recommended.
   - (b) (a), plus a group automation ״סט ראשון לכל הרצאה חדשה״, off by default, about $0.20-0.32 a lecture from the sets line. It reverses Decision 2 only for a group that switches it on.
   - (c) One tap of 10 questions, about $0.40.
2. **Review rows on ״היום״.**
   - (a) **On for everyone, free: 1-2 lectures a day, 4 or 8 questions by the minutes chosen, after the plan's rows.** Recommended.
   - (b) Off until each member turns them on.
3. **Money for the summary tools (״שיפור סיכומים ונושאים״).**
   - (a) **$4 a month, stopping at 70%, so the last $3.30 before the 80% stop stays for members' taps.** Recommended.
   - (b) $3, the same stop.
   - (c) $6, with the sets line lowered to $10.
4. **Points (״עובדות מרכזיות״) after the 80% stop.**
   - (a) **They continue to 100% as part of writing a summary, and move to Sonnet 5.5 once the comparison OD11 already names holds (about $0.12 a lecture).** Recommended: six features depend on them.
   - (b) Keep today's rule: Opus, skipping from 80%.
5. **Automatic association suggestions.**
   - (a) **Off by default, a dry run first, their own line of $1.50 a month.** Recommended.
   - (b) On from the start, with the same cap.
   - (c) Not built: drafts on request only.
6. **Applying a rewritten part.**
   - (a) **A second member always approves; undo while it is the part's latest change.** Recommended: a correction to one paragraph already needs another member's approval.
   - (b) Directly when everything was kept (one part only, never a whole lecture), otherwise a second member.
7. **The topic summary.**
   - (a) **A synthesis (tables, ״מה מתבלבלים״, key points from the points) at about $0.20-0.30, plus the free booklet.** Recommended.
   - (b) The booklet only.
8. **Who can switch group automations.**
   - (a) **Any member, logged, with one inbox row a day for the group.** Recommended.
   - (b) The owner only.

A merged full text of a topic (the first spec's 8(b)) is dropped: about 70k tokens in and 20-30k out, $0.70-0.90, and 400-600 s of output, which no unit can hold.

---

## 10. Risks

1. **Entry size.** 3,017 B left before the copy rewrite, which moves the number. Mitigations: re-measure after the merge; WP1's 6 kB move before slice 1 if under 2.5 KB; slot-only packages with hard caps; F's own share counted (§7.4); `study-bundle` on every slice.
2. **Money in heavy months.** The tools work in about the first three weeks. Mitigations: the 65/70/80% stop order, the practice band of $3.30, two capped lines, per-unit reservations, Sonnet for points and material after their comparisons, and the plain line in ״התקציב החודשי״.
3. **A rewrite breaks anchored things.** Mitigations: remapping by quote; point ids carried; only questions whose quote is gone go stale; a second member approves; undo only while the rewrite is the latest change; versions restore as new requests.
4. **A rewrite drops facts.** Mitigation: five free checks, shown to the approver first.
5. **Material rights and privacy.** Mitigations: the sharing line, a line in the privacy page, ״להסתיר מהקבוצה״, ״להסיר״, and `memberText` on every route that carries members' words.
6. **A cluttered reader.** Mitigations: one line under the title, one-line boxes, two extras a paragraph, 8 of each kind a lecture, ״+{n}״, a switch for each kind, and ״חזרה מהזיכרון״ hides them all.
7. **Too many concepts.** Mitigations: no new tab, features at the point of need, review folded into ״החזרה של היום״, and the guide's new step replaces one instead of adding one.
8. **Noisy related lectures or wrong filing.** Mitigations: normalised keys, recall measured on 3 courses, the rarity cut at 40%, ״לא קשור״, filing thresholds, undo, the log.
9. **״נושא״ has three meanings** (the pulse's, the group challenge's, a course's). Mitigations: the pulse keeps ״נושא קשה״, the challenge keeps its parts, and thin contexts say ״נושא בקורס״.
10. **Load on the work function.** Four new branches share the 300 s limit. Mitigations: the leases, stopping 25 s early, and every unit's worst output inside 120 s.
11. **Device-only state.** The reading mode, the tips seen and the nudges live in localStorage; each read is wrapped, and the page works without them.
12. **Kill switches that turn themselves off.** Mitigation: `kind_on` reads one table (§5.5), pinned by sqlParts.test.ts.

---

## 11. Out of scope

- Writing questions or cards without a tap (Decision 2), unless decision 1(b) is chosen.
- Writing sets on the server (OD19), course sets (OD8), a new tab (OD1).
- Personal versions of a summary and a style per member. (״רק כותרות וטבלאות״ is a reading mode, not a version.)
- A model-written merged full text of a topic (§9).
- Members editing a summary by hand (W2). Corrections remain the manual path.
- URLs inside summaries (קישור stays a URL), and a graph view of related lectures.
- Recordings as material: recordings keep their own path.
- Notifications for ready drafts, sets, new texts or suggestions.
- Any money from the comparison line in February: it stays $3.30 (OD4).

---

## 12. Measures (from the database, monthly)

All are computed as group totals, with the pulse's floor of 3 members, never per member: members' answers are private (״התשובות גלויות רק לך״).

1. **Practising on reading day:** the share of ״✓ קראתי״ followed by 5 or more answers on that lecture within 24 hours. Target: 50%.
2. **Second solve:** the share of members' own sets solved again within 4 days. Target: 30%.
3. **Review:** the share of due review rows finished within 2 days. Target: 60%.
4. **Associations:** paragraphs with an association line, requests a week, ״נתקע לי״ votes a week. All should rise.
5. **Summary tools:** spend against the $4 line and the $1.50 line, the day each stopped, rewrites undone within 14 days (under 10%), ״לא קשור״ per 100 chips (under 15%).
6. **Calm:** new cards on ״היום״ a day (at most 1); tips and nudges a member a week (at most 4).

---

## Critic: applied

| # | Finding | Where it is now |
|---|---|---|
| 1 | Money sized for a light month | §5.1 re-based on 20 lectures; §5.3 stop order with a practice band; decision 4 (points); §5.6; the plain line in ״התקציב החודשי״ |
| 2 | Two primaries and a lost ״סט חדש״ | §2 rule 2; F2 (secondary while the list has rows; state 4 keeps PracticeCard; the group's sets in every state) |
| 3 | The guide talks members out of it | F4 (the make buttons' line, the empty line, ״סט חדש״ throughout, mini-guides, HINTS, the group's reason) |
| 4 | Improving summaries comes last | F17 one part in slice 5 with ״לשלב את החומר שנוסף״; the whole lecture and F12's instructions row in slice 7 |
| 5 | Prices, reservations, unit time | F14, F16, F17, §5.5-5.6 (units, max_tokens, 8-lecture cap, per-part reservations, requests counted, points under `rewrite`) |
| 6 | Review rows crowd the plan | F5 (after `lane`, sized to the minutes, past exams skipped, overdue steps merged) |
| 7 | Suggestions' price and cap | F10 ($0.03-0.04, per-paragraph reservations, the dry run's policy, the used-up line) |
| 8 | Instructions move the protected line | F13 (length one of three, the effect shown, the length factor in batch.ts) |
| 9 | The one-tap price | F1 (computed from `requestUsd` and `pointsUsd`) |
| 10 | Rewrite review, undo and cascade | decision 6(a) is now a second member always; F17's undo, point ids, stale questions |
| 11 | A crowded reader, undercounted words | §2 rules 4 and the word count; F14's one-line boxes; caps a lecture |
| 12 | Two names for one thing | F11's toast, bank rounds ״לתרגל״, F2's state 1, ״טיוטה של Claude״, ״נוסח חדש״, boxes named by source, ״לכתוב את החלק מחדש״, ״מה נשמר בנוסח החדש״, ״עובדות מרכזיות״, the two budget lines, ״תנו לי 3 מצחיקות״ everywhere, one path to ״אוטומציות״, ״נושא בקורס״ |
| 13 | Hebrew | every listed line rewritten as proposed |
| 14 | Associations stay rare | F8 (one vote, the author's own entry, Claude's draft line, CardHint) |
| 15 | The guide step | F4 (replaces S4; S1, S9, new, S2, S8) |
| 16 | Entry chunk | §7.4 |
| 17 | kind_on | §5.5, §7.2 (rerun parts 1 and 10 with slice 3) |
| 18 | Routes, members' text, the comparison | §7.3, F13, F14 |
| 19 | The course page's money line | F3 (dropped) |
| 20 | Free path from 5 | F1 |
| 21 | Busy feedback, uncapped nudges | F8 (the round's end line), F4 (nudges in tips.ts) |
| 22 | Topic summary out of date | F16 |
| 23 | Cached drafts for free text | F9 |
| 24 | Lecture instructions race | F13 (sent with the insert, in the grant) |
| 25 | Merged topic text | dropped (§9) |
| 26 | Smaller items | F2 (two exams, the `again` entry), F15 (inline free suggestions), F7 (daily inbox row, 90-day log), F1 (coverage from the function), F16 (lectures without points), F13 (chips), §7.1 (`review`, `related` after `practice`), F11 (normalised keys, recall), F10 and §12 (the floor of 3), T7, F7 (`auto_changed` in section R), F6 (״רק כותרות וטבלאות״) |

## Critic: rejected

1. **Finding 1, fix 3 as written** (tools stop at 65%, or a reserve formula against the sets line): replaced by a flat 70% stop, which leaves members' taps $3.30 to themselves and is one number the owner can check.
2. **Finding 12, ״פרק״ for a course's topic**: ״נושא״ stays, because ExamView's shipped ״חישוב הנושאים של הקורס״ already uses it for the same thing; thin contexts say ״נושא בקורס״.
3. **Finding 21, the association after the second miss on a paragraph**: the round's end line was chosen instead, so nothing ever sits between an answer and ״הבא״.
4. **Finding 26, defining ״מונחים באנגלית״**: the chip is dropped instead, since SUMMARY_SYSTEM already keeps names in English exactly as the lecture writes them and forbids English doublets, so the chip could only conflict with it.
5. **Finding 26, keeping the ״לא קשור״ rows 90 days**: only the log is pruned; study_related_hidden is the hidden pairs themselves, bounded by the pairs that exist, and pruning it would bring hidden chips back.
