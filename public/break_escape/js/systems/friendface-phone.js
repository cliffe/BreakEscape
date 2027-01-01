/**
 * Friendface phone items (user decision q35; docs/achitechture/FRIENDFACE_PHONE_ITEM_PLAN.md).
 *
 * An item of type `phone_friendface` opens the osint browser on its social site:
 * - `owner: <npcId>` is that NPC's phone: it opens at the NPC's profile;
 * - no `owner` is the player's own phone: it opens the site's home.
 * The browser keeps its own title (the osint block's), as at any terminal.
 * Opening asks the server first (POST /friendface_phone). The server refuses a phone the player
 * does not hold. Its answer carries no posts (review R3 n5: only a test asks for them, with
 * posts: 1), and the client would not merge them: the feed already holds every revealed post
 * (bootstrap plus each live answer), and a restore racing a /feed_post in flight would list that
 * post silently, so its npc_posted, blip and task mappings would never fire (review R1 M2). An
 * open never reveals a post.
 *
 * Holding a phone whose NPC owner is known also makes that NPC "phone": false on the client (its
 * live record), as the server already treats it (plan section 3).
 *
 * The blip (plan section 5): `npc_posted:<npcId>` fires only for a post a /feed_post answer
 * revealed (social-feed.js; never on restore, so never on reload). For each held phone it
 * concerns (the player's own: every post; an NPC's: that NPC's, and a reply into its thread) the unread count goes up and is
 * drawn as the tray badge; phone_vibrate plays once. While a person-chat or a full-screen minigame
 * is open (the bark hold), the sound waits and plays once when the hold ends. Opening a phone
 * clears its count. Counts are not saved.
 *
 * Open from the post toast: a Friendface post toast (social-feed.js) carries an "Open" button
 * when a held phone can show the post (FriendfacePhones.targetFor). A press runs
 * window.openFriendfacePost(ctx): the same server ask as the bag, then the browser at the poster's
 * profile (postTarget). It refuses while another screen is up (postOpenBlocked). Window lookups
 * only; this file imports nothing.
 */

export const PHONE_TYPE = 'phone_friendface';
const OWN = '@own';
export const HOLD_POLL_MS = 300;

const isStr = (v) => typeof v === 'string' && v.length > 0;
const POPUP_IDS = ['laptop-popup', 'lab-popup'];
// Bounds memory; a held toast older than 50 opens is not reachable in play
const OPEN_LOG_CAP = 50;
export const POST_BUSY_TEXT = 'Close this screen first. The phone also opens from your bag.';

/** The NPC ids a post concerns: its poster, and for a reply its thread poster (replyToNpc). */
function concernedOwners(data) {
    const owners = new Set([data?.npcId]);
    if (isStr(data?.replyTo) && isStr(data?.replyToNpc)) owners.add(data.replyToNpc);
    return owners;
}

/**
 * The osint location a post toast opens: '<site>.<person>'. A reply opens the thread poster's
 * profile when `shown(site, person)` says it is on view (the thread is drawn there), else the
 * replier's own. Null when the site or person id is missing.
 */
export function postTarget(ctx, shown = () => true) {
    if (!isStr(ctx?.site) || !isStr(ctx?.person)) return null;
    if (isStr(ctx.replyTo) && isStr(ctx.replyToPerson) && shown(ctx.site, ctx.replyToPerson)) {
        return `${ctx.site}.${ctx.replyToPerson}`;
    }
    return `${ctx.site}.${ctx.person}`;
}

/** Client copy of the server's default site (social_feed.rb): the first 'social' site with an id. */
export function defaultSocialSite(osint) {
    const sites = Array.isArray(osint?.sites) ? osint.sites : [];
    const site = sites.find((s) => s?.type === 'social' && isStr(s.id));
    return site ? site.id : null;
}

/** The site the player's own phone opens: its item `site`, else the default social site. */
export function phoneSite(phone, osint) {
    return isStr(phone?.site) ? phone.site : defaultSocialSite(osint);
}

/** The owner key of a phone item: its owner NPC id, or OWN for the player's own phone. */
export function phoneKey(data) {
    return isStr(data?.owner) ? data.owner : OWN;
}

export function isFriendfacePhone(data) {
    return !!data && typeof data === 'object' && data.type === PHONE_TYPE;
}

