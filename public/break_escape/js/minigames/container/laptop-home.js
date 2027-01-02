/**
 * The laptop's home screen (EH1 laptop plan): over the app icons of a laptopDesktop desktop, a
 * "What's new" strip (at most three cards, newest first, one button each); on each icon a short
 * state line; the Notebook as a paper pad; a bar with the joined network. A card says what arrived and where from, never
 * what to do with it. A state line is left out when the browser does not know it.
 *
 * Names, network names and sources are scenario or player text: textContent only.
 * Reached through window.laptopHome (loaded by minigames/index.js), like laptop-apps.js, so the
 * container minigame imports nothing new.
 */

import { objectIconUrl, onIconError } from './container-item-image.js';
import { wallpaperScale } from '../../utils/pc-monitor.js';
import { resolveAccounts } from '../mail-client/mail-data.js';

const win = () => (typeof window !== 'undefined' ? window : {});
const MAX_CARDS = 3;
const NETWORK_ICON = '/break_escape/assets/icons/wifi.png';
const NOTEPAD_ICON = '/break_escape/assets/icons/notes.png';
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const globalsOf = (w) => w.gameState?.globalVariables || null;

/** The newest foothold's network name, null when none is held, undefined when not known. */
export function joinedNetwork(w = win()) {
    let list;
    try { list = w.networkLinks?.list?.(); } catch (e) { list = undefined; }
    if (!Array.isArray(list)) return undefined;
    if (!list.length) return null;
    return text(list[list.length - 1]?.network?.name) || undefined;
}

/** The captures kept, newest last. */
function captures(w) {
    const map = globalsOf(w)?.se_captures;
    if (!map || typeof map !== 'object' || Array.isArray(map)) return [];
    return Object.values(map).filter((e) => e && typeof e === 'object').sort((a, b) => (a.at || 0) - (b.at || 0));
}

/** One short line per kind, or null. A kind with no row (cracker, Wi-Fi, ...) shows none. */
const networkLine = (app, w) => {
    const name = joinedNetwork(w);
    if (name === undefined) return null;
    return name ? `On ${name}` : 'Not joined';
};

export const STATE_LINES = {
    notebook: (app, w) => {
        const fresh = w.laptopBadges?.count?.('techniques') || 0;
        if (fresh) return `${fresh} new`;
        const held = w.laptopNotebook?.heldTechniques?.(w)?.length || 0;
        return held ? `${held} ${held === 1 ? 'technique' : 'techniques'}` : null;
    },
    networks: (app, w) => {
        const line = networkLine(app, w);
        const nets = w.laptopNetworks;
        const none = line === 'Not joined' && nets?.isEmpty?.(w, nets.panelConfig?.(app, w));
        return none ? 'None in reach' : line;
    },
    'network-view': networkLine,
    'capture-log': (app, w) => {
        const fresh = w.laptopBadges?.count?.(app.laptopApp.badge) || 0;
        if (fresh) return `${fresh} new`;
        const kept = captures(w).length;
        return kept ? `${kept} kept` : null;
    },
    'page-builder': (app, w) => {
        const g = globalsOf(w);
        const page = app.minigameData?.landingPageId;
        if (!g || !page) return null;
        if (g.se_landing_pages?.[page]) return 'Page made';
        return g.se_landing_drafts?.[page] ? 'Draft saved' : 'Not used yet';
    },
    'osint-browser': (app, w) => {
        // With a casebook the se_intel_* globals are clues and hearsay too, not directory entries
        if (w.gameScenario?.social?.deduction) return null;
        const g = globalsOf(w) || {};
        const facts = Object.keys(g).filter((k) => k.startsWith('se_intel_') && g[k] === true).length;
        return facts ? `${facts} ${facts === 1 ? 'fact' : 'facts'}` : null;
    }
};

