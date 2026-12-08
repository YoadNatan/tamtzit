import { endLines, type SmartPick } from "../../../shared/study/smart";
import { isolateLatin } from "../lib/rich";
import "../styles/smart.css";

/* ── ״תרגול חכם״'s end (package B, docs/study/smart.md; bundle owner SM) ──
 * Under the round's score: a line per topic in the order it was asked, right
 * out of asked, ״נושא חלש״ for a weak one, and when it comes back: a mistake
 * the next study day, else after the smallest next gap (shared/study/smart.ts's
 * endLines). The member's own, as the score. */

export default function SmartEnd({ picks, results }: { picks: readonly SmartPick[]; results: ReadonlyArray<{ id: string; correct: boolean }> }) {
  const lines = endLines(picks, results);
  if (!lines.length) return null;
  return (
    <ul className="a-list sm-end" aria-label="לפי נושא">
      {lines.map((l) => (
        <li key={l.key} className="a-li sm-end-row">
          <span dir="rtl">
            <b>
              <bdi>{isolateLatin(l.heading || "נושא", `se${l.key}`)}</bdi>
            </b>
            {" · "}
            {l.rest}
          </span>
        </li>
      ))}
    </ul>
  );
}
