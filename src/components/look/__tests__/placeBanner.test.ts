import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LookProvider } from '@/lib/look/LookProvider';
import type { Look } from '@/lib/look/looks';
import PlaceBanner from '../PlaceBanner';

// PlaceBanner (src/components/look/): the topic's place across the top of the
// session-end card in Adventure; nothing at all in Notebook.

// Vitest compiles JSX with the classic runtime (see components/ui/__tests__/icon.test.ts).
Object.assign(globalThis, { React });

function render(props: { topic?: string; className?: string }, look: Look, chooserOn = true): string {
  // With the chooser on, the provider also renders its polite live region: drop it.
  return renderToStaticMarkup(
    createElement(LookProvider, { initialLook: look, chooserOn, children: createElement(PlaceBanner, props) }),
  ).replace(/<div role="status" aria-live="polite"[^>]*><\/div>/, '');
}

describe('PlaceBanner', () => {
  it('draws the topic family\'s place as a band in Adventure, decorative and rounded at the top', () => {
    const html = render({ topic: 'gr5_fractions', className: '-mx-5' }, 'world');
    expect(html).toContain('data-place-banner');
    expect(html).toContain('data-place="parts"');
    expect(html).toContain('data-variant="band"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('rounded-t-card');
    expect(html).toContain('-mx-5');
    expect(html).not.toMatch(/role="img"/);
  });

  it('follows the topic: an equations topic is in the algebra place', () => {
    expect(render({ topic: 'gr5_equations' }, 'world')).toContain('data-place="algebra"');
  });

  it('renders nothing in Notebook', () => {
    expect(render({ topic: 'gr5_fractions' }, 'notebook')).toBe('');
  });

  it('renders nothing while LOOK_CHOOSER is off, whatever look is asked for', () => {
    expect(render({ topic: 'gr5_fractions' }, 'world', false)).toBe('');
  });

  it('renders nothing without a topic', () => {
    expect(render({}, 'world')).toBe('');
  });
});
