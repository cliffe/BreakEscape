/**
 * Laptop badges (EH1 laptop plan s3): a count on a laptop app's icon when something new has come
 * in for it, cleared by opening the app, and the sum on the laptop's tray item while it is closed.
 *
 * A source is a short name an app names in laptopApp.badge ('captures', 'techniques', or any name
 * a scenario or system uses). Other systems call window.laptopBadges.raise(source, n).
 * Wired here: a new key in the se_captures global raises 'captures'; a technique card newly held
 * raises 'techniques'. The first look at each seeds what is already there without a badge.
 *
 * Kept in localStorage (be_laptop_badges:<gameId>), so badges, arrivals and the apps already shown
 * survive a reload. Display state only: nothing here is sent to the server or trusted by it.
 * Emits laptop_badges_changed and refreshes the tray on every change.
 */

const win = () => (typeof window !== 'undefined' ? window : {});
const CAPTURES_KEY = 'se_captures';
const TECHNIQUE_TYPE = 'technique_card';

const blank = () => ({ counts: {}, arrived: {}, shown: {}, at: {}, news: {}, had: {}, loggers: {}, seq: 0, seen: { captures: null, techniques: null } });
let state = null;
let stateKey = null;
let listeningOn = null;

function storageKey(w) {
    const id = w.breakEscapeConfig?.gameId;
    return `be_laptop_badges:${id == null ? 'local' : id}`;
}

function load(w = win()) {
    const key = storageKey(w);
    if (state && stateKey === key) return state;
    stateKey = key;
    state = blank();
    try {
        const raw = w.localStorage?.getItem(key);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
            for (const k of ['counts', 'arrived', 'shown', 'at', 'news', 'had', 'loggers']) if (parsed[k] && typeof parsed[k] === 'object') state[k] = parsed[k];
            if (Number.isFinite(parsed.seq)) state.seq = parsed.seq;
            if (Array.isArray(parsed.unread)) state.unread = parsed.unread;
            if (parsed.seen && typeof parsed.seen === 'object') state.seen = { ...state.seen, ...parsed.seen };
        }
    } catch (e) { /* a broken store starts clean */ }
    return state;
}

function save(w = win()) {
    try { w.localStorage?.setItem(storageKey(w), JSON.stringify(state)); } catch (e) { /* storage full or off */ }
}

function changed(w = win()) {
    save(w);
    try { w.eventDispatcher?.emit?.('laptop_badges_changed', { counts: { ...state.counts } }); } catch (e) { /* a listener threw */ }
    try { w.refreshInventoryTray?.(); } catch (e) { /* no tray */ }
}

const TECHNIQUES = 'techniques';
const validSource = (s) => typeof s === 'string' && s.length > 0 && s.length <= 64;

export function raise(source, n = 1, w = win()) {
    if (!validSource(source)) return 0;
    const add = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    if (!add) return count(source, w);
    const s = load(w);
    s.counts[source] = (s.counts[source] || 0) + add;
    s.arrived[source] = true;
    s.at[source] = ++s.seq;
    changed(w);
    return s.counts[source];
}

export function clear(source, w = win()) {
    if (!validSource(source)) return;
    const s = load(w);
    const hadUnread = source === TECHNIQUES && !!s.unread?.length;
    if (hadUnread) delete s.unread;
    if (!s.counts[source]) { if (hadUnread) changed(w); return; }
    delete s.counts[source];
    changed(w);
}

/*
 * Captures the Catches app would still mark New. Its seen marks are saved with the game, so this
 * holds after a reload even where this browser has no record of the badge.
 */
function unseenCaptures(w) {
    const holder = heldItems(w).find((it) => it?.scenarioData?.laptopDesktop === true && it.scenarioData.holds?.captures === true);
    if (!holder) return 0;
    try { return w.captureLog?.unseen?.(holder) || 0; } catch (e) { return 0; }
}

export function count(source, w = win()) {
    if (!validSource(source)) return 0;
    const stored = load(w).counts[source] || 0;
    return source === 'captures' ? Math.max(stored, unseenCaptures(w)) : stored;
}

export function hasArrived(source, w = win()) {
    if (!validSource(source)) return false;
    return load(w).arrived[source] === true || (source === 'captures' && unseenCaptures(w) > 0);
}

/*
 * News for the laptop's "What's new" strip (laptop-home.js) that is not a badge count:
 * 'app:<id>' (an app that appeared) and 'join' (a network just joined). seq orders them with the
 * badge counts (arrivedAt), newest highest.
 */
export function addNews(key, data = {}, w = win()) {
    if (!validSource(key)) return;
    const s = load(w);
    s.news[key] = { ...data, seq: ++s.seq };
    changed(w);
}

export function newsFor(key, w = win()) {
    const s = load(w);
    return Object.prototype.hasOwnProperty.call(s.news, key) ? s.news[key] : null;
}

export function dropNews(key, w = win()) {
    if (!newsFor(key, w)) return;
    delete load(w).news[key];
    changed(w);
}

