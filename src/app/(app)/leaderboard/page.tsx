'use client';

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { LeagueData, LastWeekResult } from '@/types';
import { logError } from '@/lib/logger';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import LeaderboardScreen, { type AllTimeData, type LeagueTab } from './LeagueParts';

// ── Main page ─────────────────────────────────────────────────────────────────

export default function LeaderboardPage() {
  const router = useRouter();

  const [studentId, setStudentId] = useState<string | null>(null);
  const [tab,       setTab]       = useState<LeagueTab>('week');

  // This-week data
  const [leagueData,  setLeagueData]  = useState<LeagueData | null>(null);
  const [weekLoading, setWeekLoading] = useState(true);

  // Last-week data
  const [lastWeekData,    setLastWeekData]    = useState<LastWeekResult | null>(null);
  const [lastWeekLoaded,  setLastWeekLoaded]  = useState(false);

  // All-time data
  const [allTimeData,   setAllTimeData]   = useState<AllTimeData | null>(null);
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

  const onTab = useCallback((id: LeagueTab) => {
    setTab(id);
    if (id === 'all') loadAllTime();
  }, [loadAllTime]);

  return (
    <LeaderboardScreen
      tab={tab}
      onTab={onTab}
      leagueData={leagueData}
      weekLoading={weekLoading}
      lastWeekData={lastWeekData}
      lastWeekLoaded={lastWeekLoaded}
      allTimeData={allTimeData}
      isFree={isFree}
      showDemote={showDemote}
      onDismissDemote={dismissDemote}
      promo={showPromo && promoInfo ? promoInfo : null}
      onDismissPromo={dismissPromo}
      myMember={myMember}
      myRowVisible={myRowVisible}
      setMyRow={setMyRow}
      onOpenProfile={openProfile}
    />
  );
}