/** Unread inbox mail in the accounts Mail shows (never a locked or not yet created one). */
export function unreadMail(app, w = win()) {
    const cfg = w.gameScenario?.social?.mailClient;
    if (app?.laptopApp?.kind !== 'mail' || !cfg) return 0;
    const accounts = resolveAccounts(cfg, app.minigameData?.accountIds, w.gameState?.globalVariables || {});
    const boxes = new Set(accounts.map((a) => a.mailbox));
    return [...boxes].flatMap((id) => w.mailState?.mailboxes?.[id]?.messages || [])
        .filter((m) => m.folder !== 'sent' && m.read !== true).length;
}

export function stateLine(app, w = win()) {
    const kind = app?.laptopApp?.kind;
    if (typeof kind !== 'string' || !Object.prototype.hasOwnProperty.call(STATE_LINES, kind)) return null;
    try { return STATE_LINES[kind](app, w); } catch (e) { return null; }
}

/** Where a source's newest thing came from, from what the browser holds. */
function sourceLine(source, n, w) {
    if (source === 'captures') {
        const last = captures(w).pop();
        const from = text(last?.note) || text(last?.roleLabel);
        if (from) return from;
    }
    if (source === 'techniques') {
        // The newest thing was a question, not a card: the card's name would mislead
        const asked = w.laptopBadges?.newsFor?.('question');
        if (asked && asked.seq > (w.laptopBadges?.arrivedAt?.(source) || 0)) return 'A new question.';
    }
    return `${n} new since you last looked.`;
}

/** The app a joined network is seen in: the network view, else the Wi-Fi panel. */
const NETWORK_KINDS = ['networks', 'network-view', 'wifi-panel'];
const networkApp = (list) => list.find((a) => a.laptopApp.kind === 'networks')
    || list.find((a) => a.laptopApp.kind === 'network-view')
    || list.find((a) => a.laptopApp.kind === 'wifi-panel');

const techniqueName = (card) => String(card.name || 'Technique').replace(/^Technique:\s*/i, '');

/** The techniques not yet looked at, newest first. */
function freshTechniques(w) {
    const unread = new Set(w.laptopBadges?.unread?.(w) || []);
    if (!unread.size) return [];
    return (w.inventory?.items || []).map((it) => it?.scenarioData)
        .filter((d) => d?.type === 'technique_card' && unread.has(d.id)).reverse();
}

/** The strip's cards, newest first, at most three: one per app, and one per new technique. */
export function cards(appItems, w = win()) {
    const badges = w.laptopBadges;
    const list = (appItems || []).filter((a) => a?.laptopApp);
    if (!badges) return [];
    const byApp = new Map();
    const add = (app, card) => {
        const held = byApp.get(app.id);
        if (!held || card.seq > held.seq) byApp.set(app.id, { app, name: String(app.name || ''), ...card });
    };
    const sourced = new Set();
    const techniques = [];
    for (const app of list) {
        const fresh = badges.newsFor?.(`app:${app.id}`);
        if (fresh) add(app, { type: 'app', seq: fresh.seq, kicker: 'NEW APP', line: 'Now on this laptop.' });
        const source = app.laptopApp.badge;
        const n = source && !sourced.has(source) ? (badges.count?.(source) || 0) : 0;
        if (n > 0) {
            sourced.add(source);
            const fresh = source === 'techniques' ? freshTechniques(w) : [];
            const seq = badges.arrivedAt?.(source) || 0;
            for (const card of fresh) {
                techniques.push({ app, type: 'technique', key: String(card.id), seq, kicker: 'NOTEBOOK +1', name: techniqueName(card), item: card, line: 'In your notebook now.' });
            }
            // A question to work out is its own thing, beside any new technique
            const asked = fresh.length ? badges.newsFor?.('question') : null;
            if (asked) techniques.push({ app, type: 'technique', key: 'question', seq: asked.seq, kicker: 'NOTEBOOK', name: String(app.name || ''), line: 'A new question.' });
            // An app that has only just appeared keeps saying so, with what is waiting in it
            const appeared = badges.newsFor?.(`app:${app.id}`);
            if (!fresh.length) add(app, { type: appeared ? 'app' : 'count', seq, kicker: appeared ? 'NEW APP' : `${n} NEW`, line: sourceLine(source, n, w) });
        }
    }
    const out = [...byApp.values(), ...techniques];
    const join = badges.newsFor?.('join');
    const app = join && networkApp(list);
    // The network card stands beside the app's own card: it is a different thing that arrived
    if (app) out.push({ app, type: 'join', seq: join.seq, kicker: 'JOINED', name: String(join.name || ''), line: 'This laptop is on it now.' });
    out.sort((a, b) => b.seq - a.seq);
    const shown = out.slice(0, MAX_CARDS);
    // A run of new techniques must not hide that an app has just appeared
    const appeared = out.find((c) => c.type === 'app');
    if (appeared && !shown.some((c) => c.type === 'app')) shown[MAX_CARDS - 1] = appeared;
    return shown;
}

