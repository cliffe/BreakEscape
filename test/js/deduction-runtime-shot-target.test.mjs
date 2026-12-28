// shot() and shot.accuses "target" (deduction-runtime.js): the sync gate, what is accused, and the path
// without the setting. Run with: node test/js/deduction-runtime-shot-target.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (p) => readFileSync(join(js, p), 'utf8');
const writerUrl = dataUrl(read('systems/global-writer.js'));
const runtimeSrc = read('systems/deduction-runtime.js')
    .split("'./body-search.js'").join(`'${dataUrl(read('systems/body-search.js'))}'`)
    .split("'./social-deduction.js'").join(`'${dataUrl(read('systems/social-deduction.js'))}'`)
    .split("'./deduction-strings.js'").join(`'${dataUrl(read('systems/deduction-strings.js'))}'`)
    .split("'./player-idle.js'").join(`'${dataUrl(read('systems/player-idle.js'))}'`)
    .split("'./global-writer.js'").join(`'${writerUrl}'`)
    .split("'./social-intel.js'").join(`'${dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`))}'`)
    // the rite screen (gun fault B): a stub with an X whose close runs onClose, as rite-screen.js does
    .split("'../ui/rite-screen.js'").join(`'${dataUrl(`
export function riteView(args) { return { ...args }; }
export const triggerHasX = (t) => ['seal', 'last_bell', 'wrong_ko'].includes(t);
export function openRiteScreen(opts) {
  if (globalThis.__riteThrow) throw new Error('no screen');
  const h = { open: true, isOpen: () => h.open, hasX: () => h.open, dropX: () => false,
    close: () => { if (!h.open) return; h.open = false; opts.onClose?.(); } };
  globalThis.__riteOpens.push({ opts, h, hostileAtOpen: globalThis.__hostileNow ? globalThis.__hostileNow() : [] });
  return h;
}`)}'`);
const RT = await import(dataUrl(runtimeSrc));
const { default: Dispatcher } = await import(dataUrl(read('systems/npc-events.js')));

// ded_t is the target; ded_m a calm member; ded_v a member with a verdict already; "guest" is no suspect
const SUSPECTS = ['ded_t', 'ded_m', 'ded_v'];
const BODY = { target: 'ded_t', members: ['ded_t', 'ded_m', 'ded_v', 'guest'], shotId: 's1' };
const OK = { ok: true, rounds: 2 };

/** `sync`: true, false or 'throw'. `reply`: the shot route's answer, or an Error to throw. */
function setup({ accuses, sync = true, reply = OK, finale = false, room, acked } = {}) {
    const events = []; // sync and POSTs, in order
    const hostile = [];
    const serverWrites = [];
    const globals = {};
    const scenario = {
        social: {
            intelFacts: {},
            deduction: { suspects: SUSPECTS, shot: { roundsGlobal: 'rounds_left', ...(accuses ? { accuses } : {}) } }
        },
        deductionCase: { verdicts: { ded_v: { value: 'guilty', kind: 'accuse' } }, ...(finale ? { finale: true } : {}) }
    };
    globalThis.window = {
        gameState: { globalVariables: globals },
        gameScenario: scenario,
        currentPlayerRoom: room,
        eventDispatcher: new Dispatcher(),
        gameAlert() {},
        addEventListener() {},
        removeEventListener() {},
        npcHostileSystem: {
            isNPCHostile: () => false,
            isNPCKO: () => false,
            setNPCHostile: (id, on) => { if (on) hostile.push(id); }
        },
        stateSync: {
            nextClientTs: () => 1,
            confirmed: acked === undefined ? {} : { currentRoom: acked },
            sync() {},
            async syncConfirmed() {
                events.push('sync');
                await new Promise((r) => setTimeout(r, 0));
                if (sync === 'throw') throw new Error('offline');
                events.push('synced');
                return sync;
            },
            applyServerWrites(answer) { serverWrites.push(answer); Object.assign(globals, answer.serverGlobals || {}); }
        }
    };
    const api = {
        async post(endpoint) {
            const route = endpoint.split('/').pop();
            events.push(`post:${route}`);
            if (route !== 'shot') return { ok: true };
            if (reply instanceof Error) throw reply;
            return { ...reply };
        }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher: window.eventDispatcher, api });
    return { rt, events, hostile, serverWrites, globals };
}

