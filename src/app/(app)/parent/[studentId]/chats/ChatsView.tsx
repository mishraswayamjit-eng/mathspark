'use client';

import type { ReactNode } from 'react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import Icon from '@/components/ui/Icon';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import SectionTitle from '@/components/ui/SectionTitle';
import VisualBoard from '@/components/visuals/VisualBoard';
import { plainReply } from '@/components/chat/ChatParts';
import { extractVisual } from '@/lib/visuals/spec';
import { displayName } from '@/lib/displayName';
import {
  CHATS_MORE, CHATS_PICK_LINE, CHATS_SUBTITLE, CHATS_TITLE, CHAT_NO_FIRST_LINE, MESSAGES_MORE,
  chatWhen, chatsEmptyLine, chatsIntro, chatsPageTitle, messageCountLabel,
  type ChildChatMessage, type ChildChatSession,
} from '@/lib/parent/childChats';
import { FormMessage } from '../../../auth/_parts/Field';
import ParentFrame from '../../_parts/ParentFrame';

// "Sparky chats" (src/lib/parent/childChats.ts): a read-only view of one child's
// chats with Sparky, in the parent area's calm Notebook look. Presentational:
// page.tsx fetches and keeps the state; the dev story passes sample data.
//
//   Phone     one column: the chat being read (when one is picked), then the list
//   Tablet+   two panes: the list | the chat being read

const BACK = { backHref: '/parent/dashboard?view=manage', backLabel: 'Back to the parent dashboard' };

/** The frame of the page: the header and the two panes. */
export function ChatsLayout({
  childName,
  list,
  reading,
  readingFirst = false,
}: {
  childName: string;
  list: ReactNode;
  reading: ReactNode;
  /** On a phone, show the chat being read above the list (a chat was picked). */
  readingFirst?: boolean;
}) {
  const name = displayName(childName);
  return (
    <ParentFrame header={{ title: name ? chatsPageTitle(name) : CHATS_TITLE, subtitle: CHATS_SUBTITLE, ...BACK }}>
      <Panes
        main={list}
        side={reading}
        tab="minmax(0,1fr) minmax(0,1.35fr)"
        lap="minmax(0,420px) minmax(0,1fr)"
        phoneOrder={readingFirst ? ['side', 'main'] : ['main', 'side']}
        className="lap:gap-10"
      />
    </ParentFrame>
  );
}

/** While the first page of chats arrives. */
export function ChatsSkeleton() {
  return (
    <ParentFrame header={{ title: CHATS_TITLE, subtitle: CHATS_SUBTITLE, ...BACK }}>
      <Panes
        main={<LoadingState rows={4} label="Getting the chats ready" />}
        side={
          <div className="hidden tab:block" aria-hidden="true">
            <LoadingState rows={1} shape="card" />
          </div>
        }
        tab="minmax(0,1fr) minmax(0,1.35fr)"
        lap="minmax(0,420px) minmax(0,1fr)"
        className="lap:gap-10"
      />
    </ParentFrame>
  );
}

// ─── The list ────────────────────────────────────────────────────────────────

export interface ChatListProps {
  childName: string;
  sessions: ChildChatSession[];
  selectedId: string | null;
  onPick: (id: string) => void;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
  /** A plain line when the chats (or the next page) could not load. */
  message?: string | null;
}

