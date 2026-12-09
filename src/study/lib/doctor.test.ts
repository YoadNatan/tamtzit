import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { before, test } from "node:test";
import { POLICY } from "../../../server/study/budget";
import type { Chip, NumberedLecture } from "./doctor";
import { actLine, chatText, DOCTOR_FAIL_CODES, doctorFail, DR, keyLine, leftLine, memoryLine, removeLabel, scoreLine } from "./doctorCopy";
import { AGAIN, ALL_STARTERS, REDO, SUM_CHAT } from "./doctorMode";
import { fabHidden, routeChips } from "./doctorPlace";
import { failText } from "./failText";
import type { Route } from "./route";

// doctor.ts imports api.ts, which reads Vite's import.meta.env; bundled into
// this one file it shares this module's import.meta, set before the first
// evaluation: no Supabase here (nothing in these tests calls it).
(import.meta as unknown as { env: Record<string, string> }).env = {};
let D: typeof import("./doctor");
before(async () => {
  D = await import("./doctor");
});

/* הדוקטור's client (docs/study/doctor.md): where the button shows and what
 * the screen under it is about (ids only), the chips, the citations of an
 * answer about several lectures, the error codes, and every word the chat
 * and its entry points say (COPY.md "הדוקטור": no "I" outside the doctor's
 * own answers, nothing gendered, no price, no model's name, all in COPY.md). */

const ID = "aaaaaaaa-0000-4000-8000-000000000001";
const ID2 = "bbbbbbbb-0000-4000-8000-000000000002";
const root = process.cwd();

test("the button stays off where it would cover answering or a clock, and only there", () => {
  const hidden: Route[] = [
    { v: "quiz", q: ID }, // a live quiz or a battle
    { v: "practice", s: "m" },
    { v: "practice", l: ID, s: `l.${ID}` },
    { v: "practice", s: `x.${ID}` }, // a simulation, its clock and its result
    { v: "practice", s: `k.${ID}` }, // a set
    { v: "practice", s: `q.${ID}` }, // a live quiz's questions
    { v: "cards", s: "today" },
    { v: "today", run: true },
    { v: "catchup", l: ID },
    { v: "try" },
    { v: "ask", l: ID },
  ];
  const shown: Route[] = [
    { v: "today" },
    { v: "library" },
    { v: "lecture", l: ID },
    { v: "lecture", l: ID, at: { part: 1, anchor: 3 } },
    { v: "practice", l: ID },
    { v: "practice", l: ID, x: "new" },
    { v: "quiz", isNew: true, l: ID },
    { v: "cards", l: ID },
    { v: "group" },
    { v: "me" },
    { v: "course", c: ID },
    { v: "mock", c: ID },
    { v: "exams", e: ID },
    { v: "sets", k: ID },
    { v: "meeting" },
    { v: "trap", l: ID },
    { v: "wall", l: ID },
    { v: "plan" },
  ];
  for (const r of hidden) assert.equal(fabHidden(r), true, JSON.stringify(r));
  for (const r of shown) assert.equal(fabHidden(r), false, JSON.stringify(r));
});