export function arrivedAt(source, w = win()) {
    return validSource(source) ? (load(w).at[source] || 0) : 0;
}

/** network_joined: the network's name as the client holds it; a repeat join is not news. */
export function noteJoin(data, w = win()) {
    // Joined from the laptop's own Networks screen: the player has seen it happen, so no card
    if (!data || data.already || w.laptopHome?.seeingNetworks?.()) return;
    const name = w.networkLinks?.get?.(data.footholdId)?.network?.name;
    if (typeof name === 'string' && name) addNews('join', { name }, w);
}

/** The app ids a laptop has shown (laptop-apps.js noteShown), or null when never looked at. */
export function shownApps(laptopId, w = win()) {
    const list = load(w).shown[String(laptopId || '')];
    return Array.isArray(list) ? list : null;
}

export function saveShownApps(laptopId, ids, w = win()) {
    load(w).shown[String(laptopId || '')] = (ids || []).filter((x) => typeof x === 'string');
    save(w);
}

// ---- wiring --------------------------------------------------------------------------------

const heldItems = (w) => (Array.isArray(w.inventory?.items) ? w.inventory.items : []);

/** Whether a showWhen { hasContent } app has ever had something in it. */
export function hadContent(appKey, w = win()) {
    return Object.prototype.hasOwnProperty.call(load(w).had, appKey);
}

/**
 * Keyloggers this browser has seen fitted, by what each is fitted to. The server only sends back
 * the ones that can be taken back (take-back.js), so the rest are remembered here.
 */
export function noteLogger(on, fitted, w = win()) {
    if (!on) return;
    const s = load(w);
    if (fitted) s.loggers[on] = true;
    else delete s.loggers[on];
    save(w);
}

export function loggerFitted(w = win()) {
    return Object.keys(load(w).loggers).length > 0;
}

// Contents a laptop was opened with, for a held item that does not carry its own
let openedContents = [];

/**
 * Notice showWhen { hasContent } apps that now hold something: remember each, and make it news
 * once. `contents` is the open laptop's; without it, the held laptops' are looked at.
 */
export function noteContent(w = win(), contents = null) {
    const apps = w.laptopApps;
    if (!apps?.hasContent) return [];
    if (contents) openedContents = contents;
    const held = heldItems(w).map((it) => it?.scenarioData).filter((d) => d?.laptopDesktop === true)
        .flatMap((d) => (Array.isArray(d.contents) ? d.contents : []));
    const fresh = [];
    for (const app of [...held, ...openedContents]) {
        if (app?.laptopApp?.showWhen?.hasContent !== true) continue;
        const key = apps.appKey(app);
        if (!key || hadContent(key, w) || !apps.hasContent(app, w)) continue;
        load(w).had[key] = true;
        addNews(`app:${key}`, { content: true, badge: app.laptopApp.badge || null }, w);
        fresh.push(key);
    }
    if (fresh.length) {
        try { w.soundManager?.play?.('ui_notification_1', { volume: 0.15 }); } catch (e) { /* no sound */ }
    }
    return fresh;
}

/** New se_captures keys since the last look: raise 'captures' by how many. */
export function noteCaptures(w = win()) {
    const map = w.gameState?.globalVariables?.[CAPTURES_KEY];
    const keys = map && typeof map === 'object' && !Array.isArray(map) ? Object.keys(map) : [];
    const s = load(w);
    const before = Array.isArray(s.seen.captures) ? new Set(s.seen.captures) : null;
    s.seen.captures = keys;
    if (!before) { save(w); return 0; }
    const fresh = keys.filter((k) => !before.has(k)).length;
    if (fresh) raise('captures', fresh, w); else save(w);
    return fresh;
}

/** The ids of technique cards not yet looked at (the Notebook, or its pad on the desktop). */
export function unread(w = win()) {
    return [...(load(w).unread || [])];
}

/** Technique cards newly held since the last look: raise 'techniques' by how many. */
export function noteTechniques(w = win()) {
    const ids = heldItems(w).map((it) => it?.scenarioData).filter((d) => d?.type === TECHNIQUE_TYPE && d.id).map((d) => d.id);
    const s = load(w);
    const before = Array.isArray(s.seen.techniques) ? new Set(s.seen.techniques) : null;
    s.seen.techniques = [...new Set([...(s.seen.techniques || []), ...ids])];
    if (!before) { save(w); return 0; }
    const fresh = ids.filter((id) => !before.has(id));
    if (fresh.length) {
        s.unread = [...(s.unread || []), ...fresh];
        raise(TECHNIQUES, fresh.length, w);
    } else save(w);
    return fresh.length;
}

/**
 * Questions to work out (the Notebook): ask again, and raise 'techniques' once for each not seen
 * before. Only while a laptop desktop is held, and only where the Notebook is loaded.
 */
