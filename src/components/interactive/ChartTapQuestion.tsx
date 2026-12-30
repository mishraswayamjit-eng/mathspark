'use client';

import React, { useState } from 'react';
import type { ChartTapData } from '@/types';
import QuestionDiagram from '@/components/diagrams/QuestionDiagram';
import Button from '@/components/ui/Button';

interface Props {
  data: ChartTapData;
  questionId: string;
  answered: boolean;
  onSubmit: (answer: string, isCorrect: boolean) => void;
}

export default function ChartTapQuestion({ data, questionId, answered, onSubmit }: Props) {
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null);

  const handleCheck = () => {
    if (answered || !selectedRegion) return;
    const isCorrect = selectedRegion === data.correctRegion;
    setResult(isCorrect ? 'correct' : 'wrong');
    onSubmit(JSON.stringify(selectedRegion), isCorrect);
  };

  const getRegionStyle = (regionId: string) => {
    if (result) {
      if (regionId === data.correctRegion) {
        return 'border-2 border-success bg-success-soft/40';
      }
      if (regionId === selectedRegion && regionId !== data.correctRegion) {
        return 'border-2 border-retry bg-retry-soft/40';
      }
      return 'border-2 border-transparent';
    }
    if (regionId === selectedRegion) {
      return 'border-2 border-action bg-action/10';
    }
    return 'border-2 border-line/50 hover:border-action/50 hover:bg-action/5';
  };

  return (
    <div className="space-y-3">
      {/* Diagram with tappable overlay */}
      <div className="relative">
        {/* Underlying diagram (pure renderer, unchanged) */}
        <QuestionDiagram questionId={questionId} />

        {/* Tappable hit zones overlay */}
        <div className="absolute inset-0">
          {data.regions.map((region) => (
            <button
              key={region.id}
              type="button"
              disabled={answered}
              onClick={() => !answered && setSelectedRegion(region.id)}
              className={`absolute rounded-tile transition-colors ${getRegionStyle(region.id)}`}
              style={{
                left: `${region.x}%`,
                top: `${region.y}%`,
                width: `${region.width}%`,
                height: `${region.height}%`,
                minWidth: '48px',
                minHeight: '48px',
              }}
              aria-label={`Select ${region.label}`}
            >
              {/* Label shown on hover / for a11y */}
              <span className="sr-only">{region.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Region labels as tappable chips */}
      <div className="flex flex-wrap gap-2 justify-center">
        {data.regions.map((region) => {
          const isSelected = selectedRegion === region.id;
          let chipCls = 'px-4 py-1.5 rounded-control text-label font-extrabold border-2 transition-colors min-h-[48px] ';
          if (result) {
            if (region.id === data.correctRegion) {
              chipCls += 'bg-success border-[color:var(--fill-outline)] text-white';
            } else if (region.id === selectedRegion) {
              chipCls += 'bg-retry-soft border-retry text-retry';
            } else {
              chipCls += 'bg-soft border-line text-ink-muted';
            }
          } else if (isSelected) {
            chipCls += 'bg-action border-[color:var(--fill-outline)] text-white';
          } else {
            chipCls += 'bg-card border-line text-ink hover:border-line-strong';
          }

          return (
            <button
              key={region.id}
              type="button"
              disabled={answered}
              onClick={() => !answered && setSelectedRegion(region.id)}
              aria-pressed={isSelected}
              className={chipCls}
            >
              {region.label}
            </button>
          );
        })}
      </div>

      {!answered && (
        <Button
          full
          onClick={handleCheck}
          disabled={!selectedRegion}
        >
          Check answer
        </Button>
      )}
    </div>
  );
}