test("what the screen is about, as chips: ids and numbers only", () => {
  const cases: Array<[Route, Chip[]]> = [
    [{ v: "lecture", l: ID }, [{ k: "lecture", id: ID }]],
    [{ v: "lecture", l: ID, at: { part: 2, anchor: 5 } }, [{ k: "paragraph", id: ID, part: 2, anchor: 5 }]],
    [{ v: "lecture", l: ID, slide: 12 }, [{ k: "slide", id: ID, n: 12 }]],
    [{ v: "practice", s: "m" }, [{ k: "mistakes" }]],
    [{ v: "practice", s: `e.${ID2}` }, [{ k: "exam", id: ID2 }]],
    [{ v: "practice", s: `k.${ID2}` }, [{ k: "set", id: ID2 }]],
    [{ v: "practice", l: ID, s: "e.not-an-id" }, [{ k: "lecture", id: ID }]],
    [{ v: "practice", s: "e.not-an-id" }, []],
    [{ v: "practice", l: ID }, [{ k: "lecture", id: ID }]],
    [{ v: "exams", e: ID2, l: ID }, [{ k: "exam", id: ID2 }]],
    [{ v: "exams", l: ID }, [{ k: "lecture", id: ID }]],
    [{ v: "sets", k: ID2 }, [{ k: "set", id: ID2 }]],
    [{ v: "sets", l: ID }, [{ k: "lecture", id: ID }]],
    [{ v: "course", c: ID2 }, [{ k: "topic", course: ID2, q: "" }]],
    [{ v: "mock", c: ID2 }, [{ k: "topic", course: ID2, q: "" }]],
    [{ v: "cards", l: ID }, [{ k: "lecture", id: ID }]],
    [{ v: "trap", l: ID }, [{ k: "lecture", id: ID }]],
    [{ v: "eve", l: ID }, [{ k: "lecture", id: ID }]],
    [{ v: "today" }, []],
    [{ v: "library" }, []],
    [{ v: "group" }, []],
    [{ v: "me" }, []],
  ];
  for (const [r, chips] of cases) assert.deepEqual(routeChips(r), chips, JSON.stringify(r));
});

test("a chip is added once, the newest win, one course and one ״הטעויות שלי״ at a time", () => {
  const a: Chip = { k: "lecture", id: "a" };
  const b: Chip = { k: "lecture", id: "b" };
  assert.deepEqual(D.addChip([], a), [a]);
  assert.deepEqual(D.addChip([a], { k: "lecture", id: "a" }), [a], "once");
  assert.deepEqual(D.addChip([a, b], a), [b, a], "added again, it moves to the end");
  const five = ["1", "2", "3", "4", "5"].reduce<Chip[]>((l, id) => D.addChip(l, { k: "lecture", id }), []);
  assert.equal(D.MAX_CHIPS, 4);
  assert.deepEqual(five.map((c) => (c as { id: string }).id), ["2", "3", "4", "5"], "at most 4, the oldest goes");
  const t1: Chip = { k: "topic", course: "c1", q: "" };
  const t2: Chip = { k: "topic", course: "c2", q: "" };
  assert.deepEqual(D.addChip([t1, a], t2), [a, t2], "one course");
  assert.deepEqual(D.addChip([{ k: "mistakes" }, a], { k: "mistakes" }), [a, { k: "mistakes" }], "one ״הטעויות שלי״");
  assert.notEqual(D.chipKey({ k: "slide", id: "a", n: 1 }), D.chipKey({ k: "slide", id: "a", n: 2 }));
});

test("a course's chip asks about the message itself, else the course's name", () => {
  const t: Chip = { k: "topic", course: "c", q: "" };
  const l: Chip = { k: "lecture", id: "a" };
  const name = () => "פרמקולוגיה";
  const [sent, lec] = D.chipsToSend([t, l], "  מה   זה\nאוטופגיה?  ", name);
  assert.deepEqual(sent, { k: "topic", course: "c", q: "מה זה אוטופגיה?" });
  assert.equal(lec, l, "the other chips go as they are");
  assert.equal((D.chipsToSend([t], "א".repeat(300), name)[0] as { q: string }).q.length, 120, "its first 120 characters");
  assert.deepEqual(D.chipsToSend([t], "", name), [{ k: "topic", course: "c", q: "פרמקולוגיה" }], "no text: the course's name");
  assert.deepEqual(D.chipsToSend([t], " ", () => ""), [{ k: "topic", course: "c", q: "הקורס" }], "nothing at all");
  const asked: Chip = { k: "topic", course: "c", q: "כבר נשאל" };
  assert.equal(D.chipsToSend([asked], "שאלה אחרת", name)[0], asked, "a chip with its own question keeps it");
});

test("a chat's stored chips: the valid ones, at most 4, a course's question asked anew", () => {
  const context = [{ k: "lecture", id: "a" }, { k: "topic", course: "c", q: "מה שנשאל קודם" }, null, { x: 1 }, "s", { k: "slide", id: "b", n: 3 }, { k: "mistakes" }, { k: "set", id: "d" }];
  assert.deepEqual(D.chatChips({ context: context as unknown as Chip[] }), [
    { k: "lecture", id: "a" },
    { k: "topic", course: "c", q: "" },
    { k: "slide", id: "b", n: 3 },
    { k: "mistakes" },
  ]);
  assert.deepEqual(D.chatChips({ context: null as unknown as Chip[] }), []);
});

