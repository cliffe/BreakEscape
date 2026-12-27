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
const css = ['intel-board-minigame.css', 'intel-board-deduction.css', 'intel-board-deduction-icons.css'].map((f) => readFileSync(join(root, 'public/break_escape/css', f), 'utf8')).join('\n');
let browser = null;
let why = null;
try {
  const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright/index.mjs')));
  browser = await chromium.launch();
} catch (e) { why = `no browser: ${String(e.message).split('\n')[0]}`; }
const skip = why || false;

const page = (open) => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${css}</style></head>
<body style="margin:0"><div class="ded-root" style="height:700px;overflow:hidden"><div class="ded-body" style="height:700px;overflow:auto"><div class="ded-icons ded-narrow">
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

// Whole play on a phone, 23 Dec: the sheet's X was pinned over the legend's rows, and a slice of a row showed above the bar.
const longSheet = (open) => page(open).replace('<div class="ded-keyline">Sworn</div>', Array.from({ length: 30 }, (_, i) => `<p class="ded-line">Line ${i}: ${'a long note about the signs '.repeat(6)}</p>`).join(''))
  .replace('<li class="ded-card">Row</li>', '<li class="ded-card" style="height:120px">Row</li>'.repeat(20));

test('phone sideways: the open sheet\'s X stays in the top right corner and never lies over a line, at any scroll', { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 844, height: 390 } });
  try {
    await p.setContent(longSheet(true).replaceAll('700px', '326px'));
    for (const y of [0, 150, 99999]) {
      const r = await p.evaluate((top) => {
        const b = document.querySelector('.ded-key-body'); b.scrollTop = top;
        const x = document.querySelector('.ded-key-close').getBoundingClientRect(); const s = b.getBoundingClientRect();
        const over = [...b.querySelectorAll('.ded-line, .ded-keyline, .ded-key-head')].filter((e) => { const q = e.getBoundingClientRect(); return q.right > x.left && q.left < x.right && q.bottom > x.top && q.top < x.bottom; }).length;
        return { over, w: x.width, h: x.height, fromTop: x.top - s.top, fromRight: s.right - x.right, wide: b.scrollWidth - b.clientWidth };
      }, y);
      assert.equal(r.over, 0, `scrolled ${y}: nothing under the X`);
      assert.ok(r.w >= 44 && r.h >= 44, 'a 44 px target');
      assert.ok(r.fromTop >= 0 && r.fromTop <= 20 && r.fromRight >= 0 && r.fromRight <= 40, `pinned top right (${r.fromTop}, ${r.fromRight})`);
      assert.equal(r.wide, 0, 'no sideways scroll');
    }
  } finally { await p.close(); }
});

// Upright: sideways the bar shares the toolbar's line and scrolls away with it (deduction-short-landscape.test.mjs)
test('phone: the stuck key bar sits flush with the top of the board, no slice of a row above it', { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await p.setContent(longSheet(false).replaceAll('700px', '326px'));
    const gap = await p.evaluate(() => { const b = document.querySelector('.ded-body'); b.scrollTop = 400; return document.querySelector('.ded-keybar').getBoundingClientRect().top - b.getBoundingClientRect().top; });
    assert.equal(gap, 0);
  } finally { await p.close(); }
});
test('phone sideways: scrolled, the key bar has gone up with the toolbar and lies over no line (join_proof M)', { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 844, height: 390 } });
  try {
    await p.setContent(longSheet(false).replaceAll('700px', '326px'));
    const r = await p.evaluate(() => {
      const b = document.querySelector('.ded-body'); b.scrollTop = 400;
      const bar = document.querySelector('.ded-keybar').getBoundingClientRect(); const s = b.getBoundingClientRect();
      return { below: bar.bottom - s.top };
    });
    assert.ok(r.below <= 0, `the bar is scrolled out of view (${r.below})`);
  } finally { await p.close(); }
});

