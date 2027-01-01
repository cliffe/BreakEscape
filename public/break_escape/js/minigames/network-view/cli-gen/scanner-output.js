/**
 * SCANNER OUTPUT (Ops S6 unit 10)
 * ===============================
 * The Terminal's text for the three scanner commands: a sweep, a scan and a check. It lays out,
 * in the shape of an nmap report, what the server already sent: the rows of a sweep answer, the
 * services of a scan answer and the findings of a check answer. Addresses, names, latencies and
 * hardware addresses come from host-address.js (steady, seeded from the host); a host's internal
 * id is never printed. Times come in through `env` and are left out when it has none.
 *
 * Generator shape: `id`, `started(offer, view, mode, env)`, `result(offer, answer, view, mode, env)`
 * (the scanner ignores `mode`) and `TEMPLATES`. `env`, all optional: `when`, `seconds`, `ports`
 * (the typed `-p` list, "80,443", "1-100" or "1-"), `versions` (false when the typed line had no
 * `-sV`: no VERSION column, Service Info or detection line), `book` (a hostAddressBook result), `record` (the
 * earlier assignments, used when there is no book) and `networkId` (the network a scanned or checked
 * host was addressed on, when the offer names none). Each returns an array of lines; a line is an
 * array of spans `{ text, cls? }`. Pure: no DOM, storage, clock or random source.
 */
import {
    refusalLine, isHostRow, sortFindings, severityWord, findingSummary, isFixed
} from '../ops-model.js';
import { REQUEST_FAILED_TEXT, NO_FINDINGS_TEXT } from '../view-texts.js';
import { serviceCli, findingCli, findingText, rangeSize } from './defaults.js';
import { hostAddressBook, ipv4, latencyOf, macOf } from './host-address.js';
import * as errors from './scanner-errors.js';

// A scenario's product, label or version in a listing: at most 60 characters (clean-text.js clipField, kept local for the import list)
const clipField = (v) => (v === null || v === undefined ? v : String(v).length > 60 ? `${String(v).slice(0, 57)}...` : String(v));


export const id = 'scanner';

// The service names nmap prints in its SERVICE column, by port
const PORT_SERVICES = Object.freeze({
    1: 'tcpmux', 7: 'echo', 21: 'ftp', 22: 'ssh', 23: 'telnet', 25: 'smtp', 53: 'domain', 80: 'http', 110: 'pop3',
    111: 'rpcbind', 135: 'msrpc', 139: 'netbios-ssn', 143: 'imap', 161: 'snmp', 389: 'ldap', 443: 'https',
    445: 'microsoft-ds', 515: 'printer', 554: 'rtsp', 587: 'submission', 631: 'ipp', 993: 'imaps', 1433: 'ms-sql-s',
    2049: 'nfs', 3306: 'mysql', 3389: 'ms-wbt-server', 5060: 'sip', 5432: 'postgresql', 5900: 'vnc', 9100: 'jetdirect'
});
// For a service on another port, from the kind word a scenario gives it
const KIND_SERVICES = Object.freeze({
    web: 'http', router: 'http', files: 'microsoft-ds', print: 'ipp', camera: 'rtsp', remote: 'ssh', mail: 'smtp', db: 'mysql'
});
const SERVICE_WORDS = Object.freeze([...new Set([...Object.values(PORT_SERVICES), ...Object.values(KIND_SERVICES), 'http-proxy', 'unknown'])]);

const lookUp = (table, key) => (Object.prototype.hasOwnProperty.call(table, key) ? table[key] : '');

/**
 * The word for the SERVICE column. A real service name as written stays; else the port's usual name, else the
 * kind's; else the written word, or `unknown` when there is none (a closed port).
 */
function serviceWord(written, port) {
    const name = typeof written === 'string' ? written.trim() : '';
    if (SERVICE_WORDS.includes(name) && name !== 'unknown') return name;
    return lookUp(PORT_SERVICES, String(port)) || lookUp(KIND_SERVICES, name)
        || (Number(port) === 8080 ? 'http-proxy' : name || 'unknown');
}

