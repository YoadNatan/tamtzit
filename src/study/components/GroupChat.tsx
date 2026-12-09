import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getLecture, lectureTitles, members as loadMembers, type Lecture, type Member } from "../lib/api";
import { flags } from "../lib/flags";
import {
  askDoctor,
  callAt,
  callables,
  callsDoctor,
  chatOn,
  codeOf,
  DOCTOR_CALL,
  liveChat,
  loadChannel,
  lectureOf,
  markSeen,
  mentionsIn,
  merge,
  PAGE_SIZE,
  quoteFor,
  removeMessage,
  sendMessage,
  TEXT_MAX,
  type Msg,
  type Quote,
} from "../lib/groupChat";
import { GC, gcFail } from "../lib/groupChatCopy";
import { isolateLatin } from "../lib/rich";
import type { ScreenProps } from "../features/types";
import { Icon } from "./Icon";
import { BackLink, Head } from "./Shell";
import SlideSheet from "./SlideSheet";
import SummaryView from "./SummaryView";
import { timeAgo, useSheet } from "./Together";
import "../styles/groupChat.css";

/* ── A channel of the group's chat (docs/study/group-chat.md) ──
 * ?v=group&c=g (״כל הקבוצה״) or ?v=group&c=<lecture>, full height with a
 * back arrow and no tab bar. The messages, oldest first, live; a quote of a
 * paragraph opens it; a reply shows what it answers; "@" offers הדוקטור
 * (with flags.doctor) and the members. A message that calls the doctor goes
 * through op group_chat: the doctor's row grows for everyone as it is
 * written. &at=<part.anchor> (״לצטט בצ׳אט״) puts that paragraph in the
 * composer. Nothing renders until health says section GC 1. */

type Call = { from: number; q: string };
const DOCTOR_ID = "doctor";

