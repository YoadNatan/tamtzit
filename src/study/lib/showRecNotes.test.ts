import assert from "node:assert/strict";
import { test } from "node:test";
import { readShowRecNotes, REC_KEY, saveShowRecNotes } from "./showRecNotes";

/* ״הערות מההקלטה״ on this device (W; slice 2's ״תצוגה״ ← ״להציג״ and ״שלי״
 * share it): on unless "0", and a storage that throws never breaks it. */

function fakeStore() {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const throwing = {
  getItem: (): string | null => {
    throw new Error("SecurityError");
  },
  setItem: (): void => {
    throw new Error("QuotaExceededError");
  },
};

test("on unless switched off; the two values it writes", () => {
  const s = fakeStore();
  assert.equal(readShowRecNotes(s), true, "nothing stored: on");
  saveShowRecNotes(false, s);
  assert.equal(s.m.get(REC_KEY), "0");
  assert.equal(readShowRecNotes(s), false);
  saveShowRecNotes(true, s);
  assert.equal(s.m.get(REC_KEY), "1");
  assert.equal(readShowRecNotes(s), true);
  s.m.set(REC_KEY, "anything else");
  assert.equal(readShowRecNotes(s), true, "only \"0\" is off");
  assert.equal(REC_KEY, "study-rec-notes", "the key ״שלי״ has always used");
});

test("a storage that throws: on, and a choice holds in this tab until a write works", () => {
  assert.equal(readShowRecNotes(throwing), true);
  assert.equal(readShowRecNotes(null), true, "no storage at all");
  saveShowRecNotes(false, throwing);
  assert.equal(readShowRecNotes(throwing), false, "the switch does not jump back");
  const s = fakeStore();
  saveShowRecNotes(true, s);
  assert.equal(readShowRecNotes(s), true);
  saveShowRecNotes(false, s);
  assert.equal(readShowRecNotes(s), false, "a write that works clears the held choice");
  saveShowRecNotes(true, s);
});
