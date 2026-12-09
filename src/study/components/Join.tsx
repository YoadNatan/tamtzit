import { Suspense, useEffect, useRef, useState } from "react";
import { createGroup, joinGroup, type Group } from "../lib/api";
import { failText } from "../lib/failText";
import { flags } from "../lib/flags";
import { markFresh } from "../lib/guideMark";
import { CodeEntry, openAccount, useCodesOn } from "../features/account";
import { JoinInstallNote } from "../features/install";
import { NamesPanel, useNamesOn, type NamesIn } from "../features/names";
import { SetJoinNote } from "../features/qsets";
import { SheetJoinNote } from "../features/sheets";
import { formatCode, parseCode, standalone } from "../lib/personalCode";

/* ── Getting in ──
 * One person opens a group and gets a code; everyone else joins with the code
 * (or straight from the invite link, which carries it). No email, no password.
 * A member coming back on another phone or browser uses their personal code
 * (docs/study/personal-code.md): "כניסה עם הקוד האישי" turns the card into
 * the code's panel, once the server offers codes. With names on
 * (VITE_STUDY_NAMES and health's "names", docs/study/names.md) a member
 * picks their name instead: "כבר בקבוצה? בוחרים את השם שלך" above the form,
 * and in the home-screen app (whose storage is its own) the names first,
 * with "עוד לא בקבוצה? הצטרפות" under them; an icon added from a browser
 * where a member is signed in brings that member's hand (lib/iconHand.ts),
 * and the names sign them in at once. The code's link steps aside there; a
 * pasted code or a failed #k= link still opens its panel. */

type Props = {
  initialCode: string;
  onJoined: (g: Group) => void;
  /** A session is on this device (a member removed, or a join half done). */
  signedIn?: boolean;
  /** Open on the code's panel: a #k= link that failed, with its line. */
  codePanel?: { code: string; error: string } | null;
  /** Signs in as the personal code's member (StudyApp's restore). */
  restore?: (code: string) => Promise<void>;
  /** Takes in the member a name brought (StudyApp's). */
  onName?: NamesIn;
};

const NAME_KEY = "study-my-name";
/** The server is not set up for joining yet (its cause goes to the console). */
const JOIN_NOT_READY = "ההצטרפות לא זמינה כרגע. אפשר לנסות שוב בעוד כמה דקות.";
/** "name taken" once the personal code is offered: a returning member is
 *  pointed at their code before a second "דנה 2" is made. */
const NAME_TAKEN_CODE = "השם הזה כבר בשימוש בקבוצה. זה השם שלך? נכנסים עם הקוד האישי. אחרת אפשר להוסיף אות או שם משפחה.";
/** Names (lib/namesPure.ts quotes the first alike): the way in for a member,
 *  and the way back to joining. */
const JOIN_NAMES = "כבר בקבוצה? בוחרים את השם שלך";
const JOIN_NEW = "עוד לא בקבוצה? הצטרפות";

