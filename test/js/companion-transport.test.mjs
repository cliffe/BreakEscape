// Play companion slice 1: companion/transport.js and the index.js wiring, against a fake fetch
// that follows tmp/handover/companion/S1_CONTRACT.md. The POST carries the CSRF token, kind,
// text, context and picture; caps are kept; a 404 means "off" and removes the panel; an error
// reply is shown as a plain message.
// Run with: node test/js/companion-transport.test.mjs   (or bin/test-js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createTransport, feedbackBody, errorMessage, BODY_MAX, CONTEXT_MAX } from '../../public/break_escape/js/companion/transport.js';
import { dataUrlBytes, takePicture } from '../../public/break_escape/js/companion/picture.js';
import { NpcWorldBubbles } from '../../public/break_escape/js/systems/npc-world-bubbles.js';
import { startCompanion } from '../../public/break_escape/js/companion/index.js';

const FEEDBACK = '/break_escape/games/42/companion/feedback';
const STATUS = '/break_escape/games/42/companion/status';

function fakeFetch(routes) {
    const calls = [];
    const fn = async (url, opts = {}) => {
        calls.push({ url, opts });
        const r = routes[url] ? routes[url](opts) : { status: 404 };
        return {
            status: r.status,
            ok: r.status >= 200 && r.status < 300,
            json: async () => { if (r.body === undefined) throw new Error('no body'); return r.body; }
        };
    };
    fn.calls = calls;
    return fn;
}

function page() {
    const dom = new JSDOM(`<!doctype html><head><meta name="csrf-token" content="tok-abc"></head><body>
      <script id="be-companion-script" data-feedback-url="${FEEDBACK}" data-status-url="${STATUS}" data-css-url="/break_escape/css/companion.css"></script></body>`);
    return dom.window;
}

test('POST: JSON body, CSRF header, same-origin credentials; 201 gives n and seq', async () => {
    const win = page();
    const f = fakeFetch({ [FEEDBACK]: () => ({ status: 201, body: { ok: true, n: 3, seq: 9 } }) });
    const t = createTransport({ feedbackUrl: FEEDBACK, statusUrl: STATUS, fetchImpl: f, doc: win.document });
    const r = await t.sendFeedback({ kind: 'bug', text: '  door text odd  ', context: { room: 'reception' }, picture: 'data:image/png;base64,AAAA' });
    assert.deepEqual(r, { ok: true, n: 3, seq: 9 });
    const { url, opts } = f.calls[0];
    assert.equal(url, FEEDBACK);
    assert.equal(opts.method, 'POST');
    assert.equal(opts.credentials, 'same-origin');
    assert.equal(opts.headers['X-CSRF-Token'], 'tok-abc');
    assert.equal(opts.headers['Content-Type'], 'application/x-be-companion');
    assert.equal(typeof opts.body, 'string', 'a string body, so Content-Length is set');
    assert.deepEqual(JSON.parse(opts.body), { kind: 'bug', text: 'door text odd', context: { room: 'reception' }, picture: 'data:image/png;base64,AAAA' });
});

test('unknown kinds are sent as null; text is cut to 2,000', () => {
    const b = JSON.parse(feedbackBody({ kind: 'cmd', text: 'x'.repeat(2500) }));
    assert.equal(b.kind, null);
    assert.equal(b.text.length, 2000);
});

test('an oversize picture is dropped, not sent; the body stays under 2 MB', () => {
    const pic = 'data:image/png;base64,' + 'A'.repeat(BODY_MAX);
    const body = feedbackBody({ text: 'hi', picture: pic });
    assert.ok(body.length < BODY_MAX);
    assert.equal(JSON.parse(body).picture_dropped, true);
    assert.equal('picture' in JSON.parse(body), false);
});

test('an oversize context is trimmed under the 64 KB cap', () => {
    const ctx = { room: 'r', events: Array.from({ length: 5000 }, (_, i) => ({ event: 'room_entered', roomId: 'room' + i })) };
    const body = JSON.parse(feedbackBody({ text: 'hi', context: ctx }));
    assert.ok(JSON.stringify(body.context).length < CONTEXT_MAX);
    assert.equal(body.context.room, 'r');
});

test('404 means off: later calls do not hit the server', async () => {
    const win = page();
    const f = fakeFetch({});
    const t = createTransport({ feedbackUrl: FEEDBACK, statusUrl: STATUS, fetchImpl: f, doc: win.document });
    assert.equal((await t.sendFeedback({ text: 'x' })).status, 404);
    assert.equal(t.off, true);
    await t.sendFeedback({ text: 'y' });
    assert.equal(await t.status(), null);
    assert.equal(f.calls.length, 1);
});

