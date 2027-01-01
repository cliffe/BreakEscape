// The Hail Mary button on a machine's panel: off unless the mission says so, one run at a time through
// the Run button's own requests, and every way of stopping it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle, imp } from './support/network-view-harness.mjs';

// Without a tokens global the count lasts as long as the page, so each test starts with a full one.
// A failed test leaves its view open, and the view's refetch timer would keep the file running.
const { assistantWallet, forgetAssistantMemory } = await imp('minigames/network-view/hail-runner.js');
test.beforeEach(() => forgetAssistantMemory());
test.afterEach(() => window.MinigameFramework?.endMinigame?.(false, null));

const root = (h) => h.view().container;
const q = (h, s) => root(h).querySelector(s);
const click = async (h, s) => { const el = q(h, s); assert.ok(el, `no ${s}`); el.click(); await settle(); };
const HAIL = '[data-panel-host="web"] [data-hail]';
const statusText = (h) => q(h, '[data-panel-host="web"] .nv-hail-status')?.textContent ?? null;
const liveText = (h) => q(h, '.nv-hail-live')?.textContent ?? null;
const uses = (h) => h.calls.filter(c => c[0] === 'technique');
const tick = () => new Promise(r => setTimeout(r, 10));
const step = async (h, answer) => { await h.release(answer); await tick(); await settle(); };

const WRONG = { success: false, reason: 'wrong_class' };
const WIN = { success: true, grant: 'session', session: { pcId: 'web' }, finding: null };

