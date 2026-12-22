// ca07 R1205: the delayed kit_ca07_moved / kit_ca07_done mappings must keep running while the
// episode kiosk (a minigame) is open, or the debrief-hold card never swaps in the outcome text.
// Cause: NPCManager._scheduleDelayedMapping retries every 500 ms while a minigame is open unless
// the mapping sets fireDuringMinigame. Run with: node --test test/js/ca07-kiosk-hold-timers.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sys = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'ca07-hold-test-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'parse-literal.mjs'), readFileSync(join(sys, '../utils/parse-literal.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'../utils/parse-literal.js'", "'./parse-literal.mjs'").replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));

globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const sc = JSON.parse(readFileSync(join(here, '../../scenarios/ca07_voice_ceo/scenario.json.erb'), 'utf8'));
const graham = sc.rooms.training_room.npcs.find((n) => n.id === 'kit_graham_whitfield');
const maps = graham.eventMappings;
const byGlobal = (pattern, key) => maps.find((m) => m.eventPattern === pattern && m.setGlobal && key in m.setGlobal);
const moved = byGlobal('global_variable_changed:kit_ca07_call_choice', 'kit_ca07_moved');
const doneAfterMoved = byGlobal('global_variable_changed:kit_ca07_moved', 'kit_ca07_done');
const doneRingback = maps.find((m) => m.eventPattern === 'global_variable_changed:kit_ca07_call_choice' && m.delayMs === 4000 && m.setGlobal?.kit_ca07_done);

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(n, cb) { listeners.set(n, [...(listeners.get(n) || []), cb]); },
        off(n, cb) { listeners.set(n, (listeners.get(n) || []).filter((f) => f !== cb)); },
        emit(n, d) { (listeners.get(n) || []).slice().forEach((cb) => cb(d)); }
    };
}

function setup(mapping) {
    const timers = [];
    const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
    globalThis.setTimeout = (cb, ms) => { const t = { cb, ms, live: true }; timers.push(t); return t; };
    globalThis.clearTimeout = (t) => { if (t) t.live = false; };
    const m = new NPCManager(makeDispatcher(), null);
    m.npcs.set('g', { id: 'g', npcType: 'person' });
    const fired = [];
    m._handleEventMapping = (npcId, pattern, config, data) => {
        const check = m._mappingWouldFire(npcId, pattern, config, data);
        if (check.fire) { check.triggered.count++; check.triggered.lastTime = check.now; m.triggeredEvents.set(check.eventKey, check.triggered); fired.push(pattern); }
    };
    m._setupEventMappings('g', [mapping]);
    const runDue = () => { const due = timers.filter((t) => t.live); due.forEach((t) => { t.live = false; t.cb(); }); };
    const restore = () => { globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear; delete window.MinigameFramework; };
    return { m, fired, runDue, restore };
}

const cases = [
    ['kit_ca07_moved (8 s after the choice)', moved, 'global_variable_changed:kit_ca07_call_choice', { value: 'pay' }, { kit_ca07_out: true, kit_ca07_call_choice: 'pay' }],
    ['kit_ca07_done (5 s after moved)', doneAfterMoved, 'global_variable_changed:kit_ca07_moved', { value: true }, { kit_ca07_out: true, kit_ca07_moved: true }],
    ['kit_ca07_done on ringback (4 s)', doneRingback, 'global_variable_changed:kit_ca07_call_choice', { value: 'ringback' }, { kit_ca07_out: true, kit_ca07_call_choice: 'ringback' }],
];

for (const [label, mapping, pattern, data, globals] of cases) {
    test(`${label} is in the scenario and opts in to firing under a modal`, () => {
        assert.ok(mapping, 'mapping found');
        assert.equal(mapping.fireDuringMinigame, true);
        assert.ok(NPCManager.firesDuringMinigame({ ...mapping }), 'engine honours the flag (mapping opens nothing)');
    });

    test(`${label} fires at its delay with the kiosk open`, () => {
        window.gameState.globalVariables = { ...globals };
        const t = setup(mapping);
        try {
            t.m.eventDispatcher.emit(pattern, data);
            window.MinigameFramework = { currentMinigame: { name: 'episode-kiosk' } };
            t.runDue();
            assert.equal(t.fired.length, 1, 'fired while the kiosk was open');
        } finally { t.restore(); }
    });

    test(`${label} without the flag would wait on the kiosk (mutant guard)`, () => {
        window.gameState.globalVariables = { ...globals };
        const { fireDuringMinigame, ...bare } = mapping;
        const t = setup(bare);
        try {
            t.m.eventDispatcher.emit(pattern, data);
            window.MinigameFramework = { currentMinigame: { name: 'episode-kiosk' } };
            t.runDue();
            assert.equal(t.fired.length, 0, 'parked behind the modal');
        } finally { t.restore(); }
    });
}

test('other modals: an unflagged delayed mapping elsewhere still waits for any minigame', () => {
    const others = maps.filter((m) => m.delayMs > 0 && m.fireDuringMinigame !== true);
    assert.ok(others.length > 0);
    for (const m of others) assert.equal(NPCManager.firesDuringMinigame(m), false);
    // the three kiosk-hold mappings are the only ones in ca07's Graham opted in
    // (the second ask cue, appended last, also shows over a popup: it is not one of the three)
    assert.equal(maps.filter((m) => m.fireDuringMinigame === true && !m.askCue).length, 3);
});
