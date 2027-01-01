/**
 * THE FRAMEWORK'S `route`
 * =======================
 * `route` (and `route print`), `route add|remove|del <subnet> [netmask] <gateway>` (or <subnet>/<bits>),
 * `route get <address>` and `route flush`, in the real console's wording (metasploit-framework,
 * lib/msf/ui/console/command_dispatcher/core.rb, cmd_route and cmd_route_help).
 *
 * The console keeps NO record of routes. The game routes a network the view draws through a host
 * (`via.hostId`, not locked) while a session on that host lives: those are the routes `print` lists,
 * and the only ones. `add` of one of them answers as the real tool does for a route it already holds;
 * anything else gets one of our notes and changes nothing. A subnet the view doesn't show answers the
 * same whether it is made up or hidden, so nothing here tells the player a network exists.
 *
 * Pure: words and a view in, lines out. No page, no saved state, no time, no chance, nothing sent.
 * A line is an array of spans `{ text, cls? }`; our own notes are in parentheses with cls 'note'.
 */
import { bridgeAddress, ipv4 } from './host-address.js';
import { numberedSessions } from '../terminal-grammar.js';
import { cleanText, clipField } from './clean-text.js';
import { helpPage } from './help-pages.js';

// The real tool's words
const TABLE_HEAD = 'IPv4 Active Routing Table';
const COLUMNS = Object.freeze(['Subnet', 'Netmask', 'Gateway']);
const GATEWAY = 'Session <n>';
const NO_ROUTES = '[*] There are currently no routes defined.';
const NO_V6 = '[*] There are currently no IPv6 routes defined.';
const MISSING = '[-] Missing arguments to route <action>.';
const NOT_A_SESSION = '[-] Not a session: <gateway>';
const BAD_GATEWAY = '[-] Invalid gateway';
const EXISTS = '[*] Route already exists';
const NOT_FOUND = '[*] Route not found';
const NEED_ADDRESS = '[-] You must supply an IP address.';
const ROUTES_THROUGH = '<target> routes through: <gateway>';
const LOCAL = 'Local';

// Ours: always in parentheses, always the note class
const NOTE_SET_UP = '(this console sets up this route when the session opens)';
const NOTE_OTHER = '(session <n> carries this route: the console set it up. Nothing was added)';
const NOTE_LOCAL = '(this console keeps no routes of its own: nothing was added)';
const NOTE_UNSHOWN = '(this console sets up its routes itself as sessions open: nothing was added)';
const NOTE_STAYS = '(the route stays while its session lives: nothing was removed)';
const NOTE_STAY_ALL = '(the routes stay while their sessions live: nothing was removed)';
const NOTE_IPV4 = '(use an IPv4 subnet and mask: 192.168.0.0 255.255.255.0 or 192.168.0.0/24)';

/** Columns as the real table sets them: Subnet and Netmask 17 wide, two spaces between, indent 3. */
const INDENT = '   ';
const WIDTH = 17;
const PAD = '  ';

const isObj = (o) => o !== null && typeof o === 'object';
const str = (v) => (typeof v === 'string' && v !== '' ? v : null);
const fill = (t, values) => t.replace(/<(\w+)>/g, (m, k) => (Object.prototype.hasOwnProperty.call(values, k) ? String(values[k]) : m));
const dotted = (n) => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');
const maskOf = (bits) => dotted(2 ** 32 - 2 ** (32 - bits));
const echo = (v) => clipField(cleanText(v));

const plain = (text) => [{ text }];
const note = (text) => [{ text, cls: 'note' }];
function bracketed(text) {
    const m = /^\[([*+-])\]\s?(.*)$/.exec(text);
    if (!m) return plain(text);
    return [{ text: `[${m[1]}]`, cls: { '*': 'note', '+': 'ok', '-': 'bad' }[m[1]] }, { text: ` ${m[2]}` }];
}

/**
 * The routes the game holds now, `{ subnet, netmask, number, netId }`, by session number then subnet:
 * one per network the view draws through a host (not the own network, not locked) whose session lives.
 */
export function activeRoutes(view) {
    if (!isObj(view)) return [];
    const ownNet = str(view.network?.id);
    let live;
    try { live = numberedSessions(view).filter(e => !e.kept); } catch (e) { live = []; }
    const out = [];
    for (const b of Array.isArray(view.networks) ? view.networks : []) {
        if (!isObj(b) || !str(b.id) || b.id === ownNet || !isObj(b.via) || b.via.locked === true || !str(b.via.hostId)) continue;
        const s = live.find(e => e.row?.id === b.via.hostId);
        if (!s || out.some(r => r.netId === b.id)) continue;
        const a = bridgeAddress(b.id, b.via.hostId, view, null);
        if (!a) continue;
        out.push(Object.freeze({ subnet: a.network, netmask: maskOf(a.prefix), number: s.number, netId: b.id }));
    }
    return out.sort((x, y) => x.number - y.number || ipv4(x.subnet) - ipv4(y.subnet));
}

