/**
 * TERMINAL GRAMMAR (Ops S6 unit 09)
 * =================================
 *
 * What a line typed in the Terminal skin means. Pure: it imports only ops-model.js,
 * view-texts.js, view-controls.js and cli-gen/defaults.js, touches no DOM, storage or clock, and
 * imports no generator. It resolves a line only to an offer that is in the current offer list;
 * a line that names anything else sends nothing.
 *
 * `parse(line, offers, view, mode)` returns one of
 *
 *   { kind: 'offer',   offer, notes, before?, mode? }  one offer from the list; `notes` are note
 *                                                       lines (strings) to print before it is sent
 *   { kind: 'local',   name, args, before?, mode? }    sends nothing; another module draws it
 *   { kind: 'message', lines }                         an answer that sends nothing; `lines` is an
 *                                                       array of plain strings (empty: do nothing)
 *
 * `before` (extra to the brief) holds the earlier local results of a `;` line, to draw first.
 * `mode` is present when the line changed the mode: { prompt: 'shell' | 'msf', module, technique }
 * (`module` is a finding id, kept inside the mode and never printed). A line that carries its own
 * prompt mark (`$` or `msf >`) never sets `mode`.
 *
 * Local names and their `args`:
 *   help { verb: string | null }          show {}                clear {}
 *   exit {} (with `mode` shell when it leaves the framework; without `mode` it closes the terminal)
 *   panels {}                             msfconsole {} (mode msf)      back {} (module cleared)
 *   msf.search { word }                   msf.use { findingId, alias, module } (module selected)
 *   msf.info { findingId, alias }         msf.options { findingId, alias }
 *   msf.set { name: 'TECHNIQUE', value }  msf.unset { name: 'TECHNIQUE' }
 *   msf.sessions {}                       sweep.listed { networkId, block, rows }
 *   msf.hosts {}  msf.services {}  msf.vulns {}  msf.creds {}   (listings of what was found; creds is read by the renderer)
 */
import {
    findFinding, rowFindings, techniqueList, isHostRow, refusalText
} from './ops-model.js';
import {
    REMOTE_OFF_TEXT, NOT_RESPONDING_TEXT, NO_ROUTE_TEXT, SHARE_LOCKED_TEXT
} from './view-texts.js';
import { CONTROLS, hostAction, resourceAction } from './view-controls.js';
import { findingCli, serviceCli, hostTarget, hostName, shownWord, networkWord, serviceWord } from './cli-gen/defaults.js';
import { serviceKind, ofKind } from './attack-fit.js';
import { orderedAttacks } from './attack-order.js';
import { realismFor, fill as fillRealism, slug } from './realism/index.js';

// ---------------------------------------------------------------------------------------------
// Fixed texts
// ---------------------------------------------------------------------------------------------

const T = Object.freeze({
    ONE_ACTION: 'One action at a time.',
    ONE_TARGET: 'One target at a time in this simulation.',
    PIPES: 'Pipes and redirects are not part of this simulation.',
    WAITING: 'Still waiting for the last answer.',
    TOO_LONG: 'That line is too long.',
    NMAP_FILE: 'Reading targets from a file is not part of this simulation.',
    NMAP_SN_HOST: '-sn only finds hosts. Use nmap -sV <host> to list its services.',
    NMAP_VERSIONS: 'Versions are listed per host: nmap -sV <host>.',
    NMAP_P_IGNORED: 'The version scan lists every service here; -p is ignored.',
    NMAP_PROTOCOL: '<port> is a <protocol> port here.',
    NMAP_IGNORED: 'Ignored in this simulation: <flag>',
    NOT_SENT: 'Nothing was sent. Not read here: <words>',
    ON_ITS_OWN: 'Type <verb> on its own.',
    PICK_TARGET: 'Type set RHOSTS <host> to pick the target, then <verb> on its own.',
    NMAP_NO_TARGET: 'Name a target: nmap -sV <host>.',
    NAME_PORT: 'Name a port with -p:',
    NAME_SERVICE: 'Name a service or port:',
    NO_SERVICES: 'No service is listed on <host>. Scan it first.',
    SELECT_MODULE: 'Select a module first: use <module>',
    NO_MODULE: 'No such module. Try search.',
    PICK_NUMBER: 'More than one module has that name. Use its number: <ids>',
    RHOSTS_RPORT: 'RHOSTS and RPORT come from the scan. Set them to another host or port to move the module there.',
    NO_OPTION: 'No such option in this simulation. Type show options.',
    NO_TECHNIQUE: 'There is no TECHNIQUE option: the module is the attack. Pick another with search and use.',
    NO_HOST: 'No host <host> is listed. Type hosts or search.',
    NOT_ON_HOST: '[-] No <product> finding is listed on <host>. Check it first: db_nmap -sV --script vuln -p <port> <host>',
    NOT_ON_PORT: '[-] Nothing on <host> port <port> takes this module.',
    WHICH_PORT: 'More than one service on <host> takes this module. Set RPORT: <ids>',
    NO_SESSION_NUMBER: 'No session <n>. Type sessions to list them.',
    VALUE_NEEDED: 'Give a value: set <name> <value>',
    NOT_PART: 'Not part of this simulation.',
    SHOW_FORM: 'Not part of this simulation. Type show options.',
    SESSIONS_FORM: 'Type sessions or sessions -i <n>.',
    HOLD_NONE: 'You have no attacks yet.',
    USE_FORM: 'Use a held technique on a finding: use <technique> on <alias>',
    OPENING_SIGNIN: 'Opening the sign-in screen for <host>...',
    TECHNIQUES_HELD_WORDS: 'Words you can use: <ids>',
    TECHNIQUES_HELD: 'Not a card you hold. Type one of these words: <ids>',
    WORKS_ON: '<verb> works on: <ids>',
    NOTHING_TO: 'Nothing to <verb> here.',
    COULD_BE: 'Could be: <ids>',
    MORE_THAN_ONE: 'More than one matches: <ids>',
    NAME_NETWORK: 'Name a network: <ids>',
    NO_NETWORK: 'No network is listed here.',
    UNKNOWN: 'Unknown command. Did you mean <verb>?',
    UNKNOWN_WORD: 'Unknown command: <word>.',
    TRY_HELP: 'Type help to list the commands.',
    MSF_ONLY: '<verb> works inside the framework console. Type msfconsole first.',
    PING: 'ping is not part of this simulation. To find machines: nmap -sn <range>',
    PAYLOADS: 'Payloads are chosen for you here. In a module, type run.',
    SHOW_SHELL: 'Type show on its own to list this network. Module options are inside msfconsole.',
    TRY_SERVICES: 'Type services to see the ports.',
    NO_UNPLUG: 'There is no box to unplug here.',
    HAVE_SESSION: 'You hold a session on <host>. Use open <host>.',
    NO_SESSION: 'No session is held on <host>. Use signin <host>.',
    LOCKED_SESSION: 'That session is locked. Use signin <host>.',
    SCAN_FIRST: 'Scan <host> first.',
    NOT_ON_OFFER: 'Not on offer right now.',
    USE_LOOK: 'Use look <id> for that.',
    USE_OPEN: 'Use open <id> for that.',
    HELP_HEAD_SHELL: 'Commands (the game verbs always work):',
    HELP_HEAD_MSF: 'Framework commands (the game verbs also work):',
    HELP_NMAP_FORMS: 'nmap [flags] <target>: a network id or range sweeps; a host id or address scans; add --script <name> to check one service (name it with -p).',
    HELP_NMAP_VALUE: 'Flags that take a value: -p, --script, -oN, -oX, -oG, -oA, --top-ports, --min-rate, --max-retries, -e.',
    HELP_NMAP_KNOWN: 'Flags accepted and ignored: -sS, -sT, -sU, -sV, -sC, -A, -O, -Pn, -n, -v, -vv, -T0 to -T5, -sn.',
    HELP_CHECK_SHELL: 'check <host> <service or port>: look for weaknesses in one service. Inside msfconsole, check finds out whether the selected module is real.',
    HELP_CHECK_MSF: 'check: find out whether the selected module\'s finding is real (the game verb confirm does the same). In this console, check tests the finding; a real module\'s check looks for its own flaw. Outside msfconsole, check <host> <service or port> looks for weaknesses in one service.',
    HELP_USE_SHELL: 'use <technique> on <alias>: try a technique you hold on a finding (run is the same). Type the card\'s name, as the techniques list shows it. Inside msfconsole, use selects a module.',
    HELP_USE_MSF: 'use <module or number>: select a module (one of your attacks aimed at one finding). Outside msfconsole, use <technique> on <alias> tries a technique.',
    HELP_RUN: 'run (or exploit): run the selected module. An untested finding is checked first; a false one stops there.',
    HELP_SEARCH: 'search [word]: list the modules. A word can be a product, a host or a finding.',
    HELP_INFO: 'info: describe the selected module, its finding and its references.',
    HELP_SET: 'set <option> <value>: RHOSTS or RPORT moves the module to another host or port; SESSION picks a session; the rest are labels.',
    HELP_UNSET: 'unset <option>: put an option back as it was.',
    HELP_SESSIONS: 'sessions: list the sessions you hold. sessions -i <number> opens one.',
    HELP_BACK: 'back: leave the selected module.',
    HELP_SHOW_SHELL: 'show: list what is on this network.',
    HELP_SHOW_MSF: 'show options: list the module options.',
    HELP_CLEAR: 'clear: clear the screen.',
    HELP_EXIT: 'exit: leave this console (quit is the same).',
    HELP_PANELS: 'panels: switch to the Panels look.',
    HELP_HELP: 'help [verb]: list the commands, or describe one.',
    HELP_MSFCONSOLE: 'msfconsole: start the framework console.',
    HELP_NMAP: 'nmap: the scanner. Type help nmap for its flags.',
    HELP_DB_NMAP: 'db_nmap: nmap from inside the console; it saves what it finds for hosts, services and vulns.',
    HELP_HOSTS: 'hosts: the machines you have found.',
    HELP_SERVICES: 'services: the services your scans listed.',
    HELP_VULNS: 'vulns: the vulnerabilities your checks found.',
    HELP_CREDS: 'creds: the passwords you hold, as your Captured passwords list shows them.',
    HELP_DESKTOP: 'desktop [n]: open the desktop of session n.',
    NO_SESSION_YET: 'No session held yet. Run a module that opens one.',
    WHICH_SESSION: 'More than one session. Name one: desktop <ids>'
});

