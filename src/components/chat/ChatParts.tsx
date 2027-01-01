'use client';

import type { ReactNode } from 'react';
import Sparky, { type SparkyMood } from '@/components/Sparky';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import IconButton from '@/components/ui/IconButton';
import { WidePage } from '@/components/ui/PageColumn';
import { ABOUT_SPARKY_LINE, ABOUT_SPARKY_OK, ABOUT_SPARKY_TITLE } from '@/lib/chatAboutSparky';
import PageHeader from '@/components/ui/PageHeader';
import VisualBoard from '@/components/visuals/VisualBoard';
import type { VisualSpec } from '@/lib/visuals/spec';
import TypingDots from './TypingDots';
import type { ChatChip } from './useSparkyChat';

/**
 * Sparky is asked to write plain text, and the chat shows it as written. If a
 * reply slips into Markdown anyway, take out the marks a child would otherwise
 * see: `**bold**` and `# heading`. Nothing else is touched (a single * can be
 * a multiplication sign).
 */
export function plainReply(text: string): string {
  return text
    .replace(/\*\*/g, '')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '');
}

// The pieces of a Sparky conversation, shared by the full /chat page, the
// Sparky panel and the developer story. Presentation only: nothing here sends
// anything. Both looks from one markup: the `--chat-*` tokens and the shared
// `.note` set the dress.
//
//   Sparky's lines: his face beside a note. Notebook: a yellow sticky note.
//     Adventure: a white speech card whose small corner points at him, his
//     face on a soft gold disc.
//   The child's lines: a bubble with their initial (see MessageBubble).
//     Notebook: white with an ink outline. Adventure: indigo, white words.
//   Suggestion chips: a drawn icon and the words, 48px tall.

/** Sparky's face and one note: what he says (a reply, the typing dots, a notice). */
export function SparkyLine({
  mood = 'hello',
  children,
  wide = false,
  live = false,
}: {
  mood?: SparkyMood;
  children: ReactNode;
  /** The note holds a picture: it may use nearly the whole width. */
  wide?: boolean;
  /** Announce changes to screen readers (the reply being written). */
  live?: boolean;
}) {
  return (
    <div className="flex items-end gap-2 mb-4">
      <div className="flex-shrink-0 mb-0.5 rounded-full bg-[color:var(--chat-face-surface)] p-[var(--chat-face-pad)]" aria-hidden="true">
        <Sparky mood={mood} size={36} />
      </div>
      <div
        className={`note rounded-[var(--chat-note-shape)] min-w-0 !px-4 !pt-3 !pb-3.5 ${wide ? 'w-[92%] tab:w-auto tab:max-w-[85%]' : 'max-w-[85%]'}`}
        aria-live={live ? 'polite' : undefined}
      >
        {children}
      </div>
    </div>
  );
}

/** The words of a reply inside a note: as written, never Markdown marks. */
export function ReplyText({ text, caret = false }: { text: string; caret?: boolean }) {
  return (
    <p className="text-body leading-relaxed font-semibold whitespace-pre-wrap [overflow-wrap:anywhere]">
      {plainReply(text)}
      {caret ? (
        <span className="inline-block w-1.5 h-4 bg-action motion-safe:animate-pulse ml-1 rounded-sm align-middle" aria-hidden="true" />
      ) : null}
    </p>
  );
}

/** The reply arriving word by word, with its picture (drawn here unless a whiteboard shows it). */
export function StreamingReply({
  text,
  visual,
  visualHere = true,
  visualClass = '',
}: {
  text: string;
  visual: VisualSpec | null;
  /** Draw the picture inside the note (false when a whiteboard sits beside the chat). */
  visualHere?: boolean;
  /** Extra classes for the picture's box (to hide it where a whiteboard shows it). */
  visualClass?: string;
}) {
  const showVisual = visual !== null && visualHere;
  return (
    <SparkyLine mood="thinking" wide={showVisual}>
      {showVisual && visual ? (
        <div className={`mb-3 pb-3 border-b-2 border-hint-ink/30 bg-card rounded-note p-2 ${visualClass}`}>
          <VisualBoard spec={visual} />
        </div>
      ) : null}
      <ReplyText text={text} caret />
    </SparkyLine>
  );
}

/** Sparky is thinking: his face and three dots. */
export function TypingReply() {
  return (
    <SparkyLine mood="thinking">
      <span className="sr-only">Sparky is typing</span>
      <TypingDots />
    </SparkyLine>
  );
}

/** "Getting ready…" while the conversation loads. */
export function ChatGettingReady({ size = 72 }: { size?: number }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3 py-8">
      <div className="animate-sparky-bounce">
        <Sparky mood="thinking" size={size} />
      </div>
      <p className="text-ink-muted text-label font-bold" role="status">Getting ready…</p>
    </div>
  );
}

/** Suggestion chips: one row that scrolls sideways on a phone, wrapping from `tab`. */
export function SuggestionChips({
  chips,
  onPick,
  disabled = false,
  wrap = true,
}: {
  chips: ChatChip[];
  onPick: (chip: ChatChip) => void;
  disabled?: boolean;
  /** Wrap onto more lines from `tab` (the full page). The panel keeps one row. */
  wrap?: boolean;
}) {
  return (
    <div
      className={`flex gap-2 overflow-x-auto py-1 px-0.5 scrollbar-hide ${wrap ? 'tab:flex-wrap tab:overflow-visible' : ''}`}
      role="group"
      aria-label="Ideas to ask Sparky"
    >
      {chips.map((c) => (
        <button
          key={c.label}
          type="button"
          onClick={() => onPick(c)}
          disabled={disabled}
          className="flex-shrink-0 inline-flex items-center gap-2 min-h-[48px] pl-3 pr-4 rounded-full bg-card border-2 border-line-strong text-ink text-label font-extrabold whitespace-nowrap shadow-hard-xs focus-visible:outline-offset-[-3px] hover:bg-soft active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-[transform,box-shadow,background-color] disabled:opacity-45"
        >
          <Icon name={c.icon} size={22} tone="sparky" />
          {c.label}
        </button>
      ))}
    </div>
  );
}

