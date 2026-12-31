import ThenList from '@/components/home/ThenList';
import MilestoneCard from '@/components/home/MilestoneCard';
import HomeSignedOut from '@/components/home/HomeSignedOut';
import HomeRetry from '@/components/home/HomeRetry';
import HomeHero from '@/components/home/HomeHero';
import LookNote from '@/components/look/LookNote';
import NudgeStrip from '@/components/home/NudgeStrip';
import HomeRefresher from '@/components/home/HomeRefresher';
import { HomeGrid, HomeDoodle } from '@/components/home/HomeLayout';
import {
  Greeting,
  RecentWinCard,
  SparkyNote,
  StatsChips,
  TrialNote,
  dateForIndia,
} from '@/components/home/HomeParts';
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
import { THEN_LIST_MAX, buildThenList } from '@/lib/student/thenList';
import type { PlanRow, ThenPrimary } from '@/lib/student/thenList';
import { STREAK_MILESTONES } from '@/lib/flashcardXP';
import { logError } from '@/lib/logger';
import { prisma } from '@/lib/db';
import { DAILY_CHALLENGE_KIND, dailyChallengeRefId } from '@/lib/dailyChallenge';
import { WidePage } from '@/components/ui/PageColumn';

// Home ("Today") is rendered on the server with the child's data in the first
// response. It reads the session cookie, so it is per request and the response
// is private and never stored (Next sends `private, no-cache, no-store` for it).
export const dynamic = 'force-dynamic';
// NOTE: maxDuration is ignored on Vercel Hobby (10s hard limit). Only effective on Pro+.
export const maxDuration = 30;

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
      // The hero plus up to three "Then" rows, all ranked by the one topic score.
      actions = await getNextActions(studentId, { limit: 1 + THEN_LIST_MAX }).catch((err) => {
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

  // One nudge at most, and never about a topic the hero or a "Then" row already offers.
  const onScreen: string[] = [];
  if (primary && primary.topicId) onScreen.push(primary.topicId);
  thenItems.forEach((item) => { if (item.topicId) onScreen.push(item.topicId); });
  const nudges = (Array.isArray(data.nudges) ? data.nudges : []).filter(
    (n) => !n.topicId || onScreen.indexOf(n.topicId) === -1,
  );

  const sparkyLine =
    surfaceNarration ?? `${todayCorrect > 0 ? `${todayCorrect} correct today · ` : ''}Ready to practise?`;

  return (
    <WidePage>
      <HomeGrid
        doodle={<HomeDoodle />}
        greeting={
          <>
            <Greeting
              greeting={greeting}
              name={student.name}
              grade={student.grade}
              date={dateForIndia(new Date())}
            />
            {/* Once, for a child who has not chosen a look yet (nothing while LOOK_CHOOSER is off). */}
            <LookNote />
          </>
        }
        next={
          /* ── Next up: the one thing to do, picked from the child's own practice ── */
          <HomeHero actions={actions} continueTopic={continueTopic} />
        }
        stats={
          <>
            <StatsChips
              streak={data.streak}
              todayXP={data.todayXP}
              leagueName={data.leagueName}
              leagueRank={data.leagueRank}
            />

            {/* ── One cheer: a streak milestone (the day it is reached) or a recent win ── */}
            {milestone && (
              <MilestoneCard
                title={milestone.title}
                description={milestone.description}
                streak={streak}
              />
            )}
            {showRecentWin && (
              <RecentWinCard
                topicName={recentWin.topicName}
                correct={recentWin.correct}
                attempted={recentWin.attempted}
                pct={recentWin.pct}
              />
            )}
          </>
        }
        then={
          /* ── Then: up to three more things, and the Daily Challenge last ── */
          <ThenList items={thenItems} dailyDone={dailyDone} />
        }
        sparky={
          <>
            <SparkyNote text={sparkyLine} />

            {/* ── One gentle nudge at most ── */}
            <NudgeStrip nudges={nudges} />

            {/* ── Trial note (only while a trial is running): small, and last ── */}
            {student.trialActive && student.trialDaysLeft !== null && (
              <TrialNote daysLeft={student.trialDaysLeft} />
            )}
          </>
        }
      />

      {/* Asks the server for this page again when the child comes back to an old copy of it. */}
      <HomeRefresher token={String(Date.now())} />

      {/* Restores localStorage-only state (plan ticks, milestone) before first paint. */}
      <script dangerouslySetInnerHTML={{ __html: RESTORE_SCRIPT }} />
    </WidePage>
  );
}