/** Every fixed answer and note this grammar can return (templates keep `<...>` markers). */
export const GRAMMAR_TEXT = Object.freeze(Object.values(T));

const fill = (template, values = {}) => template.replace(/<([a-z]+)>/g, (m, k) => (k in values ? String(values[k]) : m));
const message = (...lines) => ({ kind: 'message', lines });

// ---------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------

const MAX_LINE = 1000;
const norm = (s) => String(s ?? '').toLowerCase();
const isObj = (o) => o !== null && typeof o === 'object';
const str = (v) => (typeof v === 'string' && v !== '' ? v : null);
const plain = (rows) => (Array.isArray(rows) ? rows : []).filter(r => isObj(r) && typeof r.id === 'string' && r.id !== '');
const unique = (list) => [...new Set(list)];
const joinIds = (ids) => {
    const list = unique(ids);
    return list.length > 20 ? `${list.slice(0, 20).join(', ')}, ...` : list.join(', ');
};
/** Printable echo of a typed word: no control characters, short. */
const safeEcho = (s) => String(s).replace(/[^ -~]/g, '?').slice(0, 20);
/** The same for what a line had ignored or refused: long enough that the player sees all of it. */
const safeWords = (s) => {
    const text = String(s).replace(/[^ -~]/g, '?');
    return text.length > 80 ? `${text.slice(0, 77)}...` : text;
};

const SHELL_MODE = Object.freeze({ prompt: 'shell', module: null, technique: null });

/** A mode with every field: prompt, module (finding id), technique (attack id), session (a number as typed) and opts (label options). */
function normMode(mode) {
    const opts = {};
    if (isObj(mode?.opts)) for (const [k, v] of Object.entries(mode.opts)) if (typeof v === 'string') opts[k] = v;
    return {
        prompt: mode?.prompt === 'msf' ? 'msf' : 'shell',
        module: str(mode?.module),
        technique: str(mode?.technique),
        session: str(mode?.session),
        opts
    };
}
const sameMode = (a, b) => JSON.stringify(normMode(a)) === JSON.stringify(normMode(b));

// ---------------------------------------------------------------------------------------------
// What the view lists
// ---------------------------------------------------------------------------------------------

/** Blocks and rows of a view, as the offers see them: { nets, rows }. */
function collectView(view) {
    const v = isObj(view) ? view : {};
    const ownId = str(v.network?.id);
    const nets = (Array.isArray(v.networks) ? v.networks : []).filter(b => isObj(b) && typeof b.id === 'string' && b.id !== '')
        .map(b => ({ id: b.id, range: str(b.range) ?? str(b.cli?.range), block: b, down: b.route === 'down', rows: plain(b.hosts) }));
    if (ownId && !nets.some(n => n.id === ownId)) nets.push({ id: ownId, range: null, block: null, down: false, rows: plain(v.hosts) });
    const own = nets.find(n => n.id === ownId && !n.down) || null;
    const rows = [];
    for (const n of nets) for (const row of n.rows) rows.push({ row, block: n.block, down: n.down });
    for (const row of plain(v.hosts)) {
        if (own && own.rows.some(r => r.id === row.id)) continue;
        rows.push({ row, block: own?.block ?? null, down: false });
    }
    return { nets, rows };
}

/** Every listed finding with a typeable alias, once each, in view order, with its row and service. */
function listedFindings(view) {
    const { rows } = collectView(view);
    const seen = new Set();
    const out = [];
    for (const e of rows) {
        if (e.down) continue;
        const services = Array.isArray(e.row.services) ? e.row.services : [];
        for (const finding of rowFindings(e.row)) {
            if (seen.has(finding.id)) continue;
            seen.add(finding.id);
            const alias = str(finding.alias);
            if (!alias) continue;
            const service = services.find(s => s && s.name === finding.service) || { name: finding.service };
            out.push({ finding, alias, row: e.row, service });
        }
    }
    return out;
}

/**
 * The fill values of a module (realism/fill.js): host, port, product, version, kind, advisory, user.
 * Everything comes from the scan; nothing from the finding's kind.
 */
export function moduleValues(m, user = null) {
    const s = m.service || {};
    return {
        host: hostTarget(m.row), port: s.port, product: s.product, version: s.version,
        kind: serviceKind(s, m.row), advisory: m.advisory, user: user ?? m.user, iface: m.iface
    };
}

/**
 * The modules of a view: each held attack that suits a finding's service (attack-order.js orderedAttacks)
 * aimed at that finding, in finding order then the order the map lists them, numbered from 1.
 *   { number, findingId, alias, finding, row, service, attackId, attack, entry, module (path), title, rank,
 *     advisory, disclosure, user, shared (another module has the same path) }
 * Attacks for people (realism `console: false`) make no module. An attack with no realism entry gets a plain path.
 */
export function modulesOf(view) {
    const held = techniqueList(view);
    const out = [];
    for (const f of listedFindings(view)) {
        const cli = findingCli(f.finding, f.service);
        const advisory = cli.advisories.length ? String(cli.advisories[0]) : '';
        // The map's own order (attack-order.js), so `use <number>` counts as the panels do. The view is already
        // masked, so a finding that still has its kind is one whose kind the player can see
        const kindShown = f.finding.kindHidden ? null : new Set([f.finding.id]);
        const { shown, more } = orderedAttacks(view, f.row, f.finding, { kindShown });
        for (const id of [...shown, ...more]) {
            const attack = held.find(t => t.id === id);
            const entry = realismFor(id);
            if (!attack || (entry && entry.console !== true)) continue;
            const userOption = (entry?.options || []).find(o => o.name === 'USERNAME');
            const base = { findingId: f.finding.id, alias: f.alias, finding: f.finding, row: f.row, service: f.service,
                attackId: id, attack, entry, advisory, disclosure: cli.disclosure || '',
                // A wired box listens on its wired interface
                iface: view?.via === 'wifi' ? 'wlan0' : 'eth0',
                // An option value that is itself a placeholder names no account: the fill's plain word stands
                user: userOption && !/[{}]/.test(userOption.value) ? userOption.value : null };
            const values = moduleValues(base);
            out.push({
                ...base,
                // A mission's own id never shows in the path: the attack's name stands for it (shownWord)
                module: fillRealism(entry?.module || `exploit/multi/{proto}/{product_slug}_${slug(shownWord(id, attack.name))}`, values),
                title: fillRealism(entry?.title || attack.name, values),
                rank: entry?.rank || 'normal'
            });
        }
    }
    return out.map((m, i) => ({
        ...m, number: i + 1, shared: out.some(x => x !== m && norm(x.module) === norm(m.module))
    }));
}

/** The selected module of a mode (`module` is its finding id, `technique` its attack id), or null. */
export function moduleOf(view, mode) {
    const md = normMode(mode);
    if (!md.module || !md.technique) return null;
    return modulesOf(view).find(m => m.findingId === md.module && m.attackId === md.technique) || null;
}

/**
 * The options of a module as `show options` lists them: `{ name, value, required, description }`, from the
 * realism entry, with RHOSTS and RPORT from the scan, label values the player set in `mode.opts`, and
 * SESSION (for a finding that needs a session) from `mode.session`.
 */
