// decodeWatch `ignoreIfInInput` (crypto1 rework, slice 0): a guarded watch fires on a
// marker in CyberChef's Output only when the Input does not hold it now, and the
// previous check was not an echo (marker in both Input and Output), so pasting a
// hash in and having it echoed is not a match.
// Run with: node test/js/crypto-workstation-input-guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'cryptows-guard-'));
mkdirSync(join(dir, 'utils')); mkdirSync(join(dir, 'systems'));
const jsRoot = join(here, '../../public/break_escape/js');
writeFileSync(join(dir, 'utils/crypto-workstation.mjs'), readFileSync(join(jsRoot, 'utils/crypto-workstation.js'), 'utf8').replace("global-writer.js'", "global-writer.mjs'"));
writeFileSync(join(dir, 'systems/global-writer.mjs'), readFileSync(join(jsRoot, 'systems/global-writer.js'), 'utf8'));
const url = pathToFileURL(join(dir, 'utils/crypto-workstation.mjs')).href;
let n = 0;
// A fresh module per test: the fired set and the last input are module state.
const fresh = () => import(`${url}?v=${++n}`);
const mod = await fresh();

// A made-up marker (not any mission's value).
const MARK = '0123456789abcdef0123456789abcdef';
const A = { contains: MARK, setVariable: 'a_matched', ignoreIfInInput: true };
const B = { contains: MARK, setVariable: 'b_echoed' };
const names = (list) => list.map((w) => w.setVariable);

test('without the flag nothing changes: input is ignored, two or three arguments work', () => {
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [B])), ['b_echoed']);
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [B], new Set())), ['b_echoed']);
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [B], new Set(), MARK)), ['b_echoed']);
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [B], new Set(), null)), ['b_echoed']);
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [{ ...B, ignoreIfInInput: false }], new Set(), MARK)), ['b_echoed']);
    assert.deepEqual(mod.matchDecodeWatches('other', [B], new Set(), ''), []);
});

test('guarded: fires on the marker in the output only, not in input only or in both', () => {
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A], new Set(), 'Guess')), ['a_matched'], 'output only');
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A], new Set(), '')), ['a_matched'], 'empty input is readable');
    assert.deepEqual(mod.matchDecodeWatches('not it', [A], new Set(), MARK), [], 'input only');
    assert.deepEqual(mod.matchDecodeWatches(MARK, [A], new Set(), MARK), [], 'both (an echo)');
    assert.deepEqual(mod.matchDecodeWatches(`x ${MARK} y`, [A], new Set(), `pasted:\n ${MARK}\n`), [], 'both, with other text');
});

test('guarded: the input is compared like the output, ignoring case and runs of whitespace', () => {
    const spaced = { ...A, contains: 'Two  Words' };
    assert.deepEqual(mod.matchDecodeWatches('two words', [spaced], new Set(), 'TWO\n\twords'), []);
    assert.deepEqual(mod.matchDecodeWatches(MARK, [A], new Set(), MARK.toUpperCase()), []);
});

test('guarded: does not fire when the input is unreadable or not given (two or three arguments)', () => {
    assert.deepEqual(mod.matchDecodeWatches(MARK, [A]), []);
    assert.deepEqual(mod.matchDecodeWatches(MARK, [A], new Set()), []);
    assert.deepEqual(mod.matchDecodeWatches(MARK, [A], new Set(), null), []);
    assert.deepEqual(mod.matchDecodeWatches(MARK, [A], new Set(), [null, 'Guess']), [], 'current unreadable');
    // the unguarded twin still fires in the same call
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A, B], new Set(), null)), ['b_echoed']);
});

test('guarded: a previous tick that was an echo blocks too (output lagging an edit)', () => {
    assert.deepEqual(mod.matchDecodeWatches(MARK, [A], new Set(), ['Guess', MARK, MARK]), [], 'echo last tick');
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A], new Set(), ['Guess', MARK, 'other hash'])), ['a_matched'], 'pasted under a recipe: not an echo');
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A], new Set(), ['Guess', MARK])), ['a_matched'], 'no previous output: no block');
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A], new Set(), ['Guess', 'Guess', MARK])), ['a_matched']);
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A], new Set(), ['Guess', null, MARK])), ['a_matched'], 'no previous read: no block');
});

test('both watches fire in one call on a real match, guarded first; fired ones are skipped', () => {
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A, B], new Set(), 'Guess')), ['a_matched', 'b_echoed']);
    assert.deepEqual(names(mod.matchDecodeWatches(MARK, [A, B], new Set(['a_matched']), 'Guess')), ['b_echoed']);
    assert.deepEqual(mod.matchDecodeWatches(MARK, [A, B], new Set(['a_matched', 'b_echoed']), 'Guess'), []);
});

