# MathSpark: target design for children's data protection and consent

Status: proposal for the owner's approval, December 2026. Based on the code at commit `ea2e072`,
`data-inventory.md` and `gap-analysis.md`.

This is an engineering design, not legal advice. The consent method, retention periods and wording must be
confirmed by a qualified Indian lawyer before go-live. Nothing in this document claims that MathSpark is
compliant with the DPDP Act or Rules.

## 1. Constraints this design respects

- **No new dependencies.** Encryption uses Node's built-in `crypto` (AES-256-GCM, HMAC-SHA256). Email uses the
  existing `resend` package. Tokens use `crypto.randomBytes`.
- **No local Node.** Every step is shipped by `git push`; tests run in CI (Vitest) and by hand on a preview.
- **The build runs `prisma db push --accept-data-loss`** (`vercel.json`). Any schema change reaches the database
  that the deploying environment points at, and destructive diffs (dropped columns) run without a prompt.
  Therefore: every schema change in this design is **additive or loosening only** (new tables, new nullable
  columns, required to optional, a new unique index on a column checked first). Dropping the old plain-text
  columns is a separate, later change that needs its own approval (section 3f, step S4).
- **Schema changes need the owner's approval.** All of them are collected into one proposal in section 3f.
- Child-facing words follow the repo tone rules (never "wrong", "incorrect", "failed", "error").

## 2. Summary of the target state

1. A parent proves control of their email and gives recorded, versioned, granular consent before a child's
   account is active. The same step creates or signs in a parent account and links the child, so `/start`
   children are no longer orphaned.
2. Parent email and name are encrypted in the application (AES-256-GCM) and looked up through a keyed hash
   (HMAC "blind index"). Keys live only in Vercel environment variables, are versioned and can be rotated.
3. Every kind of data has a retention period; a nightly job purges what has expired. Parents can export and
   erase a child's data; erasure becomes a hard delete after a 30-day grace period.
4. Less is collected and less is sent: no names to AI providers, no parent phone, no city, AI and voice and
   leaderboards behind separate consent.
5. Sessions can be revoked (a version number in each token). Production data is reachable only by named
   people, through logged routes, with secrets in headers.

---

## 3a. Verified parent email and verifiable parental consent

### Consent scopes

Consent is asked per purpose so a parent can say yes to learning and no to extras. Stored as a JSON array of
scope ids (repo convention: JSON in a `String` column).

| Scope id | What it allows | Required? | Default on the consent screen |
|---|---|---|---|
| `core` | Account, practice, progress, mastery, lessons, flashcards, mock tests | Yes (the service cannot run without it) | On, cannot be unticked |
| `ai_tutor` | Sparky chat (including photos of working), board coach, AI narratives, homework solve; data sent to Anthropic | No | Off |
| `voice` | Speech-to-text and text-to-speech; voice recordings sent to Sarvam | No | Off |
| `leaderboard` | Showing the child's nickname, XP and awards to other children; public profile | No | Off |
| `email_reports` | Weekly and on-demand progress emails, achievement emails to the verified parent | No | On (parent can untick) |

