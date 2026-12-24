// Backup recovery console, E1a round-1 fixes: the variant / block / re-check guarantees m02 relies
// on, driven through the real init() and start() path with real DOM listeners (the sibling
// backup-recovery-variants test builds the scene by hand). Base class is stubbed; clicks are real.
// Run with: node --test test/js/backup-recovery-variants-real-init.test.mjs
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

const BASE = `export class MinigameScene {
  constructor(c, p) { this.container = { className: '' }; this.params = p; this.pending = false; }
  init() { this.gameContainer = document.createElement('div'); this.headerElement = { style: {} }; }
  start() {}
  markSuccessPending() { this.pending = true; }
  addEventListener(el, type, fn) { el.addEventListener(type, fn); }
}`;
let src = readFileSync(join(js, 'minigames/backup-recovery/backup-recovery-minigame.js'), 'utf8');
src = src.split("'../framework/base-minigame.js'").join(`'${dataUrl(BASE)}'`);
src = src.split("'../../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`);
src = src.split("'../../utils/global-condition.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8').split("'./parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`))}'`);
// scroll-cue.js has no imports of its own, so its file URL resolves from a data: module
const { BackupRecoveryMinigame } = await import(dataUrl(src.split("'../../utils/scroll-cue.js'").join(`'${pathToFileURL(join(js, 'utils/scroll-cue.js')).href}'`)));

const config = {
    changedMessage: 'Changed.',
    confirmBlockedWhen: { condition: 'globalVars.ward_busy', message: 'Ward 3 first.' },
    backupRecoverySources: [
        { id: 'escrow', name: 'Escrow', status: 'READY', bullets: ['b'], compromised: false, etaHours: 8,
          variants: [{ condition: 'globalVars.arrested', etaHours: 11, addBullets: ['Bed 2.'], setsGlobal: { warning_seen: true } }] },
        { id: 'gated', name: 'Gated', status: 'READY', bullets: ['b'], compromised: false, etaHours: 3, requiresGlobal: 'unlocked',
          variants: [{ condition: 'globalVars.arrested', setsGlobal: { warning_seen: true } }] },
        { id: 'plain', name: 'Plain', status: 'READY', bullets: ['b'], compromised: false, etaHours: 1 }
    ]
};

const clock = { t: 1000 };
const later = (ms = 800) => { clock.t += ms; };
let writes;
function open(globals, cfg = config) {
    writes = [];
    window.gameState = { globalVariables: { ...globals } };
    window.npcManager = { setGlobalVariable: (k, v) => { writes.push(k); window.gameState.globalVariables[k] = v; } };
    const mg = new BackupRecoveryMinigame({}, { lockable: { scenarioData: { minigameData: cfg } } });
    mg.now = () => clock.t;
    mg.init();
    mg.start();
    return mg;
}
const $ = (mg, sel) => mg.gameContainer.querySelector(sel);
const tile = (mg, id) => mg.gameContainer.querySelector(`.backup-recovery-tile[data-source-id="${id}"]`);
const globals = () => window.gameState.globalVariables;

test('on commit the variant global is written before backup_recovery_source', () => {
    const mg = open({ arrested: true });
    tile(mg, 'escrow').click();
    $(mg, '#backup-recovery-confirm').click();
    assert.equal(globals().backup_recovery_source, 'escrow');
    assert.ok(writes.indexOf('warning_seen') >= 0);
    assert.ok(writes.indexOf('warning_seen') < writes.indexOf('backup_recovery_source'), writes.join(','));
});

test('a variant etaHours reaches recovery_eta_hours', () => {
    const mg = open({ arrested: true });
    tile(mg, 'escrow').click();
    $(mg, '#backup-recovery-confirm').click();
    assert.equal(globals().recovery_eta_hours, 11);
    const base = open({});
    tile(base, 'escrow').click();
    $(base, '#backup-recovery-confirm').click();
    assert.equal(globals().recovery_eta_hours, 8);
});

test('a source unavailable at select and available at confirm still writes its global before commit', () => {
    const mg = open({ arrested: true });
    tile(mg, 'gated').click();
    assert.equal(globals().warning_seen, undefined, 'unavailable: nothing written at select');
    assert.equal($(mg, '#backup-recovery-confirm').disabled, true);
    globals().unlocked = true;
    // The button stays disabled until a redraw, so reach the handler as a held key or a
    // queued click would
    mg.handleConfirm();
    assert.equal(globals().backup_recovery_source, 'gated');
    assert.ok(writes.indexOf('warning_seen') < writes.indexOf('backup_recovery_source'), writes.join(','));
});

test('tiles still select after a redraw (real listeners are rebound)', () => {
    const mg = open({});
    tile(mg, 'escrow').click();
    globals().arrested = true;
    $(mg, '#backup-recovery-confirm').click();
    assert.equal($(mg, '#backup-recovery-notice').textContent, 'Changed.');
    assert.equal(globals().backup_restore_initiated, undefined);
    tile(mg, 'plain').click();
    assert.equal(mg.selectedSourceId, 'plain');
    assert.match($(mg, '#backup-recovery-confirm').textContent, /PLAIN/);
    tile(mg, 'escrow').click();
    assert.equal(mg.selectedSourceId, 'escrow');
    assert.equal(globals().warning_seen, true, 'the variant now showing wrote its global on select');
});

test('real clicks: a double-click after a redraw does not commit, a later click does', () => {
    const mg = open({});
    tile(mg, 'escrow').click();
    globals().arrested = true;
    const btn = () => $(mg, '#backup-recovery-confirm');
    btn().click();
    later(60);
    btn().click();
    assert.equal(globals().backup_restore_initiated, undefined);
    later(800);
    btn().click();
    assert.equal(globals().backup_restore_initiated, true);
});

test('a reopened console with the decision already locked does not write setsGlobal', () => {
    // Escrow confirmed before any arrest, so no warning was seen. Bed 2 arrests, the player reopens.
    const mg = open({ backup_recovery_source: 'escrow', arrested: true });
    assert.equal(mg.choiceLocked, true);
    assert.equal(mg.selectedSourceId, 'escrow');
    assert.equal(globals().warning_seen, undefined);
    assert.ok(!writes.includes('warning_seen'));
    assert.match($(mg, '#backup-recovery-confirm').textContent, /DECISION LOCKED/);
    mg.pending = false;
});

test('the block holds through the real path and lifts on a click, then a second click confirms', () => {
    const mg = open({ ward_busy: true });
    tile(mg, 'plain').click();
    const btn = () => $(mg, '#backup-recovery-confirm');
    assert.equal(btn().textContent, 'Ward 3 first.');
    btn().click();
    assert.equal(globals().backup_restore_initiated, undefined);
    globals().ward_busy = false;
    btn().click();
    later(10);
    btn().click();
    assert.equal(globals().backup_restore_initiated, undefined, 'inside the hold');
    later(800);
    btn().click();
    assert.equal(globals().backup_restore_initiated, true);
});

test('blocked confirm button keeps its look on hover and focus (pixel-art rules: 2px border, no radius)', () => {
    const css = readFileSync(join(js, '../css/backup-recovery-minigame.css'), 'utf8');
    assert.match(css, /confirm-btn:hover:not\(:disabled\):not\(\.is-blocked\)/, 'amber hover excludes the blocked button');
    const rule = css.match(/\.backup-recovery-confirm-btn\.is-blocked:hover,\s*\.backup-recovery-confirm-btn\.is-blocked:focus-visible\s*{([^}]*)}/);
    assert.ok(rule, 'a blocked hover/focus rule exists');
    assert.match(rule[1], /background:\s*#525d63/);
    assert.doesNotMatch(rule[1], /#df9d41|border-radius/);
});