/** The `route print` lines. */
export function printLines(view) {
    const routes = activeRoutes(view);
    if (!routes.length) return [bracketed(NO_ROUTES)];
    const row = (a, b, c) => plain(`${INDENT}${a.padEnd(WIDTH)}${PAD}${b.padEnd(WIDTH)}${PAD}${c}`);
    return [
        plain(''),
        plain(TABLE_HEAD), plain('='.repeat(TABLE_HEAD.length)), plain(''),
        row(...COLUMNS), row(...COLUMNS.map(c => '-'.repeat(c.length))),
        ...routes.map(r => row(r.subnet, r.netmask, fill(GATEWAY, { n: r.number }))),
        plain(''),
        bracketed(NO_V6)
    ];
}

const isDotted = (w) => typeof w === 'string' && /^\d{1,3}(\.\d{1,3}){3}$/.test(w) && ipv4(w) !== null;
// Rex::Socket.is_ip_addr? also takes IPv6: the parse follows the real one, and an IPv6 word gets our note
const isAddress = (w) => isDotted(w) || (typeof w === 'string' && /^[0-9a-f:]+$/i.test(w) && w.includes(':') && w.split(':').length > 2);
const contiguous = (n) => { const inv = (2 ** 32 - 1 - n); return (inv & (inv + 1)) === 0; };

/** add / remove / del: the real parse, then our answer. */
function change(view, action, words) {
    const w = [...words];
    const first = w.shift();
    let subnet = first;
    let bits;
    if (typeof first === 'string') [subnet, bits] = first.split('/');
    let netmask;
    if (isAddress(w[0])) netmask = w.shift();
    else if (isAddress(subnet)) netmask = bits === undefined ? '32' : bits;
    if (netmask === undefined) netmask = w.shift();
    const gateway = w.shift();
    if (!str(subnet) || netmask === undefined || gateway === undefined) return [bracketed(fill(MISSING, { action: echo(action) }))];
    const live = (() => { try { return numberedSessions(view).filter(e => !e.kept); } catch (e) { return []; } })();
    let number = null;
    if (/local/i.test(gateway)) number = 'local';
    else if (/^(-1|[0-9]+)$/.test(gateway)) {
        const s = gateway === '-1' ? live[live.length - 1] : live.find(e => String(e.number) === String(Number(gateway)));
        if (!s) return [bracketed(fill(NOT_A_SESSION, { gateway: echo(gateway) }))];
        number = s.number;
    } else return [bracketed(BAD_GATEWAY)];
    // the mask: a dotted word, or bits (from the /, or 32 for a bare address)
    let mask = null;
    if (isDotted(netmask)) mask = ipv4(netmask);
    else if (/^\d{1,2}$/.test(String(netmask)) && Number(netmask) >= 0 && Number(netmask) <= 32) mask = ipv4(Number(netmask) === 0 ? '0.0.0.0' : maskOf(Number(netmask)));
    if (!isDotted(subnet) || mask === null || !contiguous(mask)) return [note(NOTE_IPV4)];
    const held = activeRoutes(view).find(r => ipv4(r.subnet) === ipv4(subnet) && ipv4(r.netmask) === mask);
    // remove: only the route as print lists it (subnet, mask and its session) is found
    if (action !== 'add') return held && held.number === number ? [note(NOTE_STAYS)] : [bracketed(NOT_FOUND)];
    if (number === 'local') return [note(NOTE_LOCAL)];
    if (!held) return [note(NOTE_UNSHOWN)];
    if (held.number === number) return [bracketed(EXISTS), note(NOTE_SET_UP)];
    return [note(fill(NOTE_OTHER, { n: held.number }))];
}

/** `route get <target>`: the session whose route holds the address, else Local. */
function get(view, words) {
    if (!words.length) return [bracketed(NEED_ADDRESS)];
    const target = words[0];
    const n = isDotted(target) ? ipv4(target) : null;
    const hit = n === null ? null : activeRoutes(view).find(r => {
        const m = ipv4(r.netmask);
        const size = 2 ** 32 - m;
        return n - (n % size) === ipv4(r.subnet);
    });
    return [plain(fill(ROUTES_THROUGH, { target: echo(target), gateway: hit ? fill(GATEWAY, { n: hit.number }) : LOCAL }))];
}

/** The lines of `route <words...>`. Nothing is sent and nothing is kept. */
export function route(view, words) {
    const w = (Array.isArray(words) ? words : []).map(x => String(x ?? ''));
    const action = w.length ? w[0] : 'print';
    const rest = w.slice(1);
    switch (action) {
        case 'add': case 'remove': case 'del': return change(view, action, rest);
        case 'get': return get(view, rest);
        case 'flush': return activeRoutes(view).length ? [note(NOTE_STAY_ALL)] : [];
        case 'print': return printLines(view);
        // anything else (route -h included) prints the help page, as the real tool does
        default: return helpPage('route');
    }
}

/** Every fixed string this module can print. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze([
    TABLE_HEAD, ...COLUMNS, GATEWAY, NO_ROUTES, NO_V6, MISSING, NOT_A_SESSION, BAD_GATEWAY, EXISTS, NOT_FOUND,
    NEED_ADDRESS, ROUTES_THROUGH, LOCAL, NOTE_SET_UP, NOTE_OTHER, NOTE_LOCAL, NOTE_UNSHOWN, NOTE_STAYS, NOTE_STAY_ALL,
    NOTE_IPV4
]);
