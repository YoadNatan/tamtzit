import { useEffect, useRef, useState, type ReactNode } from "react";
import { isChoiceForm, isSetForm } from "../../../shared/study/forms";
import type { Ctx } from "../features/types";
import type { CheckDetail } from "../lib/checkDetail";
import { failText } from "../lib/failText";
import { flags } from "../lib/flags";
import type { Slot, SlotState } from "../lib/make";
import { deleteFlag, feedbackFor, flagQuestion, listQuestionsByIds, setFeedbackFor, type Feedback, type PublicQuestion } from "../lib/practice";
import { checkDetail, keepDraft, removeDraft, type DraftRow, type RequestBatch } from "../lib/practice2";
import { setHidden } from "../lib/practiceSession";
import { LETTERS } from "../lib/questionText";
import { richText } from "../lib/rich";
import type { Band, SetResult } from "../lib/sets";
import type { MyChoice } from "../lib/sources";
import { askAbout, basedOn, checkAdvice, mapOf, mapQueue, notWrittenRetry, rewordNote, SETS, slideWord } from "../lib/setsCopy";
import { CheckLines, CheckWhy, DraftBody, RewordSheet } from "./DraftParts";
import FlagSheet from "./FlagSheet";
import PracticeQuestion from "./PracticeQuestion";
import { typeName } from "./SetParts";
import { Sheet, type SheetControl } from "./Shell";

/* ── The question's sheet ("מפת הסט"; the approved prototype, scratchpad set-ux) ──
 *
 * Loaded with the first tap on a square or a row (SetParts lists the
 * places). "שאלה 4 מתוך 14" (or, going over the decisions, "מחכה להחלטה ·
 * 2 מתוך 3"), the previous and the next (the buttons, ←/→ and a swipe), a
 * box that says in plain words where the question stands, the question
 * itself (never its key before the member answered it), the slide it is
 * based on with a way to it, and what can be done. While the set is made
 * (MakingSheet): keep, remove or reword a draft, a failed check's four
 * lines (study_draft_check_detail, read when it shows) with advice and the
 * reword's note filled from them, a part not written tried again. On a
 * ready set (ReadySheet): the member's latest answer against the key with
 * the explanations, the group's band, "לשאול" and "לדווח". */

const codeOf = (e: unknown) => (e instanceof Error ? e.message : String(e ?? ""));

