import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  MODES,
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
import { actLine, DR, doctorFail, keyLine, leftLine, memoryLine, removeLabel } from "../lib/doctorCopy";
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
 * bottom: the head (✕, the chat's title, "⋯" with a new chat, the chats and
 * the memory), the modes and the level (both remembered), "מתוך:" with the
 * chips (each removable; "+" adds), the messages, the follow-ups with
 * "נראה לי שזה לא נכון", the composer ("+" or a "#" opens the picker;
 * "לעצור" while the answer is written, keeping what arrived) and the day's
 * line. Only the doctor's own answers speak in the first person; this
 * chrome never does.
 *
 * A question in the chat is answered here: a bank question through
 * study_answer_question (practice and "הטעויות שלי" count it), a quick one
 * through study_doctor_quick_answer. Its key reaches the phone only with the
 * answer. Citations open the slide over the chat. */

type Msg = {
  key: string;
  role: "member" | "doctor";
  body: string;
  stop?: string | null;
  follow?: string[];
  lectures?: NumberedLecture[];
  multi?: boolean;
  q?: ChatQ;
  /** The answer is being written. */
  live?: boolean;
};
type Over = "menu" | "chats" | "memory" | "pick" | { flag: ChatQ } | { slide: { lecture: string; n: number } } | null;

const LETTERS = ["א", "ב", "ג", "ד", "ה", "ו"];
const DEFAULT_MODE: Mode = "explain";
const DEFAULT_LEVEL: Level = "normal";

