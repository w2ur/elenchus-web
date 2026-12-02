// @vitest-environment node
// scripts/freeze-sample.mjs: the network is mocked, the key is a dummy string.
// What is pinned is the contract the owner relies on when running it for real:
// the file shape and what is refused before any network call.
//
// These are the groups that run in any checkout (`npm test`). The ones that
// send the production request or read the testbed need the private sibling
// repos ../elenchus-proxy and ../elenchus; they live in
// freezeSample.samples.test.js (`npm run test:samples`) and FAIL, never skip,
// when a sibling is missing.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { run as runProvider } from '../scripts/freeze-sample.mjs';
import { SAMPLE_IDS as IDS, validateSampleFile } from '../src/lib/samples.js';
import { ROOT, ANALYSIS, mockFetch } from './helpers/freezeSample.js';

// The default provider is Anthropic; the groups below pin the OpenRouter path,
// the Anthropic one is in freezeSampleAnthropic.test.js.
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


describe('validateSampleFile', () => {
  const good = () => ({
    id: '2-mixed', lang: 'en', title: 't', text: 'x', translated: false, result: ANALYSIS,
    servedBy: 'google/gemma-4-26b-a4b-it:free', requestedModels: ['a'], promptVersion: 'v2',
    date: '2026-10-11', attempt: 1, rerunReason: null,
  });

  it('accepts a well-formed record', () => {
    expect(validateSampleFile(good())).toEqual([]);
  });

  it.each([
    ['empty result', (r) => { r.result = {}; }],
    ['bracket promptVersion', (r) => { r.promptVersion = '[v2 - x]'; }],
    ['empty servedBy', (r) => { r.servedBy = ''; }],
    ['bad date', (r) => { r.date = 'today'; }],
    ['fr not marked translated', (r) => { r.lang = 'fr'; }],
    ['attempt 2 without a reason', (r) => { r.attempt = 2; }],
    ['attempt 1 with a reason', (r) => { r.rerunReason = 'why'; }],
    ['missing key', (r) => { delete r.requestedModels; }],
    ['unknown id', (r) => { r.id = 'x'; }],
    ['out-of-enum score', (r) => { r.result = { ...r.result, score: 'excellent' }; }],
    ['out-of-enum severity', (r) => { r.result = { ...r.result, flaws: [{ type: 't', quote: 'q', explanation: 'e', severity: 'fatal' }] }; }],
  ])('rejects %s', (_n, mutate) => {
    const r = good();
    mutate(r);
    expect(validateSampleFile(r).length).toBeGreaterThan(0);
  });
});

describe('flags (pure: refused before any config is read)', () => {
  // Regression (final review D): `--all --force --reason x` re-froze all
  // six samples, overwriting every one the owner had already looked at.
  it('--force with --all is refused before any network call; it needs one <id> <lang>', async () => {
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    for (const id of ['1-sound', '2-mixed', '3-short']) {
      for (const lang of ['en', 'fr']) writeFileSync(join(outDir, `${id}.${lang}.json`), '{"attempt":1}\n');
    }
    expect(await run(['--all', '--force', '--reason', 'redo'], deps({ fetchImpl }))).toBe(2);
    expect(errs.join('\n')).toMatch(/one sample at a time/);
    expect(fetchImpl.calls).toHaveLength(0);
    expect(readFileSync(join(outDir, '2-mixed.en.json'), 'utf8')).toBe('{"attempt":1}\n');
  });

  it('--reason without --force is a usage error', async () => {
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    expect(await run(['2-mixed', 'en', '--reason', 'x'], deps({ fetchImpl }))).toBe(2);
    expect(fetchImpl.calls).toHaveLength(0);
  });
});

