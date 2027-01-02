// systems/mythos-cast.js, Mythos at a person: the role's outlines, a tap on the other kind, the walk and
// the re-check on arrival, the free refusals, too few tokens, E, a double tap, and people off left as
// today. The api (mythos-run.js) is a stub; mythos-cast.js is the standalone copy with its fx only.
// Run with: node test/js/mythos-cast-people.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { mythosTmp, thing } from './mythos-harness.mjs';

const { imp, root } = await mythosTmp();
const C = await imp('systems/mythos-cast.js');

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };

const LINES = {
    onlyPeople: 'Your Mythos only works on people. You can still hack it yourself.',
    onlyMachines: 'Your Mythos only hacks machines. You can still write to them yourself.',
    onlyMachinesTalk: 'Your Mythos only hacks machines. You can still talk to them yourself.',
    notPerson: 'Nothing there for Mythos to work on.'
};

// A room NPC's sprite, as the game's look to mythos-cast.js
function person(npcId, extra = {}) {
    const p = thing(`npc_${npcId}`, {}, { _isNPC: true, npcId, ...extra });
    delete p.scenarioData;
    return p;
}

/**
 * uses: undefined leaves the people api out (today's api); null is people off; else the role's uses.
 * glance: npcId -> null | { mail }.
 */
function setup({ uses, glance = (id) => ({ ruth: { mail: true }, ann: { mail: false } })[id] || null, reach = null, ask = null, inReach = () => true } = {}) {
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
    const w = dom.window;
    const s = { lines: [], options: [], reached: [], personReached: [], opened: [], ran: [], asked: [], walks: [], personWalks: [], cries: [], blinks: 0 };
    const pc = thing('pc1', { lockType: 'login' });
    const ruth = person('ruth');
    const ann = person('ann');
    const guard = person('guard');
    const angry = person('angry');
    const down = person('down');
    w.rooms = { office: { objects: { pc }, npcSprites: [ruth, ann, guard, angry, down] } };
    w.player = { x: 90, y: 100 };
    w.setInterval = (fn) => { s.tick = fn; return 1; };
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: false });
    w.gameAlert = (text, type, title, ms, options) => { s.lines.push(text); s.options.push(options); };
    w.healthUI = { blinkTokens: () => s.blinks++ };
    w.pcSessions = { has: () => false };
    w.__clearPendingTapUse = () => {};
    w.npcHostileSystem = { isNPCKO: (id) => id === 'down', isNPCHostile: (id) => id === 'angry' || s.hostile === id };
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens: 900 }),
        mythosReach: async (id) => { s.reached.push(id); return { ok: true, footholdId: 'wifi' }; },
        mythosOpen: async (o) => { s.opened.push(o); }
    };
    if (uses !== undefined) {
        Object.assign(api, {
            mythosUses: () => uses,
            mythosPersonGlance: (id) => glance(id),
            mythosPersonLine: (key) => LINES[key] || key,
            mythosPersonReach: async (id) => { s.personReached.push(id); return reach ? reach(id) : { ok: true, run: { npcId: id } }; },
            mythosPersonAsk: async (r) => { s.asked.push(r); return ask ? ask(r) : true; },
            mythosPersonOpen: async (run) => { s.ran.push(run); }
        });
    }
    const fx = {
        later: () => {},
        showCry: (scene, player, text) => { s.cries.push(text); return () => {}; },
        playSignal: async (scene, from, to, opts) => { if (s.hold) await s.hold; return !opts.abort(); }
    };
    const cast = C.installMythosCast({ api, w, doc: w.document, fx });
    const reachFn = { fn: inReach };
    const tapOn = (hit) => cast.tapAt({
        objects: hit && !hit._isNPC ? [hit] : [],
        npcs: hit && hit._isNPC ? [hit] : [],
        inReach: () => reachFn.fn(hit),
        walk: (o) => { s.walks.push(o); return true; },
        walkToPerson: (n) => { s.personWalks.push(n.npcId); return true; },
        personInReach: (n) => reachFn.fn(n)
    });
    return { w, s, cast, pc, ruth, ann, guard, angry, down, tapOn, reachFn };
}

const glowing = (t) => ['pc', 'ruth', 'ann', 'guard', 'angry', 'down'].filter(k => t[k].glows.length);

// ---- people off is today's ----

