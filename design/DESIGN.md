# MathSpark design: the Notebook look

> A child's maths notebook: graph paper, ink outlines, one indigo pen, stickers and a highlighter.

This is how the app looks and how to build a screen that looks right. It describes the code as it is.
See every part together at **`/dev/ui`** (no sign-in, no database). The mock-ups are in `design/looks/notebook/`;
the build plan is `design/NOTEBOOK-BUILD-PLAN.md`.

## 1. Principles

1. **A real notebook.** The page is pale graph paper. Content sits on white cards with a 2px outline. The one thing
   that matters most in a pane gets an ink outline and a hard offset shadow, like a sticker lifted off the page.
2. **Colour means something.** Indigo means "do this". Green means "right" or "mastered". Yellow means "here is
   help". Soft red means "not quite, look again". Topic colours only say which topic; they never mean right or wrong.
3. **Drawn, not typed.** Pictures are drawn SVG icons and stickers, never emoji. Emoji stay only in praise copy.
4. **Hand-made, but rationed.** Tape, tilt, stamps and doodles are seasoning: one taped or pop card per pane,
   doodles on laptop only, and nothing a child must read to answer is ever tilted.
5. **Kind words.** Child-facing copy never says Wrong, Incorrect, Failed or Error. Labels, buttons, headings and
   stamps are in sentence case, with no CSS capitals. British spelling: "maths" (never "math"), "practise" as the
   verb, "practice" as the noun.
6. **One look, three layouts.** The same parts on every device. Phone, tablet and laptop differ in layout only.

## 2. Layouts

The shell (`src/components/shell/AppShell.tsx`) wraps every screen under `(app)`. It picks the layout with CSS
breakpoints only, so the first paint is already right. There are two layout breakpoints, `tab` (700px) and `lap`
(1360px). Use only these for layout changes.

| | Phone (under 700) | Tablet (700 to 1359) | Laptop (1360 and up) |
|---|---|---|---|
| Navigation | Bottom tabs, 4 items: Today, Learn, Practise, Progress | Ink "notebook spine" rail, 96px, ring binding: logo, the four tabs, "Ask Sparky", the avatar | Sidebar, 232px: the same plus labels, Sparky's tip, the child's name and grade; pink margin line |
| Browsing pages | One column | Two columns (`Panes`) | Two or three panes |
| Practice, lessons, tests | Stacked, fixed `ActionBar`, tabs hidden | `Stage`, help below (upright) or beside (from 1180) | `Stage` about 800px, side pane 420px |
| Header (`PageHeader`) | Sticky ink bar (links to `#anchors` and focus stop below it: `scroll-padding-top` in `globals.css`) | Title on the paper, no ink bar | Same as tablet |

All three navigation layouts are one component, `src/components/BottomNav.tsx`, laid out by CSS. Only the four
destinations sit inside `<nav aria-label="Main">` (the end-to-end tests count its links); the logo, Sparky's tip,
"Ask Sparky" and the profile link sit outside it. The shell's first control is a "Skip to content" link to
`#main-content`.

**Focus mode.** On practice sessions, lessons, running tests and flashcard games, the phone tabs hide and the
laptop sidebar stays the narrow rail, so the maths gets the width. One helper decides it from the path:
`isFocusPath()` in `src/lib/navVisibility.ts` (with `isAppChromeHidden()` for screens with no navigation at all).

**The legacy column.** Every page sits in `PageColumn`, a centred 560px column on the paper. A page that has a wide
layout renders `<WidePage>` and the column lets go (CSS `:has()`, no JavaScript).

