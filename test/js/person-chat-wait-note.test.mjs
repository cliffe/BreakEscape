// The note a hand-in shows while its answer is out. While the hand-in's own box is open the game is waiting
// for the player, so the note must not be up, nor count that time.
// The method is lifted out of the source and run on a stub, on a mocked clock.
// Run with: node test/js/person-chat-wait-note.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '../../public/break_escape/js/minigames/person-chat/person-chat-minigame.js'), 'utf8');
const body = src.match(/\n    _waitNote\(([^)]*)\) \{\n([\s\S]*?)\n    \}\n/);
const waitNote = new Function('QUEST_WAIT_NOTE', `return function (${body[1]}) {\n${body[2]}\n};`)({ first: 'waiting', later: 'still no answer' });

let box = false;
globalThis.window = { gameConfirmOpen: () => box };

/** A chat on a mocked clock. `shown()` is the note's text, or null when there is none. */
function chat(t) {
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    t.after(() => mock.timers.reset());
    box = false;
    const kids = [];
    globalThis.document = { createElement: () => ({ setAttribute() {}, remove() { kids.splice(kids.indexOf(this), 1); } }) };
    const c = { ui: { elements: { dialogueBox: { appendChild: (el) => kids.push(el) } } }, _cleanedUp: false };
    let settle;
    const answer = new Promise((r) => { settle = r; });
    const run = (o) => waitNote.call(c, answer, o);
    const pass = (ms) => { for (let left = ms; left > 0; left -= 50) mock.timers.tick(50); };
    return { c, run, settle, pass, shown: () => { assert.ok(kids.length <= 1, 'one note at most'); return kids[0]?.textContent ?? null; } };
}

test('with no box: nothing at first, then waiting, then still no answer, gone once it settles', async (t) => {
    const { run, settle, pass, shown } = chat(t);
    const p = run();
    pass(1500);
    assert.equal(shown(), null);
    pass(1000);
    assert.equal(shown(), 'waiting');
    pass(18000);
    assert.equal(shown(), 'still no answer');
    settle();
    await p;
    assert.equal(shown(), null);
});

test('a box that opens just after the note starts: no note however long the player takes', (t) => {
    const { run, pass, shown } = chat(t);
    run();
    pass(100);
    box = true;
    for (let i = 0; i < 12; i++) { pass(5000); assert.equal(shown(), null, `after ${(i + 1) * 5} s with the box open`); }
});

test('the count starts again when the box closes', (t) => {
    const { run, pass, shown } = chat(t);
    run();
    pass(100);
    box = true;
    pass(60000);
    box = false;
    pass(1500);
    assert.equal(shown(), null);
    pass(1000);
    assert.equal(shown(), 'waiting');
    pass(10000);
    assert.equal(shown(), 'waiting', 'the time with the box open does not count');
    pass(10000);
    assert.equal(shown(), 'still no answer');
});

test('a note already up goes when the box opens', (t) => {
    const { run, pass, shown } = chat(t);
    run();
    pass(3000);
    assert.equal(shown(), 'waiting');
    box = true;
    pass(300);
    assert.equal(shown(), null);
});

test('at a reopen the note comes almost at once', (t) => {
    const { run, pass, shown } = chat(t);
    run({ firstMs: 200 });
    pass(450);
    assert.equal(shown(), 'waiting');
});

test('closing the chat clears the note and stops the count', (t) => {
    const { c, run, pass, shown } = chat(t);
    run();
    pass(3000);
    for (const clear of [...c._waitNoteClears]) clear();
    pass(30000);
    assert.equal(shown(), null);
    assert.equal(c._waitNoteClears.size, 0);
});
