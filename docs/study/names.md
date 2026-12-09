# Names ("בוחרים את השם")

A member signs in on a new device by **picking their own name** from the
group's names: no code, no password, nothing to keep. The same member comes
back: the same name, progress, answers, cards and comments. The group is ~6
friends, so the protection is social and in plain sight: every sign-in by
name shows up on the member's other devices ("נכנסו בשם שלך ממכשיר חדש",
with "זה אני" and "לנתק"), and whoever wants more adds a 4-digit lock. The
group's owners must have one.

Under the hood it is the personal code's one-time sign-in
([`personal-code.md`](personal-code.md)) with a different key: the server
checks the group's invite code (and the lock, where there is one) instead
of a code, then signs the device in as the member's own anonymous Supabase
user through the same one-time values.

Built on `dev` in Dec 2026 (SQL section I at 2, `VITE_STUDY_NAMES`, the
switch `names`; it replaces the passkeys design, "כניסה עם Face ID", which
never shipped). Owner steps: [`RELEASE-I2.md`](RELEASE-I2.md). The personal
code stays as it was, behind its own switch `codes`.

## What a member sees

- **Safari (or any browser), signed out:** "כבר בקבוצה? בוחרים את השם שלך"
  at the top of the join card. It opens "בוחרים את השם שלך": the group's
  names, one button each. A name with a lock shows a lock icon; an owner's
  name without a lock is disabled, with "צריך קודם נעילה, ממכשיר שכבר
  מחובר". Under the card, "עוד לא בקבוצה? הצטרפות" goes back to the form.
- **The home-screen app, signed out** (its storage is its own on an iPhone):
  the names come first, and "עוד לא בקבוצה? הצטרפות" is under them.
- **Which group:** the names need the group's invite code. The invite link
  carries it (`?join=ABC123`), and so does the home-screen app's start when
  it was added from the install steps (below). Without it, the panel says
  "השמות נפתחים עם קישור הקבוצה. מעתיקים אותו מהוואטסאפ של הקבוצה, וחוזרים
  לכאן." with one button, **"להדביק את קישור הקבוצה"**: it reads the
  clipboard on the tap and takes the invite link, the invite message ("…(קוד:
  ABC123)") or the code alone. Where the clipboard cannot be read, or holds
  something else, a field "קישור הקבוצה או הקוד" appears to paste into by
  hand. A link that leads nowhere: "הקישור הזה לא מוביל לקבוצה. אולי קוד
  ההזמנה הוחלף: מבקשים מהקבוצה קישור חדש."
