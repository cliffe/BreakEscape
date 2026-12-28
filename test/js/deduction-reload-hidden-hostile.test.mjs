// CF7: an accused member turned hostile, then hidden by the story, then a reload. Saved hostility comes back
// before the deduction runtime has seeded anything, so they attacked the moment they were shown, over an open call.
// Real npc-manager, npc-behavior (setNPCVisible, the constructor's restore), npc-hostile and deduction-runtime,
// restored in game.js's order. Run with: node test/js/deduction-reload-hidden-hostile.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });

const imp = (rel) => import(pathToFileURL(join(js, rel)));
const NPCManager = (await imp('systems/npc-manager.js')).default;
const Dispatcher = (await imp('systems/npc-events.js')).default;
const { NPCBehaviorManager, NPCBehavior } = await imp('systems/npc-behavior.js');
const { installDeductionRuntime } = await imp('systems/deduction-runtime.js');

const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const fileUrl = (rel) => dataUrl(readFileSync(join(js, rel), 'utf8'));
let instance = 0;
async function realHostileSystem() { // a fresh module each time: its records are per page load
    const src = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
        .split("'../config/combat-config.js'").join(`'${fileUrl('config/combat-config.js')}'`)
        .split("'../events/combat-events.js'").join(`'${fileUrl('events/combat-events.js')}'`)
        .split("'../utils/global-condition.js'").join(`'${fileUrl('utils/global-condition.js')}'`)
        .split("'./hostile-config.js'").join(`'${fileUrl('systems/hostile-config.js')}'`)
        .split("'./glancing-hits.js'").join(`'${fileUrl('systems/glancing-hits.js')}'`)
        .split("'./hostile-phases.js'").join(`'${fileUrl('systems/hostile-phases.js')}'`)
        .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
        .split("'./interaction-walls.js'").join(`'${fileUrl('systems/interaction-walls.js')}'`);
    return (await import(dataUrl(`${src}\n// instance ${++instance}`))).initNPCHostileSystem();
}

function makeSprite(visible) {
    return { x: 0, y: 0, visible, alpha: visible ? 1 : 0, displayWidth: 32, displayHeight: 32, originX: 0.5, originY: 0.5,
        body: { offset: { x: 0, y: 0 }, halfWidth: 8, halfHeight: 8, enable: visible },
        setTint() {}, clearTint() {},
        setVisible(v) { this.visible = v; return this; }, setAlpha(a) { this.alpha = a; return this; } };
}

const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));

/**
 * A reload. `hostility` and `visibility` are what the server saved; `fighting` the case view's open accusations.
 * walkNPCIn does what npc-walk.js does when it places someone at once: the real setNPCVisible, then npc_arrived.
 */
