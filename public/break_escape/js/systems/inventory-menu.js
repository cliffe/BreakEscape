/**
 * The inventory click menu (feedback plan, section 5).
 *
 * A click on a tray item does one thing, chosen by handleObjectInteraction
 * (interactions.js). An item with more than one thing to do instead opens a
 * small menu over the tray:
 *
 *   droppable wearable                 "Put on" or "Take off", "Drop here", "Examine"
 *   droppable, no triggerOnInteract    "Drop here", "Examine"
 *   droppable consumable (coffee, kit) "Eat" (or "Drink", "Use"), "Drop here", "Examine"
 *   droppable consumable that is an NPC magnet (pizza, cake): "Drop here", "Eat", "Examine"
 *   droppable and locked               "Unlock" first (it opens the lock: pad, then any second step), then the rest
 *   droppable with triggerOnInteract   "Use" (useLabel overrides the word), "Drop here", "Examine"
 *   wearable, not droppable, with text "Put on" or "Take off", "Examine"
 *   hash file (S7-2)                   "Crack", "Open" or "Finish" (by the hash's state), "Drop here"
 *                                      when droppable, "Examine"; none once cracked or infeasible
 *   saved connection (keyring K3b)     "Connect", "Drop here" when droppable, "Examine";
 *                                      with nothing to read and not droppable, the click is Connect
 *   everything else                    no menu: the click does what it did before
 *
 * A wearable that is not droppable and has no observations has no menu: its click puts it
 * on or takes it off (wearables.js). Each entry has an icon (inventoryMenuIcon). A wearable's actions live here only (UX slice 4, q91):
 * a click in the world takes it, and the first take asks once whether to put it on now. A worn wearable under unseenOnly is not dropped while
 * someone in the room is watching.
 *
 * The two tests that decide this are the tests the interaction chain itself
 * makes for a held item, in the same order: hasTriggerOnInteract (its first
 * branch) and isDroppableInventoryItem (its second). interactions.js calls the
 * same two helpers, so the menu and the chain cannot disagree.
 *
 * The entries name actions; the tray (openInventoryItemMenu) maps them onto
 * the existing functions: "Use" is handleObjectInteraction (the trigger branch
 * runs first, as a click did), "Drop here" is dropInventoryItem (item-drop.js),
 * "Examine" is examineHeldItem (examine.js), "Unlock" is handleUnlock(item, 'item')
 * (never "Use": handleObjectInteraction drops a held droppable item).
 *
 * Only pure helpers and the menu overlay are imported, so this file can be
 * tested in node.
 */
import { isDroppableInventoryItem, dropInventoryItem, putInventoryItem, isMagnet } from './item-drop.js';
import { showInteractionMenu, menuIconsBase, openHandIcon } from '../ui/interaction-menu.js';
import { resolveObjectField } from '../utils/conditional-text.js';
// Namespace import: harness stubs of conditional-text.js export resolveObjectField only, and
// hasTriggerOnInteract then reads triggerOnInteractWhen as always true (the old behaviour).
import * as conditionalText from '../utils/conditional-text.js';
import { consumableHealAmount, consumableKind } from './consumables.js';
import { receptaclesInRange, receptacleAvoidBox, cameraFactsOf } from './receptacle-drop.js';
import { isGone } from '../utils/phaser-alive.js';

// interactions.js takes the chain's drop test and the drop itself from here, so the
// menu and the chain read the same functions.
export { isDroppableInventoryItem, dropInventoryItem, putInventoryItem };

const TILE = 32;

/**
 * The interaction chain's first test: the object fires scenario actions on a click.
 * triggerOnInteractWhen (optional, a globals condition read by evaluateGlobalCondition) limits
 * that to the moments it holds; while it is false the object is treated as having no
 * triggerOnInteract, so the click does what it always did (a desk phone opens its own phone,
 * and only a ringing one fires the actions). Every caller of this test agrees: the trigger
 * branch, the pending-read hand-off and the tray's "Use" entry.
 */
