// Break-in picker (topic clues, plan B 5.5): which object is whose break-in, the topic buttons with
// greyed all-held topics, Leave it, and one runtime.breakIn call per pick.
// Run with: node test/js/breakin-picker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const P = await import(pathToFileURL(join(js, 'minigames/helpers/breakin-picker.js')).href);

const view = () => ({
    tiles: { location: 1, interests: 2, belongings: 2 },
    breakIns: { s1: { name: 'Her locker', object: 'locker_s1', used: false }, s2: { name: 'His desk', object: 'desk_s2', used: true } }
});
const slots = [{ id: 'location', label: 'Last night' }, { id: 'interests', label: 'Interests' }, { id: 'belongings', label: 'Belongings' }];
const flush = () => new Promise((r) => setTimeout(r, 0));

test('the suspect for an object: unspent only', () => {
    P.usedLocal.clear();
    assert.equal(P.breakInSuspectFor('locker_s1', view()), 's1');
    assert.equal(P.breakInSuspectFor('desk_s2', view()), null);
    assert.equal(P.breakInSuspectFor('nothing', view()), null);
    assert.equal(P.breakInSuspectFor('locker_s1', {}), null);
    assert.equal(P.breakInSuspectFor('locker_s1', null), null);
});

test('items: slot labels, greyed when all held, Leave it last', () => {
    const held = { se_intel_tc_s1_interests_0: true, se_intel_tc_s1_interests_1: true, se_intel_tc_s1_belongings_0: true };
    const items = P.breakInItems({ suspect: 's1', view: view(), slots, held });
    assert.deepEqual(items.map((i) => i.text), ['Last night', 'Interests', 'Belongings', 'Leave it']);
    assert.deepEqual(items.map((i) => i.gate), [null, { reason: 'You already know this.' }, null, null]);
    assert.deepEqual(items.map((i) => i.tags[0]), [undefined, undefined, undefined, 'kind:leave']);
    // no tiles in the view: never greyed (the client cannot know the count)
    const noTiles = P.breakInItems({ suspect: 's1', view: { breakIns: {} }, held: { se_intel_tc_s1_location_0: true } });
    assert.deepEqual(noTiles.map((i) => i.text), ['Location', 'Interests', 'Belongings', 'Leave it']);
    assert.equal(noTiles[0].gate, null);
});

test('mount: heading, buttons, greyed click nudges without a call, Leave it removes', async () => {
    P.usedLocal.clear();
    const host = document.createElement('div');
    host.innerHTML = '<div class="contents"></div>';
    let calls = 0;
    const runtime = { breakIn: async () => { calls++; return { ok: true }; } };
    const panel = P.mountBreakInPicker(host, { suspect: 's1', view: view(), slots, held: { se_intel_tc_s1_location_0: true }, runtime });
    assert.equal(host.firstChild, panel);
    assert.equal(panel.querySelector('h4').textContent, 'Look for:');
    const btns = [...panel.querySelectorAll('button')];
    assert.equal(btns.length, 4);
    assert.equal(btns[0].dataset.greyed, 'true');
    btns[0].click();
    await flush();
    assert.equal(calls, 0);
    assert.equal(panel.querySelector('p.choice-nudge').textContent, 'You already know this.');
    btns[3].click();
    await flush();
    assert.equal(host.querySelector('.breakin-picker'), null);
    assert.equal(calls, 0);
    assert.equal(P.breakInSuspectFor('locker_s1', view()), 's1', 'Leave it costs nothing');
});

test('a pick calls breakIn once, removes the panel, and the object is spent locally', async () => {
    P.usedLocal.clear();
    const host = document.createElement('div');
    const got = [];
    let done = 'unset';
    const runtime = { breakIn: async (s, t) => { got.push([s, t]); return { ok: true }; } };
    const panel = P.mountBreakInPicker(host, { suspect: 's1', view: view(), slots, held: {}, runtime, onDone: (r) => { done = r; } });
    const b = panel.querySelector('button[data-topic="interests"]');
    b.click();
    b.click(); // a second tap while waiting does nothing
    await flush();
    assert.deepEqual(got, [['s1', 'interests']]);
    assert.equal(host.querySelector('.breakin-picker'), null);
    assert.deepEqual(done, { ok: true });
    assert.equal(P.breakInSuspectFor('locker_s1', view()), null);
    P.usedLocal.clear();
});

