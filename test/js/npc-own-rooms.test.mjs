// Own rooms offstage (BRIEF_ENGINE2b decisions 2-5, HANDOVER_engine2 build plan 1): a guest of an
// `ownRoom` gate goes in without the room loading, its needs are served by timers, and it steps
// back out. Stub world: no Phaser, no needs system, instant tweens.
// Run with: bin/test-js test/js/npc-own-rooms.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    OwnRooms, normaliseServes, OWN_ROOM_APPROACH_MS, OWN_ROOM_SELF_OPEN_MS, OWN_ROOM_DOORWAY_PX,
    OWN_ROOM_FADE_MS, OWN_ROOM_FADE_GRACE_MS, OWN_ROOM_NPC_GAP_PX
} from '../../public/break_escape/js/systems/npc-own-rooms.js';

globalThis.window = globalThis.window || {};
const { NPCBehaviorManager } = await import('../../public/break_escape/js/systems/npc-behavior.js');
const { installNpcWalk } = await import('../../public/break_escape/js/systems/npc-walk.js');

function sprite(x, y) {
    return {
        x, y, alpha: 1, visible: true, body: { enable: true },
        setPosition(nx, ny) { this.x = nx; this.y = ny; },
        setAlpha(a) { this.alpha = a; },
        setVisible(v) { this.visible = v; }
    };
}

function world({ ownRoom = true, serves = [{ officeType: 'bed' }, { officeType: 'sink' }], gateOpen = true, npcs = ['ana'] } = {}) {
    const g = { key: 'k1', open: gateOpen, cx: 200, cy: 100, cfg: { ownRoom, openFor: npcs, serves } };
    const w = {
        nowMs: 0, clockMs: 0, rooms: {}, events: [], ko: new Set(), hostile: new Set(), chat: new Set(), mapped: new Set(),
        minigame: false, player: { x: 600, y: 600 }, opened: 0, unseated: [], g,
        sprites: Object.fromEntries(npcs.map((id, i) => [id, sprite(200 + i * 40, 160)])),
        levels: Object.fromEntries(npcs.map(id => [id, { rest: 20, thirst: 80 }])),
        jobs: Object.fromEntries(npcs.map(id => [id, 'rest']))
    };
    w.env = {
        now: () => w.nowMs,
        clock: () => w.clockMs,
        doorGates: () => ({
            groupAtPosition: () => g,
            open: (gg) => { if (gg.open) return false; gg.open = true; w.opened++; return true; }
        }),
        rooms: () => w.rooms,
        sprite: id => w.sprites[id] || null,
        player: () => w.player,
        isKO: id => w.ko.has(id),
        isHostile: id => w.hostile.has(id),
        inChat: id => w.chat.has(id),
        minigameOpen: () => w.minigame,
        hiddenByMapping: id => w.mapped.has(id),
        unseat: id => w.unseated.push(id),
        placeBody: (sp, x, y) => { sp.setPosition(x, y); sp.body.enable = true; },
        tween: (sp, props, ms, done) => { if ('x' in props) sp.x = props.x; if ('y' in props) sp.y = props.y; if ('alpha' in props) sp.alpha = props.alpha; done(); },
        jobNeed: id => w.jobs[id] || null,
        needLevels: id => ({ ...w.levels[id] }),
        urgentAt: () => 40,
        setNeeds: (id, set) => Object.assign(w.levels[id], set),
        emit: (name, data) => w.events.push([name, data]),
        otherNpcPositions: () => [],
        roomSpot: (roomId, types) => (types.includes('bed') ? { x: 900, y: 900 } : { x: 800, y: 800 })
    };
    w.sys = new OwnRooms(w.env);
    w.env = w.sys.env;   // later overrides reach the live env
    w.door = { roomId: 'bedroom', fromRoom: 'hall', x: 200, y: 96, gate: true, lockedRoom: true };
    w.names = () => w.events.map(e => e[0]);
    return w;
}

