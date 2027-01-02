// KO rule (accusation.searchBody), browser half: body-search.js lays a "Search <name>" spot on a knocked-out member, and
// the deduction runtime turns a tap, a room leave or a reload elsewhere into one settle with search: true.
// Without the option no spot is made and the KO settles as before.
// Run with: node test/js/body-search.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }), querySelector: () => null };

const bodySearchUrl = dataUrl(read('systems/body-search.js'));
const BS = await import(bodySearchUrl);
const writerUrl = dataUrl(read('systems/global-writer.js'));
const evalUrl = dataUrl(read('systems/social-deduction.js'));
const stringsUrl = dataUrl(read('systems/deduction-strings.js'));
const idleUrl = dataUrl(read('systems/player-idle.js'));
const intelUrl = dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`));
const screenUrl = dataUrl('export function riteView(a) { return a; } export const triggerHasX = () => false; export function openRiteScreen() { return { isOpen: () => false, hasX: () => false, dropX: () => false, close() {} }; }');
const RT = await import(dataUrl(read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${bodySearchUrl}'`)
    .split("'./social-deduction.js'").join(`'${evalUrl}'`)
    .split("'./deduction-strings.js'").join(`'${stringsUrl}'`)
    .split("'./player-idle.js'").join(`'${idleUrl}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${intelUrl}'`)
    .split("'../ui/rite-screen.js'").join(`'${screenUrl}'`)));

// A fake clock (setTimeout, setInterval, Date): time moves only when the test moves it, so a busy machine cannot make
// a timer (the search tip, the retries, the minimum fight) land before or after the step that expects it.
mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });
const STEP_MS = 5;
const turn = () => new Promise((r) => setImmediate(r)); // lets the promises a timer started run on
/** Moves the fake clock on by `ms`. */
async function wait(ms) {
    for (let t = 0; t < ms; t += STEP_MS) { mock.timers.tick(STEP_MS); await turn(); }
}
const LIMIT_MS = 20000; // of fake time
async function until(cond, what) {
    for (let t = 0; !cond(); t += STEP_MS) {
        assert.ok(t < LIMIT_MS, `timed out waiting for ${what}`);
        await wait(STEP_MS);
    }
}
/** "Nothing happens": several timer turns in a row. */
async function polls(n = 40) { await wait(n * STEP_MS); }

// ---- a fake world: bodies with a scene, rooms, the KO set ------------------------------------------------------------
function makeWorld({ bodies = { ded_a: 'hall', ded_b: 'hall' }, playerRoom = 'hall' } = {}) {
    const made = [];
    const scene = {
        textures: { exists: () => true },
        add: {
            sprite(x, y, tex) {
                const s = { x, y, tex, depth: 0, destroyed: false, setOrigin() { return s; }, setInteractive(o) { s.input = o; return s; }, setDepth(d) { s.depth = d; return s; }, destroy() { s.destroyed = true; } };
                made.push(s);
                return s;
            }
        }
    };
    const rooms = {};
    const npcs = {};
    let i = 0;
    for (const [id, room] of Object.entries(bodies)) {
        const sprite = { npcId: id, x: 100 + 60 * i, y: 120, depth: 10, active: true, scene, body: { center: { x: 100 + 60 * i, y: 120 } } };
        i++;
        rooms[room] = rooms[room] || { objects: {}, npcSprites: [] };
        rooms[room].npcSprites.push(sprite);
        npcs[id] = { id, roomId: room, _sprite: sprite };
    }
    rooms.study = rooms.study || { objects: {}, npcSprites: [] };
    const ko = new Set();
    return { made, rooms, npcs, ko, playerRoom, scene };
}

