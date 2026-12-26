import { redirect } from 'next/navigation';

// The Exam Papers screen has been retired in favour of Tests. Old links to a
// single paper (bookmarks, history) land on the Tests screen.
export default function PaperPage() {
  redirect('/test');
}