export function hasTriggerOnInteract(data) {
    if (!Array.isArray(data?.triggerOnInteract)) return false;
    const when = data.triggerOnInteractWhen;
    if (when === undefined || when === null) return true;
    const evaluate = conditionalText.evaluateGlobalCondition;
    if (typeof evaluate !== 'function') return true;
    return evaluate(when, globalThis.window?.gameState?.globalVariables || {}) === true;
}

/**
 * Why "Drop here" cannot be used where the player stands, or null when it can.
 * Between rooms (no current room: updatePlayerRoom clears it in a doorway gap)
 * or with the player's feet on a door's footprint, a dropped item would land
 * in no room or in the doorway, so the entry is greyed with the reason.
 *
 * @param {object} w - the window (or a stand-in in tests)
 */
export function dropBlockedReason(w = (typeof window !== 'undefined' ? window : {})) {
    const roomId = w.currentPlayerRoom;
    const room = roomId ? w.rooms?.[roomId] : null;
    if (!room) return 'You are between rooms. Step into a room first.';
    const p = w.player;
    if (!p) return null;
    const fx = p.body?.center?.x ?? p.x;
    const fy = p.body ? (p.body.y + p.body.height) : p.y;
    if (!Number.isFinite(fx) || !Number.isFinite(fy)) return null;
    // A side doorway is two sprites, one in each room, so every room's doors are checked.
    const doors = Object.values(w.rooms || {}).flatMap(r => r?.doorSprites || []);
    for (const door of doors) {
        if (!door || isGone(door) || door.active === false || !Number.isFinite(door.x) || !Number.isFinite(door.y)) continue;
        const halfW = (door.displayWidth || TILE) / 2;
        const halfH = (door.displayHeight || TILE) / 2;
        if (fx >= door.x - halfW && fx <= door.x + halfW && fy >= door.y - halfH && fy <= door.y + halfH) {
            return 'You are in a doorway. Step into the room first.';
        }
    }
    return null;
}

/**
 * The menu for a tray item, or null for an item whose click keeps its one
 * behaviour. Each entry is { id, label } with, for a "Drop here" that cannot
 * be used here, `disabled: true` and a `reason`.
 *
 * @param {object} sprite - the tray element (its scenarioData is the item)
 * @param {object} [ctx]
 * @param {Array}  [ctx.inventoryItems] - window.inventory.items
 * @param {string|null} [ctx.dropBlocked] - dropBlockedReason(), worked out here when omitted
 */
export function inventoryMenuFor(sprite, ctx = {}) {
    let entries = baseInventoryMenuFor(sprite, ctx);
    // ca20 E1: a held item with a wifiPanel (the player's laptop) leads with "Wi-Fi"; the rest is unchanged
    const data = sprite?.scenarioData;
    if (data && data.wifiPanel && typeof data.wifiPanel === 'object' && !(entries && entries.some(x => x.id === 'crack' || x.id === 'connect'))) {
        entries = [{ id: 'wifi', label: 'Wi-Fi' }, ...(entries || [{ id: 'examine', label: 'Examine' }])];
    }
    if (!entries) return entries;
    const at = dropEntryIndex(entries);
    if (at < 0) return entries;
    // One "Put in <label>" per receptacle within reach, nearest first, just before "Drop here"
    // (ca16 desk boxes). Items and rooms with no receptacle see no change at all. Every receptacle
    // in reach is offered for every droppable item, whatever it accepts, so the menu never marks
    // the item that fits (inventory bag review 1 M3); a wrong one refuses it when chosen.
    const near = receptaclesNear(sprite, ctx, undefined, 0, PUT_IN_REACH_TILES, true);
    if (!near.length) return entries;
    return [...entries.slice(0, at), ...near.map(r => ({ id: `put:${r.id}`, label: `Put in ${r.label}` })), ...entries.slice(at)];
}

const dropEntryIndex = (entries) => entries.findIndex(e => e.id === 'drop');

/** Receptacles in reach of the player for this tray item (ctx.receptacles overrides, for tests). */
/** Tiles from a receptacle's edge within which "Put in" is offered; same as NEAR_RECEPTACLE_SNAP_TILES in item-drop.js. */
const PUT_IN_REACH_TILES = 3;

