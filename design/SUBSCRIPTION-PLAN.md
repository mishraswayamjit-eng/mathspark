# Subscription plan: tiers, adding a child, entitlements and payments (Release 4)

Branch `sub-design` (from `golive-a`), 31 December 2026. A design only: no code, schema or config is changed by
this document. Every schema change below is a proposal that needs the owner's approval and a Neon snapshot first.

## The owner's decision this answers

> "Adding a kid should move into the payment or subscription module, i.e. a parent can't add a child unless they
> upgrade their plan and add a child with related payments. If they are already subscribed to a multi-child
> family plan with a cap, then no additional payment is asked. This entire subscription architecture, what is
> included, what are the three tiers of plans which set number of children, voice AI caps, etc. should be thought
> through and then linked into the next Release 4."

Context: there are no real users (only the owner and test users), payments are not set up and no company is
registered. Disruption to existing accounts is not a concern. The design has to be right for go-live.

## Summary

- **Plans belong to the family (the parent account), not to a child.** Today a plan is bought per child
  (`Order.studentId`). Release 4 moves to one subscription per parent, with a cap on the number of children.
- **Three paid tiers plus a bounded Free tier and a 7-day trial:**

  | Plan | Children | Monthly | Yearly (1 month free) | Sparky allowance per child |
  |---|---|---|---|---|
  | Free | 1 | ₹0 | – | Taste |
  | **Solo** | 1 | **₹799** | ₹8,790 | Standard |
  | **Family** | up to 2 | **₹1,299** | ₹14,290 | Standard |
  | **Family Plus** | up to 3 (+ up to 2 extra at ₹849 each a month) | **₹2,499** | ₹27,490 | Plus (more chat, double voice) |

  Prices include 18% GST. Every paid child gets the whole app; tiers differ only in the number of children and the
  Sparky allowance (chat, board coach, voice).
- **Every plan's worst case fits inside its price.** Each child has daily caps (for pacing) and a monthly allowance
  (for the worst case). If every child in a full family uses every allowance every day, the plan still makes a
  gross margin of 2% to 32% (estimates). For the cost model's average child it is 36% to 53%, and on the expected
  blend of light and average children 63% to 72%.
- **Adding a child:** free slot, no payment. At the cap, "Add a child" leads to the next tier (pro-rated), or on
  Family Plus to an extra-child add-on. Downgrade or lapse never deletes anything: extra children are paused, the
  parent chooses who stays active, and children only ever see kind words.
- **One source of truth:** `entitlementsFor(studentId)` returns every cap. Env values become global ceilings and
  kill switches. The counters that live in server memory today (board coach, voice, listening, helpers) move to the
  database, or a paid cap is not honest.
- **Payments:** Razorpay Subscriptions (already a dependency), monthly plans on UPI Autopay or card e-mandate,
  yearly plans as a one-time payment. A provider-free test mode lets the whole flow run now, before a company and
  merchant account exist.
- **Effort (estimate):** about 16 agent-days, 2 to 3 weeks elapsed with 3 to 4 agents in parallel, plus provider
  onboarding time that the owner controls.

---

## 1. What exists today

Short version: there is a complete-looking but **per-child, one-off** payment design from the early MVP, switched
off by a code constant. The AI daily caps are real and on, but most are counted in server memory. Nothing links
adding a child to a plan.

### 1.1 The monetization switch

| Item | File | State |
|---|---|---|
| `MONETIZATION_ENABLED = false` | `src/lib/monetization.ts:15` | **Real switch, off.** A code constant, not an env value: turning it on needs a code change and a deploy |
| `UNLIMITED_TIER = 3` reported to clients while off | `src/lib/monetization.ts:22` | Real |
| Readers of the switch | `src/lib/tierGate.ts`, `src/lib/llm/usage.ts`, `src/lib/student/homeData.ts`, `src/app/api/usage/{check,heartbeat}/route.ts`, `src/app/api/questions/next/route.ts`, `src/app/api/dashboard/route.ts`, `src/app/(marketing)/page.tsx`, `src/app/(marketing)/pricing/page.tsx`, `src/app/(app)/parent/{dashboard,add-child}/page.tsx`, `src/app/(app)/{chapters,leaderboard,profile,practice/[topicId]}/page.tsx` | All take the "off" branch today |

### 1.2 Plan and payment models (`prisma/schema.prisma`)

| Model or field | Lines | What it is | State |
|---|---|---|---|
| `Subscription` (name, tier, `priceINR` in paise, `durationDays`, `dailyLimitMinutes`, `aiChatDailyLimit`, `features` JSON, `isActive`) | 56–68 | A plan catalogue row | **Stub.** Seeded with 7 rows (Starter/Advanced/Unlimited monthly and annual, Advanced Weekly) by `prisma/seed.ts:181–217` and `GET /api/seed` (`src/app/api/seed/route.ts:66–72`). `features` is never read by any code |
| `Student.subscriptionId` | 86–87 | The plan a child is on | Set only by a paid order (`src/app/api/payment/_lib/orders.ts:100–103`); never cleared when a plan ends (`src/lib/tierGate.ts:11–13` says so) |
| `Student.trialExpiresAt` | 104 | 7 days from sign-up | Set by `POST /api/students` (`src/app/api/students/route.ts:68`); read only for the child's "Pro trial" note, shown only when monetization is on (`src/lib/student/homeData.ts:399–405`) |
| `Student.dailyUsageMinutes`, `lastActiveDate`, `aiChatMessagesUsedToday` | 88–90 | Daily counters | `aiChatMessagesUsedToday` is **real** (the chat cap counts in it). Minutes are counted only when monetization is on |
| `Order` (parentId, subscriptionId, **studentId**, amount, status, `razorpayOrderId`, `razorpayPaymentId`, `invoiceNumber`, start/expiry) | 136–158 | One payment for one child | **Stub**: written only by the payment routes below, which no screen calls |
| `UsageLog` (studentId, date, minutes, questions, `aiChatMessages`, XP) | 162–173 | One row per child per India day | **Real**: chat messages are counted here too (`src/lib/llm/usage.ts:123–127`) |
| `Parent` (email, password, `emailVerifiedAt`, `deletedAt`) | 13–35 | The grown-up account | Real. No plan or billing fields |

### 1.3 Payment provider code

| Route | File | State |
|---|---|---|
| `POST /api/payment/create-order` | `src/app/api/payment/create-order/route.ts` | Server code complete for a **one-off Razorpay order for one child**. Answers 503 without `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` (lines 16–24) |
| `POST /api/payment/verify` | `src/app/api/payment/verify/route.ts` | Checks the Razorpay signature, then `activatePaidOrder` |
| `POST /api/payment/webhook` | `src/app/api/payment/webhook/route.ts` | Checks `x-razorpay-signature` (timing-safe), handles `payment.captured` and `payment.failed` only |
| `activatePaidOrder` | `src/app/api/payment/_lib/orders.ts:34–118` | Idempotent pending → paid move, invoice number under an advisory lock (`MS-<calendar year>-00001`) |

**Orphaned:** no page or component calls `create-order`, and there is no Razorpay Checkout script anywhere in
`src`. There are no subscriptions, renewals, plan changes, refunds or GST on invoices. The `razorpay` npm package is
a dependency (`package.json:35`).

### 1.4 Gates that only run with monetization on

| Gate | File | What it does |
|---|---|---|
| `checkPracticeAccess` / `decidePracticeAccess` | `src/lib/tierGate.ts:121–173` | Grade locks by tier, 10 free questions then 1 a day, sample grades, daily minutes |
| Grade access by tier | `src/lib/gradeAccess.ts` | Free: own grade and below. Tier 1: plus a sample of the next grade. Tier 2: two grades up. Tier 3: all |
| Usage minutes | `src/app/api/usage/heartbeat/route.ts`, `src/app/api/usage/check/route.ts`, `src/lib/usageLimits.ts` | 30 free minutes a day; plan minutes |
| Chat plan limit | `src/lib/llm/usage.ts:85–90` | Free 5, plan's `aiChatDailyLimit`, then the lower of that and the daily cap |

Dead code: `FREE_AI_CHAT_DAILY` and `UPGRADE_PATHS` in `src/lib/usageLimits.ts` are never imported.

### 1.5 Pricing page and promises

