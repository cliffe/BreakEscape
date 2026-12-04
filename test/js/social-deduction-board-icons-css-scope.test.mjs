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

// the classes the text view draws, read from deduction-view.js itself so the list cannot drift (the icon-only classes live
// in deduction-icon-view.js). The icon sheet must only touch these inside .ded-icons; .ded-root is the board's own root,
// whose custom properties are harmless, and .ded-body is scoped with :has(> .ded-icons).
// .ded-sr is the generic screen-reader-only utility (defined only in the icon sheet); the Deduced stamp's debrief card in deduction-view.js now uses it too, and hiding that text in both views is the intent.
const viewSrc = readFileSync(join(root, 'public/break_escape/js/minigames/intel-board/deduction-view.js'), 'utf8');
const SHARED = [...new Set([...viewSrc.matchAll(/\bded-[a-z][\w-]*/g)].map((m) => m[0]))].filter((n) => n !== 'ded-root' && n !== 'ded-icons' && n !== 'ded-words-on' && n !== 'ded-sr');
const selectors = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)]
  .map((m) => m[1].trim()).filter((x) => x && !x.startsWith('@') && !/^\d+%$/.test(x)).flatMap((x) => x.split(',').map((y) => y.trim()));

test('every icon-sheet selector that names a class the text view also draws is scoped to the icon view', () => {
  for (const sel of selectors(icons)) {
    const names = (sel.match(/\.[\w-]+/g) || []).filter((n) => n !== '.ded-root');
    if (!names.some((n) => SHARED.includes(n.slice(1)))) continue;
    // scoped when it also names a class only the icon view draws (any class absent from deduction-view.js, such as
    // .ded-icons, .ded-stamp or .ded-tip), or the body that holds .ded-icons
    if (sel.includes(':has(> .ded-icons)')) continue;
    // the Deduced stamp on the debrief card is drawn by deduction-view.js in both views, so its debrief rules are meant to apply to both
    if (/^\.ded-root \.ded-debrief \.ded-deduced/.test(sel)) continue;
    // the clear-reasons popover's Done bar is drawn by deduction-view.js in both views, so its layout rule is meant to apply to both
    if (/^\.ded-root \.ded-popover-actions$/.test(sel)) continue;
    assert.ok(names.some((n) => !SHARED.includes(n.slice(1))), `unscoped: ${sel}`);
  }
});

test('the rules the review found leaking (pips, by-count, profile-pick, radio-word) name .ded-icons', () => {
  for (const cls of ['.ded-pips', '.ded-pip', '.ded-bycount', '.ded-profile-pick', '.ded-radio-word']) {
    const sels = selectors(icons).filter((x) => x.split(/[\s.:]/).includes(cls.slice(1)) || x.includes(`${cls} `) || x.endsWith(cls));
    assert.ok(sels.length, `${cls} has icon rules`);
    for (const sel of sels) assert.ok(sel.includes('.ded-icons'), `${cls} rule not under .ded-icons: ${sel}`);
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

test('the pip, by-count, profile-pick and radio-word rules are icon-view only: a text-view board keeps its own look', { skip: why || false }, async () => {
  const body = `<div class="ded-root"><div class="ded-body"><div class="ded-radios ded-profile-pick" id="pp"><button class="ded-radio" id="r">Guilty</button></div>
    <span class="ded-pips" id="pips"><span class="ded-pip ded-pip-on" id="on">\u25cf</span><span class="ded-pip" id="off">\u25cb</span></span>
    <p class="ded-line ded-bycount" id="bc">two of three</p></div></div>`;
  const p = await browser.newPage({ viewport: { width: 390, height: 700 } });
  try {
    const look = async (withIcons) => {
      await p.setContent(`<!doctype html><html><head><style>${text}\n${withIcons ? icons : ''}</style></head><body>${body}</body></html>`);
      return p.evaluate(() => ['pp', 'pips', 'on', 'off', 'bc', 'r'].map((id) => { const c = getComputedStyle(document.getElementById(id)); return [id, c.display, c.width, c.height, c.borderTopWidth, c.backgroundColor, c.flexWrap, c.alignItems, c.padding].join('|'); }));
    };
    assert.deepEqual(await look(true), await look(false));
  } finally { await p.close(); }
});

test('the phone .ded-body padding applies only to a body that holds the icon board', { skip: why || false }, async () => {
  const p = await browser.newPage({ viewport: { width: 390, height: 700 } });
  try {
    await p.setContent(`<!doctype html><html><head><style>${text}\n${icons}</style></head><body><div class="ded-root"><div class="ded-body" id="t"><p>text</p></div><div class="ded-body" id="i"><div class="ded-icons"></div></div></div></body></html>`);
    const [t, i] = await p.evaluate(() => ['t', 'i'].map((id) => getComputedStyle(document.getElementById(id)).paddingBottom));
    await p.setContent(`<!doctype html><html><head><style>${text}</style></head><body><div class="ded-root"><div class="ded-body" id="t"><p>text</p></div></div></body></html>`);
    const base = await p.evaluate(() => getComputedStyle(document.getElementById('t')).paddingBottom);
    assert.equal(t, base);
    assert.equal(i, '16px');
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
