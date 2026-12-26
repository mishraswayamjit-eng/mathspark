# DRAFT: MathSpark Privacy Notice for Parents

> **DRAFT FOR REVIEW BY A QUALIFIED LAWYER. NOT FOR PUBLICATION.**
> Written by an AI assistant from the facts in `data-inventory.md` and the target design in `design.md`. It is
> not legal advice and does not state or imply that MathSpark complies with the Digital Personal Data Protection
> Act 2023, the DPDP Rules 2025 or any other law. Everything in [square brackets] must be filled in or confirmed
> by the owner or the lawyer.
>
> **Write it for what is live.** This draft describes the app *after* the changes in `design.md` (parent consent,
> consent choices, retention periods, deletion, no names sent to AI). Before publishing, remove or change any
> sentence that is not yet true in production. Sentences that depend on a design item are marked {needs: ...}.

Version: [2027-01] · Last updated: [date]

---

## The short version (for parents)

- MathSpark is a maths practice app for children in Grades 2 to 9. It is run by [legal entity name].
- We collect your child's **first name**, **grade**, a **4-digit PIN** (stored scrambled), and their **answers and
  progress**. From you we collect your **email address**, **name** and a **password** (stored scrambled).
- We use this to run the app: choose the next question, track progress, and send you reports if you want them.
- **Extras you choose**: the Sparky AI tutor (uses Anthropic, a US company), voice features (use Sarvam AI, an
  Indian company), and leaderboards. Each is off until you turn it on, and you can turn it off at any time.
- We do **not** show ads, sell data, or use data to target advertising.
- You can see, download, correct or delete your child's data from the parent page, or by writing to
  [grievance email].

## The short version (for children)

> To be shown to the child in the app, in simple words. Lawyer to check.

Hi! Here is how MathSpark looks after your information:

- We know your **first name**, your **grade**, and how you are doing with your maths questions.
  Your **PIN** is a secret. Even we cannot read it.
- We use this to pick questions that are just right for you and to show your progress.
- A grown-up who looks after you said yes to MathSpark. They can see your progress and can ask us to delete
  your information.
- If your grown-up says yes, you can chat with **Sparky**, our AI maths helper. Sparky is a computer, not a
  person. Please do not tell Sparky your full name, address, school or phone number, and only send photos of
  your working, not of yourself.
- If something online makes you feel worried or upset, tell a grown-up you trust.

---

## 1. Who we are

MathSpark is provided by [legal entity name], [registered address], [company/registration number]
("MathSpark", "we", "us"). For data protection law we are the **data fiduciary**: we decide why and how your and
your child's personal data is used.

Contact for anything in this notice: [name or role of the person who answers privacy questions],
[email address], [postal address]. Grievance officer: see section 11.

## 2. Who this notice is for

MathSpark is for children aged about 7 to 15 (Grades 2 to 9). Every child account is treated as a child's
account under Indian law. A parent or legal guardian must give consent before a child's account is active
{needs: design 3a}. This notice is addressed to that parent or guardian ("you").

## 3. What we collect and why

### About your child

| What | Why | Where it comes from |
|---|---|---|
| First name | To greet your child and show their name in the app | Typed at sign-up |
| Grade | To choose questions and lessons at the right level | Chosen at sign-up |
| 4-digit PIN (stored as a one-way scrambled value) | So your child can sign in | Chosen at sign-up |
| Answers to practice questions, lessons, flashcards and mock tests, with time taken and hints used | To choose the next question, work out which topics are mastered, show progress | Created when your child uses the app |
| Progress, mastery, streaks, points (XP), badges, study plans | To show progress and keep your child motivated | Worked out by the app from the answers |
| Learning preferences (exam goal and date, daily goal, topics they feel strong or weak in, preferred practice time) | To personalise practice | Chosen by your child or you |
| Messages your child sends to Sparky, and Sparky's replies {only with the AI tutor choice} | To run the tutor and let your child see earlier messages | Typed by your child |
| Photos of written working sent to Sparky, and pictures of the in-app pencil pad {only with the AI tutor choice} | So the tutor can read the working and help | Taken by your child. **Not stored by us.** |
| Voice recordings when your child speaks to the app {only with the voice choice} | To turn speech into text | Recorded by the app. **Not stored by us.** |
| A nickname, avatar colour, weekly points and awards {only with the leaderboard choice} | To show the leaderboard | Chosen by your child; points worked out by the app |

