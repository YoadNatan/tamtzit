/* ── Whether this device can use passkeys, and what the words call them ──
 * (docs/study/passkey.md). Loaded lazily by features/passkey.tsx's
 * passkeyCan, only once health says "passkeys": its own small chunk. */

/** How this device unlocks, as the words name it: "Face ID" on an iPhone or
 *  iPad (an iPad's Safari says "Macintosh", with a touch screen), "Touch ID"
 *  on a Mac, "טביעת אצבע" on Android, else "נעילת המסך". */
export function passkeyMethod(ua: string, touchPoints = 0): string {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return "Face ID";
  if (/Android/.test(ua)) return "טביעת אצבע";
  return /Macintosh|Mac OS X/.test(ua) ? "Touch ID" : "נעילת המסך";
}

type Pkc = {
  isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>;
  getClientCapabilities?: () => Promise<Record<string, boolean | undefined>>;
};

/** What WebAuthn offers here: `save` with the device's own authenticator
 *  (a platform authenticator that verifies the user), `signIn` with it or
 *  with a phone over the air (getClientCapabilities' hybridTransport, where
 *  the browser says), and the label. Nothing outside a secure context. */
export async function passkeyDevice(nav: Pick<Navigator, "userAgent" | "maxTouchPoints"> = navigator): Promise<{ save: boolean; signIn: boolean; label: string }> {
  const label = passkeyMethod(nav.userAgent, nav.maxTouchPoints);
  let platform = false;
  let hybrid = false;
  try {
    const P = (globalThis as { PublicKeyCredential?: Pkc }).PublicKeyCredential;
    if (P && globalThis.isSecureContext) {
      const [uv, caps] = await Promise.all([
        P.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false),
        P.getClientCapabilities?.().catch(() => undefined),
      ]);
      platform = uv === true;
      hybrid = caps?.hybridTransport === true;
    }
  } catch {
    /* an old browser: no passkeys */
  }
  return { save: platform, signIn: platform || hybrid, label };
}
