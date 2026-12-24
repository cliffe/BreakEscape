// Backup recovery console: the outcome panel after a restore source is confirmed stays up until
// the player closes the console with the X. Before, a 2.5 s timer called complete(true) and the
// result of the mission's biggest choice vanished. The choice's globals and events still fire
// once, at confirm, and complete(true) runs once, from the player's close.
// The real backup-recovery-minigame.js and base-minigame.js are imported; the DOM is faked.
// Run with: node --test test/js/backup-recovery-outcome-stays.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');

globalThis.window = {};
const dashes = dataUrl(read('utils/display-dashes.js'));
const escapeUrl = dataUrl(read('utils/escape-html.js'));
let base = read('minigames/framework/base-minigame.js');
base = base.split("'../../utils/display-dashes.js'").join(`'${dashes}'`).split("'../../utils/escape-html.js'").join(`'${escapeUrl}'`);
let src = read('minigames/backup-recovery/backup-recovery-minigame.js');
src = src.split("'../framework/base-minigame.js'").join(`'${dataUrl(base)}'`).split("'../../utils/display-dashes.js'").join(`'${dashes}'`)
    .split("'../../utils/global-condition.js'").join(`'${dataUrl(read('utils/global-condition.js').split("'./parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`))}'`);
// scroll-cue.js has no imports of its own, so its file URL resolves from a data: module
const { BackupRecoveryMinigame } = await import(dataUrl(src.split("'../../utils/scroll-cue.js'").join(`'${pathToFileURL(join(js, 'utils/scroll-cue.js')).href}'`)));
// The real manager, over the same (single) base module instance, for the forced-close test
const manager = read('minigames/framework/minigame-manager.js').split("'./base-minigame.js'").join(`'${dataUrl(base)}'`);
const { MinigameFramework: RealFramework } = await import(dataUrl(manager));

const SOURCES = [
    { id: 'ransom_payment', name: 'Ransom', compromised: false, etaHours: 1, outcomeTone: 'warning',
      outcomeHeader: 'RESTORE INITIATED -- KEY SUPPLIED BY THE ATTACKER', outcomeStatus: 'DECRYPTING -- ETA 30 MINUTES',
      outcomeBullets: ['The key works.', 'GBP 150,000 has left.'] },
    { id: 'offline_keys_only', name: 'Keys', compromised: false, etaHours: 12 },
    { id: 'nas_encrypted', name: 'NAS', compromised: true, etaHours: null },
    { id: 'tape_wiped', name: 'Tape', compromised: true, etaHours: null }
];

let emitted, completes, ended, notes, timers, timerFns, realSetTimeout, announced;
function setup(sourceId) {
    emitted = []; completes = 0; ended = []; notes = []; timers = []; timerFns = []; announced = [];
    window.announceNoteAdded = (t) => { announced.push(t); return true; };
    window.gameState = { globalVariables: { network_isolated: true } };
    window.eventDispatcher = { emit: (name, data) => emitted.push([name, data?.name ?? data?.success]) };
    window.addNote = (...a) => { notes.push(a); return { read: false }; };
    const mg = Object.create(BackupRecoveryMinigame.prototype);
    Object.assign(mg, {
        container: {}, params: {}, sources: SOURCES, selectedSourceId: sourceId, lockedSourceId: null,
        choiceLocked: false, isSubmitting: false, reinfectionDelayMs: 30000, gameContainer: { innerHTML: '' },
        gameState: { isActive: true }, updateUI() {}
    });
    window.MinigameFramework = { currentMinigame: mg, endMinigame: (success) => ended.push(success) };
    const origComplete = mg.complete.bind(mg);
    mg.complete = (s) => { completes++; origComplete(s); };
    // Count timers set by the outcome screen: none may close the console
    realSetTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms) => { timers.push(ms); timerFns.push(fn); return 0; };
    return mg;
}
const teardown = () => { globalThis.setTimeout = realSetTimeout; };

for (const source of SOURCES) {
    test(`${source.id}: the outcome panel stays open, with no timer closing it`, () => {
        const mg = setup(source.id);
        try {
            mg.handleConfirm();
            assert.match(mg.gameContainer.innerHTML, /backup-recovery-shell--outcome/);
            assert.match(mg.gameContainer.innerHTML, /backup-recovery-header/);
            assert.equal(completes, 0, 'complete not called by the outcome screen');
            assert.deepEqual(ended, []);
            // Whatever timers the screen set (the delayed reinfection), none may complete or end
            // the console, even when every one of them fires
            timerFns.forEach((fn) => fn());
            assert.equal(completes, 0, 'no timer completes the minigame');
            assert.deepEqual(ended, [], 'no timer ends the minigame');
            assert.ok(!timers.includes(2500), 'no 2.5 s close timer');
            assert.ok(!/<button/.test(mg.gameContainer.innerHTML), 'no OK or Cancel button on the panel');
        } finally { teardown(); }
    });
}

