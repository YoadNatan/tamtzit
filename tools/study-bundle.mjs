#!/usr/bin/env node
// The study app's bundle check (spec §5.3; §12.2.5, review F-8; F-11).
// Builds the site as `npm run build` does (vite.config.ts, the one entry,
// index.html, split as it is in production), with every VITE_STUDY_* flag
// on, in memory, and reads the study entry chunk:
//
//   - it must stay under 410 kB (Vite's kB, 1,000 bytes; raised from 400 for
//     the wave of notifications, practice sets, sheets and models, owner's
//     decision OD2 of 26 Nov 2026, docs/study/DECISIONS-2026-11-26.md);
//   - no package screen may be in it: src/study/components/*Screen.tsx, and
//     Catchup.tsx, Museum.tsx, Pulse.tsx, Wall.tsx and Boss.tsx (each slot
//     module loads its screens lazily; a static import would carry the screen
//     into every page load);
//   - no chunk of the study app may say "מבחן חי", "תחרותי" or "נקודות על
//     תשובה נכונה ומהירה" (decision 2's names: F-15);
//   - no chunk of the build may hold the server PDF's renderer: Chromium
//     (@sparticuz/chromium), Playwright (playwright-core) or server/ code
//     (only api/study/pdf.ts loads them, docs/study/pdf.md);
//
// and lists each package's static share of the entry chunk (budget: 8 kB a
// package; F's shell and the libraries have none). A package of the wave has
// a hard cap of its own (notifications, R: 1,200 B; practice sets, QS:
// 2,000 B, design-practice §10 and OD2; uploaded sheets, O: 1,500 B; the
// models package, Y, "השוואת מודלים": 1,500 B, the workflow's room for it in
// the 410 kB limit; practice first, PF: 300 B, slice 1 of
// docs/study/practice-first.md, which has no slot module, so none of it may
// be there; reading over time, RV: 700 B, the ״תצוגה״ button through its
// slot, the reading modes, AutosScreen, review rows, slice 2 of
// docs/study/spec-d.md; a lecture's names, TL: 300 B, docs/study/titles.md,
// which has no slot module either: the Hebrew line under a title is F's
// library and reader, while the file's name with "לשנות שם" under the reader
// and the title cleaner load lazily; names, NM: 2,000 B, "בוחרים את השם"
// through its slot, docs/study/names.md; ״תרגול חכם״, SM: 300 B, package B
// of docs/study/smart.md, which has no slot module, so none of it may be
// there; הדוקטור, DR: 1,000 B, the slot that loads its button and its chat,
// docs/study/doctor.md; files with weights, WT: 300 B, phase 1C of
// docs/study/weights.md, which has no slot module: "לפי מה לכתוב" loads
// lazily inside "סט חדש"; the group's chat, GC: 600 B, the slot that loads
// the lecture's chip, docs/study/group-chat.md) and only its slot module in the entry: every other
// module of it must load lazily. WP1 (the design's "6 kB" of entry code
// moved to lazy chunks) was done in slice 2 (docs/study/review.md): the
// cards' data (lib/cardsData.ts) and the cards rows of the practice hub and
// "שלי" (components/CardsHome.tsx) left the entry, 407,126 → 399,472 B with
// every flag on, 7,654 B (docs/study/sets.md has the numbers).
//
//   npm run test:bundle
//   node tools/study-bundle.mjs --flags off      the same with every flag off
//                                                (each VITE_STUDY_* "0": the PDF is on unless "0")
//
// It writes nothing: no dist/, no cache outside node_modules/.cache.
import { build } from "vite";
import { fileURLToPath } from "node:url";
import { relative, sep } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const flagsOff = process.argv.includes("--flags") && process.argv[process.argv.indexOf("--flags") + 1] === "off";

