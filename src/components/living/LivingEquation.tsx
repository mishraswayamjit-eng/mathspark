'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { signShown } from '@/lib/living/equation';
import type { Token } from '@/lib/living/types';

/**
 * One line of maths that moves instead of being rewritten.
 *
 * Every token has a stable id. When the tokens change, the line is laid out in
 * its new form, each token is measured, and then (the FLIP technique) every
 * token is put back where it was and animated to where it now is:
 *   - a token that stayed glides to its new place, and resizes if the line was
 *     rescaled to fit the screen (this is also the "camera");
 *   - a token whose sign changes jumps over the line and its sign turns over;
 *   - a new token is born from the tokens it came from (12x out of 4 and 3x);
 *   - a token that went away flies into the token it became, or dissolves.
 * Only transform and opacity are animated, so it stays smooth on budget phones.
 * With reduced motion the same changes happen as quick cross-fades.
 */

/** How long a step's move takes, in milliseconds. The player waits at least this long. */
export const MORPH_MS = 1300;
const BASE_PX = 46;
const MIN_PX = 17;
const LINE_HEIGHT = 1.25;
const ACCENT = 'var(--color-action)';
const GOOD = 'var(--color-success)';

export interface MorphLinks {
  from?: Record<string, string[]>;
  into?: Record<string, string>;
  flips?: string[];
}

interface Box { x: number; y: number; w: number; h: number }
interface Snap { box: Box; html: string; fontPx: number }

interface Props {
  tokens: Token[];
  /** Changes every time a new step is shown; the move runs when it changes. */
  stepKey: number;
  /** How this step's tokens relate to the last step's. Null: just appear (first show, going back). */
  links: MorphLinks | null;
  focus?: string[];
  arc?: { from: string; to: string[] } | null;
  ring?: boolean;
  reducedMotion: boolean;
}

/** Variable letters in italics, the way maths is printed. */
function body(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let digits = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (/[a-z]/.test(ch)) {
      if (digits) { parts.push(digits); digits = ''; }
      parts.push(<i key={i} className="font-serif pr-[0.04em]">{ch}</i>);
    } else {
      digits += ch;
    }
  }
  if (digits) parts.push(digits);
  return parts;
}

function boxOf(el: Element, stage: DOMRect): Box {
  const r = el.getBoundingClientRect();
  return { x: r.left - stage.left, y: r.top - stage.top, w: r.width, h: r.height };
}

const centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

