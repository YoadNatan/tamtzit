import { tidy } from "./blocks.js";
import { alignedPositions, blockSources, editProblem, textKind, type Block, type BlockKind } from "./edits.js";

/* ── Free editing of the group's summary (section ED; docs/study/free-edit.md) ──
 *
 * A member changes a paragraph directly: its words, or one block into
 * several (a paragraph and a list after it), a new block after it, or the
 * block gone. Unlike a correction (edits.ts), a save may change how many
 * blocks a part has, so the database moves every anchor after it in the same
 * transaction (study_private.ed_shift). For that it must know how many
 * blocks the new text is: the text the editor writes follows a small grammar
 * (segmentShape, the SQL's ed_shape), and it is joined into the part with
 * fixed spacing (joinAt, the SQL's ed_join). The phone checks more:
 * checkFreeEdit re-parses the whole part with the renderer's pipeline and
 * requires every other block unchanged, at its moved anchor.
 *
 * Headings, tables and captions keep the corrections' rule (one block of
 * the same kind; a table cell by cell). Pure, no DOM; imports end in ".js". */

export type FreeOp = "edit" | "add" | "delete";
export type FreeKind = "paragraph" | "item" | "box";

/** The list a line's marker belongs to: "-", "*", "+", or "." / ")" for numbers (ed_item_class). */
export function itemClass(l: string): string | null {
  if (/^[-*+][ \t]/.test(l)) return l[0];
  const m = /^[0-9]{1,9}([.)])[ \t]/.exec(l);
  return m ? m[1] : null;
}

const ITEM_OK = /^([-*+]|[0-9]{1,9}[.)])[ \t]+[^ \t]/;
const THEMATIC = /^([-*_])([ \t]*\1){2,}[ \t]*$/;
const ITEM_BLOCK = /^([-*+]|[0-9]{1,9}[.)])([ \t]*(>|[-*+][ \t]|[0-9]{1,9}[.)][ \t]))*[ \t]*(```|~~~|<[A-Za-z!?/])/;
const PARA_BAD = /^(#{1,6}([ \t]|$)|>|[-*+]([ \t]|$)|[0-9]{1,9}[.)]([ \t]|$)|\||```|~~~|<|\[[^\]]*\]:|!\[)/;
const SETEXT = /^=+[ \t]*$/;
const LINK = /(https?:\/\/[^\s)\]]+|www\.[^\s)\]]+|\]\()/gi;

/** The kinds of the blocks a text written in the editor makes, in order, or
 *  null when it is not of the grammar: runs separated by exactly one blank
 *  line, a run being one paragraph line, one or more box lines (">"), or
 *  list items of one marker; no line starts with a space. ed_shape in SQL. */
export function segmentShape(seg: string): FreeKind[] | null {
  if (!seg || seg.includes("\r")) return null;
  const ls = seg.split("\n");
  const n = ls.length;
  if (ls[0] === "" || ls[n - 1] === "") return null;
  const out: FreeKind[] = [];
  for (let i = 0; i < n; i++) {
    let l = ls[i];
    if (l === "") {
      if (ls[i + 1] === "") return null;
      continue;
    }
    if (i > 0 && ls[i - 1] !== "") return null;
    if (/^[ \t]/.test(l)) return null;
    const c = itemClass(l);
    if (c !== null) {
      for (;;) {
        if (!ITEM_OK.test(l) || THEMATIC.test(l) || ITEM_BLOCK.test(l)) return null;
        out.push("item");
        if (i === n - 1 || ls[i + 1] === "") break;
        l = ls[++i];
        if (itemClass(l) !== c) return null;
      }
    } else if (l.startsWith(">")) {
      while (i < n - 1 && ls[i + 1] !== "") if (!ls[++i].startsWith(">")) return null;
      out.push("box");
    } else {
      if (PARA_BAD.test(l) || THEMATIC.test(l) || SETEXT.test(l)) return null;
      if (i < n - 1 && ls[i + 1] !== "") return null;
      out.push("paragraph");
    }
  }
  return out;
}

const lastLine = (t: string) => t.slice(t.lastIndexOf("\n") + 1);
const firstLine = (t: string) => {
  const k = t.indexOf("\n");
  return k < 0 ? t : t.slice(0, k);
};

/** The newlines between two lines: one between items of one list (it stays
 *  one tight list), else the blank lines there were, at least one (ed_sep). */
export function sep(a: string, b: string, orig: number): string {
  const c = itemClass(a);
  if (c !== null && c === itemClass(b)) return "\n";
  return "\n".repeat(Math.max(orig, 2));
}

