// m01 climax R1 (B1, M1, m1): a ringing call over a minigame that yields to calls (the launch device
// in launch-abort mode) keeps its banner up and tappable, with no "Call waiting" pill, and its ring
// clock runs as usual. Any other minigame still hides the banner behind the pill. Real ringer, real
// NPCManager and real hud-lanes (applyLanes) on the ring harness's jsdom window; the last tests drive
// the real FlagStationMinigame class through the ringer adapter.
// Run with: node test/js/hud-lanes-ring-over-yielding.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeWorld, endCall, jsRoot } from './phone-ring-harness.mjs';
import { applyLanes } from '../../public/break_escape/js/ui/hud-lanes.js';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};

const { FlagStationMinigame } = await import(pathToFileURL(join(jsRoot, 'minigames/flag-station/flag-station-minigame.js')).href);

const npc = { id: 'caller', displayName: 'Caller One' };
const ringConfig = () => ({ handlerIndex: 0, knot: 'ring_call', conversationMode: 'phone-chat', ring: true, once: true, cooldown: 0 });
const DEVICE_PARAMS = { stationId: 'dev', mode: 'launch-abort', flagCount: 1 };

function lanesOf(w) {
    const doc = w.win.document;
    const layer = doc.getElementById('phone-ring-layer');
    return {
        layer,
        lanes: () => applyLanes(doc, w.win),
        hidden: () => layer.style.display === 'none',
        shown: () => !!w.banner() && layer.style.display !== 'none',
        pill: () => doc.getElementById('phone-ring-waiting-pill'),
    };
}

async function ringOver(type, yields) {
    const w = makeWorld({ npcs: [npc] });
    const m = w.fw.startMinigame(type, null, type === 'flag-station' ? { ...DEVICE_PARAMS } : {});
    if (yields) m.yieldsToCall = true;
    w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
    await w.advance(300);
    return { w, m, ...lanesOf(w) };
}

test('B1: a yielding minigame keeps the banner shown and tappable, no pill', async () => {
    const { w, m, lanes, shown, pill } = await ringOver('flag-station', true);
    try {
        assert.equal(w.ringer.stateOf('caller'), 'ringing');
        lanes();
        assert.ok(shown(), 'the banner shows over the device');
        assert.equal(pill(), null, 'no Call waiting pill');
        assert.ok(w.win.document.querySelector('#phone-ring-layer .incoming-call-answer'), 'Answer is there');
        w.click('.incoming-call-answer');
        await w.advance(700);
        lanes();
        assert.ok(w.calls.ended.includes(m), 'Answer closed the device');
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat', 'the call opened');
    } finally { w.restore(); }
});

test('B1: a non-yielding minigame still hides the banner behind the pill', async () => {
    for (const [type, yields] of [['pin', false], ['flag-station', false]]) {
        const { w, lanes, hidden, pill } = await ringOver(type, yields);
        try {
            lanes();
            assert.ok(hidden(), `${type}: hidden`);
            assert.equal(pill()?.textContent, 'Call waiting: Caller One', `${type}: pill`);
        } finally { w.restore(); }
    }
});

test('B1: a popup over a yielding minigame still hides the banner', async () => {
    const { w, lanes, hidden } = await ringOver('flag-station', true);
    try {
        const laptop = w.win.document.createElement('div');
        laptop.id = 'laptop-popup';
        laptop.style.display = 'block';
        w.win.document.body.appendChild(laptop);
        lanes();
        assert.ok(hidden());
    } finally { w.restore(); }
});

test('B1: the device stops yielding (code being checked): banner hides, pill shows; back when it yields', async () => {
    const { w, m, lanes, shown, hidden, pill } = await ringOver('flag-station', true);
    try {
        lanes();
        assert.ok(shown());
        m.yieldsToCall = false;
        lanes();
        assert.ok(hidden());
        assert.ok(pill());
        m.yieldsToCall = true;
        lanes();
        assert.ok(shown());
        assert.equal(pill(), null);
    } finally { w.restore(); }
});

test('B1: the ring clock runs over a yielding device (a plain ring times out), frozen over other minigames', async () => {
    const a = await ringOver('flag-station', true);
    try {
        a.lanes();
        await a.w.advance(60000);
        assert.equal(a.w.banner(), null, 'missed over the yielding device');
    } finally { a.w.restore(); }
    const b = await ringOver('pin', false);
    try {
        b.lanes();
        await b.w.advance(60000);
        assert.ok(b.w.banner(), 'still ringing behind a non-yielding minigame');
    } finally { b.w.restore(); }
});

// ── the real FlagStationMinigame class through the ringer adapter ──

