// UI backlog 5d: the incoming-call banner keeps clear of an open minigame's title bar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';
import { ringLayerSpot, ringUnderTopBar, measureMinigame, applyLanes, startHudLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const B = (left, top, right, bottom) => ({ left, top, right, bottom });
const overlaps = (s, size, r) => s.left < r.right && r.left < s.left + size.width && s.top < r.bottom && r.top < s.top + size.height;

// Boxes measured live from the PIN pad ("Enter PIN: Director's Safe", m01) with R1's code.
// 915x412: title 98..506 x 67..115, X, 4 rows of keys (1..3 at y 114..154, bottom row ends y 298).
const PIN_915 = {
  vw: 915, vh: 412, size: { width: 360, height: 92 }, lane: { top: 84, left: 16, width: 883 },
  titles: [B(98, 67, 506, 115), B(805, 28, 831, 54)],
  controls: [B(805, 28, 831, 54), B(545, 114, 625, 154), B(627, 114, 707, 154), B(709, 114, 789, 154),
    B(545, 162, 625, 202), B(627, 162, 707, 202), B(709, 162, 789, 202), B(545, 210, 625, 250), B(627, 210, 707, 250),
    B(709, 210, 789, 250), B(545, 258, 625, 298), B(627, 258, 707, 298), B(709, 258, 789, 298)],
  frame: B(78, 20, 838, 390)
};
// 390x844: title 22..368 x 151..199, display 22..368 x 215..265, keys below.
const PIN_390 = {
  vw: 390, vh: 844, size: { width: 358, height: 94 }, lane: { top: 84, left: 16, width: 358 },
  titles: [B(22, 151, 368, 199), B(355, 28, 381, 54)],
  controls: [B(355, 28, 381, 54), B(22, 215, 368, 265), B(40, 290, 130, 340), B(150, 290, 240, 340), B(260, 290, 350, 340),
    B(40, 350, 130, 400), B(150, 350, 240, 400), B(260, 350, 350, 400), B(40, 410, 130, 460), B(150, 410, 240, 460),
    B(260, 410, 350, 460), B(40, 470, 130, 520), B(150, 470, 240, 520), B(260, 470, 350, 520)],
  frame: B(14, 120, 376, 640)
};

test('PIN pad at 915x412: the banner goes to the bottom and covers no key, display, title or X', () => {
  const s = ringLayerSpot(PIN_915);
  assert.equal(s.name, 'bottom');
  for (const r of [...PIN_915.titles, ...PIN_915.controls]) assert.ok(!overlaps(s, PIN_915.size, r), JSON.stringify(r));
  assert.ok(s.top + PIN_915.size.height <= PIN_915.vh);
});

test('PIN pad at 390x844: the banner covers no key, display, title or X, and stays on screen', () => {
  const s = ringLayerSpot(PIN_390);
  assert.notEqual(s.name, 'default');
  for (const r of [...PIN_390.titles, ...PIN_390.controls]) assert.ok(!overlaps(s, PIN_390.size, r), JSON.stringify(r));
  assert.ok(s.top >= 0 && s.top + PIN_390.size.height <= PIN_390.vh);
});

test('the R1 lane spot at 915x412 (539,84) is rejected: it covers keys 1 to 3', () => {
  const keys = PIN_915.controls.slice(1, 4);
  assert.ok(keys.every(k => overlaps({ left: 539, top: 84 }, PIN_915.size, k)));
  const s = ringLayerSpot(PIN_915);
  assert.ok(!(s.left === 539 && s.top === 84));
});

test('no spot clear of controls: the original top centre', () => {
  const full = { vw: 400, vh: 300, size: { width: 360, height: 92 }, titles: [B(0, 0, 400, 300)], controls: [] };
  assert.deepEqual(ringLayerSpot(full), { name: 'default', top: 12, left: 20 });
});

test('the below spot is clamped to the viewport (review R2 n3: the clamp is reached)', () => {
  // Bottom row y 190..284 is blocked across the width, so both bottom spots fail. Under the frame
  // is y 288 (control bottom 284 + 4 margin is clear), which would run off a 300px screen: the
  // clamp pulls it to 190, blocked again, so the banner falls back to the top centre.
  const base = { vw: 390, vh: 300, size: { width: 358, height: 94 }, titles: [B(0, 0, 390, 50)],
    controls: [B(0, 190, 390, 284)], frame: B(0, 0, 390, 280) };
  const s = ringLayerSpot(base);
  assert.equal(s.name, 'default');
  // With room under the frame the same row yields the below spot, unclamped
  const roomy = ringLayerSpot({ ...base, frame: B(0, 0, 390, 60) });
  assert.deepEqual(roomy, { name: 'below', top: 68, left: 16 });
});

test('no minigame boxes: the banner stays top centre', () => {
  assert.deepEqual(ringLayerSpot({ vw: 915, vh: 412, size: { width: 360, height: 92 } }), { name: 'default', top: 12, left: 278 });
});

test('the lanes module places #phone-ring-layer after the other lanes and watches it', () => {
  const src = readFileSync(join(root, 'ui/hud-lanes.js'), 'utf8');
  assert.match(src, /const ringSpot = placeRingLayer\(doc, win, lanes, measure, timerBox, \{ panelOpen,[^;]*\}\);\s*(?:const pillMoved = )?sizePill\(doc, m, ringSpot[^;]*\);\s*const block = placeNotifyBlock\(doc, win, lanes, measure, prevBlock, ringSpot, timerBox, m\.dockTop, clueFits \? clueShown : 0, dialog, bossHold\);\s*win\.__hudLanes/);
  assert.match(src, /getElementById\('phone-ring-layer'\)/);
  assert.match(src, /mo\.observe\(ring, \{ childList: true/);
  assert.match(src, /MINIGAME_TITLES = \[[^\n]*console-titlebar[^\n]*minigame-close-button/);
});

// ---- the real measuring path in jsdom (review R2 m1): no layout engine, so each element's box is
// given by hand. Fails if the control collectors in measureMinigame are removed.
function rig(vw = 915, vh = 412) {
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
  const win = dom.window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    const r = this._r || [0, 0, 0, 0];
    return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] };
  };
  const doc = win.document;
  const add = (html, rect, parent = doc.body) => {
    const t = doc.createElement('template');
    t.innerHTML = html;
    const el = t.content.firstElementChild;
    el._r = rect;
    parent.appendChild(el);
    return el;
  };
  return { win, doc, add };
}

function pinScene({ win, doc, add }) {
  const mg = add('<div class="minigame-container"></div>', [78, 20, 838, 390]);
  add('<div class="minigame-game-container"></div>', [78, 20, 838, 390], mg);
  add('<div class="minigame-header">Enter PIN</div>', [98, 67, 506, 115], mg);
  add('<button class="minigame-close-button">x</button>', [805, 28, 831, 54], mg);
  add('<div class="pin-minigame-display">----</div>', [545, 70, 789, 110], mg);
  for (let i = 0; i < 3; i++) add('<button class="pin-key">1</button>', [545 + i * 82, 114, 625 + i * 82, 154], mg);
  add('<div class="clicky" style="cursor: pointer">row</div>', [545, 258, 789, 298], mg);   // pointer cursor only
  add('<div class="backdrop" style="cursor: pointer"></div>', [0, 0, 915, 300], mg);       // over half the screen
  add('<button class="hidden-key" style="display: none">z</button>', [545, 300, 625, 340], mg);
  return mg;
}

test('measureMinigame collects titles, buttons, the PIN display and pointer-cursor rows, and skips the backdrop and hidden controls', () => {
  const r = rig();
  pinScene(r);
  const m = measureMinigame(r.doc, r.win);
  assert.equal(m.titles.length, 2, 'header and X');
  const has = (box) => m.controls.some(c => c.left === box[0] && c.top === box[1] && c.right === box[2] && c.bottom === box[3]);
  assert.ok(has([545, 114, 625, 154]), 'a key');
  assert.ok(has([709, 114, 789, 154]), 'the third key');
  assert.ok(has([545, 70, 789, 110]), 'the PIN display');
  assert.ok(has([805, 28, 831, 54]), 'the X is also a control');
  assert.ok(has([545, 258, 789, 298]), 'a pointer-cursor row');
  assert.ok(!has([0, 0, 915, 300]), 'a backdrop over half the screen is no control');
  assert.ok(!has([545, 300, 625, 340]), 'a hidden control is skipped');
  assert.equal(m.controls.length, 6);
  assert.deepEqual(m.frame, { left: 78, top: 20, right: 838, bottom: 390 });
});

test('the laptop frame\'s app name counts as a title, so the ringing banner keeps off it', () => {
  const r = rig();
  const mg = pinScene(r);
  r.add('<span class="laptop-frame-name">Catches</span>', [400, 12, 520, 40], mg);
  assert.ok(measureMinigame(r.doc, r.win).titles.some(t => t.left === 400 && t.top === 12 && t.right === 520));
});

test('applyLanes places a ringing banner clear of every measured control and records the spot', () => {
  const r = rig();
  pinScene(r);
  const layer = r.add('<div id="phone-ring-layer"></div>', [278, 12, 638, 104]);
  r.add('<div class="incoming-call incoming-call-hold"></div>', [278, 12, 638, 104], layer);
  r.win.Element.prototype.getBoundingClientRect = ((orig) => function () {
    if (this.id === 'phone-ring-layer') return { left: 278, top: 12, right: 638, bottom: 104, width: 360, height: 92 };
    return orig.call(this);
  })(r.win.Element.prototype.getBoundingClientRect);
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.ringSpot;
  assert.notEqual(spot.name, 'default');
  assert.equal(parseInt(layer.style.top, 10), spot.top);
  assert.equal(parseInt(layer.style.left, 10), spot.left);
  const m = measureMinigame(r.doc, r.win);
  for (const c of [...m.titles, ...m.controls]) assert.ok(!overlaps(spot, { width: 360, height: 92 }, c), JSON.stringify(c));
  // Mutation target: without the control collectors the banner would sit on the keys at the top
  assert.ok(m.controls.length >= 5);
});

test('R2 m2: a control added inside the open minigame while the banner rings moves the banner', async () => {
  const r = rig();
  pinScene(r);
  const layer = r.add('<div id="phone-ring-layer"></div>', [278, 12, 638, 104]);
  r.add('<div class="incoming-call incoming-call-hold"></div>', [278, 12, 638, 104], layer);
  const orig = r.win.Element.prototype.getBoundingClientRect;
  r.win.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'phone-ring-layer') return { left: 278, top: 12, right: 638, bottom: 104, width: 360, height: 92 };
    return orig.call(this);
  };
  const handle = startHudLanes(r.doc, r.win);
  const tick = () => new Promise(res => setTimeout(res, 80));
  await tick();
  const first = { ...r.win.__hudLanes.ringSpot };
  assert.equal(first.name, 'bottom');
  // A late button where the banner now sits
  r.add('<button class="late">LATE</button>', [first.left + 20, first.top + 10, first.left + 200, first.top + 50], r.doc.querySelector('.minigame-container'));
  await tick();
  const second = r.win.__hudLanes.ringSpot;
  assert.ok(second.left !== first.left || second.top !== first.top, 'banner moved off the late button');
  assert.ok(!overlaps(second, { width: 360, height: 92 }, B(first.left + 20, first.top + 10, first.left + 200, first.top + 50)));
  // The banner goes: the minigame observer is dropped, so a change inside no longer re-places anything
  layer.querySelector('.incoming-call').remove();
  await tick();
  assert.equal(layer.style.top, '', 'inline placing cleared');
  handle.stop();
  r.win.close();
});

