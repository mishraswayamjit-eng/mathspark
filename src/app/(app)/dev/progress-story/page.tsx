'use client';

import Link from 'next/link';
import { useState } from 'react';
import ProgressView, { ProgressMessage, type ProgressData } from '../../progress/ProgressView';
import ProgressSkeleton from '../../progress/ProgressSkeleton';
import ReportView, { ReportMessage, ReportSkeleton } from '../../progress/report/ReportView';
import type { HomeRecentActivity } from '@/lib/student/homeData';
import type { LeagueData, LastWeekResult, PublicProfile } from '@/types';
import LeaderboardScreen, { type LeagueTab } from '../../leaderboard/LeagueParts';
import LeaderboardSkeleton from '../../leaderboard/LeaderboardSkeleton';
import PublicProfileView, { PublicProfileMessage, PublicProfileSkeleton } from '../../profile/[studentId]/PublicProfileView';
import {
  ChatRow,
  ExamCard,
  GoalsCard,
  HideFromLeaderboardCard,
  MeCard,
  NameDialog,
  ParentsSection,
  ProfileFrame,
  ProfileLayout,
  ProfileSkeleton,
  ProfileToast,
  TopicPicker,
} from '../../profile/ProfileSections';
import SectionTitle from '@/components/ui/SectionTitle';
import Card from '@/components/ui/Card';
import { getTopicsForGrade } from '@/data/topicTree';
import { buildExamReadyView } from '@/lib/examReady';
import { PARENT_EMAIL_PIN_NOT_RIGHT_LINE, maskEmail, type ParentContact } from '@/lib/parentEmail';

/**
 * Story page for the Progress and people screens (Progress, the report for a
 * parent, Profile, a public profile, the League), with fixed sample data, so
 * the three layouts can be looked at without a database or a signed-in child.
 * Closed in production unless unlocked (the /dev layout).
 *
 *   /dev/progress-story?view=progress            a child with history (Grade 5)
 *   /dev/progress-story?view=progress&who=new    a new child (nothing yet)
 *   /dev/progress-story?view=progress&exam=done | exam=unavailable   exam readiness: all strong, or not worked out
 *   /dev/progress-story?view=progress-loading | progress-error
 *   /dev/progress-story?view=report (&who=new) | report-loading | report-error
 *   /dev/progress-story?view=league (&who=new: a low rank, demoted; &promo=1) | league-loading
 *   /dev/progress-story?view=profile (&dialog=1, &toast=1) | profile-loading
 *   /dev/progress-story?view=public (&who=me) | public-loading | public-missing
 */

const NAMES: Array<[string, string, number, number]> = [
  // id, name, attempted, correct
  ['gr5_placevalue', 'Numbers & Place Value', 30, 29],
  ['gr5_operations1', 'Addition & Subtraction', 22, 18],
  ['gr5_operations2', 'Multiplication & Division', 18, 11],
  ['gr5_divisibility', 'Divisibility, Factors & Primes', 9, 3],
  ['gr5_integers', 'Integers', 4, 2],
  ['gr5_bodmas', 'BODMAS & Order of Operations', 0, 0],
  ['gr5_squares', 'Square Numbers & Roots', 0, 0],
  ['gr5_hcflcm', 'HCF & LCM', 6, 5],
  ['gr5_algebra', 'Algebraic Expressions', 0, 0],
  ['gr5_equations', 'Equations', 20, 16],
  ['gr5_fractions', 'Fractions', 12, 7],
  ['gr5_decimals', 'Decimal Fractions', 0, 0],
  ['gr5_variation', 'Ratio, Proportion & Variation', 5, 2],
  ['gr5_percentage', 'Percentage & Money', 0, 0],
  ['gr5_speed', 'Time, Distance & Speed', 0, 0],
  ['gr5_angles', 'Angles & Lines', 15, 14],
  ['gr5_triangles', 'Triangles', 0, 0],
  ['gr5_area', 'Area & Perimeter', 3, 1],
];

/** Exam readiness: every Grade 5 topic has questions in the sample bank. */
const WITH_QUESTIONS = new Set(getTopicsForGrade(5).map((n) => n.id));