test('enter: hides the guest, settles offstage, serves only the needs it has', () => {
    const w = world();
    const h = w.sys.enterFor(w.door, 'ana');
    assert.equal(h.state, 'refused');
    assert.equal(h.why, 'offstage');
    const sp = w.sprites.ana;
    assert.equal(sp.body.enable, false);
    assert.equal(sp.visible, false);
    assert.deepEqual([sp.x, sp.y], [200, 160], 'hidden sprite parked back on the approach cell');
    assert.deepEqual(w.unseated, ['ana']);
    assert.ok(w.sys.isOffstage('ana'));
    assert.deepEqual(w.sys.occupants('bedroom'), ['ana']);
    assert.deepEqual(w.sys.where('ana'), { offstage: true, room: 'bedroom', phase: 'inside' });
    // thirst 80 is above urgentAt 40: only the bed is served
    assert.deepEqual(w.sys.state()[0].serves, ['rest']);
    assert.equal(w.sys.state()[0].untilClock, 30000);
    assert.deepEqual(w.events, [['npc_entered_own_room:ana', { npcId: 'ana', roomId: 'bedroom' }]]);
});

test('not an own-room gate, or the room is loaded: null, nothing happens', () => {
    const w = world({ ownRoom: false });
    assert.equal(w.sys.enterFor(w.door, 'ana'), null);
    const w2 = world();
    w2.rooms.bedroom = {};
    assert.equal(w2.sys.enterFor(w2.door, 'ana'), null);
    assert.equal(w.sprites.ana.body.enable, true);
    assert.equal(w2.events.length, 0);
});

for (const [why, set] of [
    ['ko', w => w.ko.add('ana')],
    ['hostile', w => w.hostile.add('ana')],
    ['chat', w => w.chat.add('ana')],
    ['blocked', w => { w.player = { x: 200 + OWN_ROOM_DOORWAY_PX - 4, y: 100 }; }]
]) {
    test(`refused '${why}': the guest stays out and visible`, () => {
        const w = world();
        set(w);
        const h = w.sys.enterFor(w.door, 'ana');
        assert.equal(h.state, 'refused');
        assert.equal(h.why, why);
        assert.equal(w.sprites.ana.body.enable, true);
        assert.equal(w.sprites.ana.visible, true);
        assert.equal(w.sys.isOffstage('ana'), false);
        assert.equal(w.events.length, 0);
    });
}

for (const gateOpen of [true, false]) {
    test(`a popup on the player's screen does not send the guest back (gate ${gateOpen ? 'open' : 'shut'})`, () => {
        const w = world({ gateOpen });
        w.minigame = true;
        const h = w.sys.enterFor(w.door, 'ana');
        w.nowMs = OWN_ROOM_SELF_OPEN_MS;
        w.sys.tick();
        assert.equal(h.why, 'offstage');
        assert.ok(w.sys.isOffstage('ana'));
    });
}

test('refusal during the approach (KO while waiting for the gate)', () => {
    const w = world({ gateOpen: false });
    const h = w.sys.enterFor(w.door, 'ana');
    assert.equal(h.state, 'pending');
    w.ko.add('ana');
    w.sys.tick();
    assert.equal(h.why, 'ko');
    assert.equal(w.sys.state().length, 0);
});

test('a shut gate is opened after a second; still shut at the cap: gate_shut', () => {
    const w = world({ gateOpen: false });
    const h = w.sys.enterFor(w.door, 'ana');
    w.nowMs = OWN_ROOM_SELF_OPEN_MS;
    w.sys.tick();
    assert.equal(w.opened, 1);
    assert.equal(h.why, 'offstage');

    const w2 = world({ gateOpen: false });
    w2.env.doorGates = () => ({ groupAtPosition: () => w2.g, open: () => false });
    const h2 = w2.sys.enterFor(w2.door, 'ana');
    w2.nowMs = OWN_ROOM_APPROACH_MS;
    w2.sys.tick();
    assert.equal(h2.why, 'gate_shut');
});

