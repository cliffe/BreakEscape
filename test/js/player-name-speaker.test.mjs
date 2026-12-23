// A player whose code name is an NPC's display name must not take that NPC's prefixed lines.
// The player is listed first in the character registry, so a name match would reach them first.
// Run with: node test/js/player-name-speaker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(),
    construct: () => anything()
});
const FakeAudio = function () { return anything(); };
globalThis.AudioContext = window.AudioContext = FakeAudio;
globalThis.Audio = window.Audio = FakeAudio;
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { default: NPCManager } = await imp('systems/npc-manager.js');
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');

const chars = (playerName) => ({
    player: { id: 'player', displayName: playerName },
    agent_hax: { id: 'agent_hax', displayName: 'Agent HaX' },
    gary: { id: 'gary', displayName: 'Gary Finch' }
});

function chat(playerName) {
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, { npc: { id: 'gary' }, characters: chars(playerName), npcManager: new NPCManager({}, {}) });
    return mg;
}

for (const name of ['Agent HaX', 'gary finch']) {
    const npc = name === 'Agent HaX' ? 'agent_hax' : 'gary';

    test(`player called "${name}": the NPC keeps the name`, () => {
        assert.equal(NPCManager.resolveSpeakerId(chars(name), name, 'gary', { preferOwn: true }), npc);
        assert.equal(chat(name).normalizeSpeakerId(name), npc);
    });

    test(`player called "${name}": player and You still mean the player`, () => {
        assert.equal(chat(name).normalizeSpeakerId('player'), 'player');
        assert.equal(chat(name).normalizeSpeakerId('You'), 'player');
    });
}

test('the player\'s own unshared name is not a speaker prefix', () => {
    assert.equal(NPCManager.resolveSpeakerId(chars('Zero Cool'), 'Zero Cool', 'gary'), null);
    assert.equal(chat('Zero Cool').normalizeSpeakerId('Zero Cool'), null);
});

test('without the shared resolver, the fallback scan also skips the player\'s name', () => {
    const mg = chat('Agent HaX');
    mg.npcManager = null;
    assert.equal(mg.normalizeSpeakerId('Agent HaX'), 'agent_hax');
    assert.equal(mg.normalizeSpeakerId('player'), 'player');
});
