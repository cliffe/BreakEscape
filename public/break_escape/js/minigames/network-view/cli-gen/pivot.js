/**
 * PIVOT: A MACHINE WITH TWO NETWORK CARDS
 * ========================================
 * When the view draws a network "through" a host (the block's `via.hostId` is that host, and the link is
 * not locked), the shell on that host shows a second card on it: `eth1` in `ip a`, `ip route`, `route -n`
 * and `ifconfig`, a second adapter in `ipconfig` and `route print`. Its address comes from host-address.js
 * (`bridgeAddress`), in that network's range. With no such block the card is not there, so nothing is shown
 * that the map doesn't already show.
 *
 * Pure: text in, text out. No page, no saved state, no time and no chance. A line here is a plain string;
 * session-tools.js wraps them as output.
 */
import { bridgeAddress, cardNetworks, hostAddressBook, ipv4, macOf as hostMac } from './host-address.js';

/** Our note, once per console (the renderer drops later copies): what a second card means, naming its networks. */
export const PIVOT_NOTE = "(this machine has more than one network card: it also sits on <networks>, which you can't reach directly)";
const NOTE_HEAD = PIVOT_NOTE.slice(0, PIVOT_NOTE.indexOf('<networks>'));
const NOTE_TAIL = PIVOT_NOTE.slice(PIVOT_NOTE.indexOf('<networks>') + '<networks>'.length);
const NAME_MAX = 40;

/** The note for these cards: each card's network by the name the map shows (clipped), in card order. */
export function pivotNote(cards) {
    const names = [...new Set((Array.isArray(cards) ? cards : []).map(c => c?.name).filter(x => typeof x === 'string' && x))];
    if (!names.length) return null;
    const list = names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    return `${NOTE_HEAD}${list}${NOTE_TAIL}`;
}

/** True for a line of text that is this note, whichever networks it names. */
export const isPivotNote = (text) => typeof text === 'string' && text.startsWith(NOTE_HEAD) && text.endsWith(NOTE_TAIL);

/** The network's name as the map shows it (control characters dropped, clipped), else its range. */
function shownName(view, netId, sub, prefix) {
    const block = (Array.isArray(view.networks) ? view.networks : []).find(b => isObj(b) && b.id === netId);
    // eslint-disable-next-line no-control-regex
    const name = str(block?.name) ? block.name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, NAME_MAX) : '';
    return name || `${sub.network}/${prefix}`;
}

const isObj = (o) => o !== null && typeof o === 'object';
const str = (v) => (typeof v === 'string' && v !== '' ? v : null);
const dotted = (n) => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');
const maskOf = (prefix) => dotted(2 ** 32 - 2 ** (32 - prefix));

