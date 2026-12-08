import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { STYLE_HE, type Style } from "../../../shared/study/practice2";
import { mapChip, mapHead, SETS, slideWord } from "../lib/setsCopy";

/* ── "מפת הסט" and "השאלות" (practice sets; the approved prototype,
 * scratchpad set-ux) ──
 *
 * The map: a numbered square per question, grouped by the lecture's part,
 * each a button that opens the question's sheet. With a mouse (hover, fine
 * pointer) or the keyboard's focus a tooltip says its number, type, slide,
 * state and the start of its stem. The list: filter chips with counts, then
 * a row per question, every row a button that opens the sheet; a row that
 * waits for a decision has one action of its own beside it. Both screens
 * (the set being made, MakeProgress, and a ready set, SetPage) give the
 * places; the sheet itself loads lazily (SetSheet). */

export type PlaceTone = "ok" | "warn" | "bad" | "busy" | "plain" | "hard";
export type Place = {
  /** Stable across reloads: the slot's number on the making screen, the question's id on a ready set. */
  key: string;
  /** Its number in the set, from 1. */
  n: number;
  /** The square's look (a SlotState, or a ready set's right/wrong/none). */
  s: string;
  /** The badge on the square ("✓", "!", "?", "↻", …; "" for none). */
  badge: string;
  /** The ↻ turns (a question being rewritten), unless motion is reduced. */
  spin?: boolean;
  /** A ready set's "קשה לקבוצה" square. */
  hard?: boolean;
  /** The square's name for screen readers ("שאלה 4: בתור"). */
  label: string;
  /** The tooltip's and the sheet's state line. */
  tip: string;
  /** The row's pills. */
  status: Array<{ text: string; tone: PlaceTone }>;
  type: string | null;
  slide: number | null;
  /** The question's text, plain (null before it is written). */
  stem: string | null;
  /** The row's line when there is no question yet. */
  empty?: string;
  /** The filters it is under (besides "הכול"). */
  groups: string[];
  /** One action beside the row ("↻ לנסח מחדש", "✓ להשאיר"). */
  quick?: { label: string; run: () => void; disabled?: boolean } | null;
};
export type MapPart = { key: string; name: string; slides: string; places: Place[] };
/** A chip; `dot` is the tone of the small square before its name. */
export type Filter = { id: string; label: string; n: number; dot?: PlaceTone };

