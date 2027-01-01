// The console cracker wired into the Terminal (HACK2 H4 part 2): cracker-run.js and the `$` prompt hooks.
// Run with: node test/js/cli-gen-cracker-run.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { imp, loadFixture } from './support/network-view-harness.mjs';

const { TerminalRenderer } = await imp('minigames/network-view/network-view-terminal.js');
const { _resetCrackRuns, KEYRING_FAILED_TEXT } = await imp('minigames/network-view/cracker-run.js');
const FMT = await imp('minigames/network-view/terminal-format.js');
const { parse } = await imp('minigames/network-view/terminal-grammar.js');

const PLANTED = 'Hunter2-PLANTED-pw';
const T0 = Date.UTC(2027, 0, 2, 10, 19, 0);
const FAST = { id: 'h1', kind: 'hash', token: 'N4L9-E9K3-8PBA', salted: false, status: 'ready', account: { username: 'rmorgan' } };
const SALTED = { id: 'h2', kind: 'hash', token: 'Q7PX-2KDM-44AA', salted: true, status: 'ready', account: { username: 'dchen' } };
const INTEL = { f_dog: { label: 'Biscuit' }, f_year: { label: '1998' }, f_team: { label: 'Rovers' }, f_street: { label: 'Elm' }, f_mum: { label: 'Joan' } };
const CRACKED = { success: true, status: 'cracked', why: 'guessable', password: PLANTED, credentialIds: ['c1'] };
const tick = () => new Promise(r => setTimeout(r, 0));
const clone = (v) => JSON.parse(JSON.stringify(v));

/** Timers run only when the test moves the clock. */
function fakeClock() {
    let now = T0, n = 0;
    const timers = new Map();
    return {
        timers,
        now: () => now,
        setTimeout: (fn, ms) => { timers.set(++n, { fn, at: now + ms }); return n; },
        clearTimeout: (id) => { timers.delete(id); },
        async advance(ms) {
            now += ms;
            for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); }
            await tick();
        }
    };
}

// Storage: the test page has none of its own, so record whatever is written
const stored = [];
const store = { getItem: () => null, setItem: (k, v) => { stored.push(`${k}=${v}`); }, removeItem: () => {} };
for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(window, name, { value: store, configurable: true });
    Object.defineProperty(globalThis, name, { value: store, configurable: true });
}

let games = 0;
/** A mounted Terminal with a faked keyring, server and clock. `answers` are handed out one per post. */
function setup({ rows = [FAST, SALTED], facts = ['f_dog', 'f_year'], answers = [], cached = true, refreshFills = true } = {}) {
    _resetCrackRuns();
    const clock = fakeClock();
    const posts = [];
    let refreshed = 0;
    let have = cached;
    const keyring = {
        crackFacts: facts,
        listAnswer: () => (have ? { entries: rows } : null),
        crackSecondsLeft: () => null,
        refresh: () => { refreshed += 1; if (refreshFills) have = true; return Promise.resolve(); }
    };
    const api = async (body, opts = {}) => {
        posts.push(clone(body));
        const a = answers.shift();
        if (a instanceof Error) throw a;
        return typeof a === 'function' ? a(opts.signal) : a;
    };
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const footholdId = `crack_${(games += 1)}`;
    const log = FMT.logFor(footholdId, { create: true });
    const data = loadFixture('swept_hosts');
    const view = clone({ ...data.footholds[0], techniques: data.techniques || loadFixture('techniques').techniques });
    const options = { crack: { gameId: `g${games}`, now: clock.now, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, keyring, api, intelFacts: INTEL } };
    const t = { clock, posts, log, root, refreshed: () => refreshed };
    /** A second console of the same game, on another foothold. */
    t.second = () => {
        const other = document.createElement('div');
        document.body.appendChild(other);
        const r = new TerminalRenderer(options);
        r.mount(other, { perform: () => undefined, requestClose: () => {}, requestSkin: () => false });
        r.render(view, [], { footholdId: `${footholdId}_b` });
        const input = other.querySelector('input');
        return {
            r, root: other,
            enter: async (text) => {
                input.value = text;
                input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
                await tick();
            },
            key: (key, extra = {}) => input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }))
        };
    };
    t.open = () => {
        t.r = new TerminalRenderer(options);
        t.r.mount(root, { perform: () => undefined, requestClose: () => {}, requestSkin: () => false });
        t.r.render(view, [], { footholdId });
        t.input = root.querySelector('input');
    };
    t.enter = async (text) => {
        t.input.value = text;
        t.input.dispatchEvent(new window.Event('input', { bubbles: true }));
        t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await tick();
    };
    t.key = (key, extra = {}) => {
        t.input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }));
    };
    t.screen = () => root.textContent;
    t.count = (s) => t.screen().split(s).length - 1;
    t.open();
    return t;
}
/** Everything the Terminal keeps or shows: screen, log, history (walked with the arrow) and storage. */
function everything(t) {
    const seen = [t.screen(), JSON.stringify(t.log), t.root.innerHTML];
    for (let i = 0; i < 30; i += 1) { t.key('ArrowUp'); seen.push(t.input.value); }
    seen.push(...stored);
    return seen.join('\n');
}

