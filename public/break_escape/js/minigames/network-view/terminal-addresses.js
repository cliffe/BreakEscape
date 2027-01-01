/**
 * CONSOLE ADDRESS BOOK (HACK1 slice D1)
 * =====================================
 * The one address book the Terminal prints addresses from and reads typed targets against
 * (cli-gen/host-address.js builds it), and the record that keeps made-up addresses steady as hosts
 * are found. The record is kept per game: in memory, and in localStorage when the page has it and
 * it works. Bad, full or missing storage only means a record that lasts until the page reloads;
 * it never stops the console.
 *
 * The same record keeps the advisory start day (`advisory.day`, the player's local day the first time
 * the book was built in this game) and the number each finding's advisory id was first shown with
 * (`advisory.numbers`, finding id to five digits), so no id or date changes during a game. The book
 * carries both as `book.advisory` (cli-gen/defaults.js findingCli reads it).
 *
 * It also keeps the session numbers (`sessions`: `{ numbers: rowId to n, next }`), so a session keeps its number
 * for the whole game (sessionNumbers below).
 *
 * Outside a game (no `breakEscapeConfig.gameId`, as in the node tests) there is no record: the book
 * is then a pure function of the view (and of the test clock, when one is set).
 */
import { hostAddressBook, resolve } from './cli-gen/host-address.js';
import { isDay, seedNumber, nextNumber, placeholderNumber, shownNumber } from './realism/advisory.js';
import { todayDay } from './terminal-clock.js';

const KEY_PREFIX = 'breakEscape.consoleAddresses.';
const RECORD_TEXT_MAX = 500000;

const isObj = (o) => o !== null && typeof o === 'object';
const str = (v) => (typeof v === 'string' && v !== '' ? v : null);

/** Game id to `{ record, text }`, the record as last kept. */
const MEMORY = new Map();
/** View object to `{ text, book }`: the book last built for it, while the record has not changed. */
let BOOKS = new WeakMap();

function gameKey() {
    try {
        const id = globalThis.window?.breakEscapeConfig?.gameId;
        return id !== undefined && id !== null && String(id) !== '' ? String(id) : null;
    } catch (e) { return null; }
}

function store() {
    try { return globalThis.window?.localStorage ?? null; } catch (e) { return null; }
}

/**
 * The two records of one game joined (another tab wrote `theirs` since this tab last read): theirs wins where both
 * hold a key, anything only this tab holds is kept, and the next session number is the larger one. Two session ids
 * on one number are put right when the record is read (readSessions): this tab's own come first, so the number this
 * tab announced stays and the other tab's session takes a fresh one.
 */
function mergeRecords(mine, theirs) {
    if (!isObj(mine)) return theirs;
    const part = (name) => ({ ...(isObj(mine[name]) ? mine[name] : {}), ...(isObj(theirs[name]) ? theirs[name] : {}) });
    const out = { ...mine, ...theirs, addresses: part('addresses') };
    const names = part('names');
    if (isObj(mine.names) && isObj(theirs.names)) {
        for (const [k, v] of Object.entries(mine.names)) {
            if (Array.isArray(v) && Array.isArray(theirs.names[k])) names[k] = [...theirs.names[k], ...v.filter(n => !theirs.names[k].includes(n))];
        }
    }
    out.names = names;
    if (isObj(mine.advisory) || isObj(theirs.advisory)) {
        const a = isObj(mine.advisory) ? mine.advisory : {};
        const b = isObj(theirs.advisory) ? theirs.advisory : {};
        out.advisory = { day: b.day ?? a.day ?? null, numbers: { ...(isObj(a.numbers) ? a.numbers : {}), ...(isObj(b.numbers) ? b.numbers : {}) } };
    }
    if (isObj(mine.sessions) || isObj(theirs.sessions)) {
        const a = isObj(mine.sessions) ? mine.sessions : {};
        const b = isObj(theirs.sessions) ? theirs.sessions : {};
        const nexts = [a.next, b.next].filter(sessionNumberOk);
        const theirNumbers = isObj(b.numbers) ? b.numbers : {};
        out.sessions = {
            numbers: { ...Object.fromEntries(Object.entries(isObj(a.numbers) ? a.numbers : {}).filter(([k]) => !Object.hasOwn(theirNumbers, k))), ...theirNumbers },
            next: nexts.length ? Math.max(...nexts) : 1
        };
    }
    return out;
}