function setup({ searchBody = true, fighting = ['ded_a', 'ded_b'], koAtLoad = [], world = makeWorld(), answers = {}, goBelow = null, strings = null, searchTipMs = 20 } = {}) {
    const posts = [];
    const toasts = [];
    const options = new Map(); // toast text -> how it was raised
    for (const s of koAtLoad) world.ko.add(s);
    const scenario = {
        social: {
            people: [{ id: 'ded_a', name: 'Ada' }, { id: 'ded_b', name: 'Bram' }],
            deduction: { suspects: ['ded_a', 'ded_b'], slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }], quests: { a: { ask: 'x' } }, ...(strings ? { strings } : {}) }
        },
        deductionCase: { quests: [], fighting, ...(searchBody ? { searchBody: true } : {}) }
    };
    const dispatcher = new Dispatcher();
    globalThis.window = {
        gameState: { globalVariables: {} },
        gameScenario: scenario,
        rooms: world.rooms,
        currentPlayerRoom: world.playerRoom,
        addEventListener() {}, removeEventListener() {},
        applyActions: async () => {},
        gameAlert: (text, type, title, ms, opts) => { toasts.push(text); options.set(text, { type, title, ms, opts }); },
        questLeaveHoldSize: () => 0,
        npcHostileSystem: { isNPCKO: (id) => world.ko.has(id), isNPCHostile: (id) => !!world.hostile?.has(id), setNPCHostile: (id, on) => { if (!on) world.hostile?.delete(id); } },
        npcManager: { getNPC: (id) => world.npcs[id] || null },
        stateSync: { nextClientTs() { return 1; }, applyServerWrites() {}, sync() {}, async syncConfirmed() { return true; } }
    };
    const api = {
        async post(endpoint, body) {
            const route = endpoint.split('/').pop();
            if (route === 'go_below') { posts.push({ route }); return goBelow || { ok: true, finale: true, effects: [] }; }
            if (route === 'accuse') { posts.push({ route, suspect: body.suspect }); return { ok: true }; }
            if (route !== 'settle') return {};
            posts.push(body);
            // the server with searchBody on: a plain settle on a downed member is refused (deduction_accusation.rb)
            if (searchBody && body.search !== true && body.lost !== true) throw refusal('not_searched');
            if (body.lost === true && !(Array.isArray(answers[body.suspect]) && answers[body.suspect].length)) return { ok: true, lost: true };
            const queue = answers[body.suspect];
            const next = Array.isArray(queue) && queue.length ? queue.shift() : { ok: true, settled: true, facts: {} };
            if (next instanceof Error) throw next;
            return next;
        }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, idleMs: 20, pollMs: 5, searchTipMs });
    return { rt, posts, toasts, world, dispatcher, options };
}
const refusal = (reason) => Object.assign(new Error(reason), { status: 422, body: { reason } });
const load = async (t) => { t.dispatcher.emit('game_loaded', {}); await polls(10); };
const spotOf = (t, s) => t.world.rooms[t.world.npcs[s].roomId].objects[BS.spotId(s)];
const knockOut = async (t, s) => { t.world.ko.add(s); t.dispatcher.emit('npc_ko', { npcId: s }); await polls(10); };

// ---- the module alone -------------------------------------------------------------------------------------------------
test('spotCentre sits on the lying body, which is drawn below where the person stood', () => {
    assert.deepEqual(BS.spotCentre({ x: 100.4, y: 120, displayHeight: 80 }), { x: 100, y: 169 });
    assert.deepEqual(BS.spotCentre({ x: 100, y: 120, displayHeight: 176, _koDropPx: 44 }), { x: 100, y: 184 }, 'a large atlas has its own drop');
});

test('module: place makes one spot per member with the label, type and room; dropSkipAngles names the torso slot only then', () => {
    const world = makeWorld();
    for (const s of ['ded_a', 'ded_b']) world.ko.add(s);
    globalThis.window = { rooms: world.rooms, npcManager: { getNPC: (id) => world.npcs[id] }, currentPlayerRoom: 'hall' };
    const searched = [];
    const h = BS.installBodySearch({ isSearchable: (s) => world.ko.has(s), search: (s, o) => searched.push([s, o.auto]), label: (s) => `Search ${s}` });
    assert.equal(window.bodySearch, h);
    assert.equal(h.dropSkipAngles('ded_a'), null, 'no spot yet: no skip');
    const a = h.place('ded_a');
    assert.ok(a);
    assert.equal(h.place('ded_a'), a, 'a second place is the same spot');
    assert.equal(world.made.length, 1);
    assert.equal(a.scenarioData.type, 'body_search');
    assert.equal(a.scenarioData.name, 'Search ded_a');
    assert.equal(a.scenarioData.suspect, 'ded_a');
    assert.equal(world.rooms.hall.objects.body_search_ded_a, a);
    assert.equal(a.depth, BS.SPOT_DEPTH, 'over the body, the furniture and the drops');
    assert.deepEqual(h.dropSkipAngles('ded_a'), [BS.TORSO_ANGLE]);
    assert.equal(h.tap(a), true);
    assert.deepEqual(searched, [['ded_a', false]]);
    h.remove('ded_a');
    assert.equal(a.destroyed, true);
    assert.equal(world.rooms.hall.objects.body_search_ded_a, undefined);
    assert.equal(h.tap(a), false, 'a removed spot does nothing');
    world.ko.delete('ded_b');
    assert.equal(h.place('ded_b'), null, 'not searchable: no spot');
    h.uninstall();
    assert.equal(window.bodySearch, undefined);
});

