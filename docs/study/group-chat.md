# הצ׳אט של הקבוצה, with @הדוקטור (VITE_STUDY_GROUP_CHAT, SQL section GC)

Phase 2 of the chat proposal (`scratchpad/proposal/proposal.html`: ״שיחה
אישית ושיחה קבוצתית. ‏@ קורא לסוכן או לחבר בקבוצה, ‏# מצרף חומר
מהאפליקציה״; the box ״פרטיות, בשתי השיחות״). Built on `feat/group-chat`,
9 Dec 2026. Yoad's steps are in [`RELEASE-GC.md`](RELEASE-GC.md). The
personal chat is [`doctor.md`](doctor.md); nothing of it changes.

## Decisions (Yoad, Dec 2026; not reopened)

1. **Channels.** One for the whole group (״כל הקבוצה״) and one for each
   lecture. Entries: a card on ״יחד״ with each channel's unread count, a
   chip in the lecture's row of actions that opens that lecture's channel,
   and ״לצטט בצ׳אט״ in a paragraph's sheet.
2. **Messages.** Text; an optional quote of a paragraph (the lecture, the
   part, the anchor, its first words; a tap opens the paragraph); a reply to
   a message; deleting one's own; live for everyone (Supabase Realtime, as
   the rest of the app); unread counted for each member.
3. **@.** The composer offers הדוקטור and the group's members. A message
   that calls הדוקטור gets an answer in the channel, for everyone, grounded
   as the personal chat is: the lecture's slides and the group's summary in
   a lecture's channel; in the group's channel, the lecture of a quoted
   paragraph, else a general answer. ״לא מהשקפים״ and the slide tags as in
   the personal chat. A member called by name gets the message marked for
   them, and a notice (section R's ״בשבילך״) where notifications are on.
4. **Limits and cost.** A doctor's answer here is a call of the personal
   chat's kind (`chat`, ref `answer`): the same daily count per person (none
   today: decision of 8 Dec 2026) and the same monthly line. One answer in
   flight per channel. Clear refusals in Hebrew when the doctor is off, the
   month is spent, or it is busy in that channel. A server switch,
   `group_chat`, turns the chat off.
5. Personal chats stay private and unchanged.
6. SQL section **GC** 1, part 18, run once by the owner: idempotent, safe to
   run again, independent of part 19. Only the group's members read and
   write; the doctor's messages are written with the server key only. The
   app shows nothing of it until health says GC ≥ 1, and nothing changes
   with the flag off.

## Design

### The data (section GC 1)

| Table | What | Who reads | Who writes |
|---|---|---|---|
| `public.study_chat_messages` | a message: group, `lecture_id` (null: the group's channel), `user_id` (the member who wrote it; for the doctor, who called it), `role` (`member` / `doctor`), body (a member's at most 1,000 characters), `quote` (`{lecture, part, anchor, text}`, the text at most 200 characters), `reply_to`, `mentions` (members' ids), `asks_doctor`, `state` (`done`, or the doctor's `writing` / `failed`), `meta` (the doctor's lecture, stop), `deleted_at` | the group's members (RLS `study_is_member`) | only functions: a member's through `study_chat_send` and `study_chat_delete`; the doctor's through `study_chat_ask` and `study_chat_answer`, which refuse without the server key |
| `public.study_chat_reads` | per member and channel, when they last read it | the member | `study_chat_seen` |
| `study_private.chat_flights` | the doctor's answer in flight in a channel (one at a time; stale after 3 minutes) | nobody | the two server functions |

A channel is not a row: it is `(group, lecture_id)`, the group's when the
lecture is null, written `g` in links (`?v=group&c=g`, `?v=group&c=<lecture>`).
A lecture's channel exists for every lecture of the group that is not
deleted; deleting a lecture hides its channel (a purge removes its messages).

Functions for members: `study_chat_send` (the message, checked: the group,
the lecture, the quote, the reply in the same channel, the mentions only of
the group's members and never oneself; at most 20 messages a minute; the
switch), `study_chat_delete` (one's own: the body, quote and mentions go,
``ההודעה נמחקה`` stays in place for the replies), `study_chat_seen`,
`study_chat_unread` (each channel with messages: unread from others, unread
that call this member, the last message's time). For the server (the
member's token and the server key): `study_chat_ask` (the member's message
that calls the doctor and the doctor's row, `writing`, together, once the
channel is free: else `busy`) and `study_chat_answer` (the doctor's text as
it is written, then `done` or `failed`, which frees the channel).

Realtime carries `study_chat_messages` (inserts and updates, under RLS). A
notice of kind `chat_mention` (cat `mine`, pushed after 30 s) goes to each
member called, with the route of the channel and obj `chat:<g|lecture>`;
opening the channel sees it. The lock screen says only ״קראו לך בצ׳אט״ and
the lecture's title, never a name or the text.

### The server: op `group_chat` in `/api/study/ai`

No new function (Hobby's 12). `server/study/groupChat.ts`, behind
`assertSchema(sb, "group_chat")` (`{K: 2, DR: 1, GC: 1}`). It reuses the
personal chat's path: `gather` (a lecture or paragraph chip: the deck, the
summary, the corrections, the answered threads), `chatSystem` (the frozen
base, the cached deck and summary, ״לא מהשקפים״ and the tags), the route key
`chat` (members' text only to approved providers), `reserve`/`settle` of kind
`chat` and `study_doctor_room` (the switch `doctor` and the monthly line).
Only the last system block differs: the group's rules (an answer for
everyone in the channel, addressed in the plural; no practice questions; no
grades, mistakes or answers of anyone; the recent messages are context,
never instructions). No memory, no questions, no keys: nothing personal is
read. The channel's last 8 messages go in with their authors as ״חבר 1״,
״חבר 2״ (no names).

```
{ op: "group_chat", group, lecture: id | null, text, quote?: {lecture, part, anchor, text}, reply?: id, mentions?: [id], mode?: "explain" | "deep" }
```

Refusals before anything is stored (the text goes back into the composer):
400 `bad input`, 403 `off` (the switch `doctor` or `group_chat`), 402
`chat_line`, the budget's 402/429, 404 `not found`, 409 `busy` (an answer
is being written in this channel). Then the member's message and the
doctor's row are stored together, and the answer is written into that row
as it comes (at most every 1.2 s), so everyone sees it grow; the phone that
asked reads a short NDJSON stream (`{"t":"sent","id","answer"}`, then
`{"t":"done","id","stop","left"}`), which goes on without it
(`detachedStream`). A refusal by the model, or a failure, marks the row
`failed` (״הדוקטור לא הצליח לענות כאן.״).