function receptaclesNear(sprite, ctx, win, extraTiles = 0, atLeastTiles = 0, anyTag = false) {
    if (Array.isArray(ctx.receptacles)) return ctx.receptacles;
    const w = ctx.window ?? win ?? (typeof window !== 'undefined' ? window : null);
    const room = w?.currentPlayerRoom ? w.rooms?.[w.currentPlayerRoom] : null;
    const p = w?.player;
    if (!room?.objects || !p) return [];
    const feet = { x: p.body?.center?.x ?? p.x, y: p.body?.center?.y ?? p.y };
    if (!Number.isFinite(feet.x) || !Number.isFinite(feet.y)) return [];
    const tag = typeof sprite?.scenarioData?.needsTag === 'string' ? sprite.scenarioData.needsTag : null;
    return receptaclesInRange(room.objects, feet, tag, extraTiles, atLeastTiles, { anyTag });
}

/**
 * The words for an item tapped onto a person (PQ S8 U1). Items go to people through their talk (a hand-in choice, a quest),
 * never by a drop-on gesture, so a tap on one with the item menu open says where to go. UI text, not a spoken line.
 * It promises nothing: not every person takes something, and saying who would give the answer away.
 */
export function itemOnPersonText(name) {
    const who = typeof name === 'string' && name.trim() ? name.trim() : '';
    return who ? `Items change hands in conversation. Talk to ${who}.` : 'Items change hands in conversation. Talk to them.';
}

const MENU_OVERLAY_ID = 'be-interaction-menu-overlay';

/** True when the topmost thing under the point (the menu overlay ignored) is the game canvas, not the tray, HUD or a panel. */
function tapIsOnGameCanvas(clientX, clientY) {
    if (typeof document === 'undefined' || typeof document.elementsFromPoint !== 'function') return true;
    const top = document.elementsFromPoint(clientX, clientY).find((el) => el.id !== MENU_OVERLAY_ID);
    return !!top && String(top.tagName).toUpperCase() === 'CANVAS';
}

/**
 * The tap that dismissed an item menu landed on a person: toast the hint. Returns true when it did.
 * Only a tap on the game canvas counts (not the tray or HUD), and only for a person who is visible, in view, not
 * hostile and not knocked out. A person in a dark room still counts (the lighting system gives no cheap answer).
 */
export function itemOnPersonHint(w, clientX, clientY) {
    if (!tapIsOnGameCanvas(clientX, clientY)) return false;
    const sprite = w?.npcAtClientPoint?.(clientX, clientY);
    const id = sprite?.npcId;
    if (!id) return false;
    if (sprite.visible === false || sprite.alpha === 0) return false;
    if (w.npcHostileSystem?.isNPCHostile?.(id) || w.npcHostileSystem?.isNPCKO?.(id)) return false;
    if (w.askCue?.inView?.(id) === false) return false;
    const npc = w.npcManager?.getNPC?.(id);
    w.gameAlert?.(itemOnPersonText(npc?.displayName), 'info', '', 3000, { plainText: true });
    return true;
}