test('a refusal keeps the panel and shows the reason', async () => {
    const host = document.createElement('div');
    const runtime = { breakIn: async () => ({ ok: false, reason: 'closed' }) };
    const panel = P.mountBreakInPicker(host, { suspect: 's1', view: view(), slots, held: {}, runtime });
    panel.querySelector('button[data-topic="location"]').click();
    await flush();
    assert.ok(host.querySelector('.breakin-picker'));
    assert.equal(panel.querySelector('p.choice-nudge').textContent, 'The case is closed.');
    assert.equal(P.usedLocal.has('s1'), false);
});

test('a failed or busy call says so in a short line and keeps the panel (review B M2)', async () => {
    for (const res of [{ ok: false, reason: 'request' }, { ok: false, reason: 'busy' }, null]) {
        const host = document.createElement('div');
        const runtime = { breakIn: async () => { if (res === null) throw new Error('net'); return res; } };
        const panel = P.mountBreakInPicker(host, { suspect: 's1', view: view(), slots, held: {}, runtime });
        panel.querySelector('button[data-topic="location"]').click();
        await flush();
        assert.ok(host.querySelector('.breakin-picker'));
        assert.equal(panel.querySelector('p.choice-nudge').textContent, 'No answer. Try again in a moment.');
        assert.equal(P.usedLocal.has('s1'), false);
    }
    // no runtime at all: the same line, not silence
    const host = document.createElement('div');
    const panel = P.mountBreakInPicker(host, { suspect: 's1', view: view(), slots, held: {}, runtime: {} });
    panel.querySelector('button[data-topic="location"]').click();
    assert.equal(panel.querySelector('p.choice-nudge').textContent, 'No answer. Try again in a moment.');
});

test('live play 2 (F): the picker says whose things they are and that it is one go', () => {
    const host = document.createElement('div');
    const panel = P.mountBreakInPicker(host, { suspect: 's1', view: view(), slots, held: {}, runtime: {} });
    const lines = [...panel.querySelectorAll('h4, p')].map((e) => e.textContent);
    assert.deepEqual(lines.slice(0, 2), ['Look for:', 'Her locker. You have time to look for one thing.']);
    // a name given by the container wins over none in the view
    const v = view(); delete v.breakIns.s1.name;
    const p2 = P.mountBreakInPicker(document.createElement('div'), { suspect: 's1', view: v, slots, held: {}, runtime: {}, name: "Ash's bag" });
    assert.equal(p2.querySelector('.breakin-whose').textContent, "Ash's bag. You have time to look for one thing.");
});

test('live play 2 (F): each topic button carries its topic icon; Leave it keeps its own', () => {
    const host = document.createElement('div');
    const panel = P.mountBreakInPicker(host, { suspect: 's1', view: view(), slots, held: {}, runtime: {} });
    const src = (t) => panel.querySelector(`button[data-topic="${t}"] .choice-kind-slot img`)?.getAttribute('src');
    assert.equal(src('location'), '/break_escape/assets/ui/casebook_type_location.png');
    assert.equal(src('interests'), '/break_escape/assets/ui/casebook_type_interest.png');
    assert.equal(src('belongings'), '/break_escape/assets/ui/casebook_type_belongings.png');
    // the button's text is still only its label (no word added by the icon)
    assert.equal(panel.querySelector('button[data-topic="location"]').textContent, 'Last night');
    const leave = [...panel.querySelectorAll('button')].find((b) => b.textContent === 'Leave it');
    assert.equal(leave.dataset.kind, 'leave');
});