const FLAGS = [
  "QUESTIONS", "PRACTICE", "QUIZ", "CARDS", "CARDS_REVIEW", "CORRECTIONS", "ASK", "RECORDINGS", "PDF", "ACCOUNT",
  "PROGRESS", "MARATHONS", "EXAMS", "MEETING", "ANCHOR", "VAR", "WALL", "TODAY", "GUESS", "NEEDS_ME", "PULSE",
  "MUSEUM", "BOSS", "GROUP_PLAN", "TRAPS", "BLANK_TABLE", "QUIZ_ROUNDS", "EVE", "GUIDE", "QTYPES", "COURSES", "INSTALL",
  "NOTIFY", "MAKE", "SETS", "SHEETS", "SHEETS_FORMS", "SIMILAR", "MODELS", "PRACTICE_FIRST", "REVIEW", "TITLES", "NAMES", "SMART",
  "DOCTOR", "WEIGHTS", "GROUP_CHAT", "FREE_EDIT",
];
for (const f of FLAGS) process.env[`VITE_STUDY_${f}`] = flagsOff ? "0" : "1";

const LIMIT = 410_000;
const PACKAGE_BUDGET = 8_000;
/** A package's hard cap on its static share, where it has one (failing the check). */
const PACKAGE_CAP = { R: 1_200, QS: 2_000, O: 1_500, Y: 1_500, PF: 300, RV: 700, TL: 300, NM: 2_000, SM: 300, DR: 1_000, WT: 300, GC: 600, ED: 300 };
/** Packages whose only module in the entry may be their slot (features/<slot>.tsx; PF, SM and ED have none, so nothing of them may be there). */
const SLOT_ONLY = ["R", "QS", "O", "Y", "PF", "RV", "TL", "NM", "SM", "DR", "WT", "GC", "ED"];
const FORBIDDEN = ["מבחן חי", "תחרותי", "נקודות על תשובה נכונה ומהירה"];
/** A package's screen: never in the entry chunk. */
const SCREEN = /^src\/study\/components\/(?:\w+Screen|Catchup|Museum|Pulse|Wall|Boss)\.tsx$/;

