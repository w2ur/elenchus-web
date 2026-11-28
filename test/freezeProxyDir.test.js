// @vitest-environment node
// freeze-sample.mjs honours ELENCHUS_PROXY_DIR (as rescore-samples.mjs does) and
// computes `modelScore` against MODEL_SCORES, falling back to the three model
// grades when the rule does not export it. Runs without the sibling repos.
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyScoreRule, run } from '../scripts/freeze-sample.mjs';

const base = { SCORE_RULE_VERSION: 'v-test', scoreFromFlaws: () => 'unargued' };

describe('applyScoreRule modelScore', () => {
  it('uses MODEL_SCORES when the rule exports it', () => {
    const rule = { ...base, MODEL_SCORES: ['weak'], SCORES: ['weak', 'unargued'] };
    expect(applyScoreRule({ score: 'weak', flaws: [] }, rule, 'm').meta.modelScore).toBe('weak');
    expect(applyScoreRule({ score: 'strong', flaws: [] }, rule, 'm').meta.modelScore).toBeNull();
  });

  it('falls back to strong/moderate/weak, and never records the model as having said unargued', () => {
    const rule = { ...base, SCORES: ['strong', 'moderate', 'weak', 'unargued'] };
    expect(applyScoreRule({ score: 'moderate', flaws: [] }, rule, 'm').meta.modelScore).toBe('moderate');
    expect(applyScoreRule({ score: 'unargued', flaws: [] }, rule, 'm').meta.modelScore).toBeNull();
  });
});

describe('freeze-sample ELENCHUS_PROXY_DIR', () => {
  it('reads wrangler.toml, prompt.mjs and score.mjs from the named checkout', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'freeze-env-'));
    try {
      mkdirSync(join(dir, 'src'));
      const errs = [];
      const code = await run(['1-sound', 'fr', '--dry-run'], {
        env: { ELENCHUS_PROXY_DIR: dir },
        out: () => {},
        err: (s) => errs.push(s),
      });
      expect(code).toBe(2);
      expect(errs.join('\n')).toContain(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
