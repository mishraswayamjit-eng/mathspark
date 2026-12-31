import type { Metadata, Viewport } from 'next';
import './fonts.css';
import './tokens.css';
import './globals.css';
import SessionProvider from '@/components/SessionProvider';
import { Analytics } from '@vercel/analytics/next';
import localFont from 'next/font/local';
import { SITE_URL } from '@/lib/siteUrl';
import { getLook, hasChosenLook } from '@/lib/look/server';
import { isLookChooserOn, lookHtmlAttributes } from '@/lib/look/switch';
import { LookProvider } from '@/lib/look/LookProvider';

// Fonts are self-hosted: see ./fonts.css (no request to Google Fonts at build time).
//
// The two Latin files carry almost every glyph the app shows, so they are also
// loaded through next/font, which adds <link rel="preload"> for them on every
// page: text paints in Nunito/Fredoka straight away instead of in a fallback
// that is swapped out later. Each sets the same CSS variable fonts.css defines
// (--font-nunito / --font-fredoka) on <body>, with the fonts.css family as the
// next choice, so the extended-Latin files (rupee sign) still apply and nothing
// in tailwind.config.ts or globals.css changes.
const nunito = localFont({
  src: './fonts/Nunito-latin-variable.woff2',
  weight: '400 900',
  style: 'normal',
  display: 'swap',
  variable: '--font-nunito',
  fallback: ['Nunito'],
  adjustFontFallback: false,
  preload: true,
});

const fredoka = localFont({
  src: './fonts/Fredoka-latin-variable.woff2',
  weight: '500 700',
  style: 'normal',
  display: 'swap',
  variable: '--font-fredoka',
  fallback: ['Fredoka'],
  adjustFontFallback: false,
  preload: true,
});

// Handwriting face for margin notes and pad scribbles only (Tailwind `font-hand`;
// licence: ./fonts/PatrickHand-OFL.txt). One weight; not preloaded, since few
// screens use it and nothing a child must read depends on it.
const hand = localFont({
  src: './fonts/PatrickHand-Regular.ttf',
  weight: '400',
  style: 'normal',
  display: 'swap',
  variable: '--font-hand',
  fallback: ['Nunito'],
  adjustFontFallback: false,
  preload: false,
});

export const viewport: Viewport = {
  themeColor: '#1d2a4d',
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'MathSpark — Maths Practice & IPM Prep',
    template: '%s | MathSpark',
  },
  description:
    'Adaptive maths practice and IPM exam prep for children in Grades 4 and 5, with hints and step-by-step solutions. Free and child-safe.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'MathSpark',
  },
  openGraph: {
    title: 'MathSpark — Maths Practice & IPM Prep',
    description: 'Adaptive maths practice and IPM exam prep for Grades 4 and 5. Child-safe.',
    type: 'website',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // The child's look (src/lib/look/), drawn on the server so the first paint is
  // right. With LOOK_CHOOSER off this is always Notebook, no cookie is read and
  // <html> carries no data-look (exactly as before looks existed).
  const chooserOn = isLookChooserOn();
  const look = getLook();
  return (
    <html lang="en" {...lookHtmlAttributes(chooserOn, look)}>
      <body className={`${nunito.variable} ${fredoka.variable} ${hand.variable} bg-paper text-ink min-h-screen font-sans`}>
        <SessionProvider>
          <LookProvider initialLook={look} chooserOn={chooserOn} chosen={hasChosenLook()}>
            {children}
          </LookProvider>
          <Analytics />
        </SessionProvider>
      </body>
    </html>
  );
}
