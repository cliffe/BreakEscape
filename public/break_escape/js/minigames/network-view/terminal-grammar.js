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
 *   msf.sessions {}                       sweep.listed { networkId, block, rows, ports, versions }
 *   crack.console { words }               (`$` only: john and the ~/loot files; cracker-run.js answers it)
 *   msf.interact { number, rowId }        (`sessions -i <n>`: the renderer enters that session's shell; nothing sent)
 *   scan.listed { hostId, word, ports, versions }
 *     (a repeat sweep or scan of what the view already holds: printed again from it, nothing sent)
 *   msf.hosts { columns?, search?, rhosts? }  msf.services { ports?, search?, rhosts? }  msf.vulns {}  msf.creds {}
 *     (listings of what was found; creds is read by the renderer, and so is `rhosts`, which sets RHOSTS as `set` does)
 * An `offer` result from a typed scanner line carries `typed: { ports, versions }`: the `-p` list as typed (or
 * null) and whether the scanner lists versions. The renderer hands both to the scanner's `env`.
 */
import {
    findFinding, rowFindings, techniqueList, isHostRow, refusalText, accessTag
} from './ops-model.js';
import {
    REMOTE_OFF_TEXT, NOT_RESPONDING_TEXT, NO_ROUTE_TEXT, SHARE_LOCKED_TEXT
} from './view-texts.js';
import { CONTROLS, hostAction, resourceAction } from './view-controls.js';
import { findingCli, serviceCli, typedNumber, shownNumber, showText, findingText, shownWord, serviceWord } from './cli-gen/defaults.js';

export { findingText };
import { addressBook, hostWord, rowIdOf, sessionNumbers } from './terminal-addresses.js';
import { serviceKind } from './attack-fit.js';
import { orderedAttacks, onPeople } from './attack-order.js';
import { realismFor, fill as fillRealism, slug } from './realism/index.js';
import { boxTool } from './cli-gen/session-tools.js';

// ---------------------------------------------------------------------------------------------
// Fixed texts
// ---------------------------------------------------------------------------------------------

const T = Object.freeze({
    ONE_ACTION: 'One action at a time.',
    ONE_TARGET: 'One target at a time in this console.',
    PIPES: "Pipes and redirects aren't part of this console.",
    WAITING: 'Still waiting for the last answer.',
    TOO_LONG: 'That line is too long.',
    NMAP_FILE: "Reading targets from a file isn't part of this console.",
    NMAP_SN_HOST: '-sn only finds hosts. Use nmap -sV <host> to list its services.',
    NMAP_VERSIONS: 'Versions are listed per host: nmap -sV <host>.',
    NMAP_SWEEP_PORTS: 'A sweep does not scan ports, so -p was ignored. For ports, name one machine: nmap -p <ports> <host>.',
    NMAP_PROTOCOL: '<port> is a <protocol> port here.',
    NMAP_IGNORED: 'Ignored by this console: <flag>',
    NOT_SENT: 'Nothing was sent. Not read here: <words>',
    ON_ITS_OWN: 'Type <verb> on its own.',
    LISTING_NOT_HERE: 'This console does not take <flags> with <verb>. It takes <kept>.',
    PICK_TARGET: 'Type set RHOSTS <host> to pick the target, then <verb> on its own.',
    NAME_PORT: 'Name a port with -p:',
    NAME_SERVICE: 'Name a service or port:',
    NO_SERVICES: 'No service is listed on <host>. Scan it first.',
    SELECT_MODULE: 'Select a module first: use <module>',
    NO_MODULE: '[-] Failed to load module: <path>',
    INFO_NO_MODULE: '[-] Invalid module: <path>',
    NO_MODULE_NOTE: 'Type search to list the modules.',
    NO_NUMBER_NOTE: 'The last search listed no module <n>. Type search to list the modules.',
    SELECT_NOTE: 'Select a module first: search, then use <number>.',
    SET_NO_MODULE_NOTE: 'Nothing uses <name> until a module is loaded: use <number>, then set it.',
    PICK_NUMBER: 'More than one module has that name. Use its number: <ids>',
    UNKNOWN_OPTION: '[!] Unknown datastore option: <name>.',
    UNKNOWN_OPTION_NOTE: 'This module does not use <name>. Type show options.',
    GLOBAL_IGNORED: 'This console ignores <name>.',
    RHOSTS_RPORT: 'RHOSTS and RPORT come from the scan. Set them to another host or port to move the module there.',
    // run or check with RHOSTS unset (a path several targets share, loaded by number or path), as the real tool says it
    RHOSTS_REQUIRED: '[-] Msf::OptionValidateError One or more options failed to validate: RHOSTS.',
    RHOSTS_REQUIRED_NOTE: 'This module fits more than one listed target. Type set RHOSTS <address> first.',
    // run or check of an attack on the machine itself before the player has picked its session
    SESSION_REQUIRED: '[-] Msf::OptionValidateError One or more options failed to validate: SESSION.',
    SESSION_REQUIRED_NOTE: 'This module runs inside a session you hold. Type sessions to list them, then set SESSION <number>.',
    // set RHOSTS or RPORT on a module that runs inside a session: the session picks the machine
    RHOSTS_IN_SESSION_NOTE: 'This module runs inside a session, so the session picks the machine. Type sessions, then set SESSION <number>.',
    NO_OPTION: 'No such option in this console. Type show options.',
    NO_TECHNIQUE: 'There is no TECHNIQUE option: the module is the attack. Pick another with search and use.',
    NO_HOST: 'No host <host> is listed. Type hosts or search.',
    NOT_ON_HOST: '[-] No <product> finding is listed on <host>.',
    CHECK_FIRST: 'Check it first: db_nmap -sV --script vuln -p <port> <host>',
    NOT_ON_PORT: '[-] Nothing on <host> port <port> takes this module.',
    NO_SESSION_NUMBER: 'No session <n>. Type sessions to list them.',
    SESSION_ELSEWHERE: 'Session <n> is on another machine. This module needs session <m>, on <host>.',
    // set SESSION on a module that runs inside a session, where the session's machine has nothing it is aimed at
    SESSION_NONE_THERE: 'Session <n> is on another machine. This module runs on <host>, where you hold no session yet.',
    SESSION_NO_TARGET: 'Session <n> is on <host>. This module has nothing to run against there. Pick another session.',
    VALUE_NEEDED: 'Give a value: set <name> <value>',
    NOT_PART: 'Not part of this console.',
    SHOW_FORM: 'Not part of this console. Type show options.',
    SESSIONS_FORM: 'Type sessions or sessions -i <n>.',
    HOLD_NONE: 'You have no attacks yet.',
    USE_FORM: 'Use a held technique on a finding: use <technique> on <alias>',
    OPENING_SIGNIN: 'Opening the sign-in screen for <host>...',
    TECHNIQUES_HELD_WORDS: 'Words you can use: <ids>',
    TECHNIQUES_HELD: 'Not a card you hold. Type one of these words: <ids>',
    WORKS_ON: '<verb> works on: <ids>',
    NOTHING_TO: '<verb> has nothing to work on here.',
    NOTHING_TO_SIGNIN: 'Nothing to sign in to here.',
    COULD_BE: 'Could be: <ids>',
    MORE_THAN_ONE: 'More than one matches: <ids>',
    NAME_NETWORK: 'Name a network: <ids>',
    NO_NETWORK: 'No network is listed here.',
    UNKNOWN: '[-] Unknown command: <word>. Did you mean <verb>? Run the help command for more details.',
    UNKNOWN_WORD: '[-] Unknown command: <word>. Run the help command for more details.',
    BASH_UNKNOWN: 'bash: <word>: command not found',
    BASH_HELP: 'Type help for the commands here.',
    BASH_MEANT: 'Did you mean <verb>? Type help for the commands here.',
    BASH_MEANT_GAME: 'Did you mean <verb>? Game commands: help game',
    MSF_ONLY: '<verb> works inside the framework console. Type msfconsole first.',
    PING: "ping isn't part of this console. To find machines: nmap -sn <range>",
    PAYLOADS: 'Payloads are chosen for you here. In a module, type run.',
    SHOW_SHELL: 'Type show on its own to list this network. Module options are inside msfconsole.',
    TRY_SERVICES: 'Type services to see the ports.',
    ARG_REQUIRED: '[-] Argument required for <flag>',
    COLUMNS_EMPTY: '[-] Invalid column list',
    COLUMNS_BAD: '[-] Invalid column list. Possible values are (<list>)',
    PORT_BAD: '[-] Invalid port parameter, <arg>.',
    NO_UNPLUG: 'There is no box to unplug here.',
    HAVE_SESSION: 'You hold a session on <host>. Use open <host>.',
    NO_SESSION: 'No session is held on <host>. Use signin <host>.',
    LOCKED_SESSION: 'That session is locked. Use signin <host>.',
    SCAN_FIRST: 'Scan <host> first.',
    NOT_ON_OFFER: 'Not on offer right now.',
    USE_LOOK: 'Use look <id> for that.',
    USE_OPEN: 'Use open <id> for that.',
    HELP_HEAD_SHELL: 'Commands:',
    HELP_HEAD_GAME: 'Game Commands (this game\'s own; type them in full):',
    HELP_HEAD_MSF: 'Framework commands (the game verbs also work):',
    HELP_NMAP_FORMS: 'nmap [flags] <target>: a network id or range sweeps; a host id or address scans; add --script <name> to check one service (name it with -p).',
    HELP_NMAP_VALUE: 'Flags that take a value: -p, --script, -oN, -oX, -oG, -oA, --top-ports, --min-rate, --max-retries, -e.',
    HELP_NMAP_KNOWN: '-sV (or -A) adds service versions. Flags accepted and ignored: -sS, -sT, -sC, -O, -Pn, -n, -v, -vv, -T0 to -T5. -p picks the ports a scan looks at; nmap -h says what -sU and -sn do here.',
    HELP_CHECK_SHELL: 'check <host> <service or port>: look for vulnerabilities in one service. Inside msfconsole, check finds out whether the selected module is real.',
    HELP_CHECK_MSF: 'check: find out whether the selected module\'s finding is real (the game verb confirm does the same). In this console, check tests the finding itself. It doesn\'t tell you whether this attack fits it. Outside msfconsole, check <host> <service or port> looks for vulnerabilities in one service.',
    HELP_USE_SHELL: 'use <technique> on <alias>: try a technique you hold on a finding (run is the same). Type the card\'s name, as the techniques list shows it. Inside msfconsole, use selects a module.',
    HELP_USE_MSF: 'use <module or number>: select a module (one of your attacks aimed at one finding). Outside msfconsole, use <technique> on <alias> tries a technique.',
    HELP_RUN: 'run (or exploit): run the selected module. An untested finding is checked first; a false one stops there.',
    HELP_SEARCH: 'search [word]: list the modules. A word can be a product, a host or a finding.',
    HELP_INFO: 'info: describe the selected module, its finding and its references.',
    HELP_SET: 'set <option> <value>: RHOSTS or RPORT moves the module to another host or port; SESSION picks a session; the rest are labels. setg does the same.',
    HELP_UNSET: 'unset <option>: put an option back as it was.',
    HELP_SESSIONS: 'sessions: list the sessions you hold. sessions -i <number> opens one.',
    HELP_ROUTE: 'route: list the routes through your sessions. route -h for the rest.',
    HELP_JOBS: 'jobs: list background jobs. Every run here finishes in the foreground, so there are none.',
    HELP_VERSION: 'version: print the framework and console versions.',
    HELP_BACK: 'back: leave the selected module.',
    HELP_SHOW_SHELL: 'show: list what is on this network.',
    HELP_JOHN: "john: guess a captured hash's password, as in john -w=intel.txt name.hash",
    HELP_CAT: 'cat <file>: show a file in ~/loot, such as intel.txt.',
    HELP_HEAD: 'head -n N <file>: show the first N lines of a file in ~/loot.',
    HELP_TAIL: 'tail -n N <file>: show the last N lines of a file in ~/loot.',
    HELP_GREP: 'grep <text> <file>: show matching lines. Add > name.txt to save a list.',
    HELP_SHOW_MSF: 'show options: list the module options.',
    HELP_CLEAR: 'clear: clear the screen.',
    HELP_EXIT: 'exit: leave this console (quit is the same).',
    EXIT_SESSIONS: '[-] You have active sessions open, to exit anyway type "exit -y"',
    EXIT_KEPT: '(here your sessions stay open after exit -y: msfconsole lists them again)',
    HELP_PANELS: 'panels: switch to the Panels look.',
    HELP_HELP: 'help [verb]: list the commands, or describe one.',
    HELP_MSFCONSOLE: 'msfconsole: start the framework console.',
    HELP_WHOAMI: 'whoami: the account you are using on your own box.',
    HELP_PWD: 'pwd: the folder you are in.',
    HELP_PS: 'ps: the processes running on your own box (ps, ps -ef, ps aux).',
    HELP_IP: 'ip: your own network card and routes (ip a, ip route).',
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

/** Our note for a line that needs a module selected. */
export const SELECT_NOTE_TEXT = T.SELECT_NOTE;

/** Every fixed answer and note this grammar can return (templates keep `<...>` markers). */
export const GRAMMAR_TEXT = Object.freeze(Object.values(T));

const fill = (template, values = {}) => template.replace(/<([a-z]+)>/g, (m, k) => (k in values ? String(values[k]) : m));
const message = (...lines) => ({ kind: 'message', lines });
/** A real tool line, then our own notes, printed after it in the note class. */
const refused = (line, ...after) => ({ kind: 'message', lines: [line], after });
/** A sentence of our own with no tool line: printed in the note class. */
const ours = (...notes) => ({ kind: 'message', lines: [], notes });
/** The same, for a command that does nothing without a module (so no note about its options). */
const noModuleLoaded = (text) => ({ ...ours(text), refused: true });
// A bare number the last table doesn't have: the framework fails to load it; our note says which number
const noModule = (path) => refused(fill(T.NO_MODULE, { path: safeWords(path) }),
    /^\d+$/.test(String(path)) ? fill(T.NO_NUMBER_NOTE, { n: String(path) }) : T.NO_MODULE_NOTE);
/** A command that works only with a module selected: the framework knows no such command without one. */
const noCommand = (word, why = T.SELECT_NOTE) => refused(fill(T.UNKNOWN_WORD, { word: safeEcho(word) }), why);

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

/** A copy of a mode's listing, keeping only well formed rows. */
const rowPairs = (rows) => rows.filter(r => Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'string').map(r => [r[0], r[1]]);

const EXTRA_MAX = 8;
const NAME_MAX = 32;
/** The global table of `show options` with no module: [name, setting, description]. Settable, and ignored here. */
export const GLOBAL_OPTIONS = Object.freeze([
    ['ConsoleLogging', 'false', 'Log all console input and output'],
    ['LogLevel', '0', 'Verbosity of logs (default 0, max 3)'],
    ['SessionLogging', 'false', 'Log all input and output for sessions'],
    ['TimestampOutput', 'false', 'Prefix all console output with a timestamp'],
    ['VERBOSE', 'false', 'Enable detailed status messages - the specific behavior can differ per module']
].map(Object.freeze));
const globalName = (name) => GLOBAL_OPTIONS.find(g => g[0].toUpperCase() === name)?.[0] || null;

/** A mode with every field: prompt, module (finding id), technique (attack id), session (a number as typed) and opts (label options). */
function normMode(mode) {
    const opts = {};
    if (isObj(mode?.opts)) for (const [k, v] of Object.entries(mode.opts)) if (typeof v === 'string') opts[k] = v;
    // Names the console only echoes (globals, options no module has): display text, never part of a request
    const extra = isObj(mode?.extra) ? Object.entries(mode.extra).filter(([, v]) => typeof v === 'string').slice(-EXTRA_MAX) : [];
    return {
        prompt: mode?.prompt === 'msf' ? 'msf' : 'shell',
        module: str(mode?.module),
        technique: str(mode?.technique),
        session: str(mode?.session),
        opts,
        // setg RHOSTS: the host every module loaded from now on is pointed at
        ...(typeof mode?.globals?.RHOSTS === 'string' ? { globals: { RHOSTS: mode.globals.RHOSTS } } : {}),
        ...(extra.length ? { extra: Object.fromEntries(extra) } : {}),
        // The rows the last search printed, as [finding id, attack id] in printed order; only once a search has run.
        // Local to the terminal: never printed, never part of a request.
        ...(Array.isArray(mode?.listing) ? { listing: rowPairs(mode.listing) } : {})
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
        host: m.host ?? '', port: s.port, product: s.product, version: s.version,
        kind: serviceKind(s, m.row), advisory: m.advisory, user: user ?? m.user, iface: m.iface
    };
}

/**
 * Every module of a view: each held console attack aimed at each listed finding, in finding order; within a
 * finding, the matching attacks in attack-order.js order (shown, then more), then the rest in held order. Any of
 * them can be used by its path, so no held attack is ever unreachable; the numbered tables are modulesOf.
 *   { findingId, alias, finding, row, service, attackId, attack, entry, module (path), title, rank,
 *     advisory, disclosure, user, matching, shownByDefault, shared (another module has the same path) }
 * Attacks for people (realism `console: false`, or a card of class talk) make no module. An attack with no realism entry gets a plain path.
 */
export function allModules(view) {
    const held = techniqueList(view);
    const book = addressBook(view);
    const out = [];
    const listed = listedFindings(view);
    // This view comes masked (ops-model.js maskKinds), which takes the class off a finding whose kind is hidden:
    // a class still here has been shown, even on a row that keeps the server's kindHidden
    const kindShown = new Set(listed.filter(f => f.finding.class).map(f => f.finding.id));
    // The more findings have matches, the fewer the default list shows of each (a served fit is always shown)
    const matched = listed.filter(f => {
        const r = orderedAttacks(view, f.row, f.finding, { kindShown });
        return r.shown.length + r.more.length > 0;
    }).length;
    const limit = matched <= 4 ? 3 : matched <= 8 ? 2 : 1;
    for (const f of listed) {
        const cli = findingCli(f.finding, f.service, book.advisory);
        const advisory = cli.advisories.length ? String(cli.advisories[0]) : '';
        const { shown, more } = orderedAttacks(view, f.row, f.finding, { limit, kindShown });
        const matching = [...shown, ...more];
        const order = [...matching, ...held.map(t => t.id).filter(id => !matching.includes(id))];
        for (const id of order) {
            const attack = held.find(t => t.id === id);
            if (!attack || onPeople(view, id)) continue;
            const entry = realismFor(id);
            const userOption = (entry?.options || []).find(o => o.name === 'USERNAME');
            const base = { findingId: f.finding.id, alias: f.alias, finding: f.finding, row: f.row, service: f.service, host: hostWord(book, view, f.row),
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
                rank: entry?.rank || 'normal',
                matching: matching.includes(id),
                shownByDefault: shown.includes(id)
            });
        }
    }
    return out.map(m => ({ ...m, shared: out.some(x => x !== m && norm(x.module) === norm(m.module)) }));
}

/**
 * The type (`exploit`, `auxiliary`, `post`) of each module the banner counts: every path `search all` lists, once, so
 * the count agrees with it and marks nothing. With nothing scanned yet, one for each held attack (attacks on people
 * make no module).
 */
export function heldModuleTypes(view) {
    const paths = new Set(allModules(view).map(m => norm(m.module)));
    if (paths.size) return [...paths].map(p => p.split('/')[0]);
    return techniqueList(view).filter(t => t && typeof t.id === 'string' && !onPeople(view, t.id))
        .map(t => String(realismFor(t.id)?.module || 'exploit/').split('/')[0]);
}

/** The access tag to print after an account's name: none when the name already says it ("Ledgerline administrator"). */
export function tagBeside(who, session) {
    return /\badmin(istrator)?\b/i.test(String(who ?? '')) ? '' : accessTag(session);
}

/** What follows a session grant's sentence, word by word: "... as Sam. Access: admin". Nothing without a tag. */
export function accessWords(tag) {
    return tag ? ['Access:', tag] : [];
}

/**
 * The number of the session a module's session need rests on, while that need holds: the session on the machine the
 * need names, else the only one open. '' while it is not met, or when the view cannot tell which.
 */
export function sessionForNeed(view, m) {
    const need = (Array.isArray(m?.finding?.needs) ? m.finding.needs : []).find(n => n?.kind === 'session');
    if (need?.met !== true) return '';
    const live = numberedSessions(view).filter(e => !e.kept);
    const named = live.filter(e => need.label && [e.row.name, e.row.label, e.row.id].includes(need.label));
    const one = named.length === 1 ? named[0] : (live.length === 1 ? live[0] : null);
    return one ? String(one.number) : '';
}

/** The listing a `search` word makes: '' (no word), 'all', or the word itself, trimmed, lower case and short. */
export function listingOf(word) {
    return String(word ?? '').replace(/[^ -~]/g, '').trim().toLowerCase().slice(0, 40);
}

/**
 * Whether a module answers a search word: its path, title, alias, host (address or DNS name), product, service or
 * advisory id. A typed id matches on its number whatever its year, with or without `CVE-`, the placeholder form too.
 */
function searchHit(view, m, w) {
    const typed = typedNumber(w);
    if (typed !== null && shownNumber(m.advisory) === typed) return true;
    // An id typed as the mission wrote it (year 0000) finds the shown form too
    const words = [w, showText(w, advisoryOf(view)?.day).toLowerCase()];
    return [m.module, m.title, m.alias, m.host, hostDnsName(view, m.row), m.service?.product, m.service?.name, m.advisory]
        .some(v => words.some(x => String(v ?? '').toLowerCase().includes(x)));
}

/** The advisory context (start day and shown numbers) the console prints a view's ids and dates with. */
export function advisoryOf(view) {
    try { return addressBook(view).advisory ?? null; } catch (e) { return null; }
}

/**
 * The numbered table a listing prints (msfconsole's search), numbered from 0 with no gaps. `listing` is the
 * search word; the mode keeps the rows printed, and `use <n>` and Tab read those.
 *   ''     the attacks shown per finding (attack-order.js `shown`): 3 each up to 4 findings with matches,
 *          2 each up to 8, then 1 each
 *   'all'  every module any search can list (every held attack per finding), matching ones first as a word lists them
 *   word   every held attack whose module answers the word, as the real tool lists them, matching ones first
 * Each is a module of allModules with `number`.
 */
export function modulesOf(view, listing = '') {
    const all = allModules(view);
    const w = listingOf(listing);
    let rows;
    if (!w) rows = all.filter(m => m.shownByDefault);
    else if (w === 'all') rows = [...all.filter(m => m.matching), ...all.filter(m => !m.matching)];
    else {
        const hits = all.filter(m => searchHit(view, m, w));
        rows = [...hits.filter(m => m.matching), ...hits.filter(m => !m.matching)];
    }
    // One row per path, as the real tool lists a module once: the first of a shared path stands for all of them, and
    // `use <n>` loads it with RHOSTS unset (selectModule), so the row says nothing about which target it is
    // The row prints the path's stand-in's date, rank and description (its first module in finding order, as `use` and
    // `info` load it), never the first that fits, so they agree with info and say nothing of the fit
    const seen = new Set();
    rows = rows.filter(m => !seen.has(norm(m.module)) && seen.add(norm(m.module)))
        .map(m => {
            const s = m.shared ? all.find(x => norm(x.module) === norm(m.module)) : null;
            return s ? { ...m, disclosure: s.disclosure, title: s.title, rank: s.rank } : m;
        });
    return rows.map((m, i) => ({ ...m, number: i }));
}

/**
 * The modules `use <n>` and Tab read: the rows the last search printed, each keeping its number (one that has gone
 * leaves its number empty, so no other moves up into it); the default list before any search.
 */
function listedModules(view, all, rows) {
    if (!rows) return modulesOf(view, '');
    return rows.flatMap(([findingId, attackId], i) => {
        const m = all.find(x => x.findingId === findingId && x.attackId === attackId);
        return m ? [{ ...m, number: i }] : [];
    });
}

/** How many module paths the default list leaves out that `search all` lists (the note under `search` says so). */
export function modulesCut(view) {
    const shown = new Set(modulesOf(view, '').map(m => norm(m.module)));
    return new Set(modulesOf(view, 'all').filter(m => !shown.has(norm(m.module))).map(m => norm(m.module))).size;
}

/** Whether the loaded module's RHOSTS is unset (a shared path loaded by number or path, or unset RHOSTS on one). */
const rhostsUnset = (st) => st.mode.opts.RHOSTS === '';

/**
 * With RHOSTS unset on the loaded module (a path several targets share): the address of every machine a module on that
 * path is aimed at, once each, in address order, so the chips offer them all and single none out. [] otherwise.
 */
export function rhostsTargets(view, mode) {
    const md = normMode(mode);
    if (md.prompt !== 'msf' || md.opts?.RHOSTS !== '') return [];
    const m = moduleOf(view, md);
    // A module that runs inside a session is aimed by SESSION: no RHOSTS to offer
    if (!m || runsInSession(m)) return [];
    const words = [...new Set(allModules(view).filter(x => norm(x.module) === norm(m.module)).map(x => hostWord(addressBook(view), view, x.row)).filter(Boolean))];
    const parts = (w) => (/^\d+(\.\d+){3}$/.test(w) ? w.split('.').map(Number) : null);
    return words.sort((a, b) => {
        const x = parts(a), y = parts(b);
        if (x && y) { for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }
        return x ? -1 : y ? 1 : a < b ? -1 : a > b ? 1 : 0;
    });
}

/**
 * The open session numbers to pick from when the loaded module attacks the machine it runs on and SESSION names no
 * open session, lowest first. [] when it is set, when none is open, or for any other module.
 */
export function sessionChoices(view, mode) {
    const md = normMode(mode);
    if (md.prompt !== 'msf' || !runsInSession(moduleOf(view, md))) return [];
    const open = numberedSessions(view).filter(e => !e.kept).map(e => String(e.number));
    return open.includes(String(md.session ?? '').trim()) ? [] : open;
}

/**
 * Whether the loaded module runs inside a session (a step-up: a local module, a finding on the machine itself, or one
 * that needs a user session there) and SESSION names no open session. Its run and check wait for SESSION, as the real
 * tool's do; SESSION, never RHOSTS, picks the machine such a module runs on.
 */
export function sessionUnset(view, mode) {
    const md = normMode(mode);
    if (md.prompt !== 'msf' || !runsInSession(moduleOf(view, md))) return false;
    const open = numberedSessions(view).filter(e => !e.kept).map(e => String(e.number));
    return !open.includes(String(md.session ?? '').trim());
}

/**
 * The lines for a Console run whose own check has just shown that the attack runs inside a session, with SESSION not
 * set: the same two `run` gives when that is known beforehand. null when the run may go on. `offer` is the run's own.
 */
export function sessionNowNeeded(view, mode, offer) {
    const md = mode ? normMode(mode) : null;
    return md && offer?.ids?.findingId === md.module && sessionUnset(view, mode) ? [T.SESSION_REQUIRED, T.SESSION_REQUIRED_NOTE] : null;
}

/** The address the console prints for a host row (or row id) of this view, on `networkId` when given; else its DNS-style name. Never the row id. */
export function hostAddress(view, row, networkId = null) {
    return hostWord(addressBook(view), view, row, networkId);
}

/** The player's own address as the console prints it, '' when they have no network. */
export function playerWord(view) {
    return addressBook(view).player || '';
}

/** The address record kept for this view's game (what a bridge host's second address reads), or null. */
export function addressRecord(view) {
    return addressBook(view).record ?? null;
}

/** The DNS-style name the console prints for a host row of this view, '' when it has none. */
export function hostDnsName(view, row) {
    const id = typeof row === 'string' ? row : row?.id;
    return (typeof id === 'string' && addressBook(view).names?.[id]) || '';
}

/** The selected module of a mode (`module` is its finding id, `technique` its attack id), or null. */
export function moduleOf(view, mode) {
    const md = normMode(mode);
    if (!md.module || !md.technique) return null;
    return allModules(view).find(m => m.findingId === md.module && m.attackId === md.technique) || null;
}

/**
 * A run on the machine itself, from a session already held there: a local module or finding, or a finding that needs a
 * user session. Such a run takes SESSION, and reads like a local module's.
 */
export const isStepUp = (finding, entry) => entry?.local === true || finding?.local === true
    || (Array.isArray(finding?.needs) && finding.needs.some(n => n && n.kind === 'session' && n.level !== 'admin'));

/** Whether a module (allModules row) is a step-up, aimed by SESSION rather than RHOSTS. */
const runsInSession = (m) => Boolean(m) && isStepUp(m.finding, m.entry);

/**
 * The options of a module as `show options` lists them: `{ name, value, required, description }`, from the
 * realism entry, with RHOSTS and RPORT from the scan, label values the player set in `mode.opts`, and
 * SESSION (for a finding that needs a session, and for a step-up) from `mode.session`. A step-up lists no RHOSTS or
 * RPORT, its path shared or not: the session it runs in picks the machine.
 */
export function moduleOptions(m, mode = null) {
    const md = normMode(mode);
    const values = moduleValues(m);
    const rows = (m.entry?.options || [
        { name: 'RHOSTS', value: '{host}', required: 'yes', description: 'The target host(s), see https://docs.metasploit.com/docs/using-metasploit/basics/using-metasploit.html' },
        { name: 'RPORT', value: '{port}', required: 'yes', description: 'The target port' }
    ]).map(o => ({
        name: o.name, required: o.required, description: o.description,
        value: Object.prototype.hasOwnProperty.call(md.opts, o.name) ? md.opts[o.name] : fillRealism(o.value, values)
    }));
    const stepUp = isStepUp(m.finding, m.entry);
    if (stepUp) rows.splice(0, rows.length, ...rows.filter(o => o.name !== 'RHOSTS' && o.name !== 'RPORT'));
    const needsSession = stepUp || (Array.isArray(m.finding?.needs) && m.finding.needs.some(n => n && n.kind === 'session'));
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

/** The answer when a verb has nothing to work on: sign-in in words, the others by their command name. */
const nothingTo = (verb) => (verb === 'signin' ? T.NOTHING_TO_SIGNIN : fill(T.NOTHING_TO, { verb }));

/** The word an entity is printed as: a host's address, else its first id. */
const said = (e) => e.shown ?? e.ids[0];

/** The entity, or the message to answer instead. `verbWord` and `names` build the unlisted answer. */
const ADDRESS_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

function lookup(token, ents, verbWord, names = null) {
    const r = resolveWord(token, ents);
    if (r.kind === 'one') return { ent: r.ent };
    if (r.kind === 'status') return { msg: message(r.ent.status()) };
    if (r.kind === 'many') return { msg: message(fill(T.MORE_THAN_ONE, { ids: joinIds(r.list.map(e => e.label)) })) };
    if (r.kind === 'ambiguous') return { msg: message(fill(T.COULD_BE, { ids: joinIds(r.list.map(said)) })) };
    const list = names ?? ents.filter(e => e.offered).map(said);
    return { msg: message(list.length ? fill(T.WORKS_ON, { verb: verbWord, ids: joinIds(list) }) : nothingTo(verbWord)) };
}

// ---------------------------------------------------------------------------------------------
// The verbs
// ---------------------------------------------------------------------------------------------

const GAME_VERBS = ['sweep', 'scan', 'confirm', 'signin', 'open', 'look', 'unplug'];
const SHELL_VERBS = Object.freeze([...GAME_VERBS.slice(0, 2), 'check', ...GAME_VERBS.slice(2), 'use', 'nmap', 'msfconsole', 'whoami', 'pwd', 'ps', 'ip', 'help', 'show', 'clear', 'exit', 'panels']);
const MSF_VERBS = Object.freeze([...GAME_VERBS, 'nmap', 'db_nmap', 'hosts', 'services', 'vulns', 'check', 'use', 'run', 'search', 'info', 'set', 'unset',
    'sessions', 'route', 'jobs', 'version', 'desktop', 'creds', 'show', 'back', 'help', 'clear', 'exit', 'panels']);
const ALIASES = Object.freeze({
    shell: Object.freeze({ login: 'signin', connect: 'signin', ls: 'show', run: 'use', quit: 'exit' }),
    msf: Object.freeze({ login: 'signin', connect: 'signin', ls: 'show', exploit: 'run', quit: 'exit', setg: 'set', unsetg: 'unset' })
});

const verbsOf = (prompt) => (prompt === 'msf' ? MSF_VERBS : SHELL_VERBS);
// What `help game` lists: the game's own verbs, and (at the shell prompt) the game forms of check, use and show
const SHELL_GAME_HELP = Object.freeze(['sweep', 'scan', 'check', 'confirm', 'signin', 'open', 'look', 'unplug', 'use', 'show', 'panels']);
const MSF_GAME_HELP = Object.freeze([...GAME_VERBS, 'desktop', 'panels']);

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
    if (prompt !== 'msf' && (MSF_VERBS.includes(t) || Object.prototype.hasOwnProperty.call(ALIASES.msf, t) && !Object.prototype.hasOwnProperty.call(aliases, t))) return { msg: message(fill(T.MSF_ONLY, { verb: t })) };
    if (t === 'ping') return { msg: message(T.PING) };
    // At the framework prompt its own commands win a tie
    const ranked = prompt === 'msf' ? [...verbs.filter(v => !GAME_VERBS.includes(v)), ...verbs.filter(v => GAME_VERBS.includes(v))] : verbs;
    // Neither tool runs a short form: the commands it could start are only our suggestion (the game's verbs too)
    const starts = (w) => t !== '' && w.startsWith(t);
    const byVerb = ranked.filter(starts);
    const pre = byVerb.length ? byVerb : unique(Object.keys(aliases).filter(starts).map(a => aliases[a]));
    const unknown = (meant) => {
        const word = safeEcho(token);
        const one = meant?.[0] ?? null;
        if (prompt !== 'msf') return { msg: refused(fill(T.BASH_UNKNOWN, { word }), bashMeant(meant, prompt)) };
        // A game verb is not one of the framework's commands: our note suggests it, as the shell does
        if (GAME_VERBS.includes(one)) return { msg: refused(fill(T.UNKNOWN_WORD, { word }), bashMeant(meant, prompt)) };
        if (one) return { msg: message(fill(T.UNKNOWN, { word, verb: one })) };
        return { msg: message(fill(T.UNKNOWN_WORD, { word })) };
    };
    if (pre.length) return unknown(pre);
    let best = null;
    let bestD = Infinity;
    for (const v of ranked) {
        const d = editDistance(t, v);
        if (d < bestD) { bestD = d; best = v; }
    }
    // Nothing near it: say what was typed, and where the list is
    return unknown(bestD > 2 ? null : [best]);
}

/** Our note under `command not found`: the commands meant, with where the game's own are listed. */
function bashMeant(meant, prompt) {
    if (!meant?.length) return T.BASH_HELP;
    const list = meant.length === 1 ? meant[0] : `${meant.slice(0, -1).join(', ')} or ${meant[meant.length - 1]}`;
    const game = prompt === 'msf' ? MSF_GAME_HELP : SHELL_GAME_HELP;
    return fill(meant.some(v => game.includes(v)) ? T.BASH_MEANT_GAME : T.BASH_MEANT, { verb: list });
}

// ---------------------------------------------------------------------------------------------
// State of one parse
// ---------------------------------------------------------------------------------------------

function makeState(offers, view, mode) {
    const listed = collectView(view);
    const kept = normMode(mode);
    const all = allModules(view);
    return {
        offers: Array.isArray(offers) ? offers.filter(isObj) : [],
        view: isObj(view) ? view : {},
        listed,
        mode: kept,
        prefixed: false,
        book: addressBook(view),
        modules: listedModules(view, all, kept.listing),
        all
    };
}

const offersOf = (st, action) => st.offers.filter(o => o.action === action);
const rowEntry = (st, id) => st.listed.rows.filter(e => e.row.id === id);

/**
 * A host scanned before, reachable and answering, with no Scan on offer: a repeat scan sends nothing (the server
 * would add nothing) and prints the scan again from the view.
 */
function scannedAgain(st, ent) {
    const row = ent?.row;
    if (!row || !isHostRow(row) || ent.offered || row.scanned !== true || row.responding === false) return false;
    return rowEntry(st, row.id).some(e => !e.down && e.block?.route !== 'down');
}

function scanListed(ent, word, typed = {}) {
    return { kind: 'local', name: 'scan.listed', args: { hostId: ent.row.id, word, ports: typed.ports ?? null, versions: typed.versions !== false } };
}

function offerResult(st, offer, notes = []) {
    if (offer.pending) return message(T.WAITING);
    return { kind: 'offer', offer, notes: notes.slice() };
}

/** A scanner line's offer, with what the line asked the scanner to print. */
function typedOffer(st, offer, notes, typed) {
    const r = offerResult(st, offer, notes);
    return r.kind === 'offer' ? { ...r, typed: { ports: typed.ports ?? null, versions: typed.versions !== false } } : r;
}

/** The status sentence of a host row for a verb that has no offer. */
function hostStatus(verb, e, shown) {
    const { row } = e;
    if (e.down || e.block?.route === 'down') return NO_ROUTE_TEXT;
    if (row.responding === false) return NOT_RESPONDING_TEXT;
    const action = row.kind === 'pc' ? hostAction(row) : null;
    const id = shown || row.id;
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
function resourceStatus(verb, row, view) {
    const action = resourceAction(row);
    if (action === 'locked') return SHARE_LOCKED_TEXT;
    if (verb === 'open') return fill(T.USE_LOOK, { id: resourceWord(view, row.id) });
    return fill(T.USE_OPEN, { id: resourceWord(view, row.id) });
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

/**
 * A check of a finding the view already shows confirmed or false: the first check's answer printed again from the
 * view (terminal-format.js `check.again`), nothing sent. Anything else, or a machine out of reach: its status sentence.
 */
function checkedAgain(st, f) {
    const e = rowEntry(st, f.row.id)[0];
    const reachable = !(e && (e.down || e.block?.route === 'down')) && f.row.responding !== false;
    if (reachable && (f.finding.status === 'confirmed' || f.finding.status === 'false')) return { kind: 'local', name: 'check.again', args: { findingId: f.finding.id } };
    return message(findingStatus(st, f));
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
        // A host is printed by its address; a typed prefix completes its DNS-style name only (an address is typed whole)
        const host = isHostRow(row);
        const shown = host ? hostWord(st.book, st.view, row) || row.id : resourceWord(st.view, row.id);
        const name = host ? (st.book?.names?.[row.id] || shown) : shown;
        ents.push({
            ids: [name], exacts: hostWords(st, row), offered: !!offer, offer, row, shown, label: `${CONTROLS[action].verb} ${name}`,
            status: () => [isHostRow(row) ? hostStatus(verb, e, shown) : resourceStatus(verb, row, st.view)]
        });
    }
    return ents;
}

/** Every word that names a row exactly: its addresses and extra cards' (a resource: also its printed name), every name it has had and their unique first labels, its old id. */
function hostWords(st, row) {
    const out = [row.id];
    if (str(row.address)) out.push(row.address);
    // A share or device is typed as `show` prints it (its name) as well as by its short word
    if (!isHostRow(row)) out.push(resourceWord(st.view, row.id), ...(str(row.name) ? [row.name] : []));
    const book = st.book || {};
    for (const net of Object.values(book.byNetwork || {})) if (isObj(net) && typeof net[row.id] === 'string') out.push(net[row.id]);
    // the address of an extra network card its shell shows (eth1)
    for (const net of Object.values(book.bridges || {})) if (isObj(net) && typeof net[row.id] === 'string') out.push(net[row.id]);
    const aliases = book.aliases || {};
    for (const [name, id] of Object.entries(aliases)) {
        if (id !== row.id) continue;
        out.push(name);
        const label = name.split('.')[0];
        if (Object.entries(aliases).every(([n, other]) => other === row.id || n.split('.')[0] !== label)) out.push(label);
    }
    return unique(out);
}

function networkEnts(st) {
    return st.listed.nets.map(n => {
        const offer = st.offers.find(o => o.action === 'sweep' && o.ids?.networkId === n.id);
        // Printed as its range, never its id; the id still reads as typed
        const range = n.range ?? st.book?.ranges?.[n.id] ?? null;
        return {
            ids: [n.id], exacts: range ? [range] : [], shown: range ?? n.id, offered: !!offer, offer, net: n, label: `sweep ${range ?? n.id}`,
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

/** Every module by its path, the last table's first (with their numbers), so a path always works and a number reads that table. */
function moduleEnts(st) {
    const key = (m) => `${m.findingId}\u0000${m.attackId}`;
    const listed = new Set(st.modules.map(key));
    return [...st.modules, ...st.all.filter(m => !listed.has(key(m)))].map(m => ({
        ids: [m.module], exacts: Number.isInteger(m.number) ? [String(m.number)] : [], offered: true,
        label: Number.isInteger(m.number) ? String(m.number) : m.module, m, status: () => [fill(T.NO_MODULE, { path: m.module })]
    }));
}

const heldIds = (st) => techniqueList(st.view).map(t => t.id);

// ---------------------------------------------------------------------------------------------
// commandFor and helpFor
// ---------------------------------------------------------------------------------------------

/**
 * What `use` is given for a module (a finding, and an attack or the first module of the finding): its path, never a
 * number. Where another module has the same path, `set RHOSTS` (and `set RPORT` where the host has two) moves it
 * to this target; null where even that would not tell them apart (two findings on one port, or a local module, which
 * has neither option: the game verb then).
 */
function moduleName(view, findingId, attackId = null) {
    const all = allModules(view);
    // No attack named (a check): the finding's first module that a path can name
    if (attackId === null) {
        for (const x of all.filter(y => y.findingId === findingId)) {
            const name = pathFor(view, all, x);
            if (name) return name;
        }
        return null;
    }
    const m = all.find(x => x.findingId === findingId && x.attackId === attackId);
    return m ? pathFor(view, all, m) : null;
}

function pathFor(view, all, m) {
    if (!m.shared) return m.module;
    // A local module takes no RHOSTS or RPORT, so nothing typed after its path can pick one of several: the game verb
    if (m.entry?.local) return null;
    // Every module on a shared path is written the same way, the first as the rest, so the form says nothing about which is which
    const same = all.filter(x => norm(x.module) === norm(m.module));
    const onHost = same.filter(x => x.row.id === m.row.id);
    const port = m.service?.port;
    const onPort = onHost.filter(x => String(x.service?.port ?? '') === String(port ?? ''));
    if (onPort.length > 1) return null;
    const address = hostWord(addressBook(view), view, m.row);
    if (!address) return null;
    const rport = onHost.length > 1 && port !== undefined && port !== null ? `; set RPORT ${port}` : '';
    return `${m.module}; set RHOSTS ${address}${rport}`;
}

/**
 * The word a resource (a share, a printer) is printed and typed as: its address where it has one, else its name as
 * one word, where no other resource or machine answers to that word. Its row id only where it has neither.
 */
function resourceWord(view, id) {
    const rows = collectView(view).rows.map(e => e.row);
    const row = rows.find(r => r.id === id);
    if (!row) return id;
    const book = addressBook(view);
    const address = hostWord(book, view, row);
    if (address) return address;
    const word = slug(row.name);
    const taken = rows.some(r => r.id !== id && !isHostRow(r) && slug(r.name) === word)
        || Object.keys(book.aliases || {}).some(n => norm(n) === word || norm(n).split('.')[0] === word);
    return word && !taken ? word : id;
}

/** The Terminal line for an offer (a line `parse` reads back to the same offer). */
export function commandFor(offer, view) {
    const o = offer || {};
    const ids = o.ids || {};
    const verb = CONTROLS[o.action]?.verb;
    switch (o.action) {
        case 'sweep': {
            const net = collectView(view).nets.find(n => n.id === ids.networkId);
            return `nmap -sn ${net?.range ?? addressBook(view).ranges?.[ids.networkId] ?? ids.networkId}`;
        }
        case 'scan': return `nmap -sV ${hostWord(addressBook(view), view, ids.hostId, ids.networkId) || ids.hostId}`;
        case 'check': {
            const row = collectView(view).rows.find(e => e.row.id === ids.hostId)?.row;
            const service = (Array.isArray(row?.services) ? row.services : []).find(s => s && s.name === ids.service);
            const udp = service && serviceCli(service).protocol === 'udp';
            const port = service && service.port !== undefined && service.port !== null ? ` -p ${service.port}` : '';
            return `nmap -sV --script vuln${udp ? ' -sU' : ''}${port} ${hostWord(addressBook(view), view, ids.hostId, ids.networkId) || ids.hostId}`;
        }
        case 'confirm': {
            const m = moduleName(view, ids.findingId);
            if (m) return `msf > use ${m}; check`;
            // A finding with no module (no console attack held): the game verb
            const alias = listedFindings(view).find(f => f.finding.id === ids.findingId)?.alias;
            return alias ? `confirm ${alias}` : null;
        }
        case 'use': {
            const m = moduleName(view, ids.findingId, ids.techniqueId);
            if (m) return `msf > use ${m}; run`;
            // A held attack the console lists no module for (an attack on people): the game verb
            const alias = listedFindings(view).find(f => f.finding.id === ids.findingId)?.alias;
            const attack = shownWord(ids.techniqueId, techniqueList(view).find(t => t.id === ids.techniqueId)?.name);
            return alias && ids.techniqueId ? `use ${attack} on ${alias}` : null;
        }
        case 'sign-in': return `${verb} ${hostWord(addressBook(view), view, ids.hostId, ids.networkId) || ids.hostId}`;
        case 'open': return ids.hostId ? `${verb} ${hostWord(addressBook(view), view, ids.hostId, ids.networkId) || ids.hostId}` : `${verb} ${resourceWord(view, ids.resourceId)}`;
        case 'observe': return `${verb} ${resourceWord(view, ids.resourceId)}`;
        case 'unplug': return verb;
        default: return null;
    }
}

// The shell words the cracker console answers (cli-gen/cracker-console.js). Not SHELL_VERBS: no prefixes, no typo guesses.
const CRACK_HELP = Object.freeze({ john: T.HELP_JOHN, cat: T.HELP_CAT, head: T.HELP_HEAD, tail: T.HELP_TAIL, grep: T.HELP_GREP });

/**
 * One command as the cracker console's words (sudo and a pasted prompt dropped, quotes removed), or null when it
 * is not the cracker's: a local copy of its handles(), so this module imports nothing more.
 */
function crackWords(segment) {
    const words = (segment.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+|["']/g) || []).map(w => w.replace(/["']/g, ''));
    while (words.length > 1 && BEFORE_VERB.test(words[0])) words.shift();
    const [verb, ...args] = words;
    if (Object.hasOwn(CRACK_HELP, verb ?? '')) return words;
    return verb === 'ls' && args.some(a => /(^|\/)loot(\/|$)/.test(a) || /\.(hash|txt)$/.test(a)) ? words : null;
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
        sessions: T.HELP_SESSIONS, route: T.HELP_ROUTE, back: T.HELP_BACK, show: prompt === 'msf' ? T.HELP_SHOW_MSF : T.HELP_SHOW_SHELL,
        clear: T.HELP_CLEAR, exit: T.HELP_EXIT, panels: T.HELP_PANELS, help: T.HELP_HELP,
        msfconsole: T.HELP_MSFCONSOLE, whoami: T.HELP_WHOAMI, pwd: T.HELP_PWD, ps: T.HELP_PS, ip: T.HELP_IP, nmap: T.HELP_NMAP, db_nmap: T.HELP_DB_NMAP, hosts: T.HELP_HOSTS,
        services: T.HELP_SERVICES, vulns: T.HELP_VULNS, creds: T.HELP_CREDS, desktop: T.HELP_DESKTOP,
        jobs: T.HELP_JOBS, version: T.HELP_VERSION,
        ...(prompt === 'msf' ? {} : CRACK_HELP)
    };
    const gameList = () => [T.HELP_HEAD_GAME, ...(prompt === 'msf' ? MSF_GAME_HELP : SHELL_GAME_HELP).map(x => byVerb[x])];
    if (v === null) {
        if (prompt === 'msf') return [T.HELP_HEAD_MSF, ...verbsOf(prompt).map(x => byVerb[x])];
        return [T.HELP_HEAD_SHELL, ...SHELL_VERBS.filter(x => !SHELL_GAME_HELP.includes(x)).map(x => byVerb[x]),
            ...Object.values(CRACK_HELP), ...gameList()];
    }
    if (v === 'game') return gameList();
    if (v === 'nmap' || v === 'db_nmap') return [T.HELP_NMAP_FORMS, T.HELP_NMAP_VALUE, T.HELP_NMAP_KNOWN];
    return byVerb[v] ? [byVerb[v]] : [];
}

// ---------------------------------------------------------------------------------------------
// The game verbs
// ---------------------------------------------------------------------------------------------

/**
 * Words a line has left over, nothing sent: ONE_TARGET only where one of them is another target (a listed host,
 * network or finding); otherwise our note naming what was not read, and `next` (what to type instead) when given.
 */
function notSent(words, next = '') {
    return { kind: 'message', lines: [], notes: [fill(T.NOT_SENT, { words: safeWords(words.join(' ')) }), ...(next ? [next] : [])] };
}

/** What a typed word names (a host, a network or a finding listed here), so that two spellings of one thing count once. */
function targetOf(st, word) {
    const rowId = rowIdOf(st.book, word);
    if (rowId) return rowId;
    const ents = [...networkEnts(st), ...hostEnts(st, 'scan', 'scan', () => true), ...findingEnts(st, 'confirm')];
    const e = ents.find(x => x.ids.some(k => norm(k) === norm(word)) || (x.exacts || []).some(k => norm(k) === norm(word)));
    return e ? e.row?.id ?? e.net?.id ?? e.f.finding.id : null;
}
const targetCount = (st, words) => new Set(words.map(w => targetOf(st, w)).filter(Boolean)).size;
/** More operands than the command reads (`used` of them). Only two different listed targets make it "one target". */
function leftover(st, args, used, next = '') {
    if (targetCount(st, args) > 1) return ours(T.ONE_TARGET);
    const at = args.findIndex(w => targetOf(st, w));
    return notSent(at < 0 ? args.slice(used) : args.filter((w, i) => i !== at), next);
}

/** A command that takes no words: any word after it is named, nothing sent. */
function needNoMore(args, verb = '') {
    return args.length > 0 ? notSent(args, verb ? fill(T.ON_ITS_OWN, { verb }) : '') : null;
}

function sweepListed(net, notes = []) {
    const r = { kind: 'local', name: 'sweep.listed', args: { networkId: net.id, block: net.block, rows: net.rows } };
    return notes.length ? { ...r, notes: notes.slice() } : r;
}

function doSweep(st, args) {
    if (args.length > 1) return leftover(st, args, 1);
    const ents = networkEnts(st);
    if (!args.length) {
        const on = ents.filter(e => e.offered);
        if (on.length === 1) return offerResult(st, on[0].offer);
        if (on.length > 1) return message(fill(T.NAME_NETWORK, { ids: joinIds(on.map(said)) }));
        const up = ents.filter(e => !e.net.down);
        if (up.length === 1) return sweepListed(up[0].net);
        return message(up.length ? fill(T.NAME_NETWORK, { ids: joinIds(up.map(said)) }) : T.NO_NETWORK);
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
    if (args.length > 1) return leftover(st, args, 1);
    const ents = hostEnts(st, verb, action, kinds);
    if (!args.length) {
        const names = ents.filter(e => e.offered).map(said);
        return message(names.length ? fill(T.WORKS_ON, { verb, ids: joinIds(names) }) : nothingTo(verb));
    }
    // A scanned host scanned again: the same report from the view, nothing sent
    if (verb === 'scan') {
        const again = resolveWord(args[0], ents);
        if (again.kind === 'status' && scannedAgain(st, again.ent)) return scanListed(again.ent, args[0]);
    }
    const r = lookup(args[0], ents, verb);
    if (r.msg) return r.msg;
    // The sign-in screen takes over from the Terminal, so say so before it closes
    const notes = verb === 'signin' && r.ent.offer?.action === 'sign-in' ? [fill(T.OPENING_SIGNIN, { host: r.ent.shown })] : [];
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
        // A mission's service name with an underscore reads dashed (serviceWord); the name as written still types
        const word = serviceWord(o.ids.service);
        return { ids: unique([word, o.ids.service]), exacts: port ? [port] : [], offered: true, offer: o, port, service: s, label: `check ${hostWord(st.book, st.view, hostId) || hostId} ${word}`, status: () => [T.NOT_ON_OFFER] };
    });
}

function doCheck(st, typed) {
    // -p <port> names the service by its port, as with nmap
    const args = [...typed];
    let port = null;
    const at = args.findIndex(w => /^-p\d*$/.test(w));
    if (at >= 0) {
        const joined = args[at].slice(2);
        const value = joined || args[at + 1] || '';
        if (/^\d+$/.test(value)) {
            port = value;
            args.splice(at, joined ? 1 : 2);
        }
    }
    if (args.length > (port === null ? 2 : 1)) return leftover(st, args, port === null ? 2 : 1);
    const hostEntsAll = hostEnts(st, 'check', 'check', isHostRow);
    // a host with check offers counts as offered whatever the first of them is
    for (const e of hostEntsAll) e.offered = serviceEnts(st, e.row.id).length > 0;
    if (!args.length) {
        const names = hostEntsAll.filter(e => e.offered).map(said);
        return message(names.length ? fill(T.WORKS_ON, { verb: 'check', ids: joinIds(names) }) : fill(T.NOTHING_TO, { verb: 'check' }));
    }
    const r = lookup(args[0], hostEntsAll, 'check');
    // An address typed before anything can be checked: the next step is a scan of it
    if (r.msg && ADDRESS_RE.test(args[0]) && !hostEntsAll.some(e => e.offered)) return message(fill(T.SCAN_FIRST, { host: args[0] }));
    if (r.msg) return r.msg;
    const services = serviceEnts(st, r.ent.row.id);
    if (port !== null) {
        const on = services.find(s => String(s.port ?? '') === port);
        if (on) return offerResult(st, on.offer);
        return message(`${T.NAME_PORT} ${joinIds(services.map(s => s.port ?? s.ids[0]))}`);
    }
    if (args.length === 1) {
        if (services.length === 1) return offerResult(st, services[0].offer);
        return message(`${T.NAME_SERVICE} ${joinIds(services.map(s => (s.port ? `${s.ids[0]} (${s.port})` : s.ids[0])))}`);
    }
    const s = lookup(args[1], services, 'check', services.map(x => x.ids[0]));
    if (s.msg) return s.msg;
    return offerResult(st, s.ent.offer);
}

function doConfirm(st, args) {
    if (args.length > 1) return leftover(st, args, 1);
    const ents = findingEnts(st, 'confirm');
    if (!args.length) {
        const names = ents.filter(e => e.offered).map(e => e.ids[0]);
        return message(names.length ? fill(T.WORKS_ON, { verb: 'confirm', ids: joinIds(names) }) : fill(T.NOTHING_TO, { verb: 'confirm' }));
    }
    const again = resolveWord(args[0], ents);
    if (again.kind === 'status') return checkedAgain(st, again.ent.f);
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
    if (a.length >= 3 && norm(a[1]) === 'on') a = [a[0], ...a.slice(2)];
    // Words past the attack and its finding: the listed target is the finding, wherever it was typed
    let extra = [];
    if (a.length > 2) {
        if (targetCount(st, a.slice(1)) > 1) return ours(T.ONE_TARGET);
        const at = a.findIndex((w, i) => i > 0 && targetOf(st, w));
        const on = at < 0 ? 1 : at;
        extra = a.filter((w, i) => i > 0 && i !== on);
        a = [a[0], a[on]];
    }
    if (a.length === 0) {
        const held = techniqueEnts(st).map(x => x.ids[0]);
        return message(T.USE_FORM, held.length ? fill(T.TECHNIQUES_HELD_WORDS, { ids: joinIds(held) }) : T.HOLD_NONE);
    }
    if (a.length < 2) return message(T.USE_FORM);
    const techs = techniqueEnts(st);
    const t = lookup(a[0], techs, 'use', techs.map(x => x.ids[0]));
    if (t.msg) {
        if (extra.length) return notSent(extra);
        const held = techs.map(x => x.ids[0]);
        return message(held.length ? fill(T.TECHNIQUES_HELD, { ids: joinIds(held) }) : T.HOLD_NONE);
    }
    const fs = lookup(a[1], findingEnts(st, 'use'), 'use');
    if (fs.msg) return extra.length ? notSent(extra) : fs.msg;
    const offer = useOfferFor(st, t.ent.tech.id, fs.ent.f.finding.id);
    if (!offer) return message(findingStatus(st, fs.ent.f));
    const sent = offerResult(st, offer);
    return extra.length ? withNotes(sent, [fill(T.NMAP_IGNORED, { flag: safeWords(extra.join(' ')) })]) : sent;
}

function doUnplug(st, args) {
    if (args.length) return needNoMore(args, 'unplug');
    const o = offersOf(st, 'unplug')[0];
    return o ? offerResult(st, o) : message(T.NO_UNPLUG);
}

// ---------------------------------------------------------------------------------------------
// The scanner form
// ---------------------------------------------------------------------------------------------

const VALUE_FLAGS = Object.freeze(['-p', '--script', '-oN', '-oX', '-oG', '-oA', '--top-ports', '--min-rate', '--max-retries', '-e']);
const KNOWN_FLAGS = Object.freeze(['-sS', '-sT', '-sU', '-sV', '-sC', '-A', '-O', '-Pn', '-n', '-v', '-vv', '-T0', '-T1', '-T2', '-T3', '-T4', '-T5', '-sn']);

// nmap's own long options (it reads them after one dash or two, and takes a unique first part): the ones this
// simulation does not act on are accepted with our note. Those after `=` take a value, as the next word or after `=`.
const NMAP_LONG = Object.freeze(['version', 'verbose', 'help', 'iflist', 'release-memory', 'open', 'defeat-rst-ratelimit',
    'defeat-icmp-ratelimit', 'randomize-hosts', 'osscan-limit', 'osscan-guess', 'fuzzy', 'packet-trace', 'version-trace', 'send-eth',
    'send-ip', 'no-stylesheet', 'webxml', 'rH', 'vv', 'ff', 'privileged', 'unprivileged', 'append-output', 'noninteractive', 'badsum',
    'traceroute', 'reason', 'allports', 'version-light', 'version-all', 'system-dns', 'resolve-all', 'unique', 'log-errors',
    'deprecated-xml-osclass', 'adler32', 'disable-arp-ping', 'script-trace', 'script-updatedb', 'discovery-ignore-rst']);
const NMAP_LONG_VALUE = Object.freeze(['datadir', 'servicedb', 'versiondb', 'max-os-tries', 'max-parallelism', 'min-parallelism',
    'timing', 'max-rtt-timeout', 'min-rtt-timeout', 'initial-rtt-timeout', 'excludefile', 'exclude', 'max-hostgroup', 'min-hostgroup',
    'scanflags', 'host-timeout', 'scan-delay', 'max-scan-delay', 'max-retries', 'oA', 'oN', 'oM', 'oG', 'oS', 'oH', 'oX', 'iR', 'sI',
    'source-port', 'data', 'data-string', 'data-length', 'stylesheet', 'mtu', 'spoof-mac', 'ttl', 'version-intensity', 'stats-every',
    'route-dst', 'resume', 'script', 'script-args', 'script-args-file', 'script-help', 'script-timeout', 'ip-options', 'min-rate',
    'max-rate', 'dns-servers', 'port-ratio', 'top-ports', 'nsock-engine', 'proxies', 'proxy']);
// Its one-letter options after one dash: these take a value (attached, or the next word when alone)
const NMAP_SHORT = '46AbDdeFfghIiMmnOoPpqRrSsTVv';
const NMAP_SHORT_VALUE = 'bDegiMmopST';

/** How nmap reads an option it knows and this simulation ignores: `{ value }` (whether it takes one), or null when nmap doesn't know it. */
function nmapOption(tok) {
    const eq = tok.indexOf('=');
    const name = (eq > 0 ? tok.slice(0, eq) : tok).replace(/^--?/, '');
    if (name === '') return null;
    const all = [...NMAP_LONG, ...NMAP_LONG_VALUE];
    const exact = all.find(n => n === name);
    const pre = all.filter(n => n.startsWith(name));
    const long = exact ?? (pre.length === 1 ? pre[0] : null);
    if (long) return { value: NMAP_LONG_VALUE.includes(long) && eq < 0 };
    if (tok.startsWith('--') || !NMAP_SHORT.includes(name[0])) return null;
    return { value: name.length === 1 && NMAP_SHORT_VALUE.includes(name) };
}

/** A `-p` list this scanner prints: numbers and ranges from 0 to 65535, each range low to high. */
function portsOk(value) {
    const parts = String(value).split(',');
    return parts.length > 0 && parts.every(part => {
        const m = /^(\d{1,5})(-(\d{1,5}))?$/.exec(part);
        return !!m && Number(m[1]) <= 65535 && (!m[2] || (Number(m[3]) <= 65535 && Number(m[1]) <= Number(m[3])));
    });
}

/** nmap's own refusal of a line it can't run, then our hint: drawn by the scanner, nothing sent. */
const nmapError = (kind, args = {}) => ({ kind: 'local', name: 'nmap.error', args: { kind, ...args } });
const isOneAddress = (w) => /^\d{1,3}(\.\d{1,3}){3}$/.test(w) && w.split('.').every(n => Number(n) <= 255);
const looksLikeAddress = (w) => /^[\d.]+(\/\d+)?$/.test(w) || /^[\d.]*\d+-\d+[\d.]*$/.test(w);

/**
 * A target as nmap reads it: each part of a dotted address is a decimal number, leading zeros and all
 * (`010` is ten, not octal), and `/32` is the one machine.
 */
function nmapTarget(word) {
    const bare = word.replace(/\/32$/, '') || word;
    const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)(\/\d+)?$/.exec(bare);
    if (!m || m.slice(1, 5).some(n => Number(n) > 255)) return bare;
    return `${m.slice(1, 5).map(Number).join('.')}${m[5] ?? ''}`;
}

/** `nmap` typed at the framework prompt runs the system's nmap: msfconsole says so first. */
function execLine(args, r) {
    const exec = { kind: 'local', name: 'nmap.exec', args: { line: ['nmap', ...args].join(' ') } };
    return { ...r, before: [exec, ...(r.before || [])] };
}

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
                if (value === null) return nmapError('missing', { flag: name });
                if (name === '-p') portValue = value;
                if (name === '--script') script = true;
                continue;
            }
            if (name === '-p' || (name.startsWith('-p') && /^-p[\d,-]+$/.test(name))) {
                portValue = name.slice(2) || null;
                continue;
            }
            if (KNOWN_FLAGS.includes(name)) { flags.add(name); continue; }
            const known = nmapOption(tok);
            // An option nmap itself doesn't know: its own error
            if (!known && tok.length > 1) return nmapError('flag', { flag: safeWords(tok) });
            if (known?.value) {
                if (i + 1 >= args.length) return nmapError('missing', { flag: name });
                i++;
            }
            notes.push(fill(T.NMAP_IGNORED, { flag: safeWords(tok) }));
            continue;
        }
        targets.push(tok);
    }
    if (targets.length > 1) return withNotes(leftover(st, targets, 1), notes);
    if (targets.length) targets[0] = nmapTarget(targets[0]);
    if (!targets.length) return args.length ? nmapError('noTarget') : doHelp(st, ['nmap']);
    if (portValue !== null && !portsOk(portValue)) return nmapError('ports', { value: safeWords(portValue) });

    // The network and the host entities together, so a shared word gives the both-matches answer
    const nets = networkEnts(st);
    const action = script ? 'check' : 'scan';
    const hosts = hostEnts(st, script ? 'check' : 'scan', action, isHostRow);
    if (script) for (const e of hosts) e.offered = serviceEnts(st, e.row.id).length > 0;
    for (const e of hosts) e.isHost = true;
    // What the line asked the scanner to print: the typed port list and whether -sV or -A asked for versions
    const typed = { ports: portValue !== null && flags.has('-sU') ? `U:${portValue}` : portValue, versions: flags.has('-sV') || flags.has('-A') };
    // A scanned host scanned again: the same report from the view, as the line asks for it, nothing sent
    if (!script) {
        const again = resolveWord(targets[0], [...nets, ...hosts]);
        if (again.kind === 'status' && again.ent.isHost && scannedAgain(st, again.ent)) {
            return flags.has('-sn') ? message(T.NMAP_SN_HOST) : { ...scanListed(again.ent, targets[0], typed), notes: notes.slice() };
        }
    }
    const found = resolveWord(targets[0], [...nets, ...hosts]);
    // A listed host that is switched off: nmap's host-down report, nothing sent
    if (found.kind === 'status' && found.ent.isHost && found.ent.row.responding === false && !rowEntry(st, found.ent.row.id).some(e => e.down || e.block?.route === 'down')) {
        return withNotes(nmapError('down'), notes);
    }
    // A name nothing answers to: nmap can't resolve it (an address keeps our list of what is here)
    if (found.kind === 'none' && !looksLikeAddress(targets[0])) {
        return withNotes(nmapError('name', { name: safeWords(targets[0]), machines: hosts.map(e => e.ids[0]) }), notes);
    }
    // One address that no listed machine or network has: nmap finds no host up there, nothing sent. Only an exact
    // match counts (nmap does not complete addresses), and an address the player can't see answers as an invented one.
    const named = (e) => e.ids.some(k => norm(k) === norm(targets[0])) || (e.exacts || []).some(k => norm(k) === norm(targets[0]));
    if (isOneAddress(targets[0]) && ![...nets, ...hosts].some(named)) {
        return withNotes(nmapError('nohost', { pn: flags.has('-Pn') }), notes);
    }
    // `-p` with a network: the sweep runs as it would, and one note says it looked at no ports
    const sweepNotes = () => (portValue === null ? notes : [...notes, T.NMAP_SWEEP_PORTS]);
    // -sV or -A on a network: a version scan of each host the sweep listed (cli-gen/range-scan.js)
    const range = !script && !flags.has('-sn') && typed.versions;
    const rangeScan = (net) => ({ kind: 'local', name: 'nmap.range', notes: notes.slice(),
        args: { networkId: net.id, range: net.range ?? st.book?.ranges?.[net.id] ?? null, ports: typed.ports } });
    const r = lookup(targets[0], [...nets, ...hosts], script ? 'check' : 'scan',
        unique([...nets.filter(e => e.offered).map(said), ...hosts.filter(e => e.offered).map(said)]));
    if (r.msg) {
        // A listed block with no sweep on offer answers with its hosts
        const hit = networkTarget(targets[0], [...nets, ...hosts]);
        if (hit?.listed) return range ? rangeScan(hit.listed) : sweepListed(hit.listed, sweepNotes());
        return r.msg;
    }
    const ent = r.ent;
    if (!ent.isHost) {
        if (range) return rangeScan(ent.net);
        if (['-sV', '-sS', '-sT', '-A'].some(f => flags.has(f))) notes.push(T.NMAP_VERSIONS);
        return offerResult(st, ent.offer, sweepNotes());
    }
    if (flags.has('-sn')) return message(T.NMAP_SN_HOST);
    if (!script) return typedOffer(st, ent.offer, notes, typed);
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
        return services.length ? portList() : message(fill(T.NO_SERVICES, { host: ent.shown }));
    }
    const protocol = serviceCli(chosen.service).protocol;
    if ((flags.has('-sU') ? 'udp' : 'tcp') !== protocol && (flags.has('-sU') || protocol === 'udp')) {
        notes.push(fill(T.NMAP_PROTOCOL, { port: chosen.port ?? chosen.ids[0], protocol }));
    }
    return typedOffer(st, chosen.offer, notes, { ports: null, versions: typed.versions });
}

// ---------------------------------------------------------------------------------------------
// The framework form
// ---------------------------------------------------------------------------------------------

const currentModule = (st) => (st.mode.module && st.mode.technique
    ? st.all.find(m => m.findingId === st.mode.module && m.attackId === st.mode.technique) || null : null);

/**
 * Select a module: the mode keeps its finding and attack; label options and the session start afresh. A path several
 * targets share loads with RHOSTS unset (opts RHOSTS ''), as the real tool loads a module with no target, unless a
 * finding alias named the target.
 */
function selectModule(st, picked, { byAlias = false } = {}) {
    const unset = picked.shared && !byAlias;
    const m = unset ? standIn(st, picked) : picked;
    const opts = unset ? { RHOSTS: '' } : {};
    st.mode = { ...st.mode, prompt: 'msf', module: m.findingId, technique: m.attackId, session: null, opts };
    return { kind: 'local', name: 'msf.use', args: { findingId: m.findingId, alias: m.alias, attackId: m.attackId, module: m.module, number: picked.number }, mode: { ...st.mode } };
}

/**
 * The module that stands for a shared path while RHOSTS is unset: the first on that path in finding order (allModules),
 * never the listing's row, so nothing the console then shows (RPORT, info) follows which target fits.
 */
function standIn(st, m) {
    return st.all.find(x => norm(x.module) === norm(m.module)) || m;
}

/** `search`: the table is drawn by framework-console.js; the mode keeps the rows it prints, so `use <n>` reads those. */
function searchResult(st, word) {
    st.modules = modulesOf(st.view, word);
    const mode = { ...st.mode, listing: st.modules.map(m => [m.findingId, m.attackId]) };
    st.mode = mode;
    return { kind: 'local', name: 'msf.search', args: { word }, mode: { ...mode } };
}

const numberList = (mods) => joinIds(mods.map(m => (Number.isInteger(m.number) ? `${m.number} (${m.module})` : m.module)));

/** `use`, then the setg RHOSTS as if `set RHOSTS` were typed straight after it. */
function doModuleUse(st, args) {
    const r = chooseModule(st, args);
    if (r.name !== 'msf.use' || !st.mode.globals) return r;
    const m = currentModule(st);
    if (!m || !moduleOptions(m, st.mode).some(o => o.name === 'RHOSTS')) return r;
    const out = moveToHost(st, m, st.mode.globals.RHOSTS);
    return out ? { ...r, args: { ...r.args, then: out }, mode: { ...st.mode } } : { ...r, mode: { ...st.mode } };
}

function chooseModule(st, args) {
    // "use <attack> on <finding>" is the game verb in either mode: commandFor writes it for an attack with no module
    if (args.length >= 3 && args.slice(1, -1).some(w => norm(w) === 'on')) return doUseGame(st, args);
    if (args.length > 1) return needNoMore(args.slice(1));
    if (!args.length) return noModuleLoaded(T.SELECT_MODULE);
    const pick = pickModule(st, args[0]);
    return pick.m ? selectModule(st, pick.m, { byAlias: pick.byAlias === true }) : (pick.r || noModule(args[0]));
}

/** The module a word names, as `use` reads it: `{ m }`, `{ r }` (a result that asks for a number), or `{}` for none. */
function pickModule(st, word) {
    // A finding alias picks its module when the last table lists one (with several, the player picks by number);
    // when that table has none for it, the finding's first module
    const byAlias = st.modules.filter(m => norm(m.alias) === norm(word));
    if (byAlias.length === 1) return { m: byAlias[0], byAlias: true };
    if (byAlias.length > 1) return { r: message(fill(T.PICK_NUMBER, { ids: numberList(byAlias) })) };
    const unlisted = st.all.find(m => norm(m.alias) === norm(word));
    if (unlisted) return { m: unlisted, byAlias: true };
    const r = resolveWord(word, moduleEnts(st));
    if (r.kind === 'one') return { m: r.ent.m };
    if (r.kind === 'many' || r.kind === 'ambiguous') {
        // A path several targets share: the first listed, as the real tool loads one module; set RHOSTS moves it
        const exact = r.list.filter(e => norm(e.m.module) === norm(word));
        if (exact.length) return { m: exact[0].m };
        return { r: message(fill(T.PICK_NUMBER, { ids: numberList(r.list.map(e => e.m)) })) };
    }
    return {};
}

function doModuleCheck(st, args, typed = 'check') {
    const m = currentModule(st);
    if (!m) return noCommand(typed);
    if (args.length) return args.every(w => PAIR.test(w)) ? withPairs(st, args, () => doModuleCheck(st, [], typed)) : notSent(args.filter(w => !PAIR.test(w)), fill(T.PICK_TARGET, { verb: 'check' }));
    if (sessionUnset(st.view, st.mode)) return refused(T.SESSION_REQUIRED, T.SESSION_REQUIRED_NOTE);
    if (!runsInSession(m) && rhostsUnset(st)) return refused(T.RHOSTS_REQUIRED, T.RHOSTS_REQUIRED_NOTE);
    const offer = st.offers.find(o => o.action === 'confirm' && o.ids?.findingId === m.findingId);
    if (!offer) return checkedAgain(st, { finding: m.finding, row: m.row });
    return offerResult(st, offer);
}

// `run` sends the use offer for the selected attack and finding, as the Panels' Run does. The scene sends it through
// view-controls.js runAttack, which checks an untested finding first and stops on a false one, in both skins.
function doRun(st, args, typed = 'run') {
    const m = currentModule(st);
    if (!m) return noCommand(typed, heldIds(st).length ? T.SELECT_NOTE : T.HOLD_NONE);
    if (args.length) return args.every(w => PAIR.test(w)) ? withPairs(st, args, () => doRun(st, [], typed)) : notSent(args.filter(w => !PAIR.test(w)), fill(T.PICK_TARGET, { verb: 'run' }));
    if (sessionUnset(st.view, st.mode)) return refused(T.SESSION_REQUIRED, T.SESSION_REQUIRED_NOTE);
    if (!runsInSession(m) && rhostsUnset(st)) return refused(T.RHOSTS_REQUIRED, T.RHOSTS_REQUIRED_NOTE);
    const offer = useOfferFor(st, m.attackId, m.findingId);
    if (!offer) return message(findingStatus(st, { finding: m.finding, row: m.row }));
    return offerResult(st, offer);
}

function doInfo(st, args) {
    // `info <n>` and `info <path>`: the module `use` would load, described without selecting it
    if (args.length > 1) return needNoMore(args.slice(1), 'info');
    if (args.length === 1) {
        const pick = pickModule(st, args[0]);
        if (pick.r) return pick.r;
        if (!pick.m) return refused(fill(T.INFO_NO_MODULE, { path: safeWords(args[0]) }),
            /^\d+$/.test(String(args[0])) ? fill(T.NO_NUMBER_NOTE, { n: String(args[0]) }) : T.NO_MODULE_NOTE);
        const cur = currentModule(st);
        const pathOnly = pick.m.shared && !pick.byAlias;
        // A shared path's row is the module loaded when that path is loaded, whichever target it now points at
        const same = cur && ((cur.findingId === pick.m.findingId && cur.attackId === pick.m.attackId) || (pathOnly && norm(cur.module) === norm(pick.m.module)));
        const other = !same;
        const unset = other ? pathOnly : rhostsUnset(st);
        const shown = other ? (unset ? standIn(st, pick.m) : pick.m) : cur;
        return { kind: 'local', name: 'msf.info', args: { findingId: shown.findingId, alias: shown.alias, attackId: shown.attackId, ...(other ? { other: true } : {}), ...(unset ? { unset: true } : {}) } };
    }
    const m = currentModule(st);
    if (!m) return noModuleLoaded(T.SELECT_MODULE);
    return { kind: 'local', name: 'msf.info', args: { findingId: m.findingId, alias: m.alias, attackId: m.attackId } };
}

function doShowMsf(st, args) {
    if (args.length > 1) return notSent(args.slice(1));
    const w = norm(args[0] ?? '');
    if (w === 'payloads') return message(T.PAYLOADS);
    if (w === 'exploits' || w === 'modules') return searchResult(st, '');
    if (w === 'sessions') return doSessions(st, []);
    if (w === 'info') return doInfo(st, []);
    if (w === '' || !'options'.startsWith(w)) return message(T.SHOW_FORM);
    const m = currentModule(st);
    if (!m) return { kind: 'local', name: 'msf.options', args: {} };
    return { kind: 'local', name: 'msf.options', args: { findingId: m.findingId, alias: m.alias, attackId: m.attackId } };
}

/** The rows with a session that answers, in view order; their numbers come from numberedSessions. */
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

/**
 * Rows whose session is kept through an outage: a row of a down network, or a powered-down host, that names the
 * account the session is kept for (`heldAs`). Its session comes back with the link, under the same number.
 */
export function keptSessionRows(view) {
    const out = [];
    for (const e of collectView(view).rows) {
        const row = e.row;
        if (out.some(r => r.id === row.id) || !str(row?.heldAs)) continue;
        if (e.down || row.responding === false) out.push(row);
    }
    return out;
}

/**
 * Every session the view shows, `{ row, number, kept }`, by number. The ONE place a session number comes from
 * (terminal-addresses.js sessionNumbers keeps them per game): `sessions`, `sessions -i`, `set SESSION`, `desktop`,
 * completion, the opened line and the session shell all read it. `alsoId`: a row about to hold a session.
 */
export function numberedSessions(view, alsoId = null) {
    const listed = sessionRows(view);
    const kept = keptSessionRows(view).filter(r => !listed.some(x => x.id === r.id));
    const probe = alsoId !== null && !listed.some(r => r.id === alsoId) && !kept.some(r => r.id === alsoId)
        ? sessionRows(view, alsoId).find(r => r.id === alsoId) ?? null : null;
    const live = probe ? [...listed, probe] : listed;
    const all = [...live.map(row => ({ row, kept: false })), ...kept.map(row => ({ row, kept: true }))];
    // Rows the view shows with no session: a number saved for one of them has gone for good
    const held = new Set(all.map(e => e.row.id));
    const without = collectView(view).rows.map(e => e.row?.id).filter(id => typeof id === 'string' && !held.has(id));
    let numbers;
    try { numbers = sessionNumbers([...listed, ...kept].map(r => r.id), { without, probe: probe?.id ?? null }); } catch (e) { numbers = {}; }
    return all.map((e, i) => ({ ...e, number: Number.isInteger(numbers[e.row.id]) ? numbers[e.row.id] : i + 1 }))
        .sort((a, b) => a.number - b.number);
}

/** The session number of `rowId` (numbered as a new session when the view does not list one there yet). */
export function sessionNumberOf(view, rowId) {
    const id = typeof rowId === 'string' && rowId ? rowId : null;
    const e = id ? numberedSessions(view, id).find(x => x.row.id === id) : null;
    return e ? e.number : 1;
}

/** The numbers of the sessions that answer now (kept ones wait for their link). */
const liveNumbers = (view) => numberedSessions(view).filter(e => !e.kept).map(e => String(e.number));

/** The answering session with number `n`, else null. */
const liveSession = (view, n) => numberedSessions(view).find(e => !e.kept && String(e.number) === String(n).trim())?.row ?? null;

/**
 * `sessions` lists; `sessions -i <n>` enters that session's shell (network-view-terminal.js runs it through
 * cli-gen/session-shell.js). It sends nothing: only `desktop`, typed in the shell, sends the row's Open offer.
 */
function doSessions(st, args) {
    if (args.length === 0 || (args.length === 1 && (args[0] === '-l' || args[0] === '--list'))) return { kind: 'local', name: 'msf.sessions', args: {} };
    // `sessions <n>` is the real tool's short way to interact, as `sessions -i <n>` and `sessions --interact <n>`
    const bare = /^\d+$/.test(args[0]);
    if (!bare && args[0] !== '-i' && args[0] !== '--interact') return message(T.SESSIONS_FORM);
    const n = bare ? args[0] : (args[1] ?? '');
    const extra = args.slice(bare ? 1 : 2);
    if (extra.length) return notSent(extra);
    const row = liveSession(st.view, n);
    if (!row) return message(fill(T.NO_SESSION_NUMBER, { n: safeEcho(n) }));
    return { kind: 'local', name: 'msf.interact', args: { number: Number(String(n).trim()), rowId: row.id } };
}

/**
 * `desktop [n]`: the Open offer of a session, as `sessions -i <n>` sends it. With no number: the session
 * SESSION names, else the only one; a number or a host id picks one.
 */
function doDesktop(st, args) {
    if (args.length > 1) return leftover(st, args, 1);
    const live = numberedSessions(st.view).filter(e => !e.kept);
    const rows = live.map(e => e.row);
    if (!rows.length) return message(T.NO_SESSION_YET);
    let row = null;
    if (args.length) {
        const n = Number(args[0]);
        const named = Number.isInteger(n) ? null : rowIdOf(st.book, args[0]);
        row = Number.isInteger(n) ? liveSession(st.view, args[0]) : rows.find(r => r.id === named || [r.id, r.address].some(k => k && norm(k) === norm(args[0])));
        if (!row) return message(fill(T.NO_SESSION_NUMBER, { n: safeEcho(args[0]) }));
    } else if (st.mode.session && liveSession(st.view, st.mode.session)) {
        row = liveSession(st.view, st.mode.session);
    } else if (rows.length === 1) {
        row = rows[0];
    } else {
        return message(fill(T.WHICH_SESSION, { ids: live.map(e => String(e.number)).join(', ') }));
    }
    return doHostVerb(st, 'open', 'open', [row.id], isOpenable);
}

/** A listing command (hosts, services, vulns, creds): no argument, sends nothing; another module draws it. */
const listing = (name, args) => needNoMore(args, name.replace(/^msf\./, '')) || { kind: 'local', name, args: {} };

/** The columns `hosts` prints, and the only ones `hosts -c` takes (framework-console.js draws them). */
export const HOSTS_COLUMNS = Object.freeze(['address', 'name', 'purpose', 'info', 'comments']);
// The `hosts` and `services` options that work here (null: accepted and ignored). -R only sets RHOSTS: nothing is sent
const LISTING_FLAGS = Object.freeze({
    hosts: Object.freeze({ '-c': 'columns', '--columns': 'columns', '-S': 'search', '--search': 'search', '-R': 'rhosts', '--rhosts': 'rhosts',
        '-u': 'up', '--up': 'up', '-v': null }),
    services: Object.freeze({ '-p': 'ports', '--port': 'ports', '-s': 'names', '--name': 'names', '-S': 'search', '--search': 'search',
        '-R': 'rhosts', '--rhosts': 'rhosts', '-u': 'up', '--up': 'up', '-v': null })
});
// The real tool's other options for these two (adding, deleting, tagging, writing a file, ordering): not kept here
const LISTING_ELSEWHERE = Object.freeze({
    hosts: Object.freeze(['-a', '--add', '-d', '--delete', '-C', '-o', '-O', '-i', '--info', '-n', '--name', '-m', '--comment', '-t', '--tag']),
    services: Object.freeze(['-a', '--add', '-d', '--delete', '-c', '-r', '-o', '-O', '-U', '--update'])
});
const NAMES_MAX = 16;
const SEARCH_MAX = 40;
const PORT_PARTS_MAX = 32;

/** `-p 80`, `-p 22,80` or `-p 1-1024` as `[low, high]` pairs; null when it is not one of those forms. */
export function portRanges(text) {
    const parts = String(text ?? '').split(',');
    if (parts.length > PORT_PARTS_MAX) return null;
    const out = [];
    for (const part of parts) {
        const m = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(part);
        if (!m) return null;
        const low = Number(m[1]);
        const high = m[2] === undefined ? low : Number(m[2]);
        if (low < 1 || high > 65535 || low > high) return null;
        out.push([low, high]);
    }
    return out;
}

/**
 * `hosts [-c <columns>] [-S <word>] [-R]` and `services [-p <ports>] [-S <word>] [-R]`: what to list, drawn by
 * framework-console.js. The search word is plain text (never a pattern); `-R` is carried for the renderer, which sets
 * RHOSTS as `set RHOSTS` does. A missing value, a bad column or a bad port is refused in the real tool's words.
 */
function doListing(st, verb, args) {
    const flags = LISTING_FLAGS[verb];
    const out = {};
    const notes = [];
    const rest = [];
    for (let i = 0; i < args.length; i++) {
        const flag = args[i];
        if (!Object.prototype.hasOwnProperty.call(flags, flag)) { rest.push(flag); continue; }
        const key = flags[flag];
        if (key === null) { notes.push(fill(T.NMAP_IGNORED, { flag })); continue; }
        if (key === 'rhosts') { out.rhosts = true; continue; }
        if (key === 'up') { out.up = true; continue; }
        const value = args[i + 1];
        if (value === undefined || value.startsWith('-')) return message(fill(T.ARG_REQUIRED, { flag }));
        i++;
        if (key === 'columns') {
            const names = unique(value.split(',').map(c => c.trim().toLowerCase()).filter(Boolean));
            if (!names.length) return message(T.COLUMNS_EMPTY);
            if (names.some(c => !HOSTS_COLUMNS.includes(c))) return message(fill(T.COLUMNS_BAD, { list: HOSTS_COLUMNS.join('|') }));
            // The address is the row's key: it always comes first
            out.columns = unique(['address', ...names]);
        } else if (key === 'ports') {
            const ports = portRanges(value);
            if (!ports) return message(fill(T.PORT_BAD, { arg: safeEcho(value) }));
            out.ports = ports;
        } else if (key === 'names') {
            out.names = unique(value.split(',').map(c => optionValue(c).trim().toLowerCase()).filter(Boolean)).slice(0, NAMES_MAX);
        } else {
            out.search = optionValue(value).slice(0, SEARCH_MAX);
        }
    }
    // One of the real tool's options this console does not keep: said once, plainly, nothing listed or sent
    const elsewhere = rest.filter(w => LISTING_ELSEWHERE[verb].includes(w));
    if (elsewhere.length) {
        return withNotes(ours(fill(T.LISTING_NOT_HERE, { verb, flags: joinIds(unique(elsewhere)), kept: Object.keys(flags).filter(f => /^-[a-zA-Z]$/.test(f)).join(' ') })), notes);
    }
    if (rest.length) return withNotes(needNoMore(rest, verb), notes);
    return withNotes({ kind: 'local', name: `msf.${verb}`, args: out }, notes);
}

const OPTION_VALUE_MAX = 40;

/** Move the module to the same attack on another host or port (RHOSTS, RPORT): sends nothing. */
function retarget(st, m, hostRow, port) {
    const product = str(m.service?.product) || str(m.service?.label) || m.service?.name || 'That service';
    const hostName = hostWord(st.book, st.view, hostRow) || hostRow.id;
    const same = st.all.filter(x => x.attackId === m.attackId && x.row.id === hostRow.id);
    if (!same.length) {
        return refused(fill(T.NOT_ON_HOST, { product, host: hostName }),
            fill(T.CHECK_FIRST, { port: m.service?.port ?? '<port>', host: hostName }));
    }
    let hits = same;
    if (port !== null) {
        hits = same.filter(x => x.service?.port !== undefined && String(x.service.port) === port);
        if (!hits.length) return refused(fill(T.NOT_ON_PORT, { host: hostName, port }), T.TRY_SERVICES);
    } else if (same.length > 1) {
        const keep = same.filter(x => String(x.service?.port ?? '') === String(m.service?.port ?? ''));
        hits = keep.length ? keep : same;
    }
    // Setting an option never asks which module: as the real tool, the one loaded stays where it fits, else the
    // first of the same path in the last listing (then the full list) takes the new target
    const listedAt = (x) => {
        const i = st.modules.findIndex(y => y.findingId === x.findingId && y.attackId === x.attackId);
        return i < 0 ? st.modules.length + st.all.indexOf(x) : i;
    };
    const samePath = hits.filter(x => norm(x.module) === norm(m.module));
    const ranked = (samePath.length ? samePath : hits).slice().sort((a, b) => listedAt(a) - listedAt(b));
    const to = hits.includes(m) ? m : ranked[0];
    st.mode = { ...st.mode, module: to.findingId, technique: to.attackId };
    return null;
}

/** A name as the console keeps and echoes it: printable, short. */
const optionName = (word) => String(word ?? '').toUpperCase().replace(/[^ -~]/g, '?').slice(0, NAME_MAX);
const optionValue = (word) => String(word).replace(/[^ -~]/g, '?').slice(0, OPTION_VALUE_MAX);

/** Keep (or with no value, drop) a name the console only echoes, never its value; the oldest goes past the cap. */
function keepExtra(st, name, value) {
    const extra = { ...(st.mode.extra || {}) };
    delete extra[name];
    if (value !== null) extra[name] = '';
    const kept = Object.entries(extra).slice(-EXTRA_MAX);
    const { extra: old, ...mode } = st.mode;
    st.mode = kept.length ? { ...mode, extra: Object.fromEntries(kept) } : mode;
}

/** A value set that nothing uses: `NAME => value` as the real tool prints it, with its warning in a module, then our note. */
function setUnused(st, name, value, m, global = false) {
    const known = globalName(name);
    const shown = known || name;
    keepExtra(st, shown, value);
    // A setg RHOSTS with no module is kept for the next one: nothing to add. Any other name with no module is echoed,
    // as the real tool does, and our note says the value waits unused (not that the set failed)
    const inSession = runsInSession(m) && (shown === 'RHOSTS' || shown === 'RPORT');
    const note = known ? fill(T.GLOBAL_IGNORED, { name: shown }) : inSession ? T.RHOSTS_IN_SESSION_NOTE : m ? fill(T.UNKNOWN_OPTION_NOTE, { name: shown })
        : global ? null : fill(T.SET_NO_MODULE_NOTE, { name: shown });
    const warning = m && !known && !global ? fill(T.UNKNOWN_OPTION, { name: shown }) : null;
    return { kind: 'local', name: 'msf.setUnused', args: { name: shown, value, warning, note }, mode: { ...st.mode } };
}

/**
 * `set SESSION <n>` on a module that runs inside a session: point it at the same attack, on the same path, on the
 * session's machine (a path several targets share moves there, as set RHOSTS moves a remote one). Null when done, else
 * the message saying why not. A path with one target names its machine; a shared one names none of the others.
 */
function aimAtSession(st, m, picked, n) {
    const { RHOSTS, RPORT, ...opts } = st.mode.opts;
    if (m.row.id === picked.id) {
        st.mode = { ...st.mode, opts };
        return null;
    }
    const listedAt = (x) => {
        const i = st.modules.findIndex(y => y.findingId === x.findingId && y.attackId === x.attackId);
        return i < 0 ? st.modules.length + st.all.indexOf(x) : i;
    };
    const there = st.all.filter(x => x.attackId === m.attackId && norm(x.module) === norm(m.module) && x.row.id === picked.id)
        .sort((a, b) => listedAt(a) - listedAt(b));
    if (there.length) {
        st.mode = { ...st.mode, module: there[0].findingId, technique: there[0].attackId, opts };
        return null;
    }
    if (m.shared) return message(fill(T.SESSION_NO_TARGET, { n, host: hostDnsName(st.view, picked) || hostAddress(st.view, picked) }));
    const host = hostDnsName(st.view, m.row) || hostAddress(st.view, m.row);
    const own = numberedSessions(st.view).find(e => !e.kept && e.row.id === m.row.id);
    return message(own ? fill(T.SESSION_ELSEWHERE, { n, m: own.number, host }) : fill(T.SESSION_NONE_THERE, { n, host }));
}

/** Point the loaded module at the host `value` names: null when done, else the message saying why not. */
function moveToHost(st, m, value) {
    const named = rowIdOf(st.book, value);
    const e = st.listed.rows.find(x => !x.down && (x.row.id === named || [x.row.id, x.row.address].some(k => k && norm(k) === norm(value))));
    if (!e) return ours(fill(T.NO_HOST, { host: safeEcho(value) }));
    const unset = rhostsUnset(st);
    const port = unset && typeof st.mode.opts.RPORT === 'string' ? st.mode.opts.RPORT : null;
    const out = retarget(st, m, e.row, port);
    if (!out && unset) {
        const { RHOSTS, RPORT, ...opts } = st.mode.opts;
        st.mode = { ...st.mode, opts };
    }
    return out;
}

function doSet(st, args, typed = 'set') {
    // `set -h` on its own is the help page, as in the real tool; `set PASSWORD -h` keeps -h as the value
    if (args.length === 1 && (args[0] === '-h' || args[0] === '--help')) return { kind: 'local', name: 'help', args: { verb: 'set' } };
    if (args.length > 2) return notSent(args.slice(2));
    const name = optionName(args[0]);
    if (name === 'TECHNIQUE') return message(T.NO_TECHNIQUE);
    if (name === 'PAYLOAD') return message(T.PAYLOADS);
    const m = currentModule(st);
    if (!name || args.length < 2) {
        if (name) return message(T.VALUE_NEEDED);
        return m ? message(T.NO_OPTION) : noModuleLoaded(T.SELECT_MODULE);
    }
    const value = optionValue(args[1]);
    const global = typed === 'setg' && name === 'RHOSTS';
    if (global) st.mode = { ...st.mode, globals: { RHOSTS: value } };
    if (!m || !moduleOptions(m, st.mode).some(o => o.name === name)) return setUnused(st, name, value, m, global);
    if (name === 'RHOSTS') {
        const out = moveToHost(st, m, value);
        // setg holds even where this module cannot take the host: say it was set, then why the module stays
        if (out && global) return { kind: 'local', name: 'msf.set', args: { name, value, then: out }, mode: { ...st.mode } };
        if (out) return out;
    } else if (name === 'RPORT' && rhostsUnset(st)) {
        st.mode = { ...st.mode, opts: { ...st.mode.opts, RPORT: value } };
    } else if (name === 'RPORT') {
        const out = retarget(st, m, m.row, value);
        if (out) return out;
    } else if (name === 'SESSION') {
        const n = Number(value);
        const picked = Number.isInteger(n) ? liveSession(st.view, String(n)) : null;
        if (!picked) return message(fill(T.NO_SESSION_NUMBER, { n: safeEcho(value) }));
        // A step-up runs from the session on its own machine: the session picks the machine, or is refused
        if (runsInSession(m)) {
            const out = aimAtSession(st, m, picked, n);
            if (out) return out;
        }
        st.mode = { ...st.mode, session: String(n) };
    } else {
        st.mode = { ...st.mode, opts: { ...st.mode.opts, [name]: value } };
    }
    return { kind: 'local', name: 'msf.set', args: { name, value }, mode: { ...st.mode } };
}

function doUnset(st, args, typed = 'unset') {
    if (args.length > 1) return notSent(args.slice(1));
    const name = optionName(args[0]);
    if (name === 'TECHNIQUE') return message(T.NO_TECHNIQUE);
    const m = currentModule(st);
    if (!name) return m ? message(T.NO_OPTION) : noModuleLoaded(T.SELECT_MODULE);
    // RHOSTS and RPORT stay as the scan gave them, and our note says so after the tool's line
    let note = null;
    if (name === 'RHOSTS' && m?.shared && !runsInSession(m) && typed !== 'unsetg') {
        const { RPORT, ...opts } = st.mode.opts;
        st.mode = { ...st.mode, opts: { ...opts, RHOSTS: '' } };
        keepExtra(st, name, null);
        return { kind: 'local', name: 'msf.unset', args: { name, note: null }, mode: { ...st.mode } };
    }
    if (name === 'RHOSTS' || name === 'RPORT') note = m ? T.RHOSTS_RPORT : T.SELECT_NOTE;
    if (typed === 'unsetg' && name === 'RHOSTS') {
        const { globals, ...mode } = st.mode;
        st.mode = mode;
        note = null;
    }
    if (name === 'SESSION') st.mode = { ...st.mode, session: null };
    else if (Object.prototype.hasOwnProperty.call(st.mode.opts, name)) {
        const opts = { ...st.mode.opts };
        delete opts[name];
        st.mode = { ...st.mode, opts };
    }
    keepExtra(st, globalName(name) || name, null);
    return { kind: 'local', name: 'msf.unset', args: { name: globalName(name) || name, note }, mode: { ...st.mode } };
}

/** `NAME=value`, as `run` and `check` take options. */
const PAIR = /^([A-Za-z_][A-Za-z0-9_]*)=(\S+)$/;

/**
 * `run NAME=value ...`: each is set as `set` would, RHOSTS first, then the offer is made from where that leaves
 * the module. The target goes back afterwards: it moved for this line only.
 */
function withPairs(st, pairs, send) {
    const start = st.mode;
    const shown = [];
    const rank = (w) => (/^rhosts=/i.test(w) ? 0 : /^rport=/i.test(w) ? 1 : 2);
    for (const word of [...pairs].sort((a, b) => rank(a) - rank(b))) {
        const [, name, value] = PAIR.exec(word);
        const r = doSet(st, [name, value]);
        if (r.kind === 'message') { st.mode = start; return r; }
        if (r.name === 'msf.setUnused') shown.push(r);
    }
    const result = send();
    // The pairs are for this run only, as the real tool loads them into a one-off copy: the request goes with them
    // (sendMode), the console is as it was
    const sent = result.kind === 'offer' ? { ...result, sendMode: st.mode } : result;
    st.mode = start;
    return shown.length ? { ...sent, before: shown } : sent;
}

// ---------------------------------------------------------------------------------------------
// One command
// ---------------------------------------------------------------------------------------------

/** The shell's own tools at `$`: what the player's box says, from the address the console already gives it. */
function doBox(st, verb, args) {
    const range = st.book.ranges?.[st.view.network?.id];
    const { lines, notes } = boxTool(verb, args, {
        address: st.book.player || '', prefix: range ? Number(range.split('/')[1]) : null,
        iface: st.view?.via === 'wifi' ? 'wlan0' : 'eth0'
    });
    return { kind: 'message', lines, notes };
}

function doHelp(st, args) {
    if (args.length > 1) return notSent(args.slice(1));
    if (!args.length) return { kind: 'local', name: 'help', args: { verb: null } };
    if (st.mode.prompt !== 'msf' && Object.hasOwn(CRACK_HELP, norm(args[0]))) return { kind: 'local', name: 'help', args: { verb: norm(args[0]) } };
    if (norm(args[0]) === 'game') return { kind: 'local', name: 'help', args: { verb: 'game' } };
    const r = resolveVerb(args[0], st.mode.prompt, { allowNmap: true });
    if (!r.msg) return { kind: 'local', name: 'help', args: { verb: r.verb } };
    // help matches a topic by its start, as bash's own help does
    const t = norm(args[0]);
    const fits = unique([...verbsOf(st.mode.prompt), 'nmap', 'game'].filter(v => t && v.startsWith(t)));
    if (fits.length === 1) return { kind: 'local', name: 'help', args: { verb: fits[0] } };
    return r.msg;
}

// Options the real tools take with no value, which change nothing here: ignored with a note. Any
// other word on a line that has an option refuses the whole line, so no target is ever guessed.
const valueless = (...flags) => new Set(flags);
const MSF_FLAGS = Object.freeze({
    run: valueless('-f', '-j', '-J', '-q', '-r', '-z'),
    check: valueless('-j', '-q'),
    exit: valueless(),
    vulns: valueless('-v', '-d'),
    creds: valueless('-v', '-d'),
    info: valueless('-d', '-j')
});
// `msfconsole` is typed at the shell prompt
// (msfconsole reads -q and --quiet itself: no banner, as the real one)
const SHELL_FLAGS = Object.freeze({ msfconsole: valueless('-a', '-L', '--module-count', '--readline', '--no-readline') });
const SEARCH_KEY = /^(type|name|platform|rank):/i;

/** A `cve:` word searches advisory ids only: `cve:2026` is kept as `cve-2026`, which no other field holds. */
const cveWord = (a) => (/^cve:/i.test(a) ? (/^cve:cve/i.test(a) ? a.slice(4) : `cve-${a.slice(4)}`) : a);

/** `search type:exploit <word>`: a `type:` filter goes (every module here is one); other keys leave their word. */
const searchWord = (args) => args.filter(a => !/^type:/i.test(a)).map(a => cveWord(a).replace(SEARCH_KEY, '')).join(' ');

function runCommand(tokens, st) {
    // `sudo`, `man <command>` and `?` as people type them
    const words = norm(tokens[0]) === 'sudo' && tokens.length > 1 ? tokens.slice(1) : tokens;
    const head = norm(words[0]) === 'man' || words[0] === '?' ? 'help' : words[0];
    // echo is a bash builtin: the shell prints the words (a typed secret is asterisks by now)
    if (st.mode.prompt !== 'msf' && norm(head) === 'echo') {
        const said = words.slice(1);
        while (said.length && /^-[neE]+$/.test(said[0])) said.shift();
        return { kind: 'local', name: 'echo', args: { text: safeWords(said.join(' ').replace(/["']/g, '')) } };
    }
    const first = resolveVerb(head, st.mode.prompt);
    if (first.msg) return first.msg;
    let verb = first.verb;
    let args = words.slice(1);
    const notes = [];
    // `exit -y` leaves the framework with sessions open, as the real one does
    if (verb === 'exit' && st.mode.prompt === 'msf' && args.includes('-y')) {
        args = args.filter(a => a !== '-y');
        st.exitYes = true;
    }
    // The word as typed (`exploit` is `run`), for the line that says the framework does not know it here
    const typed = norm(head);
    if (verb !== 'set' && args.some(a => a === '-h' || a === '--help')) {
        args = [verb];
        verb = 'help';
    } else {
        const flags = (st.mode.prompt === 'msf' ? MSF_FLAGS : SHELL_FLAGS)[verb];
        if (flags && args.some(a => a.startsWith('-'))) {
            const ignored = args.filter(a => flags.has(a));
            const rest = args.filter(a => !flags.has(a));
            // `run -z` is not ignored: the session stays in the background (cli-gen/run-lands.js)
            const said = ignored.filter(a => !(verb === 'run' && a === '-z'));
            if (said.length) notes.push(fill(T.NMAP_IGNORED, { flag: safeWords(said.join(' ')) }));
            // run and check take NAME=value words beside the flags; any other word refuses the line
            const pairs = verb === 'run' || verb === 'check' ? rest.filter(w => PAIR.test(w))
                : verb === 'msfconsole' ? rest.filter(w => w === '-q' || w === '--quiet') : [];
            if (rest.length > pairs.length) return withNotes(refusal(verb, rest.filter(w => !pairs.includes(w))), notes);
            args = pairs;
        }
    }
    const result = runVerb(verb, args, st, typed);
    // A command the framework refuses gets its error, with nothing said first about the options on it
    const refusedCommand = result.kind === 'message' && (result.lines?.length > 0 || result.refused);
    return refusedCommand ? result : withNotes(result, notes);
}

/** `notes` first on any result: a message, a local command or an offer. */
const withNotes = (result, notes) => (notes.length ? { ...result, notes: [...notes, ...(result.notes || [])] } : result);

function refusal(verb, rest) {
    const next = verb === 'run' || verb === 'check' ? T.PICK_TARGET : T.ON_ITS_OWN;
    return notSent(rest, fill(next, { verb }));
}

function runVerb(verb, args, st, typed) {
    const msf = st.mode.prompt === 'msf';
    switch (verb) {
        case 'sweep': return doSweep(st, args);
        case 'scan': return doHostVerb(st, 'scan', 'scan', args, isHostRow);
        case 'signin': return doHostVerb(st, 'signin', 'sign-in', args, isPc);
        case 'open': return doHostVerb(st, 'open', 'open', args, isOpenable);
        case 'look': return doHostVerb(st, 'look', 'observe', args, isResource);
        case 'confirm': return doConfirm(st, args);
        case 'unplug': return doUnplug(st, args);
        case 'check': return msf ? doModuleCheck(st, args, typed) : doCheck(st, args);
        case 'use': return msf ? doModuleUse(st, args) : doUseGame(st, args);
        case 'run': return doRun(st, args, typed);
        case 'whoami': case 'pwd': case 'ps': case 'ip': return doBox(st, verb, args);
        case 'nmap': return msf ? execLine(args, doNmap(st, args)) : doNmap(st, args);
        case 'db_nmap': return doNmap(st, args);
        case 'hosts': return doListing(st, 'hosts', args);
        case 'services': return doListing(st, 'services', args);
        case 'vulns': return listing('msf.vulns', args);
        case 'creds': return listing('msf.creds', args);
        case 'desktop': return doDesktop(st, args);
        case 'search': return searchResult(st, searchWord(args));
        case 'info': return doInfo(st, args);
        case 'set': return doSet(st, args, typed);
        case 'unset': return doUnset(st, args, typed);
        case 'sessions': return doSessions(st, args);
        case 'route': return { kind: 'local', name: 'msf.route', args: { words: args } };
        case 'jobs': {
            // -l and -v list the jobs, which is what jobs does on its own
            const words = args.filter(w => w !== '-l' && w !== '-v');
            return words.length ? notSent(words) : { kind: 'local', name: 'msf.jobs', args: {} };
        }
        case 'version': return { kind: 'local', name: 'msf.version', args: {} };
        case 'show': return msf ? doShowMsf(st, args) : (args.length ? message(T.SHOW_SHELL) : { kind: 'local', name: 'show', args: {} });
        case 'back': {
            if (args.length) return needNoMore(args, 'back');
            st.mode = { ...st.mode, module: null, technique: null, session: null, opts: {} };
            return { kind: 'local', name: 'back', args: {}, mode: { ...st.mode } };
        }
        case 'msfconsole': {
            const quiet = args.some(a => a === '-q' || a === '--quiet');
            const rest = args.filter(a => a !== '-q' && a !== '--quiet');
            if (rest.length) return needNoMore(rest, 'msfconsole');
            st.mode = normMode({ prompt: 'msf', listing: st.mode.listing, globals: st.mode.globals });
            return { kind: 'local', name: 'msfconsole', args: quiet ? { quiet: true } : {}, mode: { ...st.mode } };
        }
        case 'exit': {
            if (args.length) return needNoMore(args, verb);
            if (!msf) return { kind: 'local', name: 'exit', args: {} };
            const open = numberedSessions(st.view).length > 0;
            if (open && !st.exitYes) return message(T.EXIT_SESSIONS);
            st.mode = normMode(SHELL_MODE);
            const left = { kind: 'local', name: 'exit', args: {}, mode: { ...st.mode } };
            // A `before` entry: the renderer prints those, and `exit` itself logs nothing
            return open ? { ...left, before: [{ kind: 'local', name: 'exit.kept', args: {}, notes: [T.EXIT_KEPT] }] } : left;
        }
        case 'clear': return needNoMore(args, 'clear') || { kind: 'local', name: 'clear', args: {} };
        case 'panels': return needNoMore(args, 'panels') || { kind: 'local', name: 'panels', args: {} };
        case 'help': return doHelp(st, args);
        default: return message(T.NOT_PART);
    }
}

// ---------------------------------------------------------------------------------------------
// parse
// ---------------------------------------------------------------------------------------------

// `msf >`, `msf exploit(multi/x) >` (type outside), and the older `msf (exploit/x) >` and `msf6` forms
const PROMPT_MSF = /^msf6?(?:\s*([a-z]*)\(([^)]*)\))?\s*>\s*/i;
/** The module path a copied prompt names: `exploit(multi/x)` is `exploit/multi/x`; a bare `(x)` is `x`. */
const promptPath = (m) => { const path = (m[2] || '').trim(); return m[1] && path ? `${m[1]}/${path}` : path; };
const REDIRECTS = new Set(['|', '>', '>>', '<']);
const PAGED_HELP = /^((?:db_)?nmap\s+(?:-h|--help))\s*\|\s*less$/;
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
            st.mode = normMode({ prompt: 'msf', listing: st.mode.listing, globals: st.mode.globals });
            const named = promptPath(m);
            text = text.slice(m[0].length).trim();
            if (named) {
                // A copied prompt names a module by its path (or number): one module, else the player picks by number
                const hits = moduleEnts(st).map(e => e.m).filter(x => norm(x.module) === norm(named) || String(x.number) === named);
                if (!hits.length) return noModule(named);
                // A path several targets share: loaded as `use` loads it, RHOSTS unset
                const one = hits[0].shared ? standIn(st, hits[0]) : hits[0];
                st.mode.module = one.findingId;
                st.mode.technique = one.attackId;
                if (hits[0].shared) st.mode.opts = { RHOSTS: '' };
            }
        }
    }
    // `nmap -h | less` is the one pipe here: the whole of the long help page
    const paged = PAGED_HELP.exec(text);
    if (paged) text = paged[1];
    // At `$` the cracker's own commands keep their `>` and `|` (it answers both)
    const segments = text.split(';');
    const cracks = (segment) => (st.mode.prompt === 'shell' ? crackWords(segment) : null);
    if (segments.some(s => !cracks(s) && s.split(/\s+/).some(w => REDIRECTS.has(w)))) return message(T.PIPES);
    // john holds the prompt while it runs, so it shares a line with nothing else
    if (segments.filter(s => s.trim()).length > 1 && segments.some(s => cracks(s)?.[0] === 'john')) return message(fill(T.ON_ITS_OWN, { verb: 'john' }));

    const results = [];
    let offerCount = 0;
    for (const segment of text.split(';')) {
        const tokens = segment.split(/\s+/).filter(Boolean);
        if (!tokens.length) continue;
        const words = cracks(segment);
        const r = words ? { kind: 'local', name: 'crack.console', args: { words } } : runCommand(tokens, st);
        // A refused line says what earlier commands on it had ignored, too
        if (r.kind === 'message') return withNotes(r, results.flatMap(x => x.notes || []));
        if (r.kind === 'offer' && ++offerCount > 1) return message(T.ONE_ACTION);
        results.push(r);
        // use or setg that could not point the module at the global host: the rest of the line does not run
        if (r.args?.then) break;
    }
    if (!results.length) return message();

    const offerIndex = results.findIndex(r => r.kind === 'offer');
    let final;
    let before;
    if (offerIndex >= 0) {
        final = results[offerIndex];
        before = results.filter((r, i) => i !== offerIndex && (!STATE_ONLY.has(r.name) || r.args?.then));
    } else {
        final = results[results.length - 1];
        before = results.slice(0, -1);
    }
    const out = { ...final };
    delete out.mode;
    if (paged && out.name === 'help') out.args = { ...out.args, full: true };
    // What a NAME=value line printed about itself stays with it
    const shown = [...before, ...(final.before || [])];
    if (shown.length) out.before = shown.map(r => { const c = { ...r }; delete c.mode; return c; });
    if (!st.prefixed) {
        if (!sameMode(st.mode, startMode)) out.mode = { ...st.mode };
        else if (final.mode) out.mode = { ...final.mode };
    }
    return out;
}

// MYSQL_PWD is a password; PWD and OLDPWD are directories
const SECRET_NAME = /(pass|password|passwd|passphrase|secret|hash|ntlm|key|token|mysql_pwd)$/i;
const isSecretName = (word) => SECRET_NAME.test(word.replace(/^-+/, ''));
const SECRET_MASK = '********';
// What may stand before the verb: sudo, and a pasted prompt (`user@host:~$` too)
const BEFORE_VERB = /^(sudo|\$|#|>|msf\d*>?|(exploit|auxiliary|post)\(.*\)>?|[\w.-]+@[\w.-]+:\S*[$#])$/i;
// sudo's options that take the next word (`sudo -u root signin ...`)
const SUDO_ARG = /^-[ugUCprthD]$/;
// What a shell reads past in a command word: zero-width characters, a leading backslash, quotes
const ZERO_WIDTH = /[\u00AD\u200B-\u200F\u2060-\u2064\uFEFF]/g;
const bareWord = (w) => w.replace(ZERO_WIDTH, '').replace(/^\\/, '').replace(/["']/g, '');
// Tools that take a password joined to -p (`mysql -phunter2`); `-P` is their port
const JOINED_P = /^(mysql|mariadb|mysqldump|mysqladmin|mysqlshow|mysqlimport|mysqlcheck|mysqlslap)$/;
// Other tools with their own way of taking a password on the line
// Impacket's example scripts as their own file names (`psexec.py`), read as their `impacket-` names are
const IMPACKET_PY = /^(psexec|smbexec|wmiexec|atexec|dcomexec|secretsdump|mssqlclient|getuserspns|getnpusers|gettgt|getst|lookupsid|smbclient|rpcdump|samrdump|ticketer|addcomputer|changepasswd|dacledit|owneredit|rbcd)\.py$/;
const isImpacket = (t) => t.startsWith('impacket-') || IMPACKET_PY.test(t);
const LINE_PASSWORD = /^(curl|xfreerdp3?|hydra|evil-winrm|nxc|netexec|crackmapexec|impacket-[\w.-]+|net)$/;
const DASH_P_NEXT = /^(hydra|evil-winrm|nxc|netexec|crackmapexec)$/;
// Tools whose -H (and --hash) is an NT hash; elsewhere -H is ordinary (curl's header)
const NT_HASH_H = /^(evil-winrm|nxc|netexec|crackmapexec)$/;
// Impacket's `-hashes LM:NT` and its long form, on their own or with =
const HASHES_FLAG = /^--?hashes$/;
const HASHES_JOINED = /^--?hashes=(?=.)/;
// Impacket's `domain/user:pass` with no @ (GetUserSPNs, GetNPUsers, getTGT): the password is the rest of the word
const DOMAIN_CREDS = /^(["']?[^\s:"'@\/-][^\s:"'@\/]*\/[^\s:"'@\/]+:)(?=.)/;
// A command word with its backslashes, quotes and zero-width characters removed, and its last path part
const unescaped = (w) => bareWord(w).replace(/\\/g, '').toLowerCase();
const baseName = (w) => unescaped(w).split('/').pop();
// A later word is read as a tool by its last path part only where the path is plainly a program's
const toolWord = (w) => (/^\.\/|\/s?bin\//.test(unescaped(w)) ? baseName(w) : unescaped(w));
// `bash -c "..."`: what stands before the quote
const SHELL_C = /(?<![\w.-])(?:bash|sh|zsh)\s+(?:-[\w-]+\s+)*?-[a-z]*c\s+(?=["'])/;
// `--password hunter2`: the flag alone, its value the next word
const PASS_FLAG = /^--(pass|password|passwd)$/i;
// smbclient/rpcclient-style `-U user%pass` (joined, next word, or --user=)
const USER_FLAG = /^(-U|--user|--username)$/;
const USER_JOINED = /^(-U|--user=|--username=)(.*)$/;
// `scheme://user:pass@host`: the password between the second colon and the @
const URL_CREDS = /^(["']?[a-z][a-z0-9+.-]*:\/\/[^\s\/@:]*:)([^\s\/@]*)@/i;

// `creds add user:admin password:x`: a value after password:, pass: or passwd:
const SECRET_PREFIX = /^(pass|password|passwd):/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * One command (the text up to the next separator), masked up to where a secret starts. `at` is that point in the
 * command (null: no secret on it); `words`: the secret is every word from there on (a sign-in); `word`: it is the
 * rest of the word (`start`: where that word starts); `len`: it is that many characters; else one value.
 * `cont`: the verb of a command this part carries on after a one-word secret (every word here is an argument).
 */
function maskCommand(part, cont = null) {
    const bits = part.split(/(\s+)/);
    const offsets = [];
    bits.reduce((n, b, i) => { offsets[i] = n; return n + b.length; }, 0);
    const words = bits.map((w, i) => i).filter(i => bits[i].trim() !== '');
    let sudo = false;
    while (cont === null && words.length) {
        const w = bareWord(bits[words[0]]);
        if (w === '' || BEFORE_VERB.test(w)) { if (/^sudo$/i.test(w)) sudo = true; words.shift(); continue; }
        if (sudo && w.startsWith('-')) { words.shift(); if (SUDO_ARG.test(w) && words.length) words.shift(); continue; }
        break;
    }
    const none = { text: part, at: null };
    if (!words.length) return none;
    const verb = cont ?? bareWord(bits[words[0]]).replace(/^\$/, '').toLowerCase();
    const args = cont === null ? words.slice(1) : words;
    const upTo = (i, text) => ({ text: bits.slice(0, i).join('') + text, at: offsets[i] + (text === '' ? 0 : bits[i].length) });
    let slot = null;
    // `carry`: the tool a one-word secret belongs to, so the words after it are still read as its arguments
    const earliest = (cand, carry = tool) => { if (!slot || cand.at < slot.at) slot = { ...cand, verb: carry }; };
    // The rest of word i from character `cut` on
    const inWord = (i, cut) => ({ text: part.slice(0, offsets[i]) + bits[i].slice(0, cut), at: offsets[i] + cut, word: true, start: offsets[i] });
    // `len` characters of word i from `cut` on
    const inside = (i, cut, len) => ({ ...inWord(i, cut), word: false, len });
    // A tool named further along (`env X=1 mysql -phunter2`) reads its own flags
    let tool = cont === null ? baseName(bits[words[0]]).replace(/^\$/, '') : baseName(cont);
    const lineTool = (t) => LINE_PASSWORD.test(t) || IMPACKET_PY.test(t);
    let other = lineTool(tool) ? tool : '';
    args.forEach((i, k) => {
        const w = bits[i];
        const next = k + 1 < args.length ? args[k + 1] : null;
        if (JOINED_P.test(toolWord(w))) tool = toolWord(w);
        if (!other && lineTool(toolWord(w))) other = toolWord(w);
        // An impacket script given to python3 from any folder (`python3 /usr/share/.../psexec.py`)
        if (!other && IMPACKET_PY.test(baseName(w))) other = baseName(w);
        // The same script as a module (`python3 -m impacket.examples.psexec`)
        const asModule = /^impacket\.examples\.(\w+)$/i.exec(w);
        if (!other && asModule && IMPACKET_PY.test(`${asModule[1].toLowerCase()}.py`)) other = `${asModule[1].toLowerCase()}.py`;
        if (other === 'curl') {
            if ((w === '-u' || w === '--user') && next !== null) {
                const c = bits[next].indexOf(':');
                if (c >= 0 && c < bits[next].length - 1) earliest(inWord(next, c + 1), other);
            }
            // `-H "Authorization: Bearer <token>"`
            if (/^(bearer|basic)$/i.test(w) && next !== null && k > 0 && /^["']?(proxy-)?authorization:$/i.test(bits[args[k - 1]])) {
                const [lead, token] = /^(["']?)([^"']*)/.exec(bits[next]).slice(1);
                if (token) earliest(inside(next, lead.length, token.length), other);
            }
            const pair = /^(-u|--user=)[^:]*:(?=.)/.exec(w);
            if (pair) earliest(inWord(i, pair[0].length), other);
        }
        if (/^xfreerdp/.test(other) && /^["']?\/(p|pth):./.test(w)) earliest(inWord(i, w.indexOf(':') + 1), other);
        if (DASH_P_NEXT.test(other) && w === '-p' && next !== null) earliest(inWord(next, 0), other);
        if (isImpacket(other) && !w.includes('://')) {
            // `user:pass@host`: from the first colon to the last @; a quoted one with a space in it, to its quote
            const at = /^(["']?[^:"'@]*:)(.*)@/.exec(w);
            const cut = /^(["'])(?:(?!\1)[^:@])*:(?=(?:(?!\1).)+$)/.exec(w);
            if (at && at[2] !== '') earliest(inside(i, at[1].length, at[2].length), other);
            else if (cut) earliest(inWord(i, cut[0].length), other);
            const domain = w.includes('@') ? null : DOMAIN_CREDS.exec(w);
            if (domain && !at && !cut) earliest(inWord(i, domain[1].length), other);
        }
        if ((isImpacket(other) || NT_HASH_H.test(other)) && HASHES_FLAG.test(w) && next !== null) earliest(inWord(next, 0), other);
        if ((isImpacket(other) || NT_HASH_H.test(other)) && HASHES_JOINED.test(w)) earliest(inWord(i, w.indexOf('=') + 1), other);
        if (NT_HASH_H.test(other) && (w === '-H' || w === '--hash') && next !== null) earliest(inWord(next, 0), other);
        if (NT_HASH_H.test(other) && /^--hash=./.test(w)) earliest(inWord(i, w.indexOf('=') + 1), other);
        if (PASS_FLAG.test(w) && next !== null) earliest(inWord(next, 0));
        // sshpass takes one password; the words after it are the command it runs (`ssh -p 22` there is a port)
        const sshpass = verb === 'sshpass' && cont === null;
        if (sshpass && w === '-p' && next !== null) earliest(inWord(next, 0));
        if ((sshpass || JOINED_P.test(tool)) && /^-p./.test(w)) earliest(inWord(i, 2));
        if (USER_FLAG.test(w) && next !== null && bits[next].includes('%')) earliest(inWord(next, bits[next].indexOf('%') + 1));
        const joined = USER_JOINED.exec(w);
        if (joined && joined[2].includes('%')) earliest(inWord(i, w.indexOf('%') + 1));
        const url = URL_CREDS.exec(w);
        if (url && url[2] !== '') earliest(inside(i, url[1].length, url[2].length));
    });
    // `net use \\host\share pass /user:name`: the word after the share
    if (other === 'net') {
        const use = args.findIndex(i => bits[i].toLowerCase() === 'use');
        let share = use < 0 ? -1 : args.findIndex((i, k) => k > use && /^["']?(\\\\|\/\/)/.test(bits[i]));
        if (share >= 0) {
            const quote = /^["']/.exec(bits[args[share]])?.[0];
            if (quote && !bits[args[share]].slice(1).includes(quote)) {
                while (share + 1 < args.length && !bits[args[share]].slice(1).includes(quote)) share += 1;
            }
            const pass = args[share + 1];
            if (pass !== undefined && !/^(\/|\*$)/.test(bits[pass])) earliest(inWord(pass, 0), other);
        }
        // `net user name pass [/add]`: the second word that is not a /switch; `*` asks for it instead
        if (args.length && bits[args[0]].toLowerCase() === 'user') {
            const plain = args.slice(1).filter(i => !bits[i].startsWith('/'));
            if (plain.length >= 2 && bits[plain[1]] !== '*') earliest(inWord(plain[1], 0), other);
        }
    }
    if (cont !== null) {
        // carried on past a one-word secret: only the one-word and NAME=value forms apply
    } else if (verb === 'signin' || verb === 'login' || verb === 'connect') {
        // The first word is the address; the next is the account, and from the third on everything is the password
        if (args.length >= 2) bits[args[1]] = SECRET_MASK;
        if (args.length >= 3) earliest({ ...upTo(args[2], ''), words: true });
        else if (args.length === 2) return { text: bits.join(''), at: null };
    } else if (['set', 'setg', 'unset', 'unsetg', 'run', 'exploit', 'check'].includes(verb)) {
        const at = args.findIndex(i => !bits[i].includes('=') && isSecretName(bits[i]));
        if (at >= 0 && at + 1 < args.length) earliest({ ...upTo(args[at + 1], ''), words: false });
    }
    // The first word too: `PASSWORD=hunter2 ./x`
    for (const i of (cont === null ? words : args)) {
        const eq = bits[i].indexOf('=');
        const colon = SECRET_PREFIX.exec(bits[i]);
        const cut = eq > 0 && eq < bits[i].length - 1 && isSecretName(bits[i].slice(0, eq)) ? eq + 1
            : colon && colon[0].length < bits[i].length ? colon[0].length : -1;
        // A flag's value (`--password=x -u root`) is that word alone; NAME=value runs to the end of the line
        if (cut > 0) earliest(eq === cut - 1 && bits[i].startsWith('-') ? inWord(i, cut) : { text: part.slice(0, offsets[i]) + bits[i].slice(0, cut), at: offsets[i] + cut, words: false });
    }
    return slot || none;
}

/** One value from `from`: to its closing quote when it opened with one, else to the end of the line. */
function secretValue(line, from) {
    const q = line[from];
    if (q === '"' || q === "'") {
        const close = line.indexOf(q, from + 1);
        if (close >= 0) return { end: close + 1, open: false };
    }
    return { end: line.length, open: true };
}

/**
 * The rest of the word that starts at `start`, from `from`: to the next space or `;|&<>` outside quotes. A quote opened
 * before `from` that closes the word stays shown, and a `)` or backtick in `closes` ends it. `open`: the line ends inside
 * the word.
 */
function secretWord(line, start, from, closes = new Set()) {
    let j = start;
    let quoteAt = -1;
    while (j < line.length && !/[\s;|&<>]/.test(line[j]) && !closes.has(j)) {
        const q = line[j];
        if (q === '"' || q === "'") {
            const close = line.indexOf(q, j + 1);
            if (close < 0) return { end: line.length, open: true };
            quoteAt = j;
            j = close + 1;
        } else j += 1;
    }
    const end = quoteAt >= 0 && quoteAt < from && j - 1 >= from ? j - 1 : j;
    return { end: Math.max(end, from), open: j >= line.length && end === j };
}

/**
 * Every word from `from` to the end of the line as asterisks; a quoted word runs to its closing quote. A `)` or
 * backtick in `closes` ends the command, and the words with it.
 */
function secretWords(line, from, closes = new Set()) {
    let text = '';
    let i = from;
    while (i < line.length) {
        if (closes.has(i)) return { text, end: i, open: false };
        const space = /^\s+/.exec(line.slice(i));
        if (space) { text += space[0]; i += space[0].length; continue; }
        let j = i;
        while (j < line.length && !/\s/.test(line[j]) && !closes.has(j)) {
            const q = line[j];
            if (q === '"' || q === "'") {
                const close = line.indexOf(q, j + 1);
                j = close < 0 ? line.length : close + 1;
            } else j += 1;
        }
        text += SECRET_MASK;
        i = j;
    }
    return { text, end: line.length, open: true };
}

/** The index of the quote that closes the one at `at` (`\"` does not close `"`), or -1. */
function closingQuote(line, at) {
    const q = line[at];
    for (let j = at + 1; j < line.length; j += 1) {
        if (q === '"' && line[j] === '\\') j += 1;
        else if (line[j] === q) return j;
    }
    return -1;
}

/**
 * Where one command ends and the next begins, as `{ at, len }`: every `;`, and `|`, `||`, `&`, `&&` outside quotes.
 * Not the `&` of a redirection (`2>&1`), nor either mark inside a `user:pass@host` word. What opens a command inside
 * a command is a mark too, nested or not: `$(` and a backtick (inside double quotes as well), and a `(` that starts a
 * word; `close` marks the `)` or backtick that ends one.
 */
function separators(line) {
    const out = [];
    const open = []; // '"', '(' or '`', innermost last
    let wordStart = 0;
    const opening = (at, len, kind) => { out.push({ at, len }); open.push(kind); wordStart = at + len; };
    const closing = (at) => { out.push({ at, len: 1, close: true }); open.pop(); wordStart = at + 1; };
    for (let i = 0; i < line.length; i += 1) {
        const c = line[i];
        const top = open[open.length - 1];
        if (c === ';') out.push({ at: i, len: 1 });
        if (c === '\\') { i += line[i + 1] === ';' ? 0 : 1; continue; }
        if (top === '"') {
            if (c === '"') open.pop();
            else if (c === '$' && line[i + 1] === '(') { opening(i, 2, '('); i += 1; }
            else if (c === '`') opening(i, 1, '`');
            continue;
        }
        if (/\s/.test(c)) wordStart = i + 1;
        else if (c === "'") { const close = line.indexOf("'", i + 1); i = close < 0 ? line.length : close; }
        else if (c === '"') open.push('"');
        else if (c === '$' && line[i + 1] === '(') { opening(i, 2, '('); i += 1; }
        else if (c === '(' && i === wordStart) opening(i, 1, '(');
        else if (c === ')' && top === '(') closing(i);
        else if (c === '`') { if (top === '`') closing(i); else opening(i, 1, '`'); }
        else if (c === '|' || c === '&') {
            if (c === '&' && (/[<>]/.test(line[i - 1] ?? '') || line[i + 1] === '>')) continue;
            if (line.slice(wordStart, i).includes(':') && /^\S*@/.test(line.slice(i))) continue;
            const len = line[i + 1] === c ? 2 : 1;
            out.push({ at: i, len });
            i += len - 1;
            wordStart = i + 1;
        }
    }
    return out;
}

/**
 * The line walked once, masked before it is split into commands: once a secret starts, it runs to the end of the line
 * (or to its closing quote), so a `;` in a password neither shows its tail nor runs it. The quoted argument of
 * `bash -c` is walked as a line of its own. `spans` are the raw [from, to) ranges hidden; `open`: the line ends
 * inside a secret.
 */
function maskWalk(line) {
    let text = '';
    let pos = 0;
    let open = false;
    let cont = null;
    const spans = [];
    const seps = separators(line);
    const closes = new Set(seps.filter(x => x.close).map(x => x.at));
    for (;;) {
        const sep = seps.find(s => s.at >= pos);
        let end = sep ? sep.at : line.length;
        const inner = SHELL_C.exec(line.slice(pos, end));
        const quote = inner ? pos + inner.index + inner[0].length : -1;
        if (inner) end = quote;
        const cmd = maskCommand(line.slice(pos, end), cont);
        cont = null;
        if (cmd.at === null) {
            text += cmd.text;
            if (inner) {
                const close = closingQuote(line, quote);
                const sub = maskWalk(line.slice(quote + 1, close < 0 ? line.length : close));
                text += line[quote] + sub.text;
                spans.push(...sub.spans.map(([a, b]) => [a + quote + 1, b + quote + 1]));
                if (close < 0) { open = sub.open; break; }
                text += line[close];
                open = false;
                pos = close + 1;
                continue;
            }
            if (!sep) break;
            text += line.slice(sep.at, sep.at + sep.len);
            pos = sep.at + sep.len;
            continue;
        }
        const from = pos + cmd.at;
        text += cmd.text;
        let r;
        if (cmd.words) r = secretWords(line, from, closes);
        else if (cmd.word) r = { ...secretWord(line, pos + cmd.start, from, closes), text: SECRET_MASK };
        else if (cmd.len) r = { end: from + cmd.len, open: false, text: SECRET_MASK };
        else r = { ...secretValue(line, from), text: SECRET_MASK };
        // After a secret inside one word the command goes on: the rest of it is read as more of its arguments
        if (cmd.word || cmd.len) cont = cmd.verb;
        text += r.text;
        spans.push([from, r.end]);
        open = r.open;
        if (r.end >= line.length) break;
        pos = r.end;
    }
    return { text, spans, open };
}

/** The part of a typed line anything reads: its first MAX_LINE characters. Masking past it would only cost time. */
const readPart = (line) => (line.length > MAX_LINE ? line.slice(0, MAX_LINE) : line);

/**
 * A typed line with any password, hash, key or token on it shown as asterisks; anything else as it was. A line over
 * MAX_LINE characters is cut there before it is masked, and ends with an ellipsis: nothing past the cut shows.
 */
export function maskLine(line) {
    const typed = String(line);
    const text = maskWalk(readPart(typed)).text;
    return text.length > MAX_LINE || typed.length > MAX_LINE ? `${text.slice(0, MAX_LINE)}...` : text;
}

/**
 * Output made from a typed line with any secret the mask hid in that line masked too (a shell's error line that
 * quotes `http://admin:hunter2@host` back). A secret typed straight after a character (`-p`, `:`, `%`, `=`) is masked
 * only where it follows that character, whatever its length; one typed after a space, only as a whole word of three
 * characters or more. So `-psam` doesn't mask `/home/sam`. Only the first MAX_LINE characters of the line are read,
 * as everything that runs it reads no more; every secret is found in one pass over the output.
 */
export function hideTyped(out, typed) {
    const line = readPart(String(typed ?? ''));
    const text = String(out ?? '');
    const literal = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const found = new Map();
    for (const [a, b] of maskWalk(line).spans) {
        for (const word of line.slice(a, b).matchAll(/\S+/g)) {
            const at = a + word.index;
            const before = at > 0 && /\S/.test(line[at - 1]) ? line[at - 1] : '';
            const secret = word[0].replace(/^(["'])([\s\S]*)\1$/, '$2');
            if (secret === '' || (!before && secret.length < 3)) continue;
            found.set(`${before}\u0000${secret}`, { before, secret });
        }
    }
    if (!found.size) return text;
    // Longest first, so a secret that holds a shorter one is masked whole
    const parts = [...found.values()].sort((x, y) => y.secret.length - x.secret.length).map(({ before, secret }) => (before
        ? `(?<=${literal(before)}["']?)${literal(secret)}`
        : `(?<![\\p{L}\\p{N}])${literal(secret)}(?![\\p{L}\\p{N}])`));
    return text.replace(new RegExp(parts.join('|'), 'gu'), SECRET_MASK);
}

/** A typed line as the echo and the history show it: masked, then cut at MAX_LINE characters with an ellipsis. */
export const shownLine = (line) => maskLine(line);

/**
 * What a typed line means, against the current offer list. Never throws; a line it cannot read
 * answers with a message. `mode` is { prompt, module, technique }.
 */
export function parse(line, offers, view, mode) {
    try {
        // A typed secret is read as asterisks, so no note, setting or copied command can carry it
        return parseInner(line === null || line === undefined ? line : maskLine(line), offers, view, mode);
    } catch (err) {
        return message(T.NOT_PART);
    }
}

// ---------------------------------------------------------------------------------------------
// complete
// ---------------------------------------------------------------------------------------------

const FLAG_WORDS = Object.freeze([...VALUE_FLAGS, ...KNOWN_FLAGS, '-iL']);

function argumentCandidates(st, verb, index, before, token = '') {
    // A host completes to its address from nothing or a digit, else to its DNS-style name (both are printed, never the row id)
    const byAddress = token === '' || /^[0-9]/.test(token);
    const names = (ents) => ents.filter(e => e.offered).map(e => (byAddress ? said(e) : e.ids[0]));
    switch (verb) {
        case 'sweep': return index === 0 ? networkEnts(st).filter(e => e.offered).map(said) : [];
        case 'scan': return index === 0 ? names(hostEnts(st, 'scan', 'scan', isHostRow)) : [];
        case 'signin': return index === 0 ? names(hostEnts(st, 'signin', 'sign-in', isPc)) : [];
        case 'open': return index === 0 ? names(hostEnts(st, 'open', 'open', isOpenable)) : [];
        case 'look': return index === 0 ? names(hostEnts(st, 'look', 'observe', isResource)) : [];
        case 'confirm': return index === 0 ? names(findingEnts(st, 'confirm')) : [];
        case 'check': {
            if (st.mode.prompt === 'msf') return [];
            if (index === 0) return unique(offersOf(st, 'check').map(o => (byAddress ? hostWord(st.book, st.view, o.ids.hostId) : st.book?.names?.[o.ids.hostId])).filter(Boolean));
            const hostId = index === 1 ? (rowIdOf(st.book, before[0]) ?? before[0]) : null;
            return index === 1 ? serviceEnts(st, hostId).map(s => s.ids[0]) : [];
        }
        case 'info':
        case 'use': {
            // A digit completes the last table's numbers (from 0), anything else every held module's path; info as use
            if (st.mode.prompt === 'msf') return index === 0 ? unique(/^\d/.test(token) ? st.modules.map(m => String(m.number)) : st.all.map(m => m.module)) : [];
            if (verb === 'info') return [];
            if (index === 0) return heldIds(st);
            if (index === 1) return ['on', ...findingEnts(st, 'use').map(e => e.ids[0])];
            return index === 2 ? findingEnts(st, 'use').map(e => e.ids[0]) : [];
        }
        case 'nmap': case 'db_nmap': return unique([...names(networkEnts(st)), ...names(hostEnts(st, 'scan', 'scan', isHostRow))]);
        case 'desktop': return index === 0 ? liveNumbers(st.view) : [];
        case 'route': {
            // as the real tool: the actions, then session numbers as the last word of an add (or a remove)
            if (st.mode.prompt !== 'msf') return [];
            if (index === 0) return ['add', 'remove', 'get', 'flush', 'print'];
            if (!['add', 'remove', 'del'].includes(before[0])) return [];
            const gatewayAt = String(before[1] ?? '').includes('/') ? 2 : 3;
            return index === gatewayAt ? liveNumbers(st.view) : [];
        }
        case 'set': case 'unset': {
            const m = currentModule(st);
            if (!m) return [];
            if (index === 0) return moduleOptions(m, st.mode).map(o => o.name).filter(n => verb === 'set' || (n !== 'RHOSTS' && n !== 'RPORT'));
            if (index !== 1 || verb !== 'set') return [];
            const name = String(before[0] ?? '').toUpperCase();
            if (name === 'RHOSTS') return unique(st.all.filter(x => x.attackId === m.attackId).map(x => x.host).filter(Boolean));
            if (name === 'RPORT') return unique(st.all.filter(x => x.attackId === m.attackId && x.row.id === m.row.id).map(x => String(x.service?.port ?? '')).filter(Boolean));
            if (name === 'SESSION') return liveNumbers(st.view);
            return [];
        }
        case 'search': return index === 0 ? unique(st.all.flatMap(m => [m.alias, m.host, slug(m.service?.product)].filter(Boolean))) : [];
        case 'show': return index === 0 && st.mode.prompt === 'msf' ? ['options'] : [];
        case 'help': return index === 0 ? unique([...verbsOf(st.mode.prompt), 'nmap', 'game']) : [];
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
        // Nothing completes inside a typed secret, and a `;` in one does not start a command
        const masked = maskWalk(text);
        if (masked.open) return none;
        const inSecret = (i) => masked.spans.some(([a, b]) => i >= a && i < b);
        let semi = text.lastIndexOf(';');
        while (semi >= 0 && inSecret(semi)) semi = text.lastIndexOf(';', semi - 1);
        const st = makeState(offers, view, mode);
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
            candidates = token.startsWith('-') && (v.verb === 'nmap' || v.verb === 'db_nmap') ? FLAG_WORDS : argumentCandidates(st, v.verb, rest.length, rest, token);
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
