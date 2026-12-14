// Dagon build review R1 M5: the add's collapse through the real setNPCVisible path (real NPCManager mapping handler, real
// NPCBehaviorManager, real npc-hostile.js), and the test bridge's hostilesAlive() / barkLog() reads.
// Run with: bin/test-js test/js/eh-lodge-dagon-add-collapse.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { engineModuleUrl, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const ADD = 'ded_l_dagon_add';
const add = Object.values(sc.rooms).flatMap((room) => room.npcs || []).find((n) => n.id === ADD);
const mapping = add.eventMappings[0];

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const phaserMath = { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) }, Angle: { Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1) } };
const anyConst = () => new Proxy(function () {}, { get: (t, k) => (k === 'Math' ? phaserMath : anyConst()) });
globalThis.Phaser = new Proxy({ Math: phaserMath }, { get: (t, k) => (k in t ? t[k] : anyConst()) });
window.gameState = { globalVariables: {} };
window.MusicController = { switchPlaylist() {}, startDefault() {}, getState: () => ({}), isLeader: () => true };

const stubs = { 'systems/npc-sprites.js': STUB_NPC_SPRITES };
const NPCManager = (await import(engineModuleUrl('systems/npc-manager.js', { stubs }))).default;
const { NPCBehaviorManager } = await import(engineModuleUrl('systems/npc-behavior.js', { stubs }));
const hostileMod = await import(engineModuleUrl('systems/npc-hostile.js', { stubs }));
const { NPCCombat } = await import(engineModuleUrl('systems/npc-combat.js', { stubs }));
const NPCBarkSystem = (await import(engineModuleUrl('systems/npc-barks.js', { stubs }))).default;
const inputStub = 'export const keyDown = () => {}; export const keyUp = () => {}; export const sleepFrames = async () => {};';
const { combatBridge } = await import(engineModuleUrl('systems/test-bridge/combat.js', { stubs: { 'systems/test-bridge/input.js': inputStub, ...stubs } }));

const emitted = [];
function rig() {
    const h = {};
    emitted.length = 0;
    window.eventDispatcher = {
        on: (e, f) => { (h[e] ||= []).push(f); }, off() {},
        emit: (e, d) => { emitted.push([e, d]); (h[e] || []).slice().forEach((f) => f(d)); }
    };
    const m = new NPCManager(window.eventDispatcher, null);
    m.npcs.set(ADD, { id: ADD, npcType: 'person', currentKnot: 'start', displayName: 'A deep one', roomId: 'lodge_undercroft', isVisible: true });
    window.npcManager = m;
    const scene = { time: { now: 5000, delayedCall: () => ({ remove() {} }) }, anims: { exists: () => true, get: () => ({ duration: 450 }) } };
    window.npcCombat = new NPCCombat(scene);
    window.npcAreaAttacks = null;
    const bm = Object.create(NPCBehaviorManager.prototype);
    const sprite = { visible: true, active: true, npcId: ADD, scene, setVisible(v) { this.visible = v; }, setAlpha() {}, body: { enable: true, setVelocity() {} } };
    const cfg = { patrol: {}, hostile: { ...add.behavior.hostile, authored: true } };
    bm.behaviors = new Map([[ADD, { npcId: ADD, sprite, config: cfg, hostile: true, update() {} }]]);
    bm.scenarioRoomOf = () => null;
    window.npcBehaviorManager = bm;
    window.gameScenario = { combat: { resolvedFightDifficulty: 'standard' } };
    window.spriteEffects = { setPhaseTint() {}, flashTint() {}, flashDamage() {} };
    const sys = hostileMod.initNPCHostileSystem();
    window.npcHostileSystem = sys;
    sys.setNPCHostile(ADD, true, cfg.hostile);
    return { m, bm, sprite, sys };
}
function fireCollapse(m, value = true) {
    const config = m._buildMappingConfig(mapping, 0);
    m._handleEventMapping(ADD, mapping.eventPattern, config, { name: 'lodge_dreamer_down', value });
}

