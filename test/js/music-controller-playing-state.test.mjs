// MusicController.getState().playing is true exactly while a source is playing: the credits
// REPLAY button reads it to decide whether the ending track must be restarted.
// Run with: node --test test/js/music-controller-playing-state.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const node = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : node()), apply: () => node(), set: () => true });
class FakeAudioContext {
  constructor() { return new Proxy(this, { get: (t, k) => (k in t ? t[k] : node()), set: (t, k, v) => { t[k] = v; return true; } }); }
  get currentTime() { return 0; }
}
const store = new Map();
Object.assign(globalThis, {
  window: globalThis,
  dispatchEvent() { return true; },
  AudioContext: FakeAudioContext,
  document: { addEventListener() {}, removeEventListener() {} },
  localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
});
Object.defineProperty(globalThis, 'navigator', { value: { locks: { request: () => new Promise(() => {}) } }, configurable: true });
const orig = globalThis.BroadcastChannel;
globalThis.BroadcastChannel = class { constructor() { this.onmessage = null; } addEventListener() {} postMessage() {} close() {} };
for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};

const { default: MusicController } = await import(pathToFileURL(join(here, '../../public/break_escape/js/music/music-controller.js')).href);
globalThis.BroadcastChannel = orig;

test('getState().playing is false before anything plays', () => {
  assert.equal(MusicController.getState().playing, false);
});

test('playing is true while a source is set, false once it is cleared', () => {
  MusicController._currentSource = { stop() {}, _cachedUrl: 'x.mp3' };
  assert.equal(MusicController.getState().playing, true);
  MusicController._currentSource = null;
  assert.equal(MusicController.getState().playing, false);
});

test('pause (leader) clears the source, so playing is false while paused', () => {
  MusicController.isLeader = true;
  MusicController._currentSource = { stop() {}, _cachedUrl: 'x.mp3' };
  MusicController.pause();
  assert.equal(MusicController.getState().paused, true);
  assert.equal(MusicController.getState().playing, false);
});

test('a follower tab reports isLeader false and playing false', () => {
  MusicController.isLeader = false;
  const s = MusicController.getState();
  assert.equal(s.isLeader, false);
  assert.equal(s.playing, false);
});