/** The members whose accusation is open: searchBody answers 'busy' for any other. Call after the other checks. */
async function opened(t) {
    const out = [];
    for (const s of SUSPECTS) if ((await t.rt.searchBody(s, { auto: true })).error !== 'busy') out.push(s);
    return out;
}
const warned = (t) => Object.keys(t.globals).filter((k) => k.startsWith('ded_kow:')).sort();

for (const [name, sync] of [['false', false], ['a throw', 'throw']]) {
    test(`target: syncConfirmed giving ${name} sends no POST and answers sync`, async () => {
        const t = setup({ accuses: 'target', sync });
        assert.deepEqual(await t.rt.shot(BODY), { ok: false, reason: 'sync' });
        assert.deepEqual(t.events.filter((e) => e.startsWith('post:')), []);
        assert.deepEqual(t.serverWrites, []);
        assert.deepEqual(t.hostile, []);
        assert.deepEqual(warned(t), []);
        assert.deepEqual(await opened(t), []);
        t.rt.uninstall();
    });
}

for (const [name, sync] of [['false', false], ['a throw', 'throw']]) {
    test(`target: syncConfirmed giving ${name} still posts once when the server holds the room`, async () => {
        const t = setup({ accuses: 'target', sync, room: 'hall', acked: 'hall' });
        assert.equal((await t.rt.shot(BODY)).ok, true);
        assert.equal(t.events.filter((e) => e === 'post:shot').length, 1);
        assert.equal(t.events[0], 'sync', 'the sync is still tried first');
        t.rt.uninstall();
    });
}

for (const [name, room, acked] of [['different', 'snug', 'hall'], ['blank', '', ''], ['missing', undefined, undefined]]) {
    test(`target: sync false and the acknowledged room ${name} sends no POST`, async () => {
        const t = setup({ accuses: 'target', sync: false, room, acked });
        assert.deepEqual(await t.rt.shot(BODY), { ok: false, reason: 'sync' });
        assert.deepEqual(t.events.filter((e) => e.startsWith('post:')), []);
        t.rt.uninstall();
    });
}

test('target: one POST after the sync; only the target is accused, whatever body.members names', async () => {
    const t = setup({ accuses: 'target' });
    assert.equal((await t.rt.shot(BODY)).ok, true);
    assert.deepEqual(t.events, ['sync', 'synced', 'post:shot']);
    assert.equal(t.globals.rounds_left, 2);
    assert.deepEqual(warned(t), ['ded_kow:ded_t']);
    // the gun turns the target hostile; the runtime turns nobody else
    assert.deepEqual(t.hostile, []);
    assert.deepEqual(await opened(t), ['ded_t']);
    t.rt.uninstall();
});

test('absent: no sync, the POST goes at once; target and each eligible member are accused', async () => {
    const t = setup({ sync: false });
    const pending = t.rt.shot(BODY);
    assert.deepEqual(t.events, ['post:shot'], 'posted before shot() yields');
    assert.equal((await pending).ok, true);
    assert.deepEqual(t.events, ['post:shot']);
    assert.equal(t.globals.rounds_left, 2);
    assert.deepEqual(warned(t), ['ded_kow:ded_m', 'ded_kow:ded_t']);
    assert.deepEqual(t.hostile, ['ded_m']);
    assert.deepEqual(await opened(t), ['ded_t', 'ded_m']);
    t.rt.uninstall();
});

for (const accuses of [undefined, 'target']) {
    test(`finale, setting ${accuses || 'absent'}: the browser opens no accusation`, async () => {
        const t = setup({ accuses, finale: true });
        assert.equal((await t.rt.shot(BODY)).ok, true);
        assert.equal(t.events.filter((e) => e === 'post:shot').length, 1);
        assert.deepEqual(warned(t), []);
        assert.deepEqual(t.hostile, []);
        assert.deepEqual(await opened(t), []);
        t.rt.uninstall();
    });
}

for (const reason of ['not_here', 'bad_target']) {
    // a refusal as a 2xx answer, and as ApiClient's thrown error
    for (const thrown of [false, true]) {
        test(`target: ${reason} ${thrown ? 'thrown' : 'answered'} opens nothing and leaves the rounds`, async () => {
            const error = Object.assign(new Error(reason), { status: 422, body: { ok: false, reason } });
            const t = setup({ accuses: 'target', reply: thrown ? error : { ok: false, reason, rounds: 3 } });
            if (thrown) await assert.rejects(t.rt.shot(BODY), (e) => e === error);
            else assert.equal((await t.rt.shot(BODY)).reason, reason);
            assert.deepEqual(t.serverWrites, []);
            assert.equal(t.globals.rounds_left, undefined);
            assert.deepEqual(warned(t), []);
            assert.deepEqual(t.hostile, []);
            assert.deepEqual(await opened(t), []);
            t.rt.uninstall();
        });
    }
}

