// Review fixes in the run: the looking is paid once a machine, and comes after "already in".
// A cast on a machine the player has not prepared: scan, check, confirm, then the attacks, each
// one of the player's own requests, and what it says when there is nothing to attack.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { logFor } = await imp('minigames/network-view/terminal-format.js');
const { forgetAssistantMemory, assistantWallet } = await imp('minigames/network-view/hail-runner.js');
const { ASSISTANT_DEFAULTS } = await imp('minigames/network-view/mythos.js');

const NAME = ASSISTANT_DEFAULTS.name;
const sent = (h) => h.calls.filter(c => c[0] !== 'network').map(c => c[0]);
const tick = () => new Promise(r => setTimeout(r, 10));
const step = async (h, answer) => { await h.release(answer); await tick(); await settle(); };
const lines = (h) => (logFor(h.view().footholdId)?.lines || []).map(l => l.map(s => s.text).join(''));
const said = (h) => lines(h).filter(t => t.startsWith(`${NAME}: `)).map(t => t.slice(NAME.length + 2));
const left = (h) => assistantWallet(h.view().assistant).left();
const clone = (o) => JSON.parse(JSON.stringify(o));

const WIN = { success: true, grant: 'session', session: { pcId: 'web' }, finding: null };
const WRONG = { success: false, reason: 'wrong_class' };

/** The fixture's machine `web`, not yet scanned. Also what the server would then answer. */
function untouched(cards = 2, { findings } = {}) {
    const b = loadFixture('techniques');
    b.techniques = {};
    for (let i = 1; i <= cards; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    const lists = () => [entry.hosts, ...entry.networks.map(x => x.hosts)];
    const full = clone(entry.hosts.find(x => x.id === 'web'));
    for (const f of full.findings) delete f.fits;
    const service = full.findings[0].service;
    const found = (findings ?? [{}]).map((over, i) => ({
        ...clone(full.findings[0]), id: i ? `${full.findings[0].id}_${i}` : full.findings[0].id, alias: `f${i + 1}`,
        status: 'unconfirmed', needs: [], ...over
    }));
    const scanned = { ...full, findings: [] };
    const bare = { ...scanned, scanned: false };
    delete bare.services;
    const serve = (row) => { for (const list of lists()) { const i = list.findIndex(x => x.id === 'web'); if (i >= 0) list[i] = clone(row); } };
    serve(bare);
    const checkAnswer = (name) => ({ success: true, hostId: 'web', service: name, findings: name === service ? found.map(f => ({ ...f, status: 'unconfirmed', needs: [] })) : [] });
    return { b, scanned, found, service, serve, checkAnswer, services: full.services.map(s => s.name) };
}

async function cast(b, assistant = {}, params = {}) {
    forgetAssistantMemory();
    const h = await mount(b, { hold: true, params: { assistant: { tokens: 12000, ...assistant }, hailGapMs: 0, skin: 'cli', ...params } });
    h.view().castTarget = 'web';
    h.view().startCast();
    await settle();
    return h;
}

/** Scan, then a check of every service. */
async function look(h, m) {
    m.serve(m.scanned);
    await step(h, { success: true, host: m.scanned });
    for (const name of m.services) {
        const call = h.calls.at(-1);
        assert.deepEqual([call[0], call[2]], ['check', { hostId: 'web', service: name }]);
        // The refetch after a check serves what has been found so far
        const answer = m.checkAnswer(name);
        if (answer.findings.length) m.serve({ ...m.scanned, findings: answer.findings });
        await step(h, answer);
    }
}
const confirmed = async (h, m, finding) => {
    m.serve({ ...m.scanned, findings: [finding] });
    await step(h, { success: true, finding });
};

test('the looking is paid once: a second cast on the machine costs only its attacks', async () => {
    const m = untouched(1);
    const h = await cast(m.b);
    await look(h, m);
    const afterLooking = assistantWallet(h.view().assistant).left();
    assert.equal(afterLooking, 12000 - 400);
    h.view().stopHail();
    await step(h, { success: true, finding: { ...m.found[0], status: 'confirmed' } });
    const before = assistantWallet(h.view().assistant).left();
    h.view().runHail('web');
    await settle();
    assert.equal(assistantWallet(h.view().assistant).left(), before, 'no second look price');
    h.end();
});

test('already in is said before the tokens are looked at', async () => {
    const m = untouched(1);
    for (const host of [...m.b.footholds[0].hosts, ...m.b.footholds[0].networks.flatMap(n => n.hosts)]) {
        if (host.id === 'web') host.session = { pcId: 'web', via: 'technique' };
    }
    const h = await cast(m.b, { tokens: 100 });
    assert.match(said(h).join('\n'), /Already in on /);
    assert.doesNotMatch(said(h).join('\n'), /Out of/);
    h.end();
});
