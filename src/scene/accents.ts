/**
 * The two accents the journey spends: coral where the drug acts, teal where
 * the body clears it. Keep in step with --coral and --teal in index.css.
 *
 * They live apart from bodyLook.ts so that the panel beside the canvas can
 * read them without pulling three.js into the first bundle.
 */

export const ACCENTS = { coral: 0xff7a6b, teal: 0x2dd4bf } as const;
export type AccentName = keyof typeof ACCENTS;

/** The same colours as CSS hex, for text and chips. */
export const ACCENT_CSS: Record<AccentName, string> = {
  coral: `#${ACCENTS.coral.toString(16).padStart(6, '0')}`,
  teal: `#${ACCENTS.teal.toString(16).padStart(6, '0')}`,
};
