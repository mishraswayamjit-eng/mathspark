# "Notebook" look: notes for the build

Open `index.html` in a browser (no server, no network). Screens: `home.html`, `learn.html`, `practice.html`
(three states, switched by the dashed strip at the top), `lesson.html`. Screenshots are in `shots/`:
`<screen>-<width>.png` is what the device shows first; `-full` is the whole page; practice also has
`practice-open|miss|right-<width>.png`. Mock-ups only: no app code was changed.

## The idea in five lines

1. Keep today's identity (graph paper, ink navy, one indigo pen, chunky hard-shadow buttons) and make it feel hand-made.
2. Every topic family gets its own colour and a sticker badge, so Fractions never looks like Equations again.
3. Drawn SVG icons replace emoji; highlighter, washi tape, stamps and a pencil path replace plain white boxes.
4. Sparky is redrawn in sunflower and ink so the mascot belongs to the palette, and has a line to say on every screen.
5. Each device gets its own layout: tabs on a phone, a notebook-spine rail on a tablet, sidebar plus three panes on a laptop.

## Rules

| Area | Rule |
|------|------|
| Core palette (unchanged) | ink `#1d2a4d`, muted `#5d6b8c`, canvas `#f2f7fc`, grid `#dce8f4`, line `#d3deee`, action `#4f46e5`, success `#12805c`, retry `#c62f3d`, hint `#fff1b8`, star `#f5a400` |
| New: topic families (mid / deep / wash) | Fractions `#ff8a3d` `#9a3f06` `#ffe9d8`; Equations `#9b6bf2` `#5b2bbf` `#eee6ff`; Decimals `#19b3a6` `#0a6b63` `#d8f5f1`; Ratio `#f0628f` `#a3264f` `#fde4ec`; Geometry `#3d9be9` `#1a5a9c` `#dcedfc` |
| New: accents | highlighter `#ffe36e`, mint highlighter `#b5efd2` ("what changed"), Sparky sunflower `#ffc83d`, margin line `#f2a9b4`, action wash `#e8e7ff` |
| Colour use | Mid colour is a fill only (sticker, card shadow, path node). Text in a topic colour always uses the deep value (all 5.5:1 or better on white and on their wash). Semantic colours keep their meaning: indigo = do this, green = right, yellow = help, soft red = not quite |
| Type | Fredoka (display) and Nunito (body), loaded from `src/app/fonts`. Scale: 13 caption, 15 label, 17 body, 19 to 22 question (26 to 30 on the stage), 22 heading, 28 to 40 display, 34 to 60 for maths on the board |
| Handwriting | Margin notes and working-pad scribbles only, never anything a child must read to answer. Mock-up uses a system stack (Segoe Print, Bradley Hand); the app should bundle one face (see Risks) |
| Radius | unchanged: 10 note, 12 tile, 14 control, 18 card, pill. Stickers use 30% corners. Sticky notes have one folded corner |
| Border | 2px everywhere (unchanged). Dashed 2px = "not yet" (locked stop, empty day) or "help" (hint) |
| Shadow | Hard ink offsets only (1, 3, 4, 6px). New: a topic card may swap the ink shadow for its topic colour. Still one `pop` card per pane |
| Motion | 150ms press (translate 2px, shadow shrinks); Sparky idle wobble 3.2s; pencil path draws on once (600ms) when a stop is completed; highlighter wipes left to right (300ms); board lines write in as today. Everything off under `prefers-reduced-motion` |
| Touch and text | 48px minimum targets (buttons 52, options 84 to 108). Body text 16px or more; 13px only for captions and chips |

## Icons and illustration

- One icon family, drawn for this app: 32px grid, 2.3px ink outline, round caps, plus a flat colour fill offset by 2px
  like a slightly mis-registered print. The fill colour is a CSS variable, so one icon works in any topic colour.
  About 30 icons cover the mock-ups (nav, topics, controls, rewards); budget 50 to 60 for the whole app.
- Topic stickers: the icon on a rounded square in the topic colour, white border, ink outline, tilted 4 to 5 degrees.
- Sparky: same calculator character, now sunflower with an ink outline; the screen is the face. Four moods drawn
  (hello, thinking, kind, cheering). No emoji inside the SVG any more.
- Hand-made details are CSS or tiny inline SVG, not image files: highlighter (`.hl`, `.hlw`), washi tape (`.tape`),
  stamp (`.stamp`), pencil-shaded dots (`.dots`), sticky note (`.note`), and an SVG turbulence filter (`#rough`) that
  makes any stroke look pencil-drawn (path, doodles, ruled lines, the ring on the IPM countdown).

## What changes per device

