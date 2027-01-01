import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// A route handler is server code. Importing a file that pulls in a React hook
// (directly, or through one more `@/lib` file) passes the typecheck and the unit
// tests but breaks `next build`. This reads the routes' imports two levels deep.

const SRC = path.join(process.cwd(), 'src');
const HOOK = /import\s*\{[^}]*\buse(SyncExternalStore|State|Effect|Ref|Memo|Callback|Context|Reducer|LayoutEffect)\b[^}]*\}\s*from\s*'react'/;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name === 'route.ts') out.push(full);
  }
  return out;
}

/** The `@/…` and relative value imports of a file (type-only imports are erased, so skipped). */
const TEXT = new Map<string, string>();
function read(file: string): string {
  let text = TEXT.get(file);
  if (text === undefined) { text = fs.readFileSync(file, 'utf8'); TEXT.set(file, text); }
  return text;
}

const IMPORTS = new Map<string, string[]>();
function valueImports(file: string): string[] {
  const known = IMPORTS.get(file);
  if (known) return known;
  const text = read(file);
  const found: string[] = [];
  const re = /^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const spec = m[1];
    const base = spec.startsWith('@/') ? path.join(SRC, spec.slice(2)) : spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : null;
    if (!base) continue;
    for (const candidate of [`${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
      if (fs.existsSync(candidate)) { found.push(candidate); break; }
    }
  }
  IMPORTS.set(file, found);
  return found;
}

describe('API routes never import client-only code', () => {
  it('no route imports (directly or one file away) a module that uses a React hook', () => {
    const offenders: string[] = [];
    for (const route of walk(path.join(SRC, 'app', 'api'))) {
      for (const first of valueImports(route)) {
        const chain = [first, ...valueImports(first)];
        for (const file of chain) {
          if (HOOK.test(read(file))) {
            offenders.push(`${path.relative(SRC, route)} -> ${path.relative(SRC, file)}`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  }, 60_000);
});