/** Two texts one after the other (ed_glue). */
export function glue(a: string, b: string): string {
  return a + sep(lastLine(a), firstLine(b), 0) + b;
}

/** `md` with its `len` characters at `at` (0-based, whole lines) replaced by
 *  `seg` ("" removes them), spaced as the database spaces them (ed_join). */
export function joinAt(md: string, at: number, len: number, seg: string): string {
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
  const head = preT ? preT + sep(lastLine(preT), firstLine(seg), preNl) : pre;
  const tail = postT ? sep(lastLine(seg), firstLine(postT), postNl) + postT : post;
  return head + seg + tail;
}

/** What a member typed, in the grammar: each line its own paragraph, items
 *  of one list on consecutive lines, box lines kept together, no indent. */
export function fromEditor(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let out = "";
  let prev: string | null = null;
  let blank = false;
  for (const raw of lines) {
    const l = raw.replace(/^[ \t]+/, "").replace(/[ \t]+$/, "");
    if (!l) {
      blank = true;
      continue;
    }
    if (prev !== null) {
      const c = itemClass(l);
      const together = (c !== null && c === itemClass(prev)) || (!blank && prev.startsWith(">") && l.startsWith(">"));
      out += together ? "\n" : "\n\n";
    }
    out += l;
    prev = l;
    blank = false;
  }
  return out;
}

export type FreeProblem = "not editable" | "shape" | "bad block" | "no change" | "too long" | "link";
export type FreeCheck =
  | {
      ok: true;
      /** The part after the save, as the database will write it. */
      md: string;
      /** What study_free_edit takes. */
      before: string;
      after: string;
      occurrence: number;
      /** Blocks the save writes (0 for a deletion), and the first one's anchor. */
      blocks: number;
      first: number;
      kind: BlockKind;
    }
  | { ok: false; why: FreeProblem };

/** Kinds whose edit keeps the corrections' rule: one block of the same kind. */
export const FIXED_KINDS: ReadonlySet<BlockKind> = new Set<BlockKind>(["heading", "table", "figure"]);

export type FreeOpts = {
  /** An addition goes after the block (the default) or before it. */
  where?: "after" | "before";
  /** An edit of this many blocks from `anchor` at once ("לשחזר" over the
   *  blocks an earlier save wrote); they must be of the grammar. */
  span?: number;
  /** A deleted block brought back as it was ("לשחזר" of a deletion): any
   *  kind of one block, a table or a picture too. */
  back?: boolean;
};

/** The phone's full check of a free edit of block `anchor` of `md` (tidy):
 *  the grammar and the rules the database applies, then a re-parse of the
 *  whole part proving that the new blocks are what the grammar counted and
 *  every other block is unchanged at its (moved) anchor. */
