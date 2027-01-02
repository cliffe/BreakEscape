// systems/mythos-cast.js, Mythos reads mail (part C): a held machine, by hand or through the network, and a
// person whose account was opened. The api (mythos-run.js) is a stub: mythosOfferMail, mythosMailWaiting,
// mythosMailDevice, mythosPersonMail and mythosBusyNow. An api without them, and the same api answering as
// people off does (0, false, 'none'), leave every line, glow and request as today.
// Run with: node test/js/mythos-cast-mail.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mythosTmp, thing } from './mythos-harness.mjs';

const { imp } = await mythosTmp();
const C = await imp('systems/mythos-cast.js');

const flush = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); };

function person(npcId) {
    const p = thing(`npc_${npcId}`, {}, { _isNPC: true, npcId });
    delete p.scenarioData;
    return p;
}

/**
 * mail: undefined leaves the mail api out (an old api); else { waiting: host -> n, device: host -> bool,
 * offer: (source, name) -> outcome, person: npcId -> outcome, busy: () -> bool }.
 */
function setup({ mail, reach = { ok: true, footholdId: 'wifi', session: true }, session = null, personReach = null, ask = null } = {}) {
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
    const w = dom.window;
    const s = { lines: [], reached: [], opened: [], asked: [], offers: [], persons: [], interacted: [], walks: [], waited: [], ran: [], blinks: 0 };
    const pc = thing('pc1', { lockType: 'login', name: 'Reception PC' });
    const ruth = person('ruth');
    w.rooms = { office: { objects: { pc }, npcSprites: [ruth] } };
    w.player = { x: 90, y: 100 };
    w.setInterval = (fn) => { s.tick = fn; return 1; };
    w.clearInterval = () => {};
    w.matchMedia = () => ({ matches: false });
    w.gameAlert = (text) => { s.lines.push(text); };
    w.healthUI = { blinkTokens: () => s.blinks++ };
    w.pcSessions = { has: (id) => session === id };
    w.handleObjectInteraction = (o) => s.interacted.push(o.scenarioData.id);
    w.__clearPendingTapUse = () => {};
    w.npcHostileSystem = { isNPCKO: () => false, isNPCHostile: () => false };
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens: 900 }),
        mythosReach: async (id) => { s.reached.push(id); return typeof reach === 'function' ? reach(id) : reach; },
        mythosOpen: async (o) => { s.opened.push(o); },
        mythosAsk: async (q) => { s.asked.push(q); return ask ? ask(q) : true; },
        mythosUses: () => ['machines', 'people'],
        mythosPersonGlance: () => ({ mail: true }),
        mythosPersonLine: (key) => key,
        mythosPersonReach: async (id) => (personReach ? personReach(id) : { ok: true, run: { npcId: id } }),
        mythosPersonAsk: async (r) => { s.asked.push(r); return true; },
        mythosPersonOpen: async (run) => { s.ran.push(run); }
    };
    if (mail) {
        Object.assign(api, {
            mythosMailWaiting: (host, opts) => { s.waited.push([host, opts?.held === true]); return mail.waiting?.(host, opts) ?? 0; },
            mythosMailDevice: (host) => mail.device?.(host) === true,
            mythosMailUnloaded: (host) => mail.unloaded?.(host) === true,
            mythosOfferMail: async (source, name) => { s.offers.push({ source, name }); return mail.offer ? mail.offer(source, name) : 'started'; },
            mythosPersonMail: async (id) => { s.persons.push(id); return mail.person ? mail.person(id) : 'none'; },
            mythosBusyNow: () => (mail.busy?.() === true ? (s.lines.push('busy'), true) : false)
        });
    }
    const fx = { later: () => {}, showCry: () => () => {}, playSignal: async (scene, from, to, opts) => !opts.abort() };
    const cast = C.installMythosCast({ api, w, doc: w.document, fx });
    const tap = (obj, { inReach = true } = {}) => cast.handleTap({ objects: [obj], inReach: () => inReach, walk: (o) => { s.walks.push(o); return true; } });
    const tapPerson = (npc) => cast.handleTap({ objects: [], people: true, persons: [npc], personInReach: () => true, walkToPerson: () => true });
    return { w, s, api, cast, tap, tapPerson, pc, ruth };
}

