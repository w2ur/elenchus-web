// @vitest-environment node
// scripts/rescore-samples.mjs: rewrites frozen samples from their stored flaws
// (the rule's own version, meta.scoreRule) and, with --check, verifies every
// sample satisfies result.score === scoreFromFlaws(result.flaws, result.argues)
// and carries the rule's version.
//
// The rule is imported from the sibling repo ../elenchus-proxy (or the checkout
// named by ELENCHUS_PROXY_DIR). Without it
// these tests FAIL naming what is missing; they never skip, since a skipped
// pin reads as a passing one. Run with `npm run test:samples`; `npm test`
// excludes this file so a fresh clone (and Netlify's builder) stays green.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, rescoreRecord } from '../scripts/rescore-samples.mjs';
import { loadScoreRule } from '../scripts/freeze-sample.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCORE_PATH = join(process.env.ELENCHUS_PROXY_DIR || join(ROOT, '..', 'elenchus-proxy'), 'src', 'score.mjs');
const REAL_DIR = join(ROOT, 'src', 'data', 'samples');

const flaw = (severity) => ({ type: 't', quote: 'q', explanation: 'e', severity });

/** A record that passes validateSampleFile, with a chosen stored score and flaws. */
function record(id, lang, score, severities) {
  return {
    id,
    lang,
    title: 'T',
    text: 'Some text.',
    translated: lang === 'fr',
    result: { summary: 's', score, flaws: severities.map(flaw), strengths: [] },
    servedBy: 'm/x:free',
    requestedModels: ['m/x:free'],
    promptVersion: 'v2',
    date: '2026-10-10',
    attempt: 1,
    rerunReason: null,
  };
}

let dir;
let logs;
let errs;
beforeEach(() => {
  if (!existsSync(SCORE_PATH)) {
    throw new Error(`this test needs the private sibling repo elenchus-proxy cloned next to elenchus-web; missing: ${SCORE_PATH}`);
  }
  dir = mkdtempSync(join(tmpdir(), 'rescore-'));
  logs = [];
  errs = [];
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const deps = (over = {}) => ({
  samplesDir: dir,
  out: (s) => logs.push(s),
  err: (s) => errs.push(s),
  ...over,
});
const put = (name, rec) => writeFileSync(join(dir, name), `${JSON.stringify(rec, null, 2)}\n`);
const read = (name) => JSON.parse(readFileSync(join(dir, name), 'utf8'));

describe('rescoreRecord', () => {
  it('replaces the model score with the computed one and keeps the old as meta.modelScore', async () => {
    const rule = await loadScoreRule();
    const { record: next, changed } = rescoreRecord(record('3-short', 'en', 'weak', ['significant', 'significant', 'minor']), rule);
    expect(changed).toBe(true);
    expect(next.result.score).toBe('moderate');
    expect(next.result.meta).toEqual({ servedBy: null, modelScore: 'weak', scoreRule: rule.SCORE_RULE_VERSION });
    expect(next.attempt).toBe(1);
    expect(next.rerunReason).toBeNull();
  });

  it('is idempotent: a second pass changes nothing and keeps the first modelScore', async () => {
    const rule = await loadScoreRule();
    const first = rescoreRecord(record('3-short', 'en', 'weak', ['significant', 'minor']), rule).record;
    const second = rescoreRecord(first, rule);
    expect(second.changed).toBe(false);
    expect(second.record).toEqual(first);
  });
});

describe('rescore-samples run', () => {
  it('rewrites a drifted sample, leaves a consistent one in place, and a second run changes nothing', async () => {
    put('3-short.en.json', record('3-short', 'en', 'weak', ['significant', 'significant', 'minor']));
    put('1-sound.en.json', record('1-sound', 'en', 'strong', []));
    expect(await run([], deps())).toBe(0);
    expect(read('3-short.en.json').result.score).toBe('moderate');
    expect(read('1-sound.en.json').result.score).toBe('strong');
    const before = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8'));
    expect(await run([], deps())).toBe(0);
    expect(readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8'))).toEqual(before);
  });

  it('--check exits 1 naming the drifted file, and writes nothing', async () => {
    put('3-short.en.json', record('3-short', 'en', 'weak', ['significant', 'significant', 'minor']));
    const before = readFileSync(join(dir, '3-short.en.json'), 'utf8');
    expect(await run(['--check'], deps())).toBe(1);
    expect(errs.join('\n')).toMatch(/3-short\.en\.json: MISMATCH, stored weak, scoreFromFlaws gives moderate/);
    expect(readFileSync(join(dir, '3-short.en.json'), 'utf8')).toBe(before);
  });

  it('--check exits 0 once rescored', async () => {
    put('3-short.en.json', record('3-short', 'en', 'weak', ['significant', 'significant', 'minor']));
    await run([], deps());
    expect(await run(['--check'], deps())).toBe(0);
  });

  it('exits 2 for an empty samples directory or a missing rule, never 0', async () => {
    expect(await run(['--check'], deps())).toBe(2);
    put('1-sound.en.json', record('1-sound', 'en', 'strong', []));
    expect(await run(['--check'], deps({ scorePath: join(dir, 'nope.mjs') }))).toBe(2);
  });

  it('exits 2 for an unknown argument', async () => {
    expect(await run(['--wat'], deps())).toBe(2);
  });

  it('exits 1 for an invalid sample file', async () => {
    put('1-sound.en.json', { ...record('1-sound', 'en', 'strong', []), attempt: 0 });
    expect(await run(['--check'], deps())).toBe(1);
  });
});

describe('committed samples', () => {
  it('every sample satisfies result.score === scoreFromFlaws(result.flaws) and carries the rule version in its meta', async () => {
    const rule = await loadScoreRule();
    const files = readdirSync(REAL_DIR).filter((f) => f.endsWith('.json')).sort();
    expect(files.length).toBe(6);
    for (const f of files) {
      const { result } = JSON.parse(readFileSync(join(REAL_DIR, f), 'utf8'));
      expect([f, result.score]).toEqual([f, rule.scoreFromFlaws(result.flaws, result.argues)]);
      expect([f, result.meta?.scoreRule]).toEqual([f, rule.SCORE_RULE_VERSION]);
    }
  });
});
