import { LINES } from './lines';

/**
 * Every tutor reaction line exactly as it is spoken when it carries nothing
 * about one child: the ", {name}" is removed (as `tutorLine` does when the
 * name is not used) and any line still holding a placeholder ({n}, {c}, {t},
 * {topic}) is left out, because its words change from child to child.
 *
 * The server signs these so the voice can fetch them from the shared, cached
 * GET /api/voice/say (see src/lib/speech/voiceSign.ts). A line that says the
 * child's name is never in this list: it is spoken for that child alone.
 */
export function stockReactionLines(): string[] {
  const out: string[] = [];
  const seen: Record<string, boolean> = {};
  const pools = Object.keys(LINES) as Array<keyof typeof LINES>;
  for (let p = 0; p < pools.length; p++) {
    const pool = LINES[pools[p]];
    for (let i = 0; i < pool.length; i++) {
      const line = pool[i].split(', {name}').join('');
      if (line.indexOf('{') !== -1) continue;
      if (!seen[line]) {
        seen[line] = true;
        out.push(line);
      }
    }
  }
  return out;
}