// Gun fault A: a failed topic deal. The server refuses the shot before any write; the browser opens nothing and says
// the line a refused accusation gives, with or without the setting.
for (const accuses of [undefined, 'target']) {
    test(`not_dealt, setting ${accuses || 'absent'}: nothing opened, the refused-accusation line said once`, async () => {
        const error = Object.assign(new Error('not_dealt'), { status: 422, body: { ok: false, reason: 'not_dealt' } });
        const t = setup({ accuses, reply: error });
        const alerts = [];
        window.gameAlert = (text) => alerts.push(text);
        assert.deepEqual(await t.rt.shot(BODY), { ok: false, reason: 'not_dealt' });
        assert.deepEqual(alerts, ["You can't start that now."]);
        assert.deepEqual(t.serverWrites, []);
        assert.equal(t.globals.rounds_left, undefined);
        assert.deepEqual(warned(t), []);
        assert.deepEqual(t.hostile, []);
        assert.deepEqual(await opened(t), []);
        t.rt.uninstall();
    });
}

// Gun fault B: a shot the server answers while the rite screen is up (or still opening). The rounds follow the server;
// nothing is accused or turned until the screen goes. Below, the held accusation is dropped; the X and playing on makes it
// a normal fight, target included (he took no hit). A reload in between gives the same as the X.
const settle = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const LIMIT_MS = 20000;
async function until(cond, what) {
    const end = performance.now() + LIMIT_MS;
    while (!cond()) {
        assert.ok(performance.now() < end, `timed out waiting for ${what}`);
        await new Promise((r) => setTimeout(r, 5));
    }
}
function riteSetup({ accuses, fighting = null, globals: g0 = {}, reply = OK, fightCeilingMs } = {}) {
    globalThis.__riteOpens = [];
    const routes = [];
    const hostileSet = new Set();
    globalThis.__hostileNow = () => [...hostileSet].sort();
    const turned = [];
    const attacked = [];
    const globals = { ...g0 };
    const quests = Object.fromEntries(SUSPECTS.map((s) => [s, { ask: 'x' }]));
    const scenario = {
        social: {
            intelFacts: {},
            deduction: { suspects: SUSPECTS, slots: [{ id: 'access', label: 'Access' }], profiles: [], clues: {}, tiers: [{ at: 0, label: 'Quiet' }],
                quests, shot: { roundsGlobal: 'rounds_left', ...(accuses ? { accuses } : {}) } }
        },
        deductionCase: { quests: SUSPECTS, verdicts: { ded_v: { value: 'guilty', kind: 'accuse' } }, ...(fighting ? { fighting } : {}) }
    };
    const dispatcher = new Dispatcher();
    const emit = dispatcher.emit.bind(dispatcher);
    dispatcher.emit = (name, data) => { if (String(name).startsWith('npc_attacked:')) attacked.push(name.split(':')[1]); return emit(name, data); };
    globalThis.document = { body: { appendChild() {} }, createElement: () => ({ setAttribute() {}, style: {}, remove() {} }), querySelector: () => null };
    let confirmAnswer = null;
    globalThis.window = {
        gameState: { globalVariables: globals },
        gameScenario: scenario,
        eventDispatcher: dispatcher,
        gameAlert() {},
        addEventListener() {},
        removeEventListener() {},
        applyActions: async () => {},
        questLeaveHoldSize: () => 0,
        playerInFight: () => false,
        gameConfirm: () => new Promise((r) => { confirmAnswer = r; }),
        npcHostileSystem: {
            isNPCHostile: (id) => hostileSet.has(id),
            isNPCKO: () => false,
            setNPCHostile: (id, on) => { if (on) { hostileSet.add(id); turned.push(id); } else hostileSet.delete(id); }
        },
        stateSync: {
            nextClientTs: () => 1,
            confirmed: {},
            sync() {},
            async syncConfirmed() { return true; },
            applyServerWrites(answer) { Object.assign(globals, answer.serverGlobals || {}); }
        }
    };
    let riteHeld = null;
    const api = {
        async post(endpoint) {
            const route = endpoint.split('/').pop();
            routes.push(route);
            if (route === 'rite') { if (riteHeld) { const h = riteHeld; riteHeld = null; await h; } return { ok: true, level: 50, max: 100, drift: 0, causes: [], finale: false }; }
            if (route === 'shot') return { ...reply };
            if (route === 'go_below') return { ok: true, trigger: 'wrong_ko', effects: [] };
            return { ok: true };
        }
    };
    const rt = RT.installDeductionRuntime({ scenario, dispatcher, api, idleMs: 20, pollMs: 5, riteTimings: { settleMs: 10, retryMs: 10, ...(fightCeilingMs ? { fightCeilingMs } : {}) } });
    return {
        rt, routes, globals, turned, attacked, hostileSet,
        opens: () => globalThis.__riteOpens,
        holdRite: (pr) => { riteHeld = pr; },
        answerConfirm: (v) => confirmAnswer(v),
        asked: () => confirmAnswer !== null,
        load: async () => { dispatcher.emit('game_loaded', {}); await settle(); }
    };
}
const sorted = (a) => [...a].sort();

