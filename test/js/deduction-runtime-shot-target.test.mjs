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
    .split("'./social-intel.js'").join(`'${dataUrl(read('systems/social-intel.js').split("'./global-writer.js'").join(`'${writerUrl}'`))}'`);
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