export class FriendfacePhones {
    /**
     * deps: { items() -> [scenarioData], held() -> bool (the bark hold), play(), refresh(),
     *         every(fn, ms) -> handle, stop(handle), setNoPhone(npcId) }
     */
    constructor(deps = {}) {
        this.deps = deps;
        this.unread = new Map();     // owner key -> count
        this.pendingSound = false;
        this.timer = null;
        this.plays = 0;
        this._opens = [];            // { n, key, start } per open, newest last (capped)
        this._openSeq = 0;
    }

    _held() {
        return (this.deps.items?.() || []).filter(isFriendfacePhone);
    }

    /** The unread count drawn on a phone's slot. */
    badgeFor(data) {
        return isFriendfacePhone(data) ? (this.unread.get(phoneKey(data)) || 0) : 0;
    }

    /**
     * A live post revealed by the server: count it on each held phone it concerns, blip once. C3: a
     * reply also concerns its thread poster's phone (replyToNpc), since its thread shows it; an
     * answer (replier and poster the same NPC) and the player's own phone count once each.
     */
    onPosted(data) {
        const npcId = data?.npcId;
        // The feed marks a post its hideIf already hides (social-feed.js): nothing new to open
        if (!isStr(npcId) || data.hidden === true) return false;
        const owners = concernedOwners(data);
        const counted = new Set();
        let hit = false;
        for (const phone of this._held()) {
            const key = phoneKey(phone);
            if (counted.has(key) || (key !== OWN && !owners.has(key))) continue;
            counted.add(key);
            this.unread.set(key, (this.unread.get(key) || 0) + 1);
            hit = true;
        }
        if (!hit) return false;
        this.deps.refresh?.();
        this._blip();
        return true;
    }

    _blip() {
        if (this.deps.held?.()) {
            this.pendingSound = true;
            if (this.timer === null && this.deps.every) {
                this.timer = this.deps.every(() => this.releaseHeld(), HOLD_POLL_MS);
            }
            return;
        }
        this._play();
    }

    /** Called on the hold poll: plays one waiting sound once nothing holds it. */
    releaseHeld() {
        if (this.deps.held?.()) return false;
        if (this.timer !== null) { this.deps.stop?.(this.timer); this.timer = null; }
        if (!this.pendingSound) return false;
        this.pendingSound = false;
        this._play();
        return true;
    }

    _play() {
        this.plays++;
        try { this.deps.play?.(); } catch (e) { /* no sound is not an error */ }
    }

    /** Opening a phone clears its count and records the open (and where it landed, `start`). */
    clear(data, start = null) {
        const key = phoneKey(data);
        this.unread.delete(key);
        this._opens.push({ n: ++this._openSeq, key, start: isStr(start) ? start : null });
        if (this._opens.length > OPEN_LOG_CAP) this._opens.shift();
        this.deps.refresh?.();
    }

    /** A marker for openedSince: taken when a post toast is raised. */
    openMark() { return this._openSeq; }

    /**
     * Whether, since `mark`, a phone was opened at this post's profile (its own start key, or the
     * poster's) or the poster's own NPC phone was opened. A bag open of the player's own phone
     * lands on the site home and counts for nothing (review R2 m4).
     */
    openedSince(mark, ctx) {
        const starts = new Set([postTarget(ctx, this.deps.shown), postTarget({ site: ctx?.site, person: ctx?.person })]);
        return this._opens.some((o) => o.n > mark && ((isStr(ctx?.npcId) && o.key === ctx.npcId) || (o.start !== null && starts.has(o.start))));
    }

    /**
     * The held phone a post's "Open" button would open, with the osint start key: { phone, start },
     * or null. Pick order, first match wins: the poster's NPC phone; the player's own phone, unless
     * its site is not the post's; for a reply, the thread poster's phone.
     */
    targetFor(ctx) {
        if (!isStr(ctx?.npcId)) return null;
        const start = postTarget(ctx, this.deps.shown);
        if (!start) return null;
        const held = this._held();
        const owned = (id) => held.find((p) => p.owner === id);
        const osint = this.deps.osint?.();
        const own = held.find((p) => !isStr(p.owner) && phoneSite(p, osint) === ctx.site);
        const replyOwner = concernedOwners(ctx);
        replyOwner.delete(ctx.npcId);
        const phone = owned(ctx.npcId) || own || [...replyOwner].map(owned).find(Boolean);
        return phone ? { phone, start } : null;
    }