const FIRST_LINE_READ = 'first-line-read';

/** The scenario's one line for this player's role (laptopFirstLine), until an app is first opened. */
export function firstLine(w = win()) {
    const cfg = w.gameScenario?.laptopFirstLine;
    if (!cfg?.lines || w.laptopBadges?.newsFor?.(FIRST_LINE_READ)) return null;
    const value = globalsOf(w)?.[cfg.global];
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(cfg.lines, value) ? text(cfg.lines[value]) : null;
}

/** An app was opened (icon or card button): its cards go. */
export function opened(app, w = win()) {
    if (!app?.laptopApp) return;
    if (firstLine(w)) w.laptopBadges?.addNews?.(FIRST_LINE_READ);
    w.laptopBadges?.dropNews?.(`app:${app.id}`);
    if (NETWORK_KINDS.includes(app.laptopApp.kind)) w.laptopBadges?.dropNews?.('join');
    if (app.laptopApp.badge) w.laptopBadges?.clear?.(app.laptopApp.badge);
}

function el(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content != null) node.textContent = content;
    return node;
}

function iconsByApp(grid, shown) {
    const icons = Array.from(grid.children).filter((c) => c.classList.contains('desktop-icon'));
    return new Map(shown.map((item, i) => [item, icons[i]]));
}

function decorateIcons(icons, w) {
    for (const [item, icon] of icons) {
        if (!icon || !item?.laptopApp) continue;
        const label = [icon.getAttribute('aria-label')];
        if (w.laptopBadges?.newsFor?.(`app:${item.id}`)) {
            icon.classList.add('laptop-app-new');
            icon.appendChild(el('span', 'laptop-app-newtag', 'NEW'));
            label.push('new app');
        }
        if (w.laptopApps?.isRunning?.(item, w)) {
            icon.classList.add('laptop-app-running');
            const up = el('div', 'laptop-app-state laptop-app-running-line');
            const mark = el('span', 'laptop-app-running-mark');
            mark.setAttribute('aria-hidden', 'true');
            up.appendChild(mark);
            up.appendChild(el('span', '', 'Running'));
            icon.appendChild(up);
            label.push('Running');
        }
        const line = stateLine(item, w);
        if (line) {
            // A short screen keeps the lines that say what to do next: a saved draft, no network here
            const keep = line === 'Draft saved' || line === 'None in reach' ? ' laptop-app-state-keep' : '';
            icon.appendChild(el('div', `laptop-app-state${keep}`, line));
            label.push(line);
        } else if (appLine(item)) {
            // Nothing new to say: what the app is for, so a name like "Catches" explains itself
            icon.appendChild(el('div', 'laptop-app-does', appLine(item)));
            label.push(appLine(item));
        }
        icon.setAttribute('aria-label', label.join(', '));
    }
}

