// The scenario countdown keeps clear of an open panel's header, buttons and X (backlog: "Scenario timer
// box covers the open phone's top bar"). timerSpot is pure; the pass test uses a fake phone box.
// HUD_LANES_FILE points the pass tests at another copy of hud-lanes.js (used to prove they fail on the old code).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const target = process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(here, '../../public/break_escape/js/ui/hud-lanes.js')).href;
const { timerSpot, toastSpot, applyLanes, startHudLanes } = await import(target);

const B = (left, top, right, bottom) => ({ left, top, right, bottom });
const hit = (s, size, r) => s.left < r.right && r.left < s.left + size.width && s.top < r.bottom && r.top < s.top + size.height;
const SIZE = { width: 300, height: 60 };

// ---- timerSpot (pure)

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
  const keepOut = [B(1000, 8, 1390, 70)];
  const s = timerSpot({ vw: 1400, vh: 1000, size: SIZE, home: { left: 550, top: 20 }, frame, keepOut });
  assert.equal(s.name, 'left');
  assert.ok(s.left + SIZE.width < frame.left);
  assert.ok(!hit(s, SIZE, keepOut[0]));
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

test('timerSpot: the compact full-width phone (390x844): above its frame, in the strip over the header', () => {
  const frame = B(0, 80, 390, 844);
  const titles = [B(0, 84, 390, 130), B(344, 90, 380, 124)];
  const controls = [B(8, 790, 330, 836), B(336, 790, 384, 836)];
  const s = timerSpot({ vw: 390, vh: 844, size: { width: 300, height: 56 }, home: { left: 45, top: 92 }, frame, titles, controls });
  assert.equal(s.name, 'above');
  for (const r of [...titles, ...controls]) assert.ok(!hit(s, { width: 300, height: 56 }, r));
  assert.ok(s.top >= 0 && s.top + 56 <= 80);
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
  const keepOut = [B(8, 8, 200, 60), B(300, 8, 382, 60)];
  const s = timerSpot({ vw: 390, vh: 667, size, home: { left: 45, top: 92 }, frame, titles, keepOut, controls: [B(8, 140, 380, 200)] });
  assert.equal(s.name, 'bottom');
  assert.ok(s.top + size.height <= 667);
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
  // Even the fallback rungs never cover it
  const tight = toastSpot({ vw: 1400, vh: 200, lane, heightAt: () => 150, timer: B(0, 0, 1400, 200) });
  assert.ok(tight);
});

// ---- the layout pass, with a fake phone box (jsdom has no layout engine: boxes by hand)

function rig(vw = 1400, vh = 1000) {
  const win = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: vw, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: vh, configurable: true });
  const doc = win.document;
  const rect = (r) => ({ left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] });
  win.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'scenario-timer-display') {
      // 300x60, where the CSS puts it (centred, top 20) unless the pass placed it
      const l = this.style.left ? parseFloat(this.style.left) : 550;
      const t = this.style.top ? parseFloat(this.style.top) : 20;
      return rect([l, t, l + 300, t + 60]);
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

test('pass: a timer placed away no longer pushes the top bar down; one at home does', () => {
  const r = rig();
  r.phone();
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.measured.topBarBottom, 0, 'moved: not in the top bar');
  r.doc.querySelector('.minigame-container').remove();
  r.win.MinigameFramework.currentMinigame = null;
  applyLanes(r.doc, r.win);
  assert.equal(r.win.__hudLanes.measured.topBarBottom, 80, 'home: the top bar ends under the timer');
  r.win.close();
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
