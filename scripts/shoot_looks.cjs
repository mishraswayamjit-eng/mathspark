#!/usr/bin/env node
/*
 * Shoot the parts gallery and the story pages in every look, for look gates and
 * before/after comparisons. Run by hand against a running dev server; not run in CI.
 *
 *   npx next dev -p 3206                                   (in another terminal)
 *   node scripts/shoot_looks.cjs --port 3206 --out <dir>
 *   node scripts/compare_shots.cjs <dirA> <dirB>          (pixel counts per file)
 *
 * Options:
 *   --port N            dev server port (default 3000), or --base http://host:port
 *   --out DIR           where the PNGs go (created; required)
 *   --looks a,b         looks to shoot (default notebook,world)
 *   --widths a,b        viewport widths (default 390,1440; the gates also use 820)
 *   --only REGEX        only pages whose path matches, e.g. --only "ui|shell"
 *   --pages a,b         exact page paths instead of the default list, e.g. /dev/ui,/dev/home-story
 *   --height N          viewport height (default 900); screenshots are full page
 *   --settle MS         wait after setting the look (default 600)
 *
 * Pages: /dev/ui, /dev/shell, /dev/sparky and every /dev/*-story page (found on disk, so a new
 * story page is picked up). They need no database. File names: <look>-<page>-<width>.png, e.g.
 * world-dev_ui-390.png, so two runs compare by name. shots.json lists every shot with its
 * console errors.
 *
 * Making runs repeatable (two runs of the same code should compare at 0):
 *   - system Edge, GPU raster off (software raster is stable), 1x pixels, reduced motion,
 *     a fixed clock (2026-12-30 10:00 India time), fonts awaited before and after the look is set;
 *   - every /api request is blocked (story pages use none; a page that tries gets an error, not data);
 *   - no sound: the browser is muted, speechSynthesis is replaced by a silent stub, media play() is a no-op.
 *
 * The look: Notebook is shot as served (with no look cookie, or LOOK_CHOOSER=off, that is Notebook). For another look
 * the script sets data-look on <html> and on the app shell's root (the element with data-shell)
 * AFTER the page has loaded: setting it before load does not stick. Wrappers that force Notebook
 * (NotebookOnly) and chooser previews keep their own data-look.
 */
'use strict';

const fs = require('fs');
const path = require('path');

