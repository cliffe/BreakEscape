// play_sound's game_loaded reset hook (systems/apply-actions.js). The dispatcher's emit walks
// its live listener array, so a hook added by a play_sound fired during game_loaded runs in
// that same emit; it must not cancel the chain that has just started. A later game_loaded does.
// Separate file: the hook is registered once per module instance.
// Run: node --test test/js/apply-actions-play-sound-reset.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

// Same shape as NPCEventDispatcher: on() pushes into the stored array; emit() iterates it live.
const listeners = new Map();
const dispatcher = {
    on(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
    },
    off() {},
    emit(type, data) {
        const exact = listeners.get(type) || [];
        for (const fn of exact) fn(data);
    }
};

globalThis.window = {
    gameState: { globalVariables: {} },
    gameScenario: {},
    eventDispatcher: dispatcher,
    breakEscapeConfig: { gameId: 7 }
};
globalThis.document = { querySelector: () => null };
const { applyActions } = await import(dataUrl(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal(k, v) { window.gameState.globalVariables[k] = v; }')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)));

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
            for (const j of jobs.filter((x) => !x.dead && x.at <= now)) {
                if (j.dead) continue;
                j.dead = true;
                j.fn();
            }
        }
    };
};

test('a play_sound fired during game_loaded keeps its repeats; a later game_loaded cancels', async () => {
    const clock = makeSceneClock();
    const calls = [];
    window.currentPlayerRoom = 'plant';
    window.soundManager = {
        sounds: { klaxon: { duration: 3 } },
        play: (key) => calls.push(key),
        scene: clock.scene
    };
    const action = { type: 'play_sound', sound: 'klaxon', times: 2, gapMs: 300 };

    // First play_sound ever, from inside a game_loaded listener: it registers the hook mid-emit.
    dispatcher.on('game_loaded', () => applyActions([action]));
    dispatcher.emit('game_loaded');
    clock.tick(3300);
    assert.equal(calls.length, 2, 'the repeat still plays');

    // After the turn ends the hook is armed: a new game_loaded cancels a running chain.
    await Promise.resolve();
    calls.length = 0;
    listeners.set('game_loaded', listeners.get('game_loaded').slice(1)); // drop the test's trigger
    applyActions([action]);
    dispatcher.emit('game_loaded');
    clock.tick(3300);
    assert.equal(calls.length, 1, 'the chain was cancelled after its first play');
});
