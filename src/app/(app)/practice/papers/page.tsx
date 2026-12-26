import { redirect } from 'next/navigation';

// The Exam Papers screen has been retired in favour of Tests, which has the
// quick test, the full mock and the real past papers for the child's grade.
export default function PapersIndexPage() {
  redirect('/test');
}
