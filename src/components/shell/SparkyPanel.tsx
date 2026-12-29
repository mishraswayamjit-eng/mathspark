'use client';

// The open Sparky chat panel. Loaded on demand by SparkyWidget (next/dynamic),
// so the chat stack (messages, VisualBoard, SketchPad, voice) is not part of
// the app shell's eager bundle. It is first mounted when the child opens the
// panel, which is also when `useSparkyChat` fetches the chat history. After
// that it stays mounted (hidden while closed) so the conversation is kept.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import MessageBubble from '@/components/chat/MessageBubble';
import ChatComposer from '@/components/chat/ChatComposer';
import {
  StreamingReply, TypingReply, ChatGettingReady, SuggestionChips, DailyCapNote, RemainingNote,
} from '@/components/chat/ChatParts';
import { useSparkyChat, getQuickReplies, type ChatChip } from '@/components/chat/useSparkyChat';
import { useVoiceLoop } from '@/components/chat/useVoiceLoop';
import { extractVisual } from '@/lib/visuals/spec';
import { useScreenContext, type ScreenContext } from '@/lib/sparkyContext';

// ── Per-screen suggestion chips ───────────────────────────────────────────────
// A drawn icon and the words; `message` is what is sent to Sparky.

function getSuggestions(ctx: ScreenContext | null, grade: number): ChatChip[] {
  if (ctx?.screen === 'practice' && ctx.questionText) {
    return [
      { label: 'Give me a hint', message: 'Can you give me a hint for the question on my screen?', icon: 'hint' },
      { label: "I'm stuck", message: "I'm stuck on the question on my screen. Can you guide me?", icon: 'lightbulb' },
      { label: 'Show me a similar one', message: 'Can you show me a worked example of a similar question?', icon: 'book' },
    ];
  }
  if (ctx?.screen === 'lesson' || ctx?.screen === 'learn') {
    return [
      { label: 'Explain simply', message: 'Can you explain this topic to me simply?', icon: 'sparkle' },
      { label: 'Give an example', message: 'Can you give me an example for this topic?', icon: 'book' },
    ];
  }
  // Fallback: existing grade-aware quick replies.
  return getQuickReplies(grade);
}

export interface SparkyPanelProps {
  open: boolean;
  onClose: () => void;
}

export default function SparkyPanel({ open, onClose }: SparkyPanelProps) {
  const ctx = useScreenContext();

  const {
    studentGrade,
    messages, input, setInput,
    isLoading, streamingMsg, rateLimited, initialized, remaining,
    sendMessage, startNewChat,
    studentInitial, inputRef,
    attachment, attachmentNotice, attachImage, clearAttachment,
  } = useSparkyChat();

  // Voice conversation: what the child says is sent with the current screen context.
  const voice = useVoiceLoop((text) => sendMessage(text, ctx, { usePhoto: false }));

  // On phones the sheet takes about half the screen so the question stays in
  // view; the child can stretch it for a long explanation.
  const [tall, setTall] = useState(false);
  // The question we have already asked Sparky to help with (hides the button until the next question).
  const [helpedQuestion, setHelpedQuestion] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Closing the widget ends a voice conversation.
  const stopVoice = voice.stop;
  useEffect(() => { if (!open) stopVoice(); }, [open, stopVoice]);

  // Scroll to bottom when messages change (only matters while open).
  useEffect(() => {
    if (open) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingMsg, open]);

  const suggestions = getSuggestions(ctx, studentGrade);

  // The reply being streamed, split into what to read and what to draw.
  const live = extractVisual(streamingMsg);

  // The practice question on screen, if there is one: Sparky offers to help with it by default.
  const screenQuestion = ctx?.screen === 'practice' && ctx.questionText ? ctx.questionText : '';
  const canOfferHelp = screenQuestion !== '' && helpedQuestion !== screenQuestion;

  function helpWithScreenQuestion() {
    if (!screenQuestion || isLoading) return;
    const asked = screenQuestion;
    // Quote the question so the request still makes sense later in the conversation.
    // Include the choices: many questions ("which of these...") make no sense without them.
    const choices = ctx && ctx.options && ctx.options.length > 0
      ? ` The choices are: ${ctx.options.map((o, i) => `(${'ABCD'.charAt(i)}) ${o}`).join(', ')}.`
      : '';
    const mine = ctx && ctx.chosen
      ? ` I chose "${ctx.chosen}"${ctx.outcome === 'not yet' ? ' and it was not right' : ''}.`
      : '';
    sendMessage(`Please help me with this question: "${asked.slice(0, 600)}"${choices}${mine}`, ctx, { usePhoto: false })
      .then((reply) => {
        // Hide the button only once Sparky has actually answered; otherwise leave it for a retry.
        if (reply) setHelpedQuestion(asked);
      });
  }

  // Escape closes the panel (it is not modal: the page behind stays usable).
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <PanelFrame
      tall={tall}
      header={
        <PanelHeader
          subtitle={ctx?.topicName ? `Helping with ${ctx.topicName}` : 'Maths tutor · Online'}
          busy={isLoading}
          tall={tall}
          onNewChat={startNewChat}
          onToggleTall={() => setTall((t) => !t)}
          onClose={onClose}
        />
      }
      question={
        screenQuestion ? (
          <ScreenQuestion
            question={screenQuestion}
            offer={canOfferHelp && !rateLimited}
            busy={isLoading}
            onHelp={helpWithScreenQuestion}
          />
        ) : null
      }
      messages={
        <>
          {!initialized && <ChatGettingReady size={64} />}

          {initialized && messages.map((msg) => (
            <MessageBubble key={msg.id} msg={msg} studentInitial={studentInitial} />
          ))}

          {live.text && <StreamingReply text={live.text} visual={live.visual} />}

          {isLoading && !live.text && <TypingReply />}

          <div ref={messagesEndRef} />
        </>
      }
      chips={
        !isLoading && !rateLimited ? (
          <SuggestionChips
            chips={suggestions}
            onPick={(s) => sendMessage(s.message, ctx, { usePhoto: false })}
            disabled={isLoading}
            wrap={false}
          />
        ) : null
      }
      composer={
        rateLimited ? (
          <DailyCapNote />
        ) : (
          <>
            {remaining !== null && remaining <= 5 && <RemainingNote remaining={remaining} />}
            <ChatComposer
              input={input}
              setInput={setInput}
              onSend={() => { sendMessage(input, ctx); }}
              isLoading={isLoading}
              inputRef={inputRef}
              attachment={attachment}
              attachmentNotice={attachmentNotice}
              onAttach={attachImage}
              onClearAttachment={clearAttachment}
              voiceSupported={voice.supported}
              voiceState={voice.state}
              voiceHeard={voice.heard}
              voiceNotice={voice.notice}
              onVoiceStart={voice.start}
              onVoiceStop={voice.stop}
            />
          </>
        )
      }
    />
  );
}

