// systems/mythos-cast.js: outlines, the tap and E, walking into reach, the cast and every way it is
// cancelled with nothing spent. mythos-run.js (the console builder's) is a stub.
// Run with: node test/js/mythos-cast.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mythosTmp, thing } from './mythos-harness.mjs';

const { imp, root } = await mythosTmp();
const C = await imp('systems/mythos-cast.js');
const F = await imp('systems/mythos-cast-fx.js');

const flush = () => new Promise((r) => setTimeout(r, 0));

function setup({ reach = { ok: true, footholdId: 'wifi' }, reduced = false, tokens = 900 } = {}) {
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
    const w = dom.window;
    const s = { opened: [], reached: [], cries: [], signals: [], lines: [], sounds: [], down: 0, walks: [], hold: null, cleared: 0 };
    const pc = thing('pc1', { lockType: 'login' });
    const printer = thing('printer', { networkHost: 'ops-printer' });
    const mug = thing('mug');
    const hidden = thing('pc2', { lockType: 'login' }, { visible: false });
    const dead = thing('pc3', { lockType: 'login' }, { interactable: false });
    w.rooms = { office: { objects: { pc, printer, mug, hidden, dead } } };
    w.player = { x: 90, y: 100 };
    w.setInterval = () => 1;
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: reduced });
    w.gameAlert = (text) => s.lines.push(text);
    w.soundManager = { play: (n) => s.sounds.push(n) };
    w.pcSessions = { has: (id) => s.session === id };
    w.__clearPendingTapUse = () => s.cleared++;
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens }),
        mythosReach: async (id) => { s.reached.push(id); return reach; },
        mythosOpen: async (o) => { s.opened.push(o); }
    };
    const fx = {
        later: () => {},
        showCry: (scene, player, text) => { s.cries.push(text); return () => s.down++; },
        playSignal: async (scene, from, to, opts) => {
            s.signals.push(opts);
            if (s.hold) await s.hold;
            return !opts.abort();
        }
    };
    const cast = C.installMythosCast({ api, w, doc: w.document, fx });
    const tap = (obj, { inReach = true, people = false, onPixels } = {}) => cast.handleTap({
        objects: obj ? [obj] : [], people, onPixels, inReach: () => inReach, walk: (o) => { s.walks.push(o); return true; }
    });
    return { w, s, cast, tap, pc, printer, mug, hidden, dead };
}

// ---- outlines ----

test('armed: sign-in PCs and networkHost things are outlined; hidden and unclickable ones never', () => {
    const t = setup();
    t.cast.arm();
    assert.equal(t.pc.glows.length, 1);
    assert.equal(t.printer.glows.length, 1);
    assert.equal(t.mug.glows.length + t.hidden.glows.length + t.dead.glows.length, 0);
    t.cast.disarm();
    assert.equal(t.pc.glows.length + t.printer.glows.length, 0);
});

// ---- casting ----

test('a tap in reach: cry, sound, signal, then the view, and back to the hand', async () => {
    const t = setup();
    t.cast.arm();
    assert.equal(t.tap(t.pc), true);
    await flush();
    assert.deepEqual(t.s.cries, ['Mythos!']);
    assert.deepEqual(t.s.sounds, ['card_scan']);
    assert.equal(t.s.signals[0].fail, false);
    assert.deepEqual(t.s.opened, [{ hostId: 'pc1', footholdId: 'wifi' }]);
    assert.equal(t.cast.armed(), false);
    assert.equal(t.s.down, 1);
});

test('a device is reached by its networkHost id', async () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.printer);
    await flush();
    assert.deepEqual(t.s.reached, ['ops-printer']);
});

for (const [reason, want] of [
    ['no_route', "Mythos can't reach it. Get onto its network first."],
    ['no_tokens', 'Out of Mythos tokens. You can still attack it yourself.']
]) {
    test(`${reason}: a failing signal, the line, and no view`, async () => {
        const t = setup({ reach: { ok: false, reason } });
        t.cast.arm();
        t.tap(t.pc);
        await flush();
        assert.equal(t.s.signals[0].fail, true);
        assert.deepEqual(t.s.lines, [want]);
        assert.deepEqual(t.s.opened, []);
        assert.equal(t.cast.armed(), false);
    });
}

