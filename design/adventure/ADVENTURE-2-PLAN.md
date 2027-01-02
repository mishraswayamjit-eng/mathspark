# Adventure 2: from a second skin to a second way through MathSpark

Status: design only, 1 January 2027. No app code, tests or tokens changed.
Mock-ups: `design/adventure/mockups/` (open `index.html`; phone 390px and laptop 1280px).
Replaces, once approved: sections 1 to 3 of `design/PLAYFUL-WORLD-BUILD-PLAN.md` ("two skins on one app") and
the rule in `design/DESIGN.md` section 10 ("a look may change only tokens, parts and three layouts").

The owner, 1 January 2027: "It seems only like a second skin ... I wanted an experience transformation, a more
gamified and kid-friendly Adventure." And: "being learning and IPM exam oriented is the key thing."

---

## 1. Audit: what was promised, what shipped

Three sources: the first exploration (`git show e0ce16ac:design/looks/world/`, 29 Dec), the approved mock-ups
and plan (`design/looks/world/`, `design/PLAYFUL-WORLD-BUILD-PLAN.md`, 30 Dec), and the live code on `rel-4-1`.

| Screen | First exploration (29 Dec) | Approved design (30 Dec) | Live code | Gap against the owner's intent |
|---|---|---|---|---|
| Home | Hero "your next stop", a trail, a world grid, a stars total | Next topic shown inside its place, Sparky standing in it | `HomeHero` picks `HomeHeroAdventure` (the same card, standing in its `PlaceScene` with Sparky and a pin); the rest of Home is the Notebook page | A picture behind one card. No quest, no sense of where you are |
| Learn map | "A winding route of island stops through each place"; horizontal route from 1180px | A sea map of the five families *above the usual topic rows* | `LearnHubWorld`: `SeaMap` of five islands whose labels jump to the family bands below; then the shared `TopicList`. The map draws no progress ("Notebook shows none") | A decorative header on a list. Nothing fills in as the child learns |
| Topic page | Island stops | Island nodes on a dotted sea route; a three-island overview from 1180px | `TopicRouteWorld`: the same three stops (watch, practise, check), same rows, same Pick a level and Pick a chapter | Closest to the plan; still the same page with islands for bullet points |
| Practice question | "The world frames the work: colour drops to a tint" | Plain white card, the Notebook structure (`session.html`) | The Notebook screen (`practice/[topicId]/page.tsx`, `QuestionCard`, `SessionChrome`) with Adventure tokens: night rail, gold ring, soft shadows | Identical to Notebook. This is the owner's screenshot |
| Answer feedback | Not drawn | Praise, a "+20 XP" ribbon, "How was it solved?" | `ResultPanel`, `RetryNudge`, mini `Confetti`, `XpFloat`: shared, same in both looks | Identical to Notebook |
| Session end | Not drawn | The same card with bunting and the place across its top | `SessionEndScreen` with `PlaceBanner` (a 96px strip of the place); otherwise identical | A strip of picture |
| Progress | Not drawn | Notebook structure in Adventure dress (`progress.html`) | Shared `ProgressView`, tokens only | Identical to Notebook |
| Daily challenge | Not drawn | Not drawn | Shared page, tokens only | Identical to Notebook |
| Mock test | Calm | Calm in both looks | Chrome hidden on a running test (`isAppChromeHidden`); no scene, no Sparky | As intended. Keep |
| Rewards | Badges ("New badge: Peak Climber"), a stars total | Removed: "the brief rules out new rewards" (`design/looks/world/NOTES.md`) | None beyond the shared XP, streak and league | No collectibles, no moments |

**Why.** The build delivered what was approved. The gap is in the brief itself: from 29 December Adventure was
defined as "two skins on one app ... only colour, shape, depth, type accents, artwork and a few layouts differ"
(build plan, section 1), guarded by tests (`twoLooks`, `designRatchet`, `shellLook`) that forbid any screen from
knowing the look. The 30 December mock-ups then removed the first exploration's game elements (badges, stars, the
winding route) and kept "the world frames the work and never enters it". So the screen where a child spends most
of their time, the question, was guaranteed to be the same in both looks. The owner's "experience
transformation" was never in the approved design. Fixing it means changing that rule, not polishing tokens.

---

## 2. The concept: Adventure as a journey through the same maths

