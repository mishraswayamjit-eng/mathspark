/**
 * Living Maths probe for authored questions, before they are written to the bank.
 *
 *   python -X utf8 scripts/authoring/build_g5_exam2.py --only gr5_angles --dump <dump.json>
 *   LM_PROBE=<dump.json> node "../../../node_modules/vitest/vitest.mjs" run \
 *     --config scripts/authoring/vitest.probe.config.mts
 *
 * For every dumped question it asks the registry exactly what the app would ask
 * (livingLessonWithChapter with Grade 5 open) and prints, per topic and per question type,
 * how many get a Living lesson and which board. With LM_PROBE_OUT=<file> it also writes the
 * per-question result as JSON. Reads only the dump; writes nothing in the repo; no model.
 */
import { readFileSync, writeFileSync } from 'fs';
import { describe, it } from 'vitest';
import { livingLessonWithChapter } from '@/lib/living/registry';
import type { TeachBeat } from '@/lib/teach/types';

interface Dumped {
  id: string; node: string; type: string; tpl: string; difficulty: string; keyed: string; beats: TeachBeat[];
}

describe('Living Maths probe', () => {
  it('reports what the boards serve', () => {
    const file = process.env.LM_PROBE;
    if (!file) return;
    const rows = JSON.parse(readFileSync(file, 'utf8')) as Dumped[];
    const result: Array<{ id: string; node: string; type: string; board: string | null }> = [];
    const byNode = new Map<string, { n: number; served: number; boards: Record<string, number> }>();
    const byType = new Map<string, { n: number; served: number; unserved: string[] }>();
    for (const r of rows) {
      let board: string | null = null;
      try {
        const found = livingLessonWithChapter(r.node, r.id, r.beats, r.keyed, [5]);
        board = found ? (found.lesson.scene.board ?? 'flow') : null;
      } catch (e) {
        board = null;
        // eslint-disable-next-line no-console
        console.log(`${r.id}: a board threw: ${(e as Error).message}`);
      }
      result.push({ id: r.id, node: r.node, type: r.type, board });
      const n = byNode.get(r.node) ?? { n: 0, served: 0, boards: {} };
      n.n += 1;
      if (board) { n.served += 1; n.boards[board] = (n.boards[board] ?? 0) + 1; }
      byNode.set(r.node, n);
      const key = `${r.node} ${r.type} (${r.difficulty})`;
      const t = byType.get(key) ?? { n: 0, served: 0, unserved: [] };
      t.n += 1;
      if (board) t.served += 1; else t.unserved.push(r.id);
      byType.set(key, t);
    }
    const lines: string[] = [];
    byNode.forEach((v, k) => lines.push(`${k}: ${v.served}/${v.n} served ${JSON.stringify(v.boards)}`));
    byType.forEach((v, k) => lines.push(`  ${k}: ${v.served}/${v.n}${v.unserved.length ? ' unserved ' + v.unserved.join(' ') : ''}`));
    // eslint-disable-next-line no-console
    console.log(lines.join('\n'));
    if (process.env.LM_PROBE_OUT) writeFileSync(process.env.LM_PROBE_OUT, JSON.stringify(result, null, 1));
  });
});
