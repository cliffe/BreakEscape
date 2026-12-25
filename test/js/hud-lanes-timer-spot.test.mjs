// The scenario countdown keeps clear of an open panel's header, buttons and X (backlog: "Scenario timer
// box covers the open phone's top bar"). timerSpot is pure; the pass test uses a fake phone box.
// HUD_LANES_FILE points the pass tests at another copy of hud-lanes.js (used to prove they fail on the old code).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const target = process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(here, '../../public/break_escape/js/ui/hud-lanes.js')).href;
const { timerSpot, toastSpot, applyLanes, startHudLanes, timerSizeAt, confirmClockSpot, TIMER_Z } = await import(target);

const B = (left, top, right, bottom) => ({ left, top, right, bottom });
const hit = (s, size, r) => s.left < r.right && r.left < s.left + size.width && s.top < r.bottom && r.top < s.top + size.height;
const SIZE = { width: 300, height: 60 };

// ---- timerSpot (pure)

// The two sis02 shots at 1400x1000 (tmp/handover/ac0/rc2312): console windows, the countdown 375x72
// with "NOTIFY OFGEM WITHOUT UNDUE DELAY" on one line. Narrower, the label takes two lines (+12 px).
// Both shots show the default (over the title), so the bottom strip is blocked in each (form buttons,
// the log's footer row).
const NIS = {
  size: { width: 375, height: 72 }, home: { left: 512, top: 24 },
  frame: B(325, 62, 1075, 935),
  titles: [B(337, 76, 1063, 134), B(1015, 88, 1052, 124)],
  controls: [B(1015, 88, 1052, 124), B(355, 220, 885, 275), B(355, 900, 595, 935), B(605, 900, 910, 935)],
  bars: [{ ...B(337, 76, 1063, 134), used: [B(349, 92, 990, 112), B(1015, 88, 1052, 124)] }],
};
const LOGF = {
  size: { width: 375, height: 72 }, home: { left: 512, top: 24 },
  frame: B(62, 62, 1338, 937),
  titles: [B(76, 76, 1324, 134), B(1276, 88, 1312, 124)],
  controls: [B(1276, 88, 1312, 124), B(84, 136, 208, 165), B(212, 136, 394, 165), B(86, 203, 306, 233), B(316, 862, 1322, 896), B(76, 900, 1324, 930)],
  bars: [{ ...B(76, 76, 1324, 134), used: [B(89, 92, 950, 112), B(1276, 88, 1312, 124)] }],
};
const narrowAt = (mw) => (mw >= 220 ? { width: mw, height: 84 } : null);
const clearOf = (s, size, list) => list.every(r => !hit(s, size, r));

test('timerSpot: sis02 NIS form, no header measured: nothing clears at the CSS width, so the default over the title (the fault)', () => {
  const s = timerSpot({ vw: 1400, vh: 1000, ...NIS, bars: [] });
  assert.equal(s.name, 'default');
  assert.ok(hit(s, NIS.size, NIS.titles[0]));
});

test('timerSpot: sis02 NIS form without sizeAt: the top strip over the bar\'s bare edge, clear of its words and X', () => {
  const s = timerSpot({ vw: 1400, vh: 1000, ...NIS });
  assert.equal(s.name, 'top');
  assert.ok(clearOf(s, NIS.size, [...NIS.bars[0].used, ...NIS.controls]));
});

test('timerSpot: sis02 NIS form: a narrower box beside the window, clear of the frame, title and X', () => {
  const s = timerSpot({ vw: 1400, vh: 1000, ...NIS, sizeAt: narrowAt });
  assert.ok(['right', 'left'].includes(s.name), s.name);
  assert.equal(s.name, 'right');
  assert.equal(s.maxWidth, 280);   // 320 does not fit the 317 px either side
  const size = { width: s.width, height: s.height };
  assert.ok(s.left + size.width <= 1400);
  assert.ok(clearOf(s, size, [NIS.frame, ...NIS.titles, ...NIS.controls]));
});

test('timerSpot: sis02 log filter (window edge to edge, two-line box too tall for the bar): the top strip over the bar\'s bare edge', () => {
  assert.equal(timerSpot({ vw: 1400, vh: 1000, ...LOGF, bars: [] }).name, 'default');
  const s = timerSpot({ vw: 1400, vh: 1000, ...LOGF, sizeAt: narrowAt });
  assert.equal(s.name, 'top');
  assert.equal(s.top, 8);
  assert.equal(s.maxWidth, undefined);   // the CSS width
  assert.ok(clearOf(s, LOGF.size, [...LOGF.bars[0].used, ...LOGF.controls]));
});

test('timerSpot: a narrow box that fits a header\'s free room goes there before the bare-edge strip', () => {
  // A taller bar (subtitle row): the two-line box fits between the words and the X
  const bars = [{ ...B(76, 64, 1324, 136), used: [B(89, 80, 950, 100), B(1276, 80, 1312, 116)] }];
  const s = timerSpot({ vw: 1400, vh: 1000, ...LOGF, titles: [B(76, 64, 1324, 136), B(1276, 80, 1312, 116)], bars, sizeAt: narrowAt });
  assert.equal(s.name, 'header');
  assert.ok(s.maxWidth < 375);
  assert.ok(clearOf(s, { width: s.width, height: s.height }, bars[0].used));
});

// Review R1 m2: a narrowed box above or below the frame keeps the CSS box's centre, not its left edge
test('timerSpot: a narrowed box below the frame sits on the CSS box\'s centre line', () => {
  const size = { width: 375, height: 72 };
  const home = { left: 512, top: 60 };
  const frame = B(100, 100, 1300, 700);   // no side room for the box
  const titles = [B(100, 100, 1300, 140)];
  // Under the box's left end below the frame and above it, and the bottom strip: only a narrower, centred box clears
  const controls = [B(512, 750, 540, 760), B(512, 30, 540, 40), B(600, 930, 700, 940)];
  assert.equal(timerSpot({ vw: 1400, vh: 1000, size, home, frame, titles, controls }).name, 'default');
  const s = timerSpot({ vw: 1400, vh: 1000, size, home, frame, titles, controls, sizeAt: narrowAt });
  assert.equal(s.name, 'below');
  assert.equal(s.maxWidth, 280);
  assert.ok(Math.abs((s.left + s.width / 2) - (home.left + size.width / 2)) <= 1, `centre ${s.left + s.width / 2}`);
});

// Review R1 m6: the narrower widths are measured only as they are tried
test('timerSpot: a narrower width is measured only when it is tried', () => {
  const asked = [];
  const s = timerSpot({ vw: 1400, vh: 1000, ...NIS, sizeAt: (mw) => { asked.push(mw); return narrowAt(mw); } });
  assert.equal(s.maxWidth, 280);
  assert.deepEqual(asked, [320, 280]);
});

// Review R1 m1: the compact one-line countdown's label is nowrap with an ellipsis (css/hud.css): narrowed,
// it reads "NOTIFY OF...". timerSizeAt refuses a width that cuts the label, and keeps its answers
function sizeRig({ labelCut = false } = {}) {
  const dom = new JSDOM('<!doctype html><body><div id="scenario-timer-display"><span class="scenario-timer-label">NOTIFY OFGEM WITHOUT UNDUE DELAY</span><span class="scenario-timer-clock">72 h left</span></div></body>');
  const doc = dom.window.document;
  const el = doc.getElementById('scenario-timer-display');
  const label = el.querySelector('.scenario-timer-label');
  const clock = el.querySelector('.scenario-timer-clock');
  let layouts = 0;
  el.getBoundingClientRect = () => { layouts++; const w = parseFloat(el.style.maxWidth) || 375; return { left: 0, top: 0, right: w, bottom: 40, width: w, height: 40 }; };
  clock.getBoundingClientRect = () => ({ left: 0, top: 0, right: 80, bottom: 16, width: 80, height: 16 });
  for (const [node, sw, cw] of [[el, 0, 0], [clock, 80, 80]]) {
    Object.defineProperty(node, 'scrollWidth', { value: sw, configurable: true });
    Object.defineProperty(node, 'clientWidth', { value: cw, configurable: true });
  }
  Object.defineProperty(label, 'scrollWidth', { get: () => (labelCut && el.style.maxWidth ? 360 : 200), configurable: true });
  Object.defineProperty(label, 'clientWidth', { get: () => 200, configurable: true });
  Object.defineProperty(label, 'scrollHeight', { value: 16, configurable: true });
  Object.defineProperty(label, 'clientHeight', { value: 16, configurable: true });
  return { el, label, layouts: () => layouts };
}

