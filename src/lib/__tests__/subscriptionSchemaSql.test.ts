import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

// The schema change for subscriptions (design/subscription-schema.sql, made by
// `prisma migrate diff` from the schema before Release 4 to prisma/schema.prisma)
// must be additive: the production build runs `prisma db push` without
// `--accept-data-loss`, and no child's data may be changed or lost. So the file
// may only add columns (nullable or with a default), tables, indexes and
// constraints.

const ROOT = path.resolve(__dirname, '../../..');
const SQL = fs.readFileSync(path.join(ROOT, 'design/subscription-schema.sql'), 'utf8');
const SCHEMA = fs.readFileSync(path.join(ROOT, 'prisma/schema.prisma'), 'utf8');

/** The SQL statements, comments removed. */
function statements(sql: string): string[] {
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

describe('design/subscription-schema.sql is additive', () => {
  const list = statements(SQL);

  it('has statements', () => {
    expect(list.length).toBeGreaterThan(0);
  });

  it('never drops, renames, truncates, deletes or changes a column type', () => {
    for (const s of list) {
      expect(s).not.toMatch(/\bDROP\b/i);
      expect(s).not.toMatch(/\bRENAME\b/i);
      expect(s).not.toMatch(/\bTRUNCATE\b/i);
      expect(s).not.toMatch(/\bDELETE\b\s+FROM/i);
      expect(s).not.toMatch(/\bUPDATE\b\s+"/i);
      expect(s).not.toMatch(/ALTER\s+COLUMN/i);
      expect(s).not.toMatch(/SET\s+DATA\s+TYPE|\bTYPE\s+\w+(\(\d+\))?\s+USING\b/i);
    }
  });

  it('only creates tables and indexes, adds columns and adds constraints', () => {
    for (const s of list) {
      const ok =
        /^CREATE TABLE "\w+" \(/.test(s) ||
        /^CREATE (UNIQUE )?INDEX "\w+" ON "\w+"/.test(s) ||
        /^ALTER TABLE "\w+" ADD CONSTRAINT /.test(s) ||
        /^ALTER TABLE "\w+" ADD COLUMN /.test(s);
      expect(ok, s).toBe(true);
    }
  });

  it('every added column on an existing table is nullable or has a default', () => {
    for (const s of list.filter((x) => /^ALTER TABLE "\w+" ADD COLUMN /.test(x))) {
      const columns = s.replace(/^ALTER TABLE "\w+" /, '').split(/,\s*ADD COLUMN /);
      for (const c of columns) {
        const notNull = /NOT NULL/i.test(c);
        expect(!notNull || /DEFAULT/i.test(c), c).toBe(true);
      }
    }
  });

  it('adds only the approved tables and columns (design section 8)', () => {
    const created = list.filter((s) => s.startsWith('CREATE TABLE')).map((s) => /^CREATE TABLE "(\w+)"/.exec(s)![1]).sort();
    expect(created).toEqual(['FamilySubscription', 'Payment', 'PaymentEvent', 'TrialGrant']);
    const altered = list
      .filter((s) => /ADD COLUMN/.test(s))
      .flatMap((s) => {
        const table = /^ALTER TABLE "(\w+)"/.exec(s)![1];
        return Array.from(s.matchAll(/ADD COLUMN "(\w+)"/g)).map((m) => `${table}.${m[1]}`);
      })
      .sort();
    expect(altered).toEqual([
      'Parent.billingState',
      'Student.planPausedAt',
      'UsageLog.coachLooks',
      'UsageLog.helpUses',
      'UsageLog.listenTurns',
      'UsageLog.voiceChars',
    ]);
  });

  it('matches prisma/schema.prisma (every new model and column is in the schema)', () => {
    for (const model of ['FamilySubscription', 'Payment', 'PaymentEvent', 'TrialGrant']) {
      expect(SCHEMA).toMatch(new RegExp(`^model ${model} \\{`, 'm'));
    }
    for (const field of ['billingState', 'planPausedAt', 'coachLooks', 'voiceChars', 'listenTurns', 'helpUses']) {
      expect(SCHEMA).toMatch(new RegExp(`^\\s+${field}\\s`, 'm'));
    }
  });
});
