// The Hail Mary button on a machine's panel: off unless the mission says so, one run at a time through
// the Run button's own requests, and every way of stopping it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle } from './support/network-view-harness.mjs';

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
const open = (b, params = {}, extra = {}) => mount(b, { hold: true, params: { hailMary: true, hailGapMs: 0, ...params }, ...extra });

test('off by default: no button, no live line', async () => {
    const h = await mount(body());
    assert.equal(q(h, '[data-hail]'), null);
    assert.equal(q(h, '.nv-hail-live'), null);
    h.end();
});

test('a win on the third run: nothing runs after it', async () => {
    const h = await open(body(5));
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
    assert.equal(statusText(h), 'Nothing got in. Tried 5 attacks.');
    assert.equal(liveText(h), 'Nothing got in. Tried 5 attacks.');
    assert.equal(q(h, HAIL).textContent, 'Hail Mary');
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

for (const [name, answer] of [['a refusal', { success: false, reason: 'not_responding' }], ['a failed request', new Error('down')]]) {
    test(`${name} stops it`, async () => {
        const h = await open(body(5));
        await click(h, HAIL);
        await step(h, answer);
        await step(h, WRONG);
        assert.equal(uses(h).length, 1);
        assert.equal(statusText(h), 'Stopped. Tried 1 attack.');
        h.end();
    });
}

test('an unmet need refused by the server leaves that weak spot out and goes on to nothing else', async () => {
    const h = await open(body(3));
    await click(h, HAIL);
    await step(h, { success: false, reason: 'need_unmet', need: { label: 'the key' } });
    assert.equal(uses(h).length, 1);
    assert.equal(statusText(h), 'Nothing got in. Tried 1 attack.');
    h.end();
});

test('nothing ready: the button is disabled and says why', async () => {
    const h = await open(body(3, { needs: [{ kind: 'fact', label: 'key', met: false }] }));
    assert.ok(q(h, HAIL).disabled);
    assert.equal(statusText(h), 'No attack you have is ready for this machine.');
    h.end();
});

test('sends exactly the requests that pressing Run on each by hand sends', async () => {
    const answers = [WRONG, WRONG, WRONG];
    const auto = await open(body(3, { status: 'unconfirmed' }));
    const tested = { success: true, finding: { ...body().footholds[0].hosts[0].findings[0], status: 'confirmed' } };
    await click(auto, HAIL);
    await step(auto, tested);
    for (const a of answers) await step(auto, a);
    const sent = auto.calls.filter(c => c[0] !== 'network');
    auto.end();

    const hand = await open(body(3, { status: 'unconfirmed' }));
    for (let i = 1; i <= 3; i++) {
        await click(hand, `[data-finding="f1"] [data-technique="a${i}"] [data-action="select-technique"]`);
        await click(hand, '[data-panel-host="web"] .nv-run');
        if (i === 1) await step(hand, tested);
        await step(hand, WRONG);
    }
    assert.deepEqual(sent, hand.calls.filter(c => c[0] !== 'network'));
    assert.equal(sent.length, 4);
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