/** The frame both sheets share: the title, ←/→, the body, the actions. */
function SheetFrame({
  title,
  at,
  count,
  onMove,
  onClose,
  foot,
  children,
}: {
  title: string;
  at: number;
  count: number;
  onMove: (at: number) => void;
  onClose: () => void;
  foot: (sheet: SheetControl) => ReactNode;
  children: (sheet: SheetControl) => ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const move = (d: number) => {
    const n = at + d;
    if (n >= 0 && n < count) onMove(n);
  };
  const moveRef = useRef(move);
  moveRef.current = move;
  // ← is the next one and → the previous (right to left), unless a field or a group of options has the keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const box = body.current?.closest(".a-sheet");
      const t = e.target instanceof Element ? e.target : null;
      if (!box || !t || !box.contains(t) || t.closest("input, textarea, select, [contenteditable='true'], [role=radiogroup], [role=slider]")) return;
      e.preventDefault();
      moveRef.current(e.key === "ArrowLeft" ? 1 : -1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  // Another place: from its top, the focus kept in the sheet when what had it is gone.
  useEffect(() => {
    body.current?.scrollTo?.({ top: 0 });
    const a = document.activeElement;
    if (!a || a === document.body) head.current?.focus({ preventScroll: true });
  }, [title]);
  const nav =
    count > 1 ? (
      <span className="qs-sh-nav">
        <button type="button" className="a-btn ghost icon" aria-label={SETS.map.prev} aria-disabled={at <= 0 || undefined} onClick={() => move(-1)}>
          →
        </button>
        <button type="button" className="a-btn ghost icon" aria-label={SETS.map.next} aria-disabled={at >= count - 1 || undefined} onClick={() => move(1)}>
          ←
        </button>
      </span>
    ) : null;
  return (
    <Sheet
      label={title}
      className="qs-sheet"
      onClose={onClose}
      head={
        <>
          <h2 ref={head} tabIndex={-1} className="qs-sh-title">
            {title}
          </h2>
          {nav}
        </>
      }
    >
      {(sheet) => {
        const actions = foot(sheet);
        return (
          <>
            <div
              ref={body}
              className="qs-sh-body"
              onTouchStart={(e) => {
                const t = e.touches[0];
                touch.current = t ? { x: t.clientX, y: t.clientY } : null;
              }}
              onTouchEnd={(e) => {
                const s = touch.current;
                const t = e.changedTouches[0];
                touch.current = null;
                if (!s || !t) return;
                const dx = t.clientX - s.x;
                if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(t.clientY - s.y)) move(dx < 0 ? 1 : -1);
              }}
            >
              <p className="sr-only" role="status">
                {title}
              </p>
              {children(sheet)}
            </div>
            {actions ? <div className="qs-sh-foot">{actions}</div> : null}
          </>
        );
      }}
    </Sheet>
  );
}

type Tone = "ok" | "warn" | "bad" | "busy" | "plain" | "hard";
/** Where the question stands, in plain words. */
function Box({ tone, title, children }: { tone: Tone; title?: string; children?: ReactNode }) {
  return (
    <div className="qs-box" data-t={tone}>
      {title ? <b className="t">{title}</b> : null}
      {children}
    </div>
  );
}

/** "מבוסס על שקף 6 · Loop diuretics" and the way to the slide. */
function Source({ slide, part, open }: { slide: number | null; part: string; open: (() => void) | null }) {
  if (!slide) return null;
  return (
    <div className="qs-src">
      <span className="a-small" dir="auto">
        {basedOn(slide, part)}
      </span>
      {open ? (
        <button type="button" className="a-link qs-open-slide" onClick={open}>
          {SETS.map.openSlide} ‹
        </button>
      ) : null}
    </div>
  );
}

/** The type and the slide over the question. */
function Meta({ type, slide }: { type: string; slide: number | null }) {
  return (
    <p className="qs-rq-top">
      <span>{type}</span>
      {slide ? <span className="qs-stag">{slideWord(slide)}</span> : null}
    </p>
  );
}

/* ─────────────────────────── the set being made ─────────────────────────── */

/** A place as the making screen read it last (MakeProgress). */
export type MakingPlace = {
  key: string;
  n: number;
  state: SlotState;
  /** The check solved it (a kept one may be in the set unchecked). */
  checked: boolean;
  why: Slot["why"];
  /** A member's reword holds it (sent from this phone, or another phone's lease). */
  reworded: boolean;
  /** The draft in the place (a staged case's first step) and its steps. */
  draft: DraftRow | null;
  steps: DraftRow[];
  batch: RequestBatch;
  part: string;
};

type Detail = { phase: "loading" | "ready" | "error"; detail: CheckDetail | null };

const TONE: Record<SlotState, Tone> = {
  ready: "ok",
  failed: "warn",
  unchecked: "warn",
  rewriting: "warn",
  checking: "busy",
  writing: "busy",
  queued: "busy",
  notwritten: "bad",
  removed: "plain",
};

export function MakingSheet({
  ctx,
  lectureId,
  places,
  total,
  keys: firstKeys,
  start,
  queue,
  budgetText,
  retry,
  onRetry,
  onAsked,
  onRewordDone,
  reload,
  onCurrent,
  onClose,
}: {
  ctx: Ctx;
  lectureId: string;
  /** Every place by key, as the screen read them last. */
  places: ReadonlyMap<string, MakingPlace>;
  /** The places on the map ("שאלה 4 מתוך 14"). */
  total: number;
  /** The keys the sheet moves through, and the one it opens on. */
  keys: string[];
  start: string;
  /** "לעבור עליהן": the places waiting for a decision; each one decided leaves the list. */
  queue: boolean;
  /** The budget's words when it stopped the set (never a price). */
  budgetText: string | null;
  /** A part not written: written again from here now, once this phone stops writing or is online, or never (it gave up). */
  retry: (b: RequestBatch) => "now" | "later" | "never";
  onRetry: (b: RequestBatch) => void;
  onAsked: (draftId: string) => void;
  onRewordDone: (draftId: string, error?: string) => void;
  reload: () => Promise<void>;
  onCurrent: (key: string | null) => void;
  onClose: () => void;
}) {
  const [keys, setKeys] = useState(firstKeys);
  const [at, setAt] = useState(() => Math.max(0, firstKeys.indexOf(start)));
  const [decided, setDecided] = useState(0);
  const [busy, setBusy] = useState(false);
  const [reword, setReword] = useState<{ draft: DraftRow; note: string } | null>(null);
  const [details, setDetails] = useState<Record<string, Detail>>({});
  const ctl = useRef<SheetControl | null>(null);
  const key = keys[Math.min(at, keys.length - 1)] ?? null;
  const p = key ? places.get(key) : undefined;
  const d = p?.draft ?? null;
  const staged = Boolean(d?.series) || (p?.steps.length ?? 0) > 1;
  const failedStep = p?.steps.find((x) => x.check_state === "failed") ?? null;
  const detailOf = failedStep ? details[failedStep.id] : undefined;

  useEffect(() => {
    onCurrent(key);
  }, [key]);
  useEffect(() => () => onCurrent(null), []);
  // A failed check's four lines: read when the place shows (once per draft).
  useEffect(() => {
    if (p?.state !== "failed" || !failedStep || details[failedStep.id]) return;
    const id = failedStep.id;
    setDetails((x) => ({ ...x, [id]: { phase: "loading", detail: null } }));
    checkDetail(id).then(
      (detail) => setDetails((x) => ({ ...x, [id]: { phase: "ready", detail } })),
      () => setDetails((x) => ({ ...x, [id]: { phase: "error", detail: null } })),
    );
  }, [failedStep?.id, p?.state]);

  /** After a decision: the next one waiting (the list over: closed), and the toast. */
  const decidedOne = (done: string) => {
    if (!queue || !key) return ctx.say(done);
    const rest = keys.filter((k) => k !== key);
    setDecided((n) => n + 1);
    if (!rest.length) {
      ctl.current?.close();
      return ctx.say(`${done} ${SETS.map.queueDone}`);
    }
    setKeys(rest);
    setAt((a) => Math.min(a, rest.length - 1));
    ctx.say(done);
  };
  const act = async (run: () => Promise<unknown>, done: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await run();
      await reload().catch(() => undefined);
      decidedOne(done);
    } catch (e) {
      ctx.say(failText(codeOf(e), "practice"));
    } finally {
      setBusy(false);
    }
  };

  const title = queue ? mapQueue(decided + Math.min(at, keys.length - 1) + 1, decided + keys.length) : mapOf(p?.n ?? 1, total);
  const slide = d?.slides.length ? Math.min(...d.slides) : null;
  const toSlide = (sheet: SheetControl) => (slide ? () => sheet.closeThen(() => ctx.go({ v: "lecture", l: lectureId, slide })) : null);

  const box = (): ReactNode => {
    if (!p) return <Box tone="plain" title={SETS.map.noQuestion} />;
    const [t, text] = SETS.map.box[p.state];
    switch (p.state) {
      case "ready": {
        const [kt, ktext] = p.checked ? [t, text] : SETS.map.box.keptUnchecked;
        return (
          <Box tone={p.checked ? "ok" : "plain"} title={kt}>
            <p className="a-small">{ktext}</p>
          </Box>
        );
      }
      case "failed":
        return (
          <Box tone="warn" title={t}>
            {!failedStep || detailOf?.phase === "loading" || !detailOf ? (
              <p className="a-small a-muted">{SETS.map.loading}</p>
            ) : detailOf.phase === "error" ? (
              <p className="a-small">{SETS.map.loadFail}</p>
            ) : detailOf.detail ? (
              <CheckLines d={failedStep} detail={detailOf.detail} />
            ) : null}
            {detailOf?.phase === "loading" ? null : <p className="qs-advice">{checkAdvice(detailOf?.detail ?? null)}</p>}
          </Box>
        );
      case "rewriting": {
        const [rt, rtext] = p.reworded ? SETS.map.box.rewordAsked : [t, text];
        return (
          <Box tone="warn" title={rt}>
            <p className="a-small">{rtext}</p>
            {failedStep && !p.reworded ? <CheckWhy d={failedStep} /> : null}
          </Box>
        );
      }
      case "unchecked":
        return (
          <Box tone="warn" title={t}>
            <p className="a-small">{text}</p>
            <p className="a-small a-muted">{SETS.map.uncheckedJoins}</p>
          </Box>
        );
      case "notwritten": {
        const line =
          p.why === "rejected"
            ? SETS.map.rejected
            : p.why === "short"
              ? SETS.map.short
              : budgetText
                ? budgetText
                : retry(p.batch) === "never"
                  ? SETS.map.gaveUp
                  : notWrittenRetry(p.part);
        return (
          <Box tone="bad" title={t}>
            <p className="a-small">{line}</p>
          </Box>
        );
      }
      default:
        return (
          <Box tone={TONE[p.state]} title={t}>
            {text ? <p className="a-small">{text}</p> : null}
          </Box>
        );
    }
  };

  const question = (): ReactNode => {
    if (!p || !d) return <div className="qs-sh-none">{p?.state === "notwritten" ? SETS.map.noQuestion : SETS.map.notYet}</div>;
    return (
      <div className="qs-sh-q">
        <Meta type={typeName(d.style, d.kind)} slide={slide} />
        {p.steps.map((x, k) => {
          const lead = k > 0 && x.layout?.kind === "steps" ? Math.min(x.layout.lead, x.vignette.length) : 0;
          const story = x.vignette.slice(lead).trim();
          return (
            <div key={x.id} className="qs-sh-step">
              {staged ? <span className="a-chip qs-stepno">{`שלב ${x.step ?? k + 1} מתוך ${p.steps.length}`}</span> : null}
              {story ? (
                <p className="a-para" dir="rtl">
                  {richText(story, `v${x.id}`)}
                </p>
              ) : null}
              <p className="qs-sh-lead" dir="rtl">
                {richText(x.question, `q${x.id}`)}
              </p>
              <DraftBody d={x} groupId={ctx.group.id} open />
            </div>
          );
        })}
      </div>
    );
  };

  const foot = (sheet: SheetControl): ReactNode => {
    ctl.current = sheet;
    if (!p) return null;
    const remove = d ? (
      <button key="rm" type="button" className="a-btn ghost qs-remove" disabled={busy} onClick={() => void act(() => removeDraft(d.id), SETS.map.removed)}>
        {SETS.map.remove}
      </button>
    ) : null;
    const pending = d?.status === "pending";
    switch (p.state) {
      case "ready":
        return pending && d ? (
          <>
            {staged ? null : (
              <button type="button" className="a-btn" disabled={busy} onClick={() => setReword({ draft: d, note: "" })}>
                {SETS.map.reword}
              </button>
            )}
            {remove}
          </>
        ) : null;
      case "failed":
        return d ? (
          <>
            {staged ? null : (
              <button
                type="button"
                className="a-btn primary"
                disabled={busy || detailOf?.phase === "loading"}
                onClick={() => setReword({ draft: d, note: rewordNote(detailOf?.detail ?? null) })}
              >
                {SETS.map.rewordFix}
              </button>
            )}
            {remove}
          </>
        ) : null;
      case "unchecked":
        return pending && d ? (
          <>
            <button type="button" className="a-btn primary" disabled={busy} onClick={() => void act(() => keepDraft(d.id), SETS.map.kept)}>
              {SETS.map.keep}
            </button>
            {staged ? null : (
              <button type="button" className="a-btn" disabled={busy} onClick={() => setReword({ draft: d, note: "" })}>
                {SETS.map.reword}
              </button>
            )}
            {remove}
          </>
        ) : null;
      case "notwritten":
        return p.why === "failed" && !budgetText && retry(p.batch) !== "never" ? (
          <button
            type="button"
            className="a-btn primary"
            disabled={retry(p.batch) !== "now"}
            onClick={() => {
              onRetry(p.batch);
              ctx.say(SETS.map.retried);
            }}
          >
            {SETS.map.retry}
          </button>
        ) : null;
      default:
        return null;
    }
  };

  return (
    <>
      <SheetFrame title={title} at={Math.min(at, keys.length - 1)} count={keys.length} onMove={setAt} onClose={onClose} foot={foot}>
        {(sheet) => (
          <>
            {box()}
            {question()}
            <Source slide={slide} part={p?.part ?? ""} open={toSlide(sheet)} />
          </>
        )}
      </SheetFrame>
      {reword ? (
        <RewordSheet
          draft={reword.draft}
          lectureId={lectureId}
          initialNote={reword.note}
          onClose={() => setReword(null)}
          onSent={() => {
            onAsked(reword.draft.id);
            decidedOne(SETS.map.reworded);
          }}
          onDone={(e) => onRewordDone(reword.draft.id, e)}
        />
      ) : null}
    </>
  );
}