// ---- a machine signed in by hand (the three "already" spots) ----

test('by hand, mail waiting: no reach is asked (no network link needed), the offer goes out, nothing opens on a start', async () => {
    const t = setup({ session: 'pc1', mail: { waiting: () => 2, offer: () => 'started' } });
    t.cast.arm();
    assert.equal(t.tap(t.pc), true);
    await flush();
    assert.deepEqual(t.s.reached, []);
    assert.deepEqual(t.s.offers, [{ source: { host: 'pc1' }, name: 'Reception PC' }]);
    assert.deepEqual(t.s.interacted, []);
    assert.deepEqual(t.s.lines, []);
    assert.equal(t.cast.armed(), false);
});

test('by hand, out of reach: the cast walks there first, then offers', async () => {
    const t = setup({ session: 'pc1', mail: { waiting: () => 2 } });
    t.cast.arm();
    assert.equal(t.tap(t.pc, { inReach: false }), true);
    assert.deepEqual(t.s.walks, [t.pc]);
    assert.equal(t.s.offers.length, 0);
    t.cast.takeArrival(t.pc);
    await flush();
    assert.equal(t.s.offers.length, 1);
});

test('by hand, the E key and a lost arrival take the same offer', async () => {
    const t = setup({ session: 'pc1', mail: { waiting: () => 1 } });
    t.cast.arm();
    assert.equal(t.cast.interact({ target: t.pc }, { inReach: () => true }), true);
    await flush();
    assert.equal(t.s.offers.length, 1);
    const u = setup({ session: 'pc1', mail: { waiting: () => 1 } });
    u.cast.arm();
    u.cast.newTap();
    assert.equal(u.cast.takeUse(u.pc), true);
    await flush();
    assert.equal(u.s.offers.length, 1);
});

test('by hand, count 0 with a mail device: the nothing-unread line from page data, no request, opens as today', () => {
    const t = setup({ session: 'pc1', mail: { waiting: () => 0, device: () => true } });
    t.cast.arm();
    assert.equal(t.tap(t.pc), false);
    assert.deepEqual(t.s.lines, ['Nothing unread on Reception PC. Nothing spent.']);
    assert.deepEqual([t.s.offers.length, t.s.reached.length], [0, 0]);
    assert.equal(t.cast.armed(), false);
});

test('by hand, no mail device: today\'s words and behaviour, no request', () => {
    const t = setup({ session: 'pc1', mail: { waiting: () => 0, device: () => false } });
    t.cast.arm();
    assert.equal(t.tap(t.pc), false);
    assert.deepEqual(t.s.lines, ['Already in. Nothing spent.']);
    assert.equal(t.s.offers.length, 0);
});

test('by hand, held as an ordinary user with nothing tested: both lines say what Mythos needs; unread mail still comes first', async () => {
    const said = (device) => {
        const t = setup({ session: 'pc1', mail: { waiting: () => 0, device: () => device } });
        t.api.mythosStepUp = () => 'needsTest';
        t.cast.arm();
        assert.equal(t.tap(t.pc), false);
        assert.deepEqual([t.s.offers.length, t.s.reached.length], [0, 0]);
        return t.s.lines;
    };
    assert.deepEqual(said(true), ["Nothing unread on Reception PC. To go further I need a vulnerability you've tested there. Nothing spent."]);
    assert.deepEqual(said(false), ["Already in as an ordinary user. To go further I need a vulnerability you've tested there. Nothing spent."]);
    const m = setup({ session: 'pc1', mail: { waiting: () => 2, offer: () => 'no' } });
    m.api.mythosStepUp = () => 'needsTest';
    m.cast.arm();
    m.tap(m.pc);
    await flush();
    assert.deepEqual([m.s.offers.length, m.s.lines.length], [1, 0]);
});

