import counts from '@/data/publicBankCounts.json';
import { getTopicsForGrade } from '@/data/topicTree';

// Numbers the public pages may print about the question bank, counted ahead of time from
// data/bank (src/data/publicBankCounts.json). src/lib/seo/__tests__/bankFacts.test.ts
// recounts the bank and fails when the file is out of date (regenerate it with
// PUBLIC_COUNTS_WRITE=1, see that test).
//
// The public figure counts only questions practice always serves. `ai_generated` and
// `ipm_textbook` rows are served only when their switches are on (AI_QUESTIONS_SERVE,
// AI_TEXTBOOK_SERVE; see aiSourceFilter in src/lib/db.ts), and nothing in the repo says
// what production has set, so they are left out. The figure is a floor: it stays true
// whatever the switches say. Pure data, safe in client components.

/** Questions in one grade's bank, split the way the serve switches split them. */
export interface GradeCounts {
  /** Every other source (past papers, worksheets, authored, variants): always served. */
  real: number;
  /** `ai_generated`: served only with AI_QUESTIONS_SERVE on. */
  ai: number;
  /** `ipm_textbook`: served only with AI_TEXTBOOK_SERVE on. */
  textbook: number;
}

export const PUBLIC_BANK_COUNTS: { grade4: GradeCounts; grade5: GradeCounts } = counts;

/** Grade 4 and 5 questions practice always serves. */
export const ALWAYS_SERVED_QUESTIONS = PUBLIC_BANK_COUNTS.grade4.real + PUBLIC_BANK_COUNTS.grade5.real;

/** The number public pages may claim ("over N", "N+"): the always-served count, rounded down to a hundred. */
export const PUBLIC_QUESTION_FLOOR = Math.floor(ALWAYS_SERVED_QUESTIONS / 100) * 100;

/** The floor as the pages print it, e.g. "4,400". */
export const PUBLIC_QUESTION_FLOOR_TEXT = PUBLIC_QUESTION_FLOOR.toLocaleString('en-IN');

/** Grade 5 topics in the app's topic tree (the front page's "Grade 5 topics" figure). */
export const PUBLIC_GRADE5_TOPICS = getTopicsForGrade(5).length;