export function moduleOptions(m, mode = null) {
    const md = normMode(mode);
    const values = moduleValues(m);
    const rows = (m.entry?.options || [
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' }
    ]).map(o => ({
        name: o.name, required: o.required, description: o.description,
        value: Object.prototype.hasOwnProperty.call(md.opts, o.name) ? md.opts[o.name] : fillRealism(o.value, values)
    }));
    const needsSession = Array.isArray(m.finding?.needs) && m.finding.needs.some(n => n && n.kind === 'session');
    if (needsSession) rows.push({ name: 'SESSION', value: md.session ?? '', required: 'yes', description: 'Session to run in' });
    return rows;
}

// ---------------------------------------------------------------------------------------------
// Resolving a typed word
// ---------------------------------------------------------------------------------------------

/**
 * One typed word against a list of entities { ids, exacts, offered, label, status() }.
 * Order: an exact match among the offered, then an exact match among the listed but not offered
 * (its status text), then a unique prefix among the offered (`ids` only; `exacts` match whole).
 */
function resolveWord(token, ents) {
    const t = norm(token);
    const exact = (e) => e.ids.some(k => norm(k) === t) || (e.exacts || []).some(k => norm(k) === t);
    const exactOn = ents.filter(e => e.offered && exact(e));
    if (exactOn.length === 1) return { kind: 'one', ent: exactOn[0] };
    if (exactOn.length > 1) return { kind: 'many', list: exactOn };
    const exactOff = ents.filter(e => !e.offered && exact(e));
    if (exactOff.length === 1) return { kind: 'status', ent: exactOff[0] };
    if (exactOff.length > 1) return { kind: 'many', list: exactOff };
    if (t === '') return { kind: 'none' };
    const pre = ents.filter(e => e.offered && e.ids.some(k => norm(k).startsWith(t)));
    if (pre.length === 1) return { kind: 'one', ent: pre[0] };
    if (pre.length > 1) return { kind: 'ambiguous', list: pre };
    return { kind: 'none' };
}

/** The entity, or the message to answer instead. `verbWord` and `names` build the unlisted answer. */
function lookup(token, ents, verbWord, names = null) {
    const r = resolveWord(token, ents);
    if (r.kind === 'one') return { ent: r.ent };
    if (r.kind === 'status') return { msg: message(r.ent.status()) };
    if (r.kind === 'many') return { msg: message(fill(T.MORE_THAN_ONE, { ids: joinIds(r.list.map(e => e.label)) })) };
    if (r.kind === 'ambiguous') return { msg: message(fill(T.COULD_BE, { ids: joinIds(r.list.map(e => e.ids[0])) })) };
    const list = names ?? ents.filter(e => e.offered).map(e => e.ids[0]);
    return { msg: message(list.length ? fill(T.WORKS_ON, { verb: verbWord, ids: joinIds(list) }) : fill(T.NOTHING_TO, { verb: verbWord })) };
}

// ---------------------------------------------------------------------------------------------
// The verbs
// ---------------------------------------------------------------------------------------------

const GAME_VERBS = ['sweep', 'scan', 'confirm', 'signin', 'open', 'look', 'unplug'];
const SHELL_VERBS = Object.freeze([...GAME_VERBS.slice(0, 2), 'check', ...GAME_VERBS.slice(2), 'use', 'nmap', 'msfconsole', 'help', 'show', 'clear', 'exit', 'panels']);
const MSF_VERBS = Object.freeze([...GAME_VERBS, 'nmap', 'db_nmap', 'hosts', 'services', 'vulns', 'check', 'use', 'run', 'search', 'info', 'set', 'unset',
    'sessions', 'desktop', 'creds', 'show', 'back', 'help', 'clear', 'exit', 'panels']);
const ALIASES = Object.freeze({
    shell: Object.freeze({ login: 'signin', connect: 'signin', ls: 'show', run: 'use', quit: 'exit' }),
    msf: Object.freeze({ login: 'signin', connect: 'signin', ls: 'show', exploit: 'run', quit: 'exit' })
});

const verbsOf = (prompt) => (prompt === 'msf' ? MSF_VERBS : SHELL_VERBS);

function editDistance(a, b) {
    const x = a.slice(0, 24);
    const y = b.slice(0, 24);
    let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
    for (let i = 1; i <= x.length; i++) {
        const cur = [i];
        for (let j = 1; j <= y.length; j++) {
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
        }
        prev = cur;
    }
    return prev[y.length];
}

/** A typed verb to its canonical verb: { verb } or { msg }. */
function resolveVerb(token, prompt, { allowNmap = false } = {}) {
    const t = norm(token);
    const verbs = allowNmap && !verbsOf(prompt).includes('nmap') ? [...verbsOf(prompt), 'nmap'] : verbsOf(prompt);
    const aliases = ALIASES[prompt];
    if (verbs.includes(t)) return { verb: t };
    if (Object.prototype.hasOwnProperty.call(aliases, t)) return { verb: aliases[t] };
    if (prompt !== 'msf' && (MSF_VERBS.includes(t) || t === 'exploit')) return { msg: message(fill(T.MSF_ONLY, { verb: t })) };
    if (t === 'ping') return { msg: message(T.PING) };
    const pre = unique([
        ...verbs.filter(v => t !== '' && v.startsWith(t)),
        ...Object.keys(aliases).filter(a => t !== '' && a.startsWith(t)).map(a => aliases[a])
    ]);
    // A move that ends the trip needs its whole verb: a short form is refused, not run.
    if (pre.length === 1 && (pre[0] === 'unplug' || pre[0] === 'exit')) return { msg: message(fill(T.UNKNOWN, { verb: pre[0] })) };
    if (pre.length === 1) return { verb: pre[0] };
    if (pre.length > 1) return { msg: message(fill(T.COULD_BE, { ids: pre.join(', ') })) };
    let best = verbs[0];
    let bestD = Infinity;
    for (const v of verbs) {
        const d = editDistance(t, v);
        if (d < bestD) { bestD = d; best = v; }
    }
    // Nothing near it: say what was typed, and where the list is
    if (bestD > 2) return { msg: message(fill(T.UNKNOWN_WORD, { word: safeEcho(token) }), T.TRY_HELP) };
    return { msg: message(fill(T.UNKNOWN, { verb: best })) };
}

// ---------------------------------------------------------------------------------------------
// State of one parse
// ---------------------------------------------------------------------------------------------

function makeState(offers, view, mode) {
    const listed = collectView(view);
    return {
        offers: Array.isArray(offers) ? offers.filter(isObj) : [],
        view: isObj(view) ? view : {},
        listed,
        mode: normMode(mode),
        prefixed: false,
        modules: modulesOf(view)
    };
}

const offersOf = (st, action) => st.offers.filter(o => o.action === action);
const rowEntry = (st, id) => st.listed.rows.filter(e => e.row.id === id);

function offerResult(st, offer, notes = []) {
    if (offer.pending) return message(T.WAITING);
    return { kind: 'offer', offer, notes: notes.slice() };
}

/** The status sentence of a host row for a verb that has no offer. */
function hostStatus(verb, e) {
    const { row } = e;
    if (e.down || e.block?.route === 'down') return NO_ROUTE_TEXT;
    if (row.responding === false) return NOT_RESPONDING_TEXT;
    const action = row.kind === 'pc' ? hostAction(row) : null;
    const id = hostName(row);
    if (verb === 'signin') {
        if (action === 'off') return REMOTE_OFF_TEXT;
        if (action === 'open') return fill(T.HAVE_SESSION, { host: id });
    }
    if (verb === 'open') {
        if (action === 'off') return REMOTE_OFF_TEXT;
        if (action === 'locked') return fill(T.LOCKED_SESSION, { host: id });
        return fill(T.NO_SESSION, { host: id });
    }
    if (verb === 'check' && row.scanned !== true) return fill(T.SCAN_FIRST, { host: id });
    return refusalText('not_needed');
}

/** The status sentence of a resource row for a verb that has no offer. */
function resourceStatus(verb, row) {
    const action = resourceAction(row);
    if (action === 'locked') return SHARE_LOCKED_TEXT;
    if (verb === 'open') return fill(T.USE_LOOK, { id: hostName(row) });
    return fill(T.USE_OPEN, { id: hostName(row) });
}

/** The status sentence of a listed finding that has no offer for a verb. */
function findingStatus(st, f) {
    const e = rowEntry(st, f.row.id)[0];
    if (e && (e.down || e.block?.route === 'down')) return NO_ROUTE_TEXT;
    if (f.row.responding === false) return NOT_RESPONDING_TEXT;
    if (f.finding.status === 'confirmed') return refusalText('not_needed');
    if (f.finding.status === 'false') return refusalText('false_positive');
    return T.NOT_ON_OFFER;
}

// ---------------------------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------------------------