function buildStrip(scene, list, icons) {
    const strip = el('div', 'laptop-news');
    const head = el('div', 'laptop-news-head');
    head.appendChild(el('span', 'laptop-news-title', "What's new"));
    head.appendChild(el('span', 'laptop-news-count', `${list.length} since you last looked`));
    strip.appendChild(head);
    const row = el('div', 'laptop-news-cards');
    strip.appendChild(row);
    list.forEach((card, i) => {
        const box = el('div', `laptop-card laptop-card-${card.type}${i === 0 ? ' laptop-card-lead' : ''}`);
        const art = el('img', 'laptop-card-art');
        art.alt = '';
        const book = card.app.laptopApp.kind === 'notebook';
        if (book) art.classList.add('laptop-card-notepad');
        if (card.item) onIconError(art, card.item);
        // Small pictures (an item's, the 11x8 Wi-Fi mark) are drawn whole times their own size
        if (card.item || card.type === 'join') fitCardArt(art);
        art.src = card.item ? objectIconUrl(card.item) : card.type === 'join' ? NETWORK_ICON : book ? NOTEPAD_ICON : (icons.get(card.app)?.querySelector('img')?.src || '');
        box.appendChild(art);
        const body = el('div', 'laptop-card-text');
        body.appendChild(el('span', 'laptop-card-kicker', card.kicker));
        body.appendChild(el('span', 'laptop-card-name', card.name));
        body.appendChild(el('span', 'laptop-card-line', card.line));
        const button = el('button', 'laptop-card-open', 'Open');
        button.appendChild(el('span', 'laptop-card-it', ' it'));
        button.setAttribute('aria-label', `Open ${card.app.name}`);
        button.dataset.card = [card.type, card.app.id, card.key].filter(Boolean).join(':');
        opensApp(button, scene, card.app);
        box.appendChild(body);
        box.appendChild(button);
        row.appendChild(box);
    });
    if (list.length > 1) strip.appendChild(buildPager(scene, row));
    else row.firstChild.dataset.current = 'true';
    return strip;
}

/** A button that opens an app, by click or by key. */
function opensApp(button, scene, app) {
    button.type = 'button';
    button.addEventListener('click', () => scene.openLaptopApp(app));
    button.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) scene.openLaptopAppByKey(app, e.key);
    });
}

const PAD_LINES = 4;

// The inside of a card's picture box, on a big screen and on a short one
const CARD_ART = { '': 44, '-short': 32 };

/** An item's picture on a card, at the largest whole-number scale for each box; the CSS picks which. */
function fitCardArt(img) {
    img.addEventListener('load', () => {
        const w = img.naturalWidth, h = img.naturalHeight;
        const size = Math.max(w, h);
        if (!(size > 0) || size > CARD_ART['-short']) return;
        for (const [screen, box] of Object.entries(CARD_ART)) {
            const k = Math.floor(box / size);
            img.style.setProperty(`--art-w${screen}`, `${w * k}px`);
            img.style.setProperty(`--art-h${screen}`, `${h * k}px`);
        }
        img.classList.add('laptop-card-fit');
    });
}

/** Draw a small picture at the largest whole-number scale that fits its box. */
function wholeScale(img, box) {
    img.addEventListener('load', () => {
        const size = Math.max(img.naturalWidth, img.naturalHeight);
        const k = size > 0 ? Math.floor(box / size) : 0;
        if (!k) return;
        img.style.objectFit = 'fill';
        img.style.width = `${img.naturalWidth * k}px`;
        img.style.height = `${img.naturalHeight * k}px`;
        img.style.flexBasis = `${img.naturalWidth * k}px`;
        img.style.margin = `${(box - img.naturalHeight * k) / 2}px ${(box - img.naturalWidth * k) / 2}px`;
    });
}

