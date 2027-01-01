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

function setup({ reach = { ok: true, footholdId: 'wifi' }, reduced = false, tokens = 900, scene = null, ask = null, glance = null, more } = {}) {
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
    w.setInterval = (fn) => { s.tick = fn; return 1; };
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: reduced });
    w.gameAlert = (text, type, title, ms, options) => { s.lines.push(text); (s.types ||= []).push(type); (s.options ||= []).push(options); };
    w.soundManager = { play: (n) => s.sounds.push(n) };
    w.pcSessions = { has: (id) => s.session === id };
    w.__clearPendingTapUse = () => s.cleared++;
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens, more }),
        mythosReach: async (id) => { s.reached.push(id); return reach; },
        mythosOpen: async (o) => { s.opened.push(o); },
        ...(ask ? { mythosAsk: async (q) => { (s.asked ||= []).push(q); return ask(q); } } : {}),
        ...(glance ? { mythosGlance: (id) => { (s.glanced ||= []).push(id); return glance(id); } } : {})
    };
    const fx = {
        later: () => {},
        showCry: (scene, player, text) => { s.cries.push(text); return () => s.down++; },
        playSignal: async (scene, from, to, opts) => {
            s.signals.push(opts);
            s.from = from;
            if (s.hold) await s.hold;
            return !opts.abort();
        }
    };
    const cast = C.installMythosCast({ api, scene, w, doc: w.document, fx });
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

test('only what Mythos could work on glows: not out of reach, not taken; unknown still glows', () => {
    const state = { pc1: 'reach', 'ops-printer': 'none' };
    const t = setup({ glance: (id) => state[id] });
    t.cast.arm();
    assert.equal(t.pc.glows.length, 1);
    assert.equal(t.printer.glows.length, 0);
    // The views change (a link plugged in, a machine taken): the next tick follows them
    Object.assign(state, { pc1: 'taken', 'ops-printer': 'maybe' });
    t.s.tick();
    assert.equal(t.pc.glows.length, 0);
    assert.equal(t.printer.glows.length, 1);
    t.cast.disarm();
    assert.equal(t.pc.glows.length + t.printer.glows.length, 0);
});

test('a tap on a machine that does not glow still casts and says why', async () => {
    const t = setup({ glance: () => 'none', reach: { ok: false, reason: 'no_route' } });
    t.cast.arm();
    assert.equal(t.tap(t.pc), true);
    await flush();
    assert.deepEqual(t.s.lines, ["I can't find it on any network you've joined. If it's on your network map, start me from there."]);
});