test('exit: waits for the clock and for room to come out (no cell beside here), then walks out restored', () => {
    const w = world();
    w.sys.enterFor(w.door, 'ana');
    w.g.open = false;
    w.clockMs = 29000;
    w.sys.tick();
    assert.ok(w.sys.isOffstage('ana'));
    w.clockMs = 30000;
    w.player = { x: 200, y: 150 };   // 10 px off the doorstep, and this world has no walkable cells beside it
    w.sys.tick();
    assert.ok(w.sys.isOffstage('ana'), 'held while the player is within 40 px of the doorstep');
    w.player = { x: 600, y: 600 };
    w.sys.tick();
    const sp = w.sprites.ana;
    assert.equal(w.g.open, true, 'the gate opens to let her out');
    assert.equal(sp.visible, true);
    assert.equal(sp.alpha, 1);
    assert.equal(sp.body.enable, true);
    assert.deepEqual([sp.x, sp.y], [200, 160]);
    assert.equal(w.levels.ana.rest, 100, 'rest 20 + 90, capped');
    assert.equal(w.levels.ana.thirst, 80, 'thirst not served');
    assert.deepEqual(w.events.at(-1), ['npc_left_own_room:ana', { npcId: 'ana', roomId: 'bedroom', how: 'walked' }]);
    assert.equal(w.sys.state().length, 0);
});

// A tween that takes time, and can be killed, as Phaser's does
function slowTweens(w) {
    const live = [];
    w.env.tween = (sp, props, ms, done) => live.push({ sp, props, ms, done, t: 0, from: { x: sp.x, y: sp.y, alpha: sp.alpha } });
    w.env.stopTween = sp => { for (let i = live.length - 1; i >= 0; i--) if (live[i].sp === sp) live.splice(i, 1); };
    return ms => {
        for (const tw of [...live]) {
            tw.t = Math.min(tw.ms, tw.t + ms);
            const f = tw.t / tw.ms;
            for (const k of Object.keys(tw.props)) tw.sp[k] = tw.from[k] + (tw.props[k] - tw.from[k]) * f;
            if (tw.t >= tw.ms) { live.splice(live.indexOf(tw), 1); tw.done(); }
        }
    };
}

// The real setNPCVisible and walkIn/walkOut, over the stub sprites
async function realManager(w) {
    const behaviors = new Map(Object.entries(w.sprites).map(([id, sp]) => [id, { sprite: sp, config: { patrol: {} } }]));
    const manager = { behaviors, scenarioRoomOf: () => null, setNPCVisible: NPCBehaviorManager.prototype.setNPCVisible };
    globalThis.window = { npcOwnRooms: w.sys };
    installNpcWalk(manager, { npcManager: () => null, rooms: () => ({}), emit: () => {} });
    return manager;
}

const whole = (sp, at, msg) => assert.deepEqual([sp.alpha, sp.visible, sp.body.enable, sp.x, sp.y], [1, true, true, ...at], msg);
const gone = (sp, msg) => assert.deepEqual([sp.visible, sp.body.enable], [false, false], msg);

for (const [stage, ms] of [['during the fade', 100], ['inside', OWN_ROOM_FADE_MS]]) {
    for (const [way, act, check] of [
        ['walkIn', m => m.walkNPCIn('ana'), sp => whole(sp, [200, 160])],
        ['walkOut', m => m.walkNPCOut('ana'), sp => gone(sp)],
        ['setNPCVisible(true)', m => m.setNPCVisible('ana', true), sp => whole(sp, [200, 160])],
        ['setNPCVisible(false)', m => m.setNPCVisible('ana', false), sp => gone(sp)],
        ['release', (m, w) => { w.sys.release('ana'); }, sp => whole(sp, [200, 160])],
        ['reset', (m, w) => { w.sys.reset(); }, sp => whole(sp, [200, 160])],
        ['room load', (m, w) => { w.rooms.bedroom = {}; w.sys.tick(); }, sp => whole(sp, [900, 900])]
    ]) {
        if (way === 'room load' && stage === 'during the fade') continue;
        test(`way out, ${way}, ${stage}: no fade left running, sprite whole or hidden, record gone`, async () => {
            const w = world();
            const advance = slowTweens(w);
            const manager = await realManager(w);
            try {
                w.sys.enterFor(w.door, 'ana');
                advance(ms);
                act(manager, w);
                advance(1000);
                check(w.sprites.ana);
                assert.equal(w.sys.state().length, 0);
                // a later reveal is never invisible
                manager.setNPCVisible('ana', true);
                assert.equal(w.sprites.ana.alpha, 1);
                assert.equal(w.sprites.ana.visible, true);
            } finally { globalThis.window = {}; }
        });
    }
}

