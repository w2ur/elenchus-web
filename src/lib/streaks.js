// The streak lengths of a saved run's flaws (SampleResult.astro): each
// streak's length is its quote's length, as a whole percentage of the
// longest quote's, so the longest flaw fills its track and the others are
// drawn to scale beside it. The streak is the house signature since v3
// (« Le trait »), and it may only ever encode a real quantity — which is why
// this is computed from the quotes and never typed.
//
// Plain JS with JSDoc, not TypeScript — see CLAUDE.md.

/** The shortest streak drawn, in percent: a one-character quote would
 * otherwise render as a sliver the rough edge swallows. */
export const MIN_STREAK = 6;

/**
 * @param {{ quote: string }[]} flaws flaws as analysisView() returns them
 *   (quote already a plain string, possibly empty)
 * @returns {number[]} one integer in [MIN_STREAK, 100] per flaw, same order
 */
export function streakLengths(flaws) {
  const lengths = flaws.map((f) => [...String(f?.quote ?? '')].length);
  const longest = Math.max(0, ...lengths);
  if (longest === 0) return lengths.map(() => 100);
  return lengths.map((n) => Math.max(MIN_STREAK, Math.round((n / longest) * 100)));
}