/** With a mouse: details on hover, the tap opens (the hint says which). */
export function useHover(): boolean {
  const [hover, setHover] = useState(() => {
    try {
      return matchMedia("(hover: hover) and (pointer: fine)").matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    let m: MediaQueryList;
    try {
      m = matchMedia("(hover: hover) and (pointer: fine)");
    } catch {
      return;
    }
    const on = () => setHover(m.matches);
    m.addEventListener?.("change", on);
    return () => m.removeEventListener?.("change", on);
  }, []);
  return hover;
}

/** A question's type in words ("מקרה קליני"; an older one by its kind). */
export const typeName = (style: string | null | undefined, kind?: string | null): string =>
  style && style in STYLE_HE ? STYLE_HE[style as Style] : kind === "case" ? STYLE_HE.case : "שאלה אמריקאית";

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).trimEnd()}…` : t);
/** A question's case and lead-in as one plain line (the list's and the tooltip's): no marks, no slide tags. */
export const plainStem = (vignette: string, question: string): string =>
  `${vignette} ${question}`
    .replace(/\[(?:ש['׳]|שקף)\s*[\d,\s-]+\]/g, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,:;?])/g, "$1")
    .trim();

/** The tooltip's head: "שאלה 4 · מקרה קליני · שקף 6" (the part when there is no slide). */
const tipHead = (p: Place, part: string) => mapHead(p.n, p.type, p.slide ? slideWord(p.slide) : part);

/** The map: the parts, each with its squares; one tooltip for them all. */
export function SetMap({
  parts,
  current,
  onOpen,
  legend,
  label,
}: {
  parts: MapPart[];
  /** The place the sheet shows now (outlined). */
  current: string | null;
  onOpen: (key: string) => void;
  legend?: ReactNode;
  label?: string;
}) {
  const hover = useHover();
  const tipId = useId();
  const headId = useId();
  const [tip, setTip] = useState<{ key: string; el: HTMLElement } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const place = tip ? parts.flatMap((p) => p.places.map((x) => ({ x, part: p.name }))).find((y) => y.x.key === tip.key) : undefined;

  // Above the square, inside the screen; below it when there is no room.
  useLayoutEffect(() => {
    if (!tip || !box.current) return setPos(null);
    const r = tip.el.getBoundingClientRect();
    const w = box.current.offsetWidth;
    const h = box.current.offsetHeight;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8));
    const top = r.top - h - 10 < 8 ? r.bottom + 10 : r.top - h - 10;
    setPos({ left, top });
  }, [tip?.key, tip?.el, place?.x.tip]);
  // A scroll or Escape hides it; so does a square that is gone.
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    const key = (e: KeyboardEvent) => e.key === "Escape" && hide();
    addEventListener("scroll", hide, { passive: true, capture: true });
    addEventListener("keydown", key);
    return () => {
      removeEventListener("scroll", hide, { capture: true } as EventListenerOptions);
      removeEventListener("keydown", key);
    };
  }, [tip]);
  useEffect(() => {
    if (tip && !place) setTip(null);
  }, [tip, place]);

  return (
    <section className="qs-map-wrap" aria-labelledby={headId}>
      <div className="a-sec qs-sec">
        <h2 id={headId}>{label ?? SETS.map.title}</h2>
        <span className="a-small a-muted">{hover ? SETS.map.hintHover : SETS.map.hintTap}</span>
      </div>
      <div className="qs-map" role="group" aria-labelledby={headId}>
        {parts.map((p) => (
          <div key={p.key} className="qs-part">
            <div className="qs-part-h a-small">
              <b dir="auto">{p.name}</b>
              {p.slides ? <span className="a-muted">{p.slides}</span> : null}
            </div>
            <div className="qs-tiles">
              {p.places.map((x) => (
                <button
                  key={x.key}
                  type="button"
                  className={`qs-tile${current === x.key ? " on" : ""}`}
                  data-s={x.s}
                  data-key={x.key}
                  aria-label={x.label}
                  aria-describedby={tip?.key === x.key && pos ? tipId : undefined}
                  onClick={() => {
                    setTip(null);
                    onOpen(x.key);
                  }}
                  onMouseEnter={(e) => hover && setTip({ key: x.key, el: e.currentTarget })}
                  onMouseLeave={() => setTip((t) => (t?.key === x.key ? null : t))}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible")) setTip({ key: x.key, el: e.currentTarget });
                  }}
                  onBlur={() => setTip((t) => (t?.key === x.key ? null : t))}
                >
                  {x.n}
                  {x.badge ? (
                    <span className="b" aria-hidden="true">
                      {x.spin ? <i>{x.badge}</i> : x.badge}
                    </span>
                  ) : null}
                  {x.hard ? <span className="hard" aria-hidden="true" /> : null}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {legend}
      {place ? (
        <div ref={box} id={tipId} role="tooltip" className={`qs-tip${pos ? " show" : ""}`} style={pos ? { left: pos.left, top: pos.top } : undefined}>
          <b>{tipHead(place.x, place.part)}</b>
          {place.x.stem ? (
            <span className="k" dir="auto">
              {clip(place.x.stem, 80)}
            </span>
          ) : null}
          <span>{place.x.tip}</span>
        </div>
      ) : null}
    </section>
  );
}

/** "השאלות": the chips, then a row per question (the filter's). */
export function SetList({
  places,
  filters,
  filter,
  onFilter,
  onOpen,
}: {
  places: Place[];
  filters: Filter[];
  filter: string;
  onFilter: (id: string) => void;
  /** The key tapped and the keys the list shows (the sheet moves through those). */
  onOpen: (key: string, keys: string[]) => void;
}) {
  const headId = useId();
  const shown = filter === "all" ? places : places.filter((p) => p.groups.includes(filter));
  const keys = shown.map((p) => p.key);
  return (
    <section className="qs-list-wrap" aria-labelledby={headId}>
      <div className="a-sec qs-sec">
        <h2 id={headId}>{SETS.map.list}</h2>
      </div>
      <div className="qs-chips" role="group" aria-label={SETS.map.filters}>
        {filters
          .filter((f) => f.id === "all" || f.n > 0 || f.id === filter)
          .map((f) => (
            <button key={f.id} type="button" className="a-chip qs-chip" data-f={f.id} aria-pressed={filter === f.id} onClick={() => onFilter(filter === f.id ? "all" : f.id)}>
              {f.dot ? <span className="dot" data-t={f.dot} aria-hidden="true" /> : null}
              {mapChip(f.label, f.n)}
            </button>
          ))}
      </div>
      <ul className="qs-rows" aria-labelledby={headId}>
        {shown.map((x) => (
          <li key={x.key} className="qs-row" data-key={x.key}>
            <button type="button" className="qs-row-q" onClick={() => onOpen(x.key, keys)}>
              <span className="qs-num" data-s={x.s} aria-hidden="true">
                {x.n}
              </span>
              <span className="qs-rq">
                <span className="sr-only">{`${mapHead(x.n)}. `}</span>
                <span className="qs-rq-top">
                  {x.type ? <span>{x.type}</span> : null}
                  {x.slide ? <span className="qs-stag">{slideWord(x.slide)}</span> : null}
                  {x.status.map((st, i) => (
                    <span key={i} className="qs-st" data-t={st.tone}>
                      {st.text}
                    </span>
                  ))}
                </span>
                <span className={`qs-rq-stem${x.stem ? "" : " a-muted"}`} dir="auto">
                  {x.stem ?? x.empty ?? ""}
                </span>
              </span>
              <span className="qs-chev" aria-hidden="true">
                ‹
              </span>
            </button>
            {x.quick ? (
              <div className="qs-quick">
                <button type="button" className="a-btn" disabled={x.quick.disabled} onClick={x.quick.run}>
                  {x.quick.label}
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