// BRIEF_FIX4 C: the leaf swings before she steps, and the door shuts the moment she is through
function doorTimings(w) {
    w.settledAt = 0;
    w.shut = [];
    w.tweens = [];
    w.faced = [];
    w.env.face = (id, dx, dy) => w.faced.push([id, Math.sign(dx), Math.sign(dy)]);
    w.holds = [];
    w.env.holdOpen = (g, until) => w.holds.push([w.nowMs, until]);
    w.env.openSettledAt = () => (w.g.open ? w.settledAt : 0);
    w.env.shutBehind = (g, id) => { w.shut.push([id, w.nowMs, g.open]); g.open = false; };
    w.env.tween = (sp, props, ms, done, delay = 0) => w.tweens.push({ sp, props, ms, done, delay, at: w.nowMs });
    w.finish = () => { const tw = w.tweens.shift(); Object.assign(tw.sp, tw.props); tw.done(); return tw; };
}

test('in: no step until the open animation has finished; shut at once when she is through', () => {
    const w = world({ gateOpen: false });
    doorTimings(w);
    const dg = w.env.doorGates;
    w.env.doorGates = () => ({ ...dg(), open: (gg, now) => { gg.open = true; w.settledAt = now + 625; return true; } });
    w.nowMs = 1000;
    w.sys.enterFor(w.door, 'ana');
    w.nowMs = 1000 + OWN_ROOM_SELF_OPEN_MS;
    w.sys.tick();
    assert.equal(w.g.open, true, 'opened for her');
    assert.equal(w.tweens.length, 0, 'not the same tick it opens');
    w.nowMs += 300;
    w.sys.tick();
    assert.equal(w.tweens.length, 0, 'no step while the leaf is still swinging');
    assert.ok(w.holds.length && w.holds.at(-1)[1] >= w.settledAt + OWN_ROOM_FADE_MS,
        'the gate is held open through the swing and the step (her cell may be outside its radius)');
    assert.equal(w.sprites.ana.visible, true);
    w.nowMs += 625;
    w.sys.tick();
    assert.equal(w.tweens.length, 1, 'steps once it shows open');
    assert.deepEqual([w.tweens[0].props.x, w.tweens[0].props.y, w.tweens[0].props.alpha], [200, 100, 0]);
    assert.equal(w.shut.length, 0, 'not shut on her mid step');
    w.nowMs += OWN_ROOM_FADE_MS;
    w.finish();
    assert.deepEqual(w.shut, [['ana', w.nowMs, true]], 'shut the moment she is gone, not holdMs later');
    assert.equal(w.sprites.ana.visible, false);
});

test('out: visible at alpha 0 in the doorway, the step delayed until the leaf has swung; shut behind her', () => {
    const w = world();
    doorTimings(w);
    w.sys.enterFor(w.door, 'ana');
    w.finish();
    w.shut.length = 0;
    w.g.open = false;
    w.nowMs = 50000;
    w.clockMs = 30000;
    const dg = w.env.doorGates;
    w.env.doorGates = () => ({ ...dg(), open: (gg, now) => { gg.open = true; w.settledAt = now + 500; return true; } });
    w.sys.tick();
    const sp = w.sprites.ana;
    assert.equal(w.g.open, true);
    assert.deepEqual([sp.visible, sp.alpha, sp.x, sp.y], [true, 0, 200, 100], 'waits unseen in the doorway');
    assert.equal(w.tweens.length, 1);
    assert.equal(w.tweens[0].delay, 500, 'the step starts once the leaf has swung');
    assert.ok(w.holds.at(-1)[1] >= w.nowMs + 500 + OWN_ROOM_FADE_MS, 'held open through the delayed step');
    // the watchdog counts from the tween's start, not from the gate opening
    w.nowMs += 500 + OWN_ROOM_FADE_MS + OWN_ROOM_FADE_GRACE_MS - 1;
    w.sys.tick();
    assert.equal(w.sys.where('ana')?.phase, 'exiting', 'not let go by the watchdog during the delay');
    w.finish();
    assert.deepEqual([sp.visible, sp.alpha, sp.x, sp.y], [true, 1, 200, 160]);
    assert.equal(w.shut.length, 1, 'shut behind her once out');
    assert.equal(w.shut[0][0], 'ana');
    assert.equal(w.g.open, false);
    assert.deepEqual(w.faced, [['ana', 0, -1], ['ana', 0, 1]], 'faces the doorway going in, the hall coming out');
});

