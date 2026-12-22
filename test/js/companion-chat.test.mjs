// Play companion slice 2b: the chat with the guide. The poller asks one request at a time, from the
// outbox seq, backs off, waits during a save and slows in a hidden tab; guide lines show once, in
// order, as text, across a reload; typed text survives every failure; a closed drawer only gets an
// unread mark; with no guide listening a question is saved as feedback.
// Run with: node test/js/companion-chat.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createPoller, startPoint, guideStatusText } from '../../public/break_escape/js/companion/transport.js';
import { startCompanion } from '../../public/break_escape/js/companion/index.js';

const FEEDBACK = '/g/1/companion/feedback';
const STATUS = '/g/1/companion/status';
const SAY = '/g/1/companion/say';
const OUTBOX = '/g/1/companion/outbox';

const flush = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };

/** Timers that run only when the test moves the clock. */
function fakeClock() {
    let now = 0;
    let ids = 0;
    const timers = new Map();
    const add = (fn, ms, every) => { timers.set(++ids, { fn, at: now + ms, every }); return ids; };
    return {
        setTimeout: (fn, ms = 0) => add(fn, ms, 0),
        setInterval: (fn, ms) => add(fn, ms, ms),
        clearTimeout: (id) => timers.delete(id),
        clearInterval: (id) => timers.delete(id),
        /** Delays still to run for one-shot timers. */
        pending: () => [...timers.values()].filter(t => !t.every).map(t => t.at - now),
        async advance(ms) {
            const end = now + ms;
            await flush();
            for (;;) {
                const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
                if (!due) break;
                const [id, t] = due;
                now = t.at;
                if (t.every) t.at += t.every; else timers.delete(id);
                t.fn();
                await flush();
            }
            now = end;
        }
    };
}

// --- the poller on its own ---

function fakeDoc() {
    const listeners = new Set();
    return {
        visibilityState: 'visible',
        addEventListener: (t, fn) => listeners.add(fn),
        removeEventListener: (t, fn) => listeners.delete(fn),
        show(state) { this.visibilityState = state; for (const fn of listeners) fn(); }
    };
}

/** A poller whose every fetch waits for the test to answer it. */
function manualPoller(opts = {}) {
    const clock = fakeClock();
    const doc = fakeDoc();
    const calls = [];
    const got = [];
    let open = 0;
    let most = 0;
    const transport = {
        off: false,
        posting: false,
        fetchOutbox(after) {
            open++;
            most = Math.max(most, open);
            return new Promise((resolve) => calls.push({ after, reply: (r) => { open--; resolve(r); } }));
        }
    };
    const poller = createPoller({ transport, win: clock, doc, onLines: (l) => got.push(...l), ...opts });
    const answer = async (r) => { calls.at(-1).reply(r); await flush(); };
    return { clock, doc, calls, got, transport, poller, answer, most: () => most };
}

const nothing = (guideAge) => ({ status: 204, lines: [], guideAge });
const some = (...seqs) => ({ status: 200, lines: seqs.map(seq => ({ seq, kind: 'say', text: 'line ' + seq })), guideAge: 0 });

test('poller: one request at a time, however often it is poked', async () => {
    const p = manualPoller();
    p.poller.start();
    await p.clock.advance(0);
    assert.equal(p.calls.length, 1);
    p.poller.poke();
    p.poller.poke();
    p.doc.show('visible');
    await p.clock.advance(60000);
    assert.equal(p.calls.length, 1, 'no second request while the first is out');
    await p.answer(nothing(0));
    await p.clock.advance(0);
    assert.equal(p.calls.length, 2, 'the pokes ask again as soon as it ends');
    assert.equal(p.most(), 1);
    p.poller.stop();
});

test('poller: 1 s with a guide, 5 s without, 15 s hidden, and at once when the tab comes back', async () => {
    const p = manualPoller();
    p.poller.start();
    await p.clock.advance(0);
    for (const [age, gap] of [[0, 1000], [35, 1000], [36, 5000], [null, 5000]]) {
        await p.answer(nothing(age));
        assert.deepEqual(p.clock.pending(), [gap], 'guide age ' + age);
        await p.clock.advance(gap);
    }
    p.doc.visibilityState = 'hidden';
    await p.answer(nothing(0));
    assert.deepEqual(p.clock.pending(), [15000]);
    const before = p.calls.length;
    p.doc.show('visible');
    await p.clock.advance(0);
    assert.equal(p.calls.length, before + 1);
    p.poller.stop();
});

