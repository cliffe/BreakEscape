// Placement for objects with no set place (core/rooms.js). The numbers come from a string
// (mission, room, object), so an object lands in the same spot for every player and every load.
// Pure: no Phaser, no window.

// FNV-1a, 32 bit
function hashString(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    }
    return h >>> 0;
}

/** A Math.random() stand-in (0 <= n < 1) whose sequence depends only on `key` (mulberry32). */
export function seededRandom(key) {
    let a = hashString(key);
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** The seed for one object: its id, or (with no id) its name, type and place in the room's list. */
export function placeKey(mission, roomId, obj, index) {
    const who = obj?.id ? ['id', obj.id] : ['at', obj?.name, obj?.type, index];
    return JSON.stringify([mission || '', roomId, ...who]);
}

/**
 * Draw spots in [minX, minX+width) x [minY, minY+height) until one is free, at most
 * maxAttempts times; the last draw stands if none is. A height of 0 or less gives minY.
 */
export function pickSpot(random, { minX, minY, width, height }, isTaken, maxAttempts = 50) {
    let x, y;
    let attempts = 0;
    do {
        x = minX + random() * width;
        y = minY + (height > 0 ? random() * height : 0);
        attempts++;
    } while (attempts < maxAttempts && isTaken(x, y));
    return { x, y, attempts };
}
