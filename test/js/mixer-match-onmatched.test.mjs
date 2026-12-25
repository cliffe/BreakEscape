// P10b-E10: stateWrites.onMatched writes a deposit's global on its correct link only.
// Run with: node --test test/js/mixer-match-onmatched.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const src = (f) => readFileSync(join(js, f), 'utf8');
const writes = [];
globalThis.__w = writes;
// Load the board with stubbed imports (no DOM, no Phaser).
let board = src('minigames/blockchain-explorer/mixer-match-board.js')
    .replace(/import \{ writeGlobal, readGlobal \}[^\n]*\n/, 'const writeGlobal = (n, v) => globalThis.__w.push([n, v]); const readGlobal = (n) => (!!globalThis.__traced && n === globalThis.__traced) || (globalThis.__on || []).includes(n);\n')
    .replace(/import \{ escapeHtml as esc \}[^\n]*\n/, 'const esc = String;\n')
    .replace(/import \{ attachMoreBelowCue \}[^\n]*\n/, 'const attachMoreBelowCue = () => ({ destroy() {} });\n')
    .replace(/import \{[^}]*\} from '\.\/mixer-match-model\.js';/, "import * as MM from '__MODEL__';\nconst { evaluateLink, expectedPayout, formatHold, payoutPercent, holdMinutes, requiredDeposits, reusedSlot, candidatesFor, checkCase, problemText, parseTime } = MM;");
const modelUrl = 'data:text/javascript;base64,' + Buffer.from(src('minigames/blockchain-explorer/mixer-match-model.js')).toString('base64');
board = board.replace('__MODEL__', modelUrl);
const { MixerMatchBoard } = await import('data:text/javascript;base64,' + Buffer.from(board).toString('base64'));

const md = (sw) => ({
    mixer: { name: 'pool', feePercent: 1.5, minHoldHours: 6 },
    deposits: [
        { id: 'a', wallet: 'wA', amount: 2400000, time: '2025-07-14T21:40Z', required: true },
        { id: 'b', wallet: 'wB', amount: 1200000, time: '2025-07-29T22:10Z', required: true }
    ],
    withdrawals: [
        { id: 'a_ok', slot: '4471', amount: 2364000, time: '2025-07-15T04:20Z' },
        { id: 'b_ok', slot: '4471', amount: 1182000, time: '2025-07-30T05:05Z' }
    ],
    stateWrites: sw
});
const make = (sw) => { const b = new MixerMatchBoard({}, md(sw)); b.render = () => {}; writes.length = 0; return b; };

test('a correct link writes its deposit global once; a wrong link writes nothing', () => {
    const b = make({ onMatched: { a: 'matched_a', b: 'matched_b' } });
    b.selected = 'a'; b.tryLink('b_ok');
    assert.deepEqual(writes, []);
    b.selected = 'a'; b.tryLink('a_ok');
    assert.deepEqual(writes, [['matched_a', true]]);
    b.selected = 'a'; b.tryLink('a_ok');
    assert.equal(writes.length, 1);
});

test('without onMatched nothing is written; onTraced is unchanged', () => {
    const b = make({ onTraced: 'traced' });
    b.selected = 'a'; b.tryLink('a_ok');
    b.selected = 'b'; b.tryLink('b_ok');
    assert.deepEqual(writes, []);
    b.nameSlot('4471');
    assert.deepEqual(writes, [['traced', true]]);
});

test('the already-solved restore writes the onMatched globals too (change-only, so harmless)', () => {
    globalThis.__traced = 'traced';
    const b = make({ onTraced: 'traced', onMatched: { a: 'matched_a', b: 'matched_b' } });
    b.init();
    delete globalThis.__traced;
    assert.deepEqual(writes.sort(), [['matched_a', true], ['matched_b', true]]);
});

