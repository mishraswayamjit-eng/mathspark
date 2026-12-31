'use client';

import React, { useCallback, useRef, useState, type ReactNode, type Ref } from 'react';
import Confetti from '@/components/Confetti';
import Sparky from '@/components/Sparky';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Panes from '@/components/ui/Panes';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import IconButton from '@/components/ui/IconButton';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import Highlight from '@/components/ui/Highlight';
import Stamp from '@/components/ui/Stamp';
import { StatusPill } from '@/components/ui/ListRow';
import type { RowTone } from '@/components/ui/ListRow';
import type { LeagueData, LeagueMember, LastWeekResult } from '@/types';
import { ProgressSwitch } from '../progress/ProgressView';

// The League screen's pieces (Notebook look), without the data loading
// (page.tsx does that), so the dev story page can show them with sample data.
//
//   Phone     the switch to My progress, the league card, the three tabs and
//             the ranked list; a "my rank" bar above the tabs when the child's
//             own row is scrolled away.
//   Tablet    two panes: the tabs and list on the left; the league card and the
//             top three of the week (as notebook stamps) on the right.
//   Laptop    the same, wider. The "my rank" bar sits inside the content area.
//
// Copy is kind at every rank: a low place is "keep practising", never a
// telling-off.

// ── Tier metadata ─────────────────────────────────────────────────────────────
// The tier is told apart by its name and the colour of its drawn badge.

export const TIER_NAMES: Record<number, string> = {
  1: 'Bronze', 2: 'Silver', 3: 'Gold', 4: 'Diamond', 5: 'Champion',
};

const TIER_META: Record<number, { tone: RowTone; icon: IconTone }> = {
  1: { tone: 'neutral', icon: 'hint' },
  2: { tone: 'neutral', icon: 'none' },
  3: { tone: 'hint', icon: 'star' },
  4: { tone: 'strong', icon: 'action' },
  5: { tone: 'strong', icon: 'sparky' },
};

/** The league badge: a drawn league icon in the tier's colour. */
export function TierBadge({ tier, size = 26 }: { tier: number; size?: number }) {
  const meta = TIER_META[tier] ?? TIER_META[1];
  return <Icon name="league" size={size} tone={meta.icon} />;
}

/** Weekly awards: a drawn icon and a name. Shared with the public profile. */
export const AWARD_META: Record<string, { icon: IconName; name: string }> = {
  most_improved: { icon: 'rocket', name: 'Most improved' },
  speed_demon: { icon: 'speed', name: 'Speed demon' },
  accuracy_king: { icon: 'target', name: 'Accuracy king' },
  explorer: { icon: 'search', name: 'Explorer' },
};

export function awardMeta(type: string): { icon: IconName; name: string } {
  return AWARD_META[type] ?? { icon: 'badge', name: type };
}

/** One award as a row with its drawn icon on a star-yellow tile. */
export function AwardRow({ type, value }: { type: string; value: string }) {
  const meta = awardMeta(type);
  return (
    <Card accent="star" pad="sm" className="flex items-center gap-3">
      <span className="w-11 h-11 rounded-tile border-2 border-[color:var(--color-sticker-edge)] bg-hint grid place-items-center text-ink shrink-0" aria-hidden="true">
        <Icon name={meta.icon} size={26} tone="star" />
      </span>
      <div className="min-w-0">
        <p className="text-label font-extrabold text-ink">{meta.name}</p>
        <p className="text-caption text-ink-muted">{value}</p>
      </div>
    </Card>
  );
}

// ── Avatar ────────────────────────────────────────────────────────────────────

/**
 * White on a stored avatar colour can be faint (orange, amber): the initial is
 * drawn in white or ink, whichever stands out more. The better of the two is
 * always at least 3.7:1, so a large, bold initial (19px and up) passes AA.
 * Colours that are not #rrggbb keep white.
 */
export function initialOnColour(color: string): 'text-white' | 'text-ink' {
  const m = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return 'text-white';
  const n = parseInt(m[1], 16);
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  // Ink is var(--color-ink), #1d2a4d: relative luminance 0.0237.
  const onWhite = 1.05 / (lum + 0.05);
  const onInk = (lum + 0.05) / (0.0237 + 0.05);
  return onWhite >= onInk ? 'text-white' : 'text-ink';
}

