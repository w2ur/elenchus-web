// @vitest-environment node
// scripts/freeze-sample.mjs, the groups that run against the real production
// config. They need the private sibling repos ../elenchus-proxy and
// ../elenchus; without them they FAIL, each one, with a message naming what is
// missing. They never skip: a skipped pin reads as a passing one. Run with
// `npm run test:samples`; `npm test` excludes this file so a fresh clone (and
// Netlify's builder) stays green. The pure groups live in freezeSample.test.js.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  run as runProvider, stripFences, promptVersion, readUpstream, loadEnglish, loadFrench, buildRequestBody, loadPrompt,
  loadScoreRule, applyScoreRule,
} from '../scripts/freeze-sample.mjs';
import { looksLikeAnalysis } from '../src/lib/proxyClient.js';
import { SAMPLE_IDS as IDS } from '../src/lib/samples.js';
import { ANALYSIS, storedResult, mockFetch, requireSiblings } from './helpers/freezeSample.js';

// The default provider is Anthropic; this file pins the OpenRouter path.
const run = (argv, d) => runProvider([...argv, '--provider=openrouter'], d);

let outDir;
let logs;
let errs;
beforeEach(() => {
  outDir = mkdtempSync(join(tmpdir(), 'freeze-'));
  logs = [];
  errs = [];
});
afterEach(() => rmSync(outDir, { recursive: true, force: true }));

const deps = (over = {}) => ({
  env: { OPENROUTER_API_KEY: 'test-key' },
  outDir,
  out: (s) => logs.push(s),
  err: (s) => errs.push(s),
  now: () => new Date('2026-10-11T09:00:00Z'),
  ...over,
});

