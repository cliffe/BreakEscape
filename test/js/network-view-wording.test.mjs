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
