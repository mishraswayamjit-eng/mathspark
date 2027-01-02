import { afterEach, describe, expect, it } from 'vitest';
import { LEVEL_LABEL, MIXED_LABEL, PRACTICE_LEVELS } from '@/lib/practice/level';
import { MASTERY_DOTS, DOT_COUNT } from '@/components/ui/MasteryDots';
import { isAdventureQuestsOn } from '../switch';
import { CHALLENGE_LABEL, PATH_WORD, STORY_JOIN, difficultyPathLabel, isChallenge, pathLabel, storyOfferLabel } from '../path';
import { stonePositions, trailPathD, trailState, trailSummary } from '../trail';
import { LANDMARK_WINDOWS, WINDOW_COUNT, bandRank, calmLandmarkLine, campLandmark, isBandId } from '../landmark';
import { QUEST_HEADINGS, QUEST_LINES, campLine } from '../lines';
import { bandNoteKey, keepShownBand, readShownBand } from '../seen';

// The pure logic behind Adventure quests (design/adventure/ADVENTURE-2-PLAN.md).

describe('ADVENTURE_QUESTS', () => {
  it('is on unless set to off, false, 0 or no', () => {
    expect(isAdventureQuestsOn({})).toBe(true);
    expect(isAdventureQuestsOn({ ADVENTURE_QUESTS: 'on' })).toBe(true);
    expect(isAdventureQuestsOn({ ADVENTURE_QUESTS: 'Off' })).toBe(false);
    expect(isAdventureQuestsOn({ ADVENTURE_QUESTS: ' no ' })).toBe(false);
  });
});

describe('story words always carry the plain term (owner decision 2)', () => {
  it('names the levels Surprise me, Gentle, Steady and Steep', () => {
    expect(PATH_WORD).toEqual({ mixed: 'Surprise me', easy: 'Gentle path', medium: 'Steady path', hard: 'Steep path' });
  });

  it('every label ends with the plain exam term', () => {
    expect(pathLabel(null)).toBe(`Surprise me${STORY_JOIN}${MIXED_LABEL}`);
    for (const l of PRACTICE_LEVELS) expect(pathLabel(l).endsWith(`${STORY_JOIN}${LEVEL_LABEL[l]}`)).toBe(true);
    expect(pathLabel('medium')).toBe('Steady path · Medium');
    expect(difficultyPathLabel('Easy')).toBe('Gentle path · Easy');
    expect(difficultyPathLabel('Hard')).toBe('Steep path · Hard');
    expect(difficultyPathLabel('nonsense')).toBe('Steady path · Medium');
    expect(CHALLENGE_LABEL).toBe('Challenge stone · Hard');
  });

  it('a Challenge stone is a Hard question, nothing else', () => {
    expect(isChallenge({ difficulty: 'Hard' })).toBe(true);
    expect(isChallenge({ difficulty: 'Medium' })).toBe(false);
    expect(isChallenge(null)).toBe(false);
  });

  it('level offers keep their level and say it plainly', () => {
    expect(storyOfferLabel({ level: 'hard', label: 'Try Hard next' })).toBe('Try the Steep path next · Hard');
    expect(storyOfferLabel({ level: null, label: 'Back to Mixed' })).toBe('Back to Surprise me · Mixed');
  });
});

