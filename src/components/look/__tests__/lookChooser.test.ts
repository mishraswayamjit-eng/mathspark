import { afterEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The look chooser (src/components/look/) and Home's hero look layout, in both
// states of LOOK_CHOOSER: off (everything hidden and inert, Home exactly as
// before) and on (the chooser, the note, the row, the switch, the Adventure hero).

// Vitest compiles JSX with the classic runtime (see components/ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

const cookieJar = new Map<string, string>();
const cookieReads = vi.fn();
vi.mock('next/headers', () => ({
  cookies: () => {
    cookieReads();
    return { get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined) };
  },
}));

import { LookProvider } from '@/lib/look/LookProvider';
import type { Look } from '@/lib/look/looks';
import {
  CHOOSER_WORDS,
  LOOK_DESCRIPTIONS,
  LOOK_NOTE_COOKIE,
  isLookNoteHidden,
  lookNoteCookie,
  radioKeyTarget,
  rovingTabIndex,
} from '../lookChoice';
import LookChooser from '../LookChooser';
import LookNote from '../LookNote';
import LookNoteCard from '../LookNoteCard';
import LookRow from '../LookRow';
import SidebarLookSwitch from '../SidebarLookSwitch';
import HomeHero from '@/components/home/HomeHero';
import NextActionCard from '@/components/home/NextActionCard';
import { HeroCard } from '@/components/home/HomeParts';
import { heroView, BUTTON_LABEL } from '@/components/home/heroView';
import type { NextAction } from '@/lib/brain/nextAction';
import type { ContinueTopic } from '@/lib/student/homeView';

afterEach(() => {
  vi.unstubAllEnvs();
  cookieJar.clear();
  cookieReads.mockReset();
});

function inLook(el: ReactElement, opts: { chooserOn: boolean; look?: Look; chosen?: boolean }): string {
  return renderToStaticMarkup(
    createElement(LookProvider, {
      initialLook: opts.look ?? 'notebook',
      chooserOn: opts.chooserOn,
      chosen: opts.chosen ?? false,
      children: el,
    }),
  );
}

// The provider adds a polite live region when the chooser is on; take it away to compare.
const LIVE = '<div role="status" aria-live="polite" class="sr-only"></div>';
const strip = (html: string) => html.split(LIVE).join('');

const LESSON: NextAction = {
  id: 'lesson|gr5_fractions|',
  ruleId: 'lesson',
  actionType: 'lesson',
  title: 'Fractions: a short lesson',
  reason: 'Sparky has a short lesson ready.',
  href: '/learn/hands-on',
  nodeId: 'gr5_fractions',
  minutes: 12,
};
const CONTINUE: ContinueTopic = {
  topicId: 'gr5_equations',
  topicName: 'Equations',
  emoji: '',
  reason: 'You are 3 right answers away from Strong.',
  url: '/practice/grade5',
};

describe('chooser words and rules', () => {
  it('uses the approved wording (design/looks/world/NOTES.md)', () => {
    expect(CHOOSER_WORDS.heading).toBe('Pick your look');
    expect(CHOOSER_WORDS.intro).toBe('Tap one to try it. You can change this any time.');
    expect(CHOOSER_WORDS.carryOn).toBe('Carry on');
    expect(CHOOSER_WORDS.noteTitle).toBe('New: choose your look');
    expect(CHOOSER_WORDS.noteBody).toBe('Notebook or Adventure. You can change it any time.');
    expect(CHOOSER_WORDS.noteChoose).toBe('Choose my look');
    expect(CHOOSER_WORDS.noteNotNow).toBe('Not now');
    expect(LOOK_DESCRIPTIONS.notebook).toMatch(/notebook/i);
    expect(LOOK_DESCRIPTIONS.world).toMatch(/gold Sparky/);
  });

  it('never uses words a child must not read', () => {
    const all = [...Object.values(CHOOSER_WORDS), ...Object.values(LOOK_DESCRIPTIONS)].join(' ');
    expect(all).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
  });

  it('arrow keys move round the two cards; other keys do nothing', () => {
    expect(radioKeyTarget('ArrowRight', 0, 2)).toBe(1);
    expect(radioKeyTarget('ArrowDown', 1, 2)).toBe(0);
    expect(radioKeyTarget('ArrowLeft', 0, 2)).toBe(1);
    expect(radioKeyTarget('ArrowUp', 1, 2)).toBe(0);
    expect(radioKeyTarget('Home', 1, 2)).toBe(0);
    expect(radioKeyTarget('End', 0, 2)).toBe(1);
    expect(radioKeyTarget('Enter', 0, 2)).toBeNull();
    expect(radioKeyTarget(' ', 0, 2)).toBeNull();
    expect(radioKeyTarget('ArrowRight', 0, 0)).toBeNull();
  });

  it('one Tab stop: the chosen card, or the first when none is chosen', () => {
    const looks: Look[] = ['notebook', 'world'];
    expect(rovingTabIndex(looks, null, 'notebook')).toBe(0);
    expect(rovingTabIndex(looks, null, 'world')).toBe(-1);
    expect(rovingTabIndex(looks, 'world', 'world')).toBe(0);
    expect(rovingTabIndex(looks, 'world', 'notebook')).toBe(-1);
  });

  it('"Not now" is a one-word first-party cookie for a year', () => {
    expect(lookNoteCookie(false)).toBe(`${LOOK_NOTE_COOKIE}=hidden; Max-Age=31536000; Path=/; SameSite=Lax`);
    expect(lookNoteCookie(true)).toMatch(/; Secure$/);
    expect(isLookNoteHidden('hidden')).toBe(true);
    for (const v of [undefined, null, '', 'Hidden', 'yes']) expect(isLookNoteHidden(v)).toBe(false);
  });
});

