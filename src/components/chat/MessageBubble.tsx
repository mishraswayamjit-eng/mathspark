'use client';

import VisualBoard from '@/components/visuals/VisualBoard';
import Icon from '@/components/ui/Icon';
import { extractVisual, type VisualSpec } from '@/lib/visuals/spec';
import { SparkyLine, ReplyText, plainReply } from './ChatParts';

export { plainReply };

export interface ChatBubbleMsg {
  role: 'user' | 'assistant';
  content: string;
  /** Preview of a photo the child sent with this message. */
  imageUrl?: string;
}

interface MessageBubbleProps {
  msg: ChatBubbleMsg;
  studentInitial: string;
  /**
   * Provided when a whiteboard panel sits beside the conversation (wide
   * screens, from 1180px): the picture is then drawn there, and the bubble
   * offers a button to bring an earlier picture back onto the board. On
   * narrower screens, and when this is not provided, the picture is drawn
   * inside the bubble.
   */
  onShowVisual?: (visual: VisualSpec) => void;
}

/**
 * One line of a conversation, shared by the full `/chat` page and the Sparky
 * panel. Sparky's lines are notes with his face (see SparkyLine); the child's
 * are bubbles with their initial: white with an ink outline in Notebook, indigo
 * with white words in Adventure (the --chat-me-* tokens). Height-agnostic: no
 * viewport assumptions, so it slots into any scroll container.
 */
export default function MessageBubble({ msg, studentInitial, onShowVisual }: MessageBubbleProps) {
  const isUser = msg.role === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end items-end gap-2 mb-4">
        <div className="max-w-[78%] min-w-0 bg-[color:var(--chat-me-surface)] text-[color:var(--chat-me-ink)] border-outline border-line-strong rounded-[var(--chat-me-shape)] px-4 py-2.5 shadow-hard-xs">
          {msg.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={msg.imageUrl}
              alt="Photo you sent"
              className="rounded-note border-2 border-line mb-2 max-h-56 max-w-full w-auto"
            />
          )}
          <p className="text-body leading-relaxed font-semibold whitespace-pre-wrap [overflow-wrap:anywhere]">{msg.content}</p>
        </div>
        <div
          className="w-9 h-9 rounded-full bg-night border-outline border-line-strong flex items-center justify-center text-card font-extrabold text-label flex-shrink-0"
          aria-hidden="true"
        >
          {studentInitial}
        </div>
      </div>
    );
  }

  // Sparky's reply may carry a whiteboard picture: draw it, never show its tag.
  const { text, visual } = extractVisual(msg.content);

  return (
    <SparkyLine mood="hello" wide={visual !== null}>
      {visual && (
        <div className={`mb-3 bg-card rounded-note border-2 border-hint-ink/30 p-2 ${onShowVisual ? 'min-[1180px]:hidden' : ''}`}>
          <VisualBoard spec={visual} />
        </div>
      )}
      {text && <ReplyText text={text} />}
      {visual && onShowVisual && (
        <button
          type="button"
          onClick={() => onShowVisual(visual)}
          className="hidden min-[1180px]:inline-flex items-center gap-2 mt-2 min-h-[48px] px-3 rounded-control border-2 border-line-strong bg-card text-ink text-label font-extrabold hover:bg-soft transition-colors"
        >
          <Icon name="paper" size={22} tone="action" />
          Show on the whiteboard
        </button>
      )}
    </SparkyLine>
  );
}
