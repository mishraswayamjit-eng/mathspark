'use client';

import { SUPPORT_EMAIL } from '@/lib/contact';
import type { ReactNode } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Panes from '@/components/ui/Panes';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import Stamp from '@/components/ui/Stamp';
import type { PublicProfile, WeeklyAwardData } from '@/types';
import { AwardRow, TIER_NAMES, TierBadge, initialOnColour } from '../../leaderboard/LeagueParts';

// Another child's public page, opened from the League (Notebook look), without
// the data loading (page.tsx does that). It has no app navigation (the shell
// keeps public profiles chrome-free), so the page centres itself.
//
//   Phone     one column: who this is, the four numbers, recent awards.
//   Tablet+   two panes: who this is on the left; numbers and awards on the right.
//
// It shows exactly what the public profile API returns, nothing more.

function Frame({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <WidePage className="mx-auto max-w-[960px] min-h-screen pb-24 tab:px-8 tab:pb-12">
      <PageHeader title={title} onBack={onBack} backLabel="Back" />
      {/* The shell's <main> already holds the page: one main per page. */}
      <div className="px-4 pt-4 tab:pt-1">{children}</div>
    </WidePage>
  );
}

function StatTile({ icon, tone, label, value, good = false }: {
  icon: IconName; tone: IconTone; label: string; value: string | number; good?: boolean;
}) {
  return (
    <Card pad="sm" className="text-center">
      <Icon name={icon} size={30} tone={tone} className="mx-auto" />
      <p className={`font-display text-heading mt-1 ${good ? 'text-success' : 'text-ink'}`}>{value}</p>
      <p className="text-caption text-ink-muted mt-0.5">{label}</p>
    </Card>
  );
}

export interface PublicProfileViewProps {
  profile: PublicProfile;
  isMe: boolean;
  targetId: string;
  onBack: () => void;
}

export default function PublicProfileView({ profile, isMe, targetId, onBack }: PublicProfileViewProps) {
  const { displayName, avatarColor, currentLeagueTier, totalLifetimeXP, totalSolved, topicsMastered, currentStreak, joinedAt, awards } = profile;
  const initial = displayName ? displayName[0].toUpperCase() : '?';
  const tierName = TIER_NAMES[currentLeagueTier] ?? 'Bronze';
  const joined = new Date(joinedAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

  return (
    <Frame title={displayName} onBack={onBack}>
      <Panes
        tab="minmax(0,1fr) minmax(0,1.1fr)"
        lap="minmax(0,1fr) minmax(0,1.1fr)"
        main={
          /* ── Who this is ── */
          <Card pop pad="lg" className="text-center">
            <div
              className={`w-24 h-24 rounded-full flex items-center justify-center font-display text-display ${initialOnColour(avatarColor)} border-2 border-[color:var(--color-sticker-edge)] shadow-hard-sm mx-auto mb-3 tab:w-28 tab:h-28`}
              // The child's own stored avatar colour.
              style={{ backgroundColor: avatarColor }}
              aria-hidden="true"
            >
              {initial}
            </div>
            <p className="font-display text-heading text-ink [overflow-wrap:anywhere]">{displayName}</p>
            <p className="mt-2 flex justify-center">
              <Stamp tone="ink" tilt={false} icon={<TierBadge tier={currentLeagueTier} size={18} />}>
                {`${tierName} League`}
              </Stamp>
            </p>
            <p className="text-caption text-ink-muted mt-2">Member since {joined}</p>
            {isMe && (
              <div className="mt-4">
                <Button variant="secondary" href="/profile">Edit your profile</Button>
              </div>
            )}
          </Card>
        }
        side={
          <div className="space-y-5">
            {/* ── Stats grid ── */}
            <section className="space-y-2">
              <SectionTitle>Stats</SectionTitle>
              <div className="grid grid-cols-2 gap-3">
                <StatTile icon="star" tone="star" label="Lifetime XP" value={totalLifetimeXP.toLocaleString()} />
                <StatTile icon="check" tone="success" label="Questions solved" value={totalSolved} good />
                <StatTile icon="badge" tone="star" label="Topics mastered" value={topicsMastered} good />
                <StatTile icon="streak" tone="sparky" label="Day streak" value={currentStreak} />
              </div>
            </section>

            {/* ── Awards ── */}
            {awards.length > 0 && (
              <section className="space-y-2">
                <SectionTitle>Recent awards</SectionTitle>
                {awards.map((a: WeeklyAwardData, i: number) => (
                  <AwardRow key={i} type={a.awardType} value={a.value} />
                ))}
              </section>
            )}

            {/* ── Report / flag ── */}
            {!isMe && SUPPORT_EMAIL && (
              <div className="text-center tab:text-left">
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Report profile ${targetId}&body=I want to report this profile for the following reason:`}
                  className="inline-flex items-center gap-1.5 min-h-[48px] px-3 text-caption text-ink-muted underline [--icon-fill:transparent]"
                >
                  <Icon name="flag" size={18} />
                  Report this profile
                </a>
              </div>
            )}
          </div>
        }
      />
    </Frame>
  );
}

export function PublicProfileMessage({ onBack }: { onBack: () => void }) {
  return (
    <Frame title="Profile" onBack={onBack}>
      <div className="max-w-[560px]">
        <EmptyState
          icon="child"
          title="Profile not found"
          line="This student has hidden their profile or it doesn't exist."
          action={{ label: '← Go back', onClick: onBack }}
        />
      </div>
    </Frame>
  );
}

export function PublicProfileSkeleton({ onBack }: { onBack: () => void }) {
  return (
    <Frame title="Profile" onBack={onBack}>
      <Panes
        tab="minmax(0,1fr) minmax(0,1.1fr)"
        lap="minmax(0,1fr) minmax(0,1.1fr)"
        main={<LoadingState rows={1} shape="card" label="Getting this profile ready" />}
        side={<div aria-hidden="true"><LoadingState rows={2} shape="card" /></div>}
      />
    </Frame>
  );
}
