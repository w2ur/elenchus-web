---
name: elenchus-web-palette
description: Changing an accent, link or badge colour in elenchus-web, or adding a new filled control — the measured contrast ratios behind --accent/--link/--on-accent/--on-score-*, why the fill/text split exists, why a streak sits on the stone, and the retired teal family a regression must not reintroduce. Also the house shell itself — the house.css/global.css split and the @geometry block, the stone and the streak (.house-stone, .house-streak, the #rub filter), the header's tool-chrome contract, the self-hosted @font-face rule and its public/_headers cache rule, and vite.build.cssTarget. Load before editing a colour token in src/styles/global.css or src/styles/house.css, before touching the streak, HouseHeader.astro, ToolNav.astro, public/fonts/ or public/_headers, or before reading the numbers out of test/houseShell.test.js.
---

# The elenchus-web palette, and why each value is what it is

CLAUDE.md keeps the two rules a session must see unprompted (a fill takes
`--on-accent`; `--accent` as text is a bug). `test/houseShell.test.js` is the
source of truth for every number — what follows is why they are those numbers.

**House v3, « Le trait » (2026-11-28): Elenchus is gold.** The fill
`--accent` is `#C8992F` in both schemes, and it is a pale metal: white on it
is 2.61:1, so the ink every fill carries, `--on-accent`, is `#1B1710` in both
schemes (6.84:1). `--accent-hover` moves the fill one step lighter
(`#D4A747`, 8.00:1 with the same ink). As text the gold is 2.61:1 on the white
bench, so **text takes `--link`**: `#7C5B0E` light (6.25:1 on white, 4.87:1
on `--tint-strong`, the worst surface a hovered control paints) and `#E3BE5F`
dark (10.72:1 on the page, 7.15:1 on `--tint-strong` over a card).
`--link-hover` goes further from the ground: `#5F450A` light, `#EDD08A` dark.

The same 2.61:1 rules out the gold as a **non-text indicator** on the bench
(3:1 floor): focus rings and the paste-box ring are `--link`, never
`--accent`. And it is why **every streak is drawn on the stone**
(`.house-stone`, `#24292B`, where gold is 5.64:1): a streak's length is data,
so it is a graphic that must clear 3:1. The saved run's flaws sit on a strip
of the stone inside the white sample frame; the waiting streak sits on a small
stone. The Analyze button's own edge on white is not an indicator — its label
names it.

**The status scale stays semantic** and is not the accent. Each coloured
score badge reads a scheme-paired ink token, `--on-score-strong|moderate|weak`,
declared in the four token blocks: ink `#16191A` on every fill except light
`--score-weak` (`#dc2626`), which takes white (4.83:1; ink there is 3.66:1).
The no-flaws line is green TEXT, and `#16a34a` is 3.30:1 on white, so it reads
`--score-strong-text` (`#15803d` light, 5.02:1; `#4ade80` dark).

**Retired, and pinned absent** from every stylesheet, the favicon, the layout
and the components (`RETIRED_HEX` in `houseShell.test.js`): the v1 teal
`#4F8A8B`/`#3D6D6E`/`#6FB3B4`/`#8EC4C5`, the v2 teal ramp
`#1E7A76`/`#176763`/`#5FC2BC`/`#0F5552`/`#7FD0CB` (`#176763` was also
`--band`, now retired for the shell's `--stone`), and `#0F1117`, the v2 dark
ground that was also the cover and the hard-coded badge ink.

## The house shell: stylesheets, the stone, the streak, header, fonts

CLAUDE.md keeps the guards (read `house.css`'s header first, the
`@geometry` block is byte-identical, no shell token in `global.css`, a
replaced font gets a new filename). What follows is the detail behind them.

Two stylesheets, and the split is the point. `src/styles/house.css` is the
Untilt house shell — the font, surfaces, the stone, the `.house` lockup and
the streak — an **adapted copy** of `untilt/client/src/styles/house.css`.
Read its header before touching it: it names what deliberately differs (dark
mode here is `prefers-color-scheme` for the system default, plus
`:root.light`/`:root.dark` classes set by the theme toggle; the chapeau
cover is omitted; a print light palette is added) and records why there is no
`sync-house.sh`. One block breaks that "adapted, not verbatim" rule on
purpose: the `/* @geometry */` `:root` rule, copied byte-identical from
untilt's `house.css` comments included, because the numbers are the whole
point (contract §8). Diff it against untilt's after either side changes:
`diff <(sed -n '/^\/\* @geometry \*\//,/^}/p' src/styles/house.css) <(sed -n '/^\/\* @geometry \*\//,/^}/p' ~/Dev/untilt/client/src/styles/house.css)`.
`test/houseShell.test.js` derives each token's name from the block itself
and asserts it is actually referenced somewhere. `src/styles/global.css`
imports `house.css` and holds only what is Elenchus's own — the gold accent,
the status scale and its inks. A shell token re-declared in `global.css`
would win on source order and diverge silently, so the test fails if one
appears there.

`astro.config.mjs` pins `vite.build.cssTarget` to Tailwind v4's browser floor
(Safari 16.4 / Chrome 111 / Firefox 128) — the same target untilt sets, for
the same reason (an old target makes Lightning CSS fold a modern color
function into an opaque pre-target fallback).

**The streak.** `.house-streak` is a flat bar whose `width` is
`calc(var(--len) * 1%)`, roughened by one static SVG displacement filter,
`#rub`. The filter is drawn ONCE per page by `Layout.astro` as a zero-size,
absolutely positioned SVG — never `display:none`, which can take the filter
out of the render tree and leave `filter: url(#rub)` drawing nothing. Its
colour is read as `--streak`, then `--accent`, and never declared in the
shell. The saved run's lengths come from `src/lib/streaks.js` (each quote's
length against the longest), never typed.

**The wait** is `.house-streak-wait` on a small stone in `#loading-state`:
one streak rubbed in, loop after loop (1.4s), never filling — no percentage,
no bar, no step count, because nothing about this wait is measurable. Under
`prefers-reduced-motion` every streak is drawn whole and static: the bar's
resting state carries no `clip-path`, so removing the animation leaves the
full streak rather than a blank.

The header (`.house-bar > .house` — the full-width sticky bar wrapping the
`--col` inner row, rendered by `src/components/HouseHeader.astro`, not
`Layout.astro` — the layout only mounts it) follows the suite's tool-chrome
contract (`docs/house-contract.md` in the untilt repo, §1): lockup · nav ·
theme · language, in that fixed order, with the language toggle living in
the header itself rather than only in the footer. The wordmark links to
`houseUrl` in `src/lib/strings.js` (`https://untilt.app/` for English,
`https://untilt.app/fr/` for French — a real prerendered page on the
chapeau, not a language guess); the other-language link (header and footer
both) is derived by `src/lib/twin.js`'s `twinFor(lang, path)`, so the two
can't disagree about where it points. `src/components/ToolNav.astro` is the
nav — Analyze, Examples (rendered only when the page's language has a saved
run, `hasSamples()`), Bookmarklet, Extension — and doubles as the
mobile bottom bar (§6): one `<nav>` carries both `.tool-nav` and
`.tool-nav-bar`, and CSS alone decides which look applies at a given width
(see that file's comment for why, and `test/houseShell.test.js`'s "the
contract header" for the pin). The one family, **Schibsted Grotesk** (variable, wght 400–800, latin
subset, from the fontsource package), is self-hosted from `public/fonts/`
rather than linked from fonts.googleapis.com — a render-blocking Google Fonts
request measured Lighthouse performance at 94/100, against a >=95 gate. Its
one `@font-face` lives in `src/styles/house.css`. **The file is
byte-identical to untilt's `client/public/fonts/schibsted-grotesk-latin.woff2`
today** (`cmp`), but like the surface tokens it is hand-copied with no
cross-repo drift check. Its licence ships beside it as
`OFL-schibsted-grotesk.txt` (a new name for the same immutable-cache reason
below).

**Self-hosting also moved the caching onto us.** Astro fingerprints
`_astro/*`, but `public/fonts/*` are copied through unhashed, so under
Netlify's default `cache-control: public,max-age=0,must-revalidate` they
would revalidate on every navigation. `public/_headers` sets `/fonts/*` to
`max-age=31536000, immutable`; because the filenames are not fingerprinted,
**replacing a font means a new filename, not new bytes at the old one**.
That header only exists at the Netlify edge — `astro preview` does not apply
`_headers`, so verify it after a deploy with `curl -I
https://elenchus.untilt.app/fonts/schibsted-grotesk-latin.woff2`, never
locally.
