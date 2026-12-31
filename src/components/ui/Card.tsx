import type { ReactNode } from 'react';
import { topicFamily, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';

// The one card: a white page on the paper, 2px line border, card radius
// (Notebook look, design/looks/notebook). In Adventure: no outline and a soft
// shadow; pop is a gold ring; a topic card loses its coloured offset; tape is
// not drawn. All from look tokens (.ui-card, --tape): the props never change.
//
//   <Card>…</Card>                          plain: line border, no shadow
//   <Card pop>…</Card>                      emphasised: ink outline + hard ink shadow. ONE per pane
//   <Card topic="gr5_fractions">…</Card>    a topic's card: ink outline + hard shadow in the topic colour
//   <Card pop tape>…</Card>                 washi tape over the top edge. ONE taped thing per pane
//   <Card accent="success">…</Card>         thick coloured edge on the left (a status, never decoration)
//
// A taped card must not clip its overflow (the tape sticks out above it), so do
// not combine `tape` with `overflow-hidden`. `topic` also sets the family's
// CSS variables (--t, --t-deep, --t-wash) for everything inside the card, so a
// <Stamp>, <MasteryDots> or `.dots` inside picks up the colour.

export type CardPad = 'none' | 'sm' | 'md' | 'lg';
export type CardAccent = 'action' | 'success' | 'retry' | 'star' | 'strong';

export interface CardProps {
  children: ReactNode;
  pad?: CardPad;
  pop?: boolean;
  accent?: CardAccent;
  /** Washi tape on the top edge: sunflower (`true`) or the topic colour (`'topic'`). */
  tape?: boolean | 'topic';
  /** A topic id: ink outline and a hard shadow in its family colour. */
  topic?: string;
  /** The family, when there is no topic id. */
  family?: TopicFamily;
  /** `section` when the card has its own heading. */
  as?: 'div' | 'section' | 'article' | 'li' | 'aside';
  className?: string;
  'aria-label'?: string;
}

const PAD: Record<CardPad, string> = { none: 'p-0', sm: 'p-3', md: 'p-4', lg: 'p-6' };
const ACCENT: Record<CardAccent, string> = {
  action: 'border-l-[10px] border-l-action',
  success: 'border-l-[10px] border-l-success',
  retry: 'border-l-[10px] border-l-retry',
  star: 'border-l-[10px] border-l-star',
  strong: 'border-l-[10px] border-l-strong',
};

export interface CardClassOptions {
  pad?: CardPad;
  pop?: boolean;
  accent?: CardAccent;
  tape?: boolean | 'topic';
  topic?: string;
  family?: TopicFamily;
  className?: string;
}

export function cardClass(opts: CardClassOptions = {}): string {
  const { pad = 'md', pop = false, accent, tape = false, topic, family, className = '' } = opts;
  const fam: TopicFamily | null = family ?? (topic !== undefined ? topicFamily(topic) : null);
  return [
    'ui-card',
    PAD[pad],
    pop ? 'ui-card-pop' : '',
    fam ? `${topicFamilyClasses(fam).scope} border-line-strong ui-topic-shadow` : '',
    tape === 'topic' ? 'tape t2' : tape ? 'tape' : '',
    accent ? ACCENT[accent] : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export default function Card({ children, pad, pop, accent, tape, topic, family, as = 'div', className, ...rest }: CardProps) {
  const Tag = as;
  return (
    <Tag className={cardClass({ pad, pop, accent, tape, topic, family, className })} aria-label={rest['aria-label']}>
      {children}
    </Tag>
  );
}
