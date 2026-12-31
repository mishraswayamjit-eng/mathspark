# Playful world: build plan for a second look the child can choose

Status: plan only, 29 Dec 2026. Nothing here is built. It starts after the Notebook look is released.
Mock-ups: `design/looks/world/` (five screens at four widths, rules in `NOTES.md`).
Companion: `design/NOTEBOOK-BUILD-PLAN.md` (the build this one stands on).

## 1. What we are building

A child can choose how MathSpark looks: **Notebook** (graph paper, ink, tape, sunflower Sparky) or
**Playful world** (warm paper, soft depth, each topic family a place on a map, gold calculator Sparky).
The choice is theirs, is offered at sign-up, can be changed at any time from their profile, and takes
effect at once.

The two looks are **two skins on one app**. The questions, answers, grading, lessons, wording, routes
and data are identical. Only colour, shape, depth, type accents, artwork and a few layouts differ.

## 2. The rule that keeps this affordable

Every screen is written once. A look may change three things only:

| Layer | What a look controls | How |
|-------|----------------------|-----|
| 1. Tokens | Colours, radii, borders, shadows, fonts, paper background | CSS variables under `[data-look="notebook"]` and `[data-look="world"]`, generated from `design/tokens.json` |
| 2. Look parts | Artwork and decoration: Sparky, topic sticker or place scene, tape/highlighter/stamp versus badge/ribbon, the nav's dress | About a dozen shared parts in `src/components/ui/` and `src/components/shell/` that read the current look |
| 3. Look layouts | Screens whose *structure* differs | Only three: Home hero, the Learn hub, the topic page's route. Each has two views fed by the same data |

Everything else (about 60 screens) must come out right from layers 1 and 2 alone. If a screen needs its
own `if (look === 'world')`, that is a defect in a shared part, and it is fixed there.

Wording never differs by look. That keeps one set of end-to-end tests valid for both.

## 3. How the two looks map onto each other

| Thing | Notebook | Playful world |
|-------|----------|---------------|
| Paper | Cool graph paper | Warm paper `#FFF9F0`, no grid |
| Depth | 2px ink outline, hard offset shadow | No outline, soft two-layer shadow, 4px button edge |
| Radius | 10 / 12 / 14 / 18 | 12 / 16 / 24 / 32 |
| Type | Fredoka + Nunito, Patrick Hand for notes | Fredoka + Nunito only, larger hero steps |
| Topic families | parts, algebra, number, comparing, shape (colour + sticker) | The same five, as places: Fraction Orchard, Balance Bay, Dot Dunes, Mixing Market, Shape Peaks. Tests are the IPM Summit |
| Sparky | Sunflower, six faces | Gold calculator with its face on the screen; needs the same six faces |
| Decoration | Tape, highlighter, stamps, sticky notes, margin doodles | Place scenes, gold "you are here" ring, ribbons and badges |
| Learn | Topic rows grouped by family; stops on a pencil route | A winding route of island stops through each place |
| Navigation | Paper rail and sidebar | Night-blue rail and sidebar |
| Right / not quite / hint | Green, soft red tint, yellow | Unchanged. No place is green or red, so place colour is never read as right or wrong |

The five families are the same in both looks, so `src/data/topicColors.ts` and `topicIcon.ts` keep
working. Only the colour values and the artwork change.

## 4. Design decisions I recommend (owner to confirm the starred ones)

1. **Living Maths boards stay light in the first release.** The mock-up shows a dark "night" board.
   All eight boards and their checks assume a light surface, and dark boards would double the hardest
   visual testing in the app. In Playful world the board sits on warm paper inside a night-blue frame.
   A dark board can be a later, separate piece of work. ★
2. **One drawn icon set for both looks.** The 81 icons are kept; Playful world gives them a rounder
   stroke and a filled accent through CSS. No second icon set.
3. **Parents see one calm look.** Parent pages, pricing, sign-in for grown-ups, emails and the share
   card do not follow the child's choice.
4. **Mock tests are calm in both looks.** No scenes, no Sparky movement, no decoration.
5. **Where the choice is stored.** ★
   - Recommended first step: a cookie on the device (`ms_look`, one year). No personal data, no database
     change, and the server can draw the right look on first paint.
   - Better later: one new field on the child's record so the choice follows them to a new device.
     This is a database change and needs your approval and a production snapshot.
6. **Default look.** Notebook, unless the child picks otherwise. When Grades 2-3 open, their default
   becomes Playful world. Older grades get the calmer Notebook variant you already asked for; it becomes
   a third entry in the same chooser. ★