test('module: bodyOf gives the body a live spot lies on, and null for a removed spot or any other object (join_proof M)', () => {
    const world = makeWorld();
    world.ko.add('ded_a');
    globalThis.window = { rooms: world.rooms, npcManager: { getNPC: (id) => world.npcs[id] }, currentPlayerRoom: 'hall' };
    const h = BS.installBodySearch({ isSearchable: (s) => world.ko.has(s), search: () => {}, label: (s) => `Search ${s}` });
    const a = h.place('ded_a');
    const body = world.npcs.ded_a._sprite || world.npcs.ded_a.sprite;
    assert.ok(body);
    assert.equal(h.bodyOf(a), body);
    assert.equal(h.spot('ded_a'), a, 'a far tap on the body walks to this');
    assert.equal(h.spot('ded_b'), null);
    assert.equal(h.bodyOf({ scenarioData: { type: 'body_search', suspect: 'ded_a' } }), null, 'a look-alike is not the spot');
    assert.equal(h.bodyOf(null), null);
    h.remove('ded_a');
    assert.equal(h.bodyOf(a), null);
    assert.equal(h.spot('ded_a'), null);
    h.uninstall();
});

test('module: the spot is the same for any member: only the id, name and place differ', () => {
    const world = makeWorld();
    for (const s of ['ded_a', 'ded_b']) world.ko.add(s);
    globalThis.window = { rooms: world.rooms, npcManager: { getNPC: (id) => world.npcs[id] }, currentPlayerRoom: 'hall' };
    const h = BS.installBodySearch({ isSearchable: () => true, search() {}, label: () => 'Search' });
    const a = h.place('ded_a');
    const b = h.place('ded_b');
    const shape = (x) => ({ ...x.scenarioData, id: null, suspect: null, tex: x.tex, depth: x.depth });
    assert.deepEqual(shape(a), shape(b));
    h.uninstall();
});

// ---- the runtime: option off ------------------------------------------------------------------------------------------
test('option off: no window.bodySearch, no spot, and the KO settles without search', async () => {
    const t = setup({ searchBody: false });
    await load(t);
    assert.equal(window.bodySearch, undefined);
    await knockOut(t, 'ded_a');
    await until(() => t.posts.length >= 1, 'the KO settle');
    assert.deepEqual(t.posts[0], { suspect: 'ded_a' });
    assert.equal(t.world.made.length, 0, 'no spot');
    t.rt.uninstall();
});

// ---- the runtime: option on -------------------------------------------------------------------------------------------
test('on: a KO lays the spot and posts nothing; a tap posts one search; the spot goes', async () => {
    const t = setup();
    await load(t);
    assert.ok(window.bodySearch);
    await knockOut(t, 'ded_a');
    const spot = spotOf(t, 'ded_a');
    assert.ok(spot, 'the spot is on the body');
    assert.equal(spot.scenarioData.name, 'Search Ada');
    await polls();
    assert.deepEqual(t.posts, [], 'the KO itself settles nothing');
    assert.equal(window.bodySearch.tap(spot), true);
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go');
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', search: true }]);
    assert.ok(t.toasts.includes('Searching Ada...'));
    assert.ok(t.toasts.includes('Nothing on Ada.'), 'a tap with no cards says so');
    assert.equal(spot.destroyed, true);
    assert.equal(window.bodySearch.tap(spot), false, 'a second tap does nothing');
    await polls();
    assert.equal(t.posts.length, 1);
    t.rt.uninstall();
});

test('on: too_soon is retried until the settle lands, behind one "Searching" line', async () => {
    const t = setup({ answers: { ded_a: [refusal('too_soon'), { ok: true, settled: true, facts: {} }] } });
    await load(t);
    await knockOut(t, 'ded_a');
    window.bodySearch.tap(spotOf(t, 'ded_a'));
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go after the retry');
    assert.equal(t.posts.length, 2);
    assert.ok(t.posts.every((p) => p.search === true && p.suspect === 'ded_a'));
    assert.equal(t.toasts.filter((x) => x === 'Searching Ada...').length, 1);
    t.rt.uninstall();
});

test('on: a tap and a room leave together post once', async () => {
    const t = setup();
    await load(t);
    await knockOut(t, 'ded_a');
    const spot = spotOf(t, 'ded_a');
    window.bodySearch.tap(spot);
    t.dispatcher.emit('room_exited', { roomId: 'hall' });
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go');
    await polls();
    assert.equal(t.posts.filter((p) => p.suspect === 'ded_a').length, 1);
    t.rt.uninstall();
});

test('on: leaving the room posts an auto search; a cultist\'s cards come with the pockets line', async () => {
    const facts = { c1: { deduction: { suspect: 'ded_a' } } };
    const t = setup({ answers: { ded_a: [{ ok: true, settled: true, facts }] } });
    await load(t);
    await knockOut(t, 'ded_a');
    t.dispatcher.emit('room_exited', { roomId: 'hall' });
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go');
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', search: true, auto: true }]);
    assert.ok(t.toasts.includes("You went through Ada's pockets on the way out."));
    assert.ok(!t.toasts.includes('Searching Ada...'), 'no searching line for the player\'s own leave');
    t.rt.uninstall();
});

test('on: leaving another room posts nothing', async () => {
    const t = setup();
    await load(t);
    await knockOut(t, 'ded_a');
    t.dispatcher.emit('room_exited', { roomId: 'study' });
    await polls();
    assert.deepEqual(t.posts, []);
    assert.ok(spotOf(t, 'ded_a'));
    t.rt.uninstall();
});

