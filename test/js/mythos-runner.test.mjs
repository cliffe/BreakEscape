// The assistant's run (hail-runner.js) in the full console and the friendly view: the same runner,
// the player's own requests one at a time, sweep and scan first when needed, tokens spent after use.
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

test('a cast opens the console at the machine: every line from the template list, tokens spent after use', async () => {
    const { b } = body(3);
    const h = await cast(b);
    assert.equal(h.view().mounted, 'cli');
    assert.equal(h.view().openMachine, 'web');
    await step(h, WRONG);
    await step(h, WIN);
    assert.equal(uses(h).length, 2);
    // One line per attack (a wrong one is said with the next), each naming the service the scan showed;
    // the ending and the cost together
    assert.deepEqual(said(h), [
        '1 vulnerability. 3 tries. Up to 1,200 tokens, closest match first.',
        'Next up: Attack 1 on Brackley PrintPanel 2.0.',
        'No luck with Attack 1. Next: Attack 2 on Brackley PrintPanel 2.0.',
        "I'm in. Session open on Web gateway. Spent 1,000 tokens. 11,000 left."
    ]);
    assert.equal(left(settingsOf(h)), 12000 - 1000);
    // The reason is the console's, said once; the assistant's line only moves on
    const why = logFor(h.view().footholdId).lines.map(l => l.map(s => s.text).join('')).filter(t => /different kind of vulnerability/.test(t));
    assert.equal(why.length, 1);
    // Each attack printed its own command line, through the scene's own path
    const echoes = logFor(h.view().footholdId).lines.filter(l => l[0]?.cls === 'prompt');
    assert.ok(echoes.length >= 2, 'the command lines are printed');
    // After a win the console stays at its prompt
    assert.equal(h.view().mounted, 'cli');
    assert.deepEqual(h.opened, []);
    h.end();
});

test('tokens running out part-way: it stops before the attack it cannot pay for, never below zero', async () => {
    const { b } = body(5);
    const h = await cast(b, { assistant: SETTINGS({ tokens: 800 + 200 + 100 }) });
    await step(h, WRONG);
    await step(h, WRONG);
    await step(h, WRONG);
    assert.equal(uses(h).length, 2);
    assert.equal(left(settingsOf(h)), 100);
    const lines = said(h);
    assert.equal(lines.at(-2), `Not enough ${NAME} tokens for this: 100 left, 200 needed. You can still attack it yourself.`);
    h.end();
});

test('too few tokens to begin: nothing is sent, nothing spent', async () => {
    const { b } = body(3);
    const h = await cast(b, { assistant: SETTINGS({ tokens: 400 }) });
    assert.equal(sent(h).length, 0);
    assert.equal(left(settingsOf(h)), 400);
    assert.deepEqual(said(h), [`Not enough ${NAME} tokens for this: 400 left, 800 needed. You can still attack it yourself.`]);
    h.end();
});

test('the last token spent part-way: the "Out of" words', async () => {
    const { b } = body(5);
    const h = await cast(b, { assistant: SETTINGS({ tokens: 800 + 200 }) });
    await step(h, WRONG);
    await step(h, WRONG);
    await step(h, WRONG);
    assert.equal(left(settingsOf(h)), 0);
    assert.equal(said(h).at(-2), `Out of ${NAME} tokens: 0 left, 200 needed. Your attacks still work: pick one and press Run.`);
    h.end();
});

test('Stop: the attack already out gets its answer, nothing after it', async () => {
    const { b } = body(5);
    const h = await cast(b);
    await step(h, WRONG);
    h.view().stopHail();
    await step(h, WRONG);
    await step(h, WRONG);
    assert.equal(uses(h).length, 2);
    assert.match(said(h).at(-1), /^Stopped\. Tried 2\. Spent [\d,]+ tokens\./);
    assert.equal(left(settingsOf(h)), 12000 - 1000);
    h.end();
});

test('closing part-way sends nothing more', async () => {
    const { b } = body(5);
    const h = await cast(b);
    const settings = settingsOf(h);
    h.end();
    await step(h, WRONG);
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
    // The one that was out reached the server and is paid for
    assert.equal(left(settings), 12000 - 800);
});