- **A tap on a name without a lock** signs in at once. **With a lock**, the
  pad: "הנעילה של {name}", four dots and a phone's keypad (the keyboard's
  digits work too); the 4th digit sends it. A wrong lock shakes the dots:
  "נעילה שגויה. נשארו עוד 3 ניסיונות." The 5th wrong lock in 15 minutes
  holds the name for 15 minutes ("היו יותר מדי ניסיונות שגויים. אפשר לנסות
  שוב בעוד רבע שעה."). Under the pad: "שכחת את הנעילה? מי שפתחו את הקבוצה
  יכולים לאפס אותה." and "→ חזרה לשמות".
- **Every sign-in ends with a fresh page** (`location.replace`), as the
  code's does, and the toast "חזרה לקבוצה בתור …". The member already signed
  in here: "הכניסה כבר פעילה במכשיר הזה."
- **"Name taken"** on the join form (someone typed a name that is in the
  group): the line as before, and under it "זה השם שלך? להיכנס בתור
  {name}", which opens that name at once (its pad, when it has a lock).
- **Links opened signed out:** a practice set's link says "הסט נמצא בקבוצה.
  מי שכבר בקבוצה בוחרים כאן את השם שלהם, והסט נפתח אחרי הכניסה. …"; an
  exam's or a sheet's landing card has "להמשיך כאן: בוחרים את השם שלך".
  Either way the sign-in lands on that set or exam.

### On the member's other devices

- **The notice**, on "היום" (above the library while Today is off) and in
  "שלי": "נכנסו בשם שלך ממכשיר חדש" (or "ניסו להיכנס בשם שלך עם נעילה
  שגויה"), the kind of device and the time ("אייפון · היום, 14:02"), "ועוד
  N פעמים לפני כן." when there are more, and two buttons:
  - "זה אני" answers it (and the ones before it) on this device;
  - "לנתק" asks first: "לנתק את כל המכשירים האחרים שמחוברים בשם שלך? הם
    ייצאו תוך שעה לכל היותר. המכשיר הזה נשאר מחובר." Then Auth signs out
    every other session (`signOut({ scope: "others" })`), the toast
    "המכשירים האחרים נותקו.", and the card offers the lock ("כדי שלא ייכנסו
    שוב בשם שלך, כדאי להוסיף נעילה של 4 ספרות." with "להוסיף נעילה" and
    "לא עכשיו"; with a lock already: "כדאי להחליף אותה.").
- The device that signed in never gets a notice of its own sign-in: each
  device makes a random id for itself (`study-device-id`, 22 characters,
  kept when members change), sends it with the sign-in, and the notices it
  reads leave its own out. Which notices a device answered is kept on that
  device (`study-names-seen:<user>`), so nobody signed in elsewhere can hide
  one. In-app only: no push, no email.

### "שלי"

"הכניסה בשם שלך" comes first:

- without a lock: "בלי נעילה, כל מי שבקבוצה יכולים להיכנס בשם שלך ממכשיר
  חדש." and "להוסיף נעילה של 4 ספרות";
- with one: "יש נעילה של 4 ספרות ✓", "להחליף" and "להסיר" (an owner's:
  "להחליף" only, and "לשם שלך הנעילה חובה, אז אפשר רק להחליף אותה.");
- the newest notice not yet answered here, else the last sign-in from
  another device ("כניסה אחרונה ממכשיר אחר: אייפון · היום, 14:02");
- "לנתק את המכשירים האחרים", with the same confirm.

The lock's sheet asks one pad at a time: "4 ספרות חדשות" (with "כדאי ספרות
שקשה לנחש: לא 1234 ולא שנת לידה.") and "שוב, לאישור"; changing or removing
starts with "הנעילה הנוכחית". Digits that do not match: "הספרות לא תאמו.
מתחילים שוב." A wrong current lock counts toward the hold, as on the pad.

"יציאה מהמכשיר הזה" says how to come back: "לצאת מהמכשיר הזה? כדי לחזור,
בוחרים את השם שלך במסך הכניסה." (with a lock: "… בוחרים את השם שלך ומקלידים
את הנעילה."). An owner without a lock: "לצאת מהמכשיר הזה? בלי נעילה אי אפשר
לחזור לשם שלך. כדאי להגדיר נעילה קודם." with "להגדיר נעילה" and "יציאה בכל
זאת".

### Owners

An owner is the group's creator, or a lab admin (`study_private.lab_admins`,
section Y). Their name opens owner tools (and the lab spends the group's
money), so it **must have a lock**:

- until they set one, their name is disabled in every names list, and the
  server refuses it ("owner needs lock");
- "היום" shows a card with no "later": "צריך נעילה לשם שלך · לשם שלך יש
  כלים של מי שפתחו את הקבוצה. בלי נעילה של 4 ספרות אי אפשר להיכנס בו
  ממכשיר אחר." and "להגדיר נעילה";
- "השוואת מודלים" (owner-only) opens only after the lock is set: one line,
  "השוואת מודלים נפתחת רק אחרי שמגדירים נעילה של 4 ספרות לשם שלך.", and
  "להגדיר נעילה". The server enforces it: the lab's owner actions answer 403
  "lock needed" while names are on and the owner has no lock. With names
  off (the flag or the switch), the lab is exactly as before;
- they can change their lock, never remove it.

The group's opener helps a member in "שלי" → "הקבוצה": **"לאפס נעילה
ולנתק"**, after "לאפס את הנעילה של {name} ולנתק את כל המכשירים שמחוברים בשם
הזה? אחר כך נכנסים בבחירת השם, בלי נעילה.", clears the member's lock and
wrong tries and ends every session of theirs. Never their own.

### The home-screen app knows the group

On an iPhone, the icon's app starts with storage of its own: nobody is
signed in there, and it does not know the group. The iPhone's install steps
(`?v=install`) start with **"1. מעתיקים את קישור הקבוצה"** ("העתקה", then
"הקישור הועתק ✓"), and while that step is on screen:

- the page's `<link rel="manifest">` points at
  `/api/study/names?manifest=<invite code>`: the app's own manifest
  (`public/manifest.webmanifest`, the same `id: "/"`, so the same app) with
  `start_url: "/?join=<code>"`;
- the address becomes `/?join=<code>` (`history.replaceState`), since iOS
  has taken either the manifest's start or the page's address as the icon's
  start; leaving the step puts `?v=install` back if the address is still
  that one.

So the icon should open on the group's names. If it does not (iOS keeps the
start it read earlier, or the manifest was not fetched), the paste is right
there and the link is already on the clipboard: the add step says "באייקון
בוחרים את השם שלך. אין שמות? לוחצים ״להדביק את קישור הקבוצה״." This has not
run on a real iPhone yet; it is the release's smoke test.