test('error replies become plain messages', async () => {
    const win = page();
    const f = fakeFetch({ [FEEDBACK]: () => ({ status: 429, body: { ok: false, error: 'rate' } }) });
    const t = createTransport({ feedbackUrl: FEEDBACK, statusUrl: STATUS, fetchImpl: f, doc: win.document });
    const r = await t.sendFeedback({ text: 'x' });
    assert.deepEqual(r, { ok: false, status: 429, error: 'rate' });
    assert.match(errorMessage(r), /Too many/);
    assert.match(errorMessage({ status: 422 }), /Not saved \(422\)/);
    const net = createTransport({ feedbackUrl: FEEDBACK, statusUrl: STATUS, fetchImpl: async () => { throw new Error('down'); }, doc: win.document });
    assert.equal((await net.sendFeedback({ text: 'x' })).error, 'network');
});

test('picture: PNG under the cap, JPEG when PNG is too big, null when no renderer or both too big', async () => {
    const small = 'data:image/png;base64,' + 'A'.repeat(100);
    const bigPng = 'data:image/png;base64,' + 'A'.repeat(400);
    const jpg = 'data:image/jpeg;base64,' + 'A'.repeat(40);
    const renderer = (png) => ({ snapshot: (cb, type) => cb({ src: type === 'image/png' ? png : jpg }) });
    assert.equal(await takePicture({ game: { renderer: renderer(small) } }, { maxBytes: 200 }), small);
    assert.equal(await takePicture({ game: { renderer: renderer(bigPng) } }, { maxBytes: 200 }), jpg);
    assert.equal(await takePicture({ game: { renderer: renderer(bigPng) } }, { maxBytes: 10 }), null);
    assert.equal(await takePicture({}), null);
    assert.equal(await takePicture({ game: { renderer: { snapshot() {} } } }, { timeoutMs: 10 }), null, 'a snapshot that never calls back times out');
    assert.equal(dataUrlBytes('data:image/png;base64,AAAA'), 3);
});

test('picture: speech bubbles are hidden for the frame and always put back', async () => {
    const boxes = [true, false].map(v => ({ visible: v, scene: {}, active: true, setVisible(x) { this.visible = x; return this; } }));
    const layer = new NpcWorldBubbles({ fontsReady: true });
    boxes.forEach((box, i) => layer.bubbles.set('npc' + i, { box }));
    // A frame runs the layer's pass (which shows the speaker again) just before the pixels are read
    layer._pass = () => boxes[0].setVisible(true);
    const seen = [];
    const frame = (finish) => ({ snapshot: (cb) => queueMicrotask(() => { layer.update(); seen.push(boxes.map(b => b.visible)); finish(cb); }) });
    const take = (renderer, opts) => takePicture({ game: { renderer }, npcWorldBubbles: layer }, opts);
    const png = 'data:image/png;base64,AAAA';

    assert.equal(await take(frame(cb => cb({ src: png }))), png);
    assert.deepEqual(seen, [[false, false]]);
    assert.deepEqual(boxes.map(b => b.visible), [true, false]);

    assert.equal(await take({ snapshot() { throw new Error('lost context'); } }), null);
    assert.deepEqual(boxes.map(b => b.visible), [true, false], 'restored after a failed snapshot');

    assert.equal(await take({ snapshot() {} }, { timeoutMs: 10 }), null);
    assert.deepEqual(boxes.map(b => b.visible), [true, false], 'restored after a snapshot that never calls back');

    let taken = 0;
    const renderer = { snapshot: (cb) => { taken++; cb({ src: png }); } };
    assert.equal(await takePicture({ game: { renderer }, npcWorldBubbles: {} }), null, 'bubbles that cannot be hidden');
    assert.equal(taken, 0);
});