7. **Likeness check.** A path of round stops is a familiar pattern in other learning apps. Before
   release, someone other than the builders compares the Learn route with well-known apps. The islands,
   the horizontal route on wide screens and the gold Sparky are what keep it distinct. ★

## 5. The chooser

| Where | What the child sees |
|-------|---------------------|
| Sign-up, after name and grade | "Pick your look": two large cards, each a small live preview (Sparky, a topic card, a button). Tap one, the whole screen changes at once. "You can change this any time." A default is pre-selected, so a child can simply continue |
| Profile | A "Look" row that opens the same two cards |
| Laptop sidebar | A small switch under the child's card (laptop only) |
| Existing children | A one-time, dismissible note on Home: "New: choose your look" |

Behaviour: instant switch with no reload; a 200ms cross-fade, none under reduced motion; the choice is
announced to screen readers; both cards are real buttons with 48px targets; the preview never shows a
maths answer.

## 6. Phases

Sizes: S about half a day of agent time, M about a day, L two or more. All agents are Opus, each in its
own worktree, with the same rules as the Notebook build (owned files, no schema, no new packages, story
page plus screenshots at four widths, typecheck and unit tests before reporting).

### Phase W0: make the app ready for a second look (5 agents, then Gate W0)

| Agent | Work | Size |
|-------|------|------|
| W0-a Audit and de-hardcode | Find every place where the Notebook style is written into a screen instead of a token or part (ink borders, hard shadows, tilt, tape, `font-hand`, graph paper). Move each into a token or a look part. No visible change in Notebook: screenshots before and after must match | L |
| W0-b Tokens | Add the `world` look to `tokens.json` and `build_tokens.py`: paper, place colours (deep / main / mid / soft), radii, soft shadows, button edge, night rail. New tokens for things that were fixed until now (`--outline-width`, `--shadow-card`, `--shadow-pop`, `--paper-pattern`) | M |
| W0-c Look switch | `data-look` set from the cookie in the root layout; a `useLook()` hook; the cookie route; an environment switch `LOOK_CHOOSER` (off = everyone gets Notebook and the chooser is hidden) | S |
| W0-d Gold Sparky | The calculator Sparky with all six faces and the same props, chosen by look | M |
| W0-e Guard tests | Every token exists in every look; text colour pairs meet 4.5:1 in every look, worked out by code; no look name appears in screen files; visual snapshots of the parts gallery in both looks | M |

Gate W0: Notebook is pixel-for-pixel unchanged; the parts gallery (`/dev/ui`) renders fully in both looks.

### Phase W1: look parts and the three look layouts (5 agents, then Gate W1)

| Agent | Work | Size |
|-------|------|------|
| W1-a Parts | Card, Button, ListRow, StatusPill, Note, Stamp, Highlight, TopicSticker, MasteryDots, EmptyState, LoadingState in the world dress | M |
| W1-b Places | Five place scenes and six emblems as small SVGs (hero, card top, thumbnail from one file); a fallback of colour plus emblem where no scene exists | M |
| W1-c Shell | Night rail and sidebar, five-shape tab bar dress, focus mode, page heads | M |
| W1-d Home and chooser | World hero ("your next stop") and world grid; the chooser at sign-up, in the profile and in the sidebar | M |
| W1-e Learn route | The Learn hub as a map of places and the topic page as a route of island stops (vertical on phone, horizontal from 1180px), driven by the existing stops data in `src/lib/learn/stops.ts` and, once built, the chapter map | L |

Gate W1: Home, Learn, a topic page and sign-up played in both looks at four widths.

### Phase W2: the working screens (4 agents, then Gate W2)

| Agent | Work | Size |
|-------|------|------|
| W2-a Practice | Question stage, options, hint, result sheet, session end | M |
| W2-b Lesson player and boards | Stage frame, controls, and every Living Maths board checked on warm paper (colours from tokens; no change to `src/lib/living/**`) | L |
| W2-c Tests, drills, flashcards | Calm variants; index cards and results in the world dress | M |
| W2-d Chat and sheets | Sparky chat, share sheet, pop-ups | S |

### Phase W3: everything else, then polish (4 agents, then Gate W3)

| Agent | Work | Size |
|-------|------|------|
| W3-a Sweep A | Progress, profile, leaderboard, learn sub-pages: fix whatever layers 1 and 2 did not get right | M |
| W3-b Sweep B | Loading, error and empty screens, install prompt, app icon and manifest colours per look | S |
| W3-c Motion and access | Sparky bob, current-stop ring, reduced motion, keyboard, contrast, touch targets | M |
| W3-d Tests | End-to-end smoke run in the world look (sign-up with the chooser, home, learn, one practice session, one lesson, one mock test); visual snapshots of 12 screens at two widths in both looks | M |