test('the collapse hides the add through the real setNPCVisible: npc_hidden, nothing alive, sprite hidden', () => {
    const { m, sprite } = rig();
    assert.deepEqual(combatBridge.hostilesAlive(), [ADD], 'alive before the collapse');
    fireCollapse(m);
    assert.equal(sprite.visible, false);
    assert.equal(m.isHiddenByMapping(ADD), true);
    assert.ok(emitted.some(([e, d]) => e === 'npc_hidden' && d.npcId === ADD && d.wasHostile === true), 'npc_hidden emitted');
    assert.deepEqual(combatBridge.hostilesAlive(), [], 'no hostile alive');
});

test('the add stays hidden after resetHostilesForRespawn (a Restart) and still counts for nothing', () => {
    const { m, sprite, sys } = rig();
    fireCollapse(m);
    sys.resetHostilesForRespawn();
    assert.equal(sprite.visible, false);
    assert.equal(m.isHiddenByMapping(ADD), true);
    assert.deepEqual(combatBridge.hostilesAlive(), []);
});

test('the hide adds no synced key beyond the add\'s visibility entry', () => {
    const { m, sys } = rig();
    const hostilityBefore = JSON.stringify(sys.exportHostility());
    const globalsBefore = JSON.stringify(window.gameState.globalVariables);
    assert.deepEqual(m.exportNpcVisibility(), {});
    fireCollapse(m);
    assert.deepEqual(m.exportNpcVisibility(), { [ADD]: false });
    assert.equal(JSON.stringify(sys.exportHostility()), hostilityBefore, 'hostility record unchanged');
    assert.equal(JSON.stringify(window.gameState.globalVariables), globalsBefore, 'no global written');
    sys.resetHostilesForRespawn();
    assert.deepEqual(m.exportNpcVisibility(), { [ADD]: false }, 'a respawn writes no visibility key either');
});

test('bridge hostilesAlive(): hostile and standing NPCs only; a KO and a calm one are left out', () => {
    const { m, sys } = rig();
    m.npcs.set('calm', { id: 'calm', npcType: 'person' });
    m.npcs.set('down', { id: 'down', npcType: 'person' });
    sys.setNPCHostile('down', true, { maxHP: 10, attackDamage: 1 });
    sys.setNPCHostile('calm', false, { maxHP: 10 });
    sys.getState('down').isKO = true;
    assert.deepEqual(combatBridge.hostilesAlive(), [ADD]);
});

test('bridge barkLog(): copies of the bark system\'s log, with the event pattern, newest last', () => {
    const bark = Object.create(NPCBarkSystem.prototype);
    window.barkSystem = bark;       // the real global (main.js), not npcBarkSystem
    assert.equal(window.npcBarkSystem, undefined);
    window.npcCombat = { sceneNow: () => 777 };
    assert.deepEqual(combatBridge.barkLog(), []);
    bark._noteBark({ npcId: ADD, text: 'It rises.', eventPattern: 'npc_phase:ded_l_manifest_stands:2' });
    bark._noteBark({ npcId: ADD, text: 'continued', continuation: true });
    bark._noteBark({ npcId: 'x', message: 'by message' });
    const log = combatBridge.barkLog();
    assert.deepEqual(log, [
        { npcId: ADD, text: 'It rises.', eventPattern: 'npc_phase:ded_l_manifest_stands:2', at: 777 },
        { npcId: 'x', text: 'by message', eventPattern: null, at: 777 }
    ]);
    log[0].text = 'changed';
    assert.equal(combatBridge.barkLog()[0].text, 'It rises.', 'a copy, not the live log');
    for (let i = 0; i < 120; i++) bark._noteBark({ npcId: 'y', text: `t${i}` });
    assert.equal(combatBridge.barkLog().length, 100, 'capped at 100');
    assert.equal(combatBridge.barkLog().at(-1).text, 't119');
});

test('bridge barkLog() reads window.barkSystem, the name main.js sets, in the source', () => {
    const bridge = readFileSync(join(root, 'public/break_escape/js/systems/test-bridge/combat.js'), 'utf8');
    const main = readFileSync(join(root, 'public/break_escape/js/main.js'), 'utf8');
    assert.match(bridge, /barkLog\(\) \{ return \(window\.barkSystem\?\.barkLog/);
    assert.match(main, /window\.barkSystem = new NPCBarkSystem\(\)/);
    assert.ok(!/window\.npcBarkSystem/.test(bridge + main), 'no reader of a global nothing sets');
});
