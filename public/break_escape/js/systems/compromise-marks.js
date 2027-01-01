/**
 * Compromise marks (ops core plan 5.4, "The compromised marker in the world"): a PC, device or
 * planted jack the player holds by compromise is drawn tinted light red with the network map's
 * blue lightning crackling over and around it.
 *
 * What marks an object (one rule, read by syncRoom, refresh and the event handlers):
 *   map        a row of a held foothold's stored view (networkLinks.lastView) that the map shows
 *              as Compromised (network-view/compromised-host.js rowCompromised, the map's own rule),
 *              matched by the object's id or its scenarioData.networkHost. The row's session is
 *              read against pcSessions, so a sign-out since the view was fetched counts.
 *   technique  a session copy with via 'technique' whose window.pcSessions.remoteViewFoothold(id)
 *              is not null; dropped when every view listing the machine shows it down
 *   implant    a window.networkLinks foothold with via 'implant' and sourceId the object's id
 *   jack       a foothold with via 'jack' and that sourceId
 * Stored views do not survive a reload (and being knocked out reloads the page), so once per page
 * load, after the first room is drawn, fetchViews() asks networkLinks.view for each held link with
 * no stored view, one at a time, then refreshes. The call is a plain read (no hint, so the server
 * writes nothing and the player sees and hears nothing). No link held: no request. A failure is
 * silent and not retried; those marks wait until the map is opened.
 *
 * Power and links. The server judges an outage or a host switched off from the globals, and the
 * browser is not given the networks block, so it cannot tell which globals matter: any
 * global_variable_changed counts, except one to a number (a counter that may tick all game), and
 * only while a foothold is held. The change starts a round:
 * stateSync (so the server has the new value), then the same quiet read of each held foothold's
 * stored view, whose own refresh() updates the room. Rounds start at least ROUND_GAP_MS apart,
 * and changes in between share one trailing round. A slow sync that lands later asks for another.
 * No round while the network view is open (it refetches itself; one is owed when it closes) or
 * once the mission is over. A failed read keeps the old marks.
 *
 * Which machines are marked is event driven (EVENTS, global changes as above, and refresh() from
 * the network view and network-links.js);
 * syncRoom(roomId) does the sprites of a room just made (core/rooms.js). While anything is marked
 * one shared timer (CRACKLE_MS) moves the bolts on: only for sprites visible and on camera, it
 * also follows a sprite that moved and drops a destroyed one. Under prefers-reduced-motion the
 * bolts hold one frame. CRACKLE changes picture three times a second.
 *
 * Drawing: the tint is `sprite.compromiseTint` (0xff8a8a) applied with setTint, and
 * interactions.js and the fingerprint view rest at that property (their local restTint). A
 * sprite with an authored tint or spriteVariants keeps its look and gets only the bolts: no
 * property is set. The property is set or deleted at once, but setTint/clearTint are called only
 * while the sprite is not highlighted (isHighlighted false), so a change during a hover shows
 * when the hover ends. The bolts are one image over the sprite's middle, a row of the map's sheet
 * (assets/icons/compromise-bolts.png) at a whole-number scale, one depth above it. While a sprite
 * is marked its `visible` property is wrapped on the instance (the bolts follow it) and they join
 * its `_fadeCompanions`, so the behind-wall fade dims them with the sprite; both come off at unmark.
 *
 * list() is `[{ objectId, sources: [{ kind, footholdId }], tint }]`, `tint` the sprite's live
 * tintTopLeft read at call time (null for a sprite that keeps an authored look); the test
 * bridge's window.__test.access.compromiseMarks() returns it.
 */

import { mapBlocks, rowCompromised, rememberedWins } from '../minigames/network-view/compromised-host.js';
import { downState } from '../minigames/network-view/view-controls.js';

