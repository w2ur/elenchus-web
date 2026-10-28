# Architecture

How the site is put together: what it calls, what it shares with the Untilt
suite, which pages exist, and how the bookmarklet works. Agent rules live in
[`CLAUDE.md`](../CLAUDE.md); this file is the human-readable map.

## No backend of its own

elenchus-web is a static [Astro](https://astro.build) site
(`output: 'static'`): no server, and no framework runtime shipped to the
client beyond what a page needs. It is deployed on
[Netlify](https://www.netlify.com) (free tier).

Analysis comes from the `elenchus-proxy` Cloudflare Worker (a separate repo),
over a `web` surface added specifically for this client and gated by a
[Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) widget.
See `CLAUDE.md` for what that surface can and cannot assume about the caller.

The Worker endpoint is not an env var: it is a public, stable constant in
`src/lib/config.js` (see the comment there for why).

## Member of the Untilt suite

Elenchus is a member of the [Untilt](https://untilt.app/) suite, and shares
its house shell — surface colours, type pairing, wordmark header, the contour
icon and the contour-bloom waiting animation — while keeping its own teal
accent and status colour scale. The shell lives in `src/styles/house.css`, an
adapted copy of untilt's; its header records what differs and why.

The header itself (`src/components/HouseHeader.astro`) follows the suite's
tool-chrome contract: lockup, nav, theme toggle, then language toggle, in that
order, with the same nav (`src/components/ToolNav.astro`: Analyze, Examples,
Bookmarklet, Extension; Examples only once a saved run exists) doubling as a
fixed bottom bar below 768px.

Instrument Sans and DM Sans, self-hosted under `public/fonts/`, are both SIL
Open Font License 1.1 — see `public/fonts/OFL.txt`.

## Pages

Three ways in, in both languages: the paste box on the front page, the
bookmarklet, and the [Chrome
extension](https://chromewebstore.google.com/detail/elenchus/bodfmokjnmkkdobfcnfbplnbplgdbfgl).

| Page | English | French |
|---|---|---|
| Front page = analyzer | `/` | `/fr/` |
| `/analyze` | 301 → `/` | 301 → `/fr/` |
| Examples (saved runs in full) | `/examples` | `/fr/examples` |
| Bookmarklet | `/bookmarklet` | `/fr/bookmarklet` |

The front page is the analyzer. From top to bottom:

- a ToolHero band: the title and a two-line lede that opens on the "does not
  fact-check" disclaimer;
- one input card: the "Try an example" chips, the paste box, and a footer row
  with the character counter, a one-line free-tier note linking to the
  privacy policy's Elenchus web section, and Analyze;
- the Turnstile widget under the card, and a saved sample run beside the card
  from 1024px wide (under it on a phone);
- then the rest of the landing content: a four-panel method band, one card
  per saved run into the Examples page, the bookmarklet and extension, and the
  free-tier limits.

The "reasoning, not facts" caveat sits next to the score on every result,
live or saved.

### Why `/analyze` still exists

`/analyze` and `/fr/analyze` are still real pages under `src/pages/` —
`test/configFailLoud.test.js` hard-codes them as two of the files that import
`src/lib/config.js` from frontmatter (see [development.md](development.md#build))
— but they carry a `noindex` meta, and a forced Netlify redirect
(`netlify.toml`) sends every visitor and the bookmarklet straight to the front
page instead.

## The bookmarklet

The bookmarklet takes the page you are reading — or the passage you selected —
and opens the analyzer (the front page) with it already filled in. It is built
at build time from `src/lib/bookmarkletSource.js`, so it shares its extraction
and handoff code with the site itself rather than being a hand-minified copy.

A Content-Security-Policy does **not** stop it: measured on github.com, whose
`script-src` carries no `'unsafe-inline'`. Chrome implements the CSP 1.0
carve-out for user-supplied scripts. What CSP still governs is anything a
bookmarklet *injects*, and this one injects nothing. Firefox and Safari are
untested, and the install page says so.

## Sharing

Every page carries Open Graph and Twitter card tags in its own language, with
a screenshot of a saved run (`public/og-en.png`, `public/og-fr.png`).
`@astrojs/sitemap` generates `sitemap-index.xml` at build and
`public/robots.txt` points crawlers at it.
