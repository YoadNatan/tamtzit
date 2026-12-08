import { LETTERS } from "./questionText";

/* ── What the check answered (the bank's "הבדיקה ענתה אחרת", section D 3) ──
 * study_draft_check_detail returns, for a draft the blind check failed, the
 * option it chose and the key's (a one-answer draft), or its order and the
 * key's (a set draft: tf, match, order), whether it found a second option
 * defensible or the question refers to something it does not show, and its
 * sentence. The bank opens it on a tap, under the failed draft. */

export type CheckDetail = {
  choice: number | null;
  answer: number | null;
  seq: number[] | null;
  key_seq: number[] | null;
  ambiguous: boolean;
  unseen: boolean;
  why: string;
};

const ints = (v: unknown): number[] | null => (Array.isArray(v) && v.every((x) => Number.isInteger(x)) ? (v as number[]) : null);
const int = (v: unknown): number | null => (Number.isInteger(v) ? (v as number) : null);

/** The RPC's jsonb, checked field by field; null when it is not one. */
export function parseCheckDetail(data: unknown): CheckDetail | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  return {
    choice: int(o.choice),
    answer: int(o.answer),
    seq: ints(o.seq),
    key_seq: ints(o.key_seq),
    ambiguous: o.ambiguous === true,
    unseen: o.unseen === true,
    why: typeof o.why === "string" ? o.why.trim() : "",
  };
}

/** One line of the sheet: a bold label and its text (rich text, as the options). */
export type CheckLine = { label: string; text: string };

type DraftView = { options: readonly string[]; form?: string | null; layout?: { kind: string; prompts?: readonly string[] } | null };

/** The lines to show for a draft and what the check answered: the choice
 *  and the key, the statements, pairs or order the check gave differently,
 *  then whether the question refers to what it does not show, a second
 *  defensible option, and the check's own sentence. */
export function checkLines(d: DraftView, c: CheckDetail): CheckLine[] {
  const out: CheckLine[] = [];
  const opt = (i: number | null): string | null => {
    if (i === null || i < 0 || i >= d.options.length) return null;
    return d.form === "tap" ? `מספר ${d.options[i]}` : `${LETTERS[i]}. ${d.options[i]}`;
  };
  const form = d.form ?? "one";
  if (form === "tf" && c.seq && c.key_seq) {
    const tf = (v: number | undefined) => (v === 1 ? "נכון" : v === 0 ? "לא נכון" : "לא סימנה");
    d.options.forEach((t, i) => {
      if (c.seq![i] !== c.key_seq![i]) out.push({ label: t, text: `הבדיקה: ${tf(c.seq![i])}. במפתח: ${tf(c.key_seq![i])}.` });
    });
  } else if (form === "match" && c.seq && c.key_seq) {
    const prompts = d.layout?.kind === "match" ? (d.layout.prompts ?? []) : [];
    prompts.forEach((p, i) => {
      if (c.seq![i] === c.key_seq![i]) return;
      const theirs = c.seq![i] !== undefined && c.seq![i] >= 0 && c.seq![i] < d.options.length ? d.options[c.seq![i]] : "לא התאימה";
      out.push({ label: p, text: `הבדיקה: ${theirs}. במפתח: ${d.options[c.key_seq![i]] ?? ""}.` });
    });
  } else if (form === "order" && c.seq && c.key_seq) {
    const sameOrder = c.seq.length === c.key_seq.length && c.seq.every((v, i) => v === c.key_seq![i]);
    if (!sameOrder) {
      const list = (s: readonly number[]) => s.map((i, k) => `${k + 1}. ${d.options[i] ?? "?"}`).join(" ");
      out.push({ label: "הסדר של הבדיקה", text: list(c.seq) });
      out.push({ label: "הסדר במפתח", text: list(c.key_seq) });
    }
  } else if (form === "one" || form === "tap") {
    const chose = opt(c.choice);
    out.push({ label: "הבדיקה בחרה", text: chose ?? "אף תשובה" });
    const key = opt(c.answer);
    if (key && c.answer !== c.choice) out.push({ label: "התשובה במפתח", text: key });
  }
  if (c.unseen) out.push({ label: "חסר בשאלה", text: "היא מפנה למשהו שלא מופיע בה, כמו מטופל, טבלה, איור או שקף." });
  else if (c.ambiguous && (form === "one" || form === "tap") && c.choice !== null && c.choice === c.answer) {
    out.push({ label: "עוד תשובה", text: "הבדיקה בחרה בתשובה שבמפתח, אבל לפי השקפים גם תשובה אחרת נכונה." });
  } else if (c.ambiguous) out.push({ label: "עוד תשובה", text: "לפי הבדיקה, השקפים תומכים ביותר מתשובה אחת." });
  if (c.why) out.push({ label: "למה", text: c.why });
  return out;
}
