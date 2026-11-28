// @vitest-environment node
// rescore-samples.mjs must hand the stored `argues` to the rule: a one-argument
// call would turn a stored `unargued` back into the flaw-only grade. The rule
// here is a stand-in with the score-v2 contract (the real one lives in
// elenchus-proxy and is exercised by rescoreSamples.samples.test.js), so this
// file runs in a checkout without the sibling.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyScoreRule } from '../scripts/freeze-sample.mjs';
import { rescoreRecord, run } from '../scripts/rescore-samples.mjs';
import { validateSampleFile } from '../src/lib/samples.js';

const rule = {
  SCORES: ['strong', 'moderate', 'weak', 'unargued'],
  SCORE_RULE_VERSION: 'score-test',
  scoreFromFlaws: (flaws, argues) => (argues === false && flaws.length === 0 ? 'unargued' : flaws.length === 0 ? 'strong' : 'weak'),
};

const RULE_MODULE = `
export const SCORES = ['strong', 'moderate', 'weak', 'unargued'];
export const SCORE_RULE_VERSION = 'score-test';
export const scoreFromFlaws = (flaws, argues) => (argues === false && flaws.length === 0 ? 'unargued' : flaws.length === 0 ? 'strong' : 'weak');
`;

function record(score, argues, scoreRule = 'score-test') {
  return {
    id: '3-short',
    lang: 'en',
    title: 'T',
    text: 'Some text.',
    translated: false,
    result: { summary: 's', ...(argues === undefined ? {} : { argues }), score, flaws: [], strengths: [], meta: { servedBy: null, modelScore: 'strong', scoreRule } },
    servedBy: 'm/x:free',
    requestedModels: ['m/x:free'],
    promptVersion: 'v3',
    date: '2026-11-28',
    attempt: 1,
    rerunReason: null,
  };
}

describe('applyScoreRule / rescoreRecord', () => {
  it('passes argues to the rule', () => {
    expect(applyScoreRule({ summary: 's', score: 'strong', argues: false, flaws: [] }, rule, null).score).toBe('unargued');
    expect(applyScoreRule({ summary: 's', score: 'strong', flaws: [] }, rule, null).score).toBe('strong');
  });

  it('rewrites a stored strong to unargued when the sample says argues: false', () => {
    const { record: next, changed } = rescoreRecord(record('strong', false), rule);
    expect(changed).toBe(true);
    expect(next.result.score).toBe('unargued');
    expect(next.result.meta.modelScore).toBe('strong');
  });

  it('leaves a consistent unargued sample alone', () => {
    expect(rescoreRecord(record('unargued', false), rule).changed).toBe(false);
  });

  // Regression: rescoreRecord used to rebuild `meta` with applyScoreRule, which
  // read the stored (computed) score as the model's, so a second rescore lost the
  // model's own grade and the serving model. Reproduced on the committed
  // src/data/samples/3-short.en.json (modelScore 'weak' became 'moderate').
  it('keeps meta.modelScore and meta.servedBy of a sample that already has meta, moving only score and scoreRule', () => {
    const committed = JSON.parse(readFileSync(new URL('../src/data/samples/3-short.en.json', import.meta.url), 'utf8'));
    const before = committed.result.meta;
    expect(before.modelScore).toBe('weak');
    const { record: next, changed } = rescoreRecord(committed, { ...rule, SCORE_RULE_VERSION: 'score-next' });
    expect(changed).toBe(true);
    expect(next.result.meta).toEqual({ ...before, scoreRule: 'score-next' });
    expect(next.result.score).toBe(rule.scoreFromFlaws(committed.result.flaws, committed.result.argues));
  });

  it('a sample with no meta still gets one, with the old score as modelScore', () => {
    const rec = record('strong', false);
    delete rec.result.meta;
    const { record: next } = rescoreRecord(rec, rule);
    expect(next.result.meta).toEqual({ servedBy: null, modelScore: 'strong', scoreRule: 'score-test' });
  });
});

describe('validateSampleFile', () => {
  it('accepts a saved run graded unargued', () => {
    expect(validateSampleFile(record('unargued', false))).toEqual([]);
  });
});

describe('rescore-samples --check', () => {
  let dir;
  let errs;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'rescore-argues-'));
    errs = [];
    writeFileSync(join(dir, 'rule.mjs'), RULE_MODULE);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const check = (rec) => {
    writeFileSync(join(dir, '3-short.en.json'), JSON.stringify(rec));
    return run(['--check'], { samplesDir: dir, scorePath: join(dir, 'rule.mjs'), out: () => {}, err: (s) => errs.push(s) });
  };

  it('accepts an unargued sample that agrees with the rule and flags one that does not', async () => {
    expect(await check(record('unargued', false))).toBe(0);
    expect(await check(record('strong', false))).toBe(1);
    expect(errs.join('\n')).toMatch(/MISMATCH, stored strong, scoreFromFlaws gives unargued/);
  });

  it('flags a sample whose meta.scoreRule is not the rule\'s version, even when its score agrees', async () => {
    expect(await check(record('unargued', false, 'score-old'))).toBe(1);
    expect(errs.join('\n')).toMatch(/STALE RULE, meta\.scoreRule is score-old, the rule is score-test/);
  });
});

describe('ELENCHUS_PROXY_DIR', () => {
  let dir;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'rescore-env-'));
    mkdirSync(join(dir, 'proxy', 'src'), { recursive: true });
    mkdirSync(join(dir, 'samples'));
    writeFileSync(join(dir, 'proxy', 'src', 'score.mjs'), RULE_MODULE);
    writeFileSync(join(dir, 'samples', '3-short.en.json'), JSON.stringify(record('unargued', false)));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('loads score.mjs from the named checkout', async () => {
    const errs = [];
    const code = await run(['--check'], { samplesDir: join(dir, 'samples'), env: { ELENCHUS_PROXY_DIR: join(dir, 'proxy') }, out: () => {}, err: (s) => errs.push(s) });
    expect([code, errs]).toEqual([0, []]);
  });

  it('a wrong directory is "could not run" (2), not a pass', async () => {
    const errs = [];
    const code = await run(['--check'], { samplesDir: join(dir, 'samples'), env: { ELENCHUS_PROXY_DIR: join(dir, 'nowhere') }, out: () => {}, err: (s) => errs.push(s) });
    expect(code).toBe(2);
    expect(errs.join('\n')).toMatch(/Cannot load the score rule/);
  });
});

describe('validateSampleFile, unargued with flaws', () => {
  it('rejects a saved run graded unargued that carries flaws', () => {
    const rec = record('unargued', false);
    rec.result.flaws = [{ type: 't', quote: 'q', explanation: 'e', severity: 'minor' }];
    expect(validateSampleFile(rec)).toContain('result.score is unargued but flaws are present');
  });
});
