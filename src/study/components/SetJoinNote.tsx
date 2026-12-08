import { SETS } from "../lib/setsCopy";

/* ── A set's link, opened signed out (practice sets, design §5.6) ──
 * A WhatsApp link on an iPhone opens Safari, whose storage is not the
 * home-screen app's: above Join, how a member reaches the set. The address
 * keeps the set (k), and the personal code's sign-in lands on it, as a
 * name's does (`names`: names are on, docs/study/names.md). */
export default function SetJoinNote({ names = false }: { names?: boolean }) {
  return (
    <p className="a-callout quiet join-set" role="note">
      {names ? SETS.set.signedOutNames : SETS.set.signedOut}
    </p>
  );
}
