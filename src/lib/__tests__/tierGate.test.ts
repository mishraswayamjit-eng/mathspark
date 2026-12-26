import { describe, it, expect, vi } from 'vitest';

vi.mock('../db', () => import('../__mocks__/db'));

import { prisma } from '../__mocks__/db';
import { MONETIZATION_ENABLED } from '../monetization';
import {
  checkPracticeAccess,
  decidePracticeAccess,
  practiceBlockBody,
  SAMPLE_QUESTIONS_PER_DAY,
  TRIAL_FREE_QUESTIONS,
  type PracticeAccessInput,
} from '../tierGate';

const base: PracticeAccessInput = {
  studentGrade: 4,
  topicGrade: 4,
  tier: 1,
  isSubscribed: true,
  lifetimeQuestions: 500,
  todayQuestions: 20,
  todayTopicQuestions: 20,
  usedMinutesToday: 10,
  limitMinutes: 60,
};

describe('decidePracticeAccess', () => {
  it('serves the own grade on a plan within its minutes', () => {
    expect(decidePracticeAccess(base)).toBeNull();
  });

  it('locks a grade the plan does not open', () => {
    const block = decidePracticeAccess({ ...base, topicGrade: 7 });
    expect(block?.code).toBe('grade_locked');
    expect(block?.phase).toBe('trial_limit');
  });

  it('allows the trial until the free questions are used', () => {
    const free = { ...base, tier: 0, isSubscribed: false, limitMinutes: 30 };
    expect(decidePracticeAccess({ ...free, lifetimeQuestions: TRIAL_FREE_QUESTIONS - 1, todayQuestions: 9 })).toBeNull();
    expect(decidePracticeAccess({ ...free, lifetimeQuestions: TRIAL_FREE_QUESTIONS, todayQuestions: 0 })).toBeNull();
    expect(decidePracticeAccess({ ...free, lifetimeQuestions: TRIAL_FREE_QUESTIONS, todayQuestions: 1 })?.code).toBe('trial_limit');
  });

  it('caps a sample grade per day', () => {
    // Starter (tier 1) on grade 4 opens grade 5 as a sample only.
    const sample = { ...base, topicGrade: 5 };
    expect(decidePracticeAccess({ ...sample, todayTopicQuestions: SAMPLE_QUESTIONS_PER_DAY - 1 })).toBeNull();
    expect(decidePracticeAccess({ ...sample, todayTopicQuestions: SAMPLE_QUESTIONS_PER_DAY })?.code).toBe('sample_limit');
  });

  it('stops at the daily minutes, but never on an unlimited plan', () => {
    expect(decidePracticeAccess({ ...base, usedMinutesToday: 60 })?.code).toBe('usage_limit');
    expect(decidePracticeAccess({ ...base, tier: 3, usedMinutesToday: 5000, limitMinutes: 1440 })).toBeNull();
  });

  it('gives child-friendly words in the response body', () => {
    const block = decidePracticeAccess({ ...base, topicGrade: 9 });
    expect(block).not.toBeNull();
    const body = practiceBlockBody(block!);
    expect(body.code).toBe('grade_locked');
    expect(body.message).not.toMatch(/wrong|incorrect|fail|error/i);
  });
});

describe('checkPracticeAccess', () => {
  it('is a no-op without touching the database while payments are off', async () => {
    if (MONETIZATION_ENABLED) return;
    const findUnique = prisma.student.findUnique;
    findUnique.mockClear();
    await expect(checkPracticeAccess('s1', 'grade9')).resolves.toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });
});
