/**
 * The doom bar's view (DOOM_BAR_DESIGN.md 1.1 to 1.4; DB-D2).
 *
 * Draws the bar the runtime (systems/doom-bar.js, DB-D1) keeps: the health bar's art skin, a vertical
 * rail on the right, horizontal fallbacks on short wide screens, a strip on phones. It owns no level and
 * runs no clock: it reads `window.doomBar.getView()` and the dispatcher's `doom_changed`,
 * `doom_threshold`, `doom_shown` and `doom_visibility` events. Toasts are the runtime's (gameAlert); this view announces
 * rises, falls and passed marks in one polite live region and never announces drift.
 *
 * Importing this module does nothing (D2). `installDoomBarUI` returns null unless a doom handle exists,
 * and it is the only thing that loads doom-bar.css (D3) or sets `body.has-doom-top`.
 *
 * The one call to add after `installDoomBar` (DB-D1's install line in core/game.js):
 *   import('../ui/doom-bar-ui.js').then((m) => m.installDoomBarUI()).catch(() => {});
 */

import { isCompactViewport, dockTopOf } from './hud-lanes.js';
import { readout, ariaValueText } from '../systems/doom-model.js';
import { fillDoom } from '../systems/doom-strings.js';

export const CAP_MIN = 64;               // CSS px: the readout cap's width, clamped 64 to 128 (R5-M1)
export const CAP_MAX = 128;
export const TRACK_MIN = 120;            // x zoom: the shortest rail track
export const RAIL_MAX = 480;             // x zoom: the longest rail
export const H_MAX = 240;                // x zoom: the widest horizontal bar
export const W2_MIN = 96;                // x zoom: under this W2 gives way to W3
export const NOLABEL_UNDER = 160;        // x zoom: under this W2 drops its label
export const NEAR = 0.15;                // hideLabelsUntilNear: within 15 % of max below the mark
export const COLLAPSE_KEY = 'be_doom_bar_collapsed';

const ICON_KEYS = ['skull', 'alarm', 'eye', 'door'];

// ------------------------------------------------------------------------------------- pure helpers

/** The cap's width in CSS px for the widest readout's text width: text box plus frame and padding, 64 to 128. */
export function capWidthFor(textWidth, squarePx = 8) {
  const w = Math.ceil(Number(textWidth) || 0) + 2 * squarePx + 4 + 1;
  return Math.max(CAP_MIN, Math.min(CAP_MAX, w));
}

/** Every readout the mission can show (R5-M1): band labels, the value at 0 and max, "100%", the start. */
export function readoutCandidates(cfg) {
  const d = (cfg && cfg.display) || {};
  const max = Number(cfg && cfg.max) || 100;
  const out = new Set();
  for (const lv of [0, Number(cfg && cfg.start) || 0, max]) out.add(readout(d, lv, max));
  if (d.format === 'band') for (const b of d.bands || []) out.add(String(b.label || ''));
  if (!d.format || d.format === 'percent') out.add('100%');
  return [...out].filter((s) => s !== '');
}

/** The delta chip's text in the bar's own display units: "−1.5 ft" for a unit bar, "+5%" for a percent bar. */
export function deltaText(cfg, net) {
  const d = (cfg && cfg.display) || {};
  const max = Number(cfg && cfg.max) || 100;
  const sign = net >= 0 ? '+' : '−';
  const a = Math.abs(net);
  if (d.format === 'unit') {
    const scale = Number.isFinite(Number(d.scale)) ? Number(d.scale) : 1;
    let dec = Number.isFinite(Number(d.decimals)) ? Number(d.decimals) : 0;
    let v = a * scale;
    // a change that rounds to nothing at the bar's own precision still shows (one more place, at most two)
    while (a > 0 && Number(v.toFixed(dec)) === 0 && dec < 2) dec += 1;
    return `${sign}${v.toFixed(dec)}${d.unit ? ' ' + d.unit : ''}`;
  }
  if (d.format === 'value' || d.format === 'band') return `${sign}${a}`;
  return `${sign}${Math.round((a * 100) / max)}%`;
}

function topicCase() {
  const tc = globalThis.window?.gameScenario?.social?.deduction?.topicClues;
  return !!tc && typeof tc === 'object';
}

/** A mark in the card and tooltip: "High water (100%)"; in a topic case, ahead of it, its line or the number alone. */
export function markWords(cfg, m) {
  const at = readout(cfg.display, m.at, Number(cfg.max) || 100);
  if (!m.passed && topicCase()) return m.label || at;
  return `${m.label} (${at})`;
}

