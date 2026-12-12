/**
 * The two accents the journey spends in the canvas: coral where the drug acts,
 * teal where the body clears it. The page beside the canvas wears the same two
 * from --coral and --teal in index.css; bodyLook.test.ts keeps them in step.
 *
 * They live apart from bodyLook.ts so that the journey's steps can name an
 * accent without pulling three.js into the first bundle.
 */

export const ACCENTS = { coral: 0xff7a6b, teal: 0x2dd4bf } as const;
export type AccentName = keyof typeof ACCENTS;
