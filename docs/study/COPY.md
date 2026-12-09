# תמצית's copy: plain words (the glossary)

## The voice (Dec 2026)

Yoad asked (Dec 2026) for copy that is natural and professional across the
whole app, with jokes only where they are actually witty, in Hebrew that
reads as if a native speaker wrote it. November took the metaphors out (the
rule below still holds); this section is how the app talks. Where anything
further down disagrees with it, this section wins.

### Principles

- **A classmate who knows the app.** Write what a 3rd-year student would
  type to a friend on WhatsApp and then read over once: spoken Hebrew,
  written correctly. Not officialese, not slang, not marketing.
- **Read it aloud.** If a native speaker would not say it, or it only makes
  sense as a translation of an English UI string, rewrite it. ״נוגעים
  בפסקה״ fails (it is *tap*); ״לוחצים על פסקה״ passes.
- **What happened, or what to do, comes first**; the reason or the way out
  comes after it.
- **One idea per sentence.** Two short sentences beat one long one strung
  together with commas. Buttons, chips and titles are 1 to 3 words.
- **Name what the reader sees, not the machinery.** No server, database,
  check or status code in copy: ״סוגי השאלות החדשים עוד לא זמינים.״, not
  ״…לא הופעלו במסד הנתונים.״
- **Verbs for what people did.** ״סיימת את ההשלמה״, not ״ההשלמה הושלמה״;
  ״השימוש שלך החודש״, not ״נוצל על ידך החודש״.
- **Professional means exact and consistent.** One term per concept (the
  glossary below), the same verb for the same act everywhere, and facts that
  stay exact: numbers, prices, limits, dates, who sees what, what a button
  does. A rewrite that changes a fact is a bug.
- **Warm by being useful.** Kindness is the right detail and a clear next
  step, not cheering or apologising: no ״כל הכבוד!״, ״מעולה!״, ״אופס!״.

### Addressing

- **The reader** is never addressed in a gendered singular: no ״אתה/את״,
  no ״לחץ/לחצי״ or ״תבחר/תבחרי״, no ״מוכן/מוכנה״ about the reader. Use,
  in this order:
  - the impersonal plural present for how things work and what to do:
    ״לוחצים על פסקה, והפעולות שלה נפתחות מתחתיה.״, ״בוחרים תשובה ומסמנים
    כמה בטוחים.״
  - ״אפשר״, ״כדאי״, ״צריך״ for options, advice and requirements: ״אפשר שוב
    מחר.״, ״צריך חיבור כדי להריץ השוואה.״
  - the infinitive on buttons and steps: ״לראות איך״, ״לנסות על דוגמה״,
    ״להתחיל את החזרה״. Titles are infinitives or noun phrases (״החזרה של
    היום״, ״טעויות נפוצות״).
  - the 2nd-person past for what the reader did, which is not marked for
    gender when unvocalised: ״ענית נכון על…״, ״סיימת להיום״, ״שכחת את
    הכרטיסייה הזו פעמיים״.
  - ״לך״, ״שלך״, ״אצלך״, also unmarked in writing. Not ״אליך״ or ״עליך״,
    which read masculine in full spelling: ״מה שמגיע לכאן גלוי רק לך.״
  - plural address where the app already uses it, to the group as a group
    or as a short question before an instruction: ״עברתם את האתגר!״, ״לא
    הצלחתם?״, ״מצאתם טעות?״.
- **First person** only where the reader is the one speaking: ״שלי״,
  ״לתוכנית שלי״, the filters ״שלא עניתי · שטעיתי״, ״(אני)״ beside one's
  own name in a list, and what the member says in הדוקטור's chat
  (״נראה לי שזה לא נכון״). The one other voice that says ״אני״ is
  הדוקטור, in its own answers inside its chat (decision 3 of 8 Dec 2026,
  `doctor.md`); everything around the chat stays impersonal.
- **Other people:** ״מישהו מהקבוצה״, the plural (״מי שפתחו את הקבוצה״, ״מי
  קראו״, ״מי שיוצאים מהספירה״), or a form that is not marked. People are
  they/them; never ״חבר או חברה״.
- **The app** never says "I" and is never a masculine subject. Its work is
  in the impersonal plural (״קוראים את המצגת…״, ״שומרים…״) or a state
  (״בתכנון״, ״בכתיבה״); a noun may carry its own passive (״הבנק נבנה״).
  הדוקטור is not the app but a named character: masculine, as Yoad named
  it (״הדוקטור חוזר מחר״), it may be the subject of a fact about itself
  (״הדוקטור כותב…״, ״הדוקטור לא זמין כרגע.״), and only its answers, written
  in the chat, speak in the first person.
  ״טוען…״ is the one loading word. A button is never the subject of a
  sentence: ״אפשר ליצור שאלות…״, rather than the button ״שאלות חדשות״ being
  the one that writes them.
- **Things keep their gender:** הרצאה, שאלה and כרטיסייה are feminine
  (״מוכנה״, ״נתקעה״); סיכום and מבחן are masculine (״מוכן״, ״נתקע״). A chip
  agrees with what it describes.

### Punctuation and spelling

- ״…״ (gershayim) around the name of a thing in the app: a screen, tab,
  button or section (״שלי״, ״יחד״, ״ניתוק המכשירים האחרים״). ׳…׳ (geresh)
  only around a value the reader picks (׳ניחוש׳, ׳על בטוח׳). Never ASCII
  quotes in copy.
- A path is written ״שלי״ ← ״הגדרות התראות״. Back labels carry →, and ✓
  marks something done.
- ״ · ״ separates facets on one line (״11 שאלות · 5 עמודים״), never two
  sentences.
- A colon introduces a value or a list (״נכון: …״, ״בכל פסקה: …״), not a
  dramatic pause.
- The en dash only inside a range of numbers; spans of time in words
  (״דקה-שתיים״, ״כמה דקות״).
- Numbers in digits (״3 ניסיונות״), except one: ״שאלה אחת״, ״כרטיסייה
  אחת״.
- **Amounts in one place only.** ״שלי״ ← ״התקציב החודשי״ (`Me.tsx`'s
  `spendLine`: ״השימוש של הקבוצה החודש: $12.40 מתוך $40 (≈ ₪45)״ and
  ״השימוש שלך החודש: $1.20״, each amount left to right). No other screen,
  button, sheet, notice, help row or guide step shows an amount (״כ-$…״,
  ״עד $…״, ״זה עלה…״), and no sentence exists only to talk about cost. A
  block still says why in words (״התקציב החודשי נגמר…״); a clause may say
  whose budget pays (״מהתקציב החודשי של הקבוצה״) or that something is
  free (״בחינם״); the models screens compare in words (״זול פי 3״,
  ״יקר פי 2״, ״בערך אותו מחיר״) and the month's line as a share
  (״25% מהתקציב״). The one exception is the owner's key sheet, which
  names the provider's prepaid limit (OD18).
- The ellipsis only for work in progress (״טוען…״, ״קוראים את המצגת…״).
- Full spelling ״הכול״; ״הזו״, never ״הזאת״; ״כרטיסייה״.
- No exclamation mark except a real win (״עברתם את האתגר!״); no emoji in
  copy (✓, ← and → are marks, not emoji).

### Humour

The app may smile, rarely. A line is funny because it is true about student
life, never because of a pun.

- **Where:** rare empty states (a screen before anything is in it),
  one-time finishes (the last first step, a catch-up), waits that show
  progress (an upload being read), the test notification, and the
  associations wall, which is made for it.
- **Never:** errors and refusals; money, budgets, limits and the daily ask
  limit; privacy, the personal code, devices and the notification settings;
  medical content; anyone's mistakes, score, rank, presence or name; stress
  moments (the night before an exam, a missed plan day, the simulation, the
  line about a lost challenge, the minute before a group quiz, a destructive
  confirm); buttons, titles, chips and aria labels; the guide's
  instructions; anything a member sees every day.
- **How:** the fact first and the joke last, so that deleting the joke
  leaves a complete line. About student life (8 a.m. lectures, slides nobody
  opened, twenty open tabs, the first bad rhyme), never about the reader,
  the group or medicine. No ״!״, emoji, medical puns, memes or references
  that date.
- **Test:** still fine the fifth time, on a screen seen at most once a week.
- **Cap:** one per screen, none on a screen that shows an error, and these
  ten in the whole app. A new joke replaces one of them.

| Where | The line |
|---|---|
| Join, under the name (only if the entry chunk has room: +32 bytes) | סיכום מלא לכל הרצאה. גם לזו של 8 בבוקר. |
| The library, empty | מעלים מצגת (PowerPoint או PDF), ותוך כמה דקות יש סיכום מלא לכל הקבוצה. עד אז, רגע נדיר בסמסטר: אין מה לקרוא. |
| First steps, while the first summary is written | הסיכום יהיה מוכן בספרייה תוך כמה דקות, ואפשר להמשיך בינתיים. עדיין מהר יותר מלמצוא את המצגת במודל. |
| Upload, reading the file | קוראים את המצגת, כולל השקפים שדילגו עליהם בהרצאה… |
| The last first step | ✓ סיימת את כל הצעדים. נשאר רק כל החומר. |
| Install, the reason | ככה תמצית נפתחת ישר מאייקון, ולא מתוך עשרים לשוניות בדפדפן. לוקח חצי דקה. |
| The test notification | ההתראות עובדות. זו כנראה ההתראה הכי רגועה שתגיע השנה. |
| The wall, empty | עוד אין אסוציאציות בהרצאה הזו. לוחצים על פסקה ואז ״אסוציאציה״, או ״לבקש 3 מצחיקות״. החרוז הגרוע הראשון עדיין פנוי. |
| Catch-up, done | סיימת את ההשלמה. מחר, בשעת הפגישה, ההרצאה תסומן כנקראה, כאילו היית שם. |
| A challenge with no mistakes (private) | לא טעית באתגר הזה, אז אין מה לחזור עליו. שווה צילום מסך. |

Warm lines that stay as they are (plain sentences, not jokes, not counted):
״יש הזמנה. נשאר רק להקליד שם.״ · ״קישור אחד בוואטסאפ, וכולם בפנים. בלי
הרשמה.״ · ״מתווכחים בקול.״ · ״במבחן הקבוצתי הבנת בדיון. עכשיו לבד.״ ·
״שכחת את הכרטיסייה הזו פעמיים, אז מגיע רמז״ · ״בסדר, בלי השם.״ · ״עוד אדם
אחד וזה נפתח״ · ״מחפשים משהו שאי אפשר לשכוח…״.

### Never write

