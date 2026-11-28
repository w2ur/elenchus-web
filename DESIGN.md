# DESIGN.md — Elenchus web (elenchus.untilt.app)

This file records the house's identity: direction « Le trait », chosen by the owner on
2026-11-28. It replaces the 2026-10-10 house (Instrument Serif, italic hero word, pill chips,
contour rings, the teal band). `~/Dev/untilt/docs/house-contract.md` owns the shell (header,
hero band, `@geometry`, type roles, colour by role); where this file and the contract disagree,
the contract wins and this file is the bug. `untilt/DESIGN.md` carries the same **House**
sections word for word (Type, Space & shape, Signature, Refused defaults, House direction); only
the **Tool** sections differ.

Directions and mockup: `~/.claude/prototypes/untilt-touche/` (directions.md, le-trait.html).
The image comes from the Elenchus récit: « la qualité d'une argumentation est une bonne pierre
de touche d'un discours ».

## Read

Reading this as: a paste-and-read instrument that checks whether an argument's conclusions
follow from what came before, for people reading an argument they are unsure of, with the
language of an assayer's bench: the text is rubbed on the stone, and the marks it leaves (its
flaws, quoted) are what is read.

## Domain

- an argument: claim, what supports it, the conclusion it reaches
- a flaw, quoted from the text it was found in, with its severity: the streak the text leaves
- a score that judges structure, not truth ("does not check facts"): the fineness, a grade
- the pasted text, and the box it is pasted into
- elenchus: Socratic cross-examination, the question that exposes the gap
- the touchstone: lydite, matte grey-green black; it does not judge, it takes the mark

## Colour world

Found in the subject:

- lydite grey-green black — the stone; answered by `--stone #24292B`, the hero band
- fine-gold streak — gold rubbed on the stone, the récit's own image for an argument tested;
  answered by Elenchus gold `#C8992F`
- bench white — the assay bench and its bulletin; answered by `--bg #FFFFFF`
- proof-mark red, amber, green — the severity of a flaw and the score's three levels; answered
  by the severity/score scale in `global.css`
- night bench — the same bench after hours; answered by the dark ground `#0E1011`

Refused from the subject: the acid fume's brown-orange (the terracotta family).

Tokens (shell tokens from `src/styles/house.css`, accents from `src/styles/global.css`):

| token | role | light | dark |
|---|---|---|---|
| `--bg` | page ground | `#FFFFFF` | `#0E1011` |
| `--bg-card` | raised surface | `#FFFFFF` | `#171A1B` |
| `--text` | body text | `#16191A` | `#E6E9EA` |
| `--muted` | secondary text (full strength, not opacity) | `#545C60` | `#9AA3A8` |
| `--line` | borders, rules | `#D5DADC` | `#2C3234` |
| `--stone` | the front-page hero band, the waiting stone, the sample's streak strip; scheme-invariant | `#24292B` | `#24292B` |
| `--stone-rim` | the stone's edge (in dark the stone is 1.3:1 on the page, so the rim carries it) | `#24292B` | `#4A5357` |
| `--accent` | Elenchus's fill: Analyze, its streaks | `#C8992F` | `#C8992F` |
| `--on-accent` | ink on the fill (6.84:1) | `#1B1710` | `#1B1710` |
| `--link` | Elenchus's words in its colour, focus rings; never `--accent` as text | `#7C5B0E` | `#E3BE5F` |

The accent fill is a pale metal, so the ink on it is ink in both schemes, never white. Gold is
2.61:1 on the white bench, so it is never text and never an indicator there; a streak is always
drawn on the stone (5.64:1). Light is the default for the use scene (reading at a desk); the
toggle cycles system → light → dark. The stone is the same in both: it is the house's register,
not a theme.

## Type

| role | family | why it fits the Read |
|---|---|---|
| everything | Schibsted Grotesk (variable 400–800, self-hosted) | a newspaper grotesque: arguments are read in print, and one sturdy family keeps the examiner's voice plain |

No serif, no italic display, no second family. Scale (px): 13 label · 14 UI · 16 body ·
19 lede · 30 sample title · 36 card tool name · display `clamp(48px, 7vw, 88px)` at 800.
Tracking: display −0.03em; names −0.02em; everything else the font's default. Labels are
sentence case; there is no uppercase eyebrow.