function hostEnts(st, verb, action, kinds) {
    const ents = [];
    for (const e of st.listed.rows) {
        const { row } = e;
        if (!kinds(row)) continue;
        const offer = st.offers.find(o => o.action === action && (o.ids?.hostId === row.id || o.ids?.resourceId === row.id));
        const exacts = str(row.address) ? [row.address] : [];
        ents.push({
            ids: [...new Set([hostName(row), row.id])], exacts, offered: !!offer, offer, row, label: `${CONTROLS[action].verb} ${hostName(row)}`,
            status: () => [isHostRow(row) ? hostStatus(verb, e) : resourceStatus(verb, row)]
        });
    }
    return ents;
}

function networkEnts(st) {
    return st.listed.nets.map(n => {
        const offer = st.offers.find(o => o.action === 'sweep' && o.ids?.networkId === n.id);
        const word = networkWord(st.view, n.id);
        return {
            ids: unique([word, n.id]), exacts: n.range ? [n.range] : [], offered: !!offer, offer, net: n, label: `sweep ${word}`,
            status: () => [n.down ? NO_ROUTE_TEXT : T.NO_NETWORK]
        };
    });
}

function findingEnts(st, action) {
    const ents = [];
    const seen = new Set();
    for (const e of st.listed.rows) {
        for (const finding of rowFindings(e.row)) {
            const alias = str(finding.alias);
            if (!alias || seen.has(finding.id)) continue;
            const hit = findFinding(st.view, alias);
            if (!hit || hit.finding.id !== finding.id) continue;
            seen.add(finding.id);
            const f = { finding, row: e.row };
            const offer = action === 'confirm' ? st.offers.find(o => o.action === 'confirm' && o.ids?.findingId === finding.id) : null;
            ents.push({
                ids: [alias], exacts: [], offered: action === 'confirm' ? !!offer : true, offer, f,
                label: `${action} ${alias}`, status: () => [findingStatus(st, f)]
            });
        }
    }
    return ents;
}

function techniqueEnts(st) {
    return techniqueList(st.view).map(t => ({ ids: unique([shownWord(t.id, t.name), t.id]), exacts: [], offered: true, label: shownWord(t.id, t.name), tech: t, status: () => [T.NOT_ON_OFFER] }));
}

function moduleEnts(st) {
    return st.modules.map(m => ({ ids: [m.module], exacts: [String(m.number)], offered: true, label: String(m.number), m, status: () => [T.NO_MODULE] }));
}

const heldIds = (st) => techniqueList(st.view).map(t => t.id);

// ---------------------------------------------------------------------------------------------
// commandFor and helpFor
// ---------------------------------------------------------------------------------------------

/** What `use` is given for a module (a finding, and an attack or the first module of the finding): its path, or its number when another module has the same path. */
function moduleName(view, findingId, attackId = null) {
    const m = modulesOf(view).find(x => x.findingId === findingId && (attackId === null || x.attackId === attackId));
    if (!m) return null;
    return m.shared ? String(m.number) : m.module;
}

/** The Terminal line for an offer (a line `parse` reads back to the same offer). */
export function commandFor(offer, view) {
    const o = offer || {};
    const ids = o.ids || {};
    const verb = CONTROLS[o.action]?.verb;
    const named = (id) => hostName(collectView(view).rows.find(e => e.row.id === id)?.row ?? { id });
    switch (o.action) {
        case 'sweep': {
            const net = collectView(view).nets.find(n => n.id === ids.networkId);
            return `nmap -sn ${net?.range ?? networkWord(view, ids.networkId)}`;
        }
        case 'scan': return `nmap -sV ${named(ids.hostId)}`;
        case 'check': {
            const row = collectView(view).rows.find(e => e.row.id === ids.hostId)?.row;
            const service = (Array.isArray(row?.services) ? row.services : []).find(s => s && s.name === ids.service);
            const udp = service && serviceCli(service).protocol === 'udp';
            const port = service && service.port !== undefined && service.port !== null ? ` -p ${service.port}` : '';
            return `nmap -sV --script vuln${udp ? ' -sU' : ''}${port} ${named(ids.hostId)}`;
        }
        case 'confirm': {
            const m = moduleName(view, ids.findingId);
            if (m) return `msf > use ${m}; check`;
            // A finding no held attack suits has no module: the game verb
            const alias = listedFindings(view).find(f => f.finding.id === ids.findingId)?.alias;
            return alias ? `confirm ${alias}` : null;
        }
        case 'use': {
            const m = moduleName(view, ids.findingId, ids.techniqueId);
            if (m) return `msf > use ${m}; run`;
            // A held attack the console lists no module for (it does not suit the service): the game verb
            const alias = listedFindings(view).find(f => f.finding.id === ids.findingId)?.alias;
            const attack = shownWord(ids.techniqueId, techniqueList(view).find(t => t.id === ids.techniqueId)?.name);
            return alias && ids.techniqueId ? `use ${attack} on ${alias}` : null;
        }
        case 'sign-in': return `${verb} ${named(ids.hostId)}`;
        case 'open': return `${verb} ${named(ids.hostId ?? ids.resourceId)}`;
        case 'observe': return `${verb} ${named(ids.resourceId)}`;
        case 'unplug': return verb;
        default: return null;
    }
}

/** The help text for a verb (or the whole list for null) in a mode: an array of lines. */
export function helpFor(verb, mode) {
    const prompt = normMode(mode).prompt;
    const v = verb === null || verb === undefined || verb === '' ? null : String(verb);
    const game = (action) => `${CONTROLS[action].verb}: ${CONTROLS[action].title}`;
    const byVerb = {
        sweep: game('sweep'), scan: game('scan'), confirm: game('confirm'),
        signin: game('sign-in'), open: game('open'), look: game('observe'), unplug: game('unplug'),
        check: prompt === 'msf' ? T.HELP_CHECK_MSF : T.HELP_CHECK_SHELL,
        use: prompt === 'msf' ? T.HELP_USE_MSF : T.HELP_USE_SHELL,
        run: T.HELP_RUN, search: T.HELP_SEARCH, info: T.HELP_INFO, set: T.HELP_SET, unset: T.HELP_UNSET,
        sessions: T.HELP_SESSIONS, back: T.HELP_BACK, show: prompt === 'msf' ? T.HELP_SHOW_MSF : T.HELP_SHOW_SHELL,
        clear: T.HELP_CLEAR, exit: T.HELP_EXIT, panels: T.HELP_PANELS, help: T.HELP_HELP,
        msfconsole: T.HELP_MSFCONSOLE, nmap: T.HELP_NMAP, db_nmap: T.HELP_DB_NMAP, hosts: T.HELP_HOSTS,
        services: T.HELP_SERVICES, vulns: T.HELP_VULNS, creds: T.HELP_CREDS, desktop: T.HELP_DESKTOP
    };
    if (v === null) {
        return [prompt === 'msf' ? T.HELP_HEAD_MSF : T.HELP_HEAD_SHELL, ...verbsOf(prompt).map(x => byVerb[x])];
    }
    if (v === 'nmap' || v === 'db_nmap') return [T.HELP_NMAP_FORMS, T.HELP_NMAP_VALUE, T.HELP_NMAP_KNOWN];
    return byVerb[v] ? [byVerb[v]] : [];
}

// ---------------------------------------------------------------------------------------------
// The game verbs
// ---------------------------------------------------------------------------------------------

function needNoMore(args) { return args.length > 0 ? message(T.ONE_TARGET) : null; }

function sweepListed(net) {
    return { kind: 'local', name: 'sweep.listed', args: { networkId: net.id, block: net.block, rows: net.rows } };
}

function doSweep(st, args) {
    if (args.length > 1) return message(T.ONE_TARGET);
    const ents = networkEnts(st);
    if (!args.length) {
        const on = ents.filter(e => e.offered);
        if (on.length === 1) return offerResult(st, on[0].offer);
        if (on.length > 1) return message(fill(T.NAME_NETWORK, { ids: joinIds(on.map(e => e.ids[0])) }));
        const up = ents.filter(e => !e.net.down);
        if (up.length === 1) return sweepListed(up[0].net);
        return message(up.length ? fill(T.NAME_NETWORK, { ids: joinIds(up.map(e => e.ids[0])) }) : T.NO_NETWORK);
    }
    const hit = networkTarget(args[0], ents);
    if (hit?.listed) return sweepListed(hit.listed);
    if (hit?.msg) return hit.msg;
    const r = lookup(args[0], ents, 'sweep');
    if (r.msg) return r.msg;
    return offerResult(st, r.ent.offer);
}

/** A word that names a listed block with no sweep on offer: { listed } (or { msg } when it is down). */
function networkTarget(token, ents) {
    const r = resolveWord(token, ents);
    if (r.kind !== 'status' || !r.ent.net) return null;
    return r.ent.net.down ? { msg: message(NO_ROUTE_TEXT) } : { listed: r.ent.net };
}

