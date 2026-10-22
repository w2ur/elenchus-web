// socialMeta.js — the Open Graph / Twitter card tags of one page, as plain
// data so Layout.astro renders them and a test can pin them without an Astro
// rendering context. The image is a screenshot of a saved run (the front
// page's sample frame), one per language: public/og-en.png, public/og-fr.png.

const IMAGE_SIZE = { width: 1200, height: 630 };

const IMAGE_ALT = {
  en: 'An Elenchus analysis of a saved text: the reasoning score and the logical flaws found, each quoted.',
  fr: 'Une analyse Elenchus d’un texte enregistré : le score de raisonnement et les failles logiques repérées, chacune citée.',
};

const LOCALE = { en: 'en_US', fr: 'fr_FR' };

/**
 * @param {{ lang: string, title: string, description: string, canonical: string | null, site: URL | string }} p
 * @returns {{ og: Array<[string, string]>, twitter: Array<[string, string]> }}
 *   `[name, content]` pairs: og -> `<meta property>`, twitter -> `<meta name>`.
 */
export function socialMeta({ lang, title, description, canonical, site }) {
  const l = lang === 'fr' ? 'fr' : 'en';
  const other = l === 'fr' ? 'en' : 'fr';
  const image = new URL(`/og-${l}.png`, site).href;
  /** @type {Array<[string, string]>} */
  const og = [
    ['og:type', 'website'],
    ['og:site_name', 'Elenchus'],
    ['og:title', title],
    ['og:description', description],
    ['og:locale', LOCALE[l]],
    ['og:locale:alternate', LOCALE[other]],
    ['og:image', image],
    ['og:image:width', String(IMAGE_SIZE.width)],
    ['og:image:height', String(IMAGE_SIZE.height)],
    ['og:image:alt', IMAGE_ALT[l]],
  ];
  if (canonical) og.splice(2, 0, ['og:url', canonical]);
  /** @type {Array<[string, string]>} */
  const twitter = [
    ['twitter:card', 'summary_large_image'],
    ['twitter:title', title],
    ['twitter:description', description],
    ['twitter:image', image],
    ['twitter:image:alt', IMAGE_ALT[l]],
  ];
  return { og, twitter };
}
