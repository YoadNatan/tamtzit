import { failText } from "./failText";

/* ── "השוואת מודלים": its refusals in words (SQL section Y, design-models
 *    §6.2, §8.2; docs/study/models.md) ──
 *
 * What section Y's functions can refuse with, worded for the screens of the
 * models package (the owner's tabs, a run, the blind rating). A lazy module,
 * as similarCopy.ts: nothing in the entry chunk imports it, so its words
 * cost the entry nothing (failText.ts gains no static text). Codes failText
 * words already (off is the package's own line here; not the creator,
 * forbidden, budget, reserve, network) fall through to it. Impersonal and
 * gender-neutral throughout (docs/study/COPY.md). */

export const MODELS_FAIL: Readonly<Record<string, string>> = {
  off: "השוואות כבויות כרגע.",
  "bad slots": "צריך לבחור 2 עד 4 מודלים שונים.",
  run_cap: "ההשוואה הזו עלולה לעלות יותר מהמותר להשוואה אחת. אפשר להוריד מודל או לבחור חומר קצר יותר.",
  daily_runs: "המכסה היומית של השוואות נגמרה. אפשר שוב מחר.",
  lab_budget: "התקציב להשוואות החודש נגמר. אפשר שוב מה-1 בחודש.",
  closed: "ההשוואה הזו כבר נעצרה.",
  "not waiting": "התשובה הזו כבר בדרך.",
  "not rated here": "בהשוואה מהסוג הזה אין דירוג של הקבוצה.",
  seen: "הדירוג בהשוואה הזו כבר נשמר.",
  "not done": "ההשוואה עוד לא הסתיימה.",
  "not rated": "חסר דירוג לאחת התשובות.",
  "bad rating": "הדירוג לא נשמר. אפשר לבחור ציון מ-1 עד 5.",
  "bad route": "הסוג הזה לא מוכר.",
  "bad model": "המודל הזה לא מוכר.",
  "bad provider": "את הספק הזה אי אפשר לאשר מכאן.",
  // Why a model cannot take a kind of work (server/study/routes.ts's routeRefusal, the route action).
  "unverified price": "המחיר של המודל הזה עוד לא נבדק מול הספק, ולכן אי אפשר להעביר אליו עבודה.",
  "not for this kind": "אי אפשר להעביר למודל הזה את סוג העבודה הזה.",
  "not configured": "לספק של המודל הזה עוד אין מפתח ב-Vercel.",
  "not allowed": "עוד לא אושרה שליחה לספק הזה.",
  "no vision": "המודל הזה לא קורא תמונות, וסוג העבודה הזה כולל תמונות.",
  expensive: "המודל הזה יקר בערך פי שניים. צריך לאשר שוב.",
  // The op lab's own (server/study/ops/lab.ts): no material for the kind yet, pages that could not be signed.
  "no material": "אין עדיין חומר מתאים להשוואה מהסוג הזה.",
  pictures: "התמונות של החומר לא נטענו. אפשר לנסות שוב.",
  // "לשאול": the owner's typed question is missing or longer than 500 characters.
  "no question": "צריך לכתוב שאלה, עד 500 תווים.",
  // With names (docs/study/names.md): the lab waits for the owner's 4-digit lock.
  "lock needed": "השוואות נפתחות רק אחרי שמגדירים נעילה של 4 ספרות, ב״שלי״.",
};

export const MODELS_FAIL_CODES: readonly string[] = Object.keys(MODELS_FAIL);

/** A refusal of the models package in words; anything else as failText words it for the group. */
export function modelsFail(code: string): string {
  return Object.prototype.hasOwnProperty.call(MODELS_FAIL, code) ? MODELS_FAIL[code] : failText(code, "group");
}

/* ── The screens' words (design-models §9; docs/study/COPY.md, "השוואת מודלים") ──
 * One Hebrew name per route key (§9.1), the same in the kind chips, the
 * results' picker, "מי כותב מה" and every sheet. Model names are never
 * translated: the screens put them in <bdi dir="ltr">. */

