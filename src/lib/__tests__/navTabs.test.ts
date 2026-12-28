import { describe, expect, it } from 'vitest';
import { activeTab } from '@/lib/navVisibility';

describe('which bottom tab is lit', () => {
  it('lights the tab the page lives under', () => {
    expect(activeTab('/home', null)).toBe('/home');
    expect(activeTab('/learn', null)).toBe('/learn');
    expect(activeTab('/learn/lessons/fractions', null)).toBe('/learn');
    expect(activeTab('/learn/living', null)).toBe('/learn');
    expect(activeTab('/learn/living/EXT_G5_FP_2022_006', 'topic')).toBe('/learn');
    expect(activeTab('/practice', null)).toBe('/practice');
    expect(activeTab('/practice/exam-tips', null)).toBe('/practice');
    expect(activeTab('/chapters', null)).toBe('/practice');
    expect(activeTab('/flashcards', null)).toBe('/practice');
    expect(activeTab('/test', null)).toBe('/practice');
    expect(activeTab('/progress', null)).toBe('/progress');
    expect(activeTab('/leaderboard', null)).toBe('/progress');
    expect(activeTab('/profile', null)).toBe('/progress');
  });

  it('lights Learn on Strategy Bank and Mistake Patterns, which are Learn pages', () => {
    expect(activeTab('/learn/strategies', null)).toBe('/learn');
    expect(activeTab('/learn/mistakes', null)).toBe('/learn');
    expect(activeTab('/learn/strategies', 'learn')).toBe('/learn');
    // A link that says it came from Practise keeps Practise lit.
    expect(activeTab('/learn/strategies', 'practice')).toBe('/practice');
    expect(activeTab('/learn/mistakes', 'practice')).toBe('/practice');
  });

  it('lights a topic page by where it was opened from', () => {
    expect(activeTab('/topic/gr5_fractions', 'learn')).toBe('/learn');
    expect(activeTab('/topic/gr5_fractions', null)).toBe('/practice');
  });

  it('lights nothing where there is no tab, and is not fooled by a shared prefix', () => {
    expect(activeTab('/chat', null)).toBeNull();
    expect(activeTab('/learning', null)).toBeNull();
    expect(activeTab('/homework', null)).toBeNull();
  });
});
