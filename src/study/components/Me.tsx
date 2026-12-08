import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import {
  groupCreator,
  groupSpent,
  health,
  issuePersonalCode,
  memberSaved,
  members,
  mySpent,
  personalCodeStatus,
  removeMember,
  rotateCode,
  signOut,
  type Member,
} from "../lib/api";
import { failText } from "../lib/failText";
import { flags, ILS_PER_USD } from "../lib/flags";
import { APP_PATH, meLinks } from "../lib/route";
import { AccountCard, CodeSheet, openAccount, useCodesOn } from "../features/account";
import { issuedMessage } from "../lib/personalCode";
import { NamesMeCard, useNamesOn } from "../features/names";
import { NM } from "../lib/namesPure";
import { saveShowRecNotes, useShowRecNotes } from "../lib/showRecNotes";
import { ReviewHomeSetting } from "./CardsHome";
import { GuideMeRows } from "../features/guide";
import { InstallMeRow } from "../features/install";
import { MyLaneRows } from "../features/plan";
import { MeRows } from "../features/progress";
import { PulseSettingRow } from "../features/pulse";
import { NeedsMeSetting } from "../features/today";
import type { ScreenProps } from "../features/types";
import { Head, readSize, RouteLink, saveSize, shareInvite, SIZES } from "./Shell";
import AutosMeRow from "./AutosMeRow";
import ErrorBoundary from "./ErrorBoundary";

// Notifications (VITE_STUDY_NOTIFY): "הגדרות התראות", loaded only with the flag.
const NotifyRow = lazy(() => import("./NotifyParts").then((m) => ({ default: m.NotifyMeRow })));
// Practice sets (VITE_STUDY_SETS): showing one's name among who solved a set (OD7), loaded only with the flag.
const SetsNamesRow = lazy(() => import("./SetsEntries").then((m) => ({ default: m.MeNamesRow })));
/** "השוואת מודלים" (VITE_STUDY_MODELS): the owner's row, and anyone's "השוואות לדירוג" while runs wait. */
const ModelsMeRows = lazy(() => import("./ModelsParts").then((m) => ({ default: m.ModelsRows })));
/** Names (VITE_STUDY_NAMES): the lock's sheet, from signing out of an owner's name without one. */
const NamesLock = lazy(() => import("./NamesParts").then((m) => ({ default: m.LockSheet })));
/** Signing out: this device stops getting pushes first (best effort, at most 3 s). */
const dropPushes = () => (flags.notify ? import("../lib/notify").then((m) => m.dropThisDevice()).catch(() => undefined) : Promise.resolve());

/* ── "שלי" (spec §5.1; §12.2.3) ──
 * 1 the account (A1); 2 "ההתקדמות שלי" with the danger list (A2), "הטעויות
 * שלי" (Q's screen, F's link) and one's own lane of the group's plan (G);
 * 3 settings: where cards are reviewed and how many new a day (C), out of
 * the pulse (U), "הקבוצה צריכה אותך" (T), showing one's name among who
 * solved a practice set (L, OD7), the text size (the whole app's)
 * and, with recordings, their boxes (W); 4 the month's spend; 5 the group:
 * its members, the invite, and for the group's creator a new invite code
 * and removing a member (review M4), and with the personal code a new code
 * for a member who lost theirs; 6 help; 7 signing out of this device, after
 * a confirm that says what coming back needs (docs/study/personal-code.md).
 * With names (docs/study/names.md): "הכניסה בשם שלך" first (the lock, the
 * last sign-in elsewhere), the opener's "לאפס נעילה ולנתק" for a member,
 * and signing out says how to come back by name. */

/** "$12.40" */
export const usd = (n: number) => `$${n.toFixed(2)}`;

/** The month's spend line, with "(≈ ₪45)" at ILS_PER_USD. "≈" is read as
 *  "בערך": a screen reader gets the word, the screen keeps the sign. With
 *  "השימוש שלך החודש" under it, the app's one place with amounts
 *  (docs/study/COPY.md: no amount on any other screen). */
