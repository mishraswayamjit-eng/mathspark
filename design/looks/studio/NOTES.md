# MathSpark "Studio" look: notes

Design mock-ups only. No app code was changed. Open `index.html` in a browser (no server needed).
Files: `home.html`, `learn.html`, `practice.html` (three states, switched by the dark strip at the top,
which is not part of the product), `lesson.html`, and screenshots in `shots/`.

## The idea in five lines
1. A calm, warm-paper studio. The maths sits on one raised "stage" and gets the most room on every device.
2. One accent (indigo) for "do this". Colour otherwise carries meaning only: a hue per topic, mastery, right, try again.
3. A visual grammar a child can learn once: the unknown `x` is always indigo, a known number is always gold.
4. Drawn, not emoji: one line-icon set, one small illustration per topic, and a Sparky recoloured to match the app.
5. Three real layouts: phone with bottom tabs, tablet with a slim rail, laptop with a sidebar and side panes.

## Rules

| Area | Rule |
|---|---|
| Palette: surfaces | Paper `#f6f3ee`, card `#ffffff`, soft fill `#f1ede5`, line `#e5e0d6`, strong line `#cdc6b8` |
| Palette: ink | Ink `#1b2545`, secondary `#465170`, tertiary `#5f6986` (4.9:1 on paper, the floor for text) |
| Palette: accent | Indigo `#4f46e5` (dark `#3f37c9`, wash `#ecebfd`): primary button, current item, progress, `x` |
| Palette: meaning | Right/mastered green `#12805c`; try-again clay `#a8431f` on `#fcefe7`; hint yellow `#fff3c4` with `#5a4300`; gold `#f5a400` for known numbers, XP, streak |
| Mastery | Four pips plus the word, never colour alone. Keep practising `#b45309`, Getting there `#4f46e5`, Strong `#0e7490`, Mastered `#12805c`, Not started empty |
| Topic hue | Only on the illustration tile: Fractions `#d9502f`, Equations `#4f46e5`, Decimals `#1479b8`, Ratio `#b97700`, Geometry `#b8347a`, each with a pale tint |
| Type | Fredoka 600 for headings, Fredoka 500 for maths (tabular numerals), Nunito 600 to 800 for everything read carefully. Both already in `src/app/fonts` |
| Type scale | Phone / tablet / laptop: display 28 / 34 / 40, heading 21 / 23 / 25, title 18 / 19 / 20, body 16 / 17 / 17, caption 13 (floor) |
| Maths scale | Lesson, current line 44 / 60 to 64 / 84; earlier lines 22 / 25 / 32. Practice question 26 / 32 / 38; options 24 to 28 |
| Radius | 10 small tiles, 14 controls, 20 cards and options, 28 the stage and the hero, pill for chips |
| Borders | 1px hairline on cards; 1.5px on controls; 2.5px only for a chosen or right answer |
| Shadow | Two levels. E1 `0 1px 2px rgba(27,37,69,.05)` for cards. E2 adds `0 18px 40px -18px rgba(27,37,69,.22)` for the stage, the hero and the open unit only. The primary button has its own soft indigo glow |
| Spacing | 4px base. Page padding 16 / 32 / 40. Gaps 16 / 20 / 24. Touch targets 48px minimum (primary 56) |
| Motion | 120ms ease on press (scale .98) and hover lift (2px). Stage: a new line fades up 12px in 300ms; a removed weight lifts 24px and fades in 400ms; the beam settles with one damped wobble (600ms). Right answer: tick draws in 250ms, Sparky blinks once. No looping decoration. All off under `prefers-reduced-motion` |

## Icons and illustration
- Icons: 31 symbols on a 24 grid, 1.75 stroke, round caps and joins, `currentColor`, kept in one inline
  SVG sprite (`<symbol id="i-…">`). In the app this becomes one `Icon` component. No emoji anywhere.
- Topic illustrations: one 120 x 80 symbol per topic (`ill-frac`, `ill-eq`, `ill-dec`, `ill-ratio`,
  `ill-geo`), drawn in the topic hue on its tint, built from the maths itself (a cut circle, a balance,
  a number line, beads, a triangle). Eleven more are needed for the rest of Grade 5.
- Sparky: same calculator character, now indigo with a navy face and a gold spark, 28 to 48px, two
  moods drawn (`sparky`, `sparky-yay`). He speaks in a bubble beside the work and never covers it.
- The balance on Home and in the lesson is generated from a few numbers (see the SVG), so it can be
  driven by the existing Living Maths scene data.

## What changes per device

