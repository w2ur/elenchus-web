import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { MIN_STREAK, streakLengths } from '../src/lib/streaks.js';

describe('streakLengths: a streak is its quote\'s length', () => {
  it('scales every quote against the longest one', () => {
    // The saved run's four flaws, as the mockup measured them.
    const flaws = [344, 303, 292, 243].map((n) => ({ quote: 'x'.repeat(n) }));
    expect(streakLengths(flaws)).toEqual([100, 88, 85, 71]);
  });

  it('keeps the flaws in their own order', () => {
    expect(streakLengths([{ quote: 'ab' }, { quote: 'abcd' }])).toEqual([50, 100]);
  });

  it('never draws a streak shorter than the floor', () => {
    expect(streakLengths([{ quote: 'a' }, { quote: 'a'.repeat(400) }])).toEqual([MIN_STREAK, 100]);
  });

  it('counts characters, not UTF-16 units', () => {
    expect(streakLengths([{ quote: '😀😀' }, { quote: 'abcd' }])).toEqual([50, 100]);
  });

  it('empty quotes all draw full rather than dividing by zero', () => {
    expect(streakLengths([{ quote: '' }, { quote: '' }])).toEqual([100, 100]);
  });

  it('no flaws, no streaks', () => {
    expect(streakLengths([])).toEqual([]);
  });
});

describe('streakLengths: properties', () => {
  const flawsArb = fc.array(fc.record({ quote: fc.string({ maxLength: 600 }) }), { minLength: 1, maxLength: 12 });

  it('one integer in [MIN_STREAK, 100] per flaw, and the longest quote is 100', () => {
    fc.assert(
      fc.property(flawsArb, (flaws) => {
        const out = streakLengths(flaws);
        expect(out).toHaveLength(flaws.length);
        for (const n of out) {
          expect(Number.isInteger(n)).toBe(true);
          expect(n).toBeGreaterThanOrEqual(MIN_STREAK);
          expect(n).toBeLessThanOrEqual(100);
        }
        expect(Math.max(...out)).toBe(100);
      }),
      { numRuns: 1000 },
    );
  });

  it('a longer quote never draws a shorter streak', () => {
    fc.assert(
      fc.property(flawsArb, (flaws) => {
        const out = streakLengths(flaws);
        const len = (f) => [...f.quote].length;
        for (let i = 0; i < flaws.length; i++) {
          for (let j = 0; j < flaws.length; j++) {
            if (len(flaws[i]) > len(flaws[j])) expect(out[i]).toBeGreaterThanOrEqual(out[j]);
          }
        }
      }),
      { numRuns: 1000 },
    );
  });
});
