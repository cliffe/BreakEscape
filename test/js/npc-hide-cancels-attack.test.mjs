// Hiding a conscious hostile (a setVisible:false mapping) calls off the attack it had running and lets go of its hold:
// a hidden NPC's update never runs, so nothing else would, and the wind-up would land from nowhere.
// Real NPCBehaviorManager.setNPCVisible in jsdom. Run with: bin/test-js test/js/npc-hide-cancels-attack.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const { NPCBehaviorManager } = await import(pathToFileURL(join(js, 'systems/npc-behavior.js')));

function rig({ hostile = true, ko = false } = {}) {
    const calls = [];
    window.eventDispatcher = { emit: (e, d) => calls.push(['emit', e, d.npcId]), on() {}, off() {} };
    window.npcManager = { getNPC: () => ({ isVisible: true }), isHiddenByMapping: () => false, recordNpcVisibility() {} };
    window.npcHostileSystem = { isNPCHostile: () => hostile, isNPCKO: () => ko };
    window.npcCombat = { cancelAttack: (id, why) => calls.push(['cancelAttack', id, why]), clearHold: (id) => calls.push(['clearHold', id]) };
    const bm = Object.create(NPCBehaviorManager.prototype);
    const sprite = { visible: true, setVisible(v) { this.visible = v; }, setAlpha() {}, body: { enable: true } };
    bm.behaviors = new Map([['dagon_add', { sprite, config: { patrol: {} } }]]);
    bm.scenarioRoomOf = () => null;
    window.npcBehaviorManager = bm;
    return { bm, calls, sprite };
}

test('hiding a hostile mid-wind-up calls the attack off and clears its hold, after announcing the hide', () => {
    const { bm, calls, sprite } = rig();
    bm.setNPCVisible('dagon_add', false);
    assert.deepEqual(calls, [['emit', 'npc_hidden', 'dagon_add'], ['cancelAttack', 'dagon_add', 'phase'], ['clearHold', 'dagon_add']]);
    assert.equal(sprite.visible, false);
});

test('showing a hostile, hiding a calm one and hiding a KO cancel nothing', () => {
    const show = rig();
    show.bm.setNPCVisible('dagon_add', true);
    assert.deepEqual(show.calls.filter((c) => c[0] === 'cancelAttack'), []);
    const calm = rig({ hostile: false });
    calm.bm.setNPCVisible('dagon_add', false);
    assert.deepEqual(calm.calls, []);
    const ko = rig({ ko: true });
    ko.bm.setNPCVisible('dagon_add', false);
    assert.deepEqual(ko.calls, []);
});

test('R1 m7: hiding a ring-bearer mid wind-up cancels the ring too; no ring running cancels nothing', () => {
    const { bm, calls } = rig();
    window.npcAreaAttacks = { isWindingUp: () => true, cancel: (id) => calls.push(['ringCancel', id]) };
    bm.setNPCVisible('dagon_add', false);
    assert.deepEqual(calls.filter((c) => c[0] === 'ringCancel'), [['ringCancel', 'dagon_add']]);
    const quiet = rig();
    window.npcAreaAttacks = { isWindingUp: () => false, cancel: () => quiet.calls.push(['ringCancel']) };
    quiet.bm.setNPCVisible('dagon_add', false);
    assert.deepEqual(quiet.calls.filter((c) => c[0] === 'ringCancel'), []);
    delete window.npcAreaAttacks;
});
