// m08 m16 (PX, 20 Dec): the background analyst's once-only ops-floor bark ("I counted") was spent as a
// toast when she was off camera or across the room, so the player never heard it. With the presence
// gate (#310) the line waits until she is on camera and within earshot, with no toast and the once
// count unspent; then it plays as a bubble, once. The mapping is read from the rendered m08 scenario,
// with delayMs shortened for the harness. Run with: node test/js/m08-analyst-bark-on-show.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { rubySync } from './helpers/ruby-preload.mjs';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.__hudLanesDisabled = true;
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
globalThis.Audio = window.Audio = function Audio() { return inert(); };
globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}), blob: async () => null });
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const NPCBarkSystem = (await imp('systems/npc-barks.js')).default;
const NPCManager = (await imp('systems/npc-manager.js')).default;
const { CHATTER_FAR } = await imp('systems/room-hearing.js');

const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
function analyst() {
    const erb = join(root, 'scenarios/m08_the_mole/scenario.json.erb');
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(erb)}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    const found = [];
    const walk = (o) => {
        if (Array.isArray(o)) o.forEach(walk);
        else if (o && typeof o === 'object') { found.push(o); Object.values(o).forEach(walk); }
    };
    walk(JSON.parse(r.stdout));
    return found.find((o) => o.id === 'background_analyst' && Array.isArray(o.eventMappings));
}
const npcDef = skip ? null : analyst();
const row = npcDef && npcDef.eventMappings.find((m) => m.eventPattern === 'room_entered:operations_floor' && m.onceOnly);
const LINE = row ? row.bark.replace(/^[^:]+:\s*/, '') : '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const said = [];
const toasts = () => document.body.textContent.split(LINE).length - 1;

function setup() {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: {} };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.phoneRinger = null;
    const listeners = new Map();
    const disp = {
        on(n, cb) { listeners.set(n, [...(listeners.get(n) || []), cb]); },
        off(n, cb) { listeners.set(n, (listeners.get(n) || []).filter((f) => f !== cb)); },
        emit(n, d) { (listeners.get(n) || []).slice().forEach((cb) => cb(d)); }
    };
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    const mapping = { ...row, delayMs: 20 };
    m.npcs.set('background_analyst', { ...npcDef, roomId: 'operations_floor', eventMappings: [mapping] });
    window.currentPlayerRoom = 'operations_floor';
    window.lastPlayerRoom = 'operations_floor';
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    m._setupEventMappings('background_analyst', [mapping]);
    return { m, key: `background_analyst:${row.eventPattern}:0`, fire: () => disp.emit(row.eventPattern, {}) };
}
const where = (onCamera, dist) => {
    window.player = { x: 0, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'operations_floor', sprite: { x: dist, y: 0 } }) };
    window.npcWorldBubbles = {
        viewFacts: () => ({ hasSprite: true, npcRoom: 'operations_floor', playerRoom: window.currentPlayerRoom, dark: false, minigameOpen: false, onCamera }),
        say: (id, text) => { said.push(text); return { setAudioMs() {} }; }
    };
};
async function withPoll(fn) {
    const prev = NPCManager.EARSHOT_POLL_MS;
    NPCManager.EARSHOT_POLL_MS = 15;
    said.length = 0;
    try { await fn(); } finally { NPCManager.EARSHOT_POLL_MS = prev; window.npcWorldBubbles = null; }
}

test('the scenario still has the analyst once-only ops-floor bark', { skip }, () => {
    assert.ok(row, 'background_analyst room_entered:operations_floor onceOnly mapping');
    assert.equal(row.whenInView, true);
    assert.match(LINE, /I counted\./);
});

test('off camera across the floor: no toast, once count unspent', { skip }, async () => {
    await withPoll(async () => {
        const t = setup();
        where(false, CHATTER_FAR + 40);
        t.fire();
        await sleep(150);
        assert.equal(toasts(), 0, 'no toast');
        assert.equal(said.length, 0, 'no bubble');
        assert.deepEqual(t.m.exportTriggeredEvents(), {}, 'nothing saved as spent');
        t.m._cancelDelayedMappings('background_analyst');
    });
});

test('on camera but beyond earshot: still waits', { skip }, async () => {
    await withPoll(async () => {
        const t = setup();
        where(true, CHATTER_FAR + 40);
        t.fire();
        await sleep(150);
        assert.equal(said.length, 0);
        assert.equal(toasts(), 0);
        t.m._cancelDelayedMappings('background_analyst');
    });
});

test('walks over to her: one bubble, spent, and a re-entry is silent', { skip }, async () => {
    await withPoll(async () => {
        const t = setup();
        where(false, CHATTER_FAR + 40);
        t.fire();
        await sleep(150);
        where(true, 100);
        await sleep(80);
        assert.deepEqual(said, [LINE]);
        assert.equal(toasts(), 0);
        assert.deepEqual(t.m.exportTriggeredEvents(), { [t.key]: 1 });
        t.fire();
        await sleep(80);
        assert.deepEqual(said, [LINE], 'once only');
    });
});