test('timerSizeAt: a label cut short (one-line ellipsis) refuses the width; a whole one gives the size', () => {
  const cut = sizeRig({ labelCut: true });
  assert.equal(timerSizeAt(cut.el, 240), null);
  assert.equal(cut.el.style.maxWidth, '', 'the cap is left off');
  const ok = sizeRig();
  assert.deepEqual(timerSizeAt(ok.el, 240), { width: 240, height: 40 });
});

test('timerSizeAt: a label clamped to two lines with more hidden refuses the width', () => {
  const r = sizeRig();
  Object.defineProperty(r.label, 'scrollHeight', { value: 48, configurable: true });
  Object.defineProperty(r.label, 'clientHeight', { value: 32, configurable: true });
  assert.equal(timerSizeAt(r.el, 240), null);
});

test('timerSizeAt: the same words and viewport are measured once per width', () => {
  const r = sizeRig();
  timerSizeAt(r.el, 240);
  const n = r.layouts();
  assert.deepEqual(timerSizeAt(r.el, 240), { width: 240, height: 40 });
  assert.equal(r.layouts(), n, 'no second layout');
  r.label.textContent = 'ANOTHER AIM';
  timerSizeAt(r.el, 240);
  assert.ok(r.layouts() > n, 'new words are measured afresh');
});

test('timerSpot: sizeAt never changes a timer that places at its CSS width', () => {
  const frame = B(500, 20, 900, 940);
  const titles = [B(500, 20, 900, 70)];
  const a = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 20 }, frame, titles });
  let asked = 0;
  const b = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 20 }, frame, titles, sizeAt: (mw) => { asked++; return narrowAt(mw); } });
  assert.deepEqual(b, a);
  assert.equal(asked, 0);
});

test('timerSpot: a clock that would wrap (sizeAt null) is never narrowed', () => {
  const s = timerSpot({ vw: 1400, vh: 1000, ...NIS, sizeAt: () => null });
  assert.equal(s.name, 'top');
  assert.equal(s.maxWidth, undefined);
});

test('timerSpot: nothing open, or no blockers: the CSS spot, untouched', () => {
  const home = { left: 550, top: 20 };
  assert.deepEqual(timerSpot({ vw: 1400, vh: 1000, size: SIZE, home }), { name: 'default', top: 20, left: 550 });
});

test('timerSpot: the default stays when it clears the frame (a short panel low on the screen)', () => {
  const s = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 20 }, frame: B(500, 300, 900, 900), titles: [B(510, 310, 890, 350)] });
  assert.equal(s.name, 'default');
});

test('timerSpot: the 400 px phone at 1400x1000 puts the timer beside it, on the right first', () => {
  const frame = B(500, 20, 900, 940);
  const titles = [B(500, 20, 900, 70)];
  const controls = [B(840, 28, 880, 62), B(520, 880, 880, 930)];
  const s = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 20 }, frame, titles, controls });
  assert.equal(s.name, 'right');
  assert.equal(s.top, 20);
  for (const r of [frame, ...titles, ...controls]) assert.ok(!hit(s, SIZE, r), JSON.stringify(r));
});

test('timerSpot: right blocked by the menu buttons, so the left side', () => {
  const frame = B(500, 20, 900, 940);
  const controls = [B(1000, 8, 1390, 70)];
  const s = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 20 }, frame, controls });
  assert.equal(s.name, 'left');
  assert.ok(s.left + SIZE.width < frame.left);
  assert.ok(!hit(s, SIZE, controls[0]));
});

test('timerSpot: the 880 px terminal-themed phone leaves no side room, so below it', () => {
  const frame = B(260, 20, 1140, 700);
  const titles = [B(260, 20, 1140, 64)];
  const s = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 20 }, frame, titles });
  assert.equal(s.name, 'below');
  assert.ok(s.top >= frame.bottom);
  assert.ok(s.top + SIZE.height <= 1000);
});

test('timerSpot: no side room and no room below: above the frame', () => {
  const frame = B(260, 120, 1140, 990);
  const s = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 100 }, frame });
  assert.equal(s.name, 'above');
  assert.ok(s.top + SIZE.height < frame.top);
});

test('timerSpot: the compact full-width phone (390x844, live frame and 170x84 timer): no room above, so the bottom strip', () => {
  // Measured live: the phone box is 0,64 to 390,764 and the timer is 170x84, so the 64 px above the frame is too small
  const size = { width: 170, height: 84 };
  const frame = B(0, 64, 390, 764);
  const titles = [B(0, 68, 390, 114), B(344, 74, 380, 108)];
  const controls = [B(8, 700, 330, 744), B(336, 700, 384, 744)];
  const s = timerSpot({ vw: 390, vh: 844, size, home: { left: 110, top: 92 }, frame, titles, controls });
  assert.equal(s.name, 'bottom');
  for (const r of [...titles, ...controls]) assert.ok(!hit(s, size, r));
  assert.ok(s.top + size.height <= 844);
});

test('timerSpot: a full-height frame leaves only the fallback: the top strip while the header sits lower', () => {
  const frame = B(0, 0, 390, 844);
  const titles = [B(0, 84, 390, 130), B(344, 90, 380, 124)];
  const controls = [B(8, 790, 330, 836), B(336, 790, 384, 836)];
  const s = timerSpot({ vw: 390, vh: 844, size: { width: 300, height: 56 }, home: { left: 45, top: 92 }, frame, titles, controls });
  assert.equal(s.name, 'top');
  for (const r of [...titles, ...controls]) assert.ok(!hit(s, { width: 300, height: 56 }, r));
  assert.ok(s.top >= 0 && s.top + 56 <= 80);
});

test('timerSpot: 390x667 with the top strip taken by the HUD row: the bottom strip', () => {
  const size = { width: 300, height: 56 };
  const frame = B(0, 80, 390, 667);
  const titles = [B(0, 84, 390, 130)];
  const controls = [B(8, 8, 200, 60), B(300, 8, 382, 60), B(8, 140, 380, 200)];
  const s = timerSpot({ vw: 390, vh: 667, size, home: { left: 45, top: 92 }, frame, titles, controls });
  assert.equal(s.name, 'bottom');
  assert.ok(s.top + size.height <= 667);
});

// The drug library console at 1280x720, measured live with getBoundingClientRect: the 84px countdown is
// taller than the 74px title bar, the title ended at x 790 and the X began at 1206
const LIB = { size: { width: 270, height: 84 }, home: { left: 505, top: 20 }, frame: B(10, 10, 1270, 710), x: B(1206, 34, 1246, 74) };
const LIB_BAR = { ...B(26, 26, 1254, 100), used: [LIB.x, B(38, 38, 790, 62), B(38, 66, 452, 90)] };
const libSpot = (extra = {}) => timerSpot({ vw: 1280, vh: 720, size: LIB.size, home: LIB.home, frame: LIB.frame,
  titles: [B(26, 26, 1254, 100), LIB.x], controls: [LIB.x, B(480, 640, 800, 690)], bars: [LIB_BAR], ...extra });

test('timerSpot: a full-screen console with its bottom strip taken: in the header, between its words and the X', () => {
  const s = libSpot();
  assert.equal(s.name, 'header');
  for (const r of LIB_BAR.used) assert.ok(!hit(s, LIB.size, r), JSON.stringify(r));
  assert.ok(s.top + LIB.size.height <= 104, 'at most 4px over the panel\'s body: the file names start at 108');
  assert.ok(s.top >= 14, 'over the frame art, not past it');
  assert.equal(libSpot({ bars: [] }).name, 'default', 'without the header the timer sat on the title');
});