export default function GroupChat({ route, ctx }: ScreenProps<"group">) {
  const channel = route.c ?? "g";
  const lecture = lectureOf(channel);
  const group = ctx.group.id;
  const [on, setOn] = useState<boolean | null>(null);
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [error, setError] = useState(false);
  const [older, setOlder] = useState(false);
  const [title, setTitle] = useState(lecture ? "" : GC.all);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [people, setPeople] = useState<Member[]>([]);
  const [text, setText] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [reply, setReply] = useState<Msg | null>(null);
  const [call, setCall] = useState<Call | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [menu, setMenu] = useState<Msg | null>(null);
  const [slide, setSlide] = useState<{ lecture: string; n: number } | null>(null);
  const [away, setAway] = useState(false);
  const picked = useRef(new Map<string, string>());
  const input = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    let alive = true;
    chatOn()
      .then((v) => {
        if (!alive) return;
        setOn(v);
        if (!v) ctx.go({ v: "group" }, { replace: true });
      })
      .catch(() => alive && setOn(false));
    return () => {
      alive = false;
    };
  }, [ctx]);

  // The messages, then live.
  const load = useCallback(() => {
    setError(false);
    return loadChannel(group, channel)
      .then((m) => {
        setMsgs(m);
        setOlder(m.length >= PAGE_SIZE);
      })
      .catch(() => setError(true));
  }, [group, channel]);
  useEffect(() => {
    if (!on) return;
    stick.current = true;
    setMsgs(null);
    void load();
    return liveChat(group, (m) => {
      if (m.channel === channel) setMsgs((l) => (l ? merge(l, m) : l));
    });
  }, [on, group, channel, load]);

  // The channel's name, the members ("@"), the quoted lectures' names.
  useEffect(() => {
    if (!on) return;
    if (lecture)
      lectureTitles([lecture])
        .then((t) => setTitle(t[lecture] ?? ""))
        .catch(() => undefined);
    loadMembers(group)
      .then(setPeople)
      .catch(() => undefined);
  }, [on, lecture, group]);
  const quoted = useMemo(() => [...new Set((msgs ?? []).map((m) => m.quote?.lecture).filter((x): x is string => Boolean(x)))].join(","), [msgs]);
  useEffect(() => {
    const want = [...quoted.split(","), quote?.lecture ?? ""].filter((id) => id && titles[id] === undefined);
    if (!want.length) return;
    lectureTitles(want)
      .then((t) => setTitles((m) => ({ ...m, ...Object.fromEntries(want.map((id) => [id, t[id] ?? ""])) })))
      .catch(() => undefined);
  }, [quoted, quote, titles]);
  const lectureName = (id: string) => (id === lecture ? title : titles[id] ?? "");

  // ״לצטט בצ׳אט״: the paragraph in the composer, and the link without it (Back keeps the channel).
  const at = route.at ? `${route.at.part}.${route.at.anchor}` : "";
  // The link drops `at` at once, which runs this again: the quote still lands
  // while the screen shows this channel (`shown`), not only this run.
  const shown = useRef(channel);
  shown.current = channel;
  useEffect(() => {
    if (!on || !at || !lecture) return;
    const [part, anchor] = at.split(".").map(Number);
    quoteFor(lecture, part, anchor)
      .then((q) => {
        if (!q || shown.current !== channel) return;
        setQuote(q);
        input.current?.focus({ preventScroll: true });
      })
      .catch(() => undefined);
    ctx.go({ v: "group", c: channel }, { replace: true });
  }, [on, at, lecture, channel, ctx]);

  // Read: on opening and as messages come, while the page is in view.
  const count = msgs?.length ?? 0;
  const lastAt = msgs?.[count - 1]?.created_at ?? "";
  useEffect(() => {
    if (!on || msgs === null) return;
    const t = setTimeout(() => {
      if (document.visibilityState === "visible") markSeen(group, channel).catch(() => undefined);
    }, 500);
    return () => clearTimeout(t);
  }, [on, group, channel, lastAt, msgs === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // The end of the channel stays in view while one reads at the end.
  useEffect(() => {
    const onScroll = () => {
      const near = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
      stick.current = near;
      setAway(!near);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const lastBody = msgs?.[count - 1]?.body.length ?? 0;
  useLayoutEffect(() => {
    if (msgs && stick.current) window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [count, lastBody, msgs === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const toEnd = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });

  const loadOlder = async () => {
    if (!msgs?.length) return;
    try {
      const top = document.documentElement.scrollHeight;
      const before = await loadChannel(group, channel, msgs[0].created_at);
      stick.current = false;
      setOlder(before.length >= PAGE_SIZE);
      setMsgs((l) => before.reduce((acc, m) => merge(acc, m), l ?? []));
      requestAnimationFrame(() => window.scrollBy(0, document.documentElement.scrollHeight - top));
    } catch {
      ctx.say(GC.loadFail);
    }
  };

  /* ── The composer ── */
  const others = useMemo(() => callables(people, ctx.userId), [people, ctx.userId]);
  const nameOf = (id: string) => ctx.nameOf(id) || people.find((p) => p.user_id === id)?.name || GC.noName;
  const options = useMemo(() => {
    if (!call) return [];
    const q = call.q.trim();
    const all = [...(flags.doctor ? [{ user_id: DOCTOR_ID, name: "הדוקטור" }] : []), ...others];
    return all.filter((m) => !q || m.name.includes(q)).slice(0, 8);
  }, [call, others]);
  const asksDoctor = flags.doctor && callsDoctor(text);
  const onType = (v: string, caret: number) => {
    setText(v.slice(0, TEXT_MAX));
    setNote("");
    setCall(callAt(v, caret));
  };
  // Where the caret goes once a pick or "@" changed the text: set before the
  // next paint, so a key typed right after lands there (not a frame later).
  const caretTo = useRef<number | null>(null);
  useLayoutEffect(() => {
    const pos = caretTo.current;
    if (pos === null) return;
    caretTo.current = null;
    input.current?.focus();
    input.current?.setSelectionRange(pos, pos);
  }, [text]);
  const pick = (m: Member) => {
    const c = call ?? { from: text.length, q: "" };
    const word = m.user_id === DOCTOR_ID ? DOCTOR_CALL : `@${m.name}`;
    const next = `${text.slice(0, c.from)}${word} ${text.slice(c.from + 1 + c.q.length)}`;
    if (m.user_id !== DOCTOR_ID) picked.current.set(m.user_id, m.name);
    setText(next.slice(0, TEXT_MAX));
    setCall(null);
    caretTo.current = c.from + word.length + 1;
  };
  const openCall = () => {
    const caret = input.current?.selectionStart ?? text.length;
    const before = text.slice(0, caret);
    const pad = before && !/\s$/.test(before) ? " " : "";
    const next = `${before}${pad}@${text.slice(caret)}`;
    setText(next.slice(0, TEXT_MAX));
    setCall({ from: caret + pad.length, q: "" });
    caretTo.current = caret + pad.length + 1;
  };
  const clear = () => {
    setText("");
    setQuote(null);
    setReply(null);
    setCall(null);
    picked.current.clear();
  };
  const send = async () => {
    const body = text.trim();
    if (busy || (!body && !quote)) return;
    const doctor = flags.doctor && callsDoctor(body);
    const o = { group, lecture, quote, reply: reply?.id ?? null, mentions: mentionsIn(body, picked.current) };
    setBusy(true);
    setNote("");
    stick.current = true;
    try {
      if (doctor) {
        await new Promise<void>((resolve, reject) => {
          let sent = false;
          askDoctor({ ...o, text: body }, () => {
            sent = true;
            clear();
            void load();
            resolve();
          }).then(
            () => (sent ? void load() : reject(new Error("not stored"))),
            (e) => (sent ? void load() : reject(e)),
          );
        });
      } else {
        const m = await sendMessage({ ...o, body });
        setMsgs((l) => merge(l ?? [], m));
        clear();
      }
    } catch (e) {
      setNote(gcFail(codeOf(e), doctor));
    } finally {
      setBusy(false);
    }
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (call && options.length && (e.key === "Enter" || e.key === "Tab")) {
      e.preventDefault();
      pick(options[0]);
    } else if (e.key === "Escape" && call) setCall(null);
  };

  const remove = async (m: Msg) => {
    setMenu(null);
    try {
      await removeMessage(m.id);
      setMsgs((l) => (l ? merge(l, { ...m, body: "", quote: null, mentions: [], deleted_at: new Date().toISOString() }) : l));
      ctx.say(GC.removed);
    } catch (e) {
      ctx.say(gcFail(codeOf(e)));
    }
  };
  const copy = async (m: Msg) => {
    setMenu(null);
    try {
      await navigator.clipboard.writeText(m.body);
      ctx.say(GC.copied);
    } catch {
      /* no clipboard here */
    }
  };
  const replyTo = (m: Msg) => {
    setMenu(null);
    setReply(m);
    input.current?.focus();
  };

  if (on === false) return null;
  const byId = new Map((msgs ?? []).map((m) => [m.id, m]));
  const who = (m: Msg) => (m.role === "doctor" ? "הדוקטור" : nameOf(m.user_id));
  const doctorHint = asksDoctor ? GC.doctorHint(lecture ? title : null, Boolean(quote)) : "";

  return (
    <main className="gc-screen">
      <Head back={<BackLink go={ctx.go} fallback={{ v: "group" }} />} title={<bdi>{title || GC.loading}</bdi>} />
      <p className="a-small a-muted gc-sub">
        <Icon name="users" size={14} /> {GC.seen}
      </p>

      {msgs === null ? (
        error ? (
          <div className="a-card flat a-stack">
            <p className="a-muted">{GC.loadFail}</p>
            <button type="button" className="a-btn small" onClick={() => void load()}>
              {GC.again}
            </button>
          </div>
        ) : (
          <p className="a-card flat a-muted">{GC.loading}</p>
        )
      ) : (
        <ol className="gc-msgs" aria-live="polite">
          {older ? (
            <li className="gc-older">
              <button type="button" className="a-btn small ghost" onClick={() => void loadOlder()}>
                {GC.older}
              </button>
            </li>
          ) : null}
          {msgs.length === 0 ? <li className="a-card flat a-muted gc-empty">{lecture ? GC.emptyLecture : GC.empty}</li> : null}
          {msgs.map((m) => (
            <Message
              key={m.id}
              m={m}
              mine={m.role === "member" && m.user_id === ctx.userId}
              who={who(m)}
              replied={m.reply_to ? byId.get(m.reply_to) : undefined}
              repliedWho={m.reply_to && byId.get(m.reply_to) ? who(byId.get(m.reply_to)!) : ""}
              calledMe={m.mentions.includes(ctx.userId)}
              names={people.map((p) => p.name).filter((x) => x.trim())}
              lectureName={lectureName}
              onQuote={(q) => ctx.go({ v: "lecture", l: q.lecture, at: { part: q.part, anchor: q.anchor } })}
              onSlide={(l, n) => setSlide({ lecture: l, n })}
              onMenu={() => setMenu(m)}
            />
          ))}
        </ol>
      )}

      <footer className="gc-foot">
        {away && msgs?.length ? (
          <button type="button" className="gc-down" aria-label={GC.jumpEnd} onClick={toEnd}>
            <Icon name="down" size={18} />
          </button>
        ) : null}
        {call && options.length ? (
          <ul className="gc-callers" role="listbox" aria-label={GC.callTitle}>
            {options.map((m) => (
              <li key={m.user_id} role="option" aria-selected={false}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(m)}>
                  {m.user_id === DOCTOR_ID ? (
                    <>
                      <Icon name="spark" size={14} /> <b>הדוקטור</b> <span className="a-muted">{GC.doctorNote}</span>
                    </>
                  ) : (
                    <b>
                      <bdi>{m.name}</bdi>
                    </b>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {quote ? (
          <div className="gc-pending">
            <div>
              <span className="a-small a-muted">{GC.quoteFrom(lectureName(quote.lecture))}</span>
              <p className="gc-pending-text" dir="rtl">
                {isolateLatin(`״${quote.text}״`, "pq")}
              </p>
            </div>
            <Cancel onClick={() => setQuote(null)} label={GC.quoteCancel} />
          </div>
        ) : null}
        {reply ? (
          <div className="gc-pending">
            <div>
              <span className="a-small a-muted">{reply.role === "doctor" ? GC.replyDoctor : GC.replyTo(who(reply))}</span>
              <p className="gc-pending-text" dir="auto">
                {isolateLatin(snippet(reply), "pr")}
              </p>
            </div>
            <Cancel onClick={() => setReply(null)} label={GC.replyCancel} />
          </div>
        ) : null}
        {doctorHint ? (
          <p className="a-small gc-hint">
            <Icon name="spark" size={14} /> {doctorHint}
          </p>
        ) : null}
        {note ? (
          <p className="a-small gc-note-bad" role="alert">
            {note}
          </p>
        ) : null}
        <div className="a-row gc-composer">
          <button type="button" className="a-btn small ghost gc-call" aria-label={GC.callButton} title={GC.callButton} onClick={openCall}>
            @
          </button>
          <textarea
            ref={input}
            className="a-input"
            dir="auto"
            rows={1}
            aria-label={GC.label}
            placeholder={asksDoctor ? GC.placeholderDoctor : GC.placeholder}
            value={text}
            maxLength={TEXT_MAX}
            onChange={(e) => onType(e.target.value, e.target.selectionStart ?? e.target.value.length)}
            onKeyDown={onKey}
            onBlur={() => setTimeout(() => setCall(null), 150)}
          />
          <button type="button" className="a-btn primary gc-send" aria-label={GC.send} disabled={busy || (!text.trim() && !quote)} onClick={() => void send()}>
            <Icon name="send" size={18} />
          </button>
        </div>
      </footer>

      {menu ? (
        <Actions
          m={menu}
          mine={menu.role === "member" && menu.user_id === ctx.userId && !menu.deleted_at}
          onReply={() => replyTo(menu)}
          onCopy={() => void copy(menu)}
          onRemove={() => void remove(menu)}
          onClose={() => setMenu(null)}
        />
      ) : null}
      {slide ? <SlideOver lecture={slide.lecture} n={slide.n} go={ctx.go} onClose={() => setSlide(null)} /> : null}
    </main>
  );
}

/** ✕ with its own words. */
function Cancel({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className="a-btn ghost icon" onClick={onClick} aria-label={label}>
      ✕
    </button>
  );
}

/** A message's first words, for a reply. */
function snippet(m: Msg): string {
  if (m.deleted_at) return GC.deleted;
  const t = m.body.replace(/\s+/g, " ").trim() || m.quote?.text || "";
  return [...t].length > 90 ? [...t].slice(0, 89).join("") + "…" : t;
}

/** A member's text with its calls ("@name", "@הדוקטור") marked. */
function withCalls(text: string, names: readonly string[], key: string): ReactNode[] {
  const words = [DOCTOR_CALL.slice(1), ...names].filter(Boolean).sort((a, b) => b.length - a.length);
  if (!text.includes("@")) return isolateLatin(text, key);
  const esc = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`@(?:${esc.join("|")})`, "g");
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push(...isolateLatin(text.slice(last, m.index), `${key}t${i}`));
    out.push(
      <b key={`${key}c${i++}`} className="gc-at">
        {m[0]}
      </b>,
    );
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(...isolateLatin(text.slice(last), `${key}t${i}`));
  return out;
}

function Message({
  m,
  mine,
  who,
  replied,
  repliedWho,
  calledMe,
  names,
  lectureName,
  onQuote,
  onSlide,
  onMenu,
}: {
  m: Msg;
  mine: boolean;
  who: string;
  replied: Msg | undefined;
  repliedWho: string;
  calledMe: boolean;
  names: string[];
  lectureName: (id: string) => string;
  onQuote: (q: Quote) => void;
  onSlide: (lecture: string, n: number) => void;
  onMenu: () => void;
}) {
  const doctor = m.role === "doctor";
  const one = doctor && m.meta?.lecture && !m.meta.multi ? m.meta.lecture : null;
  const cls = ["gc-msg", mine ? "me" : "", doctor ? "dr" : "", calledMe ? "called" : "", m.deleted_at ? "gone" : ""].filter(Boolean).join(" ");
  return (
    <li className={cls} id={`gc-${m.id}`}>
      <p className="gc-who">
        {doctor ? <Icon name="spark" size={14} /> : null}
        {mine ? null : (
          <b>
            <bdi>{who}</bdi>
          </b>
        )}
        <time dateTime={m.created_at}>{timeAgo(m.created_at)}</time>
        {calledMe && !mine ? <span className="gc-tag">{GC.called}</span> : null}
      </p>
      {replied ? (
        <a className="gc-ref" href={`#gc-${replied.id}`}>
          <b>
            <bdi>{repliedWho}</bdi>
          </b>
          <span dir="auto">{isolateLatin(snippet(replied), `r${m.id}`)}</span>
        </a>
      ) : null}
      {m.quote ? (
        <button type="button" className="gc-quote" onClick={() => onQuote(m.quote!)} aria-label={`${GC.toParagraph}: ${lectureName(m.quote.lecture)}`}>
          <span className="a-small a-muted">
            <bdi>{lectureName(m.quote.lecture) || GC.toParagraph}</bdi>
          </span>
          <span className="gc-quote-text" dir="rtl">
            {isolateLatin(`״${m.quote.text}״`, `q${m.id}`)}
          </span>
        </button>
      ) : null}
      {m.deleted_at ? (
        <p className="gc-body a-muted">{GC.deleted}</p>
      ) : doctor ? (
        m.state === "failed" ? (
          <p className="gc-body a-muted">{GC.doctorFailed}</p>
        ) : (
          <>
            {m.body ? <SummaryView markdown={m.body} idPrefix={`gc-${m.id.slice(0, 8)}-`} onTag={one ? (s) => onSlide(one, s[0]) : undefined} compact={!one} /> : null}
            {m.state === "writing" ? (
              <p className="a-small a-muted gc-typing">
                <span className="gc-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                {GC.writing}
              </p>
            ) : null}
          </>
        )
      ) : m.body ? (
        <p className="gc-body" dir="auto">
          {withCalls(m.body, names, `b${m.id}`)}
        </p>
      ) : null}
      {m.deleted_at || m.state === "writing" ? null : (
        <button type="button" className="gc-more" aria-label={GC.actions} onClick={onMenu}>
          <Icon name="more" size={16} />
        </button>
      )}
    </li>
  );
}

/** A message's actions: reply, copy, and delete one's own (asked once). */
function Actions({ m, mine, onReply, onCopy, onRemove, onClose }: { m: Msg; mine: boolean; onReply: () => void; onCopy: () => void; onRemove: () => void; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useSheet(box, onClose);
  const [asking, setAsking] = useState(false);
  return (
    <div className="a-scrim" onClick={onClose}>
      <section ref={box} tabIndex={-1} className="a-sheet gc-actions" role="dialog" aria-modal="true" aria-label={GC.actions} onClick={(e) => e.stopPropagation()}>
        {asking ? (
          <>
            <p>{GC.removeAsk}</p>
            <button type="button" className="a-btn danger" onClick={onRemove}>
              {GC.removeYes}
            </button>
            <button type="button" className="a-btn ghost" onClick={() => setAsking(false)}>
              {GC.removeNo}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="a-btn" onClick={onReply}>
              {GC.reply}
            </button>
            {m.body && !m.deleted_at ? (
              <button type="button" className="a-btn" onClick={onCopy}>
                <Icon name="copy" size={16} /> {GC.copy}
              </button>
            ) : null}
            {mine ? (
              <button type="button" className="a-btn danger" onClick={() => setAsking(true)}>
                {GC.remove}
              </button>
            ) : null}
            <button type="button" className="a-btn ghost" onClick={onClose}>
              {GC.cancel}
            </button>
          </>
        )}
      </section>
    </div>
  );
}

/** A slide of the doctor's answer ([ש' 12]), over the channel. */
function SlideOver({ lecture, n, go, onClose }: { lecture: string; n: number; go: ScreenProps<"group">["ctx"]["go"]; onClose: () => void }) {
  const [l, setL] = useState<Lecture | null>(null);
  useEffect(() => {
    let alive = true;
    getLecture(lecture)
      .then((x) => (alive && x ? setL(x) : onClose()))
      .catch(() => alive && onClose());
    return () => {
      alive = false;
    };
  }, [lecture]); // eslint-disable-line react-hooks/exhaustive-deps
  return l ? <SlideSheet lecture={l} slide={n} go={go} onClose={onClose} /> : null;
}