for (const accuses of [undefined, 'target']) {
    const named = accuses ? ['ded_t'] : ['ded_m', 'ded_t'];
    test(`fault B, setting ${accuses || 'absent'}: answered behind an open rite screen, the rounds follow and nothing is accused`, async () => {
        const t = riteSetup({ accuses });
        await t.load();
        const h = await t.rt.openRite({ trigger: 'wrong_ko' });
        assert.ok(h && h.isOpen());
        const out = await t.rt.shot(BODY);
        assert.equal(out.ok, true);
        assert.equal(out.dropped, 'rite', 'the gun is told to stay silent');
        assert.equal(t.globals.rounds_left, 2);
        assert.deepEqual(warned(t), []);
        assert.deepEqual(t.turned, []);
        assert.deepEqual(t.attacked, []);
        assert.deepEqual(await opened(t), []);
        t.rt.uninstall();
    });

    test(`fault B, setting ${accuses || 'absent'}: the X and playing on turns the held shot into one normal fight, target included`, async () => {
        const t = riteSetup({ accuses });
        await t.load();
        const h = await t.rt.openRite({ trigger: 'wrong_ko' });
        await t.rt.shot(BODY);
        h.close();
        await settle();
        assert.deepEqual(warned(t), named.map((s) => `ded_kow:${s}`));
        assert.deepEqual(sorted(t.turned), named);
        assert.deepEqual(sorted(t.attacked), named);
        assert.deepEqual(sorted(await opened(t)), named);
        // never two fights for one shot: another screen opened and closed brings nothing more
        const again = await t.rt.openRite({ trigger: 'wrong_ko' });
        again.close();
        await settle();
        assert.deepEqual(sorted(t.turned), named);
        assert.deepEqual(sorted(t.attacked), named);
        t.rt.uninstall();
    });

    test(`fault B, setting ${accuses || 'absent'}: going below drops the held accusation`, async () => {
        const t = riteSetup({ accuses });
        await t.load();
        const h = await t.rt.openRite({ trigger: 'wrong_ko' });
        await t.rt.shot(BODY);
        const below = await t.opens()[0].opts.onGoBelow();
        assert.equal(below.ok, true);
        h.close();
        await settle();
        assert.deepEqual(t.turned, []);
        assert.deepEqual(t.attacked, []);
        assert.deepEqual(warned(t), []);
        t.rt.uninstall();
    });

    test(`fault B, setting ${accuses || 'absent'}: a reload with the shot held behind an X screen plays on as the X does`, async () => {
        // the server holds the accusations the shot opened: the case view lists them as fighting
        const t = riteSetup({ accuses, fighting: named });
        await t.load();
        assert.deepEqual(sorted(t.turned), named);
        // (CF5, minor 7) quietly: npc_attacked is not announced again, so no scene mapped to it replays
        assert.deepEqual(t.attacked, []);
        assert.deepEqual(warned(t), named.map((s) => `ded_kow:${s}`), 'the first-punch warning counts as shown');
        assert.deepEqual(t.opens(), [], 'an X screen does not come back on a reload');
        t.rt.uninstall();
    });
}