test('the panel shows the authored header, status and bullets', () => {
    const mg = setup('ransom_payment');
    try {
        mg.handleConfirm();
        const html = mg.gameContainer.innerHTML;
        assert.match(html, /KEY SUPPLIED BY THE ATTACKER/);
        assert.match(html, /DECRYPTING/);
        assert.match(html, /The key works\./);
    } finally { teardown(); }
});

test('the X closes the panel: complete(true) once, and the events fired once at confirm', () => {
    const mg = setup('ransom_payment');
    try {
        mg.handleConfirm();
        const atConfirm = emitted.map((e) => e[0]);
        assert.equal(atConfirm.filter((n) => n === 'global_variable_changed:backup_restore_initiated').length, 1);
        assert.equal(atConfirm.filter((n) => n === 'global_variable_changed:backup_recovery_source').length, 1);
        assert.equal(window.gameState.globalVariables.backup_recovery_source, 'ransom_payment');
        assert.equal(window.gameState.globalVariables.backup_restore_initiated, true);

        mg.closeByPlayer(); // the X
        assert.equal(completes, 1);
        assert.deepEqual(ended, [true], 'a close from the outcome counts as the success');
        assert.equal(emitted.filter((e) => e[0] === 'minigame_completed').length, 1);
        assert.equal(emitted.filter((e) => e[0] === 'minigame_failed').length, 0);
        assert.deepEqual(emitted.map((e) => e[0]).filter((n) => n.startsWith('global_variable_changed')), atConfirm.filter((n) => n.startsWith('global_variable_changed')), 'closing sets nothing more');
    } finally { teardown(); }
});

test('a compromised source still sets backup_reinfected once, at confirm', () => {
    const mg = setup('nas_encrypted');
    try {
        mg.handleConfirm();
        assert.equal(window.gameState.globalVariables.backup_reinfected, true);
        assert.equal(emitted.filter((e) => e[0] === 'global_variable_changed:backup_reinfected').length, 1);
        mg.closeByPlayer();
        assert.equal(emitted.filter((e) => e[0] === 'global_variable_changed:backup_reinfected').length, 1);
        assert.equal(completes, 1);
    } finally { teardown(); }
});

test('the outcome header goes to the notepad once, with the detail', () => {
    const mg = setup('ransom_payment');
    try {
        mg.handleConfirm();
        assert.equal(notes.length, 1);
        assert.match(notes[0][0], /^RESTORE INITIATED .+ KEY SUPPLIED BY THE ATTACKER$/);
        assert.match(notes[0][1], /The key works\./);
    } finally { teardown(); }
});

test('the notepad line is announced as a new note', () => {
    const mg = setup('ransom_payment');
    try {
        mg.handleConfirm();
        assert.equal(announced.length, 1);
        assert.equal(announced[0], notes[0][0]);
    } finally { teardown(); }
});

test('a forced end through the real endMinigame keeps the success, once', () => {
    const mg = setup('ransom_payment');
    const completed = [];
    mg.params = { onComplete: (ok, res) => completed.push(ok) };
    mg.container = { hasAttribute: () => true };
    mg.cleanup = () => {};
    window.resumeKeyboardInput = () => {};
    const savedDoc = globalThis.document;
    globalThis.document = { querySelector: () => null, querySelectorAll: () => [] };
    try {
        mg.handleConfirm();
        RealFramework.currentMinigame = mg;
        RealFramework.endMinigame(false); // a hit, a displacing chat or forceCloseMinigame
        assert.deepEqual(completed, [true], 'onComplete(true) once');
        RealFramework.endMinigame(false); // nothing left to end
        assert.deepEqual(completed, [true]);
    } finally { teardown(); globalThis.document = savedDoc; }
});

test('reopening after the restore (choice locked, before the X): closing still completes success', () => {
    const mg = setup('ransom_payment');
    const proto = Object.getPrototypeOf(BackupRecoveryMinigame.prototype);
    const realInit = proto.init;
    proto.init = function () { this.container = { className: '' }; this.gameContainer = { className: '' }; this.headerElement = { style: {} }; };
    try {
        window.gameState.globalVariables.backup_recovery_source = 'ransom_payment';
        mg.params = { sources: SOURCES }; mg.sources = undefined; mg.choiceLocked = false; mg._successPending = false;
        mg.render = () => {};
        mg.init();
        assert.equal(mg.choiceLocked, true);
        assert.equal(mg.resolveEarlyClose(false), true, 'a close counts as the success');
        // a fresh console (no choice yet) is not pending
        window.gameState.globalVariables.backup_recovery_source = null;
        teardown();
        const fresh = setup('ransom_payment');
        fresh.render = () => {};
        fresh.params = { sources: SOURCES }; fresh._successPending = false;
        fresh.init();
        assert.equal(fresh.choiceLocked, false);
        assert.equal(fresh.resolveEarlyClose(false), false);
    } finally { proto.init = realInit; teardown(); }
});
