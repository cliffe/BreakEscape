/**
 * Mythos, cast in the room (tmp/handover/release-0401 ASSISTANT_DESIGN.md): the armed mode, the
 * outlines on what it can be cast at, and the cast itself. The run, the tokens and the setting are
 * systems/mythos-run.js, handed in as `api` ({ mythosConfig, mythosReach, mythosGlance, mythosAsk, mythosOpen }).
 * Where the mission casts at people too (`assistant.people`), the api adds mythosUses (null when
 * people is off, so every path below is today's), mythosPersonGlance, mythosPersonLine,
 * mythosPersonReach, mythosPersonAsk and mythosPersonOpen. Every line about a person comes from the
 * api (minigames/network-view/mythos.js MYTHOS_LINES), so nothing here says who might fall for an email.
 * Where the api has mythosOfferMail and mythosMailWaiting (systems/mythos-run.js, people on), a machine the
 * player holds glows while it has unread mail, and a cast at it offers to read that mail first; a person
 * whose account was opened gets the same offer through mythosPersonMail. An api without them is today's.
 * Where the api has mythosHint (systems/mythos-hints.js through mythos-run.js), a cast at a locked door
 * or object that is not a machine asks for a hint instead of the "nothing there" line, and the locks of
 * the room get a thin outline while armed. Without it every path is as before.
 * Nothing here touches a network.
 */
import { showCry, playSignal, BUBBLE_MS, SOUND } from './mythos-cast-fx.js';

/** A token count with the thousands comma, as the price question and the network view show it. */
const tokensShown = (n) => (Number.isFinite(n) ? n.toLocaleString('en-GB') : n);

export const ARMED_CLASS = 'mythos-armed';
export const GLOW_COLOUR = 0xb26bff;
const OUTLINE_MS = 300;
/** Further than this from where the cast started is walking off. */
export const MOVED_PX = 8;
/** Ticks of standing still after a walk to cast before the cast goes anyway (about a second). */
const STOOD_TICKS = 3;

/** Every fixed line this module puts on screen. {name} is the setting's name; the cry is the setting's. */
export const MYTHOS_ROOM_LINES = Object.freeze({
    noRoute: "I can't reach it. Get onto its network first.",
    // A sign-in PC that names no machine of the map (no `networkHost`): it may be there under another id
    notOnMap: "I can't find it on any network you've joined. If it's on your network map, start me from there.",
    noRouteNamed: "I can't reach it. No route to {network} from your links: get onto it first.",
    cantReach: "I can't get to it from here.",
    noTokens: 'Out of {name} tokens: {left} left, {need} needed. You can still attack it yourself.',
    fewTokens: 'Not enough {name} tokens for this: {left} left, {need} needed. You can still attack it yourself.',
    notDevice: 'Nothing there for {name} to talk to.',
    notNow: "Not now: {name} can't be used in the middle of this.",
    already: 'Already in. Nothing spent.',
    // Held, and a mistake found there has no attack held for it (api.mythosStepUp's 'noAttack'); never names one
    noAttack: "Already in as an ordinary user. I can't go further without an attack for what you found. Nothing spent.",
    // Held as an ordinary user, no tested mistake (api.mythosStepUp's 'needsTest'): the same words on a clean PC
    needsTest: "Already in as an ordinary user. To go further I need a vulnerability you've tested there. Nothing spent.",
    mailEmptyNeedsTest: "Nothing unread on {machine}. To go further I need a vulnerability you've tested there. Nothing spent.",
    // A held machine with a mail program and nothing unread (api.mythosMailDevice): said from page data, no request
    mailEmpty: 'Nothing unread on {machine}. Nothing spent.',
    taken: 'Nothing left for me to try on {machine}. Nothing spent.',
    // The same words as the run's (mythos.js nothingListening)
    nothingListening: "Nothing on {machine} is listening, so there's nothing for me to attack from here. No tokens spent.",
    notYet: 'Not yet: {need} Nothing spent.',
    notYetBare: 'Not yet. Nothing spent.',
    attacked: 'Not now: someone is attacking you. Deal with them, then use {name}.',
    noAnswer: 'No answer from the network yet. Try again.',
    unplugged: "I can't talk to it: it isn't on the network yet.",
    // The player's own press put it away with no cast under way (a second press that did nothing looked broken)
    off: '{name} is off.'
});
export const line = (key, name, vars = {}) => Object.entries({ ...vars, name })
    .reduce((text, [k, v]) => text.split(`{${k}}`).join(v), MYTHOS_ROOM_LINES[key]);

const isGone = (o) => !o || o.active === false || o.visible === false || o.alpha === 0;
/** A room NPC's sprite (the cast at a person). */
const isPerson = (o) => !!o && o._isNPC === true && typeof o.npcId === 'string' && o.npcId !== '';

