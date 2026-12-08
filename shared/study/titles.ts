/* ── A lecture's title: the file's leftovers cleaned, without a model ──
 * docs/study/titles.md. A lecture is named at upload from its file (or its
 * first slide), so its title often carries the file's leftovers: an upload
 * stamp ("_250314_093012"), a date or a year ("CKD 26"), the year of study
 * ("שנה ג"), "סטודנטים", a version, underscores, a shouting title in
 * capitals. cleanTitle() removes them and gives the words normal capitals,
 * keeping the abbreviations medicine writes in capitals (DVT, CKD, HLA…).
 * The upload uses it for the title it fills in (Upload; UploadMany through
 * batchTitles(), so that files with different names keep different titles),
 * and the server when the outline's title from the content is missing or not usable
 * (server/study/writer.ts, server/study/titlesBackfill.ts). contentTitle()
 * and hebrewLine() check what the model gave for the title and the Hebrew
 * line under it. Pure: no model, no network; the same text always gives the
 * same title, and cleaning a clean title changes nothing. */

/** The direction and zero-width marks a PDF or a phone pastes. */
const MARKS = /[​-‏‪-‮⁠⁦-⁩﻿]/g;
/** The longest title the database keeps (study_lectures.title). */
export const TITLE_MAX = 200;
/** What the model is asked for: the topic's name, at most about 60 characters. */
export const CONTENT_TITLE_MAX = 70;
/** The Hebrew line under the title: at most about 90 characters. */
export const HEBREW_LINE_MAX = 90;

/* ── Abbreviations ──
 * Written in capitals (or in their own mixed case) wherever they stand, also
 * inside a title shouted in capitals. A capitalised word of up to three
 * letters that is not a common English word, or one without a vowel, is kept
 * as an abbreviation too, so the list needs only the longer ones with a vowel
 * (and the short ones an all-lower-case title should get back in capitals),
 * the ones written in mixed case (mRNA, NSAIDs, nr-axSpA, with its dash) and
 * plurals that would read as a word (DOACs, SSRIs). Not PsA or pH: in
 * capitals PSA is as often the prostate's antigen and PH pulmonary
 * hypertension, so they stay in capitals. */
const ABBR_LIST = `
ABG ACE ACEI ACLS ACPA ACR ACS ACTH ADH ADHD ADPKD AFIB AFP AIDS AIHA AKI ALL ALS AML ANA ANCA APS ARB ARDS ASD AST ALT
ATLS ATN ATP AVM AVNRT BCG BLS BMI BNP BPH BRCA CABG CAD CAH CAR CBC CEA CHF CIDP CJD CKD CLL CML CMV CNS COPD COVID CPAP
CPPD CPR CREST CRP CRPS CSF CTD CTLA CVA DEXA DIC DISH DKA DLE DMARD DNA DOAC DRESS DVT EBM EBV ECG ECMO EEG EGFR EGPA EKG
ELISA EMG ENA ENT ERCP ESBL ESR ESRD EULAR FAP FEV FMF FSGS GABA GBS GCA GCS GDM GERD GFR GIST GOLD GPA HBV HCC HCV HDL
HELLP HHS HIV HLA HLH HPV HSV HTLV IBD IBS ICD ICP ICU IGF IIM ILD IPF ITP IUGR IVIG JAK JIA LDH LDL LEMS LVEF MAOI MAS MASLD
MCTD MDR MEFV MELD MERS MGUS MHC MODY MPGN MRCP MRI MRSA NAFLD NASH NICU NIHSS NMDA NSAID NSTEMI OCD OSA PALS PAH PANDAS
PBC PCOS PCR PDA PEEP PET PICU PMR PNH POEMS PPI PSC PTSD RAAS RCT RNA RPGN RSV SAPHO SARS SIADH SIRS SLE SNRI SOAP SOFA SSRI
STEMI STI TAVI TAVR TIA TNF TORCH TSH TTP TURP UTI VEGF VRE VSD VTE VZV XDR
axSpA nr-axSpA SSc IgA IgG IgG4 IgE IgM HbA1c BiPAP qSOFA HFrEF HFpEF AFib mAb
mRNA GnRH proBNP hCG NSAIDs DMARDs DOACs SSRIs SNRIs PPIs ARBs
`;
/** Capitals → the abbreviation's own spelling. */
const ABBR = new Map<string, string>(
  ABBR_LIST.split(/\s+/)
    .filter(Boolean)
    .map((a) => [a.toUpperCase(), a]),
);
/** Common words of up to three letters: in a title shouted in capitals they
 *  are words, not abbreviations ("THE", "AND", "EYE"). US, MS, RA, PE, ER and
 *  their like are not here: they stay in capitals. */