const tilesPage = (n) => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${css}</style></head>
<body style="margin:0"><div class="ded-root"><div class="ded-body"><div class="ded-icons ded-narrow"><ul class="ded-cards ded-cards-icons"><li class="ded-card">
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

// Captions hang below their tiles. Whatever wraps under a tile (a hearsay card, the next tile) must start under the words.
const LONG = ['Business that does not add up', 'Their business checks out'];
const hearsayPage = (narrow) => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${css}</style></head>
<body style="margin:0"><div class="ded-root"><div class="ded-body"><div class="ded-icons ded-words-on${narrow ? ' ded-narrow' : ''}">
<ul class="ded-cards ded-cards-icons" style="--ded-cols: 160px 90px 90px"><li class="ded-card ded-icon-row"><div class="ded-card-head">Row</div>${LONG.map((cap) => `<div class="ded-tilegroup" style="${narrow ? 'width:90px' : ''}">
<span class="ded-tilebox" data-cap="${cap}"><button class="ded-cell ded-cell-shown"><span class="ded-cap">${cap}</span></button></span>
<div class="ded-hs ded-hs-inked"><span class="ded-hs-cap">Heard from Rhys Morgan</span></div></div>`).join('')}</li></ul></div></div></div></body></html>`;

test('a hearsay card never covers a tile caption, wide or on a phone held sideways', { skip }, async () => {
  const p = await browser.newPage();
  try {
    for (const [width, height, narrow] of [[1400, 1000, false], [844, 390, true]]) {
      await p.setViewportSize({ width, height });
      await p.setContent(hearsayPage(narrow));
      const rows = await p.evaluate(() => [...document.querySelectorAll('.ded-tilegroup')].map((g) => {
        const r = (s) => g.querySelector(s).getBoundingClientRect();
        return { capBottom: r('.ded-cap').bottom, capHeight: r('.ded-cap').height, hsTop: r('.ded-hs').top, tile: r('.ded-cell').height, tileWidth: r('.ded-cell').width };
      }));
      for (const x of rows) {
        assert.ok(x.capHeight >= 32, `${width}px: the caption wraps to more than one line`);
        assert.ok(x.hsTop >= x.capBottom, `${width}px: card top ${x.hsTop} is under the caption's end ${x.capBottom}`);
        assert.equal(x.tile, x.tileWidth, `${width}px: the tile stays square`);
      }
    }
  } finally { await p.close(); }
});

