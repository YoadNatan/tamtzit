import assert from "node:assert/strict";
import { test } from "node:test";
import { batchTitles, cleanTitle, contentTitle, hebrewLine, namesFrom, TITLE_MAX } from "./titles.js";

/* docs/study/titles.md: the file's leftovers go, the words get normal
 * capitals, medicine's abbreviations stay. Every name here is made up: a
 * topic's name with the leftovers a file's name brings. */

const cases: Array<[string, string]> = [
  // One of each: a stamp, the year of study, "סטודנטים", capitals with a dash, capitals, a year, a bare abbreviation.
  ["Heart Failure with Preserved Ejection Fraction (HFpEF) _250314_093012", "Heart Failure with Preserved Ejection Fraction (HFpEF)"],
  ["PANCREATITIS שנה ג", "Pancreatitis"],
  ["Pneumothorax 1-סטודנטים", "Pneumothorax"],
  ["THE ACUTE ABDOMEN -What the Surgeon Looks For", "The Acute Abdomen: What the Surgeon Looks For"],
  ["IRON DEFICIENCY ANEMIA", "Iron Deficiency Anemia"],
  ["CKD 26", "CKD"],
  ["PE", "PE"],
  // Extensions, stamps, dates, years, versions and copies.
  ["Copy of DVT_final_v2.pptx", "DVT"],
  ["Heart murmurs (1).pptx", "Heart murmurs"],
  ["01_Intro_to_Immunology_2025.pdf", "Intro to Immunology"],
  ["Pancreatitis 14.03.2025", "Pancreatitis"],
  ["DVT 2025-03-14", "DVT"],
  ["Vasculitis v3 final", "Vasculitis"],
  ["Vasculitis (עותק)", "Vasculitis"],
  ["Gout_20250314_0930.pptx", "Gout"],
  ["Sjögren's syndrome 2025-2026", "Sjögren's syndrome"],
  ["deep-vein-thrombosis.pptx", "Deep Vein Thrombosis"],
  // Hebrew leftovers: the year of study, the semester, the Hebrew year, students.
  ["גאוט שנה ג'", "גאוט"],
  ["סמסטר א - אימונולוגיה", "אימונולוגיה"],
  ["Osteoarthritis_לסטודנטים_תשפ\"ו", "Osteoarthritis"],
  ["Rheumatoid Arthritis - גרסת סטודנטים", "Rheumatoid Arthritis"],
  ["RA - Treatment 2026 שנה ד׳ סטודנטים", "RA: Treatment"],
  ["שנה ג - פרמקולוגיה - נוגדי קרישה", "פרמקולוגיה: נוגדי קרישה"],
  // A lecture's number before its name (the course page numbers lectures itself).
  ["Lecture 3 - Gout & Pseudogout", "Gout & Pseudogout"],
  ["הרצאה 4 - דלקת מפרקים שגרונית", "דלקת מפרקים שגרונית"],
  ["1. Anticoagulants", "Anticoagulants"],
  // Dashes between parts; a part's number stays.
  ["VASCULITIS - LARGE VESSEL", "Vasculitis: Large Vessel"],
  ["Pancreatitis - Part 2", "Pancreatitis, Part 2"],
  ["Pneumothorax part 2", "Pneumothorax part 2"],
  ["heart failure - class iv", "Heart Failure: Class IV"],
  // Capitals: shouting becomes Title Case, abbreviations stay as they are written.
  ["X-RAY OF THE CHEST", "X-Ray of the Chest"],
  ["ANTI-TNF THERAPY", "Anti-TNF Therapy"],
  ["NON-HODGKIN LYMPHOMA", "Non-Hodgkin Lymphoma"],
  ["HEART FAILURE WITH REDUCED EF", "Heart Failure with Reduced EF"],
  ["MULTIPLE SCLEROSIS (MS)", "Multiple Sclerosis (MS)"],
  ["APPROACH TO A PATIENT WITH CHEST PAIN", "Approach to a Patient with Chest Pain"],
  ["MRI OF THE SPINE", "MRI of the Spine"],
  ["ACR/EULAR CRITERIA FOR GOUT", "ACR/EULAR Criteria for Gout"],
  ["GLYCATED HEMOGLOBIN (HBA1C)", "Glycated Hemoglobin (HbA1c)"],
  ["CLASSIFICATION OF AXSPA AND NR-AXSPA", "Classification of axSpA and nr-axSpA"],
  ["NR-AXSPA: MRI FINDINGS", "nr-axSpA: MRI Findings"],
  ["NSAIDS AND THE KIDNEY", "NSAIDs and the Kidney"],
  ["MRNA VACCINES", "mRNA Vaccines"],
  ["NT-PROBNP IN HEART FAILURE", "NT-proBNP in Heart Failure"],
  ["IgG4 RELATED DISEASE", "IgG4 Related Disease"],
  ["HELLP SYNDROME", "HELLP Syndrome"],
  ["GOUT", "Gout"],
  ["IBD", "IBD"],
  ["pancreatitis", "Pancreatitis"],
  ["dvt in pregnancy", "DVT in Pregnancy"],
  ["renal involvement in sle", "Renal Involvement in SLE"],
  ["doacs in atrial fibrillation", "DOACs in Atrial Fibrillation"],
  ["type ii diabetes", "Type II Diabetes"],
  ["covid-19 and the lung", "COVID-19 and the Lung"],
  // What must stay: numbers that are part of the name, mixed case, inner dashes.
  ["5-HT Receptors", "5-HT Receptors"],
  ["21-Hydroxylase Deficiency", "21-Hydroxylase Deficiency"],
  ["Trisomy 21", "Trisomy 21"],
  ["COVID 19", "COVID 19"],
  ["1.5 Million Deaths", "1.5 Million Deaths"],
  ["Behçet's Disease", "Behçet's Disease"],
  ["The Final Common Pathway", "The Final Common Pathway"],
  ["Clinical Presentation of DVT", "Clinical Presentation of DVT"],
  ["Deep Vein Thrombosis (DVT)", "Deep Vein Thrombosis (DVT)"],
  ["דלקת מפרקים שגרונית", "דלקת מפרקים שגרונית"],
];