test('a refused run stops it, and is paid for (it reached the server)', async () => {
    const { b } = body(5);
    const h = await cast(b);
    await step(h, { success: false, reason: 'not_responding' });
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
    assert.ok(said(h).at(-1).startsWith(`${MYTHOS_LINES.refused} Spent `), said(h).at(-1));
    assert.equal(left(settingsOf(h)), 12000 - 800);
    h.end();
});

test('a failed request stops it and costs nothing (it never reached the server)', async () => {
    const { b } = body(5);
    const h = await cast(b);
    await step(h, new Error('down'));
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
    assert.equal(said(h).at(-1), MYTHOS_LINES.failed);
    assert.equal(left(settingsOf(h)), 12000);
    h.end();
});

test('an unswept network: it sweeps and scans first through the player\'s own requests', async () => {
    const { b, full } = body(2, { swept: false });
    const h = await cast(b);
    assert.deepEqual(sent(h), [['scan', 'jack_a', { networkId: 'lab_net' }]]);
    const bare = { ...full, scanned: false, findings: [] };
    delete bare.services;
    // What the server holds after each step, for the refetch that follows it
    const serve = (row) => { b.footholds[0].hosts = [row]; b.footholds[0].networks[0] = { ...b.footholds[0].networks[0], swept: true, hosts: [row] }; };
    serve(bare);
    await step(h, { success: true, network: { id: 'lab_net', swept: true, hosts: [bare] } });
    assert.deepEqual(sent(h).at(-1), ['scan', 'jack_a', { hostId: 'web' }]);
    serve(full);
    await step(h, { success: true, host: full });
    assert.equal(uses(h).length, 1);
    await step(h, WRONG);
    await step(h, WRONG);
    assert.deepEqual(said(h).slice(0, 2), ["Lab network first. I'll have it mapped in a moment.", "Scanning Web gateway. It won't keep secrets from me."]);
    assert.match(said(h).at(-1), /^Nothing got in\. Tried 2\. Spent [\d,]+ tokens\./);
    assert.equal(left(settingsOf(h)), 12000 - 400 - 1000);
    h.end();
});

test('a machine that is not there after the sweep costs nothing', async () => {
    const { b } = body(2, { swept: false });
    const h = await cast(b, { target: 'nowhere' });
    await step(h, { success: true, network: { id: 'lab_net', swept: true, hosts: [] } });
    assert.equal(uses(h).length, 0);
    assert.equal(said(h).at(-1), 'Not found on any network you can reach. Nothing spent.');
    assert.equal(left(settingsOf(h)), 12000);
    h.end();
});

test('a machine already broken into: nothing sent, nothing spent', async () => {
    const { b } = body(3, { session: { pcId: 'web', via: 'technique' } });
    const h = await cast(b);
    assert.equal(sent(h).length, 0);
    assert.deepEqual(said(h), ['Already in on Web gateway. Nothing spent.']);
    assert.equal(left(settingsOf(h)), 12000);
    h.end();
});

test('tokens kept in the mission\'s global survive a reload (read back from the saved global)', async () => {
    const { b } = body(3);
    const assistant = SETTINGS({ tokensGlobal: 'assistant_tokens' });
    const h = await cast(b, { assistant });
    await step(h, WRONG);
    await step(h, WIN);
    const saved = window.gameState.globalVariables.assistant_tokens;
    assert.equal(saved, 12000 - 1000);
    h.end();
    forgetAssistantMemory();
    // A reload: a fresh page, the globals restored from the save
    const again = await mount(body(3).b, { hold: true, params: { assistant, hailGapMs: 0, skin: 'cli' } });
    window.gameState.globalVariables.assistant_tokens = saved;
    again.view().runHail('web');
    await settle();
    await step(again, WRONG);
    await step(again, WRONG);
    await step(again, WRONG);
    assert.equal(window.gameState.globalVariables.assistant_tokens, saved - 1200);
    again.end();
});

