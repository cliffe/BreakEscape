// The map's "Read its mail" (network-view-map.js hailParts, network-view-minigame.js): on a held machine
// with unread mail, people on, and only while no Mythos run is on. The mail module is the real one with
// its functions stood in for, so no request is made.
// Run with: node test/js/network-mythos-mail-button.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

const { forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
test.beforeEach(() => forgetAssistantMemory());
test.afterEach(() => window.MinigameFramework?.endMinigame?.(false, null));

const PANEL = '[data-panel-host="web"]';
const q = (h, s) => h.view().container.querySelector(s);
const MAIL = `${PANEL} [data-mythos-mail]`;
const tick = () => new Promise((r) => setTimeout(r, 20));

function body({ held = true } = {}) {
    const b = loadFixture('techniques');
    b.techniques = { a1: { name: 'Attack 1', summary: '', itemId: 'card_1' } };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    for (const row of [...entry.hosts, ...entry.networks.flatMap((x) => x.hosts)]) {
        for (const f of row.findings) delete f.fits;
        if (row.id === 'web' && held) row.session = { displayName: 'Sam', via: 'technique' };
    }
    return b;
}

/** A mail module stood in for: `waiting` unread, `busy()` while a run is on. */
function fake({ waiting = 2, busy = false } = {}) {
    const m = { offers: [], busySaid: 0, waiting, busy };
    Object.assign(m, {
        mailWaiting: () => m.waiting,
        mythosBusy: () => m.busy,
        sayBusy: () => { m.busySaid++; return true; },
        offerMail: async (source, name) => { m.offers.push({ source, name }); return 'no'; }
    });
    return m;
}

async function open({ people = true, mail = fake(), name = 'Mythos', held = true } = {}) {
    const h = await mount(body({ held }), { params: { assistant: { tokens: 12000, name, ...(people ? { people: true } : {}) }, hailGapMs: 0 } });
    const view = h.view();
    await tick(); // the real module loads (people on only), then is stood in for
    if (view.mailbox) { view.mailbox = mail; view.redraw(); await settle(); }
    return { h, view, mail };
}

test('held with unread mail: the button, and a press offers it with the machine name', async () => {
    const { h, mail } = await open();
    const b = q(h, MAIL);
    assert.equal(b.textContent, 'Mythos: Read its mail');
    assert.ok(b.hasAttribute('data-assistant-mail'));
    assert.equal(mail.offers.length, 0); // nothing starts by itself
    b.click();
    await settle();
    assert.equal(mail.offers.length, 1);
    assert.deepEqual(mail.offers[0].source, { host: 'web' });
    assert.ok(mail.offers[0].name);
    h.end();
});

test('no button with nothing unread, no session, or a run on', async () => {
    for (const opts of [{ mail: fake({ waiting: 0 }) }, { held: false }, { mail: fake({ busy: true }) }]) {
        const { h } = await open(opts);
        assert.equal(q(h, '[data-mythos-mail]'), null);
        h.end();
    }
});

test('people off: the module is not loaded and there is no button', async () => {
    const { h, view } = await open({ people: false });
    assert.equal(view.mailbox, null);
    assert.equal(q(h, '[data-mythos-mail]'), null);
    h.end();
});

test("the assistant's name goes in as text", async () => {
    const { h } = await open({ name: '<img src=x>' });
    assert.equal(q(h, MAIL).textContent, '<img src=x>: Read its mail');
    assert.equal(q(h, `${MAIL} img`), null);
    h.end();
});

test('a press on the assistant while a mail run is on says busy and starts nothing', async () => {
    const mail = fake({ busy: true });
    const { h, view } = await open({ mail });
    view.hailPress('web');
    await settle();
    assert.equal(mail.busySaid, 1);
    assert.notEqual(view.hail?.running, true);
    assert.equal(h.calls.filter((c) => c[0] === 'technique').length, 0);
    h.end();
});

test('closing the view removes the mail-read listener', async () => {
    const removed = [];
    const real = window.removeEventListener.bind(window);
    window.removeEventListener = (type, ...rest) => { removed.push(type); real(type, ...rest); };
    try {
        const { h } = await open();
        h.end();
        await settle();
        assert.ok(removed.includes('mythos-mail-read'));
    } finally { window.removeEventListener = real; }
});

test('a machine run that starts takes a finished mail box away', async () => {
    const { h, view } = await open({ held: false });
    const box = document.createElement('div');
    box.setAttribute('data-mythos-mailbox', '');
    document.body.appendChild(box);
    const run = view.runHail('web');
    assert.equal(box.isConnected, false);
    view.stopHail();
    await run;
    h.end();
});

test("a mail offer that comes to nothing says so on the machine's row", async () => {
    const mail = fake();
    mail.offerMail = async () => 'none';
    const { h } = await open({ mail, name: 'Helper' });
    q(h, MAIL).click();
    await settle();
    assert.equal(q(h, `${PANEL} .nv-hail-status`).textContent, "Helper can't read the mail there just now. Nothing spent.");
    h.end();
});

test("the row's \"can't read\" line goes when it is asked again, and when the mail has been read another way", async () => {
    const mail = fake();
    let got = 'none';
    mail.offerMail = async () => got;
    const { h } = await open({ mail, name: 'Helper' });
    const line = () => (q(h, `${PANEL} .nv-hail-status`)?.textContent || '').includes("can't read the mail");
    q(h, MAIL).click();
    await settle();
    assert.equal(line(), true);
    got = 'no';
    q(h, MAIL).click();
    await settle();
    assert.equal(line(), false, 'asked again');
    got = 'none';
    q(h, MAIL).click();
    await settle();
    assert.equal(line(), true);
    window.dispatchEvent(new window.CustomEvent('mythos-mail-read'));
    await settle();
    assert.equal(line(), false, 'read from a cast');
    h.end();
});
