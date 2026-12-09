// Section ED on the shared mock (docs/study/free-edit.md): free editing of
// the group's summary, with history. Every script loads it; nothing changes
// until a member saves, since db.revisions and db.holds start empty. It plays
// the SQL (supabase/study-schema.sql, ED's markers) with its codes:
//   study_revisions, study_edit_holds   GET with eq/gt, order, limit; Realtime on
//                                       every change
//   rpc/study_free_edit                 "not signed in", "forbidden", "bad block"
//                                       (an unknown operation, a block that is not
//                                       one, a text off the grammar, a heading
//                                       deleted, a restore not in the part),
//                                       "too long", "part not found", "part busy",
//                                       "part rewritten", "edit conflict" (another
//                                       version, or the text not there), "no
//                                       change", "link". The text is joined as
//                                       ed_join joins it, and every row on the
//                                       part's paragraphs (any db list of rows
//                                       with lecture_id, part_idx and anchor) moves
//                                       as ed_shift and ed_move move it; a deletion
//                                       keeps what it moved, for its restore.
//   rpc/study_edit_hold                 the member's one hold, 90 s; p_on false lets go
//                                       (its end set to now: an update, as a save's)
// Each call is kept in db.edCalls; db.edFail, when set, is the code the next
// study_free_edit call gets. edit(), hold() below play another member.
const now = () => new Date().toISOString();
const uuidE = (n) => `edee${String(n).padStart(4, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;

/* ── The grammar and the joins (ed_shape, ed_sep, ed_glue, ed_join; shared/study/freeEdit.ts) ── */
const itemClass = (l) => (/^[-*+][ \t]/.test(l) ? l[0] : /^[0-9]{1,9}([.)])[ \t]/.exec(l)?.[1] ?? null);
function shape(seg) {
  if (!seg || seg.includes("\r")) return null;
  const ls = seg.split("\n");
  const n = ls.length;
  if (ls[0] === "" || ls[n - 1] === "") return null;
  const out = [];
  for (let i = 0; i < n; i++) {
    let l = ls[i];
    if (l === "") {
      if (ls[i + 1] === "") return null;
      continue;
    }
    if ((i > 0 && ls[i - 1] !== "") || /^[ \t]/.test(l)) return null;
    const c = itemClass(l);
    if (c !== null) {
      for (;;) {
        if (!/^([-*+]|[0-9]{1,9}[.)])[ \t]+[^ \t]/.test(l) || /^([-*_])([ \t]*\1){2,}[ \t]*$/.test(l)) return null;
        out.push("item");
        if (i === n - 1 || ls[i + 1] === "") break;
        l = ls[++i];
        if (itemClass(l) !== c) return null;
      }
    } else if (l.startsWith(">")) {
      while (i < n - 1 && ls[i + 1] !== "") if (!ls[++i].startsWith(">")) return null;
      out.push("box");
    } else {
      if (/^(#{1,6}([ \t]|$)|>|[-*+]([ \t]|$)|[0-9]{1,9}[.)]([ \t]|$)|\||```|~~~|<|\[[^\]]*\]:|!\[)/.test(l) || /^([-*_])([ \t]*\1){2,}[ \t]*$/.test(l) || /^=+[ \t]*$/.test(l)) return null;
      if (i < n - 1 && ls[i + 1] !== "") return null;
      out.push("paragraph");
    }
  }
  return out;
}
const lastLine = (t) => t.slice(t.lastIndexOf("\n") + 1);
const firstLine = (t) => (t.includes("\n") ? t.slice(0, t.indexOf("\n")) : t);
const sep = (a, b, orig) => (itemClass(a) !== null && itemClass(a) === itemClass(b) ? "\n" : "\n".repeat(Math.max(orig, 2)));
const glue = (a, b) => a + sep(lastLine(a), firstLine(b), 0) + b;
function joinAt(md, at, len, seg) {
  const pre = md.slice(0, at);
  const post = md.slice(at + len);
  const preT = pre.replace(/\n+$/, "");
  const postT = post.replace(/^\n+/, "");
  const preNl = pre.length - preT.length;
  const postNl = post.length - postT.length;
  if (!seg) {
    if (!preT) return postT;
    if (!postT) return preT + "\n".repeat(Math.min(postNl, 1));
    return preT + sep(lastLine(preT), firstLine(postT), Math.max(preNl, postNl)) + postT;
  }
  return (preT ? preT + sep(lastLine(preT), firstLine(seg), preNl) : pre) + seg + (postT ? sep(lastLine(seg), firstLine(postT), postNl) + postT : post);
}
const kindOf = (t) =>
  !t ? null : /^ {0,3}#{1,6}([ \t]|$)/.test(t) ? "heading" : /^ {0,3}>/.test(t) ? "box" : /^ {0,3}\|/.test(t) ? "table" : /^ {0,3}([-*+]|[0-9]{1,9}[.)])([ \t]|$)/.test(t) ? "item" : /^!\[[^[\]\n`<\\]*\]\(fig:[0-9]+-[0-9]+\)$/.test(t) ? "figure" : "paragraph";
