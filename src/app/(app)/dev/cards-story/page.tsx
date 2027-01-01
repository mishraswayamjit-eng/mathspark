'use client';

import { Suspense, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { WidePage } from '@/components/ui/PageColumn';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import FlashcardsHub from '@/components/flashcard/FlashcardsHub';
import FlashCard from '@/components/flashcard/FlashCard';
import ProgressDots from '@/components/flashcard/ProgressDots';
import ClassicStage from '@/components/flashcard/ClassicStage';
import ClassicComplete from '@/components/flashcard/ClassicComplete';
import { GameScreen, GameTopBar, CountChip, PowerLevel, PowerUpToast, StatTile, BigNumber, XpEarned } from '@/components/flashcard/GameParts';
import { StreakMilestoneCelebration } from '@/components/flashcard/StreakMilestone';
import MessageBubble from '@/components/chat/MessageBubble';
import ChatComposer from '@/components/chat/ChatComposer';
import {
  AboutSparkyNote, ChatFrame, ChatHeader, StreamingReply, TypingReply, SuggestionChips, DailyCapNote, RemainingNote,
} from '@/components/chat/ChatParts';
import { getQuickReplies } from '@/components/chat/useSparkyChat';
import { PanelFrame, PanelHeader, ScreenQuestion } from '@/components/shell/SparkyPanel';
import { WhiteboardPanel } from '@/components/visuals/VisualBoard';
import ShareSheet from '@/components/ShareSheet';
import type { ShareCardData } from '@/components/ShareCard';
import WhatsNextSheet from '@/components/WhatsNextSheet';
import MisconceptionPopup from '@/components/MisconceptionPopup';
import AiExplainInline, { AiExplainBody } from '@/components/AiExplainInline';
import AnimatedWalkthrough from '@/components/AnimatedWalkthrough';
import type { FlashCard as FlashCardType, FlashcardDeck, FlashcardStats, Question } from '@/types';
import type { WhatsNextSuggestion } from '@/lib/whatsNext';

/**
 * Developer story for the cards and chat screens (Notebook look) with fixed
 * sample data. No database, no sign-in, nothing is sent and no model is
 * called. Pick a state with ?state=…
 *   hub · card · back · katex · long · end · games · streak
 *   chat · typing · cap · panel
 *   share · shareMock · shareStreak · walkthrough · solution · help
 * This page is not the screens themselves: their handlers are not here, only
 * their parts.
 */

type StoryState =
  | 'hub' | 'card' | 'back' | 'katex' | 'long' | 'end' | 'games' | 'streak'
  | 'chat' | 'typing' | 'cap' | 'panel'
  | 'share' | 'shareMock' | 'shareStreak' | 'walkthrough' | 'solution' | 'help';

const STATES: StoryState[] = [
  'hub', 'card', 'back', 'katex', 'long', 'end', 'games', 'streak',
  'chat', 'typing', 'cap', 'panel',
  'share', 'shareMock', 'shareStreak', 'walkthrough', 'solution', 'help',
];

// ── Sample data ──────────────────────────────────────────────────────────────

const DECKS: FlashcardDeck[] = [
  { id: 'due', name: 'Due today', cardCount: 12, dueCount: 12, mastered: 0, total: 12, topicColor: '' },
  { id: 'quick', name: 'Quick 10', cardCount: 10, dueCount: 0, mastered: 0, total: 10, topicColor: '' },
  { id: 'mental_math', name: 'Mental maths', cardCount: 20, dueCount: 0, mastered: 0, total: 20, topicColor: '' },
  { id: 'gr5_fractions', name: 'Fractions', cardCount: 24, dueCount: 5, mastered: 9, total: 24, topicColor: '', boxDistribution: [6, 4, 3, 2, 5, 4] },
  { id: 'gr5_decimals', name: 'Decimals', cardCount: 18, dueCount: 2, mastered: 4, total: 18, topicColor: '', boxDistribution: [8, 3, 2, 1, 2, 2] },
  { id: 'gr5_equations', name: 'Equations', cardCount: 16, dueCount: 0, mastered: 12, total: 16, topicColor: '', boxDistribution: [0, 1, 1, 2, 6, 6] },
  { id: 'gr5_geometry', name: 'Geometry and shapes with a long name', cardCount: 30, dueCount: 7, mastered: 3, total: 30, topicColor: '', boxDistribution: [15, 5, 4, 3, 2, 1] },
  { id: 'gr5_percentage', name: 'Percentages', cardCount: 14, dueCount: 1, mastered: 0, total: 14, topicColor: '', boxDistribution: [14, 0, 0, 0, 0, 0] },
];

const STATS: FlashcardStats = {
  totalCards: 122,
  totalSeen: 64,
  totalMastered: 28,
  studyStreak: 4,
  newCardsToday: 3,
  maxNewPerDay: 5,
  streakMultiplier: 1.1,
  milestoneProgress: {
    current: 4,
    target: 7,
    progress: 4 / 7,
    nextMilestone: { days: 7, icon: 'star', title: 'Week warrior', description: 'Seven days in a row', xpBonus: 50 },
  },
};

const CARD_PLAIN: FlashCardType = {
  id: 'story_card_1', grade: 5, topicId: 'gr5_fractions', topicName: 'Fractions',
  front: 'What is an equivalent fraction?',
  back: 'A fraction that shows the same amount, like 1/2 and 2/4.',
  difficulty: 1, category: 'definition',
};

const CARD_KATEX: FlashCardType = {
  id: 'story_card_2', grade: 5, topicId: 'gr5_equations', topicName: 'Equations',
  front: 'Solve 3x + 7 = 22',
  back: 'Take 7 from both sides, then divide by 3.',
  formula: 'x = \\frac{22 - 7}{3} = 5',
  difficulty: 2, category: 'formula',
};

const CARD_LONG: FlashCardType = {
  id: 'story_card_3', grade: 5, topicId: 'gr5_geometry', topicName: 'Geometry',
  front: 'A rectangle is 12 cm long and 8 cm wide. A square has the same perimeter as the rectangle. What is the length of one side of the square, and which shape has the bigger area?',
  back: 'The perimeter of the rectangle is 2 × (12 + 8) = 40 cm, so each side of the square is 40 ÷ 4 = 10 cm. The square has area 100 square cm and the rectangle has 96 square cm, so the square is bigger by 4 square cm.',
  difficulty: 3, category: 'problem',
};

// A sample "photo of working": a small drawing, not a real photo.
const SAMPLE_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='320' height='220'><rect width='320' height='220' fill='white'/>" +
      "<g fill='none' stroke='navy' stroke-width='4' stroke-linecap='round'><path d='M30 60h120M30 110h170M30 160h90'/></g>" +
      "<text x='170' y='70' font-size='34' font-family='sans-serif' fill='navy'>3/4 × 20</text></svg>",
  );

