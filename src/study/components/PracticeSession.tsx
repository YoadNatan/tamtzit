import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DoctorButton, openDoctor } from "../features/doctor";
import { TrapChip } from "../features/extras";
import { ASPECTS } from "../../../shared/study/aspects";
import { studyDay } from "../../../shared/study/day";
import type { ReviewRow } from "../../../shared/study/review";
import type { SmartPlan } from "../lib/smart";
import type { ScreenProps } from "../features/types";
import { paragraphPractice, practiceable } from "../lib/anchorTab";
import { getLecture, getSections, lectureTitles, listLectures, partTitles, type Lecture } from "../lib/api";
import { flags } from "../lib/flags";
import { courseKey } from "../../../shared/study/courseKey";
import { guideMark } from "../lib/guideMark";
import {
  answerQuestion,
  deleteFlag,
  flagQuestion,
  isActive,
  listCourseQuestions,
  listGroupQuestions,
  listLectureQuestions,
  listQuestionsByIds,
  myLatest,
  myMistakes,
  type Feedback,
  type Flag,
  type Latest,
  type Mistake,
  type PublicQuestion,
} from "../lib/practice";
import * as S from "../lib/practiceSession";
import { answerAny } from "../lib/answering";
import { isChoiceForm, isSetForm, toShownSet } from "../../../shared/study/forms";
import { getSignals, pulseReady } from "../lib/pulse";
import { shortName } from "../lib/questionText";
import { myDangerDue, myRewordings } from "../lib/progress";
import { BACK_LABEL, type Route } from "../lib/route";
import { examKindsOf, groupExams, keyOrigins, listExamQuestions, listQuestionsAll, mockGet, notCounted, type KeyOrigin } from "../lib/exams";
import { PageCrop } from "./ExamParts";
import { keepAll } from "../lib/practice2";
import { answerValue, answerValueInSet } from "../lib/sheetForms";
import {
  attemptFinish,
  attemptStart,
  mostLecture,
  myNamesPref,
  openSet,
  setLink,
  setNamesPref,
  setProgress,
  setRequests,
  setMistakeIds,
  setStats,
  shareSet,
  type Finish,
  type Stats,
} from "../lib/sets";
import { genAddReady, genAdded, setFail, SETS } from "../lib/setsCopy";
import SetStats from "./SetStats";
import FlagSheet from "./FlagSheet";
import PracticeQuestion from "./PracticeQuestion";
import { backTarget, Head, Loading, StickyActions } from "./Shell";
import SlideSheet from "./SlideSheet";
// The page crop's rules (PageCrop): a round opened straight from a link (a sheet's item with a
// figure, a twin reusing one, a course's or the mistakes' round) never loaded the review's sheet first.
import "../styles/exams.css";

/* Uploaded sheets' release A1 (VITE_STUDY_SHEETS_FORMS): an open or numeric
 * question, and an uploaded item's exact text, load with the first that needs them. */
const SheetAnswer = lazy(() => import("./SheetAnswer"));
const SheetText = lazy(() => import("./SheetText"));
/* Release B (VITE_STUDY_SIMILAR): similar questions after a wrong answer, for the whole sheet, and a twin's chip. */
const SimilarOffer = lazy(() => import("./SimilarSheet"));
const SheetSimilar = lazy(() => import("./SimilarSheet").then((m) => ({ default: m.SheetSimilar })));
const TwinChip = lazy(() => import("./SimilarSheet").then((m) => ({ default: m.TwinChip })));
/** Practice first's tip at a set's end (slice 1, T2; package PF, only with VITE_STUDY_PRACTICE_FIRST). */
const TipLine = lazy(() => import("./TipLine"));
/** A review step's end (slice 2; package RV, only with VITE_STUDY_REVIEW): when the lecture comes back. */
const ReviewEnd = lazy(() => import("./ReviewEnd"));
/** ״תרגול חכם״'s end, a line per topic (package SM, only with VITE_STUDY_SMART). */
const SmartEnd = lazy(() => import("./SmartEnd"));
/** An open or a numeric question (section O 2): answered in SheetAnswer, not by choosing. */
const sheetForm = (q: Pick<PublicQuestion, "form"> | undefined): boolean => Boolean(flags.sheetForms && q && (q.form === "open" || q.form === "numeric"));

/* ── A practice session, as approved (proposal/mockups/practice.html) ──
 *
 * ?v=practice&s=<key>&n=5|10|20|all: the questions pickQueue chooses for the
 * key (l.<lecture>, c.<course>, t.<topic>, m, m.<lecture>), within סבב חדש's
 * choice when it started one (from where, parts, style), one at a time. The
 * top bar says where it is ("תרגול · <lecture>", "4/15") over the progress
 * bar. A tap picks an option; the bet (ניחוש · נראה לי · על בטוח) comes
 * before "לבדוק", which sends both (p_confidence). The answer is the autopsy
 * (PracticeQuestion): the choice, the key, the rest, each with "מתי כן";
 * the bottom bar then has "לפסקה" (the paragraph in the summary), the flag
 * and "לשאלה הבאה". Each showing gets its own option order (review UX-2),
 * kept in sessionStorage with the session, so a reload comes back to the
 * same question in the same order. "מצב מבחן" holds the autopsies to the
 * end and gives each question a clock (review UX-22). Two flags hide a
 * question from everyone's practice: the toast says so when this flag was
 * the second. Slide tags open SlideSheet over the session (review UX-4). */

/** The part's name on "לפסקה": at most this many characters, cut at a word. */
const PART_LABEL_MAX = 24;

type Data = {
  byId: Record<string, PublicQuestion>;
  /** The scope's questions as loaded (for "סבב נוסף" and the end's count). */
  candidates: PublicQuestion[];
  latest: Latest;
  /** Open mistakes, plus this screen's own wrong answers. */
  mistakes: Mistake[];
  hidden: Set<string>;
  /** Q-2: what is due again and what is asked instead (sessions m and r.). */
  again: S.Again[];
  /** The danger list's questions among them (two right "על בטוח" to leave it). */
  danger: Set<string>;
  /** Past exams' items (sources.md, phase 2): where each key came from, and the exams' titles. */
  origins?: Map<string, { origin: KeyOrigin | null; conf: number | null }>;
  examTitles?: Record<string, string>;
  /** Uploaded sheets' items (release A1): each one's printed label and a numeric item's unit. */
  sheetExtras?: Record<string, { label: string; unit: string | null }>;
  /** Each upload's kind (release B: a sheet's items may have similar questions). */
  examKinds?: Record<string, "exam" | "sheet">;
  /** ״תרגול חכם״ (s.<group>, n.<lecture>.<part>): the plan the round started with, why each question comes. */
  smart?: SmartPlan | null;
};
const NO_AGAIN = { again: [] as S.Again[], danger: new Set<string>() };

/** Q-2 (§12.3.Q): for "הטעויות שלי" (m, m.<lecture>) the open mistakes from an
 *  earlier study day, each with the question to ask instead
 *  (study_my_rewordings: another question on its paragraph, else itself; a
 *  card on the paragraph is Today's, so a session asks the question); for
 *  r.<group> the danger list's rows due today first (ask_id), then those.
 *  Nothing without "הטעויות שלי" (release 1's m is the open mistakes alone). */
async function againOf(scope: S.Scope, groupId: string): Promise<{ again: S.Again[]; danger: Set<string> }> {
  if (!flags.mistakes || (scope.kind !== "mistakes" && scope.kind !== "again")) return NO_AGAIN;
  const [rew, due] = await Promise.all([myRewordings(groupId), scope.kind === "again" ? myDangerDue(groupId) : Promise.resolve([])]);
  const fromDanger = due.map((d) => ({ question_id: d.question_id, ask: d.ask_id || d.question_id, wrong_at: d.wrong_at }));
  const fromRew = rew.map((r) => ({ question_id: r.question_id, ask: r.ask_kind === "question" && r.ask_question ? r.ask_question : r.question_id, wrong_at: r.wrong_at }));
  return { again: [...fromDanger, ...fromRew], danger: new Set(due.map((d) => d.question_id)) };
}

const lectureOfQ = (q: Pick<PublicQuestion, "lecture_id" | "ref_lecture">) => q.lecture_id ?? q.ref_lecture;
const firstWords = (text: string, n = 8) => {
  const words = text.replace(/\*\*/g, "").trim().split(/\s+/);
  return words.length > n ? `${words.slice(0, n).join(" ")}…` : words.join(" ");
};
const codeOf = (e: unknown) => (e instanceof Error ? e.message : String(e ?? ""));

/** The scope's questions: every one, active or not (pickQueue takes the active ones).
 *  A review step's come from its row (study_my_review), read by the screen first,
 *  without those hidden on this device. */
