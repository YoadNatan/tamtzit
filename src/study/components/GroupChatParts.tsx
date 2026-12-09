import { useEffect, useState } from "react";
import { lectureTitles } from "../lib/api";
import { chatOn, liveChat, seedQuote, unreadOf, type Unread } from "../lib/groupChat";
import { GC } from "../lib/groupChatCopy";
import type { Ctx, LectureCtx, Spot } from "../features/types";
import { Icon } from "./Icon";
import { RouteLink } from "./Shell";
import { timeAgo } from "./Together";
import "../styles/groupChat.css";

/* ── The group's chat: its small parts (docs/study/group-chat.md) ──
 * One lazy chunk, mounted by ״יחד״ (the card), the lecture's row of actions
 * (the chip, through features/groupChat.tsx) and a paragraph's sheet
 * (״לצטט בצ׳אט״). Each renders nothing until health says section GC 1. */

/** The counts of the group's channels, live (a message anywhere in the group reads them again). */
function useUnread(group: string, on: boolean): Unread[] | null {
  const [rows, setRows] = useState<Unread[] | null>(null);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = () =>
      unreadOf(group)
        .then((r) => alive && setRows(r))
        .catch(() => alive && setRows((x) => x ?? []));
    void read();
    const stop = liveChat(group, () => {
      clearTimeout(timer);
      timer = setTimeout(read, 600);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      stop();
    };
  }, [group, on]);
  return rows;
}

function useOn(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    chatOn()
      .then((v) => alive && setOn(v))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return on;
}

function Badge({ row }: { row: Unread | undefined }) {
  if (!row || (!row.unread && !row.mine)) return null;
  return (
    <span className="gc-badges">
      {row.mine ? (
        <span className="gc-at-badge" title={GC.called} aria-label={GC.called}>
          @
        </span>
      ) : null}
      {row.unread ? (
        <span className="gc-badge" aria-label={GC.unread(row.unread)}>
          {row.unread > 99 ? "99+" : row.unread}
        </span>
      ) : null}
    </span>
  );
}

/** ״הצ׳אט של הקבוצה״ on ״יחד״: the group's channel, then the lectures' channels with messages, the newest first. */
export function ChatCard({ ctx }: { ctx: Ctx }) {
  const on = useOn();
  const rows = useUnread(ctx.group.id, on);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const lectures = (rows ?? []).filter((r) => r.channel !== "g").sort((a, b) => (a.last_at < b.last_at ? 1 : -1));
  const ids = lectures.map((r) => r.channel).join(",");
  useEffect(() => {
    const want = ids.split(",").filter((id) => id && titles[id] === undefined);
    if (!want.length) return;
    lectureTitles(want)
      .then((t) => setTitles((m) => ({ ...m, ...Object.fromEntries(want.map((id) => [id, t[id] ?? ""])) })))
      .catch(() => undefined);
  }, [ids, titles]);
  if (!on) return null;
  const group = rows?.find((r) => r.channel === "g");
  return (
    <section className="a-stack gc-card" aria-labelledby="gc-h">
      <div className="a-sec">
        <h2 id="gc-h">{GC.card}</h2>
      </div>
      <ul className="a-list">
        <li>
          <RouteLink to={{ v: "group", c: "g" }} go={ctx.go} className="a-li gc-row">
            <div>
              <b>
                <Icon name="chat" size={14} /> {GC.all}
              </b>
              <span className="m">{group ? timeAgo(group.last_at) : GC.allNote}</span>
            </div>
            <Badge row={group} />
          </RouteLink>
        </li>
        {lectures.slice(0, 6).map((r) => (
          <li key={r.channel}>
            <RouteLink to={{ v: "group", c: r.channel }} go={ctx.go} className="a-li gc-row">
              <div>
                <b>
                  <bdi>{titles[r.channel] || "…"}</bdi>
                </b>
                <span className="m">{timeAgo(r.last_at)}</span>
              </div>
              <Badge row={r} />
            </RouteLink>
          </li>
        ))}
      </ul>
      {rows && !lectures.length ? <p className="a-small a-muted gc-note">{GC.noLectures}</p> : null}
    </section>
  );
}

/** ״צ׳אט״ in the lecture's row of actions: its channel, with its unread count. */
export function LectureChat({ lc }: { lc: LectureCtx }) {
  const on = useOn();
  const rows = useUnread(lc.ctx.group.id, on);
  if (!on) return null;
  const row = rows?.find((r) => r.channel === lc.lecture.id);
  const n = row?.unread ?? 0;
  return (
    <RouteLink to={{ v: "group", c: lc.lecture.id }} go={lc.ctx.go} className={`a-btn small gc-chip${row?.mine ? " called" : ""}`}>
      <Icon name="chat" size={14} />
      <span aria-label={n ? `${GC.chip}, ${GC.unread(n)}` : undefined}>{n ? GC.chipCount(n) : GC.chip}</span>
    </RouteLink>
  );
}

/** ״לצטט בצ׳אט״ in a paragraph's sheet: the lecture's channel, the paragraph in the composer. */
export function QuoteToChat({ lc, spot, quote }: { lc: LectureCtx; spot: Spot; quote: string }) {
  const on = useOn();
  if (!on) return null;
  const go = () => {
    const text = quote.replace(/\s+/g, " ").trim();
    if (text) seedQuote({ lecture: lc.lecture.id, part: spot.part, anchor: spot.anchor, text: [...text].slice(0, 160).join("") });
    lc.ctx.go({ v: "group", c: lc.lecture.id, at: { part: spot.part, anchor: spot.anchor } });
  };
  return (
    <button type="button" className="a-link gc-quote-to" onClick={go}>
      <Icon name="chat" size={14} /> {GC.quoteAction}
    </button>
  );
}
