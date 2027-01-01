// The player's own sign-in row (own: true) in the ops log viewer: the YOU tag, the detail line and the
// free flag. Run with: node test/js/ops-log-own-row.test.mjs
// Harness copy list as ops-log-viewer.test.mjs: ops-log/ops-log-rows.js, ops-log/ops-log-minigame.js and systems/deduction-strings.js,
// with the base class and ApiClient replaced by stubs.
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

const dir = mkdtempSync(join(tmpdir(), 'ops-log-own-row-'));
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
// s1 is a wrong row, s2 the anomaly, a1 the player's own
const list = () => [seed('s1', 'Mon 23:58'), seed('s2', 'Tue 02:14'), mine('a1')];
const DATA = {
    anomaly: { rowId: 's2' },
    flagActions: [{ type: 'set_global', key: 'found_night_swipe', value: true }],
    completionActions: [{ type: 'complete_task', taskId: 't_log' }]
};
const BURN = 'ops_flag_burned:door_controller';
const OWN_LINE = "That's your own sign-in. Flagging it costs nothing.";

// Everything the viewer could do to the game or the server is recorded here
const set = [], done = [], requests = [], emitted = [];
globalThis.__api.logRead = async (...a) => { requests.push(['logRead', ...a]); };
globalThis.fetch = async (...a) => { requests.push(['fetch', ...a]); return { ok: true, json: async () => ({}) }; };
window.gameScenario = { social: { trackLogReads: false } };
window.eventDispatcher = { emit: (...a) => emitted.push(a), on() {}, off() {} };
window.npcConversationStateManager = { broadcastGlobalVariableChange: (...a) => emitted.push(a) };

const settle = () => new Promise(r => setTimeout(r, 0));
async function open({ rows = list(), data = DATA } = {}) {
    clearOpsLogCache();
    set.length = done.length = 0;
    window.gameState = { globalVariables: {} };
    window.npcManager = { setGlobalVariable: (k, v) => { set.push([k, v]); window.gameState.globalVariables[k] = v; } };
    window.objectivesManager = { completeTask: (t) => done.push(t) };
    queue = [{ rev: 'r1', title: 'Door controller', rows }];
    const m = new OpsLogMinigame(new FakeEl('div'), { sprite: { scenarioData: { id: 'security_log_pc', minigameData: { logSource: 'door_controller', ...data } } } });
    m.start();
    await settle();
    calls.length = requests.length = emitted.length = 0;
    return m;
}
const root = (m) => m.gameContainer;
const bodyRows = (m) => root(m).all('tr').filter(r => r.attrs['data-row-id']);
const rowEl = (m, id) => bodyRows(m).find(r => r.attrs['data-row-id'] === id);
const part = (m, name) => root(m).querySelector(`[data-ops-log="${name}"]`);
const tags = (el) => el.all('[data-ops-log="own-tag"]');
const btn = (m, action) => root(m).all('button').find(b => b.attrs['data-action'] === action);
const note = (m) => part(m, 'flag-note');
const flagRow = (m, id) => { rowEl(m, id).click(); btn(m, 'flag').click(); };
const confirm = (m) => btn(m, 'flag-confirm').click();
const flagged = (m) => bodyRows(m).filter(r => r.attrs['data-flagged'] === 'true').map(r => r.attrs['data-row-id']);
const nothingHappened = () => {
    assert.deepEqual(set, [], 'no global set');
    assert.deepEqual(done, [], 'no task completed');
    assert.deepEqual(window.gameState.globalVariables, {});
    assert.deepEqual(emitted, [], 'nothing broadcast');
    assert.deepEqual([calls, requests], [[], []], 'no request');
};

test('the YOU tag is on rows with own === true and no others', async () => {
    const m = await open({ rows: [seed('s1', '07:12'), mine('a1'), mine('t', { own: 'true' }), mine('n', { own: 1 }), mine('f', { own: false })] });
    assert.deepEqual(bodyRows(m).filter(r => tags(r).length).map(r => r.attrs['data-row-id']), ['a1']);
    assert.deepEqual(bodyRows(m).filter(r => r.attrs['data-own'] === 'true').map(r => r.attrs['data-row-id']), ['a1']);
    const cell = rowEl(m, 'a1').all('td')[2];
    assert.deepEqual(tags(cell).map(t => t.textContent), ['YOU'], 'in the IDENTITY cell');
    assert.equal(tags(root(m)).length, 1);
});

test('the detail panel says it is your own sign-in, only for an own row', async () => {
    const m = await open();
    rowEl(m, 'a1').click();
    assert.equal(part(m, 'own-note').textContent, 'This is your own sign-in attempt.');
    rowEl(m, 's1').click();
    assert.equal(part(m, 'own-note'), null);
    const loose = await open({ rows: [mine('t', { own: 'true' })] });
    rowEl(loose, 't').click();
    assert.equal(part(loose, 'own-note'), null);
});

