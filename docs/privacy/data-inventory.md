# MathSpark: personal data inventory

Status: working document, December 2026. Built by reading the code at commit `ea2e072` (production).
Audience: the owner, and the lawyer reviewing MathSpark under India's Digital Personal Data Protection
Act 2023 (DPDP Act) and the DPDP Rules 2025.

This is a description of what the code does today. It is not legal advice and makes no claim of compliance.
Where something cannot be known from the code (account settings, contracts, plans), it is marked
**[CONFIRM]** and repeated in `owner-checklist.md`.

## 1. Who the data is about

| Person | Where in the system | Notes |
|---|---|---|
| **Child** (the learner, Grades 2 to 9, about 7 to 15 years old) | `Student` row and everything linked to it | Every `Student` is a child under the DPDP Act (under 18). There is no age check; grade is self-declared. |
| **Parent who has a parent account** | `Parent` row | Created at `/auth/register`. Links to children through `Student.parentId`. |
| **Parent who only gave an email** | `Student.parentEmail` (plain text) | A child who signs up at `/start` must type a parent's email. Since Wave 3 (branch `wave3-parent`) a one-time link is emailed to that address (`ParentInvite`, section 3.5). Until the parent opens it, no `Parent` row exists, the child is not linked to any parent account and the address is unverified. Opening it and choosing a password creates the `Parent` row, links the child and records `Parent.emailVerifiedAt`. |

## 2. Who receives the data (processors and other recipients)

| Recipient | What it does for MathSpark | What it receives | Where (as far as the code shows) |
|---|---|---|---|
| **Vercel** | Hosts the app; runs the server functions; CDN; request logs; Vercel Web Analytics (`@vercel/analytics`, mounted in `src/app/layout.tsx`) | Every request (IP address, user agent, URL, cookies, bodies in transit, including photos and voice recordings while they pass through), server logs, analytics page views | Functions pinned to `sin1` (Singapore) in `vercel.json`. The CDN edge is global. Log and analytics locations **[CONFIRM]** |
| **Neon** (Postgres) | The database (`DATABASE_URL`) | Everything stored in section 3 | Region **[CONFIRM]** (not visible in code; probably AWS Singapore to sit beside `sin1`) |
| **Anthropic** (Claude API, `@anthropic-ai/sdk`, `src/lib/llm/`) | Sparky chat; board coach; report and session narratives; home-screen surfacing; homework solve; stuck coach, misconception nudges and lesson re-explanation | Child's **first name**, grade, practice record (topic names, accuracy), chat messages, **photos of working** sent in chat, **pencil-pad images** (board coach), on-screen question, homework problem text | United States (Anthropic API) **[CONFIRM in Anthropic terms]** |
| **Sarvam AI** (`api.sarvam.ai`) | Speech-to-text (`/api/voice/stt`, only when `SARVAM_STT_ENABLED=on`) and text-to-speech (`/api/voice/tts`, `/api/voice/say`) | **Recordings of the child's voice** (up to about 25 seconds per turn); text to be spoken, including Sparky's replies and lines with the child's name | India (Sarvam is a Bengaluru company) **[CONFIRM data location and retention]** |
| **Resend** (`resend` package) | Sends email from the address in `RESEND_FROM_EMAIL` (no built-in sender; nothing is sent while it is unset, which is the case until MathSpark has a sending domain) | Parent email address, parent name (password reset), child's first name, grade, weekly counts (questions answered and right, days practised, streak), topic names, up to two question texts from the child's week, achievement details; the one-time parent link (Wave 3) | United States by default **[CONFIRM sending region]** |
| **Razorpay** | Payments | Order notes with `studentId`, `parentId`, `subscriptionId` (`src/app/api/payment/create-order/route.ts`); whatever the parent types into Razorpay checkout | India. **Payments are switched off** (`MONETIZATION_ENABLED = false` in `src/lib/monetization.ts`) |
| **The browser's own speech services** (Google in Chrome, Apple in Safari) | Fallback speech recognition when Sarvam listening is off (`useVoiceLoop.ts`, `VoiceRecallSession.tsx`, `useTutorVoice.ts`, `useReadAloud.ts`) | The child's voice, sent by the browser, not by MathSpark | Decided by the browser vendor. MathSpark has no contract with them |
| **WhatsApp, the phone's share sheet** | Child-started sharing of achievement cards (`src/components/ShareSheet.tsx`) | Child's first name, score, badge, streak, topic, sent to the number or app the child picks | Off-platform; the child or parent chooses |
| **GitHub Actions** | CI: the E2E workflow builds and runs the app with `secrets.DATABASE_URL` (`.github/workflows/e2e.yml`) | Whatever is in that database | **[CONFIRM]** whether `DATABASE_URL` in GitHub points at production. If it does, test runs read and write real children's data |

