import { useEffect, useMemo, useRef, useState } from "react";
import { tidy } from "../../../shared/study/blocks";
import { blockSources, compose, editableParts, tableCells, tableText, type Block, type BlockKind } from "../../../shared/study/edits";
import { checkFreeEdit, FIXED_KINDS, fromEditor, segmentShape, spanText, toolBold, toolLines, type FreeCheck, type FreeOp, type FreeOpts } from "../../../shared/study/freeEdit";
import { getSections, type Section } from "../lib/api";
import { sourceLine, type Edit } from "../lib/collab";
import { ownRevision, useCorrections } from "../lib/correctionsStore";
import { failText } from "../lib/failText";
import { flags } from "../lib/flags";
import { holdBlock, HOLD_RENEW_MS, listRevisions, saveFreeEdit, type Revision } from "../lib/freeEdit";
import type { LectureCtx, Spot } from "../features/types";
import EditPanel, { Diff } from "./EditPanel";
import { Icon } from "./Icon";
import { Avatar } from "./Shell";
import SummaryView, { isolateLatin } from "./SummaryView";
import { timeAgo } from "./Together";
import "../styles/freeEdit.css";

/* ── The "עריכה" tab: free editing, with history (section ED;
 *    docs/study/free-edit.md) ──
 *
 * "לערוך" changes the paragraph at once, for everyone, with no source and
 * no second approval: its words, or one paragraph into several blocks (a
 * list, a "הרחבה" box). "להוסיף אחריה" writes new blocks after it, "למחוק"
 * removes it (one tap brings it back). Each save is a revision: the
 * paragraph's "היסטוריה" lists the saves and the corrections together,
 * newest first, each with what changed, and "לשחזר" brings an earlier text
 * back as a new save. "להציע תיקון (עם מקור ואישור)" opens the corrections'
 * panel (EditPanel) as before.
 *
 * While the editor is open, this member's hold shows "בעריכה אצל {שם}" on the
 * paragraph for everyone else (renewed every 40 s, gone 90 s after). A save
 * is made on the part's version the editor opened on: if another save came
 * first and the paragraph itself is unchanged, it is saved again on the new
 * version by itself; if the paragraph changed, both texts are shown and
 * "להחיל את שלי מעליו" saves this member's over theirs (theirs stays in the
 * history). Never a silent overwrite. Loaded only when the flag is on and
 * the database has section ED. */