/** The SERVICE cell: the mission's own `cli.service` word as written; our words only fill a gap. */
function serviceName(service) {
    const written = service?.cli?.service;
    if (typeof written === 'string' && written.trim()) return written.trim();
    return serviceWord(serviceCli(service).service, service?.port);
}

/** A service with a port number, the only kind a port table can hold. */
const numbered = (s) => {
    const port = Number(s?.port);
    return Number.isInteger(port) && port > 0 && port <= 65535;
};

const portlessLine = (s) => plain(`${word(clipField(s.label) || s.name)} answers, but not on a numbered port.`, 'note');

/** Our note under the report of a machine that runs nothing the scanner can see. */
export const NOTHING_TO_ATTACK_TEXT = 'Nothing is listening on this machine, so there is nothing to attack on it directly.';

/** Every fixed string this generator can print (labels from the view and the server are not here). */
export const TEMPLATES = Object.freeze([
    NOTHING_TO_ATTACK_TEXT,
    'Starting Nmap 7.95 ( https://nmap.org )',
    ' at ',
    'Nmap scan report for ',
    'unknown host',
    'Host is up (',
    ' latency).',
    'MAC Address: ',
    ' (Unknown)',
    'All ',
    ' scanned ports on ',
    ' are in ignored states.',
    'Not shown: ',
    ' closed tcp ports (reset)',
    'PORT STATE SERVICE VERSION',
    'PORT STATE SERVICE',
    ' answers, but not on a numbered port.',
    ': ',
    'open',
    'closed',
    'filtered',
    '3389/tcp',
    'Service Info: ',
    'Host: ',
    '; ',
    'OS: Windows; CPE: cpe:/o:microsoft:windows',
    'OS: Linux; CPE: cpe:/o:linux:linux_kernel',
    'OS: Unix',
    '<n> listed machine didn\'t answer the ping. Type hosts in msfconsole to see every listed machine.',
    '<n> listed machines didn\'t answer the ping. Type hosts in msfconsole to see every listed machine.',
    'Service detection performed. Please report any incorrect results at https://nmap.org/submit/ .',
    'Nmap done: 1 IP address (1 host up) scanned',
    'Nmap done: ',
    ' IP addresses (',
    ' IP address (',
    ' hosts up) scanned',
    ' host up) scanned',
    ' hosts up',
    ' host up',
    ' in ',
    ' seconds',
    '| ',
    '|   ',
    '|     ',
    '|       ',
    '|         ',
    '|_  ',
    '|_    ',
    '|_      ',
    '|_        ',
    'VULNERABLE:',
    'NOT VULNERABLE:',
    'State: ',
    'LIKELY VULNERABLE',
    'VULNERABLE',
    'NOT VULNERABLE',
    'NOT VULNERABLE (fixed)',
    'IDs:  ',
    '  CVE:',
    'CVE:',
    'Risk factor: ',
    'Disclosure date: ',
    'Extra information:',
    'finding ',
    'References:',
    'https://advisories.example/',
    ...SERVICE_WORDS
]);

const span = (text, cls) => (cls ? { text: String(text), cls } : { text: String(text) });
const line = (...spans) => spans.filter(Boolean);
const plain = (text, cls) => line(span(text, cls));
const own = (v) => (v && typeof v === 'object' ? v : {});
const word = (v) => String(v ?? '');
const present = (v) => v !== undefined && v !== null && String(v) !== '';

// ---------------------------------------------------------------------------------------------
// Reading the view
// ---------------------------------------------------------------------------------------------

function viewBlocks(view) {
    return Array.isArray(view?.networks) ? view.networks.filter(b => b && typeof b === 'object') : [];
}

/** Every host row the view lists, own list first. */
function viewRows(view) {
    const out = [...(Array.isArray(view?.hosts) ? view.hosts : [])];
    for (const b of viewBlocks(view)) if (Array.isArray(b.hosts)) out.push(...b.hosts);
    return out.filter(r => r && typeof r === 'object');
}

