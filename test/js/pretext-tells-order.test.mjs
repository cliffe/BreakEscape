// ca03 C: the "+10 CALM / -30" tell bubbles keep their place in the thread. Live they sit
// between the player's line and the contact's reply; a thread redrawn from the history (after a
// look-up or a reload) used to put every tell at the bottom. Each log row now keeps `at`, the
// number of thread bubbles before it, so the redraw puts the tell back in the same gap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>');
globalThis.document = dom.window.document;
const { appendTellBubbles } = await import('../../public/break_escape/js/ui/pretext-chrome.js');

const bubble = (text) => { const d = document.createElement('div'); d.className = 'message-bubble'; d.textContent = text; return d; };
const order = (c) => Array.from(c.children).map((n) => (n.classList.contains('pretext-tell') ? `T:${n.textContent}` : n.textContent));

test('live: each tell is stamped with the bubbles before it and sits in order', () => {
    const c = document.createElement('div');
    const rows = [{}, {}];
    c.append(bubble('npc hello'), bubble('you 1'));
    appendTellBubbles(c, ['+10 calm'], rows);
    c.append(bubble('npc reply 1'), bubble('you 2'));
    const stamped = appendTellBubbles(c, ['+10 calm', '-30 pushy'], rows);
    c.append(bubble('npc reply 2'));
    assert.equal(stamped, true);
    assert.deepEqual(rows.map((r) => r.at), [2, 4]);
    assert.deepEqual(order(c), ['npc hello', 'you 1', 'T:+10 calm', 'npc reply 1', 'you 2', 'T:-30 pushy', 'npc reply 2']);
});

test('redraw from history puts the tells back in the same gaps, authored order, none at the bottom', () => {
    const rows = [{ at: 2 }, { at: 4 }];
    const c = document.createElement('div');
    for (const t of ['npc hello', 'you 1', 'npc reply 1', 'you 2', 'npc reply 2']) c.append(bubble(t));
    const stamped = appendTellBubbles(c, ['+10 calm', '-30 pushy'], rows);
    assert.equal(stamped, false, 'nothing new to save');
    assert.deepEqual(order(c), ['npc hello', 'you 1', 'T:+10 calm', 'npc reply 1', 'you 2', 'T:-30 pushy', 'npc reply 2']);
    assert.deepEqual(rows.map((r) => r.at), [2, 4], 'saved rows are not changed');
});

test('two tells in one gap keep their order; an older save with no `at` appends as before', () => {
    const c = document.createElement('div');
    for (const t of ['a', 'b']) c.append(bubble(t));
    appendTellBubbles(c, ['t1', 't2'], [{ at: 1 }, { at: 1 }]);
    assert.deepEqual(order(c), ['a', 'T:t1', 'T:t2', 'b']);
    const d = document.createElement('div');
    d.append(bubble('a'), bubble('b'));
    appendTellBubbles(d, ['t1'], [{}]);
    assert.deepEqual(order(d), ['a', 'b', 'T:t1']);
    const e = document.createElement('div');
    e.append(bubble('a'));
    assert.equal(appendTellBubbles(e, ['t1']), false, 'no rows passed: the old call shape still works');
    assert.deepEqual(order(e), ['a', 'T:t1']);
});

// Save path: `at` rides inside the one per-call state key (a key-level delta in state-sync), the log
// stays capped, and a redraw that finds every row stamped asks for no second save.
test('save path: `at` round-trips through the session snapshot and the log stays capped at 40', async () => {
    globalThis.window = { gameState: { globalVariables: {} }, stateSync: { sync() { syncs += 1; } } };
    let syncs = 0;
    const { PretextSession, persistSession, loadSession } = await import('../../public/break_escape/js/minigames/person-chat/person-chat-pretext.js');
    const s = new PretextSession({ callId: 'c1', character: 'x', npcId: 'n', channel: 'person' });
    for (let i = 0; i < 60; i++) s.addLog({ turn: i + 1, kind: 'say', id: `u${i}`, entries: [], band: 1, at: i });
    persistSession(s);
    const keys = Object.keys(window.gameState.globalVariables);
    assert.equal(keys.length, 1, 'one state key, not one per row');
    assert.equal(syncs, 1);
    const back = loadSession('c1');
    assert.equal(back.log.length, 40, 'log capped');
    assert.ok(back.log.every((r) => Number.isInteger(r.at)), 'every kept row still has its integer at');
    const c = document.createElement('div');
    for (let i = 0; i < 3; i++) c.append(bubble(`b${i}`));
    assert.equal(appendTellBubbles(c, ['t'], [{ at: 1 }]), false, 'already stamped: no extra save asked for');
    delete globalThis.window;
});
