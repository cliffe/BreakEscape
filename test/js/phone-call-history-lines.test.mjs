// A voiced call keeps all its lines in the call view (earlier ones dimmed, thread scrolls), and the
// thread history written by a call holds the greeting once (the home knot's preloaded copy is not
// recorded again). A text thread (non-call) is unchanged.
// Run with: node test/js/phone-call-history-lines.test.mjs

import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js/minigames/phone-chat');
const dir = mkdtempSync(join(tmpdir(), 'phone-call-history-lines-'));
for (const f of ['phone-chat-history', 'phone-chat-speaker']) {
    writeFileSync(join(dir, `${f}.js`), readFileSync(join(js, `${f}.js`), 'utf8'));
}
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
const PhoneChatHistory = (await import(pathToFileURL(join(dir, 'phone-chat-history.js')).href)).default;

const GREETING = 'IT desk. How can I help?';

/** A history over a fake manager: rows pushed by addMessage like the real one. */
function make(rows = []) {
    const store = rows.map(r => ({ ...r }));
    const mgr = {
        getConversationHistory: () => store,
        addMessage: (id, type, text, meta = {}) => { store.push({ type, text, ...meta }); },
    };
    return { h: new PhoneChatHistory('it_desk', mgr), store };
}

/** What _showStoryLine does for one line: record unless a call greeting repeats a preloaded row. */
function show(h, isCallMode, type, text) {
    if (!(isCallMode && h.claimPreloadedRepeat(type, text))) h.addMessage(type, text, { read: true });
}

test('call after a preloaded home-knot greeting: the greeting is in the history once', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true, read: false }]);
    show(h, true, 'npc', GREETING);                 // the call's own opening, same words
    show(h, true, 'player', 'I need an account reset.');
    show(h, true, 'npc', 'Fill in the form.');
    assert.deepEqual(store.map(r => r.text), [GREETING, 'I need an account reset.', 'Fill in the form.']);
    assert.equal(store[0].read, true, 'the kept copy counts as heard');
});

test('call with no preloaded copy: the greeting is the only copy and is written', () => {
    const { h, store } = make();
    show(h, true, 'npc', GREETING);
    assert.deepEqual(store.map(r => r.text), [GREETING]);
});

test('a later repeat of the same words in the call is written (only a preloaded row is claimed, once)', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true }]);
    show(h, true, 'npc', GREETING);
    show(h, true, 'player', 'Hang up.');
    show(h, true, 'npc', GREETING);                 // after a reply: a genuine second line
    assert.equal(store.filter(r => r.text === GREETING).length, 2);
});

test('a two-line preloaded opening is matched line by line', () => {
    const { h, store } = make([
        { type: 'npc', text: 'Line A', preloaded: true },
        { type: 'npc', text: 'Line B', preloaded: true },
    ]);
    show(h, true, 'npc', 'Line A');
    show(h, true, 'npc', 'Line B');
    assert.deepEqual(store.map(r => r.text), ['Line A', 'Line B']);
});

test('a text thread (not a call) records every line as before', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING, preloaded: true }]);
    show(h, false, 'npc', GREETING);
    assert.equal(store.length, 2);
});

test('a row that is not preloaded is never claimed; player lines never match', () => {
    const { h, store } = make([{ type: 'npc', text: GREETING }, { type: 'player', text: 'Hi', preloaded: true }]);
    assert.equal(h.claimPreloadedRepeat('npc', GREETING), false);
    assert.equal(h.claimPreloadedRepeat('player', 'Hi'), false);
    assert.equal(store.length, 2);
});

// ---- the call view keeps the lines (CSS) ----
const css = readFileSync(join(root, 'public/break_escape/css/phone-chat-minigame.css'), 'utf8');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim().replace(/^\/\*[\s\S]*?\*\/\s*/, ''), body: m[2] }));

test('no call rule hides an earlier subtitle; they are dimmed instead', () => {
    const older = rules.filter(r => /\.call-subtitle:has\(~ \.call-subtitle\)/.test(r.sel));
    assert.ok(older.length >= 3, 'compact, choices and base rules exist');
    for (const r of older) {
        assert.doesNotMatch(r.body, /display:\s*none/, r.sel);
        assert.match(r.body, /opacity:\s*0\.65/, r.sel);
    }
});

test('the call thread scrolls and bottom-aligns a short call; pixel-art look kept', () => {
    const base = rules.find(r => r.sel === '.phone-call-mode .messages-container' && /max-height:\s*190px/.test(r.body));
    assert.ok(base);
    assert.match(base.body, /overflow-y:\s*auto/);
    assert.ok(rules.some(r => r.sel === '.phone-call-mode .messages-container > :first-child' && /margin-top:\s*auto/.test(r.body)));
    assert.ok(rules.some(r => r.sel === '.phone-call-mode .messages-container > .call-subtitle' && /display:\s*block/.test(r.body)));
    for (const r of rules.filter(x => /messages-container > (\.call-subtitle|:first-child)/.test(x.sel))) {
        assert.doesNotMatch(r.body, /border-radius|blur|gradient|font-family:\s*(sans|system)/i, r.sel);
    }
});
