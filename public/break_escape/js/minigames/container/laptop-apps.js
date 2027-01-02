/**
 * Laptop apps (EH1 laptop plan s3): a held laptop whose scenario data has `laptopDesktop: true`
 * opens as a desktop of apps. An app is an item in the laptop's contents with
 *   laptopApp: { kind, target?, showWhen?, badge?, emptyText? }
 * and APP_KINDS below says, per kind, how the app starts, how it comes back to the desktop and
 * what it says when it has nothing to show yet. A new app is one row (plus, if it wants a state
 * line on its icon, one in laptop-home.js STATE_LINES). The Notebook (laptop-notebook.js, kind
 * 'notebook', badge 'techniques') is on every laptop desktop without being authored.
 *
 * returns: 'minigame' - the app is a minigame; the desktop arms its usual return
 *          (armNetworkReturn, player close only) and comes back when the app ends.
 *          'trip'     - the app keeps its own way back (the network view's returnTo); the desktop
 *          hands it a function that reopens the desktop and arms nothing.
 *
 * Reached through window.laptopApps (loaded by minigames/index.js), never imported by
 * container-minigame.js: its test harnesses copy a fixed file list.
 */

const win = () => (typeof window !== 'undefined' ? window : {});
const heldItems = (w) => (Array.isArray(w.inventory?.items) ? w.inventory.items : []);

/** The capture log the app shows (the laptop itself, or a log item): its target, or the first held. */
function captureHolderId(app, w) {
    const holders = heldItems(w).filter((it) => it?.scenarioData?.holds && it.scenarioData.id);
    const want = app?.laptopApp?.target;
    const hit = want ? holders.find((it) => it.scenarioData.id === want) : holders[0];
    return hit ? hit.scenarioData.id : null;
}

/** The one hash this app is for (its target, once held); else null and the cracker chooses or lists. */
function crackerHashId(app, w) {
    const latest = Array.isArray(w.keyring?.latest) ? w.keyring.latest : [];
    const want = app?.laptopApp?.target;
    return want && latest.some((e) => e && e.kind === 'hash' && e.id === want) ? want : null;
}

/**
 * Whether the player has a name to put on the app's page: a held fact about one of the page's
 * targets (the naming rule of social-intel.js), or work already saved for the page. A target no
 * fact is about, outside a deduction mission, needs no finding out.
 */
function pageHasName(app, w) {
    const social = w.gameScenario?.social;
    const page = (social?.landingPages || []).find((p) => p?.id === app.minigameData?.landingPageId);
    if (!page) return false;
    const g = w.gameState?.globalVariables || {};
    if (g.se_landing_pages?.[page.id] || g.se_landing_drafts?.[page.id]) return true;
    const targets = app.minigameData?.targetId ? [app.minigameData.targetId] : Object.keys(page.targets || {});
    const facts = Object.entries(social.intelFacts || {});
    return targets.some((target) => {
        const about = facts.filter(([, f]) => f?.subject === target || (Array.isArray(f?.provides)
            && f.provides.some((p) => p?.type === 'name' && String(p.value).startsWith(`${target}_`))));
        if (!about.length) return !social.deduction;
        return about.some(([id]) => g[`se_intel_${id}`] === true);
    });
}

/** A foothold for the network view: the target, or the first one held. */
function footholdId(app, w) {
    let list = [];
    try { list = w.networkLinks?.list?.() || []; } catch (e) { list = []; }
    const want = app?.laptopApp?.target;
    const hit = want ? list.find((f) => f && f.id === want) : list[0];
    return hit ? hit.id : null;
}

/** A Wi-Fi twin sprite in any loaded room (planted overlays land in room objects too). */
function wifiTwinSprite(app, w) {
    const want = app?.laptopApp?.target;
    for (const room of Object.values(w.rooms || {})) {
        for (const obj of Object.values(room?.objects || {})) {
            const d = obj?.scenarioData;
            if (d?.wifiTwin === true && (!want || d.id === want)) return obj;
        }
    }
    return null;
}

/**
 * The access point tucked in a plant whose room isn't loaded, from plantHiding's maps: { device, room,
 * data }. `data` is null when its console fields haven't reached the browser yet (the bootstrap omits
 * them for a device authored in the hideable's own room).
 */
