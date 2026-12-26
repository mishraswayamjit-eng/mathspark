# MathSpark: data protection gap analysis

Status: working document, December 2026, based on the code at commit `ea2e072` and on `data-inventory.md`.

**Not legal advice.** This compares today's app with the DPDP Act 2023, the DPDP Rules 2025 as the author
understands them, and common good practice for children's apps. Every legal reference below is the author's
reading and must be checked by a qualified Indian lawyer. Nothing here says MathSpark is or will be compliant.

## How to read this

- **Severity**: **Critical** = do not go live without it (a likely breach of a core duty, or serious harm to a
  child). **High** = fix before go-live unless the lawyer agrees otherwise. **Medium** = fix soon after
  launch, or before scale. **Low** = good practice.
- **Fix** points to the section of `design.md` that describes it.

## Timing (to confirm with the lawyer)

The DPDP Rules were notified in November 2025. The author's understanding is that most obligations for data
fiduciaries (notice, consent, children, security, retention, breach notice, grievances) start 18 months later,
around **May 2027**. Building to the standard now avoids launching with children's data that later has to be
re-consented or deleted. Penalties in the Act's Schedule run up to Rs 250 crore for failing to protect data and
up to Rs 200 crore for breaching the duties towards children.

## What is already in good shape

Credit where due. These lower the risk and should be kept:

- Every child API route checks the signed session cookie (`getAuthenticatedStudentId`) and ownership; a PIN is
  mandatory before a child session is issued; the parent route checks `parentId` ownership.
- Password-reset tokens are stored only as SHA-256 hashes and expire in one hour; passwords use bcrypt cost 12.
- Cookies are httpOnly, SameSite=Strict and Secure in production.
- Photos, pencil-pad images and voice recordings are not stored by MathSpark; the board coach does not log the image.
- No advertising, no ad networks, no third-party trackers, no social login, no session replay.
- Sparky's prompt tells the model not to ask for personal details and to hand off to a trusted adult when a
  child seems unsafe; free-text display names are profanity-filtered; first names that are blocked words are not shown.
- Server logs were checked: no email addresses or names are written by `logError` calls.
- Logging out clears all `mathspark_*` data on the device.

## Gaps

### G1. No privacy notice, no terms, no consent screen (Critical)

- **Today**: the marketing footer links "Privacy" and "Terms" to `href="#"` (`src/app/(marketing)/page.tsx`
  lines 410-411). `/start`, `/auth/register` and the parent "add child" form show no notice and ask for no
  agreement.
- **Requirement**: DPDP s.5 and Rule 3 (a standalone, clear notice listing the data and purposes, how to withdraw
  consent, how to use rights and how to complain to the Data Protection Board); s.6 (consent must be free,
  specific, informed, unambiguous, with a clear affirmative action).
- **Fix**: publish `/privacy` and `/terms` from the drafts in this folder after legal review; version them; show
  them in the consent flow. `design.md` section 3a.

### G2. No verifiable parental consent; the parent email is typed by the child and never checked (Critical)

- **Today**: a child creates their own account at `/start` (first name, PIN, "a parent's email"). The email is
  only format-checked (`EMAIL_RE`) and saved. No email is sent to confirm it. A parent's own account email
  (`/auth/register`) is also never verified, and there is no check that the person is an adult.
- **Requirement**: DPDP s.9(1) needs verifiable consent of the parent before processing a child's data. Rule 10
  (as the author reads it) requires due diligence that the person giving consent is an identifiable adult, using
  details already held, or details or a virtual token from an authorised entity (for example DigiLocker).
- **Fix**: email verification plus a recorded parental consent before the account becomes active, with a stronger
  adult check as an owner/lawyer decision. `design.md` section 3a.

### G3. Possible "tracking or behavioural monitoring" of children (Critical, legal question)

- **Today**: the core of the product records every answer, time taken, hints, misconceptions, and builds mastery
  profiles, exam readiness, daily plans, streaks, XP, league ranks and AI narratives. Vercel Web Analytics runs on
  every child page.
