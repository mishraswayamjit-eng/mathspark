import { describe, it, expect } from 'vitest';
import {
  SPARKY_FACE,
  SPARKY_FACES,
  SPARKY_MOODS,
  sparkyDetail,
  sparkyFace,
  sparkyOutlinePx,
} from '../sparkyMoods';

describe('Sparky mood to face', () => {
  it('keeps the four original mood names', () => {
    for (const m of ['happy', 'thinking', 'encouraging', 'celebrating']) {
      expect(SPARKY_MOODS).toContain(m);
    }
  });

  it('maps the original names onto the Notebook faces', () => {
    expect(sparkyFace('happy')).toBe('hello');
    expect(sparkyFace('thinking')).toBe('thinking');
    expect(sparkyFace('encouraging')).toBe('kind');
    expect(sparkyFace('celebrating')).toBe('cheering');
  });

  it('gives every mood a drawn face, and every face is reachable', () => {
    for (const m of SPARKY_MOODS) expect(SPARKY_FACES).toContain(SPARKY_FACE[m]);
    const used = new Set(Object.values(SPARKY_FACE));
    for (const f of SPARKY_FACES) expect(used.has(f)).toBe(true);
    expect(SPARKY_FACES.length).toBeGreaterThanOrEqual(6);
  });

  it('falls back to hello for an unknown or missing mood', () => {
    expect(sparkyFace('grumpy')).toBe('hello');
    expect(sparkyFace(undefined)).toBe('hello');
    expect(sparkyFace('toString')).toBe('hello');
  });
});

describe('Sparky detail and outline by size', () => {
  it('draws less at small sizes', () => {
    expect(sparkyDetail(24)).toBe('tiny');
    expect(sparkyDetail(39)).toBe('tiny');
    expect(sparkyDetail(40)).toBe('small');
    expect(sparkyDetail(63)).toBe('small');
    expect(sparkyDetail(64)).toBe('full');
    expect(sparkyDetail(160)).toBe('full');
    expect(sparkyDetail(Number.NaN)).toBe('tiny');
  });

  it('keeps the outline between 2.3px and 3px, growing with size', () => {
    expect(sparkyOutlinePx(28)).toBe(2.3);
    expect(sparkyOutlinePx(48)).toBe(2.3);
    expect(sparkyOutlinePx(84)).toBeCloseTo(2.65, 5);
    expect(sparkyOutlinePx(120)).toBe(3);
    expect(sparkyOutlinePx(400)).toBe(3);
  });
});