function entryFor(game) {
    if (game === null) return { record: null, text: '' };
    if (MEMORY.has(game)) {
        const entry = MEMORY.get(game);
        // Another tab of this game may have written since: read it again and join the two
        let raw = null;
        try { raw = store()?.getItem(KEY_PREFIX + game); } catch (e) { raw = null; }
        if (typeof raw !== 'string' || raw === entry.text || raw.length > RECORD_TEXT_MAX) return entry;
        let theirs = null;
        try { theirs = JSON.parse(raw); } catch (e) { theirs = null; }
        if (!isObj(theirs) || Array.isArray(theirs)) return entry;
        let record;
        try { record = mergeRecords(entry.record, theirs); } catch (e) { return entry; }
        const joined = { record, text: JSON.stringify(record) };
        MEMORY.set(game, joined);
        return joined;
    }
    let record = null;
    try {
        const raw = store()?.getItem(KEY_PREFIX + game);
        if (typeof raw === 'string' && raw.length <= RECORD_TEXT_MAX) {
            const parsed = JSON.parse(raw);
            if (isObj(parsed) && !Array.isArray(parsed)) record = parsed;
        }
    } catch (e) { record = null; }
    const entry = { record, text: record ? JSON.stringify(record) : '' };
    MEMORY.set(game, entry);
    return entry;
}

function keep(game, record) {
    if (game === null || !isObj(record)) return;
    let text;
    try { text = JSON.stringify(record); } catch (e) { return; }
    const entry = entryFor(game);
    if (entry.text === text) return;
    MEMORY.set(game, { record, text });
    if (text.length > RECORD_TEXT_MAX) return;
    try { store()?.setItem(KEY_PREFIX + game, text); } catch (e) { /* full or blocked storage: memory still has it */ }
}

const NUMBERS_MAX = 2000;
const FINDING_ID_MAX = 200;

/** The advisory part of a kept record, kept to well-formed entries: `{ day (or null), numbers }`. */
function readAdvisory(record) {
    const a = isObj(record?.advisory) ? record.advisory : {};
    // No prototype: a finding id such as `constructor` or `__proto__` is a key like any other
    const numbers = Object.create(null);
    if (isObj(a.numbers) && !Array.isArray(a.numbers)) {
        for (const [k, v] of Object.entries(a.numbers).slice(0, NUMBERS_MAX)) {
            if (k && k.length <= FINDING_ID_MAX && typeof v === 'string' && /^\d{5}$/.test(v)) numbers[k] = v;
        }
    }
    return { day: isDay(a.day) ? a.day : null, numbers };
}

/** Every finding of a view (own hosts, then each network block's), once per id. */
function viewFindings(view) {
    const rows = [...(Array.isArray(view?.hosts) ? view.hosts : [])];
    for (const b of Array.isArray(view?.networks) ? view.networks : []) if (isObj(b) && Array.isArray(b.hosts)) rows.push(...b.hosts);
    const seen = new Map();
    for (const r of rows) {
        for (const f of isObj(r) && Array.isArray(r.findings) ? r.findings : []) {
            if (isObj(f) && typeof f.id === 'string' && f.id && f.id.length <= FINDING_ID_MAX && !seen.has(f.id)) seen.set(f.id, f);
        }
    }
    return [...seen.values()];
}

/**
 * The advisory context for a view: the start day (the saved one, else today; null with no clock) and each finding's
 * number. A saved number never changes. A finding new to the record takes its seeded number, or the next one free
 * when that is taken (by a saved number or one a mission wrote); several new at once go in finding-id order, so the
 * result depends only on what has been shown, never on which attack fits.
 */
