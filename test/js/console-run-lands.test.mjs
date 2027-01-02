// H6: a `run` that opens a session lands in it; `run -z` leaves it in the background
// Run with: node test/js/console-run-lands.test.mjs
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

// The renderer and the pure modules it imports, copied beside a package.json (the repository folder is not an ES module package)
const tmp = mkdtempSync(join(tmpdir(), 'console-run-lands-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) { mkdirSync(dirname(join(tmp, sub)), { recursive: true }); writeFileSync(join(tmp, sub), readFileSync(join(js, sub), 'utf8')); }
    }
};
copyFolder('minigames/network-view');
copyFolder('minigames/ops-cracker');
// The terminal's desktop helpers (and what they import) sit outside the folder
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js']) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8'));
}
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const { TerminalRenderer, _resetShells, TYPEAHEAD_WAIT_MS } = await load('network-view-terminal.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');

const tick = () => new Promise(r => setImmediate(r));

/** Two machines with a weak login each, attackable with the shared accounts technique. */
function view() {
    const rows = ['web01', 'web02'].map((id, i) => ({ id, kind: 'pc', name: `Linux PC ${i + 1}`, scanned: true, address: `10.0.0.${i + 5}`,
        services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }],
        findings: [{ id: `${id}.web.x`, alias: `f${i + 1}`, hostId: id, service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status: 'confirmed' }] }));
    return { id: 'j', via: 'jack', hosts: [], networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }],
        techniques: { shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } } };
}

let n = 0;
/**
 * A mounted Terminal whose ctx.perform answers as the scene does: a request (use, scan, sweep...) returns a promise
 * the test settles with `t.reply(i, how)`; a row's own move (open, signin) is answered at once, as `act` is.
 */
function setup(v = view()) {
    _resetShells();
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const t = { calls: [], closed: 0, root, view: v, out: [] };
    const footholdId = `ta_${(n += 1)}`;
    t.footholdId = footholdId;
    t.log = FMT.logFor(footholdId, { create: true });
    t.ctx = {
        perform: (offer, echo) => {
            t.calls.push([offer, echo]);
            if (offer.action === 'open' || offer.action === 'signin' || offer.action === 'observe') return true;
            let settle;
            const p = new Promise((resolve, reject) => { settle = { resolve, reject }; });
            t.out.push({ offer, settle });
            return p;
        },
        requestClose: () => { t.closed += 1; },
        requestSkin: () => false
    };
    t.offers = () => offersOf(t.view, {}).map(o => ({ ...o, command: commandFor(o, t.view) }));
    t.mount = () => {
        t.r = new TerminalRenderer({ suggest: true });
        t.r.mount(root, t.ctx);
        t.draw = () => t.r.render(t.view, t.offers(), { footholdId });
        t.draw();
        t.input = root.querySelector('input');
    };
    t.mount();
    t.type = (text) => { t.input.value = text; t.input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    t.enter = (text) => { if (text !== undefined) t.type(text); t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
    t.key = (key, extra = {}) => {
        const e = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
        t.input.dispatchEvent(e);
        return e;
    };
    t.lines = () => t.log.lines.map(l => l.map(s => s.text).join('').trimEnd());
    /** The scene's answer to request `i`: 'session' opens one on web01 (holdsWin, refetch, focusWin, then resolve). */
    t.reply = async (i, how = 'plain') => {
        const { offer, settle } = t.out[i];
        if (how === 'reject') { settle.reject(new Error('network')); await tick(); return; }
        if (how === 'session') {
            t.r.showResult(offer, { success: true, grant: 'session' });
            t.r.holdsWin(offer.ids?.findingId);
            await tick();
            t.view.networks[0].hosts[0].session = { username: 'sam', displayName: 'Sam', via: 'technique', finding: 'web01.web.x' };
            t.draw();
            t.r.focusWin(offer.ids?.findingId);
        } else if (how === 'plain') {
            t.r.showResult(offer, { success: false, reason: 'not_vulnerable' });
        }
        settle.resolve({ sent: true, answer: how === 'null' ? null : { success: false } });
        await tick();
    };
    return t;
}
const atModule = (t) => { t.enter('msfconsole -q'); t.enter('search'); t.enter('use 0'); t.enter('set RHOSTS 10.0.0.5'); };
const mark = (t) => t.root.querySelector('.network-term-mark').textContent;
const LANDS = await load('cli-gen/run-lands.js');
const HINT = 'Type sessions -i 1 to use it.';
/** The scene's session answer, with the view it refetches changed by `grant` first. */
async function answer(t, i, { grant = true, late = false } = {}) {
    const { offer, settle } = t.out[i];
    t.r.showResult(offer, { success: true, grant: 'session' });
    t.r.holdsWin(offer.ids?.findingId);
    await tick();
    if (grant) t.view.networks[0].hosts[0].session = { username: 'sam', displayName: 'Sam', via: 'technique', finding: 'web01.web.x' };
    t.draw();
    t.r.focusWin(offer.ids?.findingId);
    settle.resolve({ sent: true, answer: { success: true } });
    await tick();
}

test('run: the console enters the new session; background goes back to the module prompt and shows the y', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    assert.equal(t.r.testState().shell, null);
    await answer(t, 0);
    assert.equal(t.r.testState().shell, 1);
    assert.match(mark(t), /\$$/);
    t.enter('background');
    t.enter('y');
    assert.equal(t.r.testState().shell, null);
    assert.ok(t.lines().includes('Background session 1? [y/N] y'), t.lines().join('\n'));
    assert.match(mark(t), /^msf6? auxiliary\(scanner\/http\/prod_team_login\)/);
    assert.equal(t.calls.length, 1, 'entering sends nothing');
});

test('run -z stays at msf, sends the run and says nothing about an ignored flag', async () => {
    const t = setup();
    atModule(t);
    t.enter('run -z');
    assert.equal(t.calls.length, 1);
    await answer(t, 0);
    assert.equal(t.r.testState().shell, null);
    assert.ok(!t.lines().some(l => /ignored/i.test(l)), t.lines().join('\n'));
});

test('a line typed ahead of run -z runs at msf, once', async () => {
    const t = setup();
    atModule(t);
    t.enter('run -z');
    t.enter('sessions');
    await answer(t, 0);
    assert.equal(t.r.testState().shell, null);
    assert.equal(t.lines().filter(l => /> sessions$/.test(l)).length, 1);
});

test('a session the view does not list is not entered, and the line saying how is printed', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    await answer(t, 0, { grant: false });
    assert.equal(t.r.testState().shell, null);
    assert.ok(t.lines().includes(HINT), t.lines().join('\n'));
});

