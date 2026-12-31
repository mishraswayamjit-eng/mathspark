import { describe, expect, it } from 'vitest';
import {
  AFTER_SIGNUP_ROUTE,
  STEP_ORDER,
  backStep,
  buildSignupBody,
  isOutsideSupportedGrades,
  nextStep,
  resultGroups,
  resultsHeadline,
  signupFailureMessage,
  signupProblem,
  stepAfterSignup,
  stepProgress,
  topicResults,
} from './flow';

const BANNED = /\b(wrong|incorrect|failed|error)\b/i;

describe('onboarding step order', () => {
  it('is welcome, grade, quiz, results, sign-up and nothing else', () => {
    expect(STEP_ORDER).toEqual(['welcome', 'grade', 'quiz', 'results', 'signup']);
  });

  it('walks forward one step at a time and stops after sign-up', () => {
    expect(nextStep('welcome')).toBe('grade');
    expect(nextStep('grade')).toBe('quiz');
    expect(nextStep('quiz')).toBe('results');
    expect(nextStep('results')).toBe('signup');
    expect(nextStep('signup')).toBeNull();
  });

  it('only goes back where that makes sense', () => {
    expect(backStep('welcome')).toBeNull();
    expect(backStep('grade')).toBe('welcome');
    expect(backStep('quiz')).toBeNull();
    expect(backStep('results')).toBeNull();
    expect(backStep('signup')).toBe('results');
  });

  it('with LOOK_CHOOSER off, sign-up goes straight Home (no look step)', () => {
    expect(stepAfterSignup(false)).toBeNull();
    expect(STEP_ORDER).not.toContain('look');
  });

  it('with LOOK_CHOOSER on, "Pick your look" follows sign-up, with no way back', () => {
    expect(stepAfterSignup(true)).toBe('look');
    expect(backStep('look')).toBeNull();
    expect(nextStep('look')).toBeNull();
    expect(stepProgress('look')).toBe(100);
  });

  it('sends a new child Home after sign-up', () => {
    expect(AFTER_SIGNUP_ROUTE).toBe('/home');
  });

  it('never moves the progress bar backwards', () => {
    const points = [
      stepProgress('welcome'),
      stepProgress('grade'),
      stepProgress('quiz', 0),
      stepProgress('quiz', 1),
      stepProgress('quiz', 5),
      stepProgress('results'),
      stepProgress('signup'),
    ];
    for (let i = 1; i < points.length; i++) expect(points[i]).toBeGreaterThanOrEqual(points[i - 1]);
    expect(points[points.length - 1]).toBeLessThanOrEqual(100);
    expect(stepProgress('quiz', 99)).toBe(stepProgress('quiz', 5));
  });
});

describe('supported grades', () => {
  it('treats Grades 4 and 5 as supported and the rest as coming later', () => {
    expect(isOutsideSupportedGrades(4)).toBe(false);
    expect(isOutsideSupportedGrades(5)).toBe(false);
    expect(isOutsideSupportedGrades(2)).toBe(true);
    expect(isOutsideSupportedGrades(9)).toBe(true);
    expect(isOutsideSupportedGrades(null)).toBe(false);
  });
});

describe('sign-up', () => {
  const good = { name: ' Asha ', parentEmail: ' mum@example.com ', pin: '1234' };

  it('sends the trimmed fields plus the default daily goal, and nothing from the removed steps', () => {
    expect(buildSignupBody(good, 5)).toEqual({
      name: 'Asha',
      grade: 5,
      parentEmail: 'mum@example.com',
      pin: '1234',
      dailyGoalMins: 20,
    });
  });

  it('asks for each required field in turn', () => {
    expect(signupProblem({ ...good, name: '  ' })?.field).toBe('name');
    expect(signupProblem({ ...good, parentEmail: 'not-an-email' })?.field).toBe('parentEmail');
    expect(signupProblem({ ...good, pin: '12' })?.field).toBe('pin');
    expect(signupProblem({ ...good, pin: '12a4' })?.field).toBe('pin');
    expect(signupProblem(good)).toBeNull();
  });

  it('only ever shows kind messages', () => {
    const messages = [
      signupFailureMessage(400),
      signupFailureMessage(429),
      signupFailureMessage(500),
      signupProblem({ ...good, name: '' })?.message ?? '',
      signupProblem({ ...good, parentEmail: '' })?.message ?? '',
      signupProblem({ ...good, pin: '' })?.message ?? '',
    ];
    for (const m of messages) {
      expect(m.length).toBeGreaterThan(0);
      expect(m).not.toMatch(BANNED);
      expect(m).not.toMatch(/internal|server|request/i);
    }
  });
});

describe('results', () => {
  const plan = [{ topicId: 'a' }, { topicId: 'b' }, { topicId: 'c' }];
  const names = { a: 'Fractions', b: 'Angles' };
  const answers = [
    { topicId: 'a', isCorrect: true },
    { topicId: 'b', isCorrect: false },
    { topicId: 'c', isCorrect: true },
    { topicId: 'c', isCorrect: false },
  ];

  it('scores each topic and falls back to the id for a missing name', () => {
    const rows = topicResults(plan, answers, names);
    expect(rows.map((r) => r.status)).toEqual(['Strong', 'NotYet', 'Learning']);
    expect(rows.map((r) => r.name)).toEqual(['Fractions', 'Angles', 'c']);
    expect(rows[2]).toMatchObject({ correct: 1, total: 2 });
  });

  it('puts strengths first and drops empty groups', () => {
    const groups = resultGroups(topicResults(plan, answers, names));
    expect(groups.map((g) => g.status)).toEqual(['Strong', 'Learning', 'NotYet']);
    const none = resultGroups(topicResults(plan, [{ topicId: 'a', isCorrect: false }], names));
    expect(none.map((g) => g.status)).toEqual(['NotYet']);
  });

  it('has a kind headline for every score', () => {
    for (let n = 0; n <= 5; n++) {
      expect(resultsHeadline(n)).not.toMatch(BANNED);
      expect(resultsHeadline(n).length).toBeGreaterThan(0);
    }
    expect(resultsHeadline(5)).toBe('Wow, you already know a lot! 🎉');
  });
});