// (CF5, MAJOR 2) Rewritten: these two pinned the old rule, where a screen still waiting to open held the shot. Now only a
// drawn screen holds it; a shot during the wait (the fetch, the question) lands as an ordinary shot at once.
test('fault B: a screen still waiting to open holds nothing; the shot lands at once and closing replays nothing', async () => {
    const t = riteSetup();
    await t.load();
    let release;
    t.holdRite(new Promise((r) => { release = r; }));
    const p = t.rt.openRite({ trigger: 'wrong_ko' });
    await until(() => t.routes.includes('rite'), 'the rite fetch');
    const out = await t.rt.shot(BODY);
    assert.equal(out.dropped, undefined, 'the gun fires as usual: flash, sound, damage');
    assert.deepEqual(warned(t), ['ded_kow:ded_m', 'ded_kow:ded_t']);
    assert.deepEqual(t.turned, ['ded_m'], 'the gun turns the target; the runtime the other member');
    release();
    const h = await p;
    assert.ok(h && h.isOpen());
    h.close();
    await settle();
    assert.deepEqual(t.turned, ['ded_m'], 'nothing held, so nothing replayed');
    assert.deepEqual(t.attacked, ['ded_m']);
    t.rt.uninstall();
});

test('fault B: a shot while the "Look now?" question is up lands at once; "Not yet" adds nothing', async () => {
    const t = riteSetup();
    await t.load();
    const p = t.rt.openRite({ trigger: 'wrong_ko', ask: 'Look now?' });
    await until(() => t.asked(), 'the question');
    const out = await t.rt.shot(BODY);
    assert.equal(out.dropped, undefined);
    assert.deepEqual(t.turned, ['ded_m']);
    t.answerConfirm(false);
    assert.equal(await p, null);
    await settle();
    assert.deepEqual(t.turned, ['ded_m']);
    assert.deepEqual(t.attacked, ['ded_m']);
    t.rt.uninstall();
});

test('fault B: a shot while the tide waits starts a fight; the two minutes count from the fill; at the cap the screen opens with no fight behind it and nothing saved', async () => {
    const t = riteSetup({ fightCeilingMs: 300 });
    await t.load();
    let fight = false;
    globalThis.window.playerInFight = () => fight;
    let release;
    t.holdRite(new Promise((r) => { release = r; }));
    const filled = performance.now();
    const p = t.rt.openRite({ trigger: 'tide' });
    await until(() => t.routes.includes('rite'), 'the rite fetch');
    const out = await t.rt.shot(BODY);
    assert.equal(out.dropped, undefined, 'an ordinary shot');
    t.hostileSet.add('ded_t'); // the gun turns the target
    fight = true;              // and the fight is on, for good
    release();
    await settle();
    assert.deepEqual(t.opens(), [], 'the live fight holds the tide screen');
    const h = await p;
    assert.ok(h && h.isOpen(), 'the screen opens at the cap');
    assert.ok(performance.now() - filled >= 300, 'not before the ceiling, counted from the fill');
    assert.equal(t.opens().length, 1);
    assert.deepEqual(t.opens()[0].hostileAtOpen, [], 'no fight running behind the screen');
    assert.equal(t.routes.filter((r) => r === 'settle').length, 0, 'nothing saved as a result');
    t.rt.uninstall();
});

test('fault B: with the tide standing a reload brings the screen back and turns nobody', async () => {
    const t = riteSetup({ fighting: ['ded_t', 'ded_m'], globals: { doom_threshold_rite: true } });
    await t.load();
    await until(() => t.opens().length > 0, 'the tide screen');
    assert.deepEqual(t.turned, []);
    assert.deepEqual(t.attacked, []);
    t.rt.uninstall();
});

// CF6: a failed deal and a shot at a fighter. The server holds no accusation for the calm members in the line and
// says so (members: false), so the browser turns none of them, live or when a held shot is replayed.
const AT_FIGHTER = { ...BODY, target: 'bs_bruiser' };
const LEFT_OUT = { ...OK, members: false };

test('members false: a fighter shot turns nobody and opens nothing', async () => {
    const t = riteSetup({ reply: LEFT_OUT });
    await t.load();
    assert.equal((await t.rt.shot(AT_FIGHTER)).ok, true);
    assert.equal(t.globals.rounds_left, 2);
    assert.deepEqual(warned(t), []);
    assert.deepEqual(t.turned, []);
    assert.deepEqual(t.attacked, []);
    assert.deepEqual(await opened(t), []);
    t.rt.uninstall();
});

