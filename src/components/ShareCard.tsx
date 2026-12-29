'use client';

import React from 'react';
import { SITE_URL } from '@/lib/siteUrl';

const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '');

// ── Types ──────────────────────────────────────────────────────────────────────

export interface LessonCardData {
  studentName: string;
  topicName:   string;
  topicEmoji:  string;
  correct:     number;
  total:       number;
  xp:          number;
  date:        string;
}

export interface MockTestCardData {
  studentName:  string;
  score:        number;
  totalQ:       number;
  pct:          number;
  gradeLabel:   string;
  strongTopic:  string;
  weakTopic:    string;
  timeUsedMs:   number;
  timeLimitMs:  number;
}

export interface BadgeCardData {
  studentName: string;
  badgeEmoji:  string;
  badgeName:   string;
  badgeDesc:   string;
  date:        string;
}

export interface StreakCardData {
  studentName: string;
  streakDays:  number;
  date:        string;
}

export interface MasteredCardData {
  studentName:    string;
  topicName:      string;
  topicEmoji:     string;
  questionsTotal: number;
  accuracy:       number;
  daysPracticed:  number;
  date:           string;
}

export type ShareCardData =
  | { type: 'lesson';   data: LessonCardData   }
  | { type: 'mocktest'; data: MockTestCardData  }
  | { type: 'badge';    data: BadgeCardData     }
  | { type: 'streak';   data: StreakCardData    }
  | { type: 'mastered'; data: MasteredCardData  };

// ── Look ──────────────────────────────────────────────────────────────────────
// Colours come from the design tokens (Tailwind role classes); the PNG export
// copies the computed styles, so classes export as reliably as inline styles.
// Sizes stay inline: the card is a fixed 540 x 540 picture, not a screen, so the
// screen type scale does not apply to it.

const CARD_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';

const CARD_CLASS = 'bg-card text-ink';
const CARD: React.CSSProperties = {
  width: 540, height: 540,
  borderRadius: 24,
  padding: 0,
  display: 'flex',
  flexDirection: 'column',
  position: 'relative',
  overflow: 'hidden',
  fontFamily: CARD_FONT,
  boxSizing: 'border-box',
};

// ── Shared sub-components ─────────────────────────────────────────────────────

/** The coloured band across the top: green for an achievement, yellow for a streak. */
function Strip({ tone }: { tone: 'success' | 'star' }) {
  return (
    <div
      className={tone === 'star' ? 'bg-star' : 'bg-success'}
      style={{ width: '100%', height: 8, flexShrink: 0 }}
    />
  );
}

function Watermark() {
  return (
    <div
      className="text-ink-muted"
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        paddingBottom: 20, paddingTop: 8,
      }}
    >
      <span style={{ fontSize: 13 }}>✨</span>
      <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.5 }}>
        MathSpark · {SITE_HOST}
      </span>
    </div>
  );
}

function Label({ text, className = 'text-ink-muted' }: { text: string; className?: string }) {
  return (
    <div className={className} style={{ fontSize: 13, fontWeight: 800, letterSpacing: 0.5, marginBottom: 4 }}>
      {text}
    </div>
  );
}

