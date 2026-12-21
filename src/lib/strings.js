// User-facing strings for the analyzer pages (/analyze, /fr/analyze).
//
// This is this repo's own table, not a copy of
// ~/Dev/elenchus/i18n/strings.js — the two pages, audiences and flows are
// different (no settings page, no provider choice, no chrome.storage). The
// only place these two tables are required to agree is the
// severity/score *labels*, because those describe the same enum values the
// Worker returns to both surfaces; scripts/check-labels-sync.sh is the
// automated drift-check between them. Wording for `severities`/`scores` is
// matched by hand to the severities/scores entries of
// ~/Dev/elenchus/i18n/strings.js (EN and FR tables) — cited by name, not
// line: that's a different repo, moving independently — so the same
// analysis reads identically on both surfaces. The free-tier disclosure is
// this site's own one-line note (freeTierLine), not the extension's
// freeTierNotice* sentence, which points at a settings page this site does
// not have.
//
// Plain JS with JSDoc, not TypeScript — see CLAUDE.md.

const EN_NUM = new Intl.NumberFormat('en-US');
const FR_NUM = new Intl.NumberFormat('fr-FR');

export const strings = {
  en: {
    houseLabel: 'Untilt',
    houseUrl: 'https://untilt.app/',

    heading: 'Elenchus',
    subtitle: 'Paste text, get a reasoning analysis back.',
    textareaLabel: 'Text to analyze',
    textareaPlaceholder: 'Paste an article, post or argument to examine its reasoning…',
    // A count carries its unit and a thousands separator: "0 / 15000" read as
    // a bare ratio with no idea what was being counted.
    charCount: (count, max) => `${EN_NUM.format(count)} / ${EN_NUM.format(max)} characters`,
    minLengthWarning: 'Enter at least 50 characters to analyze.',
    // The textarea itself has maxlength=15000 (mirroring the Worker's own
    // MAX_TEXT_LENGTH), so browsers refuse to type or paste past the cap —
    // this message explains why typing/pasting stopped working, not a
    // post-hoc truncation.
    maxLengthWarning: 'You have reached the 15,000-character limit for one analysis.',

    // Shown when the bookmarklet had to cut the page's text to fit. Stated
    // on arrival, not after the analysis: the reader did not type this text
    // and has no way to see what was left behind — and on the fragment
    // transport the box arrives exactly at the cap, so the character
    // counter alone would look like a coincidence rather than a cut.
    handoffTruncated:
      'This page had more than 15,000 characters, so only the beginning was brought over. Edit the text below if the part you wanted to examine is missing.',

    // The one-line free-tier note in the input card's footer row (owner
    // decision 17, 2026-10-10: the bordered notice box above the form became
    // this line). Ruling R4: the free-tier provider "may log and train on"
    // the text, the cautious wording /privacy carries too. The Details link
    // is built in Analyzer.astro from the policy URL further down plus
    // "#elenchus-web", never written out here: check-privacy-sync.sh
    // (assertion 5) counts the lines of this file naming that key, so even
    // this comment must not spell it.
    // Read as one sentence: freeTierLine, then the freeTierOwnKey link (the
    // extension's store page), then freeTierEnd. The two halves keep the
    // advice the old notice gave: no confidential text, or bring your own key.
    freeTierLine: 'Free tier: model providers may log and train on this text, so avoid confidential text, or',
    freeTierOwnKey: 'use your own key in the Elenchus extension',
    freeTierEnd: '.',
    freeTierDetails: 'Details',

    // The input card's toolbar. Each chip is labelled with its sample's own
    // `title` (the testbed page's h1, or the committed FR translation's).
    examplesLabel: 'Try an example',

    // The false-premises caveat, next to the score on a live result and on a
    // saved one. Same claim as exportMarkdown.js's caveat line, without its
    // em dash (test/firstScreen.test.js pins the two to each other).
    scoreCaveat: 'Elenchus checks reasoning, not facts: a tight argument on false premises scores well here.',

    // The canonical privacy policy: ONE document for the whole Untilt house —
    // Doxa, this site and the extension — served at untilt.app/privacy and
    // written from untilt's client/src/data/privacy.json. It used to be a pair
    // of Astro pages in william-revah-paris; those are now 301s. This site's
    // use of Cloudflare Turnstile is disclosed there, in the section about
    // this surface, separately from the extension, which does not use it.
    // The slashed form is the one that serves 200; the unslashed form 301s.
    // Guarded by check-privacy-sync.sh in the elenchus repo, which asserts
    // this value, the extension's and PRIVACY.md's are the same string.
    privacyLabel: 'Privacy',
    privacyUrl: 'https://untilt.app/privacy/',

    // The footer's link to this page's twin in the other language, written
    // in the language it leads TO — the only form a reader who cannot read
    // this page recognises.
    otherLangLabel: 'Français',

    // The three-state theme toggle (src/lib/theme.js, ThemeToggle.astro).
    // themeLabel is the button's accessible name before any client script
    // has run (prerendered markup, and the fallback if JS never loads); the
    // client script then swaps in themeSystem/Light/Dark so a screen reader
    // announces the CURRENT state, updated on every click.
    themeLabel: 'Theme',
    themeSystem: 'System theme',
    themeLight: 'Light theme',
    themeDark: 'Dark theme',

    // ToolNav.astro (the contract header's nav, docs/house-contract.md §1 in
    // the untilt repo). navLabel names the nav landmark itself — "Elenchus",
    // the product, not translated (matches `heading` above). navAnalyseHref
    // is `/` since sub-project 2c, Task 3 made the front page the analyzer.
    navLabel: 'Elenchus',
    navAnalyseHref: '/',
    navExamplesHref: '/examples/',
    // US spelling, like every other English string here ("Analyze" button,
    // "analyzing"): the nav said "Analyse" beside an "Analyze" button.
    navAnalyse: 'Analyze',
    navExamples: 'Examples',
    navBookmarklet: 'Bookmarklet',
    navExtension: 'Extension',

    analyzeBtn: 'Analyze',
    retryBtn: 'Retry',
    newAnalysisBtn: 'Analyze again',

    // Names the method, never progress — nothing about this wait is
    // measurable, so nothing about it is claimed. No percentage, no step
    // count, no progress bar (same rule the extension follows).
    loadingMessage: 'Analyzing the reasoning in this text. This can take up to a minute.',

    truncationWarning:
      'This text was too long to analyze in full. Only the first ~15,000 characters were sent to the model — the analysis may miss points from later sections.',
    summaryHeading: 'Summary',
    flawsHeading: 'Flaws',
    // The saved run's flaws drawn as streaks (SampleResult.astro): the
    // list's accessible name says what the lengths encode.
    streaksLabel: 'Flaws found, each bar as long as its quote',
    noFlaws: 'No reasoning flaws detected.',
    strengthsHeading: 'Strengths',

    // The provenance line over a saved run (SampleResult.astro, through
    // render.js sampleProvenance()). Owner decision 8 (2026-10-10): saved
    // model output is republished only labelled AI-generated and naming the
    // model that served it, wherever it is shown. The values come from the
    // sample file as written by scripts/freeze-sample.mjs.
    sampleLabel: (date, model, prompt) => `Saved run · ${date} · ${model} · prompt ${prompt} · AI-generated`,
    // Only a translated sample shows this; FR samples are the translated
    // ones today (translated from the English testbed), but the line follows
    // the sample's own `translated` flag, so EN carries a neutral twin.
    sampleTranslated: 'Text translated from the original',

    scores: { strong: 'strong', moderate: 'moderate', weak: 'weak', unargued: 'nothing to refute', unknown: 'unknown' },
    severities: { minor: 'minor', significant: 'significant', critical: 'critical' },

    // The export controls above a result (src/lib/exportMarkdown.js).
    exportLabel: 'Export',
    exportCopy: 'Copy as Markdown',
    exportCopied: 'Copied',
    exportDownload: 'Download .md',
    exportPrint: 'Print / PDF',

    // Two different Turnstile situations, and they must not share copy.
    //
    // `errTurnstileUnsolved` is the one where the widget IS on the page and
    // simply has not been completed — "complete the challenge" names an
    // action the visitor can actually take, and Retry is the right next
    // step after taking it.
    //
    // `errTurnstileBlocked*` is the one where challenges.cloudflare.com
    // never loaded at all (uBlock Origin, Firefox strict tracking
    // protection, a corporate proxy): there is no widget on the page, so
    // asking someone to "complete the verification challenge" points at
    // something that does not exist, and Retry cannot change the outcome.
    // The claim that the extension needs no challenge is true, not
    // reassurance: the Worker runs zero siteverify calls on the extension's
    // path (an invariant pinned by a call counter in
    // elenchus-proxy/test/turnstile.test.js — cited by name, not line).
    errTurnstileUnsolved: 'Please complete the verification challenge before analyzing.',

    errTurnstileBlockedText:
      "The verification challenge could not load, so this text cannot be analyzed here. That is almost always a content blocker or a strict privacy mode blocking challenges.cloudflare.com — allowing it for this site is the way through. If that is not an option, the ",
    errTurnstileBlockedLink: 'Chrome extension',
    errTurnstileBlockedEnd: ' runs the same analysis with no challenge at all.',

    // The three honest failure states from src/lib/errorState.js. A dry
    // per-IP bucket is the ordinary state of this service on a good day —
    // the web surface allows only 2 analyses/day per IP, service-wide only
    // 150/day — so this is a first-impression surface for most visitors,
    // not a rare error path. Each state names the real numbers and the real
    // next step rather than a generic "something went wrong". No
    // percentage, no step count, no claimed wait that cannot be measured —
    // "resets at 00:00 UTC" is stated because it is true (verified against
    // elenchus-proxy/src/rate-limiter.js's currentDay(), which is
    // ISO-8601/UTC), not because it sounds reassuring.
    errIpText: 'Your 2 free analyses on this site today are used. The ',
    errIpLink: 'Chrome extension',
    errIpEnd: ' gives you 21 a day, and lets you bring your own API key for unlimited use.',

    errServiceText:
      "The free demo has reached today's service-wide limit — everyone is turned away right now, not just you. It resets at 00:00 UTC. Until then, try the ",
    errServiceLink: 'Chrome extension',
    errServiceEnd:
      ', which has its own separate allowance and lets you bring your own API key for unlimited use — or just come back tomorrow.',

    // Deliberately makes no claim about whether retrying will help — that
    // is not knowable from here. Covers both an actual network failure and
    // an upstream failure the Worker itself could not resolve.
    errNetworkText:
      "Could not reach the analysis service — this may be your connection, or a temporary problem on our end. Retrying may or may not help; there's no way to tell from here.",

    errForbidden: 'This request was rejected by the analysis service.',
    errGeneric: 'Something went wrong while analyzing this text. Try again.',
    errInvalidResponse: 'The analysis service returned an unexpected response. Try again.',
  },

  fr: {
    houseLabel: 'Untilt',
    houseUrl: 'https://untilt.app/fr/',

    heading: 'Elenchus',
    subtitle: 'Collez un texte, obtenez une analyse de sa rigueur logique.',
    textareaLabel: 'Texte à analyser',
    textareaPlaceholder: 'Collez un article, un post ou une argumentation pour en examiner le raisonnement…',
    charCount: (count, max) => `${FR_NUM.format(count)} / ${FR_NUM.format(max)} caractères`,
    minLengthWarning: 'Saisissez au moins 50 caractères pour lancer l’analyse.',
    maxLengthWarning: 'Vous avez atteint la limite de 15 000 caractères pour une analyse.',

    // Voir le commentaire du bloc `en`.
    handoffTruncated:
      'Cette page dépassait 15 000 caractères : seul le début a été repris. Modifiez le texte ci-dessous si le passage que vous vouliez examiner en est absent.',

    // Voir le commentaire du bloc `en`.
    freeTierLine: 'Version gratuite : les fournisseurs de modèles peuvent enregistrer ce texte et s’en servir pour l’entraînement ; évitez donc les textes confidentiels, ou',
    freeTierOwnKey: 'utilisez votre propre clé dans l’extension Elenchus',
    freeTierEnd: '.',
    freeTierDetails: 'Détails',

    examplesLabel: 'Essayer un exemple',

    scoreCaveat: 'Elenchus vérifie le raisonnement, pas les faits : un argument serré sur des prémisses fausses obtient un bon score ici.',

    // Voir le commentaire du bloc `en` : la politique est liée, jamais
    // recopiée ici. La version française vit sous /fr/.
    privacyLabel: 'Confidentialité',
    privacyUrl: 'https://untilt.app/fr/privacy/',

    // Voir le commentaire du bloc `en`.
    otherLangLabel: 'English',

    // Voir le commentaire du bloc `en`.
    themeLabel: 'Thème',
    themeSystem: 'Thème du système',
    themeLight: 'Thème clair',
    themeDark: 'Thème sombre',

    // See the EN block. navAnalyseHref carries the /fr prefix here because,
    // unlike Layout.astro's own `path` prop, this is the actual href the
    // reader clicks — it must land on the French front page.
    navLabel: 'Elenchus',
    navAnalyseHref: '/fr/',
    navExamplesHref: '/fr/examples/',
    navAnalyse: 'Analyser',
    navExamples: 'Exemples',
    navBookmarklet: 'Bookmarklet',
    navExtension: 'Extension',

    analyzeBtn: 'Analyser',
    retryBtn: 'Réessayer',
    newAnalysisBtn: 'Analyser à nouveau',

    loadingMessage: 'Analyse du raisonnement de ce texte en cours. Cela peut prendre jusqu’à une minute.',

    truncationWarning:
      'Ce texte était trop long pour être analysé en entier. Seuls les ~15 000 premiers caractères ont été envoyés au modèle — l’analyse peut passer à côté de points situés plus loin.',
    summaryHeading: 'Résumé',
    flawsHeading: 'Failles',
    streaksLabel: 'Failles relevées, chaque trait aussi long que sa citation',
    noFlaws: 'Aucune faille de raisonnement détectée.',
    strengthsHeading: 'Points forts',

    sampleLabel: (date, model, prompt) => `Analyse enregistrée · ${date} · ${model} · prompt ${prompt} · générée par IA`,
    sampleTranslated: "Texte traduit de l'original anglais",

    scores: { strong: 'solide', moderate: 'modéré', weak: 'faible', unargued: 'rien à réfuter', unknown: 'inconnu' },
    // The model's flaw types are the closed English list of the v3 prompt
    // (enforced by an enum in the Worker's schema); the French label comes
    // from this table, keyed by the English name, with the raw name as the
    // fallback (render.js flawTypeLabel). Hand-copied from the extension's
    // `flawTypes` in i18n/strings.js, which is the source; check-labels-sync.sh
    // compares the two.
    flawTypes: {
      'Non sequitur': 'Non-séquitur',
      'Circular reasoning': 'Raisonnement circulaire',
      'False dilemma': 'Faux dilemme',
      'Hasty generalization': 'Généralisation hâtive',
      'Slippery slope': 'Pente glissante',
      'Correlation as causation': 'Corrélation prise pour causalité',
      'Post hoc ergo propter hoc': 'Post hoc ergo propter hoc',
      'Single cause fallacy': 'Cause unique',
      'Reversed causation': 'Causalité inversée',
      'Cherry-picking': 'Sélection biaisée des faits',
      'Anecdote as proof': 'Anecdote comme preuve',
      'Appeal to authority': 'Appel à l’autorité',
      'Survivorship bias': 'Biais du survivant',
      'Moving the goalposts': 'Déplacement des critères',
      'Straw man': 'Homme de paille',
      'Ad hominem': 'Attaque ad hominem',
      'Appeal to emotion': 'Appel à l’émotion',
      'Appeal to nature/tradition': 'Appel à la nature ou à la tradition',
      'Loaded question': 'Question tendancieuse',
      'Whataboutism': 'Diversion',
      'Analyzer manipulation': 'Manipulation de l’analyseur',
    },
    severities: { minor: 'mineure', significant: 'significative', critical: 'critique' },

    // Voir le commentaire du bloc `en`.
    exportLabel: 'Exporter',
    exportCopy: 'Copier en Markdown',
    exportCopied: 'Copié',
    exportDownload: 'Télécharger le .md',
    exportPrint: 'Imprimer / PDF',

    // See the EN block for why these are two states and not one.
    errTurnstileUnsolved: 'Merci de compléter la vérification avant de lancer l’analyse.',

    errTurnstileBlockedText:
      "La vérification n’a pas pu se charger : impossible d’analyser ce texte ici. C’est presque toujours un bloqueur de contenu ou un mode de confidentialité strict qui bloque challenges.cloudflare.com — l’autoriser sur ce site est la solution. Si ce n’est pas envisageable, l’",
    errTurnstileBlockedLink: 'extension Chrome',
    errTurnstileBlockedEnd: ' effectue la même analyse sans aucune vérification.',

    // See the EN block for why these exist and why the UTC reset is stated.
    errIpText: 'Vos 2 analyses gratuites du jour sur ce site sont épuisées. L’',
    errIpLink: 'extension Chrome',
    errIpEnd: ' vous en donne 21 par jour, et vous permet d’utiliser votre propre clé API pour un usage illimité.',

    errServiceText:
      'La version de démonstration gratuite a atteint son plafond quotidien — tout le monde est refusé en ce moment, pas seulement vous. Tout repart à 00:00 UTC. En attendant, essayez l’',
    errServiceLink: 'extension Chrome',
    errServiceEnd:
      ', qui dispose de son propre quota et permet d’utiliser votre propre clé API pour un usage illimité — ou revenez simplement demain.',

    errNetworkText:
      "Impossible de joindre le service d'analyse — cela peut venir de votre connexion, ou d'un problème temporaire de notre côté. Réessayer peut aider ou non ; impossible de le savoir d'ici.",

    errForbidden: 'Cette requête a été rejetée par le service d’analyse.',
    errGeneric: 'Une erreur est survenue pendant l’analyse de ce texte. Réessayez.',
    errInvalidResponse: 'Le service d’analyse a renvoyé une réponse inattendue. Réessayez.',
  },
};
