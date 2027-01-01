// The assistant orders and counts attacks from the masked view only (ops-model.js maskKinds), so it
// never works from a vulnerability's kind the player has not opened.
//
// Raw and masked views give the same order today, so the order cannot tell them apart. Instead each
// hidden finding's `class` is a trap: the masked copy has no `class` at all, so a read of it from
// inside `hailMaryRuns` means the raw view was passed in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
const { hailMaryRuns } = await imp('minigames/network-view/hail-mary.js');
const { mythosReach } = await imp('systems/mythos-run.js');

Error.stackTraceLimit = 60;
test.beforeEach(() => forgetAssistantMemory());
test.afterEach(() => window.MinigameFramework?.endMinigame?.(false, null));

const tick = () => new Promise(r => setTimeout(r, 10));
const step = async (h, answer) => { await h.release(answer); await tick(); await settle(); };

/** 'ask' mode: `web` holds two confirmed vulnerabilities whose kind is still hidden. */
function body() {
    const b = loadFixture('techniques');
    b.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1', worksOn: { class: 'default_creds' } } };
    b.techniqueHints = 'ask';
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; Object.assign(f, { status: 'confirmed', kindHidden: true, needs: [] }); }
        if (host.id !== 'web') continue;
        host.findings.push({ ...host.findings[0], id: 'web.web.second', alias: 'f9' });
    }
    return b;
}

/** Trap every hidden `class` in a view; `reads` collects each one made while working out the runs. */
function trap(view, reads) {
    const rows = [view, ...(view.networks || [])].flatMap(b => b.hosts || []);
    for (const f of rows.flatMap(r => r.findings || [])) {
        const value = f.class;
        Object.defineProperty(f, 'class', { configurable: true, enumerable: true, get() {
            if (/hailMaryRuns/.test(new Error().stack)) reads.push(f.id);
            return value;
        } });
    }
    return rows;
}

const open = () => mount(body(), { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0 } });

test('the trap fires when the raw view is passed', async () => {
    const h = await open();
    const reads = [];
    const rows = trap(h.view().view, reads);
    hailMaryRuns(h.view().view, rows.find(r => r.id === 'web'));
    assert.ok(reads.length);
});

test('the button, a run and the reach from the room all pass the masked view', async () => {
    const h = await open();
    const reads = [];
    trap(h.view().view, reads);

    // The button's count and cost
    h.view().redraw();
    assert.match(h.view().container.querySelector('[data-panel-host="web"] .nv-hail-meter').textContent, /A run here costs up to [\d,]+\./);
    assert.deepEqual(reads, [], 'button');

    // A run that takes a saved sign-in, so the reach has something to weigh
    h.view().container.querySelector('[data-panel-host="web"] [data-hail]').click();
    await settle();
    await step(h, { success: true, grant: 'credential', finding: null });
    assert.equal(h.calls.filter(c => c[0] === 'technique').length, 1);
    assert.deepEqual(reads, [], 'run');
    h.end();

    const links = window.networkLinks;
    const read = links.view.bind(links);
    let trapped = 0;
    links.view = async (...args) => {
        const answer = await read(...args);
        if (answer?.view) trapped += trap(answer.view, reads).length;
        return answer;
    };
    window.gameScenario = { networkView: { assistant: { tokens: 12000 } } };
    assert.equal((await mythosReach('web')).ok, true);
    assert.ok(trapped, 'the reach read a view');
    assert.deepEqual(reads, [], 'reach');
});