test('people off: the same lines, walks and outlines as an api with no people calls at all', async () => {
    const runs = [];
    for (const uses of [undefined, null]) {
        const t = setup({ uses });
        t.cast.arm();
        const out = [glowing(t).join()];
        out.push(t.tapOn(t.ruth), t.tapOn(t.angry));
        out.push(t.cast.interact({ kind: 'npc', target: t.ruth }, { inReach: () => true }));
        t.tapOn(t.pc);
        await flush();
        runs.push({ out, lines: t.s.lines, reached: t.s.reached, personReached: t.s.personReached, personWalks: t.s.personWalks });
    }
    assert.deepEqual(runs[0], runs[1]);
    assert.deepEqual(runs[0].out, ['pc', true, false, true]);
    // E with a machine in reach casts at the machine, as today; the later tap comes while it runs
    assert.deepEqual(runs[0].lines, ['Nothing there for Mythos to talk to.']);
    assert.deepEqual(runs[0].reached, ['pc1']);
});

// ---- outlines by role ----

test('outlines: machines only, people only, both; only calm people with a feed glow', () => {
    const cases = [[['machines'], 'pc'], [['people'], 'ruth,ann'], [['machines', 'people'], 'pc,ruth,ann']];
    for (const [uses, want] of cases) {
        const t = setup({ uses });
        t.cast.arm();
        assert.equal(glowing(t).join(), want, uses.join());
        t.cast.disarm();
        assert.equal(glowing(t).join(), '');
    }
});

test('a person who turns hostile stops glowing on the next tick', () => {
    const t = setup({ uses: ['people'] });
    t.cast.arm();
    t.s.hostile = 'ruth';
    t.s.tick();
    assert.equal(glowing(t).join(), 'ann');
});

// ---- a tap on the other kind spends nothing ----

test('a people-only role tapping a machine: the line, nothing reached or walked, still armed', async () => {
    const t = setup({ uses: ['people'] });
    t.cast.arm();
    assert.equal(t.tapOn(t.pc), true);
    await flush();
    assert.deepEqual(t.s.lines, [LINES.onlyPeople]);
    assert.deepEqual([t.s.reached, t.s.walks, t.s.cries], [[], [], []]);
    assert.equal(t.cast.armed(), true);
});

test('a machines-only role tapping a person: write to them with a mail contact, talk to them without', async () => {
    const t = setup({ uses: ['machines'] });
    t.cast.arm();
    t.tapOn(t.ruth);
    t.tapOn(t.ann);
    t.tapOn(t.guard);
    await flush();
    assert.deepEqual(t.s.lines, [LINES.onlyMachines, LINES.onlyMachinesTalk, LINES.onlyMachinesTalk]);
    assert.deepEqual([t.s.personReached, t.s.personWalks, t.s.cries], [[], [], []]);
});

test('a person with no feed: the line, nothing spent', async () => {
    const t = setup({ uses: ['people'] });
    t.cast.arm();
    assert.equal(t.tapOn(t.guard), true);
    await flush();
    assert.deepEqual(t.s.lines, [LINES.notPerson]);
    assert.deepEqual(t.s.personReached, []);
});

// ---- hostile and knocked out keep today's tap ----

test('hostile and knocked-out people keep today\'s tap and E', () => {
    const runs = [];
    for (const uses of [undefined, ['people']]) {
        const t = setup({ uses });
        t.cast.arm();
        const out = [t.tapOn(t.angry), t.tapOn(t.down)];
        for (const who of [t.angry, t.down]) out.push(t.cast.interact({ kind: 'npc', target: who }, { inReach: () => false, personInReach: () => true }));
        runs.push({ out, lines: t.s.lines, personReached: t.s.personReached, personWalks: t.s.personWalks });
    }
    assert.deepEqual(runs[1], runs[0]);
    assert.deepEqual(runs[0].out, [false, false, true, true]);
});

// ---- in reach, walk and arrive ----

test('in reach: cry, reach, ask, run, and back to the hand', async () => {
    const t = setup({ uses: ['people'] });
    t.cast.arm();
    t.tapOn(t.ruth);
    await flush();
    assert.deepEqual(t.s.cries, ['Mythos!']);
    assert.deepEqual(t.s.personReached, ['ruth']);
    assert.equal(t.s.asked.length, 1);
    assert.deepEqual(t.s.ran, [{ npcId: 'ruth' }]);
    assert.equal(t.cast.armed(), false);
});

