// Mythos, review round 3 (REVIEW_MYTHOS3.md): a machine waiting on a need, the "Next:" line and the
// looked marks, the down-network refusal, the glow before any view is fetched, the record win line,
// and a looked mark on a service whose findings change.
// Run with: node test/js/mythos-review5.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mount, loadFixture, imp } from './support/network-view-harness.mjs';
import { mythosTmp, thing } from './mythos-harness.mjs';

const HR = await imp('minigames/network-view/hail-runner.js');
const { mythosOffer, nextStep } = await imp('minigames/network-view/network-view-map.js');
const { assistantSettings, fillLine } = await imp('minigames/network-view/mythos.js');
const { logFor } = await imp('minigames/network-view/terminal-format.js');
const RUN = await imp('systems/mythos-run.js');
const cast = await mythosTmp();
const C = await cast.imp('systems/mythos-cast.js');

const s = assistantSettings({ tokens: 6000 });
const fresh = () => HR.forgetAssistantMemory();
const flush = () => new Promise((r) => setTimeout(r, 0));
const tech = { t1: { name: 'T', itemId: 'c1', worksOn: { class: 'x' } } };
const NEED = { kind: 'item', label: 'printer manual', met: false };
const LINE = 'Not yet: You need the printer manual first. Nothing spent.';
const finding = (id, extra = {}) => ({ id, service: 'a', status: 'confirmed', class: 'x', ...extra });
const machine = (findings, extra = {}) => ({ id: 'h', kind: 'server', scanned: true, services: [{ name: 'a', port: 1 }], findings, ...extra });
const left = (row, techniques = tech) => {
    const view = { hosts: [row], techniques };
    const seen = HR.seenMachine(view, row.id);
    return HR.whatLeft(s, seen.view, seen.row);
};

test('1: only a vulnerability waiting on a need: "waits", with no offer and no price', () => {
    fresh();
    const row = machine([finding('h.a.1', { needs: [NEED] })]);
    const view = { hosts: [row], techniques: tech };
    const seen = HR.seenMachine(view, 'h');
    assert.equal(left(row).state, 'waits');
    assert.equal(left(row).need, 'You need the printer manual first.');
    assert.equal(mythosOffer(s, view, row, seen).offer, false);
    assert.equal(HR.runPrice(s, seen.view, seen.row, 'h'), null);
    assert.equal(HR.nothingLeft(s, view, row), true);
    // Met: everything returns
    const met = machine([finding('h.a.1', { needs: [{ ...NEED, met: true }] })]);
    assert.equal(left(met).state, 'open');
});

test('1: anything else still to do wins over "waits", and a held session over all', () => {
    fresh();
    const waiting = finding('h.a.1', { needs: [NEED] });
    assert.equal(left(machine([waiting], { scanned: false })).state, 'scan');
    assert.equal(left(machine([waiting], { services: [{ name: 'a', port: 1 }, { name: 'b', port: 2 }] })).state, 'service');
    assert.equal(left(machine([waiting, finding('h.a.2', { status: 'unconfirmed' })])).state, 'untested');
    assert.equal(left(machine([waiting, finding('h.a.2')])).state, 'open');
    assert.equal(left(machine([waiting], { session: { via: 'technique', openHere: true } })).state, 'session');
    // With no attack held, meeting the need would open nothing
    assert.equal(left(machine([waiting]), {}).state, 'nothing');
});

function body() {
    const b = loadFixture('techniques');
    b.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' } };
    delete b.techniqueHints;
    const f = b.footholds[0];
    for (const row of [f, ...f.networks].flatMap(x => x.hosts)) {
        for (const x of row.findings) { delete x.fits; Object.assign(x, { status: 'confirmed', needs: [] }); }
    }
    return b;
}
const webOf = (b) => [b.footholds[0], ...b.footholds[0].networks].flatMap(x => x.hosts).find(r => r.id === 'web');
const waitingBody = (label = NEED.label) => {
    const b = body();
    for (const f of webOf(b).findings) f.needs = [{ ...NEED, label }];
    return b;
};
const open = (b) => mount(b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0 } });
const said = (h) => (logFor(h.view().footholdId)?.lines || []).map(l => l.map(x => x.text).join('')).join('\n');
const inScenario = async (fn) => {
    window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
    try { return await fn(); } finally { delete window.gameScenario; }
};

