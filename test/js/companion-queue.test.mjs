// Play companion slice 3: the guide-line queue and the Quiet / Off controls. Guide lines wait while
// a game voice plays (questions also while a minigame is open), then show in order; Quiet holds
// questions behind a button, Off drops them; replies are never held or dropped; nothing opens the
// drawer; text goes in as text.
// Run with: node test/js/companion-queue.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createGuideQueue, guideLineOf, HELD_MAX, VOICE_CHECK_MS, REPLY_VOICE_WAIT_MS } from '../../public/break_escape/js/companion/queue.js';
import { startCompanion } from '../../public/break_escape/js/companion/index.js';

const flush = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };

/** Timers that run only when the test moves the clock; now() follows it. */
function fakeClock() {
    let now = 0;
    let ids = 0;
    const timers = new Map();
    const add = (fn, ms, every) => { timers.set(++ids, { fn, at: now + ms, every }); return ids; };
    return {
        now: () => now,
        setTimeout: (fn, ms = 0) => add(fn, ms, 0),
        setInterval: (fn, ms) => add(fn, ms, ms),
        clearTimeout: (id) => timers.delete(id),
        clearInterval: (id) => timers.delete(id),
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

/** A queue on a fake clock with switchable voice and minigame. */
function rig(opts = {}) {
    const clock = fakeClock();
    const shown = [];
    const world = { voice: false, minigame: false };
    const changes = [];
    const q = createGuideQueue({
        win: clock,
        now: clock.now,
        show: (l) => shown.push(l.kind + ':' + l.text),
        voicePlaying: () => world.voice,
        minigameOpen: () => world.minigame,
        onChange: (w) => changes.push(w),
        ...opts
    });
    return { q, clock, shown, world, changes };
}

const ask = (text) => ({ kind: 'ask', text });
const say = (text) => ({ kind: 'say', text });

// --- the queue on its own ---

test('queue: with nothing in the way, lines show at once and in order', () => {
    const { q, shown } = rig();
    q.push([ask('one'), say('two'), ask('three')]);
    assert.deepEqual(shown, ['ask:one', 'say:two', 'ask:three']);
    assert.equal(q.waitingCount, 0);
});

test('queue: while a voice plays every line waits, then all show in order', async () => {
    const { q, shown, world, clock } = rig();
    world.voice = true;
    q.push([ask('q1'), say('r1'), ask('q2')]);
    assert.deepEqual(shown, []);
    await clock.advance(VOICE_CHECK_MS * 5);
    assert.deepEqual(shown, [], 'still speaking');
    world.voice = false;
    await clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(shown, ['ask:q1', 'say:r1', 'ask:q2']);
});

test('queue: a minigame holds questions but not replies; questions keep their order', async () => {
    const { q, shown, world, clock } = rig();
    world.minigame = true;
    q.push([ask('q1'), say('r1'), ask('q2'), say('r2')]);
    assert.deepEqual(shown, ['say:r1', 'say:r2']);
    await clock.advance(10000);
    assert.deepEqual(shown, ['say:r1', 'say:r2'], 'asks wait as long as the minigame is open');
    world.minigame = false;
    await clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(shown, ['say:r1', 'say:r2', 'ask:q1', 'ask:q2']);
});

test('queue: a reply stops waiting for a voice after 30 s; a question never does', async () => {
    const { q, shown, world, clock } = rig();
    world.voice = true;
    q.push([ask('q1'), say('r1')]);
    await clock.advance(REPLY_VOICE_WAIT_MS - VOICE_CHECK_MS);
    assert.deepEqual(shown, []);
    await clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(shown, ['say:r1']);
    assert.equal(q.replyWaiting, false);
    await clock.advance(5 * 60 * 1000);
    assert.deepEqual(shown, ['say:r1'], 'the question still waits for the voice');
    world.voice = false;
    await clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(shown, ['say:r1', 'ask:q1']);
});

test('queue: a question never shows before a reply that came first and still waits', async () => {
    const { q, shown, world, clock } = rig();
    world.voice = true;
    q.push([say('r1')]);
    await clock.advance(1000);
    q.push([ask('q1')]);
    world.voice = false;
    world.minigame = true;
    await clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(shown, ['say:r1']);
    world.minigame = false;
    await clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(shown, ['say:r1', 'ask:q1']);
});

test('queue: no timer runs once nothing waits', async () => {
    const { q, world, clock } = rig();
    let checks = 0;
    const q2 = createGuideQueue({ win: clock, now: clock.now, voicePlaying: () => { checks++; return world.voice; } });
    world.voice = true;
    q2.push([ask('a')]);
    await clock.advance(VOICE_CHECK_MS * 3);
    const during = checks;
    assert.ok(during >= 3);
    world.voice = false;
    await clock.advance(VOICE_CHECK_MS * 10);
    assert.equal(checks, during + 1, 'one check shows it, then the timer stops');
    q.stop();
    q2.stop();
});

test('queue: Quiet holds questions and shows replies; release shows them in order', () => {
    const { q, shown } = rig({ setting: 'quiet' });
    q.push([ask('q1'), say('r1'), ask('q2')]);
    assert.deepEqual(shown, ['say:r1']);
    assert.equal(q.heldCount, 2);
    q.release();
    assert.deepEqual(shown, ['say:r1', 'ask:q1', 'ask:q2']);
    assert.equal(q.heldCount, 0);
});

test('queue: Quiet keeps at most HELD_MAX questions, dropping the oldest', () => {
    const { q, shown } = rig({ setting: 'quiet' });
    q.push(Array.from({ length: HELD_MAX + 3 }, (_, i) => ask('q' + i)));
    assert.equal(q.heldCount, HELD_MAX);
    q.release();
    assert.equal(shown[0], 'ask:q3');
    assert.equal(shown.at(-1), 'ask:q' + (HELD_MAX + 2));
});

test('queue: switching to Quiet moves waiting questions to held; back to On releases them', async () => {
    const { q, shown, world, clock } = rig();
    world.voice = true;
    q.push([ask('q1'), say('r1')]);
    q.setSetting('quiet');
    assert.equal(q.heldCount, 1);
    world.voice = false;
    await clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(shown, ['say:r1']);
    q.setSetting('on');
    assert.deepEqual(shown, ['say:r1', 'ask:q1']);
});

test('queue: Off drops new questions and throws away held and waiting ones; replies still show', async () => {
    const held = rig({ setting: 'quiet' });
    held.q.push([ask('held')]);
    held.q.setSetting('off');
    assert.equal(held.q.heldCount, 0);
    held.q.setSetting('on');
    assert.deepEqual(held.shown, [], 'a held question thrown away by Off never comes back');

    const { q, shown, world, clock } = rig();
    world.minigame = true;
    q.push([ask('waiting')]);
    assert.equal(q.waitingCount, 1);
    q.setSetting('off');
    assert.equal(q.waitingCount, 0);
    q.push([ask('new'), say('reply')]);
    world.minigame = false;
    await clock.advance(VOICE_CHECK_MS * 3);
    assert.deepEqual(shown, ['say:reply']);
    q.setSetting('on');
    assert.deepEqual(shown, ['say:reply'], 'nothing dropped comes back');
});

test('queue: lines restored after a reload wait for the setting, then follow it', () => {
    const saved = { pending: [ask('p1'), say('r1')], held: [ask('h1')] };
    const a = rig({ saved });
    assert.deepEqual(a.shown, [], 'nothing shows before the setting is known');
    a.q.setSetting('on');
    assert.deepEqual(a.shown, ['ask:p1', 'say:r1', 'ask:h1']);

    const b = rig({ saved });
    b.q.setSetting('off');
    assert.deepEqual(b.shown, ['say:r1']);

    const c = rig({ saved });
    c.q.setSetting('quiet');
    assert.deepEqual(c.shown, ['say:r1']);
    assert.equal(c.q.heldCount, 2);
});

test('queue: every change reports what still waits, for the per-tab store', () => {
    const { q, changes } = rig({ setting: 'quiet' });
    q.push([ask('q1')]);
    assert.deepEqual(changes.at(-1), { pending: [], held: [ask('q1')] });
    q.release();
    assert.deepEqual(changes.at(-1), { pending: [], held: [] });
});

test('guideLineOf: say, ask and handback only; empty or odd lines are skipped', () => {
    assert.deepEqual(guideLineOf({ kind: 'ask', text: 'x', seq: 1 }), ask('x'));
    assert.deepEqual(guideLineOf({ kind: 'handback', why: 'pin pad' }), say('pin pad'));
    assert.equal(guideLineOf({ kind: 'cmd', text: 'x' }), null);
    assert.equal(guideLineOf({ kind: 'say', text: '' }), null);
    assert.equal(guideLineOf({ kind: 'say', text: 5 }), null);
    assert.equal(guideLineOf(null), null);
});

// --- on the page ---

const FEEDBACK = '/g/1/companion/feedback';
const STATUS = '/g/1/companion/status';
const SAY = '/g/1/companion/say';
const OUTBOX = '/g/1/companion/outbox';
const BEAT = '/g/1/companion/beat';
const SETTING = '/g/1/companion/setting';

function fakeServer({ proactive = 'on' } = {}) {
    const server = {
        lines: [], said: [], settings: [], beats: [], proactive, settingFail: null,
        top() { return this.lines.length ? this.lines.at(-1).seq : 0; },
        line(kind, text) { this.lines.push({ seq: this.top() + 1, kind, text, t: new Date().toISOString() }); },
        async fetch(url, opts = {}) {
            const [path, query = ''] = url.split('?');
            const reply = (status, body, headers = {}) => ({
                status, ok: status >= 200 && status < 300,
                headers: { get: (k) => headers[k] ?? null },
                json: async () => body
            });
            const age = { 'X-Be-Guide-Age': '1', 'X-Be-Outbox-Seq': String(server.top()) };
            if (path === STATUS) return reply(200, { listening: true, guide_age: 1, outbox_seq: server.top(), proactive: server.proactive });
            if (path === OUTBOX) {
                const after = Number(new URLSearchParams(query).get('after'));
                const lines = server.lines.filter(l => l.seq > after);
                return lines.length ? reply(200, { lines, last_seq: server.top() }, age) : reply(204, null, age);
            }
            if (path === SETTING) {
                const body = JSON.parse(opts.body);
                server.settings.push(body);
                if (server.settingFail) return reply(server.settingFail, { ok: false, error: 'bad_setting' });
                server.proactive = body.proactive;
                return reply(201, { ok: true, seq: 1, proactive: body.proactive });
            }
            if (path === BEAT) { server.beats.push(JSON.parse(opts.body)); return reply(201, { ok: true, seq: 1 }); }
            server.said.push(JSON.parse(opts.body));
            return reply(201, { ok: true, n: server.said.length, seq: 1, listening: true, text: server.said.at(-1).text });
        }
    };
    return server;
}

function page() {
    const dom = new JSDOM(`<!doctype html><head><meta name="csrf-token" content="t"></head><body>
        <canvas id="game"></canvas>
        <script id="be-companion-script" data-feedback-url="${FEEDBACK}" data-status-url="${STATUS}"
            data-say-url="${SAY}" data-outbox-url="${OUTBOX}" data-beat-url="${BEAT}"
            data-setting-url="${SETTING}" data-css-url="/c.css"></script></body>`,
    { url: 'http://127.0.0.1/g/1' });
    return dom.window;
}

async function load(server, win = page()) {
    const clock = fakeClock();
    for (const k of ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval']) win[k] = clock[k];
    const c = startCompanion({ doc: win.document, win, fetchImpl: (...a) => server.fetch(...a) });
    await clock.advance(0);
    const q = (s) => c.panel.root.querySelector(s);
    return {
        c, win, clock,
        panel: c.panel,
        chat: () => [...c.panel.chatList.querySelectorAll('li')].map(li => li.textContent),
        pressed: () => c.panel.settingButtons.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.setting),
        held: () => c.panel.heldButton.hidden ? '' : c.panel.heldButton.textContent,
        result: () => q('.be-companion-result').textContent,
        thinking: () => q('.be-companion-thinking').textContent,
        badge: () => c.panel.button.querySelector('.be-companion-badge').textContent,
        async tap(setting) {
            c.panel.settingButtons.find(b => b.dataset.setting === setting).click();
            await flush();
        }
    };
}

/** A person chat whose voice the test switches on and off (TTSManager shape). */
function speaking(win) {
    const tts = { on: true, isPlaying() { return this.on; } };
    win.MinigameFramework = { currentMinigame: { ttsManager: tts } };
    return tts;
}

test('page: the setting row shows the server\'s choice and has On, Quiet and Off', async () => {
    const p = await load(fakeServer({ proactive: 'quiet' }));
    assert.deepEqual(p.c.panel.settingButtons.map(b => b.textContent), ['On', 'Quiet', 'Off']);
    assert.deepEqual(p.pressed(), ['quiet']);
    assert.equal(p.held(), '');
    p.c.shutDown();
});

test('page: Quiet holds a guide question behind "Questions waiting"; a tap shows it', async () => {
    const server = fakeServer({ proactive: 'quiet' });
    const p = await load(server);
    server.line('ask', 'How did the lobby feel?');
    server.line('say', 'The badge reader is by the door.');
    await p.clock.advance(1000);
    assert.deepEqual(p.chat(), ['Guide: The badge reader is by the door.']);
    assert.equal(p.held(), 'Questions waiting (1)');
    assert.equal(p.badge(), '1', 'a held question is not unread');
    p.c.panel.heldButton.click();
    await flush();
    assert.deepEqual(p.chat(), ['Guide: The badge reader is by the door.', 'Guide: How did the lobby feel?']);
    assert.equal(p.held(), '');
    p.c.shutDown();
});

test('page: sending a question releases the held ones', async () => {
    const server = fakeServer({ proactive: 'quiet' });
    const p = await load(server);
    server.line('ask', 'held one');
    await p.clock.advance(1000);
    p.panel.open();
    p.panel.setMode('ask');
    p.panel.field.value = 'where now?';
    await p.panel.submit();
    await flush();
    assert.ok(p.chat().includes('Guide: held one'));
    assert.equal(p.held(), '');
    p.c.shutDown();
});

test('page: Off saves the setting, drops waiting questions and stops beats; replies still show', async () => {
    const server = fakeServer();
    const p = await load(server);
    const tts = speaking(p.win);
    const ring = [];
    p.win.__test = { peekLog: () => ring.slice() };
    const enter = (roomId) => ring.push({ seq: ring.length + 1, kind: 'event', event: 'room_entered', data: { roomId, firstVisit: true } });
    const rooms = () => server.beats.filter(b => b.event === 'room_entered').map(b => b.room);
    server.line('ask', 'a question');
    await p.clock.advance(1000);
    assert.deepEqual(p.chat(), [], 'waits for the voice');
    await p.tap('off');
    assert.deepEqual(server.settings, [{ proactive: 'off' }]);
    assert.deepEqual(p.pressed(), ['off']);
    assert.match(p.result(), /^Guide questions off\./);
    tts.on = false;
    p.win.MinigameFramework = null;
    server.line('ask', 'another');
    server.line('say', 'a reply');
    await p.clock.advance(2000);
    assert.deepEqual(p.chat(), ['Guide: a reply']);
    enter('lobby');
    await p.clock.advance(2000);
    assert.deepEqual(rooms(), [], 'no beat while Off');
    await p.tap('on');
    enter('store');
    await p.clock.advance(2000);
    assert.deepEqual(rooms(), ['store'], 'beats again after On, and the stub does reach the server');
    p.c.shutDown();
});

test('page: a setting the server refuses goes back, with a message', async () => {
    const server = fakeServer();
    server.settingFail = 422;
    const p = await load(server);
    await p.tap('quiet');
    assert.deepEqual(p.pressed(), ['on']);
    assert.match(p.result(), /^Setting not saved/);
    p.c.shutDown();
});

test('page: switching back to On shows what Quiet held', async () => {
    const server = fakeServer({ proactive: 'quiet' });
    const p = await load(server);
    server.line('ask', 'q1');
    server.line('ask', 'q2');
    await p.clock.advance(1000);
    assert.equal(p.held(), 'Questions waiting (2)');
    await p.tap('on');
    assert.deepEqual(p.chat(), ['Guide: q1', 'Guide: q2']);
    assert.deepEqual(server.settings, [{ proactive: 'on' }]);
    p.c.shutDown();
});

test('page: a reply waits for the voice line, says so, then shows', async () => {
    const server = fakeServer();
    const p = await load(server);
    const tts = speaking(p.win);
    p.panel.open();
    p.panel.field.value = 'help?';
    await p.panel.submit();
    server.line('say', 'Try the desk.');
    await p.clock.advance(1000);
    assert.deepEqual(p.chat(), ['You: help?']);
    assert.equal(p.thinking(), 'Reply after the voice line.');
    tts.on = false;
    await p.clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(p.chat(), ['You: help?', 'Guide: Try the desk.']);
    assert.equal(p.thinking(), '');
    p.c.shutDown();
});

test('page: a question waits for a minigame to close and never opens the drawer or takes the focus', async () => {
    const server = fakeServer();
    const p = await load(server);
    p.win.MinigameFramework = { currentMinigame: { id: 'pin' } };
    const game = p.win.document.getElementById('game');
    game.tabIndex = 0;
    game.focus();
    server.line('ask', 'Was the code easy to find?');
    await p.clock.advance(5000);
    assert.deepEqual(p.chat(), []);
    p.win.MinigameFramework.currentMinigame = null;
    await p.clock.advance(VOICE_CHECK_MS);
    assert.deepEqual(p.chat(), ['Guide: Was the code easy to find?']);
    assert.equal(p.panel.isOpen(), false);
    assert.equal(p.win.document.activeElement, game);
    assert.equal(p.badge(), '1');
    p.c.shutDown();
});

test('page: markup in a held line shows as text', async () => {
    const server = fakeServer({ proactive: 'quiet' });
    const p = await load(server);
    server.line('ask', '<img src=x onerror="window.hit=1"><b>bold</b>');
    await p.clock.advance(1000);
    p.c.panel.heldButton.click();
    await flush();
    assert.equal(p.panel.chatList.querySelector('img'), null);
    assert.equal(p.panel.chatList.querySelector('b'), null);
    assert.equal(p.chat()[0], 'Guide: <img src=x onerror="window.hit=1"><b>bold</b>');
    assert.equal(p.win.hit, undefined);
    p.c.shutDown();
});

test('page: held questions survive a reload of the tab', async () => {
    const server = fakeServer({ proactive: 'quiet' });
    const first = await load(server);
    server.line('ask', 'kept');
    await first.clock.advance(1000);
    first.c.shutDown();
    const again = await load(server, first.win);
    assert.equal(again.held(), 'Questions waiting (1)');
    again.c.panel.heldButton.click();
    await flush();
    assert.deepEqual(again.chat(), ['Guide: kept']);
    again.c.shutDown();
});

test('page: Tab reaches the setting buttons and the waiting button', async () => {
    const server = fakeServer({ proactive: 'quiet' });
    const p = await load(server);
    server.line('ask', 'q');
    await p.clock.advance(1000);
    p.panel.open();
    const seen = new Set();
    for (let i = 0; i < 20; i++) {
        p.panel.field.ownerDocument.activeElement.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        seen.add(p.win.document.activeElement);
    }
    for (const b of [...p.c.panel.settingButtons, p.c.panel.heldButton]) assert.ok(seen.has(b), b.textContent);
    p.c.shutDown();
});

test('page: a choice made in another tab arrives with the 30 s status read', async () => {
    const server = fakeServer();
    const p = await load(server);
    server.proactive = 'quiet';
    await p.clock.advance(30000);
    assert.deepEqual(p.pressed(), ['quiet']);
    server.line('ask', 'held here too');
    await p.clock.advance(5000);
    assert.equal(p.held(), 'Questions waiting (1)');
    assert.equal(p.c.panel.root.querySelector('.be-companion-held-say').textContent, 'Questions waiting (1)');
    p.c.shutDown();
});

test('page: a status reply read before a tap does not undo it', async () => {
    const server = fakeServer({ proactive: 'quiet' });
    const real = server.fetch.bind(server);
    let release;
    server.fetch = async (url, opts) => {
        const r = await real(url, opts);
        if (url.split('?')[0] === STATUS) {
            const body = await r.json();
            await new Promise(done => { release = done; });
            return { ...r, json: async () => body };
        }
        return r;
    };
    const p = await load(server);
    await p.tap('off');
    release();
    await p.clock.advance(0);
    assert.deepEqual(p.pressed(), ['off']);
    p.c.shutDown();
});

test('page: the phone strip keeps the waiting button in its Tab stops', async () => {
    const server = fakeServer({ proactive: 'quiet' });
    const p = await load(server);
    server.line('ask', 'q');
    await p.clock.advance(1000);
    p.panel.open();
    p.c.panel.root.classList.add('be-companion--strip');
    p.c.panel.root.querySelector('.be-companion-more').focus();
    const seen = new Set();
    for (let i = 0; i < 4; i++) {
        p.win.document.activeElement.dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
        seen.add(p.win.document.activeElement);
    }
    assert.ok(seen.has(p.c.panel.heldButton));
    p.c.shutDown();
});

test('page: no setting row without the chat (feedback only)', async () => {
    const dom = new JSDOM(`<!doctype html><body><script id="be-companion-script" data-feedback-url="${FEEDBACK}" data-status-url="${STATUS}"></script></body>`, { url: 'http://127.0.0.1/g/1' });
    const p = await load(fakeServer(), dom.window);
    assert.equal(p.panel.root.querySelector('.be-companion-proactive'), null);
    p.c.shutDown();
});