function ScoreRing({ pct, topLabel, bottomLabel, size = 140 }: {
  pct: number; topLabel: string; bottomLabel: string; size?: number;
}) {
  const r    = (size - 14) / 2;
  const cx   = size / 2;
  const circ = 2 * Math.PI * r;
  const dash = circ * Math.min(pct, 100) / 100;
  // Green for a strong score, yellow for the middle, indigo below that: never red.
  const ring = pct >= 70 ? 'stroke-success' : pct >= 50 ? 'stroke-star' : 'stroke-action';
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle className="stroke-soft" cx={cx} cy={cx} r={r} fill="none" strokeWidth="12" />
      <circle className={ring} cx={cx} cy={cx} r={r} fill="none" strokeWidth="12"
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cx})`} />
      <text className="fill-ink" x={cx} y={cx - 6} textAnchor="middle" fontSize="26" fontWeight="900">{topLabel}</text>
      <text className="fill-ink-muted" x={cx} y={cx + 16} textAnchor="middle" fontSize="13" fontWeight="600">{bottomLabel}</text>
    </svg>
  );
}

// ── Card A: Lesson Complete ────────────────────────────────────────────────────

function LessonCard({ data }: { data: LessonCardData }) {
  const pct = Math.round((data.correct / data.total) * 100);
  return (
    <div className={CARD_CLASS} style={CARD}>
      <Strip tone="success" />
      <div style={{ padding: '28px 36px 0', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
          <div>
            <Label text="MathSpark achievement" className="text-success" />
            <div style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.2 }}>
              Lesson Complete! 🏆
            </div>
          </div>
          <span style={{ fontSize: 36 }}>✨</span>
        </div>

        {/* Student name */}
        <div className="text-ink-muted" style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>
          {data.studentName} just completed
        </div>

        {/* Topic pill */}
        <div
          className="bg-success-soft border-2 border-success"
          style={{
            borderRadius: 14, padding: '10px 16px', marginBottom: 20,
            display: 'flex', alignItems: 'center', gap: 10,
          }}
        >
          <span style={{ fontSize: 26 }}>{data.topicEmoji}</span>
          <span style={{ fontSize: 17, fontWeight: 800 }}>{data.topicName}</span>
        </div>

        {/* Score ring + stats */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 28, flex: 1 }}>
          <ScoreRing pct={pct} topLabel={`${data.correct}/${data.total}`} bottomLabel={`${pct}%`} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <Label text="Accuracy" />
              <div className="text-success" style={{ fontSize: 30, fontWeight: 900 }}>{pct}%</div>
            </div>
            <div>
              <Label text="XP earned" />
              <div style={{ fontSize: 26, fontWeight: 900 }}>+{data.xp} ⭐</div>
            </div>
          </div>
        </div>
      </div>
      <Watermark />
    </div>
  );
}

// ── Card B: Mock Test Score ───────────────────────────────────────────────────

function MockTestCard({ data }: { data: MockTestCardData }) {
  const timeMin  = Math.round(data.timeUsedMs  / 60_000);
  const limitMin = Math.round(data.timeLimitMs / 60_000);
  return (
    <div className={CARD_CLASS} style={CARD}>
      <Strip tone="success" />
      <div style={{ padding: '24px 36px 0', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Label row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <Label text="MathSpark · IPM Mock Test" className="text-action" />
          <span style={{ fontSize: 24 }}>📝</span>
        </div>

        {/* Student name */}
        <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 20 }}>
          {data.studentName}
        </div>

        {/* Score ring + grade + time */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 24 }}>
          <ScoreRing pct={data.pct} topLabel={`${data.score}/${data.totalQ}`} bottomLabel={`${data.pct}%`} size={140} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 6 }}>
              {data.gradeLabel} {data.pct >= 70 ? '⭐' : data.pct >= 50 ? '👍' : '💪'}
            </div>
            <div
              className="bg-soft text-ink-muted"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 8, padding: '5px 12px' }}
            >
              <span style={{ fontSize: 14 }}>⏱</span>
              <span style={{ fontSize: 14, fontWeight: 600 }}>
                {timeMin} / {limitMin} min
              </span>
            </div>
          </div>
        </div>

        {/* Two stat cards */}
        <div style={{ display: 'flex', gap: 12, flex: 1 }}>
          <div
            className="bg-success-soft border-2 border-success"
            style={{
              flex: 1, borderRadius: 14, padding: '12px 14px',
              display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}
          >
            <div className="text-success" style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>
              ✅ Strongest
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>
              {data.strongTopic}
            </div>
          </div>
          <div
            className="bg-hint border-2 border-hint-ink"
            style={{
              flex: 1, borderRadius: 14, padding: '12px 14px',
              display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}
          >
            <div className="text-hint-ink" style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>
              🎯 Focus on
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>
              {data.weakTopic}
            </div>
          </div>
        </div>
      </div>
      <Watermark />
    </div>
  );
}

// ── Card C: Badge Earned ──────────────────────────────────────────────────────

function BadgeCard({ data }: { data: BadgeCardData }) {
  return (
    <div className={CARD_CLASS} style={CARD}>
      <Strip tone="success" />
      <div style={{
        padding: '0 36px', flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 12,
      }}>
        <Label text="Badge earned!" />
        <div style={{ fontSize: 88, lineHeight: 1.1 }}>
          {data.badgeEmoji}
        </div>
        <div style={{ fontSize: 28, fontWeight: 900, textAlign: 'center' }}>
          {data.badgeName}
        </div>
        <div className="text-ink-muted" style={{ fontSize: 15, fontWeight: 600, textAlign: 'center', maxWidth: 360, lineHeight: 1.5 }}>
          {data.badgeDesc}
        </div>
        <div className="bg-soft" style={{ marginTop: 8, borderRadius: 10, padding: '8px 20px' }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>
            {data.studentName}
          </span>
        </div>
      </div>
      <Watermark />
    </div>
  );
}

// ── Card D: Streak Milestone ──────────────────────────────────────────────────

function StreakCard({ data }: { data: StreakCardData }) {
  return (
    <div className={CARD_CLASS} style={CARD}>
      <Strip tone="star" />
      <div style={{
        padding: '0 36px', flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 14,
      }}>
        <div style={{ fontSize: 80, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 8, lineHeight: 1 }}>
          🔥 {data.streakDays}
        </div>
        <div style={{ fontSize: 28, fontWeight: 900 }}>
          {data.streakDays}-Day Streak!
        </div>
        <div className="text-ink-muted" style={{ fontSize: 15, fontWeight: 600, textAlign: 'center', maxWidth: 380, lineHeight: 1.6 }}>
          {data.studentName} has practised maths every day for{' '}
          <span className="text-ink" style={{ fontWeight: 800 }}>{data.streakDays} days</span> in a row!
        </div>
        <div
          className="bg-hint border-2 border-hint-ink text-hint-ink"
          style={{ marginTop: 4, borderRadius: 10, padding: '8px 20px' }}
        >
          <span style={{ fontSize: 14, fontWeight: 700 }}>
            Incredible dedication 💪
          </span>
        </div>
      </div>
      <Watermark />
    </div>
  );
}

// ── Card E: Topic Mastered ────────────────────────────────────────────────────

function MasteredCard({ data }: { data: MasteredCardData }) {
  const stats: Array<{ val: string; label: string; className: string }> = [
    { val: String(data.questionsTotal), label: 'Questions', className: 'text-ink' },
    { val: `${data.accuracy}%`,         label: 'Accuracy',  className: 'text-success' },
    { val: String(data.daysPracticed),  label: 'Days',      className: 'text-action' },
  ];
  return (
    <div className={CARD_CLASS} style={CARD}>
      <Strip tone="success" />
      <div style={{ padding: '24px 36px 0', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ fontSize: 22, fontWeight: 900 }}>Topic Mastered 🏆</div>
        </div>

        {/* Centered content */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 64 }}>
            {data.topicEmoji}
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, textAlign: 'center' }}>
            {data.topicName}
          </div>
          <div className="text-ink-muted" style={{ fontSize: 14, fontWeight: 600 }}>
            {data.studentName} has fully mastered this topic!
          </div>

          {/* 3 stat columns */}
          <div
            className="bg-soft"
            style={{ display: 'flex', justifyContent: 'center', gap: 24, marginTop: 8, borderRadius: 16, padding: '16px 32px' }}
          >
            {stats.map(({ val, label, className }) => (
              <div key={label} style={{ textAlign: 'center', minWidth: 70 }}>
                <div className={className} style={{ fontSize: 26, fontWeight: 900 }}>{val}</div>
                <div className="text-ink-muted" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Watermark />
    </div>
  );
}

// ── Main ShareCard (forwarded ref for PNG capture) ────────────────────────────

export const ShareCard = React.forwardRef<HTMLDivElement, { card: ShareCardData }>(
  function ShareCard({ card }, ref) {
    return (
      <div ref={ref} style={{ display: 'inline-block', lineHeight: 0 }}>
        {card.type === 'lesson'   && <LessonCard   data={card.data} />}
        {card.type === 'mocktest' && <MockTestCard  data={card.data} />}
        {card.type === 'badge'    && <BadgeCard     data={card.data} />}
        {card.type === 'streak'   && <StreakCard     data={card.data} />}
        {card.type === 'mastered' && <MasteredCard  data={card.data} />}
      </div>
    );
  }
);
