'use client';

import { useEffect } from 'react';
import { logError } from '@/lib/logger';
import { SparkyArt, SPARKY_LITERAL_PALETTE } from '@/components/Sparky';
import { sparkyOutlinePx } from '@/components/sparkyMoods';

// Shown only when the root layout itself cannot render. It replaces that
// layout, so it brings its own <html> and <body> and uses inline styles (the
// app's stylesheet, fonts and providers may not be there). A full page load is
// the surest way back, because the layout is the part that broke.
//
// Notebook look, self-contained: graph paper, one white card with an ink
// outline and a hard shadow, Sparky (kind) drawn inline with plain colours
// (the same drawing the app icons use, no CSS variables), one button.

// ── Colours ──────────────────────────────────────────────────────────────────
// The only colours on this screen: the design tokens' values (design/tokens.json),
// written out because CSS variables are not available here.
const COLOURS = {
  canvas: '#f2f7fc', // paper
  grid: '#dce8f4', // graph-paper lines
  card: '#ffffff',
  ink: '#1d2a4d', // text, outlines, hard shadows
  inkMuted: '#56648a', // second line
  action: '#4f46e5', // the one button
} as const;

const SPARKY_SIZE = 112;
const SPARKY_VIEWBOX_WIDTH = 132; // Sparky's full drawing is 132 units square

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => logError('[global] error boundary', error), [error]);
  const outline = sparkyOutlinePx(SPARKY_SIZE) * (SPARKY_VIEWBOX_WIDTH / SPARKY_SIZE);
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
          boxSizing: 'border-box',
          backgroundColor: COLOURS.canvas,
          backgroundImage:
            `linear-gradient(${COLOURS.grid} 1px, transparent 1px), ` +
            `linear-gradient(90deg, ${COLOURS.grid} 1px, transparent 1px)`,
          backgroundSize: '24px 24px',
          color: COLOURS.ink,
          fontFamily: 'Nunito, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <main
          style={{
            width: '100%',
            maxWidth: 440,
            boxSizing: 'border-box',
            padding: '28px 24px',
            textAlign: 'center',
            background: COLOURS.card,
            border: `2px solid ${COLOURS.ink}`,
            borderRadius: 18,
            boxShadow: `5px 5px 0 ${COLOURS.ink}`,
          }}
        >
          <svg
            width={SPARKY_SIZE}
            height={SPARKY_SIZE}
            viewBox={`-4 0 ${SPARKY_VIEWBOX_WIDTH} ${SPARKY_VIEWBOX_WIDTH}`}
            style={{ display: 'block', margin: '0 auto 12px' }}
            aria-hidden="true"
            focusable="false"
          >
            <SparkyArt
              face="kind"
              detail="full"
              palette={SPARKY_LITERAL_PALETTE}
              outline={outline}
              faceStroke={3.2}
            />
          </svg>
          <h1 style={{ fontSize: 22, lineHeight: 1.25, fontWeight: 800, margin: '0 0 8px' }}>
            Oops! Sparky tripped over a number!
          </h1>
          <p style={{ fontSize: 17, lineHeight: 1.45, color: COLOURS.inkMuted, margin: '0 0 24px' }}>
            Let&apos;s open MathSpark again and carry on.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: 48,
              padding: '12px 32px',
              fontSize: 17,
              fontWeight: 800,
              fontFamily: 'inherit',
              color: COLOURS.card,
              background: COLOURS.action,
              border: `2px solid ${COLOURS.ink}`,
              borderRadius: 14,
              boxShadow: `3px 3px 0 ${COLOURS.ink}`,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