test('no route to a network the player\'s view shows: the refusal names it', async () => {
    const t = setup({ reach: { ok: false, reason: 'no_route', network: 'Server network' } });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    assert.deepEqual(t.s.lines, ["I can't reach it. No route to Server network from your links: get onto it first."]);
    assert.deepEqual(t.s.opened, []);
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

test('no route: a device that names its machine says to get onto its network, one that names none does not', async () => {
    for (const [what, want] of [['printer', /^I can't reach it\. Get onto its network first\.$/], ['pc', /^I can't find it on any network you've joined\./]]) {
        const t = setup({ reach: { ok: false, reason: 'no_route' } });
        t.cast.arm();
        t.tap(t[what]);
        await flush();
        assert.equal(t.s.lines.length, 1);
        assert.match(t.s.lines[0], want);
    }
});

for (const [reason, want, tokens] of [
    ['no_route', "I can't find it on any network you've joined. If it's on your network map, start me from there."],
    ['no_tokens', 'Not enough Mythos tokens for this: 900 left, 1,200 needed. You can still attack it yourself.'],
    ['no_tokens', 'Out of Mythos tokens: 0 left, 1,200 needed. You can still attack it yourself.', 0]
]) {
    test(`${reason}${tokens === 0 ? ', none left' : ''}: a failing signal, the line, and no view`, async () => {
        const t = setup({ reach: { ok: false, reason, ...(reason === 'no_tokens' ? { left: tokens ?? 900, need: 1200 } : {}) }, tokens });
        t.cast.arm();
        t.tap(t.pc);
        await flush();
        assert.equal(t.s.signals[0].fail, true);
        assert.deepEqual(t.s.lines, [want]);
        assert.deepEqual(t.s.opened, []);
        assert.equal(t.cast.armed(), false);
    });
}

test('too few tokens in a mission with more to be had: the line says so', async () => {
    const t = setup({ reach: { ok: false, reason: 'no_tokens', left: 900, need: 1200 }, more: 'You can find or earn more tokens as you play.' });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    assert.match(t.s.lines[0], /attack it yourself\. You can find or earn more tokens as you play\.$/);
    assert.equal(t.s.options[0]?.whole, true, 'a phone shows the whole sentence');
});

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
        assert.deepEqual(t.s.lines, name === 'a dialogue' ? ['Not now: Mythos cannot be cast in the middle of this.'] : []);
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

// ---- arriving: the body has stepped, the sprite has not yet ----

// A scene whose sprites are copied from their bodies at 'postupdate', after the scene's update()
function frameScene() {
    let waiting = [];
    return {
        events: { once: (name, fn) => { if (name === 'postupdate') waiting.push(fn); } },
        input: { on() {}, off() {} },
        game: { canvas: { style: {} } },
        end() { const now = waiting; waiting = []; now.forEach(fn => fn()); }
    };
}
function arriving() {
    const scene = frameScene();
    const t = setup({ scene });
    t.w.player = { x: 100, y: 100, body: { center: { x: 121, y: 126 } } };
    t.cast.arm();
    t.tap(t.pc, { inReach: false });
    t.cast.takeArrival(t.pc);
    return { ...t, scene };
}

test('the sprite catching up 12 px after the arrival is not walking off; the signal leaves from there', async () => {
    const t = arriving();
    t.w.player.x += 12;
    t.scene.end();
    await flush();
    assert.equal(t.s.opened.length, 1);
    assert.deepEqual(t.s.from, { x: 112, y: 100 });
});

test('walking 20 px on after the arrival still cancels, silently', async () => {
    const t = arriving();
    t.w.player.x += 32;
    t.w.player.body.center.x += 20;
    t.scene.end();
    await flush();
    assert.deepEqual([t.s.opened, t.s.lines], [[], []]);
});

// ---- a cast dropped by something else says so ----

const NOT_NOW = 'Not now: Mythos cannot be cast in the middle of this.';

test('a screen opening during the walk puts Mythos away and says so, once', () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.pc, { inReach: false });
    t.w.MinigameFramework = { currentMinigame: {} };
    t.s.tick();
    assert.equal(t.cast.armed(), false);
    assert.deepEqual(t.s.lines, [NOT_NOW]);
});

test('a screen noticed by the tick during the signal: said once', async () => {
    const t = setup();
    let release;
    t.s.hold = new Promise((r) => { release = r; });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    t.w.MinigameFramework = { currentMinigame: {} };
    t.s.tick();
    release();
    await flush();
    assert.deepEqual([t.s.opened, t.s.lines], [[], [NOT_NOW]]);
});

test('the device gone by the arrival: says it cannot be reached', async () => {
    const t = setup();
    t.cast.arm();
    t.tap(t.pc, { inReach: false });
    t.pc.visible = false;
    t.cast.takeArrival(t.pc);
    await flush();
    assert.deepEqual(t.s.lines, ["I can't get to it from here."]);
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

test('a walk to cast that ends with no arrival still casts', async () => {
    const t = setup();
    t.cast.arm();
    assert.equal(t.tap(t.pc, { inReach: false }), true);
    for (let i = 0; i < 5; i++) t.s.tick();
    await flush();
    assert.deepEqual(t.s.reached, ['pc1']);
});

test('a hostile in the room: says someone is attacking you; the drop box: not on the network yet', async () => {
    const t = setup();
    t.w.roomHasActiveHostile = () => true;
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    t.mug.scenarioData.rogueDevice = true;
    t.tap(t.mug);
    assert.deepEqual(t.s.lines, [
        'Not now: someone is attacking you. Deal with them, then cast Mythos.',
        "I can't talk to it: it isn't on the network yet."
    ]);
    assert.deepEqual(t.s.reached, []);
});

test('casting at a machine already broken into says so and buys nothing', async () => {
    const t = setup({ reach: { ok: true, session: true } });
    const clicked = [];
    t.w.handleObjectInteraction = (o) => clicked.push(o);
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    await flush();
    assert.deepEqual(t.s.lines, ['Already in. Nothing spent.']);
    // The device opens over it: an info toast would be held until that closes, a warning is not
    assert.deepEqual(t.s.types, ['warning']);
    assert.deepEqual([clicked.length, t.s.opened.length], [1, 0]);
});

// ---- the price question ----

const PRICED = { ok: true, footholdId: 'wifi', price: { most: 1600, left: 6000 } };

test('a cast that costs tokens asks once; yes opens the view', async () => {
    const t = setup({ reach: PRICED, ask: () => true });
    t.printer.scenarioData.name = 'Raffle printer';
    t.cast.arm();
    t.tap(t.printer);
    await flush(); await flush();
    assert.deepEqual(t.s.asked, [{ machine: 'Raffle printer', price: { most: 1600, left: 6000 } }]);
    assert.deepEqual(t.s.opened, [{ hostId: 'ops-printer', footholdId: 'wifi', cap: 1600 }], 'the run is capped at the figure asked');
});

test('a no: nothing opens or is sent, Mythos mode is left, and a new tap is an ordinary one', async () => {
    const t = setup({ reach: PRICED, ask: () => false });
    t.cast.arm();
    t.tap(t.printer);
    await flush(); await flush();
    assert.equal(t.s.asked.length, 1);
    assert.deepEqual(t.s.opened, []);
    assert.equal(t.cast.armed(), false);
    assert.equal(t.cast.casting(), false);
    assert.equal(t.w.document.body.classList.contains(C.ARMED_CLASS), false);
    assert.equal(t.printer.glows.length, 0);
    assert.equal(t.tap(t.printer), false, 'disarmed: the tap goes on as today');
    assert.deepEqual(t.s.lines, []);
});

test('a cast that costs nothing (no price) asks nothing', async () => {
    const t = setup({ reach: { ok: true, footholdId: 'wifi', price: null }, ask: () => false });
    t.cast.arm();
    t.tap(t.printer);
    await flush(); await flush();
    assert.equal(t.s.asked, undefined);
    assert.equal(t.s.opened.length, 1);
});

test('a screen opening while the question is up: nothing opens', async () => {
    let answer;
    const t = setup({ reach: PRICED, ask: () => new Promise(r => { answer = r; }) });
    t.cast.arm();
    t.tap(t.printer);
    await flush(); await flush();
    t.w.MinigameFramework = { currentMinigame: {} };
    answer(true);
    await flush();
    assert.deepEqual(t.s.opened, []);
});

test('the network view\'s out-of-reach line names a network only when the map shows it, in the room\'s words', async () => {
    const { MYTHOS_LINES, noReachLine } = await import(new URL('../../public/break_escape/js/minigames/network-view/mythos.js', import.meta.url).href);
    const { MYTHOS_ROOM_LINES } = await import(new URL('../../public/break_escape/js/systems/mythos-cast.js', import.meta.url).href);
    assert.equal(MYTHOS_LINES.noReach, MYTHOS_ROOM_LINES.noRoute);
    assert.equal(MYTHOS_LINES.noReachNamed, MYTHOS_ROOM_LINES.noRouteNamed);
    assert.equal(noReachLine('Server network'), "I can't reach it. No route to Server network from your links: get onto it first.");
    for (const none of [null, undefined, '', '  ']) assert.equal(noReachLine(none), "I can't reach it. Get onto its network first.");
});

test('the player\'s own press that switches it off says so; a cast, a window or Escape does not', async () => {
    const t = setup();
    t.cast.toggle();
    assert.equal(t.cast.armed(), true);
    t.cast.toggle();
    assert.equal(t.cast.armed(), false);
    assert.deepEqual(t.s.lines, ['Mythos is off.']);
    // After a cast the press turns it back on, silently
    t.s.lines.length = 0;
    t.cast.toggle();
    t.tap(t.pc);
    await flush();
    assert.equal(t.cast.armed(), false);
    assert.ok(!t.s.lines.includes('Mythos is off.'));
    // Put away by itself (a window opens) or by disarm/Escape: nothing
    t.cast.toggle();
    t.s.lines.length = 0;
    t.w.MinigameFramework = { currentMinigame: {} };
    t.s.tick();
    assert.equal(t.cast.armed(), false);
    t.w.MinigameFramework = null;
    t.cast.arm();
    t.cast.disarm();
    assert.deepEqual(t.s.lines, []);
    // A press during a cast under way cancels it without the line
    const held = setup();
    held.s.hold = new Promise(() => {});
    held.cast.toggle();
    held.tap(held.pc);
    await flush();
    held.s.lines.length = 0;
    held.cast.toggle();
    assert.equal(held.cast.armed(), false);
    assert.deepEqual(held.s.lines, []);
});