`src/app/(marketing)/pricing/PricingView.tsx` shows Starter ₹500, Advanced ₹1,500, Unlimited ₹5,000 a month
(annual at 20% off), a 7-day free trial with no card, and FAQs. `src/app/(marketing)/pricing/page.tsx` hides the
page and redirects to `/` while monetization is off. The front page repeats the plans (`src/app/(marketing)/page.tsx:26–43`,
shown only when monetization is on).

Promises on that page that **no code keeps**: automatic proration on plan change, 50% sibling discount, 7-day
refund, "Mock test mode" locked on Starter, "Parent dashboard" locked below Unlimited, "100 AI tutor chats a day"
(the chat cap of 30 always wins: `src/lib/llm/dailyCaps.ts:82–90`). These must not go live as written.

### 1.6 Parent dashboard: "Today's usage: Unlimited"

`src/app/(app)/parent/dashboard/parts.tsx:136–142`: `unlimited = !monetized || isUnlimitedPlan(limit)`. With
monetization off every child shows **"Unlimited"**, which is not true: chat is capped at 30 a day, the board coach at
20, voice at 72,000 characters. The "AI chats today: n / limit" line (line 205) and the plan pill (line 153) show
only when monetization is on. The side pane hard-codes `'Starter ₹500/mo · Advanced ₹1,500/mo · Unlimited ₹5,000/mo'`
(line 302).

### 1.7 How a parent adds a child today

- Page: `src/app/(app)/parent/add-child/page.tsx` (name and grade). The note under it says "subscribe to unlock
  full access" when monetization is on.
- API: `POST /api/parent/children` (`src/app/api/parent/children/route.ts:48–92`): signed-in parent, 10 additions an
  hour, grade 2 to 9, **hard limit of 5 children**, no plan check, no payment. The child is created with no PIN; the
  parent sets one on the dashboard.

### 1.8 Parent and child accounts, and a child who signs up alone

- A child signs up at `/start` through `POST /api/students` (`src/app/api/students/route.ts`): first name, grade,
  4-digit PIN and a **required parent email** (lines 44–49; `CLAUDE.md` safety rule 8). The child has no
  `parentId`. A one-time link is emailed to that address (`src/lib/parentLink/invite.ts`).
- The parent opens the link: `POST /api/auth/parent-link/complete`
  (`src/app/api/auth/parent-link/complete/route.ts`). With no account for that email, one is made and every
  waiting child with that parent email and no parent is linked. With an existing account, the parent must be signed
  in as it first. A child who already has a parent is never moved (`src/lib/parentLink/decide.ts:1–12`).
- So today a family can grow without limit through child sign-ups, and the parent-side cap of 5 does not apply to
  linking.

### 1.9 AI caps (real, on whatever monetization says)

| Cap | Default | Env | Counted where | File |
|---|---|---|---|---|
| Sparky chat messages a day | 30 | `AI_CHAT_DAILY_CAP` | **Database** (`Student.aiChatMessagesUsedToday`, conditional update) | `src/lib/llm/dailyCaps.ts:38–40`, `src/lib/llm/usage.ts:62–132` |
| Board-coach looks a day | 20 | `AI_BOARD_COACH_DAILY_CAP` | **Server memory** | `src/lib/llm/dailyCaps.ts:43–45`, `src/app/api/coach/board/route.ts:119–130` |
| Helpers (stuck coach, lesson re-explain, session wrap-up, common-mistake nudge, Home narration), each a day | 40 | `AI_*_DAILY_CAP` | **Server memory** | `src/lib/llm/dailyCaps.ts:60–80`, `src/lib/llm/aiHelpCap.ts` |
| Voice characters spoken a day (Sarvam, live lines) | 72,000 | `AI_VOICE_DAILY_CHARS` | **Server memory** | `src/lib/speech/voiceBudget.ts:47–49, 118–126` |
| Characters in one speaking request | 1,200 | `AI_VOICE_MAX_CHARS` | – | `src/lib/speech/voiceBudget.ts:52–54` |
| Speaking requests a day | 300 | `AI_VOICE_DAILY_CALLS` | **Server memory** | `src/lib/speech/voiceBudget.ts:57–59` |
| Spoken turns listened to a day (Sarvam STT) | 120 | `AI_VOICE_STT_DAILY_CAP` | **Server memory** | `src/lib/speech/voiceBudget.ts:62–64`; route off unless `SARVAM_STT_ENABLED=on` (`src/app/api/voice/stt/route.ts:31`) |
| Chat reply length | 16,000 tokens | `AI_CHAT_MAX_TOKENS` (1,024 to 16,000) | – | `src/app/api/chat/route.ts:32` |
| Per-minute limits (chat 10, stuck coach 20, …) | | | Server memory | `src/lib/rateLimit.ts` |

"Server memory" means each Vercel instance keeps its own count, and a cold start resets it
(`src/lib/speech/voiceBudget.ts:17–19`, `src/lib/llm/aiHelpCap.ts:1–5`). The real ceiling is a multiple of the
figure. That is acceptable as a safety net; it is not acceptable as a paid allowance.

### 1.10 Feature flags that matter for plans

| Flag | Default | File |
|---|---|---|
| `LIVING_MATHS` | on (`off` kills it) | `src/lib/livingAvailability.ts:13` |
| `LOOK_CHOOSER` | on (`off` = Notebook only) | `src/lib/look/switch.ts:8–24` |
| `AI_BOARD_COACH` | on (`off` kills it) | `src/lib/llm/featureFlags.ts` |
| `AI_SURFACE_ENABLED` (Home narration) | off | `src/lib/llm/featureFlags.ts` |
| `SARVAM_STT_ENABLED` | off (browser listens, free) | `src/app/api/voice/stt/route.ts:31` |
| `AI_CHAT_MODEL` | `claude-sonnet-5-6` | `src/lib/llm/models.ts:14–25` |

### 1.11 Child-facing money words today

`TrialNote` (`src/components/home/HomeParts.tsx:156–168`) shows a child "Pro trial: n days left" and an
**Upgrade** link to `/pricing` (only with monetization on). The practice stop messages in `src/lib/tierGate.ts:36–57`
say "ask a grown-up about a plan". Both conflict with the rule below that children never see payment.

---

## 2. Three tiers

### 2.1 Unit costs used (from the cost model)

Source: `design/COST-MODEL.md` and `design/cost-model.csv` on branch `cost-model`, updated for chat on Claude
Sonnet 5.6 (`src/lib/llm/models.ts:25`). Prices exclude GST; ₹93 to $1. All are **estimates**; the token logging
added in `6f9ce14` (`src/lib/llm/usageLog.ts`) will replace them with measurements within a week of real use.

| Unit | Cost | Note |
|---|---|---|
| Chat message, later in a conversation | ₹1.02 | Sonnet 5.6 |
| Chat message, first of a conversation | about ₹2.5 | writes the tutor instructions to the cache |
| Chat photo, extra | about ₹0.84 | |
| **Chat message, for worst-case costing** | **₹1.30** | blend of first messages, later messages and photos |
| Board-coach look | ₹0.71 | Sonnet 4.6 |
| Sparky voice (Sarvam Bulbul v3, live lines) | ₹3.00 per 1,000 characters | a 900-character spoken reply is ₹2.70 |
| Helper call (stuck coach ₹0.28, re-explain ₹0.39) | ₹0.39 used | the dearer one |
| Weekly report note and email | ₹1.6 a month | |
| Practice, lessons, Living Maths, mock tests, looks, stored voice lines, grading | about ₹0 | deterministic or cached for everyone |

Per child per month (chat on Sonnet 5.6):

| Child | Cost a month | Basis |
|---|---|---|
| Light (10 minutes, no chat, 12 days) | about ₹7 | cost model |
| **Average** (5 chats a day, some voice, 20 days) | **₹313** | cost model, updated |
| Heavy (30 chats, voice conversation, every cap, 30 days) | ₹4,227 | cost model, updated: voice ₹86 a day is 61% of it |
| Ceiling under today's limits | voice alone ₹6,480 (72,000 characters × 30 days); chat ₹1,170; helpers ₹804; coach ₹426 | my arithmetic on today's defaults |

The lesson: **voice and chat must be capped per month, not only per day.** A daily cap alone that fits a ₹799
price would allow about 8 chats and no voice.