No advertising network, social login, session-replay or third-party error tracker (Sentry is a TODO in
`src/lib/logger.ts`, not installed) was found.

## 3. Stored personal data, field by field

"Kept today" means what the code does: there is no retention limit anywhere, no scheduled deletion, and the only
delete a parent can do is a **soft delete** of a child (`deletedAt` is set; every row stays). A parent cannot
delete their own account at all. "Neon" = stored in the Neon database.

### 3.1 Parent (`model Parent`)

| Field | Belongs to | Why collected | Sent to | Kept today | Shown to others |
|---|---|---|---|---|---|
| `email` (unique, plain text) | Parent | Login, password reset | Resend (reset email) | Forever | No |
| `passwordHash` (bcrypt, cost 12) | Parent | Login | No | Forever | No |
| `name` (plain text) | Parent | Greeting in reset email and dashboard | Resend | Forever | No |
| `phone` (optional) | Parent | Asked at registration ("optional"); **not used anywhere in the code** | No | Forever | No |
| `resetToken` (SHA-256 of token), `resetTokenExpiry` | Parent | Password reset | No | Overwritten on next reset; never cleared when it expires | No |
| `emailVerifiedAt` (added in Wave 3) | Parent | The moment the parent proved the address is theirs: the one-time parent link, the confirm link emailed by `/auth/register` (signing in from it), or a password reset. While email can be sent (`RESEND_API_KEY` and `RESEND_FROM_EMAIL` set), the account cannot sign in until it is set; with no email set up (stop-gap, `parentEmailProofRequired` in `src/lib/parentAccount.ts`) the parent signs in without it and it stays null | No | Forever | No |
| `deletedAt` | Parent | Soft delete marker. No route sets it for parents | No | n/a | No |
| `createdAt`, `updatedAt` | Parent | Housekeeping | No | Forever | No |

### 3.2 Child (`model Student`)

| Field | Why collected | Sent to | Kept today | Shown to others |
|---|---|---|---|---|
| `name` (first name, typed freely, up to 50 chars; 60 when a parent adds the child) | Greeting; Sparky uses it | **Anthropic** (chat system prompt `tutorPrompt.ts`; report narrative `reportNarrative.ts`; session narrative `ai/session-narrative`; surfacing `surface.ts`), **Sarvam** (spoken lines with the name), **Resend** (all emails) | Forever, including after soft delete | **Yes**: first word of the name is shown to other children on the league and all-time leaderboards and weekly awards when no `displayName` is set (`getDisplayName`, `src/lib/sharedUtils.ts`). Also in share cards |
| `displayName` (free text, 20 chars, profanity-filtered, unique) | Leaderboard name | No | Forever | **Yes**: leaderboards, and the unauthenticated public profile `GET /api/profile/[studentId]` |
| `pinHash` (bcrypt cost 10 of a 4-digit PIN) | Child login | No | Forever | No |
| `grade` | Content level | Anthropic (prompts), Resend | Forever | Leagues are per grade |
| `parentEmail` (plain text, **never verified**, editable by the child) | Child re-login lookup (`/api/student/lookup`), weekly and on-demand reports, achievement emails | Resend | Forever | Indirectly: anyone who types that email at the child login screen sees the children's first names (rate-limited) |
| `parentWhatsApp` (optional) | Pre-fills the WhatsApp share target | No (used in the browser to open `wa.me`) | Forever | No |
| `parentId` | Link to parent account (only for children a parent added) | No | Forever | No |
| `avatarColor` | Display | No | Forever | Yes (leaderboards, profile) |
| `examName`, `examDate`, `targetScore`, `dailyGoalMins`, `sessionLengthMins`, `focusTopics`, `confidentTopics`, `preferredPracticeTime` | Personalisation, chosen at onboarding or in profile settings | No (stay in Neon) | Forever | No |
| `city` | Settable only through `PATCH /api/student`; no input field in the app; shown on the child's own profile | No | Forever | No. Note: the repo's `CLAUDE.md` says location is not collected |
| `currentStreak`, `longestStreak`, `totalDaysPracticed`, `badges`, `totalLifetimeXP`, `currentLeagueTier` | Gamification | No | Forever | Yes (leaderboards, public profile, share cards) |
| `hiddenFromLeaderboard` (default **false**) | Child's own opt-out toggle in profile | No | Forever | Controls the above |
| `subscriptionId`, `trialExpiresAt`, `dailyUsageMinutes`, `aiChatMessagesUsedToday`, `lastActiveDate` | Plans and limits | No | Forever | No |
| `lastReportSentAt` | When the last weekly email about this child was sent; stops a second email in the same week | No | Overwritten each week | No |
| `weeklyReportOptOut` (added in Wave 3, default false) | True when the parent used the unsubscribe link in a weekly email. Set for every child whose email goes to the same parent | No | Forever | No |
| `deletedAt` | Soft delete by parent | No | Row kept forever | No |
| `createdAt` | Housekeeping | No | Forever | Public profile shows "joined" date |

