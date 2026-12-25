// Forensic Data Platform: tabs come from the scenario's minigameData (sis03 consistency pass, 2026-10-05).
// The Albion tab set moved out of the engine into scenarios/sis03_cyber_insurance/scenario.json.erb.
// Run with: node --test test/js/forensic-data-platform-tabs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const WRITE_GLOBAL_STUB = 'export const writeGlobal = (n, v) => { const g = window.gameState.globalVariables; g[n] = v; (globalThis.__written ||= []).push([n, v]); return { changed: true }; };';
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };

const base = dataUrl('export class MinigameScene { constructor(c, p) { this.container = c; this.params = p; } init() {} start() {} cleanup() {} }');
let src = readFileSync(join(js, 'minigames/forensic-data-platform/forensic-data-platform-minigame.js'), 'utf8');
src = src.split(`'../framework/base-minigame.js'`).join(`'${base}'`)
         .split(`'../../utils/display-dashes.js'`).join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
         .split(`'../../utils/escape-html.js'`).join(`'${dataUrl(readFileSync(join(js, 'utils/escape-html.js'), 'utf8'))}'`)
         .split(`'../../utils/global-condition.js'`).join(`'${dataUrl(readFileSync(join(js, 'utils/global-condition.js'), 'utf8')
             .split("'./parse-literal.js'").join(`'${dataUrl(readFileSync(join(js, 'utils/parse-literal.js'), 'utf8'))}'`))}'`)
         .split(`'../../systems/global-writer.js'`).join(`'${dataUrl(WRITE_GLOBAL_STUB)}'`)
         .split(`'../../utils/scroll-cue.js'`).join(`'${dataUrl('export const attachScrollCue = () => ({ update() {}, destroy() {}, cue: null });')}'`);
const { ForensicDataPlatformMinigame } = await import(dataUrl(src));