### About you

| What | Why |
|---|---|
| Email address | To confirm you are the parent, to sign you in, for password reset, and (if you choose) progress emails |
| Name | To address you in emails and the parent page |
| Password (stored as a one-way scrambled value) | To sign you in |
| Your consent choices, the version of this notice you saw, and when | To show that consent was given, and to respect your choices |
| [Payment details: only if payments are switched on. Payments are handled by Razorpay; we keep the order, amount and invoice, not card or bank details] | [To provide a paid plan and keep tax records] |

### Technical information

- **Cookies**: we use only the cookies needed to keep you and your child signed in and to protect sign-in
  forms. We do not use advertising or tracking cookies.
- **Information stored on the device** (browser storage): your child's first name, grade, settings, a copy of
  recent progress, and answers waiting to be sent when offline. It is removed when you or your child log out.
- **IP addresses**: used briefly to stop abuse (for example too many sign-in attempts) and kept in our hosting
  provider's logs for [period].
- **Analytics**: [we use Vercel Web Analytics on our public website pages only, which counts page visits without
  cookies] {needs: design 3d}. [Lawyer: confirm wording, or remove if analytics is switched off.]

### What we do not collect

Your child's email address, phone number, home address, school, photographs of your child, or precise location.
[Remove "location" only after the `city` field is removed: design 3d.]

## 4. Choices you make (consent)

When you set up your child's account we ask you to agree to the core service and offer these choices. Each
choice can be changed at any time in the parent page, and the change applies straight away.

| Choice | What it means | If you say no |
|---|---|---|
| Core service (needed) | Account, practice, progress, lessons, mock tests | We cannot provide the app |
| Sparky AI tutor | Chat, photo help, the pencil-pad coach, AI-written encouragement in reports. Your child's messages, photos and progress summary are sent to Anthropic to produce the replies. **We do not send your child's name** {needs: design 3d} | Sparky and the coach are hidden |
| Voice | Speaking to the app. Recordings are sent to Sarvam AI to turn them into text | Voice input is hidden; the app may still read text aloud using your device's own voice |
| Leaderboard | Your child's nickname, avatar colour, points and awards are shown to other children in MathSpark | Your child does not appear on leaderboards |
| Progress emails | Weekly and on-demand reports and achievement emails to your verified email | No progress emails (we still send account emails, such as password reset) |

You can withdraw consent as easily as you gave it. Withdrawing does not affect what was done before. If you
withdraw consent to the core service, we will delete your child's account as described in section 8.

## 5. Who we share data with

We do not sell personal data. We share it only with service providers who process it for us under contract
{needs: owner to confirm DPAs}, and only what each needs:

| Provider | What they do | What they receive | Where |
|---|---|---|---|
| Vercel Inc. | Hosts the app and its servers | All data while it passes through the app; logs | Servers in Singapore; content delivery worldwide [confirm] |
| Neon [legal entity] | Database | All stored data, encrypted in storage | [Region, e.g. Singapore: confirm] |
| Anthropic PBC | AI for Sparky, the coach and AI-written text {AI tutor choice only} | Messages, photos, pencil-pad pictures, grade and progress summary. No name {needs: design 3d} | United States [confirm] |
| Sarvam AI [legal entity] | Speech-to-text and text-to-speech {voice choice only} | Voice recordings; text to be read aloud | India [confirm] |
| Resend [legal entity] | Sends our emails | Your email address, your child's first name and progress summary in reports | [United States: confirm] |
| Razorpay [legal entity] | Payments, only if payments are switched on | Order details | India |