const NETWORK = "לא נשמר. כדאי לבדוק את החיבור ולנסות שוב.";
const WORDS: Record<string, string> = {
  shape: "הנוסח הזה משנה גם פסקאות אחרות. כדאי לבדוק את השורות הריקות ואת סימני הרשימה.",
  "bad block": "אי אפשר לשמור את הנוסח הזה כאן. כל שורה היא פסקה, רשימה מתחילה ב-״- ״ או ב-״1. ״, ובכותרת ובטבלה משנים רק מילים.",
  "no change": "לא שונה כלום.",
  "too long": "הנוסח ארוך מדי לשמירה אחת.",
  link: "אי אפשר להוסיף קישור לסיכום. אפשר לכתוב את שם האתר במילים.",
  "not editable": "אי אפשר לערוך את הקטע הזה כאן.",
  "part rewritten": "החלק נכתב מחדש מאז שהעריכה התחילה, ולכן השינוי לא נשמר. הנוסח שלך נשאר כאן להעתקה.",
  "part busy": "החלק הזה נכתב עכשיו. אפשר לערוך אחרי שהכתיבה תסתיים.",
};
const codeOf = (e: unknown) => (e instanceof Error ? e.message : "");
function words(e: unknown): string {
  const code = typeof e === "string" ? e : codeOf(e);
  if (!code || code === "Failed to fetch" || code === "network" || code === "TypeError") return NETWORK;
  return WORDS[code] ?? failText(code, "corrections");
}
const TAG = /\[ש['׳]\s?[\d\s,–-]+\]/g;
const OP_WORD: Record<string, string> = { edit: "עריכה", add: "פסקה חדשה", delete: "מחיקה", restore: "שחזור" };
const CHECKS = flags.questions || flags.cards;

type Mode =
  | null
  | { k: "edit"; text?: string; restoreOf?: string | null; span?: number; note?: string }
  | { k: "add" }
  | { k: "delete" }
  | { k: "correct" };

/** One line of the paragraph's history: a save or a correction. */
type Row = { id: string; at: string; who: string | null; line: string; note: string; before: string; after: string; kind: string; rev?: Revision; edit?: Edit };

export default function FreeEditPanel({ lc, spot, onClose }: { lc: LectureCtx; spot: Spot; onClose?: () => void }) {
  const c = useCorrections(lc.lecture.id);
  const section = lc.sections.find((s) => s.idx === spot.part);
  const md = useMemo(() => tidy(section?.markdown ?? ""), [section?.markdown]);
  const blocks = useMemo(() => (md ? blockSources(md) : []), [md]);
  const block = blocks[spot.anchor];
  const gen = section?.gen ?? 0;
  const [mode, setMode] = useState<Mode>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = (id: string | null) => (id ? lc.ctx.nameOf(id) : "") || "ללא שם";

  const last = spot.anchor === blocks.length - 1;
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const r of c.revisions) {
      if (r.part_idx !== spot.part || r.gen !== gen) continue;
      const here = r.anchor === spot.anchor || (last && r.op === "delete" && r.anchor >= blocks.length);
      if (!here || (!ownRevision(r) && r.restored_at)) continue;
      const line = r.op === "delete" ? (r.anchor >= blocks.length ? "נמחקה פסקה אחרי זו" : "נמחקה פסקה לפני זו") : OP_WORD[r.op];
      out.push({ id: r.id, at: r.created_at, who: r.author_id, line: `${line}: ${name(r.author_id)}`, note: r.note, before: r.before_text, after: r.after_text, kind: r.kind ?? "paragraph", rev: r });
    }
    for (const e of c.edits) {
      if (e.part_idx !== spot.part || e.gen !== gen || e.anchor !== spot.anchor) continue;
      const undo = e.source_kind === "undo" || Boolean(e.undo_of);
      const line = undo
        ? `ביטול תיקון: ${name(e.author_id)}`
        : [`תיקון: ${name(e.author_id)}`, e.aloud ? "אישור: בקול בפגישה" : `אישור: ${name(e.approved_by)}`, sourceLine(e)].filter(Boolean).join(" · ");
      out.push({ id: e.id, at: e.created_at, who: e.author_id, line, note: e.note, before: e.before_text, after: e.after_text, kind: e.kind, edit: e });
    }
    return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.revisions, c.edits, spot.part, spot.anchor, gen, last, blocks.length]);
  const held = c.holds.find((h) => h.part_idx === spot.part && h.anchor === spot.anchor && h.user_id !== lc.ctx.userId && Date.parse(h.until) > Date.now());
  const proposal = c.proposals.find((p) => p.part_idx === spot.part && p.anchor === spot.anchor && p.gen === gen && (p.state === "pending" || p.state === "disputed"));

  if (mode?.k === "correct")
    return (
      <div className="a-stack ed-panel">
        <button className="a-link ed-back" onClick={() => setMode(null)}>
          → לעריכה ולהיסטוריה
        </button>
        <EditPanel lc={lc} spot={spot} />
      </div>
    );
  if (!section || section.status !== "ready" || !block) return <p className="a-small a-muted">הפסקה הזו לא נמצאה. כדאי לרענן.</p>;
  if (!c.loaded) return <p className="a-small a-muted loading">טוען…</p>;

  // The blocks the paragraph's saves wrote from here (a paragraph that became
  // a paragraph and a list is three): what "לשחזר" replaces, if they are
  // still of the editor's grammar; else the block alone.
  let spanNow = 1;
  for (const r of [...rows].reverse()) if (r.rev && ownRevision(r.rev)) spanNow = r.rev.op === "add" ? r.rev.blocks : Math.max(1, spanNow - r.rev.replaced + r.rev.blocks);
  spanNow = Math.min(spanNow, blocks.length - spot.anchor);
  const spanOk = spanNow > 1 && segmentShape(spanText(md, spot.anchor, spanNow) ?? "")?.length === spanNow;
  const span = spanOk ? spanNow : 1;
  const current = spanText(md, spot.anchor, span) ?? block.text;

  if (mode?.k === "edit" || mode?.k === "add")
    return (
      <FreeEditor
        lc={lc}
        section={section}
        spot={spot}
        block={block}
        md={md}
        op={mode.k}
        initial={mode.k === "edit" ? { text: mode.text, restoreOf: mode.restoreOf ?? null, span: mode.span ?? 1, note: mode.note } : {}}
        held={held ? name(held.user_id) : ""}
        rows={rows}
        onDone={() => {
          setMode(null);
          void c.reload();
        }}
      />
    );

  /** A deleted block back where it stood, at once ("לשחזר את הפסקה"). */
  const bringBack = async (r: Revision) => {
    setBusy(true);
    setError("");
    try {
      await restoreDeleted(lc, spot.part, r, md, section);
      void c.reload();
      lc.ctx.say("הפסקה חזרה.");
    } catch (e) {
      setError(words(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      const chk = checkFreeEdit(md, spot.anchor, "delete", "");
      if (!chk.ok) return setError(words(chk.why));
      const saved = await save(lc, section, spot, "delete", chk, {});
      void c.reload();
      onClose?.();
      lc.ctx.say("הפסקה נמחקה. היא נשארת בהיסטוריה.", {
        label: "ביטול",
        run: () =>
          void getSections(lc.lecture.id)
            .then((all) => {
              const s = all.find((x) => x.idx === spot.part);
              if (!s) throw new Error("part not found");
              return restoreDeleted(lc, spot.part, { id: saved.revision_id, anchor: saved.anchor, before_text: chk.before } as Revision, tidy(s.markdown), s);
            })
            .then(() => lc.ctx.say("הפסקה חזרה."))
            .catch((e) => lc.ctx.say(words(e))),
      });
    } catch (e) {
      setError(words(e));
    } finally {
      setBusy(false);
    }
  };

  const original = rows.length ? rows[rows.length - 1] : undefined;
  return (
    <div className="a-stack k-edit ed-panel">
      {held ? (
        <p className="a-callout warn a-small" role="status">
          {`בעריכה אצל ${name(held.user_id)} עכשיו. אפשר לערוך גם כאן: אם נוסח אחר יישמר קודם, יוצגו שני הנוסחים.`}
        </p>
      ) : null}
      {proposal ? (
        <div className="a-card flat a-row between ed-proposal">
          <span className="a-small">יש הצעת תיקון שממתינה לאישור.</span>
          <button className="a-link" onClick={() => setMode({ k: "correct" })}>
            לפתוח את ההצעה
          </button>
        </div>
      ) : null}
      {!block.kind ? (
        <p className="a-small a-muted">אי אפשר לערוך את הקטע הזה כאן.</p>
      ) : mode?.k === "delete" ? (
        <div className="a-card flat a-stack ed-confirm" role="group" aria-label="מחיקת הפסקה">
          <b>למחוק את הפסקה?</b>
          <p className="a-small a-muted">היא נמחקת לכל הקבוצה, ונשארת בהיסטוריה. מה שיושב עליה עובר לפסקה שלפניה, ואפשר לשחזר הכול.</p>
          <div className="a-row sheet-actions">
            <button className="a-btn danger" disabled={busy} onClick={() => void remove()}>
              {busy ? "מוחקים…" : "למחוק"}
            </button>
            <button className="a-btn ghost" onClick={() => setMode(null)}>
              ביטול
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="a-row sheet-actions ed-actions">
            <button className="a-btn primary wide" onClick={() => setMode({ k: "edit" })}>
              <Icon name="pen" size={14} />
              לערוך
            </button>
            <button className="a-btn" onClick={() => setMode({ k: "add" })}>
              להוסיף אחריה
            </button>
            {block.kind !== "heading" ? (
              <button className="a-btn ghost" onClick={() => setMode({ k: "delete" })}>
                למחוק
              </button>
            ) : null}
          </div>
          <p className="a-small a-muted">שינוי נשמר מיד לכל הקבוצה, ונשאר בהיסטוריה.</p>
          {!proposal ? (
            <button className="a-link ed-propose" onClick={() => setMode({ k: "correct" })}>
              להציע תיקון (עם מקור ואישור)
            </button>
          ) : null}
        </>
      )}
      {error ? (
        <p className="a-error a-small" role="alert">
          {error}
        </p>
      ) : null}
      <div className="a-sec k-history-head">
        <h3>היסטוריה</h3>
        <span className="a-small a-muted">{rows.length ? "החדש למעלה" : ""}</span>
      </div>
      {rows.length ? (
        <ol className="a-stack k-history ed-history" aria-label="היסטוריה">
          {rows.map((r, i) => {
            const deleted = r.rev?.op === "delete";
            const isUndo = Boolean(r.edit && (r.edit.source_kind === "undo" || r.edit.undo_of));
            const can = !deleted && !isUndo && i > 0 && Boolean(block.kind) && tidy(r.after) !== tidy(current);
            return (
              <li key={r.id} className={`a-card flat k-row${deleted ? " ed-gone" : ""}`}>
                <div className="a-row between">
                  <span className="a-row">
                    {r.who ? <Avatar id={r.who} name={name(r.who)} /> : null}
                    <span className="a-small a-muted">{r.line}</span>
                  </span>
                  <span className="a-small a-muted">{i === 0 && !deleted ? "הנוסח הנוכחי" : timeAgo(r.at)}</span>
                </div>
                {r.note ? <p className="a-small">{isolateLatin(r.note, `n${i}`)}</p> : null}
                {deleted ? (
                  <s className="a-muted">
                    <SummaryView markdown={r.before} compact />
                  </s>
                ) : r.rev?.op === "add" ? (
                  <div className="ed-added">
                    <SummaryView markdown={r.after} compact />
                  </div>
                ) : (
                  <Change before={r.before} after={r.after} kind={r.kind} />
                )}
                {deleted && r.rev ? (
                  <button className="a-link" disabled={busy} onClick={() => void bringBack(r.rev!)}>
                    לשחזר את הפסקה
                  </button>
                ) : can ? (
                  <button
                    className="a-link"
                    onClick={() => setMode({ k: "edit", text: r.after, restoreOf: r.rev?.id ?? null, span, note: "שחזור של נוסח קודם" })}
                  >
                    לשחזר את הנוסח הזה
                  </button>
                ) : null}
              </li>
            );
          })}
          {original && original.rev?.op !== "add" && original.rev?.op !== "delete" ? (
            <li className="a-card flat dashed k-row original">
              <b className="a-small">הנוסח המקורי של הסיכום</b>
              <SummaryView markdown={original.before} compact />
              {block.kind && tidy(original.before) !== tidy(current) ? (
                <button
                  className="a-link"
                  onClick={() => setMode({ k: "edit", text: original.before, restoreOf: original.rev?.id ?? null, span, note: "חזרה לנוסח המקורי" })}
                >
                  לשחזר את הנוסח הזה
                </button>
              ) : null}
            </li>
          ) : null}
        </ol>
      ) : (
        <p className="a-small a-muted">עוד לא שינו את הפסקה הזו.</p>
      )}
    </div>
  );
}

/** study_free_edit with what the check found, and the page updated at once. */
async function save(lc: LectureCtx, section: Section, spot: Spot, op: FreeOp, chk: Extract<FreeCheck, { ok: true }>, o: FreeOpts & { note?: string; restoreOf?: string | null; check?: boolean; anchor?: number }) {
  const saved = await saveFreeEdit({
    lectureId: lc.lecture.id,
    part: spot.part,
    anchor: o.anchor ?? spot.anchor,
    op,
    before: chk.before,
    after: chk.after,
    baseRev: section.rev ?? 0,
    baseGen: section.gen ?? 0,
    occurrence: chk.occurrence,
    note: o.note,
    where: o.where,
    restoreOf: o.restoreOf ?? null,
    check: o.check,
    span: o.span,
  });
  lc.patchSection({ idx: spot.part, markdown: chk.md, rev: saved.rev });
  return saved;
}

/** A deletion undone: the block back where it stood (before the block that
 *  followed it, or after the part's last block), with what was on it. */
async function restoreDeleted(lc: LectureCtx, part: number, r: Pick<Revision, "id" | "anchor" | "before_text">, md: string, section: Section) {
  const n = blockSources(md).length;
  const atEnd = r.anchor >= n;
  const anchor = atEnd ? n - 1 : r.anchor;
  const where = atEnd ? "after" : "before";
  const chk = checkFreeEdit(md, anchor, "add", r.before_text, { where, back: true });
  if (!chk.ok) throw new Error(chk.why);
  await save(lc, section, { part, anchor, quote: "" }, "add", chk, { where, restoreOf: r.id, back: true });
}

/** Where the block the editor opened on stands now: the same text, nearest its old place. */
function findAgain(md: string, text: string, anchor: number, span: number): number | null {
  const n = blockSources(md).length;
  let best: number | null = null;
  for (let a = 0; a + span <= n; a++) if (spanText(md, a, span) === text && (best === null || Math.abs(a - anchor) < Math.abs(best - anchor))) best = a;
  return best;
}

/** A change: a word diff when it is one block for one, else the old text struck and the new one rendered
 *  (a paragraph that became a paragraph and a list reads as a list, not as Markdown). */
function Change({ before, after, kind }: { before: string; after: string; kind: string }) {
  const many = (t: string) => (segmentShape(t)?.length ?? 1) > 1;
  if (FIXED_KINDS.has(kind as BlockKind) || !(many(before) || many(after))) return <Diff before={before} after={after} kind={kind} />;
  return (
    <div className="a-stack ed-change">
      {before ? (
        <s className="a-muted ed-gone">
          <SummaryView markdown={before} compact />
        </s>
      ) : null}
      <div className="ed-added">
        <SummaryView markdown={after} compact />
      </div>
    </div>
  );
}

type Start = { md: string; rev: number; gen: number; anchor: number; text: string };

/** The editor: free text with a toolbar and a live preview, or a heading's
 *  words, a caption, a table cell by cell (the kinds that keep their shape). */
function FreeEditor({
  lc,
  section,
  spot,
  block,
  md,
  op,
  initial,
  held,
  rows,
  onDone,
}: {
  lc: LectureCtx;
  section: Section;
  spot: Spot;
  block: Block;
  md: string;
  op: "edit" | "add";
  initial: { text?: string; restoreOf?: string | null; span?: number; note?: string };
  held: string;
  rows: Row[];
  onDone: () => void;
}) {
  const span = op === "edit" ? (initial.span ?? 1) : 1;
  const was = spanText(md, spot.anchor, span) ?? block.text;
  const start = useRef<Start>({ md, rev: section.rev ?? 0, gen: section.gen ?? 0, anchor: spot.anchor, text: was });
  const fixed = op === "edit" && span === 1 && block.kind !== null && FIXED_KINDS.has(block.kind);
  const startText = op === "add" ? "" : (initial.text ?? was);
  const parts = fixed && block.kind !== "table" ? editableParts({ kind: block.kind, text: startText }) : null;
  const table = fixed && block.kind === "table" ? tableCells(startText) : null;
  const [text, setText] = useState(fixed ? (parts?.body ?? "") : startText);
  const [cells, setCells] = useState(table?.cells ?? []);
  const [note, setNote] = useState(initial.note ?? "");
  const [check, setCheck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState<null | { theirs: string; who: string }>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const one = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const f = field.current;
    if (f) {
      f.focus({ preventScroll: true });
      f.setSelectionRange(f.value.length, f.value.length);
    } else one.current?.focus({ preventScroll: true });
  }, []);

  // "בעריכה אצל {שם}" for everyone else while this editor is open.
  useEffect(() => {
    const go = () => void holdBlock(lc.lecture.id, spot.part, spot.anchor).catch(() => undefined);
    go();
    const t = setInterval(go, HOLD_RENEW_MS);
    return () => {
      clearInterval(t);
      void holdBlock(lc.lecture.id, spot.part, spot.anchor, false).catch(() => undefined);
    };
  }, [lc.lecture.id, spot.part, spot.anchor]);

  const after = fixed ? (table ? tableText({ cells, delimiter: table.delimiter }) : parts ? compose(parts, text) : startText) : fromEditor(text);
  const changed = op === "add" ? after.trim() !== "" : tidy(after) !== tidy(was);
  const lostTags = useMemo(() => {
    if (op !== "edit") return [];
    const tags = (was.match(TAG) ?? []).map((t) => t.replace(/\s+/g, " "));
    const now = after.replace(/\s+/g, " ");
    return [...new Set(tags)].filter((t) => !now.includes(t));
  }, [op, was, after]);
  const opts: FreeOpts = op === "add" ? { where: "after" } : { span };
  const check0 = useMemo(() => (changed ? checkFreeEdit(start.current.md, start.current.anchor, op, after, opts) : null), [changed, after, op, span]); // eslint-disable-line react-hooks/exhaustive-deps
  const nowText = spanText(tidy(section.markdown), spot.anchor, span);
  const movedUnder = nowText !== null && nowText !== start.current.text && conflict === null;

  const submit = async (overTheirs = false, tries = 0): Promise<void> => {
    setBusy(true);
    setError("");
    try {
      let base = start.current;
      if (overTheirs) {
        const fresh = (await getSections(lc.lecture.id)).find((s) => s.idx === spot.part);
        if (!fresh) throw new Error("part not found");
        const fmd = tidy(fresh.markdown);
        base = { md: fmd, rev: fresh.rev ?? 0, gen: fresh.gen ?? 0, anchor: base.anchor, text: spanText(fmd, base.anchor, 1) ?? "" };
        start.current = base;
      }
      const chk = checkFreeEdit(base.md, base.anchor, op, after, overTheirs ? (op === "add" ? opts : {}) : opts);
      if (!chk.ok) return setError(words(chk.why));
      const saved = await save(lc, { ...section, rev: base.rev, gen: base.gen }, { ...spot, anchor: base.anchor }, op, chk, {
        ...(overTheirs && op === "edit" ? {} : opts),
        note: note.trim(),
        restoreOf: overTheirs ? null : initial.restoreOf,
        check: op === "edit" && check,
        anchor: base.anchor,
      });
      const undo =
        op === "edit"
          ? { label: "ביטול", run: () => void undoEdit(lc, spot.part, saved.anchor, saved.blocks, chk.before, after, saved.revision_id) }
          : saved.blocks === 1
            ? { label: "ביטול", run: () => void undoAdd(lc, spot.part, saved.anchor, chk.after) }
            : undefined;
      lc.ctx.say(op === "add" ? "נוסף לסיכום של כל הקבוצה." : "נשמר לכל הקבוצה.", undo);
      onDone();
    } catch (e) {
      if (codeOf(e) !== "edit conflict") return setError(words(e));
      // Another save came first. The paragraph unchanged: save again on the new version by itself.
      const fresh = (await getSections(lc.lecture.id).catch(() => [] as Section[])).find((s) => s.idx === spot.part);
      if (!fresh) return setError(words(e));
      lc.patchSection(fresh);
      const fmd = tidy(fresh.markdown);
      const again = findAgain(fmd, start.current.text, start.current.anchor, op === "edit" ? span : 1);
      if (again !== null && tries < 2) {
        start.current = { md: fmd, rev: fresh.rev ?? 0, gen: fresh.gen ?? 0, anchor: again, text: start.current.text };
        return submit(false, tries + 1);
      }
      const theirs = spanText(fmd, start.current.anchor, 1) ?? "";
      // Who saved in between: the newest save on this part since the editor opened
      // (read now, since the live update may still be on its way).
      const since = (await listRevisions(lc.lecture.id).catch(() => [] as Revision[])).filter((r) => r.part_idx === spot.part && r.rev > start.current.rev);
      const who = since[since.length - 1]?.author_id ?? rows.find((r) => r.rev || r.edit)?.who;
      setConflict({ theirs, who: who ? lc.ctx.nameOf(who) || "" : "" });
    } finally {
      setBusy(false);
    }
  };

  if (conflict)
    return (
      <div className="a-stack k-edit ed-conflict" role="group" aria-label="נשמר בינתיים נוסח אחר">
        <p className="a-callout warn">{conflict.who ? `נשמר בינתיים נוסח אחר, של ${conflict.who}.` : "נשמר בינתיים נוסח אחר."}</p>
        <p className="a-small a-muted">הנוסח שנשמר:</p>
        <div className="a-card flat">
          <SummaryView markdown={conflict.theirs} compact />
        </div>
        <p className="a-small a-muted">הנוסח שלך:</p>
        <div className="a-card flat k-mine">
          <SummaryView markdown={after} compact />
        </div>
        <p className="a-small a-muted">הנוסח שנשמר יישאר בהיסטוריה בכל מקרה.</p>
        {error ? (
          <p className="a-error a-small" role="alert">
            {error}
          </p>
        ) : null}
        <div className="a-row sheet-actions">
          <button className="a-btn primary" disabled={busy} onClick={() => void submit(true)}>
            {busy ? "שומרים…" : op === "add" ? "להוסיף בכל זאת" : "להחיל את שלי מעליו"}
          </button>
          <button className="a-btn ghost" onClick={onDone}>
            לוותר על השינוי שלי
          </button>
        </div>
      </div>
    );

  const sel = () => ({ text, start: field.current?.selectionStart ?? text.length, end: field.current?.selectionEnd ?? text.length });
  const apply = (s: { text: string; start: number; end: number }) => {
    setText(s.text);
    requestAnimationFrame(() => {
      field.current?.focus({ preventScroll: true });
      field.current?.setSelectionRange(s.start, s.end);
    });
  };
  const boxLabel = block.kind === "box" ? /\*\*([^*\n]{1,60}):\*\*/.exec(was)?.[1] : undefined;
  return (
    <div className="a-stack k-edit ed-editor">
      <div className="a-row between">
        <b>{op === "add" ? "פסקה חדשה אחרי זו" : initial.restoreOf || initial.text ? "שחזור נוסח" : "עריכה"}</b>
        <span className="a-small a-muted">נשמר מיד לכל הקבוצה</span>
      </div>
      {held ? (
        <p className="a-callout warn a-small" role="status">
          {`בעריכה אצל ${held} עכשיו. אם נוסח אחר יישמר קודם, יוצגו שני הנוסחים.`}
        </p>
      ) : null}
      {movedUnder ? (
        <p className="a-callout warn a-small" role="status">
          הפסקה השתנתה עכשיו אצל מישהו מהקבוצה. בשמירה יוצגו שני הנוסחים.
        </p>
      ) : null}
      {fixed && table ? (
        <div className="a-stack k-table-edit">
          <p className="a-small a-muted">בטבלה משנים תאים. שורות ועמודות נשארות כמו שהן.</p>
          {cells.map((row, r) => (
            <fieldset key={r} className="a-card flat a-stack k-cells">
              <legend className="a-small">{r === 0 ? "כותרות" : `שורה ${r}`}</legend>
              {row.map((cell, k) => (
                <label key={k} className="a-field">
                  <span>
                    <bdi>{r === 0 ? `עמודה ${k + 1}` : cells[0][k] || `עמודה ${k + 1}`}</bdi>
                  </span>
                  <input
                    className="a-input"
                    dir="auto"
                    value={cell}
                    ref={r === 1 && k === 0 ? one : undefined}
                    onChange={(e) => setCells((all) => all.map((x, i) => (i === r ? x.map((y, j) => (j === k ? e.target.value : y)) : x)))}
                  />
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      ) : fixed ? (
        <label className="a-field">
          <span>{block.kind === "heading" ? "הכותרת" : "הכיתוב"}</span>
          <input ref={one} className="a-input" dir="rtl" lang="he" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      ) : (
        <>
          <div className="a-row ed-tools" role="toolbar" aria-label="עיצוב">
            <button type="button" className="a-chip ed-tool" aria-label="מודגש" onMouseDown={(e) => e.preventDefault()} onClick={() => apply(toolBold(sel()))}>
              <b>B</b>
            </button>
            <button type="button" className="a-chip ed-tool" onMouseDown={(e) => e.preventDefault()} onClick={() => apply(toolLines(sel(), "bullet"))}>
              • רשימה
            </button>
            <button type="button" className="a-chip ed-tool" onMouseDown={(e) => e.preventDefault()} onClick={() => apply(toolLines(sel(), "number"))}>
              1. ממוספרת
            </button>
            <button type="button" className="a-chip ed-tool" onMouseDown={(e) => e.preventDefault()} onClick={() => apply(toolLines(sel(), "box"))}>
              הרחבה
            </button>
          </div>
          <label className="a-field">
            <span>{op === "add" ? "הטקסט החדש" : boxLabel ? `הנוסח · ${boxLabel}` : "הנוסח"}</span>
            <textarea
              ref={field}
              className="a-input ed-text"
              dir="rtl"
              lang="he"
              rows={Math.min(10, Math.max(4, text.split("\n").length + 1))}
              value={text}
              placeholder={op === "add" ? "כל שורה היא פסקה. אפשר גם רשימה ותיבת הרחבה מהכפתורים." : undefined}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <p className="a-small a-muted">כל שורה היא פסקה. טקסט בין ** ** מודגש; את תגית השקף, למשל [ש׳ 12], כדאי להשאיר.</p>
        </>
      )}
      {lostTags.map((t) => (
        <div key={t} className="a-callout warn a-row between" role="status">
          <span className="a-small">{`תגית השקף ${t.replace(/^\[ש['׳]\s?/, "ש׳ ").replace(/\]$/, "")} נמחקה.`}</span>
          {!fixed ? (
            <button className="a-link" onClick={() => setText((b) => `${b.trimEnd()} ${t}`)}>
              להחזיר
            </button>
          ) : null}
        </div>
      ))}
      {changed ? (
        <div className="a-card flat k-preview" aria-label="תצוגה מקדימה">
          <span className="a-small a-muted">כך זה ייראה</span>
          {op === "edit" ? <Change before={was} after={after} kind={fixed ? (block.kind ?? "paragraph") : "paragraph"} /> : <SummaryView markdown={after} compact />}
        </div>
      ) : null}
      {check0 && !check0.ok ? (
        <p className="a-small ed-why" role="status">
          {words(check0.why)}
        </p>
      ) : null}
      <label className="a-field">
        <span>מה שיניתי (לא חובה)</span>
        <input className="a-input" dir="auto" maxLength={300} value={note} placeholder="למשל: המינון מהשקף" onChange={(e) => setNote(e.target.value)} />
      </label>
      {op === "edit" && CHECKS ? (
        <label className="a-choice">
          <input type="checkbox" checked={check} onChange={(e) => setCheck(e.target.checked)} />
          <span>השאלות והכרטיסים על הפסקה צריכים בדיקה</span>
        </label>
      ) : null}
      {error ? (
        <p className="a-error a-small" role="alert">
          {error}
        </p>
      ) : null}
      <div className="a-row sheet-actions">
        <button className="a-btn primary wide" disabled={busy || !changed || Boolean(check0 && !check0.ok)} onClick={() => void submit()}>
          {busy ? "שומרים…" : "לשמור"}
        </button>
        <button className="a-btn ghost" onClick={onDone}>
          ביטול
        </button>
      </div>
    </div>
  );
}

/** "ביטול" in the toast after an edit: the text before it back, over the blocks it wrote. */
async function undoEdit(lc: LectureCtx, part: number, anchor: number, blocks: number, before: string, after: string, revisionId: string) {
  try {
    const s = (await getSections(lc.lecture.id)).find((x) => x.idx === part);
    if (!s) throw new Error("part not found");
    const md = tidy(s.markdown);
    const chk = checkFreeEdit(md, anchor, "edit", before, { span: blocks });
    if (!chk.ok || chk.before !== tidy(after)) throw new Error("edit conflict");
    await save(lc, s, { part, anchor, quote: "" }, "edit", chk, { span: blocks, restoreOf: revisionId, note: "ביטול" });
    lc.ctx.say("השינוי בוטל.");
  } catch (e) {
    lc.ctx.say(codeOf(e) === "edit conflict" ? "הפסקה השתנתה בינתיים. אפשר לשחזר מההיסטוריה שלה." : words(e));
  }
}

/** "ביטול" after an addition of one block: the block deleted (it stays in the history). */
async function undoAdd(lc: LectureCtx, part: number, anchor: number, text: string) {
  try {
    const s = (await getSections(lc.lecture.id)).find((x) => x.idx === part);
    if (!s) throw new Error("part not found");
    const md = tidy(s.markdown);
    const chk = checkFreeEdit(md, anchor, "delete", "");
    if (!chk.ok || chk.before !== text) throw new Error("edit conflict");
    await save(lc, s, { part, anchor, quote: "" }, "delete", chk, { note: "ביטול" });
    lc.ctx.say("התוספת בוטלה.");
  } catch (e) {
    lc.ctx.say(codeOf(e) === "edit conflict" ? "הפסקה השתנתה בינתיים. אפשר למחוק אותה מהגיליון שלה." : words(e));
  }
}