describe('heroView: the same words for both hero views', () => {
  it('a suggestion: its title, reason, button words, topic and minutes', () => {
    const v = heroView([LESSON], CONTINUE);
    expect(v).toMatchObject({
      title: LESSON.title,
      reason: LESSON.reason,
      href: LESSON.href,
      buttonLabel: 'Start the lesson',
      topicId: 'gr5_fractions',
      minutes: 12,
      sparky: false,
    });
    expect(v.action).toBe(LESSON);
    expect(heroView([{ ...LESSON, actionType: 'mystery' as NextAction['actionType'] }], null).buttonLabel).toBe("Let's go");
    expect(BUTTON_LABEL.mock).toBe('Start the test');
  });

  it('no suggestion: carry on with the topic', () => {
    expect(heroView([], CONTINUE)).toMatchObject({
      title: 'Carry on with Equations',
      reason: CONTINUE.reason,
      href: CONTINUE.url,
      buttonLabel: "Let's go",
      topicId: 'gr5_equations',
      action: null,
    });
    expect(heroView([], { ...CONTINUE, reason: '' }).reason).toBe('Pick up where you left off.');
  });

  it('first day: the welcome, with Sparky', () => {
    expect(heroView([], null)).toMatchObject({
      title: 'Welcome to MathSpark!',
      href: '/chapters',
      buttonLabel: 'Start',
      sparky: true,
    });
    expect(heroView([], null).topicId).toBeUndefined();
  });
});

describe('LOOK_CHOOSER off: hidden and inert, Home as before', () => {
  it('Home hero is exactly the Notebook card it always was', () => {
    expect(inLook(createElement(HomeHero, { actions: [LESSON], continueTopic: CONTINUE }), { chooserOn: false })).toBe(
      renderToStaticMarkup(createElement(NextActionCard, { actions: [LESSON], surface: 'home', primaryOnly: true, hero: true })),
    );
    expect(inLook(createElement(HomeHero, { actions: [], continueTopic: CONTINUE }), { chooserOn: false })).toBe(
      renderToStaticMarkup(createElement(HeroCard, { continueTopic: CONTINUE })),
    );
    expect(inLook(createElement(HomeHero, { actions: [], continueTopic: null }), { chooserOn: false })).toBe(
      renderToStaticMarkup(createElement(HeroCard, { continueTopic: null })),
    );
  });

  it('even a world initial look draws Notebook while the switch is off', () => {
    const html = inLook(createElement(HomeHero, { actions: [], continueTopic: CONTINUE }), { chooserOn: false, look: 'world', chosen: true });
    expect(html).toBe(renderToStaticMarkup(createElement(HeroCard, { continueTopic: CONTINUE })));
  });

  it('the Profile row and the sidebar switch draw nothing', () => {
    expect(inLook(createElement(LookRow), { chooserOn: false })).toBe('');
    expect(inLook(createElement(SidebarLookSwitch), { chooserOn: false })).toBe('');
    expect(inLook(createElement(SidebarLookSwitch, { always: true }), { chooserOn: false })).toBe('');
  });

  it('the Home note draws nothing and reads no cookie', () => {
    vi.stubEnv('LOOK_CHOOSER', 'off');
    cookieJar.set(LOOK_NOTE_COOKIE, 'nope');
    expect(LookNote()).toBeNull();
    expect(cookieReads).not.toHaveBeenCalled();
  });
});

