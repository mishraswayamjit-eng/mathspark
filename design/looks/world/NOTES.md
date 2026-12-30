# "Adventure" look (code name `world`): notes

Design mock-ups only, 30 Dec 2026. Open `index.html` in a browser: no server, no network, no app code changed.
Fonts load from `src/app/fonts/` by a relative path and every picture is inline SVG, so keep this folder where it
is. Shared styles are in `world.css`; each page adds a small `<style>` block of its own. Tokens and measured
contrast are in `tokens.md`. This replaces the rough exploration that was here before (same file names for
home, learn, lesson, practice and index; all rewritten).

## The idea

A child who picks Adventure gets the same MathSpark, dressed as a small world. Each of the five topic families is
a place on a sea map: Fraction Orchard (parts and percentages), Balance Bay (algebra), Dot Dunes (number), Mixing
Market (comparing) and Shape Peaks (shape and data). Each place is drawn from its own maths: pie-slice fruit trees,
a lighthouse whose lamp is a balance, footprints of shrinking dots, awnings striped 2 to 1, triangle mountains.
The navigation is a calm night sky. Sparky is the same calculator in gold.

The world frames the work and never enters it. On Home, Learn and the topic page the places are big and warm. On a
question or a lesson the colour drops away: the question sits on a plain white card, the Living Maths board is
plain white inside a night-blue frame, and nothing moves while a child is thinking.

## What differs from Notebook, and what is deliberately the same

| Deliberately identical | Different in Adventure |
|---|---|
| Every route, page structure and pane layout (phone tabs under 700px, rail 700 to 1359, sidebar from 1360, focus mode on questions and lessons, the 1180px stage switch) | Paper: warm `#fff9f0`, no grid, no margin line, no rough pencil filter |
| Every word a child reads, including headings, buttons, kind lines, praise and the mastery words | Depth: no 2px ink outlines on cards; soft two-layer shadows; buttons have a 4px bottom edge in a darker shade and press down 2px |
| The four tabs (Today, Learn, Practise, Progress) | Navigation: night-blue rail and sidebar with a few faint stars; the lit tab is a paper tab joining the page; the phone tab bar lights the current tab with a gold disc |
| Meaning colours: indigo = do this, green = right, yellow dashed = help, soft red = not quite | Pop card: a gold ring plus a deeper shadow (Notebook: ink outline, hard shadow, tape) |
| Topic family keys, the topic-to-family table, every emblem shape | Family colours become place colours (four steps instead of three); two families change hue (see decision 1) |
| Fredoka for display, Nunito for reading, the type steps, 48px touch targets, the focus ring | No Patrick Hand: `<Note hand>` renders in Nunito |
| Mastery as five dots plus the word from `masteryBand()` | Dots are raised pebbles; stickers are raised tiles with no tilt; stamps are ribbons; highlighter is a gold swash |
| Sparky's body, screen face, antenna, keypad, cheeks and moods | Sparky is gold with no ink outline, a gold edge under his body and a soft sheen |
| Light Living Maths boards (owner decision 1) | The board sits in a night-blue frame; the board itself stays white with ink maths |
| Stars, XP, streaks, the league link: nothing new | Decoration: place scenes, a gold "you are here" pin and ring, bunting on the session-end card, a sea route made of white dots |

Only the three screens the plan allows have their own layout: the Home hero (the next topic shown inside its place,
with Sparky standing in it), the Learn hub (a sea map of the five families above the usual topic rows) and the topic
page's stops (island nodes on a dotted sea route, plus a three-island overview from 1180px). Everything else is the
Notebook structure with Adventure tokens and parts.

## Pages

| File | What it shows |
|---|---|
| `index.html` | Gallery, the idea, the five places, Sparky's moods, core colours |
| `home.html` | Today: greeting, the hero, stat chips, a recent win, Then, Sparky says |
| `learn.html` | Learn: sea map of families, Living Maths card, Exam topics by family, Extra practice, side pane on laptop |
| `practice.html` | The Practise hub |
| `topic.html` | Equations: standing card, the three stops, Pick a chapter inside stop 2 |
| `session.html` | A question in three states, switched by the dashed strip at the top (mock-up control only): first view, after a miss (kind line, first hint, "Try again"), after a right answer (praise, +20 XP ribbon, "How was it solved?") |
| `session-end.html` | Lesson complete, the three numbers, Next up for you, the four buttons |
| `lesson.html` | "Explain it to me" with a Living Maths balance board, narration, your turn, the whole story, the six controls |
| `progress.html` | My progress: hero ring, This week, exam readiness, My topics by band, Sparky says, Lately |
| `chat.html` | Sparky chat with quick prompts, photo, voice, daily count, and the whiteboard from 1180px |
| `chooser.html` | Pick your look: two live previews, nothing pre-picked, the page itself changes when a card is tapped; below, a mock-up note showing the one-time Home note (in Notebook dress), the profile row and the laptop sidebar switch |