### The icon signs in by itself (`lib/iconHand.ts`)

Since iOS and iPadOS 17.2, Safari copies the site's cookies into a
home-screen app as "הוספה" is tapped (its local storage is not copied). So a
browser where a member is signed in keeps one cookie, **`study-icon`**, for
the icon it may add, and nobody has to do anything else:

- **The hand**: `{v:1, c:<invite code>, n:<name>, d:<this browser's device
  id>}`, URI-encoded; `Max-Age` 7 days (Safari's cap for a cookie a page
  writes), `Path=/`, `SameSite=Strict`, `Secure` on https. Written on
  every start (the week starts again) where `handWanted`: Safari and the
  other browsers on an iPhone or an iPad, and a Mac's Safari. Never in the
  icon, another app's browser, Android (its installed app shares the
  browser's cookies, so a sign-out there would not hold) or a computer's
  other browsers. The manifest link points at the group too, as on the
  install step (`/api/study/names?manifest=<code>`), the address untouched.
- **Dropped** with nobody signed in, with names off on the server (health's
  `names`), and in the icon once a member is in.
- **In the icon**, with nobody signed in, the first names panel reads the
  hand once: the group's names (no paste), and the hand's name picked at
  once, as if tapped. The device id goes first (the icon is the same phone
  as its Safari: no "נכנסו בשם שלך ממכשיר חדש" either way), and the hand is
  used up. A name with a lock opens its pad: the 4 digits are still needed.
  An owner with no lock cannot sign in by name at all, so that icon shows
  the names with the owner's closed; the old icon (its own storage) keeps
  working.
- **What it holds**: the invite code and a name (the join screen shows both
  to anyone with the link) and the random device id the notices use. No
  session, token or lock, so it signs in nobody a link and a tap would not.
  It goes to this site only, and the server never reads it.
- **Weight**: the entry chunk has only `useIconHand`'s check
  (`features/names.tsx`); `lib/iconHandSync.ts` loads where there is
  something to do (a hand here, or a member in a browser on an iPhone, iPad
  or Mac), and the icon's side is in `NamesParts` (lazy).
- **Not run on a real iPhone yet.** If the cookie does not come, the icon
  opens as before: the names by the manifest's start, else "להדביק את
  קישור הקבוצה".

Another app's browser (WhatsApp's, Instagram's) shows the same first step
("איתו בוחרים את השם שלך גם בדפדפן אחר.") before "פותחים בספארי". Android's
install line: "נפתח באייקון מסך כניסה? בוחרים שם את השם שלך."

### Help and the guide

