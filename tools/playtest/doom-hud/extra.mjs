// cap-fit per skin (R5-M1), dynamic row (n1), contrast row, with fonts loaded
// Cap-fit per skin (R5-M1) and the dynamic row (n1) with fonts loaded. Usage: node extra.mjs
import { launch, PAGE } from './harness.mjs';
const { browser, ctx } = await launch();
const SKINS = ['general', 'spy', 'cyberpunk', 'crt', 'eldritch', 'circuit', 'secops'];
const CFGS = {
  percent: { label: 'Tide', max: 100, start: 10, display: { format: 'percent' }, thresholds: [] },
  unit: { label: 'Tide', max: 100, start: 10, display: { format: 'unit', unit: 'ft', scale: 0.05, decimals: 0 }, thresholds: [] },
  band: { label: 'Tide', max: 100, start: 0, display: { format: 'band', bands: [{ from: 0, label: 'Swelling' }, { from: 30, label: 'CRITICAL' }, { from: 60, label: 'Exposed' }, { from: 90, label: 'WWWWWWWW' }] }, thresholds: [] }
};
let bad = 0, rows = 0;
for (const skin of SKINS) for (const [kind, cfg] of Object.entries(CFGS)) for (const z of [1, 2]) {
  const p = await ctx.newPage(); await p.setViewportSize({ width: 1920, height: 1080 }); await p.goto(PAGE);
  const r = await p.evaluate(async ({ skin, cfg, z }) => {
    const de = document.documentElement; de.dataset.uiTheme = skin; de.style.setProperty('--hud-zoom', z);
    const ui = await import('/break_escape/js/ui/doom-bar-ui.js');
    let level = cfg.start;
    const handle = { config: cfg, strings: {}, isShown: () => true, getView: () => ({ level, crossed: [], recent: [], shown: true }) };
    window.hudLanesRelayout = () => {};
    const inst = ui.installDoomBarUI({ handle });
    await new Promise((res) => { const l = document.getElementById('doom-bar-css'); if (l.sheet) res(); else l.addEventListener('load', res); });
    await inst.ready; inst.place();
    const capW = inst.capWidth();
    const probes = cfg.display.format === 'band' ? cfg.display.bands.map((b) => b.label) : (cfg.display.format === 'unit' ? ['0 ft', '2 ft', '5 ft'] : ['100%', '10%', '0%']);
    const levels = cfg.display.format === 'band' ? [0, 30, 60, 90] : [0, cfg.start, cfg.max];
    const cut = []; const el = document.querySelector('#doom-bar .doom-readout');
    for (const lv of levels) { level = lv; inst.redraw(); if (el.scrollWidth > el.clientWidth + 0.5) cut.push(`${el.textContent}(${el.scrollWidth}>${el.clientWidth})`); }
    level = cfg.start; inst.redraw();
    const capW2 = inst.capWidth();
    const font = getComputedStyle(el).fontFamily;
    return { capW, capW2, cut, font, loaded: document.fonts.status, cssW: parseFloat(getComputedStyle(document.getElementById('doom-bar')).width) };
  }, { skin, cfg, z });
  rows++;
  const fail = [];
  if (r.cut.length) fail.push('cut:' + r.cut.join(','));
  if (r.capW < 64 || r.capW > 128) fail.push('range');
  if (r.capW !== r.capW2) fail.push('changed');
  if (fail.length) bad++;
  console.log(`cap-fit ${skin} ${kind} z=${z}: cap=${r.capW} ${r.loaded} ${fail.join(' ') || 'ok'}`);
  await p.close();
}
// dynamic row: Punch and Block hidden then shown, rail placed
{
  const p = await ctx.newPage(); await p.setViewportSize({ width: 1280, height: 720 }); await p.goto(PAGE);
  const r = await p.evaluate(async () => {
    const ui = await import('/break_escape/js/ui/doom-bar-ui.js');
    const hud = await import('/break_escape/js/ui/hud-lanes.js');
    const cfg = { label: 'Tide', max: 100, start: 10, display: { format: 'percent' }, thresholds: [] };
    let n = 0; window.hudLanesRelayout = () => { n++; };
    const handle = { config: cfg, strings: {}, isShown: () => true, getView: () => ({ level: 10, crossed: [], recent: [], shown: true }) };
    const inst = ui.installDoomBarUI({ handle });
    await new Promise((res) => { const l = document.getElementById('doom-bar-css'); if (l.sheet) res(); else l.addEventListener('load', res); });
    await inst.ready;
    const frames = (k) => new Promise((res) => { let i = 0; const f = () => (++i >= k ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const bottom = () => document.getElementById('doom-bar').getBoundingClientRect().bottom;
    const dock = () => hud.measureHud(document, window).dockTop;
    await frames(3);
    const cb = document.getElementById('combat-buttons');
    cb.style.bottom = '200px'; cb.style.display = 'none'; await frames(3);
    const without = { bottom: bottom(), dock: dock(), n };
    cb.style.display = ''; await frames(3);
    const withCb = { bottom: bottom(), dock: dock(), n };
    cb.style.display = 'none'; await frames(3);
    const back = { bottom: bottom(), dock: dock(), n };
    return { withCb, without, back };
  });
  const ok = (s) => Math.abs(s.bottom - (s.dock - 8)) < 1.5 || s.bottom <= s.dock - 8 + 0.5;
  const f = [];
  if (!(r.withCb.dock < r.without.dock)) f.push('setup: Punch and Block are not the dock top');
  if (!ok(r.withCb) || !ok(r.without) || !ok(r.back)) f.push('rail bottom does not follow the dock');
  if (!(r.without.bottom > r.withCb.bottom + 1)) f.push('rail did not follow Punch and Block showing');
  if (!(r.back.bottom > r.withCb.bottom + 1)) f.push('rail did not follow them hiding');
  if (!(r.withCb.n > r.without.n && r.back.n > r.withCb.n)) f.push('hudLanesRelayout not called on the change');
  console.log('dynamic', JSON.stringify(r), f.join('; ') || 'ok'); if (f.length) bad++; rows++;
}
console.log(`extra rows=${rows} failing=${bad}`);
await browser.close();
process.exit(bad ? 1 : 0);