// ---- a call waiting during a person-chat conversation keeps off the line being read.
// 1200x800 as in the m07 proof shot A2-L21-fate-arrested: dialogue text 50..950 x 625..720, Skip
// 990..1162 x 695..755, X top right. The bottom spots used to count as clear and sat on the text.
const CHAT_1200 = {
  vw: 1200, vh: 800, size: { width: 360, height: 92 }, lane: { top: 84, left: 16, width: 1168 },
  titles: [B(1150, 20, 1180, 50)],
  controls: [B(990, 695, 1162, 755), B(1150, 20, 1180, 50)],
  frame: B(40, 40, 1160, 760)
};
const CHAT_TEXT = B(50, 625, 950, 720);

test('person-chat: the banner keeps off the dialogue text instead of taking the bottom spot', () => {
  const size = CHAT_1200.size;
  const old = ringLayerSpot(CHAT_1200);
  assert.equal(old.name, 'bottom', 'without the text as a blocker the bottom centre looks clear');
  assert.ok(overlaps(old, size, CHAT_TEXT), 'and that is on the text');
  const s = ringLayerSpot({ ...CHAT_1200, reading: [CHAT_TEXT] });
  assert.ok(!overlaps(s, size, CHAT_TEXT), JSON.stringify(s));
  for (const c of [...CHAT_1200.titles, ...CHAT_1200.controls]) assert.ok(!overlaps(s, size, c), JSON.stringify(c));
  assert.equal(s.name, 'lane');
});

