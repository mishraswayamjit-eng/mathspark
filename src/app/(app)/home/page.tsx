import Link from 'next/link';
import Sparky from '@/components/Sparky';
import AvatarLink from '@/components/shell/AvatarLink';
import ThenList from '@/components/home/ThenList';
import MilestoneCard from '@/components/home/MilestoneCard';
import HomeSignedOut from '@/components/home/HomeSignedOut';
import HomeRetry from '@/components/home/HomeRetry';
import NextActionCard from '@/components/home/NextActionCard';
import NudgeStrip from '@/components/home/NudgeStrip';
import HomeRefresher from '@/components/home/HomeRefresher';
import { getNextActions } from '@/lib/brain/nextAction';
import type { NextAction } from '@/lib/brain/nextAction';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { loadHomeData } from '@/lib/student/homeData';
import type { HomeData } from '@/lib/student/homeData';
import {
  greetingForIndia,
  isAppPath,
  isRecentWin,
  pickContinueTopic,
  reframePlanReason,
} from '@/lib/student/homeView';
import type { ContinueTopic } from '@/lib/student/homeView';
import { buildThenList } from '@/lib/student/thenList';
import type { PlanRow, ThenPrimary } from '@/lib/student/thenList';
import { STREAK_MILESTONES } from '@/lib/flashcardXP';
import { logError } from '@/lib/logger';
import { prisma } from '@/lib/db';
import { DAILY_CHALLENGE_KIND, dailyChallengeRefId } from '@/lib/dailyChallenge';
import PageHeader from '@/components/ui/PageHeader';
import Card, { cardClass } from '@/components/ui/Card';
import { buttonClass } from '@/components/ui/Button';

// Home ("Today") is rendered on the server with the child's data in the first
// response. It reads the session cookie, so it is per request and the response
// is private and never stored (Next sends `private, no-cache, no-store` for it).
export const dynamic = 'force-dynamic';
// NOTE: maxDuration is ignored on Vercel Hobby (10s hard limit). Only effective on Pro+.
export const maxDuration = 30;

const LEAGUE_EMOJI: Record<number, string> = { 1: '🥉', 2: '🥈', 3: '🥇', 4: '💎', 5: '👑' };

// Runs before first paint on a full page load. Plan ticks and the "milestone
// put away" choice live in localStorage, which the server cannot see; this
// applies them to the server-rendered HTML so nothing visibly swaps when React
// starts. On in-app navigation the client components do the same in a layout
// effect. Keys and `data-plan-*` attributes match ThenList.tsx and MilestoneCard.tsx.
// While the page is still arriving the same row can be in the document twice, so
// rows are counted once per id.
const RESTORE_SCRIPT = `(function(){try{
var d=new Date().toDateString();
var done=JSON.parse(localStorage.getItem('mathspark_plan_done_'+d)||'[]');
if(!(done instanceof Array)){done=[];}
var rows=document.querySelectorAll('[data-plan-id]');
var n=0,t=0,seen={};
for(var i=0;i<rows.length;i++){
var id=rows[i].getAttribute('data-plan-id');
var isDone=done.indexOf(id)!==-1;
if(isDone){rows[i].setAttribute('data-done','true');}
if(!seen[id]){seen[id]=1;t++;if(isDone){n++;}}
}
var c=document.querySelector('[data-plan-count]');
if(c&&t){c.textContent=n+'/'+t+' done';}
var a=document.querySelector('[data-plan-alldone]');
if(a&&t&&n>=t){a.removeAttribute('hidden');}
if(localStorage.getItem('mathspark_milestone_'+d)==='true'){
var m=document.querySelector('[data-milestone]');
if(m){m.setAttribute('hidden','');}
}
}catch(e){}})();`;

// ── Server-rendered pieces ────────────────────────────────────────────────────

