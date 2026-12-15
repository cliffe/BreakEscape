// m05 E1: a hidden NPC walks in, walks out and then talks from out of sight; a hidden NPC turned
// hostile can be brought in by a mapping.
//   - room_entered -> walkIn, npc_arrived -> walkOut, npc_left -> person-chat (the NPC is hidden;
//     the chat opens anyway, with disableClose), real NPCManager and event dispatcher
//   - a knocked-out NPC opens no chat, except from its own KO event
//   - global_variable_changed with a condition on `value`, `data.` and `globalVars.`
//   - a hidden NPC turned hostile emits npc_hostile_while_hidden (not npc_hostile_state_changed);
//     a mapping on it walks him in; the reveal then announces the hostile turn once
// Real sources in jsdom. Run with: node --max-old-space-size=2048 --test test/js/npc-walkin-hidden-chat.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
['log', 'info', 'warn', 'debug'].forEach((k) => { console[k] = () => {}; });

const imp = (rel) => import(pathToFileURL(join(js, rel)));
const NPCManager = (await imp('systems/npc-manager.js')).default;
const Dispatcher = (await imp('systems/npc-events.js')).default;
const { NPCBehaviorManager, NPCBehavior } = await imp('systems/npc-behavior.js');

const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const fileUrl = (rel) => dataUrl(readFileSync(join(js, rel), 'utf8'));
async function realHostileSystem(tag) {
    const src = readFileSync(join(js, 'systems/npc-hostile.js'), 'utf8')
        .split("'../config/combat-config.js'").join(`'${fileUrl('config/combat-config.js')}'`)
        .split("'../events/combat-events.js'").join(`'${fileUrl('events/combat-events.js')}'`)
        .split("'../utils/global-condition.js'").join(`'${fileUrl('utils/global-condition.js')}'`)
        .split("'./hostile-config.js'").join(`'${fileUrl('systems/hostile-config.js')}'`)
        .split("'./glancing-hits.js'").join(`'${fileUrl('systems/glancing-hits.js')}'`)
        .split("'./hostile-phases.js'").join(`'${fileUrl('systems/hostile-phases.js')}'`)
        .split("'./npc-sprites.js'").join(`'${dataUrl('export const getNPCDirection = () => "down";')}'`)
        .split("'./interaction-walls.js'").join(`'${fileUrl('systems/interaction-walls.js')}'`);
    const mod = await import(dataUrl(`${src}\n// instance ${tag}`));
    return mod.initNPCHostileSystem();
}

function makeSprite(visible) {
    return { x: 0, y: 0, visible, alpha: visible ? 1 : 0, displayWidth: 32, displayHeight: 32, originX: 0.5, originY: 0.5,
        body: { offset: { x: 0, y: 0 }, halfWidth: 8, halfHeight: 8, enable: visible },
        setTint() {}, clearTint() {},
        setVisible(v) { this.visible = v; return this; }, setAlpha(a) { this.alpha = a; return this; } };
}

// A real manager and dispatcher. The walk module is a stub that does what the real one does at its
// edges: walkIn shows the NPC and emits npc_arrived, walkOut hides it and emits npc_left.
function setup(ids = ['torres'], { ko = [], stopAt = null } = {}) {
    window.gameState = { globalVariables: {} };
    window.eventDispatcher = new Dispatcher();
    const m = new NPCManager(window.eventDispatcher, null);
    ids.forEach((id) => m.npcs.set(id, { id, npcType: 'person', currentKnot: 'start', displayName: id, roomId: 'vault', isVisible: false }));
    window.npcManager = m;
    const chats = [];
    const log = [];
    const bm = Object.create(NPCBehaviorManager.prototype);
    bm.behaviors = new Map();
    bm.walkNPCIn = (id, opts) => {
        log.push(['walkIn', id, opts]);
        m.recordNpcVisibility(id, true);
        if (stopAt === 'walk') return new Promise(() => {});   // reload while he is still walking
        window.eventDispatcher.emit(`npc_arrived:${id}`, { npcId: id, owner: 'walk', walk: 'in', how: 'walked' });
        return Promise.resolve('walked');
    };
    bm.walkNPCOut = (id, opts) => {
        log.push(['walkOut', id, opts]);
        if (stopAt === 'arrival') return new Promise(() => {});   // reload after arrival, before the chat
        m.recordNpcVisibility(id, false);
        window.eventDispatcher.emit(`npc_left:${id}`, { npcId: id, to: opts?.to, how: 'walked' });
        return Promise.resolve('walked');
    };
    window.npcBehaviorManager = bm;
    window.MinigameFramework = {};
    window.npcHostileSystem = { isNPCKO: (id) => ko.includes(id), isNPCHostile: () => false };
    m._queueScriptedConversation = (conv) => { chats.push({ npcId: conv.npcId, label: conv.label, ...conv.params(), hiddenAtOpen: m.isHiddenByMapping(conv.npcId) }); conv.onStart?.(); };
    return { m, bm, chats, log, ko };
}

