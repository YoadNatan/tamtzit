# תמצית, names (section I at 2): Yoad's steps

A member signs in on a new phone, or in the home-screen app, by picking
their own name; the 4-digit lock is optional, except for owners. Every
sign-in by name shows up on the member's other devices, with "זה אני" and
"לנתק". The design and the rescue SQL: [`names.md`](names.md). One Vercel
variable (Production only), one SQL part, no service-role key. The
personal code stays, behind its switch `codes`, which production turns off
at the end.

## What is in it

- **SQL section I at version 2**: the end of part 9 (`supabase/parts/9.sql`,
  136,255 bytes, under the editor's 170,000), right after section I 1: the
  locks (bcrypt only), the sign-in notices, the wrong tries and their
  limits, the sign-in by name through the code's one-time values, the
  opener's reset, and an hourly sweep job `study-names-sweep`. The switch
  `names` has no row, which means on.
- **`/api/study/names`**, the seventh of Hobby's 12 functions (the names, a
  sign-in, and the home-screen app's manifest that carries the group), and
  `"names"` in `/api/study/health`. Both need `VITE_STUDY_NAMES` on the
  deployment: a preview without it serves no names. The lab's owner actions
  ("השוואת מודלים") refuse an owner without a lock while names are on.
- **The app, behind `VITE_STUDY_NAMES`**: the names on the join screen and
  in the home-screen app, the 4-digit pad, the notices on "היום" and "שלי",
  the lock on "שלי", the owner's card and the lab's gate, the opener's
  "לאפס נעילה ולנתק", the iPhone's first install step (copying the group's
  link), help and the guide.
- **Passkeys are gone.** The earlier `dev` design ("כניסה עם Face ID",
  `VITE_STUDY_PASSKEYS`, `/api/study/passkey`) never reached `main`, so
  there is nothing to undo in production.
- **`main` as it is, and one bank fix.** `dev` holds all of `main` up to
  cc90259 (every question stands alone; the bank's "מה הבדיקה ענתה ולמה",
  section D 3 in part 13, which production already ran as the D 3 snippet)
  and `fix/check-why-rewriting` (02a5874: that fold also under a failed
  draft that is being rewritten; no SQL, no flag).

## Steps, in order

0. **Before anything (read only).** Names sign in through the code's
   one-time values, so section I 1 must be in, and `main`'s section D 3 (the
   D 3 snippet) should be too. In the Supabase SQL Editor:
   ```sql
   select study_schema()->'I';  -- 1
   select study_schema()->'D';  -- 3
   ```
   (I null: the code was never released; do [`RELEASE-I1.md`](RELEASE-I1.md)
   first, its step 0 included. I already 2: an earlier `dev`'s passkeys
   part ran; stop here, this release does not cover that database. D 2: run
   `supabase/parts/13.sql` to the end first; it is `main`'s part 13,
   unchanged, and safe to repeat.) And
   `https://tamtzit-app.vercel.app/api/study/health` says `"workerOk": true`.
1. **Supabase → SQL Editor: run `supabase/parts/9.sql`**, to the end (part 9
   of 13, 136,255 bytes; it holds sections I and R, I 1 and R unchanged, and
   it is safe to repeat). It is the only part to run. Then check, read only:
   ```sql
   select study_schema()->'I';                                             -- 2
   select count(*) from study_private.features where name = 'names';       -- 0 (no row: on)
   select count(*) from cron.job where jobname = 'study-names-sweep';      -- 1
   ```
   **Re-running part 9 puts section R's notice kinds back as the file has
   them**, push included: if a kind's push was turned off by hand (as
   [`RELEASE-L1.md`](RELEASE-L1.md)'s rollback does for new sets), run that
   line again now:
   ```sql
   update study_private.notice_kinds set push = false where kind = 'set_shared';
   ```
2. **Vercel → project `tamtzit-app` → Settings → Environment Variables:**
   `VITE_STUDY_NAMES` = `1`, **Production only** (not Preview, not
   Development).
3. **Merge and deploy** `dev` as usual (or, if it is already merged,
   redeploy Production so the build and the functions take the flag). The
   order matters: a build with the flag on a database without step 1 shows
   "העדכון של האפליקציה עוד לא הושלם" to everyone until part 9 runs.
