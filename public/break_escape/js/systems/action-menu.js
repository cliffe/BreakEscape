/**
 * OBJECT ACTION MENU
 * ==================
 *
 * When an object offers more than one thing the player could do with it right
 * now, a tap shows the existing interaction-menu overlay (ui/interaction-menu.js)
 * listing the ACTIONS, instead of acting straight away. It reuses the same look,
 * the same DOM classes and the same busy-dismiss behaviour as the tap
 * disambiguation menu, so the window.__test bridge drives it with the same
 * chooseInteractionMenu() it already uses.
 *
 * Two sources of actions:
 *   - Built-in: a keycard lying in the world (takeable, not yet held) while the
 *     player carries an RFID cloner — "Copy it with the card copier" (the cloner's own
 *     name, as the inventory shows it; clone in place,
 *     the card stays) or "Take it" (the normal pickup).
 *   - Built-in: an object with a fitting place beside it (a lead whose
 *     affordance.busyBlocksFitting.of names it, with requiresItem, in the player's room)
 *     offers "Use the PC" (or "Use the <its name>") with "Fit the <item>" while the player holds what the
 *     lead takes, or "Take the <item> back" while a device of ours is fitted there. Both run
 *     the lead's own normal interaction, so its confirm, refusals and records are unchanged.
 *   - Built-in: a hiding place (plant-hiding.js) that also has a job of its own offers "Use the
 *     <name>" (the tap as it is with no device) and then "Hide the <device> here", "Take the
 *     <device> back" or "Open the <device>", which runs plantHiding.interact. A hiding place
 *     with no job of its own shows no menu.
 *   - Break and mend (NPC_NEEDS_SYSTEM 5.13): an object whose affordance has a `breakable`
 *     block offers its `spoil` entry while it works and, if `mend.by` includes "player", its
 *     `mend` entry while it is spoiled. Labels, result lines and the missing-item reason come
 *     from the scenario; an entry whose `needsItem` is not carried is shown greyed with the reason,
 *     and `usesItem` takes it out of the bag. While spoiled, using the object gives only its
 *     `triedLine` and look text (spoiledRefusal); fitting, locks, contents, taking, reading and
 *     mending work as before.
 *   - Experimental, author-declared: an object's `actions: [{ label, detail?, do: [actions] }]`
 *     array. Each entry's `do` is a normal applyActions list. Documented as
 *     experimental in NPC_NEEDS_SYSTEM.md §3.3b.
 *
 * No static imports: everything is reached through window, so this module stays
 * off the engine's static graph (no test-harness copy list needs it) and node
 * tests import it directly with a stubbed window.
 */

// Menu icons. The interaction menu draws them in a 64px box. Take uses the open hand,
// defined once in ui/interaction-menu.js (window.menuIcons, set before this module
// loads). Copy uses the card copier icon (icons/card-copier.png, 16x16, a small landscape
// copier drawn by hand in the frame's colours) at x4, which fills the box. The user picked
// it over two 32x32 drawings (UX slice 3b, q90, q107).
function assetsBase() {
    return (typeof window !== 'undefined' && window.breakEscapeConfig?.assetsPath) || '/break_escape/assets';
}
export const COPIER_ICON_SIZE = 16;
export const COPIER_ICON_SCALE = 4;
export function takeIcon() { return (typeof window !== 'undefined' && window.menuIcons?.openHand?.()) || undefined; }
export function copyIcon() {
    return { src: `${assetsBase()}/icons/card-copier.png`, width: COPIER_ICON_SIZE * COPIER_ICON_SCALE, height: COPIER_ICON_SIZE * COPIER_ICON_SCALE };
}

/** True when the player is carrying an RFID cloner. */
function playerHasCloner() {
    const items = (typeof window !== 'undefined' && window.inventory && window.inventory.items) || [];
    return items.some(it => it && it.scenarioData && it.scenarioData.type === 'rfid_cloner');
}

/** The cloner's name inside a sentence, as the inventory shows it: "card copier". The rule
 *  is rfid-ui.js clonerNameInSentence, reached through window (this module has no static
 *  imports); before that module loads, the default name. */
export function clonerLabel() {
    const items = (typeof window !== 'undefined' && window.inventory && window.inventory.items) || [];
    if (typeof window !== 'undefined' && typeof window.clonerNameInSentence === 'function') {
        return window.clonerNameInSentence(items);
    }
    return 'card copier';
}

/** An item name inside a sentence, capitalised as clonerNameInSentence has it. A name that starts
 *  with an owner ("Mira's keyboard lead") keeps its capital and takes no article. */
