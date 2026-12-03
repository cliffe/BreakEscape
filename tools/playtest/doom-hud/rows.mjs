// DT4 rows (a)-(i) for the real doom-bar-ui.js + doom-bar.css + hud-lanes.js, fonts loaded.
// DT4 rows (a) to (i) for ui/doom-bar-ui.js + css/doom-bar.css + ui/hud-lanes.js: the real CSS in headless Chromium,
// fonts loaded, the real measureHud and computeLanes. Prints one line per row and a summary; exit 1 on a failure
// outside the named baselines. Usage: node rows.mjs [themes, default general,cyberpunk]
import { launch, PAGE } from './harness.mjs';
import { LANE_GAP } from '../../../public/break_escape/js/ui/hud-lanes.js';
const { browser, ctx } = await launch();
const X = (p, q) => !!p && !!q && p.l < q.r - 0.01 && q.l < p.r - 0.01 && p.t < q.b - 0.01 && q.t < p.b - 0.01;
const themes = (process.argv[2] || 'general,cyberpunk').split(',');
const CFG = { label: 'Tide', description: 'The tide is rising.', style: 'plain', max: 100, start: 10, display: { format: 'unit', unit: 'ft', scale: 0.05, decimals: 0 },
  thresholds: [{ id: 'a', at: 30, label: 'The stairs flood', icon: 'wave' }, { id: 'b', at: 60, label: 'Figures gather', icon: 'eye' }, { id: 'c', at: 100, label: 'The rite begins', icon: 'skull' }] };

async function row(o) {
  const p = await ctx.newPage();
  await p.setViewportSize({ width: o.w, height: o.h });
  await p.goto(PAGE);
  await p.evaluate(() => document.fonts.ready);
  const r = await p.evaluate(async ({ o, CFG }) => {
    const de = document.documentElement;
    de.style.setProperty('--hud-zoom', o.z); de.dataset.uiTheme = o.theme;
    if (!o.vm) document.querySelector('.vm-controls-hud-btn').remove();
    if (o.timer === 'none') document.querySelector('#scenario-timer-display').remove();
    if (o.timer === 'hidden') document.querySelector('#scenario-timer-display').classList.add('hidden');
    if (!o.combat) document.querySelector('#combat-buttons').remove();
    if (o.compact) { document.body.classList.add('hud-compact'); document.querySelector('.objectives-panel').classList.add('collapsed'); }
    const R = (e) => { if (typeof e === 'string') e = document.querySelector(e); if (!e) return null; const x = e.getBoundingClientRect(); if (x.width <= 0 || x.height <= 0) return null; return { l: x.left, r: x.right, t: x.top, b: x.bottom }; };
    const hud = await import('/break_escape/js/ui/hud-lanes.js');
    const ui = await import('/break_escape/js/ui/doom-bar-ui.js');
    const lanesOf = () => { const m = hud.measureHud(document, window); m.notifyContent = 9999; m.messageContent = 9999; return { m, L: hud.computeLanes(m) }; };
    const base = lanesOf();
    const timer0 = R('#scenario-timer-display');
    window.__relayouts = 0; window.hudLanesRelayout = () => { window.__relayouts++; };
    let level = 40;
    const handle = { config: CFG, strings: {}, isShown: () => true, getView: () => ({ level, crossed: ['a'], recent: [], shown: true }) };
    const inst = ui.installDoomBarUI({ handle, dispatcher: null });
    await new Promise((res) => { const l = document.getElementById('doom-bar-css'); if (l.sheet) res(); else l.addEventListener('load', res); });
    await inst.ready; inst.place();
    const bar = R('#doom-bar');
    const after = lanesOf();
    const o2 = R('.objectives-panel'), t = R('#scenario-timer-display'), a = R('#music-widget-btn-anchor'), cb = R('#combat-buttons'), inv = R('#inventory-container');
    const layout = inst.layout();
    const lay1 = layout.layout; const timerTop1 = t && t.t;
    inst.place(); const t2 = R('#scenario-timer-display');
    const lay2 = inst.layout().layout; const timerTop2 = t2 && t2.t;
    // (d) the objectives panel collapsing or expanding
    const op = document.querySelector('.objectives-panel');
    op.classList.toggle('collapsed'); inst.place(); const lay3 = inst.layout().layout; op.classList.toggle('collapsed'); inst.place();
    const cap = document.querySelector('#doom-bar .doom-cap');
    const trackEl = document.querySelector('#doom-bar .doom-track');
    const track = R(trackEl);
    return { base: { L: base.L, m: base.m }, after: { L: after.L, m: after.m }, bar, o: o2, t, a, cb, inv, timer0, layout, lay1, lay2, lay3, timerTop1, timerTop2,
      hasTop: document.body.classList.contains('has-doom-top'), capW: inst.capWidth(), track, hudTimer: !!document.querySelector('#scenario-timer-display'),
      dockTop: after.m.dockTop, relayouts: window.__relayouts, vw: innerWidth, vh: innerHeight, sq: parseFloat(getComputedStyle(de).getPropertyValue('--ui-square-px')) };
  }, { o, CFG });
  await p.close();
  return r;
}

