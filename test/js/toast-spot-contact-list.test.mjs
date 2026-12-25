// A toast raised while the phone is open on its contact list (sideways, 844x390) covered the top contact, so a tap
// missed or dialled. With listRows the toast keeps clear of the list's rows and their Call back buttons wherever
// there is another place (empty list space, the panel's edge); with none it falls back to the old search. A
// conversation is not the list: there nothing changes. The toast body lets a tap through to a row under it
// (toast-click-through.test.mjs). Boxes are given by hand.
// HUD_LANES_FILE points it at another copy (to prove it fails on the old code).
// Run with: node test/js/toast-spot-contact-list.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const lanesMod = await import(process.env.HUD_LANES_FILE
  ? pathToFileURL(process.env.HUD_LANES_FILE).href
  : pathToFileURL(join(here, '../../public/break_escape/js/ui/hud-lanes.js')).href);
const { toastSpot, TOAST_SPOT_MARGIN: M } = lanesMod;

const VW = 844;
const VH = 390;
const lane = { left: 428, top: 8, width: 400 };
const box = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
// The phone panel in the middle: header and X, then contact rows with a Call back button at the right of each
function phone(rowCount) {
  const titles = [box(252, 8, 572, 52)];
  const xs = [box(528, 12, 568, 48)];
  const controls = [];
  for (let i = 0; i < rowCount; i++) {
    const top = 60 + i * 64;
    controls.push({ ...box(252, top, 572, top + 60), listRow: true });
    controls.push({ ...box(470, top + 14, 562, top + 46), listRow: true });   // Call back
  }
  return { vw: VW, vh: VH, lane, titles, xs, controls, canvases: [], heightAt: () => 64 };
}
const hits = (s, list) => list.filter(r => s.left < r.right + M && r.left < s.left + s.width + M
  && s.top < r.bottom + M && r.top < s.top + s.height + M);

test('contact list: the toast keeps off every row and Call back while another place exists', () => {
  for (const rows of [2, 3, 5]) {
    const a = phone(rows);
    const s = toastSpot({ ...a, listRows: true });
    assert.ok(s, `${rows} rows: a place`);
    assert.deepEqual(hits(s, a.controls), [], `${rows} rows: clear of rows`);
    assert.deepEqual(hits(s, [...a.titles, ...a.xs]), [], `${rows} rows: clear of the header and X`);
    assert.ok(s.left >= 0 && s.left + s.width <= VW && s.top + s.height <= VH, 'on screen');
  }
});

test('the old search (no listRows) lands on a row: the fault this fixes', () => {
  const a = phone(5);
  const s = toastSpot(a);
  assert.ok(hits(s, a.controls).length > 0, 'set-up: the search that ignores rows covers one');
});

test('no place clear of the rows: the old search decides, so a toast still shows', () => {
  // A list across the whole screen leaves no clear place
  const a = phone(0);
  for (let i = 0; i < 6; i++) a.controls.push({ ...box(0, 56 + i * 56, VW, 56 + i * 56 + 52), listRow: true });
  assert.deepEqual(toastSpot({ ...a, listRows: true }), toastSpot(a));
});

test('listRows with no list rows changes nothing', () => {
  const a = phone(0);
  assert.deepEqual(toastSpot({ ...a, listRows: true }), toastSpot(a));
});

// The panel switch: the contact list, not a conversation, and not another panel
function win(scene, view, html = '') {
  const w = new JSDOM(`<!doctype html><body><div class="minigame-container"><div data-minigame="${scene}">${html}</div></div></body>`, { pretendToBeVisual: true }).window;
  w.Element.prototype.getBoundingClientRect = function () {
    return { left: 0, top: 0, right: 100, bottom: 40, width: 100, height: 40 };
  };
  w.MinigameFramework = { currentMinigame: { _sceneType: scene, ui: view ? { getCurrentView: () => view } : undefined } };
  return w;
}

test('phoneListIn: the contact list counts; a conversation, an ending phone and another panel do not', () => {
  const { phoneListIn } = lanesMod;
  assert.equal(typeof phoneListIn, 'function');
  const list = win('phone-chat', 'contact-list');
  assert.equal(phoneListIn(list.document, list), true, 'contact list');
  const convo = win('phone-chat', 'conversation', '<div class="contact-item"></div>');
  assert.equal(phoneListIn(convo.document, convo), false, 'a conversation');
  const ending = win('phone-chat', 'contact-list');
  ending.MinigameFramework.currentMinigame._ending = true;
  assert.equal(phoneListIn(ending.document, ending), false, 'ending');
  const notes = win('notes', null, '<div class="contact-item"></div>');
  assert.equal(phoneListIn(notes.document, notes), false, 'another panel');
  const early = win('phone-chat', null, '<div class="contact-item"></div>');
  assert.equal(phoneListIn(early.document, early), true, 'no ui yet: the rows on screen decide');
});
