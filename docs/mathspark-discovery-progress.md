# MathSpark discovery (search, AI search and parent trust): progress

Branch `discovery-1` (from `rel-3-2`), then `r4-discovery` (`discovery-1` merged with the release code `31705fc`), for
Release 4. Nothing here is deployed.
Last updated 1 Jan 2027. Phase 0 (baseline), Phase 1 (technical discovery and trust) and the Phase 1 follow-ups are
done; Phase 2 has not started.

## Owner decisions applied (31 Dec 2026)

1. **Marketing and pre-login pages are always Notebook** and never read the look cookie, so they can be prerendered.
   The look chooser applies only inside the app (`src/app/(app)`). Extended 1 Jan 2027: every page a visitor sees
   before signing in, inside the app too, is Notebook; the chooser and Adventure apply only to a signed-in child.
2. **No rights to IPM past papers.** No public page, metadata or structured data may claim past papers, real or
   official IPM questions, affiliation, or past-paper counts. Wording: "modelled on IPM exam patterns". A
   "not affiliated with the organisers of the IPM exam" line sits where IPM is named prominently.
3. **AI training crawlers (GPTBot and others): undecided.** One named setting in code; search and AI-search/answer
   crawlers are allowed; training crawlers are neither blocked nor named.

No domain is bought yet: everything works with `NEXT_PUBLIC_SITE_URL` unset (no canonical, empty sitemap, `noindex`).

---

## Phase 0: baseline (as found on `rel-3-2`, before any change)

