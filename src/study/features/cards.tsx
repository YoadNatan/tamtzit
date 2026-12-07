import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Loading, RouteLink } from "../components/Shell";
import { DEFAULT_SETTINGS, myCardCounts, watchCards, type CardCounts } from "../lib/cards";
import { flags } from "../lib/flags";
import type { Ctx, ScreenProps } from "./types";
import "../styles/cards.css";

/* ── Package C's slot (spec §5.3; §12.2.3): flashcards ──
 * The screens load lazily (each in its own chunk; the Anki exporter and
 * sql.js only on "ייצוא"): the cards of the day (K1), a lecture's deck (K2)
 * and a review session (K4, K5). The library's chip stays here, small; the
 * practice hub's card and the "שלי" setting are in components/CardsHome.tsx
 * (lazy screens only render them, WP1). Hooks check their own flag. */

const CardsToday = lazy(() => import("../components/CardsToday"));
const LectureCards = lazy(() => import("../components/LectureCards"));
const CardReview = lazy(() => import("../components/CardReview"));

export function CardsScreen({ route, ctx }: ScreenProps<"cards">) {
  return (
    <Suspense fallback={<Loading />}>
      {route.s ? (
        <CardReview key={route.s} scope={route.s} ctx={ctx} />
      ) : route.l ? (
        <LectureCards key={route.l} lectureId={route.l} ctx={ctx} />
      ) : (
        <CardsToday ctx={ctx} />
      )}
    </Suspense>
  );
}

/** Whether answers wait in this device's outbox (cardsOutbox.ts's key). */
function hasWaiting(userId: string): boolean {
  try {
    return (localStorage.getItem(`study-cards-outbox:${userId}`) ?? "[]") !== "[]";
  } catch {
    return false;
  }
}

/** The member's own counts per lecture, kept fresh: on mount (returning to
 *  the library), when the group's deck changes, and after unsent answers go. */
export function useMyCounts(ctx: Ctx): Record<string, CardCounts> | null {
  const [counts, setCounts] = useState<Record<string, CardCounts> | null>(null);
  useEffect(() => {
    if (!flags.cards) return;
    let alive = true;
    const load = () =>
      myCardCounts(ctx.group.id)
        .then((cs) => alive && setCounts(Object.fromEntries(cs.map((c) => [c.lecture_id, c]))))
        .catch(() => undefined); // an extra: a failure only hides the chips
    // Answers still on their way would make the numbers old: send them first
    // (the outbox, with the scheduler, loads only then: the entry chunk stays small).
    if (flags.cardsReview && hasWaiting(ctx.userId)) {
      void import("../lib/cardsOutbox")
        .then((m) => m.outboxFor(ctx.userId, { retention: () => DEFAULT_SETTINGS.retention }).flush())
        .catch(() => undefined)
        .finally(load);
    } else void load();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = watchCards({ groupId: ctx.group.id }, () => {
      clearTimeout(timer);
      timer = setTimeout(load, 600);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      stop();
    };
  }, [ctx.group.id, ctx.userId]);
  return counts;
}

/** The library card's cards chip for a lecture: with review on, the member's
 *  own "12 לחזרה" (to a session on the lecture) when any are due, else
 *  "54 כרטיסיות" (to the deck) when the lecture has one (design-cards K10). */
export function useCardsChip(ctx: Ctx): (lectureId: string) => ReactNode {
  const counts = useMyCounts(ctx);
  return (lectureId: string) => {
    const c = counts?.[lectureId];
    if (!flags.cards || !c || c.cards < 1) return null;
    const due = c.learning_due + c.review_due;
    if (flags.cardsReview && due > 0)
      return (
        <RouteLink to={{ v: "cards", s: `l.${lectureId}` }} go={ctx.go} className="a-chip busy">
          {due} לחזרה
        </RouteLink>
      );
    return (
      <RouteLink to={{ v: "cards", l: lectureId }} go={ctx.go} className="a-chip busy">
        {c.cards} כרטיסיות
      </RouteLink>
    );
  };
}
