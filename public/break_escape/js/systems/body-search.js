/**
 * Body search (KO rule, accusation.searchBody): a member knocked out in an accusation fight gets a "Search <name>"
 * spot on the torso. Tapping it (click, E or tap: it is a plain room object, handled by interactions.js) asks the
 * deduction runtime to settle the fight with `search: true`; only then does the server say anything that differs by
 * role. The spot is the same for a cultist and an innocent: same icon, label, size and place.
 *
 * A tap on the body itself counts as a tap on its spot (bodyOf, read by core/game.js gatherInteractablesNearClick).
 *
 * Installed by deduction-runtime.js only when the case view carries `searchBody: true`; without it window.bodySearch
 * is undefined, so the two shared lines that call it (interactions.js, npc-hostile.js) do nothing.
 *
 * The spot is never saved. A reload calls restore() for each knocked-out member whose accusation is still open:
 * the spot comes back at the body if the player is in the body's room, otherwise the search is posted for the player
 * (`auto`). Leaving the room where a spot lies posts the same auto search, so no body is left unsearched.
 */

export const BODY_SEARCH_TYPE = 'body_search';
export const BODY_SEARCH_TEXTURE = 'body_search_icon';
export const BODY_SEARCH_ICON_PATH = 'icons/menu-examine.png';
/** The KO drop ring slot facing the torso (degrees, 270 is up from the feet): drops skip it while a spot is there. */
export const TORSO_ANGLE = 270;
export const RESTORE_POLL_MS = 250;
export const RESTORE_TRIES = 40;

export const spotId = (npcId) => `body_search_${npcId}`;

/**
 * The middle of the lying body as it is drawn. The fall lowers the picture (40 px for a stock 80 px cell,
 * sprite._koDropPx for a large atlas) and leaves sprite.x/y alone, so this holds before, during and after the fall
 * and after a reload. The physics body stays where the feet stood, well above the drawn body: behind a desk that put
 * the spot on the far side of it. Same box as koBodyRect (npc-hostile.js); body-search.test.mjs keeps them equal. Pure.
 */
export function spotCentre(sprite) {
    const h = sprite.displayHeight || 80;
    const drop = Number.isFinite(sprite._koDropPx) ? sprite._koDropPx : h * 0.5;
    return { x: Math.round(sprite.x), y: Math.round(sprite.y + h * 0.115 + drop) };
}

/** How far the tap area reaches past each edge of the 32 px icon: 44 px across, a thumb's width. */
export const TAP_MARGIN = 6;

/** Drawn over furniture, drops and the dark, so a body behind a bench can still be found; under thought bubbles. */
export const SPOT_DEPTH = 4900;
/** The same sum as constants.js overlayDepth (over the light map where there is one); body-search.test.mjs keeps them equal. */
export const spotDepth = () => (window.lightingSystem ? 100000 + 10 + SPOT_DEPTH / 100 : SPOT_DEPTH);
/** The drops land just after the spot does: look again this much later, and step aside if one lies on it. */
export const SETTLE_MS = 400;
/** Where the spot may step to: along the body first, so it stays on it. */
export const NUDGES = [[0, 0], [-28, 0], [28, 0], [0, 16], [0, -16]];

const HALF = 16; // half the 32 px icon

/**
 * How far above the bottom of its room the spot must stay. The drawn body lies about 49 px below where the person
 * stood, and the player cannot step past the wall: their middle stops 51 px above the room's bottom edge (8 px wall
 * strip, 36 px down to their feet, up to 7 px of path grid) and reach is 32 px. 30 leaves the walk its slack.
 */
export const BOTTOM_REACH = 30;

/** `at`, moved up if need be to where the player can reach it from inside `room`. Pure. */
export function withinReach(at, room) {
    const map = room?.map;
    const h = map?.heightInPixels ?? (map?.height > 0 ? map.height * (map.tileHeight ?? 32) : NaN);
    const lowest = (room?.position?.y ?? NaN) + h - BOTTOM_REACH;
    return Number.isFinite(lowest) && at.y > lowest ? { x: at.x, y: Math.round(lowest) } : at;
}

/** An object's box on the floor, whatever its origin. Pure. */
function boxOf(o) {
    const w = o.displayWidth || o.width || 32, h = o.displayHeight || o.height || 32;
    const left = o.x - w * (o.originX ?? 0), top = o.y - h * (o.originY ?? 0);
    return { left, top, right: left + w, bottom: top + h };
}

const inPlay = (o) => !!o && o.active !== false && o.visible !== false && !!o.scenarioData;
const isUsable = (o) => inPlay(o) && !!(o.takeable || o.scenarioData.takeable || o.interactable || o.scenarioData.interactable);

