// Mythos's step up to admin: on a machine held as an ordinary user, and only for a mistake the player
// has found there. The run is driven through the scene's own cast, view and requests; the server is a
// fake ApiClient shaped like the contract.
// Run with: node test/js/mythos-step-up.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mount, settle, imp } from './support/network-view-harness.mjs';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
let pcSource = read('systems/pc-sessions.js');
for (const [from, file] of [["'../utils/sync-before-fetch.js'", 'utils/sync-before-fetch.js'], ["'./mfa-client.js'", 'systems/mfa-client.js'], ["'./helpdesk-client.js'", 'systems/helpdesk-client.js']]) {
    pcSource = pcSource.split(from).join(`'${dataUrl(read(file))}'`);
}
const { PcSessions } = await import(dataUrl(pcSource));

const { logFor } = await imp('minigames/network-view/terminal-format.js');
const { forgetAssistantMemory, assistantWallet, whatLeft, runPrice, owesLooking, seenMachine } = await imp('minigames/network-view/hail-runner.js');
const { stepUpFindings, stepUpRuns } = await imp('minigames/network-view/mythos-step-up.js');
const { mythosOffer } = await imp('minigames/network-view/network-view-map.js');
const { assistantSettings, ASSISTANT_DEFAULTS } = await imp('minigames/network-view/mythos.js');
const { mythosReach, mythosGlance, mythosStepUp } = await imp('systems/mythos-run.js');

const NAME = ASSISTANT_DEFAULTS.name;
const PC = 'fd-desk-01';
const clone = (v) => JSON.parse(JSON.stringify(v));
const SESSION = { username: 'desk', displayName: 'Front Desk', via: 'password' };
const LOOK = [{ via: 'sudo', shape: 'sudo_rule', rule: '(root) NOPASSWD: /opt/deskbook/bin/dbctl *' }];
const find = (n, over = {}) => ({
    id: `${PC}.this_machine.m${n}`, alias: `f${n}`, hostId: PC, service: 'this_machine', local: true,
    summary: 'Something here looks out of place. Confirm it to see what.', status: 'unconfirmed', kindHidden: true, ...over
});
const CARDS = { local_misconfig: { itemId: 'card_local', name: 'Local misconfiguration' }, other: { itemId: 'card_other', name: 'Other trick' } };

function body({ local = null, session = SESSION, techniques = CARDS, hints = null, findings = null } = {}) {
    const row = { id: PC, kind: 'pc', name: 'Front desk PC', host: 'FD-DESK-01', ...(session ? { session: { ...session } } : {}),
        ...(findings ? { findings: clone(findings) } : {}), ...(local ? { localFindings: clone(local) } : {}) };
    return {
        localLook: true, ...(hints ? { techniqueHints: hints } : {}), techniques: clone(techniques),
        footholds: [{ id: 'fh1', via: 'network', name: 'Office LAN', itemId: 'implant', sourceId: 'port_a',
            network: { id: 'lan', name: 'Office LAN' }, hosts: [row] }]
    };
}

const rowOf = (b) => b.footholds[0].hosts[0];
const setFinding = (b, id, change) => { Object.assign(rowOf(b).localFindings.find(f => f.id === id), change); };

/**
 * A server on `b`: a Test confirms (`tests`: finding id -> 'false' | 'refused'), a Run wins with the
 * card in `wins`, else says wrong kind (`lost`: the reply never arrives).
 */
