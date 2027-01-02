/**
 * SESSION DESKTOP (hack1 stage 2a)
 * ================================
 * The PC's desktop, as the server already serves it to the friendly desktop (GET /container), put in the
 * session shell's tree as `~/Desktop` (Linux) or `C:\Users\<account>\Desktop` (Windows). Pure: the caller
 * fetches, this only turns the fetched lists into nodes and says what it still needs.
 *
 * `desk` (from the caller) is `{ items, folders, settled }`:
 *  - `items`: the desktop answer's `contents` array, or null while it has not been fetched;
 *  - `folders`: a Map from a folder item's id to `{ items }` (its answer) or `{ refused: true }` (a 403);
 *  - `settled`: true when no more may be fetched for this line (a missing list then counts as `missed`);
 *  - `asks` (optional): `(item) => boolean`, true while the desktop would ask the item's interactionWarning first.
 *    Such an item is never printed or entered here (a file sends the player to the desktop, a folder is shut); with
 *    no `asks`, any item that carries a warning counts as unanswered.
 * Each text item's `text` is what the friendly reader would show (the caller resolves any variants first).
 *
 * A folder not fetched yet has a `children` getter: the first tool that looks inside records a need
 * (`{ kind: 'desktop' }` or `{ kind: 'folder', id }`) on the tracker and sees an empty folder; the shell
 * throws that run away and asks the caller for it. Nothing is fetched by listing a folder's parent,
 * and a locked folder's contents are never asked for or named.
 */
import { cleanText } from './clean-text.js';
import { desktopNames } from '../../container/container-item-image.js';

export const DESKTOP_DIR = 'Desktop';
/** A NAS and a door controller have no screen: the same list is `~/files` there (`fs.screenless`). */
export const FILES_DIR = 'files';
export const deskDirName = (fs) => (fs?.screenless === true ? FILES_DIR : DESKTOP_DIR);
/** Lines kept from one file, and characters from one name. */
export const MAX_FILE_LINES = 2000;
export const MAX_NAME = 120;
/** Folders (the desktop counts as one) one typed line may ask for before the rest are left out. */
export const MAX_FETCHES = 8;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v) => (typeof v === 'string' ? v : '');
const ID_RE = /^[A-Za-z0-9_.:-]{1,128}$/;
/** Characters past those cleanText catches that can make a name or line look like another: bidi marks and zero widths. */
const INVISIBLE = /[\u061C\u200B-\u200F\uFEFF]/g;
/** Characters kept from one line of a file, and from the whole text before it is split. */
export const MAX_LINE = 4000;
const MAX_TEXT = 1000000;
const clean = (v) => cleanText(v).replace(INVISIBLE, '\uFFFD');

/** A fresh tracker for one run: what the tree was asked for and did not have. */
export function deskTracker() {
    return { needs: [], missed: false };
}

/** The id the server knows an item by (the container route's own choice: id, else name), or ''. */
export function itemKey(item) {
    const k = str(item?.id) || str(item?.name);
    return k.length <= 128 ? k : '';
}

/** Whether an item opens as a folder on the desktop (and so as a directory here). */
export function isFolderItem(item) {
    return isObj(item) && item.type === 'folder' && ID_RE.test(itemKey(item));
}

/**
 * Fields whose opening on the desktop does more than show the text, set onRead/onPickup variables, mark the keyring
 * and copy a note to the Notepad (all readInShell does): scenario actions, a login, flag or other lock, a stage gate
 * or minigame data, a join flow, a patch panel, a wearable, a post-it, contents. An item with any of them is `other`:
 * no tool shows its text, the shell sends the player to the desktop, and nothing is credited.
 */
const OPENS_MORE = ['triggerOnInteract', 'onInteract', 'lockType', 'minigameData', 'requiresItem', 'networkJack', 'wifiAp',
    'wifiTwin', 'panelPorts', 'wearable', 'postitNoteVariants', 'contents', 'hasContents', 'laptopDesktop', 'callId'];

/** Whether `cat` may print an item: a text file or readable note with text, open, not for taking, no minigame and nothing more on opening. */
export function isTextItem(item) {
    if (!isObj(item) || item.locked === true || item.textWithheld === true || item.minigameId || item.takeable === true) return false;
    if (OPENS_MORE.some(k => item[k] !== undefined && item[k] !== null && item[k] !== false)) return false;
    const text = item.text;
    if (typeof text !== 'string' || text === '') return false;
    return item.type === 'text_file' || (/^notes\d*$/.test(str(item.type)) && item.readable === true);
}