function args(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

const opt = args(process.argv);
if (!opt.out || opt.help) {
  console.log('Usage: node scripts/shoot_looks.cjs --port 3206 --out <dir> [--looks notebook,world] [--widths 390,1440] [--only REGEX] [--pages /dev/ui,...]');
  process.exit(opt.help ? 0 : 2);
}

const BASE = (opt.base || `http://localhost:${opt.port || 3000}`).replace(/\/$/, '');
const OUT = path.resolve(String(opt.out));
const LOOKS = String(opt.looks || 'notebook,world').split(',').map((s) => s.trim()).filter(Boolean);
const WIDTHS = String(opt.widths || '390,1440').split(',').map(Number).filter((n) => n > 0);
const HEIGHT = Number(opt.height || 900);
const SETTLE = Number(opt.settle || 600);
const ONLY = opt.only ? new RegExp(String(opt.only)) : null;
const FIXED_TIME = new Date('2026-12-30T10:00:00+05:30');

function defaultPages() {
  const dev = path.join(__dirname, '..', 'src', 'app', '(app)', 'dev');
  const stories = fs
    .readdirSync(dev)
    .filter((n) => n.endsWith('-story') && fs.existsSync(path.join(dev, n, 'page.tsx')))
    .sort()
    .map((n) => `/dev/${n}`);
  return ['/dev/ui', '/dev/shell', '/dev/sparky', ...stories];
}

const PAGES = (opt.pages ? String(opt.pages).split(',').map((s) => s.trim()) : defaultPages()).filter((p) => !ONLY || ONLY.test(p));

function loadPlaywright() {
  try {
    return require('playwright');
  } catch {
    // A git worktree has no node_modules of its own: fall back to the main checkout's.
    const main = path.resolve(__dirname, '..', '..', '..', '..', 'node_modules', 'playwright');
    return require(main);
  }
}

/** Runs in the page before any script: silence speech and media. */
function silence() {
  const stub = {
    speak() {}, cancel() {}, pause() {}, resume() {},
    getVoices() { return []; },
    addEventListener() {}, removeEventListener() {},
    speaking: false, pending: false, paused: false, onvoiceschanged: null,
  };
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch (e) { /* not there */ }
  try {
    Object.defineProperty(window, 'speechSynthesis', { value: stub, configurable: true });
  } catch (e) { /* read-only in this browser */ }
  try {
    HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  } catch (e) { /* ignore */ }
}

/** Runs in the page after load: put the look on <html> and on the shell's root. */
function applyLook(look) {
  document.documentElement.setAttribute('data-look', look);
  const shells = document.querySelectorAll('[data-look][data-shell]');
  shells.forEach((el) => el.setAttribute('data-look', look));
  return { shells: shells.length, html: document.documentElement.getAttribute('data-look') };
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(undefined)))));
  await page.waitForTimeout(SETTLE);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({
    channel: 'msedge',
    args: ['--mute-audio', '--disable-gpu', '--disable-gpu-rasterization', '--autoplay-policy=user-gesture-required'],
  });
  const manifest = [];
  let failed = 0;
  console.log(`Shooting ${PAGES.length} pages x ${LOOKS.length} looks x ${WIDTHS.length} widths from ${BASE} into ${OUT}`);

  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctx.addInitScript(silence);
    await ctx.clock.setFixedTime(FIXED_TIME);
    await ctx.route('**/api/**', (route) => route.abort());
    const page = await ctx.newPage();
    let errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => errors.push(String(e && e.message ? e.message : e).slice(0, 300)));

    for (const p of PAGES) {
      for (const look of LOOKS) {
        const name = `${look}-${p.replace(/^\//, '').replace(/[\/]/g, '_')}-${width}.png`;
        const entry = { page: p, look, width, file: name, ok: false, errors: [] };
        for (let attempt = 1; attempt <= 3 && !entry.ok; attempt++) {
          errors = [];
          try {
            const res = await page.goto(BASE + p, { waitUntil: 'networkidle', timeout: 180000 });
            if (!res || res.status() >= 400) throw new Error(`HTTP ${res ? res.status() : 'no response'}`);
            await settle(page);
            if (look !== 'notebook') {
              const r = await page.evaluate(applyLook, look);
              if (r.shells === 0) entry.note = 'no app shell on this page: only <html> carries the look';
              await settle(page);
            }
            await page.screenshot({ path: path.join(OUT, name), fullPage: true, animations: 'disabled', caret: 'hide' });
            entry.ok = true;
            // Expected on a story page with /api blocked: the session fetch, and the analytics script the dev CSP refuses.
            entry.errors = errors.filter((e) => !/net::ERR_FAILED|Failed to load resource|CLIENT_FETCH_ERROR|va\.vercel-scripts\.com/.test(e));
            process.stdout.write('.');
          } catch (e) {
            entry.error = String(e.message || e).split('\n')[0];
            process.stdout.write(`\n  retry ${attempt} ${name}: ${entry.error}\n`);
            await new Promise((r) => setTimeout(r, 5000 * attempt));
          }
        }
        if (!entry.ok) failed++;
        manifest.push(entry);
      }
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ base: BASE, looks: LOOKS, widths: WIDTHS, time: FIXED_TIME.toISOString(), shots: manifest }, null, 2));
  const withErrors = manifest.filter((m) => m.errors && m.errors.length);
  console.log(`\n${manifest.length - failed} shots in ${OUT}${failed ? `, ${failed} FAILED` : ''}${withErrors.length ? `, ${withErrors.length} with console errors (see shots.json)` : ''}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
