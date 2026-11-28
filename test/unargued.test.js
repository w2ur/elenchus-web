// The `unargued` grade: a text that argues no general claim gets no grade, and
// the panel says "Nothing to refute" instead of "strong". The Worker computes
// the grade (elenchus-proxy/src/score.mjs); this site only has to tolerate and
// label it, on screen (render.js), in a saved run (SampleResult.astro) and in
// the Markdown export — and never let a hostile `unargued` hide flaws.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { analysisView, clearResult, flawTypeLabel, renderAnalysis } from '../src/lib/render.js';
import { toMarkdown } from '../src/lib/exportMarkdown.js';
import { strings } from '../src/lib/strings.js';

const unargued = { summary: 'A personal story, not an argument.', score: 'unargued', argues: false, flaws: [], strengths: [] };
const flaw = { type: 'Hasty generalization', quote: 'q', explanation: 'e', severity: 'minor' };
const date = new Date(Date.UTC(2026, 10, 28));

function buildElements() {
  document.body.innerHTML = `
    <p id="result-summary"></p>
    <span id="result-score"></span>
    <h2 id="flaws-heading">Flaws <span id="flaws-count"></span></h2>
    <p id="no-flaws" hidden></p>
    <div id="flaws-list"></div>
    <div id="strengths-section" hidden><ul id="strengths-list"></ul></div>
  `;
  const $ = (id) => document.getElementById(id);
  return {
    summaryEl: $('result-summary'),
    scoreBadgeEl: $('result-score'),
    flawsHeadingEl: $('flaws-heading'),
    flawsCountEl: $('flaws-count'),
    noFlawsEl: $('no-flaws'),
    flawsListEl: $('flaws-list'),
    strengthsSectionEl: $('strengths-section'),
    strengthsListEl: $('strengths-list'),
  };
}

describe.each(['en', 'fr'])('unargued on screen (%s)', (lang) => {
  const T = strings[lang];
  let els;
  beforeEach(() => { els = buildElements(); });

  it('labels the badge and shows no flaws heading, no "no flaws" line and no cards', () => {
    renderAnalysis(unargued, els, T);
    expect(els.scoreBadgeEl.textContent).toBe(lang === 'en' ? 'nothing to refute' : 'rien à réfuter');
    expect(els.scoreBadgeEl.className).toBe('score-badge unargued');
    expect(els.summaryEl.textContent).toBe(unargued.summary);
    expect(els.flawsHeadingEl.hidden).toBe(true);
    expect(els.noFlawsEl.hidden).toBe(true);
    expect(els.flawsListEl.children).toHaveLength(0);
  });

  it('never reads as "strong"', () => {
    renderAnalysis(unargued, els, T);
    expect(els.scoreBadgeEl.textContent.toLowerCase()).not.toMatch(/strong|solide/);
  });

  it('keeps the flaws heading and the flaws when an unargued score arrives WITH flaws', () => {
    renderAnalysis({ ...unargued, flaws: [flaw] }, els, T);
    expect(els.scoreBadgeEl.textContent).toBe(T.scores.unknown);
    expect(els.scoreBadgeEl.className).toBe('score-badge');
    expect(els.flawsHeadingEl.hidden).toBe(false);
    expect(els.flawsListEl.children).toHaveLength(1);
  });

  it('an argued result with no flaws keeps its heading and its "no flaws" line', () => {
    renderAnalysis({ summary: 's', score: 'strong', flaws: [], strengths: [] }, els, T);
    expect(els.flawsHeadingEl.hidden).toBe(false);
    expect(els.noFlawsEl.hidden).toBe(false);
  });

  it('a later argued result brings the heading back, and clearResult restores it', () => {
    renderAnalysis(unargued, els, T);
    renderAnalysis({ summary: 's', score: 'weak', flaws: [flaw], strengths: [] }, els, T);
    expect(els.flawsHeadingEl.hidden).toBe(false);
    renderAnalysis(unargued, els, T);
    clearResult(els);
    expect(els.flawsHeadingEl.hidden).toBe(false);
  });
});

describe('analysisView', () => {
  it('flags the unargued state only with an empty flaw list', () => {
    expect(analysisView(unargued, strings.en).unargued).toBe(true);
    const hostile = analysisView({ ...unargued, flaws: [flaw] }, strings.en);
    expect([hostile.unargued, hostile.score]).toEqual([false, 'unknown']);
    expect(analysisView({ ...unargued, score: 'strong' }, strings.en).unargued).toBe(false);
  });
});

