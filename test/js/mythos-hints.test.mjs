// systems/mythos-hints.js (Mythos hints at locks): the free quote, the one question, the charge only
// when the server says `charged`, too few tokens, a failed request, a double press, leaving the room,
// the Notebook entry replaced on asking again, hostile text kept as text, and a mission without the
// assistant sending nothing (mythos-run.js mythosHint). Also the "?" help sentence.
// Run with: node test/js/mythos-hints.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { imp } from './support/network-view-harness.mjs';

const H = await imp('systems/mythos-hints.js');
const M = await imp('minigames/network-view/mythos.js');
const W = await imp('minigames/network-view/hail-runner.js');
const R = await imp('systems/mythos-run.js');
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
await import(pathToFileURL(join(js, 'minigames/notes/notes-minigame.js')).href);
const { renderNoteMarkdown } = await import(pathToFileURL(join(js, 'utils/note-markdown.js')).href);
const realAddNote = window.addNote;

const settings = M.assistantSettings({ name: 'Mythos', tokens: 3200, tokensGlobal: 'mythos_tokens' });
const LINE = 'Looked up this lock: five pins, no frills. A lock pick set opens it.';
const FREE = "Looked up this lock: the pick set you're carrying opens it.";

/** A page: the wallet at `tokens`, a server answering `quote` then `buy`, the game's yes/no answering `yes`. */
function page({ tokens = 2400, quote = { success: true, cost: 100, bought: false }, buy = { success: true, line: LINE, charged: true }, yes = true, confirm = true } = {}) {
    const s = { sent: [], alerts: [], asked: [], notesAdded: [] };
    window.gameState = { globalVariables: { mythos_tokens: tokens }, notes: [] };
    window.addNote = realAddNote;
    window.gameAlert = (text, type, title, ms, opts) => s.alerts.push({ text, type, title, opts });
    window.healthUI = { blinkTokens: () => { s.blinked = (s.blinked || 0) + 1; } };
    if (confirm) window.gameConfirm = async (text, y, n, opts) => { s.asked.push({ text, y, n, opts }); return typeof yes === 'function' ? yes() : yes; };
    else delete window.gameConfirm;
    const client = {
        async mythosHint(kind, id, { buy: b }) {
            s.sent.push({ kind, id, buy: b });
            const a = b ? buy : quote;
            if (a instanceof Error) throw a;
            return typeof a === 'function' ? a() : a;
        }
    };
    const left = () => W.assistantWallet(settings).left();
    const ask = (o = {}) => H.askHint({ settings, kind: 'object', id: 'safe1', thing: 'the safe', w: window, client, now: () => '14:05', ...o });
    return { s, client, left, ask };
}

test('a paid hint: quote, one question with the 300 ms arm, buy, charge 100, line shown and filed', async () => {
    const p = page();
    const out = await p.ask();
    assert.deepEqual(out, { status: 'bought', charged: true });
    assert.deepEqual(p.s.sent, [{ kind: 'object', id: 'safe1', buy: false }, { kind: 'object', id: 'safe1', buy: true }]);
    assert.equal(p.s.asked.length, 1);
    assert.equal(p.s.asked[0].text, 'Ask Mythos about the safe? 100 tokens, 2,400 left.');
    assert.deepEqual([p.s.asked[0].y, p.s.asked[0].n, p.s.asked[0].opts.armMs], ['Ask', 'Not now', 300]);
    assert.equal(p.left(), 2300);
    assert.equal(p.s.alerts.at(-1).text, LINE);
    const notes = window.gameState.notes;
    assert.equal(notes.length, 1);
    assert.equal(notes[0].key, 'mythos-hint:object:safe1');
    assert.match(notes[0].text, /^When I looked \(14:05\), Mythos said: Looked up this lock/);
});

test('charged false (bought before, or a free answer on buy): nothing taken, says nothing was spent', async () => {
    const p = page({ buy: { success: true, line: LINE, charged: false } });
    await p.ask();
    assert.equal(p.left(), 2400);
    assert.equal(p.s.alerts.at(-1).text, `${LINE} Nothing spent.`);
});

test('a free answer skips the question and the buy, says nothing was spent, once', async () => {
    const p = page({ quote: { success: true, cost: 0, bought: false, line: FREE } });
    assert.equal((await p.ask()).status, 'free');
    assert.equal(p.s.asked.length, 0);
    assert.equal(p.s.sent.length, 1);
    assert.equal(p.left(), 2400);
    assert.equal(p.s.alerts.at(-1).text, `${FREE} Nothing spent.`, 'said by the page');
    assert.ok(!window.gameState.notes.at(-1).text.includes('Nothing spent'), 'and left out of the saved note');
    const nothing = page({ quote: { success: true, cost: 0, bought: false, line: 'Nothing useful to add about this one.' } });
    await nothing.ask();
    assert.equal(nothing.s.alerts.at(-1).text, 'Nothing useful to add about this one. Nothing spent.');
});