export const MARK_TINT = 0xff8a8a;
export const BOLT_TEXTURE_KEY = 'compromise_bolts'; // loaded in core/game.js
export const CRACKLE_MS = 125;
export const ROUND_GAP_MS = 2000;
/** Frames of the sheet over one second: three changes, ending on where the map's arcs settle (2). */
export const CRACKLE = Object.freeze([2, 2, 2, 0, 0, 1, 1, 1]);
const STILL = 2;
const SHEET_COLUMNS = 3;
const SHEET_ROWS = { pc: 0, device: 1, printer: 2, phone: 3 }; // tools/make_compromise_bolts.py

const win = () => (typeof window !== 'undefined' ? window : {});

const EVENTS = ['pc_signed_in', 'pc_signed_out', 'pc_session_locked', 'network_view_closed', 'network_foothold_gained', 'network_device_unplugged', 'network_foothold_dropped'];

/** True when the sprite's look is the author's: a scenario tint or its own spriteVariants. */
function keepsAuthoredLook(sprite) {
    if (Array.isArray(sprite?.scenarioData?.spriteVariants) && sprite.scenarioData.spriteVariants.length) return true;
    if (sprite?.scenarioData?.tint !== undefined && sprite.scenarioData.tint !== null) return true;
    // A tint the sprite already carries that this module did not put there (the proximity highlight's blue is not one)
    return sprite?.isTinted === true && sprite.compromiseTint === undefined && sprite.isHighlighted !== true;
}

const idsOf = (sprite) => [...new Set([sprite?.scenarioData?.id, sprite?.scenarioData?.networkHost].filter(Boolean))];

function sheetRow(sprite) {
    const type = String(sprite.scenarioData?.type ?? '');
    if (/phone/.test(type)) return SHEET_ROWS.phone;
    if (/printer/.test(type)) return SHEET_ROWS.printer;
    return /^pc|laptop|desktop|workstation|computer/.test(type) ? SHEET_ROWS.pc : SHEET_ROWS.device;
}

const heldLinks = () => { const l = win().networkLinks; return typeof l?.list === 'function' ? l.list() : []; };
const missionOver = () => { const g = win().gameState?.globalVariables; return !!(g?.mission_complete || g?.mission_failed); };
// The network view (the one screen with its own refetch loop)
const viewOpen = () => typeof win().MinigameFramework?.currentMinigame?.startRefetchTimer === 'function';

const reducedMotion = () => !!win().matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

/** The stored row as it stands now: a PC's session is the one pcSessions holds, not the one fetched. */
function liveRow(row, workedBy) {
    const sessions = win().pcSessions;
    if (row.kind !== 'pc' || typeof sessions?.get !== 'function') return { row, workedBy };
    const s = sessions.get(row.id);
    if (!s || s.via === 'claim' || s.relay === true) {
        // No session: a session win remembered as fresh is over too
        const kept = new Map([...workedBy].filter(([, w]) => w?.grant !== 'session'));
        return { row: { ...row, session: undefined }, workedBy: kept };
    }
    const same = row.session?.via === s.via ? row.session : {};
    return { row: { ...row, session: { ...same, via: s.via, locked: s.locked === true } }, workedBy };
}

/** Machine id -> { listed, up, taken: [footholdId] }, from the views the page holds. */
function mapMachines() {
    const links = win().networkLinks;
    const out = new Map();
    const wins = rememberedWins();
    for (const f of (typeof links?.list === 'function' ? links.list() : [])) {
        const view = links.lastView?.(f.id);
        if (!view) continue;
        for (const block of mapBlocks(view)) {
            for (const stored of block.rows) {
                const { row, workedBy } = liveRow(stored, wins);
                const entry = out.get(row.id) || { up: false, taken: [] };
                out.set(row.id, entry);
                if (block.down || downState(row).down) continue;
                entry.up = true;
                if (rowCompromised(row, view, workedBy)) entry.taken.push(f.id);
            }
        }
    }
    return out;
}