### 2.2 Sparky allowance levels (per child)

Daily cap = pacing (no child can use a month in two days). Monthly allowance = the worst case. When a voice
allowance runs out, live lines switch to the **device's own voice**, which costs nothing, so voice never "stops".

| Per child | Free ("Taste") | Standard (Solo, Family) | Plus (Family Plus) |
|---|---|---|---|
| Sparky chat messages | 3 a day, 30 a month | 15 a day, 150 a month | 20 a day, 180 a month |
| Board-coach looks | 3 a day, 30 a month | 10 a day, 100 a month | 15 a day, 120 a month |
| Sparky voice, live lines (Sarvam) | none: device voice | 6,000 characters a day, 40,000 a month (about 100 spoken replies of 400 characters) | 12,000 a day, 80,000 a month |
| Stored voice lines (questions, lessons, Living Maths, stock reactions) | yes | yes | yes |
| Listening (Sarvam, only if `SARVAM_STT_ENABLED=on`) | browser only | 40 turns a day | 60 turns a day |
| Helpers (stuck coach, re-explain, wrap-up; nudge is cached) | 5 a day, 50 a month | 15 a day, 150 a month | 20 a day, 150 a month |
| Practice questions | 20 a day, own grade and below | unlimited (rate limits only), all grades | same |
| Mock tests | 1 a month | unlimited | unlimited |
| "Explain it to me" lessons, Living Maths | yes | yes | yes |
| Looks (Notebook, Adventure) | yes | yes | yes |
| Parent dashboard and progress report | yes | yes | yes |
| Weekly email to the parent | yes | yes | yes |
| **Worst case a month (every allowance used)** | **₹81** | **₹446** | **₹619** |

Why Living Maths, looks, lessons and the weekly email are in Free: they cost about nothing, they are what makes
the app worth paying for, and the weekly email is how a parent of a free child hears about the plans. The practice
cap of 20 questions a day is the Free limit that matters.

Why no daily-minutes limit: practice time costs nothing. The minutes machinery (`dailyLimitMinutes`, heartbeat) is
retired. A parent-set screen-time limit can come later as a parent control, not a plan feature.

### 2.3 The recommended set

Prices include 18% GST, as Indian consumers expect. Yearly is 11 × monthly ("pay yearly, get one month free").