test('a hint already bought is a free quote with its line: no question, no charge', async () => {
    const p = page({ quote: { success: true, cost: 0, bought: true, line: LINE } });
    await p.ask();
    assert.equal(p.s.asked.length + p.left() - 2400, 0);
});

test('too few tokens: said plainly with the price, nothing asked, bought or charged', async () => {
    const p = page({ tokens: 60 });
    assert.equal((await p.ask()).status, 'few');
    assert.equal(p.s.asked.length, 0);
    assert.deepEqual(p.s.sent.map(x => x.buy), [false]);
    assert.equal(p.left(), 60);
    assert.equal(p.s.alerts.at(-1).text, 'Not enough Mythos tokens for a hint: 60 left, 100 needed. Nothing spent.');
    assert.equal(p.s.blinked, 1);
});

test('a failed request or offline: one plain line, nothing charged, and it can be asked again', async () => {
    const fail = page({ quote: new Error('API Error: 500') });
    assert.equal((await fail.ask()).status, 'failed');
    assert.equal(fail.s.alerts.length, 1);
    assert.equal(fail.s.alerts[0].text, "Mythos couldn't get an answer just now. Nothing spent. Try again.");
    const buyFails = page({ buy: new Error('network') });
    assert.equal((await buyFails.ask()).status, 'failed');
    assert.equal(buyFails.left(), 2400);
    assert.equal(window.gameState.notes.length, 0);
    assert.equal((await buyFails.ask({})).status, 'failed', 'not stuck busy: asked again');
    const off = page();
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    try {
        assert.equal((await off.ask()).status, 'failed');
        assert.equal(off.s.sent.length, 0);
    } finally { Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true }); }
    const refused = page({ quote: { success: false } });
    assert.equal((await refused.ask()).status, 'failed');
});

test('a second press while one is under way does nothing', async () => {
    let release;
    const p = page({ quote: () => new Promise(r => { release = () => r({ success: true, cost: 100, bought: false }); }) });
    const first = p.ask();
    await new Promise(r => setTimeout(r, 0));
    assert.equal(H.hintBusy(), true);
    assert.deepEqual(await p.ask(), { status: 'busy' });
    release();
    await first;
    assert.equal(p.s.asked.length, 1);
    assert.equal(p.s.sent.filter(x => x.buy).length, 1);
    assert.equal(H.hintBusy(), false);
});

test('closing the question, no yes/no on the page, or leaving the room: nothing bought or charged', async () => {
    const no = page({ yes: false });
    assert.equal((await no.ask()).status, 'declined');
    const none = page({ confirm: false });
    assert.equal((await none.ask()).status, 'declined');
    let here = true;
    const walked = page({ yes: () => { here = false; return true; } });
    assert.equal((await walked.ask({ here: () => here })).status, 'left');
    for (const p of [no, none, walked]) {
        assert.equal(p.s.sent.filter(x => x.buy).length, 0);
        assert.equal(p.left(), 2400);
    }
    assert.equal(window.gameState.notes.length, 0);
});

test('asking again at the same lock replaces its Notebook entry; another lock gets its own', async () => {
    const p = page();
    await p.ask();
    window.gameState.notes[0].read = true;
    const again = page({ quote: { success: true, cost: 0, bought: true, line: 'Someone in the Canteen may help with that later.' } });
    window.gameState.notes = [{ id: 7, key: 'mythos-hint:object:safe1', title: 'Mythos on the safe', text: 'When I looked ... old', read: true }];
    await again.ask({ now: () => '09:30' });
    assert.equal(window.gameState.notes.length, 1);
    assert.equal(window.gameState.notes[0].id, 7);
    assert.equal(window.gameState.notes[0].text, 'When I looked (09:30), Mythos said: Someone in the Canteen may help with that later.');
    assert.equal(window.gameState.notes[0].read, false);
    await again.ask({ id: 'cab2', thing: 'the cabinet' });
    assert.equal(window.gameState.notes.length, 2);
});

test('the Notebook time is the game clock (currentClockText): the in-game clock when the mission has one', async () => {
    const p = page();
    window.gameClock = { configured: true, formatClock: () => '23:40' };
    try {
        await H.askHint({ settings, kind: 'object', id: 'safe1', thing: 'the safe', w: window, client: p.client });
    } finally { delete window.gameClock; }
    assert.equal(window.gameState.notes[0].text, `When I looked (23:40), Mythos said: ${LINE}`);
});