test("cleanTitle: the leftovers of a file's name, capitals and abbreviations", () => {
  for (const [raw, want] of cases) assert.equal(cleanTitle(raw), want, raw);
});

test("cleanTitle: cleaning a clean title changes nothing", () => {
  for (const [raw] of cases) {
    const once = cleanTitle(raw);
    assert.equal(cleanTitle(once), once, raw);
  }
});

test("cleanTitle: never empty for a text that is not; only leftovers give the text back", () => {
  assert.equal(cleanTitle(""), "");
  assert.equal(cleanTitle("   "), "");
  assert.equal(cleanTitle(null), "");
  assert.equal(cleanTitle(undefined), "");
  assert.equal(cleanTitle("2026"), "2026");
  assert.equal(cleanTitle("_250314_093012.pptx"), "250314 093012");
  assert.equal(cleanTitle("שנה ג"), "שנה ג");
  // Direction marks and odd spaces a PDF pastes.
  assert.equal(cleanTitle("‏Pancreatitis   2026‎"), "Pancreatitis");
});

test("cleanTitle: at most 200 characters, cut between words", () => {
  const long = Array.from({ length: 60 }, (_, i) => `Word${i}`).join(" ");
  const t = cleanTitle(long);
  assert.ok(t.length <= TITLE_MAX, `${t.length}`);
  assert.ok(long.startsWith(t), "a prefix of whole words");
  assert.ok(/Word\d+$/.test(t));
});

test("cleanTitle with keepNumber: the lecture's number before its name stays", () => {
  assert.equal(cleanTitle("Lecture 3 - Gout & Pseudogout", { keepNumber: true }), "Lecture 3: Gout & Pseudogout");
  assert.equal(cleanTitle("שיעור 2 - משתנים_250314_093012", { keepNumber: true }), "שיעור 2: משתנים");
  assert.equal(cleanTitle("PANCREATITIS שנה ג", { keepNumber: true }), "Pancreatitis", "the rest goes as before");
});

test("batchTitles: files of one batch never share a title their names did not", () => {
  const names = [
    "שיעור 2 - משתנים",
    "שיעור 10 - משתנים",
    "Lecture 3 - Gout & Pseudogout",
    "01_Intro_to_Immunology_2025",
    "Diuretics 25",
    "Diuretics 26",
    "DVT",
    "dvt",
    "GOUT",
    "GOUT",
  ];
  assert.deepEqual(
    [...batchTitles(names)],
    [
      ["שיעור 2 - משתנים", "שיעור 2: משתנים"], // alike once cleaned: the number stays
      ["שיעור 10 - משתנים", "שיעור 10: משתנים"],
      ["Lecture 3 - Gout & Pseudogout", "Gout & Pseudogout"], // alone: cleaned as one file is
      ["01_Intro_to_Immunology_2025", "Intro to Immunology"],
      ["Diuretics 25", "Diuretics 25"], // alike with the number too: the names as they came
      ["Diuretics 26", "Diuretics 26"],
      ["DVT", "DVT"],
      ["dvt", "dvt"],
      ["GOUT", "Gout"], // one name twice is one title, as before
    ],
  );
  assert.equal(batchTitles([]).size, 0);
});

