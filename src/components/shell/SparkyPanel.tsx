'use client';

// The open Sparky chat panel. Loaded on demand by SparkyWidget (next/dynamic),
// so the chat stack (messages, VisualBoard, SketchPad, voice) is not part of
// the app shell's eager bundle. It is first mounted when the child opens the
// panel, which is also when `useSparkyChat` fetches the chat history. After
// that it stays mounted (hidden while closed) so the conversation is kept.

import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import Sparky from '@/components/Sparky';
import { fullChatHref } from '@/lib/chatReturn';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import Icon from '@/components/ui/Icon';
import MessageBubble from '@/components/chat/MessageBubble';
import ChatComposer from '@/components/chat/ChatComposer';
import {
  AboutSparkyNote, StreamingReply, TypingReply, ChatGettingReady, SuggestionChips, DailyCapNote, RemainingNote,
} from '@/components/chat/ChatParts';
import { useSparkyChat, getQuickReplies, type ChatChip } from '@/components/chat/useSparkyChat';
import { useVoiceLoop } from '@/components/chat/useVoiceLoop';
import { useAboutSparky } from '@/components/chat/useAboutSparky';
import { ABOUT_SPARKY_TITLE } from '@/lib/chatAboutSparky';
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

  // Where the panel was opened (its path and query), so the full-screen chat's Back
  // button returns here and not to Home.
  const [here, setHere] = useState('');
  useEffect(() => {
    if (open) setHere(`${window.location.pathname}${window.location.search}`);
  }, [open]);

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

  // "About Sparky": by itself the first time on this device, then from the header.
  const about = useAboutSparky();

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

  // Focus moves to the panel when it opens (not to the message box, so a phone's
  // keyboard does not jump up), and back to whatever opened it when it closes,
  // if focus was still in the panel. SparkyWidget focuses its round button when
  // that was the opener (it is redrawn after the panel closes).
  const frameRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    const opener = active instanceof HTMLElement ? active : null;
    const frame = frameRef.current;
    if (frame) frame.focus();
    return () => {
      const now = document.activeElement;
      const wasInPanel = !now || now === document.body || (frame !== null && frame.contains(now));
      if (wasInPanel && opener && document.contains(opener)) opener.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <PanelFrame
      frameRef={frameRef}
      tall={tall}
      header={
        <PanelHeader
          subtitle={ctx?.topicName ? `Helping with ${ctx.topicName}` : 'Maths tutor · Online'}
          busy={isLoading}
          tall={tall}
          onNewChat={startNewChat}
          onToggleTall={() => setTall((t) => !t)}
          onClose={onClose}
          aboutOpen={about.open}
          onAbout={about.toggle}
          fullScreenHref={fullChatHref(here)}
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
          {about.open && <AboutSparkyNote onClose={about.close} />}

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
 * The panel. No backdrop: the page stays visible and usable behind it. Its
 * frame has the surface outline (ink in Notebook, none in Adventure, where the
 * soft sheet shadow carries it) and the --chat-rule above the composer.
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
  frameRef,
}: {
  tall: boolean;
  header: ReactNode;
  question?: ReactNode;
  messages: ReactNode;
  chips?: ReactNode;
  composer: ReactNode;
  /** Positioning override (the developer story draws it in place). */
  className?: string;
  /** The panel element, so the live panel can move focus into it. */
  frameRef?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={frameRef}
      tabIndex={-1}
      className={
        'focus:outline-none ' +
        (className ||
        `fixed z-[70] flex flex-col bg-paper border-line-strong animate-slide-up bottom-0 left-[var(--shell-left,0px)] right-0 mx-auto rounded-t-card border-outline border-b-0 shadow-sheet tab:max-w-[640px] ${
          tall ? 'h-[88dvh]' : 'h-[56dvh]'
        } lap:left-auto lap:right-4 lap:bottom-4 lap:mx-0 lap:w-[400px] lap:max-w-none lap:h-[min(78dvh,700px)] lap:rounded-card lap:border-b-outline lap:shadow-hard-lg`)
      }
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      role="dialog"
      aria-label="Sparky chat"
    >
      {header}
      {question}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4">{messages}</div>
      {chips ? <div className="px-4 pb-1 flex-shrink-0">{chips}</div> : null}
      <div className="bg-card px-4 py-3 flex-shrink-0 border-t-2 border-[color:var(--chat-rule)]">{composer}</div>
    </div>
  );
}

/** The panel's header bar (ink in Notebook, night blue in Adventure): Sparky, who he is helping, New, About Sparky, full screen, taller, close. */
export function PanelHeader({
  subtitle,
  busy,
  tall,
  onNewChat,
  onToggleTall,
  onClose,
  aboutOpen = false,
  onAbout,
  fullScreenHref = '/chat',
}: {
  subtitle: string;
  busy: boolean;
  tall: boolean;
  onNewChat: () => void;
  onToggleTall: () => void;
  onClose: () => void;
  /** The full-screen chat, with the screen to come back to (src/lib/chatReturn.ts). */
  fullScreenHref?: string;
  /** "About Sparky" is showing (src/lib/chatAboutSparky.ts). */
  aboutOpen?: boolean;
  /** Opens and closes "About Sparky"; no button without it. */
  onAbout?: () => void;
}) {
  // A compact bar, not PageHeader: this is a sheet over a page that has its own header.
  return (
    <div className="bg-night pl-4 pr-2 min-h-[64px] py-2 flex items-center gap-1 flex-shrink-0 rounded-t-card [--sparky-line:white]">
      {/* Sparky's face is the "About Sparky" button (a small "i" on it): a 48px
          target drawn in the face's 32px, so the bar has room for its buttons on a phone. */}
      {onAbout ? (
        <button
          type="button"
          onClick={onAbout}
          aria-label={ABOUT_SPARKY_TITLE}
          aria-pressed={aboutOpen}
          className="relative -mx-2 w-12 h-12 shrink-0 grid place-items-center rounded-control [--focus-ring:var(--color-focus-ring-dark)]"
        >
          <Sparky mood="hello" size={32} />
          <span aria-hidden="true" className="absolute right-0 bottom-0.5 grid place-items-center w-5 h-5 rounded-full bg-card text-ink">
            <Icon name="info" size={16} tone="none" />
          </span>
        </button>
      ) : (
        <Sparky mood="hello" size={32} />
      )}
      <div className="flex-1 min-w-0 ml-1">
        <p className="text-card font-display text-title truncate">Sparky</p>
        <p className="text-card/70 text-caption font-bold truncate">{subtitle}</p>
      </div>
      <Button variant="onInk" onClick={onNewChat} disabled={busy} aria-label="New chat" className="shrink-0">
        New
      </Button>
      {/* Not while a reply is arriving: leaving now would lose the rest of it. */}
      <IconButton label="Open full screen" icon="expand" href={fullScreenHref} onDark disabled={busy} />
      <IconButton
        label={tall ? 'Make the chat smaller' : 'Make the chat taller'}
        icon={tall ? 'chevron-down' : 'chevron-up'}
        pressed={tall}
        onDark
        onClick={onToggleTall}
        className="lap:hidden"
      />
      <IconButton label="Close" icon="close" onDark onClick={onClose} />
    </div>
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
    <div className="bg-card border-b-2 border-[color:var(--chat-rule)] px-4 py-3 flex-shrink-0">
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
