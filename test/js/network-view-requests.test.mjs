// The network map sends what origin/main's rows layout sent: every press, the same requests in the same
// order, with one allowed difference. Run on an unconfirmed weak spot tests it first (confirm, then a
// network refetch) and only then sends the technique; a decoy stops at the test.
// fixtures/network-view-main-requests.json was recorded from origin/main (b958535051) and is never
// re-recorded from this tree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount, loadFixture, settle, VARIANTS, imp } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const MAIN = JSON.parse(readFileSync(join(here, 'fixtures/network-view-main-requests.json'), 'utf8'));
const { techniqueList, hintMode, isFixed } = await imp('minigames/network-view/ops-model.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const findingsOf = (body) => body.footholds.flatMap(f =>
    [...(f.hosts || []), ...(f.networks || []).flatMap(n => n.hosts || [])]).flatMap(r => r.findings || []);
const q = (h, s) => h.view().container.querySelector(s);
const press = async (el) => { el.click(); await settle(); };

/** Answers each held move: `mode` right = success, refused/wrong = refusal. */
async function drain(h, body, mode) {
    for (let i = 0; i < 8 && h.held.length; i++) {
        const [name, , sent] = h.calls.filter(c => c[0] !== 'network').at(-1);
        if (name === 'confirm') {
            const f = findingsOf(body).find(x => x.id === sent.findingId);
            await h.release({ success: true, finding: { ...f, status: 'confirmed' } });
        } else if (name === 'technique' && mode === 'wrong') await h.release({ success: false, reason: 'wrong_technique' });
        else await h.release(mode === 'right' ? { success: true } : undefined);
    }
}

const PRESSES = Object.keys(MAIN).map(k => k.match(/^(\S+) press (.+) (right|refused)$/)).filter(Boolean);
const RUNS = Object.keys(MAIN).map(k => k.match(/^(\S+) run (\S+) (\S+) (right|wrong)$/)).filter(Boolean);
const variant = (name) => VARIANTS.find(v => v.name === name);

test('every control press sends what origin/main sent', async () => {
    assert.ok(PRESSES.length > 50);
    for (const v of VARIANTS) {
        const h = await mount(loadFixture(v.fixture), { unplug: v.unplug });
        const now = h.controlKeys().filter(k => !/^select-|^use/.test(k));
        h.end();
        const before = PRESSES.filter(m => m[1] === v.name && m[3] === 'right').map(m => m[2]);
        assert.deepEqual([...new Set(now)].sort(), [...new Set(before)].sort(), `${v.name}: the controls on offer`);
    }
    for (const [key, name, control, mode] of PRESSES) {
        const v = variant(name);
        const body = loadFixture(v.fixture);
        const h = await mount(body, { unplug: v.unplug, hold: true });
        await press(h.controls()[h.controlKeys().indexOf(control)]);
        await drain(h, body, mode);
        assert.deepEqual(clone({ calls: h.calls, opened: h.opened }), MAIN[key], key);
        h.end();
    }
});

test('Run sends what origin/main sent, after confirm and a refetch on an unconfirmed weak spot', async () => {
    let ran = 0, unmatched = 0;
    for (const [key, name, alias, card, mode] of RUNS) {
        const v = variant(name);
        const body = loadFixture(v.fixture);
        const h = await mount(body, { unplug: v.unplug, hold: true });
        const select = q(h, `[data-finding="${alias}"] [data-action="select-finding"]`);
        assert.ok(select, `${key}: the weak spot is on the map`);
        await press(select);
        const more = q(h, `[data-finding="${alias}"] [data-more]`);
        if (more) await press(more);
        const pick = q(h, `[data-finding="${alias}"] [data-technique="${card}"] [data-action="select-technique"]`);
        const finding = findingsOf(body).find(f => f.id === MAIN[key].calls[0][2].findingId);
        if (finding.status === 'false' || isFixed(finding)) {
            // Ruled out or fixed, and said so on the page: no attack is offered under it
            assert.equal(pick, null, key);
        } else if (!pick) {
            // origin/main let any held attack be run here; only the matching ones are listed now
            unmatched++;
        } else {
            await press(pick);
            await press(q(h, '[data-techniques] [data-action="use"]'));
            await drain(h, body, mode);
            const jack = MAIN[key].calls[0][1];
            const first = finding.status === 'confirmed' ? []
                : [['confirm', jack, { findingId: finding.id }], ['network', jack]];
            assert.deepEqual(clone(h.calls), [...first, ...MAIN[key].calls], key);
            assert.deepEqual(clone(h.opened), MAIN[key].opened, key);
            ran++;
        }
        h.end();
    }
    assert.ok(ran > 25 && ran > unmatched, `${ran} runs, ${unmatched} unmatched`);
});

test('a decoy found by the test before Run sends no technique', async () => {
    const body = loadFixture('techniques_unconfirmed');
    const finding = findingsOf(body).find(f => f.status === 'unconfirmed');
    const h = await mount(body, { hold: true });
    await press(q(h, `[data-finding="${finding.alias}"] [data-action="select-finding"]`));
    await press(q(h, `[data-finding="${finding.alias}"] [data-action="select-technique"]`));
    await press(q(h, '[data-techniques] [data-action="use"]'));
    await h.release({ success: true, finding: { ...finding, status: 'false' } });
    assert.deepEqual(h.calls.map(c => c[0]).filter(n => n !== 'network'), ['confirm']);
    assert.equal(h.held.length, 0);
    h.end();
});

test('each open weak spot lists at most three matching attacks, none marked outside the hint setting', async () => {
    let listed = 0;
    for (const v of VARIANTS) {
        const body = loadFixture(v.fixture);
        // Two cards that suit nothing here: another product's flaw, and one for talking to people
        body.techniques = { ...body.techniques,
            aaa_other: { name: 'Other product', summary: '', itemId: 'card_other', worksOn: { class: 'unpatched', product: 'Nothing Served', versions: ['0'] } },
            fake_page: { name: 'Page', summary: '', itemId: 'card_page', worksOn: { class: 'talk' } } };
        const h = await mount(body, { unplug: v.unplug });
        const view = h.view().view;
        for (const li of h.view().container.querySelectorAll('[data-finding]')) {
            if (!li.querySelector('.nv-attacks')) continue;
            const cards = [...li.querySelectorAll('[data-technique]')].map(e => e.dataset.technique);
            assert.ok(cards.length <= 3 && !cards.includes('fake_page'), `${v.name} ${li.dataset.finding}: ${cards}`);
            for (const id of cards) assert.ok(techniqueList(view).some(t => t.id === id), id);
            if (hintMode(view) !== 'show') assert.equal(li.querySelector('.nv-attack-fit'), null);
            assert.doesNotMatch(li.textContent, /usual/i);
            listed++;
        }
        h.end();
    }
    assert.ok(listed > 10, `${listed} weak spots`);
});
