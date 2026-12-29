import { ImageResponse } from 'next/og';
import { appIconElement } from './icons/appIconImage';

// App Router auto-wires this as /apple-icon.png (for iOS Add to Home Screen)
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

// Sparky on an ink square (see ./icons/appIconImage.tsx).
export default function AppleIcon() {
  return new ImageResponse(appIconElement(180, { maskable: false, radius: 38 }), { width: 180, height: 180 });
}