A route that needs a scope calls one helper (section 3e explains the shared read):
`requireScope(studentId, 'ai_tutor')` returns false when the scope is missing, and the route answers as it does
today when a feature is switched off (for example the chat answers 403 with a friendly "Ask a grown-up to turn on
Sparky in the parent page"). Without `voice`, the app must also not use the browser's own speech recognition
(it sends audio to Google or Apple), so the listen button is hidden.

### The adult check (decision for owner and lawyer)

Rule 10, as the author reads it, asks for due diligence that the person consenting is an identifiable adult.
Three levels, recorded in `ParentalConsent.method` so a stronger level can be added later without re-designing:

| Level | How | Strength | Effort |
|---|---|---|---|
| A (baseline, build first) | Verified email (code or link) + parent account with password + a ticked declaration "I am 18 or older and I am this child's parent or legal guardian" | Proves control of the email, not age | Small; no new provider |
| B | Level A + a small card or UPI authorisation through Razorpay in the parent's name (refunded) | Indirect age signal (bank KYC) | Medium; Razorpay is already integrated but switched off |
| C | Level A + an age token from DigiLocker or another provider the government authorises | What the Rules' illustrations describe | Highest; needs a provider agreement |

**Recommendation:** build Level A now, ask the lawyer whether it is enough for launch, and keep the record
format ready for B or C.

### Flow 1: a child signs up at `/start` with a parent present (primary)

The diagnostic quiz stays before sign-up (it stores nothing about the child). The sign-up screen changes:

1. **S1 "Save your results!"** First name and 4-digit PIN, as today. Button "Next: ask a grown-up".
2. **S2 "Grown-up time"** (written to the parent): "MathSpark needs a parent or guardian to set this up."
   Parent's email field. Button "Send me a code". Link "My grown-up is not here" (Flow 2).
   Server: `POST /api/consent/start` creates the child in `consentStatus = 'pending'` (name, PIN hash, grade,
   encrypted parent email + blind index), creates a `VerificationToken` (purpose `child_consent`, 6-digit code,
   15 minutes, 5 tries) and emails the code. No child session yet.
3. **S3 "Check your email"**: 6-digit code input; "Send again" (limited to 3 per hour per email and per IP).
   Server: `POST /api/consent/verify-code` checks the code (timing-safe, attempt counter).
4. **S4 "What MathSpark does with [child]'s data"**: the short notice (from `privacy-notice-DRAFT.md`), a link to
   the full notice, the scope checkboxes above, the adult declaration checkbox. Button "I agree" (disabled until
   the declaration is ticked).
5. **S5 "Create your parent account"**: parent name and password (email already verified, shown read-only). If a
   parent account already exists for this email (blind-index match), this becomes "Sign in" instead.
   Server: `POST /api/consent/grant` creates or signs in the `Parent`, sets `emailVerifiedAt`, links
   `Student.parentId`, writes the `ParentalConsent` row, sets `consentStatus = 'granted'` and `consentScopes`,
   then issues the child session (the parent is now the owning parent, so the existing parent-owner path in
   `/api/student/session` can be reused).
6. **S6 "All set!"**: back to the child ("You're in! Let's go"), and the parent gets a confirmation email with a
   link to the parent dashboard and to withdraw consent.

### Flow 2: the parent is not present (link)

At S2 the child taps "My grown-up is not here", and the parent's email is entered by whoever is there.

- The app emails a **consent link** (`/consent/[token]`, 32 random bytes, valid 72 hours, single use).
- The child account is `pending`. **Recommended pending rules** (lawyer to confirm a pre-consent window is
  acceptable; if not, Flow 2 must stop at "ask your grown-up to open the email" with no practice at all):
  practice and lessons only; nothing sent to AI providers, Sarvam or the browser speech service; not on any
  leaderboard; no emails except the consent email and one reminder after 48 hours; all data hard-deleted after
  **7 days** if consent never arrives.
- The link opens S4 and S5 above on the parent's own device. On grant, the child's next request sees
  `consentStatus = 'granted'` and the restrictions lift.

### Flow 3: a parent registers first

`/auth/register` sends a 6-digit code to the email before the account is usable (`emailVerifiedAt`). Adding a
child from the dashboard shows S4 (notice, scopes, declaration) for that child and writes a `ParentalConsent` row
with method `parent_dashboard`. Children added here get a PIN at creation (today they have none until set).

### Existing accounts (before this ships)

On the day this ships every existing child has `consentStatus = 'none'` (the schema default).

| Group (from the database) | What happens |
|---|---|
| Child with `parentId` (added by a parent) | Next time the parent signs in: verify email by code (if not verified), then S4 for each child. Until then the child keeps `core` only (AI, voice, leaderboard off). |
| Child from `/start` with a `parentEmail` and no `parentId` | Next time the child opens the app: a friendly screen "Ask a grown-up to check their email" and the consent link goes to the stored email (this is also the **claim**: S5 creates the parent account and links the child). Pending rules apply. |
| Any child still not consented **30 days** after launch | Account locked (sign-in shows the same friendly screen); parent can still claim. |
| Any child still not consented **90 days** after launch | Hard-deleted by the purge job, after one last email. |
| Children already soft-deleted | Purged by the first run of the purge job (section 3c). |
| Test accounts | Deleted before launch (section 3e). |

Numbers in bold are owner decisions (see `owner-checklist.md`).

### How this fixes the orphan and lockout problem

After the claim, every child has a `parentId`. A forgotten PIN is reset by the parent in the dashboard (the
existing `PATCH /api/parent/children/[childId]`). The parent can see progress, change scopes, export and erase.

### Tokens and codes

| | Link token | Code |
|---|---|---|
| Value | 32 bytes from `crypto.randomBytes`, base64url | 6 digits from `crypto.randomInt(0, 1000000)`, zero-padded |
| Stored | `sha256(token)` in `VerificationToken.tokenHash` | `HMAC-SHA256(PII_INDEX_KEY, code + ":" + tokenRowId)` in `tokenHash` |
| Lifetime | 72 hours | 15 minutes |
| Use | Single use (`usedAt`) | Single use; 5 wrong tries then dead (`attempts`) |
| Lookup | by `tokenHash` | latest unused row for (`emailHash`, `purpose`, `studentId`), then timing-safe compare |
| Rate limits | 3 sends per hour per email hash and per IP | same |

Emails contain only the link or code, the child's first name, and the service name. Expired and used tokens are
purged nightly.

### What is recorded for each consent (`ParentalConsent`)

- `studentId`, `parentId` (both become null if the child or parent is later erased, so the evidence survives
  without identity; see 3c).
- `parentEmailHash`: blind index of the verified email (never the plain address).
- `noticeVersion`: the version string of the notice shown (for example `2027-01`), kept in
  `src/lib/privacy/notice.ts` beside the published notice text.
- `scopes`: JSON array of scope ids granted.
- `method`: `email_code`, `email_link`, `parent_dashboard`, later `razorpay_auth` or `digilocker`.
- `adultDeclared`: true when the declaration was ticked.
- `grantedAt`, `withdrawnAt`, `supersededAt` (a scope change or a new notice version writes a new row and marks
  the old one superseded).
- `userAgent` (first 200 characters) as evidence. No IP address is stored (minimisation); the lawyer may ask for
  one, in which case store only an HMAC of it.

### Changing the parent email, withdrawing consent, new notice versions

- The child can no longer change the parent email (`PATCH /api/student` drops `parentEmail` and
  `parentWhatsApp`). The parent changes their own email from the dashboard: code sent to the new address, then a
  notice to the old address.
- Withdrawing a scope is one tap in the dashboard and takes effect on the next request. Withdrawing `core` is
  the same as asking for erasure (3c).
- A material change to the notice bumps `NOTICE_VERSION`; parents see a banner and re-confirm. Children keep
  working meanwhile on their existing scopes.

### Child login on a new device

Today `/api/student/lookup?email=` lists children's names to anyone who types a parent email. After this
change: only children with `consentStatus = 'granted'` are listed, found by blind index. **Recommended
improvement (phase 4):** a "device sign-in code" emailed to the parent before the child list is shown, which
removes the enumeration entirely. Owner decision (it adds one step for families).

---

## 3b. Encryption

### What the platforms provide (from their public documentation; confirm in the account)

| Layer | Neon | Vercel |
|---|---|---|
| In transit | Connections require TLS (`sslmode=require` in the connection string). **Confirm** the production `DATABASE_URL` has it and uses the pooled host. | HTTPS with TLS for every deployment and custom domain, certificates managed automatically. **Confirm** HSTS is sent on the custom domain (add the header in `next.config.mjs` if not). |
| At rest | Neon states that stored data (and the object storage behind it) is encrypted at rest, AES-256. **Confirm** for the project's region and plan. | Environment variables are encrypted at rest; "Sensitive" variables cannot be read back after creation. **Confirm** the keys below are created as Sensitive, Production only. |
| Backups / history | Point-in-time restore keeps changes for a window that depends on the plan. Deleted or plain-text data remains in that history until the window passes. **Confirm** the window. | Function logs kept for a plan-dependent period. **Confirm.** |
| Access | Console users, roles, IP allow list and private networking on higher plans. **Confirm** who has access and that 2FA is on. | Team members and roles, deployment protection for previews. **Confirm.** |

### What application-level encryption adds, and what it does not

It protects against: a leaked database dump or backup, a leaked connection string used from outside, anyone
with Neon console access reading contact details, SQL-injection style reads, and copies of production data in
CI or previews. It does **not** protect against a compromise of the running app or of the Vercel environment
(the keys are there). It is one layer, beside access control (3e).

### Fields

| Field | Treatment | Phase |
|---|---|---|
| `Parent.email` | Encrypted (`emailEnc`) + blind index (`emailHash`, unique) | 2 |
| `Parent.name` | Encrypted (`nameEnc`) | 2 |
| `Student.parentEmail` | Encrypted (`parentEmailEnc`) + blind index (`parentEmailHash`, indexed, not unique: siblings share it) | 2 |
| `Parent.phone`, `Student.parentWhatsApp`, `Student.city` | **Stop collecting** and clear (3d); no encrypted column needed | 2 |
| `ChatMessage.content` | Optional: encrypt in place with the same format (no schema change; the `v1:` prefix tells old rows from new). Read in only two places (`/api/chat`, `/api/chat/history`). Recommended once retention (3c) is in | 3 |
| `Student.name` (child's first name) | Not encrypted in this plan: it is shown on many screens and, if leaderboards keep it, sorted and displayed for other children. Revisit if leaderboards move to generated nicknames (3d) | later, owner decision |
| `Student.pinHash` | Add a server-side **pepper**: store `bcrypt(HMAC(PIN_PEPPER, pin))` with a `p1$` prefix, re-hashed on the next successful login. A leaked database alone then cannot crack 4-digit PINs | 3 |

### Format and algorithm

- Cipher: AES-256-GCM, 12-byte random IV per value, 16-byte auth tag.
- Associated data (AAD): `"<Model>.<field>"`, for example `"Parent.email"`, so a value cannot be moved to
  another column and still decrypt.
- Stored string: `v1:<iv b64url>:<tag b64url>:<ciphertext b64url>` where `v1` is the key version.
- Blind index: `h1:<hex of HMAC-SHA256(indexKey, normalise(value))>`, `normalise` = `trim()` then
  `toLowerCase()` (matches today's handling; today's lookup is case-insensitive).
- Separate keys for encryption and for the blind index, so leaking one does not give the other.

### Keys (all Vercel environment variables, Production only, type Sensitive)

| Variable | Content |
|---|---|
| `PII_ENC_KEYS` | Comma-separated `version:base64key` pairs, each key 32 random bytes, e.g. `v1:AbC...=` |
| `PII_ENC_ACTIVE` | The version used for new writes, e.g. `v1` |
| `PII_INDEX_KEYS` | Same format for HMAC keys, e.g. `h1:XyZ...=` |
| `PII_INDEX_ACTIVE` | e.g. `h1` |
| `PIN_PEPPER` | 32 random bytes, base64 |

Generate each value with Python on the owner's machine (never commit, never paste into chat or tickets):
`python -c "import secrets,base64;print(base64.b64encode(secrets.token_bytes(32)).decode())"`.
Keep an offline copy in a password manager: **losing the encryption key loses the data**. Preview and
development use different keys and a different database.

### Module sketch (`src/lib/privacy/fieldCrypto.ts`, server only)

Written for the repo's ES5 target (no `for...of` over Maps, no regex flags beyond `g`/`i`). A draft for the
implementer; it must be reviewed and unit-tested.

```ts
import crypto from 'crypto';

type KeyRing = { active: string; keys: Record<string, Buffer> };

function readRing(listVar: string, activeVar: string): KeyRing {
  const raw = process.env[listVar] || '';
  const active = process.env[activeVar] || '';
  const keys: Record<string, Buffer> = {};
  const parts = raw.split(',');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim();
    const at = p.indexOf(':');
    if (at <= 0) continue;
    const key = Buffer.from(p.slice(at + 1), 'base64');
    if (key.length !== 32) throw new Error(listVar + ': every key must be 32 bytes');
    keys[p.slice(0, at)] = key;
  }
  if (!active || !keys[active]) throw new Error(activeVar + ' is not set or not in ' + listVar);
  return { active, keys };
}

const b64u = (b: Buffer) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function encryptField(plain: string, aad: string): string {
  const ring = readRing('PII_ENC_KEYS', 'PII_ENC_ACTIVE');
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', ring.keys[ring.active], iv);
  c.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [ring.active, b64u(iv), b64u(c.getAuthTag()), b64u(ct)].join(':');
}

export function decryptField(stored: string, aad: string): string {
  const parts = stored.split(':');
  if (parts.length !== 4) throw new Error('Not an encrypted value');
  const ring = readRing('PII_ENC_KEYS', 'PII_ENC_ACTIVE');
  const key = ring.keys[parts[0]];
  if (!key) throw new Error('Unknown key version ' + parts[0]);
  const d = crypto.createDecipheriv('aes-256-gcm', key, unb64u(parts[1]));
  d.setAAD(Buffer.from(aad, 'utf8'));
  d.setAuthTag(unb64u(parts[2]));
  return Buffer.concat([d.update(unb64u(parts[3])), d.final()]).toString('utf8');
}

/** Hash for the active index key: write this. */
export function blindIndex(value: string): string {
  const ring = readRing('PII_INDEX_KEYS', 'PII_INDEX_ACTIVE');
  return ring.active + ':' + crypto.createHmac('sha256', ring.keys[ring.active]).update(value).digest('hex');
}

/** Hashes under every index key: look up with `{ in: blindIndexCandidates(x) }` during a rotation. */
export function blindIndexCandidates(value: string): string[] {
  const ring = readRing('PII_INDEX_KEYS', 'PII_INDEX_ACTIVE');
  const out: string[] = [];
  const versions = Object.keys(ring.keys);
  for (let i = 0; i < versions.length; i++) {
    out.push(versions[i] + ':' + crypto.createHmac('sha256', ring.keys[versions[i]]).update(value).digest('hex'));
  }
  return out;
}
```

Notes for the implementer: key parsing should be cached per process; never log values or keys; decryption
failure must surface (logged by field name and row id only), not fall back to plain text silently. Unit tests:
round trip, wrong AAD fails, tampered tag fails, unknown version fails, two encryptions of the same value differ,
blind index is stable and case-insensitive.

### Code that touches these fields (from a search at `ea2e072`)

`src/lib/auth.ts` (authorize: look up by `emailHash`), `api/auth/register`, `api/auth/forgot-password`,
`api/student/lookup`, `api/students` (POST), `api/student` (PATCH), `api/profile` (GET, if it returns contact
fields), `api/reports/send`, `api/reports/weekly` (query on `parentEmailHash`/consent instead of
`parentEmail: { not: null }`), `api/share/email`, `api/mock-tests/[testId]/submit` (selects `parentEmail` but does
not use it: remove), `api/seed-test`, `app/(app)/dev/page.tsx`, and the client pages that read
`mathspark_parent_email` from localStorage (`practice/[topicId]`, `test/[testId]/results`, `profile`,
`ShareSheet`). NextAuth's own session cookie is already an encrypted JWT (JWE) in next-auth v4.

### Migration plan that keeps login working throughout

| Step | What ships | Login works because | Check before moving on | Roll back by |
|---|---|---|---|---|
| E0 | Keys created in Vercel (Production, Sensitive); Neon branch snapshot of production taken | nothing changed | keys present (a health check that only reports "keys loaded: yes/no") | n/a |
| E1 | Schema change (section 3f) + code that **dual-writes**: every write sets the plain column *and* `...Enc` + `...Hash`. Reads still use plain columns. Lookups try `emailHash in candidates` OR plain `email` | plain columns still used | new sign-ups have both; `SELECT count(*) FROM "Parent" WHERE "emailHash" IS NULL` falls only with backfill | revert code; new columns are harmless |
| E2 | Backfill job `POST /api/admin/privacy/backfill` (header secret, batches of 200, idempotent, resumable) for `Parent` and `Student` | plain columns still used | counts of rows with plain value and null hash = 0 for both tables | re-run; nothing is lost |
| E3 | Code reads from `...Enc` (decrypt) and looks up **only** by hash; still writes plain as a safety net. A verify job decrypts every row and compares with plain | hashes cover every row (E2) | verify job reports 0 mismatches; run for 7 days in production | revert to E1 code |
| E4 | Code stops writing plain columns (they are nullable after 3f) | reads and lookups no longer need them | new rows have null plain columns | revert to E3 code (backfill plain from enc if needed) |
| E5 | Scrub job sets plain `email`, `name`, `phone`, `parentEmail`, `parentWhatsApp`, `city` to NULL | same | counts of non-null plain values = 0 | restore from the E0 snapshot (owner decision) |
| E6 | Later, separately approved: remove the plain columns from the schema | same | Neon history window has passed since E5 (plain text gone from restore history) | n/a |

### Key rotation

- **Encryption key** (yearly, or at once if exposure is suspected): add `v2` to `PII_ENC_KEYS`, set
  `PII_ENC_ACTIVE=v2`, redeploy; run `POST /api/admin/privacy/reencrypt` (decrypts with whatever version the
  value names, re-encrypts with `v2`); when `SELECT count(*) ... WHERE "emailEnc" LIKE 'v1:%'` is 0 for every
  encrypted column, remove `v1`.
- **Index key**: add `h2` and set it active; lookups use `blindIndexCandidates` (both versions); the re-encrypt
  job also recomputes hashes from the decrypted value; when no `h1:` hashes remain, remove `h1`.
- **Suspected compromise of a key**: rotate immediately as above, and treat it as a possible breach (3e).

---

## 3c. Retention and deletion

### Retention schedule (proposed; each period is an owner decision, lawyer to confirm)

| Data | Kept for | Then |
|---|---|---|
| Child account and learning records (`Student`, `Attempt`, `Progress`, `MockTest*`, `Lesson*`, `Flashcard*`, `StudentAnalytics`, `ContentView`, `RecommendationEvent`, `UsageLog`, leagues and awards) | While the account is active | Deleted with the account |
| Inactive child account (no attempt or chat for **12 months**) | | Parent emailed 30 days ahead; then account erased as below |
| Pending (unconsented) child account | **7 days** | Hard-deleted |
| `ChatMessage`, `ConversationSession` | **90 days** from the message | Deleted nightly |
| `AiSolveLog` (homework text) | **30 days** | Deleted nightly |
| `RecommendationEvent`, `ContentView`, `UsageLog` older than | **13 months** | Deleted nightly |
| `VerificationToken` | Until used or expired, plus 7 days | Deleted nightly |
| `Parent.resetToken` | 1 hour (as today) | Cleared nightly when expired |
| Soft-deleted child or parent (erasure requested) | **30-day** grace | Hard-deleted |
| `ParentalConsent` | Life of the account + **3 years** (evidence) | Deleted; already without identity after erasure |
| `Order` (invoices) | As tax law requires (**8 years** is a common figure; CA to confirm) | Deleted; no child identity is kept on it after erasure |
| Photos, pad images, voice recordings | Not stored by MathSpark | Processor retention per contract (3d) |
| Vercel logs | Plan default | Lawyer to advise whether Rule 8's one-year log requirement applies; if so, add a log drain with access control |
| Neon restore history | Plan window (e.g. 7 days) | Disclosed in the notice ("removed from backups within N days") |

### Parent-initiated export and erasure

- **Export**: `GET /api/parent/children/[childId]/export` (parent session, ownership check, rate-limited)
  returns a JSON file: profile, consent records, attempts, progress, mock tests, lessons, flashcards, chat
  messages, awards. Same for the parent's own data at `GET /api/parent/export`. This answers the right to a
  summary of data.
- **Erase a child**: dashboard "Delete [child]'s data" with typed confirmation. Server sets `deletedAt = now`,
  `purgeAfter = now + 30 days`, increments `sessionVersion` (signs the child out everywhere), removes the child
  from leaderboards at once, and emails the parent a confirmation with "undo" (valid during the grace period).
- **Erase the parent account**: same, for the parent and all their children.
- **Children without a parent account** cannot exist after 3a (every child is claimed or purged).

### The purge job

`GET /api/cron/purge` (Bearer `CRON_SECRET`, like `/api/cron/process-leagues`), nightly. Scheduling needs either
a `crons` entry in `vercel.json` or a GitHub Actions schedule; **both need owner approval** (config change).

For each child with `purgeAfter < now`, in one transaction:
1. `aiSolveLog.deleteMany({ where: { studentId } })` (no foreign key, so it is not cascaded).
2. `order.updateMany({ where: { studentId }, data: { studentId: null } })` (needs the schema change in 3f so the
   invoice survives without the child).
3. `parentalConsent.updateMany({ where: { studentId }, data: { studentId: null } })` (evidence kept, identity gone;
   also handled by `onDelete: SetNull`).
4. `student.delete({ where: { id } })`: cascades attempts, progress, chat, mock tests, flashcards, lessons,
   analytics, recommendation and content views, usage logs, league memberships and weekly awards.

For a parent with `purgeAfter < now`: purge their children as above; if the parent has orders, **scrub** the row
(email, name, phone, enc and hash columns to null, password hash to a random value, `deletedAt` kept) so invoices
keep a parent id but no identity; otherwise delete the row.

Plus the time-based deletions in the schedule above. The job logs only counts.

### Leaderboards and attempts after erasure

- During the grace period the child is hidden: the weekly league routes must add `deletedAt: null` to the
  member filter (they do not today; see `gap-analysis.md` G7).
- After the hard delete, the child's league membership and awards are gone; other children's ranks for past
  weeks may shift. That is accepted: no anonymised placeholder rows are kept.
- Attempts are deleted with the child. If question-difficulty statistics are ever needed, compute aggregates
  that carry no student id before deletion; nothing in the code needs this today.

### Processors

Anthropic and Sarvam delete inputs per their retention terms (3d); Resend keeps sent-email logs per its plan;
Vercel keeps logs per its plan. The notice lists these.

---

## 3d. Minimisation

| Stop or change | Where | Why |
|---|---|---|
| Stop sending the child's name to Anthropic. Replace with "the student" in prompts; for warmth, the UI adds the name on the client (greeting line) | `tutorPrompt.ts` (`buildTutorStudentPrompt`, and the "Use the child's name now and then" line), `reportNarrative.ts`, `ai/session-narrative`, `surface.ts` | The model does not need the name to teach |
| Send only what the chat needs: keep the practice record (topic, accuracy), drop nothing else needed. Lower `HISTORY_WINDOW` from 40 to about 20 messages | `api/chat/route.ts` | Less child text leaves the country per turn |
| Photos: before sending, tell the child on screen "Only send your working, not your face"; keep "photos are not stored" | Chat UI | Photos can show faces, names, school labels |
| Voice: keep "recordings are not stored"; confirm Sarvam does not keep or train on audio; if it does, keep STT off | `api/voice/stt` | Children's voices |
| Text-to-speech of personal lines: send lines without the name where possible | `serverVoice.ts` callers | Less personal text to Sarvam |
| Never put personal text in `GET /api/voice/say` (it is cached publicly). Add a server check that refuses text containing the signed-in child's name | `api/voice/say` | Defence in depth for an existing design rule |
| Stop asking for parent phone at registration | `auth/register` page and route | Never used |
| Stop storing `parentWhatsApp` on the server (keep it on the device only) | `api/student` PATCH, profile page | Only used in the browser |
| Remove `city` from the API | `api/student` PATCH, profile page | Not needed; the repo rules say location is not collected |
| Leaderboards: off by default (`leaderboard` scope), and replace free-text names with generated nicknames ("Clever Tiger 42") chosen from a fixed list; never show the first name. Owner decision | `getDisplayName`, leaderboard routes, `api/student` PATCH (`displayName`) | Children's names to other children |
| Public profile `GET /api/profile/[studentId]`: require a child session, and only for children in the same league | `api/profile/[studentId]` | Today anyone can read it |
| Vercel Analytics: remove from child pages (render `<Analytics />` only in the marketing layout), or add `beforeSend` that strips ids from URLs. Recommended: marketing pages only until the lawyer clears it | `src/app/layout.tsx` | Section 9(3) question |
| Remove the unused `parentEmail` select | `api/mock-tests/[testId]/submit` | Tidy |
| Processors: accept or sign DPAs; prefer zero-data-retention terms for Anthropic if offered; record each processor, region and retention in the notice | Owner | s.8(2) |

---

## 3e. Session revocation and access to production data

### Session revocation (token version)

- Schema: `Student.sessionVersion Int @default(0)`, `Parent.sessionVersion Int @default(0)`.
- Child token: `createStudentToken(studentId, sessionVersion)` adds `sv` to the JWT. `isActiveStudent`
  (`src/lib/studentAuth.ts`) already reads the child row (cached 60 s per instance); extend the select to
  `{ deletedAt, sessionVersion, consentStatus, consentScopes }` and reject when `payload.sv !== row.sessionVersion`.
  The same cached read gives `requireScope` its data, so consent checks add no query. Tokens without `sv`
  (issued before the change) are treated as `sv = 0`, so nobody is signed out by the deploy.
- Parent token: in the NextAuth `jwt` callback, store `sv` at sign-in; on later calls read the parent's
  `sessionVersion` and `deletedAt` (cache 60 s) and return an empty token when they differ, which signs the
  parent out.
- Increment `sessionVersion` on: password reset (parent), PIN reset by the parent (child), "sign out everywhere"
  buttons (both), erasure request, consent withdrawal of `core`, suspected compromise.
- Effect is within about a minute (the cache). Rotating `NEXTAUTH_SECRET` stays the emergency "sign out everyone".
- Also: `reset-password` should use the same password rules as `register`.

### Access to production data

1. **People**: list who has Neon console, Vercel team and GitHub admin access; 2FA on all three; remove anyone
   who does not need it. Review quarterly.
2. **Separate databases**: Vercel Preview and GitHub E2E must use a Neon branch made from a scrubbed copy, never
   the production `DATABASE_URL`. This also stops preview builds running `db push --accept-data-loss` on
   production (config change, owner approval).
3. **Admin routes**: move `?secret=` to an `Authorization: Bearer` header so secrets stop appearing in logs;
   split `SEED_SECRET` into one secret for read-only admin and one for destructive routes; disable
   `/api/admin/cleanup-users` and `/api/seed-test` in production (return 404 when `VERCEL_ENV === 'production'`).
4. **Admin audit log**: each admin route writes one line (route, time, row counts, never personal data). Until
   the lawyer advises on Rule 8's one-year log retention, a Vercel log drain or a small `AdminAudit` table
   (not in this proposal) can hold it.
5. **Neon roles**: the app connects with a role that cannot create roles or drop the database; a separate
   read-only role for any analysis; turn on IP allow list or private networking if the plan offers it.
6. **Test data**: rewrite `data/mathspark_test_seed.json` to use `example.com` or `mathspark.test` addresses only,
   no phone numbers, no plaintext passwords or PINs in the file (generate at seed time and print once), then delete
   the old test rows from production (by id prefix `parent_` / `student_`).
7. **Secrets**: none in the repo (none were found in this review); production keys only in Vercel as Sensitive.

### Breach runbook (one page; owner to adopt)

1. Contain: rotate the exposed secret or key, revoke sessions (`sessionVersion` or `NEXTAUTH_SECRET`), disable the
   affected route.
2. Record: what, when found, which data, how many children and parents (use the inventory).
3. Notify, as the author reads Rule 7: each affected parent without delay, in plain language (what happened, what
   it means, what we are doing, what they can do, contact); the Data Protection Board without delay, with a
   detailed report within 72 hours. Lawyer to confirm the exact duties and to draft the notice.
4. Review: root cause, fix, update this design.

Named owner and deputy for the runbook: see `owner-checklist.md`.

---

## 3f. Combined Prisma schema change proposal (needs owner approval)

One change, applied in one deploy, covering everything in this design that needs schema. It is additive or
loosening only, so `prisma db push --accept-data-loss` will not drop data. **Two checks must pass first** (see
"Migration order").

### Exact diff against `prisma/schema.prisma` at `ea2e072`

```diff
 model Parent {
   id               String    @id @default(cuid())
-  email            String    @unique
+  // Plain-text columns below are being retired (design.md 3b): nullable now, scrubbed at step E5,
+  // removed later in a separately approved change.
+  email            String?   @unique
+  emailEnc         String?             // AES-256-GCM, "v1:iv:tag:ct", AAD "Parent.email"
+  emailHash        String?   @unique   // HMAC blind index of the normalised email, "h1:<hex>"
+  emailVerifiedAt  DateTime?
   passwordHash     String
-  name             String
+  name             String?
+  nameEnc          String?             // AAD "Parent.name"
   phone            String?
   resetToken       String?
   resetTokenExpiry DateTime?
+  // Incremented to sign the parent out everywhere (design.md 3e).
+  sessionVersion   Int       @default(0)
   // Soft-delete marker. ...
   deletedAt        DateTime?
+  // When the purge job hard-deletes or scrubs this row (design.md 3c).
+  purgeAfter       DateTime?
   children         Student[]
   orders           Order[]
+  consents         ParentalConsent[]
   createdAt        DateTime  @default(now())
   updatedAt        DateTime  @updatedAt

   @@index([deletedAt])
+  @@index([purgeAfter])
 }

 model Student {
   ...
   parentEmail             String?                         // legacy — for weekly email reports
+  parentEmailEnc          String?                         // AAD "Student.parentEmail"
+  parentEmailHash         String?                         // blind index; siblings share it, so not unique
   lastReportSentAt        DateTime?
   ...
+  // ── Consent (design.md 3a) ──
+  consentStatus           String        @default("none")  // "none" | "pending" | "granted" | "withdrawn"
+  consentScopes           String        @default("[]")    // JSON: ["core","ai_tutor","voice","leaderboard","email_reports"]
+  consentGrantedAt        DateTime?
+  sessionVersion          Int           @default(0)
+  purgeAfter              DateTime?
   ...
   recommendationEvents    RecommendationEvent[]
   contentViews            ContentView[]
+  consents                ParentalConsent[]

   @@index([parentId])
   @@index([deletedAt])
+  @@index([parentEmailHash])
+  @@index([consentStatus, createdAt])
+  @@index([purgeAfter])
 }

 model Order {
   ...
-  studentId         String
-  student           Student      @relation(fields: [studentId], references: [id], onDelete: Cascade)
+  // Nullable so an invoice outlives an erased child (design.md 3c).
+  studentId         String?
+  student           Student?     @relation(fields: [studentId], references: [id], onDelete: SetNull)
   ...
-  razorpayOrderId   String?
+  razorpayOrderId   String?      @unique   // one order per Razorpay order; stops duplicate rows on a replayed verify
   ...
 }

+// ── Parental consent record (design.md 3a) ──────────────────────────────────
+// One row per grant. A change of scopes or a new notice version writes a new row
+// and sets supersededAt on the old one. Identity links are nulled on erasure so
+// the evidence can be kept without the person.
+
+model ParentalConsent {
+  id              String    @id @default(cuid())
+  studentId       String?
+  student         Student?  @relation(fields: [studentId], references: [id], onDelete: SetNull)
+  parentId        String?
+  parent          Parent?   @relation(fields: [parentId], references: [id], onDelete: SetNull)
+  parentEmailHash String              // blind index of the verified email; never the address
+  noticeVersion   String              // e.g. "2027-01"
+  scopes          String              // JSON array of scope ids
+  method          String              // "email_code" | "email_link" | "parent_dashboard" | "razorpay_auth" | "digilocker"
+  adultDeclared   Boolean   @default(false)
+  userAgent       String?             // first 200 characters, evidence only
+  grantedAt       DateTime  @default(now())
+  withdrawnAt     DateTime?
+  supersededAt    DateTime?
+
+  @@index([studentId])
+  @@index([parentId])
+  @@index([parentEmailHash])
+}
+
+// ── Email codes and links (design.md 3a) ────────────────────────────────────
+// Only hashes are stored. No relations, so erasing a person needs no cascade;
+// the purge job deletes expired rows.
+
+model VerificationToken {
+  id         String    @id @default(cuid())
+  purpose    String              // "parent_email" | "child_consent" | "email_change" | "device_signin"
+  tokenHash  String              // sha256(link token) or HMAC(code + ":" + id)
+  emailHash  String              // blind index of the address it was sent to
+  parentId   String?
+  studentId  String?
+  attempts   Int       @default(0)
+  expiresAt  DateTime
+  usedAt     DateTime?
+  createdAt  DateTime  @default(now())
+
+  @@index([tokenHash])
+  @@index([emailHash, purpose])
+  @@index([expiresAt])
+}
```

### Code that must ship in the same deploy (or the build fails the type check)

- `Parent.email` and `Parent.name` become `string | null`: `src/lib/auth.ts` (`authorize` returns `email`, `name`),
  `api/auth/forgot-password` (`parent.name` in the email), `api/auth/register` (response) need null handling.
- `Order.studentId` becomes `string | null`: check readers of `order.studentId` (`api/payment/*`, `api/seed-test`).
- New back-relations (`consents`) need no code.
- No existing behaviour changes in this deploy: dual-write (E1) can be in the same or the next deploy.

### Migration order

1. **Check for duplicate Razorpay order ids** (read-only SQL in the Neon console):
   `SELECT "razorpayOrderId", count(*) FROM "Order" WHERE "razorpayOrderId" IS NOT NULL GROUP BY 1 HAVING count(*) > 1;`
   If any rows come back, decide which to keep and fix them first, or the unique index fails and the build stops.
2. **Check that Preview and CI do not point at production** (`owner-checklist.md`). Otherwise the first preview
   build applies this schema to production before the code is merged.
3. **Take a Neon snapshot/branch** of production.
4. **Merge** the schema change with the null-handling code above. Vercel applies it on deploy. It adds two tables,
   nullable columns, defaults (`consentStatus = 'none'`, `consentScopes = '[]'`, `sessionVersion = 0` for every
   existing row), indexes, loosens three columns and changes one foreign key's delete rule.
5. **Verify** with read-only SQL: row counts unchanged in `Parent`, `Student`, `Order`; new columns present.
6. Then phases 1 to 5 below ship code only.
7. **Later, separately approved (S4)**: remove `Parent.email`, `Parent.name`, `Parent.phone`,
   `Student.parentEmail`, `Student.parentWhatsApp`, `Student.city` from the schema after step E5 and after the
   Neon history window has passed. This is the only destructive step.

### Optional (not in the proposal)

- A foreign key from `AiSolveLog.studentId` to `Student` with cascade: existing orphan rows (from past
  `cleanup-users` runs) would make it fail, so the purge job deletes these rows in code instead.
- An `AdminAudit` table, if the lawyer wants admin logs kept for a year in the database.

---

## 3g. Phased implementation checklist

Each phase is code only (after the schema change in phase 1) and each item lists how to test it. Unit tests go in
`src/lib/__tests__/` (Vitest runs in CI); route tests use the Prisma mock `src/lib/__mocks__/db.ts` (add methods
only). Manual tests run on a Vercel preview that uses a Neon branch, never production.

### Phase 0: before any code (owner, about a day)

- [ ] Answer `owner-checklist.md` (entity, grievance officer, retention numbers, leaderboard choice, adult check).
- [ ] Separate Neon branches for Preview and E2E; confirm production `DATABASE_URL` is only in Vercel Production.
- [ ] Delete test accounts on real email domains from production; confirm `/api/seed-test` will not run there.
- [ ] Review and accept DPAs with Vercel, Neon, Anthropic, Sarvam, Resend.
- [ ] Lawyer engaged with `gap-analysis.md` G3 (behavioural monitoring) as the first question.
- Test: read-only SQL shows no `parent_`/`student_` test ids with real domains; preview env var differs from production.

### Phase 1: quick fixes and the schema change

- [ ] Weekly league routes filter `deletedAt: null`. Test: unit test that a soft-deleted member is excluded.
- [ ] Remove `parentEmail`/`parentWhatsApp`/`city` from `PATCH /api/student`; remove parent phone from
  registration. Test: PATCH with `parentEmail` is ignored (or 400); register without phone works.
- [ ] Admin and seed routes accept the secret from an `Authorization` header (keep the query for one release, then
  remove); `cleanup-users` and `seed-test` return 404 in production. Test: route tests for header auth; manual
  call on preview.
- [ ] Vercel Analytics only on marketing pages. Test: a child page's HTML has no analytics script.
- [ ] Leaderboard default and public profile (if the owner chooses "off by default"): new children start hidden;
  `GET /api/profile/[studentId]` needs a child session. Test: route tests 401 without cookie.
- [ ] Apply the schema change (3f) with the null-handling code. Test: build passes; SQL counts unchanged.
- [ ] Publish `/privacy` and `/terms` from the lawyer-reviewed drafts; footer links point to them.

### Phase 2: encryption (E0 to E5)

- [ ] `src/lib/privacy/fieldCrypto.ts` + unit tests (round trip, tamper, AAD, versions, blind index).
- [ ] E1 dual-write in every route listed in 3b; lookups by hash or plain. Test: register, sign in, forgot
  password, child sign-up, child lookup, reports, all on preview; row has both forms.
- [ ] E2 backfill route + run on production; E3 read from enc, verify job 7 days; E4 stop plain writes; E5 scrub.
  Test at each step: sign-in and child lookup on production with a test account on a reserved domain; SQL counts.

### Phase 3: consent and claim

- [ ] `src/lib/privacy/notice.ts` (`NOTICE_VERSION`, scope list, short notice text).
- [ ] `VerificationToken` helpers (create, send, verify code, verify link) + unit tests (expiry, single use,
  attempt limit, timing-safe compare).
- [ ] `/api/consent/start`, `/api/consent/verify-code`, `/api/consent/grant`, `/consent/[token]` page, new `/start`
  screens S1 to S6 (48px buttons, `aria-label`s, child-safe wording). Test: E2E on preview for Flow 1 and Flow 2;
  unit tests for scope parsing.
- [ ] `requireScope` in the shared `isActiveStudent` read; gate chat, board coach, voice, AI routes, leaderboard
  inclusion, report emails. Test: route tests return the friendly 403 without the scope.
- [ ] Parent registration email code; dashboard consent screen for each child; scope toggles; withdraw.
- [ ] Existing-account handling (banner, claim email, 30-day lock, 90-day purge list). Test: preview with copies
  of each group.

### Phase 4: sessions, retention, deletion

- [ ] `sessionVersion` in child and parent tokens; increments on the listed events. Test: unit test that a token
  with an old `sv` is rejected; a token without `sv` is accepted while the row is 0.
- [ ] Export endpoints. Test: route tests for ownership; download contains each section.
- [ ] Erasure with grace and undo; purge cron route; retention deletions. Test: unit tests over the mock (order
  detached, AI solve logs deleted, consent kept without ids); dry-run mode that reports counts before the first
  real run.
- [ ] Cron scheduling (needs owner approval for `vercel.json` or a workflow).
- [ ] Optional: device sign-in code for child login.

### Phase 5: minimisation and hardening

- [ ] Remove names from AI prompts; shorter chat history window. Test: unit test that prompts contain no name.
- [ ] PIN pepper with re-hash on login. Test: unit tests for old and new hash formats.
- [ ] Chat message encryption in place (if chosen). Test: history route returns readable text for old and new rows.
- [ ] Generated nicknames for leaderboards (if chosen).
- [ ] Breach runbook adopted; access review done; admin audit lines in place.
- [ ] S4 schema clean-up (separate approval) after the Neon history window.