test('out of reach: walks to them, and the arrival casts once', async () => {
    const t = setup({ uses: ['people'] });
    t.reachFn.fn = () => false;
    t.cast.arm();
    t.tapOn(t.ruth);
    assert.deepEqual(t.s.personWalks, ['ruth']);
    assert.deepEqual(t.s.personReached, []);
    t.reachFn.fn = () => true;
    assert.equal(t.cast.takeArrival(t.ruth), true);
    assert.equal(t.cast.takeArrival(t.ruth), false);
    await flush();
    assert.deepEqual(t.s.personReached, ['ruth']);
    assert.equal(t.s.ran.length, 1);
});

test('they moved on the way: walked to once more, then cannot be reached', async () => {
    const t = setup({ uses: ['people'] });
    t.reachFn.fn = () => false;
    t.cast.arm();
    t.tapOn(t.ruth);
    assert.equal(t.cast.takeArrival(t.ruth), true);
    await flush();
    assert.deepEqual(t.s.personWalks, ['ruth', 'ruth']);
    assert.equal(t.cast.takeArrival(t.ruth), true);
    await flush();
    assert.deepEqual(t.s.personWalks, ['ruth', 'ruth']);
    assert.deepEqual(t.s.lines, ["I can't get to it from here."]);
    assert.deepEqual(t.s.personReached, []);
});

test('a walk that ends with no arrival re-checks them from where the player stands', async () => {
    const t = setup({ uses: ['people'] });
    t.reachFn.fn = () => false;
    t.cast.arm();
    t.tapOn(t.ruth);
    t.reachFn.fn = () => true;
    for (let i = 0; i < 5; i++) t.s.tick();
    await flush();
    assert.deepEqual(t.s.personReached, ['ruth']);
});

test('turned hostile on the way: the arrival says and spends nothing', async () => {
    const t = setup({ uses: ['people'] });
    t.reachFn.fn = () => false;
    t.cast.arm();
    t.tapOn(t.ruth);
    t.s.hostile = 'ruth';
    t.reachFn.fn = () => true;
    t.cast.takeArrival(t.ruth);
    await flush();
    assert.deepEqual([t.s.personReached, t.s.lines, t.s.cries], [[], [], []]);
});

// ---- refusals, tokens and the question ----

test('each free refusal is said as the api words it; no question, no run', async () => {
    for (const reason of ['nothing_new', 'locked_out', 'no_computer']) {
        const t = setup({ uses: ['people'], reach: () => ({ ok: false, reason, text: `refused: ${reason}` }) });
        t.cast.arm();
        t.tapOn(t.ruth);
        await flush();
        assert.deepEqual(t.s.lines, [`refused: ${reason}`]);
        assert.deepEqual([t.s.asked, t.s.ran], [[], []]);
        assert.equal(t.s.options[0], undefined);
    }
});

test('a free answer that ends in "Nothing sent" is never cut on a phone', async () => {
    for (const reason of ['needs_more', 'given_up']) {
        const t = setup({ uses: ['people'], reach: () => ({ ok: false, reason, text: 'A long answer. Nothing sent.' }) });
        t.cast.arm();
        t.tapOn(t.ruth);
        await flush();
        assert.deepEqual(t.s.options, [{ whole: true }], reason);
    }
});

test('too few tokens: the whole line, the bar blinks, nothing asked', async () => {
    const t = setup({ uses: ['people'], reach: () => ({ ok: false, reason: 'no_tokens', text: 'Not enough.' }) });
    t.cast.arm();
    t.tapOn(t.ruth);
    await flush();
    assert.deepEqual(t.s.lines, ['Not enough.']);
    assert.deepEqual(t.s.options, [{ whole: true }]);
    assert.equal(t.s.blinks, 1);
    assert.deepEqual(t.s.asked, []);
});

test('a no: nothing runs', async () => {
    const t = setup({ uses: ['people'], ask: () => false });
    t.cast.arm();
    t.tapOn(t.ruth);
    await flush();
    assert.equal(t.s.asked.length, 1);
    assert.deepEqual(t.s.ran, []);
});

test('a double tap asks once', async () => {
    let release;
    const t = setup({ uses: ['people'], ask: () => new Promise((r) => { release = r; }) });
    t.cast.arm();
    t.tapOn(t.ruth);
    await flush();
    t.cast.newTap();
    t.tapOn(t.ruth);
    await flush();
    release(true);
    await flush();
    assert.equal(t.s.asked.length, 1);
    assert.equal(t.s.personReached.length, 1);
    assert.equal(t.s.ran.length, 1);
});

// ---- E ----

