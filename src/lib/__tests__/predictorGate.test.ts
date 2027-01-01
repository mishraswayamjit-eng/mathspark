import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { GET } from '@/app/api/ipm-predictor/route';
import { PREDICTOR_OFF_MESSAGE } from '@/lib/pastPapers';

// The IPM predictor is built from past papers, so it sits behind PAST_PAPERS_ENABLED
// (owner decision, 1 Jan 2027; audit S4): page, link and API.

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('the IPM predictor and the "Past papers" switch', () => {
  it('on (the default): the API answers as today', async () => {
    const res = await GET(new Request('http://x/api/ipm-predictor?grade=4'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.prediction).toBeDefined();
  });

  it('off: the API refuses with a kind line (403) and sends no analysis', async () => {
    vi.stubEnv('PAST_PAPERS_ENABLED', 'off');
    for (const url of ['http://x/api/ipm-predictor', 'http://x/api/ipm-predictor?grade=4']) {
      const res = await GET(new Request(url));
      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.error).toBe(PREDICTOR_OFF_MESSAGE);
      expect(body.prediction).toBeUndefined();
      expect(body.grades).toBeUndefined();
    }
    expect(PREDICTOR_OFF_MESSAGE).not.toMatch(/\b(wrong|incorrect|fail\w*|error|past paper)/i);
  });

  it('the page is not found while the switch is off, and the Exam tips link is dropped', () => {
    const root = process.cwd();
    const layout = readFileSync(path.join(root, 'src', 'app', '(app)', 'exam-prep', 'predictor', 'layout.tsx'), 'utf8');
    expect(layout).toMatch(/if \(!isPastPapersEnabled\(\)\) notFound\(\);/);
    const tips = readFileSync(path.join(root, 'src', 'app', '(app)', 'practice', 'exam-tips', 'page.tsx'), 'utf8');
    expect(tips).toMatch(/pastPapersOn \? TIPS : TIPS\.filter\(\(t\) => t\.href !== PREDICTOR_HREF\)/);
    // No other screen links to the predictor (screens and components; developer stories aside).
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== 'dev' && e.name !== '__tests__') walk(full); continue; }
        if (!/\.tsx?$/.test(e.name)) continue;
        const text = readFileSync(full, 'utf8');
        if (text.includes('/exam-prep/predictor') && !full.includes(path.join('exam-prep', 'predictor')) && !full.endsWith(path.join('exam-tips', 'page.tsx'))) offenders.push(full);
      }
    };
    walk(path.join(root, 'src', 'app', '(app)'));
    walk(path.join(root, 'src', 'components'));
    expect(offenders).toEqual([]);
  });
});
