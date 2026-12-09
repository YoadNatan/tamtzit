import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_STYLE, keepStyle, readStyle, styleBody, type Style } from "./doctorStyle";

function fakeStorage(throwing = false) {
  const m = new Map<string, string>();
  const g = globalThis as unknown as { localStorage?: Storage };
  g.localStorage = {
    getItem: (k: string) => {
      if (throwing) throw new Error("no storage");
      return m.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (throwing) throw new Error("no storage");
      m.set(k, v);
    },
    removeItem: (k: string) => {
      if (throwing) throw new Error("no storage");
      m.delete(k);
    },
  } as Storage;
  return m;
}

test("the settings on the phone: the defaults until changed, each kept, the defaults leave nothing", () => {
  const m = fakeStorage();
  assert.deepEqual(readStyle(), DEFAULT_STYLE);
  const mine: Style = { ...DEFAULT_STYLE, length: "short", terms: "he", check: true, size: "l", follow: false };
  keepStyle(mine);
  assert.deepEqual(readStyle(), mine);
  keepStyle(DEFAULT_STYLE);
  assert.equal(m.size, 0, "back to the defaults: nothing stored");
});

test("a stored value that is off reads as its default, one by one", () => {
  const m = fakeStorage();
  m.set("study-dr-style", JSON.stringify({ length: "huge", terms: "he", exam: "yes", check: true, size: 3, follow: null, voice: "calm" }));
  assert.deepEqual(readStyle(), { ...DEFAULT_STYLE, terms: "he", check: true });
  m.set("study-dr-style", "not json");
  assert.deepEqual(readStyle(), DEFAULT_STYLE);
  m.set("study-dr-style", "[1,2]");
  assert.deepEqual(readStyle(), DEFAULT_STYLE);
});

test("a phone with no storage: the defaults, and keeping never throws", () => {
  fakeStorage(true);
  assert.deepEqual(readStyle(), DEFAULT_STYLE);
  assert.doesNotThrow(() => keepStyle({ ...DEFAULT_STYLE, length: "long" }));
});

test("the server gets the answer settings only when one differs; never the size or the follow-ups", () => {
  assert.equal(styleBody(DEFAULT_STYLE), null);
  assert.equal(styleBody({ ...DEFAULT_STYLE, size: "l", follow: false }), null, "the phone's own settings stay on the phone");
  assert.deepEqual(styleBody({ ...DEFAULT_STYLE, exam: false }), { length: "normal", terms: "en", exam: false, check: false });
  assert.deepEqual(styleBody({ ...DEFAULT_STYLE, length: "long", check: true }), { length: "long", terms: "en", exam: true, check: true });
});
