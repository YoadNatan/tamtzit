# תמצית: free editing of the group's summary, with history (section ED)

The owner's choice (Dec 2026): any member can change the group's summary
directly, at once, without a second member's approval and without a source;
every save is kept, and anything can be brought back. Corrections with
approval (`corrections.md`) stay as they are, for whoever wants a second
pair of eyes. Yoad's steps are in [`RELEASE-ED.md`](RELEASE-ED.md).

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