test('not a networked device: the line, no cry, still armed', () => {
    const t = setup();
    t.cast.arm();
    assert.equal(t.tap(t.mug), true);
    assert.equal(t.tap(null, { people: true }), true);
    assert.deepEqual(t.s.lines, Array(2).fill('Nothing there for Mythos to talk to.'));
    assert.deepEqual(t.s.cries, []);
    assert.equal(t.cast.armed(), true);
});

test('floor is left to walk; disarmed, every tap is left alone', () => {
    const t = setup();
    t.cast.arm();
    assert.equal(t.tap(null), false);
    t.cast.disarm();
    assert.equal(t.tap(t.pc), false);
});

test('a PC with the player\'s own session opens as an ordinary click would', () => {
    const t = setup();
    t.s.session = 'pc1';
    t.cast.arm();
    assert.equal(t.tap(t.pc), false);
    assert.equal(t.cast.armed(), false);
    assert.deepEqual(t.s.cries, []);
});

test('out of reach: walks, and the arrival casts once', async () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.pc, { inReach: false });
    assert.deepEqual(t.s.walks, [t.pc]);
    assert.deepEqual(t.s.cries, []);
    assert.equal(t.cast.takeArrival(t.mug), false);
    assert.equal(t.cast.takeArrival(t.pc), true);
    assert.equal(t.cast.takeArrival(t.pc), false);
    await flush();
    assert.equal(t.s.opened.length, 1);
});

test('E casts at the device in reach; a door is left to E; a mug gets the line', async () => {
    const t = setup();
    t.cast.arm();
    const none = { inReach: () => false };
    assert.equal(t.cast.interact({ kind: 'door' }, none), false);
    assert.equal(t.cast.interact({ kind: 'object', target: t.mug }, none), true);
    assert.equal(t.s.lines.length, 1);
    assert.equal(t.cast.interact({ kind: 'object', target: t.mug }, { inReach: (o) => o === t.printer }), true);
    await flush();
    assert.deepEqual(t.s.reached, ['ops-printer']);
});

// ---- edges ----

test('a double click casts once', async () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.pc);
    assert.equal(t.tap(t.pc), true);
    await flush();
    assert.equal(t.s.cries.length, 1);
    assert.equal(t.s.opened.length, 1);
});

const during = {
    'walking off': (t) => { t.w.player.x += 40; },
    'a dialogue': (t) => { t.w.MinigameFramework = { currentMinigame: {} }; },
    'a chase': (t) => { t.w.playerInCombat = () => true; },
    'a knock-out': (t) => { t.w.playerHealth = { isKO: () => true }; },
    'another mode': (t) => { t.cast.disarm(); },
    'Escape': (t) => { t.w.document.body.dispatchEvent(new t.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }
};
for (const [name, happen] of Object.entries(during)) {
    test(`${name} during the signal: nothing opens`, async () => {
        const t = setup();
        let release;
        t.s.hold = new Promise((r) => { release = r; });
        t.cast.arm();
        t.tap(t.pc);
        await flush();
        happen(t);
        release();
        await flush();
        assert.deepEqual(t.s.opened, []);
        assert.deepEqual(t.s.lines, []);
        assert.equal(t.s.down, 1);
        assert.equal(t.cast.casting(), false);
    });
}

for (const name of ['a dialogue', 'a chase', 'a knock-out']) {
    test(`${name} during the walk: the arrival does nothing`, async () => {
        const t = setup();
        t.cast.arm();
        t.tap(t.pc, { inReach: false });
        during[name](t);
        assert.equal(t.cast.takeArrival(t.pc), true);
        await flush();
        assert.deepEqual([t.s.cries, t.s.reached, t.s.opened], [[], [], []]);
    });
}

test('a new tap or Escape during the walk drops it; Escape stops the walk', () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.pc, { inReach: false });
    t.cast.newTap();
    assert.equal(t.cast.takeArrival(t.pc), false);
    t.tap(t.pc, { inReach: false });
    during.Escape(t);
    assert.equal(t.s.cleared, 1);
    assert.equal(t.cast.takeArrival(t.pc), false);
});