/** A threshold's label as the bar shows it: "?" until near when hideLabelsUntilNear (a passed one is always shown). */
export function markLabel(cfg, t, level, passed) {
  // topic cases: a mark ahead is never named (it read as "now"): the mission's own line, or nothing
  if (!passed && topicCase()) return cfg.strings?.markAhead?.[t.id] || '';
  if (!cfg.hideLabelsUntilNear || passed) return t.label || t.id;
  return level >= t.at - NEAR * cfg.max ? (t.label || t.id) : '?';
}

/** The markers: fraction up the track, passed state, icon key and the label as shown now. */
export function markerModel(cfg, level, crossed) {
  const max = Number(cfg.max) || 100;
  return (cfg.thresholds || []).filter((t) => t && typeof t.at === 'number').map((t) => {
    const passed = (crossed || []).includes(t.id);
    return {
      id: t.id, at: t.at, frac: Math.max(0, Math.min(1, t.at / max)), passed,
      icon: ICON_KEYS.includes(t.icon) ? t.icon : null, label: markLabel(cfg, t, level, passed)
    };
  });
}

/** The accessible text of the meter (health-ui.js:48-53 pattern), labels masked as on the bar. */
export function meterText(cfg, level, strings, crossed) {
  const th = markerModel(cfg, level, crossed).map((m) => ({ id: m.id, at: m.at, label: m.label }));
  if (topicCase()) {
    const ahead = markerModel(cfg, level, crossed).find((m) => !m.passed && m.at > level);
    const head = `${cfg.label}: ${readout(cfg.display, level, Number(cfg.max) || 100)}`;
    return ahead?.label ? `${head}. ${ahead.label}` : head;
  }
  return ariaValueText({ label: cfg.label, max: cfg.max, display: cfg.display, thresholds: th }, level, strings);
}

/**
 * Where the bar goes (1.1). All rects are screen px {l, r, t, b} or null; `timer` is the timer's
 * unmoved rect (round 4 n3). Pure: the same inputs always give the same layout.
 * Returns { layout: 'V'|'W2'|'W3'|'W3-under'|'strip'|'strip-low', box, nolabel, moveTimer, why }.
 */
export function planLayout({ vw, vh, z = 1, sq = 8, capW = CAP_MIN, compact = false, anchor, objectives, timer, dockTop }) {
  const thick = (12 + 2 * sq) * z;
  const a = anchor || { l: vw - 14 * z - 132 * z, r: vw - 14 * z, t: 14 * z, b: 76 * z };
  const o = objectives || null;
  const t = timer || null;
  const dock = Number.isFinite(dockTop) ? Math.min(dockTop, vh) : vh;
  if (compact) {
    const top = Math.max(o ? o.b : 0, a.b) + 4 * z;
    if (t && top + thick + 6 * z + (t.b - t.t) > vh - 8) {
      const low = Math.max(o ? o.b : 0, a.b, t.b) + 4 * z;
      return { layout: 'strip-low', box: { l: 8 * z, r: vw - 8 * z, t: low, b: low + thick }, nolabel: false, moveTimer: false };
    }
    return { layout: 'strip', box: { l: 8 * z, r: vw - 8 * z, t: top, b: top + thick }, nolabel: false, moveTimer: !!t };
  }
  // V: the rail
  const top = a.b + 8 * z;
  const bottom = dock - 8 * z;
  const capH = (16 + 2 * sq) * z;
  const len = Math.min(bottom - top, RAIL_MAX * z);
  const box = { l: a.r - capW * z, r: a.r, t: top, b: top + len };
  const trackLen = len - capH - 4 * z;
  let why = '';
  if (trackLen < TRACK_MIN * z) why = 'short';
  else if (o && box.l < o.r + 8) why = 'objectives';
  else if (t && !(box.l >= t.r + 8 || box.t >= t.b + 8)) why = 'timer';
  if (!why) return { layout: 'V', box, nolabel: false, moveTimer: false, capH };
  // W2: beside the timer; W3: the anchor-width pill
  const wt = a.b + 4 * z;
  const timerLow = !!t && t.b + 8 > wt;
  const leftLimit = Math.max(o ? o.r : 0, timerLow ? t.r : -Infinity) + 8;
  const width = Math.min(H_MAX * z, a.r - leftLimit);
  if (width >= W2_MIN * z) {
    return { layout: 'W2', box: { l: a.r - width, r: a.r, t: wt, b: wt + thick }, nolabel: width < NOLABEL_UNDER * z, moveTimer: false, why };
  }
  let pill = { l: a.l, r: a.r, t: wt, b: wt + thick };
  const near = t && pill.l < t.r + 8 && t.l < pill.r + 8 && pill.t < t.b + 8 && t.t < pill.b + 8;
  if (near) {
    const tp = Math.max(a.b, t.b) + 4 * z;
    pill = { l: a.l, r: a.r, t: tp, b: tp + thick };
    return { layout: 'W3-under', box: pill, nolabel: true, moveTimer: false, why };
  }
  return { layout: 'W3', box: pill, nolabel: true, moveTimer: false, why };
}