Help has the row "בוחרים את השם" (where the code's row was; the code's row
stays while `codes` is on), the guide's how-to "להיכנס מטלפון אחר" answers
"בכניסה ← ״כבר בקבוצה? בוחרים את השם שלך״ ← השם שלך. לשם עם נעילה מקלידים
גם את 4 הספרות.", the tour's "שלי" line names "הנעילה של 4 ספרות", the
install step's line says "באייפון ההסבר מתחיל מהעתקת קישור הקבוצה.", and
the signed-out lines point to the names ("הכניסה במכשיר הזה פגה. נכנסים שוב
עם ״כבר בקבוצה? בוחרים את השם שלך״.").

## Where it shows

All of it needs both:

1. a build and a deployment with `VITE_STUDY_NAMES` (Production only). The
   app has nothing of names without it, and the server's
   `/api/study/names` answers 503 "names off" (a preview without the flag
   serves no names, even on the same database);
2. `/api/study/health` saying `"names": true`: the flag on that deployment,
   section I at 2 or later, the server key matching Vault's, the switch
   `names` not off, and Auth's email sign-in on (the one-time sign-in is the
   code's).

Health is asked once a session and shared with the code's `codesOn()`; the
answer is kept in sessionStorage (`study-names-on`), so the signed-out lines
can name the way back without the network.

### The personal code alongside

Names and the code are independent; production plans `codes` off. With both
on, the join screen's code link, its home-screen callout and its
"name taken" line give way to names (a personal code or its link pasted
into the group's code field still opens the code's panel, and a `#k=` link
still signs in), while the code's card stays on "שלי", its prompts on the
home, and "קוד אישי חדש" in the opener's list.

## How it works

```
device (signed out)               /api/study/names (Vercel)                 Postgres (section I 2)          Supabase Auth
  │ POST {code} ──────────────────▶│ study_names(code, ip, key) ──────────────▶ the invite code's group
  │ ◀──────── {names: [{name, lock, owner}]}
  │ a tap (and the 4 digits)
  │ POST {code, name, lock?, device, touch} ▶ study_name_signin(…, label from the User-Agent, ip, key)
  │                                 │   lock checked (bcrypt), a notice row, then the code's code_once
  │                                 │ ◀──────────────────── {email, password, event} (3 minutes at most)
  │                                 │ signInWithPassword ─────────────────────────────────────────────────▶ │
  │                                 │ ◀───────────────────────────────────────────────────── a new session │
  │                                 │ study_code_finish() as that session ─▶ values removed, still anonymous
  │ ◀── {access_token, refresh_token, expires_at, user_id, event}
  │ setSession(...), the notices up to `event` answered here, then a fresh page
```

- **SQL section I at 2** (end of part 9, after section I 1;
  `supabase/study-schema.sql`): tables `study_private.name_locks` (bcrypt of
  the 4 digits, set_at, held_until), `name_events` (each sign-in by name and
  each wrong lock: the member, `signin` or `wrong`, the device's own id,
  the kind of device, the time; kept 30 days) and `name_tries` (wrong
  tries, for the limits; the address only as a sha256 keyed with the server
  key; kept a day). RLS on each, no grants to anyone. Functions
  `study_names` and `study_name_signin` (the anon role and the server key
  only), `study_name_status`, `study_name_lock`, `study_name_notices`
  (a member) and `study_name_reset` (the group's creator). A trigger drops a
  member's lock and notices when they leave their last group, and a pg_cron
  job `study-names-sweep` clears old notices and tries every hour. The
  switch `names`: no row means on.
- **`/api/study/names`** (`server/study/names.ts`), the seventh of Hobby's 12
  functions: POST (the list, or a sign-in) and GET `?manifest=<code>`. The
  sign-in is the code's own (`signInOnce` in `server/study/code.ts`).
- **`/api/study/health`** says `"names"` as above.
- **The app**: `features/names.tsx` (the slot in the entry chunk: whether
  names are on, and null wrappers until they are), `lib/names.ts` (the
  calls, the device id, the answered notices), `lib/namesPure.ts` (the
  words and pure helpers), `components/NamesParts.tsx` (the panel, the pad,
  the lock's sheet, the cards, the lab's gate, the install step) and
  `styles/names.css`, all loaded lazily. Bundle owner NM (2,000 B cap in the
  entry chunk).

No service-role key and no Auth setting changes beyond what the code
already needs (email sign-in on, anonymous sign-ins on).

## Security model

Names trade a secret for visibility, on purpose: it is an app for ~6 friends.

- **Who can sign in as a member**: anyone who has the group's invite code
  can sign in by a name **without a lock**. The member sees it on their
  other devices and can cut every other session with "לנתק", then add a
  lock. With a lock, it takes the 4 digits too. Owners always need theirs.
  The invite code is what the group already shares in its WhatsApp; a new
  one (the opener's "קוד הזמנה חדש") closes the names to the old link.
- **The lock**: 4 digits, bcrypt in the database, never returned. 5 wrong
  tries in 15 minutes hold the name for 15 minutes, per member; changing or
  removing it needs the current lock (and a session Auth still has, as the
  code's actions); the opener's reset is the way back from a forgotten one.
- **Limits** per address (hashed): 10 wrong tries (an unknown invite code,
  a wrong lock) per 15 minutes; 1,000 unknown invite codes in all per hour,
  as a backstop. Auth's own limit on password sign-ins comes on top.
- **The session**: the code's own path. `study_name_signin` takes the
  code's lock, puts back any user left with one-time values
  (`code_restore`), checks the target with `code_target_ok` (an anonymous
  study member with no address of their own, so a user of another app in
  the shared project is never touched; otherwise "not here"), and calls
  `code_once`. The server signs in, calls `study_code_finish`, and returns
  only the session.
- **"לנתק" and the reset** end Auth sessions (their refresh tokens go). An
  access token already out works until it expires, an hour at most; the
  confirm says so ("תוך שעה לכל היותר").
- **Requests**: POST and `application/json` only (415 otherwise: another
  site cannot spend the limits with a preflight-free post), a body of 4 KB
  at most. A deployment without `VITE_STUDY_NAMES` answers 503.
- **Logs**: one line a request, the step, the status and the error's code
  (`study names: signin 401 wrong lock`). Never the body, the invite code, a
  name, a lock, a device's id, the one-time values or a token. The client
  logs nothing of names.
- **Device ids** are random, made on the device, compared on the server and
  never returned; the label is one of iphone, ipad, android, mac, windows,
  computer (from the User-Agent; an iPad's Safari says Macintosh, so the
  page sends whether it has a touch screen).

## Failure modes

- **The icon's start on a real iPhone** is unverified: whether iOS takes
  the swapped manifest's `start_url` or the replaced address. Either way the
  paste works (the release's smoke test).
- **The icon's hand** (`study-icon`) is unverified on a real iPhone too:
  Safari copies cookies into an icon from iOS 17.2. Without it the icon
  opens as above. A hand whose name was renamed picks nothing (the names
  stay, a tap signs in).
- **The clipboard**: Safari asks before a page reads it ("Paste" bubble);
  refused, the field to paste by hand appears.
- **Notices are in the app only**: a member who does not open the app on
  another device does not see one. "שלי" keeps the last sign-in elsewhere.
- **A new invite code** closes the names to every old link and icon start;
  members paste the new link (the panel says the link leads nowhere).
- **Private tabs** keep no device id or answered notices, so a notice may
  show again there.

## The switch

Off stops the list and every sign-in by name at once; sessions already
signed in stay, and the locks, notices and the opener's reset still work.
Health says `"names": false`, so the app hides names (and the lab's gate
opens):

```sql
insert into study_private.features (name, enabled) values ('names', false)
on conflict (name) do update set enabled = excluded.enabled, changed_at = now();
```

On: the same with `true` (or delete the row: no row means on).

## Rescue SQL (Supabase → SQL Editor)

- **Who has a lock, and the last sign-ins by name**:
  ```sql
  select m.name, l.set_at, l.held_until
    from public.study_members m left join study_private.name_locks l on l.user_id = m.user_id
   order by m.name;
  select m.name, e.kind, e.label, e.at
    from study_private.name_events e join public.study_members m on m.user_id = e.user_id
   order by e.at desc limit 30;
  ```
- **A forgotten lock** (the opener's "לאפס נעילה ולנתק" does this and also
  ends the member's sessions):
  ```sql
  delete from study_private.name_locks
   where user_id in (select user_id from public.study_members where name = '<name>');
  ```
- **A name held after 5 wrong tries**, or an address locked out by the
  limits:
  ```sql
  update study_private.name_locks set held_until = null where held_until is not null;
  delete from study_private.name_tries where at > now() - interval '1 hour';
  ```

**Never delete anonymous users in Supabase's dashboard** (Authentication →
Users): they are the members. Deleting one deletes that member and
everything of theirs that cascades.

## For the ~6 members already in the group

No data moves. After part 9 and the deploy, each member's phone signs in as
before; on a new phone, or in the home-screen app, they pick their name.
The owner sets a lock first (the card on "היום"). Each member can add a lock
in "שלי" whenever they like.

## Tests

- `server/study/names.test.ts`: the handler (the list, the sign-in, every
  refusal and status, the limits' codes, the manifest, the flag, the logs).
- `src/study/lib/namesPure.test.ts` and `namesFlag.test.ts`: the words, the
  link parser, the notices, the flag and health.
- `supabase/tests/study.sql` I20 to I29: section I 2 on a real Postgres.
- `e2e/study/names.cjs` (flag set `nm`, with `e2e/study/mocks/names.cjs`
  running the real handler): every screen above at 390 px, light and dark;
  scenario 11 is the icon's hand (Safari writes it; an icon given Safari's
  cookies signs in by itself, a locked name opens its pad, an owner with no
  lock does not; an icon already in, a visitor and Android).
- `src/study/lib/iconHand.test.ts`: the cookie's value and line, where a
  hand is written, and the entry's check.
