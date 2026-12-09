// Section SM on the shared mock (docs/study/summaries.md): versions of a
// summary in another length. Every script loads it; nothing changes until a
// member asks for a version, since db.versions starts empty.
//   rpc/study_version_start  as the SQL: "forbidden" (not signed in, no such
//                    lecture, not a member of its group), "lecture not found"
//                    (deleted), "bad style" (not a style key), "same style" (the
//                    key of the lecture's own style), "not ready" (no parts, or
//                    a part not ready), "bad figures" (not an object), "server
//                    off" (db.serverOn, writing.cjs's switch, is false), "too
//                    many versions" (3 others already). Adds a pending row for
//                    each part (created_by the caller), starts its failed parts
//                    over, and answers { style, parts, ready }. Each call is
//                    kept in db.versionsMock.starts; db.versionsMock.fail, when
//                    set, is the refusal the next call gets.
//   rpc/study_version_delete "forbidden" (not a member, or another member asked
//                    for it), "busy" (a part being written under a live lease);
//                    false when there is no such version. Kept in
//                    db.versionsMock.deletes.
// The script plays the server with write(), stop() and writing() below: the
// sheet and the reader look again every 8 seconds while a version is written.
// Synthetic text only (spec review FE-10): a version's part is the group's
// part, shortened or with a line added after each paragraph.
const now = () => new Date().toISOString();
const STYLE_KEY = /^(short|normal|long)(-nobox)?(-he)?(-exam)?$/;

/** The key of a lecture's style (the SQL's study_private.style_key; the default when there is none). */
function keyOf(style) {
  const s = style && typeof style === "object" ? style : {};
  const length = ["short", "normal", "long"].includes(s.length) ? s.length : "normal";
  return [length, s.boxes === false ? "nobox" : "", s.hebrew === true ? "he" : "", s.exam === true ? "exam" : ""].filter(Boolean).join("-");
}

/** A version's text of one part: the group's part in the version's length. */
function textOf(markdown, key) {
  const lines = String(markdown || "").split("\n");
  const prose = (l) => l.trim() && !/^(#|\||>|!\[|-{3,})/.test(l.trim());
  if (key.startsWith("short")) {
    let n = 0;
    return lines.filter((l) => !prose(l) || n++ % 2 === 0).join("\n");
  }
  if (key.startsWith("long"))
    return lines.flatMap((l) => (prose(l) && !/^([-*]|\d+[.)])\s/.test(l.trim()) ? [l, "", "בהרחבה: המנגנון צעד אחר צעד, עם הסיבה לכל שלב ועם מה שקורה כשהוא לא מתרחש."] : [l])).join("\n");
  return lines.join("\n");
}

const rowsOf = (db, lectureId, key) => db.versions.filter((v) => v.lecture_id === lectureId && v.style === key).sort((a, b) => a.idx - b.idx);

/** The server writes `n` more parts of a version (all of them by default):
 *  each becomes ready with its text; the part after them is being written. */
function write(db, lectureId, key, n = Infinity) {
  const rows = rowsOf(db, lectureId, key);
  for (const r of rows.filter((x) => x.status !== "ready").slice(0, n)) {
    const sec = db.sections.find((s) => s.lecture_id === lectureId && s.idx === r.idx);
    Object.assign(r, { status: "ready", markdown: textOf(sec?.markdown, key), error: null, lease_until: null, lease_id: null, retry_at: null, updated_at: now() });
  }
  const next = rows.find((x) => x.status === "pending");
  if (next && Number.isFinite(n)) writing(db, lectureId, key, next.idx);
}

/** A part is being written now, under a lease of five minutes. */
function writing(db, lectureId, key, idx) {
  const r = rowsOf(db, lectureId, key).find((x) => x.idx === idx);
  if (r) Object.assign(r, { status: "writing", attempts: r.attempts + 1, lease_until: new Date(Date.now() + 5 * 60_000).toISOString(), updated_at: now() });
}

/** A part failed for good (its fourth try). */
function stop(db, lectureId, key, idx) {
  const r = rowsOf(db, lectureId, key).find((x) => x.idx === idx);
  if (r) Object.assign(r, { status: "failed", attempts: 4, error: "the model's answer was cut", lease_until: null, retry_at: null, updated_at: now() });
}

module.exports = {
  keyOf,
  textOf,
  write,
  writing,
  stop,

  seed(db) {
    db.versions = [];
    db.versionsMock = { starts: [], deletes: [], fail: null };
  },

  async rest({ method, path, body, who, db, json: answer, refuse: deny, check }) {
    if (method !== "POST" || (path !== "/rest/v1/rpc/study_version_start" && path !== "/rest/v1/rpc/study_version_delete")) return undefined;
    // A handled request returns something other than undefined (fulfil resolves to undefined).
    const json = async (b, s) => (await answer(b, s), true);
    const refuse = async (m, s) => (await deny(m, s), true);
    const V = db.versionsMock;
    const fn = path.slice("/rest/v1/rpc/".length);
    check.rpc(fn, body, `${method} ${path}`);
    const l = db.lectures.find((x) => x.id === body?.p_lecture);
    const member = Boolean(who && l && db.members.some((m) => m.user_id === who.id && m.group_id === l.group_id));

    if (fn === "study_version_delete") {
      V.deletes.push({ ...body, by: who?.id ?? null });
      if (!member) return refuse("forbidden");
      const rows = rowsOf(db, l.id, body.p_style);
      if (!rows.length) return json(false);
      if (rows[0].created_by && rows[0].created_by !== who.id) return refuse("forbidden");
      if (rows.some((r) => r.status === "writing" && r.lease_until && Date.parse(r.lease_until) > Date.now())) return refuse("busy");
      db.versions = db.versions.filter((v) => !(v.lecture_id === l.id && v.style === body.p_style));
      return json(true);
    }

    V.starts.push({ ...body, by: who?.id ?? null });
    if (!member) return refuse("forbidden");
    if (l.deleted_at) return refuse("lecture not found");
    if (V.fail) {
      const code = V.fail;
      V.fail = null;
      return refuse(code);
    }
    const key = String(body.p_style ?? "");
    if (!STYLE_KEY.test(key)) return refuse("bad style");
    if (key === keyOf(l.style)) return refuse("same style");
    const parts = db.sections.filter((s) => s.lecture_id === l.id);
    if (!parts.length || parts.some((s) => s.status !== "ready")) return refuse("not ready");
    if (body.p_figures != null && (typeof body.p_figures !== "object" || Array.isArray(body.p_figures))) return refuse("bad figures");
    if (!db.serverOn) return refuse("server off");
    const others = new Set(db.versions.filter((v) => v.lecture_id === l.id).map((v) => v.style));
    if (!others.has(key) && others.size >= 3) return refuse("too many versions");
    const t = now();
    for (const s of parts)
      if (!db.versions.some((v) => v.lecture_id === l.id && v.style === key && v.idx === s.idx))
        db.versions.push({
          lecture_id: l.id, style: key, idx: s.idx, markdown: "", status: "pending", error: null, attempts: 0, lease_id: null, lease_until: null,
          retry_at: null, model: null, usage: null, created_by: who.id, created_at: t, updated_at: t,
        });
    // Asked again: the parts that failed start over now.
    for (const r of rowsOf(db, l.id, key).filter((x) => x.status === "failed")) Object.assign(r, { status: "pending", attempts: 0, error: null, retry_at: null, updated_at: t });
    const rows = rowsOf(db, l.id, key);
    return json({ style: key, parts: rows.length, ready: rows.filter((r) => r.status === "ready").length });
  },
};
