import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Options } from "../../../shared/study/practice2";
import type { Ctx, ScreenProps } from "../features/types";
import { lectureTitles } from "../lib/api";
import { flags } from "../lib/flags";
import { failCode, failText } from "../lib/failText";
import { guideMark } from "../lib/guideMark";
import { BUDGET_CODES, blockOfCode, progressStep, readyDraft, roundSize, slotCounts, slotsOf, withKept, type Block, type SlotState } from "../lib/make";
import {
  askPlan,
  checkDetail,
  createRequest,
  keepAll,
  keepDraft,
  listDrafts,
  listRequests,
  markMade,
  readPoints,
  readStyle,
  requestBatches,
  requestKey,
  useLocalRequest,
  watchBank,
  writable,
  writeRequest,
  writingSomewhere,
  type DraftRow,
  type Request,
  type RequestBatch,
} from "../lib/practice2";
import { forgetPracticeStep } from "../lib/practiceFirst";
import { requestStart } from "../lib/practiceSession";
import { useRound } from "../lib/rounds";
import {
  genBudgetStop,
  genCount,
  genDoneTitle,
  genOfTotal,
  genProgressSaid,
  genStart,
  genTitle,
  mapHead,
  mapSlides,
  needsDecide,
  needsDecideWhy,
  needsNotWritten,
  needsPart,
  rewordNote,
  setFail,
  SETS,
} from "../lib/setsCopy";
import "../styles/sets.css";
import FailCode from "./FailCode";
import { plainStem, SetList, SetMap, typeName, type Filter, type MapPart, type Place, type PlaceTone } from "./SetParts";
import type { MakingPlace } from "./SetSheet";
import { BackLink, Head, Loading, RouteLink, StickyActions } from "./Shell";

/** The question's sheet and the reword: loaded with the first tap. */
const MakingSheet = lazy(() => import("./SetSheet").then((m) => ({ default: m.MakingSheet })));
const RewordSheet = lazy(() => import("./DraftParts").then((m) => ({ default: m.RewordSheet })));

/* ── "סט בהכנה" (practice sets, design §5.5; VITE_STUDY_MAKE) ──
 *
 * Two ways in. MakeJob: "ליצור" on "סט חדש" when the lecture must be read
 * first or an example was given: phase 0 reads them here (the points stream,
 * once for the whole group; the example with action "style", whose failure
 * only means the usual style), then creates the request and moves to the
 * second. The default export, ?v=practice&l=…&x=bank&r=<request>: the set
 * being written, from this phone (rounds.ts, which goes on outside the
 * screen) or another. A ring and one line ("6 מוכנות · עוד 4 בדרך"), the
 * button "להתחיל לפתור (6)" as soon as one is ready (it keeps the checked
 * questions, the existing keep-all, and starts a round of the lecture's new
 * questions), what waits for a decision (the drafts the check answered
 * otherwise or never reached, "לעבור עליהן"; a part not written, "לנסות
 * שוב"), "מפת הסט" (a square per question by part, SetParts) and "השאלות"
 * (a row per question, with filters), each opening the question's sheet
 * (SetSheet). A budget line reached in the middle says so instead of "לנסות
 * שוב"; offline, what is here stays. */

export type Job = {
  lectureId: string;
  title: string;
  /** The request's options, without the example's read (added here). */
  options: Options;
  /** The lecture's points are stale or were never read: read them first. */
  read: boolean;
  /** How many parts the read takes (the bar). */
  parts: number;
  example: { text?: string; image?: { mediaType: string; data: string } } | null;
};

const codeOf = (e: unknown) => (e instanceof Error ? e.message : String(e ?? ""));
/** Keep-all's refusal 'enough questions' (the lecture's 150) once some of the
 *  set's drafts are kept, by the server's auto-keep or another member: what
 *  is kept is solved, the rest waits. Any other refusal is thrown on. */
