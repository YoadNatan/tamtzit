import { useCallback, useEffect, useRef, useState } from "react";
import { studyDay } from "../../../shared/study/day";
import { dismiss, EMPTY_TIPS, markShown, pickTip, TIPS, type TipFacts, type TipId, type TipMemory, type TipPlace } from "../../../shared/study/tips";

/* ── Practice tips on this device (slice 1, package PF) ──
 * shared/study/tips.ts decides; this keeps its memory in localStorage
 * (study-tips:<user>), every access in try/catch: a browser that refuses
 * storage shows the tips as new each time, and never breaks a screen. */

const key = (user: string) => `study-tips:${user}`;
const IDS = Object.keys(TIPS) as TipId[];
const isId = (x: unknown): x is TipId => typeof x === "string" && (IDS as string[]).includes(x);

/** The device's memory, cleaned: anything that is not its shape is dropped. */
export function parseTips(raw: string | null | undefined): TipMemory {
  if (!raw) return EMPTY_TIPS;
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    return EMPTY_TIPS;
  }
  if (!x || typeof x !== "object") return EMPTY_TIPS;
  const o = x as Record<string, unknown>;
  const counts: Partial<Record<TipId, number>> = {};
  if (o.counts && typeof o.counts === "object")
    for (const [id, n] of Object.entries(o.counts as Record<string, unknown>)) if (isId(id) && typeof n === "number" && Number.isFinite(n) && n > 0) counts[id] = Math.floor(n);
  return {
    day: typeof o.day === "number" && Number.isFinite(o.day) ? o.day : null,
    today: isId(o.today) ? o.today : null,
    counts,
    dismissed: Array.isArray(o.dismissed) ? [...new Set(o.dismissed.filter(isId))] : [],
    off: o.off === true,
  };
}

export function readTips(user: string): TipMemory {
  try {
    return parseTips(localStorage.getItem(key(user)));
  } catch {
    return EMPTY_TIPS;
  }
}

export function writeTips(user: string, m: TipMemory): void {
  try {
    localStorage.setItem(key(user), JSON.stringify(m));
  } catch {
    /* private mode or a full storage: the tip may show again */
  }
}

/** ״אוטומציות״ ← ״טיפים״ (slice 2): no tips or nudges on this device while off;
 *  what each one was shown and dismissed is kept. */
export function setTipsOff(user: string, off: boolean): void {
  writeTips(user, { ...readTips(user), off });
}

export type TipView = { id: TipId | null; text: string; link?: string; ok: () => void };

/** The tip at `place`, picked once the facts are known (null: not yet) and
 *  marked shown then; ״הבנתי״ (`ok`) hides it for good. One a day across the
 *  screens: tips.ts's pickTip and markShown (shown again the same day, at its
 *  place, without counting again). */
export function useTip(user: string, place: TipPlace, facts: TipFacts | null): TipView {
  const [id, setId] = useState<TipId | null>(null);
  const picked = useRef(false);
  useEffect(() => {
    if (picked.current || !facts) return;
    picked.current = true;
    const day = studyDay(Date.now());
    const m = readTips(user);
    const t = pickTip(place, facts, m, day);
    if (!t) return;
    writeTips(user, markShown(m, t, day));
    setId(t);
  }, [user, place, facts]);
  const ok = useCallback(() => {
    if (!id) return;
    writeTips(user, dismiss(readTips(user), id));
    setId(null);
  }, [user, id]);
  const tip = id ? TIPS[id] : null;
  return { id, text: tip && facts ? tip.text(facts) : "", ...(tip?.link ? { link: tip.link } : {}), ok };
}
