import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { checkRateLimit } from '@/lib/rateLimit';
import { escapeHtml } from '@/lib/emailReport';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { logError } from '@/lib/logger';
import { TOPIC_TREE } from '@/data/topicTree';
import { SITE_URL } from '@/lib/siteUrl';
import { EMAIL_NOT_SET_UP_LINE, NO_PARENT_EMAIL_LINE } from '@/lib/shareEmail';
import { isEmailConfigured, sendEmail } from '@/lib/mailer';
import { PARENT_EMAIL_SELECT, maskEmail, parentEmailOnRecord } from '@/lib/parentEmail';
import {
  NEW_PARENT_EMAIL_LINE, SHARED_ENOUGH_TODAY_LINE, emailSafeName, normaliseEmail,
  parentEmailRecentlyChanged, takeShareEmailToAddress,
} from '@/lib/shareEmailGuard';

const APP_URL = SITE_URL;

// GET /api/share/email
// The parent email on record for the signed-in child only (the parent account's
// email, else Student.parentEmail given at sign-up; src/lib/parentEmail.ts), so the
// share sheet can say where the email will go: { parentEmail }, partly hidden
// ("s•••••@gmail.com"), or null when there is none. Never the full address, never
// another child's, never logged, never cached.
export async function GET() {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!checkRateLimit(`share-email-to:${studentId}`, 30, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }
    const student = await prisma.student.findUnique({
      where:  { id: studentId },
      select: PARENT_EMAIL_SELECT,
    });
    const onRecord = student ? parentEmailOnRecord(student) : null;
    return NextResponse.json(
      { parentEmail: onRecord ? maskEmail(onRecord) : null },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    logError('[share/email] GET failed', err);
    return NextResponse.json({ error: "We couldn't check that just now." }, { status: 500 });
  }
}

// POST /api/share/email
// Body: { cardType, cardData }
// Sends a formatted HTML achievement email to the parent.
//
// Every name and label in the email comes from the server (database or the
// topic tree), never from cardData, so a child's client cannot make MathSpark
// send arbitrary text to whatever parent email is on file:
//   - student name:   Student.name
//   - lesson topic:   used only if it is a known topic name (topic tree or Topic table)
//   - mock test:      the student's completed MockTest (cardData.testId if it is
//                     theirs, otherwise the latest) with topic names from Topic
//   - streak:         Student.currentStreak
//   - mastered topic: must be a Topic the student has Mastered in Progress
//   - badge:          not sent. Student.badges holds ids only and there is no
//                     server badge catalogue, and no screen shares badge cards.
// cardData may still supply plain numbers for a lesson (score, XP); they are
// coerced and clamped.
//
// The guards shared with "Send my progress" (src/lib/shareEmailGuard.ts):
//   - at most SHARE_EMAILS_PER_ADDRESS_PER_DAY emails to one address a day,
//     whichever child or screen sends them (429, a kind line);
//   - no email for 24 hours after the child's parent email was changed, unless
//     it is the proved email of the parent account the child belongs to (429);
//   - the name in the subject and body is emailSafeName(Student.name), so it
//     can never form a link.

type ShareFacts =
  | { kind: 'lesson'; topicName: string | null; topicEmoji: string; correct: number; total: number; xp: number }
  | { kind: 'mocktest'; score: number; totalQ: number; pct: number; timeMin: number;
      strongTopic: string | null; weakTopic: string | null }
  | { kind: 'streak'; days: number }
  | { kind: 'mastered'; topicName: string; topicEmoji: string; questionsTotal: number; accuracy: number;
      daysPracticed: number };

/** A reason, shown to the child, why this card can't be emailed. */
type ShareRefusal = { refused: string };