- **Requirement**: DPDP s.9(3) prohibits tracking or behavioural monitoring of children and targeted advertising
  at them. The Rules list some exemptions by class of fiduciary and by purpose. Whether an adaptive-learning app's
  performance tracking falls inside the prohibition, or inside an exemption, is not clear from the text.
- **Fix**: get a written legal opinion before go-live; meanwhile limit processing to what the learning needs,
  turn off analytics on child pages, and keep leagues and AI features behind separate, optional consent.
  `design.md` sections 3a (consent scopes) and 3d.

### G4. No record of consent (Critical)

- **Today**: there is no consent field or table. Nothing records who agreed, to what, when, or to which notice.
- **Requirement**: the fiduciary must be able to show consent was given (s.6(10) puts the burden of proof on the
  fiduciary).
- **Fix**: a `ParentalConsent` table with notice version, scopes, method and timestamps. `design.md` 3a and 3f.

### G5. The unverified parent email is used as a destination for the child's data (High)

- **Today**: weekly reports (`/api/reports/weekly`), on-demand reports (`/api/reports/send`) and achievement
  emails (`/api/share/email`) send the child's first name, grade, accuracy, streak, strongest and weakest topics to
  `Student.parentEmail`. The child can change that address at any time in profile settings
  (`PATCH /api/student`), with no confirmation. The child login lookup (`GET /api/student/lookup?email=`)
  returns the id and first name of every child under an email to anyone who types it (rate-limited to 10 per hour
  per IP; this was accepted as a known risk earlier).
- **Requirement**: security safeguards (s.8(5)); purpose limitation; a child's data must not go to strangers.
- **Fix**: send nothing to an email until it is verified; changing it needs the parent to confirm from the old
  address (or the parent account); hide lookups of unverified emails. `design.md` 3a.

### G6. Children who signed up at `/start` have no parent account (High)

- **Today**: the `/start` flow never creates or links a `Parent`. Such a child's parent cannot see the child,
  reset a forgotten PIN (`PATCH /api/parent/children/[childId]` only works for linked children), withdraw
  consent or delete the data. A forgotten PIN means the child is locked out for good (the student API offers no
  recovery; changing a PIN needs the current one).
- **Requirement**: the parent exercises the child's rights (s.2(j), ss.11-14); consent must be as easy to
  withdraw as to give (s.6(4)).
- **Fix**: the consent link doubles as a "claim" flow that creates or signs in a parent account and links the
  child. `design.md` 3a.

### G7. No real deletion, no export, no parent account deletion (High)

- **Today**: a parent can only soft-delete a linked child (`deletedAt`); all rows stay forever. There is no way
  for a parent to delete their own account, to export a child's data, or for a `/start` family to delete
  anything. `AiSolveLog` has no foreign key to `Student`, so even a hard delete would leave homework text behind.
  `Order` cascades from `Student`, so hard-deleting a child would also delete invoices that may need to be kept.
  The only hard delete in the code is `/api/admin/cleanup-users`, which wipes every non-test user at once.
  The weekly league routes (`/api/leaderboard`, `/api/leaderboard/last-week`) do not filter on `deletedAt`, so a
  child the parent has removed still appears to other children in this week's and last week's league (the
  all-time board and the public profile do filter it).
- **Requirement**: s.8(7) (erase when consent is withdrawn or the purpose is served), s.12 (correction and
  erasure on request), s.11 (summary of data on request).
- **Fix**: parent-initiated export and erasure with a grace period, hard purge job, invoice retention without the
  child's identity. `design.md` 3c and 3f.

### G8. No retention limits (High)

- **Today**: chat messages, attempts, mock tests, usage logs, recommendation events, content views, AI solve logs
  and soft-deleted accounts are kept forever. Expired password-reset hashes are never cleared.
- **Requirement**: s.8(7) and Rule 8 (erase when no longer needed; the Rules also set inactivity periods and a
  48-hour warning for certain large platforms, which may not apply here but are a useful benchmark). Rule 8 also
  asks that some logs be kept for at least one year, which pulls the other way.
- **Fix**: a retention schedule and a nightly purge job. `design.md` 3c.