/* ─────────────────────────── a ready set ─────────────────────────── */

/** A question of a ready set as its page read it (SetPage). */
export type ReadyPlace = {
  key: string;
  n: number;
  q: PublicQuestion;
  /** The member's latest answer to it (study_my_latest). */
  result: SetResult;
  band: Band | null;
  part: string;
  /** Files with weights (section WT 1): the option the member picked last, their own (study_my_choices). */
  choice?: MyChoice | null;
};

export function ReadySheet({
  ctx,
  places,
  total,
  keys,
  start,
  onPatch,
  onCurrent,
  onClose,
}: {
  ctx: Ctx;
  places: ReadonlyMap<string, ReadyPlace>;
  total: number;
  keys: string[];
  start: string;
  /** A question changed here (a flag sent or deleted, hidden by two flags). */
  onPatch: (id: string, f: (q: PublicQuestion) => PublicQuestion) => void;
  onCurrent: (key: string | null) => void;
  onClose: () => void;
}) {
  const [at, setAt] = useState(() => Math.max(0, keys.indexOf(start)));
  const [feedback, setFeedback] = useState<Record<string, { phase: "loading" | "ready" | "error"; fb: Feedback | null }>>({});
  const [flagging, setFlagging] = useState(false);
  const key = keys[at] ?? null;
  const p = key ? places.get(key) : undefined;
  const q = p?.q;
  const form = flags.qtypes ? (q?.form ?? "one") : "one";
  const choice = isChoiceForm(form);
  const answered = Boolean(p && p.result !== "none");
  const got = q ? feedback[q.id] : undefined;

  useEffect(() => {
    onCurrent(key);
  }, [key]);
  useEffect(() => () => onCurrent(null), []);
  // The key and the explanations, read once the question shows (only for one already answered).
  useEffect(() => {
    if (!q || !answered || !choice || feedback[q.id]) return;
    const id = q.id;
    setFeedback((x) => ({ ...x, [id]: { phase: "loading", fb: null } }));
    (isSetForm(form) ? setFeedbackFor([id]) : feedbackFor([id])).then(
      (all) => setFeedback((x) => ({ ...x, [id]: all[id] ? { phase: "ready", fb: all[id] } : { phase: "error", fb: null } })),
      () => setFeedback((x) => ({ ...x, [id]: { phase: "error", fb: null } })),
    );
  }, [q?.id, answered, choice]);

  const slide = q?.slides.length ? Math.min(...q.slides) : null;
  const title = mapOf(p?.n ?? 1, total);
  const fb = got?.phase === "ready" ? got.fb : null;
  const myFlag = q?.study_question_flags?.find((f) => f.user_id === ctx.userId) ?? null;
  /** The key's letter for "לשאול" (a set question's is long: none). */
  const keyWord = fb && !isSetForm(form) && fb.answer >= 0 ? (form === "tap" ? (q?.options[fb.answer] ?? null) : (LETTERS[fb.answer] ?? null)) : null;

  const body = (sheet: SheetControl): ReactNode => {
    if (!p || !q) return <Box tone="plain" title={SETS.map.noQuestion} />;
    const toSlide = slide && q.lecture_id ? () => sheet.closeThen(() => ctx.go({ v: "lecture", l: q.lecture_id as string, slide })) : null;
    const band = p.band ? (
      <p className="qs-band-line a-small" data-band={p.band}>
        {SETS.map.group[p.band]}
      </p>
    ) : null;
    if (!answered || !choice) {
      return (
        <>
          <Box tone={p.result === "none" ? "plain" : p.result === "right" ? "ok" : p.result === "dontknow" ? "warn" : "bad"} title={SETS.map.result[p.result]}>
            {p.result === "none" ? <p className="a-small">{SETS.map.resultBox.none}</p> : null}
          </Box>
          {band}
          <div className="qs-sh-q">
            <Meta type={typeName(q.style, q.kind)} slide={slide} />
            {q.vignette.trim() ? (
              <p className="a-para" dir="rtl">
                {richText(q.vignette, `v${q.id}`)}
              </p>
            ) : null}
            <p className="qs-sh-lead" dir="rtl">
              {richText(q.question, `q${q.id}`)}
            </p>
            {choice ? <DraftBody d={{ ...q, form: q.form ?? "one" }} groupId={ctx.group.id} open /> : null}
          </div>
          <Source slide={slide} part={p.part} open={toSlide} />
        </>
      );
    }
    return (
      <>
        {got?.phase === "error" ? (
          <p className="a-small">{SETS.map.loadFail}</p>
        ) : !fb ? (
          <p className="a-small a-muted">{SETS.map.loading}</p>
        ) : (
          <PracticeQuestion
            q={q}
            feedback={fb}
            // The latest answer: right is the key itself; a wrong one's option is the member's own (study_my_choices,
            // files with weights), or none to mark (-1); "לא יודעים" is its own state, not a mistake's.
            chosen={isSetForm(form) ? (fb.choices ?? null) : p.result === "right" ? fb.answer : p.result === "dontknow" ? null : (p.choice?.choice ?? -1)}
            dontKnow={p.result === "dontknow"}
            noBet
            autoFocus={false}
            nameOf={ctx.nameOf}
            me={ctx.userId}
            onSlide={(n) => (q.lecture_id ? sheet.closeThen(() => ctx.go({ v: "lecture", l: q.lecture_id as string, slide: n })) : undefined)}
          />
        )}
        {band}
        <Source slide={slide} part={p.part} open={toSlide} />
      </>
    );
  };

  const foot = (sheet: SheetControl): ReactNode =>
    q ? (
      <>
        {flags.ask ? (
          <button
            type="button"
            className="a-btn"
            disabled={answered && choice && (!got || got.phase === "loading")}
            onClick={() => {
              const first = askAbout(q, answered ? keyWord : null);
              sheet.closeThen(() => ctx.go(q.lecture_id ? { v: "ask", l: q.lecture_id, first } : { v: "ask", first }));
            }}
          >
            {SETS.map.ask}
          </button>
        ) : null}
        <button type="button" className="a-btn ghost qs-flag" onClick={() => setFlagging(true)}>
          {SETS.map.flag}
        </button>
      </>
    ) : null;

  return (
    <>
      <SheetFrame title={title} at={at} count={keys.length} onMove={setAt} onClose={onClose} foot={foot}>
        {body}
      </SheetFrame>
      {flagging && q ? (
        <FlagSheet
          myFlag={myFlag}
          onClose={() => setFlagging(false)}
          onDelete={async (f) => {
            await deleteFlag(f.id);
            onPatch(q.id, (x) => ({ ...x, study_question_flags: (x.study_question_flags ?? []).filter((y) => y.id !== f.id) }));
          }}
          onSend={async (reason, note) => {
            // The row as stored, with its real id, so it can be deleted at once (finding Q5).
            const mine = await flagQuestion(q.id, reason, note);
            onPatch(q.id, (x) => ({ ...x, study_question_flags: [...(x.study_question_flags ?? []).filter((y) => y.id !== mine.id), mine] }));
            // A second member's counting flag hides it from everyone until it is checked against the slide.
            const [now] = await listQuestionsByIds([q.id]).catch(() => [] as PublicQuestion[]);
            if (now?.hidden_at) {
              onPatch(q.id, (x) => ({ ...x, hidden_at: now.hidden_at }));
              ctx.say(SETS.map.flagSecond);
            } else ctx.say(SETS.map.flagSent);
          }}
          onHide={() => {
            const id = q.id;
            setHidden(ctx.userId, id, true);
            ctx.say(SETS.map.hidden, { label: SETS.map.hiddenUndo, run: () => void setHidden(ctx.userId, id, false) });
          }}
        />
      ) : null}
    </>
  );
}
