// systems/atmosphere/index.js: the live flip of what the player's level gates in existing code. A settings event pauses
// and resumes flame animations, starts a sprite that was set up while flames were off, and re-runs initColorGrade
// once per change of the grade answer (never for an unrelated settings change). One change raises one be:atmosphere-changed.
// Run with: node test/js/atmosphere-index.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const win = new EventTarget();
let gradeCalls = 0;
const changed = [];
win.location = { search: '' };
win.initColorGrade = () => { gradeCalls++; };
win.gameScenario = { atmosphere: { dust: true } };
win.rooms = {};
win.game = { scene: { getScenes: () => [{}], scenes: [{}] } };
globalThis.window = win;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { documentElement: { dataset: {} } };
win.addEventListener('be:atmosphere-changed', () => changed.push(1));

const sprite = (state) => {
    const calls = [];
    const s = {
        _animBaseKey: 'spooky-candles',
        scene: { anims: { exists: () => true } },
        calls,
        anims: {
            isPlaying: state === 'playing', isPaused: false,
            pause() { calls.push('pause'); this.isPlaying = false; this.isPaused = true; },
            resume() { calls.push('resume'); this.isPlaying = true; this.isPaused = false; },
            play(arg) { calls.push(['play', arg]); this.isPlaying = true; },
        },
    };
    return s;
};
const running = sprite('playing');
const neverStarted = sprite('idle');          // set up while flames were off: on its sheet at frame 0, not playing
const plain = { scene: { anims: { exists: () => true } }, anims: { isPlaying: true, pause() { throw new Error('not a flame'); } } };
win.rooms = { a: { objects: { c1: running, c2: neverStarted, desk: plain } } };

const index = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/atmosphere/index.js')).href);
const send = (detail) => win.dispatchEvent(new CustomEvent('be:display-settings-changed', { detail }));
const FULL = { atmosphereLevel: 'full', atmosphereOff: [] };

test('installs window.atmosphere with the gate answers and exposes the gated list', () => {
    assert.equal(win.atmosphere.gradeAllowed(), true);
    assert.equal(win.atmosphere.flamesAllowed(), true);
    assert.deepEqual(win.atmosphere.GATED_EXISTING, ['fog', 'shimmer', 'flames', 'grade']);
    assert.equal(gradeCalls, 0, 'nothing re-run at load');
});

test('Off pauses flames and removes the grade, once, with one change event', () => {
    send({ ...FULL, atmosphereLevel: 'off' });
    assert.deepEqual(running.calls, ['pause']);
    assert.deepEqual(neverStarted.calls, [], 'a sprite that is not playing is left alone');
    assert.equal(gradeCalls, 1);
    assert.equal(changed.length, 1, 'level and list change together: one event');
});

test('an unrelated settings change (or the same level again) does nothing', () => {
    send({ ...FULL, atmosphereLevel: 'off', hudStep: 2 });
    send({ ...FULL, atmosphereLevel: 'off', hudStep: 1 });
    assert.equal(gradeCalls, 1);
    assert.equal(changed.length, 1);
    assert.deepEqual(running.calls, ['pause']);
});

test('Full resumes the paused flame, starts the never-started one on a frame of its own, and restores the grade once', () => {
    send(FULL);
    assert.deepEqual(running.calls, ['pause', 'resume']);
    assert.equal(neverStarted.calls.length, 1);
    const [verb, arg] = neverStarted.calls[0];
    assert.equal(verb, 'play');
    assert.equal(arg.key, 'spooky-candles__anim');
    assert.ok(Number.isInteger(arg.startFrame) && arg.startFrame >= 0 && arg.startFrame < 4, 'a frame of the 4-frame sheet');
    assert.equal(gradeCalls, 2);
    assert.equal(changed.length, 2);
});

test('setFlamesRunning picks differing start frames from the random source, so candles drift out of step', () => {
    const picks = [0.0, 0.3, 0.6, 0.99].map((r) => {
        const s = sprite('idle');
        index.setFlamesRunning(true, { a: { objects: { s } } }, () => r);
        return s.calls[0][1].startFrame;
    });
    assert.deepEqual(picks, [0, 1, 2, 3]);
});

test('Reduced holds the flames still but keeps the grade (only Off removes it)', () => {
    const before = gradeCalls;
    send({ ...FULL, atmosphereLevel: 'reduced' });
    assert.equal(running.calls.at(-1), 'pause');
    assert.equal(gradeCalls, before, 'grade answer unchanged: not re-run');
});

test('a sprite destroyed mid-walk does not stop the walk', () => {
    const broken = { _animBaseKey: 'spooky-candles', anims: { get isPlaying() { throw new Error('destroyed'); } } };
    assert.doesNotThrow(() => index.setFlamesRunning(false, { a: { objects: { broken, running } } }));
});
