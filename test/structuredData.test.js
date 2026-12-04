// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webAppJsonLd, jsonLdText, CHROME_WEB_STORE_ID, WEB_APP_ID, EXTENSION_ID } from '../src/lib/structuredData.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

describe('webAppJsonLd', () => {
  const [app, ext] = webAppJsonLd({ lang: 'fr', description: 'D', url: 'https://elenchus.untilt.app/fr/' });

  it('describes the web tool as one free WebApplication, whatever the language', () => {
    expect(app['@id']).toBe(WEB_APP_ID);
    expect(app['@type']).toBe('WebApplication');
    expect(app.name).toBe('Elenchus');
    expect(app.description).toBe('D');
    expect(app.isAccessibleForFree).toBe(true);
    expect(app.sameAs).toBeUndefined();
  });

  // untilt.app's homepage describes the same entity; the @id is what merges them.
  it('uses the @id untilt.app gives Elenchus', () => {
    expect(WEB_APP_ID).toBe('https://elenchus.untilt.app/#app');
  });

  it('describes the extension as its own entity at its store listing', () => {
    expect(ext['@id']).toBe(EXTENSION_ID);
    expect(ext['@type']).toBe('SoftwareApplication');
    expect(ext.url).toBe(`https://chromewebstore.google.com/detail/elenchus/${CHROME_WEB_STORE_ID}`);
  });

  // The other store URLs are literals in three components; each must name the same listing.
  for (const component of ['Landing.astro', 'Analyzer.astro', 'ToolNav.astro']) {
    it(`${component} names the same store listing`, () => {
      const src = readFileSync(join(ROOT, 'src/components', component), 'utf-8');
      const ids = [...src.matchAll(/detail\/elenchus\/([a-z]+)\?/g)].map((m) => m[1]);
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) expect(id).toBe(CHROME_WEB_STORE_ID);
    });
  }
});

describe('jsonLdText', () => {
  it('cannot close its script element early', () => {
    expect(jsonLdText({ description: '</script><b>' })).not.toContain('</script>');
  });

  it('round-trips any JSON value and never emits a <', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (x) => {
        const text = jsonLdText(x);
        expect(text).not.toContain('<');
        expect(JSON.parse(text)).toEqual(JSON.parse(JSON.stringify(x)));
      }),
      { numRuns: 1000 },
    );
  });
});

// The built front pages carry exactly one node of each; fails, never passes, without a build.
describe('built front pages carry the Elenchus nodes', () => {
  for (const page of ['dist/index.html', 'dist/fr/index.html']) {
    const file = join(ROOT, page);
    it(`${page}`, () => {
      if (!existsSync(file)) throw new Error(`${page} not found — run \`npm run build\` first; this check verified nothing.`);
      const html = readFileSync(file, 'utf-8');
      const nodes = [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)]
        .flatMap((m) => [JSON.parse(m[1])].flat());
      const apps = nodes.filter((n) => n['@type'] === 'WebApplication');
      expect(apps.length).toBe(1);
      expect(apps[0]['@id']).toBe(WEB_APP_ID);
      expect(apps[0].description.length).toBeGreaterThan(40);
      expect(nodes.filter((n) => n['@id'] === EXTENSION_ID).length).toBe(1);
    });
  }
});