    /** Every held NPC phone makes its NPC phone-less on the client (plan section 3). */
    syncOwners() {
        for (const phone of this._held()) {
            if (isStr(phone.owner)) this.deps.setNoPhone?.(phone.owner);
        }
    }
}

/** The osint location a server answer opens: '<site>.<person>' for an NPC's phone, else '<site>'. */
export function startKey(body) {
    if (!isStr(body?.site)) return null;
    return isStr(body.person) ? `${body.site}.${body.person}` : body.site;
}

/**
 * Open a phone: ask the server, clear the count, open the browser at the server's site and profile.
 * deps: { request(npcId|null) -> Promise<body>, clear(data, start), launch(params), refused(message),
 *         start?, site? (open at `start` when the server's site is `site`) }
 * Returns the server's body, or null when refused.
 */
export async function openFriendfacePhone(data, deps) {
    if (!isFriendfacePhone(data)) return null;
    const owner = isStr(data.owner) ? data.owner : null;
    let body;
    try {
        body = await deps.request(owner);
    } catch (err) {
        deps.refused?.(err?.status === 403 ? 'You do not have that phone.' : 'The phone will not open.');
        return null;
    }
    if (!body || !isStr(body.site)) { deps.refused?.('The phone will not open.'); return null; }
    // A caller may open at a given place (the post toast's profile) when the site is the one it meant
    const start = isStr(deps.start) && body.site === deps.site ? deps.start : startKey(body);
    deps.clear?.(data, start);
    deps.launch?.({ siteIds: [body.site], start });
    return body;
}

/** Same test as osint-model.js entryShown (inlined to keep this file import-free). */
function profileShown(w, siteId, personId) {
    const osint = w.gameScenario?.social?.osint || {};
    const site = (Array.isArray(osint.sites) ? osint.sites : []).find((s) => s?.id === siteId);
    const prof = (Array.isArray(site?.profiles) ? site.profiles : []).find((p) => p?.person === personId);
    if (!prof) return false;
    const on = (name) => !!w.gameState?.globalVariables?.[name];
    const hide = [].concat(prof.hideIf ?? []);
    return (!isStr(prof.showIf) || on(prof.showIf)) && !(hide.length && hide.every((n) => isStr(n) && on(n)));
}

/** The bark hold: a person-chat or a full-screen minigame is open (npc-barks.js _shouldDefer). */
function barkHold(w) {
    if (w.currentConversationMinigameType === 'person-chat') return true;
    return !!w.MinigameFramework?.holdsBarks?.();
}

/**
 * Why a post toast's Open cannot open the browser now: null (it can), 'quiet' (the player is
 * knocked out, or a confirm, ending or credits screen sits over the toast, so a warning would be
 * hidden and the press says nothing), or 'busy' (another screen is up; the press warns).
 * Same busy set as the phone ringer (phone-ringer-dom.js) and the scripted-call gate.
 */
export function postOpenBlocked(w) {
    const doc = w.document;
    if (w.playerIsKnockedOut?.()) return 'quiet';
    if (doc?.querySelector?.('.game-confirm-overlay') || doc?.getElementById?.('ending-check-overlay')) return 'quiet';
    if (w.endingCheck?.isCa?.() && w.endingCheck.caEnded?.()) return 'quiet';
    const m = w.MinigameFramework?.currentMinigame;
    // The phone on its contact list is not busy: startMinigame ends it before opening the browser
    // (same test as notifications.js phoneListShowing, copied here to keep this file import-free)
    const listShowing = !!m && m._sceneType === 'phone-chat' && !m.currentNPCId
        && (m.ui ? m.ui.getCurrentView?.() === 'contact-list' : m.gameState?.isActive === false);
    if (m && !m._ending && !listShowing) return 'busy';
    if (barkHold(w)) return 'busy';
    const popup = POPUP_IDS.some((id) => {
        const el = doc?.getElementById?.(id);
        return !!el && !!el.style && el.style.display !== '' && el.style.display !== 'none';
    });
    if (popup) return 'busy';
    if (w.npcManager?.scriptedConversationActive?.()) return 'busy';
    if (w.phoneRinger?.callActive?.() || w.phoneRinger?.current?.()) return 'busy';
    return null;
}

