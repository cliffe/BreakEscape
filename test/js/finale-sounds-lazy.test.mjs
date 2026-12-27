// The finale one-shots (tools/finale_sounds.py) load only for a scenario whose cthulhuFight.sounds
// names them, after the lodge loops, through the same queue; they play on the effects volume and
// fall silent with the rest when sound is off. Every file exists, is mono OGG Vorbis and small.
// Run with: node test/js/finale-sounds-lazy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import SoundManager, { LAZY_LOOPS, LAZY_EFFECTS } from '../../public/break_escape/js/systems/sound-manager.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const KEYS = ['hit', 'horn', 'roar', 'shriek', 'groan', 'splash', 'drip', 'masonry'].map(k => `eh_finale_${k}`);

function rig() {
    const queued = [];
    const handlers = {};
    const load = {
        starts: 0,
        loading: false,
        audio(key, files) { queued.push({ key, files }); },
        on(ev, fn) { (handlers[ev] ||= []).push({ fn, once: false }); },
        once(ev, fn) { (handlers[ev] ||= []).push({ fn, once: true }); },
        off(ev, fn) { handlers[ev] = (handlers[ev] || []).filter(h => h.fn !== fn); },
        isLoading() { return this.loading; },
        start() { this.starts++; this.loading = true; }
    };
    const emit = (ev, ...a) => {
        if (ev === 'complete') load.loading = false;
        const list = (handlers[ev] || []).slice();
        handlers[ev] = (handlers[ev] || []).filter(h => !h.once);
        list.forEach(h => h.fn(...a));
    };
    const played = [];
    const scene = {
        load,
        sound: {
            add(key, cfg) {
                return { key, volume: cfg?.volume, isPlaying: false, setVolume(v) { this.volume = v; }, play() { played.push(key); }, setLoop() {} };
            }
        }
    };
    return { sm: new SoundManager(scene), queued, load, emit, played };
}

// drain the queue: answer each queued file as loaded
function drain(queued, emit) {
    for (let i = 0; i < 50 && queued.length > i; i++) {
        emit('filecomplete', queued[i].key); emit('complete');
    }
}

console.warn = () => {};
console.log = () => {};

test('a scenario without a cthulhuFight fetches no finale sound', () => {
    globalThis.window = { gameScenario: { rooms: {} } };
    const { sm, queued, emit } = rig();
    sm.loadLoopsForRooms({ a: { ambientSound: 'eh_drips' } }, 'a');
    drain(queued, emit);
    assert.deepEqual(queued.map(q => q.key), ['eh_drips']);
});

test('a cthulhuFight queues only the finale keys it names, after the room loops', () => {
    globalThis.window = { gameScenario: { cthulhuFight: { sounds: { hit: 'eh_finale_hit', roar: 'eh_finale_roar', slam: 'body_fall', groan: 'eh_finale_hit', odd: 'eh_finale_nope' } } } };
    const { sm, queued, emit } = rig();
    sm.loadLoopsForRooms({ a: { ambientSound: 'eh_sea_shore' } }, 'a');
    drain(queued, emit);
    assert.deepEqual(queued.map(q => q.key), ['eh_sea_shore', 'eh_finale_hit', 'eh_finale_roar']);
    assert.deepEqual(queued[1].files, [LAZY_EFFECTS.eh_finale_hit]);
});

test('a loaded finale sound plays on the effects volume, follows it, and is silent when sound is off', () => {
    globalThis.window = { gameScenario: { cthulhuFight: { sounds: { horn: 'eh_finale_horn' } } } };
    const { sm, queued, emit, played } = rig();
    sm.loadLoopsForRooms({}, undefined);
    drain(queued, emit);
    const s = sm.sounds.eh_finale_horn;
    assert.ok(s, 'added to the manager');
    assert.equal(s.volume, sm.volumeSettings.effects * sm.masterVolume);
    sm.play('eh_finale_horn');
    assert.deepEqual(played, ['eh_finale_horn']);
    assert.equal(s.volume, sm.volumeSettings.effects);
    sm.setCategoryVolume('effects', 0.4);
    sm.setMasterVolume(0.5);
    sm.play('eh_finale_horn');
    assert.equal(s.volume, 0.4 * 0.5);
    sm.setEnabled(false);
    sm.play('eh_finale_horn');
    assert.equal(played.length, 2, 'muted: no play');
    sm.setEnabled(true);
    sm.toggle();
    sm.play('eh_finale_horn');
    assert.equal(played.length, 2, 'toggled off: no play');
});

test('every finale key is registered, is not a loop, and its file is small mono OGG Vorbis', () => {
    assert.deepEqual(Object.keys(LAZY_EFFECTS), KEYS);
    let total = 0;
    for (const key of KEYS) {
        assert.equal(LAZY_LOOPS[key], undefined, key);
        const path = join(root, 'public/break_escape/assets', LAZY_EFFECTS[key]);
        assert.ok(existsSync(path), path);
        const buf = readFileSync(path);
        assert.equal(buf.subarray(0, 4).toString('latin1'), 'OggS', key);
        const id = buf.indexOf(Buffer.from('\x01vorbis', 'latin1'));
        assert.ok(id > 0, `${key}: Vorbis`);
        assert.equal(buf[id + 11], 1, `${key}: mono`);
        total += statSync(path).size;
    }
    assert.ok(total < 300 * 1024, `finale sounds total ${total} bytes`);
});

test('finale sounds are not in the eager preload or init lists', () => {
    const src = readFileSync(join(root, 'public/break_escape/js/systems/sound-manager.js'), 'utf8');
    const preload = src.slice(src.indexOf('preloadSounds() {'), src.indexOf('loadLoopsForRooms('));
    assert.ok(!/eh_finale_/.test(preload));
    const init = src.slice(src.indexOf('initializeSounds() {'), src.indexOf('getVolumeForSound'));
    assert.ok(!/eh_finale_/.test(init));
});
