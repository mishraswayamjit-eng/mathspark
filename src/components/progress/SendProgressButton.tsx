'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import { logError } from '@/lib/logger';
import { PROGRESS_NOT_NOW_LINE, progressReplyLine } from '@/lib/shareProgress';

/**
 * "Send my progress to my grown-up": one tap, no address to type. The server
 * sends the last 7 days to the parent email on record and answers with one
 * kind line, shown under the button in a live region. The address is never
 * shown ("Sent to your grown-up!").
 */
export default function SendProgressButton({ full = false }: { full?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState('');

  async function send() {
    if (busy) return;
    setBusy(true);
    setLine('');
    try {
      const res = await fetch('/api/share/progress', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
      const body: unknown = await res.json().catch(() => null);
      setLine(progressReplyLine(res.status, body).message);
    } catch (err) {
      logError('[share/progress] send', err);
      setLine(PROGRESS_NOT_NOW_LINE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button variant="secondary" icon="send" full={full} onClick={send} loading={busy}>
        Send my progress to my grown-up
      </Button>
      <p role="status" aria-live="polite" className="text-label text-ink-muted mt-2">
        {line}
      </p>
    </div>
  );
}
