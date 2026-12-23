// vm_launched event (backlog 33): the vm-launcher emits `vm_launched` and `vm_launched:<stationId>`
// once per open, in Hacktivity mode only, when the player clicks the console link or clicks into
// the panel iframe. Standalone, released sets and refused panel URLs emit nothing.
//
// Run with: node test/js/vm-launched-event.test.mjs
import test from 'node:test';
import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

globalThis.window = {};
globalThis.document = { querySelector: () => null };

// Real minigame module, stubbed siblings. The base stub records addEventListener calls and
// removes them in cleanup(), as the real base class does.
const root = mkdtempSync(join(tmpdir(), 'vm-launched-'));
const mg = join(root, 'minigames');
mkdirSync(join(mg, 'vm-launcher'), { recursive: true });
mkdirSync(join(mg, 'framework'));
mkdirSync(join(root, 'utils'));
writeFileSync(join(root, 'package.json'), '{"type":"module"}');
writeFileSync(join(mg, 'framework', 'base-minigame.js'), `export class MinigameScene {
    constructor() {}
    addEventListener(target, type, fn, opts) {
        (this.eventListeners ||= []).push({ target, type, fn, opts });
        target.addEventListener(type, fn, opts);
    }
    cleanup() {
        for (const l of this.eventListeners || []) l.target.removeEventListener(l.type, l.fn, l.opts);
        this.eventListeners = [];
    }
}
`);
writeFileSync(join(root, 'utils', 'helpers.js'), 'export function makeDraggable() {}\n');
writeFileSync(join(root, 'utils', 'escape-html.js'), readFileSync(join(js, 'utils/escape-html.js'), 'utf8'));
writeFileSync(join(root, 'utils', 'pc-monitor.js'), readFileSync(join(js, 'utils/pc-monitor.js'), 'utf8'));
writeFileSync(join(root, 'utils', 'scroll-cue.js'), readFileSync(join(js, 'utils/scroll-cue.js'), 'utf8'));
writeFileSync(join(mg, 'vm-launcher', 'vm-launcher-minigame.js'),
    readFileSync(join(js, 'minigames/vm-launcher/vm-launcher-minigame.js'), 'utf8'));
const { VmLauncherMinigame } = await import(pathToFileURL(join(mg, 'vm-launcher', 'vm-launcher-minigame.js')).href);

const PANEL = 'https://panel.example/vm';

// A fresh DOM and a recording dispatcher per test. Returns the pieces the tests poke at.
function setup() {
    const dom = new JSDOM('<!doctype html><body></body>');
    const win = dom.window;
    const emitted = [];
    win.eventDispatcher = { emit: (name, payload) => emitted.push({ name, payload }) };
    win.currentPlayerRoom = 'server_room';
    win.breakEscapeConfig = {};
    globalThis.window = win;
    globalThis.document = win.document;
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
    return { win, emitted };
}

function launcher(win, extra = {}) {
    const s = Object.create(VmLauncherMinigame.prototype);
    Object.assign(s, {
        hacktivityMode: true,
        gameId: 42,
        vm: { title: 'kali' },
        vmPanelUrl: PANEL,
        vmPanelRefused: false,
        vmSetReleased: false,
        flagNote: '',
        params: { stationId: 'research_pc' },
        gameContainer: win.document.body
    }, extra);
    return s;
}

// Build the link-path display into the document and return its console anchor.
function linkDisplay(s, win) {
    const box = win.document.createElement('div');
    box.appendChild(s.buildVmDisplay());
    win.document.body.appendChild(box);
    const a = box.querySelector('a.vm-action-btn');
    // jsdom has no navigation; keep the click inert.
    box.addEventListener('click', (e) => e.preventDefault());
    return a;
}

const click = (win, el) => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
const tick = () => new Promise((r) => setTimeout(r, 5));

test('a console link click emits vm_launched and vm_launched:<station> with the payload', () => {
    const { win, emitted } = setup();
    const s = launcher(win);
    click(win, linkDisplay(s, win));
    assert.deepEqual(emitted.map((e) => e.name), ['vm_launched', 'vm_launched:research_pc']);
    const expected = { vmTitle: 'kali', stationId: 'research_pc', roomId: 'server_room', via: 'console_link' };
    assert.deepEqual(emitted[0].payload, expected);
    assert.deepEqual(emitted[1].payload, expected);
});

test('a second click on the link emits nothing more', () => {
    const { win, emitted } = setup();
    const a = linkDisplay(launcher(win), win);
    click(win, a);
    click(win, a);
    assert.equal(emitted.length, 2, 'both names once, nothing on the second click');
});