function chatScene({ win, doc, add }, line = 'You are under arrest.') {
  const mg = add('<div class="minigame-container"></div>', [0, 0, 1200, 800]);
  add('<div class="minigame-game-container"></div>', [40, 40, 1160, 760], mg);
  add('<button class="minigame-close-button">x</button>', [1150, 20, 1180, 50], mg);
  const p = add(`<p class="person-chat-dialogue-text" id="dialogue-text">${line}</p>`, [50, 625, 950, 720], mg);
  add('<button class="person-chat-skip">Skip</button>', [990, 695, 1162, 755], mg);
  return p;
}

function ringRig() {
  const r = rig(1200, 800);
  const layer = r.add('<div id="phone-ring-layer"></div>', [420, 12, 780, 104]);
  r.add('<div class="incoming-call incoming-call-hold incoming-call-waiting"></div>', [420, 12, 780, 104], layer);
  const orig = r.win.Element.prototype.getBoundingClientRect;
  r.win.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'phone-ring-layer') return { left: 420, top: 12, right: 780, bottom: 104, width: 360, height: 92 };
    return orig.call(this);
  };
  return { ...r, layer };
}

test('person-chat DOM: measureMinigame reports the dialogue text and the placed layer avoids it', () => {
  const r = ringRig();
  chatScene(r);
  const m = measureMinigame(r.doc, r.win);
  assert.deepEqual(m.reading, [CHAT_TEXT]);
  assert.equal(m.texts.length, 0, 'phone-thread bubbles are a separate list');
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.ringSpot;
  assert.ok(!overlaps(spot, { width: 360, height: 92 }, CHAT_TEXT), JSON.stringify(spot));
  assert.equal(parseInt(r.layer.style.top, 10), spot.top);
  r.win.close();
});