test('way out, own exit: the fade takes time and ends whole', () => {
    const w = world();
    const advance = slowTweens(w);
    w.sys.enterFor(w.door, 'ana');
    advance(OWN_ROOM_FADE_MS);
    gone(w.sprites.ana);
    w.clockMs = 30000;
    w.sys.tick();
    advance(100);
    assert.ok(w.sprites.ana.alpha < 1);
    advance(OWN_ROOM_FADE_MS);
    whole(w.sprites.ana, [200, 160]);
    assert.equal(w.sys.state().length, 0);
});

test("watchdog: an 'entering' fade that never ends is let go through the same way out", () => {
    const w = world();
    w.env.tween = () => {};
    w.sys.enterFor(w.door, 'ana');
    w.sprites.ana.alpha = 0.4;
    w.nowMs = OWN_ROOM_FADE_MS + OWN_ROOM_FADE_GRACE_MS - 1;
    w.sys.tick();
    assert.ok(w.sys.isOffstage('ana'));
    w.nowMs += 1;
    w.sys.tick();
    whole(w.sprites.ana, [200, 160]);
    assert.equal(w.sys.state().length, 0);
});

test('two guests in a room when it loads stand on different free cells', () => {
    const w = world({ npcs: ['ana', 'ben'] });
    w.env.otherNpcPositions = id => Object.entries(w.sprites).filter(([k, s]) => k !== id && s.visible).map(([, s]) => ({ x: s.x, y: s.y }));
    w.env.roomSpot = () => ({ x: 800, y: 800 });   // the served spot and the middle are the same cell
    w.env.cellAt = (x, y) => ({ x, y });
    w.sys.enterFor(w.door, 'ana');
    w.sys.enterFor(w.door, 'ben');
    w.rooms.bedroom = {};
    w.sys.tick();
    const { ana, ben } = w.sprites;
    assert.ok(Math.hypot(ana.x - ben.x, ana.y - ben.y) >= OWN_ROOM_NPC_GAP_PX);
});

test('room opened while inside: shown by the served object, partial restore', () => {
    const w = world();
    w.sys.enterFor(w.door, 'ana');
    w.clockMs = 15000;
    w.rooms.bedroom = {};
    w.sys.tick();
    const sp = w.sprites.ana;
    assert.deepEqual([sp.x, sp.y], [900, 900]);
    assert.equal(sp.visible, true);
    assert.equal(sp.body.enable, true);
    assert.equal(w.levels.ana.rest, 65, 'half the stay: 20 + 45');
    assert.equal(w.events.at(-1)[1].how, 'room_opened');
    assert.equal(w.sys.state().length, 0);
});

test('two guests share the room; the second waits while the first is mid exit', () => {
    const w = world({ npcs: ['ana', 'ben'] });
    w.sys.enterFor(w.door, 'ana');
    w.sys.enterFor(w.door, 'ben');
    assert.deepEqual(w.sys.occupants('bedroom'), ['ana', 'ben']);
    // a slow tween: ana stays mid exit until finished by hand
    let finish = null;
    w.env.tween = (sp, props, ms, done) => { finish = () => { Object.assign(sp, { x: props.x, y: props.y, alpha: props.alpha }); done(); }; };
    w.clockMs = 30000;
    w.sys.tick();
    assert.equal(w.sys.state().find(r => r.id === 'ana').phase, 'exiting');
    assert.equal(w.sys.state().find(r => r.id === 'ben').phase, 'inside', 'ben waits his turn');
    finish();
    assert.equal(w.sprites.ana.body.enable, true);
    w.sys.tick();
    finish();
    assert.equal(w.sprites.ben.body.enable, true);
    assert.equal(w.names().filter(n => n.startsWith('npc_left')).length, 2);
});

