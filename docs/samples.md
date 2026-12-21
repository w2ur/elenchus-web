# Saved samples

`src/data/samples/<id>.<lang>.json` holds real Elenchus analyses of the
testbed texts (`1-sound`, `2-mixed`, `3-short`, in `en` and `fr`). They are
rendered as examples on the Untilt sites and in full on `/examples/`. They are
frozen by a script, never written by hand.

All six files are frozen. If a language ever has none, `/examples/` falls back
to an empty state that says the runs are being prepared, carries `noindex`,
and has no nav item (`src/pages/examples.astro`, `src/components/ToolNav.astro`).

## Freezing a sample

    ANTHROPIC_API_KEY=sk-ant-... node scripts/freeze-sample.mjs --all

Run it in your own terminal; the key is read from the environment only, and
is given inline on each command rather than exported (an exported
`ANTHROPIC_API_KEY` changes Claude Code's billing in that shell). The default
provider is Anthropic, the free tier's primary; `--provider=openrouter` (with
`OPENROUTER_API_KEY`) freezes through the old OpenRouter chain instead. A run
needs the sibling checkouts `~/Dev/elenchus-proxy` and `~/Dev/elenchus` (it
exits 2 naming the missing one).

The script loads the prompt module dynamically, so `npm test` runs its pure
tests (arguments, validation, refusals) in any checkout; the tests that send
the production request or read the testbed (`*.samples.test.js`) run under
`npm run test:samples`, fail one by one, each naming the missing sibling, and
never skip.

It sends the production request (prompt, schema, token cap, `ANTHROPIC_URL` and
`ANTHROPIC_MODEL` from `elenchus-proxy/wrangler.toml`; the system prompt as one
`cache_control` block, no temperature and no seed), strips code fences the way the Worker does,
and writes a file only if the answer passes `looksLikeAnalysis`. Each file
records `servedBy` (the model that actually answered), `promptVersion`,
`date`, `attempt` and `rerunReason`.

- One sample: `node scripts/freeze-sample.mjs 2-mixed en`.
- `--reason` without `--force` is an error, and so is `--force` with `--all`
  (a forced re-run names one `<id> <lang>`).
- `--force` on a file that does not exist yet is just a first run (attempt 1,
  no reason stored).
- `--dry-run` prints the extracted texts and the exact request body (never
  the headers) without calling the network or needing a key.
- Existing samples are re-run one at a time, each with `--force --reason`;
  `--all` refuses a file that already exists.
- A refusal or a `max_tokens` stop writes nothing and exits 1.

English inputs are extracted from `~/Dev/elenchus/testbed/<id>.html` with
`src/lib/extract.js` (the title is stored apart from the text). French inputs
are committed translations in `scripts/samples-input/<id>.fr.json`, and their
samples carry `translated: true`.

## Re-run rule

The first run that passes validation is the sample. An existing file is never
overwritten unless a run failed validation or the owner rejected it for a
stated reason, in which case:

    node scripts/freeze-sample.mjs 2-mixed en --force --reason "<why>"

The reason is stored in the file, `attempt` increments, and the label shown
next to the sample must stay accurate. Saved output is AI-generated: name the
model (`servedBy`) wherever it is shown.

## The grade is computed, not picked

The Worker overwrites the model's `score` with `scoreFromFlaws`
(`elenchus-proxy/src/score.mjs`) and adds
`meta: { servedBy, modelScore, scoreRule }`, where `scoreRule` names the rule
version. `freeze-sample.mjs` does the same
and sends the production request for its provider (Anthropic: no sampling
parameters; OpenRouter: `SAMPLING`, temperature 0 and a fixed seed), so a
sample's `result.score` is always the rule applied to its `result.flaws`, with
the model's own grade in `result.meta.modelScore`. Samples frozen before the
rule were rescored offline, without a request, by:

    node scripts/rescore-samples.mjs          # rewrite from the stored flaws (idempotent)
    npm run check:sample-scores               # --check: exit 1 if any sample disagrees with the rule

The rule is imported from the sibling `~/Dev/elenchus-proxy`, so both need it
cloned next to this repo. The `2-mixed` files are byte-copied into
`untilt/client/src/data/elenchus-sample.{en,fr}.json`; rescoring moved their
sha256 pins here, so re-sync the copies and their pins there.

## How a sample is shown

A sample is shown with `src/components/SampleResult.astro`
(`<SampleResult sample={…} />`), which renders it into the static HTML at
build time through the same `analysisView()` (`src/lib/render.js`) the live
result uses, under the provenance label "Saved run · <date> · <servedBy> ·
prompt <promptVersion> · AI-generated" (French twin in `src/lib/strings.js`).

On the front page, `src/lib/samples.js` reads the files at build time, from
each page's frontmatter, and only that page's language: `2-mixed` fills the
slot beside the input card, and `2-mixed`, `3-short` and `1-sound` become the
"Try an example" chips. A chip loads its sample from data embedded in the page
(no network call): the text goes in the box and the result in the result
panel, under the same provenance label, which the next live analysis clears.
If a language has no files, the build prints a note and the page renders
neither the slot nor the chips; a file that exists but is malformed fails the
build.