| Item | Finding |
|---|---|
| App root, router, versions | `src/app`, App Router. Next 14.2.35, React 18.3.1, TypeScript 5.9.3 |
| Route groups | `(marketing)`: `/` and `/pricing` (outside the app shell). `(app)`: everything else, including `/start`, `/auth/*`, `/student/login`, `/dev/*` and the signed-in app. `api/*` route handlers |
| Public versus private | Public: `/`, `/pricing` (only while `MONETIZATION_ENABLED`; it is `false`, so `/pricing` renders nothing and sends visitors to `/` on the client). Public but onboarding or sign-in: `/start`, `/student/login`, `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/parent-link/*`. Public by link: `/parent/[studentId]` (share link) and `/profile/[id]` (public profile). Developer pages `/dev/*`: "not found" in production without the unlock cookie. Everything else needs a child or parent session |
| Metadata inheritance | Root layout `metadata` (`metadataBase` from `SITE_URL`, title default + template `%s \| MathSpark`, description, manifest, Open Graph `en_IN`, Twitter `summary_large_image`). `(marketing)/layout.tsx` set a title string, so the template produced **"MathSpark — Maths Practice & IPM Prep for Grades 4–5 \| MathSpark" (brand twice)**. Per-page `metadata` in `pricing/layout.tsx` and the `auth/*` layouts; three auth layouts already `noindex` (`parent-link`, `confirm-new-email`, `unsubscribe`). `/start` and `/student/login` had no metadata of their own |
| Middleware | `src/middleware.ts`: NextAuth `withAuth` on `/parent/dashboard` and `/parent/add-child` only |
| robots, sitemap, canonical, JSON-LD | **None.** `/robots.txt` and `/sitemap.xml` were 404; no canonical; no JSON-LD |
| Share image | `src/app/opengraph-image.tsx` (edge, 1200×630, alt "MathSpark — Maths Practice & IPM Prep") |
| Manifest, service worker | `public/manifest.json` (`start_url: /home`, `lang: en-IN`); `public/sw.js` caches `/manifest.json` and `/icon`, network-first otherwise; registered only inside `(app)` (`ServiceWorkerRegistrar`) |
| Analytics | `@vercel/analytics` `<Analytics />` in the root layout (first-party script, no cookies). No other tracker or pixel |
| Production versus preview | `VERCEL_ENV` (used by `vercel.json`, `scripts/bank/sync.mjs`, `/api/seed-test`, `/api/figures/gallery`). `SITE_URL` (`src/lib/siteUrl.ts`) = `NEXT_PUBLIC_APP_URL` or the hard-coded `https://mathspark-five.vercel.app`; used for `metadataBase`, emails and share cards |
| Anonymous journey | `/` (a signed-in parent or child is sent on by `AuthRedirect`) → the hero demo question (`/api/questions/preview`, a random `hand_crafted` Medium question, checked by `/api/questions/preview/check`) → "Start practising, free" → `/start`: welcome → grade → a 5-question quiz (`/api/diagnostic`, no sign-up) → results → sign-up (child's first name, grade, 4-digit PIN, parent email required) → look step (chooser on) → `/home` |
| Static versus per request | **Every page rendered per request.** Since `LOOK_CHOOSER` became on by default, the root layout called `getLook()` / `hasChosenLook()`, which read the `ms_look` cookie, and that makes every route dynamic. Confirmed with local production builds: with the default (chooser on) the build wrote **no** prerendered HTML at all; with `LOOK_CHOOSER=off` it wrote `index.html`, `pricing.html` and `_not-found.html`. `(app)` is `force-dynamic` anyway (it reads the session cookie) |
| Counters | `StatsBar` started every number at `0` (`useState(0)`) and counted up on scroll: the first HTML said "0+ Questions", "0 Grade 5 topics" |
| Footer | Privacy and Terms linked to `#`. "Research citations available on request" with no address to ask (`SUPPORT_EMAIL` is empty) |
| `lang` | `<html lang="en">`. Not changed to `en-IN`: the look guard tests pin `<html lang="en" …>`, and Open Graph already says `en_IN` |

Local build note: `next build` in this worktree compiles and type-checks, then fails only while exporting the four
image routes (`/icon`, `/apple-icon`, `/icons/512`, `/icons/maskable`): `@vercel/og` cannot load its font file
under Node 26 on Windows from a path with a space. Same failure before and after these changes; not expected on
Vercel. The pages are still exported, so the static/dynamic result above is reliable. No database is needed for
the build (API routes that query it log an error during page-data collection and stay dynamic).

---

## Phase 1: what changed

### 1A. Indexing and canonical addresses (`src/lib/seo/site.ts`, the one place that decides)

- **Public origin**: new setting `NEXT_PUBLIC_SITE_URL`, accepted only as an absolute `https://host` on a public
  host (no path, query, fragment, port, credentials, localhost, IP, reserved names, or this deployment's own
  `VERCEL_URL` / `VERCEL_BRANCH_URL`). Never read from request headers; no default. `NEXT_PUBLIC_APP_URL` (emails,
  share cards) is separate and never decides indexing.
- **Indexable** only when `VERCEL_ENV=production` **and** the origin is valid. Today (no domain, setting unset):
  every page is `noindex, nofollow`, no canonical, empty sitemap. Preview and local builds: always `noindex`, and
  robots.txt blocks everything.
- **Allowlist** `publishedRoutes()`: `/` only (plus `/pricing` while the monetization switch shows it). Only these
  get `index, follow`, one self-referencing canonical (when the origin is set) and a sitemap entry. The root
  layout now defaults every other page to `noindex` (fail-safe for new pages). No `lastmod`.
- **robots.txt** (`src/app/robots.ts`): production allows `*` and `OAI-SearchBot` on public pages and disallows
  `/api/`, `/dev`, and every app area (`PRIVATE_PATHS`). `/start`, `/auth`, `/student` stay crawlable so their
  `noindex` is read. Sitemap line only when indexable. Training crawlers: `AI_TRAINING_CRAWLERS = 'undecided'`
  (no line names GPTBot, Google-Extended or CCBot; `'allow'` or `'block'` is a one-word change).
- **sitemap.xml** (`src/app/sitemap.ts`): the allowlist on the origin, else empty.
- **Static marketing pages** (owner decision 1): the root layout no longer reads the look cookie. It puts only the
  switch's default on `<html>` (`data-look="notebook"` with the chooser on, nothing with it off). The child's look
  is read in the app only, by `src/components/shell/AppLook.tsx` (used by `src/app/(app)/layout.tsx`): it feeds
  `LookProvider` and writes the look onto `<html>` with a one-line script before the page is drawn. `LookProvider`
  keeps `<html>` in step on a move into the app without a reload and puts Notebook back when the app is left.
  Result: `/`, `/pricing` and the root not-found page are prerendered again (see Checks).

### 1B. Metadata and first HTML

- Home: title **"IPM Maths Practice & Mock Tests for Class 4 & 5 | MathSpark"** (brand once, `absolute`);
  description **"Prepare for IPM with maths questions for Classes 4 and 5, timed mock tests and step-by-step
  solutions. Try a free 5-question quiz."** ("free assessment" became "free 5-question quiz": `/start` is a
  five-question quiz with no sign-up, `QUIZ_LENGTH = 5`). Open Graph and Twitter carry the same words, `og:locale
  en_IN`, `og:site_name`; `og:url` only with the origin. `og:image` / `twitter:image` name the existing
  `opengraph-image.tsx` (1200×630, alt) explicitly and absolutely, on the public origin or else `SITE_URL`, so Next.js
  never puts a localhost or preview host on them (a page's own Open Graph object otherwise drops the file-based
  image; found in the local check). The canonical for `/` is the bare origin (`https://host`, how Next.js prints
  it); the sitemap, `og:url` and JSON-LD use the same form. H1 and calls to action unchanged.