describe('freeze-sample run (needs ../elenchus-proxy and ../elenchus)', () => {
  beforeEach(requireSiblings);

  it('writes the exact shape on success and sends the production request', async () => {
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    const rule = await loadScoreRule();
    const code = await run(['2-mixed', 'en'], deps({ fetchImpl }));
    expect(code).toBe(0);
    const saved = JSON.parse(readFileSync(join(outDir, '2-mixed.en.json'), 'utf8'));
    expect(Object.keys(saved)).toEqual([
      'id', 'lang', 'title', 'text', 'translated', 'result', 'servedBy',
      'requestedModels', 'promptVersion', 'date', 'attempt', 'rerunReason',
    ]);
    expect(saved).toMatchObject({
      id: '2-mixed',
      lang: 'en',
      title: 'Why remote work is destroying our industry',
      translated: false,
      result: storedResult(rule),
      servedBy: 'google/gemma-4-26b-a4b-it:free',
      date: '2026-10-11',
      attempt: 1,
      rerunReason: null,
    });
    expect(saved.promptVersion).toMatch(/^v\d+$/);
    expect(saved.requestedModels.length).toBeGreaterThan(0);
    expect(saved.text).not.toContain(saved.title);

    const { url, init } = fetchImpl.calls[0];
    expect(url).toBe(readUpstream().url);
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(JSON.parse(init.body)).toEqual(buildRequestBody(await loadPrompt(), saved.requestedModels, saved.text, 'en'));
    expect(JSON.parse(init.body)).toMatchObject({ temperature: 0, seed: expect.any(Number) });
  });

  it('stores the computed score, not the model\'s, and the model\'s as meta.modelScore', async () => {
    const lying = { ...ANALYSIS, score: 'strong', meta: { scoreRule: 'spoofed' } };
    expect(await run(['2-mixed', 'en'], deps({ fetchImpl: mockFetch(JSON.stringify(lying)) }))).toBe(0);
    const { result } = JSON.parse(readFileSync(join(outDir, '2-mixed.en.json'), 'utf8'));
    expect(result.score).toBe('moderate');
    expect(result.meta).toEqual({ servedBy: 'google/gemma-4-26b-a4b-it:free', modelScore: 'strong', scoreRule: (await loadScoreRule()).SCORE_RULE_VERSION });
  });

  it('applyScoreRule nulls a model score outside the enum and ignores a model-emitted meta', async () => {
    const rule = await loadScoreRule();
    const out = applyScoreRule({ ...ANALYSIS, score: 'excellent', meta: { scoreRule: 'spoofed' } }, rule, 'm');
    expect(out.score).toBe('moderate');
    expect(out.meta).toEqual({ servedBy: 'm', modelScore: null, scoreRule: rule.SCORE_RULE_VERSION });
  });

  it('buildRequestBody refuses a prompt module with no SAMPLING', async () => {
    const { SAMPLING: _dropped, ...withoutSampling } = await loadPrompt();
    expect(() => buildRequestBody(withoutSampling, ['a'], 'text', 'en')).toThrow(/SAMPLING/);
  });

  it('marks French samples as translated and sends the French instruction', async () => {
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    expect(await run(['3-short', 'fr'], deps({ fetchImpl }))).toBe(0);
    const saved = JSON.parse(readFileSync(join(outDir, '3-short.fr.json'), 'utf8'));
    expect(saved.translated).toBe(true);
    expect(saved.lang).toBe('fr');
    expect(JSON.parse(fetchImpl.calls[0].init.body).messages[1].content).toContain(saved.text);
  });

  it('strips a ```json fence before parsing', async () => {
    const fenced = `\`\`\`json\n${JSON.stringify(ANALYSIS)}\n\`\`\``;
    expect(stripFences(fenced)).toBe(JSON.stringify(ANALYSIS));
    const code = await run(['1-sound', 'en'], deps({ fetchImpl: mockFetch(fenced) }));
    expect(code).toBe(0);
    expect(JSON.parse(readFileSync(join(outDir, '1-sound.en.json'), 'utf8')).result).toEqual(storedResult(await loadScoreRule()));
  });

  it.each([
    ['an empty object', '{}'],
    ['an array', '[]'],
    ['prose', 'Sorry, I cannot help with that.'],
    ['flaws not an array', JSON.stringify({ summary: 's', flaws: 'none' })],
  ])('writes nothing and exits 1 for %s', async (_name, content) => {
    const code = await run(['2-mixed', 'en'], deps({ fetchImpl: mockFetch(content) }));
    expect(code).toBe(1);
    expect(readdirSync(outDir)).toEqual([]);
    expect(errs.join('\n')).toContain('nothing written');
  });

  it('refuses to overwrite without --force --reason, and leaves the file alone', async () => {
    const existing = join(outDir, '2-mixed.en.json');
    writeFileSync(existing, '{"attempt":1}\n');
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    const code = await run(['2-mixed', 'en'], deps({ fetchImpl }));
    expect(code).toBe(1);
    expect(fetchImpl.calls).toHaveLength(0);
    expect(readFileSync(existing, 'utf8')).toBe('{"attempt":1}\n');
    expect(errs.join('\n')).toContain('already exists');
  });

  it('--force without --reason is a usage error, before any network call', async () => {
    writeFileSync(join(outDir, '2-mixed.en.json'), '{"attempt":1}\n');
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    expect(await run(['2-mixed', 'en', '--force'], deps({ fetchImpl }))).toBe(2);
    expect(fetchImpl.calls).toHaveLength(0);
  });

  it('--force --reason re-runs and records attempt and reason', async () => {
    writeFileSync(join(outDir, '2-mixed.en.json'), '{"attempt":1}\n');
    const code = await run(
      ['2-mixed', 'en', '--force', '--reason', 'first run was truncated'],
      deps({ fetchImpl: mockFetch(JSON.stringify(ANALYSIS)) }),
    );
    expect(code).toBe(0);
    const saved = JSON.parse(readFileSync(join(outDir, '2-mixed.en.json'), 'utf8'));
    expect(saved.attempt).toBe(2);
    expect(saved.rerunReason).toBe('first run was truncated');
  });

  it('exits 2 with a clear message when OPENROUTER_API_KEY is missing', async () => {
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    const code = await run(['2-mixed', 'en'], deps({ env: {}, fetchImpl }));
    expect(code).toBe(2);
    expect(errs.join('\n')).toContain('OPENROUTER_API_KEY is not set');
    expect(fetchImpl.calls).toHaveLength(0);
  });

  it('--all runs three ids in two languages', async () => {
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    expect(await run(['--all'], deps({ fetchImpl }))).toBe(0);
    expect(fetchImpl.calls).toHaveLength(6);
    expect(readdirSync(outDir).sort()).toEqual(
      IDS.flatMap((id) => [`${id}.en.json`, `${id}.fr.json`]).sort(),
    );
  });

  it('writes nothing when the response names no model', async () => {
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS), { model: '' });
    expect(await run(['2-mixed', 'en'], deps({ fetchImpl }))).toBe(1);
    expect(readdirSync(outDir)).toEqual([]);
  });

  it('--force --reason on a missing file is a plain first run: attempt 1, no reason stored', async () => {
    const code = await run(['2-mixed', 'en', '--force', '--reason', 'x'], deps({ fetchImpl: mockFetch(JSON.stringify(ANALYSIS)) }));
    expect(code).toBe(0);
    const saved = JSON.parse(readFileSync(join(outDir, '2-mixed.en.json'), 'utf8'));
    expect(saved.attempt).toBe(1);
    expect(saved.rerunReason).toBeNull();
  });

  it('--dry-run needs no key, makes no call, writes no file', async () => {
    const fetchImpl = mockFetch('unused');
    expect(await run(['--all', '--dry-run'], deps({ env: {}, fetchImpl }))).toBe(0);
    expect(fetchImpl.calls).toHaveLength(0);
    expect(readdirSync(outDir)).toEqual([]);
    expect(logs.join('\n')).toContain('"response_format"');
  });
});

describe('inputs (needs ../elenchus-proxy and ../elenchus)', () => {
  beforeEach(requireSiblings);

  it('EN extraction keeps paragraph breaks and excludes title, nav and the .expect block', () => {
    const { title, text } = loadEnglish('2-mixed');
    expect(title).toBe('Why remote work is destroying our industry');
    expect(text.split('\n\n')).toHaveLength(5);
    expect(text).not.toContain(title);
    expect(text).not.toMatch(/testbed index|Expected/);
  });

  it('FR inputs mirror the EN paragraph structure and the testbed ids', () => {
    for (const id of IDS) {
      const en = loadEnglish(id);
      const fr = loadFrench(id);
      expect(fr.title.length).toBeGreaterThan(0);
      expect(fr.text.split('\n\n')).toHaveLength(en.text.split('\n\n').length);
    }
  });

  it('the prompt version is the bare token', async () => {
    expect(promptVersion((await loadPrompt()).SYSTEM_PROMPT)).toMatch(/^v\d+$/);
  });

  it('looksLikeAnalysis is the shared guard', () => {
    expect(looksLikeAnalysis({})).toBe(false);
    expect(looksLikeAnalysis(ANALYSIS)).toBe(true);
  });
});
