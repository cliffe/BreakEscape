// Owner playtest 29 Dec, point 10: after an avatar change the punched reaction sometimes played
// the OLD character. Phaser's animation manager is global and core/player.js removed only idle,
// walk and punch keys on a change, so hit_<dir>, falling-back-death_<dir>, sit_<dir> and the
// poses kept the old atlas's frames. These tests drive the real core/player.js (createPlayer,
// then updatePlayerSprite) over the real atlases, all 8 directions, with a manager that keeps
// each frame's texture key the way Phaser does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const chars = join(here, '../../public/break_escape/assets/characters');

const mk = (own = {}) => new Proxy(function () {}, { get: (t, k) => k in own ? own[k] : k === Symbol.toPrimitive ? () => 0 : mk(), apply: () => mk(), construct: () => mk() });
globalThis.window = globalThis;
globalThis.addEventListener = globalThis.addEventListener || (() => {});
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.Phaser = globalThis.Phaser || mk({ Math: { Clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), Distance: { Between: (a, b, c, d) => Math.hypot(c - a, d - b) } } });
globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => ({}) }), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };

const util = await import(pathToFileURL(join(js, 'utils/player-anim-keys.js')).href);
const playerMod = await import(pathToFileURL(join(js, 'core/player.js')).href);
const { playerHitAnimKey } = await import(pathToFileURL(join(js, 'systems/npc-combat.js')).href);
const { default: NPCCombat } = await import(pathToFileURL(join(js, 'systems/npc-combat.js')).href)
    .then((m) => ({ default: m.NPCCombat || m.default }));
const { PlayerCombat } = await import(pathToFileURL(join(js, 'systems/player-combat.js')).href);
const { initPlayerHealth } = await import(pathToFileURL(join(js, 'systems/player-health.js')).href);
const log = console.log;
console.log = () => {}; console.warn = () => {};

const COMPASS = ['north', 'south', 'east', 'west', 'north-east', 'north-west', 'south-east', 'south-west'];
const FACINGS = ['down', 'up', 'left', 'right', 'down-left', 'down-right', 'up-left', 'up-right'];
const atlasFrames = (key) => Object.keys(JSON.parse(readFileSync(join(chars, `${key}.json`), 'utf8')).frames);

/** Phaser's AnimationManager as far as player.js uses it: frames remember their texture. */
function fakeAnims() {
    const map = new Map();
    return {
        map,
        exists: (k) => map.has(k),
        get: (k) => map.get(k),
        remove: (k) => map.delete(k),
        create(cfg) {
            if (map.has(cfg.key)) return false;   // Phaser refuses a duplicate key
            map.set(cfg.key, { key: cfg.key, repeat: cfg.repeat, frameRate: cfg.frameRate,
                frames: cfg.frames.map((f) => ({ textureKey: f.key, textureFrame: f.frame })) });
            return map.get(cfg.key);
        }
    };
}