// Regression (final review E): inputs were loaded one job at a time, so with
// --all a bad input further down the list exited 2 after the earlier jobs had
// made paid calls and written their files. Every input is loaded and checked
// first now. Synthetic testbed and input dirs: no sibling repo needed, since
// the refusal comes before the production config is read.
describe('inputs are all checked before the first network call', () => {
  const PARA = 'A paragraph long enough to clear the minimum length the Worker enforces on a text.';

  it.each([
    ['a missing input file', null],
    ['an input under the minimum length', JSON.stringify({ title: 'T', text: 'short' })],
    ['an input with no text', JSON.stringify({ title: 'T' })],
  ])('--all exits 2 on %s further down the list, with no call and no file', async (_name, frContent) => {
    const testbedDir = join(outDir, 'testbed');
    const inputDir = join(outDir, 'input');
    const samplesDir = join(outDir, 'samples');
    mkdirSync(testbedDir);
    mkdirSync(inputDir);
    for (const id of ['1-sound', '2-mixed', '3-short']) {
      writeFileSync(join(testbedDir, `${id}.html`), `<html><body><article><h1>Title ${id}</h1><p>${PARA}</p><p>${PARA}</p></article></body></html>`);
      if (id !== '3-short') writeFileSync(join(inputDir, `${id}.fr.json`), JSON.stringify({ title: `Titre ${id}`, text: `${PARA}\n\n${PARA}` }));
    }
    // 3-short.fr is the last job of --all: everything before it is valid.
    if (frContent !== null) writeFileSync(join(inputDir, '3-short.fr.json'), frContent);
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    const code = await run(['--all'], deps({ fetchImpl, testbedDir, inputDir, outDir: samplesDir }));
    expect(code).toBe(2);
    expect(errs.join('\n')).toMatch(/3-short\.fr/);
    expect(fetchImpl.calls).toHaveLength(0);
    expect(existsSync(samplesDir)).toBe(false);
  });
});

// Regression (final review M): the script imported elenchus-proxy's
// prompt.mjs statically, so loading the module at all failed in a checkout
// without the sibling repo, and `npm test` went red on every test here,
// including the pure ones. The import is dynamic now, on the run path only.
describe('without the sibling repo', () => {
  it('the script has no static import of the sibling repo', () => {
    const src = readFileSync(join(ROOT, 'scripts/freeze-sample.mjs'), 'utf8');
    expect(src).not.toMatch(/^import[^;]*elenchus-proxy/m);
  });

  it('a run exits 2 naming the missing repo, before any network call', async () => {
    const wranglerPath = join(outDir, 'wrangler.toml');
    writeFileSync(wranglerPath, 'UPSTREAM_URL = "https://example.invalid/v1"\nUPSTREAM_MODEL = "example/m"\n');
    const fetchImpl = mockFetch(JSON.stringify(ANALYSIS));
    const code = await run(['1-sound', 'fr'], deps({
      fetchImpl, wranglerPath, promptPath: join(outDir, 'nope', 'prompt.mjs'),
    }));
    expect(code).toBe(2);
    expect(errs.join('\n')).toMatch(/elenchus-proxy repo must be cloned/);
    expect(fetchImpl.calls).toHaveLength(0);
    expect(readdirSync(outDir)).toEqual(['wrangler.toml']);
  });
});

// The on-disk pin: the six committed runs (owner run 2026-10-10) all pass
// validateSampleFile, and 2-mixed.{en,fr}.json are pinned by sha256 because
// untilt/client/src/data/elenchus-sample.{en,fr}.json are byte copies of them
// (untilt pins the same two hashes; both moved on 2026-10-19 when score-v1 added
// `meta`, so untilt's copies need re-syncing). A re-freeze changes a hash: update both.
describe('committed samples', () => {
  const dir = join(ROOT, 'src/data/samples');
  it('all six exist and pass validateSampleFile', () => {
    const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
    expect(files).toEqual(IDS.flatMap((id) => ['en', 'fr'].map((l) => `${id}.${l}.json`)).sort());
    for (const f of files) expect([f, validateSampleFile(JSON.parse(readFileSync(join(dir, f), 'utf8')))]).toEqual([f, []]);
  });
  it.each([
    ['2-mixed.en.json', '8bfd8eb26a3129d273f2cf6fcc3f8a0344894b1f0c35fe032855074b6d3af2aa'],
    ['2-mixed.fr.json', '183ae86d684e28aec6ee5b1d0abb35580fdd9a8880e340323c5788b57c266ce8'],
  ])('%s is pinned', (f, sha) => {
    expect(createHash('sha256').update(readFileSync(join(dir, f))).digest('hex')).toBe(sha);
  });
});
