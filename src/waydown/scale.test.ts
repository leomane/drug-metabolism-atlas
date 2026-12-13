import { describe, expect, it } from 'vitest';
import { lengthWords, scaleBar } from './scale';

describe('the scale bar', () => {
  it('stands for the longest round length that fits the room it is given', () => {
    // 0.5625 mm to the pixel is the liver at rest in a picture 600 px tall: 120 px is 6.75 cm, so the bar is 5 cm.
    const bar = scaleBar(0.5625e-3, 120);
    expect(bar.label).toBe('5 cm');
    expect(bar.spoken).toBe('5 centimetres');
    expect(bar.metres).toBeCloseTo(0.05, 15);
    expect(bar.pixels).toBeCloseTo(0.05 / 0.5625e-3, 9);
  });

  it('is always 1, 2 or 5 times a power of ten, and never longer than its room or shorter than two fifths of it', () => {
    // From a view of the whole body to one finer than the pocket's, in steps too uneven to land on round numbers.
    for (let perPixel = 3e-3; perPixel > 1e-13; perPixel /= 1.37) {
      const { metres, pixels } = scaleBar(perPixel, 120);
      const digit = metres / 10 ** Math.floor(Math.log10(metres) + 1e-9);
      expect([1, 2, 5].some((round) => Math.abs(digit - round) < 1e-9)).toBe(true);
      expect(pixels).toBeLessThanOrEqual(120 * (1 + 1e-8));
      // The next round length up is at most 2.5 times this one, and it did not fit.
      expect(pixels).toBeGreaterThan(120 / 2.5 - 1e-9);
      expect(pixels).toBeCloseTo(metres / perPixel, 9);
    }
  });

  it('takes a length that exactly fills its room, whichever side of the power of ten the arithmetic lands', () => {
    for (let power = -10; power <= 0; power += 1) {
      for (const digit of [1, 2, 5]) {
        const bar = scaleBar((digit * 10 ** power) / 100, 100);
        expect(bar.label).toBe(lengthWords(digit, power).label);
        expect(bar.pixels).toBeCloseTo(100, 9);
      }
    }
  });

  it('writes each length in the unit that leaves it a whole number, down to nanometres', () => {
    const written = (digit: number, power: number) => lengthWords(digit, power).label;
    expect(written(1, 0)).toBe('1 m');
    expect(written(5, -1)).toBe('50 cm');
    expect(written(2, -2)).toBe('2 cm');
    expect(written(5, -3)).toBe('5 mm');
    expect(written(1, -3)).toBe('1 mm');
    expect(written(5, -4)).toBe('500 µm');
    expect(written(1, -5)).toBe('10 µm');
    expect(written(2, -7)).toBe('200 nm');
    expect(written(1, -8)).toBe('10 nm');
  });

  it('gives a length under 10 nm in ångströms as well, the unit the close-up’s own words use', () => {
    expect(lengthWords(5, -9)).toEqual({ label: '5 nm (50 Å)', spoken: '5 nanometres (50 ångströms)' });
    expect(lengthWords(1, -9)).toEqual({ label: '1 nm (10 Å)', spoken: '1 nanometre (10 ångströms)' });
    expect(lengthWords(5, -10)).toEqual({ label: '0.5 nm (5 Å)', spoken: '0.5 nanometres (5 ångströms)' });
    expect(lengthWords(1, -10)).toEqual({ label: '0.1 nm (1 Å)', spoken: '0.1 nanometres (1 ångström)' });
    // No stray digits from the arithmetic, however small the length.
    expect(lengthWords(2, -11).label).toBe('0.02 nm (0.2 Å)');
  });

  it('says one of a unit in the singular', () => {
    expect(lengthWords(1, -2).spoken).toBe('1 centimetre');
    expect(lengthWords(1, -6).spoken).toBe('1 micrometre');
    expect(lengthWords(2, -6).spoken).toBe('2 micrometres');
    expect(lengthWords(1, 1).spoken).toBe('10 metres');
  });

  it('refuses a picture with no scale or no room', () => {
    for (const [perPixel, room] of [
      [0, 120],
      [-1e-6, 120],
      [Number.NaN, 120],
      [1e-6, 0],
    ]) {
      expect(() => scaleBar(perPixel, room)).toThrow(/needs a scale and some room/);
    }
  });
});