function hiddenTwin(app, w) {
    const ph = w.plantHiding;
    const want = app?.laptopApp?.target;
    for (const [itemId, entry] of ph?.hidden || []) {
        const def = ph.hideables?.get(itemId);
        if (!def?.device || (want && def.device !== want) || ph._retired?.(def)) continue;
        const data = { ...(ph._roomDevices?.get(def.device) || {}), ...(def.deviceData || {}) };
        const known = Object.keys(data).length > 0;
        if (known && data.wifiTwin !== true) continue;
        return { device: def.device, room: entry.room, data: known ? data : null };
    }
    return null;
}

/** Whether an in-scope copy on this device holds now (rogue-ap-model's activeClone). */
function cloneUp(data, w) {
    const g = w.gameState?.globalVariables || {};
    return (Array.isArray(data?.apScan) ? data.apScan : []).some((row) => {
        const wanted = Object.entries(row?.cloneGlobals || {});
        return row.inScope !== false && wanted.length > 0 && wanted.every(([k, v]) => g[k] === v);
    });
}

/** A running copy opens on the Log, where it is shown; nothing running takes the usual first tab. */
function openTwinSprite(sprite, w) {
    return cloneUp(sprite.scenarioData, w) ? w.openWifiTwin(sprite, { tab: 'log' }) : w.openWifiTwin(sprite);
}

const openTwin = (data, device, w) => { openTwinSprite({ scenarioData: data, objectId: device }, w); };

/** Ask for the room once for the device's console fields, then open it. */
async function fetchTwin(twin, w) {
    const gameId = w.breakEscapeConfig?.gameId;
    const res = await w.fetch(`/break_escape/games/${gameId}/room/${twin.room}`);
    const body = res.ok ? await res.json() : null;
    const obj = (body?.room?.objects || []).find((o) => o?.id === twin.device && o.hiddenWith);
    if (!obj) return null;
    w.plantHiding?.noteHiddenWith?.(twin.room, obj);
    return obj;
}

const asSprite = (app) => ({ scenarioData: app, name: app?.type, objectId: `laptop_app_${app?.id || 'x'}` });

const NO_TWIN_TEXT = 'No rogue access point set up yet. Plant one first.';
export const TWIN_NO_ANSWER_TEXT = 'The access point did not answer. Try again.';

/**
 * A page attached from a builder opened on the desktop: Mail opens at an email with it. With no
 * mail app that can send, the desktop says so when it comes back (ctx.notice).
 */
function attachedToMail(app, ctx, w, result) {
    const mails = (ctx.contents || []).filter((it) => it?.laptopApp?.kind === 'mail');
    const mail = mails.find((it) => visible(it, w) && it.minigameData?.readOnly !== true);
    // A Mail that is here but cannot send (or is not on the desktop yet) is not worth opening
    const notice = (!mail && mails.length && result.attachedNoSendNotice) || result.attachedNotice;
    // After the builder has finished closing; the desktop's return waits while Mail is open
    setTimeout(() => {
        // Something else opened at once: the desktop still says it when it comes back
        if (w.MinigameFramework?.currentMinigame) { ctx.notice?.(notice); return; }
        if (!mail || typeof w.startMailClientMinigame !== 'function') {
            ctx.notice?.(notice);
            ctx.settled?.();
            return;
        }
        w.laptopHome?.opened?.(mail, w);
        w.laptopHome?.markAppOpen?.(w, mail);
        w.startMailClientMinigame(asSprite(mail), {
            attachPageId: app.minigameData?.landingPageId,
            attachTargetId: result.targetId, attachTargetName: result.targetFirstName
        });
    }, 0);
}

