'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';

// Shown only when the root layout itself cannot render. It replaces that
// layout, so it brings its own <html> and <body> and uses inline styles (the
// app's stylesheet may not be there). A full page load is the surest way back,
// because the layout is the part that broke.
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => logError('[global] error boundary', error), [error]);
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
          boxSizing: 'border-box',
          textAlign: 'center',
          background: '#f2f7fc',
          color: '#1d2a4d',
          fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <div style={{ fontSize: 64, marginBottom: 16 }} aria-hidden="true">🧮</div>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 8px' }}>
          Oops! Sparky tripped over a number!
        </h1>
        <p style={{ fontSize: 16, color: '#5d6b8c', margin: '0 0 24px' }}>
          Let&apos;s open MathSpark again and carry on.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            minHeight: 48,
            padding: '12px 32px',
            fontSize: 16,
            fontWeight: 800,
            color: '#ffffff',
            background: '#4f46e5',
            border: '2px solid #1d2a4d',
            borderRadius: 14,
            cursor: 'pointer',
          }}
        >
          Try Again
        </button>
      </body>
    </html>
  );
}