/** The Notebook as a paper pad on the desktop: the techniques held, newest first. */
function buildPad(scene, app, w) {
    const pad = el('button', 'laptop-pad');
    opensApp(pad, scene, app);
    pad.appendChild(el('span', 'laptop-pad-tape laptop-pad-tape-top'));
    pad.appendChild(el('span', 'laptop-pad-tape laptop-pad-tape-bottom'));
    pad.appendChild(el('span', 'laptop-pad-title', 'Techniques'));
    const held = [...(w.laptopNotebook?.heldTechniques?.(w) || [])].reverse();
    const unread = new Set(w.laptopBadges?.unread?.(w) || []);
    const shown = held.slice(0, PAD_LINES);
    const said = [];
    let marked = 0;
    for (const { card } of shown) {
        const name = techniqueName(card);
        const isNew = unread.has(card.id);
        const line = el('span', `laptop-pad-line${isNew ? ' laptop-pad-new' : ''}`);
        const img = el('img', 'laptop-pad-art');
        img.alt = '';
        wholeScale(img, 32);
        img.src = objectIconUrl(card);
        onIconError(img, card);
        line.appendChild(img);
        line.appendChild(el('span', 'laptop-pad-name', name));
        if (isNew) { line.appendChild(el('span', 'laptop-pad-newtag', 'NEW')); marked++; }
        pad.appendChild(line);
        said.push(isNew ? `${name} (new)` : name);
    }
    const more = held.length - shown.length;
    if (more) pad.appendChild(el('span', 'laptop-pad-line laptop-pad-more', `and ${more} more`));
    if (!held.length) pad.appendChild(el('span', 'laptop-pad-line laptop-pad-none', 'Nothing in here yet.'));
    pad.appendChild(el('span', 'laptop-pad-tag', 'Notebook'));
    // News that is not a line above (a question to work out) is still counted
    const others = (w.laptopBadges?.count?.(app.laptopApp.badge) || 0) - marked;
    if (others > 0) pad.appendChild(el('span', 'laptop-app-badge laptop-pad-badge', String(others)));
    const parts = [said.join(', ') || 'Nothing in here yet'];
    if (more) parts.push(`and ${more} more`);
    if (others > 0) parts.push(`${others} new`);
    pad.setAttribute('aria-label', `Notebook. Techniques: ${parts.join(', ')}`);
    return pad;
}

/** The icons and, beside them, the pad that stands in for the Notebook's icon. */
function placePad(scene, background, grid, shown, icons, w) {
    let desk = grid.parentElement;
    if (!desk.classList.contains('laptop-desk')) {
        desk = el('div', 'laptop-desk');
        background.insertBefore(desk, grid);
        desk.appendChild(grid);
    }
    desk.querySelector('.laptop-pad')?.remove();
    const app = shown.find((a) => a?.laptopApp?.kind === 'notebook');
    if (!app) return desk;
    const icon = icons.get(app);
    if (icon) icon.hidden = true;
    desk.appendChild(buildPad(scene, app, w));
    return desk;
}

/** A narrow screen shows one card at a time (CSS): < and > step through them. */
function buildPager(scene, row) {
    const pager = el('div', 'laptop-news-pager');
    const place = el('span', 'laptop-news-place');
    place.setAttribute('aria-live', 'polite');
    const n = row.children.length;
    const show = (index) => {
        scene._laptopCard = (index + n) % n;
        Array.from(row.children).forEach((c, i) => { c.dataset.current = String(i === scene._laptopCard); });
        place.textContent = `${scene._laptopCard + 1} of ${n} new`;
    };
    const arrow = (label, name, step) => {
        const b = el('button', 'laptop-news-arrow', label);
        b.type = 'button';
        b.setAttribute('aria-label', name);
        b.addEventListener('click', () => show(scene._laptopCard + step));
        return b;
    };
    pager.appendChild(arrow('<', 'Previous', -1));
    pager.appendChild(place);
    pager.appendChild(arrow('>', 'Next', 1));
    show(Math.min(scene._laptopCard || 0, n - 1));
    return pager;
}