| | Free | Solo | Family | Family Plus |
|---|---|---|---|---|
| Children included | 1 | 1 | up to 2 | up to 3 |
| Extra child | – | upgrade | upgrade | ₹849 a month each, up to 2 (5 in all, today's limit) |
| Monthly | ₹0 | ₹799 | ₹1,299 (₹650 a child) | ₹2,499 (₹833 a child) |
| Yearly | – | ₹8,790 | ₹14,290 | ₹27,490 |
| Allowance per child | Taste | Standard | Standard | Plus |

### 2.4 Gross margin (estimates)

Gross margin = (price without GST − 2% payment fee − AI and voice cost) ÷ price without GST. The 2% fee is an
input I have not checked against Razorpay's current price list. Hosting, Neon and fixed fees are not included.
"Blend" = 50% light, 40% average, 10% at the allowance (the cost model advises pricing on the blend).

| Plan, children using it | Price a month (no GST) | Blend | Average child each | Every allowance used |
|---|---|---|---|---|
| Solo monthly, 1 | ₹677 | 72% | 51% | **32%** |
| Solo yearly, 1 | ₹621 | 70% | 47% | **26%** |
| Family monthly, 2 | ₹1,101 | 66% | 41% | **17%** |
| Family monthly, 1 | ₹1,101 | – | 69% | 57% |
| Family yearly, 2 | ₹1,009 | 63% | 36% | **9%** |
| Family Plus monthly, 3 | ₹2,118 | 71% | 53% | **10%** |
| Family Plus yearly, 3 | ₹1,941 | 68% | 49% | **2%** |
| Extra child on Family Plus (₹849) | ₹719 | – | – | 12% |
| Free child | ₹0 | – | cost ≤ ₹81 a month | – |

The heavy child (₹4,227 a month uncapped) costs at most ₹446 on Standard and ₹619 on Plus. A Free child costs at
most ₹81 a month. The trial (below) costs at most ₹104 a child, once.

Upside not counted (cost model controls 5 and 6, both owner decisions): speaking only the first ~400 characters of a
chat reply, and Sarvam Bulbul v4-flash (₹2 instead of ₹3 per 1,000 characters). Either lowers the voice part of
every figure above by a third or more.

### 2.5 Free tier and trial

- **Trial: 7 days at the Family level (up to 2 children, Standard daily caps), no card, once per parent email.**
  Monthly allowances are pro-rated to 7/30, so the worst a trial child can cost is ₹104, once. A child who signs up
  alone starts the trial for their parent's email (the 7-day `trialExpiresAt` the sign-up already sets). One trial
  per email is enforced by a stored hash of the email (section 6).
- **Free: one child per family, forever,** with the Taste allowance above. Worst case ₹81 a child a month. A
  global kill switch (`FREE_AI=off`) can set every Free AI allowance to zero at once.
- When a trial ends without a plan, the family moves to Free: one child stays active (section 3.4), nothing is
  deleted.

### 2.6 One alternative: per-child pricing, no tiers

₹799 for the first child and ₹599 for each extra child (up to 5), one Standard allowance for all. Margins when every
allowance is used: 32% (1 child), 22% (2), 19% (3), 15% (5); for average children 51%, 45%, 42%, 40%. Simpler to
explain and bill (one quantity), but it does not give the owner's "three tiers that set children and voice caps",
and it has no higher-voice option. I recommend the tiered set.

---

## 3. Adding a child

### 3.1 Rules

1. A family's **active children** may not exceed its plan's cap (`childCap + extraChildren`).
2. Paused children do not count against the cap. Removed children (`deletedAt`) never count.
3. A free slot: "Add a child" works exactly as today, with no payment.
4. At the cap: "Add a child" opens a short choice, never an error:
   - Solo or Family: **upgrade to the next tier**, showing the amount due today (pro-rated) and the new monthly
     price.
   - Family Plus with fewer than 2 extras: **add an extra child for ₹849 a month**, pro-rated to the renewal date.
   - Family Plus with 2 extras: "Your plan has room for 5 children, which is the most one account can have."
   - Free: Solo will not help (1 child), so the choice offers Family and Family Plus.
5. **The child is created after the payment succeeds,** never before: the parent pays, the provider's webhook
   activates the plan, and the parent comes back to the add-child form with a free slot. No child data is stored
   with a checkout.
6. During a trial the cap is 2 (Family level). Adding a third child means choosing a plan now.
7. The hard limit of 5 children per account (`src/app/api/parent/children/route.ts:71–74`) stays as the absolute
   ceiling.

### 3.2 Proration

- **Upgrade:** takes effect at once. Due today = (new price − old price) × days left in the period ÷ days in the
  period, rounded to the rupee. The renewal date does not move. New caps apply from the next request.
- **Extra child:** ₹849 × days left ÷ days in the period today; then it renews with the plan.
- **Downgrade:** takes effect at the end of the period. No refund. The parent chooses then who stays active.
- **Monthly to yearly:** the unused part of the month is credited against the yearly price. Yearly to monthly: at the
  end of the year.
- Proration is computed on our side (`src/lib/billing/proration.ts`, pure and unit-tested), so it does not depend on
  how a provider prorates.

### 3.3 A child who signed up alone

- Until linked, the child is a family of one, keyed by their parent email: trial first (if that email has not had
  one), then Free.
- When the parent links them (`parent-link/complete`), linking always succeeds: the parent must be able to see
  every child. If the family is then over its cap, the newly linked children are **paused** and the parent sees
  "Kabir is waiting for a place in your plan" with two buttons: "Upgrade" and "Choose who is active".
- The child's own usage counts carry over (they are per child). Their trial does not restart.
- Recommended (owner decision 5): an unlinked child keeps Free even if the same email already has a family on
  Free. The cost is bounded (₹81 a month), sign-ups are rate limited, and the alternative is blocking a child at
  sign-up, which is unkind.

### 3.4 Downgrade, lapse and pausing

| Event | What happens |
|---|---|
| Downgrade scheduled | Takes effect at the period end. Before then the parent picks who stays active; the dashboard shows the date |
| Renewal payment fails | `past_due`: the provider retries. Full access continues. The parent gets an email and a dashboard banner |
| Still unpaid | `grace` for 7 days from the first failure, full access. Second email |
| Grace ends, or a cancelled plan reaches its period end | `lapsed`: the family moves to Free. One child stays active |
| Who stays active | The children the parent chose. If the parent chose nothing: the most recently active children (latest answer), up to the cap |
| Paused child | Can sign in, see Home, progress, badges and past results. Cannot start practice, lessons, tests or Sparky. Sees: "Your practice space is resting for now. Ask your grown-up to open it again from their page." |
| Plan restored (renewal, upgrade) | Paused children are made active again automatically, up to the new cap, most recently active first |
| Refund | The plan ends at once and the lapse rules apply |

Nothing is deleted at any point. Progress, attempts, XP and badges stay.

### 3.5 What a child may see

- **Never:** prices, plans, trial counters, "upgrade", "payment failed", "subscription", or any error code.
- At a daily cap: the existing kind line, `AI_REST_MESSAGE` ("Sparky needs a rest for today …",
  `src/lib/llm/dailyCaps.ts:26–27`).
- At a monthly allowance: "Sparky has done lots of chatting this month. Hints and lessons are still here!" The
  parent dashboard says when it refills.
- Voice out: the device voice takes over silently.
- Free practice limit: "That's 20 questions today, great work! Come back tomorrow."
- The `TrialNote` Upgrade link and the "ask a grown-up about a plan" wording in `src/lib/tierGate.ts` are removed.
- A guard test lists child-facing files and fails if they contain money words (₹, price, plan, upgrade, subscribe,
  payment, trial).

---

## 4. Entitlements architecture

### 4.1 One source of truth

```ts
// src/lib/plans/catalog.ts  (code, versioned, reviewed in PRs)
export const PLANS = {
  free:        { v: 1, childCap: 1, level: 'taste',    priceMonthlyPaise: 0 },
  solo:        { v: 1, childCap: 1, level: 'standard', priceMonthlyPaise: 79_900,  priceYearlyPaise: 879_000 },
  family:      { v: 1, childCap: 2, level: 'standard', priceMonthlyPaise: 129_900, priceYearlyPaise: 1_429_000 },
  family_plus: { v: 1, childCap: 3, level: 'plus',     priceMonthlyPaise: 249_900, priceYearlyPaise: 2_749_000,
                 extraChild: { priceMonthlyPaise: 84_900, max: 2 } },
} as const;
export const LEVELS = { taste: {...}, standard: {...}, plus: {...} };  // the table in 2.2

// src/lib/plans/entitlements.ts  (server only)
export async function entitlementsFor(studentId: string): Promise<Entitlements>;
export function resolveEntitlements(input: ResolveInput): Entitlements;   // pure, unit-tested
```

`Entitlements` holds: `planKey`, `status`, `childActive`, `periodStart`, `periodEnd`, and for each meter
(`chat`, `coach`, `voiceChars`, `listenTurns`, `help`) a `{ daily, monthly }` pair, plus `practiceDailyQuestions`
(null = unlimited), `allGrades`, `mockTestsPerMonth`, `livingMaths`, `looks`, `weeklyEmail`.

Resolution, in order:

1. Child → family: `parentId` → that parent's `FamilySubscription`. No parent → a family of one keyed by the child's
   parent email.
2. Status → level: `trialing` → Standard daily caps and Standard monthly × 7/30; `active`, `past_due`, `grace`, or
   `cancelled` before its period end → the plan's level; `lapsed` or no row → Free.
3. Child slot: a paused child gets the "resting" entitlements (all meters 0, no practice).
4. Env ceilings: each value = `min(plan value, env ceiling)`. Env ceilings are today's variables
   (`AI_CHAT_DAILY_CAP`, `AI_BOARD_COACH_DAILY_CAP`, `AI_VOICE_DAILY_CHARS`, `AI_VOICE_STT_DAILY_CAP`,
   `AI_*_DAILY_CAP`), read through the existing `readDailyCap` (`src/lib/llm/dailyCaps.ts:30–35`). `0` still means
   off. Kill switches (`AI_BOARD_COACH=off`, `LIVING_MATHS=off`, `LOOK_CHOOSER=off`, new `FREE_AI=off`) still win.
5. `PLANS_ENFORCED` (new env, default off until launch): when off, every child gets a "launch" level equal to
   today's env defaults, so Release 4 can ship its foundation with no change in behaviour.

Every cap reader asks `entitlementsFor` instead of reading env defaults: `src/lib/llm/usage.ts`,
`src/lib/llm/aiHelpCap.ts`, `src/lib/speech/voiceBudget.ts`, `src/app/api/coach/board/route.ts`, the voice routes,
`src/lib/tierGate.ts` (practice), the mock-test start route. `MONETIZATION_ENABLED` and `UNLIMITED_TIER` are retired.

### 4.2 Counters in the database

Paid allowances must hold across server instances and restarts. All per-child meters move to the existing
`UsageLog` row (one per child per India day), with new columns (section 6). Monthly use = the sum of that child's
rows from `periodStart` (at most 31 small rows, on the existing `@@unique([studentId, date])` index).

| Meter | Today | Release 4 |
|---|---|---|
| Chat messages | database (`Student.aiChatMessagesUsedToday` + `UsageLog.aiChatMessages`) | `UsageLog.aiChatMessages` only |
| Board-coach looks | server memory | `UsageLog.coachLooks` |
| Voice characters | server memory, reserve and refund | `UsageLog.voiceChars`, same reserve and refund |
| Listening turns | server memory | `UsageLog.listenTurns` |
| Helper uses | server memory, per kind | `UsageLog.helpUses` (one combined monthly allowance; per-kind daily caps stay) |
| Per-minute burst limits | server memory | stay in memory (they guard bursts, not money) |
| Practice questions (Free) | `Attempt` count | stays: count today's attempts |

One function does the counting:

```ts
// src/lib/usage/meters.ts
takeMeter(studentId, meter, amount, ent): Promise<{ allowed: boolean; leftToday: number; leftThisPeriod: number }>
giveBackMeter(studentId, meter, amount): Promise<void>
```

`takeMeter` runs in one transaction: `pg_advisory_xact_lock(hashtext('meter:' || studentId))` (the pattern already
used for invoices, `src/app/api/payment/_lib/orders.ts:75–76`), read today's row and the period sum, refuse if
either limit would be passed, otherwise upsert the increment. The per-child lock stops two requests (chat and voice
together) from both slipping past a limit. Cost: about two small queries per AI call, which is small next to the
model call.

Stored voice lines served from Vercel's cache never reach the server and are never counted (as today).

### 4.3 Caching

- Entitlements: computed per request from one query (student → parent → family subscription). An optional 30-second
  in-memory cache per child; the instance that handles a webhook clears its own entry, others catch up within 30
  seconds. Grace periods make that delay harmless.
- Counters: never cached.

### 4.4 Showing allowances

- Parent: `GET /api/parent/allowances` → per child: status (active, paused), and for each meter used today / daily
  cap and used this period / monthly allowance, plus the refill date. The dashboard replaces "Today's usage:
  Unlimited" with plain rows: "Sparky chats: 4 of 15 today, 38 of 150 this month". A billing card shows the plan,
  renewal date, status and the next action.
- Child: `GET /api/me/allowances` returns only counts that help the child, for example chats left today, shown in the
  chat header as "Sparky can chat 11 more times today". No money, no plan names.
- Server-side enforcement only. The browser hides buttons for comfort; every route still asks `takeMeter`.

---

## 5. Payments

### 5.1 Provider

**Recommendation: Razorpay Subscriptions.** The code already uses Razorpay (orders, signature checks, webhook), it
supports UPI Autopay and card e-mandates, it sends payment links and invoices, and it has a test mode. Cashfree
Subscriptions is the fallback if Razorpay's onboarding stalls. I have not checked current fees or features online
(no network in this task): confirm both before signing.

| Plan length | How it is paid | Why |
|---|---|---|
| Monthly | Recurring mandate: UPI Autopay or card e-mandate | Renews by itself |
| Yearly | One-time payment; renewal by reminder emails 14, 7 and 1 days before | As I understand RBI's e-mandate rules, a recurring debit above ₹15,000 needs the customer's extra approval each time, and Family Plus yearly is ₹27,490. A one-time yearly payment avoids a mandate that fails at renewal. Confirm the limit with the provider |

E-mandate points to design for (to be confirmed with the provider): authentication when the mandate is set up; a
pre-debit notice before each charge (the provider sends it); the parent can cancel the mandate from their UPI app
or bank at any time, which arrives as a webhook and is handled as "cancel at period end".

### 5.2 States

| Our state | Meaning | Typical provider events |
|---|---|---|
| `trialing` | 7-day trial, no payment | (none) |
| `active` | Paid, inside the period | subscription activated / charged; payment captured |
| `past_due` | A renewal charge failed; retrying | subscription pending; payment failed |
| `grace` | Retries done or 3 days passed; full access until `graceEndsAt` (7 days from the first failure) | subscription halted |
| `cancelled` | Will not renew; full access until `currentPeriodEnd` | subscription cancelled |
| `lapsed` | Period or grace over; Free rules | (our own daily job) |

Transitions are a pure function, `nextState(current, event, now)`, in `src/lib/billing/state.ts`, unit-tested for
every pair. Moving `grace` and `cancelled` to `lapsed` when their date passes is done lazily: `entitlementsFor`
treats a passed date as `lapsed` and writes the change. No new cron is needed (the project has hit Vercel's cron
limit before; `vercel.json` already uses two).

### 5.3 Webhooks and idempotency

- One route per provider: `POST /api/billing/webhook/razorpay` (and `/test` in test mode). The old
  `/api/payment/*` routes are retired.
- Check the signature on the raw body (as `src/app/api/payment/webhook/route.ts:22–30` does).
- Store every event in `PaymentEvent` with `@@unique([provider, eventId])` before acting. A repeat is answered
  200 and ignored. Razorpay sends an event id header; confirm its name in their docs.
- Apply the event in the same transaction as the state change. Events can arrive out of order, so each handler
  reads the provider's current subscription state rather than trusting the event order.
- The browser's "payment done" callback only shows a waiting screen; **only the webhook changes the plan.**
- Store only what is needed: ids, amounts, status, dates. No card, UPI, phone or address data. The provider keeps
  those.

### 5.4 Refunds

Recommended (owner decision 8): the first payment of a family is fully refundable within 7 days. After that,
monthly payments are not refunded (cancel stops the next renewal); yearly payments get a pro-rata refund of unused
whole months within the first 30 days. Refunds are issued from an admin route through the provider's API, recorded
on `Payment.refundedPaise`, and end the plan at once (lapse rules). The pricing page FAQs must say exactly this.

### 5.5 Invoices and GST (to confirm with a chartered accountant)

- Online maths coaching by a private business is, as I understand it, taxable at 18% GST (the exemption is for
  recognised schools and similar institutions). Prices are shown GST-inclusive.
- Once GST-registered: a tax invoice for every payment with the GSTIN, a consecutive serial number unique within the
  financial year (at most 16 characters), the SAC code, the place of supply (the parent's state: CGST + SGST inside
  the business's state, IGST outside), taxable value and tax. The current `MS-<calendar year>-00001` serial
  (`src/app/api/payment/_lib/orders.ts:70–84`) should become a financial-year series.
- The parent's state is the one new billing field (on `Parent`, not on a child). It can also be taken from the
  provider's checkout.
- Below the registration threshold GST registration may be optional; that is a CA question, and it changes whether
  the price includes tax.

### 5.6 What cannot go live until a company and merchant account exist

- A legal entity (or a sole proprietorship, if the provider accepts one) with PAN and a current account.
- Provider KYC and activation of Subscriptions and UPI Autopay on the merchant account.
- Live API keys and a webhook secret, set in Vercel only (never in a file).
- GST registration decision and invoice details.
- Public pages the provider and the law require: terms, privacy policy, refund and cancellation policy, contact
  details, prices. The privacy policy must cover children's data and verifiable parental consent under India's
  Digital Personal Data Protection Act (confirm with counsel).
- Until then production runs with `PAYMENTS_PROVIDER=none`: billing pages say "Plans open soon", and the owner can
  give comp plans (section 5.7).

### 5.7 Test mode, so the whole flow runs now

- `PAYMENTS_PROVIDER` = `none` | `test` | `razorpay`. A `BillingProvider` interface (`createCheckout`,
  `changePlan`, `cancel`, `refund`, `parseWebhook`) has a `test` and a `razorpay` implementation.
- `test` is refused when `VERCEL_ENV=production`. Its checkout page (`/parent/billing/test-checkout`) offers "Pay",
  "Decline" and, after activation, "Fail the next renewal" and "Jump to renewal". Each button sends a test event
  through the same webhook handler and state machine as real events. No keys: the test route needs a signed-in
  parent and a non-production build.
- `comp` plans: an admin-only route grants a plan with `provider = 'comp'` and an end date. Used for the owner and
  test users, in production too, with no payment.
- Razorpay's own test mode can be added as soon as an account exists; I believe it works before KYC, to confirm.

---

## 6. Schema changes (proposal: needs owner approval and a Neon snapshot)

All changes are additive, so the production build's `prisma db push` (no `--accept-data-loss`, `vercel.json`)
can apply them. Removing the old models is a separate, later step.

```prisma
// One subscription per family (parent account).
model FamilySubscription {
  id                     String    @id @default(cuid())
  parentId               String    @unique
  parent                 Parent    @relation(fields: [parentId], references: [id])
  planKey                String    // "free" | "solo" | "family" | "family_plus"
  planVersion            Int       @default(1)       // grandfathering when prices change
  billingPeriod          String    @default("monthly") // "monthly" | "yearly"
  extraChildren          Int       @default(0)
  status                 String    // "trialing" | "active" | "past_due" | "grace" | "cancelled" | "lapsed"
  trialEndsAt            DateTime?
  currentPeriodStart     DateTime?
  currentPeriodEnd       DateTime?
  graceEndsAt            DateTime?
  cancelAtPeriodEnd      Boolean   @default(false)
  pendingPlanKey         String?   // a downgrade waiting for the period end
  provider               String    @default("none") // "none" | "test" | "razorpay" | "comp"
  providerCustomerId     String?
  providerSubscriptionId String?   @unique
  createdAt              DateTime  @default(now())
  updatedAt              DateTime  @updatedAt

  @@index([status, currentPeriodEnd])
}

// One row per charge or one-time payment. Replaces Order (which is per child).
model Payment {
  id                String    @id @default(cuid())
  parentId          String
  parent            Parent    @relation(fields: [parentId], references: [id])
  kind              String    // "renewal" | "first" | "upgrade" | "extra_child" | "yearly"
  planKey           String
  amountPaise       Int       // what the parent paid, GST included
  taxPaise          Int       @default(0)
  status            String    // "pending" | "paid" | "failed" | "refunded" | "partly_refunded"
  refundedPaise     Int       @default(0)
  provider          String
  providerPaymentId String?   @unique
  providerOrderId   String?
  invoiceNumber     String?   @unique
  periodStart       DateTime?
  periodEnd         DateTime?
  createdAt         DateTime  @default(now())

  @@index([parentId, createdAt])
}

// Every provider event, stored once (idempotency and audit). Minimal fields only.
model PaymentEvent {
  id          String    @id @default(cuid())
  provider    String
  eventId     String
  type        String
  receivedAt  DateTime  @default(now())
  processedAt DateTime?
  result      String?   // "applied" | "ignored" | "error: …"

  @@unique([provider, eventId])
}

// One trial per parent email. Only a SHA-256 of the normalised email is kept.
model TrialGrant {
  emailHash String   @id
  grantedAt DateTime @default(now())
  endsAt    DateTime
}

model Parent {
  // … existing fields …
  billingState       String?             // Indian state, for GST place of supply
  familySubscription FamilySubscription?
  payments           Payment[]
}

model Student {
  // … existing fields …
  planPausedAt DateTime?   // set while the child is outside the family's cap; null = active
}

model UsageLog {
  // … existing fields (aiChatMessages already here) …
  coachLooks  Int @default(0)
  voiceChars  Int @default(0)
  listenTurns Int @default(0)
  helpUses    Int @default(0)
}
```

Migration notes:

- No real users. Existing test parents get no `FamilySubscription` row; "no row" resolves to Free (or trial if
  their email has not had one). The owner and test users get `comp` rows from the admin route.
- Existing test families with more than one child: after launch with `PLANS_ENFORCED=on`, extras are paused until a
  comp or paid plan covers them. The owner said this disruption is fine.
- `Subscription`, `Order`, `Student.subscriptionId`, `Student.dailyUsageMinutes`, `Student.aiChatMessagesUsedToday`
  and `Subscription` seed rows stay in the schema in Release 4, unused, then are dropped in a later release with an
  explicit owner-approved data-loss step (the build refuses to drop them, by design).
- `Student.trialExpiresAt` keeps its meaning for an unlinked child; `TrialGrant` is the one-per-email record.
- The new-day reset on `Student.lastActiveDate` (shared by chat and the heartbeat,
  `src/app/api/usage/heartbeat/route.ts:48–62`) is no longer needed once chat counts in `UsageLog`.

Data minimisation for children: **no new child data.** The only new `Student` field is a pause date (account state,
not personal data). Billing data sits on the parent and family. Usage counters are numbers. Card and UPI details
never touch our database. `PaymentEvent` keeps no payload. `TrialGrant` keeps a hash, not an email.

---

## 7. Build plan for Release 4

`design/MASTER-PLAN.md` covers Releases 1 to 3 and has no Release 4 section yet. Once the owner approves this
document, add a short Release 4 section there pointing here.

### 7.1 Phases

| Phase | What | Ships with | Behaviour change |
|---|---|---|---|
| 0 | Owner answers section 7.4; approves the schema; Neon snapshot of production | – | none |
| 1. Foundation | Plan catalogue, `entitlementsFor`, `takeMeter` on `UsageLog`, every cap reader switched over; `PLANS_ENFORCED=off` gives today's limits | schema part 1 (`UsageLog` columns) | none, except the memory counters now hold across servers (stricter, correct) |
| 2. Families | `FamilySubscription`, state machine, `test` and `comp` providers, add-child gating, link-time cap, pausing, parent billing and allowance screens, child wording, Free and trial | schema part 2 | only with `PLANS_ENFORCED=on` |
| 3. Razorpay | `razorpay` provider (subscriptions, one-time yearly, upgrade and extra-child charges, refunds), webhook with idempotency, invoices, pricing and front page from the catalogue | – | only with `PAYMENTS_PROVIDER=razorpay` and live keys |
| 4. Go-live | Company, KYC, GST, policies, live keys in Vercel; turn on `PLANS_ENFORCED`, then `PAYMENTS_PROVIDER=razorpay` | – | the paywall |

Phases 1 and 2 can ship to production before a company exists. Phase 3 can be built and tested against the test
provider, and against Razorpay test mode once an account exists.

### 7.2 Parallel agents (disjoint files)

The interface (`Entitlements`, `takeMeter`, `BillingProvider`) is written first by the lead, in one small commit,
so agents build against it.

| Agent | Owns | Depends on |
|---|---|---|
| A. Plans | `src/lib/plans/**` (catalog, levels, entitlements, unit costs for the economics test) | interface |
| B. Meters | `src/lib/usage/meters.ts`; rewires `src/lib/llm/usage.ts`, `src/lib/llm/aiHelpCap.ts`, `src/lib/speech/voiceBudget.ts`, `src/app/api/coach/board/route.ts`, `src/app/api/voice/**`, `src/app/api/ai/**` | A's types |
| C. Billing core | `src/lib/billing/**` (state machine, proration, provider interface, `test` and `comp` providers), `src/app/api/billing/**`, admin comp route | interface |
| D. Parent screens | `src/app/(app)/parent/**`, `src/app/api/parent/**` (add-child gating, billing card, allowances, choose-who-is-active), `src/app/api/auth/parent-link/complete/route.ts` (link-time cap) | A, C |
| E. Child and public pages | `src/lib/tierGate.ts`, `src/components/home/HomeParts.tsx`, paused screen, chat allowance line, `src/app/(marketing)/**` (pricing from the catalogue, true FAQs) | A |
| F. Razorpay (phase 3) | `src/lib/billing/providers/razorpay.ts`, invoices | C |

### 7.3 Tests

- **Plan economics guard** (`src/lib/plans/__tests__/economics.test.ts`): for every plan and billing period,
  worst-case cost (allowances × unit costs, full family plus extras) must not exceed the price without GST and fee.
  A price or allowance change that breaks the owner's rule fails CI.
- Entitlement resolution for every status, paused and unlinked child, env ceilings and kill switches.
- `takeMeter`: daily and monthly limits, refunds, period roll-over, India-day boundary; a concurrency test on the
  dev database (two parallel takes at the last unit: one wins).
- State machine: every state × event pair; lazy lapse.
- Proration: upgrades, extra child, monthly to yearly, last day of the period.
- Webhook: bad signature, replayed event, out-of-order events.
- Add-child: free slot, at cap per tier, trial, 5-child ceiling; link-time over-cap pauses and never refuses.
- Who stays active on lapse: parent choice, then most recently active.
- Child copy guard: no money words in child-facing files.
- E2E with the test provider: trial → add a second child → at cap → upgrade → add a third → renewal fails → grace →
  lapse → paused child sees the resting screen → renew → child active again.
- Existing tests to update: `src/lib/__tests__/tierGate.test.ts`, `voiceBudget.test.ts`, `aiHelpCap.test.ts`,
  `misconceptionCap.test.ts`.

### 7.4 Decisions for the owner (with my recommendation)

1. **Tiers and prices.** Recommend Solo ₹799, Family ₹1,299 (2 children), Family Plus ₹2,499 (3 children); yearly
   11 × monthly; GST included.
2. **Allowances.** Recommend the Taste, Standard and Plus table in section 2.2, with monthly allowances as well as
   daily caps.
3. **Free tier.** Recommend yes: one child, 20 questions a day, 3 Sparky chats a day, device voice, 1 mock test a
   month, Living Maths and the weekly email included. Worst case ₹81 a child a month, with a `FREE_AI=off` switch.
4. **Trial.** Recommend 7 days at the Family level, no card, once per parent email.
5. **Unlinked children.** Recommend they keep Free until linked, even when the same email has a family on Free.
6. **Extra-child add-on.** Recommend only on Family Plus, ₹849 a month, up to 2 (5 children in all).
7. **Grace.** Recommend 7 days of full access after a failed renewal.
8. **Refunds.** Recommend a full refund of a family's first payment within 7 days; no refund on later monthly
   payments; yearly pro-rata within 30 days.
9. **Yearly billing.** Recommend a one-time payment with reminders, not an auto-renewing mandate.
10. **Provider.** Recommend Razorpay Subscriptions, Cashfree as the fallback.
11. **Who stays active** when a family is over its cap and the parent has not chosen. Recommend the most recently
    active children.
12. **Retire daily minutes limits** and the old per-child plans and pricing page claims. Recommend yes.
13. **Voice cost controls** from the cost model: speak at most ~400 characters of a chat reply, and a listening test
    of Bulbul v4-flash. Recommend both; they widen every margin above.
14. **Chat reply limit.** Recommend `AI_CHAT_MAX_TOKENS=4000` (now 16,000) to bound the cost of one message.
15. **Comp plans** for the owner and test users. Recommend yes.
16. **Legal entity, merchant account and GST.** Owner and a chartered accountant: needed before phase 4 only.
17. **Approve the schema changes** in section 6 (additive; old models removed later).

### 7.5 Effort (estimates)

| Work | Agent-days |
|---|---|
| Phase 1: catalogue, entitlements, meters, rewiring, tests | 3–4 |
| Phase 2: families, state machine, test and comp providers, add-child, pausing, parent and child screens | 5–7 |
| Phase 3: Razorpay provider, webhook, invoices, pricing page | 3–4 |
| E2E, review, fixes | 2–3 |
| **Total** | **about 13–18 (call it 16)** |

Elapsed: 2 to 3 weeks with 3 to 4 agents in parallel, after the owner's answers. Provider KYC and GST registration
run on the owner's side and can take longer than the build; they only block phase 4.

### 7.6 Weak spots to watch

- The unit costs are estimates until the token logs (`src/lib/llm/usageLog.ts`) give a week of real numbers. Re-run
  the economics test with measured costs before the prices are published.
- The 2% payment fee and the ₹15,000 e-mandate limit are from memory, not checked.
- `takeMeter` adds a database round trip to every AI call (board coach every 12 seconds at most, voice per live
  line). Measure on the dev branch; if it is slow, batch voice by reserving a larger block once per reply.
- Family Plus yearly has the thinnest worst-case margin (2%). If measured costs come in higher, lower the Plus voice
  allowance before touching the price.

---

## 8. Phase 1 as built, and the exact schema change for the later phases

Added on branch `r4-subs-1` (1 January 2027). The owner accepted the structure above provisionally; prices will
change. **Update (branch `r4-subs-2`, 1 January 2027): the owner approved the additive schema change of 8.2 and
8.3; it is now in `prisma/schema.prisma` exactly as written below, with the SQL in `design/subscription-schema.sql`.
Phase 2 as built is section 8.5.** The payment provider (Razorpay) is still not approved or built.

### 8.1 What Phase 1 built (no schema change)

| Piece | File | Notes |
|---|---|---|
| Plan catalogue | `src/lib/billing/plans.ts` | Free, Solo, Family, Family Plus; the Taste, Standard and Plus levels of section 2.2; `ACCOUNT_CHILD_LIMIT` (5), `TRIAL`, `GRACE_DAYS`. Prices are marked provisional. The one place a plan, price or plan limit is named (in `src/lib/billing/`, not `src/lib/plans/` as section 4.1 sketched) |
| Payments setting | `src/lib/billing/paymentsMode.ts` | `PAYMENTS_PROVIDER` = unset or `none` (off, the default), `test` (refused when `VERCEL_ENV=production`), `razorpay`. Anything else is off |
| Entitlements | `src/lib/billing/entitlements.ts` | Pure `entitlementsFor(input, ceilings)`: payments off gives exactly today's env caps and up to 5 children; a plan gives its level under the env ceilings, the trial (Family, monthly × 7/30), Free for `lapsed` or `none`, and the resting entitlements for a paused child |
| Loader | `src/lib/billing/loadEntitlements.ts` | `entitlementsForStudent`, `entitlementsForFamily`. Today they always answer "payments off" (there is no table to read a plan from). Phase 2 reads `FamilySubscription` here; callers do not change |
| Cap readers | `src/lib/llm/usage.ts` (chat), `src/app/api/coach/board/route.ts`, `src/lib/llm/aiHelpCap.ts` and its five callers, `src/lib/speech/voiceBudget.ts` and the three voice routes | Every daily cap now comes from the child's entitlements. With payments off each value is the env value it always was, so behaviour is unchanged (tested) |
| Add-a-child gate | `src/lib/billing/addChild.ts`, `POST /api/parent/children`, `src/app/(app)/parent/add-child/` | `canAddChild(entitlements, children)`. Asked only when payments are on; refuses with 402 and a kind note. Story: `/dev/parents-story?view=add-child-full` (and `-free`, `-trial`, `-extra`, `-account-full`) |

Not built: monthly allowances are computed but not counted (they need part 1 below), `takeMeter`, the state
machine, proration, providers, checkout, webhooks, pausing, the billing and allowance screens. `PLANS_ENFORCED`
(section 4.1, step 5) was not added: Phase 1 uses `PAYMENTS_PROVIDER` as the one switch. Phase 2 must decide whether
comp plans in production (section 5.7) need `PLANS_ENFORCED` as a second switch while `PAYMENTS_PROVIDER=none`.

### 8.2 Schema change, part 1: meters in the database (Phase 1 remainder)

Additive only: four new columns with defaults, so the production build's `prisma db push` (no
`--accept-data-loss`) applies them. Needs the owner's approval and a Neon snapshot of production first.

```prisma
model UsageLog {
  id                 String   @id @default(cuid())
  studentId          String
  student            Student  @relation(fields: [studentId], references: [id], onDelete: Cascade)
  date               DateTime @db.Date
  minutesUsed        Int      @default(0)
  questionsAttempted Int      @default(0)
  aiChatMessages     Int      @default(0)
  xpEarned           Int      @default(0)
  // New (Release 4, part 1): per-child meters, one row per India-time day.
  coachLooks         Int      @default(0)  // board-coach looks (today: server memory)
  voiceChars         Int      @default(0)  // characters spoken live by Sarvam (today: server memory)
  listenTurns        Int      @default(0)  // spoken turns listened to by Sarvam (today: server memory)
  helpUses           Int      @default(0)  // AI helper uses, all kinds (today: server memory, per kind)

  @@unique([studentId, date])
}
```

The existing `@@unique([studentId, date])` index serves both today's row and the period sum; no new index is needed.

### 8.3 Schema change, part 2: families, payments and pausing (Phase 2)

Additive only: four new models, two new optional or defaulted fields and two back-relations. Nothing is renamed or
removed. `Subscription`, `Order`, `Student.subscriptionId`, `Student.dailyUsageMinutes` and
`Student.aiChatMessagesUsedToday` stay, unused, until a later release drops them with an explicit owner-approved
data-loss step.

```prisma
// One subscription per family (the parent account).
model FamilySubscription {
  id                     String    @id @default(cuid())
  parentId               String    @unique
  parent                 Parent    @relation(fields: [parentId], references: [id])
  planKey                String    // "free" | "solo" | "family" | "family_plus" (src/lib/billing/plans.ts)
  planVersion            Int       @default(1)         // the catalogue version bought (grandfathering)
  billingPeriod          String    @default("monthly") // "monthly" | "yearly"
  extraChildren          Int       @default(0)
  status                 String    // "trialing" | "active" | "past_due" | "grace" | "cancelled" | "lapsed"
  trialEndsAt            DateTime?
  currentPeriodStart     DateTime?
  currentPeriodEnd       DateTime?
  graceEndsAt            DateTime?
  cancelAtPeriodEnd      Boolean   @default(false)
  pendingPlanKey         String?   // a downgrade waiting for the period end
  provider               String    @default("none")   // "none" | "test" | "razorpay" | "comp"
  providerCustomerId     String?
  providerSubscriptionId String?   @unique
  createdAt              DateTime  @default(now())
  updatedAt              DateTime  @updatedAt

  @@index([status, currentPeriodEnd])
}

// One row per charge or one-time payment. Replaces Order (which is per child).
model Payment {
  id                String    @id @default(cuid())
  parentId          String
  parent            Parent    @relation(fields: [parentId], references: [id])
  kind              String    // "first" | "renewal" | "upgrade" | "extra_child" | "yearly"
  planKey           String
  amountPaise       Int       // what the parent paid, GST included
  taxPaise          Int       @default(0)
  status            String    // "pending" | "paid" | "failed" | "refunded" | "partly_refunded"
  refundedPaise     Int       @default(0)
  provider          String
  providerPaymentId String?   @unique
  providerOrderId   String?
  invoiceNumber     String?   @unique
  periodStart       DateTime?
  periodEnd         DateTime?
  createdAt         DateTime  @default(now())

  @@index([parentId, createdAt])
}

// Every provider event, stored once (idempotency and audit). No payload is kept.
model PaymentEvent {
  id          String    @id @default(cuid())
  provider    String
  eventId     String
  type        String
  receivedAt  DateTime  @default(now())
  processedAt DateTime?
  result      String?   // "applied" | "ignored" | "error: ..."

  @@unique([provider, eventId])
}

// One trial per parent email. Only a SHA-256 of the normalised email is kept.
model TrialGrant {
  emailHash String   @id
  grantedAt DateTime @default(now())
  endsAt    DateTime
}
```

Added to existing models (every other field stays as it is):

```prisma
model Parent {
  // ... existing fields ...
  billingState       String?              // Indian state, for the GST place of supply
  familySubscription FamilySubscription?
  payments           Payment[]
}

model Student {
  // ... existing fields ...
  planPausedAt DateTime?   // set while the child is outside the family's cap; null = active
}
```

Checks before applying: the names `FamilySubscription`, `Payment`, `PaymentEvent` and `TrialGrant` are not used by
any existing model (checked against `prisma/schema.prisma` on 1 January 2027); `Parent` is soft-deleted
(`deletedAt`), so the default `Restrict` on the new parent relations never blocks a delete that the app makes.
Data minimisation is as in section 6: no new child data beyond a pause date.

### 8.4 Old payment code: what exists, what the catalogue replaces, what to remove later

Updated with Phase 2. "Safe to remove now" means nothing in Phase 2 reads it and removing it changes no behaviour
while payments and the old switch are both off; it still needs its own small change and review.

| Old piece | Replaced by | State after Phase 2 | Remove when |
|---|---|---|---|
| `MONETIZATION_ENABLED`, `UNLIMITED_TIER` (`src/lib/monetization.ts`) and its 15 readers | `paymentsMode()` and entitlements | Still read; always `false`. The pricing page, the front-page plans and the dashboard plan pill still sit behind it | With the pricing-page rewrite (phase 3): the pages must show plans when `paymentsOn()`, not on this constant |
| `FREE_DAILY_LIMIT` (5) and `MONETIZATION_OFF_DAILY_LIMIT` (100) in `src/lib/llm/usage.ts` | the chat meter of the plan's level | Still there, under the chat cap | With `MONETIZATION_ENABLED` |
| `src/lib/usageLimits.ts` (30 free minutes, `FREE_AI_CHAT_DAILY`, `UPGRADE_PATHS`, minutes helpers) and `/api/usage/{heartbeat,check}` | nothing (daily minutes are retired, section 2.2) | `FREE_AI_CHAT_DAILY` and `UPGRADE_PATHS` are **safe to remove now** (never imported). `isUnlimitedPlan` is still read by `parent/dashboard/parts.tsx`; the heartbeat still writes minutes | The minutes helpers and routes: with `MONETIZATION_ENABLED` |
| `src/lib/tierGate.ts`, `src/lib/gradeAccess.ts` (tier numbers 0 to 3) | `practiceDailyQuestions`, `allGrades`, `mockTestsPerMonth` on entitlements | Still gate practice only when `MONETIZATION_ENABLED` is on (never). **Not yet replaced**: nothing enforces the Free practice limit, paused children's practice or the mock-test allowance (see 8.5, not built) | After the practice route asks entitlements (agent E of 7.2) |
| `Subscription` rows seeded by `prisma/seed.ts` and `GET /api/seed` | `PLANS` in `src/lib/billing/plans.ts` | Nothing in Phase 2 reads them. Stopping the seeding is **safe now** (`Student.subscriptionId` is only set by the old payment routes, which no screen calls) | Drop the model later, with an owner-approved data-loss step |
| `/api/payment/{create-order,verify,webhook}`, `src/app/api/payment/_lib/orders.ts` | `BillingProvider` (`src/lib/billing/provider.ts`) and a `/api/billing/webhook/razorpay` route (phase 3) | Orphaned: no screen calls them. **Safe to remove now** as far as Phase 2 is concerned; keep them only as a reference for the Razorpay signature check until phase 3 is written | Phase 3 |
| Hard-coded old prices: `PricingView.tsx`, `src/app/(marketing)/page.tsx`, the side pane in `parent/dashboard/parts.tsx` | prices read from `PLANS` | **Done in Phase 2**: all three read the catalogue (`src/lib/billing/planFeatures.ts` for what each plan includes). The pricing page and front-page plans are still hidden behind `MONETIZATION_ENABLED` | – |

### 8.5 Phase 2 as built (branch `r4-subs-2`, 1 January 2027)

Everything is off by default: with `PAYMENTS_PROVIDER` unset or `none` no family is read, no billing route does
anything (404), no trial starts, and every child gets today's caps and kind lines (tested in
`billingEntitlements.test.ts` and `billingFamilies.test.ts`). The one change with payments off is that the board-coach,
voice, listening and helper counts now live on `UsageLog` (one count across servers, as section 7.1 phase 1 said).