test('person-chat DOM: a scrolled caption counts only the visible part of the line (R1 S1)', () => {
  const r = ringRig();
  const mg = r.add('<div class="minigame-container"></div>', [0, 0, 1200, 800]);
  r.add('<div class="minigame-game-container"></div>', [40, 40, 1160, 760], mg);
  const cap = r.add('<div class="person-chat-caption-area"></div>', [50, 600, 950, 760], mg);
  // A long line scrolled up inside the caption: its box runs far above the caption's top
  r.add('<p class="person-chat-dialogue-text">A very long line.</p>', [50, 200, 950, 720], cap);
  assert.deepEqual(measureMinigame(r.doc, r.win).reading, [B(50, 600, 950, 720)]);
  r.win.close();
});

test('person-chat DOM: an empty dialogue line blocks nothing', () => {
  const r = ringRig();
  chatScene(r, '');
  assert.equal(measureMinigame(r.doc, r.win).reading.length, 0);
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.ringSpot.name, 'bottom');
  r.win.close();
});

// ---- a second call over a person chat keeps off the speaker (small screens item 3a) ----
const CHAT_1280 = {
  vw: 1280, vh: 720, size: { width: 360, height: 56 }, lane: { top: 86, left: 660, width: 600 },
  titles: [B(1237, 17, 1263, 43)],
  controls: [B(1237, 17, 1263, 43), B(1062, 620, 1238, 678)],
  reading: [B(40, 640, 620, 676)],
  frame: B(0, 0, 1280, 720)
};
const clear = (s, input) => [...input.titles, ...input.controls, ...input.reading, ...input.avoid]
  .every(r => !overlaps(s, input.size, r));

test('1280x720 person chat: without the speaker to avoid, the card lands on her head', () => {
  assert.deepEqual(ringLayerSpot(CHAT_1280), { name: 'lane', top: 86, left: 900 });
});

test('1280x720 person chat: the card goes to a clear spot off the speaker', () => {
  const low = { ...CHAT_1280, avoid: [B(704, 80, 1088, 720)] };
  const s = ringLayerSpot(low);
  assert.deepEqual(s, { name: 'default', top: 12, left: 460 });
  assert.ok(clear(s, low));
  const closeUp = { ...CHAT_1280, avoid: [B(666, 0, 1126, 720)] };
  const t = ringLayerSpot(closeUp);
  assert.deepEqual(t, { name: 'top-left', top: 12, left: 16 });
  assert.ok(clear(t, closeUp));
});

test('844x390 person chat: the card goes to a clear spot off the speaker', () => {
  const a = { vw: 844, vh: 390, size: { width: 440, height: 60 }, lane: { top: 84, left: 16, width: 812 },
    titles: [B(805, 12, 831, 38)], controls: [B(805, 12, 831, 38), B(640, 320, 820, 370)],
    reading: [B(16, 330, 420, 360)], frame: B(0, 0, 844, 390), avoid: [B(498, 0, 738, 390)] };
  const s = ringLayerSpot(a);
  assert.deepEqual(s, { name: 'top-left', top: 12, left: 16 });
  assert.ok(clear(s, a));
});

