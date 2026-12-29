'use client';

import React, { useEffect, useState, useRef, useCallback, useMemo, type ReactNode, type Ref } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Confetti from '@/components/Confetti';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import type { CardAccent } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { StatusPill } from '@/components/ui/ListRow';
import type { RowTone } from '@/components/ui/ListRow';
import type { LeagueData, LeagueMember, LastWeekResult } from '@/types';
import { logError } from '@/lib/logger';
import { LeagueListLoading } from './LeaderboardSkeleton';
import { MONETIZATION_ENABLED } from '@/lib/monetization';

// ── Tier metadata ─────────────────────────────────────────────────────────────
// The tier is told apart by its emoji and name; colour comes from the role tokens.

const TIER_META: Record<number, { badge: string; tone: RowTone; accent?: CardAccent }> = {
  1: { badge: '🥉', tone: 'neutral' },
  2: { badge: '🥈', tone: 'neutral' },
  3: { badge: '🥇', tone: 'hint', accent: 'star' },
  4: { badge: '💎', tone: 'strong', accent: 'strong' },
  5: { badge: '👑', tone: 'strong', accent: 'strong' },
};

const TIER_BADGE_BY_NAME: Record<string, string> = {
  Bronze: '🥉', Silver: '🥈', Gold: '🥇', Diamond: '💎', Champion: '👑',
};

const MEDALS = ['🥇', '🥈', '🥉'];

// ── Avatar ────────────────────────────────────────────────────────────────────

