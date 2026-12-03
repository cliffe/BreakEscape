// The icon board's phone key sheet in a real browser engine (review ICON_BOARD_CORE_R1, finding F2): the open sheet must
// fill the board, not be clamped to the 44 px bar by its sticky parent. Static markup plus the two real stylesheets, no
// server. Skipped when Playwright or its Chromium is not installed.
// Run with: bin/test-js test/js/social-deduction-board-icons-phone-layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const css = ['intel-board-deduction.css', 'intel-board-deduction-icons.css'].map((f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8')).join('\n');
let browser = null;
let why = null;
try {
  const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
  browser = await chromium.launch();
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }
const skip = why || false;

const page = (open) => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${css}</style></head>
<body style="margin:0"><div class="ded-root" style="height:700px;overflow:hidden"><div class="ded-body" style="height:700px;overflow:auto"><div class="ded-icons">
<section class="ded-key${open ? ' is-open' : ''}"><button class="ded-keybar">Key</button><div class="ded-key-body"><div class="ded-key-head"><h3>Key</h3></div>
<div class="ded-keyline">Sworn</div><div class="ded-keyline">Scribe</div><div class="ded-keyline">Tidemarked</div><button class="ded-key-close">X</button></div></section>
<ul class="ded-cards ded-cards-icons"><li class="ded-card">Row</li></ul></div></div></div></body></html>`;

const box = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }, sel);

test('phone width: the open key sheet fills the board; closed, the key is one bar', { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 390, height: 700 } });
  try {
    await p.setContent(page(true));
    const sheet = await box(p, '.ded-key-body');
    assert.equal(sheet.w, 390, 'the sheet spans the width');
    assert.ok(sheet.h >= 600, `the sheet is ${sheet.h}px high, not clamped to the bar`);
    await p.setContent(page(false));
    assert.equal((await box(p, '.ded-key-body')).h, 0, 'closed: the body is not shown');
    assert.ok((await box(p, '.ded-keybar')).h >= 44, 'the bar is a 44 px target');
  } finally { await p.close(); }
});

const tilesPage = (n) => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${css}</style></head>
<body style="margin:0"><div class="ded-root"><div class="ded-body"><div class="ded-icons"><ul class="ded-cards ded-cards-icons"><li class="ded-card">
<div class="ded-card-head">Row</div><div class="ded-tilegroup">${'<button class="ded-cell ded-cell-shown"></button>'.repeat(n)}</div></li></ul></div></div></div></body></html>`;

test('360 px phone: 48 px art tiles are 60 px, a six-tile group wraps inside the card and nothing scrolls sideways', { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 360, height: 700 } });
  try {
    await p.setContent(tilesPage(6));
    const r = await p.evaluate(() => {
      const c = document.querySelector('.ded-card').getBoundingClientRect();
      const t = [...document.querySelectorAll('.ded-cell')].map((e) => e.getBoundingClientRect());
      return { cw: c.width, tw: t[0].width, th: t[0].height, rights: t.map((x) => x.right), tops: new Set(t.map((x) => Math.round(x.top))).size, sw: document.documentElement.scrollWidth };
    });
    assert.equal(r.tw, 60); assert.equal(r.th, 60);
    assert.ok(r.sw <= 360, `scrollWidth ${r.sw}`);
    assert.ok(Math.max(...r.rights) <= 360, 'every tile is inside the viewport');
    assert.ok(r.tops >= 2, 'six 60 px tiles cannot fit one line: they wrap');
  } finally { await p.close(); }
});

test('wide desktop (1800 px) shows the board at 2x: 120 px tiles; 1400 px stays 1x: 60 px tiles', { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 1800, height: 900 } });
  try {
    await p.setContent(tilesPage(1));
    assert.equal(await p.evaluate(() => Math.round(document.querySelector('.ded-cell').getBoundingClientRect().width)), 120);
    await p.setViewportSize({ width: 1400, height: 900 });
    assert.equal(await p.evaluate(() => Math.round(document.querySelector('.ded-cell').getBoundingClientRect().width)), 60);
  } finally { await p.close(); }
});

test.after(async () => { if (browser) await browser.close(); });