/* ── Who owns a module (spec §5.5, §10.2; §12.1.2) ── */
const SLOT = {
  writing: "W", practice: "Q", quiz: "Z", cards: "C", collab: "K", account: "A", progress: "A",
  meeting: "M", anchor: "N", var: "V", today: "T", pulse: "U", wall: "J", boss: "H", bank: "B", plan: "G", extras: "E",
  guide: "D", // the guide (docs/study/guide.md)
  courses: "S", // courses and past exams (docs/study/sources.md)
  install: "L", // adding the app to the home screen (docs/study/install.md)
  notify: "R", // notifications: the bell, the inbox, pushes (section R)
  qsets: "QS", // practice sets: "סט חדש", the shelf, the set page (docs/study/sets.md)
  sheets: "O", // uploaded sheets: the upload, the wide review, the landing card (docs/study/sheets.md)
  models: "Y", // "השוואת מודלים": routes, the comparison, blind rating (section Y, design-models)
  review: "RV", // reading over time: ״תצוגה״, the reading modes, ״אוטומציות״, review rows (slice 2, docs/study/review.md)
  names: "NM", // names, "בוחרים את השם": the join screen's names, the lock, the notices, "שלי" (section I 2, docs/study/names.md)
  doctor: "DR", // הדוקטור: the button on every screen, the chat, its chats and memory (section DR, docs/study/doctor.md)
  groupChat: "GC", // the group's chat: ״יחד״'s card, the lecture's chip, a channel (section GC, docs/study/group-chat.md)
};
/** A style sheet named otherwise than its package's slot. */
const STYLE = { sets: "QS", similar: "O", practiceFirst: "PF", review: "RV", smart: "SM", weights: "WT", freeEdit: "ED" };
const COMPONENT = {
  Q: ["PracticeHome", "LecturePractice", "PracticeSession", "PracticeQuestion", "PracticeCreate", "PracticeBank", "DraftParts", "PracticeRound", "FlagSheet", "FixSheet", "Exams"],
  Z: ["QuizSetup", "Quiz", "QuizParts", "QuizBanner", "QuizQuestion"],
  C: ["CardsToday", "LectureCards", "CardReview", "CardFace", "CardSheets", "CardBrowse", "DeckParts", "MyCardFace", "CardsHome"],
  K: ["Together", "ParagraphSheet", "EditPanel", "MnemonicPanel", "AskView", "RecentEdits"],
  A: ["Account", "Progress", "Marathon", "DangerList", "Readiness", "Calibration", "EveScreen", "ProgressRows"],
  W: ["ShareSheet", "PrintDoc", "RecordingSheet"],
  M: ["MeetingScreen", "MeetingSheet", "MeetingBand", "ReaderCard", "FollowBar", "GuessCards", "Catchup"],
  N: ["ChipRow", "PracticeTab"],
  V: ["DisputeScreen", "VerdictCard", "LogScreen", "UpdateCard", "DisputesCard", "VarBox"],
  T: ["TodayScreen", "TodaySession", "Flame", "NeedsMe"],
  U: ["Pulse", "PulseParts", "Museum", "TrapBadge"],
  J: ["Wall", "WallDrafts", "WallComposer", "WallEntry", "CardHint"],
  H: ["Boss", "BossHud", "BossEnd"],
  G: ["PlanScreen", "PlanSetup", "LaneDay", "SlipCard"],
  E: ["TrapScreen", "BlankTable", "RoundPicker", "ExtrasCard"],
  D: ["GuideLayer", "GuideSteps", "HowTo", "GuideMe", "TryScreen"],
  S: ["CourseScreen", "UploadMany", "CourseAsk"],
  L: ["InstallScreen", "InstallParts"],
  R: ["NotifyScreen", "InboxScreen", "NotifyParts"],
  QS: ["MakeScreen", "MakeParts", "MakeProgress", "MakeEntry", "SetPage", "SetParts", "SetSheet", "SetsShelf", "SetsScreen", "SetStats", "SetCard", "SetJoinNote", "SetsEntries"],
  O: ["SheetUpload", "PageView", "DeepLinkCard", "SheetText", "SheetAnswer", "SheetEdit", "SheetSolution", "SheetsLecture", "SimilarSheet"],
  Y: ["ModelsScreen", "ModelsNewScreen", "ModelsRunScreen", "ModelsParts", "ModelsRows"],
  // Practice first (slice 1, docs/study/practice-first.md): every part lazy, mounted by QS, T, S, Q and D.
  PF: ["AfterReading", "TodayPractice", "ExamCard", "NoQuestionsSheet", "CourseCoverage", "TipLine"],
  // Reading over time (slice 2, docs/study/review.md): the slot's lazy parts.
  RV: ["AutosScreen", "AutosMeRow", "ReaderParts", "ReviewEnd"],
  // A lecture's names (docs/study/titles.md): the file's name and "לשנות שם" under the reader, lazy.
  TL: ["LectureNames"],
  // Names (docs/study/names.md): every screen lazy.
  NM: ["NamesParts"],
  // ״תרגול חכם״ (package B, docs/study/smart.md): every part lazy, mounted by T, Q and A.
  SM: ["SmartCard", "SmartEnd", "SmartTopics"],
  // הדוקטור (docs/study/doctor.md): the host (the button) and the chat, both lazy.
  DR: ["DoctorHost", "DoctorScreen"],
  // Files with weights (docs/study/weights.md): "לפי מה לכתוב", lazy inside "סט חדש".
  WT: ["MakeSources"],
  // Free editing with history (docs/study/free-edit.md): the "עריכה" tab, lazy inside the paragraph's sheet.
  ED: ["FreeEditPanel"],
};
const LIB = {
  W: ["generate", "writing", "transcript", "transcribe", "transcribe.worker", "pdf-export", "showRecNotes"],
  Q: ["practice", "practice2", "practiceGenerate", "practiceSession", "questionText", "exams"],
  Z: ["quiz", "useQuiz", "useOpenQuiz"],
  C: ["cards", "cardsData", "cardsGenerate", "cardsQueue", "cardsOutbox", "anki", "sqljs.d"],
  K: ["collab", "correctionsStore"],
  A: ["account", "progress", "marathon", "useReadingTracker"],
  M: ["meeting"], N: ["anchor", "anchorTab"], V: ["var"], T: ["today"], U: ["pulse"], J: ["wall", "photo"], H: ["boss"], B: ["bank"], G: ["groupPlan"], E: ["extras"],
  D: ["guide", "guideMark", "guideFacts"],
  S: ["courses", "batch"],
  L: ["install", "installPrompt", "installCopy", "installLazy"],
  R: ["notify", "notices", "notifyText"],
  QS: ["make", "setsCopy", "sets"],
  O: ["sheets", "sheetForms", "sheetPure", "similarCopy", "similar"],
  Y: ["models", "modelsPure", "modelsCopy"],
  PF: ["practiceFirst", "practiceFirstCopy", "tipsStore"],
  RV: ["reviewRows"],
  NM: ["names", "namesPure", "iconHand", "iconHandSync"],
  SM: ["smart"],
  DR: ["doctor", "doctorCopy", "doctorPlace", "doctorMode"],
  WT: ["sources", "sourcesCopy"],
  ED: ["freeEdit"],
};
const SHARED = {
  C: ["cloze", "fsrs"], K: ["edits"], T: ["today"], G: ["lane"], E: ["blankTable", "extras"], A: ["estimates", "plan", "agenda"], U: ["pulse"], S: ["batch"],
  R: ["notifyCopy", "notifyRoute", "notifyQuiet", "b64url", "bidiText"],
  O: ["sheetPrice", "coverage"],
  Y: ["models", "estimate"],
  PF: ["tips"],
  RV: ["review", "autos"],
  TL: ["titles"], // the title cleaner: the upload's (lazy) and the server's
  SM: ["smart"],
  WT: ["sources"],
  ED: ["freeEdit"],
};
const byName = (table) => Object.fromEntries(Object.entries(table).flatMap(([pkg, names]) => names.map((n) => [n, pkg])));
const COMPONENT_OF = byName(COMPONENT);
const LIB_OF = byName(LIB);
const SHARED_OF = byName(SHARED);

