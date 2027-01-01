import { livingAvailabilityByGrade } from '@/lib/livingAvailability';
import type { LivingByGrade } from '@/lib/living/grades';
import LearnIndex from './LearnIndex';

// The Learn tab. The screen itself is LearnIndex (a client component: the child's
// grade and progress). Here, on the server, only one thing is read: for each grade
// Living Maths is open to (LIVING_GRADES, default 5), how many questions have an
// animated explanation (src/lib/livingAvailability.ts), or null when Living Maths is
// switched off (LIVING_MATHS=off), so the Living Maths card disappears.

export default function LearnIndexPage() {
  const maps = livingAvailabilityByGrade();
  let living: LivingByGrade | null = null;
  if (maps.length > 0) {
    living = { grades: [], served: {} };
    for (const m of maps) {
      living.grades.push(m.grade);
      living.served[m.grade] = m.served;
    }
  }
  return <LearnIndex living={living} />;
}
