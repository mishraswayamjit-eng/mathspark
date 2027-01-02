/**
 * Which lesson of a level a quiz question goes back to ("See it again" after a miss).
 *
 * The lesson data (data/lessons/*.json) has no link from a quiz question to the lesson
 * that teaches it, so the link is found by a fixed rule, the same every time:
 *
 *   a lesson's title words (without little words such as "the", "what", "is", and
 *   allowing a plural or "-ing") must ALL appear in the question, its hint or its
 *   story, and exactly one lesson of the level may match.
 *
 * "Line Up the Places" matches the hint "Line up the places. No column goes past 9
 * here."; a question that matches no title, or two, gives null, and the quiz then goes
 * back to the start of the level's lessons. No model, no guessing: a title either is in
 * the words or it is not. Pure: no file or network access.
 */

const LITTLE_WORDS = new Set(
  (
    'the a an of and or to in on for with is are by from your you it its as at be this that ' +
    'how what when which up out any same gives give more than into two three one'
  ).split(' '),
);

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z]+/g) ?? [];
}

/** "places" and "place", "carrying" and "carry" count as the same word. */
function stem(w: string): string {
  for (const suffix of ['ing', 'es', 's']) {
    if (w.length > 4 && w.endsWith(suffix)) return w.slice(0, -suffix.length);
  }
  return w;
}

/** The words of a lesson title that say what it teaches. */
function titleWords(title: string): Set<string> {
  const out = new Set<string>();
  for (const w of words(title)) {
    if (w.length >= 3 && !LITTLE_WORDS.has(w)) out.add(stem(w));
  }
  return out;
}

export interface QuizWords {
  question: string;
  hint?: string;
  story?: string;
}

/** The index of the one lesson whose title is in the question's words, or null. */
export function quizLessonIndex(q: QuizWords, lessons: readonly { title: string }[]): number | null {
  const said = new Set(words(`${q.question} ${q.hint ?? ''} ${q.story ?? ''}`).map(stem));
  let found: number | null = null;
  for (let i = 0; i < lessons.length; i++) {
    const want = titleWords(lessons[i].title);
    if (want.size === 0) continue;
    let all = true;
    want.forEach((w) => {
      if (!said.has(w)) all = false;
    });
    if (!all) continue;
    if (found !== null) return null; // two lessons match: no single place to go back to
    found = i;
  }
  return found;
}
