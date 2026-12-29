// Pencil doodles in the hero's margins, laptop only (the decoration ration:
// doodles on laptop only, never over anything to read). Pure decoration.

const DOODLE = 'hidden lap:block absolute pointer-events-none text-ink-muted/40';

export default function Doodles() {
  return (
    <div aria-hidden="true">
      {/* A curly arrow from the headline towards the question */}
      <svg className={`${DOODLE} left-[47%] top-[150px] w-[90px] h-[76px]`} viewBox="0 0 70 60" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 40c8-22 20-30 30-22s-4 24-12 16 6-24 34-22" />
        <path d="m52 4 9 8-11 5" />
      </svg>
      {/* A star */}
      <svg className={`${DOODLE} right-[3%] top-[48px] w-[46px] h-[46px]`} viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m20 4 4.6 10 10.9 1.2-8.1 7.4 2.3 10.7L20 27.8l-9.7 5.5 2.3-10.7-8.1-7.4L15.4 14z" />
      </svg>
      {/* Plus, times and a little spiral */}
      <svg className={`${DOODLE} left-[3%] bottom-[60px] w-[120px] h-[60px]`} viewBox="0 0 120 60" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 18v20M4 28h20" />
        <path d="m48 20 14 14m0-14L48 34" />
        <path d="M96 30c0-4 6-4 6 0s-10 6-10-1 14-9 15 1-12 13-19 5" />
      </svg>
      {/* A wavy underline under the hero */}
      <svg className={`${DOODLE} right-[30%] bottom-[24px] w-[140px] h-[20px]`} viewBox="0 0 140 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <path d="M2 10c10-8 20 8 30 0s20 8 30 0 20 8 30 0 20 8 30 0 12 6 16 2" />
      </svg>
    </div>
  );
}