test('readCyberChefInput: CyberChef getInput() first (whole text), then the drawn pane, else null', () => {
    // A long input: CodeMirror drew only the last lines, getInput() has all of it.
    const full = `${MARK}\n${'line\n'.repeat(5000)}`;
    const pane = { innerText: 'line\nline\n' };
    const doc = { querySelector: (s) => (s === '#input-text .cm-content' ? pane : null) };
    const app = { manager: { input: { getInput: () => full } } };
    assert.equal(mod.readCyberChefInput({ contentWindow: { app }, contentDocument: doc }), full);
    assert.equal(mod.readCyberChefInput({ contentWindow: {}, contentDocument: doc }), 'line\nline\n', 'no app: the pane');
    const throwing = { manager: { input: { getInput: () => { throw new Error('not ready'); } } } };
    assert.equal(mod.readCyberChefInput({ contentWindow: { app: throwing }, contentDocument: doc }), 'line\nline\n');
    assert.equal(mod.readCyberChefInput({ contentWindow: {}, contentDocument: { querySelector: () => null } }), null);
    assert.equal(mod.readCyberChefInput({ get contentWindow() { throw new Error('x'); }, get contentDocument() { throw new Error('x'); } }), null);
    assert.equal(mod.readCyberChefInput(null), null);
    assert.equal(mod.readCyberChefInput({ contentWindow: {}, contentDocument: { querySelector: () => ({ textContent: '' }) } }), '');
});

// ---- through openCryptoWorkstation / closeLaptop: each open+close is one tick (the closing one) ----
function stage(m, watches, panes) {
    const events = [];
    const reads = { input: 0 };
    const frame = {
        getAttribute: () => '/break_escape/assets/cyberchef/CyberChef_v10.19.4.html',
        set src(v) {},
        contentDocument: { querySelector: (s) => (s === '#output-text .cm-content' ? { innerText: panes.output } : null) },
        contentWindow: { app: { manager: { input: { getInput: () => { reads.input++; if (panes.input === undefined) throw new Error('x'); return panes.input; } } } } },
    };
    const popup = { style: { display: 'none' } };
    globalThis.document = { getElementById: (id) => ({ 'cyberchef-frame': frame, 'laptop-popup': popup })[id] };
    const gv = {};
    globalThis.window = {
        gameState: { globalVariables: gv },
        // what gameState holds at the moment each event is announced
        eventDispatcher: { emit: (name) => events.push([name, { ...gv }]) },
        inventory: { items: [{ scenarioData: { type: 'workstation', decodeWatch: watches } }] },
    };
    const tick = () => { m.openCryptoWorkstation(); m.closeLaptop(); };
    return { events, gv, tick, reads };
}

test('closing tick: a real match fires A before B, and A is in gameState when B is announced', async () => {
    const m = await fresh();
    const panes = { input: 'Guess', output: MARK };
    const { events, gv, tick } = stage(m, [A, B], panes);
    tick();
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:a_matched', 'global_variable_changed:b_echoed']);
    assert.equal(events[1][1].a_matched, true);
    assert.equal(gv.a_matched, true);
    assert.equal(gv.b_echoed, true);
});

test('closing tick: a pasted marker echoed fires only B; nothing fires again on later ticks', async () => {
    const m = await fresh();
    const panes = { input: MARK, output: MARK };
    const { events, gv, tick } = stage(m, [A, B], panes);
    tick();
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:b_echoed']);
    assert.equal(gv.a_matched, undefined);
    tick();
    assert.equal(events.length, 1, 'B fired once only');
});

test('marker in input on one tick and not the next, output stale: A waits one more tick', async () => {
    const m = await fresh();
    const panes = { input: MARK, output: MARK };
    const { events, gv, tick } = stage(m, [A], panes);
    tick();
    assert.equal(events.length, 0, 'echo');
    panes.input = 'Guess';           // edited; output not re-baked yet
    tick();
    assert.equal(events.length, 0, 'previous tick still held the marker');
    panes.output = 'some other hash';
    tick();
    assert.equal(events.length, 0, 'baked: not the marker');
    panes.input = 'Right';
    panes.output = MARK;
    tick();
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:a_matched']);
    assert.equal(gv.a_matched, true);
});