test('timerSpot: the header is used before the bottom strip, which covers the panel\'s last rows', () => {
  assert.equal(libSpot({ controls: [LIB.x] }).name, 'header');
});

test('timerSpot: no room in the header (long words, or a header lower than the timer): the strips as before', () => {
  const long = { ...LIB_BAR, used: [LIB.x, B(38, 38, 1100, 58)] };
  assert.equal(libSpot({ controls: [LIB.x], bars: [long] }).name, 'bottom');
  const words = B(38, 38, 790, 58);   // the title, not the whole bar, so only the bar's height rules it out
  const low = { ...B(26, 24, 1254, 60), used: [LIB.x, words] };
  assert.equal(libSpot({ titles: [LIB.x, words], controls: [LIB.x], bars: [low] }).name, 'bottom');
  // The cut-off for the 84px countdown: a 68px bar takes it, a 67px one does not
  const tabs = B(38, 142, 612, 174);
  const bar = (height) => ({ ...B(26, 26, 1254, 26 + height), used: [LIB.x, words] });
  assert.equal(libSpot({ titles: [LIB.x, words], controls: [LIB.x, tabs], bars: [bar(68)] }).name, 'header');
  assert.equal(libSpot({ titles: [LIB.x, words], controls: [LIB.x, tabs], bars: [bar(67)] }).name, 'bottom');
});

test('timerSpot: nothing is clear: where the CSS puts it', () => {
  const size = { width: 300, height: 56 };
  const controls = [B(0, 0, 390, 80), B(0, 100, 390, 160), B(0, 600, 390, 667)];
  const s = timerSpot({ vw: 390, vh: 667, size, home: { left: 45, top: 92 }, frame: B(0, 0, 390, 667), controls });
  assert.deepEqual(s, { name: 'default', top: 92, left: 45 });
});

test('timerSpot: the pinned-right width (900 to 1100 px): beside a 400 px phone, never off screen', () => {
  const size = { width: 260, height: 60 };
  const frame = B(250, 20, 650, 700);
  const s = timerSpot({ vw: 1000, vh: 800, size, home: { left: 416 + 16, top: 20 }, frame });
  assert.equal(s.name, 'right');
  assert.ok(s.left + size.width <= 1000);
});

test('toastSpot: a moved timer is a hard blocker: the lane is refused where it sits, and the block never covers it', () => {
  const lane = { top: 86, left: 780, width: 600 };
  const timer = B(900, 86, 1200, 146);
  const args = { vw: 1400, vh: 1000, lane, heightAt: () => 80, timer };
  const s = toastSpot(args);
  assert.ok(s);
  assert.ok(!hit(s, { width: s.width, height: s.height }, timer), JSON.stringify(s));
  assert.notEqual(toastSpot({ ...args, timer: null }).name, 'moved', 'without the timer the lane is clear');
  // Nothing fits whole (190 px of 200): the last rung starts the block under the timer, cut at the bottom
  const tight = toastSpot({ vw: 1400, vh: 200, lane, heightAt: () => 190, timer });
  assert.ok(tight);
  assert.equal(tight.name, 'fallback');
  assert.ok(!hit(tight, { width: tight.width, height: tight.maxHeight ?? tight.height }, timer), JSON.stringify(tight));
});

// ---- the layout pass, with a fake phone box (jsdom has no layout engine: boxes by hand)

function rig(vw = 1400, vh = 1000, timerH = 60) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const doc = win.document;
  const rect = (r) => ({ left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] });
  win.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'scenario-timer-display') {
      // 300 x timerH, where the CSS puts it (centred, top 20) unless the pass placed it
      const l = this.style.left ? parseFloat(this.style.left) : 550;
      const t = this.style.top ? parseFloat(this.style.top) : 20;
      return rect([l, t, l + 300, t + timerH]);
    }
    return rect(this._r || [0, 0, 0, 0]);
  };
  const add = (html, r, parent = doc.body) => {
    const t = doc.createElement('template');
    t.innerHTML = html;
    const el = t.content.firstElementChild;
    el._r = r;
    parent.appendChild(el);
    return el;
  };
  const timer = add('<div id="scenario-timer-display"></div>', null);
  // The phone: 400 px wide at top 20, header row with the X, an input row at the bottom
  const phone = () => {
    const mg = add('<div class="minigame-container" data-minigame="phone-chat"></div>', [0, 0, vw, vh]);
    // As live: the game container fills the screen, the phone's own box is .phone-messages-container
    const gc = add('<div class="minigame-game-container"></div>', [0, 20, vw, vh - 20], mg);
    add('<div class="phone-messages-container"></div>', [500, 20, 900, 940], gc);
    add('<div class="minigame-header">Phone</div>', [500, 20, 900, 70], mg);
    add('<button class="minigame-close-button">x</button>', [860, 28, 892, 62], mg);
    add('<button class="notepad">Notepad</button>', [780, 28, 850, 62], mg);
    add('<input class="reply">', [510, 890, 890, 930], mg);
    win.MinigameFramework = { currentMinigame: { _ending: false } };
    return mg;
  };
  return { win, doc, timer, phone };
}

// The drug library console (1400x1000): the bar holds a title to x 790, a subtitle and the X, and a
// button takes the middle of the bottom strip. jsdom's Range has no getClientRects: the words' boxes by hand.
function consoleRig(titleRight = 790) {
  const r = rig(1400, 1000, 84);   // the countdown's live height; the bar below is 74px, as live
  r.win.Range.prototype.getClientRects = function () {
    const b = this.startContainer.parentElement?._words;
    return b ? [{ left: b[0], top: b[1], right: b[2], bottom: b[3], width: b[2] - b[0], height: b[3] - b[1] }] : [];
  };
  const el = (html, box, parent, words) => {
    const n = r.doc.createElement('div');
    n.innerHTML = html;
    const e = n.firstElementChild;
    e._r = box; if (words) e._words = words;
    parent.appendChild(e);
    return e;
  };
  const panel = () => {
    const mg = el('<div class="minigame-container minigame-console"></div>', [0, 0, 1400, 1000], r.doc.body);
    const bar = el('<div class="console-titlebar"></div>', [26, 26, 1374, 100], mg);
    el('<h2>Console title</h2>', [38, 38, 1300, 62], bar, [38, 38, titleRight, 62]);
    el('<p>Subtitle</p>', [38, 66, 1300, 90], bar, [38, 66, 452, 90]);
    el('<button class="minigame-close-button">x</button>', [1326, 34, 1366, 74], mg);
    el('<div class="minigame-game-container"></div>', [10, 10, 1390, 990], mg);
    el('<button>Run</button>', [500, 930, 900, 980], mg);
    r.win.MinigameFramework = { currentMinigame: { _ending: false } };
    return mg;
  };
  return { ...r, panel };
}

test('pass: over a console the timer goes in the title bar, clear of its words and the X', () => {
  const r = consoleRig();
  r.panel();
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.timerSpot?.name, 'header');
  const t = r.timer.getBoundingClientRect();
  for (const b of [[38, 38, 790, 62], [38, 66, 452, 90], [1326, 34, 1366, 74]]) {
    assert.ok(!(t.left < b[2] && b[0] < t.right && t.top < b[3] && b[1] < t.bottom), `timer covers ${b}`);
  }
  assert.ok(t.top >= 14 && t.bottom <= 104, 'over the bar and its frame art, not the panel\'s body');
});

test('pass: title words to the X leave no room in the bar', () => {
  const r = consoleRig(1300);
  r.panel();
  applyLanes(r.doc, r.win);
  assert.notEqual(r.win.__hudLanes.timerSpot?.name, 'header');
});

test('pass: with two panels shown, only the top one\'s title bar is used', () => {
  const r = consoleRig();
  r.panel();
  const over = r.doc.createElement('div');
  over.className = 'minigame-container';
  over._r = [0, 0, 1400, 1000];
  r.doc.body.appendChild(over);
  applyLanes(r.doc, r.win);
  assert.notEqual(r.win.__hudLanes.timerSpot?.name, 'header');
});

