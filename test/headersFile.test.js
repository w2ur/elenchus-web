// @vitest-environment node
// public/_headers is copied verbatim into dist/ and Netlify reads it; nothing
// else in the repo would notice a baseline header going missing.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** @param {string} text @returns {Map<string, string[]>} path pattern -> header lines */
function parse(text) {
  const rules = new Map();
  let current = null;
  for (const raw of text.split('\n')) {
    if (raw.trim() === '' || raw.trimStart().startsWith('#')) continue;
    if (/^\S/.test(raw)) {
      current = raw.trim();
      rules.set(current, []);
    } else if (current) {
      rules.get(current).push(raw.trim());
    }
  }
  return rules;
}

const rules = parse(readFileSync(join(ROOT, 'public/_headers'), 'utf8'));
const site = rules.get('/*') ?? [];

describe('public/_headers site-wide baseline', () => {
  it('sends nosniff, the referrer policy and frame-ancestors none on every path', () => {
    expect(site).toContain('X-Content-Type-Options: nosniff');
    expect(site).toContain('Referrer-Policy: strict-origin-when-cross-origin');
    expect(site).toContain("Content-Security-Policy: frame-ancestors 'none'");
  });

  it('sends no Cross-Origin-Opener-Policy anywhere: the bookmarklet handoff needs the opener', () => {
    const all = [...rules.values()].flat().join('\n');
    expect(all).not.toMatch(/cross-origin-opener-policy/i);
  });

  // Regression: Netlify served /_astro/ with max-age=0,must-revalidate (live, 2026-12-09);
  // the fingerprinted bundle needs an explicit immutable rule.
  it('serves the fingerprinted /_astro/ bundle immutably', () => {
    expect(rules.get('/_astro/*')).toContain('Cache-Control: public, max-age=31536000, immutable');
  });

  it('keeps the immutable font cache rule', () => {
    expect(rules.get('/fonts/*')).toContain('Cache-Control: public, max-age=31536000, immutable');
  });
});
