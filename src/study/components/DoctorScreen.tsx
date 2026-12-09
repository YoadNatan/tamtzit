import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Ctx } from "../features/types";
import { getLecture, type Lecture } from "../lib/api";
import {
  addChip,
  answerBank,
  answerQuick,
  chatChips,
  chatMessages,
  chatQuestions,
  chatsLeft,
  chatStream,
  chipKey,
  chipLabels,
  chipsToSend,
  cites,
  codeOf,
  deleteChat,
  forget,
  getChat,
  getMemory,
  getPrefs,
  keepCites,
  LEVELS,
  listChats,
  MAX_CHIPS,
  MAX_TEXT,
  pickerRows,
  pinChat,
  setPrefs,
  type Act,
  type ChatLine,
  type ChatQ,
  type ChatRow,
  type Chip,
  type DoctorOpen,
  type Level,
  type MemoryItem,
  type MessageRow,
  type Mode,
  type NumberedLecture,
  type PickRow,
} from "../lib/doctor";
import { actLine, chatText, DR, doctorFail, keyLine, leftLine, memoryLine, removeLabel, scoreLine } from "../lib/doctorCopy";
import { actMode, AGAIN, autoMode, chipMode, keepPick, PICKS, PRACTICE_IT, readPick, REDO, startersFor, SUM_CHAT, type Pick } from "../lib/doctorMode";
import { DEFAULT_STYLE, keepStyle, LENGTHS, readStyle, sameAsDefault, SIZES, styleBody, TERMS, type Style } from "../lib/doctorStyle";
import type { Flag } from "../lib/practice";
import { isolateLatin, richText } from "../lib/rich";
import type { Route } from "../lib/route";
import { Icon } from "./Icon";
import { Sheet, SheetClose, useSheet } from "./Shell";
import SlideSheet from "./SlideSheet";
import SummaryView from "./SummaryView";
import { timeAgo } from "./Together";

const FlagSheet = lazy(() => import("./FlagSheet"));

/* ── הדוקטור, the chat (docs/study/doctor.md "Screens"; mockups א to ד, ז) ──
 *
 * A full-height layer over the screen, with its own history entry: Back,
 * Escape and ✕ close it, and the screen under it stays as it was. Top to
 * bottom: the head (✕, the chat's title, "השיחות שלי", a new chat), "מתוך:"
 * with the chips (each removable; "+" adds), the messages (a new chat starts
 * with a step of each mode and the latest chats), the follow-ups with
 * "נראה לי שזה לא נכון" (all in the messages' flow, under the last one), how
 * the doctor answers (the pill: "אוטומטי" or one mode; its sheet also holds
 * the level, the answers' settings and the text size, lib/doctorStyle.ts),
 * the composer ("+" or a "#" opens the
 * picker; "לעצור" while the answer is written, keeping what arrived) and the
 * day's line. One chat holds every mode: each message is answered in its own
 * (lib/doctorMode.ts), the answer says which, and a switch shows in the chat.
 * Only the doctor's own answers speak in the first person; this chrome never
 * does.
 *
 * A question in the chat is answered here: a bank question through
 * study_answer_question (practice and "הטעויות שלי" count it), a quick one
 * through study_doctor_quick_answer. Its key reaches the phone only with the
 * answer. Citations open the slide over the chat. */

type Msg = {
  key: string;
  role: "member" | "doctor";
  /** The mode it was asked and answered in. */
  mode?: Mode;
  body: string;
  stop?: string | null;
  follow?: string[];
  lectures?: NumberedLecture[];
  multi?: boolean;
  q?: ChatQ;
  /** The answer is being written. */
  live?: boolean;
};
type Over = "how" | "more" | "chats" | "memory" | "pick" | { flag: ChatQ } | { slide: { lecture: string; n: number } } | null;

const LETTERS = ["א", "ב", "ג", "ד", "ה", "ו"];
const DEFAULT_LEVEL: Level = "normal";

/** The stored messages as the chat shows them. */
function fromRows(rows: MessageRow[], qs: Map<string, ChatQ>): Msg[] {
  return rows.map((r) => ({
    key: r.id,
    role: r.role,
    mode: r.mode,
    body: r.body,
    stop: r.meta?.stop ?? null,
    follow: r.meta?.follow ?? [],
    lectures: r.meta?.lectures,
    multi: r.meta?.multi,
    q: qs.get(r.id),
  }));
}