function keptAnyway(e: unknown, drafts: readonly Pick<DraftRow, "status">[]): string[] {
  if (codeOf(e) === "enough questions" && drafts.some((d) => d.status === "kept")) return [];
  throw e;
}
const BLOCK_TEXT: Partial<Record<Block, string>> = {
  cap: SETS.make.cap,
  capMine: SETS.make.capMine,
  line: SETS.make.line,
  daily: SETS.make.daily,
  tooBig: SETS.make.tooBig,
  off: SETS.make.off,
  notReady: SETS.make.notReady,
  full: SETS.make.full,
};
/** A read another device holds: wait for it this long, asking every few seconds. */
const WAIT_MS = 6 * 60_000;
const POLL_MS = 4_000;
const STREAM_MS = 330_000;
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine !== false));
  useEffect(() => {
    const on = () => setOnline(navigator.onLine !== false);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  return online;
}

/** The ring: the share ready, the number in the middle (the words say it beside). */
function Ring({ ready, total }: { ready: number; total: number }) {
  const p = total ? Math.round((100 * ready) / total) : 0;
  return (
    <span className="a-ring mk-ring" style={{ "--p": `${p}%` } as CSSProperties} aria-hidden="true">
      <span>{ready}</span>
    </span>
  );
}

/* ─────────────────────────── phase 0 ─────────────────────────── */

/** Reads what must be read, then creates the request and opens it (replacing "סט חדש" in history). */
export function MakeJob({ ctx, job, onBack }: { ctx: Ctx; job: Job; onBack: () => void }) {
  const [step, setStep] = useState<"read" | "style" | "create" | "failed">(job.read ? "read" : job.example ? "style" : "create");
  const [done, setDone] = useState(0);
  const [elsewhere, setElsewhere] = useState(false);
  const [styleFailed, setStyleFailed] = useState(false);
  const [error, setError] = useState<{ text: string; code: string } | null>(null);
  const [runs, setRuns] = useState(0);
  const online = useOnline();
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  useEffect(() => {
    let style: Options["style"] | undefined;
    const fail = (code: string, raw?: unknown) => {
      if (!alive.current) return;
      const b = blockOfCode(code);
      setError({ text: b && BLOCK_TEXT[b] ? BLOCK_TEXT[b]! : code === "points stale" ? SETS.gen.readFail : code === "already making" ? SETS.err.alreadyMaking : setFail(code), code: b ? "" : failCode(raw ?? code, "practice") });
      setStep("failed");
    };
    const run = async () => {
      if (job.read) {
        setStep("read");
        setDone(0);
        const ctl = new AbortController();
        const cap = setTimeout(() => ctl.abort(), STREAM_MS);
        let code = "";
        try {
          await readPoints(job.lectureId, (line) => {
            if (alive.current && (line.t === "part" || line.t === "fail")) setDone((n) => n + 1);
          }, { signal: ctl.signal });
        } catch (e) {
          if (!ctl.signal.aborted) code = codeOf(e);
        } finally {
          clearTimeout(cap);
        }
        if (code && code !== "busy" && code !== "network") return fail(code);
        // Another phone reads it (busy), or the stream was lost: the database says when it is done.
        if (code === "busy") setElsewhere(true);
        const until = Date.now() + WAIT_MS;
        for (;;) {
          if (!alive.current) return;
          let plan;
          try {
            plan = await askPlan(job.lectureId);
          } catch (e) {
            const c = codeOf(e);
            if (c !== "network" || Date.now() > until) return fail(c, e);
            await pause(POLL_MS);
            continue;
          }
          if (!plan.points.busy && !plan.points.stale.length) break;
          if (!plan.points.busy || Date.now() > until) return fail("points stale");
          await pause(POLL_MS);
        }
      }
      if (job.example) {
        if (!alive.current) return;
        setStep("style");
        try {
          const a = await readStyle(job.lectureId, job.example);
          style = { description: a.description, example: a.example, sig: a.sig };
        } catch {
          // A failed or refused read: the usual style, and the screen says so.
          if (alive.current) setStyleFailed(true);
        }
      }
      if (!alive.current) return;
      setStep("create");
      try {
        // Slice B: the set is made once what had to be read was read (its page is ?v=sets&k=).
        const made = await createRequest(job.lectureId, { ...job.options, ...(style ? { style } : {}) }, flags.sets ? { set: { want: job.options.count ?? 10 } } : {});
        if (flags.practiceFirst) {
          // Practice first (slice 1): the guide's step is done, and the cards read afresh.
          guideMark("made");
          forgetPracticeStep();
        }
        if (made.set && !made.request) {
          if (alive.current) ctx.go({ v: "sets", k: made.set.id }, { replace: true });
          return;
        }
        markMade(made.request.id);
        void writeRequest(job.lectureId, made.request.id, made.batches.map((b) => b.id)).catch(() => undefined);
        if (alive.current) ctx.go(made.set ? { v: "sets", k: made.set.id } : { v: "practice", l: job.lectureId, x: "bank", r: made.request.id }, { replace: true });
      } catch (e) {
        if (codeOf(e) === "already making") return fail("already making", e);
        fail(codeOf(e), e);
      }
    };
    void run();
  }, [runs]);

  const total = Math.max(1, job.parts);
  const reading = step === "read";
  return (
    <main className="make-progress">
      <Head
        back={
          <button type="button" className="back" onClick={onBack}>
            → {SETS.make.title}
          </button>
        }
        title={genTitle(job.title)}
      />
      <section className="mk-hero" aria-live="polite">
        <Ring ready={reading ? Math.min(done, total) : 0} total={reading ? total : 1} />
        <div className="mk-hero-t">
          <h2 className="a-h2">{step === "failed" ? SETS.gen.paused : reading ? (elsewhere ? SETS.gen.readingElsewhere : SETS.gen.reading) : step === "style" ? SETS.gen.styleRead : SETS.gen.starting}</h2>
          {reading ? (
            <div className="a-bar mk-read-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(done, total)} aria-label={SETS.gen.reading}>
              <i style={{ width: `${Math.round((100 * Math.min(done, total)) / total)}%` }} />
            </div>
          ) : null}
        </div>
      </section>
      {styleFailed ? (
        <p className="a-small mk-warn" role="status">
          {SETS.gen.styleFail}
        </p>
      ) : null}
      {!online ? (
        <p className="a-small mk-offline" role="status">
          {SETS.gen.offline} {SETS.gen.offlineGoesOn}
        </p>
      ) : null}
      <aside className="a-callout mk-keep">{SETS.gen.keepOpen}</aside>
      {error ? (
        <>
          <p className="a-error" role="alert">
            {error.text}
          </p>
          <FailCode code={error.code} />
        </>
      ) : null}
      {step === "failed" ? (
        <StickyActions>
          <button
            type="button"
            className="a-btn primary wide"
            onClick={() => {
              setError(null);
              setElsewhere(false);
              setStyleFailed(false);
              setRuns((n) => n + 1);
            }}
          >
            {SETS.make.retry}
          </button>
        </StickyActions>
      ) : null}
    </main>
  );
}

/* ─────────────────────────── the set being written ─────────────────────────── */

/** Slice B (VITE_STUDY_SETS): the set this request fills. Its page,
 *  ?v=sets&k=<set>, shows this screen while the set is made: "להתחיל לפתור"
 *  then solves the set (s=k.<set>), Back goes to the group's sets, another
 *  member's screen says who made it, and the page takes over once it is ready. */
export type ForSet = { id: string; by: string | null; onDone?: () => void };

export default function MakeProgress({ route, ctx, set }: ScreenProps<"practice"> & { set?: ForSet }) {
  const lectureId = route.l ?? "";
  const requestId = route.r ?? "";
  const [request, setRequest] = useState<Request | null>(null);
  const [batches, setBatches] = useState<RequestBatch[]>([]);
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [title, setTitle] = useState("");
  const [phase, setPhase] = useState<"loading" | "ready" | "none" | "error">("loading");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [now, setNow] = useState(Date.now());
  const [said, setSaid] = useState("");
  const local = useLocalRequest(requestId);
  const round = useRound(requestKey(requestId));
  const running = Boolean(round?.running);
  const online = useOnline();
  /** The question's sheet: the places it moves through, where it opens, and whether it goes over the decisions. */
  const [sheet, setSheet] = useState<{ keys: string[]; start: string; queue: boolean } | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  /** Drafts this phone sent to be reworded: being rewritten until the next read says so. */
  const [asked, setAsked] = useState<ReadonlySet<string>>(() => new Set());
  const [reword, setReword] = useState<{ draft: DraftRow; note: string } | null>(null);
  const [quickBusy, setQuickBusy] = useState<string | null>(null);

  const batchesRef = useRef<RequestBatch[]>([]);
  const load = useCallback(async () => {
    const [all, bs, ds] = await Promise.all([listRequests(lectureId), requestBatches(requestId), listDrafts(requestId)]);
    const r = all.find((x) => x.id === requestId) ?? null;
    if (!r) return setPhase("none");
    setRequest(r);
    batchesRef.current = bs;
    setBatches(bs);
    setDrafts(ds);
    setNow(Date.now());
    setPhase("ready");
  }, [lectureId, requestId]);

  useEffect(() => {
    let alive = true;
    load().catch(() => alive && setPhase((p) => (p === "ready" ? p : "error")));
    lectureTitles([lectureId])
      .then((t) => alive && setTitle(t[lectureId] ?? ""))
      .catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = watchBank(lectureId, () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load().catch(() => undefined), 250);
    });
    // Realtime can drop with no event, and a writer's six minutes pass with none: read again every 10 s.
    const poll = setInterval(() => {
      setNow(Date.now());
      if (document.visibilityState !== "hidden" && navigator.onLine !== false) void load().catch(() => undefined);
    }, 10_000);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(poll);
      stop();
    };
  }, [lectureId, load]);
  // A part lost to the connection can still be failing when the connection is
  // back (its request was in flight): then the phone writes on once the round stops.
  const resumeWhenStopped = useRef(false);
  useEffect(() => {
    if (!round || round.running) return;
    const again = resumeWhenStopped.current;
    resumeWhenStopped.current = false;
    void load()
      .then(() => {
        if (again && navigator.onLine !== false) resumeRef.current();
      })
      .catch(() => undefined);
  }, [round?.running]);
  // Back online: read again, and when this phone was writing the set and its
  // round stopped meanwhile (a part lost to the connection), write on.
  const wasOff = useRef(false);
  useEffect(() => {
    if (!online) {
      wasOff.current = true;
      return;
    }
    if (!wasOff.current) return;
    wasOff.current = false;
    void load()
      .then(() => {
        const r = roundRef.current;
        if (r && !r.running) resumeRef.current();
        else if (r?.running) resumeWhenStopped.current = true;
      })
      .catch(() => undefined);
  }, [online]);

  // Drafts the server kept while this phone wrote them (section L's auto-keep) are kept at once.
  const shown = useMemo(() => withKept(drafts, local.kept), [drafts, local.kept]);
  // "מפת הסט": a place per question (make.ts), a draft this phone sent to be reworded already being rewritten.
  const places = useMemo(() => placesOf(batches, shown, now, asked), [batches, shown, now, asked]);
  const c = useMemo(() => slotCounts(places), [places]);
  const failedBatches = batches.filter((b) => b.status === "failed");
  const budgetCode = local.error && BUDGET_CODES.has(local.error) ? local.error : failedBatches.find((b) => b.error && BUDGET_CODES.has(b.error))?.error ?? null;
  const canWrite = !running && batches.some((b) => writable(b, now)) && (failedBatches.length > 0 || !writingSomewhere(batches, now));
  const paused = !running && c.coming > 0 && canWrite && !failedBatches.length;
  const mine = request?.created_by === ctx.userId;
  const done = places.length > 0 && c.coming === 0;
  // Nothing is being written and some questions are not: never "בדרך" then.
  const stopped = paused || Boolean(budgetCode);
  // A set's checked questions still to keep: the author's device keeps them once writing ends
  // (none when the server's auto-keep has kept them all).
  const toKeep = shown.some((d) => d.status === "pending" && readyDraft(d));
  const autoKeep = Boolean(set && mine && request && done && !running);

  // The live region: the first ready question, each quarter, the end.
  const lastStep = useRef<number | null>(null);
  useEffect(() => {
    if (phase !== "ready") return;
    const s = progressStep(c.ready, c.total);
    if (lastStep.current === null) {
      lastStep.current = s;
      return;
    }
    if (s > lastStep.current) setSaid(s === 4 ? `${SETS.gen.done}. ${genCount(c.ready, 0)}` : genProgressSaid(c.ready, c.total));
    lastStep.current = s;
  }, [c.ready, c.total, phase]);

  const resume = () => {
    if (!request) return;
    const ids = batchesRef.current.filter((b) => writable(b, Date.now())).map((b) => b.id);
    if (ids.length) void writeRequest(lectureId, request.id, ids).catch(() => undefined);
  };
  const roundRef = useRef(round);
  roundRef.current = round;
  const resumeRef = useRef(resume);
  resumeRef.current = resume;
  const start = async () => {
    if (!request || starting || c.solvable < 1) return;
    setStarting(true);
    setStartError("");
    try {
      // The checked questions enter the group's bank with one tap (D3), then a round of the lecture's new ones.
      // Those the server's auto-keep kept are in already; the rest may not fit any more (150 a lecture).
      if (toKeep) await keepAll(request.id).catch((e: unknown) => keptAnyway(e, shown));
      if (set) {
        // A set: its own questions, in its order (questions ready later join the round, "להוסיף לסט").
        const r = { v: "practice" as const, s: `k.${set.id}` };
        requestStart(ctx.userId, r, false);
        ctx.go(r);
        return;
      }
      const r = { v: "practice" as const, l: lectureId, s: `l.${lectureId}`, n: roundSize(c.solvable) };
      requestStart(ctx.userId, r, false, { sources: ["new"], parts: request.parts });
      ctx.go(r);
    } catch (e) {
      setStartError(setFail(codeOf(e)));
      setStarting(false);
    }
  };

  // Auto-keep ships off (OD15): when writing ends, the author's device keeps the
  // checked questions itself (the keep all of "להתחיל לפתור"), so the set fills,
  // the group hears about it (set_shared) and the shelf never shows it empty.
  // Once, and again only after a failure.
  const keeping = useRef(false);
  useEffect(() => {
    if (!autoKeep || !toKeep || keeping.current || !request) return;
    keeping.current = true;
    keepAll(request.id)
      .catch((e: unknown) => keptAnyway(e, shown))
      .then(() => load())
      .then(() => set?.onDone?.())
      .catch(() => {
        keeping.current = false;
      });
  }, [autoKeep, toKeep, request?.id]);

  // A set's page takes over once nothing is being written any more (and, on the
  // author's device, once the checked questions are kept).
  const doneOnce = useRef(false);
  useEffect(() => {
    if (!set?.onDone || !done || running || doneOnce.current) return;
    if (autoKeep && toKeep) return;
    doneOnce.current = true;
    set.onDone();
  }, [done, running, set, autoKeep, toKeep]);
  const head = (
    <>
      <Head back={<BackLink go={ctx.go} fallback={set ? { v: "sets" } : { v: "practice", l: lectureId }} />} title={done && !c.notwritten ? genDoneTitle(title) : genTitle(title)} />
      {set?.by && !mine ? <p className="a-small a-muted mk-by">{set.by}</p> : null}
    </>
  );
  if (phase === "loading") return <Loading />;
  if (phase === "none" || phase === "error") {
    return (
      <main className="make-progress">
        {head}
        <p className={phase === "error" ? "a-error" : "a-muted"} role={phase === "error" ? "alert" : undefined}>
          {phase === "error" ? SETS.gen.loadFail : SETS.gen.notFound}
        </p>
        {phase === "error" ? (
          <button type="button" className="a-btn" onClick={() => void load().catch(() => setPhase("error"))}>
            {SETS.make.retry}
          </button>
        ) : (
          <RouteLink to={{ v: "practice", l: lectureId, x: "new" }} go={ctx.go} className="a-btn">
            {SETS.entry}
          </RouteLink>
        )}
      </main>
    );
  }

  const list = places.map((m) => m.key);
  const byKey = new Map(places.map((m) => [m.key, m] as const));
  const budgetText = budgetCode ? (BLOCK_TEXT[blockOfCode(budgetCode) ?? "cap"] ?? SETS.make.cap) : null;
  /** A part not written: written again from here now, later (this phone is writing, or offline), or never (it gave up). */
  const retryOf = (b: RequestBatch): "now" | "later" | "never" => (!writable(b, now) ? "never" : running || !online ? "later" : "now");
  const retryPart = (b: RequestBatch) => {
    if (!request) return;
    const ids = batchesRef.current.filter((x) => x.part_idx === b.part_idx && writable(x, Date.now())).map((x) => x.id);
    if (ids.length) void writeRequest(lectureId, request.id, ids).catch(() => undefined);
  };
  const askedOne = (id: string) => setAsked((x) => new Set(x).add(id));
  const rewordDone = (id: string, error?: string) => {
    const drop = () =>
      setAsked((x) => {
        const n = new Set(x);
        n.delete(id);
        return n;
      });
    if (error) {
      drop();
      ctx.say(failText(error, "practice"));
    }
    void load()
      .catch(() => undefined)
      .finally(drop);
  };
  // A row's own action: "✓ להשאיר בסט" on one the check never reached, "↻ לנסח מחדש" (its note from what the check found) on a failed one.
  const keepOne = async (m: MakingPlace) => {
    if (!m.draft || quickBusy) return;
    setQuickBusy(m.key);
    try {
      await keepDraft(m.draft.id);
      await load().catch(() => undefined);
      ctx.say(SETS.map.kept);
    } catch (e) {
      ctx.say(failText(codeOf(e), "practice"));
    } finally {
      setQuickBusy(null);
    }
  };
  const rewordOne = (m: MakingPlace, d: DraftRow) => {
    if (quickBusy) return;
    setQuickBusy(m.key);
    checkDetail(d.id)
      .then(
        (det) => setReword({ draft: d, note: rewordNote(det) }),
        () => setReword({ draft: d, note: "" }),
      )
      .finally(() => setQuickBusy(null));
  };
  const quickOf = (m: MakingPlace): Place["quick"] => {
    const d = m.draft;
    if (!d || d.status !== "pending") return null;
    if (m.state === "unchecked") return { label: SETS.map.keep, run: () => void keepOne(m), disabled: quickBusy !== null };
    if (m.state === "failed" && !d.series) return { label: SETS.map.reword, run: () => rewordOne(m, d), disabled: quickBusy !== null };
    return null;
  };
  const view = places.map((m) => placeView(m, quickOf(m)));
  const parts = partsOf(places, view);
  const filters: Filter[] = [
    { id: "all", label: SETS.map.all, n: places.length },
    { id: "ready", label: SETS.map.chip.ready, n: c.ready, dot: "ok" },
    { id: "decide", label: SETS.map.chip.decide, n: c.decide, dot: "warn" },
    { id: "coming", label: SETS.map.chip.coming, n: c.coming, dot: "busy" },
    { id: "notwritten", label: SETS.map.chip.notwritten, n: c.notwritten, dot: "bad" },
  ];
  const decideKeys = places.filter((m) => m.state === "failed" || m.state === "unchecked").map((m) => m.key);
  // The parts whose writing stopped (not the budget's, which has its own words above).
  const stoppedParts: Array<{ key: string; name: string; n: number; batch: RequestBatch; retry: "now" | "later" | "never" }> = [];
  for (const m of places) {
    if (m.state !== "notwritten" || m.why !== "failed") continue;
    const k = String(m.batch.part_idx);
    const x = stoppedParts.find((y) => y.key === k);
    if (x) x.n += 1;
    else stoppedParts.push({ key: k, name: m.part, n: 1, batch: m.batch, retry: "never" });
  }
  for (const x of stoppedParts) {
    const ways = batches.filter((b) => b.part_idx === x.batch.part_idx && b.status === "failed").map(retryOf);
    x.retry = ways.includes("now") ? "now" : ways.includes("later") ? "later" : "never";
  }
  const needs = c.decide > 0 || (!budgetCode && stoppedParts.length > 0);

  return (
    <main className="make-progress">
      {head}
      {running ? <aside className="a-callout mk-keep">{SETS.gen.keepOpen}</aside> : null}

      <section className="mk-hero">
        <Ring ready={c.ready} total={c.total} />
        <div className="mk-hero-t">
          <h2 className="a-h2 mk-count">{genCount(c.ready, c.coming, stopped)}</h2>
          <p className="a-small a-muted mk-of">{genOfTotal(c.total, c.notwritten)}</p>
          {stopped && c.ready > 0 ? <p className="a-small a-muted">{SETS.gen.stoppedNote}</p> : null}
        </div>
      </section>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>

      {!online ? (
        <p className="a-small mk-offline" role="status">
          {SETS.gen.offline}
          {c.coming ? ` ${SETS.gen.offlineGoesOn}` : ""}
        </p>
      ) : null}
      {budgetCode ? (
        <div className="a-callout warn mk-budget" role="status">
          <b>{genBudgetStop(c.ready)}</b>
          <p className="a-small">{budgetText}</p>
        </div>
      ) : paused ? (
        <div className="a-callout mk-paused" role="status">
          <b>{SETS.gen.paused}</b>
          <div className="a-row">
            <button type="button" className="a-btn" onClick={resume} disabled={!online}>
              {SETS.gen.resume}
            </button>
          </div>
        </div>
      ) : null}

      {needs ? (
        <section className="a-card qs-needs" aria-label={SETS.map.needsLabel}>
          {c.decide > 0 ? (
            <div className="qs-need" data-k="decide">
              <div className="qs-need-t">
                <b>{needsDecide(c.decide)}</b>
                <span className="a-small">{needsDecideWhy(c.failed, c.unchecked)}</span>
              </div>
              <button type="button" className="a-btn primary" onClick={() => decideKeys.length && setSheet({ keys: decideKeys, start: decideKeys[0], queue: true })}>
                {c.decide === 1 ? SETS.map.reviewOne : SETS.map.review}
              </button>
            </div>
          ) : null}
          {budgetCode
            ? null
            : stoppedParts.map((x) => (
                <div key={x.key} className="qs-need" data-k="part">
                  <div className="qs-need-t">
                    <b>{needsNotWritten(x.n)}</b>
                    <span className="a-small">{x.retry === "never" ? `${needsPart(x.name)} ${SETS.map.gaveUp}` : needsPart(x.name)}</span>
                  </div>
                  {x.retry === "never" ? null : (
                    <button
                      type="button"
                      className="a-btn"
                      disabled={x.retry !== "now"}
                      onClick={() => {
                        retryPart(x.batch);
                        ctx.say(SETS.map.retried);
                      }}
                    >
                      {SETS.map.retry}
                    </button>
                  )}
                </div>
              ))}
        </section>
      ) : null}

      <div className="qs-mapgrid">
        <SetMap parts={parts} current={current} onOpen={(k) => setSheet({ keys: list, start: k, queue: false })} />
        <div className="qs-listcol">
          <SetList places={view} filters={filters} filter={filter} onFilter={setFilter} onOpen={(k, keys) => setSheet({ keys, start: k, queue: false })} />
          {c.solvable > 0 || c.decide > 0 ? (
            <RouteLink to={{ v: "practice", l: lectureId, x: "review", r: requestId }} go={ctx.go} className="a-small a-link mk-review">
              {SETS.gen.review} ‹
            </RouteLink>
          ) : null}
        </div>
      </div>

      {startError ? (
        <p className="a-error" role="alert">
          {startError}
        </p>
      ) : null}
      {c.solvable > 0 ? (
        <StickyActions>
          <div className="mk-start-wrap">
            <button type="button" className="a-btn primary wide mk-start-btn" disabled={starting} onClick={() => void start()}>
              {genStart(c.solvable)}
            </button>
            <p className="a-small a-muted mk-start-note">{!toKeep && shown.some((d) => d.status === "kept") ? SETS.gen.startNoteKept : SETS.gen.startNote}</p>
          </div>
        </StickyActions>
      ) : null}

      <Suspense fallback={null}>
        {sheet ? (
          <MakingSheet
            ctx={ctx}
            lectureId={lectureId}
            places={byKey}
            total={places.length}
            keys={sheet.keys}
            start={sheet.start}
            queue={sheet.queue}
            budgetText={budgetText}
            retry={retryOf}
            onRetry={retryPart}
            onAsked={askedOne}
            onRewordDone={rewordDone}
            reload={load}
            onCurrent={setCurrent}
            onClose={() => setSheet(null)}
          />
        ) : null}
        {reword ? (
          <RewordSheet
            draft={reword.draft}
            lectureId={lectureId}
            initialNote={reword.note}
            onClose={() => setReword(null)}
            onSent={() => {
              askedOne(reword.draft.id);
              ctx.say(SETS.map.reworded);
            }}
            onDone={(e) => rewordDone(reword.draft.id, e)}
          />
        ) : null}
      </Suspense>
    </main>
  );
}