function inSentence(name) {
    if (/^\S+['’]s\s/.test(name)) return name;
    return `the ${/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name}`;
}

/** The objects of the player's room, or none when `sprite` is not one of them. */
function roomMates(sprite) {
    const objects = Object.values((typeof window !== 'undefined' && window.rooms?.[window.currentPlayerRoom]?.objects) || {});
    return objects.includes(sprite) ? objects : [];
}

/** True when a lead is there to be used: not removed, hidden or still waiting for its reveal. */
function isShown(lead) {
    if (!lead || lead.active === false || lead.visible === false) return false;
    const g = lead.scenarioData?.revealOnGlobal || lead.revealOnGlobal;
    return !g || window.gameState?.globalVariables?.[g] === true;
}

/**
 * The menu entry for a fitting place beside this object, or null. A fitted device (take it back)
 * comes before an item in the bag (fit it). Selecting it runs the lead's own interaction.
 */
function fittingAction(sprite, data) {
    // A plant point itself keeps its own tap
    if (!data.id || data.requiresItem || data.affordance?.busyBlocksFitting?.of) return null;
    const leads = roomMates(sprite).filter(o => o !== sprite && o?.scenarioData?.requiresItem
        && o.scenarioData.affordance?.busyBlocksFitting?.of === data.id && isShown(o));
    for (const lead of leads) {
        const leadId = lead.scenarioData.id || lead.objectId;
        const itemId = window.takeBack?.fittedItemFor?.(leadId);
        if (!itemId) continue;
        const name = text(window.takeBack.names?.get(itemId)) || itemName(itemId);
        return { label: `Take ${inSentence(name)} back`, icon: takeIcon(), onSelect: () => runDefaultInteraction(lead) };
    }
    for (const lead of leads) {
        const req = lead.scenarioData.requiresItem;
        const wanted = Array.isArray(req) ? req : [req];
        const held = (window.inventory?.items || []).find(it => {
            const d = it?.scenarioData;
            return !!d && (wanted.includes(d.type) || wanted.includes(d.id) || wanted.includes(d.name));
        });
        if (!held) continue;
        const d = held.scenarioData;
        const name = text(d.name) || itemName(d.id || d.type);
        return { label: `Fit ${inSentence(name)}`, onSelect: () => runDefaultInteraction(lead) };
    }
    return null;
}

/** True when this sprite is an inventory copy, not a world object. */
function isInventoryItem(sprite) {
    const data = sprite && sprite.scenarioData;
    if (!data) return false;
    if (data.takeable === false) return true;
    return typeof sprite.objectId === 'string' && sprite.objectId.startsWith('inventory_');
}

/** True when the player has this very object in the inventory (strip or bag). */
function isCarried(sprite) {
    if (typeof sprite.objectId === 'string' && sprite.objectId.startsWith('inventory_')) return true;
    return !!(typeof window !== 'undefined' && window.inventory?.items?.includes(sprite));
}

/** True when an action list takes an item from the player, a confirm's onConfirm included. */
function removesItem(list) {
    return Array.isArray(list) && list.some(a => a?.type === 'remove_item' || removesItem(a?.onConfirm));
}

/** An author's menu entry. One that fits something obeys affordance.busyBlocksFitting, now and on confirm. */
function runMenuList(sprite, data, list) {
    try {
        const options = { source: 'action_menu' };
        if (removesItem(list)) {
            const fitting = { objectId: data.id || sprite.objectId, data };
            const busy = window.npcNeedsSystem?.refuseFitting?.(fitting.objectId, data);
            if (busy) { window.gameAlert?.(busy, 'info', '', 5000, { whole: true }); return; }
            options.fitting = fitting;
        }
        window.applyActions?.(list, options);
    } catch (e) { console.error('[ActionMenu] action failed:', e); }
}

/**
 * Build the list of actions this object offers right now. Returns
 * [{ label, detail?, onSelect }]. An empty or single-entry list means "no menu":
 * the caller runs the object's normal interaction instead.
 */
export function objectActions(sprite) {
    const data = (sprite && sprite.scenarioData) || null;
    if (!data) return [];
    const actions = [];
    let hasNormal = false;   // some entry runs the object's normal interaction

    // Experimental author-declared actions.
    if (Array.isArray(data.actions)) {
        for (const a of data.actions) {
            if (!a || !a.label) continue;
            // The default action is the take, and a carried item is already taken
            if (a.default === true && isCarried(sprite)) continue;
            if (a.default === true) hasNormal = true;
            const list = Array.isArray(a.do) ? a.do : (Array.isArray(a.actions) ? a.actions : []);
            actions.push({
                label: a.label,
                detail: a.detail,
                // ca20 E2: `default: true` runs the object's normal interaction (the take)
                onSelect: a.default === true ? () => runDefaultInteraction(sprite)
                    : () => { if (!removesItem(list) && spoiledRefusal(sprite)) return; runMenuList(sprite, data, list); }
            });
        }
    }

    // Built-in: a world keycard the player could clone or take, cloner in hand.
    if (data.type === 'keycard' && data.takeable === true && !isInventoryItem(sprite) && playerHasCloner()) {
        const device = clonerLabel();
        actions.push({
            label: `Copy it with the ${device}`,
            detail: `Read the card and save a copy on the ${device}. The card stays where it is.`,
            icon: copyIcon(),
            onSelect: () => {
                if (window.startRFIDMinigame) {
                    // A world keycard copied in place: its stamped id is the clone source, so the
                    // copy is recorded and listed (SYNC_DELTAS_PLAN 5.2).
                    window.startRFIDMinigame(null, null, { mode: 'clone', cardToClone: data, cloneFrom: 'world' });
                } else {
                    window.gameAlert?.('RFID minigame not available', 'error', 'Error', 3000);
                }
            }
        });
        hasNormal = true;
        actions.push({
            label: 'Take it',
            detail: 'Pick the card up and carry it. The owner will notice it gone.',
            icon: takeIcon(),
            onSelect: () => runDefaultInteraction(sprite)
        });
    }

    // Built-in: a readable dispenser (dispensers.js; the lab's fridge with its rota clue) keeps
    // its text and offers what it dispenses beside it. readableKind answers only for a world
    // object (isInventoryItem would count the fridge's takeable: false as held).
    const dispenserKind = (typeof window !== 'undefined' && window.dispensers?.readableKind?.(sprite)) || null;
    if (dispenserKind) {
        const labels = window.dispensers.ACTION_LABELS || {};
        hasNormal = true;
        actions.push({
            label: window.dispensers.READ_LABEL || 'Read it',
            onSelect: () => runDefaultInteraction(sprite)
        });
        actions.push({
            label: labels[dispenserKind] || 'Take one',
            icon: takeIcon(),
            onSelect: () => { try { window.dispensers.use(sprite); } catch (e) { console.error('[ActionMenu] dispense failed:', e); } }
        });
    }

    // Built-in: a fitting place beside this object (a keylogger lead behind a PC)
    const fitting = isCarried(sprite) ? null : fittingAction(sprite, data);
    if (fitting) {
        if (!hasNormal) {
            const isPc = data.type === 'pc' || data.lockType === 'login';
            actions.unshift({ label: isPc ? 'Use the PC' : (text(data.name) ? `Use ${inSentence(text(data.name))}` : 'Use it'), onSelect: () => runDefaultInteraction(sprite) });
            hasNormal = true;
        }
        actions.push(fitting);
    }

    // Break and mend: the spoil or mend entry, plus the object's normal interaction beside it
    const breakEntry = breakableAction(sprite, data);
    if (breakEntry) {
        if (!hasNormal) {
            const b = breakEntry.breakable;
            actions.unshift({ label: (typeof b.useLabel === 'string' && b.useLabel) || data.name || 'Use it', onSelect: () => runDefaultInteraction(sprite) });
            hasNormal = true;
        }
        actions.push(breakEntry.entry);
    }

    // Built-in: a hiding place. The choice joins a menu the object already has, or makes one
    // when the object has a job of its own; otherwise the tap goes straight to plant hiding
    const hiding = isCarried(sprite) ? null : hidingAction(sprite);
    if (hiding) {
        const job = hasOwnJob(sprite);
        if (job || actions.length >= 2) {
            if (job && !hasNormal) {
                const name = text(data.name);
                actions.unshift({ label: name ? `Use ${inSentence(name)}` : 'Use it', onSelect: () => runDefaultInteraction(sprite) });
            }
            actions.push(hiding);
        }
    }

    return actions;
}

/** What plant hiding offers on this sprite now, as a menu entry, or null. */
function hidingAction(sprite) {
    const hiding = typeof window !== 'undefined' ? window.plantHiding : null;
    if (!hiding?.claims?.(sprite)) return null;
    const onSelect = () => { hiding.interact(sprite); };
    const entry = hiding.hostedEntry(sprite);
    if (entry) {
        const def = hiding.hideables.get(entry.item);
        const overlay = window.rooms?.[entry.room]?.objects?.[def?.device];
        const name = inSentence(text(overlay?.scenarioData?.name) || itemName(entry.item));
        if (overlay?._plantOverlay && overlay.scenarioData?.wifiTwin === true) return { label: `Open ${name}`, onSelect };
        if (def?.retrievable) return { label: `Take ${name} back`, icon: takeIcon(), onSelect };
    }
    // The device interact() would take: the first in the tray that fits here. With one already
    // hidden here, its refusal says so
    const fits = hiding.spotsFor(sprite);
    const held = hiding.heldHideable();
    const item = (window.inventory?.items || []).find(it => held.includes(it?.scenarioData?.id) && fits.includes(it.scenarioData.id));
    return item ? { label: `Hide ${inSentence(text(item.scenarioData.name) || 'device')} here`, onSelect } : null;
}

/** Objects interactions.js picks out by id. */
const JOB_IDS = new Set(['ehr_terminal', 'claims_management_system', 'warranty_checklist', 'sis_config_panel']);

/**
 * True when a tap on the object would do something with no device in the bag, beyond showing its
 * description. A lock already opened with nothing inside, and a spoiled use, count as nothing.
 */
function hasOwnJob(sprite) {
    const d = sprite.scenarioData || {};
    const spentLock = d.locked === false && d.lockType !== 'login';
    if (tapOpensMore(spentLock ? { ...d, lockType: undefined } : d)) return true;
    const sys = window.npcNeedsSystem;
    if (sys?.spoilInfo?.(d.id || sprite.objectId)?.spoiled) return false;
    if (d.triggerOnInteract?.length || d.onInteract || d.wifiTwin || d.wearable || d.postitNoteVariants) return true;
    if (d.minigameData || d.interactionType || d.opensScreen || JOB_IDS.has(d.id)) return true;
    return !!(window.inertObject?.handlesType?.(d.type) || window.dispensers?.claims?.(sprite));
}

/**
 * True for a claimed spot where plant hiding has nothing to offer (a device that can neither be
 * opened nor taken back, and none in the bag): the tap is the object's own.
 */
export function hidingPassesThrough(sprite) {
    return !hidingAction(sprite) && hasOwnJob(sprite);
}

/** A label or line from the scenario, or null when it is missing or blank. */
function text(v) { return typeof v === 'string' && v.trim() ? v : null; }

/** True when the player carries an item whose id or type is `want`. */
function playerCarries(want) {
    const items = (typeof window !== 'undefined' && window.inventory && window.inventory.items) || [];
    return items.some(it => it && it.scenarioData && (it.scenarioData.id === want || it.scenarioData.type === want));
}

/** The scenario's name for an item id or type (rooms' objects and their contents), else the id in words. */
function itemName(want) {
    const seen = new Set();
    const find = (list, depth) => {
        if (!Array.isArray(list) || depth > 4) return null;
        for (const o of list) {
            if (!o || typeof o !== 'object' || seen.has(o)) continue;
            seen.add(o);
            if ((o.id === want || o.type === want) && text(o.name)) return o.name;
            const inner = find(o.contents, depth + 1) || find(o.itemsHeld, depth + 1);
            if (inner) return inner;
        }
        return null;
    };
    const rooms = (typeof window !== 'undefined' && window.gameScenario?.rooms) || {};
    for (const r of Object.values(rooms)) {
        const n = find(r?.objects, 0) || find(r?.npcs, 0);
        if (n) return n;
    }
    return String(want).replace(/_/g, ' ');
}

/**
 * The spoil entry (object working) or the player's mend entry (spoiled, mend.by includes
 * "player"), as { breakable, entry }, or null. Needs the needs system (window.npcNeedsSystem),
 * which owns the <id>_spoiled global; an entry without a label is not offered. A fixed object
 * (takeable: false) is offered like any other; only one the player carries is not.
 */
function breakableAction(sprite, data) {
    const sys = typeof window !== 'undefined' ? window.npcNeedsSystem : null;
    if (!sys || typeof sys.spoilInfo !== 'function' || isCarried(sprite)) return null;
    const id = data.id || sprite.objectId;
    const info = sys.spoilInfo(id);
    if (!info) return null;
    const b = info.breakable;
    const part = info.spoiled ? (info.playerMends ? b.mend : null) : b.spoil;
    const label = text(part?.label);
    if (!part || !label) return null;
    const want = text(part.needsItem);
    const entry = { label, detail: text(part.detail) || undefined };
    if (want && !playerCarries(want)) {
        entry.disabled = true;
        entry.detail = text(part.missingText) || `You need the ${itemName(want)}.`;
        entry.onSelect = () => {};
        return { breakable: b, entry };
    }
    entry.onSelect = () => {
        // Checked again: the bag or the object may have changed while the menu was open
        const now = sys.spoilInfo(id);
        if (!now || now.spoiled !== info.spoiled || (want && !playerCarries(want))) return;
        if (!sys.setSpoiled(id, !info.spoiled, 'player')) return;
        // The bag's own item-use path: tray and server together, so a reload agrees
        // By id only: a type match never takes an item out of the bag
        const byId = want && (window.inventory?.items || []).some(it => it?.scenarioData?.id === want);
        if (byId && part.usesItem === true) window.applyActions?.([{ type: 'remove_item', item: want, byId: true }], { source: 'action_menu' });
        const result = text(part.result);
        if (result) window.gameAlert?.(result, 'info', '', 4000);
    };
    return { breakable: b, entry };
}

/**
 * True when a tap on the object does something other than use it: fit something, open its lock or
 * contents, take it or read it. A spoiled object keeps all of those (and mending).
 */
function tapDoesMore(sprite) {
    return tapOpensMore(sprite.scenarioData || {}) || !!window.plantHiding?.claims?.(sprite);
}

/** tapDoesMore's tests on the object's own data, plant hiding aside. */
function tapOpensMore(d) {
    if (d.requiresItem || d.locked === true || d.lockType || d.takeable === true) return true;
    if (d.contents || d.hasContents || ['suitcase', 'briefcase', 'bag1', 'bin1'].includes(d.type)) return true;
    if (d.readable === true || d.text || d.clueText || d.hasFingerprint) return true;
    return !!(d.networkJack || d.wifiAp || d.wifiTwin || d.panelPorts);
}

/** The tap's own refusal: only when using the object is all it would do. */
export function spoiledUseRefusal(sprite) {
    return !tapDoesMore(sprite) && spoiledRefusal(sprite);
}

/**
 * A spoiled object gives the player nothing from its use: its triedLine (else a plain line), with the
 * object's look text under it. True when the use is refused.
 */
export function spoiledRefusal(sprite) {
    const sys = typeof window !== 'undefined' ? window.npcNeedsSystem : null;
    if (!sys || typeof sys.spoilInfo !== 'function' || !sprite || isCarried(sprite)) return false;
    const data = sprite.scenarioData || {};
    const info = sys.spoilInfo(data.id || sprite.objectId);
    if (!info?.spoiled) return false;
    const line = text(info.breakable.triedLine) || "Something's wrong with it.";
    window.gameAlert?.([line, text(data.observations)].filter(Boolean).join('\n'), 'info', '', 4000, { plainText: true, whole: true });
    return true;
}

/** Run the object's normal interaction, bypassing the action menu so it can't recurse. */
function runDefaultInteraction(sprite) {
    try {
        sprite._beActionMenuBypass = true;
        window.handleObjectInteraction?.(sprite);
    } finally {
        delete sprite._beActionMenuBypass;
    }
}

/**
 * If this object offers more than one action, show the action menu and return
 * true (the caller stops). Otherwise return false (run the normal interaction).
 * A carried item whose Take was left out keeps its menu for a single action: the
 * normal interaction would not run that action.
 * Busy-guarded: never opens over a chat, a minigame, or an already-open menu.
 */
export function maybeShowObjectActionMenu(sprite) {
    if (!sprite || sprite._beActionMenuBypass) return false;
    const actions = objectActions(sprite);
    const takeLeftOut = isCarried(sprite) && !!sprite.scenarioData?.actions?.some?.(a => a?.label && a.default === true);
    if (actions.length < (takeLeftOut ? 1 : 2)) return false;

    // Busy guard: don't stack over an open minigame/chat or another menu.
    if (window.MinigameFramework && window.MinigameFramework.currentMinigame) return false;
    if (window.isInteractionMenuOpen && window.isInteractionMenuOpen()) return false;
    if (!window.showInteractionMenu) return false;

    window.showInteractionMenu(actions, undefined, undefined, 'Choose an action…', { holdKeys: !window.roomHasActiveHostile?.() });
    return true;
}

if (typeof window !== 'undefined') {
    window.objectActions = objectActions;
    window.spoiledRefusal = spoiledRefusal;
    window.spoiledUseRefusal = spoiledUseRefusal;
    window.hidingPassesThrough = hidingPassesThrough;
    window.maybeShowObjectActionMenu = maybeShowObjectActionMenu;
}