function serve(h, b, { wins = 'card_local', tests = {}, lost = false, onTest = null, onRun = null } = {}) {
    h.confirms = [];
    h.runs = [];
    window.ApiClient.networkConfirm = async (id, params) => {
        h.confirms.push([id, params]);
        onTest?.();
        if (tests[params.findingId] === 'refused') return { success: false, reason: 'refused' };
        const status = tests[params.findingId] === 'false' ? 'false' : 'confirmed';
        setFinding(b, params.findingId, { status, kindHidden: false });
        return { success: true, finding: clone(rowOf(b).localFindings.find(f => f.id === params.findingId)) };
    };
    window.ApiClient.networkTechnique = async (id, params) => {
        h.runs.push([id, params]);
        onRun?.();
        if (lost) throw new Error('network');
        if (params.itemId !== wins) return { success: false, reason: 'wrong_class' };
        setFinding(b, params.findingId, { used: true, workedWith: 'local_misconfig', workedGrant: 'session' });
        rowOf(b).session.access = 'admin';
        return { success: true, grant: 'session', session: { pcId: PC, access: 'admin' }, finding: clone(rowOf(b).localFindings.find(f => f.id === params.findingId)) };
    };
}

async function open(b, { tokens = 12000, look = null, skin = 'cli', ...server } = {}) {
    forgetAssistantMemory();
    const h = await mount(b, { params: { assistant: { tokens }, hailGapMs: 0, skin } });
    const sessions = new PcSessions();
    window.eventDispatcher = { emit: (n, d) => h.events.push([n, d]) };
    window.ApiClient.logout = async () => ({});
    if (rowOf(b).session) sessions.load({ [PC]: { npcId: 'desk', ...rowOf(b).session, ...(look ? { look } : {}) } }, [PC]);
    window.pcSessions = sessions;
    window.keyring = { refresh: async () => {} };
    window.gameScenario = { networkView: { assistant: { tokens } } };
    h.scene = h.view();
    h.body = b;
    h.scene.redraw();
    serve(h, b, server);
    return h;
}

async function cast(h) {
    h.scene.castTarget = PC;
    h.scene.startCast();
    await h.scene.castRun;
    await settle();
}

const lines = (h) => (logFor(h.scene.footholdId)?.lines || []).map(l => l.map(s => s.text).join(''));
const said = (h) => lines(h).filter(t => t.startsWith(`${NAME}: `) || t.startsWith(`${NAME} is `));
const spent = (h, tokens = 12000) => tokens - assistantWallet(h.scene.assistant).left();
const settingsFor = (tokens = 12000) => assistantSettings({ tokens });

/** Every Mythos answer about the machine, as data: offer, left, price, owing, the button and the reach. */
async function answers(h, tokens = 12000) {
    const s = settingsFor(tokens);
    const { view, row } = seenMachine(h.scene.view, PC, h.scene.kindShown);
    const offer = mythosOffer(s, view, row, { view, row });
    const button = [...h.scene.container.querySelectorAll('[data-hail], [data-hail-status], .nv-runbar')].map(e => e.outerHTML).join('');
    return {
        offer, left: whatLeft(s, view, row), price: runPrice(s, view, row, PC), owes: owesLooking(s, PC, row, view),
        button, glance: mythosGlance(PC), reach: await mythosReach(PC), stepUp: mythosStepUp(PC)
    };
}

test.after(() => window.MinigameFramework?.endMinigame?.(false, null));

test('an unfound weakness: every word, offer, price, glow and reply is a clean machine\'s, with the look lines in the page', async () => {
    const seen = [];
    for (const look of [null, LOOK]) {
        const h = await open(body({ local: [] }), { look });
        const a = await answers(h);
        await cast(h);
        seen.push({ a, said: said(h), spent: spent(h), confirms: h.confirms, runs: h.runs });
    }
    const h = await open(body());
    const a = await answers(h);
    await cast(h);
    seen.push({ a, said: said(h), spent: spent(h), confirms: h.confirms, runs: h.runs });
    assert.deepEqual(seen[1], seen[0]);
    assert.deepEqual(seen[2], seen[0]);
    assert.deepEqual(seen[0].a.left, { state: 'session', unknown: null, open: 0 });
    assert.equal(seen[0].a.offer.offer, false);
    assert.equal(seen[0].a.reach.session, true);
    assert.equal(seen[0].a.price, null);
    assert.equal(seen[0].spent, 0);
    assert.match(seen[0].said.join(' '), /already/i);
});