async function reload({ hostility, visibility = {}, fighting = ['ded_t'], onLoad }) {
    const ids = ['ded_t', 'ded_m', 'guard'];
    window.gameState = { globalVariables: {} };
    const dispatcher = window.eventDispatcher = new Dispatcher();
    const attacked = [];
    const announced = []; // npc_hostile_state_changed with isHostile: the health bar, the music
    const emit = dispatcher.emit.bind(dispatcher);
    dispatcher.emit = (name, data) => {
        if (String(name).startsWith('npc_attacked:')) attacked.push(data.npcId);
        if (name === 'npc_hostile_state_changed' && data.isHostile) announced.push(data.npcId);
        return emit(name, data);
    };
    window.MinigameFramework = { currentMinigame: null };
    window.stateSync = { nextClientTs: () => 1, confirmed: {}, sync() {}, requestSoon() {}, async syncConfirmed() { return true; }, applyServerWrites() {} };
    window.applyActions = async () => {};
    window.gameAlert = () => {};
    const scenario = window.gameScenario = {
        social: { intelFacts: {}, deduction: { suspects: ['ded_t', 'ded_m'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {},
            tiers: [{ at: 0, label: 'Quiet' }], quests: { ded_t: { ask: 'x' }, ded_m: { ask: 'x' } } } },
        deductionCase: { quests: ['ded_t', 'ded_m'], verdicts: {}, fighting }
    };
    const rt = installDeductionRuntime({ scenario, dispatcher, api: { async post() { return { ok: true }; } }, idleMs: 20, pollMs: 5 });

    const m = window.npcManager = new NPCManager(dispatcher, null);
    ids.forEach((id) => m.npcs.set(id, { id, npcType: 'person', displayName: id, roomId: 'hall' }));
    m.restoreNpcVisibility(visibility);
    const sys = window.npcHostileSystem = await realHostileSystem();
    sys.restoreHostility(hostility);
    const bm = window.npcBehaviorManager = Object.create(NPCBehaviorManager.prototype);
    bm.behaviors = new Map();
    for (const id of ids) bm.behaviors.set(id, new NPCBehavior(id, makeSprite(visibility[id] !== false), { hostile: { chaseSpeed: 75 } }, {}, {}));
    bm.walkNPCIn = (id) => { bm.setNPCVisible(id, true); dispatcher.emit(`npc_arrived:${id}`, { npcId: id, owner: 'walk', walk: 'in', how: 'instant' }); };
    if (onLoad) dispatcher.on('game_loaded', onLoad); // after the runtime's own listener
    dispatcher.emit('game_loaded', {});
    await wait();
    const open = async (s) => (await rt.searchBody(s, { auto: true })).error !== 'busy';
    return { rt, sys, bm, m, dispatcher, attacked, announced, open };
}

const HOSTILE = { hostile: true, ko: false };

test('hidden and hostile at the reload: calm, not shown to attack over a call, turned once the call is over', async () => {
    const t = await reload({ hostility: { ded_t: HOSTILE }, visibility: { ded_t: false } });
    assert.equal(t.sys.isNPCHostile('ded_t'), false, 'hidden: not hostile');
    assert.equal(t.bm.behaviors.get('ded_t').hostile, false, 'the behaviour agrees');
    assert.deepEqual(t.sys.exportHostility().ded_t, { hostile: false, ko: false });
    window.MinigameFramework.currentMinigame = { mode: 'phone-chat' };
    t.bm.walkNPCIn('ded_t', {});
    await wait(80);
    assert.equal(t.sys.isNPCHostile('ded_t'), false, 'the call goes on');
    assert.deepEqual(t.announced, []);
    window.MinigameFramework.currentMinigame = null;
    await wait(120);
    assert.equal(t.sys.isNPCHostile('ded_t'), true, 'then the fight goes on');
    assert.deepEqual(t.announced, ['ded_t'], 'once');
    assert.deepEqual(t.attacked, []);
    assert.equal(await t.open('ded_t'), true, 'the accusation is not lost');
    t.rt.uninstall();
});

test('hidden first (saved calm), reload, shown with nothing open: hostile once, no scene', async () => {
    const t = await reload({ hostility: { ded_t: { hostile: false, ko: false } }, visibility: { ded_t: false } });
    assert.equal(t.sys.isNPCHostile('ded_t'), false);
    t.bm.walkNPCIn('ded_t', {});
    await wait(80);
    t.dispatcher.emit('room_entered', { roomId: 'hall' });
    await wait();
    assert.equal(t.sys.isNPCHostile('ded_t'), true);
    assert.deepEqual(t.announced, ['ded_t']);
    assert.deepEqual(t.attacked, []);
    t.rt.uninstall();
});

test('everybody else keeps their saved hostility, hidden or not, and attacks when shown as before', async () => {
    // a guard the case knows nothing about, and a case member with no open accusation
    const t = await reload({ hostility: { guard: HOSTILE, ded_m: HOSTILE, ded_t: HOSTILE }, visibility: { guard: false, ded_m: false } });
    assert.equal(t.sys.isNPCHostile('guard'), true);
    assert.equal(t.sys.isNPCHostile('ded_m'), true);
    assert.equal(t.sys.isNPCHostile('ded_t'), true, 'accused but on screen: as before');
    window.MinigameFramework.currentMinigame = { mode: 'phone-chat' };
    t.announced.length = 0;
    t.bm.walkNPCIn('guard', {});
    assert.equal(t.sys.isNPCHostile('guard'), true);
    assert.deepEqual(t.announced, ['guard'], 'announced at the reveal, as before');
    t.rt.uninstall();
});

test('a knocked-out accused member who is hidden stays down', async () => {
    const t = await reload({ hostility: { ded_t: { hostile: true, ko: true } }, visibility: { ded_t: false } });
    t.bm.walkNPCIn('ded_t', {});
    await wait(80);
    assert.equal(t.sys.isNPCKO('ded_t'), true);
    assert.deepEqual(t.announced, []);
    t.rt.uninstall();
});

test('shown by the story on load, before the seed: still only through the wait, and not over a call', async () => {
    const t = await reload({ hostility: { ded_t: HOSTILE }, visibility: { ded_t: false }, onLoad: () => {
        window.MinigameFramework.currentMinigame = { mode: 'phone-chat' };
        window.npcBehaviorManager.walkNPCIn('ded_t', {});
    } });
    await wait(80);
    assert.equal(t.sys.isNPCHostile('ded_t'), false, 'the call goes on');
    window.MinigameFramework.currentMinigame = null;
    await wait(120);
    assert.equal(t.sys.isNPCHostile('ded_t'), true);
    assert.deepEqual(t.announced, ['ded_t']);
    t.rt.uninstall();
});