/** The place near `at` that covers the least of the things that can be used or picked up; `at` itself on a tie. Pure. */
export function clearestPlace(at, objects, room = null) {
    const boxes = objects.filter(isUsable).map(boxOf);
    let best = null;
    for (const [dx, dy] of NUDGES) {
        const { x, y } = withinReach({ x: at.x + dx, y: at.y + dy }, room);
        const covered = boxes.reduce((sum, b) => sum
            + Math.max(0, Math.min(b.right, x + HALF) - Math.max(b.left, x - HALF))
            * Math.max(0, Math.min(b.bottom, y + HALF) - Math.max(b.top, y - HALF)), 0);
        if (!best || covered < best.covered) best = { x, y, covered };
        if (covered === 0) break;
    }
    return { x: best.x, y: best.y };
}

/**
 * @param {Object} deps
 * @param {(s: string) => boolean} deps.isSearchable  the member has an open accusation and is knocked out
 * @param {(s: string, opts: {auto: boolean}) => any} deps.search  the runtime's settle with search: true
 * @param {(s: string) => string} deps.label  "Search <name>"
 * @param {() => string|null} [deps.playerRoom]
 * @param {(s: string) => string|null} [deps.bodyRoom]  the room the body lies in, or null when it is not loaded
 * @param {Object} [deps.events]  the event dispatcher (room_exited)
 * @param {(fn: Function, ms: number) => any} [deps.later]
 */