export class CompromiseMarks {
    constructor() {
        this.marks = new Map(); // sprite -> { objectId, sources, bolt, applied }
        this._listening = null;
        this._timer = null;
        this._tick = 0;
        this._viewsAsked = false;
        this._loading = null; // fetchViews in flight or done
        this._roundTimer = null;
        this._roundStarted = -Infinity;
        this._rounding = false;
        this._again = false; // a change arrived while a round was running
        this._owed = false; // a change arrived while the network view was open
    }

    /** A global changed: one round soon, no closer than ROUND_GAP_MS to the last. */
    _changed() {
        if (this._roundTimer !== null || missionOver() || !heldLinks().length) return;
        const wait = Math.max(0, this._roundStarted + ROUND_GAP_MS - Date.now());
        this._roundTimer = setTimeout(() => { this._roundTimer = null; this._round(); }, wait);
        this._roundTimer?.unref?.();
    }

    /** Sync the globals, then read the stored views of the held links again, quietly. */
    async _round() {
        if (this._rounding) { this._again = true; return; }
        if (missionOver() || !heldLinks().length) return;
        if (viewOpen()) { this._owed = true; return; }
        this._rounding = true;
        this._roundStarted = Date.now();
        try {
            await this._loading; // a first load still in flight may predate the change
            const links = win().networkLinks;
            const sent = await links.sync?.();
            if (sent?.timedOut) sent.run?.then(ok => { if (ok) this._changed(); });
            for (const f of heldLinks()) {
                if (missionOver()) return;
                if (viewOpen()) { this._owed = true; return; }
                if (!links.lastView?.(f.id) || !heldLinks().some(held => held.id === f.id)) continue;
                await links.view(f.id, { sync: false }); // refreshes the marks itself
            }
        } catch (e) {
            /* silent: the old marks stand */
        } finally {
            this._rounding = false;
            if (this._again) { this._again = false; this._changed(); }
        }
    }

    /** Once per page load: the views of held links the page has none for, one at a time. */
    fetchViews() {
        if (this._viewsAsked) return Promise.resolve();
        this._viewsAsked = true;
        this._loading = this._loadViews().catch(() => {});
        return this._loading;
    }

    async _loadViews() {
        const links = win().networkLinks;
        const missing = (f) => !links.lastView?.(f.id);
        const wanted = (typeof links?.list === 'function' ? links.list() : []).filter(missing);
        if (!wanted.length) return;
        try { await links.sync?.(); } catch (e) { /* the server's last known state serves */ }
        for (const f of wanted) {
            // The map may have fetched it, or the link gone, while an earlier one was in flight
            if (!missing(f) || !links.list().some(held => held.id === f.id)) continue;
            try { await links.view(f.id, { sync: false }); } catch (e) { /* silent, not retried */ }
        }
        this.refresh();
    }

    /** The sources that mark an object now, `ids` its own id and its networkHost: `[{ kind, footholdId }]`. */
    sourcesOf(ids, machines = mapMachines()) {
        const w = win();
        const out = [];
        const list = typeof w.networkLinks?.list === 'function' ? w.networkLinks.list() : [];
        for (const id of ids) {
            const machine = machines.get(id);
            for (const footholdId of machine?.taken || []) out.push({ kind: 'map', footholdId });
            const fh = machine && !machine.up ? null : w.pcSessions?.remoteViewFoothold?.(id);
            if (fh) out.push({ kind: 'technique', footholdId: fh });
            for (const f of list) {
                if (!f || f.sourceId !== id) continue;
                if (f.via === 'implant') out.push({ kind: 'implant', footholdId: f.id });
                else if (f.via === 'jack') out.push({ kind: 'jack', footholdId: f.id });
            }
        }
        return out;
    }

    _sprites(roomId = null) {
        const rooms = win().rooms || {};
        const ids = roomId === null ? Object.keys(rooms) : [roomId];
        const out = [];
        for (const id of ids) {
            for (const sprite of Object.values(rooms[id]?.objects || {})) {
                if (sprite && sprite.active !== false && idsOf(sprite).length) out.push(sprite);
            }
        }
        return out;
    }

