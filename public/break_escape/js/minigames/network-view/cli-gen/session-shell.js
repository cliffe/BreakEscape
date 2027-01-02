/**
 * SESSION SHELL (hack1 slice C)
 * =============================
 * The pretend shell a player gets inside a session on a made-up machine: a text generator over the
 * file tree and facts of session-fs.js, with the tools of session-tools.js. It runs nothing and sends
 * nothing. `run` returns the lines, the next state and an action for the caller: null, 'desktop' (the
 * caller sends the row's Open offer, the only thing that sends), 'background', 'exit' or 'clear' (clear
 * the screen, then show `lines`). State is `{ cwd, pending, history }`; the state passed in is never
 * changed. Pure: no DOM, storage, clock or random source. A line is an array of spans `{ text, cls? }`,
 * as in framework-console.js; everything typed stays plain text in a span.
 *
 * A typed line is read by `readLine` (quotes, variables, globs, `|`, `;`, `&&`, `||`, redirects). Only
 * standard output passes down a pipe; errors and this console's notes go straight to the screen.
 * `2>/dev/null` (and `>/dev/null`, `2>&1`, `< file`) work; a redirect that would write a file is refused
 * with the shell's own error and a note. Output stops at MAX_LINES lines, with a note.
 *
 * `opts` (all optional): `hostname`, `address`, `mac` and `prefix` (what the caller's address book
 * says about this machine, so the shell and a scan agree; see `fsFor`), `env` (`{ when }`, SPEC 1.1:
 * file times; missing, the date is left out), `from` (the player's address, for logins and sockets)
 * `session` (the session number; else its place in `sessions`) and `addressRecord` (the address record the
 * caller keeps, host-address.js, so a bridge host's second card shows the address the book reserved).
 */
import { cleanText } from './clean-text.js';
import { isPivotNote, linkCards, arpNeighbours, PIVOT_NOTE } from './pivot.js';
import { sessionNumberOf } from '../terminal-grammar.js';
import { fsFor, displayPath, resolvePath, cwdOf, nodeAt, OS_NAME, KERNEL } from './session-fs.js';
import {
    readLine, expandGlob, factsOf, canRead, bytesOf, fileTimes, globMatch, TOOLS, CHANGES, OPTIONS, NOTES,
    MAX_STAGES, MAX_COMMANDS, MAX_LINES, fill, clip, hostnameTool
} from './session-tools.js';
import { MAX_FETCHES, deskDirName } from './session-desktop.js';
import { lookCommand, sawFile, judgeLook, openedUnread, wipeLook } from './local-look.js';

export const id = 'session-shell';

export const MAX_INPUT = 1000;
export const MAX_HISTORY = 100;
const MAX_FLOW = 5000;
const WIDTH = 78;

const STARTING = '[*] Starting interaction with <n>...';
const PROMPT_NOTE = '(prompt added by this console; a raw shell may show none)';
const CLOSED = '[*] <address> - Command shell session <n> closed.  Reason: User exit';
const BACKGROUND_ASK = 'Background session <n>? [y/N]';
const ANSWER_YN = 'Type y or n.';
const NOT_HERE = "<cmd> isn't part of this console. Type help for what is.";
const IN_SESSION = "You are in session <n>'s shell. background (Ctrl+Z) returns to msf.";
const ON_WINDOWS = 'This is a Windows command shell: type help for its commands.';
const ON_LINUX = 'This is a Linux shell: type help for its commands.';
// Habits from the other system (they get the real error, then a pointer), and framework commands
const LINUX_WORDS = Object.freeze(['ls', 'cat', 'pwd', 'ifconfig', 'clear', 'grep', 'ps', 'head', 'tail']);
const WINDOWS_WORDS = Object.freeze(['dir', 'ipconfig', 'type', 'cls', 'findstr', 'tasklist']);
const CONSOLE_WORDS = Object.freeze(['sessions', 'back', 'msfconsole', 'use', 'search']);
const DESKTOP_NOTE = 'The desktop is separate: type desktop to open it.';
// With the desktop served (opts.desktop): Desktop holds its files, and some only open there
const DESK_NOTE = "(Desktop here holds the files on this PC's desktop; type desktop for the desktop view)";
const DESK_MISSED = '(this console opens at most <n> desktop folders for one line: the rest show as empty)';
// A NAS or door controller (fs.screenless) has no screen: nothing here promises a desktop
const FILES_NOTE = '(files here holds what is kept on this machine; some of it only opens with desktop)';
const FILES_MISSED = '(this console opens at most <n> folders for one line: the rest show as empty)';
const NO_DESKTOP = 'This machine has no desktop. Look round it with ls and cat.';
const OPEN_ROW = "game command: open a file this shell can't show";
const HELP_OPEN = "Game command: opens a file this shell can't show.";
const DESKTOP_OPENING = '[*] Opening the desktop...';
const READS_ONLY = '(<cmd> only reads, but this console leaves it out)';
const LONG_CUT = '(line too long: only its first <n> characters were read)';
const LONG_STOP = '(line too long: nothing was run; this console reads <n> characters)';
const DIR_ATTRS = "(every entry is listed: this console doesn't filter by attribute)";
const SHADOW_NOTE = "The password hashes in /etc/shadow aren't part of this console.";
const HELP_DESKTOP = "Game command: opens the session's desktop view.";

const L = Object.freeze({
    notFound: 'bash: <cmd>: command not found',
    cdMissing: 'bash: cd: <path>: No such file or directory',
    cdNotDir: 'bash: cd: <path>: Not a directory',
    cdDenied: 'bash: cd: <path>: Permission denied',
    cdArgs: 'bash: cd: too many arguments',
    redirect: 'bash: <path>: Permission denied',
    inMissing: 'bash: <path>: No such file or directory',
    inDir: 'bash: <path>: Is a directory',
    unameOpt: "uname: invalid option -- '<x>'",
    tryHelp: "Try '<cmd> --help' for more information.",
    histNum: 'bash: history: <x>: numeric argument required',
    cdOld: 'bash: cd: OLDPWD not set',
    unameExtra: "uname: extra operand '<x>'",
    unameLong: "uname: unrecognized option '<x>'",
    helpNone: "bash: help: no help topics match '<word>'.",
    helpHead: 'Commands in this shell:'
});
const W = Object.freeze({
    notFound: "'<cmd>' is not recognized as an internal or external command,",
    notFound2: 'operable program or batch file.',
    noPath: 'The system cannot find the path specified.',
    noFile: 'The system cannot find the file specified.',
    noDrive: 'The system cannot find the drive specified.',
    badDir: 'The directory name is invalid.',
    denied: 'Access is denied.',
    echoOn: 'ECHO is on.',
    dirOf: ' Directory of <path>',
    dirTotal: '     Total Files Listed:',
    fileNotFound: 'File Not Found',
    helpNone: 'This command is not supported by the help utility.',
    helpHead: 'Commands in this shell:'
});
/** The beginner's note under a second network card (a template naming the networks); the console shows it once (network-view-terminal.js). */
export const SHELL_PIVOT_NOTE = PIVOT_NOTE;
export { isPivotNote };
/** The notes after a folder listing about where the desktop is: shown once per console (network-view-terminal.js). */
export const SHELL_DESK_NOTES = Object.freeze([DESK_NOTE, DESKTOP_NOTE, FILES_NOTE]);
export const SHELL_FILES_NOTE = FILES_NOTE;

/** Whether the machine has no screen (a NAS, a door controller). */
export const isScreenless = (row, view = null, opts = {}) => fsFor(row, view, opts).screenless === true;
/** Whether to say files holds something: the list is there, and not known to be empty. */
const hasFiles = (fs) => !!fs.desk && fs.desk.list?.length !== 0;