// sis02's NIS form at 1400x1000 (12_nisform.png): a 750 px console window, the countdown 375 px wide
// at its CSS width, and about 317 px free each side. The fake timer is 375x72, or (cap)x84 under an
// inline max-width, the label on two lines.
function nisRig() {
  const r = consoleRig(990);
  const base = r.win.Element.prototype.getBoundingClientRect;
  r.win.Element.prototype.getBoundingClientRect = function () {
    if (this.id !== 'scenario-timer-display') return base.call(this);
    const w = this.style.maxWidth ? parseFloat(this.style.maxWidth) : 375;
    const h = this.style.maxWidth ? 84 : 72;
    const l = this.style.left ? parseFloat(this.style.left) : 512;
    const t = this.style.top ? parseFloat(this.style.top) : 24;
    return { left: l, top: t, right: l + w, bottom: t + h, width: w, height: h };
  };
  const el = (html, box, parent) => {
    const n = r.doc.createElement('div');
    n.innerHTML = html;
    const e = n.firstElementChild;
    e._r = box;
    parent.appendChild(e);
    return e;
  };
  const panel = () => {
    const mg = el('<div class="minigame-container minigame-console"></div>', [0, 0, 1400, 1000], r.doc.body);
    const win = el('<div class="console-window"></div>', [325, 62, 1075, 935], mg);
    const bar = el('<div class="console-titlebar"></div>', [337, 76, 1063, 134], win);
    const h2 = el('<h2>NIS initial notification</h2>', [349, 92, 1003, 112], bar);
    h2._words = [349, 92, 990, 112];
    el('<button class="minigame-close-button">x</button>', [1015, 88, 1052, 124], bar);
    el('<div class="minigame-game-container"></div>', [337, 134, 1063, 925], win);
    el('<button>Historian feed frozen</button>', [355, 220, 885, 275], win);
    el('<button>Pick</button>', [355, 900, 595, 935], win);
    r.win.MinigameFramework = { currentMinigame: { _ending: false, closeAnchor: () => win } };
    return mg;
  };
  return { ...r, panel };
}

test('pass: sis02 NIS form: the countdown narrows to sit beside the window, off its title and X', () => {
  const r = nisRig();
  r.panel();
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.timerSpot;
  assert.equal(spot?.name, 'right');
  assert.equal(r.timer.style.maxWidth, '280px');
  const t = r.timer.getBoundingClientRect();
  assert.equal(t.width, 280);
  assert.ok(t.left >= 1075 && t.right <= 1400, JSON.stringify(t));
  assert.equal(r.timer.getAttribute('data-hud-away'), 'right');
  // The box handed to the banner and toasts is the narrow one
  assert.equal(spot.box.right - spot.box.left, 280);
  assert.equal(spot.box.bottom - spot.box.top, 84);
  // Closing the panel: home again, at the CSS width
  r.doc.querySelector('.minigame-container').remove();
  r.win.MinigameFramework = { currentMinigame: null };
  applyLanes(r.doc, r.win);
  assert.equal(r.timer.style.maxWidth, '');
  assert.equal(r.timer.style.left, '');
  r.win.close();
});

test('timerSpot: a header with room does not pre-empt a place clear of the whole panel', () => {
  const s = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 20 }, frame: B(500, 20, 900, 940),
    titles: [B(500, 20, 900, 90)], bars: [{ ...B(500, 20, 900, 90), used: [] }] });
  assert.equal(s.name, 'right');
});

test('pass: an open phone moves the timer beside it, off the header, Notepad and X, and it returns on close', () => {
  const r = rig();
  const mg = r.phone();
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.timerSpot;
  assert.ok(spot, 'timer placed away');
  assert.equal(spot.name, 'right');
  assert.equal(parseFloat(r.timer.style.left), spot.left);
  assert.equal(parseFloat(r.timer.style.top), spot.top);
  assert.equal(r.timer.style.transform, 'none');
  const t = r.timer.getBoundingClientRect();
  for (const sel of ['.minigame-header', '.minigame-close-button', '.notepad', '.reply']) {
    const b = mg.querySelector(sel)._r;
    assert.ok(!(t.left < b[2] && b[0] < t.right && t.top < b[3] && b[1] < t.bottom), `timer covers ${sel}`);
  }
  // Closed: back where the CSS puts it
  mg.remove();
  r.win.MinigameFramework.currentMinigame = null;
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.timerSpot, null);
  assert.equal(r.timer.style.left, '');
  assert.equal(r.timer.style.top, '');
  assert.equal(r.timer.style.transform, '');
  assert.equal(r.timer.hasAttribute('data-hud-away'), false);
  r.win.close();
});

test('pass: a timer sent to a strip no longer pushes the top bar down; one beside the panel or at home does', () => {
  const r = rig();
  const mg = r.phone();
  mg.querySelector('.phone-messages-container').remove();   // no phone box: the fallback strip
  r.doc.querySelector('.reply')._r = [510, 700, 890, 740];
  applyLanes(r.doc, r.win);
  assert.ok(['top', 'bottom'].includes(r.win.__hudLanes.timerSpot.name));
  assert.equal(r.win.__hudLanes.measured.topBarBottom, 0, 'strip: not in the top bar');
  r.win.close();
  const r2 = rig();
  r2.phone();
  applyLanes(r2.doc, r2.win);
  assert.equal(r2.win.__hudLanes.timerSpot.name, 'right');
  assert.equal(r2.win.__hudLanes.measured.topBarBottom, 80, 'beside the panel it still sits in the top band');
  assert.ok(r2.win.__hudLanes.lanes.notify.top >= 80, 'the notify lane starts under it, not behind it (R1 m2)');
  r2.doc.querySelector('.minigame-container').remove();
  r2.win.MinigameFramework.currentMinigame = null;
  applyLanes(r2.doc, r2.win);
  assert.equal(r2.win.__hudLanes.measured.topBarBottom, 80, 'home: the top bar ends under the timer');
  r2.win.close();
});

test('pass: a panel that fills the screen (no phone box): the fallback strips, still clear of header, buttons and X', () => {
  const r = rig();
  const mg = r.phone();
  mg.querySelector('.phone-messages-container').remove();
  r.doc.querySelector('.reply')._r = [510, 700, 890, 740];   // room for the bottom strip
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.timerSpot;
  assert.ok(spot, 'moved');
  assert.ok(['top', 'bottom'].includes(spot.name), spot.name);
  const t = r.timer.getBoundingClientRect();
  for (const sel of ['.minigame-header', '.minigame-close-button', '.notepad', '.reply']) {
    const b = mg.querySelector(sel)._r;
    assert.ok(!(t.left < b[2] && b[0] < t.right && t.top < b[3] && b[1] < t.bottom), `timer covers ${sel}`);
  }
  r.win.close();
});

test('pass: no panel open, the timer is never touched', () => {
  const r = rig();
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.timerSpot, null);
  assert.equal(r.timer.style.left, '');
  r.win.close();
});

test('pass: a timer the CSS hides is left alone while the phone is open', () => {
  const r = rig();
  r.timer.classList.add('hidden');
  r.phone();
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.timerSpot, null);
  assert.equal(r.timer.style.left, '');
  r.win.close();
});

test('pass: a relayout with the phone still open lands on the same spot (no creep)', () => {
  const r = rig();
  r.phone();
  applyLanes(r.doc, r.win);
  const a = { ...r.win.__hudLanes.timerSpot };
  applyLanes(r.doc, r.win);
  applyLanes(r.doc, r.win);
  const b = r.win.__hudLanes.timerSpot;
  assert.equal(b.top, a.top);
  assert.equal(b.left, a.left);
  r.win.close();
});

test('live path: opening the phone and closing it through the started layout moves the timer and brings it back', async () => {
  const r = rig();
  const handle = startHudLanes(r.doc, r.win);
  const tick = () => new Promise(res => setTimeout(res, 80));
  await tick();
  assert.equal(r.timer.style.left, '');
  const mg = r.phone();
  r.win.hudLanesRelayout();
  await tick();
  assert.ok(r.timer.hasAttribute('data-hud-away'));
  mg.remove();
  r.win.MinigameFramework.currentMinigame = null;
  r.win.hudLanesRelayout();
  await tick();
  assert.equal(r.timer.style.left, '');
  handle.stop();
  r.win.close();
});

