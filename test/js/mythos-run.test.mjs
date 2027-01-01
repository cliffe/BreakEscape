// systems/mythos-run.js: what a cast in the room asks of the network side. The settings, whether a
// machine is in reach (spending nothing), and opening the full console at it without changing the
// player's saved choice of view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { mythosConfig, mythosReach, mythosOpen, mythosGlance } = await imp('systems/mythos-run.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
const { readPick, writePick } = await imp('minigames/network-view/skin-choice.js');
const { ASSISTANT_DEFAULTS } = await imp('minigames/network-view/mythos.js');

const tick = () => new Promise(r => setTimeout(r, 10));

function body({ swept = true, session = null } = {}) {
    const b = loadFixture('techniques');
    b.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' } };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; Object.assign(f, { status: 'confirmed', needs: [] }); }
        if (host.id === 'web' && session) host.session = session;
    }
    if (!swept) { entry.hosts = []; entry.networks[0].hosts = []; entry.networks[0].swept = false; }
    return b;
}

/** A page with the links loaded (a view mounted and closed again), and the mission's setting. */
async function page(b, assistant = { tokens: 12000 }) {
    forgetAssistantMemory();
    const h = await mount(b, { starter: true, hold: true });
    h.end();
    window.gameScenario = assistant === null ? {} : { networkView: { assistant } };
    h.calls.length = 0;
    return h;
}

test('no setting: no config, nothing in reach, nothing opens', async () => {
    const h = await page(body(), null);
    assert.equal(mythosConfig(), null);
    assert.deepEqual(await mythosReach('web'), { ok: false, reason: 'no_route' });
    assert.equal(await mythosOpen({ hostId: 'web', footholdId: 'jack_a' }), false);
    assert.equal(h.view(), null);
});

test('the config: name, cry and the tokens left now', async () => {
    await page(body(), { tokens: 3000 });
    assert.deepEqual(mythosConfig(), { name: ASSISTANT_DEFAULTS.name, cry: `${ASSISTANT_DEFAULTS.name}!`, tokens: 3000 });
    window.gameScenario = { networkView: { assistant: { name: 'Kestrel', tokens: 3000, tokensGlobal: 'k' } } };
    window.gameState.globalVariables.k = 1200;
    assert.deepEqual(mythosConfig(), { name: 'Kestrel', cry: 'Kestrel!', tokens: 1200 });
});

test('reach: a machine on a held link; not there; too few tokens; spends nothing and sends no move', async () => {
    const h = await page(body());
    assert.deepEqual(await mythosReach('web'), { ok: true, footholdId: 'jack_a', price: { most: 800, left: 12000, held: 1 } });
    assert.deepEqual(await mythosReach('elsewhere'), { ok: false, reason: 'no_route' });
    assert.ok(h.calls.every(c => c[0] === 'network'), 'only reads');
    window.gameScenario = { networkView: { assistant: { tokens: 100 } } };
    assert.deepEqual(await mythosReach('web'), { ok: false, reason: 'no_tokens', left: 100, need: 800 });
    assert.equal(mythosConfig().tokens, 100);
});

test('reach: an unswept network the player holds may hold it', async () => {
    await page(body({ swept: false }));
    assert.deepEqual(await mythosReach('web'), { ok: true, footholdId: 'jack_a', unseen: true, price: { most: 12000, left: 12000, looking: true, held: 1 } });
});

test('reach: a machine already broken into is in reach with no tokens', async () => {
    await page(body({ session: { pcId: 'web', via: 'technique' } }), { tokens: 0 });
    assert.deepEqual(await mythosReach('web'), { ok: true, footholdId: 'jack_a', session: true });
});

test('glance: from the views already fetched, with no request', async () => {
    const h = await page(body());
    assert.equal(mythosGlance('web'), 'reach');
    assert.equal(mythosGlance('elsewhere'), 'none');
    assert.equal(h.calls.length, 0, 'nothing sent');
});

test('glance: an unswept network may hold it', async () => {
    await page(body({ swept: false }));
    assert.equal(mythosGlance('web'), 'maybe');
});

test('glance: a machine with a session open is taken', async () => {
    await page(body({ session: { pcId: 'web', via: 'technique' } }));
    assert.equal(mythosGlance('web'), 'taken');
});

test('glance: no setting, nothing glows', async () => {
    await page(body(), null);
    assert.equal(mythosGlance('web'), 'none');
});

