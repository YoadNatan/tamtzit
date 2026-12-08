import { useEffect, useState } from "react";
import { groupCreator, renameLecture, type Lecture } from "../lib/api";
import { failText } from "../lib/failText";
import { Sheet } from "./Shell";

/* ── A lecture's names in its reader (docs/study/titles.md, section TL) ──
 * Under the reader, with VITE_STUDY_TITLES: the file the lecture was uploaded
 * from, whatever its title is now ("קובץ: …"), and "לשנות שם" for its
 * uploader and the group's creator. A name saved there is a member's: the
 * server never replaces it with the one it reads from the content. Loaded
 * lazily (the reader is in the entry chunk); the Hebrew line under the title
 * is the reader's own. */

/** Each group's creator, asked once a session (who may rename besides the uploader). */
const creators = new Map<string, Promise<string | null>>();
function creatorOf(groupId: string): Promise<string | null> {
  let p = creators.get(groupId);
  if (!p) {
    p = groupCreator(groupId).catch(() => {
      creators.delete(groupId); // asked again next time
      return null;
    });
    creators.set(groupId, p);
  }
  return p;
}

/** The rename's own refusals; any other code reads as everywhere else. */
const FAIL: Record<string, string> = {
  forbidden: "רק מי שהעלו את ההרצאה או מי שפתחו את הקבוצה יכולים לשנות לה את השם.",
  "bad title": "השם ארוך מדי (עד 200 תווים).",
};

type Props = {
  lecture: Pick<Lecture, "id" | "title" | "source_name" | "group_id" | "created_by" | "deleted_at">;
  userId: string;
  say: (text: string) => void;
  /** Reads the lecture again once its name is saved. */
  refresh: () => Promise<void>;
};

export default function LectureNames({ lecture, userId, say, refresh }: Props) {
  const [mayRename, setMayRename] = useState(lecture.created_by === userId);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    if (lecture.created_by === userId) setMayRename(true);
    else void creatorOf(lecture.group_id).then((c) => alive && setMayRename(c === userId));
    return () => {
      alive = false;
    };
  }, [lecture.created_by, lecture.group_id, userId]);

  return (
    <div className="lecture-names">
      <p className="a-small a-muted lecture-file">
        קובץ: <bdi>{lecture.source_name}</bdi>
      </p>
      {mayRename && !lecture.deleted_at ? (
        <button type="button" className="a-btn ghost small" onClick={() => setOpen(true)}>
          לשנות שם
        </button>
      ) : null}
      {open ? (
        <RenameSheet
          lecture={lecture}
          onClose={() => setOpen(false)}
          onSaved={() => {
            say("השם נשמר.");
            void refresh().catch(() => undefined);
          }}
        />
      ) : null}
    </div>
  );
}

function RenameSheet({ lecture, onClose, onSaved }: { lecture: Pick<Lecture, "id" | "title">; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(lecture.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Sheet label="לשנות שם" onClose={onClose} head={<h2>לשנות שם</h2>}>
      {(sheet) => (
        <form
          className="a-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || busy) return;
            if (title.trim().replace(/\s+/g, " ") === lecture.title) return sheet.close();
            setBusy(true);
            setError("");
            renameLecture(lecture.id, title)
              .then(() => sheet.closeThen(onSaved))
              .catch((err: unknown) => {
                const code = err instanceof Error ? err.message : "";
                setError(FAIL[code] ?? failText(code, "group"));
                setBusy(false);
              });
          }}
        >
          <label className="a-field">
            <span>שם ההרצאה</span>
            <input className="a-input" dir="auto" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} aria-describedby="rename-hint" />
            <small id="rename-hint">השם משתנה לכל הקבוצה.</small>
          </label>
          {error ? (
            <p className="a-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="a-btn primary" disabled={!title.trim() || busy}>
            לשמור
          </button>
        </form>
      )}
    </Sheet>
  );
}
