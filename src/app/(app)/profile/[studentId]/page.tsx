'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import type { PublicProfile, WeeklyAwardData } from '@/types';
import { logError } from '@/lib/logger';

// ── Tier metadata ─────────────────────────────────────────────────────────────

const TIER_NAMES: Record<number, string> = {
  1: 'Bronze', 2: 'Silver', 3: 'Gold', 4: 'Diamond', 5: 'Champion',
};

const TIER_BADGE: Record<number, string> = {
  1: '🥉', 2: '🥈', 3: '🥇', 4: '💎', 5: '👑',
};

// ── Award icons + names ───────────────────────────────────────────────────────

const AWARD_META: Record<string, { icon: string; name: string }> = {
  most_improved: { icon: '📈', name: 'Most Improved' },
  speed_demon:   { icon: '⚡', name: 'Speed Demon'   },
  accuracy_king: { icon: '🎯', name: 'Accuracy King' },
  explorer:      { icon: '🗺️', name: 'Explorer'      },
};

// ── Stat tile ─────────────────────────────────────────────────────────────────

function StatTile({ emoji, label, value, good = false }: {
  emoji: string; label: string; value: string | number; good?: boolean;
}) {
  return (
    <Card pad="sm" className="text-center">
      <span className="text-2xl" aria-hidden="true">{emoji}</span>
      <p className={`font-display text-heading mt-1 ${good ? 'text-success' : 'text-ink'}`}>{value}</p>
      <p className="text-caption text-ink-muted mt-0.5">{label}</p>
    </Card>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function PublicProfilePage() {
  const params    = useParams();
  const router    = useRouter();
  const targetId  = params?.studentId as string;

  const [profile,  setProfile]  = useState<PublicProfile | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isMe,     setIsMe]     = useState(false);

  useEffect(() => {
    const myId = localStorage.getItem('mathspark_student_id');
    setIsMe(myId === targetId);

    if (!targetId) { setNotFound(true); setLoading(false); return; }

    fetch(`/api/profile/${targetId}`)
      .then((r) => {
        // 404 = hidden or gone. Anything else that is not OK (busy server, too
        // many requests) has no profile in it either, so it must not be drawn.
        if (!r.ok) { setNotFound(true); setLoading(false); return null; }
        return r.json();
      })
      .then((d: PublicProfile | null) => {
        if (d) setProfile(d);
        setLoading(false);
      })
      .catch((err) => { logError('[profile] fetch public profile', err); setNotFound(true); setLoading(false); });
  }, [targetId]);

  const goBack = () => (window.history.length > 1 ? router.back() : router.push('/home'));

  // Keep in step with profile/[studentId]/loading.tsx.
  if (loading) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Profile" onBack={goBack} backLabel="Back" />
        <main className="max-w-lg mx-auto px-4 pt-4">
          <LoadingState rows={3} shape="card" label="Getting this profile ready" />
        </main>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Profile" onBack={goBack} backLabel="Back" />
        <main className="max-w-lg mx-auto px-4 pt-4">
          <EmptyState
            title="Profile not found"
            line="This student has hidden their profile or it doesn't exist."
            action={{ label: '← Go back', onClick: goBack }}
          />
        </main>
      </div>
    );
  }

  const { displayName, avatarColor, currentLeagueTier, totalLifetimeXP, totalSolved, topicsMastered, currentStreak, joinedAt, awards } = profile;
  const initial = displayName ? displayName[0].toUpperCase() : '?';
  const tierName  = TIER_NAMES[currentLeagueTier] ?? 'Bronze';
  const tierBadge = TIER_BADGE[currentLeagueTier] ?? '🥉';
  const joined    = new Date(joinedAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title={displayName} onBack={goBack} backLabel="Back" />

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">

        {/* ── Who this is ───────────────────────────────────────────────── */}
        <Card pop pad="lg" className="text-center">
          <div
            className="w-24 h-24 rounded-full flex items-center justify-center font-display text-display text-white border-2 border-ink mx-auto mb-3"
            // The child's own stored avatar colour.
            style={{ backgroundColor: avatarColor }}
            aria-hidden="true"
          >
            {initial}
          </div>
          <p className="font-display text-heading text-ink [overflow-wrap:anywhere]">{displayName}</p>
          <p className="text-label text-ink-muted mt-1">
            <span aria-hidden="true">{tierBadge} </span>{tierName} League
          </p>
          <p className="text-caption text-ink-muted mt-1">Member since {joined}</p>
          {isMe && (
            <div className="mt-3">
              <Button variant="secondary" href="/profile">✏️ Edit your profile</Button>
            </div>
          )}
        </Card>

        {/* ── Stats grid ────────────────────────────────────────────────── */}
        <section className="space-y-2">
          <SectionTitle>Stats</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <StatTile emoji="💎" label="Lifetime XP"      value={totalLifetimeXP.toLocaleString()} />
            <StatTile emoji="✅" label="Questions Solved" value={totalSolved} good />
            <StatTile emoji="⭐" label="Topics Mastered"  value={topicsMastered} good />
            <StatTile emoji="🔥" label="Day Streak"       value={currentStreak} />
          </div>
        </section>

        {/* ── Awards ────────────────────────────────────────────────────── */}
        {awards.length > 0 && (
          <section className="space-y-2">
            <SectionTitle>Recent Awards</SectionTitle>
            {awards.map((a: WeeklyAwardData, i: number) => {
              const meta = AWARD_META[a.awardType] ?? { icon: '🏅', name: a.awardType };
              return (
                <Card key={i} accent="star" pad="sm" className="flex items-center gap-3">
                  <span className="text-2xl" aria-hidden="true">{meta.icon}</span>
                  <div className="min-w-0">
                    <p className="text-label font-extrabold text-ink">{meta.name}</p>
                    <p className="text-caption text-ink-muted">{a.value}</p>
                  </div>
                </Card>
              );
            })}
          </section>
        )}

        {/* ── Report / flag section ─────────────────────────────────────── */}
        {!isMe && (
          <div className="text-center">
            <a
              href={`mailto:hello@mathspark.app?subject=Report profile ${targetId}&body=I want to report this profile for the following reason:`}
              className="inline-flex items-center min-h-[48px] px-3 text-caption text-ink-muted underline"
            >
              🚩 Report this profile
            </a>
          </div>
        )}
      </main>
    </div>
  );
}