## Space & shape

Spacing scale (px): 4-step Tailwind scale. 20 card padding (`--space-card`), 24 between a
card's blocks, 56 between page sections.

| role | radius |
|---|---|
| controls, buttons | 4 (`--radius-control`) |
| surfaces, cards, the stone | 6 (`--radius-card`) |
| media | 6 |

No shadows. No pill anywhere.

## Motion

| motion | how often a visitor sees it | duration | easing |
|---|---|---|---|
| a streak being rubbed (waiting for an analysis) | every analysis | 1.4s loop | ease-in-out |
| the saved run's streaks rubbed in | once per page view | 550ms, 90ms stagger | `cubic-bezier(.3,.7,.2,1)` |
| control hover | every hover | short, browser default curve | default |

Reduced motion: streaks render complete; the waiting streak is drawn whole, without looping.

## Signature

The streak: a rubbed bar with a rough edge (one static SVG displacement filter), whose length
encodes a real quantity (a flawed quote's length, a bias's rank). Used where a result is shown
and nowhere else: the homepage door, Elenchus's flaws, Doxa's matched biases, and the waiting
state. Never as decoration.

## Refused defaults

- A1 (Instrument Serif + a body sans) — one grotesque family
- A2 (the one italic word) — refused; hero titles are set in one style
- A3 (capital eyebrows) — refused; labels are sentence case
- A4 / R8 (pill chips and pill buttons, one radius everywhere) — 4px controls, 6px surfaces
- B2 (the contour rings, derived from nothing) — removed; the streak's length is data
- B9 (glow, gradient) — flat metal fills only
- The touchstone's luxury template (black, gold, centred serif) — left-aligned, matte, grotesque

## House direction (shared by both repos, word for word)

- **The first screen proves, then the claim.** Each tool's front page shows a real, saved result
  within the first scroll. A sample is a frozen output of a real run, labelled with what it is,
  its date and the model and prompt version that produced it.
- **The sample frame** (`.house-sample`): a card on `--bg-card`, `--line` hairline,
  `--radius-card`, a label row in `--muted`, the result below. The tool's colour appears only in
  its streaks and its button fill.
- **The same Elenchus run appears on both sites.**
- **The hero band is the stone** on every tool's front page and the homepage: title, lede (the
  content figures as a sentence), nothing else.

## Tool: Elenchus web

- **Band:** the stone, the title, a lede that still says "does not check facts" first and ends
  with what the chips used to say ("Any text, nothing to install, no account."). The
  false-premises caveat sits next to the score.
- **First screen:** one input card. Its toolbar holds "Try an example" buttons (saved texts from
  the owner's testbed); its footer row holds the counter, a one-line free-tier note with a
  Details link, and Analyze in gold. Turnstile sits under that row.
- **Beside the card at 1440, under it at 390:** the shared saved run, in the house sample frame.
  Its flaws are gold streaks on a strip of the stone, one per flaw in the cards' order, each as
  long as its quote (`src/lib/streaks.js`), above the flaw cards that carry the words.
- **Waiting:** one gold streak rubbed on a small stone, looping; no percentage, no step count.
- **Below:** sentence-case section headings; example cards linking to the Examples page; a
  four-panel method band, caption and line only ("Finds the conclusion · Traces what supports it
  · Flags the gap · Scores the whole").
- **Nav:** Analyze, Examples, Bookmarklet, Extension.

## References

The 2026-11-21 pieces study (`~/.claude/prototypes/pieces/elenchus/research.md`): Every
(one voice from the title down, refused its warm ground) and Hemispherical Stacks (the text and
its apparatus in two registers that never mix). Kept from the 2026-10-10 audit: the first screen
is a pre-analysed sample (hemingwayapp.com), example buttons inside the input card
(gptzero.me), the method in four panels (rulebase.co).

## Differs from

| neighbour | its direction in one line | axis this one differs on |
|---|---|---|
| william-revah-paris | cool frame, rooms per project, Public Sans / Hanken | type; signature |
| pogofish | `#0A0A0A` black, vermilion, Archivo | ground (grey-green stone, not black); type |
| ecritoire | light-table blue-grey, Newsreader | type; signature |
| untilt | the same house | none on purpose: one house; it differs only in its accent metal |