async function scopeQuestions(scope: S.Scope, groupId: string, review?: ReviewRow | null, hidden?: ReadonlySet<string>, plan?: SmartPlan | null): Promise<PublicQuestion[]> {
  switch (scope.kind) {
    case "smart":
    case "part": {
      // ״תרגול חכם״ and a topic's round (docs/study/smart.md): the plan's questions, in its order.
      const ids = (plan?.picks ?? []).map((p) => p.id);
      const at = new Map(ids.map((x, i) => [x, i]));
      const qs = ids.length ? sheetSafe(await listQuestionsByIds(ids)) : [];
      return qs.sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
    }
    case "lecture":
      return listLectureQuestions(scope.lecture);
    case "course": {
      const lectures = await listLectures(groupId);
      // With VITE_STUDY_COURSES, a course's text as section S matches it
      // (courseKey): the course page's "(184)" counts the same lectures, and
      // "תרגול" groups them so. Without it, the exact text, as before.
      const same = flags.courses ? (c: string) => courseKey(c) === courseKey(scope.course) : (c: string) => c.trim() === scope.course;
      const own = await listCourseQuestions(lectures.filter((l) => same(l.course)).map((l) => l.id));
      if (!flags.exams) return own;
      // With past exams, the course's exam items too (sources.md B5: s=c includes them).
      const exams = (await groupExams(groupId).catch(() => [])).filter((e) => e.status === "ready" && same(e.course));
      return exams.length ? [...own, ...examItems(await listExamQuestions(exams.map((e) => e.id)).catch(() => []))] : own;
    }
    case "topic":
      return listGroupQuestions(groupId);
    case "exam":
      // A past exam, replayed in its own order with its options as printed (orderFor).
      return examItems(await listExamQuestions([scope.exam]));
    case "mockWrong": {
      // A simulation's mistakes (blanks too), in the simulation's order.
      const a = await mockGet(scope.attempt);
      const ids = (a.score?.items ?? []).filter((it) => it.counted && !it.correct).map((it) => it.id);
      return ids.length ? examItems(await listQuestionsAll(ids)) : [];
    }
    case "mistakes": {
      const [open, more] = await Promise.all([myMistakes(groupId, scope.lecture ?? undefined), againOf(scope, groupId)]);
      const ids = [...new Set([...open.map((m) => m.question_id), ...more.again.map((a) => a.ask)])];
      return ids.length ? sheetSafe(await listQuestionsByIds(ids)) : [];
    }
    case "again": {
      const { again } = await againOf(scope, groupId);
      const ids = [...new Set(again.flatMap((a) => [a.ask, a.question_id]))];
      return ids.length ? sheetSafe(await listQuestionsByIds(ids)) : [];
    }
    case "set": {
      // A practice set (docs/study/sets.md): its questions, in the set's order.
      const d = await openSet(scope.set);
      const at = new Map(d.items.map((i) => [i.question_id, i.pos]));
      const qs = d.items.length ? sheetSafe(await listQuestionsByIds(d.items.map((i) => i.question_id))) : [];
      return qs.sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
    }
    case "setMistakes": {
      // "לתרגל אותן שוב" (km.<set>): the set's questions whose latest answer was wrong, in the set's order.
      const [d, latest] = await Promise.all([openSet(scope.set), myLatest(groupId)]);
      const ids = setMistakeIds(d.items, latest);
      const at = new Map(ids.map((x, i) => [x, i]));
      const qs = ids.length ? sheetSafe(await listQuestionsByIds(ids)) : [];
      return qs.sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
    }
    case "review": {
      // A lecture's review step (slice 2): its key questions in the row's order, as many as today's
      // minutes ask, the hidden left out before the cut (pickQueue would drop them after it, leaving
      // the step short). Without a row (a saved session resuming) none: the saved ids are loaded by id.
      if (!review || review.state !== "due") return [];
      const ids = (await import("../lib/reviewRows")).reviewSessionIds(review, hidden);
      const at = new Map(ids.map((x, i) => [x, i]));
      const qs = ids.length ? sheetSafe(await listQuestionsByIds(ids)) : [];
      return qs.sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
    }
    case "paragraph": {
      // "לתרגל את הפסקה" (N): the questions section N places on the paragraph.
      const tab = await paragraphPractice(scope.lecture, scope.part, scope.anchor);
      const ids = practiceable(tab.questions).map((q) => q.id);
      return ids.length ? listQuestionsByIds(ids) : [];
    }
    default:
      // e.<exam> (past exams) and q.<quiz> (a live quiz's questions) come with their packages.
      return [];
  }
}

/** A set's or the mistakes' questions in a build without the sheets' flags (a rollback, sheets.md):
 *  no open or numeric item without release A1, no similar question without release B. */
const sheetSafe = (qs: PublicQuestion[]): PublicQuestion[] =>
  qs.filter((q) => (flags.sheetForms || isChoiceForm(q.form ?? "one")) && (flags.similar || q.source !== "twin"));
/** A build without the question types never asks an exam's true/false or match item (it would read as one-answer);
 *  one without release A1 never an open or numeric one (it has no way to answer it). */
const examItems = (qs: PublicQuestion[]): PublicQuestion[] => {
  const drawable = flags.sheetForms ? qs : qs.filter((q) => isChoiceForm(q.form ?? "one"));
  return flags.qtypes ? drawable : drawable.filter((q) => (q.form ?? "one") === "one");
};

/** Past exams' items of a session: their keys' origins and their exams' titles (the review's). */
async function examInfo(byId: Record<string, PublicQuestion>): Promise<Pick<Data, "origins" | "examTitles" | "sheetExtras" | "examKinds">> {
  if (!flags.exams) return {};
  const exams = [...new Set(Object.values(byId).filter((q) => q.source === "exam" && q.exam_id).map((q) => q.exam_id as string))];
  if (!exams.length) return {};
  if (flags.sheetForms) {
    // Release A1: the review with the sheet reader's fields (the labels, a numeric item's unit).
    const { sheetInfo } = await import("../lib/sheetForms");
    const r = await sheetInfo(exams).catch(() => ({ origins: new Map(), titles: {}, extras: {}, kinds: {} }));
    return { origins: r.origins, examTitles: r.titles, sheetExtras: r.extras, examKinds: r.kinds };
  }
  const { origins, titles } = await keyOrigins(exams).catch(() => ({
    origins: new Map(),
    titles: {},
  }));
  // Release A0: the uploads' kinds too (a sheet's back arrow, the twin chip), where the column exists.
  const kinds = flags.sheets ? await examKindsOf(exams).catch(() => ({})) : {};
  return { origins, examTitles: titles, examKinds: kinds };
}

/** The end of a round's row: its topic and aspect; an uploaded item without a topic by its printed
 *  label ("שאלה 3ב"), a similar question as one; never "שאלה · אחר" for every row. */
function reviewHead(q: PublicQuestion, label?: string): React.ReactNode {
  const aspect = q.aspect && q.aspect !== "other" ? ASPECTS[q.aspect] : "";
  if (q.topic)
    return (
      <>
        <bdi>{q.topic}</bdi>
        {aspect ? ` · ${aspect}` : ""}
      </>
    );
  if (q.source === "twin") return "שאלה דומה";
  const lab = label || (q.exam_id && q.exam_no !== null ? String(q.exam_no) : "");
  if (lab)
    return (
      <>
        שאלה <bdi>{lab}</bdi>
      </>
    );
  return aspect ? `שאלה · ${aspect}` : "שאלה";
}

/** ״תרגול חכם״'s plan for a round (package SM, loaded lazily; docs/study/smart.md): the one
 *  ״היום״'s card saved for this start (`replan` false), else a new one; null for every other scope. */
async function smartPlan(scope: S.Scope, groupId: string, userId: string, r: { s?: string; n?: string }, replan: boolean): Promise<SmartPlan | null> {
  if (!flags.smart || (scope.kind !== "smart" && scope.kind !== "part")) return null;
  const M = await import("../lib/smart");
  const saved = replan ? null : M.loadPlan(userId, r);
  return saved ?? M.newPlan({ groupId, userId, r, ...(scope.kind === "part" ? { lecture: scope.lecture, part: scope.part } : {}) });
}

/** Where the back arrow and "חזרה לתרגול" lead: a lecture's practice, else the hub. */
function parentOf(scope: S.Scope | null): Route {
  if (scope?.kind === "exam") return { v: "exams", e: scope.exam };
  if (scope?.kind === "mockWrong") return { v: "practice", s: `x.${scope.attempt}` };
  if (scope?.kind === "lecture") return { v: "practice", l: scope.lecture };
  if (scope?.kind === "mistakes" && scope.lecture) return { v: "practice", l: scope.lecture };
  if (scope?.kind === "paragraph") return { v: "lecture", l: scope.lecture, at: { part: scope.part, anchor: scope.anchor } };
  if (scope?.kind === "again") return { v: "progress" };
  if (scope?.kind === "set" || scope?.kind === "setMistakes") return { v: "sets", k: scope.set };
  // A review step opens from ״החזרה של היום״ (slice 2) and goes back there; so does ״תרגול חכם״.
  if (scope?.kind === "review" || scope?.kind === "smart") return { v: "today" };
  // A topic's round opens from ״הנושאים שלך״.
  if (scope?.kind === "part") return { v: "progress", x: "topics" };
  return { v: "practice" };
}