test('nothing clear of the speaker: the card still shows, where it did before', () => {
  const full = { ...CHAT_1280, avoid: [B(0, 0, 1280, 720)] };
  assert.deepEqual(ringLayerSpot(full), ringLayerSpot(CHAT_1280));
});

test('measureMinigame reads where the speaker is drawn, in screen px, not the whole canvas', () => {
  const { win, doc, box } = domAt(1280, 720);
  const mg = doc.createElement('div'); mg.className = 'minigame-container'; box(mg, 0, 0, 1280, 720);
  const c = doc.createElement('canvas'); c.className = 'person-chat-portrait'; box(c, 0, 0, 1280, 720);
  c.width = 2560; c.height = 1440;
  c.dataset.figure = '1408,-46,768,1536';
  mg.append(c); doc.body.append(mg);
  const m = measureMinigame(doc, win);
  assert.deepEqual(m.figures, [B(704, 0, 1088, 720)]);
  assert.deepEqual(m.canvases, []);
  delete c.dataset.figure;
  assert.deepEqual(measureMinigame(doc, win).figures, []);
  win.close();
});

function domAt(vw, vh) {
  const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    const r = this._r || [0, 0, 0, 0];
    return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] };
  };
  const box = (el, ...r) => { el._r = r; return el; };
  return { win, doc: win.document, box };
}

// ---- no panel open: the banner or pill goes under the countdown (m01 launch bar, live proof B1)
test('ringUnderTopBar: home when clear, else under each box in its way, null with no room below', () => {
  const size = { width: 360, height: 40 };
  const home = { left: 420, top: 12 };
  assert.equal(ringUnderTopBar({ vh: 800, size, home, blocks: [null, null] }), null);
  assert.equal(ringUnderTopBar({ vh: 800, size, home, blocks: [B(10, 20, 300, 90)] }), null, 'a timer to the side');
  assert.deepEqual(ringUnderTopBar({ vh: 800, size, home, blocks: [B(450, 20, 750, 90)] }), { name: 'under', top: 98, left: 420 });
  assert.deepEqual(ringUnderTopBar({ vh: 800, size, home, blocks: [B(400, 100, 800, 140), B(450, 20, 750, 90)] }),
    { name: 'under', top: 148, left: 420 }, 'the boss bar under the timer too');
  assert.equal(ringUnderTopBar({ vh: 120, size, home, blocks: [B(450, 20, 750, 90)] }), null);
});

test('no panel open: the call-waiting pill moves under the countdown, and home when it goes', () => {
  const r = ringRig();
  const timer = r.add('<div id="scenario-timer-display">SENDING</div>', [450, 20, 750, 90]);
  applyLanes(r.doc, r.win);
  const spot = r.win.__hudLanes.ringSpot;
  assert.equal(spot.name, 'under');
  assert.ok(!overlaps(spot, { width: 360, height: 92 }, B(450, 20, 750, 90)), JSON.stringify(spot));
  assert.equal(parseInt(r.layer.style.top, 10), 98);
  assert.equal(r.layer.style.transform, 'none');
  assert.equal(spot.box.top, 98, 'the toasts keep off the moved pill');
  timer.classList.add('hidden');
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.ringSpot.name, 'default');
  assert.equal(r.layer.style.top, '');
  r.win.close();
});

test('Mission Brief on a sideways phone: the pill takes the top left, off the X under the top centre', () => {
  // Measured from the lodge's opening at 844x390: the paper 220..622, its X, MORE at the foot, Continue bottom right
  const brief = { vw: 844, vh: 390, size: { width: 360, height: 38 }, lane: { top: 12, left: 468, width: 360 }, frame: B(220, 12, 622, 376),
    titles: [B(318, 58, 526, 82), B(585, 22, 612, 50)], controls: [B(585, 22, 612, 50), B(484, 346, 597, 370), B(695, 314, 820, 374)] };
  const s = ringLayerSpot(brief);
  assert.equal(s.name, 'top-left');
  for (const r of [...brief.titles, ...brief.controls]) assert.ok(!overlaps(s, brief.size, r), JSON.stringify(r));
  // a top centre that covers nothing is still chosen before the corner
  const noX = { ...brief, titles: [brief.titles[0]], controls: brief.controls.slice(1) };
  assert.equal(ringLayerSpot({ ...noX, lane: undefined }).name, 'default');
});
