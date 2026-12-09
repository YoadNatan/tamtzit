import { namesOn } from "../features/names";
import { groupCode } from "./api";
import { dropHand, handWanted, pointManifest, writeHand } from "./iconHand";
import { envNow } from "./install";
import { deviceId } from "./names";
import { standalone } from "./personalCode";

/* ── The icon's hand, kept as the member here stands (iconHand.ts) ──
 * Loaded by features/names.tsx's useIconHand only where there is something
 * to do: a hand in this browser's cookies, or a member signed in to a
 * browser on an iPhone, iPad or Mac (the entry chunk carries none of it).
 *
 * In a browser whose cookies an icon added there gets (handWanted: an
 * iPhone's, an iPad's, a Mac's Safari): the signed-in member's hand, and the
 * manifest's start at the group; with nobody signed in, or names off on the
 * server, no hand. In the home-screen app: the hand it came with goes once a
 * member is in (its first names used it, or it was already signed in). */

/** `groupId`/`name`: the member signed in here ("" or undefined for
 *  nobody); `alive`: false once that changed (nothing is written then). */
export async function syncHand(groupId: string | undefined, name: string, alive: () => boolean): Promise<void> {
  if (standalone()) {
    if (groupId) dropHand();
    return;
  }
  if (!groupId || !name) return dropHand();
  if (!handWanted(envNow(), navigator.userAgent)) return;
  const on = await namesOn();
  if (!alive()) return;
  if (!on) return dropHand();
  // No connection: groupCode throws, and the hand of the last visit stays (a week).
  const [code, device] = await Promise.all([groupCode(groupId), deviceId()]);
  if (!alive() || !code) return;
  writeHand({ code, name, device });
  pointManifest(code);
}