### G9. Children's data sent to AI providers without notice or confirmed terms (High)

- **Today**: Anthropic receives the child's first name, grade and practice record on every chat turn, the last
  40 chat messages, photos of working (which may show a face, a school name or a notebook label), pencil-pad
  images, and the child's name in report and session narratives. Sarvam receives recordings of the child's voice
  and text with the child's name. When Sarvam listening is off, the browser's speech service (Google, Apple)
  receives the voice. None of this is disclosed. Contract terms (DPA, retention, no training) are not recorded
  in the repo.
- **Requirement**: notice must name the purposes (s.5); processors only under a valid contract (s.8(2)); duty
  not to harm the child (s.9(2)).
- **Fix**: disclose each processor; sign or accept DPAs; strip names from AI prompts; make AI tutor and voice
  optional consent scopes; prefer zero-retention options. `design.md` 3d.

### G10. Cross-border transfers (Medium)

- **Today**: servers in Singapore (`sin1`), database region unknown (probably Singapore), Anthropic and Resend in
  the United States, Vercel's CDN and analytics global.
- **Requirement**: DPDP s.16 allows transfers except to countries the government restricts by notification (the
  author knows of none so far); sector rules can be stricter. The notice should say where data goes.
- **Fix**: disclose in the notice; check for an India region for Neon, Vercel functions (`bom1`) and Resend;
  record transfers in the processor list. `design.md` 3b and 3d; `owner-checklist.md`.

### G11. Children's first names shown to other children by default; a public profile (High)

- **Today**: leaderboards are on by default (`hiddenFromLeaderboard` defaults to `false`). Without a display name,
  the child's first name is shown to up to 24 other children in the league and to every signed-in child on the
  all-time board. `GET /api/profile/[studentId]` is public, no login, and returns display name, XP, streak, award
  history and join date. Display names are free text (a child can type their full name).
