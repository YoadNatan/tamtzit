import assert from "node:assert/strict";
import { test } from "node:test";
import { readTips, setTipsOff, writeTips } from "./tipsStore";

/* ״אוטומציות״ ← ״טיפים״ (slice 2): the switch keeps what the tips were
 * shown and dismissed; a storage that throws never breaks it. */

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
});

test("setTipsOff: off and back on, per member, the memory kept", () => {
  writeTips("u1", { day: 9, today: "T1", counts: { T1: 2 }, dismissed: ["T4"], off: false });
  setTipsOff("u1", true);
  assert.deepEqual(readTips("u1"), { day: 9, today: "T1", counts: { T1: 2 }, dismissed: ["T4"], off: true });
  assert.equal(readTips("u2").off, false, "another member's tips stay on");
  setTipsOff("u1", false);
  assert.deepEqual(readTips("u1"), { day: 9, today: "T1", counts: { T1: 2 }, dismissed: ["T4"], off: false });
  setTipsOff("u3", true);
  assert.deepEqual(readTips("u3"), { day: null, today: null, counts: {}, dismissed: [], off: true }, "nothing stored before");
});

test("setTipsOff: a storage that refuses does not throw", () => {
  const saved = globalThis.localStorage;
  Object.assign(globalThis, {
    localStorage: {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    },
  });
  try {
    assert.doesNotThrow(() => setTipsOff("u1", true));
    assert.equal(readTips("u1").off, false, "nothing could be read: the tips show");
  } finally {
    Object.assign(globalThis, { localStorage: saved });
  }
});
