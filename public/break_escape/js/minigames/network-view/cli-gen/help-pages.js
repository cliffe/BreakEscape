/**
 * HELP PAGES
 * ==========
 * The scanner's `-h` page, the framework console's `help` tables, the `<command> -h` usage pages
 * and the `show options` table, in the real tools' shapes with our own descriptions. Only flags
 * and commands the console takes are listed (terminal-grammar.js). Pure data and layout: no DOM,
 * storage, clock or random source. A line is an array of spans `{ text, cls?, w? }`.
 */
import { table } from './msf-table.js';

const NO_EFFECT = '(accepted, no effect here)';

// ---------------------------------------------------------------------------------------------
// nmap -h
// ---------------------------------------------------------------------------------------------

// [section, rows]; a row is [flags and argument, what it does, note?]. The note is what the flag
// really does in this console (terminal-grammar.js `doNmap`): true for nothing at all.
const NMAP_SECTIONS = Object.freeze([
    ['TARGET SPECIFICATION:', []],
    ['HOST DISCOVERY:', [
        ['-sn', 'Ping sweep, no port scan', '(a network is swept either way; refused for one machine)'],
        ['-Pn', 'Skip the ping check', true],
        ['-n', 'No DNS lookups', true]
    ]],
    ['SCAN TECHNIQUES:', [
        ['-sS/sT', 'TCP SYN or connect scan', true],
        ['-sU', 'UDP scan', '(only used with --script, for a UDP service)']
    ]],
    ['PORT SPECIFICATION AND SCAN ORDER:', [
        ['-p <ports>', 'Only scan these ports, such as -p 80,443 or -p 1-1024'],
        ['--top-ports <n>', 'Common ports only', true]
    ]],
    ['SERVICE/VERSION DETECTION:', [
        ['-sV', 'Report service versions']
    ]],
    ['SCRIPT SCAN:', [
        ['-sC', 'Default scripts', true],
        ['--script <name>', 'Run a check script on a service']
    ]],
    ['OS DETECTION:', [
        ['-O', 'Guess the operating system', true]
    ]],
    ['TIMING AND PERFORMANCE:', [
        ['-T0/-T1/-T2/-T3/-T4/-T5', 'Timing template', true],
        ['--min-rate <n>', 'Lowest packet rate', true],
        ['--max-retries <n>', 'Retry limit', true]
    ]],
    ['FIREWALL/IDS EVASION AND SPOOFING:', [
        ['-e <iface>', 'Network interface to use', true]
    ]],
    ['OUTPUT:', [
        ['-oN/-oX/-oG <file>', 'Save the output', true],
        ['-oA <basename>', 'Save in all formats', true],
        ['-v/-vv', 'Say more', true]
    ]],
    ['MISC:', [
        ['-A', 'Versions, scripts and OS together', '(here it adds the versions)'],
        ['-h', 'Print this help page']
    ]]
]);

const NMAP_INTRO = Object.freeze([
    'Nmap 7.95 ( https://nmap.org )',
    'Usage: nmap [Scan Type(s)] [Options] {target specification}'
]);
const NMAP_TARGETS = Object.freeze([
    '  Name one machine (address or name) or one network range.',
    '  Ex: nmap -sn <range>; nmap -sV <machine>'
]);
const NMAP_END = Object.freeze([
    'EXAMPLES:',
    '  nmap -sn <range>',
    '  nmap -sV <machine>',
    '  nmap -sV --script vuln -p <port> <machine>',
    'SEE THE MAN PAGE (https://nmap.org/book/man.html) FOR MORE OPTIONS AND EXAMPLES'
]);
const NMAP_OURS = '(other options: not in this console)';

