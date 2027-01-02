import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { storyChallenge } from '@/lib/storyChallenge';

// Owner decision, 1 Jan 2027 (audit S3): "Sparky's challenge" in a story is shown only with
// its checked answer. The stories stay.
describe("maths stories: Sparky's challenge", () => {
  it('is hidden for every story in the data while none carries an answer', () => {
    const stories = (JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'math-stories.json'), 'utf8')) as {
      stories: Array<Record<string, unknown>>;
    }).stories;
    expect(stories.length).toBeGreaterThan(0);
    for (const s of stories) {
      const c = storyChallenge(s);
      // Shown only when the story has both the question and an answer.
      if (typeof s.sparkyAnswer === 'string' && s.sparkyAnswer.trim()) expect(c).not.toBeNull();
      else expect(c, String(s.id)).toBeNull();
    }
  });

  it('shows a challenge only with both a question and an answer', () => {
    expect(storyChallenge({ sparkyQuestion: 'How many runs?', sparkyAnswer: '42 runs' })).toEqual({ question: 'How many runs?', answer: '42 runs' });
    expect(storyChallenge({ sparkyQuestion: 'How many runs?' })).toBeNull();
    expect(storyChallenge({ sparkyQuestion: 'How many runs?', sparkyAnswer: '  ' })).toBeNull();
    expect(storyChallenge({ sparkyAnswer: '42' })).toBeNull();
  });

  it('the stories page reads the challenge only through storyChallenge', () => {
    const page = readFileSync(path.join(process.cwd(), 'src', 'app', '(app)', 'learn', 'stories', 'page.tsx'), 'utf8');
    expect(page).toContain('storyChallenge(story)');
    expect(page).not.toMatch(/\{story\.sparkyQuestion\}/);
  });
});