// Review R1 M1: with a recipe set, a pasted hash is hashed again, so that tick is no echo.
function pasteThenWord(m, closeAtOnce) {
    const panes = { input: MARK, output: 'hash of the pasted row' };
    const s = stage(m, [A, B], panes);
    if (closeAtOnce) {
        s.tick();              // paste, closing tick
        panes.input = 'Right'; // right word, closed before the next interval tick
        panes.output = MARK;
        s.tick();
        return s;
    }
    // Drive the interval tick by hand: capture the callback the watch registers.
    const real = [globalThis.setInterval, globalThis.clearInterval];
    let cb = null;
    globalThis.setInterval = (f) => { cb = f; return 1; };
    globalThis.clearInterval = () => {};
    try {
        m.openCryptoWorkstation();
        cb();                  // paste
        panes.input = 'Right';
        panes.output = MARK;
        cb();                  // the next interval tick, popup still open
        s.beforeClose = s.events.map((e) => e[0]);
        m.closeLaptop();
    } finally {
        [globalThis.setInterval, globalThis.clearInterval] = real;
    }
    return s;
}

test('M1: hash pasted under a recipe, then the right word: A fires before B on the closing tick', async () => {
    const m = await fresh();
    const { events } = pasteThenWord(m, true);
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:a_matched', 'global_variable_changed:b_echoed']);
    assert.equal(events[1][1].a_matched, true, 'A is set when B is announced');
});

test('M1: the same on the interval tick', async () => {
    const m = await fresh();
    const { events, beforeClose } = pasteThenWord(m, false);
    assert.deepEqual(beforeClose, ['global_variable_changed:a_matched', 'global_variable_changed:b_echoed']);
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:a_matched', 'global_variable_changed:b_echoed']);
    assert.equal(events[1][1].a_matched, true);
});

test('M1: after a real echo, the stale output is still held, and B is not re-sent', async () => {
    const m = await fresh();
    const panes = { input: MARK, output: MARK };
    const { events, tick } = stage(m, [A, B], panes);
    tick();
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:b_echoed']);
    panes.input = 'Guess';      // replaced; output not re-baked yet
    tick();
    assert.equal(events.length, 1, 'A held on the stale echo');
    tick();                     // still the marker, input settled: a real result now
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:b_echoed', 'global_variable_changed:a_matched']);
});

test('once every guarded watch has fired, the input is no longer read', async () => {
    const m = await fresh();
    const panes = { input: 'Right', output: MARK };
    const { tick, reads } = stage(m, [A, B], panes);
    tick();
    const after = reads.input;
    tick(); tick();
    assert.equal(reads.input, after);
});

test('a watch already fired stays fired: pasting the marker afterwards changes nothing', async () => {
    const m = await fresh();
    const panes = { input: 'Right', output: MARK };
    const { events, tick } = stage(m, [A, B], panes);
    tick();
    assert.equal(events.length, 2);
    panes.input = MARK;
    tick();
    panes.input = 'Right';
    tick();
    assert.equal(events.length, 2);
});

test('unreadable input on the tick: the guarded watch waits, the unguarded one fires', async () => {
    const m = await fresh();
    const panes = { input: undefined, output: MARK };   // getInput throws, no input pane
    const { events, tick } = stage(m, [A, B], panes);
    tick();
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:b_echoed']);
    panes.input = 'Right';
    tick();
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:b_echoed', 'global_variable_changed:a_matched']);
});

test('a long input whose marker is off screen still blocks (read through getInput, not the pane)', async () => {
    const m = await fresh();
    const panes = { input: `${MARK}\n${'filler\n'.repeat(20000)}`, output: MARK };
    const { events, tick } = stage(m, [A], panes);
    tick();
    assert.equal(events.length, 0);
});

test('no guarded entry: the input is never read', async () => {
    const m = await fresh();
    const panes = { input: MARK, output: MARK };
    const { events, tick, reads } = stage(m, [B], panes);
    tick();
    assert.equal(reads.input, 0);
    assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:b_echoed']);
});

test('the interval tick applies the guard too', async () => {
    const m = await fresh();
    const panes = { input: MARK, output: MARK };
    const { events } = stage(m, [A], panes);
    m.openCryptoWorkstation();
    try {
        await new Promise((r) => setTimeout(r, m.DECODE_WATCH_INTERVAL_MS + 150));
        assert.equal(events.length, 0);
        panes.input = 'Right';
        await new Promise((r) => setTimeout(r, m.DECODE_WATCH_INTERVAL_MS * 2 + 200));
        assert.deepEqual(events.map((e) => e[0]), ['global_variable_changed:a_matched']);
    } finally {
        m.closeLaptop();
    }
});
