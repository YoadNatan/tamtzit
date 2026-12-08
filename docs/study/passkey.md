# Passkeys ("כניסה עם Face ID")

> "It's an app for friends, not something that needs heavy security; I wanted
> a passkey or something convenient that doesn't make them type codes or
> passwords." Yoad, Dec 2026.

A member saves a **passkey** once: one tap and Face ID (or Touch ID, a
fingerprint, Windows Hello). From then on, on any device that has that
passkey, "כבר בקבוצה? כניסה עם Face ID" brings back **the same member**: the
same name, progress, answers, cards and comments. There is nothing to type
and nothing to keep. The passkey lives in the device's password manager
(iCloud Keychain, Google Password Manager, Windows Hello), which moves it to
the member's other devices on the same Apple or Google account. The server
keeps only its public key.

Under the hood it is the personal code's sign-in
([`personal-code.md`](personal-code.md)) with a different key: the server
checks the passkey instead of a code, then signs the device in as the
member's own anonymous Supabase user through the same one-time values. No
email, no password, and no Auth setting changes.

Built on `dev` in Dec 2026 (SQL section I at 2, `VITE_STUDY_PASSKEYS`, the
switch `passkeys`); off until Yoad's steps in [`RELEASE-I2.md`](RELEASE-I2.md).
The personal code stays, as a fallback behind its own switch `codes`.

## What a member sees

The method is named by the device: **"Face ID"** on an iPhone or iPad,
**"Touch ID"** on a Mac, **"טביעת אצבע"** on Android, and **"נעילת המסך"**
anywhere else (Windows Hello, ChromeOS, Linux). Below, "Face ID" stands for
whichever name the device gets.

- **Right after joining or opening a group:** a light sheet, "לשמור כניסה עם
  Face ID?", with "ככה חוזרים לקבוצה בלחיצה, גם מהאייקון במסך הבית או מטלפון
  חדש. בלי סיסמה ובלי קוד.", "לשמור" and "אחר כך". "לשמור" opens the device's
  own sheet (Face ID); then "הכניסה עם Face ID נשמרה." and "להמשיך". It takes
  the place of the code's sheet ("הקוד האישי שלך"), which no longer shows
  while passkeys are on.
- **On the home (היום)**, or above the library when Today is off: the same
  question as a card, until a passkey was saved on this device. "אחר כך"
  hides it for 14 days (per member, per device). On a device that already
  holds one of the member's passkeys (synced from another device), "לשמור"
  answers "הכניסה עם Face ID כבר שמורה במכשיר הזה." and the card goes.
- **On the join screen:** "כבר בקבוצה? כניסה עם Face ID" at the top of the
  card. In the home-screen app (display-mode standalone), signed out, it is
  the primary button. One tap opens the device's list of passkeys for the
  site; picking one signs in. When the device has none, or the sheet was
  closed (the browser does not say which), one line: "לא נמצאה כניסה שמורה?
  פותחים את תמצית במכשיר שבו היא נשמרה, או מבקשים עזרה ממי שפתחו את
  הקבוצה." On a computer without its own passkeys, the browser offers a
  phone nearby (its QR code) where it can.
- **"Name taken"** on the join screen says "השם הזה כבר בשימוש בקבוצה. זה השם
  שלך? נכנסים עם Face ID. אחרת אפשר להוסיף אות או שם משפחה.", with the button
  under it. A practice set's or an uploaded exam's link opened signed out
  names the same way in.
- **Every sign-in with a passkey ends with a fresh page**
  (`location.replace`), as the code's does, and the toast "חזרה לקבוצה בתור
  …". The member already signed in here: "הכניסה כבר פעילה במכשיר הזה."
- **"שלי" → "כניסה עם Face ID"** (at the top, where this device can save
  one): "הכניסה עם Face ID שמורה ✓" with "כניסה אחרונה: …", "לשמור גם במכשיר
  הזה" when this device has none yet, and "הסרה" (a confirm: "להסיר את הכניסה
  עם Face ID? היא תפסיק לעבוד בכל המכשירים. אפשר לשמור אותה שוב אחר כך.").
  With none: "לשמור כניסה עם Face ID". The personal code's card moves below
  it.
- **"יציאה מהמכשיר הזה"** says how to come back: "לצאת מהמכשיר הזה? חוזרים עם
  ״כבר בקבוצה? כניסה עם Face ID״." With no passkey yet: "…בלי כניסה שמורה אי
  אפשר לחזור לשם הזה ולהתקדמות. כדאי לשמור כניסה עם Face ID קודם.", with
  "לשמור כניסה" (the sheet, even after "אחר כך") and "יציאה בכל זאת".
