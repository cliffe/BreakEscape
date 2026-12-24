// A hit or a knockout while the fingerprint reader is open (m04 fix round 4, reader R1 follow-ups).
// The real reader class, scene base, framework and damage interrupt; the drawing helpers are stubs.
// A hit leaves the reader open and the scan / hold runs once; a knockout closes it, and commits the
// unlock only if the accept hold had already started (a close during the hold counts as the success).
// Run with: node --test test/js/fingerprint-reader-damage.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'fpr-damage-'));
const put = (name, code) => { writeFileSync(join(tmp, name), code); return pathToFileURL(join(tmp, name)).href; };
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const abs = (rel) => pathToFileURL(join(js, rel)).href;

put('display-dashes.mjs', 'export const displayDashes = (s) => s;');
put('escape-html.mjs', 'export const escapeHtml = (s) => String(s);');
const baseUrl = put('base-minigame.mjs', readFileSync(join(js, 'minigames/framework/base-minigame.js'), 'utf8')
    .replace("'../../utils/display-dashes.js'", "'./display-dashes.mjs'")
    .replace("'../../utils/escape-html.js'", "'./escape-html.mjs'"));
const managerUrl = put('minigame-manager.mjs', readFileSync(join(js, 'minigames/framework/minigame-manager.js'), 'utf8')
    .replace("'./base-minigame.js'", "'./base-minigame.mjs'"));
const interruptUrl = put('interrupt.mjs', readFileSync(join(js, 'systems/player-damage-interrupt.js'), 'utf8'));

const stubs = {
    '../framework/base-minigame.js': baseUrl,
    '../../systems/biometric-lock.js': abs('systems/biometric-lock.js'),
    '../../systems/biometric-samples.js': dataUrl('export const normaliseSample = (s) => s;'),
    '../dusting/fingerprint-generator.js': dataUrl('export const generatePrint = () => ({}); export const drawPrint = () => {}; export const patternForOwner = () => "loop";'),
    './fingerprint-reader-helpers.js': abs('minigames/biometrics/fingerprint-reader-helpers.js'),
    './fingerprint-art.js': dataUrl('export const applyArtSlot = () => {};'),
    '../../utils/display-dashes.js': dataUrl('export const displayDashes = (s) => s;'),
    '../../utils/locked-hint.js': abs('utils/locked-hint.js'),
    '../../utils/scroll-cue.js': abs('utils/scroll-cue.js')
};
let src = readFileSync(join(js, 'minigames/biometrics/fingerprint-reader-minigame.js'), 'utf8');
for (const [spec, url] of Object.entries(stubs)) {
    assert.ok(src.includes(`'${spec}'`), `reader imports ${spec}`);
    src = src.split(`'${spec}'`).join(`'${url}'`);
}

const noop = () => {};
const events = [];
globalThis.document = { querySelector: () => null, querySelectorAll: () => [], createElement: () => ({}), addEventListener: noop, removeEventListener: noop };
globalThis.window = {
    resumeKeyboardInput: noop, settleAfterPanelClose: noop,
    eventDispatcher: { emit: (name, data) => events.push([name, data]) }
};
const { MinigameFramework } = await import(managerUrl);
window.MinigameFramework = MinigameFramework;
const { FingerprintReaderMinigame } = await import(dataUrl(src));
const { closeMinigameOnDamage } = await import(interruptUrl);

const LIFT = { id: 's1', owner: 'Ann', ownerName: 'Ann', quality: 0.9, identified: true };

function open() {
    events.length = 0;
    const accepted = [];
    let dismissed = 0;
    window.dismissPhoneHitNotice = () => { dismissed++; };
    window.gameAlert = noop;
    const container = { classList: { add: noop, remove: noop }, hasAttribute: () => false, remove: noop };
    const r = new FingerprintReaderMinigame(container, {
        lockable: { scenarioData: {} }, lockType: 'object', requires: 'Ann', onAccepted: (s) => accepted.push(s)
    });
    r._sceneType = 'fingerprint-reader';
    r.threshold = 0.4;
    r.samples = [LIFT];
    r.gameState.isActive = true;
    const button = { disabled: false, classList: { add: noop, remove: noop, contains: () => false }, focus: noop };
    r.cards = [{ button, sample: LIFT }];
    r.setResult = noop;
    r.setLed = noop;
    MinigameFramework.currentMinigame = r;
    MinigameFramework._ending = false;
    r.present(LIFT, button);
    return { r, accepted, dismissed: () => dismissed };
}
const hit = (ko = false) => {
    const notes = [];
    const closed = closeMinigameOnDamage(5, { framework: MinigameFramework, notify: (...a) => { notes.push(a); return null; }, hp: ko ? 0 : 90, maxHP: 100, ko });
    return { closed, notes };
};
const scans = () => events.filter(([n]) => n === 'biometric_scan').length;
const setup = () => mock.timers.enable({ apis: ['setTimeout'] });

test('a hit during the scan leaves the reader open; the scan runs once and the hold commits once', () => {
    setup();
    const { accepted } = open();
    mock.timers.tick(300);
    const { closed, notes } = hit();
    assert.equal(closed, false);
    assert.equal(notes.length, 1);
    assert.ok(MinigameFramework.currentMinigame, 'still open');
    mock.timers.tick(500);
    assert.equal(scans(), 1);
    assert.equal(accepted.length, 0, 'not before the hold');
    mock.timers.tick(700);
    assert.equal(accepted.length, 1);
    assert.equal(MinigameFramework.currentMinigame, null);
    mock.timers.tick(5000);
    assert.equal(accepted.length, 1, 'no double onAccepted');
    assert.equal(scans(), 1);
    mock.timers.reset();
});

test('a hit during the accept hold leaves the reader open; onAccepted fires once', () => {
    setup();
    const { accepted } = open();
    mock.timers.tick(800);
    assert.equal(scans(), 1);
    assert.equal(hit().closed, false);
    assert.ok(MinigameFramework.currentMinigame, 'still open');
    assert.equal(accepted.length, 0);
    mock.timers.tick(700);
    assert.equal(accepted.length, 1);
    mock.timers.tick(5000);
    assert.equal(accepted.length, 1);
    mock.timers.reset();
});

test('a knockout during the scan closes the reader: no scan result, no unlock', () => {
    setup();
    const { accepted } = open();
    mock.timers.tick(300);
    assert.equal(hit(true).closed, true);
    assert.equal(MinigameFramework.currentMinigame, null);
    mock.timers.tick(5000);
    assert.equal(scans(), 0, 'the scan timer was cleared');
    assert.equal(accepted.length, 0);
    mock.timers.reset();
});

test('a knockout during the accept hold commits the unlock once and the cleared timer never repeats it', () => {
    setup();
    const { accepted } = open();
    mock.timers.tick(800);
    assert.equal(hit(true).closed, true);
    assert.equal(MinigameFramework.currentMinigame, null);
    assert.equal(accepted.length, 1, 'the hold had committed, as before');
    mock.timers.tick(5000);
    assert.equal(accepted.length, 1);
    assert.equal(scans(), 1);
    mock.timers.reset();
});

test('closing the reader takes down the hit notice', () => {
    setup();
    const o = open();
    hit();
    assert.equal(o.dismissed(), 0, 'still open, notice stays');
    mock.timers.tick(800);
    mock.timers.tick(700);
    assert.equal(MinigameFramework.currentMinigame, null);
    assert.equal(o.dismissed(), 1, 'dismissed when the reader closed');
    mock.timers.reset();
});
