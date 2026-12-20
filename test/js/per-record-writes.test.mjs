// P10b-E7: per-record writes. log-filter record onOpen; forensic-data-platform tab.onView and showIf.
// Run with: node --test test/js/per-record-writes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const WRITER = dataUrl('export const writeGlobal = (n, v) => { window.gameState.globalVariables[n] = v; return { changed: true }; };');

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

const base = dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } init() {} start() {} cleanup() {} complete() {} }');
const load = async (file, extra) => {
    let s = readFileSync(join(js, file), 'utf8');
    s = s.split(`'../framework/base-minigame.js'`).join(`'${base}'`)
         .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
         .split(`'../../utils/scroll-cue.js'`).join(`'${dataUrl('export const attachScrollCue = () => ({ update() {}, destroy() {}, cue: null });')}'`)
         .split(`'../../utils/escape-html.js'`).join(`'${dataUrl(readFileSync(join(js, 'utils/escape-html.js'), 'utf8'))}'`)
         .split(`'../../utils/global-condition.js'`).join(`'${dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8')
             .split(`'./parse-literal.js'`).join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`))}'`)
         .split(`'../../systems/global-writer.js'`).join(`'${WRITER}'`);
    return import(dataUrl(s));
};
const { LogFilterMinigame } = await load('minigames/log-filter/log-filter-minigame.js');
const { ForensicDataPlatformMinigame } = await load('minigames/forensic-data-platform/forensic-data-platform-minigame.js');

const vpn = (ti, ah) => ({
    logType: 'vpn', entryCount: 30,
    anomaly: { user: 'm.blake', ip: '185.220.101.47', country: 'RO', mfa: 'NO', result: 'ACCEPT', timestamp: '2025-11-03 08:52', position: 21 },
    noise: [{ user: 'w.price', ip: '91.108.14.4', country: 'UK', mfa: 'NO', result: 'ACCEPT', timestamp: '2025-11-03 08:44' }],
    threatIntel: ti, accountHistory: ah
});
function open(data) {
    window.gameState.globalVariables = {};
    const m = new LogFilterMinigame(new FakeEl('div'), { sprite: { scenarioData: { minigameData: data } } });
    m._dom.body = new FakeEl('div');
    m._dom.logPane = new FakeEl('div');
    m._renderLogTable(m._dom.logPane);
    return m;
}
const rowFor = (m, user) => m._logEntries.find(e => e.user === user && (user !== 'm.blake' || m._isAnomalyEntry(e)));
const btn = (m, label) => m._dom.logPane.querySelector('.lf-session-detail').querySelectorAll('.lf-detail-btn').find(b => b.textContent.includes(label));

test('threatIntel onOpen is written when its record is looked up, anomaly or not', () => {
    const ti = [
        { ip: '185.220.101.47', type: 'Tor', knownBad: true, onOpen: { key: 'seen_bad', value: true } },
        { ip: '91.108.14.4', type: 'ISP', onOpen: { key: 'seen_decoy', value: 'yes' } }
    ];
    const m = open(vpn(ti, null));
    m._selectEntry(rowFor(m, 'w.price'));
    btn(m, 'LOOK UP IP').click();
    assert.equal(window.gameState.globalVariables.seen_decoy, 'yes');
    assert.equal(window.gameState.globalVariables.seen_bad, undefined);
    const m2 = open(vpn(ti, null));
    m2._selectEntry(rowFor(m2, 'm.blake'));
    btn(m2, 'LOOK UP IP').click();
    assert.equal(window.gameState.globalVariables.seen_bad, true);
});

test('accountHistory onOpen is written on the account lookup', () => {
    const ah = { account: 'm.blake', fullName: 'M B', onOpen: { key: 'acct_opened', value: 3 } };
    const m = open(vpn(null, ah));
    m._selectEntry(rowFor(m, 'w.price'));
    btn(m, 'INVESTIGATE').click();
    assert.equal(window.gameState.globalVariables.acct_opened, undefined);
    const m2 = open(vpn(null, ah));
    m2._selectEntry(rowFor(m2, 'm.blake'));
    btn(m2, 'INVESTIGATE').click();
    assert.equal(window.gameState.globalVariables.acct_opened, 3);
});

