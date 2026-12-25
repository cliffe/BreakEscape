// The authored lockedHint is a line inside the PIN and password pads (textContent, never
// innerHTML), shown when given and absent when not. Raising it as a toast just before the pad
// opens does not work: minigame start holds recent info toasts until the pad closes (R2 M1).
// Run with: node --test test/js/pad-locked-hint-render.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

// A fake DOM just big enough: elements record className, textContent and children; any write
// to innerHTML on a hint element is a failure.
function el(tag) {
    const e = { tag, className: '', children: [], parentNode: null, _text: '' };
    Object.defineProperty(e, 'textContent', { get() { return this._text; }, set(v) { this._text = String(v); } });
    Object.defineProperty(e, 'innerHTML', { set() { throw new Error('innerHTML must not be used for the hint'); }, get() { return ''; } });
    e.appendChild = (c) => { c.parentNode = e; e.children.push(c); return c; };
    e.insertBefore = (c, ref) => { c.parentNode = e; e.children.splice(e.children.indexOf(ref), 0, c); return c; };
    return e;
}
globalThis.document = { createElement: el };
globalThis.window = { ApiClient: {}, breakEscapeConfig: { gameId: 1 }, gameAlert: () => assert.fail('no toast for the hint') };

// PIN
const pinRoot = mkdtempSync(join(tmpdir(), 'pad-hint-pin-'));
mkdirSync(join(pinRoot, 'minigames', 'pin'), { recursive: true });
mkdirSync(join(pinRoot, 'minigames', 'framework'));
mkdirSync(join(pinRoot, 'utils'));
writeFileSync(join(pinRoot, 'package.json'), '{"type":"module"}');
writeFileSync(join(pinRoot, 'utils', 'lock-scope-refusal.js'), readFileSync(join(js, 'utils/lock-scope-refusal.js'), 'utf8'));
writeFileSync(join(pinRoot, 'utils', 'scroll-cue.js'), readFileSync(join(js, 'utils/scroll-cue.js'), 'utf8'));
writeFileSync(join(pinRoot, 'minigames', 'framework', 'base-minigame.js'), 'export class MinigameScene { constructor() {} }\n');
writeFileSync(join(pinRoot, 'minigames', 'pin', 'pin-minigame.mjs'), readFileSync(join(js, 'minigames/pin/pin-minigame.js'), 'utf8'));
const { PinMinigame } = await import(pathToFileURL(join(pinRoot, 'minigames', 'pin', 'pin-minigame.mjs')).href);

// Password
const pwRoot = mkdtempSync(join(tmpdir(), 'pad-hint-pw-'));
mkdirSync(join(pwRoot, 'minigames', 'password'), { recursive: true });
mkdirSync(join(pwRoot, 'minigames', 'framework'));
mkdirSync(join(pwRoot, 'utils'));
writeFileSync(join(pwRoot, 'package.json'), '{"type":"module"}');
writeFileSync(join(pwRoot, 'config.js'), 'export const ASSETS_PATH = "";\n');
writeFileSync(join(pwRoot, 'utils', 'helpers.js'), 'export function makeDraggable() {}\n');
writeFileSync(join(pwRoot, 'utils', 'display-dashes.js'), 'export function displayDashes(s) { return s; }\n');
for (const f of ['escape-html', 'scroll-cue', 'lock-scope-refusal', 'computer-keywords', 'pc-monitor', 'npc-headshot', 'remote-host-text']) {
    writeFileSync(join(pwRoot, 'utils', `${f}.js`), readFileSync(join(js, `utils/${f}.js`), 'utf8'));
}
writeFileSync(join(pwRoot, 'minigames', 'framework', 'base-minigame.js'), 'export class MinigameScene { constructor() {} }\n');
writeFileSync(join(pwRoot, 'minigames', 'password', 'password-minigame.mjs'), readFileSync(join(js, 'minigames/password/password-minigame.js'), 'utf8'));
const { PasswordMinigame } = await import(pathToFileURL(join(pwRoot, 'minigames', 'password', 'password-minigame.mjs')).href);

const HINT = 'The code is on <b>the whiteboard</b>.';

test('PIN pad renders the hint as textContent, once, with the pad class', () => {
    const pin = Object.create(PinMinigame.prototype);
    pin.lockedHint = HINT;
    const box = el('div');
    const line = pin.addLockedHintLine(box);
    assert.equal(box.children.length, 1);
    assert.equal(line.className, 'pin-minigame-locked-hint');
    assert.equal(line.textContent, HINT, 'markup stays literal text');
});
test('PIN pad with no hint renders nothing', () => {
    const pin = Object.create(PinMinigame.prototype);
    pin.lockedHint = '';
    const box = el('div');
    assert.equal(pin.addLockedHintLine(box), null);
    assert.equal(box.children.length, 0);
});
test('PIN constructor keeps a string hint only', () => {
    assert.match(readFileSync(join(js, 'minigames/pin/pin-minigame.js'), 'utf8'), /this\.lockedHint = typeof params\.lockedHint === 'string'/);
});