const walkChain = [
    { eventPattern: 'room_entered:vault', onceOnly: true, walkIn: { from: 'server_room' } },
    { eventPattern: 'npc_arrived:torres', onceOnly: true, delayMs: 0, walkOut: { to: 'server_room' } },
    { eventPattern: 'npc_left:torres', onceOnly: true, conversationMode: 'person-chat', targetKnot: 'start', disableClose: true, background: 'assets/backgrounds/hospital1.png' }
];

test('walkIn on room_entered, walkOut on npc_arrived, person-chat on npc_left with the NPC hidden', () => {
    const c = setup();
    c.m._setupEventMappings('torres', walkChain);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.deepEqual(c.log.map((l) => l[0] + ':' + l[1]), ['walkIn:torres', 'walkOut:torres']);
    assert.deepEqual(c.log[0][2], { from: 'server_room' });
    assert.deepEqual(c.log[1][2], { to: 'server_room' });
    assert.equal(c.chats.length, 1, 'one chat');
    assert.equal(c.chats[0].npcId, 'torres');
    assert.equal(c.chats[0].startKnot, 'start');
    assert.equal(c.chats[0].disableClose, true, 'the chat cannot be closed');
    assert.equal(c.chats[0].hiddenAtOpen, true, 'opened while the NPC is hidden outside');
    assert.equal(c.chats[0].label, 'npc_left:torres');
});

// The walk module installs a moment after the scene starts. A player who starts in the vault fires
// room_entered during bootstrap, before walkNPCIn exists: with no manager the walk was dropped (no
// Torres, no chat), with a manager but no walkNPCIn he was only shown (no npc_arrived, no chat).
for (const [label, manager] of [['no behaviour manager yet', false], ['manager without the walk module yet', true]]) {
    test(`room_entered before the walk module is installed (${label}) waits, then the whole chain runs`, async () => {
        const c = setup();
        const real = { walkNPCIn: c.bm.walkNPCIn, walkOut: c.bm.walkNPCOut };
        let ready;
        window.npcWalkReady = new Promise((r) => { ready = r; });
        if (manager) { delete c.bm.walkNPCIn; delete c.bm.walkNPCOut; } else { window.npcBehaviorManager = undefined; }
        c.m._setupEventMappings('torres', walkChain);
        window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
        assert.equal(c.log.length, 0, 'nothing walks yet');
        assert.equal(c.chats.length, 0);
        // the module installs, then the promise settles
        window.npcBehaviorManager = c.bm;
        c.bm.walkNPCIn = real.walkNPCIn;
        c.bm.walkNPCOut = real.walkOut;
        ready();
        await new Promise((r) => setTimeout(r, 10));
        assert.deepEqual(c.log.map((l) => l[0] + ':' + l[1]), ['walkIn:torres', 'walkOut:torres']);
        assert.equal(c.chats.length, 1, 'the forced chat opens');
        assert.equal(c.chats[0].label, 'npc_left:torres');
        delete window.npcWalkReady;
    });
}

test('the chain runs once: a second room_entered does nothing', () => {
    const c = setup();
    c.m._setupEventMappings('torres', walkChain);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.equal(c.log.length, 2);
    assert.equal(c.chats.length, 1);
});

