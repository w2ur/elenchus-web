#!/usr/bin/env node
// Freezes a real Elenchus analysis as a saved sample file.
//
// Sends the PRODUCTION request: `buildMessages`, `analysisSchema`,
// `MAX_OUTPUT_TOKENS` (and `SAMPLING`, OpenRouter only) are imported from the
// sibling elenchus-proxy repo (not copied; dynamically, on the run path only,
// so this module and its pure functions load in a checkout without that repo),
// and the upstream URL and model are read from its wrangler.toml, so a sample
// is exactly what the free tier would have served. The default provider is
// Anthropic (`--provider=anthropic`, the free tier's primary: Messages API,
// ANTHROPIC_URL / ANTHROPIC_MODEL, the system prompt as one cached text block,
// no temperature or seed); `--provider=openrouter` keeps the old chain
// (UPSTREAM_URL / UPSTREAM_MODEL, temperature 0 and a fixed seed).
// The fence-strip below mirrors elenchus-proxy/src/index.js, and so does the
// grade: the Worker overwrites the model's `score` with `scoreFromFlaws` from
// elenchus-proxy/src/score.mjs (the rule's own version is stored as `meta.scoreRule`) and adds `meta`, so the stored
// `result` carries the computed score and the model's own as `meta.modelScore`. The result must
// pass `looksLikeAnalysis`, and the whole record src/lib/samples.js's
// validateSampleFile(), before anything is written; the build runs that same
// check on every file it ships (loadSample), so a file edited after the
// freeze fails `astro build`. A sample is never hand-written: the file is
// the model's output, committed as-is.
//
// Usage (the key comes from the environment only; never add a file fallback):
//   ANTHROPIC_API_KEY=sk-ant-... node scripts/freeze-sample.mjs 2-mixed en
//   ANTHROPIC_API_KEY=sk-ant-... node scripts/freeze-sample.mjs --all
//   OPENROUTER_API_KEY=sk-or-... node scripts/freeze-sample.mjs --all --provider=openrouter
//   node scripts/freeze-sample.mjs --all --dry-run       (no network, no key; prints no headers)
//   ... 2-mixed en --force --reason "<why>"               (re-run ONE existing sample, never with --all;
//                                                         --force on a missing file is a plain first run: attempt 1, no reason stored)
//
// Exit: 0 healthy, 1 a finding (a run failed validation, a refusal or a truncation),
// 2 could not run (no key, bad arguments, unreadable input).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { extractText, normalizeText } from '../src/lib/extract.js';
import { looksLikeAnalysis } from '../src/lib/proxyClient.js';
import { MAX_TEXT_LENGTH, MIN_TEXT_LENGTH } from '../src/lib/limits.js';
import { SAMPLE_IDS as IDS, SAMPLE_LANGS as LANGS, validateSampleFile } from '../src/lib/samples.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// ELENCHUS_PROXY_DIR names another elenchus-proxy checkout (a worktree, say),
// as it does for rescore-samples.mjs and the extension's scripts.
const proxyDir = (env) => env.ELENCHUS_PROXY_DIR || join(ROOT, '..', 'elenchus-proxy');
const WRANGLER = join(proxyDir(process.env), 'wrangler.toml');
const PROMPT = join(proxyDir(process.env), 'src', 'prompt.mjs');
const SCORE_RULE = join(proxyDir(process.env), 'src', 'score.mjs');
// ELENCHUS_DIR names another elenchus (extension) checkout, for its testbed.
const TESTBED = join(process.env.ELENCHUS_DIR || join(ROOT, '..', 'elenchus'), 'testbed');
const INPUT_DIR = join(ROOT, 'scripts', 'samples-input');
const OUT_DIR = join(ROOT, 'src', 'data', 'samples');

/** @param {string} toml @param {string} key */
export function tomlString(toml, key) {
  const m = toml.match(new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, 'm'));
  if (!m) throw new Error(`${key} not found in wrangler.toml`);
  return m[1];
}