test('by hand: No, busy and none after the request', async () => {
    const t = setup({ session: 'pc1', mail: { waiting: () => 2, offer: () => 'no' } });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    assert.deepEqual([t.s.interacted.length, t.s.lines.length, t.cast.armed()], [0, 0, false]);
    const b = setup({ session: 'pc1', mail: { waiting: () => 2, offer: () => 'busy' } });
    b.cast.arm();
    b.tap(b.pc);
    await flush();
    assert.equal(b.s.interacted.length, 0);
    // Refused or no answer: today's behaviour, the machine opens with today's line
    const n = setup({ session: 'pc1', mail: { waiting: () => 2, offer: () => 'none' } });
    n.cast.arm();
    n.tap(n.pc);
    await flush();
    assert.deepEqual(n.s.lines, ['Already in. Nothing spent.']);
    assert.deepEqual(n.s.interacted, ['pc1']);
    // Count 0 said by the server: its line was the offer's; the machine opens
    const e = setup({ session: 'pc1', mail: { waiting: () => 2, offer: () => 'empty' } });
    e.cast.arm();
    e.tap(e.pc);
    await flush();
    assert.deepEqual(e.s.interacted, ['pc1']);
    assert.deepEqual(e.s.lines, []);
});

// ---- a machine held through the network (reach.session) ----

test('through the network, no price: mail waiting is offered; count 0 with a device opens with the nothing-unread line', async () => {
    const t = setup({ mail: { waiting: () => 3 } });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    assert.deepEqual(t.s.reached, ['pc1']);
    assert.equal(t.s.offers.length, 1);
    assert.deepEqual(t.s.interacted, []);
    const z = setup({ mail: { waiting: () => 0, device: () => true } });
    z.cast.arm();
    z.tap(z.pc);
    await flush();
    assert.deepEqual(z.s.lines, ['Nothing unread on Reception PC. Nothing spent.']);
    assert.deepEqual(z.s.interacted, ['pc1']);
    assert.equal(z.s.offers.length, 0);
});

test('through the network with a price: today\'s path, no offer', async () => {
    const t = setup({ reach: { ok: true, footholdId: 'wifi', session: true, price: { most: 300, left: 900 } }, mail: { waiting: () => 3 } });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    assert.equal(t.s.offers.length, 0);
    assert.deepEqual(t.s.lines, ['Already in. Nothing spent.']);
    assert.deepEqual(t.s.interacted, ['pc1']);
});

test('through the network, offer none: today\'s line and the machine opens', async () => {
    const t = setup({ mail: { waiting: () => 3, offer: () => 'none' } });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    assert.deepEqual(t.s.lines, ['Already in. Nothing spent.']);
    assert.deepEqual(t.s.interacted, ['pc1']);
});

// ---- the glow ----

test('a held machine glows while it has unread mail, and only then (a glance that says taken)', () => {
    let n = 2;
    const t = setupGlance(() => n);
    t.cast.arm();
    assert.equal(t.pc.glows.length, 1);
    assert.deepEqual(t.s.waited.at(-1), ['pc1', true]);
    n = 0;
    t.s.tick();
    assert.equal(t.pc.glows.length, 0);
    // Without the mail api the taken machine does not glow, as today
    const old = setupGlance(null);
    old.cast.arm();
    assert.equal(old.pc.glows.length, 0);
});

function setupGlance(waiting) {
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
    const w = dom.window;
    const s = { waited: [] };
    const pc = thing('pc1', { lockType: 'login', name: 'Reception PC' });
    w.rooms = { office: { objects: { pc } } };
    w.player = { x: 90, y: 100 };
    w.setInterval = (fn) => { s.tick = fn; return 1; };
    w.clearInterval = () => {};
    w.pcSessions = { has: (id) => id === 'pc1' };
    const api = {
        mythosConfig: () => ({ name: 'Mythos', cry: 'Mythos!', tokens: 900 }),
        mythosReach: async () => ({ ok: false }),
        mythosOpen: async () => {},
        mythosGlance: () => 'taken',
        ...(waiting ? {
            mythosMailWaiting: (host, opts) => { s.waited.push([host, opts?.held === true]); return waiting(); },
            mythosOfferMail: async () => 'none'
        } : {})
    };
    const cast = C.installMythosCast({ api, w, doc: w.document, fx: { later: () => {}, showCry: () => () => {}, playSignal: async () => true } });
    return { cast, s, pc };
}

