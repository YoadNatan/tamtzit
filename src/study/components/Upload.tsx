import { Suspense, useEffect, useMemo, useState } from "react";
import { createLecture, type Group, type Lecture } from "../lib/api";
import { BankAfterUpload } from "../features/bank";
import { UploadManyScreen } from "../features/courses";
import { afterUpload, uploadNote } from "../features/writing";
import type { Ctx } from "../features/types";
import { BackLink, Head, Loading, RouteLink } from "./Shell";
import { flags } from "../lib/flags";
import { guideMark } from "../lib/guideMark";
import { ReadError } from "../lib/pdf";
import { baseName, figuresOf, fileProblem, readDeck, type Parsed } from "../lib/readDeck";
import type { Route } from "../lib/route";
import { pickerDir } from "../lib/bidi";
import { cleanTitle } from "../../../shared/study/titles";
import { expectedSize, sizeLine } from "../../../shared/study/summarySize";
import { storedStyle, type SummaryLength } from "../../../shared/study/summaryStyle";
import { lastStyle, rememberStyle, slideCounts, stylesOn } from "../lib/versions";
import StylePicker from "./StylePicker";

/* ── Adding a lecture ──
 * The deck is read right here in the browser (nothing big leaves the phone
 * except shrunken pictures), then the slides and pictures are saved for the
 * group and the summary starts. W's slot words the saving line and queues the
 * server writer once the slides are saved; then B's slot opens the lecture
 * (§12.2.3). It asks nothing: Yoad's decision 2 of 17 Nov 2026 removed
 * "להכין גם שאלות וכרטיסיות?" (no question or card is written automatically;
 * the points to know are read after the summary, on the server).
 * With VITE_STUDY_TITLES the name it fills in is cleaned of the file's
 * leftovers (docs/study/titles.md), and the lecture says whether it was
 * typed: a name left as filled in is the server's to replace with the
 * topic's name once the outline is planned; a typed one stays.
 * With section SM in the database, "איך לכתוב את הסיכום" chooses the
 * summary's length and options (docs/study/summaries.md), with about how
 * long each length comes out for these slides; the choice is kept on the
 * lecture and remembered on this device for the next upload. */

type Props = {
  group: Group;
  courses: string[];
  ctx: Ctx;
  route?: Extract<Route, { v: "upload" }>;
};

/** The build, the file and the error, in one line a screenshot can carry. */
function readDetail(e: unknown, file: File | null): string {
  const build = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content.slice(0, 7) || "dev";
  const what = e instanceof ReadError ? e.message : e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  const mb = file ? ` · ${(file.size / 1048576).toFixed(1)} MB` : "";
  return `${build}${mb} · ${what}`.slice(0, 300);
}

const today = () => new Date().toISOString().slice(0, 10);

export default function Upload(p: Props) {
  // "העלאה של כמה קבצים" (sources.md, phase 1): its own screen, lazily (allowed() keeps it to the course pages' flag).
  if (p.route?.many)
    return (
      <Suspense fallback={<Loading />}>
        <UploadManyScreen ctx={p.ctx} courses={p.courses} courseId={p.route.c ?? null} />
      </Suspense>
    );
  return <UploadOne {...p} />;
}