for (const burnOnWrongFlag of [false, true]) {
    test(`flagging your own row shows one line and costs nothing (burnOnWrongFlag ${burnOnWrongFlag})`, async () => {
        const m = await open({ data: { ...DATA, burnOnWrongFlag } });
        flagRow(m, 'a1');
        assert.equal(btn(m, 'flag-confirm'), undefined, 'no confirm step');
        assert.equal(btn(m, 'flag-cancel'), undefined);
        assert.deepEqual(root(m).all('[data-ops-log="flag-note"]').map(n => n.textContent), [OWN_LINE]);
        assert.equal(part(m, 'live').textContent, OWN_LINE, 'announced');
        assert.equal(m._burned, false);
        assert.ok(btn(m, 'flag'), 'the log is not locked');
        assert.deepEqual(flagged(m), []);
        nothingHappened();
        btn(m, 'flag').click(); // again: the same
        assert.equal(note(m).textContent, OWN_LINE);
        nothingHappened();
        rowEl(m, 's1').click();
        assert.equal(note(m), null, 'the line does not follow to another row');
    });

    test(`the right row still wins after an own-row flag (burnOnWrongFlag ${burnOnWrongFlag})`, async () => {
        const m = await open({ data: { ...DATA, burnOnWrongFlag } });
        flagRow(m, 'a1');
        assert.equal(note(m).textContent, OWN_LINE);
        flagRow(m, 's2');
        confirm(m);
        assert.deepEqual(flagged(m), ['s2']);
        assert.equal(note(m).textContent, 'FLAGGED');
        assert.deepEqual(set, [['found_night_swipe', true]]);
        assert.deepEqual(done, ['t_log']);
    });
}

test('an armed confirm does not burn or run anything if its row is your own', async () => {
    const m = await open({ data: { ...DATA, burnOnWrongFlag: true } });
    rowEl(m, 'a1').click();
    m._confirmFlag('a1'); // the second guard, behind the button
    assert.equal(note(m).textContent, OWN_LINE);
    assert.equal(m._burned, false);
    nothingHappened();
});

test('a wrong flag on another row behaves as before: confirm, then NOT THIS ONE or the burn', async () => {
    const m = await open();
    flagRow(m, 'a1');
    assert.equal(note(m).textContent, OWN_LINE);
    flagRow(m, 's1');
    assert.equal(note(m).attrs['data-state'], 'confirm');
    confirm(m);
    assert.equal(note(m).textContent, 'NOT THIS ONE');
    nothingHappened();

    const burning = await open({ data: { ...DATA, burnOnWrongFlag: true } });
    flagRow(burning, 'a1');
    assert.equal(note(burning).textContent, OWN_LINE);
    flagRow(burning, 's1');
    confirm(burning);
    assert.equal(note(burning).attrs['data-state'], 'burned');
    assert.equal(btn(burning, 'flag'), undefined);
    assert.deepEqual(set, [[BURN, true]]);
    assert.deepEqual(done, []);
});

test('the anomaly row is flagged normally even if it carries own', async () => {
    const m = await open({ rows: [seed('s1', '07:12'), mine('s2')] });
    assert.equal(tags(rowEl(m, 's2')).length, 1, 'tagged, yet still the right row');
    flagRow(m, 's2');
    confirm(m);
    assert.deepEqual(flagged(m), ['s2']);
});

test('hostile text in an own row reaches the page as text only', async () => {
    const evil = (k) => `<img src=x onerror=alert('${k}')>`;
    const row = mine(evil('id'), { event: evil('event'), as: evil('as'), where: evil('where'), result: evil('result'), detail: evil('detail'), own: true });
    const m = await open({ rows: [row] });
    const tr = bodyRows(m)[0];
    const who = tr.all('td')[2];
    assert.equal(who.textContent, `${evil('as')} YOU`);
    assert.equal(who.children.length, 1, 'only the tag element');
    assert.equal(who.children[0].textContent, 'YOU');
    tr.click();
    const values = part(m, 'detail-grid').all('div').filter(d => d.attrs['data-field']);
    assert.equal(values.find(v => v.attrs['data-field'] === 'IDENTITY').textContent, evil('as'));
    for (const v of values) assert.equal(v.children.length, 0);
    assert.equal(part(m, 'own-note').textContent, 'This is your own sign-in attempt.');
    btn(m, 'flag').click();
    assert.equal(note(m).textContent, OWN_LINE, 'the line never quotes the row');
    assert.equal(root(m).all('img').length, 0);
    for (const el of [root(m), ...root(m).all('div'), ...root(m).all('td'), ...root(m).all('span')]) assert.ok(el.innerHTMLSets.every(v => v === ''));
});
