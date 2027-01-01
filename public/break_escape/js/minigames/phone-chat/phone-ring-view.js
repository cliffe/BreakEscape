/**
 * The ringing view for an `inRoom` contact (someone in the building): while their phone rings the
 * phone shrinks to a banner so the room shows and the player can watch them answer. The minigame
 * stays open, so the player cannot move, and its see-through container still takes every tap.
 *
 * No imports, so node tests load it on its own.
 */

/** From the moment they pick up to the phone coming back and the story opening. */
export const ANSWER_BEAT_MS = 1000;
/** A busy person: one burst of the ring-back, then "Busy". */
export const BUSY_RING_MS = 1000;
/** How long the "can see you" sentence stays on the call screen before the call closes. */
export const SEEN_BEAT_MS = 3000;
export const seenText = (name) => `${name} can see you from here. Move out of sight, then call.`;
export const RING_VIEW_CLASS = 'phone-suspect-ringing';

/**
 * 'top' unless the person being called is in the top third of the screen, then 'bottom', so the
 * banner never sits over them. Off screen or unknown: 'top'.
 * @param {number|null} screenFraction - their height on the game view, 0 top to 1 bottom
 */
export function bannerEdge(screenFraction) {
    return screenFraction !== null && screenFraction >= -0.1 && screenFraction < 0.4 ? 'bottom' : 'top';
}

/** Where `personId` is on the camera's view, 0 (top) to 1 (bottom), or null. */
export function screenFractionOf(personId, win = window) {
    const npc = win.npcManager?.getNPC?.(personId);
    const sprite = npc?._sprite || npc?.sprite;
    const view = sprite?.scene?.cameras?.main?.worldView;
    if (!view?.height || !Number.isFinite(sprite.y)) return null;
    return (sprite.y - view.y) / view.height;
}

/**
 * Shrink the phone in `container` to the banner. Returns `{ pickedUp(), end() }`; end() is safe to
 * call more than once.
 */
export function openRingView(container, { name, edge = 'top', onHangUp }, doc = document) {
    const banner = doc.createElement('div');
    banner.className = `phone-ring-banner phone-ring-banner-${edge}`;
    const line = doc.createElement('div');
    line.className = 'phone-ring-banner-text';
    line.setAttribute('role', 'status');
    line.textContent = `Calling ${name}...`;
    const hang = doc.createElement('button');
    hang.type = 'button';
    hang.className = 'phone-ring-banner-hangup';
    hang.textContent = 'Hang up';
    hang.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        onHangUp?.();
    });
    banner.appendChild(line);
    banner.appendChild(hang);
    container.appendChild(banner);
    container.classList.add(RING_VIEW_CLASS);
    return {
        pickedUp() { line.textContent = `${name} picked up.`; },
        end() {
            container.classList.remove(RING_VIEW_CLASS);
            banner.remove();
        }
    };
}