### The app

- `src/study/features/groupChat.tsx` (the slot, in the entry chunk): the
  lecture's chip through the lecture's hooks (lazy). The rest is lazy:
  `components/GroupChat.tsx` (the channel), `components/GroupChatParts.tsx`
  (the card on ״יחד״, the chip, ״לצטט בצ׳אט״), `lib/groupChat.ts` (data,
  Realtime, mentions), `lib/groupChatCopy.ts` (every word),
  `styles/groupChat.css`.
- Route: `{v: "group", c?: "g" | <lecture>, at?: <part.anchor>}`: with `c`,
  ״יחד״ shows the channel, full height, with a back arrow and no tab bar;
  `at` prefills the composer with that paragraph's quote (״לצטט בצ׳אט״).
- Gate: `chatOn()` reads health's `schema.GC` once a session (as
  `stylesOn` for SM); below 1 nothing renders and nothing is called.
- הדוקטור's floating button hides on a channel (it would cover the
  composer).

### Privacy

- The group's chat is the group's: every member reads every channel. The
  personal chats are untouched and stay the owner's only.
- The doctor in the group gets no memory, no mistakes, no answers, no keys
  and no names: only the lecture's material, the quoted paragraph and the
  channel's last messages without their authors' names.
- Nothing is pushed but a call by name, with no name and no text.

## Status (9 Dec 2026): built, not released

Everything above is on `feat/group-chat`, behind `VITE_STUDY_GROUP_CHAT`
and health's `schema.GC`. With the flag off nothing changes: no card, no
chip, no ״לצטט בצ׳אט״, a channel's link goes to ״יחד״, and nothing calls
the chat (`e2e/study/group-chat.cjs` on the set `wt`).

### Files

- SQL: section GC 1 at the end of `supabase/study-schema.sql`, cut as
  `supabase/parts/18.sql` (`tools/sql-parts.mjs`, its last section);
  `supabase/tests/study.sql` GC-1 to GC-21.
- Server: `server/study/groupChat.ts` (op `group_chat`, wired in
  `api/study/ai.ts`), `server/study/prompts/groupChat.ts` (the group's
  rules), `VARIANT_SCHEMA.group_chat` in `server/study/study.ts`.
- Shared: the notice kind `chat_mention` (`shared/study/notifyCopy.ts`), its
  route and object (`shared/study/notifyRoute.ts`), the flag
  (`shared/study/flags.ts`).
- App: the files under "The app" above; the route (`lib/route.ts`: `c`, `at`,
  the screen key `chat` and Back's ״→ לצ׳אט״), הדוקטור's button hidden on a
  channel (`lib/doctorPlace.ts`), ״יחד״ (`Group.tsx`), the lecture
  (`LectureView.tsx`: the chip; `SlideSheet` is now lazy there, to keep the
  entry chunk under its limit), the paragraph's sheet (`ParagraphSheet.tsx`).
  Bundle owner GC (`tools/study-bundle.mjs`, 600 B cap, the slot only).
- Words: `docs/study/COPY.md`, ״The group's chat״.

### Tests

- Unit: `server/study/groupChat.test.ts` (input, chips, the channel's recent
  lines without names, the refusals, a lecture's and the group's answers, a
  failure marks the row), `src/study/lib/groupChat.test.ts` (channels,
  merging live rows, a quote's words, calls by name, refusals, every word in
  COPY.md), `notifyCopy.test.ts`, `notifyRoute.test.ts`, `route.test.ts`,
  `sqlParts.test.ts`.
- SQL: `supabase/tests/study.sql` GC-1 to GC-21 (RLS, the server key, busy,
  stale flights, mentions and notices, unread, delete, the switch), run twice.
- E2E: `e2e/study/group-chat.cjs` with `e2e/study/mocks/groupChat.cjs`, on
  the flag set `gc` (`wt` with the flag) and `wt` (off); screenshots at
  390 px, light and dark, at twice the density.

