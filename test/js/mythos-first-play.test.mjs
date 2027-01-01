// Fixes from the first play in a browser (proof_mythos F1 to F9).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { logFor } = await imp('minigames/network-view/terminal-format.js');
const { forgetAssistantMemory, assistantWallet } = await imp('minigames/network-view/hail-runner.js');
const { MYTHOS_LINES, ASSISTANT_DEFAULTS } = await imp('minigames/network-view/mythos.js');

const NAME = ASSISTANT_DEFAULTS.name;
const uses = (h) => h.calls.filter(c => c[0] === 'technique');
const sent = (h) => h.calls.filter(c => c[0] !== 'network');
const tick = () => new Promise(r => setTimeout(r, 10));
const step = async (h, answer) => { await h.release(answer); await tick(); await settle(); };
const said = (h) => (logFor(h.view().footholdId)?.lines || []).map(l => l.map(s => s.text).join(''))
    .filter(t => t.startsWith(`${NAME}: `)).map(t => t.slice(NAME.length + 2));
const left = (settings) => assistantWallet(settings).left();

const WRONG = { success: false, reason: 'wrong_class' };
const WIN = { success: true, grant: 'session', session: { pcId: 'web' }, finding: null };

/** The fixture's machine `web` with `n` held cards that all match. */
function body(n = 3, { scanned = true, swept = true, session = null } = {}) {
    const b = loadFixture('techniques');
    b.techniques = {};
    for (let i = 1; i <= n; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; if (f.hostId === 'web') Object.assign(f, { status: 'confirmed', needs: [] }); }
        if (host.id === 'web' && session) host.session = session;
    }
    const web = entry.hosts.find(x => x.id === 'web');
    const full = JSON.parse(JSON.stringify(web));
    if (!scanned) for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        if (host.id === 'web') { host.scanned = false; delete host.services; host.findings = []; }
    }
    if (!swept) { entry.hosts = []; entry.networks[0].hosts = []; entry.networks[0].swept = false; }
    return { b, full };
}

const SETTINGS = (over = {}) => ({ tokens: 12000, ...over });
async function cast(b, { assistant = SETTINGS(), skin = 'cli', target = 'web' } = {}) {
    forgetAssistantMemory();
    const h = await mount(b, { hold: true, params: { assistant, hailGapMs: 0, skin } });
    const v = h.view();
    v.castTarget = target;
    v.startCast();
    await settle();
    return h;
}
const settingsOf = (h) => h.view().assistant;

const TAKE = { success: true, grant: 'credential', keyringChanged: true };

test('F1: a sign-in once taken is not bought again, and the server\'s "already" costs nothing', async () => {
    const { b } = body(3);
    const h = await cast(b);
    await step(h, TAKE);
    const after = left(settingsOf(h));
    const n = uses(h).length;
    assert.equal(await h.view().runHail('web'), 'already');
    assert.equal(uses(h).length, n);
    assert.equal(left(settingsOf(h)), after);
    assert.match(said(h).at(-1), /Nothing spent/);
    h.end();

    const g = await cast(body(3).b);
    await step(g, { ...TAKE, already: true });
    assert.equal(left(settingsOf(g)), 12000);
    assert.equal(uses(g).length, 1);
    assert.match(said(g).at(-1), /Nothing spent/);
    g.end();
});

test('F2: a sign-in is called a sign-in, not a session', async () => {
    const h = await cast(body(3).b);
    await step(h, TAKE);
    const line = said(h).at(-1);
    assert.match(line, /^I have a saved sign-in from Web gateway\..*keyring/);
    assert.doesNotMatch(said(h).join(' '), /Session open/);
    h.end();
});

test('F3: a wrong pick is refused in the server\'s own reason', async () => {
    const h = await cast(body(3).b);
    await step(h, WRONG);
    // Once, on the console's own line; the assistant does not repeat it
    const log = logFor(h.view().footholdId).lines.map(l => l.map(s => s.text).join(''));
    assert.equal(log.filter(l => /different kind of vulnerability/.test(l)).length, 1);
    assert.ok(!said(h).some(l => /different kind of vulnerability/.test(l)));
    assert.ok(!said(h).some(l => /different product/.test(l)));
    h.end();
});

test('F5: with an assistant a machine is named by hostname or name, never the mission\'s id', async () => {
    const { hostTarget, nameHosts } = await imp('minigames/network-view/cli-gen/defaults.js');
    nameHosts(false);
    assert.equal(hostTarget({ id: 'tm_pc_front', host: 'FRONT01' }), 'tm_pc_front');
    nameHosts(true);
    assert.equal(hostTarget({ id: 'tm_pc_front', host: 'FRONT01' }), 'FRONT01');
    assert.equal(hostTarget({ id: 'tm_dev_q7', name: 'Office printer' }), 'Office-printer');
    nameHosts(false);
});

test('the console title bar shows the tokens left while a run goes, and not after', async () => {
    const h = await cast(body(3).b);
    const meter = () => h.view().container.querySelector('[data-console-meter]');
    assert.equal(meter()?.textContent, `${left(settingsOf(h)).toLocaleString('en-GB')} tokens`);
    await step(h, TAKE);
    assert.equal(meter(), null);
    h.end();
});
