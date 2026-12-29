import { ImageResponse } from 'next/og';
import { SparkyArt, SPARKY_LITERAL_PALETTE } from '@/components/Sparky';

export const runtime = 'edge';
export const alt = 'MathSpark — Maths Practice & IPM Prep';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          // Token colours (design/tokens.json): ink background, canvas text, action pill.
          // Sparky waves hello in sunflower, with canvas-coloured arms and an indigo shadow.
          background: '#1d2a4d',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'sans-serif',
          padding: '60px',
        }}
      >
        <div style={{ display: 'flex', marginBottom: 16 }}>
          <svg width={200} height={200} viewBox="-4 0 132 132">
            {SparkyArt({
              face: 'hello',
              detail: 'full',
              palette: { ...SPARKY_LITERAL_PALETTE, line: '#f2f7fc', shadow: '#4f46e5' },
              outline: 3.4,
              faceStroke: 3.2,
            })}
          </svg>
        </div>
        <div
          style={{
            fontSize: 72,
            fontWeight: 900,
            color: '#ffffff',
            textAlign: 'center',
            lineHeight: 1.1,
            marginBottom: 20,
          }}
        >
          MathSpark
        </div>
        <div
          style={{
            fontSize: 32,
            fontWeight: 700,
            color: '#f2f7fc',
            textAlign: 'center',
            letterSpacing: 1,
          }}
        >
          Grades 4 and 5 · IPM Exam Prep · India
        </div>
        <div
          style={{
            marginTop: 40,
            backgroundColor: '#4f46e5',
            border: '2px solid #f2f7fc',
            borderRadius: 16,
            padding: '12px 32px',
            fontSize: 22,
            fontWeight: 700,
            color: '#ffffff',
          }}
        >
          Hints · Step-by-step solutions · Child-safe
        </div>
      </div>
    ),
    { ...size },
  );
}
