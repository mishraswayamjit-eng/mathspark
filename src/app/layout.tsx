import type { Metadata, Viewport } from 'next';
import './fonts.css';
import './tokens.css';
import './globals.css';
import SessionProvider from '@/components/SessionProvider';
import SafeAnalytics from '@/components/SafeAnalytics';
import localFont from 'next/font/local';
import { SITE_URL } from '@/lib/siteUrl';
import { SITE_NAME, rootRobots, seoConfig } from '@/lib/seo/site';
import { isLookChooserOn, lookHtmlAttributes } from '@/lib/look/switch';
import { DEFAULT_LOOK } from '@/lib/look/looks';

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

// Search: every page is `noindex` unless it is a published route, which sets its own
// index/follow and preferred address (publishedPageMetadata in src/lib/seo/site.ts).
// Absolute links (the share image) resolve against the public origin when
// NEXT_PUBLIC_SITE_URL is set, else the app's own address as before. The preferred
// address is never set here: a layout's would be inherited by every page under it.
const seo = seoConfig();

export const metadata: Metadata = {
  metadataBase: new URL(seo.origin ?? SITE_URL),
  robots: rootRobots(),
  title: {
    default: 'MathSpark — Maths Practice & IPM Prep',
    template: '%s | MathSpark',
  },
  description:
    'Adaptive maths practice and IPM exam prep for children in Grades 4–5, with hints and step-by-step solutions. Free and child-safe.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'MathSpark',
  },
  openGraph: {
    title: 'MathSpark — Maths Practice & IPM Prep',
    description: 'Adaptive maths practice and IPM exam prep for Grades 4–5. Child-safe.',
    type: 'website',
    locale: 'en_IN',
    siteName: SITE_NAME,
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Owner decision (31 Dec 2026): pages outside the app are always Notebook, so the
  // root layout never reads the look cookie and the front door can be prerendered.
  // <html> gets the switch's default only (no data-look with LOOK_CHOOSER off, exactly
  // as before looks existed). Inside the app, src/components/shell/AppLook.tsx reads the
  // child's look and puts it on <html> before paint; suppressHydrationWarning is for that
  // one attribute, which the page may change before React starts.
  const chooserOn = isLookChooserOn();
  return (
    <html lang="en" {...lookHtmlAttributes(chooserOn, DEFAULT_LOOK)} suppressHydrationWarning>
      <body className={`${nunito.variable} ${fredoka.variable} ${hand.variable} bg-paper text-ink min-h-screen font-sans`}>
        <SessionProvider>
          {children}
          <SafeAnalytics />
        </SessionProvider>
      </body>
    </html>
  );
}