const LONG_REPLY =
  'Great question! Let us find 3/4 of 20 together.\n\n' +
  'First, split 20 into 4 equal groups. 20 ÷ 4 = 5, so each group has 5.\n\n' +
  'Then take 3 of those groups: 3 × 5 = 15.\n\n' +
  'So 3/4 of 20 is 15. A quick check: 1/4 of 20 is 5, and 15 is three of those fives, so it fits. ' +
  'Want to try one on your own? What is 2/5 of 30? Take your time and show me your working when you are ready.';

const MESSAGES = [
  { id: 'm1', role: 'user' as const, content: 'What is 3/4 of 20?' },
  { id: 'm2', role: 'assistant' as const, content: LONG_REPLY },
  { id: 'm3', role: 'user' as const, content: 'Here is my working for 2/5 of 30', imageUrl: SAMPLE_PHOTO },
  { id: 'm4', role: 'assistant' as const, content: 'Lovely working! 30 ÷ 5 = 6 and 2 × 6 = 12. You got it! 🎯' },
];

const QUESTION: Question = {
  id: 'story_walk_1',
  topicId: 'ch07-08',
  subTopic: 'Equal fractions',
  difficulty: 'Medium',
  questionText: 'Which fraction is equal to 3/4?',
  questionLatex: '',
  option1: '6/8',
  option2: '4/5',
  option3: '9/16',
  option4: '3/8',
  correctAnswer: 'A',
  hint1: '', hint2: '', hint3: '',
  stepByStep: [
    { step: 1, text: 'Multiply the top and the bottom by the same number.', latex: '\\frac{3}{4} = \\frac{3 \\times 2}{4 \\times 2} = \\frac{6}{8}' },
    { step: 2, text: 'Cut each quarter in half. The shaded part stays exactly the same size.' },
  ],
  misconceptionA: '',
  misconceptionB: '',
  misconceptionC: 'In 9/16 the top was multiplied by 3 and the bottom by 4. An equal fraction needs the same number for both.',
  misconceptionD: '',
  source: 'hand_crafted',
};