function baseInventoryMenuFor(sprite, ctx = {}) {
    const data = sprite?.scenarioData;
    if (!data) return null;

    const items = ctx.inventoryItems ?? (typeof window !== 'undefined' ? window.inventory?.items : undefined);
    const ctxWindow = ctx.window ?? (typeof window !== 'undefined' ? window : {});
    // The revolver (player-gun.js, social.deduction.shot only): "Use" draws it; drawn, the entry reads "Holster"
    const gun = ctxWindow.playerGun;
    if (gun?.ownsItem?.(data)) return [{ id: 'gun', label: gun.isDrawn() ? 'Holster' : 'Use' }, { id: 'examine', label: 'Examine' }];
    const crack = crackMenuEntry(sprite, ctxWindow);
    if (crack) {
        const out = [crack];
        if (isDroppableInventoryItem(sprite, items)) out.push(dropEntry(ctx));
        out.push({ id: 'examine', label: 'Examine' });
        return out;
    }
    const connect = connectMenuEntry(sprite, ctxWindow);
    if (connect) {
        const droppable = isDroppableInventoryItem(sprite, items);
        // Nothing to read and nothing else to do: the click is Connect (trayClickIsConnect)
        if (!droppable && !heldItemHasText(sprite, ctxWindow)) return null;
        const out = [connect];
        if (droppable) out.push(dropEntry(ctx));
        out.push({ id: 'examine', label: 'Examine' });
        return out;
    }
    const wearLabel = ctxWindow.wearables?.menuLabel?.(data, ctxWindow);
    if (!isDroppableInventoryItem(sprite, items)) {
        // A wearable that cannot be dropped (the lab's carried vest) still has two things
        // to do when it has something to read: put it on or take it off, and Examine
        // (UX slice 4 R1 m5). With nothing to read its click stays the one toggle. "Something
        // to read" is what Examine would show (heldItemHasText, UX slice 4 R2 m4).
        if (wearLabel && heldItemHasText(sprite, ctxWindow)) return [{ id: 'use', label: wearLabel }, { id: 'examine', label: 'Examine' }];
        return null;
    }

    const drop = dropEntry(ctx);
    const entries = [];
    // A locked droppable (a carried briefcase): its tray click is the menu, and no other entry reaches
    // the lock (handleObjectInteraction would drop it), so the first entry unlocks it (S8c R1-CLIENT1)
    // (a flag lock has no pad: its station is reached from the room, so the tray offers no "Unlock" for it).
    // Once opened, the same container is reopened by "Open", which takes the path a non-droppable container's
    // tray click takes (handleUnlock, server-checked) because the click here would drop it (S8c R2-CLIENT4)
    if (data.locked === true) {
        if (data.lockType !== 'flag') entries.push({ id: 'unlock', label: 'Unlock' });
    } else if (Array.isArray(data.contents) ? data.contents.length > 0 : data.hasContents === true) {
        entries.push({ id: 'open', label: 'Open' });
    }
    // A wearable's first entry puts it on or takes it off (wearables.js); "Use" maps to the
    // click, which interactions.js routes to the wearable before any triggerOnInteract
    if (wearLabel) {
        entries.push({ id: 'use', label: wearLabel });
    } else if (hasTriggerOnInteract(data)) {
        const useLabel = typeof data.useLabel === 'string' && data.useLabel.trim() ? data.useLabel.trim() : 'Use';
        entries.push({ id: 'use', label: useLabel });
    } else if (consumableHealAmount(data, { inInventory: true }) > 0) {
        // A droppable consumable gets the menu too, so eating it needs its own entry: "use"
        // reaches the consume branch of handleObjectInteraction (consumables.js)
        const kind = consumableKind(data);
        const eat = { id: 'use', label: kind === 'drink' ? 'Drink' : kind === 'food' ? 'Eat' : 'Use' };
        // A magnet (pizza, cake) lures NPCs when put down, so "Drop here" leads and a habitual
        // first-entry click does not spend it; the player can still eat it second.
        if (isMagnet(data)) entries.push(drop, eat, { id: 'examine', label: 'Examine' });
        else entries.push(eat, drop, { id: 'examine', label: 'Examine' });
        return entries;
    }
    entries.push(drop, { id: 'examine', label: 'Examine' });
    return entries;
}

function dropEntry(ctx) {
    const blocked = 'dropBlocked' in ctx ? ctx.dropBlocked : dropBlockedReason();
    return blocked
        ? { id: 'drop', label: 'Drop here', disabled: true, reason: blocked }
        : { id: 'drop', label: 'Drop here' };
}

export const CONNECTING_TEXT = 'Connecting...';

/**
 * The Connect entry for a held item that proves a saved connection (keyring K3b, plan 8.2), or
 * null. The item's own `credential` never reaches the client, so window.keyring matches the
 * item's id to a GET /keyring row's `heldItem`. While a Connect runs the entry is greyed.
 * (K3c: an assist invite gets Connect here too, once keyring.js lists its kind.)
 */
export function connectMenuEntry(sprite, w = typeof window !== 'undefined' ? window : {}) {
    const kr = w?.keyring;
    const entry = kr?.connectEntryFor?.(sprite?.scenarioData?.id);
    if (!entry) return null;
    if (kr.connecting) return { id: 'connect', label: 'Connect', disabled: true, reason: CONNECTING_TEXT };
    return { id: 'connect', label: 'Connect' };
}

