// @vitest-environment node
// rescore-samples.mjs must hand the stored `argues` to the rule: a one-argument
// call would turn a stored `unargued` back into the flaw-only grade. The rule
// here is a stand-in with the score-v2 contract (the real one lives in
// elenchus-proxy and is exercised by rescoreSamples.samples.test.js), so this
// file runs in a checkout without the sibling.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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

function record(score, argues) {
  return {
    id: '3-short',
    lang: 'en',
    title: 'T',
    text: 'Some text.',
    translated: false,
    result: { summary: 's', ...(argues === undefined ? {} : { argues }), score, flaws: [], strengths: [] },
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
    const rec = { ...record('unargued', false) };
    rec.result.meta = { servedBy: null, modelScore: 'strong', scoreRule: 'score-test' };
    expect(rescoreRecord(rec, rule).changed).toBe(false);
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
