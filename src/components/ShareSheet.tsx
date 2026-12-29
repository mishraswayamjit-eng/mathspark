'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { track } from '@vercel/analytics';
import { ShareCard } from './ShareCard';
import type { ShareCardData } from './ShareCard';
import IconButton from '@/components/ui/IconButton';
import ListRow from '@/components/ui/ListRow';
import Icon, { type IconName } from '@/components/ui/Icon';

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
    if (!parentEmail) {
      showToast("Add a parent email in Profile settings first!");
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
  // content area (beside the rail, offset by --shell-left).
  return (
    <div className="fixed inset-0 z-[90]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-ink/60" onClick={onClose} aria-hidden="true" />

      {/* Toast: centred over the content area, not over the rail */}
      {toast && (
        <div role="status" className="fixed top-6 left-[calc(50%_+_var(--shell-left,0px)_/_2)] -translate-x-1/2 z-[100] bg-ink text-card border-2 border-card px-5 py-3 rounded-full text-label font-bold animate-pop-in pointer-events-none w-max max-w-[min(20rem,calc(100vw_-_2rem))] text-center">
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
          className="pointer-events-auto relative w-full max-h-[92dvh] overflow-y-auto bg-card rounded-t-card border-t-2 border-x-2 border-ink animate-slide-up focus:outline-none tab:max-w-[560px] tab:rounded-card tab:border-2 tab:shadow-hard-lg"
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
          <div className="relative mx-4 mb-4 h-[208px] overflow-hidden rounded-card bg-paper border-2 border-ink tab:mx-6 tab:h-[290px]">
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
              subtitle={parentEmail
                ? `To ${parentEmail}`
                : 'Add parent email in Profile first'}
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

// ── Dialog focus ──────────────────────────────────────────────────────────────
// There is no shared dialog part yet, so this sheet keeps its own: focus moves
// into the sheet, Tab and Shift+Tab stay inside it, Escape closes it, and focus
// goes back to the button that opened it.

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useDialogFocus(ref: RefObject<HTMLElement>, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = () =>
      Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);

    (focusables()[0] ?? node).focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !node) return;
      const list = focusables();
      if (list.length === 0) {
        e.preventDefault();
        node.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !node.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !node.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [ref]);
}
