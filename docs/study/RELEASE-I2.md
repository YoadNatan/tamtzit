# תמצית, passkeys (section I at 2): Yoad's steps

A member saves a passkey once (one tap and Face ID, Touch ID or a
fingerprint) and signs in with it anywhere, the home-screen app included:
[`passkey.md`](passkey.md). One Vercel variable (the build flag, Production
only), no Auth setting changes, no service-role key. The personal code stays
as a fallback behind its switch `codes`.

## What is in it

- **SQL section I at version 2** (part 9 of the SQL Editor's parts, right
  after section I 1): the passkeys (public keys only), their challenges and
  limits, the sign-in through the code's one-time values, removal, the
  switch `passkeys` (created **off**), and an hourly sweep job
  `study-passkey-sweep`.
- **`/api/study/passkey`**, the seventh of Hobby's 12 functions, and
  `"passkeys"` in `/api/study/health`. Two new packages, pinned:
  `@simplewebauthn/server` 14.1.0 (the function) and
  `@simplewebauthn/browser` 14.0.0 (the app; loaded only when a passkey
  screen opens).
- **The app, behind `VITE_STUDY_PASSKEYS`**: the question after joining and
  on היום, "כבר בקבוצה? כניסה עם Face ID" on the join screen and in the
  home-screen app, the card on "שלי", sign-out, the iPhone's first install
  step, help and the guide. While health says `"passkeys": true`, the
  code's prompts step aside; the code stays on "שלי" and in the opener's
  list.
- **`main` as it is, and one bank fix.** `dev` holds all of `main` up to
  cc90259 (every question stands alone; the bank's "מה הבדיקה ענתה ולמה",
  section D 3 in part 13, which production already ran as the D 3
  snippet) and `fix/check-why-rewriting` (02a5874: that fold also under a
  failed draft that is being rewritten; no SQL, no flag). Merging `dev`
  brings the fix too, whether or not that branch was merged on its own.

## Steps, in order

