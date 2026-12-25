// Closing the crypto workstation keeps the CyberChef iframe loaded, and reopening
// doesn't reload it, so the player's recipe and input survive.
// Run with: node --test test/js/crypto-workstation-persist.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
// Copy the source to a temp .mjs so it loads as an ES module in isolation.
const dir = mkdtempSync(join(tmpdir(), 'cryptows-'));
// The module imports ../systems/global-writer.js, so mirror both folders.
mkdirSync(join(dir, 'utils')); mkdirSync(join(dir, 'systems'));
const jsRoot = join(here, '../../public/break_escape/js');
writeFileSync(join(dir, 'utils/crypto-workstation.mjs'), readFileSync(join(jsRoot, 'utils/crypto-workstation.js'), 'utf8').replace("global-writer.js'", "global-writer.mjs'"));
writeFileSync(join(dir, 'systems/global-writer.mjs'), readFileSync(join(jsRoot, 'systems/global-writer.js'), 'utf8'));
const mod = await import(pathToFileURL(join(dir, 'utils/crypto-workstation.mjs')).href);

function setup() {
    const state = { srcSets: 0, attr: '', opened: [], liveHref: null };
    const frame = {
        getAttribute: (n) => (n === 'src' ? state.attr : null),
        set src(v) { state.srcSets++; state.attr = v; },
        get src() { return state.attr; },
        contentWindow: { location: { get href() { if (state.liveHref === 'throw') throw new Error('x'); return state.liveHref; } } },
    };
    const popup = { style: { display: 'none' } };
    globalThis.document = { getElementById: (id) => ({ 'cyberchef-frame': frame, 'laptop-popup': popup })[id] };
    globalThis.window = { open: (u, t) => state.opened.push([u, t]) };
    return { state, frame, popup };
}

test('close hides the popup and keeps the iframe src', () => {
    const { state, popup } = setup();
    mod.openCryptoWorkstation();
    const loaded = state.attr;
    assert.match(loaded, /CyberChef_v10\.19\.4\.html$/);
    assert.equal(popup.style.display, 'block');
    mod.closeLaptop();
    assert.equal(popup.style.display, 'none');
    assert.equal(state.attr, loaded);
});

test('reopen does not reload the frame; first open loads it once', () => {
    const { state, popup } = setup();
    mod.openCryptoWorkstation();
    mod.closeLaptop();
    mod.openCryptoWorkstation();
    mod.closeLaptop();
    mod.openCryptoWorkstation();
    assert.equal(state.srcSets, 1);
    assert.equal(popup.style.display, 'block');
});

test('new tab opens the live frame location (recipe hash), else the base URL', () => {
    const { state } = setup();
    mod.openCryptoWorkstation();
    state.liveHref = 'http://h/break_escape/assets/cyberchef/CyberChef_v10.19.4.html#recipe=To_Hex()&input=YWJj';
    mod.openCryptoWorkstationInNewTab();
    assert.equal(state.opened[0][0], state.liveHref);
    state.liveHref = 'throw';
    mod.openCryptoWorkstationInNewTab();
    assert.equal(state.opened[1][0], '/break_escape/assets/cyberchef/CyberChef_v10.19.4.html');
});

// ---- decode watch (blind m03 m4/m7): tasks tick when the output shows the decode ----
test('matchDecodeWatches: marker found ignoring case and whitespace, fired ones skipped', () => {
    const watches = [
        { contains: 'ZERO DAY: ACTIVE CLIENT ROSTER', setVariable: 'roster_decoded' },
        { contains: 'NIGHT TEAM: CATALOGUE', setVariable: 'whiteboard_decoded' },
    ];
    assert.deepEqual(mod.matchDecodeWatches('5a45524f', watches), []);
    const hit = mod.matchDecodeWatches('zero day:\n  active   client roster (export)', watches);
    assert.deepEqual(hit.map((w) => w.setVariable), ['roster_decoded']);
    assert.deepEqual(mod.matchDecodeWatches('ZERO DAY: ACTIVE CLIENT ROSTER', watches, new Set(['roster_decoded'])), []);
    assert.deepEqual(mod.matchDecodeWatches('', watches), []);
    assert.deepEqual(mod.matchDecodeWatches('x', null), []);
});

