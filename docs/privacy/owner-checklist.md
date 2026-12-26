# MathSpark: decisions and facts the owner must supply

Status: December 2026. Companion to `data-inventory.md`, `gap-analysis.md`, `design.md` and the two drafts.
Nothing here is legal advice. Items marked **(lawyer)** should be decided with a qualified Indian lawyer.
A recommendation is given where one helps; the decision is yours.

## A. Facts only you can provide

| # | Fact | Why it is needed | Where it goes |
|---|---|---|---|
| 1 | Legal entity that runs MathSpark (name, registered address, registration number) | The notice and terms must name the data fiduciary | Notice s.1, terms s.1 |
| 2 | Grievance officer and privacy contact (name or role, email, postal address, phone if any) | Required contact point; complaints route | Notice s.1 and s.11, app footer |
| 3 | Neon project: region, plan, point-in-time-restore window, who has console access, 2FA on? | Notice (where data is, backup deletion time); encryption plan step E6; access control | Notice s.6 to s.8; design 3b, 3e |
| 4 | Vercel: plan, log retention, team members, 2FA on? Is HSTS sent on the custom domain? | Log retention; access control | Notice s.3; design 3b, 3e |
| 5 | Does the GitHub secret `DATABASE_URL` (used by the E2E workflow) point at production? Does the Vercel Preview environment? | If yes, test runs and preview builds touch real children's data and preview builds can change the production schema | design 3e, 3f migration order step 2 |
| 6 | Has `/api/seed-test` ever run on production? | Its test parents include 5 addresses on gmail.com, outlook.com, yahoo.com and hotmail.com with a shared known password | gap G14; design 3e item 6 |
| 7 | Which AI and voice switches are on in production: `SARVAM_STT_ENABLED`, `SARVAM_API_KEY` set, `AI_SOLVE_ENABLED`, `AI_SURFACE_ENABLED`, `AI_BOARD_COACH` | The notice must describe what is actually live | Notice s.4, s.5 |
| 8 | Is the weekly report scheduled anywhere (there is no `crons` entry in `vercel.json`)? | Notice wording on emails | Notice s.4 |
| 9 | Anthropic: account type, accepted DPA, current API data retention, zero-data-retention option, confirmation that API data is not used for training; any terms on products used by minors | Processor contract; notice | Notice s.5; gap G9, G19 |
| 10 | Sarvam AI: legal entity, DPA, data location, retention of audio and text, training use | Children's voice recordings | Notice s.5; design 3d |
| 11 | Resend: legal entity, sending region, how long sent emails and logs are kept, DPA | Notice; transfers | Notice s.5, s.6 |
| 12 | Vercel and Neon DPAs accepted | Processor contracts | gap G19 |
| 13 | Ownership of the domain `mathspark.app` (sender address) and the production domain | Emails and links must come from a domain you control | gap G20 |
| 14 | Are there any real users today, and roughly how many children and parents? | Sizes the existing-account migration and any re-consent effort | design 3a "Existing accounts" |

## B. Decisions

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 15 | **Engage a lawyer** to review the drafts and answer the legal questions below **(lawyer)** | Yes / not yet | Yes, before go-live. Hand them `gap-analysis.md` first |
| 16 | Is performance tracking in an adaptive-learning app "tracking or behavioural monitoring" of children under DPDP s.9(3), and does any exemption in the Rules apply? **(lawyer)** | Opinion needed | Get it in writing before go-live; it affects the core product |
| 17 | Adult check for parental consent **(lawyer)** | A: verified email + declaration; B: A + small Razorpay authorisation; C: A + DigiLocker age token | Build A; ask the lawyer whether A is enough; keep B/C ready |
| 18 | May a child practise before the parent consents (Flow 2 "pending" mode)? **(lawyer)** | Yes, limited, for up to 7 days / No, nothing until consent | Limited mode for 7 days if the lawyer agrees; otherwise no |
| 19 | Keep the public leaderboard showing children's first names? | Keep as is / off by default and nicknames only / remove leaderboards | Off by default (parent turns it on), generated nicknames only, profile behind login |
| 20 | Retention periods | See design 3c | Chat 90 days; homework solve logs 30 days; inactive accounts 12 months + 30 days notice; pending accounts 7 days; erasure grace 30 days; consent records account life + 3 years; invoices per your CA |
| 21 | Existing children without consent | Grace before lock / before delete | Lock after 30 days, delete after 90 days, with emails before each |
| 22 | Send the child's name to AI providers? | Keep (warmer) / remove (less data) | Remove; show the name in the app instead |
| 23 | Keep Sarvam speech-to-text, and the browser speech fallback (Google/Apple)? | Both / Sarvam only / neither | Sarvam only, behind the voice consent, once its terms are confirmed; no browser fallback without consent |
| 24 | Vercel Analytics | Keep everywhere / marketing pages only / remove | Marketing pages only until the lawyer clears it |
| 25 | Encrypt chat messages in the database as well as contact details? | Yes / no | Yes, after the retention limit is in place |
| 26 | Child login on a new device: add an emailed "device sign-in code" to stop the parent-email lookup listing children's names? | Yes / no | Yes, in phase 4 |
| 27 | Approve the combined schema change in `design.md` 3f | Approve / change / defer | Approve after items 5 and the duplicate-order check pass |
| 28 | Approve scheduling the nightly purge job (`vercel.json` `crons` entry or a GitHub Actions schedule) | Approve / defer | Approve with phase 4 |
| 29 | Approve separate Neon branches for Preview and CI (config change) | Approve / defer | Approve in phase 0 |
| 30 | Name the breach-response owner and a deputy | Names | Owner + one technical deputy |
| 31 | Who gets production data access (Neon, Vercel, GitHub admin) | Names | Owner + at most one engineer, 2FA, reviewed quarterly |
| 32 | Notice version naming and the date the notice goes live | e.g. `2027-01` | Tie it to the release that ships consent |

## C. Other items noticed in passing (for the lawyer)

- The marketing page shows parent testimonials attributed to cities ("Parent, Mumbai" and so on). Their source
  should be documented, or they should be removed, before launch (consumer protection, not privacy).
- Rights in previous-year exam papers and textbook-derived questions in the question bank (terms s.6).
- If payments are switched on: refund policy, GST, invoice retention period, and Razorpay's terms.
- Timing: the author understands most DPDP Rules obligations start around May 2027 (18 months after the Rules
  were notified in November 2025). The lawyer should confirm the exact dates.

## D. What is ready for the lawyer

1. `data-inventory.md`: what is collected, why, where it goes.
2. `gap-analysis.md`: today's gaps, by severity.
3. `design.md`: the proposed fixes, including the consent flow and retention schedule.
4. `privacy-notice-DRAFT.md` and `terms-DRAFT.md`: plain-language drafts with [placeholders].