export function installBodySearch({
    isSearchable, search, label,
    playerRoom = () => (typeof window !== 'undefined' ? window.currentPlayerRoom || null : null),
    bodyRoom = null, events = null, later = (fn, ms) => setTimeout(fn, ms)
} = {}) {
    const spots = new Map(); // member -> { sprite, roomId }
    const pendingTexture = new Set();
    let installed = true;

    const bodySprite = (s) => {
        const npc = window.npcManager?.getNPC?.(s);
        let sprite = npc?._sprite || npc?.sprite || null;
        if (!sprite) {
            for (const room of Object.values(window.rooms || {})) {
                const hit = (room?.npcSprites || []).find((x) => x && x.npcId === s);
                if (hit) { sprite = hit; break; }
            }
        }
        return sprite && sprite.active !== false && sprite.scene ? sprite : null;
    };
    const roomOfBody = (s, sprite) => {
        // The room it fell in (npc-hostile.js koRoom, the floor rule the reach check and the reload use). A walker's
        // own room comes from its whole map rect, so in the strip behind a south room's back wall it can name the south
        // room while the body lies on the north room's floor, and no search from that floor would be allowed.
        const hs = window.npcHostileSystem;
        const fell = hs?.hasHostileState?.(s) ? hs.getState?.(s)?.koRoom : null;
        if (typeof fell === 'string' && window.rooms?.[fell]) return fell;
        if (typeof bodyRoom === 'function') return bodyRoom(s);
        for (const [id, room] of Object.entries(window.rooms || {})) {
            if ((room?.npcSprites || []).includes(sprite)) return id;
        }
        return window.npcManager?.getNPC?.(s)?.roomId || null;
    };

    /** Lay the spot on member `s`'s body. Returns the spot sprite, or null when there is no body or texture yet. */
    function place(s) {
        if (!installed || !isSearchable(s)) return null;
        if (spots.has(s)) return spots.get(s).sprite;
        const body = bodySprite(s);
        if (!body) return null;
        const scene = body.scene;
        if (!scene.textures?.exists?.(BODY_SEARCH_TEXTURE)) {
            if (!pendingTexture.has(s) && scene.load) {
                pendingTexture.add(s);
                scene.load.image(BODY_SEARCH_TEXTURE, BODY_SEARCH_ICON_PATH);
                scene.load.once('complete', () => { pendingTexture.delete(s); place(s); });
                scene.load.start();
            }
            return null;
        }
        const roomId = roomOfBody(s, body);
        const room = roomId ? window.rooms?.[roomId] : null;
        if (!room) return null;
        const at = withinReach(spotCentre(body), room);
        const sprite = scene.add.sprite(at.x, at.y, BODY_SEARCH_TEXTURE);
        sprite.setOrigin(0.5, 0.5);
        const name = label(s);
        const data = { id: spotId(s), type: BODY_SEARCH_TYPE, name, suspect: s, interactable: true, takeable: false, active: true, visible: true };
        sprite.scenarioData = data;
        sprite.objectId = data.id;
        sprite.name = name;
        sprite.type = BODY_SEARCH_TYPE;
        sprite.interactable = true;
        sprite.takeable = false;
        sprite.roomId = roomId;
        // Against the bottom wall the drawn body, and so the spot, lies past the edge of its room. Name the room, or
        // room-dormancy.js would hide the spot with the sleeping room below and the body could not be searched.
        sprite.dormancyRoom = roomId;
        const m = TAP_MARGIN, w = (sprite.width || 32) + 2 * m, h = (sprite.height || 32) + 2 * m;
        sprite.setInteractive({
            hitArea: { x: -m, y: -m, width: w, height: h },
            hitAreaCallback: (a, x, y) => {
                if (x < a.x || x > a.x + a.width || y < a.y || y > a.y + a.height) return false;
                if (x >= 0 && y >= 0 && x <= a.width - 2 * m && y <= a.height - 2 * m) return true;
                // in the margin round the icon, a thing lying there keeps its own tap
                const wx = sprite.x - (a.width / 2 - m) + x, wy = sprite.y - (a.height / 2 - m) + y;
                return !neighbours(room, sprite).filter(isUsable).map(boxOf)
                    .some((b) => wx >= b.left && wx <= b.right && wy >= b.top && wy <= b.bottom);
            },
            useHandCursor: true
        });
        sprite.setDepth(spotDepth());
        room.objects = room.objects || {};
        room.objects[data.id] = sprite;
        spots.set(s, { sprite, roomId });
        later(() => stepAside(s, sprite, at), SETTLE_MS);
        return sprite;
    }

    const neighbours = (room, sprite) => Object.values(room?.objects || {}).filter((o) => o && o !== sprite);

    /** Move the spot off a dropped item it covers. Drops are the same for a cultist and an innocent, so this tells nothing. */
    function stepAside(s, sprite, at) {
        const spot = spots.get(s);
        if (!installed || !spot || spot.sprite !== sprite) return;
        const room = window.rooms?.[spot.roomId];
        const to = clearestPlace(at, neighbours(room, sprite), room);
        if (to.x === sprite.x && to.y === sprite.y) return;
        try { window.clearObjectHighlight?.(sprite); } catch (e) { /* gone */ }
        sprite.x = to.x;
        sprite.y = to.y;
    }

    /** Take the spot away (searched). */
    function remove(s) {
        const spot = spots.get(s);
        if (!spot) return;
        spots.delete(s);
        const room = window.rooms?.[spot.roomId];
        if (room?.objects && room.objects[spotId(s)] === spot.sprite) delete room.objects[spotId(s)];
        // its highlight (magnifier, ghost) is a set of separate sprites that would stay on the floor
        try { window.clearObjectHighlight?.(spot.sprite); } catch (e) { /* gone */ }
        try { spot.sprite.destroy?.(); } catch (e) { /* gone */ }
    }

    /** A reload: the spot comes back if the player is in the body's room, otherwise the search goes for them. */
    function restore(s, tries = RESTORE_TRIES) {
        if (!installed || !isSearchable(s) || spots.has(s)) return;
        const mine = playerRoom();
        const body = bodySprite(s);
        const theirs = roomOfBody(s, body);
        if (mine && theirs && theirs !== mine) { search(s, { auto: true }); return; }
        if (mine && body && theirs === mine && place(s)) return;
        // the player's room or the body is still loading: poll, and post for the player if it never shows
        if (tries > 0) later(() => restore(s, tries - 1), RESTORE_POLL_MS);
        else search(s, { auto: true });
    }

    /** interactions.js: the player tapped, clicked or pressed E on a spot. */
    function tap(sprite) {
        const s = sprite?.scenarioData?.suspect;
        if (!installed || typeof s !== 'string' || !spots.has(s)) return false;
        search(s, { auto: false });
        return true;
    }

    /** npc-hostile.js, before the KO drop: lay the spot so the drops keep clear of it. */
    function atKO(npcId) {
        return place(npcId) !== null;
    }

    /** npc-hostile.js: the ring angles the drop must skip for this body (the torso slot while a spot lies there). */
    function dropSkipAngles(npcId) {
        return spots.has(npcId) ? [TORSO_ANGLE] : null;
    }

    function onRoomExited(data) {
        const left = data && data.roomId;
        if (!installed || !left) return;
        for (const [s, spot] of [...spots]) if (spot.roomId === left) search(s, { auto: true });
    }
    if (events && typeof events.on === 'function') events.on('room_exited', onRoomExited);

    /** core/game.js: the body a spot lies on, so a tap on the body is a tap on its spot; null for anything else. */
    function bodyOf(sprite) {
        const s = sprite?.scenarioData?.suspect;
        if (!installed || typeof s !== 'string' || spots.get(s)?.sprite !== sprite) return null;
        return bodySprite(s);
    }

    const handle = {
        place, remove, restore, tap, atKO, dropSkipAngles, bodyOf,
        has: (s) => spots.has(s),
        spot: (s) => spots.get(s)?.sprite || null,
        members: () => [...spots.keys()],
        onRoomExited,
        uninstall() {
            installed = false;
            if (events && typeof events.off === 'function') { try { events.off('room_exited', onRoomExited); } catch (e) { /* gone */ } }
            for (const s of [...spots.keys()]) remove(s);
            if (window.bodySearch === handle) delete window.bodySearch;
        }
    };
    window.bodySearch = handle;
    return handle;
}

export default installBodySearch;
