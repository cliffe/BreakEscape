// A second speaker whose voice is set with `ttsVoice` is voiced as itself, in person-chat (play and
// preload) and in a phone thread, matching speakerHasVoice (systems/tts-delivery.js).
// Run with: node test/js/tts-cospeaker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

for (const k of ['log', 'info', 'debug', 'warn', 'error']) console[k] = () => {};
const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dom = new JSDOM('<!doctype html><body></body>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const anything = () => new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
    apply: () => anything(), construct: () => anything()
});
globalThis.AudioContext = window.AudioContext = function () { return anything(); };
globalThis.Audio = window.Audio = function () { return anything(); };
const imp = (rel) => import(pathToFileURL(join(js, rel)).href);
const { PersonChatMinigame } = await imp('minigames/person-chat/person-chat-minigame.js');
const { phoneLineVoice } = await imp('minigames/phone-chat/phone-call-voice.js');

const host = { id: 'host', displayName: 'Dana Price', voice: { name: 'Kore' } };
const other = { id: 'intercom', displayName: 'Desk Intercom', ttsVoice: { name: 'Puck' } };
const mute = { id: 'sentry', displayName: 'Night Sentry' };

test('person-chat: a ttsVoice co-speaker is played and preloaded as itself, a voiceless one not at all', async () => {
    for (const [speaker, want] of [['intercom', ['intercom']], ['sentry', []], ['host', ['host']], ['stranger', ['host']]]) {
        const calls = { play: [], preload: [] };
        const mg = Object.create(PersonChatMinigame.prototype);
        Object.assign(mg, {
            npcId: host.id, npc: host, characters: { host, intercom: other, sentry: mute },
            _lineSeq: 0, _skipBlock: false,
            ui: { showDialogue() {} },
            // The block's lines have already lost their prefix, so the real parser finds no speaker
            parseDialogueLine: () => null,
            scheduleDialogueAdvance() {},
            ttsManager: {
                play: (id) => { calls.play.push(id); return Promise.resolve(10); },
                preload: (id) => { calls.preload.push(id); }
            }
        });
        await mg.displayDialogueBlocksSequentially([{ speaker, text: 'One.\nTwo.' }], {}, 0, 0, '');
        assert.deepEqual(calls, { play: want, preload: want }, speaker);
    }
});

test('phone thread: a ttsVoice co-speaker speaks its own line, by name or id', () => {
    const chars = { host, intercom: other, sentry: mute };
    const say = (text) => phoneLineVoice({ type: 'npc', text }, host, chars)?.speakerId;
    assert.equal(say('Desk Intercom: Door open.'), 'intercom');
    assert.equal(say('intercom: Door open.'), 'intercom');
    // No voice: nothing is asked for, by name or id, and never the contact's voice
    assert.equal(say('Night Sentry: Halt.'), undefined);
    assert.equal(say('sentry: Halt.'), undefined);
    assert.equal(say('Halt.'), 'host');
});

test('person-chat: a narrator block is played and preloaded as the narrator', async () => {
    const calls = { play: [], preload: [] };
    const mg = Object.create(PersonChatMinigame.prototype);
    Object.assign(mg, {
        npcId: host.id, npc: host, characters: { host }, _lineSeq: 0, _skipBlock: false,
        ui: { showDialogue() {} }, parseDialogueLine: () => null, scheduleDialogueAdvance() {},
        ttsManager: {
            play: (id) => { calls.play.push(id); return Promise.resolve(10); },
            preload: (id) => { calls.preload.push(id); }
        }
    });
    await mg.displayDialogueBlocksSequentially([{ speaker: 'narrator', isNarrator: true, text: 'One.\nTwo.' }], {}, 0, 0, '');
    assert.deepEqual(calls, { play: ['narrator'], preload: ['narrator'] });
});
