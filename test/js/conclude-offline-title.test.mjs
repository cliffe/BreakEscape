import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../../public/break_escape/js/music/conclude-mission.js';

const noWait = { wait: async () => {}, delays: [0, 0] };
const flat = (o) => JSON.stringify([o.credits, o.headerText, o.statusText]);

test('P10-OT: the offline title is neutral', () => {
    assert.equal(c.OFFLINE_TITLE, 'RESULT NOT YET RECORDED');
    assert.doesNotMatch(c.OFFLINE_TITLE, /complete/i);
});

test('P10-OT: offline credits, header and status never say MISSION COMPLETE', () => {
    const withTitle = c.offlineEndingOptions({ credits: [{ text: 'MISSION COMPLETE', style: 'title' }, { text: 'x', style: 'entry' }] });
    assert.deepEqual(withTitle.credits[0], { text: c.OFFLINE_TITLE, style: 'title' });
    assert.equal(withTitle.credits[1].text, c.OFFLINE_NOTE);
    const bare = c.offlineEndingOptions({ credits: ['MISSION COMPLETE', 'x'] });
    assert.equal(bare.credits[0], c.OFFLINE_TITLE);
    assert.equal(bare.credits[1].text, c.OFFLINE_NOTE);
    const none = c.offlineEndingOptions({ credits: [{ text: 'THE END' }] });
    assert.deepEqual(none.credits.slice(0, 2), [{ text: c.OFFLINE_TITLE, style: 'title' }, { text: c.OFFLINE_NOTE, style: 'warning' }]);
    const loss = c.offlineEndingOptions({ headerText: 'MISSION FAILED', credits: [{ text: 'You lost.', style: 'entry' }] });
    for (const o of [withTitle, bare, none, loss]) assert.doesNotMatch(flat(o), /MISSION COMPLETE/i);
});

test('P10-OT: a network failure is offline (retried), not refused', async () => {
    let n = 0;
    const r = await c.concludeWithRetry(7, { ...noWait, fetch: async () => { n++; throw new Error('down'); } });
    assert.equal(n, 3);
    assert.equal(r.offline, true);
    assert.equal(r.concluded, true);
    assert.ok(!r.refused);
    const r5 = await c.concludeWithRetry(7, { ...noWait, fetch: async () => ({ ok: false, status: 503 }) });
    assert.equal(r5.offline, true);
});

test('P10-OT: a 4xx answer is a refusal: no retry, not offline', async () => {
    for (const status of [400, 403, 404, 422]) {
        let n = 0;
        const r = await c.concludeWithRetry(7, { ...noWait, fetch: async () => { n++; return { ok: false, status }; } });
        assert.equal(n, 1);
        assert.equal(r.refused, true);
        assert.equal(r.status, status);
        assert.equal(r.concluded, false);
        assert.equal(r.offline, false);
    }
    let n = 0;
    const r = await c.concludeWithRetry(7, { ...noWait, fetch: async () => { n++; return { ok: false, status: 429 }; } });
    assert.equal(n, 3, '429 is retried');
    assert.equal(r.offline, true);
});

test('P10-OT: the refused ending says MISSION ENDED with no complete and no scenario credits', () => {
    assert.equal(c.REFUSED_TITLE, 'MISSION ENDED');
    const o = c.refusedEndingOptions({ autoStop: true, credits: [{ text: 'MISSION COMPLETE', style: 'title' }, { text: 'WELL DONE', style: 'entry' }], headerText: 'MISSION COMPLETE' });
    assert.equal(o.headerText, 'MISSION ENDED');
    assert.equal(o.credits[0].text, 'MISSION ENDED');
    assert.equal(o.autoStop, true);
    assert.doesNotMatch(flat(o), /complete|well done/i);
});

test('P10-OT: success is unchanged', async () => {
    const r = await c.concludeWithRetry(7, { ...noWait, fetch: async () => ({ ok: true, json: async () => ({ success: true, score: 80 }) }) });
    assert.deepEqual(r, { concluded: true, missing: [], score: 80, offline: false });
});
