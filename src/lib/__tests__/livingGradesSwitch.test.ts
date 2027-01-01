/**
 * The LIVING_GRADES switch (src/lib/living/grades.ts, read by livingGrades() in
 * src/lib/living/fromLesson.ts beside the LIVING_MATHS kill switch).
 */

import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_LIVING_GRADES,
  KNOWN_LIVING_GRADES,
  gradeOfNode,
  gradesLabel,
  livingOpenTo,
  parseLivingGrades,
} from '@/lib/living/grades';
import { livingGradeOn, livingGrades, livingMathsOn } from '@/lib/living/fromLesson';

const saved = { maths: process.env.LIVING_MATHS, grades: process.env.LIVING_GRADES };

function set(maths: string | undefined, grades: string | undefined): void {
  if (maths === undefined) delete process.env.LIVING_MATHS;
  else process.env.LIVING_MATHS = maths;
  if (grades === undefined) delete process.env.LIVING_GRADES;
  else process.env.LIVING_GRADES = grades;
}

afterEach(() => set(saved.maths, saved.grades));

describe('parseLivingGrades', () => {
  it('unset or blank means Grade 5 only', () => {
    expect(DEFAULT_LIVING_GRADES).toEqual([5]);
    expect(parseLivingGrades(undefined)).toEqual([5]);
    expect(parseLivingGrades(null)).toEqual([5]);
    expect(parseLivingGrades('')).toEqual([5]);
    expect(parseLivingGrades('   ')).toEqual([5]);
    expect(parseLivingGrades(',')).toEqual([5]);
  });

  it('reads a list, with spaces, in any order, each grade once', () => {
    expect(parseLivingGrades('5')).toEqual([5]);
    expect(parseLivingGrades('4')).toEqual([4]);
    expect(parseLivingGrades('5,4')).toEqual([4, 5]);
    expect(parseLivingGrades(' 4 , 5 ')).toEqual([4, 5]);
    expect(parseLivingGrades('5,5,4,4,5')).toEqual([4, 5]);
    expect(parseLivingGrades('4,,5,')).toEqual([4, 5]);
  });

  it('ignores garbage and grades it does not know', () => {
    expect(KNOWN_LIVING_GRADES).toEqual([4, 5]);
    expect(parseLivingGrades('5,abc')).toEqual([5]);
    expect(parseLivingGrades('4,6,9')).toEqual([4]);
    expect(parseLivingGrades('4.5,5')).toEqual([5]);
    expect(parseLivingGrades('-4,5')).toEqual([5]);
    expect(parseLivingGrades('grade4,5')).toEqual([5]);
    expect(parseLivingGrades('4;5')).toEqual([5]);
  });

  it('a value with no known grade at all keeps Grade 5 (a typo never switches it off)', () => {
    expect(parseLivingGrades('abc')).toEqual([5]);
    expect(parseLivingGrades('6,7')).toEqual([5]);
    expect(parseLivingGrades('off')).toEqual([5]);
    expect(parseLivingGrades('0')).toEqual([5]);
  });
});

describe('livingGrades and livingGradeOn (the switch as the server reads it)', () => {
  it('defaults to Grade 5 only', () => {
    set(undefined, undefined);
    expect(livingGrades()).toEqual([5]);
    expect(livingGradeOn(5)).toBe(true);
    expect(livingGradeOn(4)).toBe(false);
    expect(livingGradeOn(null)).toBe(false);
  });

  it('opens Grade 4 only when LIVING_GRADES includes it', () => {
    set(undefined, '5,4');
    expect(livingGrades()).toEqual([4, 5]);
    expect(livingGradeOn(4)).toBe(true);
    expect(livingGradeOn(5)).toBe(true);
    set(undefined, '4');
    expect(livingGradeOn(4)).toBe(true);
    expect(livingGradeOn(5)).toBe(false);
  });

  it('LIVING_MATHS=off still turns every grade off', () => {
    for (const grades of [undefined, '5', '5,4', '4']) {
      set('off', grades);
      expect(livingMathsOn()).toBe(false);
      expect(livingGrades()).toEqual([]);
      expect(livingGradeOn(4)).toBe(false);
      expect(livingGradeOn(5)).toBe(false);
    }
    set(' OFF ', '5,4');
    expect(livingGrades()).toEqual([]);
  });
});

describe('helpers', () => {
  it('livingOpenTo', () => {
    expect(livingOpenTo(5)).toBe(true);
    expect(livingOpenTo(4)).toBe(false);
    expect(livingOpenTo(null)).toBe(false);
    expect(livingOpenTo(undefined)).toBe(false);
    expect(livingOpenTo(4, [4, 5])).toBe(true);
    expect(livingOpenTo(5, [])).toBe(false);
  });

  it('gradeOfNode', () => {
    expect(gradeOfNode('gr4_fractions')).toBe(4);
    expect(gradeOfNode('gr5_equations')).toBe(5);
    expect(gradeOfNode('fractions')).toBeNull();
  });

  it('gradesLabel', () => {
    expect(gradesLabel([5])).toBe('Grade 5');
    expect(gradesLabel([4, 5])).toBe('Grade 4 and Grade 5');
    expect(gradesLabel([])).toBe('');
  });
});