export default function PracticeSession({ route, ctx }: ScreenProps<"practice">) {
  const key = route.s ?? "";
  const size = route.n ?? "10";
  const scope = useMemo(() => S.parseScope(key), [key]);
  const storeKey = S.sessionKey(ctx.userId, route);
  const groupId = ctx.group.id;

  const [data, setData] = useState<Data | null>(null);
  const [s, setS] = useState<S.SessionState | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "empty" | "error">("loading");
  const [sending, setSending] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  /** A set question's answer so far (shown order). */
  const [pickedSet, setPickedSet] = useState<Array<number | null>>([]);
  const [bet, setBet] = useState<S.Bet | null>(null);
  const [flagFor, setFlagFor] = useState<string | null>(null);
  const [slide, setSlide] = useState<{ l: string; n: number } | null>(null);
  const [lectures, setLectures] = useState<Record<string, Lecture>>({});
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [parts, setParts] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const [, setTick] = useState(0);
  const sRef = useRef(s);
  sRef.current = s;
  /** A practice set (s=k.<set>): its title and lecture, whether it is still being made, the round's end. */
  const [setInfo, setSetInfo] = useState<{ title: string; lecture: string | null; making: boolean; size: number; kind?: string } | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [endStats, setEndStats] = useState<Stats | null>(null);
  const [askName, setAskName] = useState(false);
  const setId = scope?.kind === "set" ? scope.set : null;
  /** "הטעויות שלי" or a set's mistakes (km.): a new round of it asks what is still wrong. */
  const mistakesRound = scope?.kind === "mistakes" || scope?.kind === "setMistakes";
  /** A review step's row as this screen started it (slice 2): its end line compares the row after with it. */
  const reviewBefore = useRef<ReviewRow | null>(null);
  const timedOut = useRef<string | null>(null);
  /** Practice first (slice 1): this screen's answers per lecture, until one reaches 5 (the guide's mark ״five״, once). */
  const perLecture = useRef<Map<string, number> | null>(new Map());
  const countFive = useCallback((qq: PublicQuestion | undefined) => {
    const m = perLecture.current;
    const l = qq ? lectureOfQ(qq) : null;
    if (!flags.practiceFirst || !m || !l) return;
    const n = (m.get(l) ?? 0) + 1;
    m.set(l, n);
    if (n < 5) return;
    perLecture.current = null;
    guideMark("five"); // the guide's step ״לתרגל אחרי הקריאה״ (nothing without VITE_STUDY_GUIDE)
  }, []);

  const save = useCallback(
    (next: S.SessionState) => {
      setS(next);
      S.saveSession(storeKey, next);
    },
    [storeKey],
  );

  /** A new round over the scope's questions as they are now (within the pick, if any). */
  const newRound = useCallback(
    async (timed: boolean, pick?: S.SessionPick, replan = true): Promise<{ data: Data; state: S.SessionState | null }> => {
      if (!scope) return { data: { byId: {}, candidates: [], latest: new Map(), mistakes: [], hidden: new Set(), ...NO_AGAIN }, state: null };
      const hidden = S.loadHidden(ctx.userId);
      const smart = await smartPlan(scope, groupId, ctx.userId, { s: key, n: size }, replan);
      const [candidates, latest, mistakes, more, signals] = await Promise.all([
        scopeQuestions(scope, groupId, reviewBefore.current, hidden, smart),
        myLatest(groupId),
        myMistakes(groupId),
        againOf(scope, groupId),
        // The group's signal (section U, Q10), for a member the night counted; none without the pulse.
        flags.pulse ? pulseReady(groupId).then((cut) => (cut ? getSignals(groupId) : undefined)).catch(() => undefined) : Promise.resolve(undefined),
      ]);
      const byId = Object.fromEntries(candidates.map((q) => [q.id, q]));
      const ids = S.pickQueue({
        key,
        questions: candidates.filter(isActive),
        latest,
        mistakes,
        hidden,
        size: size === "all" ? "all" : Number(size),
        random: S.cryptoRandom,
        pick,
        me: ctx.userId,
        again: more.again,
        signals,
      });
      // A practice set: every answer of the round is stamped with the member's attempt.
      const attempt = scope.kind === "set" && ids.length ? (await attemptStart(scope.set)).id : undefined;
      const state = ids.length ? S.startSession({ key, timed, queue: ids.map((id) => byId[id]), now: Date.now(), pick, attempt }) : null;
      const info = await examInfo(byId);
      return { data: { byId, candidates, latest, mistakes, hidden, ...more, ...info, smart }, state };
    },
    [scope, groupId, ctx.userId, key, size],
  );

  // Load: סבב חדש's "להתחיל" (or the lecture's) starts a fresh session; otherwise the saved one resumes.
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!scope) return setPhase("empty");
      const start = S.peekStart(ctx.userId, route);
      let saved = start ? null : S.loadSession(storeKey);
      // A review step saved on an earlier study day is over: today's row asks afresh (slice 2). So is ״תרגול חכם״'s round.
      if (saved && (scope.kind === "review" || scope.kind === "smart" || scope.kind === "part") && studyDay(saved.shownAt) !== studyDay(Date.now())) {
        S.dropSession(storeKey);
        saved = null;
      }
      if (saved && saved.key === key) {
        // ״תרגול חכם״: the plan it started with (why each question comes, the end's lines).
        const smart = flags.smart && (scope.kind === "smart" || scope.kind === "part") ? (await import("../lib/smart")).loadPlan(ctx.userId, { s: key, n: size }) : null;
        const [candidates, latest, mistakes, more] = await Promise.all([scopeQuestions(scope, groupId, undefined, undefined, smart), myLatest(groupId), myMistakes(groupId), againOf(scope, groupId)]);
        const byId: Record<string, PublicQuestion> = Object.fromEntries(candidates.map((q) => [q.id, q]));
        const missing = saved.ids.filter((id) => !byId[id]);
        if (missing.length) for (const q of await listQuestionsByIds(missing)) byId[q.id] = q;
        const info = await examInfo(byId);
        if (!alive) return;
        setData({ byId, candidates, latest, mistakes, hidden: S.loadHidden(ctx.userId), ...more, ...info, smart });
        setS(saved);
        setPhase("ready");
        return;
      }
      if (scope.kind === "review") {
        // The lecture's row now: nothing due (an old link, a step already sat today) opens its practice (D-12).
        const row = (await (await import("../lib/reviewRows")).myReview(groupId, ctx.userId)).find((x) => x.lecture_id === scope.lecture) ?? null;
        if (!alive) return;
        if (!row || row.state !== "due") return ctx.go({ v: "practice", l: scope.lecture }, { replace: true });
        reviewBefore.current = row;
      }
      // ״תרגול חכם״ from ״היום״'s card: the plan the card showed (it saved it for this start).
      const r = await newRound(start?.timed ?? false, start?.pick, !(start && scope.kind === "smart"));
      if (!alive) return;
      setData(r.data);
      S.dropStart(ctx.userId);
      if (!r.state) return setPhase("empty");
      save(r.state);
      setPhase("ready");
    })().catch(() => alive && setPhase("error"));
    return () => {
      alive = false;
    };
    // Once per session screen (the route's key and size make storeKey).
  }, [storeKey]);

  const id = s && !S.isOver(s) ? S.currentId(s) : null;
  const q = id && data ? data.byId[id] : undefined;
  const over = s ? S.isOver(s) : false;

  // A new question: nothing picked, no bet.
  const slots = q ? (q.layout?.kind === "match" ? q.layout.prompts.length : q.options.length) : 0;
  useEffect(() => {
    setPicked(null);
    setPickedSet(Array.from({ length: slots }, () => null));
    setBet(null);
  }, [id, s?.i, slots]);
  const setForm = q && flags.qtypes && isSetForm(q.form) ? q.form : null;
  const ready = setForm ? pickedSet.length > 0 && pickedSet.every((v) => v !== null) : picked !== null;

  // A question that is gone (its lecture deleted) is skipped.
  useEffect(() => {
    if (phase === "ready" && s && id && data && !q) save(S.next(s, Date.now()));
  }, [phase, s, id, data, q, save]);

  // The lectures' titles (the top bar, and each question's lecture in a course
  // session), their parts' titles ("לפסקה: …") and the current question's
  // slides, so a tag opens at once.
  const lectureIds = useMemo(() => [...new Set(Object.values(data?.byId ?? {}).map(lectureOfQ).filter((x): x is string => Boolean(x)))], [data]);
  useEffect(() => {
    if (!lectureIds.length) return;
    lectureTitles(lectureIds)
      .then(setTitles)
      .catch(() => undefined);
    partTitles(lectureIds)
      .then((rows) => setParts(Object.fromEntries(rows.map((r) => [`${r.lecture_id}:${r.idx}`, r.title]))))
      .catch(() => undefined);
  }, [lectureIds.join(",")]);
  const lectureNow = q ? lectureOfQ(q) : null;
  const asked = useRef(new Set<string>());
  const loadLecture = useCallback((l: string) => {
    if (asked.current.has(l)) return;
    asked.current.add(l);
    getLecture(l)
      .then((x) => x && setLectures((m) => ({ ...m, [l]: x })))
      .catch(() => asked.current.delete(l));
  }, []);
  useEffect(() => {
    if (lectureNow) loadLecture(lectureNow);
  }, [lectureNow, loadLecture]);

  // The end: how many of the scope's questions were never answered.
  useEffect(() => {
    if (!over || !s || !data) return;
    let alive = true;
    myLatest(groupId)
      .then((latest) => {
        if (!alive) return;
        setLeft(S.unpracticed({ key, questions: data.candidates.filter(isActive), latest, answered: s.results.map((r) => r.id), hidden: data.hidden }));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [over, s?.results.length, data, groupId, key]);

  // A practice set: its title and lecture for the top bar, and whether it is still being made.
  useEffect(() => {
    if (!setId) return;
    let alive = true;
    openSet(setId)
      .then((d) => alive && setSetInfo({ title: d.set.title, lecture: d.set.lecture_id, making: d.set.state !== "ready", size: d.set.size, kind: d.set.kind }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [setId]);

  // While the set is being made (slice B, design §5.5): questions kept since
  // join the end of the round ("נוספו n שאלות לסט"); checked ones not yet in
  // the bank are offered once per count ("n שאלות חדשות מוכנות · להוסיף
  // לסט"), which keeps them (the existing keep-all) and adds them.
  const offered = useRef(0);
  const making = Boolean(setInfo?.making);
  const appendNew = useCallback(async () => {
    if (!setId) return 0;
    const d = await openSet(setId);
    const cur = sRef.current;
    // A round that is over stays over: its attempt is finished, so added questions would count nowhere.
    if (!cur || S.isOver(cur)) return 0;
    const fresh = d.items.map((i) => i.question_id).filter((id) => !cur.ids.includes(id));
    if (!fresh.length) return 0;
    const qs = await listQuestionsByIds(fresh);
    const at = new Map(d.items.map((i) => [i.question_id, i.pos]));
    const add = qs.filter(isActive).sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
    const now = sRef.current ?? cur;
    const next = S.appendQueue(now, add, { now: Date.now() });
    if (next === now) return 0;
    setData((x) => (x ? { ...x, byId: { ...x.byId, ...Object.fromEntries(add.map((q) => [q.id, q])) }, candidates: [...x.candidates, ...add] } : x));
    save(next);
    return next.ids.length - now.ids.length;
  }, [setId, save]);
  /** Release B: similar questions found or made after a wrong answer, asked right after it. */
  const addNext = useCallback(
    async (ids: string[]) => {
      const cur = sRef.current;
      if (!cur) return 0;
      const fresh = ids.filter((x) => !cur.ids.includes(x));
      if (!fresh.length) return 0;
      const qs = (await listQuestionsByIds(fresh)).filter(isActive);
      const now = sRef.current ?? cur;
      const next = S.insertNext(now, qs, { now: Date.now() });
      if (next === now) return 0;
      setData((x) => (x ? { ...x, byId: { ...x.byId, ...Object.fromEntries(qs.map((q) => [q.id, q])) }, candidates: [...x.candidates, ...qs] } : x));
      save(next);
      return next.ids.length - now.ids.length;
    },
    [save],
  );
  useEffect(() => {
    // Only while the round goes on: once it is over the attempt is finished (the end screen stays).
    if (!setId || !making || phase !== "ready" || over) return;
    let alive = true;
    const tick = async () => {
      if (document.visibilityState === "hidden" || navigator.onLine === false) return;
      const p = await setProgress(setId).catch(() => null);
      if (!alive || !p) return;
      if (p.size > (sRef.current?.ids.length ?? 0)) {
        const n = await appendNew().catch(() => 0);
        if (alive && n > 0) ctx.say(genAdded(n));
      }
      const waiting = p.made - p.size;
      if (waiting > 0 && waiting !== offered.current) {
        offered.current = waiting;
        ctx.say(genAddReady(waiting), {
          label: SETS.gen.add,
          run: () => {
            void setRequests(setId)
              .then((r) => Promise.all(r.map((id) => keepAll(id))))
              .then(() => appendNew())
              .then((n) => n > 0 && ctx.say(genAdded(n)))
              .catch((e) => ctx.say(setFail(codeOf(e))));
          },
        });
      }
      if (p.state === "ready" && waiting <= 0) setSetInfo((x) => (x ? { ...x, making: false } : x));
    };
    const t = setInterval(() => void tick(), 10_000);
    void tick();
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [setId, making, phase, appendNew, ctx, over]);

  // The round's end in a set: the attempt is finished once (scored on the
  // first answer per question), then the group's numbers; the first finished
  // set asks once whether to show the member's name among who solved (OD7).
  const finishing = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  useEffect(() => {
    if (!setId || !over || !s) return;
    const attempt = s.attempt;
    // Not cancelled when the state changes under it (finishing clears the attempt): only on leaving.
    (async () => {
      if (attempt && finishing.current !== attempt) {
        finishing.current = attempt;
        const f = await attemptFinish(attempt);
        if (!mounted.current) return;
        setFinish(f);
        const cur = sRef.current;
        if (cur && cur.attempt === attempt) save({ ...cur, attempt: undefined });
        if (f.first) {
          const pref = await myNamesPref().catch(() => ({ show_name: false, asked_at: "x" }));
          if (mounted.current && !pref?.asked_at) setAskName(true);
        }
      }
      const st = await setStats(setId);
      if (mounted.current) setEndStats(st);
    })().catch(() => undefined);
  }, [setId, over, s?.attempt, s?.results.length]);

  // Practice first (slice 1): the session ended, so the cards after reading and on ״היום״ read afresh.
  useEffect(() => {
    if (!over || !flags.practiceFirst) return;
    void import("../lib/practiceFirst").then((m) => m.forgetPracticeStep()).catch(() => undefined);
  }, [over]);

  const close = useCallback(() => {
    const parent = parentOf(scope);
    if (backTarget(parent).inApp) history.back();
    else ctx.go(parent, { replace: true });
  }, [scope, ctx]);

  /** Answers the question on screen with the option shown at `shown` (a set
   *  question: its shown choices; null: "לא יודעים"), with the bet. */
  const choose = useCallback(
    async (shown: number | number[] | null, withBet: S.Bet | null) => {
      const cur = sRef.current;
      if (!cur || sending || S.isOver(cur) || S.answered(cur)) return;
      const qid = S.currentId(cur);
      if (!qid) return;
      const qq = data?.byId[qid];
      const ms = Date.now() - cur.shownAt;
      setSending(true);
      try {
        const bet = shown === null ? null : withBet;
        const send = (attempt: string | undefined) =>
          flags.qtypes && qq && isSetForm(qq.form)
            ? answerAny(qq, cur.orders[cur.i], shown, cur.mode, ms, bet, attempt)
            : (async () => {
                const args = S.answerArgs(cur, typeof shown === "number" ? shown : null, Date.now(), withBet);
                return { feedback: await answerQuestion(args.p_question, args.p_choice, args.p_mode, args.p_ms, args.p_confidence, attempt), choice: args.p_choice };
              })();
        let attempt = cur.attempt;
        const { feedback: fb, choice } = await send(attempt).catch(async (e) => {
          // A set's attempt that ended elsewhere (another tab finished it, or 12 hours passed): a new one.
          if (!setId || !attempt || !["attempt finished", "attempt not found"].includes(codeOf(e))) throw e;
          attempt = (await attemptStart(setId)).id;
          return send(attempt);
        });
        const now = S.currentId(sRef.current ?? cur) === qid ? (sRef.current ?? cur) : cur;
        save(S.recordAnswer(attempt && attempt !== now.attempt ? { ...now, attempt } : now, choice, fb, Date.now(), bet));
        if (withBet !== null) guideMark("bet"); // the guide's first step "לענות על שאלה ולהמר" (nothing without VITE_STUDY_GUIDE)
        countFive(qq);
        if (!(fb.correct ?? choice === fb.answer))
          setData((d) => (d ? { ...d, mistakes: [...d.mistakes.filter((m) => m.question_id !== qid), { question_id: qid, wrong_at: new Date().toISOString() }] } : d));
      } catch (e) {
        const code = codeOf(e);
        if (["retired", "in quiz", "question not found", "no key", "hidden"].includes(code)) {
          ctx.say(setFail(code));
          const now = sRef.current ?? cur;
          if (S.currentId(now) === qid) save(S.next(now, Date.now()));
        } else ctx.say("התשובה לא נשמרה. כדאי לבדוק את החיבור ולנסות שוב.");
      } finally {
        setSending(false);
      }
    },
    [sending, save, ctx, data, setId, countFive],
  );
  /** A numeric answer (SheetAnswer): inside a set's attempt it is stamped on it (study_qset_answer_value),
   *  so the set's score counts it; an attempt that ended elsewhere gets a new one, as choose's. */
  const sendValue = useCallback(
    async (qid: string, value: number | null, ms: number) => {
      const cur = sRef.current;
      const mode = cur?.mode ?? "exam";
      let attempt = cur?.attempt;
      const send = (a: string | undefined) => (a ? answerValueInSet(a, qid, value, mode, ms) : answerValue(qid, value, mode, ms));
      const r = await send(attempt).catch(async (e) => {
        if (!setId || !attempt || !["attempt finished", "attempt not found"].includes(codeOf(e))) throw e;
        attempt = (await attemptStart(setId)).id;
        return send(attempt);
      });
      const now = sRef.current;
      if (attempt && now && attempt !== now.attempt) save({ ...now, attempt });
      return r;
    },
    [setId, save],
  );
  // An open or numeric question's primary action ("לבדוק" / "להראות פתרון"), in the bottom bar as every question's.
  const [sheetAct, setSheetAct] = useState<{ label: string; busy: boolean; run: () => void } | null>(null);
  /** An open or numeric question answered in SheetAnswer (release A1): the round records it (no bet;
   *  an open item's own mark is personal and counts in no score, OD8). */
  const recordSheet = useCallback(
    (qid: string, correct: boolean, personal: boolean) => {
      const cur = sRef.current;
      if (!cur || S.isOver(cur) || S.answered(cur) || S.currentId(cur) !== qid) return;
      save(S.recordAnswer(cur, null, { answer: -1, explanations: [], takeaway: "", correct, ...(personal ? { personal: true } : {}) }, Date.now(), null));
      if (!correct && !personal)
        setData((d) => (d ? { ...d, mistakes: [...d.mistakes.filter((m) => m.question_id !== qid), { question_id: qid, wrong_at: new Date().toISOString() }] } : d));
    },
    [save],
  );
  const check = useCallback(() => {
    if (!ready || bet === null) return;
    void choose(setForm ? pickedSet.map((v) => v ?? 0) : picked, bet);
  }, [picked, pickedSet, setForm, ready, bet, choose]);

  const goNext = useCallback(() => {
    const cur = sRef.current;
    if (!cur || S.isOver(cur)) return;
    save(S.next(cur, Date.now()));
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [save]);

  // "מצב מבחן": each question's clock; at zero it is "לא יודעים".
  const timed = Boolean(s?.timed);
  useEffect(() => {
    if (!timed || over || phase !== "ready") return;
    const t = setInterval(() => setTick((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [timed, over, phase]);
  const remaining = s && timed && !over ? Math.max(0, Math.ceil(s.seconds[s.i] - (Date.now() - s.shownAt) / 1000)) : 0;
  useEffect(() => {
    if (!timed || over || !id || sending || remaining > 0 || timedOut.current === id) return;
    timedOut.current = id;
    // An open or numeric question whose clock ran out: no answer row, a miss in the round.
    if (sheetForm(data?.byId[id])) return recordSheet(id, false, data?.byId[id]?.form === "open");
    void choose(null, null);
  }, [timed, over, id, sending, remaining, choose, data, recordSheet]);

  // With practice sets (§5.11): "כמה בטוחים?" scrolls clear of the bottom bar on a
  // 390 px phone. The bar's height (and the tab bar under it) is measured into
  // --pq-foot-h, which the bet card's scroll-margin-bottom reads.
  // Measured in the commit (before reveal()'s frame), so the note's own line counts.
  const qid = q?.id;
  const noteNow = ready && bet === null && !sending;
  useLayoutEffect(() => {
    if (!flags.make || over || phase !== "ready") return;
    const foot = document.querySelector<HTMLElement>(".practice-session > .ph-foot");
    const main = foot?.parentElement;
    if (!foot || !main) return;
    const set = () => main.style.setProperty("--pq-foot-h", `${Math.ceil(foot.offsetHeight + (parseFloat(getComputedStyle(foot).bottom) || 0))}px`);
    set();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(set);
    ro?.observe(foot);
    window.addEventListener("resize", set);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", set);
    };
  }, [over, phase, qid, noteNow]);

  // Desktop keys: 1-6 pick an option, Enter checks (with a bet) or goes on. Enter counts on an option or a
  // bet too: a mouse click leaves the focus there, and that is where the next Enter comes from.
  const answeredNow = s ? S.answered(s) : false;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (flagFor || slide || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest("input, textarea, select, [contenteditable=true]")) return;
      if (/^[1-6]$/.test(e.key) && q && !setForm && !answeredNow && !sending) {
        const i = Number(e.key) - 1;
        if (i < q.options.length) {
          e.preventDefault();
          setPicked(i);
        }
      } else if (e.key === "Enter" && !(t && t.closest("button, a") && !t.closest(".pq-options .a-opt, .pq-bets button"))) {
        if (answeredNow) {
          e.preventDefault();
          goNext();
        } else if (ready && bet !== null) {
          e.preventDefault();
          check();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flagFor, slide, q, answeredNow, sending, goNext, check, ready, setForm, bet]);

  const openSlide = (n: number, lectureId: string | null) => {
    if (!lectureId) return;
    loadLecture(lectureId);
    setSlide({ l: lectureId, n });
  };

  /** "לפסקה": the question's paragraph in the summary (re-anchored when the
   *  part was written again since), else its first slide. */
  const toParagraph = async (qq: PublicQuestion) => {
    const l = lectureOfQ(qq);
    if (!l) return;
    let at: { part: number; anchor: number } | null = null;
    if (qq.anchor !== null && qq.part_idx !== null) {
      at = { part: qq.part_idx, anchor: qq.anchor };
      try {
        const sec = (await getSections(l)).find((x) => x.idx === qq.part_idx);
        if (sec && qq.part_gen !== null && (sec.gen ?? null) !== qq.part_gen && sec.markdown) {
          const { numberBlocks, reanchor } = await import("../../../shared/study/blocks");
          const a = reanchor(numberBlocks(sec.markdown), qq.anchor, qq.quote ?? "");
          at = a >= 0 ? { part: qq.part_idx, anchor: a } : null;
        }
      } catch {
        // offline: the paragraph as the question names it
      }
    } else if (scope?.kind === "paragraph" && scope.lecture === l && scope.part === qq.part_idx) {
      // A paragraph's session (N): a question placed there by its points has no anchor of its own.
      at = { part: scope.part, anchor: scope.anchor };
    }
    ctx.go(at ? { v: "lecture", l, at } : { v: "lecture", l, slide: qq.slides[0] ?? 1 });
    // N: from a question answered wrong, straight to its paragraph.
    if (flags.anchor && at && s?.results.some((r) => r.id === qq.id && !r.correct)) ctx.say("זו הפסקה של השאלה שטעית בה");
  };

  /* ── flags ── */
  const flagQ = flagFor && data ? data.byId[flagFor] : undefined;
  const myFlag: Flag | null = flagQ?.study_question_flags?.find((f) => f.user_id === ctx.userId) ?? null;
  const patchQuestion = (qid: string, f: (q: PublicQuestion) => PublicQuestion) =>
    setData((d) => (d && d.byId[qid] ? { ...d, byId: { ...d.byId, [qid]: f(d.byId[qid]) } } : d));

  if (phase === "loading" || (phase === "ready" && (!s || !data))) return <Loading />;
  // A sheet's practice backs to the sheet, not to "the exam".
  const backWords = backTarget(parentOf(scope)).label;
  const back = (
    <button type="button" className="back" onClick={close}>
      {backWords === BACK_LABEL.exams && scope?.kind === "exam" && data?.examKinds?.[scope.exam] === "sheet" ? "→ לדף" : backWords}
    </button>
  );
  const lectureTitle = scope?.kind === "lecture" || scope?.kind === "paragraph" || scope?.kind === "review" ? titles[scope.lecture] : undefined;
  /** The way back's words: ״תרגול חכם״ goes back to ״היום״, a topic's round to ״הנושאים שלך״. */
  const backWord = scope?.kind === "smart" ? "חזרה להיום" : scope?.kind === "part" ? "חזרה לנושאים" : "חזרה לתרגול";
  const examTitle = scope?.kind === "exam" ? data?.examTitles?.[scope.exam] : undefined;
  const partHeading = scope?.kind === "part" ? parts[`${scope.lecture}:${scope.part}`] || data?.smart?.picks[0]?.heading : undefined;
  const title =
    scope?.kind === "mistakes" ? (
      "הטעויות שלי"
    ) : scope?.kind === "smart" ? (
      "תרגול חכם"
    ) : scope?.kind === "part" ? (
      partHeading ? (
        <>
          תרגול · <bdi>{partHeading}</bdi>
        </>
      ) : (
        "תרגול"
      )
    ) : scope?.kind === "again" ? (
      "חוזרות היום"
    ) : scope?.kind === "mockWrong" ? (
      "הטעויות מהסימולציה"
    ) : scope?.kind === "review" ? (
      // ״החזרה של היום״'s row, as it was labelled there (slice 2).
      lectureTitle ? (
        <>
          חזרה על ״<bdi>{lectureTitle}</bdi>״
        </>
      ) : (
        "חזרה על הרצאה"
      )
    ) : scope?.kind === "setMistakes" ? (
      // Short, as "הטעויות שלי": beside the position the set's name would not fit on a phone (back goes to the set).
      SETS.map.roundTitle
    ) : scope?.kind === "set" ? (
      // The set's own name (a sheet's set is long: "שאלות דומות · תרגיל 3 · …"), whole on a phone; "תרגול" without one.
      setInfo?.title ? (
        <bdi>{setInfo.title}</bdi>
      ) : (
        "תרגול"
      )
    ) : examTitle ? (
      <>
        תרגול · <bdi>{examTitle}</bdi>
      </>
    ) : (
      <>
        תרגול
        {lectureTitle || scope?.kind === "course" ? (
          <>
            {" · "}
            <bdi>{lectureTitle ?? (scope?.kind === "course" ? scope.course : "")}</bdi>
          </>
        ) : null}
      </>
    );
  if (phase === "error" || phase === "empty") {
    return (
      <main className="practice-session">
        <Head back={back} title={title} />
        <p className={phase === "error" ? "a-error" : "a-muted loading"}>
          {phase === "error"
            ? "התרגול לא נטען. כדאי לבדוק את החיבור ולנסות שוב."
            : scope?.kind === "again"
              ? "היום אין שאלות שחוזרות. טעות חוזרת ביום שאחרי, בניסוח אחר."
              : scope?.kind === "set"
                ? SETS.gen.readyNone
                : scope?.kind === "setMistakes"
                  ? SETS.map.roundEmpty
              : scope?.kind === "smart"
                ? "אין כרגע שאלות ל״תרגול חכם״. שאלות שענית עליהן חוזרות ביום שלהן, ושאלות חדשות בבנק נכנסות לכאן."
              : scope?.kind === "part"
                ? "אין כרגע שאלות לתרגל בנושא הזה."
              : scope?.kind === "mistakes" && flags.mistakes
                ? "אין טעויות פתוחות. שאלה שטועים בה נכנסת לכאן, וחוזרת למחרת בניסוח אחר."
                : "אין כאן שאלות לתרגל כרגע."}
        </p>
        <button type="button" className="a-btn" onClick={phase === "error" ? () => location.reload() : close}>
          {phase === "error" ? "לנסות שוב" : backWord}
        </button>
      </main>
    );
  }
  if (!s || !data) return <Loading />;

  const total = s.ids.length;
  /** A question as shown: before the answer, or its autopsy (read: on the end screen). */
  const showQuestion = (qq: PublicQuestion, i: number, read: boolean) => {
    const order = s.orders[i] ?? [];
    const sameLength = order.length === qq.options.length;
    const shown = sameLength ? S.shownOptions(qq.options, order) : qq.options;
    const result = s.results.find((r) => r.id === qq.id);
    const fb: Feedback | null = read || !s.timed ? (sameLength ? S.visibleFeedback(s, qq.id, qq.form) : (s.feedback[qq.id] ?? null)) : null;
    const chosen = result
      ? result.choice === null
        ? null
        : Array.isArray(result.choice)
          ? isSetForm(qq.form)
            ? toShownSet(qq.form, order, result.choice)
            : result.choice
          : sameLength
            ? order.indexOf(result.choice)
            : result.choice
      : undefined;
    // A staged case: the step before this one answered just now folds the story so far.
    const prevStep = i > 0 ? data.byId[s.ids[i - 1]] : undefined;
    const stepFolded = Boolean(qq.series && prevStep && prevStep.series === qq.series && s.results.some((r) => r.id === prevStep.id));
    let note: string | undefined;
    // Q-2: the question this one stands in for (asked in another wording).
    const origin = data.again.find((a) => a.ask === qq.id && a.question_id !== qq.id)?.question_id ?? (data.again.some((a) => a.question_id === qq.id) ? qq.id : null);
    if (flags.mistakes && fb && result && !read) {
      if (result.correct) {
        const m = data.mistakes.find((x) => x.question_id === (origin ?? qq.id) && Date.parse(x.wrong_at) < s.shownAt + 1);
        const said = S.mistakeNote({ wrongAt: m?.wrong_at ?? null, wrongHere: false, now: Date.now(), day: studyDay });
        if (said === "tomorrow") note = "השאלה תחזור מחר, כדי לבדוק שזה נשאר בראש";
        if (said === "cleared") note = "יצאה מרשימת הטעויות";
        if (origin && data.danger.has(origin)) note = "חוזרת עד שעונים עליה נכון ׳על בטוח׳ פעמיים, בימים שונים";
      } else {
        // Another question on the same paragraph is what "בניסוח אחר" will ask (study_my_rewordings).
        const other = qq.anchor !== null && Object.values(data.byId).some((x) => x.id !== qq.id && isActive(x) && x.lecture_id === qq.lecture_id && x.part_idx === qq.part_idx && x.anchor === qq.anchor);
        note = other ? "חוזרת מחר בניסוח אחר" : "חוזרת מחר";
      }
    }
    const l = lectureOfQ(qq);
    const extra = data.sheetExtras?.[qq.id];
    // ״תרגול חכם״: why the question comes (״טעית בה אתמול״, ״חוזרת אחרי 7 ימים״, ״נושא חלש: …״, ״חדשה בבנק״).
    const smartPick = data.smart?.picks.find((p) => p.id === qq.id);
    const whyChip = smartPick?.why ? (
      <span className={`a-chip${smartPick.pool === "weak" ? " warn" : smartPick.pool === "due" ? " busy" : ""} pq-why`}>
        <bdi>{smartPick.why}</bdi>
      </span>
    ) : null;
    const sourceChip =
      qq.source === "exam" && scope?.kind !== "exam" && qq.exam_id && data.examTitles?.[qq.exam_id] ? (
        <span className="a-chip pq-source">
          <bdi>{data.examTitles[qq.exam_id]}</bdi>
          {extra ? ` · שאלה ${extra.label}` : qq.exam_no ? ` · שאלה ${qq.exam_no}` : ""}
        </span>
      ) : null;
    // An uploaded item's printed label ("שאלה 3א") and a multi-part question's part ("סעיף א׳ מתוך 3").
    // An uploaded item's only (a sheet's or a twin's): a lecture's case in steps has its own "שלב N מתוך M".
    const partNow =
      flags.sheetForms && qq.series && qq.step && (qq.source === "exam" || qq.source === "twin") ? Object.values(data.byId).filter((x) => x.series === qq.series).length : 0;
    const partText = partNow > 1 ? `סעיף ${"אבגדהוזחטיכל"[(qq.step ?? 1) - 1] ?? qq.step}׳ מתוך ${partNow}` : "";
    const labelChip = flags.sheetForms && extra && scope?.kind === "exam" ? <span className="a-chip pq-label-chip">שאלה {extra.label}</span> : null;
    // A twin that reuses its source's figure draws it from its sheet's page (from_exam, release B).
    const cropExam = qq.source === "exam" ? qq.exam_id : qq.source === "twin" && flags.similar ? (qq.from_exam ?? null) : null;
    const crop = cropExam && (qq.figure ?? "").startsWith("pg:") ? <PageCrop groupId={ctx.group.id} examId={cropExam} figure={qq.figure} /> : undefined;
    const twinChip =
      flags.similar && qq.source === "twin" ? (
        <Suspense fallback={null}>
          <TwinChip questionId={qq.id} />
        </Suspense>
      ) : null;
    if (sheetForm(qq)) {
      return (
        <Suspense key={qq.id} fallback={<Loading />}>
          <SheetAnswer
            item={{ id: qq.id, form: qq.form as "open" | "numeric", vignette: qq.vignette, question: qq.question, label: extra?.label ?? String(qq.exam_no ?? ""), unit: extra?.unit ?? null }}
            userId={ctx.userId}
            mode={s.mode}
            position={`שאלה ${i + 1} מתוך ${total}`}
            part={partText || undefined}
            stemFolded={stepFolded}
            chips={
              <>
                {labelChip}
                {sourceChip}
                {twinChip}
              </>
            }
            media={crop}
            answered={result ? { correct: result.correct } : null}
            onAnswered={(correct, personal) => recordSheet(qq.id, correct, personal)}
            sendValue={(v, ms) => sendValue(qq.id, v, ms)}
            onAction={read ? undefined : setSheetAct}
            onSkip={read ? undefined : goNext}
            read={read}
          />
        </Suspense>
      );
    }
    // An uploaded item's exact text (release A1): its lines and tables as printed.
    const exactStem =
      flags.sheetForms && qq.source === "exam" && /\n|\|/.test(`${qq.vignette}${qq.question}`) ? (
        <Suspense fallback={null}>
          {qq.vignette.trim() ? <SheetText text={qq.vignette} label={extra?.label ?? String(qq.exam_no ?? "")} className="pq-vignette" /> : null}
          <div className="a-q pq-lead" id={`lead-${qq.id}`}>
            <SheetText text={qq.question} label={extra?.label ?? String(qq.exam_no ?? "")} />
          </div>
        </Suspense>
      ) : undefined;
    return (
      <PracticeQuestion
        stem={exactStem}
        key={qq.id}
        q={{ ...qq, options: shown }}
        position={{ index: i + 1, total }}
        picked={read ? undefined : picked}
        pickedSet={read ? undefined : pickedSet}
        onPickSet={read ? undefined : setPickedSet}
        stepFolded={stepFolded}
        bet={read ? undefined : bet}
        chosen={chosen}
        feedback={fb}
        answeredBet={result?.bet ?? null}
        busy={!read && sending}
        nameOf={ctx.nameOf}
        me={ctx.userId}
        onPick={read ? undefined : setPicked}
        onBet={read ? undefined : setBet}
        onDontKnow={read ? undefined : () => void choose(null, null)}
        onSkip={read ? undefined : goNext}
        onSlide={(n) => openSlide(n, l)}
        chips={
          <>
            {scope?.kind !== "lecture" && scope?.kind !== "paragraph" && scope?.kind !== "review" && l && titles[l] ? (
              <span className="a-chip pq-source">
                <bdi>{titles[l]}</bdi>
              </span>
            ) : null}
            {origin && origin !== qq.id ? <span className="a-chip busy pq-again">בניסוח אחר</span> : null}
            {whyChip}
            {/* Files with weights: a topic the course's files ask about (no shared module: the words inline). */}
            {smartPick?.hot ? <span className="a-chip pq-why pq-hot">{smartPick.hot === "exam" ? "נושא ממבחן" : "נושא מקובץ תרגול"}</span> : null}
            {labelChip}
            {partText ? <span className="a-chip pq-step">{partText}</span> : null}
            {sourceChip}
            {twinChip}
            {data.origins?.get(qq.id)?.origin === "solved" ? <span className="a-chip warn pq-suggested">תשובה מוצעת · לא נבדקה</span> : null}
            {/* E: a member's trap ("שאלה של מישהו מהקבוצה"), named once a live quiz unmasked it. */}
            <TrapChip ctx={ctx} questionId={qq.id} source={qq.source} />
          </>
        }
        note={notCounted(data.origins?.get(qq.id)) && fb ? "לא נספרה: התשובה המוצעת לא בטוחה" : note}
        media={crop}
        dangerList={flags.progress}
        autoFocus={!read}
        keys={!read}
        // הדוקטור (docs/study/doctor.md): "לדבר על זה" after an answer that was not right, in הסבר.
        onTalk={flags.doctor && fb ? () => openDoctor({ mode: "explain", act: { k: "talk", q: qq.id }, chips: [{ k: "question", id: qq.id }] }) : undefined}
      />
    );
  };
  const paragraphLabel = (qq: PublicQuestion) => {
    const l = lectureOfQ(qq);
    const full = l && qq.part_idx !== null ? parts[`${l}:${qq.part_idx}`] : undefined;
    // Cut here, at a word, never by a CSS ellipsis (in a right-to-left line it
    // cuts an English title from its start); the label then wraps to two lines.
    const part = full ? shortName(full, PART_LABEL_MAX) : full;
    return (
      <span className="pq-label">
        {part ? (
          <>
            לפסקה: <bdi>{part}</bdi>
          </>
        ) : (
          "לפסקה"
        )}
      </span>
    );
  };

  const sheets = (
    <>
      {flagQ ? (
        <FlagSheet
          myFlag={myFlag}
          onClose={() => setFlagFor(null)}
          onDelete={async (f) => {
            await deleteFlag(f.id);
            patchQuestion(flagQ.id, (x) => ({ ...x, study_question_flags: (x.study_question_flags ?? []).filter((y) => y.id !== f.id) }));
          }}
          onSend={async (reason, note) => {
            // The row as stored, with its real id: "מחיקת הסימון" can take it back at once (finding Q5).
            const mine = await flagQuestion(flagQ.id, reason, note);
            patchQuestion(flagQ.id, (x) => ({ ...x, study_question_flags: [...(x.study_question_flags ?? []).filter((y) => y.id !== mine.id), mine] }));
            // A second member's counting flag hides it from everyone until it is checked against the slide.
            const [now] = await listQuestionsByIds([flagQ.id]).catch(() => [] as PublicQuestion[]);
            if (now?.hidden_at) {
              patchQuestion(flagQ.id, (x) => ({ ...x, hidden_at: now.hidden_at }));
              ctx.say("נשלח לקבוצה. זה הדיווח השני, אז השאלה יצאה מהתרגול של כולם עד שתיבדק מול השקף.");
            } else ctx.say("נשלח לקבוצה.");
          }}
          onHide={() => {
            const qid = flagQ.id;
            const hidden = S.setHidden(ctx.userId, qid, true);
            setData((d) => (d ? { ...d, hidden } : d));
            ctx.say("השאלה הוסתרה אצלך.", {
              label: "ביטול",
              run: () => {
                const back2 = S.setHidden(ctx.userId, qid, false);
                setData((d) => (d ? { ...d, hidden: back2 } : d));
              },
            });
          }}
        />
      ) : null}
      {slide && lectures[slide.l] ? <SlideSheet lecture={lectures[slide.l]} slide={slide.n} go={ctx.go} onClose={() => setSlide(null)} /> : null}
    </>
  );

  /* ── The end of a round ── */
  if (over) {
    // A suggested answer the app is not sure of counts in no score (decision 2, B7).
    // An open question's own mark is personal (OD8): in no score either.
    const counted = s.results.filter((r) => !notCounted(data.origins?.get(r.id)) && !s.feedback[r.id]?.personal);
    const sc = S.score({ ...s, results: counted });
    const smartRound = scope?.kind === "smart" || scope?.kind === "part";
    const wrong = s.results.filter((r) => !r.correct && data.byId[r.id]);
    // "רק הטעויות מהסבב" asks them again, except the ones this person hid since
    // ("להסתיר ממני") and any that left practice (finding Q6).
    const wrongAgain = wrong.filter((r) => !data.hidden.has(r.id) && isActive(data.byId[r.id]));
    const again = async () => {
      setPhase("loading");
      setOpen(null);
      try {
        const r = await newRound(s.timed, s.pick);
        setData(r.data);
        if (!r.state) return setPhase("empty");
        save(r.state);
        setPhase("ready");
        window.scrollTo({ top: 0 });
      } catch {
        setPhase("error");
      }
    };
    const onlyWrong = () => {
      setOpen(null);
      if (!wrongAgain.length) return;
      save(S.startSession({ key, timed: s.timed, queue: wrongAgain.map((r) => data.byId[r.id]), now: Date.now(), pick: s.pick }));
      window.scrollTo({ top: 0 });
    };
    // The paid way on from the mistakes (design §5.1, §5.10; flags.sets): a new
    // set on the lecture that holds most of them (no price on it: the group's
    // amounts show only in ״שלי״). The free redo stays the primary. The set is
    // an ordinary shared one: only the lecture's parts that hold the mistakes
    // are prefilled (from=m), never the member's points.
    const mistakesLecture = !flags.sets
      ? null
      : setId
        ? (setInfo?.lecture ?? null)
        : scope?.kind === "mistakes"
          ? (scope.lecture ?? mostLecture(s.ids.map((id) => (data.byId[id] ? lectureOfQ(data.byId[id]) : null))))
          : null;
    const readLink = (qq: PublicQuestion) =>
      lectureOfQ(qq) ? (
        <button type="button" className="a-btn small pq-read" onClick={() => void toParagraph(qq)}>
          {paragraphLabel(qq)}
        </button>
      ) : null;
    const reviewRow = (r: S.Result) => {
      const qq = data.byId[r.id];
      const i = s.ids.indexOf(r.id);
      const expanded = open === r.id;
      return (
        <li key={r.id} className="pq-review">
          <button
            type="button"
            className="a-li pq-review-row"
            aria-expanded={s.timed ? undefined : expanded}
            onClick={() => (s.timed ? document.getElementById(`rq-${r.id}`)?.scrollIntoView({ block: "start" }) : setOpen(expanded ? null : r.id))}
          >
            <div>
              <b className="pq-review-topic">{reviewHead(qq, data.sheetExtras?.[qq.id]?.label)}</b>
              <span className="m" dir="rtl">
                {firstWords(qq.question)}
              </span>
            </div>
          </button>
          {expanded && !s.timed ? (
            <div className="a-stack pq-review-body">
              {showQuestion(qq, i, true)}
              {readLink(qq)}
            </div>
          ) : null}
        </li>
      );
    };
    return (
      <main className="practice-session is-end">
        <Head back={back} title={title}>
          <span className="a-chip busy">
            {total}/{total}
          </span>
        </Head>
        <div className="a-bar" aria-hidden="true">
          <i style={{ width: "100%" }} />
        </div>
        <section className="a-stack pq-end" aria-labelledby="end-h" data-good={sc.of > 0 && sc.right * 5 >= sc.of * 4 ? "" : undefined}>
          <h2 id="end-h" className="a-h1">
            סוף הסבב
          </h2>
          <p className="pq-score">
            <b>
              {sc.right} מתוך {sc.of}
            </b>{" "}
            <span>נכונות</span> <span className="a-chip">{setId ? SETS.stats.onlyMe : "רק לך"}</span>
          </p>
          {scope?.kind === "review" ? (
            // Slice 2: when the lecture comes back, and ״לא לחזור על ההרצאה הזו״ (package RV).
            <Suspense fallback={null}>
              <ReviewEnd ctx={ctx} lecture={scope.lecture} before={reviewBefore.current} />
            </Suspense>
          ) : null}
          {smartRound && data.smart ? (
            // ״תרגול חכם״: a line per topic, and when it comes back (package SM).
            <Suspense fallback={null}>
              <SmartEnd picks={data.smart.picks} results={counted} />
            </Suspense>
          ) : null}
          {flags.practiceFirst && setId && finish && !s.timed ? (
            // T2 (slice 1): a low first score is expected; the wrong ones come back in ״הטעויות שלי״.
            <Suspense fallback={null}>
              <TipLine ctx={ctx} place="setEnd" facts={{ setEnd: { first: finish.first, right: finish.right_n, total: finish.total, mistakes: flags.mistakes && wrong.length > 0 } }} />
            </Suspense>
          ) : null}
          {setId ? (
            <div className="pq-set-end">
              <SetStats stats={endStats} size={finish?.total || total} compact />
              {askName ? (
                <div className="a-callout quiet qs-optin" role="group" aria-label={SETS.stats.optin}>
                  <span>{SETS.stats.optin}</span>
                  <div className="a-row">
                    <button
                      type="button"
                      className="a-btn small"
                      onClick={() => {
                        setAskName(false);
                        void setNamesPref(true).then(() => setStats(setId).then(setEndStats)).catch(() => undefined);
                      }}
                    >
                      {SETS.stats.optinYes}
                    </button>
                    <button
                      type="button"
                      className="a-btn small ghost"
                      onClick={() => {
                        setAskName(false);
                        void setNamesPref(false).catch(() => undefined);
                      }}
                    >
                      {SETS.stats.optinNo}
                    </button>
                  </div>
                </div>
              ) : null}
              <p className="pq-set-links">
                {wrong.length && mistakesLecture ? (
                  <button type="button" className="a-link pq-mistakes-new" onClick={() => ctx.go({ v: "practice", l: mistakesLecture, x: "new", from: "m" })}>
                    {SETS.entryMistakesNew} ‹
                  </button>
                ) : null}
                <button
                  type="button"
                  className="a-link"
                  onClick={() =>
                    void shareSet(setId, setInfo?.size ?? total).then((r) =>
                      r === "copied" ? ctx.say(SETS.set.linkCopied) : r === "failed" ? ctx.say(`${SETS.set.linkSheet}: ${setLink(setId)}`) : undefined,
                    )
                  }
                >
                  {SETS.set.link} ‹
                </button>
              </p>
            </div>
          ) : null}
          {!setId && scope?.kind === "mistakes" && mistakesLecture ? (
            // The paid secondary right under the score (design §5.10), as at a set's end.
            <p className="pq-set-links">
              <button type="button" className="a-link pq-mistakes-new" onClick={() => ctx.go({ v: "practice", l: mistakesLecture, x: "new", from: "m" })}>
                {SETS.entryMistakesNew} ‹
              </button>
            </p>
          ) : null}
          {flags.similar && scope?.kind === "exam" && data.examKinds?.[scope.exam] === "sheet" ? (
            // Release B (design §5.11, OD12): the whole sheet's offer at the end of practising it.
            <Suspense fallback={null}>
              <SheetSimilar ctx={ctx} examId={scope.exam} quiet />
            </Suspense>
          ) : null}
          {wrong.length ? (
            <>
              <div className="a-sec">
                <h3>הטעויות בסבב</h3>
                {flags.doctor ? (
                  // הדוקטור in תרגול: "הטעויות שלי" itself, or this round's mistakes (at most 10).
                  <DoctorButton
                    open={{ mode: "practice", act: { k: "next" }, chips: [scope?.kind === "mistakes" ? { k: "mistakes" } : { k: "questions", ids: wrong.slice(0, 10).map((r) => r.id) }] }}
                  >
                    לעבור עליהן עם הדוקטור
                  </DoctorButton>
                ) : null}
              </div>
              <ul className="a-list pq-review-list">{wrong.map(reviewRow)}</ul>
            </>
          ) : null}
          {s.timed ? (
            <div className="a-stack pq-exam-review">
              {s.results
                .filter((r) => data.byId[r.id])
                .map((r) => {
                  const qq = data.byId[r.id];
                  return (
                    <div key={r.id} id={`rq-${r.id}`} className="a-card pq-exam-item">
                      {showQuestion(qq, s.ids.indexOf(r.id), true)}
                      {readLink(qq)}
                      <button type="button" className="a-link pq-flag-link" onClick={() => setFlagFor(qq.id)}>
                        משהו לא בסדר בשאלה?
                      </button>
                    </div>
                  );
                })}
            </div>
          ) : null}
          {left > 0 ? <p className="a-muted">{left === 1 ? "נשארה עוד שאלה אחת שלא ענית עליה." : `נשארו עוד ${left} שאלות שלא ענית עליהן.`}</p> : null}
          {scope?.kind === "review" ? null : (
            <button type="button" className="a-btn ghost pq-back" onClick={close}>
              {backWord}
            </button>
          )}
        </section>
        {scope?.kind === "review" ? (
          // A review step is sat once a day (what was wrong comes back tomorrow): no second round
          // here, only on with ״החזרה של היום״.
          <StickyActions>
            <button type="button" className="a-btn primary wide pq-review-on" onClick={close}>
              להמשיך
            </button>
          </StickyActions>
        ) : smartRound ? (
          // ״תרגול חכם״: another round, chosen afresh (what was wrong comes back on the next study day).
          <StickyActions>
            <button type="button" className="a-btn primary wide pq-smart-again" onClick={() => void again()}>
              עוד סבב
            </button>
          </StickyActions>
        ) : setId && wrongAgain.length ? (
          // A set's end (design §5.10): going over the mistakes is the free primary.
          <StickyActions>
            <button type="button" className="a-btn primary wide" onClick={onlyWrong}>
              {SETS.gen.again}
            </button>
            <button type="button" className="a-btn" onClick={() => void again()}>
              סבב נוסף
            </button>
          </StickyActions>
        ) : (
          <StickyActions>
            <button type="button" className="a-btn primary wide" onClick={() => void again()}>
              {/* "הטעויות שלי" (or a set's, km.) again is going over the mistakes (the free primary, §5.1). */}
              {flags.sets && mistakesRound ? SETS.gen.again : "סבב נוסף"}
            </button>
            {/* "הטעויות שלי" again is these mistakes: one button says it (with practice sets). */}
            {wrongAgain.length && !(flags.sets && mistakesRound) ? (
              <button type="button" className="a-btn" onClick={onlyWrong}>
                רק הטעויות מהסבב
              </button>
            ) : null}
          </StickyActions>
        )}
        {sheets}
      </main>
    );
  }

  /* ── A question, then its autopsy ── */
  const shownFb = q && !s.timed ? S.visibleFeedback(s, q.id, q.form) : null;
  const last = s.i >= total - 1;
  // Release B (design §5.10): after a wrong answer to a sheet's item or a twin, similar questions.
  // In a set's round only the sheet's own set, where new twins go (an answer elsewhere is "not in set").
  const qResult = q ? s.results.find((r) => r.id === q.id) : undefined;
  const simFor =
    flags.similar &&
    q &&
    shownFb &&
    qResult &&
    !qResult.correct &&
    !s.feedback[q.id]?.personal &&
    (q.source === "twin" || (q.source === "exam" && q.exam_id && data.examKinds?.[q.exam_id] === "sheet")) &&
    (scope?.kind !== "set" || setInfo?.kind === "sheet");
  return (
    <main className={`practice-session${shownFb ? " has-feedback" : ""}`}>
      <Head back={back} title={title}>
        {timed ? (
          <span className={`a-chip ${remaining <= 10 ? "warn" : ""} pq-clock`.replace("  ", " ")} role="timer" aria-label={`נשארו ${remaining} שניות`}>
            <bdi dir="ltr">
              {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
            </bdi>
          </span>
        ) : null}
        <span className="a-chip busy pq-pos" aria-label={`שאלה ${s.i + 1} מתוך ${total}`}>
          <bdi dir="ltr">
            {s.i + 1}/{total}
          </bdi>
        </span>
      </Head>
      <div className="a-bar" role="progressbar" aria-label="ההתקדמות בסבב" aria-valuemin={0} aria-valuemax={total} aria-valuenow={s.results.length}>
        <i style={{ width: `${Math.round((100 * (s.i + (shownFb ? 1 : 0))) / Math.max(1, total))}%` }} />
      </div>
      {q ? showQuestion(q, s.i, false) : <Loading />}
      {simFor && q ? (
        <Suspense fallback={null}>
          <SimilarOffer key={q.id} ctx={ctx} questionId={q.id} examId={q.source === "exam" ? q.exam_id : null} inRound={s.ids} onAdd={addNext} onNext={goNext} />
        </Suspense>
      ) : null}
      {q && sheetForm(q) && !shownFb ? (
        sheetAct ? (
          <StickyActions>
            <button type="button" className="a-btn primary wide" disabled={sheetAct.busy} onClick={sheetAct.run}>
              {sheetAct.label}
            </button>
          </StickyActions>
        ) : null
      ) : q ? (
        <StickyActions>
          {shownFb ? (
            <>
              {lectureOfQ(q) ? (
                <button type="button" className="a-btn pq-paragraph" onClick={() => void toParagraph(q)}>
                  {paragraphLabel(q)}
                </button>
              ) : null}
              <button type="button" className="a-btn icon pq-flag" aria-label="משהו לא בסדר בשאלה?" onClick={() => setFlagFor(q.id)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                  <line x1="4" y1="22" x2="4" y2="15" />
                </svg>
              </button>
              <button type="button" className="a-btn primary pq-next" onClick={goNext}>
                {last ? "לסיכום הסבב" : "לשאלה הבאה"}
              </button>
            </>
          ) : (
            <>
              {/* What "לבדוק" waits for, right above it (§5.11; with practice sets). */}
              {flags.make && noteNow ? (
                <p id="pq-check-why" className="a-small a-muted pq-foot-note">
                  קודם לסמן כמה בטוחים
                </p>
              ) : null}
              <button
                type="button"
                className="a-btn primary wide"
                disabled={!ready || bet === null || sending}
                aria-describedby={flags.make && noteNow ? "pq-check-why" : undefined}
                onClick={check}
              >
                {sending ? "בודקים…" : "לבדוק"}
              </button>
            </>
          )}
        </StickyActions>
      ) : null}
      {sheets}
    </main>
  );
}