**In one paragraph.** A child who picks Adventure travels an archipelago. Each of the five topic families is an
island (the places already drawn in code: Dot Dunes, Balance Bay, Fraction Orchard, Mixing Market, Shape Peaks),
each Grade 5 topic is a trail on its island with a landmark that is built up as the child's mastery grows, and
each chapter is a stop on that trail. Practice becomes a **quest**: ten stepping stones across the water, the
child's pennant hopping one stone per answer, Sparky walking beside them as the guide who carries the lantern
(the hints) and knows the way (the verified steps). Right answers pop, spark into the XP satchel and light the
stone gold; a miss never costs progress: Sparky lights the lantern, the child has one more go, and the stone is
still crossed, coloured "learned on the way". Every quest ends at **camp**, where the trail is replayed, the
satchel is counted, and the topic's lighthouse lights a new window if the mastery word moved up. Home is the camp
with **today's quest** (three small steps) and a logbook that never scolds. Hard questions arrive as **Challenge
stones**; a **Gate trial** of exam-style questions waits at the top of each trail; the **IPM Summit** is the mock
test, calm and quiet. Underneath, every question, answer, grade, XP amount and mastery rule is exactly what
Notebook uses.

### 2.1 The contract with parents (non-negotiable)

1. **Same truth.** Questions, keyed answers, hints and steps come from the verified bank. Grading stays
   server-side and deterministic; only the first answer is graded; XP and mastery rules do not change. No model
   decides anything in Adventure; Sparky's story lines are fixed copy lists, like `src/lib/tutor/reactions.ts`.
2. **The world may enter the work, never the maths.** Scenery, motion and story sit around the question board.
   The question text, the numbers, options and figures are never tilted, animated, hidden or coloured by topic.
   Nothing moves on screen while the child is reading or thinking; motion happens only as a response to them.
3. **Exam first.** Every fiction maps to an exam fact: island size is the family's share of the exam; "Steep path"
   is Hard; a Challenge stone is exam-style; the Summit is a timed mock. The plain term is always visible beside
   the story word ("Steady path · Medium").
4. **Kind, never anxious.** No Wrong, Incorrect, Failed or Error. No lives, hearts, timers on ordinary questions,
   streak loss, countdowns to lose a reward, or nagging. A day off shows nothing at all.
5. **Rewards mean something.** Collectibles follow mastery (which needs right first answers on different days),
   never time spent or taps. Nothing random, nothing to buy, no currency to spend, no "come back or lose it".

### 2.2 The core loop

```
Camp (Home) ──► Today's quest: 3 small steps ──► a Quest (10 steps on a trail)
   ▲                                                   │  right: stone gold, sparks, +XP
   │                                                   │  miss: lantern (hint), one more go, the way (steps)
   │                                                   ▼
Map fills in ◄── landmark window lit (mastery) ◄── Camp (session end): recap, satchel, look again, next quest
```

A quest is exactly today's practice session (`LESSON_SIZE` = 10, same server picks, same review round, which
becomes "Look again with Sparky").

### 2.3 The world, mapped to the topic families and Grade 5

Island size on the map follows the family's share of the exam, summed from `examWeight` in
`src/data/topicTree.ts` (Grade 5 totals 1.00). Place names would appear as text in Adventure (owner decision 2 below).

| Island (family) | Exam share | Trails (Grade 5 topics) | Landmark built by mastery |
|---|---|---|---|
| Fraction Orchard (`parts`) | 31%, "Big in the exam" | Fractions (14%), Percentage & Money, Profit & Loss, Simple Interest | A fruit tree per trail, filling slice by slice |
| Dot Dunes (`number`) | 29%, "Big in the exam" | Numbers & Place Value, Addition & Subtraction, Multiplication & Division, Square Numbers & Roots, Decimal Fractions (11%) | A dune tower of dots, one ring per band |
| Balance Bay (`algebra`) | 14% | Equations, Algebraic Expressions, Integers, BODMAS, Sequences & Series | A lighthouse whose lamp is a balance; one window per band |
| Mixing Market (`comparing`) | 13% | Divisibility, HCF & LCM, Ratio & Variation, Time, Distance & Speed | A market stall, one awning stripe per band |
| Shape Peaks (`shape`) | 13% | Angles & Lines, Triangles, Area & Perimeter | A peak with a path, one camp per band |
| IPM Summit (tests) | all | Mock tests ("practice climbs") | None: the Summit is calm |

Extra topics (Counting, Measurement, Mixed) sit as small coves on Dot Dunes, off the main route. Grade 4 uses the
same five islands with its own trails (`TOPIC_FAMILY` already maps every id). The mock-ups draw one landmark
style for all trails; per-family landmark art is Phase C.

