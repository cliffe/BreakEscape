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

test('an untouched machine: scan, check, confirm and attack, ending in a win', async () => {
    const m = untouched(2);
    const h = await cast(m.b);
    await look(h, m);
    await confirmed(h, m, { ...m.found[0], status: 'confirmed' });
    await step(h, WRONG);
    await step(h, WIN);
    assert.deepEqual(sent(h), ['scan', ...m.services.map(() => 'check'), 'confirm', 'technique', 'technique']);
    const words = said(h);
    assert.match(words[0], /^Scanning /);
    assert.equal(words.filter(t => /^(Checking|Now|Going through) /.test(t)).length, m.services.length);
    assert.ok(words.includes("Testing f1 to see whether it's real. I don't guess."));
    assert.match(words.at(-2), /^I'm in\./);
    // Looking costs the one opening charge; 800 for the first attack, 200 for the next
    assert.equal(left(h), 12000 - 400 - 1000);
    // Every step printed a command line of its own
    assert.ok(lines(h).filter(t => !t.startsWith(`${NAME}: `) && /scan|check|confirm|run|use/i.test(t)).length >= sent(h).length);
    h.end();
});

test('a fully patched machine: says nothing was found, runs no attack and never says they do not fit', async () => {
    const m = untouched(2, { findings: [] });
    const h = await cast(m.b);
    await look(h, m);
    assert.ok(!sent(h).includes('technique'));
    assert.match(said(h).at(-2), /: no vulnerability found\. No attack run\.$/);
    assert.ok(!said(h).some(t => /fit/.test(t)));
    assert.equal(left(h), 11600);
    h.end();
});

test('a false positive and a fixed finding are said and skipped', async () => {
    const m = untouched(2, { findings: [{ status: 'false' }, { status: 'confirmed', fixed: true }] });
    const h = await cast(m.b);
    await look(h, m);
    const [decoy, patched] = m.found;
    // Confirm each in turn; the server's answers say which is which
    m.serve({ ...m.scanned, findings: [decoy, { ...patched, status: 'unconfirmed', fixed: undefined }] });
    await step(h, { success: true, finding: decoy });
    m.serve({ ...m.scanned, findings: [decoy, patched] });
    await step(h, { success: true, finding: patched });
    assert.ok(!sent(h).includes('technique'));
    assert.ok(said(h).includes('f1 is a false positive. Skipping it.'), said(h).join('\n'));
    assert.ok(said(h).includes('f2 has been fixed. Skipping it.'));
    assert.match(said(h).at(-2), /^Checked .* on .*: 2 findings, none open to an attack you hold\. No attack run\.$/);
    h.end();
});

test('stopping part-way through the checks sends nothing after the one already out', async () => {
    const m = untouched(2);
    const h = await cast(m.b);
    m.serve(m.scanned);
    await step(h, { success: true, host: m.scanned });
    assert.equal(sent(h).at(-1), 'check');
    h.view().stopHail();
    await step(h, m.checkAnswer(m.services[0]));
    await step(h);
    assert.deepEqual(sent(h), ['scan', 'check']);
    assert.equal(said(h).at(-2), 'Stopped. No attack run.');
    assert.equal(left(h), 11600);
    h.end();
});

test('tokens running out: the looking is paid once, then it stops before the attack it cannot pay for', async () => {
    const m = untouched(4);
    const h = await cast(m.b, { tokens: 400 + 800 + 200 + 100 });
    await look(h, m);
    await confirmed(h, m, { ...m.found[0], status: 'confirmed' });
    await step(h, WRONG);
    await step(h, WRONG);
    await step(h, WRONG);
    assert.equal(sent(h).filter(c => c === 'technique').length, 2);
    assert.equal(left(h), 100);
    assert.ok(said(h).some(t => /^Not enough /.test(t)));
    h.end();
});

test('the friendly view: the button is ready on an untouched machine and does the same', async () => {
    const m = untouched(2);
    forgetAssistantMemory();
    const h = await mount(m.b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0, skin: 'gui' } });
    const button = h.view().gameContainer.querySelector('[data-panel-host="web"] [data-hail]');
    assert.ok(button, 'the button is on the panel');
    assert.equal(button.hasAttribute('disabled'), false);
    h.view().hailPress('web');
    await settle();
    await look(h, m);
    await confirmed(h, m, { ...m.found[0], status: 'confirmed' });
    await step(h, WIN);
    assert.deepEqual(sent(h), ['scan', ...m.services.map(() => 'check'), 'confirm', 'technique']);
    h.end();
});

test('the most the run can spend is given with the looking in it', async () => {
    const m = untouched(2);
    const h = await cast(m.b);
    await look(h, m);
    await confirmed(h, m, { ...m.found[0], status: 'confirmed' });
    await step(h, WRONG);
    await step(h, WRONG);
    const most = Number(said(h).find(t => t.startsWith('Up to ')).match(/\d+/)[0]);
    const spent = 12000 - left(h);
    assert.ok(spent <= most, `spent ${spent}, said up to ${most}`);
    // Nothing got in, so no "Worth it"
    assert.ok(!said(h).some(t => /Worth it/.test(t)));
    h.end();
});

test('the panel button is a cast: the console, the spoken lines and the spend, the saved view kept', async () => {
    const { readPick } = await imp('minigames/network-view/skin-choice.js');
    const m = untouched(2);
    forgetAssistantMemory();
    const h = await mount(m.b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0, skin: 'gui' } });
    // No figure on the button while the looking may still turn up more to attack
    const button = h.view().gameContainer.querySelector('[data-panel-host="web"] [data-hail]');
    assert.equal(button.getAttribute('data-assistant-meter') || '', '');
    const saved = readPick();
    button.click();
    await settle();
    assert.equal(h.view().mounted, 'cli');
    assert.equal(readPick(), saved);
    await look(h, m);
    await confirmed(h, m, { ...m.found[0], status: 'confirmed' });
    await step(h, WIN);
    assert.ok(said(h).some(t => t.startsWith('Up to ')));
    assert.ok(said(h).some(t => /tokens\..*left\.$/.test(t)), said(h).join(' | '));
    h.end();
});

test('the lines are in the first person, and "Worth it" waits for getting in', async () => {
    const { MYTHOS_LINES, MYTHOS_VARIANTS } = await imp('minigames/network-view/mythos.js');
    const every = (key) => [MYTHOS_LINES[key], ...(MYTHOS_VARIANTS[key] || [])];
    assert.ok(every('noReach').every(t => t.startsWith('I can')));
    assert.ok(every('check').every(t => !t.startsWith('Now ')));
    // Nothing left is not being in: a machine taken by a saved sign-in or a record has no session
    assert.ok(every('taken').every(t => /nothing left for me to try on/i.test(t) && !/already in/i.test(t)));
    assert.ok(every('spent').every(t => !/Worth it/.test(t)));
    assert.ok(every('wrongPick').every(t => !t.includes('{why}')));
});
