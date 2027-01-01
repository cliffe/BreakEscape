// attack-order.js (slice D1F): the order the console lists matching attacks against one finding, the
// first `limit` shown and the rest in `more`. Order comes from the scan and the held cards only;
// a finding's `fits` (sent only where the hint setting allows) is always shown and changes nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const nv = join(here, '../../public/break_escape/js/minigames/network-view');
const { orderedAttacks, fitTier, onPeople } = await import(pathToFileURL(join(nv, 'attack-order.js')));

const SERVICE = { name: 'files', port: 445, product: 'Brackley ShareServe', version: '3.1' };
const row = (service = SERVICE) => ({ id: 'h1', kind: 'server', services: [service] });
const finding = (extra = {}) => ({ id: 'f1', service: 'files', ...extra });
const view = (techniques) => ({ techniques });

// Held order is the ids' sorted order (techniqueList)
const card = (cls, extra = {}) => ({ name: cls, worksOn: { class: cls, ...extra } });
const exact = card('unpatched', { product: 'Brackley ShareServe', versions: ['3.0', '3.1'] });
const product = card('misconfig', { product: 'Brackley ShareServe' });
const kind = card('weak_auth');
const wrongVersion = card('unpatched', { product: 'Brackley ShareServe', versions: ['2.0'] });
const otherProduct = card('default_creds', { product: 'Other Box' });

const both = (r) => { assert.equal(new Set([...r.shown, ...r.more]).size, r.shown.length + r.more.length, 'no id in both'); return r; };

test('no matches: nothing shown, nothing more', () => {
    assert.deepEqual(orderedAttacks(view({}), row(), finding()), { shown: [], more: [] });
});

test('one match is shown', () => {
    const r = orderedAttacks(view({ a_kind: kind, z_other: otherProduct }), row(), finding());
    assert.deepEqual(r, { shown: ['a_kind'], more: [] });
});

test('three matches fill the default limit, in tier order', () => {
    const r = both(orderedAttacks(view({ a_kind: kind, b_product: product, c_exact: exact }), row(), finding()));
    assert.deepEqual(r, { shown: ['c_exact', 'b_product', 'a_kind'], more: [] });
});

test('four matches: the fourth goes to more', () => {
    const r = both(orderedAttacks(view({ a_kind: kind, b_kind: kind, c_product: product, d_exact: exact }), row(), finding()));
    assert.deepEqual(r, { shown: ['d_exact', 'c_product', 'a_kind'], more: ['b_kind'] });
});

test('many matches: shown is the first limit, more the rest in the same order', () => {
    const t = {};
    for (let i = 0; i < 9; i += 1) t[`k${i}`] = kind;
    t.p = product;
    const r = both(orderedAttacks(view(t), row(), finding(), { limit: 4 }));
    assert.deepEqual(r.shown, ['p', 'k0', 'k1', 'k2']);
    assert.deepEqual(r.more, ['k3', 'k4', 'k5', 'k6', 'k7', 'k8']);
    const all = orderedAttacks(view(t), row(), finding(), { limit: Infinity });
    assert.deepEqual(all.shown, [...r.shown, ...r.more]);
    assert.deepEqual(all.more, []);
});

test('ties keep held order', () => {
    const r = orderedAttacks(view({ c: kind, a: kind, b: kind }), row(), finding(), { limit: 10 });
    assert.deepEqual(r.shown, ['a', 'b', 'c']);
    const p = orderedAttacks(view({ y: product, x: product, w: kind }), row(), finding());
    assert.deepEqual(p.shown, ['x', 'y', 'w']);
});

test('a card for another version or product is never a usual fit', () => {
    const r = orderedAttacks(view({ a_kind: kind, b_wrong: wrongVersion, c_other: otherProduct }), row(), finding(), { limit: 10 });
    assert.deepEqual(r.shown, ['a_kind']);
});

test('fits: an id that would be cut takes the last place and keeps its order', () => {
    const t = { a: kind, b: kind, c: kind, d: kind, e: kind };
    const without = orderedAttacks(view(t), row(), finding());
    assert.deepEqual(without, { shown: ['a', 'b', 'c'], more: ['d', 'e'] });
    const withFit = both(orderedAttacks(view(t), row(), finding({ fits: ['e'] })));
    assert.deepEqual(withFit, { shown: ['a', 'b', 'e'], more: ['c', 'd'] });
    // Already shown: nothing moves
    assert.deepEqual(orderedAttacks(view(t), row(), finding({ fits: ['b'] })), without);
    // Two cut fits both shown, in order
    assert.deepEqual(both(orderedAttacks(view(t), row(), finding({ fits: ['e', 'd'] }))), { shown: ['a', 'd', 'e'], more: ['b', 'c'] });
    // More fits than the limit: all shown
    const many = both(orderedAttacks(view(t), row(), finding({ fits: ['b', 'c', 'd', 'e'] }), { limit: 2 }));
    assert.deepEqual(many, { shown: ['b', 'c', 'd', 'e'], more: ['a'] });
});

