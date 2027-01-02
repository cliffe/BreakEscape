// The session shell's real desktop, through the Terminal renderer: the GET /container it sends (once per list, by
// the session's route), the read it applies (once per file), the lines typed while it waits, and what a refused,
// failed or late answer does. Hostile names and text reach the page as text only.
// Run with: node test/js/session-desktop-renderer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

// The renderer and the pure modules it imports, copied beside a package.json (the repository folder is not an ES module package)
const tmp = mkdtempSync(join(tmpdir(), 'session-desktop-renderer-'));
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
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js',
    'minigames/ops-cracker/ops-cracker-model.js', 'minigames/container/container-item-image.js']) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8'));
}
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const { TerminalRenderer, _resetShells, DESK_FAILED_TEXT, DESK_CLOSED_TEXTS, NOT_RUN_TEXT, TYPEAHEAD_WAIT_MS } = await load('network-view-terminal.js');
const { MAX_FETCHES } = await load('cli-gen/session-desktop.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');

const tick = () => new Promise(r => setImmediate(r));
const settle = async () => { for (let i = 0; i < 6; i += 1) await tick(); };

const HOSTILE_NAME = '<img src=x onerror=alert(1)>.txt';
const ITEMS = [
    { id: 'memo_1', type: 'text_file', name: 'memo.txt', text: 'Rota for Friday\nbackup at 02:00', onRead: { setVariable: { read_memo: true } } },
    { id: 'plain_1', type: 'text_file', name: 'plain.txt', text: 'nothing to see' },
    { id: 'evil_1', type: 'text_file', name: HOSTILE_NAME, text: '<b>bold</b><script>window.__pwned=1</script>' },
    { id: 'hr_1', type: 'text_file', name: 'hr.txt', text: 'salary list', interactionWarning: { title: 'Private', message: 'Open it?' } },
    { id: 'priv_1', type: 'folder', name: 'Private', interactionWarning: { title: 'Private', message: 'Open it?' } },
    { id: 'proj', type: 'folder', name: 'Projects' }
];
const PROJECTS = [{ id: 'plan_1', type: 'text_file', name: 'plan.txt', text: 'phase one\nphase two', onRead: { setVariable: { read_plan: true } } }];

/** The one PC with a session on it (sam on web01), its route `from` when given. */
function view(route) {
    const rows = ['web01', 'web02'].map((id, i) => ({ id, kind: 'pc', name: `Linux PC ${i + 1}`, scanned: true, address: `10.0.0.${i + 5}`,
        services: [{ name: 'web', label: 'web', port: 80, product: 'Prod', version: '1' }],
        findings: [{ id: `${id}.web.x`, alias: `f${i + 1}`, hostId: id, service: 'web', class: 'default_creds', severity: 'high', summary: 'S.', status: 'confirmed' }] }));
    rows[0].session = { username: 'sam', displayName: 'Sam', via: 'technique', finding: 'web01.web.x', ...(route ? { route } : {}) };
    return { id: 'j', via: 'jack', hosts: [], networks: [{ id: 'n', name: 'N', route: 'up', hosts: rows, swept: true, ops: true }],
        techniques: { shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } } };
}

let n = 0;
/**
 * A mounted Terminal in sam's shell on web01. window.fetch is held: each call waits for `t.answer(i, how)`.
 * Reads are counted through window.eventDispatcher.emit and window.keyring.noteOpened.
 */