function doHostVerb(st, verb, action, args, kinds) {
    if (args.length > 1) return message(T.ONE_TARGET);
    const ents = hostEnts(st, verb, action, kinds);
    if (!args.length) {
        const names = ents.filter(e => e.offered).map(e => e.ids[0]);
        return message(names.length ? fill(T.WORKS_ON, { verb, ids: joinIds(names) }) : fill(T.NOTHING_TO, { verb }));
    }
    const r = lookup(args[0], ents, verb);
    if (r.msg) return r.msg;
    // The sign-in screen takes over from the Terminal, so say so before it closes
    const notes = verb === 'signin' && r.ent.offer?.action === 'sign-in' ? [fill(T.OPENING_SIGNIN, { host: hostName(r.ent.row) })] : [];
    return offerResult(st, r.ent.offer, notes);
}

const isPc = (row) => row.kind === 'pc';
const isOpenable = (row) => row.kind === 'pc' || row.kind === 'file_share';
const isResource = (row) => !isHostRow(row);

/** The services of one host the check offers cover: entities for the service operand. */
function serviceEnts(st, hostId) {
    const row = rowEntry(st, hostId)[0]?.row;
    const raw = Array.isArray(row?.services) ? row.services : [];
    return offersOf(st, 'check').filter(o => o.ids?.hostId === hostId).map(o => {
        const s = raw.find(x => x && x.name === o.ids.service) || {};
        const port = s.port !== undefined && s.port !== null ? String(s.port) : null;
        const word = serviceWord(o.ids.service);
        return { ids: unique([word, o.ids.service]), exacts: port ? [port] : [], offered: true, offer: o, port, service: s, label: `check ${row ? hostName(row) : hostId} ${word}`, status: () => [T.NOT_ON_OFFER] };
    });
}

function doCheck(st, args) {
    if (args.length > 2) return message(T.ONE_TARGET);
    const hostEntsAll = hostEnts(st, 'check', 'check', isHostRow);
    // a host with check offers counts as offered whatever the first of them is
    for (const e of hostEntsAll) e.offered = serviceEnts(st, e.row.id).length > 0;
    if (!args.length) {
        const names = hostEntsAll.filter(e => e.offered).map(e => e.ids[0]);
        return message(names.length ? fill(T.WORKS_ON, { verb: 'check', ids: joinIds(names) }) : fill(T.NOTHING_TO, { verb: 'check' }));
    }
    const r = lookup(args[0], hostEntsAll, 'check');
    if (r.msg) return r.msg;
    const services = serviceEnts(st, r.ent.row.id);
    if (args.length === 1) {
        if (services.length === 1) return offerResult(st, services[0].offer);
        return message(`${T.NAME_SERVICE} ${joinIds(services.map(s => (s.port ? `${s.ids[0]} (${s.port})` : s.ids[0])))}`);
    }
    const s = lookup(args[1], services, 'check', services.map(x => x.ids[0]));
    if (s.msg) return s.msg;
    return offerResult(st, s.ent.offer);
}

function doConfirm(st, args) {
    if (args.length > 1) return message(T.ONE_TARGET);
    const ents = findingEnts(st, 'confirm');
    if (!args.length) {
        const names = ents.filter(e => e.offered).map(e => e.ids[0]);
        return message(names.length ? fill(T.WORKS_ON, { verb: 'confirm', ids: joinIds(names) }) : fill(T.NOTHING_TO, { verb: 'confirm' }));
    }
    const r = lookup(args[0], ents, 'confirm');
    if (r.msg) return r.msg;
    return offerResult(st, r.ent.offer);
}

function useOfferFor(st, techniqueId, findingId) {
    return st.offers.find(o => o.action === 'use' && o.ids?.techniqueId === techniqueId && o.ids?.findingId === findingId) || null;
}

/** A held card typed by its name ("known update gap"), joined to its id; words that are not a card name are left as they are. */
function joinCardName(st, args) {
    const techs = techniqueList(st.view);
    const split = args.findIndex((w, i) => i > 0 && norm(w) === 'on');
    const tryFor = (head, tail) => {
        const typed = head.map(norm).join(' ');
        const t = techs.find(x => norm(x.name) === typed);
        return t && tail.length ? [t.id, ...tail] : null;
    };
    if (split > 1) return tryFor(args.slice(0, split), args.slice(split)) || [args.slice(0, split).join(' '), ...args.slice(split)];
    if (split === -1 && args.length > 2) return tryFor(args.slice(0, -1), args.slice(-1)) || args;
    return args;
}

function doUseGame(st, args) {
    let a = joinCardName(st, args);
    if (a.length === 3 && norm(a[1]) === 'on') a = [a[0], a[2]];
    if (a.length > 2) return message(T.ONE_TARGET);
    if (a.length === 0) {
        const held = techniqueEnts(st).map(x => x.ids[0]);
        return message(T.USE_FORM, held.length ? fill(T.TECHNIQUES_HELD_WORDS, { ids: joinIds(held) }) : T.HOLD_NONE);
    }
    if (a.length < 2) return message(T.USE_FORM);
    const techs = techniqueEnts(st);
    const t = lookup(a[0], techs, 'use', techs.map(x => x.ids[0]));
    if (t.msg) {
        const held = techs.map(x => x.ids[0]);
        return message(held.length ? fill(T.TECHNIQUES_HELD, { ids: joinIds(held) }) : T.HOLD_NONE);
    }
    const fs = lookup(a[1], findingEnts(st, 'use'), 'use');
    if (fs.msg) return fs.msg;
    const offer = useOfferFor(st, t.ent.tech.id, fs.ent.f.finding.id);
    if (!offer) return message(findingStatus(st, fs.ent.f));
    return offerResult(st, offer);
}

function doUnplug(st, args) {
    if (args.length) return message(T.ONE_TARGET);
    const o = offersOf(st, 'unplug')[0];
    return o ? offerResult(st, o) : message(T.NO_UNPLUG);
}

// ---------------------------------------------------------------------------------------------
// The scanner form
// ---------------------------------------------------------------------------------------------

const VALUE_FLAGS = Object.freeze(['-p', '--script', '-oN', '-oX', '-oG', '-oA', '--top-ports', '--min-rate', '--max-retries', '-e']);
const KNOWN_FLAGS = Object.freeze(['-sS', '-sT', '-sU', '-sV', '-sC', '-A', '-O', '-Pn', '-n', '-v', '-vv', '-T0', '-T1', '-T2', '-T3', '-T4', '-T5', '-sn']);

function doNmap(st, args) {
    const notes = [];
    const flags = new Set();
    let portValue = null;
    let script = false;
    const targets = [];
    for (let i = 0; i < args.length; i++) {
        const tok = args[i];
        if (tok === '-iL' || tok.startsWith('-iL=')) return message(T.NMAP_FILE);
        if (tok.startsWith('-')) {
            const eq = tok.indexOf('=');
            const name = tok.startsWith('--') && eq > 0 ? tok.slice(0, eq) : tok;
            if (VALUE_FLAGS.includes(name)) {
                let value = tok.startsWith('--') && eq > 0 ? tok.slice(eq + 1) : null;
                if (value === null && i + 1 < args.length) value = args[++i];
                if (name === '-p') portValue = value;
                if (name === '--script') script = true;
                continue;
            }
            if (name === '-p' || (name.startsWith('-p') && /^-p[\d,-]+$/.test(name))) {
                portValue = name.slice(2) || null;
                continue;
            }
            if (KNOWN_FLAGS.includes(name)) { flags.add(name); continue; }
            notes.push(fill(T.NMAP_IGNORED, { flag: safeWords(tok) }));
            continue;
        }
        targets.push(tok);
    }
    if (targets.length > 1) return message(T.ONE_TARGET);
    if (!targets.length) return message(T.NMAP_NO_TARGET);

    // The network and the host entities together, so a shared word gives the both-matches answer
    const nets = networkEnts(st);
    const action = script ? 'check' : 'scan';
    const hosts = hostEnts(st, script ? 'check' : 'scan', action, isHostRow);
    if (script) for (const e of hosts) e.offered = serviceEnts(st, e.row.id).length > 0;
    for (const e of hosts) e.isHost = true;
    const r = lookup(targets[0], [...nets, ...hosts], script ? 'check' : 'scan',
        unique([...nets.filter(e => e.offered).map(e => e.ids[0]), ...hosts.filter(e => e.offered).map(e => e.ids[0])]));
    if (r.msg) {
        // A listed block with no sweep on offer answers with its hosts
        const hit = networkTarget(targets[0], [...nets, ...hosts]);
        if (hit?.listed) return sweepListed(hit.listed);
        return r.msg;
    }
    const ent = r.ent;
    if (!ent.isHost) {
        if (['-sV', '-sS', '-sT', '-A'].some(f => flags.has(f))) notes.push(T.NMAP_VERSIONS);
        return offerResult(st, ent.offer, notes);
    }
    if (flags.has('-sn')) return message(T.NMAP_SN_HOST);
    if (!script) {
        if (portValue !== null) notes.push(T.NMAP_P_IGNORED);
        return offerResult(st, ent.offer, notes);
    }
    const services = serviceEnts(st, ent.row.id);
    const portList = () => message(`${T.NAME_PORT} ${joinIds(services.map(s => s.port ?? s.ids[0]))}`);
    let chosen;
    if (portValue !== null) {
        const hits = services.filter(s => s.port !== null && s.port === String(portValue).trim());
        if (hits.length === 0) return portList();
        // two services on one port number: the protocol the line names (-sU or not) breaks the tie
        const wanted = flags.has('-sU') ? 'udp' : 'tcp';
        const byProtocol = hits.length > 1 ? hits.filter(h => serviceCli(h.service).protocol === wanted) : hits;
        if (byProtocol.length !== 1 && hits.length > 1) return message(fill(T.MORE_THAN_ONE, { ids: joinIds(hits.map(h => h.label)) }));
        chosen = byProtocol[0] || hits[0];
    } else if (services.length === 1) {
        chosen = services[0];
    } else {
        return services.length ? portList() : message(fill(T.NO_SERVICES, { host: hostName(ent.row) }));
    }
    const protocol = serviceCli(chosen.service).protocol;
    if ((flags.has('-sU') ? 'udp' : 'tcp') !== protocol && (flags.has('-sU') || protocol === 'udp')) {
        notes.push(fill(T.NMAP_PROTOCOL, { port: chosen.port ?? chosen.ids[0], protocol }));
    }
    return offerResult(st, chosen.offer, notes);
}

