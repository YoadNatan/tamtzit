import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { before, test } from "node:test";
import { FAIL_CODES, GC, gcFail } from "./groupChatCopy";

// groupChat.ts imports api.ts, which reads Vite's import.meta.env (see doctor.test.ts).
(import.meta as unknown as { env: Record<string, string> }).env = {};
let G: typeof import("./groupChat");
before(async () => {
  G = await import("./groupChat");
});

/* The group's chat (docs/study/group-chat.md): channels, merging live rows,
 * a quote's plain words, calls by name, refusals, and every word in COPY.md
 * (impersonal: no ״אני״, nothing gendered, no price). */

const root = process.cwd();
const row = (id: string, at: string, body = "x") => ({
  id,
  group_id: "g",
  lecture_id: null,
  channel: "g",
  user_id: "u",
  role: "member" as const,
  body,
  quote: null,
  reply_to: null,
  mentions: [],
  asks_doctor: false,
  state: "done" as const,
  meta: {},
  deleted_at: null,
  created_at: at,
  updated_at: at,
});

test("a channel is a lecture or the whole group", () => {
  assert.equal(G.channelOf(null), "g");
  assert.equal(G.channelOf("L1"), "L1");
  assert.equal(G.lectureOf("g"), null);
  assert.equal(G.lectureOf("L1"), "L1");
});

test("merge keeps time order and updates in place", () => {
  const a = row("a", "2026-12-01T10:00:00Z");
  const b = row("b", "2026-12-01T10:01:00Z");
  const c = row("c", "2026-12-01T10:00:30Z");
  assert.deepEqual(G.merge([a, b], c).map((m) => m.id), ["a", "c", "b"]);
  const next = G.merge([a, b], { ...b, body: "y", state: "writing" } as never);
  assert.equal(next.length, 2);
  assert.equal(next[1].body, "y");
});

test("a quote's plain words: no marks, no slide refs, cut at max", () => {
  assert.equal(G.plain("- **עיקר** [ש' 3] ו[קישור](http://x)"), "עיקר וקישור");
  const long = "א".repeat(300);
  const p = G.plain(long, 10);
  assert.equal([...p].length, 10);
  assert.ok(p.endsWith("…"));
});

test("calls by name", () => {
  const members = [
    { user_id: "me", name: "רון" },
    { user_id: "b", name: "בתיה" },
    { user_id: "c", name: "  " },
    { user_id: "a", name: "אלה" },
  ] as never[];
  assert.deepEqual(G.callables(members, "me").map((m: { user_id: string }) => m.user_id), ["a", "b"]);
  const picked = new Map([["a", "אלה"], ["b", "בתיה"]]);
  assert.deepEqual(G.mentionsIn("שלום @אלה", picked), ["a"], "a name removed from the text is not called");
  assert.deepEqual(G.callAt("מה @הד", 6), { from: 3, q: "הד" });
  assert.equal(G.callAt("mail@x", 6), null, "only after a space or at the start");
  assert.equal(G.callAt("@ ", 2), null);
  assert.ok(G.callsDoctor(`${G.DOCTOR_CALL} מה זה?`));
  assert.ok(!G.callsDoctor("הדוקטור"));
});

test("refusals: each code has its words, and the doctor's 'off' is its own", () => {
  for (const c of FAIL_CODES) assert.ok(gcFail(c).length > 5, c);
  assert.equal(gcFail("off"), "הצ׳אט כבוי כרגע.");
  assert.equal(gcFail("off", true), "הדוקטור לא זמין כרגע.");
  assert.equal(gcFail("busy"), "הדוקטור כבר עונה כאן. אפשר לקרוא שוב בעוד רגע.");
  assert.equal(gcFail("daily_limit"), "הדוקטור חוזר מחר.");
  assert.equal(gcFail("??"), "ההודעה לא נשלחה. אפשר לנסות שוב.");
});

const words = (): string[] => {
  const out: string[] = [];
  for (const v of Object.values(GC)) {
    if (typeof v === "string") out.push(v);
  }
  out.push(GC.unread(1), GC.chipCount(3).split(" · ")[0], GC.doctorHint("{lecture}", false), GC.doctorHint(null, true), GC.doctorHint(null, false));
  out.push(GC.quoteFrom("{lecture}"), GC.quoteFrom(""), GC.replyTo("{name}"));
  for (const c of FAIL_CODES) out.push(gcFail(c));
  out.push(gcFail("??"));
  return out;
};

test("every word is in COPY.md, impersonal and without a price", () => {
  const md = readFileSync(join(root, "docs", "study", "COPY.md"), "utf8");
  const all = [...new Set(words())];
  assert.deepEqual(all.filter((s) => !md.includes(s)), []);
  for (const s of all) {
    assert.ok(!/(^|\s)(אני|אנחנו)(\s|$)/.test(s), `no "I": ${s}`);
    assert.ok(!/₪|\$|דולר|שקל/.test(s), `no price: ${s}`);
  }
});

test("the slot keeps the chat out of the entry chunk", () => {
  const slot = readFileSync(join(root, "src", "study", "features", "groupChat.tsx"), "utf8");
  const runtime = slot.replace(/^import type [^;]+;$/gm, "");
  assert.ok(!/from "\.\.\/lib\/groupChat/.test(runtime), "no chat data in the slot");
  assert.ok(!/from "\.\.\/components\/GroupChat/.test(runtime), "the chip only through lazy()");
});