const SHARE_LESSON: ShareCardData = {
  type: 'lesson',
  data: { studentName: 'Asha', topicName: 'Equal fractions', topicId: 'gr5_fractions', correct: 8, total: 10, xp: 40, date: '29 Dec 2026' },
};
const SHARE_MOCK: ShareCardData = {
  type: 'mocktest',
  data: { studentName: 'Asha', score: 31, totalQ: 40, pct: 78, gradeLabel: 'Strong', strongTopic: 'Fractions', weakTopic: 'Ratio and proportion', timeUsedMs: 34 * 60_000, timeLimitMs: 40 * 60_000 },
};
const SHARE_STREAK: ShareCardData = {
  type: 'streak',
  data: { studentName: 'Asha', streakDays: 7, date: '29 Dec 2026' },
};

const NEXT: WhatsNextSuggestion[] = [
  { label: 'Practise Equal fractions', sublabel: '10 questions at your level', icon: 'practise', url: '/dev/cards-story?state=help' },
  { label: 'Watch an example', sublabel: 'See it worked out step by step', icon: 'play', url: '/dev/cards-story?state=help' },
  { label: 'Flip the Fractions cards', sublabel: '5 cards due today', icon: 'cards', url: '/dev/cards-story?state=help' },
  { label: 'Next up: Decimals', sublabel: 'You are ready for it', icon: 'rocket', url: '/dev/cards-story?state=help' },
];

// ── Page ─────────────────────────────────────────────────────────────────────

export default function CardsStoryPage() {
  return (
    <Suspense fallback={null}>
      <Story />
    </Suspense>
  );
}

function Story() {
  const params = useSearchParams();
  const asked = (params.get('state') ?? 'hub') as StoryState;
  const state: StoryState = STATES.indexOf(asked) >= 0 ? asked : 'hub';

  if (state === 'hub') return <HubStory />;
  if (state === 'card' || state === 'back' || state === 'katex' || state === 'long') return <CardStory state={state} />;
  if (state === 'end') return <EndStory />;
  if (state === 'games') return <GamesStory />;
  if (state === 'streak') return <StreakMilestoneCelebration milestone={STATS.milestoneProgress!.nextMilestone!} streak={7} onDismiss={() => {}} />;
  if (state === 'chat' || state === 'typing' || state === 'cap') return <ChatStory state={state} />;
  if (state === 'panel') return <PanelStory />;
  if (state === 'help') return <HelpStory />;
  return <SheetStory state={state} />;
}

function HubStory() {
  return (
    <WidePage className="px-4 tab:px-0">
      <div className="-mx-4 tab:mx-0">
        <PageHeader title="Sparky's Cards" subtitle="Flip, match and race through your cards" backHref="/dev" backLabel="Back" />
      </div>
      <FlashcardsHub decks={DECKS} stats={STATS} loading={false} fetchError={false} onOpen={() => {}} onRetry={() => {}} />
    </WidePage>
  );
}

function CardStory({ state }: { state: 'card' | 'back' | 'katex' | 'long' }) {
  const card = state === 'katex' ? CARD_KATEX : state === 'long' ? CARD_LONG : CARD_PLAIN;
  return (
    <GameScreen>
      <GameTopBar
        title="Fractions"
        icon="cards"
        sub="Sparky's Cards"
        closeHref="/dev"
        closeLabel="Close"
        progress={<ProgressDots total={10} current={3} completed={3} />}
        right={
          <>
            <CountChip icon="star" tone="star">30 XP</CountChip>
            <CountChip icon="streak" className="hidden min-[400px]:inline-flex">3</CountChip>
            <CountChip>4/10</CountChip>
          </>
        }
      />
      <ClassicStage
        card={
          <div className="w-full grid justify-items-center gap-4">
            <PowerLevel box={2} seen={3} />
            <div className="w-full">
              <FlashCard card={card} deckSize={2} showConfidenceSlot startFlipped={state === 'back'} />
            </div>
          </div>
        }
        onStillLearning={() => {}}
        onNailedIt={() => {}}
      />
    </GameScreen>
  );
}

