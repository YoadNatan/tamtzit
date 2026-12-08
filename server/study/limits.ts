import { POLICY } from "./budget.js";

/* ── Package K's numbers, in one place (design-collab §4.1, spec §4.8-§4.9) ──
 *
 * Where "לשאול" and the memory aids stop is POLICY's (budget.ts, spec §2.4):
 * since Yoad's decision of 8 Dec 2026, only the month's cap. study_reserve()
 * checks it; these are what the ops show (a day's "נשארו היום 18" only while
 * POLICY counts the kind a day, null otherwise) and how big each call may be. */

/** Effort is fixed per op: an effort change invalidates the prompt cache, and
 *  every member's questions on a lecture should read one cache entry. */
export const ASK_EFFORT = "low" as const;
export const ROUTE_EFFORT = "low" as const;
export const MNEMONIC_EFFORT = "medium" as const;

/** max_tokens bounds thinking and the answer together. */
export const ASK_MAX_TOKENS = 3000;
export const ROUTE_MAX_TOKENS = 1500;
export const MNEMONIC_MAX_TOKENS = 5000;

/** Both ops stop their model call this long after the function started
 *  (answers are short; Vercel would end the function at 300 s). */
export const COLLAB_TIME_LIMIT_MS = 120_000;

/** What a "לשאול" request may carry (larger: 400). The history is the phone's
 *  copy of the conversation, at most 3 earlier turns of the same lecture, each
 *  signed by this server (review m10). */
export const ASK_LIMITS = { question: 500, turns: 3, turnU: 3000, turnA: 4000 } as const;

/** The answer streams in lines at most this often, not one line per token. */
export const ASK_LINE_MS = 80;

/** A library question is routed to at most this many lectures (the first is
 *  answered; the second is offered as "לשאול גם על"). */
export const ROUTE_MAX_LECTURES = 2;

/** Memory aids: at most 3 shown; the source is the block (or a heading's
 *  topic) and the slides it cites. */
export const MAX_AIDS = 3;
export const AID_TARGET_CHARS = 6000;
export const AID_SLIDES_CHARS = 8000;

/** The daily limits as POLICY sets them, for the "left" of each done line
 *  (null: the kind is not counted a day, and no line is shown). */
export const DAILY_ASKS: number | null = POLICY.ask.daily;
export const DAILY_MNEMONICS: number | null = POLICY.mnemonic.daily;

/** fix_check (§12.3.K, X2): one short structured call per tap, effort low. */
export const FIX_CHECK_EFFORT = "low" as const;
export const FIX_CHECK_MAX_TOKENS = 800;
/** What the check reads of the cited slides (at most 6 slides, §12.3.K's source rule). */
export const FIX_CHECK_SLIDES_CHARS = 12_000;

/** VAR (§12.4.V, op "var"): one structured call per yellow card, effort
 *  medium, at most 4,000 tokens, stopped 120 s after the function started;
 *  at most 6 slides (both claims' and the paragraph's own tags) and 4 of
 *  their pictures. "≈ $0.08" a dispute; the worst reservation ≈ $0.13. */
export const VAR_EFFORT = "medium" as const;
export const VAR_MAX_TOKENS = 4000;
export const VAR_TIME_LIMIT_MS = 120_000;
export const VAR_MAX_SLIDES = 6;
export const VAR_MAX_PICTURES = 4;
/** What the call reads of the booklet's part (the paragraph is always sent whole). */
export const VAR_PART_CHARS = 12_000;

/* ── Package J: the association wall (spec §12.5.J) ── */
/** "תנו לי 3": the drafts' call (effort medium, max_tokens 3,000). */
export const WALL_DRAFTS_EFFORT = "medium" as const;
export const WALL_DRAFTS_MAX_TOKENS = 3000;
/** The check of a would-be winner: one short call (effort low, 1,000). */
export const WALL_CHECK_EFFORT = "low" as const;
export const WALL_CHECK_MAX_TOKENS = 1000;
/** What the check reads: the paragraph and the entry's slides, at most 4,000 characters. */
export const WALL_CHECK_CHARS = 4000;
/** Both ops stop their call this long after the function started. */
export const WALL_TIME_LIMIT_MS = 120_000;
/** "נשארו היום {n}": paid draft requests a day per person (POLICY, review F-19). */
export const DAILY_DRAFTS: number | null = POLICY.mnemonic.daily;