/** The laptop's frame: its picture beside its name, in place of the monitor's webcam. */
export function dressFrame(scene, monitor) {
    const name = monitor?.root?.querySelector('.pc-monitor-name');
    if (!name) return;
    monitor.root.classList.add('pc-monitor-laptop');
    const data = scene.containerItem?.scenarioData || {};
    const img = el('img', 'pc-monitor-laptop-art');
    img.alt = '';
    img.src = objectIconUrl(data);
    onIconError(img, data);
    name.parentElement.insertBefore(img, name);
}

/** `laptopWallpaper` on the laptop: a PNG under assets/, or null. */
export function wallpaperUrl(data) {
    const p = data?.laptopWallpaper;
    if (typeof p !== 'string' || !/^assets\/[A-Za-z0-9_\-/]+\.png$/.test(p) || p.includes('//')) return null;
    return `/break_escape/${p}`;
}

// Darkened so the icons and their labels read over any picture
const SHADE = 'linear-gradient(rgba(8, 16, 20, 0.5), rgba(8, 16, 20, 0.5))';

/** The wallpaper behind the desktop, at a whole-number scale that covers it. */
function wallpaper(scene, background, w) {
    const url = wallpaperUrl(scene.containerItem?.scenarioData);
    if (!url) return;
    background.classList.add('laptop-wallpaper');
    background.style.backgroundImage = `${SHADE}, url("${url}")`;
    const Img = w.Image;
    if (typeof Img !== 'function') return;
    const img = new Img();
    img.onload = () => {
        const k = wallpaperScale(background.clientWidth, background.clientHeight, img.naturalWidth, img.naturalHeight);
        background.style.backgroundSize = `100% 100%, ${img.naturalWidth * k}px ${img.naturalHeight * k}px`;
    };
    img.src = url;
}

const APP_OPEN = 'laptop-app-open';
let appWatch = null;
// The app opened from the laptop (openLaptopApp), the screen it opened on, and whether its X
// was pressed: X closes the laptop, so no screen of the laptop's comes back after it
let openApp = null;
let rootScene = null;
let closingAll = false;
let lapse = null;
// How long after the X the laptop's screens stay shut: past the 100 ms a note or text file waits
// before it reopens the desktop it came from
export const CLOSE_LAPSE_MS = 400;

/** An app is up from the laptop: its screens wear the laptop's frame. Lifts when nothing is left open. */
export function markAppOpen(w = win(), app = null) {
    document.body.classList.add(APP_OPEN);
    openApp = app?.laptopApp ? app : null;
    rootScene = null;
    closingAll = false;
    clearTimeout(lapse);
    clearInterval(appWatch);
    let idle = 0;
    appWatch = setInterval(() => {
        // a few quiet ticks, so the gap between one screen of an app and the next does not count
        idle = w.MinigameFramework?.currentMinigame || w.pendingContainerReturn ? 0 : idle + 1;
        if (idle >= 3) markAppClosed();
    }, 500);
    appWatch.unref?.();
}

export function markAppClosed() {
    clearTimeout(lapse);
    clearInterval(appWatch);
    appWatch = null;
    openApp = null;
    rootScene = null;
    closingAll = false;
    document.body.classList.remove(APP_OPEN);
}

/** True after the X of an app opened from the laptop: the laptop's screens must not reopen. */
export function closingLaptop() {
    return closingAll;
}

/** Whether the app open from the laptop shows networks (a join made there is not news). */
export function seeingNetworks() {
    return !!openApp && NETWORK_KINDS.includes(openApp.laptopApp.kind);
}

// Screens that are never an app's own: a conversation or a reader over it keeps its own frame
const UNFRAMED = new Set(['container', 'person-chat', 'phone-chat', 'person-chat-minigame', 'notes', 'text-file', 'title-screen']);
// Apps whose inner screens come back to the app when closed (the network view from Networks or
// from Catches): their back button names the app. Any other app's inner screen goes to the laptop.
const COMES_BACK = new Set(['networks', 'capture-log']);