### Release

Because of `LOOK_CHOOSER`, this does not need one big release. Each phase can go to production with the
switch off, which changes nothing for children. After Gate W3: turn the switch on for the owner's own
test child, then for everyone.

Rough total: 18 agent runs and four lead gates, a little less than the Notebook build because the shell,
parts, icons and three-layout screens already exist.

## 7. What it costs to keep two looks

- Every new screen and feature must be checked in both looks. The guard tests in W0-e catch most of
  this; the rest is a rule in `design/DESIGN.md`: "no screen is done until it is seen in every look".
- Visual snapshot tests double for the screens they cover.
- New topic families or grades need a place scene, or they fall back to colour plus emblem.
- A third look (the calmer variant) later costs far less: tokens and a handful of parts.

## 8. Risks

| Risk | What we do about it |
|------|---------------------|
| Notebook style is baked into screens more than expected | W0-a comes first and is sized L; Gate W0 will not pass until Notebook is unchanged and the gallery works in both looks |
| The route looks like other apps | Decision 7: an outside likeness check before the switch is turned on |
| Place colour read as right or wrong | No green or red place; green and red stay reserved; the contrast test covers place text pairs |
| The look choice becomes a distraction | One choice, two options, never asked again unless the child opens it |
| Illustration quality | Scenes are simple flat SVG built from each topic's own shapes; the owner reviews the five scenes at Gate W1 before they spread through the app |
| Boards on warm paper lose contrast | W2-b measures every board colour pair; boards may keep a white card inside the frame |

## 9. Owner decisions (29 Dec 2026)

1. **Boards:** light boards in the first release. Dark boards are a later, separate piece of work.
2. **Storage:** the choice is kept on the device (cookie). No database change now.
3. **Every child chooses.** New children pick at sign-up, with nothing pre-selected. Existing children are
   shown the chooser once on Home; until they pick, they stay on Notebook. This replaces the pre-selected
   default in sections 4 and 5.
4. **Names shown to children:** "Notebook" and "Adventure". In code the look stays `world`.
5. **Likeness check:** not needed yet. To be revisited before the chooser is switched on for everyone.

The build starts after the Notebook release, without a further go-ahead.

## 10. Owner decisions (30 Dec 2026), after the Adventure mock-ups

The mock-ups in `design/looks/world/` (index, ten screens, the chooser, `tokens.md`, `NOTES.md`) are approved
as the design to build. Where they differ from sections 3 to 5 above, the mock-ups and this section win.

1. **Family colours:** Adventure keeps its place colours (Algebra teal, Number amber). They differ from
   Notebook's violet and teal on purpose. Number's amber must stay visibly apart from the gold of stars and
   Sparky; the contrast and guard tests cover it.
2. **Place names appear only inside pictures** (signposts, the map). Never as a heading, label or button, so
   wording is identical in both looks and one set of end-to-end tests covers both.
3. **Topic page on wide screens:** a sideways overview of the three stops on top, the stops stacked below
   (the chapter list does not fit three columns side by side). This replaces "horizontal from 1180px".
4. **Gold Sparky:** same character and shape, a gold edge and sheen in place of the ink outline. All six
   faces are needed; "surprised" is still to be drawn.
5. **The one-time note for existing children:** "Not now" hides it for good; the Look row in Profile stays.
   Chooser and note wording as listed in `design/looks/world/NOTES.md`.

Build order for Phase W0 (changed to avoid two agents editing the tokens at once): W0-b tokens, W0-c look
switch and W0-d gold Sparky run together; W0-a (de-hardcode) follows W0-b; W0-e (guard tests) comes last.

6. **Number moves from amber to orange (30 Dec, after the tokens were measured).** The first amber sat about
   5 from the star gold, with a soft background almost equal to the XP chip's. Adventure's Number family is
   now mid `#ee8517`, deep `#6e3f00`, wash `#ffe8c8`, tint `#ffd49a`. `design/looks/world/tokens.md` and the
   mock-up pages still show the amber; `design/tokens.json` is the source of truth. A test holds the orange
   apart from the star gold, Sparky's gold and the Parts family.

## 11. Owner decisions (31 Dec 2026)

1. **"Your look is now Adventure."** (the screen-reader line when a child switches) is approved.
2. **Standing approval for Adventure wording and related design details.** The chooser and note wording in
   `design/looks/world/NOTES.md`, and further small wording, colour, scene and layout choices for this look,
   are decided by the build and reported afterwards. The kind-wording rules still apply.
3. **No likeness check before Release 3.** This replaces decision 5 of 29 Dec and risk row 2 in section 8.
   The app has no subscribers yet.
