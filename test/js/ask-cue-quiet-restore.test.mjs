// CA kit follow-up 14: the ca07 ask-cue restore mapping (onceOnly, askCueQuiet) fires on every load.
// Its fired count was saved, so the second reload skipped it and the marker was gone.
// Real NPCManager: fire, export, restore, ask again.
// Run with: bin/test-js test/js/ask-cue-quiet-restore.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const sysDir = join(here, '../../public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'ask-cue-quiet-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sysDir, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sysDir, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sysDir, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);


const MAPPINGS = [
    { eventPattern: 'game_loaded', onceOnly: true, delayMs: 5500, askCue: true, askCueQuiet: true },
    { eventPattern: 'game_loaded', onceOnly: true, delayMs: 5500, bark: 'x' }
];
function makeManager() {
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('ana', { id: 'ana', npcType: 'person', currentKnot: 'start', eventMappings: MAPPINGS });
    return m;
}
const cfg = (m, i) => m._buildMappingConfig(MAPPINGS[i], i);
const would = (m, i) => m._mappingWouldFire('ana', 'game_loaded', cfg(m, i), {}).fire;
function fireOnce(m, i) {
    window.askCue = { fire() {}, perceivable: () => true, inView: () => true };
    m._handleEventMapping('ana', 'game_loaded', cfg(m, i), {});
}

test('the quiet restore mapping fires on every load, not once per save', () => {
    let saved = {};
    for (let load = 1; load <= 3; load++) {
        const m = makeManager();
        m.restoreTriggeredEvents(JSON.parse(JSON.stringify(saved)));
        assert.equal(would(m, 0), true, `load ${load}: quiet restore is armed`);
        fireOnce(m, 0);
        assert.equal(would(m, 0), false, `load ${load}: but only once in this session`);
        saved = m.exportTriggeredEvents();
    }
});

test('an ordinary onceOnly game_loaded mapping still stays fired after a reload', () => {
    const a = makeManager();
    fireOnce(a, 1);
    const b = makeManager();
    b.restoreTriggeredEvents(JSON.parse(JSON.stringify(a.exportTriggeredEvents())));
    assert.equal(would(b, 1), false);
});