**Chapters (Pick a chapter, Grade 5).** Each chapter is a **landmark stop** on its trail ("Choose a landmark"):
"All of Equations" first, then the chapters in teaching order from `src/lib/chapters/chapters.ts` (for Equations:
Solving simple equations, Trickier equations, Two letters and formulas, Equations in stories). Same
`chapter=<id>` link, resolved server-side by `chapterForPractice()` exactly as today.

**Levels (Pick a level, every grade).** "Choose your path", same `level=` link, same `levelForPractice()`:

| Path (story word) | Plain term always shown | What it is (unchanged) |
|---|---|---|
| Surprise me | Mixed | The adaptive mix (default) |
| Gentle path | Easy | Easy only, never repeats |
| Steady path | Medium | Medium only |
| Steep path | Hard | Hard and exam-style only |

When a pinned level runs out, camp offers "Try the Steep path next" or "Back to Surprise me" (today's
`levelOffers`).

### 2.4 The quest step (the practice question screen): `mockups/practice.html`

**Phone (390px).** Top third: the trail scene of the topic's island (sky, sea, the start shore, the camp island
with its landmark). Over it: back, "Equations quest · Balance Bay · Algebra", the XP satchel. Across the water:
ten stones on a dotted path; stones behind are gold (right first time) or blue (learned on the way); the current
stone is ringed and carries the child's pennant with their initial; the last stone is camp. Below: the **question
board**, a white card overlapping the scene, with Sparky peeking over its corner; chips "Step 4 of 10", the
chapter, the path ("Steady path · Medium"); the question at 23px (28px from `tab`); four **answer stones** (76px
tall, letter disc, 26px value, a 5px edge that presses down 4px). Under the board: Sparky with one line. Bottom
bar: lantern (hint), Working space, Ask Sparky.

**Laptop (1280px).** Night rail; the scene spans the width with the trail across it; the board on the left; the
companion pane on the right with a large Sparky, his line, the lantern, the working space and "Ask Sparky".

**Motion (all transform and opacity; all off under reduced motion).**

| Moment | What moves | Timing |
|---|---|---|
| Thinking | Nothing. The sea is still, Sparky is still | - |
| Tap | The answer stone presses down 4px | 80ms |
| Right | Stone turns green and pops (0.96 to 1.06 to 1); ten sparks burst from it and fly to the satchel; the satchel bumps and counts +20; Sparky hops with a cheering face; the pennant hops along the path to the next stone; the moment card rises | pop 450ms; sparks 820 to 1200ms, staggered 25ms; hop 650ms after 350ms; count 500ms after 800ms |
| First miss | The chosen stone settles (a 1.5 degree wobble, not a shake) and is marked with a dashed soft-red rim and "Your first try"; Sparky turns kind and lifts the lantern; the lantern card rises with the first hint | 420ms |
| Second go right | As Right, without sparks or XP (the second go is never graded); the stone behind turns blue | as Right |
| Second miss or "Show me the way" | The keyed answer turns green, the steps appear as numbered stepping stones, the pennant still moves on | 350ms |
| Challenge stone | The board gets a gold frame and a "Challenge stone · exam-style" crest; Sparky says to read it twice. Right: "Challenge stone cleared!"; same +20 XP | - |

**Words.** Reuse `RETRY_LINES` and the praise list unchanged: "Not quite — let's think about this together!",
"You got it this time!", "Good try! Let's look at it another way.", "No problem. Let's look at it together."
New Adventure lines are short and fixed: "Take your time. I'm right here.", "I've lit the lantern. Look at the
hint, then have one more go.", "Nothing is lost. This one is now a stone you have learned."

**Screen readers.** The scene and trail are `aria-hidden`; the trail's meaning is spoken in the polite live
region ("Right. Plus 20 XP. ... You move on to step 5."). Answer stones are real buttons named "Answer D: 15".
The live region carries the kind line and the hint on a miss.

### 2.5 Camp (session end): `mockups/camp.html`

