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
5. **Kind words.** Child-facing copy never says Wrong, Incorrect, Failed or Error. Sentence case, British
   spelling ("practise" as the verb, "maths").
6. **One look, three layouts.** The same parts on every device. Phone, tablet and laptop differ in layout only.

## 2. Layouts

The shell (`src/components/shell/AppShell.tsx`) wraps every screen under `(app)`. It picks the layout with CSS
breakpoints only, so the first paint is already right. There are two layout breakpoints, `tab` (700px) and `lap`
(1360px). Use only these for layout changes.

| | Phone (under 700) | Tablet (700 to 1359) | Laptop (1360 and up) |
|---|---|---|---|
| Navigation | Bottom tabs, 4 items | Ink "notebook spine" rail, 96px, ring binding | Sidebar, 232px, Sparky's tip, the child's name; pink margin line |
| Browsing pages | One column | Two columns (`Panes`) | Two or three panes |
| Practice, lessons, tests | Stacked, fixed `ActionBar`, tabs hidden | `Stage`, help below (upright) or beside (from 1180) | `Stage` about 800px, side pane 420px |
| Header (`PageHeader`) | Sticky ink bar | Title on the paper, no ink bar | Same as tablet |

**Focus mode.** On practice sessions, lessons, running tests and flashcard games, the phone tabs hide and the
laptop sidebar stays the narrow rail, so the maths gets the width. One helper decides it from the path:
`isFocusPath()` in `src/lib/navVisibility.ts` (with `isAppChromeHidden()` for screens with no navigation at all).

**The legacy column.** Every page sits in `PageColumn`, a centred 560px column on the paper. A page that has a wide
layout renders `<WidePage>` and the column lets go (CSS `:has()`, no JavaScript).

**Shell variables** for fixed layers inside a page: `--shell-left` (0, 96 or 232px), `--shell-inset`,
`--shell-bottom` (height of the phone tabs, or 0) and `--content-max` (560px, or none on a wide page).

## 3. Tokens

`design/tokens.json` is the source of truth. `tailwind.config.ts` reads it. `python scripts/build_tokens.py`
writes `src/app/tokens.css` (CSS variables). Never hand-edit `tokens.css`. Change the JSON, run the script, commit
both files.

The topic and accent colours are CSS variables set on `:root` and again under `[data-look="notebook"]` (the shell
sets that attribute), so a later look can swap them without touching pages.

### Colours (Tailwind names)

| Name | Use |
|---|---|
| `ink`, `ink-muted` | Text and outlines; second-line text |
| `canvas` (+ `canvas-grid`) | The paper (`bg-paper` draws the grid) |
| `card`, `soft`, `line` | Card white; quiet fills and tracks; plain 2px outlines |
| `action`, `action-dark`, `action-soft` | Do this: the one main button, focus ring, lit tab; hover; chosen-not-checked |
| `success`, `success-soft` | Right and mastered only |
| `retry`, `retry-soft` | Not quite (always with kind words) |
| `hint`, `hint-ink` | Help: hint notes and sticky notes |
| `star` | Stars, XP, rewards |
| `strong`, `strong-soft` | The "strong" mastery band on legends and reports only |
| `hl`, `hl-mint` | Highlighter; mint is "what changed" between steps |
| `sparky` | Sparky's body and the washi tape. Fill only |
| `margin` | The pink margin line on laptop. Decoration only |
| `--color-icon-action`, `--color-icon-retry` | Icon fills for the action and retry tones (no Tailwind name; `Icon` uses them) |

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

Faces: `font-display` (Fredoka) for headings and titles; Nunito for everything a child reads; `font-hand`
(Patrick Hand) for margin notes and pad scribbles only, never for anything needed to answer.

### Shape

Radius: `rounded-note` 10, `rounded-tile` 12, `rounded-control` 14, `rounded-card` 18, `rounded-full` for pills.
Stickers use 30% corners. Every outline is 2px. A dashed 2px outline means "not yet" (empty, locked) or "help".
Shadows are hard ink offsets with no blur: `shadow-hard-xs` (pressed), `shadow-hard-sm` (button), `shadow-hard`
(pop row), `shadow-hard-lg` (pop card). A topic card may use its topic colour for the shadow instead of ink.

### Motion

One quiet set, listed at the top of the motion section of `src/app/globals.css`. Transform and opacity only; nothing a
child must read moves for longer than 600ms; the only endless loop is Sparky's idle wobble.

