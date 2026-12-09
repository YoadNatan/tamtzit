import { reserve, settle } from "../../server/study/budget.js";
import { figurePrefix, MAX_HTML_BYTES, renderPdf } from "../../server/study/pdf.js";
import { assertSchema, errorText, HttpError, json, loadLecture, memberClient, readBody, supabaseUrl } from "../../server/study/study.js";

/* POST /api/study/pdf  { lectureId, html }   (spec §4.5; docs/study/pdf.md)
 * The share sheet's "קובץ PDF": html is the print layout (.print-doc, at most
 * 600,000 bytes), rendered in Chromium (server/study/pdf.ts) as an A4 PDF
 * with page numbers and the table of contents' numbers. The answer is the
 * file, streamed, with x-file-name (the lecture's title, URI-encoded, ".pdf")
 * and x-pages; an error is JSON { error }:
 *   400 "bad request" / "too long", 401, 404 "lecture not found",
 *   429 "daily_limit" (10 a member a day: a $0 "pdf" row in the ledger),
 *   500 "pdf" (Chromium failed), 503 "pdf" (another PDF took the instance
 *   too long) or "schema". */

// Node.js runtime (see health.ts); Chromium starts, renders and prints within a minute.
export const config = { maxDuration: 60 };

/** How long a request may wait for the instance's renderer. */
const WAIT_MS = 20_000;

async function handler(req: Request): Promise<Response> {
  try {
    const { lectureId, html } = await readBody<{ lectureId?: unknown; html?: unknown }>(req);
    if (typeof lectureId !== "string" || !lectureId || typeof html !== "string" || !html) throw new HttpError(400, "bad request");
    const { sb } = await memberClient(req);
    await assertSchema(sb);
    const lecture = await loadLecture(sb, lectureId); // 404 for another group's lecture or a deleted one
    if (new TextEncoder().encode(html).length > MAX_HTML_BYTES) throw new HttpError(400, "too long");
    const id = await reserve(sb, { groupId: lecture.group_id, lectureId, kind: "pdf", ref: lectureId, estimateUsd: 0 });
    let out;
    try {
      out = await renderPdf(html, { title: lecture.title ?? "", imgPrefix: figurePrefix(supabaseUrl(), lecture.group_id), waitMs: WAIT_MS });
    } catch (e) {
      if (e instanceof HttpError) throw e;
      console.error(`pdf ${lectureId}: ${e instanceof Error ? e.message : String(e)}`);
      throw new HttpError(500, "pdf");
    } finally {
      await settle(sb, id, { model: "pdf", usage: null, cost: 0 });
    }
    const bytes = out.pdf;
    const name = `${(lecture.title ?? "").trim() || "סיכום"}.pdf`;
    // Streamed: a PDF with many pictures may pass the 4.5 MB of a buffered answer.
    let at = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        if (at >= bytes.length) return c.close();
        c.enqueue(bytes.subarray(at, at + 65_536));
        at += 65_536;
      },
    });
    return new Response(body, {
      headers: {
        "content-type": "application/pdf",
        "x-file-name": encodeURIComponent(name),
        "x-pages": String(out.pages),
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return json(e instanceof HttpError ? e.status : 500, { error: errorText(e) });
  }
}

export default { fetch: handler };