**Shell variables** for fixed layers inside a page: `--shell-left` (0, 96 or 232px), `--shell-inset`,
`--shell-bottom` (height of the phone tabs, or 0), `--content-max` (560px, or none on a wide page),
`--shell-fab` (phones: the room kept at the bottom of the page for the floating "Ask Sparky" button, or 0) and
`--shell-fab-lane` (phones: the width that button takes at the screen's right edge, or 0).

**The floating "Ask Sparky" button (phones).** It never sits on content or on a bar's buttons. A page with no
bar fixed to the bottom gets `--shell-fab` of bottom padding, so its last card or button can be scrolled clear. A
focus screen's `ActionBar` (`data-sticky-bar="dock"`) keeps a lane free at its right end and the button docks in
it. Any other bar fixed to the bottom must carry plain `data-sticky-bar`: the button then lifts above it. A
button in the middle of a page that reaches the right edge would pass under the floating button as the page
scrolls; where that matters (Profile's "Send my progress") the control keeps `--shell-fab-lane` of room on its
right, less its own distance from the edge. The rules are in `src/app/globals.css`; the button is not shown in
practice sessions.

## 3. Tokens

`design/tokens.json` is the source of truth. `python scripts/build_tokens.py` writes `src/app/tokens.css` (CSS
variables). Never hand-edit `tokens.css`. Change the JSON, run the script, commit both files. The unit test
`src/lib/__tests__/designTokens.test.ts` fails if they disagree (`python scripts/build_tokens.py --check` says the
same).

**Two looks.** The app has two looks on one set of screens: Notebook (code `notebook`, the default) and Adventure
(code `world`; plan `design/PLAYFUL-WORLD-BUILD-PLAN.md`, approved values and measured contrast in
`design/looks/world/tokens.md`). Every token in a look-scoped group (`color`, `topic`, `accent`, `radius`, `border`,
`shadow`, `surface`, `effect`, and `font.note`) has one value per look:

```json
"canvas": { "$value": { "notebook": "#f2f7fc", "world": "#fff9f0" }, "$type": "color", "$description": "…" }
```

`typography` and `spacing` are shared (one plain value). The script writes the Notebook values on `:root`, so nothing
changes when no look is set, and every look-scoped token again under `[data-look="notebook"]` and
`[data-look="world"]`. `tailwind.config.ts` maps only the names: every colour, radius and shadow class
(`bg-canvas`, `border-line-strong`, `rounded-card`, `shadow-hard-lg`) reads the variable, so the same class follows
the look and no screen ever names a look. The values tables below are Notebook's; Adventure's are in the JSON and in
`design/looks/world/tokens.md`.

**What differs by look and is not one colour** is a token too (group `effect`, written verbatim as `--<name>`, plus
two shadows), and the `globals.css` utilities read them:

| Variable | Notebook | Adventure | Read by |
|---|---|---|---|
| `--outline-width` | 2px | 0 | `ui-card`, `ui-chip`, `ui-meter` (surfaces) |
| `--shadow-card` | none | soft two-layer | `ui-card`, `shadow-card` |
| `--shadow-pop` | 5px ink offset | gold 3px ring + soft | `ui-card-pop`, `shadow-pop` |
| `--button-edge`, `--button-edge-pressed`, `--button-press` | 3px / 1px offset, moves 2px diagonally | 4px / 2px bottom edge, moves 2px down | `ui-btn`; the edge colour is `--btn-edge` (`edge`, `action-edge`, `success-edge`) |
| `--fill-outline` | ink | transparent | outline of `ui-btn-primary`, `ui-btn-good` |
| `--paper-pattern` | 24px grid in `canvas-grid` | none | `bg-paper` |
| `--font-note` | `initial` (so `font-hand` uses Patrick Hand) | Nunito | `font-hand` |
| `--button-edge-room` | 0 | 4px | bottom padding of `ui-btn`, so the 4px edge fits |
| `--topic-shadow-offset`, `--topic-shadow-soft` | 4px offset in the topic colour | soft shadow | `.ui-topic-shadow` (`Card topic`) |
| `--rail-binding` | ink ring binding | none | `.rail-binding` (the rail's edge, `AppShell`) |
| `--card-ruling` | pale indigo rules | none | `.ruled` (`FlashCard` faces) |
| `--hatch-line` | 3px pencil strokes | 0 (a solid fill) | `.ui-hatch` (hatched meter fills: `ListRow`, the topic standing card, lesson progress) |
| `shadow-sticker`, `-sm`, `-quiet`, `shadow-stop-next`, `shadow-sheet` | ink ring and hard offset; the sheet's hard top line | soft; gold ring on the next stop | `TopicSticker`, `StopMark`, the Sparky panel |
| `--tilt` | 1 | 0 | every hand-made lean: `rotate(calc(<angle> * var(--tilt)))` (`TopicSticker`, `.stamp`, `.hl`, a badge on a card) |
| `--raised` | 0 | 1 | a colour switch, read only as `color-mix(in srgb, <Adventure> calc(var(--raised) * 100%), <Notebook>)`, where a colour depends on the look and on the family scope (`.stamp` ribbon, `.ui-emblem`, `.dots > .on`), or as an alpha (`rgb(… / var(--raised))`: the Progress chart's solid fill) |
| `--tape`, `--note-fold` | `block` | `none` | the washi tape (`.tape::after`) and the note's folded corner (`.note::before`); both absolutely placed, so nothing moves |
| `--note-surface`, `--note-ink`, `--note-shape`, `--note-shadow` | the yellow sticky note | a white speech card, soft shadow | `.note` (`Note`) |
| `--stamp-shape`, `--stamp-pad`, `--stamp-notch`, `--stamp-shadow` | the wobbly inked box | an upright ribbon with a notched tail (same height) | `.stamp` (`Stamp`); a tone may set `--ribbon-fill`, `--ribbon-ink` (star: ink on gold) |
| `--button-glow` | none | soft indigo glow | `.ui-btn-primary` |
| `--iconbutton-edge` | none | 4px bottom edge | `.ui-iconbtn-plain` (`IconButton` at rest) |
| `--quiet-surface`, `--quiet-line`, `--quiet-line-hover`, `--quiet-ink`, `--quiet-underline` | white button, faint outline | underlined indigo words | `.ui-btn-quiet` (`Button variant="quiet"`) |
| `--card-line`, `--card-line-strong` | the line / ink | transparent (same 2px width) | hand-made card panels (`rounded-card border-2 border-line` or `border-line-strong`, one rule in `globals.css`, which also gives a white one `--shadow-card`); the Progress chart's outlines |
| `--meter-track` | card | soft | an outlined meter's track (Progress readiness) |
| `shadow-pop-row` | 4px ink offset | gold ring + soft | `.ui-row-pop` (`ListRow pop`) |
| `edge-right`, `edge-chosen`, `retry-edge` (colours) | success, action, ink | pale green, pale indigo, dark red | the edge under an option shown right or chosen, and under `Button variant="retry"` |

Two more utilities draw only in Adventure: `.ui-edge-soft` (an inset bottom edge of `--button-edge-room`, colour
`--btn-edge`; nothing in Notebook: ListRow's go square, chart bars) and `.ui-sticker*` (the sticker's look shadow
plus a bottom edge in the family colour). The `.t-<family>` scope also sets `--t-tint` (the sticker face).
**Hand-made card panels** follow the look without being edited: `rounded-card` (or `rounded-t-card`) with
`border-2` and `border-line` or `border-line-strong` loses its outline colour in Adventure, except dashed outlines,
`ui-edge` controls and buttons (answer options keep their outline in both looks).

Controls keep a 2px outline in both looks (`--border-width`): use `border-line-strong` for an outline that must be
seen (ink in Notebook, `#948467` in Adventure, 3:1 or more). The focus ring is `--color-focus-ring`; a dark surface
sets `--focus-ring` to `--color-focus-ring-dark`. The navigation surface is `night` (ink in Notebook).

**Writing a screen that works in both looks.** Never write `border-ink` or `ring-ink`: an outline that must be seen is
`border-line-strong`; the outline of a filled control (`bg-action`, `bg-success`, `bg-star`) is
`border-[color:var(--fill-outline)]`; a hand-made card or panel uses `border-outline` (the surface outline width: 2px,
or 0 in Adventure) with `shadow-pop` for the one emphasised card. A control that is not a `Button` but has its edge
(an answer option, a raised icon button) uses `ui-edge ui-press`; a state colour sets `--btn-edge`
(`ui-edge [--btn-edge:var(--color-success)]`). A quiet control's outline at rest is `line-control` (the faint line in
Notebook, `line-strong` in Adventure). Bars and headers on the navigation surface use `bg-night`. No arbitrary
`shadow-[…]` values: use a shadow token. The design ratchet counts both.

**Adding a token.** Add it to the right group in `tokens.json` with a value for every look and a `$description`
saying where it is used; run the script; if Tailwind needs a class, add the name in `tailwind.config.ts` (through
`v()`, `radius()` or `shadow()`, never a literal value). If it is a text or outline colour, add its pair to `PAIRS`
in `designTokens.test.ts`: every pair is checked in code in both looks (4.5:1 text, 3:1 large text and UI marks).
No screen is done until it has been seen in every look.

### Fonts

All three faces are files in the repo (`src/app/fonts`, SIL Open Font License), loaded by `src/app/fonts.css` and
`next/font/local` in `src/app/layout.tsx`. No build or page asks Google Fonts for anything.

| Face | Class | Use |
|---|---|---|
| Fredoka (weights 500 to 700) | `font-display`; also every `h1` to `h3` by default (`globals.css`) | Headings, card and page titles, the header bar, reward numbers |
| Nunito (weights 400 to 900) | the default (`font-sans`) | Everything a child reads: questions, options, body copy, buttons, labels |
| Patrick Hand (one weight) | `font-hand` | Handwriting: margin notes and working-pad scribbles only, never anything needed to answer. Not preloaded. Licence `src/app/fonts/PatrickHand-OFL.txt` |

In screens, the handwriting face comes only through `<Note hand>`. The design ratchet allows `font-hand` only in
`Note`, `Stamp`, the scratch and sketch pads, Living Maths board margins and `/dev/ui`.

### Colours (Tailwind names)

| Name | Value | Use |
|---|---|---|
| `ink` | `#1d2a4d` | Text, outlines, hard shadows, the phone header bar and the rail |
| `line-strong`, `edge` | `#1d2a4d`, `#1d2a4d` | An outline that must be seen; the edge under a plain button (both ink in Notebook) |
| `line-control` | `#d3deee` | A quiet control's outline at rest (`ui-iconbtn`, `IconButton`): the faint line in Notebook, `line-strong` in Adventure |
| `action-edge`, `success-edge`, `hint-edge` | ink, ink, `#5a4300` | Edge of the primary and good buttons; the hint's dashed outline |
| `star-soft`, `star-ink` | `#fff3cf`, `#6b4500` | XP chip background and text |
| `night`, `night-2`, `night-muted` | `#1d2a4d`, `#34405f`, `#bbbfca` | The navigation surface, a card on it, muted text on it |
| `focus`, `focus-dark` | `#4f46e5`, `#ffc83d` | The focus ring on light and on dark surfaces |
| `ink-muted` | `#56648a` | Second-line text: sub-labels, counts, helper copy. Never question text or options |
| `canvas`, `canvas-grid` | `#f2f7fc`, `#dce8f4` | The paper and its 24px grid lines (`bg-paper` draws the grid) |
| `card`, `soft`, `line` | `#ffffff`, `#eef3fb`, `#d3deee` | Card white; quiet fills and tracks; plain 2px outlines |
| `action`, `action-dark`, `action-soft` | `#4f46e5`, `#3f37c9`, `#e8e7ff` | Do this: the one main button, focus ring, lit tab; hover; chosen-not-checked |
| `success`, `success-soft` | `#0e7653`, `#dff6ea` | Right and mastered only |
| `retry`, `retry-soft` | `#c62f3d`, `#fde8ea` | Not quite (always with kind words) |
| `hint`, `hint-ink` | `#fff1b8`, `#5a4300` | Help: hint notes and sticky notes |
| `star` | `#f5a400` | Stars, XP, rewards |
| `strong`, `strong-soft` | `#0e7490`, `#dff3f8` | The "strong" mastery band on legends and reports only |
| `hl`, `hl-mint` | `#ffe36e`, `#b5efd2` | Highlighter; mint is "what changed" between steps |
| `sparky` | `#ffc83d` | Sparky's body, the washi tape, the focus ring on ink. Fill only, never text |
| `margin` | `#f2a9b4` | The pink margin line on laptop. Decoration only |
| `--color-icon-action`, `--color-icon-retry` | `#c9c6ff`, `#f6a9b1` | Icon fills for the action and retry tones (no Tailwind name; `Icon` uses them) |

**Contrast.** `ink-muted` (was `#5d6b8c`) and `success` (was `#12805c`) were darkened so both reach 4.5:1 on
`card`, `canvas`, `soft` and every wash. Two hex copies of these values must follow any change: the figure palette
in `src/components/visuals/parts.tsx` and `src/app/global-error.tsx` (it replaces the root layout, so no CSS
variables reach it).

### Type (tokens only)

| Class | Size | Use |
|---|---|---|
| `text-caption` | 13 | Pills, chips, small counts. The floor for anything a child reads |
| `text-label` | 15 | Help lines, counts, step text |
| `text-body` | 17 | Sentences, buttons, options |
| `text-question` | 19 | The question (phone) |
| `text-title` | 18 | Card and row titles; the phone page title (display face) |
| `text-heading` | 22 | Section titles (display face) |
| `text-display` | 28 | Page titles from `tab`, a big number |
| `text-stage` | 30 | The question on the practice stage (wide screens) |
| `text-board`, `text-board-lg` | 44, 60 | Maths on the lesson board (tablet, laptop) |

The type classes set size, line height and weight only; the face comes from the element (`h1` to `h3` are
Fredoka) or from `font-display`.

### Shape

Radius: `rounded-note` 10, `rounded-tile` 12, `rounded-control` 14, `rounded-card` 18, `rounded-stage` 18 (the
large stage; 32 in Adventure), `rounded-full` for pills.
Stickers use 30% corners. Every outline is 2px. A dashed 2px outline means "not yet" (empty, locked) or "help".
Shadows are hard ink offsets with no blur: `shadow-hard-xs` 1px (pressed), `shadow-hard-sm` 3px (button),
`shadow-hard` 4px (pop row), `shadow-hard-lg` 5px (pop card). A topic card (`Card topic`) uses its topic colour for
a 4px shadow instead of ink (`.ui-topic-shadow`). Stickers and round marks use `shadow-sticker` (ink ring and a
3px 4px offset; `-sm`, `-quiet`), the next stop `shadow-stop-next`, the bottom sheet `shadow-sheet`.

### Motion

One quiet set, listed at the top of the motion section of `src/app/globals.css`. Transform and opacity only; nothing a
child must read moves for longer than 600ms; the only endless loop is Sparky's idle wobble.

| Moment | Time | Use |
|---|---|---|
| Press | 150ms | Buttons move 2px and the shadow shrinks (`ui-btn`, `Button`, `IconButton raised`); flat controls (no shadow) dip slightly, 95 to 98% |
| Enter | 250ms | `animate-fade-in`: a page, screen or list item fades in and rises 6px. A list may stagger, at most 400ms in all |
| Pop | 250ms | `animate-card-pop` (or `animate-scale-in`): a new card, dialog, feedback panel or stamp fades in from 97%. `animate-pop-in`: something already shown (the right answer, a stop just done) swells from 96%, no fade |
| Sheet | 300ms, toast 250ms | `animate-slide-up` (bottom sheet), `animate-slide-left` (side sheet from `tab`), `animate-slide-down` (toast) |
| Highlighter | 300ms | `Highlight wipe` (the `.hl-wipe` class; runs only with `prefers-reduced-motion: no-preference`) |
| Pencil path | 600ms | `PencilPath`, once when a stop is completed (`motion-safe:animate-pencil-draw`) |
| Sparky | 3.2s loop | `<Sparky idle>` or a wrapper with `animate-sparky-bounce` (the same wobble); `animate-sparky-dance` is one 600ms cheer |
| +XP | 1.4s | `animate-xp-float`: rises for about 280ms, holds, then fades |
| Timer | 1s, 3 times | `animate-timer-urgent`: the last seconds of a timed round pulse three times, then stay still |

Under `prefers-reduced-motion` every animation and transition finishes on the first frame, with no delay (the
block at the end of the motion section of `globals.css`); the +XP chip does not animate at all and simply stays in
view. The GSAP boards check the same setting. Skeletons use `motion-safe:animate-pulse` (as `LoadingState` does). Never hide
content until an animation ends: give a staggered item `animation-fill-mode: backwards` rather than `opacity-0`
plus `forwards`.

## 4. Topic families

Every topic belongs to one of five families. Each has three colours: **mid** (a fill only: stickers, card shadows,
path nodes, dots), **deep** (text and outlines in that colour) and **wash** (a background behind deep text).

| Family key | Colour | Mid, deep, wash | Topics |
|---|---|---|---|
| `parts` | orange | `#ff8a3d`, `#9a3f06`, `#ffe9d8` | Fractions; percentage and money; profit and loss; simple interest |
| `algebra` | violet | `#9b6bf2`, `#5b2bbf`, `#eee6ff` | Expressions; equations; sequences; BODMAS; integers; puzzles and magic squares |
| `number` | teal | `#19b3a6`, `#0a6b63`, `#d8f5f1` | Place value; the four operations; decimals; decimal units; squares and roots |
| `comparing` | berry | `#f0628f`, `#a3264f`, `#fde4ec` | Ratio and variation; time, distance and speed; HCF and LCM; divisibility, factors and primes; ages |
| `shape` | blue | `#3d9be9`, `#1a5a9c`, `#dcedfc` | Angles; triangles; quadrilaterals; circle; time and calendar; data handling |

Tailwind names: `topic-<family>` (mid), `topic-<family>-deep`, `topic-<family>-wash`, `topic-<family>-tint` (the
sticker face: the same as mid in Notebook, the place's lighter step in Adventure). Deep text reaches 4.5:1 on
white and on its own wash. Family display names are `FAMILY_TITLE` and the keys in order are `TOPIC_FAMILIES`, both in
`src/data/topicColors.ts`.

**Id mapping rule.** `topicFamily(topicId)` in `src/data/topicColors.ts` takes any topic id the app uses (database
ids such as `ch14`, bare chapter ids, `grade5` pools, topic-tree node ids such as `gr5_fractions`). Every known id is
listed in `TOPIC_FAMILY`; an unknown id falls back to `number` so a screen never breaks, and a unit test fails if a
known id is missing. Add new topic ids to `TOPIC_FAMILY`.

**Class names.** Take them whole from `topicFamilyClasses(family)` or `topicClasses(topicId)` (`bg`, `bgWash`,
`textDeep`, `border`, `scope`, …). Never build `bg-topic-${family}` by joining strings: Tailwind only generates
classes it can read in full. The `scope` class (`t-parts` …) sets `--t`, `--t-deep` and `--t-wash` for everything
inside it, which `Stamp`, `MasteryDots`, `StatusPill tone="topic"` and the `.dots`/`.stamp` utilities read.

## 5. Icons

`<Icon name size tone title />` from `src/components/ui/Icon.tsx`. About 80 drawings on a 32px grid: a 2.3px ink
outline in `currentColor` with round caps, plus a flat fill printed 2px down and right. Set the outline colour with a
text class (`text-ink`, `text-action`). Set the fill with `tone` (`action`, `success`, `star`, `hint`, `retry`,
`sparky`, the five family keys, or `none`), or let a parent set `--icon-fill` for all its icons. Icons are
decorative; give `title` only when the icon alone carries the meaning.

`topicIconName(topicId)` (`src/components/ui/topicIcon.ts`) picks a topic's icon (skill-drill topic ids too). Unknown ids get the book.

**To add an icon:** add an entry to `ICONS` in `src/components/ui/icons/paths.ts` with `l` (outline path), and
optionally `f` (fill, drawn in outline coordinates, shifted by the component), `fi` (fill in place), `s` (solid ink
dots) and `b: 1` (heavier stroke for bare arrows and ticks). Draw on the 32px grid, keep paths short, use no
colours. The icon test checks the path data and fails on any `<Icon name="…">` in `src` that does not exist.

## 6. Sparky

`<Sparky mood size className idle />` (`src/components/Sparky.tsx`). A sunflower calculator with an ink outline; the
screen is his face. Faces: `hello`, `thinking`, `kind`, `cheering`, `surprised`, `sleepy`. The older mood names
still work (`happy` is hello, `encouraging` is kind, `celebrating` is cheering).

Sizes change the detail: under 40px only the body (chat bubbles, headers); 40 to 63px the whole figure with bold
features; 64px and up with pupils. Use about 32 in a header, 56 beside a result, 72 in an empty state, 96 to 120 as
a hero. On an ink background set `--sparky-line` on a parent (`[--sparky-line:white]`) so his arms and antenna show.
He appears beside feedback, in notes and empty states, never as page decoration.

## 7. Shared parts (`src/components/ui`)

Screens are built from these, not from hand-typed class strings. Props marked "new" are optional and arrived with
the Notebook look; every older prop still works.

| Part | Props | Use it for |
|---|---|---|
| `Card` (`cardClass()`) | `pad` (`none` `sm` `md` `lg`), `pop`, `accent`, `as`, new: `tape` (`true` or `'topic'`), `topic`, `family` | Any white box. `pop`: the one main card in a pane. `topic`: a topic's card (ink outline, topic-colour shadow, family scope). `tape`: washi tape (one per pane; no `overflow-hidden`) |
| `ListRow` | `title`, `sub`, `href`/`onClick`, `status`, `progress`, `end`, `pop`, `disabled`, `tileClass`, `emoji` (legacy), new: `icon`, `topic`, `family`, `stop` (`{ number, state }`), `className` | Any tappable row. `topic` starts it with the topic's sticker and colours the meter; `icon` puts a drawn icon in the tile; `stop` starts it with a numbered `StopMark`. `pop` adds the indigo "go" square |
| `StatusPill` | `label`, `tone` (`neutral` `action` `success` `strong` `hint` `retry`, new: `topic`), new: `icon` | A short label: New, Watched, Mastered |
| `Button` (`buttonClass()`) | `variant` (`primary` `secondary` `good` `reward` `retry`, new: `quiet`, `onInk`), `full`, `href`, `onClick`, `type`, `disabled`, `loading`, new: `icon`, `iconEnd`, `hideIconUnder` (`440`/`tab`), `hideLabelUnder` (`tab`), `ref`, `aria-expanded`/`aria-controls`/`aria-pressed`/`aria-haspopup`/`aria-describedby` | Every button and button-looking link. One primary per screen. `onInk` is for the ink header bar (white outline, label size). Disabled is flat (soft fill, muted text), not faded; so is a raw `.ui-btn` |
| `IconButton` | `label` (spoken name, required), `children` (legacy), `href`, `onClick`, `onDark`, `disabled`, `pressed`, new: `icon`, `raised`, `className` | A 48px square with one icon. `pressed` for toggles (the pad), `raised` for player controls. Disabled is flat |
| `SectionTitle` | `children`, `link`, new: `aside`, `as` (`h2`/`h3`), `size` (`heading`/`title`), `icon` | The heading above a group, with "See all" or a short note; `icon` draws an icon before the words |
| `EmptyState` | `title` (an `<h2>`; `titleAs="h1"` when it is the page's only heading), `line`, `mood`, `action`, `bare`, `children`, new: `icon` | Nothing to show yet: Sparky (or a drawn icon), one line, one action |
| `LoadingState` | `rows`, `shape` (`row`/`card`, new: `wide`, `panes`), `label` | Placeholders while data arrives, in a polite live region (`role="status"`) that reads out `label`. `wide`: a stage-sized block; `panes`: cards with rows beside them from `tab` |
| `ErrorScreen` | `title`, `line`, `mood`, `icon`, `error` + `logAs` (logged, never shown), `reset` ("Try again"), `action`, `layout` (`shell`/`screen`/`inline`), `header`, `children` | Every `error.tsx` and `not-found.tsx` (not `global-error.tsx`, which stays self-contained) |
| `useDialogFocus(ref, onClose)` | a hook | Any dialog or sheet: focus in, Tab kept inside, Escape closes, focus back to the opener |
| `PageHeader` | `title`, `subtitle`, `backHref`/`onBack`, `backLabel`, `right`, `avatar`, new: `column` | The header of every screen. Ink bar on a phone; a title on the paper from `tab` (pinned when it has a `right` slot). On a chrome-free page with its own centred column, `column` (its max-width class) lines the header up with it |
| `Icon` | `name`, `size`, `tone`, `className`, `title` | Every picture (see section 5) |
| `Glyph` | `value` (icon name, element or legacy emoji), `size` | The picture slot inside parts; rarely used directly |

### Notebook parts

| Part | Props | Use it for |
|---|---|---|
| `TopicSticker` | `topic` or `family`, `icon`, `size` (`sm` 44, `md` 56, `lg` 72), `tilt` (`left` `right` `none`), `quiet`, `title` | A topic's badge: its icon on the family colour, slightly crooked. Keep 6px clear around it; no `overflow-hidden` |
| `MasteryDots` | `pct` + `attempted`, or `band`; `topic` or `family`; `label` | Five pencil-shaded dots plus the word from `masteryBand()` (0, 2, 3, 4, 5 dots). Never pick thresholds on a screen |
| `Note` | `children`, `title`, `tape`, `hand`, `sparky` (a mood), `sparkySize` (px, default 64), `under`, `as`, `actions` | Sticky note for tips and Sparky's lines; `actions` puts buttons under the words. `hand` is the only sanctioned use of `font-hand` in screens |
| `Stamp` | `children`, `topic` or `family`, `tone` (`ink` `success` `action` `star` `strong`), `icon`, `tilt` | The rubber stamp for Done, Mastered, +XP, a score. Words as written (no CSS capitals) |
| `StopMark` | `number`, `state` (`done` `next` `later`), `family` | A numbered stop on a route (a lesson topic's level map, `ListRow stop`) |
| `Highlight` | `children`, `tone` (`yellow`/`mint`), `wrap`, `wipe` | A highlighter stroke behind a word or number; mint for what changed |
| `PencilPath` | `d`, `viewBox`, `done` (0 to 1), `trail`, `draw`, `tone` (`ink` `action` `topic`), `strokeWidth`, `rough`, `width`, `height` | A pencil line along a route that draws itself once; a dotted trail for the rest. Stops are the page's own markup on top. New `key` to draw again |

### Layout parts

| Part | Props | Use it for |
|---|---|---|
| `PageColumn` | `children`, `className` | The default: the shell wraps every page in it (560px column). Pages do not use it directly |
| `WidePage` | `children`, `className` | A page that has its own wide layout. Wrap the page in it to leave the column |
| `Panes` | `main`, `side`, `aside`, `tab`, `lap` (grid templates), `asideOnTab` (`below`/`column`), `phoneOrder` | Browsing pages: stacked on a phone, two columns from `tab`, two or three from `lap` |
| `Stage` | `stage`, `side`, `footer`, `sideWidth` | Practice, lessons, tests: the big maths area, help below or beside (from 1180), actions under it. On a phone the footer comes last (after the help); from 1180 it stays right under the stage card however tall the side is |
| `ActionBar` | `children`, `aria-label`, `className` | A focus screen's buttons: fixed to the bottom on a phone (above the tabs when they show; its spacer allows for both), inline from `tab` |

CSS utilities in `src/app/globals.css` (use through the parts where one exists): `.hl`, `.hlw`, `.tape`, `.stamp`,
`.dots`, `.note`, `.t-<family>`, `bg-paper`, `ui-card`, `ui-btn`, `ui-chip`, `ui-hint`, `ui-meter`. The pencil
filter is `<RoughFilter />` (id `rough`), mounted once by the shell: only on small, still strokes, never on
animated or large elements, never on text.

`masteryBand()` (`src/lib/masteryBand.ts`) is the only source of mastery words: Not started, Keep practising,
Getting there, Strong, Mastered. For a topic, pass the number of answers as its second argument (`MasteryDots
attempted={count}`): with fewer than 5 (`MASTERED_MIN_TRIES` in `src/lib/masteryRule.ts`) a topic shows "Strong" at
most, never "Mastered". The stored level (`Progress.mastery`) follows the same rule.

## 8. Rules

- **No hex in `.tsx`.** Use a token class or `var(--color-…)`. Figure and diagram drawing code, Sparky, the app icons
  and image routes are the exceptions, plus `global-error.tsx` and the layout's theme colour (no CSS reaches them).
- **No look in a screen.** No `border-ink`, `ring-ink` or arbitrary `shadow-[…]` in a screen (section 3, "Writing a
  screen that works in both looks"), and no look name or `data-look` outside the look-aware paths (section 10).
- **Type tokens only.** No `text-xs`, `text-sm`, `text-[Npx]` or `uppercase`. No `gray-*` or `duo-*`: both are
  legacy aliases still defined in `tailwind.config.ts`, used now only by a developer page and an unused helper, and
  not for any new code.
- **48px touch targets.** Every `button` has a 48px minimum height (`globals.css`); links and rows styled as buttons
  must match it. `aria-label` on icon-only buttons, `aria-hidden` on decorative SVG. Body text 16px or more; 13px
  only for captions and chips. WCAG AA.
- **Focus ring.** One global `:focus-visible` outline: 3px solid, 2px offset, colour `var(--focus-ring)`, which
  defaults to `action` (indigo).
- **Focus ring on ink.** Indigo on ink is only 2:1, so an ink surface sets `[--focus-ring:var(--color-sparky)]`
  (sunflower). The rail, the phone header bar, the header's ink chip from `tab`, the front door's ink footer and the
  ink card on the pricing page do; `Button onInk` and `IconButton onDark` carry it themselves.
- **Dialogs and sheets** use `useDialogFocus(ref, onClose)` (`src/components/ui/useDialogFocus.ts`): focus moves in
  (the first control, else the dialog itself with `tabIndex={-1}`), Tab and Shift+Tab stay inside, Escape closes,
  and focus goes back to the opener. Give the element `role="dialog"` and `aria-modal="true"`. Mount the dialog when
  it opens (the hook runs once per mount). Dialogs can stack: only the one opened last answers Tab and Escape.
- **Live regions.** Answer feedback, toasts and loading placeholders sit in a live region (`role="status"` or
  `aria-live="polite"`), ideally one that is always present and gets the new words. `LoadingState` already is one.
- **No emoji as icons.** Use `Icon`, `TopicSticker` or a part's `icon` prop.
- **Topic colour is never feedback.** Not on answer options, hints or results.
- **Decoration ration:** one pop or taped card per pane; doodles on laptop only; never tilt what must be read to
  answer; `font-hand` only for margin notes.
- **Child-facing copy never says Wrong, Incorrect, Failed or Error.** Say "Not quite. Let's think about this
  together!" or "Almost! Here's a hint." Praise from the approved list ("Great job!", "You got it!").
- **Keep behaviour.** Restyling never changes routes, data, grading, `data-testid`s or the `aria-label`s that tests use.

`src/lib/__tests__/designRatchet.test.ts` counts the old patterns (small text sizes, upper case, hex outside drawing
code, emoji in the shared parts and shell, `font-hand` outside its allow-list, `max-w-lg`, `emoji=` props, and the
Notebook details listed in section 10). Each count may only go down: when you remove debt, lower the number.

## 9. How to rebuild a screen

1. Open the matching mock-up in `design/looks/notebook/` at 390, 820, 1180 and 1440 wide, and `/dev/ui` beside it.
2. Keep the data, effects, handlers, `data-testid`s and `aria-label`s exactly as they are. Change markup and classes.
3. Wrap the page in `<WidePage>`. Keep `<PageHeader>` at the top (it is already responsive).
4. Lay it out with `Panes` (browsing) or `Stage` + `ActionBar` (practice, lessons, tests). Only `tab:` and `lap:`
   for layout changes.
5. Build the content from the parts: `Card` (one `pop` per pane), `ListRow topic=…`, `TopicSticker`,
   `MasteryDots`, `Note`, `Stamp`, `Highlight`, `Button`, `EmptyState`, `LoadingState`.
6. Replace every emoji used as a picture with `icon="…"` or `<Icon name="…" />`. Topic colours come from
   `topicClasses(id)`.
7. Make the loading skeleton match: an ink bar on a phone only (`tab:hidden`), a title on the paper from `tab`.
8. Check: `npx tsc --noEmit`, `npx vitest run`, no horizontal scroll from 320 to 1920, nothing under 13px. List
   every visible text you changed in your report, and lower any ratchet count you reduced.

## 10. Two looks

The app has two looks on one set of screens: Notebook (`notebook`, the default) and Adventure (`world`). Plan:
`design/PLAYFUL-WORLD-BUILD-PLAN.md`; the look switch: `src/lib/look/` (`LOOK_CHOOSER`, a kill switch: the chooser is
on unless it is set to `off`). With the chooser on, a child who has not chosen still sees Notebook; nothing is
pre-selected. With `LOOK_CHOOSER=off` the app is Notebook only: no chooser, no `data-look`, `POST /api/look` answers 503.

**The rule.** A look may change only (1) tokens, (2) shared look parts, (3) three look layouts: the Home hero, the
Learn hub and the topic page's route. Every other screen is written once and must come out right in every look from
tokens and parts alone. If a screen seems to need `if (look === 'world')`, the defect is in a shared part: fix it
there. Wording never differs by look.

**Look-aware paths** (`src/lib/__tests__/lookPaths.ts`, the one list the tests use). Only these may name a look
(`'world'`, `'notebook'`), use `data-look`, `useLook()`, `getLook()` and friends, or import `src/lib/look`:

| Path | What |
|---|---|
| `src/lib/look/**` | The look switch |
| `src/components/ui/**`, `src/components/shell/**`, `src/components/BottomNav.tsx` | Shared parts, the shell and its navigation |
| `src/components/look/**`, `src/components/places/**` | Look parts (chooser, note, previews) and place scenes |
| `src/components/home/look/**`, `src/components/topics/look/**` (also `learn/look/`, `lesson/look/`) | The three look layouts: each layout's per-look views |
| `src/components/Sparky.tsx`, `src/components/sparkyMoods.ts` | Sparky's two dresses |
| `src/app/(app)/dev/**` | Developer and story pages |
| `src/app/layout.tsx`, `src/app/api/look/**` | The root layout (the look on `<html>`) and the route that keeps the choice |

A route group's `layout.tsx` may also wrap its pages in `<NotebookOnly>` (grown-up pages, calm screens).

**Experience screens and Adventure quests** (owner decisions 1 to 6, 1 Jan 2027; plan
`design/adventure/ADVENTURE-2-PLAN.md`). One exception to "written once": a screen in `DRESS_SCREENS`
(`src/lib/__tests__/lookPaths.ts`) may change shape per look, not only colour. Today that is the practice session
(`src/app/(app)/practice/[topicId]/page.tsx`: the question, answer feedback and the session end). Such a screen still
never names a look. It keeps all its state, fetching, grading and the help ladder, and renders its presentational slots
through the dress registry, `useDress()` from `src/lib/look/dress.ts`, its ONE look import. The registry gives:

- **Notebook dress** (Notebook, and Adventure while `ADVENTURE_QUESTS` is off): the parts Notebook has always drawn,
  in the look's tokens. Notebook does not change by a pixel (`notebookUnchanged` snapshots, `adventureDress` markup
  equality).
- **Quest dress** (Adventure with `ADVENTURE_QUESTS` on, the default): the parts in `src/components/adventure/`, pure
  logic in `src/lib/adventure/`. The top shows the topic's place with a trail of stepping stones, one per question,
  coloured by the session's real first answers (gold: right first time; teal: learned with Sparky; never red), and the
  child's pennant; the chips say "Step 4 of 10" and the path in story words with the plain term ("Steady path ·
  Medium"; a Hard question is "Challenge stone · Hard", a label only); the answers are big stones; a first miss is
  "Sparky's lantern" (the same kind line, first hint, one more go and "Show me the way"); a right answer pops gold and
  sparks fly to the XP satchel (only XP the server credited); the end is camp: the trail recap, the XP counted up, and
  the topic's lighthouse, whose windows are the mastery band as `MasteryDots` shows it. A new window lights only when
  the band from `/api/dashboard` is higher than the one this device last showed at camp (a `localStorage` note,
  harmless to lose); otherwise one calm, true line. Nothing random, no shop, no currency, no streak that can fall.

Both dresses fill every slot with parts taking exactly the same props (`src/components/practice/dressSlots.ts`).
Quest parts import nothing that grades, writes XP or mastery, reaches the database or calls a model, fetch only
`GET /api/dashboard` and `GET /api/recommendations`, use kind words only, and animate with transform and opacity only,
every animation inside `prefers-reduced-motion: no-preference` (or behind `prefersReducedMotion()` in script) with its
end state drawn otherwise. Story page: `/dev/adventure-quest` (`?state=`, `?dress=notebook`, `?look=notebook`).
Adding a screen to `DRESS_SCREENS` needs the owner's yes.

**Who sees a chosen look.** Only a signed-in child. Every page before sign-in is Notebook, whatever the device chose
earlier: the pages outside the app never read the look cookie (they are prerendered), and inside the app
(`/start`, `/student/login`, `/auth/*`, shared reports and profiles) the provider draws Notebook until a child is
signed in or picks a look (the last step of sign-up). The rule is `appLook()` in `src/lib/look/switch.ts`; the
developer pages (`/dev/**`) are the one exception, so both looks can be checked there.

**Inside a part.** Draw per look with CSS variables where you can: the same class in every look, reading a variable
the look sets. Where the structure differs, render both variants and show one with a variable
(`display: var(--x-show-world)`), or read `useLook()` inside the part. Write look CSS only as variables set on the
`[data-look]` element, `[data-look="world"] { --x: …; }`, never as a descendant rule (`[data-look="world"] .card`) or a
Tailwind variant that looks up the tree (`[[data-look=world]_&]:…`): grown-up pages nest a `data-look="notebook"`
wrapper inside an Adventure page, and only variables follow the nearest attribute. Set every variable for every look.

**Adding a token.** Add it to `design/tokens.json` with a value for every look and a `$description`; run
`python scripts/build_tokens.py`; map the name in `tailwind.config.ts` if a class needs it. If it is a text, fill or
outline colour that is used in a pair, add the pair to `PAIRS` in `designTokens.test.ts` (pairs in the shared parts'
class lists and the `globals.css` utilities are found by the test itself).

**Adding a look part.** Put it in `src/components/ui/` (a shared part both looks use), `src/components/look/` (only
about looks) or `src/components/places/` (Adventure artwork); show it on `/dev/ui` or a story page in both looks.

**No screen is done until it is seen in every look**, at 390, 820 and 1440: shoot it, look at every picture, and
compare Notebook before and after (it must not change by a pixel).

**Shooting the looks.** With a dev server running (`npx next dev -p <port>`):

```
node scripts/shoot_looks.cjs --port <port> --out <dir>            # /dev/ui, /dev/shell, /dev/sparky, every /dev/*-story
node scripts/shoot_looks.cjs --port <port> --out <dir> --widths 390,820,1440 --only "ui|home"
node scripts/compare_shots.cjs <dirA> <dirB> [--diff <dir>]        # differing pixels per file; exit 1 if any differ
```

Files are `<look>-<page>-<width>.png`. The script uses system Edge with software raster, reduced motion, a fixed
clock, fonts awaited, every `/api` request blocked and no sound; it sets an Adventure look after load on `<html>` and
on the shell's root (`[data-shell]`). Shoot the base twice first: a page that differs between two runs of the same
code is noise, not a change (on 31 Dec only `/dev/lesson-story` at 1440, a playing lesson, differed). Fixed bars sit at
the 900px line of a full-page shot, and dates drawn on the server follow the real day. Not run in CI.

**The guard tests** (each says what to do when it fails):

| Test | Checks |
|---|---|
| `src/lib/__tests__/designTokens.test.ts` | Every look-scoped token has a value per look; `tokens.css` is exactly what the script writes; every variable the code reads exists; every text/UI pair (hand-kept, plus those read from the parts and `globals.css`) passes 4.5:1 / 3:1 in both looks |
| `src/lib/__tests__/twoLooks.test.ts` | No look name outside the look-aware paths (a dress screen may import only `useDress`); no look descendant rule or class variant; the same variables in every look |
| `src/lib/__tests__/designRatchet.test.ts` | Counts that may only go down: ink outlines, arbitrary shadows, hex (screens, `.ts` tables, drawing code), `font-hand`, tilt, raw tape/note/stamp/dots/highlighter, the pencil filter, hand-drawn graph paper, the margin line |
| `src/lib/look/__tests__/` | The switch: on when unset, off only for `off`; with it off, `<html>` has no `data-look` and the shell says `notebook`; with it on and no cookie, the look is Notebook; before sign-in the app is Notebook whatever the cookie (`preLoginLook`, which also checks the quest dress is never drawn before sign-in or with `ADVENTURE_QUESTS=off`) |
| `src/lib/__tests__/adventureDress.test.ts` | Both dresses fill every slot; the Notebook dress is Notebook's own parts and its wrappers draw the page's old markup; the quest dress only for Adventure with `ADVENTURE_QUESTS` on; quest parts keep the test ids, import nothing that grades, writes XP or mastery or calls a model, send nothing, use kind words, and guard every animation for reduced motion |
| `src/components/practice/__tests__/notebookUnchanged.test.ts` | Snapshots of the Notebook practice parts taken before the quest dress: never update them to make a change pass |
