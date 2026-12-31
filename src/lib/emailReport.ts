// ─── Email report HTML generator ────────────────────────────────────────────
// Pure function — no side effects, easy to test/preview.

/** Escape HTML special characters to prevent XSS in email templates. */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const TOPIC_SHORT: Record<string, string> = {
  'ch01-05': 'Numbers',      'ch06': 'Factors',       'ch07-08': 'Fractions',
  'ch09-10': 'Operations',   'ch11': 'Decimals',       'ch12': 'Measurement',
  'ch13': 'Algebra',         'ch14': 'Equations',      'ch15': 'Puzzles',
  'ch16': 'Sequences',       'ch17': 'Time',           'ch18': 'Angles',
  'ch19': 'Triangles',       'ch20': 'Quadrilaterals', 'ch21': 'Circle',
  'dh': 'Data Handling',
};

/** The short name a parent sees for a topic. */
export function reportTopicName(topicId: string, fullName: string | undefined): string {
  return TOPIC_SHORT[topicId] ?? fullName ?? 'Maths';
}

// ─── Weekly report ───────────────────────────────────────────────────────────
// The words follow two rules. The numbers are small and exactly what was
// counted: questions answered, days practised, streak. And nothing says the
// child is weak or failed: the email says where they are and what helps next.

export interface ReportWeekTopic {
  name: string;
  answered: number;
  correct: number;
}

export interface ReportProof {
  topicName: string;
  /** India-time weekday names, e.g. "Monday". */
  missedDay: string;
  missedText: string;
  solvedDay: string;
  solvedText: string;
}

