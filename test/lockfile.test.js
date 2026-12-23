// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { packages } = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));

/** @param {string} name @returns {string[]} */
function lockedVersions(name) {
  return Object.keys(packages)
    .filter((path) => path.endsWith(`node_modules/${name}`))
    .map((path) => packages[path].version);
}

/** @param {string} version @param {string} floor */
function isAtLeast(version, floor) {
  return version.localeCompare(floor, 'en', { numeric: true }) >= 0;
}

describe('the locked dev server', () => {
  // Regression: fix(deps) of 2026-12-23 — GHSA-p4f5-76q4-ffq7: Vite 8.3.0 to
  // 8.3.6 served with `--host` ran code sent by anyone on the same network.
  // Fixed in Vite 8.3.7 through Rolldown 1.2.17.
  it.each([
    ['vite', '8.3.7'],
    ['rolldown', '1.2.17'],
  ])('%s is %s or later', (name, floor) => {
    const versions = lockedVersions(name);
    expect(versions).not.toHaveLength(0);
    for (const version of versions) expect(isAtLeast(version, floor), `${name} ${version}`).toBe(true);
  });
});
