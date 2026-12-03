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

test('P10-OT: a definitive answer is a refusal: no retry, not offline', async () => {
    const cases = [
        { status: 410 },
        { status: 404, json: async () => ({ error: 'Not found' }) },
        { status: 403, json: async () => ({ refused: true }) },
        { status: 422, json: async () => ({ refused: true }) },
    ];
    for (const c0 of cases) {
        let n = 0;
        const r = await c.concludeWithRetry(7, { ...noWait, fetch: async () => { n++; return { ok: false, ...c0 }; } });
        assert.equal(n, 1);
        assert.equal(r.refused, true);
        assert.equal(r.status, c0.status);
        assert.equal(r.concluded, false);
        assert.equal(r.offline, false);
    }
});

test('S4-M1: 403, a proxy 404, 400 and 429 are retried and go offline, never refused', async () => {
    const cases = [
        { status: 403, json: async () => ({ error: 'Not authorized' }) },
        { status: 403 },
        { status: 404, json: async () => { throw new Error('<html>'); } },
        { status: 400, json: async () => ({ success: false, message: 'x' }) },
        { status: 408 }, { status: 429 },
    ];
    for (const c0 of cases) {
        let n = 0;
        const r = await c.concludeWithRetry(7, { ...noWait, fetch: async () => { n++; return { ok: false, ...c0 }; } });
        assert.equal(n, 3, `HTTP ${c0.status} is retried`);
        assert.equal(r.offline, true);
        assert.equal(r.concluded, true);
        assert.ok(!r.refused);
    }
});

test('S4-M1: a one-off 403 then success records normally', async () => {
    let n = 0;
    const r = await c.concludeWithRetry(7, { ...noWait, fetch: async () => (++n === 1 ? { ok: false, status: 403, json: async () => ({}) } : { ok: true, json: async () => ({ success: true, score: 9 }) }) });
    assert.equal(r.concluded, true);
    assert.equal(r.offline, false);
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

// ---- stale CSRF token or session: refresh and retry; never MISSION ENDED ----

const staleBody = { ok: false, status: 422, json: async () => ({ error: 'invalid_authenticity_token' }) };

test('P10-OT: a stale token (422 invalid_authenticity_token), refreshed, then the retry succeeds', async () => {
    const sent = [];
    const r = await c.concludeWithRetry(7, {
        ...noWait, csrf: 'old',
        refreshCsrf: async (old) => { assert.equal(old, 'old'); return 'new'; },
        fetch: async (url, init) => {
            sent.push(init.headers['X-CSRF-Token']);
            return sent.length === 1 ? staleBody : { ok: true, json: async () => ({ success: true, score: 70 }) };
        },
    });
    assert.deepEqual(sent, ['old', 'new']);
    assert.deepEqual(r, { concluded: true, missing: [], score: 70, offline: false });
});

test('P10-OT: 401 and 419 also refresh and retry', async () => {
    for (const status of [401, 419]) {
        let n = 0;
        const r = await c.concludeWithRetry(7, {
            ...noWait, csrf: 'old', refreshCsrf: async () => 'new',
            fetch: async () => (++n === 1 ? { ok: false, status } : { ok: true, json: async () => ({ success: true }) }),
        });
        assert.equal(n, 2);
        assert.equal(r.concluded, true);
        assert.equal(r.offline, false);
        assert.ok(!r.refused);
    }
});

test('P10-OT: a stale token that persists is offline handling, not MISSION ENDED', async () => {
    for (const refreshCsrf of [async () => 'new', async () => '']) {
        let n = 0;
        const r = await c.concludeWithRetry(7, { ...noWait, csrf: 'old', refreshCsrf, fetch: async () => { n++; return staleBody; } });
        assert.equal(r.offline, true);
        assert.equal(r.concluded, true);
        assert.ok(!r.refused);
        assert.ok(n >= 3, 'every attempt was tried');
    }
});

test('P10-OT: a real refusal (410, refused:true body, or our own JSON 404) is MISSION ENDED', async () => {
    let refreshed = 0;
    for (const res of [{ ok: false, status: 410 },
                       { ok: false, status: 404, json: async () => ({ error: 'nope' }) },
                       { ok: false, status: 403, json: async () => ({ refused: true }) }]) {
        const r = await c.concludeWithRetry(7, { ...noWait, refreshCsrf: async () => { refreshed++; return 'x'; }, fetch: async () => res });
        assert.equal(r.refused, true);
        assert.equal(r.offline, false);
    }
    assert.equal(refreshed, 0, 'a real refusal does not refresh');
    assert.equal(c.refusedEndingOptions({}).headerText, 'MISSION ENDED');
});

// ---- the background retry ----

const fakeWindow = () => ({ addEventListener() {}, removeEventListener() {}, setInterval, clearInterval });

test('P10-OT: the background retry stops on a real refusal, quietly, and never records', async () => {
    const notes = [];
    let n = 0;
    const q = c.queueConcludeRetry(7, {
        window: fakeWindow(), every: 1e9, sync: async () => {}, notify: (...a) => notes.push(a),
        fetch: async () => { n++; return { ok: false, status: 410 }; },
    });
    const res = await q.attempt();
    assert.equal(res.refused, true);
    assert.equal(n, 1);
    assert.equal(await q.attempt(), null, 'stopped: no further request');
    assert.equal(n, 1);
    assert.deepEqual(notes, []);
});

test('P10-OT: the background retry keeps going on a stale token, and records after a refresh', async () => {
    const notes = [];
    let n = 0;
    const q = c.queueConcludeRetry(7, {
        window: fakeWindow(), every: 1e9, sync: async () => {}, notify: (...a) => notes.push(a), csrf: 'old',
        refreshCsrf: async () => 'new',
        fetch: async () => (++n === 1 ? staleBody : { ok: true, json: async () => ({ success: true, score: 5 }) }),
    });
    const res = await q.attempt();
    assert.equal(res.concluded, true);
    assert.equal(notes[0][0], c.RECORDED_NOTICE);
    q.stop();
    const q2 = c.queueConcludeRetry(7, {
        window: fakeWindow(), every: 1e9, sync: async () => {}, notify: () => {}, csrf: 'old',
        refreshCsrf: async () => '', fetch: async () => staleBody,
    });
    assert.equal((await q2.attempt()).failed, true);
    assert.equal((await q2.attempt()).failed, true, 'still trying');
    q2.stop();
});