export function ChatList({ childName, sessions, selectedId, onPick, hasMore, loadingMore, onMore, message = null }: ChatListProps) {
  const name = displayName(childName);
  return (
    <div className="space-y-4">
      <p className="text-label text-ink-muted">{chatsIntro(name)}</p>
      {sessions.length === 0 && !message ? (
        <EmptyState icon="chat" title="No Sparky chats yet" line={chatsEmptyLine(name)} />
      ) : (
        <Card as="section" pad="none" aria-label={CHATS_TITLE}>
          <ul>
            {sessions.map((s) => {
              const on = s.id === selectedId;
              return (
                <li key={s.id} className="border-b-2 border-line last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onPick(s.id)}
                    aria-current={on ? 'true' : undefined}
                    className={`w-full text-left flex items-start gap-3 px-4 py-3 min-h-[64px] transition-colors focus-visible:outline-offset-[-3px] ${
                      on ? 'bg-action-soft' : 'hover:bg-soft'
                    }`}
                  >
                    <Icon name="chat" size={24} tone={on ? 'action' : 'none'} className="shrink-0 mt-0.5 text-ink" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-caption font-bold text-ink-muted">
                        {`${chatWhen(s.startedAt)} · ${messageCountLabel(s.messageCount)}`}
                      </span>
                      <span className="block text-label font-bold text-ink line-clamp-2 [overflow-wrap:anywhere]">
                        {s.firstLine || CHAT_NO_FIRST_LINE}
                      </span>
                    </span>
                    <Icon name="chevron-right" size={20} tone="none" className="shrink-0 mt-1 text-ink-muted" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {message ? <FormMessage>{message}</FormMessage> : null}
      {hasMore ? (
        <Button variant="secondary" full onClick={onMore} loading={loadingMore}>{CHATS_MORE}</Button>
      ) : null}
    </div>
  );
}

// ─── One chat ────────────────────────────────────────────────────────────────

export interface ChatTranscriptProps {
  childName: string;
  /** The chat being read; null when none is picked yet. */
  session: ChildChatSession | null;
  messages: ChildChatMessage[];
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
  message?: string | null;
}

export function ChatTranscript({
  childName, session, messages, loading, hasMore, loadingMore, onMore, message = null,
}: ChatTranscriptProps) {
  const name = displayName(childName);

  if (!session) {
    return (
      <div className="hidden tab:block">
        <EmptyState icon="chat" title={CHATS_TITLE} line={CHATS_PICK_LINE} />
      </div>
    );
  }

  return (
    <Card as="section" pad="lg" aria-label={`Chat of ${chatWhen(session.startedAt)}`}>
      <SectionTitle as="h2" size="title" aside={messageCountLabel(session.messageCount)}>
        {chatWhen(session.startedAt)}
      </SectionTitle>
      {loading ? (
        <LoadingState rows={3} label="Getting this chat ready" />
      ) : (
        <ol className="mt-2 space-y-3">
          {messages.map((m) => (
            <ChatLine key={m.id} msg={m} childName={name} />
          ))}
        </ol>
      )}
      {message ? <div className="mt-3"><FormMessage>{message}</FormMessage></div> : null}
      {hasMore && !loading ? (
        <div className="mt-4">
          <Button variant="secondary" full onClick={onMore} loading={loadingMore}>{MESSAGES_MORE}</Button>
        </div>
      ) : null}
    </Card>
  );
}

/** One message: who said it, when, and the words (Sparky's picture drawn, never its tag). */
function ChatLine({ msg, childName }: { msg: ChildChatMessage; childName: string }) {
  const isChild = msg.role === 'user';
  const { text, visual } = isChild ? { text: msg.text, visual: null } : extractVisual(msg.text);
  const time = new Date(msg.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  return (
    <li
      className={`rounded-control border-2 px-3 py-2.5 ${
        isChild ? 'bg-card border-line tab:ml-10' : 'bg-soft border-line tab:mr-10'
      }`}
    >
      <p className="flex items-center gap-2 text-caption font-extrabold text-ink-muted">
        <Icon name={isChild ? 'child' : 'sparkle'} size={18} tone={isChild ? 'action' : 'hint'} className="text-ink" />
        <span>{isChild ? childName : 'Sparky'}</span>
        <span className="font-bold">{time}</span>
      </p>
      {visual ? (
        <div className="mt-2 bg-card rounded-note border-2 border-line p-2">
          <VisualBoard spec={visual} />
        </div>
      ) : null}
      {text ? (
        <p className="mt-1 text-body text-ink whitespace-pre-wrap [overflow-wrap:anywhere]">
          {isChild ? text : plainReply(text)}
        </p>
      ) : null}
    </li>
  );
}