export const APP_KINDS = {
    // One list of the networks joined and nearby (laptop-networks.js), then their machines
    networks: {
        icon: '/break_escape/assets/icons/wifi.png',
        returns: 'trip',
        empty: (app, w) => (w.laptopNetworks?.isEmpty?.(w, w.laptopNetworks.panelConfig?.(app, w)) ? w.laptopNetworks.EMPTY_TEXT : null),
        start: (app, ctx, w) => !!w.laptopNetworks?.open?.(ctx.returnTo, w, w.laptopNetworks.panelConfig?.(app, w))
    },
    'network-view': {
        icon: '/break_escape/assets/icons/pc-desktop.png',
        returns: 'trip',
        empty: (app, w) => (footholdId(app, w) ? null : 'No network link yet. Plant a device on a network jack and it shows here.'),
        start: (app, ctx, w) => {
            const id = footholdId(app, w);
            if (!id || typeof w.networkLinks?.open !== 'function') return false;
            w.networkLinks.open(id, { returnTo: ctx.returnTo });
            return true;
        }
    },
    'wifi-panel': {
        icon: '/break_escape/assets/icons/deduction/station.png',
        returns: 'minigame',
        empty: () => null,
        start: (app, ctx, w) => !!w.wifiPanel?.open?.(app.wifiPanel || {}, { objectId: app.id || null })
    },
    'capture-log': {
        icon: '/break_escape/assets/icons/deduction/keyring.png',
        returns: 'minigame',
        empty: (app, w) => (captureHolderId(app, w) ? null : 'No capture log yet. Pick up a capture device and its log shows here.'),
        content: (app, w) => {
            const id = captureHolderId(app, w);
            const holder = id && heldItems(w).find((it) => it?.scenarioData?.id === id);
            return !!holder && (w.captureLog?.rows?.(holder) || 0) > 0;
        },
        start: (app, ctx, w) => {
            const id = captureHolderId(app, w);
            return !!(id && w.captureLog?.open?.(id));
        }
    },
    cracker: {
        icon: '/break_escape/assets/icons/deduction/key.png',
        returns: 'minigame',
        // no hash yet: the cracker opens on its list, which says so
        empty: () => null,
        content: (app, w) => Array.isArray(w.keyring?.latest) && w.keyring.latest.some((e) => e?.kind === 'hash'),
        start: (app, ctx, w) => {
            const id = crackerHashId(app, w);
            if (typeof w.keyring?.openCracker !== 'function') return false;
            // openCracker answers a promise; the desktop's return net covers a refusal
            Promise.resolve(w.keyring.openCracker(id)).then((ok) => { if (!ok) ctx.settled?.(); }).catch(() => ctx.settled?.());
            return true;
        }
    },
    'rogue-ap': {
        icon: '/break_escape/assets/objects/rogue_ap.png',
        returns: 'minigame',
        empty: (app, w) => (wifiTwinSprite(app, w) || hiddenTwin(app, w) ? null : NO_TWIN_TEXT),
        running: (app, w) => cloneUp(wifiTwinSprite(app, w)?.scenarioData || hiddenTwin(app, w)?.data, w),
        start: (app, ctx, w) => {
            if (typeof w.openWifiTwin !== 'function') return false;
            const sprite = wifiTwinSprite(app, w);
            if (sprite) return !!(openTwinSprite(sprite, w) ?? true);
            const twin = hiddenTwin(app, w);
            if (!twin) return false;
            if (twin.data) { openTwin(twin.data, twin.device, w); return true; }
            const failed = (text) => { w.gameAlert?.(text, 'info', '', 3500, { plainText: true }); ctx.settled?.(); };
            fetchTwin(twin, w).then((obj) => {
                // A slow answer: the desktop is back (or something else is open), so leave it
                if (w.MinigameFramework?.currentMinigame) return;
                if (obj?.wifiTwin === true) openTwin(obj, twin.device, w);
                else failed(obj ? NO_TWIN_TEXT : TWIN_NO_ANSWER_TEXT);
            }).catch(() => failed(TWIN_NO_ANSWER_TEXT));
            return true;
        }
    },
    'page-builder': {
        icon: '/break_escape/assets/objects/qr_card.png',
        returns: 'minigame',
        empty: () => null,
        content: pageHasName,
        start: (app, ctx, w) => {
            if (typeof w.startLandingPageBuilder !== 'function') return false;
            w.startLandingPageBuilder(asSprite(app), {
                onComplete: (success, result) => { if (success && result?.saved) attachedToMail(app, ctx, w, result); }
            });
            return true;
        }
    },
    'osint-browser': {
        icon: '/break_escape/assets/icons/deduction/name-tag.png',
        returns: 'minigame',
        empty: () => null,
        start: (app, ctx, w) => {
            if (typeof w.startOsintBrowserMinigame !== 'function') return false;
            w.startOsintBrowserMinigame(asSprite(app));
            return true;
        }
    },
    // The mail program on a carried laptop: the same client a mail_terminal opens, with the
    // app item's own minigameData (accountIds, defaultAccount, maxSends) as the device's.
    mail: {
        icon: '/break_escape/assets/icons/mail-inbox.png',
        returns: 'minigame',
        empty: () => null,
        start: (app, ctx, w) => {
            if (typeof w.startMailClientMinigame !== 'function') return false;
            w.startMailClientMinigame(asSprite(app));
            return true;
        }
    },
    'blank-card': {
        returns: 'minigame',
        icon: '/break_escape/assets/icons/card-copier.png',
        empty: () => null,
        content: (app, w) => w.blankCardsCanPrint === true
            || heldItems(w).some((it) => it?.scenarioData?.type === 'blank_card'),
        start: (app, ctx, w) => {
            if (typeof w.startBlankCard !== 'function') return false;
            w.startBlankCard({}, { mode: 'print' });
            return true;
        }
    },
    notebook: {
        icon: '/break_escape/assets/icons/deduction/book.png',
        returns: 'minigame',
        empty: () => null,
        start: (app, ctx, w) => !!w.laptopNotebook?.open?.()
    }
};