function advisoryFor(view, saved, extra = []) {
    const day = saved.day ?? todayDay();
    const numbers = Object.assign(Object.create(null), saved.numbers);
    const taken = new Set(Object.values(numbers));
    const fresh = [];
    const listed = viewFindings(view);
    const ids = new Set(listed.map(f => f.id));
    for (const f of extra) if (isObj(f) && typeof f.id === 'string' && f.id && f.id.length <= FINDING_ID_MAX && !ids.has(f.id)) { ids.add(f.id); listed.push(f); }
    for (const f of listed) {
        const written = Array.isArray(f.cli?.advisories) ? f.cli.advisories : null;
        if (written) {
            for (const a of written) {
                const n = placeholderNumber(a) ?? shownNumber(a);
                if (n) taken.add(n);
            }
        } else if (!Object.hasOwn(numbers, f.id)) fresh.push(f.id);
    }
    fresh.sort();
    for (const id of fresh) {
        if (Object.keys(numbers).length >= NUMBERS_MAX) break;
        let n = seedNumber(id);
        for (let i = 0; taken.has(n) && i < 90000; i++) n = nextNumber(n);
        numbers[id] = n;
        taken.add(n);
    }
    return { day: isDay(day) ? day : null, numbers };
}

/**
 * The view with rows an answer brought (a sweep's or a scan's), listed under `networkId`. With no network named (a
 * scan), a row the view already lists is laid over where it is, so it stays on its own network and keeps its name;
 * only a new row joins the own network.
 */
function withRows(view, rows, networkId, network = null) {
    const v = isObj(view) ? view : {};
    const list = (Array.isArray(rows) ? rows : []).filter(r => isObj(r) && typeof r.id === 'string' && r.id !== '');
    if (!list.length) return v;
    if (!str(networkId)) {
        const fresh = new Map(list.map(r => [r.id, r]));
        const seen = new Set();
        const lay = (rows) => (Array.isArray(rows) ? rows : []).map(r => {
            if (!fresh.has(r?.id)) return r;
            seen.add(r.id);
            return { ...r, ...fresh.get(r.id) };
        });
        const hosts = lay(v.hosts);
        const networks = (Array.isArray(v.networks) ? v.networks : []).map(b => (isObj(b) ? { ...b, hosts: lay(b.hosts) } : b));
        const added = list.filter(r => !seen.has(r.id));
        if (seen.size) return { ...v, hosts: [...hosts, ...added], networks };
    }
    const id = str(networkId) ?? str(v.network?.id);
    if (!id) return { ...v, hosts: [...(Array.isArray(v.hosts) ? v.hosts : []), ...list] };
    const net = isObj(network) ? network : {};
    const block = { id, name: str(net.name), range: str(net.range) ?? str(net.cli?.range), gateway: str(net.gateway), hosts: list };
    return { ...v, networks: [...(Array.isArray(v.networks) ? v.networks : []), block] };
}

/**
 * The book for a view (built once per view object while the record stays the same); the new record is kept.
 * `findings`: findings an answer brought that the view does not list yet (a check's), so they get their numbers now.
 */
export function addressBook(view, findings = null) {
    const game = gameKey();
    const entry = entryFor(game);
    const v = isObj(view) ? view : {};
    const extra = Array.isArray(findings) ? findings : [];
    const hit = isObj(view) && !extra.length ? BOOKS.get(view) : null;
    if (hit && hit.text === entry.text && hit.game === game) return hit.book;
    let built;
    try { built = hostAddressBook(v, entry.record); } catch (e) { built = hostAddressBook(v, null); }
    let advisory;
    try { advisory = advisoryFor(v, readAdvisory(entry.record), extra); } catch (e) { advisory = { day: null, numbers: {} }; }
    keep(game, { ...built.record, advisory, ...sessionsPart(entry.record) });
    const book = Object.freeze({ ...built, advisory: Object.freeze({ day: advisory.day, numbers: Object.freeze(advisory.numbers) }) });
    if (isObj(view) && !extra.length) BOOKS.set(view, { text: entryFor(game).text, game, book });
    return book;
}