export async function POST(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit: 5 share emails per 10 minutes per student
    if (!checkRateLimit(`share-email:${studentId}`, 5, 600_000)) {
      return NextResponse.json({ error: 'Too many share emails. Try again later.' }, { status: 429 });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const { cardType, cardData } = validateBody<{
      cardType: string;
      cardData: Record<string, unknown>;
    }>(body, { cardType: 'string', cardData: 'object' });

    if (!cardType) {
      return NextResponse.json({ error: 'cardType required' }, { status: 400 });
    }

    const student = await prisma.student.findUnique({
      where:  { id: studentId },
      select: {
        name: true, parentEmail: true, currentStreak: true, totalDaysPracticed: true,
        parent: { select: { email: true, emailVerifiedAt: true, deletedAt: true } },
      },
    });

    // The parent account's email when the child belongs to one, else the sign-up address.
    const to = student ? parentEmailOnRecord(student) : null;
    if (!student || !to) {
      return NextResponse.json({ error: NO_PARENT_EMAIL_LINE }, { status: 400 });
    }
    // Email not set up (no API key or no sender address): a kind line, and the
    // address's daily count is not touched.
    if (!isEmailConfigured()) {
      return NextResponse.json({ error: EMAIL_NOT_SET_UP_LINE }, { status: 503 });
    }

    // Cooling-off after the parent email is changed (counted in server memory,
    // see shareEmailGuard.ts), unless the address the email would go to is the
    // proved email of the parent account the child belongs to.
    if (parentEmailRecentlyChanged(studentId) && !isProvedParentAddress(to, student.parent)) {
      return NextResponse.json({ error: NEW_PARENT_EMAIL_LINE }, { status: 429 });
    }

    const facts = await resolveShareFacts(cardType, cardData, studentId, student);
    if ('refused' in facts) {
      return NextResponse.json({ error: facts.refused }, { status: 400 });
    }

    // At most a few emails a day to one address, whichever child or screen
    // sends them (counted before sending, so two taps at once cannot both get through).
    if (!takeShareEmailToAddress(to)) {
      return NextResponse.json({ error: SHARED_ENOUGH_TODAY_LINE }, { status: 429 });
    }

    const { subject, html } = buildShareEmail(facts, emailSafeName(student.name), studentId);

    // sendEmail never throws; it logs the reason without the address.
    const sent = await sendEmail('share/email', { to, subject, html });
    if (!sent.ok) {
      if (sent.reason === 'not_configured') {
        return NextResponse.json({ error: EMAIL_NOT_SET_UP_LINE }, { status: 503 });
      }
      return NextResponse.json({ error: "We couldn't send that email. Please try again." }, { status: 502 });
    }

    // The address is not repeated to the child's screen.
    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[share/email]', err);
    return NextResponse.json({ error: "We couldn't send that email. Please try again." }, { status: 500 });
  }
}

/** True when `address` is the email of the child's linked parent account and that parent has proved it. */
function isProvedParentAddress(
  address: string,
  parent: { email: string; emailVerifiedAt: Date | null; deletedAt: Date | null } | null,
): boolean {
  return Boolean(
    parent && !parent.deletedAt && parent.emailVerifiedAt &&
    normaliseEmail(parent.email) === normaliseEmail(address),
  );
}

// ── Server-side facts ───────────────────────────────────────────────────────