/** The Notebook every laptop desktop carries; it is shown, never held or saved. */
export const NOTEBOOK_APP = Object.freeze({
    id: 'laptop_notebook',
    type: 'notes',
    name: 'Notebook',
    takeable: false,
    iconImage: '/break_escape/assets/icons/deduction/book.png',
    laptopApp: Object.freeze({ kind: 'notebook', badge: 'techniques' })
});

/** The contents with the Notebook added, when it is loaded and the scenario authored none. */
export function withNotebook(contents, w = win()) {
    const list = Array.isArray(contents) ? contents : [];
    if (!w.laptopNotebook || list.some((it) => it?.laptopApp?.kind === 'notebook')) return list;
    return [...list, NOTEBOOK_APP];
}

/** The kind's own picture (no two alike), for an app item that names no iconImage; null otherwise. */
export function iconFor(app) {
    return kindOf(app)?.icon || null;
}

export const KIND_NAMES = Object.keys(APP_KINDS);

/** The laptop's own scenario data opts it in (a sprite or plain data). */
export function isLaptopDesktop(itemOrSprite) {
    const d = itemOrSprite?.scenarioData || itemOrSprite;
    return !!d && d.laptopDesktop === true;
}

/** The row for an app item, or null when it is not an app or its kind is unknown. */
export function kindOf(app) {
    const kind = app?.laptopApp?.kind;
    return (typeof kind === 'string' && Object.prototype.hasOwnProperty.call(APP_KINDS, kind)) ? APP_KINDS[kind] : null;
}

export function isApp(app) {
    return !!kindOf(app);
}

/** Whether something of the app's is up and running now (a copied network and its page). */
export function isRunning(app, w = win()) {
    try { return !!kindOf(app)?.running?.(app, w); } catch (e) { return false; }
}

/** What the app says when it has nothing yet, or null when it can open. */
export function emptyText(app, w = win()) {
    const row = kindOf(app);
    if (!row) return null;
    let text = null;
    try { text = row.empty(app, w); } catch (e) { text = null; }
    if (!text) return null;
    const own = app.laptopApp.emptyText;
    return typeof own === 'string' && own.trim() ? own : text;
}

/**
 * Start the app. ctx: { returnTo } for 'trip' rows, { settled } for rows whose opener answers late.
 * Answers whether it asked something to open.
 */
export function start(app, ctx = {}, w = win()) {
    const row = kindOf(app);
    if (!row) return false;
    try {
        return !!row.start(app, ctx, w);
    } catch (e) {
        console.warn('[laptop-apps] could not open', app?.laptopApp?.kind, e);
        return false;
    }
}

/**
 * Whether an item on the laptop shows now. Only apps carry a condition (showWhen):
 *   { global, value? }  the global is set (truthy, or equal to value)
 *   { item }            an item with this id is held
 *   { itemType }        an item of this type is held
 *   { arrived }         something came in for this badge source (laptop-badges.js)
 *   { hasContent: true } the app has held something (capture-log: a row; cracker: a hash;
 *                       page-builder: a name for its page; blank-card: a blank card held, or
 *                       printing allowed); shown from then on, also after a reload
 * A capture log waiting on hasContent or arrived also shows while a keylogger is fitted.
 */
export function visible(app, w = win()) {
    const when = app?.laptopApp?.showWhen;
    if (!when || typeof when !== 'object') return true;
    if (waitingOnLogger(app, w)) return true;
    return conditionMet(app, when, w);
}

/** Whether a keylogger is fitted somewhere, from what the browser holds. */
export function keyloggerFitted(w = win()) {
    return !!w.laptopBadges?.loggerFitted?.(w) || !!w.takeBack?.keyloggerFitted?.();
}

/**
 * A capture log that is still empty but listed because a keylogger is fitted and will fill it.
 * It is not marked new until it has something.
 */
