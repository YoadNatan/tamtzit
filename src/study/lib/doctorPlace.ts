import type { Chip } from "./doctor";
import type { Route } from "./route";

/* ── הדוקטור's button and the screen under it (docs/study/doctor.md) ──
 * Read by DoctorHost on every screen, so it stays apart from the chat's
 * data (lib/doctor.ts, loaded with the chat): where the button shows, and
 * what the screen is about as chips (ids only). */

/** Whether the button stays off this screen: where it would cover answering
 *  or a clock (a live quiz or a battle, any practice session or simulation,
 *  the card review, היום's session, a missed meeting's catch-up with its
 *  short check), the guide's sandbox, and "לשאול"'s own screen with its
 *  composer. */
export function fabHidden(r: Route): boolean {
  switch (r.v) {
    case "quiz":
      return Boolean(r.q);
    case "practice":
    case "cards":
      return Boolean(r.s);
    case "today":
      return Boolean(r.run);
    case "catchup":
    case "try":
    case "ask":
      return true;
    case "group":
      // A channel of the group's chat: the button would cover its composer.
      return Boolean(r.c);
    default:
      return false;
  }
}

const ID = /^[0-9a-f-]{36}$/;
/** What the screen is about, as chips: the lecture (its marked paragraph or
 *  slide), the course, the exam, the set, or "הטעויות שלי". */
export function routeChips(r: Route): Chip[] {
  switch (r.v) {
    case "lecture":
      return [r.at ? { k: "paragraph", id: r.l, part: r.at.part, anchor: r.at.anchor } : r.slide ? { k: "slide", id: r.l, n: r.slide } : { k: "lecture", id: r.l }];
    case "practice": {
      const s = r.s ?? "";
      if (s === "m") return [{ k: "mistakes" }];
      const [kind, id] = [s.slice(0, 2), s.slice(2)];
      if (kind === "e." && ID.test(id)) return [{ k: "exam", id }];
      if (kind === "k." && ID.test(id)) return [{ k: "set", id }];
      return r.l ? [{ k: "lecture", id: r.l }] : [];
    }
    case "exams":
      return r.e ? [{ k: "exam", id: r.e }] : r.l ? [{ k: "lecture", id: r.l }] : [];
    case "sets":
      return r.k ? [{ k: "set", id: r.k }] : r.l ? [{ k: "lecture", id: r.l }] : [];
    case "course":
    case "mock":
      return [{ k: "topic", course: r.c, q: "" }];
    case "cards":
    case "wall":
    case "pulse":
    case "museum":
      return r.l ? [{ k: "lecture", id: r.l }] : [];
    case "trap":
    case "eve":
    case "log":
      return [{ k: "lecture", id: r.l }];
    default:
      return [];
  }
}

