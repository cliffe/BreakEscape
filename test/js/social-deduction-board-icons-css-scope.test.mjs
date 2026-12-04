// The icon stylesheet is linked for every deduction board, so it must not change the text view (review ICON_BOARD_CORE_R1,
// finding F1: `.ded-cell-shown { background-image: tile-found.png !important }` and `.ded-radio.is-on::after` also hit the
// text view's cells and marks). Two checks: no selector that names a class the text view also draws is left unscoped
// (CSS text, always runs), and in a real engine a text-view cell and mark keep their own look (skipped without Playwright).
// Run with: bin/test-js test/js/social-deduction-board-icons-css-scope.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8');
const text = read('intel-board-deduction.css');
const icons = read('intel-board-deduction-icons.css');

// the classes the text view draws (deduction-view.js), which the icon sheet must only touch inside .ded-icons
const SHARED = ['ded-cell', 'ded-cell-shown', 'ded-cell-hidden', 'ded-cell-destroyed', 'ded-radio', 'ded-card', 'ded-outcome', 'ded-popover', 'ded-reason', 'ded-marks'];
const selectors = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)]
  .map((m) => m[1].trim()).filter((x) => x && !x.startsWith('@') && !/^\d+%$/.test(x)).flatMap((x) => x.split(',').map((y) => y.trim()));

test('every icon-sheet selector that names a class the text view also draws is scoped to the icon view', () => {
  for (const sel of selectors(icons)) {
    const names = sel.match(/\.[\w-]+/g) || [];
    const shared = names.filter((n) => SHARED.includes(n.slice(1)));
    if (!shared.length) continue;
    assert.ok(names.some((n) => ['.ded-icons', '.ded-words-on', '.ded-icon-row', '.ded-cards-icons', '.ded-key', '.ded-strip', '.ded-tilepop'].includes(n)), `unscoped: ${sel}`);
  }
});

let browser = null;
let why = null;
try {
  const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
  browser = await chromium.launch();
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }

test('in a real engine the text view looks the same with or without the icon sheet', { skip: why || false }, async () => {
  const html = (withIcons) => `<!doctype html><html><head><style>${text}\n${withIcons ? icons : ''}</style></head><body><div class="ded-root"><div class="ded-body">
    <ul class="ded-cells"><li class="ded-cell ded-cell-shown" id="shown">A clue</li><li class="ded-cell ded-cell-hidden" id="hidden">?</li></ul>
    <div class="ded-radios"><button class="ded-radio is-on" id="radio" role="radio">Guilty</button></div></div></div></body></html>`;
  const p = await browser.newPage({ viewport: { width: 390, height: 700 } });
  try {
    const look = async (withIcons) => {
      await p.setContent(html(withIcons));
      return p.evaluate(() => {
        const cs = (id, pseudo) => { const c = getComputedStyle(document.getElementById(id), pseudo); return [c.backgroundImage, c.content, c.position, c.width, c.height, c.padding, c.borderWidth].join('|'); };
        return { shown: cs('shown'), hidden: cs('hidden'), radio: cs('radio'), after: cs('radio', '::after') };
      });
    };
    assert.deepEqual(await look(true), await look(false));
  } finally { await p.close(); }
});

test.after(async () => { if (browser) await browser.close(); });

test('in a real engine the icon-board popover is as wide as the card (at least 280px), not the mark cell, and sits above the next row', { skip: why || false }, async () => {
  const html = `<!doctype html><html><head><style>${text}\n${icons}</style></head><body><div class="ded-root"><div class="ded-icons"><ul class="ded-cards ded-cards-icons" style="list-style:none;margin:0;padding:0">
    <li class="ded-card ded-icon-row ded-card-pop" id="c1"><div class="ded-card-head">A</div><div class="ded-markcell" id="cell"><div class="ded-verdict-row"><div class="ded-radios"><button class="ded-radio">x</button></div>
      <div class="ded-extra ded-popover" id="pop"><fieldset class="ded-reasons"><legend>Which clues clear them?</legend><label>one</label><label>two</label></fieldset><div class="ded-popover-actions"><button class="ded-btn">Done</button></div></div></div></div></li>
    <li class="ded-card ded-icon-row" id="c2"><div class="ded-card-head">B</div><div class="ded-markcell"><button id="next">next</button></div></li></ul></div></div></body></html>`;
  for (const [w, h] of [[1366, 768], [390, 700]]) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    try {
      await p.setContent(html);
      const r = await p.evaluate(() => {
        const q = (id) => document.getElementById(id).getBoundingClientRect();
        const pop = q('pop'); const cell = q('cell'); const card = q('c1');
        const mid = document.elementFromPoint(pop.left + pop.width / 2, pop.bottom - 3);
        return { pop: pop.width, cell: cell.width, card: card.width, topmost: !!(mid && mid.closest('#pop')) };
      });
      assert.ok(r.pop > r.cell, `${w}: wider than the mark cell (${r.pop} vs ${r.cell})`);
      assert.ok(r.pop >= Math.min(280, r.card) - 1, `${w}: at least 280px or the card (${r.pop})`);
      assert.ok(r.pop <= r.card + 1, `${w}: not wider than the card`);
      assert.ok(r.topmost, `${w}: sits above the following row`);
    } finally { await p.close(); }
  }
});