function sampleProgress(fresh: boolean, exam = ''): ProgressData {
  const nodeTopics = NAMES.map(([id, name, a, c]) => ({
    id,
    name,
    emoji: '',
    href: `/topic/${id}`,
    extra: false,
    attempted: fresh ? 0 : a,
    correct: fresh ? 0 : c,
    accuracy: 0,
    mastery: 0,
    status: '',
  }));
  const attempted = nodeTopics.reduce((s, t) => s + t.attempted, 0);
  const correct = nodeTopics.reduce((s, t) => s + t.correct, 0);
  return {
    student: { id: 'student_story', name: fresh ? 'Kabir' : 'Aanya', grade: 5, createdAt: '2026-09-01' },
    stats: { totalSolved: correct, topicsMastered: 2, streakDays: fresh ? 0 : 4, totalLifetimeXP: fresh ? 0 : 2310 },
    topics: [
      { id: 'grade5', name: 'Grade 5', chapterNumber: '5', grade: 5, mastery: 'Practicing', attempted, correct },
    ],
    weeklyData: ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'].map((date, i) => ({
      date,
      count: fresh ? 0 : [12, 0, 7, 20, 4, 0, 9][i],
    })),
    weakestTopicId: null,
    weakestTopicName: null,
    recentActivity: [],
    subscriptionTier: 0,
    nodeTopics,
    nodeTopicsMastered: 2,
    // Built by the same code as GET /api/dashboard. `done`: every exam topic fully practised.
    examReady: exam === 'unavailable'
      ? { status: 'unavailable' }
      : buildExamReadyView(
        exam === 'done'
          ? getTopicsForGrade(5).map((n) => ({ id: n.id, name: n.name, attempted: 12, correct: 12 }))
          : nodeTopics,
        WITH_QUESTIONS,
      ),
  };
}

const LATELY: HomeRecentActivity[] = [
  { topicId: 'grade5', topicName: 'Equations', correct: 8, attempted: 10, pct: 80, timeAgo: '2 hours ago' },
  { topicId: 'grade5', topicName: 'Fractions', correct: 4, attempted: 7, pct: 57, timeAgo: 'yesterday' },
  { topicId: 'grade5', topicName: 'Angles & Lines', correct: 9, attempted: 9, pct: 100, timeAgo: '3 days ago' },
];

function StoryNav() {
  const links: Array<[string, string]> = [
    ['?view=progress', 'Progress'],
    ['?view=progress&who=new', 'Progress: new'],
    ['?view=progress&exam=done', 'Progress: exam topics all strong'],
    ['?view=progress&exam=unavailable', 'Progress: exam plan not worked out'],
    ['?view=progress-loading', 'Progress loading'],
    ['?view=progress-error', 'Progress error'],
    ['?view=report', 'Report'],
    ['?view=report&who=new', 'Report: new'],
    ['?view=report-loading', 'Report loading'],
    ['?view=report-error', 'Report error'],
    ['?view=league', 'League'],
    ['?view=league&who=new', 'League: low rank'],
    ['?view=league&promo=1', 'League: promoted'],
    ['?view=league-loading', 'League loading'],
    ['?view=profile', 'Profile'],
    ['?view=profile&dialog=1', 'Profile: name'],
    ['?view=profile&email=own', 'Profile: signed up alone (can change with PIN)'],
    ['?view=profile&email=own-change', 'Profile: signed up alone, changing the parent email'],
    ['?view=profile&email=none', 'Profile: no parent email'],
    ['?view=profile-loading', 'Profile loading'],
    ['?view=public', 'Public profile'],
    ['?view=public&who=me', 'Public: me'],
    ['?view=public-loading', 'Public loading'],
    ['?view=public-missing', 'Public missing'],
  ];
  return (
    <nav aria-label="Stories" className="px-4 pt-3 flex flex-wrap gap-2" data-story-nav="">
      {links.map(([href, label]) => (
        <Link key={href} href={`/dev/progress-story${href}`} className="ui-chip min-h-[48px]">
          {label}
        </Link>
      ))}
    </nav>
  );
}

interface StoryProps {
  searchParams?: Record<string, string | string[] | undefined>;
}

function param(sp: StoryProps['searchParams'], key: string): string {
  const v = sp ? sp[key] : undefined;
  return Array.isArray(v) ? v[0] || '' : v || '';
}

const noop = () => {};

function ReportStory({ fresh }: { fresh: boolean }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <ReportView
      data={sampleProgress(fresh)}
      dateStr="29 December 2026"
      shareUrl="https://example.test/parent/student_story"
      copied={copied}
      copyFailed={failed}
      onCopy={() => { if (copied) setFailed(true); setCopied(!copied); }}
      onBack={noop}
    />
  );
}

const COLOURS = ['#e8590c', '#7048e8', '#0c8599', '#c2255c', '#1971c2', '#2b8a3e', '#f08c00'];
const PEOPLE = ['Riya', 'Arjun', 'Aanya', 'Vihaan', 'Meera', 'Kabir', 'Ishaan', 'Zara', 'Dev', 'Anika', 'Rohan', 'Sara'];

