// Every kind of win ends a Mythos run as a win, and the console's ending, the panel's footer line and
// the machine's badge agree, in both views and from both routes (a tap's cast, the panel's button).
// Run with: node test/js/mythos-win-agree.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { logFor } = await imp('minigames/network-view/terminal-format.js');
const { forgetAssistantMemory, assistantWallet } = await imp('minigames/network-view/hail-runner.js');
const { ASSISTANT_DEFAULTS, fillLine } = await imp('minigames/network-view/mythos.js');
const { badgeOf, BADGES } = await imp('minigames/network-view/network-view-map.js');

const NAME = ASSISTANT_DEFAULTS.name;
const uses = (h) => h.calls.filter(c => c[0] === 'technique');
const tick = () => new Promise(r => setTimeout(r, 10));
const step = async (h, answer) => { await h.release(answer); await tick(); await settle(); };
const said = (h) => (logFor(h.view().footholdId)?.lines || []).map(l => l.map(s => s.text).join(''))
    .filter(t => t.startsWith(`${NAME}: `)).map(t => t.slice(NAME.length + 2));
const left = (h) => assistantWallet(h.view().assistant).left();
const footer = (h) => h.view().container?.querySelector?.('[data-panel-host="web"] .nv-hail-status')?.textContent ?? '';
const webRow = (h) => h.view().allRows().find(r => r.id === 'web');
const badge = (h) => badgeOf(webRow(h), null, h.view().workedBy, h.view().view);

const WRONG = { success: false, reason: 'wrong_class' };
const WINS = {
    session: { answer: { success: true, grant: 'session', session: { pcId: 'web' }, finding: null }, line: 'won', badge: 'in' },
    credential: { answer: { success: true, grant: 'credential', keyringChanged: true }, line: 'wonSignIn', badge: 'signin' },
    record: { answer: { success: true, grant: 'record' }, line: 'wonRecord', badge: 'in' }
};

/** The fixture's machine `web` with `n` held cards that all match; `second` adds a second open finding. */
function body(n = 3, { second = false } = {}) {
    const b = loadFixture('techniques');
    b.techniques = {};
    for (let i = 1; i <= n; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; if (f.hostId === 'web') Object.assign(f, { status: 'confirmed', needs: [] }); }
        if (host.id === 'web' && second) host.findings.push({ ...host.findings[0], id: 'web.web.second', alias: 'V-2' });
    }
    return b;
}

async function open(b, { skin, route, tokens = 12000 }) {
    forgetAssistantMemory();
    const h = await mount(b, { hold: true, params: { assistant: { tokens }, hailGapMs: 0, skin } });
    const v = h.view();
    if (route === 'tap') { v.castTarget = 'web'; v.startCast(); } else v.hailPress('web');
    await settle();
    return h;
}

for (const skin of ['cli', 'gui']) for (const route of ['tap', 'panel']) for (const [kind, win] of Object.entries(WINS)) {
    test(`${skin}, ${route}: a ${kind} win ends the run, and every part of the screen agrees`, async () => {
        const b = body(3);
        const h = await open(b, { skin, route });
        await step(h, WRONG);
        // The refetch after a session win lists the session, as the server's does
        if (kind === 'session') for (const f of b.footholds) for (const r of [...f.hosts, ...f.networks.flatMap(n => n.hosts)]) if (r.id === 'web') r.session = { via: 'technique', pcId: 'web' };
        await step(h, win.answer);
        // It stopped at the win: nothing more sent, nothing more charged
        assert.equal(uses(h).length, 2);
        assert.equal(left(h), 12000 - 1000);
        const lines = said(h);
        // The win and what it cost, in one line
        assert.ok(lines.at(-1).startsWith(`${fillLine(win.line, { machine: 'Web gateway' })} `), lines.at(-1));
        assert.match(lines.at(-1), / (Spent|That cost) 1,000 tokens/);
        assert.ok(!lines.some(l => /got in/.test(l)), lines.join('\n'));
        assert.doesNotMatch(footer(h), /Not compromised|got in/);
        assert.equal(badge(h), win.badge, `${kind} badge is ${BADGES[win.badge]}`);
        h.end();
    });
}

test('a record the server says was taken before: says so, costs nothing, and is not tried again', async () => {
    const h = await open(body(3), { skin: 'cli', route: 'tap' });
    const before = left(h);
    await step(h, { success: true, grant: 'record', already: true });
    assert.equal(left(h), before, 'nothing paid: the machine needed no looking');
    assert.match(said(h).join('\n'), /Nothing left for me to try on Web gateway\. Nothing spent\./);
    assert.equal(uses(h).length, 1);
    h.end();
    // A second run on the same machine sends nothing and spends nothing
    const h2 = await mount(body(3), { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0, skin: 'cli' } });
    const v2 = h2.view();
    const spent = left(h2);
    v2.hailPress('web');
    await settle();
    assert.equal(uses(h2).length, 0);
    assert.equal(left(h2), spent);
    h2.end();
});

for (const [kind, ending] of [['running out of tokens', 'out'], ['every attack failing', 'end'], ['Stop', 'stopped']]) {
    test(`a record won before, then a later run ends by ${kind}: never "nothing got in"`, async () => {
        const h = await open(body(3, { second: true }), { skin: 'gui', route: 'panel', tokens: ending === 'out' ? 400 + 800 + 800 + 200 : 12000 });
        await step(h, WINS.record.answer);
        assert.equal(badge(h), 'in');
        // The next run attacks the finding still open
        h.view().hailPress('web');
        await settle();
        if (ending === 'stopped') { h.view().hailPress('web'); await step(h, WRONG); }
        else for (let i = 0; i < 3 && h.view().hail?.running; i++) await step(h, WRONG);
        const lines = said(h);
        assert.ok(!lines.some(l => /Nothing got in|none got in/.test(l)), lines.join('\n'));
        if (ending === 'end') assert.match(lines.at(-1), /nothing more got in/i);
        assert.doesNotMatch(footer(h), /Not compromised|Nothing got in/);
        assert.equal(badge(h), 'in');
        h.end();
    });
}