- `/start`: "Free 5-Question Maths Quiz | MathSpark". `/student/login`: "Student Sign In | MathSpark".
  `/auth/login`: "Parent Sign In | MathSpark". `/pricing`: "Plans and Pricing | MathSpark" (noindex while the
  switch is off). All sign-in and onboarding pages inherit `noindex`.
- Counters: `StatsBar` is now a server component that prints the true numbers in the first HTML (no count-up, no
  zeros, same boxes, so no layout shift and nothing for reduced motion to stop). The numbers come from the code:
  the question floor from `src/lib/seo/bankFacts.ts`, Grade 5 topics from the topic tree, `LESSON_SIZE`,
  `QUIZ_LENGTH`.
- Question figure: `src/data/publicBankCounts.json`, counted from `data/bank` and checked by
  `src/lib/seo/__tests__/bankFacts.test.ts`. Grade 4 + 5 questions practice **always** serves: 2,074 + 2,376 =
  4,450, printed as **"4,400+"** / "Over 4,400". The 658 `ai_generated` and 302 `ipm_textbook` Grade 5 rows are
  left out because they are served only behind switches whose production values are not in the repo.
- JSON-LD: `WebSite` + `Organization` (name and address only; no logo, social, review, price or affiliation),
  escaped so it cannot close its `<script>`, emitted on the home page only when the origin is set.

### 1C. Trust fixes