test('index: open, type, Enter posts the item with context and picture and shows "Saved #n"', async () => {
    const win = page();
    const doc = win.document;
    win.__test = {
        getState: () => ({ room: 'reception', player: { x: 1, y: 2, direction: 'down' }, activeMinigame: null, nearby: [], objectives: { aims: [] } }),
        peekLog: () => []
    };
    win.game = { renderer: { snapshot: (cb) => cb({ src: 'data:image/png;base64,iVBORw0KGgo=' }) } };
    const f = fakeFetch({
        [STATUS]: () => ({ status: 200, body: { listening: false, epoch: 0, last_seq: 0 } }),
        [FEEDBACK]: () => ({ status: 201, body: { ok: true, n: 3, seq: 4 } })
    });
    const c = startCompanion({ doc, win, fetchImpl: f });
    await new Promise(r => setTimeout(r, 0));
    assert.equal(doc.getElementById('be-companion-css').getAttribute('href'), '/break_escape/css/companion.css');
    assert.equal(c.panel.status.textContent, 'No guide listening: feedback still saves.');
    assert.equal(startCompanion({ doc, win, fetchImpl: f }), null, 'starts once');

    doc.body.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'F8', bubbles: true }));
    c.panel.field.value = 'this door message makes no sense';
    c.panel.field.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0));
    const post = f.calls.find(x => x.url === FEEDBACK);
    const body = JSON.parse(post.opts.body);
    assert.equal(body.text, 'this door message makes no sense');
    assert.equal(body.context.room, 'reception');
    assert.equal(body.context.driver, 'owner');
    assert.equal(body.picture, 'data:image/png;base64,iVBORw0KGgo=');
    assert.equal(c.panel.root.querySelector('.be-companion-result').textContent, 'Saved #3');
    c.shutDown();
});

test('index: a 404 from status (companion off) removes the button, drawer and stylesheet', async () => {
    const win = page();
    const doc = win.document;
    const f = fakeFetch({});
    startCompanion({ doc, win, fetchImpl: f });
    assert.ok(doc.getElementById('be-companion-button'));
    await new Promise(r => setTimeout(r, 0));
    await new Promise(r => setTimeout(r, 0));
    assert.equal(doc.getElementById('be-companion-button'), null);
    assert.equal(doc.getElementById('be-companion-panel'), null);
    assert.equal(doc.getElementById('be-companion-css'), null);
    assert.equal(win.__beCompanion, null);
});

async function saveTyped(reply, typed = 'keep me') {
    const win = page();
    const doc = win.document;
    const f = fakeFetch({
        [STATUS]: () => ({ status: 200, body: { listening: false, epoch: 0, last_seq: 0 } }),
        [FEEDBACK]: () => reply
    });
    const c = startCompanion({ doc, win, fetchImpl: f });
    await new Promise(r => setTimeout(r, 0));
    c.panel.open();
    c.panel.field.value = typed;
    if (typed) await c.panel.submit();
    else await c.panel.submit('great');
    return { c, doc };
}

test('index: a refused folder or a server error keeps the drawer and the typed text', async () => {
    for (const [reply, shown] of [
        [{ status: 409, body: { ok: false, error: 'folder_refused' } }, 'Feedback folder was refused. Not saved.'],
        [{ status: 500 }, 'Not saved (http_500).']
    ]) {
        const { c, doc } = await saveTyped(reply);
        assert.ok(doc.getElementById('be-companion-panel'));
        assert.equal(c.panel.isOpen(), true);
        assert.equal(c.panel.field.value, 'keep me');
        assert.equal(c.panel.root.querySelector('.be-companion-result').textContent, shown);
        c.shutDown();
    }
});

test('index: a 404 on save keeps the drawer while text is typed, and removes it when none is', async () => {
    const kept = await saveTyped({ status: 404 });
    assert.ok(kept.doc.getElementById('be-companion-panel'));
    assert.equal(kept.c.panel.isOpen(), true);
    assert.equal(kept.c.panel.field.value, 'keep me');
    assert.equal(kept.c.panel.root.querySelector('.be-companion-result').textContent,
        'Companion is off for this game. Your text is still here.');
    kept.c.shutDown();

    const gone = await saveTyped({ status: 404 }, '');
    assert.equal(gone.doc.getElementById('be-companion-panel'), null);
});

test('index: a 404 from the first status check keeps the drawer while text is typed', async () => {
    const win = page();
    const doc = win.document;
    const c = startCompanion({ doc, win, fetchImpl: fakeFetch({}) });
    c.panel.open();
    c.panel.field.value = 'keep me'; // typed before the status reply lands
    await new Promise(r => setTimeout(r, 0));
    await new Promise(r => setTimeout(r, 0));
    assert.ok(doc.getElementById('be-companion-panel'));
    assert.equal(c.panel.isOpen(), true);
    assert.equal(c.panel.field.value, 'keep me');
    assert.equal(c.panel.status.textContent, errorMessage({ error: 'off' }));
    c.shutDown();
});

test('index: no script tag, nothing happens', () => {
    const dom = new JSDOM('<!doctype html><body></body>');
    assert.equal(startCompanion({ doc: dom.window.document, win: dom.window }), null);
    assert.equal(dom.window.document.getElementById('be-companion-button'), null);
});