**Your device's speech service**: if voice is on and our voice service is not available, your browser's own
speech recognition may be used, which sends audio to the browser maker (for example Google or Apple) under their
terms. [Lawyer: decide whether to keep this fallback; design 3a recommends disabling it without the voice choice.]

**When you or your child share**: if your child uses "Share" to send an achievement card (for example on
WhatsApp), it goes to the person they choose and contains the first name and the achievement.

We may disclose data if the law requires it, for example to a court or a government authority with legal power
to ask.

## 6. Data sent outside India

Our servers are in Singapore and some providers (Anthropic, Resend, and possibly others) process data in the
United States. Indian law allows this except to countries the Government of India restricts; [lawyer to confirm
current position]. We choose providers that protect data under contract.

## 7. How we protect data

- All connections use encryption (HTTPS).
- The database is encrypted in storage by our provider, and we additionally encrypt your email address and name
  inside the database with keys held separately {needs: design 3b}.
- PINs and passwords are stored only as one-way scrambled values.
- Access to production data is limited to [named roles], with two-step sign-in {needs: design 3e}.
- Photos, pencil-pad pictures and voice recordings are not stored by us.
- If a personal data breach happens, we will tell affected parents and the Data Protection Board of India as the
  law requires.

## 8. How long we keep data

{needs: design 3c; periods are owner decisions, lawyer to confirm}

| Data | Kept for |
|---|---|
| Your child's account, answers and progress | While the account is in use. If it is not used for [12 months], we email you and delete it [30 days] later |
| Sparky messages | [90 days] |
| Accounts waiting for parent consent | [7 days], then deleted |
| Consent records | For the life of the account and [3 years] after, without your name or email |
| Invoices (only if payments are on) | As tax law requires ([8 years]); after your child's data is deleted, the invoice no longer names your child |
| Backups | Deleted data disappears from backups within [N days] |

When you ask us to delete an account, we hide it at once and delete it for good after [30 days], so that a
mistake can be undone. Leaderboard entries and awards are removed with it.

## 9. Your rights

You can, for yourself and on behalf of your child:

- **Access**: get a summary of the data we hold and who we shared it with. The parent page has a "Download data"
  button {needs: design 3c}.
- **Correct or update**: change details in the parent page or ask us.
- **Delete**: delete your child's account or your own from the parent page, or ask us.
- **Withdraw consent**: change your choices in the parent page.
- **Nominate** someone to exercise these rights if you die or become unable to: write to us.
- **Complain**: to our grievance officer (section 11), and then to the Data Protection Board of India.

We may need to confirm it is you before acting on a request.

## 10. Children's safety

- MathSpark has no chat between children, no messaging, and no way for children to post content others see.
- Sparky is told to keep everything suitable for children, not to ask for personal details, and to encourage a
  child who seems upset or unsafe to speak to a trusted adult. AI can make mistakes; Sparky's answers in chat are
  not used for marks or grades.
- We do not show advertising and do not use your child's data to target advertising.
- [Lawyer: section 9(3) of the DPDP Act prohibits tracking or behavioural monitoring of children. Describe here
  how the app's progress tracking is limited to providing the learning service, once the legal position is
  settled. See gap-analysis.md G3.]

## 11. Questions and complaints (grievance officer)

[Name], Grievance Officer, [legal entity name]
Email: [address] · Post: [address] · [Phone, if offered]

We will acknowledge your complaint within [N] days and resolve it within [N] days, and in any case within the
time the law allows [lawyer to confirm; the author's understanding is a maximum of 90 days]. If you are not
satisfied, you can complain to the Data Protection Board of India [link or address].

## 12. Changes to this notice

If we change this notice in a way that matters, we will tell you by email and in the parent page, and ask for
your consent again where needed. The version and date are at the top.
