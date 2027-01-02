// DB-D2: the doom bar's view (DOOM_BAR_DESIGN.md 1.1 to 1.4, DT4 pieces that need no layout engine, DT6).
// The layout rows (a) to (i) with real boxes run in a browser (tools/playtest/doom-hud/rows.mjs and extra.mjs); this file
// pins the pure rules, the DOM and aria contract, the lanes' new input, the CSS rules and the skin contrast.
// Run with: node test/js/doom-bar-ui.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const cssText = (f) => readFileSync(join(here, '../../public/break_escape/css', f), 'utf8');
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);

const UI = await imp('ui/doom-bar-ui.js');
const L = await imp('ui/hud-lanes.js');
const { HUD_SELECTORS, placeBubble } = await imp('systems/npc-world-bubbles.js');
const { doomStrings } = await imp('systems/doom-strings.js');

const CFG = {
  label: 'Tide', description: 'The tide is rising.', style: 'plain', max: 100, start: 10,
  display: { format: 'unit', unit: 'ft', scale: 0.05, decimals: 0 },
  thresholds: [{ id: 'a', at: 30, label: 'The stairs flood', icon: 'wave' }, { id: 'b', at: 60, label: 'Figures gather', icon: 'eye' },
    { id: 'c', at: 100, label: 'The rite begins', icon: 'skull' }]
};

// ---- the lanes' new input (n2) and the no-doom guarantee (DT4 (i)) -------------------------------
test('computeLanes: rightRailLeft defaults to vw, so no-doom lanes are today\'s', () => {
  const m = { vw: 1280, vh: 720, compact: false, topBarBottom: 80, dockTop: 600, leftPanelRight: 300, notifyWidth: 600, messageWidth: 720, notifyTopMin: 78, notifyContent: 9999, messageContent: 9999 };
  const plain = L.computeLanes(m);
  assert.deepEqual(L.computeLanes({ ...m, rightRailLeft: 1280 }), plain);
  assert.deepEqual(L.computeLanes({ ...m, rightRailLeft: undefined }), plain);
  assert.deepEqual(L.computeLanes({ ...m, rightRailLeft: NaN }), plain);
  assert.ok(Number.isFinite(plain.notify.left) && Number.isFinite(plain.message.left));
  // today's numbers: the notify lane ends DESKTOP_RIGHT from the edge
  assert.equal(plain.notify.left + plain.notify.width, 1280 - L.DESKTOP_RIGHT);
});

test('computeLanes: a rail keeps the notify lane left of it and the message lane clear, centred', () => {
  const m = { vw: 1280, vh: 720, compact: false, topBarBottom: 80, dockTop: 600, leftPanelRight: 300, notifyWidth: 600, messageWidth: 720, notifyTopMin: 78, notifyContent: 9999, messageContent: 9999 };
  const base = L.computeLanes(m);
  const rail = L.computeLanes({ ...m, rightRailLeft: 1150 });
  assert.equal(rail.notify.top, base.notify.top);
  assert.ok(rail.notify.left + rail.notify.width <= 1150 - L.LANE_GAP);
  assert.ok(rail.message.left + rail.message.width <= 1150 - L.LANE_GAP);
  assert.equal(rail.message.left, 1280 - (rail.message.left + rail.message.width));   // still centred
  // phones have no rail
  const c = { ...m, compact: true, vw: 390, vh: 844 };
  assert.deepEqual(L.computeLanes({ ...c, rightRailLeft: 300 }), L.computeLanes(c));
});

// ---- measureHud: the rail on its own, the horizontal forms in the top bar (D5) ----------------------
function hudRig(boxes) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: 1280, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: 720, configurable: true });
  const R = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
  win.Element.prototype.getBoundingClientRect = function () { return this._r ? R(...this._r) : R(0, 0, 0, 0); };
  const doc = win.document;
  for (const [sel, rect] of Object.entries(boxes)) {
    const el = doc.createElement('div');
    if (sel.startsWith('#')) el.id = sel.slice(1).split('.')[0];
    for (const c of sel.split('.').slice(1)) el.classList.add(c);
    el._r = rect; doc.body.appendChild(el);
  }
  return { win, doc };
}
test('measureHud: the rail is not in topBarBottom, reports rightRailLeft; a horizontal bar is in the top bar', () => {
  let { win, doc } = hudRig({ '#music-widget-btn-anchor': [1100, 14, 1266, 76], '#doom-bar.doom-bar--rail': [1180, 84, 1266, 500] });
  let m = L.measureHud(doc, win);
  assert.equal(m.rightRailLeft, 1180);
  assert.equal(m.topBarBottom, 76);
  ({ win, doc } = hudRig({ '#music-widget-btn-anchor': [1100, 14, 1266, 76], '#doom-bar': [1020, 80, 1266, 108] }));
  m = L.measureHud(doc, win);
  assert.equal(m.rightRailLeft, 1280);
  assert.equal(m.topBarBottom, 108);
  ({ win, doc } = hudRig({ '#music-widget-btn-anchor': [1100, 14, 1266, 76] }));
  assert.equal(L.measureHud(doc, win).rightRailLeft, 1280);
});

// R'lyeh final playtest, 2 Jan: the open bag, at the left, squashed the rail at the right to a stub
test('dockTopOf: an open bag counts for the lanes, but not for a rail wholly to the right of it', () => {
  const { win, doc } = hudRig({ '#inventory-container': [300, 620, 900, 720], '#bag-panel': [20, 250, 560, 600] });
  assert.equal(L.measureHud(doc, win).dockTop, 250, 'speech stays above the bag');
  assert.equal(L.dockTopOf(doc, 720, 1194), 620, 'the rail only minds the strip');
  assert.equal(L.dockTopOf(doc, 720, 500), 250, 'a bag that reaches the rail still counts');
});

test('measureHud: hearts fixed above the strip are the dock\'s top, but not under 320px high (P131)', () => {
  const at = (w, h, hearts, strip) => {
    const { win, doc } = hudRig({ '#inventory-container': strip, '#health-ui-container': hearts });
    Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
    Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
    return L.measureHud(doc, win).dockTop;
  };
  assert.equal(at(568, 320, [8, 180, 176, 212], [0, 212, 348, 320]), 180);
  assert.equal(at(568, 260, [8, 120, 176, 152], [0, 152, 348, 260]), 152, 'speech passes over them');
  assert.equal(at(568, 319, [8, 179, 176, 211], [0, 211, 348, 319]), 211);
  assert.equal(at(1280, 720, [8, 8, 176, 40], [0, 612, 1280, 720]), 612, 'hearts at the top are no dock');
});