// ----------------------------------------------------------------------------------------- the view

const SR_STRINGS = { collapse: 'Collapse bar', expand: 'Expand bar', thresholds: 'Marks', passed: 'Passed' };

function rectOf(el, win) {
  if (!el || !el.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect();
  if (!r || r.width <= 0 || r.height <= 0) return null;
  try { const cs = win.getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return null; } catch (e) { /* no styles */ }
  return { l: r.left, r: r.right, t: r.top, b: r.bottom };
}

/**
 * Install the view for the running doom handle. Returns null without one. Options are for tests.
 * @param {Object} [o]
 * @param {Object} [o.handle]     the runtime handle (default window.doomBar)
 * @param {Object} [o.dispatcher] default window.eventDispatcher
 * @param {Document} [o.doc], [o.win]
 * @param {Function} [o.playSound] (name) => void, default the UI sounds
 * @param {Function} [o.measureText] (texts, bar) => widest text width in CSS px, default measured in the DOM
 * @param {boolean} [o.loadCss=true]
 */
export function installDoomBarUI({ handle = null, dispatcher = null, doc = null, win = null, playSound = null,
  measureText = null, loadCss = true } = {}) {
  const W = win || (typeof window !== 'undefined' ? window : null);
  const D = doc || (typeof document !== 'undefined' ? document : null);
  if (!W || !D) return null;
  const rt = handle || W.doomBar;
  if (!rt || typeof rt.getView !== 'function' || !rt.config) return null;
  if (W.doomBarUI && typeof W.doomBarUI.destroy === 'function') { try { W.doomBarUI.destroy(); } catch (e) { /* gone */ } }

  const cfg = rt.config;
  const S = rt.strings || {};
  const events = dispatcher || W.eventDispatcher || null;
  const max = Number(cfg.max) || 100;
  const style = ['plain', 'tide'].includes(cfg.style) ? cfg.style : 'plain';
  const reduced = () => !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const root = D.documentElement;
  let alive = true;
  let capW = CAP_MIN;
  let measured = false;
  let capKey = '';
  let lastKey = '';
  let lastLayout = null;
  let collapsed = false;
  try { collapsed = W.localStorage?.getItem(COLLAPSE_KEY) === '1'; } catch (e) { /* no storage */ }

  if (loadCss && !D.getElementById('doom-bar-css')) {
    const link = D.createElement('link');
    link.id = 'doom-bar-css'; link.rel = 'stylesheet';
    const v = W.breakEscapeConfig?.assetsVersion; // H-n4: the cache buster be_asset_path adds to the layout's own sheets
    link.href = W.breakEscapeConfig?.doomBarCSSPath || `/break_escape/css/doom-bar.css${v ? `?v=${encodeURIComponent(v)}` : ''}`;
    D.head.appendChild(link);
  }

  // ---- DOM ------------------------------------------------------------------------------------
  const bar = D.createElement('button');
  bar.id = 'doom-bar'; bar.type = 'button';
  bar.className = `doom-bar doom-bar--style-${style} doom-bar--rail`;
  bar.setAttribute('aria-expanded', 'false');
  bar.setAttribute('aria-controls', 'doom-card');
  bar.innerHTML = '<span class="doom-label"></span>'
    + '<span class="doom-cap"><span class="doom-readout"></span></span>'
    + '<span class="doom-track-wrap"><span class="doom-track" role="meter"><span class="doom-channel"><span class="doom-fill"></span></span></span></span>'
    + '<span class="doom-delta" aria-hidden="true"></span>'
    + '<span class="doom-sr" id="doom-meter-text"></span>';
  // H-m6: a button's children are presentational to assistive technology, so the meter's value text (with the next mark)
  // is also held in a visually hidden span that the button's description points at.
  bar.setAttribute('aria-describedby', 'doom-meter-text');
  const $ = (s) => bar.querySelector(s);
  const labelEl = $('.doom-label'); const readoutEl = $('.doom-readout'); const meter = $('.doom-track');
  const channel = $('.doom-channel'); const deltaEl = $('.doom-delta'); const meterTextEl = $('.doom-sr');
  meter.setAttribute('aria-label', cfg.label || '');
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', String(max));
  labelEl.textContent = cfg.label || '';

  const tip = D.createElement('div'); tip.className = 'doom-tip'; tip.setAttribute('role', 'tooltip'); tip.id = 'doom-tip';
  const card = D.createElement('div'); card.id = 'doom-card'; card.className = 'doom-card'; card.setAttribute('role', 'region');
  card.setAttribute('aria-label', cfg.label || '');
  const live = D.createElement('div'); live.className = 'doom-live'; live.setAttribute('aria-live', 'polite');
  live.setAttribute('role', 'status');
  D.body.append(bar, tip, card, live);

  // ---- the model of what is shown ---------------------------------------------------------------
  let snap = { level: Number(cfg.start) || 0, crossed: [], recent: [] };
  const take = () => { const v = rt.getView(); snap = { level: v.level, crossed: v.crossed || [], recent: v.recent || [] }; return v; };
  const strings = () => ({ cardNext: S.cardNext });
  const readoutNow = () => readout(cfg.display, snap.level, max);

  function drawMarks() {
    for (const el of channel.querySelectorAll('.doom-mark')) el.remove();
    for (const m of markerModel(cfg, snap.level, snap.crossed)) {
      const mk = D.createElement('span');
      mk.className = `doom-mark${m.passed ? ' doom-mark--passed' : ''}`;
      mk.dataset.id = m.id; mk.style.setProperty('--at', String(m.frac));
      mk.innerHTML = '<span class="doom-notch"></span><span class="doom-glyph"></span>';
      if (m.icon) mk.querySelector('.doom-glyph').dataset.icon = m.icon;
      mk.querySelector('.doom-glyph').dataset.label = m.label;
      channel.appendChild(mk);
    }
  }

  function draw() {
    const pct = Math.max(0, Math.min(100, (snap.level * 100) / max));
    bar.style.setProperty('--doom-pct', String(pct));
    const r = readoutNow();
    readoutEl.textContent = r;
    const name = fillDoom(S.buttonName || '{label}: {readout}, details', { label: cfg.label || '', readout: r });
    bar.setAttribute('aria-label', name);
    meter.setAttribute('aria-valuenow', String(snap.level));
    const valueText = meterText(cfg, snap.level, strings(), snap.crossed);
    meter.setAttribute('aria-valuetext', valueText);
    meterTextEl.textContent = valueText;
    drawMarks();
    if (card.classList.contains('doom-card--on')) fillCard();
  }

  // ---- the card -------------------------------------------------------------------------------
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /** Personal quests: "Below now: WAKING" and why, from the deduction runtime when a quests case runs (plan 1.8). */
  function belowNowHtml() {
    let b = null;
    try { b = W.deductionRuntime?.belowNow?.() || null; } catch (e) { b = null; }
    if (!b) return '';
    return `<p class="doom-card-below">${esc(b.tierLine)}</p>${b.because ? `<p class="doom-card-because">${esc(b.because)}</p>` : ''}`;
  }
  /** A gauge read in a unit (feet) lists its recent changes in that unit; one that rounds to nothing reads "a little". */
  function recentSize(n) {
    if (cfg.display?.format !== 'unit') return String(Math.abs(n));
    const reading = readout(cfg.display, Math.abs(n), max);
    return parseFloat(reading) === 0 ? 'a little' : reading;
  }
  function fillCard() {
    const marks = markerModel(cfg, snap.level, snap.crossed);
    const rows = marks.map((m) => `<li>${esc(markWords(cfg, m))}${m.passed ? ` <span class="doom-card-passed">${esc(S.cardPassed || SR_STRINGS.passed)}</span>` : ''}</li>`).join('');
    const recent = (snap.recent || []).slice(-3).reverse().map((e) => {
      const n = Number(e.amount) || 0;
      return `<li>${n >= 0 ? '+' : '−'}${esc(recentSize(n))}${e.reason ? ` ${esc(e.reason)}` : ''}</li>`;
    }).join('');
    card.innerHTML = `<h2>${esc(cfg.label || '')}</h2><p class="doom-card-readout">${esc(readoutNow())}</p>`
      + (cfg.description ? `<p>${esc(cfg.description)}</p>` : '')
      + (rows ? `<h3>${esc(SR_STRINGS.thresholds)}</h3><ul>${rows}</ul>` : '')
      + belowNowHtml()
      + (recent ? `<h3>${esc(S.cardRecent || 'Recent')}</h3><ul>${recent}</ul>` : '')
      + `<button type="button" class="doom-card-collapse">${esc(collapsed ? SR_STRINGS.expand : SR_STRINGS.collapse)}</button>`;
    // The card scrolls on a short screen (a phone held sideways): the game's "MORE BELOW" cue says so. The
    // rebuild above drops it, so it goes back on as the last child.
    if (moreBelow) card.appendChild(moreBelow.cue);
    else moreBelow = W.attachMoreBelowCue?.(card, { anySize: true, window: W, document: D }) || null;
    moreBelow?.update();
  }
  let moreBelow = null;
  const cardOpen = () => card.classList.contains('doom-card--on');
  const barShown = () => (rt.isShown ? rt.isShown() : true);
  const hideWhenOn = () => !!rt.isHidden?.();
  function openCard() { if (hideWhenOn()) return; fillCard(); card.classList.add('doom-card--on'); bar.setAttribute('aria-expanded', 'true'); hideTip(); placeFloat(card); moreBelow?.update(); W.hudLanesRelayout?.(); }
  function closeCard() { card.classList.remove('doom-card--on'); bar.setAttribute('aria-expanded', 'false'); W.hudLanesRelayout?.(); }
  function setCollapsed(v) {
    collapsed = !!v;
    try { W.localStorage?.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch (e) { /* no storage */ }
    if (cardOpen()) fillCard();
    place();
  }

  // ---- floating panels (tooltip, card): to the rail's left, under a horizontal bar -------------
  const zoomNow = () => parseFloat(W.getComputedStyle(root).getPropertyValue('--hud-zoom')) || 1;
  function placeFloat(el, aroundY = null) {
    const z = zoomNow();
    if (el === card) el.style.maxHeight = '';
    const b = bar.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const vw = W.innerWidth; const vh = W.innerHeight;
    let l; let t;
    if (bar.classList.contains('doom-bar--rail')) {
      l = b.left - 6 * z - r.width;
      t = aroundY == null ? b.top : aroundY - r.height / 2;
    } else {
      l = b.right - r.width;
      t = b.bottom + 4 * z;
    }
    l = Math.max(4, Math.min(l, vw - r.width - 4));
    t = Math.max(4, Math.min(t, vh - r.height - 4));
    // The Block and Punch buttons sit above every HUD panel: the card opens beside them (a phone held sideways),
    // or ends above them and scrolls (a narrow one). Their bezel ring reaches 11 px out.
    const c = el === card ? q('#combat-buttons')?.getBoundingClientRect() : null;
    if (c && c.width > 0) {
      const ring = 14 * z;
      const cl = c.left - ring; const ct = c.top - ring;
      if (l + r.width > cl && l < c.right + ring && t + r.height > ct && t < c.bottom + ring) {
        if (cl - r.width >= 4) l = cl - r.width;
        else if (ct - t >= 80 * z) el.style.maxHeight = `${(ct - t) / z}px`;
      }
    }
    el.style.left = `${l / z}px`; el.style.top = `${t / z}px`;
  }
  function showTip(text, glyph) {
    if (cardOpen()) return;
    tip.textContent = text;
    tip.classList.add('doom-tip--on');
    let y = null;
    if (glyph) { const g = glyph.getBoundingClientRect(); y = g.top + g.height / 2; }
    placeFloat(tip, y);
  }
  function hideTip() { tip.classList.remove('doom-tip--on'); }
  function nextMarkTip() {
    const m = markerModel(cfg, snap.level, snap.crossed).find((x) => !x.passed);
    if (!m) return;
    const g = channel.querySelector(`.doom-mark[data-id="${m.id}"] .doom-glyph`);
    showTip(markWords(cfg, m), g);
  }
  const onOver = (e) => {
    const g = e.target && e.target.closest ? e.target.closest('.doom-glyph') : null;
    const m = g && bar.contains(g) && markerModel(cfg, snap.level, snap.crossed).find((x) => x.id === g.parentNode.dataset.id);
    if (m) showTip(markWords(cfg, m), g);
  };
  const onOut = (e) => { if (e.target && e.target.closest && e.target.closest('.doom-glyph')) hideTip(); };
  bar.addEventListener('mouseover', onOver);
  bar.addEventListener('mouseout', onOut);
  bar.addEventListener('focus', nextMarkTip);
  bar.addEventListener('blur', hideTip);
  bar.addEventListener('click', () => { if (cardOpen()) closeCard(); else openCard(); });
  card.addEventListener('click', (e) => { if (e.target && e.target.closest && e.target.closest('.doom-card-collapse')) setCollapsed(!collapsed); });
  const onKey = (e) => { if (e.key === 'Escape' && cardOpen()) { closeCard(); try { bar.focus(); } catch (x) { /* gone */ } } };
  const onDown = (e) => { if (cardOpen() && !card.contains(e.target) && !bar.contains(e.target)) closeCard(); };
  D.addEventListener('keydown', onKey);
  D.addEventListener('pointerdown', onDown, true);

  // ---- the cap: sized once at install, with the skin's fonts loaded (R5-M1) -----------------------
  const themeOf = () => root.getAttribute('data-ui-theme') || 'general';
  function sqPx() { return parseFloat(W.getComputedStyle(root).getPropertyValue('--ui-square-px')) || 8; }
  function defaultMeasure(texts) {
    const prev = { disp: bar.style.display, vis: bar.style.visibility, zoom: bar.style.zoom, l: bar.style.left, r: bar.style.right };
    bar.style.display = 'flex'; bar.style.visibility = 'hidden'; bar.style.zoom = '1'; bar.style.left = '-9999px'; bar.style.right = 'auto';
    const probe = D.createElement('span');
    probe.className = 'doom-readout';
    probe.style.cssText = 'display:inline-block;white-space:nowrap;position:absolute;left:0;top:0';
    $('.doom-cap').appendChild(probe);
    let widest = 0;
    for (const s of texts) { probe.textContent = s; widest = Math.max(widest, probe.getBoundingClientRect().width); }
    probe.remove();
    bar.style.display = prev.disp; bar.style.visibility = prev.vis; bar.style.zoom = prev.zoom; bar.style.left = prev.l; bar.style.right = prev.r;
    return widest;
  }
  async function sizeCap() {
    const key = `${themeOf()}|${zoomNow()}`;
    if (measured && key === capKey) return;
    const texts = readoutCandidates(cfg);
    const measure = measureText || defaultMeasure;
    // The stylesheet decides the font: measure only once it has loaded (or failed, or 3 s have passed)
    const link = D.getElementById('doom-bar-css');
    if (link && !link.sheet) {
      await new Promise((res) => { link.addEventListener('load', res, { once: true }); link.addEventListener('error', res, { once: true }); setTimeout(res, 3000); });
    }
    try {
      // A first (hidden) measure makes the browser fetch the heading font, which a display:none box would not;
      // then wait for it (at most 2 s) and measure again
      measure(texts, bar);
      const fonts = D.fonts;
      if (fonts && fonts.ready) {
        // Ask for the heading font by name (a display:none or not-yet-laid-out box has not started its fetch),
        // then wait for every pending face, at most 2 s
        const probe = D.createElement('span');
        probe.className = 'doom-readout';
        probe.style.cssText = 'position:absolute;visibility:hidden;left:-9999px';
        $('.doom-cap').appendChild(probe);
        const fam = W.getComputedStyle(probe).fontFamily || '';
        probe.remove();
        const loads = fam.split(',').map((f) => f.trim()).filter((f) => f && !/^(monospace|serif|sans-serif)$/i.test(f))
          .map((f) => (typeof fonts.load === 'function' ? fonts.load(`12px ${f}`, texts.join('')) : Promise.resolve()));
        await Promise.race([Promise.allSettled(loads).then(() => fonts.ready), new Promise((res) => setTimeout(res, 2000))]);
      }
    } catch (e) { /* measure with what is there */ }
    if (!alive) return;
    const widest = measure(texts, bar);
    capW = capWidthFor(widest, sqPx());
    bar.style.setProperty('--doom-cap-w', `${capW}px`);
    measured = true; capKey = key;
  }

  // ---- placement --------------------------------------------------------------------------------
  const q = (s) => D.querySelector(s);
  function applyBox(box, z, form) {
    // Positions are zoomed too (hud.css:5-7): CSS px = screen px / zoom
    const css = (n) => `${Math.round((n / z) * 100) / 100}px`;
    if (form === 'strip') {
      bar.style.left = '8px'; bar.style.right = '8px'; bar.style.width = 'auto'; bar.style.height = '';
    } else if (form === 'rail') {
      bar.style.left = 'auto'; bar.style.right = css(W.innerWidth - box.r); bar.style.width = `${capW}px`;
      bar.style.height = collapsed ? 'auto' : css(box.b - box.t);
    } else {
      bar.style.left = 'auto'; bar.style.right = css(W.innerWidth - box.r); bar.style.width = css(box.r - box.l); bar.style.height = '';
    }
    bar.style.top = css(box.t);
  }

  function place() {
    if (!alive || !measured) return;
    if (!barShown()) {
      // Nothing of a hidden bar stays up or keeps the keyboard
      const held = D.activeElement;
      if (held && (bar.contains(held) || card.contains(held))) held.blur();
      hideTip(); hideDelta();
      if (cardOpen()) closeCard();
      bar.classList.remove('doom-bar--on');
      D.body.classList.remove('has-doom-top');
      if (lastKey !== 'off') { lastKey = 'off'; W.hudLanesRelayout?.(); }
      return;
    }
    const z = zoomNow();
    const sq = sqPx();
    const vw = W.innerWidth; const vh = W.innerHeight;
    const compact = isCompactViewport(vw, vh);
    // The timer's unmoved rect: with body.has-doom-top off (round 4 n3)
    const hadTop = D.body.classList.contains('has-doom-top');
    if (hadTop) D.body.classList.remove('has-doom-top');
    const timerEl = q('#scenario-timer-display');
    // hud-lanes may have moved the timer off an open panel (placeTimer, inline top/left/transform):
    // measure it where the CSS puts it, then put the placement back (R1 m5). maxWidth too: a timer
    // narrowed to fit beside the panel (timerSpot's narrower tries) is measured at its CSS width
    const kept = timerEl && timerEl.hasAttribute('data-hud-away')
      ? ['top', 'left', 'transform', 'maxWidth'].map(k => [k, timerEl.style[k]]) : null;
    if (kept) for (const [k] of kept) timerEl.style[k] = '';
    const timer = rectOf(timerEl, W);
    if (kept) for (const [k, v] of kept) timerEl.style[k] = v;
    const anchor = rectOf(q('#music-widget-btn-anchor'), W);
    // On a narrow phone the torch button sits on a second row, outside the anchor's box (css/hud.css)
    const torch = rectOf(q('#hud-torch-button'), W);
    if (anchor && torch) anchor.b = Math.max(anchor.b, torch.b);
    // On a phone an open objectives sheet covers the screen and is not the pill: the strip sits where it
    // does with the pill (under the anchor), so opening or closing the sheet never changes the layout (DT4 (d))
    const objEl = q('.objectives-panel');
    const objectives = compact && objEl && !objEl.classList.contains('collapsed') ? null : rectOf(objEl, W);
    let dockTop = vh;
    // The bag opens on the left, so it only shortens the rail where the two would overlap
    try { dockTop = dockTopOf(D, vh, (anchor ? anchor.r : vw - 14 * z) - capW * z - 8 * z); } catch (e) { /* the dock is unknown */ }
    const plan = planLayout({ vw, vh, z, sq, capW, compact, anchor, objectives, timer, dockTop });
    const form = plan.layout === 'V' ? 'rail' : (plan.layout.startsWith('strip') ? 'strip' : 'h');
    bar.classList.toggle('doom-bar--rail', form === 'rail');
    bar.classList.toggle('doom-bar--h', form !== 'rail');
    bar.classList.toggle('doom-bar--strip', form === 'strip');
    bar.classList.toggle('doom-bar--pill', plan.layout === 'W3' || plan.layout === 'W3-under');
    bar.classList.toggle('doom-bar--nolabel', plan.nolabel);
    bar.classList.toggle('doom-bar--collapsed', collapsed);
    bar.classList.add('doom-bar--on');
    applyBox(plan.box, z, form);
    // The strip moves the timer under itself, within the limit that planLayout checked
    let wantTop = false;
    if (plan.moveTimer && timerEl) {
      wantTop = true;
      D.body.style.setProperty('--doom-top-clear', `${Math.round(((plan.box.b + 6 * z) / z) * 100) / 100}px`);
    } else {
      D.body.style.removeProperty('--doom-top-clear');
    }
    D.body.classList.toggle('has-doom-top', wantTop);
    lastLayout = { ...plan, form, z };
    const key = [plan.layout, plan.box.l, plan.box.t, plan.box.r, plan.box.b, collapsed, wantTop].map((n) => (typeof n === 'number' ? Math.round(n) : n)).join(',');
    if (key !== lastKey) {
      lastKey = key;
      // The existing relayout does not move the rail and has no hook: ask for its pass (n1)
      W.hudLanesRelayout?.();
    }
    if (cardOpen()) placeFloat(card);
  }

  let pending = false;
  function schedule() {
    if (pending || !alive) return;
    pending = true;
    const run = () => { pending = false; if (alive) place(); };
    if (typeof W.requestAnimationFrame === 'function') W.requestAnimationFrame(run); else setTimeout(run, 16);
  }
  W.addEventListener('resize', schedule);
  W.addEventListener('be:torch-mounted', schedule);
  W.addEventListener('be:pill-moved', schedule);
  const ro = typeof W.ResizeObserver === 'function' ? new W.ResizeObserver(schedule) : null;
  const watched = new Set();
  const watch = () => {
    if (!ro) return;
    for (const s of ['#music-widget-btn-anchor', '#scenario-timer-display', '.objectives-panel', '#inventory-container',
      '#player-hud-buttons', '#combat-buttons', '#health-ui-container', '#bag-panel']) {
      const el = q(s);
      if (el && !watched.has(el)) { watched.add(el); ro.observe(el); }
    }
  };
  const mo = typeof W.MutationObserver === 'function' ? new W.MutationObserver((recs) => {
    if (recs.every((r) => [...r.addedNodes, ...r.removedNodes].every((n) => n === bar || n === tip || n === card || n === live))) return;
    watch(); schedule();
  }) : null;
  if (mo) mo.observe(D.body, { childList: true });
  // A skin change re-measures the cap (the one allowed change of the box)
  const themeMo = typeof W.MutationObserver === 'function' ? new W.MutationObserver(() => { sizeCap().then(schedule); }) : null;
  if (themeMo) themeMo.observe(root, { attributes: true, attributeFilter: ['data-ui-theme'] });
  watch();

  // ---- events ---------------------------------------------------------------------------------
  const sound = (name) => {
    try {
      if (playSound) { playSound(name); return; }
      import('../systems/ui-sounds.js').then((m) => m.playUISound(name)).catch(() => {});
    } catch (e) { /* silent */ }
  };
  let deltaTimer = null;
  const DELTA_MS = 2500;
  function hideDelta() {
    clearTimeout(deltaTimer);
    const was = deltaEl.classList.contains('doom-delta--show');
    deltaEl.classList.remove('doom-delta--show'); deltaEl.textContent = '';
    if (was) W.hudLanesRelayout?.();
  }
  function say(text) { if (!text) return; live.textContent = ''; live.textContent = text; }
  function cue(cls, ms) {
    if (reduced()) return;
    bar.classList.remove(cls); void bar.offsetWidth; bar.classList.add(cls);
    setTimeout(() => bar.classList.remove(cls), ms);
  }
  const heldSay = [];
  function onChanged(d) {
    take();
    draw();
    place();
    if (!d || d.initial) return;
    const entries = Array.isArray(d.entries) ? d.entries : [];
    if (!entries.length) { hideDelta(); return; }      // drift: the fill creeps, nothing else (1.3)
    const net = entries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const title = fillDoom(net >= 0 ? (S.riseTitle || '{label} rises') : (S.fallTitle || '{label} falls'), { label: cfg.label || '' });
    // H-m5: every loud rise and every mark is already spoken by the toast's own live region (notifications.js), so this
    // region speaks only the quiet entries (toast: false), which have no toast.
    const quiet = entries.filter((e) => e && e.quiet === true);
    const reasons = quiet.map((e) => e.reason).filter(Boolean).join(' ');
    const text = quiet.length ? (reasons ? `${title}. ${reasons}` : title) : '';
    // Before showWhen the words are held for later; while hideWhen holds they are dropped
    if (!barShown()) { if (text && !hideWhenOn()) heldSay.push(text); hideDelta(); return; }
    say(text);
    deltaEl.textContent = deltaText(cfg, net);
    deltaEl.classList.add('doom-delta--show');
    W.hudLanesRelayout?.();
    clearTimeout(deltaTimer);
    deltaTimer = setTimeout(hideDelta, DELTA_MS);
    if (net >= 0) cue('doom-bar--glow', 900);
    sound(net >= 0 ? 'alert' : 'confirm');
  }
  function onThreshold(d) {
    if (!d || d.held) return;
    take(); draw(); // spoken by the mark's toast (H-m5)
    if (hideWhenOn()) return;
    const mk = channel.querySelector(`.doom-mark[data-id="${d.id}"]`);
    if (mk && !reduced()) { mk.classList.add('doom-mark--pulse'); setTimeout(() => mk.classList.remove('doom-mark--pulse'), 700); }
    cue('doom-bar--shake', 350);
    sound('alert');
  }
  function onShown() {
    take(); draw(); place();
    if (!barShown()) { heldSay.length = 0; return; }
    if (heldSay.length) { say(heldSay.splice(0).join(' ')); }
  }
  const listeners = [['doom_changed', onChanged], ['doom_threshold', onThreshold], ['doom_shown', onShown], ['doom_visibility', () => { take(); draw(); place(); }]];
  for (const [ev, fn] of listeners) { try { events?.on?.(ev, fn); } catch (e) { /* no dispatcher */ } }

  take(); draw();
  const ready = sizeCap().then(() => { if (alive) place(); });

  const api = {
    el: bar, tip, card, live, ready,
    place, redraw: () => { take(); draw(); },
    layout: () => lastLayout,
    capWidth: () => capW,
    isCollapsed: () => collapsed,
    setCollapsed,
    openCard, closeCard,
    destroy() {
      alive = false;
      for (const [ev, fn] of listeners) { try { events?.off?.(ev, fn); } catch (e) { /* gone */ } }
      W.removeEventListener('resize', schedule);
      D.removeEventListener('keydown', onKey);
      D.removeEventListener('pointerdown', onDown, true);
      ro?.disconnect(); mo?.disconnect(); themeMo?.disconnect();
      clearTimeout(deltaTimer);
      moreBelow?.destroy();
      bar.remove(); tip.remove(); card.remove(); live.remove();
      D.body.classList.remove('has-doom-top');
      D.body.style.removeProperty('--doom-top-clear');
      if (W.doomBarUI === api) delete W.doomBarUI;
      W.hudLanesRelayout?.();
    }
  };
  W.doomBarUI = api;
  return api;
}

export default installDoomBarUI;