// ---- a person whose account was opened ----

test('a person whose email already worked: their opened account is offered; none keeps today\'s line', async () => {
    const landed = { ok: false, reason: 'already_landed', text: 'Your email has already worked on Ruth. Nothing sent, nothing spent.' };
    const t = setup({ personReach: () => landed, mail: { person: () => 'started' } });
    t.cast.arm();
    t.tapPerson(t.ruth);
    await flush();
    assert.deepEqual(t.s.persons, ['ruth']);
    assert.deepEqual(t.s.lines, []);
    const n = setup({ personReach: () => landed, mail: { person: () => 'none' } });
    n.cast.arm();
    n.tapPerson(n.ruth);
    await flush();
    assert.deepEqual(n.s.lines, [landed.text]);
    // An old api: today's line, nothing asked
    const o = setup({ personReach: () => landed });
    o.cast.arm();
    o.tapPerson(o.ruth);
    await flush();
    assert.deepEqual(o.s.lines, [landed.text]);
});

// ---- one run at a time ----

test('a mail run still going: the machine run and the feed run say the busy line and ask nothing', async () => {
    const t = setup({ reach: { ok: true, footholdId: 'wifi', price: { most: 300, left: 900 } }, mail: { busy: () => true } });
    t.cast.arm();
    t.tap(t.pc);
    await flush();
    assert.deepEqual(t.s.lines, ['busy']);
    assert.deepEqual([t.s.asked.length, t.s.opened.length], [0, 0]);
    const p = setup({ mail: { busy: () => true } });
    p.cast.arm();
    p.tapPerson(p.ruth);
    await flush();
    assert.deepEqual(p.s.lines, ['busy']);
    assert.deepEqual([p.s.asked.length, p.s.ran.length], [0, 0]);
});

// ---- people off, and an old api ----

test('people off (the api answers 0, false, none): every line and request is today\'s', async () => {
    const off = { waiting: () => 0, device: () => false, offer: () => 'none', person: () => 'none', busy: () => false };
    const t = setup({ session: 'pc1', mail: off });
    t.cast.arm();
    assert.equal(t.tap(t.pc), false);
    assert.deepEqual(t.s.lines, ['Already in. Nothing spent.']);
    assert.deepEqual([t.s.offers.length, t.s.reached.length], [0, 0]);
    const n = setup({ mail: off });
    n.cast.arm();
    n.tap(n.pc);
    await flush();
    assert.deepEqual(n.s.offers.length, 0);
    assert.deepEqual(n.s.lines, ['Already in. Nothing spent.']);
    assert.deepEqual(n.s.interacted, ['pc1']);
});

test('an api without the mail functions behaves exactly as today', async () => {
    const t = setup({ session: 'pc1' });
    t.cast.arm();
    assert.equal(t.tap(t.pc), false);
    assert.deepEqual(t.s.lines, ['Already in. Nothing spent.']);
    const n = setup();
    n.cast.arm();
    n.tap(n.pc);
    await flush();
    assert.deepEqual(n.s.lines, ['Already in. Nothing spent.']);
    assert.deepEqual(n.s.interacted, ['pc1']);
});

test('a box the page does not hold is asked about, never called empty from page data', async () => {
    const t = setup({ session: 'pc1', mail: { waiting: () => 0, device: () => true, unloaded: () => true, offer: () => 'empty' } });
    t.cast.arm();
    assert.equal(t.tap(t.pc), true);
    await flush();
    assert.equal(t.s.offers.length, 1);
    assert.deepEqual(t.s.lines, []);
    assert.deepEqual(t.s.interacted, ['pc1']);
});