export const ROUTE_NAMES: Readonly<Record<string, string>> = {
  part: "סיכומים",
  practice: "שאלות תרגול",
  set_write: "שאלות בסט חדש",
  points: "נקודות שצריך לדעת",
  cards: "כרטיסיות",
  ask: "לשאול",
  solver: "הבדיקה של השאלות",
  exam_read: "קריאת מבחן",
  sheet_read: "קריאת דף תרגילים",
  similar: "שאלות דומות",
  mnemonic: "אסוציאציות",
  outline: "חלוקה לחלקים",
  notes: "הערות מהקלטה",
  reword: "ניסוח מחדש של שאלה",
  style: "קריאת סגנון מדוגמה",
  ask_route: "בחירת הרצאה לשאלה",
  wall_check: "בדיקת אסוציאציה",
  fix_check: "בדיקת תיקון",
  var: "בדיקה מול השקפים",
  trap_check: "בדיקת שאלות שנכתבו בקבוצה",
  exam_key: "קריאת מפתח של מבחן",
  exam_solve: "פתרון מבחן",
  sheet_key: "קריאת מפתח של דף",
  sheet_solve: "פתרון דף תרגילים",
  judge: "ציון AI בהשוואות",
};

/** The kinds members know, in "מי כותב מה"'s first list; the rest fold under "בדיקות ופעולות פנימיות". */
export const KNOWN_KEYS = ["part", "practice", "set_write", "points", "cards", "ask", "solver", "exam_read", "sheet_read", "similar", "mnemonic"] as const;

/** A line under a kind's name, where its name alone does not say what it is. */
export const ROUTE_SUBLINE: Readonly<Record<string, string>> = {
  solver: "כל שאלה נפתרת שוב בלי המפתח",
  fix_check: "תיקון שהוצע נבדק מול השקפים",
  exam_read: "העמודים של מבחן קודם מועתקים לשאלות",
  sheet_read: "העמודים של דף תרגילים מועתקים לשאלות",
};

/** A model's name inside a Hebrew line, isolated (U+2068 … U+2069) so its digits and dots stay in order. */
export const iso = (name: string): string => `\u2068${name}\u2069`;
const OPUS = iso("Claude Opus 5.5");

/** A kind's one name; the key itself for a key this build does not name. */
export const routeName = (key: string): string => ROUTE_NAMES[key] ?? key;

/** Dollars as the screens show them: cents from $0.10, a tenth of a cent below, "פחות מ-$0.001" below that. */
export function usd(x: number | null | undefined): string {
  const v = Number(x);
  if (!Number.isFinite(v) || v <= 0) return "$0";
  // Left to right inside any line, bdi or not: "<$0.001" in an isolate (never "≈$0.001-פחות מ").
  if (v < 0.001) return "\u2066<$0.001\u2069";
  if (v < 0.1) return `$${v.toFixed(v < 0.01 ? 3 : 2)}`;
  return `$${v.toFixed(2)}`;
}

/** An answer-key kind's answer in words, one line an item (the run's
 *  "להציג את התשובה"): the question check's choice per question, a
 *  correction check's verdict and reason, a reader's numbered questions.
 *  [] when the text is not the JSON the kind asks for. */
export function keyedLines(route: string, text: string): string[] {
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return [];
  }
  if (!doc || typeof doc !== "object") return [];
  const d = doc as Record<string, unknown>;
  const list = (v: unknown): Array<Record<string, unknown>> => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object") : []);
  const cut = (t: unknown, n = 120): string => {
    const x = String(t ?? "").replace(/\s+/g, " ").trim();
    return x.length > n ? `${x.slice(0, n - 1)}…` : x;
  };
  if (route === "solver") {
    return list(d.answers).map((a, i) => {
      const seq = Array.isArray(a.seq) ? a.seq.filter((n) => Number.isInteger(n)) : [];
      const pick = Number.isInteger(a.choice) && Number(a.choice) >= 0 ? MC.keyed.choice(Number(a.choice) + 1) : seq.length ? MC.keyed.seq(seq.join(", ")) : MC.keyed.none;
      return `${MC.keyed.question(i + 1)}: ${pick}${a.ambiguous === true ? ` · ${MC.keyed.ambiguous}` : ""}`;
    });
  }
  if (route === "fix_check") {
    if (typeof d.ok !== "boolean") return [];
    const note = cut(d.note, 300);
    return [d.ok ? MC.keyed.fixOk : MC.keyed.fixNo, ...(note ? [note] : [])];
  }
  if (route === "exam_read" || route === "sheet_read") {
    return list(d.questions).map((q, i) => {
      const no = String(q.label ?? q.no ?? i + 1);
      const options = Array.isArray(q.options) ? q.options.length : 0;
      return `${no}. ${cut(q.question)}${options ? ` · ${MC.keyed.options(options)}` : ""}`;
    });
  }
  return [];
}