test('a guest shown by someone else is dropped (how shown); a mapping hide drops silently', () => {
    const w = world({ npcs: ['ana', 'ben'] });
    w.sys.enterFor(w.door, 'ana');
    w.sys.enterFor(w.door, 'ben');
    w.sprites.ana.visible = true;
    w.mapped.add('ben');
    w.sys.tick();
    assert.equal(w.sys.state().length, 0);
    assert.deepEqual(w.events.filter(e => e[0].startsWith('npc_left')), [['npc_left_own_room:ana', { npcId: 'ana', roomId: 'bedroom', how: 'shown' }]]);
    assert.equal(w.sprites.ben.visible, false);
});

test('a second enter for the same guest is refused busy', () => {
    const w = world();
    w.sys.enterFor(w.door, 'ana');
    assert.equal(w.sys.enterFor(w.door, 'ana').why, 'busy');
});

test('normaliseServes: presets, explicit needs, junk dropped', () => {
    assert.deepEqual(normaliseServes(['bed', { need: 'hunger', seconds: 5, restores: 30 }, { officeType: 'nope' }, 7, null]), [
        { need: 'rest', restores: 90, seconds: 30, officeType: 'bed' },
        { need: 'hunger', restores: 30, seconds: 5, officeType: null }
    ]);
});

// ---- Fail closed: an ownRoom door never reaches the server unlock (NPCGameBridge.unlockDoor) ----------
globalThis.window = globalThis.window || {};
const { createEngineWorld } = await import('../../public/break_escape/js/systems/npc-needs.js');

function liveWin({ ownRooms = 'real', rooms = {}, npcs = ['ana'] } = {}) {
    const calls = [];
    const g = { key: 'k1', open: true, cx: 200, cy: 100, cfg: { ownRoom: true, openFor: npcs, serves: ['bed'] } };
    const win = {
        rooms,
        gameScenario: { rooms: { bedroom: { locked: true } } },
        doorGates: { groupAtPosition: () => g, open: () => true },
        NPCGameBridge: { unlockDoor: (...a) => { calls.push(a); return Promise.resolve({ success: true }); } },
        loadRoom: async () => { calls.push(['loadRoom']); },
        pathfindingManager: { gridSeq: 1 }
    };
    if (ownRooms === 'real') {
        const sprites = Object.fromEntries(npcs.map((id, i) => [id, sprite(200 + i * 40, 160)]));
        win.npcOwnRooms = new OwnRooms({
            now: () => 0, clock: () => 0, doorGates: () => win.doorGates, rooms: () => win.rooms, sprite: id => sprites[id],
            player: () => ({ x: 900, y: 900 }), isKO: () => false, isHostile: () => false, inChat: () => false, minigameOpen: () => false,
            hiddenByMapping: () => false, unseat() {}, placeBody() {}, tween: (sp, p, ms, done) => done(), jobNeed: () => 'rest',
            needLevels: () => ({ rest: 10 }), urgentAt: () => 40, setNeeds() {}, emit() {}, otherNpcPositions: () => [], roomSpot: () => null
        });
    } else if (ownRooms === 'refusing') {
        win.npcOwnRooms = { enterFor: () => null };
    }
    return { win, calls };
}

async function unlock(win, id, door = { roomId: 'bedroom', fromRoom: 'hall', x: 200, y: 96, gate: true, lockedRoom: true, ownRoom: true }) {
    globalThis.window = win;
    try {
        const h = createEngineWorld().unlockRoomForNpc(door, id);
        await new Promise(r => setTimeout(r, 20));
        return h;
    } finally { globalThis.window = {}; }
}

test('fail closed: own-rooms module missing -> refused, no server unlock', async () => {
    const { win, calls } = liveWin({ ownRooms: 'missing' });
    const h = await unlock(win, 'ana');
    assert.equal(h.state, 'refused');
    assert.equal(h.why, 'own_room_unavailable');
    assert.deepEqual(calls, []);
});