// ---------------------------------------------------------------------------------------------
// The framework form
// ---------------------------------------------------------------------------------------------

const currentModule = (st) => (st.mode.module && st.mode.technique
    ? st.modules.find(m => m.findingId === st.mode.module && m.attackId === st.mode.technique) || null : null);

/** Select a module: the mode keeps its finding and attack; label options and the session start afresh. */
function selectModule(st, m) {
    st.mode = { ...st.mode, prompt: 'msf', module: m.findingId, technique: m.attackId, session: null, opts: {} };
    return { kind: 'local', name: 'msf.use', args: { findingId: m.findingId, alias: m.alias, attackId: m.attackId, module: m.module, number: m.number }, mode: { ...st.mode } };
}

const numberList = (mods) => joinIds(mods.map(m => `${m.number} (${m.module})`));

function doModuleUse(st, args) {
    // "use <attack> on <finding>" is the game verb in either mode: commandFor writes it for an attack with no module
    if (args.length === 3 && norm(args[1]) === 'on') return doUseGame(st, args);
    if (args.length > 1) return message(T.ONE_TARGET);
    if (!args.length) return message(T.SELECT_MODULE);
    // A finding alias picks its module when it has one; with several, the player picks by number
    const byAlias = st.modules.filter(m => norm(m.alias) === norm(args[0]));
    if (byAlias.length === 1) return selectModule(st, byAlias[0]);
    if (byAlias.length > 1) return message(fill(T.PICK_NUMBER, { ids: numberList(byAlias) }));
    const r = resolveWord(args[0], moduleEnts(st));
    if (r.kind === 'one') return selectModule(st, r.ent.m);
    if (r.kind === 'many' || r.kind === 'ambiguous') {
        const exact = r.list.filter(e => norm(e.m.module) === norm(args[0]));
        return message(fill(T.PICK_NUMBER, { ids: numberList((exact.length ? exact : r.list).map(e => e.m)) }));
    }
    return message(T.NO_MODULE);
}

function doModuleCheck(st, args) {
    if (args.length) return message(T.ONE_TARGET);
    const m = currentModule(st);
    if (!m) return message(T.SELECT_MODULE);
    const offer = st.offers.find(o => o.action === 'confirm' && o.ids?.findingId === m.findingId);
    if (!offer) return message(findingStatus(st, { finding: m.finding, row: m.row }));
    return offerResult(st, offer);
}

// `run` sends the use offer for the selected attack and finding, as the Panels' Run does. The scene sends it through
// view-controls.js runAttack, which checks an untested finding first and stops on a false one, in both skins.
function doRun(st, args) {
    if (args.length) return message(T.ONE_TARGET);
    const m = currentModule(st);
    if (!m) return message(heldIds(st).length ? T.SELECT_MODULE : T.HOLD_NONE);
    const offer = useOfferFor(st, m.attackId, m.findingId);
    if (!offer) return message(findingStatus(st, { finding: m.finding, row: m.row }));
    return offerResult(st, offer);
}

function doInfo(st, args) {
    if (args.length) return message(T.ONE_TARGET);
    const m = currentModule(st);
    if (!m) return message(T.SELECT_MODULE);
    return { kind: 'local', name: 'msf.info', args: { findingId: m.findingId, alias: m.alias, attackId: m.attackId } };
}

function doShowMsf(st, args) {
    if (args.length > 1) return message(T.ONE_TARGET);
    const w = norm(args[0] ?? '');
    if (w === 'payloads') return message(T.PAYLOADS);
    if (w === 'exploits' || w === 'modules') return { kind: 'local', name: 'msf.search', args: { word: '' } };
    if (w === 'sessions') return doSessions(st, []);
    if (w === 'info') return doInfo(st, []);
    if (w === '' || !'options'.startsWith(w)) return message(T.SHOW_FORM);
    const m = currentModule(st);
    if (!m) return message(T.SELECT_MODULE);
    return { kind: 'local', name: 'msf.options', args: { findingId: m.findingId, alias: m.alias, attackId: m.attackId } };
}

/** Session numbers as `sessions` lists them (framework-console.js sessions): rows with a session shown, in view order. */
export function sessionRows(view, alsoId = null) {
    const out = [];
    for (const e of collectView(view).rows) {
        const row = e.row;
        if (out.some(r => r.id === row.id)) continue;
        // `alsoId`: a row about to hold a session, listed in its place before the view says so
        if (alsoId !== null && row.id === alsoId) { out.push(row); continue; }
        if (row?.kind !== 'pc' || !isObj(row.session) || row.responding === false) continue;
        if (row.remoteSignIn === false && row.session.openHere !== true) continue;
        if (row.session.via === 'claim') continue;
        out.push(row);
    }
    return out;
}

/** `sessions` lists; `sessions -i <n>` opens the session with that number, as `open <host>` does. */
function doSessions(st, args) {
    if (args.length === 0 || (args.length === 1 && args[0] === '-l')) return { kind: 'local', name: 'msf.sessions', args: {} };
    if (args[0] !== '-i') return message(T.SESSIONS_FORM);
    if (args.length > 2) return message(T.ONE_TARGET);
    const row = sessionRows(st.view)[Number(args[1]) - 1];
    if (!row) return message(fill(T.NO_SESSION_NUMBER, { n: safeEcho(args[1] ?? '') }));
    return doHostVerb(st, 'open', 'open', [row.id], isOpenable);
}

/**
 * `desktop [n]`: the Open offer of a session, as `sessions -i <n>` sends it. With no number: the session
 * SESSION names, else the only one; a number or a host id picks one.
 */
function doDesktop(st, args) {
    if (args.length > 1) return message(T.ONE_TARGET);
    const rows = sessionRows(st.view);
    if (!rows.length) return message(T.NO_SESSION_YET);
    let row = null;
    if (args.length) {
        const n = Number(args[0]);
        row = Number.isInteger(n) ? rows[n - 1] : rows.find(r => [r.id, hostName(r), r.address].some(k => k && norm(k) === norm(args[0])));
        if (!row) return message(fill(T.NO_SESSION_NUMBER, { n: safeEcho(args[0]) }));
    } else if (st.mode.session && rows[Number(st.mode.session) - 1]) {
        row = rows[Number(st.mode.session) - 1];
    } else if (rows.length === 1) {
        row = rows[0];
    } else {
        return message(fill(T.WHICH_SESSION, { ids: rows.map((r, i) => String(i + 1)).join(', ') }));
    }
    return doHostVerb(st, 'open', 'open', [row.id], isOpenable);
}

/** A listing command (hosts, services, vulns, creds): no argument, sends nothing; another module draws it. */
const listing = (name, args) => needNoMore(args) || { kind: 'local', name, args: {} };

const OPTION_VALUE_MAX = 40;

