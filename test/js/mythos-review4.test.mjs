// Mythos, review round 2 (REVIEW_MYTHOS2.md): one answer to "what is left on this machine"
// (hail-runner.js whatLeft) behind the panel's button, the room's glow, the tap's reply and the price,
// with a saved per-service "looked" mark set by any answered check. Then the four minors, and a table
// that walks every state and asserts that the four agree.
// Run with: node test/js/mythos-review4.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mount, loadFixture, imp } from './support/network-view-harness.mjs';
import { mythosTmp, thing } from './mythos-harness.mjs';

const HR = await imp('minigames/network-view/hail-runner.js');
const { mythosOffer } = await imp('minigames/network-view/network-view-map.js');
const { assistantSettings, fillLine, MYTHOS_LINES, MYTHOS_VARIANTS } = await imp('minigames/network-view/mythos.js');
const { checkTarget } = await imp('minigames/network-view/ops-model.js');
const { mythosReach, mythosGlance } = await imp('systems/mythos-run.js');
const cast = await mythosTmp();
const C = await cast.imp('systems/mythos-cast.js');

// Saved marks live in this game's storage, as in the browser
const store = new Map();
Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }
});
window.breakEscapeConfig = { ...(window.breakEscapeConfig || {}), gameId: 'g4' };
const fresh = () => { HR.forgetAssistantMemory(); store.clear(); };
const s = assistantSettings({ tokens: 6000 });
const paidKey = (host) => `mythos-looked:g4:${s.name}:${host}`;

const flush = () => new Promise((r) => setTimeout(r, 0));
const tech = { t1: { name: 'T', itemId: 'c1', worksOn: { class: 'x' } } };
const two = (grant) => ({ id: 'h', kind: 'server', scanned: true, services: [{ name: 'a', port: 1 }, { name: 'b', port: 2 }],
    findings: [{ id: 'h.a.1', service: 'a', status: 'confirmed', class: 'x', workedWith: 't1', ...(grant ? { workedGrant: grant } : {}) }] });
const agree = (view, row) => {
    const seen = HR.seenMachine(view, row.id);
    return { offer: mythosOffer(s, view, row, seen).offer, price: HR.runPrice(s, seen.view, seen.row, row.id), state: HR.whatLeft(s, seen.view, seen.row).state };
};

for (const grant of ['credential', 'record']) {
    test(`major: a paid look with service b never checked keeps a ${grant} machine offered, priced and not taken`, () => {
        fresh();
        const row = two(grant);
        const view = { hosts: [row], techniques: tech };
        store.set(paidKey('h'), '1');
        const got = agree(view, row);
        assert.equal(got.state, 'service');
        assert.equal(got.offer, true);
        assert.deepEqual(got.price, { most: 6000, left: 6000 });
        assert.equal(HR.nothingLeft(s, view, row), false);
        // Once b has been looked at (by anyone), nothing is left: no button, no price
        HR.markLooked(s, 'h', 'b');
        assert.deepEqual(agree(view, row), { offer: false, price: null, state: 'nothing' });
    });
}

test('major: a machine with no win, every service looked at and clean: nothing left, no price', () => {
    fresh();
    const row = { id: 'd', kind: 'device', scanned: true, services: [{ name: 'a', port: 1 }, { name: 'b', port: 2 }], findings: [] };
    const view = { hosts: [row], techniques: tech };
    assert.deepEqual(agree(view, row), { offer: true, price: { most: 6000, left: 6000, looking: true }, state: 'service' });
    HR.markLooked(s, 'd', 'a');
    HR.markLooked(s, 'd', 'b');
    assert.deepEqual(agree(view, row), { offer: false, price: null, state: 'nothing' });
});

test('major: the looked mark is saved, survives a reload, and only an answered check sets it', () => {
    fresh();
    const target = checkTarget('d', 'a');
    HR.noteChecked(s, target, { success: false, reason: 'not_responding' });
    HR.noteChecked(s, target, null);
    HR.noteChecked(s, target, { success: true });
    assert.equal(HR.lookedAt(s, 'd', 'a'), false, 'refused, unanswered or malformed: nothing set');
    HR.noteChecked(s, target, { success: true, findings: [] });
    assert.equal(HR.lookedAt(s, 'd', 'a'), true);
    // A reload forgets the page's memory; the saved mark stays
    HR.forgetAssistantMemory();
    assert.equal(HR.lookedAt(s, 'd', 'a'), true);
    // Malformed saved data, or none (another device): not looked at
    store.set(`${paidKey('d')}:seen:b`, 'yes');
    assert.equal(HR.lookedAt(s, 'd', 'b'), false);
    // Setting a looked mark leaves a paid mark alone
    store.set(paidKey('d'), '1');
    HR.markLooked(s, 'd', 'b');
    assert.equal(store.get(paidKey('d')), '1');
});

