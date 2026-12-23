// Backup recovery console: header lines and other condition-driven text follow the globals
// while the console is open, the subscription goes on close, and the optional `placeholder`
// replaces the generic text shown before a source is picked.
// Run with: node --test test/js/backup-recovery-live-refresh.test.mjs
import test from 'node:test';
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
  cleanup() { this.baseCleaned = true; }
  markSuccessPending() { this.pending = true; }
  addEventListener(el, type, fn) { el.addEventListener(type, fn); }
}`;
let src = readFileSync(join(js, 'minigames/backup-recovery/backup-recovery-minigame.js'), 'utf8');
src = src.split("'../framework/base-minigame.js'").join(`'${dataUrl(BASE)}'`);
src = src.split("'../../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`);
src = src.split("'../../utils/global-condition.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8').split("'./parse-literal.js'").join(`'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`))}'`);
// scroll-cue.js has no imports of its own, so its file URL resolves from a data: module
const { BackupRecoveryMinigame } = await import(dataUrl(src.split("'../../utils/scroll-cue.js'").join(`'${pathToFileURL(join(js, 'utils/scroll-cue.js')).href}'`)));
const { default: Dispatcher } = await import(join(js, 'systems/npc-events.js'));

const config = {
    headerLines: [
        { text: 'ARREST: Bed 2 is in custody.', tone: 'danger', condition: 'globalVars.bed2_arrested && !globalVars.bed2_back' },
        { text: 'Bed 2 is back on the ward.', tone: 'neutral', condition: 'globalVars.bed2_back' }
    ],
    backupRecoverySources: [
        { id: 'escrow', name: 'Escrow', status: 'READY', bullets: ['b'], compromised: false, etaHours: 8,
          variants: [{ condition: 'globalVars.bed2_back', status: 'RESTORED' }] },
        { id: 'plain', name: 'Plain', status: 'READY', bullets: ['b'], compromised: false, etaHours: 1 }
    ]
};

function open(globals, cfg = config, { dispatcher = true } = {}) {
    window.gameState = { globalVariables: { ...globals } };
    window.eventDispatcher = dispatcher ? new Dispatcher() : undefined;
    window.npcManager = {
        setGlobalVariable: (k, v) => {
            const oldValue = window.gameState.globalVariables[k];
            window.gameState.globalVariables[k] = v;
            window.eventDispatcher?.emit(`global_variable_changed:${k}`, { name: k, value: v, oldValue });
        }
    };
    const mg = new BackupRecoveryMinigame({}, { lockable: { scenarioData: { minigameData: cfg } } });
    mg.init();
    mg.start();
    return mg;
}
const set = (k, v) => window.npcManager.setGlobalVariable(k, v);
const lines = (mg) => [...mg.gameContainer.querySelectorAll('.backup-recovery-header-line')].map((e) => e.textContent);
const tile = (mg, id) => mg.gameContainer.querySelector(`.backup-recovery-tile[data-source-id="${id}"]`);
const listeners = () => (window.eventDispatcher.listeners.get('global_variable_changed:*') || []).length;

test('the header follows a global while the console is open: arrest then back', () => {
    const mg = open({ bed2_arrested: true });
    assert.deepEqual(lines(mg), ['ARREST: Bed 2 is in custody.']);
    set('bed2_back', true);
    assert.deepEqual(lines(mg), ['Bed 2 is back on the ward.']);
});

test('the selected tile survives a live refresh, and a variant shows on its tile', () => {
    const mg = open({ bed2_arrested: true });
    tile(mg, 'plain').click();
    assert.equal(mg.selectedSourceId, 'plain');
    set('bed2_back', true);
    assert.equal(mg.selectedSourceId, 'plain');
    assert.ok(tile(mg, 'plain').classList.contains('is-selected'));
    assert.match(tile(mg, 'escrow').textContent, /RESTORED/);
});

test('scroll positions are kept across the redraw', () => {
    const mg = open({ bed2_arrested: true });
    const shell = () => mg.gameContainer.querySelector('.backup-recovery-shell');
    shell().scrollTop = 40;
    set('bed2_back', true);
    assert.equal(shell().scrollTop, 40);
});

test('a change that alters nothing on screen does not redraw', () => {
    const mg = open({ bed2_arrested: true });
    const shell = mg.gameContainer.querySelector('.backup-recovery-shell');
    set('unrelated', 1);
    assert.equal(mg.gameContainer.querySelector('.backup-recovery-shell'), shell);
});

test('the subscription is removed on cleanup and a later change draws nothing', () => {
    const mg = open({ bed2_arrested: true });
    assert.equal(listeners(), 1);
    mg.cleanup();
    assert.equal(listeners(), 0);
    assert.equal(mg.baseCleaned, true, 'base cleanup still runs');
    set('bed2_back', true);
    assert.deepEqual(lines(mg), ['ARREST: Bed 2 is in custody.']);
});

test('no dispatcher: the console opens and cleans up without error', () => {
    const mg = open({ bed2_arrested: true }, config, { dispatcher: false });
    assert.deepEqual(lines(mg), ['ARREST: Bed 2 is in custody.']);
    mg.cleanup();
});

test('the confirm re-check still reports a change that no event announced', () => {
    const mg = open({ bed2_arrested: true });
    mg.now = () => 5000;
    tile(mg, 'plain').click();
    window.gameState.globalVariables.bed2_back = true; // no event
    mg.handleConfirm();
    assert.ok(mg.changeNotice, 'changedMessage path still fires');
    assert.equal(window.gameState.globalVariables.backup_recovery_source, undefined);
});

const placeholderOf = (mg) => ({
    banner: mg.gameContainer.querySelector('#backup-recovery-panel-banner').textContent,
    bullets: [...mg.gameContainer.querySelectorAll('#backup-recovery-panel-bullets li')].map((e) => e.textContent)
});

test('placeholder override replaces the banner and bullets before a pick', () => {
    const mg = open({}, { ...config, placeholder: { banner: 'Pick a route.', bullets: ['One.', 'Two.'] } });
    assert.deepEqual(placeholderOf(mg), { banner: 'Pick a route.', bullets: ['One.', 'Two.'] });
});

test('placeholder with an empty bullets array shows no bullets', () => {
    const mg = open({}, { ...config, placeholder: { banner: 'Pick a route.', bullets: [] } });
    assert.deepEqual(placeholderOf(mg), { banner: 'Pick a route.', bullets: [] });
});

test('placeholder banner only keeps the default bullets', () => {
    const mg = open({}, { ...config, placeholder: { banner: 'Pick a route.' } });
    assert.equal(placeholderOf(mg).bullets.length, 4);
});

test('the default placeholder text is unchanged without the key', () => {
    const mg = open({});
    assert.deepEqual(placeholderOf(mg), {
        banner: 'Select a recovery source to assess risk and operational impact.',
        bullets: [
            'Data integrity risk varies by backup source.',
            'Estimated restore time determines the duration of paper operations.',
            'Malware reintroduction risk depends on source integrity and network isolation.',
            'Operational impact during the wait must be managed across clinical workflows.'
        ]
    });
});

// Impl review R1 findings 5 and 6: a live refresh holds the confirm and shows the notice like the
// click path, and a variant's setsGlobal written by a live redraw does not re-enter the handler.
const blockCfg = {
    ...config,
    confirmBlockedWhen: { condition: 'globalVars.bed2_ward_busy', message: 'Ward 3 is busy.' }
};

test('a live refresh that lifts the confirm block holds the confirm for confirmHoldMs', () => {
    const mg = open({ bed2_ward_busy: true }, blockCfg);
    let clock = 10000;
    mg.now = () => clock;
    tile(mg, 'plain').click();
    assert.ok(mg.view.block, 'blocked at open');
    set('bed2_ward_busy', false);
    assert.equal(mg.view.block, null, 'block lifted by the live refresh');
    assert.equal(mg.confirmHoldUntil, clock + mg.confirmHoldMs);
    clock += 100;
    mg.handleConfirm();
    assert.equal(window.gameState.globalVariables.backup_recovery_source, undefined, 'a click inside the hold confirms nothing');
});

test('a live refresh that changes the text under a selected source sets the notice and the hold', () => {
    const mg = open({ bed2_arrested: true }, blockCfg);
    mg.now = () => 20000;
    tile(mg, 'plain').click();
    assert.ok(!mg.changeNotice);
    set('bed2_back', true);
    assert.ok(mg.changeNotice, 'notice shown without waiting for a click');
    assert.equal(mg.confirmHoldUntil, 20000 + mg.confirmHoldMs);
    const noticeEl = mg.gameContainer.querySelector('#backup-recovery-notice');
    assert.ok(noticeEl, 'the notice element exists');
    assert.equal(noticeEl.hidden, false);
    assert.equal(noticeEl.textContent, mg.changeNotice, 'the notice element shows the change notice');
});

test('a live refresh with no source selected sets neither notice nor hold', () => {
    const mg = open({ bed2_arrested: true }, blockCfg);
    mg.now = () => 30000;
    set('bed2_back', true);
    assert.ok(!mg.changeNotice);
    assert.equal(mg.confirmHoldUntil, 0);
});

test('a live refresh that changes nothing the player reads sets no hold (other missions unchanged)', () => {
    const mg = open({ bed2_arrested: true });
    mg.now = () => 40000;
    tile(mg, 'plain').click();
    set('unrelated', 1);
    assert.equal(mg.confirmHoldUntil, 0);
    assert.ok(!mg.changeNotice);
});

test('a variant setsGlobal written during a live redraw is one write and one redraw', () => {
    const cfg = {
        backupRecoverySources: [
            { id: 'escrow', name: 'Escrow', status: 'READY', bullets: ['b'], compromised: false, etaHours: 8,
              variants: [{ condition: 'globalVars.bed2_arrested', status: 'WARNING', setsGlobal: { bed2_warning_seen: true } }] },
            { id: 'plain', name: 'Plain', status: 'READY', bullets: ['b'], compromised: false, etaHours: 1 }
        ]
    };
    const mg = open({}, cfg);
    tile(mg, 'escrow').click();
    const writes = [];
    const base = window.npcManager.setGlobalVariable;
    window.npcManager.setGlobalVariable = (k, v) => { writes.push(k); base(k, v); };
    let renders = 0;
    const rerender = mg.rerender.bind(mg);
    mg.rerender = () => { renders += 1; rerender(); };
    set('bed2_arrested', true);
    assert.equal(window.gameState.globalVariables.bed2_warning_seen, true);
    assert.equal(writes.filter((k) => k === 'bed2_warning_seen').length, 1, 'one write of the warning flag');
    assert.equal(renders, 1, 'one redraw: the nested event is dropped by _liveBusy');
    assert.match(tile(mg, 'escrow').textContent, /WARNING/);
});