// The settle line (eh_lodge lodge_settle_*): the answer's effects run with searchTapped only for a tap, so an
// emit_event in onBeaten/onWronged is marked then, and never on a leave or on the load replay of unrun effects.
const lineEffect = (s) => ({ token: `s:${s}`, actions: [{ type: 'emit_event', event_name: `lodge_settle_beaten:${s}` }] });
const captureActions = () => {
    const ran = [];
    window.applyActions = async (actions, opts) => { ran.push({ types: actions.map((a) => a.type), opts: { ...opts } }); };
    return ran;
};

test('on: a tapped search runs the answer\'s effects with searchTapped', async () => {
    const t = setup({ answers: { ded_a: [{ ok: true, settled: true, facts: {}, effects: [lineEffect('ded_a')] }] } });
    await load(t);
    const ran = captureActions();
    await knockOut(t, 'ded_a');
    window.bodySearch.tap(spotOf(t, 'ded_a'));
    await until(() => ran.length === 1, 'the effect to run');
    assert.deepEqual(ran[0].types, ['emit_event']);
    assert.equal(ran[0].opts.searchTapped, true);
    assert.equal(ran[0].opts.source, 'deduction_server');
    t.rt.uninstall();
});

test('on: a leave\'s auto search runs the same effects without searchTapped', async () => {
    const t = setup({ answers: { ded_a: [{ ok: true, settled: true, facts: {}, effects: [lineEffect('ded_a')] }] } });
    await load(t);
    const ran = captureActions();
    await knockOut(t, 'ded_a');
    t.dispatcher.emit('room_exited', { roomId: 'hall' });
    await until(() => ran.length === 1, 'the effect to run');
    assert.equal('searchTapped' in ran[0].opts, false);
    t.rt.uninstall();
});

test('on: effects replayed at game_loaded carry no searchTapped', async () => {
    const t = setup();
    window.gameScenario.deductionEffects = [lineEffect('ded_a')];
    const ran = captureActions();
    await load(t);
    await until(() => ran.length === 1, 'the replay to run');
    assert.equal('searchTapped' in ran[0].opts, false);
    t.rt.uninstall();
});

test('on: a reload with two members down in the player\'s room brings back both spots; each settles alone', async () => {
    const t = setup({ koAtLoad: ['ded_a', 'ded_b'] });
    await load(t);
    await until(() => spotOf(t, 'ded_a') && spotOf(t, 'ded_b'), 'both spots');
    await polls();
    assert.deepEqual(t.posts, [], 'the reload settles nothing in the body\'s room');
    window.bodySearch.tap(spotOf(t, 'ded_b'));
    await until(() => !spotOf(t, 'ded_b'), 'B\'s spot to go');
    assert.deepEqual(t.posts, [{ suspect: 'ded_b', search: true }]);
    assert.ok(spotOf(t, 'ded_a'), 'A\'s spot stays');
    window.bodySearch.tap(spotOf(t, 'ded_a'));
    await until(() => !spotOf(t, 'ded_a'), 'A\'s spot to go');
    assert.deepEqual(t.posts, [{ suspect: 'ded_b', search: true }, { suspect: 'ded_a', search: true }]);
    t.rt.uninstall();
});

test('on: a reload in another room posts an auto search for each body, once each', async () => {
    const t = setup({ koAtLoad: ['ded_a', 'ded_b'], world: makeWorld({ playerRoom: 'study' }) });
    await load(t);
    await until(() => t.posts.length >= 2, 'both auto searches');
    await polls();
    const sorted = [...t.posts].sort((x, y) => x.suspect.localeCompare(y.suspect));
    assert.deepEqual(sorted, [{ suspect: 'ded_a', search: true, auto: true }, { suspect: 'ded_b', search: true, auto: true }]);
    assert.equal(t.world.made.length, 0, 'no spot laid away from the player');
    t.rt.uninstall();
});

// M1: room_entered runs the KO sweep; with searchBody on it must lay the spot, never post a plain settle (which the
// server refuses as not_searched, and which used to drop the open entry so the spot went dead)
const PAST_FIGHT_MS = 4400; // a plain settle waits out the 4 s minimum fight first
test('on: walking into the room of a body downed elsewhere posts nothing; a later tap posts exactly one search', async () => {
    const t = setup({ world: makeWorld({ bodies: { ded_a: 'study', ded_b: 'hall' }, playerRoom: 'hall' }) });
    await load(t);
    await knockOut(t, 'ded_a');
    assert.ok(spotOf(t, 'ded_a'), 'the spot lies in the study');
    window.currentPlayerRoom = 'study';
    t.dispatcher.emit('room_entered', { roomId: 'study' });
    await wait(PAST_FIGHT_MS);
    await polls();
    assert.deepEqual(t.posts, [], 'the sweep settles nothing');
    assert.ok(spotOf(t, 'ded_a'), 'the spot is still there');
    assert.equal(window.bodySearch.tap(spotOf(t, 'ded_a')), true);
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go');
    await polls();
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', search: true }]);
    t.rt.uninstall();
});