test('poller: errors back off 2 s doubling to 30 s, and one good reply ends it', async () => {
    const p = manualPoller();
    p.poller.start();
    await p.clock.advance(0);
    for (const gap of [2000, 4000, 8000, 16000, 30000, 30000]) {
        await p.answer({ status: gap === 4000 ? 500 : 0, lines: [] });
        assert.deepEqual(p.clock.pending(), [gap]);
        await p.clock.advance(gap);
    }
    await p.answer(nothing(0));
    assert.deepEqual(p.clock.pending(), [1000]);
    await p.clock.advance(1000);
    await p.answer({ status: 0, lines: [] });
    assert.deepEqual(p.clock.pending(), [2000], 'the count starts again');
    p.poller.stop();
});

test('poller: does not ask while a save is in flight', async () => {
    const p = manualPoller();
    p.transport.posting = true;
    p.poller.start();
    await p.clock.advance(3000);
    assert.equal(p.calls.length, 0);
    p.transport.posting = false;
    await p.clock.advance(1000);
    assert.equal(p.calls.length, 1);
    p.poller.stop();
});

test('poller: asks from its last seq; lines arrive in order, none twice; 404 stops it', async () => {
    let off = 0;
    const p = manualPoller({ after: 4, onOff: () => off++ });
    p.poller.start();
    await p.clock.advance(0);
    assert.equal(p.calls[0].after, 4);
    await p.answer(some(4, 5, 6));
    await p.clock.advance(1000);
    assert.equal(p.calls[1].after, 6);
    await p.answer(some(5, 6, 7, 8));
    assert.deepEqual(p.got.map(l => l.seq), [5, 6, 7, 8]);
    await p.clock.advance(1000);
    await p.answer({ status: 404, lines: [] });
    await p.clock.advance(60000);
    assert.equal(off, 1);
    assert.equal(p.calls.length, 3);
    assert.equal(p.poller.running, false);
});

test('where a load starts reading', () => {
    assert.deepEqual(startPoint(7, 12), { after: 7, minTime: 0 });
    assert.deepEqual(startPoint(7, 200), { after: 200, minTime: 0 });
    assert.deepEqual(startPoint(30, 2), { after: 2, minTime: 0 });
    assert.deepEqual(startPoint(null, 12, 1000000), { after: 7, minTime: 1000000 - 600000 });
});

// --- the whole page module against a fake server ---

/** The server's companion routes: an outbox, a heartbeat age and saved items. */
function fakeServer() {
    const server = {
        guideAge: 0,
        lines: [],
        said: [],
        saved: [],
        polls: [],
        reverse: false, // the outbox reply lists newest first
        gone: false, // every route 404s
        fail: null, // a reply for POSTs: { status, error } or 'network'
        statusReply: null,
        say(text, extra = {}) {
            const seq = server.lines.length + 1;
            server.lines.push({ seq, t: new Date().toISOString(), kind: 'say', text, ...extra });
        },
        async fetch(url, opts = {}) {
            const reply = (status, body = null, headers = {}) => ({
                status,
                ok: status >= 200 && status < 300,
                headers: { get: (n) => headers[n] ?? null },
                json: async () => body
            });
            if (server.gone) return reply(404);
            const [path, query] = url.split('?');
            const age = { 'X-Be-Guide-Age': server.guideAge === null ? 'none' : String(server.guideAge) };
            const listening = server.guideAge !== null && server.guideAge <= 35;
            if (path === STATUS) {
                return reply(200, server.statusReply || { listening, guide_age: server.guideAge, outbox_seq: server.lines.length, last_seq: 0 });
            }
            if (path === OUTBOX) {
                const after = Number(new URLSearchParams(query).get('after'));
                server.polls.push(after);
                const lines = server.lines.filter(l => l.seq > after);
                if (server.reverse) lines.reverse();
                return lines.length ? reply(200, { lines, last_seq: server.lines.length }, age) : reply(204, null, age);
            }
            if (server.fail === 'network') throw new TypeError('failed to fetch');
            if (server.fail) return reply(server.fail.status, server.fail.error ? { ok: false, error: server.fail.error } : null);
            const list = path === SAY ? server.said : server.saved;
            list.push(JSON.parse(opts.body));
            const n = server.said.length + server.saved.length;
            return reply(201, { ok: true, n, seq: n, listening });
        }
    };
    return server;
}

