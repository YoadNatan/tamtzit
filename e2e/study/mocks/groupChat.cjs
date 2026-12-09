// The group's chat in the e2e mock (docs/study/group-chat.md; section GC 1
// and op "group_chat" of /api/study/ai). The shared mock loads it for every
// script; a build without VITE_STUDY_GROUP_CHAT asks it nothing. It plays
// part 18 (supabase/parts/18.sql) and server/study/groupChat.ts, with
// synthetic answers about the fixture lecture (no course material, no model):
//   - GET study_chat_messages: the base mock's table (db.gc.messages), its
//     columns checked against the schema; nobody writes it but here;
//   - rpc/study_chat_send: chat_insert's checks ('not found', 'bad input',
//     'too many' at 20 a minute), a member row as Realtime's INSERT, and a
//     chat_mention notice to each member called (db.notifyMock, when there);
//   - rpc/study_chat_delete (one's own: its words go, as an UPDATE),
//     study_chat_seen (the channel read, its notices with it), study_chat_unread;
//   - the server's own functions (study_chat_ask, study_chat_answer) are never
//     the phone's: a call is kept in problems;
//   - POST /api/study/ai {op:"group_chat"}: the body checked as
//     readGroupChatInput does, refusals before anything is stored (403 off,
//     403 off when the doctor is off, 402 chat_line, 409 busy while the
//     channel's answer is written, 429 daily_limit); then U+200B, the line
//     sent {id, answer}, the doctor's row growing for everyone (Realtime
//     UPDATEs), and done. A lecture's channel answers from its slides ([ש' n]);
//     the group's channel from the quote's lecture, or general with the
//     ״לא מהשקפים״ box.
// Levers, on db.gc:
//   on       the switch group_chat (false: 403 off); doctorOn the doctor's
//   monthUsd, cap   the chat's month: 402 chat_line
//   daily    the doctor's messages a day per member (null: none)
//   refuse   [status, code] once: the next call is refused so
//   pace     ms between the answer's pieces; pieces: the next answer's pieces
//   hold     true: the answer waits (the channel stays busy) until set false
//   calls    every op body (who, status); rpcs every member function; problems
const STUDY_FNS = ["study_chat_send", "study_chat_delete", "study_chat_seen", "study_chat_unread"];
const SERVER_FNS = ["study_chat_ask", "study_chat_answer"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const iso = (t = Date.now()) => new Date(t).toISOString();
const hex = (n) => `c4a70000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function readInput(b) {
  const bad = () => {
    throw new Error("bad input");
  };
  const id = (x) => (typeof x === "string" && UUID.test(x) ? x : bad());
  const group = id(b.group);
  const lecture = b.lecture === null || b.lecture === undefined ? null : id(b.lecture);
  if (typeof b.text !== "string") bad();
  const text = b.text.trim();
  if ([...text].length > 1000) bad();
  let quote = null;
  if (b.quote !== null && b.quote !== undefined) {
    const q = b.quote;
    if (typeof q !== "object" || Array.isArray(q) || typeof q.text !== "string" || !Number.isInteger(q.part) || !Number.isInteger(q.anchor)) bad();
    quote = { lecture: id(q.lecture), part: q.part, anchor: q.anchor, text: q.text.trim().slice(0, 200) };
    if (!quote.text) bad();
  }
  if (!text && !quote) bad();
  const reply = b.reply === null || b.reply === undefined ? null : id(b.reply);
  if (!Array.isArray(b.mentions ?? []) || (b.mentions ?? []).length > 12) bad();
  const mentions = [...new Set((b.mentions ?? []).map(id))];
  // Ids and their own words only: no names, no lecture text, no history.
  for (const k of Object.keys(b)) if (!["op", "group", "lecture", "text", "quote", "reply", "mentions", "mode"].includes(k)) bad();
  return { group, lecture, text, quote, reply, mentions };
}

function answerOf(input, deck) {
  if (!deck)
    return [
      "בלי הרצאה מסוימת, התשובה כללית. ",
      "\n\n> **לא מהשקפים:** ",
      "משתנים פועלים במקטעים שונים של הנפרון, ",
      "ולכן הכוח שלהם שונה. כדאי לצטט פסקה כדי שאענה מתוך הסיכום.",
    ];
  const out = [
    "לפי השקפים, Loop diuretics מעכבות את NKCC2 ב-thick ascending limb, ",
    "ולכן הן המשתנים החזקים ביותר. [ש' 6]",
    "\n\n- Thiazides פועלות ב-DCT, שם נספג רק כ-5% מה-Na+. [ש' 9]",
  ];
  if (input.quote) out.unshift("על הפסקה שצוטטה: ");
  out.push("\n\n> **לא מהשקפים:** ", "ההבדל בכוח מוסבר גם בכמות ה-Na+ שמגיעה לכל מקטע.");
  return out;
}

module.exports = {
  seed(db) {
    db.gc = {
      messages: [],
      reads: [],
      flights: new Map(),
      calls: [],
      rpcs: [],
      problems: [],
      on: true,
      doctorOn: true,
      monthUsd: 0,
      cap: 80,
      daily: null,
      used: new Map(),
      refuse: null,
      pace: 80,
      pieces: null,
      hold: false,
      seq: 0,
      clock: 0,
    };
    const G = db.gc;
    /** A row as the SQL stores it (the script's seed, and every insert here). */
    G.row = (o) => {
      G.seq += 1;
      // Strictly increasing times, so two rows of one moment keep their order.
      const t = Math.max(Date.now(), G.clock + 1);
      G.clock = t;
      const at = o.created_at ?? iso(t);
      return {
        id: o.id ?? hex(G.seq),
        group_id: o.group_id ?? db.group.id,
        lecture_id: o.lecture_id ?? null,
        channel: o.lecture_id ?? "g",
        user_id: o.user_id,
        role: o.role ?? "member",
        body: o.body ?? "",
        quote: o.quote ?? null,
        reply_to: o.reply_to ?? null,
        mentions: o.mentions ?? [],
        asks_doctor: Boolean(o.asks_doctor),
        state: o.state ?? "done",
        meta: o.meta ?? {},
        deleted_at: o.deleted_at ?? null,
        created_at: at,
        updated_at: at,
      };
    };
    G.add = (o) => {
      const r = G.row(o);
      G.messages.push(r);
      return r;
    };
  },

  async rest({ path, body, who, db, notify, json: answer, refuse: deny }) {
    const G = db.gc;
    if (!G) return undefined;
    // An answer is a fulfilled route: true, so the mock stops there.
    const json = async (b, s) => (await answer(b, s), true);
    const refuse = async (m, s) => (await deny(m, s), true);
    const member = who && db.members.some((m) => m.user_id === who.id);
    if (!path.startsWith("/rest/v1/rpc/")) return undefined;
    const fn = path.slice("/rest/v1/rpc/".length);
    if (SERVER_FNS.includes(fn)) {
      G.problems.push(`the phone called ${fn}`);
      return refuse("forbidden", 403);
    }
    if (!STUDY_FNS.includes(fn)) return undefined;
    G.rpcs.push({ fn, who: who?.id ?? null, body });
    if (!member) return refuse("not found");
    if (G.on === false && fn === "study_chat_send") return refuse("off");
    const me = who.id;
    switch (fn) {
      case "study_chat_send": {
        let r;
        try {
          r = insert(db, me, { lecture: body.p_lecture, body: body.p_body, quote: body.p_quote, reply: body.p_reply, mentions: body.p_mentions, asks: false });
        } catch (e) {
          return refuse(e.message);
        }
        notify("study_chat_messages", "INSERT", r);
        return json(r);
      }
      case "study_chat_delete": {
        const m = G.messages.find((x) => x.id === body.p_id && x.user_id === me && x.role === "member" && !x.deleted_at);
        if (!m) return refuse("not found");
        Object.assign(m, { body: "", quote: null, mentions: [], deleted_at: iso(), updated_at: iso() });
        notify("study_chat_messages", "UPDATE", m);
        return json(true);
      }
      case "study_chat_seen": {
        const ch = body.p_channel;
        const r = G.reads.find((x) => x.user_id === me && x.channel === ch);
        if (r) r.seen_at = iso();
        else G.reads.push({ user_id: me, group_id: body.p_group, channel: ch, seen_at: iso() });
        const N = db.notifyMock;
        if (N) for (const n of N.notices) if (n.user_id === me && n.obj === `chat:${ch}` && !n.seen_at) n.seen_at = iso();
        return json(null, 200);
      }
      case "study_chat_unread": {
        const by = new Map();
        for (const m of G.messages) {
          if (m.group_id !== body.p_group) continue;
          if (m.lecture_id && !db.lectures.some((l) => l.id === m.lecture_id && !l.deleted_at)) continue;
          const seen = G.reads.find((x) => x.user_id === me && x.channel === m.channel)?.seen_at ?? "";
          const c = by.get(m.channel) ?? { channel: m.channel, lecture_id: m.lecture_id, unread: 0, mine: 0, last_at: m.created_at };
          const fresh = !m.deleted_at && m.created_at > seen;
          if (fresh && (m.role === "doctor" || m.user_id !== me)) c.unread += 1;
          if (fresh && m.mentions.includes(me)) c.mine += 1;
          if (m.created_at > c.last_at) c.last_at = m.created_at;
          by.set(m.channel, c);
        }
        return json([...by.values()]);
      }
    }
    return undefined;
  },

  async api(req, res, db, b, { users, notify }) {
    const p = new URL(req.url, "http://x").pathname;
    if (p !== "/api/study/ai" || !b || b.op !== "group_chat") return undefined;
    const G = db.gc;
    const me = users.get((req.headers.authorization || "").replace(/^Bearer /, "")) ?? null;
    const call = { who: me?.id ?? null, body: b, status: 200, at: Date.now() };
    G.calls.push(call);
    const fail = (status, code) => {
      call.status = status;
      call.error = code;
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: code }));
      return true;
    };
    if (!me) return fail(401, "not signed in");
    let input;
    try {
      input = readInput(b);
    } catch {
      return fail(400, "bad input");
    }
    if (input.group !== db.group.id || !db.members.some((x) => x.user_id === me.id)) return fail(404, "not found");
    if (G.on === false || G.doctorOn === false) return fail(403, "off");
    if (G.monthUsd >= G.cap) return fail(402, "chat_line");
    if (G.daily !== null && (G.used.get(me.id) ?? 0) >= G.daily) return fail(429, "daily_limit");
    if (G.refuse) {
      const [status, code] = G.refuse;
      G.refuse = null;
      return fail(status, code);
    }
    const channel = input.lecture ?? "g";
    if (G.flights.has(channel)) return fail(409, "busy");
    let asked;
    try {
      asked = insert(db, me.id, { lecture: input.lecture, body: input.text, quote: input.quote, reply: input.reply, mentions: input.mentions, asks: true });
    } catch (e) {
      return fail(e.message === "too many" ? 429 : e.message === "not found" ? 404 : 400, e.message === "too many" ? "too_many" : e.message);
    }
    G.used.set(me.id, (G.used.get(me.id) ?? 0) + 1);
    const deck = input.lecture ?? input.quote?.lecture ?? null;
    const answer = G.add({ lecture_id: input.lecture, user_id: me.id, role: "doctor", state: "writing", reply_to: asked.id, meta: { lecture: deck, lectures: deck ? [{ n: 1, id: deck }] : [], multi: false } });
    G.flights.set(channel, answer.id);
    notify("study_chat_messages", "INSERT", asked);
    notify("study_chat_messages", "INSERT", answer);
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    res.write("​");
    const write = (line) => {
      try {
        res.write(`${JSON.stringify(line)}\n`);
      } catch {
        /* gone: the answer is the server's, it goes on */
      }
    };
    write({ t: "sent", id: asked.id, answer: answer.id });
    const pieces = G.pieces ?? answerOf(input, deck);
    G.pieces = null;
    try {
      while (G.hold) await pause(60);
      for (const d of pieces) {
        await pause(G.pace);
        answer.body += d;
        answer.updated_at = iso();
        notify("study_chat_messages", "UPDATE", answer);
      }
      Object.assign(answer, { state: "done", meta: { ...answer.meta, stop: "end_turn" }, updated_at: iso() });
    } catch {
      answer.state = "failed";
    } finally {
      G.flights.delete(channel);
    }
    notify("study_chat_messages", "UPDATE", answer);
    write({ t: "done", id: answer.id, stop: "end_turn", left: null });
    try {
      res.end();
    } catch {
      /* gone */
    }
    return true;
  },
};

/** study_private.chat_insert: the checks, the row, and a notice to each member called. */
function insert(db, me, o) {
  const G = db.gc;
  const body = String(o.body ?? "").trim();
  const lecture = o.lecture ?? null;
  if (lecture && !db.lectures.some((l) => l.id === lecture && !l.deleted_at)) throw new Error("not found");
  if ([...body].length > 1000 || (!body && !o.quote)) throw new Error("bad input");
  const q = o.quote;
  if (q && (typeof q.text !== "string" || !q.text.trim() || [...q.text].length > 200 || !Number.isInteger(q.part) || !Number.isInteger(q.anchor))) throw new Error("bad input");
  if (q && !db.lectures.some((l) => l.id === q.lecture && !l.deleted_at)) throw new Error("not found");
  if (o.reply && !G.messages.some((r) => r.id === o.reply && (r.lecture_id ?? null) === lecture)) throw new Error("not found");
  const mentions = [...new Set(o.mentions ?? [])];
  if (mentions.length > 12 || mentions.includes(me) || mentions.some((u) => !db.members.some((m) => m.user_id === u))) throw new Error("bad input");
  const recent = G.messages.filter((r) => r.user_id === me && r.role === "member" && Date.parse(r.created_at) > Date.now() - 60_000).length;
  if (recent >= 20) throw new Error("too many");
  const r = G.add({ lecture_id: lecture, user_id: me, body, quote: q ?? null, reply_to: o.reply ?? null, mentions, asks_doctor: Boolean(o.asks) });
  const N = db.notifyMock;
  if (N && mentions.length) {
    const title = lecture ? db.lectures.find((l) => l.id === lecture)?.title : null;
    for (const u of mentions)
      N.add({ user_id: u, kind: "chat_mention", cat: "mine", args: title ? { lecture: title } : {}, route: { v: "group", c: r.channel }, obj: `chat:${r.channel}`, dedupe: `chat:${r.channel}`, lecture_id: lecture });
  }
  return r;
}