test('no stationId: only the plain event, with nulls where data is missing', () => {
    const { win, emitted } = setup();
    delete win.currentPlayerRoom;
    const s = launcher(win, { params: {}, vm: null });
    s.markVmLaunched('console_link');
    assert.deepEqual(emitted.map((e) => e.name), ['vm_launched']);
    assert.deepEqual(emitted[0].payload, { vmTitle: null, stationId: undefined, roomId: null, via: 'console_link' });
});

test('clicking into the panel iframe emits with via panel', async () => {
    const { win, emitted } = setup();
    const s = launcher(win);
    s.buildUI();
    const iframe = win.document.querySelector('iframe');
    assert.ok(iframe, 'iframe built');
    iframe.focus();
    win.dispatchEvent(new win.Event('blur'));
    await tick();
    assert.deepEqual(emitted.map((e) => e.name), ['vm_launched', 'vm_launched:research_pc']);
    assert.equal(emitted[0].payload.via, 'panel');
    // a later blur does not emit again
    win.dispatchEvent(new win.Event('blur'));
    await tick();
    assert.equal(emitted.length, 2);
});

test('a blur while something else has focus emits nothing', async () => {
    const { win, emitted } = setup();
    const s = launcher(win);
    s.buildUI();
    const iframe = win.document.querySelector('iframe');
    assert.ok(iframe, 'iframe built, so the blur listener is registered');
    const other = win.document.createElement('button');
    win.document.body.appendChild(other);
    iframe.focus();
    other.focus();
    assert.equal(win.document.activeElement, other);
    win.dispatchEvent(new win.Event('blur'));
    await tick();
    assert.equal(emitted.length, 0);
});

test('a blur, then cleanup and iframe detach before the timeout, emits nothing', async () => {
    const { win, emitted } = setup();
    const s = launcher(win);
    s.buildUI();
    const iframe = win.document.querySelector('iframe');
    iframe.focus();
    win.dispatchEvent(new win.Event('blur'));
    s.cleanup();
    iframe.remove();
    await tick();
    assert.equal(emitted.length, 0);
});

test('a blur with the iframe still focused, then cleanup only, emits nothing', async () => {
    const { win, emitted } = setup();
    const s = launcher(win);
    s.buildUI();
    const iframe = win.document.querySelector('iframe');
    iframe.focus();
    win.dispatchEvent(new win.Event('blur'));
    s.cleanup();
    assert.equal(win.document.activeElement, iframe, 'focus is still in the iframe');
    await tick();
    assert.equal(emitted.length, 0);
});

test('standalone mode emits nothing from either path', async () => {
    const { win, emitted } = setup();
    const s = launcher(win, { hacktivityMode: false });
    s.buildUI();
    assert.equal(win.document.querySelector('iframe'), null, 'no panel iframe in standalone mode');
    win.dispatchEvent(new win.Event('blur'));
    click(win, win.document.body);
    s.markVmLaunched('console_link');
    s.markVmLaunched('panel');
    await tick();
    assert.equal(emitted.length, 0);
});

test('a released VM set emits nothing', async () => {
    const { win, emitted } = setup();
    const s = launcher(win, { vmSetReleased: true });
    s.buildUI();
    assert.equal(win.document.querySelector('iframe'), null, 'no panel iframe once released');
    assert.equal(win.document.querySelector('a.vm-action-btn[target]'), null, 'no console link once released');
    win.dispatchEvent(new win.Event('blur'));
    s.markVmLaunched('panel');
    s.markVmLaunched('console_link');
    await tick();
    assert.equal(emitted.length, 0);
});

test('a refused panel URL emits nothing', async () => {
    const { win, emitted } = setup();
    const s = launcher(win, { vmPanelUrl: null, vmPanelRefused: true });
    s.buildUI();
    assert.equal(win.document.querySelector('iframe'), null, 'no panel iframe for a refused URL');
    assert.equal(win.document.querySelector('a.vm-action-btn[target]'), null, 'no console link for a refused URL');
    win.dispatchEvent(new win.Event('blur'));
    s.markVmLaunched('console_link');
    s.markVmLaunched('panel');
    await tick();
    assert.equal(emitted.length, 0);
});

test('cleanup removes the window blur listener', () => {
    const { win } = setup();
    const added = [];
    const removed = [];
    const origAdd = win.addEventListener.bind(win);
    const origRemove = win.removeEventListener.bind(win);
    win.addEventListener = (t, f, o) => { added.push(t); origAdd(t, f, o); };
    win.removeEventListener = (t, f, o) => { removed.push(t); origRemove(t, f, o); };
    const s = launcher(win);
    s.buildUI();
    assert.ok(added.includes('blur'), 'blur registered through addEventListener');
    s.cleanup();
    assert.ok(removed.includes('blur'), 'blur removed on cleanup');
});
