# "Playful world" look — notes

Design mock-ups only. Open `index.html` in a browser (no server, no network). No app code was changed.
Fonts load from `src/app/fonts/` by a relative path, so keep this folder where it is.

## The idea in five lines

1. Learning is a journey through a world; every topic family is a **place** with its own colour and shapes.
2. Fractions = Fraction Orchard (pie-chart trees), Equations = Balance Bay (scales, lighthouse), Decimals = Dot Dunes
   (shrinking dots), Ratio = Mixing Market (2:1 striped awnings), Geometry = Shape Peaks; tests = IPM Summit.
3. Learn is a winding route of island stops, not a list. Home leads with the one next stop.
4. Sparky is re-drawn as a gold calculator with its face on the screen, shown large, with five moods.
5. The world frames the work: on question and lesson screens colour drops to a tint and the maths is big and calm.

## Rules

| Area | Rule |
|------|------|
| Base palette | Ink `#1d2a4d` (kept), muted ink `#55627f`, warm paper `#FFF9F0` (replaces graph paper), card `#fff`, soft `#F6EFE2`, line `#EADFCB`, night `#161f3d` (rail, lesson board) |
| Action | Indigo `#4f46e5` (kept) for the one primary button per view; Sparky gold `#FFC233` for "you are here" and rewards |
| Meaning colours | Kept: correct green `#12805c`/`#dff6ea`, not-quite `#b4303c`/`#fdecea` (tint only, never a heading in red), hint yellow `#fff1b8` with dashed edge |
| Place colours | Each place has deep / main / mid / soft. Orchard `#B23A14 #F2643D #FFC9B0 #FFE9DD`; Bay `#0A6B66 #14A39A #A9E3DC #D6F4F0`; Dunes `#7d5100 #F2A81D #FFDF8C #FFF3D1`; Market `#A3246A #D2468E #F3A9CB #FCE3EF`; Peaks `#17609F #2F8FE8 #9CCBF7 #DCEEFF`; Summit = indigo family |
| Contrast | Text only in ink, muted ink, white-on-deep, or deep-on-soft (all 4.5:1 or better by calculation). Main and mid tones are for shapes and meters, never text |
| Type | Fredoka 600 for headings and numbers, Nunito 600–800 for reading. Scale: 13 (chips only) · 15 label · 17 body · 19 title · 22 heading · 26–36 hero · question 21/24/28 · lesson line 46/58/68 (phone/tablet/laptop) |
| Radius | 12 tile · 16 control · 24 card · 32 stage and hero · pill for chips and meters |
| Depth | Soft two-layer shadows (`--sh-1` cards, `--sh-2` hero and stage) replace hard ink offsets. Buttons get a 4px inner bottom edge. No 2px ink outlines |
| Motion | Sparky bobs 5px over 3.6s; the current stop pulses a ring every 2.4s; press = scale .98. Nothing else moves outside Living Maths. All off under `prefers-reduced-motion` |
| Touch | Every control 48px or taller; options 64–76px; tabs 56px |

## Icons and illustration

- **Icons:** one hand-made set on a 24px grid, 2.2px round strokes, some with a filled accent, kept as an SVG
  `<symbol>` sprite and coloured with `currentColor`. They replace emoji everywhere. Six topic emblems
  (pie, balance, dots, 2:1 bars, triangle and circle, flag peak) come from the same grid.
- **Scenes:** each place is one flat-layer SVG (400×220, cropped with `slice`) built from that topic's shapes, so the
  same file works as a hero, a card top and a thumbnail. About 1–2 KB each, no raster images.
- **Sparky:** one SVG, moods swap the face and arms only (happy, guiding, waving, thinking, cheering).

## What changes per device

