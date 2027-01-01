// The friendly view says "vulnerability", never "weak spot", in anything on screen or read aloud
// (text, aria labels, titles) in each of its main states.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, loadFixture, settle } from './support/network-view-harness.mjs';

const clean = (h, state) => assert.doesNotMatch(h.view().container.outerHTML, /weak[\s-]?spot|weaknesse?s?\b/i, state);
const click = async (h, selector) => {
    const el = h.view().container.querySelector(selector);
    assert.ok(el, `no ${selector}`);
    el.click();
    await settle();
};

for (const name of ['techniques', 'techniques_unconfirmed', 'swept_hosts', 'discovery_unswept', 'findings_states', 'host_states', 'technique_session', 'planted_box']) {
    test(`no "weak spot": ${name}, each machine chosen`, async () => {
        const h = await mount(loadFixture(name));
        clean(h, 'as opened');
        const ids = [...h.view().container.querySelectorAll('[data-choose]')].map(b => b.dataset.choose);
        for (const id of ids) {
            await click(h, `[data-choose="${id}"]`);
            clean(h, id);
        }
        h.end();
    });
}

test('no "weak spot": an attack picked, then refused', async () => {
    const h = await mount(loadFixture('techniques'));
    await click(h, '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]');
    clean(h, 'picked');
    await click(h, '[data-techniques] [data-action="use"]');
    clean(h, 'after the Run');
    h.end();
});

test('no "weak spot": the refusals an attack can get', async () => {
    const { REFUSAL_TEXT } = await import('../../public/break_escape/js/minigames/network-view/ops-model.js');
    assert.doesNotMatch(Object.values(REFUSAL_TEXT).join(' '), /weak[\s-]?spot/i);
});

test('the unplug notice\'s live region is in the page before there is anything to say, and stays the same element', async () => {
    const h = await mount(loadFixture('techniques'));
    const note = () => h.view().container.querySelector('.network-view-unplug-notice');
    const first = note();
    assert.ok(first, 'there with no Unplug and no notice');
    assert.equal(first.getAttribute('aria-live'), 'polite');
    assert.equal(first.textContent, '');
    assert.equal(first.hidden, false);
    h.view().noteUnplug('The port did not respond.');
    assert.equal(note(), first);
    assert.equal(first.textContent, 'The port did not respond.');
    h.end();
});

test('a Run\'s result is still on the map after the full console and back', async () => {
    const h = await mount(loadFixture('techniques'), { params: { skin: 'gui' } });
    await click(h, '[data-finding="f1"] [data-technique="phish"] [data-action="select-technique"]');
    await click(h, '[data-techniques] [data-action="use"]');
    const box = () => h.view().container.querySelector('[data-finding="f1"] .nv-result')?.textContent;
    const before = box();
    assert.ok(before, 'a result box');
    await click(h, '[data-skin-switch]');
    assert.equal(box(), undefined, 'the console is up');
    await click(h, '[data-skin-switch]');
    assert.equal(box(), before);
    h.end();
});