### 3.3 Learning records (all linked to `studentId`, all `onDelete: Cascade` from `Student` unless noted)

| Model | What it holds | Why | Sent to | Kept today | Shown to others |
|---|---|---|---|---|---|
| `Attempt` | Every practice answer: question, option chosen, right or not, hints used, time taken, misconception type, bonus flag | Adaptive practice, mastery, XP | Summaries reach Anthropic (accuracy per topic) and Resend (weekly report) | Forever | Totals on public profile |
| `Progress` | Per-topic attempted, correct, mastery | Mastery | Anthropic (chat prompt: top 15 topics with accuracy), Resend | Forever | Mastered count on public profile |
| `MockTest`, `MockTestResponse` | Test type, timings, score, accuracy, every answer | Mock exams | Share card (score) when the child shares | Forever | Only if shared |
| `StudentAnalytics` | Brain Engine output: mastery, exam readiness, priorities, daily plan, nudges, `surfacePlan` (AI narration that can contain the first name) | Recommendations | Anthropic (surfacing, when `AI_SURFACE_ENABLED`) | Overwritten on recompute | No |
| `FlashcardProgress`, `FlashcardSession` | Card boxes, accuracy, session durations | Flashcards | No | Forever | No |
| `LessonProgress` | Lesson, quiz score, duration | Lessons | Share card if shared | Forever | Only if shared |
| `RecommendationEvent` | Which recommendation was shown, taken, completed; mastery before | Measuring recommendations | No | Forever | No |
| `ContentView` | Which learning content was opened and finished | Recommendations | No | Forever | No |
| `UsageLog` | Per day: minutes, questions, chat messages, XP | Limits, reports | No | Forever | No |
| `LeagueMembership`, `WeeklyAward` | Weekly XP, rank, promotion, award type and value | Leagues | No | Forever | **Yes**: shown to the other children in the same league, and awards on the public profile |
| `Order` | Parent, child, plan, amount, Razorpay ids, invoice number | Payments (off) | Razorpay | Forever. **Deleted automatically if the child row is hard-deleted** (`onDelete: Cascade`), which conflicts with keeping invoices | No |

### 3.4 Chat and AI records

| Model | What it holds | Sent to | Kept today | Notes |
|---|---|---|---|---|
| `ConversationSession` | Chat thread per child, mode, topic | No | Forever | |
| `ChatMessage.content` | **Everything the child types to Sparky** (up to 6,000 characters) and every reply. A photo is stored only as the note "[Sent a photo of their working]" (`src/lib/chatPhotoNote.ts`) | Anthropic: the last 40 messages are resent on every turn | Forever | Free text from a child can contain anything (full name, school, feelings). Plain text in Neon |
| `AiSolveLog` | Child id, homework problem text (up to 1,000 chars) or question id, AI answer, agreement | Anthropic (at solve time) | Forever. **Has no relation to `Student`, so it is not deleted with the child** | Only when `AI_SOLVE_ENABLED` is on |
| `AiExplanation` | Cached misconception explanations keyed by question, option and grade | n/a | Forever | No child data found in what is cached (only `/api/ai/misconception` uses the cache) |

