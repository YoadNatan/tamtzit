import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { deviceLabel } from "../../../server/study/names";
import { failText } from "./failText";
import { NAMES_ENTRY, NAMES_PASTE } from "./installCopy";
import {
  DEVICE_NAMES,
  JOIN_NAMES,
  NAMES_FAIL_CODES,
  NM,
  PASTE,
  deviceName,
  groupCodeFrom,
  lockOk,
  namesFail,
  noticesFrom,
  unanswered,
  whenText,
} from "./namesPure";

/* Names' words and pure helpers (docs/study/names.md; SQL section I 2): the
 * group's link a paste carries, the notices' device and time, the refusals,
 * and the voice of every line (docs/study/COPY.md). */

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

test("groupCodeFrom: the invite link, the invite message or the code alone, upper case; anything else null", () => {
  assert.equal(groupCodeFrom("https://tamtzit.example/?join=abc123"), "ABC123");
  assert.equal(groupCodeFrom("https://tamtzit.example/?v=sets&join=Q7RT2X&x=1"), "Q7RT2X");
  assert.equal(groupCodeFrom("מצטרפים לתמצית: https://tamtzit.example/?join=ab12cd (קוד: AB12CD)"), "AB12CD");
  assert.equal(groupCodeFrom("ההזמנה (קוד: zz99aa)"), "ZZ99AA");
  assert.equal(groupCodeFrom("  ab12cd  "), "AB12CD");
  assert.equal(groupCodeFrom("AB1-2CD"), "AB12CD");
  for (const bad of ["", "   ", null, undefined, "ABC12", "ABC1234", "https://tamtzit.example/?join=ABC1234", "https://tamtzit.example/#k=ABCDEFGHJKLMNPQR", "ABCD-EFGH-JKLM-NPQR", "שלום"]) {
    assert.equal(groupCodeFrom(bad), null, String(bad));
  }
});

test("deviceName: every label the server gives has words; anything else is a device", () => {
  const uas = [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)",
    "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)",
    "Mozilla/5.0 (Linux; Android 14; Pixel 8)",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    "Mozilla/5.0 (X11; Linux x86_64)",
  ];
  for (const ua of uas) {
    const label = deviceLabel(ua);
    assert.ok(label in DEVICE_NAMES, `${label}: ${ua}`);
  }
  assert.equal(deviceName(deviceLabel("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", true)), "אייפד", "an iPad's Safari says Macintosh");
  assert.equal(deviceName("iphone"), "אייפון");
  assert.equal(deviceName("android"), "טלפון אנדרואיד");
  assert.equal(deviceName(""), "מכשיר");
  assert.equal(deviceName(null), "מכשיר");
  assert.equal(deviceName("toaster"), "מכשיר");
});

test("whenText: today, yesterday or the date, Israel time", () => {
  const now = new Date("2026-12-08T12:00:00Z"); // 14:00 in Israel
  assert.equal(whenText("2026-12-08T09:30:00Z", now), "היום, 11:30");
  assert.equal(whenText("2026-12-07T22:30:00Z", now), "היום, 00:30", "after midnight in Israel");
  assert.equal(whenText("2026-12-07T20:05:00Z", now), "אתמול, 22:05");
  assert.equal(whenText("2026-11-30T08:00:00Z", now), "30.11, 10:00");
  assert.equal(whenText("", now), "");
  assert.equal(whenText(null, now), "");
  assert.equal(whenText("not a date", now), "");
});

test("lockOk: exactly 4 digits", () => {
  assert.ok(lockOk("0000"));
  assert.ok(lockOk("4821"));
  for (const bad of ["", "123", "12345", "12a4", " 1234", "١٢٣٤", "12.4"]) assert.ok(!lockOk(bad), bad);
});

test("noticesFrom: only well-formed rows, newest first; unanswered: after what this device answered", () => {
  const rows = noticesFrom([
    { id: 3, kind: "signin", label: "iphone", at: "2026-12-08T09:00:00Z" },
    { id: 7, kind: "wrong", label: "android", at: "2026-12-08T10:00:00Z" },
    { id: 5, kind: "signin", label: 4, at: "2026-12-08T09:30:00Z" },
    { id: "8", kind: "signin", label: "mac", at: "2026-12-08T11:00:00Z" },
    { id: 9, kind: "other", label: "mac", at: "2026-12-08T11:00:00Z" },
    { id: 10, kind: "signin", label: "mac" },
    null,
    "x",
  ]);
  assert.deepEqual(
    rows.map((n) => [n.id, n.kind, n.label]),
    [
      [7, "wrong", "android"],
      [5, "signin", ""],
      [3, "signin", "iphone"],
    ],
  );
  assert.deepEqual(noticesFrom(null), []);
  assert.deepEqual(noticesFrom({ id: 1 }), []);
  assert.deepEqual(unanswered(rows, 0).map((n) => n.id), [7, 5, 3]);
  assert.deepEqual(unanswered(rows, 5).map((n) => n.id), [7]);
  assert.deepEqual(unanswered(rows, 7), []);
});