export const Avatar = React.memo(function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  const initial = name ? name[0].toUpperCase() : '?';
  return (
    <span
      className={`rounded-full flex items-center justify-center font-extrabold ${initialOnColour(color)} border-2 border-[color:var(--color-sticker-edge)] shrink-0`}
      // The child's own stored avatar colour.
      style={{ width: size, height: size, backgroundColor: color, fontSize: Math.max(19, size * 0.5) }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
});

/** The loader shown in place of the list while this week's league loads. */
export function LeagueListLoading() {
  return <LoadingState rows={6} label="Getting your league ready" />;
}

// ── Rank mark ─────────────────────────────────────────────────────────────────

const MEDAL_FILL = ['bg-star', 'bg-soft', 'bg-hint'];

/** The top three get a drawn rosette with the place in it; everyone else "#n". */
function RankMark({ rank }: { rank: number }) {
  if (rank <= 3) {
    return (
      <span className="w-9 shrink-0 grid place-items-center">
        <span
          className={`w-8 h-8 rounded-full border-2 border-[color:var(--color-sticker-edge)] shadow-hard-xs grid place-items-center font-display text-label text-ink ${MEDAL_FILL[rank - 1]}`}
          aria-hidden="true"
        >
          {rank}
        </span>
        <span className="sr-only">#{rank}</span>
      </span>
    );
  }
  return <span className="w-9 shrink-0 text-center text-label font-extrabold text-ink-muted">#{rank}</span>;
}

// ── Rank row ──────────────────────────────────────────────────────────────────
// Built here, not with ListRow: a league row needs an avatar, a rank mark, a ref
// (for the "my rank" bar) and the blurred state, which ListRow does not have.

type RowLook = 'plain' | 'promo' | 'keep';

export const RankRow = React.memo(function RankRow({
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
    'w-full text-left flex items-center gap-3 rounded-card border-2 px-3 py-2.5 min-h-[64px] tab:px-4',
    isMe ? 'border-[color:var(--card-line-strong)] ui-row-pop' : 'border-[color:var(--card-line)] shadow-card',
    look === 'keep' ? 'bg-hint' : look === 'promo' ? 'bg-soft' : 'bg-card',
    onClick ? 'hover:border-line-strong transition-[border-color,transform] duration-150 active:scale-[0.98]' : '',
  ].filter(Boolean).join(' ');
  const subColour = look === 'keep' ? 'text-hint-ink' : 'text-ink-muted';

  const inner = (
    <>
      <RankMark rank={rank} />
      <Avatar name={name} color={avatarColor} size={isTop3 ? 44 : 36} />
      <span className="flex-1 min-w-0">
        <span className={`block font-extrabold truncate text-ink ${isTop3 ? 'text-body' : 'text-label'}`}>
          {isMe ? <Highlight>{name}</Highlight> : name} {isMe && <span className="text-caption">(you)</span>}
          {nameExtra}
        </span>
        <span className={`flex flex-wrap items-center gap-x-1 text-caption [--icon-fill:transparent] ${subColour}`}>{sub}</span>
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

// ── League card ───────────────────────────────────────────────────────────────

/** Where the child stands, in kind words: a drawn icon and one line. */
function zoneLine(myRank: number, total: number, promo: number, demote: number): { icon: IconName; text: string } {
  if (myRank <= promo) return { icon: 'rocket', text: 'Promotion zone! Keep it up!' };
  if (myRank > total - demote) return { icon: 'streak', text: 'A few more questions will keep you in this league!' };
  if (myRank <= Math.ceil(total / 2)) return { icon: 'target', text: 'Mid-table — push for promotion!' };
  return { icon: 'star', text: 'You can climb higher!' };
}

export function StatusCard({ league, isLoading }: { league: LeagueData | null; isLoading: boolean }) {
  if (isLoading) {
    return <LoadingState rows={1} shape="card" label="Getting your league ready" />;
  }
  if (!league) return null;

  const tier = league.tier;
  const meta = TIER_META[tier] ?? TIER_META[1];
  const zone = zoneLine(league.myRank, league.totalMembers, league.promoteCount, league.demoteCount);

  return (
    <Card pop tape>
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-14 h-14 rounded-tile border-2 border-[color:var(--color-sticker-edge)] bg-soft grid place-items-center text-ink shrink-0" aria-hidden="true">
          <TierBadge tier={tier} size={34} />
        </span>
        <div className="flex-1 min-w-[8.5rem]">
          <p className="font-display text-title text-ink">{league.leagueName} League</p>
          <p className="text-label text-ink-muted">
            #{league.myRank} of {league.totalMembers} · {league.myWeeklyXP.toLocaleString()} XP this week
          </p>
        </div>
        <StatusPill label={`Tier ${tier}/5`} tone={meta.tone} />
      </div>
      <p className="mt-3 text-label text-ink flex items-start gap-2">
        <Icon name={zone.icon} size={22} tone="sparky" className="mt-0.5" />
        <span>{zone.text}</span>
      </p>
    </Card>
  );
}

// ── Top three of the week (wide screens) ───────────────────────────────────────

const PLACE_WORD = ['1st', '2nd', '3rd'];

/** The week's top three as notebook stamps, the winner in the middle. Tablet and laptop only. */
export function TopThree({ members }: { members: LeagueMember[] }) {
  const top = [...members].sort((a, b) => a.rank - b.rank).slice(0, 3);
  if (top.length === 0) return null;
  // Second, first, third, as on a podium.
  const order = top.length === 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : [top[0]];
  return (
    <section aria-labelledby="league-top-three" className="hidden tab:block">
      <div id="league-top-three">
        <SectionTitle size="title">Top three this week</SectionTitle>
      </div>
      <ol className="mt-3 grid grid-cols-3 gap-2 items-end">
        {order.map((m) => {
          const place = Math.min(3, Math.max(1, m.rank));
          return (
            <li
              key={m.studentId}
              className={`min-w-0 flex flex-col items-center text-center gap-1.5 bg-card border-2 rounded-card px-1.5 pt-3 pb-2.5 ${
                m.rank === 1 ? 'border-line-strong shadow-hard-sm pb-5' : 'border-line'
              }`}
            >
              <Avatar name={m.displayName} color={m.avatarColor} size={m.rank === 1 ? 48 : 40} />
              <span className="w-full text-label font-extrabold text-ink truncate">
                {m.isMe ? <Highlight>{m.displayName}</Highlight> : m.displayName}
              </span>
              <span className="text-caption text-ink-muted">{m.weeklyXP.toLocaleString()} XP</span>
              <Stamp tone={m.rank === 1 ? 'star' : 'ink'}>{PLACE_WORD[place - 1]}</Stamp>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ── Member row (this week) ────────────────────────────────────────────────────

export const MemberRow = React.memo(function MemberRow({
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
  const isTop3 = rank <= 3;
  const isPromoZone = rank <= promoteCount;
  const isDangerZone = !isPromoZone && rank > total - demoteCount;
  // Only a child on the free plan (and only while payments are switched on)
  // has the lower rows hidden. Their own row is always readable.
  const blurred = isFree && rank > 5 && !member.isMe;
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
          {isPromoZone && !isTop3 && <><Icon name="rocket" size={16} />Promotion zone ·</>}
          {isDangerZone && <><Icon name="streak" size={16} />Keep practising ·</>}{' '}
          {member.weeklyXP.toLocaleString()} XP
        </>
      }
      end={isTop3 ? (
        <span className="shrink-0 rounded-full bg-star text-ink border-2 border-[color:var(--fill-outline)] px-2.5 py-0.5 text-caption font-extrabold whitespace-nowrap">
          {member.weeklyXP.toLocaleString()} XP
        </span>
      ) : undefined}
    />
  );
});

// ── Free gate ─────────────────────────────────────────────────────────────────

export function FreeGate({ rank }: { rank: number }) {
  return (
    <Card accent="star" className="text-center">
      <span className="mx-auto mb-2 w-12 h-12 rounded-full border-2 border-[color:var(--color-sticker-edge)] bg-hint grid place-items-center text-ink" aria-hidden="true">
        <Icon name="lock" size={26} tone="star" />
      </span>
      <p className="font-display text-title text-ink">You&apos;re #{rank} — see your full rank!</p>
      <p className="text-label text-ink-muted mt-1 mb-3">
        Upgrade to see all {rank > 5 ? rank - 5 : 0}+ members below you and track your league position.
      </p>
      <Button variant="reward" href="/pricing" iconEnd="rocket">Upgrade to Pro</Button>
    </Card>
  );
}

// ── Sticky my-rank bar ────────────────────────────────────────────────────────
// Fixed above the phone tabs (--shell-bottom), beside the rail or sidebar
// (--shell-left), and inset by the same padding as the content, so on a tablet
// or laptop it sits under the list, inside the content area. `data-sticky-bar`
// lifts the floating Sparky button above it (see SparkyWidget).

export function StickyMyRankBar({ member, visible }: { member: LeagueMember | null; visible: boolean }) {
  if (!member || !visible) return null;
  return (
    <div data-sticky-bar="" className="fixed z-30 left-[var(--shell-left,0px)] right-0 bottom-[calc(max(var(--shell-bottom,0px),env(safe-area-inset-bottom,0px))_+_8px)] px-4 tab:pl-[72px] tab:pr-11 lap:pl-[108px] lap:pr-[60px] pointer-events-none">
      <div className="w-full tab:max-w-[520px] lap:max-w-[640px] pointer-events-auto">
        <div className="flex items-center gap-3 bg-card rounded-card ui-row-pop border-2 border-line-strong px-4 py-2.5">
          <Avatar name={member.displayName} color={member.avatarColor} size={32} />
          <div className="flex-1 min-w-0">
            <p className="text-label font-extrabold text-ink truncate">
              <Highlight>{member.displayName}</Highlight> (you)
            </p>
            <p className="text-caption text-ink-muted">#{member.rank} · {member.weeklyXP.toLocaleString()} XP</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Promotion overlay ─────────────────────────────────────────────────────────

export function PromotionOverlay({
  from, to, myRank, onDismiss,
}: {
  from: string; to: string; myRank: number | null; onDismiss: () => void;
}) {
  const [showConfetti, setShowConfetti] = useState(true);
  const toTier = Number(Object.keys(TIER_NAMES).find((k) => TIER_NAMES[Number(k)] === to) ?? 0);
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onDismiss);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/70 px-6 focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promotion-title"
    >
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}
      <Card pop pad="lg" className="w-full max-w-sm text-center animate-card-pop">
        <div className="flex justify-center mb-2">
          <Sparky mood="cheering" size={96} />
        </div>
        <h2 id="promotion-title" className="font-display text-heading text-ink mb-1">You&apos;ve been promoted!</h2>
        {myRank && (
          <p className="text-label text-ink-muted mb-2">Finished #{myRank} in {from} League</p>
        )}
        <p className="inline-flex items-center gap-2 rounded-control border-2 border-[color:var(--card-line-strong)] bg-hint text-hint-ink px-4 py-3 mb-5 font-display text-title">
          {toTier > 0 ? <TierBadge tier={toTier} /> : null}
          Welcome to {to} League!
        </p>
        <Button full onClick={onDismiss} iconEnd="arrow-right">Continue</Button>
      </Card>
    </div>
  );
}

// ── Demotion banner ───────────────────────────────────────────────────────────

export function DemotionBanner({ tier, onDismiss }: { tier: number; onDismiss: () => void }) {
  const tierName = TIER_NAMES[tier] ?? 'Bronze';
  return (
    <div className="ui-hint flex items-center gap-3">
      <TierBadge tier={tier} />
      <p className="flex-1 text-label">
        You&apos;re in {tierName} League this week. Keep practising and you&apos;ll climb back up!
      </p>
      <IconButton label="Close this message" icon="close" onClick={onDismiss} />
    </div>
  );
}

// ── Last-week tab ─────────────────────────────────────────────────────────────

export function LastWeekTab({ data }: { data: LastWeekResult | null }) {
  if (!data) {
    return (
      <EmptyState
        icon="calendar"
        title="No last-week data yet"
        line="Keep playing and check back after Sunday!"
      />
    );
  }

  const { league, awards } = data;

  return (
    <div className="space-y-5">
      {awards.length > 0 && (
        <section className="space-y-2">
          <SectionTitle size="title">Your awards</SectionTitle>
          <div className="grid grid-cols-1 gap-2 lap:grid-cols-2">
            {awards.map((a, i) => (
              <AwardRow key={i} type={a.awardType} value={a.value} />
            ))}
          </div>
        </section>
      )}

      {league ? (
        <section className="space-y-2">
          <SectionTitle size="title">Last week — {league.leagueName} League</SectionTitle>
          {league.members.map((m, i) => (
            <RankRow
              key={m.studentId}
              rank={m.rank ?? i + 1}
              name={m.displayName}
              avatarColor={m.avatarColor}
              isMe={m.isMe}
              nameExtra={
                <>
                  {m.promoted && <span className="ml-1 text-caption text-ink-muted">Promoted</span>}
                  {m.demoted && <span className="ml-1 text-caption text-hint-ink">Moved down</span>}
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

export interface AllTimeMember {
  studentId: string;
  displayName: string;
  avatarColor: string;
  totalXP: number;
  tier: number;
  rank: number;
  isMe: boolean;
}

export interface AllTimeData {
  members: AllTimeMember[];
  myEntry: AllTimeMember | null;
}

export function AllTimeTab({ data, isFree, myRank }: { data: AllTimeData | null; isFree: boolean; myRank: number }) {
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
          nameExtra={<span className="ml-1 inline-flex align-middle" aria-hidden="true"><TierBadge tier={m.tier} size={20} /></span>}
          sub={<>{m.totalXP.toLocaleString()} lifetime XP</>}
        />
      ))}

      {isFree && myRank > 5 && <FreeGate rank={myRank} />}

      {myEntry && !members.find((m) => m.isMe) && (
        <section className="pt-2 space-y-2">
          <SectionTitle size="title">Your position</SectionTitle>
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

// ── Tabs ──────────────────────────────────────────────────────────────────────

export type LeagueTab = 'week' | 'last' | 'all';

const TABS: ReadonlyArray<{ id: LeagueTab; label: string }> = [
  { id: 'week', label: 'This Week' },
  { id: 'last', label: 'Last Week' },
  { id: 'all', label: 'All Time' },
];

function TabBar({ tab, onTab }: { tab: LeagueTab; onTab: (id: LeagueTab) => void }) {
  return (
    <div className="flex gap-1 bg-soft border-2 border-[color:var(--card-line)] rounded-[var(--segment-shape)] p-1">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={tab === id}
          onClick={() => onTab(id)}
          className={`flex-1 min-h-[48px] rounded-[var(--segment-item-shape)] border-2 text-label font-extrabold transition-colors ${
            tab === id
              ? 'bg-action border-[color:var(--fill-outline)] text-white shadow-hard-xs'
              : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// ── Frame and screen ──────────────────────────────────────────────────────────

/** Wide page with the League header; the page, its skeleton and the story use it. */
export function LeagueFrame({ children }: { children: ReactNode }) {
  return (
    <WidePage className="max-w-[1100px] min-h-screen pb-28 tab:pb-24">
      <PageHeader title="League" subtitle="Earn XP and get promoted!" backHref="/progress" />
      <div className="px-4 pt-4 tab:pt-1 space-y-4">{children}</div>
    </WidePage>
  );
}

/** The two panes: list on the left, league card on the right (stacked on a phone, card first). */
export function LeaguePanes({ list, side }: { list: ReactNode; side: ReactNode }) {
  return (
    <Panes
      main={list}
      side={side}
      tab="minmax(0,1.4fr) minmax(250px,1fr)"
      lap="minmax(0,1fr) 360px"
      phoneOrder={['side', 'main']}
    />
  );
}

export interface LeaderboardScreenProps {
  tab: LeagueTab;
  onTab: (id: LeagueTab) => void;
  leagueData: LeagueData | null;
  weekLoading: boolean;
  lastWeekData: LastWeekResult | null;
  lastWeekLoaded: boolean;
  allTimeData: AllTimeData | null;
  isFree: boolean;
  showDemote: boolean;
  onDismissDemote: () => void;
  /** Set while the promotion overlay is showing. */
  promo: { from: string; to: string; myRank: number | null } | null;
  onDismissPromo: () => void;
  myMember: LeagueMember | null;
  myRowVisible: boolean;
  setMyRow: (el: HTMLDivElement | null) => void;
  onOpenProfile: (studentId: string) => void;
}

export default function LeaderboardScreen({
  tab,
  onTab,
  leagueData,
  weekLoading,
  lastWeekData,
  lastWeekLoaded,
  allTimeData,
  isFree,
  showDemote,
  onDismissDemote,
  promo,
  onDismissPromo,
  myMember,
  myRowVisible,
  setMyRow,
  onOpenProfile,
}: LeaderboardScreenProps) {
  const list = (
    <div className="space-y-4">
      <TabBar tab={tab} onTab={onTab} />

      {/* This Week */}
      {tab === 'week' && (
        weekLoading ? (
          <LeagueListLoading />
        ) : !leagueData ? (
          <EmptyState
            mood="thinking"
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
                onOpen={onOpenProfile}
                rowRef={m.isMe ? setMyRow : undefined}
              />
            ))}
            {isFree && leagueData.myRank > 5 && <FreeGate rank={leagueData.myRank} />}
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
    </div>
  );

  const side = (
    <div className="space-y-6 tab:sticky tab:top-6">
      <StatusCard league={leagueData} isLoading={weekLoading} />
      {leagueData && leagueData.members.length > 0 ? <TopThree members={leagueData.members} /> : null}
    </div>
  );

  return (
    <>
      {/* ── Promotion overlay ── */}
      {promo && (
        <PromotionOverlay from={promo.from} to={promo.to} myRank={promo.myRank} onDismiss={onDismissPromo} />
      )}

      <LeagueFrame>
        <ProgressSwitch current="league" />

        {/* ── Demotion banner ── */}
        {showDemote && leagueData && <DemotionBanner tier={leagueData.tier} onDismiss={onDismissDemote} />}

        <LeaguePanes list={list} side={side} />
      </LeagueFrame>

      {/* ── Sticky my-rank bar ── */}
      {tab === 'week' && <StickyMyRankBar member={myMember} visible={!myRowVisible} />}
    </>
  );
}