/** The advisory start day of this game (`YYYY-MM-DD`), saved the first time it is asked for; null with no clock. */
export function startDay() {
    const game = gameKey();
    const entry = entryFor(game);
    const saved = readAdvisory(entry.record);
    if (saved.day) return saved.day;
    const day = todayDay();
    if (!isDay(day)) return null;
    if (game !== null) keep(game, { ...(isObj(entry.record) ? entry.record : {}), advisory: { day, numbers: saved.numbers } });
    return day;
}

/** The book for an answer about to be written: the view plus the rows the answer brought. */
export function answerBook(view, offer, answer) {
    const a = isObj(answer) ? answer : {};
    const netId = offer?.ids?.networkId;
    if (isObj(a.network) && Array.isArray(a.network.hosts)) return addressBook(withRows(view, a.network.hosts, a.network.id ?? netId, a.network));
    if (isObj(a.host)) return addressBook(withRows(view, [{ ...a.host, id: a.host.id ?? offer?.ids?.hostId }], netId));
    return addressBook(view, Array.isArray(a.findings) ? a.findings : null);
}

/**
 * The word the console prints for a host row: its address on the network `networkId` names, else on the
 * player's own network, else its first; then its DNS-style name. Never its row id.
 */
export function hostWord(book, view, rowOrId, networkId = null) {
    const id = typeof rowOrId === 'string' ? rowOrId : rowOrId?.id;
    if (typeof id !== 'string' || !isObj(book)) return '';
    const by = book.byNetwork || {};
    for (const net of [networkId, view?.network?.id]) {
        if (str(net) && typeof by[net]?.[id] === 'string') return by[net][id];
        if (str(net) && net === networkId && typeof book.bridges?.[net]?.[id] === 'string') return book.bridges[net][id];
    }
    return str(book.addresses?.[id]) ?? str(book.names?.[id]) ?? '';
}

/** The network a typed word reaches a host on: the network whose address (or extra card's) for the host it is, else null. */
export function networkOfWord(book, hostId, word) {
    const w = String(word ?? '').trim();
    if (!w || !isObj(book?.byNetwork)) return null;
    for (const [net, rows] of Object.entries(book.byNetwork)) if (isObj(rows) && rows[hostId] === w) return net || null;
    // the address of a machine's extra card (the eth1 its shell shows)
    for (const [net, rows] of Object.entries(isObj(book.bridges) ? book.bridges : {})) if (isObj(rows) && rows[hostId] === w) return net || null;
    return null;
}

/** The row id a typed host word (address, name, short name, old id) stands for in the book, else null. */
export function rowIdOf(book, word) {
    try { return resolve(word, book)?.id ?? null; } catch (e) { return null; }
}

const SESSIONS_MAX = 500;
const SESSION_NUMBER_MAX = 9999;
const sessionNumberOk = (n) => Number.isInteger(n) && n > 0 && n <= SESSION_NUMBER_MAX;

/** The session part of a kept record, kept to well-formed entries: `{ numbers, next }` (next above every number). */
function readSessions(record) {
    const s = isObj(record?.sessions) ? record.sessions : {};
    const numbers = Object.create(null);
    let next = sessionNumberOk(s.next) ? s.next : 1;
    // Two ids on one number (damaged storage, or two tabs): the later one gets a fresh number
    const twice = [];
    if (isObj(s.numbers) && !Array.isArray(s.numbers)) {
        const used = new Set();
        for (const [k, v] of Object.entries(s.numbers).slice(0, SESSIONS_MAX)) {
            if (k && k.length <= FINDING_ID_MAX && sessionNumberOk(v)) {
                if (used.has(v)) { twice.push(k); continue; }
                used.add(v);
                numbers[k] = v;
                if (v >= next) next = Math.min(v + 1, SESSION_NUMBER_MAX);
            }
        }
    }
    for (const k of twice) {
        numbers[k] = next;
        if (next < SESSION_NUMBER_MAX) next += 1;
    }
    return { numbers, next };
}

