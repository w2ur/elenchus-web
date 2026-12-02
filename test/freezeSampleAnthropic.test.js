// @vitest-environment node
// scripts/freeze-sample.mjs, the Anthropic path (the default provider). The
// network is mocked, the key is a dummy string, and the sibling repo is a
// synthetic stand-in (a stub prompt.mjs and score.mjs), so this runs in any checkout.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../scripts/freeze-sample.mjs';
import { ANALYSIS } from './helpers/freezeSample.js';

const PARA = 'A paragraph long enough to clear the minimum length the Worker enforces on a text.';
const KEY = 'sk-ant-test-secret';

let dir;
let outDir;
let logs;
let errs;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'freeze-ant-'));
  outDir = join(dir, 'samples');
  logs = [];
  errs = [];
  mkdirSync(join(dir, 'proxy', 'src'), { recursive: true });
  mkdirSync(join(dir, 'testbed'));
  mkdirSync(join(dir, 'input'));
  writeFileSync(join(dir, 'proxy', 'wrangler.toml'), [
    'UPSTREAM_URL = "https://openrouter.invalid/v1"',
    'UPSTREAM_MODEL = "or/model-a, or/model-b"',
    'ANTHROPIC_URL = "https://anthropic.invalid/v1/messages"',
    'ANTHROPIC_MODEL = "claude-test-1"',
  ].join('\n'));
  writeFileSync(join(dir, 'proxy', 'src', 'prompt.mjs'), `
    export const SYSTEM_PROMPT = '[v9 - stub] system';
    export const MAX_OUTPUT_TOKENS = 1234;
    export const SAMPLING = { temperature: 0, seed: 7 };
    export const analysisSchema = (lang) => ({ type: 'object', lang });
    export const buildMessages = (text, lang) => [
      { role: 'system', content: 'SYS' },
      { role: 'user', content: '<document>' + text + '</document>' + lang },
    ];
  `);
  writeFileSync(join(dir, 'proxy', 'src', 'score.mjs'), `
    export const SCORE_RULE_VERSION = 'score-test';
    export const scoreFromFlaws = () => 'moderate';
  `);
  writeFileSync(join(dir, 'input', '1-sound.fr.json'), JSON.stringify({ title: 'Titre', text: `${PARA}\n\n${PARA}` }));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const deps = (over = {}) => ({
  env: { ANTHROPIC_API_KEY: KEY, OPENROUTER_API_KEY: 'or-key' },
  outDir,
  out: (s) => logs.push(s),
  err: (s) => errs.push(s),
  wranglerPath: join(dir, 'proxy', 'wrangler.toml'),
  promptPath: join(dir, 'proxy', 'src', 'prompt.mjs'),
  scorePath: join(dir, 'proxy', 'src', 'score.mjs'),
  testbedDir: join(dir, 'testbed'),
  inputDir: join(dir, 'input'),
  now: () => new Date('2026-12-02T09:00:00Z'),
  ...over,
});

const reply = (over = {}) => ({
  model: 'claude-test-1-20261201',
  stop_reason: 'end_turn',
  content: [{ type: 'text', text: JSON.stringify(ANALYSIS) }],
  ...over,
});

function mockJson(body, status = 200) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return { ok: status === 200, status, json: async () => body };
  };
  fn.calls = calls;
  return fn;
}

const written = () => (existsSync(outDir) ? readdirSync(outDir) : []);
const ARGS = ['1-sound', 'fr'];

