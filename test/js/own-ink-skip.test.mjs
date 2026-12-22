// LATECLICK R2 m1: an eventMapping skips writing back into the open chat only for the very variable its ink just set
// (inkjs reports its assignments after Continue(), so a write-back would beat a later assignment to that name). A mapping on X
// that sets a different variable Y still reaches the open chat's story. The observer stub sets `source`, as
// npc-conversation-state.js does; without it the skip never runs.
// Copy list: npc-manager.js (npc-los, phone-chat-speaker).
// Run with: node --test test/js/own-ink-skip.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const rd = (p) => readFileSync(join(js, p), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'own-ink-skip-'));
writeFileSync(join(dir, 'npc-los.mjs'), rd('systems/npc-los.js'));
writeFileSync(join(dir, 'talk-busy.mjs'), rd('systems/talk-busy.js'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), rd('systems/timed-text-hold.js'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), rd('minigames/phone-chat/phone-chat-speaker.js'));
writeFileSync(join(dir, 'npc-manager.mjs'), rd('systems/npc-manager.js').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../utils/parse-literal.js'", JSON.stringify(new URL('../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href)));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

function run(mapping, eventData, openChatNpc) {
    const writes = [];
    const events = [];
    window.gameState = { globalVariables: {} };
    window.stateSync = { writeGlobal: (n, v, o) => writes.push([n, v, o]) };
    window.eventDispatcher = { on() {}, off() {}, emit: (n) => events.push(n) };
    window.MinigameFramework = { currentMinigame: openChatNpc ? { npcId: openChatNpc } : null };
    const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
    m.npcs.set('d', { id: 'd', npcType: 'person', displayName: 'Darren' });
    const log = console.log; console.log = () => {};
    try { m._handleEventMapping('d', `global_variable_changed:${eventData.name}`, m._buildMappingConfig(mapping, 0), eventData); }
    finally { console.log = log; for (const k of ['stateSync', 'eventDispatcher', 'MinigameFramework']) delete window[k]; }
    return { writes, events, g: window.gameState.globalVariables };
}

test('an ink assignment to X with a mapping that writes X: the open chat is not written back (the ink may assign X again)', () => {
    const r = run({ eventPattern: 'global_variable_changed:X', setGlobal: { X: 'lapsed' } }, { name: 'X', value: 'a', source: 'd' }, 'd');
    assert.equal(r.g.X, 'lapsed', 'gameState still updated');
    assert.equal(r.writes.length, 0, 'no write into the chat that raised it');
});

test('an ink assignment to X with a mapping that writes a DIFFERENT variable Y: Y reaches the open chat', () => {
    const r = run({ eventPattern: 'global_variable_changed:X', setGlobal: { Y: 'latched' } }, { name: 'X', value: 'a', source: 'd' }, 'd');
    assert.deepEqual(r.writes, [['Y', 'latched', { openChat: true }]]);
    assert.equal(r.g.Y, 'latched');
});

test('one mapping writing both X and Y from X\'s ink event: only Y is written into the chat', () => {
    const r = run({ eventPattern: 'global_variable_changed:X', setGlobal: { X: 'v', Y: 'w' } }, { name: 'X', value: 'a', source: 'd' }, 'd');
    assert.deepEqual(r.writes.map(w => w[0]), ['Y']);
});

test('an event with no source (a timer, a mapping, a minigame), or from another NPC\'s story, still writes into the open chat', () => {
    assert.equal(run({ eventPattern: 'global_variable_changed:X', setGlobal: { X: 'v' } }, { name: 'X', value: 'a' }, 'd').writes.length, 1);
    assert.equal(run({ eventPattern: 'global_variable_changed:X', setGlobal: { X: 'v' } }, { name: 'X', value: 'a', source: 'other' }, 'd').writes.length, 1);
});
