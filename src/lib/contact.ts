/**
 * The address people can write to. There is none until the owner has a real
 * mailbox: set NEXT_PUBLIC_SUPPORT_EMAIL in Vercel when there is one. While it
 * is unset, every "write to us" link and line is left out, so the app never
 * shows an address nobody reads.
 */
export const SUPPORT_EMAIL: string = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? '').trim();
