import { lazy, Suspense, useState } from "react";
import { isSetForm, type Layout } from "../../../shared/study/forms";
import { checkLines, type CheckDetail } from "../lib/checkDetail";
import { flags } from "../lib/flags";
import { checkDetail, rewordDraft, type DraftRow } from "../lib/practice2";
import { LETTERS } from "../lib/questionText";
import { richText } from "../lib/rich";
import { Sheet } from "./Shell";

/* ── A draft's parts, shared by the bank ("הבנק נבנה", PracticeBank) and the
 * set's question sheet (SetSheet): its answer part before anyone keeps it
 * (never its key), what the check answered on a failed one, and the reword
 * sheet. */

/** A draft's picture (question types), read-only; loads with the first one. */
const QuestionFigure = lazy(() => import("./QuestionTypes").then((m) => ({ default: m.QuestionFigure })));

const codeOf = (e: unknown) => (e instanceof Error ? e.message : String(e ?? ""));

/** A draft's answer part as the bank shows it before anyone keeps it (never
 *  its key). `open`: the options listed, not folded (the set's sheet). */
export function DraftBody({
  d,
  groupId,
  open = false,
}: {
  d: { id: string; options: readonly string[]; form?: string | null; layout?: Layout | null; lecture_id: string | null; figure?: string | null };
  groupId: string;
  open?: boolean;
}) {
  const form = flags.qtypes ? (d.form ?? "one") : "one";
  const lay = flags.qtypes ? d.layout : null;
  if (isSetForm(form)) {
    const prompts = lay?.kind === "match" ? lay.prompts : [];
    const list = (
      <>
        {prompts.length ? (
          <ul className="a-stack a-small pb-prompts">
            {prompts.map((pr, i) => (
              <li key={i} dir="rtl">
                <b>{richText(pr, `p${d.id}${i}`)}</b>
              </li>
            ))}
          </ul>
        ) : null}
        <ol className="a-stack a-small">
          {d.options.map((o, i) => (
            <li key={i} dir="rtl">
              {richText(o, `o${d.id}${i}`)}
            </li>
          ))}
        </ol>
      </>
    );
    const title = form === "tf" ? "המשפטים" : form === "match" ? "הפריטים והתשובות" : "השלבים (לא לפי הסדר)";
    return open ? (
      <div className="qs-sh-opts">
        <p className="a-small a-muted">{title}</p>
        {list}
      </div>
    ) : (
      <details className="pb-options">
        <summary className="a-small">{title}</summary>
        {list}
      </details>
    );
  }
  const options = (
    <ol className={open ? "qs-sh-opts" : "a-stack a-small"}>
      {d.options.map((o, i) => (
        <li key={i} dir="rtl">
          {form === "tap" ? (
            `מספר ${o}`
          ) : (
            <>
              <span className="l">{LETTERS[i]}.</span> {richText(o, `o${d.id}${i}`)}
            </>
          )}
        </li>
      ))}
    </ol>
  );
  return (
    <>
      {lay && (lay.kind === "label" || lay.kind === "image") ? (
        <Suspense fallback={null}>
          <QuestionFigure groupId={groupId} lectureId={d.lecture_id} figure={d.figure ?? ""} layout={lay} />
        </Suspense>
      ) : null}
      {open ? (
        options
      ) : (
        <details className="pb-options">
          <summary className="a-small">האפשרויות</summary>
          {options}
        </details>
      )}
    </>
  );
}

/** What the check answered, as lines (study_draft_check_detail, rich text);
 *  the slide named as the draft's own tag names it. */
export function CheckLines({ d, detail }: { d: DraftRow; detail: CheckDetail }) {
  const lines = checkLines(d, detail);
  // The check's sentence names its slide as the draft's own tag does ("שקף 12" with practice sets).
  const tagWord = { tagWord: flags.make ? ("שקף" as const) : ("ש׳" as const) };
  if (!lines.length) return <p className="a-small a-muted">אין עוד פירוט לשאלה הזו.</p>;
  return (
    <ul className="a-stack a-small pb-check-lines">
      {lines.map((l, i) => (
        <li key={i} dir="rtl">
          <b>{richText(l.label, `cl${d.id}${i}`, tagWord)}:</b> {richText(l.text, `ct${d.id}${i}`, tagWord)}
        </li>
      ))}
    </ul>
  );
}

/** "מה הבדיקה ענתה ולמה" under a failed draft: read on the first open
 *  (study_draft_check_detail), the choice and the key, the parts given
 *  differently, and the check's sentence. Closed by default: the key stays
 *  out of sight until someone asks for it. */
export function CheckWhy({ d }: { d: DraftRow }) {
  const [state, setState] = useState<{ phase: "idle" | "loading" | "ready" | "error"; detail: CheckDetail | null }>({ phase: "idle", detail: null });
  const load = () => {
    if (state.phase === "loading" || state.phase === "ready") return;
    setState({ phase: "loading", detail: null });
    checkDetail(d.id).then(
      (detail) => setState({ phase: "ready", detail }),
      () => setState({ phase: "error", detail: null }),
    );
  };
  return (
    <details className="pb-options pb-check" onToggle={(e) => (e.currentTarget.open ? load() : undefined)}>
      <summary className="a-small">מה הבדיקה ענתה ולמה</summary>
      {state.phase === "loading" || state.phase === "idle" ? (
        <p className="a-small a-muted">טוען…</p>
      ) : state.phase === "error" ? (
        <p className="a-small a-muted">לא הצלחנו לטעון. כדאי לסגור ולפתוח שוב.</p>
      ) : !state.detail ? (
        <p className="a-small a-muted">אין עוד פירוט לשאלה הזו.</p>
      ) : (
        <CheckLines d={d} detail={state.detail} />
      )}
    </details>
  );
}

/** "↻ לנסח מחדש": an optional note (prefilled from what the check found, when
 *  it failed the draft), then the reword. `onSent` runs as the request goes
 *  out, `onDone` when the new wording is written (an error code, if any). */
export function RewordSheet({
  draft,
  lectureId,
  initialNote = "",
  onClose,
  onSent,
  onDone,
}: {
  draft: Pick<DraftRow, "id" | "question">;
  lectureId: string;
  initialNote?: string;
  onClose: () => void;
  onSent?: () => void;
  onDone: (error?: string) => void;
}) {
  const [note, setNote] = useState(initialNote);
  return (
    <Sheet label="לנסח מחדש" className="reword-sheet" onClose={onClose} head={<h2>לנסח מחדש</h2>}>
      {(sheet) => (
        <>
          <p className="a-small" dir="rtl">
            <b>{richText(draft.question, "rq")}</b>
          </p>
          <label className="a-field">
            <span>מה לשנות? (לא חובה)</span>
            <textarea className="a-input" rows={3} maxLength={200} dir="rtl" placeholder="למשל: שאלה על המנגנון ולא על השם" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          {initialNote ? <p className="a-small a-muted reword-prefilled">מילאנו לפי מה שהבדיקה מצאה. אפשר לשנות.</p> : null}
          <p className="a-small a-muted">השאלה תיכתב מחדש על אותו נושא ועם אותו מפתח, ותיבדק שוב.</p>
          <div className="a-row sheet-actions">
            <button
              type="button"
              className="a-btn primary"
              onClick={() =>
                sheet.closeThen(() => {
                  onSent?.();
                  rewordDraft(lectureId, draft.id, note)
                    .then(() => onDone())
                    .catch((e: unknown) => onDone(codeOf(e)));
                })
              }
            >
              לנסח מחדש
            </button>
            <button type="button" className="a-btn ghost" onClick={sheet.close}>
              ביטול
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