test('fail closed: enterFor refusing (null) -> refused, no server unlock, even without door.ownRoom', async () => {
    const { win, calls } = liveWin({ ownRooms: 'refusing' });
    const h = await unlock(win, 'ana', { roomId: 'bedroom', fromRoom: 'hall', x: 200, y: 96, gate: true, lockedRoom: true });
    assert.equal(h.state, 'refused');
    assert.deepEqual(calls, []);
});

test('fail closed: room already loaded -> already_open, no server unlock', async () => {
    const { win, calls } = liveWin({ rooms: { bedroom: {} } });
    const h = await unlock(win, 'ana');
    assert.equal(h.state, 'opened');
    assert.equal(h.why, 'already_open');
    assert.deepEqual(calls, []);
});

test('fail closed: two guests at once both go offstage, no server unlock', async () => {
    const { win, calls } = liveWin({ npcs: ['ana', 'ben'] });
    const a = await unlock(win, 'ana');
    const b = await unlock(win, 'ben');
    const again = await unlock(win, 'ana');
    assert.deepEqual([a.why, b.why, again.why], ['offstage', 'offstage', 'busy']);
    assert.deepEqual(win.npcOwnRooms.occupants('bedroom'), ['ana', 'ben']);
    assert.deepEqual(calls, []);
});

test('control: a plain gated locked room still goes to the server (own-room hook does not swallow it)', async () => {
    const { win, calls } = liveWin({ ownRooms: 'missing' });
    win.doorGates.groupAtPosition = () => ({ cfg: { openFor: ['ana'], playerMayPassIf: 'x' } });
    await unlock(win, 'ana', { roomId: 'bedroom', fromRoom: 'hall', x: 200, y: 96, gate: true, lockedRoom: true });
    assert.equal(calls[0]?.[0], 'bedroom');
});

test('BRIEF_FIX3 3: back out at the same height: the body centre goes back where it was, not onto the sprite position', async () => {
    const { OwnRooms } = await import('../../public/break_escape/js/systems/npc-own-rooms.js');
    const sp = {
        x: 100, y: 100, alpha: 1, visible: true,
        body: { enable: true, center: { x: 100, y: 127 } },
        setPosition(x, y) { this.x = x; this.y = y; this.body.center = { x, y: y + 27 }; },
        setAlpha(a) { this.alpha = a; }, setVisible(v) { this.visible = v; }
    };
    const placed = [];
    const gate = { open: true, cx: 72, cy: 80, cfg: { ownRoom: true, serves: ['bed'] } };
    let clock = 0;
    const sys = new OwnRooms({
        now: () => 0, clock: () => clock, doorGates: () => ({ groupAtPosition: () => gate, open() {} }), rooms: () => ({}),
        sprite: () => sp, player: () => null, isKO: () => false, isHostile: () => false, inChat: () => false,
        minigameOpen: () => false, hiddenByMapping: () => false, unseat() {},
        placeBody: (s, x, y) => { placed.push([x, y]); s.setPosition(x, y - 27); s.body.enable = true; },
        tween: (s, p, ms, done) => { if ('x' in p) s.setPosition(p.x, p.y); if ('alpha' in p) s.setAlpha(p.alpha); done(); },
        stopTween() {}, jobNeed: () => 'rest', needLevels: () => ({ rest: 10 }), urgentAt: () => 40, setNeeds() {}, emit() {},
        otherNpcPositions: () => [], roomSpot: () => null, cellAt: () => null
    });
    for (let trip = 0; trip < 3; trip++) {
        const h = sys.enterFor({ x: 16, y: 80, roomId: 'amira_room' }, 'amira');
        assert.equal(h.why, 'offstage');
        clock += 10 * 60 * 1000;
        sys.tick();
        assert.equal(sys.records.size, 0, 'came out');
    }
    assert.deepEqual([sp.x, sp.y, sp.body.center.y], [100, 100, 127], 'same spot after three trips');
    assert.ok(placed.every(([, y]) => y === 127), 'body placed at its own centre each time');
});
