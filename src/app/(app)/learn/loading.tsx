import LearnHub from '@/components/topics/LearnHub';

// While the route loads: the Learn page itself, with placeholder rows where the
// topics will be (one column on a phone, two from `tab`).
export default function LearnLoading() {
  return <LearnHub grade={null} progress={null} />;
}
