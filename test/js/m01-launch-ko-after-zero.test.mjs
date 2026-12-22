// m01 (plan L18): a KO, arrest or surrender after the launch countdown has run out sends HaX's one text about the
// authorisation code, and none of the "Derek's down" / "pick up that device" texts.
// Real npc-manager.js with the rendered scenario's agent_0x99 mappings, delivering its own
// timed texts; the KO is emitted in npc-hostile.js's order (npc_ko, then globalVarOnKO).
// Run with: node test/js/m01-launch-ko-after-zero.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScenario, root, npcsOf } from './helpers/mapping-sim.mjs';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const js = join(root, 'public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'm01-ko-after-zero-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/npc-manager.js', 'npc-manager.mjs',
    (s) => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'").replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);

const { scenario, error } = renderScenario('m01_first_contact');
assert.ok(scenario, `m01 renders: ${error}`);
const hax = npcsOf(scenario).find((n) => n.id === 'agent_0x99');
const L18 = 'Now get the authorisation code from the shatter account into that device. The prosecution needs its logs. Then report to me.';

// Deal with Derek in the given state (by KO unless ko is false); returns the texts HaX's mappings deliver over the next minute.
function textsAfterKo(globals, ko = true) {
    const listeners = new Map();
    const dispatcher = {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach((cb) => cb(data)); },
    };
    const realNow = Date.now, realSet = globalThis.setTimeout;
    let now = 1_000_000;
    Date.now = () => now;
    const queued = [];
    globalThis.setTimeout = (cb) => { queued.push(cb); return queued.length; };
    try {
        window.eventDispatcher = dispatcher;
        window.gameState = { globalVariables: { ...scenario.globalVariables, ...globals } };
        window.gameScenario = { holdTimedTexts: false };
        const m = new NPCManager(dispatcher, null);
        m.gameStartTime = now;
        m.phoneTextGapMs = 0;
        m.npcs.set('agent_0x99', { id: 'agent_0x99', npcType: 'phone', displayName: 'Agent HaX', phoneId: hax.phoneId || 'player_phone' });
        const texts = [];
        m.addMessage = (npcId, type, text) => { if (npcId === 'agent_0x99') texts.push(text); };
        m._setupEventMappings('agent_0x99', hax.eventMappings);

        if (ko) {
            dispatcher.emit('npc_ko', { npcId: 'derek_lawson' });
            dispatcher.emit('npc_ko:derek_lawson', { npcId: 'derek_lawson' });
        }
        window.gameState.globalVariables.derek_confronted = true;
        dispatcher.emit('global_variable_changed:derek_confronted', { name: 'derek_confronted', value: true, oldValue: false });

        for (let i = 0; i < 60; i++) {
            now += 1000;
            queued.splice(0).forEach((cb) => cb());
            m._checkTimedMessages();
        }
        return texts;
    } finally { Date.now = realNow; globalThis.setTimeout = realSet; }
}

for (const archive of [true, false]) {
    for (const fight of [true, false]) {
        const how = `archive ${archive ? 'read' : 'unread'}, ${fight ? 'fight chosen' : 'unprovoked'}`;
        const state = { entropy_reveal_read: archive, derek_fight_triggered: fight };

        test(`KO after zero (${how}): only the authorisation code text`, () => {
            assert.deepEqual(textsAfterKo({ ...state, launch_timed_out: true, player_launched_attack: true }), [L18]);
        });

        test(`KO before zero (${how}): one "device" text, not the after-zero one`, () => {
            const texts = textsAfterKo(state);
            assert.equal(texts.length, 1, texts.join(' | '));
            assert.match(texts[0], /device/);
            assert.notEqual(texts[0], L18);
        });
    }
}

for (const archive of [true, false]) {
for (const route of ['arrest', 'surrender']) {
    const how = `archive ${archive ? 'read' : 'unread'}`;
    const state = { entropy_reveal_read: archive, final_choice: route };

    test(`${route} after zero (${how}): only the authorisation code text`, () => {
        assert.deepEqual(textsAfterKo({ ...state, launch_timed_out: true, player_launched_attack: true }, false), [L18]);
    });

    test(`${route} before zero (${how}): one text, "in custody" only for an arrest`, () => {
        // A surrender hands over the device, whose own text says what to do; with the archive read, a second one only comes when the code is already in.
        const quiet = route === 'surrender' && archive;
        if (quiet) assert.deepEqual(textsAfterKo(state, false), []);
        const texts = textsAfterKo(quiet ? { ...state, launch_code_submitted: true } : state, false);
        assert.equal(texts.length, 1, texts.join(' | '));
        assert.match(texts[0], route === 'arrest' ? /^Derek's in custody/ : /^Derek's dealt with/);
        assert.equal(/encrypted archive/.test(texts[0]), !archive, texts[0]);
    });
}
}
