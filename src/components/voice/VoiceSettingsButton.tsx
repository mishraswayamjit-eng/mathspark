'use client';

import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import VoicePicker from './VoicePicker';
import Icon from '@/components/ui/Icon';
import { useDialogFocus } from '@/components/ui/useDialogFocus';

/**
 * A 48px button that opens the voice picker in a sheet at the bottom of the
 * screen. Every prop is optional, so any screen can drop it in.
 *
 * `tone="dark"` draws the button for a dark (ink) header bar. Passing
 * `voiceOn` + `onVoiceOnChange` puts a "Sparky talks" switch at the top of the
 * sheet and makes the button's icon show whether the voice is on;
 * `soundsOn` + `onSoundsOnChange` adds a "Sound effects" switch under it.
 *
 * The sheet is a modal dialog: Escape, the backdrop and the Done button close
 * it; focus moves into it when it opens, stays inside it while it is open, and
 * goes back to the button when it closes. It is drawn at the end of the page
 * body, so it sits above whatever screen the button was placed on.
 */
interface VoiceSettingsButtonProps {
  /** 'light' (default): for a white or paper surface. 'dark': for the ink header bar. */
  tone?: 'light' | 'dark';
  voiceOn?: boolean;
  onVoiceOnChange?: (on: boolean) => void;
  soundsOn?: boolean;
  onSoundsOnChange?: (on: boolean) => void;
}

export default function VoiceSettingsButton({
  tone, voiceOn, onVoiceOnChange, soundsOn, onSoundsOnChange,
}: VoiceSettingsButtonProps) {
  const [open, setOpen] = useState(false);
  // Only a screen that passes the on/off setting gets the muted icon and the longer label.
  const knowsVoice = voiceOn !== undefined;
  const voiceOff = voiceOn === false;
  const triggerLabel = !knowsVoice
    ? "Choose Sparky's voice"
    : voiceOff
      ? "Sparky's voice is off. Open voice settings"
      : "Sparky's voice is on. Open voice settings";
  const triggerCls = tone === 'dark'
    ? 'border-white/70 bg-transparent text-white hover:border-white [--icon-fill:transparent] [--focus-ring:var(--color-focus-ring-dark)]'
    : 'border-line bg-card text-ink hover:border-line-strong [--icon-fill:transparent]';
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={triggerLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`w-12 h-12 flex-shrink-0 rounded-control border-2 flex items-center justify-center transition-colors ${triggerCls}`}
      >
        <Icon name={voiceOff ? 'sound-off' : 'sound-on'} size={26} />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <VoiceSheet
          knowsVoice={knowsVoice}
          onClose={close}
          voiceOn={voiceOn}
          onVoiceOnChange={onVoiceOnChange}
          soundsOn={soundsOn}
          onSoundsOnChange={onSoundsOnChange}
        />,
        document.body,
      )}
    </>
  );
}

/** The sheet itself, mounted while open: focus, Tab and Escape come from useDialogFocus. */
function VoiceSheet({
  knowsVoice, onClose, voiceOn, onVoiceOnChange, soundsOn, onSoundsOnChange,
}: Omit<VoiceSettingsButtonProps, 'tone'> & { knowsVoice: boolean; onClose: () => void }) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useDialogFocus(sheetRef, onClose);
  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center">
      {/* The backdrop. Not a button: Escape and "Done" are the keyboard ways out. */}
      <div className="absolute inset-0 bg-ink/60" onClick={onClose} aria-hidden="true" />
      <div
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-sheet-title"
        className="relative w-full max-w-[560px] max-h-[88dvh] overflow-y-auto bg-card border-outline border-b-0 border-line-strong rounded-t-card px-4 pt-4 motion-safe:animate-slide-up focus:outline-none"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h2 id="voice-sheet-title" className="font-display text-title text-ink">
              {knowsVoice ? <>Sparky&apos;s voice</> : <>Choose Sparky&apos;s voice</>}
            </h2>
            <p className="text-label font-medium text-ink-muted">Tap Listen to hear each one, then pick your favourite.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn-primary hover:bg-action-dark flex-shrink-0 min-w-[72px] px-4 text-label"
          >
            Done
          </button>
        </div>
        <VoicePicker
          voiceOn={voiceOn}
          onVoiceOnChange={onVoiceOnChange}
          soundsOn={soundsOn}
          onSoundsOnChange={onSoundsOnChange}
        />
      </div>
    </div>
  );
}