// The real chain: .intel-board-game-container (min(1100px, 96vw), 16 px border) > .ib-root.ded-root > .ib-scroll.ded-body > .ded-icons > .ded-board.
// fitBoard() is lifted from the source so the test runs the real decision on real layout.
const iconSrc = readFileSync(join(root, 'public/break_escape/js/minigames/intel-board/deduction-icon-view.js'), 'utf8');
const fitSrc = [/const BOARD_2X_MIN_PX = \d+;/, /const num = [^\n]*\n/, /function contentWidth[\s\S]*?\n}\n/, /function placeLegend[\s\S]*?\n}\n/, /export const SHORT_BOARD_QUERY = [^\n]*\n/, /const shortBoard = [^\n]*\n/, /function placeQuests[\s\S]*?\n}\n/,/function sizeBoard[\s\S]*?\n}\n/, /export function fitBoard[\s\S]*?\n}\n/].map((r) => iconSrc.match(r)[0]).join('\n').replace(/^export /gm, '');
const boardPage = (slots, tiles, supply) => {
  const cols = Array.from({ length: slots }, () => `max(calc(${tiles} * (var(--ded-tile-size) + 4px)), calc(${supply} * (var(--ded-icon-size) + 8px)))`).join(' ');
  const head = Array.from({ length: slots }, () => `<div class="ded-colhead"><div class="ded-colhead-top"><img class="ded-slot-ic" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><span>Slot</span></div><div class="ded-supply-row">${
    Array.from({ length: supply }, () => '<span class="ded-supply"><span class="ded-glyph"><img class="ded-glyph-img" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></span><span class="ded-pips"></span></span>').join('')}</div></div>`).join('');
  const cell = '<button class="ded-cell ded-cell-shown"></button>';
  const groups = Array.from({ length: slots }, () => `<div class="ded-tilegroup">${cell.repeat(tiles)}</div>`).join('');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body style="margin:0">
<div class="intel-board-game-container"><div class="ib-root ded-root"><div class="ib-scroll ded-body"><div class="ded-icons">
<section class="ded-key"><div class="ded-key-body" style="height:430px">Key</div></section>
<div class="ded-board" style="--ded-cols: var(--ded-name-col) ${cols} var(--ded-mark-col)"><div class="ded-colheads"><span></span>${head}<span></span></div>
<ul class="ded-cards ded-cards-icons"><li class="ded-card ded-icon-row"><div class="ded-card-head">Name</div>${groups}<div class="ded-markcell"><span class="ded-radios"><button class="ded-radio" style="width:60px;height:44px"></button></span></div></li></ul></div>
</div></div></div></div><script>${fitSrc}</script></body></html>`;
};
const measure = async (p, slots, tiles, supply, vw, compact = false) => {
  await p.setViewportSize({ width: vw, height: 900 });
  await p.setContent(boardPage(slots, tiles, supply));
  return p.evaluate((c) => {
    document.body.classList.toggle('hud-compact', c);
    const wrap = document.querySelector('.ded-icons'); fitBoard(wrap);
    const body = document.querySelector('.ded-body');
    return { cls: wrap.className, sw: body.scrollWidth, cw: body.clientWidth, cell: Math.round(document.querySelector('.ded-cell').getBoundingClientRect().width),
      key: getComputedStyle(document.querySelector('.ded-key')).position, keyIc: getComputedStyle(document.querySelector('.ded-key')).getPropertyValue('--ded-icon-size').trim() };
  }, compact);
};

test('real panel chain: no sideways overflow at 700, 768, 1366, 1600 and 1920 px for a six-slot row and a lodge-shaped board', { skip }, async () => {
  const p = await browser.newPage();
  try {
    for (const [slots, tiles, supply] of [[6, 1, 1], [3, 2, 3]]) {
      for (const vw of [700, 768, 1366, 1600, 1920]) {
        const r = await measure(p, slots, tiles, supply, vw);
        assert.ok(r.sw <= r.cw + 1, `${slots} slots at ${vw}px (${r.cls}): body scrollWidth ${r.sw} > clientWidth ${r.cw}`);
      }
    }
  } finally { await p.close(); }
});

test('real panel chain: the 2x size follows the board width and fit, never the viewport; the key stays 1x and not sticky', { skip }, async () => {
  const p = await browser.newPage();
  try {
    let r = await measure(p, 2, 1, 1, 1920);
    assert.match(r.cls, /ded-2x/, 'a small board has room for 2x in the 1068 px panel');
    assert.equal(r.cell, 120, 'tiles are 120 px at 2x');
    assert.equal(r.keyIc, '48px', 'the key stays at 1x');
    assert.equal(r.key, 'static', 'the desktop key does not stick');
    r = await measure(p, 3, 2, 3, 1920);
    assert.ok(!/ded-2x/.test(r.cls), 'a lodge-shaped board needs more than the panel gives at 2x: it stays 1x');
    assert.equal(r.cell, 60);
    r = await measure(p, 2, 1, 1, 1000);
    assert.ok(!/ded-2x/.test(r.cls) && r.cell === 60, 'a 1000 px viewport gives a body under the 1000 px container gate: 1x');
    r = await measure(p, 6, 1, 1, 1366, true);
    assert.match(r.cls, /ded-narrow/, 'the compact HUD uses the card layout at any width');
    assert.equal(r.key, 'sticky', 'a narrow board keeps its one-line sticky key bar');
  } finally { await p.close(); }
});

test('bulb and count tip: the bulb box holds the icon; the tip icon is 2x on desktop and 1x narrow', { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  try {
    const m = async (narrow) => {
      await p.setContent(`<!doctype html><html><head><style>${css}</style></head><body><div class="ded-root"><div class="ded-body"><div class="ded-icons${narrow ? ' ded-narrow' : ''}">
<section class="ded-key"><button class="ded-bulb"><img class="ded-bulb-img" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></button></section>
<div class="ded-tip"><img class="ded-tip-ic" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="><p class="ded-line">x</p></div></div></div></div></body></html>`);
      return p.evaluate(() => { const b = document.querySelector('.ded-bulb').getBoundingClientRect(); const i = document.querySelector('.ded-bulb-img').getBoundingClientRect(); const t = document.querySelector('.ded-tip-ic').getBoundingClientRect();
        return { bulb: Math.round(b.width), img: Math.round(i.width), tip: Math.round(t.width), inside: i.right <= b.right && i.bottom <= b.bottom }; });
    };
    let r = await m(false);
    assert.equal(r.tip, 96); assert.equal(r.img, 48); assert.ok(r.inside, 'the bulb icon is inside its box'); assert.ok(r.bulb >= 48);
    r = await m(true);
    assert.equal(r.tip, 48, 'the tip is 1x on a phone');
  } finally { await p.close(); }
});