test('readCyberChefOutput reads the output pane, and is empty when the frame is unreadable', () => {
    const doc = { querySelector: (s) => (s === '#output-text .cm-content' ? { innerText: 'decoded text' } : null) };
    assert.equal(mod.readCyberChefOutput({ contentDocument: doc }), 'decoded text');
    assert.equal(mod.readCyberChefOutput({ get contentDocument() { throw new Error('cross-origin'); } }), '');
    assert.equal(mod.readCyberChefOutput(null), '');
});

test('opening the workstation with a decodeWatch sets the global once the output shows the marker', async () => {
    const { frame } = setup();
    const events = [];
    const out = { text: 'hex only' };
    frame.contentDocument = { querySelector: () => ({ innerText: out.text }) };
    globalThis.window.gameState = { globalVariables: {} };
    globalThis.window.eventDispatcher = { emit: (n, d) => events.push([n, d.value]) };
    globalThis.window.inventory = { items: [{ scenarioData: { type: 'workstation',
        decodeWatch: [{ contains: 'CLIENT ROSTER', setVariable: 'roster_decoded' }] } }] };
    mod.openCryptoWorkstation();
    try {
        await new Promise((r) => setTimeout(r, mod.DECODE_WATCH_INTERVAL_MS + 150));
        assert.equal(events.length, 0);
        out.text = 'Zero Day: Active Client Roster';
        await new Promise((r) => setTimeout(r, mod.DECODE_WATCH_INTERVAL_MS + 150));
        assert.deepEqual(events, [['global_variable_changed:roster_decoded', true]]);
        assert.equal(globalThis.window.gameState.globalVariables.roster_decoded, true);
    } finally {
        mod.closeLaptop();
    }
});

test('a decode lands through writeGlobal: the open chat story gets the value, the event fires once', async () => {
    const { frame } = setup();
    const events = [];
    const out = { text: 'Night Team: Catalogue' };
    frame.contentDocument = { querySelector: () => ({ innerText: out.text }) };
    const chatWrites = [];
    const chatStory = { variablesState: { _defaultGlobalVariables: new Map([['whiteboard_decoded', false]]), $: (n, v) => chatWrites.push([n, v]) } };
    const w = globalThis.window;
    w.gameState = { globalVariables: {} };
    w.eventDispatcher = { emit: (n, d) => events.push([n, d.value]) };
    w.npcConversationStateManager = { broadcastGlobalVariableChange: () => {}, isGlobalVariable: () => true };
    w.MinigameFramework = { currentMinigame: { npcId: 'hax', inkEngine: { story: chatStory } } };
    w.inventory = { items: [{ scenarioData: { type: 'workstation',
        decodeWatch: [{ contains: 'NIGHT TEAM: CATALOGUE', setVariable: 'whiteboard_decoded' }] } }] };
    mod.openCryptoWorkstation();
    try {
        await new Promise((r) => setTimeout(r, mod.DECODE_WATCH_INTERVAL_MS * 2 + 200));
        assert.equal(w.gameState.globalVariables.whiteboard_decoded, true);
        assert.deepEqual(chatWrites, [['whiteboard_decoded', true]]);
        assert.deepEqual(events, [['global_variable_changed:whiteboard_decoded', true]]);
    } finally {
        mod.closeLaptop();
    }
});

// ---- separate tab: the game can't see a decode done there, so it says so on the way back ----
function tabSetup(watches, globals = {}) {
    setup();
    const alerts = [];
    const types = [];
    const listeners = new Set();
    Object.assign(globalThis.document, {
        visibilityState: 'visible',
        addEventListener: (n, f) => { if (n === 'visibilitychange') listeners.add(f); },
        removeEventListener: (n, f) => listeners.delete(f),
    });
    Object.assign(globalThis.window, {
        gameState: { globalVariables: globals },
        gameAlert: (m, type) => { alerts.push(m); types.push(type); },
        inventory: { items: [{ scenarioData: { type: 'workstation', ...(watches ? { decodeWatch: watches } : {}) } }] },
    });
    const show = (v) => { globalThis.document.visibilityState = v; [...listeners].forEach((f) => f()); };
    return { alerts, types, listeners, show };
}

