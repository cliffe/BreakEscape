// The attack list's heading says "match" only where a held card passes the server's own match on what
// the screen shows (NetworkModel.technique_matches?): class, product and versions, family when shown.
// A card of the right class made for another product is no match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { imp } from './support/network-view-harness.mjs';

const { kindMatched, orderedAttacks } = await imp('minigames/network-view/attack-order.js');

const { attacksFor } = await imp('minigames/network-view/attack-fit.js');

const row = { id: 'cam', services: [{ name: 'http', label: 'Web', port: 80, product: 'CamOS', version: '2.1' }] };
const finding = { id: 'cam.http.x', service: 'http', class: 'unpatched', status: 'confirmed' };
const view = (worksOn, families) => ({
    hosts: [row],
    techniques: { t1: { name: 'Exploit', summary: '', itemId: 'card_1', worksOn, ...(families ? { families } : {}) } }
});

test('right class, right product and version: a match', () => {
    assert.equal(kindMatched(view({ class: 'unpatched', product: 'CamOS', versions: ['2.1'] }), row, finding, true), 'unpatched');
});

test('right class, another product: no match (the server would turn it away)', () => {
    assert.equal(kindMatched(view({ class: 'unpatched', product: 'PrintOS' }), row, finding, true), null);
});

test('right class, another version: no match', () => {
    assert.equal(kindMatched(view({ class: 'unpatched', product: 'CamOS', versions: ['1.0'] }), row, finding, true), null);
});

test('a shown family the card does not list: no match; one it lists: a match', () => {
    const f = { ...finding, family: { id: 'leftover', name: 'Leftover' } };
    assert.equal(kindMatched(view({ class: 'unpatched', product: 'CamOS' }, [{ id: 'shared', name: 'Shared' }]), row, f, true), null);
    assert.equal(kindMatched(view({ class: 'unpatched', product: 'CamOS' }, [{ id: 'leftover', name: 'Leftover' }]), row, f, true), 'unpatched');
});

test('a product, version or family not on the screen yet is left out, never a mismatch', () => {
    const bare = { id: 'cam', services: [{ name: 'http', label: 'Web', port: 80 }] };
    const card = { class: 'unpatched', product: 'CamOS', versions: ['2.1'] };
    assert.equal(kindMatched(view(card), bare, finding, true), 'unpatched');
    const named = { id: 'cam', services: [{ name: 'http', label: 'Web', port: 80, product: 'CamOS' }] };
    assert.equal(kindMatched(view(card), named, finding, true), 'unpatched', 'version not shown');
    assert.equal(kindMatched(view(card, [{ id: 'shared', name: 'Shared' }]), row, finding, true), 'unpatched', 'family not shown');
});

test('the heading rule never changes the list: the first attacks are split by kind, and none disappears', () => {
    let n = 0;
    const t = (worksOn) => ({ name: 'Exploit', summary: '', itemId: `card_${n += 1}`, worksOn });
    const held = {
        right: t({ class: 'unpatched', product: 'CamOS', versions: ['2.1'] }),
        oldOne: t({ class: 'unpatched', product: 'CamOS', versions: ['1.0'] }),
        other: t({ class: 'unpatched', product: 'PrintOS' }),
        setting: t({ class: 'misconfig' })
    };
    const ids = Object.keys(held);
    for (let mask = 1; mask < 2 ** ids.length; mask += 1) {
        const have = ids.filter((_, i) => mask & (1 << i));
        const v = { hosts: [row], techniques: Object.fromEntries(have.map(id => [id, held[id]])) };
        const mine = attacksFor(v, row, finding);
        const { shown, more } = orderedAttacks(v, row, finding, { kindShown: true });
        assert.deepEqual([...shown, ...more].sort(), [...mine].sort(), 'same set');
        const ofKind = mine.filter(id => id !== 'setting');
        assert.deepEqual([...shown].sort(), (ofKind.length ? ofKind : mine).slice().sort(), `split by kind: ${mine}`);
        if (kindMatched(v, row, finding, true)) assert.ok(shown.includes('right'), 'a match in the heading is under it');
        else assert.ok(!mine.includes('right'));
    }
});

test('where no attack of the kind matches, the heading is neutral and the list is still split by kind', () => {
    const v = view({ class: 'unpatched', product: 'CamOS' }, [{ id: 'shared', name: 'Shared' }]);
    v.techniques.t2 = { name: 'Left open', summary: '', itemId: 'card_2', worksOn: { class: 'misconfig' } };
    const f = { ...finding, family: { id: 'leftover', name: 'Leftover' } };
    assert.equal(kindMatched(v, row, f, true), null);
    assert.deepEqual(orderedAttacks(v, row, f, { kindShown: true }), { shown: ['t1'], more: ['t2'] });
});