/** What each kind of app is for, in a few plain words: the icon's line when nothing is new. */
export const APP_LINES = {
    networks: 'Join Wi-Fi, see machines',
    'network-view': 'Machines on your network',
    'wifi-panel': 'Wi-Fi in reach',
    'capture-log': 'What your devices caught',
    cracker: 'Crack a captured hash',
    'rogue-ap': 'Run a copy of a Wi-Fi network',
    'page-builder': 'Build a look-alike page',
    'osint-browser': 'Look people up',
    mail: 'Read and write emails',
    'blank-card': 'Print an access card',
    notebook: 'Your techniques'
};

export function appLine(app) {
    const kind = app?.laptopApp?.kind;
    return typeof kind === 'string' && Object.prototype.hasOwnProperty.call(APP_LINES, kind) ? APP_LINES[kind] : null;
}

/**
 * A screen has opened (minigame-manager.js): if it is the laptop app's own, it gets the laptop's
 * frame, one bar for every app: "< Laptop" (or "< Networks" on an inner screen), the app's
 * picture and name, and the X, which closes the laptop. The app's own controls are untouched.
 */
export function frameApp(scene, sceneType, w = win()) {
    if (!openApp || !document.body.classList.contains(APP_OPEN)) return;
    const c = scene?.container;
    // An overlay (Page maker, People) sets disableClose only to turn off the framework's X and
    // Escape: it has its own way out, requestClose. Anything else with it is a forced screen
    const overlay = typeof scene?.requestClose === 'function';
    if (!c?.querySelector || (scene.params?.disableClose === true && !overlay) || scene.laptopDesktop || UNFRAMED.has(sceneType)) return;
    const leave = () => (overlay ? scene.requestClose() : scene.closeByPlayer?.());
    if (c.querySelector(':scope > .laptop-frame-bar')) return;
    const app = openApp;
    const kind = app.laptopApp.kind;
    if (!rootScene) rootScene = kind === 'networks' ? 'laptop-networks' : sceneType;
    const inner = sceneType !== rootScene;
    const name = String(app.name || 'App');
    const backTo = inner && COMES_BACK.has(kind) ? name : 'Laptop';
    c.classList.add('laptop-app-framed', inner ? 'laptop-app-inner' : 'laptop-app-root');
    c.dataset.laptopFrame = kind;

    const bar = el('div', 'laptop-frame-bar');
    const back = el('button', 'laptop-frame-back', `< ${backTo}`);
    back.type = 'button';
    back.setAttribute('aria-label', `Back to ${backTo}`);
    back.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); leave(); });
    bar.appendChild(back);
    const src = app.iconImage || w.laptopApps?.iconFor?.(app);
    if (src) {
        const img = el('img', 'laptop-frame-icon');
        img.alt = '';
        wholeScale(img, 32);
        img.src = src;
        bar.appendChild(img);
    }
    bar.appendChild(el('span', 'laptop-frame-name', name));

    // The app's own X moves into the bar (its id and listener kept) and closes the laptop
    // (an overlay redraws its own X, so the bar has one of its own and the CSS hides theirs)
    let x = overlay ? null : c.querySelector('#minigame-close');
    if (!x) {
        x = el('button', 'minigame-close-button', '\u00D7');
        x.type = 'button';
        x.addEventListener('click', (e) => { e.preventDefault(); leave(); });
    }
    x.setAttribute('aria-label', 'Close the laptop');
    x.addEventListener('click', () => {
        closingAll = true;
        // Nothing more wears the frame; a screen the close itself opens is not the app's
        openApp = null;
        clearInterval(appWatch);
        clearTimeout(lapse);
        lapse = setTimeout(markAppClosed, CLOSE_LAPSE_MS);
        lapse.unref?.();
        if (w.pendingContainerReturn?.laptopApp === true) w.pendingContainerReturn = null;
    }, true);
    bar.appendChild(x);
    c.insertBefore(bar, c.firstChild);

    // A console window's own title bar: the app's name is in the frame now, so on the app's first
    // screen its title goes (an inner screen keeps it: it names the network or page shown)
    const titlebar = c.querySelector('.console-titlebar');
    if (titlebar && !inner) {
        const sub = titlebar.querySelector('.console-subtitle');
        if (!sub || sub.hidden || !sub.textContent.trim()) titlebar.hidden = true;
        else titlebar.querySelector('.console-title')?.setAttribute('hidden', '');
    }
}

