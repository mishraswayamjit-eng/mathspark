'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import { isParentLockedReply } from '@/lib/parent/grownUpLock';
import {
  CHATS_NOT_NOW_LINE, CHATS_TITLE, CHAT_NOT_NOW_LINE,
  type ChildChatMessage, type ChildChatPage, type ChildChatSession, type ChildChatsPage,
} from '@/lib/parent/childChats';
import EmptyState from '@/components/ui/EmptyState';
import { LockedParentScreen } from '../../_parts/GrownUpsDialog';
import { useGrownUpLock } from '../../_parts/useGrownUpLock';
import ParentFrame from '../../_parts/ParentFrame';
import { ChatList, ChatTranscript, ChatsLayout, ChatsSkeleton } from './ChatsView';

// ─── Page ──────────────────────────────────────────────────────────────────────
// "Sparky chats": a read-only view of one child's chats with Sparky, for the
// parent account the child belongs to (src/lib/parent/childChats.ts). Behind the
// parent lock: while locked it shows "Grown-ups only" and nothing about the
// child, and loads once the parent password has been typed. The layout is
// ChatsView; this page only fetches and keeps the state.

type Reply<T> = { ok: true; data: T } | { ok: false; locked: boolean };

async function getJson<T>(url: string): Promise<Reply<T>> {
  const r = await fetch(url, { cache: 'no-store' });
  if (r.ok) return { ok: true, data: (await r.json()) as T };
  const body: unknown = await r.json().catch(() => null);
  return { ok: false, locked: isParentLockedReply(r.status, body) };
}

