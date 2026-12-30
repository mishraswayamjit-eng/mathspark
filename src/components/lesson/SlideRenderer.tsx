'use client';

import React from 'react';
import type { Slide } from '@/types/lesson';
import BoldText from './BoldText';
import SlideIllustration from './SlideIllustration';
import KatexRenderer from '@/components/KatexRenderer';
import Icon from '@/components/ui/Icon';
import Stamp from '@/components/ui/Stamp';
import TopicSticker from '@/components/ui/TopicSticker';
import type { TopicLook } from './learnLooks';

interface SlideRendererProps {
  slide: Slide;
  /** The lesson topic's family and icon: the intro slide shows its sticker. */
  look?: TopicLook;
}

function hasLatex(text: string): boolean {
  return /[\\{]/.test(text);
}

function NotationBox({ notation }: { notation: string }) {
  return (
    <div className="bg-soft border-2 border-line rounded-note px-4 py-3 mt-4 text-center w-full max-w-[560px] overflow-x-auto">
      {hasLatex(notation) ? (
        <KatexRenderer latex={notation} displayMode className="text-body tab:text-question" />
      ) : (
        <p className="text-body tab:text-question font-bold text-ink font-mono">{notation}</p>
      )}
    </div>
  );
}

// One slide of a concept lesson, sized for the lesson stage: the words grow
// from `tab` (the stage card is wide there). The text and maths come from the
// lesson data unchanged; drawn icons stand where emoji used to be.
const WRAP = 'min-h-[48vh] tab:min-h-[40vh] flex flex-col items-center justify-center px-2 tab:px-6';

export default function SlideRenderer({ slide, look }: SlideRendererProps) {
  switch (slide.type) {
    case 'intro':
      return (
        <div className={`${WRAP} text-center`}>
          {look ? (
            <TopicSticker family={look.family} icon={look.icon} size="lg" className="mb-5" />
          ) : null}
          {slide.illustration && <SlideIllustration illustration={slide.illustration} />}
          <h2 className="font-display text-heading tab:text-display text-ink mb-3 max-w-[24ch]">
            <BoldText text={slide.text} />
          </h2>
          {slide.subtext && (
            <p className="text-body tab:text-question text-ink-muted max-w-[44ch]">
              <BoldText text={slide.subtext} />
            </p>
          )}
        </div>
      );

    case 'concept':
      return (
        <div className={WRAP}>
          <p className="text-question tab:text-stage text-ink text-center mb-4 max-w-[36ch]">
            <BoldText text={slide.text} />
          </p>
          {slide.illustration && <SlideIllustration illustration={slide.illustration} />}
          {slide.notation && <NotationBox notation={slide.notation} />}
          {slide.subtext && (
            <p className="text-label tab:text-body text-ink-muted mt-4 text-center max-w-[52ch] flex items-start justify-center gap-1.5">
              <Icon name="lightbulb" size={22} tone="hint" className="shrink-0 text-ink" />
              <span><BoldText text={slide.subtext} /></span>
            </p>
          )}
        </div>
      );

    case 'rule':
      return (
        <div className={WRAP}>
          <div className="w-full max-w-[640px] ui-card ui-card-pop px-5 py-6 tab:px-8 tab:py-8 text-center">
            <span className="inline-grid place-items-center w-14 h-14 rounded-full border-2 border-line-strong bg-action-soft text-ink mb-3" aria-hidden="true">
              <Icon name="book" size={30} />
            </span>
            <p className="text-caption font-extrabold text-ink-muted mb-2">Rule</p>
            <p className="text-question tab:text-stage text-ink">
              <BoldText text={slide.text} />
            </p>
            {slide.notation && <div className="flex justify-center"><NotationBox notation={slide.notation} /></div>}
          </div>
        </div>
      );

    case 'tip':
      return (
        <div className={WRAP}>
          <div className="w-full max-w-[640px] bg-hint border-2 border-dashed border-hint-ink rounded-card px-5 py-6 tab:px-8 tab:py-8 text-center">
            <span className="inline-grid place-items-center w-14 h-14 rounded-full border-2 border-hint-ink bg-card text-hint-ink mb-3 [--icon-fill:var(--color-hint)]" aria-hidden="true">
              <Icon name="lightbulb" size={30} />
            </span>
            <p className="text-caption font-extrabold text-hint-ink mb-2">Tip</p>
            <p className="text-body tab:text-question text-hint-ink">
              <BoldText text={slide.text} />
            </p>
          </div>
        </div>
      );

    case 'diagram':
      return (
        <div className={WRAP}>
          {slide.illustration && <SlideIllustration illustration={slide.illustration} />}
          <p className="text-body tab:text-question text-ink-muted text-center mt-2 max-w-[44ch]">
            <BoldText text={slide.text} />
          </p>
          {slide.notation && <NotationBox notation={slide.notation} />}
        </div>
      );

    case 'recap':
      return (
        <div className={`${WRAP} text-center`}>
          <Stamp tone="ink" icon="check" className="mb-4">Recap</Stamp>
          <p className="text-question tab:text-stage text-ink max-w-[32ch]">
            <BoldText text={slide.text} />
          </p>
          {slide.notation && <NotationBox notation={slide.notation} />}
        </div>
      );

    default:
      return null;
  }
}
