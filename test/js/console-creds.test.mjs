// `creds` in the Terminal: the Captured passwords rows, shown where that list shows them, never as text.
// Run with: node test/js/console-creds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const tmp = mkdtempSync(join(tmpdir(), 'console-creds-'));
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
const { TerminalRenderer, credsRows } = await load('network-view-terminal.js');
const { offers: offersOf } = await load('view-controls.js');
const { commandFor } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');
const { MASKED_SECRET } = await load('cli-gen/framework-console.js');

const SECRET = 'Tr0ub4dor&3';
const HOSTILE = '<img src=x onerror="window.__pwned=1">';
const view = () => JSON.parse(JSON.stringify({ ...loadFixture('swept_hosts').footholds[0], techniques: loadFixture('techniques').techniques }));
let n = 0;
const flush = () => new Promise(r => setTimeout(r, 0));

function setup(readCreds, extra = {}) {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const footholdId = `creds_${(n += 1)}`;
    FMT.logFor(footholdId, { create: true });
    const t = { root, footholdId, calls: [] };
    const v = view();
    t.r = new TerminalRenderer({ readCreds, ...extra });
    t.r.mount(root, { perform: (o) => t.calls.push(o), requestClose() {}, requestSkin() { return false; } });
    t.r.render(v, offersOf(v, {}).map(o => ({ ...o, command: commandFor(o, v) })), { footholdId });
    t.input = root.querySelector('input');
    t.enter = async (text) => {
        t.input.value = text;
        t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await flush();
        await flush();
    };
    t.lines = () => [...root.querySelectorAll('.network-term-line-out')];
    t.text = () => t.lines().map(e => e.textContent).join('\n');
    return t;
}

const rows = [
    { id: 'a', value: SECRET, source: 'captured', where: 'Phish page', owner: 'R. Patel' },
    { id: 'b', value: 'x'.repeat(201), source: 'found', where: 'Too long' },
    { id: 'c', value: '', source: 'found', where: 'Empty' },
    { id: 'd', value: 'pw2', source: 'cracked', where: HOSTILE, owner: HOSTILE }
];

test('creds rows are the ones the Captured passwords list draws', () => {
    const out = credsRows(rows);
    assert.deepEqual(out.map(r => r.where), ['Phish page', HOSTILE]);
    assert.deepEqual(credsRows(null), []);
});

test('creds reads the store once and draws each row its list shows, the value by attribute only', async () => {
    let asked = 0;
    const t = setup(async () => { asked += 1; return rows; });
    await t.enter('msfconsole');
    await t.enter('creds');
    assert.equal(asked, 1);
    assert.equal(t.calls.length, 0, 'creds sends no offer');
    const cells = [...t.root.querySelectorAll('.network-term-secret')];
    assert.deepEqual(cells.map(c => c.dataset.value), [SECRET, 'pw2'], 'readable where the list shows it');
    for (const c of cells) assert.equal(c.textContent, '', 'never as text');
    const text = t.text();
    assert.ok(!text.includes(SECRET), 'not in the page text');
    assert.ok(text.includes('R. Patel') && text.includes('Phish page'));
    assert.ok(!text.includes('Too long') && !text.includes('Empty'), 'rows the list drops are dropped');
    // the log, the test state and the history hold no value
    const log = FMT.logFor(t.footholdId);
    assert.ok(!JSON.stringify(log.lines).includes(SECRET));
    assert.ok(JSON.stringify(log.lines).includes(MASKED_SECRET));
    assert.ok(!JSON.stringify(t.r.testState()).includes(SECRET));
    assert.deepEqual(t.r.history, ['msfconsole', 'creds']);
});

test('a hostile owner or where is drawn as text only', async () => {
    window.__pwned = 0;
    const t = setup(async () => rows);
    await t.enter('msfconsole');
    await t.enter('creds');
    assert.equal(t.root.querySelectorAll('img').length, 0);
    assert.ok(t.text().includes('<img'), t.text());
    assert.equal(window.__pwned, 0);
});

test('empty and failed each say what to do next; loading comes first', async () => {
    const e = setup(async () => []);
    await e.enter('msfconsole');
    await e.enter('creds');
    const et = e.text();
    assert.match(et, /Reading the credentials store/);
    assert.match(et, /type creds again/);
    const f = setup(async () => { throw new Error('offline'); });
    await f.enter('msfconsole');
    await f.enter('creds');
    assert.match(f.text(), /Type creds to try again/);
    assert.equal(f.root.querySelectorAll('.network-term-secret').length, 0);
});

