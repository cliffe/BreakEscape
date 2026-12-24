// Backup recovery console, E1a (m02 restore weight): per-source `variants` chosen by globals,
// top-level `headerLines`, `confirmNote`, `confirmBlockedWhen` (a click re-checks), and the live
// re-check on confirm ("the routes changed, read them again"). All opt-in: a console that declares
// none of them is covered by the other backup-recovery tests.
// Run with: node --test test/js/backup-recovery-variants.test.mjs
import test from 'node:test';
import { reapAfterTests } from './helpers/leftover-timers.mjs';
reapAfterTests();
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
globalThis.window = { gameState: { globalVariables: {} }, inventory: { items: [] } };

let src = readFileSync(join(js, 'minigames/backup-recovery/backup-recovery-minigame.js'), 'utf8');
src = src.split("'../framework/base-minigame.js'").join(`'${dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } markSuccessPending() {} addEventListener() {} }')}'`);
src = src.split("'../../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`);
src = src.split("'../../utils/global-condition.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8').split("'./parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`))}'`);
// scroll-cue.js has no imports of its own, so its file URL resolves from a data: module
const { BackupRecoveryMinigame } = await import(dataUrl(src.split("'../../utils/scroll-cue.js'").join(`'${pathToFileURL(join(js, 'utils/scroll-cue.js')).href}'`)));

const CHANGED = 'Ward 3 has changed. Read the routes again, then confirm.';
const config = {
    changedMessage: CHANGED,
    confirmBlockedWhen: { condition: 'globalVars.ward_busy', message: 'Ward 3 first. The restore can wait until the ward is safe.' },
    headerLines: [
        { text: 'BOARD VOTE 08:00' },
        { text: 'WARD 3: A PUMP IS UNDER REMOTE CONTROL.', tone: 'danger', condition: 'globalVars.crisis' },
        { text: 'WARD 3: A PATIENT HAS ARRESTED.', tone: 'danger', condition: 'globalVars.arrested && !globalVars.back' }
    ],
    backupRecoverySources: [
        {
            id: 'escrow', name: 'Escrow', status: 'READY', etaLabel: 'WARDS BACK ~14:30', compromised: false, etaHours: 8,
            bannerText: 'EIGHT HOURS', bullets: ['Bay B: 2 critical.'], confirmNote: 'Eight more hours on paper obs.',
            variants: [
                { condition: 'globalVars.arrested', addBullets: ['Bed 2 will not last eight hours.'],
                  confirmNote: 'Eight more hours, and Bed 2 will not last.', setsGlobal: { warning_seen: true } }
            ]
        },
        {
            id: 'ransom', name: 'Ransom', status: 'READY', etaLabel: 'WARDS BACK ~07:00', compromised: false, etaHours: 1,
            bannerText: 'PAY', bullets: ['Pay ENTROPY.'],
            variants: [
                { condition: 'globalVars.mood === \'grim\'', status: 'GRIM', bullets: ['Grim bullet.'] },
                { status: 'FALLBACK' }
            ]
        },
        { id: 'plain', name: 'Plain', status: 'PLAIN', etaLabel: '', bullets: ['No variants.'], bannerText: 'x' }
    ]
};

const clock = { t: 1000 };
const later = (ms = 800) => { clock.t += ms; };

function open(globals, cfg = config) {
    window.gameState = { globalVariables: { ...globals } };
    window.npcManager = { setGlobalVariable: (k, v) => { window.gameState.globalVariables[k] = v; } };
    const mg = Object.create(BackupRecoveryMinigame.prototype);
    Object.assign(mg, {
        params: { lockable: { scenarioData: { minigameData: cfg } } }, container: {},
        gameContainer: document.createElement('div'), selectedSourceId: null, lockedSourceId: null,
        choiceLocked: false, isSubmitting: false, reinfectionDelayMs: 30000
    });
    mg.now = () => clock.t;
    mg.confirmHoldUntil = 0; mg.confirmHoldMs = 750;
    mg.baseSources = mg.resolveSources().map((s) => mg.applyWhenAvailable(s));
    mg.view = mg.computeView();
    mg.sources = mg.view.sources;
    mg.render();
    mg.updateUI();
    return mg;
}
const $ = (mg, sel) => mg.gameContainer.querySelector(sel);
const lines = (mg) => [...mg.gameContainer.querySelectorAll('.backup-recovery-header-line')].map((n) => n.textContent);
const bullets = (mg) => [...mg.gameContainer.querySelectorAll('#backup-recovery-panel-bullets li')].map((n) => n.textContent);
const setGlobals = (g) => Object.assign(window.gameState.globalVariables, g);
const tileEta = (mg, id) => mg.gameContainer.querySelector(`[data-source-id="${id}"] .backup-recovery-status-badge`).textContent;

test('no variants and no config: the console is as before', () => {
    const mg = open({}, { backupRecoverySources: [{ id: 'plain', name: 'Plain', status: 'PLAIN', bullets: ['B'] }] });
    mg.handleSelect('plain');
    assert.deepEqual(lines(mg), []);
    assert.equal($(mg, '#backup-recovery-header-lines').hidden, true);
    assert.equal($(mg, '#backup-recovery-confirm-note').hidden, true);
    assert.equal($(mg, '#backup-recovery-confirm').disabled, false);
    assert.match($(mg, '#backup-recovery-confirm').textContent, /CONFIRM RESTORE FROM PLAIN/);
});

test('variant selection: first matching variant wins, none leaves the base', () => {
    let mg = open({});
    assert.equal(mg.sources[0].variantIndex, -1);
    assert.equal(mg.sources[1].variantIndex, 1, 'condition-less variant is the fallback');
    assert.equal(tileEta(mg, 'ransom'), 'FALLBACK');
    mg = open({ mood: 'grim', arrested: true });
    assert.equal(mg.sources[0].variantIndex, 0);
    assert.equal(mg.sources[1].variantIndex, 0, 'listed first, so it beats the fallback');
    assert.equal(tileEta(mg, 'ransom'), 'GRIM');
    mg.handleSelect('ransom');
    assert.deepEqual(bullets(mg), ['Grim bullet.'], 'bullets replace');
    assert.equal(mg.sources[2].variantIndex, -1);
});

test('addBullets appends, confirmNote follows the variant', () => {
    let mg = open({});
    mg.handleSelect('escrow');
    assert.deepEqual(bullets(mg), ['Bay B: 2 critical.']);
    assert.equal($(mg, '#backup-recovery-confirm-note').textContent, 'Eight more hours on paper obs.');
    mg = open({ arrested: true });
    mg.handleSelect('escrow');
    assert.deepEqual(bullets(mg), ['Bay B: 2 critical.', 'Bed 2 will not last eight hours.']);
    assert.equal($(mg, '#backup-recovery-confirm-note').textContent, 'Eight more hours, and Bed 2 will not last.');
    assert.equal($(mg, '#backup-recovery-confirm-note').hidden, false);
});

test('header lines: only those whose condition holds, with tone', () => {
    assert.deepEqual(lines(open({})), ['BOARD VOTE 08:00']);
    let mg = open({ crisis: true });
    assert.deepEqual(lines(mg), ['BOARD VOTE 08:00', 'WARD 3: A PUMP IS UNDER REMOTE CONTROL.']);
    assert.ok(mg.gameContainer.querySelectorAll('.backup-recovery-header-line.is-danger').length === 1);
    mg = open({ arrested: true });
    assert.deepEqual(lines(mg), ['BOARD VOTE 08:00', 'WARD 3: A PATIENT HAS ARRESTED.']);
    assert.deepEqual(lines(open({ arrested: true, back: true })), ['BOARD VOTE 08:00']);
});

test('setsGlobal is written only when the variant is showing for the selected source', () => {
    let mg = open({ arrested: true });
    assert.equal(window.gameState.globalVariables.warning_seen, undefined, 'drawn but not selected');
    mg.handleSelect('ransom');
    assert.equal(window.gameState.globalVariables.warning_seen, undefined);
    mg.handleSelect('escrow');
    assert.equal(window.gameState.globalVariables.warning_seen, true);
    mg = open({});
    mg.handleSelect('escrow');
    assert.equal(window.gameState.globalVariables.warning_seen, undefined, 'base variant sets nothing');
});

test('confirm block: message replaces the button, click re-checks without committing', () => {
    const mg = open({ ward_busy: true, crisis: true });
    mg.handleSelect('escrow');
    const btn = $(mg, '#backup-recovery-confirm');
    assert.equal(btn.textContent, 'Ward 3 first. The restore can wait until the ward is safe.');
    assert.equal(btn.disabled, false, 'clickable so it can re-check');
    assert.ok(btn.classList.contains('is-blocked'));
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, undefined, 'still blocked: no commit');
    assert.equal(mg.outcomeShown, undefined);
    assert.match($(mg, '#backup-recovery-confirm').textContent, /^Ward 3 first/);
});

test('console left open across the end of the window unblocks on a click, then a second click confirms', () => {
    const mg = open({ ward_busy: true, crisis: true });
    mg.handleSelect('escrow');
    setGlobals({ ward_busy: false, crisis: false });
    // nothing refreshes by itself
    assert.match($(mg, '#backup-recovery-confirm').textContent, /^Ward 3 first/);
    mg.handleConfirm();
    const btn = $(mg, '#backup-recovery-confirm');
    assert.match(btn.textContent, /CONFIRM RESTORE FROM ESCROW/);
    assert.ok(!btn.classList.contains('is-blocked'));
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, undefined, 'unblocking click does not commit');
    assert.equal($(mg, '#backup-recovery-notice').hidden, false, 'the crisis header line went, so the text changed');
    assert.equal($(mg, '#backup-recovery-notice').textContent, CHANGED);
    later();
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_recovery_source, 'escrow');
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, true);
});

test('unblocking with the text unchanged shows no change notice', () => {
    const mg = open({ ward_busy: true });
    mg.handleSelect('escrow');
    setGlobals({ ward_busy: false });
    mg.handleConfirm();
    assert.equal($(mg, '#backup-recovery-notice').hidden, true);
    assert.match($(mg, '#backup-recovery-confirm').textContent, /CONFIRM RESTORE/);
    later();
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, true);
});

test('the block returning while open is caught on the next click', () => {
    const mg = open({});
    mg.handleSelect('escrow');
    setGlobals({ ward_busy: true });
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, undefined);
    assert.match($(mg, '#backup-recovery-confirm').textContent, /^Ward 3 first/);
});

test('live re-check: state changed since drawing, refuse, redraw, ask again', () => {
    const mg = open({});
    mg.handleSelect('escrow');
    assert.deepEqual(bullets(mg), ['Bay B: 2 critical.']);
    setGlobals({ arrested: true });
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, undefined, 'refused');
    assert.equal($(mg, '#backup-recovery-notice').textContent, CHANGED);
    assert.deepEqual(bullets(mg), ['Bay B: 2 critical.', 'Bed 2 will not last eight hours.'], 're-rendered with the new variant');
    assert.equal(mg.selectedSourceId, 'escrow', 'selection kept');
    assert.equal(window.gameState.globalVariables.warning_seen, true, 'the new variant set its global when shown');
    assert.equal($(mg, '#backup-recovery-confirm-note').textContent, 'Eight more hours, and Bed 2 will not last.');
    later();
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_recovery_source, 'escrow', 'second click confirms');
    assert.equal(mg.outcomeShown, true);
});

test('a state change on a source other than the selected one still counts', () => {
    const mg = open({});
    mg.handleSelect('plain');
    setGlobals({ mood: 'grim' });
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, undefined);
    assert.equal(tileEta(mg, 'ransom'), 'GRIM');
});

test('default change message when the scenario sets none', () => {
    const cfg = { ...config, changedMessage: undefined };
    const mg = open({}, cfg);
    mg.handleSelect('escrow');
    setGlobals({ arrested: true });
    mg.handleConfirm();
    assert.match($(mg, '#backup-recovery-notice').textContent, /has changed\. Read the routes again, then confirm\./);
});

test('scenario text goes in as text, never markup', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const cfg = {
        headerLines: [{ text: evil }], confirmNote: evil, confirmBlockedWhen: { condition: 'globalVars.b', message: evil },
        backupRecoverySources: [{ id: 'a', name: 'A', status: 'S', bullets: ['b'], confirmNote: evil }]
    };
    const mg = open({ b: true }, cfg);
    mg.handleSelect('a');
    assert.equal(mg.gameContainer.querySelectorAll('img').length, 0);
    assert.equal($(mg, '.backup-recovery-header-line').textContent, evil);
    assert.equal($(mg, '#backup-recovery-confirm').textContent, evil);
    assert.equal($(mg, '#backup-recovery-confirm-note').textContent, evil);
});

test('a locked decision (reload after the restore) ignores the block', () => {
    const mg = open({ ward_busy: true });
    mg.choiceLocked = true; mg.lockedSourceId = 'escrow'; mg.selectedSourceId = 'escrow';
    mg.updateUI();
    assert.match($(mg, '#backup-recovery-confirm').textContent, /DECISION LOCKED: ESCROW/);
    assert.equal($(mg, '#backup-recovery-confirm').disabled, true);
});

test('a confirm right after a changed-redraw or an unblock is ignored (double-click, held Enter)', () => {
    let mg = open({});
    mg.handleSelect('escrow');
    setGlobals({ arrested: true });
    mg.handleConfirm();
    assert.equal($(mg, '#backup-recovery-notice').textContent, CHANGED);
    later(100);
    mg.handleConfirm();
    later(500);
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, undefined, 'still inside the hold');
    assert.equal(mg.outcomeShown, undefined);
    later(200);
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, true, 'after the hold it commits');

    mg = open({ ward_busy: true });
    mg.handleSelect('escrow');
    setGlobals({ ward_busy: false });
    mg.handleConfirm();
    later(50);
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, undefined, 'block-lift click then a fast second click');
    later(800);
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_restore_initiated, true);
});

test('a click on a still-blocked button does not start a hold', () => {
    const mg = open({ ward_busy: true });
    mg.handleSelect('escrow');
    mg.handleConfirm();
    setGlobals({ ward_busy: false });
    later(10);
    mg.handleConfirm();
    assert.match($(mg, '#backup-recovery-confirm').textContent, /CONFIRM RESTORE/);
});

test('a variant cannot change needs, requiresGlobal or whenAvailable', () => {
    const cfg = { backupRecoverySources: [{
        id: 'a', name: 'A', status: 'S', bullets: ['b'], needs: ['k'], requiresGlobal: 'g',
        variants: [{ condition: 'globalVars.x', needs: [], requiresGlobal: 'other', status: 'V' }]
    }] };
    const mg = open({ x: true }, cfg);
    assert.equal(mg.sources[0].status, 'V');
    assert.deepEqual(mg.sources[0].needs, ['k']);
    assert.equal(mg.sources[0].requiresGlobal, 'g');
});