/** Move the module to the same attack on another host or port (RHOSTS, RPORT): sends nothing. */
function retarget(st, m, hostRow, port) {
    const product = str(m.service?.product) || str(m.service?.label) || m.service?.name || 'That service';
    const hostWord = hostName(hostRow);
    const same = st.modules.filter(x => x.attackId === m.attackId && x.row.id === hostRow.id);
    if (!same.length) return message(fill(T.NOT_ON_HOST, { product, host: hostWord, port: m.service?.port ?? '<port>' }));
    let hits = same;
    if (port !== null) {
        hits = same.filter(x => x.service?.port !== undefined && String(x.service.port) === port);
        if (!hits.length) return message(fill(T.NOT_ON_PORT, { host: hostWord, port }), T.TRY_SERVICES);
    } else if (same.length > 1) {
        const keep = same.filter(x => x.service?.port === m.service?.port);
        hits = keep.length ? keep : same;
    }
    // Several findings on one service take this attack: the number says which
    const ports = unique(hits.map(x => String(x.service?.port ?? '')));
    if (ports.length > 1) return message(fill(T.WHICH_PORT, { host: hostWord, ids: joinIds(ports) }));
    if (hits.length > 1 && !hits.includes(m)) return message(fill(T.PICK_NUMBER, { ids: numberList(hits) }));
    const to = hits.includes(m) ? m : hits[0];
    st.mode = { ...st.mode, module: to.findingId, technique: to.attackId };
    return null;
}

function doSet(st, args) {
    if (args.length > 2) return message(T.ONE_TARGET);
    const name = String(args[0] ?? '').toUpperCase();
    if (name === 'TECHNIQUE') return message(T.NO_TECHNIQUE);
    if (name === 'PAYLOAD') return message(T.PAYLOADS);
    const m = currentModule(st);
    if (!m) return message(T.SELECT_MODULE);
    const options = moduleOptions(m, st.mode);
    if (!name || !options.some(o => o.name === name)) return message(T.NO_OPTION);
    if (args.length < 2) return message(T.VALUE_NEEDED);
    const value = String(args[1]).replace(/[^ -~]/g, '?').slice(0, OPTION_VALUE_MAX);
    if (name === 'RHOSTS') {
        const e = st.listed.rows.find(x => !x.down && [x.row.id, hostName(x.row), x.row.address].some(k => k && norm(k) === norm(value)));
        if (!e) return message(fill(T.NO_HOST, { host: safeEcho(value) }));
        const out = retarget(st, m, e.row, null);
        if (out) return out;
    } else if (name === 'RPORT') {
        const out = retarget(st, m, m.row, value);
        if (out) return out;
    } else if (name === 'SESSION') {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1 || n > sessionRows(st.view).length) return message(fill(T.NO_SESSION_NUMBER, { n: safeEcho(value) }));
        st.mode = { ...st.mode, session: String(n) };
    } else {
        st.mode = { ...st.mode, opts: { ...st.mode.opts, [name]: value } };
    }
    return { kind: 'local', name: 'msf.set', args: { name, value }, mode: { ...st.mode } };
}

function doUnset(st, args) {
    if (args.length > 1) return message(T.ONE_TARGET);
    const name = String(args[0] ?? '').toUpperCase();
    if (name === 'TECHNIQUE') return message(T.NO_TECHNIQUE);
    if (name === 'RHOSTS' || name === 'RPORT') return message(T.RHOSTS_RPORT);
    const m = currentModule(st);
    if (!m) return message(T.SELECT_MODULE);
    if (!moduleOptions(m, st.mode).some(o => o.name === name)) return message(T.NO_OPTION);
    if (name === 'SESSION') st.mode = { ...st.mode, session: null };
    else {
        const opts = { ...st.mode.opts };
        delete opts[name];
        st.mode = { ...st.mode, opts };
    }
    return { kind: 'local', name: 'msf.unset', args: { name }, mode: { ...st.mode } };
}

// ---------------------------------------------------------------------------------------------
// One command
// ---------------------------------------------------------------------------------------------

function doHelp(st, args) {
    if (args.length > 1) return message(T.ONE_TARGET);
    if (!args.length) return { kind: 'local', name: 'help', args: { verb: null } };
    const r = resolveVerb(args[0], st.mode.prompt, { allowNmap: true });
    if (r.msg) return r.msg;
    return { kind: 'local', name: 'help', args: { verb: r.verb } };
}

// Options the real tools take with no value, which change nothing here: ignored with a note. Any
// other word on a line that has an option refuses the whole line, so no target is ever guessed.
const valueless = (...flags) => new Set(flags);
const MSF_FLAGS = Object.freeze({
    run: valueless('-j', '-z', '-q'),
    check: valueless('-j', '-q'),
    exit: valueless('-y'),
    hosts: valueless('-v'),
    services: valueless('-v'),
    vulns: valueless('-v', '-d'),
    creds: valueless('-v', '-d'),
    info: valueless('-d', '-j')
});
// `msfconsole` is typed at the shell prompt
const SHELL_FLAGS = Object.freeze({ msfconsole: valueless('-q') });
const SEARCH_KEY = /^(type|name|platform|cve|rank):/i;

/** `search type:exploit <word>`: a `type:` filter goes (every module here is one); other keys leave their word. */
const searchWord = (args) => args.filter(a => !/^type:/i.test(a)).map(a => a.replace(SEARCH_KEY, '')).join(' ');

function runCommand(tokens, st) {
    // `sudo`, `man <command>` and `?` as people type them
    const words = norm(tokens[0]) === 'sudo' && tokens.length > 1 ? tokens.slice(1) : tokens;
    const head = norm(words[0]) === 'man' || words[0] === '?' ? 'help' : words[0];
    const first = resolveVerb(head, st.mode.prompt);
    if (first.msg) return first.msg;
    let verb = first.verb;
    let args = words.slice(1);
    const notes = [];
    if (verb !== 'set' && args.some(a => a === '-h' || a === '--help')) {
        args = [verb];
        verb = 'help';
    } else {
        const flags = (st.mode.prompt === 'msf' ? MSF_FLAGS : SHELL_FLAGS)[verb];
        if (flags && args.some(a => a.startsWith('-'))) {
            const ignored = args.filter(a => flags.has(a));
            const rest = args.filter(a => !flags.has(a));
            if (ignored.length) notes.push(fill(T.NMAP_IGNORED, { flag: safeWords(ignored.join(' ')) }));
            if (rest.length) return withNotes(refusal(verb, rest), notes);
            args = [];
        }
    }
    return withNotes(runVerb(verb, args, st), notes);
}

/** `notes` first on any result: a message, a local command or an offer. */
const withNotes = (result, notes) => (notes.length ? { ...result, notes: [...notes, ...(result.notes || [])] } : result);

function refusal(verb, rest) {
    const next = verb === 'run' || verb === 'check' ? T.PICK_TARGET : T.ON_ITS_OWN;
    return message(fill(T.NOT_SENT, { words: safeWords(rest.join(' ')) }), fill(next, { verb }));
}

function runVerb(verb, args, st) {
    const msf = st.mode.prompt === 'msf';
    switch (verb) {
        case 'sweep': return doSweep(st, args);
        case 'scan': return doHostVerb(st, 'scan', 'scan', args, isHostRow);
        case 'signin': return doHostVerb(st, 'signin', 'sign-in', args, isPc);
        case 'open': return doHostVerb(st, 'open', 'open', args, isOpenable);
        case 'look': return doHostVerb(st, 'look', 'observe', args, isResource);
        case 'confirm': return doConfirm(st, args);
        case 'unplug': return doUnplug(st, args);
        case 'check': return msf ? doModuleCheck(st, args) : doCheck(st, args);
        case 'use': return msf ? doModuleUse(st, args) : doUseGame(st, args);
        case 'run': return doRun(st, args);
        case 'nmap': case 'db_nmap': return doNmap(st, args);
        case 'hosts': return listing('msf.hosts', args);
        case 'services': return listing('msf.services', args);
        case 'vulns': return listing('msf.vulns', args);
        case 'creds': return listing('msf.creds', args);
        case 'desktop': return doDesktop(st, args);
        case 'search': return { kind: 'local', name: 'msf.search', args: { word: searchWord(args) } };
        case 'info': return doInfo(st, args);
        case 'set': return doSet(st, args);
        case 'unset': return doUnset(st, args);
        case 'sessions': return doSessions(st, args);
        case 'show': return msf ? doShowMsf(st, args) : (args.length ? message(T.SHOW_SHELL) : { kind: 'local', name: 'show', args: {} });
        case 'back': {
            if (args.length) return message(T.ONE_TARGET);
            st.mode = { ...st.mode, module: null, technique: null, session: null, opts: {} };
            return { kind: 'local', name: 'back', args: {}, mode: { ...st.mode } };
        }
        case 'msfconsole': {
            if (args.length) return message(T.ONE_TARGET);
            st.mode = normMode({ prompt: 'msf' });
            return { kind: 'local', name: 'msfconsole', args: {}, mode: { ...st.mode } };
        }
        case 'exit': {
            if (args.length) return message(T.ONE_TARGET);
            if (!msf) return { kind: 'local', name: 'exit', args: {} };
            st.mode = normMode(SHELL_MODE);
            return { kind: 'local', name: 'exit', args: {}, mode: { ...st.mode } };
        }
        case 'clear': return needNoMore(args) || { kind: 'local', name: 'clear', args: {} };
        case 'panels': return needNoMore(args) || { kind: 'local', name: 'panels', args: {} };
        case 'help': return doHelp(st, args);
        default: return message(T.NOT_PART);
    }
}