describe('LOOK_CHOOSER on', () => {
  it('the Adventure hero: same region, kicker, title, why, minutes and ONE link; no tape', () => {
    const html = strip(inLook(createElement(HomeHero, { actions: [LESSON], continueTopic: null }), { chooserOn: true, look: 'world', chosen: true }));
    expect(html).toContain('aria-label="What to do next"');
    expect(html).toContain('Next up for you');
    expect(html).toContain(`>${LESSON.title}</h2>`);
    expect(html).toContain(LESSON.reason);
    expect(html).toContain('About 12 min');
    expect(html.match(/<a /g)?.length).toBe(1);
    expect(html).toContain(`href="${LESSON.href}"`);
    expect(html).toContain('Start the lesson');
    expect(html).not.toContain('tape');
    expect(html).toContain('data-place="parts"');
  });

  it('a Notebook child with the switch on still gets the Notebook card', () => {
    const html = strip(inLook(createElement(HomeHero, { actions: [], continueTopic: CONTINUE }), { chooserOn: true, look: 'notebook', chosen: true }));
    expect(html).toBe(renderToStaticMarkup(createElement(HeroCard, { continueTopic: CONTINUE })));
  });

  it('the chooser: two radio cards in a radio group, nothing chosen, Carry on inactive', () => {
    const html = inLook(createElement(LookChooser, { fresh: true, onCarryOn: () => {} }), { chooserOn: true });
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/role="radio"/g)?.length).toBe(2);
    expect(html.match(/aria-checked="false"/g)?.length).toBe(2);
    expect(html).not.toContain('aria-checked="true"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[^]*?Carry on/);
    expect(html).toContain('Pick one to carry on.');
    expect(html).toContain('>Notebook</span>');
    expect(html).toContain('>Adventure</span>');
    expect(html).toContain('data-look="notebook"');
    expect(html).toContain('data-look="world"');
    // Exactly one card takes Tab focus.
    expect(html.match(/tabindex="0"/gi)?.length).toBe(1);
  });

  it('at sign-up (fresh) a choice already on this device is not pre-selected', () => {
    const html = inLook(createElement(LookChooser, { fresh: true }), { chooserOn: true, look: 'world', chosen: true });
    expect(html).not.toContain('aria-checked="true"');
  });

  it('in Profile the chosen look is marked; with no choice yet nothing is', () => {
    const chosen = inLook(createElement(LookChooser), { chooserOn: true, look: 'world', chosen: true });
    expect(chosen).toMatch(/aria-checked="true"[^>]*data-look-card="world"/);
    const none = inLook(createElement(LookChooser), { chooserOn: true, look: 'notebook', chosen: false });
    expect(none).not.toContain('aria-checked="true"');
  });

  it('the previews show no maths answer: only the topic name and dots', () => {
    const html = inLook(createElement(LookChooser, { fresh: true }), { chooserOn: true });
    const text = html.replace(/<style>[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'");
    expect(text.match(/.{0,30}(\d|=|answer).{0,30}/i)?.[0] ?? null).toBeNull();
    expect(text).toContain('Equations');
  });

  it('the Profile row names the current look and offers Change', () => {
    const html = strip(inLook(createElement(LookRow), { chooserOn: true, look: 'world', chosen: true }));
    expect(html).toContain('Look');
    expect(html).toContain('Adventure');
    expect(html).toContain('Change');
  });

  it('the sidebar switch: a radio group named Look, laptop only, the chosen look lit', () => {
    const html = strip(inLook(createElement(SidebarLookSwitch), { chooserOn: true, look: 'world', chosen: true }));
    expect(html).toContain('role="radiogroup" aria-label="Look"');
    expect(html).toContain('hidden lap:flex');
    expect(html).toMatch(/aria-checked="true"[^>]*>Adventure</);
    expect(html).toMatch(/aria-checked="false"[^>]*>Notebook</);
    const unchosen = strip(inLook(createElement(SidebarLookSwitch), { chooserOn: true }));
    expect(unchosen).not.toContain('aria-checked="true"');
  });

  it('the Home note: shown until a look is chosen or Not now is tapped', () => {
    vi.stubEnv('LOOK_CHOOSER', 'on');
    expect(LookNote()).not.toBeNull();
    cookieJar.set(LOOK_NOTE_COOKIE, 'hidden');
    expect(LookNote()).toBeNull();
    cookieJar.clear();
    cookieJar.set('ms_look', 'notebook');
    expect(LookNote()).toBeNull();
  });

  it('the Home note is shown with the switch unset too (on by default)', () => {
    vi.stubEnv('LOOK_CHOOSER', '');
    expect(LookNote()).not.toBeNull();
  });

  it('the note card has its two buttons, and hides once a look is chosen', () => {
    const html = strip(inLook(createElement(LookNoteCard), { chooserOn: true }));
    expect(html).toContain('New: choose your look');
    expect(html).toContain('Choose my look');
    expect(html).toContain('Not now');
    expect(strip(inLook(createElement(LookNoteCard), { chooserOn: true, chosen: true }))).toBe('');
  });
});
