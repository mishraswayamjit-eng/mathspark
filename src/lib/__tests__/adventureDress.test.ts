import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import type { Question } from '@/types';
import { ADVENTURE_PARTS } from './lookPaths';

// The dress registry (src/lib/look/dress.ts; design/adventure/ADVENTURE-2-PLAN.md
// section 3). What it must always hold:
//   1. Both dresses fill every slot, and the Notebook dress is exactly the parts Notebook
//      has always drawn (so Notebook cannot change when the quest parts change).
//   2. The quest dress is drawn only for Adventure with ADVENTURE_QUESTS on; off, and in
//      Notebook, NotebookOnly and outside the app, the Notebook dress.
//   3. The quest parts keep the test ids the screens and E2E tests rely on.
//   4. The quest parts import nothing that grades, writes XP or mastery, or calls a model,
//      and send nothing (GET reads of progress the app already reads, only).
//   5. Kind words only; every animation has its reduced-motion path; no blur or filters.

Object.assign(globalThis, { React });

vi.mock('next/navigation', () => ({
  usePathname: () => '/practice/grade5',
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
  useSearchParams: () => new URLSearchParams(),
}));

import { DRESSES, NOTEBOOK_DRESS, QUEST_DRESS, QuestsSetting, dressFor, dressNameFor, useDress, type PracticeDress } from '@/lib/look/dress';
import { LookProvider, NotebookOnly } from '@/lib/look/LookProvider';
import { isAdventureQuestsOn } from '@/lib/adventure/switch';
import QuestionCard, { McqOptions, QuestionChips } from '@/components/QuestionCard';
import { RetryNudge, ResultPanel } from '@/components/practice/ResultPanels';
import { SessionEndScreen } from '@/components/practice/StatusScreens';
import { SessionTopBar, SparkySays, XpChip } from '@/components/practice/SessionChrome';
import { XpFloat } from '@/components/practice/ProgressUI';
import Button from '@/components/ui/Button';
import type { QuestInfo, SessionEndProps, SessionTopSlotProps } from '@/components/practice/dressSlots';

const ROOT = process.cwd();
const rel = (f: string) => path.relative(ROOT, f).split(path.sep).join('/');
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== '__tests__') walk(full, out);
    } else out.push(full);
  }
  return out;
}
const PART_FILES = walk(path.join(ROOT, 'src'))
  .map(rel)
  .filter((f) => ADVENTURE_PARTS.some((re) => re.test(f)));
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\w'"`\\])\/\/.*$/gm, '$1');
const source = (f: string) => stripComments(readFileSync(path.join(ROOT, f), 'utf8'));

const Q = {
  id: 'adv_q1',
  topicId: 'grade5',
  subTopic: 'Grade 5 — Equations',
  difficulty: 'Hard',
  questionText: 'Solve: 7x + 18 = 95',
  questionLatex: '',
  option1: '11',
  option2: '77',
  option3: '16',
  option4: '13',
  correctAnswer: 'A',
  hint1: 'Take 18 from both sides first.',
  hint2: '',
  hint3: '',
  stepByStep: [{ step: 1, text: 'Take 18 from both sides.', latex: '7x = 77' }],
  misconceptionA: '',
  misconceptionB: '',
  misconceptionC: '',
  misconceptionD: '',
  source: 'variant_generator_phase1',
} as unknown as Question;

const QUEST: QuestInfo = {
  results: [true, false, true],
  index: 3,
  total: 10,
  answered: false,
  settled: false,
  firstRight: false,
  firstPick: null,
  reviewing: false,
  challenge: true,
  level: 'hard',
  chapterName: 'Simple equations',
  topic: 'gr5_equations',
  childInitial: 'A',
  xp: 30,
  onLadder: false,
};

const noop = () => {};
const html = (el: ReactElement) => renderToStaticMarkup(el);