// ---------------------------------------------------------------------------------------------
// parse
// ---------------------------------------------------------------------------------------------

const PROMPT_MSF = /^msf\s*(?:\(([^)]*)\)\s*)?>\s*/i;
const REDIRECTS = new Set(['|', '>', '>>', '<']);
const STATE_ONLY = new Set(['msf.use', 'msf.set', 'msf.unset', 'back']);

function parseInner(line, offers, view, mode) {
    const startMode = normMode(mode);
    const st = makeState(offers, view, startMode);
    let text = String(line ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
    if (text.length > MAX_LINE) return message(T.TOO_LONG);
    text = text.trim();

    if (text.startsWith('$')) {
        st.prefixed = true;
        st.mode = normMode(SHELL_MODE);
        text = text.slice(1).trim();
    } else {
        const m = PROMPT_MSF.exec(text);
        if (m) {
            st.prefixed = true;
            st.mode = normMode({ prompt: 'msf' });
            const named = (m[1] || '').trim();
            text = text.slice(m[0].length).trim();
            if (named) {
                // A copied prompt names a module by its path (or number): one module, else the player picks by number
                const hits = st.modules.filter(x => norm(x.module) === norm(named) || String(x.number) === named);
                if (!hits.length) return message(T.NO_MODULE);
                if (hits.length > 1) return message(fill(T.PICK_NUMBER, { ids: numberList(hits) }));
                st.mode.module = hits[0].findingId;
                st.mode.technique = hits[0].attackId;
            }
        }
    }
    const words = text.split(/\s+/).filter(Boolean);
    if (words.some(w => REDIRECTS.has(w))) return message(T.PIPES);

    const results = [];
    let offerCount = 0;
    for (const segment of text.split(';')) {
        const tokens = segment.split(/\s+/).filter(Boolean);
        if (!tokens.length) continue;
        const r = runCommand(tokens, st);
        // A refused line says what earlier commands on it had ignored, too
        if (r.kind === 'message') return withNotes(r, results.flatMap(x => x.notes || []));
        if (r.kind === 'offer' && ++offerCount > 1) return message(T.ONE_ACTION);
        results.push(r);
    }
    if (!results.length) return message();

    const offerIndex = results.findIndex(r => r.kind === 'offer');
    let final;
    let before;
    if (offerIndex >= 0) {
        final = results[offerIndex];
        before = results.filter((r, i) => i !== offerIndex && !STATE_ONLY.has(r.name));
    } else {
        final = results[results.length - 1];
        before = results.slice(0, -1);
    }
    const out = { ...final };
    delete out.mode;
    if (before.length) out.before = before.map(r => { const c = { ...r }; delete c.mode; return c; });
    if (!st.prefixed) {
        if (!sameMode(st.mode, startMode)) out.mode = { ...st.mode };
        else if (final.mode) out.mode = { ...final.mode };
    }
    return out;
}

/**
 * What a typed line means, against the current offer list. Never throws; a line it cannot read
 * answers with a message. `mode` is { prompt, module, technique }.
 */
export function parse(line, offers, view, mode) {
    try {
        return parseInner(line, offers, view, mode);
    } catch (err) {
        return message(T.NOT_PART);
    }
}

// ---------------------------------------------------------------------------------------------
// complete
// ---------------------------------------------------------------------------------------------

const FLAG_WORDS = Object.freeze([...VALUE_FLAGS, ...KNOWN_FLAGS, '-iL']);

function argumentCandidates(st, verb, index, before) {
    const names = (ents) => ents.filter(e => e.offered).map(e => e.ids[0]);
    switch (verb) {
        case 'sweep': return index === 0 ? names(networkEnts(st)) : [];
        case 'scan': return index === 0 ? names(hostEnts(st, 'scan', 'scan', isHostRow)) : [];
        case 'signin': return index === 0 ? names(hostEnts(st, 'signin', 'sign-in', isPc)) : [];
        case 'open': return index === 0 ? names(hostEnts(st, 'open', 'open', isOpenable)) : [];
        case 'look': return index === 0 ? names(hostEnts(st, 'look', 'observe', isResource)) : [];
        case 'confirm': return index === 0 ? names(findingEnts(st, 'confirm')) : [];
        case 'check': {
            if (st.mode.prompt === 'msf') return [];
            if (index === 0) return unique(offersOf(st, 'check').map(o => hostName(st.listed.rows.find(e => e.row.id === o.ids.hostId)?.row ?? { id: o.ids.hostId })));
            return index === 1 ? serviceEnts(st, before[0]).map(s => s.ids[0]) : [];
        }
        case 'use': {
            if (st.mode.prompt === 'msf') return index === 0 ? st.modules.map(m => m.module) : [];
            if (index === 0) return heldIds(st);
            if (index === 1) return ['on', ...findingEnts(st, 'use').map(e => e.ids[0])];
            return index === 2 ? findingEnts(st, 'use').map(e => e.ids[0]) : [];
        }
        case 'nmap': case 'db_nmap': return unique([...names(networkEnts(st)), ...names(hostEnts(st, 'scan', 'scan', isHostRow))]);
        case 'desktop': return index === 0 ? sessionRows(st.view).map((r, i) => String(i + 1)) : [];
        case 'set': case 'unset': {
            const m = currentModule(st);
            if (!m) return [];
            if (index === 0) return moduleOptions(m, st.mode).map(o => o.name).filter(n => verb === 'set' || (n !== 'RHOSTS' && n !== 'RPORT'));
            if (index !== 1 || verb !== 'set') return [];
            const name = String(before[0] ?? '').toUpperCase();
            if (name === 'RHOSTS') return unique(st.modules.filter(x => x.attackId === m.attackId).map(x => hostName(x.row)));
            if (name === 'RPORT') return unique(st.modules.filter(x => x.attackId === m.attackId && x.row.id === m.row.id).map(x => String(x.service?.port ?? '')).filter(Boolean));
            if (name === 'SESSION') return sessionRows(st.view).map((r, i) => String(i + 1));
            return [];
        }
        case 'search': return index === 0 ? unique(st.modules.flatMap(m => [m.alias, hostName(m.row), slug(m.service?.product)].filter(Boolean))) : [];
        case 'show': return index === 0 && st.mode.prompt === 'msf' ? ['options'] : [];
        case 'help': return index === 0 ? unique([...verbsOf(st.mode.prompt), 'nmap']) : [];
        default: return [];
    }
}

/**
 * Completion of the token at the end of `line`: `{ completed, matches }`. `matches` are the
 * candidates that start with the token; `completed` is the line with the token extended to their
 * longest common prefix (a lone match also gets a trailing space), or the line unchanged.
 */
export function complete(line, offers, view, mode) {
    const text = String(line ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
    const none = { completed: text, matches: [] };
    try {
        if (text.length > MAX_LINE) return none;
        const st = makeState(offers, view, mode);
        const semi = text.lastIndexOf(';');
        let seg = text.slice(semi + 1);
        if (semi < 0) {
            const lead = /^\s*\$/.exec(seg) || PROMPT_MSF.exec(seg.trimStart());
            if (lead) {
                st.mode = normMode(/^\s*\$/.test(seg) ? SHELL_MODE : { prompt: 'msf' });
                seg = /^\s*\$/.test(seg) ? seg.replace(/^\s*\$/, '') : seg.trimStart().slice(lead[0].length);
            }
        }
        const pieces = seg.split(/\s+/);
        const token = pieces[pieces.length - 1];
        const done = pieces.slice(0, -1).filter(Boolean);
        let candidates;
        if (!done.length) {
            const aliases = Object.keys(ALIASES[st.mode.prompt]);
            candidates = [...verbsOf(st.mode.prompt), ...aliases];
        } else {
            const v = resolveVerb(done[0], st.mode.prompt);
            if (v.msg) return none;
            const rest = done.slice(1);
            candidates = token.startsWith('-') && (v.verb === 'nmap' || v.verb === 'db_nmap') ? FLAG_WORDS : argumentCandidates(st, v.verb, rest.length, rest);
        }
        const t = norm(token);
        const matches = unique(candidates.filter(c => norm(c).startsWith(t))).sort();
        if (!matches.length) return none;
        let prefix = matches[0];
        for (const m of matches) {
            let i = 0;
            while (i < prefix.length && i < m.length && norm(prefix[i]) === norm(m[i])) i++;
            prefix = prefix.slice(0, i);
        }
        const head = text.slice(0, text.length - token.length);
        if (matches.length === 1) return { completed: `${head}${matches[0]} `, matches };
        return { completed: prefix.length > token.length ? `${head}${prefix}` : text, matches };
    } catch (err) {
        return none;
    }
}
