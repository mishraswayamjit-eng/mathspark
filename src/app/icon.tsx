import { ImageResponse } from 'next/og';
import { appIconElement } from './icons/appIconImage';

// App Router auto-wires this as /icon.png
export const size = { width: 192, height: 192 };
export const contentType = 'image/png';

// Sparky on an ink square (see ./icons/appIconImage.tsx).
export default function Icon() {
  return new ImageResponse(appIconElement(192, { maskable: false, radius: 40 }), { width: 192, height: 192 });
}
