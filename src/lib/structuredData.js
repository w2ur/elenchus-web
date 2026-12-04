// The schema.org description of Elenchus, emitted as JSON-LD on the front
// pages so a search or answer engine reading the structured data learns what
// the tool is, that it is free, and that a Chrome extension exists. Plain
// data, no Astro context, so a test can read it directly.
//
// Two entities, each with a fixed @id: the web tool (the same @id untilt.app's
// homepage gives it, so both sites describe one entity, in either language)
// and the extension, which is separate software and so never a `sameAs` of
// the web tool. No aggregateRating or review is given, so Google's rich-result
// test will call the node incomplete: it is meant for any structured-data
// reader, not for a rich result, and no rating may be invented to pass it.

export const CHROME_WEB_STORE_ID = 'bodfmokjnmkkdobfcnfbplnbplgdbfgl';
export const WEB_APP_ID = 'https://elenchus.untilt.app/#app';
export const EXTENSION_ID = 'https://elenchus.untilt.app/#extension';

export function webAppJsonLd({ lang, description, url }) {
  const free = { '@type': 'Offer', price: '0', priceCurrency: 'USD' };
  return [
    {
      '@context': 'https://schema.org',
      '@id': WEB_APP_ID,
      '@type': 'WebApplication',
      name: 'Elenchus',
      url,
      description,
      inLanguage: lang,
      applicationCategory: 'ProductivityApplication',
      operatingSystem: 'Any (web)',
      offers: free,
      isAccessibleForFree: true,
      isPartOf: { '@type': 'WebSite', name: 'Untilt', url: 'https://untilt.app' },
      publisher: { '@type': 'Person', name: 'William Revah', url: 'https://william.revah.paris' },
    },
    {
      '@context': 'https://schema.org',
      '@id': EXTENSION_ID,
      '@type': 'SoftwareApplication',
      name: 'Elenchus for Chrome',
      url: `https://chromewebstore.google.com/detail/elenchus/${CHROME_WEB_STORE_ID}`,
      applicationCategory: 'BrowserApplication',
      operatingSystem: 'Chrome',
      offers: free,
      isAccessibleForFree: true,
      publisher: { '@type': 'Person', name: 'William Revah', url: 'https://william.revah.paris' },
    },
  ];
}

// For a <script type="application/ld+json">: `<` escaped so no description
// can close the script element early.
export function jsonLdText(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