/** The room's cast with a stubbed network side: `reach` is what mythosReach answers. */
async function tapWith(reach, extra = {}) {
    const w = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' }).window;
    const out = { opened: [], lines: [] };
    const printer = thing('printer', { networkHost: 'web', name: 'Web gateway' });
    w.rooms = { office: { objects: { printer } } };
    w.player = { x: 90, y: 100 };
    w.setInterval = () => 1;
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: false });
    w.gameAlert = (text) => out.lines.push(text);
    w.pcSessions = { has: () => false };
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens: 12000 }),
        mythosReach: async () => reach,
        mythosOpen: async (o) => { out.opened.push(o); },
        ...extra
    };
    const fx = { later: () => {}, showCry: () => () => {}, playSignal: async (sc, from, to, opts) => !opts.abort() };
    const c = C.installMythosCast({ api, scene: null, w, doc: w.document, fx });
    c.arm();
    c.handleTap({ objects: [printer], people: false, inReach: () => true, walk: () => true });
    await flush(); await flush();
    return out;
}

for (const [label, line] of [[NEED.label, LINE], ['', 'Not yet. Nothing spent.']]) {
    test(`1: the tap and the run's opening say "${line}"`, { timeout: 15000 }, async () => {
        fresh();
        const h = await open(waitingBody(label));
        assert.equal(h.view().container.querySelector('[data-panel-host="web"] [data-hail]'), null, 'no button');
        await HR.runHail(h.view(), 'web');
        assert.ok(said(h).includes(`Mythos: ${line}`), said(h));
        assert.equal(h.view().hail.message, line);
        h.end();
        await inScenario(async () => {
            assert.equal(RUN.mythosGlance('web'), 'taken', 'no glow');
            const tap = await tapWith(await RUN.mythosReach('web'));
            assert.deepEqual(tap.lines, [line]);
            assert.equal(tap.opened.length, 0);
        });
    });
}

test('2: "Next:" counts a saved looked mark; the button to look again is still there', { timeout: 15000 }, async () => {
    fresh();
    const b = body();
    const web = webOf(b);
    web.findings = [];
    const h = await open(b);
    const next = () => h.view().container.querySelector('[data-panel-host="web"] .nv-next').textContent;
    assert.match(next(), /^Next: look for vulnerabilities on /);
    for (const svc of web.services) HR.markLooked(h.view().assistant, 'web', svc.name);
    h.view().redraw();
    assert.doesNotMatch(next(), /look for vulnerabilities/);
    assert.ok(h.view().container.querySelector('[data-panel-host="web"] .network-check'));
    h.end();
});

/** `web` drawn on a network whose link is down; `sweep` adds an up network still to sweep. */
function downBody(sweep) {
    const b = body();
    const f = b.footholds[0];
    const web = webOf(b);
    f.hosts = f.hosts.filter(r => r.id !== 'web');
    f.networks = [{ id: 'lab_net', name: 'Lab network', route: 'down', hosts: [web] },
        ...(sweep ? [{ id: 'far_net', name: 'Far', swept: false, hosts: [] }] : [])];
    return b;
}
const reachOn = async (b) => {
    fresh();
    const h = await open(b);
    h.end();
    return inScenario(() => RUN.mythosReach('web'));
};

test('3: neither a slow link nor a network to sweep: the named "No route"', { timeout: 15000 }, async () => {
    assert.deepEqual(await reachOn(downBody(false)), { ok: false, reason: 'no_route', network: 'Lab network' });
});

test('3: a network still to sweep gets its free scan, without claiming the machine is off the map', { timeout: 15000 }, async () => {
    const got = await reachOn(downBody(true));
    assert.equal(got.ok, true);
    assert.equal(got.unseen, undefined);
    assert.ok(got.price);
});

