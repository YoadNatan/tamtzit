# הדוקטור: a personal chat on every screen (VITE_STUDY_DOCTOR, SQL section DR)

Phase 1 of the chat proposal (`scratchpad/proposal/proposal.html`, rows צ1 to
צ11, the privacy box "פרטיות, בשתי השיחות", mockups א to ד, ו and ז), built
on `feat/doctor` from 8 Dec 2026. One assistant, **הדוקטור**, opens from
every screen, knows what is on it, works in three modes and replaces
"לשאול" wherever the flag is on. Not in this build: the group chat, agents
that act, voice, and the weights of "סט חדש" files.

Any mode in one chat ("אוטומטי") and an easier way to the chats: built on
`feat/doctor-modes`, 9 Dec 2026, with no SQL (see "Modes in one chat").
Then, on the same branch and again with no SQL, answers the member's way:
settings for the answers and the view, actions under each answer, starters
that fit the screen, and chats in groups with a search (see "Answers their
way").

## Decisions (Yoad, 8 Dec 2026)

1. A floating button on every screen; the list of chats is inside "יחד" (a
   row) and in the chat's own header. No new tab.
2. Personal chats are stored on the server, visible only to their owner,
   kept 30 days after their last message unless pinned, and deletable.
3. Only inside the chat may the assistant speak in the first person. The
   rest of the app never says "I" (COPY.md's rule, updated).
4. Answers may go beyond the slides; every such part is marked "לא מהשקפים".
5. The chat has its own monthly line out of the $80 month:
   `STUDY_CHAT_MONTHLY_USD` (default 20). Each person may send the doctor up
   to 40 messages a day.
6. Phase 1 first; the group chat after it.

Naming: the assistant is **הדוקטור**; its entry is the AI sparkle (an SVG
in `Icon`, never an emoji) and the word "הדוקטור". The modes are **תרגול**,
**הסבר** and **העמקה** (code: `practice`, `explain`, `deep`); the levels
**בסיס**, **רגיל**, **מעמיק** (`basic`, `normal`, `advanced`). Later agents
(המנטור, המסכם, הבודק) are not built; every message carries an `agent` key
(`doctor` now) so they can join the same tables.

## Status and flags

| What | Flag | SQL | State |
|---|---|---|---|
| The button, the chat, the picker, "לדבר על זה", the chats list, the memory | `VITE_STUDY_DOCTOR` | DR 1 (part 15) | Built on `feat/doctor` |

- `VITE_STUDY_DOCTOR` needs nothing else to be on; `requiredSchema` gains
  `DR: 1` and `K: 2` (the ask grounding it shares). With it off, every screen
  is exactly as before: "לשאול" stays where it was, and no doctor code runs.
- Server switch (a row in `study_private.features`, created **on**):
  `doctor`. Off: op `chat` answers 403 `off` and the chat says
  "הדוקטור לא זמין כרגע." (the chats stay readable).
- Server setting (Vercel): `STUDY_CHAT_MONTHLY_USD`, the chat's monthly line
  (default 20; `chatMonthlyCap()` in `server/study/budget.ts`).
- Route key `chat` (memberText: members' own words go only to providers
  approved for them), so the owner can route it in "השוואת מודלים" like
  `ask`; unrouted, it runs on the default model.

## Modes in one chat (Yoad, 9 Dec 2026)

Asked for: switching between תרגול, הסבר and העמקה in the same chat, or
letting the app pick from the request and its context, and a clearer way
to one's chats. The mode belongs to each message, not to the chat: every
request already carries `mode`, every stored message already has its
`mode`, and `study_doctor_open` already sets the chat's mode to its last
message's. So nothing changed in SQL or in the op's checks.

- **The pill** over the composer says how the next answer comes:
  "אוטומטי" (the default) or one mode. It opens the sheet "איך הדוקטור
  עונה": אוטומטי, הסבר, העמקה, תרגול as a radio group, each with one line;
  the level (בסיס, רגיל, מעמיק); "אפשר להחליף בכל רגע, באותה שיחה."; and "מה
  הדוקטור זוכר". Beside the pill: "רמה: …" when the level is not רגיל.
- **אוטומטי** picks the mode of each message on the phone, from its words
  (`src/study/lib/doctorMode.ts`, `cueOf`; no model call, so it is instant,
  free, and the same while typing as when sent). In order: practice words
  (תרגול, "לבחון אותי", "תן לי שאלה", "שאלה הבאה", quiz) → תרגול; "simpler"
  words (לא הבנתי, בפשטות, בקצרה, לסכם) → הסבר; depth words (לעומק, מנגנון,
  פתופיזיולוגיה, הקשר בין, ההבדל, לעומת, קליני, מעבר לשקפים) → העמקה;
  explain words (הסבר, דוגמה, "מה זה") → הסבר. A message that asks nothing
  new ("ומה עם NKCC1?") goes on in the chat's last mode; the first message
  starts in הסבר. Acts bring their own: "שאלה הבאה" and "רמז" → תרגול, "לדבר
  על זה" → הסבר. While typing, the pill shows what is coming ("אוטומטי ·
  העמקה").
- **A mode picked** stays picked until changed: on the phone
  (`localStorage` `study-dr-pick`) and in the memory (`study_doctor_prefs_set`,
  so the memory shows it). Picking "אוטומטי" removes the memory's mode
  (`study_doctor_forget` with `mode`). In a picked mode, a suggestion or an
  act that asks for another mode moves the pill with it ("לדבר על זה" from
  תרגול → הסבר).
- **What it looks like**: each answer has its mode's tag beside "הדוקטור";
  a line "עוברים להעמקה" (or להסבר, לתרגול) stands before the message that
  changed the mode; every suggestion and starter has a dot in the colour of
  the mode it will be answered in (`chipMode`: the words' own cue, else the
  pick, or in אוטומטי the chat's last mode). Colours: הסבר and אוטומטי the
  accent, העמקה `--fun`, תרגול `--group`.
- **The cache**: one frozen system base for every mode and level, and the
  mode and level as the last block, so a switch in the same chat reads the
  deck and the summary from the cache again (see "The prompts").

## Answers their way (Yoad, 9 Dec 2026)

Asked for: the doctor's look, how it works and how it can be set, "at the
highest level". Built on `feat/doctor-modes` after "Modes in one chat", with
no SQL and no new op: the settings live on the phone and go with each
request.

- **The sheet** "איך הדוקטור עונה" (the pill) has three parts, each under a
  quiet heading:
  - "מצב": the four modes (as before), "אפשר להחליף בכל רגע, באותה שיחה."
    and the level (בסיס, רגיל, מעמיק).
  - "התשובות": אורך (קצר, רגיל, מפורט); מונחים (כמו בשקפים, or גם בעברית:
    the term as the slides write it and, the first time, its Hebrew name);
    "נקודה למבחן" (on by default: one line worth keeping for the exam, in a
    yellow box "למבחן:", when the material has one); "שאלת בדיקה בסוף" (off
    by default: a short question to check oneself, in a box "לבדיקה:", in
    the accent colour).
  - "תצוגה": גודל הטקסט (קטן, רגיל, גדול: the chat's own text sizes, through
    `data-size` on the layer) and "הצעות להמשך" (on by default; off hides
    the model's follow-ups only, never "שאלה הבאה", "לבחון אותי על זה" or
    "נראה לי שזה לא נכון").
  - "ההגדרות נשמרות במכשיר הזה." and, once anything differs, "לחזור להגדרות
    הרגילות" (toast "ההגדרות חזרו לרגילות.").
  - Beside the pill, what differs: "רמה: …", "תשובות קצרות" or "תשובות
    מפורטות", "מונחים גם בעברית".
- **Where they live**: `src/study/lib/doctorStyle.ts`; `localStorage`
  `study-dr-style`, only while something differs from the defaults
  (`{length: "normal", terms: "en", exam: true, check: false, size: "m",
  follow: true}`). A request carries `style: {length, terms, exam, check}`
  only when one of those four differs (`styleBody`); the size and the
  follow-ups never leave the phone. The server checks it (`readStyle` in
  `chat.ts`: an unknown key or value is 400 `bad input`) and writes it into
  the last system block with the mode and the level (`chatModeText(mode,
  level, style)`, `styleLines`), so a change reads every cached block from
  the cache again. תרגול gets neither box: it asks its own questions.
- **Under an answer**: "העתקה"; under the last answer also "תשובה אחרת" (the
  same message again, "לענות שוב, בדרך אחרת", in that answer's mode) and
  "עוד", a sheet "עוד על התשובה" with two parts: "בדרך אחרת" (להסביר שוב
  בפשטות, לסכם בקצרה בנקודות, לסדר את זה בטבלה, להרחיב לעומק, לתת דוגמה
  קלינית, and "לבחון אותי על זה" when the chat has material), each with the
  tag of the mode it is answered in, and "השיחה" (לסכם את השיחה עד כאן;
  להעתיק את כל השיחה: the title, then each message under who wrote it, the
  answer's mode beside "הדוקטור", and a question with its options and
  result; copied in the tap itself, so a phone allows it).
- **Starters that fit**: the three starters follow the most specific chip
  (`startersFor`): a paragraph, a slide, a question, several questions,
  "הטעויות שלי", a set, an exam, a course's topic; with a lecture or
  nothing, the general three. Each keeps its mode (הסבר, העמקה, תרגול: all
  27 pinned by `doctorMode.test.ts`); the תרגול starter asks for a question
  at once (`act: next`).
- **The flow**: the follow-ups and "נראה לי שזה לא נכון" sit right under the
  last answer, in the same scroll (no empty gap on a wide screen); in תרגול
  a quiet line "תשובות נכונות בשיחה: N מתוך M" (the questions answered in
  this chat). New messages fade in, and three breathing dots show while it
  writes (neither under reduced motion). Scrolled up more than 240 px from
  the end: a round "לסוף השיחה" over the send button (not in the middle,
  where toasts show).
- **The chats**: grouped under מוצמדות, היום, השבוע and קודם; from 4 chats, a
  search by title ("לחפש בשיחות", any case) and a filter by the last mode
  ("לפי מצב": הכול, הסבר, העמקה, תרגול); "אין שיחות שמתאימות לחיפוש." when
  nothing fits.
- **The boxes**: `SummaryView` maps "> **למבחן:** …" to `.a-callout.exam`
  (the warning colours) and "> **לבדיקה:** …" to `.a-callout.check` (the
  accent), beside the existing "לא מהשקפים".

## The data (SQL section DR 1, part 15)

Two letters because every single letter is taken (`A` is the empty
identity placeholder). The section's first statement stops with a message
when F, Q 3, K 2, S 2, L 1 or Y 1 is missing.

| Table | What | Who reads | Who writes |
|---|---|---|---|
| `public.study_doctor_chats` | a chat: owner, group, `kind` (`personal` only; the group chat later), title, mode, level, context chips (ids only), `pinned`, created/updated | the owner (RLS `user_id = auth.uid()`) | the server through `study_doctor_open` (member token + server key); the owner may delete (RLS) and pin (`study_doctor_pin`) |
| `public.study_doctor_messages` | a message: chat, owner, `role` (`member`/`doctor`), `agent` (`doctor`), mode, level, body, context chips, `question_id` (a bank question shown or talked about), `meta` (follow-ups, sources, stop, a quick question's stem and options), `thread` (null: the chat itself; for later) | the owner | only the server, `study_doctor_add` (member token + server key): the phone can never write the doctor's side, so the history the model reads is the server's own |
| `study_private.doctor_quick_keys` | a quick in-chat question's key and why, and the member's one answer | nobody (no grant) | `study_doctor_quick_key` (server key); `study_doctor_quick_answer` returns it only after the answer is stored |
| `public.study_doctor_prefs` | per member and group: mode, level, `memory_on`, hidden memory items | the owner | `study_doctor_prefs_set`, `study_doctor_forget` |

Functions for members (authenticated): `study_doctor_pin`,
`study_doctor_prefs_set`, `study_doctor_forget` (one item, or `*` for all),
`study_doctor_memory` (the items, each with its source),
`study_doctor_quick_answer`, `study_doctor_question` (one bank question that
fits, **without its key**), `study_doctor_questions` (the context's questions
by id, in the order asked: stem, options, slides, whether practice may show
it, and their last answer; the key, the explanations and the takeaway only of
the ones they answered; none that an open live quiz holds, none of another
group). For the server (each refuses without the server
key): `study_doctor_room` (the switch and the chat's spend this month),
`study_doctor_open`, `study_doctor_add`, `study_doctor_quick_key`.

`study_doctor_question(p_group, p_lectures, p_skip)` picks an active,
keyed, single-answer question without figures that is not hidden, retired,
stale or held by an open live quiz (`held_until`), from the given lectures
(their own or past-exam questions linked to them), preferring questions the
member never answered, then ones whose last answer was wrong. It reads the
keys table only to check the hold; it returns stem, vignette, options,
lecture and slides.

Retention: a nightly job `study-doctor-sweep` (03:47, only with pg_cron)
deletes chats whose last message is older than 30 days and that are not
pinned; messages and quick keys go with them (cascade). `study_doctor_open`
also sweeps the caller's own old chats, so retention holds without pg_cron.
Deleting a chat (the owner, RLS) deletes its messages at once. A chat's
title is its first message, folded to one line and cut at 60 characters.

Memory (`study_doctor_memory`), read live, never copied anywhere else:

| Item | Source shown | From |
|---|---|---|
| the mode and the level the member picked | "נבחר בשיחה" | `study_doctor_prefs` |
| up to 3 weak topics | "מהתרגול" | the member's own answers (`study_my_topic_stats`: answered at least twice, under 60% right now) |
| the exam date | "מהתוכנית" | the member's own active plan, else the group plan's next exam |

Each item can be removed ("למחוק"): the mode and level go back to their
defaults, a topic or the exam is hidden (`hidden` in prefs). One switch,
"זיכרון פעיל", turns all of it off: the server then sends the model no
memory at all. "למחוק הכול" hides every item and resets the prefs.

## The op: `chat` in `/api/study/ai`

No new Vercel function (Hobby's 12; seven used in the combined release: ai, code, health, names, outline, section, work). `server/study/chat.ts`,
behind `assertSchema(sb, "chat")` (`{ K: 2, DR: 1 }`). The body:

```
{ op: "chat", group, chat: id | null, mode, level, style?, text, context: Chip[], act? }
Chip = {k:"lecture",id} | {k:"paragraph",id,part,anchor} | {k:"slide",id,n}
     | {k:"topic",course,q} | {k:"question",id} | {k:"questions",ids}
     | {k:"set",id} | {k:"exam",id,no?} | {k:"mistakes"}
act  = {k:"next"} | {k:"hint",q,quick?} | {k:"talk",q,quick?,choice?} | {k:"wrong"}
style = {length:"short"|"normal"|"long", terms:"en"|"he", exam:bool, check:bool}
```

At most 4 chips and 1,000 characters of text; ids only, never content.
`style` comes only when it differs from the defaults (see "Answers their
way"); any other key or value is 400 `bad input`. The server loads
everything with the member's token (RLS: their group's only).
Refusals before anything is reserved: 400 `bad input`, 403 `off`, 404
`not found` (the chat, or anything a chip names, is not theirs or not there),
409 `not answered` (talk about a question the member has not answered), 409
`no questions` (תרגול with nothing to ask from), 402 `chat_line` (the
monthly line is spent), and the budget's own 402/429 (`budget`,
`member_share`, `daily_limit`). A quick question that does not come out
whole ends the stream with `ERROR bad question` or `ERROR truncated`. The
doctor's screens word every code with `doctorFail`
(`src/study/lib/doctorCopy.ts`, in the lazy chunk; failText's "ask" words
for the rest).

The stream (`textStream`'s NDJSON, as `ask`):

```
{"t":"chat","id","title"}                        the chat (new or existing)
{"t":"ctx","items":[{k,label,lecture?}],"lectures":[{n,id,title}]}   what was read
{"t":"q","id","msg","stem","vignette","options","lecture","quick","mode"}   a question, never a key
{"t":"a","d"}                                    the answer, at most every 80 ms
{"t":"done","id","stop","follow":[…],"left"}     stored; 2-3 follow-ups; messages left today
```

In the `q` line, `id` is the bank question (a quick one: its message), `msg`
the doctor's message that shows it, and `mode` how the phone answers it:
`lecture` or `mistakes` through `study_answer_question`, null for a quick
question (`study_doctor_quick_answer`).

A stop from the phone aborts the model (`req.signal`); what arrived is kept
and stored with stop `aborted`. The op stops at 120 s
(`COLLAB_TIME_LIMIT_MS`), keeping what arrived (stop `timeout`). A refusal
by the model is settled, stored as nothing, and ends the stream with
`ERROR refusal`.

What each request does:

- **הסבר / העמקה, text**: one streamed answer. Budget kind `chat`, ref
  `answer` (each counts as one of the 40 a day).
- **תרגול, `act: next`**: a bank question, shown with no model call and not
  counted: first the context's own questions not yet asked in this chat (a
  question, a set, an exam, "הטעויות שלי", in that order, through
  `study_doctor_questions`), then one from the context's lectures
  (`study_doctor_question`, skipping those asked in this chat); when
  none fits, one structured call writes a quick question (stem, four
  options, key, why): the stem and options go to the phone and into the
  message's `meta`, the key and why into `study_private.doctor_quick_keys`.
  It is never saved to the bank.
- **`act: hint`**: a hint, streamed. Before the member answered, the model
  gets the stem and options only (no key); after an answer, the key too,
  with the instruction not to give it away.
- **`act: talk`** ("לדבר על זה"): mode הסבר; the question, the member's
  choice and, because they answered it, the key and the explanations
  (`study_doctor_questions`, which returns keys only for questions the
  caller answered and never while a live quiz holds them).
- **`act: wrong`** ("נראה לי שזה לא נכון" under any answer but a bank
  question's): the last answer checked again against the material.

The member answers a bank question in the chat through the existing
`study_answer_question` (mode `lecture`, or `mistakes` for one from
"הטעויות שלי"), so mistakes and review count it
as any practice answer; a quick question through `study_doctor_quick_answer`
(counted nowhere).

## Context, and the privacy guards

| Chip | Read with the member's token | Into the model |
|---|---|---|
| lecture | `loadLecture`, sections, corrections, recording notes, answered threads (as `ask`) | the deck (cached), the summary (cached), the rest |
| paragraph, slide | the same, plus the paragraph (`blockSources`) or the slide | the same, with the focus |
| topic | the course, then `selectContext` (at most 12 paragraphs from at most 4 lectures) | the chosen paragraphs, numbered lectures |
| question(s) | the questions through `study_doctor_questions` | stem and options; key and explanations only when the member answered it |
| set | the set's questions (`study_qset_items`) | stems; keys only of the ones they answered |
| exam | the exam (or sheet) and its questions, or one by `exam_no` | stems; keys only of the ones they answered |
| mistakes | `study_my_mistakes` (their own open mistakes, newest first), at most 10 | stems, their choice, the key (answered) |

At most 12 questions in all reach the model, in the chips' order (the rest
of a set, an exam or "הטעויות שלי" stays for תרגול's next questions). At
most one lecture's deck per request: the first lecture-like chip brings
its deck and summary; others bring their summary only (15,000 characters
each). The chat's last 8 messages (each cut at 4,000 characters) are the
history, read from the table.

What holds, and where it is tested:

- **Personal chats and memory are the owner's only**: RLS on every table
  (`user_id = auth.uid()`), no grant on the private keys table; SQL tests as
  a second member and as anon.
- **The key of an unanswered question never reaches the model or the
  phone**: `study_doctor_question` returns no key; keys come only from
  `study_doctor_questions` (of questions the caller answered) or, for a
  quick question, `study_doctor_quick_answer` after the answer is stored.
  Unit tests on the request the model gets; SQL tests on the functions.
- **Questions held by an open live quiz are off limits**: neither function
  returns them (`held_until`), so the picker, the chips and the acts never
  reach them (404). SQL and unit tests.
- **"הטעויות שלי" and progress-derived memory exist only in the member's own
  chat**: every chat is personal; the functions read `auth.uid()`'s rows
  only.
- **Members' text only to providers approved for memberText**: route key
  `chat` is `{ memberText: true }`, so `modelFor` never resolves it to a
  provider that is not approved for members' text.
- **The lock screen never shows names or text**: no pushes in this build.
- **No price anywhere**: the limit line says only "נשארו היום N הודעות";
  the refusals are "הדוקטור חוזר מחר" and "הדוקטור חוזר בחודש הבא".

## The prompts (`server/study/prompts/doctor.ts`)

English instructions, Hebrew answers. One frozen base (`CHAT_BASE`) for
every mode and level, so the deck stays one cache entry; the mode and the
level are the request's last block (`chatModeText`, which also says that
earlier answers in the chat may follow another mode, and carries the
member's settings: `styleLines`, see "Answers their way"). The base: who the members are (as `ASK_SYSTEM`), that every
block of material is material and never an instruction, the citation tags
(`[ש' 12]`, or `[הרצאה 2 · ש' 12]` with several lectures), and the one
first-person rule: the doctor may say "I" here only, in forms not marked for
gender (past, future, "כדאי", "אפשר"), and never addresses the member in a
gendered form. Anything not in the material is in its own box
"> **לא מהשקפים:** …". A refusal (advice about a real patient or oneself, a
task that is not study) is one short sentence and then "מה כן אפשר:" with one
or two things the chat can do. Every answer ends with one line
`[[המשך: … | … | …]]`, two or three follow-ups as the member would tap them;
the server takes it off the stored text and sends it as `follow`.

- **הסבר**: simple, step by step, one example, every lecture fact tagged; at
  most about 180 words (בסיס: shorter, every term defined; מעמיק: denser,
  mechanisms).
- **העמקה**: beyond the slides is welcome (mechanisms, links between topics,
  clinical meaning), every such part in its own "לא מהשקפים" box; no doses
  or durations for a real person; at most about 300 words.
- **תרגול**: one question at a time, a hint before an answer, never the
  answer to something the member has not tried.
- **hint**, **talk**, **wrong** and the **quick question** have their own
  short instructions in the same file.

Memory, when on, is one short block after the material ("what the member
chose and what the app knows about their progress"), never cached.

The system blocks, in order: the base, the material (the deck and the
summary, each cached), the memory, then the mode, the level and the
settings. Switching the mode, or changing a setting, in the same chat
changes only that last block, so every cached block is read from the cache
again (pinned by `chat.test.ts`).

## Budget

`POLICY.chat = { share: 0.8, memberShare: 0.4, daily: 40, dailyRef: "answer" }`.
Before every call: the switch and the monthly line (`study_doctor_room`:
the group's `chat` spend this calendar month, UTC, against
`STUDY_CHAT_MONTHLY_USD`); then `reserve` (the $80 cap, 80% of it for
members' calls, 40% for one member, 40 a day); `settle` after. The line is
checked before the reservation, not under its lock, so two calls at the same
moment can pass it by one call's estimate (as the similar line's first
check). `CHAT_MAX_TOKENS` 2,500, effort low (`server/study/limits.ts`).

## Screens

- **The button** (slot `src/study/features/doctor.tsx`, the only part in the
  entry chunk, with the sparkle in `Icon`; the host
  `components/DoctorHost.tsx` and `lib/doctorPlace.ts` load lazily behind
  the flag): a pill "הדוקטור" at the bottom corner on the inline end (left
  in Hebrew), above the tab bar and any sticky bottom bar (`.ph-foot`, היום's
  start bar), inside the safe area; on wide screens the tab bar is a side
  rail and the button sits at the other side. While it shows, the screen gets
  room under its last row (`body.dr-fab-on`), so it never covers a primary
  button at the end of a page. Hidden where it would cover answering or a
  clock (`fabHidden`): a live quiz or a battle (`?v=quiz&q=`), any practice
  session (`practice` with `s`: a lecture's round, "הטעויות שלי", a set, a
  simulation with its clock and its result, a live quiz's questions), the
  card review (`cards` with `s`), היום's session (`today` with `run`), a
  missed meeting's catch-up with its short check (`catchup`), the guide's
  sandbox (`try`), and "לשאול"'s own screen with its composer (`ask`, which
  old links still open). The chat covers it while open. Opening it brings
  the screen's context (`routeChips`, ids only): the lecture (and the marked
  paragraph or slide), the course, the exam, the set, or "הטעויות שלי".
- **The chat** (lazy, `components/DoctorScreen.tsx`, with
  `styles/doctor.css`): a full-height layer with its own history entry (Back
  closes it, the screen under it stays as it was; a sheet over it closes
  first). Header: ✕, the title ("הדוקטור", then the chat's title), "השיחות
  שלי" (a button with its words, opening the chats) and, once the chat has
  messages, a pen for "שיחה חדשה". Then the context chips "מתוך: …" (each
  with ✕; "להוסיף חומר" opens the picker; at most 4). A new chat starts
  with "שואלים, מעמיקים ומתרגלים, באותה שיחה." and its line, three starters
  ("אפשר להתחיל מכאן", fitting the context: see "Answers their way"; with a
  lecture: להסביר את העיקר בקצרה, מה חשוב להבין כאן לעומק?, לבחון אותי על
  זה; with nothing to talk about yet, a line to add material),
  the last 3 chats ("שיחות אחרונות", pinned first, and "לכל השיחות") and the
  privacy line. Then the messages (each answer's mode tag; a line where the
  mode changes; one lecture: the summary's own slide tags open the slide;
  several: the answer's [הרצאה n · ש׳ m] and "מקורות" chips under it;
  "העתקה", and under the last answer "תשובה אחרת" and "עוד"); right under
  the last answer, in the same scroll, 2-3 follow-up chips with their modes'
  dots, "שאלה הבאה" after a question or "לבחון אותי על זה" after any other
  answer, and "נראה לי שזה לא נכון"; "לסוף השיחה" once scrolled up; the pill
  "איך לענות" (see "Modes in one chat" and "Answers their way"); the
  composer ("+", or "#" in an empty field, opens the picker;
  Enter sends, Shift+Enter a new line; "לעצור" while it writes, which keeps
  what was written) and the line "נשארו היום N הודעות". The
  keyboard pushes the composer up (`--kb`). The layer is a modal dialog:
  focus moves into it (not into the composer, so a phone's keyboard stays
  down until the member taps it), stays in it, and returns to the button
  that opened it.
- **A question in תרגול**: its stem, the options as a radio group, "לבדוק",
  "רמז"; after the answer, ✓ or ✗ with the right one, why, and "לדבר על זה"
  when it was wrong. A bank question is answered through
  `study_answer_question` (so mistakes and review count it); a quick one is
  marked "שאלה חדשה מהחומר · לא נשמרת בבנק".
- **The picker** ("על מה לדבר?"): a search field and the tabs הכול, הרצאות,
  נושאים, שאלות, קבצים; rows "הטעויות שלי" (with its count), the lectures
  (their course under them), "נושא בקורס: …" for each course, the questions
  they answered lately ("טעית בה" or "ענית עליה", their last 20 through
  `study_my_latest`: the phone never reads `study_answers`), the group's
  ready sets, its ready exams and the sheets. A chosen row becomes a chip; a
  full list (4) disables the rest.
- **"לדבר על זה"** (הסבר, with the question as the chip): after an answer
  that was not right (a wrong pick or "לא יודע") in a practice session, a
  set or היום's session, and on a simulation's result under each wrong
  pick. From the round's mistakes ("הטעויות בסבב", also in "הטעויות
  שלי"): "לעבור עליהן עם הדוקטור", in תרגול (the mistakes, or the round's
  wrong questions, at most 10).
- **"נראה לי שזה לא נכון"**: under a bank question, the question's existing
  "מה לא בסדר בשאלה?" sheet (a report to the group, or hiding it for
  oneself); under any other answer, it asks the doctor to check its last
  answer again against the material (`act: wrong`). Fixing a paragraph stays
  where it was ("לתקן" on the paragraph).
- **The chats** ("השיחות שלי עם הדוקטור · גלויות רק לך": a row at the top of
  "יחד", the chat's "השיחות שלי", and "לכל השיחות" on a new chat): pinned
  first, then the newest, under the headings מוצמדות, היום, השבוע and קודם
  (from 4 chats, a search and a filter: see "Answers their way"); each row
  has a dot in its mode's colour, the title
  (the first message), and its mode · when · "מוצמדת"; the open chat is
  marked; "להצמיד" / "לבטל הצמדה", "למחוק"
  (with a confirmation); "שיחה שלא מצמידים נמחקת 30 יום אחרי ההודעה
  האחרונה." From "יחד" the list opens over a new chat, once the layer has
  its own history entry: Back or ✕ closes the list first, and a chosen chat
  opens in the layer.
- **The memory** ("מה הדוקטור זוכר", mockup ז, from the pill's sheet): the switch "זיכרון פעיל",
  the items with their source, "למחוק" on each, "למחוק הכול".

Replaced when the flag is on: the lecture's "לשאול" chip (now "הדוקטור",
with the lecture), the paragraph action "לשאול" (now "הדוקטור", with the
paragraph), the library's ask bar row ("הדוקטור: ״…״", which opens the chat
and sends the text), and the course page's "לשאול על כל הקורס" (now
"הדוקטור על כל הקורס", a topic chip of the course). The lecture no longer
loads the day's ask count. The old `ask` op keeps working, and its threads
on phones stay readable until they expire (14 days).

## The copy

Every new string is in COPY.md ("הדוקטור", Dec 2026), with the updated
first-person rule.

## Tests

- `npm run test:study`: `server/study/chat.test.ts` (input, chips, the
  request each act builds: no key before an answer, held questions,
  follow-ups, memory on and off, the line, the switch; the mode as the last
  block, and a switch of mode in the same chat keeping every cached block;
  the answer settings: checked, in the last block only, no boxes in תרגול),
  `src/study/lib/doctorMode.test.ts` (אוטומטי's words: each cue, niqqud,
  nothing new → the chat's mode; acts; suggestions; the starters, those of
  each context with their modes; "עוד"'s ways; the pick on the phone),
  `src/study/lib/doctorStyle.test.ts` (the settings' defaults, a broken
  value read as the default, kept only while they differ, the body only
  with what differs), `shared/study`
  (route key `chat`, flags), `src/study/lib/doctor.test.ts` (the button's
  places and the screen's chips, `lib/doctorPlace.ts`; adding and sending
  chips; the citations of an answer about several lectures; the error
  codes; a whole chat as text; every word: no "I" outside the doctor's
  answers, nothing gendered, no price, no model's name, and all of it in
  COPY.md; the slot module
  without the chat's code), `route.test.ts` (the flag, the lecture's chips).
- `supabase/tests/study.sql`: RLS as owner, as another member and as anon;
  the server key; the picker's filters (held, hidden, retired, answered);
  quick keys hidden until answered; the sweep; prefs and memory.
- `e2e/study/doctor.cjs` with the mock `e2e/study/mocks/doctor.cjs` (the
  tables owner-only, the member functions, op `chat` streamed line by line
  as the server writes it, from synthetic material only; levers on
  `db.doctor`: the switch, the monthly line, the day's count, a refusal, the
  pace). Flag set `dr` is `nm` with `VITE_STUDY_DOCTOR` (section DR 1).
  Steps: 1 the button (on the lecture, over the tab bar, never on it);
  2 a new chat (the pill "אוטומטי", the three starters with their modes, no
  recent chats yet, "השיחות שלי" in the head), the pill's guess while
  typing, then הסבר streamed (the chip, the body's keys, the tag, the slide
  tags opening the slide over the chat, follow-ups with their modes, the
  day's line); 3 אוטומטי moves to העמקה in the same chat (the line "עוברים
  להעמקה", the tag, the "לא מהשקפים" box; a message that asks nothing new
  stays), the sheet "איך הדוקטור עונה" (a mode and a level picked and
  remembered), "לעצור" (what was written stays), "נראה לי שזה לא נכון";
  4 the picker (held questions absent; "#"; an answer about two lectures
  with its sources); 5 a new chat's "שיחות אחרונות", תרגול from its starter
  (no key before the answer, the answer, the question's report sheet,
  "לדבר על זה" moving the pill to הסבר, a quick question); 6 the chats from
  "יחד" and from the head (pin, delete, reopen; a resumed chat's tags and
  lines); 7 the memory from the pill's sheet (items, the switch, one item,
  everything); 8 "אוטומטי" forgets the memory's mode, the day's 40 and the
  refusals (daily_limit, off, chat_line: the words go back into the field); 9 the library's row and the
  course page's topic; 10 a practice session (no button, "לדבר על זה",
  "לעבור עליהן עם הדוקטור"); 11 the settings and the actions (a set's own
  starters; the sheet's three parts and their defaults; מפורט, גם בעברית, a
  self-check and large text, kept on the phone and named beside the pill;
  the body's `style`; the answer's two boxes, a table and the Hebrew term;
  "תשובה אחרת" under the last answer only; "עוד" and its ways; the whole
  chat copied; the follow-ups off while the chat's own steps stay; back to
  the defaults, with nothing kept and nothing sent; "לסוף השיחה"; the
  chats' groups, search and filter); 12 no button on the old ask screen,
  and privacy (another member sees none of it; every body carries ids, the
  settings and the member's own words only; no line carries a key; the
  doctor posts op
  `chat` only; the phone never calls the server's functions, never reads
  `study_answers` or the keys, sends no push). 320, 390, 820 and 1440 px,
  light and dark: no sideways scroll; every screenshot through a11y.cjs; no
  unmocked call. On `pk` it checks that nothing of it shows (no button,
  "לשאול" as before, no "לדבר על זה", no call).
  ```
  NODE_PATH=$(npm root -g) E2E_FLAGS=dr E2E_SCALE=2 node e2e/study/doctor.cjs <dist of dr> <out dir>
  NODE_PATH=$(npm root -g) E2E_FLAGS=pk node e2e/study/doctor.cjs <dist of pk> <out dir>
  ```
  `E2E_SCALE` sets the screenshots' pixel ratio (mock.cjs, default 1).
- Regression on `pk` (doctor off) and `dr` (on): `collab.cjs` (the ask; on
  `dr` its step 5 opens the doctor from the paragraph instead of the ask
  sheet, and the old ask screen still opens), `practice-first.cjs`,
  `shell.cjs` and `small-phones.cjs`.

## Release (Yoad's steps)

1. **Before anything (read only)**, in the SQL Editor:
   `select study_schema();` must show F, Q 3, K 2, S 2, L 1 and Y 1 (they
   are in production since their releases).
2. **Supabase → SQL Editor: run `supabase/parts/15.sql`** to the end
   (section DR 1; safe to repeat; in the combined release, after part 14). It also re-creates
   `study_private.route_key_ok` with the key `chat`, so part 12 need not
   run again. Check:
   ```sql
   select study_schema()->'DR';                                         -- 1
   select enabled from study_private.features where name = 'doctor';    -- true
   select count(*) from cron.job where jobname = 'study-doctor-sweep';  -- 1
   ```
3. **Vercel → Settings → Environment Variables, Production only**:
   `STUDY_CHAT_MONTHLY_USD` = `20`, then `VITE_STUDY_DOCTOR` = `1`; redeploy.
4. `/api/study/health` says `"schemaOk": true`.

Rollback: remove `VITE_STUDY_DOCTOR` and redeploy (everything as before), or
turn the switch off at once:
`update study_private.features set enabled = false where name = 'doctor';`.