test('npc_arrived and npc_left are matched by exact name: another NPC arriving does not trigger the chain', () => {
    const c = setup(['torres', 'owen']);
    c.m._setupEventMappings('torres', walkChain.slice(1));
    window.eventDispatcher.emit('npc_arrived:owen', { npcId: 'owen' });
    window.eventDispatcher.emit('npc_left:owen', { npcId: 'owen' });
    assert.equal(c.log.length, 0);
    assert.equal(c.chats.length, 0);
});

test('a knocked-out NPC opens no chat from npc_left, but its own KO event does', () => {
    const c = setup(['torres'], { ko: ['torres'] });
    c.m._setupEventMappings('torres', [
        walkChain[2],
        { eventPattern: 'npc_ko:torres', conversationMode: 'person-chat', targetKnot: 'post_ko_choice' }
    ]);
    window.eventDispatcher.emit('npc_left:torres', { npcId: 'torres' });
    assert.equal(c.chats.length, 0, 'KO skips the chat');
    window.eventDispatcher.emit('npc_ko:torres', { npcId: 'torres' });
    assert.equal(c.chats.length, 1, 'own KO scene still opens');
    assert.equal(c.chats[0].startKnot, 'post_ko_choice');
});

test('global_variable_changed carries a condition on value, data and globalVars', () => {
    const c = setup();
    c.m._setupEventMappings('torres', [
        { eventPattern: 'global_variable_changed:final_choice', condition: "value === 'turn' && globalVars.torres_called_in !== true", walkIn: { from: 'server_room' }, cooldown: 0 }
    ]);
    window.gameState.globalVariables.torres_called_in = true;
    window.eventDispatcher.emit('global_variable_changed:final_choice', { value: 'turn', name: 'final_choice' });
    assert.equal(c.log.length, 0, 'called in: no walk');
    window.gameState.globalVariables.torres_called_in = false;
    window.eventDispatcher.emit('global_variable_changed:final_choice', { value: 'arrest', name: 'final_choice' });
    assert.equal(c.log.length, 0, 'other value: no walk');
    window.eventDispatcher.emit('global_variable_changed:final_choice', { value: 'turn', name: 'final_choice' });
    assert.equal(c.log.length, 1);
});

test('a hidden NPC turned hostile emits npc_hostile_while_hidden, once, and not npc_hostile_state_changed', async () => {
    const c = setup();
    c.m.recordNpcVisibility('torres', false);
    const sys = await realHostileSystem('hidden-turn');
    window.npcHostileSystem = sys;
    const b = new NPCBehavior('torres', makeSprite(false), { hostile: { chaseSpeed: 75 } }, {}, {});
    c.bm.behaviors.set('torres', b);
    const seen = [];
    window.eventDispatcher.on('npc_hostile_while_hidden', (d) => seen.push(['hidden', d]));
    window.eventDispatcher.on('npc_hostile_state_changed', (d) => seen.push(['changed', d]));
    b.setState('hostile', true);
    assert.deepEqual(seen, [['hidden', { npcId: 'torres', isHostile: true }]]);
    assert.equal(sys.isNPCHostile('torres'), true);
    assert.equal(b._startHostileOnReveal, true, 'the reveal will announce it');
});

test('a mapping on npc_hostile_while_hidden with a condition walks the hostile NPC in; the reveal announces it once', async () => {
    const c = setup(['torres', 'owen']);
    c.m.recordNpcVisibility('torres', false);
    const sys = await realHostileSystem('hidden-walkin');
    window.npcHostileSystem = sys;
    const b = new NPCBehavior('torres', makeSprite(false), { hostile: { chaseSpeed: 75 } }, {}, {});
    c.bm.behaviors.set('torres', b);
    // the real reveal path, with the walk stub's visibility call
    const bmWalkIn = c.bm.walkNPCIn;
    c.bm.walkNPCIn = (id, opts) => { c.bm.setNPCVisible(id, true); return bmWalkIn(id, opts); };
    c.m._setupEventMappings('torres', [
        { eventPattern: 'npc_hostile_while_hidden', condition: "data.npcId === 'torres' && data.isHostile === true && globalVars.torres_called_in !== true", walkIn: { from: 'server_room' }, cooldown: 0 }
    ]);
    const announced = [];
    window.eventDispatcher.on('npc_hostile_state_changed', (d) => announced.push(d));
    b.setState('hostile', true);
    assert.deepEqual(c.log.map((l) => l[0]), ['walkIn'], 'the mapping brought him in');
    assert.equal(b.sprite.visible, true);
    assert.equal(announced.length, 1, 'announced once at the reveal');
    assert.equal(announced[0].npcId, 'torres');
    assert.equal(announced[0].isHostile, true);
    assert.equal(sys.isNPCHostile('torres'), true, 'still hostile after the reveal');
    assert.ok(!b._startHostileOnReveal);
});

