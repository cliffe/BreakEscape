/**
 * Animated props (candle flames): a 4-frame sheet per prop texture, one frame rate per sheet.
 *
 * Opt-in. A scenario with no top-level "propAnimations" renders every prop exactly as before
 * (m01-m10 included). With one, the catalogued sheets animate:
 *   "propAnimations": { "spooky-candles2": { "fps": 2 }, "spooky-candles": false }
 * Keys are texture keys; { fps } overrides that sheet's rate (clamped 1-8), false turns the
 * sheet off. There is no per-object rate. Under prefers-reduced-motion the sprite holds frame 0.
 *
 * A 4-frame loop at 8 fps (the clamp) cycles at 2 Hz, inside the 3-a-second flash limit, and
 * every frame of a sheet has the same brightness (test/js/prop-animations.test.mjs checks it).
 *
 * Reached through window (set by the import in main.js), so rooms.js, game.js and lighting.js
 * gain no import and their test harnesses are untouched:
 *   window.queuePropAnimationLoads(scene, scenario)   game.js preload, when the scenario JSON arrives
 *   window.createPropAnimations(scene, scenario)      game.js create, once, before rooms exist
 *   window.applyPropAnimation(sprite, baseKey, scenario)  rooms.js, right after add.sprite
 *   window.stopPropAnimation(sprite)                  rooms.js, before a spriteVariants swap
 * Frames are the static prop's size, so origin, depth and footprint do not change. The static
 * PNGs stay (Tiled uses them); lighting.js emitterKey() reads sprite._animBaseKey so emitters
 * still match the base key.
 */
import { prefersReducedMotion } from './sprite-breath.js';

export const FPS_RANGE = [1, 8];
export const DEFAULT_FPS = 4;

export const PROP_ANIMATIONS = {
    'spooky-candles':  { sheet: 'objects/spooky-candles_flame4.png',  frameWidth: 48, frameHeight: 52, frames: 4, fps: DEFAULT_FPS },
    'spooky-candles2': { sheet: 'objects/spooky-candles2_flame4.png', frameWidth: 46, frameHeight: 52, frames: 4, fps: DEFAULT_FPS },
    // Eldritch Hacker lodge shared kit (tools/eh_art/make_flame4.py builds the sheets). The iron pole lantern
    // (eh_lodge_iron_pole_lantern) keeps its flame inside the glass and is static.
    'spooky-candles-eh_lodge_stand':   { sheet: 'objects/spooky-candles-eh_lodge_stand_flame4.png',   frameWidth: 23, frameHeight: 39, frames: 4, fps: DEFAULT_FPS },
    'spooky-candles-eh_lodge_cluster': { sheet: 'objects/spooky-candles-eh_lodge_cluster_flame4.png', frameWidth: 34, frameHeight: 30, frames: 4, fps: DEFAULT_FPS },
    'spooky-candles-eh_lodge_candelabra': { sheet: 'objects/spooky-candles-eh_lodge_candelabra_flame4.png', frameWidth: 25, frameHeight: 60, frames: 4, fps: DEFAULT_FPS },
    'torch-eh_lodge_wall':             { sheet: 'objects/torch-eh_lodge_wall_flame4.png',             frameWidth: 16, frameHeight: 35, frames: 4, fps: DEFAULT_FPS },
    // A3: the same torch cut to its top 24 rows so it fits under the back wall at the moved sea steps light
    'torch-eh_lodge_wall_short':       { sheet: 'objects/torch-eh_lodge_wall_short_flame4.png',       frameWidth: 16, frameHeight: 24, frames: 4, fps: DEFAULT_FPS },
    // A4: the quay's storm lantern; its flame sits inside the glass, so frames swap whole pixels (make_flame4.py frame_glass)
    'eh_lodge_storm_lantern':        { sheet: 'objects/eh_lodge_storm_lantern_flame4.png',        frameWidth: 24, frameHeight: 41, frames: 4, fps: DEFAULT_FPS }
};

