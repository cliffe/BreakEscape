// The door log that opens one name, live play 3 (C): the "one name" rule is said once, in the banner, and each
// sealed row says only "Sealed". After the pick the four others still say "Sealed" and the banner says whose
// entry was opened. The real ops-log screen; base class and ApiClient are stubs (harness as ops-log-own-row).
// Run with: node test/js/ops-log-pick-rows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');

class FakeEl {
    constructor(tag) {
        this.tag = tag; this.children = []; this.parent = null; this.listeners = {}; this.attrs = {};
        this.classes = new Set(); this.style = {}; this.scrollTop = 0; this._text = ''; this.value = ''; this.innerHTMLSets = [];
        const self = this;
        this.classList = {
            add: (...c) => c.forEach(x => self.classes.add(x)),
            remove: (...c) => c.forEach(x => self.classes.delete(x)),
            contains: (c) => self.classes.has(c)
        };
    }
    set className(v) { this.classes = new Set(String(v).split(' ').filter(Boolean)); }
    set textContent(v) { this._text = String(v); this.children = []; this.scrollTop = 0; /* a browser resets the scroll of an emptied box */ }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
    set innerHTML(v) { this.innerHTMLSets.push(v); this.children = []; this._text = ''; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
    focus() { globalThis.__focused = this; }
    appendChild(c) { c.parent = this; this.children.push(c); return c; }
    addEventListener(n, cb) { (this.listeners[n] ||= []).push(cb); }
    fire(n, ev = {}) { (this.listeners[n] || []).forEach(cb => cb({ preventDefault() {}, ...ev })); }
    click() { this.fire('click'); }
    matches(sel) {
        const a = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
        if (a) return this.attrs[a[1]] === a[2];
        if (sel.startsWith('.')) return this.classes.has(sel.slice(1));
        return this.tag === sel;
    }
    all(sel) { const out = []; const walk = (n) => n.children.forEach(c => { if (c.matches(sel)) out.push(c); walk(c); }); walk(this); return out; }
    querySelectorAll(sel) { return this.all(sel); }
    querySelector(sel) { return this.all(sel)[0] || null; }
}
globalThis.document = { createElement: (t) => new FakeEl(t), head: null, getElementById: () => null, get activeElement() { return globalThis.__focused || null; } };
globalThis.window = { gameClock: null };

// A clock that prints like game-clock.js: day-less "HH:MM" or "Tue 07:42"
const pad2 = (n) => String(n).padStart(2, '0');
const clockWith = (day) => ({
    timeParts: (ms) => { const t = Math.floor(ms / 60000); return { day, hours: Math.floor(t / 60) % 24, minutes: t % 60 }; },
    formatStamp(ms) { const p = this.timeParts(ms); const hm = `${pad2(p.hours)}:${pad2(p.minutes)}`; return p.day ? `${p.day} ${hm}` : hm; }
});

// Scripted ApiClient: each call takes the next queued answer (or throws it when it is an Error)
const calls = [];
let queue = [];
globalThis.__api = { logRows: async (id, opts) => { calls.push({ id, opts }); const a = queue.shift(); if (a instanceof Error) throw a; return a; } };

const dir = mkdtempSync(join(tmpdir(), 'ops-log-pick-rows-'));
writeFileSync(join(dir, 'ops-log-rows.js'), read('minigames/ops-log/ops-log-rows.js'));
writeFileSync(join(dir, 'deduction-strings.js'), read('systems/deduction-strings.js'));
writeFileSync(join(dir, 'base.mjs'), `export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; this.gameContainer = c; } start() {} cleanup() {} }`);
writeFileSync(join(dir, 'api.mjs'), `export const ApiClient = globalThis.__api;`);
// the Casebook button (owner point 15) is tested in casebook-peek.test.mjs: no casebook here
writeFileSync(join(dir, 'casebook-peek.mjs'), 'export const makeCasebookPeekButton = () => null;\n');
writeFileSync(join(dir, 'ops-log-minigame.js'), read('minigames/ops-log/ops-log-minigame.js')
    .split(`'../framework/base-minigame.js'`).join(`'./base.mjs'`)
    .split(`'../../api-client.js'`).join(`'./api.mjs'`)
    .split(`'../../systems/deduction-strings.js'`).join(`'./deduction-strings.js'`)
    .split(`'../../ui/casebook-peek.js'`).join(`'./casebook-peek.mjs'`));
const rows = await import(pathToFileURL(join(dir, 'ops-log-rows.js')).href);
const { OpsLogMinigame, clearOpsLogCache } = await import(pathToFileURL(join(dir, 'ops-log-minigame.js')).href);

const H = 3600000;
const seed = (id, at, extra = {}) => ({ id, at, event: 'BADGE', as: 'Maya Okafor', where: 'Lobby door', result: 'OK', detail: '-', ...extra });
const mine = (id, extra = {}) => ({ id, elapsedMs: H, event: 'SIGN_IN_FAIL', as: 'j.price', where: 'Reception PC', result: 'FAIL', detail: '-', own: true, ...extra });
const emitted = [];
globalThis.__api.logRead = async () => {};
globalThis.fetch = async () => ({ ok: true, json: async () => ({}) });
window.gameScenario = { social: { trackLogReads: false } };
window.eventDispatcher = { emit: (...a) => emitted.push(a), on() {}, off() {} };
const settle = () => new Promise(r => setTimeout(r, 0));

const PEOPLE = [['ash', 'Ash Morrow'], ['grace', 'Grace'], ['cole', 'Cole Brennan'], ['dara', 'Dara Okafor'], ['eve', 'Eve Lindqvist']];
const sealedRows = () => PEOPLE.map(([suspect, name], i) => ({ id: `sealed_${i + 1}`, suspect, name, sealed: true }));
const openedRows = (pick) => PEOPLE.map(([suspect, name], i) => (suspect === pick
    ? { id: `seed_${i + 1}`, at: 'Mon 22:25', event: 'badge_swipe', as: suspect, result: 'ok', note: 'Slipway gate', suspect, name, opened: true, found: 'down at the slipway' }
    : { id: `sealed_${i + 1}`, suspect, name, sealed: true }));

async function open(rows) {
    clearOpsLogCache();
    window.gameState = { globalVariables: {} };
    queue = [{ rev: 'r1', title: 'Door controller', rows }];
    const m = new OpsLogMinigame(new FakeEl('div'), { sprite: { scenarioData: { id: 'slip_log', minigameData: { logSource: 'door_controller' } } } });
    m.start();
    await settle();
    return m;
}
const banner = (m) => m.gameContainer.all('.ol-pick-intro')[0].textContent;
// the line of each sealed row (the opened row has its own lines)
const lines = (m) => m.gameContainer.all('li').filter((li) => li.attrs['data-state'] === 'sealed').map((li) => li.all('.ol-pick-line')[0].textContent);

test('sealed: the rule once in the banner, each row just "Sealed"', async () => {
    const m = await open(sealedRows());
    assert.equal(banner(m), 'This log opens one name only. Once you open an entry, the others stay sealed.');
    assert.deepEqual(lines(m), ['Sealed', 'Sealed', 'Sealed', 'Sealed', 'Sealed']);
});

test('after the pick: the four others say "Sealed", the banner says whose entry was opened', async () => {
    const m = await open(openedRows('grace'));
    assert.equal(banner(m), "You opened Grace's entry. The others stay sealed.");
    assert.deepEqual(lines(m), ['Sealed', 'Sealed', 'Sealed', 'Sealed']);
});