function ownerOf(id) {
  if (id.includes(`${sep}node_modules${sep}`) || id.includes("/node_modules/")) return "libraries";
  const rel = relative(root, id.split("?")[0]).split(sep).join("/");
  let m;
  if ((m = /^src\/study\/features\/(\w+)\.tsx?$/.exec(rel))) return SLOT[m[1]] ?? "F";
  if ((m = /^src\/study\/components\/([\w.]+)\.tsx?$/.exec(rel))) return COMPONENT_OF[m[1]] ?? "F";
  if ((m = /^src\/study\/lib\/([\w.]+)\.tsx?$/.exec(rel))) return LIB_OF[m[1]] ?? "F";
  if ((m = /^src\/study\/styles\/(\w+)\.css$/.exec(rel))) return STYLE[m[1]] ?? SLOT[m[1]] ?? m[1];
  if ((m = /^shared\/study\/(\w+)\.ts$/.exec(rel))) return SHARED_OF[m[1]] ?? "F";
  if (rel.startsWith("src/study/") || rel === "index.html") return "F";
  return "other";
}

const started = Date.now();
const out = await build({
  root,
  configFile: `${root}vite.config.ts`,
  logLevel: "error",
  build: { write: false, reportCompressedSize: false, chunkSizeWarningLimit: 10_000 },
});
const chunks = (Array.isArray(out) ? out : [out]).flatMap((o) => o.output).filter((c) => c.type === "chunk");
const entry = chunks.find((c) => c.isEntry && c.facadeModuleId && relative(root, c.facadeModuleId).split(sep).join("/") === "index.html");
if (!entry) {
  console.error("No study entry chunk in the build.");
  process.exit(1);
}

const problems = [];
const bytes = Buffer.byteLength(entry.code, "utf8");
if (bytes >= LIMIT) problems.push(`the study entry chunk is ${bytes.toLocaleString("en")} bytes (limit ${LIMIT.toLocaleString("en")})`);

const ids = Object.keys(entry.modules);
for (const id of ids) {
  const rel = relative(root, id.split("?")[0]).split(sep).join("/");
  if (SCREEN.test(rel)) problems.push(`a package screen is in the study entry chunk: ${rel} (load it lazily inside its slot module)`);
}