function nmapPage() {
    const lines = NMAP_INTRO.map(t => [{ text: t }]);
    for (const [section, rows] of NMAP_SECTIONS) {
        lines.push([{ text: section, cls: 'head' }]);
        if (section === 'TARGET SPECIFICATION:') lines.push(...NMAP_TARGETS.map(t => [{ text: t }]));
        for (const [flag, what, effect] of rows) {
            const first = `  ${flag}: ${what}`;
            const note = effect === true ? NO_EFFECT : effect;
            if (!note) lines.push([{ text: first }]);
            else if (first.length + note.length + 1 <= 78) lines.push([{ text: `${first} ` }, { text: note, cls: 'note' }]);
            else lines.push([{ text: first }], [{ text: `      ${note}`, cls: 'note' }]);
        }
    }
    lines.push(...NMAP_END.map(t => [{ text: t }]));
    lines.push([{ text: NMAP_OURS, cls: 'note' }]);
    return lines;
}

// ---------------------------------------------------------------------------------------------
// The framework console's `help`
// ---------------------------------------------------------------------------------------------

const COMMAND_HEADS = Object.freeze(['Command', 'Description']);
const HELP_GROUPS = Object.freeze([
    ['Core Commands', [
        ['back', 'Leave the current module'],
        ['exit', 'Close the console'],
        ['help', 'Show this list, or help <command>'],
        ['jobs', 'List background jobs'],
        ['route', 'Route traffic through a session'],
        ['sessions', 'List your sessions, or -i <id> to use one'],
        ['set', 'Give a module option a value'],
        ['unset', 'Put a module option back as it was'],
        ['version', 'Show the framework version']
    ]],
    ['Module Commands', [
        ['check', 'Test the target before you run the module'],
        ['exploit', 'The same as run'],
        ['info', 'Describe the current module'],
        ['run', 'Launch the current module'],
        ['search', 'Find modules by a word'],
        ['show', 'Show the options of the current module'],
        ['use', 'Select a module by path or number']
    ]],
    ['Database Backend Commands', [
        ['db_nmap', 'Run nmap and record what it finds'],
        ['hosts', 'List the machines recorded'],
        ['services', 'List the services recorded'],
        ['vulns', 'List the vulnerabilities recorded']
    ]],
    ['Credentials Backend Commands', [
        ['creds', 'List the passwords you hold']
    ]],
    ['Game Commands', [
        ['clear', 'Clear the screen'],
        ['confirm', 'Game command: check a finding is real'],
        ['desktop', "Game command: opens the session's desktop view."],
        ['look', 'Game command: look at something on the network'],
        ['nmap', 'Run nmap (the system program)'],
        ['open', 'Game command: open a machine you can reach'],
        ['panels', 'Game command: switch to the panels view'],
        ['scan', 'Game command: list what a machine is running'],
        ['signin', 'Game command: sign in with a password you hold'],
        ['sweep', 'Game command: find the machines on a network'],
        ['unplug', 'Game command: pull the network connection']
    ]]
]);
const HELP_END = 'For one command: help <command>, or <command> -h';

function helpList() {
    const lines = HELP_GROUPS.flatMap(([title, rows]) => table(title, COMMAND_HEADS, rows, { indent: 4 }));
    lines.push([{ text: HELP_END, cls: 'note' }]);
    return lines;
}

// ---------------------------------------------------------------------------------------------
// `<command> -h`
// ---------------------------------------------------------------------------------------------

const HELP_OPTION = Object.freeze(['-h, --help', 'Help banner']);
// `set -h` on its own opens the page; after a name, -h is the value, as in the real tool
const SET_HELP_OPTION = Object.freeze([...HELP_OPTION, '(set <name> -h gives -h as the value)']);
const idle = (flag, what) => [flag, what, NO_EFFECT];
const SEARCH_ROWS = Object.freeze([
    ['-S, --search <word>', 'Only rows that hold this word'],
    ['-R, --rhosts', 'Set RHOSTS from the rows listed'],
    idle('-v', 'Say more')
]);
const STORE_ROWS = Object.freeze([idle('-v', 'Say more'), idle('-d', 'Delete entries')]);
// name: { usage, what it does, options beyond -h ([flag, text, note?]), notes of ours after the page }
const page = (usage, what, options = [], notes = [], help = HELP_OPTION) =>
    Object.freeze({ usage, what, options, notes, help });