export default function ParentChatsPage() {
  const params = useParams<{ studentId: string }>();
  const studentId = params?.studentId ?? '';
  const router = useRouter();
  const lock = useGrownUpLock();
  const { lock: relock } = lock;

  // The list of chats
  const [childName, setChildName] = useState('');
  const [sessions, setSessions] = useState<ChildChatSession[]>([]);
  const [listCursor, setListCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [listMessage, setListMessage] = useState<string | null>(null);
  const [loadingMoreChats, setLoadingMoreChats] = useState(false);

  // The chat being read
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChildChatMessage[]>([]);
  const [msgCursor, setMsgCursor] = useState<string | null>(null);
  const [loadingChat, setLoadingChat] = useState(false);
  const [loadingMoreMsgs, setLoadingMoreMsgs] = useState(false);
  const [chatMessage, setChatMessage] = useState<string | null>(null);
  // The chat the latest request is for, so a slow reply for another chat is ignored.
  const wanted = useRef<string | null>(null);

  const base = `/api/parent/children/${encodeURIComponent(studentId)}/chats`;

  const lockedNow = useCallback(() => {
    setSessions([]);
    setSelectedId(null);
    setMessages([]);
    relock();
  }, [relock]);

  // First page of chats (again after the password opens the area).
  useEffect(() => {
    if (!studentId) return;
    let live = true;
    setLoading(true);
    setListMessage(null);
    getJson<ChildChatsPage>(base)
      .then((res) => {
        if (!live) return;
        if (res.ok) {
          setChildName(res.data.child.name);
          setSessions(res.data.sessions);
          setListCursor(res.data.nextCursor);
          setNotFound(false);
        } else if (res.locked) {
          lockedNow();
        } else {
          setNotFound(true);
        }
        setLoading(false);
      })
      .catch((err) => {
        logError('[parent/chats] fetch chats', err);
        if (live) { setListMessage(CHATS_NOT_NOW_LINE); setLoading(false); }
      });
    return () => { live = false; };
  }, [base, studentId, lock.opened, lockedNow]);

  async function moreChats() {
    if (!listCursor || loadingMoreChats) return;
    setLoadingMoreChats(true);
    setListMessage(null);
    try {
      const res = await getJson<ChildChatsPage>(`${base}?cursor=${encodeURIComponent(listCursor)}`);
      if (res.ok) {
        setSessions((prev) => [...prev, ...res.data.sessions.filter((s) => !prev.some((p) => p.id === s.id))]);
        setListCursor(res.data.nextCursor);
      } else if (res.locked) lockedNow();
      else setListMessage(CHATS_NOT_NOW_LINE);
    } catch (err) {
      logError('[parent/chats] more chats', err);
      setListMessage(CHATS_NOT_NOW_LINE);
    } finally {
      setLoadingMoreChats(false);
    }
  }

  async function openChat(id: string) {
    wanted.current = id;
    setSelectedId(id);
    setMessages([]);
    setMsgCursor(null);
    setChatMessage(null);
    setLoadingChat(true);
    try {
      const res = await getJson<ChildChatPage>(`${base}/${encodeURIComponent(id)}`);
      if (wanted.current !== id) return;
      if (res.ok) {
        setMessages(res.data.messages);
        setMsgCursor(res.data.nextCursor);
      } else if (res.locked) lockedNow();
      else setChatMessage(CHAT_NOT_NOW_LINE);
    } catch (err) {
      logError('[parent/chats] fetch chat', err);
      if (wanted.current === id) setChatMessage(CHAT_NOT_NOW_LINE);
    } finally {
      if (wanted.current === id) setLoadingChat(false);
    }
    // On a phone the chat sits above the list: bring it into view.
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 699px)').matches) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  async function moreMessages() {
    const id = selectedId;
    if (!id || !msgCursor || loadingMoreMsgs) return;
    setLoadingMoreMsgs(true);
    setChatMessage(null);
    try {
      const res = await getJson<ChildChatPage>(`${base}/${encodeURIComponent(id)}?cursor=${encodeURIComponent(msgCursor)}`);
      if (wanted.current !== id) return;
      if (res.ok) {
        setMessages((prev) => [...prev, ...res.data.messages.filter((m) => !prev.some((p) => p.id === m.id))]);
        setMsgCursor(res.data.nextCursor);
      } else if (res.locked) lockedNow();
      else setChatMessage(CHAT_NOT_NOW_LINE);
    } catch (err) {
      logError('[parent/chats] more messages', err);
      setChatMessage(CHAT_NOT_NOW_LINE);
    } finally {
      setLoadingMoreMsgs(false);
    }
  }

  if (loading) return <ChatsSkeleton />;

  if (lock.locked) {
    return (
      <LockedParentScreen
        title={CHATS_TITLE}
        asking
        onAsk={() => {}}
        dialog={{
          busy: lock.busy,
          message: lock.message,
          onUnlock: (password) => { void lock.unlock(password); },
          onCancel: () => router.push('/parent/dashboard'),
        }}
      />
    );
  }

  if (notFound) {
    return (
      <ParentFrame header={{ title: CHATS_TITLE }} width="narrow">
        <div className="pt-2 tab:pt-6">
          <EmptyState
            icon="parent"
            title="Sign in to see these chats"
            line="Sparky chats open for the parent account that the child was added to."
            action={{ label: 'Parent sign in', href: '/auth/login' }}
          />
        </div>
      </ParentFrame>
    );
  }

  const selected = sessions.find((s) => s.id === selectedId) ?? null;

  return (
    <ChatsLayout
      childName={childName}
      readingFirst={selected !== null}
      list={
        <ChatList
          childName={childName}
          sessions={sessions}
          selectedId={selectedId}
          onPick={(id) => { void openChat(id); }}
          hasMore={listCursor !== null}
          loadingMore={loadingMoreChats}
          onMore={() => { void moreChats(); }}
          message={listMessage}
        />
      }
      reading={
        <ChatTranscript
          childName={childName}
          session={selected}
          messages={messages}
          loading={loadingChat}
          hasMore={msgCursor !== null}
          loadingMore={loadingMoreMsgs}
          onMore={() => { void moreMessages(); }}
          message={chatMessage}
        />
      }
    />
  );
}