export function waitingOnLogger(app, w = win()) {
    const when = app?.laptopApp?.showWhen;
    if (app?.laptopApp?.kind !== 'capture-log' || !(when?.hasContent === true || typeof when?.arrived === 'string')) return false;
    return keyloggerFitted(w) && !conditionMet(app, when, w);
}

function conditionMet(app, when, w) {
    if (when.hasContent === true) return !!w.laptopBadges?.hadContent?.(appKey(app), w) || hasContent(app, w);
    if (typeof when.global === 'string') {
        const v = w.gameState?.globalVariables?.[when.global];
        return Object.prototype.hasOwnProperty.call(when, 'value') ? Object.is(v, when.value) : !!v;
    }
    if (typeof when.item === 'string') return heldItems(w).some((it) => it?.scenarioData?.id === when.item);
    if (typeof when.itemType === 'string') return heldItems(w).some((it) => it?.scenarioData?.type === when.itemType);
    if (typeof when.arrived === 'string') {
        try { return !!w.laptopBadges?.hasArrived?.(when.arrived); } catch (e) { return false; }
    }
    return false; // a condition this build does not know: hidden rather than shown early
}

/** What an app is remembered and announced by. */
export function appKey(app) {
    return String(app?.id || app?.laptopApp?.kind || '');
}

/** Whether the app has something in it now, from what the browser already holds. */
export function hasContent(app, w = win()) {
    try { return !!kindOf(app)?.content?.(app, w); } catch (e) { return false; }
}

/** The server's word that a card can be printed (GET writable_cards); only `true` counts. */
export function noteCanPrint(canPrint, w = win(), contents = null) {
    if (canPrint !== true) return;
    w.blankCardsCanPrint = true;
    w.laptopBadges?.noteContent?.(w, contents);
}

/**
 * On opening a laptop: a hidden blank-card app may be due because this player can print, which
 * a page without that history cannot tell. Asks only in a game with writable cards.
 */
export async function askContent(contents, w = win()) {
    if (!w.gameScenario?.captureRecheck) return;
    const waiting = (contents || []).some((it) => it?.laptopApp?.kind === 'blank-card' && !visible(it, w));
    if (!waiting) return;
    try {
        const res = await w.fetch(`/break_escape/games/${w.breakEscapeConfig?.gameId}/writable_cards`);
        if (res.ok) noteCanPrint((await res.json())?.canPrint, w, contents);
    } catch (e) { /* asked again at the next open */ }
}

/** The globals the laptop's apps wait on, so the desktop can listen for each while it is open. */
export function watchedGlobals(contents) {
    const names = new Set();
    for (const it of contents || []) {
        const g = it?.laptopApp?.showWhen?.global;
        if (typeof g === 'string' && g) names.add(g);
    }
    return [...names];
}

/*
 * Which apps each laptop has shown, so an app that appears later is marked new. The first
 * desktop of a laptop seeds the set without a cue; laptop-badges.js may persist it.
 */
const shownByLaptop = new Map();

/** Answers the ids of apps that are new since the last look (empty on the first look). */
export function noteShown(laptopId, appIds, w = win()) {
    const key = String(laptopId || '');
    let seen = shownByLaptop.get(key);
    let fresh = [];
    if (!seen) {
        const stored = w.laptopBadges?.shownApps?.(key);
        seen = new Set(Array.isArray(stored) ? stored : []);
        if (!Array.isArray(stored)) {
            appIds.forEach((id) => seen.add(id));
            shownByLaptop.set(key, seen);
            try { w.laptopBadges?.saveShownApps?.(key, [...seen]); } catch (e) { /* no store */ }
            return [];
        }
        shownByLaptop.set(key, seen);
    }
    fresh = appIds.filter((id) => !seen.has(id));
    fresh.forEach((id) => seen.add(id));
    if (fresh.length) {
        try { w.laptopBadges?.saveShownApps?.(key, [...seen]); } catch (e) { /* no store */ }
    }
    return fresh;
}

export function resetShown() { shownByLaptop.clear(); }

export const laptopApps = { APP_KINDS, KIND_NAMES, isLaptopDesktop, kindOf, isApp, isRunning, emptyText, start, visible, appKey, hasContent, keyloggerFitted, waitingOnLogger, noteCanPrint, askContent, watchedGlobals, noteShown, resetShown, withNotebook, iconFor };

if (typeof window !== 'undefined') window.laptopApps = laptopApps;