export interface ReportInput {
  studentName: string;
  /** Answers given in the last 7 days, and how many of them were right. */
  questionsAnswered: number;
  questionsCorrect: number;
  /** Different days with at least one answer in the last 7 days. */
  daysPractised: number;
  streakDays: number;
  /** Topics practised this week, most answered first (the first three are shown). */
  topics: ReportWeekTopic[];
  /** Topics that moved up a band this week (labels from src/lib/masteryBand.ts). */
  bandMoves: Array<{ name: string; from: string; to: string }>;
  /** The one topic a little more practice would help most, or null. */
  helpsNext: string | null;
  /** One missed-then-solved pair from the child's own week, or null. */
  proof: ReportProof | null;
  /**
   * Optional closing note (Feature 4b narrative). Plain text: it is
   * HTML-escaped before rendering. When omitted, a static warm default is used.
   */
  encouragement?: string;
  /** The button at the end. */
  ctaUrl: string;
  ctaLabel: string;
  /** One-click unsubscribe page for this child's weekly email. */
  unsubscribeUrl: string;
  /** The child tapped "Send my progress to my grown-up" (the opening line says so). */
  askedByChild?: boolean;
  /** For the date line (tests pass a fixed date). */
  now?: Date;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function dateLine(now: Date): string {
  return now.toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
}

const INK = '#1d2a4d';
const MUTED = '#5d6b8c';
const LINE = '#d3deee';

function shell(title: string, date: string, rows: string, footer: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#eef3fb;font-family:Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#eef3fb;padding:28px 0;">
  <tr>
    <td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border:2px solid ${INK};border-radius:16px;overflow:hidden;">
        <tr>
          <td style="background:${INK};padding:26px 28px;">
            <h1 style="color:#ffffff;font-size:22px;margin:0 0 4px;">${title}</h1>
            <p style="color:#d3deee;font-size:14px;margin:0;">${date}</p>
          </td>
        </tr>
        ${rows}
        <tr><td style="height:1px;background:${LINE};"></td></tr>
        <tr>
          <td style="padding:18px 28px;">
            ${footer}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`.trim();
}

function footerHtml(studentName: string, unsubscribeUrl: string): string {
  return `<p style="font-size:13px;line-height:1.6;color:${MUTED};margin:0 0 6px;">
              You're getting this because this address was given as the parent email for ${studentName}'s MathSpark account.
            </p>
            <p style="font-size:13px;line-height:1.6;color:${MUTED};margin:0;">
              Don't want the weekly email? <a href="${unsubscribeUrl}" style="color:${MUTED};text-decoration:underline;">Unsubscribe with one click</a>.
            </p>`;
}

function button(url: string, label: string): string {
  return `<a href="${url}" style="display:inline-block;background:#4f46e5;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:12px;">${label}</a>`;
}

export function buildReportEmail(input: ReportInput): { subject: string; html: string } {
  const studentName = escapeHtml(input.studentName);
  const now = input.now ?? new Date();
  const ctaUrl = escapeHtml(input.ctaUrl);
  const unsubscribeUrl = escapeHtml(input.unsubscribeUrl);

  const subject = `${input.studentName}'s week on MathSpark`;

  const stat = (value: number, label: string) => `
                <td width="32%" style="background:#eef3fb;border:1px solid ${LINE};border-radius:12px;padding:16px 8px;text-align:center;">
                  <div style="font-size:28px;font-weight:bold;color:${INK};line-height:1;">${value}</div>
                  <div style="font-size:13px;color:${MUTED};margin-top:6px;">${label}</div>
                </td>`;

  const heading = (text: string) =>
    `<h2 style="font-size:16px;color:${INK};margin:0 0 10px;">${text}</h2>`;

  const topics = input.topics.filter((t) => t.answered > 0).slice(0, 3);
  const topicRows = topics.map((t) => `
              <tr>
                <td style="padding:8px 0;border-bottom:1px solid ${LINE};font-size:15px;color:${INK};font-weight:bold;">${escapeHtml(t.name)}</td>
                <td style="padding:8px 0;border-bottom:1px solid ${LINE};font-size:15px;color:${MUTED};text-align:right;">${plural(t.answered, 'question', 'questions')}, ${t.correct} right</td>
              </tr>`).join('');

  const moves = input.bandMoves.slice(0, 3);
  const movesHtml = moves.length > 0 ? `
        <tr>
          <td style="padding:22px 28px 0;">
            ${heading('Moved up this week')}
            ${moves.map((m) => `<p style="font-size:15px;line-height:1.6;color:${INK};margin:0 0 4px;"><strong>${escapeHtml(m.name)}</strong>: from "${escapeHtml(m.from)}" to "${escapeHtml(m.to)}"</p>`).join('')}
          </td>
        </tr>` : '';

  const proof = input.proof;
  const quote = (text: string) =>
    `<p style="font-size:15px;line-height:1.6;color:${INK};margin:6px 0 14px;padding:10px 14px;background:#eef3fb;border-left:4px solid ${INK};border-radius:0 8px 8px 0;">${escapeHtml(text)}</p>`;
  const proofHtml = proof ? `
        <tr>
          <td style="padding:22px 28px 0;">
            ${heading(`Learning you can see: ${escapeHtml(proof.topicName)}`)}
            <p style="font-size:15px;line-height:1.6;color:${INK};margin:0;">On ${escapeHtml(proof.missedDay)}, ${studentName} found this one tricky:</p>
            ${quote(proof.missedText)}
            <p style="font-size:15px;line-height:1.6;color:${INK};margin:0;">By ${escapeHtml(proof.solvedDay)}, ${studentName} got this one right on the first try, with no hints:</p>
            ${quote(proof.solvedText)}
          </td>
        </tr>` : '';

  const nextHtml = input.helpsNext ? `
        <tr>
          <td style="padding:22px 28px 0;">
            ${heading('What helps next')}
            <p style="font-size:15px;line-height:1.6;color:${INK};margin:0;">A few more questions on <strong>${escapeHtml(input.helpsNext)}</strong> will help ${studentName} most this week. Ten minutes a day is plenty.</p>
          </td>
        </tr>` : '';

  const encouragementHtml = input.encouragement
    ? escapeHtml(input.encouragement)
    : `${studentName} put in real work this week. A word from you about it goes a long way.`;

  const rows = `
        <tr>
          <td style="padding:24px 28px 0;">
            <p style="font-size:16px;color:${INK};margin:0;line-height:1.6;">
              ${input.askedByChild
                ? `${studentName} asked us to send you this: the last 7 days of maths practice.`
                : `Here is ${studentName}'s week of maths practice.`}
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:18px 28px 0;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>${stat(input.questionsAnswered, input.questionsAnswered === 1 ? 'question answered' : 'questions answered')}
                <td width="2%"></td>${stat(input.daysPractised, input.daysPractised === 1 ? 'day practised' : 'days practised')}
                <td width="2%"></td>${stat(input.streakDays, 'day streak')}
              </tr>
            </table>
            <p style="font-size:14px;color:${MUTED};margin:10px 0 0;">${input.questionsCorrect} of the ${plural(input.questionsAnswered, 'answer was', 'answers were')} right.</p>
          </td>
        </tr>
        ${topics.length > 0 ? `
        <tr>
          <td style="padding:22px 28px 0;">
            ${heading('Practised this week')}
            <table width="100%" cellpadding="0" cellspacing="0">${topicRows}
            </table>
          </td>
        </tr>` : ''}
        ${movesHtml}
        ${proofHtml}
        ${nextHtml}
        <tr>
          <td style="padding:22px 28px 0;">
            <p style="font-size:15px;color:${INK};margin:0;line-height:1.6;padding:14px 16px;background:#dff6ea;border-radius:12px;">
              ${encouragementHtml}
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 28px;text-align:center;">
            ${button(ctaUrl, escapeHtml(input.ctaLabel))}
          </td>
        </tr>`;

  const html = shell(`${studentName}'s week on MathSpark`, dateLine(now), rows, footerHtml(studentName, unsubscribeUrl));
  return { subject, html };
}

// ─── "We missed you" note ───────────────────────────────────────────────────
// Sent at most once, after the first week with no practice. Short and kind.

export interface QuietWeekInput {
  studentName: string;
  ctaUrl: string;
  unsubscribeUrl: string;
  now?: Date;
}

export function buildQuietWeekEmail(input: QuietWeekInput): { subject: string; html: string } {
  const studentName = escapeHtml(input.studentName);
  const now = input.now ?? new Date();
  const subject = `We missed ${input.studentName} this week`;
  const rows = `
        <tr>
          <td style="padding:24px 28px 0;">
            <p style="font-size:16px;color:${INK};margin:0 0 12px;line-height:1.6;">
              ${studentName} didn't practise on MathSpark this week, and that's fine. Weeks get busy.
            </p>
            <p style="font-size:16px;color:${INK};margin:0;line-height:1.6;">
              When there's a spare ten minutes, a short session is an easy way back in. We'll only write again once ${studentName} is practising.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 28px;text-align:center;">
            ${button(escapeHtml(input.ctaUrl), 'Open MathSpark')}
          </td>
        </tr>`;
  const html = shell(`We missed ${studentName} this week`, dateLine(now), rows, footerHtml(studentName, escapeHtml(input.unsubscribeUrl)));
  return { subject, html };
}
