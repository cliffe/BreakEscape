// pi1 fight view, layout item 1: held sideways on a short phone the countdown becomes a slim strip in the
// top bar, between the folded objectives pill and the menu buttons, instead of a box at top 92 over the
// middle of the screen where the fighters stand. Upright phones, wide screens, an open panel, an open
// objectives sheet and the doom bar keep today's placing, and the body class goes with the strip.
// jsdom has no layout, so boxes are given by hand.
// HUD_LANES_FILE points the tests at another copy of hud-lanes.js (used to prove they fail on the old code).
// Run with: node test/js/hud-bar-strip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const file = process.env.HUD_LANES_FILE || join(here, '../../public/break_escape/js/ui/hud-lanes.js');
const lanes = await import(pathToFileURL(file).href);
const { applyLanes } = lanes;

// The menu buttons are 128 wide, 16 from the right edge (two buttons): menuLeft = vw - 144
function page(vw, vh, { timerW = 180, timerH = 52 } = {}) {
  const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    const r = typeof this._r === 'function' ? this._r() : (this._r || [0, 0, 0, 0]);
    return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] };
  };
  const doc = win.document;
  const el = (tag, props, r) => { const e = doc.createElement(tag); Object.assign(e, props); e._r = r; doc.body.append(e); return e; };
  const pill = el('div', { className: 'objectives-panel collapsed' }, [16, 16, 300, 68]);
  const menu = el('div', { id: 'toggle-buttons-container' }, [vw - 144, 16, vw - 16, 74]);
  const timer = el('div', { id: 'scenario-timer-display', className: 'scenario-timer-container' }, null);
  // At its CSS home until placed; then where the inline styles put it
  timer._r = () => {
    const left = parseFloat(timer.style.left);
    const top = parseFloat(timer.style.top);
    const w = Math.min(timerW, parseFloat(timer.style.width) || Infinity, parseFloat(timer.style.maxWidth) || Infinity);
    if (Number.isFinite(left) && Number.isFinite(top)) return [left, top, left + w, top + timerH];
    return [(vw - w) / 2, 92, (vw + w) / 2, 92 + timerH];
  };
  const room = () => doc.documentElement.style.getPropertyValue('--hud-pill-room');
  const on = () => doc.body.classList.contains('hud-bar-strip');
  return { win, doc, pill, menu, timer, room, on };
}

test('stripSpot: 844x390, 667x375 and 568x320 (pill at 16, two menu buttons)', () => {
  const { stripSpot } = lanes;
  assert.equal(typeof stripSpot, 'function');
  const pill = { left: 16, top: 16 };
  assert.deepEqual(stripSpot({ vw: 844, pill, menuLeft: 700 }), { maxWidth: 240 });
  // 180 rounds up to 192; the pill keeps its 480 cap (16 to 496), and the box is centred in 496..700
  assert.deepEqual(stripSpot({ vw: 844, pill, menuLeft: 700, natural: 180 }),
    { maxWidth: 240, width: 192, left: 500, top: 16, pillEdge: 500 });
  // 667: the pill shrinks to 299 (up to 315) and the box stands 8 clear of it and of the buttons at 523
  assert.deepEqual(stripSpot({ vw: 667, pill, menuLeft: 523, natural: 180 }),
    { maxWidth: 240, width: 192, left: 323, top: 16, pillEdge: 323 });
  // 568: 216 wide at most, and the pill keeps its 176
  assert.deepEqual(stripSpot({ vw: 568, pill, menuLeft: 424, natural: 216 }),
    { maxWidth: 216, width: 216, left: 200, top: 16, pillEdge: 200 });
  // 470 wide: less than 120 left beside a 176 pill, no strip
  assert.equal(stripSpot({ vw: 470, pill, menuLeft: 326 }), null);
  // A width a few px either side of a step gives the same box (no jump on a new label or digit)
  assert.equal(stripSpot({ vw: 844, pill, menuLeft: 700, natural: 177 }).width, stripSpot({ vw: 844, pill, menuLeft: 700, natural: 190 }).width);
});