test.after(async () => { if (browser) await browser.close(); });

// Slice I R1 (M4): at 390 x 844 the scroll chevron sat over the footer's "Out of reach" line. The cue is absolute at the
// panel's bottom edge; the footer keeps clear of it on the right, and the witnesses strip and Leads list wrap inside the panel.
const casebookPage = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>${css}</style></head>
<body style="margin:0"><div class="ded-root" style="position:relative;height:844px"><div class="ded-body" style="height:844px;overflow:auto"><div class="ded-icons ded-narrow" style="min-height:844px;display:flex;flex-direction:column">
<section class="ded-witnesses"><h4>Witnesses</h4><ul class="ded-witnesses-list"><li class="ded-witness"><span>Gwen Pritchard</span><span>Cold</span></li><li class="ded-witness"><span>Kwame Okafor-Delaney</span><span>Refuses</span></li></ul></section>
<section class="ded-leads"><h4>Leads</h4><ul class="ded-leads-list"><li class="ded-lead"><span class="ded-lead-tag">Lead</span><span class="ded-lead-text">Prof. Quayle is enrolled on the vestry reader, and the reader keeps a log of everyone it lets in.</span></li></ul></section>
<footer class="ded-foot" style="margin-top:auto"><p class="ded-footer-line ded-reach-line" style="margin:0 0 8px">Out of reach: 3. A clue you cannot get now cannot be found.</p></footer>
</div></div><div class="ded-more-cue" style="position:absolute"></div></div></body></html>`;

test('phone width: the witnesses strip and Leads wrap inside the panel and the chevron does not cover the reach line', { skip }, async () => {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await p.setContent(casebookPage);
    const r = await p.evaluate(() => {
      const rect = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
      return { w: rect('.ded-witnesses'), l: rect('.ded-leads'), f: rect('.ded-reach-line'), cue: rect('.ded-more-cue'), sw: document.documentElement.scrollWidth };
    });
    assert.ok(r.sw <= 390, `scrollWidth ${r.sw}`);
    assert.ok(r.w.r <= 390 && r.l.r <= 390, 'the strip and the leads stay inside the viewport');
    const overlap = !(r.cue.r <= r.f.l || r.cue.l >= r.f.r || r.cue.b <= r.f.t || r.cue.t >= r.f.b);
    assert.ok(!overlap, `the cue (${r.cue.l}-${r.cue.r}) covers the reach line (${r.f.l}-${r.f.r})`);
  } finally { await p.close(); }
});