test('reach: a machine only on a network that is down names that network; one never seen names none', async () => {
    const b = body();
    // `web` only on the first further network, and that network down
    const entry = b.footholds[0];
    const web = [...entry.hosts, ...entry.networks.flatMap(n => n.hosts)].find(r => r.id === 'web');
    entry.hosts = entry.hosts.filter(r => r.id !== 'web');
    for (const n of entry.networks) n.hosts = n.hosts.filter(r => r.id !== 'web');
    const down = entry.networks[0];
    down.hosts.push(web);
    down.route = 'down';
    await page(b);
    assert.deepEqual(await mythosReach('web'), { ok: false, reason: 'no_route', network: down.name });
    assert.equal(mythosGlance('web'), 'none');
    assert.deepEqual(await mythosReach('elsewhere'), { ok: false, reason: 'no_route' });
});

test('open: the full console at that machine, running; the saved choice of view is unchanged', async () => {
    const h = await page(body());
    const kept = new Map();
    Object.defineProperty(window, 'localStorage', { configurable: true,
        value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) } });
    writePick(window.localStorage, 'gui');
    assert.equal(await mythosOpen({ hostId: 'web', footholdId: 'jack_a' }), true);
    await settle();
    const v = h.view();
    assert.equal(v.mounted, 'cli');
    assert.equal(v.openMachine, 'web');
    assert.equal(v.hail?.running, true);
    assert.equal(readPick(window.localStorage), 'gui');
    await h.release({ success: false, reason: 'wrong_class' });
    await tick(); await settle();
    assert.equal(h.calls.filter(c => c[0] === 'technique').length, 1);
    h.end();
    // The next view opened by hand is the player's own choice again, with no run
    window.startNetworkViewMinigame('jack_a');
    await settle();
    assert.equal(h.view().mounted, 'gui');
    assert.equal(h.view().hail, null);
    h.end();
});

test('open: a link the player does not hold opens nothing', async () => {
    const h = await page(body());
    assert.equal(await mythosOpen({ hostId: 'web', footholdId: 'nope' }), false);
    assert.equal(h.view(), null);
});

test('reach: one sync, every view together, and every link that could sweep it is kept', async () => {
    const real = window.networkLinks;
    const log = [];
    const view = { hosts: [], networks: [{ route: 'up', swept: false, hosts: [] }] };
    window.networkLinks = {
        sync: async () => { log.push('sync'); },
        list: () => [{ id: 'one' }, { id: 'two' }],
        view: async (id, o) => { log.push(`${id} ${o.sync}`); return { ok: true, view }; }
    };
    try {
        assert.deepEqual(await mythosReach('ghost'), { ok: true, footholdId: 'one', unseen: true, price: { most: 12000, left: 12000, looking: true, held: 0 }, others: ['two'] });
        assert.deepEqual(log, ['sync', 'one false', 'two false']);
    } finally { window.networkLinks = real; }
});

test('the token bar: tokens left, the most held this game, and a two-attack job as one segment', async () => {
    const { mythosMeter } = await imp('systems/mythos-run.js');
    await page(body(), { tokens: 3200, tokensGlobal: 'k' });
    window.gameState.globalVariables.k = 6000;
    assert.deepEqual(mythosMeter(), { name: ASSISTANT_DEFAULTS.name, left: 6000, start: 6000, perJob: 1400 });
    window.gameState.globalVariables.k = 1800;
    assert.equal(mythosMeter().left, 1800);
});

test('the token bar is as long as the mission\'s starting number, the role\'s first, and grows', async () => {
    const { mythosMeter } = await imp('systems/mythos-run.js');
    await page(body(), { tokens: 3200, tokensGlobal: 'k' });
    window.gameScenario.globalVariables = { k: 4000 };
    window.gameScenario.playerRoles = [{ id: 'lean', startGlobals: { k: 2000 } }, { id: 'plain' }];
    const g = window.gameState.globalVariables;
    g.k = 900;
    g.player_role = 'plain';
    assert.equal(mythosMeter().start, 4000);
    g.player_role = 'lean';
    assert.equal(mythosMeter().start, 2000);
    g.k = 5000;
    assert.equal(mythosMeter().start, 5000);
    g.k = 900;
    assert.equal(mythosMeter().start, 2000, 'nothing is kept from before');
    delete g.player_role;
});
