/**
 * STEADY ADDRESSES (HACK1 slice F, SPEC section 9)
 * ================================================
 * The address, DNS-style name, latency and hardware address the console prints for a host row, and
 * the row a typed address or name stands for. A row's own address is printed as written; a host with
 * none gets a made-up one inside its network's range (a private /24 made from the network id when
 * the network has no usable range). Pure: no DOM, storage, clock or random source.
 *
 * Made-up addresses
 * -----------------
 * They only ever end .100 to .199 (MADE_UP_ENDINGS), and scripts/validate_network_ops.rb stops a
 * mission writing an address with those endings. So a host found later with a written address can't
 * take a slot already shown, and no server field is needed for that.
 *
 * What is left: two hosts with no written address can hash to the same slot, and which of them takes
 * the next one depends on which hosts are listed. So every call that builds a book takes an optional
 * `record`: what the CALLER kept from last time (in memory or saved per game; this module stores
 * nothing). `hostAddressBook` returns the new record to keep. With it, no made-up address moves as
 * hosts are discovered. Without it (a lost record), some can: test/js/host-address.test.mjs prints
 * how often.
 *
 * A host listed in two networks has one address in each (`byNetwork[networkId][rowId]`; rows outside
 * any network are under ''). `addresses[rowId]` is the one for its first network in id order, which
 * also gives its DNS name. The order the view lists networks or rows in never matters.
 *
 * Names follow what the player knows (a Hostname learned from a scan replaces the plain name). The
 * record keeps every name a row has had: each still resolves to it and is never given to another.
 */
import { isHostRow } from '../ops-model.js';
import { rangeSize } from './defaults.js';

/** The fixed text this module prints inside names and hardware addresses. */
export const TEMPLATES = Object.freeze(['lan', 'host-', '02:']);

const RECORD_MAX = 1024;
const WORD_MAX = 300;
const LABEL_MAX = 63;
const NAME_MAX = 253;
const SUFFIX_TRIES = 16;
const KEY_MAX = 2048;
const HISTORY_MAX = 16;
const RANGE_TRIES = 4096;
/** The last numbers a made-up address may have: the same as NETWORK_OPS_MADE_UP_ENDINGS in the validator. */
export const MADE_UP_ENDINGS = Object.freeze({ from: 100, to: 199 });
const DROP_WORDS = new Set(['network', 'net', 'lan', 'subnet', 'segment']);

const isObj = (o) => o !== null && typeof o === 'object';
const str = (v) => (typeof v === 'string' && v !== '' ? v : null);
const own = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);

