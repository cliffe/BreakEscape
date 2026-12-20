// Two chat fixes:
//  1. A minigame launched from a PHONE chat reopens the phone on that NPC's thread even when the
//     phone was opened from inventory (no params.npcId): chatReopenParams adds chat.currentNPCId.
//     A person-chat's params are untouched.
//  2. #set_global in a chat updates the open chat's own story (pushSetGlobalsToStory), which is
//     not in npcManager.inkEngineCache, so the broadcast never reached it. A choice gated on the
//     global disappears at once.
// Run with: node --test test/js/chat-reopen-npcid-set-global.test.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'chat-reopen-npcid-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));

globalThis.window = { NPCGameBridge: {}, MinigameFramework: null, gameState: { globalVariables: {} } };
globalThis.__started = [];
writeFileSync(join(dir, 'registry-stub.mjs'), `
export const hasMinigameStarter = () => true;
export function startRegisteredMinigame(type) {
  globalThis.__started.push(type);
  globalThis.window.MinigameFramework.currentMinigame = { _sceneType: type, params: {}, _ending: false };
  return true;
}
`);
copy('systems/ink-minigame-launch.js', 'ink-minigame-launch.mjs', (s) => s.replace("'./minigame-registry.js'", "'./registry-stub.mjs'"));
const launch = await import(pathToFileURL(join(dir, 'ink-minigame-launch.mjs')).href);

copy('utils/room-display-name.js', 'room-display-name.mjs');
copy('utils/parse-literal.js', 'parse-literal.mjs');
copy('utils/global-condition.js', 'global-condition.mjs', (s) => s.replace("'./parse-literal.js'", "'./parse-literal.mjs'"));
copy('utils/portrait-variants.js', 'portrait-variants.mjs', (s) => s.replace("'./global-condition.js'", "'./global-condition.mjs'"));
copy('systems/combat-input.js', 'combat-input.mjs');
copy('minigames/helpers/chat-helpers.js', 'chat-helpers.mjs',
    (s) => s.replace("'../../utils/room-display-name.js'", "'./room-display-name.mjs'")
        .replace("'../../utils/portrait-variants.js'", "'./portrait-variants.mjs'")
        .replace("'../../systems/combat-input.js'", "'./combat-input.mjs'"));
const { pushSetGlobalsToStory } = await import(pathToFileURL(join(dir, 'chat-helpers.mjs')).href);

test('phone opened from inventory: the minigame returns to the NPC thread', () => {
    const chat = { _sceneType: 'phone-chat', _ending: false, currentNPCId: 'agent_0x99',
        params: { phoneId: 'player_phone', startKnot: 'x', onComplete: () => {} } };
    window.MinigameFramework = { currentMinigame: chat };
    assert.equal(launch.launchMinigameFromChat(chat, 'profile-view', {}), true);
    const back = window.MinigameFramework.currentMinigame.params.returnTo;
    assert.equal(back.sceneType, 'phone-chat');
    assert.equal(back.params.npcId, 'agent_0x99');
    assert.equal(back.params.phoneId, 'player_phone');
    assert.equal(back.params.startKnot, undefined);
});

test('phone opened with its own npcId keeps it; person-chat params are untouched', () => {
    const phone = { _sceneType: 'phone-chat', _ending: false, currentNPCId: 'other', params: { npcId: 'first' } };
    window.MinigameFramework = { currentMinigame: phone };
    launch.launchMinigameFromChat(phone, 't', {});
    assert.equal(window.MinigameFramework.currentMinigame.params.returnTo.params.npcId, 'first');

    const person = { _sceneType: 'person-chat', _ending: false, currentNPCId: 'zzz', params: { npcId: 'reed' } };
    window.MinigameFramework = { currentMinigame: person };
    launch.launchMinigameFromChat(person, 't', {});
    assert.deepEqual(window.MinigameFramework.currentMinigame.params.returnTo.params, { npcId: 'reed', fromTag: true });

    const bare = { _sceneType: 'person-chat', _ending: false, params: {} };
    window.MinigameFramework = { currentMinigame: bare };
    launch.launchMinigameFromChat(bare, 't', {});
    assert.equal('npcId' in window.MinigameFramework.currentMinigame.params.returnTo.params, false);
});

test('pushSetGlobalsToStory: a gated choice vanishes in the open person-chat story', () => {
    const inkjs = createRequire(import.meta.url)(join(here, '../../public/break_escape/assets/vendor/ink.js'));
    const json = readFileSync(join(here, 'fixtures/global_sync.json'), 'utf8').replace(/^﻿/, '');
    const story = new inkjs.Story(json);
    window.gameState = { globalVariables: { briefing_seen: false } };
    window.npcManager = { inkEngineCache: new Map() }; // the open person-chat story is not in it
    window.npcConversationStateManager = { isGlobalVariable: (n) => n === 'briefing_seen' };
    window.gameState.globalVariables.briefing_seen = true; // what the tag wrote
    assert.equal(story.variablesState.briefing_seen, false);
    pushSetGlobalsToStory(['set_global:briefing_seen:true', 'speaker:npc'], story);
    assert.equal(story.variablesState.briefing_seen, true);

    // undeclared or untouched names are left alone
    window.gameState.globalVariables.guard_hostile = true;
    pushSetGlobalsToStory(['set_global:guard_hostile:true'], story);
    assert.equal(story.variablesState.guard_hostile, false, 'not a declared global');
    pushSetGlobalsToStory(null, story);
    pushSetGlobalsToStory(['set_global:briefing_seen:true'], null);
});