test("an answer about several lectures: each source once, in order, only the chat's own lectures", () => {
  const lectures: NumberedLecture[] = [
    { n: 1, id: "L1", title: "א" },
    { n: 2, id: "L2" },
  ];
  const text = "לפי [הרצאה 1 · ש׳ 12] וגם [הרצאה 2 · ש' 3-5], שוב [הרצאה 1 · ש׳ 12], [הרצאה 2 · ש׳ 7, 9] ו-[הרצאה 9 · ש׳ 1].";
  assert.deepEqual(D.cites(text, lectures), [
    { key: "1:12", lecture: "L1", n: 1, slide: 12 },
    { key: "2:3", lecture: "L2", n: 2, slide: 3 },
    { key: "2:7", lecture: "L2", n: 2, slide: 7 },
  ]);
  assert.deepEqual(D.cites("[ש׳ 12] בלי הרצאה", lectures), [], "a one-lecture tag is the summary's own");
  const kept = D.keepCites("ראו [הרצאה 2 · ש׳ 12] כאן");
  assert.equal(kept, "ראו [הרצאה 2 · ש׳ 12] כאן", "a citation never breaks across lines; the rest is untouched");
});

test("an error's code: fetch's own failures are ״network״, the server's codes pass as they are", () => {
  assert.equal(D.codeOf(new TypeError("Failed to fetch")), "network");
  assert.equal(D.codeOf(new TypeError("anything")), "network", "fetch rejects with a TypeError");
  assert.equal(D.codeOf(new Error("NetworkError when attempting to fetch resource.")), "network");
  assert.equal(D.codeOf(new Error("Load failed")), "network");
  assert.equal(D.codeOf(new Error("daily_limit")), "daily_limit");
  assert.equal(D.codeOf("chat_line"), "chat_line");
  assert.equal(D.codeOf(null), "");
});

test("no day's count (one budget): DAILY is the server's, none, and nothing is read; a day's line would count messages, never money; the refusals say when the doctor is back", async () => {
  assert.equal(D.DAILY, null);
  assert.equal(D.DAILY, POLICY.chat.daily, "the server's count a day");
  assert.equal(await D.chatsLeft("g"), null, "not counted: no line, and no read (no Supabase here)");
  assert.equal(leftLine(40), "נשארו היום 40 הודעות");
  assert.equal(leftLine(2), "נשארו היום 2 הודעות");
  assert.equal(leftLine(1), "נשארה היום הודעה אחת");
  assert.equal(leftLine(0), "ההודעות של היום נגמרו. הדוקטור חוזר מחר.");
  assert.equal(leftLine(-1), leftLine(0));
  assert.equal(doctorFail("daily_limit"), "הדוקטור חוזר מחר.");
  for (const c of ["chat_line", "budget", "reserve", "member_share"]) assert.equal(doctorFail(c), "הדוקטור חוזר בחודש הבא.", c);
  assert.equal(doctorFail("off"), "הדוקטור לא זמין כרגע.");
  assert.equal(doctorFail(" not answered "), "קודם עונים על השאלה, ואז אפשר לדבר עליה.", "trimmed");
  assert.equal(doctorFail("network"), "אין חיבור כרגע. כדאי לבדוק את החיבור ולנסות שוב.");
  for (const c of ["rate_limited", "overloaded", "timeout", "refusal", "http_500"]) assert.equal(doctorFail(c), failText(c, "ask"), `${c}: ״לשאול״'s words`);
});

