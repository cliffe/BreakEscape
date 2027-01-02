// Mythos, live look N: the question for a machine not on the map yet, a true line for a record win,
// a worked machine with nothing more to gain counted as taken (glow, tap, panel button alike), and the
// reopened console's recap marking what worked.
// Run with: node test/js/mythos-live-n.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mount, loadFixture, imp } from './support/network-view-harness.mjs';
import { mythosTmp, thing } from './mythos-harness.mjs';

const { forgetAssistantMemory, askPrice, seenMachine, markLooked } = await imp('minigames/network-view/hail-runner.js');
const { mythosOffer } = await imp('minigames/network-view/network-view-map.js');
const { assistantSettings, fillLine, MYTHOS_LINES, MYTHOS_VARIANTS } = await imp('minigames/network-view/mythos.js');
const { mythosReach, mythosGlance } = await imp('systems/mythos-run.js');
const FMT = await imp('minigames/network-view/terminal-format.js');
const cast = await mythosTmp();
const C = await cast.imp('systems/mythos-cast.js');

const flush = () => new Promise((r) => setTimeout(r, 0));
const q = (h, s) => h.view().container.querySelector(s);
const HAIL = '[data-panel-host="web"] [data-hail]';
const webRows = (b) => [b.footholds[0], ...b.footholds[0].networks].flatMap(x => x.hosts).filter(r => r.id === 'web');

/** The fixture's machine `web` with three held cards that all match, and `extra` more vulnerabilities. */
function body(extra = 0) {
    const b = loadFixture('techniques');
    b.techniques = {};
    for (let i = 1; i <= 3; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    for (const row of webRows(b)) {
        for (const f of row.findings) { delete f.fits; Object.assign(f, { status: 'confirmed', needs: [] }); }
        for (let i = 0; i < extra; i++) row.findings.push({ ...row.findings[0], id: `${row.findings[0].id}_more${i}` });
    }
    return b;
}
const signInOnFirst = (b) => { for (const row of webRows(b)) Object.assign(row.findings[0], { workedWith: 'a1', workedGrant: 'credential' }); };
const open = (b) => mount(b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0 } });

/** The room's cast with a stubbed network side: `reach` is what mythosReach answers. */
function room(reach) {
    const w = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' }).window;
    const s = { opened: [], asked: [], lines: [] };
    const printer = thing('printer', { networkHost: 'ops-printer', name: 'Plant NAS' });
    w.rooms = { office: { objects: { printer } } };
    w.player = { x: 90, y: 100 };
    w.setInterval = () => 1;
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: false });
    w.gameAlert = (text) => s.lines.push(text);
    w.pcSessions = { has: () => false };
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens: 2400 }),
        mythosReach: async () => reach,
        mythosOpen: async (o) => { s.opened.push(o); },
        mythosAsk: async (a) => { s.asked.push(a); return true; }
    };
    const fx = { later: () => {}, showCry: () => () => {}, playSignal: async (sc, from, to, opts) => !opts.abort() };
    const c = C.installMythosCast({ api, scene: null, w, doc: w.document, fx });
    const tap = () => c.handleTap({ objects: [printer], people: false, inReach: () => true, walk: () => true });
    return { c, s, tap };
}

test('1: a machine not on the map yet: one honest question, the same words wherever it is; a plain line if not found', { timeout: 15000 }, async () => {
    const s = assistantSettings({ tokens: 2400 });
    const texts = [];
    const w = { gameConfirm: async (text) => { texts.push(text); return false; } };
    // The reach for an unseen machine carries only the balance, so the words cannot tell where it is
    const price = { most: 2400, left: 2400, looking: true, held: 4 };
    for (const machine of ['Plant NAS', 'Plant NAS']) await askPrice(s, { machine, price, unseen: true, w });
    assert.equal(texts[0], "Plant NAS isn't on your map yet. Mythos will scan the networks you can reach first, at no charge. If it finds it: 400 tokens to look it over, 800 for the first attack, then 200 for each one after. It stops as soon as one works. Trying all 4 of your attacks once comes to 1,800, or more if one fits two vulnerabilities. You have 2,400.");
    assert.equal(texts[1], texts[0]);
    // The cast hands the reach's `unseen` to the question, and the run is capped at the figure asked
    const r = room({ ok: true, footholdId: 'wifi', unseen: true, price });
    r.c.arm();
    r.tap();
    await flush(); await flush();
    assert.deepEqual(r.s.asked, [{ machine: 'Plant NAS', price, unseen: true }]);
    assert.equal(r.s.opened[0].cap, 2400);
    // Not found: nothing spent, no machine or network named
    for (const t of [MYTHOS_LINES.notFound, ...MYTHOS_VARIANTS.notFound]) {
        assert.match(t, /Nothing spent\.$/);
        assert.doesNotMatch(t, /\{machine\}|\{network\}/);
    }
    assert.equal(fillLine('notFound', { machine: 'That machine' }), 'Not found on any network you can reach. Nothing spent.');
});

test('2: a record win says only what is true: where it shows, and nothing about a note', { timeout: 15000 }, () => {
    assert.equal(fillLine('wonRecord', { machine: 'Label printer' }), 'Got what Label printer was giving away. The vulnerability that worked is marked in its panel.');
    assert.equal(fillLine('wonRecord', { machine: 'Label printer' }, 1), 'Pulled it all off Label printer. The vulnerability that worked is marked in its panel. Naturally.');
    for (const key of Object.keys(MYTHOS_LINES).filter(k => k.startsWith('won'))) {
        for (const t of [MYTHOS_LINES[key], ...(MYTHOS_VARIANTS[key] ?? [])]) assert.doesNotMatch(t, /writ|note|weak spot/i, `${key}: ${t}`);
    }
});

