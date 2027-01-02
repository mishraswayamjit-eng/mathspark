import { describe, expect, it } from 'vitest';
import { handsOnScreenContext, quizScreenContext, reviewScreenContext, slideScreenContext } from '../screenNotes';
import { teachScreenLines } from '../teach/screenLines';
import { buildScreenNote } from '../llm/tutorPrompt';
import type { TeachBeat } from '../teach/types';

describe('lesson screen notes for Sparky', () => {
  it('a concept-lesson slide: the level, the lesson and the slide words', () => {
    const ctx = slideScreenContext('Level 1', 'Halves', { text: 'A half is one of two equal parts.', notation: '1/2' });
    expect(ctx).toEqual({ screen: 'lesson', lessonTitle: 'Level 1: Halves', stepText: 'A half is one of two equal parts. · 1/2' });
    expect(slideScreenContext(undefined, 'Halves', null)).toEqual({ screen: 'lesson', lessonTitle: 'Halves', stepText: undefined });
  });

  it('a quiz question: the question and how it was marked, never the answer', () => {
    expect(quizScreenContext('Level 2', 'What is 3 + 4?', null)).toEqual({
      screen: 'lesson', lessonTitle: 'Level 2 (quiz)', questionText: 'What is 3 + 4?', outcome: undefined,
    });
    expect(quizScreenContext(undefined, 'Q', 'miss').outcome).toBe('not yet');
    expect(quizScreenContext(undefined, 'Q', 'correct').outcome).toBe('right');
    expect(Object.keys(quizScreenContext('L', 'Q', 'miss'))).not.toContain('answer');
  });

  it('a quiz question after a miss: the answer the screen shows, as a shown line; never while open or after a right answer', () => {
    expect(quizScreenContext('L', 'What is 3 + 4?', 'miss', '7').shownLines).toEqual(['The answer is 7']);
    expect(quizScreenContext('L', 'What is 3 + 4?', null, '7').shownLines).toBeUndefined();
    expect(quizScreenContext('L', 'What is 3 + 4?', 'correct', '7').shownLines).toBeUndefined();
    expect(quizScreenContext('L', 'What is 3 + 4?', 'miss', '  ').shownLines).toBeUndefined();
  });

  it('a hands-on screen: the lesson and its line; with a task, the task as the question', () => {
    const see = handsOnScreenContext('Fractions', 'Equal parts', 'These four pieces are the same size.', null);
    expect(see).toEqual({ screen: 'lesson', topicName: 'Fractions', lessonTitle: 'Hands-on: Equal parts', stepText: 'These four pieces are the same size.' });
    const task = handsOnScreenContext('Fractions', 'Equal parts', '', { prompt: 'Colour one half.', pieces: 4, colouredNow: '1/4' });
    expect(task.screen).toBe('practice');
    expect(task.questionText).toContain('Colour one half.');
    expect(task.questionText).toContain('coloured 1/4');
    expect(task.stepText).toBeUndefined();
  });

  it('a teach or Living Maths lesson: the line now and the board lines so far', () => {
    const beats: TeachBeat[] = [
      { say: 'Here is the equation.', board: [{ op: 'write', id: 'a', text: '3x + 4 = 19' }] },
      { say: 'Take four from both sides.', board: [{ op: 'write', id: 'b', text: '3x = 15' }] },
      { say: 'Now divide by three.' },
    ];
    expect(teachScreenLines(beats, -1)).toEqual({ stepText: '', shownLines: [] });
    expect(teachScreenLines(beats, 1)).toEqual({ stepText: 'Take four from both sides.', shownLines: ['3x + 4 = 19', '3x = 15'] });
    expect(teachScreenLines(beats, 9).stepText).toBe('Now divide by three.');
  });

  it('a board with no written lines (a Living scene) gives what was said before', () => {
    const beats: TeachBeat[] = Array.from({ length: 12 }, (_, i) => ({ say: `Move ${i + 1}.` }));
    const lines = teachScreenLines(beats, 11);
    expect(lines.stepText).toBe('Move 12.');
    expect(lines.shownLines).toEqual(['Move 4.', 'Move 5.', 'Move 6.', 'Move 7.', 'Move 8.', 'Move 9.', 'Move 10.', 'Move 11.']);
  });

  it('each note reads as a screen description in the chat note', () => {
    const note = buildScreenNote(slideScreenContext('Level 1', 'Halves', { text: 'A half is one of two equal parts.' }), null);
    expect(note).toContain('Lesson: Level 1: Halves');
    expect(note).toContain('Showing now: A half is one of two equal parts.');
  });

  it('a test question on the results review: like practice after an answer, never the key', () => {
    const q = { id: 'Q1', questionText: 'What is 6 x 7?', option1: '42', option2: '48', option3: '36', option4: '13', correctAnswer: 'A' };
    const ctx = reviewScreenContext(q, 'B', false, 'Multiplication');
    expect(ctx).toEqual({
      screen: 'practice',
      questionId: 'Q1',
      topicName: 'Multiplication (test review)',
      questionText: 'What is 6 x 7?',
      options: ['42', '48', '36', '13'],
      chosen: '48',
      outcome: 'not yet',
    });
    expect(JSON.stringify(ctx)).not.toContain('correctAnswer');
    // Skipped: no pick, marked not yet (the right answer is already on screen).
    expect(reviewScreenContext(q, null, false, undefined)).toMatchObject({ chosen: undefined, outcome: 'not yet', topicName: 'Test review' });
    expect(reviewScreenContext(q, 'A', true, undefined).outcome).toBe('right');
  });
});
