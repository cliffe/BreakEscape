// Play companion slice 4 D: the panel's badge, "Hand over" and "Take back", the transport's control
// post, status?tab= and holder headers, and index.js wiring them to the real driver against a fake
// server and a fake window.__test (SLICE4_PLAN.md sections 3, 7.4 to 7.6).
// Run with: node test/js/companion-handover-panel.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createPanel, BADGES } from '../../public/break_escape/js/companion/panel.js';
import { createTransport, createPoller, feedbackBody, sayBody } from '../../public/break_escape/js/companion/transport.js';
import { startCompanion, newTabId } from '../../public/break_escape/js/companion/index.js';

const RULES = JSON.parse(readFileSync(new URL('../../public/break_escape/js/companion/rules.json', import.meta.url)));
const BASE = '/break_escape/games/42/companion/';
const url = (n) => BASE + n;
const HANDOVER = '0123456789abcdef';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, what = 'condition', ms = 3000) {
    const end = Date.now() + ms;
    while (!fn()) {
        if (Date.now() > end) assert.fail('timed out waiting for ' + what);
        await sleep(5);
    }
}

function reply(status, body, headers = {}) {
    return {
        status, ok: status >= 200 && status < 300,
        headers: { get: (k) => headers[k] ?? null },
        json: async () => { if (body === undefined) throw new Error('no body'); return body; }
    };
}

// ---- transport --------------------------------------------------------------------------------

function transportWith(handler) {
    const calls = [];
    const t = createTransport({
        feedbackUrl: url('feedback'), statusUrl: url('status'), outboxUrl: url('outbox'), controlUrl: url('control'),
        doc: new JSDOM('<meta name="csrf-token" content="tok">').window.document,
        fetchImpl: async (u, opts = {}) => { calls.push({ u, opts }); return handler(u, opts); }
    });
    return { t, calls };
}

test('sendControl: action and CSRF in the post; 200 is success', async () => {
    const { t, calls } = transportWith(() => reply(200, { ok: true, holder: 'guide', epoch: 3, handover: HANDOVER }));
    const r = await t.sendControl('hand_over', { epoch: 2, tab: 'x' });
    assert.deepEqual(r, { ok: true, status: 200, holder: 'guide', epoch: 3, handover: HANDOVER });
    assert.equal(calls[0].u, url('control'));
    assert.equal(calls[0].opts.headers['X-CSRF-Token'], 'tok');
    assert.equal(calls[0].opts.headers['Content-Type'], 'application/x-be-companion');
    assert.deepEqual(JSON.parse(calls[0].opts.body), { epoch: 2, tab: 'x', action: 'hand_over' });
});

test('sendControl: errors keep status, error and epoch; no reply is status 0; 404 sets off', async () => {
    let next = () => reply(409, { ok: false, error: 'stale', epoch: 9 });
    const { t } = transportWith(() => next());
    assert.deepEqual(await t.sendControl('hand_over', {}), { ok: false, status: 409, error: 'stale', epoch: 9 });
    next = () => { throw new Error('down'); };
    assert.deepEqual(await t.sendControl('take_back', {}), { ok: false, status: 0, error: 'network' });
    next = () => reply(404);
    assert.equal((await t.sendControl('take_back', {})).status, 404);
    assert.equal(t.off, true);
});

test('status passes ?tab= only when given', async () => {
    const { t, calls } = transportWith(() => reply(200, { epoch: 0 }));
    await t.status();
    await t.status('a-b');
    assert.deepEqual(calls.map(c => c.u), [url('status'), url('status') + '?tab=a-b']);
});

test('fetchOutbox reads holder and epoch from the headers, null when missing or odd', async () => {
    let headers = { 'X-Be-Holder': 'guide', 'X-Be-Epoch': '4' };
    const { t } = transportWith(() => reply(204, undefined, headers));
    let r = await t.fetchOutbox(0);
    assert.deepEqual([r.holder, r.epoch], ['guide', 4]);
    headers = { 'X-Be-Holder': 'someone', 'X-Be-Epoch': '-1' };
    r = await t.fetchOutbox(0);
    assert.deepEqual([r.holder, r.epoch], [null, null]);
});

test('the poller reports who holds before the lines', async () => {
    const seen = [];
    const win = { setTimeout, clearTimeout };
    const poller = createPoller({
        transport: { off: false, posting: false, fetchOutbox: async () => ({ status: 200, lines: [{ seq: 1, kind: 'say' }], holder: 'guide', epoch: 2 }) },
        win, doc: null,
        onControl: (c) => seen.push(c), onLines: () => seen.push('lines')
    });
    poller.start();
    await waitFor(() => seen.length >= 2);
    poller.stop();
    assert.deepEqual(seen.slice(0, 2), [{ holder: 'guide', epoch: 2 }, 'lines']);
});

