// Same outline as the loading state inside profile/[studentId]/page.tsx (a
// header band with an avatar and two lines, then four stat cards), so a public
// profile does not show the "my profile" placeholder first. Keep the two in step.
export default function PublicProfileLoading() {
  return (
    <div className="min-h-screen bg-paper animate-pulse" role="status" aria-live="polite">
      <span className="sr-only">Getting this profile ready</span>
      <div className="bg-ink pt-10 pb-8 px-4" aria-hidden="true">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-white/20" />
          <div className="flex-1 space-y-2">
            <div className="h-6 bg-white/20 rounded-control w-32" />
            <div className="h-4 bg-white/10 rounded-control w-24" />
          </div>
        </div>
      </div>
      <div className="m-4 grid grid-cols-2 gap-3" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 bg-card border-2 border-line rounded-card" />)}
      </div>
    </div>
  );
}