/**
 * "About Sparky" (src/lib/chatAboutSparky.ts): a calm card at the top of the
 * conversation saying that Sparky is a computer helper that can make mistakes,
 * and that grown-ups can see the chats. Shown the first time the chat opens on
 * a device and from the header's "About Sparky" button (useAboutSparky).
 */
export function AboutSparkyNote({ onClose }: { onClose: () => void }) {
  return (
    <section
      aria-label={ABOUT_SPARKY_TITLE}
      className="mb-4 flex items-start gap-3 rounded-card border-2 border-line-strong bg-card p-3 shadow-hard-xs animate-fade-in"
    >
      <Icon name="info" size={26} tone="action" className="shrink-0 mt-0.5 text-ink" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-title text-ink">{ABOUT_SPARKY_TITLE}</p>
        <p className="text-label font-semibold text-ink mt-0.5">{ABOUT_SPARKY_LINE}</p>
        <div className="mt-2">
          <Button variant="secondary" onClick={onClose}>{ABOUT_SPARKY_OK}</Button>
        </div>
      </div>
    </section>
  );
}

/** The header's "About Sparky" button: opens and closes the card above. */
export interface AboutControl {
  open: boolean;
  onToggle: () => void;
}

/** The daily cap was reached: a kind line from a sleepy Sparky, never an error. */
export function DailyCapNote() {
  return (
    <div className="flex items-center justify-center gap-3 py-1" role="status">
      <Sparky mood="sleepy" size={44} />
      <p className="text-body font-extrabold text-ink">Daily limit reached. See you tomorrow!</p>
    </div>
  );
}

/** A few chats left today (shown from five down). */
export function RemainingNote({ remaining }: { remaining: number }) {
  return (
    <p className="flex items-center justify-center gap-1.5 text-label font-bold text-hint-ink mb-2">
      <Icon name="streak" size={20} tone="hint" />
      {remaining} {remaining === 1 ? 'chat' : 'chats'} left today
    </p>
  );
}

// ── Layout ───────────────────────────────────────────────────────────────────

/**
 * The chat page's layout:
 *   Phone: the full height above the tabs. The header bar, the conversation on
 *     the paper, the chips, the composer on a white bar (its top corners round
 *     in Adventure: --chat-bar-shape).
 *   Tablet: a readable column (at most 760px) beside the rail, as a white card
 *     (Notebook: ink outline, hard shadow; Adventure: no outline, soft shadow,
 *     the stage's larger corners), the conversation on the paper inside it.
 *   From 1180px: the whiteboard beside the conversation.
 */
export function ChatFrame({
  header,
  messages,
  chips,
  composer,
  board,
}: {
  header: ReactNode;
  messages: ReactNode;
  chips: ReactNode;
  composer: ReactNode;
  board: ReactNode;
}) {
  return (
    <WidePage className="h-[calc(100dvh_-_var(--shell-bottom,0px))] flex flex-col tab:pb-6">
      {header}
      <div className="flex-1 min-h-0 grid grid-cols-1 min-[1180px]:grid-cols-[minmax(0,760px)_minmax(0,1fr)] min-[1180px]:gap-6">
        {/* ══ Conversation ══ */}
        <section
          aria-label="Conversation with Sparky"
          className="min-h-0 flex flex-col w-full tab:max-w-[760px] tab:bg-card tab:border-outline tab:border-line-strong tab:rounded-stage tab:shadow-hard tab:overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto bg-paper px-4 py-4 tab:px-6 tab:py-5 focus-visible:outline-offset-[-3px]">{messages}</div>

          {chips ? <div className="px-4 pt-2 flex-shrink-0 bg-paper tab:px-6">{chips}</div> : null}

          <div className="bg-card px-4 py-3 flex-shrink-0 border-t-2 border-[color:var(--chat-rule)] rounded-t-[var(--chat-bar-shape)] tab:rounded-none tab:px-5">
            {composer}
          </div>
        </section>

        {/* ══ Whiteboard (from 1180px) ══ */}
        <div className="hidden min-[1180px]:block min-h-0">{board}</div>
      </div>
    </WidePage>
  );
}

/** The chat page's header: Sparky, "Maths tutor · Online", back, About Sparky and New chat. */
export function ChatHeader({ onNewChat, busy, about, backHref = '/home' }: { onNewChat: () => void; busy: boolean; about?: AboutControl; /** Where Back goes: the screen the chat was opened from, else Home. */ backHref?: string }) {
  return (
    <PageHeader
      title={
        <span className="flex items-center gap-2 [--sparky-line:white] tab:[--sparky-line:var(--color-ink)]">
          <Sparky mood="hello" size={32} />
          Sparky
        </span>
      }
      subtitle="Maths tutor · Online"
      backHref={backHref}
      backLabel="Back"
      right={
        <span className="flex items-center gap-2">
          {about ? (
            <IconButton
              label={ABOUT_SPARKY_TITLE}
              icon="info"
              pressed={about.open}
              onDark
              onClick={about.onToggle}
            />
          ) : null}
          <Button variant="onInk" onClick={onNewChat} disabled={busy} className="shrink-0">
            New chat
          </Button>
        </span>
      }
    />
  );
}
