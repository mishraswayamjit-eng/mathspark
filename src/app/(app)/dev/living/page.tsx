'use client';

import { useEffect, useState } from 'react';
import LivingScene from '@/components/living/LivingScene';
import FlowScene from '@/components/living/FlowScene';
import { REFERENCE_EQUATION } from '@/lib/living/scenes/referenceEquation';
import { REFERENCE_FLOW } from '@/lib/living/scenes/referenceFlow';

/**
 * Living Maths prototype (Phase 0): the owner's reference equation as a scene
 * where the maths moves instead of being rewritten. See design/living-maths/.
 * Version 2 (the default) writes the working down the page in two zones;
 * version 1 morphs one line in place above a balance. Kept side by side to compare.
 * Developer page only: closed in production unless unlocked. Nothing here is
 * shown to children, graded or saved.
 */
export default function LivingPrototypePage() {
  const [systemReduced, setSystemReduced] = useState(false);
  const [forceReduced, setForceReduced] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);
  const [version, setVersion] = useState<1 | 2>(2);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setSystemReduced(mq.matches);
    const onChange = () => setSystemReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const reduced = systemReduced || forceReduced;

  return (
    <main className="min-h-screen bg-canvas pb-24 animate-fade-in">
      <header className="sticky top-0 z-10 bg-ink px-4 py-4 text-card">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs uppercase tracking-wide text-card/70">Living Maths · Phase 0 prototype</p>
          <h1 className="font-display text-xl">{version === 2 ? REFERENCE_FLOW.title : REFERENCE_EQUATION.title}</h1>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-4">
        <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Prototype version">
          {([2, 1] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={version === v}
              onClick={() => { setVersion(v); setSceneKey((k) => k + 1); }}
              className={`ui-btn min-h-[48px] border-2 text-sm ${version === v ? 'border-action bg-card text-ink' : 'border-line bg-soft text-ink-muted'}`}
            >
              {v === 2 ? 'Version 2 · down the page' : 'Version 1 · balance'}
            </button>
          ))}
        </div>
        {version === 2 ? (
          <FlowScene key={'v2-' + sceneKey + (reduced ? '-r' : '')} scene={REFERENCE_FLOW} reducedMotion={reduced} />
        ) : (
          <LivingScene key={'v1-' + sceneKey + (reduced ? '-r' : '')} scene={REFERENCE_EQUATION} reducedMotion={reduced} />
        )}

        <details className="mt-6 rounded-2xl border border-line bg-card p-4 text-sm text-ink">
          <summary className="cursor-pointer font-semibold">Prototype settings</summary>
          <label className="mt-3 flex min-h-[48px] items-center gap-3">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={forceReduced}
              onChange={(e) => { setForceReduced(e.target.checked); setSceneKey((k) => k + 1); }}
            />
            Reduced motion {systemReduced ? '(on for this device)' : ''}
          </label>
          <p className="mt-2 text-ink-muted">
            The scenes&apos; maths is checked by <code>src/lib/__tests__/livingFlow.test.ts</code> and{' '}
            <code>livingEquation.test.ts</code>: every line is true at x = 7 and has no other solution, and every
            working note equals the term it becomes.
          </p>
        </details>
      </div>
    </main>
  );
}