/* ── "מפת הסט" while the set is made ── */

const BADGE: Record<SlotState, string> = { ready: "✓", failed: "!", unchecked: "?", rewriting: "↻", checking: "…", writing: "✎", queued: "", notwritten: "✕", removed: "" };
const TONE: Record<SlotState, PlaceTone> = { ready: "ok", failed: "warn", unchecked: "warn", rewriting: "warn", checking: "busy", writing: "busy", queued: "busy", notwritten: "bad", removed: "plain" };
/** The filter a place is under (besides "הכול"). */
const GROUP: Record<SlotState, string | null> = { ready: "ready", failed: "decide", unchecked: "decide", rewriting: "coming", checking: "coming", writing: "coming", queued: "coming", notwritten: "notwritten", removed: null };

/** The set's places as this screen shows them: the slots (make.ts), keyed by
 *  their batch and their order in it (stable across reads), with their
 *  drafts; one this phone sent to be reworded is being rewritten already. */
function placesOf(batches: readonly RequestBatch[], drafts: readonly DraftRow[], now: number, asked: ReadonlySet<string>): MakingPlace[] {
  const byId = new Map(drafts.map((d) => [d.id, d] as const));
  const byBatch = new Map(batches.map((b) => [b.id, b] as const));
  const nth = new Map<string, number>();
  const out: MakingPlace[] = [];
  for (const s of slotsOf(batches, drafts, now)) {
    const b = byBatch.get(s.batch);
    if (!b) continue;
    const i = nth.get(b.id) ?? 0;
    nth.set(b.id, i + 1);
    const d = s.draft ? (byId.get(s.draft) ?? null) : null;
    const steps = d?.series
      ? drafts.filter((x) => x.series === d.series && x.batch_id === d.batch_id && x.status === d.status).sort((x, y) => (x.step ?? 1) - (y.step ?? 1))
      : d
        ? [d]
        : [];
    const leased = steps.some((x) => Boolean(x.lease_until && Date.parse(x.lease_until) > now));
    const sent = Boolean(d && d.status === "pending" && asked.has(d.id));
    const state: SlotState = sent && (s.state === "failed" || s.state === "unchecked" || s.state === "ready") ? "rewriting" : s.state;
    out.push({ key: `${b.id}:${i}`, n: s.n, state, checked: s.checked, why: s.why, reworded: sent || leased, draft: d, steps, batch: b, part: b.heading || `חלק ${b.part_idx + 1}` });
  }
  return out;
}