const rowOf = (view, hostId) => viewRows(view).find(r => r.id === hostId) || null;

/** The range a network's block serves (`cli.range`), or ''. */
function rangeOf(networkId, view, answer) {
    const fromBlock = viewBlocks(view).find(b => b.id === networkId)?.cli?.range;
    if (typeof fromBlock === 'string' && fromBlock) return fromBlock;
    const fromAnswer = answer?.network?.cli?.range;
    return typeof fromAnswer === 'string' && fromAnswer ? fromAnswer : '';
}

/** The view with the answer's rows laid over it: a sweep's new hosts are in the answer, not yet in the view. */
function withRows(view, rows, network) {
    const fresh = new Map(rows.filter(r => typeof r?.id === 'string').map(r => [r.id, r]));
    if (!fresh.size) return view;
    const seen = new Set();
    const lay = (list) => (Array.isArray(list) ? list : []).map(r => {
        if (!fresh.has(r?.id)) return r;
        seen.add(r.id);
        return { ...r, ...fresh.get(r.id) };
    });
    const hosts = lay(view?.hosts);
    const networks = viewBlocks(view).map(b => ({ ...b, hosts: lay(b.hosts) }));
    const added = [...fresh.values()].filter(r => !seen.has(r.id));
    const block = networks.find(b => b.id === network?.id);
    const isOwn = network?.id === view?.network?.id;
    // a sweep lists every row it found on the swept network, one already listed on another network too
    const there = new Set([...(block?.hosts ?? []), ...(isOwn ? hosts : [])].map(r => r?.id));
    const missing = network?.id ? [...fresh.values()].filter(r => !there.has(r.id)) : added;
    if (block) block.hosts.push(...missing);
    else if (network?.id && !isOwn) networks.push({ ...network, hosts: missing });
    else hosts.push(...missing);
    return { ...view, hosts, networks };
}

/**
 * What one report needs about hosts: the merged view and one address book for the whole call.
 * A hardware address shows only for a host on the player's own network segment, as nmap's does.
 * A host on two networks is printed with its address on `netId`, the network being swept or scanned.
 */
function hostsOf(view, env, rows = [], network = null, netId = network?.id) {
    const all = withRows(view, rows, network);
    const book = env?.book ?? hostAddressBook(all, env?.record);
    const ownId = all?.network?.id;
    const elsewhere = new Set(viewBlocks(all).filter(b => ownId && b.id !== ownId)
        .flatMap(b => (Array.isArray(b.hosts) ? b.hosts : [])).map(r => r?.id));
    // a machine's extra card on `netId` (the eth1 its shell shows): it answers there on that address, off this segment
    const card = (hostId) => (typeof book.byNetwork?.[netId]?.[hostId] === 'string' ? null : book.bridges?.[netId]?.[hostId] ?? null);
    return {
        row: (hostId) => rowOf(all, hostId),
        address: (hostId) => book.byNetwork?.[netId]?.[hostId] ?? card(hostId) ?? book.addresses?.[hostId] ?? null,
        name: (hostId) => book.names?.[hostId] ?? '',
        local: (hostId) => !elsewhere.has(hostId) && !card(hostId),
        /** The rows with an extra card on `netId`, as the view lists them. */
        carded: () => Object.keys(book.bridges?.[netId] ?? {}).map(id => rowOf(all, id)).filter(r => r && isHostRow(r))
    };
}

/** `name (address)`, or whichever of the two there is. */
function hostLabel(hosts, hostId) {
    const name = hosts.name(hostId);
    const address = hosts.address(hostId);
    if (name && address) return { name, tail: ` (${address})` };
    return { name: name || address || 'unknown host', tail: '' };
}

function serviceOf(view, hostId, serviceName) {
    const row = rowOf(view, hostId);
    return (Array.isArray(row?.services) ? row.services : []).find(x => x && x.name === serviceName) || null;
}

const count = (n, one, many) => `${n}${n === 1 ? one : many}`;

/**
 * The closing line; the time taken is added only when `env` has a real one. An answer drawn at a pace (`env.drawMs`,
 * from reveal.js) counts the time its `lines` take on screen too.
 */