// ---- R1 fixes

// Counts the passes the started layout makes: __hudLanes is assigned once per pass
function countPasses(win) {
  const c = { n: 0 };
  let v = win.__hudLanes;
  Object.defineProperty(win, '__hudLanes', { configurable: true, get: () => v, set: (x) => { v = x; c.n++; } });
  return c;
}
const wait = (ms) => new Promise(res => setTimeout(res, ms));

async function relayoutsFromPanelChanges(timerDisplay) {
  const r = rig();
  if (timerDisplay) r.timer.style.display = timerDisplay;
  const handle = startHudLanes(r.doc, r.win);
  await wait(80);
  const mg = r.phone();
  r.win.hudLanesRelayout();
  await wait(150);
  const c = countPasses(r.win);
  // The phone's thread changes inside the open panel, ten times over a second and a half
  for (let i = 0; i < 10; i++) {
    const m = r.doc.createElement('div');
    m.className = 'message';
    mg.appendChild(m);
    await wait(150);
  }
  handle.stop();
  r.win.close();
  return c.n;
}

test('M1: a timer hidden with display:none (always in the page) adds no relayouts from changes inside an open panel', async () => {
  const hidden = await relayoutsFromPanelChanges('none');
  const shown = await relayoutsFromPanelChanges(null);
  console.log(`# relayouts over 10 panel changes: timer hidden ${hidden}, timer shown ${shown}`);
  assert.equal(hidden, 0, 'hidden timer: no panel observers');
  assert.ok(shown >= 5, `a shown timer follows the panel (got ${shown})`);
});

test('M1: the timer going from hidden to shown while the panel is open starts the observers', async () => {
  const r = rig();
  r.timer.style.display = 'none';
  const handle = startHudLanes(r.doc, r.win);
  const mg = r.phone();
  r.win.hudLanesRelayout();
  await wait(150);
  r.timer.style.display = '';
  r.win.hudLanesRelayout();
  await wait(150);
  const c = countPasses(r.win);
  const m = r.doc.createElement('div');
  mg.appendChild(m);
  await wait(300);
  assert.ok(c.n >= 1, 'a change inside the panel re-places the timer');
  handle.stop();
  r.win.close();
});

test('m1: the incoming-call banner keeps clear of the moved timer (terminal phone, banner would take the bottom)', () => {
  const r = rig(1400, 800);
  const mg = r.phone();
  // 880 px terminal phone: no room beside it, so the timer goes below it
  mg.querySelector('.phone-messages-container')._r = [260, 20, 1140, 700];
  mg.querySelector('.reply')._r = [300, 650, 1100, 690];
  mg.querySelector('.minigame-header')._r = [260, 20, 1140, 64];
  mg.querySelector('.minigame-close-button')._r = [1090, 24, 1130, 60];
  mg.querySelector('.notepad')._r = [1000, 24, 1080, 60];
  const layer = r.doc.createElement('div');
  layer.id = 'phone-ring-layer';
  layer._r = [550, 12, 850, 92];
  const call = r.doc.createElement('div');
  // A ringing banner now steps aside over a panel; the hold pill is the call strip still placed there
  call.className = 'incoming-call incoming-call-hold';
  call._r = [550, 12, 850, 92];
  layer.appendChild(call);
  r.doc.body.appendChild(layer);
  applyLanes(r.doc, r.win);
  const t = r.win.__hudLanes.timerSpot;
  assert.equal(t.name, 'below');
  const b = r.win.__hudLanes.ringSpot;
  assert.ok(b && b.box, 'the banner is placed');
  assert.ok(!(b.box.left < t.box.right && t.box.left < b.box.right && b.box.top < t.box.bottom && t.box.top < b.box.bottom),
    `banner ${JSON.stringify(b.box)} covers timer ${JSON.stringify(t.box)}`);
  r.win.close();
});

test('m3: HUD zoom 1.5 (a 450x90 timer) still clears the phone, header, Notepad and X', () => {
  const size = { width: 450, height: 90 };
  const frame = B(500, 20, 900, 940);
  const titles = [B(500, 20, 900, 70), B(860, 28, 892, 62)];
  const controls = [B(780, 28, 850, 62), B(510, 890, 890, 930)];
  const s = timerSpot({ vw: 1400, vh: 1000, size, home: { left: 475, top: 20 }, frame, titles, controls });
  assert.equal(s.name, 'right');
  for (const r of [frame, ...titles, ...controls]) assert.ok(!hit(s, size, r), JSON.stringify(r));
});

test('m3: two clocks (a 120 px tall timer) beside a phone stay clear of every blocker', () => {
  const size = { width: 300, height: 120 };
  const frame = B(500, 20, 900, 940);
  const titles = [B(500, 20, 900, 70)];
  const s = timerSpot({ vw: 1400, vh: 1000, size, home: { left: 550, top: 20 }, frame, titles });
  assert.notEqual(s.name, 'default');
  for (const r of [frame, ...titles]) assert.ok(!hit(s, size, r));
  assert.ok(s.left + size.width <= 1400 && s.top + size.height <= 1000);
});

test('m3: a resize from desktop to compact while the phone is open re-places the timer, clear of the header, Notepad and X', () => {
  const r = rig();
  const mg = r.phone();
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.timerSpot.name, 'right');
  // Now a 390x844 screen: the phone fills it
  Object.defineProperty(r.win, 'innerWidth', { value: 390, configurable: true });
  Object.defineProperty(r.win, 'innerHeight', { value: 844, configurable: true });
  mg._r = [0, 0, 390, 844];
  mg.querySelector('.minigame-game-container')._r = [0, 80, 390, 844];
  mg.querySelector('.phone-messages-container')._r = [0, 80, 390, 844];
  mg.querySelector('.minigame-header')._r = [0, 84, 390, 130];
  mg.querySelector('.minigame-close-button')._r = [344, 90, 380, 124];
  mg.querySelector('.notepad')._r = [270, 90, 336, 124];
  mg.querySelector('.reply')._r = [8, 790, 330, 836];
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.timerSpot;
  assert.ok(spot, 'still placed');
  const t = r.timer.getBoundingClientRect();
  assert.ok(t.left >= 0 && t.right <= 390 && t.top >= 0 && t.bottom <= 844, 'on screen');
  for (const sel of ['.minigame-header', '.minigame-close-button', '.notepad', '.reply']) {
    const b = mg.querySelector(sel)._r;
    assert.ok(!(t.left < b[2] && b[0] < t.right && t.top < b[3] && b[1] < t.bottom), `timer covers ${sel} at ${spot.name}`);
  }
  r.win.close();
});

test('m6: with no viewport height the spot is the CSS one, never an off-screen below', () => {
  const s = timerSpot({ vw: 1400, vh: 0, size: SIZE, home: { left: 550, top: 20 }, frame: B(260, 20, 1140, 700), titles: [B(260, 20, 1140, 64)] });
  assert.deepEqual(s, { name: 'default', top: 20, left: 550 });
});

test('m6: rows of a scrolling list are not blockers, and phone texts are', () => {
  const size = { width: 300, height: 60 };
  const frame = B(0, 80, 390, 667);
  // A list row across the top strip would hide the top and bottom strips if counted
  const rows = [{ ...B(0, 0, 390, 70), listRow: true }, { ...B(0, 600, 390, 667), listRow: true }];
  const s = timerSpot({ vw: 390, vh: 667, size, home: { left: 45, top: 92 }, frame: B(0, 0, 390, 667), controls: rows, titles: [B(0, 84, 390, 130)] });
  assert.equal(s.name, 'top');
  // A phone text in the top strip: it is a blocker now
  const withText = timerSpot({ vw: 390, vh: 667, size, home: { left: 45, top: 92 }, frame: B(0, 0, 390, 667), titles: [B(0, 84, 390, 130)], texts: [B(0, 0, 390, 70)] });
  assert.notEqual(withText.name, 'top');
  assert.ok(!hit(withText, size, B(0, 0, 390, 70)) || withText.name === 'default');
});