test('a run that fails leaves the prompt, and a later session is not entered', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    await t.reply(0, 'plain');
    assert.equal(t.r.testState().shell, null);
    t.view.networks[0].hosts[0].session = { username: 'sam', displayName: 'Sam', via: 'technique' };
    t.draw();
    t.r.focusWin('web01.web.x');
    assert.equal(t.r.testState().shell, null);
});

test('a session answering after the wait gave up is not entered under lines already run at msf', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const t = setup();
        atModule(t);
        t.enter('run');
        t.enter('sessions');
        mock.timers.tick(TYPEAHEAD_WAIT_MS + 1);
        t.view.networks[0].hosts[0].session = { username: 'sam', displayName: 'Sam', via: 'technique' };
        t.draw();
        t.r.focusWin(t.out[0].offer.ids.findingId);
        assert.equal(t.r.testState().shell, null);
        assert.ok(t.lines().includes(HINT), t.lines().join('\n'));
    } finally { mock.timers.reset(); }
});

test('staysBehind reads -z on the last command only; hidesAnswer shows a y or n and nothing else', () => {
    for (const line of ['run -z', 'exploit -z', 'run -j -z', 'back; run -z', 'sudo run -z']) assert.equal(LANDS.staysBehind(line), true, line);
    for (const line of ['run', 'run -zz', 'nmap -z x', 'run -z; run', 'set X -z']) assert.equal(LANDS.staysBehind(line), false, line);
    const ask = { pending: 'background' };
    for (const word of ['y', 'N', ' yes ', 'no']) assert.equal(LANDS.hidesAnswer(ask, word), false, word);
    assert.equal(LANDS.hidesAnswer(ask, 'hunter2'), true);
    assert.equal(LANDS.hidesAnswer({ pending: null }, 'hunter2'), false);
});

const SESSION = (finding) => ({ username: 'sam', displayName: 'Sam', via: 'technique', finding });
/** As `answer`, for request `i` winning on machine `host`. */
async function won(t, i, host) {
    const { offer, settle } = t.out[i];
    t.r.showResult(offer, { success: true, grant: 'session' });
    t.r.holdsWin(offer.ids?.findingId);
    await tick();
    t.view.networks[0].hosts[host].session = SESSION(`web0${host + 1}.web.x`);
    t.draw();
    t.r.focusWin(offer.ids?.findingId);
    settle.resolve({ sent: true, answer: { success: true } });
    await tick();
}

test('two runs out at once: the first session is entered and the other says how to use it', async () => {
    const t = setup();
    t.enter('msfconsole -q');
    const uses = t.offers().filter(o => o.action === 'use');
    t.r._pressUse(uses[0]);
    t.r._pressUse(uses[1]);
    await won(t, 0, 0);
    await won(t, 1, 1);
    assert.equal(t.r.testState().shell, 1);
    assert.ok(t.lines().includes('Type sessions -i 2 to use it.'), t.lines().join('\n'));
});

test('Ctrl+C on a scan beside a won run does not drop the session it is about to enter', async () => {
    const v = view();
    v.networks[0].hosts[1] = { ...v.networks[0].hosts[1], scanned: false, services: [], findings: [] };
    const t = setup(v);
    t.enter('msfconsole -q');
    t.r._pressUse(t.offers().find(o => o.action === 'use'));
    t.r._press(t.offers().find(o => o.action === 'scan'));
    await won(t, 0, 0);
    t.key('c', { ctrlKey: true });
    await tick();
    assert.equal(t.r.testState().shell, 1, t.lines().join('\n'));
});

test('run -z with a trailing semicolon still stays behind', () => {
    for (const line of ['run -z;', 'run -z ; ']) assert.equal(LANDS.staysBehind(line), true, line);
});
