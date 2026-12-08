/* POST /api/study/passkey  { step, response? }
 * Passkeys, "כניסה עם Face ID" (server/study/passkey.ts;
 * docs/study/passkey.md): saving one with the member's token, and signing
 * in with one, a session for that same member out, with no member token. */

/// <reference path="../../server/study/env.d.ts" />
import { handlePasskey } from "../../server/study/passkey.js";

// Node.js runtime (see health.ts): two or three RPCs, the WebAuthn check, a sign-in.
export const config = { maxDuration: 10 };

export default { fetch: (req: Request) => handlePasskey(req) };