function sampleLeague(low: boolean): LeagueData {
  const meIndex = low ? 10 : 2;
  const members = PEOPLE.map((name, i) => ({
    studentId: `s${i}`,
    displayName: name,
    avatarColor: COLOURS[i % COLOURS.length],
    weeklyXP: 980 - i * 70,
    rank: i + 1,
    isMe: i === meIndex,
    promoted: false,
    demoted: false,
  }));
  return {
    leagueId: 'l1',
    leagueName: low ? 'Silver' : 'Gold',
    tier: low ? 2 : 3,
    weekStart: '2026-12-28',
    weekEnd: '2027-01-03',
    members,
    myRank: meIndex + 1,
    myWeeklyXP: members[meIndex].weeklyXP,
    totalMembers: members.length,
    promoteCount: 3,
    demoteCount: 3,
  };
}

const LAST_WEEK: LastWeekResult = {
  league: { ...sampleLeague(false), members: sampleLeague(false).members.map((m, i) => ({ ...m, promoted: i < 2, demoted: i > 9 })) },
  myRank: 3,
  promoted: false,
  demoted: false,
  awards: [
    { awardType: 'most_improved', value: '+42% right answers', studentId: 's2', displayName: 'Aanya' },
    { awardType: 'accuracy_king', value: '96% right', studentId: 's2', displayName: 'Aanya' },
  ],
  myPromotion: null,
};

function LeagueStory({ low, promo }: { low: boolean; promo: boolean }) {
  const [tab, setTab] = useState<LeagueTab>('week');
  const [demote, setDemote] = useState(low);
  const [showPromo, setShowPromo] = useState(promo);
  const league = sampleLeague(low);
  return (
    <LeaderboardScreen
      tab={tab}
      onTab={setTab}
      leagueData={league}
      weekLoading={false}
      lastWeekData={LAST_WEEK}
      lastWeekLoaded
      allTimeData={{
        members: league.members.map((m) => ({ studentId: m.studentId, displayName: m.displayName, avatarColor: m.avatarColor, totalXP: m.weeklyXP * 12, tier: (m.rank % 5) + 1, rank: m.rank, isMe: m.isMe })),
        myEntry: null,
      }}
      isFree={false}
      showDemote={demote}
      onDismissDemote={() => setDemote(false)}
      promo={showPromo ? { from: 'Silver', to: 'Gold', myRank: 2 } : null}
      onDismissPromo={() => setShowPromo(false)}
      myMember={league.members.find((m) => m.isMe) ?? null}
      myRowVisible={!low}
      setMyRow={noop}
      onOpenProfile={noop}
    />
  );
}

/** The parent email cases on Profile: the child belongs to a parent account, signed up alone, or has none. */
const STORY_CONTACTS: Record<string, ParentContact> = {
  parent: { email: maskEmail('sunita.rao@gmail.com'), byParentAccount: true, canAdd: false, canChange: false },
  own: { email: maskEmail('dad@example.com'), byParentAccount: false, canAdd: false, canChange: true },
  'own-change': { email: maskEmail('dad@example.com'), byParentAccount: false, canAdd: false, canChange: true },
  none: { email: null, byParentAccount: false, canAdd: true, canChange: false },
};

