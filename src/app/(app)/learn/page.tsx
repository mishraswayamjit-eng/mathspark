import { livingAvailability } from '@/lib/livingAvailability';
import LearnIndex from './LearnIndex';

// The Learn tab. The screen itself is LearnIndex (a client component: the child's
// grade and progress). Here, on the server, only one thing is read: how many Grade 5
// questions have an animated explanation (src/lib/livingAvailability.ts), or null when
// Living Maths is switched off (LIVING_MATHS=off), so the Living Maths card disappears.

export default function LearnIndexPage() {
  const living = livingAvailability();
  return <LearnIndex livingServed={living ? living.served : null} />;
}
