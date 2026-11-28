// @vitest-environment node
//
// A saved run graded `unargued` (SampleResult.astro, the build-time path):
// the badge says "Nothing to refute" / "Rien à réfuter" and the page carries no
// flaws heading, no "no flaws" line and no flaw card. Rendered through Astro's
// container API like test/sampleResult.test.js.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import SampleResult from '../src/components/SampleResult.astro';
import { strings } from '../src/lib/strings.js';

function sample(lang, result) {
  return {
    id: '3-short', lang, title: 'T', text: 'x', translated: lang === 'fr',
    result, servedBy: 'example/model', requestedModels: ['example/model'],
    promptVersion: 'v3', date: '2026-11-28', attempt: 1, rerunReason: null,
  };
}

let container;
beforeAll(async () => { container = await AstroContainer.create(); });

async function frame(s) {
  const html = await container.renderToString(SampleResult, { props: { sample: s } });
  return new JSDOM(`<!doctype html><body>${html}</body>`).window.document.querySelector('.house-sample');
}

describe.each(['en', 'fr'])('SampleResult.astro, unargued (%s)', (lang) => {
  const T = strings[lang];
  const unargued = { summary: 'A story.', score: 'unargued', argues: false, flaws: [], strengths: [] };

  it('names the state and draws no flaws section', async () => {
    const f = await frame(sample(lang, unargued));
    expect(f.querySelector('.score-badge').className).toBe('score-badge unargued');
    expect(f.querySelector('.score-badge').textContent).toBe(T.scores.unargued);
    const headings = [...f.querySelectorAll('.result-heading')].map((h) => h.textContent.trim());
    expect(headings).toEqual([T.summaryHeading]);
    expect(f.querySelector('.no-flaws')).toBeNull();
    expect(f.querySelector('.flaw-card')).toBeNull();
  });

  it('an argued result with no flaws keeps its heading and its "no flaws" line', async () => {
    const f = await frame(sample(lang, { ...unargued, score: 'strong', argues: true }));
    expect([...f.querySelectorAll('.result-heading')].map((h) => h.textContent.trim())).toContain(T.flawsHeading);
    expect(f.querySelector('.no-flaws')).not.toBeNull();
  });
});
