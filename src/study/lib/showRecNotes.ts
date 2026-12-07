import { useSyncExternalStore } from "react";

/* ── ״הערות מההקלטה״ on this device (package W) ──
 * One setting with two switches: ״שלי״ ← ״להציג הערות מההקלטה״ and, with
 * flags.review (slice 2), the reader's ״תצוגה״ ← ״להציג״. It lives in
 * localStorage["study-rec-notes"], on unless "0"; every access is behind
 * try/catch, so a browser that refuses storage shows the notes. A change
 * reaches this tab's readers at once (the subscribers) and other tabs
 * through the storage event. When a write is refused, the choice holds in
 * this tab until it closes. */

export const REC_KEY = "study-rec-notes";

type Store = Pick<Storage, "getItem" | "setItem">;

function local(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The last choice a refused write could not keep (cleared by a write that works). */
let held: boolean | undefined;
const subscribers = new Set<() => void>();

/** Whether the reader shows the recording's notes (on unless switched off). */
export function readShowRecNotes(store: Store | null = local()): boolean {
  if (held !== undefined) return held;
  try {
    return store?.getItem(REC_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Saves the choice on this device and tells this tab's readers. */
export function saveShowRecNotes(on: boolean, store: Store | null = local()): void {
  try {
    if (!store) throw new Error("no storage");
    store.setItem(REC_KEY, on ? "1" : "0");
    held = undefined;
  } catch {
    held = on;
  }
  for (const f of subscribers) f();
}

function subscribe(f: () => void): () => void {
  subscribers.add(f);
  const onStorage = (e: StorageEvent) => {
    if (e.key === REC_KEY || e.key === null) f();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    subscribers.delete(f);
    window.removeEventListener("storage", onStorage);
  };
}

/** The setting, live: both switches and the reader's notes follow one change. */
export function useShowRecNotes(): boolean {
  return useSyncExternalStore(subscribe, () => readShowRecNotes(), () => true);
}