| Don't write | Write | Why |
|---|---|---|
| נוגעים ב…, לגעת ב…, נגיעה, כניסה בנגיעה | לוחצים על…, ללחוץ על…, לחיצה, כניסה בלחיצה | ״לגעת״ is a calque of *tap*; on a phone Hebrew says לחיצה. The phones' own menu words stay as the phone shows them. |
| קחו אותי, הראו לי, להראות (the reader's button) | לעבור לשם, לראות איך | A button is what the reader does, in the infinitive, not an order to the app. |
| לנסות בלי לחץ, להציץ ב… | לנסות על דוגמה, להיכנס ל…, לפתוח את… | Say what happens, not how it should feel. |
| כל הצעדים בוצעו, ההשלמה הושלמה, התור של היום הושלם | סיימת את כל הצעדים, סיימת את ההשלמה, סיימת להיום | A passive report on the reader's own action reads like a log. A one-word status for screen readers (״בוצע״ beside ✓) is fine. |
| נוצל על ידך, נוצר על ידך | השימוש שלך, יצרת | A passive with the reader as the agent is translated English. |
| אליך, עליך, מה שמגיע אליך | לך, לכאן, אצלך | In full spelling they read masculine. |
| חבר או חברה, מי שממשיך, מי קרא | מישהו מהקבוצה, מי שממשיכים, מי קראו | One neutral form, not two genders and not the masculine. |
| רוב צדקו, חלק צדקו | רובם צדקו, חלקם צדקו | Before a verb, רוב and חלק need their pronoun. |
| אם זה לא היה בבקשתך, אין גישה … מהחשבון הזה | לא ביקשת קוד חדש?, אין לך גישה להרצאה הזו. | Officialese: ask, or say it to the reader. |
| הינו, על מנת, במידה ו…, כעת, אנא, האם ברצונך…? | הוא (or nothing), כדי, אם, עכשיו, nothing, the question itself (״למחוק את הסט?״) | Officialese. None of it is in the app; keep it that way. |
| לא נמצא. (no subject) | התוכנית לא נמצאה. | Name the thing. |
| לא שונה דבר, לא נשמר דבר | התיקון זהה לנוסח הקיים, מהפגישה הזו נשמרה רק הקריאה | Literary negation; say what is true. |
| …בשרת, …במסד הנתונים, לא אומתו, ממתינה לשרת | כבויה כרגע, עוד לא זמינים, משהו השתבש ב…, ממתינה בתור | The machinery means nothing to the reader. |
| צ׳יפ, באנר and other names of UI parts | the thing itself, or nothing | Students don't name UI parts. |
| דגל, שני דגלים | דיווח, שני דיווחים | ״דגל״ collides with medicine's red flags. |
| היבט | תחום | A textbook word. |
| האמת: | נכון: | A fact line, not a reveal. |
| התור שלי, לתור שלך | החזרה של היום, לחזרה שלך | ״תור״ reads as "my turn" or a clinic appointment. |
| מסך הבית (the app's first screen) | המסך הראשון | ״מסך הבית״ is the phone's. |
| לא מחובר (about a person) | לא כאן | It is presence, not the network. |
| ״…״ כותב אותן (a button as the subject) | אפשר ליצור… | Buttons don't act; people do. |
| עוד מעט תשובות | עדיין מעט תשובות | ״עוד מעט״ also means "soon". |
| דינג!, יאללה, וואו, emoji | nothing | Noise, and it dates. |
| כל הכבוד!, מעולה!, בהצלחה! | the fact (״ענית נכון על 8 מתוך 10.״) | Generic praise says nothing. |
| הזאת, הכל | הזו, הכול | One spelling. |

### Before and after

| Where | Before | After |
|---|---|---|
| First steps, S2 (`guide.ts`) | לגעת בפסקה · כל פסקה נפתחת: תגובה או שאלה לקבוצה, תיקון, אסוציאציה, לשאול. | ללחוץ על פסקה · בכל פסקה: להגיב או לשאול את הקבוצה, להציע תיקון, להוסיף אסוציאציה ולקבל תשובה מהשקפים. |
| First steps, the welcome line | {name}, ככה נכנסים לעניינים. כל צעד הוא משהו אמיתי באפליקציה. | {name}, כמה דברים להתחלה. כל צעד מסומן ברגע שעושים אותו. |
| Steps that open a screen | להציץ ב״יחד״ · להציץ בעמוד הקורס | להיכנס ל״יחד״ · לפתוח את עמוד הקורס |
| The guide card's buttons | להראות · לנסות בלי לחץ · קחו אותי | לראות איך · לנסות על דוגמה · לעבור לשם |
| Today, the title and the empty line | התור שלי · אין כלום בתור כרגע. | החזרה של היום · אין כרגע מה לחזור עליו. הרשימה מתמלאת כשקוראים ומתרגלים. |
| The last first step | ✓ כל הצעדים! מכאן זה שלכם. | ✓ סיימת את כל הצעדים. נשאר רק כל החומר. |
| A paragraph's first action (`SummaryView.tsx`), beside ״לשאול״ | תגובה או שאלה | לכתוב לקבוצה |
| Why a question came (`today.ts`) | הגיעה אליך כי ענית נכון על… | קיבלת את השאלה כי ענית נכון על… |
| A lecture's chips (the library) | מתכנן את הסיכום · נכתב עכשיו · מוכן · נתקע | בתכנון · בכתיבה · מוכנה · נתקעה |
| Refusals (`failText.ts`) | התכונה הזו כבויה כרגע בשרת. · אין גישה להרצאה הזו מהחשבון הזה. | התכונה הזו כבויה כרגע. · אין לך גישה להרצאה הזו. |
| The member's share of the budget | השימוש שלך החודש הגיע לחלק האישי בתקציב (40%). | ניצלת החודש את החלק האישי שלך בתקציב (40%). |
| Catch-up, done | ההשלמה הושלמה. מחר ההרצאה תסומן כנקראה, בשעת הפגישה. | סיימת את ההשלמה. מחר, בשעת הפגישה, ההרצאה תסומן כנקראה, כאילו היית שם. |
| The personal-code notice | מי שפתחו את הקבוצה ({name}) יצרו לך קוד אישי חדש ב-{date}. … אם זה לא היה בבקשתך: … | נוצר לך קוד אישי חדש ב-{date}, על ידי מי שפתחו את הקבוצה ({name}). … לא ביקשת קוד חדש? … |
| A shared set's results | רוב צדקו · חלק צדקו · רוב טעו | רובם צדקו · חלקם צדקו · רובם טעו |
| The quiz's players | · לא מחובר | · לא כאן |
| ״שלי״, the month's use | נוצל על ידך החודש: | השימוש שלך החודש: |

## The rule (Nov 2026)

Yoad asked (Nov 2026) for "normal copywriting": the app had started to name
its own mechanics with medical and game metaphors (a pulse, a vaccine, a trap
museum, a boss with heads and HP, VAR and a yellow card, an autopsy). This
page is the rule, the one word each concept has now, and what the old word
was, so that new copy stays plain.

- **Say what it is.** A screen, a button or a toast names the thing the way a
  3rd-year student would say it to a friend: "מה קשה לקבוצה", not "דופק
  הקבוצה"; "טעויות נפוצות", not "מוזיאון המלכודות".
- **No metaphors for app mechanics**, medical or otherwise: no pulse, vaccine,
  autopsy, museum, exhibit, retirement, boss, heads, HP, loot, revenge, VAR,
  yellow card, ruling, marathon, danger list. **Medical content stays
  medical**: lectures, questions, cards, summaries and the AI prompts' medical
  instructions are not copy and are untouched.
- **One term per concept**, everywhere: screens, sheets, toasts, empty and
  error states, help, the guide, server-made titles and the
  route's Back words. The table below is the list.
- **How it sounds** (addressing, gender-neutral forms, punctuation, humour):
  the voice above.
- Ids, routes (`?v=pulse`, `?v=museum`, `?v=boss`), flags
  (`VITE_STUDY_PULSE`, `VITE_STUDY_VAR`, …), class names, SQL names and code
  identifiers keep their old English names: they are not copy.

## The glossary

| Concept | Was | Now |
|---|---|---|
| The group's hard topics (package U, `?v=pulse`) | דופק הקבוצה, הדופק | מה קשה לקבוצה |
| Its three levels | חם · פושר · יושב טוב | קשה · בינוני · יושב טוב |
| A hard topic | נקודה חמה, נקודות חמות, נושא חם | נושא קשה, קשה לקבוצה: … |
| Leaving the count (שלי → הגדרות) | לא לכלול אותי בדופק | לא לכלול אותי בספירה |
| A wrong answer at least 3 chose (C's trap card) | מלכודת של הקבוצה | טעות נפוצה בקבוצה |
| The list of confident common mistakes (`?v=museum`) | מוזיאון המלכודות | טעויות נפוצות |
| One item in it | מוצג, מוצג מס׳ n | טעות נפוצה, טעות מס׳ n |
| Its states | חדש · עוד נופלים · עדיין תלוי · בפנסיה | חדש · עוד טועים בה · עדיין פתוחה · נסגרה |
| The line under the claim | אמנים: כמה מכם. חומרים: ביטחון עצמי, שקף n. | כמה מכם בחרו בזה ׳על בטוח׳ · שקף n. |
| Its card in the review | חיסון · ממוזיאון המלכודות | טעות נפוצה · לחזרה |
| Leaving the decks | יוצא לפנסיה | יוצא מהחזרות |
| The explanation Claude would write | שלט | הסבר |
| The quiz round's most-chosen wrong answer | המלכודת של הסבב | הטעות הנפוצה בסבב |
| The group challenge on hard topics (`?v=boss`) | קרב הבוס | אתגר קבוצתי |
| Its parts | ראש, ראשים, ראש 3/4 | נושא, נושאים, נושא 3/4 |
| Its bars and hits | HP, −20 HP לבוס, הבוס לא נפגע | ״נקודות של הקבוצה״ (70 נקודות) and ״נשאר לסגור״ (33%); after a reveal: התקדמנו ב-20% · הפעם לא התקדמנו · הקבוצה איבדה 10 נקודות |
| A topic asked again | חוזר לחיים (relapse) | חוזר |
| A topic closed | נפל, כל הראשים נפלו | נסגר, כל הנושאים נסגרו |
| Winning | הבוס הובס! | עברתם את האתגר! |
| The round after a lost one | סבב נקמה | סבב חוזר |
| Its mistakes, back in the queue | השלל שלך, מהקרב | לחזרה שלך, מהאתגר |
| Its name (SQL) | קרב הבוס · ההידרה של {קורס} | אתגר קבוצתי · {קורס} |
| A disagreement on a paragraph (`?v=dispute`) | כרטיס צהוב | מחלוקת |
| Opening one (the button beside ״לאשר״) | לא מסכימים: כרטיס צהוב | לא מסכימים |
| Claude's check of both claims | VAR | בדיקה מול השקפים (the button: ״לבדוק מול השקפים״) |
| Its outcome | פסיקה, פסיקת VAR | הכרעה, הכרעה מול השקפים |
| Pinned in the summary | הפסיקה ננעצת בסיכום | ההכרעה מוצמדת לסיכום |
| The card it may add | כרטיס מלכודת, כרטיס על הטעות | כרטיסייה על הטעות (a card is כרטיסייה, as everywhere) |
| A slip in the slides themselves (the log) | כרטיס צהוב לשקף | טעות בשקף |
| After answering, why the choice was right or wrong | הנתיחה | ההסבר / למה מה שבחרת נכון או לא |
| A member's own question for the bank (`?v=trap`) | מלכודת משלי, מה המלכודת? | שאלה משלי, מה מבלבל בה? |
| Its chip in practice | מלכודת של חבר בקבוצה | שאלה של מישהו מהקבוצה |
| A study session (`?v=marathon`; a plan day can be 10 hours from 09:00, so not "an evening") | מרתון, מרתוני למידה, ערב למידה | מפגש למידה, מפגשי למידה |
| The plan's way to the exam | ק״מ 21 ✓, ק״מ 42: המבחן | אמצע הדרך ✓ כל הסיכומים נקראו · בסוף: המבחן (the bar: N% מהדרך למבחן) |
| A day that was not finished | יום נופל, בוחרים מחיר, המחיר הוא… | לא הספקנו את…, כדי לסיים בזמן, בוחרים אחד: · כשלא מספיקים יום, התוכנית זזה ומציעה איך להשלים |
| The group's plan to the exam (`?v=plan`) | תוכנית המרתון, מרתון · {שם} | תוכנית עד המבחן, תוכנית · {שם} |
| The member's own lane in it | המסלול שלך במרתון | המסלול שלך בתוכנית |
| Confident mistakes that come back reworded | רשימת הסכנה | טעויות ׳על בטוח׳ |
| The meeting's 3-question opening | 3 לקפה, טקסים, מבחנים קצרים | שאלות פתיחה (and the day's cap: לכל היותר שני מבחנים ביום: שאלות הפתיחה, ומבחן קבוצתי בסוף) |
| How sure an answer is (the three levels) | הימור, להמר, הימור ביטחון, ניקוד ההימור | כמה בטוחים? (ניחוש · נראה לי · על בטוח); לסמן כמה בטוחים; מה שסימנת; הניקוד שלך |
| Confident wrong answers still missing for the next common mistake | הימורי ׳על בטוח׳ שגויים | תשובות שגויות ׳על בטוח׳ |
| The progress screen's confidence block | כיול | כשסימנת ׳על בטוח׳ |
| The quiz end's hardest question | השאלה ששברה את הקבוצה | השאלה הכי קשה לקבוצה |
| Who closed a disagreement | החליט: X | הכרעה: X (like אישור: X) |
| The question bank's check (the blind solver) | פותר עיוור, הפותר העיוור, הפותר טעה | כל שאלה נפתרת שוב בלי המפתח; the chip ״הבדיקה ענתה אחרת״ |
| A topic that improved this week | החור שנסגר השבוע | השתפר השבוע |
| A flashcard (one word, feminine everywhere) | כרטיס, כרטיסים, עד 20 חדשים ביום | כרטיסייה, כרטיסיות, עד 20 כרטיסיות חדשות ביום |
| The guess's answer while following | דינג! התשובה לניחוש 1; נדלקה, יידלק | התשובה לניחוש 1; when it shows: נחשפה, ייחשף בהקראה |
| Catching up on a missed meeting | בפרק הקודם של תמצית… | מה היה בפגישה |
| The question count chosen by number | משלי | מספר אחר (״משלי״ stays the wall's button for writing one's own) |
| The app tour | סיור באפליקציה | סיור קצר באפליקציה (one name: the offer, שלי, help and the running tour) |
| Tapping, in any instruction | לגעת ב…, נוגעים ב…, נגיעה, כניסה בנגיעה | ללחוץ על…, לוחצים על…, לחיצה, כניסה בלחיצה (the phones' own menu words stay as the phone shows them) |
| A member's review for the day (`?v=today`) | התור שלי, התור של היום, התור, לתור שלך, התור האישי | החזרה של היום; in a sentence החזרה (״נכנסו לחזרה שלך״); the list itself הרשימה (״הרשימה לא נטענה.״). ״בתור״ for the writing queue and ״הבא בתור״ stay |
| The guide card's buttons | להראות, הראו לי · קחו אותי · לנסות בלי לחץ | לראות איך · לעבור לשם · לנסות על דוגמה (a ״להראות״ that unfolds a list, a case or a solution stays) |
| The first steps that open a screen | להציץ ב״יחד״, להציץ בעמוד הקורס | להיכנס ל״יחד״, לפתוח את עמוד הקורס |
| A report on a question | דגל, שני דגלים, הדגל השני | דיווח, שני דיווחים, הדיווח השני |
| What a question tests (progress) | היבט, לפי היבט | תחום, לפי תחום |
| A common mistake's fact line | האמת: | נכון: (as the night before already says) |
| Past exams in the plan | שחזורים | מבחנים קודמים (as everywhere else) |
| Replaying a race | עוד סיבוב | עוד מירוץ (a round is always סבב) |
| The app at work | קורא…, שומר…, מתכנן את הסיכום, טוען את… | קוראים…, שומרים…, בתכנון, טוענים את…; ״טוען…״ alone stays the loading word, and a noun's own passive stays (״הבנק נבנה״, ״נכתבות שאלות״) |
| A lecture's status chips (library, course page) | ממתינה לשרת · מתכנן את הסיכום · נכתב עכשיו · מוכן · נתקע | ממתינה לכתיבה · ממתינה בתור · בתכנון · בכתיבה · מוכנה · נתקעה (a lecture: feminine; an exam's chips keep מוכן · נתקע, and the summary itself keeps ״נכתב עכשיו…״) |
| The app's first screen | מסך הבית | המסך הראשון (״מסך הבית״ is only the phone's, as in ״להוסיף למסך הבית״) |
| To the reader | אליך, עליך, נוצל על ידך | לך, לכאן, אצלך; ״השימוש שלך״ |
| Other members | חבר או חברה, מי קרא, עלה במקום / ירד במקום | מישהו מהקבוצה, מי קראו, עלייה בדירוג / ירידה בדירוג |
| A member who is not in the quiz | לא מחובר | לא כאן (presence, not the network) |
| Oneself in a list of members | (החשבון שלך) | (אני) |
| Hard for the member, not for the group (a chip) | חלש אצלך, ולא אצל הקבוצה | קשה לך, לא לקבוצה |
| Practice's source filters | לא נענו · טעיתי · סימנתי · הכול | שלא עניתי · שטעיתי · שסימנתי לבדיקה · הכול (one set, as in the round's own filter) |
| A credit request's notification | בקשה לקרדיט על דרך לזכור | בקשה לקרדיט על אסוציאציה |
| The daily ask limit, in a sentence | as a noun, ונספר ב״נשארו היום״ | המכסה היומית (the counter keeps ״נשארו היום 18״) |
| People waiting | ממתינים להתחלה | מחכים להתחלה (a lecture keeps the status ממתינה לכתיבה) |

### New words: courses (`sources.md`, phase 1)

Plain words for what phase 1 adds; screens and the server's own lines use
these and no other.