test('a redraw after a skin switch draws the same value from the kept log line', async () => {
    const t = setup(async () => rows.slice(0, 1));
    await t.enter('msfconsole');
    await t.enter('creds');
    t.r.unmount();
    const again = new TerminalRenderer({ readCreds: async () => [] });
    again.mount(t.root, { perform() {}, requestClose() {}, requestSkin() { return false; } });
    const v = view();
    again.render(v, offersOf(v, {}), { footholdId: t.footholdId });
    assert.deepEqual([...t.root.querySelectorAll('.network-term-secret')].map(c => c.dataset.value), [SECRET]);
});

test('the stylesheet draws the value from the attribute', () => {
    const css = readFileSync(join(here, '../../public/break_escape/css/network-view-minigame.css'), 'utf8');
    assert.match(css, /\.network-term-secret::before\s*\{\s*content:\s*attr\(data-value\)/);
});

test('the scene reads creds through the existing Captured passwords request, screen signin, and hands it in', async () => {
    const scene = readFileSync(join(js, 'minigames/network-view/network-view-minigame.js'), 'utf8');
    assert.match(scene, /new TerminalRenderer\(\{ readCreds: readCapturedPasswords, heldHashes: countHeldHashes \}\)/);
    assert.match(scene, /loadCapturedPasswords\(\{ screen: 'signin' \}\)/);
    assert.match(scene, /capturedPasswordsEnabled\('signin'\)/);
    // the request it makes: GET /captured_passwords?screen=signin, no new route
    const UI = await import(pathToFileURL(join(js, 'ui/captured-passwords.js')).href);
    const asked = [];
    const api = { get: async (url) => { asked.push(url); return { rows: [{ id: 'a', value: SECRET, source: 'captured', where: 'W' }] }; } };
    const answer = await UI.loadCapturedPasswords({ screen: 'signin' }, { ApiClient: api, stateSync: null });
    assert.deepEqual(asked, ['/captured_passwords?screen=signin']);
    assert.equal(credsRows(answer.rows)[0].value, SECRET);
});

test('with no reader the renderer says the store could not be read', async () => {
    const t = setup(undefined);
    await t.enter('msfconsole');
    await t.enter('creds');
    assert.match(t.text(), /Type creds to try again/);
});

// LF2: the count of held, uncracked hashes comes through the renderer option heldHashes(); never a hash
test('creds adds one note with the count of uncracked hashes the scene hands in, and none without it', async () => {
    const plain = setup(async () => rows);
    await plain.enter('msfconsole');
    await plain.enter('creds');
    assert.ok(!/password hash/.test(plain.text()));
    const two = setup(async () => rows, { heldHashes: () => 2 });
    await two.enter('msfconsole');
    await two.enter('creds');
    const lines = two.lines().map(e => e.textContent);
    assert.equal(lines.filter(l => /password hash/.test(l)).length, 1);
    assert.ok(lines.includes('You hold 2 captured password hashes that are not cracked yet. Your capture log opens the cracker.'), lines.join('\n'));
    // The rows still carry their own values with the note below them
    assert.deepEqual([...two.root.querySelectorAll('.network-term-secret')].map(c => c.dataset.value), [SECRET, 'pw2']);
    const one = setup(async () => [], { heldHashes: () => 1 });
    await one.enter('msfconsole');
    await one.enter('creds');
    assert.match(one.text(), /type creds again[\s\S]*You hold 1 captured password hash that is not cracked yet\./);
    const failed = setup(async () => { throw new Error('offline'); }, { heldHashes: () => { throw new Error('no keyring'); } });
    await failed.enter('msfconsole');
    await failed.enter('creds');
    assert.match(failed.text(), /Type creds to try again/);
    assert.ok(!/password hash/.test(failed.text()));
    for (const bad of [-1, 1.5, NaN, '3']) {
        const b = setup(async () => [], { heldHashes: () => bad });
        await b.enter('msfconsole');
        await b.enter('creds');
        assert.ok(!/password hash/.test(b.text()), String(bad));
    }
});