export function spendLine(spent: number, cap: number | undefined): ReactNode {
  const head = "השימוש של הקבוצה החודש: " + usd(spent);
  if (!cap) return head;
  const capText = "$" + (Number.isInteger(cap) ? String(cap) : cap.toFixed(2));
  return (
    <>
      {head + " מתוך " + capText + " "}
      {/* One unit: "(≈ ₪45)" never breaks inside its brackets. */}
      <span style={{ whiteSpace: "nowrap" }}>
        {"("}
        <span aria-hidden="true">≈</span>
        <span className="sr-only">בערך</span>
        {" ₪" + Math.round(spent * ILS_PER_USD) + ")"}
      </span>
    </>
  );
}

/** A confirm right under what it is about, brought into view, with focus on
 *  "ביטול" (the safe choice); the screen returns focus when it is cancelled. */
function Confirm({ text, act, busy, onAct, onCancel }: { text: string; act: string; busy: boolean; onAct: () => void; onCancel: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest" });
    box.current?.querySelector<HTMLButtonElement>(".confirm-cancel")?.focus({ preventScroll: true });
  }, [text]);
  return (
    <div ref={box} className="a-callout warn confirm" role="alert">
      <span>{text}</span>
      <div className="a-row">
        <button className="a-btn danger" disabled={busy} onClick={onAct}>
          {act}
        </button>
        <button className="a-btn ghost confirm-cancel" onClick={onCancel}>
          ביטול
        </button>
      </div>
    </div>
  );
}

/** The member's name as names see it when signing out (null: names off). */
type NameOut = { lock: boolean; owner: boolean } | null;

/** "יציאה מהמכשיר הזה": what coming back needs, said first. With names, the
 *  way back is the name (and its lock); an owner without a lock is offered
 *  to set one first, as their name stays closed to a new device until then. */
function SignOutConfirm({
  hasCode,
  canMake,
  names = null,
  onCancel,
  onMake,
  onLock,
  onOut,
}: {
  hasCode: boolean;
  canMake: boolean;
  names?: NameOut;
  onCancel: () => void;
  onMake: () => void;
  onLock?: () => void;
  onOut: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Signing out first stops this device's notifications (up to 3 s): the button says it is on it.
  const [out, setOut] = useState(false);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest" });
    box.current?.querySelector<HTMLButtonElement>(".confirm-cancel")?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={box} className="a-callout warn confirm" role="alert">
      <span>
        {names
          ? names.owner && !names.lock
            ? NM.outOwner
            : names.lock
              ? NM.outLock
              : NM.outPlain
          : hasCode
            ? "לצאת מהמכשיר הזה? כדי לחזור צריך את הקוד האישי."
            : `לצאת מהמכשיר הזה? בלי קוד אישי אי אפשר לחזור לשם הזה ולהתקדמות.${canMake ? " כדאי ליצור קוד קודם." : ""}`}
      </span>
      <div className="a-row">
        {names && names.owner && !names.lock && onLock ? (
          <button className="a-btn primary" onClick={onLock}>
            {NM.setLock}
          </button>
        ) : null}
        {!names && !hasCode && canMake ? (
          <button className="a-btn primary" onClick={onMake}>
            יצירת קוד
          </button>
        ) : null}
        <button
          className="a-btn danger"
          disabled={out}
          onClick={() => {
            setOut(true);
            onOut();
          }}
        >
          {out ? "יוצאים…" : names ? (names.owner && !names.lock ? "יציאה בכל זאת" : "יציאה") : hasCode ? "יציאה" : "יציאה בכל זאת"}
        </button>
        <button className="a-btn ghost confirm-cancel" disabled={out} onClick={onCancel}>
          ביטול
        </button>
      </div>
    </div>
  );
}