/** A name a shell can hold: cleaned as every server string is, no separator, never empty, `.` or `..`. */
export function safeName(raw, windows) {
    let name = clean(str(raw)).replace(windows ? /[\\/:*?"<>|]/g : /\//g, '_').trim();
    if (windows) name = name.replace(/[. ]+$/, '');
    if (name.length > MAX_NAME) name = name.slice(0, MAX_NAME);
    if (name === '' || name === '.' || name === '..') name = '_';
    return name;
}

/** `report.txt`, `report (2).txt`, ...: a name no sibling already has (case folded on Windows). */
function distinct(name, taken, windows) {
    const key = (n) => (windows ? n.toLowerCase() : n);
    if (!taken.has(key(name))) { taken.add(key(name)); return name; }
    const dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : '';
    for (let i = 2; ; i++) {
        const next = `${stem} (${i})${ext}`;
        if (!taken.has(key(next))) { taken.add(key(next)); return next; }
    }
}

/** A tab as a terminal shows it: spaces to the next multiple of eight. */
const untab = (line) => (line.includes('\t') ? line.split('\t').reduce((acc, part, i) => (i ? acc + ' '.repeat(8 - (acc.length % 8)) : '') + part, '') : line);

/** A file's lines: cleaned, at most MAX_FILE_LINES of MAX_LINE characters, no trailing empty line from a final newline. */
export function fileLines(text) {
    const raw = String(text).slice(0, MAX_TEXT).replace(/\r\n?/g, '\n').split('\n', MAX_FILE_LINES + 1).slice(0, MAX_FILE_LINES)
        .map(l => clean(untab(l.slice(0, MAX_LINE))).slice(0, MAX_LINE));
    if (raw.length > 1 && raw[raw.length - 1] === '') raw.pop();
    return raw;
}

/**
 * The nodes for one fetched list. `ctx` is `{ windows, owner, folders, settled, tracker, path }`; `path` is the
 * display path of the folder, for nothing but the tracker's record.
 */
function nodesFor(items, ctx) {
    const taken = new Set();
    const nodes = [];
    const list = (Array.isArray(items) ? items.slice(0, 500) : []).filter(isObj);
    // A share's label carries its UNC path, "STATION (\\host\STATION)": the file is named for the share,
    // and "on <machine>" when another name here is the same (as on the graphical desktop)
    const shown = desktopNames(list, ctx.windows ? (n) => n.toLowerCase() : undefined);
    for (const [i, item] of list.entries()) {
        const raw = shown[i];
        const name = distinct(safeName(raw, ctx.windows), taken, ctx.windows);
        const key = itemKey(item);
        if (isFolderItem(item)) nodes.push(folderNode(name, item, ctx));
        else if (isTextItem(item) && !ctx.asks(item)) {
            nodes.push({
                name, dir: false, lines: Object.freeze(fileLines(item.text)), owner: ctx.owner, group: ctx.owner,
                mode: '-rw-r--r--', desk: Object.freeze({ key, read: true })
            });
        } else {
            const asks = ctx.asks(item);
            // `words`: it holds text (shown only on the desktop), so a search names it as not searched
            const words = typeof item.text === 'string' && item.text.trim() !== '';
            nodes.push({ name, dir: false, lines: Object.freeze([]), owner: ctx.owner, group: ctx.owner, mode: '-rw-r--r--', desk: Object.freeze({ key, other: true, ...(asks ? { asks: true } : {}), ...(words ? { words: true } : {}) }) });
        }
    }
    return nodes;
}

/** A lazy folder: its children come from the caller's fetched list, or it records a need when looked into. */
function lazyDir(name, need, list, ctx, extra = {}) {
    const node = { name, dir: true, owner: ctx.owner, group: ctx.owner, mode: 'drwxr-xr-x', lazy: true, ...extra };
    if (Array.isArray(list)) {
        node.children = Object.freeze(nodesFor(list, ctx).map(freezeNode));
        return node;
    }
    Object.defineProperty(node, 'children', {
        enumerable: true,
        get() {
            if (ctx.settled) ctx.tracker.missed = true;
            else if (!ctx.tracker.needs.some(x => x.kind === need.kind && x.id === need.id)) ctx.tracker.needs.push(need);
            return Object.freeze([]);
        }
    });
    return node;
}

function folderNode(name, item, ctx) {
    const id = itemKey(item);
    const got = ctx.folders instanceof Map ? ctx.folders.get(id) : undefined;
    // A folder with a lock (or one the server refused) is never opened or fetched: the shell says Permission denied
    if (item.locked === true || got?.refused === true || ctx.asks(item)) {
        return { name, dir: true, children: Object.freeze([]), owner: 'root', group: 'root', mode: 'drwx------', deny: 'locked', desk: Object.freeze({ key: id, folder: true, locked: true }) };
    }
    return lazyDir(name, { kind: 'folder', id }, Array.isArray(got?.items) ? got.items : null, ctx, { desk: Object.freeze({ key: id, folder: true }) });
}

/** The desk's warning test, made safe: only an item with a warning is asked about; a test that throws, or none, asks. */
function asksFirst(desk) {
    const own = typeof desk.asks === 'function' ? desk.asks : null;
    return (item) => {
        if (!isObj(item.interactionWarning)) return false;
        if (!own) return true;
        try { return own(item) === true; } catch (e) { return true; }
    };
}

function freezeNode(node) {
    if (!node.lazy && Array.isArray(node.children)) Object.freeze(node.children);
    return Object.freeze(node);
}

/**
 * Put the desktop into a mutable tree at `home` (an array of names). `root` is the builder's root node;
 * `fs` is `{ system, account, screenless? }`. Returns the tracker the run should read after it.
 */
export function graftDesktop(root, home, fs, desk, tracker = deskTracker()) {
    if (!isObj(desk)) return tracker;
    const windows = fs.system === 'windows';
    const ctx = {
        windows, owner: fs.user || fs.account || 'user', folders: desk.folders instanceof Map ? desk.folders : new Map(),
        settled: desk.settled === true, tracker, asks: asksFirst(desk)
    };
    let node = root;
    for (const name of home) {
        let next = node.children.find(c => c.name === name);
        if (!next) { next = { name, dir: true, children: [], owner: ctx.owner, group: ctx.owner, mode: 'drwxr-xr-x' }; node.children.push(next); }
        node = next;
    }
    const dir = deskDirName(fs);
    const at = node.children.findIndex(c => (windows ? c.name.toLowerCase() === dir.toLowerCase() : c.name === dir));
    const desktop = lazyDir(dir, { kind: 'desktop', id: '' }, Array.isArray(desk.items) ? desk.items : null, ctx);
    if (at >= 0) node.children[at] = desktop;
    else {
        node.children.push(desktop);
        node.children.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    }
    return tracker;
}