const COMMON_SHORT = new Set(
  `a an the and or nor but of in on at to by for as vs via per is are be its it no not new old how why who low age sex gut eye ear
  leg arm hip toe jaw lip rib fat dry wet hot war day end top key use aid art act all any one two six ten red raw ray sun cut bad big
  out off our we you my may way can get has his him she up do go so if boy kid pet dog cat flu gas pus ion bed bag box law lab
  non pre sub mid neo`.split(/\s+/),
);
/** Small words stay in lower case inside a title ("Approach to the Patient with Fever"). */
const SMALL = new Set("a an the and or nor but of in on at to by for as vs via per from into with over upon onto".split(" "));
/** Words that are English words in lower case though their capitals are an
 *  abbreviation: an all-lower-case title keeps them as words. */
const LOWER_WORDS = new Set("all aids cap car gold mag pad soap men ace gas aid mas dish jak".split(" "));
const ROMAN = /^(?=[IVX]{1,5}$)X{0,3}(IX|IV|V?I{0,3})$/;
const ROMAN_LOWER = new Set(["ii", "iii", "iv", "vi", "vii", "viii", "ix", "xi", "xii"]);

/* ── Leftovers of a file's name ── */
const HEB = "א-ת";
const AFTER = `(?=$|[\\s,;:)\\]|/+.\\-–—])`;
const BEFORE = `(^|[\\s(\\[|/+,;:\\-–—])`;
/** Tokens that are leftovers wherever they stand: dates, years, upload
 *  stamps, the year of study and the semester, "סטודנטים". */
const JUNK: RegExp[] = [
  // An upload stamp: 250314_093012, 20250314-0930, 20250314T093012.
  new RegExp(`${BEFORE}\\d{6,8}[_\\-T ]?\\d{4,6}${AFTER}`, "g"),
  // Dates: 14.03.25, 14/03/2025, 2025-03-14; a month with its year: 03.2025.
  new RegExp(`${BEFORE}\\d{1,2}[./\\-]\\d{1,2}[./\\-](?:\\d{4}|\\d{2})${AFTER}`, "g"),
  new RegExp(`${BEFORE}(?:19|20)\\d{2}[./\\-]\\d{1,2}[./\\-]\\d{1,2}${AFTER}`, "g"),
  new RegExp(`${BEFORE}\\d{1,2}[./](?:19|20)\\d{2}${AFTER}`, "g"),
  // An academic year: 2025-2026, 2025/26; then a year alone.
  new RegExp(`${BEFORE}(?:19|20)\\d{2}\\s*[\\-/–]\\s*(?:(?:19|20)\\d{2}|\\d{2})${AFTER}`, "g"),
  new RegExp(`${BEFORE}(?:19|20)\\d{2}${AFTER}`, "g"),
  // A Hebrew year: תשפ"ו, התשפ״ה.
  new RegExp(`${BEFORE}ה?תש[${HEB}]?["״'׳][${HEB}]${AFTER}`, "g"),
  // A number of five digits or more (an id, a stamp).
  new RegExp(`${BEFORE}\\d{5,}${AFTER}`, "g"),
  // The year of study and the semester: שנה ג, שנה ג', לשנה ג׳, שנה 3, שנה שלישית; סמסטר א, סמ' ב.
  new RegExp(
    `${BEFORE}ל?שנה\\s*(?:(?:[א-ו]['׳]?|[1-7])(?=$|[^${HEB}\\d'׳])|(?:ראשונה|שנייה|שניה|שלישית|רביעית|חמישית|שישית)(?=$|[^${HEB}]))`,
    "g",
  ),
  new RegExp(`${BEFORE}(?:סמסטר|סמ['׳])\\s*(?:(?:[א-ג]['׳]?|[1-3])(?=$|[^${HEB}\\d'׳])|(?:קיץ|חורף|אביב)(?=$|[^${HEB}]))`, "g"),
  // "סטודנטים" with what the file put before it: 1-סטודנטים, גרסת סטודנטים, לסטודנטים.
  new RegExp(`${BEFORE}(?:\\d{1,2}\\s*[\\-–—]\\s*)?(?:(?:גרס(?:ה|ת|א)|עותק)\\s+)?(?:ל|ה)?סטודנטי(?:ם|ות)${AFTER}`, "g"),
  // In English only where it cannot be the topic: "1-students", "for students", "student version".
  new RegExp(`${BEFORE}(?:\\d{1,2}\\s*[\\-–—]\\s*students?|for\\s+students|students?\\s+(?:version|copy|handouts?|edition))${AFTER}`, "gi"),
];
/** A version or copy mark, at the end only ("final", "v2", "סופי"): inside a
 *  title such a word is often the topic ("The Final Common Pathway"). */
