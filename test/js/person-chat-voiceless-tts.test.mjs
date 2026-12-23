// A person-chat line whose speaker has no voice sends no TTS request. The server refuses
// one with 400 "No voice configured" (games_controller tts), so the request only cost a
// round trip per line and per preload (seen live on the test_chat_close sentry, 21 Dec).
// - speakerHasVoice: narrator always; the conversation's own NPC by voice/ttsVoice/voiced;
//   another registered speaker the same way; anything unknown is not voiced.
// - person-chat gates both play() and the next line's preload() on it.
// Run with: node test/js/person-chat-voiceless-tts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const { speakerHasVoice } = await import(pathToFileURL(join(js, 'systems/tts-delivery.js')).href);

const voiced = { id: 'guard', displayName: 'Guard Smith', voice: { name: 'Aoede' } };
const silent = { id: 'sentry', displayName: 'Sentry' };
const object = { id: 'phone_desk', ttsVoice: { name: 'Kore' } };
const flagged = { id: 'hax', voiced: true };
const characters = { guard: voiced, sentry: silent, hax: flagged, player: { id: 'player' } };

test('speakerHasVoice: the narrator is always voiced', () => {
    assert.equal(speakerHasVoice('narrator', silent, characters), true);
});

test('speakerHasVoice: the conversation NPC by voice, ttsVoice or voiced', () => {
    assert.equal(speakerHasVoice('guard', voiced, characters), true);
    assert.equal(speakerHasVoice('phone_desk', object, {}), true);
    assert.equal(speakerHasVoice('hax', flagged, {}), true);
    assert.equal(speakerHasVoice('sentry', silent, characters), false);
});

test('speakerHasVoice: another registered speaker by its own record', () => {
    assert.equal(speakerHasVoice('guard', silent, characters), true);
    assert.equal(speakerHasVoice('sentry', voiced, characters), false);
});

test('speakerHasVoice: unknown or missing speakers are not voiced', () => {
    assert.equal(speakerHasVoice('nobody', silent, characters), false);
    assert.equal(speakerHasVoice('', silent, characters), false);
    assert.equal(speakerHasVoice(null, null, null), false);
    assert.equal(speakerHasVoice('player', null, characters), false);
});

test('person-chat gates play() and preload() on speakerHasVoice', () => {
    const src = readFileSync(join(js, 'minigames/person-chat/person-chat-minigame.js'), 'utf8');
    assert.match(src, /import \{[^}]*\bspeakerHasVoice\b[^}]*\} from '\.\.\/\.\.\/systems\/tts-delivery\.js'/);
    assert.match(src, /speakerHasVoice\(ttsSpeakerId, this\.npc, this\.characters\)\s*\n?\s*\?\s*this\.ttsManager\.play\(/);
    assert.match(src, /nextLineIndex < lines\.length && speakerHasVoice\(ttsSpeakerId, this\.npc, this\.characters\)\) \{\s*\n(?:\s*\/\/[^\n]*\n)*\s*this\.ttsManager\.preload\(ttsSpeakerId,/);
});
