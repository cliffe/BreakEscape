// Play companion slice 2b: the chat with the guide. The poller asks one request at a time, from the
// outbox seq, backs off, waits during a save and slows in a hidden tab; guide lines show once, in
// order, as text, across a reload; typed text survives every failure; a closed drawer only gets an
// unread mark; with no guide listening a question is saved as feedback.
// Run with: node test/js/companion-chat.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createPoller, startPoint, guideStatusText, parseSeq, createChatStore } from '../../public/break_escape/js/companion/transport.js';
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
    assert.deepEqual(startPoint(30, 2, 1000000), { after: 0, minTime: 1000000 - 600000 }, 'a new outbox');
    assert.deepEqual(startPoint(30, 12, 1000000), { after: 7, minTime: 1000000 - 600000 }, 'a new outbox');
    assert.deepEqual(startPoint(30, 30), { after: 30, minTime: 0 });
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
        statusFail: null, // a status code for GET status
        noTop: false, // the outbox reply has no X-Be-Outbox-Seq
        mask: (text) => text, // what the server's mask makes of a question
        top: () => server.lines.reduce((m, l) => Math.max(m, l.seq), 0),
        /** The outbox file is moved away: seq starts from 1 again. */
        restart() { server.lines = []; },
        say(text, extra = {}) {
            const seq = server.top() + 1;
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
                if (server.statusFail) return reply(server.statusFail);
                return reply(200, server.statusReply || { listening, guide_age: server.guideAge, outbox_seq: server.top(), last_seq: 0 });
            }
            if (path === OUTBOX) {
                const after = Number(new URLSearchParams(query).get('after'));
                server.polls.push(after);
                const lines = server.lines.filter(l => l.seq > after);
                if (server.reverse) lines.reverse();
                const head = server.noTop ? age : { ...age, 'X-Be-Outbox-Seq': String(server.top()) };
                return lines.length ? reply(200, { lines, last_seq: server.top() }, head) : reply(204, null, head);
            }
            if (server.fail === 'network') throw new TypeError('failed to fetch');
            if (server.fail) return reply(server.fail.status, server.fail.error ? { ok: false, error: server.fail.error } : null);
            const list = path === SAY ? server.said : server.saved;
            list.push(JSON.parse(opts.body));
            const n = server.said.length + server.saved.length;
            const text = path === SAY ? { text: server.mask(list.at(-1).text) } : {};
            return reply(201, { ok: true, n, seq: n, listening, ...text });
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
    first.c.shutDown();

    server.say('three, while reloading');
    server.polls.length = 0;
    const again = await load(server, first.win);
    assert.equal(server.polls[0], 2, 'from the last line this tab showed');
    assert.deepEqual(again.chat(), ['You: hello?', 'Guide: one', 'Guide: two', 'Guide: three, while reloading']);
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

// --- the outbox starting again, and the other review fixes ---

const fill = (server, n, prefix = 'line ') => { for (let i = 1; i <= n; i++) server.say(prefix + i); };
const old = { t: new Date(Date.now() - 11 * 60 * 1000).toISOString() };

test('outbox restart while the page is open: the new lines show, old ones do not pour in', async () => {
    const server = fakeServer();
    const p = await load(server);
    fill(server, 7, 'first ');
    await p.clock.advance(1000);
    server.restart();
    server.say('long ago', old);
    server.say('fresh one');
    await p.clock.advance(1000);
    await p.clock.advance(1000);
    assert.deepEqual(p.chat().slice(7), ['Guide: fresh one']);
    server.say('fresh two');
    await p.clock.advance(1000);
    await p.clock.advance(5000);
    assert.deepEqual(p.chat().slice(7), ['Guide: fresh one', 'Guide: fresh two']);
    assert.equal(p.c.poller.after, 3);
    p.c.shutDown();
});

test('outbox restart: history older than the window stays out past the first batch', async () => {
    const p = manualPoller({ after: 9 });
    p.poller.start();
    await p.clock.advance(0);
    await p.answer({ status: 204, lines: [], guideAge: 0, top: 6 });
    await p.clock.advance(0);
    assert.equal(p.calls[1].after, 0);
    const batch = (seqs, t) => ({ status: 200, lines: seqs.map(seq => ({ seq, t, kind: 'say', text: 'l' + seq })), guideAge: 0, top: 6 });
    await p.answer(batch([1, 2], old.t));
    await p.clock.advance(1000);
    await p.answer(batch([3, 4], old.t));
    await p.clock.advance(1000);
    await p.answer(batch([5, 6], new Date().toISOString()));
    assert.deepEqual(p.got.map(l => l.seq), [5, 6]);
    p.poller.stop();
});