/** A place as the map and the list show it. */
function placeView(m: MakingPlace, quick: Place["quick"]): Place {
  // A question kept without the check is in the set: "בסט", not "נבדקה".
  const kept = m.state === "ready" && !m.checked;
  const name = kept ? SETS.map.keptUnchecked : SETS.gen.tile[m.state];
  const tip = kept ? SETS.map.tip.keptUnchecked : m.state === "notwritten" && (m.why === "rejected" || m.why === "short") ? SETS.map.tip[m.why] : SETS.map.tip[m.state];
  const d = m.draft;
  const group = GROUP[m.state];
  return {
    key: m.key,
    n: m.n,
    s: m.state,
    badge: BADGE[m.state],
    spin: m.state === "rewriting",
    label: `${mapHead(m.n)}: ${name}`,
    tip,
    status: [{ text: name, tone: TONE[m.state] }],
    type: d ? typeName(d.style, d.kind) : null,
    slide: d?.slides.length ? Math.min(...d.slides) : null,
    stem: d ? plainStem(d.vignette, d.question) : null,
    empty: m.state === "writing" ? SETS.map.pending.writing : m.state === "queued" ? SETS.map.pending.queued : m.state === "notwritten" ? tip : undefined,
    groups: group ? [group] : [],
    quick,
  };
}

/** The map's parts: a part's batches together, under its heading and slides. */
function partsOf(places: readonly MakingPlace[], view: readonly Place[]): MapPart[] {
  const out: MapPart[] = [];
  places.forEach((m, i) => {
    const k = String(m.batch.part_idx);
    let p = out.find((x) => x.key === k);
    if (!p) {
      p = { key: k, name: m.part, slides: mapSlides(m.batch.slide_from, m.batch.slide_to), places: [] };
      out.push(p);
    }
    p.places.push(view[i]);
  });
  return out;
}