test('a 409 folder_refused outbox says refused, not unreachable, and backs off', async () => {
    const { t } = transportWith(() => reply(409, { ok: false, error: 'folder_refused' }));
    assert.equal((await t.fetchOutbox(0)).error, 'folder_refused');
    const gaps = [];
    let refused = 0;
    let unreachable = 0;
    const win = { setTimeout: (fn, ms) => { gaps.push(ms); return gaps.length < 4 ? setTimeout(fn, 1) : 0; }, clearTimeout };
    const poller = createPoller({ transport: t, win, doc: null, onRefused: () => refused++, onUnreachable: () => unreachable++ });
    poller.start();
    await waitFor(() => gaps.length >= 4);
    poller.stop();
    assert.deepEqual(gaps, [0, 2000, 4000, 8000]);
    assert.deepEqual([refused, unreachable], [3, 0]);
});

test('feedback and say carry driver and step only while the guide plays', () => {
    for (const make of [feedbackBody, sayBody]) {
        const on = JSON.parse(make({ text: 'x', driver: 'guide', step: 'walk' }));
        assert.deepEqual([on.driver, on.step], ['guide', 'walk']);
        const off = JSON.parse(make({ text: 'x', step: 'walk' }));
        assert.ok(!('driver' in off) && !('step' in off));
    }
});

test('a tab id is 36 characters of hex and dashes, with or without randomUUID', () => {
    for (const c of [globalThis.crypto, {}]) assert.match(newTabId(c), /^[0-9a-f-]{36}$/);
});

// ---- panel -------------------------------------------------------------------------------------

// A focused field leaves a timer running: destroying the panel and closing the page stops it
const panels = [];
test.after(() => { for (const { panel, win } of panels) { panel.destroy(); win.close(); } });

function panelSetup({ narrow = false } = {}) {
    const dom = new JSDOM('<!doctype html><body><div id="game-container"></div></body>');
    const win = dom.window;
    const calls = { cancelled: 0, hand: [], take: 0 };
    win.cancelClickToMove = () => calls.cancelled++;
    if (narrow) win.matchMedia = () => ({ matches: true });
    const panel = createPanel({ doc: win.document, win, chat: true, drive: true, onHandOver: g => calls.hand.push(g), onTakeBack: () => calls.take++ });
    panels.push({ panel, win });
    return { win, doc: win.document, panel, calls };
}
const badge = (p) => p.root.querySelector('.be-companion-driver').textContent;

test('badge, HUD mark, outline and buttons for each view', () => {
    const { doc, panel } = panelSetup();
    const game = doc.getElementById('game-container');
    const mark = () => panel.button.querySelector('.be-companion-mark');
    assert.equal(badge(panel), "You're playing");
    assert.equal(panel.handButton.disabled, true, 'disabled until the page says it is ready');
    for (const view of ['you', 'here', 'elsewhere']) {
        panel.setDrive({ view, takeBack: view !== 'you', handOver: view === 'you' });
        assert.equal(badge(panel), BADGES[view]);
        assert.equal(mark().hidden, view === 'you');
        assert.equal(game.classList.contains('be-companion-driven'), view === 'here');
        assert.equal(panel.takeButton.hidden, view === 'you');
        assert.equal(panel.handButton.closest('.be-companion-handover').hidden, view !== 'you');
    }
    assert.match(panel.button.getAttribute('aria-label'), /another window/);
    assert.equal(mark().textContent, 'Other tab');
    assert.equal(BADGES.here, 'Guide is playing: next conversation');
    panel.setDrive({ view: 'here', waiting: true });
    assert.equal(badge(panel), 'Waiting for the guide');
    panel.setDrive({ view: 'elsewhere', waiting: true });
    assert.equal(badge(panel), BADGES.elsewhere);
});

test('opening the drawer while the guide plays here does not stop the walk', () => {
    const { panel, calls } = panelSetup();
    panel.setDrive({ view: 'here', takeBack: true, handOver: false });
    panel.open();
    assert.equal(calls.cancelled, 0);
    panel.close();
    panel.setDrive({ view: 'you' });
    panel.open();
    assert.equal(calls.cancelled, 1);
});