/**
 * The Crack entry for a held hash file (S7-2), or null: the log row's own words, "Crack" when
 * ready, "Open" while time is left, "Finish" at 0 s. A cracked or infeasible hash has none.
 */
export function crackMenuEntry(sprite, w = typeof window !== 'undefined' ? window : {}) {
    const kr = w?.keyring;
    const row = kr?.hashEntryFor?.(sprite?.scenarioData?.id);
    if (!row) return null;
    if (row.status === 'ready') return { id: 'crack', label: 'Crack' };
    if (row.status === 'running') {
        const left = kr.crackSecondsLeft?.(row.id);
        const label = Number.isFinite(left) ? (left > 0 ? 'Open' : 'Finish')
            : (Number.isFinite(row.readyInSeconds) && row.readyInSeconds > 0 ? 'Open' : 'Finish');
        return { id: 'crack', label };
    }
    return null;
}

/** A click on this tray item is Connect itself: a saved connection with no menu (nothing to read, not droppable). */
export function trayClickIsConnect(sprite, ctx = {}) {
    const w = ctx.window ?? (typeof window !== 'undefined' ? window : {});
    if (!connectMenuEntry(sprite, w)) return false;
    return inventoryMenuFor(sprite, ctx) === null;
}

/**
 * Whether Examine would show anything for a held item: its observations or text after their
 * conditional variants, the same fields examineTextFor (interactions.js) resolves. That
 * function is not imported, because interactions.js imports this file.
 */
export function heldItemHasText(sprite, w = typeof window !== 'undefined' ? window : {}) {
    const data = sprite?.scenarioData;
    if (!data) return false;
    const vars = w?.gameState?.globalVariables || {};
    const nonBlank = (v) => typeof v === 'string' && v.trim() !== '';
    return nonBlank(resolveObjectField(data, 'observations', sprite?.observations || null, vars)) ||
        nonBlank(resolveObjectField(data, 'text', null, vars));
}

// The menu draws icons in a 64px box (ui/interaction-menu.js)
const MENU_ICON_BOX = 64;

/**
 * The icon of one tray menu entry (UX slice 4 R1 m1): the item's own tray picture for the
 * entry that uses it (Put on, Take off, Use), and the shared menu icons for Drop here and
 * Examine. Drawn at a whole-number scale, so pixel art stays crisp. A picture larger than
 * the 64px box would need shrinking by a fraction, so it gets the shared open hand (the
 * world menu's "use this" icon) instead (UX slice 4 R2 m6). Undefined when there is
 * nothing to draw.
 */
export function inventoryMenuIcon(id, el) {
    if (id === 'drop' || id.startsWith('put:')) return { src: `${menuIconsBase()}/menu-drop.png`, width: 64, height: 64 };
    if (id === 'examine') return { src: `${menuIconsBase()}/menu-examine.png`, width: 64, height: 64 };
    // Connect (keyring K3b) shows the item's own picture, as Use does
    if ((id !== 'use' && id !== 'wifi' && id !== 'connect' && id !== 'crack' && id !== 'unlock' && id !== 'open') || !el?.src) return undefined;
    const w = el.naturalWidth || 0;
    const h = el.naturalHeight || 0;
    if (!(w > 0 && h > 0)) return { src: el.src };
    const big = Math.max(w, h);
    if (big > MENU_ICON_BOX) return openHandIcon();
    const scale = Math.floor(MENU_ICON_BOX / big);
    return { src: el.src, width: Math.round(w * scale), height: Math.round(h * scale) };
}

/** The top centre of a tray item, for a menu opened with no pointer; undefined when it has no box. */
export function slotPoint(el) {
    const r = typeof el?.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
    if (!r || !(r.width > 0 || r.height > 0)) return { x: undefined, y: undefined };
    return { x: r.left + r.width / 2, y: r.top };
}

/**
 * What each menu entry does for a tray element (the item menu and the bag share it). Keys are the
 * entry ids inventoryMenuFor gives; "put:<id>" entries go through putAction.
 */
