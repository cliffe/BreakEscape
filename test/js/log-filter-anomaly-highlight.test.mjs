// Log filter minigame: which rows are marked as the anomaly (EQ15, final_R1).
// Run with: bin/test-js test/js/log-filter-anomaly-highlight.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const WRITE_GLOBAL_STUB = 'export const writeGlobal = (n, v) => { const g = window.gameState.globalVariables; g[n] = v; (globalThis.__written ||= []).push([n, v]); return { changed: true }; };';
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

// Minimal DOM: enough for the minigame's render paths
class FakeEl {
    constructor(tag) {
        this.tag = tag; this.children = []; this.parent = null; this.listeners = {};
        this.classes = new Set(); this.style = {}; this._text = '';
        const self = this;
        this.classList = {
            add: (...c) => c.forEach(x => self.classes.add(x)),
            remove: (...c) => c.forEach(x => self.classes.delete(x)),
            toggle: (c, on) => { (on === undefined ? !self.classes.has(c) : on) ? self.classes.add(c) : self.classes.delete(c); },
            contains: (c) => self.classes.has(c)
        };
    }
    set textContent(v) { this._text = String(v); this.children = []; }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(' '); }
    set innerHTML(v) { this.children = []; this._text = ''; }
    appendChild(c) { if (c.parent) c.remove(); c.parent = this; this.children.push(c); return c; }
    insertBefore(c, ref) { if (c.parent) c.remove(); c.parent = this; const i = this.children.indexOf(ref); this.children.splice(i < 0 ? this.children.length : i, 0, c); return c; }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); this.parent = null; }
    addEventListener(n, cb) { (this.listeners[n] ||= []).push(cb); }
    click() { (this.listeners.click || []).forEach(cb => cb()); }
    matches(sel) { return sel.split(',').map(s => s.trim()).some(s => s.startsWith('.') && this.classes.has(s.slice(1))); }
    querySelectorAll(sel) { const out = []; const walk = (n) => n.children.forEach(c => { if (c.matches(sel)) out.push(c); walk(c); }); walk(this); return out; }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
globalThis.document = { createElement: (t) => new FakeEl(t), createTextNode: (t) => { const e = new FakeEl('#text'); e._text = t; return e; } };
globalThis.window = { gameState: { globalVariables: {} } };

const base = dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } start() {} cleanup() {} complete() {} }');
let src = readFileSync(join(js, 'minigames/log-filter/log-filter-minigame.js'), 'utf8');
src = src.split(`'../framework/base-minigame.js'`).join(`'${base}'`)
         .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
         .split(`'../../utils/scroll-cue.js'`).join(`'${dataUrl('export const attachScrollCue = () => ({ update() {}, destroy() {}, cue: null });')}'`)
    .split(`'../../systems/global-writer.js'`).join(`'${dataUrl(WRITE_GLOBAL_STUB)}'`);
const { LogFilterMinigame } = await import(dataUrl(src));


function table(data) {
    globalThis.window.gameState.globalVariables = {};
    const m = new LogFilterMinigame(new FakeEl('div'), { sprite: { scenarioData: { minigameData: data } } });
    m._dom.body = new FakeEl('div');
    m._dom.logPane = new FakeEl('div');
    m._renderLogTable(m._dom.logPane);
    return m._dom.logPane.querySelectorAll('.lf-log-row');
}
const rows = [
    { timestamp: '19:15', user: 'I. Marsh', ip: 'GARDEN', country: 'UK', mfa: 'YES', result: 'ACCEPT' },
    { timestamp: '19:40', user: 'STAFF 07', ip: 'FRONT DESK', country: 'UK', mfa: 'YES', result: 'ACCEPT' },
    { timestamp: '19:40', user: 'STAFF 07', ip: 'CELLAR', country: 'UK', mfa: 'YES', result: 'ACCEPT' }
];
const lit = (trs) => trs.filter(r => r.classes.has('lf-anomaly-row')).length;

// EQ15 (final_R1): an anomaly written with `user` (no `account`) over explicit logEntries that carry
// `user` compared undefined === undefined, so every row was marked as the anomaly.
test('EQ15: a user-keyed anomaly over user-keyed entries marks only its own row', () => {
    const trs = table({ logType: 'vpn', logEntries: rows,
        anomaly: { user: 'STAFF 07', ip: 'CELLAR', country: 'UK', mfa: 'YES', result: 'ACCEPT', timestamp: '19:40' } });
    assert.equal(trs.length, 3);
    assert.equal(lit(trs), 1);
    assert.ok(trs[2].classes.has('lf-anomaly-row'));
});

test('EQ15: an anomaly with no account, user, status or sourceIp marks no row', () => {
    assert.equal(lit(table({ logType: 'vpn', logEntries: rows, anomaly: { timestamp: '19:40' } })), 0);
});

// Unchanged shapes (non-case missions): an account-keyed anomaly matches by account, and by
// status + sourceIp when the entries carry those.
test('an account-keyed anomaly still marks its own rows only', () => {
    const entries = [
        { account: 'a.one', sourceIp: '10.0.0.1', status: 'CLOSED' },
        { account: 'c.ellison', sourceIp: '10.2.4.12', status: 'ACTIVE' },
        { account: 'b.two', sourceIp: '10.0.0.2', status: 'CLOSED' }
    ];
    const trs = table({ logType: 'ics_rdp', logEntries: entries, anomaly: { account: 'c.ellison', sourceIp: '10.2.4.12', status: 'ACTIVE' } });
    assert.deepEqual(trs.map(r => r.classes.has('lf-anomaly-row')), [false, true, false]);
});

test('status and sourceIp still match an anomaly row that has another account', () => {
    const entries = [
        { account: 'a.one', sourceIp: '10.0.0.1', status: 'CLOSED' },
        { account: 'other', sourceIp: '10.2.4.12', status: 'ACTIVE' }
    ];
    const trs = table({ logType: 'ics_rdp', logEntries: entries, anomaly: { account: 'c.ellison', sourceIp: '10.2.4.12', status: 'ACTIVE' } });
    assert.deepEqual(trs.map(r => r.classes.has('lf-anomaly-row')), [false, true]);
});

// BL-3 (final_R1): an anomaly keyed only by status and sourceIp (no account, no user) over explicit
// entries keeps its old marking: the rows with that status on that IP. Only an account-less anomaly
// that names a user takes the new path.
test('BL-3: a status + sourceIp anomaly with no account or user marks the matching rows', () => {
    const entries = [
        { account: 'a.one', sourceIp: '10.0.0.1', status: 'CLOSED' },
        { account: 'c.ellison', sourceIp: '10.2.4.12', status: 'ACTIVE' },
        { account: 'b.two', sourceIp: '10.2.4.12', status: 'CLOSED' }
    ];
    const trs = table({ logType: 'ics_rdp', logEntries: entries, anomaly: { sourceIp: '10.2.4.12', status: 'ACTIVE' } });
    assert.deepEqual(trs.map(r => r.classes.has('lf-anomaly-row')), [false, true, false]);
});