// ---- a toast over an open panel while the timer stays at its CSS home (backlog 56)

const TIMER_AT_HOME = { left: 337, top: 92, right: 507, bottom: 176 };
const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// 844x390 as live: the timer (170x84) sits at [337,92,507,176]; the chat's frame, title and
// controls leave it clear, so timerSpot keeps it, and the header and a control row refuse the lane
function homeScene({ sidesBlocked = false, ring = false } = {}) {
  const r = rig(844, 390);
  const base = win => win.Element.prototype.getBoundingClientRect;
  const was = base(r.win);
  r.win.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'scenario-timer-display') return { left: 337, top: 92, right: 507, bottom: 176, width: 170, height: 84 };
    if (this.classList?.contains('notification') && this.dataset.h) {
      const w = parseFloat(this.style.width) || 300;
      const h = Number(this.dataset.h);
      return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
    }
    return was.call(this);
  };
  const add = (html, rect, parent = r.doc.body) => {
    const t = r.doc.createElement('template');
    t.innerHTML = html;
    const el = t.content.firstElementChild;
    if (rect) el._r = rect;
    parent.appendChild(el);
    return el;
  };
  if (ring) {
    // A device minigame that yields to a call, so the ringing banner stays up over it: a short frame
    // across the top, a control row low down. The bottom spots are blocked, the one under the frame
    // (top 94) is where the timer sits, and the end of the notify lane (top 184) is clear.
    const dev = add('<div class="minigame-container"></div>', [0, 0, 844, 390]);
    add('<div class="minigame-game-container"></div>', [0, 0, 844, 86], dev);
    add('<button class="key">Keys</button>', [8, 290, 836, 380], dev);
    r.win.MinigameFramework = { currentMinigame: { _ending: false, yieldsToCall: true } };
    const layer = add('<div id="phone-ring-layer"></div>', [242, 12, 602, 104]);
    add('<div class="incoming-call"></div>', [242, 12, 602, 104], layer);
    return { r, layer };
  }
  const mg = add('<div class="minigame-container" data-minigame="person-chat"></div>', [0, 0, 844, 390]);
  const gc = add('<div class="minigame-game-container"></div>', [0, 180, 844, 390], mg);
  add('<div class="person-chat-container"></div>', [0, 180, 844, 390], gc);
  add('<div class="minigame-header">Chat</div>', [8, 184, 780, 214], mg);
  add('<button class="minigame-close-button">x</button>', [800, 184, 836, 218], mg);
  // The lane starts under the timer (top 184). The header at y 184 refuses it; the row only decides
  // where the block goes next. Without it the nearest clear place is just under the header (224), so
  // the old code never touched the timer. Running to 260, it makes the gap above (top 112, where the
  // timer sits) the nearer place than under it (264).
  add('<button class="reply">Options</button>', [8, 182, 836, 260], mg);
  if (sidesBlocked) {
    // Rows either side of the timer leave a 256 px gap round it: the one place a 240 px toast is clear
    add('<button class="reply">Left</button>', [8, 8, 296, 178], mg);
    add('<button class="reply">Right</button>', [552, 8, 836, 178], mg);
  }
  r.win.MinigameFramework = { currentMinigame: { _ending: false } };
  const container = add('<div id="notification-container"></div>');
  const toast = (type, h, extra = '') => {
    const el = add(`<div class="notification ${type} show ${extra}" data-h="${h}"></div>`, null, container);
    el._toast = { type, shownAt: Date.now(), arrivedAt: Date.now(), duration: 5000 };
    return el;
  };
  return { r, container, toast };
}

test('pass: a panel that keeps the timer at home but refuses the lane: the toast block does not land on the timer', () => {
  const { r, container, toast } = homeScene();
  toast('warning', 60);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.timerSpot, null, 'the timer stays at its CSS home');
  const px = v => parseFloat(v);
  const block = { left: px(container.style.left), top: px(container.style.top), right: px(container.style.left) + px(container.style.width), bottom: px(container.style.top) + 60 };
  assert.ok(r.win.__hudLanes.notifyAway, `the block left the lane: ${JSON.stringify(block)}`);
  const t = { left: 337, top: 92, right: 507, bottom: 176 };
  assert.ok(!(block.left < t.right && t.left < block.right && block.top < t.bottom && t.top < block.bottom),
    `toast block ${JSON.stringify(block)} covers the timer ${JSON.stringify(t)}`);
  r.win.close();
});

test('pass: a second warning that would only fit over the timer at home does not stack: it replaces the shown one', () => {
  const { r, container, toast } = homeScene({ sidesBlocked: true });
  const shown = toast('warning', 60);
  const waiting = toast('warning', 60, 'toast-pending');
  waiting._toast.pending = true;
  const answers = [];
  waiting._onReplace = (a) => answers.push(a);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.timerSpot, null, 'the timer stays at its CSS home');
  // Two (60 + gap + 60 = 130) are clear only in the gap round the timer, so once it counts they fit
  // nowhere: the room under the row is 118 px. One toast fits there.
  assert.ok(answers.length >= 1, 'the pending warning was answered (once per pass)');
  assert.ok(!answers.includes('stack'), 'the pending warning must not stack over the countdown');
  assert.ok(answers.every(a => a === shown), 'it replaces the shown warning at its floor');
  const px = v => parseFloat(v);
  const block = { left: px(container.style.left), top: px(container.style.top), right: px(container.style.left) + px(container.style.width), bottom: px(container.style.top) + 60 };
  assert.ok(!meets(block, TIMER_AT_HOME), `toast block ${JSON.stringify(block)} covers the timer`);
  r.win.close();
});

test('pass: a ringing banner over a device keeps off the timer at its CSS home', () => {
  const { r, layer } = homeScene({ ring: true });
  applyLanes(r.doc, r.win);
  const hl = r.win.__hudLanes;
  assert.equal(hl.timerSpot, null, 'the timer stays at its CSS home');
  assert.ok(hl.ringSpot, 'the banner was placed over the device');
  assert.notEqual(layer.style.display, 'none', 'the banner stays up');
  const box = hl.ringSpot.box;
  assert.ok(!meets(box, TIMER_AT_HOME), `${hl.ringSpot.name} banner ${JSON.stringify(box)} covers the timer`);
  r.win.close();
});

test('pass: a phone\'s open objectives sheet has the timer below it, and closing puts it back (phone sweep F10)', () => {
  const r = rig(390, 844);
  const panel = r.doc.createElement('div');
  panel.className = 'objectives-panel objectives-sheet';
  panel._r = [16, 14, 374, 228];
  r.doc.body.appendChild(panel);
  applyLanes(r.doc, r.win);
  assert.equal(r.timer.getAttribute('data-hud-away'), 'sheet');
  assert.equal(parseFloat(r.timer.style.top), 232);
  assert.equal(r.timer.style.left, '', 'stays where the CSS centres it');
  assert.ok(r.win.__hudLanes.measured.topBarBottom >= 292, 'the lanes start under the timer');
  panel.classList.remove('objectives-sheet');
  panel._r = [16, 14, 236, 62];
  applyLanes(r.doc, r.win);
  assert.equal(r.timer.style.top, '');
  assert.equal(r.timer.hasAttribute('data-hud-away'), false);
  r.win.close();
});