test('on: after a room_entered sweep, leaving the body\'s room still posts the auto search', async () => {
    const t = setup({ world: makeWorld({ bodies: { ded_a: 'study', ded_b: 'hall' }, playerRoom: 'hall' }) });
    await load(t);
    await knockOut(t, 'ded_a');
    window.currentPlayerRoom = 'study';
    t.dispatcher.emit('room_entered', { roomId: 'study' });
    await wait(PAST_FIGHT_MS);
    await polls();
    window.currentPlayerRoom = 'hall';
    t.dispatcher.emit('room_exited', { roomId: 'study' });
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go');
    await polls();
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', search: true, auto: true }]);
    t.rt.uninstall();
});

// m2: go below settles every downed member (and closes the rest); their spots and open entries go with the answer
test('on: a go-below answer takes every spot and open entry away; a later tap or leave posts nothing', async () => {
    const t = setup();
    await load(t);
    await knockOut(t, 'ded_a');
    await knockOut(t, 'ded_b');
    const a = spotOf(t, 'ded_a');
    assert.ok(a && spotOf(t, 'ded_b'));
    const out = await t.rt.doGoBelow();
    assert.equal(out.ok, true);
    assert.equal(spotOf(t, 'ded_a'), undefined);
    assert.equal(spotOf(t, 'ded_b'), undefined);
    assert.equal(a.destroyed, true);
    assert.deepEqual(window.bodySearch.members(), []);
    assert.equal(window.bodySearch.tap(a), false);
    t.dispatcher.emit('room_exited', { roomId: 'hall' });
    await polls();
    assert.deepEqual(t.posts.filter((p) => p.route !== 'go_below'), [], 'no settle after go below');
    assert.ok(!t.toasts.includes('Searching Ada...'));
    t.rt.uninstall();
});

test('on: a refused go below leaves the spots', async () => {
    const t = setup({ goBelow: { ok: false } });
    await load(t);
    await knockOut(t, 'ded_a');
    await t.rt.doGoBelow();
    assert.ok(spotOf(t, 'ded_a'));
    t.rt.uninstall();
});

// m3: a fight the player lost, then the member's KO: the spot comes, live and after a reload, and one search settles him
test('on: a lost fight, then the member\'s KO: the spot comes and one tap posts one search', async () => {
    const t = setup();
    await load(t);
    t.world.hostile = new Set(['ded_a']);
    t.dispatcher.emit('player_ko', {});
    await until(() => t.posts.length >= 1, 'the lost settle');
    await polls();
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', lost: true }]);
    await knockOut(t, 'ded_a');
    const spot = spotOf(t, 'ded_a');
    assert.ok(spot, 'the spot lies on the body');
    window.bodySearch.tap(spot);
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go');
    await polls();
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', lost: true }, { suspect: 'ded_a', search: true }]);
    t.rt.uninstall();
});

test('on: a lost fight, then a KO the sweep finds on room_entered: the spot comes, nothing is posted', async () => {
    const t = setup();
    await load(t);
    t.world.hostile = new Set(['ded_a']);
    t.dispatcher.emit('player_ko', {});
    await until(() => t.posts.length >= 1, 'the lost settle');
    t.world.ko.add('ded_a');
    t.dispatcher.emit('room_entered', { roomId: 'hall' });
    await polls();
    assert.ok(spotOf(t, 'ded_a'));
    assert.equal(t.posts.length, 1);
    t.rt.uninstall();
});

test('on: a reload with a lost member down (the server lists him as fighting) brings the spot back', async () => {
    const t = setup({ fighting: ['ded_a'], koAtLoad: ['ded_a'] });
    await load(t);
    await until(() => spotOf(t, 'ded_a'), 'the spot');
    window.bodySearch.tap(spotOf(t, 'ded_a'));
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go');
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', search: true }]);
    t.rt.uninstall();
});

// KO4 item 5: the line after a tap follows the settle's answer. An innocent (no facts) keeps searchNothing; a cultist
// whose cards are all held already gets searchKnown; a cultist with new cards gets neither.
const CULT_FACTS = { c1: { deduction: { suspect: 'ded_a' } } };
async function tapAndSettle(t, s) {
    window.bodySearch.tap(spotOf(t, s));
    await until(() => !spotOf(t, s), 'the spot to go');
    await polls();
}
test('on: a tap on a cultist whose cards are all held says searchKnown, not searchNothing', async () => {
    const t = setup({ answers: { ded_a: [{ ok: true, settled: true, facts: CULT_FACTS }] } });
    await load(t);
    window.gameState.globalVariables.se_intel_c1 = true;
    await knockOut(t, 'ded_a');
    await tapAndSettle(t, 'ded_a');
    assert.ok(t.toasts.includes('You already have everything on Ada.'), t.toasts.join(' | '));
    assert.ok(!t.toasts.includes('Nothing on Ada.'));
    t.rt.uninstall();
});