| Screen | Phone 390 | Tablet 820 / 1180 | Laptop 1440 |
|--------|-----------|-------------------|-------------|
| Navigation | Bottom tabs (5) | Night rail, icon over label | Full sidebar with Ask Sparky and child card |
| Home | Hero, trail, world 2-up, streak, mock | 820: hero split; trail beside streak and mock; world 3-up. 1180: adds a sticky right pane | Three panes: sidebar, hero and world, today pane |
| Learn | Place chips, vertical route, stop sheet | 820: place cards, vertical route beside stop detail. 1180: horizontal route | Horizontal route, detail pane, next place |
| Practise | Question, bar picture, options, help below | 820: stage on top, help and working pad below. 1180: stage left, pad and help right, fits one screen | Larger stage and type, same two panes |
| Lesson | Board stacked (working, then scale), narration, your turn, controls | 820: board split working / scale, transport bar, two cards. 1180: board fills the left, side pane right | Board about 860px wide, 68px current line |

Practice and lesson are focus screens: no bottom tabs on phone, and the laptop sidebar collapses to the rail.

## What survives, what changes

| Survives | Changes |
|----------|---------|
| Role names `ink`, `card`, `soft`, `line`, `action`, `success`, `retry`, `hint`, `star` and their meanings | `canvas` becomes warm paper; graph-paper grid retired; hard `shadow-hard-*` retired |
| Fredoka + Nunito, 48px targets, kind copy rules | Type scale gains larger steps for tablet and laptop |
| `Button`, `Card`, `ListRow`, `IconButton`, `PageHeader` APIs | Restyled (radius, soft depth); new `place` variant driven by a `--p*` colour set |
| Hint note (yellow, dashed), feedback panel logic, progress meter | Sticky ink header replaced by per-screen heads; `BottomNav` joined by `Rail`/`Sidebar` |
| Living Maths engine, tokens, `BalanceScale` motion | Board gets a dark "night" theme and a split layout; scale redrawn with bags |
| `Sparky` props (`mood`, `size`) | New artwork and two extra moods; emoji extras removed |
| Topic colour map (`src/data/topicColors.ts`) | Replaced by the five place sets plus a topic-to-place table |

## Effort to build in the real app

| Area | Size | Notes |
|------|------|-------|
| Tokens: place colour sets, paper, radii, soft shadows | S | `tokens.json` + `build_tokens.py`; lower the design-guard baselines |
| Icon sprite replacing emoji | M | Mechanical but touches many files |
| Sparky redraw and moods | S | One component |
| Place scenes for all topic families (Grades 4–5 first) | M | 5 drawn here; other grades and topics need more, plus a topic-to-place map |
| App shell: rail, sidebar, focus mode | M | New layout in `(app)/layout.tsx`; every page loses `max-w-lg` |
| Home | M | Same data; new hero, trail and world grid |
| Learn route map | L | Needs an ordered list of stops per topic and "current stop" from the brain engine |
| Practice two-pane with working pad | M | Pencil pad exists; layout and option restyle |
| Living Maths board theme and split layout | L | Dark theme across all board views; bigger type; scale artwork |
| Other screens (tests, progress, parent, onboarding) not drawn | L | Follow the same rules |

## Risks

- **Scope of illustration.** Every topic family in Grades 2–9 needs a place; five are not enough. Fall back to
  the place colour with an emblem where no scene exists.
- **Age range.** The world suits 9–11; older grades may find it young. A calmer skin of the same tokens may be needed.
- **Stops need data.** The route assumes each topic has an ordered set of stops; today topics are flat.
- **Dark board.** All Living Maths boards and their unit-tested colours assume a light surface; contrast must be rechecked per board.
- **Two colour jobs.** Place colour must never be read as right/wrong: green and red stay reserved, which is why no place is green or red.
- **Likeness.** A path of round stops is a common pattern; the islands, the horizontal route on wide screens and
  the gold Sparky keep it distinct, but have someone check it against well-known apps before launch.

## Checked and not checked

- Checked: every screen screenshotted in Edge at 390×844, 820×1180, 1180×820 and 1440×900 (`shots/`, with
  `practice-miss-*` and `practice-right-*` for the other two states); no horizontal overflow at any size.
- Not checked: Safari on a real iPad or iPhone, a screen reader, automated contrast tooling (ratios were worked
  out by hand for the text pairs), and sizes between the four breakpoints beyond a quick resize.
- The HTML was generated by a throwaway script kept outside the repo; edit the files directly from here on.