| | Phone (390) | Tablet (820 and 1180) | Laptop (1440) |
|---|---|---|---|
| Navigation | Bottom tabs, 4 items | 88px icon rail, Sparky and child at the foot | 248px sidebar with labels; folds to the rail on practice and lesson |
| Home | One column: next step, plan, topic rows, week, IPM | 820: hero, then plan beside week and IPM, 3-up topic tiles. 1180: main column plus a 320px side column | Hero with a large balance, 3-up topics, side column for plan, week, IPM, Sparky |
| Learn | Topic chips, then the path, then skills | 820: 5 topic tiles across, path beside skills. 1180: three panes | Three panes: topics, path, skills |
| Practise | Question, bars, options stacked, action bar pinned to the bottom, pad behind a button | 820: stage, options 2 x 2, feedback, pad. 1180: stage and pad left, answers right | Stage and working pad left (about 800px), answers and feedback right (440px) |
| Lesson | Board, balance under it, caption, controls pinned to the bottom | Working and balance side by side on the stage; "Your turn" and steps below (820) or beside (1180) | Stage about 866px wide (was about 340), caption and controls inside it, "Your turn" and steps in a 380px pane |

On phone, practice and lesson hide the bottom tabs and pin their own action bar there instead, so the
answer button is always under the thumb. Leaving is the close button, top left.

## What survives and what changes
- Survives: token role names (`ink`, `canvas`, `card`, `soft`, `line`, `action`, `success`, `retry`,
  `hint`, `star`, `strong`) and the `tokens.json` to `tokens.css` pipeline; Fredoka and Nunito; indigo
  action and green success values; the 48px target and 13px floor; all kind copy; `Button`, `Card`,
  `ListRow`, `SectionTitle`, `PageHeader`, `IconButton` as components (restyled, same props).
- Changes in value: canvas from blue graph paper to warm paper (the dot grid stays, but only on the
  stage and the pad); `retry` from red to clay; borders from 2px to 1px hairline; hard offset shadows
  replaced by the two soft levels; radii grow slightly; type scale becomes responsive.
- New: `AppShell` (tabs, rail, sidebar), `Stage`, `Icon`, `TopicArt`, `MasteryPips`, a mastery ladder,
  per-topic hue tokens, gold as "known number". Sparky gets new artwork.
- Retired: emoji as icons, the ink sticky header bar, the 10px coloured left edge, `duo-*` leftovers.

## Effort to build in the real app

| Area | Size | Why |
|---|---|---|
| Tokens, `tokens.css`, Tailwind theme | S | Value changes plus a few new roles; pipeline exists |
| Icon set and replacing emoji | M | One component, but emoji are used across many screens and data files |
| App shell: tabs, rail, sidebar, focus mode | M | One layout component; every page loses `max-w-lg` and needs a width check |
| Base components (`Button`, `Card`, `ListRow`, chips, mastery pips) | S | Restyle in place |
| Home | M | New hero and grid; data is already loaded |
| Learn (three panes) | M | Needs topic, path and skills on one route |
| Practise layout and states | M | Layout is new; grading and hint logic are untouched |
| Working pad beside the question | S to M | The pencil pad exists; it needs a docked mode |
| Living Maths stage at full width | L | Boards are sized for about 340px; each board needs a wide layout, larger type and the indigo/gold recolour, then a visual check per board |
| Topic illustrations for all topics, Sparky artwork | M | 16 small SVGs and 4 moods |
| Other screens (dashboard, flashcards, mock tests, parent, sign-in) | L | Not designed here; they inherit tokens and shell but need a pass each |

## Risks
- The earlier notebook look "tested better with children" (DESIGN.md). Studio is calmer and more
  grown-up; it should be shown to a few nine- to eleven-year-olds before it replaces that look.
- Living Maths boards are generated and checked by code. Recolouring and resizing them must not touch
  the scene checks; treat it as a view-only change and re-run the board gallery for every board.
- Fredoka at 84px is friendly but soft. If long expressions (fractions, brackets) look heavy on the
  stage, keep KaTeX for those and use Fredoka only for short lines.
- Three layouts triple the visual testing. The design guard and Playwright specs will need tablet and
  laptop viewports, not only the phone one.
- Topic hue must stay on the illustration tile. If it spreads to buttons or text it will collide with
  the mastery colours (Equations and "Getting there" are both indigo by design, nothing else is).
- The mock-ups use `:has()` only for the state switcher; the real app does not need it.
- Not designed here: empty, loading and offline states, very long names, dark mode.
