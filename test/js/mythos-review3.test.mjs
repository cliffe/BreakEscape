// Mythos review round 3: the offer read from the row, true lines for what is left, one price for the
// panel and the question, the agreed figure as a spending cap, the question's guard, and the glow's cache.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { runPrice, seenMachine, forgetAssistantMemory, assistantWallet, runHail } = await imp('minigames/network-view/hail-runner.js');
const { mythosOffer, offerLeftLine } = await imp('minigames/network-view/network-view-map.js');
const { assistantSettings, MYTHOS_LINES } = await imp('minigames/network-view/mythos.js');
const { mythosGlance } = await imp('systems/mythos-run.js');

const tick = () => new Promise(r => setTimeout(r, 10));

function storage() {
    const m = new Map();
    Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) } });
}

// ----- the offer and its line, from the row -----

const TECHS = { t1: { name: 'T', itemId: 'c1', worksOn: { class: 'x' } } };
/** Machine h: service a with a record taken by hand (Compromised), service b as given. */
function machine(bFindings = []) {
    const row = {
        id: 'h', kind: 'server', scanned: true, services: [{ name: 'a', port: 1 }, { name: 'b', port: 2 }],
        findings: [{ id: 'h.a.1', service: 'a', status: 'confirmed', class: 'x', workedWith: 't1', workedGrant: 'record' }, ...bFindings]
    };
    const view = { hosts: [row], techniques: TECHS };
    return { row, view, seen: seenMachine(view, 'h') };
}

test('1: a paid look never hides the button on a machine with a service showing no findings', { timeout: 15000 }, () => {
    forgetAssistantMemory();
    window.breakEscapeConfig = { gameId: 'r3' };
    storage();
    const s = assistantSettings({ tokens: 6000 });
    const { row, view, seen } = machine();
    window.localStorage.setItem(`mythos-looked:r3:${s.name}:h`, '1');
    assert.deepEqual(mythosOffer(s, view, row, seen), { offer: true, left: { unknown: 'service' } });
    // All of it known and nothing open: taken, paid or not
    const known = machine([{ id: 'h.b.1', service: 'b', status: 'false', class: 'x' }]);
    assert.deepEqual(mythosOffer(s, known.view, known.row, known.seen), { offer: false, left: null });
    // Not scanned: offered, and the line says so
    const bare = { ...row, scanned: false };
    assert.deepEqual(mythosOffer(s, view, bare, seenMachine({ ...view, hosts: [bare] }, 'h')).left, { unknown: 'scan' });
    delete window.breakEscapeConfig;
});

test('2: the lines for what is left are true whether or not a service was checked', { timeout: 15000 }, () => {
    assert.equal(offerLeftLine({ unknown: 'service' }), 'Compromised. A service here shows no findings.');
    assert.equal(offerLeftLine({ unknown: 'scan' }), 'Compromised. It has not been scanned yet.');
    assert.equal(offerLeftLine({ unknown: 'untested' }), 'Compromised. A finding here is still untested.');
    for (const t of Object.values(MYTHOS_LINES)) assert.doesNotMatch(t, /not checked yet/);
});

test('7: only confirmed findings are called vulnerabilities still open', { timeout: 15000 }, () => {
    forgetAssistantMemory();
    const s = assistantSettings({ tokens: 6000 });
    const untested = machine([{ id: 'h.b.1', service: 'b', status: 'unconfirmed', class: 'x' }]);
    const got = mythosOffer(s, untested.view, untested.row, untested.seen);
    assert.deepEqual(got, { offer: true, left: { unknown: 'untested' } });
    assert.equal(offerLeftLine(got.left), 'Compromised. A finding here is still untested.');
    const confirmed = machine([{ id: 'h.b.1', service: 'b', status: 'confirmed', class: 'x' }]);
    const two = mythosOffer(s, confirmed.view, confirmed.row, confirmed.seen);
    assert.deepEqual(two, { offer: true, left: { open: 1 } });
    assert.equal(offerLeftLine(two.left), 'Compromised. One vulnerability here is still open.');
});

test('1/3: a paid look with a service unchecked prices at the balance', { timeout: 15000 }, () => {
    forgetAssistantMemory();
    window.breakEscapeConfig = { gameId: 'r3b' };
    storage();
    const s = assistantSettings({ tokens: 6000 });
    window.localStorage.setItem(`mythos-looked:r3b:${s.name}:h`, '1');
    const row = { id: 'h', kind: 'server', scanned: true, services: [{ name: 'a', port: 1 }, { name: 'b', port: 2 }],
        findings: [{ id: 'h.a.1', service: 'a', status: 'confirmed', class: 'x' }] };
    const sm = seenMachine({ hosts: [row], techniques: TECHS }, 'h');
    assert.deepEqual(runPrice(s, sm.view, sm.row, 'h'), { most: 6000, left: 6000 });
    delete window.breakEscapeConfig;
});

// ----- the panel -----

let asked = [];
const confirmer = () => { asked = []; window.gameConfirm = (text, yes, no, options) => new Promise(resolve => asked.push({ text, resolve })); };
const q = (h, s) => h.view().container.querySelector(s);
const HAIL = '[data-panel-host="web"] [data-hail]';
const meter = (h) => q(h, '[data-panel-host="web"] .nv-hail-meter')?.textContent ?? null;
const statusText = (h) => q(h, '[data-panel-host="web"] .nv-hail-status')?.textContent ?? null;
const uses = (h) => h.calls.filter(c => c[0] === 'technique');
const step = async (h, answer) => { await h.release(answer); await tick(); await settle(); };
const WRONG = { success: false, reason: 'wrong_class' };