/** A small stable hash of a string (FNV-1a, 32 bit), the same function as realism/advisory.js (not exported there). */
function hash(text) {
    let h = 0x811c9dc5;
    for (const ch of String(text ?? '')) {
        h ^= ch.codePointAt(0);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

// ---------------------------------------------------------------------------------------------
// Addresses and ranges
// ---------------------------------------------------------------------------------------------

/** A dotted IPv4 address as a number, or null. No leading zeros, no spaces inside. */
export function ipv4(text) {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(text ?? '').trim());
    if (!m) return null;
    let n = 0;
    for (const part of m.slice(1)) {
        if (part.length > 1 && part[0] === '0') return null;
        const v = Number(part);
        if (v > 255) return null;
        n = n * 256 + v;
    }
    return n;
}

const dotted = (n) => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');

/** An IPv6 address as written by a mission (lower-cased), or null. Shape check only. */
function ipv6(text) {
    const t = String(text ?? '').trim().toLowerCase();
    if (t.length > 45 || !/^[0-9a-f:.]+$/.test(t) || !t.includes(':')) return null;
    const doubles = t.split('::').length - 1;
    if (doubles > 1) return null;
    const groups = t.split(':').filter(g => g !== '');
    if (groups.some(g => !/^[0-9a-f]{1,4}$/.test(g) && ipv4(g) === null)) return null;
    if (doubles === 0 && groups.length !== 8 && !(groups.length === 7 && ipv4(groups[6]) !== null)) return null;
    return groups.length <= 8 ? t : null;
}

/** A row's own address as printed (IPv4 or IPv6), or null when it has none or it is not an address. */
function ownAddress(row) {
    const a = row?.address;
    if (typeof a !== 'string') return null;
    const n = ipv4(a);
    if (n !== null) return dotted(n);
    return ipv6(a);
}

/**
 * `{ base, size }` for a CIDR range (with `tiny` set for a /31 or /32: no room for a made-up host), or
 * null when it is malformed or wider than /8. A base with host bits set is masked down (`10.0.0.5/24` is `10.0.0.0/24`).
 */
function parseRange(text) {
    const m = /^\s*([\d.]+)\/(\d{1,2})\s*$/.exec(String(text ?? ''));
    if (!m) return null;
    const ip = ipv4(m[1]);
    const prefix = Number(m[2]);
    const size = rangeSize(`/${prefix}`);
    if (ip === null || prefix < 8 || size === 0) return null;
    return { base: ip - (ip % size), size, tiny: prefix > 30 };
}

/**
 * The private /24 a network with no usable range is given: 10.16.0.0 to 10.239.255.0, from the network id.
 * One that overlaps a listed range is passed over for the next seeded one. A listed range covering all of
 * those (10.0.0.0/8) leaves the first.
 */
function privateRange(netId, listed) {
    let first = null;
    for (let i = 0; i < RANGE_TRIES; i++) {
        const h = hash(i ? `range|${netId}|${i}` : `range|${netId}`);
        const range = { base: ipv4(`10.${16 + (h % 224)}.${Math.floor(h / 224) % 256}.0`), size: 256 };
        first ??= range;
        if (!listed.some(r => r.base < range.base + range.size && range.base < r.base + r.size)) return range;
    }
    return first;
}

// ---------------------------------------------------------------------------------------------
// What the view lists
// ---------------------------------------------------------------------------------------------

const plainRows = (rows) => (Array.isArray(rows) ? rows : []).filter(r => isObj(r) && typeof r.id === 'string' && r.id !== '');

/** A row that gets an address and a name: a PC, a device or a printer. Shares and accounts do not. */
const addressable = (row) => isHostRow(row) || row?.kind === 'printer';

/** Networks and their rows, as terminal-grammar.js collectView lists them: [{ id, name, rangeText, gateway, rows }]. */
function listNetworks(view) {
    const v = isObj(view) ? view : {};
    const ownNet = isObj(v.network) ? v.network : null;
    const ownId = str(ownNet?.id);
    const nets = (Array.isArray(v.networks) ? v.networks : []).filter(b => isObj(b) && str(b.id)).map(b => ({
        id: b.id, name: str(b.name) ?? str(b.label), rangeText: str(b.range) ?? str(b.cli?.range), gateway: str(b.gateway) ?? str(b.cli?.gateway),
        rows: plainRows(b.hosts)
    }));
    let ownEntry = ownId ? nets.find(n => n.id === ownId) : null;
    if (ownId && !ownEntry) {
        ownEntry = { id: ownId, name: str(ownNet.name) ?? str(ownNet.label), rangeText: str(ownNet.range) ?? str(ownNet.cli?.range),
            gateway: str(ownNet.gateway) ?? str(ownNet.cli?.gateway), rows: [] };
        nets.push(ownEntry);
    }
    const loose = { id: null, name: null, rangeText: null, gateway: null, rows: [] };
    for (const row of plainRows(v.hosts)) (ownEntry ?? loose).rows.push(row);
    if (loose.rows.length) nets.push(loose);
    return { nets, ownEntry };
}

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The networks in id order, each id once, each row once per network: [{ id, name, rangeText, gateway, rows }]
 * where `rows` is a Map of row id to `{ row, written }` in row id order.
 */
function mergeNetworks(nets) {
    const byId = new Map();
    for (const net of nets) {
        const id = net.id ?? '';
        const m = byId.get(id) ?? { id, name: null, rangeText: null, gateway: null, rows: new Map() };
        byId.set(id, m);
        m.name ??= net.name;
        m.rangeText ??= net.rangeText;
        m.gateway ??= net.gateway;
        for (const row of net.rows) {
            const e = m.rows.get(row.id) ?? { row, written: null };
            e.written ??= ownAddress(row);
            m.rows.set(row.id, e);
        }
    }
    const out = [...byId.values()].sort((a, b) => byText(a.id, b.id));
    for (const m of out) m.rows = new Map([...m.rows].sort((a, b) => byText(a[0], b[0])));
    return out;
}

/** Every listed row once, from its first network in id order: Map of row id to { row, net }. */
function firstListings(merged) {
    const out = new Map();
    for (const net of merged) for (const [id, e] of net.rows) if (!out.has(id)) out.set(id, { row: e.row, net });
    return out;
}

// ---------------------------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------------------------

/** Text as DNS label characters: lower case, accents dropped, every other run of characters one hyphen. */
function labelOf(text, max = LABEL_MAX) {
    const t = String(text ?? '').slice(0, 1000).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return t.slice(0, max).replace(/-+$/, '');
}

/** The domain a network's hosts sit in: `lab.lan` from "Lab network", `lan` when its name or label gives nothing. Never its id. */
function domainOf(net) {
    const words = labelOf(net?.name, 1000).split('-').filter(w => w && !DROP_WORDS.has(w));
    const label = labelOf(words.join('-'));
    return label ? `${label}.lan` : 'lan';
}

/** The first label of a host's name: from its Hostname, else its name, else `host-` and a number seeded from its id. Never the id itself. */
function baseLabel(row) {
    for (const source of [row.host, row.name]) {
        const label = labelOf(source);
        if (label) return label;
    }
    return `host-${(hash(`name|${row.id}`) % 0x10000).toString(16).padStart(4, '0')}`;
}

const NAME_RE = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

/** The names a host may carry: its plain name, then its suffixed ones in try order. */
const nameChoices = (w, id) => [`${w.label}.${w.domain}`.slice(0, NAME_MAX), ...Array.from({ length: SUFFIX_TRIES }, (_, i) => suffixed(w.label, w.domain, id, i))];

/** The name with a seeded suffix for the i-th try after a clash: `lab-01-3f2a.lab.lan`. */
function suffixed(label, domain, id, i) {
    const tag = (hash(`name|${id}|${i}`) % 0x10000).toString(16).padStart(4, '0');
    const head = label.slice(0, LABEL_MAX - 5).replace(/-+$/, '');
    return `${head}-${tag}.${domain}`.slice(0, NAME_MAX);
}

// ---------------------------------------------------------------------------------------------
// The book
// ---------------------------------------------------------------------------------------------

/** A record's address key: the network id and row id together, which no id can forge. */
const listingKey = (netId, rowId) => JSON.stringify([netId, rowId]);

function parseKey(key) {
    if (key.length > KEY_MAX) return null;
    try {
        const p = JSON.parse(key);
        return Array.isArray(p) && p.length === 2 && p.every(x => typeof x === 'string') && JSON.stringify(p) === key ? p : null;
    } catch {
        return null;
    }
}

const recordedName = (n) => typeof n === 'string' && n.length <= NAME_MAX && NAME_RE.test(n) && (n === 'lan' || n.endsWith('.lan'));

/** The record a caller passed, kept to well-formed entries; no more than RECORD_MAX keys of each part are read. */
function readRecord(record) {
    const pick = (o, read) => {
        const out = [];
        if (!isObj(o)) return out;
        const keys = [];
        for (const k in o) {
            if (keys.length >= RECORD_MAX) break;
            if (own(o, k)) keys.push(k);
        }
        for (const k of keys.sort()) {
            const v = read(k, o[k]);
            if (v !== null) out.push(v);
        }
        return out;
    };
    return {
        addresses: pick(record?.addresses, (k, v) => {
            const parts = parseKey(k);
            return parts && typeof v === 'string' && v.length <= NAME_MAX ? [parts[0], parts[1], v] : null;
        }),
        names: pick(record?.names, (k, v) => {
            const list = Array.isArray(v) ? v.slice(-HISTORY_MAX).filter(recordedName) : [];
            return list.length ? [k, list] : null;
        }),
        player: typeof record?.player === 'string' ? record.player : null
    };
}

/** The pool a network places hosts in: { base, size, gateway }, or null for a /31 or /32. */
function poolOf(net, listedRanges) {
    const parsed = parseRange(net.rangeText);
    if (parsed?.tiny) return null;
    const range = parsed ?? privateRange(net.id, listedRanges);
    const gw = ipv4(net.gateway);
    const gateway = gw !== null && gw > range.base && gw < range.base + range.size - 1 ? gw : range.base + 1;
    return { base: range.base, size: range.size, gateway };
}

const ENDINGS = MADE_UP_ENDINGS.to - MADE_UP_ENDINGS.from + 1;
const madeUpEnding = (n) => n % 256 >= MADE_UP_ENDINGS.from && n % 256 <= MADE_UP_ENDINGS.to;
/** How many numbers below `n` have a made-up ending. */
const endingsBelow = (n) => Math.floor(n / 256) * ENDINGS + Math.min(ENDINGS, Math.max(0, (n % 256) - MADE_UP_ENDINGS.from));
/** The i-th number (from 0) with a made-up ending. */
const nthEnding = (i) => Math.floor(i / ENDINGS) * 256 + MADE_UP_ENDINGS.from + (i % ENDINGS);

/** Whether an address may be a made-up one in this pool. */
const inPool = (pool, n) => !!pool && madeUpEnding(n) && n > pool.base && n < pool.base + pool.size - 1 && n !== pool.gateway;

/** The next free made-up address in a pool from a seed, or null when there is none. Nothing is listed in memory. */
function probe(pool, seed, taken) {
    if (!pool) return null;
    const low = endingsBelow(pool.base + 1);
    let count = endingsBelow(pool.base + pool.size - 1) - low;
    // the gateway is left out of the count, so the choice is spread over what can be used
    let skip = Infinity;
    if (inPool({ ...pool, gateway: -1 }, pool.gateway)) {
        skip = endingsBelow(pool.gateway) - low;
        count -= 1;
    }
    if (count <= 0) return null;
    const start = hash(seed) % count;
    const steps = Math.min(count, taken.size + 1);
    for (let i = 0; i < steps; i++) {
        const k = (start + i) % count;
        const n = nthEnding(low + (k < skip ? k : k + 1));
        if (!taken.has(n)) return n;
    }
    return null;
}

/**
 * Every bridge host's address in the network it reaches (a block whose `via.hostId` names a row not listed in that
 * block), given out before any new listing and kept in the record under the same key a listing would have. So a far
 * host found later never gets it, and the address `ip a` printed never moves. A bridge already on record was kept
 * in step 2.
 */
function reserveBridges(v, merged, pools, ownId, keep, taken, take) {
    const pairs = new Set();
    for (const b of (Array.isArray(v.networks) ? v.networks : [])) {
        if (!isObj(b) || !str(b.id) || b.id === ownId || !isObj(b.via) || !str(b.via.hostId)) continue;
        if (b.via.hostId.length > KEY_MAX || b.id.length > KEY_MAX) continue;
        pairs.add(listingKey(b.id, b.via.hostId));
    }
    for (const key of [...pairs].sort(byText)) {
        if (own(keep.addresses, key)) continue;
        const [netId, rowId] = JSON.parse(key);
        const net = merged.find(m => m.id === netId);
        if (!net || net.rows.has(rowId)) continue;
        const n = probe(pools.get(netId), `bridge|${netId}|${rowId}`, taken);
        if (n !== null) keep.addresses[key] = take(n);
    }
}

/** At most this many extra network cards on one machine. */
export const CARDS_MAX = 3;

/**
 * The extra network cards machines show (the `eth1` of `ip a`): network id, then row id, to the address there.
 * Only a network the view draws through a host (a block with `via`) gives one. Its current way in gets a card
 * unless that session is locked; any other host keeps the card it was given (its slot is on record) while its
 * session is held and unlocked and the network is still drawn, whichever host is the way in now. A host with no
 * slot on record never gets one that way, so no card shows a link the map has not drawn. A row listed in the block
 * itself shows its listed address. At most CARDS_MAX per row, in network id order.
 */
function cardsOf(v, merged, ownId, first, byNetwork, keep) {
    const drawn = new Map();
    for (const b of (Array.isArray(v.networks) ? v.networks : [])) {
        if (!isObj(b) || !str(b.id) || b.id === ownId || !isObj(b.via) || !str(b.via.hostId)) continue;
        if (!drawn.has(b.id)) drawn.set(b.id, new Set());
        if (b.via.locked !== true) drawn.get(b.id).add(b.via.hostId);
    }
    const held = (rowId) => {
        const row = first.get(rowId)?.row;
        return isObj(row?.session) && row.session.locked !== true;
    };
    const slots = Object.keys(keep.addresses).map(k => [k, parseKey(k)]).filter(([, p]) => p);
    const counts = new Map();
    const out = Object.create(null);
    for (const netId of [...drawn.keys()].sort(byText)) {
        const net = merged.find(m => m.id === netId);
        if (!net) continue;
        const rows = new Set(drawn.get(netId));
        for (const [, [n, rowId]] of slots) if (n === netId && !net.rows.has(rowId) && held(rowId)) rows.add(rowId);
        const here = Object.create(null);
        for (const rowId of [...rows].sort(byText)) {
            if ((counts.get(rowId) ?? 0) >= CARDS_MAX) continue;
            const address = net.rows.has(rowId) ? byNetwork[netId]?.[rowId] : keep.addresses[listingKey(netId, rowId)];
            if (typeof address !== 'string' || ipv4(address) === null) continue;
            here[rowId] = address;
            counts.set(rowId, (counts.get(rowId) ?? 0) + 1);
        }
        out[netId] = Object.freeze(here);
    }
    return Object.freeze(out);
}

/** The player's address as the view writes it, or null. */
const writtenPlayer = (v) => ownAddress({ address: v.network?.address }) ?? ownAddress({ address: v.address });

function buildBook(v, listedNets, rec) {
    const merged = mergeNetworks(listedNets.nets);
    const ownId = listedNets.ownEntry?.id ?? null;
    const ranges = merged.map(n => parseRange(n.rangeText)).filter(Boolean);
    const pools = new Map(merged.map(n => [n.id, poolOf(n, ranges)]));
    const first = firstListings(merged);
    const taken = new Set();
    const reserve = (n) => { if (n !== null) taken.add(n); };

    // 1. What is fixed: every network and broadcast address, every gateway, every written address
    for (const pool of pools.values()) if (pool) [pool.base, pool.base + pool.size - 1, pool.gateway].forEach(reserve);
    const byNetwork = Object.create(null);
    for (const net of merged) {
        byNetwork[net.id] = Object.create(null);
        for (const [rowId, e] of net.rows) {
            if (e.written === null) continue;
            byNetwork[net.id][rowId] = e.written;
            reserve(ipv4(e.written));
        }
    }
    const ownPool = ownId === null ? null : pools.get(ownId);
    let player = writtenPlayer(v);
    if (player) reserve(ipv4(player));

    // 2. What the record already gave out, if it still fits (a written address always wins)
    const keep = { addresses: Object.create(null), names: Object.create(null), player: null };
    const take = (n) => { taken.add(n); return dotted(n); };
    if (!player && rec.player !== null) {
        const n = ipv4(rec.player);
        if (n !== null && inPool(ownPool, n) && !taken.has(n)) player = keep.player = take(n);
    }
    for (const [netId, rowId, text] of rec.addresses) {
        const n = ipv4(text);
        if (n === null || taken.has(n) || !madeUpEnding(n)) continue;
        if (pools.has(netId) && !inPool(pools.get(netId), n)) continue;
        const e = pools.has(netId) ? merged.find(m => m.id === netId).rows.get(rowId) : undefined;
        if (e && (e.written !== null || !addressable(e.row))) continue;
        // a host not listed now keeps its slot
        keep.addresses[listingKey(netId, rowId)] = take(n);
        if (e) byNetwork[netId][rowId] = dotted(n);
    }

    // 3. New assignments: the player first, then each bridge host's second address, then listings in network and
    // host id order, each from a slot seeded by its own ids
    if (!player && ownPool) {
        const n = probe(ownPool, `player|${str(v.id) ?? ownId}`, taken);
        if (n !== null) player = keep.player = take(n);
    }
    reserveBridges(v, merged, pools, ownId, keep, taken, take);
    for (const net of merged) {
        for (const [rowId, e] of net.rows) {
            if (own(byNetwork[net.id], rowId)) continue;
            const n = addressable(e.row) ? probe(pools.get(net.id), `addr|${listingKey(net.id, rowId)}`, taken) : null;
            byNetwork[net.id][rowId] = n === null ? null : (keep.addresses[listingKey(net.id, rowId)] = take(n));
        }
        Object.freeze(byNetwork[net.id]);
    }
    const addresses = Object.create(null);
    for (const [rowId, e] of first) addresses[rowId] = byNetwork[e.net.id][rowId];
    const bridges = cardsOf(v, merged, ownId, first, byNetwork, keep);

    // 4. Names. Every name on record stays its row's own; a row keeps its current one while it still fits
    const names = Object.create(null);
    const aliases = Object.create(null);
    const owner = new Map();
    const history = new Map();
    for (const [rowId, list] of rec.names) {
        const mine = [];
        for (const name of list) {
            if (owner.has(name)) continue;
            owner.set(name, rowId);
            mine.push(name);
        }
        history.set(rowId, mine);
        keep.names[rowId] = mine;
    }
    const wanted = [...first].filter(([, e]) => addressable(e.row)).sort((a, b) => byText(a[0], b[0]))
        .map(([rowId, e]) => [rowId, nameChoices({ label: baseLabel(e.row), domain: domainOf(e.net) }, rowId)]);
    for (const [rowId, choices] of wanted) {
        const kept = [...(history.get(rowId) ?? [])].reverse().find(n => choices.includes(n));
        if (kept) names[rowId] = kept;
    }
    for (const [rowId, choices] of wanted) {
        const name = names[rowId] ?? choices.find(n => !owner.has(n) && NAME_RE.test(n))
            ?? `host-${rowId.length}-${hash(`name|${rowId}|last`).toString(16)}.lan`;
        owner.set(name, rowId);
        names[rowId] = name;
        keep.names[rowId] = [...(history.get(rowId) ?? []).filter(n => n !== name), name].slice(-HISTORY_MAX);
    }
    for (const [name, rowId] of owner) if (first.has(rowId)) aliases[name] = rowId;

    return Object.freeze({
        addresses: Object.freeze(addresses), byNetwork: Object.freeze(byNetwork), names: Object.freeze(names),
        aliases: Object.freeze(aliases), bridges, ranges: Object.freeze(Object.fromEntries([...pools].filter(([id, p]) => id && p)
            .map(([id, p]) => [id, `${dotted(p.base)}/${32 - Math.round(Math.log2(p.size))}`]))), rows: Object.freeze([...first.values()].map(e => e.row)), player, record: keep
    });
}

/** Everything of a view and record that a book is built from, as one string. */
const signature = (v, nets, rec) => JSON.stringify([
    v.id, v.address, v.network?.address, nets.ownEntry?.id,
    nets.nets.map(n => [n.id, n.name, n.rangeText, n.gateway, n.rows.map(r => [r.id, r.kind, r.address, r.host, r.name, isObj(r.session), r.session?.locked === true])]),
    (Array.isArray(v.networks) ? v.networks : []).map(b => (isObj(b) && isObj(b.via) ? [b.id, b.via.hostId, b.via.locked === true] : null)),
    rec
]);

/** The last book the single-row calls built. */
let last = null;

/** The book a single-row call works from: the one passed in, else the last one if nothing it reads has changed. */
function bookFor(source, record) {
    if (isObj(source) && isObj(source.byNetwork)) return source;
    const v = isObj(source) ? source : {};
    const nets = listNetworks(v);
    const rec = readRecord(record);
    const sig = signature(v, nets, rec);
    if (last && last.view === source && last.record === record && last.sig === sig) return last.book;
    last = { view: source, record, sig, book: buildBook(v, nets, rec) };
    return last.book;
}

/**
 * Everything at once, for a caller that prints many hosts: call it once per render and pass the book on.
 * Returns a frozen `{ addresses, byNetwork, bridges, names, aliases, rows, player, record }`: `byNetwork` maps a network
 * id and then a row id to the address printed there (or null when that range has no room), `addresses` and
 * `names` map a row id to its address and name, `bridges` maps a network id and then a row id to a machine's extra
 * card there (what `ip a` prints as eth1), `aliases` maps every name a listed row has had to its id,
 * `player` is the player's address or null, and `record` is the plain object to keep (JSON-safe).
 */
export function hostAddressBook(view, record = null) {
    const v = isObj(view) ? view : {};
    return buildBook(v, listNetworks(v), readRecord(record));
}

/*
 * The calls below take a view (with an optional record) or a book already built (the record is then
 * ignored). Given a view they keep ONE last book, in a single slot, and reuse it only for the same view
 * and record objects with nothing the book reads changed; a view or record changed in place rebuilds.
 * That check still reads every row, so a caller printing many hosts should build the book and pass it.
 */

/** The address the console prints for a row (in its first network in id order); null for a row that gets none. */
export function addressOf(row, source, record = null) {
    if (!isObj(row)) return null;
    const book = bookFor(source, record);
    if (typeof row.id === 'string' && own(book.addresses, row.id)) return book.addresses[row.id];
    return ownAddress(row);
}

/** The DNS-style name of a host row, `lab-01.lab.lan`: from its Hostname, else its name. '' for a row that gets none. */
export function dnsName(row, source, record = null) {
    if (!isObj(row) || typeof row.id !== 'string') return '';
    return bookFor(source, record).names[row.id] ?? '';
}

/** The player's address on their own network, or null when they have no network. */
export function playerAddress(source, record = null) {
    return bookFor(source, record).player;
}

/**
 * The listed row a typed word names, else null: any of its addresses, a full name it has or had, a
 * name's first label when only one host has it, or an old row id. A word that names two rows is null.
 */
export function resolve(word, source, record = null) {
    const w = String(word ?? '').trim().slice(0, WORD_MAX).toLowerCase().replace(/\.$/, '');
    if (!w) return null;
    const book = bookFor(source, record);
    // from a view, hand back the row objects it holds now
    const rows = source === book ? book.rows : [...firstListings(mergeNetworks(listNetworks(source).nets)).values()].map(e => e.row);
    const only = (hits) => (hits.length === 1 ? hits[0] : null);
    const n = ipv4(w);
    const v6 = n === null ? ipv6(w) : null;
    if (n !== null || v6 !== null) {
        const key = n !== null ? dotted(n) : v6;
        // an extra card's address (the `eth1` that `ip a` printed) names its machine too
        const nets = [...Object.values(book.byNetwork), ...Object.values(isObj(book.bridges) ? book.bridges : {})];
        return only(rows.filter(r => nets.some(net => own(net, r.id) && net[r.id] === key)));
    }
    if (own(book.aliases, w)) return rows.find(r => r.id === book.aliases[w]) ?? null;
    const short = new Set(Object.keys(book.aliases).filter(name => name.split('.')[0] === w).map(name => book.aliases[name]));
    if (short.size) return only(rows.filter(r => short.has(r.id)));
    return only(rows.filter(r => r.id.toLowerCase() === w));
}

/**
 * The address a host has on a second network it bridges to (the `eth1` of `ip a` on that host), for a network
 * the view already lists: the host's own address there when it is listed in it, else a made-up one in that
 * network's range: the one the book reserved for it (kept in the record, so pass the record the caller keeps), else
 * one seeded by both ids and clear of every address printed there. Returns a frozen
 * `{ address, prefix, network, gateway }` (the range's base and its gateway), or null when the view lists no
 * such network or its range has no room.
 */
export function bridgeAddress(networkId, rowId, view, record = null) {
    const id = str(networkId);
    if (!id || typeof rowId !== 'string' || !isObj(view) || isObj(view.byNetwork)) return null;
    const merged = mergeNetworks(listNetworks(view).nets);
    const net = merged.find(n => n.id === id);
    if (!net) return null;
    const pool = poolOf(net, merged.map(n => parseRange(n.rangeText)).filter(Boolean));
    if (!pool) return null;
    const book = bookFor(view, record);
    const there = isObj(book.byNetwork[id]) ? book.byNetwork[id] : {};
    let n = own(there, rowId) ? ipv4(there[rowId]) : null;
    // not listed there: the slot the book reserved for this bridge
    if (n === null && !own(there, rowId)) n = ipv4(book.record?.addresses?.[listingKey(id, rowId)] ?? null);
    if (n === null) {
        const taken = new Set([...Object.values(there), book.player].map(ipv4).filter(x => x !== null));
        n = probe(pool, `bridge|${id}|${rowId}`, taken);
    }
    if (n === null) return null;
    return Object.freeze({ address: dotted(n), prefix: 32 - Math.round(Math.log2(pool.size)), network: dotted(pool.base), gateway: dotted(pool.gateway) });
}

/** The networks a host shows an extra card on (see cardsOf), in id order. */
export function cardNetworks(rowId, view, record = null) {
    if (typeof rowId !== 'string' || !isObj(view)) return [];
    const bridges = bookFor(view, record).bridges ?? {};
    return Object.keys(bridges).filter(netId => own(bridges[netId], rowId)).sort(byText);
}

// ---------------------------------------------------------------------------------------------
// Latency and hardware address, from the host id only
// ---------------------------------------------------------------------------------------------

/** A LAN round trip as nmap prints it, two significant figures: `0.000087s`, `0.00031s`, `0.0012s`. */
export function latencyOf(row) {
    const h = hash(`latency|${row?.id ?? ''}`);
    const digits = String(10 + (h % 90));
    const zeros = [4, 3, 3, 3, 2][Math.floor(h / 90) % 5];
    return `0.${'0'.repeat(zeros)}${digits}s`;
}

/** A locally administered hardware address, `02:` then five seeded bytes, upper case as nmap prints it. */
export function macOf(row) {
    let h = hash(`mac|${row?.id ?? ''}`);
    const bytes = [];
    for (let i = 0; i < 5; i++) {
        if (i === 4) h = hash(`mac2|${row?.id ?? ''}`);
        bytes.push((h % 256).toString(16).padStart(2, '0').toUpperCase());
        h = Math.floor(h / 256);
    }
    return `02:${bytes.join(':')}`;
}