test('members false: held behind the rite screen and replayed on its X, still nobody', async () => {
    const t = riteSetup({ reply: LEFT_OUT });
    await t.load();
    const h = await t.rt.openRite({ trigger: 'wrong_ko' });
    assert.equal((await t.rt.shot(AT_FIGHTER)).dropped, 'rite');
    h.close();
    await settle();
    assert.deepEqual(warned(t), []);
    assert.deepEqual(t.turned, []);
    assert.deepEqual(t.attacked, []);
    assert.deepEqual(await opened(t), []);
    t.rt.uninstall();
});

test('fault B: with no rite screen up a shot is as before', async () => {
    const t = riteSetup();
    await t.load();
    const out = await t.rt.shot(BODY);
    assert.equal(out.dropped, undefined);
    assert.deepEqual(warned(t), ['ded_kow:ded_m', 'ded_kow:ded_t']);
    assert.deepEqual(t.turned, ['ded_m'], 'the gun turns the target; the runtime the other member');
    t.rt.uninstall();
});

test('fault B: a reload while the accusation is held brings back the fight or the rite screen, never both, never neither', async () => {
    // X screen (no tide): the screen does not come back, so the fight must. Tide standing: the screen comes back, no fight.
    for (const globals of [{}, { doom_threshold_rite: true }]) {
        const t = riteSetup({ fighting: ['ded_t', 'ded_m'], globals });
        await t.load();
        if (globals.doom_threshold_rite) await until(() => t.opens().length > 0, 'the tide screen');
        else await settle(40);
        const fight = t.turned.length > 0;
        const screen = t.opens().length > 0;
        assert.equal(fight !== screen, true, `exactly one of fight (${fight}) and screen (${screen}), globals ${JSON.stringify(globals)}`);
        t.rt.uninstall();
    }
});

// (CF5, MAJOR 1) A reload while an accused member is away: hidden (walked out, fled), talk closed by a scene, or out of
// their own room. The reload turn waits until they are back; one who never comes back keeps the accusation, calm.
function awayWorld({ hidden = [], closed = false, rooms = {}, walks = {} } = {}) {
    const w = { hidden: new Set(hidden), closed, rooms: { ...rooms }, walks: new Map(Object.entries(walks)) };
    globalThis.window.npcManager = { getNPC: () => null, isHiddenByMapping: (id) => w.hidden.has(id) };
    globalThis.window.talkClosed = { talkClosedByScene: () => w.closed };
    globalThis.window.npcBehaviorManager = {
        walks: w.walks,
        isWalkingOut: (id) => w.walks.get(id)?.dir === 'out',
        getBehavior: (id) => (w.rooms[id] ? { homeRoomId: 'hall', roomId: w.rooms[id] } : null)
    };
    return w;
}

test('away on reload: a hidden accused member stays calm, and is turned once walked back in', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    const w = awayWorld({ hidden: ['ded_t'] });
    await t.load();
    await settle(20);
    assert.deepEqual(t.turned, [], 'hiding: calm');
    window.eventDispatcher.emit('room_entered', { roomId: 'snug' });
    assert.deepEqual(t.turned, [], 'still hidden: still calm');
    w.hidden.delete('ded_t');
    window.eventDispatcher.emit('npc_arrived:ded_t', { npcId: 'ded_t' });
    await settle();
    assert.deepEqual(t.turned, ['ded_t'], 'back: the fight goes on');
    assert.deepEqual(t.attacked, [], 'quietly, as any reload turn');
    window.eventDispatcher.emit('room_entered', { roomId: 'hall' });
    assert.deepEqual(t.turned, ['ded_t'], 'once');
    t.rt.uninstall();
});

test('away on reload: talk closed by a scene holds the turn until the global that opens it', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    const w = awayWorld({ closed: true });
    await t.load();
    await settle(20);
    assert.deepEqual(t.turned, []);
    w.closed = false;
    window.eventDispatcher.emit('global_variable_changed:tide_deep_clear', { name: 'tide_deep_clear', value: true });
    assert.deepEqual(t.turned, ['ded_t']);
    t.rt.uninstall();
});

test('away on reload: out of their own room holds the turn until they are home', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    const w = awayWorld({ rooms: { ded_t: 'cellar' } });
    await t.load();
    await settle(20);
    assert.deepEqual(t.turned, []);
    w.rooms.ded_t = 'hall';
    window.eventDispatcher.emit('room_entered', { roomId: 'hall' });
    assert.deepEqual(t.turned, ['ded_t']);
    t.rt.uninstall();
});

