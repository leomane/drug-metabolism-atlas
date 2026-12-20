/**
 * The scale readout: a bar whose length on screen stands for a round length
 * in the picture, and the words that say which.
 *
 * The length is always 1, 2 or 5 times a power of ten, as on a map, so the
 * bar's label reads at a glance and steps down through the units as the view
 * goes in: centimetres at the liver, micrometres at the cell, nanometres at
 * the membrane. Under 10 nm it is given in ångströms too, because that is
 * the unit the enzyme close-up's own words use.
 */

export interface ScaleBar {
  /** The length the bar stands for, in metres. */
  metres: number;
  /** How long to draw it, in CSS pixels. */
  pixels: number;
  /** As printed beside the bar: "10 µm", "5 nm (50 Å)". */
  label: string;
  /** As read aloud: "10 micrometres". */
  spoken: string;
}

/** The units a length is printed in, largest first, each with the power of ten it stands for. */
const UNITS = [
  { power: 0, symbol: 'm', name: 'metre' },
  { power: -2, symbol: 'cm', name: 'centimetre' },
  { power: -3, symbol: 'mm', name: 'millimetre' },
  { power: -6, symbol: 'µm', name: 'micrometre' },
  { power: -9, symbol: 'nm', name: 'nanometre' },
] as const;
const ANGSTROM = { power: -10, symbol: 'Å', name: 'ångström' } as const;
/** Lengths under this many metres are given in ångströms as well. */
const ANGSTROMS_UNDER = 1e-8;

/** `digit` times ten to the `power`, written out without arithmetic, so 5 × 10⁻¹ is "0.5" and never "0.5000000001". */
function written(digit: number, power: number): string {
  if (power >= 0) return `${digit}${'0'.repeat(power)}`;
  return `0.${'0'.repeat(-power - 1)}${digit}`;
}

function inUnit(digit: number, power: number, unit: { power: number; symbol: string; name: string }): { label: string; spoken: string } {
  const figure = written(digit, power - unit.power);
  return { label: `${figure} ${unit.symbol}`, spoken: `${figure} ${unit.name}${figure === '1' ? '' : 's'}` };
}

/** A length of `digit` × 10^`power` metres in words: in the largest unit that leaves it at 1 or more, and in nanometres below that. */
export function lengthWords(digit: number, power: number): { label: string; spoken: string } {
  const unit = UNITS.find((candidate) => candidate.power <= power) ?? UNITS[UNITS.length - 1];
  const main = inUnit(digit, power, unit);
  if (digit * 10 ** power >= ANGSTROMS_UNDER) return main;
  const also = inUnit(digit, power, ANGSTROM);
  return { label: `${main.label} (${also.label})`, spoken: `${main.spoken} (${also.spoken})` };
}

/** How much longer than its room a bar may be, as a share of it: far less than a pixel. */
const SLACK = 1e-9;

/**
 * The bar for a picture drawn at `metresPerPixel`: the longest round length
 * that is no more than `longest` pixels on screen.
 */
export function scaleBar(metresPerPixel: number, longest: number): ScaleBar {
  if (!(metresPerPixel > 0) || !(longest > 0)) throw new Error('a scale bar needs a scale and some room');
  // A hair of slack, so that a round length which fills the room exactly is not lost to the arithmetic's last digit.
  const room = metresPerPixel * longest * (1 + SLACK);
  let power = Math.floor(Math.log10(room));
  // A logarithm can land a hair to the wrong side of a whole number: step until 10^power ≤ room < 10^(power + 1).
  while (10 ** power > room) power -= 1;
  while (10 ** (power + 1) <= room) power += 1;
  const digit = [5, 2, 1].find((candidate) => candidate * 10 ** power <= room) ?? 1;
  const metres = digit * 10 ** power;
  return { metres, pixels: metres / metresPerPixel, ...lengthWords(digit, power) };
}
