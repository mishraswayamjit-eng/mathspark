'use client';

import { useRef } from 'react';
import type { RefObject } from 'react';
import type { ChatAttachment } from '@/components/chat/useSparkyChat';
import { MAX_CHAT_MESSAGE_CHARS } from '@/components/chat/useSparkyChat';
import type { VoiceState } from '@/components/chat/useVoiceLoop';
import IconButton from '@/components/ui/IconButton';
import Button from '@/components/ui/Button';

interface ChatComposerProps {
  input: string;
  setInput: (value: string) => void;
  onSend: () => void;
  isLoading: boolean;
  inputRef: RefObject<HTMLInputElement>;

  /** Photo waiting to be sent with the next message. */
  attachment: ChatAttachment | null;
  attachmentNotice: string;
  onAttach: (file: File) => void;
  onClearAttachment: () => void;

  /** Voice conversation controls. */
  voiceSupported: boolean;
  voiceState: VoiceState;
  voiceHeard: string;
  voiceNotice: string;
  onVoiceStart: () => void;
  onVoiceStop: () => void;
}

const VOICE_LABEL: Record<Exclude<VoiceState, 'off'>, string> = {
  listening: 'Listening… say your question',
  thinking:  'Sparky is thinking…',
  speaking:  'Sparky is talking…',
};

/**
 * The chat input row shared by the full chat page and the floating widget:
 * photo button, text box, microphone (voice conversation) and send.
 */
export default function ChatComposer({
  input, setInput, onSend, isLoading, inputRef,
  attachment, attachmentNotice, onAttach, onClearAttachment,
  voiceSupported, voiceState, voiceHeard, voiceNotice, onVoiceStart, onVoiceStop,
}: ChatComposerProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const voiceOn = voiceState !== 'off';
  const voiceLabel = voiceState === 'off' ? '' : VOICE_LABEL[voiceState];
  const canSend = !isLoading && (input.trim().length > 0 || attachment !== null);

  return (
    <div className="space-y-2">
      {/* Voice status */}
      {voiceOn && (
        <div className="flex items-center gap-2 bg-action-soft border-2 border-line-strong rounded-control px-3 py-2" aria-live="polite">
          <span className="w-3 h-3 rounded-full bg-action border-2 border-[color:var(--fill-outline)] motion-safe:animate-pulse flex-shrink-0" aria-hidden="true" />
          <p className="flex-1 min-w-0 text-label font-bold text-ink truncate">
            {voiceState === 'listening' && voiceHeard ? voiceHeard : voiceLabel}
          </p>
        </div>
      )}
      {!voiceOn && voiceNotice && (
        <p className="ui-hint text-label font-bold !py-2">{voiceNotice}</p>
      )}

      {/* Photo waiting to be sent */}
      {attachment && (
        <div className="flex items-center gap-3 bg-card border-2 border-line-strong rounded-control p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={attachment.previewUrl}
            alt="Photo you are about to send"
            className="w-14 h-14 rounded-tile object-cover border-2 border-line flex-shrink-0"
          />
          <p className="flex-1 min-w-0 text-label font-bold text-ink">Photo ready. Add a note or just press send.</p>
          <IconButton label="Remove photo" icon="close" onClick={onClearAttachment} />
        </div>
      )}
      {attachmentNotice && (
        <p className="ui-hint text-label font-bold !py-2">{attachmentNotice}</p>
      )}

      <div className="flex items-center gap-2">
        {/* Photo of working */}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files && e.target.files[0];
            if (file) onAttach(file);
            e.target.value = '';   // allow picking the same photo again
          }}
        />
        <IconButton
          label="Add a photo of your working"
          icon="camera"
          onClick={() => fileRef.current?.click()}
          disabled={isLoading}
        />

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (canSend) onSend(); } }}
          placeholder="Ask Sparky anything maths…"
          aria-label="Message to Sparky"
          maxLength={MAX_CHAT_MESSAGE_CHARS}
          disabled={isLoading}
          className="flex-1 min-w-0 bg-[color:var(--chat-input-surface)] border-2 border-line-strong rounded-[var(--chat-input-shape)] px-4 py-2.5 text-body text-ink font-semibold placeholder:text-ink-muted placeholder:font-medium min-h-[48px] disabled:bg-soft"
        />

        {/* Voice conversation */}
        {voiceSupported && (
          <IconButton
            label={voiceOn ? 'Stop talking with Sparky' : 'Talk with Sparky'}
            icon="mic"
            pressed={voiceOn}
            onClick={voiceOn ? onVoiceStop : onVoiceStart}
            disabled={!voiceOn && isLoading}
          />
        )}

        <Button
          aria-label="Send"
          icon={isLoading ? undefined : 'send'}
          loading={isLoading}
          disabled={!canSend}
          onClick={onSend}
          className="!w-12 !px-0 shrink-0"
        >
          {null}
        </Button>
      </div>
    </div>
  );
}