function ProfileStory({ dialog, toast, emailCase }: { dialog: boolean; toast: boolean; emailCase: string }) {
  const [target, setTarget] = useState<number | null>(35);
  const [daily, setDaily] = useState(20);
  const [len, setLen] = useState(15);
  const [time, setTime] = useState('evening');
  const [hidden, setHidden] = useState(false);
  const [hard, setHard] = useState<string[]>(['gr5_fractions', 'gr5_variation']);
  const [sure, setSure] = useState<string[]>(['gr5_angles']);
  const [pending, setPending] = useState<number | null>(null);
  const [email, setEmail] = useState('');
  const contact = STORY_CONTACTS[emailCase] ?? STORY_CONTACTS.parent;
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const topics = getTopicsForGrade(5).filter((t) => !t.extra);
  return (
    <ProfileFrame onBack={noop}>
      <ProfileToast toast={toast ? { msg: 'Exam goal saved ✓', ok: true } : null} />
      {dialog && (
        <NameDialog newName="Aanya" onNewName={noop} newDisplayName="Aanya S" onNewDisplayName={noop} onSave={noop} onCancel={noop} />
      )}
      <ProfileLayout
        main={
          <>
            <MeCard name="Aanya" grade={5} city="Pune" tier={3} tierName="Gold" streakDays={4} memberSince="September 2026" avatarColor="#7048e8" onEditName={noop} />
            <div className="pt-2"><SectionTitle>My exam and goals</SectionTitle></div>
            <ExamCard examName="IPM 2027" onExamName={noop} examDate="2027-05-02" onExamDate={noop} examDaysLeft={124} targetScore={target} onTargetScore={setTarget} onSave={noop} saving={false} />
            <GoalsCard dailyGoalMins={daily} onDailyGoal={setDaily} sessionLengthMins={len} onSessionLength={setLen} practiceTime={time} onPracticeTime={setTime} />
            <div className="pt-2"><SectionTitle>Sound and Sparky&apos;s voice</SectionTitle></div>
            <Card as="section" aria-label="Sound and Sparky's voice">
              <p className="text-label text-ink-muted">Tap Listen to hear each voice, then pick your favourite.</p>
              <p className="text-caption text-ink-muted mt-2">(VoicePicker renders here in the app.)</p>
            </Card>
          </>
        }
        side={
          <>
            <SectionTitle>Leaderboard</SectionTitle>
            <HideFromLeaderboardCard hidden={hidden} onToggle={() => setHidden(!hidden)} />
            <div className="pt-2">
              <SectionTitle>My topics</SectionTitle>
              <p className="text-label text-ink-muted">These help Sparky choose what you practise.</p>
            </div>
            <TopicPicker icon="flag" tone="hint" title="Topics I find hard" topics={topics} chosenIds={hard} onToggle={(id) => setHard(flip(hard, id))} chosenClass="bg-hint border-hint-ink text-hint-ink" />
            <TopicPicker icon="star" tone="success" title="Topics I'm confident in" topics={topics} chosenIds={sure} onToggle={(id) => setSure(flip(sure, id))} chosenClass="bg-success-soft border-success text-ink" />
            <ChatRow />
            <ParentsSection
              parentContact={contact} newParentEmail={email} onNewParentEmail={setEmail} onAddEmail={noop} savingContact={false}
              onChangeEmail={async () => ({ ok: false as const, message: PARENT_EMAIL_PIN_NOT_RIGHT_LINE })} startChangingEmail={emailCase === 'own-change'}
              grade={5} gradeLocked={contact.byParentAccount} pendingGrade={pending} onPickGrade={setPending} onKeepGrade={() => setPending(null)} onChangeGrade={() => setPending(null)} savingGrade={false}
              showSubscription onLogout={noop} loggingOut={false}
            />
            <p className="text-center text-caption text-ink-muted py-2">MathSpark · Grade 5 maths</p>
          </>
        }
      />
    </ProfileFrame>
  );
}

const PUBLIC: PublicProfile = {
  studentId: 's1',
  displayName: 'Arjun',
  avatarColor: '#7048e8',
  currentLeagueTier: 3,
  totalLifetimeXP: 12480,
  totalSolved: 642,
  topicsMastered: 7,
  currentStreak: 12,
  joinedAt: '2026-08-14',
  awards: [
    { awardType: 'speed_demon', value: '38 fast answers', studentId: 's1', displayName: 'Arjun' },
    { awardType: 'explorer', value: '9 topics tried', studentId: 's1', displayName: 'Arjun' },
  ],
};

export default function ProgressStoryPage({ searchParams }: StoryProps) {
  const view = param(searchParams, 'view') || 'progress';
  const fresh = param(searchParams, 'who') === 'new';
  const nav = param(searchParams, 'nav') !== '0';

  let body;
  if (view === 'progress-loading') body = <ProgressSkeleton />;
  else if (view === 'progress-error') body = <ProgressMessage onRetry={noop} />;
  else if (view === 'report') body = <ReportStory fresh={fresh} />;
  else if (view === 'report-loading') body = <ReportSkeleton onBack={noop} />;
  else if (view === 'report-error') body = <ReportMessage onBack={noop} onRetry={noop} />;
  else if (view === 'league') body = <LeagueStory low={fresh} promo={param(searchParams, 'promo') === '1'} />;
  else if (view === 'league-loading') body = <LeaderboardSkeleton />;
  else if (view === 'profile') body = <ProfileStory dialog={param(searchParams, 'dialog') === '1'} toast={param(searchParams, 'toast') === '1'} emailCase={param(searchParams, 'email')} />;
  else if (view === 'profile-loading') body = <ProfileSkeleton onBack={noop} />;
  else if (view === 'public') body = <PublicProfileView profile={PUBLIC} isMe={param(searchParams, 'who') === 'me'} targetId="s1" onBack={noop} />;
  else if (view === 'public-loading') body = <PublicProfileSkeleton onBack={noop} />;
  else if (view === 'public-missing') body = <PublicProfileMessage onBack={noop} />;
  else body = <ProgressView data={sampleProgress(fresh, param(searchParams, 'exam'))} lately={fresh ? [] : LATELY} />;

  return (
    <>
      {nav ? <StoryNav /> : null}
      {body}
    </>
  );
}
