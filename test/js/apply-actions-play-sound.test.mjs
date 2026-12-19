// The play_sound scenario action (systems/apply-actions.js): plays a preloaded key through
// window.soundManager with a clamped volume, repeats with a gap, gates on inRooms, never throws.
// Run: node --test test/js/apply-actions-play-sound.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = {
    gameState: { globalVariables: {} },
    gameScenario: {},
    eventDispatcher: { on() {}, off() {}, emit() {} },
    breakEscapeConfig: { gameId: 7 }
};
globalThis.document = { querySelector: () => null };
const { applyActions } = await import(dataUrl(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal(k, v) { window.gameState.globalVariables[k] = v; }')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)));

let calls;
const quiet = (fn) => {
    const w = console.warn, l = console.log;
    console.warn = console.log = () => {};
    try { return fn(); } finally { console.warn = w; console.log = l; }
};
const makeSceneClock = () => {
    let now = 0;
    const jobs = [];
    return {
        scene: {
            time: {
                delayedCall(ms, fn) {
                    const job = { at: now + ms, fn, dead: false, remove() { this.dead = true; } };
                    jobs.push(job);
                    return job;
                }
            }
        },
        tick(ms) {
            now += ms;
            const due = jobs.filter((j) => !j.dead && j.at <= now).sort((a, b) => a.at - b.at);
            for (const j of due) {
                if (j.dead) continue;
                j.dead = true;
                j.fn();
            }
        }
    };
};
const setup = ({ room = 'plant', manager = true, scene = null } = {}) => {
    calls = [];
    window.currentPlayerRoom = room;
    window.soundManager = manager ? {
        sounds: { klaxon: { duration: 3 } },
        play: (key, opts) => calls.push([key, opts]),
        ...(scene ? { scene } : {})
    } : undefined;
};
const run = (action) => quiet(() => applyActions([action]));

test('plays the key once with the default volume', () => {
    setup();
    run({ type: 'play_sound', sound: 'klaxon' });
    assert.deepEqual(calls, [['klaxon', { volume: 0.8 }]]);
});

test('clamps volume, and leaves state alone', () => {
    setup();
    run({ type: 'play_sound', sound: 'klaxon', volume: 7 });
    run({ type: 'play_sound', sound: 'klaxon', volume: -2 });
    run({ type: 'play_sound', sound: 'klaxon', volume: 'loud' });
    assert.deepEqual(calls.map((c) => c[1].volume), [1, 0, 0.8]);
    assert.deepEqual(window.gameState.globalVariables, {});
});

test('times: 2 plays twice, the second after the sound ends plus gapMs', () => {
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        run({ type: 'play_sound', sound: 'klaxon', times: 2, gapMs: 500, volume: 0.4 });
        assert.equal(calls.length, 1);
        mock.timers.tick(3499);
        assert.equal(calls.length, 1, 'still inside the 3 s sound plus 500 ms gap');
        mock.timers.tick(1);
        assert.equal(calls.length, 2);
        assert.deepEqual(calls[1], ['klaxon', { volume: 0.4 }]);
        mock.timers.tick(60000);
        assert.equal(calls.length, 2, 'no third play');
    } finally { mock.timers.reset(); }
});

test('times is clamped to 5 and gapMs to 5000', () => {
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        run({ type: 'play_sound', sound: 'klaxon', times: 99, gapMs: 999999 });
        for (let i = 0; i < 10; i++) mock.timers.tick(8000);
        assert.equal(calls.length, 5);
    } finally { mock.timers.reset(); }
});

test('inRooms: plays only while the player is in a listed room', () => {
    setup({ room: 'hall' });
    run({ type: 'play_sound', sound: 'klaxon', inRooms: ['plant'] });
    assert.equal(calls.length, 0);
    window.currentPlayerRoom = 'plant';
    run({ type: 'play_sound', sound: 'klaxon', inRooms: ['plant', 'hall_2'] });
    assert.equal(calls.length, 1);
});

test('inRooms: a later play stops when the player has left', () => {
    setup({ room: 'plant' });
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        run({ type: 'play_sound', sound: 'klaxon', times: 3, gapMs: 300, inRooms: ['plant'] });
        assert.equal(calls.length, 1);
        window.currentPlayerRoom = 'hall';
        mock.timers.tick(3300);
        assert.equal(calls.length, 1, 'left the plant room, so the chain stops');
        mock.timers.tick(60000);
        assert.equal(calls.length, 1);
    } finally { mock.timers.reset(); }
});

test('a re-trigger cancels the running chain for that key', () => {
    setup();
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        run({ type: 'play_sound', sound: 'klaxon', times: 2, gapMs: 300 });
        run({ type: 'play_sound', sound: 'klaxon', times: 2, gapMs: 300 });
        assert.equal(calls.length, 2, 'each trigger plays at once');
        mock.timers.tick(3300);
        assert.equal(calls.length, 3, 'only the latest chain still has a follow-up');
        mock.timers.tick(60000);
        assert.equal(calls.length, 3);
    } finally { mock.timers.reset(); }
});

test('repeats use the scene clock when SoundManager has one', () => {
    const clock = makeSceneClock();
    setup({ scene: clock.scene });
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        run({ type: 'play_sound', sound: 'klaxon', times: 2, gapMs: 500, volume: 0.4 });
        assert.equal(calls.length, 1);
        mock.timers.tick(60000);
        assert.equal(calls.length, 1, 'setTimeout is not the clock when the scene has delayedCall');
        clock.tick(3499);
        assert.equal(calls.length, 1);
        clock.tick(1);
        assert.equal(calls.length, 2);
        assert.deepEqual(calls[1], ['klaxon', { volume: 0.4 }]);
        clock.tick(60000);
        assert.equal(calls.length, 2);
    } finally { mock.timers.reset(); }
});

test('an unknown key plays nothing and does not throw', () => {
    setup();
    assert.doesNotThrow(() => run({ type: 'play_sound', sound: 'no_such_sound' }));
    assert.doesNotThrow(() => run({ type: 'play_sound' }));
    assert.equal(calls.length, 0);
});

test('no sound manager: no throw', () => {
    setup({ manager: false });
    assert.doesNotThrow(() => run({ type: 'play_sound', sound: 'klaxon' }));
});

test('a throwing manager does not stop the actions after it', () => {
    setup();
    window.soundManager.play = () => { throw new Error('audio locked'); };
    window.gameState.globalVariables.after = false;
    quiet(() => applyActions([{ type: 'play_sound', sound: 'klaxon' }, { type: 'set_global', key: 'after', value: true }]));
    assert.equal(window.gameState.globalVariables.after, true);
});