function doneLine(text, env, action, lines) {
    const seconds = env?.drawMs ? env.seconds + env.drawMs(action, lines) / 1000 : env?.seconds;
    return plain(Number.isFinite(seconds) && seconds >= 0 ? `${text} in ${seconds.toFixed(2)} seconds` : text);
}

const ONE_HOST_DONE = 'Nmap done: 1 IP address (1 host up) scanned';

// ---------------------------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------------------------

function reportLine(hosts, hostId) {
    const { name, tail } = hostLabel(hosts, hostId);
    return line(span('Nmap scan report for ', 'head'), span(name, 'head'), tail ? span(tail, 'head') : null);
}

const upLine = (hostId) => line(span('Host is up (', 'ok'), span(latencyOf({ id: hostId }), 'ok'), span(' latency).', 'ok'));

const macLines = (hosts, hostId) => (hosts.local(hostId)
    ? [line(span('MAC Address: '), span(macOf({ id: hostId })), span(' (Unknown)'))]
    : []);

/**
 * The `Service Info:` line, only when a product, a banner or the kind of machine shows which system it is: a port
 * number alone says nothing (445 is open on a Samba box too). A Samba server or a storage box (NAS) reads as Unix.
 */
function serviceInfo(row, services) {
    const shows = services.map(s => `${word(s.product)} ${serviceCli(s).banner ?? ''}`).join(' ');
    let system = '';
    if (/\b(windows|microsoft)\b/i.test(shows)) system = 'OS: Windows; CPE: cpe:/o:microsoft:windows';
    else if (/linux/i.test(shows)) system = 'OS: Linux; CPE: cpe:/o:linux:linux_kernel';
    else if (/samba/i.test(shows) || /(^|[^a-z])nas([^a-z]|$)/i.test(`${word(row?.name)} ${word(row?.host)}`)) system = 'OS: Unix';
    // A system the mission set on the row wins: the line never says another
    if (system && row?.system === 'windows') system = 'OS: Windows; CPE: cpe:/o:microsoft:windows';
    else if (system.startsWith('OS: Windows') && row?.system === 'linux') system = 'OS: Linux; CPE: cpe:/o:linux:linux_kernel';
    if (!system) return [];
    const host = present(row?.host) && /^[A-Za-z0-9-]{1,63}$/.test(row.host) ? row.host : '';
    return [line(span('Service Info: '), host ? span('Host: ') : null, host ? span(host) : null, host ? span('; ') : null, span(system))];
}

/** The ports a `-p` list names (`80`, `1-100`, `1-`, `-1024`), as `[from, to]` pairs; null when there is no list or it can't be read. */
function namedPorts(spec) {
    const text = Array.isArray(spec) ? spec.join(',') : word(spec);
    const out = [];
    for (const part of text.split(',').map(p => p.trim()).filter(Boolean)) {
        const m = /^(\d{0,5})(-(\d{0,5}))?$/.exec(part);
        if (!m) return null;
        // an open end runs to the first or the last port
        const from = Number(m[1] || 1);
        const to = m[2] ? Number(m[3] || 65535) : from;
        if (from > to || to > 65535) return null;
        out.push([from, to]);
    }
    if (!out.length) return null;
    out.sort((a, b) => a[0] - b[0]);
    return out.reduce((all, [from, to]) => {
        const last = all[all.length - 1];
        if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
        else all.push([from, to]);
        return all;
    }, []);
}

/** nmap lists closed ports one by one up to this many, and counts them above it. */
const LISTED_CLOSED = 25;

function tableLines(header, rows) {
    const widths = header.map((h, i) => Math.max(h.length, ...rows.map(r => word(r[i]).length)));
    const build = (cells, cls) => {
        const out = cells.map((c, i) => {
            if (i === cells.length - 1) return word(c) === '' ? null : span(word(c), cls);
            return { ...span(`${word(c)} `, cls), w: Math.min(80, widths[i] + 1) };
        });
        while (out.length && !out[out.length - 1]) out.pop();
        return out.filter(Boolean);
    };
    return [build(header, 'head'), ...rows.map(r => build(r))];
}