describe('the Anthropic request', () => {
  it('mirrors the Worker: cached system block, no sampling, output_config.format, wrangler model', async () => {
    const fetchImpl = mockJson(reply());
    expect(await run(ARGS, deps({ fetchImpl }))).toBe(0);
    expect(fetchImpl.calls).toHaveLength(1);
    const { url, init } = fetchImpl.calls[0];
    expect(url).toBe('https://anthropic.invalid/v1/messages');
    const body = JSON.parse(init.body);
    expect(body.model).toBe('claude-test-1');
    expect(body.max_tokens).toBe(1234);
    expect(body.system).toEqual([{ type: 'text', text: 'SYS', cache_control: { type: 'ephemeral' } }]);
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].role).toBe('user');
    expect(body.output_config).toEqual({ format: { type: 'json_schema', schema: { type: 'object', lang: 'fr' } } });
    for (const k of ['temperature', 'seed', 'response_format', 'models']) expect(body).not.toHaveProperty(k);
  });

  it('sends the key and version as headers, never as a Bearer token', async () => {
    const fetchImpl = mockJson(reply());
    await run(ARGS, deps({ fetchImpl }));
    expect(fetchImpl.calls[0].init.headers).toEqual({
      'Content-Type': 'application/json',
      'x-api-key': KEY,
      'anthropic-version': '2023-06-01',
    });
  });

  it('--dry-run prints the URL and body, no headers, no key, and makes no call', async () => {
    const fetchImpl = mockJson(reply());
    expect(await run([...ARGS, '--dry-run'], deps({ fetchImpl }))).toBe(0);
    const printed = logs.join('\n');
    expect(printed).toContain('POST https://anthropic.invalid/v1/messages');
    expect(printed).toContain('cache_control');
    expect(printed).not.toContain(KEY);
    expect(printed).not.toMatch(/x-api-key|anthropic-version/i);
    expect(fetchImpl.calls).toHaveLength(0);
  });
});

describe('the Anthropic reply', () => {
  it('skips thinking blocks, joins the text blocks, and records the served and requested model', async () => {
    const half = JSON.stringify(ANALYSIS);
    const fetchImpl = mockJson(reply({
      content: [
        { type: 'thinking', thinking: 'not JSON at all' },
        { type: 'text', text: half.slice(0, 20) },
        { type: 'text', text: half.slice(20) },
      ],
    }));
    expect(await run(ARGS, deps({ fetchImpl }))).toBe(0);
    const rec = JSON.parse(readFileSync(join(outDir, '1-sound.fr.json'), 'utf8'));
    expect(rec.servedBy).toBe('claude-test-1-20261201');
    expect(rec.requestedModels).toEqual(['claude-test-1']);
    expect(rec.promptVersion).toBe('v9');
    expect(rec.result.meta.servedBy).toBe('claude-test-1-20261201');
    expect(rec.result.score).toBe('moderate');
  });

  it('strips a markdown fence around the JSON', async () => {
    const fetchImpl = mockJson(reply({ content: [{ type: 'text', text: `\`\`\`json\n${JSON.stringify(ANALYSIS)}\n\`\`\`` }] }));
    expect(await run(ARGS, deps({ fetchImpl }))).toBe(0);
  });

  it.each(['refusal', 'max_tokens'])('stop_reason %s exits 1 and writes nothing', async (stop) => {
    const fetchImpl = mockJson(reply({ stop_reason: stop }));
    expect(await run(ARGS, deps({ fetchImpl }))).toBe(1);
    expect(errs.join('\n')).toContain(stop);
    expect(written()).toEqual([]);
  });

  it('an HTTP error exits 1 and writes nothing', async () => {
    expect(await run(ARGS, deps({ fetchImpl: mockJson({}, 529) }))).toBe(1);
    expect(written()).toEqual([]);
  });
});