test('outbox restart: the reset is kept, so a reload does not undo it', async () => {
    const server = fakeServer();
    const p = await load(server);
    fill(server, 7, 'first ');
    await p.clock.advance(1000);
    server.restart();
    server.say('new 1');
    await p.clock.advance(1000);
    await p.clock.advance(1000);
    p.c.shutDown();
    // Past the old seq by the time the page is back, so only the kept reset shows them all
    for (let i = 2; i <= 8; i++) server.say('new ' + i);
    server.polls.length = 0;
    const again = await load(server, p.win);
    assert.equal(server.polls[0], 1);
    assert.deepEqual(again.chat().slice(7), [1, 2, 3, 4, 5, 6, 7, 8].map(i => 'Guide: new ' + i));
    again.c.shutDown();
});

test('outbox restart across a reload: the new outbox\'s last lines show', async () => {
    const server = fakeServer();
    const p = await load(server);
    fill(server, 9, 'first ');
    await p.clock.advance(1000);
    p.c.shutDown();
    server.restart();
    server.say('long ago', old);
    fill(server, 2, 'new ');
    const again = await load(server, p.win);
    assert.deepEqual(again.chat().slice(9), ['Guide: new 1', 'Guide: new 2']);
    again.c.shutDown();
});

test('a missed outbox read (top 0) replays nothing; a real restart is still caught', async () => {
    const p = manualPoller({ after: 9 });
    p.poller.start();
    await p.clock.advance(0);
    for (const top of [9, 0, 9]) {
        await p.answer({ status: 204, lines: [], guideAge: 0, top });
        await p.clock.advance(1000);
        assert.equal(p.calls.at(-1).after, 9);
    }
    await p.answer({ status: 204, lines: [], guideAge: 0, top: 1 });
    await p.clock.advance(0);
    assert.equal(p.calls.at(-1).after, 0);
    p.poller.stop();
    assert.deepEqual(startPoint(9, 0), { after: 9, minTime: 0 }, 'a load keeps what it stored');
});

test('outbox seq header missing or malformed changes nothing', async () => {
    for (const top of [undefined, null]) {
        const p = manualPoller({ after: 9 });
        p.poller.start();
        await p.clock.advance(0);
        await p.answer({ status: 204, lines: [], guideAge: 0, top });
        await p.clock.advance(1000);
        assert.equal(p.calls[1].after, 9);
        p.poller.stop();
    }
    for (const bad of ['', '-1', '1.5', '07', 'x', '9'.repeat(19), null]) assert.equal(parseSeq(bad), null, String(bad));
    assert.equal(parseSeq('0'), 0);

    const server = fakeServer();
    server.noTop = true;
    const p = await load(server);
    fill(server, 3);
    await p.clock.advance(1000);
    server.restart();
    await p.clock.advance(1000);
    assert.equal(p.c.poller.after, 3);
    p.c.shutDown();
});

test('nothing restarted: no line repeated or lost over many polls and reloads', async () => {
    const server = fakeServer();
    let p = await load(server);
    const want = [];
    for (let i = 1; i <= 12; i++) {
        server.say('n' + i);
        want.push('Guide: n' + i);
        if (i % 4 === 0) { p.c.shutDown(); p = await load(server, p.win); }
        await p.clock.advance(1000);
        await p.clock.advance(5000);
    }
    assert.deepEqual(p.chat(), want);
    p.c.shutDown();
});

test('the chat and the tab keep the masked question, and no draft', async () => {
    const server = fakeServer();
    server.mask = (t) => t.replace('7391', '[masked]');
    const win = page();
    const key = 'be-companion:' + OUTBOX;
    win.sessionStorage.setItem(key, JSON.stringify({ after: 0, log: [], draft: 'old 7391' }));
    const p = await load(server, win);
    assert.doesNotMatch(win.sessionStorage.getItem(key), /draft|7391/, 'an older page\'s draft is cleared');
    assert.equal(p.panel.field.value, '');
    p.panel.open();
    p.panel.field.value = 'half 7391';
    p.panel.field.dispatchEvent(new win.Event('input'));
    assert.doesNotMatch(win.sessionStorage.getItem(key), /7391/);
    await p.send('is it 7391?');
    assert.deepEqual(p.chat(), ['You: is it [masked]?']);
    assert.doesNotMatch(win.sessionStorage.getItem(key), /7391/);
    p.c.shutDown();
});

test('opening the store clears an older page\'s draft, before anything else is written', () => {
    const win = page();
    win.sessionStorage.setItem('be-companion:k', JSON.stringify({ after: 3, log: [], draft: 'old 7391' }));
    const store = createChatStore(win, 'k');
    assert.equal(store.after, 3);
    assert.deepEqual(JSON.parse(win.sessionStorage.getItem('be-companion:k')), { after: 3, log: [], waiting: { pending: [], held: [] } });
});