export function inventoryMenuActions(el, deps = {}) {
    const w = deps.window ?? (typeof window !== 'undefined' ? window : {});
    const blockedNow = deps.dropBlockedReason ?? (() => dropBlockedReason(w));
    const actions = {
        use: () => w.handleObjectInteraction?.(el),
        // A locked droppable: the pad and any second step, never the click (which would drop it)
        unlock: () => w.handleUnlock?.(el, 'item'),
        open: () => w.handleUnlock?.(el, 'item'),
        drop: () => {
            // A worn item under unseenOnly is not dropped in front of anyone (wearables.js)
            const reason = blockedNow() || (w.wearables?.isWorn?.(el, w) ? w.wearables.changeRefusal?.(el.scenarioData, 'drop', w) : null);
            if (reason) {
                // The reason can name watchers (author text): plain text, never markup
                w.gameAlert?.(reason, 'warning', 'Drop here', 3000, { plainText: true });
                return;
            }
            (deps.dropInventoryItem ?? dropInventoryItem)(el);
        },
        examine: () => w.examineHeldItem?.(el),
        gun: () => w.playerGun?.toggle?.(),
        // ca20 E1: the held item's own Wi-Fi panel (apply-actions open_wifi_panel)
        wifi: () => w.applyActions?.([{ type: 'open_wifi_panel', objectId: el.scenarioData?.id }]),
        // Keyring K3b (plan 8.2): the entry is greyed while one runs, and connect() ignores a second
        connect: () => w.keyring?.connect?.(el),
        // S7-2: the cracker for the hash this file proves
        crack: () => { const row = w.keyring?.hashEntryFor?.(el.scenarioData?.id); if (row) w.keyring.openCracker?.(row.id); }
    };
    // "Put in <label>": the receptacle is looked up again when chosen (the menu takes no
    // movement keys, but a script call or a slow click can leave the range)
    const putAction = (receptacleId) => {
        // A doorway greys "Drop here" only; "Put in" never depends on it
        (deps.putInventoryItem ?? putInventoryItem)(el, receptacleId);
    };
    return { actions, putAction };
}

/**
 * Run one menu entry for a tray element, as choosing it in the item menu does (the bag's detail
 * buttons). Returns false for an entry id with no action.
 */
export function runInventoryMenuEntry(el, id, deps = {}) {
    const { actions, putAction } = inventoryMenuActions(el, deps);
    if (typeof id !== 'string') return false;
    if (id.startsWith('put:')) { putAction(id.slice(4)); return true; }
    if (typeof actions[id] !== 'function') return false;
    actions[id]();
    return true;
}

/**
 * The tray click: open the item's menu if it has one. Returns true when a menu
 * opened (the caller does nothing else), false when the caller should run the
 * click as before (handleObjectInteraction).
 *
 * Busy guard, as action-menu.js maybeShowObjectActionMenu has: never over a
 * minigame or chat, or over an already-open menu. An item with a menu then
 * does nothing (returns true): "Examine" would end the running minigame, and
 * the menu's number keys would take the chat's own. The tray is covered in
 * both states today, so this guards a script call or an uncovered tray.
 *
 * "Drop here" is checked again when it is chosen: the menu takes no movement
 * keys, so the player can walk into a doorway while it is up. A drop that is
 * no longer allowed shows its reason instead.
 */
