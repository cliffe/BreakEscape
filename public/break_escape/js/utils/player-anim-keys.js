/**
 * The player's animations, built from the avatar atlas's frame names (core/player.js).
 *
 * Phaser's animation manager is global: an animation keyed 'hit_south' serves every sprite,
 * and each of its frames names the texture it came from. So when the avatar changes, every
 * key built from the old atlas has to go, not only idle, walk and punch, or the next hit,
 * knock-out or seated pose plays the old character (owner playtest 29 Dec, point 10).
 * createPlayerAtlasAnims records each key it makes; removePlayerAnims takes them all away.
 */

// Atlas direction -> player direction (idle and walk keys use the player's words)
export const DIRECTION_MAP = Object.freeze({
    east: 'right',
    west: 'left',
    north: 'up',
    south: 'down',
    'north-east': 'up-right',
    'north-west': 'up-left',
    'south-east': 'down-right',
    'south-west': 'down-left'
});

// Atlas animation -> player animation
export const ANIM_TYPE_MAP = Object.freeze({
    'breathing-idle': 'idle',
    walk: 'walk',
    'taking-punch': 'hit'
});

// Keys the player had before this module kept a record (an older page's animations)
const COMPASS = ['north', 'south', 'east', 'west', 'north-east', 'north-west', 'south-east', 'south-west'];
export const LEGACY_PLAYER_ANIM_KEYS = Object.freeze([
    ...['idle', 'walk'].flatMap((t) => Object.values(DIRECTION_MAP).map((d) => `${t}-${d}`)),
    'punch-down', 'punch-up', 'punch-left', 'punch-right',
    ...COMPASS.flatMap((d) => ['cross-punch', 'lead-jab', 'hit', 'falling-back-death', 'sit',
        'pose_drink', 'pose_use', 'pose_phone'].map((t) => `${t}_${d}`))
]);

/** { 'walk_east': ['walk_east_frame_000', ...] } from an atlas's frame names, frames sorted. */
export function atlasAnimGroups(frameNames) {
    const groups = {};
    for (const name of frameNames || []) {
        const match = /^(.+)_frame_\d+$/.exec(name);
        if (!match) continue;
        (groups[match[1]] ||= []).push(name);
    }
    for (const frames of Object.values(groups)) frames.sort();
    return groups;
}

/** 'breathing-idle_east' -> { key: 'idle-right', type: 'idle', direction: 'east' }; 'taking-punch_south' -> 'hit_south'. */
export function playerAnimKey(atlasAnimKey) {
    const parts = atlasAnimKey.split('_');
    const direction = parts[parts.length - 1];
    const atlasType = parts.slice(0, -1).join('_');
    const type = ANIM_TYPE_MAP[atlasType] || atlasType;
    const key = type === 'idle' || type === 'walk'
        ? `${type}-${DIRECTION_MAP[direction] || direction}`
        : `${type}_${direction}`;
    return { key, type, direction };
}

/** True when every frame of the animation comes from textureKey. */
export function animUsesOnlyTexture(anim, textureKey) {
    const frames = anim?.frames;
    if (!Array.isArray(frames) || frames.length === 0) return false;
    return frames.every((f) => f?.textureKey === textureKey);
}

/**
 * Make the player's animations from one atlas. A key that already exists is kept only when all
 * its frames come from this atlas; one left from another avatar is replaced. Returns the keys made
 * or kept, for removePlayerAnims.
 * @param {object} anims - the game's animation manager (exists, get, remove, create)
 * @param {string} spriteSheet - the atlas texture key
 * @param {string[]} frameNames - the atlas's frame names
 * @param {{idleFrameRate?:number, walkFrameRate?:number, punchFrameRate?:number}} rates
 */
export function createPlayerAtlasAnims(anims, spriteSheet, frameNames, rates = {}) {
    const idleFrameRate = rates.idleFrameRate || 6;   // slower, for the breathing
    const walkFrameRate = rates.walkFrameRate || 10;
    const punchFrameRate = rates.punchFrameRate || 12;
    const framework = {
        walk: { frameRate: walkFrameRate, repeat: -1 },
        'cross-punch': { frameRate: punchFrameRate, repeat: 0 },
        'lead-jab': { frameRate: punchFrameRate, repeat: 0 },
        hit: { frameRate: 12, repeat: 0 },
        'falling-back-death': { frameRate: 10, repeat: 0 }
    };
    const made = [];
    for (const [atlasKey, frames] of Object.entries(atlasAnimGroups(frameNames))) {
        const { key, type } = playerAnimKey(atlasKey);
        if (anims.exists(key)) {
            if (animUsesOnlyTexture(anims.get(key), spriteSheet)) { made.push(key); continue; }
            anims.remove(key);   // another avatar's frames
        }
        if (type === 'idle') {
            // Hold the rotation frame for 2 s, then loop the breathing frames
            anims.create({
                key,
                frames: [
                    { key: spriteSheet, frame: frames[0], duration: 2000 },
                    ...frames.slice(1).map((frame) => ({ key: spriteSheet, frame, duration: 200 }))
                ],
                frameRate: idleFrameRate,
                repeat: -1
            });
        } else {
            const cfg = framework[type] || { frameRate: walkFrameRate, repeat: -1 };
            anims.create({
                key,
                frames: frames.map((frame) => ({ key: spriteSheet, frame })),
                frameRate: cfg.frameRate,
                repeat: cfg.repeat
            });
        }
        made.push(key);
    }
    return made;
}

/** Remove each key that exists. Returns the keys removed. */
export function removePlayerAnims(anims, keys) {
    const removed = [];
    for (const key of new Set(keys)) {
        if (anims.exists(key)) { anims.remove(key); removed.push(key); }
    }
    return removed;
}