export default function LivingEquation({ tokens, stepKey, links, focus, arc, ring, reducedMotion }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const snapRef = useRef<Map<string, Snap>>(new Map());
  const linksRef = useRef<MorphLinks | null>(links);
  linksRef.current = links;
  const focusRef = useRef<string[] | undefined>(focus);
  focusRef.current = focus;

  // ── The move ──────────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const row = rowRef.current;
    const ghosts = ghostRef.current;
    if (!stage || !row || !ghosts) return;

    // Fit the line to the screen: the font shrinks for long lines and grows back for short ones.
    row.style.fontSize = BASE_PX + 'px';
    const avail = Math.max(120, stage.clientWidth - 12);
    const fontPx = Math.max(MIN_PX, Math.min(BASE_PX, (BASE_PX * avail) / Math.max(1, row.scrollWidth)));
    row.style.fontSize = fontPx + 'px';

    const stageBox = stage.getBoundingClientRect();
    const els = new Map<string, HTMLElement>();
    row.querySelectorAll<HTMLElement>('[data-tok]').forEach((el) => {
      if (el.dataset.tok) els.set(el.dataset.tok, el);
    });
    const boxes = new Map<string, Box>();
    const next = new Map<string, Snap>();
    els.forEach((el, id) => {
      const box = boxOf(el, stageBox);
      boxes.set(id, box);
      next.set(id, { box, html: el.outerHTML, fontPx });
    });

    const prev = snapRef.current;
    snapRef.current = next;
    const l = linksRef.current;
    const dur = MORPH_MS / 1000;

    const ctx = gsap.context(() => {
      if (!l || prev.size === 0) return;
      const from = l.from ?? {};
      const into = l.into ?? {};
      const flips = new Set(l.flips ?? []);

      // Tokens that went away: a copy of each is left where it was, then sent off.
      prev.forEach((old, id) => {
        if (boxes.has(id)) return;
        const ghost = document.createElement('div');
        ghost.innerHTML = old.html;
        ghost.setAttribute('aria-hidden', 'true');
        Object.assign(ghost.style, {
          position: 'absolute', left: old.box.x + 'px', top: old.box.y + 'px',
          fontSize: old.fontPx + 'px', lineHeight: String(LINE_HEIGHT), whiteSpace: 'nowrap',
          display: 'flex', alignItems: 'center', height: old.box.h + 'px',
        });
        ghosts.appendChild(ghost);
        const target = into[id] ? boxes.get(into[id]) : undefined;
        if (reducedMotion || !target) {
          gsap.to(ghost, { opacity: 0, scale: 0.8, duration: dur * 0.4, ease: 'power1.out' });
        } else {
          const a = centre(old.box);
          const b = centre(target);
          gsap.to(ghost, {
            x: b.x - a.x, y: b.y - a.y, scale: 0.65, opacity: 0,
            duration: dur * 0.6, ease: 'power2.inOut', transformOrigin: '50% 50%',
          });
        }
      });

      boxes.forEach((box, id) => {
        const el = els.get(id);
        if (!el) return;
        const old = prev.get(id);

        if (old) {
          const dx = old.box.x - box.x;
          const dy = old.box.y - box.y;
          const s = old.box.h / box.h;
          const moved = Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || Math.abs(s - 1) > 0.01;
          if (reducedMotion) {
            if (moved) gsap.fromTo(el, { opacity: 0.2 }, { opacity: 1, duration: 0.25 });
            return;
          }
          if (flips.has(id)) {
            // Over the equals sign: an arc through the air, and the sign turns over halfway.
            const lift = box.h * 1.15;
            gsap.set(el, { x: dx, y: dy, scale: s, transformOrigin: '0 0' });
            gsap.to(el, {
              keyframes: { x: [dx, dx * 0.5, 0], y: [dy, dy - lift, 0], scale: [s, s * 1.15, 1], easeEach: 'sine.inOut' },
              duration: dur * 0.95, ease: 'power1.inOut',
            });
            const sign = el.querySelector<HTMLElement>('[data-sign]');
            if (sign) {
              const settled = getComputedStyle(sign).color;
              gsap.fromTo(sign,
                { rotationX: 90, color: ACCENT },
                { rotationX: 0, color: settled, duration: dur * 0.45, delay: dur * 0.45, ease: 'back.out(2)' });
            }
          } else if (moved) {
            gsap.fromTo(el,
              { x: dx, y: dy, scale: s, transformOrigin: '0 0' },
              { x: 0, y: 0, scale: 1, duration: dur * 0.75, ease: 'power3.inOut' });
          }
          return;
        }

        // A new token: born from the tokens it came from, or simply appears.
        const sources = (from[id] ?? []).map((s) => prev.get(s)?.box).filter((b): b is Box => b !== undefined);
        if (reducedMotion || sources.length === 0) {
          gsap.fromTo(el,
            { opacity: 0, y: reducedMotion ? 0 : box.h * 0.3 },
            { opacity: 1, y: 0, duration: dur * 0.45, delay: reducedMotion ? 0 : dur * 0.3, ease: 'power2.out' });
          return;
        }
        let cx = 0;
        let cy = 0;
        for (const b of sources) { cx += b.x + b.w / 2; cy += b.y + b.h / 2; }
        cx /= sources.length;
        cy /= sources.length;
        const c = centre(box);
        gsap.fromTo(el,
          { x: cx - c.x, y: cy - c.y, scale: 0.45, opacity: 0, transformOrigin: '50% 50%' },
          { x: 0, y: 0, scale: 1, opacity: 1, duration: dur * 0.7, delay: dur * 0.22, ease: 'back.out(1.5)' });
      });
    }, stage);

    // Sparky's pointer: glides to just under what is being talked about.
    const pointer = pointerRef.current;
    const lit = (focusRef.current ?? []).map((id) => boxes.get(id)).filter((b): b is Box => b !== undefined);
    const pointerTween = pointer
      ? lit.length === 0
        ? gsap.to(pointer, { opacity: 0, duration: 0.3 })
        : (() => {
            const left = Math.min(...lit.map((b) => b.x));
            const right = Math.max(...lit.map((b) => b.x + b.w));
            const bottom = Math.max(...lit.map((b) => b.y + b.h));
            return gsap.to(pointer, {
              x: (left + right) / 2 - 9, y: bottom + 8, opacity: 1,
              duration: reducedMotion ? 0 : 0.6, delay: reducedMotion ? 0 : dur * 0.55, ease: 'power2.inOut',
            });
          })()
      : null;

    return () => {
      ctx.revert();
      pointerTween?.kill();
      ghosts.innerHTML = '';
    };
    // Runs once per step, after that step's tokens are in the DOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey]);

  // ── The arc over the line ("the 4 multiplies everything in the bracket") ──
  useLayoutEffect(() => {
    const svg = svgRef.current;
    const stage = stageRef.current;
    const row = rowRef.current;
    if (!svg || !stage || !row || !arc) return;
    const stageBox = stage.getBoundingClientRect();
    const find = (id: string) => row.querySelector(`[data-tok="${id}"]`);
    const src = find(arc.from);
    if (!src) return;
    const a = boxOf(src, stageBox);
    const paths: SVGPathElement[] = [];
    arc.to.forEach((id, i) => {
      const el = find(id);
      if (!el) return;
      const b = boxOf(el, stageBox);
      const x1 = a.x + a.w / 2;
      const x2 = b.x + b.w / 2;
      const y = Math.min(a.y, b.y) + a.h * 0.12;
      const lift = a.h * (0.55 + i * 0.25);
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', `M ${x1} ${y} Q ${(x1 + x2) / 2} ${y - lift * 1.6} ${x2} ${y}`);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', ACCENT);
      p.setAttribute('stroke-width', '3');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('pathLength', '1');
      p.style.strokeDasharray = '1';
      svg.appendChild(p);
      paths.push(p);
    });
    const tl = gsap.timeline();
    paths.forEach((p, i) => {
      tl.fromTo(p, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: reducedMotion ? 0 : 0.45, ease: 'power2.out' }, i * 0.3);
    });
    return () => {
      tl.kill();
      paths.forEach((p) => p.remove());
    };
  }, [arc, reducedMotion, stepKey]);

  // ── The ring round the answer ─────────────────────────────────────────────
  useLayoutEffect(() => {
    const svg = svgRef.current;
    const stage = stageRef.current;
    const row = rowRef.current;
    if (!svg || !stage || !row || !ring) return;
    const box = boxOf(row, stage.getBoundingClientRect());
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    e.setAttribute('cx', String(box.x + box.w / 2));
    e.setAttribute('cy', String(box.y + box.h / 2));
    e.setAttribute('rx', String(box.w / 2 + 22));
    e.setAttribute('ry', String(box.h / 2 + 12));
    e.setAttribute('fill', 'none');
    e.setAttribute('stroke', GOOD);
    e.setAttribute('stroke-width', '4');
    e.setAttribute('pathLength', '1');
    e.style.strokeDasharray = '1';
    svg.appendChild(e);
    const tween = gsap.fromTo(e, { strokeDashoffset: 1 }, {
      strokeDashoffset: 0, duration: reducedMotion ? 0 : 0.9, delay: reducedMotion ? 0 : (MORPH_MS / 1000) * 0.8, ease: 'power2.inOut',
    });
    return () => {
      tween.kill();
      e.remove();
    };
  }, [ring, reducedMotion, stepKey]);

  const dimOthers = (focus ?? []).length > 0;

  return (
    <div ref={stageRef} className="relative w-full min-h-[9rem] flex items-center justify-center overflow-x-clip pt-14 pb-10">
      <div
        ref={rowRef}
        className="relative inline-flex items-center whitespace-nowrap font-display text-ink"
        style={{ lineHeight: LINE_HEIGHT }}
        aria-label={tokens.map((t) => (t.kind === 'term' ? t.sign + t.body : t.kind === 'frac' ? t.num + '/' + t.den : t.kind === 'equals' ? '=' : t.kind === 'open' ? '(' : ')')).join(' ')}
      >
        {tokens.map((t, i) => {
          const prev = i > 0 ? tokens[i - 1] : undefined;
          const lit = focus?.includes(t.id) ?? false;
          // What is being talked about lights up at once; everything else dims a moment later,
          // once the move has had time to land.
          const inner = `inline-flex items-center transition-[opacity,color] ${
            lit ? 'duration-300 delay-0 opacity-100' : `duration-500 delay-700 ${dimOthers ? 'opacity-30' : 'opacity-100'}`
          }`;
          const style = lit ? { color: ACCENT } : undefined;
          if (t.kind === 'term' || t.kind === 'frac') {
            const shown = signShown(prev, t.sign);
            const ch = shown.trim();
            return (
              <span key={t.id} data-tok={t.id} className="inline-flex items-center">
                <span className={inner} style={style}>
                  {ch && (
                    <span data-sign className={`inline-block ${shown.startsWith(' ') ? 'mx-[0.22em]' : 'mr-[0.05em]'}`}>{ch}</span>
                  )}
                  {t.kind === 'term' ? (
                    <span>{body(t.body)}</span>
                  ) : (
                    <span className="inline-flex flex-col items-center text-[0.82em] leading-none">
                      <span className="px-[0.2em] pb-[0.08em]">{body(t.num)}</span>
                      <span className="block w-full h-[0.075em] bg-current rounded-full" />
                      <span className="px-[0.2em] pt-[0.1em]">{body(t.den)}</span>
                    </span>
                  )}
                </span>
              </span>
            );
          }
          const mark = t.kind === 'open' ? '(' : t.kind === 'close' ? ')' : '=';
          return (
            <span key={t.id} data-tok={t.id} className="inline-flex items-center">
              <span className={`${inner} ${t.kind === 'equals' ? 'mx-[0.35em]' : ''}`}>{mark}</span>
            </span>
          );
        })}
      </div>
      <div ref={ghostRef} className="pointer-events-none absolute inset-0 font-display text-ink" />
      <svg ref={svgRef} className="pointer-events-none absolute inset-0 w-full h-full overflow-visible" aria-hidden="true" />
      <div
        ref={pointerRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-[18px] w-[18px] rounded-full opacity-0"
        style={{ background: ACCENT, boxShadow: '0 0 0 6px color-mix(in srgb, var(--color-action) 22%, transparent)' }}
      />
    </div>
  );
}