/** What `help` lists, per system, in order: `[command, description]`. Game commands say so. */
const HELP = Object.freeze({
    linux: Object.freeze([
        ['whoami', 'print the account you are signed in as'],
        ['id', 'print the account, its group and its groups'],
        ['hostname', "print this machine's name"],
        ['uname -a', 'print the system name and kernel'],
        ['ip a', "print this machine's network addresses"],
        ['route -n, ip route', "print this machine's routes"],
        ['ifconfig [<card>]', "print this machine's network cards"],
        ['arp [-a] [-n]', 'print the nearby machines this one has talked to'],
        ['pwd', 'print the folder you are in'],
        ['cd <folder>', 'change folder (.., ~ and / work)'],
        ['ls [-l] [-a]', 'list a folder'],
        ['cat <file>', 'print a file'],
        ['head, tail, tac, nl', 'print the start or end of a file, backwards or numbered'],
        ['grep <text>', 'print the lines that match'],
        ['find <folder>', 'list files by name or type'],
        ['wc, sort, uniq, cut', 'count, sort and cut lines'],
        ['ps, ss, netstat', 'list processes and network sockets'],
        ['df, free, uptime', 'print disks, memory and time since boot'],
        ['w, who, last', 'print who is signed in, and recent sign-ins'],
        ['env, history', 'print the variables, or the commands typed'],
        ['man <command>', "print a command's manual page"],
        ['echo <text>', 'print the text'],
        ['clear', 'clear the screen'],
        ['desktop', "game command: open this machine's desktop"],
        ['background', 'put this session in the background'],
        ['exit', 'close this session']
    ]),
    windows: Object.freeze([
        ['whoami', 'print the account you are signed in as'],
        ['hostname', "print this machine's name"],
        ['ver', 'print the Windows version'],
        ['systeminfo', "print this machine's details"],
        ['ipconfig [/all]', "print this machine's network addresses"],
        ['route print', "print this machine's routes"],
        ['arp -a', 'print the nearby machines this one has talked to'],
        ['cd <folder>', 'print or change the folder (.. and \\ work)'],
        ['dir [/b]', 'list a folder'],
        ['tree [/f]', 'draw the folders'],
        ['type <file>', 'print a file'],
        ['find, findstr', 'print the lines that match'],
        ['tasklist, netstat', 'list processes and network connections'],
        ['set, net user', 'print the variables, or your account'],
        ['echo <text>', 'print the text'],
        ['cls', 'clear the screen'],
        ['desktop', "game command: open this machine's desktop"],
        ['background', 'put this session in the background'],
        ['exit', 'close this session']
    ])
});

/** Listed only with looking round on, and `records` only once the desktop answer has offered them. */
const LOOK_HELP = Object.freeze({
    linux: Object.freeze([['find PATH -perm -u=s', 'list files with the setuid bit'], ['find PATH -writable', 'list files you can write to']]),
    windows: Object.freeze([['icacls PATH', 'show who can change a file or folder'], ['sc qc NAME', 'show how a service is set up']])
});
const RECORDS_HELP = Object.freeze(['records', 'open the staff records on this desk (admin)']);

function helpList(fs, opts) {
    const list = [...HELP[fs.system]];
    const extra = [...(fs.look ? LOOK_HELP[fs.system] : []), ...(opts?.desktop?.records ? [RECORDS_HELP] : [])];
    list.splice(list.findIndex(([c]) => c === 'desktop'), 0, ...extra);
    return list;
}

/** The shell's own commands; the tools of session-tools.js come on top. */
const BUILTINS = Object.freeze({
    linux: Object.freeze(['whoami', 'hostname', 'pwd', 'cd', 'uname', 'echo', 'true', 'false', 'help', 'history', 'clear', 'desktop',
        'background', 'exit', 'logout']),
    windows: Object.freeze(['dir', 'hostname', 'cd', 'chdir', 'echo', 'help', 'doskey', 'cls', 'desktop',
        'background', 'exit'])
});
const COMMANDS = Object.freeze({
    linux: Object.freeze([...new Set([...BUILTINS.linux, ...Object.keys(TOOLS.linux)])].sort()),
    windows: Object.freeze([...new Set([...BUILTINS.windows, ...Object.keys(TOOLS.windows)])].sort())
});

/** Real commands this console doesn't have, that change nothing: one honest line, not a false "command not found". */
const ABSENT = Object.freeze({
    linux: Object.freeze(['top', 'htop', 'whereis', 'stat', 'du', 'dmesg', 'journalctl', 'lsof', 'xxd', 'strings',
        'base64', 'diff', 'tr', 'xargs', 'watch', 'lscpu', 'lsblk', 'dir', 'type', 'yes', 'meterpreter', 'shell']),
    windows: Object.freeze(['query', 'quser', 'wmic', 'for', 'meterpreter', 'shell'])
});

/** Every fixed string this generator can print. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze([
    STARTING, PROMPT_NOTE, CLOSED, '[*] Command shell session <n> closed.  Reason: User exit', BACKGROUND_ASK, ANSWER_YN, NOT_HERE,
    IN_SESSION, ON_WINDOWS, ON_LINUX, DESKTOP_NOTE, DESK_NOTE, DESK_MISSED, DESKTOP_OPENING, SHADOW_NOTE, HELP_DESKTOP, READS_ONLY, LONG_CUT, LONG_STOP,
    DIR_ATTRS, ...Object.values(L), ...Object.values(W),
    '<cmd>: <description>', '<user>@<host>:<path>$', '<user>@<host>:<path>#', '<path>>', '<n>  <line>', 'Linux',
    'Linux <host> <release> <version> x86_64 GNU/Linux', KERNEL, 'unknown', 'GNU/Linux', `PRETTY_NAME="${OS_NAME} <version>"`,
    'The syntax of the command is incorrect.', 'x86_64', ...HELP.linux.flat(), ...HELP.windows.flat(),
    ...LOOK_HELP.linux.flat(), ...LOOK_HELP.windows.flat(), ...RECORDS_HELP
]);

const span = (text, cls) => (cls ? { text: String(text), cls } : { text: String(text) });
const out = (text) => [span(text)];
const note = (text) => [span(text, 'note')];
const isObj = (o) => o !== null && typeof o === 'object';
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const bracketed = (text) => {
    const m = /^\[([*+-])\]\s?(.*)$/.exec(text);
    return m ? [span(`[${m[1]}]`, { '*': 'note', '+': 'ok', '-': 'bad' }[m[1]]), span(` ${m[2]}`)] : [span(text)];
};

/** The input as the shell reads it: at most MAX_INPUT characters, control characters cleaned. */
const cleanInput = (line) => cleanText(String(line ?? '').slice(0, MAX_INPUT));

/** The session number: `opts.session` when given, else the one `sessions` lists (terminal-grammar.js numberedSessions). */
export function sessionNumber(row, view, opts = {}) {
    const n = opts?.session;
    if (Number.isInteger(n) && n > 0 && n < 10000) return n;
    try {
        return sessionNumberOf(view, row?.id ?? null);
    } catch {
        return 1;
    }
}

/** The typed lines kept in a state: strings only, cleaned, at most MAX_HISTORY. A new array. */
function historyOf(state) {
    const h = isObj(state) && Array.isArray(state.history) ? state.history.slice(-MAX_HISTORY) : [];
    return h.filter(x => typeof x === 'string' && x !== '').map(cleanInput);
}

/** How many typed lines have dropped off the front of the history, so the numbers keep counting. */
const baseOf = (state) => (isObj(state) && Number.isSafeInteger(state.histBase) && state.histBase > 0 ? state.histBase : 0);

/** What the next line needs besides the folder: the last exit status (`$?`, `%errorlevel%`) and bash's OLDPWD. */
const carryOf = (state) => ({
    status: isObj(state) && Number.isInteger(state.status) && state.status > 0 && state.status < 65536 ? state.status : 0,
    oldpwd: isObj(state) && typeof state.oldpwd === 'string' ? cleanInput(state.oldpwd) : ''
});

/**
 * A state with every field, from whatever was passed: `{ cwd, pending, history }`, and only once they are
 * not empty `histBase`, `status` and `oldpwd`. A new object.
 */