const USAGE = Object.freeze({
    search: page('search [<options>] [<keywords>:<value>]', 'Find modules by product, machine or finding. No word lists them all.'),
    sessions: page('sessions [options] or sessions [id]', 'Active session manipulation and interaction.', [
        ['-i, --interact <id>', 'Interact with the supplied session ID'],
        ['-l, --list', 'List all active sessions']
    ]),
    use: page('use <module path or number>', 'Select a module. The numbers are the ones search prints.'),
    set: page('set [options] [name] [value]', 'Set the given option to value. See show options.', [], [], SET_HELP_OPTION),
    run: page('run [options] [name=value ...]', 'Launch the current module. exploit does the same.', [
        idle('-f', 'Force the module to run'), idle('-j', 'Run as a job'), idle('-J', 'Stay in the foreground'),
        idle('-q', 'Say less'), idle('-r', 'Reload the module first'), idle('-z', 'Do not open the session')
    ]),
    check: page('check [options] [name=value ...]', 'Check whether the target is vulnerable.', [
        idle('-j', 'Run as a job'), idle('-q', 'Say less')
    ], ["(here check tests the finding itself. It doesn't tell you whether this", ' attack fits it.)']),
    info: page('info [options]', 'Describe the current module.', [
        idle('-d', 'Open the documentation'), idle('-j', 'Print as JSON')
    ]),
    show: page('show <options|payloads>', 'Show the options of the current module, or about payloads.'),
    jobs: page('jobs [options]', 'List background jobs.', [
        ['-l', 'List the jobs'], ['-v', 'Say more', '(here the same as jobs on its own)']
    ]),
    hosts: page('hosts [options]', 'List the machines recorded by your scans.', [
        ['-c, --columns <list>', 'Only show these columns'], ['-u, --up', 'Only show hosts which are up'], ...SEARCH_ROWS
    ]),
    services: page('services [options]', 'List the services recorded by your scans.', [
        ['-p, --port <ports>', 'Only these ports'], ['-s, --name <names>', 'Only these service names'],
        ['-u, --up', 'Only show services which are up'], ...SEARCH_ROWS
    ]),
    vulns: page('vulns [options]', 'List the vulnerabilities your checks found.', STORE_ROWS),
    creds: page('creds [options]', 'List the passwords you hold.', STORE_ROWS),
    exit: page('exit [options]', 'Leave the console. quit is the same.', [['-y', 'Leave even with sessions open']]),
    msfconsole: page('msfconsole [options]', 'Start the framework console.', [
        idle('-a', 'Ask before leaving'), idle('-L', 'Use the system line editor'), ['-q, --quiet', 'Do not print the banner on startup'],
        idle('--module-count', 'Count the modules'), idle('--readline', 'Line editing on'),
        idle('--no-readline', 'Line editing off')
    ])
});
const OPTIONS_HEADING = 'OPTIONS:';

function usagePage({ usage, what, options, notes, help }) {
    const rows = [help, ...options];
    const w = Math.max(...rows.map(r => r[0].length)) + 2;
    const lines = [
        [{ text: `Usage: ${usage}` }], [{ text: '' }],
        [{ text: what }], [{ text: '' }],
        [{ text: OPTIONS_HEADING, cls: 'head' }], [{ text: '' }]
    ];
    for (const [flag, text, note] of rows) {
        const line = [{ text: '    ', w: 4 }, { text: flag.padEnd(w), w }, { text }];
        if (!note) lines.push(line);
        else if (4 + w + text.length + 1 + note.length <= 78) lines.push([...line.slice(0, 2), { text: `${text} ` }, { text: note, cls: 'note' }]);
        else lines.push(line, [{ text: ' '.repeat(4 + w), w: 4 + w }, { text: note, cls: 'note' }]);
    }
    lines.push([{ text: '' }], ...notes.map(t => [{ text: t, cls: 'note' }]));
    return lines;
}