const TRAILING_VERSION =
  /[\s(\[\-]+(?:v(?:er(?:sion)?)?\.?\s*\d+(?:\.\d+)*|rev(?:ision)?\.?\s*\d*|final|draft|copy|updated?|edited|revised|גרס(?:ה|א)(?:\s*\d+|\s+סופית|\s+מעודכנת)?|סופי(?:ת)?|טיוטה|עותק|מעודכנ?(?:ת)?|מצגת|שקפים|handouts?|slides|ppt|pptx|pdf)[)\]]?$/i;
/** After these a number belongs to the name: Type 2, Trisomy 21, COVID 19. */
const NUMBERED =
  /(?:^|[\s(\-/])(?:type|class|grade|stage|part|phase|factor|chapter|trisomy|chromosome|covid|il|cd|hpv|hla|week|day|הרצאה|שיעור|חלק|פרק|סוג|דרגה|שלב|יום|שבוע)$/i;
/** A leading number or "Lecture 3 -": the course page numbers the lectures itself. */
const LEADING =
  /^(?:(?:lecture|lect|lec|class|session|week|unit|module|הרצאה|שיעור|מפגש|יחידה|שבוע)\.?\s*(?:no\.?\s*|#\s*|מס['׳]?\s*|מספר\s*)?\d{1,3}(?:\s*[\-–—:.)|]\s*|\s+)|#?(?:0\d{1,2}(?:\s*[\-–—:.)|]\s*|\s+)|\d{1,3}\s*[.):]\s*(?=\D)|\d{1,3}\s+[\-–—|]\s*|\d{1,3}\s*[\-–—|]\s+))/i;
/** Separators left at either end once leftovers are gone. */
const ENDS = /^[\s\-–—:,;.|/+_~*]+|[\s\-–—:,;.|/+_~*]+$/g;

/** The leftovers inside one string, dates and versions, without touching its case. */
function dropLeftovers(text: string): string {
  let s = text;
  for (const re of JUNK) s = s.replace(re, "$1 ");
  return s.replace(/\s+/g, " ").trim();
}

/** Brackets that hold only leftovers: "(1)", "(final)", "(עותק)", "[2026]". */
function dropEmptyBrackets(text: string): string {
  return text.replace(/\s*([(\[])([^()\[\]]*)([)\]])/g, (whole, _o: string, inner: string) => {
    const rest = dropLeftovers(` ${inner} `)
      .replace(/^(?:\d{1,2}|copy|final|draft|updated?|edited|revised|new|עותק|סופי(?:ת)?|טיוטה|מעודכנ?(?:ת)?|v\s*\d+(?:\.\d+)*)$/i, "")
      .replace(/[\s\-–—:,;.|/+]/g, "");
    return rest ? whole : " ";
  });
}

/** The file's version marks and a trailing year ("CKD 26") at the end, again and again. */
function dropTrailing(text: string): string {
  let s = text;
  for (let i = 0; i < 8; i++) {
    const before = s;
    s = s.replace(ENDS, "");
    s = s.replace(TRAILING_VERSION, "");
    // Two digits that read as a year (15–35) after a word: "CKD 26", not "Trisomy 21".
    const m = /^(.*\p{L}\S*)\s+(1[5-9]|2\d|3[0-5])$/u.exec(s);
    if (m && !NUMBERED.test(m[1].trim())) s = m[1];
    if (s === before) break;
  }
  return s;
}

/** A spaced dash or a bar between two parts becomes a colon, or a comma after
 *  the first ("THE ACUTE ABDOMEN -What the Surgeon Looks For" → "…: What…").
 *  A dash inside a word stays (X-ray, COVID-19, anti-TNF). */
function separators(text: string): string {
  let seen = /:/.test(text);
  return text
    .replace(/\s+[\-–—|]+\s*|\s*[\-–—|]+\s+/g, (m: string, at: number, all: string) => {
      if (/^(?:part|pt\.?|חלק)\s*\d+/i.test(all.slice(at + m.length))) return ", ";
      const out = seen ? ", " : ": ";
      seen = true;
      return out;
    })
    .replace(/\s+:/g, ":")
    .replace(/:(?=[^\s\d/])/g, ": ")
    .replace(/,(?=[^\s\d])/g, ", ");
}

/* ── Capitals ── */
const LATIN_WORD = /[\p{Script=Latin}][\p{Script=Latin}\d'’]*(?:[\-/][\p{Script=Latin}\d][\p{Script=Latin}\d'’]*)*/gu;
const HEBREW = new RegExp(`[${HEB}]`);
const hasLower = (w: string) => /\p{Ll}/u.test(w);
const hasUpper = (w: string) => /\p{Lu}/u.test(w);
const letters = (w: string) => w.replace(/[^\p{L}]/gu, "");
const capitalise = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

/** One piece of a capitalised word (split at its dashes): kept, or in normal case. */
function shoutedPiece(p: string, first: boolean): string {
  const known = ABBR.get(p.toUpperCase());
  if (known) return known;
  if (/\d/.test(p)) return p; // HER2, T2DM, COVID-19's 19
  const l = letters(p);
  if (!l || ROMAN.test(p)) return p;
  const lower = p.toLowerCase();
  if (l.length <= 3 && !COMMON_SHORT.has(lower)) return p; // BP, PE, RA, MS
  if (!/[AEIOUY]/i.test(l)) return p; // HTN, CKD, MSK
  if (!first && SMALL.has(lower)) return lower;
  return capitalise(p);
}
/** One piece of a word in a title that has no capitals at all. */
function lowerPiece(p: string, first: boolean): string {
  if (/^\d/.test(p)) return p;
  const known = ABBR.get(p.toUpperCase());
  if (known && letters(p).length >= 3 && !LOWER_WORDS.has(p)) return known;
  if (ROMAN_LOWER.has(p)) return p.toUpperCase();
  if (!first && SMALL.has(p)) return p;
  return capitalise(p);
}
/** A capitalised word that reads as a word, not an abbreviation (PANCREATITIS, ABDOMEN). */
function shoutedWord(w: string): boolean {
  return w.split(/[\-/]/).some((p) => {
    const l = letters(p);
    if (l.length < 4 || /\d/.test(p) || ABBR.has(p.toUpperCase()) || ROMAN.test(p)) return false;
    return /[AEIOUY]/i.test(l);
  });
}
/** A word fixed piece by piece, between its dashes and slashes; a word the
 *  list knows whole (nr-axSpA) as the list writes it. */
const pieces = (w: string, fix: (p: string, n: number) => string) =>
  (/[\-/]/.test(w) && ABBR.get(w.toUpperCase())) ||
  w
    .split(/([\-/])/)
    .map((p, n) => (n % 2 ? p : fix(p, n)))
    .join("");

/** Normal capitals: a run of capitalised words that reads as words becomes
 *  Title Case (abbreviations kept), a title with no capitals at all too; a
 *  title already in mixed case keeps its own, its first word capitalised. */
function fixCase(text: string): string {
  const words = [...text.matchAll(LATIN_WORD)].map((m) => ({ w: m[0], at: m.index ?? 0 }));
  if (!words.length) return text;
  const isCaps = (w: string) => hasUpper(w) && !hasLower(w);
  const out = words.map((x) => x.w);
  // A word that starts the title, or follows a colon, a bracket or a full stop.
  const starts = words.map((x, i) => {
    const gap = text.slice(i ? words[i - 1].at + words[i - 1].w.length : 0, x.at);
    if (i === 0 && !/\p{L}/u.test(gap)) return true;
    return /[:(]\s*$/.test(gap) || /[.?!]\s+$/.test(gap);
  });
  if (!words.some((x) => hasUpper(x.w))) {
    words.forEach((x, i) => (out[i] = pieces(x.w, (p, n) => lowerPiece(p, starts[i] && n === 0))));
  } else {
    // Runs of capitalised words, broken by a word in lower or mixed case or by Hebrew.
    let i = 0;
    while (i < words.length) {
      if (!isCaps(words[i].w)) {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < words.length && isCaps(words[j + 1].w) && !HEBREW.test(text.slice(words[j].at + words[j].w.length, words[j + 1].at))) j++;
      if (words.slice(i, j + 1).some((x) => shoutedWord(x.w))) {
        for (let k = i; k <= j; k++) out[k] = pieces(words[k].w, (p, n) => shoutedPiece(p, starts[k] && n === 0));
      }
      i = j + 1;
    }
    // A first word in lower case (not an abbreviation's own case: axSpA, mRNA, pH, nr-axSpA).
    const w0 = words[0].w;
    if (starts[0] && /^\p{Ll}+$/u.test(w0.split(/[\-/]/)[0]) && ABBR.get(w0.toUpperCase()) !== w0) out[0] = out[0].charAt(0).toUpperCase() + out[0].slice(1);
  }
  let res = "";
  let last = 0;
  words.forEach((x, i) => {
    res += text.slice(last, x.at) + out[i];
    last = x.at + x.w.length;
  });
  return res + text.slice(last);
}

/** At most `max` characters, cut at a space (never in a word). */
function cap(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1).replace(/\s+\S*$/, "");
  return (cut || text.slice(0, max)).replace(ENDS, "");
}

const tidy = (text: string) => String(text ?? "").normalize("NFC").replace(MARKS, "").replace(/\s+/g, " ").trim();

/** The title without the file's leftovers, in normal capitals; never empty
 *  for a text that is not (it falls back to the text itself). With
 *  keepNumber, a lecture's number before its name stays (batchTitles). */
export function cleanTitle(raw: string | null | undefined, opt: { keepNumber?: boolean } = {}): string {
  const original = tidy(raw ?? "");
  if (!original) return "";
  let s = original;
  for (let i = 0; i < 2; i++) s = s.replace(/\.(?:pptx?|ppsx?|pdf|key|odp|docx?)$/i, "");
  // An upload stamp, before the underscores go: "_250314_093012".
  s = s.replace(/(^|[\s_\-.(])\d{6,8}[_\-T]\d{4,6}(?=$|[\s_\-.)])/g, "$1 ");
  s = s.replace(/_+/g, " ");
  // A name without spaces, cut by dots or dashes: "deep.vein.thrombosis" or "dvt-in-pregnancy".
  if (!/\s/.test(s.trim())) {
    if (/\p{L}\.\p{L}/u.test(s)) s = s.replace(/\.(?=\S)/g, " ");
    if ((s.match(/-/g) ?? []).length >= 2) s = s.replace(/-/g, " ");
  }
  s = s.trim().replace(/^(?:(?:copy of|עותק של)\s+)+/i, "");
  s = dropEmptyBrackets(s);
  s = dropLeftovers(s);
  s = dropTrailing(s);
  const lead = opt.keepNumber ? s : s.replace(LEADING, "");
  if (/\p{L}/u.test(lead)) s = lead;
  s = dropTrailing(s);
  s = separators(s);
  s = fixCase(s);
  s = s
    .replace(/\(\s*\)|\[\s*\]/g, "")
    .replace(/\s+([,;:)\]])/g, "$1")
    .replace(/([(\[])\s+/g, "$1")
    .replace(/\s+/g, " ")
    .replace(ENDS, "")
    .trim();
  s = cap(s, TITLE_MAX);
  if (/\p{L}/u.test(s)) return s;
  // Only leftovers: the name as it came, without its extension and underscores.
  const plain = original.replace(/\.(?:pptx?|pdf)$/i, "").replace(/_+/g, " ").replace(/\s+/g, " ").trim();
  return cap(plain || original, TITLE_MAX);
}

/** The titles of files uploaded together ("העלאה של כמה קבצים"), keyed by
 *  each file's name: the name cleaned. Files whose different names would get
 *  one title ("שיעור 2 - משתנים" and "שיעור 3 - משתנים" are both "משתנים")
 *  keep the lecture's number ("שיעור 2: משתנים"), and the ones still alike
 *  keep their names as they came. Case does not tell two titles apart. */
export function batchTitles(names: readonly string[]): Map<string, string> {
  const plain = (n: string) => cleanTitle(n) || n;
  const numbered = (n: string) => cleanTitle(n, { keepNumber: true }) || n;
  const alike = (title: (n: string) => string, among: readonly string[]) => {
    const by = new Map<string, string[]>();
    for (const n of among) {
      const key = title(n).toLowerCase();
      by.set(key, [...(by.get(key) ?? []), n]);
    }
    return new Set([...by.values()].filter((same) => same.length > 1).flat());
  };
  const unique = [...new Set(names)];
  const first = alike(plain, unique);
  const still = alike(numbered, [...first]);
  return new Map(unique.map((n) => [n, !first.has(n) ? plain(n) : !still.has(n) ? numbered(n) : n]));
}

/** Single words that name no topic. */
const GENERIC = /^(?:lecture|presentation|slides?|title|untitled|overview|introduction|summary|הרצאה|מצגת|שקפים|סיכום|מבוא|כותרת)$/i;

/** The model's title of the content: cleaned as above, and usable only when it
 *  names something (letters, not one generic word) within about 60
 *  characters. A longer one is cut at its colon when what comes before says
 *  enough. Null: keep the file's title. */
export function contentTitle(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let t = cleanTitle(raw.replace(/^\s*["'“”״]+|["'“”״]+\s*$/g, ""));
  if (!t || !/\p{L}{2}/u.test(t) || GENERIC.test(t)) return null;
  if (t.length > CONTENT_TITLE_MAX) {
    const at = t.slice(0, CONTENT_TITLE_MAX + 1).lastIndexOf(": ");
    if (at < 12) return null;
    t = t.slice(0, at).trim();
  }
  return t;
}

const hebrewLetters = (s: string) => (s.match(new RegExp(`[${HEB}]`, "g")) ?? []).length;
const latinLetters = (s: string) => (s.match(/\p{Script=Latin}/gu) ?? []).length;

/** The model's Hebrew line: one line in Hebrew (English terms may stay), up to
 *  about 90 characters, no full stop at its end. A longer one is cut after a
 *  comma when what is left still says something. Null: no line. */
export function hebrewLine(raw: unknown, title?: string | null): string | null {
  if (typeof raw !== "string") return null;
  let s = tidy(raw)
    .replace(/^["'“”״]+|["'“”״]+$/g, "")
    .replace(/[.…]+$/u, "")
    .trim();
  if (!s) return null;
  const he = hebrewLetters(s);
  if (he < 6 || he < latinLetters(s)) return null;
  if (s.length > HEBREW_LINE_MAX) {
    const head = s.slice(0, HEBREW_LINE_MAX + 1);
    const at = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "), head.lastIndexOf(" · "));
    if (at < 30) return null;
    s = s.slice(0, at).trim();
  }
  if (title && s.toLowerCase() === title.trim().toLowerCase()) return null;
  return s;
}

/** What a model's call gave for the names, checked: the title to save and of
 *  which kind ("content": from the content; "file": the file's own, cleaned,
 *  when the model's is missing or not usable; title null: nothing to
 *  change) and the Hebrew line (null: none). */
export function namesFrom(
  raw: { title?: unknown; subtitle?: unknown } | null | undefined,
  current: string,
): { title: string | null; source: "content" | "file"; subtitle: string | null } {
  const title = contentTitle(raw?.title);
  const subtitle = hebrewLine(raw?.subtitle, title ?? current);
  if (title) return { title, source: "content", subtitle };
  const cleaned = cleanTitle(current);
  return { title: cleaned && cleaned !== current ? cleaned : null, source: "file", subtitle };
}