test('fits naming an id not held or not a candidate changes nothing', () => {
    const t = { a: kind, b: kind, c: kind, d: kind };
    const base = orderedAttacks(view(t), row(), finding());
    assert.deepEqual(orderedAttacks(view(t), row(), finding({ fits: ['zz', 'urgency'] })), base);
});

test('no usual fit: every held machine attack, ordered the same way, rest in more', () => {
    // A print service with no product: the product cards fail, and an unpatched card needs a product
    const service = { name: 'printer', port: 9100 };
    const t = { a: otherProduct, b: wrongVersion, c: card('default_creds', { product: 'Third' }), d: card('unpatched', { product: 'Fourth' }) };
    const r = both(orderedAttacks(view(t), row(service), finding({ service: 'printer' })));
    assert.deepEqual(r, { shown: ['a', 'b', 'c'], more: ['d'] });
    // Same, with a fit at the back
    assert.deepEqual(orderedAttacks(view(t), row(service), finding({ service: 'printer', fits: ['d'] })), { shown: ['a', 'b', 'd'], more: ['c'] });
});

test('attacks on people are never candidates', () => {
    const t = { a_kind: kind, urgency: card('talk'), fake_page: card('misconfig'), chat_up: card('talk'), default_logins: card('default_creds') };
    const r = orderedAttacks(view(t), row(), finding(), { limit: 10 });
    assert.deepEqual(r, { shown: ['a_kind', 'default_logins'], more: [] });
    assert.equal(onPeople(view(t), 'urgency'), true);
    assert.equal(onPeople(view(t), 'chat_up'), true);
    assert.equal(onPeople(view(t), 'default_logins'), false);
});

test('the order of an ask game never reads a hidden finding class', () => {
    const view = (techniques) => ({ techniques, techniqueHints: 'ask' });
    const finding = (extra) => ({ id: 'f1', service: 'files', status: 'suspected', kindHidden: true, ...extra });
    const t = { a: kind, b: product, c: exact, d: card('cleartext') };
    const base = orderedAttacks(view(t), row(), finding({ class: 'misconfig' }), { limit: 2 });
    for (const cls of ['unpatched', 'weak_auth', 'default_creds', 'cleartext', undefined]) {
        assert.deepEqual(orderedAttacks(view(t), row(), finding({ class: cls }), { limit: 2 }), base);
    }
});

test('fitTier', () => {
    assert.equal(fitTier('x', exact, SERVICE), 0);
    assert.equal(fitTier('x', product, SERVICE), 1);
    assert.equal(fitTier('x', kind, SERVICE), 2);
    assert.equal(fitTier('x', wrongVersion, SERVICE), 3);
    assert.equal(fitTier('x', exact, { ...SERVICE, product: undefined }), 3);
    assert.equal(fitTier('x', null, SERVICE), 2);
});

test('hostile input does not throw', () => {
    assert.deepEqual(orderedAttacks(null, null, null), { shown: [], more: [] });
    assert.deepEqual(orderedAttacks(view({ a: kind }), { services: 'x' }, { fits: 'a' }), { shown: ['a'], more: [] });
    assert.deepEqual(orderedAttacks(view({ a: kind, b: kind }), row(), finding(), { limit: 0 }), { shown: [], more: ['a', 'b'] });
});

test('the console numbers a finding\'s attacks in the order the map lists them', async () => {
    const { modulesOf } = await import(pathToFileURL(join(nv, 'terminal-grammar.js')));
    // Held (id) order differs from fit order, and the fourth match is behind "more"
    const techniques = { a_kind: kind, b_kind: kind, c_product: product, d_exact: exact };
    for (const extra of [{}, { class: 'weak_auth' }, { class: 'weak_auth', kindHidden: true }, { fits: ['b_kind'] }]) {
        const f = finding({ alias: 'f1', status: 'unconfirmed', ...extra });
        const h = { ...row(), findings: [f] };
        const v = { ...view(techniques), hosts: [h] };
        const { shown, more } = orderedAttacks(v, h, f, { kindShown: f.kindHidden ? null : new Set(['f1']) });
        // The whole list: the default one keeps to `shown`, and msfconsole numbers from 0
        const numbered = modulesOf(v, 'all');
        assert.deepEqual(numbered.map(m => m.attackId), [...shown, ...more], JSON.stringify(extra));
        assert.deepEqual(numbered.map(m => m.number), [0, 1, 2, 3]);
        assert.deepEqual(modulesOf(v).map(m => m.attackId), shown, `default list, ${JSON.stringify(extra)}`);
    }
});