/** A sign-in PC or anything with a `networkHost`, and only while it is shown and clickable. Pure. */
export function isCastable(obj) {
    if (isGone(obj) || obj.interactable !== true || obj._isNPC) return false;
    const d = obj.scenarioData;
    if (!d) return false;
    return (typeof d.networkHost === 'string' && d.networkHost !== '') || (d.lockType === 'login' && !!d.id);
}
export const hostIdOf = (obj) => obj.scenarioData.networkHost || obj.scenarioData.id;

/** A locked thing in the room Mythos can give a hint on: shown, clickable, still locked, not opted out. Pure. */
export function isHintLock(obj) {
    if (isGone(obj) || obj.interactable !== true || obj._isNPC) return false;
    const d = obj.scenarioData;
    return !!d && typeof d.id === 'string' && d.id !== '' && d.locked === true && d.hidden !== true
        && d.mythosHint !== false && d.lockType !== 'login';
}
/**
 * The lock types a hint can speak to: the keys of the server's MythosHints::LOCK_KINDS
 * (app/models/break_escape/mythos_hints.rb), and a lock with no lockType (a key lock there).
 * Only these get the outline; a tap on any other kind still asks and gets the server's free line.
 * test/js/mythos-cast-hints.test.mjs checks this list against the server's.
 */
export const HINT_LOCK_TYPES = Object.freeze(['key', 'pin', 'password', 'rfid']);
export const isHintKind = (lockType) => !lockType || HINT_LOCK_TYPES.includes(lockType);
/** A locked door still shut, shown. Pure. */
export function isHintDoor(door) {
    const p = door?.doorProperties;
    return !isGone(door) && !!p && p.locked === true && p.open !== true && typeof p.connectedRoom === 'string' && p.connectedRoom !== '';
}
/** Corner brackets on hint locks (machines and people glow): line width and gap outside the bounds, in px. */
const BRACKET_LINE = 2;
const BRACKET_GAP = 3;

/**
 * How a hint's question and saved note name a locked door, from what the player has been shown: its
 * sign, or the room's name once they have been in, else its side of the room it is in. A room not yet
 * shown is never named. Two doors that would read the same are told apart.
 */
