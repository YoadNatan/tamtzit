# תמצית: free editing of the group's summary, with history (section ED)

The owner's choice (Dec 2026): any member can change the group's summary
directly, at once, without a second member's approval and without a source;
every save is kept, and anything can be brought back. Corrections with
approval (`corrections.md`) stay as they are, for whoever wants a second
pair of eyes. Yoad's steps are in [`RELEASE-ED.md`](RELEASE-ED.md).

## What members see

- A paragraph's action reads **"לערוך"** (instead of "תיקון"). Its sheet
  opens on the tab **"עריכה"**: "לערוך", "להוסיף אחריה", "למחוק" (not on a
  heading), "שינוי נשמר מיד לכל הקבוצה, ונשאר בהיסטוריה." and, under it,
  "להציע תיקון (עם מקור ואישור)", which opens the corrections' panel as
  before.
- **The editor**: the paragraph's text in a text box, with a toolbar ("B"
  for bold, "• רשימה", "1. ממוספרת", "הרחבה" for a box) that works on the
  selected lines, and "כך זה ייראה", a live preview (a word diff for one
  paragraph, the rendered text when it became several blocks). A heading or
  a caption is edited as words, a table cell by cell. "מה שיניתי (לא חובה)"
  is the note; "השאלות והכרטיסים על הפסקה צריכים בדיקה" shows when the
  paragraph has questions or cards. A slide's tag that went missing is named
  with "להחזיר". "לשמור" saves for everyone: "נשמר לכל הקבוצה." with
  "ביטול" for a minute.
- **"בעריכה אצל {שם}"** on the paragraph for everyone else while a member
  has its editor open; it lapses on its own.
- **A save in between**: if the paragraph changed while the editor was open,
  the editor says "הפסקה השתנתה עכשיו אצל מישהו מהקבוצה. בשמירה יוצגו שני
  הנוסחים." On "לשמור": "נשמר בינתיים נוסח אחר, של {שם}.", their text and
  the member's own, "להחיל את שלי מעליו" or "לוותר על השינוי שלי". A save on
  another paragraph in between goes through by itself.
- **"להוסיף אחריה"** opens an empty editor (the preview renders what will be
  added): "נוסף לסיכום של כל הקבוצה."
- **"למחוק"** asks "למחוק את הפסקה?" and then says "הפסקה נמחקה. היא נשארת
  בהיסטוריה." with "ביטול" ("הפסקה חזרה.").
- **The chip** on an edited paragraph reads "שינוי" or "N שינויים" (with
  corrections counted in); it opens the sheet's history.
- **"היסטוריה"**, newest first: "עריכה: {שם}", "פסקה חדשה: {שם}", "מחיקה:
  {שם}", "שחזור: {שם}", or a correction's "תיקון: … · אישור: …", each with
  its note, time and a word diff; "הנוסח הנוכחי" on top, "הנוסח המקורי של
  הסיכום" at the bottom, "לשחזר את הנוסח הזה" on each older one. A deleted
  paragraph appears on its neighbour as "נמחקה פסקה לפני זו" (or "אחרי זו")
  with "לשחזר את הפסקה".
- **"יומן התיקונים"** of the lecture lists edits and corrections together,
  each with "לפסקה", and "נמחקה" or "שוחזרה" where it applies.
- **A version in another length** written before the group's last change
  says "הנוסח נכתב לפני שינויים בסיכום של הקבוצה." under its banner.

## Design

### What a save is

A save replaces **one block** of a part (a paragraph, a list item, a box, a
table, a heading or a picture's caption, as `blockSources` numbers them)
with the text the member wrote, which may be **several blocks**: a paragraph
can become a paragraph and a list, a list item two items, and so on. "להוסיף
פסקה אחריה" writes new blocks after a block, "למחוק" removes one. Headings
and tables keep their shape (a heading's text; a table cell by cell, as a
correction edits them), so a part's title and its table of contents never
break.

A restore can replace **several blocks** at once (`p_span`): when a
paragraph became a paragraph and a list, "לשחזר" on its first text replaces
all three with the one paragraph. The phone works out how many blocks the
paragraph's saves wrote since (replaying them oldest first), and only if
those blocks are still of the editor's grammar; otherwise it replaces the
first block alone. Rows on the other blocks of the span move to its first
block, and a proposal waiting on any of them becomes "לא נשמר".

Every save is a row of `study_revisions`: who, when, the text before and
after, an optional note ("מה שיניתי"), the operation (edit, add, delete,
restore) and the part's version it made. Nothing is overwritten in the
history: "לשחזר" writes an older text as a new revision, and a deleted
paragraph comes back the same way, with what was on it.

### Anchors: why things stay on their paragraph

Everything on a paragraph points at its **anchor**, its position in the
part: comments, questions, cards, memory aids, the reader's place,
corrections and proposals, disputes, the meeting's marks. A correction never
moves an anchor (one block for one block of the same kind). A free edit can:
a paragraph that becomes three blocks pushes everything after it down by
two. So the database moves the anchors itself, in the same transaction as
the text (`study_private.ed_shift`): every row of the part's current
generation at or after the first new block moves by the number of blocks
added or removed. A row on the edited block stays on its first block. A
deleted block's rows move to the block before it (the one after it when it
was first); its corrections, proposals and history go nowhere (anchor
9999), and all of them come back with the paragraph when it is restored.
Recording notes and comments also keep their first words, so they find
their paragraph by `reanchor` as before.

