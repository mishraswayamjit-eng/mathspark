'use client';

import { useEffect, useRef, useState } from 'react';
import { track } from '@vercel/analytics';
import { ShareCard } from './ShareCard';
import type { ShareCardData } from './ShareCard';
import IconButton from '@/components/ui/IconButton';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import ListRow from '@/components/ui/ListRow';
import Icon, { type IconName } from '@/components/ui/Icon';
import {
  NO_PARENT_EMAIL_LINE, canTrySendingEmail, parentEmailFromReply, shareEmailSubtitle,
  type ParentEmailOnRecord,
} from '@/lib/shareEmail';

// ── WhatsApp message templates ────────────────────────────────────────────────

function buildWhatsAppMessage(card: ShareCardData): string {
  if (card.type === 'lesson') {
    const { studentName, topicName, correct, total, xp } = card.data;
    return (
      `🌟 ${studentName} just completed a maths lesson on MathSpark!\n` +
      `📐 Topic: ${topicName}\n` +
      `🎯 Score: ${correct}/${total} correct\n` +
      `⭐ Earned ${xp} XP\n` +
      `Keep encouraging them! 💪`
    );
  }
  if (card.type === 'mocktest') {
    const { studentName, score, totalQ, pct, strongTopic, weakTopic } = card.data;
    return (
      `📝 ${studentName} just took an IPM Mock Test on MathSpark!\n` +
      `🎯 Score: ${score}/${totalQ} (${pct}%)\n` +
      `💪 Strongest: ${strongTopic}\n` +
      `📚 Focus on: ${weakTopic}\n` +
      `They're preparing for the IPM exam! 🏆`
    );
  }
  if (card.type === 'badge') {
    const { studentName, badgeName, badgeDesc } = card.data;
    return (
      `🏅 ${studentName} just earned the ${badgeName} badge on MathSpark!\n` +
      `${badgeDesc}\n` +
      `So proud of their maths journey! 🌟`
    );
  }
  if (card.type === 'streak') {
    const { studentName, streakDays } = card.data;
    return (
      `🔥 ${studentName} has practised maths for ${streakDays} days in a row on MathSpark!\n` +
      `That's incredible dedication! Keep cheering them on 💪`
    );
  }
  if (card.type === 'mastered') {
    const { studentName, topicName } = card.data;
    return (
      `🏆 ${studentName} just MASTERED ${topicName} on MathSpark!\n` +
      `So proud of their hard work and dedication! 🌟`
    );
  }
  return '';
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface ShareSheetProps {
  card:            ShareCardData;
  studentId:       string;
  /**
   * Only for the developer stories (no server there). In the app the sheet asks the
   * server for the parent email on record (given at sign-up) when it opens.
   */
  parentEmail?:    string;
  onClose:         () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ShareSheet({
  card, parentEmail, onClose,
}: ShareSheetProps) {
  const [sharing, setSharing] = useState<'whatsapp' | 'email' | 'gallery' | null>(null);
  const [toast,   setToast]   = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  // Where an email would go: the parent email on record for this child, from the
  // server (never this device's storage). undefined while it is not known yet.
  const [emailOnRecord, setEmailOnRecord] = useState<ParentEmailOnRecord>(parentEmail || undefined);
  useEffect(() => {
    let live = true;
    fetch('/api/share/email', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : undefined))
      .then((body: unknown) => {
        const found = parentEmailFromReply(body);
        if (live && found !== undefined) setEmailOnRecord(found);
      })
      .catch(() => {
        // Not known: tapping still asks the server, which sends to the address on record.
      });
    return () => { live = false; };
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  }

  async function captureImage(): Promise<Blob | null> {
    if (!exportRef.current) return null;
    try {
      const { generateShareImage } = await import('@/lib/shareImage');
      return generateShareImage(exportRef.current);
    } catch {
      return null;
    }
  }

  function saveBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a   = document.createElement('a');
    a.href     = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  // ── WhatsApp ───────────────────────────────────────────────────────────────
  async function handleWhatsApp() {
    setSharing('whatsapp');
    track('share_initiated', { cardType: card.type, method: 'whatsapp' });

    const message = buildWhatsAppMessage(card);

    try {
      const blob = await captureImage();

      // Try Web Share API with file (works on mobile Chrome/Safari)
      if (blob && typeof navigator.canShare === 'function') {
        const file = new File([blob], 'mathspark-achievement.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'MathSpark Achievement', text: message, files: [file] });
          track('share_completed', { cardType: card.type, method: 'whatsapp_native' });
          setSharing(null);
          onClose();
          return;
        }
      }

      // Fallback: save the image and open WhatsApp's ordinary share link with
      // the message; the grown-up chooses who to send it to there.
      if (blob) saveBlob(blob, 'mathspark-achievement.png');
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
      showToast('Image saved! Choose a contact in WhatsApp and attach it.');
      track('share_completed', { cardType: card.type, method: 'whatsapp_fallback' });

    } catch (err) {
      // AbortError = user cancelled the native share sheet — that's fine
      if ((err as Error).name !== 'AbortError') {
        showToast('Could not share. Try "Save to Gallery" instead.');
      }
    } finally {
      setSharing(null);
    }
  }

  // ── Email ──────────────────────────────────────────────────────────────────
  async function handleEmail() {
    if (!canTrySendingEmail(emailOnRecord)) {
      showToast(NO_PARENT_EMAIL_LINE);
      return;
    }
    setSharing('email');
    track('share_initiated', { cardType: card.type, method: 'email' });

    try {
      const res  = await fetch('/api/share/email', {
        method:  'POST',
        headers: { 'content-type': 'application/json' },
        body:    JSON.stringify({ cardType: card.type, cardData: card.data }),
      });
      const json = await res.json() as { success?: boolean; sentTo?: string; error?: string };
      if (res.ok && json.success) {
        showToast(`Sent to ${json.sentTo}!`);
        track('share_email_sent', { cardType: card.type });
        setTimeout(onClose, 2500);
      } else {
        showToast(json.error ?? 'Could not send. Try again.');
      }
    } catch {
      showToast('Could not connect. Try again.');
    } finally {
      setSharing(null);
    }
  }

  // ── Gallery ────────────────────────────────────────────────────────────────
  async function handleGallery() {
    setSharing('gallery');
    track('share_initiated', { cardType: card.type, method: 'gallery' });

    const blob = await captureImage();
    if (blob) {
      saveBlob(blob, 'mathspark-achievement.png');
      showToast('Saved! Share it anywhere you like.');
      track('share_completed', { cardType: card.type, method: 'gallery' });
    } else {
      showToast('Could not generate image. Please try again.');
    }
    setSharing(null);
  }

  const sheetRef = useRef<HTMLDivElement>(null);
  useDialogFocus(sheetRef, onClose);

  // Phone: a sheet from the bottom. From a tablet: a card in the middle of the
  // content area (beside the rail, offset by --shell-left). The frame has the
  // surface outline (ink in Notebook, none in Adventure); the toast sits on the
  // navigation surface (ink in Notebook, night blue in Adventure).
  return (
    <div className="fixed inset-0 z-[90]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-ink/60" onClick={onClose} aria-hidden="true" />

      {/* Toast: centred over the content area, not over the rail */}
      {toast && (
        <div role="status" className="fixed top-6 left-[calc(50%_+_var(--shell-left,0px)_/_2)] -translate-x-1/2 z-[100] bg-night text-card border-2 border-card px-5 py-3 rounded-full text-label font-bold animate-pop-in pointer-events-none w-max max-w-[min(20rem,calc(100vw_-_2rem))] text-center">
          {toast}
        </div>
      )}

      <div className="absolute inset-y-0 right-0 left-[var(--shell-left,0px)] flex items-end tab:items-center tab:justify-center tab:p-6 pointer-events-none">
        {/* Sheet */}
        <div
          ref={sheetRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Share with parents"
          className="pointer-events-auto relative w-full max-h-[92dvh] overflow-y-auto bg-card rounded-t-card border-outline border-b-0 border-line-strong animate-slide-up focus:outline-none tab:max-w-[560px] tab:rounded-card tab:border-b-outline tab:shadow-hard-lg"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 tab:px-6 tab:pt-5">
            <div className="min-w-0">
              <h2 className="font-display text-title text-ink flex items-center gap-2">
                Share with Parents <Icon name="share" size={26} tone="action" />
              </h2>
              <p className="text-caption font-bold text-ink-muted">Choose how to share this achievement</p>
            </div>
            <IconButton label="Close" icon="close" onClick={onClose} />
          </div>

          {/* Card preview (scaled to fit) */}
          <div className="relative mx-4 mb-4 h-[208px] overflow-hidden rounded-card bg-paper border-outline border-line-strong tab:mx-6 tab:h-[290px]">
            <div className="absolute top-2 left-1/2 w-[540px] origin-top -translate-x-1/2 scale-[0.37] tab:scale-[0.51]">
              <ShareCard card={card} />
            </div>
          </div>

          {/* Hidden full-size card used for PNG export */}
          <div aria-hidden="true" style={{ position: 'fixed', left: -9999, top: 0, pointerEvents: 'none', zIndex: -1 }}>
            <ShareCard ref={exportRef} card={card} />
          </div>

          {/* Share options */}
          <div className="px-4 pb-8 space-y-3 tab:px-6 tab:pb-6">
            <ShareOption
              icon="chat"
              title="Send via WhatsApp"
              subtitle="Choose a contact · image + message"
              tileClass="bg-success-soft"
              loading={sharing === 'whatsapp'}
              onClick={handleWhatsApp}
            />
            <ShareOption
              icon="mail"
              title="Send via Email"
              subtitle={shareEmailSubtitle(emailOnRecord)}
              tileClass="bg-action-soft"
              loading={sharing === 'email'}
              onClick={handleEmail}
            />
            <ShareOption
              icon="camera"
              title="Save to Gallery"
              subtitle="Download as image · share anywhere"
              tileClass="bg-hint"
              loading={sharing === 'gallery'}
              onClick={handleGallery}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ShareOption row ───────────────────────────────────────────────────────────

function ShareOption({
  icon, title, subtitle, tileClass, loading, onClick,
}: {
  icon: IconName; title: string; subtitle: string;
  tileClass: string; loading: boolean; onClick: () => void;
}) {
  return (
    <ListRow
      icon={loading ? 'clock' : icon}
      tileClass={tileClass}
      title={title}
      sub={loading ? 'One moment…' : subtitle}
      onClick={onClick}
      disabled={loading}
    />
  );
}