export function hintDoorLabel(door, w = window) {
    const p = door?.doorProperties || {};
    const rooms = w.gameScenario?.rooms || {};
    const nameOf = (id) => String(rooms[id]?.door_sign || rooms[id]?.name || '');
    // The room they stand in, named as utils/room-display-name.js does (this module imports only its fx)
    const titled = (id) => String(id || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const here = (nameOf(p.roomId) || titled(p.roomId)).replace(/^the\s+/i, '');
    const shown = String(p.door_sign || (w.discoveredRooms?.has?.(p.connectedRoom) ? nameOf(p.connectedRoom) : '')).trim();
    if (shown) {
        const bare = shown.replace(/^the\s+/i, '');
        const label = `the ${bare}${/\bdoor$/i.test(bare) ? '' : ' door'}`;
        const twice = Object.keys(rooms).some(id => id !== p.connectedRoom && nameOf(id).trim().toLowerCase() === shown.toLowerCase());
        return twice && here ? `${label} off the ${here}` : label;
    }
    if (!p.direction || !here) return 'this door';
    // Two shut doors on one wall: left to right along a north or south wall, top to bottom on a side one
    const side = p.direction === 'north' || p.direction === 'south';
    const wall = (w.rooms?.[p.roomId]?.doorSprites || [])
        .filter(d => d?.doorProperties?.direction === p.direction)
        .sort((a, b) => side ? a.x - b.x : a.y - b.y);
    const at = wall.indexOf(door);
    let which = '';
    if (wall.length === 2 && at >= 0) which = (side ? ['left-hand ', 'right-hand '] : ['upper ', 'lower '])[at];
    else if (wall.length > 2 && at >= 0) which = `${['first', 'second', 'third', 'fourth'][at] || 'last'} `;
    return `the ${which}${p.direction} door of the ${here}`;
}

export function installMythosCast({ api, scene = null, w = window, doc = document, onChange = () => {}, fx = {} }) {
    let armed = false;
    let pending = null;    // the device being walked to
    let casting = null;    // the cast now showing
    let armedTap = false;  // the last tap was made armed, so what it leads to is a cast
    let outlineTimer = null;
    let hinting = false;   // a hint is under way: further presses do nothing
    const outlines = new Map();   // object -> { glow } (null without WebGL) or a hint lock's { brackets, at }
    const cry = fx.showCry || showCry;
    const signal = fx.playSignal || playSignal;
    const later = fx.later || ((fn, ms) => w.setTimeout(fn, ms));

    /** What the player's role may cast at: null when people is off (today), else ['machines'?, 'people'?]. */
    const uses = () => {
        const u = api.mythosUses?.();
        return Array.isArray(u) ? u : null;
    };
    const canMachines = () => { const u = uses(); return !u || u.includes('machines'); };
    const canPeople = () => uses()?.includes('people') === true;
    /** A line about a person, already worded by the api. */
    const sayText = (text, { whole = false } = {}) => {
        const name = api.mythosConfig()?.name;
        if (!name || typeof text !== 'string' || !text) return;
        if (whole) w.gameAlert?.(text, 'info', name, 8000, { whole: true });
        else w.gameAlert?.(text, 'info', name, 4000);
    };
    const sayPerson = (key, vars = {}) => sayText(api.mythosPersonLine?.(key, vars));
    const calm = (n) => !w.npcHostileSystem?.isNPCKO?.(n.npcId) && !w.npcHostileSystem?.isNPCHostile?.(n.npcId);
    const personGlance = (n) => (isPerson(n) && !isGone(n) && calm(n) ? api.mythosPersonGlance?.(n.npcId) || null : null);
    /** The role cannot cast at people: the line says so, with what the player can still do themselves. */
    const onlyMachines = (n) => sayPerson(api.mythosPersonGlance?.(n.npcId)?.mail ? 'onlyMachines' : 'onlyMachinesTalk', { npcId: n.npcId });

    const say = (key, vars) => {
        const config = api.mythosConfig();
        const name = config?.name;
        const text = line(key, name, vars);
        if (!name) return;
        // Too few tokens is a long sentence with figures in it: shown whole on a phone, and for longer
        if (key === 'fewTokens' || key === 'noTokens') {
            w.gameAlert?.([text, config.more].filter(Boolean).join(' '), 'info', name, 8000, { whole: true });
            return;
        }
        // These come as the device opens: a warning is not held until its screen closes. The longest stays longer
        const long = key === 'noAttack' || key === 'needsTest' || key === 'mailEmptyNeedsTest';
        const opening = long || key === 'already' || key === 'mailEmpty';
        w.gameAlert?.(text, opening ? 'warning' : 'info', name, long ? 8000 : 4000);
    };

    // ---- the outlines and the pointer ----

    const allObjects = () => Object.values(w.rooms || {}).flatMap(r => Object.values(r?.objects || {}));
    const allPeople = () => Object.values(w.rooms || {}).flatMap(r => (Array.isArray(r?.npcSprites) ? r.npcSprites : []));

    const canHint = () => typeof api.mythosHint === 'function';
    /** A lock the hint covers: not a machine this role casts at (that keeps today's cast). */
    const hintable = (o) => isHintLock(o) && !(isCastable(o) && canMachines());
    /** The locks of the room the player is in: locked objects and shut locked doors, shown. */
    function hintTargets() {
        if (!canHint()) return [];
        const room = w.rooms?.[w.currentPlayerRoom];
        if (!room) return [];
        return [...Object.values(room.objects || {}).filter(o => hintable(o) && isHintKind(o.scenarioData.lockType)),
            ...(Array.isArray(room.doorSprites) ? room.doorSprites : []).filter(d => isHintDoor(d) && isHintKind(d.doorProperties.lockType))];
    }
    /** Ask for a hint at a lock or door. True: Mythos took the press. */
    function hint(target) {
        if (!canHint()) return false;
        if (hinting) return true;
        const door = isHintDoor(target) && !target.scenarioData;
        const d = door ? null : target.scenarioData;
        const label = door ? hintDoorLabel(target, w) : (typeof d?.name === 'string' && d.name.trim() ? `the ${d.name.trim()}` : 'this lock');
        const startRoom = w.currentPlayerRoom;
        hinting = true;
        Promise.resolve()
            .then(() => api.mythosHint({
                kind: door ? 'door' : 'object',
                id: door ? target.doorProperties.connectedRoom : d.id,
                thing: label,
                here: () => w.currentPlayerRoom === startRoom && !ko()
            }))
            .catch((e) => console.warn('[mythos] hint failed', e))
            .finally(() => { hinting = false; if (armed) handle.disarm(); });
        return true;
    }

    function unoutline(obj) {
        const mark = outlines.get(obj);
        if (mark?.glow) { try { obj.postFX.remove(mark.glow); } catch (e) { /* the object has gone */ } }
        if (mark?.brackets) { try { mark.brackets.destroy(); } catch (e) { /* the scene has gone */ } }
        outlines.delete(obj);
    }

    /** Four corner brackets round a lock's bounds, redrawn only when it has moved. */
    function drawBrackets(obj, mark) {
        const b = obj.getBounds();
        const at = [b.left, b.top, b.right, b.bottom, obj.depth || 0].join();
        if (mark.at === at) return;
        mark.at = at;
        const left = b.left - BRACKET_GAP, top = b.top - BRACKET_GAP;
        const right = b.right + BRACKET_GAP, bottom = b.bottom + BRACKET_GAP;
        const wide = (right - left) / 4, tall = (bottom - top) / 4;
        const g = mark.brackets;
        g.clear();
        g.lineStyle(BRACKET_LINE, GLOW_COLOUR, 1);
        for (const [x, dx] of [[left, wide], [right, -wide]]) {
            for (const [y, dy] of [[top, tall], [bottom, -tall]]) {
                g.lineBetween(x, y, x + dx, y);
                g.lineBetween(x, y, x, y + dy);
            }
        }
        g.setDepth((obj.depth || 0) + 1);
    }

    /** A lock is bracketed where the scene can draw; everything else (and a lock where it cannot) glows. */
    function outline(obj, lock) {
        if (lock && scene?.add?.graphics && obj.getBounds) {
            const mark = { brackets: scene.add.graphics(), at: '' };
            outlines.set(obj, mark);
            drawBrackets(obj, mark);
            return;
        }
        let glow = null;
        try { glow = obj.postFX?.addGlow?.(GLOW_COLOUR, 3, 0, false, 0.1, 8) || null; } catch (e) { /* canvas renderer */ }
        outlines.set(obj, { glow });
    }

    /** Rooms load and things change while armed: asked again each tick. */
    function syncOutlines() {
        arriveAnyway();
        // A knock-out or another screen opening puts it away, with nothing spent
        if (armed && (ko() || inPanel())) {
            if (!ko() && (pending || casting)) say('notNow');   // a cast under way is not dropped in silence
            handle.disarm();
            return;
        }
        // Only what Mythos could work on glows: not a machine no held link reaches, nor one already taken.
        // Read from the views already fetched (mythosGlance), so no request goes out per tick
        // A held machine with unread mail glows too (page data only; mail with and without clues alike)
        const glows = (obj) => !api.mythosGlance || ['reach', 'maybe'].includes(api.mythosGlance(hostIdOf(obj)))
            || (mailOn() && api.mythosMailWaiting(hostIdOf(obj), { held: held(obj) }) > 0);
        const want = new Set(armed && canMachines() ? allObjects().filter(o => isCastable(o) && glows(o)) : []);
        if (armed && canPeople()) for (const n of allPeople()) { const g = personGlance(n); if (g && !g.quiet) want.add(n); }
        // Locks of the room the player is in: brackets, so they differ in shape from the door highlight
        const locks = new Set(armed ? hintTargets().filter(o => !want.has(o)) : []);
        for (const o of locks) want.add(o);
        for (const obj of [...outlines.keys()]) if (!want.has(obj)) unoutline(obj);
        for (const obj of want) {
            const mark = outlines.get(obj);
            if (!mark) outline(obj, locks.has(obj));
            else if (mark.brackets) drawBrackets(obj, mark);
        }
    }

    /**
     * The walk to cast has ended and no arrival came (it stopped just out of reach, or nothing was
     * watching it): cast from where the player stands. A tap on a device always casts.
     */
    let stoodAt = null;
    let stood = 0;
    function arriveAnyway() {
        const p = w.player;
        if (!pending || !p) { stoodAt = null; return; }
        const still = stoodAt && Math.hypot(p.x - stoodAt.x, p.y - stoodAt.y) < 1 && !w.isWalkWaiting?.();
        stood = still ? stood + 1 : 0;
        stoodAt = { x: p.x, y: p.y };
        if (stood >= STOOD_TICKS) { stoodAt = null; castHere(pending); }
    }

    /** The cast at whatever the player aimed at: a person or a device. */
    const start = (obj) => (isPerson(obj) ? castPerson(obj) : cast(obj));

    function setCursor(value) {
        const canvas = scene?.game?.canvas;
        if (canvas && canvas.style.cursor !== value) canvas.style.cursor = value;
    }

    function onMove(pointer) {
        if (!armed) return;
        const cam = scene.cameras.main;
        const at = cam.getWorldPoint(pointer.x, pointer.y);
        const over = [...outlines.keys()].some(o => {
            const b = o.getBounds?.();
            return b && at.x >= b.left && at.x <= b.right && at.y >= b.top && at.y <= b.bottom;
        });
        setCursor(over ? 'pointer' : 'crosshair');
    }

    function changed() {
        doc.body.classList.toggle(ARMED_CLASS, armed);
        syncOutlines();
        setCursor(armed ? 'crosshair' : '');
        if (armed && outlineTimer === null) outlineTimer = w.setInterval(syncOutlines, OUTLINE_MS);
        if (!armed && outlineTimer !== null) { w.clearInterval(outlineTimer); outlineTimer = null; }
        onChange(armed);
    }

    // ---- the cast ----

    const ko = () => w.playerHealth?.isKO?.() === true;
    const inChase = () => w.playerInCombat?.() === true || w.roomHasActiveHostile?.() === true;
    const inPanel = () => !!w.MinigameFramework?.currentMinigame;
    const interrupted = () => ko() || inChase() || inPanel();

    function dropPending(stopWalk) {
        if (!pending) return;
        pending = null;
        if (stopWalk) w.__clearPendingTapUse?.();
    }

    /** True when the player's own session on it should open it: an ordinary click. */
    // Signed in there with nothing for Mythos to do: a found mistake (mythosStepUp) lets the cast go on
    const held = (obj) => (w.pcSessions?.has?.(obj.scenarioData.id) === true
        || w.pcSessions?.has?.(hostIdOf(obj)) === true)
        && api.mythosStepUp?.(hostIdOf(obj)) !== true;
    const noAttack = (obj) => api.mythosStepUp?.(hostIdOf(obj)) === 'noAttack';
    // No tested mistake there (the same on a clean PC): the words say what Mythos needs from the player
    const needsTest = (obj) => api.mythosStepUp?.(hostIdOf(obj)) === 'needsTest';
    const emptyKey = (obj) => (needsTest(obj) ? 'mailEmptyNeedsTest' : 'mailEmpty');

    // ---- mail on a machine the player holds ----

    const mailOn = () => typeof api.mythosOfferMail === 'function' && typeof api.mythosMailWaiting === 'function';
    const machineName = (obj) => obj.scenarioData?.name || 'that machine';
    // Unread mail, or a box the page does not hold yet: only the server can say, so it is asked
    const askMail = (hostId) => api.mythosMailWaiting(hostId, { held: true }) > 0 || api.mythosMailUnloaded?.(hostId) === true;
    /**
     * A tap or key at a machine held by hand. Unread mail: Mythos takes it (`go` walks into reach and casts,
     * and the cast offers the mail) and it is true. Else false, and the device opens as today: with a mail
     * program it says nothing is unread, without one today's words.
     * A found mistake with no attack held for it goes through the cast too: the fetched view may predate a
     * card picked up since, so the cast asks the server before it says there is none.
     */
    function heldTap(obj, go) {
        if (noAttack(obj)) { go(); return true; }
        if (mailOn() && askMail(hostIdOf(obj))) { go(); return true; }
        if (mailOn() && api.mythosMailDevice?.(hostIdOf(obj)) === true) say(emptyKey(obj), { machine: machineName(obj) });
        else say(needsTest(obj) ? 'needsTest' : 'already');
        handle.disarm();
        return false;
    }
    /**
     * At a held machine after the signal. True when the mail took the cast (asked, said no, started, busy,
     * or nothing unread and the machine opened); false goes on as today.
     */
    async function heldMail(obj, hostId) {
        if (!mailOn()) return false;
        if (askMail(hostId)) {
            const got = await api.mythosOfferMail({ host: hostId }, machineName(obj));
            if (got === 'none') return false;
            if (got === 'empty' && !interrupted()) w.handleObjectInteraction?.(obj);
            return true;
        }
        if (api.mythosMailDevice?.(hostId) !== true) return false;
        say(emptyKey(obj), { machine: machineName(obj) });
        w.handleObjectInteraction?.(obj);
        return true;
    }

    async function cast(obj) {
        if (casting) return;
        const cfg = api.mythosConfig();
        const player = w.player;
        if (!cfg || !player) return;
        if (isGone(obj)) { say('cantReach'); return; }
        if (interrupted()) { say(!ko() && inChase() ? 'attacked' : 'notNow'); return; }
        // Judged from the body: on arrival it has made this frame's step and the sprite has not, being
        // copied from it at 'postupdate' (Arcade), so the signal waits for that to leave from the sprite
        const where = () => { const at = w.player.body?.center || w.player; return { x: at.x, y: at.y }; };
        const from = where();
        const synced = new Promise((r) => { if (scene?.events?.once) scene.events.once('postupdate', r); else r(); });
        const mine = casting = { cancelled: false };
        const off = () => mine.cancelled || interrupted()
            || Math.hypot(where().x - from.x, where().y - from.y) > MOVED_PX;
        // A screen opening is not the player's doing (walking off, disarming and a fight are)
        const dropped = () => { if (!mine.cancelled && !ko() && !inChase() && inPanel()) say('notNow'); };
        let takeDown = null;
        try {
            const hostId = hostIdOf(obj);
            // Held by hand (the mail offer walked here): no reach asked, as the player may have no network link
            // (not where a found mistake had no attack for it: the server says whether one is held now)
            const stuck = held(obj) && noAttack(obj);
            const byHand = mailOn() && held(obj) && !stuck;
            const reaching = Promise.resolve().then(() => (byHand ? { ok: true, session: true, hand: true } : api.mythosReach(hostId)))
                .catch((e) => { console.warn('[mythos] reach failed', e); return { ok: false, reason: 'no_route' }; })
                // No answer about a machine the player holds: what the page last knew, and it opens
                .then((r) => (stuck && !r?.ok && r?.reason !== 'no_tokens' ? { ok: true, session: true, hand: true, noAttack: true } : r));
            takeDown = cry(scene, player, cfg.cry);
            const down = takeDown;
            let up = true;
            takeDown = () => { if (up) { up = false; down(); } };
            later(takeDown, BUBBLE_MS);
            w.soundManager?.play?.(SOUND);
            const reach = await reaching;
            await synced;
            if (off()) { dropped(); return; }
            const still = w.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
            const to = { x: obj.x, y: obj.y };
            const c = obj.getCenter?.();
            if (c) { to.x = c.x; to.y = c.y; }
            const ran = await signal(scene, { x: w.player.x, y: w.player.y }, to, { fail: !reach?.ok, still, abort: off });
            if (!ran || off()) { dropped(); return; }
            takeDown();
            armed = false;   // one cast, then back to the hand (not disarm(): this cast goes on)
            changed();
            if (!reach?.ok) { if (reach?.reason === 'no_tokens') w.healthUI?.blinkTokens?.(); say({ no_tokens: api.mythosConfig()?.tokens > 0 ? 'fewTokens' : 'noTokens', slow: 'noAnswer' }[reach?.reason] ?? (reach?.network ? 'noRouteNamed' : obj.scenarioData.networkHost ? 'noRoute' : 'notOnMap'), { left: tokensShown(reach?.left), need: tokensShown(reach?.need), network: reach?.network }); return; }
            // Already broken into: unread mail is offered first (not where a step up is priced: that stays)
            if (reach.session && (reach.hand || !reach.price) && await heldMail(obj, hostId)) return;
            // Else the device opens as it usually would
            if (reach.session && w.handleObjectInteraction) { say(reach.noAttack ? 'noAttack' : reach.needsTest || (reach.hand && needsTest(obj)) ? 'needsTest' : 'already'); w.handleObjectInteraction(obj); return; }
            // Taken, with nothing more to gain: the notice alone, and no console
            if (reach.taken) {
                if (typeof reach.waits === 'string') say(reach.waits ? 'notYet' : 'notYetBare', { need: reach.waits });
                else say(reach.empty ? 'nothingListening' : 'taken', { machine: obj.scenarioData?.name || 'that machine' });
                return;
            }
            // A run that costs tokens asks once, with its most and the balance; a no leaves Mythos
            // mode (it was put away above, as after any cast) with nothing sent or spent
            // One Mythos run at a time: the mail run may still be going
            if (api.mythosBusyNow?.()) return;
            if (reach.price && api.mythosAsk && !(await api.mythosAsk({ machine: obj.scenarioData.name, price: reach.price, ...(reach.unseen ? { unseen: true } : {}) }))) return;
            if (interrupted()) { dropped(); return; }
            try { await api.mythosOpen({ hostId, footholdId: reach.footholdId, ...(reach.others ? { others: reach.others } : {}), ...(reach.price ? { cap: reach.price.most } : {}) }); }
            catch (e) { console.warn('[mythos] open failed', e); }
        } finally {
            if (casting === mine) casting = null;
            if (mine.cancelled || off()) takeDown?.();
        }
    }

    /** In reach: any walk ends where the player is, and the cast goes ahead. */
    function castHere(obj) {
        pending = null;
        w.__clearPendingTapUse?.();
        w.stopPlayerWalk?.();
        // Still walking onto a seat: that walk would carry the player off and silently cancel the cast
        if (w.seating?.isMounting?.()) w.seating.standUp();
        start(obj);
    }

    /** Cast now if in reach, else walk there as a tap on it would (the arrival casts). */
    function aim(obj, { walk, inReach }) {
        if (inReach(obj)) { castHere(obj); return; }
        pending = obj;
        if (walk(obj) === false) { pending = null; say('cantReach'); }
    }

    // ---- the cast at a person ----

    let personTap = null;   // { walkToPerson, personInReach } from the last tap or key
    let rewalked = null;    // the person already walked to a second time (they moved)

    /** Cast now if in reach, else walk to them as a tap on them would (the arrival casts). */
    function aimPerson(npc, tap) {
        personTap = tap;
        rewalked = null;
        if (tap.personInReach?.(npc)) { castHere(npc); return; }
        pending = npc;
        if (typeof tap.walkToPerson !== 'function' || tap.walkToPerson(npc) === false) { pending = null; say('cantReach'); }
    }

    /**
     * At the person (arrival, the walk's end or a tap in reach): they are checked again, since they
     * may have walked off or turned hostile on the way. Someone who moved is walked to once more.
     */
    async function castPerson(npc) {
        if (casting) return;
        const cfg = api.mythosConfig();
        const player = w.player;
        if (!cfg || !player || !canPeople()) return;
        // Turned hostile or knocked out on the way: that is today's tap now, and nothing is said or spent
        if (isGone(npc) || !calm(npc)) return;
        if (interrupted()) { say(!ko() && inChase() ? 'attacked' : 'notNow'); return; }
        if (!personTap?.personInReach?.(npc)) {
            if (rewalked !== npc && typeof personTap?.walkToPerson === 'function') {
                rewalked = npc;
                pending = npc;
                if (personTap.walkToPerson(npc) !== false) return;
                pending = null;
            }
            say('cantReach');
            return;
        }
        const where = () => { const at = w.player.body?.center || w.player; return { x: at.x, y: at.y }; };
        const from = where();
        const synced = new Promise((r) => { if (scene?.events?.once) scene.events.once('postupdate', r); else r(); });
        const mine = casting = { cancelled: false };
        const off = () => mine.cancelled || interrupted() || !calm(npc)
            || Math.hypot(where().x - from.x, where().y - from.y) > MOVED_PX;
        const dropped = () => { if (!mine.cancelled && !ko() && !inChase() && inPanel()) say('notNow'); };
        let takeDown = null;
        try {
            const reaching = Promise.resolve().then(() => api.mythosPersonReach(npc.npcId))
                .catch((e) => { console.warn('[mythos] person reach failed', e); return { ok: false, text: line('cantReach', cfg.name) }; });
            takeDown = cry(scene, player, cfg.cry);
            const down = takeDown;
            let up = true;
            takeDown = () => { if (up) { up = false; down(); } };
            later(takeDown, BUBBLE_MS);
            w.soundManager?.play?.(SOUND);
            const reach = await reaching;
            await synced;
            if (off()) { dropped(); return; }
            const still = w.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
            const to = npc.getCenter?.() || { x: npc.x, y: npc.y };
            const ran = await signal(scene, { x: w.player.x, y: w.player.y }, { x: to.x, y: to.y }, { fail: !reach?.ok, still, abort: off });
            if (!ran || off()) { dropped(); return; }
            takeDown();
            armed = false;   // one cast, then back to the hand
            changed();
            // One Mythos run at a time, said first: another run is why, whoever this is
            if (api.mythosBusyNow?.()) return;
            // Every refusal before the question is free, and none says how they would take an email
            if (!reach?.ok) {
                // Their email already worked: an account the player opened may have unread mail to offer
                if (reach?.reason === 'already_landed' && typeof api.mythosPersonMail === 'function'
                    && (await api.mythosPersonMail(npc.npcId)) !== 'none') return;
                if (reach?.reason === 'no_tokens') w.healthUI?.blinkTokens?.();
                // Never cut on a phone: these end in what was sent or what to do next
                sayText(reach?.text, { whole: ['no_tokens', 'needs_more', 'given_up'].includes(reach?.reason) });
                return;
            }
            if (api.mythosPersonAsk && !(await api.mythosPersonAsk(reach))) return;
            if (interrupted()) { dropped(); return; }
            try { await api.mythosPersonOpen?.(reach.run); } catch (e) { console.warn('[mythos] person run failed', e); }
        } finally {
            if (casting === mine) casting = null;
            if (mine.cancelled || off()) takeDown?.();
        }
    }

    const handle = {
        armed: () => armed,
        casting: () => !!casting,
        arm() {
            if (armed || !api.mythosConfig()) return;
            armed = true;
            w.playerGun?.holster?.();
            changed();
            w.getTutorialManager?.().notifyMythosOn?.();
            // The glow reads only fetched views: get any still missing, once
            Promise.resolve(api.mythosFetch?.()).then(() => { if (armed) syncOutlines(); }).catch(() => {});
        },
        disarm() {
            if (!armed) return;
            armed = false;
            armedTap = false;
            if (casting) casting.cancelled = true;   // another mode or a gun: nothing is spent
            dropPending(true);
            changed();
        },
        toggle() {
            if (!armed) { handle.arm(); return; }
            // Said only for the player's own press with no cast or hint under way
            const quiet = !!casting || hinting;
            handle.disarm();
            if (!quiet) say('off');
        },
        /** A new tap: a walk to cast is over (game.js, beside the other pending taps). */
        newTap() { dropPending(false); armedTap = armed; },
        /**
         * The tap while armed (game.js). True when Mythos took it; false and the tap goes on as today:
         * floor, doors, or a PC the player already has a session on.
         * @param {object} tap - { objects (clickable ones under the tap, topmost first), onPixels(o),
         *   people (a calm person is under the tap), walk(o), inReach(o) }
         */
        handleTap({ objects = [], onPixels = () => true, people = false, persons = [], doors = [], walk, inReach, walkToPerson, personInReach }) {
            if (!armed) return false;
            if (hinting) return true;
            const solid = objects.find(onPixels);
            // What is drawn under the finger wins; a miss on its see-through part falls to a device's box
            const obj = (solid && isCastable(solid)) ? solid : (solid ? null : objects.find(isCastable));
            if (obj) {
                // A role that works on people only: the machine is the player's own to hack, nothing spent.
                // A networked lock is still a lock: that role gets the hint
                if (!canMachines()) { if (!casting && !(isHintLock(obj) && hint(obj))) sayPerson('onlyPeople'); return true; }
                if (held(obj)) return heldTap(obj, () => aim(obj, { walk, inReach }));
                aim(obj, { walk, inReach });
                return true;
            }
            if (casting) return true;
            // A calm person under the tap, where the mission casts at people (tapAt keeps only calm ones)
            const person = uses() ? persons.find(isPerson) : null;
            if (person) {
                if (!canPeople()) { onlyMachines(person); return true; }
                if (!personGlance(person)) { sayPerson('notPerson', { npcId: person.npcId }); return true; }
                aimPerson(person, { walkToPerson, personInReach });
                return true;
            }
            // A lock that is not a machine: the hint, where the mission has it
            const lock = solid ? (hintable(solid) ? solid : null) : objects.find(hintable);
            if (lock && hint(lock)) return true;
            if (!objects.length && !people) {
                const door = doors.find(isHintDoor);
                if (door && hint(door)) return true;
            }
            if (objects.length || people) {
                say(solid?.scenarioData?.rogueDevice === true ? 'unplugged' : 'notDevice');
                return true;
            }
            return false;
        },
        /**
         * What is under the pointer, sorted for handleTap: seats and things that cannot be clicked
         * are left as today, and so are hostile or knocked-out people.
         */
        tapAt({ objects = [], npcs = [], isSeat = () => false, onNpc = () => true, ...tap }) {
            if (!armed) return false;
            let persons = npcs.filter(n => onNpc(n) && calm(n));
            // The ordinary tap talks to a person in reach whose frame holds the tap off their drawn pixels
            // (game.js, the in-reach gather). A sitting or posed figure leaves more of its frame bare, often over
            // the seat or the machine they use, so the same person is cast at here (no object drawn at the tap)
            const inReach = typeof tap.personInReach === 'function' ? tap.personInReach : null;
            const onObject = typeof tap.onPixels === 'function'
                && objects.some(o => o.interactable && !o.isSwivelChair && !isSeat(o) && tap.onPixels(o));
            if (!persons.length && inReach && !onObject) persons = npcs.filter(n => calm(n) && inReach(n));
            // Locked doors of the player's room under the tap, on their own pixels (only where hints are on)
            const room = w.rooms?.[w.currentPlayerRoom];
            const doors = canHint() && typeof tap.onPixels === 'function' && Array.isArray(room?.doorSprites)
                ? room.doorSprites.filter(d => isHintDoor(d) && tap.onPixels(d)) : [];
            return handle.handleTap({
                ...tap,
                doors,
                objects: objects.filter(o => o.interactable && !o.isSwivelChair && !isSeat(o)),
                people: persons.length > 0,
                persons
            });
        },
        /** The interact key while armed. `best` is what E would act on (interaction-reach.js). */
        interact(best, { inReach, personInReach }) {
            if (!armed) return false;
            if (casting || hinting) return true;
            // E on a calm person, where the mission casts at people: the same choices as a tap on them
            if (uses() && best?.kind === 'npc' && isPerson(best.target) && calm(best.target)) {
                const person = best.target;
                if (!canPeople()) { onlyMachines(person); return true; }
                if (!personGlance(person)) { sayPerson('notPerson', { npcId: person.npcId }); return true; }
                aimPerson(person, { personInReach: personInReach || inReach });
                return true;
            }
            const p = w.player;
            const near = allObjects().filter(o => isCastable(o) && inReach(o) && canMachines())
                .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
            const obj = near.includes(best?.target) ? best.target : near[0];
            if (!obj && !canMachines() && best?.target && isCastable(best.target)) {
                if (!(isHintLock(best.target) && hint(best.target))) sayPerson('onlyPeople');
                return true;
            }
            if (obj) {
                if (held(obj)) return heldTap(obj, () => castHere(obj));
                castHere(obj);
                return true;
            }
            if (best?.kind === 'door') return isHintDoor(best.target) ? hint(best.target) : false;
            if (!best) return false;
            if (hintable(best.target) && hint(best.target)) return true;
            say(best.target?.scenarioData?.rogueDevice === true ? 'unplugged' : 'notDevice');
            return true;
        },
        /** The walk ended in reach (game.js useFarTapArrival). True when the arrival was a cast's. */
        takeArrival(obj) {
            if (!pending || pending !== obj) return false;
            pending = null;
            if (armed) start(obj);
            return true;
        },
        /**
         * An armed tap reached the ordinary use of a thing (a near miss, a lost arrival, a menu pick):
         * cast at a device, and ask about a lock or locked door instead of opening it.
         */
        takeUse(obj) {
            if (!armed || !armedTap || !obj) return false;
            if (!isCastable(obj)) {
                const door = isHintDoor(obj) && !obj.scenarioData;
                if (!door && !hintable(obj)) return false;
                return casting ? true : hint(obj);
            }
            if (!canMachines()) { if (!casting && !(isHintLock(obj) && hint(obj))) sayPerson('onlyPeople'); return true; }
            if (held(obj)) return heldTap(obj, () => castHere(obj));
            castHere(obj);
            return true;
        },
        destroy() {
            if (casting) casting.cancelled = true;
            handle.disarm();
            for (const obj of [...outlines.keys()]) unoutline(obj);
            doc.removeEventListener('keydown', onKey, true);
            scene?.input?.off?.('pointermove', onMove);
        }
    };

    function onKey(e) {
        if (e.key !== 'Escape' || (!armed && !casting) || inPanel()) return;
        e.preventDefault();
        e.stopPropagation();
        if (casting) casting.cancelled = true;
        handle.disarm();
    }

    doc.addEventListener('keydown', onKey, true);
    scene?.input?.on?.('pointermove', onMove);

    w.mythosCast = handle;
    return handle;
}