test('password pad renders the hint above the field as textContent', () => {
    const g = Object.create(PasswordMinigame.prototype);
    g.gameData = { lockedHint: HINT };
    const parent = el('div'); const field = el('div'); parent.appendChild(field);
    const line = g.addLockedHintLine(field);
    assert.equal(parent.children[0], line, 'before the input');
    assert.equal(line.className, 'password-locked-hint');
    assert.equal(line.textContent, HINT);
});
test('password pad with no hint renders nothing', () => {
    const g = Object.create(PasswordMinigame.prototype);
    g.gameData = { lockedHint: '' };
    const parent = el('div'); const field = el('div'); parent.appendChild(field);
    assert.equal(g.addLockedHintLine(field), null);
    assert.equal(parent.children.length, 1);
});

test('the starters pass the hint into the pad params; no on-open toast exists any more', () => {
    const starters = readFileSync(join(js, 'systems/minigame-starters.js'), 'utf8');
    assert.match(starters, /lockedHint: getLockedHint\(lockable\)/);
    assert.match(starters, /lockedHint: options\.submitText \? '' : getLockedHint\(lockable\)/);
    const unlock = readFileSync(join(js, 'systems/unlock-system.js'), 'utf8');
    assert.doesNotMatch(unlock, /showLockedHintOnOpen/);
    assert.doesNotMatch(readFileSync(join(js, 'utils/locked-hint.js'), 'utf8'), /showLockedHintOnOpen/);
});

// The real startPasswordMinigame, with its imports stubbed: the params handed to the pad.
// A note-only post-it view (submitText) must pass an empty lockedHint even when the lockable has one;
// a normal call passes the hint through (pinned by running the starter, not by matching its source).
{
    const stub = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
    const stubs = {
        './key-lock-system.js': 'export const generateKeyCutsForLock = () => {}; export const doesKeyMatchLock = () => true; export const PREDEFINED_LOCK_CONFIGS = {};',
        '../utils/key-cut-calculator.js': 'export default class KeyCutCalculator {}',
        './lockpick-catch.js': 'export const catchLockpickInView = () => false;',
        '../utils/lock-titles.js': 'export const keypadTitle = (t) => t;',
        '../utils/conditional-text.js': 'export const resolveObjectField = (o) => o;',
        '../minigames/framework/social-overlay.js': 'export const socialOverlayParams = () => ({});',
        './triage-starter.js': 'export const startInboxTriageMinigame = () => {};',
        '../utils/flag-wording.js': 'export const rejectionAlert = (l, t, d) => d;',
        './episode-starter.js': 'export const startEpisodeRunner = () => {};',
        './global-writer.js': 'export const writeGlobal = () => {};',
        './ink-minigame-launch.js': '',
        './mapping-minigame.js': '',
        '../utils/locked-hint.js': readFileSync(join(js, 'utils/locked-hint.js'), 'utf8'),
    };
    let src = readFileSync(join(js, 'systems/minigame-starters.js'), 'utf8');
    for (const [spec, body] of Object.entries(stubs)) src = src.split(`'${spec}'`).join(`'${stub(body)}'`);
    let seen = null;
    globalThis.window = { MinigameFramework: { mainGameScene: {}, startMinigame: (name, _x, params) => { seen = { name, params }; } }, gameAlert() {} };
    const { startPasswordMinigame } = await import(stub(src));
    const lockable = { scenarioData: { type: 'safe', name: 'Safe', lockedHint: 'Ask the caretaker.' } };

    test('startPasswordMinigame passes the lockable hint to the pad', () => {
        seen = null;
        startPasswordMinigame(lockable, 'item', 'pw', () => {}, { maxAttempts: 3 });
        assert.equal(seen.name, 'password');
        assert.equal(seen.params.lockedHint, 'Ask the caretaker.');
    });
    test('startPasswordMinigame with submitText (the note-only post-it view) passes no hint', () => {
        seen = null;
        startPasswordMinigame(lockable, 'item', null, () => {}, { postitNote: 'Remember milk', showPostit: true, maxAttempts: 3, submitText: 'Noted.' });
        assert.equal(seen.name, 'password');
        assert.equal(seen.params.lockedHint, '', 'a post-it view shows no lock hint');
        assert.equal(seen.params.submitText, 'Noted.');
    });
}