4. **Check** `https://tamtzit-app.vercel.app/api/study/health`:
   `"schemaOk": true` and `"names": true`. Still false: Auth's Email
   provider is off (Authentication → Sign In / Providers → Email; the
   one-time sign-in needs it even with the code off), `"workerOk"` is false,
   or this deployment does not have the flag (step 2, then redeploy). Also
   check that **anonymous sign-ins** are on (Authentication → Sign In /
   Providers → "Allow anonymous sign-ins"): joining needs them. A phone
   that has the app open sees names after a reload or the next opening
   (health is asked once a session).
5. **Your lock, first** (you are the group's opener, an owner): on your
   phone, already signed in, "היום" shows "צריך נעילה לשם שלך" →
   "להגדיר נעילה" → 4 digits, twice. Until then your name is closed to
   every new device, and "השוואת מודלים" waits for it. Check:
   ```sql
   select count(*) from study_private.name_locks;  -- 1 or more
   ```
   A lab admin other than you (`study_private.lab_admins`) sets theirs the
   same way.
6. **The iPhone smoke test** (a real iPhone; about 15 minutes; your own
   name, or a spare member):
   - **Safari, signed out** (a private tab): open the group's invite link →
     "כבר בקבוצה? בוחרים את השם שלך" → your name → your 4 digits → "חזרה
     לקבוצה בתור …", with your progress.
   - **Your other phone** shows on "היום": "נכנסו בשם שלך ממכשיר חדש" with
     "אייפון · היום, …". "זה אני" hides it.
   - **The home-screen app, the question this test answers:** on the iPhone
     signed in, "שלי" → "להוסיף את תמצית למסך הבית" → step 1 "העתקה", then
     Share → "הוספה למסך הבית", and open the new icon. **Does it open on
     the group's names, or on "להדביק את קישור הקבוצה"?** Names: the start
     URL works on iOS. The paste button: it does not (iOS kept its own
     start); tap it, allow "Paste", and the names come. Either way you sign
     in; write down which one it was. (Remove an older icon first: iOS keeps
     an icon's start from when it was added.)
   - **A wrong lock:** on a spare device pick your name and type a wrong
     lock: "נעילה שגויה. נשארו עוד 4 ניסיונות.", and your phone shows "ניסו
     להיכנס בשם שלך עם נעילה שגויה".
   - **"לנתק":** on that notice, "לנתק" → confirm → "המכשירים האחרים
     נותקו."; the spare device is signed out within an hour.
   - **"השוואת מודלים"** opens for you (your lock is set).
   - Vercel's logs for `/api/study/names` show only lines like `study
     names: signin 200 ok` (no names, codes or digits).
7. **Turn the code off** (production's plan, once step 6 works):
   ```sql
   insert into study_private.features (name, enabled) values ('codes', false)
   on conflict (name) do update set enabled = excluded.enabled, changed_at = now();
   ```
   Keep Auth's email sign-in on: names sign in through it.

## Rolling back

Turn names off (seconds, no redeploy). Sessions already signed in stay; the
locks, notices and the opener's reset keep working, and the lab opens as
before:

```sql
insert into study_private.features (name, enabled) values ('names', false)
on conflict (name) do update set enabled = excluded.enabled, changed_at = now();
```

With the code off too, a signed-out member could then only join anew, so
turn the code back on as well (members make a code in "שלי"):

```sql
insert into study_private.features (name, enabled) values ('codes', true)
on conflict (name) do update set enabled = excluded.enabled, changed_at = now();
```

Then, if needed, remove `VITE_STUDY_NAMES` and redeploy. The SQL can stay:
nothing else reads it, and the locks work again once the switch is on.

## Not verified before this release

- **A real iPhone**: whether the home-screen icon opens on the names (the
  swapped manifest's `start_url`, or the replaced address) or on the paste
  button, and Safari's "Paste" prompt for the clipboard. Step 6 settles
  both; the paste is the fallback either way.
- **A live run on Vercel and Supabase**: the handler ran in unit tests
  (with the real Supabase clients against a local stand-in for PostgREST
  and Auth) and, unchanged, inside the e2e's mock (Chromium as an iPhone,
  Safari and the home-screen display mode); the SQL ran on a local Postgres
  16: fresh, fresh by parts, and `main`'s parts 1 to 13 then part 9 twice,
  each with the test file (1,710 checks). The one-time sign-in itself is
  the code's, already live.