/** Same shape as the Worker's upstream config: first model is `model`. */
export function readUpstream(wranglerPath = WRANGLER) {
  const toml = readFileSync(wranglerPath, 'utf8');
  const models = tomlString(toml, 'UPSTREAM_MODEL').split(',').map((s) => s.trim()).filter(Boolean);
  if (models.length === 0) throw new Error('UPSTREAM_MODEL parsed to zero entries');
  return { url: tomlString(toml, 'UPSTREAM_URL'), models };
}

/** The Worker's Anthropic tier config: URL and model from the same wrangler.toml. */
export function readAnthropic(wranglerPath = WRANGLER) {
  const toml = readFileSync(wranglerPath, 'utf8');
  const url = tomlString(toml, 'ANTHROPIC_URL').trim();
  const model = tomlString(toml, 'ANTHROPIC_MODEL').trim();
  if (!url) throw new Error('ANTHROPIC_URL is empty in wrangler.toml');
  if (!model) throw new Error('ANTHROPIC_MODEL is empty in wrangler.toml');
  return { url, model };
}

// The Worker's ANTHROPIC_TIMEOUT_MS, so a hung call fails instead of waiting.
const UPSTREAM_TIMEOUT_MS = 60_000;

/** The provider's error type from a non-2xx body, bounded; never anything else from the body. */
async function errorTypeOf(res) {
  try {
    const type = (await res.json())?.error?.type;
    return typeof type === 'string' && /^[a-z_]{1,48}$/.test(type) ? type : null;
  } catch {
    return null;
  }
}

const ANTHROPIC_VERSION = '2023-06-01';

/**
 * The Worker's Anthropic request body, key for key (attemptAnthropic in
 * elenchus-proxy/src/index.js): the system prompt as one cached text block,
 * the other messages, the schema in output_config.format. No temperature, no
 * seed, thinking and effort at their defaults.
 */
export function buildAnthropicBody(prompt, model, text, lang) {
  const { MAX_OUTPUT_TOKENS, analysisSchema, buildMessages } = prompt;
  const messages = buildMessages(text, lang);
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  return {
    model,
    max_tokens: MAX_OUTPUT_TOKENS,
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    messages: messages.filter((m) => m.role !== 'system'),
    output_config: { format: { type: 'json_schema', schema: analysisSchema(lang) } },
  };
}