test('on: a tap on an innocent keeps searchNothing; a cultist with new cards gets neither line', async () => {
    const t = setup({ answers: { ded_a: [{ ok: true, settled: true, facts: {} }], ded_b: [{ ok: true, settled: true, facts: { c2: { deduction: { suspect: 'ded_b' } } } }] } });
    await load(t);
    await knockOut(t, 'ded_a');
    await knockOut(t, 'ded_b');
    await tapAndSettle(t, 'ded_a');
    await tapAndSettle(t, 'ded_b');
    assert.ok(t.toasts.includes('Nothing on Ada.'));
    assert.ok(!t.toasts.includes('You already have everything on Ada.'));
    assert.ok(!t.toasts.includes('Nothing on Bram.'));
    assert.ok(!t.toasts.includes('You already have everything on Bram.'));
    assert.equal(window.gameState.globalVariables.se_intel_c2, true, 'the new card was granted');
    t.rt.uninstall();
});

test('on: a mission\'s own searchKnown is used', async () => {
    const t = setup({ strings: { searchKnown: 'Held: <name>.' }, answers: { ded_a: [{ ok: true, settled: true, facts: CULT_FACTS }] } });
    await load(t);
    window.gameState.globalVariables.se_intel_c1 = true;
    await knockOut(t, 'ded_a');
    await tapAndSettle(t, 'ded_a');
    assert.ok(t.toasts.includes('Held: Ada.'), t.toasts.join(' | '));
    t.rt.uninstall();
});

test('on: a member not in the open fight list gets no spot', async () => {
    const t = setup({ fighting: ['ded_a'] });
    await load(t);
    await knockOut(t, 'ded_b');
    await polls();
    assert.equal(spotOf(t, 'ded_b'), undefined);
    assert.deepEqual(t.posts, []);
    t.rt.uninstall();
});

test('on: uninstall takes the spots and window.bodySearch away', async () => {
    const t = setup();
    await load(t);
    await knockOut(t, 'ded_a');
    const spot = spotOf(t, 'ded_a');
    t.rt.uninstall();
    assert.equal(spot.destroyed, true);
    assert.equal(window.bodySearch, undefined);
});

test('module: a body restored after a reload (physics off, origin lowered) gives the same place as the live one', () => {
    const live = { x: 160, y: 73, displayHeight: 80, originY: 0.5, body: { enable: true, center: { x: 160, y: 96 } } };
    const restored = { ...live, originY: 0, body: { enable: false, center: { x: 137, y: 69 } } };
    assert.deepEqual(BS.spotCentre(restored), BS.spotCentre(live));
});

test('module: a dropped item under the spot makes it step aside, the same way whoever lies there', () => {
    const world = makeWorld();
    world.ko.add('ded_a');
    const queue = [];
    globalThis.window = { rooms: world.rooms, npcManager: { getNPC: (id) => world.npcs[id] }, currentPlayerRoom: 'hall' };
    const h = BS.installBodySearch({ isSearchable: (s) => world.ko.has(s), search() {}, label: (s) => s, later: (fn, ms) => queue.push([fn, ms]) });
    const a = h.place('ded_a');
    const base = { x: a.x, y: a.y };
    const drop = { x: base.x - 10, y: base.y + 4, width: 20, height: 20, takeable: true, active: true, scenarioData: { takeable: true } };
    world.rooms.hall.objects.drop = drop;
    assert.equal(queue[0][1], BS.SETTLE_MS);
    queue[0][0]();
    assert.deepEqual({ x: a.x, y: a.y }, { x: base.x - 28, y: base.y }, 'along the body, clear of the item');
    // in the margin the item keeps its own tap; on the icon the spot does
    drop.x = a.x - 10; drop.y = a.y + 16;
    const { hitArea, hitAreaCallback } = a.input;
    assert.equal(hitAreaCallback(hitArea, 16, 35), false);
    assert.equal(hitAreaCallback(hitArea, 16, 30), true);
    assert.equal(hitAreaCallback(hitArea, 16, -4), true, 'nothing lies above');
    h.remove('ded_a');
    assert.doesNotThrow(queue[0][0], 'a late look after the search does nothing');
    h.uninstall();
});

test('module: the spot is drawn at the shared overlay depth, lit room or dark', async () => {
    const { overlayDepth } = await import(dataUrl(read('utils/constants.js')));
    for (const lightingSystem of [undefined, {}]) {
        globalThis.window = { lightingSystem };
        assert.equal(BS.spotDepth(), overlayDepth(BS.SPOT_DEPTH));
    }
});