export default function Me({ ctx }: ScreenProps<"me">) {
  const [size, setSize] = useState(readSize);
  const recNotes = useShowRecNotes(); // also the reader's ״תצוגה״ ← ״להציג״ (slice 2)
  const [spend, setSpend] = useState<{ group: number; mine: number; cap?: number } | null>(null);
  const [people, setPeople] = useState<Member[]>([]);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [creator, setCreator] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<
    | { kind: "code" }
    | { kind: "remove"; member: Member }
    | { kind: "issue"; member: Member }
    | { kind: "reset"; member: Member }
    | { kind: "signout"; hasCode: boolean; names: NameOut }
    | null
  >(null);
  // Names (VITE_STUDY_NAMES): the opener's reset for a member, the sign-out's words, the lock's sheet.
  const names = useNamesOn() === true;
  const [lockSheet, setLockSheet] = useState(false);
  const [issued, setIssued] = useState<{ name: string; code: string } | null>(null);
  const codes = useCodesOn();
  const [busy, setBusy] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const isCreator = creator === ctx.userId;
  const ask = (c: NonNullable<typeof confirm>, from: HTMLElement) => {
    opener.current = from;
    setConfirm(c);
  };
  const cancel = () => {
    setConfirm(null);
    if (opener.current?.isConnected) opener.current.focus();
  };

  useEffect(() => {
    let alive = true;
    const g = ctx.group.id;
    Promise.all([groupSpent(g), mySpent(g).catch(() => 0), health()])
      .then(([group, mine, h]) => alive && setSpend({ group, mine, cap: h?.budgetUsd }))
      .catch(() => undefined);
    members(g).then((m) => alive && setPeople(m)).catch(() => undefined);
    memberSaved(g).then((s) => alive && setSaved(s)).catch(() => undefined);
    groupCreator(g).then((c) => alive && setCreator(c)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ctx.group.id]);

  const changeSize = (d: number) => {
    const next = SIZES[Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(size) + d))];
    setSize(next);
    saveSize(next);
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      setConfirm(null);
      // Back to the button that asked (gone when its member was removed).
      if (opener.current?.isConnected) opener.current.focus();
    } catch (e) {
      ctx.say(failText(e instanceof Error ? e.message : "", "group"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="me-screen">
      <Head title="שלי" />
      {/* Names: the lock and the last sign-in elsewhere, first (nothing without VITE_STUDY_NAMES). */}
      <NamesMeCard ctx={ctx} />
      <AccountCard ctx={ctx} />
      <MeRows ctx={ctx} />
      {/* With progress on, A2's MeRows shows "הטעויות שלי" with its count (decision 1: no account). */}
      {meLinks(flags).length && !flags.progress ? (
        <nav className="a-list links-card">
          {meLinks(flags).map((m) => (
            <RouteLink key={m.label} to={m.route} go={ctx.go} className="a-li row-link">
              {m.label}
            </RouteLink>
          ))}
        </nav>
      ) : null}
      <MyLaneRows ctx={ctx} />
      {/* Adding the app to the home screen (VITE_STUDY_INSTALL), high on the screen as the owner asked. */}
      <InstallMeRow ctx={ctx} />
      {flags.notify ? (
        <ErrorBoundary reset="notify" fallback="none">
          <Suspense fallback={null}>
            <NotifyRow ctx={ctx} />
          </Suspense>
        </ErrorBoundary>
      ) : null}
      {/* ״אוטומציות״ (slice 2, F7): the one way to ?v=autos, right after the notifications row. */}
      {flags.review ? <AutosMeRow ctx={ctx} /> : null}
      {flags.models ? (
        <ErrorBoundary reset="models" fallback="none">
          <Suspense fallback={null}>
            <ModelsMeRows ctx={ctx} />
          </Suspense>
        </ErrorBoundary>
      ) : null}
      {/* The guide's own section, high on the screen so it is found (the owner's request). */}
      <GuideMeRows ctx={ctx} />

      <section className="a-stack" aria-labelledby="settings-h">
        <div className="a-sec">
          <h2 id="settings-h">הגדרות</h2>
        </div>
        <div className="a-list settings">
          <ReviewHomeSetting ctx={ctx} />
          <PulseSettingRow ctx={ctx} />
          <NeedsMeSetting ctx={ctx} />
          {flags.sets ? (
            <ErrorBoundary reset="sets-names" fallback="none">
              <Suspense fallback={null}>
                <SetsNamesRow />
              </Suspense>
            </ErrorBoundary>
          ) : null}
          <div className="a-li setting-row">
            <span>גודל הטקסט</span>
            <span className="size-ctl">
              <button className="a-btn small" onClick={() => changeSize(-1)} aria-label="טקסט קטן יותר" disabled={size === SIZES[0]}>
                א-
              </button>
              <bdi dir="ltr" className="size-now">
                {size}
              </bdi>
              <button className="a-btn small" onClick={() => changeSize(1)} aria-label="טקסט גדול יותר" disabled={size === SIZES[SIZES.length - 1]}>
                א+
              </button>
            </span>
          </div>
          {flags.recordings ? (
            <label className="a-li setting-row setting-check">
              <span>להציג הערות מההקלטה</span>
              <input
                type="checkbox"
                checked={recNotes}
                onChange={(e) => saveShowRecNotes(e.target.checked)}
              />
            </label>
          ) : null}
        </div>
      </section>

      <section className="a-stack" aria-labelledby="spend-h">
        <div className="a-sec">
          <h2 id="spend-h">התקציב החודשי</h2>
        </div>
        <div className="a-card flat">
          {spend ? (
            <>
              <p>{spendLine(spend.group, spend.cap)}</p>
              <p className="a-small a-muted">השימוש שלך החודש: {usd(spend.mine)}</p>
            </>
          ) : (
            <p className="a-muted">טוען…</p>
          )}
        </div>
      </section>

      <section className="a-stack" aria-labelledby="group-h">
        <div className="a-sec">
          <h2 id="group-h">הקבוצה</h2>
        </div>
        <ul className="a-list members">
          {people.map((m) => (
            <li key={m.user_id} className="member">
              <div className="a-li">
                <span className="member-name">
                  {m.name}
                  {m.user_id === ctx.userId ? <span className="a-small a-muted"> (אני)</span> : null}
                  {saved[m.user_id] ? <span className="a-chip ok">יש קוד</span> : null}
                </span>
                {isCreator && m.user_id !== ctx.userId ? (
                  <span className="member-acts">
                    {codes ? (
                      <button className="a-btn ghost small" onClick={(e) => ask({ kind: "issue", member: m }, e.currentTarget)}>
                        קוד אישי חדש
                      </button>
                    ) : null}
                    {names ? (
                      <button className="a-btn ghost small" onClick={(e) => ask({ kind: "reset", member: m }, e.currentTarget)}>
                        {NM.reset}
                      </button>
                    ) : null}
                    <button className="a-btn ghost small" onClick={(e) => ask({ kind: "remove", member: m }, e.currentTarget)}>
                      הסרה מהקבוצה
                    </button>
                  </span>
                ) : null}
              </div>
              {confirm?.kind === "issue" && confirm.member.user_id === m.user_id ? (
                <Confirm
                  text={`ליצור ל${m.name} קוד אישי חדש?${saved[m.user_id] ? ` הקוד הקודם של ${m.name} יפסיק לעבוד.` : ""} שולחים אותו רק ל${m.name}, בהודעה פרטית.`}
                  act="יצירה"
                  busy={busy}
                  onCancel={cancel}
                  onAct={() =>
                    void run(async () => {
                      const code = await issuePersonalCode(ctx.group.id, m.user_id);
                      setIssued({ name: m.name, code });
                      setSaved((s) => ({ ...s, [m.user_id]: true }));
                    })
                  }
                />
              ) : null}
              {confirm?.kind === "reset" && confirm.member.user_id === m.user_id ? (
                <Confirm
                  text={NM.resetAsk(m.name)}
                  act={NM.resetYes}
                  busy={busy}
                  onCancel={cancel}
                  onAct={() =>
                    void run(async () => {
                      await import("../lib/names").then((x) => x.resetMember(ctx.group.id, m.user_id));
                      ctx.say(NM.resetDone(m.name));
                    })
                  }
                />
              ) : null}
              {/* The confirm opens under the member it is about (review M4), never below the whole list. */}
              {confirm?.kind === "remove" && confirm.member.user_id === m.user_id ? (
                <Confirm
                  text={`להסיר את ${m.name} מהקבוצה? התגובות והתיקונים יישארו בסיכומים.`}
                  act="הסרה"
                  busy={busy}
                  onCancel={cancel}
                  onAct={() =>
                    void run(async () => {
                      await removeMember(ctx.group.id, m.user_id);
                      setPeople((p) => p.filter((x) => x.user_id !== m.user_id));
                      ctx.say(`${m.name} כבר לא בקבוצה.`);
                    })
                  }
                />
              ) : null}
            </li>
          ))}
        </ul>
        <div className="a-row">
          <button className="a-btn" onClick={() => void shareInvite(ctx.group.id, ctx.group.name, ctx.say)}>
            הזמנה לקבוצה
          </button>
          {isCreator ? (
            <button className="a-btn ghost" onClick={(e) => ask({ kind: "code" }, e.currentTarget)}>
              קוד הזמנה חדש
            </button>
          ) : null}
        </div>
        {confirm?.kind === "code" ? (
          <Confirm
            text="להחליף את קוד ההזמנה? קישור הזמנה שכבר נשלח יפסיק לעבוד."
            act="החלפה"
            busy={busy}
            onCancel={cancel}
            onAct={() =>
              void run(async () => {
                await rotateCode(ctx.group.id);
                ctx.say("קוד ההזמנה הוחלף.");
              })
            }
          />
        ) : null}
      </section>

      <nav className="a-list links-card">
        <RouteLink to={{ v: "help" }} go={ctx.go} className="a-li row-link">
          עזרה
        </RouteLink>
      </nav>

      {!flags.account ? (
        <div className="a-row">
          <button
            className="a-btn ghost signout"
            onClick={(e) => {
              const from = e.currentTarget;
              // What coming back needs: the name (and its lock) with names on, else the personal code, when there is one.
              const nameOut: Promise<NameOut> = names
                ? import("../lib/names")
                    .then((x) => x.nameStatus())
                    .then((s) => (s.on ? { lock: s.lock, owner: s.owner } : null))
                    .catch(() => null)
                : Promise.resolve(null);
              void Promise.all([
                codes ? personalCodeStatus().then((s) => s.has_code).catch(() => false) : Promise.resolve(false),
                nameOut,
              ]).then(([hasCode, n]) => ask({ kind: "signout", hasCode, names: n }, from));
            }}
          >
            יציאה מהמכשיר הזה
          </button>
        </div>
      ) : null}
      {confirm?.kind === "signout" ? (
        <SignOutConfirm
          hasCode={confirm.hasCode}
          canMake={codes}
          names={confirm.names}
          onCancel={cancel}
          onMake={() => {
            setConfirm(null);
            openAccount("new");
          }}
          onLock={() => {
            setConfirm(null);
            setLockSheet(true);
          }}
          onOut={() => void dropPushes().then(() => signOut()).then(() => location.assign(APP_PATH))}
        />
      ) : null}
      {lockSheet ? (
        <Suspense fallback={null}>
          <NamesLock mode="set" say={ctx.say} onClose={() => setLockSheet(false)} />
        </Suspense>
      ) : null}
      {issued ? (
        <Suspense fallback={null}>
          <CodeSheet
            title={`הקוד האישי של ${issued.name}`}
            text={`להעביר רק ל${issued.name}, בהודעה פרטית. הקוד מוצג רק עכשיו.`}
            code={issued.code}
            waText={issuedMessage(location.origin, issued.code, issued.name)}
            waLabel="שליחה בוואטסאפ"
            done="סגירה"
            onClose={() => setIssued(null)}
          />
        </Suspense>
      ) : null}
    </main>
  );
}