test("namesFail: every refusal of names has its own words; the tries left; anything else as failText words it", () => {
  for (const code of NAMES_FAIL_CODES) {
    const line = namesFail(code);
    assert.ok(line && line !== failText("something new", "group"), `${code}: ${line}`);
  }
  assert.equal(namesFail("wrong lock"), "נעילה שגויה.");
  assert.equal(namesFail("wrong lock", 1), "נעילה שגויה. נשאר עוד ניסיון אחד.");
  assert.equal(namesFail("wrong lock", 3), "נעילה שגויה. נשארו עוד 3 ניסיונות.");
  assert.equal(namesFail("wrong lock", 0), "נעילה שגויה.");
  assert.equal(namesFail("held"), NM.held);
  assert.equal(namesFail("not here", undefined, true), NM.notHereLock, "setting one's own lock");
  assert.notEqual(namesFail("not here"), NM.notHereLock, "signing in");
  assert.equal(namesFail("network"), failText("network", "group"));
  assert.equal(namesFail("session ended"), failText("session ended", "group"));
  // The server's refusals (server/study/names.ts and section I 2's lock), each with words here.
  for (const code of ["group not found", "name not found", "not here", "owner needs lock", "names off", "too many tries", "held", "wrong lock", "sign-in failed", "owner", "bad lock"]) {
    assert.ok(NAMES_FAIL_CODES.includes(code), code);
  }
});

test("the join screen's words are the same everywhere they are quoted", () => {
  assert.equal(JOIN_NAMES, "כבר בקבוצה? בוחרים את השם שלך");
  assert.equal(NAMES_ENTRY, JOIN_NAMES, "the install steps' quote");
  assert.equal(NAMES_PASTE, PASTE, "the paste button, quoted in the install steps and help");
  assert.equal(PASTE, "להדביק את קישור הקבוצה");
  assert.ok(read("src/study/components/Join.tsx").includes(`"${JOIN_NAMES}"`), "Join.tsx, in the entry chunk, says it itself");
  assert.ok(read("src/study/lib/failText.ts").includes(`״${JOIN_NAMES}״`), "the signed-out lines quote it");
  assert.ok(read("src/study/components/Join.tsx").includes(`"עוד לא בקבוצה? הצטרפות"`));
});

/** Every string NM holds, its functions called with a sample. */
function lines(): string[] {
  const out: string[] = [];
  for (const v of Object.values(NM)) {
    if (typeof v === "string") out.push(v);
    else out.push((v as (...a: unknown[]) => string)("נועה", "אייפון"), (v as (...a: unknown[]) => string)(2, "היום, 14:02"), (v as (...a: unknown[]) => string)(1, "x"));
  }
  return out.filter((s) => typeof s === "string" && s.length > 0);
}

test("the voice (COPY.md): no ״!״, no ASCII quotes, nothing gendered for the reader, no slash forms, no Latin words", () => {
  const all = [...lines(), ...Object.values(DEVICE_NAMES), ...NAMES_FAIL_CODES.map((c) => namesFail(c, 2))];
  assert.ok(all.length > 60, `${all.length} lines`);
  for (const s of all) {
    assert.ok(!s.includes("!"), s);
    assert.ok(!/["'`]/.test(s), `no ASCII quote: ${s}`);
    assert.ok(!/[א-ת]\/[א-ת]/.test(s), `no slash form: ${s}`);
    assert.ok(!/(^|\s)(אתה|לחץ|לחצי|תבחר|תבחרי|מוכן|מוכנה|תוכל|תוכלי|אליך|עליך|מישהו|מישהי)(\s|[.,?]|$)/.test(s), `nothing gendered for the reader: ${s}`);
    assert.ok(!/[A-Za-z]{2,}/.test(s), `no Latin words (no product or company names, no Face ID): ${s}`);
  }
  // The words the design names.
  assert.equal(NM.signedIn, "נכנסו בשם שלך ממכשיר חדש");
  assert.equal(NM.wrongTry, "ניסו להיכנס בשם שלך עם נעילה שגויה");
  assert.equal(NM.me, "זה אני");
  assert.equal(NM.cut, "לנתק");
  assert.equal(NM.padLabel, "נעילה של 4 ספרות");
  assert.equal(NM.reset, "לאפס נעילה ולנתק");
  assert.equal(NM.installCopy, "העתקה");
  assert.ok(NM.cutAsk.includes("המכשיר הזה נשאר מחובר"), "the confirm says this device stays");
  assert.ok(NM.cutAsk.includes("תוך שעה"), "and when the others leave");
});

test("nothing in names' client code logs (not a lock, a device's id or a token)", () => {
  for (const f of ["src/study/lib/names.ts", "src/study/lib/namesPure.ts", "src/study/components/NamesParts.tsx", "src/study/features/names.tsx"]) {
    assert.ok(!/console\.|debugger/.test(read(f)), f);
  }
});