test('the console run sends exactly the requests that pressing Run on each by hand sends', async () => {
    const { b } = body(3);
    const auto = await cast(b);
    for (let i = 0; i < 3; i++) await step(auto, WRONG);
    const got = sent(auto);
    auto.end();

    const hand = await mount(body(3).b, { hold: true, params: { skin: 'gui' } });
    const q = (s) => hand.view().container.querySelector(s);
    for (let i = 1; i <= 3; i++) {
        q(`[data-finding="f1"] [data-technique="a${i}"] [data-action="select-technique"]`).click(); await settle();
        q('[data-panel-host="web"] .nv-run').click(); await settle();
        await step(hand, WRONG);
    }
    assert.deepEqual(got, sent(hand));
    assert.equal(got.length, 3);
    hand.end();
});

// A machine with nothing listening: the server records the scan, then answers not_needed
const NOT_NEEDED = { success: false, reason: 'not_needed' };
const LINE = MYTHOS_LINES.nothingListening.replace('{machine}', 'Web gateway');
const bareOf = (full) => { const bare = { ...full, scanned: false, findings: [] }; delete bare.services; return bare; };
const hold = (b, row) => { b.footholds[0].hosts = [row]; b.footholds[0].networks[0] = { ...b.footholds[0].networks[0], swept: true, hosts: [row] }; };
const emptyEnding = (h) => {
    assert.equal(uses(h).length, 0);
    assert.equal(said(h).at(-1), LINE);
    assert.equal(left(settingsOf(h)), 12000);
    assert.equal(h.view().hail.message, 'Nothing on it is listening.');
};

test('nothing listening: the run ends free, and a second cast is free and says the same', async () => {
    const { b, full } = body(2, { scanned: false });
    const h = await cast(b);
    assert.deepEqual(sent(h).at(-1), ['scan', 'jack_a', { hostId: 'web' }]);
    hold(b, { ...full, services: [], findings: [] });
    await step(h, NOT_NEEDED);
    emptyEnding(h);
    const calls = sent(h).length;
    assert.equal(await h.view().runHail('web'), 'empty');
    assert.equal(sent(h).length, calls);
    emptyEnding(h);
    h.end();
});

test('nothing listening, through a planted network box: the real 422 ends the run free, from the console and the friendly view', async () => {
    for (const skin of ['cli', 'panels']) {
        const { b, full } = body(2, { scanned: false });
        assert.equal(b.footholds[0].via, 'jack');
        const h = await cast(b, { skin });
        assert.deepEqual(sent(h).at(-1), ['scan', 'jack_a', { hostId: 'web' }]);
        hold(b, { ...full, services: [], findings: [] });
        // As api-client.js gives it: a 422 is thrown, with the answer as its body
        await step(h, Object.assign(new Error('422'), { status: 422, body: NOT_NEEDED }));
        emptyEnding(h);
        assert.ok(!said(h).some(t => t.startsWith(MYTHOS_LINES.refused)), 'never "Refused. Stopped."');
        h.end();
    }
});

test('nothing listening after a sweep: the look is still free', async () => {
    const { b, full } = body(2, { swept: false });
    const h = await cast(b);
    hold(b, bareOf(full));
    await step(h, { success: true, network: { id: 'lab_net', swept: true, hosts: [bareOf(full)] } });
    assert.equal(left(settingsOf(h)), 12000, 'the charge waits for the scan');
    hold(b, { ...full, services: [], findings: [] });
    await step(h, NOT_NEEDED);
    emptyEnding(h);
    h.end();
});

test('Stop after the sweep: the look is charged as before', async () => {
    const { b, full } = body(2, { swept: false });
    const h = await cast(b);
    h.view().stopHail();
    hold(b, bareOf(full));
    await step(h, { success: true, network: { id: 'lab_net', swept: true, hosts: [bareOf(full)] } });
    assert.equal(left(settingsOf(h)), 12000 - 400);
    assert.match(said(h).at(-1), /Spent 400 tokens\./);
    h.end();
});

test('a scan refused for another reason is charged and worded as before', async () => {
    const { b } = body(2, { scanned: false });
    const h = await cast(b);
    await step(h, { success: false, reason: 'not_responding' });
    assert.ok(said(h).at(-1).startsWith(`${MYTHOS_LINES.refused} Spent 400 `), said(h).at(-1));
    assert.equal(left(settingsOf(h)), 12000 - 400);
    assert.match(h.view().hail.message, /Tried 0 attacks\.$/);
    h.end();
});
