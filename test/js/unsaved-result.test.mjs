// The ending's completion with no connection: "Your result isn't saved yet" with Try again, gone once saved.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { shimAim } from './helpers/aim-shim.mjs';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;

// The real class
const src = readFileSync(new URL('../../public/break_escape/js/systems/objectives-manager.js', import.meta.url), 'utf8');
const om = await import('data:text/javascript;base64,' + Buffer.from(shimAim(src)).toString('base64'));
const Manager = om.ObjectivesManager ?? om.default;
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const box = () => document.getElementById('unsaved-result');

function manager(status, queued, transient = queued) {
    const m = Object.create(Manager.prototype);
    Object.assign(m, { _unsavedAfterMs: 10, taskIndex: { t: { status } }, retryQueue: new Set(queued ? ['t'] : []),
        _transientQueued: new Set(transient ? ['t'] : []) });
    return m;
}

test('held or queued after a connection failure: said; cleared when saved or the run is restarted', async () => {
    for (const [status, queued] of [['completing', false], ['active', true]]) {
        const m = manager(status, queued);
        m._watchEndingSave('t');
        assert.equal(box(), null);
        await wait();
        assert.match(box().textContent, /Your result isn't saved yet\. We'll keep trying\./);
        m._clearUnsavedResult();
        assert.equal(box(), null);
    }
    const m = manager('completing', false);
    Object.assign(m, { stopRetryTimer() {} });
    m._watchEndingSave('t');
    await wait();
    m.abandonForRestart();
    assert.equal(box(), null);
});

test('saved, refused outright or "not yet": nothing is claimed', async () => {
    for (const [status, queued] of [['completed', false], ['active', false], ['active', true]]) {
        const m = manager(status, queued, false);
        if (status === 'completed') m._conclusionHandled = true;
        m._watchEndingSave('t');
        await wait();
        assert.equal(box(), null);
    }
});

test('Try again says so at once, gives up on the hung request and sends the ending', async () => {
    const m = manager('completing', false);
    let aborted = 0;
    const sent = [];
    m._postAborts = new Map([['t', { abort: () => { aborted++; setTimeout(() => { m.taskIndex.t.status = 'active'; }, 5); } }]]);
    m.completeTask = async (id, opts) => { sent.push([id, opts.single]); };
    m._watchEndingSave('t');
    await wait();
    box().querySelector('button').click();
    assert.match(box().textContent, /Trying again\u2026/);
    await wait(80);
    assert.equal(aborted, 1);
    assert.deepEqual(sent, [['t', true]]);
    assert.match(box().textContent, /Still not saved/);
    m._clearUnsavedResult();
});

test('a timed-out ending POST is left to the queue, not re-sent at once', async () => {
    const m = manager('active', false);
    let posts = 0;
    Object.assign(m, { scenarioGatesOnGlobals: () => false, serverCompleteTask: async () => { posts++; return { success: false, transient: true, timedOut: true }; } });
    await m.serverCompleteTaskWithRetry('t', 4);
    assert.equal(posts, 1);
});

test('a profile name starting "The" is not given a second article', async () => {
    const strings = readFileSync(new URL('../../public/break_escape/js/systems/deduction-strings.js', import.meta.url), 'utf8');
    const start = strings.indexOf('export function fillString(');
    const body = strings.slice(start, strings.indexOf('\n}\n', start) + 3).replace('export ', '');
    const fillString = new Function(`${body}; return fillString;`)();
    assert.equal(fillString('matched the <p> profile', { p: 'The cabinet' }), 'matched the cabinet profile');
    assert.equal(fillString('the <p>', { p: 'The Rose and the Crown' }), 'the Rose and the Crown');
    assert.equal(fillString('<p>: no', { p: 'The cabinet' }), 'The cabinet: no');
});