test('Hand over passes the goal and leaves no focus in the drawer, so the next key is the game\'s', () => {
    const { doc, panel, calls } = panelSetup();
    panel.open();
    assert.equal(doc.activeElement, panel.field);
    panel.handButton.click();
    assert.deepEqual(calls.hand, [], 'disabled');
    panel.setDrive({ view: 'you', blocked: null });
    panel.handButton.click();
    assert.deepEqual(calls.hand, ['next_conversation']);
    assert.ok(!panel.root.contains(doc.activeElement));
});

test('a phone: Hand over leaves the strip, with the badge and Take back', () => {
    const { panel, calls } = panelSetup({ narrow: true });
    panel.open();
    panel.setDrive({ view: 'you', blocked: null });
    panel.handButton.click();
    assert.ok(panel.root.classList.contains('be-companion--strip'));
    panel.setDrive({ view: 'here', takeBack: true, handOver: false });
    panel.takeButton.click();
    assert.equal(calls.take, 1);
});

// ---- wiring ------------------------------------------------------------------------------------

function page({ controlUrl = true, bridge = true, rules = RULES, holder = 'owner', epoch = 1, refused = false } = {}) {
    const dom = new JSDOM(`<!doctype html><head><meta name="csrf-token" content="tok"></head><body><div id="game-container"></div>
      <script id="be-companion-script" data-feedback-url="${url('feedback')}" data-status-url="${url('status')}" data-say-url="${url('say')}"
        data-outbox-url="${url('outbox')}" ${controlUrl ? `data-control-url="${url('control')}"` : ''}></script></body>`);
    const win = dom.window;
    const server = { holder, epoch, lines: [], control: [], feedback: [], refused, takeBackFails: false, statusUrls: [] };
    const fetchImpl = async (u, opts = {}) => {
        if (u === url('control') && server.failHandOver) return reply(429, { ok: false, error: 'rate' });
        const path = u.split('?')[0];
        if (path === url('status')) {
            server.statusUrls.push(u);
            if (server.refused) return reply(409, { ok: false, error: 'folder_refused' });
            return reply(200, { listening: true, guide_age: 1, outbox_seq: 0, last_seq: 0, proactive: 'on', epoch: server.epoch, holder: server.holder, handover: null, goal: null });
        }
        if (path === url('outbox')) {
            const after = Number(u.split('after=')[1]);
            const headers = { 'X-Be-Guide-Age': '1', 'X-Be-Holder': server.holder, 'X-Be-Epoch': String(server.epoch) };
            const lines = server.lines.filter(l => l.seq > after);
            return lines.length ? reply(200, { lines, last_seq: lines.at(-1).seq }, headers) : reply(204, undefined, headers);
        }
        if (path === url('control')) {
            const body = JSON.parse(opts.body);
            server.control.push(body);
            if (body.action !== 'hand_over' && server.takeBackFails) throw new Error('down');
            server.holder = body.action === 'hand_over' ? 'guide' : 'owner';
            server.epoch++;
            return reply(200, { ok: true, holder: server.holder, epoch: server.epoch, handover: server.holder === 'guide' ? HANDOVER : null });
        }
        if (path === url('feedback')) { server.feedback.push(JSON.parse(opts.body)); return reply(201, { ok: true, n: 1, seq: 1 }); }
        if (u.endsWith('rules.json')) return rules ? reply(200, rules) : reply(404);
        return reply(404);
    };
    const game = { held: false, steps: [], resolve: null, ui: null };
    const testBridge = {
        companion: { takeBack() { game.held = true; }, hold(on) { game.held = on; }, ringing: () => null },
        getState: () => ({ room: 'hall', blockingUi: game.ui, activeMinigame: null }),
        peekLog: () => [],
        roomContents: () => ({ npcs: [] }),
        moveToNear(id) { game.steps.push(id); return new Promise((r) => { game.resolve = r; }); }
    };
    if (bridge) win.__test = testBridge;
    const c = startCompanion({ doc: win.document, win, fetchImpl });
    const cmd = (seq) => ({ seq, t: new Date().toISOString(), kind: 'cmd', epoch: server.epoch, handover: HANDOVER, steps: [{ op: 'moveToNear', id: 'desk' }] });
    return { win, doc: win.document, c, server, game, testBridge, cmd, panel: c.panel };
}

/** Opens the drawer and waits for the wiring to settle. */
async function opened(opts) {
    const p = page(opts);
    await waitFor(() => p.server.statusUrls.length > 0, 'first status');
    p.panel.open();
    await sleep(20);
    p.c.refresh();
    return p;
}
const note = (p) => p.panel.root.querySelector('.be-companion-handover-note').textContent;
const chat = (p) => Array.from(p.panel.chatList.children, li => li.textContent);