/** The stored messages as the chat shows them. */
function fromRows(rows: MessageRow[], qs: Map<string, ChatQ>): Msg[] {
  return rows.map((r) => ({
    key: r.id,
    role: r.role,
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
  const [mode, setMode] = useState<Mode>(open.mode ?? DEFAULT_MODE);
  const [level, setLevel] = useState<Level>(DEFAULT_LEVEL);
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
    setMode(row.mode);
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

  // The remembered mode and level, the day's line, and a chat to go on with.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const prefs = await getPrefs(group).catch(() => null);
      if (!alive) return;
      if (prefs?.mode && !open.mode) setMode(prefs.mode);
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

  // The newest message in view, unless the member scrolled up to read.
  useEffect(() => {
    const el = list.current;
    if (el && near.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  const newChat = () => {
    abort.current?.abort();
    setChat({ id: null, title: "" });
    setMsgs([]);
    setError("");
  };

  const pickMode = (m: Mode) => {
    setMode(m);
    void setPrefs(group, { mode: m }).catch(() => undefined);
  };
  const pickLevel = (l: Level) => {
    setLevel(l);
    void setPrefs(group, { level: l }).catch(() => undefined);
  };

  /** Sends a message or an act; the answer streams into the chat. */
  async function send(o: { text?: string; act?: Act; mode?: Mode; stem?: string }) {
    const words = (o.text ?? "").trim().slice(0, MAX_TEXT);
    if (sending.current || (!words && !o.act)) return;
    sending.current = true;
    const m = o.mode ?? mode;
    if (m !== mode) setMode(m);
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    setError("");
    const stamp = Date.now();
    const mine = `m${stamp}`;
    const live = `d${stamp}`;
    setMsgs((x) => [...x, { key: mine, role: "member", body: actLine(o.act ?? null, words, o.stem ?? "") }, { key: live, role: "doctor", body: "", live: true }]);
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
      await chatStream({ group, chat: chat.id, mode: m, level, text: words, context: sent, ...(o.act ? { act: o.act } : {}) }, onLine, ctl.signal);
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
  const practice = mode === "practice";
  const closeOver = (which: Over) => () => setOver((s) => (s === which ? null : s));

  return (
    <>
      <div className="dr-backdrop" />
      <section ref={box} className="dr-layer" role="dialog" aria-modal="true" aria-labelledby="dr-title" tabIndex={-1}>
        <header className="ph-head dr-head">
          <SheetClose onClick={layer.close} />
          <h2 id="dr-title" className="t">
            <Icon name="spark" size={18} />
            <span dir={chat.title ? "auto" : undefined}>{chat.title ? isolateLatin(chat.title, "t") : DR.name}</span>
          </h2>
          <button type="button" className="a-btn ghost icon" aria-label={DR.more} aria-haspopup="dialog" onClick={() => setOver("menu")}>
            ⋯
          </button>
        </header>

        <div className="dr-controls">
          <div className="a-seg dr-modes" role="radiogroup" aria-label={DR.modeGroup}>
            {MODES.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} className="a-btn small" onClick={() => pickMode(m)}>
                {DR.modes[m]}
              </button>
            ))}
          </div>
          <label className="dr-level">
            <span className="a-small a-muted">{DR.levelGroup}</span>
            <select className="a-input" value={level} onChange={(e) => pickLevel(e.target.value as Level)}>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {DR.levels[l]}
                </option>
              ))}
            </select>
          </label>
        </div>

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
            near.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
        >
          {msgs.length === 0 ? (
            <div className="dr-intro">
              <p className="a-para">{DR.intro[mode]}</p>
              <p className="a-small a-muted">{DR.privacy}</p>
              {practice && ready ? (
                <div className="a-row">
                  <button type="button" className="a-btn primary" disabled={busy} onClick={() => void send({ act: { k: "next" } })}>
                    {DR.first}
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            msgs.map((d) =>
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
                <DoctorAnswer key={d.key} ctx={ctx} msg={d} onSlide={(lecture, n) => setOver({ slide: { lecture, n } })} />
              ),
            )
          )}
        </div>
        <p className="sr-only" role="status">
          {busy ? DR.writing : ""}
        </p>

        {!busy && lastDoctor ? (
          <div className="dr-follow" role="group" aria-label={DR.follow}>
            {(lastDoctor.follow ?? []).map((f) => (
              <button key={f} type="button" className="a-chip dr-f" onClick={() => void send({ text: f })}>
                {isolateLatin(f, `f${f}`)}
              </button>
            ))}
            {practice ? (
              <button type="button" className="a-chip dr-f" onClick={() => void send({ act: { k: "next" } })}>
                {DR.next}
              </button>
            ) : null}
            {canWrong ? (
              <button type="button" className="a-chip dr-f dr-wrong" onClick={wrong}>
                {DR.wrong}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="dr-foot">
          {error ? (
            <p className="a-error a-small" role="alert">
              {error}
            </p>
          ) : null}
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
              placeholder={DR.placeholder[mode]}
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

        {over === "menu" ? (
          <Sheet label={DR.more} head={<h2>{DR.name}</h2>} onClose={closeOver("menu")}>
            {(s) => (
              <ul className="a-list">
                <li>
                  <button type="button" className="a-li" onClick={() => s.closeThen(newChat)}>
                    <b>{DR.newChat}</b>
                  </button>
                </li>
                <li>
                  <button type="button" className="a-li" onClick={() => s.closeThen(() => setOver("chats"))}>
                    <b>{DR.chatsTitle}</b>
                  </button>
                </li>
                <li>
                  <button type="button" className="a-li" onClick={() => s.closeThen(() => setOver("memory"))}>
                    <b>{DR.memory}</b>
                  </button>
                </li>
              </ul>
            )}
          </Sheet>
        ) : null}
        {over === "chats" ? (
          <ChatsSheet
            ctx={ctx}
            current={chat.id}
            onClose={closeOver("chats")}
            onOpen={(row) => {
              newChat();
              resume(row).catch((e: unknown) => setError(doctorFail(codeOf(e))));
            }}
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

function DoctorAnswer({ ctx, msg: d, onSlide }: { ctx: Ctx; msg: Msg; onSlide: (lecture: string, n: number) => void }) {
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
      </p>
      {d.body ? (
        <SummaryView markdown={d.multi ? keepCites(d.body) : d.body} idPrefix={`dr-${d.key}-`} onTag={one ? (s) => onSlide(one, s[0]) : undefined} compact={!one} />
      ) : d.live ? (
        <p className="a-small a-muted loading">{DR.writing}</p>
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
        <div className="a-row">
          <button type="button" className="a-btn ghost small" onClick={() => void copy()}>
            {DR.copy}
          </button>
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

/* ── The sheets ── */

function ChatsSheet(p: { ctx: Ctx; current: string | null; onClose: () => void; onOpen: (row: ChatRow) => void; onNew: () => void; onDeleted: (id: string) => void }) {
  const [rows, setRows] = useState<ChatRow[] | null>(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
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
          {rows === null ? (
            error ? null : <p className="a-muted loading">{DR.loading}</p>
          ) : rows.length === 0 ? (
            <p className="a-muted">{DR.chatsEmpty}</p>
          ) : (
            <ul className="a-list dr-chat-list">
              {rows.map((c) => (
                <li key={c.id} className="dr-chat-row">
                  <button type="button" className="a-li" aria-current={c.id === p.current || undefined} onClick={() => s.closeThen(() => p.onOpen(c))}>
                    <div>
                      <b dir="auto">{c.title ? isolateLatin(c.title, `c${c.id}`) : DR.untitled}</b>
                      <span className="m">{[DR.modes[c.mode] ?? "", timeAgo(c.updated_at), c.pinned ? DR.pinned : ""].filter(Boolean).join(" · ")}</span>
                    </div>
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
          )}
        </>
      )}
    </Sheet>
  );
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
