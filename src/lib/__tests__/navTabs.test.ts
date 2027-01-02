import { describe, expect, it } from 'vitest';
import {
  activeTab,
  isAppChromeHidden,
  isBottomNavHidden,
  isFocusPath,
  isSparkyWidgetHidden,
  isTestResultsPath,
} from '@/lib/navVisibility';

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

describe('focus mode (the shell steps back while the child works)', () => {
  it('is on for practice sessions, lessons being played, running tests and flashcard sessions', () => {
    expect(isFocusPath('/practice/ch11')).toBe(true);
    expect(isFocusPath('/practice/grade5')).toBe(true);
    expect(isFocusPath('/learn/living/EXT_G5_FP_2022_006')).toBe(true);
    expect(isFocusPath('/learn/hands-on/fractions-1')).toBe(true);
    expect(isFocusPath('/learn/lessons/fractions/level-1')).toBe(true);
    expect(isFocusPath('/test/abc123')).toBe(true);
    expect(isFocusPath('/flashcards/session')).toBe(true);
  });

  it('is off on hubs, lists and the other screens under the same tabs', () => {
    for (const path of [
      '/home',
      '/learn',
      '/learn/living',
      '/learn/living/',
      '/learn/hands-on',
      '/learn/lessons',
      '/learn/lessons/fractions',
      '/learn/examples/ex1',
      '/learn/concept-trainer/fractions',
      '/practice',
      '/practice/daily',
      '/practice/skill-drill',
      '/practice/skill-drill/fractions/level-1',
      '/practice/exam-tips',
      '/test',
      '/test/history',
      '/test/abc123/results',
      '/flashcards',
      '/progress',
      '/topic/gr5_fractions',
      '/chat',
    ]) {
      expect(isFocusPath(path), path).toBe(false);
    }
  });

  it('is not fooled by a shared prefix', () => {
    expect(isFocusPath('/learn/livingroom/x')).toBe(false);
    expect(isFocusPath('/tests/abc')).toBe(false);
    expect(isFocusPath('/flashcards/sessions')).toBe(false);
  });
});

describe('where the app chrome hides (unchanged by the responsive shell)', () => {
  it('hides all chrome on the front door, sign-in, parent and engine screens', () => {
    for (const path of [
      '/', '/start', '/pricing', '/dev/seed', '/auth/login', '/parent/dashboard',
      '/student/login', '/profile/abc123', '/test/abc123', '/test/history', '/flashcards/session',
    ]) {
      expect(isAppChromeHidden(path), path).toBe(true);
    }
    for (const path of ['/home', '/learn', '/practice', '/practice/ch11', '/progress', '/profile', '/test', '/chat']) {
      expect(isAppChromeHidden(path), path).toBe(false);
    }
  });

  it('hides the bottom tabs during a practice session as well', () => {
    expect(isBottomNavHidden('/practice/ch11')).toBe(true);
    expect(isBottomNavHidden('/practice/daily')).toBe(false);
    expect(isBottomNavHidden('/home')).toBe(false);
  });

  it('offers Sparky everywhere with chrome, except on the chat page itself', () => {
    expect(isSparkyWidgetHidden('/home')).toBe(false);
    expect(isSparkyWidgetHidden('/practice/ch11')).toBe(false);
    expect(isSparkyWidgetHidden('/chat')).toBe(true);
    expect(isSparkyWidgetHidden('/chat/history')).toBe(true);
    expect(isSparkyWidgetHidden('/start')).toBe(true);
    expect(isSparkyWidgetHidden('/test/abc123')).toBe(true);
  });

  it('offers Sparky on a marked test\'s results review, never on the running test', () => {
    expect(isTestResultsPath('/test/abc123/results')).toBe(true);
    expect(isSparkyWidgetHidden('/test/abc123/results')).toBe(false);
    // The running test, the Tests screen's history and anything else under /test stay as they were
    expect(isSparkyWidgetHidden('/test/abc123')).toBe(true);
    expect(isSparkyWidgetHidden('/test/history')).toBe(true);
    expect(isSparkyWidgetHidden('/test/abc123/results/extra')).toBe(true);
    expect(isTestResultsPath('/test/history/results')).toBe(false);
    expect(isTestResultsPath('/test/abc123/results/more')).toBe(false);
    expect(isTestResultsPath('/tests/abc123/results')).toBe(false);
    // The review still has no navigation.
    expect(isAppChromeHidden('/test/abc123/results')).toBe(true);
  });
});
