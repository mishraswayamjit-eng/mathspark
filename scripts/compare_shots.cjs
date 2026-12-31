#!/usr/bin/env node
/*
 * Compare two folders of screenshots (from scripts/shoot_looks.cjs) pixel by pixel.
 * Run by hand; not run in CI.
 *
 *   node scripts/compare_shots.cjs <dirA> <dirB> [--diff <dir>] [--tolerance N] [--no-fail]
 *
 * Prints, for every PNG name in either folder: the number of pixels that differ, SIZE when the
 * two images differ in size (a page grew or shrank), or MISSING. Then "files differing: N".
 *   --diff DIR      also write <name> for each differing pair: B dimmed, changed pixels in red
 *   --tolerance N   a pixel counts as different only if a channel differs by more than N (default 0)
 *   --no-fail       exit 0 even when files differ (default: exit 1, so gates can use it)
 *
 * Decoding is done by the system Edge through Playwright (no image package needed).
 * A non-zero count on a page also differs between two runs of the same code is noise, not a
 * change: shoot the base twice to learn which pages those are.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const argv = process.argv.slice(2);
const pos = [];
const opt = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) opt[k] = true;
    else { opt[k] = v; i++; }
  } else pos.push(argv[i]);
}
if (pos.length !== 2) {
  console.log('Usage: node scripts/compare_shots.cjs <dirA> <dirB> [--diff <dir>] [--tolerance N] [--no-fail]');
  process.exit(2);
}
const [A, B] = pos.map((p) => path.resolve(p));
const DIFF = opt.diff ? path.resolve(String(opt.diff)) : null;
const TOL = Number(opt.tolerance || 0);

function loadPlaywright() {
  try {
    return require('playwright');
  } catch {
    return require(path.resolve(__dirname, '..', '..', '..', '..', 'node_modules', 'playwright'));
  }
}

/** In the page: decode two PNGs, count differing pixels, optionally draw a diff image. */
async function compareInPage({ a, b, tol, wantDiff }) {
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('decode failed')); i.src = src; });
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  if (ia.naturalWidth !== ib.naturalWidth || ia.naturalHeight !== ib.naturalHeight) {
    return { size: [ia.naturalWidth, ia.naturalHeight, ib.naturalWidth, ib.naturalHeight] };
  }
  const w = ia.naturalWidth;
  const h = ia.naturalHeight;
  const pixels = (img) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, w, h);
  };
  const da = pixels(ia).data;
  const imgB = pixels(ib);
  const db = imgB.data;
  let count = 0;
  const out = wantDiff ? new Uint8ClampedArray(db.length) : null;
  for (let i = 0; i < da.length; i += 4) {
    const diff = Math.abs(da[i] - db[i]) > tol || Math.abs(da[i + 1] - db[i + 1]) > tol || Math.abs(da[i + 2] - db[i + 2]) > tol || Math.abs(da[i + 3] - db[i + 3]) > tol;
    if (diff) count++;
    if (out) {
      if (diff) { out[i] = 255; out[i + 1] = 0; out[i + 2] = 0; out[i + 3] = 255; }
      else { out[i] = 255 - (255 - db[i]) * 0.25; out[i + 1] = 255 - (255 - db[i + 1]) * 0.25; out[i + 2] = 255 - (255 - db[i + 2]) * 0.25; out[i + 3] = 255; }
    }
  }
  let diffUrl = null;
  if (out && count > 0) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
    diffUrl = c.toDataURL('image/png');
  }
  return { count, diffUrl };
}

(async () => {
  const pngs = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((n) => n.toLowerCase().endsWith('.png')) : []);
  const names = Array.from(new Set([...pngs(A), ...pngs(B)])).sort();
  if (names.length === 0) {
    console.log('No PNG files in either folder.');
    process.exit(2);
  }
  if (DIFF) fs.mkdirSync(DIFF, { recursive: true });
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ channel: 'msedge', args: ['--mute-audio'] });
  const page = await browser.newPage();
  await page.setContent('<!doctype html><title>compare</title>');
  let differing = 0;
  let same = 0;
  const width = Math.max(...names.map((n) => n.length));
  for (const n of names) {
    const pa = path.join(A, n);
    const pb = path.join(B, n);
    if (!fs.existsSync(pa) || !fs.existsSync(pb)) {
      console.log(`${n.padEnd(width)}  MISSING in ${fs.existsSync(pa) ? 'B' : 'A'}`);
      differing++;
      continue;
    }
    const url = (p) => 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
    const r = await page.evaluate(compareInPage, { a: url(pa), b: url(pb), tol: TOL, wantDiff: !!DIFF });
    if (r.size) {
      console.log(`${n.padEnd(width)}  SIZE ${r.size[0]}x${r.size[1]} vs ${r.size[2]}x${r.size[3]}`);
      differing++;
      continue;
    }
    console.log(`${n.padEnd(width)}  ${r.count}`);
    if (r.count > 0) {
      differing++;
      if (DIFF && r.diffUrl) fs.writeFileSync(path.join(DIFF, n), Buffer.from(r.diffUrl.split(',')[1], 'base64'));
    } else same++;
  }
  await browser.close();
  console.log(`files differing: ${differing} of ${names.length} (identical: ${same})`);
  process.exit(differing && !opt['no-fail'] ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