test('nothing to step up with: a settings find, a used, false or fixed one, admin already, a locked session', async () => {
    const cases = {
        settings: body({ local: [find(1, { status: 'confirmed', used: true, lines: ['password = x'] })] }),
        settingsUnused: body({ local: [find(1, { status: 'confirmed', lines: ['password = x'] })] }),
        used: body({ local: [find(1, { status: 'confirmed', used: true, workedWith: 'local_misconfig' })] }),
        false: body({ local: [find(1, { status: 'false' })] }),
        fixed: body({ local: [find(1, { status: 'confirmed', fixed: true })] }),
        admin: body({ local: [find(1)], session: { ...SESSION, access: 'admin' } }),
        locked: body({ local: [find(1)], session: { ...SESSION, locked: true } })
    };
    for (const [name, b] of Object.entries(cases)) {
        assert.deepEqual(stepUpFindings(rowOf(b), { view: b.footholds[0] }), [], name);
        const h = await open(b);
        const a = await answers(h);
        assert.equal(a.offer.offer, false, name);
        assert.equal(a.stepUp, false, name);
        await cast(h);
        assert.deepEqual([h.confirms.length, h.runs.length, spent(h)], [0, 0, 0], name);
    }
});

test('a role without the assistant: nothing is offered', async () => {
    const h = await open(body({ local: [find(1)] }));
    const { view, row } = seenMachine(h.scene.view, PC);
    assert.deepEqual(whatLeft(null, view, row), { state: 'session', unknown: null, open: 0 });
    window.gameScenario = { networkView: {} };
    assert.equal(mythosStepUp(PC), false);
});

test('untested, then won: tested first, 400 once and 800, with pc in both requests', async () => {
    const h = await open(body({ local: [find(1)] }));
    const a = await answers(h);
    assert.equal(a.offer.offer, true);
    assert.deepEqual(a.offer.left, { stepUp: 'Front desk PC' });
    assert.equal(a.left.state, 'stepup');
    assert.equal(a.owes, true);
    assert.equal(a.price.looking, true);
    assert.equal(a.price.most, 400 + 800 + 200);
    assert.equal(a.stepUp, true);
    assert.equal(a.reach.session, undefined);
    assert.equal(a.reach.ok, true);
    await cast(h);
    assert.deepEqual(h.confirms.map(c => c[1]), [{ findingId: find(1).id, pc: PC }]);
    assert.equal(h.runs.length, 1);
    assert.equal(h.runs[0][1].pc, PC);
    assert.equal(spent(h), 400 + 800);
    assert.ok(said(h).some(t => t.startsWith(`${NAME} is in as admin on Front desk PC.`)), said(h).join('\n'));
    assert.equal(h.scene.view.footholds, undefined);
    assert.equal(h.scene.view.hosts.find(r => r.id === PC).session.access, 'admin');
    assert.equal((await answers(h)).offer.offer, false);
});

test('a wrong attack then the right one: 400, 800, 200, and no line names what works', async () => {
    const h = await open(body({ local: [find(1)] }), { wins: 'card_other' });
    await cast(h);
    assert.deepEqual(h.runs.map(r => r[1].itemId), ['card_local', 'card_other']);
    assert.equal(spent(h), 400 + 800 + 200);
    assert.ok(said(h).some(t => t.startsWith(`${NAME} is in as admin`)), said(h).join('\n'));
    const before = said(h).slice(0, said(h).findIndex(t => /Local misconfiguration/.test(t)));
    assert.ok(!before.join(' ').includes('Other trick'), before.join('\n'));
});

test('nothing fits the untested find (no card held): nothing is offered or charged', async () => {
    const h = await open(body({ local: [find(1)], techniques: {} }));
    assert.equal((await answers(h)).offer.offer, false);
    await cast(h);
    assert.deepEqual([h.confirms.length, h.runs.length, spent(h)], [0, 0, 0]);
});

