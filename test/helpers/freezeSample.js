// Shared by test/freezeSample.test.js (pure group, runs in `npm test`) and
// test/freezeSample.samples.test.js (needs the private sibling repos, runs in
// `npm run test:samples`).
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// ELENCHUS_PROXY_DIR names another elenchus-proxy checkout, as it does for the scripts.
export const PROXY_DIR = process.env.ELENCHUS_PROXY_DIR || join(ROOT, '..', 'elenchus-proxy');
// ELENCHUS_DIR names another elenchus (extension) checkout, for its testbed.
export const EXT_DIR = process.env.ELENCHUS_DIR || join(ROOT, '..', 'elenchus');
export const SIBLINGS = [
  join(PROXY_DIR, 'src', 'prompt.mjs'),
  join(PROXY_DIR, 'src', 'score.mjs'),
  join(PROXY_DIR, 'wrangler.toml'),
  join(EXT_DIR, 'testbed'),
];

/** beforeEach for the groups that run against the real production config. */
export function requireSiblings() {
  const missing = SIBLINGS.filter((p) => !existsSync(p));
  if (missing.length > 0) {
    throw new Error(`this test needs the private sibling repos elenchus-proxy and elenchus cloned next to elenchus-web; missing: ${missing.join(', ')}`);
  }
}

export const ANALYSIS = {
  summary: 'A short verdict.',
  score: 'weak',
  flaws: [{ type: 'hasty_generalization', severity: 'significant', quote: 'q', explanation: 'e' }],
  strengths: [],
};

// What the Worker serves and this script stores: the model said 'weak', but one
// significant flaw is 'moderate' under the rule, and the model's grade moves
// to meta.modelScore. The rule's version comes from the loaded rule, never a literal.
/** @param {{ SCORE_RULE_VERSION: string, finalizeAnalysis?: Function }} rule */
export const storedResult = (rule) => ({
  ...ANALYSIS,
  // finalizeAnalysis (score-v2 and later) always writes the clamped `argues`.
  ...(typeof rule.finalizeAnalysis === 'function' ? { argues: true } : {}),
  score: 'moderate',
  meta: { servedBy: 'google/gemma-4-26b-a4b-it:free', modelScore: 'weak', scoreRule: rule.SCORE_RULE_VERSION },
});

/** @param {unknown} content @param {object} [extra] */
export function mockFetch(content, extra = {}) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      json: async () => ({ model: 'google/gemma-4-26b-a4b-it:free', choices: [{ message: { content } }], ...extra }),
    };
  };
  fn.calls = calls;
  return fn;
}