// ---- bubbles (DT4 (f)) ---------------------------------------------------------------------------
test('the boss bar is in the bubbles\' HUD avoid list (it covered the boss\'s own lines)', () => {
  assert.ok(HUD_SELECTORS.split(', ').includes('#boss-bar'));
});
test('#doom-bar is in the bubbles\' HUD avoid list, and a bubble is moved off it', () => {
  assert.ok(HUD_SELECTORS.split(', ').includes('#doom-bar'));
  const bar = { x: 600, y: 100, w: 90, h: 300 };
  const r = placeBubble({ x: 620, y: 300 }, 80, 30, [bar], {});
  assert.ok(r === null || !(r.rect.x < bar.x + bar.w && bar.x < r.rect.x + r.rect.w && r.rect.y < bar.y + bar.h && bar.y < r.rect.y + r.rect.h));
});

// ---- tap targets: the bar lets taps through except on its label or reading --------------------------
test('a tap on the bar reaches the game: only the label, the rail cap or the lone reading take it', () => {
  const css = cssText('doom-bar.css').replace(/\/\*[\s\S]*?\*\//g, '');
  // outside any @media block: what a finger gets
  const touch = css.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '');
  const rules = [...touch.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim().replace(/\s+/g, ' '), m[2]]);
  const sels = (value) => rules.filter(([s, b]) => s.includes('#doom-bar') && new RegExp(`pointer-events:\\s*${value}\\b`).test(b))
    .flatMap(([s]) => s.split(',').map((x) => x.trim())).sort();
  assert.match(rules.find(([s]) => s === '#doom-bar')[1], /pointer-events:\s*none/);
  assert.deepEqual(sels('auto'), [
    '#doom-bar .doom-label',
    '#doom-bar.doom-bar--h .doom-readout',
    '#doom-bar.doom-bar--h.doom-bar--collapsed .doom-readout',
    '#doom-bar.doom-bar--h.doom-bar--pill .doom-readout',
    '#doom-bar.doom-bar--rail .doom-cap'
  ]);
  assert.ok(!rules.some(([s, b]) => s.endsWith('.doom-label') && /pointer-events:\s*none/.test(b)), 'no label switches its tap off');
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*#doom-bar \.doom-glyph \{ pointer-events: auto; \}/);
});
test('the phone strip\'s reading takes a tap beside its label, over the track\'s height (join_proof M)', () => {
  const css = cssText('doom-bar.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const strip = [...css.matchAll(/#doom-bar\.doom-bar--strip \.doom-readout \{([^}]*)\}/g)].at(-1)[1];
  assert.match(strip, /padding: var\(--ui-square-px\) 0 var\(--ui-square-px\) 20px/);
  assert.match(strip, /margin: calc\(-1 \* var\(--ui-square-px\)\) 0 calc\(-1 \* var\(--ui-square-px\)\) -20px/);
  assert.doesNotMatch(strip, /pointer-events:\s*none/);
});
test('the label targets: 44 px wide on the strip and the track\'s height, a 44 px square on a touch rail', () => {
  const css = cssText('doom-bar.css');
  const strip = [...css.matchAll(/#doom-bar\.doom-bar--strip \.doom-label \{([^}]*)\}/g)].at(-1)[1];
  assert.match(strip, /top: 0/);
  assert.match(strip, /height: var\(--doom-thick\)/);
  assert.match(strip, /min-width: 44px/);
  assert.match(css, /@media \(pointer: coarse\) \{\s*#doom-bar\.doom-bar--rail \.doom-label \{[^}]*width: 44px; min-height: 44px;/);
});

// ---- pure rules ----------------------------------------------------------------------------------
test('capWidthFor clamps to 64..128 and grows with the widest readout', () => {
  assert.equal(UI.capWidthFor(10, 8), 64);
  assert.equal(UI.capWidthFor(104, 8), 125);          // "SWELLING" in Press Start at 12 px: 104 px of text
  assert.equal(UI.capWidthFor(400, 8), 128);
  assert.ok(UI.capWidthFor(60, 10) > UI.capWidthFor(60, 8));
});
test('readoutCandidates: bands, value at 0 and max, 100%', () => {
  assert.deepEqual(UI.readoutCandidates({ max: 100, start: 10, display: { format: 'band', bands: [{ from: 0, label: 'Calm' }, { from: 50, label: 'Swelling' }] } }).sort(), ['Calm', 'Swelling']);
  const unit = UI.readoutCandidates(CFG);
  assert.ok(unit.includes('0 ft') && unit.includes('5 ft') && unit.includes('0 ft'));
  assert.ok(UI.readoutCandidates({ max: 100 }).includes('100%'));
});
test('hideLabelsUntilNear: "?" until within 15 % of max, passed ones always shown', () => {
  const cfg = { ...CFG, hideLabelsUntilNear: true };
  assert.equal(UI.markerModel(cfg, 10, [])[0].label, '?');
  assert.equal(UI.markerModel(cfg, 15, [])[0].label, 'The stairs flood');
  assert.equal(UI.markerModel(cfg, 10, ['a'])[0].label, 'The stairs flood');
  assert.equal(UI.markerModel({ ...CFG }, 10, [])[0].label, 'The stairs flood');
  assert.equal(UI.markerModel(CFG, 10, [])[0].icon, null);          // "wave" has no existing art: the diamond
  assert.equal(UI.markerModel(CFG, 10, [])[1].icon, 'eye');
});
test('meterText follows doom-model ariaValueText and masks hidden labels', () => {
  assert.equal(UI.meterText(CFG, 40, {}, ['a']), 'Tide: 2 ft. Next: Figures gather at 3 ft.');
  assert.equal(UI.meterText({ ...CFG, hideLabelsUntilNear: true }, 10, {}, []), 'Tide: 1 ft. Next: ? at 2 ft.');
  assert.equal(UI.meterText(CFG, 100, {}, ['a', 'b', 'c']), 'Tide: 5 ft');
});

const A = { l: 1100, r: 1266, t: 14, b: 76 };
const plan = (o) => UI.planLayout({ vw: 1280, vh: 720, z: 1, sq: 8, capW: 64, anchor: A, objectives: { l: 20, r: 300, t: 14, b: 200 }, timer: { l: 560, r: 720, t: 20, b: 108 }, dockTop: 600, ...o });
test('planLayout: V by default, the rail hangs from anchor + 8 z and ends 8 z above the dock', () => {
  const p = plan({ dockTop: 500 });
  assert.equal(p.layout, 'V');
  assert.equal(p.box.t, 84); assert.equal(p.box.b, 492); assert.equal(p.box.r, 1266); assert.equal(p.box.l, 1202);
  const tall = plan({ vh: 1080, dockTop: 960 });
  assert.equal(tall.box.b - tall.box.t, 480);                         // a tall window gets a long bar, not a pole
});
test('planLayout: W2 then W3 on a short wide screen, never moving the timer', () => {
  const short = plan({ z: 3, vh: 600, vw: 900, dockTop: 400, anchor: { l: 600, r: 858, t: 42, b: 228 }, objectives: { l: 60, r: 400, t: 42, b: 300 }, timer: { l: 300, r: 600, t: 60, b: 324 } });
  assert.ok(['W2', 'W3', 'W3-under'].includes(short.layout));
  assert.equal(short.moveTimer, false);
  const w2 = plan({ dockTop: 150, timer: null });
  assert.equal(w2.layout, 'W2'); assert.equal(w2.box.t, 80); assert.equal(w2.box.r, 1266);
  assert.ok(w2.box.r - w2.box.l <= 240);
  const w3 = plan({ dockTop: 150, objectives: { l: 20, r: 1200, t: 14, b: 200 }, timer: null });
  assert.equal(w3.layout, 'W3'); assert.equal(w3.box.l, A.l); assert.equal(w3.box.r, A.r);
});
test('planLayout: the phone strip moves the timer under itself within the limit, else sits under it', () => {
  const phone = { vw: 390, vh: 844, compact: true, anchor: { l: 220, r: 376, t: 14, b: 76 }, objectives: { l: 8, r: 200, t: 14, b: 60 }, timer: { l: 100, r: 290, t: 20, b: 108 }, dockTop: 700 };
  const p = UI.planLayout({ z: 1, sq: 8, capW: 64, ...phone });
  assert.equal(p.layout, 'strip'); assert.equal(p.box.t, 80); assert.equal(p.box.b, 108); assert.equal(p.moveTimer, true);
  assert.equal(UI.planLayout({ z: 1, sq: 10, capW: 64, ...phone }).box.b - 80, 32);        // cyberpunk: 32 px
  const low = UI.planLayout({ z: 2, sq: 8, capW: 64, vw: 844, vh: 390, compact: true, anchor: { l: 600, r: 828, t: 28, b: 152 }, objectives: { l: 16, r: 500, t: 28, b: 120 }, timer: { l: 300, r: 600, t: 40, b: 216 }, dockTop: 390 });
  assert.equal(low.layout, 'strip-low'); assert.equal(low.moveTimer, false);
  assert.equal(UI.planLayout({ z: 1, sq: 8, capW: 64, ...phone, timer: null }).moveTimer, false);
});
test('planLayout: two plans from the same rects are equal (DT4 (h))', () => {
  assert.deepEqual(plan({}), plan({}));
});

// ---- CSS (DT6, reduced motion, skins) ------------------------------------------------------------
const doomCss = cssText('doom-bar.css');
test('DT6: every selector sits under the D3 list, and the layout does not link the file', () => {
  const stripped = doomCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = stripped.match(/[^{}]+(?=\{)/g).map((s) => s.trim()).filter((s) => !/^@|^\d+%|^0%|^100%|^from|^to$/.test(s));
  for (const group of rules) for (const sel of group.split(',').map((x) => x.trim())) {
    assert.match(sel, /(^|[\s\]])(#doom-bar|\.doom-card|\.doom-tip|\.doom-live)\b|^body\.has-doom-top |^\[data-ui-theme="cyberpunk"\] #doom-bar|^#doom-bar/, `selector outside the D3 list: ${sel}`);
  }
  const layout = readFileSync(join(here, '../../app/views/break_escape/games/show.html.erb'), 'utf8');
  assert.ok(!/doom-bar\.css/.test(layout));
});
test('H-n4: the stylesheet link carries the assets version as a cache buster', async () => {
  const r = rig({ assetsVersion: 'abc123' }); await r.ui.ready;
  assert.equal(r.doc.getElementById('doom-bar-css').getAttribute('href'), '/break_escape/css/doom-bar.css?v=abc123');
});
test('the fill is the skin accent (not the health fill), the rail turns the sheen to right, the horizontals do not', () => {
  assert.match(doomCss, /--doom-fill: var\(--ui-accent\)/);
  assert.doesNotMatch(doomCss, /--doom-fill:\s*var\(--ui-bar-fill\)/);
  assert.match(doomCss, /#doom-bar\.doom-bar--rail \.doom-fill \{[^}]*linear-gradient\(to right/);
  assert.doesNotMatch(/#doom-bar\.doom-bar--h \.doom-fill \{[^}]*\}/.exec(doomCss)[0], /to right/);
  assert.match(doomCss, /\[data-ui-theme="cyberpunk"\] #doom-bar\.doom-bar--style-plain \{\s*--doom-fill: var\(--ui-bar-frame\)/);
  assert.match(doomCss, /steps\(8, end\)/);
  assert.match(doomCss, /zoom: var\(--hud-zoom, 1\)/);
});
test('reduced motion: one block removes the step transition, glow, pulse and shake', () => {
  const m = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(doomCss);
  assert.ok(m);
  for (const k of ['transition: none', 'doom-bar--glow', 'doom-bar--shake', 'doom-mark--pulse']) assert.ok(m[1].includes(k), k);
});
test('the phone strip sets the timer rule under body.has-doom-top only', () => {
  assert.match(doomCss, /body\.has-doom-top #scenario-timer-display \{ top: var\(--doom-top-clear, 46px\); \}/);
});

// Contrast (1.4, n4, n5) from the real skin variables
function themes() {
  const css = cssText('ui-themes.css');
  const blocks = css.split(/\/\* ===== Theme: /).slice(1);
  const out = {};
  for (const b of blocks) {
    const name = /^(\w+)/.exec(b)[1];
    const body = b.slice(0, b.indexOf('\n}'));
    const v = (k) => { const x = new RegExp(`--${k}:\\s*([^;]+);`).exec(body); return x ? x[1].trim() : null; };
    out[name] = { accent: v('ui-accent'), track: v('ui-bar-track'), text: v('ui-text'), outline: v('ui-bar-outline'), fill: v('ui-bar-fill'), frame: v('ui-bar-frame') };
  }
  return out;
}
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (h) => { const [r, g, b] = rgb(h).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const hue = (h) => { const [r, g, b] = rgb(h).map((c) => c / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx === mn) return 0; const d = mx - mn; const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (x * 60 + 360) % 360; };
const TIDE = /--doom-fill: (#[0-9a-f]{6});/.exec(doomCss.slice(doomCss.indexOf('doom-bar--style-tide')))[1];
test('contrast in all seven skins, plain and tide: fill 3:1, readout 4.5:1, strip text on its outline 4.5:1, plain differs from the health fill', () => {
  const T = themes();
  assert.equal(Object.keys(T).length, 7);
  for (const [name, t] of Object.entries(T)) {
    const plain = name === 'cyberpunk' ? t.frame : t.accent;
    assert.ok(contrast(plain, t.track) >= 3, `${name} plain fill ${contrast(plain, t.track).toFixed(2)}`);
    assert.ok(contrast(TIDE, t.track) >= 3, `${name} tide fill ${contrast(TIDE, t.track).toFixed(2)}`);
    assert.ok(contrast(t.text, t.track) >= 4.5, `${name} readout ${contrast(t.text, t.track).toFixed(2)}`);
    assert.ok(contrast(t.text, t.outline) >= 4.5, `${name} strip text on outline`);
    const d = Math.abs(hue(plain) - hue(t.fill)); const dd = Math.min(d, 360 - d);
    assert.ok(dd >= 25 || plain.toLowerCase() !== t.fill.toLowerCase(), `${name}: plain fill hue ${dd.toFixed(0)} from the health fill`);
    assert.notEqual(plain.toLowerCase(), t.fill.toLowerCase(), `${name}: plain fill equals the health fill`);
  }
  const cy = T.cyberpunk;
  assert.ok(Math.min(Math.abs(hue(cy.frame) - hue(cy.fill)), 360 - Math.abs(hue(cy.frame) - hue(cy.fill))) > 60, 'cyberpunk plain is a different hue from the pink health fill');
});

// ---- the DOM, aria and events (jsdom: no layout, rects given by hand) ---------------------------------
function rig({ cfg = CFG, shown = true, reduced = false, assetsVersion = null } = {}) {
  const dom = new JSDOM('<!doctype html><html data-ui-theme="general"><body><div id="music-widget-btn-anchor"></div><div id="scenario-timer-display"></div></body></html>', { pretendToBeVisual: true });
  const win = dom.window;
  Object.defineProperty(win, 'innerWidth', { value: 1280, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: 720, configurable: true });
  if (assetsVersion) win.breakEscapeConfig = { assetsVersion };
  win.matchMedia = (q) => ({ matches: reduced && /reduce/.test(q), addEventListener() {}, removeEventListener() {} });
  const R = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
  win.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'music-widget-btn-anchor') return R(1100, 14, 1266, 76);
    if (this.id === 'scenario-timer-display') return R(560, 20, 720, 108);
    if (this.id === 'doom-bar') return R(1202, 84, 1266, 592);
    return this._r ? R(...this._r) : R(0, 0, 40, 16);
  };
  win.getComputedStyle = ((orig) => (el, ps) => { const cs = orig.call(win, el, ps); return new Proxy(cs, { get: (t, k) => (k === 'getPropertyValue' ? (p) => (p === '--ui-square-px' ? '8px' : p === '--hud-zoom' ? '1' : t.getPropertyValue(p)) : (k === 'display' && el.id !== 'doom-bar' ? 'block' : t[k])) }); })(win.getComputedStyle);
  const handlers = new Map();
  const dispatcher = { on: (e, f) => { handlers.set(e, f); }, off: (e) => { handlers.delete(e); }, emit: (e, d) => handlers.get(e)?.(d) };
  let view = { level: 10, crossed: [], recent: [], shown };
  let isShown = shown;
  let hidden = false;
  const handle = { config: cfg, strings: doomStrings(), isHidden: () => hidden, isShown: () => isShown && !hidden, getView: () => ({ ...view, shown: isShown && !hidden }) };
  win.hudLanesRelayout = () => { win.__rl = (win.__rl || 0) + 1; };
  const sounds = [];
  const ui = UI.installDoomBarUI({ handle, dispatcher, doc: win.document, win, loadCss: true, measureText: () => 30, playSound: (n) => sounds.push(n) });
  return { win, doc: win.document, ui, dispatcher, sounds, set: (v) => { view = { ...view, ...v }; }, show: (b) => { isShown = b; }, hide: (b) => { hidden = b; } };
}

test('without a runtime handle the view installs nothing', async () => {
  const dom = new JSDOM('<!doctype html><body></body>');
  assert.equal(UI.installDoomBarUI({ doc: dom.window.document, win: dom.window }), null);
  assert.equal(dom.window.document.querySelector('#doom-bar'), null);
  assert.equal(dom.window.document.getElementById('doom-bar-css'), null);
});

test('structure: a button named "<label>: <readout>, details" with a child meter and the aria values', async () => {
  const r = rig(); await r.ui.ready;
  const bar = r.doc.getElementById('doom-bar');
  assert.equal(bar.tagName, 'BUTTON');
  assert.equal(bar.getAttribute('aria-expanded'), 'false'); assert.equal(bar.getAttribute('aria-controls'), 'doom-card');
  assert.equal(bar.getAttribute('aria-label'), 'Tide: 0 ft, details'.replace('0 ft', '1 ft'));
  const m = bar.querySelector('[role="meter"]');
  assert.ok(m && m !== bar);
  assert.equal(m.getAttribute('aria-label'), 'Tide'); assert.equal(m.getAttribute('aria-valuemin'), '0');
  assert.equal(m.getAttribute('aria-valuemax'), '100'); assert.equal(m.getAttribute('aria-valuenow'), '10');
  assert.equal(m.getAttribute('aria-valuetext'), 'Tide: 1 ft. Next: The stairs flood at 2 ft.');
  // H-m6: the button is described by a hidden span holding the meter's text (the meter inside a button is flattened)
  const sr = r.doc.getElementById(bar.getAttribute('aria-describedby'));
  assert.ok(sr && bar.contains(sr) && sr !== m);
  assert.equal(sr.textContent, 'Tide: 1 ft. Next: The stairs flood at 2 ft.');
  assert.equal(bar.querySelectorAll('[role]').length, 1);            // no element with two roles, one meter
  assert.equal(bar.querySelectorAll('.doom-mark').length, 3);
  assert.ok(r.doc.getElementById('doom-bar-css'));
  assert.equal(r.doc.querySelector('.doom-live').getAttribute('aria-live'), 'polite');
});

test('the cap is sized once from the widest readout and does not change with the level', async () => {
  const r = rig(); await r.ui.ready;
  assert.equal(r.ui.capWidth(), 64);
  const w = r.doc.getElementById('doom-bar').style.getPropertyValue('--doom-cap-w');
  r.set({ level: 100, crossed: ['a', 'b', 'c'] }); r.dispatcher.emit('doom_changed', { initial: false, entries: [] });
  assert.equal(r.doc.getElementById('doom-bar').style.getPropertyValue('--doom-cap-w'), w);
});

test('rises are announced and sounded, drift is silent', async () => {
  const r = rig(); await r.ui.ready;
  const live = r.doc.querySelector('.doom-live');
  r.set({ level: 12 }); r.dispatcher.emit('doom_changed', { level: 12, previous: 10, delta: 2, entries: [], initial: false });
  assert.equal(live.textContent, ''); assert.deepEqual(r.sounds, []);
  assert.equal(r.doc.getElementById('doom-bar').getAttribute('aria-label'), 'Tide: 1 ft, details');
  r.set({ level: 27, recent: [{ source: 'x', amount: 15, reason: 'Wrong call' }] });
  r.dispatcher.emit('doom_changed', { level: 27, previous: 12, delta: 15, entries: [{ source: 'x', amount: 15, reason: 'Wrong call' }], initial: false });
  assert.equal(live.textContent, '', 'H-m5: a loud rise is spoken by its toast, not twice');
  assert.equal(r.doc.querySelector('.doom-delta').textContent, '+1 ft');
  assert.deepEqual(r.sounds, ['alert']);
  r.set({ level: 20 });
  r.dispatcher.emit('doom_changed', { level: 20, previous: 27, delta: -7, entries: [{ source: 'y', amount: -7, reason: 'Lamp lit', quiet: true }], initial: false });
  assert.equal(live.textContent, 'Tide falls. Lamp lit', 'H-m5: a quiet entry has no toast, so the bar speaks it');
  assert.equal(r.doc.querySelector('.doom-delta').textContent, '−0.4 ft');
  assert.deepEqual(r.sounds, ['alert', 'confirm']);
  // a load (initial) is silent
  live.textContent = ''; r.dispatcher.emit('doom_changed', { level: 20, entries: [{ amount: 5, reason: 'r' }], initial: true });
  assert.equal(live.textContent, '');
});

test('a passed threshold is announced once, marked passed (shape as well as colour), a held one is not', async () => {
  const r = rig(); await r.ui.ready;
  const live = r.doc.querySelector('.doom-live');
  r.set({ level: 31, crossed: ['a'] });
  r.dispatcher.emit('doom_threshold', { id: 'a', at: 30, label: 'The stairs flood', toast: '', held: false });
  assert.equal(live.textContent, '', 'H-m5: the mark is spoken by its toast');
  assert.ok(r.doc.querySelector('.doom-mark[data-id="a"]').classList.contains('doom-mark--passed'));
  assert.ok(!r.doc.querySelector('.doom-mark[data-id="b"]').classList.contains('doom-mark--passed'));
  live.textContent = '';
  r.dispatcher.emit('doom_threshold', { id: 'b', at: 60, label: 'Figures gather', held: true });
  assert.equal(live.textContent, '');
});

test('before showWhen: the bar stays hidden and held rises are said once when it shows (n11)', async () => {
  const r = rig({ shown: false }); await r.ui.ready;
  const bar = r.doc.getElementById('doom-bar');
  assert.ok(!bar.classList.contains('doom-bar--on'));
  r.set({ level: 25 });
  r.dispatcher.emit('doom_changed', { level: 25, delta: 15, entries: [{ amount: 15, reason: 'Early', quiet: true }], initial: false });
  assert.equal(r.doc.querySelector('.doom-live').textContent, '');
  r.show(true); r.dispatcher.emit('doom_shown', { level: 25 });
  assert.ok(bar.classList.contains('doom-bar--on'));
  assert.match(r.doc.querySelector('.doom-live').textContent, /Early/);
  assert.equal(bar.getAttribute('aria-label'), 'Tide: 1 ft, details'.replace('1 ft', '1 ft'));
});

test('hideWhen: an open tip and card close, focus leaves, nothing is announced, and the bar comes back', async () => {
  const r = rig({ cfg: { ...CFG, hideWhen: 'case_over' } }); await r.ui.ready;
  const bar = r.doc.getElementById('doom-bar');
  const live = r.doc.querySelector('.doom-live');
  const flip = (visible) => { r.hide(!visible); r.dispatcher.emit('doom_visibility', { hidden: !visible }); };
  bar.focus();
  assert.ok(r.ui.tip.classList.contains('doom-tip--on'));
  flip(false);
  assert.ok(!bar.classList.contains('doom-bar--on'));
  assert.ok(!r.ui.tip.classList.contains('doom-tip--on'));
  assert.notEqual(r.doc.activeElement, bar);
  r.set({ level: 40 });
  r.dispatcher.emit('doom_changed', { level: 40, delta: 30, entries: [{ amount: 30, reason: 'x', quiet: true }], initial: false });
  r.dispatcher.emit('doom_threshold', { id: 'a', at: 30, label: 'The stairs flood', held: false });
  assert.equal(live.textContent, '');
  assert.deepEqual(r.sounds, []);
  assert.equal(r.doc.querySelector('.doom-delta').textContent, '');
  r.ui.openCard();
  assert.ok(!r.ui.card.classList.contains('doom-card--on'));
  flip(true);
  assert.ok(bar.classList.contains('doom-bar--on'));
  assert.equal(live.textContent, '', 'the hidden change is not said late');
  assert.equal(bar.querySelector('[role="meter"]').getAttribute('aria-valuenow'), '40');
  r.ui.openCard();
  r.ui.card.querySelector('.doom-card-collapse').focus();
  flip(false);
  assert.ok(!r.ui.card.classList.contains('doom-card--on'));
  assert.equal(r.doc.activeElement, r.doc.body);
  assert.equal(bar.getAttribute('aria-expanded'), 'false');
});

test('hideWhen true at install: the bar is never switched on', async () => {
  const r = rig({ cfg: { ...CFG, hideWhen: 'case_over' } });
  r.hide(true);
  r.ui.place();
  const bar = r.doc.getElementById('doom-bar');
  assert.ok(!bar.classList.contains('doom-bar--on'));
  await r.ui.ready;
  assert.ok(!bar.classList.contains('doom-bar--on'));
});

test('reduced motion: no glow, pulse or shake classes are added', async () => {
  const r = rig({ reduced: true }); await r.ui.ready;
  r.set({ level: 40, crossed: ['a'] });
  r.dispatcher.emit('doom_changed', { level: 40, delta: 30, entries: [{ amount: 30, reason: 'x' }], initial: false });
  r.dispatcher.emit('doom_threshold', { id: 'a', at: 30, label: 'The stairs flood', held: false });
  const bar = r.doc.getElementById('doom-bar');
  assert.ok(!bar.classList.contains('doom-bar--glow') && !bar.classList.contains('doom-bar--shake'));
  assert.equal(r.doc.querySelectorAll('.doom-mark--pulse').length, 0);
  assert.equal(r.doc.querySelector('.doom-live').textContent, '');   // the toast speaks it (H-m5); the visual cues are what reduced motion drops
  const m = rig({ reduced: false }); await m.ui.ready;
  m.dispatcher.emit('doom_changed', { level: 40, delta: 30, entries: [{ amount: 30, reason: 'x' }], initial: false });
  assert.ok(m.doc.getElementById('doom-bar').classList.contains('doom-bar--glow'));
});

test('the card: label, readout, description, marks with passed state, last three rises; Escape and a second click close it', async () => {
  const r = rig(); await r.ui.ready;
  r.set({ level: 40, crossed: ['a'], recent: [1, 2, 3, 4].map((i) => ({ source: 's' + i, amount: i, reason: 'Reason ' + i })) });
  r.ui.redraw();
  const bar = r.doc.getElementById('doom-bar'); const card = r.doc.getElementById('doom-card');
  bar.click();
  assert.ok(card.classList.contains('doom-card--on')); assert.equal(bar.getAttribute('aria-expanded'), 'true');
  const t = card.textContent;
  for (const s of ['Tide', '2 ft', 'The tide is rising.', 'The stairs flood', 'Passed', 'Figures gather', 'Reason 4', 'Reason 3', 'Reason 2']) assert.ok(t.includes(s), s);
  assert.ok(!t.includes('Reason 1'));
  assert.ok(!/[+−]\d+ Reason/.test(t), 'recent changes are in the gauge\'s unit, never raw points');
  assert.ok(t.includes('+a little Reason 4'), 'a change that rounds to no feet reads as a little');
  r.doc.dispatchEvent(new r.win.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.ok(!card.classList.contains('doom-card--on')); assert.equal(bar.getAttribute('aria-expanded'), 'false');
  bar.click(); bar.click();
  assert.ok(!card.classList.contains('doom-card--on'));
});

test('the card takes the game\'s "MORE BELOW" cue: last child on every rebuild, shown only while it overflows, any screen size', async () => {
  const { attachMoreBelowCue } = await imp('utils/scroll-cue.js');
  const r = rig(); await r.ui.ready;
  r.win.attachMoreBelowCue = attachMoreBelowCue;
  const bar = r.doc.getElementById('doom-bar'); const card = r.doc.getElementById('doom-card');
  let height = 400;
  Object.defineProperty(card, 'scrollHeight', { get: () => height, configurable: true });
  Object.defineProperty(card, 'clientHeight', { get: () => 273, configurable: true });
  r.ui.redraw(); bar.click();
  const cue = card.querySelector('.scroll-cue-below');
  assert.equal(cue.textContent, 'MORE BELOW');
  assert.equal(card.lastElementChild, cue);
  assert.equal(cue.style.display, 'block');
  assert.equal(cue.style.borderRadius, '');
  bar.click(); height = 200; bar.click();
  assert.equal(card.querySelectorAll('.scroll-cue-below').length, 1);
  assert.equal(card.lastElementChild, cue);
  assert.equal(cue.style.display, 'none');
});

test('the card adds the personal-quests "Below now" lines only when the deduction runtime offers them (escaped), and nothing otherwise', async () => {
  const r = rig(); await r.ui.ready;
  r.set({ level: 40, crossed: [], recent: [] });
  const bar = r.doc.getElementById('doom-bar'); const card = r.doc.getElementById('doom-card');
  r.ui.redraw(); bar.click();
  assert.ok(!card.textContent.includes('Below now'));
  bar.click();
  r.win.deductionRuntime = { belowNow: () => ({ tierLine: 'Below now: WAKING', because: 'Harder because: 1 innocent knocked out <b>x</b>' }) };
  bar.click();
  assert.ok(card.textContent.includes('Below now: WAKING'));
  assert.ok(card.textContent.includes('Harder because: 1 innocent knocked out <b>x</b>'));
  assert.equal(card.querySelectorAll('b').length, 0);
  bar.click();
  r.win.deductionRuntime = { belowNow: () => { throw new Error('gone'); } };
  bar.click();
  assert.ok(!card.textContent.includes('Below now'));
});

test('placing asks the lanes to relayout (n1) and the phone strip sets the timer class only when it moves it', async () => {
  const r = rig(); await r.ui.ready;
  assert.ok(r.win.__rl >= 1);
  assert.equal(r.ui.layout().layout, 'V');
  assert.ok(!r.doc.body.classList.contains('has-doom-top'));
  r.ui.destroy();
  assert.equal(r.doc.getElementById('doom-bar'), null);
  assert.ok(!r.doc.body.classList.contains('has-doom-top'));
});

test('the module does nothing at import: no doomBarUI global, no node', async () => {
  const dom = new JSDOM('<!doctype html><body></body>');
  assert.equal(dom.window.doomBarUI, undefined);
  assert.equal(dom.window.document.querySelector('#doom-bar'), null);
});

test('threshold markers: a real diamond element at the threshold\'s fraction, label on it, no text content', async () => {
  const r = rig(); await r.ui.ready;
  const a = r.doc.querySelector('.doom-mark[data-id="a"]');
  const b = r.doc.querySelector('.doom-mark[data-id="b"]');
  assert.equal(a.style.getPropertyValue('--at'), '0.3'); assert.equal(b.style.getPropertyValue('--at'), '0.6');
  const g = a.querySelector('.doom-glyph');
  assert.ok(g && g.dataset.label === 'The stairs flood' && g.textContent === '');   // a shape, never a character
  assert.ok(a.querySelector('.doom-notch'));
  // the stylesheet draws it as a 10 px square turned 45 degrees (14 px across), centred on the rail and the strip
  assert.match(doomCss, /#doom-bar \.doom-glyph::before \{[^}]*width: 10px; height: 10px;[^}]*rotate\(45deg\)/);
  assert.match(doomCss, /doom-bar--rail \.doom-glyph \{ left: calc\(50% - 8px\)/);
  assert.doesNotMatch(doomCss, /doom-bar--strip \.doom-glyph \{ display: none/);
});

test('owner pick doom_bar_look: the rail icons are larger, the skull largest, and the label runs sideways up the track', async () => {
  const r = rig(); await r.ui.ready;
  assert.match(doomCss, /doom-bar--rail \.doom-glyph\[data-icon\] \{ width: 24px; height: 24px; left: calc\(50% - 12px\); top: -12px; \}/);
  assert.match(doomCss, /doom-bar--rail \.doom-glyph\[data-icon="skull"\] \{ width: 28px; height: 28px; left: calc\(50% - 14px\); top: -14px; \}/);
  const label = doomCss.match(/#doom-bar\.doom-bar--rail \.doom-label \{[^}]*\}/);
  assert.ok(label, 'a rail label rule');
  assert.match(label[0], /display: block/); assert.match(label[0], /writing-mode: vertical-rl/); assert.match(label[0], /rotate\(180deg\)/);
  assert.equal(r.doc.querySelector('#doom-bar .doom-label').textContent, 'Tide');
  assert.match(doomCss, /doom-bar--strip \.doom-glyph \{ top: calc\(100% - 13px\)/);   // the phone strip's marks are unchanged
});

test('delta chip: shown in the bar\'s own units, never raw tenths', () => {
  const unit = { max: 200, display: { format: 'unit', unit: 'ft', scale: 0.1, decimals: 1 } };
  assert.equal(UI.deltaText(unit, -15), '−1.5 ft');
  assert.equal(UI.deltaText(unit, 20), '+2.0 ft');
  assert.equal(UI.deltaText(unit, 5), '+0.5 ft');
  assert.equal(UI.deltaText({ max: 200, display: { format: 'unit', unit: 'ft', scale: 0.01, decimals: 0 } }, 5), '+0.1 ft', 'a sub-precision change still shows');
  assert.equal(UI.deltaText({ max: 50, display: {} }, 5), '+10%');
  assert.equal(UI.deltaText({ max: 50, display: { format: 'value' } }, -5), '−5');
});

test('delta chip fades after a short time and clears on drift', async () => {
  const { mock } = await import('node:test');
  const r = rig(); await r.ui.ready;
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const chip = r.doc.querySelector('.doom-delta');
    r.dispatcher.emit('doom_changed', { level: 27, entries: [{ amount: 15, reason: 'x' }], initial: false });
    assert.ok(chip.classList.contains('doom-delta--show'));
    mock.timers.tick(3000);
    assert.ok(!chip.classList.contains('doom-delta--show'), 'faded by timer');
    assert.equal(chip.textContent, '');
    r.dispatcher.emit('doom_changed', { level: 30, entries: [{ amount: 15, reason: 'x' }], initial: false });
    assert.ok(chip.classList.contains('doom-delta--show'));
    r.dispatcher.emit('doom_changed', { level: 31, entries: [], initial: false });
    assert.ok(!chip.classList.contains('doom-delta--show'), 'next (drift) change clears the stale chip');
  } finally { mock.timers.reset(); }
});

// R1 m5: a timer that hud-lanes moved off an open panel is measured at its CSS spot, not where it was put
test('the bar measures the timer where the CSS puts it while hud-lanes has it moved away, and leaves the placement as it was', async () => {
  const r = rig(); await r.ui.ready;
  const t = r.doc.getElementById('scenario-timer-display');
  t.setAttribute('data-hud-away', 'right');
  t.style.left = '1000px'; t.style.top = '400px'; t.style.transform = 'none';
  const seen = [];
  const proto = r.win.Element.prototype;
  const orig = proto.getBoundingClientRect;
  proto.getBoundingClientRect = function () {
    if (this.id === 'scenario-timer-display') seen.push([this.style.left, this.style.top, this.style.transform]);
    return orig.call(this);
  };
  r.win.dispatchEvent(new r.win.Event('resize'));
  await new Promise(res => setTimeout(res, 120));
  assert.ok(seen.length >= 1, 'the bar measured the timer');
  assert.deepEqual(seen[0], ['', '', ''], 'measured with the inline placement cleared');
  assert.deepEqual([t.style.left, t.style.top, t.style.transform], ['1000px', '400px', 'none'], 'placement put back');
  r.ui.destroy();
});

// Review R1 m3 (banners): beside the open objectives sheet (sideways) hud-lanes caps the timer's width
// (placeTimerBySheet, data-hud-away="sheet"). The bar measures it at its CSS width, so opening the sheet
// never changes the strip (DT4 (d)), and the cap is put back after
test('with the objectives sheet open the bar measures the timer without the sheet\'s width cap, and puts the cap back', async () => {
  const r = rig(); await r.ui.ready;
  const t = r.doc.getElementById('scenario-timer-display');
  t.setAttribute('data-hud-away', 'sheet');
  t.style.maxWidth = '180px';
  const seen = [];
  const proto = r.win.Element.prototype;
  const orig = proto.getBoundingClientRect;
  proto.getBoundingClientRect = function () {
    if (this.id === 'scenario-timer-display') seen.push(this.style.maxWidth);
    return orig.call(this);
  };
  r.win.dispatchEvent(new r.win.Event('resize'));
  await new Promise(res => setTimeout(res, 120));
  assert.ok(seen.length >= 1, 'the bar measured the timer');
  assert.equal(seen[0], '', 'measured at its CSS width');
  assert.equal(t.style.maxWidth, '180px', 'the sheet\'s cap put back');
  proto.getBoundingClientRect = orig;
  r.ui.destroy();
});

// Tide proof, 22 Dec: at 844x390 the Block and Punch buttons (above every HUD panel) covered the card's last lines
test('the card opens clear of the Block and Punch buttons: beside them when there is room, else ending above them', async () => {
  const r = rig(); await r.ui.ready;
  const card = r.doc.getElementById('doom-card'); const bar = r.doc.getElementById('doom-bar');
  const btns = r.doc.createElement('div'); btns.id = 'combat-buttons'; r.doc.body.append(btns);
  const px = (v) => parseFloat(v);
  bar.classList.remove('doom-bar--rail');
  card._r = [0, 0, 260, 270];   // the rig's bar box ends at y 592 and x 1266, so the card lands at 942 to 1202, clamped to the screen
  btns._r = [1100, 640, 1250, 704];
  bar.click();
  assert.equal(px(card.style.left) + 260, 1100 - 14, 'beside the buttons'); assert.equal(card.style.maxHeight, '');
  bar.click();
  btns._r = [200, 640, 1250, 704];   // no room to the left of them
  bar.click();
  assert.equal(px(card.style.top) + px(card.style.maxHeight), 640 - 14, 'ends above the buttons');
  bar.click();
  btns._r = [20, 640, 170, 704];   // clear of the card: nothing moves
  bar.click();
  assert.equal(card.style.maxHeight, '');
  r.ui.destroy();
});

test('item 6: the notify lane keeps off the open doom card', () => {
  const lane = { left: 16, top: 70, width: 812, maxHeight: 200 };
  assert.equal(L.laneClearOfCard(lane, null), lane, 'card closed: the lane is as it was');
  // 844x390: the card hangs under the bar at the right, so the lane ends LANE_GAP short of it
  assert.deepEqual(L.laneClearOfCard(lane, { left: 570, right: 830, top: 50, bottom: 320 }), { ...lane, width: 546 });
  // a card at the left: the lane starts right of it
  assert.deepEqual(L.laneClearOfCard(lane, { left: 10, right: 270, top: 50, bottom: 320 }), { ...lane, left: 278, width: 550 });
  // a phone held upright: no room beside, so under the card
  const narrow = { left: 16, top: 70, width: 358, maxHeight: 500 };
  assert.deepEqual(L.laneClearOfCard(narrow, { left: 110, right: 370, top: 50, bottom: 300 }), { ...narrow, top: 308, maxHeight: 262 });
  const src = readFileSync(join(js, 'ui/doom-bar-ui.js'), 'utf8');
  assert.match(src, /function openCard\(\).*hudLanesRelayout/);
  assert.match(src, /function closeCard\(\).*hudLanesRelayout/);
});

test('item 7: the lanes end left of the change chip while it shows beside the rail', () => {
  const measure = (chip) => {
    const doc = new JSDOM(`<div id="doom-bar" class="doom-bar--rail"><span class="doom-delta ${chip}"></span></div>`).window.document;
    doc.getElementById('doom-bar').getBoundingClientRect = () => ({ left: 1203, right: 1264, top: 87, bottom: 560, width: 61, height: 473 });
    doc.querySelector('.doom-delta').getBoundingClientRect = () => ({ left: 1142, right: 1196, top: 94, bottom: 110, width: 54, height: 16 });
    return L.measureHud(doc, { innerWidth: 1280, innerHeight: 720 });
  };
  const m = measure('doom-delta--show');
  assert.equal(m.rightRailLeft, 1142);
  const lane = L.computeLanes(m).notify;
  assert.ok(lane.left + lane.width <= 1142 - L.LANE_GAP, 'the toast ends left of the chip');
  assert.equal(measure('').rightRailLeft, 1203, 'no chip: the lanes are where they were');
});

test('item 7: the lanes start under the change chip while it shows below a horizontal bar', () => {
  const measure = (form, chip) => {
    const dom = new JSDOM(`<div id="doom-bar" class="doom-bar--${form}"><span class="doom-delta ${chip}"></span></div>`);
    const doc = dom.window.document;
    doc.getElementById('doom-bar').getBoundingClientRect = () => ({ left: 10, right: 834, top: 82, bottom: 104, width: 824, height: 22 });
    doc.querySelector('.doom-delta').getBoundingClientRect = () => ({ left: 782, right: 836, top: 110, bottom: 126, width: 54, height: 16 });
    return L.measureHud(doc, { innerWidth: 844, innerHeight: 390 }).topBarBottom;
  };
  assert.equal(measure('h', 'doom-delta--show'), 126);
  assert.equal(measure('h', ''), 104, 'no chip: the lanes are where they were');
  assert.notEqual(measure('rail', 'doom-delta--show'), 126, 'the rail chip sits beside the rail');
  const src = readFileSync(join(js, 'ui/doom-bar-ui.js'), 'utf8');
  assert.match(src, /if \(was\) W\.hudLanesRelayout/);
  assert.match(src, /classList\.add\('doom-delta--show'\);\s+W\.hudLanesRelayout/);
});
