// CA kit follow-up 11: a reload while a mapping held an NPC (needs: "suspend") holds it again.
// The mapping's onceOnly trigger is saved (exportTriggeredEvents / restoreTriggeredEvents), the
// needs state (scriptSuspended) is not, so after a reload the NPC wandered off its desk. The real
// NPCManager saves and restores the triggers; the real NPCNeedsSystem registers the NPC through
// the world's restoredNeedsControl, as createEngineWorld wires it.
// Run with: bin/test-js test/js/npc-needs-restore-suspend.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { NPCNeedsSystem } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeOpenRoomWorld } from './fixtures/needs-open-room-world.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const sysDir = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'npc-needs-restore-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sysDir, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sysDir, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sysDir, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const MAPPINGS = [
    { eventPattern: 'global_variable_changed:attack_done', condition: 'value === true', onceOnly: true, needs: 'resume' },
    { eventPattern: 'global_variable_changed:desk_started', condition: 'value === true', onceOnly: true, needs: 'suspend' },
    { eventPattern: 'global_variable_changed:desk_done', condition: 'value === true', onceOnly: true, needs: 'resume' }
];

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(n, cb) { listeners.set(n, [...(listeners.get(n) || []), cb]); },
        off(n, cb) { listeners.set(n, (listeners.get(n) || []).filter(f => f !== cb)); },
        emit(n, d) { (listeners.get(n) || []).slice().forEach(cb => cb(d)); }
    };
}
function makeManager() {
    const m = new NPCManager(makeDispatcher(), null);
    m.npcs.set('ana', { id: 'ana', npcType: 'person', currentKnot: 'start', eventMappings: MAPPINGS });
    return m;
}
/** Fire a mapping by its pattern in a session whose needs controller is a recorder. */
function fire(m, pattern) {
    const i = MAPPINGS.findIndex(x => x.eventPattern === pattern);
    window.npcNeedsSystem = { control() { return true; } };
    m._handleEventMapping('ana', pattern, m._buildMappingConfig(MAPPINGS[i], i), { name: pattern, value: true });
}
/** A reload: a fresh manager restored from the saved triggers, then a fresh needs system. */
function reload(saved) {
    const m = makeManager();
    m.restoreTriggeredEvents(JSON.parse(JSON.stringify(saved)));
    const w = makeOpenRoomWorld();
    w.world.restoredNeedsControl = id => m.restoredNeedsControl(id);
    const sys = w.start(NPCNeedsSystem);
    return { m, sys };
}

test('a reload mid-desk holds the NPC again (suspend fired, resume not)', () => {
    const before = makeManager();
    fire(before, 'global_variable_changed:desk_started');
    const { sys } = reload(before.exportTriggeredEvents());
    assert.equal(sys.getState('ana').scriptSuspended, true);
    assert.equal(sys.getState('ben').scriptSuspended, false, 'only the held NPC');
});

test('a reload after the desk resumed him leaves him free', () => {
    const before = makeManager();
    fire(before, 'global_variable_changed:desk_started');
    fire(before, 'global_variable_changed:desk_done');
    const { sys } = reload(before.exportTriggeredEvents());
    assert.equal(sys.getState('ana').scriptSuspended, false);
});

test('only an earlier resume fired (attack side done, desk not started): free', () => {
    const before = makeManager();
    fire(before, 'global_variable_changed:attack_done');
    const { sys } = reload(before.exportTriggeredEvents());
    assert.equal(sys.getState('ana').scriptSuspended, false);
});

test('nothing fired: free, and an NPC with no mappings is unaffected', () => {
    const { m, sys } = reload({});
    assert.equal(sys.getState('ana').scriptSuspended, false);
    assert.equal(m.restoredNeedsControl('nobody'), null);
});

test('the engine world exposes restoredNeedsControl (createEngineWorld wiring)', () => {
    const src = readFileSync(join(sysDir, 'npc-needs.js'), 'utf8');
    assert.match(src, /restoredNeedsControl: id => W\(\)\.npcManager\?\.restoredNeedsControl\?\.\(id\)/);
});