test('no control URL: no badge or hand-over row, and no driver', async () => {
    const p = await opened({ controlUrl: false });
    assert.equal(p.panel.root.querySelector('.be-companion-drive'), null);
    assert.equal(p.c.driver, null);
    p.c.shutDown();
});

test('Hand over is enabled once bridge, rules and control route are there; rules.json is fetched', async () => {
    const p = await opened();
    await waitFor(() => !p.panel.handButton.disabled, 'enabled');
    p.c.shutDown();
});

test('Hand over stays disabled without the bridge, then enables when it loads', async () => {
    const p = await opened({ bridge: false });
    assert.equal(p.panel.handButton.disabled, true);
    p.win.__test = p.testBridge;
    p.c.refresh();
    assert.equal(p.panel.handButton.disabled, false);
    p.c.shutDown();
});

test('Hand over stays disabled without rules.json', async () => {
    const p = await opened({ rules: null });
    assert.equal(p.panel.handButton.disabled, true);
    p.c.shutDown();
});

test('Hand over is disabled for a minigame, a blocking UI, a popup and an iframe, not for the drawer itself', async () => {
    const p = await opened();
    const check = (expected) => { p.c.refresh(); assert.equal(p.panel.handButton.disabled, expected, note(p)); };
    p.win.MinigameFramework = { currentMinigame: {} };
    check(true);
    assert.equal(note(p), 'Close the open screen first.');
    p.win.MinigameFramework = null;
    p.game.ui = { blocking: true, classes: 'some-modal' };
    check(true);
    p.game.ui = { blocking: true, classes: 'be-companion-chat' };
    check(false);
    p.game.ui = null;
    const popup = p.doc.createElement('div');
    popup.id = 'laptop-popup';
    popup.style.display = 'flex';
    p.doc.body.append(popup);
    check(true);
    popup.remove();
    const frame = p.doc.createElement('iframe');
    frame.getBoundingClientRect = () => ({ width: 800, height: 600 });
    p.doc.body.append(frame);
    check(true);
    frame.remove();
    check(false);
    p.c.shutDown();
});

test('another window holds: badge from the outbox headers, no Hand over, Take back posts other-tab at once', async () => {
    const p = await opened();
    p.server.holder = 'guide';
    p.server.epoch = 5;
    p.c.poller.poke();
    await waitFor(() => badge(p.panel) === BADGES.elsewhere, 'elsewhere badge');
    assert.equal(p.panel.handButton.closest('.be-companion-handover').hidden, true);
    assert.equal(p.panel.takeButton.hidden, false);
    p.panel.takeButton.click();
    assert.equal(badge(p.panel), BADGES.you, 'before the server answers');
    await waitFor(() => p.server.control.length === 1, 'post');
    assert.deepEqual([p.server.control[0].action, p.server.control[0].why], ['take_back', 'other-tab']);
    assert.equal(p.game.steps.length, 0);
    p.c.shutDown();
});

test('a run: cmd goes to the driver, items say driver guide, Take back holds at once, Hand over waits for the step', async () => {
    const p = await opened();
    p.panel.handButton.click();
    await waitFor(() => p.server.holder === 'guide' && !p.game.held, 'run start');
    assert.equal(badge(p.panel), 'Waiting for the guide');
    assert.match(p.panel.button.getAttribute('aria-label'), /Waiting for the guide/);
    p.server.lines.push(p.cmd(1));
    p.c.poller.poke();
    await waitFor(() => p.game.steps.length === 1, 'step');
    assert.equal(badge(p.panel), BADGES.here);
    await waitFor(() => p.server.statusUrls.some(u => u.includes('?tab=' + p.c.tab)), 'heartbeat');
    p.panel.open();
    p.panel.setMode('feedback');
    p.panel.field.value = 'slow walk';
    await p.panel.submit();
    assert.deepEqual([p.server.feedback[0].driver, p.server.feedback[0].step], ['guide', 'moveToNear']);

    p.server.takeBackFails = true;
    p.panel.takeButton.click();
    assert.equal(p.game.held, true, 'held before the server answers');
    assert.equal(badge(p.panel), BADGES.you);
    assert.ok(chat(p).some(t => t.includes('You took over (button).')));
    assert.equal(p.panel.handButton.disabled, true, 'post unsent and step unsettled');
    p.server.takeBackFails = false;
    await waitFor(() => p.server.holder === 'owner' && p.server.control.length >= 3, 'retried post');
    await sleep(20);
    p.c.refresh();
    assert.equal(p.panel.handButton.disabled, true, 'step still unsettled');
    assert.equal(note(p), 'Finishing the last step.');
    p.game.resolve({ ok: false, reason: 'taken-back' });
    await waitFor(() => !p.panel.handButton.disabled, 'enabled');
    p.c.shutDown();
});