/** The lines for a refused or missing answer, or null when the answer is a success. */
function failure(answer) {
    if (answer === null || answer === undefined || typeof answer !== 'object') return [plain(REQUEST_FAILED_TEXT, 'bad')];
    if (answer.success === false) return [plain(refusalLine(answer), 'bad')];
    return null;
}

// ---------------------------------------------------------------------------------------------
// started
// ---------------------------------------------------------------------------------------------

export function started(offer, view, mode, env) {
    const when = typeof env?.when === 'string' && env.when ? ` at ${env.when}` : '';
    return [plain(`Starting Nmap 7.95 ( https://nmap.org )${when}`, 'head')];
}

// ---------------------------------------------------------------------------------------------
// result
// ---------------------------------------------------------------------------------------------

/** nmap lists hosts by ascending address; one with no address goes last, by name. */
function byAddress(rows, hosts) {
    const key = (row) => {
        const address = hosts.address(row.id);
        if (!address) return [2, 0, hosts.name(row.id) || word(row.id)];
        const n = ipv4(address);
        return n === null ? [1, 0, address] : [0, n, ''];
    };
    return rows.map(row => [key(row), row])
        .sort(([a], [b]) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0))
        .map(([, row]) => row);
}

function sweepResult(offer, answer, view, env) {
    const net = own(answer.network);
    const rows = (Array.isArray(net.hosts) ? net.hosts : []).filter(r => r && typeof r === 'object' && isHostRow(r));
    const range = rangeOf(net.id ?? own(offer.ids).networkId, view, answer);
    const hosts = hostsOf(view, env, rows, { ...net, id: net.id ?? own(offer.ids).networkId });
    // a machine the player holds that has a card on this network answers the ping there too
    const listed = new Set(rows.map(r => r.id));
    rows.push(...hosts.carded().filter(r => !listed.has(r.id)));
    const out = [];
    let up = 0;
    // A ping sweep reports only the machines that answer, and nothing about them but that: their names, state and
    // accounts are in hosts, as Panels show them on the rows
    for (const row of byAddress(rows.filter(r => r.responding !== false), hosts)) {
        out.push(reportLine(hosts, row.id), upLine(row.id), ...macLines(hosts, row.id));
        up += 1;
    }
    // A network with no written range is given a /24 (host-address.js)
    const size = rangeSize(range) || 256;
    out.push(doneLine(`Nmap done: ${count(size, ' IP address', ' IP addresses')} (${count(up, ' host up', ' hosts up')}) scanned`, env, 'sweep', out.length + 1));
    const silent = rows.length - up;
    if (silent) out.push(plain(`${count(silent, ' listed machine', ' listed machines')} didn't answer the ping. Type hosts in msfconsole to see every listed machine.`, 'note'));
    return out;
}

export const SERVICE_DETECTION = 'Service detection performed. Please report any incorrect results at https://nmap.org/submit/ .';

/** A host report's lines inside a range scan (cli-gen/range-scan.js): it starts and closes once, round them all. */
export const ownRangeLine = (l) => {
    const text = l.map(s => s.text).join('');
    return !/^(Starting Nmap |Nmap done: |Service detection performed)/.test(text);
};

/** The end of a host report, from below the port table. */
function ending(hosts, hostId, services, env) {
    const versions = env?.versions !== false;
    return [
        ...macLines(hosts, hostId),
        ...(versions ? serviceInfo(hosts.row(hostId), services) : []),
        [],
        ...(versions ? [plain(SERVICE_DETECTION, 'note')] : []),
        doneLine(ONE_HOST_DONE, env, 'scan')
    ];
}

const versionOf = (s) => [clipField(s.product), clipField(s.version)].filter(present).join(' ');

/** nmap's order: by port number, tcp before udp. */
const byPort = (a, b) => a.port - b.port || (a.protocol === b.protocol ? 0 : a.protocol === 'tcp' ? -1 : 1);