const SLOTS: Array<keyof PracticeDress> = [
  'SessionTop', 'Board', 'QuestionChips', 'AnswerOptions', 'RetryMoment', 'ResultMoment',
  'AnswerTools', 'Companion', 'XpGain', 'Cheer', 'SessionEnd',
];

describe('the dress registry: both dresses, every slot', () => {
  it('both dresses fill exactly the same slots, each with a part', () => {
    for (const d of [NOTEBOOK_DRESS, QUEST_DRESS]) {
      expect(Object.keys(d).sort()).toEqual([...SLOTS].sort());
      for (const slot of SLOTS) expect(typeof d[slot], slot).toBe('function');
    }
    // No part is shared between the two (a quest part must never leak into Notebook).
    for (const slot of SLOTS) expect(QUEST_DRESS[slot], slot).not.toBe(NOTEBOOK_DRESS[slot]);
    expect(Object.keys(DRESSES).sort()).toEqual(['notebook', 'quest']);
  });

  it('the Notebook dress is the parts Notebook has always drawn', () => {
    expect(NOTEBOOK_DRESS.QuestionChips).toBe(QuestionChips);
    expect(NOTEBOOK_DRESS.AnswerOptions).toBe(McqOptions);
    expect(NOTEBOOK_DRESS.RetryMoment).toBe(RetryNudge);
    expect(NOTEBOOK_DRESS.ResultMoment).toBe(ResultPanel);
    expect(NOTEBOOK_DRESS.SessionEnd).toBe(SessionEndScreen);
  });

  it("the Notebook wrappers draw exactly the practice page's markup from before the registry", () => {
    const bar: SessionTopSlotProps['bar'] = {
      onBack: noop, topic: 'gr5_equations', title: 'Equations', subtitle: 'Grade 5', chapterName: 'Simple equations',
      levelName: 'Hard', level: 'hard', onPickLevel: noop, progress: createElement('span', null, 'progress'),
      help: createElement('span', null, 'help'),
    };
    const voice = createElement('span', null, 'voice');
    const N = NOTEBOOK_DRESS;
    expect(html(createElement(N.SessionTop, { bar, xp: 30, voice, quest: QUEST }))).toBe(
      html(createElement(SessionTopBar, { ...bar, right: createElement(React.Fragment, null, createElement(XpChip, { xp: 30 }), voice) })),
    );
    expect(html(createElement(N.Board, { quest: QUEST, children: createElement('p', null, 'card') }))).toBe('<p>card</p>');
    for (const showHint of [true, false]) {
      expect(html(createElement(N.AnswerTools, { showHint, onHint: noop, onWork: noop, askSparky: createElement('span', null, 'ask'), quest: QUEST }))).toBe(
        html(createElement(React.Fragment, null,
          showHint ? createElement(Button, { variant: 'reward', icon: 'hint', className: 'flex-none w-14 px-0 tab:hidden', onClick: noop, children: createElement('span', { className: 'sr-only' }, 'Need a hint?') }) : null,
          createElement(Button, { variant: 'secondary', icon: 'pencil-pad', className: 'flex-1 tab:hidden', onClick: noop, children: 'Working space' }),
        )),
      );
    }
    for (const caption of ['', 'Nice thinking!']) {
      expect(html(createElement(N.Companion, { mood: 'thinking', caption, onAskSparky: noop, quest: QUEST }))).toBe(
        html(createElement(React.Fragment, null,
          createElement(SparkySays, { mood: 'thinking', caption }),
          createElement(Button, { variant: 'secondary', full: true, icon: 'chat', onClick: noop, children: 'Ask Sparky' }),
        )),
      );
    }
    expect(html(createElement(N.XpGain, { amount: 10, quest: QUEST }))).toBe(html(createElement(XpFloat, { amount: 10 })));
  });

  it('QuestionCard with the Notebook parts passed in draws what it draws with its defaults', () => {
    const base = { question: Q, answered: false, selected: null, onAnswer: noop, stage: true };
    expect(html(createElement(QuestionCard, { ...base, optionsAs: NOTEBOOK_DRESS.AnswerOptions, chipsAs: NOTEBOOK_DRESS.QuestionChips }))).toBe(
      html(createElement(QuestionCard, base)),
    );
  });
});