/**
 * True while a run of old post toasts must not show (held or waiting copies drop unseen, social-feed.js
 * staleIf): a fight (playerInFight), a knockout, the ending check, a concluded mission or an ended CA
 * game. Every post stays in the feed.
 */
export function postRunQuiet(w) {
    try {
        if (w.playerInFight?.() === true || w.playerIsKnockedOut?.() === true) return true;
    } catch (e) { /* a broken check never hides a post */ }
    if (w.document?.getElementById?.('ending-check-overlay')) return true;
    if (w.objectivesManager?._conclusionHandled === true) return true;
    return !!(w.endingCheck?.isCa?.() && w.endingCheck.caEnded?.());
}

/**
 * Install once: window.friendfacePhones, the npc_posted and inventory listeners, the tray badge
 * rule and the window.startFriendfacePhone starter (minigame-registry.js 'phone_friendface').
 */
export function installFriendfacePhones(api, { registerTrayRule, refreshTray, socialOverlayParams } = {}) {
    const w = typeof window !== 'undefined' ? window : null;
    if (!w) return null;
    if (w.friendfacePhones) return w.friendfacePhones;
    const phones = new FriendfacePhones({
        items: () => (Array.isArray(w.inventory?.items) ? w.inventory.items.map((i) => i?.scenarioData).filter(Boolean) : []),
        held: () => barkHold(w),
        play: () => w.soundManager?.play?.('phone_vibrate'),
        refresh: () => refreshTray?.(),
        every: (fn, ms) => setInterval(fn, ms),
        stop: (h) => clearInterval(h),
        shown: (siteId, personId) => profileShown(w, siteId, personId),
        osint: () => w.gameScenario?.social?.osint || {},
        setNoPhone(npcId) {
            const rec = w.npcManager?.getNPC?.(npcId) || w.npcManager?.npcs?.get?.(npcId);
            if (rec && rec.phone !== false) rec.phone = false;
        }
    });
    phones.runQuiet = () => postRunQuiet(w);
    w.friendfacePhones = phones;
    w.eventDispatcher?.on?.('npc_posted:*', (data) => phones.onPosted(data));
    w.eventDispatcher?.on?.('inventory_changed', () => phones.syncOwners());
    if (typeof registerTrayRule === 'function') {
        registerTrayRule((item) => (isFriendfacePhone(item?.scenarioData) ? { badge: phones.badgeFor(item.scenarioData) } : null));
    }
    const openDeps = {
        request: (npcId) => api.post('/friendface_phone', { npc_id: npcId }),
        clear: (data, start) => phones.clear(data, start),
        launch(params) {
            const mf = w.MinigameFramework;
            if (!mf) return null;
            if (!mf.mainGameScene && w.game) mf.init(w.game);
            const p = { ...params };
            return mf.startMinigame('osint-browser', null, typeof socialOverlayParams === 'function' ? socialOverlayParams(p) : p);
        },
        refused: (message) => w.gameAlert?.(message, 'warning', 'Phone', 3000)
    };
    w.startFriendfacePhone = (obj) => openFriendfacePhone(obj?.scenarioData || obj, openDeps);
    // A press on the toast is answered at once (immediate): not the over-panel wait of up to 5.5 s
    const busyAlert = () => w.gameAlert?.(POST_BUSY_TEXT, 'warning', 'Phone', 3000, { immediate: true, answersTap: true });
    // The post toast's Open button. The phone is looked up again now (the toast may be old); the
    // badge clears only once the browser opened.
    const openPost = async (ctx) => {
        if (postOpenBlocked(w) === 'quiet') return null;
        const t = phones.targetFor(ctx);
        if (!t) { w.gameAlert?.('You do not have that phone.', 'warning', 'Phone', 3000, { immediate: true, answersTap: true }); return null; }
        if (postOpenBlocked(w)) { busyAlert(); return null; }
        return openFriendfacePhone(t.phone, {
            ...openDeps,
            clear: () => {},
            start: t.start,
            site: ctx.site,
            launch(p) {
                const gate = postOpenBlocked(w);
                if (gate) { if (gate === 'busy') busyAlert(); return null; }
                const opened = openDeps.launch(p);
                if (opened) phones.clear(t.phone, p.start);
                return opened;
            }
        });
    };
    w.openFriendfacePost = (ctx) => openPost(ctx).catch(console.error);
    phones.syncOwners();
    return phones;
}

export default FriendfacePhones;
