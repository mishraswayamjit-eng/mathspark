import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as React from 'react';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AboutSparkyNote, ChatHeader } from '@/components/chat/ChatParts';
import { PanelHeader } from '@/components/shell/SparkyPanel';
import {
  ABOUT_SPARKY_LINE, ABOUT_SPARKY_OK, ABOUT_SPARKY_SEEN_KEY, ABOUT_SPARKY_TITLE,
} from '@/lib/chatAboutSparky';

// "About Sparky": the child is told, in one plain line, that Sparky is a
// computer helper that can make mistakes and that grown-ups can see the chats.
// Shown the first time the chat opens on a device and from the chat header.

// Vitest compiles JSX with the classic runtime (see icon.test.ts).
Object.assign(globalThis, { React });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const html = <P,>(C: ComponentType<P>, props: P): string => renderToStaticMarkup(createElement(C as ComponentType<any>, props as any));

const UNKIND = /error|failed|wrong|incorrect/i;
// Built with RegExp: the `u` flag literal needs a newer tsconfig target.
const EMOJI = new RegExp('\\p{Extended_Pictographic}', 'u');
const noop = () => {};
const src = (rel: string) => fs.readFileSync(path.resolve(__dirname, '../../../..', rel), 'utf8');

describe('the About Sparky line', () => {
  it('says the three things, plainly and kindly, in one short line', () => {
    expect(ABOUT_SPARKY_LINE).toMatch(/computer helper/);
    expect(ABOUT_SPARKY_LINE).toMatch(/not a person/);
    expect(ABOUT_SPARKY_LINE).toMatch(/make mistakes/);
    expect(ABOUT_SPARKY_LINE).toMatch(/grown-ups can see your chats/);
    expect(ABOUT_SPARKY_LINE.length).toBeLessThanOrEqual(120);
    for (const words of [ABOUT_SPARKY_LINE, ABOUT_SPARKY_TITLE, ABOUT_SPARKY_OK]) {
      expect(words).not.toMatch(UNKIND);
      expect(words).not.toMatch(EMOJI);
    }
  });

  it('is kept on the device under a mathspark_ key (cleared on log out, so the next child sees it)', () => {
    expect(ABOUT_SPARKY_SEEN_KEY.startsWith('mathspark_')).toBe(true);
  });
});

describe('About Sparky in the chat', () => {
  it('the card shows the line and a way to close it', () => {
    const out = html(AboutSparkyNote, { onClose: noop });
    expect(out).toContain(`aria-label="${ABOUT_SPARKY_TITLE}"`);
    expect(out).toContain(ABOUT_SPARKY_LINE);
    expect(out).toContain(ABOUT_SPARKY_OK);
  });

  it('the full chat page header has an "About Sparky" button', () => {
    const out = html(ChatHeader, { onNewChat: noop, busy: false, about: { open: false, onToggle: noop } });
    expect(out).toContain(`aria-label="${ABOUT_SPARKY_TITLE}"`);
    expect(out).toContain('aria-pressed="false"');
  });

  it('the Sparky panel header has one too (on Sparky\u2019s face)', () => {
    const out = html(PanelHeader, {
      subtitle: 'Maths tutor', busy: false, tall: false, onNewChat: noop, onToggleTall: noop, onClose: noop,
      aboutOpen: true, onAbout: noop,
    });
    expect(out).toContain(`aria-label="${ABOUT_SPARKY_TITLE}"`);
    expect(out).toContain('aria-pressed="true"');
  });

  it('both ways into the chat show the card and wire the header button', () => {
    for (const file of ['src/app/(app)/chat/page.tsx', 'src/components/shell/SparkyPanel.tsx']) {
      const text = src(file);
      expect(text, file).toContain('useAboutSparky()');
      expect(text, file).toMatch(/about\.open && <AboutSparkyNote onClose=\{about\.close\} \/>/);
    }
    expect(src('src/app/(app)/chat/page.tsx')).toMatch(/about=\{\{ open: about\.open, onToggle: about\.toggle \}\}/);
    expect(src('src/components/shell/SparkyPanel.tsx')).toMatch(/onAbout=\{about\.toggle\}/);
  });
});
