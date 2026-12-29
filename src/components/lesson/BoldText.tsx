import React from 'react';
import KatexRenderer from '@/components/KatexRenderer';

function hasLatex(text: string): boolean {
  return /[\\{]/.test(text);
}

export default function BoldText({ text }: { text: string }) {
  // If the entire string is LaTeX, render it directly
  if (hasLatex(text) && !text.includes('**')) {
    return <KatexRenderer latex={text} />;
  }

  // Split on **...** markers
  const parts = text.split(/(\*\*[^*]+\*\*)/g);

  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          const inner = part.slice(2, -2);
          if (hasLatex(inner)) {
            return <KatexRenderer key={i} latex={inner} className="font-bold" />;
          }
          return <strong key={i} className="font-extrabold text-ink">{inner}</strong>;
        }
        if (hasLatex(part)) {
          return <KatexRenderer key={i} latex={part} />;
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}