/** A machine with remote sign-in turned off: its remote desktop port answers nothing, as a firewall's drop does. */
const REMOTE_PORT = 3389;
const remoteOff = (row) => row?.kind === 'pc' && row.remoteSignIn === false;

/**
 * Port rows for a scan: what is open, and each port `-p` named that is closed. `blocked` (remote sign-in off) puts
 * 3389/tcp in as filtered, in place of any open row there; it is not one of the closed ports counted under Not shown.
 */
function portRows(services, named, blocked = false) {
    let rows = services.map(s => {
        const { protocol } = serviceCli(s);
        return { port: Number(s.port), protocol, cells: [`${word(s.port)}/${protocol}`, 'open', serviceName(s), versionOf(s)] };
    });
    if (blocked) {
        rows = rows.filter(r => !(r.port === REMOTE_PORT && r.protocol === 'tcp'));
        rows.push({ port: REMOTE_PORT, protocol: 'tcp', filtered: true, cells: [`${REMOTE_PORT}/tcp`, 'filtered', serviceWord('', REMOTE_PORT), ''] });
    }
    rows.sort(byPort);
    const tcp = rows.filter(r => r.protocol === 'tcp').length;
    if (!named) {
        // Only udp listed: the scan's tcp ports aren't what was looked at, so no count of them
        const hidden = !rows.length || (tcp > 0 && tcp < 1000) ? 1000 - tcp : 0;
        return { rows, hidden, scanned: 1000 };
    }
    const isNamed = (port) => named.some(([from, to]) => port >= from && port <= to);
    const open = rows.filter(r => isNamed(r.port));
    const taken = new Set(open.map(r => r.port));
    const scanned = named.reduce((n, [from, to]) => n + to - from + 1, 0);
    const closed = scanned - taken.size;
    if (closed > LISTED_CLOSED) return { rows: open, hidden: closed, scanned };
    for (const [from, to] of named) {
        for (let port = from; port <= to; port++) {
            if (!taken.has(port)) open.push({ port, protocol: 'tcp', cells: [`${port}/tcp`, 'closed', serviceWord('', port), ''] });
        }
    }
    return { rows: open.sort(byPort), hidden: 0, scanned };
}

/** The port table; without `-sV` it has no VERSION column. */
function portTable(rows, env) {
    const header = env?.versions === false ? ['PORT', 'STATE', 'SERVICE'] : ['PORT', 'STATE', 'SERVICE', 'VERSION'];
    return tableLines(header, rows.map(cells => cells.slice(0, header.length)));
}

function scanResult(offer, answer, view, env) {
    const host = own(answer.host);
    const hostId = word(host.id ?? own(offer.ids).hostId);
    const services = (Array.isArray(host.services) ? host.services : []).filter(s => s && typeof s === 'object' && typeof s.name === 'string');
    const hosts = hostsOf(view, env, [{ ...host, id: hostId }], null, own(offer.ids).networkId ?? env?.networkId);
    // `U:` before the list is nmap's way of naming udp ports: the line said -sU. Without it a named port is a tcp port
    const udpAsked = word(env?.ports).startsWith('U:');
    const named = namedPorts(udpAsked ? env.ports.slice(2) : env?.ports);
    const looked = services.filter(s => numbered(s) && (!named || udpAsked || serviceCli(s).protocol !== 'udp'));
    const { rows, hidden, scanned } = portRows(looked, named, remoteOff(hosts.row(hostId)));
    const out = [reportLine(hosts, hostId), upLine(hostId)];
    if (!rows.length) {
        const { name, tail } = hostLabel(hosts, hostId);
        out.push(line(span('All '), span(scanned), span(' scanned ports on '), span(name), tail ? span(tail) : null, span(' are in ignored states.')));
    }
    out.push(hidden ? plain(`Not shown: ${hidden} closed tcp ports (reset)`) : []);
    if (rows.length) out.push(...portTable(rows.map(r => r.cells), env));
    // `-p` asked about numbered ports only
    if (!named) out.push(...services.filter(s => !numbered(s)).map(portlessLine));
    out.push(...ending(hosts, hostId, services, env));
    return out;
}