test('a stop from outside says so in the chat, and shutDown takes a live run back', async () => {
    const p = await opened();
    p.panel.handButton.click();
    await waitFor(() => !p.game.held && p.server.holder === 'guide', 'run start');
    p.server.holder = 'owner';
    p.server.epoch++;
    p.c.poller.poke();
    await waitFor(() => p.game.held, 'held');
    assert.ok(chat(p).some(t => t.includes('The guide has stopped; you are playing.')));
    assert.equal(badge(p.panel), BADGES.you);
    await waitFor(() => !p.panel.handButton.disabled, 'enabled');
    p.panel.handButton.click();
    await waitFor(() => !p.game.held, 'second run');
    p.c.shutDown();
    assert.equal(p.game.held, true);
});

test('a refused folder on first status shows the refused state', async () => {
    const p = page({ refused: true });
    await waitFor(() => p.panel.status.textContent.includes('refused'), 'refused');
    p.c.shutDown();
});

test('a phone: a hand-over that fails unfolds the drawer again', async () => {
    const p = await opened();
    p.win.matchMedia = () => ({ matches: true });
    await waitFor(() => !p.panel.handButton.disabled, 'enabled');
    p.server.failHandOver = true;
    p.panel.handButton.click();
    assert.ok(p.panel.root.classList.contains('be-companion--strip'), 'folded while the reply is out');
    await waitFor(() => !p.panel.root.classList.contains('be-companion--strip'), 'unfolded');
    assert.match(p.panel.root.querySelector('.be-companion-result').textContent, /Too many/);
    p.c.shutDown();
});

test('pagehide hands a live run back at once with keepalive; a cached page gets a new driver', async () => {
    const p = await opened();
    p.panel.handButton.click();
    await waitFor(() => !p.game.held && p.server.holder === 'guide', 'run start');
    const first = p.c.driver;
    p.win.dispatchEvent(new p.win.Event('pagehide'));
    assert.equal(p.game.held, true);
    await waitFor(() => p.server.holder === 'owner', 'take_back');
    assert.equal(p.server.control.at(-1).action, 'take_back');
    assert.equal(p.server.control.at(-1).why, 'pagehide');
    const show = new p.win.Event('pageshow');
    Object.defineProperty(show, 'persisted', { value: true });
    p.win.dispatchEvent(show);
    assert.notEqual(p.c.driver, first);
    await waitFor(() => { p.c.refresh(); return !p.panel.handButton.disabled; }, 'enabled again');
    p.c.shutDown();
});

test('only take_back posts ask to outlive the page', async () => {
    const { t, calls } = transportWith(() => reply(200, { ok: true, holder: 'owner', epoch: 1 }));
    await t.sendControl('take_back', {});
    await t.sendControl('hand_over', {});
    assert.deepEqual(calls.map(c => c.opts.keepalive), [true, false]);
});

test('making a new driver destroys the old one, so listeners never double up', async () => {
    const p = await opened();
    const counts = new Map();
    const add = p.win.addEventListener.bind(p.win);
    const remove = p.win.removeEventListener.bind(p.win);
    p.win.addEventListener = (t, ...a) => { counts.set(t, (counts.get(t) || 0) + 1); add(t, ...a); };
    p.win.removeEventListener = (t, ...a) => { counts.set(t, (counts.get(t) || 0) - 1); remove(t, ...a); };
    p.panel.handButton.click();
    await waitFor(() => !p.game.held && p.server.holder === 'guide', 'run start');
    const first = p.c.driver;
    // A cached page shown with no pagehide first: the live driver is still there
    const show = new p.win.Event('pageshow');
    Object.defineProperty(show, 'persisted', { value: true });
    p.win.dispatchEvent(show);
    assert.notEqual(p.c.driver, first);
    assert.equal(p.game.held, true, 'the old run was ended');
    for (const t of ['keydown', 'pointerdown', 'touchstart']) assert.equal(counts.get(t) || 0, 0, t);
    p.c.shutDown();
});

test('the hint says what Enter does in each mode', () => {
    const { panel } = panelSetup();
    const hint = () => panel.root.querySelector('.be-companion-hint').textContent;
    assert.match(hint(), /^Enter asks\./);
    panel.setMode('feedback');
    assert.match(hint(), /^Enter saves\./);
    panel.setMode('ask');
    assert.match(hint(), /^Enter asks\./);
});
