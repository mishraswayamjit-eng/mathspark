'use client';

import { useEffect, useState } from 'react';
import LivingScene from '@/components/living/LivingScene';
import { REFERENCE_EQUATION } from '@/lib/living/scenes/referenceEquation';

/**
 * Living Maths prototype (Phase 0): the owner's reference equation as a scene
 * where the maths moves instead of being rewritten. See design/living-maths/.
 * Developer page only: closed in production unless unlocked. Nothing here is
 * shown to children, graded or saved.
 */
export default function LivingPrototypePage() {
  const [systemReduced, setSystemReduced] = useState(false);
  const [forceReduced, setForceReduced] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);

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
          <h1 className="font-display text-xl">{REFERENCE_EQUATION.title}</h1>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-4">
        <LivingScene key={sceneKey + (reduced ? '-r' : '')} scene={REFERENCE_EQUATION} reducedMotion={reduced} />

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
            The scene&apos;s maths is checked by <code>src/lib/__tests__/livingEquation.test.ts</code>: every line is
            true at x = 7 and has no other solution.
          </p>
        </details>
      </div>
    </main>
  );
}