describe('flawTypeLabel', () => {
  it('translates a listed English name on the French page and passes the rest through', () => {
    expect(flawTypeLabel('Straw man', strings.fr)).toBe('Homme de paille');
    expect(flawTypeLabel('Straw man', strings.en)).toBe('Straw man');
    expect(flawTypeLabel('Invented type', strings.fr)).toBe('Invented type');
  });

  it('does not resolve a hostile type through Object.prototype', () => {
    expect(flawTypeLabel('toString', strings.fr)).toBe('toString');
    expect(flawTypeLabel('__proto__', strings.fr)).toBe('__proto__');
  });

  it('labels all 21 types of the closed v3 list', () => {
    expect(Object.keys(strings.fr.flawTypes)).toHaveLength(21);
    expect(strings.fr.flawTypes['Analyzer manipulation']).toBe('Manipulation de l’analyseur');
  });
});

describe('unargued in the Markdown export', () => {
  it.each([
    ['en', 'Nothing to refute', 'No argument to examine: nothing to refute.'],
    ['fr', 'Rien à réfuter', 'Aucun argument à examiner : rien à réfuter.'],
  ])('%s: names the state, has no flaws heading and prints only its line', (lang, label, none) => {
    const md = toMarkdown(unargued, { lang, date });
    expect(md).toContain(`\n${label}\n`);
    expect(md).toContain(`\n${none}\n`);
    expect(md).not.toMatch(/## (Flaws|Failles)/);
    expect(md).not.toMatch(/\n(Strong|Solide)\n/);
  });

  it('an argued result with no flaws keeps the plain "None found."', () => {
    const md = toMarkdown({ summary: 's', score: 'strong', flaws: [], strengths: [] }, { lang: 'en', date });
    expect(md).toMatch(/\n## Flaws\nNone found\.\n/);
  });
});

describe('flaw types in the Markdown export', () => {
  const withType = (type) => ({ summary: 's', score: 'weak', flaws: [{ ...flaw, type }], strengths: [] });

  it('translates a listed type in French', () => {
    expect(toMarkdown(withType('Straw man'), { lang: 'fr', date })).toContain('### Homme de paille (minor)');
  });

  it('keeps the raw name in English, for an unknown type and for a hostile one', () => {
    expect(toMarkdown(withType('Straw man'), { lang: 'en', date })).toContain('### Straw man (minor)');
    expect(toMarkdown(withType('Invented type'), { lang: 'fr', date })).toContain('### Invented type (minor)');
    expect(toMarkdown(withType('toString'), { lang: 'fr', date })).toContain('### toString (minor)');
  });
});

describe('hardened toMarkdown', () => {
  it('labels an unargued score that arrives with flaws as Unknown and still lists the flaws and the Flaws heading', () => {
    const md = toMarkdown({ ...unargued, flaws: [flaw] }, { lang: 'en', date });
    expect(md).toMatch(/\n## Reasoning score\nUnknown\n/);
    expect(md).toContain('## Flaws');
    expect(md).toContain('### Hasty generalization (minor)');
    expect(md).not.toContain('Nothing to refute');
  });

  it('survives a null or non-object flaw entry', () => {
    const md = toMarkdown({ summary: 's', score: 'weak', flaws: [null, flaw], strengths: [] }, { lang: 'en', date });
    expect(md).toContain('### Hasty generalization (minor)');
  });

  it('writes the Strengths heading only when there is a strength', () => {
    expect(toMarkdown({ summary: 's', score: 'strong', flaws: [], strengths: [] }, { lang: 'en', date })).not.toContain('## Strengths');
    const md = toMarkdown({ summary: 's', score: 'strong', flaws: [], strengths: ['Clear.'] }, { lang: 'en', date });
    expect(md).toMatch(/\n## Strengths\n- Clear\.\n/);
    expect(md).not.toMatch(/\n{3,}/);
  });
});

describe('toMarkdown, malformed fields', () => {
  it('drops blank and non-string strengths before deciding whether to write the heading', () => {
    const md = toMarkdown({ summary: 's', score: 'strong', flaws: [], strengths: ['', '  ', 5, null] }, { lang: 'en', date });
    expect(md).not.toContain('## Strengths');
  });

  it('a non-string flaw type becomes an empty label, not "undefined" or a number', () => {
    const md = toMarkdown({ summary: 's', score: 'weak', flaws: [{ ...flaw, type: 42 }], strengths: [] }, { lang: 'fr', date });
    expect(md).toContain('###  (minor)');
    expect(md).not.toMatch(/42|undefined/);
  });
});

describe('print stylesheet', () => {
  it('pins the neutral badge (unargued, unknown) to black-on-white like the graded ones', () => {
    const css = readFileSync('src/styles/global.css', 'utf8');
    const print = css.slice(css.indexOf('@media print'));
    expect(print).toContain('.score-badge:not(.strong):not(.moderate):not(.weak)');
  });
});