test('the same mapping does not fire for another NPC turning hostile while hidden, or when called in', async () => {
    const c = setup(['torres', 'owen']);
    c.m.recordNpcVisibility('torres', false);
    c.m.recordNpcVisibility('owen', false);
    const sys = await realHostileSystem('hidden-other');
    window.npcHostileSystem = sys;
    const bo = new NPCBehavior('owen', makeSprite(false), { hostile: {} }, {}, {});
    c.bm.behaviors.set('owen', bo);
    c.m._setupEventMappings('torres', [
        { eventPattern: 'npc_hostile_while_hidden', condition: "data.npcId === 'torres' && data.isHostile === true && globalVars.torres_called_in !== true", walkIn: true, cooldown: 0 }
    ]);
    bo.setState('hostile', true);
    assert.equal(c.log.length, 0, 'owen is not torres');
    window.gameState.globalVariables.torres_called_in = true;
    const bt = new NPCBehavior('torres', makeSprite(false), { hostile: {} }, {}, {});
    c.bm.behaviors.set('torres', bt);
    bt.setState('hostile', true);
    assert.equal(c.log.length, 0, 'called in: no walk');
});

test('a visible NPC turned hostile is unchanged: npc_hostile_state_changed once, no while-hidden event', async () => {
    const c = setup();
    c.m.npcs.get('torres').isVisible = true;
    const sys = await realHostileSystem('visible-turn');
    window.npcHostileSystem = sys;
    const b = new NPCBehavior('torres', makeSprite(true), { hostile: {} }, {}, {});
    c.bm.behaviors.set('torres', b);
    const seen = [];
    window.eventDispatcher.on('npc_hostile_while_hidden', () => seen.push('hidden'));
    window.eventDispatcher.on('npc_hostile_state_changed', () => seen.push('changed'));
    b.setState('hostile', true);
    assert.deepEqual(seen, ['changed']);
});

// As the game does: the NPC carries its mappings, which the walk chain check reads
function arm(c, maps) { c.m.npcs.get('torres').eventMappings = maps; c.m._setupEventMappings('torres', maps); }

// A reload: what a sync would have saved, restored into a fresh manager (as core/game.js does)
function reload(c, opts = {}) {
    const saved = JSON.parse(JSON.stringify({ t: c.m.exportTriggeredEvents(), v: c.m.exportNpcVisibility() }));
    const n = setup(['torres'], opts);
    n.m.restoreTriggeredEvents(saved.t);
    n.m.restoreNpcVisibility(saved.v);
    arm(n, walkChain);
    return { n, saved };
}

test('reload mid-walk: the walk replays once on re-entry and one chat opens', () => {
    const c = setup(['torres'], { stopAt: 'walk' });
    arm(c, walkChain);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.deepEqual(c.log.map((l) => l[0]), ['walkIn']);
    const { n, saved } = reload(c);
    assert.deepEqual(saved.t, {}, 'no step of the chain is saved yet');
    assert.notEqual(saved.v.torres, true, 'he is not saved as already standing in the room');
    assert.equal(n.m.isHiddenByMapping('torres'), false);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.deepEqual(n.log.map((l) => l[0]), ['walkIn', 'walkOut']);
    assert.equal(n.chats.length, 1, 'one chat');
    assert.equal(n.chats[0].startKnot, 'start');
});