test('844x390: the strip stands in the top bar and the pill stops 8 short of it', () => {
  const p = page(844, 390);
  applyLanes(p.doc, p.win);
  assert.equal(p.on(), true, 'body.hud-bar-strip on');
  assert.equal(p.timer.getAttribute('data-hud-away'), 'strip');
  assert.equal(p.timer.style.top, '16px', 'level with the pill');
  assert.equal(p.timer.style.left, '500px');
  assert.equal(p.timer.style.width, '192px');
  assert.equal(p.timer.style.transform, 'none');
  assert.equal(p.room(), '476px', 'the pill up to 492, 8 short of the strip at 500');
  const n = p.win.__hudLanes.lanes.notify;
  assert.equal(n.top, 82, 'the lanes start 8 under the top bar (menu bottom 74, the strip at 16 + 52 = 68), not under a box at 92');
  p.win.close();
});

test('667x375: the pill shrinks, the strip is centred in what is left', () => {
  const p = page(667, 375);
  applyLanes(p.doc, p.win);
  assert.equal(p.timer.style.left, '323px');
  assert.equal(p.room(), '299px');
  const r = p.timer.getBoundingClientRect();
  assert.ok(r.right <= 523 - 8, `clear of the menu buttons: ${r.right}`);
  p.win.close();
});

test('the class goes with the strip: panel open, sheet open, doom bar, hidden timer, upright, wide', () => {
  const p = page(844, 390);
  applyLanes(p.doc, p.win);
  assert.equal(p.on(), true);
  const popup = p.doc.createElement('div'); popup.id = 'laptop-popup'; popup.style.display = 'block'; p.doc.body.append(popup);
  applyLanes(p.doc, p.win);
  assert.equal(p.on(), false, 'a panel is open');
  assert.notEqual(p.timer.getAttribute('data-hud-away'), 'strip');
  popup.remove();
  applyLanes(p.doc, p.win);
  assert.equal(p.on(), true, 'back once it closes');
  p.pill.classList.add('objectives-sheet');
  applyLanes(p.doc, p.win);
  assert.equal(p.on(), false, 'the objectives sheet is open');
  p.pill.classList.remove('objectives-sheet');
  const doom = p.doc.createElement('div'); doom.id = 'doom-bar'; doom.className = 'doom-bar--on'; p.doc.body.append(doom);
  applyLanes(p.doc, p.win);
  assert.equal(p.on(), false, 'the doom bar is on');
  doom.remove();
  p.timer.classList.add('hidden');
  applyLanes(p.doc, p.win);
  assert.equal(p.on(), false, 'no countdown');
  assert.equal(p.timer.style.left, '', 'and no inline place');
  p.win.close();
  for (const [vw, vh] of [[390, 844], [1280, 720]]) {
    const q = page(vw, vh);
    applyLanes(q.doc, q.win);
    assert.equal(q.on(), false, `${vw}x${vh}: no strip`);
    assert.equal(q.timer.style.left, '', `${vw}x${vh}: the CSS home`);
    assert.equal(q.timer.style.width, '');
    q.win.close();
  }
});

test('css: the strip rules key on body.hud-bar-strip, keep a 2px border and reserve the PAUSED width', () => {
  const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
  const rule = (sel) => {
    const i = css.indexOf(`${sel} {`);
    assert.ok(i >= 0, `${sel} is in hud.css`);
    return css.slice(i, css.indexOf('}', i));
  };
  const box = rule('body.hud-bar-strip #scenario-timer-display');
  assert.match(box, /border-image:\s*none/);
  assert.match(box, /border-width:\s*2px/);
  assert.doesNotMatch(box, /radius/);
  assert.match(rule('body.hud-bar-strip #scenario-timer-display .scenario-timer-bar-state:empty'), /display:\s*inline-block/);
  assert.match(rule('body.hud-bar-strip #scenario-timer-display .scenario-timer-bar-state:empty::before'), /content:\s*'PAUSED';\s*visibility:\s*hidden/);
  assert.match(rule('body.hud-bar-strip #scenario-timer-display .scenario-timer-bar-label'), /text-overflow:\s*ellipsis/);
});

