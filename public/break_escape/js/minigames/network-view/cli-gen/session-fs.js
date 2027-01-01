/**
 * SESSION FILES (hack1 slice C)
 * =============================
 * The small invented file tree a session shell walks: a home folder and a few system files, all
 * built from the row (account, host name) and the caller's address, and nothing else. No mission
 * file, no note, no password: scenery that never looks like a clue. A row's id seeds numbers and is
 * never printed. Pure: no DOM, storage, clock or random source.
 *
 * A node is `{ name, dir, children? , lines?, owner, group, mode, deny? }`, frozen. Children are an
 * array searched by name, so no typed path ever reaches an object key (`__proto__`, `constructor`).
 * A path is an array of node names below the root.
 */
import { cleanText } from './clean-text.js';
import { serviceCli } from './defaults.js';
import { slug } from '../realism/fill.js';
import { ipv4, hostAddressBook } from './host-address.js';
import { SCREENLESS_KINDS, machineFor, kindFor, setKindOf } from './session-machine.js';
import { wayIn, sessionsThrough, linkPort } from './pivot.js';
import { graftDesktop, deskTracker } from './session-desktop.js';
import { graftLook } from './local-look.js';

/** The made-up Linux release every Linux session reports. */
export const OS_NAME = 'Brackmoor Linux';
export const OS_VERSION = '12';
export const KERNEL = '6.1.0-12-brackmoor';
const MAX_NAME = 32;
// Row text is cut to this before it is hashed or cleaned: `promptFor` does both on every call
const MAX_FIELD = 256;

const isObj = (o) => o !== null && typeof o === 'object';
const str = (v) => (typeof v === 'string' ? v.slice(0, MAX_FIELD) : '');