function stateFor(fs, state, path = null, history = null, base = baseOf(state), carry = carryOf(state)) {
    const p = path || cwdOf(fs, state);
    return {
        cwd: displayPath(fs, p), pending: null, history: history ?? historyOf(state), ...(base ? { histBase: base } : {}),
        ...(carry.status ? { status: carry.status } : {}), ...(carry.oldpwd ? { oldpwd: carry.oldpwd } : {})
    };
}

// ---------------------------------------------------------------------------------------------
// Variables
// ---------------------------------------------------------------------------------------------

function linuxVars(fs, cwd, status = 0, env = []) {
    return {
        ...Object.fromEntries(env),
        USER: fs.user, LOGNAME: fs.user, HOME: displayPath(fs, fs.home), PWD: displayPath(fs, cwd), HOSTNAME: fs.host,
        SHELL: '/bin/bash', '?': String(status)
    };
}

/** The environment as it stands now: PWD follows `cd`, and OLDPWD appears after the first one. */
function envNow(fs, env, cwd, oldpwd) {
    const list = env.filter(([k]) => k !== 'OLDPWD').map(([k, v]) => [k, k === 'PWD' ? displayPath(fs, cwd) : v]);
    return oldpwd ? [...list, ['OLDPWD', oldpwd]] : list;
}

function windowsVars(fs, cwd, status = 0) {
    return {
        ERRORLEVEL: String(status),
        USERNAME: fs.account, COMPUTERNAME: fs.host.toUpperCase(), USERPROFILE: displayPath(fs, fs.home), CD: displayPath(fs, cwd),
        HOMEDRIVE: 'C:', HOMEPATH: `\\${fs.home.join('\\')}`, OS: 'Windows_NT', SYSTEMROOT: 'C:\\Windows', WINDIR: 'C:\\Windows'
    };
}

// ---------------------------------------------------------------------------------------------
// Entering, the prompt and leaving
// ---------------------------------------------------------------------------------------------

/** The lines and first state on entering a session: the framework's line, a gap, the note about the prompt. */
export function enter(row, view, opts = {}) {
    const fs = fsFor(row, view, opts);
    const n = sessionNumber(row, view, opts);
    return {
        lines: [bracketed(fill(STARTING, { n })), out(''), note(PROMPT_NOTE)],
        state: stateFor(fs, null, [...fs.home], []),
        action: null
    };
}

/** The prompt: `svc_print@PRN-01:~$` (`#` for root), `C:\Users\raffle>`, or the pending question. */
export function promptFor(row, state, view = null, opts = {}) {
    if (isObj(state) && state.pending === 'background') return fill(BACKGROUND_ASK, { n: sessionNumber(row, view, opts) });
    const fs = fsFor(row, view, opts);
    const path = cwdOf(fs, state);
    if (fs.system === 'windows') return `${displayPath(fs, path)}>`;
    const home = fs.home;
    const inHome = home.every((h, i) => path[i] === h);
    const where = inHome ? `~${path.length > home.length ? `/${path.slice(home.length).join('/')}` : ''}` : displayPath(fs, path);
    return `${fs.user}@${fs.host}:${where}${fs.user === 'root' ? '#' : '$'}`;
}

/** Ctrl+Z (and `background`): ask `Background session 1? [y/N]`; the answer is the next `run`. */
export function suspend(state, row, view = null, opts = {}) {
    const fs = fsFor(row, view, opts);
    return { lines: [], state: { ...stateFor(fs, state), pending: 'background' }, action: null };
}

function closeLines(fs, n) {
    const t = fs.address ? fill(CLOSED, { address: fs.address, n }) : fill('[*] Command shell session <n> closed.  Reason: User exit', { n });
    return [bracketed(t)];
}

// ---------------------------------------------------------------------------------------------
// Help
// ---------------------------------------------------------------------------------------------

/** The `help` entry for a command, `[command, description]`, or undefined. */
const helpEntry = (system, word, list = HELP[system]) => list.find(([c]) => c.split(/[ ,]/)[0] === word || c.split(', ').includes(word));

function help(fs, args, opts) {
    const list = helpList(fs, opts);
    const word = args[0];
    if (word !== undefined) {
        const w = fs.system === 'windows' ? word.toLowerCase() : word;
        if (w === 'desktop') return [fs.screenless ? HELP_OPEN : HELP_DESKTOP];
        const hit = helpEntry(fs.system, w, list);
        if (hit) return [`${hit[0]}: ${hit[1]}`];
        return [fs.system === 'windows' ? W.helpNone : fill(L.helpNone, { word: clip(word) })];
    }
    const width = Math.max(...list.map(([c]) => c.length)) + 2;
    const rows = list.map(([c, d]) => `  ${c.padEnd(width)}${fs.screenless && c === 'desktop' ? OPEN_ROW : d}`);
    return [fs.system === 'windows' ? W.helpHead : L.helpHead, ...rows, ...(fs.screenless && hasFiles(fs) ? [FILES_NOTE] : [])];
}

// ---------------------------------------------------------------------------------------------
// Versions, as the machine's own files give them
// ---------------------------------------------------------------------------------------------