const rows = [];
const sizes = [[900, 600], [1000, 700], [1100, 700], [1280, 720], [1920, 1080]];
for (const theme of themes) for (const timer of ['shown', 'hidden', 'none']) for (const combat of [false, true]) for (const vm of [false, true]) {
  for (const [w, h] of sizes) for (const z of [1, 1.5, 2, 3]) rows.push({ theme, timer, combat, vm, w, h, z, compact: false });
  for (const [w, h] of [[390, 844], [800, 600], [844, 390]]) for (const z of [1, 1.5, 2]) rows.push({ theme, timer, combat, vm: false, w, h, z, compact: true });
}
const out = []; let bad = 0, base = 0; const tally = {};
const only = process.argv[3] ? process.argv[3] : null;
for (const o of rows) {
  const r = await row(o);
  const { bar, layout } = r; const L = layout.layout; const z = o.z; const fails = [];
  tally[L] = (tally[L] || 0) + 1;
  const A = r.after.L, B0 = r.base.L;
  const name = `${o.theme} tim=${o.timer} cb=${+o.combat} vm=${+o.vm} ${o.w}x${o.h} z=${o.z}`;
  // (a)
  for (const [k, q] of [['obj', r.o], ['tim', r.t], ['anc', r.a], ['combat', r.cb], ['inv', r.inv]]) if (X(bar, q)) fails.push('a:' + k);
  // (b)
  if (!(bar.l >= -0.5 && bar.t >= -0.5 && bar.r <= o.w + 0.5 && bar.b <= o.h + 0.5)) fails.push('b:viewport');
  if (L === 'V') { if (bar.b > r.dockTop - 8 * z + 0.5) fails.push('b:dock'); if (r.track.b - r.track.t < 120 * z - 0.5) fails.push('b:track'); }
  else if (bar.b > 120 * z + 0.5) fails.push('b:over120');
  // (c)
  const nR = A.notify.left + A.notify.width; const rail = L === 'V';
  if (rail) {
    if (A.notify.top !== B0.notify.top) fails.push('c:notify-top');
    if (nR > bar.l - LANE_GAP + 0.5) fails.push('c:notify-right');
    const msgL = A.message.left, msgR = A.message.left + A.message.width;
    if (msgR > bar.l - LANE_GAP + 0.5 && msgR > bar.l) fails.push('c:message');
  } else if (L !== 'strip' && L !== 'strip-low') {
    if (A.notify.top < Math.round(bar.b) + LANE_GAP - 1) fails.push('c:notify-under-bar');
  }
  // (d)
  if (r.lay1 !== r.lay3) fails.push('d:collapse');
  // (e) the timer never moves in a wide layout
  if (!o.compact && r.t && r.timer0 && Math.abs(r.t.t - r.timer0.t) > 0.5) fails.push('e:timer');
  if (!o.compact && r.hasTop) fails.push('e:class');
  // (g) phone with a timer
  if (o.compact && r.hudTimer && !L.endsWith('low')) { if (A.notify.top < Math.round(r.t.b) + LANE_GAP - 1) fails.push('g:notify-vs-timer'); if (r.t.t < bar.b - 0.5) fails.push('g:timer-over-strip'); }
  if (o.compact && r.hudTimer && L === 'strip' && !r.hasTop) fails.push('g:class');
  if (o.compact && r.t && r.t.b > o.h - 8 + 0.5) fails.push('g:timer-offscreen');
  // (h)
  if (r.lay1 !== r.lay2 || r.timerTop1 !== r.timerTop2) fails.push('h:relayout');
  // (i) with the rail absent the measured value is vw
  if (r.base.m.rightRailLeft !== o.w) fails.push('i:default');
  if (L !== 'V' && r.after.m.rightRailLeft !== o.w) fails.push('i:no-rail');
  if (L === 'V' && Math.abs(r.after.m.rightRailLeft - bar.l) > 0.5) fails.push('i:rail-left');
  if (!(r.relayouts >= 1)) fails.push('n1:no-relayout-call');
  out.push({ name, L, fails, bar: [bar.l, bar.t, bar.r, bar.b].map(Math.round), capW: r.capW });
  console.log(`${name}: ${L} [${[bar.l, bar.t, bar.r, bar.b].map(Math.round)}] cap=${r.capW} ${fails.join(' ') || 'ok'}`);
}
// Baselines, by name (design 1.1 rev 5.1 n6): W3 and W3-under (the anchor already over the objectives, and the
// pill meets the strip or Punch and Block; W3-under sits below the half-height line that measureHud reads,
// so the notify lane cannot go under it), and the 844x390 zoom 2 phone rows (the HUD is degenerate there).
const isBaseline = (x) => {
  if (x.L === 'W3') return x.fails.every((f) => f.startsWith('a:'));
  if (x.L === 'W3-under') return x.fails.every((f) => f.startsWith('a:') || f === 'b:over120' || f === 'c:notify-under-bar');
  if (/ 844x390 z=2$/.test(x.name)) return x.fails.every((f) => f.startsWith('a:') || f === 'b:over120');
  return false;
};
const failing = out.filter((x) => x.fails.length);
const baseRows = failing.filter(isBaseline); const real = failing.filter((x) => !isBaseline(x));
const bn = {}; for (const x of baseRows) { const k = x.L === 'W3' || x.L === 'W3-under' ? x.L : `${x.L} 844x390 z=2`; bn[k] = (bn[k] || 0) + 1; }
for (const x of real) console.log('FAIL', x.name, x.L, x.fails.join(' '));
console.log(`rows=${out.length} failures_outside_baselines=${real.length} baselines=${baseRows.length} ${JSON.stringify(bn)} layouts=${JSON.stringify(tally)}`);
import fs from 'node:fs';
if (process.env.DOOM_HUD_OUT) fs.writeFileSync(process.env.DOOM_HUD_OUT, JSON.stringify(out));
await browser.close();
process.exit(real.length ? 1 : 0);