/** The fixture's machine `web` with `n` held cards that all match. */
function body(n = 3, { status = 'confirmed', needs = [] } = {}) {
    const b = loadFixture('techniques');
    b.techniques = {};
    for (let i = 1; i <= n; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    delete b.techniqueHints;
    const entry = b.footholds[0];
    for (const host of [...entry.hosts, ...entry.networks.flatMap(x => x.hosts)]) {
        for (const f of host.findings) { delete f.fits; if (f.hostId === 'web') Object.assign(f, { status, needs }); }
    }
    return b;
}
const open = (b, params = {}, extra = {}) => mount(b, { hold: true, params: { assistant: { tokens: 12000 }, hailGapMs: 0, ...params }, ...extra });

test('off by default: no button, no live line', async () => {
    const h = await mount(body());
    assert.equal(q(h, '[data-hail]'), null);
    assert.equal(q(h, '.nv-hail-live'), null);
    h.end();
});

test('hailMary alone gives the friendly view no button (it turns on the console command only)', async () => {
    const h = await mount(body(), { params: { hailMary: true } });
    assert.equal(q(h, '[data-hail]'), null);
    h.end();
});

test('the button shows the tokens, the most it can cost and a "?" help, all as text', async () => {
    const h = await open(body(3));
    assert.equal(q(h, HAIL).textContent, 'Mythos');
    assert.equal(q(h, '[data-panel-host="web"] .nv-hail-meter').textContent, 'You have 12,000 tokens. A run here costs up to 1,200.');
    const about = q(h, '[data-panel-host="web"] [data-assistant-about]');
    assert.ok(about.hidden);
    await click(h, '[data-panel-host="web"] [data-assistant-help]');
    assert.equal(q(h, '[data-panel-host="web"] [data-assistant-about]').hidden, false);
    assert.match(q(h, '[data-panel-host="web"] [data-assistant-about]').textContent, /^A simulated AI assistant/);
    h.end();
});

test('the help opens over the list with focus in it; X and Esc close only the help, focus back on "?"', async () => {
    const h = await open(body(3));
    const P = '[data-panel-host="web"]';
    const doc = root(h).ownerDocument;
    await click(h, `${P} [data-assistant-help]`);
    const box = q(h, `${P} [data-assistant-about-box]`);
    assert.equal(box.hidden, false);
    assert.equal(doc.activeElement, box, 'focus goes into the help');
    assert.equal(q(h, `${P} [data-assistant-help]`).getAttribute('aria-controls'), box.id);
    // X closes it, and the focus goes back to "?"
    await click(h, `${P} [data-assistant-help-close]`);
    assert.equal(q(h, `${P} [data-assistant-about-box]`).hidden, true);
    assert.equal(q(h, `${P} [data-assistant-about]`).hidden, true);
    assert.equal(doc.activeElement, q(h, `${P} [data-assistant-help]`));
    // Esc closes the help alone: the screen stays, and a second Esc is the screen's own again
    await click(h, `${P} [data-assistant-help]`);
    let prevented = false;
    assert.equal(h.view().handleEscapeKey({ preventDefault: () => { prevented = true; } }), true);
    assert.ok(prevented);
    await settle();
    assert.equal(q(h, `${P} [data-assistant-about-box]`).hidden, true);
    assert.equal(doc.activeElement, q(h, `${P} [data-assistant-help]`));
    assert.equal(h.view().handleEscapeKey({}), false);
    assert.ok(root(h).isConnected !== false);
    h.end();
});

test('a win on the third run: nothing runs after it', async () => {
    const b = body(5);
    const h = await open(b);
    await click(h, HAIL);
    assert.equal(statusText(h), 'Trying 1 of 5: Attack 1');
    assert.equal(liveText(h), 'Trying 1 of 5: Attack 1');
    assert.equal(q(h, HAIL).textContent, 'Stop');
    assert.equal(document.activeElement, q(h, HAIL));
    assert.ok(q(h, '[data-panel-host="web"] .nv-run').disabled);
    assert.ok([...root(h).querySelectorAll('[data-choose]')].every(b => b.disabled));
    await step(h, WRONG);
    await step(h, WRONG);
    assert.equal(statusText(h), 'Trying 3 of 5: Attack 3');
    // The server lists the session it gave on the machine, naming the finding it came from
    const finding = uses(h)[2][2].findingId;
    const rows = [b.footholds[0], ...b.footholds[0].networks].flatMap(x => x.hosts);
    for (const row of rows) if (row.id === 'web') row.session = { displayName: 'Sam', via: 'technique', finding };
    await step(h, WIN);
    assert.equal(uses(h).length, 3);
    assert.equal(statusText(h), null);
    assert.ok(q(h, '[data-result="ok"]'));
    h.end();
});

test('no win: the line says how many were tried', async () => {
    const h = await open(body(5));
    await click(h, HAIL);
    for (let i = 0; i < 5; i++) await step(h, WRONG);
    assert.equal(uses(h).length, 5);
    assert.equal(statusText(h), 'Not compromised. Tried 5 attacks.');
    assert.equal(liveText(h), 'Not compromised. Tried 5 attacks.');
    assert.equal(q(h, HAIL).textContent, 'Mythos');
    assert.ok(!q(h, '[data-choose="web01"]').disabled);
    h.end();
});

for (const [name, press] of [['the Stop button', (h) => click(h, HAIL)], ['a second press', async (h) => h.view().hailPress('web')]]) {
    test(`stop part-way by ${name}`, async () => {
        const h = await open(body(5));
        await click(h, HAIL);
        await step(h, WRONG);
        await press(h);
        await step(h, WRONG);
        await step(h, WRONG);
        assert.equal(uses(h).length, 2);
        assert.equal(statusText(h), 'Stopped. Tried 2 attacks.');
        h.end();
    });
}

test('closing part-way sends nothing more', async () => {
    const h = await open(body(5));
    await click(h, HAIL);
    h.end();
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
});

test('switching to the full console stops it', async () => {
    const h = await open(body(5), { skin: 'gui' });
    await click(h, HAIL);
    assert.equal(h.view().pressSkin('cli'), true);
    await step(h, WRONG);
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
    h.end();
});

test('unplugging stops it', async () => {
    const h = await open(body(5), {}, { unplug: true });
    await click(h, HAIL);
    h.view().unplugBox();
    await settle();
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
});

test('stopped while the test is out: no attack follows it', async () => {
    const h = await open(body(2, { status: 'unconfirmed' }));
    await click(h, HAIL);
    await click(h, HAIL);
    await step(h, { success: true, finding: { ...body().footholds[0].hosts[0].findings[0], status: 'confirmed' } });
    assert.equal(uses(h).length, 0);
    assert.equal(statusText(h), 'Stopped. Tried 0 attacks.');
    h.end();
});

for (const [name, answer, said] of [['a refusal', { success: false, reason: 'not_responding' }, 'That host is not responding.'],
    ['a failed request', new Error('down'), 'The link did not answer. Try again.']]) {
    test(`${name} stops it`, async () => {
        const h = await open(body(5));
        await click(h, HAIL);
        await step(h, answer);
        await step(h, WRONG);
        assert.equal(uses(h).length, 1);
        assert.equal(statusText(h), `${said} Tried 1 attack.`);
        h.end();
    });
}

test('an unmet need refused by the server leaves that weak spot out and goes on to nothing else', async () => {
    const h = await open(body(3));
    await click(h, HAIL);
    await step(h, { success: false, reason: 'need_unmet', need: { label: 'the key' } });
    assert.equal(uses(h).length, 1);
    assert.equal(statusText(h), 'Not compromised. Tried 1 attack.');
    h.end();
});

// All known and nothing open with an attack held (its one vulnerability waits on a need): nothing
// for the assistant to do, so no button to press (hail-runner.js whatLeft), and nothing sent or spent
test('nothing ready: no button, no attack sent and nothing spent', async () => {
    const h = await open(body(3, { needs: [{ kind: 'fact', label: 'key', met: false }] }));
    await tick();
    assert.equal(q(h, HAIL), null);
    assert.equal(uses(h).length, 0);
    assert.equal(assistantWallet(h.view().assistant).left(), 12000);
    h.end();
});

// A tested machine, so attacks only (the checks and confirms are mythos-looking.test.mjs's)
test('sends exactly the requests that pressing Run on each by hand sends', async () => {
    const answers = [WRONG, WRONG, WRONG];
    const auto = await open(body(3));
    await click(auto, HAIL);
    for (const a of answers) await step(auto, a);
    const sent = auto.calls.filter(c => c[0] !== 'network');
    auto.end();

    const hand = await open(body(3));
    for (let i = 1; i <= 3; i++) {
        await click(hand, `[data-finding="f1"] [data-technique="a${i}"] [data-action="select-technique"]`);
        await click(hand, '[data-panel-host="web"] .nv-run');
        await step(hand, WRONG);
    }
    assert.deepEqual(sent, hand.calls.filter(c => c[0] !== 'network'));
    assert.equal(sent.length, 3);
    hand.end();
});

const drag = (h, type, el) => {
    const e = new window.Event(type, { bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return e;
};

test('while it runs a card cannot be dragged, and no drop, press or direct call sends a second request', async () => {
    const h = await open(body(3));
    const alias = () => q(h, '[data-panel-host="web"] [data-finding]').dataset.finding;
    const card = () => q(h, '[data-panel-host="web"] [data-technique="a3"]');
    assert.equal(card().getAttribute('draggable'), 'true');
    await click(h, HAIL);
    const sent = h.calls.length;
    assert.equal(q(h, '[draggable]'), null);
    assert.equal(drag(h, 'dragstart', card()).defaultPrevented, true);
    drag(h, 'drop', q(h, '[data-panel-host="web"] [data-finding]'));
    const view = h.view();
    const offer = view.currentOffers().find(o => o.action === 'use' && o.ids.techniqueId === 'a3');
    assert.equal((await view.dropCard('a3', alias())).sent, false);
    assert.equal((await view.dispatch(offer)).sent, false);
    assert.equal((await view.perform(offer)).sent, false);
    view.selectTechnique('a3');
    view.selectFinding(alias());
    await view.useSelected();
    await settle();
    assert.equal(h.calls.length, sent, JSON.stringify(h.calls));
    for (let i = 0; i < 3; i++) await step(h, WRONG);
    assert.equal(uses(h).length, 3);
    assert.equal(card().getAttribute('draggable'), 'true');
    h.end();
});

test('it does not start while a Run is still out', async () => {
    const h = await open(body(3));
    const view = h.view();
    view.perform(view.currentOffers().find(o => o.action === 'use' && o.ids.techniqueId === 'a1'));
    await settle();
    view.hailPress('web');
    await settle();
    assert.equal(h.calls.length, 1);
    assert.equal(view.hail, null);
    await step(h, WRONG);
    h.end();
});

test('a held Enter on the button: the repeated key is ignored', async () => {
    const h = await open(body(3));
    const key = (repeat) => {
        const e = new window.KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true });
        q(h, HAIL).dispatchEvent(e);
        return e.defaultPrevented;
    };
    assert.equal(key(false), false);
    await click(h, HAIL);
    assert.equal(key(true), true, 'the browser then makes no click of it');
    h.end();
});

test('once every matching attack has failed, the box points elsewhere in place of "pick another attack"', async () => {
    const h = await open(body(2));
    const box = () => q(h, '[data-panel-host="web"] [data-result="fail"]').textContent;
    await click(h, HAIL);
    await step(h, WRONG);
    assert.match(box(), /then pick another attack/);
    await step(h, WRONG);
    assert.doesNotMatch(box(), /pick another attack/i);
    assert.ok(box().includes('None of the attacks you hold fits this one. Another machine, or another way in, may work.'), box());
    assert.doesNotMatch(box(), /closed|used up|no more tries/i);
    h.end();
});

test('two machines: one runs, the other shows no progress and cannot be chosen', async () => {
    const b = body(3);
    for (const host of [...b.footholds[0].hosts, ...b.footholds[0].networks.flatMap(x => x.hosts)]) {
        if (host.id === 'web01') for (const f of host.findings) Object.assign(f, { status: 'confirmed', needs: [] });
    }
    const h = await open(b);
    await click(h, HAIL);
    const other = '[data-panel-host="web01"]';
    assert.equal(q(h, `${other} .nv-hail-status`), null);
    assert.ok([...root(h).querySelectorAll(`${other} button:not([data-hail]):not([data-assistant-help]):not([data-assistant-help-close])`)].every(x => x.disabled));
    assert.equal(h.view().renderer.choose('web01'), false);
    h.view().hailPress('web01');
    assert.equal(h.view().hail.rowId, 'web', 'a press for another machine starts no second run');
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
    h.end();
});

test('the machine leaves the view during a run: the ending is said in the notice', async () => {
    const h = await open(body(5));
    await click(h, HAIL);
    const view = h.view();
    const entry = view.view;
    const without = (rows) => (rows || []).filter(r => r.id !== 'web');
    view.view = { ...entry, hosts: without(entry.hosts), networks: entry.networks.map(n => ({ ...n, hosts: without(n.hosts) })) };
    view.render();
    await step(h, WRONG);
    assert.equal(uses(h).length, 1);
    assert.equal(view.hail, null);
    assert.equal(q(h, '.network-view-notice').textContent, 'That machine is no longer listed. Tried 1 attack.');
    assert.match(q(h, '.nv-said').textContent, /no longer listed/);
    h.end();
});

test('closing in the gap between runs clears its timer', async () => {
    const real = { set: globalThis.setTimeout, clear: globalThis.clearTimeout };
    const gaps = new Set();
    globalThis.setTimeout = (fn, ms, ...rest) => { const t = real.set(fn, ms, ...rest); if (ms === 60000) gaps.add(t); return t; };
    globalThis.clearTimeout = (t) => { gaps.delete(t); real.clear(t); };
    try {
        const h = await open(body(5), { hailGapMs: 60000 });
        await click(h, HAIL);
        await step(h, WRONG);
        assert.equal(gaps.size, 1);
        const view = h.view();
        h.end();
        await settle();
        assert.equal(gaps.size, 0);
        assert.equal(view.hail.running, false);
    } finally {
        Object.assign(globalThis, { setTimeout: real.set, clearTimeout: real.clear });
    }
});

test('a switch to the console and back keeps the pick, the opened list and the scroll place', async () => {
    const places = new WeakMap();
    const proto = window.Element.prototype;
    const was = Object.getOwnPropertyDescriptor(proto, 'scrollTop');
    Object.defineProperty(proto, 'scrollTop', { configurable: true, get() { return places.get(this) || 0; }, set(v) { places.set(this, v); } });
    try {
        const h = await open(body(6), { skin: 'gui' });
        const panel = '[data-panel-host="web"]';
        await click(h, `${panel} [data-more]`);
        await click(h, `${panel} [data-technique="a6"] .nv-attack-pick`);
        q(h, '.nv-target').scrollTop = 120;
        h.view().pressSkin('cli');
        h.view().pressSkin('gui');
        await settle();
        assert.equal(q(h, `${panel} [data-technique="a6"] .nv-attack-pick`).getAttribute('aria-pressed'), 'true');
        assert.equal(q(h, `${panel} [data-more]`), null);
        assert.equal(q(h, '.nv-target').scrollTop, 120);
        h.end();
    } finally {
        if (was) Object.defineProperty(proto, 'scrollTop', was); else delete proto.scrollTop;
    }
});

test('one region stays on the page and speaks what the redrawn box says', async () => {
    const h = await open(body(3));
    const live = q(h, '.nv-said');
    assert.equal(live.getAttribute('aria-live'), 'polite');
    await click(h, HAIL);
    await step(h, WRONG);
    assert.equal(q(h, '.nv-said'), live);
    assert.match(live.textContent, /Did not work/);
    assert.equal(q(h, '.nv-result').getAttribute('role'), null);
    h.end();
});

test('a card dropped on a false, fixed or worked finding sends nothing and says why', async () => {
    for (const [name, change, words] of [
        ['false', { status: 'false' }, 'That vulnerability is false, so there is nothing to run against it.'],
        ['fixed', { status: 'confirmed', fixed: true }, 'That vulnerability is already fixed, so there is nothing to run against it.'],
        ['worked', null, 'That vulnerability has already been worked. Pick another one.']]) {
        const h = await open(body(3));
        const view = h.view();
        const finding = view.view.hosts.concat(...view.view.networks.map(n => n.hosts)).find(r => r.id === 'web').findings[0];
        if (change) Object.assign(finding, change);
        else view.workedBy.set(finding.id, { card: 'a1', grant: 'record' });
        view.render();
        const out = await view.renderer.dropCard('a1', finding.alias);
        assert.deepEqual(out, { sent: false }, name);
        assert.equal(uses(h).length, 0, name);
        assert.equal(q(h, '.network-view-notice').textContent, words, name);
        h.end();
    }
});