/** Swap the harness framework's flag-station for the real class (built and cleaned as the manager does). */
function realDevice(w) {
    const fw = w.fw;
    const baseStart = fw.startMinigame.bind(fw);
    const baseEnd = fw.endMinigame.bind(fw);
    fw.startMinigame = function (type, container, params) {
        if (type !== 'flag-station') return baseStart(type, container, params);
        if (this.currentMinigame && !this.currentMinigame._ending) this.endMinigame(false, null);
        const doc = w.win.document;
        doc.getElementById('mg')?.remove();
        const host = doc.createElement('div');
        host.id = 'mg';
        host.className = 'minigame-container';
        doc.body.appendChild(host);
        const s = new FlagStationMinigame(host, { ...params });
        s.gameContainer = host;
        s._sceneType = 'flag-station';
        s.buildLaunchAbortUI();
        this.currentMinigame = s;
        w.calls.started.push({ type, params });
        w.win.phoneRinger?.onMinigameStarted?.(type, params);
        return s;
    };
    fw.endMinigame = function (success, result) {
        const m = this.currentMinigame;
        if (m && !m._ending && typeof m.cleanup === 'function') { m._ending = true; m.cleanup(); m._ending = false; }
        return baseEnd(success, result);
    };
    w.win.playUISound = () => {};
    delete w.win.gameConfirm;
    globalThis.confirm = w.win.confirm = () => true;
}

const REAL_PARAMS = {
    ...DEVICE_PARAMS, stationName: 'Test Launch Device', onAbort: { setGlobal: { player_aborted_attack: true } },
    onLaunch: { setGlobal: { player_launched_attack: true } },
    flagRewards: [{ type: 'set_global', key: 'launch_code_submitted', value: true }], operationName: 'Operation Test', gameId: 1,
};

test('real device: Answer over the code prompt closes it, the call opens, it comes back with the half-typed code', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        realDevice(w);
        const { lanes, shown, pill } = lanesOf(w);
        const device = w.fw.startMinigame('flag-station', null, { ...REAL_PARAMS });
        assert.equal(device.yieldsToCall, true);
        w.win.document.querySelector('#flag-input').value = 'half';
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        lanes();
        assert.ok(shown(), 'banner over the real device');
        assert.equal(pill(), null);
        w.click('.incoming-call-answer');
        await w.advance(700);
        assert.ok(w.calls.ended.includes(device));
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat');
        endCall(w);
        await w.advance(1000);
        const back = w.fw.currentMinigame;
        assert.ok(back instanceof FlagStationMinigame && back !== device, 'a new device instance');
        assert.equal(w.win.document.querySelector('#flag-input')?.value, 'half');
    } finally { w.restore(); }
});

test('real device: m1/M1 after ABORT the call is held, the outcome keeps its full time, then the call opens', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        realDevice(w);
        w.win.gameState.globalVariables.launch_code_submitted = true;
        const { lanes, hidden, pill } = lanesOf(w);
        const device = w.fw.startMinigame('flag-station', null, { ...REAL_PARAMS });
        assert.ok(w.win.document.querySelector('#abort-btn'), 'armed');
        w.click('#abort-btn');
        assert.equal(device.choiceMade, true);
        assert.equal(device.yieldsToCall, false, 'no yield once the choice is made');
        w.nm._handleEventMapping('caller', 'room_entered', ringConfig(), {});
        await w.advance(300);
        lanes();
        assert.ok(hidden(), 'banner steps aside over the outcome');
        assert.ok(pill());
        w.win.phoneRinger.answer('caller');
        await w.advance(1000);
        assert.equal(w.ringer.stateOf('caller'), 'held');
        assert.equal(w.fw.currentMinigame, device, 'outcome still on screen');
        assert.equal(w.win.document.querySelector('.launch-abort-final')?.dataset.outcome, 'aborted');
        await w.advance(FlagStationMinigame.CHOICE_CLOSE_MS);
        assert.ok(w.calls.ended.includes(device), 'the device closed itself after the outcome');
        await w.advance(1000);
        assert.equal(w.fw.currentMinigame?._sceneType, 'phone-chat', 'then the held call opens');
        endCall(w);
        await w.advance(1000);
        assert.equal(w.calls.started.filter((s) => s.type === 'flag-station').length, 1, 'the device is not reopened');
    } finally { w.restore(); }
});

test('real device: m2 the armed-choice timer is cleared when the device is put aside', async () => {
    const w = makeWorld({ npcs: [npc] });
    try {
        realDevice(w);
        const device = w.fw.startMinigame('flag-station', null, { ...REAL_PARAMS });
        let shownChoice = 0;
        device.showLaunchAbortChoice = () => { shownChoice++; };
        const savedFetch = globalThis.fetch;
        globalThis.fetch = w.win.fetch = async () => ({
            ok: true, status: 200,
            json: async () => ({ success: true, message: 'Flag accepted!', flagId: 'dev-flag1', rewards: REAL_PARAMS.flagRewards }),
        });
        try {
            w.win.document.querySelector('#flag-input').value = 'flag{x}';
            await device.submitFlag();
        } finally { globalThis.fetch = savedFetch; }
        assert.ok(device._armedChoiceTimer, 'the 800 ms armed-choice timer is pending');
        assert.equal(device.yieldsToCall, true, 'and the device yields in that window');
        w.fw.endMinigame(false, null);
        assert.equal(device._armedChoiceTimer, null, 'cleared in cleanup');
        await w.advance(1500);
        assert.equal(shownChoice, 0, 'the stale timer never rebuilt the panel');
    } finally { w.restore(); }
});