- **Requirement**: s.9(2) (no processing likely to harm a child's well-being); the original MVP rule in the
  parent `CLAUDE.md` ("no social features, no profiles visible to others"); good practice is "private by
  default" for children.
- **Fix**: off by default, turned on only with parent consent; generated nicknames instead of names; profile
  endpoint behind login. Owner decision. `design.md` 3d.

### G12. Personal data stored in plain text (High)

- **Today**: parent email, parent name, child name, parent email on the child row, WhatsApp number and every chat
  message are plain text in Neon. Database-level encryption at rest is provided by Neon (to be confirmed in the
  account), but anyone with a database dump, a backup, a leaked connection string or console access reads
  everything.
- **Requirement**: s.8(5) and Rule 6 (reasonable security safeguards, which the Rule says include encryption,
  obfuscation, masking or virtual tokens, access control, and logs).
- **Fix**: application-level AES-256-GCM for contact details with an HMAC blind index for login lookups;
  optional for chat text. `design.md` 3b.

### G13. Sessions cannot be revoked (Medium)

- **Today**: the child cookie is a 30-day JWT; the parent session is a 7-day JWT. Logging out only deletes the
  cookie in that browser. A parent's password reset or PIN reset does not end other sessions. The only lever is
  soft-deleting the child or rotating `NEXTAUTH_SECRET` (which logs everyone out).
- **Requirement**: Rule 6 access control; good practice after a lost device or a reset.
- **Fix**: a `sessionVersion` counter in the token, checked on each request. `design.md` 3e.

### G14. Test accounts use real email domains and a shared known password (High until confirmed)

- **Today**: `data/mathspark_test_seed.json` has 10 test parents, 5 of them at gmail.com, outlook.com,
  yahoo.com and hotmail.com, with phone numbers, one shared password, and plaintext test PINs and passwords in the
  file. `/api/seed-test` writes them into whatever database it runs against. If it ran in production: anyone who
  reads the repo can sign in as those parents, and a password-reset request would email whoever owns those
  addresses.
- **Fix**: move all test data to reserved domains (`example.com`, `.test`), remove phone numbers, delete test rows
  from production, and block `/api/seed-test` in production. `design.md` 3e and phase 0.

### G15. Access to production data is too loose (High)

- **Today**: admin and seed routes (15 of them) accept `SEED_SECRET` in the URL query string, which ends up in
  Vercel request logs and browser history. One of them, `/api/admin/cleanup-users`, hard-deletes every
  non-test child and parent in one call. The E2E workflow runs with `secrets.DATABASE_URL`, which may be
  production. `vercel.json` runs `prisma db push --accept-data-loss` on every build, so a Preview build pointed
  at production can change the production schema and drop data. There is no audit log of admin actions.
- **Requirement**: Rule 6 (access control, logs, monitoring).
- **Fix**: secrets in a header, separate Neon branches for preview and CI, disable or double-gate destructive
  routes, an admin access log, 2FA everywhere. `design.md` 3e.

### G16. No grievance officer or contact point (High)

- **Today**: the app names no contact for privacy questions or complaints.
- **Requirement**: s.8(9) and s.8(10), Rule 9 (publish a contact) and the grievance rule (the author understands
  a maximum response time of 90 days).
- **Fix**: owner names a person and an address; shown in the notice and app. `owner-checklist.md`.

### G17. No breach response plan (Medium)

- **Today**: no plan, no named owner, logs kept only as long as the Vercel plan allows.
- **Requirement**: s.8(6) and Rule 7 (as the author reads it: tell each affected person without delay, tell the
  Board without delay, and send a detailed report within 72 hours).
- **Fix**: a one-page runbook. `design.md` 3e.

### G18. Collecting more than needed (Medium)

- Parent `phone` is asked for at registration and never used.
- `Student.city` is stored (settable only through the API) although the repo rules say location is not collected.
- `parentWhatsApp` is stored on the server but only used in the browser.
- Child's name sent to AI providers where a placeholder would do.
- **Fix**: `design.md` 3d.

### G19. No processor contracts on file (Medium)

- **Today**: nothing in the repo records DPAs with Vercel, Neon, Anthropic, Sarvam, Resend or Razorpay.
- **Requirement**: s.8(2) (processors only under a valid contract).
- **Fix**: `owner-checklist.md` items 9 to 13.

### G20. Smaller items (Low)

- The child PIN is 4 digits hashed with bcrypt; if the database leaked, each PIN falls in seconds. A server-side
  pepper (HMAC before bcrypt) would stop that. `design.md` 3b.
- The rate limiter is in memory per server instance (accepted risk "NF-5"), so the PIN-guessing limit is weaker
  than it looks across many instances.
- `Order.razorpayOrderId` is not unique, so a replayed verification can create duplicate orders (payments are
  off today). `design.md` 3f.
- `POST /api/auth/reset-password` accepts weaker passwords than registration (length only).
- The sender address `noreply@mathspark.app` and the fallback base URL `mathspark-five.vercel.app` should be
  confirmed as owned.

## Summary table

| # | Gap | Severity |
|---|---|---|
| G1 | No notice, terms or consent screen | Critical |
| G2 | No verifiable parental consent; parent email unverified | Critical |
| G3 | Possible tracking/behavioural monitoring of children (legal opinion needed) | Critical |
| G4 | No consent record | Critical |
| G5 | Unverified email receives child data; lookup by email | High |
| G6 | `/start` children not linked to a parent; forgotten PIN = lockout | High |
| G7 | Soft delete only; no export; no parent account deletion | High |
| G8 | No retention limits | High |
| G9 | Data to AI providers without notice or confirmed terms | High |
| G11 | Names on leaderboards by default; public profile | High |
| G12 | Plain-text personal data | High |
| G14 | Test accounts on real email domains | High (until confirmed) |
| G15 | Loose production access | High |
| G16 | No grievance contact | High |
| G10 | Cross-border transfers undisclosed | Medium |
| G13 | No session revocation | Medium |
| G17 | No breach plan | Medium |
| G18 | Over-collection | Medium |
| G19 | No processor contracts on file | Medium |
| G20 | PIN pepper, distributed rate limit, unique order id, reset-password rules | Low |
