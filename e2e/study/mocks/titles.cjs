// A lecture's names (section TL, docs/study/titles.md) on the shared mock:
//   rpc/study_lecture_rename  "לשנות שם", as the SQL: "not signed in", "lecture
//                    not found" (not the caller's group, or deleted), "forbidden"
//                    (neither the uploader nor the group's creator), "bad title"
//                    (empty, or over 200 characters); saves the name with its
//                    spaces tidied as title_source "member" and answers it. Each
//                    call is kept in db.titlesMock.renames; db.titlesMock.fail, when
//                    set, is the refusal the next call gets.
//   /api/study/outline  the server's names, before the base mock plans the
//                    outline: with db.titlesMock.names ({ title, subtitle }, which
//                    only titles.cjs sets, so every other script's outline is the
//                    base mock's alone) they are saved as study_lecture_auto_title
//                    saves them: the title only while it is the file's (the upload
//                    said "file", or, for a row inserted without a kind, its title
//                    is the file's name or the first slide's title: the SQL's
//                    title_guess), the Hebrew line only while there is none. The
//                    outline's refresh shows them.
// Synthetic names only (spec review FE-10).
const now = () => new Date().toISOString();

/** The SQL's title_guess: the upload's three fillings are the file's, anything else a member's. */
function kindOf(l) {
  if (l.title_source) return l.title_source;
  const t = String(l.title ?? "").trim();
  const file = String(l.source_name ?? "");
  const first = Array.isArray(l.slides) ? String(l.slides[0]?.title ?? "").trim() : "";
  return t && [file.replace(/\.(pptx|pdf)$/i, "").trim(), file.trim(), first].includes(t) ? "file" : "member";
}

module.exports = {
  kindOf,

  seed(db) {
    db.titlesMock = { renames: [], fail: null, names: null, named: [] };
  },

  async rest({ method, path, body, who, db, notify, json: answer, refuse: deny, check }) {
    if (method !== "POST" || path !== "/rest/v1/rpc/study_lecture_rename") return undefined;
    // A handled request returns something other than undefined (fulfil resolves to undefined).
    const json = async (b, s) => (await answer(b, s), true);
    const refuse = async (m, s) => (await deny(m, s), true);
    check.rpc("study_lecture_rename", body, `${method} ${path}`);
    const T = db.titlesMock;
    T.renames.push({ ...body, by: who?.id ?? null });
    if (!who) return refuse("not signed in");
    const l = db.lectures.find((x) => x.id === body.p_lecture);
    const member = db.members.some((m) => m.user_id === who.id && (!l || m.group_id === l.group_id));
    if (!l || l.deleted_at || !member) return refuse("lecture not found");
    if (T.fail) {
      const code = T.fail;
      T.fail = null;
      return refuse(code);
    }
    if (l.created_by !== who.id && db.group.created_by !== who.id) return refuse("forbidden");
    const t = String(body.p_title ?? "").replace(/\s+/g, " ").trim();
    if (t.length < 1 || t.length > 200) return refuse("bad title");
    Object.assign(l, { title: t, title_source: "member", updated_at: now() });
    notify("study_lectures", "UPDATE", l);
    return json(t);
  },

  async api(req, res, db, body) {
    const T = db.titlesMock;
    if (!T?.names || req.method !== "POST" || new URL(req.url, "http://x").pathname !== "/api/study/outline") return undefined;
    const l = db.lectures.find((x) => x.id === body?.lectureId && !x.deleted_at);
    if (!l) return undefined;
    const kind = kindOf(l);
    const before = l.title;
    if (!l.title_source) l.title_source = kind; // what the SQL's trigger gave it at the insert
    if (T.names.title && kind === "file") Object.assign(l, { title: T.names.title, title_source: "content" });
    if (T.names.subtitle && !l.subtitle) l.subtitle = T.names.subtitle;
    T.named.push({ id: l.id, kind, before, title: l.title, subtitle: l.subtitle ?? null });
    return undefined; // the base mock plans the outline
  },
};
