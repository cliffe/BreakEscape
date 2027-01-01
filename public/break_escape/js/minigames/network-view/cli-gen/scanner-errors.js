/**
 * SCANNER ERRORS
 * ==============
 * What the scanner prints when a command can't run: the real tool's error shapes, each followed
 * by one hint line of ours so a beginner has a next step. The grammar decides which applies.
 *
 * Every function is pure and returns lines in scanner-output.js's shape: a line is an array of
 * spans `{ text, cls? }`. Words the player typed are laid out as text; the log cleans them.
 */

/** Every fixed string this module can print. */
export const TEMPLATES = Object.freeze([
    "nmap: unrecognized option '",
    "'",
    'See the output of nmap -h for a summary of options.',
    'WARNING: No targets were specified, so 0 hosts scanned.',
    'Nmap done: 0 IP addresses (0 hosts up) scanned',
    "nmap: option '",
    "' requires an argument",
    'Starting Nmap 7.95 ( https://nmap.org )',
    ' at ',
    "Found no matches for the service mask '",
    "' and your specified protocols",
    'Failed to resolve "',
    '".',
    "nmap: option requires an argument -- '",
    'Error #487: Your port specifications are illegal.  Example of proper form: "-100,200-1024,T:3000-4000,U:60000-"',
    'Your port range ',
    ' is backwards. Did you mean ',
    '?',
    'Ports specified must be between 0 and 65535 inclusive',
    'QUITTING!',
    'Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn',
    'Nmap done: 1 IP address (0 hosts up) scanned',
    ' in ',
    ' seconds',
    'Type help to see the commands this terminal takes.',
    'End the command with a machine, as in nmap -sV <machine>.',
    'Machines listed here:',
    'No machines are listed yet. Sweep a network first.',
    'Put a value after that option.',
    'Put a value after that option, such as -p 80.',
    'Put a value after that option, such as --script vuln.',
    'Put a value after that option, such as -oN scan.txt.',
    'Put a value after that option, such as -oX scan.xml.',
    'Put a value after that option, such as -oG scan.txt.',
    'Put a value after that option, such as -oA scan.',
    'Put a value after that option, such as --top-ports 100.',
    'Put a value after that option, such as --min-rate 100.',
    'Put a value after that option, such as --max-retries 2.',
    'Put a value after that option, such as -e eth0.',
    'This terminal takes port numbers, such as -p 80 or -p 80,443.',
    'Give ports as numbers, such as -p 80 or -p 80,443.',
    'Find out why it is switched off, then scan it again.'
]);

const WIDTH = 78;
const word = (v) => String(v ?? '');
const plain = (text, cls) => [cls ? { text, cls } : { text }];
const hint = (text) => plain(text, 'note');
const banner = (env) => {
    const when = typeof env?.when === 'string' && env.when ? ` at ${env.when}` : '';
    return plain(`Starting Nmap 7.95 ( https://nmap.org )${when}`, 'head');
};
/** ` in N seconds` from the caller's own time, or nothing: a time is never made up. */
const took = (env) => {
    const seconds = env?.seconds;
    return Number.isFinite(seconds) && seconds >= 0 ? ` in ${seconds.toFixed(2)} seconds` : '';
};
const noTargetLines = (env) => [
    plain('WARNING: No targets were specified, so 0 hosts scanned.'),
    plain(`Nmap done: 0 IP addresses (0 hosts up) scanned${took(env)}`)
];
const SEE_HELP = 'See the output of nmap -h for a summary of options.';

export function unknownFlag(flag) {
    return [
        plain(`nmap: unrecognized option '${word(flag)}'`, 'bad'),
        plain(SEE_HELP),
        hint('Type help to see the commands this terminal takes.')
    ];
}

export function noTarget(env) {
    return [banner(env), ...noTargetLines(env), hint('End the command with a machine, as in nmap -sV <machine>.')];
}

/** The hint naming the machines listed, wrapped to the line width. */
function machineHints(machines) {
    const names = (Array.isArray(machines) ? machines : []).map(word).filter(Boolean);
    if (!names.length) return [hint('No machines are listed yet. Sweep a network first.')];
    const rows = ['Machines listed here:'];
    names.forEach((name, i) => {
        const piece = ` ${name}${i < names.length - 1 ? ',' : ''}`;
        if (rows[rows.length - 1].length + piece.length <= WIDTH) rows[rows.length - 1] += piece;
        else rows.push(` ${piece}`);
    });
    return rows.map(hint);
}

/** A target word nothing answers to; `machines` are the names the view lists. */
export function unknownName(name, machines, env) {
    return [banner(env), plain(`Failed to resolve "${word(name)}".`, 'bad'), ...noTargetLines(env), ...machineHints(machines)];
}