function setup({ route, items = ITEMS, machine, admin = false } = {}) {
    _resetShells();
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const t = { root, view: view(route), fetches: [], emits: [], opened: [], items };
    const first = t.view.networks[0].hosts[0];
    if (machine) first.machineKind = machine;
    if (admin) first.session.access = 'admin';
    window.gameId = 'g7';
    delete window.stateSync;
    window.gameState = { globalVariables: {} };
    window.fetch = (url, opts) => new Promise((resolve, reject) => { t.fetches.push({ url, opts, resolve, reject }); });
    window.eventDispatcher = { emit: (name, data) => { t.emits.push([name, data]); } };
    window.keyring = { noteOpened: (id) => { t.opened.push(id); } };
    const footholdId = `sd_${(n += 1)}`;
    t.footholdId = footholdId;
    t.log = FMT.logFor(footholdId, { create: true });
    t.ctx = { perform: () => true, requestClose: () => {}, requestSkin: () => false };
    t.offers = () => offersOf(t.view, {}).map(o => ({ ...o, command: commandFor(o, t.view) }));
    t.r = new TerminalRenderer({ suggest: true });
    t.r.mount(root, t.ctx);
    t.draw = () => t.r.render(t.view, t.offers(), { footholdId });
    t.draw();
    t.input = root.querySelector('input');
    t.type = (text) => { t.input.value = text; t.input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    t.enter = (text) => { if (text !== undefined) t.type(text); t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
    t.key = (key, extra = {}) => {
        const e = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
        t.input.dispatchEvent(e);
        return e;
    };
    t.lines = () => t.log.lines.map(l => l.map(s => s.text).join('').trimEnd());
    t.since = (at) => t.lines().slice(at);
    /** Answer fetch `i`: 'list' (the desktop or the folder its URL names), 'status:<n>', 'reason:<r>' (403), 'bad', 'network'. */
    t.answer = async (i, how = 'list') => {
        await settle();
        const f = t.fetches[i];
        if (how === 'network') f.reject(new Error('network'));
        else if (how === 'bad') f.resolve({ status: 200, ok: true, json: async () => ({ nothing: true }) });
        else if (how.startsWith('status:')) f.resolve({ status: Number(how.slice(7)), ok: false, json: async () => ({}) });
        else if (how.startsWith('reason:')) f.resolve({ status: 403, ok: false, json: async () => ({ reason: how.slice(7) }) });
        else {
            const contents = /\/container\/proj(\?|$)/.test(f.url) ? PROJECTS : t.items;
            f.resolve({ status: 200, ok: true, json: async () => ({ contents: JSON.parse(JSON.stringify(contents)) }) });
        }
        await settle();
    };
    t.reads = () => t.emits.filter(([name]) => name.startsWith('item_picked_up:')).map(([, d]) => d.itemId);
    t.enter('msfconsole -q');
    t.enter('sessions -i 1');
    assert.equal(t.r.testState().shell, 1, 'in the shell');
    return t;
}
const done = (t) => { try { t.r.unmount(); } catch (e) { /* already */ } };

// ---- fetches ----

test('ls ~ and cd ~/Desktop send no request', async () => {
    const t = setup();
    t.enter('ls ~');
    t.enter('cd ~/Desktop');
    t.enter('pwd');
    await settle();
    await settle();
    assert.equal(t.fetches.length, 0);
    assert.ok(t.lines().some(l => /\/home\/sam\/Desktop$/.test(l)), t.lines().slice(-4).join('\n'));
    done(t);
});

test('cat ~/Desktop/memo.txt: one fetch by the foothold, the text printed, the read applied once', async () => {
    const t = setup();
    const at = t.lines().length;
    t.enter('cat ~/Desktop/memo.txt');
    await settle();
    assert.equal(t.fetches.length, 1);
    await settle();
    assert.equal(t.fetches[0].url, `/break_escape/games/g7/container/web01?foothold=${t.footholdId}`);
    assert.ok(!t.since(at).some(l => /Rota/.test(l)), 'nothing printed before the answer');
    await t.answer(0);
    const said = t.since(at);
    assert.equal(said.filter(l => /cat ~\/Desktop\/memo\.txt$/.test(l)).length, 1, 'echoed once');
    assert.ok(said.includes('Rota for Friday') && said.includes('backup at 02:00'), said.join('\n'));
    assert.deepEqual(t.reads(), ['memo_1']);
    assert.deepEqual(t.opened, ['memo_1']);
    // Again: the list is kept, no second fetch, no second read
    t.enter('cat ~/Desktop/memo.txt');
    await settle();
    await settle();
    assert.equal(t.fetches.length, 1);
    assert.equal(t.lines().filter(l => l === 'Rota for Friday').length, 2);
    assert.deepEqual(t.reads(), ['memo_1']);
    assert.deepEqual(t.opened, ['memo_1']);
    // The shell's history has the line once per run (the run after the answer adds it, the one that asked did not)
    const hist = t.r._shellNow().rec.state.history;
    assert.equal(hist.filter(l => l === 'cat ~/Desktop/memo.txt').length, 2, JSON.stringify(hist));
    t.key('ArrowUp');
    assert.equal(t.input.value, 'cat ~/Desktop/memo.txt');
    done(t);
});

test('a session from another desktop asks with ?from=', async () => {
    const t = setup({ route: { from: 'pc_reception' } });
    t.enter('ls ~/Desktop');
    await settle();
    assert.equal(t.fetches.length, 1);
    await settle();
    assert.equal(t.fetches[0].url, '/break_escape/games/g7/container/web01?from=pc_reception');
    await t.answer(0);
    assert.ok(t.lines().some(l => /memo\.txt/.test(l)));
    done(t);
});

test('one fetch per list: two lines typed before the answer, and Tab then Enter', async () => {
    const t = setup();
    const at = t.lines().length;
    t.enter('ls ~/Desktop');
    t.enter('cat ~/Desktop/plain.txt');
    await settle();
    assert.equal(t.fetches.length, 1);
    await t.answer(0);
    await settle();
    assert.equal(t.fetches.length, 1, 'the held line found the list in');
    assert.ok(t.since(at).includes('nothing to see'), t.since(at).join('\n'));
    done(t);

    const u = setup();
    u.type('cat ~/Desktop/me');
    u.key('Tab');
    await settle();
    assert.equal(u.fetches.length, 1);
    u.enter('cat ~/Desktop/memo.txt');
    await settle();
    assert.equal(u.fetches.length, 1, 'Enter shares the list Tab asked for');
    await u.answer(0);
    await settle();
    assert.equal(u.fetches.length, 1);
    assert.ok(u.lines().includes('Rota for Friday'), u.lines().slice(-5).join('\n'));
    assert.deepEqual(u.reads(), ['memo_1']);
    done(u);
});

test('Tab into a desktop name completes it once the list is in', async () => {
    const t = setup();
    t.type('cat ~/Desktop/me');
    t.key('Tab');
    await settle();
    assert.equal(t.fetches.length, 1);
    await settle();
    assert.ok(t.fetches[0].url.includes('/container/web01'));
    await t.answer(0);
    t.key('Tab');
    assert.equal(t.input.value, 'cat ~/Desktop/memo.txt ');
    await settle();
    assert.equal(t.fetches.length, 1);
    done(t);
});

test('a folder: fetched once when looked into; refused (403) reads as Permission denied', async () => {
    const t = setup();
    t.enter('ls ~/Desktop/Projects');
    await t.answer(0);
    await settle();
    assert.equal(t.fetches.length, 2, 'the folder is asked for after the desktop');
    assert.match(t.fetches[1].url, /\/container\/proj\?foothold=/);
    await t.answer(1);
    assert.ok(t.lines().some(l => /plan\.txt/.test(l)), t.lines().slice(-4).join('\n'));
    done(t);

    const u = setup();
    u.enter('ls ~/Desktop/Projects');
    await u.answer(0);
    await u.answer(1, 'reason:locked');
    assert.equal(u.r.testState().shell, 1, 'a refused folder leaves the shell open');
    assert.ok(u.lines().some(l => /Permission denied/.test(l)), u.lines().slice(-4).join('\n'));
    done(u);
});

test('grep credits only a file it printed a line from', async () => {
    const t = setup();
    t.enter('grep -r phase ~/Desktop');
    await t.answer(0);
    await t.answer(1);
    assert.ok(t.lines().some(l => /plan\.txt:phase one/.test(l)), t.lines().slice(-5).join('\n'));
    assert.deepEqual(t.reads(), ['plan_1']);
    t.enter('grep -rl Rota ~/Desktop');
    await settle();
    assert.deepEqual(t.reads(), ['plan_1'], '-l prints no line of the file');
    done(t);
});

test('a warned file and folder: no folder fetch, nothing printed, no read', async () => {
    const t = setup();
    const at = t.lines().length;
    t.enter('cat ~/Desktop/hr.txt');
    await t.answer(0);
    t.enter('ls ~/Desktop/Private');
    t.enter('grep -r salary ~/Desktop');
    await settle();
    // grep -r fetches Projects (no warning) but never Private
    assert.ok(!t.fetches.some(f => /\/container\/priv_1/.test(f.url)), t.fetches.map(f => f.url).join('\n'));
    const said = t.since(at);
    assert.ok(!said.some(l => /salary list/.test(l)), said.join('\n'));
    assert.ok(said.some(l => /question to answer before it opens/.test(l)), said.join('\n'));
    assert.deepEqual(t.reads(), []);
    assert.deepEqual(t.opened, []);
    done(t);
});

// ---- refused, failed ----

for (const reason of ['no_session', 'expired', 'off', 'not_responding', 'unreachable']) {
    test(`desktop refused (${reason}): the closing line, our note, back at msf; lines typed meanwhile never run`, async () => {
        const t = setup();
        const at = t.lines().length;
        t.enter('cat ~/Desktop/memo.txt');
        t.enter('whoami');
        await t.answer(0, `reason:${reason}`);
        const said = t.since(at);
        assert.ok(said.some(l => /Command shell session 1 closed\.\s+Reason: Died/.test(l)), said.join('\n'));
        assert.ok(said.includes(DESK_CLOSED_TEXTS[reason].replace(/<n>/g, '1')), said.join('\n'));
        assert.ok(said.includes(NOT_RUN_TEXT.replace('<line>', 'whoami')), said.join('\n'));
        assert.ok(!said.includes('sam'), 'whoami never ran');
        assert.equal(t.r.testState().shell, null);
        done(t);
    });
}

for (const how of ['status:500', 'network', 'bad']) {
    test(`a desktop list that does not come (${how}): the failed line, the prompt back, Up gives the line`, async () => {
        const t = setup();
        const at = t.lines().length;
        t.enter('cat ~/Desktop/memo.txt');
        await t.answer(0, how);
        const said = t.since(at);
        assert.ok(said.includes(DESK_FAILED_TEXT), said.join('\n'));
        assert.equal(t.r.testState().shell, 1, 'still in the shell');
        t.key('ArrowUp');
        assert.equal(t.input.value, 'cat ~/Desktop/memo.txt');
        // It runs when tried again
        t.enter();
        await settle();
        assert.equal(t.fetches.length, 2);
        await t.answer(1);
        assert.ok(t.lines().includes('Rota for Friday'));
        done(t);
    });
}

// ---- typed ahead ----

test('lines typed while a list is out: echoed once (a password masked), run in order, history masked, no storage', async () => {
    // jsdom here has an opaque origin: stand in a Storage for each and record every write
    const writes = [];
    const spy = (name) => ({ getItem: () => null, setItem: (k, v) => writes.push([name, k, String(v)]), removeItem: () => {}, clear: () => {}, key: () => null, length: 0 });
    for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { value: spy(name), configurable: true });
    const t = setup();
    const at = t.lines().length;
    t.enter('cat ~/Desktop/memo.txt');
    t.enter('mysql -uroot -pHunter2secret');
    t.enter('echo after');
    const held = t.since(at);
    assert.ok(!held.some(l => /Hunter2secret/.test(l)), held.join('\n'));
    assert.equal(held.filter(l => /mysql -uroot -p/.test(l)).length, 1, 'the held line echoed when typed');
    await t.answer(0);
    const said = t.since(at);
    assert.ok(!said.some(l => /Hunter2secret/.test(l)), said.join('\n'));
    assert.equal(said.filter(l => /mysql -uroot -p/.test(l)).length, 1, 'echoed once');
    assert.equal(said.filter(l => /echo after$/.test(l)).length, 1, 'echoed once');
    const rota = said.indexOf('Rota for Friday');
    const after = said.indexOf('after');
    assert.ok(rota >= 0 && after > rota, said.join('\n'));
    // The shell's history and everything the page can keep hold no password
    const st = t.r._shellNow().rec.state;
    assert.ok(Array.isArray(st.history) && st.history.length >= 3);
    assert.ok(!JSON.stringify(st).includes('Hunter2secret'), JSON.stringify(st.history));
    assert.ok(!JSON.stringify(t.log).includes('Hunter2secret'));
    assert.ok(!JSON.stringify(writes).includes('Hunter2secret'), JSON.stringify(writes));
    // Up brings the line back masked, never the password
    for (let i = 0; i < 4; i += 1) { t.key('ArrowUp'); assert.ok(!t.input.value.includes('Hunter2secret'), t.input.value); }
    done(t);
});

test('Ctrl+C while a list is out drops the waiting lines; the late answer prints and reads nothing', async () => {
    const t = setup();
    t.enter('cat ~/Desktop/memo.txt');
    t.enter('echo later');
    t.key('c', { ctrlKey: true });
    const at = t.lines().length;
    assert.ok(t.lines().slice(-3).some(l => /\^C$/.test(l)), t.lines().slice(-4).join('\n'));
    await t.answer(0);
    assert.deepEqual(t.since(at), [], 'nothing printed after ^C');
    assert.deepEqual(t.reads(), []);
    assert.deepEqual(t.opened, []);
    // The line stopped by Ctrl+C is in the shell's history
    t.key('ArrowUp');
    assert.match(t.input.value, /echo later|cat ~\/Desktop\/memo\.txt/);
    done(t);
});

test('unmount while a list is out: a Not run note for each line, the late answer prints and reads nothing', async () => {
    const t = setup();
    t.enter('cat ~/Desktop/memo.txt');
    t.enter('mysql -pHunter2secret');
    t.r.unmount();
    const said = t.lines();
    assert.ok(said.includes(NOT_RUN_TEXT.replace('<line>', 'cat ~/Desktop/memo.txt')), said.slice(-4).join('\n'));
    assert.ok(said.some(l => l.startsWith('Not run: mysql -p') && !l.includes('Hunter2secret')), said.slice(-4).join('\n'));
    const at = t.lines().length;
    await t.answer(0);
    assert.deepEqual(t.since(at), []);
    assert.deepEqual(t.reads(), []);
});

test('after MAX_FETCHES lists for one line, it runs with the rest unlisted', async () => {
    // A chain of folders, each inside the last, deeper than the limit
    const depth = MAX_FETCHES + 2;
    const t = setup({ items: [{ id: 'f0', type: 'folder', name: 'f0' }] });
    const path = Array.from({ length: depth }, (_, i) => `f${i}`).join('/');
    t.enter(`ls ~/Desktop/${path}`);
    await settle();
    for (let i = 0; i < depth + 4 && i < t.fetches.length; i += 1) {
        const f = t.fetches[i];
        const m = /\/container\/(f\d+)\?/.exec(f.url);
        const next = m ? Number(m[1].slice(1)) + 1 : 0;
        f.resolve({ status: 200, ok: true, json: async () => ({ contents: [{ id: `f${next}`, type: 'folder', name: `f${next}` }] }) });
        await settle();
    }
    await settle();
    assert.equal(t.fetches.length, MAX_FETCHES, 'asked up to the limit, then no more');
    // The line ran once with the rest unlisted: echoed once, and an answer printed below it
    const said = t.lines();
    const echo = said.findIndex(l => l.endsWith(`ls ~/Desktop/${path}`));
    assert.ok(echo >= 0 && said.filter(l => l.endsWith(`ls ~/Desktop/${path}`)).length === 1, said.slice(-4).join('\n'));
    assert.ok(said.length > echo + 1, said.slice(-4).join('\n'));
    assert.ok(said.slice(echo).some(l => /opens at most \d+ desktop folders for one line/.test(l)), said.slice(-4).join('\n'));
    assert.equal(t.r.testState().shell, 1);
    assert.equal(t.input.disabled, false);
    done(t);
});

// ---- hostile ----

test('hostile names and text reach the page as text', async () => {
    const t = setup();
    t.enter('ls ~/Desktop');
    await t.answer(0);
    t.enter('cat ~/Desktop/*.txt');
    await settle();
    t.draw();
    assert.equal(t.root.querySelector('img, b, script'), null, 'no element made from the text');
    assert.equal(window.__pwned, undefined);
    const shown = t.root.textContent;
    assert.ok(shown.includes('<b>bold</b>'), 'the text as typed');
    assert.ok(t.lines().some(l => l.includes('<img src=x')), t.lines().slice(-8).join('\n'));
    done(t);
});

test('a fixed text file cat prints is recorded as a seen card, once, as the desktop reader records it', async () => {
    const t = setup();
    t.enter('cat ~/Desktop/plain.txt');
    await settle();
    await t.answer(0);
    assert.ok(t.lines().includes('nothing to see'));
    assert.deepEqual(window.gameState.wifiCardsSeen, { plain_1: true });
    t.enter('cat ~/Desktop/plain.txt');
    await settle();
    await settle();
    assert.equal(t.emits.filter(([name]) => name === 'wifi_card_seen').length, 1);
    done(t);
});

test('after the desktop is opened from the shell, or the Terminal remounts, the next look fetches the list afresh', async () => {
    const t = setup();
    t.enter('cat ~/Desktop/memo.txt');
    await settle();
    await t.answer(0);
    assert.deepEqual(t.reads(), ['memo_1']);
    t.enter('ls ~/Desktop');
    await settle();
    await settle();
    assert.equal(t.fetches.length, 1, 'kept while nothing changed');
    // The desktop opened from the shell: the player takes memo.txt and a new file lands there
    const sent = [];
    t.ctx.perform = (offer) => { sent.push(offer); return true; };
    t.enter('desktop');
    await settle();
    assert.equal(sent.length, 1, 'the desktop opened');
    t.items = [ITEMS[1], { id: 'new_1', type: 'text_file', name: 'fresh.txt', text: 'just arrived' }];
    let at = t.lines().length;
    t.enter('ls ~/Desktop');
    await settle();
    assert.equal(t.fetches.length, 2, 'one new fetch');
    await t.answer(1);
    let said = t.since(at).join('\n');
    assert.match(said, /fresh\.txt/);
    assert.doesNotMatch(said, /memo\.txt\s*$|memo\.txt /m);
    // One request per list for the line, and the next line keeps it
    t.enter('cat ~/Desktop/fresh.txt');
    await settle();
    await settle();
    assert.equal(t.fetches.length, 2);
    assert.deepEqual(t.reads(), ['memo_1'], 'fresh.txt has no onRead; memo stays credited once');
    assert.deepEqual(t.opened, ['memo_1', 'new_1']);
    // A remount (the Terminal drawn again) asks again too
    t.r.unmount();
    t.r.mount(t.root, t.ctx);
    t.draw();
    t.input = t.root.querySelector('input');
    t.items = [{ id: 'new_2', type: 'text_file', name: 'later.txt', text: 'later still' }];
    at = t.lines().length;
    t.enter('ls ~/Desktop');
    await settle();
    assert.equal(t.fetches.length, 3, 'fetched again after the remount');
    await t.answer(2);
    said = t.since(at).join('\n');
    assert.match(said, /later\.txt/);
    done(t);
});

test('a request that never answers: at the limit it is given up, trying again sends a new one, and the late answer changes nothing', async () => {
    const realSet = globalThis.setTimeout;
    const limits = [];
    globalThis.setTimeout = (fn, ms, ...rest) => (ms === TYPEAHEAD_WAIT_MS ? (limits.push(fn), limits.length) : realSet(fn, ms, ...rest));
    try {
        const t = setup();
        t.enter('cat ~/Desktop/memo.txt');
        await settle();
        assert.equal(t.fetches.length, 1);
        assert.ok(limits.length >= 1, 'the wait has a limit');
        limits.at(-1)();
        assert.ok(t.lines().includes(DESK_FAILED_TEXT), t.lines().slice(-3).join('\n'));
        t.enter('cat ~/Desktop/memo.txt');
        await settle();
        assert.equal(t.fetches.length, 2, 'a new request, not the hung one');
        // The hung one answers late: nothing printed, nothing credited
        const at = t.lines().length;
        await t.answer(0);
        assert.ok(!t.since(at).some(l => /Rota/.test(l)), t.since(at).join('\n'));
        assert.deepEqual(t.reads(), []);
        await t.answer(1);
        assert.ok(t.since(at).includes('Rota for Friday'));
        assert.deepEqual(t.reads(), ['memo_1']);
        // The late answer did not take the new request out of the map: one more line shares nothing stale
        done(t);
    } finally {
        globalThis.setTimeout = realSet;
    }
});

// ---- a NAS and a door controller: no screen, the files are in ~/files ----

const NO_DESKTOP = 'This machine has no desktop. Look round it with ls and cat.';
const OPENING = /Opening the desktop/;

for (const machine of ['nas', 'door_controller']) {
    test(`${machine}: desktop with an empty list fetches it, says one line and opens nothing`, async () => {
        const t = setup({ machine, items: [] });
        const at = t.lines().length;
        t.enter('desktop');
        await settle();
        assert.equal(t.fetches.length, 1);
        assert.equal(t.fetches[0].url, `/break_escape/games/g7/container/web01?foothold=${t.footholdId}`);
        await t.answer(0);
        const said = t.since(at);
        assert.deepEqual(said.slice(1), [NO_DESKTOP], said.join('\n'));
        assert.match(said[0], /desktop$/);
        assert.equal(t.fetches.length, 1);
        assert.equal(t.r.testState().shell, 1);
        done(t);
    });

    test(`${machine}: desktop with files there gets the list and opens as before`, async () => {
        const t = setup({ machine });
        t.enter('desktop');
        await settle();
        assert.equal(t.fetches.length, 1);
        assert.ok(!t.lines().some(l => OPENING.test(l)), 'nothing opens before the list');
        await t.answer(0);
        assert.ok(t.lines().some(l => OPENING.test(l)), t.lines().slice(-4).join('\n'));
        assert.ok(!t.lines().includes(NO_DESKTOP));
        done(t);
    });

    test(`${machine}: desktop with no answer says what ls says`, async () => {
        const t = setup({ machine });
        t.enter('desktop');
        await t.answer(0, 'network');
        assert.equal(t.lines().at(-1), DESK_FAILED_TEXT);
        assert.ok(!t.lines().some(l => OPENING.test(l) || l === NO_DESKTOP));
        done(t);
    });

    test(`${machine}: a file in ~/files is read once, under the key Desktop uses`, async () => {
        const t = setup({ machine });
        t.enter('cat ~/files/memo.txt');
        await t.answer(0);
        t.enter('cat ~/files/memo.txt');
        await settle();
        assert.equal(t.fetches.length, 1);
        assert.deepEqual(t.reads(), ['memo_1']);
        assert.deepEqual(t.opened, ['memo_1']);
        done(t);
    });

    test(`${machine}: an administrator's help points to the msf prompt for saved accounts`, async () => {
        const t = setup({ machine, admin: true });
        t.enter('help');
        assert.equal(t.lines().at(-1), 'This is an administrator session: for its saved accounts screen, type background, then desktop <n>.'.replace('<n>', '1'));
        t.enter('help');
        assert.equal(t.lines().filter(l => l.startsWith('(files here holds')).length, 2, 'help says it every time');
        done(t);
    });
}