test('coming back from the separate tab reminds the player once, not on the way out', () => {
    const { alerts, types, listeners, show } = tabSetup([{ contains: 'X', setVariable: 'tab_decode' }]);
    mod.openCryptoWorkstation();
    mod.openCryptoWorkstationInNewTab();
    mod.openCryptoWorkstationInNewTab();
    assert.equal(listeners.size, 1, 'two presses, one reminder');
    show('hidden');
    assert.equal(alerts.length, 0);
    show('visible');
    show('visible');
    assert.equal(alerts.length, 1);
    assert.match(alerts[0], /laptop's own window/);
    assert.deepEqual(types, ['warning'], 'info toasts are held while the laptop is open');
    assert.equal(listeners.size, 0);
    mod.closeLaptop();
});

test('no reminder when nothing is watched, or every watched decode is done (also after a reload)', () => {
    const none = tabSetup(null);
    mod.openCryptoWorkstationInNewTab();
    assert.equal(none.listeners.size, 0);
    const done = tabSetup([{ contains: 'X', setVariable: 'tab_decode' }], { tab_decode: true });
    mod.openCryptoWorkstationInNewTab();
    assert.equal(done.listeners.size, 0);
});

test('at most one reminder per laptop visit; a new visit can remind again', () => {
    const { alerts, listeners, show } = tabSetup([{ contains: 'X', setVariable: 'tab_decode' }]);
    const trip = () => { mod.openCryptoWorkstationInNewTab(); show('hidden'); show('visible'); };
    mod.openCryptoWorkstation();
    trip();
    trip();
    assert.equal(alerts.length, 1);
    assert.equal(listeners.size, 0);
    mod.closeLaptop();
    mod.openCryptoWorkstation();
    trip();
    mod.closeLaptop();
    assert.equal(alerts.length, 2);
});

test('no reminder for an ordinary tab switch, a blocked new tab, or a decode finished meanwhile', () => {
    const watch = [{ contains: 'X', setVariable: 'tab_decode' }];
    const plain = tabSetup(watch);
    mod.openCryptoWorkstation();
    show2(plain);
    globalThis.window.open = () => null;
    mod.openCryptoWorkstationInNewTab();
    show2(plain);
    assert.equal(plain.alerts.length, 0);
    globalThis.window.open = () => ({});
    mod.openCryptoWorkstationInNewTab();
    globalThis.window.gameState.globalVariables.tab_decode = true;
    show2(plain);
    assert.equal(plain.alerts.length, 0);
    assert.equal(plain.listeners.size, 0);
    mod.closeLaptop();
});
function show2({ show }) { show('hidden'); show('visible'); }

test('closing the laptop, or a page that never hides, disarms it: a later tab switch shows nothing', async () => {
    const t = tabSetup([{ contains: 'X', setVariable: 'tab_decode' }]);
    mod.openCryptoWorkstation();
    mod.openCryptoWorkstationInNewTab();
    mod.closeLaptop();
    assert.equal(t.listeners.size, 0);
    show2(t);
    mod.openCryptoWorkstation();
    mod.openCryptoWorkstationInNewTab();
    await new Promise((r) => setTimeout(r, mod.TAB_LEAVE_WINDOW_MS + 100));
    assert.equal(t.listeners.size, 0);
    show2(t);
    assert.equal(t.alerts.length, 0);
    mod.closeLaptop();
});

test('a long stay in the other tab still reminds on return', async () => {
    const t = tabSetup([{ contains: 'X', setVariable: 'tab_decode' }]);
    mod.openCryptoWorkstation();
    mod.openCryptoWorkstationInNewTab();
    t.show('hidden');
    await new Promise((r) => setTimeout(r, mod.TAB_LEAVE_WINDOW_MS + 100));
    t.show('visible');
    assert.equal(t.alerts.length, 1);
    mod.closeLaptop();
});