/** An example value for each option that takes one. */
const EXAMPLES = Object.freeze({
    '-p': '-p 80', '--script': '--script vuln', '-oN': '-oN scan.txt', '-oX': '-oX scan.xml', '-oG': '-oG scan.txt',
    '-oA': '-oA scan', '--top-ports': '--top-ports 100', '--min-rate': '--min-rate 100',
    '--max-retries': '--max-retries 2', '-e': '-e eth0'
});

/**
 * `flag` is the option as typed, or its letters. Real nmap names a single letter without its dash and
 * anything longer as typed, and prints no banner here.
 */
export function missingArgument(flag) {
    const text = word(flag);
    const bare = text.replace(/^-+/, '');
    const typed = text.startsWith('-') ? text : `${bare.length > 1 ? '--' : '-'}${bare}`;
    const example = Object.prototype.hasOwnProperty.call(EXAMPLES, typed) ? `, such as ${EXAMPLES[typed]}` : '';
    return [
        plain(bare.length === 1 ? `nmap: option requires an argument -- '${bare}'` : `nmap: option '${typed}' requires an argument`, 'bad'),
        plain(SEE_HELP),
        hint(`Put a value after that option${example}.`)
    ];
}

/** Service names real nmap would look up in a `-p` list; any with `*` or `?` is a mask it expands. */
const KNOWN_SERVICES = Object.freeze(['echo', 'ftp', 'ssh', 'telnet', 'smtp', 'domain', 'http', 'pop3', 'rpcbind', 'msrpc',
    'netbios-ssn', 'imap', 'snmp', 'ldap', 'https', 'microsoft-ds', 'printer', 'rtsp', 'submission', 'ipp', 'imaps',
    'ms-sql-s', 'nfs', 'mysql', 'ms-wbt-server', 'sip', 'postgresql', 'vnc', 'jetdirect', 'http-proxy', 'tcpmux']);
const ILLEGAL = 'Error #487: Your port specifications are illegal.  Example of proper form: "-100,200-1024,T:3000-4000,U:60000-"';

/** nmap's complaint about a `-p` list, checked item by item as it reads them; null when real nmap would take it. */
function portListFault(text) {
    const items = text.split(',');
    for (let i = 0; i < items.length; i++) {
        // a comma at the very end is let through
        if (items[i] === '' && i > 0 && i === items.length - 1) continue;
        const item = items[i].replace(/^[TUSP]:/, '');
        if (/^[a-z*?][a-z0-9*?_/-]*$/.test(item)) {
            if (/[*?]/.test(item) || KNOWN_SERVICES.includes(item)) continue;
            return `Found no matches for the service mask '${item}' and your specified protocols`;
        }
        const m = /^(\d*)(-(\d*))?$/.exec(item);
        if (item === '' || !m) return ILLEGAL;
        const from = Number(m[1] || 1);
        const to = m[2] ? Number(m[3] || 65535) : from;
        if (from > 65535 || to > 65535) return 'Ports specified must be between 0 and 65535 inclusive';
        if (from > to) return `Your port range ${from}-${to} is backwards. Did you mean ${to}-${from}?`;
    }
    return null;
}

/**
 * `value` is a `-p` list the grammar can't take. A list real nmap would accept (`http`, `T:80`) is not
 * called wrong: only our own line says what this terminal takes.
 */
export function badPortList(value, env) {
    const fault = portListFault(word(value));
    if (!fault) return [hint('This terminal takes port numbers, such as -p 80 or -p 80,443.')];
    return [
        banner(env),
        plain(fault, 'bad'),
        plain('QUITTING!', 'bad'),
        hint('Give ports as numbers, such as -p 80 or -p 80,443.')
    ];
}

/**
 * A scan of an address where nothing answers: nmap's own report, with no line of ours. An address on a network
 * the player can't see answers exactly as an invented one. With -Pn nmap skips the ping, so the note is not printed.
 */
export function noHostUp(env, skipPing = false) {
    return [
        banner(env),
        ...(skipPing ? [] : [plain('Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn', 'bad')]),
        plain(`Nmap done: 1 IP address (0 hosts up) scanned${took(env)}`)
    ];
}

/** A scan of a machine that is off. `env.seconds`, when given, is the real time the request took. */
export function hostDown(env) {
    return [
        banner(env),
        plain('Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn', 'bad'),
        plain(`Nmap done: 1 IP address (0 hosts up) scanned${took(env)}`),
        hint('Find out why it is switched off, then scan it again.')
    ];
}
