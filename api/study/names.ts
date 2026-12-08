/* POST /api/study/names  { code } or { code, name, lock?, device?, touch? }
 * GET  /api/study/names?manifest=<invite code>
 * Names, "בוחרים את השם" (server/study/names.ts; docs/study/names.md): the
 * group's names for its invite code, and a sign-in by name, a session for
 * that same member out, with no member token; and the manifest whose
 * home-screen app opens on the group's names. */

/// <reference path="../../server/study/env.d.ts" />
import { handleNames } from "../../server/study/names.js";

// Node.js runtime (see health.ts): one RPC, a sign-in and one more RPC.
export const config = { maxDuration: 10 };

export default { fetch: (req: Request) => handleNames(req) };