test('module: furniture and taken things never move the spot; with drops all round it takes the least covered place', () => {
    const at = { x: 100, y: 100 };
    const big = { x: 0, y: 0, width: 300, height: 300, scenarioData: {} };
    assert.deepEqual(BS.clearestPlace(at, [big, { ...big, takeable: true, active: false }]), at);
    assert.deepEqual(BS.clearestPlace(at, [{ ...big, takeable: true }]), at, 'a tie stays put');
    const tablet = { x: 103, y: 112, width: 32, height: 32, interactable: true, takeable: false, scenarioData: {} };
    assert.deepEqual(BS.clearestPlace(at, [tablet]), { x: 72, y: 100 }, 'a tablet read where it lies counts too');
});

test('module: removing a spot clears its highlight first, and its tap area is 44 px across', () => {
    const world = makeWorld();
    world.ko.add('ded_a');
    const cleared = [];
    globalThis.window = {
        rooms: world.rooms, npcManager: { getNPC: (id) => world.npcs[id] }, currentPlayerRoom: 'hall',
        clearObjectHighlight: (o) => cleared.push([o, o.destroyed])
    };
    const h = BS.installBodySearch({ isSearchable: (s) => world.ko.has(s), search() {}, label: (s) => s });
    const a = h.place('ded_a');
    const { hitArea, hitAreaCallback, useHandCursor } = a.input;
    assert.equal(useHandCursor, true);
    assert.deepEqual([hitArea.width, hitArea.height], [44, 44]);
    assert.equal(hitAreaCallback(hitArea, -5, 37), true);
    assert.equal(hitAreaCallback(hitArea, -7, 16), false);
    h.remove('ded_a');
    assert.deepEqual(cleared, [[a, false]], 'cleared while the sprite is still there');
    assert.equal(a.destroyed, true);
    h.uninstall();
});

// A tide creature is nobody's case: the server never lists it as fighting, so it has no spot and no auto search.
const tideWorld = (playerRoom = 'hall') => makeWorld({ bodies: { ded_a: 'hall', dd_deep: 'hall' }, playerRoom });

test('on: a downed tide creature gets no spot and is not searched on leaving; the accused suspect beside it is', async () => {
    const t = setup({ fighting: ['ded_a'], world: tideWorld() });
    await load(t);
    await knockOut(t, 'ded_a');
    await knockOut(t, 'dd_deep');
    assert.ok(spotOf(t, 'ded_a'), 'the suspect has a spot');
    assert.equal(spotOf(t, 'dd_deep'), undefined);
    t.dispatcher.emit('room_exited', { roomId: 'hall' });
    await until(() => !spotOf(t, 'ded_a'), 'the suspect\'s spot to go');
    await polls();
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', search: true, auto: true }]);
    t.rt.uninstall();
});

test('on: after a reload a downed tide creature gets no spot in its room and no search from another', async () => {
    const here = setup({ fighting: ['ded_a'], koAtLoad: ['ded_a', 'dd_deep'], world: tideWorld() });
    await load(here);
    await until(() => spotOf(here, 'ded_a'), 'the suspect\'s spot');
    await polls();
    assert.equal(spotOf(here, 'dd_deep'), undefined);
    assert.deepEqual(here.posts, []);
    here.rt.uninstall();
    const away = setup({ fighting: ['ded_a'], koAtLoad: ['ded_a', 'dd_deep'], world: tideWorld('study') });
    await load(away);
    await until(() => away.posts.length >= 1, 'the suspect\'s auto search');
    await polls();
    assert.deepEqual(away.posts, [{ suspect: 'ded_a', search: true, auto: true }]);
    away.rt.uninstall();
});

test('on: accusing the next member first settles the beaten one not yet searched, so the verdicts stay in order', async () => {
    const t = setup({ fighting: ['ded_a'] });
    await load(t);
    await knockOut(t, 'ded_a');
    window.gameConfirm = async () => true;
    assert.deepEqual(await t.rt.startFight('ded_b'), { started: true });
    assert.deepEqual(t.posts, [{ suspect: 'ded_a', search: true, auto: true }, { route: 'accuse', suspect: 'ded_b' }]);
    assert.equal(spotOf(t, 'ded_a'), undefined);
    t.rt.uninstall();
});

test('on: just after a reload a body still owed its search is pending, before and after the restore; then not', async () => {
    const t = setup({ fighting: ['ded_a'], koAtLoad: ['ded_a'] });
    assert.equal(t.rt.bodyPending('ded_a'), true, 'before the case has loaded');
    assert.equal(t.rt.bodyPending('ded_b'), false);
    await load(t);
    await until(() => spotOf(t, 'ded_a'), 'the spot');
    assert.equal(t.rt.bodyPending('ded_a'), true);
    window.bodySearch.tap(spotOf(t, 'ded_a'));
    await until(() => !spotOf(t, 'ded_a'), 'the spot to go');
    await polls();
    assert.equal(t.rt.bodyPending('ded_a'), false);
    t.rt.uninstall();
});