/** The script's verdict word. Every unconfirmed finding reads the same, real or not. */
function stateWord(finding) {
    if (isFixed(finding)) return 'NOT VULNERABLE (fixed)';
    if (finding.status === 'confirmed') return 'VULNERABLE';
    return finding.status === 'false' ? 'NOT VULNERABLE' : 'LIKELY VULNERABLE';
}

/** `IDs:  CVE:<a>  CVE:<b>`; an id that isn't CVE-shaped prints as it is written. */
function idsSpans(ids) {
    const spans = [span('IDs:  ', 'note')];
    ids.forEach((raw, i) => {
        const text = word(raw);
        const gap = i ? '  ' : '';
        const mark = /^CVE-\d{4}-\d+$/i.test(text) ? `${gap}CVE:` : gap;
        if (mark) spans.push(span(mark));
        spans.push(span(text));
    });
    return spans;
}

/**
 * The script a finding reports under: the mission's own id, else one named for the printed service
 * word, as a real script is named for its protocol. It names no class while the kind is hidden.
 */
function scriptId(finding, service, advisory = null) {
    const written = finding?.cli?.script;
    if (typeof written === 'string' && written.trim()) return findingCli(finding, service, advisory).script;
    return findingCli({ ...finding, cli: {} }, { name: serviceName(service) }).script;
}

const verdictHeading = (finding) => (stateWord(finding).startsWith('NOT') ? 'NOT VULNERABLE:' : 'VULNERABLE:');

/**
 * A finding's authored lines as its entry prints them. The entry has its own `State:` and `Disclosure date:`, so a
 * line that is only a `Disclosed:` date is always left out (on an entry with no number it would show a date with no
 * advisory, and tell the kind of a finding whose kind is hidden), and a `State:` label is taken off the words after it.
 */
function authoredLines(cli) {
    return (cli.output || [])
        .filter(l => !/^\s*Disclosed:\s*\d{4}-\d\d-\d\d\.?\s*$/.test(l))
        .map(l => (typeof l === 'string' ? l.replace(/^\s*State:\s*(\S)/, (all, first) => first.toUpperCase()) : l));
}

/** One finding's entry under its script, as `[mark, ...spans]` rows; the script block adds the margin. */
function entryRows(finding, service, advisory = null) {
    const cli = findingCli(finding, service, advisory);
    const summary = findingText(finding, findingSummary(finding), advisory);
    const out = [
        ['  ', span(cli.title)],
        ['    ', span('State: ', 'note'), span(stateWord(finding))]
    ];
    if (cli.advisories?.length) out.push(['    ', ...idsSpans(cli.advisories)]);
    if (finding.severity) out.push(['    ', span('Risk factor: ', 'note'), span(severityWord(finding.severity))]);
    if (summary) out.push(['      ', span(summary)]);
    for (const l of authoredLines(cli)) out.push(['        ', span(l)]);
    if (cli.disclosure) out.push(['    ', span('Disclosure date: ', 'note'), span(cli.disclosure)]);
    out.push(['    ', span('Extra information:', 'note')]);
    out.push(['      ', span('finding '), span(word(finding.alias))]);
    // A reference only for an id that can stand in an address as it is
    const id = word(cli.advisories?.[0]);
    if (/^[A-Za-z0-9-]{1,40}$/.test(id)) {
        out.push(['    ', span('References:', 'note')]);
        out.push(['      ', span('https://advisories.example/', 'note'), span(id)]);
    }
    return out;
}

/** The script blocks for a port: one header per script id, its entries under it, `|_` on its last line. */
function scriptLines(findings, service, advisory = null) {
    const scripts = new Map();
    for (const f of findings) {
        const key = scriptId(f, service, advisory);
        if (!scripts.has(key)) scripts.set(key, []);
        scripts.get(key).push(f);
    }
    const out = [];
    for (const [script, entries] of scripts) {
        const rows = [];
        let heading = '';
        for (const f of entries) {
            const next = verdictHeading(f);
            if (next !== heading) rows.push(['  ', span(next)]);
            heading = next;
            rows.push(...entryRows(f, service, advisory));
        }
        out.push(line(span('| ', 'note'), span(`${script}: `, 'head')));
        rows.forEach(([indent, ...spans], i) => {
            out.push(line(span(`${i === rows.length - 1 ? '|_' : '| '}${indent}`, 'note'), ...spans));
        });
    }
    return out;
}