test('grammar: john and the loot files are the cracker\'s, bare ls is unchanged', () => {
    const view = { hosts: [] };
    const name = (line) => parse(line, [], view, undefined).name;
    for (const line of ['john rmorgan.hash', 'cat intel.txt', 'head -n 2 intel.txt > short.txt', 'ls ~/loot']) {
        assert.equal(name(line), 'crack.console', line);
    }
    assert.notEqual(name('ls'), 'crack.console');
});

test('a post carries the hash id and earned fact ids only; no password anywhere', async () => {
    const t = setup({ answers: [CRACKED] });
    await t.enter('john -w=intel.txt rmorgan.hash');
    assert.deepEqual(t.posts, [{ hash_id: 'h1', facts: ['f_dog', 'f_year'] }]);
    assert.ok(t.screen().includes('********'));
    await t.enter('john --show rmorgan.hash');
    assert.ok(!everything(t).includes(PLANTED));
});

test('a saved list and saved output never hold a password', async () => {
    const t = setup({ answers: [CRACKED] });
    await t.enter('john rmorgan.hash');
    await t.enter('cat intel.txt > saved.txt');
    await t.enter('cat saved.txt');
    assert.ok(t.screen().includes('Biscuit'));
    assert.ok(!everything(t).includes(PLANTED));
});

test('five facts are refused and nothing is posted; a shorter list can be tried', async () => {
    const t = setup({ facts: Object.keys(INTEL), answers: [CRACKED] });
    await t.enter('john -w=intel.txt rmorgan.hash');
    assert.equal(t.posts.length, 0);
    await t.enter('head -n 4 intel.txt > four.txt');
    await t.enter('john -w=four.txt rmorgan.hash');
    assert.equal(t.posts.length, 1);
    assert.equal(t.posts[0].facts.length, 4);
});

test('a wait is timed once and posts once at its end', async () => {
    const t = setup({ answers: [{ success: true, status: 'running', readyInSeconds: 20 }, { ...CRACKED, why: 'common' }] });
    await t.enter('john dchen.hash');
    assert.equal(t.posts.length, 1);
    assert.equal(t.clock.timers.size, 1);
    await t.clock.advance(19000);
    assert.equal(t.posts.length, 1);
    await t.clock.advance(1000);
    assert.equal(t.posts.length, 2);
    assert.deepEqual(t.posts[1], t.posts[0]);
    assert.equal(t.clock.timers.size, 0);
    assert.ok(t.screen().includes('********'));
    assert.ok(!everything(t).includes(PLANTED));
});

test('while john runs, a key prints the status and posts nothing', async () => {
    const t = setup({ answers: [{ success: true, status: 'running', readyInSeconds: 60 }] });
    await t.enter('john dchen.hash');
    const before = t.count('ETA');
    t.key('x');
    assert.equal(t.count('ETA'), before + 1);
    assert.equal(t.posts.length, 1);
});