/** A small stable hash of a string (FNV-1a, 32 bit): every derived number is seeded from the host id only. */
export function hostSeed(row) {
    let h = 0x811c9dc5;
    for (const ch of str(row?.id)) {
        h ^= ch.codePointAt(0);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

const LINUX_WORDS = /\b(linux|ubuntu|debian|fedora|centos|rhel|brackmoor)\b/i;

/** What a mission may set as a PC's `system`; the server's NetworkModel::SYSTEMS and the schema hold the same list. */
export const SYSTEMS = Object.freeze(['linux', 'windows']);

/**
 * The system a row's session lands on, from what the page shows only. First a `machineKind` whose dressing is
 * built for one system only (session-machine.js `systems`): that system, whatever the words or a scan say.
 * Next the system the mission set on the row (`system`, one of SYSTEMS), over the words and the scan.
 * Otherwise the row's own visible words (name,
 * label, type, host name): one naming Linux gives 'linux', one naming Windows 'windows'. Then, on a scanned row,
 * a clear Linux service (ssh on port 22 or a Samba banner) gives 'linux'. A pc is 'windows' otherwise, scanned or
 * not. Any other scanned row: 'windows' for port 135 or 3389 or a banner naming Windows, or port 445 alone (unless
 * the row is a NAS), or a product naming Windows or Microsoft; else 'linux'. An unscanned row's services are never read. A scan read here counts from the next session: the
 * console pins the system when a session starts (`opts.system` in fsFor).
 */
export function systemOf(row) {
    const set = setKindOf(row);
    if (set?.systems.length === 1) return set.systems[0];
    if (SYSTEMS.includes(row?.system)) return row.system;
    const words = [row?.name, row?.label, row?.type, row?.host].map(str).join(' ').replace(/_/g, ' ');
    if (LINUX_WORDS.test(words)) return 'linux';
    if (/\bwindows\b/i.test(words)) return 'windows';
    const list = (row?.scanned === true && Array.isArray(row.services) ? row.services.filter(isObj) : [])
        .map(s => ({ port: Number(s.port), cli: serviceCli(s), product: str(s.product) }));
    const banner = (s, re) => re.test(str(s.cli.banner));
    if (list.some(s => (s.port === 22 && /ssh/i.test(str(s.cli.service))) || banner(s, /samba/i) || banner(s, LINUX_WORDS))) return 'linux';
    if (row?.kind === 'pc') return 'windows';
    if (list.some(s => s.port === 135 || s.port === 3389 || banner(s, /windows/i))) return 'windows';
    // The scanner's own rule for its "OS: Windows" line, so the session never contradicts the scan
    if (list.some(s => /\b(windows|microsoft)\b/i.test(`${s.product} ${s.cli.banner ?? ''}`))) return 'windows';
    if (kindFor(row) === 'nas') return 'linux';
    return list.some(s => s.port === 445) ? 'windows' : 'linux';
}
/** The products and versions a scan has shown; the console pins them when a session starts (`opts.scan` in fsFor). */
export function scanOf(row) {
    return (row?.scanned === true && Array.isArray(row.services) ? row.services.filter(isObj) : [])
        .map(s => ({ port: Number(s.port), protocol: serviceCli(s).protocol, product: str(s.product), version: str(s.version) }));
}

/** The row with each service's product and version as `scan` recorded them: none for one it had not seen. */
function asScanned(row, scan) {
    if (!Array.isArray(scan) || !Array.isArray(row?.services)) return row;
    return { ...row, services: row.services.map((s) => {
        if (!isObj(s)) return s;
        const was = scan.find(x => x.port === Number(s.port) && x.protocol === serviceCli(s).protocol);
        return { ...s, product: was?.product ?? '', version: was?.version ?? '' };
    }) };
}
/** The older name, kept for callers. */
export const systemFor = systemOf;

/** A safe single path segment or account name: letters, digits, `.`, `_`, `-`; never `.` or `..`. */
const safeName = (v) => {
    const s = cleanText(str(v)).replace(/[^A-Za-z0-9._-]/g, '').slice(0, MAX_NAME);
    return /^\.*$/.test(s) ? '' : s;
};

/** The account: `session.username`, else `displayName` slugged, else `user`. */
export function accountFor(row) {
    const s = isObj(row?.session) ? row.session : {};
    return safeName(s.username) || safeName(slug(cleanText(str(s.displayName)))) || 'user';
}

const hostWord = (v) => cleanText(str(v)).split('.')[0].replace(/[^A-Za-z0-9-]/g, '-').replace(/^-+|-+$/g, '').slice(0, MAX_NAME);

/**
 * The short host name the shell prints: the caller's `hostname` (its DNS name's first label), else the
 * row's Hostname, else its name as a slug, else `host`. Never the row's id.
 */
export function hostFor(row, hostname) {
    return hostWord(hostname) || hostWord(row?.host) || hostWord(slug(str(row?.name))) || 'host';
}

/** IPv4 in dotted form, or IPv6 the URL parser takes; nothing looser. */
function isAddress(a) {
    if (typeof a !== 'string' || a.length > 45 || !/^[0-9A-Fa-f.:]+$/.test(a)) return false;
    if (!a.includes(':')) return ipv4(a) !== null;
    try {
        return new URL(`http://[${a}]/`).hostname !== '';
    } catch {
        return false;
    }
}

/** The address the caller supplied, else the row's own when it is one; else ''. */
export function addressFor(row, address) {
    return [address, row?.address].find(isAddress) || '';
}

/** A hardware address the caller supplied, lower case as iproute2 prints it; else ''. */
const macFor = (mac) => (typeof mac === 'string' && /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/i.test(mac) ? mac.toLowerCase() : '');

/** A steady hardware address from the row's id when the caller gives none: 52:54:00, as a virtual machine's card. */
const macOf = (seed) => `52:54:00:${[16, 8, 0].map(s => ((seed >>> s) & 255).toString(16).padStart(2, '0')).join(':')}`;

/** A network prefix length the caller supplied, when it fits the address's family; else 24 (64 for IPv6); null with no address. */
const prefixFor = (prefix, address) => {
    if (!address) return null;
    const v6 = address.includes(':');
    return Number.isInteger(prefix) && prefix >= 1 && prefix <= (v6 ? 128 : 32) ? prefix : (v6 ? 64 : 24);
};

/** A uid for the account, steady for the host: 1000 to 1019. */
export function uidFor(row) {
    return 1000 + (hostSeed(row) % 20);
}

function freezeDeep(node) {
    // A desktop folder not fetched yet: reading its children would record a need, so it is frozen as it stands
    if (node.lazy === true) return Object.freeze(node);
    if (Array.isArray(node.children)) node.children.forEach(freezeDeep);
    if (Array.isArray(node.children)) Object.freeze(node.children);
    if (Array.isArray(node.lines)) Object.freeze(node.lines);
    return Object.freeze(node);
}

const lportOf = (session) => (Number.isInteger(session?.lport) && session.lport > 0 && session.lport < 65536 ? session.lport : 4444);

/**
 * Where the session's connection comes from, and the connections of sessions that came through this machine.
 * A session reached through another machine (pivot.js wayIn) comes from that machine's card on its network, on a
 * port both ends agree on; any other comes from the player's own address. `through` lists, for each held session
 * through this machine, its end of that connection: `{ address, port, peer: { address, port } }`.
 */
function linkFacts(row, view, opts) {
    const record = opts?.addressRecord ?? null;
    const way = isObj(view) ? wayIn(row, view, record) : null;
    const facts = way ? { from: way.address, fromPort: linkPort(row.id, way.hostId) } : { from: isAddress(opts?.from) ? opts.from : '' };
    // Listed on more than one network: the session's own end is this machine's address on the way in's network
    if (way) {
        let at = '';
        try { at = hostAddressBook(view, record).byNetwork?.[way.netId]?.[row.id] ?? ''; } catch (e) { at = ''; }
        if (isAddress(at)) facts.at = at;
    }
    const through = [];
    for (const t of (isObj(view) ? sessionsThrough(row, view, record) : [])) {
        const port = linkPort(t.rowId, row.id);
        const attack = t.row.session.finding != null;
        through.push(attack
            ? { address: t.card, port: lportOf(t.row.session), peer: { address: t.address, port } }
            : { address: t.card, port, peer: { address: t.address, port: systemOf(t.row) === 'windows' ? 3389 : 22 }, signin: true });
    }
    facts.through = through;
    return facts;
}

/**
 * The session's files and facts for a row: `{ system, account, user, admin, host, address, mac, prefix, home,
 * root, uid, seed, kind, facts }`, frozen. `user` is the shell's account (`root` for an admin Linux session), `home`
 * its home folder as a path, `kind` the machine's kind (session-machine.js). `facts` is what the shell's tools
 * read: `{ processes, sockets, mounts, env, logins, groups, cron, sudo, uptimeSeconds }`. `opts` (all optional) is
 * what the caller's address book says about this machine, `{ hostname, address, mac, prefix }` (`prefix` is the
 * network's prefix length, 24 for a /24; a steady mac and /24 when none), plus `from` (the player's own address) and
 * `env` (`{ when }`: every date and time comes from it; missing, dates are left out).
 *
 * A node may carry `deny`: 'shadow' (never shown, as before) or 'admin' (only a root or admin session reads it),
 * and `age` (seconds before `env.when` it last changed; missing means then).
 */
export function fsFor(live, view, opts = {}) {
    const row = asScanned(live, opts?.scan);
    // The console may pin the system when the session starts: it wins over the row
    const system = opts?.system === 'linux' || opts?.system === 'windows' ? opts.system : systemOf(row);
    const account = accountFor(row);
    const admin = isObj(row?.session) && row.session.access === 'admin';
    const user = system === 'linux' && (admin || account === 'root') ? 'root' : account;
    const address = addressFor(row, opts?.address);
    const f = {
        system, account, user, admin, host: hostFor(row, opts?.hostname), address,
        mac: macFor(opts?.mac) || macOf(hostSeed(row)), prefix: prefixFor(opts?.prefix, address), uid: uidFor(row), seed: hostSeed(row)
    };
    const machine = machineFor(row, {
        ...f, displayName: str(row?.session?.displayName), ...linkFacts(row, view, opts)
    }, opts, { os: OS_NAME, version: OS_VERSION, kernel: KERNEL });
    f.kind = machine.kind;
    // Only set where true, so every other machine's fs is as it was
    if (SCREENLESS_KINDS.includes(f.kind)) f.screenless = true;
    f.facts = machine.facts;
    if (system === 'windows') {
        f.home = Object.freeze(['Users', account]);
    } else {
        // A session signed in as one of the kind's own users has that user's uid and home
        f.uid = machine.account?.uid ?? f.uid;
        f.home = Object.freeze(user === 'root' ? ['root'] : machine.account ? machine.account.home.slice(1).split('/') : ['home', account]);
    }
    graftDesk(f, machine.root, opts?.desktop);
    // Looking round (local-look.js): the session's `look` in the machine, and copies at the mission's other planted
    // paths (the row's `lookPaths`); nothing changes without `opts.looked`
    const lookOpts = opts?.lookPaths || !isObj(row?.lookPaths) ? opts : { ...opts, lookPaths: row.lookPaths };
    const look = graftLook(system, machine.root, f.facts, admin, lookOpts, f.seed);
    if (look) {
        f.facts = look.facts;
        Object.defineProperty(f, 'look', { value: look.tracker });
    }
    f.root = freezeDeep(machine.root);
    return Object.freeze(f);
}

/**
 * The desktop (stage 2a): with `opts.desktop` (session-desktop.js `{ items, folders, settled }`), `Desktop` in the
 * home folder (`files` on a screenless machine) holds the PC's desktop list. The run's tracker hangs on the fs as `desk` (not enumerable): what the
 * tools looked into and was not fetched, and the desktop files they opened. No `opts.desktop`, no change at all.
 */
function graftDesk(f, root, desktop) {
    if (desktop === null || typeof desktop !== 'object' || Array.isArray(desktop)) return;
    // `list`: the top list as the caller has it (null until fetched), for `desktop` on a screenless machine
    const tracker = { ...deskTracker(), opened: new Set(), reads: new Set(), list: Array.isArray(desktop.items) ? desktop.items : null, settled: desktop.settled === true };
    graftDesktop(root, f.home, f, desktop, tracker);
    Object.defineProperty(f, 'desk', { value: tracker, enumerable: false });
}

/**
 * A folder nothing below can be reached through for this session: admin-only without root or an admin session, or a
 * desktop folder with a lock. The same rule as session-tools.js canEnter for these marks (mode bits alone don't stop a
 * path here, so a log folder left readable stays readable).
 */
const shutTo = (fs, node) => node?.deny === 'locked' || (node?.deny === 'admin' && !(fs?.user === 'root' || fs?.admin === true));

const sameName = (fs, a, b) => (fs.system === 'windows' ? a.toLowerCase() === b.toLowerCase() : a === b);
const childOf = (fs, node, name) => (node?.dir ? node.children.find(c => sameName(fs, c.name, name)) || null : null);

/** The node at a path (an array of names), or null. */
export function nodeAt(fs, path) {
    let node = fs.root;
    for (const name of Array.isArray(path) ? path : []) {
        node = childOf(fs, node, String(name));
        if (!node) return null;
    }
    return node;
}

/** A path as the shell writes it: `/etc/hosts`, `C:\Users\raffle`. */
export function displayPath(fs, path) {
    const list = Array.isArray(path) ? path : [];
    return fs.system === 'windows' ? `C:\\${list.join('\\')}` : `/${list.join('/')}`;
}

/**
 * Resolve a typed path from the folder `cwd` (a path): `{ path, node }`, or `{ error }` where error is
 * 'missing' (nothing there; `parentFound` says whether the folder above exists), 'notdir' (a file in the
 * middle), 'denied' (it goes through a folder this session can't open, so what is inside, or whether it is
 * there at all, can't be known: the tools say Permission denied / Access is denied) or 'drive' (another Windows
 * drive). `..`, `.`, `~` (Linux), absolute and relative; never above the root.
 */
export function resolvePath(fs, cwd, input) {
    let text = String(input ?? '');
    let path;
    if (fs.system === 'windows') {
        text = text.replace(/\//g, '\\');
        const drive = /^([A-Za-z]):/.exec(text);
        if (drive) {
            if (drive[1].toLowerCase() !== 'c') return { error: 'drive' };
            text = text.slice(2);
        }
        path = text.startsWith('\\') ? [] : [...cwd];
    } else if (text === '~' || text.startsWith('~/')) {
        path = [...fs.home];
        text = text.slice(1);
    } else {
        path = text.startsWith('/') ? [] : [...cwd];
    }
    const sep = fs.system === 'windows' ? '\\' : '/';
    const parts = text.split(sep);
    for (let i = 0; i < parts.length; i++) {
        let part = parts[i];
        // cmd ignores trailing dots and spaces on a name
        if (fs.system === 'windows' && !/^\.+$/.test(part)) part = part.replace(/[. ]+$/, '');
        if (part === '' || part === '.') continue;
        const here = nodeAt(fs, path);
        if (!here) return { error: 'missing', parentFound: false };
        if (!here.dir) return { error: 'notdir' };
        if (shutTo(fs, here)) return { error: 'denied', path: [...path] };
        if (part === '..') { path.pop(); continue; }
        const child = childOf(fs, here, part);
        if (!child) {
            const last = parts.slice(i + 1).every(p => p === '' || p === '.');
            return { error: 'missing', parentFound: last };
        }
        path.push(child.name);
    }
    const node = nodeAt(fs, path);
    if (!node) return { error: 'missing', parentFound: false };
    // A trailing separator names a folder: `hosts/` is not a file
    if (!node.dir && /[\\/]$/.test(text)) return { error: 'notdir' };
    return { path, node };
}

/** A shell state's folder as a path: its `cwd` when it names a folder here, else the home folder. */
export function cwdOf(fs, state) {
    const cwd = isObj(state) && typeof state.cwd === 'string' ? state.cwd : '';
    const sep = fs.system === 'windows' ? '\\' : '/';
    const start = fs.system === 'windows' ? /^C:\\/i : /^\//;
    if (start.test(cwd) && cwd.length <= 1000) {
        const hit = resolvePath(fs, [], cwd.replace(start, sep));
        if (hit.node?.dir) return hit.path;
    }
    return [...fs.home];
}