/** The record's session part as it stands, to carry over when another part is written. */
function sessionsPart(record) {
    return isObj(record?.sessions) ? { sessions: record.sessions } : {};
}

/** Game id to Map(row id to number): numbers told for sessions the view does not list yet, in this tab only. */
const PROBES = new Map();

/**
 * The session number of each row id in `ids` (every session the view shows, live or kept through an outage), as
 * msfconsole numbers them: from 1, in the order first seen, never reused or lowered in a game. A session still listed
 * keeps its number. A saved id is dropped only when `opts.without` (rows the view in hand shows with no session)
 * names it: that session has gone for good, and a new one on that machine later takes the next number. An id the
 * view does not contain at all (another foothold's) keeps its number. `opts.probe`: a row about to hold a session;
 * it is told the number it will get without anything being written, and gets that same number once it is listed.
 * Damaged storage starts the count again; it never stops the console.
 * Outside a game (no record) the numbers are the places in `ids`, the probe after them.
 * Returns a frozen object, row id to number.
 */
export function sessionNumbers(ids, opts = {}) {
    const clean = (id) => typeof id === 'string' && id && id.length <= FINDING_ID_MAX;
    const list = [];
    for (const id of Array.isArray(ids) ? ids : []) {
        if (clean(id) && !list.includes(id)) list.push(id);
        if (list.length >= SESSIONS_MAX) break;
    }
    const probe = clean(opts?.probe) && !list.includes(opts.probe) ? opts.probe : null;
    const without = new Set((Array.isArray(opts?.without) ? opts.without : []).filter(id => clean(id) && !list.includes(id)));
    const game = gameKey();
    if (game === null) {
        const out = Object.fromEntries(list.map((id, i) => [id, i + 1]));
        if (probe !== null) out[probe] = list.length + 1;
        return Object.freeze(out);
    }
    const entry = entryFor(game);
    let saved;
    try { saved = readSessions(entry.record); } catch (e) { saved = { numbers: Object.create(null), next: 1 }; }
    if (!PROBES.has(game)) PROBES.set(game, new Map());
    const told = PROBES.get(game);
    const used = new Set(Object.values(saved.numbers));
    // A number told to a probe that a listed session now holds (another tab, or the record went): it is told again
    for (const [id, n] of [...told]) if (used.has(n) && saved.numbers[id] !== n) told.delete(id);
    // No prototype: a row id such as `__proto__` is a key like any other
    const numbers = Object.create(null);
    for (const [id, n] of Object.entries(saved.numbers)) if (!without.has(id)) numbers[id] = n;
    let next = saved.next;
    const taken = (n) => Object.values(numbers).includes(n) || [...told.values()].includes(n);
    const fresh1 = () => {
        while (next < SESSION_NUMBER_MAX && taken(next)) next += 1;
        const n = Math.min(next, SESSION_NUMBER_MAX);
        if (next < SESSION_NUMBER_MAX) next += 1;
        return n;
    };
    for (const id of list) {
        if (Object.hasOwn(numbers, id)) continue;
        if (told.has(id)) {
            numbers[id] = told.get(id);
            told.delete(id);
            if (numbers[id] >= next) next = Math.min(numbers[id] + 1, SESSION_NUMBER_MAX);
            continue;
        }
        numbers[id] = fresh1();
    }
    const out = Object.create(null);
    for (const id of list) out[id] = numbers[id];
    if (probe !== null) {
        if (Object.hasOwn(numbers, probe)) out[probe] = numbers[probe];
        else {
            if (!told.has(probe)) {
                const keepNext = next;
                told.set(probe, fresh1());
                next = keepNext;
            }
            out[probe] = told.get(probe);
        }
    }
    keep(game, { ...(isObj(entry.record) ? entry.record : {}), sessions: { numbers: { ...numbers }, next } });
    return Object.freeze({ ...out });
}

/** Tests: forget the kept records and books (storage is left alone). */
export function _resetAddressMemory() {
    MEMORY.clear();
    PROBES.clear();
    BOOKS = new WeakMap();
}
