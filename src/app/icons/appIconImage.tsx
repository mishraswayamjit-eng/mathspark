import { ImageResponse } from 'next/og';
import { SparkyArt, SPARKY_LITERAL_PALETTE } from '@/components/Sparky';

// The app icon: Sparky (sunflower body, his screen as the face, antenna and
// spark) on an ink square, with a hard indigo shadow. Used by the manifest
// icons below and by src/app/icon.tsx and src/app/apple-icon.tsx.
// ImageResponse has no Tailwind or CSS variables, so the token values are
// literal here: ink #1d2a4d, canvas #f2f7fc, action #4f46e5 (design/tokens.json).

const INK = '#1d2a4d';

/**
 * Sparky framed for an icon `size` pixels square.
 * `maskable`: Android crops maskable icons to a circle, squircle or other shape,
 * keeping only a central "safe zone" (a circle 80% of the width). Sparky's
 * whole bounding box (about 89 x 120 drawing units, diagonal about 150) sits
 * inside that circle: the frame is 200 units, so the circle is 160 across.
 */
export function AppIconSparky({ size, maskable }: { size: number; maskable: boolean }) {
  // Centre of Sparky's body, antenna and shadow, in drawing units.
  const cx = 63.5;
  const cy = 60;
  const frame = maskable ? 200 : 166; // about 72% of the icon tall when not maskable
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${cx - frame / 2} ${cy - frame / 2} ${frame} ${frame}`}
    >
      {SparkyArt({
        face: 'hello',
        detail: 'small',
        palette: { ...SPARKY_LITERAL_PALETTE, line: '#f2f7fc', shadow: '#4f46e5' },
        outline: 6,
        faceStroke: 4.6,
        limbs: false,
        antenna: true,
      })}
    </svg>
  );
}

/** The icon's ink background with Sparky in the middle. */
export function appIconElement(size: number, opts: { maskable: boolean; radius: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: opts.radius,
        background: INK,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {AppIconSparky({ size, maskable: opts.maskable })}
    </div>
  );
}

// The app icon at any size, for the web app manifest (public/manifest.json).
// Same look as src/app/icon.tsx (the 192px favicon / "any" icon).
// When maskable, the ink fills the whole square with no rounded corners.
export function appIconResponse(size: number, maskable: boolean): ImageResponse {
  return new ImageResponse(
    appIconElement(size, { maskable, radius: maskable ? 0 : Math.round(size * 0.21) }),
    {
      width: size,
      height: size,
      headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
    },
  );
}
