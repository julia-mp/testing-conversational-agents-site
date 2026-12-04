# Visual identity: thesis website

Decided 2026-12-01 after several rounds of exploration. Values live in
[`tokens.css`](tokens.css). The approved prototype is [`blend.html`](blend.html):
use the hero, machine, reading section and kit there as the visual reference.
Ignore its top bar, which only holds comparison switches.

## Concept

A blend of two metaphors:

- **Spot the difference.** Two versions of an agent answer the same input side
  by side, and the changes are marked with a soft diff.
- **The sorting machine.** A response drops through the evaluator "gates" its
  case declares and lands in a pass / warn / fail bin, with the precedence
  rule fail > error > warn > pass.

The hero combines both: compare the versions, then watch version B go through
the machine. That answers the hook: "did it break, or did it just change?"

Tone: playful and toy-like, for a mixed audience (thesis committee, engineers,
general public).

## Color rules

| Role | Light | Dark page | Notes |
|---|---|---|---|
| Page | `#DCF2EF` aqua | `#0C1D21` | |
| Text / outlines | `#06323A` deep teal | `#E3F3F0` text, `#020809` outlines | |
| Primary | `#0C7C8C` lagoon | `#6FD3DC` | selected toggles, links, focus |
| Testing side (warm accent) | `#F7B5CA` rose | same | the only warm color that isn't a status; see rule 2 |
| Rose, soft | `#FDE9EF` | same (inside objects) | reading surfaces of the testing side: fix cards, judge demo, pass^k box |
| Rose, deep | `#B3305F` | `#FF8FB5` | small marks of the testing side: check pins, reply highlights, judge bar |
| Pass | `#2F9E44` | `#4CCB6A` | circle ✓ |
| Warn | `#FFB300` | `#F5BE3D` | triangle ! (dark text on it) |
| Fail | `#E5322D` | `#FF6A5C` | square ✕ |
| Error | `#6B7299` | `#A7B6B8` | dashed circle ? |
| LedgerCore | `#24489E` | `#7B93E8` | |
| Prisma | `#7A45DB` | `#BBA2FF` | |
| Incident Investigator | `#8B5A2B` umber | `#D1A27C` | |

1. **Status is never color alone.** Every status always has its own shape.
2. **Red, amber and green mean status and nothing else.** The palette is cool
   teal, and the only other warm color is rose. Don't add orange, coral,
   yellow or green accents.
   **Rose means "the testing side"** (widened 2026-12-01): the machine, the
   oracle, the check panel in chapter 1, evaluator chips on agent cards,
   the pass^k box in results, judge pills, and
   text selection. Teal stays for navigation, links, toggles and focus. Rose is
   only ever a fill under dark ink (about 8:1), never text or links on the
   page, and not plain buttons.
   **Balance by scale:** rose and teal both work at every size. Big rose is for
   the apparatus (machine, oracle, check panel); soft rose for reading surfaces
   about testing; deep rose for small marks (pins, the judge's bar).
   Exception: where a passing check points at the reply text (chapter 1's
   split), the highlight and its pin are pass green (`--pass-ink`), because
   deep rose on the bot's words read as "this part is wrong".
   Teal stays on the agent and the reader's path: avatars, section numbers,
   toggles, links, arrows, the selected tile. In a pair (judge vs people,
   check vs reply) the testing half is rose and the other half is not.
   No coral: it sits between fail red and warn amber and would read as a
   status (and the coral machine was rejected).
3. **Diff marks take the color of the status they cause:** red for a
   regression, amber for drift. Removed text is struck through, inserted text
   is tinted, and each change gets a numbered pin with a matching numbered note
   under the comparison. No hand-drawn ovals or circles.
4. **Dark mode is "lights on the table".** The page and plain text go dark.
   Every interactive object (class `.toy`) keeps its light-mode colors, and
   outlines and shadows are darker than the page. Never use light-colored
   outlines or shadows on dark.
5. Contrast was checked (WCAG): agent colors ≥ 4.5:1 on cards, and dark text on
   the rose machine is about 8:1. Re-check any new color pairing.

## Type

- **Unbounded 900** for headings (h1–h3, the machine verdict, version labels).
  Sentence case.
- **Atkinson Hyperlegible** for all body text and UI labels, 17px / 1.6, lines
  ≤ 62ch.
- **JetBrains Mono** only for real code: YAML, tool-call traces, evaluator
  ids, generated code.
- Scale: h1 `clamp(2.1rem,5.4vw,4.4rem)`, line-height 1.04; h2
  `clamp(1.6rem,3vw,2.4rem)`, line-height 1.1.

## Shape and surfaces

- **Interactive pieces are "toys":** 3px outline, hard 6px offset shadow (no
  blur), radius 22px (cards), 14px (gates, bins), 99px (toggles, chips), 28px
  (machine).
- **Reading sections stay flat and quiet:** no outlines or shadows, just text
  on the page, separated by a 3px rule. The contrast between toy pieces and
  flat reading sections is part of the identity.

## Motion

- One orchestrated moment per interaction: the gates light up in sequence
  (~380 ms each), then the bin is hit with a small bounce. Avoid scroll-in
  fades and hover animations on every card.
- Respect `prefers-reduced-motion`: results appear instantly.

## Copy

- Plain language. No code identifiers in titles (e.g. not "assertEqual"). Code
  can appear in body or code blocks.
- Copy is in English and Brazilian Portuguese (js/i18n/en.js, pt.js); data
  shown as run (prompts, cases, agent replies) stays in English.

## Rejected: don't reintroduce

These were tried and rejected:

- Card / board-game ("Rulebook") direction.
- Cobalt-blue and grape palettes.
- Espresso palette (`#432F2E` / `#C3DAE8` / `#FEEFB6`).
- Coral machine.
- Orange or magenta for Incident Investigator.
- Young Serif headings.
- Hand-drawn ovals around differences.
- Light outlines on dark mode, and all-dark "deep water" or graphite dark modes.

The page will be reviewed once it's fully built. Small adjustments then are
expected.