/* ── Package E: a member's own trap (spec §12.6.E, op "trap_check") ── */
/** One structured call per check (effort medium, max_tokens 2,500), stopped
 *  120 s after the function started; the system is TRAP_CHECK_SYSTEM and the
 *  lecture (cached). "≈ $0.03" a check, as the trap screen says. */
export const TRAP_CHECK_EFFORT = "medium" as const;
export const TRAP_CHECK_MAX_TOKENS = 2500;
export const TRAP_CHECK_TIME_LIMIT_MS = 120_000;
/** What the call reads of the paragraph the trap is on. */
export const TRAP_PARAGRAPH_CHARS = 2000;
/** Paid checks a day per person (POLICY; null: not counted). */
export const DAILY_TRAP_CHECKS: number | null = POLICY.trap_check.daily;

/* ── Package Y: "השוואת מודלים", the op lab (design-models §7.5, D14, D15;
 *    Yoad's OD4: a fixed line of $3.30 a month, $1.50 a run, 3 runs a day) ──
 * The line, the run's cap and the day's count are section Y's
 * (lab_settings, study_lab_plan and study_lab_claim decide); the server
 * checks the run's cap first only to refuse before it reads any material. */
/** A run's worst case, the default of lab_settings.run_cap. */
export const LAB_RUN_CAP_USD = 1.5;
/** An unverified price (a vendor page not checked) is estimated this much higher in comparisons (D16). */
export const LAB_UNVERIFIED_FACTOR = 1.5;
/** A run's answers stop this long after the function started, or 25 s
 *  before its deadline (the save keeps that much); 200 s when a paid
 *  check follows in the same invocation (practice, WP8). */
export const LAB_ANSWER_MS = 270_000;
export const LAB_CHECKED_ANSWER_MS = 200_000;
export const LAB_SAVE_MS = 25_000;
/** The run's status is read this often while its answers stream; "cancelled" stops them (D10). */
export const LAB_POLL_MS = 10_000;
/** The question check's material: this many bank questions by default, at most LAB_SOLVER_MAX. */
export const LAB_SOLVER_ITEMS = 10;
export const LAB_SOLVER_MAX = 20;
/** A picture of a frozen request is signed per call: for Claude as the
 *  production calls do (30 minutes), for another provider for 120 s (D18). */
export const LAB_SIGN_SECONDS = 1800;
export const LAB_SIGN_SECONDS_OTHER = 120;
/** The short kinds members rate (WP8): practice and a set's batch write this
 *  many questions, cards this many cards (production writes more: the rating
 *  stays short); a summary part's answer is capped at this many tokens
 *  (D15: 16k instead of 48k, so the run's cap is real); "לשאול"'s typed
 *  question is at most this long. */
export const LAB_PRACTICE_COUNT = 3;
export const LAB_CARDS_COUNT = 6;
export const LAB_PART_TOKENS = 16_000;
export const LAB_ASK_CHARS = 500;
/** The AI score (OD12): its call's output cap, a base and per answer. */
export const LAB_JUDGE_TOKENS = 1_500;
export const LAB_JUDGE_TOKENS_EACH = 900;

/* ── הדוקטור (docs/study/doctor.md): op "chat" ── */
/** Effort low, as "לשאול": every message about a lecture reads one cache entry. */
export const CHAT_EFFORT = "low" as const;
/** max_tokens of an answer, a hint or a quick question. */
export const CHAT_MAX_TOKENS = 2500;
/** What a message may carry (larger: 400 "bad input"): its text, its context
 *  chips (ids only), the ids of a "questions" chip; what the model reads back
 *  of the chat (its last messages, each cut) and of a second lecture (its
 *  summary only, cut); the questions it reads (all attached ones together,
 *  her mistakes the most recent); the messages read to know which questions
 *  the chat already asked; a chip's label. */
export const CHAT_LIMITS = {
  text: 1000,
  chips: 4,
  ids: 10,
  history: 8,
  historyChars: 4000,
  summaryChars: 15_000,
  mistakes: 10,
  questions: 12,
  scan: 40,
  label: 60,
} as const;
/** A member's messages to the doctor a day (POLICY.chat; null: not counted). */
export const DAILY_CHATS: number | null = POLICY.chat.daily;