for (const [name, stop] of [
    ['Ctrl+C', (t) => t.key('c', { ctrlKey: true })],
    ['q', (t) => t.key('q')]
]) {
    test(`${name} gives the prompt back at once and the wait still posts once`, async () => {
        const t = setup({ answers: [{ success: true, status: 'running', readyInSeconds: 20 }, CRACKED] });
        await t.enter('john dchen.hash');
        stop(t);
        await t.enter('ls ~/loot');
        assert.ok(t.screen().includes('rmorgan.hash'), 'the next command runs');
        await t.clock.advance(20000);
        assert.equal(t.posts.length, 2);
    });
}

test('a network failure says so and the hash can be tried again', async () => {
    const t = setup({ answers: [new Error('offline'), CRACKED] });
    await t.enter('john rmorgan.hash');
    assert.ok(!t.screen().includes('offline'));
    await t.enter('john rmorgan.hash');
    assert.equal(t.posts.length, 2);
    assert.ok(t.screen().includes('********'));
});

test('closing mid-run clears the timers; the next console times the wait again', async () => {
    const rows = [clone(SALTED)];
    const t = setup({ rows, answers: [{ success: true, status: 'running', readyInSeconds: 20 }, CRACKED] });
    await t.enter('john dchen.hash');
    rows[0] = { ...SALTED, status: 'running', readyInSeconds: 0 }; // the server keeps the stored wait
    t.r.unmount();
    assert.equal(t.clock.timers.size, 0);
    await t.clock.advance(30000);
    assert.equal(t.posts.length, 1);
    t.open();
    await t.enter('ls ~/loot');
    await t.clock.advance(1);
    assert.equal(t.posts.length, 2);
    assert.ok(!everything(t).includes(PLANTED));
});

test('closing while the post is out prints nothing and breaks nothing', async () => {
    let reply;
    const t = setup({ answers: [() => new Promise(r => { reply = r; })] });
    await t.enter('john rmorgan.hash');
    t.r.unmount();
    const before = t.screen();
    reply(CRACKED);
    await tick();
    assert.equal(t.screen(), before);
    assert.equal(t.clock.timers.size, 0);
});

test('a mission with no hashes answers sensibly and posts nothing', async () => {
    const t = setup({ rows: [], facts: [] });
    await t.enter('ls ~/loot');
    await t.enter('john');
    await t.enter('john rmorgan.hash');
    assert.ok(t.screen().includes('rmorgan.hash: No such file or directory'));
    assert.equal(t.posts.length, 0);
});

test('a keyring that never answers says so and gives the prompt back', async () => {
    const t = setup({ cached: false, refreshFills: false });
    await t.enter('john rmorgan.hash');
    assert.ok(t.screen().includes(KEYRING_FAILED_TEXT));
    assert.equal(t.posts.length, 0);
});

test('a wait settled elsewhere is not posted again', async () => {
    const rows = [clone(SALTED)];
    const t = setup({ rows, answers: [{ success: true, status: 'running', readyInSeconds: 60 }, CRACKED] });
    await t.enter('john dchen.hash');
    t.r.unmount();
    rows[0] = { ...SALTED, status: 'ready' }; // the cracker window finished it
    await t.clock.advance(61000);
    t.open();
    await t.enter('ls ~/loot');
    await t.clock.advance(0);
    assert.equal(t.posts.length, 1);
});

test('a crack that ends after Ctrl+C says so once, and --restore shows it', async () => {
    const t = setup({ answers: [{ success: true, status: 'running', readyInSeconds: 20 }, CRACKED] });
    await t.enter('john dchen.hash');
    t.key('c', { ctrlKey: true });
    await t.clock.advance(20000);
    assert.equal(t.count('dchen.hash cracked while you were away.'), 1);
    const done = t.count('Session completed');
    await t.enter('john --restore');
    assert.equal(t.count('Session completed'), done + 1);
    assert.ok(!everything(t).includes(PLANTED));
});