## Decisions for the owner

1. **Family colours.** The plan's places give Algebra teal (Balance Bay) and Number amber (Dot Dunes); in Notebook
   they are violet and teal. *Recommendation: keep the place colours as drawn.* A violet sea or teal dunes would
   read wrongly, and the emblem, the family name and the topic order stay the same, so a child who switches still
   finds their topics. The cost: Number amber sits near the gold of stars and Sparky. Gold is kept for rewards and
   "you are here" only, and amber only for Number stickers and scenes.
2. **Place names only in the artwork.** "Balance Bay" appears on a signpost in the Home scene and on the map art,
   but never as a heading, label, button or spoken text; headings keep the family titles ("Algebra"). This keeps
   wording identical in both looks (plan section 2), so one set of end-to-end tests covers both.
   *Recommendation: art only.* Showing the names as text would be more charming but would split the wording.
3. **Topic page from 1180px.** The plan says the route turns horizontal from 1180px. Stop 2 holds Pick a chapter
   (up to five chapters plus three more rows), which does not fit in three side-by-side columns. I drew a horizontal
   overview of the three stops at the top (links to each stop) and kept the stop sections stacked below.
   *Recommendation: approve this version of "horizontal".*
4. **Gold Sparky without an outline.** Same drawing and proportions as today; the ink outline and hard shadow are
   replaced by a gold edge and a sheen, and his arms and legs stay ink (white on night). Five faces are drawn here
   (hello, thinking, kind, cheering, sleepy); "surprised" still needs drawing. *Recommendation: approve this dress
   before W0-d builds it.* Look at `index.html`, where he stands beside the Notebook Sparky.
5. **The one-time note for existing children.** It appears on Home in Notebook dress: "New: choose your look" with
   "Choose my look" and "Not now". *Recommendation: "Not now" hides it for good*; the Look row in the profile and
   the laptop sidebar switch stay there for later. (The note's body line, "Notebook or Adventure. You can change it
   any time.", and the chooser's "Tap one to try it." and card descriptions are new wording for you to approve.)

## Where the plan and the brief differed, and what I followed

- Plan section 5 pre-selects a default; owner decision 3 (29 Dec) says nothing is pre-selected and existing children
  stay on Notebook until they pick. The chooser follows the owner decision: "Carry on" stays inactive until a card
  is chosen.
- The earlier exploration had five tabs (with Tests), a "stars" total, badges ("New badge: Peak Climber") and a dark
  board. All are gone: the app has four tabs, the brief rules out new rewards, and owner decision 1 keeps boards
  light.
- Plan section 3 says Learn is "a winding route of island stops through each place". The real Learn hub is a list of
  topics by family, so Adventure puts a map of the five places on top and keeps the rows (plan W1-e: "the Learn hub
  as a map of places").

## What would be costly to build

| Area | Size | Why |
|---|---|---|
| Five place scenes, five islands, the sea map | M | Hand-drawn SVG, three crops each (hero, card band, thumbnail); needs an illustrator's eye at Gate W1 |
| Learn map and topic-route overview (look layouts) | M | New layouts fed by existing data; the map needs to work from 320px up |
| De-hardcoding Notebook (W0-a) | L | Ink outlines, hard shadows, tape and tilt written into screens must become tokens and parts first; the raised-edge buttons depend on it |
| Gold Sparky | S | One palette switch in `Sparky.tsx` (outline 0, edge, sheen) plus the missing face |
| Board frame | S | Frame only; the boards stay white, so no board colour changes (the payoff of light boards) |
| Night phone header and rail | S | `PageHeader` and `BottomNav` already isolate this |
| Testing both looks | M, ongoing | Visual snapshots double; every new screen must be seen in both |

## Checked, and not checked

- Checked by looking at screenshots in Edge (Playwright, file:// URLs) at 390, 820 and 1440 wide, first screen and
  whole page, for every page; plus the three question states and the chooser with Adventure chosen. `lesson.html`
  and `topic.html` also at 1180. No page scrolls sideways at any of those widths (measured), and no page loaded
  anything from the network. Screenshots are in `shots/` (not committed).
- Contrast: every text and outline pair used is computed in `tokens.md`; all pass (text 4.5:1, large text and UI
  marks 3:1).
- Not checked: real phones and tablets, Safari, a screen reader, keyboard-only use beyond the focus-ring styles,
  widths between the checked ones, Grades other than 5, and dark mode (none is proposed).
- The HTML was written by a small generator kept outside the repo; from here on, edit the HTML and `world.css`
  directly.