function UploadOne({ group, courses, ctx }: Props) {
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [reading, setReading] = useState(false);
  const [title, setTitle] = useState("");
  /** The name the upload filled in: a title still equal to it is the file's, not typed. */
  const [filled, setFilled] = useState("");
  const [lecturer, setLecturer] = useState("");
  const [course, setCourse] = useState(courses[0] ?? "");
  const [date, setDate] = useState(today);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  /** Small print under a reading error: the build and where it failed, for a screenshot. */
  const [detail, setDetail] = useState("");
  const [saved, setSaved] = useState<Lecture | null>(null);
  /** Section SM is there: the summary's length and options can be chosen. */
  const [styles, setStyles] = useState(false);
  const [style, setStyle] = useState(lastStyle);
  useEffect(() => {
    let live = true;
    void stylesOn().then((on) => live && setStyles(on));
    return () => {
      live = false;
    };
  }, []);
  const counts = useMemo(() => (parsed ? slideCounts(parsed.slides, parsed.kind) : []), [parsed]);
  const sizeOf = (length: SummaryLength) => (counts.length ? sizeLine(expectedSize(counts, { ...style, length })) : null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setDetail("");
    setParsed(null);
    const problem = fileProblem(file);
    if (problem) return setError(problem);
    setReading(true);
    try {
      const deck = await readDeck(file);
      setParsed(deck);
      const named = (deck.kind === "pptx" && deck.slides[0]?.title) || baseName(file.name);
      const name = flags.titles ? cleanTitle(named) || named : named;
      setTitle(name);
      setFilled(name);
    } catch (e) {
      setError("לא הצלחנו לקרוא את הקובץ. אם הוא נפתח כרגיל במחשב, אפשר לייצא אותו ל-PDF ולנסות שוב.");
      setDetail(readDetail(e, file));
    } finally {
      setReading(false);
    }
  };

  const start = async () => {
    if (!parsed) return;
    setError("");
    setDetail("");
    setProgress({ done: 0, total: parsed.slides.length });
    try {
      const figures = figuresOf(parsed);
      const { id, lecture, figurePaths } = await createLecture(
        {
          groupId: group.id,
          title,
          lecturer,
          course,
          date,
          sourceName: parsed.name,
          kind: parsed.kind,
          slides: parsed.slides,
          figures,
          titleSource: title.trim() === filled.trim() ? "file" : "member",
          style: styles ? storedStyle(style) : undefined,
        },
        (done, total) => setProgress({ done, total }),
      );
      if (styles) rememberStyle(style);
      guideMark("upload"); // the guide's first step "להעלות הרצאה ראשונה" (nothing without VITE_STUDY_GUIDE)
      await afterUpload(lecture, figurePaths).catch(() => undefined);
      setSaved({ ...lecture, id });
    } catch (e) {
      setProgress(null);
      setError("השמירה נכשלה באמצע. כדאי לבדוק את החיבור ולנסות שוב.");
      setDetail(readDetail(e, null));
    }
  };

  const textCount = parsed ? parsed.slides.reduce((n, s) => n + s.lines.join(" ").length, 0) : 0;

  return (
    <main className="upload">
      <Head back={<BackLink go={ctx.go} fallback={{ v: "library" }} disabled={!!progress} />} title="הרצאה חדשה" />

      <label className={`a-card dashed drop${parsed ? " has-file" : ""}`}>
        <input
          type="file"
          accept=".pptx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
          onChange={(e) => void pick(e.target.files?.[0])}
          disabled={reading || !!progress}
        />
        {reading ? (
          <span>קוראים את המצגת, כולל השקפים שדילגו עליהם בהרצאה…</span>
        ) : parsed ? (
          <span>
            <strong dir="auto">{parsed.name}</strong>
            <br />
            {parsed.slides.length} שקפים
            {parsed.kind === "pptx" ? `, ${parsed.slides.reduce((n, s) => n + s.images.length, 0)} תמונות` : ""}
            {textCount < 50 * parsed.slides.length && parsed.kind === "pdf"
              ? " · כמעט בלי טקסט, הסיכום ייעזר בתמונות העמודים"
              : ""}
          </span>
        ) : (
          <span>
            <strong>בחירת קובץ</strong>
            <br />
            מצגת PowerPoint ‏(<bdi dir="ltr">.pptx</bdi>) או PDF
          </span>
        )}
      </label>
      {flags.courses && !parsed && !reading ? (
        <p className="a-small up-many">
          <RouteLink to={{ v: "upload", many: true }} go={ctx.go} className="a-link">
            העלאה של כמה קבצים
          </RouteLink>
        </p>
      ) : null}
      {saved ? (
        // The finished form is replaced in history: Back from the lecture goes where Upload came from.
        <BankAfterUpload ctx={ctx} lecture={saved} onDone={() => ctx.go({ v: "lecture", l: saved.id }, { replace: true })} />
      ) : null}

      {parsed ? (
        <div className="a-stack upload-form">
          <label className="a-field">
            <span>שם ההרצאה</span>
            <input
              className="a-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              dir="auto"
              maxLength={200}
              aria-describedby={flags.titles ? "up-title-hint" : undefined}
            />
            {flags.titles ? (
              <small id="up-title-hint">
                {title.trim() === filled.trim() ? "כשהסיכום יהיה מוכן, השם יתעדכן לפי התוכן של ההרצאה." : "השם שכתבת יישאר כמו שהוא."}
              </small>
            ) : null}
          </label>
          <label className="a-field">
            <span>מרצה</span>
            <input className="a-input" value={lecturer} onChange={(e) => setLecturer(e.target.value)} dir="auto" maxLength={120} placeholder="למשל: ד״ר כהן" />
          </label>
          <label className="a-field">
            <span>קורס או בלוק</span>
            <input
              className="a-input"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              list="study-courses"
              dir="auto"
              maxLength={120}
              placeholder="למשל: פתוגן-מאכסן"
            />
            <datalist id="study-courses">
              {courses.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="a-field">
            <span>תאריך ההרצאה</span>
            <input className="a-input" type="date" dir={pickerDir()} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          {styles ? <StylePicker value={style} onChange={setStyle} sizeOf={sizeOf} disabled={!!progress} /> : null}
        </div>
      ) : null}

      {error ? (
        <p className="a-error" role="alert">
          {error}
        </p>
      ) : null}
      {error && detail ? (
        <p className="a-small a-muted upload-detail" dir="ltr">
          {detail}
        </p>
      ) : null}

      {progress ? (
        <div className="a-stack upload-progress" role="status">
          <div className="a-bar">
            <i style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }} />
          </div>
          <span className="a-small a-muted">{uploadNote(progress.done, progress.total)}</span>
        </div>
      ) : parsed ? (
        <div className="ph-foot">
          <button className="a-btn primary wide" onClick={() => void start()} disabled={!title.trim()}>
            יצירת סיכום
          </button>
        </div>
      ) : null}
    </main>
  );
}