### 3.5 Parent link (`model ParentInvite`, added in Wave 3)

| Field | Belongs to | Why collected | Sent to | Kept today | Shown to others |
|---|---|---|---|---|---|
| `email` (plain text, lower case) | Parent | The address a one-time parent link was emailed to. It is the same address as `Student.parentEmail`; no new kind of data | Resend (the link email, with the child's first name) | Forever: used and expired rows are not deleted. **[CONFIRM]** a clean-up rule (for example delete 30 days after expiry) | No |
| `tokenHash` (SHA-256 of the link token) | Parent | Recognises the link when it is opened. The token itself is only in the email | No | As above | No |
| `expiresAt`, `usedAt`, `createdAt` | Parent | The link works once and for three days; `createdAt` also caps links at 3 per address per day | No | As above | No |

The weekly email's unsubscribe link holds the child's id and a signature (no name, no email). Nothing is stored for
it except `Student.weeklyReportOptOut`.

**Weekly email (Wave 3).** `GET /api/reports/weekly` now runs every Sunday (Vercel Cron). Through Resend it sends the
parent: the child's first name, how many questions were answered and how many were right, days practised, streak,
topic names with counts, topics that moved up a band, and at most two question texts from the child's own week (one
missed, one solved later). When `ANTHROPIC_API_KEY` is set, the closing note is written by Anthropic from the first
name, grade and those counts (as before). It goes to the linked parent account's email, otherwise to
`Student.parentEmail`, **which may still be unverified**; every email has a one-click unsubscribe link.

## 4. Personal data that passes through but is not stored by MathSpark

| Data | Route | Goes to | Stored by MathSpark? | Kept by the recipient |
|---|---|---|---|---|
| Photo of written working (JPEG/PNG/WebP, up to about 3 MB) | `POST /api/chat` | Anthropic | No (only a text note) | Per Anthropic's API terms **[CONFIRM]** |
| Pencil-pad image (JPEG, about 50 to 200 KB, every 12 s while the child pauses, up to 150 a day) | `POST /api/coach/board` | Anthropic | No; the route logs only the error name and status | Per Anthropic's API terms **[CONFIRM]** |
| Voice recording of the child (up to 3 MB) | `POST /api/voice/stt` | Sarvam | No ("passed straight through") | Per Sarvam's terms **[CONFIRM]** |
| Text to be spoken, including chat replies and lines with the child's name | `POST /api/voice/tts` | Sarvam | No (`Cache-Control: no-store`) | Per Sarvam's terms **[CONFIRM]** |
| Fixed lesson lines to be spoken | `GET /api/voice/say?t=...` | Sarvam, then **cached publicly by Vercel's CDN for a year** | Yes, as audio in the CDN, under a URL containing the text | Intended for shared lesson content only. Any personal text sent this way would be public to anyone with the URL. The code routes "personal" lines to `/tts` instead |
| Diagnostic quiz answers before sign-up | `/api/diagnostic`, `/api/diagnostic/check` | No | No (no student id yet) | n/a |

## 5. Derived data (inferred about the child)

Mastery per topic, accuracy, misconception types (`Attempt.misconceptionType`), exam readiness, topic priorities,
daily plans, nudges, streaks, XP, league tier and rank, weekly awards ("speed demon", "accuracy king"), and
AI-written narratives (report and session narratives, home-screen surfacing). These are performance profiles of
a child. Whether this is "tracking or behavioural monitoring" of children under section 9(3) of the DPDP Act is
the main legal question in `gap-analysis.md`.

## 6. Technical data

### 6.1 IP addresses

- **Rate limiting** (`src/lib/rateLimit.ts`): an in-memory map on each server instance, keyed by IP for
  `create-student`, `student-session`, `lookup`, `lookup-burst`, `register`, `forgot`, `reset-password`,
  `profile`, `dev-unlock` (and by student or parent id for others). Kept for the window (1 minute to 1 hour),
  never written to the database or logs.
- **Vercel request logs**: Vercel records each request (IP, path, status). Retention depends on the Vercel plan
  **[CONFIRM]**. Admin routes take their secret in the query string (`?secret=`), so that secret appears in
  request logs.
