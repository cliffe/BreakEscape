// Combat slice 7 (B1): the boss bar is placed by arithmetic below the measured top bar, outside TOP_BAR,
// and the notify lane starts below it. jsdom has no layout, so boxes are given by hand.
// Run with: node --test test/js/hud-lanes-boss-bar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyLanes, foldBossBar, computeLanes, measureHud, BOSS_BAR_HEIGHT, LANE_GAP } from '../../public/break_escape/js/ui/hud-lanes.js';

const M = (over = {}) => ({ vw: 1280, vh: 800, compact: false, topBarBottom: 60, dockTop: 700, notifyTopMin: 78, ...over });

test('foldBossBar: no bar, no change', () => {
  const m = M();
  assert.equal(foldBossBar(m, { on: false }), null);
  assert.equal(m.topBarBottom, 60);
});

test('foldBossBar: top is a gap below max(top bar, notify minimum); notify lane starts a gap below the bar', () => {
  const m = M();
  const b = foldBossBar(m, { on: true, zoom: 1 });
  assert.equal(b.top, 78 + LANE_GAP);
  assert.equal(b.height, BOSS_BAR_HEIGHT);
  assert.equal(m.topBarBottom, b.top + b.height);
  assert.equal(computeLanes(m).notify.top, b.top + b.height + LANE_GAP);
});

test('foldBossBar: a low top bar wins over the notify minimum; height scales with the HUD zoom', () => {
  const m = M({ topBarBottom: 150 });
  const b = foldBossBar(m, { on: true, zoom: 1.5 });
  assert.equal(b.top, 150 + LANE_GAP);
  assert.equal(b.height, Math.round(BOSS_BAR_HEIGHT * 1.5));
  assert.equal(computeLanes(m).notify.top, b.top + b.height + LANE_GAP);
});

test('foldBossBar takes the notify lane left and width (full width less gutters on a phone)', () => {
  const base = { vw: 360, vh: 780, compact: true, topBarBottom: 90, notifyTopMin: 0, dockTop: 600 };
  const before = computeLanes(base).notify;
  const b = foldBossBar({ ...base }, { on: true, zoom: 1 });
  assert.equal(b.left, before.left);
  assert.equal(b.width, before.width);
  assert.ok(b.width > 300 && b.width <= 360);
});

function page(w, h) {
  const win = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true }).window;
  Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
  Object.defineProperty(win, 'innerHeight', { value: h, configurable: true });
  win.Element.prototype.getBoundingClientRect = function () {
    const r = this._r || [0, 0, 0, 0];
    return { left: r[0], top: r[1], right: r[2], bottom: r[3], width: r[2] - r[0], height: r[3] - r[1] };
  };
  return win;
}

test('applyLanes: the bar sits under the doom strip and above the notify lane at 360 px, and repeated relayouts do not move it', () => {
  const win = page(360, 780);
  const doc = win.document;
  const strip = doc.createElement('div'); strip.id = 'doom-bar'; strip._r = [8, 56, 352, 84];
  const boss = doc.createElement('div'); boss.id = 'boss-bar'; boss.className = 'boss-bar--on';
  const toasts = doc.createElement('div'); toasts.id = 'notification-container';
  doc.body.append(strip, boss, toasts);
  applyLanes(doc, win);
  const top1 = boss.style.top;
  const bossTop = parseInt(top1, 10);
  assert.equal(bossTop, 84 + LANE_GAP, 'directly under the strip');
  // The bar's own rect now exists where it was placed; it must not feed back into the measure
  boss._r = [8, bossTop, 352, bossTop + BOSS_BAR_HEIGHT];
  for (let i = 0; i < 3; i++) applyLanes(doc, win);
  assert.equal(boss.style.top, top1, 'no creep over three relayouts');
  assert.equal(parseInt(toasts.style.top, 10), bossTop + BOSS_BAR_HEIGHT + LANE_GAP, 'the lane starts a gap below the bar');
  boss.className = '';
  applyLanes(doc, win);
  assert.equal(parseInt(toasts.style.top, 10), 84 + LANE_GAP, 'hidden: the lane is back where it was');
  win.close();
});

test('measureHud ignores the boss bar (it is not a TOP_BAR member)', () => {
  const win = page(1280, 800);
  const doc = win.document;
  const boss = doc.createElement('div'); boss.id = 'boss-bar'; boss.className = 'boss-bar--on'; boss._r = [300, 600, 900, 640];
  doc.body.append(boss);
  assert.equal(measureHud(doc, win).topBarBottom, 0);
  win.close();
});