0. **Before anything (read only).** Passkeys sign in through the code's
   one-time values, so section I 1 must be in, and `main`'s section D 3
   (the D 3 snippet) should be too. In the Supabase SQL Editor:
   ```sql
   select study_schema()->'I';  -- 1
   select study_schema()->'D';  -- 3
   ```
   (I null: the code was never released; do [`RELEASE-I1.md`](RELEASE-I1.md)
   first, its step 0 included. D 2: the D 3 snippet never ran; run
   `supabase/parts/13.sql` to the end now, before step 1. It is `main`'s
   part 13, unchanged on `dev`, and safe to repeat; without it nothing
   breaks, but the bank's "מה הבדיקה ענתה ולמה" stays empty.) And
   `https://<the app's address>/api/study/health` says `"workerOk": true`
   (the server key both use).
1. **Supabase → SQL Editor: run `supabase/parts/9.sql`**, to the end (it
   holds sections I and R; I 1 and R are unchanged, and the run is safe to
   repeat). It is the only part to run: parts 1 to 8 and 10 to 13 are
   `main`'s as they are, part 13 with D 3 (step 0). Then check, read only:
   ```sql
   select study_schema()->'I';                                           -- 2
   select enabled from study_private.features where name = 'passkeys';   -- false
   select count(*) from cron.job where jobname = 'study-passkey-sweep';  -- 1
   ```
   (No pg_cron: 0, and the sweep still runs on every request for options.)
   **Re-running part 9 puts section R's notice kinds back as the file has
   them**, push included: if a kind's push was turned off by hand (as
   [`RELEASE-L1.md`](RELEASE-L1.md)'s rollback does for new sets), run that
   line again now:
   ```sql
   update study_private.notice_kinds set push = false where kind = 'set_shared';
   ```
2. **Vercel → Settings → Environment Variables → Production only:**
   `VITE_STUDY_PASSKEYS` = `1`. Not on Preview: a passkey saved on a preview
   address works only there.
3. **Merge and deploy** `dev` as usual (or, if it is already merged, redeploy
   Production so the build takes the flag). The order matters: a build with
   the flag on a database without step 1 shows "העדכון של האפליקציה עוד לא
   הושלם" to everyone until part 9 runs.
4. **Check** `https://<the app's address>/api/study/health`: `"schemaOk":
   true`, `"codes"` as before, `"passkeys": false` (the switch is still off).
   The app looks exactly as before.
5. **Turn passkeys on:**
   ```sql
   insert into study_private.features (name, enabled) values ('passkeys', true)
   on conflict (name) do update set enabled = excluded.enabled, changed_at = now();
   ```
   Health now says `"passkeys": true`. Still false: Auth's Email provider is
   off (Authentication → Sign In / Providers → Email) or `"workerOk"` is
   false. The app asks health once a session, so a phone that has it open
   sees passkeys after a reload or the next opening.
6. **Real devices** (each with your own member; about 15 minutes):
   - **iPhone, Safari:** on היום, "לשמור כניסה עם Face ID?" → "לשמור". The
     Face ID sheet must open **right away, from that one tap** (no second
     tap, no error): this is the check Safari's tap rule needs. Then "הכניסה
     עם Face ID נשמרה." and "שלי" says "הכניסה עם Face ID שמורה ✓".
   - **iPhone, the home-screen app:** open the icon (add it first if needed:
     "שלי" → the home-screen row). Signed out there, the join screen's first
     button is "כבר בקבוצה? כניסה עם Face ID": Face ID, then your name, your
     progress and "חזרה לקבוצה בתור …". This is the case the code made
     clumsy.
   - **Mac** (Safari or Chrome): the same words with "Touch ID". With the
     same Apple ID and iCloud Keychain on, the passkey saved on the iPhone is
     already there: in a private window, or after "שלי" → "יציאה מהמכשיר
     הזה", "כבר בקבוצה? כניסה עם Touch ID" signs in as you.
   - **Android, Chrome:** "טביעת אצבע": save on היום, then "שלי" → "יציאה
     מהמכשיר הזה" → "כבר בקבוצה? כניסה עם טביעת אצבע" brings you back.
   - **A second device through sync** (a second iPhone, iPad or Mac on the
     same Apple ID, or a second Android on the same Google account): open
     the app there fresh; the button signs in as you with your progress,
     without saving anything there first.
   - **Removal**, last: "שלי" → "הסרה" → confirm. Another device that still
     holds the passkey now gets "לא נמצאה כניסה שמורה? …". Save it again
     afterwards.
   - Vercel's logs for `/api/study/passkey` show only lines like `study
     passkey: signin 200 ok`.
7. **Later, when everyone has a passkey** (Yoad's plan): check, then turn
   the code off:
   ```sql
   select m.name, count(k.id) passkeys
     from public.study_members m left join study_private.passkeys k on k.user_id = m.user_id
    group by m.name order by m.name;
   insert into study_private.features (name, enabled) values ('codes', false)
   on conflict (name) do update set enabled = excluded.enabled, changed_at = now();
   ```
   Without the code, a member who loses every device that holds the passkey
   comes back only through the rescue in [`passkey.md`](passkey.md).

## Passkeys are bound to the domain

They are saved for the app's address (`tamtzit-app.vercel.app` today). If
the site moves to another domain, members save them again there (the
question comes back on its own). Vercel's production domain for the project
is accepted automatically; any other address needs `PRODUCTION_HOST` in
`server/study/passkey.ts` changed first.

## Rolling back

Turn passkeys off (seconds, no redeploy). Sessions already signed in stay,
and the code's prompts come back where `codes` is on:

```sql
insert into study_private.features (name, enabled) values ('passkeys', false)
on conflict (name) do update set enabled = excluded.enabled, changed_at = now();
```

Then, if needed, remove `VITE_STUDY_PASSKEYS` and redeploy. The SQL can stay:
nothing else reads it, and saved passkeys work again once the switch is on.
Rescue queries (who has a passkey, the log, removing a member's passkeys):
[`passkey.md`](passkey.md).

## Not verified before this release

- **Real devices**: Safari's tap rule with the options fetched at
  pointerdown, the home-screen app reaching iCloud Keychain's passkeys, and
  the names each platform gets (step 6 settles them). The flows ran in
  Chromium with its virtual authenticator (saving, a copied passkey standing
  in for sync, the home-screen display mode).
- **A live run on Vercel and Supabase**: the handler ran with the real
  `@simplewebauthn/server` in unit tests, through the real Supabase clients
  against a local stand-in for PostgREST and Auth (their wire format), and
  in the e2e's mock; the SQL ran on a local Postgres 16 (fresh, and on top
  of production's parts: `main`'s parts 1 to 13 with the D 3 snippet, then
  part 9 alone or parts 9 and 13 twice, and without the snippet, part 13
  and then part 9; each path ends with the schema a fresh install has).
  The one-time sign-in itself is the code's, already live.