The island at dusk: tent, the planted pennant, a campfire, Sparky sitting by it, the landmark lit. The card:
"Quest complete!", the topic, chapter and path; the ten-stone recap (gold and blue, never red); the satchel (+XP,
right first time, learned on the way); **the landmark moment** only when `masteryBand()` moved up for the topic
("A new window is lit ... Equations is Getting there"), otherwise one calm line ("The lighthouse grows as
Equations gets stronger"); **Look again** (today's review round, "Sparky saved 3 questions"); **Next quest**
(today's recommendation, or the level offer); Practise again, Back to camp, Send to a grown-up (today's share
sheet). No chest, no random prize.

### 2.6 Camp home and today's quest: `mockups/home.html`

The camp on the island of the child's next trail, Sparky waving, "Good morning, Riya!". **Today's quest** is
three small steps, each with a lantern that lights itself when the step is truly done:

| Step | Source (all existing) | Done when |
|---|---|---|
| Walk 5 steps on *next trail* | `/api/recommendations` (the brain's next action) | 5 first answers today in that topic (server attempts) |
| Today's challenge | the daily challenge | the server reports today's challenge completed |
| Look again at *n* saved questions | recent first-try misses not yet answered right (a read of `Attempt`) | those are answered, or there are none (the step is then left out, not shown as missed) |

All three lit: the camp lantern glows and Sparky says so. Nothing happens on a day the child does not come.
**This week's logbook**: footprints on days explored ("3 days of exploring so far. Every visit counts."). The
streak still exists for Notebook and the parent report; Adventure never shows a number that can fall to zero.
Then: Carry on your trail (the mini trail), the map, the IPM Summit card.

### 2.7 The map (Learn): `mockups/map.html`

Five islands sized by exam share, joined by a dotted sea route rising to the IPM Summit; a boat sails the route
(still under reduced motion). Each island shows its name, lamps (the average band of its trails) and, for the two
largest, "Big in the exam". The gold "you are here" pin sits on the island of the next trail. Tapping an island
opens its sheet (phone) or pane (laptop): trails with their landmark, band word and five lamps, the next one
marked. Tapping a trail opens the trail: Choose your path, Choose a landmark, "Start the quest · 10 steps" and
"Watch Sparky solve one first" (Living Maths or the lesson, when the topic has one). This replaces the topic page
in Adventure; the Notebook topic page is untouched.

### 2.8 Rewards, and exactly what earns them

| Reward | Earned by | Phase |
|---|---|---|
| Sparks into the XP satchel | The existing XP for a right first answer (20, review 10), within the existing daily cap | A |
| Gold stones on the trail | Right first time, in this quest only | A |
| Landmark windows (five per trail) | The topic's `masteryBand()`: 0, 2, 3, 4, 5 windows exactly like `MasteryDots`; "Mastered" needs 5 or more answers (`MASTERED_MIN_TRIES`) | A (camp), B (map) |
| Island lamps on the map | The average band of the island's trails | B |
| Today's quest lanterns | The three steps in 2.6 | B |
| Landmark flags on chapters | 5 or more right first answers in the chapter on at least 2 days (derived from `Attempt` + the chapter classifier; no storage) | C |
| Gate trial cleared | 4 of 5 right first time in a Gate trial (below) | C |
| Sparky's explorer kit | A cosmetic item per island when any trail there reaches Strong (a compass for Shape Peaks, a spyglass for Balance Bay, ...). Only looks; no powers | C |

Never: loot boxes or any chance-based prize, a shop, a second currency, streak freezes, "last chance" messages,
leaderboard pushes in Adventure, badges for minutes spent.

### 2.9 Challenge stones and Gate trials (the "boss" rounds)

- **Challenge stone (Phase A).** Any question served with difficulty Hard in a Mixed quest, and every question on
  the Steep path, wears the Challenge crest. Label only: same grading, same XP, same help ladder.
- **Gate trial (Phase C).** At the top of each trail: five exam-style Hard questions from that topic (the existing
  `level=hard` serving, with an optional chapter), in a quiet stone gate scene. Suggested when the trail reaches
  Strong; never locked. Clearing it (4 of 5 right first time) plants a gate flag on the landmark. A session of
  five is a client-side session-length option (`LESSON_SIZE` is a client constant); no server change.

### 2.10 Living Maths, lessons and Sparky chat

- **"Watch Sparky solve it"** plays today's Living Maths or Teach lesson unchanged, inside a story-scroll frame
  (the boards stay light, owner decision of 29 Dec). After it, "Now it's your turn" becomes "Your turn on the
  trail".
- **Ask Sparky** is on the quest screen in every state (bottom bar on phones, companion pane on laptops), on Home
  and on the map. Today's Adventure and Notebook practice hide the floating button and put "Ask Sparky" in the
  side pane, which is below the fold on a phone; this answers the owner's separate question about chat on
  Practice and Learn. The chat itself, its prompt, model and daily cap are unchanged.

### 2.11 What stays calm

Mock tests (the Summit) run exactly as today in both looks: no scene, no trail, no Sparky, no sounds while the
clock runs. The Summit frames only the entry card and the results ("Sparky looks through it with you
afterwards"). Grown-up pages, sign-in and everything before sign-in stay Notebook (`appLook()`). Notebook is
unchanged: the calm, focused option, and the look for a child who finds motion distracting.

### 2.12 Accessibility

- Reduced motion: every animation finishes on the first frame; sparks, hops and wobbles are skipped; the count
  jumps to its value; the map boat stops. The moment still reads fully in words.
- Contrast: question text is ink on white; chips and buttons use token pairs already measured for Adventure in
  `designTokens.test.ts`; new pairs (white on bay deep, gold ink on gold) go into `PAIRS`. Colour is never the
  only signal: the right stone has a tick, the first try has a label, the trail states are spoken.
- Targets: answer stones 76px, every button 48px or more, islands on the map are buttons of at least 48 by 48.
- Screen readers: scenes `aria-hidden`; one polite live region per screen; the map is a list of buttons in a
  labelled group; the path and landmark pickers are radio groups.
- Focus: the global ring; on night surfaces the sunflower ring as today.

### 2.13 Performance on a cheap Android phone

Budget: first paint of the quest step no slower than today; a right-answer moment under 16ms per frame on a
4-year-old mid-range phone. How: scenes are small inline SVG already in the bundle (`src/components/places/`);
only `transform` and `opacity` animate; at most ten spark elements, removed when done; no CSS filters, blur or
big box-shadow animation; the scene is drawn once per quest, not per question; Web Animations API or CSS only
(GSAP is available but not needed here); everything decorative is lazy and skipped under reduced motion or when
`navigator.hardwareConcurrency <= 4` and the device reports `saveData`.

### 2.14 What is stored

| Thing | Where it comes from | Storage |
|---|---|---|
| Answers, XP, mastery, streak, review | Unchanged server logic | Existing tables |
| Trail position and stone colours | The session's results (client state today) | None |
| Landmark windows, island lamps | `masteryBand()` from the progress Learn already loads | None |
| Today's quest | Recommendation, daily challenge status, today's attempts, recent misses | None (reads) |
| "Celebration already shown" flags, daily-quest "seen" | Device | `localStorage`, safe to lose (at worst a moment replays) |
| Gate flags (Phase C) | Device for Phase C; a small table later if the owner wants them to follow the child | `localStorage` first |
| The look itself | `ms_look` cookie as today | Cookie |

**No schema change is needed for Phases A to C.** Device storage is enough because everything that matters is
derived from server data; only cosmetic "seen" flags live on the device. If the owner later wants Gate flags or
the look to follow a child to a new device, that is one small table or column, with approval and a snapshot.

---

## 3. Architecture: an experience without forking the app

**The rule change.** From "a look is only tokens, parts and three layouts; screens never name a look" to:
*"A look is tokens and parts, plus an experience dress for a short, listed set of screens. Screens still never
name a look: they render dress slots, and one registry picks the dress."*

**The mechanism.**

- `src/lib/look/dress.ts` (look-aware): `useDress()` returns the slot components for the current look, and a
  `CalmDress` provider forces Notebook slots (mock tests, grown-up pages). The registry is typed:
  `Dress = { SessionTop: ComponentType<SessionTopProps>; AnswerOptions: ...; Moment: ...; Companion: ...;
  SessionEnd: ComponentType<SessionEndProps>; ... }`, so both dresses take exactly the same props.
- Notebook slots are today's components, moved behind the registry with no markup change (pixel-identical).
- Adventure slots live in `src/components/adventure/**` (look-aware, presentational only: data and handlers come
  in as props).
- Pure, look-free logic lives in `src/lib/adventure/**` and is unit-tested: `trailState(results)`,
  `landmarkWindows(band)`, `islandLamps(progress)`, `pathName(level)`, `dailyQuest(inputs)`, `isChallenge(q)`.
- The practice page keeps every effect, fetch, grading call and `data-testid`; it swaps JSX for slots
  (`<D.SessionTop ... />`, `<D.AnswerOptions ... />`, `<D.Moment view={resultView(...)} ... />`).
  `QuestionCard` gains an `optionsSlot` so the daily challenge and tests keep the Notebook options.
- Kill switch `ADVENTURE_QUESTS` (default on once released): off gives today's tokens-only Adventure.

**Guard tests.**

| Test | Change |
|---|---|
| `lookPaths.ts` | Add `src/components/adventure/`, `src/lib/look/dress.ts`. Everything else stays look-blind |
| `twoLooks` | Unchanged in spirit: still no look names outside the list; no descendant look CSS |
| new `adventureDress.test.ts` | Every slot exists in both dresses; Adventure slots import no grading, fetch or `src/lib/llm/**`; the `data-testid`s the E2E suite uses appear in both dresses; no Wrong/Incorrect/Failed/Error in `src/components/adventure/**`; every keyframe there has a reduced-motion rule; mock-test routes render inside `CalmDress` |
| "Wording never differs by look" (DESIGN 10) | Amended: Adventure may add story words; the plain term stays visible or in the accessible name; E2E uses test ids and plain names |
| `designRatchet`, `designTokens` | Unchanged; Notebook counts must not move |
| E2E `e2e-adventure` job | Extend with one quest (right, miss, second go), camp, map to quest |

**Phases.**

| Phase | Screens | New components | Size | Risks |
|---|---|---|---|---|
| **A: the quest** (biggest visible change, least work) | Practice question, answer feedback, session end; Ask Sparky on the quest screen | `dress.ts`, `QuestScene`, `QuestTrail`, `QuestBoard`, `AnswerStones`, `QuestMoment` (right, lantern, the way), `CompanionDock`, `Camp`; `src/lib/adventure/{trail,landmark,path,challenge}.ts` | L (about 3 agent runs + lead gate) | The 2,485-line practice page: slot extraction must not change behaviour (keep test ids, run both E2E jobs); Notebook must stay pixel-identical (shoot before and after); motion on low-end phones; the wording amendment |
| **B: the world** | Learn map with real progress, the trail sheet (topic page with paths and landmarks), Camp home with today's quest and logbook | `IslandMap` (built on `SeaMap`), `IslandSheet`, `TrailSheet`, `CampHome`, `TodaysQuest`, `Logbook`; `src/lib/adventure/{islands,dailyQuest}.ts`; one read endpoint for "recent misses" if the existing data does not cover it | L | The map from 320px with 21 trails; daily-quest completion must come from server facts, never from taps; Home performance |
| **C: depth** | Collectibles (landmark art per family, chapter flags, explorer kit), Gate trials, the Journal (album of landmarks), Summit framing | `Landmark` art x5, `GateTrial` scene and five-question session option, `Journal`, `ExplorerKit` | M to L | Reward inflation (keep the list in 2.8 closed); fairness of chapter flags; more art to keep consistent in both looks' guard tests |

---

## 4. Decisions needed from the owner

1. **Overrule "screens never name a look" for listed experience screens** (practice, feedback, session end, Home,
   Learn, topic page), using the dress registry and the new guard test in section 3. *Recommend: yes.* Without it
   Adventure cannot be more than colours.
2. **Adventure may use story words** (quest, step, camp, lantern, Steady path, island names as text) with the
   plain exam term always visible beside them. *Recommend: yes.* It amends "wording never differs by look" (30
   Dec decision 2); E2E keeps working on test ids and plain names.
3. **Rewards are tied only to mastery and real completion** (landmark windows from `masteryBand()`, lanterns from
   server facts), with no randomness, shop or currency, and Adventure shows no streak that can fall.
   *Recommend: yes, and keep the reward list in 2.8 closed unless you add to it.*
4. **Keep the word "XP"** (drawn as sparks) rather than renaming it, so the parent report, league and Notebook
   agree. *Recommend: keep "XP".*
5. **Gate trials are five questions**, not ten (a client session-length option; no server change).
   *Recommend: five*, for a short, exam-style "boss" that a Grade 4 child can finish.
6. **Release path:** build Phase A behind a new `ADVENTURE_QUESTS` switch, show it to you on the dev branch, then
   release A before starting B. *Recommend: yes*, so you judge the transformation on the screen that matters
   most before the map work begins.

---

## 5. What was not checked

- The mock-ups were checked in Microsoft Edge (headless) at 390 and 1280 wide (some at 820): no sideways scroll,
  no network requests, no script errors. Not checked: real phones, Safari, a screen reader, keyboard-only use
  beyond the focus ring, or frame rate on a low-end Android.
- Contrast of the new pairs was chosen from measured Adventure tokens but not computed for this document.
- Daily-quest data: "recent misses not yet answered right" may need a new read query; whether an existing
  endpoint already returns it was not verified.
- No likeness check of the quest trail against other apps (owner decision of 31 Dec: not needed before release).