test('asking again keeps what the player added to the old entry', async () => {
    const again = page({ quote: { success: true, cost: 0, bought: true, line: 'New line.' } });
    window.gameState.notes = [{ id: 7, key: 'mythos-hint:object:safe1', title: 'Mythos on the safe', text: 'When I looked (10:00), Mythos said: Old line.\n\nObservation: try the desk', read: true }];
    await again.ask({ now: () => '11:00' });
    assert.equal(window.gameState.notes.length, 1);
    assert.equal(window.gameState.notes[0].text, 'When I looked (11:00), Mythos said: New line.\n\nObservation: try the desk');
});

test('the key survives a save and reload (pickNote): asking again after it still gives one note', async () => {
    const { pickNote } = await import(pathToFileURL(join(js, 'state-sync.js')).href);
    const p = page();
    await p.ask();
    // Out to the server and back, as a reload does
    const saved = JSON.parse(JSON.stringify(window.gameState.notes.map(pickNote)));
    assert.equal(saved[0].key, 'mythos-hint:object:safe1');
    const again = page({ quote: { success: true, cost: 0, bought: true, line: LINE } });
    window.gameState.notes = saved;
    await again.ask();
    assert.equal(window.gameState.notes.length, 1);
    assert.equal('key' in pickNote({ id: 1, title: 't', text: 'x' }), false, 'ordinary notes sync as before');
});

test('addNote without a key behaves as before: the same title and text is one note', () => {
    window.gameState = { notes: [] };
    const a = window.addNote('Memo', 'Body');
    const b = window.addNote('Memo', 'Body');
    assert.equal(a, b);
    assert.equal(window.gameState.notes.length, 1);
    assert.equal('key' in a, false);
    window.addNote('Memo', 'Other body');
    assert.equal(window.gameState.notes.length, 2);
});

test('hostile text from the server stays text: as a string in the toast, escaped in the Notebook', async () => {
    const evil = '<img src=x onerror="window.__pwned=1"><b>Maggie</b>';
    const p = page({ buy: { success: true, line: evil, charged: true } });
    await p.ask();
    assert.equal(p.s.alerts.at(-1).text, evil);
    const html = renderNoteMarkdown(window.gameState.notes[0].text);
    assert.ok(!html.includes('<img') && !html.includes('<b>'), html);
    assert.ok(html.includes('&lt;img'));
});

test('a second answer takes the first one down, and both stay in the Notebook', async () => {
    const p = page({ quote: { success: true, cost: 0, bought: false, line: FREE } });
    const order = [];
    let n = 0;
    window.gameAlert = () => { n += 1; order.push(`up ${n}`); return { n }; };
    window.removeNotification = (h) => order.push(`down ${h.n}`);
    try {
        await p.ask();
        order.length = 0; // whatever an earlier test left up
        await p.ask({ id: 'safe2', thing: 'the other safe' });
        assert.deepEqual(order, ['down 1', 'up 2']);
        assert.deepEqual(window.gameState.notes.map((x) => x.key).sort(), ['mythos-hint:object:safe1', 'mythos-hint:object:safe2']);
    } finally { delete window.removeNotification; }
});

test('a mission without the assistant never sends the request', async () => {
    const sent = [];
    window.ApiClient = { mythosHint: async (...a) => { sent.push(a); return { success: true, cost: 0, line: 'x' }; } };
    window.gameScenario = { rooms: {} };
    assert.deepEqual(await R.mythosHint({ kind: 'object', id: 'safe1', thing: 'the safe' }), { status: 'off' });
    assert.equal(sent.length, 0);
    assert.deepEqual(await H.askHint({ settings: null, kind: 'object', id: 'safe1', w: window, client: window.ApiClient }), { status: 'off' });
    assert.equal(sent.length, 0);
    // With the assistant it goes through window.ApiClient
    window.gameScenario = { networkView: { assistant: { name: 'Mythos', tokens: 3200 } } };
    window.gameAlert = () => {};
    window.gameState = { notes: [] };
    assert.equal((await R.mythosHint({ kind: 'door', id: 'archive', thing: 'this door' })).status, 'free');
    assert.deepEqual(sent, [['door', 'archive', { buy: false }]]);
    delete window.ApiClient;
    delete window.gameScenario;
});

test('the "?" help names the hint and its price in one sentence', () => {
    assert.equal(M.HINT, 100);
    assert.equal(M.MYTHOS_LINES.helpHints, 'At a locked door or object it can give one pointer for 100 tokens, and it asks first.');
    assert.ok(M.helpText({}).endsWith(M.MYTHOS_LINES.helpHints));
});