describe('the dress registry: which dress is drawn', () => {
  it('the quest dress only for Adventure with ADVENTURE_QUESTS on', () => {
    expect(dressNameFor('world', true)).toBe('quest');
    expect(dressNameFor('world', false)).toBe('notebook');
    expect(dressNameFor('notebook', true)).toBe('notebook');
    expect(dressNameFor('notebook', false)).toBe('notebook');
    expect(dressFor('world', true)).toBe(QUEST_DRESS);
    expect(dressFor('world', false)).toBe(NOTEBOOK_DRESS);
  });

  it('ADVENTURE_QUESTS: on by default, off only for off / false / 0 / no', () => {
    expect(isAdventureQuestsOn({})).toBe(true);
    for (const on of ['', 'on', 'true', '1', 'yes', 'anything']) expect(isAdventureQuestsOn({ ADVENTURE_QUESTS: on }), on).toBe(true);
    for (const off of ['off', 'false', '0', 'no', ' OFF ', 'False', 'NO']) expect(isAdventureQuestsOn({ ADVENTURE_QUESTS: off }), off).toBe(false);
  });

  function Probe() {
    const d = useDress();
    return createElement('i', null, d === QUEST_DRESS ? 'quest' : d === NOTEBOOK_DRESS ? 'notebook' : 'other');
  }
  // The provider also draws its live region: keep only what the probe drew.
  const inApp = (look: 'world' | 'notebook', questsOn: boolean, child: ReactElement, signedIn = true) =>
    (html(createElement(LookProvider, { initialLook: look, chooserOn: true, chosen: true, signedIn,
      children: createElement(QuestsSetting, { on: questsOn }, child) })).match(/<i>[a-z]+<\/i>/) ?? [''])[0];

  it('useDress follows the look drawn here and the switch', () => {
    expect(html(createElement(Probe))).toBe('<i>notebook</i>'); // no provider, no switch: Notebook
    expect(inApp('world', true, createElement(Probe))).toBe('<i>quest</i>');
    expect(inApp('world', false, createElement(Probe))).toBe('<i>notebook</i>');
    expect(inApp('notebook', true, createElement(Probe))).toBe('<i>notebook</i>');
    // NotebookOnly (grown-up pages, mock tests) and a child not signed in: Notebook.
    expect(inApp('world', true, createElement(NotebookOnly, null, createElement(Probe)))).toBe('<i>notebook</i>');
    expect(inApp('world', true, createElement(Probe), false)).toBe('<i>notebook</i>');
  });
});

