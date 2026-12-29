'use client';

import { useRef, useState } from 'react';
import { track } from '@vercel/analytics';
import { ShareCard } from './ShareCard';
import type { ShareCardData } from './ShareCard';
import IconButton from '@/components/ui/IconButton';
import ListRow from '@/components/ui/ListRow';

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
  /**
   * No longer used: the parent's WhatsApp number is not collected (owner
   * decision). Still accepted so older callers compile; remove it there, then here.
   */
  parentWhatsApp?: string;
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
      showToast('Image saved! Choose a contact in WhatsApp and attach it 📎');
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
      showToast("Add a parent email in Profile settings first! ⚙️");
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
        showToast(`Sent to ${json.sentTo}! ✉️`);
        track('share_email_sent', { cardType: card.type });
        setTimeout(onClose, 2500);
      } else {
        showToast(json.error ?? 'Could not send. Try again.');
      }
    } catch {
      showToast('Network error. Try again.');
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
      showToast('Saved! Share it anywhere you like 📸');
      track('share_completed', { cardType: card.type, method: 'gallery' });
    } else {
      showToast('Could not generate image. Please try again.');
    }
    setSharing(null);
  }

  return (
    <div className="fixed inset-0 z-[90] flex flex-col justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-ink/70" onClick={onClose} aria-hidden="true" />

      {/* Toast */}
      {toast && (
        <div role="status" className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] bg-ink text-white border-2 border-white px-5 py-3 rounded-full text-label font-bold animate-pop-in pointer-events-none max-w-xs text-center">
          {toast}
        </div>
      )}

      {/* Sheet */}
      <div role="dialog" aria-modal="true" aria-label="Share with parents" className="relative bg-card rounded-t-card border-t-2 border-x-2 border-ink max-w-lg mx-auto w-full animate-slide-up">

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
          <div className="min-w-0">
            <h2 className="font-display text-title text-ink">Share with Parents <span aria-hidden="true">📤</span></h2>
            <p className="text-caption text-ink-muted">Choose how to share this achievement</p>
          </div>
          <IconButton label="Close" onClick={onClose}>✕</IconButton>
        </div>

        {/* Card preview (scaled to fit) */}
        <div className="mx-4 mb-4 overflow-hidden rounded-card bg-soft border-2 border-line"
          style={{ height: 200, position: 'relative' }}>
          <div style={{
            position: 'absolute', top: 0, left: '50%',
            transform: 'translateX(-50%) scale(0.37)',
            transformOrigin: 'top center',
            width: 540,
          }}>
            <ShareCard card={card} />
          </div>
        </div>

        {/* Hidden full-size card used for PNG export */}
        <div style={{ position: 'fixed', left: -9999, top: 0, pointerEvents: 'none', zIndex: -1 }}>
          <ShareCard ref={exportRef} card={card} />
        </div>

        {/* Share options */}
        <div className="px-4 pb-8 space-y-3">
          <ShareOption
            emoji="📱"
            title="Send via WhatsApp"
            subtitle="Choose a contact · image + message"
            tileClass="bg-success-soft"
            loading={sharing === 'whatsapp'}
            onClick={handleWhatsApp}
          />
          <ShareOption
            emoji="📧"
            title="Send via Email"
            subtitle={parentEmail
              ? `To ${parentEmail}`
              : 'Add parent email in Profile first'}
            tileClass="bg-soft"
            loading={sharing === 'email'}
            onClick={handleEmail}
          />
          <ShareOption
            emoji="📸"
            title="Save to Gallery"
            subtitle="Download as image · share anywhere"
            tileClass="bg-hint"
            loading={sharing === 'gallery'}
            onClick={handleGallery}
          />
        </div>
      </div>
    </div>
  );
}

// ── ShareOption row ───────────────────────────────────────────────────────────

function ShareOption({
  emoji, title, subtitle, tileClass, loading, onClick,
}: {
  emoji: string; title: string; subtitle: string;
  tileClass: string; loading: boolean; onClick: () => void;
}) {
  return (
    <ListRow
      emoji={loading ? '⏳' : emoji}
      tileClass={tileClass}
      title={title}
      sub={loading ? 'One moment…' : subtitle}
      onClick={onClick}
      disabled={loading}
    />
  );
}
