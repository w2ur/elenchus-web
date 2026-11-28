#!/usr/bin/env node
// Rescores the frozen samples offline, from the flaws they already store.
//
// The Worker computes the grade from the flaw list and the model's `argues`
// flag (elenchus-proxy/src/score.mjs; its version is `meta.scoreRule`) instead of letting the model pick it. A sample
// frozen before that carries the model's own grade, so it can disagree with
// the grade the live site would now give the same flaws. Re-freezing would
// spend paid requests and re-roll the flaws; this rewrites only the grade:
// `result.score = scoreFromFlaws(result.flaws, result.argues)`, with the old grade kept as
// `result.meta.modelScore` (and `servedBy: null`, since the request is not
// replayed) beside `scoreRule`, the same additive `meta` the Worker returns.
// Nothing else in the record changes: not `attempt`, not `rerunReason`.
//
// The rule is imported from the sibling elenchus-proxy repo (or from the
// checkout named by ELENCHUS_PROXY_DIR, e.g. a worktree), not copied,
// dynamically and on the run path only (as freeze-sample.mjs does).
//
// Usage:
//   node scripts/rescore-samples.mjs            rewrite the samples (idempotent)
//   node scripts/rescore-samples.mjs --check    change nothing; verify that every
//                                               sample satisfies
//                                               result.score === scoreFromFlaws(result.flaws, result.argues)
//                                               and meta.scoreRule is the rule's version
//
// Exit: 0 healthy (written, or every sample consistent), 1 a finding (--check
// found a mismatch, or a file is unreadable/invalid), 2 could not run.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { validateSampleFile } from '../src/lib/samples.js';
import { loadScoreRule, applyScoreRule } from './freeze-sample.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLES_DIR = join(ROOT, 'src', 'data', 'samples');

/**
 * @param {Record<string, any>} record a parsed sample file
 * @param {{ scoreFromFlaws: Function, SCORES: string[], SCORE_RULE_VERSION: string }} rule
 * @returns {{ record: Record<string, any>, changed: boolean }}
 */
export function rescoreRecord(record, rule) {
  const { result } = record;
  const computed = rule.scoreFromFlaws(result.flaws, result.argues);
  if (result.meta?.scoreRule === rule.SCORE_RULE_VERSION && result.score === computed) {
    return { record, changed: false };
  }
  // A sample already carrying `meta` keeps the model's own grade and the
  // serving model it recorded: only the grade and the rule version move.
  // applyScoreRule would read the stored (computed) score as the model's.
  if (result.meta && typeof result.meta === 'object') {
    const meta = { ...result.meta, scoreRule: rule.SCORE_RULE_VERSION };
    return { record: { ...record, result: { ...result, score: computed, meta } }, changed: true };
  }
  return { record: { ...record, result: applyScoreRule(result, rule, null) }, changed: true };
}

/**
 * @param {string[]} argv
 * @param {object} [deps]
 * @returns {Promise<number>} exit code
 */
export async function run(argv, deps = {}) {
  const {
    out = (s) => console.log(s),
    err = (s) => console.error(s),
    samplesDir = SAMPLES_DIR,
    env = process.env,
    scorePath = env.ELENCHUS_PROXY_DIR ? join(env.ELENCHUS_PROXY_DIR, 'src', 'score.mjs') : undefined,
  } = deps;

  const check = argv.includes('--check');
  const unknown = argv.filter((a) => a !== '--check');
  if (unknown.length > 0) {
    err(`Unknown argument ${unknown[0]}. Usage: rescore-samples.mjs [--check]`);
    return 2;
  }

  let rule;
  try {
    rule = await loadScoreRule(scorePath);
  } catch (e) {
    err(`Cannot load the score rule: ${e.message}`);
    return 2;
  }

  const files = existsSync(samplesDir)
    ? readdirSync(samplesDir).filter((f) => f.endsWith('.json')).sort()
    : [];
  if (files.length === 0) {
    err(`No sample files under ${samplesDir}: nothing to ${check ? 'check' : 'rescore'}.`);
    return 2;
  }

  let findings = 0;
  for (const name of files) {
    const file = join(samplesDir, name);
    let record;
    try {
      record = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      err(`${name}: unreadable (${e.message}).`);
      findings += 1;
      continue;
    }
    const problems = validateSampleFile(record);
    if (problems.length > 0) {
      err(`${name}: invalid sample (${problems.join('; ')}).`);
      findings += 1;
      continue;
    }

    const computed = rule.scoreFromFlaws(record.result.flaws, record.result.argues);
    if (check) {
      const storedRule = record.result.meta?.scoreRule;
      if (record.result.score !== computed) {
        err(`${name}: MISMATCH, stored ${record.result.score}, scoreFromFlaws gives ${computed}.`);
        findings += 1;
      } else if (storedRule !== rule.SCORE_RULE_VERSION) {
        err(`${name}: STALE RULE, meta.scoreRule is ${storedRule ?? 'absent'}, the rule is ${rule.SCORE_RULE_VERSION}.`);
        findings += 1;
      } else {
        out(`${name}: ok (${computed}).`);
      }
      continue;
    }

    const { record: next, changed } = rescoreRecord(record, rule);
    if (!changed) {
      out(`${name}: already ${computed}, unchanged.`);
      continue;
    }
    writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
    out(`${name}: ${record.result.score} -> ${computed} (model score kept as meta.modelScore).`);
  }
  return findings > 0 ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then((code) => process.exit(code));
}