test('P10b-E15: default asks the final step; skipFinalTrace completes after the links, onTraced once', () => {
    const b = make({ onTraced: 'traced' });
    b.selected = 'a'; b.tryLink('a_ok'); b.selected = 'b'; b.tryLink('b_ok');
    assert.equal(b.traced, false);
    assert.deepEqual(writes, []);
    const s = (sw) => { const x = new MixerMatchBoard({}, { ...md(sw), skipFinalTrace: true }); x.render = () => {}; writes.length = 0; return x; };
    const k = s({ onTraced: 'traced' });
    k.selected = 'a'; k.tryLink('a_ok');
    assert.equal(k.traced, false);
    k.selected = 'b'; k.tryLink('b_ok');
    assert.equal(k.traced, true);
    assert.deepEqual(writes, [['traced', true]]);
    k.nameSlot('4471');
    assert.equal(writes.length, 1);
});

test('skipFinalTrace with split wallets: no one-slot warning, finished panel has no big slot line', () => {
    const split = { ...md({ onTraced: 'traced' }), skipFinalTrace: true };
    split.withdrawals = [{ ...split.withdrawals[0] }, { ...split.withdrawals[1], slot: '9902' }];
    const warns = [];
    const old = console.warn; console.warn = (...a) => warns.push(a.join(' '));
    const k = new MixerMatchBoard({}, split);
    const d = new MixerMatchBoard({}, { ...split, skipFinalTrace: false });
    console.warn = old;
    assert.equal(warns.filter(w => /one slot/.test(w)).length, 1);
    assert.match(warns[0], /one slot/);
    k.render = () => {};
    k.selected = 'a'; k.tryLink('a_ok'); k.selected = 'b'; k.tryLink('b_ok');
    assert.equal(k.traced, true);
    assert.doesNotMatch(k.renderMiddle(), /bce-mx-big/);
    // same slot: the big line still shows (default unchanged)
    const same = make({ onTraced: 'traced' });
    same.traced = true; same.matches = { a: { slot: '4471' }, b: { slot: '4471' } };
    assert.match(same.renderMiddle(), /bce-mx-big/);
    assert.ok(d);
});

test('n1 minor 1: default mode with a null slot keeps the big line (unchanged from before d7825bc89)', () => {
    const k = make({ onTraced: 'traced' });
    k.traced = true; k.matches = { a: { slot: '4471' }, b: { slot: '9902' } };
    assert.match(k.renderMiddle(), /bce-mx-big/);
});

test('n1 minor 2: skipFinalTrace, split slots, no completionText: neutral line, no "null"', () => {
    const split = { ...md({ onTraced: 'traced' }), skipFinalTrace: true };
    const old = console.warn; console.warn = () => {};
    const k = new MixerMatchBoard({}, split);
    console.warn = old;
    k.traced = true; k.matches = { a: { slot: '4471' }, b: { slot: '9902' } };
    const html = k.renderMiddle();
    assert.doesNotMatch(html, /null/);
    assert.match(html, /Trace complete\./);
});

test('reload before the slot is named: links come back from the onMatched globals, with no new writes', () => {
    globalThis.__on = ['matched_a', 'matched_b'];
    const b = make({ onTraced: 'traced', onMatched: { a: 'matched_a', b: 'matched_b' } });
    b.init();
    globalThis.__on = [];
    assert.equal(b.matches.a.id, 'a_ok');
    assert.equal(b.matches.b.id, 'b_ok');
    assert.equal(b.traced, false);
    assert.deepEqual(writes, []);
    b.nameSlot('4471');
    assert.deepEqual(writes, [['traced', true]]);
});

test('reload with only one link made restores just that one and selects the next', () => {
    globalThis.__on = ['matched_b'];
    const b = make({ onTraced: 'traced', onMatched: { a: 'matched_a', b: 'matched_b' } });
    b.init();
    globalThis.__on = [];
    assert.equal(b.matches.a, undefined);
    assert.equal(b.matches.b.id, 'b_ok');
    assert.equal(b.selected, 'a');
});