test('onOpen is applied once per instance: a re-render does not undo a later change; a new instance writes again', () => {
    const ti = [{ ip: '185.220.101.47', type: 'Tor', onOpen: { key: 'seen_bad', value: 'first' } }];
    const m = open(vpn(ti, null));
    m._selectEntry(rowFor(m, 'm.blake'));
    btn(m, 'LOOK UP IP').click();
    assert.equal(window.gameState.globalVariables.seen_bad, 'first');
    window.gameState.globalVariables.seen_bad = 'changed_elsewhere';
    m._selectEntry(rowFor(m, 'm.blake'));
    btn(m, 'LOOK UP IP').click();
    assert.equal(window.gameState.globalVariables.seen_bad, 'changed_elsewhere');
    // a fresh minigame instance is a new open: it writes again
    m._applyOnOpen(ti[0]);
    assert.equal(window.gameState.globalVariables.seen_bad, 'changed_elsewhere');
    const m2 = new LogFilterMinigame(new FakeEl('div'), { sprite: { scenarioData: { minigameData: vpn(ti, null) } } });
    m2._applyOnOpen(ti[0]);
    assert.equal(window.gameState.globalVariables.seen_bad, 'first');
});

test('a record with no onOpen writes nothing', () => {
    const m = open(vpn({ ip: '185.220.101.47', type: 'Tor' }, null));
    m._selectEntry(rowFor(m, 'm.blake'));
    btn(m, 'LOOK UP IP').click();
    assert.deepEqual(window.gameState.globalVariables, {});
});

// The platform's rich-text sanitiser fails closed to plain text when there is no document
const realDocument = globalThis.document;
function fdp(tabs) {
    delete globalThis.document;
    const f = new ForensicDataPlatformMinigame({}, { tabs });
    const panel = { innerHTML: '' };
    f.gameContainer = { querySelector: () => panel, querySelectorAll: () => [] };
    f._tabsSeen = new Set();
    f._updateConfirmButton = () => {};
    return { f, panel };
}

test('tab.onView is written when the tab is clicked (string and { key, value })', () => {
    const { f } = fdp([
        { id: 'a', label: 'A', heading: 'A', blocks: [], onView: 'viewed_a' },
        { id: 'b', label: 'B', heading: 'B', blocks: [], onView: { key: 'viewed_b', value: 'x' } },
        { id: 'c', label: 'C', heading: 'C', blocks: [] }
    ]);
    window.gameState.globalVariables = {};
    f._onTabClick('c');
    assert.deepEqual(window.gameState.globalVariables, {});
    f._onTabClick('a');
    f._onTabClick('b');
    assert.deepEqual(window.gameState.globalVariables, { viewed_a: true, viewed_b: 'x' });
});

test('showIf: negated condition hides a block; bare global name keeps its meaning', () => {
    const { f, panel } = fdp([{ id: 'x', label: 'X', heading: 'X', blocks: [
        { type: 'p', html: 'bare-shown', showIf: 'flag_a' },
        { type: 'p', html: 'not-faded', showIf: '!globalVars.deduction_faded_x' },
        { type: 'p', html: 'both', showIf: 'globalVars.flag_a && !globalVars.deduction_faded_x' }
    ] }]);
    window.gameState.globalVariables = {};
    f._renderTabContent('x');
    assert.doesNotMatch(panel.innerHTML, /bare-shown/);
    assert.match(panel.innerHTML, /not-faded/);
    window.gameState.globalVariables = { flag_a: true };
    f._renderTabContent('x');
    assert.match(panel.innerHTML, /bare-shown/);
    assert.match(panel.innerHTML, /both/);
    window.gameState.globalVariables = { flag_a: true, deduction_faded_x: true };
    f._renderTabContent('x');
    assert.doesNotMatch(panel.innerHTML, /not-faded|both/);
    assert.match(panel.innerHTML, /bare-shown/);
});

globalThis.document = realDocument;
