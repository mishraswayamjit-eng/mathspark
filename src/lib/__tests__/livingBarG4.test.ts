import { describe, expect, it } from 'vitest';
import * as R from '@/lib/living/build/rational';
import type { Q } from '@/lib/living/build/rational';
import { keyedIs } from '@/lib/living/lessonParts';
import { livingLessonWithChapter } from '@/lib/living/registry';
import { barProblems } from '@/lib/living/bar/checks';
import type { BarScene } from '@/lib/living/bar/types';
import { ratioProblems } from '@/lib/living/ratio/checks';
import type { RatioScene } from '@/lib/living/ratio/types';
import { censusQuestions, type CensusQuestion } from '../../../scripts/living/census';

// Grade 4 on the bar board and the ratio table (design/living-maths/G4-PLAN.md, section 3, agent D):
// ages, equal groups and dozens (units), averages (data handling) and unitary stories (ratio).
// Every Grade 4 question of these topics, with Grade 4 open: each scene either board serves passes
// that board's truth rules and ends on the keyed answer or hands back to the lesson; the questions
// the Grade 4 readers newly serve are served, by the board named, on the keyed answer; and the
// shapes they must refuse stay refused.

const TOPICS = ['gr4_ages', 'gr4_units', 'gr4_ratio', 'gr4_data'];
const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;

let all: CensusQuestion[] | null = null;
function questions(): CensusQuestion[] {
  all ??= censusQuestions(4, { grades: [4, 5] }).filter((q) => TOPICS.includes(q.node));
  return all;
}
function byId(id: string): CensusQuestion {
  const q = questions().find((x) => x.id === id);
  if (!q) throw new Error(`no Grade 4 question ${id}`);
  return q;
}
function serve(q: CensusQuestion) {
  return q.beats ? livingLessonWithChapter(q.node, q.id, q.beats, q.keyed, [4, 5]) : null;
}
type Framed = { lines: Array<{ frames: Array<{ say: string; ask?: { prompt: string; ifNot: string; choices: string[] } }> }> };
const says = (scene: Framed) => scene.lines.flatMap((l) => l.frames).flatMap((f) => [f.say, f.ask?.prompt ?? '', f.ask?.ifNot ?? '']);
const answerOf = (scene: BarScene | RatioScene): Q => scene.answer.value;

/** The questions the Grade 4 readers newly serve, and the board that serves each. */
const NEW: Record<string, 'bar' | 'ratio'> = {
  // Ages: two ages moved together (sum or difference after / before), times as old.
  BOOST_EXT_G4_FP_2017_018_06: 'bar',
  BOOST_EXT_G4_FP_2017_018_07: 'bar',
  BOOST_EXT_G4_FP_2022_035_06: 'bar',
  VAR2_EXT_G4_FP_2019_005_01: 'bar',
  VAR2_EXT_G4_FP_2019_005_04_p2b: 'bar',
  VAR2_EXT_G4_FP_2020_038_04_p2b: 'bar',
  VAR2_EXT_G4_FP_2021_010_04: 'bar',
  VAR2_EXT_G4_WS2_CH13_002_01: 'bar',
  G4A_AGES_003: 'bar',
  G4A_AGES_006: 'bar',
  G4A_AGES_014: 'bar',
  G4A_AGES_036: 'bar',
  // Units: dozens, half a dozen, equal groups of a measure.
  G4A_UNITS_038: 'bar',
  G4A_UNITS_039: 'bar',
  G4A_UNITS_046: 'bar',
  G4A_UNITS_044: 'bar',
  // Data handling: averages, the missing number, a number joining.
  BOOST_EXT_G4_FP_2016_032_07: 'bar',
  BOOST_EXT_G4_FP_2016_032_08: 'bar',
  Q_DH_004: 'bar',
  Q_DH_020: 'bar',
  VAR_EXT_G4_FP_2016_032_01: 'bar',
  VAR_EXT_G4_FP_2016_032_02: 'bar',
  VAR_EXT_G4_FP_2016_032_04: 'bar',
  VAR_EXT_G4_FP_2016_032_05: 'bar',
  // Ratio: unitary stories read from the lesson's two pair lines.
  G4A_RATIO_006: 'ratio',
  G4A_RATIO_007: 'ratio',
  G4A_RATIO_010: 'ratio',
  G4A_RATIO_019: 'ratio',
};

describe('Grade 4 on the bar board and the ratio table', () => {
  it('every scene served in these topics passes its truth rules and ends on the keyed answer or hands back', () => {
    let served = 0;
    for (const q of questions()) {
      const found = serve(q);
      if (!found) continue;
      const scene = found.lesson.scene;
      if (scene.board !== 'bar' && scene.board !== 'ratio') continue;
      served++;
      const problems = scene.board === 'bar' ? barProblems(scene as BarScene) : ratioProblems(scene as RatioScene);
      expect(problems, q.id).toEqual([]);
      const keyed = keyedIs(q.keyed, R.toNumber(answerOf(scene as BarScene | RatioScene)));
      expect(keyed || found.lesson.after.length > 0, `${q.id}: neither the keyed answer nor a hand-back`).toBe(true);
      for (const s of says(scene as unknown as Framed)) {
        expect(FORBIDDEN.test(s), `${q.id}: "${s}"`).toBe(false);
        if (!keyed) expect(/\bthe answer\b/i.test(s), `${q.id}: a hand-back calls its value the answer: "${s}"`).toBe(false);
      }
    }
    expect(served).toBeGreaterThanOrEqual(Object.keys(NEW).length);
  }, 120000);

  it.each(Object.entries(NEW))('%s is served by the %s board, on the keyed answer', (id, board) => {
    const q = byId(id);
    const found = serve(q);
    expect(found, id).not.toBeNull();
    const scene = found?.lesson.scene as BarScene | RatioScene;
    expect(scene.board).toBe(board);
    expect(keyedIs(q.keyed, R.toNumber(answerOf(scene))), `${id}: keyed ${q.keyed}`).toBe(true);
  });

  it('a table title never says "1 hours"', () => {
    const scene = serve(byId('G4A_RATIO_007'))?.lesson.scene as RatioScene;
    expect(scene.title).toBe('1 hour : 60 km');
  });

  // Shapes the readers must refuse: minutes and an hour in one table, a part too narrow to label,
  // a lesson that scales by "how many lots" instead of going through one.
  it.each(['G4A_RATIO_022', 'G4A_RATIO_029', 'BOOST_EXT_G4_FP_2016_010_07', 'G4A_RATIO_008'])('%s is refused (the ordinary lesson plays)', (id) => {
    expect(serve(byId(id))).toBeNull();
  });
});