The database counts the blocks of the new text with a small grammar of its
own (`study_private.ed_shape`: one-line paragraphs, list items, boxes; the
editor writes nothing else), and joins it into the part with the same
spacing rules as the phone (`ed_glue`, `ed_join`), so a list stays a list
and a numbered item never becomes a lazy continuation line. The phone runs
the full check first (`checkFreeEdit` in `shared/study/freeEdit.ts`): it
parses the whole new part with the renderer's pipeline and requires every
other block unchanged and the new blocks of the kinds expected. The anchor of
the edited block is the phone's (the database does not parse Markdown); a
member's altered phone could misplace things only in their own group's
lecture.

### Never a silent overwrite

The editor keeps the part's version (`rev`) it opened on. A save on a newer
version is refused (`edit conflict`). If the paragraph itself did not change
(someone edited another one), the phone finds it again and saves on the new
version by itself. If it did, the phone shows "נשמר בינתיים נוסח אחר" with
their text and the member's own, and "להחיל את שלי מעליו" saves the member's
text over theirs as a new revision (theirs stays in the history).

### Live

The new text reaches every open phone as corrections do (Realtime on
`study_sections`); comments and the rest follow their moved anchors through
their own Realtime events. While a member edits, a soft lock
(`study_edit_holds`, renewed every 40 seconds, gone after 90) shows
"בעריכה אצל {שם}" on the paragraph for everyone else. It never blocks: a
second member can still edit and the base version decides.

### Corrections side by side

- **לערוך**: at once, for everyone, no source; history and restore.
- **להציע תיקון**: a proposal with a source that another member approves;
  history and "ביטול".

The paragraph's tab, "עריכה", has both: "לערוך" first, then "להציע תיקון
(עם מקור ואישור)". Its history lists edits and corrections together, newest
first, each saying which it is. The lecture's "יומן התיקונים" (V's log)
lists them together too. Saving an edit over a paragraph with a proposal
waiting turns the proposal into "לא נשמר" (its text is gone), as a
correction of the same paragraph would.

### Downstream

- **Questions and cards** stay on their paragraph (anchors move). An edit
  does not hold them back by default: "השאלות והכרטיסים על הפסקה צריכים
  בדיקה" (a check box in the editor, off) marks them for checking, as a
  correction does.
- **The size line, the PDF, "לשאול", the doctor, the cards' sources** read
  the part's text, so they read the edited text.
- **Versions in another length** are written from the slides, not from the
  group's text, and keep the text they were written with. A version written
  before the group's last change says so under its banner ("הנוסח נכתב לפני
  שינויים בסיכום של הקבוצה"); writing it again gives a new one.
- **A part written again** (a new generation, rare for a ready part) starts
  a new history; the old revisions stay in the log. Corrections are handed to
  the writer, edits are not (open question in RELEASE-ED.md).

### Errors

`study_free_edit` raises: `not signed in`, `forbidden` (not a member),
`part not found`, `part busy` (not ready), `part rewritten` (a new
generation since the editor opened), `edit conflict` (a newer version, or
the text at the anchor is not the one the editor started from), `bad block`
(an anchor out of range, a span outside 1 to 200 or on another operation
than edit, an unknown operation, a restore of a revision of another part, a
text that is not of the editor's grammar), a heading's, table's or
caption's own problem (the corrections' `study_block_edit_problem`), `too
long`, `no change` and `link` (a new link, as in a correction). The phone
words each one with `failText`, as for a correction.

### Holds and Realtime

A hold ends by setting its `until` to now, not by deleting it: Realtime
filters (`lecture_id=eq.…`) do not deliver deletes, so a deleted hold would
stay on other phones until it lapsed. The phone renews its hold every 40
seconds while the editor is open, and every phone drops a hold whose
`until` passed (a timer re-renders when the first one does).

### Pictures

Left out of v1: a picture in a summary is a figure of a slide (`fig:12-3`,
its signed link from the lecture's slides), and a photo from the phone has
no slide. It would need its own storage path and a new kind of block, which
does not fit cleanly here. A picture's caption can be edited and a picture
deleted (and restored).

### Gates

- `VITE_STUDY_FREE_EDIT` (needs `VITE_STUDY_CORRECTIONS`, whose sheet tab it
  lives in). Off: nothing changes.
- Section ED at 1 in the database: health's `schema.ED`, read once a
  session (`edOn()`), like SM. Until part 19 runs, the app shows nothing new
  and calls nothing new. ED is not in the build's required schema, so
  `schemaOk` stays true before part 19.

## Files and checks

- SQL: section ED of `supabase/study-schema.sql`, `supabase/parts/19.sql`;
  its tests in `supabase/tests/study.sql` (ED-1 to ED-14: grammar, joins,
  shifts, deletes and restores, spans, tables, conflicts, holds, RLS).
- Shared: `shared/study/freeEdit.ts` (the grammar, the joins, the full
  check, the toolbar), `shared/study/freeEdit.test.ts`.
- App (lazy, package ED): `src/study/lib/freeEdit.ts`,
  `src/study/components/FreeEditPanel.tsx`, `src/study/styles/freeEdit.css`;
  touched: `ParagraphSheet` (the tab), `SummaryView` (the chip's words),
  `correctionsStore` (revisions, holds, the chips' words), `LogScreen`,
  `VersionView`, `EditPanel` (exports `Diff`).
- Mock: `e2e/study/mocks/freeEdit.cjs` (the same rules as the SQL), the set
  `ed` in `e2e/study/mock.cjs`; e2e: `e2e/study/free-edit.cjs` (two members,
  screenshots at 390 px, light and dark).