function StatsBar({ data }: { data: HomeData }) {
  const leagueEmoji = LEAGUE_EMOJI[data.leagueTier] ?? '🥉';
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className="flex items-center gap-1.5 bg-card rounded-tile px-3 py-1.5 border-2 border-line min-h-[48px]">
        <span className="text-label" aria-hidden="true">🔥</span>
        {data.streak > 0 ? (
          <span className="text-label font-extrabold text-ink">
            {data.streak}
            <span className="sr-only">{data.streak === 1 ? ' day streak' : ' days streak'}</span>
          </span>
        ) : (
          <span className="text-label font-extrabold text-ink">
            <span aria-hidden="true">—</span>
            <span className="sr-only">No streak yet</span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 bg-card rounded-tile px-3 py-1.5 border-2 border-line min-h-[48px]">
        <span className="text-label" aria-hidden="true">⭐</span>
        <span className="text-label font-extrabold text-ink">{`${data.todayXP} XP`}</span>
      </div>
      <Link
        href="/leaderboard"
        className="flex items-center gap-1.5 bg-card rounded-tile px-3 py-1.5 border-2 border-line min-h-[48px]"
      >
        <span className="text-label" aria-hidden="true">{leagueEmoji}</span>
        <span className="text-label font-extrabold text-ink">
          {`${data.leagueName}${data.leagueRank ? ` #${data.leagueRank}` : ''}`}
        </span>
      </Link>
    </div>
  );
}

// "Next up" when the rules have no suggestion: the topic to carry on with, or a
// welcome for a child who has not practised yet. Same shape as NextActionCard.
function HeroCard({ continueTopic }: { continueTopic: ContinueTopic | null }) {
  return (
    <section aria-label="What to do next" className={cardClass({ pop: true })}>
      <p className="text-caption text-ink-muted">Next up for you</p>
      <div className="flex items-start gap-3 mt-1">
        {continueTopic ? (
          <span className="text-3xl shrink-0" aria-hidden="true">{continueTopic.emoji}</span>
        ) : (
          <div className="shrink-0">
            <Sparky mood="happy" size={48} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-title text-ink leading-tight">
            {continueTopic ? `Carry on with ${continueTopic.topicName}` : 'Welcome to MathSpark!'}
          </h2>
          <p className="text-body text-ink-muted leading-snug mt-1">
            {continueTopic
              ? continueTopic.reason || 'Pick up where you left off.'
              : 'Pick a topic and try your first few questions.'}
          </p>
        </div>
      </div>
      <Link
        href={continueTopic ? continueTopic.url : '/chapters'}
        className={buttonClass({ full: true, className: 'mt-3' })}
      >
        {continueTopic ? "Let's go" : 'Start'} <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function HomePage() {
  // No child session on the server. A tiny client component decides between
  // /student/login (this device has been signed in before) and /start (new
  // visitor), because only the browser can tell those apart.
  // The check throws when the database cannot confirm the account (see
  // studentAuth). That is not "signed out": offer the retry screen instead.
  let studentId: string | null = null;
  try {
    studentId = await getAuthenticatedStudentId();
  } catch (err) {
    logError('[home] could not confirm the signed-in child', err);
    return <HomeRetry />;
  }
  if (!studentId) return <HomeSignedOut />;

  let data: HomeData | null = null;
  let actions: NextAction[] = [];
  let loadFailed = false;
  try {
    // One after the other, on purpose. `loadHomeData` brings the stored
    // analytics up to date (the child may just have practised); the suggestion
    // reads those analytics, so it must not start before they are written.
    // Side by side, the card was always one visit behind the plan.
    data = await loadHomeData(studentId);
    if (data) {
      // The suggestion is an extra: if it cannot be worked out, Home still shows.
      actions = await getNextActions(studentId, { limit: 3 }).catch((err) => {
        logError('[home] could not work out the next action', err);
        return [] as NextAction[];
      });
    }
  } catch (err) {
    logError('[home] could not load home data', err);
    loadFailed = true;
  }
  if (loadFailed) return <HomeRetry />;

  // Has today's Daily Challenge been finished? Only changes what its row says,
  // so if this cannot be read the row simply offers the challenge as usual.
  const dailyDone = await prisma.contentView
    .findFirst({
      where: { studentId, kind: DAILY_CHALLENGE_KIND, refId: dailyChallengeRefId() },
      select: { id: true },
    })
    .then((row) => row !== null)
    .catch((err) => {
      logError('[home] could not read the daily challenge state', err);
      return false;
    });
  // A valid cookie for a student who no longer exists: treat as signed out.
  if (!data) return <HomeSignedOut />;

  const { student, streak, todayCorrect } = data;
  const recentActivity = Array.isArray(data.recentActivity) ? data.recentActivity : [];
  const greeting = greetingForIndia(new Date());
  const surfaceNarration =
    data.surfacePlan && typeof data.surfacePlan.narration === 'string' && data.surfacePlan.narration.trim()
      ? data.surfacePlan.narration.trim()
      : null;

  const continueTopic = pickContinueTopic(data);

  // Only on the day the milestone is reached: the streak now carries over to the
  // next morning, and yesterday's milestone must not be cheered a second time.
  const milestone = data.practisedToday
    ? STREAK_MILESTONES.find((m) => m.days === streak) ?? null
    : null;

  // One cheer at a time: a milestone reached today comes before a recent win.
  const recentWin = recentActivity[0];
  const showRecentWin = !milestone && !!recentWin && recentWin.pct >= 85 && isRecentWin(recentWin.timeAgo);

  // Today's plan, with links that stay inside the app.
  const planRows: PlanRow[] = (Array.isArray(data.dailyPlan) ? data.dailyPlan : []).map((item) => {
    const topicId = typeof item.topicId === 'string' && item.topicId ? item.topicId : undefined;
    return {
      // What the row is ABOUT, not its place in the list: after practice the
      // plan is worked out again, and a tick must not move on to a new topic
      // that happens to take the same place.
      id: topicId ? `${String(item.type ?? 'practice')}:${topicId}` : String(item.id),
      action: String(item.action ?? ''),
      type: String(item.type ?? 'practice'),
      targetUrl: isAppPath(item.targetUrl) ? item.targetUrl : '/chapters',
      reason: reframePlanReason(String(item.reason ?? '')),
      estimatedMins: Number(item.estimatedMins) || 0,
      topicId,
    };
  });

  // One path: the "Next up" card is the first action (or, with no suggestion,
  // the topic to continue), and "Then" is what is left of the other actions and
  // the plan once anything the card already offers has been taken out.
  const firstAction = actions.length > 0 ? actions[0] : null;
  const primary: ThenPrimary | null = firstAction
    ? { href: firstAction.href, topicId: firstAction.nodeId, kind: firstAction.actionType }
    : continueTopic
      ? { href: continueTopic.url, topicId: continueTopic.topicId, kind: 'practice' }
      : null;
  const thenItems = buildThenList(primary, actions.slice(1), planRows);

  return (
    <div className="min-h-screen bg-paper pb-24">

      {/* ── Header: greeting + avatar ─────────────────────────────────── */}
      <PageHeader
        title={<>{greeting}, {student.name}! <span aria-hidden="true">🌟</span></>}
        subtitle={
          <>
            {`Grade ${student.grade}`}
            {streak > 0 && (
              <>
                {' · '}
                <span aria-hidden="true">🔥 </span>
                {`${streak} day streak`}
              </>
            )}
          </>
        }
        avatar
      />

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">

        {/* ── 1. Next up: the one thing to do, picked from the child's own practice ── */}
        {firstAction
          ? <NextActionCard actions={actions} surface="home" primaryOnly />
          : <HeroCard continueTopic={continueTopic} />}

        {/* ── 2. Narration + stats ────────────────────────────────────── */}
        <section className="space-y-2.5">
          <p className="text-label text-ink-muted">
            {surfaceNarration
              ?? `${todayCorrect > 0 ? `${todayCorrect} correct today · ` : ''}Ready to practise?`}
          </p>
          <StatsBar data={data} />
        </section>

        {/* ── 3. One cheer: a streak milestone (the day it is reached) or a recent win ── */}
        {milestone && (
          <MilestoneCard
            emoji={milestone.emoji}
            title={milestone.title}
            description={milestone.description}
            streak={streak}
          />
        )}
        {showRecentWin && (
          <Card accent="success">
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                <Sparky mood="happy" size={44} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display text-title text-ink">
                  You aced {recentWin.topicName}! <span aria-hidden="true">🎉</span>
                </p>
                <p className="text-label text-ink-muted">
                  {`${recentWin.correct}/${recentWin.attempted} correct · ${recentWin.pct}%`}
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* ── 4. Then: up to three more things, and the Daily Challenge last ── */}
        <ThenList items={thenItems} dailyDone={dailyDone} />

        {/* ── 5. One gentle nudge at most ─────────────────────────────── */}
        <NudgeStrip nudges={Array.isArray(data.nudges) ? data.nudges : []} />

        {/* ── Trial note (only while a trial is running): small, and last ── */}
        {student.trialActive && student.trialDaysLeft !== null && (
          <div className="bg-hint border-2 border-hint-ink rounded-card px-4 py-2 flex items-center justify-between gap-3">
            <p className="text-hint-ink text-label">
              <span aria-hidden="true">🎉 </span>
              <span className="font-extrabold">Pro trial:</span>{' '}
              {`${student.trialDaysLeft} ${student.trialDaysLeft === 1 ? 'day' : 'days'} left`}
            </p>
            <Link
              href="/pricing"
              className="text-caption text-ink bg-card border-2 border-ink rounded-full px-3 min-h-[48px] flex items-center shrink-0"
            >
              Upgrade <span aria-hidden="true">&nbsp;→</span>
            </Link>
          </div>
        )}

      </div>

      {/* Asks the server for this page again when the child comes back to an old copy of it. */}
      <HomeRefresher token={String(Date.now())} />

      {/* Restores localStorage-only state (plan ticks, milestone) before first paint. */}
      <script dangerouslySetInnerHTML={{ __html: RESTORE_SCRIPT }} />
    </div>
  );
}