// Every chunk the study app loads, from its entry: the forbidden names.
const byFile = new Map(chunks.map((c) => [c.fileName, c]));
const reach = new Set();
const walk = (c) => {
  if (!c || reach.has(c.fileName)) return;
  reach.add(c.fileName);
  for (const f of [...c.imports, ...c.dynamicImports]) walk(byFile.get(f));
};
walk(entry);
for (const f of reach) {
  const code = byFile.get(f).code;
  for (const bad of FORBIDDEN) if (code.includes(bad)) problems.push(`${f} says "${bad}" (the approved names: "מבחן קבוצתי", "כולנו נגד המבחן", "מירוץ")`);
}

// The server PDF's renderer stays on the server: no chunk of the build may hold it.
const SERVER_ONLY = /[\\/]node_modules[\\/](?:@sparticuz[\\/]chromium|playwright-core)[\\/]|^server[\\/]/;
for (const c of chunks) {
  for (const id of Object.keys(c.modules)) {
    const rel = relative(root, id.split("?")[0]).split(sep).join("/");
    if (SERVER_ONLY.test(id) || SERVER_ONLY.test(rel)) problems.push(`${c.fileName} holds ${rel}: the server PDF's renderer (Chromium, Playwright, server/) never goes into the app`);
  }
}

// Each package's static share of the entry chunk.
const share = {};
for (const [id, m] of Object.entries(entry.modules)) {
  const who = ownerOf(id);
  share[who] = (share[who] ?? 0) + m.renderedLength;
  if (SLOT_ONLY.includes(who)) {
    const rel = relative(root, id.split("?")[0]).split(sep).join("/");
    if (!/^src\/study\/features\/\w+\.tsx?$/.test(rel)) problems.push(`${rel} is in the study entry chunk: package ${who} keeps only its slot module there (load it lazily)`);
  }
}
for (const [who, cap] of Object.entries(PACKAGE_CAP)) {
  if (!flagsOff && (share[who] ?? 0) > cap) problems.push(`package ${who}'s share of the study entry chunk is ${share[who]} B (its cap: ${cap.toLocaleString("en")} B)`);
}
const ORDER = ["F", "W", "Q", "Z", "C", "K", "A", "M", "N", "V", "T", "U", "J", "H", "B", "G", "E", "D", "S", "L", "R", "QS", "O", "Y", "PF", "RV", "TL", "NM", "SM", "DR", "WT", "GC", "libraries", "other"];
const lines = [...ORDER, ...Object.keys(share).filter((k) => !ORDER.includes(k))]
  .filter((k) => k in share || k in PACKAGE_CAP) // a capped package shows its 0 too
  .map((k) => {
    const n = share[k] ?? 0;
    const budgeted = k.length === 1 && k !== "F";
    const cap = PACKAGE_CAP[k];
    const note = cap ? `  (cap ${cap.toLocaleString("en")} B)` : budgeted ? (n > PACKAGE_BUDGET ? "  over the 8 kB budget" : "") : "  (no budget)";
    return `  ${k.padEnd(10)} ${String(n).padStart(8)} B${note}`;
  });

console.log(`study entry chunk: ${entry.fileName}, ${bytes.toLocaleString("en")} bytes (limit ${LIMIT.toLocaleString("en")}), every flag ${flagsOff ? "off" : "on"}`);
console.log(`modules in it: ${ids.length}; chunks the app can load: ${reach.size}; built in ${((Date.now() - started) / 1000).toFixed(1)} s`);
console.log("each package's static share of the entry chunk (rendered bytes, before minification's last pass):");
for (const l of lines) console.log(l);
if (problems.length) {
  console.error(`\nThe bundle check failed:\n${problems.map((p) => `  ${p}`).join("\n")}`);
  process.exit(1);
}
console.log("ok: under the limit, each capped package within its cap, no package screen in the entry chunk, none of the replaced quiz names, no Chromium or Playwright in any chunk");