test('E on a calm person with a feed casts; on one with none says so; a people-only role\'s E on a machine says so', async () => {
    const t = setup({ uses: ['people'] });
    t.cast.arm();
    assert.equal(t.cast.interact({ kind: 'npc', target: t.guard }, { inReach: () => true, personInReach: () => true }), true);
    assert.equal(t.cast.interact({ kind: 'object', target: t.pc }, { inReach: () => true, personInReach: () => true }), true);
    assert.deepEqual(t.s.lines, [LINES.notPerson, LINES.onlyPeople]);
    assert.equal(t.cast.interact({ kind: 'npc', target: t.ruth }, { inReach: () => true, personInReach: () => true }), true);
    await flush();
    assert.deepEqual(t.s.personReached, ['ruth']);
    assert.deepEqual(t.s.reached, []);
});

// ---- the game's hooks ----

test('the game hands the person hooks to Mythos', () => {
    const src = (p) => readFileSync(`${root}/${p}`, 'utf8');
    const game = src('core/game.js');
    assert.match(game, /walkToPerson: \(n\) => walkTowardNpc\(n, \{ tap: \{ x: worldX, y: worldY \} \}\)/);
    assert.match(game, /personInReach: \(n\) => tappedInRange\(n\)/);
    assert.match(game, /if \(window\.mythosCast\?\.takeArrival\?\.\(npc\)\) return;/);
    assert.match(src('systems/interactions.js'), /personInReach: \(n\) => isObjectInInteractionRange\(n, undefined, undefined, \{ chosen: true \}\)/);
    // Standalone: mythos-cast.js imports only its own fx
    assert.deepEqual(src('systems/mythos-cast.js').match(/^import .*$/gm), ["import { showCry, playSignal, BUBBLE_MS, SOUND } from './mythos-cast-fx.js';"]);
});

// ---- a person in the middle of an animation (sitting, a pose, a chat) ----

test('a sitting person: a tap on their frame off the drawn pixels, over their seat, casts when in reach', async () => {
    const t = setup({ uses: ['people'] });
    t.cast.arm();
    const seat = thing('chair');
    const tapSeated = (who, { inReach = true, onObject = false } = {}) => t.cast.tapAt({
        objects: [seat], npcs: [who], isSeat: (o) => o === seat,
        onNpc: () => false, onPixels: (o) => (o === seat || onObject),
        inReach: () => inReach, walk: () => true,
        walkToPerson: (n) => { t.s.personWalks.push(n.npcId); return true; }, personInReach: () => inReach
    });
    assert.equal(tapSeated(t.ruth), true);
    await flush();
    assert.deepEqual(t.s.personReached, ['ruth']);
    // Out of reach the ordinary tap (a walk) goes on, as before
    const u = setup({ uses: ['people'] });
    u.cast.arm();
    assert.equal(u.cast.tapAt({ objects: [], npcs: [u.ruth], onNpc: () => false, onPixels: () => false, personInReach: () => false, walkToPerson: () => true }), false);
    // Hostile and knocked-out people stay as they are
    assert.equal(u.cast.tapAt({ objects: [], npcs: [u.angry, u.down], onNpc: () => false, onPixels: () => false, personInReach: () => true }), false);
    // A machine drawn at the tap keeps it (not the bare frame of the person using it)
    const pcTap = u.cast.tapAt({ objects: [u.pc], npcs: [u.ann], onNpc: () => false, onPixels: () => true, inReach: () => true, walk: () => true, personInReach: () => true });
    assert.equal(pcTap, true);
    assert.deepEqual(u.s.personReached, []);
});

test('one glow per person, however many ticks pass (Phaser keeps no list of post effects on a sprite)', () => {
    const t = setup({ uses: ['people'] });
    let added = 0;
    t.ruth.postFX = { list: [], addGlow: () => ({ id: ++added }), remove: () => {} };
    t.cast.arm();
    for (let i = 0; i < 5; i++) t.s.tick();
    assert.equal(added, 1);
});

test('nothing new to read and no mail: no glow, and the cast still says so through the reach', () => {
    const t = setup({ uses: ['people'], glance: (id) => ({ ruth: { mail: true }, ann: { mail: false, quiet: true } })[id] || null });
    let added = 0;
    for (const p of [t.ruth, t.ann]) p.postFX = { list: [], addGlow: () => ({ id: ++added }), remove: () => {} };
    t.cast.arm();
    t.s.tick();
    assert.equal(added, 1);
});