describe('the trail is the real session', () => {
  it('colours crossed stones by the graded first answers and puts the pennant on the stone on screen', () => {
    const t = trailState({ results: [true, false], index: 2, total: 5, settled: false });
    expect(t.stones).toEqual(['gold', 'learned', 'here', 'ahead', 'ahead']);
    expect(t.pennant).toBe(2);
    expect(t.crossed).toBe(2);
    expect(t.right).toBe(1);
  });

  it('a first miss with one more go open is still "here"; it is crossed once settled', () => {
    const open = trailState({ results: [true, false], index: 1, total: 3, settled: false });
    expect(open.stones).toEqual(['gold', 'here', 'ahead']);
    expect(open.pennant).toBe(1);
    const settled = trailState({ results: [true, false], index: 1, total: 3, settled: true });
    expect(settled.stones).toEqual(['gold', 'learned', 'ahead']);
    expect(settled.pennant).toBe(2);
  });

  it('the pennant reaches camp after the last stone and in the review round', () => {
    expect(trailState({ results: [true, true, true], index: 2, total: 3, settled: true }).pennant).toBe(3);
    const review = trailState({ results: [true, false, true], index: 2, total: 3, settled: false, reviewing: true });
    expect(review.pennant).toBe(3);
    expect(review.stones).toEqual(['gold', 'learned', 'gold']);
  });

  it('never crosses a stone that has no answer, and survives odd input', () => {
    expect(trailState({ results: [], index: 0, total: 10, settled: true }).crossed).toBe(0);
    const odd = trailState({ results: [true], index: 99, total: Number.NaN, settled: false });
    expect(odd.stones.length).toBe(1);
  });

  it('says the trail in words for a screen reader', () => {
    expect(trailSummary({ results: [true, false, true], index: 3, total: 10, settled: false })).toBe('Question 4 of 10, 2 right so far.');
    expect(trailSummary({ results: [true], index: 0, total: 10, settled: false, reviewing: true, review: { index: 1, total: 3 } })).toBe(
      'Looking again: question 2 of 3.',
    );
  });

  it('lays the stones left to right inside the box', () => {
    const pts = stonePositions(11);
    expect(pts.length).toBe(11);
    for (let i = 1; i < pts.length; i++) expect(pts[i].x).toBeGreaterThan(pts[i - 1].x);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(100);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(100);
    }
    expect(trailPathD(pts).startsWith('M')).toBe(true);
    expect(trailPathD([])).toBe('');
  });
});

describe('the lighthouse lights only for a real move up', () => {
  it('lights the same windows as MasteryDots', () => {
    expect(LANDMARK_WINDOWS).toEqual(MASTERY_DOTS);
    expect(WINDOW_COUNT).toBe(DOT_COUNT);
  });

  it('a new window only when the band is higher than the one shown last time', () => {
    expect(campLandmark('strong', 'getting_there')).toEqual({ windows: 4, movedUp: true, windowsBefore: 3 });
    expect(campLandmark('strong', 'strong')?.movedUp).toBe(false);
    expect(campLandmark('getting_there', 'strong')?.movedUp).toBe(false); // down: no moment, no telling-off
  });

  it('with no note (first visit or a lost note) there is never a moment', () => {
    expect(campLandmark('mastered', null)).toEqual({ windows: 5, movedUp: false, windowsBefore: 5 });
    expect(campLandmark(null, 'strong')).toBeNull();
  });

  it('knows the bands and their order', () => {
    expect(isBandId('strong')).toBe(true);
    expect(isBandId('great')).toBe(false);
    expect(bandRank('not_started')).toBeLessThan(bandRank('mastered'));
  });

  it('says one calm, true line otherwise', () => {
    expect(calmLandmarkLine('Equations', 10)).toBe('You practised 10 questions today. The lighthouse grows as Equations gets stronger.');
    expect(calmLandmarkLine('', 1)).toContain('You practised 1 question today');
  });
});

describe('the device note', () => {
  const store = new Map<string, string>();
  const fakeWindow = {
    localStorage: {
      getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
      setItem: (k: string, v: string) => { store.set(k, v); },
    },
  };
  afterEach(() => {
    store.clear();
    delete (globalThis as { window?: unknown }).window;
  });

  it('keeps one band per child and topic, and ignores junk', () => {
    Object.assign(globalThis, { window: fakeWindow });
    const key = bandNoteKey('child1', 'gr5_equations');
    expect(key).toBe('ms_adv_band_child1_gr5_equations');
    expect(readShownBand(key)).toBeNull();
    keepShownBand(key, 'strong');
    expect(readShownBand(key)).toBe('strong');
    store.set(key, 'amazing');
    expect(readShownBand(key)).toBeNull();
    expect(bandNoteKey('', 't')).toBe('ms_adv_band_anon_t');
  });

  it('is harmless without storage', () => {
    expect(readShownBand('x')).toBeNull();
    expect(() => keepShownBand('x', 'strong')).not.toThrow();
  });
});

describe("Sparky's quest lines", () => {
  const all = [...Object.values(QUEST_LINES), ...Object.values(QUEST_HEADINGS), campLine(0, 10), campLine(5, 10), campLine(10, 10), campLine(0, 0)];

  it('are kind: never Wrong, Incorrect, Failed or Error, and nothing is lost', () => {
    for (const l of all) expect(l, l).not.toMatch(/\b(?:wrong|incorrect|fail(?:ed|ure)?|error|lost a|lose)\b/i);
  });

  it('camp tells the truth about the session', () => {
    expect(campLine(10, 10)).toContain('every stone was right first time');
    expect(campLine(3, 10)).not.toContain('every stone was right');
  });
});