/** The `text` blocks of a Messages API reply, joined; `thinking` blocks are skipped. */
export function anthropicText(content) {
  if (!Array.isArray(content)) return '';
  return content
    .filter((part) => part?.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('');
}

/**
 * The production prompt module, from the sibling elenchus-proxy repo. A
 * dynamic import, never a static one: a static import fails at module load,
 * which took down every test of this script (and `npm test`) in any checkout
 * without the sibling, including the tests that never touch the prompt.
 *
 * @param {string} [promptPath]
 * @returns {Promise<{ buildMessages: Function, analysisSchema: Function, MAX_OUTPUT_TOKENS: number, SYSTEM_PROMPT: string }>}
 */
export async function loadPrompt(promptPath = PROMPT) {
  if (!existsSync(promptPath)) {
    throw new Error(`${promptPath} not found: the elenchus-proxy repo must be cloned next to this one (../elenchus-proxy)`);
  }
  return import(pathToFileURL(promptPath).href);
}

/**
 * The production score rule (score.mjs in the sibling elenchus-proxy repo),
 * dynamically imported for the same reason as loadPrompt.
 *
 * @param {string} [scorePath]
 * @returns {Promise<{ finalizeAnalysis?: (analysis: any) => { analysis: any, typeMisses: number }, scoreFromFlaws: (flaws: unknown, argues?: unknown) => string, SCORES: string[], MODEL_SCORES?: string[], SCORE_RULE_VERSION: string }>}
 */
export async function loadScoreRule(scorePath = SCORE_RULE) {
  if (!existsSync(scorePath)) {
    throw new Error(`${scorePath} not found: the elenchus-proxy repo must be cloned next to this one (../elenchus-proxy)`);
  }
  return import(pathToFileURL(scorePath).href);
}

/**
 * What the Worker does to an analysis after the shape check: the model's grade
 * moves to `meta.modelScore` and `score` becomes the rule's, computed from the
 * flaw list and the model's `argues` flag (absent reads as argued). `meta` is always
 * overwritten, so a model-emitted one cannot survive. A rule that exports
 * `finalizeAnalysis` (score-v2 and later) is applied whole, as the Worker does:
 * canonical flaw types, the `argues` clamp and the score; a v1 module falls
 * back to the score alone.
 */
export function applyScoreRule(result, rule, servedBy) {
  // What the model may pick: MODEL_SCORES when the rule exports it (the model
  // never emits `unargued`), else the three-grade enum of rule v1.
  const modelScores = rule.MODEL_SCORES ?? ['strong', 'moderate', 'weak'];
  const modelScore = modelScores.includes(result.score) ? result.score : null;
  const meta = { servedBy, modelScore, scoreRule: rule.SCORE_RULE_VERSION };
  if (typeof rule.finalizeAnalysis === 'function') {
    return { ...rule.finalizeAnalysis(result).analysis, meta };
  }
  return {
    ...result,
    score: rule.scoreFromFlaws(result.flaws, result.argues),
    meta,
  };
}

/** The proxy's request body, key for key (elenchus-proxy/src/index.js). */
export function buildRequestBody(prompt, models, text, lang) {
  const { MAX_OUTPUT_TOKENS, SAMPLING, analysisSchema, buildMessages } = prompt;
  if (!SAMPLING) throw new Error('prompt.mjs exports no SAMPLING; the request would not match production');
  return {
    model: models[0],
    ...(models.length > 1 ? { models } : {}),
    max_tokens: MAX_OUTPUT_TOKENS,
    ...SAMPLING,
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'reasoning_analysis', strict: true, schema: analysisSchema(lang) },
    },
    messages: buildMessages(text, lang),
  };
}