| Moment | Time | Use |
|---|---|---|
| Press | 150ms | Buttons move 2px and the shadow shrinks (`ui-btn`, `Button`, `IconButton raised`); flat controls (no shadow) dip slightly, 95 to 98% |
| Enter | 250ms | `animate-fade-in`: a page, screen or list item fades in and rises 6px. A list may stagger, at most 400ms in all |
| Pop | 250ms | `animate-card-pop`: a new card, dialog or feedback panel fades in from 97%. `animate-pop-in`: something already shown (the right answer, a stop just done) swells from 96%, no fade |
| Sheet | 300ms | `animate-slide-up` (bottom sheet), `animate-slide-left` (side sheet from `tab`), `animate-slide-down` (toast) |
| Highlighter | 300ms | `Highlight wipe` |
| Pencil path | 600ms | `PencilPath`, once when a stop is completed |
| Sparky | 3.2s loop | `<Sparky idle>` or a wrapper with `animate-sparky-bounce` (the same wobble); `animate-sparky-dance` is one 600ms cheer |

Under `prefers-reduced-motion` every animation and transition finishes on the first frame, with no delay, and the
GSAP boards check the same setting. Never hide content until an animation ends: give a staggered item
`animation-fill-mode: backwards` rather than `opacity-0` plus `forwards`.

## 4. Topic families

Every topic belongs to one of five families. Each has three colours: **mid** (a fill only: stickers, card shadows,
path nodes, dots), **deep** (text and outlines in that colour) and **wash** (a background behind deep text).

| Family key | Colour | Topics |
|---|---|---|
| `parts` | orange | Fractions; percentage and money; profit and loss; simple interest |
| `algebra` | violet | Expressions; equations; sequences; BODMAS; integers; puzzles and magic squares |
| `number` | teal | Place value; the four operations; decimals; decimal units; squares and roots |
| `comparing` | berry | Ratio and variation; time, distance and speed; HCF and LCM; divisibility, factors and primes; ages |
| `shape` | blue | Angles; triangles; quadrilaterals; circle; time and calendar; data handling |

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
Family display names are `FAMILY_TITLE` in `src/data/topicColors.ts`.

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
| `EmptyState` | `title` (an `<h2>`), `line`, `mood`, `action`, `bare`, `children`, new: `icon` | Nothing to show yet: Sparky (or a drawn icon), one line, one action |
| `LoadingState` | `rows`, `shape` (`row`/`card`, new: `wide`, `panes`), `label` | Placeholders while data arrives. `wide`: a stage-sized block; `panes`: cards with rows beside them from `tab` |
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
Getting there, Strong, Mastered.

## 8. Rules

- **No hex in `.tsx`.** Use a token class or `var(--color-…)`. Figure and diagram drawing code, Sparky, the app icons
  and image routes are the exceptions.
- **Type tokens only.** No `text-xs`, `text-sm`, `text-[Npx]`, `uppercase`, `gray-*` or `duo-*` (legacy aliases,
  removed in Phase 4).
- **48px touch targets**, a visible focus ring (the global `:focus-visible` outline), `aria-label` on icon-only
  buttons, `aria-hidden` on decorative SVG. Body text 16px or more; 13px only for captions and chips. WCAG AA.
- **Focus ring on ink.** The ring is indigo; on an ink surface set `[--focus-ring:var(--color-sparky)]` on the
  surface (the rail and the phone header bar do; `Button onInk` and `IconButton onDark` carry it themselves).
- **Dialogs and sheets** use `useDialogFocus` (focus in, Tab kept inside, Escape closes, focus back to the opener).
  Mount the dialog when it opens. Answer feedback and toasts sit in a live region (`role="status"`), ideally one that
  is always present and gets the new words.
- **No emoji as icons.** Use `Icon`, `TopicSticker` or a part's `icon` prop.
- **Topic colour is never feedback.** Not on answer options, hints or results.
- **Decoration ration:** one pop or taped card per pane; doodles on laptop only; never tilt what must be read to
  answer; `font-hand` only for margin notes.
- **Child-facing copy never says Wrong, Incorrect, Failed or Error.** Say "Not quite. Let's think about this
  together!" or "Almost! Here's a hint." Praise from the approved list ("Great job!", "You got it!").
- **Keep behaviour.** Restyling never changes routes, data, grading, `data-testid`s or the `aria-label`s that tests use.

`src/lib/__tests__/designRatchet.test.ts` counts the old patterns (small text sizes, upper case, hex outside drawing
code, emoji in the shared parts and shell, `font-hand` outside its allow-list, `max-w-lg`, `emoji=` props). Each
count may only go down: when you remove debt, lower the number.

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