test('reload between arrival and the chat: the walk replays once and one chat opens', () => {
    const c = setup(['torres'], { stopAt: 'arrival' });
    arm(c, walkChain);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.deepEqual(c.log.map((l) => l[0]), ['walkIn', 'walkOut']);
    assert.equal(c.chats.length, 0);
    const { n, saved } = reload(c);
    assert.deepEqual(saved.t, {});
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.equal(n.chats.length, 1);
    assert.equal(n.chats[0].startKnot, 'start');
});

test('reload during the chat: the chain replays once (the ink resumes the scene) and no second chat opens', () => {
    const c = setup();
    arm(c, walkChain);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.equal(c.chats.length, 1, 'chat open, not yet closed');
    const { n, saved } = reload(c);
    assert.deepEqual(saved.t, {}, 'nothing saved while the chat is open');
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.equal(n.chats.length, 1, 'one chat after the reload');
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.equal(n.chats.length, 1, 'and still one on a second entry');
});

test('after the chat closes the whole chain is saved and a reload plays nothing', () => {
    const c = setup();
    arm(c, walkChain);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    window.eventDispatcher.emit('conversation_closed:torres', { npcId: 'torres' });
    const { n, saved } = reload(c);
    assert.deepEqual(Object.keys(saved.t).sort(), ['torres:npc_arrived:torres:1', 'torres:npc_left:torres:2', 'torres:room_entered:vault:0']);
    assert.equal(saved.v.torres, false);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.equal(n.log.length, 0);
    assert.equal(n.chats.length, 0);
});

test('a once-only walkIn with no chat after it is still saved at once', () => {
    const c = setup();
    arm(c, [walkChain[0]]);
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.deepEqual(Object.keys(c.m.exportTriggeredEvents()), ['torres:room_entered:vault:0']);
});

// R6 (live): the walk's reveal also goes to the server's per-room NPC state (RoomStateSync), and the
// lazy loader applies that on the next room load. A reload mid-walk then brought him back already
// visible, so walkNPCIn answered 'already': no walk, no chat. Real setNPCVisible, recorded sync calls.
test('a held walk chain sends no per-room isVisible to the server; it sends one when the chat closes', () => {
    const c = setup(['torres']);
    const calls = [];
    window.RoomStateSync = { updateNpcState: (room, id, st) => { calls.push([room, id, st]); return Promise.resolve(); } };
    const sprite = makeSprite(false);
    const real = Object.create(NPCBehaviorManager.prototype);
    real.behaviors = new Map([['torres', { sprite, config: { patrol: {} }, homeRoomId: 'vault' }]]);
    window.npcBehaviorManager = real;
    arm(c, walkChain);
    // the real walk reveals him with setNPCVisible once he starts walking in
    real.walkNPCIn = (id) => { real.setNPCVisible(id, true); window.eventDispatcher.emit(`npc_arrived:${id}`, { npcId: id }); return Promise.resolve('walked'); };
    real.walkNPCOut = (id) => { real.setNPCVisible(id, false); window.eventDispatcher.emit(`npc_left:${id}`, { npcId: id }); return Promise.resolve('walked'); };
    window.eventDispatcher.emit('room_entered:vault', { roomId: 'vault' });
    assert.equal(c.chats.length, 1, 'chat open, chain still held');
    assert.deepEqual(calls, [], 'nothing about his visibility reaches the server while the chain is held');
    window.eventDispatcher.emit('conversation_closed:torres', { npcId: 'torres' });
    assert.equal(calls.length, 1, 'one delta when the chat has closed');
    assert.deepEqual(calls[0], ['vault', 'torres', { isVisible: false }]);
    delete window.RoomStateSync;
});

test('a lone walkIn (no chat after it) still sends the per-room isVisible at once', () => {
    const c = setup(['torres']);
    const calls = [];
    window.RoomStateSync = { updateNpcState: (room, id, st) => { calls.push([room, id, st]); return Promise.resolve(); } };
    const real = Object.create(NPCBehaviorManager.prototype);
    real.behaviors = new Map([['torres', { sprite: makeSprite(false), config: { patrol: {} }, homeRoomId: 'vault' }]]);
    window.npcBehaviorManager = real;
    real.setNPCVisible('torres', true);
    assert.deepEqual(calls, [['vault', 'torres', { isVisible: true }]]);
    delete window.RoomStateSync;
});
