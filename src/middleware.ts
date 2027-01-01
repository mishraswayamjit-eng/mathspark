import { withAuth } from 'next-auth/middleware';

// Protect /parent/* routes — requires an active parent session.
// /parent/[studentId] is a public share link and is excluded.
// All existing student routes (/chapters, /practice, etc.) remain unprotected.
export default withAuth({
  pages: {
    signIn: '/auth/login',
  },
  // A session that was ended (src/lib/parentAccount.ts) has no parent id.
  callbacks: {
    authorized: ({ token }) => typeof token?.id === 'string' && token.id.length > 0,
  },
});

export const config = {
  matcher: ['/parent/dashboard', '/parent/add-child'],
};
