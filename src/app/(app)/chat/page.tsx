'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sparky from '@/components/Sparky';
import PageHeader from '@/components/ui/PageHeader';
import MessageBubble, { plainReply } from '@/components/chat/MessageBubble';
import TypingDots from '@/components/chat/TypingDots';
import ChatComposer from '@/components/chat/ChatComposer';
import { useSparkyChat, getQuickReplies } from '@/components/chat/useSparkyChat';
import { useVoiceLoop } from '@/components/chat/useVoiceLoop';
import VisualBoard, { WhiteboardPanel } from '@/components/visuals/VisualBoard';
import { extractVisual, type VisualSpec } from '@/lib/visuals/spec';
import { startersForTopics } from '@/lib/visuals/topicMap';
import { getTopicsForGrade } from '@/data/topicTree';

// ── Main component ────────────────────────────────────────────────────────────

export default function ChatPage() {
  const router = useRouter();

  const {
    studentGrade,
    messages, input, setInput,
    isLoading, streamingMsg, rateLimited, initialized,
    sendMessage, startNewChat,
    studentInitial, inputRef,
    attachment, attachmentNotice, attachImage, clearAttachment,
  } = useSparkyChat({ onNoStudent: () => router.replace('/start') });

  // Voice conversation: what the child says is sent like a typed message.
  const voice = useVoiceLoop((text) => sendMessage(text, null, { usePhoto: false }));

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom whenever messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingMsg]);

  // ── Whiteboard ────────────────────────────────────────────────────────────
  // The reply being streamed, split into what to read and what to draw.
  const live = extractVisual(streamingMsg);

  // The most recent picture in the conversation.
  const latestVisual = useMemo<VisualSpec | null>(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role !== 'assistant') continue;
      const found = extractVisual(messages[i].content).visual;
      if (found) return found;
    }
    return null;
  }, [messages]);

  // An earlier picture the child asked to see again; a new message clears it.
  const [pinned, setPinned] = useState<VisualSpec | null>(null);
  useEffect(() => { setPinned(null); }, [messages.length]);

  const boardVisual = pinned ?? live.visual ?? latestVisual;

  // Starter cards for the empty whiteboard, from this grade's own topics.
  const starters = useMemo(
    () => startersForTopics(getTopicsForGrade(studentGrade).map((t) => t.name), 8),
    [studentGrade],
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    // Phones: the usual single column. Wide screens: the page breaks out of the
    // narrow app column into two panels, conversation and whiteboard.
    <div className="bg-paper h-[calc(100dvh_-_var(--shell-bottom,0px))] lg:fixed lg:left-[var(--shell-inset,0px)] lg:right-0 lg:top-0 lg:bottom-0 lg:h-auto lg:z-10">
      <div className="h-full mx-auto lg:max-w-6xl lg:grid lg:grid-cols-2 lg:gap-5 lg:p-5">

        {/* ══ Conversation ══ */}
        <div className="h-full min-h-0 flex flex-col bg-paper lg:bg-card lg:border-2 lg:border-ink lg:rounded-card lg:shadow-hard lg:overflow-hidden">

          {/* ── Header ── */}
          <PageHeader
            title={
              <span className="flex items-center gap-2">
                <Sparky mood="happy" size={32} />
                Sparky
              </span>
            }
            subtitle="Maths tutor · Online"
            backHref="/home"
            backLabel="Back"
            right={
              // Built here: the shared Button has no on-ink look.
              <button
                type="button"
                onClick={startNewChat}
                disabled={isLoading}
                className="shrink-0 min-h-[48px] px-3 rounded-control border-2 border-white/70 text-white text-label font-extrabold active:scale-95 transition-transform disabled:opacity-45"
              >
                New chat
              </button>
            }
          />

          {/* ── Messages area ── */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 lg:bg-paper">
            {!initialized && (
              <div className="flex flex-col items-center justify-center h-full gap-4">
                <div className="animate-sparky-bounce">
                  <Sparky mood="thinking" size={80} />
                </div>
                <p className="text-ink-muted text-label" role="status">Getting ready…</p>
              </div>
            )}

            {initialized && messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} studentInitial={studentInitial} onShowVisual={setPinned} />
            ))}

            {/* Reply in progress */}
            {isLoading && (
              <div className="flex items-end gap-2 mb-3">
                <div className="flex-shrink-0">
                  <Sparky mood="thinking" size={36} />
                </div>
                {live.text ? (
                  <div className="max-w-[85%] bg-card rounded-card rounded-bl-sm px-4 py-2.5 border-2 border-line">
                    {live.visual && (
                      <div className="lg:hidden mb-3 pb-3 border-b-2 border-line">
                        <VisualBoard spec={live.visual} />
                      </div>
                    )}
                    <p className="text-label leading-relaxed text-ink font-medium whitespace-pre-wrap [overflow-wrap:anywhere]">{plainReply(live.text)}</p>
                    <span className="inline-block w-1 h-4 bg-action animate-pulse ml-0.5 rounded" />
                  </div>
                ) : (
                  <div className="bg-card rounded-card rounded-bl-sm border-2 border-line">
                    <TypingDots />
                  </div>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* ── Quick reply chips ── */}
          {!isLoading && !rateLimited && (
            <div className="px-4 pt-2 pb-2 flex-shrink-0 lg:bg-paper">
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {getQuickReplies(studentGrade).map((qr) => (
                  <button
                    key={qr.label}
                    onClick={() => sendMessage(qr.message, null, { usePhoto: false })}
                    disabled={isLoading}
                    className="flex-shrink-0 bg-card border-2 border-line text-ink text-caption font-bold rounded-full px-3.5 hover:border-ink transition-colors whitespace-nowrap min-h-[48px]"
                  >
                    {qr.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Input area ── */}
          <div className="bg-card px-4 py-3 flex-shrink-0 border-t-2 border-line pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            {rateLimited ? (
              <p className="text-center text-ink-muted text-label py-2">
                Daily limit reached 🌟 See you tomorrow!
              </p>
            ) : (
              <ChatComposer
                input={input}
                setInput={setInput}
                onSend={() => { sendMessage(input); }}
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
            )}
          </div>
        </div>

        {/* ══ Whiteboard (wide screens) ══ */}
        <div className="hidden lg:block h-full min-h-0">
          <WhiteboardPanel
            visual={boardVisual}
            starters={starters}
            disabled={isLoading || rateLimited}
            onStarter={(prompt) => { sendMessage(prompt, null, { usePhoto: false }); }}
            onSketch={(file) => {
              // The sketch waits in the composer like a photo, so the child can add a note before sending.
              attachImage(file);
              if (!input.trim()) setInput('Here is my sketch on the whiteboard. What do you think?');
            }}
          />
        </div>
      </div>
    </div>
  );
}