/** Grows the field with its text, up to about six lines. */
function fit(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight + 2, 160)}px`;
}

export default function DoctorScreen({ ctx, open, onClose }: { ctx: Ctx; open: DoctorOpen; onClose: () => void }) {
  const group = ctx.group.id;
  const box = useRef<HTMLElement>(null);
  const abort = useRef<AbortController | null>(null);
  // Closing stops an answer that is being written (the server keeps what arrived).
  const layer = useSheet(box, () => {
    abort.current?.abort();
    onClose();
  });

  const [chat, setChat] = useState<{ id: string | null; title: string }>({ id: null, title: "" });
  // "אוטומטי" or one mode, kept on the phone; a screen's act brings its own (open.mode).
  const [pick, setPick] = useState<Pick>(readPick);
  const [level, setLevel] = useState<Level>(DEFAULT_LEVEL);
  // How the answers look and read, kept on this phone (the answers' part goes with each message).
  const [style, setStyle] = useState<Style>(readStyle);
  const [chips, setChips] = useState<Chip[]>(() => (open.chips ?? []).slice(0, MAX_CHIPS));
  const [labels, setLabels] = useState<Map<string, string>>(() => new Map());
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const [over, setOver] = useState<Over>(null);
  const [ready, setReady] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const sending = useRef(false);
  const near = useRef(true);
  // Scrolled up, far from the end: "לסוף השיחה" shows.
  const [away, setAway] = useState(false);

  // A sheet asked for at the start (the chats from "יחד") opens once the
  // layer has its own history entry: under it, Back and ✕ close the sheet
  // first, not the layer (useSheet's entries are a stack).
  useEffect(() => {
    if (open.view) setOver(open.view);
  }, []);

  const refreshLeft = useCallback(() => {
    chatsLeft(group)
      .then(setLeft)
      .catch(() => undefined);
  }, [group]);

  async function resume(row: ChatRow) {
    const rows = await chatMessages(row.id);
    const qs = await chatQuestions(group, rows);
    const kept = chatChips(row);
    setChat({ id: row.id, title: row.title });
    setLevel(row.level);
    setChips(kept);
    // The server's words for the chips, from the last answer that read them all.
    const last = [...rows].reverse().find((r) => r.role === "doctor" && r.meta?.ctx?.length === kept.length)?.meta?.ctx;
    if (last)
      setLabels((x) => {
        const next = new Map(x);
        kept.forEach((c, i) => {
          if (c.k !== "topic" && last[i]?.label) next.set(chipKey(c), last[i].label);
        });
        return next;
      });
    setMsgs(fromRows(rows, qs));
    near.current = true;
  }

  // The remembered level, the day's line, and a chat to go on with.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const prefs = await getPrefs(group).catch(() => null);
      if (!alive) return;
      if (prefs?.level) setLevel(prefs.level);
      if (open.chat) {
        try {
          const row = await getChat(open.chat);
          if (alive && row) await resume(row);
        } catch (e) {
          if (alive) setError(doctorFail(codeOf(e)));
        }
      }
      if (alive) setReady(true);
    })();
    refreshLeft();
    return () => {
      alive = false;
    };
    // Once, as the chat opens.
  }, []);

  // The chips' words, until the server says them.
  const chipsKey = chips.map(chipKey).join("|");
  useEffect(() => {
    const missing = chips.filter((c) => !labels.has(chipKey(c)));
    if (!missing.length) return;
    let alive = true;
    chipLabels(group, missing)
      .then((m) => alive && setLabels((x) => new Map([...m, ...x])))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [chipsKey]);
  const labelOf = (c: Chip) => labels.get(chipKey(c)) ?? DR.loading;

  // What opened it: an act or a first message goes at once, once the prefs are in.
  const started = useRef(false);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    if (open.act) void send({ act: open.act, mode: open.mode });
    else if (open.text?.trim()) void send({ text: open.text });
  }, [ready]);

  // The newest message in view (and the steps under it), unless the member scrolled up to read.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    if (near.current) el.scrollTop = el.scrollHeight;
    else setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 240);
  }, [msgs, busy, style.size, style.follow]);
  // And while the list changes size (the keyboard opens, the phone turns): the end stays in view.
  useEffect(() => {
    const el = list.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const keep = new ResizeObserver(() => {
      if (near.current) el.scrollTop = el.scrollHeight;
    });
    keep.observe(el);
    return () => keep.disconnect();
  }, []);
  const toEnd = () => {
    const el = list.current;
    if (!el) return;
    near.current = true;
    setAway(false);
    el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const newChat = () => {
    abort.current?.abort();
    setChat({ id: null, title: "" });
    setMsgs([]);
    setError("");
  };

  // A picked mode is remembered (and the memory shows it); "אוטומטי" keeps none.
  const choose = (p: Pick) => {
    setPick(p);
    keepPick(p);
    void (p === "auto" ? forget(group, "mode") : setPrefs(group, { mode: p })).catch(() => undefined);
  };
  /** The mode of the chat's last message, where "אוטומטי" goes on. */
  const lastMode = useMemo(() => [...msgs].reverse().find((d) => d.mode)?.mode ?? null, [msgs]);
  // While they type in "אוטומטי": the mode their words ask for, on the pill.
  const guess = pick === "auto" && text.trim() ? autoMode(text, lastMode) : null;
  const pickLevel = (l: Level) => {
    setLevel(l);
    void setPrefs(group, { level: l }).catch(() => undefined);
  };
  /** A setting changed in the sheet: kept on this phone, and the next message goes with it. */
  const changeStyle = (patch: Partial<Style>) => {
    const next = { ...style, ...patch };
    setStyle(next);
    keepStyle(next);
  };
  const resetStyle = () => {
    setStyle(DEFAULT_STYLE);
    keepStyle(DEFAULT_STYLE);
    ctx.say(DR.setDone);
  };

  /** Sends a message or an act; the answer streams into the chat. Its mode:
   *  the step's own (a suggestion, an act), else the pick, or in "אוטומטי"
   *  the one the words ask for. A fixed pick follows the step taken. */
  async function send(o: { text?: string; act?: Act; mode?: Mode; stem?: string }) {
    const words = (o.text ?? "").trim().slice(0, MAX_TEXT);
    if (sending.current || (!words && !o.act)) return;
    sending.current = true;
    const m = o.mode ?? (o.act ? actMode(o.act, lastMode, pick === "auto" ? "explain" : pick) : pick === "auto" ? autoMode(words, lastMode) : pick);
    if (pick !== "auto" && m !== pick) setPick(m);
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    setError("");
    const stamp = Date.now();
    const mine = `m${stamp}`;
    const live = `d${stamp}`;
    setMsgs((x) => [...x, { key: mine, role: "member", mode: m, body: actLine(o.act ?? null, words, o.stem ?? "") }, { key: live, role: "doctor", mode: m, body: "", live: true }]);
    if (!o.act) {
      setText("");
      requestAnimationFrame(() => fit(field.current));
    }
    near.current = true;
    // A course's chip asks about the message itself (or the course's name).
    const sent = chipsToSend(chips, words, (c) => (labels.get(chipKey(c)) ?? "").replace(/^הקורס: /, ""));
    let opened = false;
    const patch = (f: (d: Msg) => Msg) => setMsgs((x) => x.map((d) => (d.key === live ? f(d) : d)));
    /** Ends the answer being written: what arrived stays (with its stop), an empty one goes. */
    const settle = (stop: string | null) => setMsgs((x) => x.flatMap((d) => (d.key !== live ? [d] : d.body || d.q ? [{ ...d, live: false, stop }] : [])));
    const onLine = (l: ChatLine) => {
      if (l.t === "chat") {
        opened = true;
        setChat({ id: l.id, title: l.title });
      } else if (l.t === "ctx") {
        // The server's words for each chip, in the order sent (a course's own stays: each message asks anew).
        setLabels((x) => {
          const next = new Map(x);
          chips.forEach((c, i) => {
            if (c.k !== "topic" && l.items[i]?.label) next.set(chipKey(c), l.items[i].label);
          });
          return next;
        });
        patch((d) => ({ ...d, lectures: l.lectures, multi: l.lectures.length > 1 }));
      } else if (l.t === "q") {
        patch((d) => ({ ...d, q: { id: l.id, msg: l.msg, stem: l.stem, vignette: l.vignette, options: l.options, lecture: l.lecture, quick: l.quick, mode: l.mode } }));
      } else if (l.t === "a") {
        patch((d) => ({ ...d, body: d.body + l.d }));
      } else if (l.t === "done") {
        setMsgs((x) =>
          x.flatMap((d) => (d.key !== live ? [d] : d.body || d.q ? [{ ...d, key: l.id ?? d.key, live: false, stop: l.stop, follow: l.follow }] : [])),
        );
        if (l.left !== null) setLeft(l.left);
      }
    };
    try {
      // The answers' settings only when one is not as usual (styleBody): otherwise the body is as it always was.
      const sb = styleBody(style);
      await chatStream({ group, chat: chat.id, mode: m, level, ...(sb ? { style: sb } : {}), text: words, context: sent, ...(o.act ? { act: o.act } : {}) }, onLine, ctl.signal);
      // A stream that ended with no "done" (cut on the way): what arrived stays.
      settle("timeout");
    } catch (e) {
      const code = codeOf(e);
      if (!opened) {
        // Refused or stopped before it started: nothing was stored, the words go back to the field.
        setMsgs((x) => x.filter((d) => d.key !== live && d.key !== mine));
        if (!o.act && words) setText(words);
        if (!ctl.signal.aborted) setError(code === "network" ? DR.notSent : doctorFail(code));
      } else if (ctl.signal.aborted) {
        // "לעצור": what arrived stays, as the server keeps it.
        settle("aborted");
      } else if (code === "network") {
        settle("timeout");
      } else {
        // The model's refusal, or a quick question that did not come out: nothing of it was stored.
        setMsgs((x) => x.filter((d) => d.key !== live));
        setError(doctorFail(code));
      }
    } finally {
      if (abort.current === ctl) abort.current = null;
      sending.current = false;
      setBusy(false);
      refreshLeft();
    }
  }

  const lastDoctor = [...msgs].reverse().find((d) => d.role === "doctor" && !d.live);
  // A bank question: its "מה לא בסדר בשאלה?"; an answer: the doctor checks it again.
  const canWrong = Boolean(lastDoctor && (lastDoctor.q ? !lastDoctor.q.quick : lastDoctor.body.trim()));
  const wrong = () => {
    if (lastDoctor?.q && !lastDoctor.q.quick) setOver({ flag: lastDoctor.q });
    else void send({ act: { k: "wrong" } });
  };

  const onText = (v: string) => {
    // A "#" in an empty field opens the picker, as "+" does.
    if (v === "#" && !text) return setOver("pick");
    setText(v.slice(0, MAX_TEXT));
  };

  const go = (r: Route) => layer.closeThen(() => ctx.go(r));
  const closeOver = (which: Over) => () => setOver((s) => (s === which ? null : s));
  /** "לבחון אותי על זה" (or a start's own words): a question from the chips' material (the bank's, else a quick one). */
  const practiceIt = (words: string) => void send({ act: { k: "next" }, text: words, mode: "practice" });
  /** "תשובה אחרת" and "עוד": the member's words, in their mode or the last answer's own. */
  const redo = (words: string, mode: Mode | null) => void send({ text: words, mode: mode ?? lastDoctor?.mode ?? lastMode ?? "explain" });
  /** The whole chat as text: called right from the tap (a phone allows the clipboard only then). */
  const copyChat = async () => {
    const text = chatText(
      chat.title,
      msgs.filter((d) => !d.live).map((d) => ({ role: d.role, mode: d.mode, body: d.q ? questionText(d.q) : d.body })),
    );
    try {
      await navigator.clipboard.writeText(text);
      ctx.say(DR.chatCopied);
    } catch {
      /* no clipboard here */
    }
  };
  const openChat = (row: ChatRow) => {
    newChat();
    resume(row).catch((e: unknown) => setError(doctorFail(codeOf(e))));
  };
  const pillText = pick === "auto" ? (guess ? `${DR.auto} · ${DR.modes[guess]}` : DR.auto) : DR.modes[pick];
  // Beside the pill: what is not as usual (the level, the length, the terms).
  const notes = [
    level !== DEFAULT_LEVEL ? `${DR.levelGroup}: ${DR.levels[level]}` : "",
    style.length === "normal" ? "" : DR.pillLength[style.length],
    style.terms === "he" ? DR.pillTerms : "",
  ].filter(Boolean);
  // While the chat practices: its right answers so far.
  const answered = msgs.filter((d) => d.q?.done);
  const score = answered.length && lastDoctor?.mode === "practice" ? scoreLine(answered.filter((d) => d.q?.done?.correct).length, answered.length) : "";

  // The messages, with a line where the mode changes ("עוברים להעמקה").
  const shown: ReactNode[] = [];
  let before: Mode | undefined;
  for (const d of msgs) {
    if (d.role === "member" && d.mode && before && d.mode !== before)
      shown.push(
        <p key={`s-${d.key}`} className="dr-shift" data-mode={d.mode}>
          <span>{DR.shift[d.mode]}</span>
        </p>,
      );
    if (d.mode) before = d.mode;
    shown.push(
      d.role === "member" ? (
        <div key={d.key} className="a-bubble me dr-me" dir="auto">
          {isolateLatin(d.body, `m${d.key}`)}
        </div>
      ) : d.q ? (
        <QuestionCard
          key={d.key}
          q={d.q}
          busy={busy}
          onAnswered={(q) => setMsgs((x) => x.map((y) => (y.key === d.key ? { ...y, q } : y)))}
          onAct={(act, stem, m) => void send({ act, stem, mode: m })}
          onError={setError}
        />
      ) : (
        <DoctorAnswer
          key={d.key}
          ctx={ctx}
          msg={d}
          last={!busy && d.key === lastDoctor?.key}
          onSlide={(lecture, n) => setOver({ slide: { lecture, n } })}
          onAgain={() => redo(AGAIN, null)}
          onMore={() => setOver("more")}
        />
      ),
    );
  }

  return (
    <>
      <div className="dr-backdrop" />
      <section ref={box} className="dr-layer" data-size={style.size} role="dialog" aria-modal="true" aria-labelledby="dr-title" tabIndex={-1}>
        <header className="ph-head dr-head">
          <SheetClose onClick={layer.close} />
          <h2 id="dr-title" className="t">
            <Icon name="spark" size={18} />
            <span dir={chat.title ? "auto" : undefined}>{chat.title ? isolateLatin(chat.title, "t") : DR.name}</span>
          </h2>
          <button type="button" className="a-btn ghost small dr-mine" aria-haspopup="dialog" onClick={() => setOver("chats")}>
            <Icon name="chat" size={16} />
            <span>{DR.myChats}</span>
          </button>
          {msgs.length ? (
            <button type="button" className="a-btn ghost icon" aria-label={DR.newChat} onClick={newChat}>
              <Icon name="pen" size={16} />
            </button>
          ) : null}
        </header>

        <div className="dr-ctx" role="group" aria-label={DR.from}>
          <span className="a-small a-muted">{DR.from}</span>
          {chips.length ? (
            chips.map((c) => (
              <span key={chipKey(c)} className="a-chip dr-chip">
                <bdi>{labelOf(c)}</bdi>
                <button type="button" className="dr-x" aria-label={removeLabel(labelOf(c))} onClick={() => setChips((x) => x.filter((y) => chipKey(y) !== chipKey(c)))}>
                  ✕
                </button>
              </span>
            ))
          ) : (
            <span className="a-small">{DR.fromNothing}</span>
          )}
          <button type="button" className="a-btn ghost small dr-add" onClick={() => setOver("pick")}>
            + {DR.add}
          </button>
        </div>

        <div
          ref={list}
          className="dr-msgs"
          onScroll={(e) => {
            const el = e.currentTarget;
            const gap = el.scrollHeight - el.scrollTop - el.clientHeight;
            near.current = gap < 80;
            setAway(gap > 240);
          }}
        >
          {msgs.length === 0 ? (
            <div className="dr-intro">
              <div className="dr-hello">
                <span className="dr-hello-mark" aria-hidden="true">
                  <Icon name="spark" size={22} />
                </span>
                <p className="a-para">
                  <b>{DR.hello}</b>
                </p>
                <p className="a-small a-muted">{pick === "auto" ? DR.helloAuto : DR.intro[pick]}</p>
              </div>
              {!ready ? null : chips.length ? (
                <div className="dr-starters" role="group" aria-label={DR.startHere}>
                  {startersFor(chips).map((st) => (
                    <button
                      key={st.text}
                      type="button"
                      className="a-chip dr-f dr-start"
                      data-mode={st.mode}
                      title={DR.modes[st.mode]}
                      disabled={busy}
                      onClick={() => (st.mode === "practice" ? practiceIt(st.text) : void send({ text: st.text, mode: st.mode }))}
                    >
                      <span className="dr-dot" aria-hidden="true" />
                      <span className="dr-f-t">{st.text}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="a-small">{DR.addFirst}</p>
              )}
              <RecentChats group={group} listOpen={over === "chats"} onOpen={openChat} onAll={() => setOver("chats")} />
              <p className="a-small a-muted">{DR.privacy}</p>
            </div>
          ) : (
            <>
              {shown}
              {score ? <p className="a-small dr-score">{score}</p> : null}
              {!busy && lastDoctor ? (
                <div className="dr-follow" role="group" aria-label={DR.follow}>
                  {(style.follow ? (lastDoctor.follow ?? []) : []).map((f) => {
                    // Each step says where it leads: its own mode's dot. Its words in one piece (a Latin word keeps its place).
                    const fm = chipMode(f, pick, lastMode);
                    return (
                      <button key={f} type="button" className="a-chip dr-f" data-mode={fm} title={DR.modes[fm]} onClick={() => void send({ text: f, mode: fm })}>
                        <span className="dr-dot" aria-hidden="true" />
                        <span className="dr-f-t" dir="auto">
                          {isolateLatin(f, `f${f}`)}
                        </span>
                      </button>
                    );
                  })}
                  {lastDoctor.mode === "practice" ? (
                    <button type="button" className="a-chip dr-f" data-mode="practice" title={DR.modes.practice} onClick={() => void send({ act: { k: "next" }, mode: "practice" })}>
                      <span className="dr-dot" aria-hidden="true" />
                      <span className="dr-f-t">{DR.next}</span>
                    </button>
                  ) : chips.length ? (
                    <button type="button" className="a-chip dr-f" data-mode="practice" title={DR.modes.practice} onClick={() => practiceIt(PRACTICE_IT)}>
                      <span className="dr-dot" aria-hidden="true" />
                      <span className="dr-f-t">{PRACTICE_IT}</span>
                    </button>
                  ) : null}
                  {canWrong ? (
                    <button type="button" className="a-chip dr-f dr-wrong" onClick={wrong}>
                      {DR.wrong}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
        <p className="sr-only" role="status">
          {busy ? DR.writing : ""}
        </p>

        <div className="dr-foot">
          {away && msgs.length ? (
            <button type="button" className="dr-down" aria-label={DR.toEnd} title={DR.toEnd} onClick={toEnd}>
              <Icon name="down" size={20} />
            </button>
          ) : null}
          {error ? (
            <p className="a-error a-small" role="alert">
              {error}
            </p>
          ) : null}
          <div className="dr-pickrow">
            <button type="button" className="dr-pill" data-mode={pick === "auto" ? (guess ?? "auto") : pick} aria-haspopup="dialog" aria-label={`${DR.how}: ${pillText}`} onClick={() => setOver("how")}>
              {pick === "auto" ? <Icon name="spark" size={14} /> : <span className="dr-dot" aria-hidden="true" />}
              <span>{pick === "auto" ? DR.auto : DR.modes[pick]}</span>
              {guess ? <span className="dr-guess">{DR.modes[guess]}</span> : null}
              <span className="dr-caret" aria-hidden="true">
                ▾
              </span>
            </button>
            {notes.length ? <span className="a-small a-muted dr-notes">{notes.join(" · ")}</span> : null}
          </div>
          <form
            className="a-row dr-composer"
            onSubmit={(e) => {
              e.preventDefault();
              void send({ text });
            }}
          >
            <button type="button" className="a-btn ghost icon" aria-label={DR.add} onClick={() => setOver("pick")}>
              +
            </button>
            <textarea
              ref={field}
              className="a-input"
              rows={1}
              dir={text ? "auto" : "rtl"}
              value={text}
              maxLength={MAX_TEXT}
              enterKeyHint="send"
              aria-label={DR.composer}
              placeholder={DR.placeholder[pick]}
              onChange={(e) => {
                onText(e.target.value);
                fit(e.target);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send({ text });
                }
              }}
            />
            {busy ? (
              <button type="button" className="a-btn" onClick={() => abort.current?.abort()}>
                {DR.stop}
              </button>
            ) : (
              <button type="submit" className="a-btn primary icon" disabled={!text.trim()} aria-label={DR.send}>
                <Icon name="send" size={16} />
              </button>
            )}
          </form>
          {left !== null ? <p className="a-small a-muted dr-left">{leftLine(left)}</p> : null}
        </div>

        {over === "how" ? (
          <Sheet label={DR.howTitle} head={<h2>{DR.howTitle}</h2>} className="dr-sheet" onClose={closeOver("how")}>
            {(s) => (
              <>
                <section className="dr-set" aria-labelledby="dr-set-mode">
                  <h3 id="dr-set-mode" className="dr-set-h">
                    {DR.setMode}
                  </h3>
                  <div className="dr-how" role="radiogroup" aria-label={DR.modeGroup}>
                    {PICKS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={pick === p}
                        aria-label={p === "auto" ? DR.auto : DR.modes[p]}
                        aria-describedby={`dr-how-${p}`}
                        className="dr-how-opt"
                        data-mode={p}
                        onClick={() => s.closeThen(() => choose(p))}
                      >
                        <span className="dr-how-mark" aria-hidden="true">
                          {p === "auto" ? <Icon name="spark" size={16} /> : <span className="dr-dot" />}
                        </span>
                        <span className="dr-how-text">
                          <b>{p === "auto" ? DR.auto : DR.modes[p]}</b>
                          <span id={`dr-how-${p}`} className="a-small a-muted">
                            {DR.howWhat[p]}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="a-small a-muted">{DR.howNote}</p>
                  <SegRow id="dr-set-level" label={DR.levelGroup} values={LEVELS} names={DR.levels} value={level} onPick={pickLevel} />
                </section>
                <section className="dr-set" aria-labelledby="dr-set-answers">
                  <h3 id="dr-set-answers" className="dr-set-h">
                    {DR.setAnswers}
                  </h3>
                  <SegRow id="dr-set-length" label={DR.setLength} values={LENGTHS} names={DR.lengths} value={style.length} onPick={(v) => changeStyle({ length: v })} />
                  <SegRow id="dr-set-terms" label={DR.setTerms} values={TERMS} names={DR.terms} value={style.terms} note={DR.termsWhat[style.terms]} onPick={(v) => changeStyle({ terms: v })} />
                  <SwitchRow id="dr-set-exam" label={DR.setExam} what={DR.setExamWhat} on={style.exam} onFlip={(v) => changeStyle({ exam: v })} />
                  <SwitchRow id="dr-set-check" label={DR.setCheck} what={DR.setCheckWhat} on={style.check} onFlip={(v) => changeStyle({ check: v })} />
                </section>
                <section className="dr-set" aria-labelledby="dr-set-view">
                  <h3 id="dr-set-view" className="dr-set-h">
                    {DR.setView}
                  </h3>
                  <SegRow id="dr-set-size" label={DR.setSize} values={SIZES} names={DR.sizes} value={style.size} onPick={(v) => changeStyle({ size: v })} />
                  <SwitchRow id="dr-set-follow" label={DR.setFollow} what={DR.setFollowWhat} on={style.follow} onFlip={(v) => changeStyle({ follow: v })} />
                </section>
                <div className="dr-set-foot">
                  <p className="a-small a-muted">{DR.setKept}</p>
                  {sameAsDefault(style) ? null : (
                    <button type="button" className="a-btn ghost small" onClick={resetStyle}>
                      {DR.setReset}
                    </button>
                  )}
                </div>
                <ul className="a-list">
                  <li>
                    <button type="button" className="a-li" onClick={() => s.closeThen(() => setOver("memory"))}>
                      <b>{DR.memory}</b>
                    </button>
                  </li>
                </ul>
              </>
            )}
          </Sheet>
        ) : null}
        {over === "more" && lastDoctor ? (
          <Sheet label={DR.moreTitle} head={<h2>{DR.moreTitle}</h2>} className="dr-sheet" onClose={closeOver("more")}>
            {(s) => (
              <>
                <section className="dr-set" aria-labelledby="dr-more-ways">
                  <h3 id="dr-more-ways" className="dr-set-h">
                    {DR.moreWays}
                  </h3>
                  <ul className="a-list dr-more">
                    {[...REDO, ...(chips.length ? [{ text: PRACTICE_IT, mode: "practice" as const }] : [])].map((r) => {
                      // Each way says where it leads; a null mode goes on in the answer's own.
                      const rm = r.mode ?? lastDoctor.mode ?? "explain";
                      return (
                        <li key={r.text}>
                          <button type="button" className="a-li dr-line" data-mode={rm} onClick={() => s.closeThen(() => (r.mode === "practice" ? practiceIt(r.text) : redo(r.text, r.mode)))}>
                            <span className="dr-dot" aria-hidden="true" />
                            <span className="dr-more-t">{r.text}</span>
                            <span className="dr-tag">{DR.modes[rm]}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
                <section className="dr-set" aria-labelledby="dr-more-chat">
                  <h3 id="dr-more-chat" className="dr-set-h">
                    {DR.moreChat}
                  </h3>
                  <ul className="a-list dr-more">
                    <li>
                      <button type="button" className="a-li dr-line" data-mode="explain" onClick={() => s.closeThen(() => redo(SUM_CHAT, "explain"))}>
                        <span className="dr-dot" aria-hidden="true" />
                        <span className="dr-more-t">{SUM_CHAT}</span>
                        <span className="dr-tag">{DR.modes.explain}</span>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="a-li dr-line"
                        onClick={() => {
                          void copyChat();
                          s.close();
                        }}
                      >
                        <Icon name="copy" size={16} />
                        <span className="dr-more-t">{DR.copyChat}</span>
                      </button>
                    </li>
                  </ul>
                </section>
              </>
            )}
          </Sheet>
        ) : null}
        {over === "chats" ? (
          <ChatsSheet
            ctx={ctx}
            current={chat.id}
            onClose={closeOver("chats")}
            onOpen={openChat}
            onNew={newChat}
            onDeleted={(id) => {
              if (id === chat.id) newChat();
            }}
          />
        ) : null}
        {over === "memory" ? <MemorySheet ctx={ctx} onClose={closeOver("memory")} /> : null}
        {over === "pick" ? (
          <PickSheet
            group={group}
            chips={chips}
            onClose={closeOver("pick")}
            onPick={(r) => {
              setChips((x) => addChip(x, r.chip));
              setLabels((x) => new Map(x).set(chipKey(r.chip), r.chip.k === "topic" ? r.label.replace(/^נושא בקורס: /, "הקורס: ") : r.label));
            }}
          />
        ) : null}
        {over && typeof over === "object" && "slide" in over ? <SlideOver lecture={over.slide.lecture} n={over.slide.n} go={go} onClose={() => setOver(null)} /> : null}
        {over && typeof over === "object" && "flag" in over ? <FlagOver ctx={ctx} q={over.flag} onClose={() => setOver(null)} /> : null}
      </section>
    </>
  );
}

/* ── One answer of the doctor ── */

/** One answer: its words, its sources, and under it "העתקה"; under the last one also "תשובה אחרת" and "עוד". */
function DoctorAnswer({ ctx, msg: d, last, onSlide, onAgain, onMore }: { ctx: Ctx; msg: Msg; last: boolean; onSlide: (lecture: string, n: number) => void; onAgain: () => void; onMore: () => void }) {
  // One lecture: its tags open the slide. Several: "מקורות" under the answer.
  const one = !d.multi && d.lectures?.length === 1 ? d.lectures[0].id : null;
  const sources = useMemo(() => (d.multi && d.lectures && !d.live ? cites(d.body, d.lectures) : []), [d.body, d.multi, d.lectures, d.live]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(d.body);
      ctx.say(DR.copied);
    } catch {
      /* no clipboard here */
    }
  };
  return (
    <article className="dr-a" aria-busy={d.live || undefined}>
      <p className="dr-who">
        <Icon name="spark" size={14} />
        <b>{DR.name}</b>
        {d.mode ? (
          <span className="dr-tag" data-mode={d.mode}>
            {DR.modes[d.mode]}
          </span>
        ) : null}
      </p>
      {d.body ? (
        <SummaryView markdown={d.multi ? keepCites(d.body) : d.body} idPrefix={`dr-${d.key}-`} onTag={one ? (s) => onSlide(one, s[0]) : undefined} compact={!one} />
      ) : d.live ? (
        <p className="a-small a-muted dr-typing">
          <span className="dr-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {DR.writing}
        </p>
      ) : null}
      {d.stop === "aborted" ? <p className="a-small a-muted">{DR.stopped}</p> : null}
      {d.stop === "timeout" ? <p className="a-small a-muted">{DR.timeout}</p> : null}
      {d.stop === "max_tokens" ? <p className="a-small a-muted">{DR.cut}</p> : null}
      {sources.length ? (
        <div className="dr-sources">
          <b className="a-small">{DR.sources}</b>
          <div className="a-wrap">
            {sources.map((s) => (
              <button key={s.key} type="button" className="a-chip" onClick={() => onSlide(s.lecture, s.slide)}>
                {`הרצאה ${s.n} · ש׳ ${s.slide}`}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {d.body && !d.live ? (
        <div className="dr-acts">
          <button type="button" className="a-btn ghost small dr-act" onClick={() => void copy()}>
            <Icon name="copy" size={15} />
            <span>{DR.copy}</span>
          </button>
          {last ? (
            <>
              <button type="button" className="a-btn ghost small dr-act" onClick={onAgain}>
                <Icon name="redo" size={15} />
                <span>{DR.again}</span>
              </button>
              <button type="button" className="a-btn ghost small dr-act" aria-haspopup="dialog" onClick={onMore}>
                <Icon name="more" size={15} />
                <span>{DR.more}</span>
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** A question in the chat: pick, then "לבדוק"; after it, the key and why. */
function QuestionCard(p: { q: ChatQ; busy: boolean; onAnswered: (q: ChatQ) => void; onAct: (act: Act, stem: string, mode?: Mode) => void; onError: (text: string) => void }) {
  const { q } = p;
  const [pick, setPick] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const shown = useRef(Date.now());
  const id = `drq-${q.msg}`;
  const check = async () => {
    if (pick === null) return;
    setChecking(true);
    p.onError("");
    try {
      const done = q.quick ? await answerQuick(q.msg, pick) : await answerBank(q, pick, Date.now() - shown.current);
      p.onAnswered({ ...q, done });
    } catch (e) {
      p.onError(doctorFail(codeOf(e)));
    } finally {
      setChecking(false);
    }
  };
  const ref = q.quick ? { q: q.msg, quick: true } : { q: q.id };
  const done = q.done;
  return (
    <article className="a-card dr-q" aria-labelledby={id}>
      <p className="dr-who">
        <Icon name="spark" size={14} />
        <b>{DR.name}</b>
        <span className="dr-tag" data-mode="practice">
          {DR.modes.practice}
        </span>
        {q.quick ? <span className="a-small a-muted">{DR.quick}</span> : null}
      </p>
      {q.vignette.trim() ? (
        <p className="a-para" dir="rtl">
          {richText(q.vignette, `v${q.msg}`)}
        </p>
      ) : null}
      <p className="a-q" id={id} dir="rtl">
        {richText(q.stem, `s${q.msg}`)}
      </p>
      {done ? (
        <>
          <ol className="a-opts dr-opts" aria-label={DR.options}>
            {q.options.map((o, i) => (
              <li key={i} className={`a-opt${i === done.answer ? " correct" : i === done.choice ? " wrong" : ""}${i === done.choice ? " picked" : ""}`}>
                <span className="l">{LETTERS[i]}</span>
                <span dir="rtl">
                  {richText(o, `o${q.msg}${i}`)}
                  {i === done.choice ? <span className="a-small a-muted"> · {DR.mine}</span> : null}
                </span>
              </li>
            ))}
          </ol>
          <p className={`a-chip ${done.correct ? "ok" : "bad"}`} role="status">
            {done.correct ? DR.right : `${DR.wrongMark} · ${keyLine(LETTERS[done.answer] ?? "")}`}
          </p>
          {done.why ? (
            <p className="a-para dr-why" dir="rtl">
              {richText(done.why, `w${q.msg}`)}
            </p>
          ) : null}
          {!done.correct ? (
            <div className="a-row">
              <button type="button" className="a-btn small" disabled={p.busy} onClick={() => p.onAct({ k: "talk", ...ref }, q.stem, "explain")}>
                {DR.talk}
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div className="a-opts dr-opts" role="radiogroup" aria-labelledby={id}>
            {q.options.map((o, i) => (
              <button key={i} type="button" role="radio" aria-checked={pick === i} className={`a-opt${pick === i ? " picked" : ""}`} disabled={checking} onClick={() => setPick(i)}>
                <span className="l">{LETTERS[i]}</span>
                <span dir="rtl">{richText(o, `o${q.msg}${i}`)}</span>
              </button>
            ))}
          </div>
          <div className="a-row">
            <button type="button" className="a-btn primary small" disabled={pick === null || checking} onClick={() => void check()}>
              {DR.check}
            </button>
            <button type="button" className="a-btn ghost small" disabled={p.busy || checking} onClick={() => p.onAct({ k: "hint", ...ref }, q.stem)}>
              {DR.hint}
            </button>
          </div>
        </>
      )}
    </article>
  );
}

/** A chat's line in a list: its title, then its last mode, when, pinned. */
function ChatLine({ c }: { c: ChatRow }) {
  return (
    <>
      <span className="dr-dot" data-mode={c.mode} aria-hidden="true" />
      <div>
        <b dir="auto">{c.title ? isolateLatin(c.title, `c${c.id}`) : DR.untitled}</b>
        <span className="m">{[DR.modes[c.mode] ?? "", timeAgo(c.updated_at), c.pinned ? DR.pinned : ""].filter(Boolean).join(" · ")}</span>
      </div>
    </>
  );
}

/** A new chat's latest chats (pinned first), one tap from going on; all of them in "השיחות שלי".
 *  Read again each time the full list closes over it (a chat deleted or pinned there). */
function RecentChats(p: { group: string; listOpen: boolean; onOpen: (row: ChatRow) => void; onAll: () => void }) {
  const [rows, setRows] = useState<ChatRow[] | null>(null);
  useEffect(() => {
    if (p.listOpen) return;
    let alive = true;
    listChats(p.group)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, [p.group, p.listOpen]);
  if (!rows?.length) return null;
  return (
    <section className="dr-recent" aria-labelledby="dr-recent-h">
      <div className="dr-recent-head">
        <h3 id="dr-recent-h">{DR.recent}</h3>
        <button type="button" className="a-btn ghost small" aria-haspopup="dialog" onClick={p.onAll}>
          {DR.allChats}
        </button>
      </div>
      <ul className="a-list dr-recent-list">
        {rows.slice(0, 3).map((c) => (
          <li key={c.id}>
            <button type="button" className="a-li dr-line" onClick={() => p.onOpen(c)}>
              <ChatLine c={c} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── The sheets ── */

/** "השיחות שלי": pinned, today, this week, before; with more than a few, a search by title and a filter by the last mode. */
function ChatsSheet(p: { ctx: Ctx; current: string | null; onClose: () => void; onOpen: (row: ChatRow) => void; onNew: () => void; onDeleted: (id: string) => void }) {
  const [rows, setRows] = useState<ChatRow[] | null>(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [find, setFind] = useState("");
  const [only, setOnly] = useState<Mode | "all">("all");
  const fits = (c: ChatRow) => (only === "all" || c.mode === only) && matches(c, find);
  useEffect(() => {
    let alive = true;
    listChats(p.ctx.group.id)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(DR.chatsError));
    return () => {
      alive = false;
    };
  }, []);
  const pin = async (c: ChatRow) => {
    setError("");
    try {
      await pinChat(c.id, !c.pinned);
      setRows((x) =>
        (x ?? []).map((y) => (y.id === c.id ? { ...y, pinned: !c.pinned } : y)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at)),
      );
    } catch (e) {
      setError(doctorFail(codeOf(e)));
    }
  };
  const remove = async (id: string) => {
    setError("");
    try {
      await deleteChat(id);
      setRows((x) => (x ?? []).filter((y) => y.id !== id));
      setAsking(null);
      p.onDeleted(id);
      p.ctx.say(DR.deleted);
    } catch (e) {
      setError(doctorFail(codeOf(e)));
    }
  };
  return (
    <Sheet label={DR.chatsTitle} head={<h2>{DR.chatsTitle}</h2>} className="dr-sheet" onClose={p.onClose}>
      {(s) => (
        <>
          <p className="a-small a-muted">{`${DR.chatsSub}. ${DR.chatsKeep}`}</p>
          <div className="a-row">
            <button type="button" className="a-btn" onClick={() => s.closeThen(p.onNew)}>
              {DR.newChat}
            </button>
          </div>
          {error ? (
            <p className="a-error a-small" role="alert">
              {error}
            </p>
          ) : null}
          {rows && rows.length > SEARCH_FROM ? (
            <div className="dr-find">
              <input className="a-input" type="search" dir={find ? "auto" : "rtl"} value={find} aria-label={DR.chatsFind} placeholder={DR.chatsFind} onChange={(e) => setFind(e.target.value)} />
              <div className="dr-tabs" role="group" aria-label={DR.chatsFilter}>
                {(["all", "explain", "deep", "practice"] as const).map((m) => (
                  <button key={m} type="button" className={`a-chip${only === m ? " busy" : ""}`} data-mode={m === "all" ? undefined : m} aria-pressed={only === m} onClick={() => setOnly(m)}>
                    {m === "all" ? null : <span className="dr-dot" aria-hidden="true" />}
                    {m === "all" ? DR.tabs.all : DR.modes[m]}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {rows === null ? (
            error ? null : <p className="a-muted loading">{DR.loading}</p>
          ) : rows.length === 0 ? (
            <p className="a-muted">{DR.chatsEmpty}</p>
          ) : !rows.some(fits) ? (
            <p className="a-muted">{DR.chatsNone}</p>
          ) : (
            groupChats(rows.filter(fits)).map((g) => (
              <section key={g.key} className="dr-chat-group" aria-labelledby={`dr-cg-${g.key}`}>
                <h3 id={`dr-cg-${g.key}`} className="dr-set-h">
                  {DR.when[g.key]}
                </h3>
                <ul className="a-list dr-chat-list">
                  {g.rows.map((c) => (
                    <li key={c.id} className="dr-chat-row">
                      <button type="button" className="a-li dr-line" aria-current={c.id === p.current || undefined} onClick={() => s.closeThen(() => p.onOpen(c))}>
                        <ChatLine c={c} />
                      </button>
                      <div className="a-row dr-chat-tools">
                        <button type="button" className="a-btn ghost small" onClick={() => void pin(c)}>
                          {c.pinned ? DR.unpin : DR.pin}
                        </button>
                        {asking === c.id ? null : (
                          <button type="button" className="a-btn ghost small" onClick={() => setAsking(c.id)}>
                            {DR.del}
                          </button>
                        )}
                      </div>
                      {asking === c.id ? (
                        <div className="a-card flat dr-ask" role="alert">
                          <p className="a-small">{DR.delAsk}</p>
                          <div className="a-row">
                            <button type="button" className="a-btn small danger" onClick={() => void remove(c.id)}>
                              {DR.delYes}
                            </button>
                            <button type="button" className="a-btn ghost small" onClick={() => setAsking(null)}>
                              {DR.keep}
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </Sheet>
  );
}

/** From more than this many chats, the list has its search and filter. */
const SEARCH_FROM = 3;
/** A chat's title holds the words looked for (any case, any spacing). */
function matches(c: ChatRow, find: string): boolean {
  const needle = find.replace(/\s+/g, " ").trim().toLowerCase();
  return !needle || (c.title || DR.untitled).replace(/\s+/g, " ").toLowerCase().includes(needle);
}
type When = keyof typeof DR.when;
/** The list's groups, each in the list's order (newest first): pinned, today, the last week, before. */
function groupChats(rows: ChatRow[], now = new Date()): Array<{ key: When; rows: ChatRow[] }> {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const week = today - 6 * 86_400_000;
  const out: Record<When, ChatRow[]> = { pinned: [], today: [], week: [], older: [] };
  for (const c of rows) {
    const t = Date.parse(c.updated_at);
    out[c.pinned ? "pinned" : t >= today ? "today" : t >= week ? "week" : "older"].push(c);
  }
  return (Object.keys(out) as When[]).filter((k) => out[k].length).map((k) => ({ key: k, rows: out[k] }));
}

/** A setting with a few values: its name, then the values, one picked. */
function SegRow<T extends string>(p: { id: string; label: string; values: readonly T[]; names: Record<T, string>; value: T; note?: string; onPick: (v: T) => void }) {
  return (
    <div className="dr-set-row">
      <span id={p.id} className="dr-set-name">
        {p.label}
      </span>
      <div className="a-seg" role="radiogroup" aria-labelledby={p.id}>
        {p.values.map((v) => (
          <button key={v} type="button" role="radio" aria-checked={p.value === v} className="a-btn small" onClick={() => p.onPick(v)}>
            {p.names[v]}
          </button>
        ))}
      </div>
      {p.note ? <p className="a-small a-muted dr-set-note">{p.note}</p> : null}
    </div>
  );
}

/** A setting that is on or off: the kit's switch, its name, and what it does under the name. */
function SwitchRow(p: { id: string; label: string; what: string; on: boolean; onFlip: (v: boolean) => void }) {
  return (
    <label className="a-li setting-row setting-check dr-switch">
      <span className="dr-switch-text">
        <span id={`${p.id}-n`}>{p.label}</span>
        <span id={`${p.id}-w`} className="a-small a-muted">
          {p.what}
        </span>
      </span>
      <input type="checkbox" role="switch" checked={p.on} aria-labelledby={`${p.id}-n`} aria-describedby={`${p.id}-w`} onChange={(e) => p.onFlip(e.target.checked)} />
    </label>
  );
}

/** A question in the chat as text (to copy): the case, the stem, the options, and once answered how it went. */
function questionText(q: ChatQ): string {
  const done = q.done ? (q.done.correct ? DR.right : `${DR.wrongMark} · ${keyLine(LETTERS[q.done.answer] ?? "")}`) : "";
  return [q.vignette.trim(), q.stem.trim(), ...q.options.map((o, i) => `${LETTERS[i]}. ${o.trim()}`), done].filter(Boolean).join("\n");
}

function MemorySheet({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const group = ctx.group.id;
  const [items, setItems] = useState<MemoryItem[] | null>(null);
  const [on, setOn] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    Promise.all([getMemory(group), getPrefs(group)])
      .then(([m, p]) => {
        setItems(m);
        setOn(p.memory_on);
      })
      .catch(() => setError(DR.memError));
  }, [group]);
  useEffect(load, [load]);
  const run = async (f: () => Promise<void>, said?: string) => {
    setError("");
    try {
      await f();
      if (said) ctx.say(said);
    } catch (e) {
      setError(doctorFail(codeOf(e)));
    }
    load(); // as stored, also after a failure
  };
  return (
    <Sheet label={DR.memTitle} head={<h2>{DR.memTitle}</h2>} className="dr-sheet" onClose={onClose}>
      <p className="a-small a-muted">{DR.memIntro}</p>
      <div className="a-list">
        <label className="a-li setting-row setting-check">
          <span>{DR.memOn}</span>
          <input
            type="checkbox"
            role="switch"
            checked={on}
            onChange={(e) => {
              const v = e.target.checked;
              setOn(v);
              void run(() => setPrefs(group, { memory: v }));
            }}
          />
        </label>
      </div>
      {!on ? <p className="a-small">{DR.memOff}</p> : null}
      {error ? (
        <p className="a-error a-small" role="alert">
          {error}
        </p>
      ) : null}
      {items === null ? (
        error ? null : <p className="a-muted loading">{DR.loading}</p>
      ) : items.length === 0 ? (
        <p className="a-muted">{DR.memEmpty}</p>
      ) : (
        <ul className="a-list">
          {items.map((m) => (
            <li key={m.item} className="a-li">
              <div>
                <b>{isolateLatin(memoryLine(m), `i${m.item}`)}</b>
                <span className="m">{DR.sources_[m.source] ?? ""}</span>
              </div>
              <button type="button" className="a-btn ghost small" aria-label={`${DR.forget}: ${memoryLine(m)}`} onClick={() => void run(() => forget(group, m.item))}>
                {DR.forget}
              </button>
            </li>
          ))}
        </ul>
      )}
      {items?.length ? (
        <div className="a-row">
          <button type="button" className="a-btn ghost" onClick={() => void run(() => forget(group, "*"), DR.forgotAll)}>
            {DR.forgetAll}
          </button>
        </div>
      ) : null}
    </Sheet>
  );
}

type Tab = "all" | PickRow["tab"];
const TABS: Tab[] = ["all", "lectures", "topics", "questions", "files"];

function PickSheet({ group, chips, onClose, onPick }: { group: string; chips: Chip[]; onClose: () => void; onPick: (r: PickRow) => void }) {
  const [rows, setRows] = useState<PickRow[] | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [find, setFind] = useState("");
  useEffect(() => {
    let alive = true;
    pickerRows(group)
      .then((r) => alive && setRows(r))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [group]);
  const have = new Set(chips.map(chipKey));
  const needle = find.trim().toLowerCase();
  const shown = (rows ?? []).filter((r) => (tab === "all" || r.tab === tab) && (!needle || `${r.label} ${r.sub ?? ""}`.toLowerCase().includes(needle)));
  const full = chips.length >= MAX_CHIPS;
  return (
    <Sheet label={DR.pickTitle} head={<h2>{DR.pickTitle}</h2>} className="dr-sheet dr-pick" onClose={onClose}>
      {(s) => (
        <>
          <input className="a-input" type="search" dir={find ? "auto" : "rtl"} value={find} aria-label={DR.find} placeholder={DR.find} onChange={(e) => setFind(e.target.value)} />
          <div className="dr-tabs" role="group" aria-label={DR.pickTitle}>
            {TABS.map((t) => (
              <button key={t} type="button" className={`a-chip${tab === t ? " busy" : ""}`} aria-pressed={tab === t} onClick={() => setTab(t)}>
                {DR.tabs[t]}
              </button>
            ))}
          </div>
          {full ? <p className="a-small a-muted">{DR.pickFull}</p> : null}
          {error ? (
            <p className="a-error a-small" role="alert">
              {DR.pickError}
            </p>
          ) : rows === null ? (
            <p className="a-muted loading">{DR.loading}</p>
          ) : shown.length === 0 ? (
            <p className="a-muted">{DR.pickEmpty}</p>
          ) : (
            <ul className="a-list dr-pick-list">
              {shown.map((r) => (
                <li key={`${r.tab}:${chipKey(r.chip)}`}>
                  <button type="button" className="a-li" disabled={full || have.has(chipKey(r.chip))} onClick={() => s.closeThen(() => onPick(r))}>
                    <div>
                      <b dir="auto">{isolateLatin(r.label, `p${chipKey(r.chip)}`)}</b>
                      {r.sub ? <span className="m">{r.sub}</span> : null}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Sheet>
  );
}

/** A slide over the chat ([ש' 12], or "מקורות"); "לפסקה בסיכום" closes the chat first. */
function SlideOver({ lecture, n, go, onClose }: { lecture: string; n: number; go: (r: Route) => void; onClose: () => void }) {
  const [l, setL] = useState<Lecture | null>(null);
  useEffect(() => {
    let alive = true;
    getLecture(lecture)
      .then((x) => alive && setL(x))
      .catch(() => alive && onClose());
    return () => {
      alive = false;
    };
  }, [lecture]);
  return l ? <SlideSheet lecture={l} slide={n} go={go} onClose={onClose} /> : null;
}

/** "נראה לי שזה לא נכון" on a bank question: its own "מה לא בסדר בשאלה?". */
function FlagOver({ ctx, q, onClose }: { ctx: Ctx; q: ChatQ; onClose: () => void }) {
  const [mine, setMine] = useState<Flag | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    import("../lib/practice")
      .then((P) => P.listQuestionsByIds([q.id]))
      .then(([row]) => alive && setMine(row?.study_question_flags?.find((f) => f.user_id === ctx.userId) ?? null))
      .catch(() => alive && setMine(null));
    return () => {
      alive = false;
    };
  }, [q.id]);
  if (mine === undefined) return null;
  return (
    <Suspense fallback={null}>
      <FlagSheet
        myFlag={mine}
        onClose={onClose}
        onDelete={async (f) => {
          const P = await import("../lib/practice");
          await P.deleteFlag(f.id);
        }}
        onSend={async (reason, note) => {
          const P = await import("../lib/practice");
          await P.flagQuestion(q.id, reason, note);
          // A second member's counting flag hides it from everyone until it is checked (as in practice).
          const [now] = await P.listQuestionsByIds([q.id]).catch(() => []);
          ctx.say(now?.hidden_at ? "נשלח לקבוצה. זה הדיווח השני, אז השאלה יצאה מהתרגול של כולם עד שתיבדק מול השקף." : "נשלח לקבוצה.");
        }}
        onHide={() => {
          void import("../lib/practiceSession").then((S) => {
            S.setHidden(ctx.userId, q.id, true);
            ctx.say("השאלה הוסתרה אצלך.", { label: "ביטול", run: () => void S.setHidden(ctx.userId, q.id, false) });
          });
        }}
      />
    </Suspense>
  );
}
