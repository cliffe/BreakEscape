// A1: a voiced call line's #delivery: note reaches TTSManager.play (plan 2.8).
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const read = (p) => readFileSync(join(js, p), 'utf8');

const dir = mkdtempSync(join(tmpdir(), 'phone-delivery-test-'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), read('minigames/phone-chat/phone-chat-speaker.js'));
writeFileSync(join(dir, 'dialogue-pacing.mjs'), read('minigames/person-chat/dialogue-pacing.js'));
writeFileSync(join(dir, 'tts-delivery.mjs'), read('systems/tts-delivery.js'));
writeFileSync(join(dir, 'phone-call-voice.mjs'), read('minigames/phone-chat/phone-call-voice.js')
    .replace("'./phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../person-chat/dialogue-pacing.js'", "'./dialogue-pacing.mjs'")
    .replace("'../../systems/tts-delivery.js'", "'./tts-delivery.mjs'"));
writeFileSync(join(dir, 'tts-delivery.mjs'), read('systems/tts-delivery.js'));
const { PhoneCallVoice, stepDeliveries } = await import(pathToFileURL(join(dir, 'phone-call-voice.mjs')).href);
const { deliveryFromTags } = await import(pathToFileURL(join(dir, 'tts-delivery.mjs')).href);

class FakeTTS {
    constructor() { this.calls = []; }
    setVoiceFX() {}
    onEnded() {}
    async play(...args) { this.calls.push(args); return null; }
    isPlaying() { return false; }
    stop() {}
}

test('a note reaches TTSManager.play as { delivery }', async () => {
    const tts = new FakeTTS();
    await new PhoneCallVoice(tts).speak('agent_0x99', 'Hello.', null, { delivery: 'quietly' });
    const [[id, text, opts]] = tts.calls;
    assert.deepEqual([id, text, opts.delivery, typeof opts.cancelled], ['agent_0x99', 'Hello.', 'quietly', 'function']);
});

test('no note: the options carry only the cancelled check (no delivery)', async () => {
    const tts = new FakeTTS();
    const v = new PhoneCallVoice(tts);
    await v.speak('agent_0x99', 'Hello.');
    await v.speak('agent_0x99', 'Hello.', null, { delivery: null });
    await v.speak('agent_0x99', 'Hello.', null, {});
    assert.equal(tts.calls.length, 3);
    for (const [id, text, opts] of tts.calls) {
        assert.deepEqual([id, text, Object.keys(opts)], ['agent_0x99', 'Hello.', ['cancelled']]);
    }
});

test('two lines and one tag in a step: the note goes to the last line', () => {
    const note = deliveryFromTags(['delivery: a beat of silence, then firmer']);
    assert.deepEqual(stepDeliveries(2, note), [null, 'a beat of silence, then firmer']);
    assert.deepEqual(stepDeliveries(1, note), ['a beat of silence, then firmer']);
    assert.deepEqual(stepDeliveries(3, null), [null, null, null]);
    assert.deepEqual(stepDeliveries(0, note), []);
});

test('unusable notes count as none, as on the server', () => {
    assert.equal(deliveryFromTags(['delivery: ...']), null);
    assert.equal(deliveryFromTags(['set_global:x:true']), null);
    assert.equal(deliveryFromTags(['delivery: first', 'delivery: last']), 'last');
});

test('wiring: both story paths pass each step note down to the speaker', () => {
    const src = read('minigames/phone-chat/phone-chat-minigame.js');
    assert.equal((src.match(/stepDeliveries\(/g) || []).length, 3, 'continue loop, first result and continue after a choice');
    assert.match(src, /_presentOutput\(accumulatedMessages, accumulatedTags, lastResult, \{ tagsApplied: true, deliveries: accumulatedDeliveries, lineTags \}\)/);
    // A ringer call's first line skips the typing wait (typingWait), and still passes its note down
    assert.match(src, /_showStoryLine\(message, typingWait, deliveries\?\.\[i\] \|\| null\)/);
    assert.match(src, /const typingWait = [\s\S]{0,120}this\._scaledPause\(TYPING_DELAY_MS\)/);
    assert.match(src, /_showStoryLine\(message, this\._scaledPause\(TYPING_DELAY_MS\), accumulatedDeliveries\[i\] \|\| null\)/);
    assert.match(src, /await this\._callVoice\?\.speak\(voice\.speakerId, voice\.text, [^\n]*\n\s*\{ delivery, onStart/);
});