function page({ narrow = false } = {}) {
    const dom = new JSDOM(`<!doctype html><head><meta name="csrf-token" content="t"></head><body>
        <script id="be-companion-script" data-feedback-url="${FEEDBACK}" data-status-url="${STATUS}"
            data-say-url="${SAY}" data-outbox-url="${OUTBOX}" data-css-url="/c.css"></script></body>`,
    { url: 'http://127.0.0.1/g/1' });
    const win = dom.window;
    if (narrow) win.matchMedia = () => ({ matches: true });
    return win;
}

/** Loads the companion on a page; calling it again after shutDown() is a reload of the same tab. */
async function load(server, win = page()) {
    const clock = fakeClock();
    for (const k of ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval']) win[k] = clock[k];
    const c = startCompanion({ doc: win.document, win, fetchImpl: server.fetch });
    await clock.advance(0);
    const q = (s) => c.panel.root.querySelector(s);
    return {
        c, win, clock,
        panel: c.panel,
        badge: c.panel.button.querySelector('.be-companion-badge'),
        chat: () => [...c.panel.chatList.querySelectorAll('li')].map(li => li.textContent),
        result: () => q('.be-companion-result').textContent,
        thinking: () => q('.be-companion-thinking').textContent,
        async send(text, mode = 'ask') {
            c.panel.open();
            c.panel.setMode(mode);
            c.panel.field.value = text;
            await c.panel.submit();
            await flush();
        }
    };
}

test('chat: a first load starts from outbox_seq and replays only the last few recent lines', async () => {
    const server = fakeServer();
    for (let i = 1; i <= 8; i++) server.say('line ' + i);
    server.lines[3].t = new Date(Date.now() - 11 * 60 * 1000).toISOString();
    const p = await load(server);
    assert.equal(server.polls[0], 3, 'outbox_seq 8 less the 5 replayed');
    assert.deepEqual(p.chat(), ['Guide: line 5', 'Guide: line 6', 'Guide: line 7', 'Guide: line 8']);
    p.c.shutDown();
});

test('chat: lines show in seq order even if a reply lists them otherwise', async () => {
    const server = fakeServer();
    const p = await load(server);
    server.reverse = true;
    server.say('one');
    server.say('two');
    server.say('three');
    await p.clock.advance(1000);
    assert.deepEqual(p.chat(), ['Guide: one', 'Guide: two', 'Guide: three']);
    p.c.shutDown();
});

test('chat: ask with a guide listening sends a question, thinks, and shows the reply once', async () => {
    const server = fakeServer();
    const p = await load(server);
    await p.send('where next?');
    assert.equal(server.said[0].text, 'where next?');
    assert.equal(server.saved.length, 0);
    assert.equal(p.result(), 'Sent.');
    assert.equal(p.panel.field.value, '');
    assert.match(p.thinking(), /^Guide is thinking \(\d+s\)$/);
    server.say('the noticeboard');
    await p.clock.advance(1000);
    await p.clock.advance(5000);
    assert.deepEqual(p.chat(), ['You: where next?', 'Guide: the noticeboard']);
    assert.equal(p.thinking(), '');
    p.c.shutDown();
});

test('chat: a reload shows nothing twice and catches lines sent meanwhile', async () => {
    const server = fakeServer();
    const first = await load(server);
    await first.send('hello?');
    server.say('one');
    server.say('two');
    await first.clock.advance(1000);
    first.panel.field.value = 'half typed';
    first.panel.field.dispatchEvent(new first.win.Event('input'));
    first.c.shutDown();

    server.say('three, while reloading');
    server.polls.length = 0;
    const again = await load(server, first.win);
    assert.equal(server.polls[0], 2, 'from the last line this tab showed');
    assert.deepEqual(again.chat(), ['You: hello?', 'Guide: one', 'Guide: two', 'Guide: three, while reloading']);
    assert.equal(again.panel.field.value, 'half typed');
    assert.equal(again.badge.textContent, '1', 'only the new line is unread');
    again.c.shutDown();

    const third = await load(server, first.win);
    assert.equal(third.chat().length, 4);
    assert.equal(third.badge.hidden, true, 'restored lines are not unread');
    third.c.shutDown();
});

test('chat: markup in a guide line or a question shows as text, before and after a reload', async () => {
    const evil = '<img src=x onerror="window.pwned=1"><b>bold</b>';
    const server = fakeServer();
    const first = await load(server);
    await first.send(evil);
    server.say(evil);
    server.lines.push({ seq: 2, t: new Date().toISOString(), kind: 'handback', why: evil });
    await first.clock.advance(1000);
    for (const p of [first, (first.c.shutDown(), await load(server, first.win))]) {
        assert.deepEqual(p.chat(), ['You: ' + evil, 'Guide: ' + evil, 'Guide: ' + evil]);
        assert.equal(p.panel.root.querySelectorAll('img, b').length, 0);
        assert.equal(p.win.pwned, undefined);
    }
});

test('chat: a closed drawer marks new lines and stays closed; opening clears the mark', async () => {
    const server = fakeServer();
    const p = await load(server);
    assert.equal(p.badge.hidden, true);
    server.say('one');
    server.say('two');
    await p.clock.advance(1000);
    assert.equal(p.panel.isOpen(), false);
    assert.equal(p.panel.root.hidden, true);
    assert.equal(p.badge.hidden, false);
    assert.equal(p.badge.textContent, '2');
    assert.match(p.panel.button.getAttribute('aria-label'), /2 new/);
    p.panel.open();
    assert.equal(p.badge.hidden, true);
    server.say('three');
    await p.clock.advance(1000);
    assert.equal(p.badge.hidden, true, 'an open drawer shows the line itself');
    p.c.shutDown();
});

test('chat: with no guide listening, or a stale heartbeat, a question is saved as feedback', async () => {
    for (const age of [null, 36]) {
        const server = fakeServer();
        server.guideAge = age;
        const p = await load(server);
        assert.equal(p.panel.status.textContent, guideStatusText(age));
        await p.send('is anyone there?');
        assert.equal(server.said.length, 0);
        assert.equal(server.saved[0].text, 'is anyone there?');
        assert.equal(p.result(), 'No guide listening, so this was saved as feedback #1.');
        assert.equal(p.thinking(), '');
        assert.equal(p.panel.field.value, '');
        p.c.shutDown();
    }
});

test('chat: the guide going quiet changes the wording, and the next question is feedback', async () => {
    const server = fakeServer();
    const p = await load(server);
    assert.equal(p.panel.status.textContent, 'Guide listening.');
    server.guideAge = 90;
    await p.clock.advance(1000);
    assert.equal(p.panel.status.textContent, 'Guide stopped 2 min ago. Questions save as feedback.');
    await p.send('still there?');
    assert.equal(server.saved.length, 1);
    assert.equal(server.said.length, 0);
    p.c.shutDown();
});

test('chat: typed text survives every failed send, asking or saving feedback', async () => {
    const failures = [
        { status: 404 }, { status: 409, error: 'folder_refused' }, { status: 429, error: 'rate' },
        { status: 500 }, 'network'
    ];
    for (const fail of failures) {
        for (const [mode, age] of [['ask', 0], ['ask', null], ['feedback', 0]]) {
            const server = fakeServer();
            server.guideAge = age;
            server.fail = fail;
            const p = await load(server);
            const label = `${mode}, age ${age}, ${fail.status || fail}`;
            await p.send('keep me', mode);
            assert.equal(p.panel.field.value, 'keep me', label);
            assert.equal(p.panel.isOpen(), true, label);
            assert.ok(p.panel.root.isConnected, label);
            assert.notEqual(p.result(), 'Sent.', label);
            assert.equal(p.thinking(), '', label);
            assert.deepEqual(p.chat(), [], label);
            await p.clock.advance(20000);
            assert.equal(p.panel.field.value, 'keep me', label);
            p.c.shutDown();
        }
    }
});

test('chat: a 404 from the poll keeps a typed question, and removes an empty panel', async () => {
    for (const typed of ['keep me', '']) {
        const server = fakeServer();
        const p = await load(server);
        p.panel.open();
        p.panel.field.value = typed;
        server.gone = true;
        await p.clock.advance(5000);
        if (typed) {
            assert.ok(p.panel.root.isConnected);
            assert.equal(p.panel.field.value, typed);
            p.c.shutDown();
        } else {
            assert.equal(p.win.document.getElementById('be-companion-panel'), null);
        }
    }
});

test('chat: on a phone a sent question leaves the strip with the chat in it', async () => {
    const server = fakeServer();
    const p = await load(server, page({ narrow: true }));
    await p.send('small screen?');
    assert.ok(p.panel.root.classList.contains('be-companion--strip'));
    server.say('yes');
    await p.clock.advance(1000);
    assert.ok(p.panel.root.classList.contains('be-companion--strip'));
    assert.equal(p.chat().at(-1), 'Guide: yes');
    p.c.shutDown();
});
