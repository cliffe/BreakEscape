// The map's list of attacks under a weak spot: only those that match, three shown, the rest behind
// "Show N more" until another machine is opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle } from './support/network-view-harness.mjs';

const root = (h) => h.view().container;
const q = (h, s) => root(h).querySelector(s);
const click = async (h, s) => { const el = q(h, s); assert.ok(el, `no ${s}`); el.click(); await settle(); };

const F1 = '[data-finding="f1"]';
const listed = (h) => [...root(h).querySelectorAll(`${F1} [data-technique]`)].map(e => e.dataset.technique);
const moreText = (h) => q(h, `${F1} [data-more]`)?.textContent ?? null;

/** The fixture with `n` held cards that all match, and one for people, which never does. */
function body(n, { mode = null } = {}) {
    const b = loadFixture('techniques');
    b.techniques = { talker: { name: 'Page', summary: '', itemId: 'card_talk', worksOn: { class: 'talk' } } };
    for (let i = 1; i <= n; i++) b.techniques[`a${i}`] = { name: `Attack ${i}`, summary: '', itemId: `card_${i}` };
    if (mode) b.techniqueHints = mode;
    else delete b.techniqueHints;
    for (const host of b.footholds[0].hosts) for (const f of host.findings || []) delete f.fits;
    return b;
}

for (const [n, shown, more] of [[0, 0, null], [1, 1, null], [3, 3, null], [4, 4, null], [5, 3, 'Show 2 more']]) {
    test(`${n} matching attacks: ${shown} shown, button ${more}`, async () => {
        const h = await mount(body(n));
        assert.equal(listed(h).length, shown);
        assert.equal(moreText(h), more);
        assert.equal(q(h, `${F1} .nv-attacks-head`).textContent, 'Attacks for this service');
        const none = q(h, `${F1} .network-ask-none`);
        assert.equal(none?.textContent ?? null, n ? null : 'None of your attacks match this vulnerability.');
        h.end();
    });
}

test('Show more opens the rest in place, and stays open while the machine is', async () => {
    const h = await mount(body(6));
    await click(h, `${F1} [data-more]`);
    assert.deepEqual(listed(h), ['a1', 'a2', 'a3', 'a4', 'a5', 'a6']);
    assert.equal(moreText(h), null);
    assert.equal(document.activeElement.closest('[data-technique]').dataset.technique, 'a4');
    await click(h, `${F1} [data-technique="a5"] [data-action="select-technique"]`);
    assert.equal(listed(h).length, 6);
    await click(h, '[data-choose="web01"]');
    await click(h, '[data-choose="web"]');
    assert.deepEqual(listed(h), ['a1', 'a2', 'a3', 'a5'], 'closed again, the picked one still shown');
    assert.equal(moreText(h), 'Show 2 more');
    h.end();
});

test('a picked attack that leaves one behind the button brings that one out too, in the list\'s order', async () => {
    const h = await mount(body(5));
    await click(h, `${F1} [data-more]`);
    await click(h, `${F1} [data-technique="a5"] [data-action="select-technique"]`);
    await click(h, '[data-choose="web01"]');
    await click(h, '[data-choose="web"]');
    assert.deepEqual(listed(h), ['a1', 'a2', 'a3', 'a4', 'a5']);
    assert.equal(moreText(h), null);
    h.end();
});

test('four attacks: same list and order whichever one a hint marks', async () => {
    for (const fit of ['a1', 'a4']) {
        const h = await mount(body(4, { mode: 'ask' }));
        h.view().hintFits = async () => [fit];
        const before = listed(h);
        await click(h, `${F1} [data-hint]`);
        assert.deepEqual(before, ['a1', 'a2', 'a3', 'a4']);
        assert.deepEqual(listed(h), before);
        h.end();
    }
});

test('the kind on screen: one attack of that kind is let in, one of another kind waits behind the button', async () => {
    const withKinds = (kinds) => {
        const b = body(0);
        kinds.forEach((cls, i) => { b.techniques[`k${i + 1}`] = { name: `Kind ${i + 1}`, summary: '', itemId: `k_${i + 1}`, worksOn: { class: cls } }; });
        return b;
    };
    const kind = body(0).footholds[0].hosts.flatMap(x => x.findings || []).find(x => x.alias === 'f1').class;
    const other = ['misconfig', 'unpatched', 'default_credential'].find(c => c !== kind);
    let h = await mount(withKinds([kind, kind, kind, kind]));
    assert.equal(listed(h).length, 4);
    assert.equal(moreText(h), null);
    h.end();
    h = await mount(withKinds([kind, other]));
    assert.deepEqual(listed(h), ['k1']);
    assert.equal(moreText(h), 'Show 1 more');
    h.end();
});

test('a hint whose attack is behind the button opens the list and marks it', async () => {
    const h = await mount(body(5, { mode: 'ask' }));
    h.view().hintFits = async () => ({ fits: ['a5'], missing: false });
    assert.ok(!listed(h).includes('a5'));
    await click(h, `${F1} [data-hint]`);
    assert.equal(listed(h).length, 5);
    assert.ok(q(h, `${F1} [data-technique="a5"] .nv-attack-fit`));
    assert.equal(root(h).querySelectorAll(`${F1} .nv-attack-fit`).length, 1);
    h.end();
});

test('a hint whose attack is already shown leaves the rest behind the button', async () => {
    const h = await mount(body(5, { mode: 'ask' }));
    h.view().hintFits = async () => ({ fits: ['a2'], missing: false });
    await click(h, `${F1} [data-hint]`);
    assert.equal(listed(h).length, 3);
    assert.equal(moreText(h), 'Show 2 more');
    h.end();
});