test('3: a slow second link gets "No answer yet", not "No route"', { timeout: 15000 }, async () => {
    fresh();
    const h = await open(downBody(false));
    h.end();
    const real = window.networkLinks;
    const first = real.list()[0];
    window.networkLinks = {
        reachLimitMs: 30, sync: async () => {}, list: () => [first, { id: 'slow_one' }],
        view: (id, o) => (id === 'slow_one' ? new Promise(() => {}) : real.view(id, o))
    };
    try {
        assert.deepEqual(await inScenario(() => RUN.mythosReach('web')), { ok: false, reason: 'slow' });
    } finally {
        window.networkLinks = real;
    }
});

/** A stand-in for the links: views arrive only when fetched. */
function links(ids, answer) {
    const views = new Map();
    const calls = [];
    return {
        calls, views,
        list: () => ids.map(id => ({ id })),
        lastView: (id) => views.get(id) ?? null,
        sync: async () => {},
        view: async (id) => { calls.push(id); const v = answer(id); if (v) views.set(id, v); return v ? { ok: true, view: v } : { ok: false, reason: 'error' }; }
    };
}
const done = () => ({ hosts: [machine([], { id: 'web' })], networks: [{ id: 'far', swept: false, hosts: [] }] });

test('4: no view yet: no glow; fetching once brings the glow to follow the view', async () => {
    fresh();
    const real = window.networkLinks;
    const l = links(['f1'], done);
    window.networkLinks = l;
    try {
        await inScenario(async () => {
            HR.markLooked(s, 'web', 'a');
            assert.equal(RUN.mythosGlance('web'), 'none');
            assert.equal(RUN.mythosGlance('other'), 'none');
            await Promise.all([RUN.mythosFetch(), RUN.mythosFetch()]);
            assert.equal(RUN.mythosGlance('web'), 'taken');
            assert.equal(RUN.mythosGlance('other'), 'maybe');
            await RUN.mythosFetch();
            assert.deepEqual(l.calls, ['f1'], 'one fetch, none once a view is held');
        });
    } finally {
        window.networkLinks = real;
    }
});

test('4: a failed fetch leaves no glow', async () => {
    const real = window.networkLinks;
    window.networkLinks = links(['f1'], () => null);
    try {
        await inScenario(async () => {
            await RUN.mythosFetch();
            assert.equal(RUN.mythosGlance('web'), 'none');
        });
    } finally {
        window.networkLinks = real;
    }
});

test('4: turning Mythos mode on asks for the views', async () => {
    let fetched = 0;
    await tapWith({ ok: false, reason: 'slow' }, { mythosFetch: async () => { fetched += 1; } });
    assert.equal(fetched, 1);
});

test('5: the record win lines say what "it" was', () => {
    assert.equal(fillLine('wonRecord', { machine: 'Label printer' }),
        'Got what Label printer was giving away. The vulnerability that worked is marked in its panel.');
    assert.equal(fillLine('wonRecord', { machine: 'Label printer' }, 1),
        'Pulled it all off Label printer. The vulnerability that worked is marked in its panel. Naturally.');
});

test('6: a looked mark does not hide a finding that appears on the service later', () => {
    fresh();
    HR.markLooked(s, 'h', 'a');
    assert.equal(left(machine([])).state, 'nothing');
    assert.equal(left(machine([finding('h.a.1')])).state, 'open');
    assert.equal(left(machine([finding('h.a.1', { status: 'unconfirmed' })])).state, 'untested');
    const row = machine([finding('h.a.1')], { kind: 'device' });
    assert.match(nextStep({ hosts: [row], techniques: tech }, row, null, { checked: () => true }), /pick the attack/);
});

test('the next step for a mistake on the machine itself names the goal', () => {
    const say = (fs, session, techniques = tech) => { const row = machine(fs, { kind: 'pc', session }); return nextStep({ hosts: [row], techniques }, row, null, { checked: () => true }); };
    const own = finding('h.a.1', { local: true });
    assert.match(say([own], { access: 'user' }), /^Next: become the administrator of .+\.$/);
    assert.doesNotMatch(say([own], { access: 'admin' }), /become the administrator/);
    assert.match(say([own, finding('h.a.2')], { access: 'user' }), /pick the attack/, 'a network finding as well');
    assert.match(say([own], { access: 'user' }, {}), /no attacks yet/);
    assert.doesNotMatch(say([], { access: 'user' }), /administrator/, 'nothing found: nothing said');
});