test('3: a sign-in won by hand with nothing more to gain is taken: no glow, the short notice, no console', { timeout: 15000 }, async () => {
    forgetAssistantMemory();
    const b = body(0);
    signInOnFirst(b);
    const h = await open(b);
    h.end();
    window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
    assert.equal(mythosGlance('web'), 'taken');
    assert.deepEqual(await mythosReach('web'), { ok: true, footholdId: 'jack_a', taken: true, price: null });
    const r = room({ ok: true, footholdId: 'wifi', taken: true, price: null });
    r.c.arm();
    r.tap();
    await flush(); await flush();
    assert.deepEqual(r.s.opened, [], 'no console');
    assert.equal(r.s.lines.length, 1);
    // A saved sign-in is not being "in": the line says only that nothing more is to be had
    assert.match(r.s.lines[0], /^Nothing left for me to try on .+\. Nothing spent\.$/);
    // Still a win to be had (a second vulnerability open with an attack held): it glows and is offered
    forgetAssistantMemory();
    const more = body(1);
    signInOnFirst(more);
    const h2 = await open(more);
    assert.ok(q(h2, HAIL), 'offered');
    h2.end();
    window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
    assert.equal(mythosGlance('web'), 'reach');
    assert.equal((await mythosReach('web')).taken, undefined);
    delete window.gameScenario;
});

test('4: no Mythos button beside "Nothing more to do here"; one rule with the glow, checked services included', { timeout: 15000 }, async () => {
    forgetAssistantMemory();
    const b = body(0);
    signInOnFirst(b);
    const h = await open(b);
    const panel = q(h, '[data-panel-host="web"]');
    assert.ok(panel, 'panel shown');
    assert.match(panel.textContent, /Nothing more to do here\. Choose another machine\./);
    assert.equal(q(h, HAIL), null);
    h.end();
    // A service looked at (its saved looked mark) and clean counts as known
    forgetAssistantMemory();
    const s = assistantSettings({ tokens: 6000 });
    const row = {
        id: 'h', kind: 'server', scanned: true, services: [{ name: 'a', port: 1 }, { name: 'b', port: 2 }],
        findings: [{ id: 'h.a.1', service: 'a', status: 'confirmed', class: 'x', workedWith: 't1', workedGrant: 'record' }]
    };
    const view = { hosts: [row], techniques: { t1: { name: 'T', itemId: 'c1', worksOn: { class: 'x' } } } };
    const seen = seenMachine(view, 'h');
    assert.equal(mythosOffer(s, view, row, seen).offer, true, 'unknown without the record');
    markLooked(s, 'h', 'b');
    assert.deepEqual(mythosOffer(s, view, row, seen), { offer: false, left: null });
});

test('5: the reopened console\'s recap marks a finding that worked, as the panel does', { timeout: 15000 }, () => {
    const view = { id: 'box', hosts: [{ id: 'h1', kind: 'host', host: 'print01', name: 'Printer', scanned: true, services: [
        { name: 'web', label: 'Web', port: 80, product: 'PrintServ', version: '1.0' }], findings: [
        { id: 'f1', service: 'web', alias: 'f1', class: 'default_login', severity: 'high', status: 'confirmed', summary: 'Shipped account.' },
        { id: 'f2', service: 'web', alias: 'f2', class: 'default_login', severity: 'low', status: 'confirmed', summary: 'Another.' }] }] };
    const log = FMT.logFor('live_n_recap', { create: true });
    FMT.recordEarlier(log, view, new Map([['f1', { name: 'T', grant: 'record', gain: '' }]]));
    const lines = log.lines.map(l => l.map(s => s.text).join(''));
    assert.match(lines.find(t => /\bf1\b/.test(t)), /WORKED/);
    assert.doesNotMatch(lines.find(t => /\bf2\b/.test(t)), /WORKED/);
    FMT.dropLog('live_n_recap');
    // The server's own record of the win, after a reload, marks it too
    const again = FMT.logFor('live_n_recap2', { create: true });
    view.hosts[0].findings[1].workedGrant = 'credential';
    FMT.recordEarlier(again, view);
    assert.match(again.lines.map(l => l.map(s => s.text).join('')).find(t => /\bf2\b/.test(t)), /WORKED/);
    FMT.dropLog('live_n_recap2');
});

test('a scanned machine with nothing listening: the cast from the room says so, free even with no tokens', { timeout: 15000 }, async () => {
    forgetAssistantMemory();
    const b = body(0);
    for (const row of webRows(b)) Object.assign(row, { scanned: true, services: [], findings: [] });
    const h = await open(b);
    h.end();
    window.gameScenario = { networkView: { assistant: { tokens: 0 } } };
    const reach = await mythosReach('web');
    assert.deepEqual(reach, { ok: true, footholdId: 'jack_a', taken: true, price: null, empty: true });
    const r = room(reach);
    r.c.arm();
    r.tap();
    await flush(); await flush();
    assert.deepEqual(r.s.opened, [], 'no console');
    assert.deepEqual(r.s.asked, [], 'no price question');
    assert.deepEqual(r.s.lines, [MYTHOS_LINES.nothingListening.replace('{machine}', 'Plant NAS')]);
    delete window.gameScenario;
});
