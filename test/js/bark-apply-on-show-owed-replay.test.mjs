// Repro: a MIXED applyOnShow mapping (bark + setGlobal + another effect) dropped unheard is owed
// (_barkOwed) and replayed with the same life, whose onShown returns early (ended === 'dropped'),
// so the replayed line is heard but its setGlobal is never applied. Harness copied from
// bark-apply-on-show.test.mjs (real npc-manager.js + npc-barks.js, jsdom).
// Run with: node test/js/bark-apply-on-show-owed-replay.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
window.requestAnimationFrame = globalThis.requestAnimationFrame;
window.__hudLanesDisabled = true;
const inert = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : inert()), apply: () => inert(), set: () => true });
globalThis.AudioContext = window.AudioContext = function AudioContext() { return inert(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const NPCBarkSystem = (await imp('systems/npc-barks.js')).default;
const NPCManager = (await imp('systems/npc-manager.js')).default;
const { openDoorHearing, CHATTER_FAR } = await imp('systems/room-hearing.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter(f => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach(cb => cb(data)); }
    };
}

const LINE = 'Stand clear.';
const gv = () => window.gameState.globalVariables;
const heard = (sys) => document.body.textContent.split(LINE).length - 1;
const hold = (on) => { window.currentConversationMinigameType = on ? 'person-chat' : null; };

function setup(mapping, { npc = {}, globals = { armed: true }, mappings = null } = {}) {
    document.body.innerHTML = '';
    window.gameState = { globalVariables: { ...globals } };
    window.MinigameFramework = { currentMinigame: null };
    window.currentConversationMinigameType = null;
    window.npcWorldBubbles = null;
    window.phoneRinger = null;
    const disp = makeDispatcher();
    const sys = new NPCBarkSystem(null);
    const m = new NPCManager(disp, sys);
    sys.npcManager = m;
    window.npcManager = m;
    sys.init();
    sys.playBarkSound = () => {};
    const guard = { id: 'guard', npcType: 'person', displayName: 'Guard', roomId: 'hall', storyPath: 'guard.json', eventMappings: mappings || [mapping], ...npc };
    m.npcs.set('guard', guard);
    window.currentPlayerRoom = 'hall';
    window.lastPlayerRoom = 'hall';
    window.roomDormancy = null;
    window.gameScenario = { rooms: {} };
    window.rooms = {};
    window.player = { x: 0, y: 0 };
    window.npcBehaviorManager = { getBehavior: () => ({ roomId: 'hall', sprite: { x: 0, y: 0 } }) };
    m._setupEventMappings('guard', mappings || [mapping]);
    const pat = (mappings ? mappings[0] : mapping).eventPattern;
    return { m, sys, disp, key: `guard:${pat}:0`, fire: (d = {}) => disp.emit(pat, d) };
}

const applied = { eventPattern: 'ping', onceOnly: true, bark: LINE, cooldown: 0, condition: 'globalVars.armed', applyOnShow: true, setGlobal: { heard: true } };
const emits = [];
const watchEmits = (t) => { emits.length = 0; window.eventDispatcher = { emit: (n, d) => emits.push(n) }; };
const presence = { eventPattern: 'room_entered:hall', onceOnly: true, bark: LINE, cooldown: 0 };
const leave = () => { window.currentPlayerRoom = 'corridor'; window.lastPlayerRoom = 'corridor'; };

test('mixed applyOnShow: dropped unheard, owed, replayed on return: the line is heard and its setGlobal applies',
    { todo: 'known gap, docs/IDEAS_BACKLOG.md: no campaign mapping is mixed applyOnShow, so not fixed' }, async () => {
    const mixed = { ...presence, barkDelay: 30, condition: 'globalVars.armed', applyOnShow: true,
        setGlobal: { seen: true }, emitEvent: 'side_effect' };
    const t = setup(mixed);
    let sideEffects = 0;
    window.eventDispatcher = t.disp;
    t.disp.on('side_effect', () => { sideEffects++; });
    assert.equal(NPCManager.defersToShow(mixed), false, 'a mixed mapping: the owed path, not the rollback');
    t.fire({});
    assert.equal(sideEffects, 1, 'the other effect runs at fire');
    assert.equal(gv().seen, undefined, 'applyOnShow: not set at fire');
    leave();
    await sleep(80);
    assert.equal(heard(t.sys), 0);
    assert.equal(t.m._barkOwed.has(t.key), true, 'dropped unheard: owed');
    assert.equal(gv().seen, undefined, 'unheard: still not set');
    window.currentPlayerRoom = 'hall';
    t.fire({});
    await sleep(80);
    assert.equal(heard(t.sys), 1, 'owed line shown on return');
    assert.equal(sideEffects, 1, 'the other effect is not repeated');
    assert.equal(gv().seen, true, 'the replayed line was shown, so its setGlobal applies');
});