test('reduced motion: the signal is asked for still', async () => {
    const t = setup({ reduced: true });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    assert.equal(t.s.signals[0].still, true);
});

// ---- the signal ----

test('ring squares are whole 2 px steps, and a failing signal stops half way', () => {
    for (const p of F.ringPixels(10.7, 3.2, 11.3, 0.4)) assert.ok(p.x % 2 === 0 && p.y % 2 === 0);
    const far = (fail) => Math.max(...[0.3, 0.6, 0.8, 0.99].flatMap(t => F.signalRings({ x: 0, y: 0 }, { x: 200, y: 0 }, t, { fail }).map(r => r.x)));
    assert.ok(far(false) > 150);
    assert.ok(far(true) <= 100);
    assert.equal(F.stillRings({ x: 0, y: 0 }, { x: 10, y: 0 }).length, 3);
});

test('the whole cast is under 1.5 s, and a still signal never redraws', async () => {
    assert.ok(F.SIGNAL_MS <= 1500 && F.BUBBLE_MS <= 1500 && F.STILL_MS <= 1500);
    let draws = 0, clock = 0;
    const g = { clear: () => draws++, fillStyle() {}, fillRect() {}, setDepth() {}, destroy() {} };
    const ran = await F.playSignal({ add: { graphics: () => g } }, { x: 0, y: 0 }, { x: 50, y: 0 },
        { still: true, now: () => clock, later: (fn) => { clock += 100; queueMicrotask(fn); } });
    assert.equal(ran, true);
    assert.equal(draws, 1);
});

// ---- the game's side ----

test('the game hands taps, E and arrivals to Mythos', () => {
    const src = (p) => readFileSync(`${root}/${p}`, 'utf8');
    const game = src('core/game.js');
    assert.match(game, /window\.mythosCast\?\.newTap\(\)/);
    assert.match(game, /window\.mythosCast\.tapAt\(/);
    assert.match(game, /if \(window\.mythosCast\?\.takeArrival\?\.\(obj\)\) return;/);
    assert.match(src('systems/interactions.js'), /window\.mythosCast\?\.interact\?\.\(best/);
});

// ---- the tap as game.js hands it over ----

const at = (t, { objects = [], npcs = [], ...rest } = {}) => t.cast.tapAt({
    objects, npcs, inReach: () => true, walk: () => true, ...rest
});

test('tapAt: not armed takes nothing', () => {
    const t = setup();
    assert.equal(at(t, { objects: [t.pc] }), false);
});

test('tapAt: seats, swivel chairs and things that cannot be clicked go on as today', () => {
    const t = setup();
    t.cast.arm();
    const chair = thing('chair', {}, { isSwivelChair: true });
    const seat = thing('seat');
    const scenery = thing('poster', {}, { interactable: false });
    assert.equal(at(t, { objects: [chair, seat, scenery], isSeat: (o) => o === seat }), false);
    assert.deepEqual(t.s.lines, []);
});

test('tapAt: a calm person under the tap is answered; hostile, downed or off the figure is not', () => {
    const t = setup();
    t.cast.arm();
    t.w.npcHostileSystem = { isNPCKO: (id) => id === 'down', isNPCHostile: (id) => id === 'angry' };
    assert.equal(at(t, { npcs: [{ npcId: 'down' }, { npcId: 'angry' }] }), false);
    assert.equal(at(t, { npcs: [{ npcId: 'calm' }], onNpc: () => false }), false);
    assert.equal(at(t, { npcs: [{ npcId: 'calm' }] }), true);
    assert.equal(t.s.lines.length, 1);
});