| Piece | File | Notes |
|---|---|---|
| Schema (approved) | `prisma/schema.prisma`, `design/subscription-schema.sql` | Exactly 8.2 and 8.3. `subscriptionSchemaSql.test.ts` checks the SQL only creates tables and indexes, adds nullable or defaulted columns and adds constraints |
| Family loader | `src/lib/billing/family.ts` | Parent → FamilySubscription. No row: the trial starts (7 days at Family, `TrialGrant` SHA-256 of the normalised email; a child who signed up alone starts it from `trialExpiresAt`, and the parent then shares the same end date), or a Free row once the email has had its trial. Lazy moves: trial, grace, cancelled and a period with no renewal (7 grace days) to `lapsed`. Pausing: over the cap the most recently active children stay (latest answer), the rest get `planPausedAt`; places free bring them back |
| States and events | `src/lib/billing/state.ts` | Pure `effectiveStatus`, `nextState(sub, event, now)` for plan.started / plan.changed / extra_child.added / plan.cancelled / renewal.paid / renewal.failed, allowance periods (trial, paid period, grace days, else the India calendar month for Free) |
| Proration | `src/lib/billing/proration.ts` | Section 3.2, to the rupee; yearly extra place = 11 × monthly (same one-month-free rule) |
| Offers | `src/lib/billing/offers.ts` | What the parent may choose and what it costs today; `priceRequest` accepts only a choice on offer, at its amount |
| Loader | `src/lib/billing/loadEntitlements.ts` | Reads the family when payments are on; on a read failure logs and gives today's limits |
| Meters | `src/lib/billing/meters.ts`, `src/lib/billing/childMeters.ts` | `takeMeter`: one transaction, per-child advisory lock, today's row and the period sum, refuse past the daily cap or the monthly allowance. If the database step fails: logged, and today's in-memory counter is used. Per-kind helper daily caps and speaking-request counts stay in memory; the helpers' monthly allowance counts all kinds on `helpUses`. Chat's monthly allowance is checked in `src/lib/llm/usage.ts`. Kind lines: `AI_REST_MESSAGE` (daily, unchanged), `AI_MONTH_REST_CHAT_MESSAGE` and `AI_MONTH_REST_MESSAGE` (monthly, payments on only) |
| Events and provider | `src/lib/billing/applyEvent.ts`, `provider.ts`, `providers/test.ts` | `applyBillingEvent` stores `PaymentEvent` (unique provider + event id) and `Payment` (unique provider payment id) in the same transaction as the change: a repeat is `duplicate`. One provider, `test`, refused when `VERCEL_ENV=production`. The Razorpay seam and what it needs are written in `provider.ts` |
| Routes | `src/app/api/parent/billing/route.ts` (GET, POST), `.../billing/mode/route.ts` | Parent session (the session's own id only), the grown-ups lock, 10 changes per 10 minutes, `validateBody`, a per-press `requestId`. The server prices every action from the catalogue |
| Parent screens | `src/app/(app)/parent/plan/` ("Your plan"), `AddChildBlocked.tsx` ("See plans"), dashboard "Your plan" row | Notebook look, tokens only. Story: `/dev/parents-story?view=plan-trial` (and `plan-free`, `plan-solo`, `plan-family-plus`, `plan-yearly`, `plan-downgrade`, `plan-cancelled`, `plan-past-due`, `plan-done`, `plan-soon`) |
| Add a child | `src/app/api/parent/children/route.ts` | With payments on, counts only active (not paused) children against the plan |

Not built in Phase 2 (decide or schedule):

- Practice and mock-test limits from entitlements (Free 20 questions a day, own grade and below, 1 mock test a
  month; a paused child cannot start practice) and the child's "resting" screen. Entitlements give the numbers;
  nothing enforces them yet (agent E of 7.2).
- "Choose who is active" for a parent whose family is over its cap (today: the most recently active stay).
- Link-time cap at `parent-link/complete` (a newly linked child over the cap is paused at the next load by the
  loader, which is the same outcome, but the parent sees no "waiting for a place" note at link time).
- Comp plans (section 5.7) and the admin route; the test checkout's "fail the next renewal" and "jump to renewal"
  buttons (the state machine already handles `renewal.paid` and `renewal.failed`).
- `GET /api/parent/allowances` and the child's "chats left today" line (section 4.4).
- Monthly-to-yearly switching (a change keeps the billing period).
- `PLANS_ENFORCED` as a second switch: not added; `PAYMENTS_PROVIDER` remains the one switch.
- Home narration (`src/lib/brain/recompute.ts`, out of scope for this branch) still uses the in-memory helper count,
  so it does not draw on the helpers' monthly allowance. It only runs when `AI_SURFACE_ENABLED` is on (off).