function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function Join({ initialCode, onJoined, signedIn = false, codePanel = null, restore, onName }: Props) {
  const [mode, setMode] = useState<"join" | "create">("join");
  // Names where the server offers them; until that is known (with the flag)
  // the code's ways wait too, so neither flashes in for the other.
  const nm = useNamesOn();
  const names = nm === true && Boolean(onName);
  // The names' panel ("names") or the form; at first, the names in the home-screen app.
  const [view, setView] = useState<"form" | "names" | null>(null);
  const [pick, setPick] = useState("");
  // The code works (its panel, a code pasted into the group's field) …
  const codeEntry = useCodesOn() && Boolean(restore);
  // … and is shown (its link, the home-screen callout, the name-taken line) where names are not.
  const codes = codeEntry && nm !== null && !names;
  const [panel, setPanel] = useState(Boolean(codePanel));
  // A personal code pasted into the group's code field: the code's panel, with it.
  const [panelCode, setPanelCode] = useState("");
  useEffect(() => {
    if (codePanel) setPanel(true);
  }, [codePanel]);
  const [name, setName] = useState(savedName);
  const [code, setCode] = useState(initialCode);
  const [groupName, setGroupName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [taken, setTaken] = useState(false);
  // Which field the error is about (it gets aria-invalid, the error's id and the focus), or none.
  const [bad, setBad] = useState<"name" | "code" | "group" | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const groupRef = useRef<HTMLInputElement>(null);
  const fail = (text: string, field: "name" | "code" | "group" | null) => {
    setError(text);
    setBad(field);
    const ref = field === "name" ? nameRef : field === "code" ? codeRef : field === "group" ? groupRef : null;
    ref?.current?.focus();
  };
  // The guide (VITE_STUDY_GUIDE): was a code ever here? Picking "פתיחת קבוצה
  // חדשה" without one is how a member ends up alone in a new group.
  const [hadCode] = useState(() => Boolean(initialCode));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return fail("מה השם שלך?", "name");
    if (mode === "join" && code.trim().length < 6) return fail("הקוד הוא 6 תווים. אפשר לבקש אותו מהקבוצה.", "code");
    if (mode === "create" && !groupName.trim()) return fail("איך נקרא לקבוצה?", "group");
    setBusy(true);
    setError("");
    setBad(null);
    setTaken(false);
    try {
      try {
        localStorage.setItem(NAME_KEY, name.trim());
      } catch {
        /* private mode */
      }
      const g = mode === "join" ? await joinGroup(code, name) : await createGroup(groupName, name);
      markFresh(mode, g.id); // the guide's first steps on the home (nothing without VITE_STUDY_GUIDE)
      onJoined(g);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/wrong code/i.test(msg)) fail(failText("wrong code"), "code");
      else if (msg === "name taken") {
        fail(failText("name taken"), "name");
        setTaken(true);
      } else if (/groups closed/i.test(msg)) fail(failText("groups closed"), null);
      else if (/anonymous/i.test(msg) || /study_/i.test(msg) || /does not exist/i.test(msg)) {
        // The server is not set up (anonymous sign-ins off, or the SQL not run): words for a member, the cause for whoever runs it.
        console.warn("join: the server is not ready:", msg);
        fail(JOIN_NOT_READY, null);
      } else fail("משהו השתבש בכניסה. אפשר לנסות שוב בעוד רגע.", null);
    } finally {
      setBusy(false);
    }
  };

  const toCode = () => {
    setError("");
    setBad(null);
    setPanel(true);
  };

  /** The group's code field: 6 characters. A whole invite link gives its
   *  code; a personal code (or its link or message) opens the code's panel
   *  with it, instead of being cut to 8 characters and failing as "wrong code". */
  const typeCode = (raw: string) => {
    const personal = codeEntry ? parseCode(raw) : null;
    if (personal && raw.replace(/[\s-]/g, "").length > 8) {
      setPanelCode(formatCode(personal));
      toCode();
      return;
    }
    const invite = /[?&]join=([0-9A-Za-z]{6})\b/.exec(raw);
    setCode((invite ? invite[1] : raw).toUpperCase().slice(0, 8));
  };

  const toNames = (who = "") => {
    setError("");
    setBad(null);
    setPick(who);
    setView("names");
  };

  if (panel && restore && (codeEntry || codePanel)) {
    return (
      <main className="join">
        <div className="join-card">
          <p className="join-kicker">סיכום מלא לכל הרצאה</p>
          <h1 className="join-name">תמצית</h1>
          <div className="a-card join-form">
            <Suspense fallback={<p className="a-muted">טוען…</p>}>
              <CodeEntry
                initial={panelCode || codePanel?.code || ""}
                initialError={panelCode ? "" : (codePanel?.error ?? "")}
                onCode={restore}
                onBack={() => {
                  setPanelCode("");
                  setPanel(false);
                }}
              />
            </Suspense>
          </div>
        </div>
      </main>
    );
  }

  const home = !signedIn && standalone();
  if (flags.names && nm === null && home)
    return (
      <main className="join">
        <div className="join-card">
          <p className="join-kicker">סיכום מלא לכל הרצאה</p>
          <h1 className="join-name">תמצית</h1>
          <p className="a-muted">טוען…</p>
        </div>
      </main>
    );
  if (names && onName && (view ?? (home ? "names" : "form")) === "names")
    return (
      <main className="join">
        <div className="join-card">
          {/* Another app's built-in browser: the way out to the real one first (VITE_STUDY_INSTALL). */}
          <JoinInstallNote place="top" />
          <p className="join-kicker">סיכום מלא לכל הרצאה</p>
          <h1 className="join-name">תמצית</h1>
          <div className="a-card join-form">
            <NamesPanel code={code} pick={pick} onIn={onName} onCode={setCode} />
          </div>
          <button
            type="button"
            className="a-link join-signin"
            onClick={() => {
              setPick("");
              setView("form");
            }}
          >
            {JOIN_NEW}
          </button>
        </div>
      </main>
    );

  return (
    <main className="join">
      <div className="join-card">
        {/* Names: a member's way in, first on the card. */}
        {names ? (
          <button type="button" className="a-link join-signin join-names" onClick={() => toNames()}>
            {JOIN_NAMES}
          </button>
        ) : null}
        {codes && !signedIn && standalone() ? (
          <div className="a-callout join-home">
            <span>מי שכבר בקבוצה נכנסים כאן עם הקוד האישי.</span>
            <button type="button" className="a-btn primary small" onClick={toCode}>
              כניסה עם הקוד האישי
            </button>
          </div>
        ) : null}
        {/* A practice set's link opened signed out (VITE_STUDY_SETS): how a member reaches it. */}
        <SetJoinNote names={names} />
        {/* An uploaded exam's or sheet's link opened signed out (VITE_STUDY_SHEETS): the landing card. */}
        <SheetJoinNote onCode={codes ? toCode : undefined} onNames={names ? () => toNames() : undefined} />
        {/* Another app's built-in browser: the way out to the real one first (VITE_STUDY_INSTALL). */}
        <JoinInstallNote place="top" />
        <p className="join-kicker">סיכום מלא לכל הרצאה</p>
        <h1 className="join-name">תמצית</h1>
        {flags.guide && initialCode ? <p className="a-small a-muted join-invited">יש הזמנה. נשאר רק להקליד שם.</p> : null}
        <p className="a-para a-muted">מעלים מצגת, ותוך כמה דקות יש סיכום בעברית לכל הקבוצה.</p>
        {/* The way back for a returning member, above the fold even at 320×568 (the home-screen callout says it already). */}
        {codes && !(!signedIn && standalone()) ? (
          <button type="button" className="a-link join-signin join-code-link" onClick={toCode}>
            כבר בקבוצה? כניסה עם הקוד האישי
          </button>
        ) : null}

        <div className="a-card join-form">
          <div className="a-seg" role="tablist" aria-label="איך נכנסים">
            <button type="button" className="a-btn" role="tab" aria-selected={mode === "join"} onClick={() => setMode("join")}>
              יש לי קוד קבוצה
            </button>
            <button type="button" className="a-btn" role="tab" aria-selected={mode === "create"} onClick={() => setMode("create")}>
              פתיחת קבוצה חדשה
            </button>
          </div>
          {flags.guide && mode === "create" && !hadCode && !code ? (
            <p className="a-callout warn join-alone">כאן פותחים קבוצה חדשה וריקה. קיבלתם קישור? לוחצים ״יש לי קוד קבוצה״ (הקוד בסוף הקישור).</p>
          ) : null}

          <form onSubmit={submit} className="a-stack">
            <label className="a-field">
              <span>השם שלך</span>
              <input
                ref={nameRef}
                className="a-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="given-name"
                enterKeyHint={mode === "join" && code.trim().length >= 6 ? "go" : "next"}
                onKeyDown={(e) => {
                  // "next" on the keyboard moves on to the next field instead of sending a half-filled form.
                  const to = (mode === "join" ? codeRef : groupRef).current;
                  if (e.key === "Enter" && e.currentTarget.enterKeyHint === "next" && to) {
                    e.preventDefault();
                    to.focus();
                  }
                }}
                maxLength={60}
                placeholder="למשל: שוהם"
                aria-invalid={bad === "name" || undefined}
                aria-describedby={bad === "name" ? "join-error" : undefined}
              />
            </label>
            {mode === "join" ? (
              <label className="a-field">
                <span>קוד הקבוצה</span>
                <input
                  ref={codeRef}
                  value={code}
                  onChange={(e) => typeCode(e.target.value)}
                  dir="ltr"
                  inputMode="text"
                  enterKeyHint="go"
                  aria-invalid={bad === "code" || undefined}
                  aria-describedby={bad === "code" ? "join-error" : undefined}
                  autoCapitalize="characters"
                  maxLength={codeEntry ? 300 : 8}
                  placeholder="ABC123"
                  className="a-input code-input"
                />
              </label>
            ) : (
              <label className="a-field">
                <span>שם הקבוצה</span>
                <input
                  ref={groupRef}
                  className="a-input"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  maxLength={80}
                  enterKeyHint="go"
                  placeholder="למשל: קבוצת הלמידה של שנה ג׳"
                  aria-invalid={bad === "group" || undefined}
                  aria-describedby={bad === "group" ? "join-error" : undefined}
                />
              </label>
            )}
            {error ? (
              <p className="a-error" role="alert" id="join-error">
                {taken && codes ? NAME_TAKEN_CODE : error}
              </p>
            ) : null}
            {/* "name taken" with names: a returning member signs in by that name instead of making a second one. */}
            {error && taken && names && name.trim() ? (
              <button type="button" className="a-link" onClick={() => toNames(name.trim())}>
                זה השם שלך? להיכנס בתור <bdi>{name.trim()}</bdi>
              </button>
            ) : null}
            {error && taken && flags.account ? (
              <button type="button" className="a-link" onClick={() => openAccount("signin")}>
                כבר שמרת חשבון? כניסה עם מייל
              </button>
            ) : null}
            {error && taken && codes ? (
              <button type="button" className="a-link" onClick={toCode}>
                כניסה עם הקוד האישי
              </button>
            ) : null}
            <button className="a-btn primary wide" disabled={busy}>
              {busy ? "רגע…" : mode === "join" ? "הצטרפות" : "פתיחת הקבוצה"}
            </button>
          </form>
        </div>
        {/* An iPhone's Safari: one quiet line that the home screen comes after joining. */}
        <JoinInstallNote place="bottom" />
        {flags.account ? (
          <button type="button" className="a-link join-signin" onClick={() => openAccount("signin")}>
            כבר שמרת חשבון? כניסה עם מייל
          </button>
        ) : null}
      </div>
    </main>
  );
}