- Privacy and Terms links to `#` removed from the footer (the row of links keeps its layout). Launch blocker below.
- Research cards rewritten to describe the practice and the study without claiming an effect for MathSpark.
- Pricing promises the code does not keep removed (page hidden today; Release 4's subscription design replaces it).
- Past-paper and affiliation wording changed (owner decision 2).
- No contact address printed anywhere (`SUPPORT_EMAIL` is empty; the Contact link stays conditional).

### Files

New: `src/lib/seo/site.ts`, `src/lib/seo/bankFacts.ts`, `src/data/publicBankCounts.json`, `src/app/robots.ts`,
`src/app/sitemap.ts`, `src/components/shell/AppLook.tsx`, `src/app/(app)/start/layout.tsx`,
`src/app/(app)/student/login/layout.tsx`, tests `src/lib/seo/__tests__/site.test.ts`,
`src/lib/seo/__tests__/bankFacts.test.ts`, this file.
Changed: `src/app/layout.tsx`, `src/app/(app)/layout.tsx`, `src/lib/look/LookProvider.tsx`,
`src/app/(marketing)/layout.tsx`, `src/app/(marketing)/page.tsx`, `src/app/(marketing)/pricing/layout.tsx`,
`src/app/(marketing)/pricing/PricingView.tsx`, `src/components/landing/StatsBar.tsx`,
`src/components/landing/HeroDemo.tsx` (chip words), `src/app/(app)/auth/login/layout.tsx` (title only),
guard tests `src/lib/look/__tests__/shellLook.test.ts` and `look.test.ts` (they pinned the old root-layout cookie
read; now they pin the new contract and add "no page outside the app reads the look cookie"),
`src/lib/__tests__/lookPaths.ts` (one description), E2E `e2e/pricing/pricing-page.spec.ts`,
`e2e/cross-cutting/deep-linking.spec.ts`.
New public routes: `/robots.txt`, `/sitemap.xml`.

---

## Claims on public pages: evidence and verdict

Verdicts: **True** (the code shows it), **Changed** (wording changed; the new words are true), **Removed**,
**Owner** (left as is, needs the owner or a fact outside the repo).

| Claim (where) | Evidence in the repo | Verdict |
|---|---|---|
| "Over 5,000 questions for Grades 4–5" (stats bar, comparison table, footer, pricing, old meta description) | Bank: 5,410 rows; only 4,450 are always served (`ai_generated`, `ipm_textbook` need switches) | **Changed** to "Over 4,400" / "4,400+", computed and test-checked |
| "24 Grade 5 topics" (stats bar) | `getTopicsForGrade(5)` = 24, of which 4 are extra-practice topics | True (now read from the topic tree) |
| "10 questions in a session" | `LESSON_SIZE = 10` | True (now read from code) |
| "5 questions to find a start", "5-question quiz" | `QUIZ_LENGTH = 5` | True (now read from code) |
| "Takes 2 minutes", "2-minute start", "in 2 minutes" (home) | No measurement | **Changed** (1 Jan): "Takes a few minutes", "A quick start", "in a few minutes" |
| "No sign up. No email." (hero demo, quiz) | Demo and quiz need no account; sign-up comes after results | True |
| "For Grades 4–5 right now" | `SUPPORTED_GRADES = [4, 5]` | True |
| "Free", "Try it free", "Start practising, free" | `MONETIZATION_ENABLED = false` | True today; must change with Release 4 subscriptions |
| "Past IPM papers, timed like the real exam" (comparison row, feature card, footer, how-it-works) | Past-paper pools exist in the bank and app; owner holds no rights | **Changed** to "Timed mock tests modelled on IPM exam patterns" (row renamed "Exam-style practice"; tutor column "Depends on the tutor's material") |
| "Mock test mode (all papers)" (hidden plan lists) | As above | **Changed** to "(all tests)" |
| "Everything your child needs to ace the IPM" (heading) | Outcome promise, no basis | **Changed** to "Everything for IPM practice in one place" |
| "IPM practice question" (hero demo chip) | A `hand_crafted` question, not an IPM paper question | **Changed** to "IPM-style practice question" |
| H1 "Try an IPM practice question right now." | Same as above | **Changed** (1 Jan): "Try an IPM-style practice question right now." |
| Affiliation | No affiliation | **Added** "MathSpark is independent and not affiliated with the organisers of the IPM exam." (hero caption and footer) |
| "2x Learning Growth with Adaptive Practice" + "students improved at 2x the rate" (research) | Study (Muralidharan, Singh & Ganimian 2019) tested Mindspark, an after-school programme, not MathSpark | **Changed**: "Practice pitched at each child's level"; body keeps 619 students and 0.37 SD and says the study tested that programme, not MathSpark |
| "Interleaved Practice Doubles Test Scores", "61% versus 37%", "d = 0.83" (research) | 61 vs 37 is not double; product effect not measured | **Changed**: "Mixing different question types"; body describes the trial (787 students, mixed practice led to higher later scores) and notes MathSpark's mock tests mix topics |
| "Gamification Boosts Learning & Motivation" (research) | Meta-analysis (Sailer & Homner 2020), effects vary | **Changed**: "Game elements and motivation", "small to medium positive effects … Results varied between studies" |
| "Peer-Reviewed Evidence" / "Don't take our word for it. Read the research." | Implies evidence for MathSpark | **Changed**: "Peer-reviewed research" / "The research behind the approach" |
| Study details (journals, years, 619, 0.37 SD, 787, g = 0.49 / 0.36) | Not checkable offline (no network used) | **Owner**: check against the papers before launch |
| "Research citations available on request" (footer) | No contact address | **Removed** |
| "Practice answers checked in advance … marking follows fixed rules, not AI" | CLAUDE.md safety rules, server-side grading | True per repo policy (not re-audited here) |
| "Difficulty that moves with your child" | `src/lib/adaptive.ts` streak rules | True per code comments (not re-tested) |
| Sparky "checks working (even a photo of it)", "can make mistakes, chats never count towards marks" | CLAUDE.md, `/api/chat` | True |
| "Weekly Parent Email" / "a weekly email" | Route and Sunday cron exist (`/api/reports/weekly`, `vercel.json`); sends only with `RESEND_API_KEY` and a sending domain, which the owner does not have | **Owner / launch blocker**: true only once email is set up |
| "Parent dashboard" | `/parent/dashboard` | True |
| "Common-mistake notes", "Skill Drills", "Explain it to me on many Grade 5 questions" | Misconception fields, `/api/skill-drills`, Living Maths | True |
| Pricing: "7-day free trial", "No card required", "Cancel anytime", "Start free trial" | No trial or cancellation code | **Removed** (buttons now "Get started") |
| Pricing FAQ: trial, proration, expiry behaviour, sibling 50% off, 7-day refund | None in code; expiry falls back to the free tier, not a lock | **Removed** (FAQ list empty; block hidden) |
| Pricing: "₹18,000/month coaching … 72% less", heading "IPM prep for a fraction of coaching costs" | No source | **Removed**; heading now "Choose a plan" |
| Pricing: "100 AI tutor chats / day" | Daily chat cap is 30 (`AI_CHAT_DAILY_CAP`) | **Removed** (feature line and table row) |
| Pricing: "Monthly new content" | No such commitment in code | **Removed** |
| Pricing: prices, "Save 20%", 1 h / 5 h a day, 5 / 25 chats | `usageLimits.ts` (60 / 300 minutes); 20% matches the numbers | **Owner** (Release 4 subscription design replaces the page) |
| Pricing "Diagnostic quiz" locked on Starter | The start quiz is free for everyone | **Owner** (replaced by Release 4 design) |
| Share image "Grades 4–5 · IPM Exam Prep · India", "Child-safe" | General | True |

---

## Launch blockers (before the public site is promoted)

1. **Privacy notice and Terms**: no approved documents (drafts only, in `docs/privacy/`; no company registered).
   The footer links are removed, not replaced. A children's app collecting a parent email needs both.
2. **Past papers inside the app**: the owner has no rights to IPM past papers, but the bank holds 721 past-paper
   questions (Grade 4: 374, Grade 5: 347), served in "Past paper" tests and in the last ("Real exam") step of a
   topic's practice. Also derived or third-party: 1,503 variants generated from extracted papers or worksheets, 260
   worksheet extracts, 302 textbook imports. The public pages no longer mention them; the app still serves them.
   Needs a legal decision. Since 1 Jan the past papers section and every label that names past papers can be
   switched off in one step (`PAST_PAPERS_ENABLED=off`, below); what is served does not change with it.
   The public "4,400+" figure counts these rows too (past papers 721, variants 1,503, worksheet extracts 260):
   without them about 1,960 always-served Grade 4 and 5 questions remain, so the figure must be recounted if any of
   them is withdrawn.
3. **A domain and `NEXT_PUBLIC_SITE_URL`**: until set, the site is deliberately `noindex` everywhere (including the
   current vercel.app address, which drops out of search).
4. **Email**: the weekly parent email (claimed on the front page) needs Resend and a sending domain.
5. **Research details**: check the three study summaries against the papers.

## Open owner decisions

- **AI training crawlers** (`AI_TRAINING_CRAWLERS` in `src/lib/seo/site.ts`): `'undecided'` today. Choose
  `'allow'` (training crawlers named and allowed public pages) or `'block'`. Search and AI-search crawlers are
  unaffected either way.
- **`PAST_PAPERS_ENABLED`**: ON by default (today). Switch it off on Vercel (`off`) if the rights are not cleared.
- **"about 2 minutes" on `/start`** ("Five quick questions, about 2 minutes"): also unmeasured; not changed (the
  follow-up covered the home page only). Recommend "a few minutes".
- **Full mock wording on the Tests screen** ("Built like the real paper", "Topics balanced the way the real papers
  balance them"): describes the real paper's shape, not its questions; left alone (mock-test files are being
  changed by another agent). Recommend "Modelled on IPM exam patterns" if the owner wants it softer.
- **`lang="en-IN"`**: possible, but the look guard tests pin `lang="en"`; low value since Open Graph says `en_IN`.

## Phase 1 follow-ups (1 Jan 2027, branch `r4-discovery`)

Merge: `discovery-1` + `31705fc` (release code: parent area, chat, Home) merged with no conflicts (no file was changed
on both sides). Both checks passed straight after the merge (153 files, 5,403 tests).

1. **Every page before sign-in is Notebook** (owner rule). The `(app)` layout passes `signedIn` to `AppLook`. Signed
   out, `LookProvider` draws Notebook whatever the `ms_look` cookie says (`/start`, `/student/login`, `/auth/*`,
   shared reports and profiles), and no script writes a look onto `<html>`. The cookie is still read (the page is per
   request anyway) so a child who signs in without a reload gets the device's look: `LookFollowsChild`
   (`src/components/shell/`) tells the provider when `StudentProvider` finds the child. Picking a look counts as
   signed in, so the last step of sign-up still switches the screen. The developer pages (`/dev/**`) keep showing
   the device's look for previews. Rule: `appLook()` and `htmlLookScript()` in `src/lib/look/switch.ts`. Guard tests:
   new `preLoginLook` (the rule, the `<html>` script run against a pretend page, `AppLook` and the shell drawn
   signed out on every pre-login page, the wiring), `shellLook` updated to the new `AppLook` contract; `twoLooks`,
   `look`, `designTokens`, `designRatchet` unchanged and green. E2E `look/chooser` now expects Notebook on
   `/student/login` after a pretend sign-up (the cookie still says `world`). `design/DESIGN.md` and the "Two looks"
   row in `CLAUDE.md` say who sees a chosen look.
2. **Home page wording**: H1 "Try an IPM-style practice question". Swept the public pages, metadata, share image,
   manifest and JSON-LD again: no remaining wording implies official IPM material, affiliation, real past papers,
   paper counts or paper years (the years left on the page are the three studies' publication years). The
   not-affiliated line stays in the hero and the footer.
3. **`PAST_PAPERS_ENABLED`** (`src/lib/pastPapers.ts`, default ON). Off: the Tests screen draws no "Past papers"
   section; `POST /api/mock-tests` with `pyq` answers 403 with a kind line the screen shows as it is (nothing is read
   or created); `GET` lists none (`pastPapersEnabled: false`); "Past paper" becomes "Practice paper" (history, results,
   parent report) or "Test" (a running test's header) or "test" (the open-test card); the practice screen's Tests line
   drops "past papers"; the ladder's "Real exam" step and the topic page's practice line read "Exam-style". Served
   questions never change. Client screens get the switch from the `(app)` layout (`PastPapersSetting`). Tests for both
   states: `src/lib/__tests__/pastPapers.test.ts`. `CLAUDE.md` entry "Past papers switch".
4. **"2 minutes"** on the home page: "A quick start", "Takes a few minutes", "See it for yourself in a few minutes".

Not verified here (needs the app or a database): the look on a real sign-in (the switch from Notebook to the
device's look after `/student/login` happens when `StudentProvider` has refetched the child, so Home may show
Notebook for a moment first); the Tests screen with the switch off in a browser; E2E (not run locally).

## What Phase 2 (twelve IPM class and topic landing pages) needs from the code

Still open after the follow-ups: the landing pages themselves; a server-rendered static question view (KaTeX on the
server); the per-topic public counts (original sources only, see below); a decision on the "4,400+" figure if
rights-uncleared rows are withdrawn; the launch blockers above (privacy notice and terms, domain and
`NEXT_PUBLIC_SITE_URL`, email, study details). Pages must say "IPM-style" / "modelled on IPM exam patterns", never
name papers or years, and carry the not-affiliated line where IPM is named prominently.

- **Routes**: new pages under `(marketing)` (static, Notebook, outside the app shell), each added to
  `publishedRoutes()` so it gets a canonical, `index` and a sitemap entry. Check the prefix rules: `PRIVATE_PATHS`
  blocks `/topic`, `/test`, `/learn`, `/practice` and others by prefix, so avoid paths like `/topics/...`; the
  test in `site.test.ts` fails if a published route is blocked.
- **Components that can show content without the practice engine** (all take props, none fetch on their own):
  `QuestionCard` (client; read-aloud hooks), `StepByStep`, `HintSystem`, `KatexRenderer` (client, lazy: maths is
  not in the first HTML, so a landing page should render KaTeX on the server, e.g. `katex.renderToString`, already
  a dependency), the teach `WorkingBoard`, Living Maths scenes (`LivingScene`, client, GSAP, built by deterministic
  code from a question) and the static `LivingBoardArt`. Hands-on lessons (`src/components/handsOn/`) render from
  bundled JSON. All are client components; for search, a server-rendered static version of the question text,
  options and worked steps is needed, with interactivity layered on.
- **Which bank questions may be published** (by `source`):
  - Original, publishable after a content check: `g4_authored` (669), `g5_authored` (234), `auto_generated_v2`
    (487, generator), `auto_generated` (191, variants of `hand_crafted`).
  - Confirm provenance first: `hand_crafted` (385; described as "IPM worksheet quality", origin not recorded),
    `ai_generated` (658; AI-authored, served only behind `AI_QUESTIONS_SERVE`).
  - **Never on public pages until rights are confirmed**: past papers `previous_year_*`, `g4_mse_final_*`,
    `g5_final_*`, `official_ipm_*` (721); worksheet extracts `pdf_extracted`, `g4_ipm_worksheets_2` (260);
    `ipm_textbook` (302); and `variant_generator_phase1-3` (1,503, number-swapped copies of extracted papers and
    worksheets).
- **Facts for page copy**: per-topic counts are in `src/data/livingAvailability.json` (Grade 5) and can be counted
  per grade like `publicBankCounts.json`; never count past-paper rows on a public page.

---

## Checks (Phase 1)

| Check | Result |
|---|---|
| `node "../../../node_modules/typescript/bin/tsc" --noEmit` | PASS |
| `node "../../../node_modules/vitest/vitest.mjs" run` (full) | PASS: 149 files, 5,328 tests |
| Guard tests `twoLooks`, `designTokens`, `designRatchet` | PASS, unchanged |
| Guard tests `shellLook`, `look` | PASS, **updated**: they pinned the root layout's cookie read, which owner decision 1 removes |
| Local production build, no database, chooser on (default) | `/`, `/pricing`, `/_not-found`, `/robots.txt`, `/sitemap.xml` prerendered (before: none). Build exits 1 only on the four `@vercel/og` image routes, a local Windows/Node 26 problem present before the change |
| Local app, default settings (no origin): `/` | `noindex, nofollow`, no canonical, no JSON-LD, no `#` links, counters "4,400+ / 24 / 10 / 5" in the first HTML |
| Local app, `VERCEL_ENV=production` + example origin | robots.txt with `*` and `OAI-SearchBot` groups and the sitemap line; sitemap lists only the origin; `/` has `index, follow`, one canonical, `og:url`, absolute `og:image`/`twitter:image` on the origin, WebSite + Organization JSON-LD; `/start` `noindex` |
| Look with an Adventure cookie | Front page `<html data-look="notebook">` (before: `world`); `/start` on full load and on client navigation `world` (shell and `<html>`); back to `/` restores `notebook` |
| Screenshots 390 and 1440 px, before/after | `/start` byte-identical. Home: only the intended words (affiliation line in hero and footer, 4,400+, research cards, feature and how-it-works words, footer links). `/pricing` redirects to `/` (switch off), so `PricingView` was not viewed |
| E2E | NOT RUN locally (needs the database); specs whose words changed were updated (pricing specs are skipped while monetization is off) |