describe('the key and the provider flag', () => {
  it('a missing ANTHROPIC_API_KEY exits 2 before any call, even with an OpenRouter key set', async () => {
    const fetchImpl = mockJson(reply());
    expect(await run(ARGS, deps({ env: { OPENROUTER_API_KEY: 'or-key' }, fetchImpl }))).toBe(2);
    expect(errs.join('\n')).toContain('ANTHROPIC_API_KEY is not set');
    expect(fetchImpl.calls).toHaveLength(0);
  });

  it('an unknown provider exits 2', async () => {
    const fetchImpl = mockJson(reply());
    expect(await run([...ARGS, '--provider=mistral'], deps({ fetchImpl }))).toBe(2);
    expect(errs.join('\n')).toContain('Unknown provider');
    expect(fetchImpl.calls).toHaveLength(0);
  });

  it('--provider=anthropic is the explicit default', async () => {
    const fetchImpl = mockJson(reply());
    expect(await run([...ARGS, '--provider=anthropic'], deps({ fetchImpl }))).toBe(0);
    expect(fetchImpl.calls[0].url).toBe('https://anthropic.invalid/v1/messages');
  });

  it('--provider=openrouter still sends the old body with a Bearer key', async () => {
    const fetchImpl = mockJson({ model: 'or/model-a', choices: [{ message: { content: JSON.stringify(ANALYSIS) } }] });
    expect(await run([...ARGS, '--provider=openrouter'], deps({ fetchImpl }))).toBe(0);
    const { url, init } = fetchImpl.calls[0];
    expect(url).toBe('https://openrouter.invalid/v1');
    expect(init.headers.Authorization).toBe('Bearer or-key');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ model: 'or/model-a', models: ['or/model-a', 'or/model-b'], temperature: 0, seed: 7, max_tokens: 1234 });
    expect(body.response_format.type).toBe('json_schema');
    expect(body).not.toHaveProperty('system');
    expect(body).not.toHaveProperty('output_config');
  });
});

describe('config and upstream hardening', () => {
  it.each([
    ['an empty ANTHROPIC_MODEL', 'ANTHROPIC_MODEL = "  "'],
    ['an empty ANTHROPIC_URL', 'ANTHROPIC_URL = ""'],
  ])('%s exits 2 before any call', async (_n, line) => {
    const key = line.split(' ')[0];
    const wranglerPath = join(dir, 'proxy', 'wrangler.toml');
    const kept = readFileSync(wranglerPath, 'utf8').split('\n').filter((l) => !l.startsWith(key));
    writeFileSync(wranglerPath, [...kept, line].join('\n'));
    const fetchImpl = mockJson(reply());
    expect(await run(ARGS, deps({ fetchImpl }))).toBe(2);
    expect(errs.join('\n')).toMatch(/is empty/);
    expect(fetchImpl.calls).toHaveLength(0);
  });

  it('a whitespace-only key counts as missing, and the message says to pass it inline', async () => {
    const fetchImpl = mockJson(reply());
    expect(await run(ARGS, deps({ env: { ANTHROPIC_API_KEY: '   ' }, fetchImpl }))).toBe(2);
    expect(errs.join('\n')).toMatch(/inline/);
    expect(fetchImpl.calls).toHaveLength(0);
  });

  it('every call carries an abort signal, on both providers', async () => {
    const a = mockJson(reply());
    await run(ARGS, deps({ fetchImpl: a }));
    expect(a.calls[0].init.signal).toBeInstanceOf(AbortSignal);
    const o = mockJson({ model: 'or/model-a', choices: [{ message: { content: JSON.stringify(ANALYSIS) } }] });
    await run([...ARGS, '--provider=openrouter'], deps({ fetchImpl: o, outDir: join(dir, 'samples2') }));
    expect(o.calls[0].init.signal).toBeInstanceOf(AbortSignal);
  });

  it('a non-2xx failure names the bounded error type, never the body or the key', async () => {
    const body = { type: 'error', error: { type: 'overloaded_error', message: `secret ${KEY}` } };
    expect(await run(ARGS, deps({ fetchImpl: mockJson(body, 529) }))).toBe(1);
    const printed = errs.join('\n');
    expect(printed).toContain('HTTP 529 (overloaded_error)');
    expect(printed).not.toContain(KEY);
  });

  it('a non-2xx with an unusable body still fails with the status alone', async () => {
    const fetchImpl = async () => ({ ok: false, status: 500, json: async () => { throw new Error('html'); } });
    expect(await run(ARGS, deps({ fetchImpl }))).toBe(1);
    expect(errs.join('\n')).toContain('HTTP 500)');
  });
});
