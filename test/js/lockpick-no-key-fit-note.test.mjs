// "None of your keys fit this lock." on the lockpicking item strip (EH2 key-first, R1 M1/M2/m3):
// a div (not a p) right after the h4, set via textContent, present at open only when the pick
// view was chosen because no held key fits, and kept across a mode switch.
// Run with: node test/js/lockpick-no-key-fit-note.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { dirname, join } from 'node:path';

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

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../../public/break_escape');
const { LockpickingMinigamePhaser } = await import(pathToFileURL(join(root, 'js/minigames/lockpicking/lockpicking-game-phaser.js')).href);
const css = readFileSync(join(root, 'css/lockpicking.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const NOTE = 'None of your keys fit this lock.';

function render(params, extra = {}) {
    document.body.innerHTML = '<div><div class="game"></div></div>';
    const fake = {
        params: { itemName: 'Server cage', itemImage: '/door.png', itemObservations: '', ...params },
        gameContainer: document.querySelector('.game'),
        ...extra
    };
    LockpickingMinigamePhaser.prototype.createLockableItemDisplay.call(fake);
    return { fake, info: document.querySelector('.lockpicking-item-info') };
}

test('short and compact strips: the note stays in flow and takes its line from the observations, not the lock', () => {
    const { info } = render({ noKeyFits: true, itemObservations: 'A heavy cage door' });
    const sels = ['.lockpicking-item-info .lockpicking-key-note ~ p', '.lockpicking-compact .lockpicking-item-info .lockpicking-key-note ~ p'];
    info.parentElement.classList.add('lockpicking-compact');
    for (const sel of sels) {
        assert.equal(document.querySelector(sel), info.querySelector('p'), sel);
        const rule = css.slice(css.indexOf(sel + ' {'));
        assert.match(rule.slice(0, rule.indexOf('}')), /-webkit-line-clamp\s*:\s*1\b/);
    }
    // never taken out of flow: an absolute or offset note could cover the lock
    for (const m of css.matchAll(/\.lockpicking-key-note\s*\{([^}]*)\}/g)) {
        assert.doesNotMatch(m[1], /position|margin[^;]*-\d|transform|top\s*:/);
    }
});

test('noKeyFits: the exact line, a div with role=status, set as text', () => {
    const { info } = render({ noKeyFits: true, itemObservations: 'A heavy cage door' });
    const note = info.querySelector('.lockpicking-key-note');
    assert.ok(note);
    assert.equal(note.tagName, 'DIV');
    assert.equal(note.textContent, NOTE);
    assert.equal(note.getAttribute('role'), 'status');
    assert.equal(note.getAttribute('aria-live'), null);
    assert.equal(note.children.length, 0, 'text only, no markup');
});

test('the note sits between the h4 and the observations, as siblings', () => {
    const { info } = render({ noKeyFits: true, itemObservations: 'A heavy cage door' });
    const kids = [...info.children].map((c) => c.tagName + (c.className ? '.' + c.className : ''));
    assert.deepEqual(kids, ['H4', 'DIV.lockpicking-key-note', 'P', 'SPAN.lockpicking-obs-more']);
    assert.equal(info.querySelectorAll('p').length, 1, 'the note is not a p');
});

test('no observations: the note is not taken for the observations button', () => {
    const { fake, info } = render({ noKeyFits: true });
    assert.equal(fake._obsEl, undefined, '_obsEl stays unset');
    assert.equal(info.querySelectorAll('p').length, 0);
    const note = info.querySelector('.lockpicking-key-note');
    assert.equal(note.getAttribute('role'), 'status');
    assert.notEqual(note.getAttribute('role'), 'button');
    assert.equal(note.id, '');
    assert.equal(note.title, '');
});

test('no note without noKeyFits, or when the screen opens in key mode', () => {
    assert.equal(render({ noKeyFits: false }).info.querySelector('.lockpicking-key-note'), null);
    assert.equal(render({}).info.querySelector('.lockpicking-key-note'), null);
    assert.equal(render({ noKeyFits: true }, { keyMode: true }).info.querySelector('.lockpicking-key-note'), null);
});

test('no key name or id appears in the strip', () => {
    const { info } = render({ noKeyFits: true, itemName: 'Server cage' });
    assert.equal(info.textContent.replace('Server cage', '').trim(), NOTE);
});

test('the note survives switchToKeyMode() and the switch back', async () => {
    const { ToolManager } = await import(pathToFileURL(join(root, 'js/minigames/lockpicking/tool-manager.js')).href);
    document.body.innerHTML = '<div><div class="game"></div></div>';
    const tmHolder = {};
    const parent = {
        params: { itemName: 'Server cage', itemImage: '/door.png', itemObservations: 'A heavy cage door', noKeyFits: true },
        gameContainer: document.querySelector('.game'),
        keyMode: false, canSwitchToKeyMode: true, canSwitchToPickMode: true,
        availableKeys: [], pinCount: 4, keyData: { cuts: [1, 2, 3, 4] },
        keyDataGen: { generateKeyDataFromPins() {} },
        lockConfig: { resetPinsToOriginalPositions() {} },
        keyInsertion: { updateFeedback() {} },
        keySelection: { createKeySelectionUI() {} },
        game: anything(),
        beforeSwitchToPickMode: () => true,
        _fitLockZoom() {}, _syncObsButton() {}
    };
    parent.toolMgr = new ToolManager(parent);
    tmHolder.tm = parent.toolMgr;
    LockpickingMinigamePhaser.prototype.createLockableItemDisplay.call(parent);
    const count = () => document.querySelectorAll('.lockpicking-key-note').length;
    assert.equal(count(), 1);
    parent.toolMgr.switchToKeyMode();
    assert.equal(parent.keyMode, true);
    assert.equal(count(), 1, 'still there in key mode');
    assert.equal(document.querySelector('.lockpicking-key-note').textContent, NOTE);
    document.getElementById('lockpicking-switch-mode-btn')?.onclick?.();
    assert.equal(parent.keyMode, false);
    assert.equal(count(), 1, 'still there after the switch back');
});

test('CSS: one top-level GNF 16px rule on a 24px line; no radius, shadow, clamp or ellipsis', () => {
    const all = [...css.matchAll(/\.lockpicking-key-note\s*\{([^{}]*)\}/g)];
    assert.equal(all.length, 1, 'one rule');
    const rule = all[0][1];
    assert.match(rule, /font-family: 'GNF'/);
    assert.match(rule, /font-size: 16px/);
    assert.match(rule, /line-height: 24px/);
    assert.doesNotMatch(rule, /radius|shadow|clamp|ellipsis|overflow|nowrap/);
    // top level: not inside any @media block
    const at = css.indexOf('.lockpicking-key-note');
    let depth = 0;
    for (const ch of css.slice(0, at)) { if (ch === '{') depth++; else if (ch === '}') depth--; }
    assert.equal(depth, 0, 'outside every @media block');
});

test('source: noKeyFits is set in exactly one place in unlock-system.js, and no key name is interpolated', () => {
    const u = readFileSync(join(root, 'js/systems/unlock-system.js'), 'utf8');
    assert.equal((u.match(/noKeyFits/g) || []).length, 1);
    assert.match(u, /\}, keyPins, \{ onWrongKey, noKeyFits: noHeldKeyFits \}\);/);
    const game = readFileSync(join(root, 'js/minigames/lockpicking/lockpicking-game-phaser.js'), 'utf8');
    assert.doesNotMatch(game, /key-note[\s\S]{0,300}innerHTML/);
});
