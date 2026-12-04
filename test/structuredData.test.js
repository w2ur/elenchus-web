// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webAppJsonLd, jsonLdText } from '../src/lib/structuredData.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('webAppJsonLd', () => {
  it('describes Elenchus as a free web application with its store listing', () => {
    const d = webAppJsonLd({ lang: 'fr', description: 'D', url: 'https://elenchus.untilt.app/fr/' });
    expect(d['@type']).toBe('WebApplication');
    expect(d.name).toBe('Elenchus');
    expect(d.description).toBe('D');
    expect(d.isAccessibleForFree).toBe(true);
    expect(d.sameAs[0]).toMatch(/chromewebstore\.google\.com\/detail\/elenchus\/.+\?hl=fr$/);
  });

  it('cannot close its script element early', () => {
    expect(jsonLdText({ description: '</script><b>' })).not.toContain('</script>');
  });

  // The other store URLs live as literals in three components; this one must
  // name the same listing.
  it('names the same store listing as the landing page', () => {
    const landing = readFileSync(join(ROOT, 'src/components/Landing.astro'), 'utf-8');
    const id = landing.match(/detail\/elenchus\/([a-z]+)\?/)?.[1];
    expect(id).toBeTruthy();
    expect(webAppJsonLd({ lang: 'en', description: '', url: '' }).sameAs[0]).toContain(`/${id}?`);
  });
});

// The built front pages carry the node; skipped loudly, never passed, without a build.
describe('built front pages carry the WebApplication node', () => {
  for (const page of ['dist/index.html', 'dist/fr/index.html']) {
    const file = join(ROOT, page);
    it(`${page}`, () => {
      if (!existsSync(file)) throw new Error(`${page} not found — run \`npm run build\` first; this check verified nothing.`);
      const html = readFileSync(file, 'utf-8');
      const m = html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/);
      expect(m).toBeTruthy();
      const data = JSON.parse(m[1]);
      expect(data.name).toBe('Elenchus');
      expect(data.description.length).toBeGreaterThan(40);
    });
  }
});