// A sheet, a 170 px clock (84 tall, 150 with two) and the dock. The sheet's right edge follows
// --sheet-clock-room as the CSS width rule does; its bottom is 201 (50vh) sideways.
function sheetScene(vw, vh, { clockWidth = 170, clockHeight = 84, bottom = 201, dockTop = 280 } = {}) {
  const r = rig(vw, vh);
  const was = r.win.Element.prototype.getBoundingClientRect;
  const rect = (left, top, right, b) => ({ left, top, right, bottom: b, width: right - left, height: b - top });
  r.win.Element.prototype.getBoundingClientRect = function () {
    if (this === r.timer) {
      // A max-width narrower than the label wraps it onto one more 12px line
      const w = Math.min(clockWidth, parseFloat(this.style.maxWidth) || Infinity);
      const left = this.style.left ? parseFloat(this.style.left) : (vw - w) / 2;
      const top = this.style.top ? parseFloat(this.style.top) : 92;
      return rect(left, top, left + w, top + clockHeight + (w < clockWidth ? 12 : 0));
    }
    if (this.classList?.contains('objectives-sheet')) {
      return rect(16, 14, vw - 16 - (parseFloat(this.style.getPropertyValue('--sheet-clock-room')) || 0), bottom);
    }
    return was.call(this);
  };
  const panel = r.doc.createElement('div');
  panel.className = 'objectives-panel objectives-sheet';
  r.doc.body.appendChild(panel);
  const dock = r.doc.createElement('div');
  dock.id = 'inventory-container';
  dock._r = [200, dockTop, 450, vh];
  r.doc.body.appendChild(dock);
  const room = () => panel.style.getPropertyValue('--sheet-clock-room');
  return { ...r, panel, room };
}

test('pass: sideways (667x375) the timer stands beside the narrowed sheet and the lanes keep their height', () => {
  const r = sheetScene(667, 375);
  applyLanes(r.doc, r.win);
  assert.equal(r.room(), '178px');
  const s = r.panel.getBoundingClientRect();
  const c = r.timer.getBoundingClientRect();
  assert.ok(!meets(s, c), JSON.stringify({ s, c }));
  assert.equal(c.top, s.top);
  assert.equal(c.right, 651);
  assert.equal(c.left - s.right, 8);
  assert.equal(r.timer.getAttribute('data-hud-away'), 'sheet');
  const { measured, lanes } = r.win.__hudLanes;
  assert.equal(measured.topBarBottom, 201);
  assert.ok(lanes.notify.maxHeight + lanes.message.maxHeight > 50, JSON.stringify(lanes));
  applyLanes(r.doc, r.win);
  assert.equal(r.room(), '178px', 'steady on the next pass');
  assert.equal(r.timer.getBoundingClientRect().left, c.left);
  r.win.close();
});

test('pass: sideways, a long label (sis02, about 380 px) wraps beside the sheet, and goes home whole', () => {
  const r = sheetScene(667, 375, { clockWidth: 380 });
  applyLanes(r.doc, r.win);
  const s = r.panel.getBoundingClientRect();
  const c = r.timer.getBoundingClientRect();
  assert.equal(c.width, 240);
  assert.equal(c.left - s.right, 8);
  assert.ok(s.width >= 320, `sheet ${s.width}`);
  assert.equal(r.timer.style.pointerEvents, '', 'it covers no buttons now (under them): taps go through as at home');
  const { measured, lanes } = r.win.__hudLanes;
  assert.equal(measured.topBarBottom, 201);
  assert.ok(lanes.notify.maxHeight + lanes.message.maxHeight > 50, JSON.stringify(lanes));
  r.panel.classList.remove('objectives-sheet');
  applyLanes(r.doc, r.win);
  assert.equal(r.timer.style.maxWidth, '');
  assert.equal(r.timer.style.pointerEvents, '');
  assert.equal(r.timer.getBoundingClientRect().width, 380);
  r.win.close();
});

test('pass: an unchanged sheet room is not written again (the sheet is watched for size)', async () => {
  const r = sheetScene(667, 375);
  applyLanes(r.doc, r.win);
  let writes = 0;
  const mo = new r.win.MutationObserver((l) => { writes += l.length; });
  mo.observe(r.panel, { attributes: true, attributeFilter: ['style'] });
  applyLanes(r.doc, r.win);
  applyLanes(r.doc, r.win);
  await new Promise(res => setTimeout(res, 20));
  assert.equal(writes, 0);
  mo.disconnect();
  r.win.close();
});

test('pass: two clocks sideways stay above the dock', () => {
  const r = sheetScene(667, 375, { clockHeight: 150 });
  applyLanes(r.doc, r.win);
  const c = r.timer.getBoundingClientRect();
  assert.ok(!meets(r.panel.getBoundingClientRect(), c));
  assert.ok(c.bottom < 280, `bottom ${c.bottom}`);
  r.win.close();
});

test('pass: sheet closed, clock hidden or gone, or a panel opened: the sheet room is removed', () => {
  const cases = {
    closed: (r) => r.panel.classList.remove('objectives-sheet'),
    hidden: (r) => r.timer.classList.add('hidden'),
    'display none': (r) => { r.timer.style.display = 'none'; },
    gone: (r) => r.timer.remove(),
    panel: (r) => r.phone(),
    upright: (r) => Object.defineProperty(r.win, 'innerHeight', { value: 900, configurable: true }),
  };
  for (const [name, change] of Object.entries(cases)) {
    const r = sheetScene(667, 375);
    applyLanes(r.doc, r.win);
    assert.ok(r.room(), name);
    change(r);
    applyLanes(r.doc, r.win);
    assert.equal(r.room(), '', name);
    r.win.close();
  }
});

test('pass: a sheet that would be narrower than 320 px keeps its width and the timer goes under it', () => {
  const r = sheetScene(520, 375);   // 520 - 32 - 178 = 310
  applyLanes(r.doc, r.win);
  assert.equal(r.room(), '');
  assert.equal(parseFloat(r.timer.style.top), 205);
  assert.equal(r.timer.style.left, '');
  r.win.close();
});

test('pass: upright (390x844) and desktop (1280x720) set no sheet room', () => {
  const up = sheetScene(390, 844, { bottom: 228, dockTop: 750 });
  applyLanes(up.doc, up.win);
  assert.equal(up.room(), '');
  assert.equal(parseFloat(up.timer.style.top), 232);
  assert.equal(up.timer.style.left, '');
  up.win.close();
  const wide = sheetScene(1280, 720);
  wide.panel.className = 'objectives-panel';
  applyLanes(wide.doc, wide.win);
  assert.equal(wide.room(), '');
  assert.equal(wide.timer.style.top, '');
  assert.equal(wide.timer.style.left, '');
  wide.win.close();
});

test('pass: a sheet too tall leaves an upright screen\'s timer at the bottom edge, still counted by the lanes', () => {
  const r = sheetScene(390, 667, { bottom: 640, dockTop: 600 });
  applyLanes(r.doc, r.win);
  assert.equal(parseFloat(r.timer.style.top), 583);
  assert.ok(r.win.__hudLanes.measured.topBarBottom >= 667);
  r.win.close();
});

// ---- a tall confirm on a phone: the clock is drawn above it (css/hud.css) and must leave its X free

// Measured on sis02's "Disconnect cable" at 844x390: the confirm fills the height, its X level with the top bar
const TALL = { dialog: [142, 11, 702, 390], x: [644, 39, 674, 69], text: [192, 57, 652, 255], ok: [484, 277, 652, 344] };

function confirmScene(vw, vh, { boxes = TALL, home = [302, 15, 542, 61], cls = '' } = {}) {
  const r = rig(vw, vh);
  const was = r.win.Element.prototype.getBoundingClientRect;
  r.win.Element.prototype.getBoundingClientRect = function () {
    if (this !== r.timer) return was.call(this);
    const w = home[2] - home[0];
    const h = home[3] - home[1];
    const left = this.style.left ? parseFloat(this.style.left) : home[0];
    const top = this.style.top ? parseFloat(this.style.top) : home[1];
    return { left, top, right: left + w, bottom: top + h, width: w, height: h };
  };
  const open = () => {
    const t = r.doc.createElement('template');
    t.innerHTML = `<div class="game-confirm-overlay ${cls}"><div class="game-confirm-dialog game-confirm-has-x">`
      + '<button class="game-modal-close">×</button><div class="game-confirm-message">Disconnect?</div>'
      + '<div class="game-confirm-buttons"><button class="game-confirm-btn">Disconnect</button></div></div></div>';
    const ov = t.content.firstElementChild;
    ov._r = [0, 0, vw, vh];
    ov.querySelector('.game-confirm-dialog')._r = boxes.dialog;
    ov.querySelector('.game-modal-close')._r = boxes.x;
    ov.querySelector('.game-confirm-message')._r = boxes.text;
    ov.querySelector('.game-confirm-btn')._r = boxes.ok;
    r.doc.body.appendChild(ov);
    return ov;
  };
  const box = () => { const b = r.timer.getBoundingClientRect(); return B(b.left, b.top, b.right, b.bottom); };
  const over = (q) => { const b = box(); return b.left < q[2] && q[0] < b.right && b.top < q[3] && q[1] < b.bottom; };
  return { ...r, open, box, over };
}
const OVER_X = [450, 14, 690, 62];   // where the top bar's strip put it

