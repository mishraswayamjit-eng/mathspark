'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sparky from '@/components/Sparky';
import PageHeader from '@/components/ui/PageHeader';
import MessageBubble from '@/components/chat/MessageBubble';
import ChatComposer from '@/components/chat/ChatComposer';
import {
  ChatFrame, StreamingReply, TypingReply, ChatGettingReady, SuggestionChips, DailyCapNote,
} from '@/components/chat/ChatParts';
import { useSparkyChat, getQuickReplies } from '@/components/chat/useSparkyChat';
import { useVoiceLoop } from '@/components/chat/useVoiceLoop';
import { WhiteboardPanel } from '@/components/visuals/VisualBoard';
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
    <ChatFrame
      header={
        <PageHeader
          title={
            <span className="flex items-center gap-2 [--sparky-line:white] tab:[--sparky-line:var(--color-ink)]">
              <Sparky mood="hello" size={32} />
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
      }
      messages={
        <>
          {!initialized && <ChatGettingReady size={80} />}

          {initialized && messages.map((msg) => (
            <MessageBubble key={msg.id} msg={msg} studentInitial={studentInitial} onShowVisual={setPinned} />
          ))}

          {/* Reply in progress */}
          {isLoading && (live.text ? (
            <StreamingReply text={live.text} visual={live.visual} visualClass="min-[1180px]:hidden" />
          ) : (
            <TypingReply />
          ))}

          <div ref={messagesEndRef} />
        </>
      }
      chips={
        !isLoading && !rateLimited ? (
          <SuggestionChips
            chips={getQuickReplies(studentGrade)}
            onPick={(qr) => sendMessage(qr.message, null, { usePhoto: false })}
            disabled={isLoading}
          />
        ) : null
      }
      composer={
        rateLimited ? (
          <DailyCapNote />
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
        )
      }
      board={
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
      }
    />
  );
}