export function openInventoryItemMenu(el, clientX, clientY, deps = {}) {
    const w = deps.window ?? (typeof window !== 'undefined' ? window : {});
    const busy = () => !!(w.MinigameFramework?.currentMinigame || w.isInteractionMenuOpen?.());
    // Keyring K3b: a saved connection with no menu connects on the click; a click while a
    // Connect runs does nothing (keyring.connect's own guard)
    if (trayClickIsConnect(el, deps.ctx || {})) {
        if (!busy()) w.keyring?.connect?.(el);
        return true;
    }
    // The revolver: one press (its place or its number key) draws or holsters it. Its menu, with
    // Examine, is deps.menu: a right click or long press (bindRevolverMenu), and the bag has both
    if (!deps.menu && w.playerGun?.ownsItem?.(el?.scenarioData)) {
        if (!busy()) w.playerGun.toggle();
        return true;
    }
    const entries = inventoryMenuFor(el, deps.ctx || {});
    if (!entries) return false;
    if (busy()) return true;
    const { actions, putAction } = inventoryMenuActions(el, { ...deps, window: w });
    // A click with no pointer position (el.click(), a key on the focused item) reports
    // 0,0: place the menu over the item's slot instead of in the corner
    let x = clientX, y = clientY;
    if (!x && !y) ({ x, y } = slotPoint(el));
    // The game's own menu overlay (ui/interaction-menu.js), titled with the item's name,
    // with keys 1 to 9 picking an entry
    const show = deps.showInteractionMenu ?? showInteractionMenu;
    // ca16 M-1: with "Put in" entries the menu keeps clear of the receptacles it names
    const putIds = new Set(entries.filter(e => e.id.startsWith('put:')).map(e => e.id.slice(4)));
    let avoid = null;
    if (putIds.size) {
        // the receptacles the floating labels mark (their reach plus 3 tiles), so the menu clears
        // every label as well as the ones it offers; ctx.receptacles (tests) is used as given
        const ctxd = deps.ctx || {};
        const near = Array.isArray(ctxd.receptacles) ? ctxd.receptacles.filter(r => putIds.has(r.id)) : receptaclesNear(el, ctxd, w, 3, 0, true);
        avoid = deps.avoidBox ?? receptacleAvoidBox(near, cameraFactsOf(w.game));
    }
    show(entries.map(e => ({
        icon: inventoryMenuIcon(e.id, el),
        label: e.label,
        detail: e.disabled ? e.reason : undefined,
        disabled: !!e.disabled,
        onSelect: () => (e.id.startsWith('put:') ? putAction(e.id.slice(4)) : actions[e.id]?.())
    })), x, y,
    // a menu of places to put the item says which item and highlights none of the rows: no row is the default
    putIds.size ? `Choose where ${el.scenarioData?.name || el.alt || 'it'} goes` : (el.scenarioData?.name || el.alt || 'Item'),
    { numberKeys: true, holdKeys: !w.roomHasActiveHostile?.(), ...(avoid ? { avoid } : {}), ...(putIds.size ? { focusFirst: false } : {}),
      onOutsideTap: (cx, cy) => itemOnPersonHint(w, cx, cy), ...(deps.onClose ? { onClose: deps.onClose } : {}) });
    return true;
}

const LONG_PRESS_MS = 500;

/**
 * A right click or a long press on the revolver's place opens its menu. A long press is read when the
 * finger lifts, so the click that follows is swallowed and nothing appears under a finger still down.
 * Android's own long press arrives as contextmenu; other items are left alone.
 */
export function bindRevolverMenu(slot, el, deps = {}) {
    const w = deps.window ?? window;
    const now = deps.now ?? (() => Date.now());
    const mine = () => w.playerGun?.ownsItem?.(el.scenarioData) === true;
    let downAt = null, swallow = false;
    // The swallow is only for the click of the same press: a closed menu ends it (a number key clicks too)
    const onClose = () => { swallow = false; };
    const menu = (e) => openInventoryItemMenu(el, e.clientX, e.clientY, { ...deps, window: w, menu: true, onClose });
    slot.addEventListener('pointerdown', (e) => { swallow = false; downAt = e.button === 0 ? now() : null; });
    slot.addEventListener('pointercancel', () => { downAt = null; });
    slot.addEventListener('contextmenu', (e) => {
        if (!mine()) return;
        e.preventDefault();
        downAt = null;
        menu(e);
        swallow = true;
    });
    slot.addEventListener('pointerup', (e) => {
        const held = downAt !== null && now() - downAt >= LONG_PRESS_MS;
        downAt = null;
        if (held && mine()) { menu(e); swallow = true; }
    });
    slot.addEventListener('click', (e) => {
        if (!swallow) return;
        swallow = false;
        e.stopPropagation();
        e.preventDefault();
    }, true);
}

if (typeof window !== 'undefined') {
    window.bindRevolverMenu = bindRevolverMenu;
    window.openInventoryItemMenu = openInventoryItemMenu;
    window.inventoryMenuFor = inventoryMenuFor;
    window.runInventoryMenuEntry = runInventoryMenuEntry;
}