test('opening an older page\'s store drops the owner\'s lines, which were kept unmasked', () => {
    const win = page();
    const log = [{ who: 'you', text: 'pin 7391' }, { who: 'guide', text: 'try it' }];
    win.sessionStorage.setItem('be-companion:k', JSON.stringify({ after: 3, log, draft: '' }));
    assert.deepEqual(createChatStore(win, 'k').log, [log[1]]);
    assert.doesNotMatch(win.sessionStorage.getItem('be-companion:k'), /7391/);
    // A store written since holds masked text: it keeps the owner's lines
    createChatStore(win, 'k').add({ who: 'you', text: 'pin [masked]' });
    assert.equal(createChatStore(win, 'k').log.length, 2);
});

test('a say reply with no text puts no line in the chat or the tab', async () => {
    const server = fakeServer();
    server.mask = () => undefined;
    const p = await load(server);
    await p.send('secret words');
    assert.equal(p.result(), 'Sent.');
    assert.deepEqual(p.chat(), []);
    assert.doesNotMatch(p.win.sessionStorage.getItem('be-companion:' + OUTBOX), /secret words/);
    p.c.shutDown();
});

test('a failed first status is retried with back-off before polling starts', async () => {
    const server = fakeServer();
    fill(server, 30);
    server.statusFail = 500;
    const p = await load(server);
    assert.equal(server.polls.length, 0);
    await p.clock.advance(2000);
    assert.equal(p.panel.status.textContent, 'Server not reachable.');
    assert.equal(server.polls.length, 0);
    server.statusFail = null;
    await p.clock.advance(4000);
    assert.equal(server.polls[0], 25);
    assert.equal(p.chat().length, 5, 'no history poured in');
    assert.equal(p.panel.status.textContent, 'Guide listening.');
    p.c.shutDown();
});

test('text typed while a send is out is kept', async () => {
    for (const [during, left] of [['first', ''], ['first and more', 'and more'], ['something else', 'something else']]) {
        const server = fakeServer();
        const real = server.fetch;
        let release;
        server.fetch = async (url, opts) => {
            if (url === SAY) await new Promise((r) => { release = r; });
            return real(url, opts);
        };
        const p = await load(server, page({ narrow: true }));
        p.panel.open();
        p.panel.field.value = 'first';
        const done = p.panel.submit();
        await flush();
        p.panel.field.value = during;
        release();
        await done;
        assert.equal(p.panel.field.value, left, during);
        assert.equal(p.panel.root.classList.contains('be-companion--strip'), !left, 'the field stays in view while it holds text');
        p.c.shutDown();
    }
});

test('two failed polls say the server is not reachable; a good one takes it back', async () => {
    const server = fakeServer();
    const p = await load(server);
    let down = true;
    p.c.transport.fetchOutbox = ((orig) => (after) => down ? Promise.resolve({ status: 0, lines: [] }) : orig(after))(p.c.transport.fetchOutbox);
    await p.clock.advance(1000);
    assert.equal(p.panel.status.textContent, 'Guide listening.', 'one failure is not enough');
    await p.clock.advance(2000);
    assert.equal(p.panel.status.textContent, 'Server not reachable.');
    down = false;
    await p.clock.advance(4000);
    assert.equal(p.panel.status.textContent, 'Guide listening.');
    p.c.shutDown();
});

test('the status is written only when it changes', async () => {
    const server = fakeServer();
    const p = await load(server);
    const node = p.panel.status.firstChild;
    await p.clock.advance(5000);
    assert.ok(server.polls.length > 3);
    assert.equal(p.panel.status.firstChild, node);
    p.c.shutDown();
});

test('the chat follows new lines only near the end, or after the owner sends one', async () => {
    const server = fakeServer();
    const p = await load(server);
    p.panel.open();
    const list = p.panel.chatList;
    let at = 0;
    Object.defineProperties(list, {
        scrollHeight: { get: () => 100 + 20 * list.children.length },
        clientHeight: { get: () => 100 },
        scrollTop: { get: () => at, set: (v) => { at = Math.max(0, Math.min(v, list.scrollHeight - 100)); } }
    });
    const end = () => list.scrollHeight - 100;
    for (let i = 0; i < 4; i++) p.panel.addLine('guide', 'g' + i);
    assert.equal(at, end());
    at = 0;
    p.panel.addLine('guide', 'while reading back');
    assert.equal(at, 0);
    p.panel.addLine('you', 'mine');
    assert.equal(at, end());
    p.c.shutDown();
});

test('the button reads Save while nobody listens, in either mode; the drawer is labelled Guide', async () => {
    const server = fakeServer();
    server.guideAge = null;
    const p = await load(server);
    const save = p.panel.root.querySelector('.be-companion-save');
    assert.equal(p.panel.root.getAttribute('aria-label'), 'Guide');
    for (const mode of ['ask', 'feedback']) {
        p.panel.setMode(mode);
        assert.equal(save.textContent, 'Save', mode);
    }
    server.guideAge = 0;
    p.panel.setMode('ask');
    await p.clock.advance(5000);
    assert.equal(save.textContent, 'Ask');
    server.guideAge = 90;
    await p.clock.advance(1000);
    assert.equal(save.textContent, 'Save');
    p.c.shutDown();
});