test('away on reload: one who never comes back keeps the accusation open and stays calm', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    awayWorld({ hidden: ['ded_t'] });
    await t.load();
    await settle(20);
    window.eventDispatcher.emit('room_entered', { roomId: 'snug' });
    assert.deepEqual(t.turned, []);
    assert.deepEqual(await opened(t), ['ded_t'], 'the accusation is not lost');
    t.rt.uninstall();
});

test('away on reload: a member not away is turned at once, as before', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    awayWorld();
    await t.load();
    await settle(20);
    assert.deepEqual(t.turned, ['ded_t']);
    t.rt.uninstall();
});

test('respawn load (CF5, minor 4): a fight just lost does not come back; the accusation stays open, calm', async () => {
    const t = riteSetup({ fighting: ['ded_t', 'ded_m'] });
    window.loadIsRespawn = true;
    await t.load();
    await settle(20);
    window.eventDispatcher.emit('room_entered', { roomId: 'hall' });
    assert.deepEqual(t.turned, []);
    assert.deepEqual(t.attacked, []);
    assert.deepEqual(sorted(await opened(t)), ['ded_m', 'ded_t']);
    t.rt.uninstall();
});

test('away on reload: a member walking out (live, not yet saved hidden) stays calm', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    const w = awayWorld({ walks: { ded_t: { dir: 'out' } } });
    await t.load();
    await settle(20);
    assert.deepEqual(t.turned, []);
    w.walks.delete('ded_t'); w.hidden.add('ded_t'); // out of sight, hidden
    window.eventDispatcher.emit('room_entered', { roomId: 'snug' });
    assert.deepEqual(t.turned, []);
    t.rt.uninstall();
});

test('away on reload: walking back in, hostile only after npc_arrived (never mid-walk)', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    const w = awayWorld({ hidden: ['ded_t'] });
    await t.load();
    await settle(20);
    // the walk-in starts: visible, walking
    w.hidden.delete('ded_t'); w.walks.set('ded_t', { dir: 'in' });
    window.eventDispatcher.emit('room_entered', { roomId: 'hall' });
    window.eventDispatcher.emit('global_variable_changed:anything', { name: 'anything', value: 1 });
    assert.deepEqual(t.turned, [], 'not mid-walk');
    // npc_arrived goes out while the walk is still listed; it ends straight after
    window.eventDispatcher.emit('npc_arrived:ded_t', { npcId: 'ded_t' });
    assert.deepEqual(t.turned, [], 'not inside the arrival event');
    w.walks.delete('ded_t');
    await settle();
    assert.deepEqual(t.turned, ['ded_t']);
    assert.deepEqual(t.attacked, []);
    t.rt.uninstall();
});

test('away on reload: one who never returns holds nothing up; the tide screen still opens and nobody turns', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    awayWorld({ hidden: ['ded_t'] });
    await t.load();
    await settle(20);
    const h = await t.rt.openRite({ trigger: 'tide' });
    assert.ok(h && h.isOpen(), 'the rite is not held by the away member');
    h.close();
    await settle();
    assert.deepEqual(t.turned, []);
    t.rt.uninstall();
});

// CF6: the turn for a member who is back waits while the player is in a chat or another minigame, or is busy
for (const [name, start, stop] of [
    ['a minigame open', () => { window.MinigameFramework = { currentMinigame: { mode: 'chat' } }; }, () => { window.MinigameFramework.currentMinigame = null; }],
    ['the player knocked out', () => { window.playerIsKnockedOut = () => true; }, () => { window.playerIsKnockedOut = () => false; }]
]) {
    test(`away on reload: back with ${name}, the turn waits until the player is free and is not lost`, async () => {
        const t = riteSetup({ fighting: ['ded_t'] });
        const w = awayWorld({ hidden: ['ded_t'] });
        await t.load();
        await settle(20);
        start();
        w.hidden.delete('ded_t');
        for (let i = 0; i < 3; i++) window.eventDispatcher.emit('global_variable_changed:in_chat', { name: 'in_chat', value: i });
        await new Promise((r) => setTimeout(r, 80)); // well past idleMs
        assert.deepEqual(t.turned, [], 'not while busy');
        assert.deepEqual(warned(t), []);
        stop();
        await until(() => t.turned.length > 0, 'the turn once free'); // no event: the wait itself retries
        await new Promise((r) => setTimeout(r, 60));
        assert.deepEqual(t.turned, ['ded_t'], 'once');
        assert.deepEqual(t.attacked, []);
        t.rt.uninstall();
    });
}