function fakeGame(atlases) {
    const anims = fakeAnims();
    const textures = new Map(atlases.map((k) => [k, atlasFrames(k)]));
    const sprite = {
        x: 0, y: 0, direction: 'down', isMoving: false, texture: { key: null }, frame: { name: null },
        setScale() { return this; }, setDepth() { return this; }, setFlipX() { return this; },
        setTexture(key, frame) { this.texture.key = key; this.frame.name = frame; return this; },
        originX: 0.5, originY: 0.5, scene: null, listeners: [],
        setOrigin(x, y) { this.originX = x; this.originY = y; return this; },
        on(event, fn, once = false) { this.listeners.push({ event, fn, once }); return this; },
        once(event, fn) { return this.on(event, fn, true); },
        off(event, fn) { this.listeners = this.listeners.filter((l) => l.event !== event || (fn && l.fn !== fn)); return this; },
        emit(event, ...args) {
            for (const l of this.listeners.filter((x) => x.event === event)) {
                if (l.once) this.listeners.splice(this.listeners.indexOf(l), 1);
                l.fn(...args);
            }
        },
        play(key) { this.anims.play(key); return this; },
        anims: {
            currentAnim: null, isPlaying: false,
            play(key) {
                const anim = anims.get(key);
                if (!anim) return;
                this.currentAnim = anim;
                this.isPlaying = true;
                sprite.setTexture(anim.frames[0].textureKey, anim.frames[0].textureFrame);
            },
            stop() { this.isPlaying = false; }
        }
    };
    // Phaser's globalRemove: a sprite playing the removed animation stops, with no 'animationcomplete'
    const remove = anims.remove;
    anims.remove = (k) => {
        if (sprite.anims.currentAnim === anims.get(k)) sprite.anims.stop();
        return remove(k);
    };
    /** Run the playing one-shot to its end, as Phaser would. */
    sprite.finish = () => {
        const anim = sprite.anims.currentAnim;
        if (!sprite.anims.isPlaying) return;
        const last = anim.frames.at(-1);
        sprite.setTexture(last.textureKey, last.textureFrame);
        sprite.emit('animationupdate', { key: anim.key, getTotalFrames: () => anim.frames.length }, { index: anim.frames.length });
        sprite.anims.stop();
        sprite.emit('animationcomplete', anim);
    };
    sprite.body = { setSize() {}, setOffset() {}, setCollideWorldBounds() {}, setBounce() {}, setDrag() {}, setFriction() {},
        velocity: { x: 0, y: 0 }, setVelocity() {} };
    const game = mk({
        anims,
        textures: { exists: (k) => textures.has(k), get: (k) => ({ getFrameNames: () => textures.get(k) || [] }) },
        add: { sprite: (x, y, key, frame) => { sprite.texture.key = key; sprite.frame.name = frame; return sprite; },
            circle: () => mk(), graphics: () => mk() },
        physics: { add: { existing() {} } },
        tweens: { add() {} }, time: { delayedCall: () => ({ remove() {} }) }
    });
    sprite.scene = game;
    return { game, anims, sprite };
}

/** Every player animation that holds a frame of textureKey. */
const usingTexture = (anims, textureKey) =>
    [...anims.map.values()].filter((a) => a.frames.some((f) => f.textureKey === textureKey)).map((a) => a.key);

function setup(first) {
    const w = fakeGame(['male_hacker_hood_v2', 'vivian_ashby', 'female_hacker_hood_v2']);
    window.gameScenario = { startRoom: 'A', rooms: { A: { connections: {} } }, player: { spriteSheet: first } };
    window.breakEscapeConfig = { playerSprite: first };
    window.rooms = {}; window.roomPositions = { A: { x: 0, y: 0 } };
    window.characterRegistry = undefined;
    window.playerCombat = undefined; window.playerHealth = undefined; window.eventDispatcher = undefined;
    playerMod.createPlayer(w.game);
    return w;
}

test('the real atlases carry every player animation in all 8 directions', () => {
    for (const key of ['male_hacker_hood_v2', 'vivian_ashby']) {
        const groups = util.atlasAnimGroups(atlasFrames(key));
        for (const type of ['breathing-idle', 'walk', 'cross-punch', 'lead-jab', 'taking-punch', 'falling-back-death', 'sit', 'pose_drink', 'pose_use', 'pose_phone']) {
            for (const d of COMPASS) assert.ok(groups[`${type}_${d}`], `${key} ${type}_${d}`);
        }
    }
});

