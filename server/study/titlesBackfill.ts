import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getDeadline, waitUntil } from "@vercel/functions"; // 3.10.5, pinned
import { z } from "zod/v4";
import { namesFrom } from "../../shared/study/titles.js";
import { costUsd, estimateUsd, reserve, settle, type UsageLike } from "./budget.js";
import { claudeFields } from "./claude.js";
import { TITLES_SYSTEM, titlesRequest, type TitleLecture } from "./prompts/titles.js";
import { modelFor } from "./routes.js";
import { anthropic, assertSchema, errorText, HttpError, json, serverClient, serverKey } from "./study.js";

/* ── The backfill of lectures' names (section TL, docs/study/titles.md) ──
 *
 * A new lecture is named by its outline's call (writer.ts). The lectures
 * already there are named once, cheaply, without reading their files again:
 * the owner turns on the switch titles_backfill and runs
 * study_private.titles_kick(); pg_net posts {titles: true} to work.ts, which
 * calls titlesStep. Each step claims one group's batch (at most BATCH
 * lectures, oldest first, each claimed for good: study_titles_claim, with
 * the key alone), reserves one call through the group's budget (kind
 * "titles"; a refusal gives the batch back and stops, so a later kick names
 * it), answers 202 and, in waitUntil, asks the model for every lecture's
 * names from what is stored of it (the title, the file's name, the course,
 * the parts' headings, the first slides' text), saves each through
 * study_lecture_auto_title (the title only while it is still the file's, the
 * Hebrew line only while there is none) and, when more are left, kicks the
 * next batch (study_titles_next). A call that fails saves the file's own
 * titles, cleaned (no line). When none is left the claim turns the switch
 * off. Nothing here runs on a deploy or by itself. */

/** Lectures named in one call. */
export const BATCH = 8;
/** The answer's tokens: about 100 a lecture, with room. */
const TITLES_TOKENS = 2_000;
/** One step's call stops after this long (the invocation has 300 s). */
const STOP_MS = 120_000;

export type TitleClaim = {
  group_id: string;
  more: boolean;
  lectures: Array<TitleLecture & { id: string; title_source?: string }>;
};
export type TitlesAnswer = { claimed: false; skipped?: string } | { claimed: true; lectures: number };

const Names = z.object({
  lectures: z.array(z.object({ n: z.number().int(), title: z.string(), subtitle: z.string() })),
});

const rpcFailure = (error: { message?: string }) => new HttpError(error.message === "forbidden" ? 403 : 500, error.message || "rpc");

/** The batch goes back unnamed (nothing was asked of the model). */
async function release(sb: SupabaseClient, key: string, ids: string[]): Promise<void> {
  const { error } = await sb.rpc("study_titles_release", { p_ids: ids, p_key: key });
  if (error) console.error(`study titles: release failed: ${error.message}`);
}

/** One step of the backfill (work.ts's {"titles": true}); the key was checked by work.ts. */
export async function titlesStep(started = Date.now()): Promise<Response> {
  const sb = serverClient();
  const key = serverKey();
  let claim: TitleClaim | null;
  try {
    await assertSchema(sb, "titles"); // section TL: an older database claims nothing
    const { data, error } = await sb.rpc("study_titles_claim", { p_limit: BATCH, p_key: key });
    if (error) throw rpcFailure(error);
    claim = (data ?? null) as TitleClaim | null;
  } catch (e) {
    return json(e instanceof HttpError && (e.status === 503 || e.status === 403) ? e.status : 500, { error: errorText(e) });
  }
  if (!claim || !Array.isArray(claim.lectures) || !claim.lectures.length) return json(200, { claimed: false } satisfies TitlesAnswer);

  const c = claim;
  const ids = c.lectures.map((l) => l.id);
  const model = await modelFor(sb, c.group_id, "outline");
  const request = titlesRequest(c.lectures);
  const format = zodOutputFormat(Names);
  let reserved: number;
  try {
    reserved = await reserve(sb, {
      groupId: c.group_id,
      kind: "titles",
      ref: "backfill",
      estimateUsd: estimateUsd(model, TITLES_SYSTEM.length + request.length + JSON.stringify(format.schema).length, TITLES_TOKENS),
    });
  } catch (e) {
    // The cap (402), the kind's switch (403 off), or the database: the batch
    // goes back and the backfill stops until the next kick.
    await release(sb, key, ids);
    const code = errorText(e);
    if (e instanceof HttpError && e.status < 500) {
      console.info(`study titles ${c.group_id}: paused (${code})`);
      return json(200, { claimed: false, skipped: code } satisfies TitlesAnswer);
    }
    return json(500, { error: code });
  }

  const deadline = getDeadline()?.getTime() ?? started + 300_000;
  const stopAt = Math.min(deadline - 25_000, started + STOP_MS);
  waitUntil(
    nameBatch({ sb, key, claim: c, model, request, reserved, stopAt }).then(
      (r) => console.info(`study titles ${c.group_id}: ${r.named}/${ids.length} named, $${r.costUsd.toFixed(4)}${c.more ? ", more left" : ""}`),
      (e) => console.error(`study titles ${c.group_id}: ${errorText(e)}`),
    ),
  );
  return json(202, { claimed: true, lectures: ids.length } satisfies TitlesAnswer);
}

/** The call for a claimed batch, its settle, each lecture's names saved,
 *  then the next kick when more are left. Throws only if a save's RPC
 *  cannot be reached at all. */
export async function nameBatch(o: {
  sb: SupabaseClient;
  key: string;
  claim: TitleClaim;
  model: string;
  request: string;
  reserved: number;
  stopAt: number;
}): Promise<{ named: number; costUsd: number }> {
  let answers: Array<{ n: number; title: string; subtitle: string }> = [];
  let cost = 0;
  try {
    const f = claudeFields(o.model, TITLES_TOKENS, "low");
    const format = zodOutputFormat(Names);
    const res = await anthropic().messages.parse(
      {
        model: f.model,
        max_tokens: f.max_tokens,
        system: TITLES_SYSTEM,
        output_config: f.effort ? { effort: f.effort, format } : { format },
        messages: [{ role: "user", content: o.request }],
      },
      { signal: AbortSignal.timeout(Math.max(5_000, o.stopAt - Date.now())) },
    );
    cost = costUsd(res.usage as UsageLike, res.model);
    await settle(o.sb, o.reserved, { model: res.model, usage: res.usage as UsageLike });
    if (res.stop_reason !== "refusal" && res.parsed_output) answers = res.parsed_output.lectures;
  } catch (e) {
    // The reservation keeps its estimate; the lectures get their file's titles, cleaned.
    console.error(`study titles ${o.claim.group_id}: the call failed (${errorText(e)})`);
  }
  let named = 0;
  for (const [i, l] of o.claim.lectures.entries()) {
    const n = namesFrom(
      answers.find((a) => a.n === i + 1),
      typeof l.title === "string" ? l.title : "",
    );
    if (!n.title && !n.subtitle) continue;
    const { error } = await o.sb.rpc("study_lecture_auto_title", {
      p_lecture: l.id,
      p_title: n.title,
      p_source: n.source,
      p_subtitle: n.subtitle,
      p_key: o.key,
    });
    if (error) console.error(`study titles ${l.id}: not saved (${error.message})`);
    else named += 1;
  }
  if (o.claim.more) {
    const { error } = await o.sb.rpc("study_titles_next", { p_key: o.key });
    if (error) console.error(`study titles: the next kick failed (${error.message})`);
  }
  return { named, costUsd: cost };
}