test("the member's side of an act, as the server stores it", () => {
  assert.equal(actLine(null, "מה זה?", ""), "מה זה?", "their own words first");
  assert.equal(actLine({ k: "next" }, "", ""), "שאלה הבאה");
  assert.equal(actLine({ k: "hint", q: ID }, "", "x"), "רמז");
  assert.equal(actLine({ k: "wrong" }, "", ""), "נראה לי שזה לא נכון");
  assert.equal(actLine({ k: "talk", q: ID }, "", "  מה   גורם\nלחמצת? "), "לדבר על השאלה: מה גורם לחמצת?");
  assert.equal(actLine({ k: "talk", q: ID }, "", ""), "לדבר על השאלה");
  const long = actLine({ k: "talk", q: ID }, "", "א".repeat(300));
  assert.equal([...long].length, 120);
  assert.ok(long.endsWith("…"));
  assert.equal(actLine(null, "", ""), "");
});

test("a whole chat as text: its title, then each message under who wrote it; the practice line", () => {
  const t = chatText("  למה  Loop diuretics?  ", [
    { role: "member", mode: "explain", body: "למה Loop diuretics?" },
    { role: "doctor", mode: "explain", body: "כי NKCC2. [ש' 6]\n" },
    { role: "doctor", mode: "deep", body: "  " },
    { role: "member", body: "ועוד" },
  ]);
  assert.equal(t, "למה Loop diuretics?\n\nההודעה שלי:\nלמה Loop diuretics?\n\nהדוקטור · הסבר:\nכי NKCC2. [ש' 6]\n\nההודעה שלי:\nועוד");
  assert.equal(chatText("", [{ role: "doctor", body: "x" }]), "שיחה עם הדוקטור\n\nהדוקטור:\nx", "no title, no mode");
  assert.equal(scoreLine(2, 3), "תשובות נכונות בשיחה: 2 מתוך 3");
});

test("the memory's lines, the chip's ✕ and the key", () => {
  assert.equal(memoryLine({ item: "mode", kind: "mode", value: "deep", source: "picked" }), "מצב: העמקה");
  assert.equal(memoryLine({ item: "level", kind: "level", value: "basic", source: "picked" }), "רמה: בסיס");
  assert.equal(memoryLine({ item: "t", kind: "topic", value: "חומצה-בסיס", source: "practice" }), "נושא שכדאי לחזק: חומצה-בסיס");
  assert.equal(memoryLine({ item: "exam", kind: "exam", value: "2027-02-05", source: "plan" }), "המבחן: 5.2.2027");
  assert.equal(removeLabel("פסקה"), "להסיר: פסקה");
  assert.equal(keyLine("ב"), "התשובה הנכונה: ב");
});

/* ── The words ── */

function strings(x: unknown, out: string[] = []): string[] {
  if (typeof x === "string") out.push(x);
  else if (x && typeof x === "object") for (const v of Object.values(x)) strings(v, out);
  return out;
}
/** Every line the chat and its entry points say, a value as its {name}. */
const COPY = [
  ...strings(DR),
  ...DOCTOR_FAIL_CODES.map(doctorFail),
  leftLine(0),
  leftLine(1),
  leftLine(7).replace("7", "{n}"),
  actLine({ k: "talk", q: ID }, "", "{stem}"),
  actLine({ k: "talk", q: ID }, "", ""),
  memoryLine({ item: "t", kind: "topic", value: "{topic}", source: "practice" }),
  memoryLine({ item: "m", kind: "mode", value: "practice", source: "picked" }).replace("תרגול", "{mode}"),
  memoryLine({ item: "l", kind: "level", value: "basic", source: "picked" }).replace("בסיס", "{level}"),
  removeLabel("{chip}"),
  keyLine("{letter}"),
  scoreLine(7, 9).replace("7", "{right}").replace("9", "{all}"),
  ...ALL_STARTERS.map((s) => s.text),
  ...REDO.map((r) => r.text),
  AGAIN,
  SUM_CHAT,
];
/** The member speaks in these (their own message, their own choice, their own chats, a step they send). */
const HER_OWN = new Set([DR.wrong, DR.mine, DR.chatsTitle, DR.myMsg, ...ALL_STARTERS.map((s) => s.text), ...REDO.map((r) => r.text), AGAIN, SUM_CHAT]);
const END = "(?=$|[\\s.,:;?״…)])";
const FIRST_PERSON = new RegExp(`(^|[\\s״(])(אני|אנחנו|אותי|אצלי|לי|אשמח|אסביר|אעזור|אנסה|הבנתי|חשבתי)${END}`);
const GENDERED = new RegExp(`(^|[\\s״(])(אתה|לחץ|לחצי|תבחר|תבחרי|מוכן|מוכנה|תוכל|תוכלי|אליך|עליך)${END}`);
const SPELLING = new RegExp(`(^|[\\s״(])(הכל|הזאת)${END}`);
const MODELS = /claude|opus|sonnet|haiku|gpt|gemini|deepseek|qwen|kimi|glm|openai|anthropic/i;
const PRICE = /\$|₪|דולר|שקל|מחיר|עלות|תקציב/;

