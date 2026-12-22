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
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sysDir, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sysDir, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'),
    readFileSync(join(sysDir, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sysDir, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sysDir, '../utils/parse-literal.js')).href}'`));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);


const MAPPINGS = [
    { eventPattern: 'game_loaded', onceOnly: true, delayMs: 5500, askCue: true, askCueQuiet: true },
    { eventPattern: 'game_loaded', onceOnly: true, delayMs: 5500, bark: 'x' },
    // ca12 / ca12_defend: a once-only askCueQuiet verdict mapping on a global change keeps its once-only
    { eventPattern: 'global_variable_changed:ca12d_v1_verdict', onceOnly: true, askCue: true, askCueQuiet: true, bark: 'I still need your entry for the log' }
];
function makeManager() {
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('ana', { id: 'ana', npcType: 'person', currentKnot: 'start', eventMappings: MAPPINGS });
    return m;
}
const cfg = (m, i) => m._buildMappingConfig(MAPPINGS[i], i);
const would = (m, i) => m._mappingWouldFire('ana', 'game_loaded', cfg(m, i), {}).fire;
function fireOnce(m, i, pattern = 'game_loaded') {
    window.askCue = { fire() {}, perceivable: () => true, inView: () => true };
    m._handleEventMapping('ana', pattern, cfg(m, i), {});
}
const VERDICT = 'global_variable_changed:ca12d_v1_verdict';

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

test('the quiet game_loaded mapping is never saved (no count rises on every load)', () => {
    const m = makeManager();
    fireOnce(m, 0);
    assert.deepEqual(m.exportTriggeredEvents(), {}, 'nothing saved for it');
    fireOnce(m, 1);
    assert.deepEqual(Object.keys(m.exportTriggeredEvents()), ['ana:game_loaded:1'], 'the ordinary one still is');
});

test('a count an older save carries for the quiet game_loaded mapping does not stop it', () => {
    const m = makeManager();
    m.restoreTriggeredEvents({ 'ana:game_loaded:0': 3 });
    assert.equal(would(m, 0), true);
});

test('a once-only askCueQuiet verdict mapping stays fired across reloads (review m2)', () => {
    const a = makeManager();
    fireOnce(a, 2, VERDICT);
    const saved = a.exportTriggeredEvents();
    assert.equal(saved['ana:' + VERDICT + ':2'], 1, 'its count is saved');
    for (let load = 0; load < 3; load++) {
        const b = makeManager();
        b.restoreTriggeredEvents(JSON.parse(JSON.stringify(saved)));
        assert.equal(b._mappingWouldFire('ana', VERDICT, cfg(b, 2), {}).fire, false, `load ${load}: no replay of the bark`);
    }
});
