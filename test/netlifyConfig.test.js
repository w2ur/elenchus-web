// @vitest-environment node
// netlify.toml is what actually gates a deploy; nothing else reads it.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const toml = readFileSync(join(ROOT, 'netlify.toml'), 'utf8');

describe('netlify build command', () => {
  const command = /^\s*command\s*=\s*"([^"]*)"/m.exec(toml)?.[1] ?? '';

  it('builds first, then runs the tests, so a failing test stops the deploy', () => {
    const steps = command.split('&&').map((s) => s.trim());
    expect(steps).toEqual(['npm run build', 'npm test']);
  });

  it('never runs test:samples, whose siblings do not exist on the builder', () => {
    expect(command).not.toContain('test:samples');
  });
});
