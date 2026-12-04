// The schema.org description of Elenchus, emitted as JSON-LD on the front
// pages so a search or answer engine reading the structured data learns what
// the tool is, that it is free, and that a Chrome extension exists. Plain
// data, no Astro context, so a test can read it directly.

export const CHROME_WEB_STORE_ID = 'bodfmokjnmkkdobfcnfbplnbplgdbfgl';

export function webAppJsonLd({ lang, description, url }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Elenchus',
    url,
    description,
    inLanguage: lang,
    applicationCategory: 'ProductivityApplication',
    operatingSystem: 'Any (web); Chrome extension',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    isAccessibleForFree: true,
    sameAs: [`https://chromewebstore.google.com/detail/elenchus/${CHROME_WEB_STORE_ID}?hl=${lang}`],
    isPartOf: { '@type': 'WebSite', name: 'Untilt', url: 'https://untilt.app' },
    publisher: { '@type': 'Person', name: 'William Revah', url: 'https://william.revah.paris' },
  };
}

// For a <script type="application/ld+json">: `<` escaped so no description
// can close the script element early.
export function jsonLdText(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