export async function noteQuestions(w = win()) {
    const ask = w.laptopNotebook?.openQuestions;
    if (!ask || !carryingLaptop(w)) return 0;
    const open = await ask(w);
    if (!Array.isArray(open)) return 0;
    const s = load(w);
    // No list yet: the first look in this browser (a new game, a resumed or older save, another
    // browser). What is open now is badged as before but never toasted; only later openings are.
    const firstLook = !Array.isArray(s.seen.questions);
    const before = new Set(firstLook ? [] : s.seen.questions);
    const fresh = open.map((q) => q.id).filter((id) => !before.has(id));
    if (!fresh.length) {
        if (firstLook) { s.seen.questions = []; save(w); }
        return 0;
    }
    s.seen.questions = [...before, ...fresh];
    raise('techniques', fresh.length, w);
    // After the raise, so its seq is the newer one (laptop-home.js sourceLine)
    addNews('question', {}, w);
    if (!firstLook) toastQuestion(w);
    return fresh.length;
}

const carryingLaptop = (w) => heldItems(w).some((it) => it?.scenarioData?.laptopDesktop === true);

/** The toast when a question to work out first opens (noteQuestions). It never names the question. */
export const QUESTION_TOAST = "There's a new question to work out in your laptop's Notebook.";

/*
 * Said as well as badged: the player is often in another screen (a network view) when it opens.
 * One per look, however many opened. notifications.js holds an info toast behind any open screen or
 * conversation (and shows a repeat held there once); staleIf drops it unseen if the Notebook was
 * opened meanwhile (its seen() drops the 'question' news) or the laptop is no longer carried.
 */
function toastQuestion(w) {
    const staleIf = () => !newsFor('question', w) || !carryingLaptop(w);
    try { w.gameAlert?.(QUESTION_TOAST, 'info', 'Notebook', 4000, { staleIf }); } catch (e) { /* no toasts */ }
}

// Evidence reaches the server a moment after the game shows it (the inventory save)
const QUESTION_DELAY_MS = 1500;
let questionTimer = null;
function askSoon(w) {
    if (questionTimer || !w.laptopNotebook) return;
    questionTimer = setTimeout(() => { questionTimer = null; noteQuestions(w).catch(() => {}); }, QUESTION_DELAY_MS);
}

export function ensureListening(w = win()) {
    const d = w.eventDispatcher;
    if (!d || typeof d.on !== 'function' || listeningOn === d) return false;
    listeningOn = d;
    d.on(`global_variable_changed:${CAPTURES_KEY}`, () => noteCaptures(w));
    d.on('inventory_changed', () => noteTechniques(w));
    // What a question waits on: something picked up, read, or looked at in another screen
    for (const ev of ['inventory_changed', 'note_added', 'minigame_completed', 'minigame_failed']) d.on(ev, () => askSoon(w));
    d.on('network_joined', (data) => noteJoin(data, w));
    // Something an app can hold: a catch, a hash, a fact with a name (registered after noteCaptures)
    for (const ev of [`global_variable_changed:${CAPTURES_KEY}`, 'global_variable_changed:se_intel_*',
        'inventory_changed', 'keyring_changed', 'minigame_completed']) d.on(ev, () => noteContent(w));
    // Seed what is there now (silent on a first look, counted after a reload)
    noteCaptures(w);
    noteTechniques(w);
    noteContent(w);
    askSoon(w);
    return true;
}

/** The tray rule: a laptopDesktop item shows the sum of its apps' badges. */
export function laptopTrayRule(item, list, w = win()) {
    ensureListening(w);
    const d = item?.scenarioData;
    if (!d || d.laptopDesktop !== true) return null;
    const s = load(w);
    let sources;
    if (Array.isArray(d.contents)) {
        const apps = w.laptopApps;
        sources = d.contents.filter((it) => it?.laptopApp?.badge && (!apps?.visible || apps.visible(it, w))).map((it) => it.laptopApp.badge);
        if (w.laptopNotebook) sources.push('techniques'); // the Notebook, on every laptop unauthored
    } else {
        sources = [...Object.keys(s.counts), 'captures']; // contents not on the held item: every badge counts
    }
    // A newly filled app counts one, unless its own badge is already counting what filled it
    const newApps = Object.values(s.news).filter((n) => n?.content && !(n.badge && count(n.badge, w))).length;
    const total = newApps + [...new Set(sources)].reduce((sum, src) => sum + count(src, w), 0);
    return total > 0 ? { badge: total } : null;
}

/** For tests: forget the loaded state and the listener. */
export function resetForTests() {
    state = null; stateKey = null; listeningOn = null;
    clearTimeout(questionTimer); questionTimer = null;
    openedContents = [];
}

export const laptopBadges = { unread, raise, clear, count, hasArrived, shownApps, saveShownApps, addNews, newsFor, dropNews, arrivedAt, noteJoin, noteCaptures, noteTechniques, noteQuestions, hadContent, noteContent, ensureListening, laptopTrayRule };

if (typeof window !== 'undefined') {
    window.laptopBadges = laptopBadges;
    // After the module graph has evaluated, so inventory.js has set window.registerTrayRule
    queueMicrotask(() => {
        try { window.registerTrayRule?.((item, list) => laptopTrayRule(item, list)); } catch (e) { /* no tray */ }
    });
}
