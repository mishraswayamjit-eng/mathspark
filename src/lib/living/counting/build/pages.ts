/**
 * Page bands: how many digits are printed to number the pages of a book. The pages are cut
 * into bands by how many digits they use (1 to 9, 10 to 99, 100 to P), each band shown with
 * one sample page number drawn as digit boxes; each band gets "pages × digits"; the band
 * totals are added and ringed; the check adds the pages back up to P.
 *
 * The total is compared with a walk over every page (enumerate.ts pageDigits). Nothing here
 * grades a child.
 */

import { pageDigits } from '../enumerate';
import { tokenKey, type CountAsk, type CountFrame, type CountLine, type CountRow, type CountScene, type PageBand, type PagesDef } from '../types';
import { binary, refuse, rotated, row, tok } from '../words';

export interface PagesInput {
  id: string;
  shape: 'pages';
  pages: number;
}

export function bandsFor(P: number): PageBand[] {
  const bands: PageBand[] = [];
  const add = (id: string, lo: number, hi: number, digits: 1 | 2 | 3, sample: number) => {
    const pages = hi - lo + 1;
    bands.push({ id, lo, hi, digits, pages, total: pages * digits, sample });
  };
  add('b1', 1, Math.min(9, P), 1, Math.min(7, P));
  if (P >= 10) add('b2', 10, Math.min(99, P), 2, Math.min(42, P));
  if (P >= 100) add('b3', 100, P, 3, P);
  return bands;
}

