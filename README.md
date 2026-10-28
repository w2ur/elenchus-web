<!-- portfolio
name: "Elenchus"
tagline_fr: "L'outil de raisonnement de la suite Untilt — collez un texte, obtenez une analyse de sa rigueur logique, sans compte ni extension."
tagline_en: "The reasoning tool in the Untilt suite — paste text, get a reasoning analysis back, no account or extension needed."
facts_fr: "Site statique Astro, sans backend propre : appelle le Worker Cloudflare qui alimente déjà l'extension Elenchus. Membre de la suite Untilt, dont il partage l'habillage visuel et l'en-tête vers untilt.app. Trois portes d'entrée — champ de collage, bookmarklet, extension."
facts_en: "Static Astro site with no backend of its own — calls the same Cloudflare Worker that already powers the Elenchus extension. A member of the Untilt suite, sharing its visual shell and wordmark header linking to untilt.app. Three ways in: paste box, bookmarklet, extension."
-->

# Elenchus

Paste a text and see what in it is well argued and what isn't: a reasoning quality analyzer, not a fact-checker.

**Status:** maintained · public · live at **[elenchus.untilt.app](https://elenchus.untilt.app)** (English and [French](https://elenchus.untilt.app/fr/)), no account, nothing to install.

[![Site status](https://img.shields.io/website?url=https%3A%2F%2Felenchus.untilt.app&label=elenchus.untilt.app)](https://elenchus.untilt.app)
[![Chrome extension version](https://img.shields.io/chrome-web-store/v/bodfmokjnmkkdobfcnfbplnbplgdbfgl?label=Chrome%20extension)](https://chromewebstore.google.com/detail/elenchus/bodfmokjnmkkdobfcnfbplnbplgdbfgl)
[![Last commit](https://img.shields.io/github/last-commit/w2ur/elenchus-web)](https://github.com/w2ur/elenchus-web/commits/main)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/front-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/media/front-light.png">
  <img src="docs/media/front-light.png" alt="The Elenchus front page: the headline 'Does this argument hold up?' over a lede saying Elenchus does not check facts, a paste box with three example chips, and beside it a saved run of an essay against remote work rated WEAK, with the caveat that a tight argument on false premises scores well.">
</picture>

## Why

The name comes from the Greek *elenchos* (examination, refutation), Socrates' method of inquiry. I use AI to assess the reasoning and logic of my own newsletter texts, since it hardly becomes me to use bad arguments, at least in writing; my intuition is that the closer an idea is to being true, the more it should be able to stand on good arguments. Elenchus will not tell you whether something is true or false: it tries to identify what in a discourse is well argued and what isn't. ([The full story](https://william.revah.paris/en/stories/elenchus/).)

## What it does

Paste an article, a post or any argument, and Elenchus returns a summary, an overall reasoning grade, each flaw it found (named, quoted and explained, with a severity), and the text's strengths. The grade is computed from the flaws by a fixed rule, not picked by the model.

![Clicking the "On founders and mornings" example chip: the text fills the box and its saved result appears, rated MODERATE, with three flaws listed: hasty generalization, survivorship bias, appeal to authority.](docs/media/try-example.gif)

There are three ways in: the paste box on the site, a bookmarklet that sends the page you are reading (or the passage you selected) to the analyzer, and the [Chrome extension](https://chromewebstore.google.com/detail/elenchus/bodfmokjnmkkdobfcnfbplnbplgdbfgl), which has its own allowance and takes your own API key.

**Limits, stated plainly.**

- It judges reasoning, not facts: a tight argument on false premises scores well.
- The site runs on a free model tier, with a deliberately small daily allowance per visitor and across everyone; the numbers are on the site. Model providers may log and train on what you paste, so avoid confidential text.
- The bookmarklet is measured on Chrome only; Firefox and Safari are untested, and the install page says so.

## Run locally

    npm install
    cp .env.example .env
    npm run dev

The two `PUBLIC_` variables in `.env.example` are public by design. The placeholders are enough to build and to browse the saved examples; a live analysis needs the real keys. Tests: `npm run build && npm test` (build first, some tests read `dist/`).

## Deploy

Netlify builds and deploys on every push to `main`, running `npm run build && npm test`, so a failing test stops the deploy. The site has no backend of its own: analysis comes from the `elenchus-proxy` Cloudflare Worker, a separate repo, behind a Cloudflare Turnstile check.

## Documentation

- [Architecture](docs/architecture.md): the Worker, the Untilt house shell, the pages and redirects, the bookmarklet, social cards.
- [Development, testing and deployment](docs/development.md): env, the test suite, the build-time env gate, the label drift-check.
- [Saved samples](docs/samples.md): how the example runs are frozen, re-run and rescored.
- [`CLAUDE.md`](CLAUDE.md): the rules an agent working here must follow.

## License

All rights reserved. The fonts under `public/fonts/` keep their own SIL Open Font License 1.1.

---

Made with care by [William](https://william.revah.paris).