// ── The panel's frame and header (also drawn by the developer story) ─────────

/**
 * The panel (Notebook look). No backdrop: the page stays visible and usable
 * behind it.
 *   Phones and tablets: a sheet over the lower half of the screen (the
 *     question stays in view above it), stretchable with the header button;
 *     beside the rail on a tablet, at most 640px wide.
 *   From 1360px: a panel docked at the bottom right, beside the page.
 */
export function PanelFrame({
  tall,
  header,
  question,
  messages,
  chips,
  composer,
  className = '',
}: {
  tall: boolean;
  header: ReactNode;
  question?: ReactNode;
  messages: ReactNode;
  chips?: ReactNode;
  composer: ReactNode;
  /** Positioning override (the developer story draws it in place). */
  className?: string;
}) {
  return (
    <div
      className={
        className ||
        `fixed z-[70] flex flex-col bg-paper border-ink animate-slide-up bottom-0 left-[var(--shell-left,0px)] right-0 mx-auto rounded-t-card border-t-2 border-x-2 shadow-[0_-4px_0_rgb(var(--color-ink-rgb)/0.12)] tab:max-w-[640px] ${
          tall ? 'h-[88dvh]' : 'h-[56dvh]'
        } lap:left-auto lap:right-4 lap:bottom-4 lap:mx-0 lap:w-[400px] lap:max-w-none lap:h-[min(78dvh,700px)] lap:rounded-card lap:border-2 lap:shadow-hard-lg`
      }
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      role="dialog"
      aria-label="Sparky chat"
    >
      {header}
      {question}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4">{messages}</div>
      {chips ? <div className="px-4 pb-1 flex-shrink-0">{chips}</div> : null}
      <div className="bg-card px-4 py-3 flex-shrink-0 border-t-2 border-ink">{composer}</div>
    </div>
  );
}

/** The panel's ink bar: Sparky, who he is helping, New, full screen, taller, close. */
export function PanelHeader({
  subtitle,
  busy,
  tall,
  onNewChat,
  onToggleTall,
  onClose,
}: {
  subtitle: string;
  busy: boolean;
  tall: boolean;
  onNewChat: () => void;
  onToggleTall: () => void;
  onClose: () => void;
}) {
  // A compact bar, not PageHeader: this is a sheet over a page that has its own header.
  return (
    <div className="bg-ink pl-4 pr-2 min-h-[64px] py-2 flex items-center gap-1 flex-shrink-0 rounded-t-card [--sparky-line:white]">
      <Sparky mood="hello" size={32} />
      <div className="flex-1 min-w-0 ml-1">
        <p className="text-card font-display text-title truncate">Sparky</p>
        <p className="text-card/70 text-caption font-bold truncate">{subtitle}</p>
      </div>
      <button
        type="button"
        onClick={onNewChat}
        disabled={busy}
        aria-label="New chat"
        className="shrink-0 min-h-[48px] px-3 rounded-control border-2 border-card/70 text-card text-label font-extrabold active:scale-95 transition-transform disabled:opacity-45"
      >
        New
      </button>
      {/* Not while a reply is arriving: leaving now would lose the rest of it. */}
      <IconButton label="Open full screen" icon="arrow-right" href="/chat" onDark disabled={busy} />
      <span className="lap:hidden">
        <IconButton
          label={tall ? 'Make the chat smaller' : 'Make the chat taller'}
          icon={<span className={`inline-flex transition-transform ${tall ? '' : 'rotate-180'}`}><SmallChevron /></span>}
          pressed={tall}
          onDark
          onClick={onToggleTall}
        />
      </span>
      <IconButton label="Close" icon="close" onDark onClick={onClose} />
    </div>
  );
}

/** The chevron for "taller / smaller", as a drawn icon. */
function SmallChevron() {
  return (
    <svg viewBox="0 0 32 32" width={26} height={26} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 12l7 8 7-8" />
    </svg>
  );
}

/** The practice question on screen, with "Help me with this question". */
export function ScreenQuestion({
  question,
  offer,
  busy,
  onHelp,
}: {
  question: string;
  offer: boolean;
  busy: boolean;
  onHelp: () => void;
}) {
  return (
    <div className="bg-card border-b-2 border-ink px-4 py-3 flex-shrink-0">
      <p className="text-caption font-bold text-ink-muted">The question on your screen</p>
      <p className="text-label font-semibold text-ink mt-0.5 line-clamp-2">{question}</p>
      {offer && (
        <div className="mt-2">
          <Button full icon="hint" onClick={onHelp} disabled={busy}>
            Help me with this question
          </Button>
        </div>
      )}
    </div>
  );
}
