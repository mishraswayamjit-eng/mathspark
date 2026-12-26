/**
 * The app's public address, used wherever a full link is needed (link previews,
 * emails). Set NEXT_PUBLIC_APP_URL in Vercel to change it without a code change,
 * for example when a custom domain is added.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || 'https://mathspark-five.vercel.app').replace(/\/+$/, '');
