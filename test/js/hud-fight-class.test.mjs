// pi1 fight view: ui/hud.js keeps body.hud-fight on while a fight is on (window.playerInCombat()) and
// the player is not knocked out, on a phone only (body.hud-compact), so ui/hud-lanes.js can put the
// lanes in a column at the left. The class is written only when it changes, and only then are the
// lanes asked to place again. It comes off on a knockout, a won fight, off a phone, a paused,
// sleeping or ending scene, and in destroy(). The fight is asked about at most every FIGHT_POLL_MS.
// Run with: node test/js/hud-fight-class.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { engineModuleUrl } from './helpers/engine-module-url.mjs';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const { PlayerHUD, FIGHT_CLASS, FIGHT_POLL_MS, FIGHT_MAX_HEIGHT } = await import(engineModuleUrl('ui/hud.js', { stubs: {
  'systems/player-combat.js': 'export function attacksDisabled() { return false; }',
  'ui/info-label.js': 'export function setHudLabel() {} export function clearHudLabel() {}'
} }));
const lanesSrc = await import(engineModuleUrl('ui/hud-lanes.js'));

const size = (w, h) => {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true });
};

function setup({ compact = true, w = 844, h = 390 } = {}) {
  size(w, h);
  document.body.className = compact ? 'hud-compact' : '';
  const state = { fight: false, ko: false, asked: 0, relayouts: 0 };
  window.playerInCombat = () => { state.asked++; return state.fight; };
  window.playerHealth = { isKO: () => state.ko };
  window.hudLanesRelayout = () => { state.relayouts++; };
  const handlers = {};
  const scene = { events: { on: (n, f) => { (handlers[n] ||= []).push(f); }, off: (n, f) => { handlers[n] = (handlers[n] || []).filter(x => x !== f); } } };
  const hud = Object.create(PlayerHUD.prototype);
  hud.scene = scene;
  const emit = (n) => (handlers[n] || []).forEach(f => f());
  return { hud, state, emit, handlers, on: () => document.body.classList.contains(FIGHT_CLASS) };
}

test('the class name is the one hud-lanes reads', () => {
  assert.equal(FIGHT_CLASS, 'hud-fight');
  assert.equal(lanesSrc.FIGHT_CLASS, FIGHT_CLASS);
  assert.equal(lanesSrc.COMPACT_MAX_HEIGHT, FIGHT_MAX_HEIGHT, 'the same short-screen limit as the lanes');
});

test('review R1 F1: only on a short sideways phone; off when turned upright mid-fight, back on when turned sideways', () => {
  const s = setup();
  s.state.fight = true;
  s.hud.syncFightClass(1000);
  assert.equal(s.on(), true, '844x390 in a fight');
  size(390, 844);   // still body.hud-compact upright
  s.hud.syncFightClass(1016);
  assert.equal(s.on(), false, 'upright: off at once, not at the next poll');
  for (let t = 1016; t < 2000; t += 16) s.hud.syncFightClass(t);
  assert.equal(s.on(), false, 'stays off upright');
  size(844, 390);
  s.hud.syncFightClass(2016);
  assert.equal(s.on(), true, 'turned sideways again mid-fight: on');
  size(1024, 600);   // sideways but taller than a phone (hud-compact from the width)
  s.hud.syncFightClass(2400);
  assert.equal(s.on(), false, 'sideways but not short: off');
  const u = setup({ w: 390, h: 844 });
  u.state.fight = true;
  u.hud.syncFightClass(1000);
  assert.equal(u.on(), false, 'a fight that starts upright never sets it');
  assert.equal(u.state.asked, 0, 'and the fight is not asked about upright');
});

test('on in a fight, off when it ends; one relayout per change, none while it holds', () => {
  const s = setup();
  s.state.fight = true;
  s.hud.syncFightClass(1000);
  assert.equal(s.on(), true);
  assert.equal(s.state.relayouts, 1);
  for (let t = 1000; t < 3000; t += 16) s.hud.syncFightClass(t);
  assert.equal(s.state.relayouts, 1, 'no relayout while nothing changes');
  assert.ok(s.state.asked <= 2000 / FIGHT_POLL_MS + 1, `asked ${s.state.asked} times in 2 s, not every frame`);
  s.state.fight = false;   // won, or left the room (playerInCombat's own linger and caps end it)
  s.hud.syncFightClass(3000 + FIGHT_POLL_MS);
  assert.equal(s.on(), false);
  assert.equal(s.state.relayouts, 2);
});

test('a knockout clears it at once, without waiting for the next poll', () => {
  const s = setup();
  s.state.fight = true;
  s.hud.syncFightClass(1000);
  s.state.ko = true;
  s.hud.syncFightClass(1016);
  assert.equal(s.on(), false);
});

test('off a phone (rotated upright to a wide window, or a desktop) it is off and the fight is not asked about', () => {
  const s = setup();
  s.state.fight = true;
  s.hud.syncFightClass(1000);
  assert.equal(s.on(), true);
  document.body.classList.remove('hud-compact');
  const asked = s.state.asked;
  s.hud.syncFightClass(1016);
  assert.equal(s.on(), false);
  for (let t = 1016; t < 2000; t += 16) s.hud.syncFightClass(t);
  assert.equal(s.state.asked, asked, 'desktop never polls');
});

test('a paused, sleeping or ending scene clears it; destroy clears it and drops the listeners', () => {
  for (const ev of ['pause', 'sleep', 'shutdown']) {
    const s = setup();
    s.state.fight = true;
    s.hud.syncFightClass(1000);
    s.emit(ev);
    assert.equal(s.on(), false, ev);
    s.hud.syncFightClass(1016);
    assert.equal(s.on(), true, `asked afresh after ${ev}`);
  }
  const s = setup();
  s.state.fight = true;
  s.hud.syncFightClass(1000);
  s.hud.destroy();
  assert.equal(s.on(), false);
  assert.equal((s.handlers.pause || []).length, 0);
});

test('the boss bar\'s own short-screen layout replaces the fight view: off at once, back when the bar goes', () => {
  const s = setup();
  s.state.fight = true;
  s.hud.syncFightClass(1000);
  assert.equal(s.on(), true);
  document.body.classList.toggle('hud-boss-short', true);
  s.hud.syncFightClass(1016);
  assert.equal(s.on(), false, 'off on the next frame, not the next poll');
  document.body.classList.toggle('hud-boss-short', false);
  s.hud.syncFightClass(1032);
  assert.equal(s.on(), true, 'the bar went, the fight goes on');
});
