// A lock that can't be picked, with a key in hand: the key screen shows the lock's own
// wardedMessage and lockedHint under the name, as plain text. Real path: handleUnlock ->
// startKeySelectionMinigame (real) -> createLockableItemDisplay.
// Run with: node test/js/lockpick-warded-key-screen-text.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = globalThis.AudioContext;

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const load = (p) => import(pathToFileURL(join(root, p)).href);
const { handleUnlock } = await load('systems/unlock-system.js');
const { LockpickingMinigamePhaser } = await load('minigames/lockpicking/lockpicking-game-phaser.js');

const WARDED = 'The wards are <b>too fine</b> to pick.';
const HINT = 'The caretaker has the key.';

// The lines the key screen shows for a door, or null when no key screen opened
function open(extra, items = [{ scenarioData: { type: 'key', name: 'k' } }]) {
    let params = null;
    window.inventory = { items };
    window.gameAlert = () => {};
    window.eventDispatcher = { emit() {} };
    window.npcManager = null;
    window.lockRef = (d) => d?.name || null;
    window.MinigameFramework = { mainGameScene: {}, init() {}, startMinigame: (_n, _c, p) => { params = p; } };
    handleUnlock({ layer: null, doorProperties: { locked: true, lockType: 'key', roomId: 'a', connectedRoom: 'b', ...extra } }, 'door');
    if (!params) return null;
    document.body.innerHTML = '<div><div class="game"></div></div>';
    LockpickingMinigamePhaser.prototype.createLockableItemDisplay.call({
        params, keyMode: true, gameContainer: document.querySelector('.game')
    });
    const lines = [...document.querySelectorAll('.lockpicking-lock-text')];
    assert.ok(lines.every((el) => el.children.length === 0), 'text only, no markup');
    if (lines.length) assert.equal(lines[0].previousElementSibling.tagName, 'H4', 'under the title');
    return lines.map((el) => el.textContent);
}

test('not pickable with text: both lines, as plain text', () => {
    assert.deepEqual(open({ pickable: false, wardedMessage: WARDED, lockedHint: HINT }), [WARDED, HINT]);
    assert.deepEqual(open({ pickable: false, wardedMessage: WARDED }), [WARDED]);
    assert.deepEqual(open({ pickable: false, lockedHint: HINT }), [HINT]);
});

test('not pickable without text: nothing new, not even the default line', () => {
    assert.deepEqual(open({ pickable: false }), []);
});

test('pickable with text: nothing new', () => {
    assert.deepEqual(open({ wardedMessage: WARDED, lockedHint: HINT }), []);
});

test('no keys held: no key screen', () => {
    assert.equal(open({ pickable: false, wardedMessage: WARDED, lockedHint: HINT }, []), null);
});

// A box inside a container has no picture: the strip is its name and the lock's lines only
function strip(params) {
    document.body.innerHTML = '<div><div class="game"></div></div>';
    LockpickingMinigamePhaser.prototype.createLockableItemDisplay.call({
        params, keyMode: true, gameContainer: document.querySelector('.game')
    });
    return document.querySelector('.lockpicking-item-section');
}

test('no picture, with lines: name and lines, no picture or observations', () => {
    const el = strip({ itemName: 'Tin <Box>', itemImage: null, itemObservations: 'Small.', lockText: [WARDED, HINT] });
    assert.equal(el.querySelector('img'), null);
    assert.equal(el.querySelector('p'), null);
    assert.equal(el.querySelector('h4').textContent, 'Tin <Box>');
    assert.deepEqual([...el.querySelectorAll('.lockpicking-lock-text')].map((d) => d.textContent), [WARDED, HINT]);
});

test('no picture, no lines: no strip, as before', () => {
    assert.equal(strip({ itemName: 'Tin Box', itemImage: null, itemObservations: 'Small.', lockText: [] }), null);
    assert.equal(strip({ itemName: 'Tin Box', itemImage: '', itemObservations: 'Small.' }), null);
});

test('CSS: GNF 16px, never clamped or cut, no radius', () => {
    const css = readFileSync(join(root, '../css/lockpicking.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [...css.matchAll(/\.lockpicking-lock-text\s*\{([^{}]*)\}/g)];
    assert.equal(rules.length, 1);
    assert.match(rules[0][1], /font-size: 16px/);
    assert.doesNotMatch(rules[0][1], /radius|clamp|ellipsis|nowrap|position/);
});
