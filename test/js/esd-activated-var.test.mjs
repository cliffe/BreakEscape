// ESD pushbutton (minigames/esd-pushbutton): confirming writes activatedVar once, so a
// reopened button starts activated without an authored set_global.
// Run with: node test/js/esd-activated-var.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} }, eventDispatcher: { emit() {} } };
globalThis.__written = [];
globalThis.__events = [];
const { EsdPushbuttonMinigame } = await import(dataUrl(readFileSync(join(js, 'minigames/esd-pushbutton/esd-pushbutton-minigame.js'), 'utf8')
    .split("'../framework/base-minigame.js'").join(`'${dataUrl('export class MinigameScene {}')}'`)
    .split("'../../systems/apply-actions.js'").join(`'${dataUrl('export function applyActions(a) { for (const x of a) window.gameState.globalVariables[x.name] = x.value; globalThis.__events.push(...a.map(x => x.name)); }')}'`)
    .split("'../../systems/global-writer.js'").join(`'${dataUrl('export function writeGlobal(n, v, o) { window.gameState.globalVariables[n] = v; globalThis.__written.push(o === undefined ? [n, v] : [n, v, o]); }')}'`)
    .split("'../../utils/scroll-cue.js'").join(`'${dataUrl('export const attachMoreBelowCue = () => ({ destroy() {} });')}'`)
    .split("'../../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../../utils/conditional-text.js'").join(`'${dataUrl('export const resolveConditionalText = (s) => s;')}'`)
    .split("'../../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s);')}'`)));

const confirm = (sd) => {
    globalThis.__written = [];
    EsdPushbuttonMinigame.prototype.applyEsdOutcome.call({ _sd: sd, lockable: { scenarioData: { id: 'b' } } });
};

test('writes the default activated global once', () => {
    window.gameState.globalVariables = {};
    confirm({});
    assert.deepEqual(globalThis.__written, [['esd_activated', true, { openChat: false }]]);
});

test('writes the authored activatedVar, and a reopen reads it as activated', () => {
    window.gameState.globalVariables = {};
    confirm({ activatedVar: 'plant_shutdown' });
    assert.deepEqual(globalThis.__written, [['plant_shutdown', true, { openChat: false }]]);
    // run the real init on a stub: the saved global makes the button start activated
    const stub = Object.create(EsdPushbuttonMinigame.prototype);
    Object.assign(stub, { _sd: { activatedVar: 'plant_shutdown' }, container: { className: '' }, gameContainer: { className: '' }, headerElement: { style: {} }, render() {}, applyInitialState() {} });
    const base = Object.getPrototypeOf(EsdPushbuttonMinigame.prototype);
    base.init = function () {};
    stub.init();
    assert.equal(stub.alreadyActivated, true);
});

test('authored actions run first: the flag is set before the activatedVar change, one event', () => {
    window.gameState.globalVariables = {};
    globalThis.__events = [];
    confirm({ completionActions: [{ name: 'early_flag', value: true }, { name: 'esd_activated', value: true }] });
    assert.deepEqual(globalThis.__events, ['early_flag', 'esd_activated']);
    assert.deepEqual(globalThis.__written, [], 'no second write when the author set it');
});

test('without an authored set, the write comes after the completion actions', () => {
    window.gameState.globalVariables = {};
    globalThis.__events = [];
    confirm({ completionActions: [{ name: 'early_flag', value: true }] });
    assert.equal(window.gameState.globalVariables.early_flag, true);
    assert.deepEqual(globalThis.__written, [['esd_activated', true, { openChat: false }]]);
});

test('the persisted press write never syncs the open chat (openChat: false)', () => {
    window.gameState.globalVariables = {};
    confirm({});
    assert.equal(globalThis.__written.length, 1);
    assert.equal(globalThis.__written[0][2].openChat, false);
});