export const MC = {
  // שלי (C1, C2)
  ownerRow: "השוואת מודלים",
  ownerSub: "איזה מודל כותב כל דבר, ובכמה",
  todoRow: (n: number) => `השוואות לדירוג · ${n === 1 ? "אחת מחכה" : `${n} מחכות`}`,
  todoSub: "לדרג תשובות בלי לדעת מי כתב",
  // Tabs and the budget line (C3, C4)
  title: "השוואת מודלים",
  tabs: { runs: "השוואות", board: "תוצאות", routes: "מי כותב מה" },
  tabsLabel: "השוואת מודלים",
  budget: (spent: string, line: string, left: number) => `השוואות החודש: ${spent} מתוך ${line} · ${left === 0 ? "אין עוד היום" : left === 1 ? "עוד אחת היום" : `עוד ${left} היום`}`,
  budgetAria: (spent: string, line: string) => `נוצלו ${spent} מתוך ${line} להשוואות החודש`,
  // The owner's home (C5, C6, C50)
  empty: "עוד אין השוואות. השוואה שולחת את אותו חומר לכמה מודלים ומציגה את התשובות בלי שמות, כדי לדרג אותן בלי לדעת מי כתב.",
  newRun: "השוואה חדשה",
  firstTitle: "השוואה ראשונה מומלצת",
  vs: "מול",
  firstUpTo: (x: string) => `עד ${x}`,
  start: "להתחיל",
  toResults: "לתוצאות",
  runModels: (n: number) => `${n} מודלים`,
  runChecked: "נבדקת מול המפתח",
  runStatus: { running: "רצה עכשיו", done: "הסתיימה", cancelled: "נעצרה" } as Record<string, string>,
  seen: "השמות כבר הוצגו",
  notSeen: "השמות עוד לא הוצגו",
  // Switch off, offline (C18, C57, C59)
  off: "השוואות כבויות כרגע.",
  offline: "צריך חיבור כדי להריץ השוואה.",
  routesOff: `המעבר בין מודלים כבוי כרגע: הכול נכתב ב-${OPUS}.`,
  // A new comparison (C7, C10, C12, C13, C14, C55)
  newTitle: "השוואה חדשה",
  step1: "מה להשוות?",
  step2: "על איזה חומר?",
  step3: "אילו מודלים? (2 עד 4)",
  other: "להחליף",
  againRandom: "שאלות אחרות",
  tagToday: "בשימוש",
  tagUnverified: "מחיר לא נבדק",
  tagNoVision: "בלי תמונות",
  tagExpensive: "יקר",
  /** C43: a model only its maker serves, from China (OD22). */
  chinaLine: (host: string) => `הבקשות למודל הזה מעובדות בסין (${host}).`,
  moreModels: (n: number) => `עוד ${n} מודלים`,
  modelsN: (n: number) => (n === 1 ? "מודל אחד" : `${n} מודלים`),
  fewerModels: "פחות מודלים",
  otherProviders: "אפשר להוסיף ספקים נוספים ב״מי כותב מה״.",
  pickTwo: "צריך לבחור לפחות 2 מודלים.",
  pickMax: "אפשר לבחור עד 4 מודלים.",
  runButton: (x: string) => `להריץ (עד ${x})`,
  left: (x: string) => `נשארו ${x} להשוואות החודש`,
  overCap: (x: string, y: string) => `ההשוואה הזו עלולה לעלות ${x}, יותר מ-${y}. אפשר להוריד מודל או לבחור חומר קצר יותר.`,
  overLine: (x: string) => `נשארו ${x} להשוואות החודש, פחות ממה שההשוואה הזו עלולה לעלות. אפשר להוריד מודל.`,
  dailyDone: (n: number) => `היום כבר היו ${n} השוואות. אפשר שוב מחר.`,
  pricing: "בודקים את החומר והמחיר…",
  noMaterial: {
    solver: "אין עדיין שאלות בבנק עם מפתח",
    fix_check: "אין עדיין תיקון שהוחלט",
    exam_read: "אין עדיין מבחן שנבדק",
    sheet_read: "אין עדיין דף תרגילים שנבדק",
    practice: "אין עדיין הרצאה עם סיכום",
    set_write: "אין עדיין הרצאה עם סיכום",
    points: "אין עדיין הרצאה עם סיכום",
    cards: "אין עדיין הרצאה עם סיכום",
    ask: "אין עדיין הרצאה עם סיכום",
    part: "אין עדיין הרצאה עם סיכום",
  } as Record<string, string>,
  // The kinds rated by people (C7's chips, two groups) and "לשאול"'s question
  keyedGroup: "נבדק מול מפתח",
  ratedGroup: "הקבוצה מדרגת",
  partOwner: "את הסיכומים מדרגים רק מי שפתחו את הקבוצה.",
  question: "השאלה (עד 500 תווים)",
  questionHint: "אותה שאלה תישלח לכל המודלים, בלי השאלות הקודמות של הקבוצה ובלי התיקונים.",
  needQuestion: "צריך לכתוב שאלה.",
  // "עוד אפשרויות" (C11): the AI score, off by default (OD12)
  more: "עוד אפשרויות",
  aiTitle: "גם ציון של AI",
  aiText: "מודל נוסף בודק כל תשובה. הציון שלו מסומן ״ציון AI״ ונשמר בנפרד מהדירוג של הקבוצה.",
  aiPrice: (x: string) => `עוד עד ${x}`,
  priceNote: "״עד״ הוא המחיר הגבוה ביותר של כל מודל על החומר הזה. בפועל לרוב פחות.",
  upTo: (x: string) => `עד ${x}`,
  starting: "מתחילים…",
  // A run (C20, C21, C22, C47, C48, C53)
  material: "החומר",
  materialTitle: "החומר של ההשוואה",
  materialGone: "החומר כבר לא שמור. חומר של השוואה נשמר 60 יום.",
  before: "לפני התיקון",
  after: "אחרי התיקון",
  pages: (list: string) => `עמודים ${list}`,
  partOf: (h: string, a: number, b: number) => `${h} · שקפים ${a}-${b}`,
  askedQuestion: "השאלה",
  ready: (k: number, n: number) => `${k} מתוך ${n} תשובות מוכנות`,
  leave: "אפשר לצאת מהמסך: ההשוואה ממשיכה גם בלי הטלפון.",
  status: { done: "מוכנה", truncated: "נקטעה באמצע", refused: "המודל סירב", timeout: "לא הספיקה בזמן", error: "משהו השתבש", waiting: "לא התחילה", running: "נכתבת" } as Record<string, string>,
  notStarted: "לא התחילה",
  blind: "התשובות בלי שמות. השמות, הזמן והעלות יופיעו אחרי ״הצגת השמות והעלות״.",
  blindRated: "התשובות בלי שמות. השמות, הזמן והעלות יופיעו אחרי הדירוג.",
  answer: (l: string) => `תשובה ${l}`,
  showText: "להציג את התשובה",
  hideText: "להסתיר את התשובה",
  reveal: "הצגת השמות והעלות",
  revealNote: "אחרי שמציגים את השמות, התוצאות נכנסות ל״תוצאות״. בסוג הזה אין דירוג של הקבוצה, אז רק הבדיקה מול המפתח קובעת.",
  cancel: "לעצור את ההשוואה",
  cancelConfirm: "תשובות שעוד נכתבות ייעצרו, והעלות עד עכשיו תיספר בתקציב.",
  cancelYes: "לעצור",
  cancelNo: "ביטול",
  cancelled: "ההשוואה נעצרה.",
  retry: "לנסות שוב",
  oneAnswer: "רק תשובה אחת הגיעה, אז אין מה להשוות.",
  noAnswer: "אף תשובה לא הגיעה.",
  differs: "בהשוואה הזו המודלים לא קיבלו את השאלות הקודמות של הקבוצה ואת התיקונים.",
  /** How a run's request differs from production, by code (server/study/labRated.ts's RATED_DIFFERS). */
  differsWords: {
    "no threads": "בהשוואה הזו המודלים לא קיבלו את השאלות הקודמות של הקבוצה ואת התיקונים.",
    count: "בהשוואה הזו כל מודל כתב פחות פריטים מבדרך כלל, כדי שהדירוג יהיה קצר.",
    max_tokens: "בהשוואה הזו אורך התשובה הוגבל, ולכן סיכום ארוך עלול להיקטע באמצע.",
  } as Record<string, string>,
  // The blind rating (C22-C28, C56; design-models §5.5)
  rate: {
    switcher: "התשובות",
    rated: "דורגה",
    notRated: "עוד לא דורגה",
    scrollMore: "תשובה ארוכה. אפשר לגלול בתוכה.",
    score: (l: string) => `כמה טובה תשובה ${l}?`,
    scale: ["לא שמיש", "חלש", "סביר", "טוב", "מצוין"] as readonly string[],
    error: "יש כאן טעות עובדתית",
    note: "מה לא נכון? (לא חובה)",
    detail: "דירוג מפורט",
    detailRows: { accuracy: "דיוק: אין טעות מול השקפים", hebrew: "עברית: ברורה וטבעית", structure: "מבנה: אורך, סדר, הפניות לשקפים" } as Record<string, string>,
    next: (l: string) => `לתשובה ${l} ›`,
    last: "לבחירה האחרונה ›",
    best: "איזו תשובה הכי טובה?",
    same: "אין הבדל",
    save: "שמירה והצגת השמות",
    missing: (l: string) => `חסר דירוג לתשובה ${l}`,
    missingBest: "צריך לבחור איזו תשובה הכי טובה, או ״אין הבדל״.",
    skip: "לדלג על ההשוואה הזו",
    skipConfirm: "השמות יוצגו, והדירוג בהשוואה הזו לא ייספר.",
    skipYes: "לדלג",
    skipNo: "ביטול",
    offline: "אין חיבור. הדירוג יישמר כשהחיבור יחזור.",
    saved: "הדירוג נשמר.",
    notSent: "לא נשמר עדיין",
    correct: "התשובה הנכונה",
    red: "דגל אדום",
    front: "צד א׳",
    back: "צד ב׳",
  },
  // After the reveal of a rated kind (C30)
  yours: (x: number) => `הדירוג שלי ${x}`,
  groupScore: (y: string, n: number) => `הקבוצה ${y} (${n === 1 ? "דירוג אחד" : `${n} דירגו`})`,
  groupNone: "עוד אין דירוגים של הקבוצה",
  flagged: (n: number) => (n === 1 ? "סימון אחד של טעות" : `${n} סימנו טעות`),
  ai: (z: number) => `ציון AI: ${z}/5`,
  aiErrors: (n: number) => (n === 1 ? "ה-AI מצא טעות אחת" : `ה-AI מצא ${n} טעויות`),
  aiState: { running: "ציון AI: עוד נכתב", error: "ציון AI: לא הצליח" } as Record<string, string>,
  aiRun: "להריץ ציון AI",
  bestMine: (l: string) => `הבחירה שלי: תשובה ${l}`,
  bestSame: "הבחירה שלי: אין הבדל",
  skippedNote: "דילגת על ההשוואה הזו, אז הדירוג בה לא נספר.",
  // The owner's steps after a run (C49; "לבדוק עכשיו")
  share: "לשלוח לקבוצה לדירוג",
  shareTitle: "לשלוח לקבוצה לדירוג",
  shareText: (link: string) => `יש השוואה חדשה לדירוג בתמצית (בערך 2 דקות): ${link}`,
  shareWhatsApp: "לשלוח בוואטסאפ",
  shareOther: "לשתף בדרך אחרת",
  shareCopy: "להעתיק את ההודעה",
  shareCopied: "ההודעה הועתקה. אפשר להדביק בוואטסאפ של הקבוצה.",
  shareNote: "גם בלי ההודעה, מי שבקבוצה רואים את ההשוואה בפעמון וב״שלי״ ← ״השוואות לדירוג״.",
  checkNow: "לבדוק עכשיו",
  checkNote: "הבדיקה בתשלום (פתרון השאלות בלי המפתח) עוד לא רצה בחלק מהתשובות.",
  checking: "בודקים…",
  // Automatic checks (C29)
  checks: {
    match: (a: number, b: number) => `${a}/${b} תואמות למפתח`,
    falseRejects: (n: number) => (n === 1 ? "שאלה נכונה אחת נפסלה" : `${n} שאלות נכונות נפסלו`),
    copied: (a: number, b: number) => `${a}/${b} שאלות הועתקו נכון`,
    agrees: "מסכים עם ההחלטה של הקבוצה",
    disagrees: "לא מסכים עם ההחלטה של הקבוצה",
    unreadable: "התשובה לא נקראה",
    pending: "הבדיקה בתשלום עוד לא רצה",
    running: "הבדיקה בתשלום רצה עכשיו",
    questions: (a: number, b: number) => `${a}/${b} שאלות עברו בדיקה`,
    points: (a: number, b: number) => `${a}/${b} נקודות עברו בדיקה`,
    cards: (a: number, b: number) => `${a}/${b} כרטיסיות עברו בדיקה`,
    tags: (n: number) => (n === 1 ? "הפניה אחת לשקפים" : `${n} הפניות לשקפים`),
    noTags: "בלי הפניות לשקפים",
    badTags: (n: number) => (n === 1 ? "הפניה לשקף שאין" : `${n} הפניות לשקפים שאין`),
    numbers: (a: number, b: number) => `${a}/${b} מספרים מהשקפים`,
    red: (n: number) => (n === 1 ? "דגל אדום אחד" : `${n} דגלים אדומים`),
    solverDiffers: (n: number) => (n === 1 ? "הבדיקה ענתה אחרת בשאלה אחת" : `הבדיקה ענתה אחרת ב-${n} שאלות`),
    solverAgrees: "הבדיקה ענתה כמו המפתח בכל השאלות",
    missing: (n: number) => (n === 1 ? "שאלה אחת לא נענתה" : `${n} שאלות לא נענו`),
  },
  // After the reveal (C30, C30b, C31)
  seconds: (s: number) => `${s} שניות`,
  tokens: (n: number) => `${n.toLocaleString("en")} טוקנים`,
  perMonth: (x: string) => `בחודש בקצב הנוכחי: בערך ${x}`,
  toBoard: (name: string) => `לתוצאות של ״${name}״`,
  rough: "הערכה גסה",
  side: "איכות מול מחיר בהשוואה הזו",
  quality: "איכות",
  price: "מחיר",
  cheaper: (k: string) => `זול פי ${k}`,
  dearer: (k: string) => `יקר פי ${k}`,
  // Results (C32, C33, C34, C34b, C35, C52)
  boardKinds: "של איזה סוג?",
  boardLabel: "התוצאות לפי מודל",
  col: {
    quality: "איכות",
    groupScore: "דירוג הקבוצה",
    ai: "ציון AI",
    checks: "בדיקות",
    match: "תאימות למפתח",
    falseRejects: "נפסלו בטעות",
    refusals: "סירובים",
    perCall: "לתשובה",
    perMonth: "בחודש",
    runs: "השוואות",
    flags: "טעויות שסומנו",
    speed: "זמן",
  },
  items: (n: number) => (n === 1 ? "שאלה אחת" : `${n} שאלות`),
  runsN: (n: number) => (n === 1 ? "השוואה אחת" : `${n} השוואות`),
  small: "מדגם קטן",
  tooFew: (n: number) => `עדיין מעט השוואות (${n}), אז מוקדם להחליט.`,
  tooFewItems: (n: number, need: number) => `עדיין נבדקו מעט שאלות (${n} מתוך ${need} שצריך כדי להמליץ), אז מוקדם להחליט.`,
  recRated: (m: string, k: string, a: number, b: number) => `${m} זול פי ${k}, והקבוצה דירגה אותו דומה או טוב יותר ב-${a} מתוך ${b} השוואות.`,
  recKey: (m: string, k: string, a: number, n: number, b: number) => `${m} זול פי ${k}, והתאים למפתח ב-${a}% מתוך ${n} שאלות (המודל הנוכחי: ${b}%).`,
  use: (name: string) => `להשתמש בו ל״${name}״`,
  boardEmpty: (name: string) => `עוד אין השוואות של ״${name}״.`,
  boardEmptyNew: (name: string) => `השוואה חדשה של ״${name}״`,
  boardHidden: "תוצאות של השוואה נכנסות לכאן אחרי שמציגים בה את השמות.",
 last30: (name: string, x: string) => `(״${name}״: ${x} ב-30 הימים האחרונים)`,
  monthNote: "״בחודש״: כמה הסוג הזה היה עולה ב-30 הימים האחרונים אם כולו היה נכתב במודל הזה, כולל הרצות חוזרות אחרי סירוב.",
  // מי כותב מה (C36-C41, C59)
  routesLead: `כל סוג עבודה נכתב במודל אחד. מה שלא שונה נכתב ב-${OPUS}.`,
  inside: "בדיקות ופעולות פנימיות",
  chipDefault: "ברירת מחדל",
  chipChanged: (d: string) => `שונה ב-${d}`,
  month: (x: string) => `${x} בחודש`,
  perMonthShort: "בחודש",
  sheetTitle: (name: string) => `מי כותב ״${name}״`,
  sheetLead: "המחיר לחודש לפי 30 הימים האחרונים.",
  routeSay: (name: string, model: string, now: string, before: string) =>
    `״${name}״: מעכשיו ב-${model}. לפי 30 הימים האחרונים: בערך ${now} בחודש במקום ${before}. אפשר לחזור לברירת המחדל מכאן בכל רגע.`,
  routeNoUse: (name: string, model: string) => `״${name}״: מעכשיו ב-${model}. ב-30 הימים האחרונים לא נכתב כאן כלום, אז אין עדיין מחיר לחודש. אפשר לחזור לברירת המחדל מכאן בכל רגע.`,
  nextPrice: (date: string, model: string, x: string) => `מ-${date} המחיר של ${model} עולה: בערך ${x} בחודש.`,
  summaries: "הרצאות שנכתבות עכשיו ימשיכו במודל הקודם עד שהכתיבה תסתיים.",
  expensive: (model: string, k: string, x: string) => `${model} יקר בערך פי ${k} מהמודל הנוכחי: בערך ${x} בחודש. להחליף בכל זאת?`,
  change: "להחליף",
  changeAnyway: "להחליף בכל זאת",
  back: "לחזור לברירת המחדל",
  backSay: (name: string) => `״${name}״: שוב ב-${OPUS}.`,
  changed: (name: string) => `המודל של ״${name}״ הוחלף.`,
  noBoard: "בלי השוואות של הסוג הזה המחיר הוא הערכה גסה, לפי מחירי המודלים בלבד.",
  sheetNo: "ביטול",
  otherProvider: (name: string, p: string) => `החומר של ״${name}״ יישלח ל-${p} במקום ל-Anthropic, והקבוצה תראה את זה ב״עזרה״, בשורה האחרונה.`,
  // Providers (C41, C42, C42b)
  onlyClaude: "כרגע רק Claude",
  providers: "ספקים",
  configured: "מוגדר",
  noKey: "אין מפתח ב-Vercel",
  approved: "מאושר",
  approve: "לאשר שליחה",
  unapprove: "לבטל את האישור",
  approveTitle: (p: string) => `לאשר שליחה ל-${p}?`,
  approveText: (p: string, scope: "all" | "text" = "all") =>
    scope === "all"
      ? `בהשוואות, ובכל פעולה שתועבר ל-${p}, יישלחו לשם חומרים מההרצאות (גם תמונות), מבחנים ודפים שהועלו, ונוסח שחברי הקבוצה כתבו, בלי שמות של חברי הקבוצה.`
      : `בהשוואות, ובכל פעולה שתועבר ל-${p}, יישלח לשם רק טקסט מההרצאות, בלי תמונות, בלי מבחנים ודפים שהועלו ובלי נוסח שחברי הקבוצה כתבו, ובלי שמות של חברי הקבוצה.`,
  scopeLegend: "מה יישלח",
  scopeAll: "כל החומר",
  scopeAllSub: "הרצאות עם תמונות, מבחנים ודפים שהועלו, ונוסח שחברי הקבוצה כתבו",
  scopeText: "רק טקסט",
  scopeTextSub: "טקסט מההרצאות בלבד: בלי תמונות, בלי מבחנים ודפים שהועלו ובלי נוסח של חברי הקבוצה. מתאים רק לנקודות שצריך לדעת, להערות מהקלטה ולציון AI בהשוואות",
  scopeTextChip: "רק טקסט",
  approveYes: "לאשר",
  keyTitle: (p: string) => `להוסיף את ${p}`,
  keyText: (p: string, env: string) =>
    `ב-Vercel, Settings ← Environment Variables, משתנה בשם ${env}, בסביבת Production בלבד. לפני כן כדאי לקבוע אצל ${p} מגבלת הוצאה (קרדיט מראש, בלי טעינה אוטומטית). אחרי ההוספה צריך Redeploy. הערך לא מוצג ולא מוזן באפליקציה.`,
  /** C42b's step before the key, per provider (OD18). */
  keyLimit: {
    openai: "אצל OpenAI: קרדיט מראש של $5, והטעינה האוטומטית כבויה (Settings ← Billing).",
    google: "אצל Google: מפתח מפרויקט שהחיוב (Billing) פעיל בו, כי בשימוש בחינם Google עשויה להשתמש בחומר, ומכסה יומית נמוכה של בקשות ב-Google Cloud (Quotas), כי תקציב שם רק שולח התראה.",
    openrouter: "אצל OpenRouter: קרדיט מראש של $5, הטעינה האוטומטית כבויה, ובהגדרות חסימה של ספקים ששומרים את המידע או מתאמנים עליו ושל ספקים שנמצאים בסין.",
  } as Readonly<Record<string, string>>,
  keyPrices: "המחירים של המודלים שלו עוד לא נבדקו מול הדף של הספק: בהשוואות הם מוערכים פי 1.5, ואי אפשר להעביר אליהם סוג עבודה עד שהם נבדקים.",
  pricesChecked: (d: string) => `המחירים נבדקו ב-${d}`,
  pricesUnchecked: "המחירים עוד לא נבדקו מול הדף של הספק",
  stale: "המחיר נבדק לפני יותר מ-45 יום",
  // A member's list (C51)
  memberTitle: "השוואות לדירוג",
  memberEmpty: "אין כרגע השוואות לדירוג.",
  rated: "דורגו",
  skipped: "דולגו",
  /** One run's chip on the member's list. */
  ratedOne: "דורגה",
  skippedOne: "דולגה",
  toRate: "לדרג",
  // An answer-key kind's answer in words (keyedLines)
  keyed: {
    question: (n: number) => `שאלה ${n}`,
    choice: (n: number) => `תשובה ${n}`,
    seq: (list: string) => `תשובות ${list}`,
    none: "בלי תשובה",
    ambiguous: "המודל סימן שהשאלה לא חד-משמעית",
    fixOk: "התיקון תואם את השקפים",
    fixNo: "התיקון לא תואם את השקפים",
    options: (n: number) => (n === 1 ? "אפשרות אחת" : `${n} אפשרויות`),
  },
  rawJson: "התשובה כפי שהגיעה (JSON)",
  usually: "בדרך כלל זה לוקח עד שתיים-שלוש דקות.",
  undo: "ביטול",
  /** A model the results show that cannot take the kind in production (routable). */
  noRoute: "המחיר עוד לא נבדק, אז אי אפשר להעביר אליו עבודה",
  noRouteOther: "אי אפשר להעביר אליו את סוג העבודה הזה",
  // Loading and failure
  loading: "טוען…",
  failed: "משהו השתבש. אפשר לנסות שוב.",
  again: "לנסות שוב",
} as const;