    /** Bring one sprite into line with its sources. */
    _sync(sprite, machines) {
        const sources = this.sourcesOf(idsOf(sprite), machines);
        if (sources.length === 0) { this._unmark(sprite); return; }
        const held = this.marks.get(sprite);
        if (held) { held.sources = sources; this._place(sprite, held.bolt); return; }
        const entry = { objectId: sprite.scenarioData.id ?? sprite.scenarioData.networkHost, sources, bolt: null, applied: false };
        if (!keepsAuthoredLook(sprite)) {
            sprite.compromiseTint = MARK_TINT;
            entry.applied = true;
            if (!sprite.isHighlighted && typeof sprite.setTint === 'function') sprite.setTint(MARK_TINT);
        }
        entry.bolt = this._makeBolt(sprite);
        if (entry.bolt) {
            entry.unfollow = this._followVisibility(sprite, entry.bolt);
            (sprite._fadeCompanions ||= new Set()).add(entry.bolt); // the behind-wall fade dims the bolt with its sprite
        }
        this.marks.set(sprite, entry);
    }

    _unmark(sprite) {
        const entry = this.marks.get(sprite);
        if (!entry) return;
        this.marks.delete(sprite);
        if (entry.applied) {
            delete sprite.compromiseTint;
            if (sprite.scene !== null && !sprite.isHighlighted && typeof sprite.clearTint === 'function') {
                if (sprite.actionTint !== undefined) sprite.setTint(sprite.actionTint); // a tint_objects colour underneath
                else sprite.clearTint();
            }
        }
        entry.unfollow?.();
        if (entry.bolt) sprite._fadeCompanions?.delete(entry.bolt);
        entry.bolt?.destroy?.();
    }

    /**
     * Make the bolt show and hide with its sprite. A room's sprites are made hidden and shown later
     * (revealRoom), a reveal-on-global object is shown by a listener, and so on: all of them go
     * through the sprite's `visible`, so the property itself is wrapped on the instance (no timer,
     * no per-frame work). Returns the function that takes the wrapper off again.
     */
    _followVisibility(sprite, image) {
        let proto = Object.getPrototypeOf(sprite);
        let desc = null;
        while (proto && !desc) { desc = Object.getOwnPropertyDescriptor(proto, 'visible'); proto = Object.getPrototypeOf(proto); }
        const own = Object.getOwnPropertyDescriptor(sprite, 'visible');
        if (own && (own.get || own.set || own.configurable === false)) return () => {};
        let held = own ? own.value : undefined; // a plain data property stands in for the accessor
        let wasSet = !!own;
        const get = desc?.get ? () => desc.get.call(sprite) : () => held;
        const set = (v) => { if (desc?.set) desc.set.call(sprite, v); else { held = v; wasSet = true; } image.visible = !!get(); };
        Object.defineProperty(sprite, 'visible', { configurable: true, enumerable: true, get, set });
        return () => {
            delete sprite.visible;
            if (!desc && wasSet) sprite.visible = held;
        };
    }

    /** The lightning image over the sprite, one depth above it; null when it cannot be drawn. */
    _makeBolt(sprite) {
        const scene = sprite.scene;
        if (!scene?.add?.image || !scene.textures?.exists?.(BOLT_TEXTURE_KEY)) return null;
        const image = scene.add.image(0, 0, BOLT_TEXTURE_KEY, sheetRow(sprite) * SHEET_COLUMNS + STILL);
        image.setOrigin?.(0.5, 0.5);
        this._place(sprite, image);
        return image;
    }