- **The iPhone's steps to the home screen** (`?v=install`) start with "1.
  שומרים כניסה עם Face ID" instead of copying the code.
- **Help** has a row "כניסה עם Face ID" in the code's place, the guide's
  how-to "להיכנס מטלפון אחר" answers with the button, the tour's "שלי" line
  names it, and the signed-out lines point to it.

### Where it shows

All of it needs the three at once:

1. a build with `VITE_STUDY_PASSKEYS` (otherwise nothing of it is in the
   app, and the code's screens are exactly as before);
2. `/api/study/health` saying `"passkeys": true`: section I at 2 or later,
   the server key matching Vault's, the switch `passkeys` on, and Auth's
   email sign-in on (the same one-time sign-in as the code);
3. a device that can: `PublicKeyCredential` in a secure context and a
   platform authenticator (`isUserVerifyingPlatformAuthenticatorAvailable`)
   to save one; to sign in, that or a phone nearby
   (`getClientCapabilities().hybridTransport`).

Health is asked once a session and shared with the code's `codesOn()`; the
device's method ("Face ID", or "" where it cannot sign in) is kept in
sessionStorage (`study-passkeys-on`), so the signed-out lines can name the
way back without the network.

### The personal code, now the fallback

While passkeys are on (health says so), the code is still there but no longer
offered:

- its sheet after joining and its prompt on the home and the library do not
  show, even with `codes` on;
- on the join screen, where this device can sign in with a passkey, the
  code's link, the home-screen callout and its "name taken" line give way to
  the passkey's. A personal code or its link pasted into the group's code
  field still opens the code's panel, and a `#k=` link still signs in;
- it stays on "שלי" (below the passkey's card) and in the opener's member
  list ("קוד אישי חדש");
- a device that cannot use passkeys (an in-app browser, an old browser, a
  computer with no Windows Hello) keeps the code's ways in: the join
  screen's link, the home-screen callout, "name taken", and its card on
  "שלי". The prompts stay off there too: with passkeys on, nobody is asked
  to make a code.

Yoad plans to turn `codes` off; see "Rescue" below for the one case only the
code covers.

## How it works

```
device                         /api/study/passkey (Vercel)                Postgres (section I 2)          Supabase Auth
  │ POST {step:"signin-options"} ─▶│ 32 random bytes ─ study_passkey_signin_options ─▶ challenge kept (hash, 5 min)
  │ ◀──────── options (no allowCredentials: the device offers what it has)
  │ Face ID: the device signs the challenge with the passkey's private key
  │ POST {step:"signin", response} ▶│ study_passkey_signin_take ─────────▶ challenge used up; the passkey's
  │                                 │ ◀──────────────── public key, counter, handle (or "unknown passkey")
  │                                 │ @simplewebauthn/server: challenge, origin, RP ID, signature, counter, handle
  │                                 │ study_passkey_signin ───────────────▶ counter again (row lock), then the
  │                                 │                                       code's code_once: one-time values
  │                                 │ ◀──────────────────── {email, password} (3 minutes at most)
  │                                 │ signInWithPassword ──────────────────────────────────────────────────▶ │
  │                                 │ ◀────────────────────────────────────────────────────── a new session │
  │                                 │ study_code_finish() as that session ─▶ values removed, still anonymous
  │ ◀── {access_token, refresh_token, expires_at, user_id}
  │ setSession(...), then a fresh page
```

Saving is the same shape with the member's token: `register-options` (the
member's handle, name and existing passkeys), the device makes the passkey,
`register` checks it and keeps the public key.

- **SQL section I at 2** (part 9, after section I 1; `supabase/study-schema.sql`):
  tables `study_private.passkey_users` (a member's WebAuthn handle: 32 random
  bytes, never the auth user's id), `passkeys` (id, the member, the host it
  was saved on, the COSE public key, the counter, transports, created and
  last used), `passkey_challenges` (a hash only, `register` or `signin`, the
  host, 5 minutes), `passkey_tries` (for the limits; the address only as a
  keyed sha256, kept a day), `passkey_log` (saved, signed in, removed: the
  member and the time). RLS on each, no grants to anyone. Functions
  `study_passkey_register_options` / `_take` / `_save` (a member's token and
  the server key), `study_passkey_signin_options` / `_take` /
  `study_passkey_signin` (the anon role and the server key only),
  `study_passkey_status` and `study_passkey_remove` (a member). A trigger
  drops a member's passkeys when they leave their last group, and a pg_cron
  job `study-passkey-sweep` clears old challenges and tries every hour. The
  switch row `passkeys` is created off.
- **`/api/study/passkey`** (`server/study/passkey.ts`), the seventh of
  Hobby's 12 functions: one POST with a `step` (`register-options`,
  `register`, `signin-options`, `signin`). The relying party is the request's
  own host, only if it is the production host, Vercel's production URL for
  the project, or this deployment's own `*.vercel.app` names
  (`passkeyHosts`), with the origin `https://<host>`. It makes each challenge,
  checks each answer with `@simplewebauthn/server` 14.1.0, and for a sign-in
  runs the code's one-time sign-in and returns only the session.
- **`/api/study/health`** says `"passkeys": true` as above.
- **The app** (`@simplewebauthn/browser` 14.0.0, loaded lazily):
  `features/passkey.tsx` (the slot: `passkeyCan`, `usePasskeys` and the
  screens' doors, in the entry chunk), `lib/passkeyDevice.ts` (the method's
  name and what the device can), `lib/passkey.ts` (the ceremonies, the
  status, removal, the browser's signals), `lib/passkeyPure.ts` (the words
  and this device's memory: `study-passkey-saved:<user>`,
  `study-passkey-later:<user>`, both removed with the member's other entries
  when another member signs in here), `components/PasskeyParts.tsx` and
  `styles/passkey.css`. The options are fetched on the button's pointerdown,
  so the tap goes straight to the device's sheet.

No service-role key is needed, no Auth setting changes, and the only Vercel
change is the build flag.

## Security model

- **What the server keeps**: the public key, the counter, transports and
  dates, and per member a random 32-byte handle (the passkey's user id,
  so the auth user's id never reaches a device). The private key never
  leaves the member's device or password manager. Nothing stored can sign
  anyone in.
- **Bound to the site**: a passkey belongs to the host it was saved on (the
  RP ID), and the browser offers it only there; a look-alike site gets
  nothing, so a passkey cannot be phished the way a code can be pasted. The
  server accepts only its own hosts and checks the origin, the RP ID hash
  and the signature on every answer.
- **Challenges**: 32 random bytes from the server, kept as a hash for 5
  minutes, used up by the first answer that brings them, whatever the check
  then says (a replayed answer finds none). A saving challenge belongs to
  the member who asked for it.
- **The counter**: a passkey that keeps one must show a higher value each
  time, checked again under the passkey's row lock, so two answers cannot
  both pass; synced passkeys (Apple, Google) keep 0 and are not counted.
- **The handle**: when the device names whose passkey it is, it must be the
  member the database has for that passkey.
- **The session**: the code's own path. `study_passkey_signin` takes the
  code's lock, puts back any user left with one-time values (`code_restore`),
  checks the target with `code_target_ok` (an anonymous study member with no
  address of their own, so a user of another app in the shared project is
  never touched), and calls `code_once`. The server signs in, calls
  `study_code_finish`, and returns only the session. The code's 5-minute
  restore job covers a sign-in cut short.
- **Limits** (as the code's): per address, 30 requests for options and 10
  answers that did not end in a session or a saved passkey per 15 minutes;
  3,000 and 1,000 in all per hour, as a backstop. The address is stored as a
  sha256 keyed with the server key, kept a day. Auth's own limit on password
  sign-ins comes on top. A member keeps at most 20 passkeys.
- **Requests**: POST and `application/json` only (415 otherwise; another
  site cannot spend the limits with a preflight-free post), a body of 64 KB
  at most, and an answer of the right shape before anything reaches the
  database.
- **Logs**: one line a request, the step, the status and the error's code
  (`study passkey: signin 401 unknown passkey`). Never the body, a
  challenge, a passkey's id or key, a handle, the one-time values or a
  token. `passkey_log` keeps saved, signed in and removed, with the member
  and the time only.
- **Who can sign in as a member**: whoever can unlock a device that holds
  the member's passkey, which includes the member's other devices on the
  same Apple or Google account (a family iPad on a shared Apple ID too).
  User verification is "preferred", not required: phones and computers
  always ask for Face ID, a fingerprint or the device's code, while a bare
  security key without a PIN would not. Accepted for an app among friends.
- **Removal**: "הסרה" in "שלי" deletes every passkey of the member's on the
  server (all devices). A device that still holds one gets "unknown passkey"
  and the line on where to sign in, and the app tells the browser to drop it
  (the Signal API's `unknownCredential` and `allAcceptedCredentials`, best
  effort; browsers without it keep showing the passkey). Leaving the last
  group drops them too.
- **The opener gets no new power**: nobody can save a passkey for someone
  else (saving needs the member's own session), and the opener's "קוד אישי
  חדש" is the code's, unchanged.

## Failure modes

- **The home-screen app on iPhone has its own storage, but not its own
  passkeys**: the passkey is in iCloud Keychain, so the app opened from the
  icon signs in with the one saved in Safari. This is the case the code made
  clumsy; it must still be confirmed on a real iPhone (release step).
- **No sync**: with iCloud Keychain or Google Password Manager sync off, a
  passkey stays on the device where it was saved; a new device shows the
  "not found" line. The member saves one there after signing in another way
  (a synced device, the code while it is on, or the opener's help).
- **Safari wants the tap**: the device's sheet must open from the member's
  tap. The options are fetched at pointerdown and the ceremony starts in the
  click handler after that fetch; WebKit allows it within its grace period,
  which is the release's real-device check.
- **In-app browsers** (WhatsApp, Instagram) may not offer passkeys at all;
  the screens then show nothing of them, and the code's ways stay.
- **Private tabs** keep no memory of a saved passkey, so the prompt may come
  back; saving again answers "כבר שמורה" (the device holds it).
- **The name in the device's list** is the member's name when the passkey
  was saved; a later rename does not change it there.
- **"Face ID" on every iPhone and iPad**, including models with Touch ID
  (iPhone SE): the web cannot tell them apart.

## The domain

**Passkeys are bound to the domain.** They are saved for
`tamtzit-app.vercel.app` (or whichever host the member used). If the site
moves to another domain, members save new ones there: the prompt comes back
on its own (that origin has no memory of a saved passkey, and "שלי" counts
only the new host's). A domain Vercel reports as the project's production
domain (`VERCEL_PROJECT_PRODUCTION_URL`) is accepted as a host on its own;
any other host also needs the constant `PRODUCTION_HOST` in
`server/study/passkey.ts`. A passkey saved on a preview deployment works
only on that preview's host.

## The switch

Off stops saving and signing in at once; sessions already signed in stay,
removing still works, and `/api/study/health` says `"passkeys": false`, so
the screens hide it and the code's ways come back where `codes` is on:

```sql
insert into study_private.features (name, enabled) values ('passkeys', false)
on conflict (name) do update set enabled = excluded.enabled, changed_at = now();
```

On: the same with `true`. Part 9 creates the row off (unlike `codes`,
where no row means on).

## Rescue SQL (Supabase → SQL Editor)

- **Who has a passkey, and what happened**:
  ```sql
  select m.name, count(k.id) passkeys, max(k.created_at) saved, max(k.last_used_at) used
    from public.study_members m left join study_private.passkeys k on k.user_id = m.user_id
   group by m.name order by m.name;
  select * from study_private.passkey_log order by at desc limit 50;
  ```
- **A lost or shared device**: remove the member's passkeys (as "הסרה" does);
  the member saves a new one after signing in again:
  ```sql
  delete from study_private.passkeys
   where user_id in (select user_id from public.study_members where name = '<name>');
  ```
- **A member with no device that has the passkey** (sync off, phone lost):
  only the code brings them back. With `codes` off, turn it on for a moment
  (personal-code.md, "The switch"), make them a code with "קוד אישי חדש",
  send it privately, and turn it off again once they are in and have saved a
  passkey on the new device.
- **Locked out by the limits** (a burst of failed tries on one network):
  ```sql
  delete from study_private.passkey_tries where at > now() - interval '1 hour';
  ```

**Never delete anonymous users in Supabase's dashboard** (Authentication →
Users): they are the members. Deleting one deletes that member's passkeys,
code and everything of theirs that cascades.

## For the ~6 members already in the group

No data moves. After part 9, the deploy and the switch, each member's phone
shows "לשמור כניסה עם Face ID?" on the home (היום). One tap and Face ID; then
the home-screen app's "כבר בקבוצה? כניסה עם Face ID" works there too. A
member's code keeps working while `codes` is on. Before turning `codes` off,
check with the query above that everyone has a passkey.