test("the app's words never say ״I״, are never gendered, never name a price or a model", () => {
  assert.ok(COPY.length > 90);
  for (const s of COPY) {
    if (!HER_OWN.has(s)) assert.ok(!FIRST_PERSON.test(s), `first person: ${s}`);
    assert.ok(!GENDERED.test(s), `gendered: ${s}`);
    assert.ok(!SPELLING.test(s), `״הכול״ and ״הזו״: ${s}`);
    assert.ok(!MODELS.test(s), `a model's name: ${s}`);
    assert.ok(!PRICE.test(s), `a price: ${s}`);
    assert.ok(!/["'!]/.test(s), `no ASCII quotes, no ״!״: ${s}`);
  }
});

/** The entry points' words, written in place (a shared chunk of the words would cost the entry chunk its name). */
const IN_PLACE: Array<[string, string]> = [
  ["src/study/features/doctor.tsx", "הדוקטור"],
  ["src/study/components/DoctorHost.tsx", "הדוקטור"],
  ["src/study/components/SummaryView.tsx", "הדוקטור"],
  ["src/study/components/Library.tsx", "הדוקטור: ״"],
  ["src/study/components/CourseScreen.tsx", "הדוקטור על כל הקורס"],
  ["src/study/components/PracticeQuestion.tsx", DR.talk],
  ["src/study/components/MockRun.tsx", DR.talk],
  ["src/study/components/PracticeSession.tsx", "לעבור עליהן עם הדוקטור"],
  ["src/study/components/Group.tsx", DR.chatsTitle],
  ["src/study/components/Group.tsx", DR.chatsSub],
];

test("every word is in COPY.md", () => {
  const md = readFileSync(join(root, "docs", "study", "COPY.md"), "utf8");
  assert.deepEqual([...new Set(COPY)].filter((s) => !md.includes(s)), []);
  for (const [file, words] of IN_PLACE) {
    assert.ok(readFileSync(join(root, file), "utf8").includes(words), `${file}: ${words}`);
    assert.ok(md.includes(words), `COPY.md: ${words}`);
  }
  assert.equal(memoryLine({ item: "e", kind: "exam", value: "2027-02-05", source: "plan" }), "המבחן: 5.2.2027", "COPY.md: המבחן: {d}.{m}.{yyyy}");
  assert.ok(md.includes("המבחן: {d}.{m}.{yyyy}"));
});

test("the slot module keeps the words, the data and the chat out of the entry chunk", () => {
  const slot = readFileSync(join(root, "src", "study", "features", "doctor.tsx"), "utf8");
  const runtime = slot.replace(/^import type [^;]+;$/gm, "");
  assert.ok(!/from "\.\.\/lib\/doctor(Copy|Place)?"/.test(runtime), "only types from lib/doctor");
  assert.ok(!/from "\.\.\/components\/Doctor/.test(runtime), "the host only through lazy()");
  assert.match(slot, /lazy\(retryImport\(\(\) => import\("\.\.\/components\/DoctorHost"\)\)\)/);
  const host = readFileSync(join(root, "src", "study", "components", "DoctorHost.tsx"), "utf8");
  assert.ok(!/from "\.\.\/lib\/doctor"/.test(host.replace(/^import type [^;]+;$/gm, "")), "the button's chunk leaves the chat's data out");
  assert.match(host, /lazy\(retryImport\(\(\) => import\("\.\/DoctorScreen"\)\)\)/);
});