test('after an avatar change no player animation keeps the old atlas (hit, KO, punch, sit, poses, 8 directions)', async () => {
    const w = setup('male_hacker_hood_v2');
    const before = [...w.anims.map.keys()];
    for (const f of FACINGS) assert.ok(before.includes(playerHitAnimKey(f)), `hit ${f} made`);

    assert.equal(await playerMod.updatePlayerSprite('vivian_ashby'), true);
    assert.deepEqual(usingTexture(w.anims, 'male_hacker_hood_v2'), []);
    for (const f of FACINGS) {
        const anim = w.anims.get(playerHitAnimKey(f));
        assert.ok(anim, `hit ${f}`);
        assert.ok(anim.frames.every((fr) => fr.textureKey === 'vivian_ashby'), `hit ${f} is the new avatar`);
        assert.equal(anim.repeat, 0, `hit ${f} does not loop`);
    }
    for (const d of COMPASS) {
        for (const key of [`falling-back-death_${d}`, `cross-punch_${d}`, `lead-jab_${d}`, `sit_${d}`, `pose_drink_${d}`, `pose_use_${d}`, `pose_phone_${d}`]) {
            assert.ok(w.anims.get(key)?.frames.every((fr) => fr.textureKey === 'vivian_ashby'), key);
        }
    }
    for (const f of FACINGS) {
        for (const key of [`idle-${f}`, `walk-${f}`]) assert.ok(w.anims.get(key)?.frames.every((fr) => fr.textureKey === 'vivian_ashby'), key);
    }
    assert.equal(w.sprite.texture.key, 'vivian_ashby');

    // and back again, and on to a third: still nothing left over
    assert.equal(await playerMod.updatePlayerSprite('male_hacker_hood_v2'), true);
    assert.deepEqual(usingTexture(w.anims, 'vivian_ashby'), []);
    assert.equal(await playerMod.updatePlayerSprite('female_hacker_hood_v2'), true);
    assert.deepEqual(usingTexture(w.anims, 'male_hacker_hood_v2'), []);
    assert.deepEqual(usingTexture(w.anims, 'vivian_ashby'), []);
    assert.equal(w.anims.map.size, before.length);
});

test('a key the new atlas lacks is removed, not left with the old frames', async () => {
    const w = setup('male_hacker_hood_v2');
    const trimmed = atlasFrames('vivian_ashby').filter((n) => !n.startsWith('taking-punch_south_') && !n.startsWith('sit_'));
    const anims = w.anims;
    // swap through the util directly with a trimmed atlas: what updatePlayerSprite does
    util.removePlayerAnims(anims, [...anims.map.keys()]);
    util.createPlayerAtlasAnims(anims, 'vivian_ashby', trimmed);
    assert.equal(anims.exists('hit_south'), false);
    assert.equal(anims.exists('sit_east'), false);
    assert.deepEqual(usingTexture(anims, 'male_hacker_hood_v2'), []);
});

test('animations left in the manager by an earlier load are rebuilt for the avatar now worn (reload path)', () => {
    const anims = fakeAnims();
    util.createPlayerAtlasAnims(anims, 'male_hacker_hood_v2', atlasFrames('male_hacker_hood_v2'));
    // a fresh page module (no record of those keys) builds the new avatar into the same manager
    const made = util.createPlayerAtlasAnims(anims, 'vivian_ashby', atlasFrames('vivian_ashby'));
    assert.deepEqual(usingTexture(anims, 'male_hacker_hood_v2'), []);
    for (const f of FACINGS) assert.ok(made.includes(playerHitAnimKey(f)));
    // the same avatar again keeps its animations as they are
    const hit = anims.get('hit_south');
    util.createPlayerAtlasAnims(anims, 'vivian_ashby', atlasFrames('vivian_ashby'));
    assert.equal(anims.get('hit_south'), hit);
});

test('frame rates and looping are as before: idle holds then breathes, hit and KO play once', () => {
    const anims = fakeAnims();
    util.createPlayerAtlasAnims(anims, 'vivian_ashby', atlasFrames('vivian_ashby'), { walkFrameRate: 9 });
    assert.equal(anims.get('idle-down').repeat, -1);
    assert.equal(anims.get('idle-down').frameRate, 6);
    assert.equal(anims.get('walk-left').frameRate, 9);
    assert.equal(anims.get('hit_south').frameRate, 12);
    assert.equal(anims.get('hit_south').repeat, 0);
    assert.equal(anims.get('falling-back-death_west').repeat, 0);
    assert.equal(anims.get('cross-punch_east').frameRate, 12);
    assert.equal(anims.get('lead-jab_east').repeat, 0);
});

const hitReaction = (sprite) => NPCCombat.prototype.playHitAnimation.call({}, sprite);
const lastFrame = (w, key) => w.anims.get(key).frames.at(-1).textureFrame;

