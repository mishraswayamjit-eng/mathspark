import { ImageResponse } from 'next/og';

// The app icon at any size, for the web app manifest (public/manifest.json).
// Same look as src/app/icon.tsx (the 192px favicon / "any" icon).
//
// `maskable`: Android crops maskable icons to a circle, squircle or other shape,
// keeping only a central "safe zone" (a circle 80% of the width). So the colour
// fills the whole square with no rounded corners, and the abacus sits well
// inside that circle.
export function appIconResponse(size: number, maskable: boolean): ImageResponse {
  const fontSize = Math.round(size * (maskable ? 0.42 : 0.57));
  return new ImageResponse(
    (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: maskable ? 0 : Math.round(size * 0.21),
          background: 'linear-gradient(135deg, #58CC02 0%, #46a302 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize,
        }}
      >
        🧮
      </div>
    ),
    {
      width: size,
      height: size,
      headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
    },
  );
}
