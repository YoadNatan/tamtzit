import { lazy, Suspense, useEffect, useState } from "react";
import { studyDay } from "../../../shared/study/day";
import { RouteLink } from "./Shell";
import { listLectures, type LectureRow } from "../lib/api";
import { loadCardSettings, myCardDays, saveCardSettings, type CardSettings, type ReviewHome } from "../lib/cards";
import { flags } from "../lib/flags";
import { useMyCounts } from "../features/cards";
import type { Ctx } from "../features/types";

/* ── Package C's cards on two lazy screens: the practice hub and "שלי" ──
 * They moved here from features/cards.tsx (WP1): only lazy screens render
 * them, so the entry no longer carries them. Each checks its own flag. */

const AnkiExportSheet = lazy(() => import("./CardSheets").then((m) => ({ default: m.AnkiExportSheet })));

/** "כרטיסיות להיום" on the practice hub (Q's PracticeHome renders it):
 *  "34 לחזרה · 20 חדשות" and "לחזור עכשיו"; with review off, "ייצוא ל-Anki". */
export function CardsHubCard({ ctx }: { ctx: Ctx }) {
  const counts = useMyCounts(ctx);
  const [newLeft, setNewLeft] = useState<number | null>(null);
  const [lectures, setLectures] = useState<LectureRow[] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [home, setHome] = useState<ReviewHome | null>(null);
  useEffect(() => {
    if (!flags.cards || !flags.cardsReview) return;
    let alive = true;
    Promise.all([loadCardSettings(), myCardDays(ctx.group.id, 1)])
      .then(([s, days]) => {
        const today = new Date(studyDay(Date.now()) * 86_400_000).toISOString().slice(0, 10);
        const seen = days.filter((d) => String(d.day).slice(0, 10) === today).reduce((n, d) => n + Number(d.first_seen), 0);
        if (alive) setNewLeft(Math.max(0, s.new_per_day - seen));
        if (alive) setHome(s.home ?? null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [ctx.group.id]);
  if (!flags.cards || !counts) return null;
  const all = Object.values(counts);
  const total = all.reduce((n, c) => n + c.cards, 0);
  if (!total) return null;
  const due = all.reduce((n, c) => n + c.learning_due + c.review_due, 0);
  const fresh = Math.min(all.reduce((n, c) => n + c.new_cards, 0), newLeft ?? 0);
  const openExport = () => {
    setExporting(true);
    if (!lectures) void listLectures(ctx.group.id).then(setLectures).catch(() => setExporting(false));
  };
  return (
    <section className="a-card cards-hub">
      <h2 className="a-h2">כרטיסיות להיום</h2>
      {flags.cardsReview && home !== "anki" ? (
        <div className="a-row between">
          <p>
            {due} לחזרה · {fresh} חדשות
          </p>
          <RouteLink to={{ v: "cards", s: "today" }} go={ctx.go} className="a-btn primary">
            להתחיל
          </RouteLink>
        </div>
      ) : (
        <div className="a-row">
          <button className="a-btn" onClick={openExport}>
            ייצוא ל-Anki
          </button>
        </div>
      )}
      {exporting && lectures ? (
        <Suspense fallback={null}>
          <AnkiExportSheet
            groupId={ctx.group.id}
            lectures={lectures}
            counts={Object.fromEntries(all.map((c) => [c.lecture_id, c.cards]))}
            say={ctx.say}
            onClose={() => setExporting(false)}
          />
        </Suspense>
      ) : null}
    </section>
  );
}

/** "חזרה על כרטיסים: באפליקציה · ב-Anki" under "שלי" → הגדרות (§12.3.C, C6),
 *  with in-app review on; else null. Her own settings row, on every device. */
export function ReviewHomeSetting({ ctx }: { ctx: Ctx }) {
  const [s, setS] = useState<CardSettings | null>(null);
  useEffect(() => {
    if (!flags.cards || !flags.cardsReview) return;
    let alive = true;
    loadCardSettings()
      .then((x) => alive && setS(x))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  if (!flags.cards || !flags.cardsReview || !s) return null;
  const choose = (home: ReviewHome) => {
    const next = { ...s, home };
    setS(next);
    void saveCardSettings(next).catch(() => ctx.say("ההגדרה לא נשמרה. כדאי לבדוק את החיבור."));
  };
  return (
    <div className="a-field review-home">
      <span>חזרה על כרטיסיות</span>
      <div className="a-seg" role="radiogroup" aria-label="חזרה על כרטיסיות">
        <button type="button" className="a-btn small" role="radio" aria-checked={s.home === "app"} onClick={() => choose("app")}>
          באפליקציה
        </button>
        <button type="button" className="a-btn small" role="radio" aria-checked={s.home === "anki"} onClick={() => choose("anki")}>
          <span>
            ב-<bdi dir="ltr">Anki</bdi>
          </span>
        </button>
      </div>
      <small>אם בוחרים ב-Anki, אין כרטיסיות לחזרה באפליקציה.</small>
    </div>
  );
}