describe('the quest parts keep the screens and tests working', () => {
  const bar: SessionTopSlotProps['bar'] = {
    onBack: noop, topic: 'gr5_equations', title: 'Equations', chapterName: 'Simple equations',
    levelName: 'Hard', level: 'hard', onPickLevel: noop, progress: createElement('span', null, 'progress'),
  };

  it('the top keeps the level control, the level chip and the chapter, in story words with the plain term', () => {
    const withPick = html(createElement(QUEST_DRESS.SessionTop, { bar, xp: 30, voice: null, quest: QUEST }));
    expect(withPick).toContain('data-testid="practice-level-pick"');
    expect(withPick).toContain('aria-label="Level"');
    expect(withPick).toContain('data-testid="practice-chapter"');
    expect(withPick).toContain('Surprise me · Mixed');
    expect(withPick).toContain('Steep path · Hard');
    expect(withPick).toContain('Question 4 of 10, 2 right so far.');
    expect(withPick).toContain('aria-label="Back to practice"');
    expect(withPick).toContain('30 XP');
    const chipOnly = html(createElement(QUEST_DRESS.SessionTop, { bar: { ...bar, onPickLevel: undefined }, xp: 0, voice: null, quest: QUEST }));
    expect(chipOnly).toContain('data-testid="practice-level"');
    expect(chipOnly).not.toContain('practice-level-pick');
  });

  it('the answer stones keep one button per option with its letter, and the Challenge label', () => {
    const card = html(createElement(QUEST_DRESS.Board, { quest: QUEST,
      children: createElement(QuestionCard, { question: Q, answered: false, selected: null, onAnswer: noop, stage: true, optionsAs: QUEST_DRESS.AnswerOptions, chipsAs: QUEST_DRESS.QuestionChips }) }));
    expect(card.match(/<button[^>]*data-stone-state="open"/g)?.length).toBe(4);
    for (const k of ['A', 'B', 'C', 'D']) expect(card).toMatch(new RegExp(`<span class="[^"]*">${k}</span>`));
    expect(card).toContain('Challenge stone · Hard');
    expect(card).toContain('Step 4 of 10');
  });

  it('the lantern keeps the help ladder: the kind line, one more go and the way to be shown', () => {
    const nudge = html(createElement(QUEST_DRESS.RetryMoment, { question: Q, line: "Not quite — let's think about this together!", firstPick: 'B', onShowMe: noop }));
    expect(nudge).toContain('role="status"');
    expect(nudge).toContain('Try again: tap a different answer.');
    expect(nudge).toContain('You chose B first.');
    expect(nudge).toContain('Not quite');
    // The hint appears once on a phone only (the working pane has it from tab), as in Notebook.
    expect(nudge.split('Take 18 from both sides first.').length - 1).toBe(1);
    expect(nudge).toContain('class="tab:hidden"');
  });

  it('camp keeps every test id and way on of the Notebook end card', () => {
    const props: SessionEndProps = {
      results: [
        { questionId: 'a', questionText: 'a', wasCorrect: true, selectedAnswer: 'A', correctAnswer: 'A' },
        { questionId: 'b', questionText: 'b', wasCorrect: false, selectedAnswer: 'B', correctAnswer: 'A' },
      ],
      totalXp: 10,
      xpCapped: true,
      topicName: 'Equations',
      onPractiseAgain: noop,
      topicId: 'gr5_equations',
      chapterName: 'Simple equations',
      chapterAllSeen: true,
      anotherChapterHref: '/topic/gr5_equations#pick-a-chapter',
      levelName: 'Hard',
      level: 'hard',
      levelRunOut: true,
      levelOffers: [{ level: null, label: 'Mixed questions' }],
      onPickLevel: noop,
    };
    const camp = html(createElement(QUEST_DRESS.SessionEnd, props));
    const notebook = html(createElement(NOTEBOOK_DRESS.SessionEnd, props));
    const ids = (s: string) => Array.from(s.matchAll(/data-testid="([^"]+)"/g)).map((m) => m[1]).sort();
    expect(ids(camp)).toEqual(ids(notebook));
    expect(ids(camp)).toEqual(expect.arrayContaining(['session-end-chapter', 'session-end-level', 'session-end-xp-cap', 'session-end-chapter-done', 'session-end-level-done']));
    for (const words of ['Practise again', 'Another chapter', 'Back to Home', 'Back to Surprise me · Mixed']) expect(camp).toContain(words);
    expect(camp).toContain('Question 2: learned with Sparky');
  });
});

