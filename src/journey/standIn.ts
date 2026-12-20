/**
 * A stand-in for a second drug, for the tests only: the codeine journey with
 * every name in it changed for a made-up one. A view that still held a word
 * of codeine's own, or that read codeine's file by itself, would show that
 * word beside these, and a test would see it.
 *
 * Nothing in it is true of any drug, and the atlas never shows it: only
 * tests read this module (codeine.test.ts holds that).
 */

import { CODEINE, CODEINE_PATH } from './codeine';
import type { Journey } from './journey';
import type { JourneyPath } from './path';

/** Each name in codeine's files, in each spelling they use, and the made-up name that takes its place. */
const NAMES: readonly (readonly [string, string])[] = [
  ['Codeine', 'Zetaprine'],
  ['codeine', 'zetaprine'],
  ['Morphine', 'Quorvane'],
  ['morphine', 'quorvane'],
  ['CYP2D6', 'ENZ9X9'],
  ['cyp2d6', 'enz9x9'],
  ['Thioridazine', 'Heldamole'],
  ['thioridazine', 'heldamole'],
  ['3TBG', '9ZZZ'],
  ['3tbg', '9zzz'],
];

/** Any spelling of any of codeine's names: what a page made from the stand-in must not hold. */
export const CODEINES_NAMES = /codeine|morphine|cyp2d6|thioridazine|3tbg/i;

/** A text with each of codeine's names changed, wherever it stands: in a sentence, an id or an address. */
export function renamed(text: string): string {
  return NAMES.reduce((changed, [from, to]) => changed.replaceAll(from, to), text);
}

/**
 * A sentence with codeine's names changed, and the organ at its fork called
 * something else too. The organ's id is left alone, since the stand-in
 * travels the same body: so this is for words a reader meets, and renamed()
 * is for everything else.
 */
export function respoken(words: string): string {
  return renamed(words)
    .replace(/\bLiver\b/g, 'Glandle')
    .replace(/\bliver\b/g, 'glandle');
}

/** Every sentence in a file respoken. A sentence is a string with a space in it: an id, a key or an address has none. */
function inOtherWords(node: unknown): unknown {
  if (typeof node === 'string') return /\s/.test(node) ? respoken(node) : node;
  if (Array.isArray(node)) return node.map(inOtherWords);
  if (node === null || typeof node !== 'object') return node;
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, inOtherWords(value)]));
}

const standIn = <File>(file: File): File => inOtherWords(JSON.parse(renamed(JSON.stringify(file)))) as File;

export const STAND_IN: Journey = standIn(CODEINE);
export const STAND_IN_PATH: JourneyPath = standIn(CODEINE_PATH);
