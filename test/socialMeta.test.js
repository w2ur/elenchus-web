// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { socialMeta } from '../src/lib/socialMeta.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://elenchus.untilt.app';
const get = (pairs, key) => pairs.find(([k]) => k === key)?.[1];

describe('socialMeta', () => {
  const base = { title: 'T', description: 'D', canonical: `${SITE}/`, site: SITE };

  it('points each language at its own absolute image, locale and url', () => {
    const en = socialMeta({ ...base, lang: 'en' });
    const fr = socialMeta({ ...base, lang: 'fr', canonical: `${SITE}/fr/` });
    expect(get(en.og, 'og:image')).toBe(`${SITE}/og-en.png`);
    expect(get(fr.og, 'og:image')).toBe(`${SITE}/og-fr.png`);
    expect(get(en.og, 'og:locale')).toBe('en_US');
    expect(get(fr.og, 'og:locale')).toBe('fr_FR');
    expect(get(fr.og, 'og:locale:alternate')).toBe('en_US');
    expect(get(fr.og, 'og:url')).toBe(`${SITE}/fr/`);
    expect(get(fr.twitter, 'twitter:image')).toBe(`${SITE}/og-fr.png`);
  });

  it('uses a large-image twitter card and carries the title and description', () => {
    const { og, twitter } = socialMeta({ ...base, lang: 'en' });
    expect(get(twitter, 'twitter:card')).toBe('summary_large_image');
    expect(get(og, 'og:title')).toBe('T');
    expect(get(twitter, 'twitter:description')).toBe('D');
  });

  it('omits og:url when the page has no canonical, rather than emitting it wrong', () => {
    const { og } = socialMeta({ ...base, lang: 'en', canonical: null });
    expect(get(og, 'og:url')).toBeUndefined();
  });

  it('falls back to English for an unknown language', () => {
    expect(get(socialMeta({ ...base, lang: 'de' }).og, 'og:image')).toBe(`${SITE}/og-en.png`);
  });

  it('ships both 1200x630 PNGs the tags point at', () => {
    for (const l of ['en', 'fr']) {
      const p = join(ROOT, 'public', `og-${l}.png`);
      expect(existsSync(p)).toBe(true);
      const buf = readFileSync(p);
      expect(buf.subarray(1, 4).toString()).toBe('PNG');
      expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual([1200, 630]);
    }
  });
});

describe('built pages', () => {
  const pages = { en: 'dist/index.html', fr: 'dist/fr/index.html' };
  const built = Object.values(pages).every((p) => existsSync(join(ROOT, p)));
  if (!built) {
    it('SKIPPED — run `npm run build` first', () => {
      throw new Error('dist/ not found — this check verified nothing; run `npm run build` first.');
    });
    return;
  }
  it.each(Object.entries(pages))('%s front page carries og:image and twitter:card in its own language', (l, p) => {
    const html = readFileSync(join(ROOT, p), 'utf8');
    expect(html).toContain(`<meta property="og:image" content="${SITE}/og-${l}.png"`);
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image"');
  });
  it('robots.txt names the sitemap and sitemap-index lists both languages', () => {
    expect(readFileSync(join(ROOT, 'dist/robots.txt'), 'utf8')).toContain(`Sitemap: ${SITE}/sitemap-index.xml`);
    const map = readFileSync(join(ROOT, 'dist/sitemap-0.xml'), 'utf8');
    expect(map).toContain(`<loc>${SITE}/</loc>`);
    expect(map).toContain(`<loc>${SITE}/fr/</loc>`);
    expect(map).not.toContain('/analyze/');
  });
});