test('a swap during a hit reaction ends standing idle in the new avatar', async () => {
    const w = setup('male_hacker_hood_v2');
    hitReaction(w.sprite);
    assert.equal(w.sprite.anims.currentAnim.key, 'hit_south');
    await playerMod.updatePlayerSprite('vivian_ashby');
    assert.equal(w.sprite.anims.currentAnim, w.anims.get('idle-down'));
    assert.equal(w.sprite.anims.isPlaying, true);
    assert.equal(w.sprite.texture.key, 'vivian_ashby');
});

test('the knock-out blow plays the fall, not the hit reaction, and the body stays down', () => {
    const w = setup('male_hacker_hood_v2');
    window.playerHealth = initPlayerHealth();
    window.playerHealth.damage(100000);
    hitReaction(w.sprite);
    assert.equal(w.sprite.anims.currentAnim.key, 'falling-back-death_south');
    w.sprite.finish();
    assert.equal(w.sprite.frame.name, lastFrame(w, 'falling-back-death_south'));
    assert.ok(Math.abs(w.sprite.originY - 0.1) < 1e-9);
});

test('a swap during or after a knock-out leaves the body down in the new avatar', async () => {
    for (const finished of [false, true]) {
        const w = setup('male_hacker_hood_v2');
        window.playerHealth = initPlayerHealth();
        window.playerHealth.damage(100000);
        if (finished) w.sprite.finish();
        for (const avatar of ['vivian_ashby', 'female_hacker_hood_v2']) {
            await playerMod.updatePlayerSprite(avatar);
            assert.equal(w.sprite.texture.key, avatar);
            assert.equal(w.sprite.anims.currentAnim, w.anims.get('falling-back-death_south'));
            assert.equal(w.sprite.anims.isPlaying, false);
            assert.equal(w.sprite.frame.name, lastFrame(w, 'falling-back-death_south'));
            assert.ok(Math.abs(w.sprite.originY - 0.1) < 1e-9, `origin ${w.sprite.originY}`);
        }
    }
});

test('a swap during a punch cancels it and the next punch is not blocked', async () => {
    const w = setup('male_hacker_hood_v2');
    let hits = 0;
    const combat = Object.assign(Object.create(PlayerCombat.prototype), {
        scene: w.game, isPunching: true, isBlocking: false, comboStep: 0, queuedPress: null,
        getCurrentModeConfig: () => ({ animationKey: 'lead-jab' }),
        checkForHits: () => { hits += 1; }
    });
    window.playerCombat = combat;
    combat.playPunchAnimation();
    assert.equal(w.sprite.anims.currentAnim.key, 'lead-jab_south');
    await playerMod.updatePlayerSprite('vivian_ashby');
    assert.equal(combat.isPunching, false);
    assert.equal(w.sprite.anims.currentAnim, w.anims.get('idle-down'));
    assert.equal(w.sprite.listeners.filter((l) => l.event === 'animationcomplete').length, 0);
    combat.isPunching = true;
    combat.playPunchAnimation();
    w.sprite.finish();
    assert.equal(hits, 1, 'only the new punch lands');
    assert.equal(combat.isPunching, false);
});

test('a held pose stays across a swap', async () => {
    const w = setup('male_hacker_hood_v2');
    w.sprite.anims.play('pose_phone_south');
    await playerMod.updatePlayerSprite('vivian_ashby');
    assert.equal(w.sprite.anims.currentAnim, w.anims.get('pose_phone_south'));
    assert.equal(w.sprite.anims.isPlaying, true);
    assert.equal(w.sprite.texture.key, 'vivian_ashby');
});

test('the legacy list covers hit, KO and sit in every direction', () => {
    for (const d of COMPASS) {
        for (const t of ['hit', 'falling-back-death', 'sit', 'cross-punch', 'lead-jab']) assert.ok(util.LEGACY_PLAYER_ANIM_KEYS.includes(`${t}_${d}`));
    }
    log('player-anim-swap: ok');
});