// Review R1 F8: a bar's revealed code (at most 28 characters of Press Start 2P, 1em each) is read whole in
// the strip. At 8px it needs 28 * 8 + 20 (border and padding) = 244 px, so the strip asks for 256 where the
// pill can spare it; at 568 wide only 216 is free, so the code steps down to 7px with 4px side padding
// (28 * 7 + 12 = 208).
const CODE = 'ABCD EFGH IJKL MNOP QRST UVWX'; // 28 characters, a stand-in for a revealed line
function withReveal(p, text = CODE) {
  const row = p.doc.createElement('div'); row.className = 'scenario-timer-bar-row';
  const rev = p.doc.createElement('div'); rev.className = 'scenario-timer-bar-reveal'; rev.textContent = text;
  row.append(rev); p.timer.append(row);
  return rev;
}
test('review R1 F8: the revealed code fits the strip whole at 844x390, 667x375 and 568x320', () => {
  for (const [vw, vh, tight] of [[844, 390, false], [667, 375, false], [568, 320, true]]) {
    const p = page(vw, vh);
    withReveal(p);
    applyLanes(p.doc, p.win);
    assert.equal(p.on(), true, `${vw}: the strip is up`);
    const w = parseFloat(p.timer.style.width);
    const isTight = p.timer.classList.contains('scenario-timer--strip-tight');
    assert.equal(isTight, tight, `${vw}: the 7px step ${tight ? 'on' : 'off'}`);
    const need = tight ? CODE.length * 7 + 12 : CODE.length * 8 + 20;
    assert.ok(w >= need, `${vw}: the strip (${w}) holds the code whole (${need})`);
    const r = p.timer.getBoundingClientRect();
    const pillRight = 16 + parseFloat(p.room());
    assert.ok(parseFloat(p.room()) >= 176, `${vw}: the pill keeps its 176 minimum`);
    assert.ok(pillRight + 8 <= parseFloat(p.timer.style.left), `${vw}: the pill stops 8 short of the strip`);
    assert.ok(parseFloat(p.timer.style.left) + w <= vw - 144 - 8, `${vw}: clear of the menu buttons (${r.right})`);
    p.win.close();
  }
  // No code: the strip keeps its 240 cap and its 192 box, and the step goes once the code does
  const p = page(568, 320);
  const rev = withReveal(p);
  applyLanes(p.doc, p.win);
  assert.equal(p.timer.classList.contains('scenario-timer--strip-tight'), true);
  rev.parentNode.remove();
  applyLanes(p.doc, p.win);
  assert.equal(p.timer.classList.contains('scenario-timer--strip-tight'), false);
  p.win.close();
  const q = page(844, 390);
  applyLanes(q.doc, q.win);
  assert.equal(q.timer.style.width, '192px', 'without a code the box is unchanged');
  q.win.close();
});

test('css: review R1 F8 step and F9 no glow on the strip', () => {
  const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
  const rule = (sel) => {
    const i = css.indexOf(`${sel} {`);
    assert.ok(i >= 0, `${sel} is in hud.css`);
    return css.slice(i, css.indexOf('}', i));
  };
  assert.match(rule('body.hud-bar-strip #scenario-timer-display.scenario-timer--strip-tight .scenario-timer-bar-reveal'), /font-size:\s*7px/);
  assert.match(rule('body.hud-bar-strip #scenario-timer-display.scenario-timer--strip-tight'), /padding-left:\s*4px[\s\S]*padding-right:\s*4px/);
  assert.match(css, /body\.hud-bar-strip #scenario-timer-display\.scenario-timer--amber,\s*body\.hud-bar-strip #scenario-timer-display\.scenario-timer--red \{\s*box-shadow:\s*none;/);
});

test('css: the strip label stands clear of the digits although the box is shown with an inline display:block', () => {
  // scenario-timer.js shows the box with an inline display:block, so only an !important flex turns the 4px gap on.
  // Read as text: jsdom lets an inline style beat !important
  const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
  const rule = (sel) => {
    const i = css.indexOf(`${sel} {`);
    assert.ok(i >= 0, `${sel} is in hud.css`);
    return css.slice(i, css.indexOf('}', i));
  };
  const strip = 'body.hud-bar-strip #scenario-timer-display';
  assert.match(rule(strip), /gap:\s*4px;/);
  assert.match(rule(`${strip}:not([style*="display: none"])`), /display:\s*flex !important;/);
  assert.match(rule(`${strip} .scenario-timer-row2 .scenario-timer-label`), /margin-bottom:\s*4px;/);
  const js = readFileSync(join(here, '../../public/break_escape/js/ui/scenario-timer.js'), 'utf8');
  assert.match(js, /displayElement\.style\.display = 'none'/, 'the hidden state the attribute test looks for');
});