export function buildPages(input: PagesInput): CountScene {
  const P = input.pages;
  if (!Number.isInteger(P) || P < 10 || P > 999) refuse('a book of 10 to 999 pages');
  const bands = bandsFor(P);
  const total = bands.reduce((t, b) => t + b.total, 0);
  if (total !== pageDigits(P)) refuse('the bands do not add to the walk');
  const def: PagesDef = { pages: P, bands, total };
  const id = input.id;
  const [b1, b2, b3] = bands;

  const rows: CountRow[] = [];
  const lines: CountLine[] = [];
  const add = (r: CountRow) => { rows.push(r); return r.id; };

  lines.push({
    kind: 'setup',
    frames: [{ say: `We count the digits printed, not the pages. Let's sort the ${P} pages by how many digits they use.`, show: ['tower'] }],
  });

  const frames: CountFrame[] = [];
  const r1 = rotated(id, 'band1', 'pages 1 to 9', ['pages 1 to 10', 'pages 0 to 9'])!;
  const ask1: CountAsk = {
    prompt: 'Which pages use just one digit?',
    choices: r1.choices,
    answer: r1.answer,
    ifNot: 'Page 10 already needs two digits, a 1 and a 0. And there is no page 0. So the one-digit pages are 1 to 9.',
    lopsided: { [r1.choices.indexOf('pages 1 to 10')]: { kind: 'bandEdge', page: 10, band: 'b1' } },
  };
  const b1Row = add(row('b1', 'band', binary(b1.pages, '×', 1, b1.total)));
  frames.push({
    say: 'Pages 1 to 9: 9 pages, one digit each. 9 digits.',
    show: ['band:b1'],
    rows: [b1Row],
    from: { [tokenKey(b1Row, 'a')]: ['band:b1:pages'], [tokenKey(b1Row, 'b')]: ['band:b1:digits'] },
    ask: ask1,
  });
  const p2Row = add(row('p2', 'pages', binary(b2.hi, '−', b1.hi, b2.pages)));
  const b2Row = add(row('b2', 'band', binary(b2.pages, '×', 2, b2.total), true));
  const r2 = rotated(id, 'band2', String(b2.pages), [String(b2.pages - 1), String(b2.hi)]);
  if (!r2) refuse('the band choices are not distinct');
  frames.push({
    say: `Pages 10 to ${b2.hi} come next. ${b2.hi} take away 9 is ${b2.pages} pages.`,
    show: ['band:b2'],
    rows: [p2Row],
    from: { [tokenKey(p2Row, 'a')]: ['band:b2:hi'], [tokenKey(p2Row, 'b')]: ['band:b1:hi'] },
    ask: {
      prompt: `How many pages are there from 10 to ${b2.hi}?`,
      choices: r2.choices,
      answer: r2.answer,
      ifNot: `Take away the 9 pages before page 10, not 10 of them: ${b2.hi} take away 9 leaves ${b2.pages}.`,
      lopsided: { [r2.choices.indexOf(String(b2.pages - 1))]: { kind: 'bandEdge', page: 10, band: 'b2' } },
    },
  });
  frames.push({
    say: `Two digits each: ${b2.total} digits.`,
    rows: [b2Row],
    from: { [tokenKey(b2Row, 'a')]: [tokenKey(p2Row, 'v')], [tokenKey(b2Row, 'b')]: ['band:b2:digits'] },
  });
  let p3Row = '';
  let b3Row = '';
  if (b3) {
    p3Row = add(row('p3', 'pages', binary(b3.hi, '−', b2.hi, b3.pages)));
    b3Row = add(row('b3', 'band', binary(b3.pages, '×', 3, b3.total), true));
    frames.push({
      say: b3.pages === 1
        ? `Page 100 is the only page with three digits. 100 take away 99 is 1 page.`
        : `Pages 100 to ${P} use three digits. ${P} take away 99 is ${b3.pages} pages.`,
      show: ['band:b3'],
      rows: [p3Row],
      from: { [tokenKey(p3Row, 'a')]: ['band:b3:hi'], [tokenKey(p3Row, 'b')]: ['band:b2:hi'] },
    });
    frames.push({
      say: `${b3.pages} times 3 is ${b3.total} digits.`,
      rows: [b3Row],
      from: { [tokenKey(b3Row, 'a')]: [tokenKey(p3Row, 'v')], [tokenKey(b3Row, 'b')]: ['band:b3:digits'] },
    });
  }
  lines.push({ kind: 'band', frames });

  const sumToks = [tok('t0', b1.total, 'num'), tok('p0', '+', 'op'), tok('t1', b2.total, 'num')];
  if (b3) sumToks.push(tok('p1', '+', 'op'), tok('t2', b3.total, 'num'));
  sumToks.push(tok('eq', '=', 'op'), tok('v', total, 'num'));
  const sumRow = add(row('sum', 'sum', sumToks));
  const sumFrom: Record<string, string[]> = { [tokenKey(sumRow, 't0')]: [tokenKey(b1Row, 'v')], [tokenKey(sumRow, 't1')]: [tokenKey(b2Row, 'v')] };
  if (b3) sumFrom[tokenKey(sumRow, 't2')] = [tokenKey(b3Row, 'v')];
  lines.push({
    kind: 'add',
    frames: [{
      say: `Add the bands: ${b1.total} plus ${b2.total}${b3 ? ` plus ${b3.total}` : ''} is ${total}.`,
      rows: [sumRow],
      from: sumFrom,
      ringRow: sumRow,
    }],
  });
  lines.push({ kind: 'answer', frames: [{ say: `So ${total} digits number all ${P} pages.` }] });

  const chkToks = [tok('q0', b1.pages, 'num'), tok('p0', '+', 'op'), tok('q1', b2.pages, 'num')];
  if (b3) chkToks.push(tok('p1', '+', 'op'), tok('q2', b3.pages, 'num'));
  chkToks.push(tok('eq', '=', 'op'), tok('v', P, 'num'));
  const chkRow = add(row('pagecheck', 'pagecheck', chkToks));
  const chkFrom: Record<string, string[]> = { [tokenKey(chkRow, 'q0')]: [tokenKey(b1Row, 'a')], [tokenKey(chkRow, 'q1')]: [tokenKey(p2Row, 'v')] };
  if (b3) chkFrom[tokenKey(chkRow, 'q2')] = [tokenKey(p3Row, 'v')];
  lines.push({
    kind: 'check',
    frames: [{
      say: `Check that every page was counted once: ${b1.pages} plus ${b2.pages}${b3 ? ` plus ${b3.pages}` : ''} is ${P}.`,
      rows: [chkRow],
      from: chkFrom,
      tick: chkRow,
    }],
  });

  return { board: 'counting', id, title: `Digits to number ${P} pages`, shape: 'pages', pages: def, rows, answer: total, lines };
}