/** Whole number in [min, max]; anything else becomes `min`. */
function clampInt(value: unknown, min: number, max: number): number {
  const n = Math.round(Number(value));
  if (!isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function treeEmojiFor(name: string, dbTopicId?: string): string | null {
  for (let i = 0; i < TOPIC_TREE.length; i++) {
    const node = TOPIC_TREE[i];
    if (node.name === name) return node.emoji;
  }
  if (dbTopicId) {
    for (let i = 0; i < TOPIC_TREE.length; i++) {
      const node = TOPIC_TREE[i];
      if (node.dbTopicId === dbTopicId && !node.subTopicKey) return node.emoji;
    }
  }
  return null;
}

/** The topic if `raw` is a name the app itself uses (topic tree or Topic table), else null. */
async function knownTopic(raw: unknown): Promise<{ name: string; emoji: string } | null> {
  if (typeof raw !== 'string') return null;
  const wanted = raw.trim();
  if (!wanted || wanted.length > 100) return null;
  for (let i = 0; i < TOPIC_TREE.length; i++) {
    if (TOPIC_TREE[i].name === wanted) return { name: TOPIC_TREE[i].name, emoji: TOPIC_TREE[i].emoji };
  }
  const topic = await prisma.topic.findFirst({ where: { name: wanted }, select: { id: true, name: true } });
  if (!topic) return null;
  return { name: topic.name, emoji: treeEmojiFor(topic.name, topic.id) ?? '📚' };
}

async function resolveShareFacts(
  cardType: string,
  cardData: Record<string, unknown>,
  studentId: string,
  student: { currentStreak: number; totalDaysPracticed: number },
): Promise<ShareFacts | ShareRefusal> {
  if (cardType === 'lesson') {
    const topic = await knownTopic(cardData.topicName);
    const total = clampInt(cardData.total, 0, 200);
    return {
      kind: 'lesson',
      topicName: topic ? topic.name : null,
      topicEmoji: topic ? topic.emoji : '📚',
      correct: clampInt(cardData.correct, 0, total),
      total,
      xp: clampInt(cardData.xp, 0, 5000),
    };
  }

  if (cardType === 'mocktest') {
    const wantedId = typeof cardData.testId === 'string' && cardData.testId.length <= 40
      ? cardData.testId
      : '';
    // The student's own completed test: the one asked for, else the latest.
    const findTest = (id: string) =>
      prisma.mockTest.findFirst({
        where: { studentId, status: 'completed', completedAt: { not: null }, ...(id ? { id } : {}) },
        orderBy: { completedAt: 'desc' },
        select: {
          score: true, totalQuestions: true, startedAt: true, completedAt: true,
          responses: { select: { isCorrect: true, question: { select: { topicId: true } } } },
        },
      });
    let test = wantedId ? await findTest(wantedId) : null;
    if (!test) test = await findTest('');
    if (!test) return { refused: "We couldn't find a finished mock test to share." };

    const score = test.score ?? 0;
    const totalQ = test.totalQuestions;
    const pct = totalQ > 0 ? Math.round((score / totalQ) * 100) : 0;
    const timeMin = test.completedAt
      ? Math.max(0, Math.round((test.completedAt.getTime() - test.startedAt.getTime()) / 60_000))
      : 0;

    // Per-topic accuracy, as the results page computes it: weakest first.
    const byTopic = new Map<string, { correct: number; total: number }>();
    for (let i = 0; i < test.responses.length; i++) {
      const r = test.responses[i];
      const tid = r.question.topicId;
      const entry = byTopic.get(tid) ?? { correct: 0, total: 0 };
      entry.total++;
      if (r.isCorrect) entry.correct++;
      byTopic.set(tid, entry);
    }
    const ranked = Array.from(byTopic.entries())
      .map(([topicId, e]) => ({ topicId, accuracy: e.total > 0 ? e.correct / e.total : 0 }))
      .sort((a, b) => a.accuracy - b.accuracy);
    let strongTopic: string | null = null;
    let weakTopic: string | null = null;
    if (ranked.length > 0) {
      const ids = [ranked[0].topicId, ranked[ranked.length - 1].topicId];
      const topics = await prisma.topic.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
      const nameOf = (id: string) => topics.find((t) => t.id === id)?.name ?? null;
      weakTopic = nameOf(ranked[0].topicId);
      strongTopic = nameOf(ranked[ranked.length - 1].topicId);
    }
    return { kind: 'mocktest', score, totalQ, pct, timeMin, strongTopic, weakTopic };
  }

  if (cardType === 'streak') {
    return { kind: 'streak', days: Math.max(0, student.currentStreak) };
  }

  if (cardType === 'mastered') {
    const wanted = typeof cardData.topicName === 'string' ? cardData.topicName.trim() : '';
    const progress = wanted && wanted.length <= 100
      ? await prisma.progress.findFirst({
          where: { studentId, mastery: 'Mastered', topic: { name: wanted } },
          select: { attempted: true, correct: true, topic: { select: { id: true, name: true } } },
        })
      : null;
    if (!progress) return { refused: "We couldn't find that mastered topic to share." };
    return {
      kind: 'mastered',
      topicName: progress.topic.name,
      topicEmoji: treeEmojiFor(progress.topic.name, progress.topic.id) ?? '📚',
      questionsTotal: progress.attempted,
      accuracy: progress.attempted > 0 ? Math.round((progress.correct / progress.attempted) * 100) : 0,
      daysPracticed: student.totalDaysPracticed,
    };
  }

  if (cardType === 'badge') {
    return { refused: "Badge emails aren't available yet." };
  }

  return { refused: 'Unknown card type.' };
}

// ── Email builder ─────────────────────────────────────────────────────────────

/** Mock-test band label, the same bands as the results page. */
function gradeBandLabel(pct: number): string {
  if (pct >= 90) return 'Outstanding! 🏆';
  if (pct >= 80) return 'Excellent! ⭐';
  if (pct >= 70) return 'Good work! 👍';
  if (pct >= 60) return 'Keep going! 💪';
  return 'More practice needed 📚';
}

function todayLabel(): string {
  return new Date().toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
}

function buildShareEmail(
  facts:       ShareFacts,
  safeName:    string,
  studentId:   string,
): { subject: string; html: string } {
  const progressUrl = `${APP_URL}/parent/${studentId}`;
  const esc = escapeHtml; // shorthand
  // `safeName` is emailSafeName(Student.name): plain text, one line, never link-like.
  // Subject is plain text (no escaping); everything in the HTML body is escaped.
  const plainName = safeName || 'Your child';
  const name = esc(plainName);
  const date = esc(todayLabel());

  let subject = `🌟 ${plainName}'s MathSpark Achievement!`;
  let headline = '';
  let statsHtml = '';
  let footerNote = '';

  if (facts.kind === 'lesson') {
    const pct = facts.total > 0 ? Math.round((facts.correct / facts.total) * 100) : 0;
    const topic = facts.topicName ? esc(facts.topicName) : '';
    subject   = `🏆 ${plainName} completed a lesson on MathSpark!`;
    headline  = `${name} just completed a lesson! 🏆`;
    footerNote = topic
      ? `They've been working hard on <strong>${topic}</strong> — keep encouraging them!`
      : `They've been working hard — keep encouraging them!`;
    statsHtml  = (topic ? statRow('📐 Topic', esc(facts.topicEmoji) + ' ' + topic) : '')
               + statRow('🎯 Score',    `${facts.correct} / ${facts.total} correct`)
               + statRow('📊 Accuracy', `${pct}%`)
               + statRow('⭐ XP Earned', `+${facts.xp} XP`);
  } else if (facts.kind === 'mocktest') {
    subject   = `📝 ${plainName} took an IPM Mock Test — ${facts.pct}%!`;
    headline  = `${name} just took an IPM Mock Test! 📝`;
    footerNote = `They scored <strong>${facts.score}/${facts.totalQ}</strong> — great preparation for the IPM exam!`;
    statsHtml  = statRow('🎯 Score',       `${facts.score} / ${facts.totalQ}  (${facts.pct}%)`)
               + statRow('📊 Grade',       esc(gradeBandLabel(facts.pct)))
               + statRow('⏱ Time taken',  `${facts.timeMin} min`)
               + (facts.strongTopic ? statRow('💪 Strongest',  esc(facts.strongTopic)) : '')
               + (facts.weakTopic   ? statRow('📚 Focus area', esc(facts.weakTopic))   : '');
  } else if (facts.kind === 'streak') {
    subject   = `🔥 ${plainName} is on a ${facts.days}-day streak!`;
    headline  = `${name} is on a ${facts.days}-day streak! 🔥`;
    footerNote = `Consistent daily practice is the secret to IPM success. They're building an amazing habit!`;
    statsHtml  = statRow('🔥 Streak',  `${facts.days} days in a row!`)
               + statRow('📅 Date',    date);
  } else {
    const topic = esc(facts.topicName);
    subject   = `🏆 ${plainName} mastered ${facts.topicName} on MathSpark!`;
    headline  = `${name} mastered ${topic}! 🏆`;
    footerNote = `Mastering a topic means scoring 80%+ consistently. This is a huge milestone!`;
    statsHtml  = statRow('📐 Topic',       esc(facts.topicEmoji) + ' ' + topic)
               + statRow('✅ Questions',   `${facts.questionsTotal} solved`)
               + statRow('📊 Accuracy',    `${facts.accuracy}%`)
               + statRow('📅 Days practiced', `${facts.daysPracticed} days`);
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin:0;padding:0;background:#F3F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:580px;margin:0 auto;padding:32px 16px;">

    <!-- Header -->
    <div style="text-align:center;margin-bottom:24px;">
      <p style="margin:0 0 6px;font-size:13px;color:#6B7280;font-weight:700;letter-spacing:2px;text-transform:uppercase;">MathSpark · Maths Practice &amp; IPM Prep</p>
    </div>

    <!-- Card -->
    <div style="background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

      <!-- Green header band -->
      <div style="background:linear-gradient(135deg,#131F24,#1a3040);padding:28px 28px 24px;">
        <h1 style="margin:0;font-size:22px;color:#fff;font-weight:900;line-height:1.3;">${headline}</h1>
      </div>

      <!-- Stats -->
      <div style="padding:24px 28px;">
        <table style="width:100%;border-collapse:collapse;">
          ${statsHtml}
        </table>

        <p style="margin:20px 0 0;font-size:14px;color:#374151;line-height:1.6;">${footerNote}</p>
      </div>

      <!-- CTA -->
      <div style="padding:0 28px 28px;text-align:center;">
        <a href="${progressUrl}" style="display:inline-block;background:#58CC02;color:#fff;padding:13px 32px;border-radius:100px;font-size:14px;font-weight:800;text-decoration:none;">
          View Full Progress 🎯
        </a>
        <p style="margin:12px 0 0;font-size:12px;color:#9CA3AF;">Tap to see all topics, streaks, and history</p>
      </div>
    </div>

    <!-- Footer -->
    <p style="text-align:center;margin-top:20px;font-size:12px;color:#9CA3AF;">
      MathSpark · Grade 4 Math &amp; IPM Prep ·
      <a href="${APP_URL}" style="color:#9CA3AF;">${APP_URL.replace(/^https?:\/\//, '')}</a>
    </p>
  </div>
</body>
</html>`;

  return { subject, html };
}

function statRow(label: string, value: string): string {
  return `
  <tr>
    <td style="padding:8px 0;border-bottom:1px solid #F3F4F6;font-size:13px;color:#6B7280;font-weight:600;width:40%;">${label}</td>
    <td style="padding:8px 0;border-bottom:1px solid #F3F4F6;font-size:13px;color:#111827;font-weight:700;">${value}</td>
  </tr>`;
}
