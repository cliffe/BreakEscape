// Eldritch Hacker sound config: its five playlists, every other playlist unchanged,
// and every music and ambience file they or the lodge loop registry name exists.
// Run with: node test/js/eh-lodge-sound-config.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
globalThis.window = {};
const tmp = mkdtempSync(join(tmpdir(), 'eh-lodge-sound-test-'));
writeFileSync(join(tmp, 'music-config.mjs'), readFileSync(join(root, 'public/break_escape/js/music/music-config.js'), 'utf8'));
const { MUSIC_CONFIG } = await import(pathToFileURL(join(tmp, 'music-config.mjs')).href);
const musicDir = join(root, 'public/break_escape/assets/music');
const soundsDir = join(root, 'public/break_escape/assets/sounds');
const smSrc = readFileSync(join(root, 'public/break_escape/js/systems/sound-manager.js'), 'utf8');

const NEW = ['eh', 'eh_sea', 'eh_deep', 'eh_threat', 'eh_rite'];
// sha256 of JSON.stringify of the playlists that existed before the lodge ones (origin/main, 22 Dec)
const OTHERS_SHA = '699867642b7a204f50d514d5ce8dd4087bb461fdfbe13d1fcf72e35145c0bdc1';

test('every playlist but the Eldritch Hacker ones is unchanged', () => {
    const others = {};
    for (const [k, v] of Object.entries(MUSIC_CONFIG.playlists)) if (!NEW.includes(k)) others[k] = v;
    assert.deepEqual(Object.keys(others), ['noir', 'threat', 'spy-action', 'cutscene', 'vocals', 'end', 'victory', 'peacefolk', 'silence']);
    assert.equal(createHash('sha256').update(JSON.stringify(others)).digest('hex'), OTHERS_SHA);
    assert.equal(MUSIC_CONFIG.defaultPlaylist, 'noir');
});

test('the Eldritch Hacker playlists use every Horror track, and nothing from the other scores', () => {
    const used = new Set();
    for (const k of NEW) {
        const { tracks, displayName } = MUSIC_CONFIG.playlists[k];
        assert.ok(displayName && tracks.length >= 2, k);
        for (const t of tracks) {
            assert.equal(t.file, `Horror/${t.title}.mp3`);
            used.add(t.file.slice('Horror/'.length));
        }
    }
    assert.deepEqual([...used].sort(), readdirSync(join(musicDir, 'Horror')).sort());
});

test('the sung chants are in eh_rite alone', () => {
    const sung = (t) => /Shanty/.test(t.title);
    assert.ok(MUSIC_CONFIG.playlists.eh_rite.tracks.every(sung));
    for (const k of NEW.filter((n) => n !== 'eh_rite')) assert.ok(!MUSIC_CONFIG.playlists[k].tracks.some(sung), k);
});

test('the end playlist still carries the credits track Shadow Code 2', () => {
    assert.ok(MUSIC_CONFIG.playlists.end.tracks.some(t => t.title === 'Shadow Code 2'));
});

test('every track of every playlist exists on disk', () => {
    for (const [name, pl] of Object.entries(MUSIC_CONFIG.playlists)) {
        for (const tr of pl.tracks) assert.ok(existsSync(join(musicDir, tr.file)), `${name}: ${tr.file}`);
    }
});

test('every lodge loop in the sound manager registry exists, and is OGG', () => {
    const block = smSrc.match(/export const LAZY_LOOPS = \{([\s\S]*?)\};/)[1];
    const files = [...block.matchAll(/(\w+):\s*'([^']+)'/g)];
    assert.equal(files.length, 7);
    for (const sea of ['eh_sea_shore', 'eh_sea_waves']) assert.ok(files.some(f => f[1] === `${sea}_rain`), `${sea} has a rain mix`);
    for (const [, key, file] of files) {
        assert.match(file, /^sounds\/.*\.ogg$/, key);
        assert.ok(existsSync(join(root, 'public/break_escape/assets', file)), file);
    }
    assert.ok(existsSync(soundsDir));
});

test('lodge loops are not in the eager preload list', () => {
    const preload = smSrc.slice(smSrc.indexOf('preloadSounds() {'), smSrc.indexOf('loadLoopsForRooms('));
    assert.ok(!/load\.audio\('eh_/.test(preload));
    const init = smSrc.slice(smSrc.indexOf('initializeSounds() {'), smSrc.indexOf('getVolumeForSound'));
    assert.ok(!/'eh_/.test(init));
});

test('the threat music gives way to the lodge playlist when Dagon is beaten, and stays off after it', () => {
    const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
    const lines = erb.split('\n').filter((l) => /^\s*\{"trigger": .*"playlist": "eh/.test(l));
    const events = lines.map((l) => JSON.parse(l.trim().replace(/,$/, '')));
    const down = events.find((e) => e.trigger === 'global_variable_changed:lodge_dreamer_down');
    assert.deepEqual([down.playlist, down.condition], ['eh', "value === true && window.MusicController.getState().playlist !== 'eh'"]);
    for (const t of ['game_loaded', 'npc_hostile_state_changed']) {
        const threat = events.find((e) => e.trigger === t && e.playlist === 'eh_threat');
        assert.match(threat.condition, /globalVars\.lodge_dreamer_down !== true/, t);
    }
});
