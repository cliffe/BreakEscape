// FIX_R2: lines typed while a request is out wait for its answer, Ctrl+D at $ and msf, a shell line kept when the shell closes
// Run with: node test/js/console-typeahead.test.mjs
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
const tmp = mkdtempSync(join(tmpdir(), 'console-typeahead-'));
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
// The terminal's desktop helpers (and what they import) sit outside the folder
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js', 'minigames/ops-cracker/ops-cracker-model.js']) {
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
// Both machines share the module's path: search lists it once, and `use 0` loads it with RHOSTS unset until one is set
const atModule = (t) => { t.enter('msfconsole -q'); t.enter('search'); t.enter('use 0'); t.enter('set RHOSTS 10.0.0.5'); };
const WEB02 = 'use 0; set RHOSTS 10.0.0.6';

// ---- A: typed ahead ----

test('A: lines typed while a Run is out wait, then run in order once the session it opened is in the view', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    assert.equal(t.calls.length, 1);
    const at = t.lines().length;
    t.enter('whoami');
    t.enter('desktop');
    assert.equal(t.calls.length, 1, 'desktop has not run ahead of the answer');
    assert.equal(t.r.testState().shell, null, 'the shell is not entered yet');
    const echoed = t.lines().slice(at);
    assert.equal(echoed.filter(l => /> whoami$/.test(l)).length, 1, echoed.join('\n'));
    assert.equal(echoed.filter(l => /> desktop$/.test(l)).length, 1, echoed.join('\n'));
    await t.reply(0, 'session');
    assert.equal(t.calls.length, 2, t.lines().slice(at).join('\n'));
    assert.equal(t.calls[1][0].action, 'open');
    assert.equal(t.calls[1][0].target, 'web01');
    const after = t.lines().slice(at);
    assert.equal(t.r.testState().shell, 1, 'in the session');
    // Shown again under the session's prompt as they run there, in order
    const again = after.filter(l => /\$ (whoami|desktop)$/.test(l));
    assert.deepEqual(again.map(l => l.split(' ').at(-1)), ['whoami', 'desktop'], after.join('\n'));
});

for (const how of ['plain', 'null', 'reject']) {
    test(`A: a request that ends without a session (${how}) releases the waiting lines, once each`, async () => {
        const t = setup();
        atModule(t);
        t.enter('run');
        const at = t.lines().length;
        t.enter('back');
        t.enter(WEB02);
        t.enter('run');
        assert.equal(t.calls.length, 1);
        await t.reply(0, how);
        assert.equal(t.calls.length, 2, t.lines().slice(at).join('\n'));
        assert.equal(t.calls[1][0].ids.findingId, 'web02.web.x');
        await t.reply(1, 'plain');
        assert.equal(t.calls.length, 2, 'nothing sent twice');
        assert.equal(t.lines().slice(at).filter(l => /> run$/.test(l)).length, 1, t.lines().slice(at).join('\n'));
    });
}

test('A: a held line that sends holds what follows it', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    t.enter('run');
    t.enter('sessions');
    const before = t.lines().length;
    await t.reply(0, 'plain');
    assert.equal(t.calls.length, 2);
    assert.ok(!t.lines().slice(before).some(l => /Active sessions|No active sessions/.test(l)), 'sessions still waits');
    await t.reply(1, 'plain');
    assert.ok(t.lines().slice(before).some(l => /Active sessions|No active sessions/.test(l)), t.lines().slice(before).join('\n'));
    assert.equal(t.calls.length, 2);
});

test('A: a chip tapped while a request is out waits too', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    const at = t.lines().length;
    t.r._pickSuggestion({ command: 'sessions' });
    assert.ok(!t.lines().slice(at).some(l => /Active sessions|No active sessions/.test(l)));
    await t.reply(0, 'plain');
    assert.ok(t.lines().slice(at).some(l => /Active sessions|No active sessions/.test(l)), t.lines().slice(at).join('\n'));
});

const pressable = (t) => t.offers().find(o => !['open', 'signin', 'observe'].includes(o.action));

test('A: a button pressed behind typed lines that wait goes to the end of their queue, in order, once', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    t.enter('back');
    t.enter(WEB02);
    t.enter('run');
    const offer = pressable(t);
    assert.ok(offer, 'an offer to press');
    t.r._press(offer);
    assert.equal(t.calls.length, 1, 'the press waits behind the typed lines');
    await t.reply(0, 'plain');
    assert.equal(t.calls.length, 2, 'the typed run goes first and holds the press');
    assert.notEqual(t.calls[1][0], offer);
    await t.reply(1, 'plain');
    assert.equal(t.calls.length, 3);
    assert.equal(t.calls[2][0].id ?? t.calls[2][0], offer.id ?? offer);
    await t.reply(2, 'plain');
    assert.equal(t.calls.length, 3, 'sent once');
});

test('A: with nothing typed waiting, a press sends at once even while a request is out', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    const offer = pressable(t);
    t.r._press(offer);
    assert.equal(t.calls.length, 2);
    await t.reply(0, 'plain');
    await t.reply(1, 'plain');
    assert.equal(t.calls.length, 2, 'sent once');
});

test('A: Ctrl+C drops a waiting press with the waiting lines', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    t.enter('sessions');
    t.r._press(pressable(t));
    t.key('c', { ctrlKey: true });
    await t.reply(0, 'plain');
    assert.equal(t.calls.length, 1);
});