const Avatar = React.memo(function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  const initial = name ? name[0].toUpperCase() : '?';
  return (
    <span
      className="rounded-full flex items-center justify-center font-extrabold text-white shrink-0"
      // The child's own stored avatar colour.
      style={{ width: size, height: size, backgroundColor: color, fontSize: size * 0.4 }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
});

// ── Rank row ──────────────────────────────────────────────────────────────────
// Built here, not with ListRow: a league row needs an avatar, a rank mark, a ref
// (for the "my rank" bar) and the blurred state, which ListRow does not have.

type RowLook = 'plain' | 'promo' | 'keep';

const RankRow = React.memo(function RankRow({
  rank,
  name,
  avatarColor,
  isMe,
  nameExtra,
  sub,
  end,
  look = 'plain',
  blurred = false,
  onClick,
  rowRef,
}: {
  rank: number;
  name: string;
  avatarColor: string;
  isMe: boolean;
  nameExtra?: ReactNode;
  sub: ReactNode;
  end?: ReactNode;
  look?: RowLook;
  blurred?: boolean;
  onClick?: () => void;
  rowRef?: Ref<HTMLDivElement>;
}) {
  const isTop3 = rank <= 3;
  const frame = [
    'w-full text-left flex items-center gap-3 rounded-card border-2 px-4 py-3 min-h-[64px]',
    isMe ? 'border-action' : isTop3 ? 'border-star' : 'border-line',
    look === 'keep' ? 'bg-hint' : look === 'promo' ? 'bg-soft' : 'bg-card',
    onClick ? 'hover:border-ink transition-[border-color,transform] active:scale-[0.98]' : '',
  ].filter(Boolean).join(' ');
  const subColour = look === 'keep' ? 'text-hint-ink' : 'text-ink-muted';

  const inner = (
    <>
      <span className="w-8 text-center shrink-0">
        {isTop3 ? (
          <>
            <span className="text-2xl" aria-hidden="true">{MEDALS[rank - 1]}</span>
            <span className="sr-only">#{rank}</span>
          </>
        ) : (
          <span className="text-label font-extrabold text-ink-muted">#{rank}</span>
        )}
      </span>
      <Avatar name={name} color={avatarColor} size={isTop3 ? 44 : 36} />
      <span className="flex-1 min-w-0">
        <span className={`block font-extrabold truncate ${isMe ? 'text-action' : 'text-ink'} ${isTop3 ? 'text-body' : 'text-label'}`}>
          {name} {isMe && <span className="text-caption">(you)</span>}
          {nameExtra}
        </span>
        <span className={`block text-caption ${subColour}`}>{sub}</span>
      </span>
      {end}
    </>
  );

  return (
    <div
      ref={rowRef}
      // A free plan hides the lower rows: not readable, not tappable, not spoken.
      className={blurred ? 'blur-sm select-none pointer-events-none' : undefined}
      aria-hidden={blurred || undefined}
    >
      {onClick ? (
        <button type="button" onClick={onClick} disabled={blurred} className={frame}>
          {inner}
        </button>
      ) : (
        <div className={frame}>{inner}</div>
      )}
    </div>
  );
});

// ── Tier status card ──────────────────────────────────────────────────────────

function StatusCard({
  league,
  isLoading,
}: {
  league: LeagueData | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return <LoadingState rows={1} shape="card" label="Getting your league ready" />;
  }
  if (!league) return null;

  const tier    = league.tier;
  const meta    = TIER_META[tier] ?? TIER_META[1];
  const total   = league.totalMembers;
  const promo   = league.promoteCount;
  const demote  = league.demoteCount;
  const myRank  = league.myRank;

  const zoneMsg =
    myRank <= promo                ? '⬆️ Promotion zone! Keep it up!' :
    myRank > total - demote        ? '💪 A few more questions will keep you in this league!' :
    myRank <= Math.ceil(total / 2) ? '👍 Mid-table — push for promotion!' :
                                     '💪 You can climb higher!';

  return (
    <Card pop accent={meta.accent}>
      <div className="flex items-center gap-3">
        <span
          className="w-12 h-12 rounded-tile border-2 border-line bg-soft flex items-center justify-center text-2xl shrink-0"
          aria-hidden="true"
        >
          {meta.badge}
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-display text-title text-ink">{league.leagueName} League</p>
          <p className="text-label text-ink-muted">
            #{myRank} of {total} · {league.myWeeklyXP.toLocaleString()} XP this week
          </p>
        </div>
        <StatusPill label={`Tier ${tier}/5`} tone={meta.tone} />
      </div>
      <p className="mt-3 text-label text-ink">{zoneMsg}</p>
    </Card>
  );
}

// ── Member row (this week) ────────────────────────────────────────────────────

const MemberRow = React.memo(function MemberRow({
  member,
  rank,
  total,
  promoteCount,
  demoteCount,
  isFree,
  onOpen,
  rowRef,
}: {
  member: LeagueMember;
  rank: number;
  total: number;
  promoteCount: number;
  demoteCount: number;
  isFree: boolean;
  onOpen: (studentId: string) => void;
  rowRef?: Ref<HTMLDivElement>;
}) {
  const isTop3       = rank <= 3;
  const isPromoZone  = rank <= promoteCount;
  const isDangerZone = !isPromoZone && rank > total - demoteCount;
  // Only a child on the free plan (and only while payments are switched on)
  // has the lower rows hidden. Their own row is always readable.
  const blurred      = isFree && rank > 5 && !member.isMe;
  const open = useCallback(() => onOpen(member.studentId), [onOpen, member.studentId]);

  return (
    <RankRow
      rowRef={rowRef}
      rank={rank}
      name={member.displayName}
      avatarColor={member.avatarColor}
      isMe={member.isMe}
      look={isDangerZone ? 'keep' : isPromoZone ? 'promo' : 'plain'}
      blurred={blurred}
      onClick={open}
      sub={
        <>
          {isPromoZone && !isTop3 && '⬆️ Promotion zone ·'}
          {isDangerZone && '💪 Keep practising ·'}{' '}
          {member.weeklyXP.toLocaleString()} XP
        </>
      }
      end={isTop3 ? (
        <span className="shrink-0 rounded-full bg-star text-ink border-2 border-ink px-2.5 py-0.5 text-caption">
          {member.weeklyXP.toLocaleString()} XP
        </span>
      ) : undefined}
    />
  );
});

// ── Free gate ─────────────────────────────────────────────────────────────────

function FreeGate({ rank }: { rank: number }) {
  return (
    <Card accent="star" className="text-center">
      <p className="text-2xl mb-1" aria-hidden="true">🔒</p>
      <p className="font-display text-title text-ink">You&apos;re #{rank} — see your full rank!</p>
      <p className="text-label text-ink-muted mt-1 mb-3">
        Upgrade to see all {rank > 5 ? rank - 5 : 0}+ members below you and track your league position.
      </p>
      <Button variant="reward" href="/pricing">Upgrade to Pro 🚀</Button>
    </Card>
  );
}

// ── Sticky my-rank bar ────────────────────────────────────────────────────────

function StickyMyRankBar({ member, visible }: { member: LeagueMember | null; visible: boolean }) {
  if (!member || !visible) return null;
  return (
    <div className="fixed bottom-[calc(max(var(--shell-bottom,0px),env(safe-area-inset-bottom,0px))_+_8px)] left-[var(--shell-left,0px)] right-0 z-30 px-4">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center gap-3 bg-card rounded-card shadow-hard border-2 border-ink px-4 py-2.5">
          <Avatar name={member.displayName} color={member.avatarColor} size={32} />
          <div className="flex-1 min-w-0">
            <p className="text-label font-extrabold text-action truncate">{member.displayName} (you)</p>
            <p className="text-caption text-ink-muted">#{member.rank} · {member.weeklyXP.toLocaleString()} XP</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Promotion overlay ─────────────────────────────────────────────────────────

function PromotionOverlay({
  from, to, myRank, onDismiss,
}: {
  from: string; to: string; myRank: number | null; onDismiss: () => void;
}) {
  const [showConfetti, setShowConfetti] = useState(true);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/70 px-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promotion-title"
    >
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}
      <Card pop pad="lg" className="w-full max-w-sm text-center animate-pop-in">
        <div className="text-6xl mb-3" aria-hidden="true">🎉</div>
        <h2 id="promotion-title" className="font-display text-heading text-ink mb-1">You&apos;ve been promoted!</h2>
        {myRank && (
          <p className="text-label text-ink-muted mb-2">Finished #{myRank} in {from} League</p>
        )}
        <p className="inline-flex items-center gap-2 rounded-control border-2 border-star bg-hint text-hint-ink px-4 py-3 mb-5 font-display text-title">
          {TIER_BADGE_BY_NAME[to] ? <span aria-hidden="true">{TIER_BADGE_BY_NAME[to]}</span> : null}
          Welcome to {to} League!
        </p>
        <Button full onClick={onDismiss}>Continue →</Button>
      </Card>
    </div>
  );
}

// ── Demotion banner ───────────────────────────────────────────────────────────

function DemotionBanner({ tier, onDismiss }: { tier: number; onDismiss: () => void }) {
  const tierName = { 1: 'Bronze', 2: 'Silver', 3: 'Gold', 4: 'Diamond', 5: 'Champion' }[tier] ?? 'Bronze';
  return (
    <div className="ui-hint flex items-center gap-3">
      <span className="text-2xl" aria-hidden="true">⬇️</span>
      <p className="flex-1 text-label">
        You&apos;re in {tierName} League this week. Keep practising and you&apos;ll climb back up!
      </p>
      <IconButton label="Close this message" onClick={onDismiss}>✕</IconButton>
    </div>
  );
}

// ── Last-week tab ─────────────────────────────────────────────────────────────

const AWARD_ICONS: Record<string, string> = {
  most_improved: '📈', speed_demon: '⚡', accuracy_king: '🎯', explorer: '🗺️',
};
const AWARD_NAMES: Record<string, string> = {
  most_improved: 'Most Improved', speed_demon: 'Speed Demon',
  accuracy_king: 'Accuracy King', explorer: 'Explorer',
};

function LastWeekTab({ data }: { data: LastWeekResult | null }) {
  if (!data) {
    return (
      <EmptyState
        title="No last-week data yet"
        line="Keep playing and check back after Sunday!"
      />
    );
  }

  const { league, awards } = data;

  return (
    <div className="space-y-4">
      {awards.length > 0 && (
        <section className="space-y-2">
          <SectionTitle>Your Awards</SectionTitle>
          {awards.map((a, i) => (
            <Card key={i} accent="star" pad="sm" className="flex items-center gap-3">
              <span className="text-2xl" aria-hidden="true">{AWARD_ICONS[a.awardType] ?? '🏅'}</span>
              <div className="min-w-0">
                <p className="text-label font-extrabold text-ink">{AWARD_NAMES[a.awardType] ?? a.awardType}</p>
                <p className="text-caption text-ink-muted">{a.value}</p>
              </div>
            </Card>
          ))}
        </section>
      )}

      {league ? (
        <section className="space-y-2">
          <SectionTitle>Last Week — {league.leagueName} League</SectionTitle>
          {league.members.map((m, i) => (
            <RankRow
              key={m.studentId}
              rank={m.rank ?? i + 1}
              name={m.displayName}
              avatarColor={m.avatarColor}
              isMe={m.isMe}
              nameExtra={
                <>
                  {m.promoted && <span className="ml-1 text-caption text-ink-muted">⬆️ Promoted</span>}
                  {m.demoted  && <span className="ml-1 text-caption text-hint-ink">⬇️ Moved down</span>}
                </>
              }
              sub={<>{m.weeklyXP.toLocaleString()} XP</>}
            />
          ))}
        </section>
      ) : (
        <EmptyState
          title="You weren't in a league last week"
          line="Keep playing this week!"
        />
      )}
    </div>
  );
}

// ── All-time tab ──────────────────────────────────────────────────────────────

interface AllTimeMember {
  studentId: string;
  displayName: string;
  avatarColor: string;
  totalXP: number;
  tier: number;
  rank: number;
  isMe: boolean;
}

function AllTimeTab({
  data,
  isFree,
  myRank,
}: {
  data: { members: AllTimeMember[]; myEntry: AllTimeMember | null } | null;
  isFree: boolean;
  myRank: number;
}) {
  if (!data) {
    return <LoadingState rows={6} label="Getting the all-time list ready" />;
  }

  const { members, myEntry } = data;

  return (
    <div className="space-y-2">
      {members.map((m) => (
        <RankRow
          key={m.studentId}
          rank={m.rank}
          name={m.displayName}
          avatarColor={m.avatarColor}
          isMe={m.isMe}
          blurred={isFree && m.rank > 5}
          nameExtra={<span className="ml-1" aria-hidden="true">{TIER_META[m.tier]?.badge ?? '🥉'}</span>}
          sub={<>{m.totalXP.toLocaleString()} lifetime XP</>}
        />
      ))}

      {isFree && myRank > 5 && (
        <FreeGate rank={myRank} />
      )}

      {myEntry && !members.find((m) => m.isMe) && (
        <section className="pt-2 space-y-2">
          <SectionTitle>Your Position</SectionTitle>
          <RankRow
            rank={myEntry.rank}
            name={myEntry.displayName}
            avatarColor={myEntry.avatarColor}
            isMe
            look="promo"
            sub={<>{myEntry.totalXP.toLocaleString()} lifetime XP</>}
          />
        </section>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function LeaderboardPage() {
  const router = useRouter();

  const [studentId, setStudentId] = useState<string | null>(null);
  const [tab,       setTab]       = useState<'week' | 'last' | 'all'>('week');

  // This-week data
  const [leagueData,  setLeagueData]  = useState<LeagueData | null>(null);
  const [weekLoading, setWeekLoading] = useState(true);

  // Last-week data
  const [lastWeekData,    setLastWeekData]    = useState<LastWeekResult | null>(null);
  const [lastWeekLoaded,  setLastWeekLoaded]  = useState(false);

  // All-time data
  const [allTimeData,   setAllTimeData]   = useState<{ members: AllTimeMember[]; myEntry: AllTimeMember | null } | null>(null);
  const [allTimeLoaded, setAllTimeLoaded] = useState(false);

  // Promotion / demotion
  const [showPromo,  setShowPromo]  = useState(false);
  const [showDemote, setShowDemote] = useState(false);
  const [promoInfo,  setPromoInfo]  = useState<{ from: string; to: string; myRank: number | null } | null>(null);

  // Sticky my-rank bar
  const [myRowVisible, setMyRowVisible] = useState(true);
  const myRowRef = useRef<HTMLDivElement | null>(null);

  // Is the student on the free plan. Starts false so nothing is hidden (and no
  // upgrade card shows) unless payments are on and the plan really is free.
  const [isFree, setIsFree] = useState(false);

  // ── Load student + this-week league ─────────────────────────────────────
  useEffect(() => {
    const id = localStorage.getItem('mathspark_student_id');
    if (!id) { router.replace('/start'); return; }
    setStudentId(id);

    // Free plan = payments switched on AND no paid tier stored on this device
    // ("0" is the free tier). With payments off nobody is on a free plan.
    const sub = localStorage.getItem('mathspark_subscription_tier');
    setIsFree(MONETIZATION_ENABLED && (!sub || sub === 'free' || sub === '0'));

    fetch('/api/leaderboard')
      .then((r) => {
        // Signed out (the session ran out): go and sign in again.
        if (r.status === 401) { router.replace('/student/login'); return null; }
        if (!r.ok) throw new Error("Fetch failed");
        return r.json();
      })
      .then((d: LeagueData | null) => { if (d) { setLeagueData(d); setWeekLoading(false); } })
      .catch((err) => { logError('[leaderboard] fetch weekly', err); setWeekLoading(false); });
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  // ── Check for promotion / demotion from last week ────────────────────────
  useEffect(() => {
    if (!studentId) return;

    fetch('/api/leaderboard/last-week')
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((d: LastWeekResult) => {
        setLastWeekData(d);
        setLastWeekLoaded(true);

        if (d.promoted && d.myPromotion) {
          const key = `leaderboard_promo_seen_${d.league?.weekStart ?? 'prev'}`;
          if (!localStorage.getItem(key)) {
            setPromoInfo({ from: d.myPromotion.from, to: d.myPromotion.to, myRank: d.myRank });
            setShowPromo(true);
          }
        } else if (d.demoted) {
          const key = `leaderboard_demote_seen_${d.league?.weekStart ?? 'prev'}`;
          if (!localStorage.getItem(key)) {
            setShowDemote(true);
          }
        }
      })
      .catch((err) => { logError('[leaderboard] fetch last-week', err); setLastWeekLoaded(true); });
  }, [studentId]);

  // ── Load all-time on first tap ────────────────────────────────────────────
  const loadAllTime = useCallback(() => {
    if (!studentId || allTimeLoaded) return;
    fetch('/api/leaderboard/all-time')
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((d) => { setAllTimeData(d); setAllTimeLoaded(true); })
      .catch((err) => { logError('[leaderboard] fetch all-time', err); setAllTimeLoaded(true); });
  }, [studentId, allTimeLoaded]);

  // ── IntersectionObserver for my-rank row ──────────────────────────────────
  const hasLeagueData = !!leagueData;
  useEffect(() => {
    if (!hasLeagueData || !myRowRef.current) return;
    const obs = new IntersectionObserver(
      ([entry]) => setMyRowVisible(entry.isIntersecting),
      { threshold: 0.5 },
    );
    obs.observe(myRowRef.current);
    return () => obs.disconnect();
  }, [hasLeagueData]);

  function dismissPromo() {
    const key = `leaderboard_promo_seen_${lastWeekData?.league?.weekStart ?? 'prev'}`;
    localStorage.setItem(key, '1');
    setShowPromo(false);
  }

  function dismissDemote() {
    const key = `leaderboard_demote_seen_${lastWeekData?.league?.weekStart ?? 'prev'}`;
    localStorage.setItem(key, '1');
    setShowDemote(false);
  }

  const myMember = useMemo(
    () => leagueData?.members.find((m) => m.isMe) ?? null,
    [leagueData?.members],
  );

  const openProfile = useCallback((id: string) => router.push(`/profile/${id}`), [router]);
  const setMyRow = useCallback((el: HTMLDivElement | null) => { myRowRef.current = el; }, []);

  return (
    <div className="min-h-screen bg-paper pb-24">

      {/* ── Promotion overlay ──────────────────────────────────────────── */}
      {showPromo && promoInfo && (
        <PromotionOverlay
          from={promoInfo.from}
          to={promoInfo.to}
          myRank={promoInfo.myRank}
          onDismiss={dismissPromo}
        />
      )}

      <PageHeader
        title={<><span aria-hidden="true">🏆 </span>League</>}
        subtitle="Earn XP and get promoted!"
        backHref="/progress"
      />

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">

        {/* ── Demotion banner ──────────────────────────────────────────── */}
        {showDemote && leagueData && (
          <DemotionBanner tier={leagueData.tier} onDismiss={dismissDemote} />
        )}

        {/* ── My progress | League ─────────────────────────────────────── */}
        <nav aria-label="Progress sections" className="flex gap-1 bg-soft border-2 border-line rounded-control p-1">
          <Link
            href="/progress"
            className="flex-1 min-h-[48px] flex items-center justify-center rounded-note border-2 border-transparent text-label font-extrabold text-ink-muted hover:text-ink transition-colors"
          >
            My progress
          </Link>
          <span
            aria-current="page"
            className="flex-1 min-h-[48px] flex items-center justify-center rounded-note bg-card border-2 border-ink text-label font-extrabold text-ink"
          >
            <span aria-hidden="true">🏆&nbsp;</span>League
          </span>
        </nav>

        {/* ── Status card ──────────────────────────────────────────────── */}
        <StatusCard league={leagueData} isLoading={weekLoading} />

        {/* ── Tab bar ──────────────────────────────────────────────────── */}
        <div className="flex gap-1 bg-soft border-2 border-line rounded-control p-1">
          {([
            { id: 'week', label: 'This Week' },
            { id: 'last', label: 'Last Week' },
            { id: 'all',  label: 'All Time'  },
          ] as const).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => {
                setTab(id);
                if (id === 'all') loadAllTime();
              }}
              className={`flex-1 min-h-[48px] rounded-note border-2 text-label font-extrabold transition-colors ${
                tab === id
                  ? 'bg-action border-ink text-white'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ── Tab content ──────────────────────────────────────────────── */}

        {/* This Week */}
        {tab === 'week' && (
          weekLoading ? (
            <LeagueListLoading />
          ) : !leagueData ? (
            <EmptyState
              title="Couldn't load league"
              line="Check your connection and try again."
              action={{ label: 'Retry', onClick: () => window.location.reload() }}
            />
          ) : (
            <div className="space-y-2">
              {leagueData.members.length === 0 ? (
                <EmptyState
                  title="No one here yet"
                  line="Practise some questions to join the league!"
                  action={{ label: 'Practise now', href: '/practice' }}
                />
              ) : null}
              {leagueData.members.map((m) => (
                <MemberRow
                  key={m.studentId}
                  member={m}
                  rank={m.rank}
                  total={leagueData.totalMembers}
                  promoteCount={leagueData.promoteCount}
                  demoteCount={leagueData.demoteCount}
                  isFree={isFree}
                  onOpen={openProfile}
                  rowRef={m.isMe ? setMyRow : undefined}
                />
              ))}
              {isFree && leagueData.myRank > 5 && (
                <FreeGate rank={leagueData.myRank} />
              )}
            </div>
          )
        )}

        {/* Last Week */}
        {tab === 'last' && (
          !lastWeekLoaded
            ? <LoadingState rows={6} label="Getting last week ready" />
            : <LastWeekTab data={lastWeekData} />
        )}

        {/* All Time */}
        {tab === 'all' && (
          <AllTimeTab data={allTimeData} isFree={isFree} myRank={leagueData?.myRank ?? 99} />
        )}
      </main>

      {/* ── Sticky my-rank bar ─────────────────────────────────────────── */}
      {tab === 'week' && (
        <StickyMyRankBar member={myMember} visible={!myRowVisible} />
      )}
    </div>
  );
}
