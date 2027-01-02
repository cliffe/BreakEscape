/**
 * The first time a call or message is refused because the person can see the player, their sight
 * cone is drawn over the room and blinks twice. Once per game session, in memory only. The phone
 * shrinking out of the way is the caller's job (phone-chat-minigame.js).
 */
import { drawLOSCone, clearLOSCone } from './npc-los.js';
import { sightSettings } from './suspect-calls.js';

export const FLASH_MS = 1800;
/** Orange-red: reads on pale office floors and on unlit rooms. */
export const FLASH_COLOUR = 0xff5a1f;
/** Ms into the flash at which the cone goes off, on, off, on. */
const BLINKS = [500, 700, 1200, 1400];

let shown = false;

export function resetSightFlash() { shown = false; }

/**
 * Returns `{ end() }`, or null when this session has had its flash or the cone can't be drawn.
 * `onEnd` runs once, after FLASH_MS, end() or the scene shutting down.
 */
export function startSightFlash(personId, { onEnd } = {}, win = window) {
    if (shown) return null;
    const person = win.npcManager?.getNPC?.(personId);
    const scene = (person?._sprite || person?.sprite)?.scene;
    if (!scene) return null;
    let cones = [];
    try {
        // Drawn twice: the debug cone's own fill is too faint for a glance
        cones = [0, 1].map(() => drawLOSCone(scene, person, sightSettings(person), FLASH_COLOUR)).filter(Boolean);
    } catch (e) {
        console.warn('[sight flash] cone not drawn', e);
    }
    if (!cones.length) return null;
    shown = true;

    let live = true;
    const timers = BLINKS.map((ms, i) => setTimeout(() => cones.forEach(c => c.setVisible?.(i % 2 === 1)), ms));
    const end = () => {
        if (!live) return;
        live = false;
        timers.forEach(clearTimeout);
        cones.forEach(clearLOSCone);
        scene.events?.off?.('shutdown', end);
        onEnd?.();
    };
    timers.push(setTimeout(end, FLASH_MS));
    scene.events?.once?.('shutdown', end);
    return { end };
}