test('every attack misses: it never says the machine is not compromised', async () => {
    const h = await open(body({ local: [find(1)] }), { wins: 'none' });
    await cast(h);
    assert.equal(h.runs.length, 2);
    assert.ok(!said(h).join(' ').includes('Not compromised'), said(h).join('\n'));
    assert.match(said(h).at(-1), /Nothing/);
    assert.ok(said(h).some(t => /Nothing more got in/.test(t)), 'the log says the same as the panel');
    assert.ok(!said(h).some(t => /Nothing got in/.test(t)), 'it already has a way in');
});

test('a false find: tested, said, no attack', async () => {
    const h = await open(body({ local: [find(1)] }), { tests: { [find(1).id]: 'false' } });
    await cast(h);
    assert.deepEqual([h.confirms.length, h.runs.length, spent(h)], [1, 0, 400]);
    assert.ok(!said(h).join(' ').includes('Not compromised'), said(h).join('\n'));
});

test('a refused test: plain words, no attack', async () => {
    const h = await open(body({ local: [find(1)] }), { tests: { [find(1).id]: 'refused' } });
    await cast(h);
    assert.deepEqual([h.confirms.length, h.runs.length], [1, 0]);
    assert.ok(spent(h) <= 400);
});

test('too few tokens: nothing is sent', async () => {
    const h = await open(body({ local: [find(1)] }), { tokens: 1000 });
    assert.equal((await answers(h, 1000)).reach.reason, 'no_tokens');
    await cast(h);
    assert.deepEqual([h.confirms.length, h.runs.length, spent(h, 1000)], [0, 0, 0]);
});

test('looking already paid, or already tested: no looking charge', async () => {
    // A refused test pays the looking; the next run on that machine does not
    const h = await open(body({ local: [find(1)] }), { tests: { [find(1).id]: 'refused' } });
    await cast(h);
    assert.equal(spent(h), 400);
    assert.equal((await answers(h)).price.looking, undefined);
    serve(h, h.body);
    h.scene._castStarted = false;
    await cast(h);
    assert.equal(spent(h), 400 + 800);

    const t = await open(body({ local: [find(1, { status: 'confirmed', kindHidden: false })] }));
    const a = await answers(t);
    assert.equal(a.owes, false);
    assert.equal(a.price.most, 1000);
    await cast(t);
    assert.deepEqual([t.confirms.length, spent(t)], [0, 800]);
});

test('Stop after the test: no attack is sent', async () => {
    let h = null;
    h = await open(body({ local: [find(1)] }), { onTest: () => { h.scene.hail.stopped = true; } });
    await cast(h);
    assert.deepEqual([h.confirms.length, h.runs.length, spent(h)], [1, 0, 400]);
});

test('a lost reply: the attack is not charged and the run ends', async () => {
    const h = await open(body({ local: [find(1)] }), { lost: true });
    await cast(h);
    assert.equal(h.runs.length, 1);
    assert.equal(spent(h), 400);
});

test('a hidden kind is never shown before its test', async () => {
    const b = body({ local: [find(1, { family: 'sudo_rule' })], hints: 'ask' });
    const h = await open(b);
    const a = await answers(h);
    const runs = stepUpRuns(h.scene.view, rowOf(b), { kindShown: new Set() });
    assert.equal(runs.length, 2);
    assert.ok(!JSON.stringify([a.offer, a.left, a.price, a.button]).includes('sudo'));
    await cast(h);
    const first = said(h).findIndex(t => /admin/.test(t));
    assert.ok(!said(h).slice(0, first).join(' ').toLowerCase().includes('sudo'), said(h).join('\n'));
});

test('on a held machine the findings found from outside are left alone', async () => {
    const outside = [{ id: `${PC}.web.v1`, alias: 'f9', hostId: PC, service: 'web', summary: 'Old version', status: 'unconfirmed' }];
    const h = await open(body({ local: [find(1)], findings: outside }));
    await cast(h);
    assert.deepEqual(h.confirms.map(c => c[1].findingId), [find(1).id]);
    assert.ok(h.runs.every(r => r[1].findingId === find(1).id));
    assert.ok(!said(h).join(' ').includes('Old version'));
});