// ---- the one "search before you move on" line ------------------------------------------------------------------------
const tips = (t) => t.toasts.filter((x) => /before you move on|first, then go/.test(x));

test('on: the first knockout says to search, once only, after the fight\'s own messages', async () => {
    const t = setup({ searchTipMs: 60 });
    await load(t);
    t.world.ko.add('ded_a');
    t.dispatcher.emit('npc_ko', { npcId: 'ded_a' });
    assert.deepEqual(tips(t), [], 'not in the same turn as the knockout');
    await until(() => tips(t).length, 'the tip');
    assert.deepEqual(tips(t), ['Search Ada before you move on.']);
    await knockOut(t, 'ded_b');
    await polls(20);
    assert.equal(tips(t).length, 1);
});

test('on: the line, its look and its delay are the same whoever was knocked out', async () => {
    const seen = [];
    for (const [s, facts] of [['ded_a', { f1: 'x' }], ['ded_b', {}]]) { // one with clues, one with none
        const t = setup({ answers: { [s]: [{ ok: true, settled: true, facts }] } });
        await load(t);
        await knockOut(t, s);
        await until(() => tips(t).length, 'the tip');
        const [line] = tips(t);
        const { opts, ...how } = t.options.get(line);
        seen.push({ line: line.replace(/Ada|Bram/, '<name>'), how, keys: Object.keys(opts || {}), posts: t.posts.length });
    }
    assert.deepEqual(seen[0], seen[1]);
    assert.equal(seen[0].line, 'Search <name> before you move on.');
    assert.equal(seen[0].posts, 0);
});

test('on: no line if the search has begun, and a held one drops once it has', async () => {
    const early = setup({ searchTipMs: 60 });
    await load(early);
    await knockOut(early, 'ded_a');
    window.bodySearch.tap(spotOf(early, 'ded_a'));
    await polls(30);
    assert.deepEqual(tips(early), []);

    const late = setup();
    await load(late);
    await knockOut(late, 'ded_a');
    await until(() => tips(late).length, 'the tip');
    const { opts } = late.options.get(tips(late)[0]);
    assert.equal(opts.staleIf(), false);
    window.bodySearch.tap(spotOf(late, 'ded_a'));
    assert.equal(opts.staleIf(), true, 'searching');
    await until(() => !spotOf(late, 'ded_a'), 'the search');
    assert.equal(opts.staleIf(), true, 'searched');
});

test('no line without searchBody, nor for a spot a reload brings back', async () => {
    const off = setup({ searchBody: false });
    await load(off);
    await knockOut(off, 'ded_a');
    await polls(20);
    assert.deepEqual(tips(off), []);

    const reload = setup({ koAtLoad: ['ded_a'], fighting: ['ded_a'] });
    await load(reload);
    await polls(20);
    assert.ok(spotOf(reload, 'ded_a'));
    assert.deepEqual(tips(reload), []);
});

test('on: a mission\'s own searchTip is used', async () => {
    const t = setup({ strings: { searchTip: '<name> first, then go.' } });
    await load(t);
    await knockOut(t, 'ded_a');
    await until(() => tips(t).length, 'the tip');
    assert.deepEqual(tips(t), ['Ada first, then go.']);
});

test('the spot names the room the body lies in, so a sleeping room below cannot hide it', async () => {
    const t = setup();
    await load(t);
    await knockOut(t, 'ded_a');
    await until(() => spotOf(t, 'ded_a'), 'the spot');
    assert.equal(spotOf(t, 'ded_a').dormancyRoom, t.world.npcs.ded_a.roomId);
});

test('against the bottom wall the spot moves up to where the player can reach it, and its step aside does too', () => {
    const room = { position: { x: 0, y: 0 }, map: { heightInPixels: 320 } };
    const lowest = 320 - BS.BOTTOM_REACH;
    assert.deepEqual(BS.withinReach({ x: 50, y: 310 }, room), { x: 50, y: lowest });
    assert.deepEqual(BS.withinReach({ x: 50, y: 200 }, room), { x: 50, y: 200 }, 'mid room: left alone');
    assert.deepEqual(BS.withinReach({ x: 50, y: 310 }, {}), { x: 50, y: 310 }, 'room not known: left alone');
    // the player's middle stops 51 px above the edge; reach is 32
    assert.ok(lowest - (320 - 51) <= 32);
    const drop = (x, y) => ({ active: true, visible: true, x: x - 16, y: y - 16, originX: 0, originY: 0, displayWidth: 32, displayHeight: 32,
        width: 32, height: 32, takeable: true, scenarioData: { takeable: true } });
    const at = { x: 50, y: lowest };
    const to = BS.clearestPlace(at, [drop(50, lowest), drop(22, lowest), drop(78, lowest)], room);
    assert.ok(to.y <= lowest, 'never stepped down past the reach');
});