- **Server error logs** (`logError`): JSON to `console.error`, kept in Vercel logs. No email addresses or names
  were found in log calls. One call logs the Resend error object (`reports/send`), whose content is not controlled.

### 6.2 Analytics

Vercel Web Analytics (`<Analytics />` in the root layout) runs on **every page, including children's pages**.
Per Vercel's public documentation it sets no cookies and records page views (URL path, referrer, country,
device and browser), identifying a visitor with a hash that rotates daily **[CONFIRM current behaviour]**.
Paths such as `/parent/[studentId]` contain a child's id.

### 6.3 Cookies

| Cookie | Set by | Holds | Lifetime |
|---|---|---|---|
| `mathspark_student_token` | `/api/student/session` | Signed JWT (HS256, `NEXTAUTH_SECRET`) with the child's id; httpOnly, SameSite=Strict, Secure in production | 30 days; cannot be revoked except by deleting the child |
| `next-auth.session-token` / `__Secure-next-auth.session-token`, `next-auth.csrf-token`, `next-auth.callback-url` | NextAuth | Parent session JWT with parent id, email, name | 7 days; cannot be revoked (a password reset does not end sessions) |
| `ms_dev_pages` | `/api/dev/unlock` | Value derived from the developer key | 4 hours (developers only) |

All are needed to run the service; none are for advertising or analytics.

### 6.4 Browser storage on the device (localStorage)

Personal: `mathspark_student_id`, `mathspark_student_name`, `mathspark_student_grade`,
`mathspark_parent_email`, `mathspark_parent_whatsapp`, `mathspark_chat_session_id`,
`mathspark_dashboard_<studentId>` (cached progress), `mathspark_attempt_queue` (answers waiting to be sent when
offline), streak and hearts counters, last session topic and accuracy. Preferences: voice, speed, mute,
narration, board coach on or off, notifications. Child and parent log-out clear all `mathspark_*` keys
(`profile/page.tsx`, `parent/dashboard/page.tsx`). The service worker (`public/sw.js`) caches static files and
`/api/questions/lesson` responses (question content, not personal).

## 7. What other people can see

| Surface | Who can see it | What they see | Child can opt out? |
|---|---|---|---|
| Weekly league (`/api/leaderboard`, `/api/leaderboard/last-week`) | Other signed-in children in the same league (same grade, up to 25) | Display name or **first name**, avatar colour, weekly XP, rank, awards | Yes, `hiddenFromLeaderboard` in profile; **on by default** |
| All-time leaderboard (`/api/leaderboard/all-time`) | Any signed-in child, all grades | Display name or first name, avatar colour, lifetime XP, tier | Same toggle |
| Public profile (`GET /api/profile/[studentId]`) | **Anyone, no login** (rate-limited by IP) | Display name (or "Student"), avatar colour, tier, XP, totals solved, topics mastered, streak, joined date, awards | Same toggle |
| Share cards | Whoever the child sends them to (WhatsApp, native share, parent email) | First name, score, badge, streak, topic | The child chooses to share |
| Emails | Whatever address is in `parentEmail` | First name, grade, progress, AI-written encouragement | Removing the email |
| Parent dashboard | The linked parent | The child's progress | n/a |

## 8. Facts the code cannot tell us

1. Neon project region, plan, point-in-time-restore window, who has console access.
2. Whether `/api/seed-test` has ever run against production. Its file `data/mathspark_test_seed.json` holds 10 test
   parents, **5 on real public email domains** (gmail.com, outlook.com, yahoo.com, hotmail.com) with phone
   numbers, all sharing one known password, plus plaintext test PINs and passwords in the file.
3. Whether the GitHub `DATABASE_URL` secret and Vercel Preview environment point at the production database.
4. Whether the weekly report cron is scheduled anywhere (no `crons` entry in `vercel.json`).
5. Whether `SARVAM_STT_ENABLED`, `AI_SOLVE_ENABLED`, `AI_SURFACE_ENABLED`, `AI_BOARD_COACH` are on in production.
6. Contracts and data processing terms with Vercel, Neon, Anthropic, Sarvam and Resend; their retention and
   whether they use API data for training.
7. Which domain the sender address in `RESEND_FROM_EMAIL` will use (none owned yet, so no email is sent).