/** The texture/animation key a base key's frames live under. */
export const animKey = (baseKey) => `${baseKey}__anim`;

const clampFps = (v) => Math.min(FPS_RANGE[1], Math.max(FPS_RANGE[0], v));

/** The enabled catalogue entry for baseKey in this scenario (fps applied), or null. */
export function resolvePropAnimation(baseKey, scenario) {
    const base = Object.prototype.hasOwnProperty.call(PROP_ANIMATIONS, baseKey) ? PROP_ANIMATIONS[baseKey] : null;
    if (!base) return null;
    const cfg = scenario?.propAnimations;
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return null;   // opt-in
    const own = Object.prototype.hasOwnProperty.call(cfg, baseKey) ? cfg[baseKey] : undefined;
    if (own === false) return null;
    let fps = base.fps;
    if (own && typeof own === 'object' && typeof own.fps === 'number' && Number.isFinite(own.fps)) fps = own.fps;
    return { ...base, fps: clampFps(fps) };
}

/** Every enabled entry, as [baseKey, entry] pairs. */
export function enabledPropAnimations(scenario) {
    return Object.keys(PROP_ANIMATIONS)
        .map((key) => [key, resolvePropAnimation(key, scenario)])
        .filter(([, entry]) => entry);
}

/** Queue the sheets an opted-in scenario uses. Safe while the loader is running. */
export function queuePropAnimationLoads(scene, scenario) {
    for (const [key, entry] of enabledPropAnimations(scenario)) {
        const k = animKey(key);
        if (scene.textures?.exists?.(k)) continue;
        scene.load.spritesheet(k, entry.sheet, { frameWidth: entry.frameWidth, frameHeight: entry.frameHeight });
    }
}

/** Make one looping animation per enabled sheet, at that sheet's rate. */
export function createPropAnimations(scene, scenario) {
    for (const [key, entry] of enabledPropAnimations(scenario)) {
        const k = animKey(key);
        if (!scene.textures?.exists?.(k) || scene.anims.exists(k)) continue;
        scene.anims.create({
            key: k,
            frames: scene.anims.generateFrameNumbers(k, { start: 0, end: entry.frames - 1 }),
            frameRate: entry.fps,
            repeat: -1
        });
    }
}

// The player's atmosphere level (systems/atmosphere/) holds the flames still below "full". A sprite made while it does is
// set up on its animated sheet at frame 0, so switching the level back up can start it (the atmosphere settings
// listener walks sprites carrying _animBaseKey).
const flamesSwitchedOff = () => typeof window !== 'undefined' && window.atmosphere?.flamesAllowed?.() === false;

/**
 * Switch a freshly made object sprite to its animated sheet. Returns true if it animates.
 * Starts on a random frame so candles drift out of step; reduced motion holds frame 0.
 */
export function applyPropAnimation(sprite, baseKey, scenario, { reduced = prefersReducedMotion() || flamesSwitchedOff(), random = Math.random } = {}) {
    const entry = resolvePropAnimation(baseKey, scenario);
    const scene = sprite?.scene;
    const k = animKey(baseKey);
    if (!entry || !scene?.textures?.exists?.(k)) return false;
    sprite._animBaseKey = baseKey;
    sprite.setTexture(k, 0);
    if (reduced || !scene.anims.exists(k)) return true;
    sprite.anims.play({ key: k, startFrame: Math.floor(random() * entry.frames) % entry.frames });
    return true;
}

/** Stop a sprite's prop animation (a spriteVariants swap is about to give it another texture). */
export function stopPropAnimation(sprite) {
    if (!sprite?._animBaseKey) return;
    sprite.anims?.stop?.();
    sprite._animBaseKey = undefined;
}

if (typeof window !== 'undefined') {
    window.queuePropAnimationLoads = queuePropAnimationLoads;
    window.createPropAnimations = createPropAnimations;
    window.applyPropAnimation = applyPropAnimation;
    window.stopPropAnimation = stopPropAnimation;
}