    /** Centre the lightning on the sprite as it is now, at a whole-number scale, shown as the sprite is. */
    _place(sprite, image) {
        if (!image) return;
        const w = sprite.displayWidth ?? sprite.width ?? 0;
        const h = sprite.displayHeight ?? sprite.height ?? 0;
        image.setScale?.(Math.max(1, Math.round(Math.max(w, h) / 32)));
        image.x = Math.round(sprite.x + w * (0.5 - (sprite.originX ?? 0.5)));
        image.y = Math.round(sprite.y + h * (0.5 - (sprite.originY ?? 0.5)));
        image.setDepth?.((sprite.depth ?? 0) + 1);
        if (sprite.visible !== undefined) image.visible = !!sprite.visible;
    }

    _onCamera(sprite) {
        const view = sprite.scene?.cameras?.main?.worldView;
        if (!view?.width) return true;
        const half = Math.max(sprite.displayWidth ?? 32, sprite.displayHeight ?? 32);
        return sprite.x + half >= view.x && sprite.x - half <= view.x + view.width
            && sprite.y + half >= view.y && sprite.y - half <= view.y + view.height;
    }

    /** One step of the crackle, for every mark that can be seen. */
    tick() {
        this._tick = (this._tick + 1) % CRACKLE.length;
        const frame = reducedMotion() ? STILL : CRACKLE[this._tick];
        for (const [sprite, m] of [...this.marks]) {
            if (sprite.active === false) { this._unmark(sprite); continue; }
            if (!m.bolt || sprite.visible === false || !this._onCamera(sprite)) continue;
            this._place(sprite, m.bolt);
            m.bolt.setFrame?.(sheetRow(sprite) * SHEET_COLUMNS + frame);
        }
        this._runTimer();
    }

    /** One shared timer, only while something is marked. */
    _runTimer() {
        if (this.marks.size && this._timer === null) {
            this._timer = setInterval(() => this.tick(), CRACKLE_MS);
            this._timer?.unref?.(); // Node (tests); a browser's handle is a number
        } else if (!this.marks.size && this._timer !== null) {
            clearInterval(this._timer);
            this._timer = null;
        }
    }

    /** Re-read every sprite's sources: marks whose source is gone come off, new ones go on. */
    refresh() {
        for (const sprite of [...this.marks.keys()]) {
            if (sprite.active === false) this._unmark(sprite);
        }
        const machines = mapMachines();
        for (const sprite of this._sprites()) this._sync(sprite, machines);
        this._runTimer();
    }

    /** Silent pass over one room's sprites, called once they are made (core/rooms.js). */
    syncRoom(roomId) {
        const machines = mapMachines();
        for (const sprite of this._sprites(roomId)) this._sync(sprite, machines);
        this._runTimer();
        this.fetchViews(); // the first room drawn; later calls return at once
    }

    /** The applied marks, with each sprite's live tint. */
    list() {
        return [...this.marks.entries()].map(([sprite, m]) => ({
            objectId: m.objectId,
            sources: m.sources.map(s => ({ ...s })),
            tint: m.applied ? (sprite.tintTopLeft ?? null) : null
        }));
    }

    /** Listen for the events that change a source, then a pass over every loaded room. */
    install() {
        const dispatcher = win().eventDispatcher;
        if (dispatcher && typeof dispatcher.on === 'function' && this._listening !== dispatcher) {
            this._listening = dispatcher;
            for (const name of EVENTS) dispatcher.on(name, () => this.refresh());
            // A number is a counter (tide, tokens, score), never a power or link switch
            dispatcher.on('global_variable_changed:*', (data) => { if (typeof data?.value !== 'number') this._changed(); });
            // The view refetched only its own link while it was open
            dispatcher.on('network_view_closed', () => { if (this._owed) { this._owed = false; this._changed(); } });
        }
        this.refresh();
        // Installed after the start room was drawn, its syncRoom call has already gone by
        if (Object.keys(win().rooms || {}).length) this.fetchViews();
        return this;
    }
}

/** Build and install the live instance. Idempotent. */
export function installCompromiseMarks() {
    const w = win();
    if (w.compromiseMarks) return w.compromiseMarks;
    w.compromiseMarks = new CompromiseMarks().install();
    return w.compromiseMarks;
}