// The sis03 scenario file, rendered just enough to parse: ERB tags out, // comment lines out.
function sis03Scenario() {
    const erb = readFileSync(join(root, 'scenarios/sis03_cyber_insurance/scenario.json.erb'), 'utf8');
    const json = erb
        .replace(/<%#[\s\S]*?%>/g, '')
        .replace(/<%=[\s\S]*?%>/g, '0000')
        .replace(/<%[\s\S]*?%>/g, '')
        .split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
    return JSON.parse(json);
}
function fdpObject(scenario) {
    for (const room of Object.values(scenario.rooms)) {
        for (const obj of room.objects || []) if (obj.type === 'forensic_data_platform') return obj;
    }
    return null;
}

const tab = (id, text) => ({ id, label: id.toUpperCase(), heading: `H-${id}`, blocks: [{ type: 'p', html: text }] });

test('scenario-supplied tabs are used as given', () => {
    const tabs = [tab('a', 'alpha'), tab('b', 'beta')];
    assert.deepEqual(ForensicDataPlatformMinigame.resolveTabs({ tabs }), tabs);
});

test('tabs win over a tabSet name', () => {
    const tabs = [tab('a', 'alpha')];
    assert.equal(ForensicDataPlatformMinigame.resolveTabs({ tabs, tabSet: 'anything' }), tabs);
});

test('an unknown tabSet with no tabs renders nothing (and warns)', () => {
    const warn = console.warn; let warned = 0; console.warn = () => { warned++; };
    try {
        assert.deepEqual(ForensicDataPlatformMinigame.resolveTabs({ tabSet: 'albion_sis03' }), []);
        assert.deepEqual(ForensicDataPlatformMinigame.resolveTabs({ tabs: [] }), []);
    } finally { console.warn = warn; }
    assert.equal(warned, 1);
});

test('the constructor renders a scenario tab, honouring showIf', () => {
    const tabs = [{ id: 'x', label: 'X', heading: 'Heading X', blocks: [
        { type: 'p', html: 'always shown' },
        { type: 'p', html: 'only when flag', showIf: 'some_flag' }
    ] }];
    const fdp = new ForensicDataPlatformMinigame({}, { tabs });
    const panel = { innerHTML: '' };
    fdp.gameContainer = { querySelector: () => panel };
    fdp._renderTabContent('x');
    assert.match(panel.innerHTML, /Heading X/);
    assert.match(panel.innerHTML, /always shown/);
    assert.doesNotMatch(panel.innerHTML, /only when flag/);
    window.gameState.globalVariables.some_flag = true;
    fdp._renderTabContent('x');
    assert.match(panel.innerHTML, /only when flag/);
    delete window.gameState.globalVariables.some_flag;
});

test('sis03 supplies its own tabs, including the confirm gate tab, with the story facts', () => {
    const obj = fdpObject(sis03Scenario());
    assert.ok(obj, 'sis03 has a forensic_data_platform object');
    const md = obj.minigameData;
    assert.ok(Array.isArray(md.tabs) && md.tabs.length === 6, 'six tabs in minigameData');
    assert.equal(md.tabSet, undefined, 'no built-in tab set named');
    assert.ok(md.tabs.some(t => t.id === md.confirmGateTab), 'confirmGateTab names a supplied tab');
    const text = JSON.stringify(md.tabs);
    // Facts the old built-in set got wrong (sis03 consistency pass)
    for (const wrong of ['185.220.', 'Romania', 'Mar 17', 'DCSync', 'VOLTAGE_TRIP', '% LEL &rarr;', '06:28', 'showIf']) {
        assert.ok(!text.includes(wrong), `old fact gone: ${wrong}`);
    }
    for (const right of ['10.2.4.12', 'ALB-SRV-02', '198.51.100.45', 'svc.deploy', '03:22', '3.8% by volume', '2.4.1']) {
        assert.ok(text.includes(right), `story fact present: ${right}`);
    }
    const fdp = new ForensicDataPlatformMinigame({}, md);
    assert.equal(fdp._tabs, md.tabs);
});

// ── confirmRequiresAllTabs (sis03 debrief fix: every tab opened before confirming) ──

// A minimal stand-in for the rendered screen: tab buttons, the confirm button and its hint.
function fakeScreen(tabs) {
    const classList = () => { const s = new Set(); return { add: c => s.add(c), remove: c => s.delete(c), contains: c => s.has(c), toggle: (c, on) => (on ? s.add(c) : s.delete(c)) }; };
    const buttons = tabs.map(t => ({ dataset: { tab: t.id }, classList: classList() }));
    const btn = { disabled: true, textContent: 'CONFIRM' };
    const hint = { className: 'fdp-confirm-hint', textContent: '' };
    const panel = { innerHTML: '' };
    return {
        buttons, btn, hint,
        querySelector: (sel) => ({ '#fdp-confirm-btn': btn, '#fdp-confirm-hint': hint, '#fdp-panel': panel }[sel] || null),
        querySelectorAll: (sel) => (sel === '.fdp-tab' ? buttons : []),
    };
}

const FOUR = ['a', 'b', 'c', 'd'].map(id => ({ ...tab(id, id), onView: `seen_${id}` }));

// Opens the screen the way the framework does (start: resume, then the first tab)
function openScreen(params, globals = {}) {
    window.gameState.globalVariables = globals;
    const fdp = new ForensicDataPlatformMinigame({}, { tabs: FOUR, confirmedVar: 'chain_ok', ...params });
    fdp.gameContainer = fakeScreen(FOUR);
    fdp._setGlobalAndNotify = (n, v) => { window.gameState.globalVariables[n] = v; };
    fdp.start();
    return fdp;
}

test('opt-in off: the one gate tab still enables confirm, as before', () => {
    const fdp = openScreen({ confirmGateTab: 'b' });
    assert.equal(fdp.gameContainer.btn.disabled, true);
    fdp._onTabClick('b');
    assert.equal(fdp.gameContainer.btn.disabled, false, 'c and d unopened, confirm enabled');
    assert.doesNotMatch(fdp.gameContainer.hint.textContent, /not looked at/);
});

test('opt-in: counts what is left, then the ready hint once all are open', () => {
    const fdp = openScreen({ confirmRequiresAllTabs: true, confirmReadyHint: 'Ready.' });
    const { btn, hint } = fdp.gameContainer;
    assert.equal(hint.textContent, 'Three items not looked at yet.');
    fdp._onTabClick('b');
    assert.equal(btn.disabled, true);
    assert.equal(hint.textContent, 'Two items not looked at yet.');
    fdp._onTabClick('c');
    assert.equal(btn.disabled, true);
    assert.equal(hint.textContent, 'One item not looked at yet.');
    fdp._onConfirm();
    assert.notEqual(window.gameState.globalVariables.chain_ok, true, 'cannot confirm with a tab left');
    fdp._onTabClick('d');
    assert.equal(btn.disabled, false, 'none left: confirm enabled');
    assert.equal(hint.textContent, 'Ready.');
    fdp._onConfirm();
    assert.equal(window.gameState.globalVariables.chain_ok, true);
    assert.equal(hint.className, 'fdp-confirm-success');
});

test('opt-in: opened tabs survive closing the screen and a reload, through their onView globals', () => {
    const first = openScreen({ confirmRequiresAllTabs: true });
    first._onTabClick('b');
    const saved = { ...window.gameState.globalVariables };
    assert.equal(saved.seen_a, true);
    assert.equal(saved.seen_b, true);
    // A reload: a new screen built from the synced globals only
    const again = openScreen({ confirmRequiresAllTabs: true }, saved);
    assert.equal(again.gameContainer.hint.textContent, 'Two items not looked at yet.');
    const seenBtn = again.gameContainer.buttons.find(b => b.dataset.tab === 'b');
    const unseenBtn = again.gameContainer.buttons.find(b => b.dataset.tab === 'c');
    assert.ok(seenBtn.classList.contains('fdp-tab-seen'), 'an opened tab is marked opened after a reload');
    assert.ok(!unseenBtn.classList.contains('fdp-tab-seen'));
});

test('a confirmed screen reopened shows the confirmed state (opt-in on and off)', () => {
    for (const params of [{ confirmRequiresAllTabs: true }, {}]) {
        const fdp = openScreen({ ...params, confirmLabel: 'CONFIRM', confirmSuccessText: 'Done.' }, { chain_ok: true });
        const { btn, hint } = fdp.gameContainer;
        assert.equal(btn.disabled, true);
        assert.match(btn.textContent, /CONFIRMED/);
        assert.equal(hint.className, 'fdp-confirm-success');
        assert.equal(hint.textContent, 'Done.');
    }
});

test('an old save: not confirmed and no seen globals just opens the tabs again; confirmed stays confirmed', () => {
    const fresh = openScreen({ confirmRequiresAllTabs: true }, { fdp_reviewed: true });
    assert.equal(fresh.gameContainer.hint.textContent, 'Three items not looked at yet.');
    for (const id of ['b', 'c', 'd']) fresh._onTabClick(id);
    assert.equal(fresh.gameContainer.btn.disabled, false, 'the old save can still confirm');
    const done = openScreen({ confirmRequiresAllTabs: true }, { fdp_reviewed: true, chain_ok: true });
    assert.equal(done._confirmed, true);
    assert.equal(done.gameContainer.hint.className, 'fdp-confirm-success');
});

test('onViewHolds: a value equal to the declared start does not count as opened; sis03-shaped tabs unchanged', () => {
    const falseTab = { id: 'f', onView: { key: 'f_mark', value: false } };
    const holds = ForensicDataPlatformMinigame.onViewHolds;
    assert.equal(holds(falseTab, { f_mark: false }, { f_mark: false }), false, 'start value false, onView false: not opened');
    assert.equal(holds(falseTab, { f_mark: false }, {}), true, 'undeclared, written false: opened');
    const plain = { id: 'p', onView: 'p_seen' };
    assert.equal(holds(plain, { p_seen: false }, { p_seen: false }), false, 'declared false, still false: not opened');
    assert.equal(holds(plain, { p_seen: true }, { p_seen: false }), true, 'declared false, now true: opened');
    // On the screen: the false-valued tab is not counted at start, and counts once tapped
    window.gameScenario = { globalVariables: { f_mark: false } };
    try {
        const tabs = [{ ...tab('a', 'a'), onView: 'seen_a' }, { ...tab('f', 'f'), onView: { key: 'f_mark', value: false } }];
        window.gameState.globalVariables = { f_mark: false };
        const fdp = new ForensicDataPlatformMinigame({}, { tabs, confirmedVar: 'chain_ok', confirmRequiresAllTabs: true });
        fdp.gameContainer = fakeScreen(tabs);
        fdp._setGlobalAndNotify = (n, v) => { window.gameState.globalVariables[n] = v; };
        fdp.start();
        assert.equal(fdp.gameContainer.btn.disabled, true, 'the false-valued tab is still to open');
        fdp._onTabClick('f');
        assert.equal(fdp.gameContainer.btn.disabled, false, 'opened on this visit: counts');
    } finally {
        delete window.gameScenario;
    }
});

test('remainingHint: number words, custom templates', () => {
    assert.equal(ForensicDataPlatformMinigame.remainingHint(5), 'Five items not looked at yet.');
    assert.equal(ForensicDataPlatformMinigame.remainingHint(1), 'One item not looked at yet.');
    assert.equal(ForensicDataPlatformMinigame.remainingHint(2, { confirmRemainingHint: 'Still {count} to read.' }), 'Still two to read.');
});

test('sis03 turns the setting on, and every tab has a declared onView global', () => {
    const scenario = sis03Scenario();
    const md = fdpObject(scenario).minigameData;
    assert.equal(md.confirmRequiresAllTabs, true);
    for (const t of md.tabs) {
        assert.equal(typeof t.onView, 'string', `tab ${t.id} has an onView global`);
        assert.equal(scenario.globalVariables[t.onView], false, `${t.onView} is declared false`);
    }
});