describe('the quest parts are presentation only', () => {
  it('there are quest part files to check', () => {
    expect(PART_FILES.length).toBeGreaterThan(10);
  });

  it('they import nothing that grades, writes XP or mastery, reaches the database or calls a model', () => {
    const FORBIDDEN = [
      /['"]@\/lib\/mastery['"]/, /['"]@\/lib\/masteryRule['"]/, /['"]@\/lib\/leaderboard['"]/, /['"]@\/lib\/interactiveGrading['"]/,
      /['"]@\/lib\/flashcardXP['"]/, /['"]@\/lib\/llm\//, /['"]@\/app\/api\//, /['"]@\/lib\/db['"]/, /['"]@\/lib\/brain\//,
      /['"]@prisma\//, /['"]@\/lib\/studentAuth['"]/, /['"]@\/lib\/sparkyContext['"]/,
    ];
    for (const f of PART_FILES) {
      const imports = Array.from(source(f).matchAll(/\bfrom\s+(['"][^'"]+['"])/g)).map((m) => m[1]);
      for (const imp of imports) for (const re of FORBIDDEN) expect(re.test(imp), `${f} imports ${imp}`).toBe(false);
    }
  });

  it('they send nothing: only GET reads of progress the app already reads', () => {
    for (const f of PART_FILES) {
      const src = source(f);
      expect(src, f).not.toMatch(/\bmethod\s*:/);
      expect(src, f).not.toMatch(/sendBeacon|XMLHttpRequest|navigator\.serviceWorker/);
      for (const m of Array.from(src.matchAll(/fetch\(\s*(['"`])([^'"`]+)\1/g))) {
        expect(['/api/recommendations', '/api/dashboard'], `${f} fetches ${m[2]}`).toContain(m[2]);
      }
    }
  });

  it('no part names a look (the registry decides when they are drawn)', () => {
    for (const f of PART_FILES) {
      expect(source(f), f).not.toMatch(/(['"`])(?:world|notebook)\1|\bdata-look\b|\buseLook\b|lib\/look/);
    }
  });
});

describe('the quest parts: kind words, calm motion', () => {
  it('never Wrong, Incorrect, Failed or Error in anything a child can read', () => {
    for (const f of PART_FILES) {
      const src = source(f);
      const text = [
        ...Array.from(src.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)).map((m) => m[2]),
        ...Array.from(src.matchAll(/>([^<>{}]+)</g)).map((m) => m[1]),
      ].join('\n');
      expect(text, f).not.toMatch(/\b(?:wrong|incorrect|fail(?:ed|ure)?|error)\b/i);
    }
  });

  it('every animation in the quest CSS runs only under prefers-reduced-motion: no-preference', () => {
    const css = readFileSync(path.join(ROOT, 'src/components/adventure/adventure.module.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // Take out the no-preference block (balanced braces), then nothing may animate.
    let outside = css;
    const start = outside.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(start).toBeGreaterThanOrEqual(0);
    let depth = 0;
    let end = -1;
    for (let i = outside.indexOf('{', start); i < outside.length; i++) {
      if (outside[i] === '{') depth++;
      if (outside[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
    }
    outside = outside.slice(0, start) + outside.slice(end + 1);
    expect(outside).not.toMatch(/\banimation\s*:|\btransition\s*:/);
    expect(css).not.toMatch(/\binfinite\b/);
    expect(css).not.toMatch(/\b(?:filter|backdrop-filter|box-shadow)\s*:/);
  });

  it('script motion checks reduced motion first; no blur, filters or endless loops in the parts', () => {
    for (const f of PART_FILES) {
      const src = source(f);
      if (/\.animate\(|requestAnimationFrame\(/.test(src)) {
        expect(src, `${f} animates from script: it must check prefersReducedMotion()`).toMatch(/prefersReducedMotion\(\)/);
      }
      expect(src, f).not.toMatch(/\bblur\b|backdrop-|\bfilter\s*:|\bdrop-shadow|animate-spin|animate-bounce|animate-ping|\binfinite\b/);
      // Tailwind animation classes are only the app's own short ones (globals.css ends them under reduced motion).
      for (const m of Array.from(src.matchAll(/(?:^|[\s'"`])((?:motion-safe:)?animate-[a-z-]+)/g))) {
        expect(['animate-fade-in', 'motion-safe:animate-pulse', 'animate-pulse'], `${f}: ${m[1]}`).toContain(m[1]);
      }
    }
  });
});
