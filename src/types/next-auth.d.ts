import NextAuth from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id:    string;
      email: string;
      name:  string;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    /** The parent's id. Missing on a session that was ended (src/lib/parentAccount.ts). */
    id?: string;
    /** Fingerprint of the password hash at sign-in (passwordFingerprint). */
    pwv?: string;
    /** When the parent row was last looked at (ms since epoch). */
    checkedAt?: number;
  }
}