function body(n = 3) {
    const b = loadFixture('techniques');
    b.techniques = {};
    for (let i = 1; i <= n; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; if (f.hostId === 'web') Object.assign(f, { status: 'confirmed', needs: [] }); }
    }
    return b;
}
const open = (b, tokens = 12000) => mount(b, { hold: true, params: { assistant: { tokens }, hailGapMs: 0 } });

test('3/9: the meter and the question give one figure, with thousands marked', { timeout: 15000 }, async () => {
    forgetAssistantMemory();
    confirmer();
    const h = await open(body(3));
    assert.equal(meter(h), 'You have 12,000 tokens. A run here costs up to 1,200.');
    q(h, HAIL).click();
    await settle();
    assert.equal(asked[0].text, 'Use Mythos on Web gateway? Up to 1,200 tokens. You have 12,000.');
    asked[0].resolve(false);
    await tick();
    h.end();
    delete window.gameConfirm;
});

test('3: with the most at or above the balance the meter shows the balance alone, the question the price of each step', { timeout: 15000 }, async () => {
    forgetAssistantMemory();
    confirmer();
    const h = await open(body(3), 900);
    assert.equal(meter(h), 'You have 900 tokens');
    q(h, HAIL).click();
    await settle();
    assert.equal(asked[0].text, 'Use Mythos on Web gateway? 800 tokens for the first attack, then 200 for each one after. It stops as soon as one works. Trying all 3 of your attacks once comes to 1,200, or more if one fits two vulnerabilities. You have 900.');
    asked[0].resolve(false);
    await tick();
    h.end();
    delete window.gameConfirm;
});

test('5: a yes never spends past the figure asked, even when more attacks arrive while the question is open', { timeout: 15000 }, async () => {
    forgetAssistantMemory();
    confirmer();
    const h = await open(body(3));
    q(h, HAIL).click();
    await settle();
    assert.equal(asked.length, 1);
    // A fourth card arrives while the question is open: the run could now cost 1,400
    const v = h.view();
    v.view = { ...v.view, techniques: { ...v.view.techniques, a4: { name: 'Attack 4', summary: '', itemId: 'card_4' } } };
    asked[0].resolve(true);
    await tick();
    await settle();
    for (let i = 0; i < 3; i++) await step(h, WRONG);
    await tick();
    await settle();
    assert.equal(asked.length, 1, 'asked once');
    assert.equal(uses(h).length, 3);
    assert.equal(assistantWallet(v.assistant).left(), 12000 - 1200);
    assert.equal(statusText(h), 'Stopped: going on would cost more than the 1,200 tokens you agreed to. Your attacks still work: pick one and press Run.');
    h.end();
    delete window.gameConfirm;
});

test('5: runHail with a cap stops before the attack that would go past it', { timeout: 15000 }, async () => {
    forgetAssistantMemory();
    const h = await open(body(3));
    const v = h.view();
    const run = runHail(v, 'web', { cap: 1000 });
    await tick();
    await settle();
    for (let i = 0; i < 2; i++) await step(h, WRONG);
    assert.equal(await run, 'out');
    assert.equal(uses(h).length, 2);
    assert.equal(assistantWallet(v.assistant).left(), 11000);
    h.end();
});

test('6: a question that fails before it is shown leaves the button working', { timeout: 15000 }, async () => {
    forgetAssistantMemory();
    confirmer();
    const h = await open(body(3));
    const v = h.view();
    const rows = v.allRows;
    const warn = console.warn;
    console.warn = () => {};
    v.allRows = () => { throw new Error('boom'); };
    try { v.hailPress('web'); } catch (e) { /* before the fix the throw came out here */ }
    await tick();
    v.allRows = rows;
    console.warn = warn;
    v.hailPress('web');
    await settle();
    assert.equal(asked.length, 1, 'the next press asks');
    asked[0].resolve(false);
    await tick();
    h.end();
    delete window.gameConfirm;
});

// ----- the glow -----

test('8: the glance is worked out once per view, and again when the view or the marks change', { timeout: 15000 }, () => {
    forgetAssistantMemory();
    window.gameScenario = { networkView: { assistant: { tokens: 6000 } } };
    let reads = 0;
    const make = (findings) => {
        const row = { id: 'h', kind: 'server', scanned: true, services: [{ name: 'a', port: 1 }], findings };
        return { get hosts() { reads += 1; return [row]; }, techniques: TECHS };
    };
    const views = new Map([['l1', make([{ id: 'h.a.1', service: 'a', status: 'confirmed', class: 'x' }])]]);
    const saved = window.networkLinks;
    window.networkLinks = { list: () => [...views.keys()].map(id => ({ id })), lastView: (id) => views.get(id) ?? null };
    try {
        assert.equal(mythosGlance('h'), 'reach');
        const after = reads;
        assert.ok(after > 0);
        assert.equal(mythosGlance('h'), 'reach');
        assert.equal(mythosGlance('h'), 'reach');
        assert.equal(reads, after, 'no work redone on a tick with nothing changed');
        // The marks change: worked out again
        forgetAssistantMemory();
        assert.equal(mythosGlance('h'), 'reach');
        assert.ok(reads > after);
        // A new view: taken now (a record won by hand, all known)
        views.set('l1', make([{ id: 'h.a.1', service: 'a', status: 'confirmed', class: 'x', workedWith: 't1', workedGrant: 'record' }]));
        assert.equal(mythosGlance('h'), 'taken');
        // The link drops, then comes back with no view yet
        views.clear();
        assert.equal(mythosGlance('h'), 'none');
        views.set('l1', null);
        assert.equal(mythosGlance('h'), 'none');
    } finally {
        window.networkLinks = saved;
        delete window.gameScenario;
    }
});