function EndStory() {
  return (
    <ClassicComplete
      cardsReviewed={10}
      cardsCorrect={8}
      duration={185}
      transitions={[
        { cardId: 'a', cardFront: 'What is an equivalent fraction?', oldBox: 1, newBox: 2, leveledUp: true, reachedMastery: false },
        { cardId: 'b', cardFront: 'Solve 3x + 7 = 22', oldBox: 4, newBox: 5, leveledUp: true, reachedMastery: true },
        { cardId: 'c', cardFront: 'How many degrees are in a right angle?', oldBox: 2, newBox: 3, leveledUp: true, reachedMastery: false },
      ]}
      sessionXP={{ total: 65, base: 50, streakMultiplier: 1.1, streakBonus: 5, milestoneBonus: 10 }}
      onDone={() => {}}
      onRestart={() => {}}
      suggestions={NEXT}
    />
  );
}

/** The game parts the sessions share: top bar with its icon, the power-up toast, end numbers. */
function GamesStory() {
  return (
    <GameScreen>
      <GameTopBar
        title="Speed Round"
        icon="speed-dial"
        sub="Fractions"
        closeHref="/dev"
        right={
          <>
            <CountChip icon="star" tone="star">120 pts</CountChip>
            <CountChip tone="urgent">9s</CountChip>
          </>
        }
      />
      <PowerUpToast show newBox={3} isMastery={false} />
      <div className="grid gap-6 max-w-[560px] mx-auto pt-16">
        <BigNumber value={14} label="correct in 60 seconds" />
        <XpEarned xp={45} note="Best score yet!" />
        <div className="grid grid-cols-3 gap-3">
          <StatTile value={14} label="Correct" icon="check" tone="text-success" />
          <StatTile value="88%" label="Accuracy" icon="target" />
          <StatTile value={6} label="Best streak" icon="streak" />
        </div>
      </div>
    </GameScreen>
  );
}

function StoryComposer() {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <ChatComposer
      input={input}
      setInput={setInput}
      onSend={() => setInput('')}
      isLoading={false}
      inputRef={inputRef}
      attachment={null}
      attachmentNotice=""
      onAttach={() => {}}
      onClearAttachment={() => {}}
      voiceSupported
      voiceState="off"
      voiceHeard=""
      voiceNotice=""
      onVoiceStart={() => {}}
      onVoiceStop={() => {}}
    />
  );
}

function ChatStory({ state }: { state: 'chat' | 'typing' | 'cap' }) {
  const typing = state === 'typing';
  // "About Sparky" as on a first visit (the header's "i" closes and opens it).
  const [about, setAbout] = useState(state === 'chat');
  return (
    <ChatFrame
      header={<ChatHeader onNewChat={() => {}} busy={typing} about={{ open: about, onToggle: () => setAbout((a) => !a) }} />}
      messages={
        <>
          {about && <AboutSparkyNote onClose={() => setAbout(false)} />}
          {MESSAGES.map((msg) => (
            <MessageBubble key={msg.id} msg={msg} studentInitial="A" onShowVisual={() => {}} />
          ))}
          {typing && <TypingReply />}
          {state === 'chat' && <StreamingReply text="So you split it into 5 equal groups of" visual={null} visualClass="min-[1180px]:hidden" />}
        </>
      }
      chips={
        state === 'cap' || typing ? null : (
          <SuggestionChips chips={getQuickReplies(5)} onPick={() => {}} disabled={false} />
        )
      }
      composer={
        state === 'cap' ? (
          <DailyCapNote />
        ) : (
          <>
            <RemainingNote remaining={3} />
            <StoryComposer />
          </>
        )
      }
      board={<WhiteboardPanel visual={null} starters={[]} onStarter={() => {}} onSketch={() => {}} />}
    />
  );
}