/** The proxy's fence-strip (elenchus-proxy/src/index.js). */
export function stripFences(content) {
  return content
    .replace(/^```(?:json)?\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
    .trim();
}

/** `[v2 — …]` tag to the bare `v2` token. @param {string} systemPrompt */
export function promptVersion(systemPrompt) {
  const m = String(systemPrompt).match(/^\[(v\d+)\b/);
  if (!m) throw new Error('prompt version tag not found at the start of SYSTEM_PROMPT');
  return m[1];
}

/**
 * EN input from the testbed page, extracted with the bookmarklet's own
 * extractText() but NOT identical to what the bookmarklet would send: the h1
 * is removed first and stored apart as `title`, because the page shows the
 * title separately (the chip label, the Examples page heading) and repeating
 * it as the first line of `text` would print it twice.
 */
export function loadEnglish(id, testbedDir = TESTBED) {
  const html = readFileSync(join(testbedDir, `${id}.html`), 'utf8');
  const { document } = new JSDOM(html).window;
  const h1 = document.querySelector('h1');
  const title = normalizeText(h1?.textContent);
  h1?.remove();
  return { title, text: extractText(document, '') };
}

/** FR input: committed translation. */
export function loadFrench(id, inputDir = INPUT_DIR) {
  const { title, text } = JSON.parse(readFileSync(join(inputDir, `${id}.fr.json`), 'utf8'));
  return { title, text };
}

function parseArgs(argv) {
  const flags = new Set();
  const positional = [];
  let reason = null;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--reason') { reason = argv[i + 1] ?? ''; i += 1; } else if (a.startsWith('--')) flags.add(a);
    else positional.push(a);
  }
  return { flags, positional, reason };
}

/**
 * @param {string[]} argv
 * @param {object} [deps]
 * @returns {Promise<number>} exit code
 */
export async function run(argv, deps = {}) {
  const {
    env = process.env,
    fetchImpl = globalThis.fetch,
    out = (s) => console.log(s),
    err = (s) => console.error(s),
    outDir = OUT_DIR,
    wranglerPath = env.ELENCHUS_PROXY_DIR ? join(proxyDir(env), 'wrangler.toml') : WRANGLER,
    promptPath = env.ELENCHUS_PROXY_DIR ? join(proxyDir(env), 'src', 'prompt.mjs') : PROMPT,
    scorePath = env.ELENCHUS_PROXY_DIR ? join(proxyDir(env), 'src', 'score.mjs') : SCORE_RULE,
    testbedDir = env.ELENCHUS_DIR ? join(env.ELENCHUS_DIR, 'testbed') : TESTBED,
    inputDir = INPUT_DIR,
    now = () => new Date(),
  } = deps;

  const { flags, positional, reason } = parseArgs(argv);
  let provider = 'anthropic';
  const known = new Set(['--all', '--dry-run', '--force']);
  for (const f of flags) {
    if (f.startsWith('--provider=')) {
      provider = f.slice('--provider='.length);
      if (provider !== 'anthropic' && provider !== 'openrouter') {
        err(`Unknown provider "${provider}": use --provider=anthropic (default) or --provider=openrouter.`);
        return 2;
      }
    } else if (!known.has(f)) { err(`Unknown flag ${f}.`); return 2; }
  }
  const anthropicMode = provider === 'anthropic';

  // A forced re-run overwrites a sample someone already looked at, so it is
  // one named sample at a time: `--all --force` would re-freeze all six.
  if (flags.has('--all') && flags.has('--force')) {
    err('--force re-runs one sample at a time: name it as <id> <lang>, not --all.');
    return 2;
  }

  let jobs;
  if (flags.has('--all')) {
    jobs = IDS.flatMap((id) => LANGS.map((lang) => ({ id, lang })));
  } else {
    const [id, lang] = positional;
    if (!IDS.includes(id) || !LANGS.includes(lang)) {
      err(`Usage: freeze-sample.mjs <${IDS.join('|')}> <${LANGS.join('|')}> [--provider=anthropic|openrouter] [--dry-run] [--force --reason "<text>"] | --all [--dry-run]`);
      return 2;
    }
    jobs = [{ id, lang }];
  }
  if (reason !== null && !flags.has('--force')) {
    err('--reason only makes sense with --force.');
    return 2;
  }
  if (flags.has('--force') && !(reason && reason.trim())) {
    err('--force requires --reason "<why this run is allowed>". The first run that passes validation is the sample.');
    return 2;
  }

  const dry = flags.has('--dry-run');
  const keyName = anthropicMode ? 'ANTHROPIC_API_KEY' : 'OPENROUTER_API_KEY';
  if (!dry && !String(env[keyName] ?? '').trim()) {
    err(`${keyName} is not set. Put it inline on the command (${keyName}=... node scripts/freeze-sample.mjs ...); `
      + `do not export it in your shell (an exported ANTHROPIC_API_KEY changes Claude Code's billing there) and do not put it in a file.`);
    return 2;
  }

  // Every input is loaded and checked before the first network call: a bad
  // input later in the list used to exit 2 after the earlier jobs had already
  // made paid calls and written their files.
  const inputs = new Map();
  for (const { id, lang } of jobs) {
    const label = `${id}.${lang}`;
    let input;
    try {
      input = lang === 'en' ? loadEnglish(id, testbedDir) : loadFrench(id, inputDir);
    } catch (e) {
      err(`${label}: cannot load the input (${e.message}).`);
      return 2;
    }
    if (typeof input.title !== 'string' || !input.title.trim() || typeof input.text !== 'string') {
      err(`${label}: the input has no title or no text.`);
      return 2;
    }
    // The Worker slices to MAX_TEXT_LENGTH and refuses a trimmed text under
    // MIN_TEXT_LENGTH (elenchus-proxy/src/index.js:166-169); it does not trim.
    input.text = input.text.slice(0, MAX_TEXT_LENGTH);
    if (input.text.trim().length < MIN_TEXT_LENGTH) {
      err(`${label}: the text is shorter than ${MIN_TEXT_LENGTH} characters; the Worker would refuse it.`);
      return 2;
    }
    inputs.set(label, input);
  }

  let upstream;
  let prompt;
  let version;
  let rule;
  try {
    upstream = anthropicMode ? readAnthropic(wranglerPath) : readUpstream(wranglerPath);
    prompt = await loadPrompt(promptPath);
    version = promptVersion(prompt.SYSTEM_PROMPT);
    rule = await loadScoreRule(scorePath);
  } catch (e) {
    err(`Cannot read the production config: ${e.message}`);
    return 2;
  }

  let failures = 0;
  for (const { id, lang } of jobs) {
    const file = join(outDir, `${id}.${lang}.json`);
    const label = `${id}.${lang}`;
    const input = inputs.get(label);

    if (dry) {
      out(`=== ${label} ===`);
      out(`title: ${input.title}`);
      out('text:');
      out(input.text);
      out(`POST ${upstream.url}`);
      out('request body:');
      const dryBody = anthropicMode
        ? buildAnthropicBody(prompt, upstream.model, input.text, lang)
        : buildRequestBody(prompt, upstream.models, input.text, lang);
      out(JSON.stringify(dryBody, null, 2));
      continue;
    }

    let attempt = 1;
    let rerunReason = null;
    if (existsSync(file)) {
      if (!flags.has('--force')) {
        err(`${label}: ${file} already exists. The first run that passes validation is the sample; re-run only with --force --reason "<text>".`);
        failures += 1;
        continue;
      }
      let previous = 1;
      try { previous = Number(JSON.parse(readFileSync(file, 'utf8')).attempt) || 1; } catch { previous = 1; }
      attempt = previous + 1;
      rerunReason = reason.trim();
    }

    try {
      const res = await fetchImpl(upstream.url, anthropicMode
        ? {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': env.ANTHROPIC_API_KEY,
            'anthropic-version': ANTHROPIC_VERSION,
          },
          body: JSON.stringify(buildAnthropicBody(prompt, upstream.model, input.text, lang)),
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        }
        : {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          },
          body: JSON.stringify(buildRequestBody(prompt, upstream.models, input.text, lang)),
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
      if (!res.ok) {
        const type = await errorTypeOf(res);
        throw new Error(`upstream answered HTTP ${res.status}${type ? ` (${type})` : ''}`);
      }
      const data = await res.json();
      if (anthropicMode && (data?.stop_reason === 'refusal' || data?.stop_reason === 'max_tokens')) {
        throw new Error(`the model stopped with ${data.stop_reason}`);
      }
      const content = anthropicMode ? anthropicText(data?.content) : data?.choices?.[0]?.message?.content;
      if (!content) throw new Error('empty response');
      let result;
      try {
        result = JSON.parse(stripFences(content));
      } catch {
        throw new Error('response is not parseable JSON');
      }
      if (!looksLikeAnalysis(result)) throw new Error('response failed looksLikeAnalysis');
      const servedBy = typeof data.model === 'string' ? data.model : null;
      if (!servedBy) throw new Error('response carries no model field, so servedBy cannot be recorded');

      const record = {
        id,
        lang,
        title: input.title,
        text: input.text,
        translated: lang === 'fr',
        result: applyScoreRule(result, rule, servedBy),
        servedBy,
        requestedModels: anthropicMode ? [upstream.model] : upstream.models,
        promptVersion: version,
        date: now().toISOString().slice(0, 10),
        attempt,
        rerunReason,
      };
      const problems = validateSampleFile(record);
      if (problems.length > 0) throw new Error(`record invalid: ${problems.join('; ')}`);
      mkdirSync(outDir, { recursive: true });
      writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
      out(`${label}: written (${servedBy}, attempt ${attempt}).`);
    } catch (e) {
      err(`${label}: FAILED, nothing written (${e.message}).`);
      failures += 1;
    }
  }
  return failures > 0 ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then((code) => process.exit(code));
}