// CF6: the guards on a put-off turn, and the two ways the rite screen lets go of it
test('away on reload: a member settled while away is not turned on return', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    const w = awayWorld({ hidden: ['ded_t'] });
    await t.load();
    await settle(20);
    assert.equal((await t.rt.searchBody('ded_t', { auto: true })).ok, true);
    w.hidden.delete('ded_t');
    window.eventDispatcher.emit('room_entered', { roomId: 'hall' });
    await settle();
    assert.deepEqual(t.turned, []);
    assert.deepEqual(warned(t), []);
    t.rt.uninstall();
});

test('away on reload: a member knocked out while away is not turned on return', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    const w = awayWorld({ hidden: ['ded_t'] });
    await t.load();
    await settle(20);
    window.npcHostileSystem.isNPCKO = (id) => id === 'ded_t';
    w.hidden.delete('ded_t');
    window.eventDispatcher.emit('room_entered', { roomId: 'hall' });
    await settle();
    assert.deepEqual(t.turned, []);
    assert.deepEqual(warned(t), [], 'no reload turn at all'); // turnOnPlayer alone would still skip the knocked-out
    t.rt.uninstall();
});

test('away on reload: back while the rite screen is up, turned when its X closes it', async () => {
    const t = riteSetup({ fighting: ['ded_t'] });
    const w = awayWorld({ hidden: ['ded_t'] });
    await t.load();
    await settle(20);
    const h = await t.rt.openRite({ trigger: 'wrong_ko' });
    w.hidden.delete('ded_t');
    window.eventDispatcher.emit('room_entered', { roomId: 'hall' });
    assert.deepEqual(t.turned, [], 'not behind the screen');
    h.close();
    assert.deepEqual(t.turned, ['ded_t']);
    t.rt.uninstall();
});

test('a rite screen that throws while opening holds nothing: the next shot lands as usual', async () => {
    const t = riteSetup();
    await t.load();
    const warn = console.warn;
    console.warn = () => {};
    globalThis.__riteThrow = true;
    try { assert.equal(await t.rt.openRite({ trigger: 'wrong_ko' }), null); }
    finally { globalThis.__riteThrow = false; console.warn = warn; }
    const out = await t.rt.shot(BODY);
    assert.equal(out.dropped, undefined, 'the gun fires');
    assert.deepEqual(t.turned, ['ded_m']);
    t.rt.uninstall();
});

test('tide full by the meter (CF5, minor 6): the reload turns nobody, as with the named mark', async () => {
    const t = riteSetup({ fighting: ['ded_t', 'ded_m'], globals: { doom_level: 100 } });
    window.gameScenario.doom = { max: 100 };
    await t.load();
    await settle(20);
    assert.deepEqual(t.turned, []);
    assert.deepEqual(t.attacked, []);
    t.rt.uninstall();
});

test('tide below the meter max: the reload turn is as before', async () => {
    const t = riteSetup({ fighting: ['ded_t'], globals: { doom_level: 99 } });
    window.gameScenario.doom = { max: 100 };
    await t.load();
    await settle(20);
    assert.deepEqual(t.turned, ['ded_t']);
    t.rt.uninstall();
});

// (CF5, minor 10) The two gaps the mutation runs found
test('a second release replays nothing, even with the members calmed in between', async () => {
    const t = riteSetup();
    await t.load();
    const h = await t.rt.openRite({ trigger: 'wrong_ko' });
    await t.rt.shot(BODY);
    h.close();
    await settle();
    assert.deepEqual(sorted(t.turned), ['ded_m', 'ded_t']);
    t.hostileSet.clear(); // calmed (a lost fight, the ceiling)
    const again = await t.rt.openRite({ trigger: 'wrong_ko' });
    again.close();
    await settle();
    assert.deepEqual(sorted(t.turned), ['ded_m', 'ded_t'], 'the held list was emptied by the first release');
    assert.deepEqual(sorted(t.attacked), ['ded_m', 'ded_t']);
    t.rt.uninstall();
});

test('a member who has walked out (ded_fl, fight verdict recorded) is not turned on reload', async () => {
    // ded_v's fight verdict is recorded (the case view's verdicts); the walk-out is saved, still deferred
    const t = riteSetup({ fighting: ['ded_v'], globals: { 'ded_fl:ded_v': true } });
    await t.load();
    await settle(20);
    window.eventDispatcher.emit('room_entered', { roomId: 'hall' });
    assert.deepEqual(t.turned, []);
    assert.deepEqual(t.attacked, []);
    t.rt.uninstall();
});