export function checkFreeEdit(md: string, anchor: number, op: FreeOp, afterRaw: string, opts: FreeOpts = {}): FreeCheck {
  const where = opts.where ?? "after";
  const span = op === "edit" ? Math.max(1, opts.span ?? 1) : 1;
  const blocks = blockSources(md);
  const b: Block | undefined = blocks[anchor];
  const last: Block | undefined = blocks[anchor + span - 1];
  if (!b || !last || !b.kind || b.start < 0 || span > 200) return { ok: false, why: "not editable" };
  for (let k = anchor; k < anchor + span; k++) if (!blocks[k].kind || blocks[k].start < 0) return { ok: false, why: "not editable" };
  const before = md.slice(b.start, last.end);
  if (span > 1 && segmentShape(before)?.length !== span) return { ok: false, why: "shape" };
  const after = op === "delete" ? "" : tidy(afterRaw);
  if ([...after].length > 8000) return { ok: false, why: "too long" };
  let shape: Array<BlockKind> | null;
  if (op === "delete") {
    if (b.kind === "heading") return { ok: false, why: "bad block" };
    shape = [];
  } else if (op === "add" && opts.back) {
    const k = textKind(after);
    if (!k || /\n[ \t]*\n/.test(after)) return { ok: false, why: "bad block" };
    shape = [k];
  } else if (op === "edit" && span === 1 && FIXED_KINDS.has(b.kind)) {
    const problem = editProblem(b.text, after);
    if (problem) return { ok: false, why: problem };
    shape = [b.kind];
  } else {
    shape = segmentShape(after);
    if (!shape) return { ok: false, why: "bad block" };
    if (shape.length > 200) return { ok: false, why: "too long" };
    if (op === "edit" && after === before) return { ok: false, why: "no change" };
    const was = before.toLowerCase();
    for (const m of after.matchAll(LINK)) if (!was.includes(m[1].toLowerCase())) return { ok: false, why: "link" };
  }
  const seg = op === "edit" ? after : op === "delete" ? "" : where === "after" ? glue(before, after) : glue(after, before);
  const next = joinAt(md, b.start, before.length, seg);
  if ([...next].length > 200000) return { ok: false, why: "too long" };

  // The segment's blocks, as the renderer will number them.
  const own: Array<{ text?: string; kind: BlockKind }> =
    op === "add"
      ? where === "after"
        ? [{ text: b.text, kind: b.kind }, ...shape.map((kind) => ({ kind }))]
        : [...shape.map((kind) => ({ kind })), { text: b.text, kind: b.kind }]
      : shape.map((kind) => ({ kind }));
  const nb = blockSources(next);
  const delta = own.length - span;
  if (nb.length !== blocks.length + delta) return { ok: false, why: "shape" };
  for (let i = 0; i < blocks.length; i++) {
    if (i >= anchor && i < anchor + span) continue;
    const x = nb[i < anchor ? i : i + delta];
    if (!x || x.text !== blocks[i].text || x.tag !== blocks[i].tag) return { ok: false, why: "shape" };
  }
  for (let k = 0; k < own.length; k++) {
    const x = nb[anchor + k];
    if (!x || x.kind !== own[k].kind || (own[k].text !== undefined && x.text !== own[k].text)) return { ok: false, why: "shape" };
  }
  if (op !== "delete" && shape.length === 1 && nb[op === "add" && where === "after" ? anchor + 1 : anchor].text !== after) return { ok: false, why: "shape" };
  const occurrence = alignedPositions(md, before).indexOf(b.start) + 1;
  return {
    ok: true,
    md: next,
    before,
    after,
    occurrence,
    blocks: shape.length,
    first: op === "add" && where === "after" ? anchor + 1 : anchor,
    kind: b.kind,
  };
}

/** The text of `span` blocks from `anchor`, as one piece of the part (what
 *  "לשחזר" replaces when a save wrote several blocks). */
export function spanText(md: string, anchor: number, span: number): string | null {
  const blocks = blockSources(md);
  const a = blocks[anchor];
  const z = blocks[anchor + span - 1];
  return a && z && a.start >= 0 && z.end >= 0 ? md.slice(a.start, z.end) : null;
}

/* ── The toolbar: what each button does to the text and the selection ── */
export type Sel = { text: string; start: number; end: number };

/** "מודגש": ** around the selection (or a placeholder word selected). */
export function toolBold(s: Sel, word = "מודגש"): Sel {
  const inner = s.text.slice(s.start, s.end) || word;
  const text = s.text.slice(0, s.start) + `**${inner}**` + s.text.slice(s.end);
  return { text, start: s.start + 2, end: s.start + 2 + inner.length };
}

/** The selected lines (or the caret's line) with `mark(i)` before each, or
 *  without it when every line already has one ("-" list, "1." list, box). */
export function toolLines(s: Sel, kind: "bullet" | "number" | "box", label = "הרחבה"): Sel {
  const from = s.text.lastIndexOf("\n", s.start - 1) + 1;
  const toNl = s.text.indexOf("\n", Math.max(s.end - (s.end > s.start && s.text[s.end - 1] === "\n" ? 1 : 0), s.start));
  const to = toNl < 0 ? s.text.length : toNl;
  const lines = s.text.slice(from, to).split("\n");
  const has = (l: string) => (kind === "bullet" ? /^[-*+][ \t]/.test(l) : kind === "number" ? /^[0-9]{1,9}[.)][ \t]/.test(l) : l.startsWith(">"));
  const strip = (l: string) => l.replace(/^([-*+]|[0-9]{1,9}[.)])[ \t]+/, "").replace(/^>[ \t]?(\*\*[^*\n]{1,60}:\*\*[ \t]*)?/, "");
  const on = lines.filter((l) => l.trim()).every(has);
  let k = 0;
  const done = lines.map((l, i) => {
    if (!l.trim()) return l;
    if (on) return strip(l);
    const body = strip(l);
    k += 1;
    return kind === "bullet" ? `- ${body}` : kind === "number" ? `${k}. ${body}` : i === 0 || k === 1 ? `> **${label}:** ${body}` : `> ${body}`;
  });
  const block = done.join("\n");
  const text = s.text.slice(0, from) + block + s.text.slice(to);
  return { text, start: from, end: from + block.length };
}