/** FNV-1a, 32 bit, as host-address.js uses. */
function hash(text) {
    let h = 0x811c9dc5;
    for (const ch of String(text ?? '')) {
        h ^= ch.codePointAt(0);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

/** The link-local address the kernel makes from a hardware address (modified EUI-64), as RFC 5952 writes it. */
export function linkLocalOf(mac) {
    if (typeof mac !== 'string' || !/^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/i.test(mac)) return '';
    const b = mac.split(':').map(x => parseInt(x, 16));
    const g = [((b[0] ^ 2) << 8) | b[1], (b[2] << 8) | 0xff, 0xfe00 | b[3], (b[4] << 8) | b[5]];
    while (g.length && g[0] === 0) g.shift();
    return `fe80::${g.map(x => x.toString(16)).join(':')}`;
}

/** `{ network, mask, broadcast }` of an IPv4 address and prefix, or null. */
export function subnetOf(address, prefix) {
    const n = ipv4(address);
    if (n === null || !Number.isInteger(prefix) || prefix < 1 || prefix > 32) return null;
    const size = 2 ** (32 - prefix);
    const base = n - (n % size);
    return { network: dotted(base), mask: maskOf(prefix), broadcast: dotted(base + size - 1) };
}

/** A card's steady hardware address, from the host and network ids. */
function cardMac(rowId, netId) {
    const h = hash(`card|${rowId}|${netId}`);
    return `52:54:00:${[16, 8, 0].map(s => ((h >>> s) & 255).toString(16).padStart(2, '0')).join(':')}`;
}

/**
 * The extra cards of a host: one per network the view draws through it (while it is the way in, and after that
 * while its session is held: host-address.js cardsOf), in network id order, each
 * `{ netId, name, iface, address, prefix, network, mask, broadcast, gateway, mac, linkLocal }`, frozen (name: as the map shows it). [] when none.
 * `record`: the address record the caller keeps (host-address.js), so the card shows the address the book reserved.
 */
export function linkCards(row, view, record = null) {
    if (!isObj(row) || typeof row.id !== 'string' || !isObj(view)) return [];
    const cards = [];
    for (const netId of cardNetworks(row.id, view, record)) {
        const a = bridgeAddress(netId, row.id, view, record);
        if (!a) continue;
        const sub = subnetOf(a.address, a.prefix);
        const mac = cardMac(row.id, netId);
        cards.push(Object.freeze({
            netId, name: shownName(view, netId, sub, a.prefix), iface: `eth${cards.length + 1}`, address: a.address, prefix: a.prefix, network: sub.network, mask: sub.mask,
            broadcast: sub.broadcast, gateway: a.gateway, mac, linkLocal: linkLocalOf(mac)
        }));
    }
    return Object.freeze(cards);
}

// ---------------------------------------------------------------------------------------------
// The way in: a session reached through another machine comes from that machine's card
// ---------------------------------------------------------------------------------------------

const rowsIn = (b) => (Array.isArray(b?.hosts) ? b.hosts.filter(h => isObj(h) && typeof h.id === 'string') : []);
const heldRow = (row) => isObj(row?.session) && row.session.locked !== true;

/** Every host row of the view by id (the first listing of each), own network and loose rows included. */
function rowsById(view) {
    const out = new Map();
    for (const h of rowsIn({ hosts: view.hosts })) if (!out.has(h.id)) out.set(h.id, h);
    for (const b of (Array.isArray(view.networks) ? view.networks : [])) for (const h of rowsIn(b)) if (!out.has(h.id)) out.set(h.id, h);
    return out;
}

/** A steady pair of port numbers for the link between two rows: the connecting end's ephemeral port. */
export function linkPort(rowId, hostId) {
    return 49900 + (hash(`link|${rowId}|${hostId}`) % 11100);
}

/**
 * The machine a row's session came through, or null for a direct one (or when the way in is unknown or locked):
 * `{ hostId, netId, address }`, `address` being that machine's card on the row's network, the one its own `ip a`
 * and `ipconfig` print. The session's own route (`route.from`) wins when that machine has a card there; else the
 * network's drawn way in (`via`, unlocked). A row on the player's own network with no such route is direct. Only a
 * card the map already draws (cardNetworks) is named, so no hidden address or network is ever shown.
 */
export function wayIn(row, view, record = null) {
    if (!isObj(row) || !str(row.id) || !isObj(view) || !Array.isArray(view.networks)) return null;
    const ownId = str(view.network?.id);
    const rows = rowsById(view);
    const routeFrom = isObj(row.session?.route) ? str(row.session.route.from) : null;
    const blocks = view.networks.filter(b => isObj(b) && str(b.id) && rowsIn(b).some(h => h.id === row.id))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const card = (hostId, netId) => {
        if (!hostId || hostId === row.id || !rows.has(hostId) || !cardNetworks(hostId, view, record).includes(netId)) return null;
        const a = bridgeAddress(netId, hostId, view, record);
        return a ? Object.freeze({ hostId, netId, address: a.address }) : null;
    };
    if (routeFrom) for (const b of blocks) { const c = card(routeFrom, b.id); if (c) return c; }
    const direct = rowsIn({ hosts: view.hosts }).some(h => h.id === row.id) || blocks.some(b => b.id === ownId);
    if (direct) return null;
    for (const b of blocks) {
        if (!isObj(b.via) || b.via.locked === true) continue;
        const c = card(str(b.via.hostId), b.id);
        if (c) return c;
    }
    return null;
}

/**
 * The held sessions that came through this row (wayIn names it), each `{ rowId, row, netId, card, address }`:
 * the row, the network, this machine's card there and the far row's address there. In row id order. [] when none.
 */
export function sessionsThrough(row, view, record = null) {
    if (!isObj(row) || !str(row.id) || !isObj(view) || !Array.isArray(view.networks)) return [];
    const book = hostAddressBook(view, record);
    const out = [];
    for (const [id, r] of [...rowsById(view)].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
        if (id === row.id || !heldRow(r)) continue;
        const w = wayIn(r, view, record);
        if (!w || w.hostId !== row.id) continue;
        const address = str(book.byNetwork?.[w.netId]?.[id]);
        if (address) out.push(Object.freeze({ rowId: id, row: r, netId: w.netId, card: w.address, address }));
    }
    return Object.freeze(out);
}

/** At most this many remembered neighbours per card, as a quiet machine's cache holds. */
export const ARP_MAX = 12;

/**
 * The neighbours this machine's ARP cache remembers: the rows the map already shows with an address on each
 * network this machine sits on (its own, and each card's), and the player's machine on the player's own network.
 * Each `{ iface, netId, address, mac }`, the mac lower case with colons; eth0's network first, by address. `cards`
 * is linkCards(row, view, record). Nothing the map hides: a row with no printed address there is left out.
 * A full card keeps the machines this one is connected to (its way in, the sessions through it, and the
 * player's machine for a direct session) before any other.
 */
export function arpNeighbours(row, view, record = null, cards = []) {
    if (!isObj(row) || !str(row.id) || !isObj(view)) return [];
    const book = hostAddressBook(view, record);
    const ownId = str(view.network?.id);
    const rows = rowsById(view);
    const onOwn = rowsIn({ hosts: view.hosts }).some(h => h.id === row.id);
    const listed = (Array.isArray(view.networks) ? view.networks : []).filter(b => isObj(b) && str(b.id) && rowsIn(b).some(h => h.id === row.id)).map(b => b.id);
    const eth0 = [...new Set([...(onOwn && ownId ? [ownId] : []), ...listed])].sort()[0] ?? null;
    const nets = [...(eth0 ? [['eth0', eth0]] : []), ...(Array.isArray(cards) ? cards : []).filter(c => c.netId !== eth0).map(c => [c.iface, c.netId])];
    const out = [];
    const way = wayIn(row, view, record);
    const through = sessionsThrough(row, view, record);
    for (const [iface, netId] of nets) {
        const peers = new Set(through.filter(t => t.netId === netId).map(t => t.address));
        if (way?.netId === netId) peers.add(way.address);
        if (!way && netId === ownId && str(book.player)) peers.add(book.player);
        const there = [];
        for (const [id, address] of Object.entries(book.byNetwork?.[netId] ?? {})) {
            if (id === row.id || !str(address) || ipv4(address) === null) continue;
            there.push({ iface, netId, address, mac: hostMac(rows.get(id) ?? { id }).toLowerCase() });
        }
        // another machine's card there (the way in the map draws): the address its own ipconfig prints
        for (const [id, r] of rows) {
            if (id === row.id || there.some(x => x.address && book.byNetwork?.[netId]?.[id] === x.address)) continue;
            if (!cardNetworks(id, view, record).includes(netId)) continue;
            const a = bridgeAddress(netId, id, view, record);
            if (a && !there.some(x => x.address === a.address)) there.push({ iface, netId, address: a.address, mac: cardMac(r.id, netId) });
        }
        if (netId === ownId && str(book.player) && ipv4(book.player) !== null) {
            const h = hash(`player|${book.player}`);
            there.push({ iface, netId, address: book.player, mac: `52:54:00:${[16, 8, 0].map(x => ((h >>> x) & 255).toString(16).padStart(2, '0')).join(':')}` });
        }
        // peers first, then fill to the limit; what is kept is listed by address
        const kept = [...there.filter(x => peers.has(x.address)), ...there.filter(x => !peers.has(x.address))].slice(0, ARP_MAX);
        kept.sort((a, b) => ipv4(a.address) - ipv4(b.address));
        out.push(...kept.map(x => Object.freeze(x)));
    }
    return Object.freeze(out);
}

// ---------------------------------------------------------------------------------------------
// Linux: ip a (the extra cards), ip route, route -n, ifconfig
// ---------------------------------------------------------------------------------------------

const LFT = '       valid_lft forever preferred_lft forever';
const IP_CARD = Object.freeze([
    '<index>: <iface>: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP',
    '    link/ether <mac> brd ff:ff:ff:ff:ff:ff',
    '    inet <address>/<prefix> brd <broadcast> scope global <iface>',
    '    inet6 <address>/64 scope link'
]);
const fill = (t, values) => t.replace(/<(\w+)>/g, (m, k) => (Object.prototype.hasOwnProperty.call(values, k) ? String(values[k]) : m));

/** The `ip a` lines of the extra cards, numbered on from eth0's 2. */
export function ipCardLines(cards) {
    const lines = [];
    cards.forEach((c, i) => {
        lines.push(fill(IP_CARD[0], { index: 3 + i, iface: c.iface }), fill(IP_CARD[1], c), fill(IP_CARD[2], c), LFT);
        if (c.linkLocal) lines.push(fill(IP_CARD[3], { address: c.linkLocal }), LFT);
    });
    return lines;
}

const ROUTE_DEFAULT = 'default via <gateway> dev eth0';
const ROUTE_LINK = '<network>/<prefix> dev <iface> proto kernel scope link src <address>';

/** `ip route`: the default route through eth0's gateway, then each card's own network. `net` is eth0's facts. */
export function ipRouteLines(net, cards) {
    const lines = [];
    const sub = net && !net.v6 ? subnetOf(net.address, net.prefix) : null;
    if (sub && net.gateway) lines.push(fill(ROUTE_DEFAULT, net));
    if (sub) lines.push(fill(ROUTE_LINK, { network: sub.network, prefix: net.prefix, iface: 'eth0', address: net.address }));
    for (const c of cards) lines.push(fill(ROUTE_LINK, c));
    return lines;
}

const ROUTE_GET = '<target> <via>dev <iface> src <src> uid <uid> ';
const ROUTE_GET_LOCAL = 'local <target> dev lo src <src> uid <uid> ';
const ROUTE_GET_CACHE = '    cache ';
const ROUTE_GET_CACHE_LOCAL = '    cache <local> ';
const ROUTE_GET_BAD = 'Error: any valid prefix is expected rather than "<x>".';

/**
 * `ip route get <address>`: the route the kernel would pick from the cards held. Returns `{ lines, error }`.
 * A card's own network goes out that card; any other address goes by eth0's default route.
 */
export function ipRouteGetLines(net, cards, target, uid) {
    const t = ipv4(target);
    if (t === null) return { lines: [], error: fill(ROUTE_GET_BAD, { x: String(target ?? '').slice(0, 60) }) };
    const text = dotted(t);
    const own = net && !net.v6 && ipv4(net.address) !== null ? { iface: 'eth0', address: net.address, ...subnetOf(net.address, net.prefix) } : null;
    const nics = [...(own ? [own] : []), ...cards];
    const mine = nics.find(c => ipv4(c.address) === t) || (t >>> 24 === 127 ? { address: text } : null);
    if (mine) return { lines: [fill(ROUTE_GET_LOCAL, { target: text, src: mine.address, uid }), ROUTE_GET_CACHE_LOCAL], error: '' };
    const on = nics.find(c => { const n = ipv4(c.network); const m = ipv4(c.mask); return n !== null && m !== null && ((t & m) >>> 0) === n; });
    if (on) return { lines: [fill(ROUTE_GET, { target: text, via: '', iface: on.iface, src: on.address, uid }), ROUTE_GET_CACHE], error: '' };
    if (own && net.gateway) return { lines: [fill(ROUTE_GET, { target: text, via: `via ${net.gateway} `, iface: 'eth0', src: own.address, uid }), ROUTE_GET_CACHE], error: '' };
    return { lines: [], error: 'RTNETLINK answers: Network is unreachable' };
}

const KERNEL_HEAD = 'Kernel IP routing table';
const KERNEL_COLS = 'Destination     Gateway         Genmask         Flags Metric Ref    Use Iface';
const KERNEL_COLS_E = 'Destination     Gateway         Genmask         Flags   MSS Window  irtt Iface';
const kernelRowOf = (ext) => (dest, gw, mask, flags, iface) => (ext
    ? `${dest.padEnd(15)} ${gw.padEnd(15)} ${mask.padEnd(15)} ${flags.padEnd(5)} ${'0'.padStart(5)} ${'0'.padEnd(6)} ${'0'.padStart(5)} ${iface}`
    : `${dest.padEnd(15)} ${gw.padEnd(15)} ${mask.padEnd(15)} ${flags.padEnd(5)} ${'0'.padEnd(6)} ${'0'.padEnd(3)} ${'0'.padStart(6)} ${iface}`);

/** `route -n` (names: `default` for the default route when `numeric` is false); `ext` for `-e` (MSS, Window, irtt). */
export function kernelRouteLines(net, cards, numeric = true, ext = false) {
    const kernelRow = kernelRowOf(ext);
    const lines = [KERNEL_HEAD, ext ? KERNEL_COLS_E : KERNEL_COLS];
    const sub = net && !net.v6 ? subnetOf(net.address, net.prefix) : null;
    if (sub && net.gateway) lines.push(kernelRow(numeric ? '0.0.0.0' : 'default', net.gateway, '0.0.0.0', 'UG', 'eth0'));
    if (sub) lines.push(kernelRow(sub.network, '0.0.0.0', sub.mask, 'U', 'eth0'));
    for (const c of cards) lines.push(kernelRow(c.network, '0.0.0.0', c.mask, 'U', c.iface));
    return lines;
}

const IFC = Object.freeze({
    ethHead: '<iface>: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500',
    inet: '        inet <address>  netmask <mask>  broadcast <broadcast>',
    inet6: '        inet6 <address>  prefixlen <prefix>  scopeid 0x20<link>',
    ether: '        ether <mac>  txqueuelen 1000  (Ethernet)',
    rx: '        RX packets <packets>  bytes <bytes> (<human>)',
    rxErr: '        RX errors 0  dropped 0  overruns 0  frame 0',
    tx: '        TX packets <packets>  bytes <bytes> (<human>)',
    txErr: '        TX errors 0  dropped 0 overruns 0  carrier 0  collisions 0',
    loHead: 'lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536',
    loInet: '        inet 127.0.0.1  netmask 255.0.0.0',
    loInet6: '        inet6 ::1  prefixlen 128  scopeid 0x10<host>',
    loop: '        loop  txqueuelen 1000  (Local Loopback)',
    missing: '<iface>: error fetching interface information: Device not found'
});

/** Bytes as net-tools writes them beside the count: one decimal place, B, KB, MB or GB. */
function human(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let v = bytes;
    let u = 0;
    while (v >= 1000 && u < units.length - 1) { v /= 1000; u++; }
    return `${v.toFixed(1)} ${units[u]}`;
}

/** Steady traffic counters for one card, from the seed. */
function counters(seed, iface, scale) {
    const h = hash(`traffic|${seed}|${iface}`);
    const rxp = scale + (h % (scale * 40));
    const txp = Math.floor(rxp * (0.4 + ((h >>> 8) % 40) / 100));
    const size = 120 + ((h >>> 16) % 700);
    return [[rxp, rxp * size], [txp, txp * Math.floor(size * 0.6)]];
}

function trafficLines(seed, iface, scale) {
    const [[rxp, rxb], [txp, txb]] = counters(seed, iface, scale);
    return [
        fill(IFC.rx, { packets: rxp, bytes: rxb, human: human(rxb) }), IFC.rxErr,
        fill(IFC.tx, { packets: txp, bytes: txb, human: human(txb) }), IFC.txErr
    ];
}

const IFC_SHORT_HEAD = 'Iface      MTU    RX-OK RX-ERR RX-DRP RX-OVR    TX-OK TX-ERR TX-DRP TX-OVR Flg';
const shortRow = (name, mtu, rx, tx, flags) =>
    `${name.padEnd(8).slice(0, 8)} ${String(mtu).padStart(5)} ${String(rx).padStart(8)} ${'0'.padStart(6)} ${'0'.padStart(6)} ${'0'.padEnd(6)} ${String(tx).padStart(8)} ${'0'.padStart(6)} ${'0'.padStart(6)} ${'0'.padStart(6)} ${flags}`;

/** `ifconfig -s [iface]`: net-tools' short table, the same cards and counters as the long form. `{ lines, error }`. */
export function ifconfigShortLines(net, cards, seed, only = null) {
    const rows = [['eth0', 1500, 3000, 'BMRU'], ...cards.map(c => [c.iface, 1500, 800, 'BMRU']), ['lo', 65536, 200, 'LRU']];
    const pick = only === null ? rows : rows.filter(([name]) => name === only);
    if (!pick.length) return { lines: [], error: fill(IFC.missing, { iface: String(only).slice(0, 60) }) };
    return { lines: [IFC_SHORT_HEAD, ...pick.map(([name, mtu, scale, flags]) => {
        const [[rx], [tx]] = counters(seed, name, scale);
        return shortRow(name, mtu, rx, tx, flags);
    })], error: '' };
}

/**
 * `ifconfig [-a] [iface]`: eth0 from `net` (`{ address, v6, prefix, mask, broadcast, mac, linkLocal }`), the
 * cards, then lo, by name. `only` names one interface; an unknown one gets net-tools' own error.
 * Returns `{ lines, error }` (error: the line for stderr, or '').
 */
export function ifconfigLines(net, cards, seed, only = null) {
    const blocks = [];
    const eth0 = [fill(IFC.ethHead, { iface: 'eth0' })];
    if (net.address && !net.v6) eth0.push(fill(IFC.inet, net));
    if (net.address && net.v6) eth0.push(fill(IFC.inet6, { address: net.address, prefix: net.prefix }).replace('0x20<link>', '0x0<global>'));
    if (net.linkLocal) eth0.push(fill(IFC.inet6, { address: net.linkLocal, prefix: 64 }));
    if (net.mac) eth0.push(fill(IFC.ether, { mac: net.mac }));
    blocks.push(['eth0', [...eth0, ...trafficLines(seed, 'eth0', 3000)]]);
    for (const c of cards) {
        const lines = [fill(IFC.ethHead, c), fill(IFC.inet, c)];
        if (c.linkLocal) lines.push(fill(IFC.inet6, { address: c.linkLocal, prefix: 64 }));
        lines.push(fill(IFC.ether, c), ...trafficLines(seed, c.iface, 800));
        blocks.push([c.iface, lines]);
    }
    blocks.push(['lo', [IFC.loHead, IFC.loInet, IFC.loInet6, IFC.loop, ...trafficLines(seed, 'lo', 200)]]);
    if (only !== null) {
        const hit = blocks.find(([name]) => name === only);
        return hit ? { lines: [...hit[1], ''], error: '' } : { lines: [], error: fill(IFC.missing, { iface: String(only).slice(0, 60) }) };
    }
    return { lines: blocks.flatMap(([, lines]) => [...lines, '']), error: '' };
}

// ---------------------------------------------------------------------------------------------
// Windows: route print
// ---------------------------------------------------------------------------------------------

const RULE = '='.repeat(75);
const WIN_ROUTE = Object.freeze({
    list: 'Interface List',
    iface: '<index>...<mac> ......<description>',
    loIface: '  1...........................Software Loopback Interface 1',
    adapter: 'Red Hat VirtIO Ethernet Adapter',
    adapterN: 'Red Hat VirtIO Ethernet Adapter #<k>',
    v4: 'IPv4 Route Table',
    active: 'Active Routes:',
    v4Head: 'Network Destination        Netmask          Gateway       Interface  Metric',
    persistent: 'Persistent Routes:',
    persistHead: '  Network Address          Netmask  Gateway Address  Metric',
    none: '  None',
    v6: 'IPv6 Route Table',
    v6Head: ' If Metric Network Destination      Gateway',
    onLink: 'On-link',
    usage1: 'Manipulates network routing tables.',
    usage2: 'ROUTE [-f] [-p] [-4|-6] command [destination]',
    usage3: '                  [MASK netmask]  [gateway] [METRIC metric]  [IF interface]'
});

const v4Row = (dest, mask, gw, iface, metric) =>
    `${dest.padStart(17)}${mask.padStart(17)}${gw.padStart(17)}${iface.padStart(17)}${String(metric).padStart(7)}`;
/** An IPv6 row; a destination of 25 characters or more puts On-link on the next line, under its column. */
const v6Row = (index, metric, dest) => {
    const head = `${String(index).padStart(3)}${String(metric).padStart(7)} ${dest}`;
    return dest.length < 25 ? [`${head.padEnd(36)}${WIN_ROUTE.onLink}`] : [head, `${' '.repeat(36)}${WIN_ROUTE.onLink}`];
};
const winMac = (mac) => mac.split(':').join(' ');

/**
 * `route print` on Windows: the interface list, the IPv4 and IPv6 tables and the persistent default route.
 * `net` is eth0's facts; `index` eth0's interface number (the one ipconfig prints after `%`); `v4only` for `-4`.
 */
export function routePrintLines(net, cards, index, v4only = false) {
    const idx = cards.map((c, i) => index + 2 + i);
    const lines = [RULE, WIN_ROUTE.list];
    if (net.mac) lines.push(fill(WIN_ROUTE.iface, { index: String(index).padStart(3), mac: winMac(net.mac), description: WIN_ROUTE.adapter }));
    cards.forEach((c, i) => lines.push(fill(WIN_ROUTE.iface, {
        index: String(idx[i]).padStart(3), mac: winMac(c.mac), description: fill(WIN_ROUTE.adapterN, { k: i + 2 })
    })));
    lines.push(WIN_ROUTE.loIface, RULE, '', WIN_ROUTE.v4, RULE, WIN_ROUTE.active, WIN_ROUTE.v4Head);
    const rows = [];
    const add = (dest, mask, gw, iface, metric, lo) => rows.push({ n: ipv4(dest), lo, text: v4Row(dest, mask, gw, iface, metric) });
    const own = net.address && !net.v6 ? { address: net.address, ...subnetOf(net.address, net.prefix) } : null;
    const nics = [...(own ? [own] : []), ...cards];
    if (own && net.gateway) add('0.0.0.0', '0.0.0.0', net.gateway, own.address, 281, false);
    for (const c of nics) {
        add(c.network, c.mask, WIN_ROUTE.onLink, c.address, 281, false);
        add(c.address, '255.255.255.255', WIN_ROUTE.onLink, c.address, 281, false);
        add(c.broadcast, '255.255.255.255', WIN_ROUTE.onLink, c.address, 281, false);
    }
    add('127.0.0.0', '255.0.0.0', WIN_ROUTE.onLink, '127.0.0.1', 331, true);
    add('127.0.0.1', '255.255.255.255', WIN_ROUTE.onLink, '127.0.0.1', 331, true);
    add('127.255.255.255', '255.255.255.255', WIN_ROUTE.onLink, '127.0.0.1', 331, true);
    add('224.0.0.0', '240.0.0.0', WIN_ROUTE.onLink, '127.0.0.1', 331, true);
    for (const c of nics) add('224.0.0.0', '240.0.0.0', WIN_ROUTE.onLink, c.address, 281, false);
    add('255.255.255.255', '255.255.255.255', WIN_ROUTE.onLink, '127.0.0.1', 331, true);
    for (const c of nics) add('255.255.255.255', '255.255.255.255', WIN_ROUTE.onLink, c.address, 281, false);
    // by destination; the loopback's row first where two share one (the order of adding is kept otherwise)
    rows.map((r, i) => ({ ...r, i })).sort((a, b) => a.n - b.n || (b.lo - a.lo) || a.i - b.i).forEach(r => lines.push(r.text));
    lines.push(RULE, WIN_ROUTE.persistent);
    if (own && net.gateway) lines.push(WIN_ROUTE.persistHead, `${'0.0.0.0'.padStart(17)}${'0.0.0.0'.padStart(17)}${net.gateway.padStart(17)}  Default`);
    else lines.push(WIN_ROUTE.none);
    if (v4only) return [...lines, RULE];
    lines.push('', WIN_ROUTE.v6, RULE, WIN_ROUTE.active, WIN_ROUTE.v6Head);
    const v6 = [[1, 331, '::1/128']];
    const lls = [...(net.linkLocal ? [[index, net.linkLocal]] : []), ...cards.filter(c => c.linkLocal).map(c => [idx[cards.indexOf(c)], c.linkLocal])];
    for (const [i] of lls) v6.push([i, 281, 'fe80::/64']);
    for (const [i, ll] of lls) v6.push([i, 281, `${ll}/128`]);
    v6.push([1, 331, 'ff00::/8']);
    for (const [i] of lls) v6.push([i, 281, 'ff00::/8']);
    lines.push(...v6.flatMap(r => v6Row(...r)), RULE, WIN_ROUTE.persistent, WIN_ROUTE.none, RULE);
    return lines;
}

/** `route` on Windows with nothing after it: the first lines of its usage. */
export const routeUsageLines = () => [WIN_ROUTE.usage1, '', WIN_ROUTE.usage2, WIN_ROUTE.usage3];

/** Every fixed string this module can print. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze([
    PIVOT_NOTE, LFT, ...IP_CARD, ROUTE_DEFAULT, ROUTE_LINK, KERNEL_HEAD, KERNEL_COLS, KERNEL_COLS_E, 'default', 'UG', 'U',
    ROUTE_GET, ROUTE_GET_LOCAL, ROUTE_GET_CACHE, ROUTE_GET_CACHE_LOCAL, ROUTE_GET_BAD, 'RTNETLINK answers: Network is unreachable',
    IFC_SHORT_HEAD,
    ...Object.values(IFC), RULE, ...Object.values(WIN_ROUTE), 'Default', '255.255.255.255', '127.0.0.1', '224.0.0.0', '240.0.0.0',
    '::1/128', 'fe80::/64', 'ff00::/8'
]);