const FIX_ROWS = (b) => [b.footholds[0], ...b.footholds[0].networks].flatMap(x => x.hosts).filter(r => r.id === 'web');
function body({ extraService = false, techniques = true } = {}) {
    const b = loadFixture('techniques');
    b.techniques = {};
    if (techniques) for (let i = 1; i <= 3; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    for (const row of FIX_ROWS(b)) {
        for (const f of row.findings) { delete f.fits; Object.assign(f, { status: 'confirmed', needs: [] }); }
        if (extraService) row.services.push({ name: 'ftp', label: 'FTP', port: 21 });
    }
    return b;
}
const open = (b) => mount(b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0 } });
const HAIL = '[data-panel-host="web"] [data-hail]';
const q = (h, sel) => h.view().container.querySelector(sel);

test('major: a check answered in the panel sets the mark, and a run then neither checks nor charges for it again', { timeout: 15000 }, async () => {
    fresh();
    const b = body({ extraService: true });
    const h = await open(b);
    const scene = h.view();
    scene.showResult({ action: 'check', target: checkTarget('web', 'ftp') }, { success: true, findings: [] });
    assert.equal(HR.lookedAt(scene.assistant, 'web', 'ftp'), true);
    const price = HR.scenePrice(scene, 'web');
    assert.ok(price && price.most < price.left, 'priced by its attacks, not the whole balance');
    const left = scene.mythosWallet?.left?.() ?? 12000;
    const run = HR.runHail(scene, 'web');
    await flush(); await flush();
    assert.deepEqual(h.calls.filter(c => /check/i.test(String(c[0]))), [], 'no check sent');
    assert.ok(h.calls.some(c => c[0] === 'technique'), 'goes straight to an attack');
    assert.equal(HR.assistantWallet(scene.assistant).left(), left, 'no look charged before the attack answers');
    HR.stopHail(scene);
    h.end();
    await Promise.race([run, flush()]);
});

test('minor: the capped line is true wherever the run stopped', () => {
    assert.equal(fillLine('capped', { most: '1,200' }),
        'Stopped: going on would cost more than the 1,200 tokens you agreed to. Your attacks still work: pick one and press Run.');
});

test('minor: the record win line reads on its own', () => {
    assert.equal(fillLine('wonRecord', { machine: 'Label printer' }), 'Got what Label printer was giving away. The vulnerability that worked is marked in its panel.');
    for (const t of [MYTHOS_LINES.wonRecord, ...MYTHOS_VARIANTS.wonRecord]) assert.doesNotMatch(t, /that vulnerability|weak spot/);
});

test('minor: nothing left is never "already in" unless a session is held', () => {
    for (const t of [MYTHOS_LINES.taken, ...MYTHOS_VARIANTS.taken]) {
        assert.doesNotMatch(t, /already in|secure|weak spot/i);
        assert.match(t, /Nothing spent\.$/);
    }
    assert.equal(C.line('taken', 'Mythos', { machine: 'Plant NAS' }), 'Nothing left for me to try on Plant NAS. Nothing spent.');
    assert.equal(C.line('already', 'Mythos'), 'Already in. Nothing spent.');
});

/** A down network that draws `web`, with nothing else to try (mythos-review5 has the other ways). */
function downBody() {
    const b = body();
    const f = b.footholds[0];
    const web = f.hosts.find(r => r.id === 'web');
    f.hosts = f.hosts.filter(r => r.id !== 'web');
    f.networks = [{ id: 'lab_net', name: 'Lab network', route: 'down', hosts: [web] }];
    return b;
}

test('minor: a machine drawn on a network whose link is down gets that refusal, never the not-on-your-map question', { timeout: 15000 }, async () => {
    fresh();
    const h = await open(downBody());
    h.end();
    window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
    assert.deepEqual(await mythosReach('web'), { ok: false, reason: 'no_route', network: 'Lab network' });
    delete window.gameScenario;
});

/** The room's cast with a stubbed network side: `reach` is what mythosReach answers. Returns the lines said and consoles opened. */
async function tapWith(reach) {
    const w = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' }).window;
    const out = { opened: [], asked: [], lines: [] };
    const printer = thing('printer', { networkHost: 'web', name: 'Web gateway' });
    w.rooms = { office: { objects: { printer } } };
    w.player = { x: 90, y: 100 };
    w.setInterval = () => 1;
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: false });
    w.gameAlert = (text) => out.lines.push(text);
    w.pcSessions = { has: () => false };
    w.handleObjectInteraction = () => {};
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens: 12000 }),
        mythosReach: async () => reach,
        mythosOpen: async (o) => { out.opened.push(o); },
        mythosAsk: async (a) => { out.asked.push(a); return true; }
    };
    const fx = { later: () => {}, showCry: () => () => {}, playSignal: async (sc, from, to, opts) => !opts.abort() };
    const c = C.installMythosCast({ api, scene: null, w, doc: w.document, fx });
    c.arm();
    c.handleTap({ objects: [printer], people: false, inReach: () => true, walk: () => true });
    await flush(); await flush();
    return out;
}