test('A: Ctrl+C drops the waiting lines with ^C and claims nothing about the request', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    t.enter('back');
    t.enter(WEB02);
    const at = t.lines().length;
    t.type('sessions');
    t.key('c', { ctrlKey: true });
    const said = t.lines().slice(at);
    assert.ok(said.some(l => /sessions\^C$/.test(l)), said.join('\n'));
    assert.ok(!said.some(l => /cancel|abort|stopped|tr(y|ies) (was |were )?used/i.test(l)), said.join('\n'));
    await t.reply(0, 'plain');
    assert.equal(t.calls.length, 1);
    assert.equal(t.r.testState().mode.module, 'web01.web.x', 'back and the use on web02 never ran');
    // The console is not stuck: a new line runs at once
    t.enter('back');
    assert.equal(t.r.testState().mode.module, null);
});

test('A: an unanswered request holds lines only for the time limit', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const t = setup();
        atModule(t);
        t.enter('run');
        t.enter('back');
        assert.equal(t.r.testState().mode.module, 'web01.web.x');
        mock.timers.tick(TYPEAHEAD_WAIT_MS - 1);
        assert.equal(t.r.testState().mode.module, 'web01.web.x');
        mock.timers.tick(1);
        assert.equal(t.r.testState().mode.module, null, 'the held line ran at the limit');
        // The late answer changes nothing and sends nothing
        t.out[0].settle.resolve({ sent: true, answer: null });
        await Promise.resolve();
        t.enter('sessions');
        assert.equal(t.calls.length, 1);
    } finally {
        mock.timers.reset();
    }
});

test('A: unmount clears the waiting lines and the timer; after a remount nothing is resent', async () => {
    const t = setup();
    atModule(t);
    t.enter('run');
    t.enter('back');
    t.enter(WEB02);
    t.enter('run');
    t.r.unmount();
    t.mount();
    await t.reply(0, 'null');
    assert.equal(t.calls.length, 1);
    assert.ok(t.lines().some(l => /Not run: run\. Type it again\./.test(l)), t.lines().slice(-5).join('\n'));
    // The new console is not waiting on the old request
    t.enter('msfconsole -q');
    t.enter('version');
    assert.ok(t.lines().slice(-3).some(l => /Framework/.test(l)), t.lines().slice(-4).join('\n'));
});

// ---- B: Ctrl+D ----

test('B: Ctrl+D at an empty $ is taken and does nothing; with text it is taken and does nothing', () => {
    const t = setup();
    const at = t.lines().length;
    assert.equal(t.key('d', { ctrlKey: true }).defaultPrevented, true);
    assert.equal(t.closed, 0);
    assert.equal(t.lines().length, at);
    t.type('nmap');
    assert.equal(t.key('d', { ctrlKey: true }).defaultPrevented, true);
    assert.equal(t.input.value, 'nmap');
    assert.equal(t.closed, 0);
});

test('B: Ctrl+D at an empty msf prompt is exit there; with text it is taken and does nothing', () => {
    const a = setup();
    a.enter('msfconsole -q');
    a.type('vers');
    assert.equal(a.key('d', { ctrlKey: true }).defaultPrevented, true);
    assert.equal(a.input.value, 'vers');
    assert.equal(a.r.testState().mode.prompt, 'msf');
    a.type('');
    assert.equal(a.key('d', { ctrlKey: true }).defaultPrevented, true);
    const b = setup();
    b.enter('msfconsole -q');
    b.enter('exit');
    assert.deepEqual(a.r.testState().mode, b.r.testState().mode);
    assert.equal(a.closed, b.closed);
    assert.deepEqual(a.lines().slice(-2).map(l => l.replace(/ta_\d+/g, '')), b.lines().slice(-2).map(l => l.replace(/ta_\d+/g, '')));
});

// ---- C: a shell that closes under a half-typed line ----

test('C: a line begun in a shell that has closed stays in the field and does not run at msf', () => {
    const v = view();
    v.networks[0].hosts[0].session = { username: 'sam', displayName: 'Sam', via: 'technique', finding: 'web01.web.x' };
    const t = setup(v);
    t.enter('msfconsole -q');
    t.enter('sessions -i 1');
    assert.equal(t.r.testState().shell, 1);
    t.type('exit');
    delete t.view.networks[0].hosts[0].session;
    t.draw();
    assert.equal(t.r.testState().shell, null);
    const at = t.lines().length;
    const mode = t.r.testState().mode;
    t.enter();
    assert.equal(t.input.value, 'exit', 'kept in the field');
    assert.equal(t.lines().length, at, 'nothing ran');
    assert.deepEqual(t.r.testState().mode, mode);
    assert.equal(t.closed, 0);
    // Pressed again, the player means it at msf
    t.enter();
    assert.equal(t.input.value, '');
});

test('C: a shell that closes with an empty field leaves the next line to run as usual', () => {
    const v = view();
    v.networks[0].hosts[0].session = { username: 'sam', displayName: 'Sam', via: 'technique', finding: 'web01.web.x' };
    const t = setup(v);
    t.enter('msfconsole -q');
    t.enter('sessions -i 1');
    delete t.view.networks[0].hosts[0].session;
    t.draw();
    t.enter('sessions');
    assert.ok(t.lines().slice(-4).some(l => /No active sessions|Active sessions/.test(l)), t.lines().slice(-5).join('\n'));
});
