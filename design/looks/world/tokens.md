# Adventure look (`world`): proposed tokens

Mock-up proposal, 30 Dec 2026. Every value here is set under `[data-look="world"]`; the role names are the ones
`design/tokens.json` already has, so screens and shared parts read the same variable in both looks. Nothing in
`design/tokens.json`, `tokens.css` or `src/` was changed. The mock-ups read these values from `world.css`.

Contrast ratios were computed with the WCAG 2.x formula by a script (not by eye). Rule used: text 4.5:1 or more;
large text (24px, or 19px bold) and UI marks (outlines, focus rings, icons that carry meaning) 3:1 or more.

## 1. Base roles, one to one

| Role (`tokens.json`) | Notebook | Adventure | Notes |
|---|---|---|---|
| `color.ink` | `#1d2a4d` | `#1d2a4d` | Unchanged: text, Sparky's screen, board maths |
| `color.ink-muted` | `#56648a` | `#55627f` | Warmer grey, so it sits on warm paper; 5.1:1 or more on every light surface it is used on |
| `color.canvas` | `#f2f7fc` | `#fff9f0` | Warm paper |
| `color.canvas-grid` | `#dce8f4` | `transparent` | No grid. `--paper-pattern: none` |
| `color.card` | `#ffffff` | `#ffffff` | Unchanged |
| `color.soft` | `#eef3fb` | `#f6efe2` | Quiet fills, tracks, pills |
| `color.line` | `#d3deee` | `#eadfcb` | Dividers and button bottom edges only (decoration) |
| new `color.line-strong` | (ink is used) | `#948467` | Outlines that must be seen: options, secondary buttons, inputs, empty dots. 3.2:1 or more on card, paper and soft |
| `color.action` | `#4f46e5` | `#4f46e5` | Unchanged: the one main button, focus ring |
| `color.action-dark` | `#3f37c9` | `#3f37c9` | Unchanged |
| new `color.action-edge` | (ink shadow) | `#312a9e` | The 4px bottom edge of a primary button |
| `accent.action-soft` | `#e8e7ff` | `#ebe9ff` | Chosen-not-checked, daily challenge row, Next pill |
| `color.success` / `success-soft` | `#0e7653` / `#dff6ea` | same | Unchanged meaning colour. New `success-edge` `#095a3f` for the good button |
| `color.retry` / `retry-soft` | `#c62f3d` / `#fde8ea` | same | Unchanged meaning colour, always with kind words |
| `color.hint` / `hint-ink` | `#fff1b8` / `#5a4300` | same | Unchanged. New `hint-edge` `#a07a00` for the dashed edge (3.5:1) |
| `color.star` | `#f5a400` | `#f5a400` | Fill only (star icons, XP). New `star-soft` `#fff3cf` and `star-ink` `#6b4500` for XP text |
| `color.strong` / `strong-soft` | `#0e7490` / `#dff3f8` | same | Legends and reports only, as now |
| `accent.hl` | `#ffe36e` | `#ffc233` | Highlight becomes a gold swash under a word (`.hl`) |
| `accent.hl-mint` | `#b5efd2` | `#b5efd2` | Unchanged: "what changed" on the board |
| `accent.sparky` | `#ffc83d` | `#ffc233` | Gold Sparky, "you are here" pin and ring, Ask Sparky, focus ring on night |
| `accent.margin` | `#f2a9b4` | `transparent` | No margin line in Adventure |
| `accent.icon-action` / `icon-retry` | `#c9c6ff` / `#f6a9b1` | same | Icon accent fills |
| new `accent.night` | (ink rail) | `#172042` | Rail, sidebar, phone header bar, lesson board frame, chat header |
| new `accent.night-2` | | `#24305e` | Cards on night (Sparky's tip) |
| new `accent.night-muted` | | `#c5cbe5` | Muted text on night |
| new `accent.gold-edge` | | `#d99a00` | Bottom edge of gold buttons, Sparky's body edge |

The rail is ink in Notebook and night in Adventure; both are dark navy, so `--focus-ring` on it is gold in both.

## 2. The five families as places

Notebook keeps three values per family (`mid` fill, `deep` text, `wash` background). Adventure needs one more
step for its raised stickers and scenery, so it has four. Mapping, so `topicColors.ts` keeps working:
`topic.<family>.mid` → Adventure **main**; `.deep` → **deep**; `.wash` → **soft**; new `.tint` → **mid**
(the sticker face). The family keys, the order and the topic-to-family table do not change.

| Family key | Shown as | Place (art only) | deep (text) | main (fills, edges) | mid (sticker face) | soft (backgrounds) | Notebook mid / deep / wash |
|---|---|---|---|---|---|---|---|
| `parts` | Parts and percentages | Fraction Orchard | `#b23a14` | `#f2643d` | `#ffc9b0` | `#ffe9dd` | `#ff8a3d` `#9a3f06` `#ffe9d8` |
| `algebra` | Algebra | Balance Bay | `#0a6b66` | `#14a39a` | `#a9e3dc` | `#d6f4f0` | `#9b6bf2` `#5b2bbf` `#eee6ff` |
| `number` | Number | Dot Dunes | `#7d5100` | `#f2a81d` | `#ffdf8c` | `#fff3d1` | `#19b3a6` `#0a6b63` `#d8f5f1` |
| `comparing` | Comparing | Mixing Market | `#a3246a` | `#d2468e` | `#f3a9cb` | `#fce3ef` | `#f0628f` `#a3264f` `#fde4ec` |
| `shape` | Shape and data | Shape Peaks | `#17609f` | `#2f8fe8` | `#9ccbf7` | `#dceeff` | `#3d9be9` `#1a5a9c` `#dcedfc` |

Rules: text in a family colour is always `deep` (on card, paper, its own `soft`, or its `mid`). `main` and `mid` are
fills only. No place is green or red. Algebra and Number swap hue compared with Notebook (violet and teal there;
teal and amber here); see owner decision 1 in `NOTES.md`.

## 3. Shape, depth, type, motion

| Token | Notebook | Adventure |
|---|---|---|
| Radius tile / control / card / stage | 12 / 14 / 18 / (18) | 12 / 16 / 24 / 32 |
| Radius note | 10 | 20 (speech bubble) |
| `--outline-width` (new) | 2px ink | 0 on cards; 2px `line-strong` on options, inputs and secondary buttons |
| `--shadow-card` (new) | none (outline) | `0 1px 2px rgba(29,42,77,.06), 0 4px 14px rgba(29,42,77,.07)` |
| `--shadow-pop` (new) | `5px 5px 0 ink` | `0 0 0 3px gold` ring plus `0 2px 4px rgba(29,42,77,.06), 0 14px 34px rgba(29,42,77,.12)` |
| `--button-edge` (new) | hard offset shadow 3px | inset 4px bottom edge in the button's `-edge` colour; press moves the button 2px down |
| `--paper-pattern` (new) | 24px grid | none |
| Fonts | Fredoka, Nunito, Patrick Hand | Fredoka and Nunito only. `<Note hand>` renders in Nunito in Adventure |
| Type scale | caption 13, label 15, body 17, question 19, title 18, heading 22, display 28, stage 30, board 44 / 60 | Same steps. Adventure page titles use display 30 from `tab`; Home greeting 34; hero card title 30 |
| Touch | 48px minimum | 48px minimum; options 92 / 108 / 120px tall (phone / tablet / 1180 and up); tabs 56px |

Decoration parts, Notebook → Adventure: tape → none (the gold pop ring does that job); `Stamp` → ribbon
(`.ribbon`, same tones); `Highlight` → gold swash; `Note` → white speech card; sticky note → white bubble;
`TopicSticker` → raised tile (mid face, main edge, deep emblem), no tilt; `MasteryDots` → five round pebbles (main
fill, `line-strong` ring when empty); `StopMark` → island node (later: dashed ring; next: indigo with a gold ring;
done: place colour with a tick); `PencilPath` → white dotted sea route; rough pencil filter → not used.

### Motion

All motion is transform or opacity, honours `prefers-reduced-motion: reduce` (everything finishes on the first
frame, as in Notebook), and nothing a child must read moves.

| Moment | Time | Adventure behaviour |
|---|---|---|
| Press | 150ms | Button moves 2px down as its bottom edge shrinks; rows dip to 99% |
| Enter, pop, sheet, toast | 250 / 250 / 300 / 250ms | Same as Notebook |
| Sparky idle | 3.6s loop | A 5px bob (Notebook: a 3.2s wobble). The only endless loop, and only where Sparky is a guide (Home hero, lesson), never during a question |
| You are here | 2.4s, 3 times | The gold ring around the next stop or place pulses three times on arrival, then stays still |
| Sea route | 600ms once | The dotted route to a stop just completed fills in once (replaces the pencil path) |
| Look switch | 200ms | Cross-fade of the page background when a child picks a look; none under reduced motion |
| Highlighter | 300ms | Gold swash wipes in left to right |

In the mock-ups only the Sparky bob, the press and the chooser's background fade move, and only under
`prefers-reduced-motion: no-preference`.

## 4. Measured contrast (every pair used in the mock-ups)

Kinds: **text** needs 4.5:1; **large** (24px+, or 19px+ bold) and **ui** (outlines, rings, meaningful marks)
need 3:1; **deco** is decoration with no contrast duty.

| Text / mark | Background | Where | Kind | Ratio | Needs | Pass |
|---|---|---|---|---|---|---|
| `ink` #1d2a4d | `canvas` #fff9f0 | body text, headings | text | 13.46:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `card` #ffffff | body text, headings | text | 14.09:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `soft` #f6efe2 | body text, headings | text | 12.32:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `gold` #ffc233 | body text, headings | text | 8.73:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `gold-soft` #fff3cf | body text, headings | text | 12.73:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `hint` #fff1b8 | body text, headings | text | 12.43:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `action-soft` #ebe9ff | body text, headings | text | 11.83:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `success-soft` #dff6ea | body text, headings | text | 12.42:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `retry-soft` #fde8ea | body text, headings | text | 12.01:1 | 4.5:1 | yes |
| `ink-muted` #55627f | `canvas` #fff9f0 | second-line text | text | 5.83:1 | 4.5:1 | yes |
| `ink-muted` #55627f | `card` #ffffff | second-line text | text | 6.11:1 | 4.5:1 | yes |
| `ink-muted` #55627f | `soft` #f6efe2 | second-line text | text | 5.34:1 | 4.5:1 | yes |
| `ink-muted` #55627f | `action-soft` #ebe9ff | second-line text | text | 5.13:1 | 4.5:1 | yes |
| `ink-muted` #55627f | `success-soft` #dff6ea | second-line text | text | 5.38:1 | 4.5:1 | yes |
| `ink-muted` #55627f | `retry-soft` #fde8ea | second-line text | text | 5.21:1 | 4.5:1 | yes |
| `ink-muted` #55627f | `hint` #fff1b8 | second-line text | text | 5.39:1 | 4.5:1 | yes |
| `white` #ffffff | `action` #4f46e5 | primary button, go square | text | 6.29:1 | 4.5:1 | yes |
| `white` #ffffff | `success` #0e7653 | good button, Done ribbon | text | 5.62:1 | 4.5:1 | yes |
| `white` #ffffff | `night` #172042 | rail, phone header, lesson frame | text | 15.89:1 | 4.5:1 | yes |
| `white` #ffffff | `night-2` #24305e | Sparky tip card | text | 12.65:1 | 4.5:1 | yes |
| `night-muted` #c5cbe5 | `night` #172042 | header subtitle, grade | text | 9.87:1 | 4.5:1 | yes |
| `night-muted` #c5cbe5 | `night-2` #24305e | muted text in tip card | text | 7.86:1 | 4.5:1 | yes |
| `gold` #ffc233 | `night` #172042 | Sparky's tip title | large | 9.85:1 | 3.0:1 | yes |
| `gold` #ffc233 | `night-2` #24305e | Sparky's tip title on tip card | large | 7.84:1 | 3.0:1 | yes |
| `action` #4f46e5 | `card` #ffffff | quiet button, links | text | 6.29:1 | 4.5:1 | yes |
| `action` #4f46e5 | `canvas` #fff9f0 | quiet button, links | text | 6.01:1 | 4.5:1 | yes |
| `action-dark` #3f37c9 | `action-soft` #ebe9ff | Next pill, action pill | text | 6.78:1 | 4.5:1 | yes |
| `success` #0e7653 | `success-soft` #dff6ea | right-answer text | text | 4.96:1 | 4.5:1 | yes |
| `success` #0e7653 | `card` #ffffff | still level (board) | text | 5.62:1 | 4.5:1 | yes |
| `retry` #c62f3d | `card` #ffffff | Not this one pill | text | 5.42:1 | 4.5:1 | yes |
| `retry` #c62f3d | `retry-soft` #fde8ea | not-quite text if any | text | 4.62:1 | 4.5:1 | yes |
| `hint-ink` #5a4300 | `hint` #fff1b8 | Hint label | text | 8.28:1 | 4.5:1 | yes |
| `star-ink` #6b4500 | `gold-soft` #fff3cf | XP chip, gold pill | text | 7.66:1 | 4.5:1 | yes |
| `star-ink` #6b4500 | `card` #ffffff | +180 XP earned | text | 8.48:1 | 4.5:1 | yes |
| `ink` #1d2a4d | `gold` #ffc233 | reward button, you-are-here label, Ask Sparky | text | 8.73:1 | 4.5:1 | yes |
| `#b23a14` #b23a14 | `card` #ffffff | parts: deep text (mastery word, chapter count) | text | 5.99:1 | 4.5:1 | yes |
| `#b23a14` #b23a14 | `#ffe9dd` #ffe9dd | parts: deep text on soft (pill, chapter tile) | text | 5.12:1 | 4.5:1 | yes |
| `#b23a14` #b23a14 | `#ffc9b0` #ffc9b0 | parts: emblem on sticker | ui | 4.06:1 | 3.0:1 | yes |
| `#b23a14` #b23a14 | `canvas` #fff9f0 | parts: deep on paper | text | 5.72:1 | 4.5:1 | yes |
| `#0a6b66` #0a6b66 | `card` #ffffff | algebra: deep text (mastery word, chapter count) | text | 6.35:1 | 4.5:1 | yes |
| `#0a6b66` #0a6b66 | `#d6f4f0` #d6f4f0 | algebra: deep text on soft (pill, chapter tile) | text | 5.46:1 | 4.5:1 | yes |
| `#0a6b66` #0a6b66 | `#a9e3dc` #a9e3dc | algebra: emblem on sticker | ui | 4.45:1 | 3.0:1 | yes |
| `#0a6b66` #0a6b66 | `canvas` #fff9f0 | algebra: deep on paper | text | 6.06:1 | 4.5:1 | yes |
| `#7d5100` #7d5100 | `card` #ffffff | number: deep text (mastery word, chapter count) | text | 6.89:1 | 4.5:1 | yes |
| `#7d5100` #7d5100 | `#fff3d1` #fff3d1 | number: deep text on soft (pill, chapter tile) | text | 6.23:1 | 4.5:1 | yes |
| `#7d5100` #7d5100 | `#ffdf8c` #ffdf8c | number: emblem on sticker | ui | 5.31:1 | 3.0:1 | yes |
| `#7d5100` #7d5100 | `canvas` #fff9f0 | number: deep on paper | text | 6.58:1 | 4.5:1 | yes |
| `#a3246a` #a3246a | `card` #ffffff | comparing: deep text (mastery word, chapter count) | text | 6.96:1 | 4.5:1 | yes |
| `#a3246a` #a3246a | `#fce3ef` #fce3ef | comparing: deep text on soft (pill, chapter tile) | text | 5.76:1 | 4.5:1 | yes |
| `#a3246a` #a3246a | `#f3a9cb` #f3a9cb | comparing: emblem on sticker | ui | 3.76:1 | 3.0:1 | yes |
| `#a3246a` #a3246a | `canvas` #fff9f0 | comparing: deep on paper | text | 6.65:1 | 4.5:1 | yes |
| `#17609f` #17609f | `card` #ffffff | shape: deep text (mastery word, chapter count) | text | 6.54:1 | 4.5:1 | yes |
| `#17609f` #17609f | `#dceeff` #dceeff | shape: deep text on soft (pill, chapter tile) | text | 5.52:1 | 4.5:1 | yes |
| `#17609f` #17609f | `#9ccbf7` #9ccbf7 | shape: emblem on sticker | ui | 3.83:1 | 3.0:1 | yes |
| `#17609f` #17609f | `canvas` #fff9f0 | shape: deep on paper | text | 6.25:1 | 4.5:1 | yes |
| `#9a3f06` #9a3f06 | `#fde8d9` #fde8d9 | board: "- 7" chips | text | 5.74:1 | 4.5:1 | yes |
| `#3f37c9` #3f37c9 | `white` #ffffff | board: the letter x | text | 8.07:1 | 4.5:1 | yes |
| `ink-muted` #55627f | `white` #ffffff | board: x = ? (not yet) | text | 6.11:1 | 4.5:1 | yes |
| `line-strong` #948467 | `card` #ffffff | option, secondary button, input outline | ui | 3.65:1 | 3.0:1 | yes |
| `line-strong` #948467 | `canvas` #fff9f0 | outline on paper | ui | 3.49:1 | 3.0:1 | yes |
| `line-strong` #948467 | `soft` #f6efe2 | dots empty ring on soft | ui | 3.19:1 | 3.0:1 | yes |
| `action` #4f46e5 | `card` #ffffff | focus ring on light surfaces | ui | 6.29:1 | 3.0:1 | yes |
| `action` #4f46e5 | `canvas` #fff9f0 | focus ring on paper | ui | 6.01:1 | 3.0:1 | yes |
| `gold` #ffc233 | `night` #172042 | focus ring on night | ui | 9.85:1 | 3.0:1 | yes |
| `retry` #c62f3d | `retry-soft` #fde8ea | dashed outline of the missed option | ui | 4.62:1 | 3.0:1 | yes |
| `success` #0e7653 | `success-soft` #dff6ea | outline of the right option | ui | 4.96:1 | 3.0:1 | yes |
| `hint-edge` #a07a00 | `hint` #fff1b8 | dashed edge of a hint | ui | 3.51:1 | 3.0:1 | yes |
| `action` #4f46e5 | `#ece2cf` #ece2cf | progress stones: done vs not yet | ui | 4.89:1 | 3.0:1 | yes |
| `gold` #ffc233 | `card` #ffffff | pop card ring (decoration only) | deco | 1.61:1 | none | decoration, not required |

Not covered by this table: colours inside the place scenes and Sparky (illustration, no text), the Notebook
preview inside `chooser.html` (Notebook's own tokens apply), and the emoji in praise lines.