/** After the desktop draws its icons (`shown`, in icon order). Safe to run again on a redraw. */
export function decorate(scene, shown, w = win()) {
    const root = scene?.gameContainer?.querySelector?.('.container-minigame.desktop-mode');
    const background = root?.querySelector('.desktop-background');
    const grid = background?.querySelector('.desktop-icons');
    if (!grid) return;
    markAppClosed();
    root.classList.add('laptop-home');
    wallpaper(scene, background, w);
    const active = document.activeElement;
    const focused = background.contains(active) ? active?.dataset?.card : null;
    const onPad = background.contains(active) && !!active?.classList?.contains('laptop-pad');
    background.querySelector('.laptop-news')?.remove();
    background.querySelector('.laptop-first-line')?.remove();
    const onChip = !!active?.classList?.contains('laptop-net') && root.contains(active);
    root.querySelector('.laptop-bar')?.remove();

    const icons = iconsByApp(grid, shown);
    decorateIcons(icons, w);
    const desk = placePad(scene, background, grid, shown, icons, w);
    if (onPad) desk.querySelector('.laptop-pad')?.focus?.();

    const list = cards(shown.filter((it) => w.laptopApps?.isApp?.(it)), w);
    if (list.length) {
        background.insertBefore(buildStrip(scene, list, icons), desk);
        if (focused) {
            Array.from(background.querySelectorAll('.laptop-card-open')).find((b) => b.dataset.card === focused)?.focus?.();
        }
    }
    const note = firstLine(w);
    if (note) background.insertBefore(el('div', 'laptop-first-line', note), background.querySelector('.laptop-news') || desk);

    const bar = buildBar(scene, shown.filter((it) => w.laptopApps?.isApp?.(it)), w);
    root.appendChild(bar);
    if (onChip) bar.querySelector('button.laptop-net')?.focus?.();
}

/** The bottom bar: how to open things, the network joined (opens Networks), the game's clock. */
function buildBar(scene, apps, w) {
    const bar = el('div', 'laptop-bar');
    bar.appendChild(el('span', 'laptop-bar-hint', 'Tap an app or the notebook to open it.'));
    const network = joinedNetwork(w);
    if (network !== undefined) {
        const app = networkApp(apps);
        const chip = el(app ? 'button' : 'span', `laptop-net${network ? '' : ' laptop-net-off'}`);
        if (app) opensApp(chip, scene, app);
        const img = el('img');
        img.alt = '';
        img.src = NETWORK_ICON;
        chip.appendChild(img);
        chip.appendChild(el('span', '', network || 'Not joined'));
        bar.appendChild(chip);
    }
    // Only a clock the game already keeps (scenario.gameClock): never a made-up time
    const clock = w.gameClock;
    if (clock?.configured) {
        const time = el('span', 'laptop-clock', clock.formatClock());
        bar.appendChild(time);
        const tick = setInterval(() => {
            if (!time.isConnected) { clearInterval(tick); return; }
            time.textContent = clock.formatClock();
        }, 5000);
        tick.unref?.();
    }
    return bar;
}

export const laptopHome = { unreadMail, dressFrame, STATE_LINES, APP_LINES, stateLine, appLine, joinedNetwork, cards, firstLine, opened, decorate, markAppOpen, markAppClosed, frameApp, closingLaptop, seeingNetworks };

if (typeof window !== 'undefined') window.laptopHome = laptopHome;