// Each row: how to set the machine up, and whether Mythos has anything to do there
const ROWS = [
    ['unscanned', { on: true, set: (r) => Object.assign(r, { scanned: false, services: [], findings: [] }) }],
    ['a service not looked at', { on: true, extraService: true }],
    ['an untested finding', { on: true, set: (r) => { r.findings[0].status = 'unconfirmed'; } }],
    ['an open finding with an attack held', { on: true }],
    ['an open finding with no attack held', { on: false, techniques: false }],
    ['a session held, an attack still held', { on: false, tap: 'already', set: (r) => { r.session = { via: 'technique', displayName: 'Sam', access: 'user', openHere: true }; } }],
    ['a session dropped since', { on: true, set: (r) => Object.assign(r.findings[0], { workedWith: 'a1', workedGrant: 'session' }) }],
    ['a saved sign-in', { on: false, set: (r) => Object.assign(r.findings[0], { workedWith: 'a1', workedGrant: 'credential' }) }],
    ['a record', { on: false, set: (r) => Object.assign(r.findings[0], { workedWith: 'a1', workedGrant: 'record' }) }],
    ['clean, every service looked at', { on: false, set: (r) => { r.findings = []; }, looked: ['web'] }],
    ['an attack learnt later', { on: true, set: (r) => Object.assign(r.findings[0], { workedWith: 'a1', workedGrant: 'credential' }), extraFinding: true }],
    ['a run stopped midway (look paid, a service not looked at)', { on: true, extraService: true, paid: true,
        set: (r) => Object.assign(r.findings[0], { workedWith: 'a1', workedGrant: 'credential' }) }],
    ['a link down', { on: false, down: true }]
];

for (const [name, row] of ROWS) {
    test(`agree: ${name}`, { timeout: 15000 }, async () => {
        fresh();
        const b = row.down ? downBody() : body({ extraService: row.extraService, techniques: row.techniques !== false });
        for (const r of FIX_ROWS(b)) {
            row.set?.(r);
            // A second vulnerability, open, with an attack held: learnt after the first was won
            if (row.extraFinding) r.findings.push({ ...r.findings[0], id: `${r.findings[0].id}_later`, workedWith: undefined, workedGrant: undefined });
        }
        for (const svc of row.looked || []) HR.markLooked(assistantSettings({ tokens: 12000 }), 'web', svc);
        if (row.paid) store.set(paidKey('web'), '1');
        const h = await open(b);
        const button = !!q(h, HAIL);
        const scene = h.view();
        const panelPrice = row.down ? null : HR.scenePrice(scene, 'web');
        h.end();
        window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
        const glow = mythosGlance('web');
        const reach = await mythosReach('web');
        delete window.gameScenario;
        const tapOffered = reach.ok === true && !reach.session && !reach.taken;
        const tap = await tapWith(reach);
        assert.equal(button, row.on, `button (${name})`);
        assert.equal(glow === 'reach', row.on, `glow ${glow} (${name})`);
        assert.equal(tapOffered, row.on, `tap ${JSON.stringify(reach)} (${name})`);
        assert.equal(!!reach.price, row.on, `tap price (${name})`);
        if (!row.down) assert.equal(!!panelPrice, row.on, `panel price (${name})`);
        if (row.on) {
            assert.equal(tap.opened.length, 1, 'the console opens');
            if (!row.down) assert.deepEqual(reach.price, panelPrice, 'the tap asks the panel\'s price');
        } else {
            assert.equal(tap.opened.length, 0, 'no console');
            assert.equal(tap.asked.length, 0, 'no question');
            if (row.down) assert.match(tap.lines[0], /No route to Lab network/);
            else if (row.tap === 'already') assert.equal(tap.lines[0], 'Already in. Nothing spent.');
            else assert.equal(tap.lines[0], 'Nothing left for me to try on Web gateway. Nothing spent.');
        }
        if (row.paid) assert.equal(store.get(paidKey('web')), '1', 'the paid mark is kept');
    });
}

test('agree: an attack learnt later brings the machine back', { timeout: 15000 }, async () => {
    fresh();
    const b = body({ techniques: false });
    const h = await open(b);
    assert.equal(q(h, HAIL), null);
    h.end();
    const b2 = body();
    const h2 = await open(b2);
    assert.ok(q(h2, HAIL));
    h2.end();
    window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
    assert.equal(mythosGlance('web'), 'reach');
    delete window.gameScenario;
});