test('confirm: a tall one sideways has the clock slid clear of its X, words and button, still on screen, and closing puts it back', () => {
  const r = confirmScene(844, 390, { home: OVER_X });
  const ov = r.open();
  applyLanes(r.doc, r.win);
  for (const part of ['x', 'text', 'ok']) assert.equal(r.over(TALL[part]), false, `clear of the ${part}`);
  const first = r.box();
  assert.ok(first.left >= 0 && first.top >= 0 && first.right <= 844 && first.bottom <= 390);
  assert.equal(r.timer.getAttribute('data-hud-away'), 'confirm');
  assert.deepEqual(r.win.__hudLanes.timerSpot.box, first, 'the later lanes read the moved box');
  applyLanes(r.doc, r.win);
  assert.deepEqual(r.box(), first, 'a second pass gives the same spot');
  ov.remove();
  applyLanes(r.doc, r.win);
  assert.deepEqual(r.box(), B(...OVER_X));
  assert.equal(r.timer.hasAttribute('data-hud-away'), false);
  r.win.close();
});

test('confirm: a short one that the clock already clears leaves the clock alone', () => {
  const boxes = { dialog: [145, 200, 700, 385], x: [648, 214, 672, 238], text: [177, 236, 668, 310], ok: [340, 325, 505, 365] };
  const r = confirmScene(844, 390, { home: OVER_X, boxes });
  r.open();
  applyLanes(r.doc, r.win);
  assert.deepEqual(r.box(), B(...OVER_X));
  assert.equal(r.timer.hasAttribute('data-hud-away'), false);
  r.win.close();
});

test('confirm: upright, a tall one has the clock above it', () => {
  const boxes = { dialog: [20, 110, 370, 734], x: [326, 120, 356, 150], text: [52, 138, 338, 640], ok: [110, 660, 280, 704] };
  const r = confirmScene(390, 844, { home: [75, 92, 315, 176], boxes });
  r.open();
  applyLanes(r.doc, r.win);
  assert.deepEqual(r.box(), B(75, 24, 315, 108));
  r.win.close();
});

test('confirm: signs, the ending check and desktop are left alone (the clock is under those)', () => {
  for (const [vw, vh, cls] of [[844, 390, 'game-display-overlay'], [844, 390, 'ending-check-overlay'], [1280, 720, '']]) {
    const r = confirmScene(vw, vh, { home: OVER_X, cls });
    r.open();
    applyLanes(r.doc, r.win);
    assert.deepEqual(r.box(), B(...OVER_X), `${vw}x${vh} ${cls}`);
    r.win.close();
  }
});

test('confirmClockSpot: nowhere clear means under the confirm; already clear means no move', () => {
  const all = B(0, 0, 844, 390);
  assert.equal(confirmClockSpot({ vw: 844, vh: 390, box: B(...OVER_X), dialog: all, parts: [all], xs: [B(...TALL.x)] }), 'under');
  assert.equal(confirmClockSpot({ vw: 844, vh: 390, box: B(...OVER_X), dialog: all, parts: [B(...TALL.ok)], xs: [B(20, 20, 50, 50)] }), null);
});

test('confirm: with no clear spot the clock goes under it, so the X shows, and comes back up on close', () => {
  // The same confirm a few lines longer: its words start at 40, too high for the clock at the top edge
  const boxes = { ...TALL, dialog: [142, 0, 702, 390], x: [644, 28, 674, 58], text: [192, 40, 652, 270], ok: [200, 284, 652, 351] };
  const r = confirmScene(844, 390, { home: OVER_X, boxes });
  const ov = r.open();
  applyLanes(r.doc, r.win);
  assert.equal(r.timer.style.zIndex, '1600');
  assert.deepEqual(r.box(), B(...OVER_X), 'not moved');
  ov.remove();
  applyLanes(r.doc, r.win);
  assert.equal(r.timer.style.zIndex, '');
  r.win.close();
});

test('confirm: the layer it drops to is the clock\'s own one in css/hud.css', () => {
  const css = readFileSync(join(here, '../../public/break_escape/css/hud.css'), 'utf8');
  const own = css.match(/\n#scenario-timer-display[^{]*\{[^}]*z-index:\s*(\d+)/);
  assert.equal(Number(own[1]), TIMER_Z);
});

test('confirm: a clock in the top bar\'s strip (as live) moves, keeps the strip and its pill, and goes back', () => {
  const r = confirmScene(844, 390, { home: [302, 92, 542, 140] });
  const add = (props, box) => { const e = r.doc.createElement('div'); Object.assign(e, props); e._r = box; r.doc.body.appendChild(e); };
  add({ className: 'objectives-panel collapsed' }, [16, 14, 300, 62]);
  add({ id: 'toggle-buttons-container' }, [700, 14, 828, 72]);
  applyLanes(r.doc, r.win);
  const strip = r.box();
  const pillRoom = () => r.doc.documentElement.style.getPropertyValue('--hud-pill-room');
  const room = pillRoom();
  assert.equal(r.timer.getAttribute('data-hud-away'), 'strip');
  assert.ok(room);
  assert.equal(r.over(TALL.x), true, 'the strip stands over the X');
  const ov = r.open();
  applyLanes(r.doc, r.win);
  for (const part of ['x', 'text', 'ok']) assert.equal(r.over(TALL[part]), false, `clear of the ${part}`);
  const first = r.box();
  assert.equal(r.doc.body.classList.contains('hud-bar-strip'), true);
  assert.equal(pillRoom(), room);
  applyLanes(r.doc, r.win);
  assert.deepEqual(r.box(), first);
  ov.remove();
  applyLanes(r.doc, r.win);
  assert.deepEqual(r.box(), strip);
  assert.equal(r.timer.getAttribute('data-hud-away'), 'strip');
  r.win.close();
});

test('confirm: a clock sent below it, low on the screen, leaves the top bar and does not push the lanes down', () => {
  const boxes = { dialog: [142, 2, 702, 300], x: [644, 12, 674, 42], text: [192, 30, 652, 200], ok: [484, 220, 652, 280] };
  const r = confirmScene(844, 390, { home: [302, 92, 542, 140], boxes });
  const add = (props, box) => { const e = r.doc.createElement('div'); Object.assign(e, props); e._r = box; r.doc.body.appendChild(e); };
  add({ className: 'objectives-panel collapsed' }, [16, 14, 300, 62]);
  add({ id: 'toggle-buttons-container' }, [700, 14, 828, 72]);
  applyLanes(r.doc, r.win);
  assert.equal(r.timer.getAttribute('data-hud-away'), 'strip');
  r.open();
  applyLanes(r.doc, r.win);
  assert.equal(r.box().top, 302);
  assert.equal(r.timer.getAttribute('data-hud-away'), 'confirm');
  r.win.close();
});

// Measured live at 667x375: the confirm fills the screen and its words start at 46
test('confirm: on a small phone the clock stands in the gap left of the button', () => {
  const boxes = { dialog: [54, 0, 614, 379], x: [556, 28, 586, 58], text: [104, 46, 564, 244], ok: [396, 266, 564, 333] };
  const r = confirmScene(667, 375, { home: [273, 14, 513, 62], boxes });
  const ov = r.open();
  applyLanes(r.doc, r.win);
  assert.deepEqual(r.box(), B(104, 276, 344, 324));
  assert.equal(r.timer.style.zIndex, '');
  for (const part of ['x', 'text', 'ok']) assert.equal(r.over(boxes[part]), false, part);
  ov.remove();
  applyLanes(r.doc, r.win);
  assert.deepEqual(r.box(), B(273, 14, 513, 62));
  r.win.close();
});