function PanelStory() {
  const [tall, setTall] = useState(false);
  const [about, setAbout] = useState(true);
  return (
    <WidePage className="px-4 py-6 tab:px-0">
      <p className="text-body text-ink-muted">The page behind the panel.</p>
      <PanelFrame
        tall={tall}
        header={
          <PanelHeader
            subtitle="Helping with Fractions"
            busy={false}
            tall={tall}
            onNewChat={() => {}}
            onToggleTall={() => setTall((t) => !t)}
            onClose={() => {}}
            aboutOpen={about}
            onAbout={() => setAbout((a) => !a)}
          />
        }
        question={<ScreenQuestion question={QUESTION.questionText} offer busy={false} onHelp={() => {}} />}
        messages={
          <>
            {about && <AboutSparkyNote onClose={() => setAbout(false)} />}
            {MESSAGES.slice(0, 2).map((msg) => (
              <MessageBubble key={msg.id} msg={msg} studentInitial="A" />
            ))}
            <TypingReply />
          </>
        }
        chips={
          <SuggestionChips
            chips={[
              { label: 'Give me a hint', message: '', icon: 'hint' },
              { label: "I'm stuck", message: '', icon: 'lightbulb' },
              { label: 'Show me a similar one', message: '', icon: 'book' },
            ]}
            onPick={() => {}}
            disabled={false}
            wrap={false}
          />
        }
        composer={
          <>
            <RemainingNote remaining={2} />
            <StoryComposer />
          </>
        }
      />
    </WidePage>
  );
}

function HelpStory() {
  return (
    <WidePage className="px-4 py-6 tab:px-0">
      <div className="max-w-[640px] grid grid-cols-1 gap-6 [&>*]:min-w-0">
        <h1 className="font-display text-heading text-ink">Sparky&apos;s help pieces</h1>
        <MisconceptionPopup text={QUESTION.misconceptionC} correctAnswer="A" correctText="6/8" />
        <MisconceptionPopup text="\text{Adding the tops and bottoms does not work: } \frac{1}{2} + \frac{1}{3} \neq \frac{2}{5}" correctAnswer="C" correctText="\frac{5}{6}" />
        <AiExplainInline endpoint="/api/none" body={{}} buttonLabel="Feeling stuck? Let Sparky help" heading="Sparky's hint" />
        <AiExplainBody state="loading" text="Look at the two fractions. What would" heading="Sparky's hint" onRetry={() => {}} />
        <AiExplainBody state="done" text={LONG_REPLY} heading="Sparky explains it another way" onRetry={() => {}} />
        <AiExplainBody state="error" text="" heading="Sparky's hint" onRetry={() => {}} />
        <WhatsNextSheet suggestions={NEXT} />
      </div>
    </WidePage>
  );
}

function SheetStory({ state }: { state: 'share' | 'shareMock' | 'shareStreak' | 'walkthrough' | 'solution' }) {
  const [open, setOpen] = useState(true);
  const card = state === 'shareMock' ? SHARE_MOCK : state === 'shareStreak' ? SHARE_STREAK : SHARE_LESSON;
  const question: Question = state === 'solution' ? { ...QUESTION, stepByStep: [QUESTION.stepByStep[0]] } : QUESTION;
  return (
    <WidePage className="px-4 py-6 tab:px-0">
      <div className="grid gap-4 max-w-[480px]">
        <p className="text-body text-ink-muted">The screen behind the sheet.</p>
        <Button icon={state.startsWith('share') ? 'share' : 'play'} onClick={() => setOpen(true)}>
          {state.startsWith('share') ? 'Share with Parents' : 'Watch solution'}
        </Button>
      </div>
      {open && state.startsWith('share') && (
        <ShareSheet card={card} studentId="story" parentEmail="parent@example.com" onClose={() => setOpen(false)} />
      )}
      {open && !state.startsWith('share') && (
        <AnimatedWalkthrough question={question} studentAnswer="C" onClose={() => setOpen(false)} onSimilar={() => {}} />
      )}
    </WidePage>
  );
}