/** What `uname` prints, field by field: release and version are those of /proc/version. */
function unameParts(fs) {
    const m = /^Linux version (\S+)[^#]*(#\d+.*)$/.exec(String(nodeAt(fs, ['proc', 'version'])?.lines?.[0] ?? ''));
    return {
        s: 'Linux', n: fs.host, r: m ? m[1] : KERNEL, v: m ? m[2].replace(/\s*x86_64\s*$/, '') : '#1 SMP',
        m: 'x86_64', p: 'unknown', i: 'unknown', o: 'GNU/Linux'
    };
}

const UNAME_LONG = Object.freeze({
    '--all': 'a', '--kernel-name': 's', '--nodename': 'n', '--kernel-release': 'r', '--kernel-version': 'v',
    '--machine': 'm', '--processor': 'p', '--hardware-platform': 'i', '--operating-system': 'o'
});

function uname(fs, args) {
    const bad = (text) => done([E(text), E(fill(L.tryHelp, { cmd: 'uname' }))], 1);
    const want = new Set();
    for (const a of args) {
        if (a.startsWith('--')) {
            if (!has(UNAME_LONG, a)) return bad(fill(L.unameLong, { x: clip(a) }));
            want.add(UNAME_LONG[a]);
        } else if (a.startsWith('-') && a.length > 1) {
            for (const ch of a.slice(1)) {
                if (!'asnrvmpio'.includes(ch)) return bad(fill(L.unameOpt, { x: ch }));
                want.add(ch);
            }
        } else return bad(fill(L.unameExtra, { x: clip(a) }));
    }
    const parts = unameParts(fs);
    // -a leaves out the processor and platform, which Linux reports as unknown
    if (want.has('a')) ['s', 'n', 'r', 'v', 'm', 'o'].forEach(k => want.add(k));
    if (!want.size) want.add('s');
    return done([O(['s', 'n', 'r', 'v', 'm', 'p', 'i', 'o'].filter(k => want.has(k)).map(k => parts[k]).join(' '))]);
}

// ---------------------------------------------------------------------------------------------
// `dir` with /s and /a
// ---------------------------------------------------------------------------------------------

const commas = (x) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** `dir /s [/b] [folder or pattern]`: the folder and everything below it. */
function dirTree(c, target, bare) {
    const { fs } = c;
    let start = resolvePath(fs, c.cwd, target);
    let pattern = null;
    if (!start.node?.dir) {
        const t = target.replace(/\//g, '\\');
        const cut = t.lastIndexOf('\\');
        pattern = t.slice(cut + 1);
        start = resolvePath(fs, c.cwd, cut < 0 ? '.' : t.slice(0, cut + 1));
        if (!start.node?.dir) return done([E(W.noPath)], 1);
    }
    const wild = pattern === '*.*' ? '*' : pattern;
    const matches = (name) => wild === null || globMatch(wild, name, true);
    const top = TOOLS.windows.dir(c, ['\\']).items.map(i => String(i.text ?? ''));
    const free = /(\S+) bytes free/.exec(top.join('\n'))?.[1] ?? '0';
    const items = bare ? [] : [O(top[0]), O(top[1]), O('')];
    const total = { files: 0, bytes: 0, dirs: 0 };
    let found = 0;
    const line = (name, node) => O(`${fileTimes(c.opts, node.age)?.windows || ''.padEnd(17)}    ${node.dir ? '<DIR>'.padEnd(14) : commas(bytesOf(node)).padStart(14)} ${name}`);
    const walk = (path) => {
        const node = nodeAt(fs, path);
        if (!node?.dir || (node.deny === 'admin' && !fs.admin) || node.deny === 'locked' || items.length > MAX_FLOW) return;
        const kids = [...node.children].sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
        const dots = path.length ? [{ name: '.', node }, { name: '..', node }] : [];
        const here = [...dots, ...kids.map(k => ({ name: k.name, node: k }))].filter(x => matches(x.name) && !(bare && /^\.\.?$/.test(x.name)));
        found += here.length;
        if (here.length && bare) {
            here.forEach(x => items.push(O(`${displayPath(fs, path).replace(/\\$/, '')}\\${x.name}`)));
        } else if (here.length) {
            const files = here.filter(x => !x.node.dir);
            const bytes = files.reduce((s, x) => s + bytesOf(x.node), 0);
            total.files += files.length;
            total.bytes += bytes;
            total.dirs += here.length - files.length;
            items.push(O(fill(W.dirOf, { path: displayPath(fs, path) })), O(''), ...here.map(x => line(x.name, x.node)));
            items.push(O(`${String(files.length).padStart(16)} File(s) ${commas(bytes).padStart(14)} bytes`), O(''));
        }
        kids.filter(k => k.dir).forEach(k => walk([...path, k.name]));
    };
    walk(start.path);
    if (!found) return done([...items, E(W.fileNotFound)], 1);
    if (!bare) {
        items.push(O(W.dirTotal), O(`${String(total.files).padStart(16)} File(s) ${commas(total.bytes).padStart(14)} bytes`),
            O(`${String(total.dirs).padStart(16)} Dir(s) ${free.padStart(15)} bytes free`));
        if (start.path.length === fs.home.length && start.path.every((p, i) => p === fs.home[i])) items.push({ k: 'desk' });
    }
    return done(items);
}

function dirWin(c, args) {
    const switches = args.filter(a => a.startsWith('/')).flatMap(a => a.split('/').filter(Boolean)).map(s => s.toLowerCase());
    const paths = args.filter(a => !a.startsWith('/'));
    const bare = switches.includes('b');
    const r = switches.includes('s') ? dirTree(c, paths[0] ?? '.', bare) : TOOLS.windows.dir(c, [...(bare ? ['/b'] : []), ...paths]);
    // Plain /a changes nothing here (nothing is hidden); an attribute list gets a note
    return switches.some(s => /^a./.test(s)) ? { ...r, items: [...r.items, N(DIR_ATTRS)] } : r;
}

/** Forms of the change-making commands that only read, so the note must not say they change anything. */
function readsOnly(system, cmd, args) {
    const low = args.map(a => a.toLowerCase());
    if (system === 'windows') {
        if (cmd === 'sc') return ['query', 'queryex', 'qc'].includes(low[0]);
        if (cmd === 'reg') return low[0] === 'query';
        if (cmd === 'netsh') return low.includes('show') && !low.some(a => ['set', 'add', 'delete', 'reset', 'dump'].includes(a));
        if (cmd === 'wmic') return low.some(a => a === 'get' || a === 'list') && !low.some(a => ['call', 'create', 'delete', 'set'].includes(a));
        return false;
    }
    if (cmd === 'systemctl') {
        const verb = args.find(a => !a.startsWith('-'));
        return verb === undefined || ['status', 'list-units', 'list-unit-files', 'list-timers', 'is-active', 'is-enabled', 'show', 'cat'].includes(verb);
    }
    if (cmd === 'mount') return args.every(a => a === '-l');
    return cmd === 'service' && (args[0] === '--status-all' || args[1] === 'status');
}

// ---------------------------------------------------------------------------------------------
// One command: the shell's own, then the tools, then the honest notes
// ---------------------------------------------------------------------------------------------

const O = (text) => ({ k: 'o', text: String(text) });
const E = (text) => ({ k: 'e', text: String(text) });
const N = (text) => ({ k: 'n', text: String(text) });
const done = (items, status = 0, extra = {}) => ({ items, status, ...extra });
const MAX_TOKEN = 200;

/** cmd's `^`: outside double quotes it is dropped and the character after it is kept as it is. */
/** The same text without its redirections; quoted and caret-escaped characters stay. */
const unredirect = (s) => s.replace(/("[^"]*"?|\^[\s\S]?)|(?:(?<=\s)[012])?(?:>>?&?|<)\s*(?:"[^"]*"?|[^\s"<>|&]+)/g, (m, keep) => keep ?? '');
const uncaret = (s) => s.replace(/"[^"]*"?|\^([\s\S]?)/g, (m, ch) => (m[0] === '"' ? m : ch));

function histLines(history, args, base) {
    const from = args[0];
    if (from !== undefined && !/^\d+$/.test(from)) return done([E(fill(L.histNum, { x: clip(from) }))], 1);
    const shown = from === undefined ? history : history.slice(-Number(from));
    const first = base + history.length - shown.length + 1;
    return done(shown.map((l, i) => O(`${String(first + i).padStart(5)}  ${l}`)));
}

/** True when a stage's standard output goes to a file. */
const hidesOutput = (stage) => (stage?.redirects || []).some(x => x.op !== 'dup' && x.op !== '<' && x.fd !== 2);

/** A Linux command: `{ items, status, action?, cwd?, history? }`. `alone` is false inside a pipe (no cd or exit there). */
function linuxCommand(ctx, cmd, args, input, stage, alone) {
    const { fs, cwd } = ctx;
    const c = { fs, facts: ctx.facts, cwd, opts: ctx.opts, links: ctx.links, neighbours: ctx.neighbours };
    const seen = lookCommand(fs, cmd, args, (p) => resolvePath(fs, cwd, p), alone && !hidesOutput(stage));
    if (seen) return done(seen.lines.map(O), seen.code);
    if (args.includes('--help') && helpEntry('linux', cmd)) return done(help(fs, [cmd]).map(O));
    if (CONSOLE_WORDS.includes(cmd)) return done([N(fill(IN_SESSION, { n: ctx.n() }))], 127);
    switch (cmd) {
    case 'whoami': return done([O(fs.user)]);
    case 'hostname': return args.length ? hostnameTool(c, args) : done([O(fs.host)]);
    case 'pwd': return done([O(displayPath(fs, cwd))]);
    case 'uname': return uname(fs, args);
    case 'cd': {
        if (args.length > 1) return done([E(L.cdArgs)], 1);
        const back = args[0] === '-';
        if (back && !ctx.oldpwd) return done([E(L.cdOld)], 1);
        const target = back ? ctx.oldpwd : args[0] ?? '~';
        const hit = resolvePath(fs, cwd, target === '' ? '.' : target === '~' ? displayPath(fs, fs.home) : target);
        if (hit.error === 'notdir' || (hit.node && !hit.node.dir)) return done([E(fill(L.cdNotDir, { path: clip(target) }))], 1);
        if (hit.error === 'denied') return done([E(fill(L.cdDenied, { path: clip(target) }))], 1);
        if (!hit.node) return done([E(fill(L.cdMissing, { path: clip(target) }))], 1);
        if (!canRead(c, hit.node) && hit.node.deny) return done([E(fill(L.cdDenied, { path: clip(target) }))], 1);
        return done(back ? [O(displayPath(fs, hit.path))] : [], 0, alone ? { cwd: hit.path } : {});
    }
    case 'echo': {
        let words = args;
        while (words.length && /^-[neE]+$/.test(words[0])) words = words.slice(1);
        return done([O(words.join(' '))]);
    }
    case 'true': case ':': return done([]);
    case 'false': return done([], 1);
    case 'help': return done(help(fs, args, ctx.opts).map(O), args[0] === undefined || args[0] === 'desktop' || helpEntry(fs.system, args[0], helpList(fs, ctx.opts)) ? 0 : 1);
    case 'history': {
        if (args[0] === '-c') return done([], 0, alone ? { history: [] } : {});
        return histLines(ctx.history, args, ctx.base);
    }
    case 'clear': return done([], 0, alone ? { action: 'clear' } : {});
    case 'desktop': return desktopCommand(fs, alone);
    case 'background': return done([], 0, alone ? { action: 'background' } : {});
    case 'exit': case 'logout': return done([], 0, alone ? { action: 'exit' } : {});
    default: break;
    }
    if (has(TOOLS.linux, cmd)) return TOOLS.linux[cmd](c, args, input, stage, ctx.vars);
    if (readsOnly('linux', cmd, args)) return done([N(fill(READS_ONLY, { cmd }))]);
    if (CHANGES.linux.includes(cmd)) return done([N(fill(NOTES.changes, { cmd }))], 1);
    const items = [ABSENT.linux.includes(cmd) ? N(fill(NOT_HERE, { cmd })) : E(fill(L.notFound, { cmd: clip(cmd) }))];
    if (WINDOWS_WORDS.includes(cmd)) items.push(N(ON_LINUX));
    return done(items, 127);
}

/**
 * `desktop`. On a screenless machine the list is got first (the request `ls` uses): with nothing on it, one line
 * and nothing opens.
 */
function desktopCommand(fs, alone) {
    if (!alone) return done([]);
    const t = fs.screenless ? fs.desk : null;
    if (t && t.list === null && !t.settled) {
        t.needs.push({ kind: 'desktop', id: '' });
        return done([]);
    }
    if (t && t.list?.length === 0) return done([N(NO_DESKTOP)]);
    return done([], 0, { action: 'desktop' });
}

/** A Windows command, as linuxCommand. `cmd` is already lower case without `.exe`. */
function windowsCommand(ctx, cmd, first, args, input, stage, alone) {
    const { fs, cwd } = ctx;
    const c = { fs, facts: ctx.facts, cwd, opts: ctx.opts, links: ctx.links, neighbours: ctx.neighbours };
    const seen = lookCommand(fs, cmd, args, (p) => resolvePath(fs, cwd, p), alone && !hidesOutput(stage));
    if (seen) return done(seen.lines.map(O), seen.code);
    if (/^[a-z]:$/.test(cmd) && !args.length) return done(cmd === 'c:' ? [] : [E(W.noDrive)], cmd === 'c:' ? 0 : 1);
    if (CONSOLE_WORDS.includes(cmd)) return done([N(fill(IN_SESSION, { n: ctx.n() }))], 9009);
    switch (cmd) {
    case 'dir': return dirWin(c, args);
    case 'hostname': return done([O(fs.host.toUpperCase())]);
    case 'cd': case 'chdir': {
        const rest = args.filter(a => !/^\/d$/i.test(a)).join(' ');
        if (!rest) return done([O(displayPath(fs, cwd))]);
        const hit = resolvePath(fs, cwd, rest);
        if (hit.error === 'drive') return done([E(W.noDrive)], 1);
        if (hit.node && !hit.node.dir) return done([E(W.badDir)], 1);
        if (hit.error === 'denied') return done([E(W.denied)], 1);
        if (!hit.node) return done([E(W.noPath)], 1);
        if (!canRead(c, hit.node)) return done([E(W.denied)], 1);
        return done([], 0, alone ? { cwd: hit.path } : {});
    }
    case 'echo': {
        const typed = String(stage?.raw ?? '').replace(/^\s*echo/i, '');
        const rest = stage?.redirects?.length ? unredirect(typed).trimEnd() : typed;
        if (/^\./.test(rest)) return done([O(uncaret(rest.slice(1).trimEnd()))]);
        // One separator after the word is dropped: `echo;hi` prints `hi`
        const said = rest.replace(/^[\s;,=]/, '');
        return done([O(said.trim() === '' ? W.echoOn : uncaret(said))]);
    }
    case 'help': return done(help(fs, args, ctx.opts).map(O));
    case 'doskey': return done(args.some(a => /^\/history$/i.test(a)) ? ctx.history.map(O) : []);
    case 'cls': return done([], 0, alone ? { action: 'clear' } : {});
    case 'desktop': return desktopCommand(fs, alone);
    case 'background': return done([], 0, alone ? { action: 'background' } : {});
    case 'exit': return done([], 0, alone ? { action: 'exit' } : {});
    default: break;
    }
    if (has(TOOLS.windows, cmd)) return TOOLS.windows[cmd](c, args, input, stage, ctx.vars);
    if (readsOnly('windows', cmd, args)) return done([N(fill(READS_ONLY, { cmd }))]);
    if (CHANGES.windows.includes(cmd)) return done([N(fill(NOTES.changes, { cmd }))], 1);
    const items = ABSENT.windows.includes(cmd) ? [N(fill(NOT_HERE, { cmd }))]
        : [E(fill(W.notFound, { cmd: clip(first) })), E(W.notFound2)];
    if (LINUX_WORDS.includes(cmd)) items.push(N(ON_WINDOWS));
    return done(items, 9009);
}

// ---------------------------------------------------------------------------------------------
// Redirects: only the ones that change no file
// ---------------------------------------------------------------------------------------------

const isNull = (fs, t) => (fs.system === 'windows' ? /^nul$/i.test(t) : t === '/dev/null');

/**
 * `{ drop: Set, merge, input, refused: items, saved }` for a stage's redirects. Output sent to a file goes
 * nowhere (`saved` adds the note); the command still runs, so its errors and exit status are its own.
 */
function redirectsOf(ctx, redirects) {
    const { fs } = ctx;
    const r = { drop: new Set(), merge: null, input: null, refused: null, saved: false };
    const c = { fs, facts: ctx.facts, cwd: ctx.cwd, opts: ctx.opts, links: ctx.links, neighbours: ctx.neighbours };
    for (const x of redirects) {
        const target = String(x.target ?? '');
        if (x.op === 'dup') {
            if (x.fd === 2 && target === '1') r.merge = 'e>o';
            else if (x.fd === 1 && target === '2') r.merge = 'o>e';
            continue;
        }
        if (x.op === '<') {
            const hit = resolvePath(fs, ctx.cwd, target);
            const shown = clip(target);
            if (fs.system === 'windows') {
                if (hit.error === 'denied') { r.refused = [E(W.denied)]; return r; }
                if (!hit.node || hit.node.dir) { r.refused = [E(W.noFile)]; return r; }
                if (!canRead(c, hit.node)) { r.refused = [E(W.denied)]; return r; }
            } else {
                if (hit.error === 'denied') { r.refused = [E(fill(L.redirect, { path: shown }))]; return r; }
                if (!hit.node) { r.refused = [E(fill(L.inMissing, { path: shown }))]; return r; }
                if (hit.node.dir) { r.refused = [E(fill(L.inDir, { path: shown }))]; return r; }
                if (!canRead(c, hit.node)) { r.refused = [E(fill(L.redirect, { path: shown }))]; return r; }
                if (hit.node.deny === 'shadow') { r.refused = [{ k: 'shadow' }]; return r; }
            }
            sawFile(fs, hit.node, hit.path);
            // `bytes`: for `wc -c < file`, the size `ls -l` shows
            r.input = Object.assign(hit.node.lines.slice(0, MAX_FLOW), { bytes: bytesOf(hit.node) });
            deskOpened(fs, hit.node);
            continue;
        }
        if (x.fd === 'both') { r.drop.add('o'); r.drop.add('e'); } else r.drop.add(x.fd === 2 ? 'e' : 'o');
        if (!isNull(fs, target)) r.saved = true;
    }
    return r;
}

// ---------------------------------------------------------------------------------------------
// Running a line
// ---------------------------------------------------------------------------------------------

const result = (lines, state, action = null) => ({ lines, state, action });

/** The words of a stage, globs expanded against the folder the stage runs in. */
function wordsOf(ctx, stage) {
    if (ctx.fs.system === 'windows') return stage.words.map(w => w.text);
    const words = [];
    for (const w of stage.words) {
        words.push(...expandGlob(ctx.fs, ctx.cwd, w));
        if (words.length > MAX_FLOW) break;
    }
    return words;
}

/** The command word and arguments of a Windows stage: `cd..`, `cd\`, `dir/b` and `echo.` split as cmd reads them. */
function windowsWords(words) {
    let [first = '', ...rest] = words;
    // cmd also ends the command word at `;`, `,` and `=`: `dir;` and `whoami;` run
    const cut = /^([^;,=]+)[;,=]+(.*)$/.exec(first);
    if (cut) {
        first = cut[1];
        if (cut[2]) rest = [cut[2], ...rest];
    }
    const m = /^(cd|chdir|dir|echo)([.\\/].*)$/i.exec(first);
    if (m) return { first: m[1], args: [m[2], ...rest] };
    return { first, args: rest };
}

/** True when a screen line shows one of `marks` (an address, or a device name) as a whole word. */
function shows(lines, marks) {
    const words = (Array.isArray(marks) ? marks : []).filter(m => typeof m === 'string' && m);
    if (!words.length) return false;
    const texts = lines.map(l => (Array.isArray(l) ? l.map(s => s?.text ?? '').join('') : ''));
    return words.some(w => texts.some(t => {
        for (let i = t.indexOf(w); i !== -1; i = t.indexOf(w, i + 1)) {
            const before = t[i - 1];
            const after = t[i + w.length];
            if (!/[\w.]/.test(before ?? '') && !/[\w]/.test(after ?? '') && !(after === '.' && /\d/.test(t[i + w.length + 1] ?? ''))) return true;
        }
        return false;
    }));
}

/** Span lines from a stage's items for the screen. */
function show(ctx, item, last) {
    switch (item.k) {
    case 'o': case 'e': return [out(clip2(item.text))];
    case 'n': return [note(item.text)];
    case 'shadow': return [note(SHADOW_NOTE)];
    case 'desk':
        if (!last) return [];
        if (ctx.fs.screenless) return hasFiles(ctx.fs) ? [note(FILES_NOTE)] : [];
        return [note(ctx.fs.desk ? DESK_NOTE : DESKTOP_NOTE)];
    default: return [];
    }
}
/** A line from the tree or typed text, cut so no one line can flood the screen. */
const clip2 = (t) => String(t).slice(0, 4000);

/** One pipeline: stages in order, standard output passed on. `{ lines, status, effect }`. */
function runPipeline(ctx, pipeline) {
    const lines = [];
    let input = null;
    let status = 0;
    let effect = {};
    const many = pipeline.stages.length > 1;
    let over = false;
    // the second-card note: held to the end, then shown once if a line on the screen shows a card
    const held = [];
    const shown = [];
    pipeline.stages.forEach((typed, i) => {
        if (over) return;
        // bash expands a command's variables when it runs, not when the line is read; cmd does it on reading
        const stage = ctx.fs.system === 'windows' ? typed : readLine(typed.raw, 'linux', ctx.vars).list?.[0]?.stages?.[0] ?? typed;
        const last = i === pipeline.stages.length - 1;
        const red = redirectsOf(ctx, stage.redirects);
        if (red.refused) {
            red.refused.forEach(it => lines.push(...show(ctx, it, last)));
            status = 1;
            input = last ? null : [];
            return;
        }
        const words = wordsOf(ctx, stage);
        const stdin = red.input ?? input;
        let r;
        if (!words.length) {
            r = done([]);
        } else if (ctx.fs.system === 'windows') {
            const { first, args } = windowsWords(words);
            const cmd = String(first).toLowerCase().replace(/\.exe$/, '');
            r = windowsCommand(ctx, cmd, first, args, stdin, { ...stage, last }, !many);
        } else {
            r = linuxCommand(ctx, words[0], words.slice(1), stdin, { ...stage, last }, !many);
        }
        let items = Array.isArray(r?.items) ? r.items : [];
        if (red.merge === 'e>o') items = items.map(it => (it.k === 'e' ? { ...it, k: 'o' } : it));
        if (red.merge === 'o>e') items = items.map(it => (it.k === 'o' ? { ...it, k: 'e' } : it));
        items = items.filter(it => !red.drop.has(it.k));
        if (red.saved) items = [...items.filter(it => it.k !== 'desk'), N(NOTES.redirect)];
        status = Number.isInteger(r?.status) ? r.status : 0;
        if (!many) effect = { cwd: r.cwd, action: r.action, history: r.history };
        const passed = [];
        for (const it of items) {
            if (it.k === 'pivot') { held.push(it); continue; }
            if (!last && it.k === 'o') { if (passed.length < MAX_FLOW) passed.push(String(it.text)); continue; }
            // standard error is never piped: a file sent there with 1>&2 reaches the screen as it is
            if (it.k === 'o' || (it.k === 'e' && red.merge === 'o>e')) shown.push(it);
            lines.push(...show(ctx, it, last));
            if (lines.length > MAX_LINES) break;
        }
        input = last ? null : passed;
        // The note about the shadow file is the whole answer: nothing further down the pipe counts the gap
        if (!last && !passed.length && items.some(it => it.k === 'shadow')) over = true;
    });
    const note1 = held.find(it => shows(lines, it.marks));
    if (note1) lines.push(note(note1.text));
    creditReads(ctx.fs, shown);
    return { lines, status, effect };
}

function runText(fs, text, state, row, view, opts, long = false) {
    const cwd = cwdOf(fs, state);
    const history = historyOf(state);
    if (text.trim()) history.push(text);
    let base = baseOf(state);
    while (history.length > MAX_HISTORY) { history.shift(); base++; }
    const win = fs.system === 'windows';
    const carry = carryOf(state);
    let { status, oldpwd } = carry;
    const keep = (path = cwd, hist = history, from = base) => stateFor(fs, null, path, hist, from, { status, oldpwd });
    if (!text.trim()) return result([], keep());
    const facts = factsOf(fs);
    const read = readLine(text, fs.system, win ? windowsVars(fs, cwd, status) : linuxVars(fs, cwd, status));
    if (long && (read.error || read.note)) { status = 1; return result([note(fill(LONG_STOP, { n: MAX_INPUT }))], keep()); }
    if (read.error) { status = win ? 1 : 2; return result(read.error.map(out), keep()); }
    if (read.note) return result([note(fill(NOTES[read.note] ?? NOTES.chain, { n: read.note === 'stages' ? MAX_STAGES : MAX_COMMANDS }))], keep());
    const ctx = {
        fs, facts, cwd, opts, history, base, vars: null, oldpwd, n: () => sessionNumber(row, view, opts),
        links: () => linkCards(row, view, opts?.addressRecord ?? null),
        neighbours: () => arpNeighbours(row, view, opts?.addressRecord ?? null, linkCards(row, view, opts?.addressRecord ?? null))
    };
    let lines = [];
    let action = null;
    let hist = history;
    let capped = false;
    for (const pipeline of read.list) {
        if (pipeline.op === '&&' && status !== 0) continue;
        if (pipeline.op === '||' && status === 0) continue;
        if (win) ctx.vars = windowsVars(fs, ctx.cwd, status);
        else {
            const env = envNow(fs, facts.env, ctx.cwd, oldpwd);
            ctx.facts = { ...facts, env };
            ctx.vars = linuxVars(fs, ctx.cwd, status, env);
        }
        const r = runPipeline(ctx, pipeline);
        lines.push(...r.lines);
        status = r.status;
        if (r.effect.cwd) {
            if (!win) ctx.oldpwd = oldpwd = displayPath(fs, ctx.cwd);
            ctx.cwd = r.effect.cwd;
        }
        if (r.effect.history) { hist = r.effect.history; ctx.history = hist; ctx.base = 0; }
        if (lines.length > MAX_LINES) { capped = true; break; }
        const a = r.effect.action;
        // What clear wiped never stayed on the screen: no read before it counts
        if (a === 'clear') { lines = []; action = 'clear'; fs.desk?.reads.clear(); wipeLook(fs); continue; }
        if (a === 'desktop') { lines.push(bracketed(DESKTOP_OPENING)); action = 'desktop'; break; }
        if (a === 'background') {
            return { lines, state: { ...keep(ctx.cwd, hist, ctx.base), pending: 'background' }, action: action === 'clear' ? 'clear' : null };
        }
        if (a === 'exit') { lines.push(...closeLines(fs, ctx.n())); action = 'exit'; break; }
    }
    if (capped || lines.length > MAX_LINES) lines = [...lines.slice(0, MAX_LINES), note(fill(NOTES.cap, { n: MAX_LINES }))];
    if (long) lines.push(note(fill(LONG_CUT, { n: MAX_INPUT })));
    return result(lines, keep(ctx.cwd, hist, ctx.base), action);
}

/**
 * Run one typed line: `{ lines, state, action }`. A pending background question takes the line as its
 * answer: `y` gives action 'background', `n` or nothing returns to the prompt, anything else asks again.
 */
export function run(line, state, row, view = null, opts = {}) {
    const fs = fsFor(row, view, opts);
    const text = cleanInput(line);
    if (isObj(state) && state.pending === 'background') {
        const yes = /^\s*y(es)?\s*$/i.test(text);
        // A command typed at the question would be lost without a word: ask again
        if (!yes && !/^\s*(no?)?\s*$/i.test(text)) {
            return result([note(ANSWER_YN)], { ...stateFor(fs, state), pending: 'background' });
        }
        return result([], stateFor(fs, state), yes ? 'background' : null);
    }
    const long = String(line ?? '').length > MAX_INPUT;
    const r = runText(fs, text, state, row, view, opts, long);
    // A settings file whose password is not here yet: does this line put it on the screen? (local-look.js STAND_INS)
    if (openedUnread(fs)) {
        const other = runText(fsFor(row, view, { ...opts, standIn: 1 }), text, state, row, view, opts, long);
        fs.look.valueShown = JSON.stringify(other.lines) !== JSON.stringify(r.lines);
    }
    return deskOutcome(fs, r, state);
}

// ---------------------------------------------------------------------------------------------
// Completion
// ---------------------------------------------------------------------------------------------

const sortNames = (list) => [...list].sort((a, b) => {
    const x = a.name.replace(/^\.+/, '').toLowerCase();
    const y = b.name.replace(/^\.+/, '').toLowerCase();
    return x < y ? -1 : x > y ? 1 : (a.name < b.name ? -1 : 1);
});

const commonPrefix = (list, fold) => list.reduce((p, s) => {
    let i = 0;
    while (i < p.length && i < s.length && (fold ? p[i].toLowerCase() === s[i].toLowerCase() : p[i] === s[i])) i++;
    return p.slice(0, i);
});

/** Where the command being typed starts: after the last unquoted `|`, `;`, `&&`, `||` (cmd: `&`). */
function segmentStart(text, win) {
    let quote = null;
    let at = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quote) { if (ch === quote) quote = null; continue; }
        if (ch === '"' || (ch === "'" && !win)) { quote = ch; continue; }
        if (ch === '\\' && !win) { i++; continue; }
        if (ch === '|' || ch === '&' || (ch === ';' && !win)) at = i + 1;
    }
    return at;
}

/**
 * Completion of the word at the end of `line`: `{ completed, matches }`, as terminal-grammar.js `complete`.
 * The first word of each command (after a pipe or chain too) completes to a command, an option word to the
 * command's options, later words to paths (a folder gets its separator, not a space). A folder the account
 * can't read offers nothing.
 */
export function complete(line, state, row, view = null, opts = {}) {
    if (!isObj(opts?.desktop) || (isObj(state) && state.pending)) return completeBase(line, state, row, view, opts);
    const fs = fsFor(row, view, opts);
    const text = cleanInput(line);
    const r = deskComplete(fs, text, state, opts) ?? completeBase(line, state, row, view, opts, fs);
    return fs.desk?.needs.length ? { completed: text, matches: [], action: 'request', request: requestOf(fs.desk.needs[0]) } : r;
}

function completeBase(line, state, row, view, opts, given = null) {
    const text = cleanInput(line);
    const none = { completed: text, matches: [] };
    if (isObj(state) && state.pending) return none;
    const fs = given || fsFor(row, view, opts);
    const win = fs.system === 'windows';
    const fold = win;
    const starts = (s, p) => (fold ? s.toLowerCase().startsWith(p.toLowerCase()) : s.startsWith(p));
    const at = Math.max(text.lastIndexOf(' '), text.lastIndexOf('\t'), segmentStart(text, win) - 1);
    const token = text.slice(at + 1);
    const before = text.slice(0, at + 1);
    if (token.length > MAX_TOKEN) return none;
    const segment = before.slice(segmentStart(before, win));
    const offer = (names, tail = ' ') => {
        const matches = names.filter(x => starts(x, token));
        if (!matches.length) return none;
        const prefix = matches.length === 1 ? `${matches[0]}${tail}` : commonPrefix(matches, fold);
        return { completed: `${before}${prefix.length >= token.length ? prefix : token}`, matches };
    };
    if (!segment.trim()) {
        const extra = [...(fs.look && win ? ['icacls', 'sc'] : []), ...(opts?.desktop?.records ? ['records'] : [])];
        return offer(extra.length ? [...new Set([...COMMANDS[fs.system], ...extra])].sort() : [...COMMANDS[fs.system]]);
    }
    const cmd = segment.trim().split(/\s+/)[0];
    const key = win ? cmd.toLowerCase().replace(/\.exe$/, '') : cmd;
    if (fs.look && win && key === 'sc' && segment.trim() === cmd) return offer(['qc']);
    const known = has(OPTIONS[fs.system], key) ? OPTIONS[fs.system][key] : null;
    const options = fs.look && !win && key === 'find' ? [...new Set([...(known || []), '-perm', '-writable'])] : known;
    if (options && (token.startsWith('-') || (win && token.startsWith('/')))) {
        const got = offer([...options], options.some(o => o.endsWith(':')) && token.endsWith(':') ? '' : ' ');
        if (got.matches.length || !win) return got;
    }
    const sep = win ? '\\' : '/';
    const norm = win ? token.replace(/\//g, '\\') : token;
    const cut = norm.lastIndexOf(sep);
    const dirPart = cut >= 0 ? norm.slice(0, cut + 1) : '';
    const base = cut >= 0 ? norm.slice(cut + 1) : norm;
    const cwd = cwdOf(fs, state);
    const home = displayPath(fs, fs.home);
    const look = !win && dirPart.startsWith('~/') ? `${home}/${dirPart.slice(2)}` : dirPart;
    const hit = resolvePath(fs, cwd, look || '.');
    if (!hit.node?.dir) return none;
    if (!canRead({ fs, facts: factsOf(fs), cwd, opts }, hit.node)) return none;
    const kids = sortNames(hit.node.children).filter(c => starts(c.name, base) && (base.startsWith('.') || !c.name.startsWith('.') || win));
    if (!kids.length) return none;
    const matches = kids.map(c => `${c.name}${c.dir ? sep : ''}`);
    let prefix;
    if (kids.length === 1) prefix = kids[0].dir ? `${kids[0].name}${sep}` : `${kids[0].name} `;
    else prefix = commonPrefix(kids.map(c => c.name), fold);
    if (prefix.length < base.length) prefix = base;
    return { completed: `${before}${dirPart}${prefix}`, matches };
}

/**
 * Whether `arp -a` here has more to print than the player's own machine: a second card, or another machine the map
 * already shows with an address on this one's network (pivot.js arpNeighbours reads nothing the map hides).
 */
export function hasNeighbours(row, view, opts = {}) {
    try {
        const record = opts?.addressRecord ?? null;
        const cards = linkCards(row, view, record);
        if (cards.length) return true;
        const player = typeof record?.player === 'string' ? record.player : null;
        return arpNeighbours(row, view, record, cards).some(x => x.address !== player);
    } catch (e) {
        return false;
    }
}

/** The commands a system knows (for a caller's own lists). */
export function commandsFor(row) {
    return COMMANDS[fsFor(row, null).system];
}

// ---------------------------------------------------------------------------------------------
// The desktop (stage 2a): asking the caller for folders, reporting what was read, completing its names
// ---------------------------------------------------------------------------------------------

/** What the caller must get: `{ kind: 'desktop' }` or `{ kind: 'folder', id }`. */
const requestOf = (need) => (need.kind === 'folder' ? { kind: 'folder', id: need.id } : { kind: 'desktop' });

/** A desktop text file a redirect read (`grep x < notes.txt`). */
function deskOpened(fs, node) {
    if (fs.desk && node?.desk?.read === true) fs.desk.opened.add(node);
}

/**
 * After one pipeline: the desktop files whose text reached the screen. A line a tool tagged with its file counts;
 * so does a shown line that is exactly a line of a desktop file this pipeline opened (what reached the screen
 * through a pipe or `sort`). A blank line proves nothing. `ls` and `find` print names only, so never count.
 */
function creditReads(fs, shown) {
    const t = fs.desk;
    if (!t) return;
    for (const it of shown) if (typeof it.src === 'string') t.reads.add(it.src);
    const plain = new Set(shown.filter(it => typeof it.src !== 'string').map(it => String(it.text)).filter(x => x.trim() !== ''));
    if (plain.size) {
        for (const node of t.opened) if (!t.reads.has(node.desk.key) && node.lines.some(l => plain.has(l))) t.reads.add(node.desk.key);
    }
    t.opened.clear();
}

/**
 * A run's result once the desktop is counted in. A folder looked into and not fetched: nothing is shown and the
 * state passed in comes back as it was, with action 'request' (the caller fetches, then runs the same line again).
 * Else `reads` lists the desktop files whose text was shown, and a line that met a folder past the limit
 * ends with a note. No desktop: the result as it was.
 */
function deskOutcome(fs, r, state) {
    // A mistake's own line is on the screen: the look goes first, and the line is run again once it has been sent
    const look = judgeLook(fs, r.lines);
    if (look?.post.length) return { lines: [], state, action: 'request', request: { kind: 'look', via: look.post } };
    if (look && (look.fine.length || look.quiet.length || look.seen.length)) r = { ...r, look: { seen: look.seen, fine: look.fine, quiet: look.quiet } };
    const t = fs.desk;
    if (!t) return r;
    if (t.needs.length) return { lines: [], state, action: 'request', request: requestOf(t.needs[0]) };
    const lines = t.missed ? [...r.lines, note(fill(fs.screenless ? FILES_MISSED : DESK_MISSED, { n: MAX_FETCHES }))] : r.lines;
    return t.reads.size ? { ...r, lines, reads: [...t.reads] } : { ...r, lines };
}

/** Whether a path is the desktop folder or inside it. */
const inDesk = (fs, path) => path.length > fs.home.length && fs.home.every((h, i) => path[i] === h)
    && (fs.system === 'windows' ? path[fs.home.length].toLowerCase() === deskDirName(fs).toLowerCase() : path[fs.home.length] === deskDirName(fs));

/** Characters bash completion puts a backslash before. */
const BASH_SPECIAL = /[\s!"#$&'()*;<>?[\]\\`{|}]/g;

/**
 * The word being typed, read as the shell reads it: `{ start, value, quote }`. `value` has its escapes and quotes
 * taken out; `quote` is the quote still open at the end (bash `'` or `"`, cmd `"`), else ''.
 */
function typedWord(text, win) {
    let start = 0;
    let value = '';
    let quote = '';
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quote) {
            if (ch === quote) quote = '';
            else if (!win && quote === '"' && ch === '\\' && i + 1 < text.length) value += text[++i];
            else value += ch;
            continue;
        }
        if (ch === '"' || (ch === "'" && !win)) { quote = ch; continue; }
        if (ch === '\\' && !win && i + 1 < text.length) { value += text[++i]; continue; }
        if (/\s/.test(ch) || ch === '|' || ch === '&' || (ch === ';' && !win)) { start = i + 1; value = ''; continue; }
        value += ch;
    }
    return { start, value, quote };
}

/**
 * Tab on a path inside the desktop folder, or on a word with a quote or an escape in it: bash escapes what a shell
 * would split (`My\ notes.txt`), cmd puts the path in quotes. Null when the word is not one of these (the usual
 * completion runs).
 */
function deskComplete(fs, text, state, opts) {
    const win = fs.system === 'windows';
    const word = typedWord(text, win);
    const before = text.slice(0, word.start);
    const segment = before.slice(segmentStart(before, win));
    if (!segment.trim() || (!word.quote && /^-/.test(word.value)) || word.value.length > MAX_TOKEN) return null;
    const sep = win ? '\\' : '/';
    const norm = win ? word.value.replace(/\//g, '\\') : word.value;
    const cut = norm.lastIndexOf(sep);
    const dirPart = cut >= 0 ? norm.slice(0, cut + 1) : '';
    const base = cut >= 0 ? norm.slice(cut + 1) : norm;
    const cwd = cwdOf(fs, state);
    const look = !win && dirPart.startsWith('~/') ? `${displayPath(fs, fs.home)}/${dirPart.slice(2)}` : dirPart;
    const hit = resolvePath(fs, cwd, look || '.');
    const typedOdd = word.quote !== '' || text.slice(word.start) !== word.value;
    if (!hit.node?.dir || (!inDesk(fs, hit.path) && !typedOdd)) return null;
    const none = { completed: text, matches: [] };
    if (!canRead({ fs, facts: factsOf(fs), cwd, opts }, hit.node)) return none;
    const starts = (s, p) => (win ? s.toLowerCase().startsWith(p.toLowerCase()) : s.startsWith(p));
    const kids = sortNames(hit.node.children).filter(c => starts(c.name, base) && (base.startsWith('.') || !c.name.startsWith('.') || win));
    if (!kids.length) return none;
    const matches = kids.map(c => `${c.name}${c.dir ? sep : ''}`);
    const one = kids.length === 1 ? kids[0] : null;
    let name = one ? one.name : commonPrefix(kids.map(c => c.name), win);
    if (name.length < base.length) name = base;
    const path = `${dirPart}${name}${one?.dir ? sep : ''}`;
    let shown;
    if (win) {
        const quoted = word.quote === '"' || /[\s&()^=;,]/.test(path);
        shown = quoted ? `"${path}${one && !one.dir ? '" ' : ''}` : `${path}${one && !one.dir ? ' ' : ''}`;
    } else if (word.quote === "'") {
        shown = `'${path.replace(/'/g, "'\\''")}${one && !one.dir ? "' " : ''}`;
    } else if (word.quote === '"') {
        shown = `"${path.replace(/["\\$`]/g, '\\$&')}${one && !one.dir ? '" ' : ''}`;
    } else {
        const escaped = path.startsWith('~/') ? `~/${path.slice(2).replace(BASH_SPECIAL, '\\$&')}` : path.replace(BASH_SPECIAL, '\\$&');
        shown = `${escaped}${one && !one.dir ? ' ' : ''}`;
    }
    return { completed: `${before}${shown}`, matches };
}
