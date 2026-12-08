import assert from "node:assert/strict";
import { test } from "node:test";
import { checkLines, parseCheckDetail, type CheckDetail } from "./checkDetail";

const base: CheckDetail = { choice: 1, answer: 0, seq: null, key_seq: null, ambiguous: false, unseen: false, why: "" };
const ONE = { options: ["Hydroxychloroquine", "Methotrexate", "Sulfasalazine", "Leflunomide"], form: "one", layout: null };

test("parseCheckDetail reads the RPC's jsonb and refuses anything else", () => {
  assert.equal(parseCheckDetail(null), null);
  assert.equal(parseCheckDetail([1]), null);
  assert.equal(parseCheckDetail("x"), null);
  assert.deepEqual(parseCheckDetail({ choice: 2, answer: 0, seq: null, key_seq: null, ambiguous: true, unseen: false, why: " לפי [ש' 4]. " }), {
    choice: 2,
    answer: 0,
    seq: null,
    key_seq: null,
    ambiguous: true,
    unseen: false,
    why: "לפי [ש' 4].",
  });
  assert.deepEqual(parseCheckDetail({ choice: "2", seq: [1, "x"], why: 3 }), { choice: null, answer: null, seq: null, key_seq: null, ambiguous: false, unseen: false, why: "" });
});

test("a one-answer draft: what the check chose, the key, and why", () => {
  assert.deepEqual(checkLines(ONE, { ...base, why: "Methotrexate היא תרופת העוגן [ש' 12]." }), [
    { label: "הבדיקה בחרה", text: "ב. Methotrexate" },
    { label: "התשובה במפתח", text: "א. Hydroxychloroquine" },
    { label: "למה", text: "Methotrexate היא תרופת העוגן [ש' 12]." },
  ]);
  // The key, but a second option defensible: the key is not repeated, the reason is said.
  const amb = checkLines(ONE, { ...base, choice: 0, ambiguous: true });
  assert.deepEqual(amb.map((l) => l.label), ["הבדיקה בחרה", "עוד תשובה"]);
  // No choice at all, and a question that refers to what it does not show.
  const unseen = checkLines(ONE, { ...base, choice: null, unseen: true, why: "השאלה מפנה למטופל שלא מתואר בה." });
  assert.deepEqual(unseen.map((l) => l.label), ["הבדיקה בחרה", "התשובה במפתח", "חסר בשאלה", "למה"]);
  assert.equal(unseen[0].text, "אף תשובה");
  // A tap item names pin numbers.
  assert.equal(checkLines({ options: ["3", "5", "1"], form: "tap" }, { ...base, choice: 2, answer: 1 })[0].text, "מספר 1");
});

test("set drafts: only the statements, pairs or order the check gave differently", () => {
  const tf = checkLines({ options: ["א נכון", "ב לא נכון", "ג נכון"], form: "tf" }, { ...base, choice: null, answer: null, seq: [1, 1, 1], key_seq: [1, 0, 1] });
  assert.deepEqual(tf, [{ label: "ב לא נכון", text: "הבדיקה: נכון. במפתח: לא נכון." }]);
  const match = checkLines(
    { options: ["DHFR", "COX", "TNF"], form: "match", layout: { kind: "match", prompts: ["Methotrexate", "Aspirin", "Infliximab"] } },
    { ...base, choice: null, answer: null, seq: [0, 2, 1], key_seq: [0, 1, 2] },
  );
  assert.deepEqual(match.map((l) => l.label), ["Aspirin", "Infliximab"]);
  assert.equal(match[0].text, "הבדיקה: TNF. במפתח: COX.");
  const order = checkLines({ options: ["ב", "א", "ג"], form: "order" }, { ...base, choice: null, answer: null, seq: [0, 1, 2], key_seq: [1, 0, 2], why: "x" });
  assert.deepEqual(order, [
    { label: "הסדר של הבדיקה", text: "1. ב 2. א 3. ג" },
    { label: "הסדר במפתח", text: "1. א 2. ב 3. ג" },
    { label: "למה", text: "x" },
  ]);
});
