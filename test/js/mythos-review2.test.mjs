// Second review fixes: Stop in the full console, going on to the next link, and a slow server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { mythosReach, mythosOpen } = await imp('systems/mythos-run.js');
const { logFor } = await imp('minigames/network-view/terminal-format.js');
const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
const { runningNote } = await imp('minigames/network-view/network-view-terminal.js');
const { ASSISTANT_DEFAULTS } = await imp('minigames/network-view/mythos.js');

const NAME = ASSISTANT_DEFAULTS.name;
const tick = () => new Promise(r => setTimeout(r, 10));
const lines = (h) => (logFor(h.view().footholdId)?.lines || []).map(l => l.map(s => s.text).join(''));
const input = (h) => h.view().container.querySelector('.network-term-input');
const stopButton = (h) => h.view().container.querySelector('.network-term-stop');
const type = (h, text) => {
    input(h).value = text;
    h.view().container.querySelector('.network-term-form').dispatchEvent(new window.Event('submit', { cancelable: true }));
};

function body() {
    const b = loadFixture('techniques');
    b.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' }, a2: { name: 'Attack 2', summary: '', itemId: 'card_2' } };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; Object.assign(f, { status: 'confirmed', needs: [] }); }
    }
    return b;
}

async function running(params) {
    forgetAssistantMemory();
    const h = await mount(body(), { hold: true, params: { hailGapMs: 0, skin: 'cli', ...params } });
    assert.equal(stopButton(h), null, 'no Stop before a run');
    h.view().castRun = h.view().runHail('web');
    await settle();
    assert.equal(h.view().hail?.running, true);
    return h;
}

async function ended(h) {
    await h.release({ success: false, reason: 'wrong_class' });
    await tick(); await settle();
    assert.equal(h.view().hail?.running ?? false, false);
    assert.equal(stopButton(h), null, 'Stop goes with the run');
    assert.equal(h.calls.filter(c => c[0] === 'technique').length, 1, 'no attack after the stop');
}

const STOPS = {
    'typing stop': (h) => type(h, ' Stop '),
    'Ctrl+C': (h) => input(h).dispatchEvent(new window.KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true, cancelable: true })),
    'the Stop button': (h) => stopButton(h).click()
};

for (const [name, stop] of Object.entries(STOPS)) {
    test(`console: ${name} stops the assistant's run with the button's words`, async () => {
        const h = await running({ assistant: { tokens: 12000 } });
        stop(h);
        assert.equal(h.view().hail.stopped, true);
        await ended(h);
        assert.equal(h.view().hail.message, 'Stopped. Tried 1 attack.');
        // The ending carries what the run cost, in the same line
        assert.ok(lines(h).some(l => l.startsWith(`${NAME}: Stopped. Tried 1. `)), lines(h).join('\n'));
        h.end();
    });

    test(`console: ${name} stops a Hail Mary with no assistant`, async () => {
        const h = await running({ hailMary: true });
        stop(h);
        await ended(h);
        assert.ok(lines(h).includes('Stopped. Tried 1 attack.'), lines(h).join('\n'));
        h.end();
    });
}

test('console: any other line during a run is kept, with one note', async () => {
    for (const [params, name] of [[{ assistant: { tokens: 12000 } }, NAME], [{ hailMary: true }, null]]) {
        const h = await running(params);
        const calls = h.calls.length;
        type(h, 'nmap web');
        type(h, 'nmap web');
        assert.equal(input(h).value, 'nmap web');
        assert.equal(lines(h).filter(t => t === runningNote(name)).length, 1);
        assert.equal(h.calls.length, calls, 'nothing sent');
        h.end();
    }
});

test('a quick command tapped during a run says the same note, and does nothing else', async () => {
    const h = await running({ assistant: { tokens: 12000 } });
    const chips = () => [...h.view().container.querySelectorAll('.network-term-quick:not([disabled]):not([data-unplug])')];
    const count = chips().length;
    assert.ok(count > 0, 'there is a chip to tap');
    const calls = h.calls.length;
    for (let i = 0; i < count; i++) {
        chips()[i].click();
        assert.equal(lines(h).at(-1), runningNote(NAME), `chip ${i} says she is still working`);
    }
    assert.equal(lines(h).filter(t => t === runningNote(NAME)).length, 1);
    assert.equal(input(h).value, '', 'nothing typed for the player');
    assert.equal(h.calls.length, calls, 'nothing sent');
    h.end();
});

test('going on to the next link leaves its trip running', async () => {
    forgetAssistantMemory();
    const b = body();
    b.footholds.push({ ...JSON.parse(JSON.stringify(b.footholds[0])), id: 'jack_b', sourceId: 'port_b' });
    const h = await mount(b, { starter: true, hold: true });
    h.end();
    const { hosts, networks, techniques, ...second } = b.footholds[1];
    const { hosts: _h, networks: _n, techniques: _t, ...first } = b.footholds[0];
    window.networkLinks.load([first, second], [first.sourceId, 'port_b']);
    window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
    h.events.length = 0;
    assert.equal(await mythosOpen({ hostId: 'ghost', footholdId: 'jack_a', others: ['jack_b'] }), true);
    await tick(); await settle(); await tick(); await settle();
    assert.equal(h.view().footholdId, 'jack_b');
    assert.equal(window.networkLinks.trip?.footholdId, 'jack_b', 'the new trip is still on');
    const closed = () => h.events.filter(e => e[0] === 'network_view_closed').map(e => e[1].footholdId);
    assert.ok(!closed().includes('jack_b'), 'no close for the link just opened');
    h.end();
    await tick();
    assert.equal(closed().filter(id => id === 'jack_b').length, 1, 'its own close ends the trip');
});

test('a slow server is no answer yet, not out of reach', async () => {
    const real = window.networkLinks;
    window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
    const never = () => new Promise(() => {});
    const fake = (over) => ({ reachLimitMs: 5, sync: async () => {}, list: () => [{ id: 'one' }], view: never, ...over });
    try {
        window.networkLinks = fake({});
        assert.deepEqual(await mythosReach('web'), { ok: false, reason: 'slow' });
        window.networkLinks = fake({ sync: never, list: () => [] });
        assert.deepEqual(await mythosReach('web'), { ok: false, reason: 'slow' });
        const open = { ok: true, view: { hosts: [], networks: [{ route: 'up', swept: false, hosts: [] }] } };
        window.networkLinks = fake({ list: () => [{ id: 'one' }, { id: 'two' }], view: (id) => (id === 'one' ? never() : Promise.resolve(open)) });
        assert.deepEqual(await mythosReach('web'), { ok: true, footholdId: 'two', unseen: true, others: ['one'], price: { most: 12000, left: 12000, looking: true, held: 0 } });
    } finally { window.networkLinks = real; }
});
