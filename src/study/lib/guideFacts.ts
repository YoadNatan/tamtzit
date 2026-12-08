import { courseKey } from "../../../shared/study/courseKey";
import { studyDay } from "../../../shared/study/day";
import { writingHelp } from "../features/writing";
import type { Ctx } from "../features/types";
import { listLectures, members } from "./api";
import { flags } from "./flags";
import type { Facts } from "./guide";
import { envNow } from "./install";
import { installFact } from "./installLazy";
import { canPrompt } from "./installPrompt";
import { sessionCounts } from "./practice2";

/* ── What the guide knows of the group (docs/study/guide.md) ──
 * Only the app's existing reads: the lectures (and the courses their course
 * texts make), the members and, with
 * practice, the session counts (how many questions each lecture has, and
 * with practice first how many the member never answered); with
 * notifications, where this device stands (health at most daily, and
 * section R's study_notify_state). No write, no AI. One read at a time per
 * group, kept for 20 s. */

let cache: { group: string; at: number; facts: Promise<Facts> } | null = null;

/** Practice first (slice 1): a card or the create screen saw question making
 *  paused today (lib/practiceFirst.ts's pausedMark writes this key; read here
 *  so the guide's facts load none of package PF). */
function pausedToday(groupId: string): boolean {
  try {
    return sessionStorage.getItem(`study-pf-paused:${groupId}`) === String(studyDay(Date.now()));
  } catch {
    return false;
  }
}

export function guideFacts(ctx: Ctx, fresh = false): Promise<Facts> {
  if (!fresh && cache && cache.group === ctx.group.id && Date.now() - cache.at < 20_000) return cache.facts;
  const facts = (async (): Promise<Facts> => {
    const [lectures, people] = await Promise.all([listLectures(ctx.group.id), members(ctx.group.id).catch(() => [])]);
    const ready = lectures.filter((l) => l.status === "ready").map((l) => l.id);
    const writing = lectures.filter((l) => l.status !== "ready" && l.status !== "failed").length;
    let practiceLecture: string | null = null;
    // Practice first (slice 1): the lecture ״לתרגל אחרי הקריאה״ walks to, and whether its card offers the free round.
    let afterLecture: string | null = null;
    let afterFree = false;
    if (flags.practice && ready.length) {
      const counts = await sessionCounts(ready.slice(0, 20)).catch(() => []);
      practiceLecture = ready.find((id) => counts.some((c) => c.lecture_id === id && c.n > 0)) ?? null;
      if (flags.practiceFirst) {
        const unanswered = (id: string) => counts.filter((c) => c.lecture_id === id && c.state === "new").reduce((n, c) => n + c.n, 0);
        afterLecture = ready.slice(0, 20).find((id) => unanswered(id) >= 5) ?? null;
        afterFree = afterLecture !== null;
      }
    }
    if (flags.practiceFirst && !afterLecture) afterLecture = ready[0] ?? null;
    // The courses the library links to: the lectures' course texts, as the course pages match them.
    const courses = new Set(lectures.map((l) => courseKey(l.course ?? "")).filter(Boolean)).size;
    // How this device adds the app to the home screen (read now: the prompt can come late).
    const env = envNow();
    // Notifications (lazy, only with their flag): can this device turn them on now?
    const notify = flags.notify
      ? await import("./notify")
          .then(async (m) => ((await m.available(false)).ok ? m.readState(true) : ("off" as const)))
          .catch(() => "off" as const)
      : ("off" as const);
    // Passkeys (only with their flag): how this device saves one, "" where it cannot.
    const passkey = flags.passkeys
      ? await import("../features/passkey")
          .then((m) => m.passkeyCan())
          .then((c) => (c.save ? c.label : ""))
          .catch(() => "")
      : "";
    return {
      lectures: lectures.length,
      ready,
      writing,
      members: people.length,
      practiceLecture,
      queue: null,
      serverWrites: writingHelp().serverWrites,
      courses,
      install: installFact(env, canPrompt()),
      standalone: env.kind === "standalone",
      notify,
      afterLecture,
      afterFree,
      paused: flags.practiceFirst && pausedToday(ctx.group.id),
      passkey,
    };
  })();
  cache = { group: ctx.group.id, at: Date.now(), facts };
  facts.catch(() => {
    if (cache?.facts === facts) cache = null;
  });
  return facts;
}