const oneBlock = (t) => Boolean(kindOf(t)) && !/(^|\n)[ \t]*(\n|$)/.test(t) && (["heading", "paragraph", "item", "figure"].includes(kindOf(t)) ? !t.includes("\n") : true);
function positions(md, blk) {
  const out = [];
  for (let at = md.indexOf(blk); at >= 0; at = md.indexOf(blk, at + 1)) if ((at === 0 || md[at - 1] === "\n") && (at + blk.length === md.length || md[at + blk.length] === "\n")) out.push(at);
  return out;
}
const tidy = (md) => md.replace(/(\d)\s*–\s*(\d)/g, "$1-$2").replace(/[‎‏‪-‮⁦-⁩]/g, "");

/* ── The rows on a part's paragraphs (ed_tables, ed_shift, ed_move) ── */
const NOWHERE = new Set(["edits", "proposals", "revisions"]);
function anchored(db, lecture, part, gen) {
  const out = [];
  for (const [name, list] of Object.entries(db)) {
    if (!Array.isArray(list) || name === "sections" || name === "versions") continue;
    for (const r of list)
      if (r && typeof r === "object" && r.lecture_id === lecture && r.part_idx === part && typeof r.anchor === "number" && r.anchor < 9999) {
        const g = r.gen ?? r.part_gen;
        if (g === undefined || g === null || g === gen) out.push([name, r]);
      }
  }
  return out;
}
const TABLE = { comments: "study_comments", edits: "study_edits", proposals: "study_edit_proposals", revisions: "study_revisions", holds: "study_edit_holds" };