test('a crack that ends while the console is shut is noted once on reopening', async () => {
    let reply;
    const t = setup({ answers: [() => new Promise(r => { reply = r; })] });
    await t.enter('john rmorgan.hash');
    t.r.unmount();
    reply(CRACKED);
    await tick();
    t.open();
    await t.enter('ls ~/loot');
    await tick();
    await t.enter('ls ~/loot');
    assert.equal(t.count('rmorgan.hash cracked while you were away.'), 1);
    assert.ok(!everything(t).includes(PLANTED));
});

test('a post that never answers is given up after 20 s, and john can be run again', async () => {
    const hang = (signal) => new Promise((_, reject) => { signal?.addEventListener('abort', () => reject(new Error('aborted'))); });
    const t = setup({ answers: [hang, CRACKED] });
    await t.enter('john rmorgan.hash');
    await t.clock.advance(20000);
    assert.equal(t.count('The link did not answer'), 1);
    await t.enter('john rmorgan.hash');
    assert.equal(t.posts.length, 2);
    assert.ok(t.screen().includes('********'));
});

test('two cracker words on one line both run on first use', async () => {
    const t = setup({ cached: false });
    await t.enter('cat ~/loot/intel.txt; ls ~/loot');
    await tick();
    assert.ok(t.screen().includes('Biscuit'));
    assert.ok(t.screen().includes('dchen.hash  intel.txt  rmorgan.hash'));
});

const WAIT = { success: true, status: 'running', readyInSeconds: 60 };

test('the console that typed john owns the run', async () => {
    const t = setup({ answers: [WAIT] });
    await t.enter('john dchen.hash');
    const b = t.second();
    await b.enter('ls ~/loot');
    assert.ok(b.root.textContent.includes('rmorgan.hash'), 'B is not held');
    b.key('c', { ctrlKey: true });
    assert.equal(t.r._cracking(), true, 'Ctrl+C in B leaves the run');
    await b.enter('john dchen.hash');
    assert.equal(b.r._cracking(), true);
    assert.equal(t.r._cracking(), false);
    t.r.unmount();
    assert.equal(b.r._cracking(), true, 'closing A leaves B\'s run');
});

test('a Stop button shows while john runs and gives the prompt back', async () => {
    const t = setup({ answers: [WAIT] });
    await t.enter('john dchen.hash');
    const stop = t.root.querySelector('.network-term-stop');
    assert.ok(stop && !stop.disabled);
    stop.click();
    assert.equal(t.r._cracking(), false);
    assert.equal(t.root.querySelector('.network-term-stop'), null);
});

test('the key row\'s Up asks for status while john runs', async () => {
    const t = setup({ answers: [WAIT] });
    await t.enter('john dchen.hash');
    const before = t.count('ETA');
    t.r._key('up');
    assert.equal(t.input.value, '');
    assert.equal(t.count('ETA'), before + 1);
});

test('john as the first line after reopening, the wait over, posts once with the typed list', async () => {
    const rows = [clone(SALTED)];
    const never = () => new Promise(() => {});
    const t = setup({ rows, answers: [{ success: true, status: 'running', readyInSeconds: 30 }, never, never] });
    await t.enter('john -w=intel.txt dchen.hash');
    rows[0] = { ...SALTED, status: 'running', readyInSeconds: 0 };
    t.r.unmount();
    await t.clock.advance(31000);
    t.open();
    await t.enter('john -w=intel.txt dchen.hash');
    await t.clock.advance(0);
    await t.clock.advance(0);
    assert.deepEqual(t.posts.map(p => p.facts), [['f_dog', 'f_year'], ['f_dog', 'f_year']]);
});

test('another console reading a finished hash leaves the running one its prompt', async () => {
    const spent = { id: 'h3', kind: 'hash', token: 'AAAA-BBBB-CCCC', salted: true, status: 'infeasible', account: { username: 'ebrandt' } };
    const t = setup({ rows: [SALTED, spent], answers: [WAIT] });
    await t.enter('john dchen.hash');
    const b = t.second();
    await b.enter('john ebrandt.hash');
    assert.equal(b.r._cracking(), false);
    assert.equal(t.r._cracking(), true);
});