function checkResult(offer, answer, view, env) {
    const ids = own(offer.ids);
    const hostId = word(answer.hostId ?? ids.hostId);
    const wanted = word(answer.service ?? ids.service);
    const service = serviceOf(view, hostId, wanted) || { name: wanted };
    const hosts = hostsOf(view, env, [], null, own(offer.ids).networkId ?? env?.networkId);
    // Only the named port was looked at, so nothing is left out above the table
    const out = [reportLine(hosts, hostId), upLine(hostId), []];
    if (numbered(service)) {
        out.push(...portTable([[`${word(service.port)}/${serviceCli(service).protocol}`, 'open', serviceName(service), versionOf(service)]], env));
    } else out.push(portlessLine(service));
    const findings = sortFindings(answer.findings);
    if (!findings.length) out.push(plain(NO_FINDINGS_TEXT, 'note'));
    out.push(...scriptLines(findings, service, env?.advisory ?? env?.book?.advisory ?? null));
    out.push(...ending(hosts, hostId, [service], env));
    return out;
}

/**
 * A host scan the server answers `not_needed` (the host runs no services): nmap's report for a machine with every
 * port closed, then our note. A repeat prints the same from the console's record (terminal-format scan.empty).
 */
export function emptyScan(offer, view, env) {
    const hostId = word(own(offer?.ids).hostId ?? offer?.target);
    // No host named: the shared words, as any other refusal
    if (!hostId) return [plain(refusalLine({ success: false, reason: 'not_needed' }), 'bad')];
    const row = rowOf(view, hostId) || {};
    return [...scanResult(offer, { host: { ...row, id: hostId, services: [] } }, view, env), plain(NOTHING_TO_ATTACK_TEXT, 'note')];
}

/**
 * A line nmap refuses before anything is sent (the grammar picks `kind`): nmap's own error, then our hint.
 * `args`: `flag` (flag, missing), `name` and `machines` (name), `value` (ports).
 */
export function refusedLine(kind, args, env) {
    const a = own(args);
    switch (kind) {
        case 'flag': return errors.unknownFlag(a.flag);
        case 'missing': return errors.missingArgument(a.flag);
        case 'noTarget': return errors.noTarget(env);
        case 'name': return errors.unknownName(a.name, a.machines, env);
        case 'ports': return errors.badPortList(a.value, env);
        case 'down': return errors.hostDown(env);
        case 'nohost': return errors.noHostUp(env, a.pn === true);
        default: return [];
    }
}

/** A host the server says is off: nmap's host-down report (its start line is printed already), then the words both views share. */
function hostDownResult(answer, env) {
    const report = errors.hostDown(env).slice(1, -1);
    return [...report, ...failure(answer).map(line => line.map(s => ({ ...s, cls: 'note' })))];
}

export function result(offer, answer, view, mode, env) {
    if (offer?.action === 'scan' && answer?.success === false && answer.reason === 'not_needed') return emptyScan(offer, view, env);
    if (offer?.action === 'scan' && answer?.success === false && answer.reason === 'not_responding') return hostDownResult(answer, env);
    const failed = failure(answer);
    if (failed) return failed;
    if (offer?.action === 'sweep' && answer.network && typeof answer.network === 'object') return sweepResult(offer, answer, view, env);
    if (offer?.action === 'scan' && answer.host && typeof answer.host === 'object') return scanResult(offer, answer, view, env);
    if (offer?.action === 'check' && Array.isArray(answer.findings)) return checkResult(offer, answer, view, env);
    return [plain(REQUEST_FAILED_TEXT, 'bad')];
}