test("contentTitle: the model's title, cleaned; null when it names nothing", () => {
  assert.equal(contentTitle("Deep Vein Thrombosis (DVT)"), "Deep Vein Thrombosis (DVT)");
  assert.equal(contentTitle("  \"Glycated Hemoglobin (HbA1c)\" "), "Glycated Hemoglobin (HbA1c)");
  assert.equal(contentTitle("IRON DEFICIENCY ANEMIA"), "Iron Deficiency Anemia", "capitals fixed here too");
  assert.equal(contentTitle("Pancreatitis 2026"), "Pancreatitis");
  assert.equal(
    contentTitle("Deep Vein Thrombosis (DVT): Diagnosis, Management and Pregnancy Outcomes in Practice"),
    "Deep Vein Thrombosis (DVT)",
    "too long: cut at its colon",
  );
  assert.equal(contentTitle("A very long title without any colon that goes on and on and on past seventy chars"), null);
  for (const bad of ["", " ", "Lecture", "הרצאה", "מבוא", "2026", "x", 42, null, undefined, { title: "DVT" }]) assert.equal(contentTitle(bad), null, String(bad));
});

test("hebrewLine: one Hebrew line up to about 90 characters, without its full stop", () => {
  assert.equal(hebrewLine("סוגי אנמיה, המנגנונים ודוגמאות קליניות."), "סוגי אנמיה, המנגנונים ודוגמאות קליניות");
  assert.equal(hebrewLine("״האבחנה של DVT, הטיפול ומניעת קרישים בהריון״"), "האבחנה של DVT, הטיפול ומניעת קרישים בהריון", "English terms may stay");
  assert.equal(hebrewLine("  קרישים,\n אבחנה   וטיפול "), "קרישים, אבחנה וטיפול", "one line");
  const long = "המנגנונים של התגובה החיסונית, הסוגים העיקריים של התגובות, הבדיקות שמאבחנות אותן, והטיפול המקובל בכל אחת מהן";
  const cut = hebrewLine(long);
  assert.ok(cut && cut.length <= 90 && long.startsWith(cut), String(cut));
  assert.equal(hebrewLine("Types of heart murmurs"), null, "not Hebrew");
  assert.equal(hebrewLine("CKD: eGFR, albuminuria ודיאליזה"), null, "mostly English");
  assert.equal(hebrewLine("קצר"), null, "too short to say anything");
  assert.equal(hebrewLine("מילה אחת ארוכה מאוד בלי פסיקים שממשיכה וממשיכה וממשיכה הלאה עד שהיא עוברת את תשעים התווים ועוד קצת"), null, "too long, no place to cut");
  assert.equal(hebrewLine("סוגי אנמיה ודימום", "סוגי אנמיה ודימום"), null, "not the title again");
  for (const bad of [42, null, undefined, {}]) assert.equal(hebrewLine(bad), null);
});

test("namesFrom: the content's title when usable, else the file's cleaned, else nothing to change", () => {
  assert.deepEqual(namesFrom({ title: "Deep Vein Thrombosis (DVT)", subtitle: "קרישים, אבחנה וטיפול." }, "DVT 26"), {
    title: "Deep Vein Thrombosis (DVT)",
    source: "content",
    subtitle: "קרישים, אבחנה וטיפול",
  });
  assert.deepEqual(namesFrom({ title: "Lecture", subtitle: "x" }, "DVT 26"), { title: "DVT", source: "file", subtitle: null });
  assert.deepEqual(namesFrom(null, "Pancreatitis"), { title: null, source: "file", subtitle: null }, "already clean: nothing to save");
  assert.deepEqual(namesFrom({ subtitle: "סוגי אנמיה והמנגנונים שלהן" }, "PE"), {
    title: null,
    source: "file",
    subtitle: "סוגי אנמיה והמנגנונים שלהן",
  });
});