module.exports = {
  itemClass,
  shape,
  glue,
  joinAt,

  seed(db) {
    db.revisions = [];
    db.holds = [];
    db.edCalls = [];
    db.edSeq = 0;
    db.edMoves = {};
    db.edFail = null;
  },

  /** Another member's save, as the RPC makes it (for the scripts). */
  edit(db, notify, who, p) {
    return module.exports.apply(db, notify, who, p);
  },

  /** Another member's hold on a paragraph (90 s). */
  hold(db, notify, who, lecture, part, anchor) {
    db.holds = db.holds.filter((h) => !(h.lecture_id === lecture && h.user_id === who));
    const h = { id: uuidE(++db.edSeq), lecture_id: lecture, part_idx: part, anchor, user_id: who, until: new Date(Date.now() + 90_000).toISOString() };
    db.holds.push(h);
    notify("study_edit_holds", "INSERT", h);
    return h;
  },

  /** study_free_edit: { error } or its answer. */
  apply(db, notify, who, b) {
    const op = b.p_op;
    const where = b.p_where ?? "after";
    const span = b.p_span ?? 1;
    const s = db.sections.find((x) => x.lecture_id === b.p_lecture && x.idx === b.p_part);
    if (!["edit", "add", "delete"].includes(op) || !["after", "before"].includes(where)) return { error: "bad block" };
    if (b.p_anchor < 0 || b.p_anchor > 9998 || span < 1 || span > 200 || (span > 1 && op !== "edit")) return { error: "bad block" };
    const after = tidy(b.p_after ?? "");
    if ((b.p_note ?? "").trim().length > 300 || [...after].length > 8000) return { error: "too long" };
    if (!s) return { error: "part not found" };
    if (s.status !== "ready") return { error: "part busy" };
    if ((s.gen ?? 0) !== b.p_base_gen) return { error: "part rewritten" };
    const before = b.p_before;
    if (span === 1 ? !oneBlock(before) : shape(before)?.length !== span) return { error: "bad block" };
    const kind = kindOf(before);
    let rs = null;
    if (b.p_restore_of) {
      rs = db.revisions.find((r) => r.id === b.p_restore_of && r.lecture_id === b.p_lecture && r.part_idx === b.p_part && r.gen === (s.gen ?? 0));
      if (!rs) return { error: "bad block" };
    }
    const back = Boolean(rs && op === "add" && rs.op === "delete" && after === rs.before_text && oneBlock(after));
    let m;
    if (op === "delete") {
      if (after !== "" || kind === "heading") return { error: "bad block" };
      m = 0;
    } else if (back) m = 1;
    else if (op === "edit" && span === 1 && ["heading", "table", "figure"].includes(kind)) {
      if (kindOf(after) !== kind || after.split("\n").length !== before.split("\n").length) return { error: "bad block" };
      if (after === before) return { error: "no change" };
      m = 1;
    } else {
      const sh = shape(after);
      if (!sh) return { error: "bad block" };
      m = sh.length;
      if (op === "edit" && after === before) return { error: "no change" };
      const was = before.toLowerCase();
      for (const x of after.matchAll(/(https?:\/\/[^\s)\]]+|www\.[^\s)\]]+|\]\()/gi)) if (!was.includes(x[1].toLowerCase())) return { error: "link" };
    }
    if ((s.rev ?? 0) !== b.p_base_rev) return { error: "edit conflict" };
    const md = tidy(s.markdown);
    const pos = positions(md, before);
    const at = pos[(b.p_occurrence ?? 1) - 1];
    if (at === undefined) return { error: "edit conflict" };
    const seg = op === "edit" ? after : op === "delete" ? "" : where === "after" ? glue(before, after) : glue(after, before);
    const next = joinAt(md, at, before.length, seg);

    // The anchors after it move with the blocks added or removed.
    const a = b.p_anchor;
    const gen = s.gen ?? 0;
    const rows = anchored(db, b.p_lecture, b.p_part, gen);
    const touched = new Set();
    const shift = (from, d) => {
      if (!d) return;
      for (const [name, r] of rows) if (r.anchor >= from && r.anchor < 9999) (r.anchor = Math.max(0, Math.min(9998, r.anchor + d))), touched.add(`${name}:${r.id}`);
    };
    const moveTo = (k, to, keep) => {
      for (const [name, r] of rows) {
        if (r.anchor !== k) continue;
        if (NOWHERE.has(name) && !(name === "revisions" && r.op === "delete")) r.anchor = 9999;
        else r.anchor = to;
        if (keep) (keep[name] ??= []).push(r.id);
        touched.add(`${name}:${r.id}`);
      }
    };
    const first = op === "add" && where === "after" ? a + 1 : a;
    let moved = null;
    const conflictAt = (lo, hi) => {
      for (const p of db.proposals ?? []) if (p.lecture_id === b.p_lecture && p.part_idx === b.p_part && p.gen === gen && p.state === "pending" && p.anchor >= lo && p.anchor <= hi) (p.state = "conflict"), notify("study_edit_proposals", "UPDATE", p);
    };
    if (op === "edit") {
      conflictAt(a, a + span - 1);
      for (let k = 1; k < span; k++) moveTo(a + k, a);
      shift(a + span, m - span);
    } else if (op === "add") shift(first, m);
    else {
      conflictAt(a, a);
      moved = {};
      moveTo(a, Math.max(a - 1, 0), moved);
      shift(a + 1, -1);
    }
    s.markdown = next;
    s.rev = (s.rev ?? 0) + 1;
    s.updated_at = now();
    if (op === "edit" && at === 0 && /^## /.test(before)) s.title = after.replace(/^##[ \t]+/, "").trim().slice(0, 120);
    const r = {
      id: uuidE(++db.edSeq),
      lecture_id: b.p_lecture,
      part_idx: b.p_part,
      gen,
      rev: s.rev,
      base_rev: b.p_base_rev,
      anchor: first,
      op: rs ? "restore" : op,
      kind: op === "add" ? null : kind,
      before_text: op === "add" ? "" : before,
      after_text: op === "delete" ? "" : after,
      replaced: op === "add" ? 0 : op === "edit" ? span : 1,
      blocks: m,
      note: (b.p_note ?? "").trim(),
      checked: Boolean(b.p_check) && op === "edit",
      restore_of: b.p_restore_of ?? null,
      restored_at: null,
      author_id: who,
      created_at: now(),
    };
    db.revisions.push(r);
    if (moved) db.edMoves[r.id] = moved;
    if (back && !rs.restored_at) {
      for (const [name, ids] of Object.entries(db.edMoves[rs.id] ?? {}))
        for (const row of db[name] ?? []) if (ids.includes(row.id)) (row.anchor = first), touched.add(`${name}:${row.id}`);
      rs.restored_at = now();
      notify("study_revisions", "UPDATE", rs);
    }
    // The hold ends with the save: an update (a delete would not pass a Realtime filter).
    const gone = db.holds.filter((h) => h.lecture_id === b.p_lecture && h.user_id === who && Date.parse(h.until) > Date.now());
    for (const h of gone) h.until = now();
    notify("study_sections", "UPDATE", s);
    notify("study_revisions", "INSERT", r);
    for (const h of gone) notify("study_edit_holds", "UPDATE", h);
    for (const key of touched) {
      const [name, id] = key.split(":");
      const row = (db[name] ?? []).find((x) => x.id === id);
      if (row && TABLE[name] && row !== r) notify(TABLE[name], "UPDATE", row);
    }
    return { revision_id: r.id, rev: s.rev, gen, anchor: first, blocks: m };
  },

  async rest({ method, path, query, body, who, db, notify, single, json: answer, refuse: deny, check }) {
    const json = async (b, s) => (await answer(b, s), true);
    const refuse = async (m, s) => (await deny(m, s), true);
    const where = `${method} ${path}`;
    const member = who && db.members.some((m) => m.user_id === who.id);
    const table = { "/rest/v1/study_revisions": ["study_revisions", "revisions"], "/rest/v1/study_edit_holds": ["study_edit_holds", "holds"] }[path];
    if (table && method === "GET") {
      if (!member) return json([]);
      let rows = [...db[table[1]]];
      for (const [k, v] of query) {
        if (["select", "order", "limit", "offset"].includes(k)) continue;
        check.cols(table[0], [k], where);
        const [op, ...rest] = v.split(".");
        const arg = rest.join(".");
        if (op === "eq") rows = rows.filter((r) => String(r[k]) === arg);
        else if (op === "gt") rows = rows.filter((r) => String(r[k]) > arg);
        else throw new Error(`free edit mock: filter ${k}=${v}`);
      }
      const order = query.get("order");
      if (order) {
        const [col, dir] = order.split(".");
        rows.sort((x, y) => (x[col] === y[col] ? 0 : (x[col] > y[col] ? 1 : -1) * (dir === "desc" ? -1 : 1)));
      }
      if (query.get("limit")) rows = rows.slice(0, Number(query.get("limit")));
      const cols = (query.get("select") || "*").split(",").map((c) => c.trim());
      check.cols(table[0], cols.filter((c) => c !== "*"), where);
      const out = rows.map((r) => (cols.includes("*") ? r : Object.fromEntries(cols.map((c) => [c, r[c] === undefined ? null : r[c]]))));
      return json(single ? out[0] ?? null : out);
    }
    if (!path.startsWith("/rest/v1/rpc/")) return undefined;
    const fn = path.slice("/rest/v1/rpc/".length);
    if (fn !== "study_free_edit" && fn !== "study_edit_hold") return undefined;
    check.rpc(fn, body, where);
    db.edCalls.push({ fn, who: who?.id, body, at: Date.now() });
    if (!who) return refuse("not signed in");
    const lecture = db.lectures.find((l) => l.id === body.p_lecture);
    if (!member || !lecture) return refuse("forbidden");
    if (fn === "study_edit_hold") {
      db.holds = db.holds.filter((h) => Date.parse(h.until) > Date.now() - 60_000);
      const mine = db.holds.filter((h) => h.lecture_id === body.p_lecture && h.user_id === who.id);
      if (body.p_on === false) {
        for (const h of mine) if (Date.parse(h.until) > Date.now()) (h.until = now()), notify("study_edit_holds", "UPDATE", h);
        return json(null);
      }
      if (!db.sections.some((s) => s.lecture_id === body.p_lecture && s.idx === body.p_part) || body.p_anchor < 0 || body.p_anchor > 9998) return refuse("bad block");
      const h = module.exports.hold(db, notify, who.id, body.p_lecture, body.p_part, body.p_anchor);
      return json(h.until);
    }
    if (db.edFail) {
      const code = db.edFail;
      db.edFail = null;
      return refuse(code);
    }
    const r = module.exports.apply(db, notify, who.id, body);
    return r.error ? refuse(r.error) : json(r);
  },
};