| | Phone (under 700) | Tablet (700 to 1359) | Laptop (1360 and up) |
|---|---|---|---|
| Navigation | Bottom tabs, 4 items | Ink "notebook spine" rail, 96px, ring binding, index tabs | Full sidebar 232px with Sparky's tip and the child's name; pink margin line |
| Home | One column: next step, plan, week, topics 2-up, Sparky note, IPM | Two columns under a full-width hero (portrait); three columns with Sparky/IPM/puzzle on the right (landscape) | Three panes: plan, topics, and a right column for Sparky, IPM and the daily puzzle |
| Learn | Topic stickers in one row, current stop card, vertical path | Topic cards across the top, horizontal path, stop detail below (portrait) or beside (landscape) | Three panes: topic list, path, stop detail |
| Practise | Question card, options 2-up, fixed action bar; tabs hidden; pad behind a button | Rail stays; stage on top, Sparky and working pad below (portrait) or stage plus pad side by side (landscape) | Stage about 800px wide with the working pad and Sparky in a 420px side pane |
| Lesson | Board, then narration, steps, "your turn"; fixed play controls | Board with scale above the working; narration and steps below (portrait) or beside (landscape) | Board about 830px wide (today about 340), scale and working side by side, narration, steps and "your turn" beside it |

On practice and lesson screens the sidebar always collapses to the rail so the maths gets the width.

## What survives and what changes

- **Survives as is:** every colour, radius, border and shadow token in `design/tokens.json`; Fredoka and Nunito;
  `bg-paper`; `ui-card` and `ui-card-pop`; the button shape and press behaviour; the hint note; the semantic meaning of
  green, yellow and red; all kind copy.
- **Extended:** tokens gain `topic.*` (5 families, 3 values each), `hl`, `hl-mint`, `sparky`, `margin`, `action-soft`,
  and type steps above 28px for wide screens. `topicColors.ts` maps each topic to a family.
- **Changes:** `Sparky.tsx` is redrawn (green and emoji go). `BottomNav` becomes a responsive nav (tabs, rail,
  sidebar). `PageHeader`'s sticky ink bar is dropped on tablet and laptop (the rail carries the ink). `max-w-lg` single
  column becomes per-page grids. Emoji in `ListRow`, chips, home and chapters are replaced by the icon set. Mastery
  shows as five pencil-shaded dots plus the word, in the topic colour (the `strong` teal band is no longer needed on
  topic cards, which frees teal for Decimals). Living Maths board views get a large-format size.

## Effort in the real app

| Area | Size | Note |
|------|------|------|
| Tokens: topic families, accents, wide type steps | S | `tokens.json`, `build_tokens.py`, Tailwind config |
| Hand-made utilities (`hl`, `tape`, `stamp`, `dots`, `note`, `rough`) | S | CSS in `globals.css` |
| Icon set and `Icon` component; replace emoji across the app | M | about 55 icons; the emoji sweep touches many files |
| Sparky redraw, 4 to 6 moods | S | one component, same props |
| Responsive shell: tabs, rail, sidebar, focus mode | M | layout for the `(app)` group; every page loses `max-w-lg` |
| Home in three layouts | M | data is already there |
| Learn: topic shelf, pencil path, stop detail | L | new path component; needs an ordered list of stops per topic |
| Practise: stage plus side pane, working pad docked beside | M | pad and hint logic exist; this is layout and the option cards |
| Lesson: large board, scale and working side by side, narration pane | L | each Living Maths board view needs a wide layout and bigger type |
| Remaining pages (dashboard, flashcards, mock tests, parent) restyled | L | not designed here; they follow the same parts |
| Design guard tests and `DESIGN.md` updated | S | baselines will move |

## Risks

- **Five topic colours on top of four semantic colours.** Berry (Ratio) sits near "not quite" red and teal (Decimals)
  near the old "strong" band. Mitigated by using topic colours only on stickers, shadows and nodes, never on feedback.
- **Handwriting font.** The system stack differs by device (and Android has no good one). Bundle one open-licence
  face, or drop handwriting and keep the highlighter; nothing essential is set in it.
- **Too much decoration.** Tape, tilt and doodles are rationed here (one taped card per pane, doodles on laptop only).
  The rule needs to be in `DESIGN.md` or it will creep.
- **SVG filter cost.** `#rough` is cheap on a few strokes, but should not be put on animated or large elements on
  low-end Android phones; test the path and the board.
- **Scope.** The app has 16 topics, not five: the families must be assigned (several chapters share a family) and
  each needs an icon. Grades 2 to 9 share the look; older children may want less tilt and fewer doodles.
- **Not verified:** real devices (only Edge at four viewport sizes), screen readers, and the muted "already cancelled"
  and "not yet" maths on the board, which is deliberately below AA because it is inactive.
