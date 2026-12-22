/**
 * Object tints: the colour a `tint_objects` action puts on every sprite of one texture in a room
 * (battery racks turning red when the hydrogen alarm goes off).
 *
 * A tint is kept per room and texture for the life of the page, so it also reaches a room that is
 * made after the action ran (core/rooms.js calls syncRoom) and stays when the player walks past:
 * the colour is `sprite.actionTint`, which interactions.js and the fingerprint view rest at when a
 * highlight ends (their local restTint; a compromise mark's own tint goes first). After a reload
 * the timer dispatcher runs the tints of the timers that had fired again, which fills this again.
 */

const win = () => (typeof window !== 'undefined' ? window : {});

const DEFAULT_TINT = 0xFF4422;

export class ObjectTints {
    constructor() {
        this.tints = new Map(); // roomId -> Map(textureKey -> { color, pulse })
    }

    /** Record a tint and put it on the room's sprites now, if the room is made. Returns how many were tinted. */
    tint({ roomId, textureKey, color = DEFAULT_TINT, pulse = true } = {}) {
        if (!roomId || !textureKey) return 0;
        if (!this.tints.has(roomId)) this.tints.set(roomId, new Map());
        this.tints.get(roomId).set(textureKey, { color, pulse });
        return this.syncRoom(roomId);
    }

    /** Put the recorded tints on a room's sprites (called when a room has just been made). */
    syncRoom(roomId) {
        const wanted = this.tints.get(roomId);
        if (!wanted) return 0;
        let tinted = 0;
        for (const sprite of Object.values(win().rooms?.[roomId]?.objects || {})) {
            if (!sprite || sprite.active === false || typeof sprite.setTint !== 'function') continue;
            const look = wanted.get(sprite.texture?.key);
            if (!look) continue;
            this._apply(sprite, look);
            tinted++;
        }
        return tinted;
    }

    _apply(sprite, { color, pulse }) {
        sprite.actionTint = color;
        // Under a highlight the colour shows when the highlight ends; a compromise mark keeps its own
        if (!sprite.isHighlighted && sprite.compromiseTint === undefined) sprite.setTint(color);
        if (pulse && !sprite._tintPulse && sprite.scene?.tweens) {
            sprite._tintPulse = sprite.scene.tweens.add({
                targets: sprite,
                alpha: { from: 1.0, to: 0.65 },
                duration: 900,
                yoyo: true,
                repeat: -1
            });
        } else if (!pulse && sprite._tintPulse) {
            sprite._tintPulse.stop?.();
            sprite._tintPulse = null;
            sprite.setAlpha?.(1);
        }
    }
}

/** Build the live instance. Idempotent. */
export function installObjectTints() {
    const w = win();
    w.objectTints ||= new ObjectTints();
    return w.objectTints;
}
