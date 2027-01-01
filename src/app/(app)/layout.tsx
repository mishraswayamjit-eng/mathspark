import AppShell from '@/components/shell/AppShell';
import AppLook from '@/components/shell/AppLook';
import LookFollowsChild from '@/components/shell/LookFollowsChild';
import { PastPapersSetting } from '@/components/pastPapers/PastPapersSetting';
import SparkyWidget from '@/components/SparkyWidget';
import ServiceWorkerRegistrar from '@/components/ServiceWorkerRegistrar';
import AddToHomeScreen from '@/components/AddToHomeScreen';
import StudentProvider from '@/components/shell/StudentProvider';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { loadStudentBootstrap } from '@/lib/student/bootstrap';
import type { StudentBootstrap } from '@/lib/student/types';
import { logError } from '@/lib/logger';
import { isPastPapersEnabled } from '@/lib/pastPapers';

// This layout reads the child's session cookie, so everything under (app) is
// rendered per request (never prerendered or shared between children).
export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Signed-out visitors are fine here: /start, /auth/*, /student/login, /dev and
  // others live under this layout. Never redirect from the layout.
  // The check throws when the database cannot confirm the account (see
  // studentAuth). The shell must not take the page down for that: it renders
  // without the child's data, and each page and route reports its own failure.
  let studentId: string | null = null;
  try {
    studentId = await getAuthenticatedStudentId();
  } catch (err) {
    logError('[app/layout] could not confirm the signed-in child', err);
  }

  let student: StudentBootstrap | null = null;
  if (studentId) {
    try {
      student = await loadStudentBootstrap(studentId);
    } catch (err) {
      // The shell must not take the page down. The provider refetches in the
      // background on the client when it finds a signed-in child without data.
      logError('[app/layout] student bootstrap failed', err);
    }
  }

  // AppLook: the child's look (the cookie), for a signed-in child in the app only. Pages outside
  // (app), and pages inside it before signing in, are always Notebook.
  return (
    <AppLook signedIn={studentId !== null}>
      <StudentProvider initialStudent={student}>
        <LookFollowsChild />
        {/* The PAST_PAPERS_ENABLED switch for the screens (src/lib/pastPapers.ts). */}
        <PastPapersSetting enabled={isPastPapersEnabled()}>
          {/* The responsive shell: bottom tabs, tablet rail or laptop sidebar, and the
              legacy page column (see src/components/shell/AppShell.tsx). */}
          <AppShell
            overlays={
              <>
                <SparkyWidget />
                <AddToHomeScreen />
                <ServiceWorkerRegistrar />
              </>
            }
          >
            {children}
          </AppShell>
        </PastPapersSetting>
      </StudentProvider>
    </AppLook>
  );
}