| Concept | Words |
|---|---|
| A course (the lectures' shared course text, now with its own page) | קורס; its page: עמוד הקורס |
| Asking about every lecture of a course | לשאול על כל הקורס |
| The cut the answer read (never "context", never "retrieval") | נבחרו 12 מתוך 340 פסקאות |
| A citation in that answer | [הרצאה 7 · ש׳ 14] (the lecture's number in the course, then the slide) |
| Several files picked at once | העלאה של כמה קבצים |
| A summary that does not fit the month's budget | on the card: 3 סיכומים יחכו לחודש הבא; on its row: הסיכום יחכה לחודש הבא (never a bare "יחכה", which reads as the file waiting) |
| One round of questions over several lectures | סבב על כמה הרצאות (עד 5 הרצאות, לפחות 4 שאלות מכל הרצאה) |
| Two courses that are one | לאחד קורסים (never "למזג") |
| Back to a course's page | → לקורס |
| A course's link in the library and its page's head | the course's name; under it: 25 הרצאות · 5 מבחנים קודמים (no past exam yet: 25 הרצאות alone; the segment says it) |
| The exam's date and what is left | המבחן ב-12.2 · עוד 23 ימים (the day itself: המבחן היום; past: המבחן היה ב-12.2) |
| The exam's length | 100 שאלות · 3 שעות |
| Practising a course's questions | לתרגל מה שכבר יש · 184 שאלות · בחינם (one: שאלה אחת); none yet: עוד אין שאלות בהרצאות של הקורס. בתרגול של כל הרצאה אפשר ליצור שאלות לכל הקבוצה, מהתקציב החודשי. |
| No ready past exam yet, under the course's actions | ״סימולציה״ ו״לתרגל מבחן קודם״ נפתחים אחרי שמבחן קודם מועתק. מעלים אותו בלשונית המבחנים למטה. |
| What each file of a batch becomes (above the files) | כל קובץ נהיה הרצאה בקורס, בשם של הקובץ ובלי מרצה ותאריך, לפי סדר השמות. את השם אי אפשר לשנות אחר כך, אז כדאי לתת לקבצים שמות ברורים לפני שבוחרים. כל הקבוצה רואה אותן בספרייה. (with `VITE_STUDY_TITLES`: "New words: a lecture's names") |
| Summaries that wait for next month (the card before the upload) | 12 סיכומים יחכו לחודש הבא. ההרצאות עצמן עולות עכשיו, והסיכומים יתחילו מה-1 בחודש, כשפותחים את הספרייה בטלפון הזה. (one: סיכום אחד יחכה…, והסיכום יתחיל…; the list of waiting summaries is kept on the phone that uploaded, and the library or the course page hands them over; the done card: הכתיבה תתחיל מה-1 בחודש, כשפותחים את הספרייה בטלפון הזה.) |
| The batch's done card, when the phone writes the summaries | כל הרצאה מסוכמת בפעם הראשונה שמישהו מהקבוצה פותח אותה. עד אז כתוב לידה ״ממתינה לכתיבה״. |
| A lecture's status chip, waiting | ממתינה לכתיבה; queued for the server: ממתינה בתור (not ממתינה לשרת); then בתכנון · בכתיבה · מוכנה · נתקעה (a lecture: feminine) |
| A lecture row in the course page | הרצאה 2 · its date · its lecturer; no "הרצאה N" when the title has its own number ("הרצאה 3 - משתנים") |
| The course's sheet | first: מה שמשנים כאן משתנה לכל הקבוצה.; under "השם": השם משתנה בכל ההרצאות של הקורס. |
| The batch upload's card | לפני ההעלאה · סיכומים ל-8 הרצאות, לכל הקבוצה (one: סיכום להרצאה אחת, לכל הקבוצה; no price) |
| The batch's progress | קוראים קובץ 4 מתוך 14 · כדאי להשאיר את המסך פתוח |
| Coming back to a batch that stopped | הועלו 3. נשארו 11 קבצים, then: ההעלאה נעצרה באמצע. בוחרים שוב את אותם קבצים, ומה שכבר עלה מדלגים עליו. נשארו: … (forgetting it: לא להמשיך) |
| More files than the list shows | ועוד 7 קבצים · להציג; adding files once some are picked: להוסיף עוד |
| A picked file that cannot be uploaded, in the count | נבחרו 12 קבצים · אחד לא נתמך |
| A batch with no course yet | צריך לכתוב לאיזה קורס הקבצים שייכים. (under the field) |
| A course question before any summary | the button is off: אפשר לשאול כשיהיה סיכום ראשון. |
| A course question no paragraph matches | לא מצאנו בסיכומים של הקורס פסקה על זה. אפשר לנסח אחרת, למשל עם שם התרופה או המושג. |
| Merging, on the button | לאחד עם ״מיקרו״ (both names in ״…״ in the sentence above it) |
| A number field's hint | למשל 100 (never a bare number, which reads as a saved value) |
| A file of a batch, uploaded | ✓ הועלה (and while it waits: מחכה; while it goes: עולה…, its line: שומרים שקפים 12 מתוך 20, then השקפים נשמרו) |
| A file's line in the batch | 20 שקפים (and · PDF for a PDF; never "הרצאה" or "PowerPoint" while every file is a lecture) |

### New words: past exams (`sources.md`, phase 2)

The server's part is built (phase 2, part A); the screens use these words.
`failText.ts` has the codes' words in the area "exam".

| Concept | Words |
|---|---|
| An exam of an earlier year, uploaded by the group | מבחן קודם; several: מבחנים קודמים |
| An exam practised against one clock | סימולציה (never "מבחן לתרגול" or "מבחן לדוגמה") |
| A key the app solved and no member checked | תשובה מוצעת · לא נבדקה (never "מאומתת") |
| An item left out of a score (no key, or a suggested key it is not sure of) | לא נספרה |
| An item that needs a look (badly read, or no key) | לבדיקה |
| A key a member marked | סומנה ע״י נועה: ג׳ · לבטל |
| Copying an exam's questions | להעתיק את השאלות; while it runs: מעתיקים עמודים 9–12 מתוך 28…; before any unit reads: עמודים 1–4 בתור…; the key sheet: קוראים את דף התשובות… |
| The upload's button | להעלות ולהעתיק את השאלות (no price; no sentence about where the exam goes, decision 1) |
| Above the upload's button (the limit and the timing only) | אפשר להתחיל עד 3 מבחנים ביום, לכל מי שבקבוצה בנפרד. ההעתקה לוקחת לרוב 10–20 דקות, ואפשר לסגור את הטלפון אחרי שכל הדפים עלו. (no server writer: …10–20 דקות.) |
| Where the answers are, each with its hint | מסומנות במבחן: התשובה מוקפת או מסומנת על הדף.; בקובץ נפרד: דף תשובות בקובץ או בתמונות משלו.; אין תשובות: האפליקציה תציע תשובות, ויהיה כתוב לידן ״תשובה מוצעת · לא נבדקה״. |
| An item's answer, under its actions (the review) | a suggested one: האפליקציה הציעה את התשובה המסומנת ״מוצעת״. אם מאשרים אותה או מסמנים תשובה אחרת, זה משתנה לכל הקבוצה, עם השם שלך, ואפשר לבטל.; else: סימון תשובה משנה אותה לכל הקבוצה, עם השם שלך, ואפשר לבטל. On the key option, seen: מוצעת (a suggested key) or מסומנת (a keyed one). The answer picker closes with סגירה (never ביטול beside the undo's לבטל). A confirmed key: אושרה ע״י נועה: א׳ · לבטל (a marked one: סומנה ע״י…). |
| Under "לתרגל את המבחן" when items have no answer | 6 שאלות בלי תשובה לא נכנסות לתרגול עד שמסמנים להן תשובה. (one: שאלה אחת בלי תשובה לא נכנסת…) |
| Picking another answer | בוחרים את התשובה הנכונה. היא תשתנה לכל הקבוצה: |
| Reading pages again (its cost) | קריאה חוזרת נספרת בתקציב החודשי של הקבוצה, עד 3 פעמים ביום לכל מבחן. אם זו רק מילה שגויה, אפשר לתקן אותה בחינם ב״לתקן טקסט״. (under a unit that failed: the first sentence) |
| The reading, "מה הלאה" | ההעתקה לוקחת לרוב 10–20 דקות. בסוף רואים כאן כמה שאלות נמצאו, והמבחן מופיע בעמוד הקורס לכל הקבוצה, לבדיקה ולתרגול. |
| The simulation's setup, under the lengths | שעון אחד לכל הסימולציה. הוא מתחיל כשלוחצים על ״להתחיל״ וממשיך גם כשיוצאים או נועלים את הטלפון. כשהזמן נגמר, הסימולציה מוגשת מעצמה. התשובות נבדקות רק בסוף. זה בחינם, והציון גלוי רק לך. |
| Leaving a running simulation | the toast on "→ יציאה": השעון ממשיך. חוזרים מ״סימולציה״ בעמוד הקורס.; in the question map: יוצאים באמצע? השעון ממשיך. חוזרים מ״סימולציה״ בעמוד הקורס. |
| Pages that were not read | עמודים 13–16 לא נקראו · לנסות שוב; one page: לקרוא שוב את עמוד 7 |
| What was found | נמצאו 98 שאלות · 91 עם תשובה · 7 לבדיקה; open questions: 2 שאלות פתוחות דולגו. |
| A number another page already had (not saved) | 3 שאלות לא נשמרו: המספר שלהן כבר הופיע בעמוד אחר. (one: שאלה אחת לא נשמרה: …) |
| A question the key sheet cancelled | 2 שאלות בוטלו לפי דף התשובות, ולא נכללות. (one: שאלה אחת בוטלה …, ולא נכללת.) |
| A key sheet with a column per version | בדף התשובות יש כמה נוסחים של המבחן, ולא ברור איזה מהם שלו. אפשר לסמן את התשובות ביד. |
| Who uploaded an exam | הועלה ע״י נועה |
| The upload's pages as pictures | לצלם דפים (the camera or the phone's photos); the button: + להוסיף דפים, then + להוסיף עוד; the strip's arrows: → earlier, ← later |
| The key sheet apart | דף התשובות: לבחור את דף התשובות; chosen again: קובץ אחר / תמונות אחרות; להסיר |
| The year of an exam (needed) | צריך לכתוב את השנה של המבחן, למשל 2025. (no greyed year in the field: it reads as filled) |
| A page beside an item, opened whole | לפתוח את העמוד כולו (the picture's name for a screen reader) |
| A badly read item | לא נקראה טוב · לתקן טקסט |
| Leaving an exam out of the course's picture | לא לכלול בחישוב הנושאים; under it: המבחן נשאר לתרגול, אבל לא ייכנס לחישוב הנושאים של הקורס ולא ישמש דוגמה לסגנון של שאלות חדשות. זה משתנה לכל הקבוצה. |
| The limit of a day | אפשר להתחיל עד 3 מבחנים ביום. מתחדש בחצות. |
| Back to one past exam | → למבחן |
| Back to the simulation's setup | → לסימולציה |
| Practising one past exam | לתרגל את המבחן (its own order, its options as printed); from the course page: לתרגל מבחן קודם |
| The simulation's lengths, short first | קצר · 20 שאלות · 36 דקות; חצי · 50 שאלות; מלא (the whole exam) |
| Under the lengths, when the whole simulation's minutes are not the exam's | ׳מלא׳ נמשך 26 דקות, לפי הקצב של המבחן ובלי 2 השאלות שלא נכנסו לסימולציה. (one: ובלי השאלה שלא נכנסה…) |
| Questions not seen yet first | קודם שאלות שעוד לא ראיתי (on by default; never "רק": the setup fills with seen ones when the unseen run out; not offered for the whole exam) |
| The simulation's clock | נשארו 1:42:10 (one clock for the whole simulation; it goes on while the phone is locked) |
| Where the student is | שאלה 37 מתוך 100; the result numbers its rows the same way, the exam's own number beside: שאלה 37 במבחן |
| Coming back to a question | לסמן לחזרה; once marked: מסומנת לחזרה |
| Every question at a glance | מפת השאלות: ענית · לחזרה · בלי תשובה |
| Submitting | להגיש; before it: להגיש עכשיו? נשארו 6 שאלות בלי תשובה. |
| Submitted by the clock | הזמן נגמר, והסימולציה הוגשה. |
| The result | 71 מתוך 97 נכונות (with items not counted: נכונות, מהשאלות שנספרו); 3 לא נספרו: אין להן תשובה בטוחה · 3 מה-97 נבדקו מול תשובה מוצעת (one: שאלה אחת לא נספרה: אין לה תשובה בטוחה; אחת מה-97 נבדקה…), and under it: תשובה מוצעת: האפליקציה פתרה, ועוד לא אישרו אותה בקבוצה.; over the items not counted: לשאלות האלה אין תשובה בטוחה, אז הן לא בציון. תשובה שמאשרים בעמוד המבחן תיספר בסימולציה הבאה.; the time in words: זמן: 12 דקות מתוך 36 דקות, זמן: שעתיים ו-41 דקות מתוך 3 שעות, זמן: פחות מדקה מתוך 30 דקות (never "0:01" beside "דקות") |
| A mistake in the result | בחרת א׳, הנכונה ג׳; a blank: לא ענית. הנכונה ג׳; a suggested key: בחרת ב׳, המוצעת א׳ · לא ענית. המוצעת א׳, and on its option: · התשובה המוצעת (never ✓ הנכונה) |
| Practising a simulation's mistakes | רק הטעויות; the session's title: הטעויות מהסימולציה |
| A simulation left open | יש סימולציה שעוד לא הוגשה · להמשיך |
| Confirming a suggested key | לאשר; another: לסמן תשובה אחרת; none yet: לסמן תשובה; done: התשובה ג׳ אושרה. (a true/false or match item: התשובה המוצעת אושרה.) |
| A true/false or match item without a key | בשאלת נכון או לא נכון ובשאלת התאמה עוד אי אפשר לסמן תשובה ביד. |
| An undo the key moved past | התשובה השתנתה מאז, אז אי אפשר לבטל. אפשר לסמן את התשובה הנכונה. |
| A change of a key in the log | נועה: ג׳ במקום א׳ · נועה: אישור של ב׳ · נועה: אישור התשובה המוצעת · נועה: ביטול (חזרה לתשובה המוצעת) (no gendered verbs; no name kept: מהקבוצה) |
| The reading while the server works | אפשר לסגור את הטלפון. ההעתקה ממשיכה בלעדיו. |
| The reading when the phone copies (no server writer) | הטלפון מעתיק את הדפים. כדאי להשאיר את המסך פתוח. |

### New words: the personal code (`personal-code.md`)

Every line is impersonal or plural ("מי שפתחו את הקבוצה", "נכנסים"); a
member's own code is "הקוד האישי", never "סיסמה", "חשבון" or "התחברות".

| Concept | Words |
|---|---|
| The thing itself | הקוד האישי (the group's 6-character code stays קוד הקבוצה / קוד ההזמנה; its tab is יש לי קוד קבוצה) |
| The entry, on the join screen | above the form: כבר בקבוצה? כניסה עם הקוד האישי; "name taken" with codes on: השם הזה כבר בשימוש בקבוצה. זה השם שלך? נכנסים עם הקוד האישי. אחרת אפשר להוסיף אות או שם משפחה. and under it כניסה עם הקוד האישי; the panel: כניסה עם הקוד האישי, its field הקוד האישי (XXXX-XXXX-XXXX-XXXX), אפשר להדביק את הקוד או את הקישור כולו., הדבקה, כניסה (busy: רגע…), חזרה להצטרפות לקבוצה |
| A paste that failed | אפשר ללחוץ לחיצה ארוכה בשדה ולבחור ״הדבקה״. |
| The group's code typed there | זה נראה כמו קוד הקבוצה. הקוד האישי ארוך יותר: 16 תווים. |
| Anything else malformed | הקוד האישי הוא 16 תווים, אותיות ומספרים. |
| The home-screen app's callout | מי שכבר בקבוצה נכנסים כאן עם הקוד האישי. · כניסה עם הקוד האישי |
| Signing in with a link | נכנסים עם הקוד האישי…, then (on the fresh page) the toast חזרה לקבוצה בתור {name}. |
| The code's failures | הקוד הזה לא נמצא. כדאי לבדוק אותו שוב, או לבקש קוד חדש ממי שפתחו את הקבוצה. · היו יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה. · כניסה עם קוד אישי לא זמינה כרגע. אפשר לנסות שוב מאוחר יותר. · הכניסה לא הושלמה. אפשר לנסות שוב. · אי אפשר ליצור כאן קוד אישי. · הכניסה במכשיר הזה נותקה. נכנסים שוב עם הקוד האישי. (a session "ניתוק" ended) |
| Signed out, without accounts | codes on (this session's health): הכניסה במכשיר הזה פגה. נכנסים שוב עם הקוד האישי, או מצטרפים מחדש עם קוד הקבוצה.; codes off or unknown: הכניסה במכשיר הזה פגה. צריך להצטרף מחדש עם קוד הקבוצה. |
| The sheet after joining | הקוד האישי שלך · עם הקוד הזה נכנסים מכל טלפון או דפדפן, עם אותו שם ואותה התקדמות. כדאי לשמור אותו עכשיו, למשל בהודעה לעצמך בוואטסאפ. · לא מעבירים אותו לאף אחד: מי שמחזיקים בו נכנסים בשמך. · שליחה לעצמי בוואטסאפ · העתקה (then הועתק) · שיתוף · שמרתי, ממשיכים; copying by hand: אפשר לסמן את הקוד ולהעתיק. |
| The WhatsApp message to oneself | הקוד האישי שלי בתמצית: {CODE} / כניסה בלחיצה: {link} / לא להעביר לאף אחד. |
| "שלי", the card הקוד האישי | none: עוד אין קוד אישי. בלעדיו, טלפון חדש או דפדפן אחר מתחילים מאפס. · יצירת קוד אישי; one: יש קוד אישי מ-{date}. with ••••-••••-••••-{last4} · הצגה (הסתרה) · קוד חדש · ניתוק המכשירים האחרים; not on this device: יש קוד אישי מ-{date}. הוא לא שמור במכשיר הזה. אם הוא אבד: ״קוד חדש״.; once used: כניסה אחרונה עם הקוד: {date}, {time}. |
| Its confirms | ליצור קוד חדש? הקוד הקודם יפסיק לעבוד. מכשירים שכבר מחוברים יישארו מחוברים. · יצירה; לנתק את כל המכשירים האחרים? הם ייצאו, וגם ייווצר קוד חדש. המכשיר הזה נשאר מחובר. · ניתוק, then המכשירים האחרים נותקו. הקוד החדש מוצג כאן. (or הקוד הוחלף, אבל הניתוק לא הושלם. אפשר לנסות שוב.) |
| The opener's notice | נוצר לך קוד אישי חדש ב-{date}, על ידי מי שפתחו את הקבוצה ({name}). + when it replaced one: הקוד הקודם כבר לא עובד. + once used: הקוד החדש כבר שימש לכניסה ב-{date}, {time}. + on "שלי": לא ביקשת קוד חדש? ״ניתוק המכשירים האחרים״. / on the home and the library: לא ביקשת קוד חדש? ב״שלי״ ← ״ניתוק המכשירים האחרים״. · הבנתי |
| Signing out | with a code: לצאת מהמכשיר הזה? כדי לחזור צריך את הקוד האישי. · יציאה; without: לצאת מהמכשיר הזה? בלי קוד אישי אי אפשר לחזור לשם הזה ולהתקדמות. כדאי ליצור קוד קודם. · יצירת קוד · יציאה בכל זאת |
| A #k= link where another member is in | במכשיר הזה כבר יש כניסה בשם {name}. להיכנס במקום זה עם הקוד האישי? + when {name} has no code: לכניסה בשם {name} אין קוד אישי, ואי אפשר יהיה לחזור אליה. · כניסה עם הקוד · יצירת קוד קודם (no code only) · ביטול; the code this device holds, or the same member: הכניסה כבר פעילה במכשיר הזה. |
| The prompt for members without a code (home and library) | חדש: קוד אישי. איתו נכנסים מכל טלפון או דפדפן, עם אותו שם ואותה התקדמות. · יצירת הקוד · אחר כך |
| The opener's side | קוד אישי חדש; its confirm: ליצור ל{name} קוד אישי חדש? (+ when {name} has one: הקוד הקודם של {name} יפסיק לעבוד.) שולחים אותו רק ל{name}, בהודעה פרטית. · יצירה; the sheet: הקוד האישי של {name} · להעביר רק ל{name}, בהודעה פרטית. הקוד מוצג רק עכשיו. · שליחה בוואטסאפ · העתקה · סגירה; its message: {name}, זה הקוד האישי החדש שלך בתמצית: {CODE} / כניסה בלחיצה: {link} / כדאי לשמור את ההודעה. לא להעביר לאף אחד. |
| The chip beside a name | יש קוד (was שמור) |
| Help and the guide | the row הקוד האישי: כל מי שבקבוצה יכולים ליצור קוד אישי ב״שלי״. איתו נכנסים מכל טלפון או דפדפן, וגם מהאפליקציה שעל מסך הבית, עם אותו שם ואותה התקדמות, כולל התשובות והכרטיסיות. … ; the how-to להיכנס מטלפון אחר: בכניסה ← ״כניסה עם הקוד האישי״, או לוחצים על הקישור השמור. הקוד ב״שלי״. |

### New words: בוחרים את השם (`names.md`)

The thing is the member's own name: no "חשבון", "התחברות", "סיסמה" or
"קוד" (the code is the personal code's word). The lock is always "נעילה של 4
ספרות" (short: "נעילה"), never "PIN" or "קוד סודי". People's lines are
impersonal or plural; "שלך" and "לך" stay unmarked, and "שכחת" is the one
second-person past, as elsewhere. The words live in
`src/study/lib/namesPure.ts` (the join screen's own two lines in `Join.tsx`);
help's, the guide's and the install steps' in `helpCopy.ts`, `guide.ts` and
`installCopy.ts`.

| Concept | Words |
|---|---|
| The join screen | above the form: כבר בקבוצה? בוחרים את השם שלך; under the names: עוד לא בקבוצה? הצטרפות; "name taken": the line as before, then זה השם שלך? להיכנס בתור {name} (that name at once) |
| The names | בוחרים את השם שלך · a lock beside a locked name (its words for a screen reader: עם נעילה) · an owner without a lock, disabled: צריך קודם נעילה, ממכשיר שכבר מחובר · busy: נכנסים בתור {name}… · none: עוד אין שמות בקבוצה. |
| Without the group's link | השמות נפתחים עם קישור הקבוצה. מעתיקים אותו מהוואטסאפ של הקבוצה, וחוזרים לכאן. · להדביק את קישור הקבוצה; the clipboard unread: לא הצלחנו לקרוא את מה שהועתק. אפשר להדביק כאן:; something else: מה שהועתק הוא לא קישור של קבוצה. אפשר להדביק כאן את הקישור:; the field קישור הקבוצה או הקוד · להמשיך; not a link: זה לא נראה כמו קישור של קבוצה. הקוד הוא 6 תווים, בסוף הקישור. |
| The pad | הנעילה של {name} · (for a screen reader: נעילה של 4 ספרות. הוקלדו {n} מתוך 4 · מחיקת ספרה) · → חזרה לשמות · שכחת את הנעילה? מי שפתחו את הקבוצה יכולים לאפס אותה.; wrong: נעילה שגויה. נשארו עוד {n} ניסיונות. / נעילה שגויה. נשאר עוד ניסיון אחד.; held: היו יותר מדי ניסיונות שגויים. אפשר לנסות שוב בעוד רבע שעה. |
| Signing in | on the fresh page, the toast חזרה לקבוצה בתור {name}. (as the code's); the member already here: הכניסה כבר פעילה במכשיר הזה. |
| Its failures | הקישור הזה לא מוביל לקבוצה. אולי קוד ההזמנה הוחלף: מבקשים מהקבוצה קישור חדש. · השם הזה כבר לא בקבוצה. · אי אפשר להיכנס מכאן בשם הזה. מי שפתחו את הקבוצה יכולים לעזור. · קודם מגדירים נעילה לשם הזה, במכשיר שכבר מחובר. · כניסה בבחירת השם לא זמינה כרגע. אפשר לנסות שוב מאוחר יותר. · היו יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה. · הכניסה לא הושלמה. אפשר לנסות שוב.; the rest (the network, a session that ended) as failText says them |
| The notice (on היום, above the library without Today, and in "שלי") | נכנסו בשם שלך ממכשיר חדש / ניסו להיכנס בשם שלך עם נעילה שגויה · {device} · {when} (אייפון, אייפד, טלפון אנדרואיד, מחשב מק, מחשב, מכשיר; היום, 14:02 / אתמול, 14:02 / 8.12, 14:02) · ועוד פעם אחת לפני כן. / ועוד {n} פעמים לפני כן. · זה אני · לנתק |
| "לנתק" | לנתק את כל המכשירים האחרים שמחוברים בשם שלך? הם ייצאו תוך שעה לכל היותר. המכשיר הזה נשאר מחובר. · לנתק (busy: רגע…) · ביטול; then the toast המכשירים האחרים נותקו. (or הניתוק לא הושלם. אפשר לנסות שוב.), and the offer: כדי שלא ייכנסו שוב בשם שלך, כדאי להוסיף נעילה של 4 ספרות. · להוסיף נעילה · לא עכשיו (with a lock: מי שנכנסו אולי יודעים את הנעילה. כדאי להחליף אותה. · להחליף את הנעילה) |
| "שלי", הכניסה בשם שלך | none: בלי נעילה, כל מי שבקבוצה יכולים להיכנס בשם שלך ממכשיר חדש. · להוסיף נעילה של 4 ספרות; one: יש נעילה של 4 ספרות ✓ · להחליף · להסיר (an owner's: להחליף, and לשם שלך הנעילה חובה, אז אפשר רק להחליף אותה.); כניסה אחרונה ממכשיר אחר: {device} · {when} / ניסיון אחרון עם נעילה שגויה: {device} · {when}; held: the pad's line; לנתק את המכשירים האחרים |
| The lock's sheet (its name: נעילה של 4 ספרות) | 4 ספרות חדשות (כדאי ספרות שקשה לנחש: לא 1234 ולא שנת לידה.) · שוב, לאישור · הנעילה הנוכחית (removing: כדי להסיר, מקלידים את הנעילה הנוכחית.) · הספרות לא תאמו. מתחילים שוב.; then הנעילה נשמרה. / הנעילה הוחלפה. / הנעילה הוסרה.; refusals: הנעילה היא 4 ספרות. · לשם שלך הנעילה חובה. אפשר להחליף אותה, לא להסיר. · אי אפשר להגדיר כאן נעילה לשם הזה. |
| An owner without a lock | on היום (no "later"): צריך נעילה לשם שלך · לשם שלך יש כלים של מי שפתחו את הקבוצה. בלי נעילה של 4 ספרות אי אפשר להיכנס בו ממכשיר אחר. · להגדיר נעילה; "השוואת מודלים": השוואת מודלים נפתחת רק אחרי שמגדירים נעילה של 4 ספרות לשם שלך. · להגדיר נעילה (the server's refusal: השוואות נפתחות רק אחרי שמגדירים נעילה של 4 ספרות, ב״שלי״.) |
| Signing out | לצאת מהמכשיר הזה? כדי לחזור, בוחרים את השם שלך במסך הכניסה. · יציאה; with a lock: …כדי לחזור, בוחרים את השם שלך ומקלידים את הנעילה.; an owner without one: לצאת מהמכשיר הזה? בלי נעילה אי אפשר לחזור לשם שלך. כדאי להגדיר נעילה קודם. · להגדיר נעילה · יציאה בכל זאת |
| The opener's help ("שלי" → "הקבוצה") | לאפס נעילה ולנתק; its confirm: לאפס את הנעילה של {name} ולנתק את כל המכשירים שמחוברים בשם הזה? אחר כך נכנסים בבחירת השם, בלי נעילה. · לאפס ולנתק · ביטול; then הנעילה של {name} אופסה, והמכשירים נותקו.; a member of another group: אי אפשר לאפס את הנעילה של השם הזה. |
| Signed out, and a session that ended | הכניסה במכשיר הזה פגה. נכנסים שוב עם ״כבר בקבוצה? בוחרים את השם שלך״. · הכניסה במכשיר הזה נותקה. נכנסים שוב עם ״כבר בקבוצה? בוחרים את השם שלך״. |
| Links opened signed out | a set's: הסט נמצא בקבוצה. מי שכבר בקבוצה בוחרים כאן את השם שלהם, והסט נפתח אחרי הכניסה. אפשר גם לפתוח את תמצית מהאייקון ולעבור ל״סטים של הקבוצה״.; an exam's or a sheet's: להמשיך כאן: בוחרים את השם שלך · הקישור נפתח אחרי הכניסה. הוא לחברי הקבוצה. |
| The iPhone's steps to the home screen | 1. מעתיקים את קישור הקבוצה · אם האייקון לא יציג את השמות של הקבוצה, מדביקים בו את הקישור. · העתקה, then הקישור הועתק ✓ (by hand: לא הצלחנו להעתיק. אפשר לסמן את הקישור ולהעתיק:; its field קישור הקבוצה; none: לא הצלחנו להכין את קישור הקבוצה. אפשר לנסות שוב בעוד רגע.); the add step's line: באייקון בוחרים את השם שלך. אין שמות? לוחצים ״להדביק את קישור הקבוצה״.; another app's browser: איתו בוחרים את השם שלך גם בדפדפן אחר. and ב{browser} בוחרים ״כבר בקבוצה? בוחרים את השם שלך״, מדביקים את הקישור שהועתק, ומשם מוסיפים למסך הבית.; Android's: נפתח באייקון מסך כניסה? בוחרים שם את השם שלך. |
| Help and the guide | the row בוחרים את השם: בטלפון חדש, וגם באייקון שעל מסך הבית, בוחרים את השם שלך מהשמות של הקבוצה, ונכנסים עם אותו שם ואותה התקדמות. … ; the how-to להיכנס מטלפון אחר: בכניסה ← ״כבר בקבוצה? בוחרים את השם שלך״ ← השם שלך. לשם עם נעילה מקלידים גם את 4 הספרות.; the install row and how-to: באייפון: מעתיקים את קישור הקבוצה, ״…״ ← ״…״, ובאייקון בוחרים את השם שלך (אין שמות? ״להדביק את קישור הקבוצה״).; the install step's line: …באייפון ההסבר מתחיל מהעתקת קישור הקבוצה.; the tour: ב״שלי״: הנעילה של 4 ספרות, … |

### New words: answering the question types (`question-types.md`)

| Concept | Words |
|---|---|
| נכון / לא נכון, until every row is marked | מסמנים כל משפט: נכון או לא נכון. ״לבדוק״ נפתח כשכולם מסומנים. (in a simulation, which checks at the end: the first sentence) |
| סידור | לוחצים על השלבים לפי הסדר, מהראשון לאחרון. ↑ ↓ מזיזים, ✕ מחזיר. (it stays while ordering; "השלבים" goes once every step is placed) |
| התאמה | לוחצים על מקום ואז על תשובה, או להפך.; then: עכשיו לוחצים על מקום. / עכשיו לוחצים על תשובה. (never "לגעת…" or "נוגעים…") |
| A staged case's story so far | המקרה עד כאן; folded: המקרה עד כאן (להציג), with a chevron |

### New words: notifications (`DECISIONS-2026-11-26.md`; the bell and the inbox)

Every line is impersonal or plural. A notice's own words (its title and body)
are written by `shared/study/notifyCopy.ts`; the screens' words are
`src/study/lib/notifyText.ts`.

| Concept | Words |
|---|---|
| The bell's name, for a screen reader | התראות; with one new: התראות, אחת חדשה; with more: התראות, {n} חדשות (the badge shows 1-9, then 9+) |
| The inbox's title | התראות |
| Back to the inbox | → להתראות |
| An unread row, for a screen reader | חדש |
| The inbox's days | היום · קודם |
| An empty inbox | אין התראות חדשות. כשמשהו יקרה בקבוצה, הוא יופיע כאן. |
| The inbox did not load | לא הצלחנו לטעון את ההתראות. · לנסות שוב |
| More rows | עוד |
| A live notice that is over | a group quiz: הסתיים · לתוצאות; a meeting: הפגישה התקיימה (cancelled: הפגישה בוטלה); a reading: ההקראה הסתיימה; a study day: מפגש הלמידה התקיים; any other: הסתיים |
| A row's time | עכשיו · לפני דקה · לפני {m} דק׳ · {HH:MM} (today) · {d.m} (earlier) |

### New words: notifications' settings, asks and guide (`notify.md`)

The settings screen ("הגדרות התראות") and the asks; all in
`src/study/lib/notifyText.ts` (pinned by `notifyText.test.ts`), the help row
in `helpCopy.ts`, the guide's step and how-to in `guide.ts`. The phones' own
menu words come from `installCopy.ts` `OS` (unchecked on a device).

| Concept | Words |
|---|---|
| The settings, in שלי and as a title | הגדרות התראות; its state: פועלות ✓ · כבויות · חסומות · לא במכשיר הזה |
| This device | במכשיר הזה; on: ההתראות פועלות במכשיר הזה ✓ |
| Turning on | להפעיל התראות במכשיר הזה (while it works: מפעילים…); the toast: ההתראות פועלות: {מבחן קבוצתי, תשובות בשרשורים שלך ומה שהעלית כשהוא מוכן} (no comma before the last ו) |
| The test push | שליחת התראת ניסיון; ההתראה תגיע בעוד כמה שניות. אפשר לנעול את המסך או לצאת מהאפליקציה.; while it rests: אפשר לשלוח שוב בעוד כמה שניות. |
| The two categories | עכשיו בקבוצה (מבחן קבוצתי שנפתח, פגישה שמתחילה, מפגש למידה) · בשבילך (תשובות בשרשורים שלך, תרגול ששיתפו איתך ומה שהעלית כשהוא מוכן); under them: כניסה עם הקוד האישי תמיד שולחת התראה למכשירים שבהם ההתראות פועלות. ("אליך" is avoided: in full spelling it reads masculine) |
| The reminder | תזכורת יומית: פעם ביום: מה מחכה לחזרה היום; בשעה {HH:MM} |
| When not | מתי לא לשלוח: לא לשלוח בלילה (מ-{from} עד {to}: in words, never "{from}–{to}", which a right-to-left line shows reversed), לשנות שעות; לא לשלוח בשבת (משישי 16:00 עד מוצאי שבת 20:30) |
| Why not on this device | באייפון (באייפד), התראות מגיעות רק כשפותחים את תמצית מהאייקון במסך הבית. · ההתראות חסומות במכשיר הזה. · הדפדפן הזה לא תומך בהתראות. · ההרשמה להתראות לא הצליחה. |
| Blocked: where to allow them | באייפון / באייפד: הגדרות ← עדכונים ← תמצית ← אפשר עדכונים. · באנדרואיד (the home-screen app): לחיצה ארוכה על האייקון של תמצית ← פרטי האפליקציה ← התראות ← לאפשר. · בכרום: הסמל שליד הכתובת ← הגדרות אתר ← התראות ← לאפשר. · any other browser: בהגדרות האתר בדפדפן ← התראות ← לאפשר. Each ends: אחר כך חוזרים לכאן. |
| A device's remove button, for a screen reader | להסיר: {device} (המכשיר הזה) |
| Today's card, the first launch from the icon | תמצית פתוחה מהאייקון ✓ · עכשיו אפשר גם לקבל התראות: כשמבחן קבוצתי נפתח, כשעונים בשרשור שלך וכשהסיכום מוכן. |
| After an upload | להודיע כשהסיכום מוכן? · אפשר לבחור מה מקבלים ב״שלי״ ← ״הגדרות התראות״. |
| The asks' buttons | להפעיל התראות · לא עכשיו |
| The inbox's line | ההתראות לא פועלות במכשיר הזה. · להפעיל |
| The quiz setup | להודיע לקבוצה · התראה לחברי הקבוצה כשהמבחן נפתח |
| The guide's step | לקבל התראות (התראה כשנפתח מבחן קבוצתי, כשעונים בשרשור שלך וכשהסיכום מוכן. מקבלים רק את מה שבוחרים.) |
| Help and its how-to | the row התראות; the how-to להפעיל התראות |

A notice's own titles and bodies (the lock screen and the inbox) are in
`shared/study/notifyCopy.ts` `KINDS`, one per kind, pinned by
`notifyCopy.test.ts` with invented titles: for example "מבחן קבוצתי נפתח עכשיו",
"תשובה חדשה בשרשור שלך", "הסיכום מוכן", "הפגישה מתחילה בעוד 15 דקות",
"נכנסו עם הקוד האישי היום, בשעה {HH:MM}" (the time never left alone on a line
after "ב-"). A kind this build does not know reads "משהו חדש בתמצית", with
nothing under it on the lock screen.

### New words: practice sets (`sets.md`)

The practice-sets design (revision 2, §6.2) names one action and one thing.
Every string will live in `src/study/lib/setsCopy.ts` (pinned by
`setsCopy.test.ts`, which also rejects second-person and gendered forms and
model names); the notices' words in `shared/study/notifyCopy.ts`. Group facts
are impersonal or plural ("פותרים: 4", "מאת {name}"); the member's own things
say "שלי".

| Concept | Was | Now |
|---|---|---|
| Creating questions | יצירה · שאלות חדשות · מה ליצור · הבנק נבנה | סט חדש · סט בהכנה · (the set page) |
| A generated list | (none: "the request") | סט (סט שאלות) |
| The group's sets | — | סטים של הקבוצה |
| Practising a set | לתרגל · להתחיל · לתרגל את הדומות | לפתור |
| Practising from the bank | תרגול חופשי | תרגול מהבנק (the flexible round keeps "סבב חדש") |
| The blind solver | פותר עיוור · Claude ענה | הבדיקה · "נבדקה" |
| Points to know | הנקודות שצריך לדעת (a step) | Never shown: coverage is a percentage ("אחרי הסט: 89% מההרצאה מכוסה בבנק") |
| Author | נוצרו ע״י · יצר/ה | מאת {name} |

The set screens' own lines (slice B):

| Where | Now |
|---|---|
| Back to the group's sets | → סטים של הקבוצה |
| Back to one set (from its round and its mistakes' round) | → לסט |
| A set's own score | שלי: 7/10 · רק לך |

### New words: practice first (`practice-first.md`, slice 1)

Every string lives in `src/study/lib/practiceFirstCopy.ts` (pinned by
`practiceFirstCopy.test.ts`, with its own voice checks), the tips' lines in
`shared/study/tips.ts`, the guide's in `guide.ts`. No price is shown (amounts
are only in ״שלי״), and every count goes through ״שאלה אחת״ for one.

| Concept | Now |
|---|---|
| The card at the end of a summary | אחרי הקריאה |
| The one tap: 5 new questions | ליצור 5 שאלות (no price) |
| A round from the bank, free | לתרגל {n} שאלות · בחינם (against a set's ״לפתור״ and ״לפתור שוב״) |
| The points read from each summary | עובדות מרכזיות: the name from now on; slice 1's help still says ״הנקודות שצריך לדעת״, as the screens do, until one change renames every place (one screen never shows two names) |
| How much of a lecture the bank covers | {p}% מההרצאה מכוסה בבנק |

### New words: remember over time (`review.md`, slice 2)

The review rows' words live in `shared/study/review.ts` and `today.ts`,
״אוטומציות״'s in `shared/study/autos.ts`, the reader's in its components
(`ReaderParts.tsx`, `ReviewEnd.tsx`, `AutosScreen.tsx`), the nudge in
`shared/study/tips.ts`, help's and the guide's in `helpCopy.ts` and
`guide.ts`. Days follow ״מחר״ / ״בעוד יומיים״ / ״בעוד {d} ימים״ and the chip
״קראת אתמול״ / ״קראת לפני יומיים״ (below, "Kept, on purpose").

| Concept | Now |
|---|---|
| Today's review row | חזרה על ״{lecture}״ (while the title loads: חזרה על הרצאה) |
| The review row's chip, by the day the lecture was read | קראת אתמול; קראת לפני יומיים; קראת לפני {d} ימים |
| The review's end, the step done | החזרה הבאה על ההרצאה בעוד {gap} ימים. (gap: 3, 7, 14 or 30) |
| The review's end, answers left | השאלות שנשארו יחזרו מחר ב״החזרה של היום״. |
| The review's end, the fifth step done | סיימת את כל החזרות על ההרצאה. |
| The review end's link that stops a lecture | לא לחזור על ההרצאה הזו |
| The stop's toast | ההרצאה לא תחזור ב״החזרה של היום״. אפשר להחזיר אותה ב״שלי״ ← ״אוטומציות״. (with ״ביטול״; the same words stay as the end's line, in place of when it comes back) |
| The review end's button | להמשיך (back to ״היום״, where the next row waits) |
| After reading, when the lecture comes back | מחר ההרצאה תופיע שוב ב״החזרה של היום״. (or בעוד יומיים…, בעוד {d} ימים…) |
| The lecture header's button and its sheet | תצוגה (it replaces ״א-״ ״א+״ in the header) |
| The sheet's sections | גודל הטקסט; קריאה; להציג (with recordings) |
| The text size buttons, for screen readers | טקסט קטן יותר; טקסט גדול יותר (on ״א-״ and ״א+״) |
| The ways to read | קריאה רגילה; רק כותרות וטבלאות; חזרה מהזיכרון |
| What to show, with recordings | הערות מההקלטה (the same setting as ״שלי״'s) |
| Recall turned on, a toast | הפסקאות מוסתרות. מנסים להיזכר, ולוחצים כדי לפתוח. |
| Recall, at the end of each part | לפתוח הכול |
| A hidden block in recall | its first 3 words and ״…״ (a sign, not words) |
| A hidden table in recall, for screen readers | טבלה מוסתרת: {its first header} (with no header: טבלה מוסתרת) |
| The recall nudge under a read lecture's title (N2) | לחזור על ההרצאה מהזיכרון ‹ |
| ״שלי״'s row, and the screen's heading | אוטומציות (the row's line: מה קורה בלי לחיצה, ומה כבוי) |
| Back to ״אוטומציות״ | → לאוטומציות |
| ״אוטומציות״'s intro | כאן כל מה שקורה בלי לחיצה: מה זה עושה, כמה זה עולה ומתי זה נעצר. |
| ״אוטומציות״'s sections | אישי (slice 2b adds ״לכל הקבוצה״ and ״מה קרה לאחרונה״) |
| The review row in ״אוטומציות״ | חזרה על הרצאות · הרצאות שקראת חוזרות ב״החזרה של היום״ אחרי יום, 3, 7, 14 ו-30 ימים. · בחינם · עד 2 ביום, 4 או 8 שאלות בכל פעם. |
| The lectures a member stopped | הרצאות שלא חוזרים עליהן, each with ״להחזיר״ (for screen readers: להחזיר את ״{lecture}״) |
| The tips row | טיפים לתרגול · טיפ או תזכורת קצרה, כשזה מתאים. · בחינם · אחד ביום לכל היותר. · נשמר במכשיר הזה. |
| The key facts row (the group opener's switch, shown only) | עובדות מרכזיות מכל סיכום · מסמנים את העובדות המרכזיות בכל סיכום חדש, פעם אחת לכל הקבוצה. · מהתקציב החודשי של הקבוצה · ממשיכים עד התקרה החודשית, יחד עם הסיכום. · ״פועל״ or ״כבוי״ · את זה מפעילים ומכבים רק מי שפתחו את הקבוצה. |
| Help's row | חזרה על הרצאות (its text in `helpCopy.ts`) |
| The lecture's mini-guide, with the flag | ב״תוכן״ עוברים לחלק אחר, וב״תצוגה״ משנים את גודל הטקסט ואת אופן הקריאה, רק אצלך. |
| How-to ״להגדיל את הטקסט״, with the flag | בהרצאה ״תצוגה״ ← ״א+״, או ״שלי״ ← ״גודל הטקסט״. רק במכשיר הזה. |
| How-to ״לנסות להיזכר בלי לקרוא״ | בהרצאה ״תצוגה״ ← ״חזרה מהזיכרון״. הפסקאות מוסתרות, ולוחצים כדי לפתוח. |

The key facts row's verbs are impersonal (״מסמנים״, ״ממשיכים״): ״מסמן״ and
״ממשיך״ with no subject made the app a masculine subject.

Three of the spec's strings changed after the slice's review, each because
the code made it untrue: the stop's toast names the path (״אוטומציות״ is a
row in ״שלי״, and a path is written ״שלי״ ← ״…״); the intro said that what
costs money is off until switched on, with a cap of its own, while the one
paid row on the screen, the key facts, is on and shares the summaries' cap;
and the key facts row's note sent members to app settings that do not exist
(its switch is the owner's, `points_ahead`, so it names the owner as COPY
does).

### New words: a lecture's names (`titles.md`, section TL)

With `VITE_STUDY_TITLES`. The words live in `Upload.tsx`, `UploadMany.tsx`
and `LectureNames.tsx`; the Hebrew line under a title is the server's (the
outline's call, checked by `shared/study/titles.ts`), so the rule for it is
in the prompt (`server/study/prompts/titles.ts`).

| Concept | Now |
|---|---|
| The Hebrew line under a lecture's title (the library, the course page, the lecture's header) | the server's: one line of nouns, up to 90 characters, no full stop, English terms in English, never addressed to the reader (״שלבים, סיבות וטיפול״) |
| The file a lecture came from, at the reader's end | קובץ: {the file's name} |
| Renaming a lecture: the button and its sheet's title | לשנות שם (as a course's ״לשנות שם״) |
| The sheet's field and the line under it | שם ההרצאה · השם משתנה לכל הקבוצה. |
| The sheet's button, and the toast | לשמור · השם נשמר. |
| Someone who neither uploaded it nor opened the group | רק מי שהעלו את ההרצאה או מי שפתחו את הקבוצה יכולים לשנות לה את השם. (they see no button, so these words come only when the server refuses all the same) |
| A name over 200 characters | השם ארוך מדי (עד 200 תווים). |
| The upload, under the name as it was filled in | כשהסיכום יהיה מוכן, השם יתעדכן לפי התוכן של ההרצאה. |
| The upload, under a name typed over it | השם שכתבת יישאר כמו שהוא. |
| What each file of a batch becomes (above the files) | כל קובץ נהיה הרצאה בקורס, בשם של הקובץ ובלי מרצה ותאריך, לפי סדר השמות. כשהסיכום מוכן, השם מתעדכן לפי התוכן, ואפשר לשנות אותו גם אחר כך. כל הקבוצה רואה אותן בספרייה. (it said the name cannot be changed later) |

"מי שהעלו" and "מי שפתחו" are the plural that reads the same to everyone,
as the personal code's ״מי שפתחו את הקבוצה״.

### New words: uploaded sheets (`sheets.md`, release A0)

Design-exams §6's vocabulary, as built in O2 and O3. **תשובה** is the final
answer of any kind; **פתרון** is kept for worked steps (release A1); every
model answer is "תשובה מוצעת · לא נבדקה". Impersonal or infinitive forms
only. The upload's and review's own words live in their components and
`src/study/lib/sheets.ts`; a sheet's refusals in `sheetFail` (lazy), past
exams' in `failText`.

| Where | Was | Now |
|---|---|---|
| The course page's segment | מבחנים קודמים | מבחנים ותרגילים (headings: מבחנים קודמים · דפי תרגילים) |
| Its primary | העלאת מבחן קודם | העלאת מבחן או דף תרגילים |
| Empty segment | עוד אין מבחנים קודמים בקורס… | עוד אין כאן מבחנים או דפי תרגילים. מעלים PDF או צילום, ואז אפשר לתרגל אותם כמו בדף. |
| The upload's tiles | קובץ PDF · לצלם דפים (a toggle) | קובץ PDF · לצלם דפים (tiles); "קובץ Word? צריך קודם לשמור אותו כ-PDF." |
| What it is | — | מה זה? · מבחן קודם · דף תרגילים |
| A sheet's fields | — | שם · הרצאה (לא חובה) |
| Where the answers are | התשובות: מסומנות במבחן · בקובץ נפרד · אין תשובות | איפה התשובות? · מסומנות על הדף · בקובץ נפרד · אין תשובות |
| The camera | — | עמוד {n} נראה מטושטש / עמוד {n} חשוך מדי · לצלם שוב |
| A cover page | — | עמוד 1 נראה כמו דף שער, עם שם או ת״ז. · להוריד אותו · להשאיר |
| A page of an upload | דפים (the review's head) | עמודים: "11 שאלות · 5 עמודים" (a "דף" is the sheet itself: "דף תרגילים", "לתרגל את הדף") |
| The button | להעלות ולהעתיק את השאלות | להעלות ולהעתיק (no price; under it: "{n} עמודים · לרוב {a}–{b} דקות") |
| A long sheet | — | הדף ארוך: {n} עמודים. להמשיך? |
| Refusals | — | אפשר עד 40 עמודים בדף תרגילים… · התקציב לדפי תרגילים נגמר החודש. מתחדש ב-1 בחודש. · העלאת דפי תרגילים עוד לא פתוחה בקבוצה. |
| Practising an upload | לתרגל את המבחן; a sheet: לתרגל כמו בדף | a sheet: לתרגל את הדף (a past exam keeps its own) |
| Exactness | — | ההעתקה שונה מהטקסט בקובץ. כדאי לבדוק מול העמוד. (row chip: לבדוק מול הדף) |
| The wide review's keys | — | במקלדת: J ו-K (או החצים ברשימה) לשאלה הבאה או הקודמת · E לתיקון טקסט |
| A link without a member | — | הקישור נפתח בדפדפן, לא באפליקציה. · לפתוח את תמצית מהאייקון במסך הבית · להמשיך כאן: כניסה עם הקוד האישי · אין קוד אישי? הקישור הוא לחברי הקבוצה. |
| A second file dropped with "בקובץ נפרד" | — | זה קובץ התשובות? · כן · לא, עוד עמודים |
| The cover left out | — | דף השער לא יעלה. · להחזיר אותו |
| What may be uploaded (the upload's disclosure) | — | מה אפשר להעלות? · מעלים רק חומר מצוות הקורס או חומר של הקבוצה. · קובץ מוואטסאפ: שומרים אותו קודם בקבצים, ואז בוחרים כאן ״קובץ PDF״. · the Word line |
| Help's row (OD5, OD6) | מבחנים קודמים | מבחנים ותרגילים: …מעלים רק חומר מצוות הקורס או חומר של הקבוצה. הדפים שמעלים נקראים בשירותי הבינה המלאכותית שהאפליקציה משתמשת בהם. (a line of information, never on the upload screen: decision 1) |
| Keying a true/false or match item by hand | בשאלת נכון או לא נכון ובשאלת התאמה עוד אי אפשר לסמן תשובה ביד. | לסמן תשובה / לסמן תשובה אחרת · מסמנים לכל משפט אם הוא נכון או לא נכון. התשובה תשתנה לכל הקבוצה: (match: לכל שורה, התשובה המתאימה…) · לשמור · ביטול · התשובה סומנה. |
| Who keyed it (O4) | a one-answer item only: סומנה ע״י נועה: ג׳ | a true/false or match item too: סומנה ע״י נועה · לבטל (no letter: the statements are on the card) |

Release A1's server (O5, O6) adds only refusals, in `failText` (the
client's own words for the forms, the edit sheet and the pause come with
O7):

| Where | Now |
|---|---|
| A fix that would change the shape of an answered item | כבר ענו על השאלה: אפשר לתקן רק טקסט. |
| A label another item has | יש כבר שאלה עם המספור הזה. |
| A fix or an added item that does not fit | משהו בשאלה לא תקין. כדאי לבדוק את הטקסט והאפשרויות. |
| "להמשיך" with nothing held | ההעתקה כבר ממשיכה. |
| "להעתיק גם N שאלות פתוחות" with none | אין שאלות פתוחות להעתיק. |

The sheet solver writes its worked solutions in Hebrew, impersonally (no
"you", no gendered forms), English terms and units as printed
(`SHEET_SOLVE_SYSTEM`).

### New words: uploaded sheets, release A1 (`sheets.md`, O7)

**תשובה** is the final answer (a number with its unit, a model answer, a
choice); **פתרון** only the worked steps ("פתרון מלא"); every model answer is
"תשובה מוצעת · לא נבדקה" until a member confirms it. Impersonal, infinitive
or first-person-past forms only. The words live in their lazy components
(`SheetAnswer.tsx`, `SheetText.tsx`, `SheetEdit.tsx`, `SheetsLecture.tsx`,
`ExamView.tsx`) and `src/study/lib/sheetPure.ts`.

| Where | Now |
|---|---|
| An item's head | שאלה {label} (as printed: שאלה 3א) · מספרית / · פתוחה · סעיף {letter}׳ מתוך {n} |
| Exact text | a table: region "טבלה בשאלה {label}"; [?]: מילה לא ברורה; [...]: הטקסט ארוך מדי ונחתך. כדאי לבדוק מול העמוד. |
| An item's answer in the review | התשובה: {n} {unit} · תשובה לדוגמה (with the rubric) · מקובץ התשובות / מסומנת על הדף / תשובה מוצעת · לא נבדקה / נבדקה ע״י {name} · עוד אין תשובה. אפשר להוסיף אותה לכל הקבוצה ב״לתקן תשובה״. |
| The worked solution | פתרון מלא (a disclosure) · בטווח של ±{t}% |
| Item actions | לאשר · לתקן תשובה · לתקן טקסט (with release A1 the edit sheet: lines, options, form; one verb, "לתקן את השאלה" is gone) · ⋯ עוד → (choice items: להוסיף פתרון מלא / לתקן את הפתרון המלא) · לסמן איור · להוציא את השאלה |
| The edit sheet | לתקן את שאלה {label} / להוסיף שאלה שלא הועתקה · מספור · עמוד · סוג: בחירה · נכון/לא נכון · התאמה · פתוחה · מספרית · טקסט המקרה · השאלה · השורות נשמרות כמו שהן. בטבלה כותבים כל שורה בשורה נפרדת, עם | בין התאים. · מה להתאים (+ שורה) · אפשרויות / משפטים (+ אפשרות / + משפט; ↑ ↓ ✕) · איור: איור {i} · עמוד {p} (· כל העמוד) · אין איור. · לסמן על העמוד · כל העמוד כאיור · להסיר · כש״לסמן״ פועל, גוררים מסגרת סביב האיור. כשהוא כבוי, אפשר לגלול ולהגדיל. עד 4 איורים. · כבר ענו על השאלה: אפשר לתקן רק טקסט. · להוציא את השאלה · ביטול · לשמור (שומרים…) |
| Its checks | צריך מספור, כמו בדף (למשל 3 או 3א). · צריך את טקסט השאלה. · צריך לפחות שתי אפשרויות, וכל אחת עם טקסט. · בשאלת התאמה צריך לפחות שתי שורות להתאים. |
| After saving | התיקון נשמר. · שאלה {label} נוספה. · התשובה עודכנה לכל הקבוצה. |
| The answer editor | לתקן תשובה · שאלה {label} · התשובה · יחידה · טווח (אחוזים) · תשובה לדוגמה · מה צריך להיות בתשובה (נקודה בכל שורה, עד 6) · פתרון מלא · התשובה תשתנה לכל הקבוצה, עם השם שלך. · צריך מספר, למשל 6.9. · הטווח הוא בין 0 ל-50 אחוז. · צריך תשובה לדוגמה. · עד 6 נקודות. |
| Taking an item out | להוציא את שאלה {label} מהדף? · היא לא תופיע בתרגול ולא תיספר. אפשר להחזיר אותה מתחתית הרשימה. · להוציא · ביטול · שאלה {label} הוצאה מהדף. |
| Items taken out | שאלה אחת הוצאה מהדף / {n} שאלות הוצאו מהדף · הוצאה ע״י {name} · להחזיר · שאלה {label} חזרה לדף. · אחרי 24 שעות, רק מי שהוציאו את השאלה יכולים להחזיר אותה. |
| Adding | + להוסיף שאלה שלא הועתקה |
| Open-add | להעתיק גם {n} שאלות פתוחות (one: שאלה פתוחה אחת) · מעתיקים את השאלות הפתוחות. הן יופיעו כאן בעוד כמה דקות. · מעתיקים גם את השאלות הפתוחות… {k}/{n} · הועתקו גם {n} שאלות פתוחות. |
| The budget pause | ההעתקה נעצרה כי התקציב החודשי נגמר. · ✓ {n} שאלות הועתקו · {k} עדיין בלי תשובה · מה שכבר הועתק נשמר. אפשר להמשיך כשיש שוב תקציב החודש, או לסיים עכשיו: השאלות יישארו בלי תשובות מוצעות, ואפשר לסמן להן תשובה ביד. · להמשיך · לסיים בלי תשובות מוצעות · ההעתקה ממשיכה. · הדף נשמר בלי תשובות מוצעות. · התקציב החודשי עדיין לא מספיק כדי להמשיך. הוא מתחדש ב-1 בחודש, ואפשר גם לסיים עכשיו בלי תשובות מוצעות. |
| Reading a sheet (A1) | כל השאלות מועתקות כמו בדף: שאלות בחירה, שאלות פתוחות, חישובים וטבלאות. |
| Practice: numeric | שאלה מספרית · התשובה ({unit}) · לבדוק (בודקים…) · לא יודעים · לדלג · ✓ נכון · {n} {unit} / ✗ התשובה: {n} {unit} · צריך לכתוב מספר, למשל 6.9 או -0.5 · צריך לכתוב תשובה |
| Practice: open | שאלה פתוחה · התשובה שלך (placeholder: לכתוב כאן את התשובה (היא נשארת במכשיר)) · להציג את הפתרון (רגע…) · את השאלות הפתוחות בודקים לבד, והן נספרות רק בהתקדמות האישית. · מה שכתבת: · אין עדיין תשובה לשאלה הזו. · איך הלך? · צדקתי · חלקית · טעיתי · סימנת: צדקתי |
| Practice: the case of a part | המקרה / המקרה (להציג) |
| No network | אין חיבור. התשובה נשארת כאן, ואפשר לנסות שוב. |
| The lecture page | דפי תרגילים של ההרצאה · עוד אין דף תרגילים להרצאה הזו. · + העלאת דף תרגילים · {title} · מעתיקים… |
| Help (מבחנים ותרגילים) | דף תרגילים מועתק כמו בדף: גם שאלות פתוחות, חישובים, שאלות עם כמה סעיפים וטבלאות. … את השאלות הפתוחות בודקים לבד, והן נספרות רק בהתקדמות האישית. · בבדיקת ההעתקה, ״⋯ עוד״: … ״לסיים בלי תשובות מוצעות״. |

`e2e/study/sheets-forms.cjs` (O8) asserts these words as they are on screen
(the labels and tags, the answers' origins, the edit sheet's buttons, the
verdicts, the pause, open-add, the lecture page's row), and
`src/study/lib/sheetPure.test.ts` pins the vocabulary of the A1 components
(no "פתרון מוצע", no "פותר עיוור"; "תשובה מוצעת · לא נבדקה").

### Similar questions (docs/study/sheets.md, release B; `VITE_STUDY_SIMILAR`)

One term a concept: a **שאלה דומה** is a twin; it goes into the sheet's
practice **סט**, on practice sets' **״סטים של הקבוצה״**; "נבדקה" is the only
label a twin has (an unchecked one is never kept); solving a set is
practice sets' **לפתור**. The words live in `src/study/lib/similarCopy.ts`
(lazy: `SIM`, `simTitle`, `simButton`, `simHave`, `simRunning`,
`simResult`, `twinOf`, `sheetButton`, `sheetOne`, `sheetMade`, and the
refusals `SIMILAR_FAIL`), the notice in `shared/study/notifyCopy.ts`.

| Where | Now |
|---|---|
| After a wrong answer | {n} שאלות דומות · לתרגל (one: שאלה דומה אחת · לתרגל) · עוד שאלות כמוה |
| The bottom sheet | שאלות כמו שאלה {label} · אותו נושא ואותה רמה, מקרה חדש. · ליצור 2 כמוה (one more fits: ליצור עוד אחת כמוה) · לשאלה הזו יש כבר 6 שאלות דומות |
| While it runs | יוצרים 2 שאלות ובודקים אותן… בינתיים אפשר להמשיך לתרגל. · כבר מכינים שאלות כמו זו. הן יופיעו כאן בעוד כחצי דקה. |
| Its end (the polite line) | נוצרו {n} / נוצרה שאלה אחת · אחת לא עברה בדיקה / {k} לא עברו בדיקה · {k} שאלות עם איור דולגו (העמודים כבר לא זמינים) · הפעם אף שאלה לא עברה בדיקה. אפשר לנסות שוב מחר. · יצירת השאלות נעצרה. מה שכבר נוצר נשמר. · לתרגל עכשיו · השאלות הדומות נוספו לסבב, מיד אחרי השאלה הזו. |
| A twin | דומה לשאלה {label} ב{title} · נבדקה (its peek: השאלה המקורית · סגירה) |
| The whole sheet | שאלות דומות לכל הדף · שאלה דומה אחת לכל אחת מ-{n} השאלות שעוד אין להן דומה. זה לוקח כמה דקות, ואפשר לסגור. / שאלה דומה ל-24 השאלות הראשונות שאין להן עדיין דומה. … · הן יופיעו ב״סטים של הקבוצה״, לכל הקבוצה. · מתחילים ליצור שאלות דומות לדף. הן יופיעו ב״סטים של הקבוצה״. · יוצרים שאלות דומות לדף. זה לוקח כמה דקות, ואפשר לסגור. · נוצרו {n} שאלות דומות · לפתור · היום כבר נוצרו שאלות דומות לדף הזה · לפתור · לכל השאלות בדף כבר יש שאלות דומות. |
| The review's head | ⋯ (label: עוד פעולות לדף) |
| Refusals | שאלות דומות עוד לא פתוחות בקבוצה. · התקציב לשאלות דומות נגמר החודש. מתחדש ב-1 בחודש. (every budget code but the member's share) · החלק האישי בתקציב השאלות הדומות נגמר החודש. מתחדש ב-1 בחודש. (member_share) · היום כבר נוצרו הרבה שאלות דומות. אפשר שוב מחר. · לשאלה הזו אי אפשר ליצור שאלות דומות: היא פתוחה, או שאין לה עדיין תשובה בדוקה. |
| The notice (similar_ready) | השאלות הדומות מוכנות · {course} · {n} שאלות · אפשר לפתור מ״סטים של הקבוצה״ (the lock screen: the course only, never the sheet's title or a name) |
| Help (מבחנים ותרגילים) | אחרי תשובה לא נכונה בדף תרגילים, ״עוד שאלות כמוה״ יוצר 2 שאלות דומות … ונספרות בתקציב חודשי משלהן. |

`src/study/lib/similarCopy.test.ts` pins them (impersonal, no model's
name, no "פתרון מוצע" or "פותר עיוור"); `shared/study/notifyCopy.test.ts`
the notice; `e2e/study/similar.cjs` (O12) asserts them on screen.

`e2e/study/sheets.cjs` (O4) asserts these words as they are on screen
(help's two lines, the tiles and the Word line, the cover, the answers
file's question, the exactness line, the landing card, the refusals), so a
change to one of them changes the script too.

### "השוואת מודלים" (docs/study/models.md; `VITE_STUDY_MODELS`, section Y)

One name for the feature, **השוואת מודלים** (never "מעבדה"); one for the
owner, **מי שפתחו את הקבוצה**; **מודל** is the plain word, and a model's
own name is never translated (it sits in `<bdi dir="ltr">`). Each kind of
work has exactly one Hebrew name (`ROUTE_NAMES` in
`src/study/lib/modelsCopy.ts`, below), the same in the kind chips, the
results' picker, "מי כותב מה" and every sheet.

| Where | Now |
|---|---|
| Back to the comparisons | → להשוואות |
| The kinds' names (`ROUTE_NAMES`) | סיכומים · שאלות תרגול · שאלות בסט חדש · נקודות שצריך לדעת · כרטיסיות · לשאול · הבדיקה של השאלות (כל שאלה נפתרת שוב בלי המפתח) · קריאת מבחן · קריאת דף תרגילים · שאלות דומות · אסוציאציות; folded: חלוקה לחלקים · הערות מהקלטה · ניסוח מחדש של שאלה · קריאת סגנון מדוגמה · בחירת הרצאה לשאלה · בדיקת אסוציאציה · בדיקת תיקון · בדיקה מול השקפים · בדיקת שאלות שנכתבו בקבוצה · קריאת מפתח של מבחן · פתרון מבחן · קריאת מפתח של דף · פתרון דף תרגילים · ציון AI בהשוואות |
| "שלי" | השוואת מודלים · איזה מודל כותב כל דבר (the owner) · השוואות לדירוג · {n} מחכות / אחת מחכה · לדרג תשובות בלי לדעת מי כתב (anyone, while runs wait) |
| The tabs and the line | השוואות · תוצאות · מי כותב מה · השוואות החודש: {p}% מהתקציב · עוד {n} היום / עוד אחת היום / אין עוד היום |
| The owner's home | עוד אין השוואות. השוואה שולחת את אותו חומר לכמה מודלים ומציגה את התשובות בלי שמות, כדי לדרג אותן בלי לדעת מי כתב. · השוואה ראשונה מומלצת · {model} מול {model} · להתחיל · השוואה חדשה · השוואות כבויות כרגע. |
| A new comparison | השוואה חדשה · מה להשוות? · על איזה חומר? · אילו מודלים? (2 עד 4) · שאלות אחרות · היום · מחיר לא נבדק · יקר · עוד {n} מודלים / פחות מודלים · אפשר להוסיף ספקים נוספים ב״מי כותב מה״. · בודקים את החומר… · להריץ (no price; under it only what blocks the run) |
| Why it cannot run | ההשוואה הזו עלולה לעלות יותר מהמותר להשוואה אחת. אפשר להוריד מודל או לבחור חומר קצר יותר. · התקציב להשוואות החודש נגמר. אפשר שוב מה-1 בחודש. · מה שנשאר בתקציב ההשוואות של החודש לא מספיק להשוואה הזו. אפשר להוריד מודל. · היום כבר היו {n} השוואות. אפשר שוב מחר. · צריך לבחור לפחות 2 מודלים. · צריך חיבור כדי להריץ השוואה. · אין עדיין שאלות בבנק עם מפתח / תיקון שהוחלט / מבחן שנבדק / דף תרגילים שנבדק |
| A run | החומר · {k} מתוך {n} תשובות מוכנות · אפשר לצאת מהמסך: ההשוואה ממשיכה גם בלי הטלפון. · לעצור את ההשוואה (confirm: תשובות שעוד נכתבות ייעצרו. · לעצור · ביטול) · ההשוואה נעצרה. · מוכנה · נקטעה באמצע · המודל סירב · לא הספיקה בזמן · משהו השתבש · לא התחילה · לנסות שוב · רק תשובה אחת הגיעה, אז אין מה להשוות. · אף תשובה לא הגיעה. |
| Blind, then names | התשובות בלי שמות. השמות והזמן יופיעו אחרי ״הצגת השמות״. · תשובה {א} · להציג את התשובה / להסתיר את התשובה · הצגת השמות · אחרי שמציגים את השמות, התוצאות נכנסות ל״תוצאות״. בסוג הזה אין דירוג של הקבוצה, אז רק הבדיקה מול המפתח קובעת. |
| The checks | {a}/{b} תואמות למפתח · שאלה נכונה אחת נפסלה / {n} שאלות נכונות נפסלו · {a}/{b} שאלות הועתקו נכון · מסכים / לא מסכים עם ההחלטה של הקבוצה · התשובה לא נקראה · שאלה אחת לא נענתה / {n} שאלות לא נענו |
| After the names | איכות מול מחיר בהשוואה הזו · איכות · מחיר · זול פי {k} / יקר פי {k} / בערך אותו מחיר / בסיס להשוואה (in words against today's model, never an amount) · {s} שניות · {n} טוקנים · הערכה גסה · לתוצאות של ״{name}״ |
| The results | של איזה סוג? · {model} זול פי {k}, והתאים למפתח ב-{a}% מתוך {n} שאלות (המודל הנוכחי: {b}%). · מדגם קטן · להשתמש בו ל״{name}״ · סירובים · נפסלו בטעות · השוואות · זמן · עדיין נבדקו מעט שאלות ({n} מתוך 20 שצריך כדי להמליץ), אז מוקדם להחליט. · עוד אין השוואות של ״{name}״. · השוואה חדשה של ״{name}״ · each card's price in words against today's model, as after the names |
| מי כותב מה | כל סוג עבודה נכתב במודל אחד. מה שלא שונה נכתב ב-Claude Opus 5.5. · ברירת מחדל · שונה ב-{date} · בדיקות ופעולות פנימיות · המעבר בין מודלים כבוי כרגע: הכול נכתב ב-Claude Opus 5.5. |
| The route sheet | מי כותב ״{name}״ · each choice in words against today's model (זול פי {k} / יקר פי {k} / בערך אותו מחיר / בסיס להשוואה, · הערכה גסה) · ״{name}״: מעכשיו ב-{model}. אפשר לחזור לברירת המחדל מכאן בכל רגע. · מ-{date} המחיר של {model} עולה פי {k} / יורד פי {k}. · הרצאות שנכתבות עכשיו ימשיכו במודל הקודם עד שהכתיבה תסתיים. · {model} יקר בערך פי {k} מהמודל הנוכחי. להחליף בכל זאת? · להחליף / להחליף בכל זאת · ביטול · לחזור לברירת המחדל · המודל של ״{name}״ הוחלף. · ״{name}״ חוזר ל-Claude Opus 5.5. |
| Providers | ספקים · כרגע רק Claude · מוגדר · אין מפתח ב-Vercel · מאושר · רק טקסט · לאשר שליחה · לבטל את האישור · המחירים נבדקו ב-{date} · המחירים עוד לא נבדקו מול הדף של הספק · המחיר נבדק לפני יותר מ-45 יום · לאשר שליחה ל-{provider}? · מה יישלח: כל החומר · הרצאות עם תמונות, מבחנים ודפים שהועלו, ונוסח שחברי הקבוצה כתבו / רק טקסט · טקסט מההרצאות בלבד: בלי תמונות, בלי מבחנים ודפים שהועלו ובלי נוסח של חברי הקבוצה. מתאים רק לנקודות שצריך לדעת, להערות מהקלטה ולציון AI בהשוואות · בהשוואות, ובכל פעולה שתועבר ל-{provider}, יישלחו לשם חומרים מההרצאות (גם תמונות), מבחנים ודפים שהועלו, ונוסח שחברי הקבוצה כתבו, בלי שמות של חברי הקבוצה. (scope text: …יישלח לשם רק טקסט מההרצאות, בלי תמונות, בלי מבחנים ודפים שהועלו ובלי נוסח שחברי הקבוצה כתבו, ובלי שמות של חברי הקבוצה.) · לאשר · the key sheet (WP9): the provider's limit first (אצל OpenAI: קרדיט מראש של $5, והטעינה האוטומטית כבויה (Settings ← Billing). / אצל Google: מפתח מפרויקט שהחיוב (Billing) פעיל בו… ומכסה יומית נמוכה של בקשות ב-Google Cloud (Quotas)… / אצל OpenRouter: קרדיט מראש של $5, הטעינה האוטומטית כבויה, ובהגדרות חסימה של ספקים ששומרים את המידע או מתאמנים עליו ושל ספקים שנמצאים בסין.), then ב-Vercel, Settings ← Environment Variables, משתנה בשם {ENV}, בסביבת Production בלבד. … הערך לא מוצג ולא מוזן באפליקציה. · המחירים של המודלים שלו עוד לא נבדקו מול הדף של הספק: בהשוואות הם מוערכים פי 1.5, ואי אפשר להעביר אליהם סוג עבודה עד שהם נבדקים. · C43 (WP10), under a model only its maker serves from China, in a new comparison: הבקשות למודל הזה מעובדות בסין ({host}). |
| The reviews' fixes (27 Nov 2026) | the route sheet's provider line: …והקבוצה תראה את זה ב״עזרה״, בשורה האחרונה. · the toast after להחליף or לחזור לברירת המחדל: ביטול (back to the model the kind had) · a model production cannot take, on its results card instead of להשתמש בו: המחיר עוד לא נבדק, אז אי אפשר להעביר אליו עבודה / אי אפשר להעביר אליו את סוג העבודה הזה · a provider's group: {Provider} · {n} מודלים, מחיר לא נבדק once on the group · a run with no answer yet: בדרך כלל זה לוקח עד שתיים-שלוש דקות. · an answer-key answer in words: שאלה {n}: תשובה {k} / תשובות {list} / בלי תשובה · המודל סימן שהשאלה לא חד-משמעית · התיקון תואם / לא תואם את השקפים · {no}. {question} · {n} אפשרויות; its JSON under התשובה כפי שהגיעה (JSON) · the switcher's names: תשובה {א} · דורגה / עוד לא דורגה · a long answer side by side: תשובה ארוכה. אפשר לגלול בתוכה. · a member's run chips: דורגה / דולגה (the list's header stays דורגו) · a rated card: {x}/5 · {n} השוואות |
| A member | השוואות לדירוג · אין כרגע השוואות לדירוג. · לדרג · דורגו · דולגו |
| A new comparison, the kinds rated by people (WP8) | נבדק מול מפתח · הקבוצה מדרגת · את הסיכומים מדרגים רק מי שפתחו את הקבוצה. · השאלה (עד 500 תווים) · אותה שאלה תישלח לכל המודלים, בלי השאלות הקודמות של הקבוצה ובלי התיקונים. · צריך לכתוב שאלה. · עוד אפשרויות · גם ציון של AI · מודל נוסף בודק כל תשובה. הציון שלו מסומן ״ציון AI״ ונשמר בנפרד מהדירוג של הקבוצה. · אין עדיין הרצאה עם סיכום |
| How a run's request differs | בהשוואה הזו כל מודל כתב פחות פריטים מבדרך כלל, כדי שהדירוג יהיה קצר. · בהשוואה הזו אורך התשובה הוגבל, ולכן סיכום ארוך עלול להיקטע באמצע. · בהשוואה הזו המודלים לא קיבלו את השאלות הקודמות של הקבוצה ואת התיקונים. |
| The blind rating | התשובות בלי שמות. השמות והזמן יופיעו אחרי הדירוג. · the switcher התשובות (buttons, `aria-pressed`; ✓ דורגה) · כמה טובה תשובה {א}? · 1 · לא שמיש / 2 · חלש / 3 · סביר / 4 · טוב / 5 · מצוין · יש כאן טעות עובדתית · מה לא נכון? (לא חובה) · דירוג מפורט (the owner): דיוק: אין טעות מול השקפים / עברית: ברורה וטבעית / מבנה: אורך, סדר, הפניות לשקפים · לתשובה {ב} › · לבחירה האחרונה › · איזו תשובה הכי טובה? · תשובה {א} · אין הבדל · שמירה והצגת השמות · חסר דירוג לתשובה {ב} · צריך לבחור איזו תשובה הכי טובה, או ״אין הבדל״. · לדלג על ההשוואה הזו (confirm: השמות יוצגו, והדירוג בהשוואה הזו לא ייספר. · לדלג · ביטול) · אין חיבור. הדירוג יישמר כשהחיבור יחזור. · הדירוג נשמר. · התשובה הנכונה · דגל אדום · צד א · צד ב |
| The rated kinds' checks | {a}/{b} שאלות / נקודות / כרטיסיות עברו בדיקה · הבדיקה ענתה כמו המפתח בכל השאלות · הבדיקה ענתה אחרת בשאלה אחת / ב-{n} שאלות · הבדיקה בתשלום עוד לא רצה · הבדיקה בתשלום רצה עכשיו · הפניה אחת לשקפים / {n} הפניות לשקפים · בלי הפניות לשקפים · הפניה לשקף שאין · {a}/{b} מספרים מהשקפים · דגל אדום אחד / {n} דגלים אדומים |
| After the reveal, a rated kind | הדירוג שלי {x} · הקבוצה {y} (דירוג אחד / {n} דירגו) · עוד אין דירוגים של הקבוצה · סימון אחד של טעות / {n} סימנו טעות · ציון AI: {z}/5 · ה-AI מצא טעות אחת / {n} טעויות · הבחירה שלי: תשובה {א} / אין הבדל · ההשוואה הזו דולגה: הדירוג בה לא נספר. ("שלי", first person, as "שליחה לעצמי"; never "שלך" or "בחרת") |
| The owner's steps after a run | לשלוח לקבוצה לדירוג (the sheet: יש השוואה חדשה לדירוג בתמצית (בערך 2 דקות): {link} · לשלוח בוואטסאפ · לשתף בדרך אחרת · להעתיק את ההודעה · ההודעה הועתקה. אפשר להדביק בוואטסאפ של הקבוצה. · גם בלי ההודעה, מי שבקבוצה רואים את ההשוואה בפעמון וב״שלי״ ← ״השוואות לדירוג״.) · הבדיקה בתשלום (פתרון השאלות בלי המפתח) עוד לא רצה בחלק מהתשובות. · לבדוק עכשיו · בודקים… |
| Help | the row השוואת מודלים (`MODELS_HELP`, helpCopy.ts) and, in the footer, the line on the companies the material is sent to (OD21, `providersLine`): החומר של הקבוצה נשלח לכתיבה ל-Anthropic (Claude)[ ו-{routed}][, ובהשוואת מודלים גם ל-{approved}]. אף אחד מהם לא מקבל שמות של חברי הקבוצה. (Anthropic alone: …ל-Anthropic (Claude), בלי שמות של חברי הקבוצה.) (Never "לאן החומר הולך": the privacy note Yoad removed on 19 Nov stays removed.) |
| The notice (R's `lab_new`) | השוואה חדשה לדירוג / {n} השוואות מחכות לדירוג · לדרג תשובות בלי לדעת מי כתב (the inbox; never a model's name) |
| Refusals (`MODELS_FAIL`) | as in `modelsCopy.ts`: צריך לבחור 2 עד 4 מודלים שונים. · המכסה היומית של השוואות נגמרה. אפשר שוב מחר. · ההשוואה הזו כבר נעצרה. · המחיר של המודל הזה עוד לא נבדק מול הספק, ולכן אי אפשר להעביר אליו עבודה. · … (every code section Y and the op raise) |

**Copy that named Claude as the writer (WP9).** Once a kind may be written
by another provider's model, member copy names no model as the writer:

| Where | Was | Now |
|---|---|---|
| The bank's review (`PracticeBank`, every flag set) | בבדיקה, Claude ענה אחרת מהמפתח. | הבדיקה ענתה אחרת מהמפתח. (as practice sets already said) |
| A thread's attached answer (`Together`) | מצורף: הניסיון של Claude לענות | מצורף: התשובה שנכתבה ב״לשאול״ |
| A paragraph's history (`EditPanel`) | הנוסח המקורי (Claude) | הנוסח המקורי של הסיכום |
| Help, a member's own question | …Claude בודק אותה מול השקפים בלי לשנות אותה… | …היא נבדקת מול השקפים בלי שינוי… |
| Help, "לשאול" | …ואת התשובה של Claude רק כפי שנכתבה. | …ואת התשובה שנכתבה רק כפי שנכתבה. |
| Help, the budget | תקרה חודשית לשימוש ב-Claude | תקרה חודשית לכתיבה |

Kept on purpose: failText's "Claude עמוס" (the writer's own overload errors
come from Anthropic's API only) and the wall's "טיוטה של Claude" chip.

`src/study/lib/models.test.ts` and `modelsCopy.test.ts` pin them (impersonal,
never "מעבדה", no model's name in a refusal, one name a kind);
`e2e/study/models.cjs` and `models-rate.cjs` assert them on screen.

### What the check answered (docs/study/practice.md, section D 3)

Under a draft the bank's check failed, closed until tapped, so the key stays
out of sight until someone asks for it (`PracticeBank`'s `CheckWhy`,
`src/study/lib/checkDetail.ts`):

| Where | Now |
|---|---|
| The fold's title | מה הבדיקה ענתה ולמה |
| A one-answer question | הבדיקה בחרה: א. … · התשובה במפתח: ב. … (a tap question: מספר 3; no choice: אף תשובה) |
| A true/false statement given otherwise | הבדיקה: נכון. במפתח: לא נכון. (not marked: לא סימנה) |
| A match given otherwise | הבדיקה: … במפתח: … (not matched: לא התאימה) |
| An order given otherwise | הסדר של הבדיקה · הסדר במפתח |
| The question refers to what it does not show | חסר בשאלה: היא מפנה למשהו שלא מופיע בה, כמו מטופל, טבלה, איור או שקף. |
| The key, and another defensible answer | עוד תשובה: הבדיקה בחרה בתשובה שבמפתח, אבל לפי השקפים גם תשובה אחרת נכונה. |
| More than one answer (a set question, or another choice) | עוד תשובה: לפי הבדיקה, השקפים תומכים ביותר מתשובה אחת. |
| The check's own sentence | למה: … (one sentence with its slide tag, written by the check) |
| Loading, failing, nothing to add | טוען… · לא הצלחנו לטעון. כדאי לסגור ולפתוח שוב. · אין עוד פירוט לשאלה הזו. |

`src/study/lib/checkDetail.test.ts` pins them; `e2e/study/sets.cjs` opens the fold
("sets-14b-check-why"). The check's slide tag reads "שקף N" there, as the
draft's own tag does with practice sets (`richText`'s `tagWord`).

### Kept, on purpose

- **״על בטוח״, ״נראה לי״, ״ניחוש״** (how sure an answer is): plain Hebrew, and Yoad's own
  word for it.
- **״כולנו נגד המבחן״ and ״מירוץ״** (the quiz's modes): Yoad's decision 2
  named them, `npm run test:bundle` holds them, and both are what a student
  would say.
- **״קיר האסוציאציות״, ״סצנה הזויה״** (the wall and its third mnemonic
  technique): a mnemonic technique, not a metaphor for an app mechanic; the
  SQL checks the technique's name in stored rows.
- **״עברנו״, ״ניצחון״, ״שיא״**: the quiz's own plain words.
- **״טוען…״**: the one loading word, on every screen; with an object it is
  plural (״טוענים את הטעויות שלך…״).
- **״בלמידה״** (cards still in their learning steps): students know it from
  Anki, and ״בדרך״ does not work as a chip or a count.
- **״נשארו היום 18״** (the ask counter): natural as a counter; only as a noun
  inside a sentence is it ״המכסה היומית״.
- **״מכוסה״** (״67% מההרצאה מכוסה בבנק״): it agrees with ״מההרצאה״, as the
  sets glossary writes, not ״מכוסים״.
- **״מחר״ and ״בעוד יומיים״** (an exam 1 and 2 days out), then ״בעוד {n} ימים״:
  ״בעוד 1 ימים״ is not Hebrew.
- **״מאתמול״, ״מלפני יומיים״**, then ״מלפני {d} ימים״ (a set to solve again):
  each says the real day.
- **״קראת אתמול״, ״קראת לפני יומיים״**, then ״קראת לפני {d} ימים״ (a review
  row's chip, slice 2): the same rule, not ״קראת לפני 2 ימים״. ״קראת״ is the
  second person's past, as the shipped ״טעית לפני 3 ימים״, and reads the same
  for everyone.
- **״קראת את ״…״, וענית רק על {n} שאלות ממנה.״** (1 to 4 answers since
  reading): ״ועוד לא ענית״ would be false.
- **״יצירת שאלות כבויה כרגע. אפשר לתרגל שאלות שכבר יש, בחינם.״** (the switch):
  its own line, since a switch is not "until the end of the month" as the
  paused line says.

### The home screen (docs/study/install.md)

- **״להוסיף למסך הבית״** is the act everywhere (the row in ״שלי״, the guide's
  step, help); **״התקנה״** only on the button that opens the browser's own
  install dialog (Android, computers). Never ״להוריד את האפליקציה״: nothing
  is downloaded from a store.
- **״האייקון״** is the home-screen app; **״כניסה עם הקוד האישי״** is named
  exactly as the join screen shows it.
- The phones' own menu words (״שיתוף״, ״הוספה למסך הבית״, ״הוספה״, ״התקנת
  אפליקציה״…) are in one block, `OS` in `src/study/lib/installCopy.ts`, until
  Hebrew screenshots confirm them.

### No connection, and screens that did not load (docs/study/ux-p1.md)

- One pattern, as everywhere: what did not load, then ״כדאי לבדוק את החיבור
  ולנסות שוב.״, then the button **״לנסות שוב״**. The group at startup:
  **״אין חיבור כרגע. כדאי לבדוק את החיבור ולנסות שוב.״** (failText's
  `network`) with **״הקבוצה תיפתח מעצמה כשהחיבור יחזור.״**; a screen:
  **״המסך לא נטען. כדאי לבדוק את החיבור ולנסות שוב.״**, and, still offline,
  **״עדיין אין חיבור. ננסה שוב כשהחיבור יחזור.״** A screen whose own code
  threw while online is not a connection problem:
  **״משהו השתבש במסך הזה. אפשר לנסות שוב.״**
- Offline, one line at the top: **״אין חיבור. מה שכבר נטען נשאר כאן.״**
- A lecture whose writing stopped, by its title: **״חלק אחד לא נכתב.״** /
  **״N חלקים לא נכתבו.״** / **״הכתיבה נעצרה.״**, with the footer's own
  button words (״המשך כתיבה״).
- A failed exam: its failure line, then **״להעלות מבחן מחדש״** (a new
  upload; nothing is read again for money).

### Wide screens (docs/study/ux-p2.md)

- Under a practice session's options, only with a mouse: **״במקלדת: 1–4
  לבחירה · Enter לבדיקה (אחרי ״כמה בטוחים?״)״** (the number is the options' count; the digits and
  "Enter" as keys, left to right). Nothing else is new: the rail's tabs keep
  their words, and the reader's contents column has no title of its own
  (its label is ״תוכן העניינים״, as before).

### Polish (docs/study/ux-p3.md)

- Join, when the server is not set up for joining (anonymous sign-ins off,
  or the SQL not run): **״ההצטרפות לא זמינה כרגע. אפשר לנסות שוב בעוד כמה
  דקות.״** The cause goes to the console for whoever runs the server; no
  setting's name on the member's screen.
- An exam with pages that were not read, at the top of its summary:
  **״חלק אחד לא נקרא, אז חסרות כאן שאלות.״** /
  **״N חלקים לא נקראו, אז חסרות כאן שאלות.״**, with **״לנסות שוב״**
  (the same paid re-read as the row's, its cost line kept under the rows).
- A simulation's result: the questions left with no pick have their own
  list, **״בלי תשובה (N)״**, after **״הטעויות (N)״** (wrong picks only).
- A live quiz's end: the footer's way out is **״חזרה ליחד״**, as the top bar's
  and the challenge's (was ״חזרה לספרייה״).
- The library: a stuck lecture's card has the chip-link **״המשך כתיבה״**
  (to the lecture, where the button is).
- A picture in the summary is a button: its name **״הגדלה: שקף N״** (it
  opens the slide's sheet).

### הדוקטור (docs/study/doctor.md; `VITE_STUDY_DOCTOR`, section DR)

One name, **הדוקטור** (masculine, as in Yoad's ״הדוקטור חוזר מחר״), with the
sparkle drawn in `Icon` (never an emoji). Its modes are **תרגול**, **הסבר**
and **העמקה**, its levels **בסיס**, **רגיל** and **מעמיק**. Inside the chat
only its own answers say ״אני״ (written by the model, with ״לא מהשקפים״ on
whatever goes beyond the slides); every button, chip, line, sheet and
refusal around them is impersonal, as everywhere. No price anywhere: the
day's line counts messages, and the budget's refusals only say when the
doctor is back. The words live in `src/study/lib/doctorCopy.ts` (lazy, never
in the entry chunk), pinned by `src/study/lib/doctor.test.ts`, which also
checks that each one is on this page.

| Where | Now |
|---|---|
| The button on every screen, and in place of ״לשאול״ (the lecture's chip, the paragraph's action, the summary's action list) | הדוקטור |
| The library's ask bar, its last row | הדוקטור: ״{the text}״ |
| The course page | הדוקטור על כל הקורס (disabled until there is a summary, under it the line the ask button had: אפשר לשאול כשיהיה סיכום ראשון.) |
| After an answer that was not right (a practice session, a set, היום's session) and on a simulation's result | לדבר על זה |
| The round's mistakes (״הטעויות בסבב״, also ״הטעויות שלי״) | לעבור עליהן עם הדוקטור |
| ״יחד״ | השיחות שלי עם הדוקטור · גלויות רק לך |
| The chat's header | ״הדוקטור״, or the chat's title (its first message) · השיחות שלי (a button with its words, opens the chats) · שיחה חדשה (the pen's label, once the chat has messages) |
| How the doctor answers (the pill over the composer, and its sheet) | איך לענות: {mode} (the pill's label: אוטומטי, or אוטומטי · {mode} while typing, or הסבר · העמקה · תרגול) · איך הדוקטור עונה (the sheet) · מצב השיחה: אוטומטי · הסבר · העמקה · תרגול · הדוקטור בוחר לכל הודעה הסבר, העמקה או תרגול, לפי מה שכתוב בה. (אוטומטי) · פשוט וצעד אחר צעד, מתוך השקפים. (הסבר) · מנגנונים, קשרים ומשמעות קלינית, גם מעבר לשקפים. (העמקה) · שאלה אחת בכל פעם, עם רמז כשצריך. (תרגול) · רמה: בסיס · רגיל · מעמיק · אפשר להחליף בכל רגע, באותה שיחה. · מה הדוקטור זוכר · beside the pill, what is not as usual: רמה: {level} · תשובות קצרות · תשובות מפורטות · מונחים גם בעברית |
| The answers' settings (the same sheet, under the mode; kept on the device, lib/doctorStyle.ts) | the parts' headings: מצב · התשובות · תצוגה · אורך: קצר · רגיל · מפורט · מונחים: כמו בשקפים · גם בעברית (under it, the one picked: המונחים כמו שהם כתובים בשקפים. / המונח מהשקפים, ובפעם הראשונה גם השם שלו בעברית.) · נקודה למבחן (a switch; under it: משפט אחד מהחומר שכדאי לזכור למבחן, כשיש כזה.) · שאלת בדיקה בסוף (under it: שאלה קצרה בסוף ההסבר, כדי לבדוק שהעיקר ברור.) · גודל הטקסט: קטן · רגיל · גדול · הצעות להמשך (under it: שאלות המשך שהדוקטור מציע אחרי כל תשובה.) · ההגדרות נשמרות במכשיר הזה. · לחזור להגדרות הרגילות (when one is not as usual; its toast: ההגדרות חזרו לרגילות.) |
| Where the mode changes in a chat | עוברים להסבר · עוברים להעמקה · עוברים לתרגול (a line before the message that changed it) · each answer's tag beside ״הדוקטור״: הסבר · העמקה · תרגול |
| What the chat is about | מתוך: · בלי חומר מסוים · להוסיף חומר · להסיר: {chip} (the ✕'s label) |
| Before the first message | שואלים, מעמיקים ומתרגלים, באותה שיחה. · under it, in אוטומטי: הדוקטור מתאים כל תשובה למה שכותבים: הסבר, העמקה או תרגול. אפשר גם לבחור מצב קבוע, למטה. · in a mode picked: שאלה אחת בכל פעם, מהבנק של הקבוצה או חדשה מהחומר. אפשר לבקש רמז לפני שעונים. (תרגול) · שואלים כל דבר על החומר. התשובות מפנות לשקפים, ומה שלא מהשקפים מסומן. (הסבר) · מעבר לשקפים: מנגנונים, קשרים בין נושאים ומשמעות קלינית. כל מה שלא מהשקפים מסומן. (העמקה) · אפשר להתחיל מכאן (the starters' group; each starter is what the member sends, in its mode): להסביר את העיקר בקצרה (הסבר) · מה חשוב להבין כאן לעומק? (העמקה) · לבחון אותי על זה (תרגול) · when the chat is about something more specific, its own three (the most specific chip decides, lib/doctorMode.ts startersFor): a paragraph: להסביר את הפסקה בפשטות · מה עומד מאחורי הפסקה לעומק? · לבחון אותי על הפסקה · a slide: להסביר את השקף בפשטות · איך השקף קשור לשאר ההרצאה? · לבחון אותי על השקף · a question (also an exam's one question): להסביר את השאלה בפשטות · מה עומד מאחורי השאלה לעומק? · לבחון אותי על השאלה · questions: להסביר את השאלות בפשטות · מה הקשר בין השאלות? · לבחון אותי על השאלות · the mistakes: להסביר את הטעויות שלי בפשטות · מה הקשר בין הטעויות שלי? · לבחון אותי על הטעויות שלי · a set: לסכם את הנושאים בסט בקצרה · מה הקשר בין הנושאים בסט? · לבחון אותי על שאלות מהסט · an exam: לסכם את הנושאים במבחן בקצרה · מה הקשר בין הנושאים במבחן? · לבחון אותי על שאלות מהמבחן · a course's topic: לסכם את הנושא בקצרה · מה הקשר בין ההרצאות בנושא? · לבחון אותי על הנושא · with nothing picked to talk about: כדי שהתשובות יפנו לשקפים, כדאי להוסיף חומר: הרצאה, נושא או שאלות. · שיחות אחרונות (the last 3, pinned first) · לכל השיחות · השיחה גלויה רק לך. היא נשמרת 30 יום מההודעה האחרונה, אלא אם מצמידים אותה. |
| The composer | הודעה לדוקטור (its label) · placeholders: לשאול, להעמיק או לתרגל (אוטומטי) · לענות, לבקש רמז או לשאול (תרגול) · לשאול את הדוקטור (הסבר) · לשאול לעומק (העמקה) · לשלוח · לעצור · אין חיבור. ההודעה לא נשלחה. |
| While it writes | הדוקטור כותב… · טוען… |
| The day's line (never money) | נשארו היום {n} הודעות · נשארה היום הודעה אחת · ההודעות של היום נגמרו. הדוקטור חוזר מחר. |
| An answer | מקורות (an answer about several lectures: הרצאה {n} · ש׳ {slide}) · the boxes its settings ask for (the doctor's own words): למבחן: · לבדיקה: · העתקה · התשובה הועתקה. · under the last answer also: תשובה אחרת (sends: לענות שוב, בדרך אחרת, in that answer's mode) · עוד (opens עוד על התשובה: בדרך אחרת: להסביר שוב בפשטות · לסכם בקצרה, בנקודות · לסדר את זה בטבלה · להרחיב לעומק · לתת דוגמה קלינית · לבחון אותי על זה; השיחה: לסכם את השיחה עד כאן · להעתיק את כל השיחה, its toast: השיחה הועתקה.; the copied text: its title, or שיחה עם הדוקטור, then each message under ההודעה שלי: or הדוקטור · {mode}:) · התשובה נעצרה כאן. (after לעצור, the part written stays) · התשובה נעצרה באמצע. אפשר לשאול שוב. · התשובה ארוכה מדי ונקטעה. אפשר לבקש אותה בקצרה. |
| Under the last answer | 2-3 follow-ups the doctor suggests (their group: להמשיך; each with a dot in the colour of the mode it will be answered in; none when ״הצעות להמשך״ is off) · while the chat practices: תשובות נכונות בשיחה: {right} מתוך {all} · scrolled up: לסוף השיחה (a round button over the composer) · שאלה הבאה (after a question) · לבחון אותי על זה (after any other answer) · נראה לי שזה לא נכון (on a bank question it opens ״מה לא בסדר בשאלה?״, with its toasts: נשלח לקבוצה. · השאלה הוסתרה אצלך.) |
| A question in תרגול | התשובות (the options' group) · לבדוק · רמז · ✓ נכון · ✗ טעות · התשובה הנכונה: {letter} · הבחירה שלי · לדבר על זה · שאלה חדשה מהחומר · לא נשמרת בבנק (a quick one, never saved to the bank) |
| What the member's side says for an act | שאלה הבאה · רמז · לדבר על השאלה: {stem} (at most 120 characters, else ״…״) · לדבר על השאלה · נראה לי שזה לא נכון |
| The chats (the head's ״השיחות שלי״, ״לכל השיחות״, ״יחד״'s row) | השיחות שלי עם הדוקטור · גלויות רק לך · each row: its title, then its mode · when · מוצמדת · עוד אין שיחות. שיחה חדשה נפתחת מכל מסך, בכפתור ״הדוקטור״. · שיחה שלא מצמידים נמחקת 30 יום אחרי ההודעה האחרונה. · השיחות לא נטענו. כדאי לבדוק את החיבור ולנסות שוב. · שיחה בלי כותרת · להצמיד · לבטל הצמדה · מוצמדת · למחוק · למחוק את השיחה? אי אפשר לשחזר אותה. · למחוק את השיחה · לא למחוק · השיחה נמחקה. · שיחה חדשה · the groups: מוצמדות · היום · השבוע · קודם · with more than 3 chats: לחפש בשיחות · לפי מצב (the filter's group: הכול · הסבר · העמקה · תרגול) · אין שיחות שמתאימות לחיפוש. |
| The memory | מה הדוקטור זוכר · מה שהדוקטור לוקח בחשבון בשיחות שלך, ומאיפה. גלוי רק לך. · זיכרון פעיל · הזיכרון כבוי: הדוקטור לא מקבל שום דבר מהרשימה הזו. · עוד אין כאן כלום. · הרשימה לא נטענה. כדאי לבדוק את החיבור ולנסות שוב. · its items: מצב: {mode} · רמה: {level} · נושא שכדאי לחזק: {topic} · המבחן: {d}.{m}.{yyyy} · their sources: נבחר בשיחה · מהתרגול · מהתוכנית · למחוק · למחוק הכול · הרשימה נמחקה. |
| The picker (״+״, or ״#״ in an empty composer) | על מה לדבר? · לחפש הרצאה, נושא או שאלה · הכול · הרצאות · נושאים · שאלות · קבצים · אין כאן עדיין מה לבחור. · אפשר עד 4 בבת אחת. כדי להוסיף, מסירים אחד. · הרשימה לא נטענה. כדאי לבדוק את החיבור ולנסות שוב. · its rows: הטעויות שלי (under it: שאלה אחת / {n} שאלות) · a lecture (its course under it) · נושא בקורס: {course} (under it: עד 12 פסקאות מהסיכומים, לפי השאלה) · a question's first words (טעית בה / ענית עליה) · a set (סט) · an exam or a sheet (מבחן / דף תרגול) |
| A chip, until the first answer names it | {lecture} (or ההרצאה) · פסקה · {lecture} · {lecture} · שקף {n} · הקורס: {course} · נושא: {question} · שאלה: {first words} · שאלה אחת / {n} שאלות · {set} (or סט) · {exam} (or מבחן), {exam} · שאלה {no} · הטעויות שלי |
| A chip, as the server names it (the stream's ctx line) | {lecture} · פסקה: {heading} · {lecture} · שקף {n} · נושא: {question} · שאלה: {first words} · שאלה אחת / {n} שאלות · {set} · {exam} · שאלה {no} · הטעויות שלי · {n} שאלות |
| Refusals (`DOCTOR_FAIL`; the rest as ״לשאול״'s) | הדוקטור חוזר מחר. (40 a day) · הדוקטור חוזר בחודש הבא. (the chat's monthly line, or the budget) · הדוקטור לא זמין כרגע. · משהו ממה שנבחר לשיחה כבר לא נמצא. אפשר להסיר אותו ולנסות שוב. · קודם עונים על השאלה, ואז אפשר לדבר עליה. · אין כאן עדיין חומר לשאלות. אפשר לבחור הרצאה עם סיכום דרך ״+״. · השיחה לא נפתחה. אפשר לנסות שוב. · השאלה לא יצאה כמו שצריך. אפשר לבקש שאלה אחרת. · השאלה נקטעה באמצע. אפשר לבקש שאלה אחרת. · השיחה הזו כבר לא נמצאת. אולי נמחקה. · ההודעה הזו כבר לא נמצאת. כדאי לרענן. · משהו השתבש בבקשה. כדאי לרענן ולנסות שוב. · אין חיבור כרגע. כדאי לבדוק את החיבור ולנסות שוב. |

Kept on purpose: ״לשאול״ and everything of it where the flag is off, and
on its own screen (`?v=ask`), which old links still open.

### The server PDF (docs/study/pdf.md; W3, on unless `VITE_STUDY_PDF=0`)

No new words: the share sheet's PDF rows were written with the design
(§1.B) and are now seen in every build. The one line added is
`FALLBACK.pdf`, the same words as ״pdf:pdf״, for an answer that is not the
function's own (a timeout).

| Where | Words |
|---|---|
| The sheet's rows | שיתוף הסיכום · קישור לסיכום · נפתח רק לחברי הקבוצה. · קובץ PDF · עם מספרי עמודים, עמוד שער ותוכן עניינים, לשליחה בוואטסאפ. · הדפסה מהמכשיר · ישר מהדפדפן. באייפון בלי מספרי עמודים. · לכלול את ההערות מההקלטה |
| Before every part is written | ממתין · ה-PDF יהיה זמין כשכל החלקים ייכתבו. · ההדפסה תהיה זמינה כשכל החלקים ייכתבו. |
| While it is made, then ready | מכינים PDF… (עד חצי דקה) · מכינים (chip) · ה-PDF מוכן: {n} עמודים · ✓ מוכן · שליחה · שמירה · הקובץ נשמר. |
| The sheet's foot | קובץ PDF שנשלח יוצא מהאפליקציה, וכל מי שמקבלים אותו יכולים לקרוא אותו. |
| Refusals (`failText(code, "pdf")`) | אפשר ליצור עד 10 קובצי PDF ביום. אפשר להדפיס מהמכשיר. · הסיכום ארוך מדי לקובץ אחד. אפשר להדפיס מהמכשיר. · לא הצלחנו להכין PDF. אפשר לנסות שוב, או להשתמש בהדפסה מהמכשיר. (the render failed, the renderer was busy, or a timeout) · ההרצאה הזו נמחקה או לא נמצאה. אפשר לבדוק ב״נמחקו לאחרונה״. |
| In the file | the title page as PrintDoc lays it out; the running header ״{title} · תמצית״ and ״עמוד {i} מתוך {n}״ from page 2; the file's name ״{title}.pdf״ (״סיכום.pdf״ without a title) |

### How a summary is written, its size and its versions (docs/study/summaries.md; section SM)

The choices name what changes and never promise more than the writer does:
״בערך״ for the words, ״כ-״ for pages and minutes. A version is a ״נוסח״
throughout, the group's text ״הסיכום של הקבוצה״. The words live in
`src/study/components/StylePicker.tsx`, `VersionView.tsx`,
`src/study/lib/versions.ts`, `versionsCopy.ts` and
`shared/study/summarySize.ts` (all outside the entry chunk but the size line's).

| Where | Words |
|---|---|
| The choice (the upload, the batch's card ״לפני ההעלאה״, the version sheet) | איך לכתוב את הסיכום (איך לכתוב את הסיכומים in a batch; באיזה אורך לכתוב, then נוסח חדש, in the sheet) · תמציתי · רגיל · מפורט · של הקבוצה (beside the group's length, in the sheet) · under the length picked: כל העובדות מהשקפים, במשפטים קצרים. בערך שליש פחות מילים. (תמציתי) · כמו שהסיכומים נכתבים תמיד. (רגיל) · כל מנגנון מוסבר צעד אחר צעד. בערך 40% יותר מילים. (מפורט), then its size once the slides are known: כ-{n} עמודים · זמן קריאה כ-{m} דקות. · עוד אפשרויות (· נבחרו when one is on and they are folded) · תיבות ״הרחבה״: ידע שלא נאמר בהרצאה, בתיבה נפרדת. בלי התיבות, הסיכום נשאר רק עם מה שבשקפים. · מונחים גם בעברית: המונח העברי בסוגריים, בפעם הראשונה שמונח באנגלית מופיע. · דגש למבחן: בסוף כל חלק, תיבה ״למבחן״ עם מה שהכי סביר שיישאל. · איפוס האפשרויות |
| The size line (under the title, once every part is written; also without SM) | כ-{n} עמודים · זמן קריאה כ-{m} דקות (the minutes: כדקה · כ-{m} דקות · כשעה, כשעתיים or כ-{h} שעות, then ו-{m} דקות in fives when not round) · beside it, when the summary is not written the usual way: {length} · בלי הרחבות · מונחים בעברית · דגש למבחן (the parts that apply) |
| ״באורך אחר״ (the row under the title) | באורך אחר · באורך אחר · {n} · נכתב עכשיו (the dot's label) |
| Its sheet | לכתוב באורך אחר · נוסח נוסף של הסיכום, באורך או באפשרויות אחרות. הוא נשמר ליד הסיכום של הקבוצה ולא במקומו: ההערות, השאלות והתיקונים נשארים על הסיכום של הקבוצה. · הנוסחים של ההרצאה (the list's label) · a row: נוסח {name} · לבקשת {member} · מוכן לקריאה · נכתבו {r} מתוך {n} חלקים · בכתיבה, חלק אחרי חלק · נעצר: נכתבו {r} מתוך {n} חלקים · נעצר לפני שנכתב · לקריאה · להמשיך · למחוק (its question: למחוק את הנוסח ״{name}״? הסיכום של הקבוצה לא משתנה.) · כך כתוב הסיכום של הקבוצה. אפשר לבחור אורך או אפשרות אחרת. · הנוסח הזה כבר קיים ברשימה למעלה. · לכתוב נוסח {length} · שולחים… · הנוסח נכתב באותה דרך של הסיכום, עם התיקונים של הקבוצה, ונכנס לתקציב החודשי כמו סיכום. אפשר לסגור את האפליקציה בינתיים. · יש כבר 3 נוסחים להרצאה הזו. כדי לבקש נוסח אחר, צריך קודם למחוק אחד מהם. |
| Its toasts | הנוסח נכתב עכשיו, חלק אחרי חלק. · הנוסח ממשיך להיכתב. · הנוסח נמחק. |
| Refusals (`versionFail`) | הסיכום של הקבוצה כבר כתוב כך. אפשר לבחור אורך או אפשרות אחרת. · אפשר לבקש נוסח אחר כשכל חלקי הסיכום מוכנים. · יש כבר 3 נוסחים להרצאה הזו. כדי לבקש עוד, צריך קודם למחוק אחד מהם. · כתיבת הנוסחים לא זמינה כרגע. כדאי לנסות שוב מאוחר יותר. · ההרצאה נמחקה. · חלק מהנוסח נכתב ממש עכשיו. אפשר למחוק אותו בעוד כמה דקות. · רק מי שביקש את הנוסח יכול למחוק אותו. · זה לא הצליח. כדאי לפתוח את ההרצאה מחדש ולנסות שוב. · זה לא הצליח. כדאי לבדוק את החיבור ולנסות שוב. |
| A version (read only) | נוסח {name}, לבקשת {member}. לקריאה בלבד: ההערות, השאלות והתיקונים של הקבוצה נמצאים בסיכום של הקבוצה. · נוסחים (the switch's label) · לסיכום של הקבוצה · שיתוף · בתור · בכתיבה · נעצר · חלק מהנוסח לא נכתב. אפשר להמשיך אותו מ״באורך אחר״ שבסיכום של הקבוצה. · הנוסח הזה נמחק. · הנוסח לא נטען. כדאי לבדוק את החיבור ולנסות שוב. · טוען… |
| Sharing a version | שיתוף הנוסח · קישור לנוסח · the link's text: {title} (נוסח {name}): {link} · in the PDF, under the title: נוסח {name} · the file: {title} - נוסח {name}.pdf · the rest as the summary's sheet |

### The group's chat (docs/study/group-chat.md; `VITE_STUDY_GROUP_CHAT`, section GC)

Everything here is seen by the whole group, so every line says so where it
matters (״גלוי לכל הקבוצה״). Only the doctor's own answers say ״אני״; the
rest is impersonal or plural. No price and no budget numbers: a refusal only
says when the doctor is back, in the personal chat's words. The words live in
`src/study/lib/groupChatCopy.ts` (lazy, package GC), pinned by
`src/study/lib/groupChat.test.ts`, which also checks each one is on this page.

| Where | Words |
|---|---|
| ״יחד״'s card | הצ׳אט של הקבוצה · כל הקבוצה רואה את ההודעות · כל הקבוצה (under it: שיחה אחת לכל הקבוצה) · הרצאות עם הודעות · לכל הרצאה יש שיחה משלה. פותחים אותה מההרצאה, בכפתור ״צ׳אט״. · a badge: הודעה חדשה / {n} הודעות חדשות · קראו לך |
| The lecture's chip | צ׳אט (צ׳אט · {n} with unread messages) |
| A paragraph's sheet | לצטט בצ׳אט |
| Back from a quoted paragraph | → לצ׳אט (the reader opened from a quote in a chat) |
| The channel's header | כל הקבוצה, or the lecture's name · גלוי לכל הקבוצה · → יחד |
| Before the first message | עוד אין כאן הודעות. אפשר לכתוב לקבוצה, או לקרוא לדוקטור עם @הדוקטור. · עוד אין כאן הודעות על ההרצאה. אפשר לשאול את הקבוצה, או לקרוא לדוקטור עם @הדוקטור. |
| The list | הודעות קודמות · טוען… · ההודעות לא נטענו. כדאי לבדוק את החיבור ולנסות שוב. · לנסות שוב · ללא שם · ההודעה נמחקה · לסוף השיחה |
| The composer | הודעה לקבוצה (its label and placeholder) · שאלה לדוקטור (the placeholder once it calls @הדוקטור) · לשלוח · לקרוא למישהו · לקרוא ל… (the list: הדוקטור, under it: עונה כאן לכל הקבוצה; then the members) |
| What the doctor will use (a line over the composer) | הדוקטור יענה לכל הקבוצה, מתוך ״{lecture}״. · הדוקטור יענה לכל הקבוצה, מתוך הפסקה שצוטטה. · הדוקטור יענה לכל הקבוצה. בלי הרצאה, התשובה לא מהשקפים. |
| A quote and a reply | ציטוט מ״{lecture}״ (ציטוט מהסיכום without one) · לבטל את הציטוט · לפסקה בסיכום · תשובה ל{name} · תשובה לדוקטור · לבטל את התשובה |
| A message's actions | פעולות על ההודעה · להשיב · להעתיק · ההודעה הועתקה. · למחוק · למחוק את ההודעה? כולם יראו שהיא נמחקה. · למחוק את ההודעה · לא למחוק · ההודעה נמחקה. · ביטול |
| The doctor's answer | הדוקטור כותב… · לא מהשקפים · מקורות · הדוקטור לא הצליח לענות כאן. אפשר לשאול שוב. |
| Refusals (`gcFail`) | הצ׳אט כבוי כרגע. · הדוקטור לא זמין כרגע. · הדוקטור כבר עונה כאן. אפשר לקרוא שוב בעוד רגע. · הדוקטור חוזר בחודש הבא. · הדוקטור חוזר מחר. · יותר מדי הודעות בדקה. אפשר לשלוח שוב בעוד רגע. · ההרצאה או ההודעה כבר לא נמצאות. כדאי לרענן. · ההודעה לא נשלחה. אפשר לקצר אותה ולנסות שוב. · אין חיבור. ההודעה לא נשלחה. · ההודעה לא נשלחה. אפשר לנסות שוב. |
| The notice (kind `chat_mention`) | קראו לך בצ׳אט · קראו לך {n} פעמים בצ׳אט · under it, the lecture's name or כל הקבוצה |

### Free editing and its history (docs/study/free-edit.md; `VITE_STUDY_FREE_EDIT`, section ED)

A member's save is a ״שינוי״, an approved one with a source a ״תיקון״, and
both are listed together; the verbs are infinitives (״לערוך״, ״לשחזר״), the
other member is named or ״מישהו מהקבוצה״. ״מה שיניתי״ is the member's own
note, the one first person on these screens, as the owner asked. The words
live in `src/study/components/FreeEditPanel.tsx` (lazy) and, for the chips,
`src/study/lib/correctionsStore.ts` (lazy); none is in the entry chunk.

| Where | Words |
|---|---|
| The paragraph's action and tab | לערוך · עריכה (the tab, in place of תיקון) |
| The chip on an edited paragraph | שינוי · {n} שינויים (with ED; תיקון · {n} תיקונים without) · its label adds ״. היסטוריה״ |
| The chip while another member edits | בעריכה אצל {שם} (בעריכה אצל מישהו מהקבוצה without a name) |
| The panel | עריכה · נשמר מיד לכל הקבוצה · לערוך · להוסיף אחריה · למחוק · שינוי נשמר מיד לכל הקבוצה, ונשאר בהיסטוריה. · להציע תיקון (עם מקור ואישור) · → לעריכה ולהיסטוריה (back from the proposal) · יש הצעת תיקון שממתינה לאישור. · לפתוח את ההצעה |
| Someone else is editing | בעריכה אצל {שם} עכשיו. אפשר לערוך גם כאן: אם נוסח אחר יישמר קודם, יוצגו שני הנוסחים. (in the editor: בעריכה אצל {שם} עכשיו. אם נוסח אחר יישמר קודם, יוצגו שני הנוסחים.) |
| The editor | עיצוב (the toolbar's label) · B (מודגש) · • רשימה · 1. ממוספרת · הרחבה · הנוסח · הנוסח · הרחבה (in a box) · הכותרת · הכיתוב · הטקסט החדש · שורה {r} · עמודה {k} |
| Its hints | כל שורה היא פסקה. טקסט בין ** ** מודגש; את תגית השקף, למשל [ש׳ 12], כדאי להשאיר. · כל שורה היא פסקה. אפשר גם רשימה ותיבת הרחבה מהכפתורים. (adding) · בטבלה משנים תאים. שורות ועמודות נשארות כמו שהן. · תגית השקף ש׳ {n} נמחקה. with להחזיר |
| The preview | כך זה ייראה (its label: תצוגה מקדימה) |
| What cannot be saved | אי אפשר לשמור את הנוסח הזה כאן. כל שורה היא פסקה, רשימה מתחילה ב-״- ״ או ב-״1. ״, ובכותרת ובטבלה משנים רק מילים. · הנוסח הזה משנה גם פסקאות אחרות. כדאי לבדוק את השורות הריקות ואת סימני הרשימה. · אי אפשר להוסיף קישור לסיכום. אפשר לכתוב את שם האתר במילים. · הנוסח ארוך מדי לשמירה אחת. · לא שונה כלום. · אי אפשר לערוך את הקטע הזה כאן. |
| The note and the check | מה שיניתי (לא חובה) · למשל: המינון מהשקף · השאלות והכרטיסים על הפסקה צריכים בדיקה |
| A save in between | הפסקה השתנתה עכשיו אצל מישהו מהקבוצה. בשמירה יוצגו שני הנוסחים. · נשמר בינתיים נוסח אחר, של {שם}. (נשמר בינתיים נוסח אחר. without a name) · הנוסח שנשמר: · הנוסח שלך: · הנוסח שנשמר יישאר בהיסטוריה בכל מקרה. · להחיל את שלי מעליו · להוסיף בכל זאת (adding) · לוותר על השינוי שלי |
| A part written again meanwhile | החלק נכתב מחדש מאז שהעריכה התחילה, ולכן השינוי לא נשמר. הנוסח שלך נשאר כאן להעתקה. · החלק הזה נכתב עכשיו. אפשר לערוך אחרי שהכתיבה תסתיים. |
| Saving | לשמור · שומרים… · נשמר לכל הקבוצה. · נוסף לסיכום של כל הקבוצה. · ביטול → השינוי בוטל. · התוספת בוטלה. · לא נשמר. כדאי לבדוק את החיבור ולנסות שוב. |
| Deleting | למחוק את הפסקה? · היא נמחקת לכל הקבוצה, ונשארת בהיסטוריה. מה שיושב עליה עובר לפסקה שלפניה, ואפשר לשחזר הכול. · מחיקת הפסקה · מוחקים… · הפסקה נמחקה. היא נשארת בהיסטוריה. · ביטול → הפסקה חזרה. · הפסקה השתנתה בינתיים. אפשר למחוק אותה מהגיליון שלה. |
| The history | היסטוריה · החדש למעלה · עוד לא שינו את הפסקה הזו. · עריכה: {שם} · פסקה חדשה: {שם} · מחיקה: {שם} · שחזור: {שם} · תיקון: {שם} · אישור: {שם} · אישור: בקול בפגישה · ביטול תיקון: {שם} · נמחקה פסקה לפני זו · נמחקה פסקה אחרי זו · הנוסח הנוכחי · הנוסח המקורי של הסיכום · לשחזר · לשחזר את הנוסח הזה · לשחזר את הפסקה · חזרה לנוסח המקורי · שחזור של נוסח קודם (the restore's note) · הפסקה השתנתה בינתיים. אפשר לשחזר מההיסטוריה שלה. |
| ״יומן התיקונים״ | עריכה · פסקה חדשה · מחיקה · שחזור: {שם} · {note} · לפסקה · נמחקה · שוחזרה · עוד אין ביומן שינויים, תיקונים, הכרעות או טעויות בשקפים. · כל שינוי נשמר בהיסטוריה של הפסקה שלו, ומשם אפשר לשחזר אותו. |
| A version in another length | הנוסח נכתב לפני שינויים בסיכום של הקבוצה. |

## Server-made text

The SQL writes some text into rows. New rows use the new words; the file
updates old rows where only a title changes, and is still re-runnable:

| Where (section) | Was | Now | Old rows |
|---|---|---|---|
| Z 4, `study_quiz_create`, preset `coffee` | '3 לקפה' | 'שאלות פתיחה' | titles updated |
| U 4, `study_private.trap_make` (a card's back) | 'המלכודת: ' | 'טעות נפוצה: ' | U 5: the machine-made prefix of old common-mistake cards (origin 'trap', back starting 'המלכודת: ') is rewritten in place, idempotently; the rest of the card is kept |
| H 4, `study_boss_create` (the battle's name, the quiz's title) | 'ההידרה של …', 'קרב הבוס · …' | '…', 'אתגר קבוצתי · …' | names and titles updated |

## The spec's sentences, as said now

The unit tests hold help, failText and Back's words to the
spec's own sentences (and to `DECISIONS-2026-11-17.md` where a decision
reworded one). Where this copy pass rewords such a sentence, the tests read
the new wording from this table (`helpCopy.test.ts`, `failText.test.ts`,
`route.test.ts`):

| Where | The spec said (or a decision) | Now |
|---|---|---|
| §12.7.5 (quiz), the round's trap | "כרטיס מלכודת נוצר רק כשלפחות 3 בחרו באותה תשובה, ונפתח למחרת." | "כרטיסיית ׳טעות נפוצה׳ נוצרת רק כשלפחות 3 בחרו באותה תשובה, ונפתחת למחרת." |
| §12.7.5 (quiz), the race | "כשעונים פחות משלושה רואים רק כמה ענו, ומבחן של פחות משלושה לא מציג ציון לקבוצה. ב״מירוץ״ הנקודות כוללות את ההימור, וגלויות רק לשחקני המירוץ, בתוך המשחק." | "כשעונים פחות משלושה רואים רק כמה ענו, ומבחן של פחות משלושה לא מציג ציון לקבוצה. ב״מירוץ״ הנקודות כוללות את מה שסימנת, וגלויות רק לשחקני המירוץ, בתוך המשחק." |
| §12.7.5 (var) | "והספירה מוצגת אחרי שמבקשים VAR, מ-3 מגבים." | "והספירה מוצגת אחרי שמבקשים בדיקה מול השקפים, מ-3 מגבים." |
| §12.7.5 (pulse), decision 1's wording | "נספרים רק מי שהצטרפו לקבוצה לפני שבוע לפחות. אין חשבונות: כל טלפון שהצטרף הוא חבר בקבוצה, ולכן מי שהצטרפו משני טלפונים נספרים פעמיים. מי שיוצאים מהספירה לא רואים את הדופק, את המוזיאון ואת ראשי הבוס, עד הספירה הבאה שסופרת אותם." | "נספרים רק מי שהצטרפו לקבוצה לפני שבוע לפחות. אין חשבונות: כל טלפון שהצטרף הוא חבר בקבוצה, ולכן מי שהצטרפו משני טלפונים נספרים פעמיים. מי שיוצאים מהספירה לא רואים את ״מה קשה לקבוצה״, את הטעויות הנפוצות ואת הנושאים של האתגר, עד הספירה הבאה שסופרת אותם." |
| §12.7.4, `busy` (museum) | "השלט נכתב עכשיו במכשיר אחר." | "ההסבר נכתב עכשיו במכשיר אחר." |
| §12.7.4, `checked` (museum) | "למוצג הזה כבר יש שלט." | "לטעות הזו כבר יש הסבר." |
| §12.7.4, `not open` (dispute) | "הגיבוי נסגר כשביקשו VAR, או שהכרטיס הצהוב כבר נסגר. כדאי לרענן." | "הגיבוי נסגר כשביקשו בדיקה מול השקפים, או שהמחלוקת כבר נסגרה. כדאי לרענן." |
| §12.7.4, `no heads` (boss) | "הקרב נבנה מהדופק, והדופק מוצג למי שנספרים בו." | "האתגר נבנה מ״מה קשה לקבוצה״, שרואים רק כשהתשובות שלך נספרות." |
| §5.1, Back's words to a study evening | "→ למרתון" | "→ למפגש הלמידה" |
| §12.7.5 (ask), design-models WP9: any kind may be written by another model | "״לשאול את הקבוצה״ מעלה את השאלה, ואת התשובה של Claude רק כפי שנכתבה." | "ב״לשאול את הקבוצה״ השאלה עולה לפסקה, ואיתה התשובה בדיוק כפי שנכתבה." |
| §6.2, practice's help row (release 1) | "שאלות אמריקאיות ומקרים קליניים מתוך השקפים של ההרצאה, עם הסבר לכל תשובה, גם לשגויות. השאלות נכתבות פעם אחת לכל הקבוצה, והתשובות מופיעות בכל פעם בסדר אחר. ״מצב מבחן״ מראה את ההסברים רק בסוף. התשובות והציונים גלויים רק לך." | "שאלות אמריקאיות ומקרים קליניים מתוך השקפים של ההרצאה, עם הסבר לכל תשובה, גם לשגויות. השאלות נכתבות פעם אחת לכל הקבוצה, והתשובות מופיעות בכל פעם בסדר אחר. ב״מצב מבחן״ ההסברים מופיעים רק בסוף. התשובות והציונים גלויים רק לך." |
| §12.7.4, `reading` (meeting) | "ההקראה פעילה בטלפון אחר. אפשר לעקוב אחריה." | "כבר מקריאים מטלפון אחר. אפשר לעקוב אחרי ההקראה." |
| §12.7.4, `own proposal` (corrections) | "אי אפשר לאשר הצעה שלך. אישור מגיע מחבר או חברה אחרים בקבוצה, בלחיצה או בקול בפגישה." | "אי אפשר לאשר הצעה שלך. צריך אישור נוסף מהקבוצה, בלחיצה או בקול בפגישה." |
| §12.7.4, `busy` (dispute) | "נבדק עכשיו במכשיר אחר. התוצאה תופיע כאן." | "כבר בודקים מול השקפים. התוצאה תופיע כאן." |
| §12.7.4, `not flagged` (practice) | "השאלה הזו לא הוסתרה, אז אין מה לבדוק. שאלה נכנסת לבדיקה אחרי שני דגלים." | "השאלה הזו לא הוסתרה, אז אין מה לבדוק. שאלה נכנסת לבדיקה אחרי שני דיווחים." |
| §12.7.4, `hidden` (practice) | "השאלה הוסתרה מהתרגול אחרי שני דגלים, עד שתיבדק מול השקף." | "השאלה הוסתרה מהתרגול אחרי שני דיווחים, עד שתיבדק מול השקף." |
| §12.7.4, `bad photo` (wall) | "אפשר לצרף רק תמונה שהועלתה מהחשבון הזה, ולאסוציאציה אחת בלבד." | "אפשר לצרף רק תמונה שהעלית, ורק לאסוציאציה אחת." |

The other docs (`pulse.md`, `boss-museum.md`, `var.md`, `extras.md`,
`plan.md`, the spec and the mockups) describe how each package was built and
keep the words they were written with; on screen, this page's words win.
