/** A version's key, one per style, in a fixed order: "short", "long-exam",
 *  "normal-nobox-he" (summaryStyle.ts's styleKey). The SQL check is the same
 *  pattern. On its own so that the app's routes check a link's version
 *  without loading the rest of the styles. */
export const STYLE_KEY = /^(short|normal|long)(-nobox)?(-he)?(-exam)?$/;
