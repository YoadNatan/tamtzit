import { useId, useState } from "react";
import { DEFAULT_STYLE, LENGTHS, type SummaryLength, type SummaryStyle } from "../../../shared/study/summaryStyle";
import { LENGTH_NAME } from "../lib/versions";
import "../styles/summaries.css";

/* ── "איך לכתוב את הסיכום": the length and the options of a summary ──
 * docs/study/summaries.md. The upload (one file or many) and "לכתוב באורך
 * אחר" use it alike: the length as three tiles, a line on what it means
 * (and, when the slides are known, about how long it comes out), and the
 * three options folded under "עוד אפשרויות" (open when one of them is not
 * the default). Every setting keeps all the facts of the slides; the
 * default writes exactly as before. */

export const LENGTH_NOTE: Record<SummaryLength, string> = {
  short: "כל העובדות מהשקפים, במשפטים קצרים. בערך שליש פחות מילים.",
  normal: "כמו שהסיכומים נכתבים תמיד.",
  long: "כל מנגנון מוסבר צעד אחר צעד. בערך 40% יותר מילים.",
};

export const OPTION = {
  boxes: { name: "תיבות ״הרחבה״", what: "ידע שלא נאמר בהרצאה, בתיבה נפרדת. בלי התיבות, הסיכום נשאר רק עם מה שבשקפים." },
  hebrew: { name: "מונחים גם בעברית", what: "המונח העברי בסוגריים, בפעם הראשונה שמונח באנגלית מופיע." },
  exam: { name: "דגש למבחן", what: "בסוף כל חלק, תיבה ״למבחן״ עם מה שהכי סביר שיישאל." },
} as const;

type Props = {
  value: SummaryStyle;
  onChange: (s: SummaryStyle) => void;
  /** About how long each length comes out ("כ-17 עמודים"), when the slides are known. */
  sizeOf?: (length: SummaryLength) => string | null;
  /** A length to mark: the one the group's summary is written in ("של הקבוצה"). */
  ownLength?: SummaryLength;
  disabled?: boolean;
  /** The heading; the upload's by default. */
  title?: string;
};

export default function StylePicker({ value, onChange, sizeOf, ownLength, disabled, title = "איך לכתוב את הסיכום" }: Props) {
  const id = useId();
  const optionsOn = !value.boxes || value.hebrew || value.exam;
  const [open, setOpen] = useState(optionsOn);
  const size = sizeOf?.(value.length);
  const set = (patch: Partial<SummaryStyle>) => onChange({ ...value, ...patch });
  return (
    <fieldset className="sum-style" disabled={disabled}>
      <legend id={`${id}-t`} className="sum-style-title">
        {title}
      </legend>
      <div className="a-seg sum-style-len" role="radiogroup" aria-labelledby={`${id}-t`}>
        {LENGTHS.map((l) => (
          <button key={l} type="button" role="radio" aria-checked={value.length === l} className="a-btn small" onClick={() => set({ length: l })}>
            {LENGTH_NAME[l]}
            {/* The space keeps the two words apart when the name is read aloud. */}
            {ownLength === l ? <> <span className="sum-style-own">של הקבוצה</span></> : null}
          </button>
        ))}
      </div>
      <p className="a-small a-muted sum-style-note" aria-live="polite">
        {LENGTH_NOTE[value.length]}
        {size ? <span className="sum-style-size"> {size}.</span> : null}
      </p>
      <details className="sum-style-more" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>
          עוד אפשרויות
          {optionsOn && !open ? <span className="a-small a-muted"> · נבחרו</span> : null}
        </summary>
        <div className="a-list">
          {(["boxes", "hebrew", "exam"] as const).map((k) => (
            <label key={k} className="a-li setting-row setting-check sum-style-opt">
              <span className="sum-style-opt-text">
                <span id={`${id}-${k}`}>{OPTION[k].name}</span>
                <span id={`${id}-${k}-w`} className="a-small a-muted">
                  {OPTION[k].what}
                </span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={value[k]}
                aria-labelledby={`${id}-${k}`}
                aria-describedby={`${id}-${k}-w`}
                onChange={(e) => set({ [k]: e.target.checked })}
              />
            </label>
          ))}
        </div>
        {optionsOn ? (
          <button type="button" className="a-link a-small sum-style-reset" onClick={() => onChange({ ...DEFAULT_STYLE, length: value.length })}>
            איפוס האפשרויות
          </button>
        ) : null}
      </details>
    </fieldset>
  );
}