// `route -h`: the real page's lines (cmd_route_help), printed as they are, not in the usage shape
const ROUTE_HELP = Object.freeze([
    'Route traffic for a subnet through a session.',
    '',
    'Usage:',
    '  route [add/remove] subnet netmask [comm/sid]',
    '  route [add/remove] cidr [comm/sid]',
    '  route [get] <host or network>',
    '  route [flush]',
    '  route [print]',
    '',
    'Subcommands:',
    '  add - make a new route',
    "  remove - delete a route; 'del' is an alias",
    '  flush - remove all routes',
    '  get - display the route for a given target',
    '  print - show all active routes',
    '',
    'Examples:',
    '  Route every host from 192.168.0.0 to 192.168.0.255 through session 1',
    '    route add 192.168.0.0 255.255.255.0 1',
    '    route add 192.168.0.0/24 1',
    '',
    '  Delete that route again',
    '    route remove 192.168.0.0/24 1',
    '    route del 192.168.0.0 255.255.255.0 1',
    '',
    '  Show which route a host or network would use',
    '    route get 192.168.0.11',
    ''
]);
const ROUTE_NOTE = Object.freeze(['(here the routes are set up for you: a network the map draws through a',
    ' machine is routed through your session on that machine)',
    '(here every session can carry a route; the real framework needs a session',
    ' type that can forward connections, such as Meterpreter or SSH)']);

function routePage() {
    return [...ROUTE_HELP.map(text => [{ text }]), ...ROUTE_NOTE.map(text => [{ text, cls: 'note' }])];
}

// ---------------------------------------------------------------------------------------------
// `show options` and `show payloads`
// ---------------------------------------------------------------------------------------------

const OPTIONS_HEADS = Object.freeze(['Name', 'Current Setting', 'Required', 'Description']);
const OPTIONS_TITLE = 'Module options (';
const OPTIONS_AFTER = 'View the full module info with the info, or info -d command.';
const PAYLOADS_TEXT = 'Payloads are chosen for you in this console.';

/** `rows` as terminal-grammar.js `moduleOptions` gives them: `{ name, value, required, description }`. */
export function optionsTable(path, rows) {
    const lines = table(`${OPTIONS_TITLE}${String(path ?? '')}):`, OPTIONS_HEADS,
        (Array.isArray(rows) ? rows : []).map(o => [o?.name, o?.value, o?.required, o?.description]),
        { underline: false });
    return [...lines, [{ text: '' }], [{ text: OPTIONS_AFTER }]];
}

export function payloadsLines() {
    return [[{ text: PAYLOADS_TEXT }]];
}

// ---------------------------------------------------------------------------------------------
// By name
// ---------------------------------------------------------------------------------------------

const PAGES = Object.freeze({
    help: helpList,
    nmap: nmapPage,
    db_nmap: nmapPage,
    route: routePage,
    ...Object.fromEntries(Object.entries(USAGE).map(([name, page]) => [name, () => usagePage(page)]))
});

/** The names `helpPage` answers: `help` (the command list), `nmap`, `db_nmap` and the commands with a usage page. */
export function helpNames() {
    return Object.keys(PAGES);
}

/** A fresh array of lines, or null for a name with no page. The name is never printed back. */
export function helpPage(name) {
    return Object.hasOwn(PAGES, name) ? PAGES[name]() : null;
}

/** Every fixed string this module can print. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze([
    ...NMAP_INTRO, ...NMAP_TARGETS, ...NMAP_END, NMAP_OURS, NO_EFFECT, OPTIONS_AFTER,
    ...NMAP_SECTIONS.flatMap(([section, rows]) => [section, ...rows.flatMap(([flag, what, effect]) =>
        [`  ${flag}: ${what}`, ...(typeof effect === 'string' ? [effect] : [])])]),
    ...COMMAND_HEADS, ...HELP_GROUPS.flatMap(([title, rows]) => [title, ...rows.flat()]), HELP_END,
    'Usage: <usage>', OPTIONS_HEADING, ...SET_HELP_OPTION,
    ...Object.values(USAGE).flatMap(({ usage, what, options, notes }) => [usage, what, ...options.flat(), ...notes]),
    OPTIONS_TITLE, '):', ...OPTIONS_HEADS, PAYLOADS_TEXT, ...ROUTE_HELP.filter(Boolean), ...ROUTE_NOTE
]);
