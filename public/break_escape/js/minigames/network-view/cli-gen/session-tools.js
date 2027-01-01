/**
 * SESSION TOOLS (hack1 stage 1, S1B)
 * ==================================
 * The standard tools of a session shell, over the file tree and the `facts` of session-fs.js: a small
 * command-line reader (quotes, escapes, variables, `~`, globs, pipes, `;`, `&&`, `||`, redirects), the
 * Linux text and system tools, and the Windows ones. It runs nothing and sends nothing. Pure: no DOM,
 * storage, clock or random source; times come from `opts.env.when` only.
 *
 * A tool is `(c, args, input, stage, vars) => { items, status }`. `c` is the shell's context
 * `{ fs, facts, cwd, opts }`, `input` the lines piped in (null when nothing is) and `items` what it
 * prints, in order: `{ k: 'o' }` standard output (the only kind a pipe passes on), `{ k: 'e' }` the
 * tool's error lines and `{ k: 'n' }` this console's own notes, which read differently from any
 * tool's wording. All row text stays plain text.
 */
import { deskDirName } from './session-desktop.js';
import { resolvePath, nodeAt, displayPath, hostSeed, KERNEL } from './session-fs.js';
import { ipv4 } from './host-address.js';
import * as pivot from './pivot.js';
import { sawFile, permTest, writableBy } from './local-look.js';

export const MAX_STAGES = 8;
export const MAX_LINES = 500;
export const MAX_COMMANDS = 32;
const MAX_FLOW = 5000;
const ECHO_MAX = 60;
const WIDTH = 78;
const MAX_NODES = 2000;
const MAX_STEPS = 2000000;
const MAX_GLOB = 1000;

// ---------------------------------------------------------------------------------------------
// Fixed text
// ---------------------------------------------------------------------------------------------

/** This console's own notes: bracketed, so they never read as a tool's words. */
export const NOTES = Object.freeze({
    changes: '(<cmd> changes files or reaches the network: this console leaves it out)',
    routes: "(<cmd> would change this machine's routing table: this console leaves it out)",
    redirect: "(this console doesn't change files, so output can't be saved)",
    paged: "(<cmd> isn't paged here: the whole text is shown)",
    follow: '(tail -f would keep watching for new lines; this console stops here)',
    stdin: '(<cmd> would wait for typed input here: name a file, or pipe text into it)',
    cap: '(output stopped at <n> lines)',
    stages: '(this console runs at most <n> commands in one pipe)',
    chain: '(this console runs at most <n> commands in one line)',
    subst: "(command substitution isn't part of this console)",
    jobs: "(background jobs with & aren't part of this console)",
    sudoPass: "(sudo would ask for this account's password first; this console skips that)",
    sudoRun: "(running commands as another user isn't part of this console)",
    netUser: '(this console shows only your own account)',
    deskOther: "(<path> isn't text this console shows: open it on the desktop (type desktop))",
    deskAsks: "(<path> has a question to answer before it opens: open it on the desktop (type desktop))",
    deskSearch: "(not searched, as this console doesn't show them as text: <path>. Open them on the desktop (type desktop))"
});

const E = Object.freeze({
    noFile: '<cmd>: <path>: No such file or directory',
    isDir: '<cmd>: <path>: Is a directory',
    denied: '<cmd>: <path>: Permission denied',
    notDir: '<cmd>: <path>: Not a directory',
    badOption: "<cmd>: invalid option -- '<x>'",
    badLong: "<cmd>: unrecognized option '<x>'",
    needArg: "<cmd>: option requires an argument -- '<x>'",
    tryHelp: "Try '<cmd> --help' for more information.",
    missing: '<cmd>: missing operand',
    lsMissing: "ls: cannot access '<path>': No such file or directory",
    lsNoAccess: "ls: cannot access '<path>': Permission denied",
    lsDenied: "ls: cannot open directory '<path>': Permission denied",
    findMissing: "find: '<path>': No such file or directory",
    findDenied: "find: '<path>': Permission denied",
    findPred: "find: unknown predicate `<x>'",
    findArg: "find: missing argument to `<x>'",
    findType: 'find: Unknown argument to -type: <x>',
    findNum: "find: Expected a positive decimal integer argument to <x>, but got `<y>'",
    grepUsage: 'Usage: grep [OPTION]... PATTERNS [FILE]...',
    grepRe: 'grep: <x>',
    lines: "<cmd>: invalid number of lines: '<x>'",
    cutList: 'cut: you must specify a list of bytes, characters, or fields',
    cutDelim: 'cut: the delimiter must be a single character',
    cutField: "cut: invalid field value '<x>'",
    cutOne: 'cut: fields are numbered from 1',
    sortKey: "sort: invalid number at field start: invalid count at start of '<x>'",
    fileOpen: "<path>: cannot open `<path>' (No such file or directory)",
    fileDenied: "<path>: cannot open `<path>' (Permission denied)",
    fileUsage: 'Usage: file [-bcCdEhikLlNnprsSvzZ0] [--apple] [--extension] [--mime-encoding]',
    manWhat: 'What manual page do you want?',
    manTry: "For example, try 'man man'.",
    manNone: 'No manual entry for <x>',
    lessNone: 'Missing filename ("less --help" for help)',
    moreUsage: 'more: bad usage',
    noCron: 'no crontab for <user>',
    sudoNo: 'Sorry, user <user> may not run sudo on <host>.',
    psBad: 'error: unsupported option (BSD syntax)',
    psMore: 'For more details see ps(1).',
    netstatNote1: '(Not all processes could be identified, non-owned process info',
    netstatNote2: ' will not be shown, you would have to be root to see it all.)'
});

const WE = Object.freeze({
    noPath: 'The system cannot find the path specified.',
    noFile: 'The system cannot find the file specified.',
    fileNotFound: 'File Not Found',
    denied: 'Access is denied.',
    syntax: 'The syntax of the command is incorrect.',
    findNotFound: 'File not found - <path>',
    findParam: 'FIND: Parameter format not correct',
    findstrOpen: 'FINDSTR: Cannot open <path>',
    findstrBad: 'FINDSTR: Bad command line',
    badArg: "ERROR: Invalid argument/option - '<x>'.",
    usage: 'Type "<cmd> /?" for usage.',
    netNoUser: 'The user name could not be found.',
    netHelp: 'More help is available by typing NET HELPMSG 2221.',
    netDone: 'The command completed successfully.',
    noTasks: 'INFO: There are no scheduled tasks presently available at your access level.',
    noSub: 'No subfolders exist ',
    treeHead: 'Folder PATH listing',
    treeSerial: 'Volume serial number is <serial>',
    volume: ' Volume in drive C has no label.',
    serial: ' Volume Serial Number is <serial>',
    dirOf: ' Directory of <path>',
    dirTag: '<DIR>'
});

// ---------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------

const isObj = (v) => v !== null && typeof v === 'object';
const has = (v, k) => Object.prototype.hasOwnProperty.call(v, k);
export const clip = (v) => String(v).slice(0, ECHO_MAX);
export const fill = (t, values) => t.replace(/<(\w+)>/g, (m, k) => (has(values, k) ? String(values[k]) : m));
const txt = (v) => (typeof v === 'string' ? v.slice(0, 200) : (typeof v === 'number' && Number.isFinite(v) ? String(v) : ''));
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const thousands = (x) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const o = (text) => ({ k: 'o', text: String(text) });
const e = (text) => ({ k: 'e', text: String(text) });
const n = (text) => ({ k: 'n', text: String(text) });
const R = (items, status = 0) => ({ items, status });
// Bad options end with each tool's own status: 2 for ls, sort and grep, 255 for ss, else 1
const USAGE_STATUS = Object.freeze({ ls: 2, sort: 2, grep: 2, ss: 255 });
const usageErr = (cmd, key, x) => R([e(fill(E[key], { cmd, x: clip(x) })), e(fill(E.tryHelp, { cmd }))], has(USAGE_STATUS, cmd) ? USAGE_STATUS[cmd] : 1);

/** The facts of a session, every list present (possibly empty), every entry plain data. */
export function factsOf(fs) {
    const f = isObj(fs?.facts) ? fs.facts : {};
    const list = (v) => (Array.isArray(v) ? v.slice(0, 500).filter(isObj) : []);
    const strings = (v) => (Array.isArray(v) ? v.slice(0, 500).map(txt).filter(s => s !== '') : []);
    return {
        processes: list(f.processes),
        sockets: list(f.sockets),
        mounts: list(f.mounts),
        env: (Array.isArray(f.env) ? f.env.slice(0, 500) : []).filter(p => Array.isArray(p) && txt(p[0])).map(p => [txt(p[0]), txt(p[1])]),
        logins: list(f.logins),
        groups: strings(f.groups),
        cron: strings(f.cron),
        sudo: Array.isArray(f.sudo) ? strings(f.sudo) : null,
        uptimeSeconds: Math.max(0, Math.floor(num(f.uptimeSeconds))),
        // The Windows build and update revision, one for ver, setupapi and systeminfo ('' on Linux)
        build: /^\d{5}\.\d{1,5}$/.test(txt(f.build)) ? txt(f.build) : '',
        // One memory figure (kB) for free and meminfo, and one load average for uptime, w and /proc/loadavg
        // Windows' install time, as the Panther log has it ('' on Linux or without a clock)
        installed: /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(txt(f.installed)) ? txt(f.installed) : '',
        memory: isObj(f.memory) ? Object.fromEntries(['total', 'free', 'available', 'buffers', 'cached', 'shared', 'swapTotal', 'swapFree']
            .map(k => [k, Math.max(0, Math.floor(num(f.memory[k])))])) : null,
        load: Array.isArray(f.load) && f.load.length === 3 && f.load.every(x => /^\d{1,2}\.\d\d$/.test(txt(x))) ? f.load.map(txt) : null,
        // The session itself: an sshd sign-in on a tty, or a reverse shell with none ('?')
        session: isObj(f.session) ? { signin: f.session.signin === true, tty: txt(f.session.tty) || '?', pid: Math.floor(num(f.session.pid)) } : null
    };
}

// ---------------------------------------------------------------------------------------------
// Times, from `opts.env.when` only
// ---------------------------------------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'];
const two = (v) => String(v).padStart(2, '0');

function daysFrom(y, m, d) {
    const yy = m <= 2 ? y - 1 : y;
    const era = Math.floor(yy / 400);
    const yoe = yy - era * 400;
    const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
    return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
}

function civil(days) {
    const z = days + 719468;
    const era = Math.floor(z / 146097);
    const doe = z - era * 146097;
    const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
    const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
    const mp = Math.floor((5 * doy + 2) / 153);
    const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
    const m = mp + (mp < 10 ? 3 : -9);
    return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, d];
}

/** Seconds since 1970 for `opts.env.when`, or null. */
export function clockOf(opts) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(opts?.env?.when ?? '').slice(0, 40));
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return null;
    return daysFrom(Number(m[1]), Number(m[2]), Number(m[3])) * 86400 + Number(m[4]) * 3600 + Number(m[5]) * 60 + Number(m[6] || 0);
}

function stamp(sec) {
    const days = Math.floor(sec / 86400);
    const rest = sec - days * 86400;
    const [y, mo, d] = civil(days);
    return {
        y, mo, d, h: Math.floor(rest / 3600), mi: Math.floor((rest % 3600) / 60), s: rest % 60,
        dow: DAYS[((days % 7) + 7) % 7], mon: MONTHS[mo - 1]
    };
}
const hhmm = (t) => `${two(t.h)}:${two(t.mi)}`;
const hhmmss = (t) => `${hhmm(t)}:${two(t.s)}`;
const lastStamp = (t) => `${t.dow} ${t.mon} ${String(t.d).padStart(2)} ${hhmm(t)}`;
const isoStamp = (t) => `${t.y}-${two(t.mo)}-${two(t.d)} ${hhmm(t)}`;

/** `ls -l` and `dir` dates for a node `age` seconds old: `Dec 31 22:02`, `31/12/2026  22:02`; null without a time. */
export function fileTimes(opts, age = 0) {
    const now = clockOf(opts);
    if (now === null) return null;
    const t = stamp(now - Math.max(0, Math.floor(num(age))));
    const recent = num(age) < 180 * 86400;
    return { unix: `${t.mon} ${String(t.d).padStart(2)} ${recent ? hhmm(t) : ` ${t.y}`}`, windows: `${two(t.d)}/${two(t.mo)}/${t.y}  ${hhmm(t)}` };
}

// ---------------------------------------------------------------------------------------------
// A safe pattern matcher: a Thompson machine, so no pattern can make it hang
// ---------------------------------------------------------------------------------------------

class PatternError extends Error {}
const isWord = (ch) => ch !== undefined && /[A-Za-z0-9_]/.test(ch);
const NAMED = Object.freeze({
    alpha: ch => /[A-Za-z]/.test(ch), digit: ch => /[0-9]/.test(ch), alnum: ch => /[A-Za-z0-9]/.test(ch),
    upper: ch => /[A-Z]/.test(ch), lower: ch => /[a-z]/.test(ch), space: ch => /[ \t\n\r\f\v]/.test(ch),
    blank: ch => ch === ' ' || ch === '\t', punct: ch => /[!-/:-@[-`{-~]/.test(ch), xdigit: ch => /[0-9A-Fa-f]/.test(ch),
    print: ch => ch >= ' ' && ch <= '~', graph: ch => ch > ' ' && ch <= '~', cntrl: ch => ch < ' ' || ch === '\u007f'
});

function parsePattern(src, ere) {
    let i = 0;
    let depth = 0;
    const fail = (m) => { throw new PatternError(m); };
    const altHere = () => (ere ? src[i] === '|' : src[i] === '\\' && src[i + 1] === '|');
    const closeHere = () => (ere ? src[i] === ')' : src[i] === '\\' && src[i + 1] === ')');
    const lit = (c) => ({ t: 'set', test: ch => ch === c });

    function bracket() {
        let neg = false;
        const parts = [];
        if (src[i] === '^') { neg = true; i++; }
        let first = true;
        for (;;) {
            if (i >= src.length) fail('Unmatched [, [^, [:, [., or [=');
            const c = src[i];
            if (c === ']' && !first) { i++; break; }
            first = false;
            if (c === '[' && src[i + 1] === ':') {
                const end = src.indexOf(':]', i + 2);
                if (end < 0) fail('Unmatched [, [^, [:, [., or [=');
                const name = src.slice(i + 2, end);
                if (!has(NAMED, name)) fail('Invalid character class name');
                parts.push(NAMED[name]);
                i = end + 2;
                continue;
            }
            i++;
            if (src[i] === '-' && src[i + 1] !== undefined && src[i + 1] !== ']') {
                const hi = src[i + 1];
                i += 2;
                if (hi < c) fail('Invalid range end');
                parts.push(ch => ch >= c && ch <= hi);
                continue;
            }
            parts.push(ch => ch === c);
        }
        return { t: 'set', test: ch => parts.some(p => p(ch)) !== neg };
    }

    function atom(first) {
        const c = src[i];
        if (c === '\\') {
            const d = src[i + 1];
            if (d === undefined) fail('Trailing backslash');
            i += 2;
            if (!ere && d === '(') return group();
            if (d === 'w') return { t: 'set', test: isWord };
            if (d === 'W') return { t: 'set', test: ch => !isWord(ch) };
            if (d === 's') return { t: 'set', test: NAMED.space };
            if (d === 'S') return { t: 'set', test: ch => !NAMED.space(ch) };
            if (d === '<') return { t: 'assert', k: 'ws' };
            if (d === '>') return { t: 'assert', k: 'we' };
            if (d === 'b') return { t: 'assert', k: 'wb' };
            if (d === 'B') return { t: 'assert', k: 'nb' };
            if (/[1-9]/.test(d)) fail('Invalid back reference');
            return lit(d);
        }
        if (ere && c === '(') { i++; return group(); }
        if (c === '[') { i++; return bracket(); }
        i++;
        if (c === '.') return { t: 'set', test: () => true };
        if (c === '^' && (ere || first)) return { t: 'assert', k: 'bol' };
        if (c === '$' && (ere || i >= src.length || altHere() || closeHere())) return { t: 'assert', k: 'eol' };
        return lit(c);
    }

    function group() {
        depth++;
        const inner = alt();
        depth--;
        if (i >= src.length || !closeHere()) fail('Unmatched ( or \\(');
        i += ere ? 1 : 2;
        return inner;
    }

    function postfix(node) {
        for (;;) {
            const c = src[i];
            if (c === '*') { i++; node = { t: 'rep', node, lo: 0, hi: Infinity }; continue; }
            const plus = ere ? c === '+' || c === '?' : c === '\\' && (src[i + 1] === '+' || src[i + 1] === '?');
            if (plus) {
                const p = ere ? c : src[i + 1];
                i += ere ? 1 : 2;
                node = { t: 'rep', node, lo: p === '+' ? 1 : 0, hi: p === '+' ? Infinity : 1 };
                continue;
            }
            const brace = ere ? c === '{' : c === '\\' && src[i + 1] === '{';
            if (!brace) return node;
            const start = i;
            i += ere ? 1 : 2;
            const m = /^(\d*)(,(\d*))?/.exec(src.slice(i, i + 14));
            i += m[0].length;
            const closed = ere ? src[i] === '}' : src[i] === '\\' && src[i + 1] === '}';
            const empty = m[1] === '' && m[2] === undefined;
            if (!closed || empty) {
                if (ere) { i = start; return node; }
                fail(closed ? 'Invalid content of \\{\\}' : 'Unmatched \\{');
            }
            i += ere ? 1 : 2;
            const lo = m[1] === '' ? 0 : Number(m[1]);
            const hi = m[2] === undefined ? lo : (m[3] === '' ? Infinity : Number(m[3]));
            if (hi < lo || lo > 32767 || (hi !== Infinity && hi > 32767)) fail('Invalid content of \\{\\}');
            node = { t: 'rep', node, lo, hi };
        }
    }

    function seq() {
        const items = [];
        while (i < src.length && !altHere()) {
            if (closeHere()) {
                if (depth > 0) break;
                if (ere) fail('Unmatched ) or \\)');
            }
            items.push(postfix(atom(items.length === 0)));
        }
        return { t: 'seq', items };
    }

    function alt() {
        const alts = [seq()];
        while (i < src.length && altHere()) { i += ere ? 1 : 2; alts.push(seq()); }
        return alts.length === 1 ? alts[0] : { t: 'alt', alts };
    }

    const tree = alt();
    if (i < src.length) fail('Unmatched ) or \\)');
    return tree;
}

function sizeOf(node) {
    switch (node.t) {
    case 'seq': return node.items.reduce((s, x) => s + sizeOf(x), 0);
    case 'alt': return node.alts.reduce((s, x) => s + sizeOf(x) + 1, 0);
    case 'rep': {
        const k = node.hi === Infinity ? node.lo + 1 : node.hi;
        return sizeOf(node.node) * Math.max(k, 1) + k + 1;
    }
    default: return 1;
    }
}

function build(node, next, prog, fold) {
    switch (node.t) {
    case 'seq': {
        let cur = next;
        for (let k = node.items.length - 1; k >= 0; k--) cur = build(node.items[k], cur, prog, fold);
        return cur;
    }
    case 'alt': {
        const starts = node.alts.map(a => build(a, next, prog, fold));
        let cur = starts[starts.length - 1];
        for (let k = starts.length - 2; k >= 0; k--) { prog.push({ t: 'split', a: starts[k], b: cur }); cur = prog.length - 1; }
        return cur;
    }
    case 'rep': {
        let cur = next;
        if (node.hi === Infinity) {
            prog.push({ t: 'split', a: -1, b: next });
            const s = prog.length - 1;
            prog[s].a = build(node.node, s, prog, fold);
            cur = s;
        } else {
            for (let k = 0; k < node.hi - node.lo; k++) {
                const body = build(node.node, cur, prog, fold);
                prog.push({ t: 'split', a: body, b: next });
                cur = prog.length - 1;
            }
        }
        for (let k = 0; k < node.lo; k++) cur = build(node.node, cur, prog, fold);
        return cur;
    }
    case 'assert': prog.push({ t: 'assert', k: node.k, next }); return prog.length - 1;
    default: {
        const test = fold ? (ch) => node.test(ch) || node.test(ch.toLowerCase()) || node.test(ch.toUpperCase()) : node.test;
        prog.push({ t: 'char', test, next });
        return prog.length - 1;
    }
    }
}

function holds(k, line, pos) {
    const before = pos > 0 && isWord(line[pos - 1]);
    const after = isWord(line[pos]);
    if (k === 'bol') return pos === 0;
    if (k === 'eol') return pos === line.length;
    if (k === 'ws') return after && !before;
    if (k === 'we') return before && !after;
    if (k === 'wb') return before !== after;
    return before === after;
}

function runMachine(prog, start, line, budget) {
    const mark = new Int32Array(prog.length).fill(-1);
    let targets = [];
    for (let pos = 0; pos <= line.length; pos++) {
        const list = [];
        const add = (s) => {
            const stack = [s];
            while (stack.length) {
                const x = stack.pop();
                if (mark[x] === pos) continue;
                mark[x] = pos;
                if (++budget.steps > MAX_STEPS) throw new PatternError('memory exhausted');
                const st = prog[x];
                if (st.t === 'split') stack.push(st.b, st.a);
                else if (st.t === 'assert') { if (holds(st.k, line, pos)) stack.push(st.next); } else list.push(x);
            }
        };
        for (const t of targets) add(t);
        add(start);
        if (list.includes(0)) return true;
        targets = [];
        if (pos < line.length) for (const x of list) if (prog[x].t === 'char' && prog[x].test(line[pos])) targets.push(prog[x].next);
    }
    return false;
}

/**
 * A matcher for grep-style patterns: `{ test(line) }`, or `{ error }` with GNU grep's message. `ere` for
 * -E, `fold` for -i, `fixed` for -F. Work is bounded: a pattern that would take too long throws a
 * PatternError('memory exhausted') out of test(), which grep reports as grep does.
 */
export function compileMatcher(patterns, { ere = false, fold = false, fixed = false } = {}) {
    const list = (Array.isArray(patterns) ? patterns : [patterns]).map(p => String(p).slice(0, 1000));
    if (fixed) {
        const wanted = list.map(p => (fold ? p.toLowerCase() : p));
        return { test: (line) => { const l = fold ? line.toLowerCase() : line; return wanted.some(w => l.includes(w)); } };
    }
    const machines = [];
    try {
        for (const p of list) {
            const tree = parsePattern(p, ere);
            if (sizeOf(tree) > MAX_NODES) throw new PatternError('Regular expression too big');
            const prog = [{ t: 'match' }];
            machines.push({ prog, start: build(tree, 0, prog, fold) });
        }
    } catch (err) {
        if (err instanceof PatternError) return { error: err.message };
        throw err;
    }
    const budget = { steps: 0 };
    return {
        test(line) {
            const l = String(line).slice(0, 4000);
            return machines.some(m => runMachine(m.prog, m.start, l, budget));
        }
    };
}
const isPatternError = (err) => err instanceof PatternError;

// ---------------------------------------------------------------------------------------------
// Globs: * ? [..], matched by a loop that can't blow up
// ---------------------------------------------------------------------------------------------

function globTokens(pat) {
    const toks = [];
    for (let i = 0; i < pat.length; i++) {
        const c = pat[i];
        if (c === '\\' && i + 1 < pat.length) { toks.push({ c: pat[++i] }); continue; }
        if (c === '*') { if (!toks.length || !toks[toks.length - 1].star) toks.push({ star: true }); continue; }
        if (c === '?') { toks.push({ any: true }); continue; }
        if (c === '[') {
            const end = pat.indexOf(']', i + 2);
            if (end > 0) {
                let body = pat.slice(i + 1, end);
                let neg = false;
                if (body[0] === '!' || body[0] === '^') { neg = true; body = body.slice(1); }
                const tests = [];
                for (let k = 0; k < body.length; k++) {
                    if (body[k + 1] === '-' && k + 2 < body.length) {
                        const lo = body[k];
                        const hi = body[k + 2];
                        tests.push(ch => ch >= lo && ch <= hi);
                        k += 2;
                    } else {
                        const x = body[k];
                        tests.push(ch => ch === x);
                    }
                }
                toks.push({ set: ch => tests.some(t => t(ch)) !== neg });
                i = end;
                continue;
            }
        }
        toks.push({ c });
    }
    return toks;
}

/** Does `name` match the glob `pat` (shell or find style)? `fold` ignores case. */
export function globMatch(pat, name, fold = false) {
    const toks = globTokens(fold ? String(pat).toLowerCase() : String(pat));
    const s = fold ? String(name).toLowerCase() : String(name);
    const one = (t, ch) => (t.any ? true : t.set ? t.set(ch) : t.c === ch);
    let p = 0;
    let i = 0;
    let starP = -1;
    let starI = 0;
    while (i < s.length) {
        if (p < toks.length && !toks[p].star && one(toks[p], s[i])) { p++; i++; } else if (p < toks.length && toks[p].star) { starP = p++; starI = i; } else if (starP >= 0) { p = starP + 1; i = ++starI; } else return false;
    }
    while (p < toks.length && toks[p].star) p++;
    return p === toks.length;
}

const hasGlob = (pat) => /(^|[^\\])[*?[]/.test(pat);

/** A word's glob expanded against the tree: sorted matches, or the word itself when none match (as bash does). */
export function expandGlob(fs, cwd, word) {
    if (!word.glob || !hasGlob(word.pat)) return [word.text];
    const abs = word.pat.startsWith('/');
    const segs = word.pat.split('/').filter(s => s !== '');
    let found = [{ path: abs ? [] : [...cwd], shown: abs ? '/' : '' }];
    const who = { fs, facts: factsOf(fs) };
    for (const seg of segs) {
        const next = [];
        for (const f of found) {
            const node = nodeAt(fs, f.path);
            if (!node?.dir) continue;
            const join = (name) => (f.shown === '' ? name : f.shown.endsWith('/') ? `${f.shown}${name}` : `${f.shown}/${name}`);
            if (seg === '.' || seg === '..') { next.push({ path: seg === '..' ? f.path.slice(0, -1) : f.path, shown: join(seg) }); continue; }
            if (!hasGlob(seg)) {
                const name = seg.replace(/\\(.)/g, '$1');
                const child = node.children.find(c => c.name === name);
                if (child && canEnter(who, node)) next.push({ path: [...f.path, child.name], shown: join(child.name) });
                continue;
            }
            // As bash: a folder the account can't list matches nothing, and the word stays as typed
            if (!canRead(who, node) || !canEnter(who, node)) continue;
            const dots = seg.startsWith('.') || seg.startsWith('\\.');
            for (const c of node.children) {
                if (c.name.startsWith('.') && !dots) continue;
                if (globMatch(seg, c.name)) next.push({ path: [...f.path, c.name], shown: join(c.name) });
                if (next.length > MAX_GLOB) break;
            }
        }
        found = next;
        if (!found.length) break;
    }
    const out = found.map(f => f.shown).filter(Boolean).sort();
    return out.length ? out : [word.text];
}

// ---------------------------------------------------------------------------------------------
// The command-line reader
// ---------------------------------------------------------------------------------------------

const SYNTAX = "bash: syntax error near unexpected token `<x>'";
const EOF_QUOTE = "bash: unexpected EOF while looking for matching `<x>'";
const EOF_END = 'bash: syntax error: unexpected end of file';
const CMD_UNEXPECTED = '<x> was unexpected at this time.';

function expandVar(text, i, vars) {
    // Sticky, so a name of any length is read whole
    const re = /\$(?:\{(\w+)\}|(\w+)|(\?))/y;
    re.lastIndex = i;
    const m = re.exec(text);
    if (!m) return null;
    const name = m[1] || m[2] || m[3];
    return { value: has(vars, name) ? String(vars[name]) : '', len: m[0].length };
}

const word0 = () => ({ text: '', pat: '', glob: false, quoted: false });
const escGlob = (s) => s.replace(/[\\*?[]/g, '\\$&');

/**
 * Read one typed line: `{ list: [{ op, stages: [{ words, redirects, raw }] }] }`, or `{ error: [lines] }`
 * (the shell's own syntax error) or `{ note: key }` (something this console leaves out). `op` is null,
 * '&&' or '||': how the pipeline joins the one before. A word is `{ text, pat, glob }`, `pat` its glob
 * form with quoted wildcards escaped. A redirect is `{ fd, op, target }`.
 */
export function readLine(text, system, vars = {}) {
    return system === 'windows' ? readCmd(String(text), vars) : readBash(String(text), vars);
}

function readBash(text, vars) {
    const list = [];
    let stages = [];
    let words = [];
    let redirects = [];
    let cur = null;
    let pending = null;
    let op = null;
    let open = null;
    let segStart = 0;
    const push = (s, p) => { cur = cur || word0(); cur.text += s; cur.pat += p ?? escGlob(s); };
    const endWord = () => {
        if (!cur) return;
        if (pending) { redirects.push({ ...pending, target: cur.text }); pending = null; } else words.push(cur);
        cur = null;
    };
    const syntax = (x) => ({ error: [fill(SYNTAX, { x })] });
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === ' ' || c === '\t') { endWord(); continue; }
        if (c === '`' || (c === '$' && text[i + 1] === '(')) return { note: 'subst' };
        if (c === '|' || c === ';' || (c === '&' && text[i + 1] !== '>')) {
            let tok = c;
            if (c === ';' && text[i + 1] === ';') return syntax(';;');
            if (c !== ';' && text[i + 1] === c) tok = c + c;
            if (tok === '&') return { note: 'jobs' };
            endWord();
            if (pending) return syntax(tok);
            if (!words.length && !redirects.length) return syntax(tok);
            stages.push({ words, redirects, raw: text.slice(segStart, i) });
            words = [];
            redirects = [];
            i += tok.length - 1;
            segStart = i + 1;
            if (stages.length > MAX_STAGES) return { note: 'stages' };
            if (tok === '|') { open = '|'; continue; }
            list.push({ op, stages });
            stages = [];
            op = tok === ';' ? null : tok;
            open = tok === ';' ? null : tok;
            continue;
        }
        if (c === '>' || c === '<' || c === '&') {
            let fd = c === '<' ? 0 : 1;
            if (c === '&') { fd = 'both'; i++; } else if (cur && !cur.quoted && /^[0-9]$/.test(cur.text)) { fd = Number(cur.text); cur = null; } else endWord();
            let rop = text[i];
            if (rop === '>' && text[i + 1] === '>') { rop = '>>'; i++; }
            if (pending) return syntax(rop);
            if (text[i + 1] === '&' && rop !== '<') {
                i += 2;
                if (!/^[0-9-]/.test(text[i] ?? '')) return syntax('newline');
                redirects.push({ fd, op: 'dup', target: text[i] });
                continue;
            }
            pending = { fd, op: rop };
            continue;
        }
        open = null;
        if (c === '\\') { if (i + 1 < text.length) { push(text[++i]); cur.quoted = true; } continue; }
        if (c === "'") {
            const end = text.indexOf("'", i + 1);
            if (end < 0) return { error: [fill(EOF_QUOTE, { x: "'" }), EOF_END] };
            push(text.slice(i + 1, end));
            cur.quoted = true;
            i = end;
            continue;
        }
        if (c === '"') {
            cur = cur || word0();
            cur.quoted = true;
            let j = i + 1;
            for (; j < text.length && text[j] !== '"'; j++) {
                if (text[j] === '\\' && '$"\\`'.includes(text[j + 1] ?? 'x')) { push(text[++j]); continue; }
                if (text[j] === '`' || (text[j] === '$' && text[j + 1] === '(')) return { note: 'subst' };
                const x = text[j] === '$' ? expandVar(text, j, vars) : null;
                if (x) { push(x.value); j += x.len - 1; } else push(text[j]);
            }
            if (j >= text.length) return { error: [fill(EOF_QUOTE, { x: '"' }), EOF_END] };
            i = j;
            continue;
        }
        if (c === '$') {
            const x = expandVar(text, i, vars);
            if (x) { push(x.value); i += x.len - 1; continue; }
        }
        if (c === '~' && !cur && (i + 1 === text.length || /[/\s;|&<>]/.test(text[i + 1]))) { push(String(vars.HOME ?? '~')); continue; }
        if (c === '~' && !cur && text.startsWith('root', i + 1) && (i + 5 >= text.length || /[/\s;|&<>]/.test(text[i + 5]))) {
            push('/root');
            i += 4;
            continue;
        }
        if (c === '*' || c === '?' || c === '[') { push(c, c); cur.glob = true; continue; }
        push(c);
    }
    endWord();
    if (pending) return syntax('newline');
    if (words.length || redirects.length) stages.push({ words, redirects, raw: text.slice(segStart) });
    else if (open) return { error: [EOF_END] };
    if (stages.length > MAX_STAGES) return { note: 'stages' };
    if (stages.length) list.push({ op, stages });
    if (list.reduce((s, p) => s + p.stages.length, 0) > MAX_COMMANDS) return { note: 'chain' };
    return { list };
}

function readCmd(text, vars) {
    const expanded = text.replace(/%(\w+)%/g, (m, name) => {
        const key = Object.keys(vars).find(k => k.toLowerCase() === name.toLowerCase());
        return key ? String(vars[key]) : m;
    });
    const list = [];
    let stages = [];
    let words = [];
    let redirects = [];
    let cur = null;
    let pending = null;
    let op = null;
    let open = null;
    let quoted = false;
    let segStart = 0;
    const push = (s) => { cur = cur || word0(); cur.text += s; cur.pat += s; };
    const endWord = () => {
        if (!cur) return;
        if (pending) { redirects.push({ ...pending, target: cur.text }); pending = null; } else words.push(cur);
        cur = null;
    };
    const unexpected = (x) => ({ error: [fill(CMD_UNEXPECTED, { x })] });
    for (let i = 0; i < expanded.length; i++) {
        const c = expanded[i];
        if (c === '"') { quoted = !quoted; cur = cur || word0(); cur.quoted = true; continue; }
        if (quoted) { push(c); continue; }
        if (c === '^') { if (i + 1 < expanded.length) push(expanded[++i]); continue; }
        if (c === ' ' || c === '\t') { endWord(); continue; }
        if (c === '|' || c === '&') {
            const tok = expanded[i + 1] === c ? c + c : c;
            endWord();
            if (pending || (!words.length && !redirects.length)) return unexpected(tok);
            stages.push({ words, redirects, raw: expanded.slice(segStart, i) });
            words = [];
            redirects = [];
            i += tok.length - 1;
            segStart = i + 1;
            if (stages.length > MAX_STAGES) return { note: 'stages' };
            if (tok === '|') { open = '|'; continue; }
            list.push({ op, stages });
            stages = [];
            op = tok === '&' ? null : tok;
            open = tok === '&' ? null : tok;
            continue;
        }
        if (c === '>' || c === '<') {
            let fd = c === '<' ? 0 : 1;
            if (cur && !cur.quoted && /^[0-9]$/.test(cur.text)) { fd = Number(cur.text); cur = null; } else endWord();
            let rop = c;
            if (c === '>' && expanded[i + 1] === '>') { rop = '>>'; i++; }
            if (pending) return unexpected(rop);
            if (expanded[i + 1] === '&' && /[0-9]/.test(expanded[i + 2] ?? '')) { redirects.push({ fd, op: 'dup', target: expanded[i + 2] }); i += 2; continue; }
            pending = { fd, op: rop };
            continue;
        }
        open = null;
        push(c);
    }
    endWord();
    if (pending) return { error: [WE.syntax] };
    if (words.length || redirects.length) stages.push({ words, redirects, raw: expanded.slice(segStart) });
    else if (open) return { error: [WE.syntax] };
    if (stages.length > MAX_STAGES) return { note: 'stages' };
    if (stages.length) list.push({ op, stages });
    if (list.reduce((s, p) => s + p.stages.length, 0) > MAX_COMMANDS) return { note: 'chain' };
    return { list };
}

// ---------------------------------------------------------------------------------------------
// Files: reading with the account's rights
// ---------------------------------------------------------------------------------------------

function allowed(c, node, bit) {
    if (!node) return false;
    if (c.fs.system === 'windows' || c.fs.user === 'root') return true;
    const m = String(node.mode || '');
    const at = node.owner === c.fs.user ? 1 : [c.fs.user, ...c.facts.groups].includes(node.group) ? 4 : 7;
    const ch = m[at + bit];
    return bit === 0 ? ch === 'r' : (ch === 'x' || ch === 's' || ch === 't');
}
const privileged = (c) => c.fs.user === 'root' || c.fs.admin === true;
/** Shadow and admin-only nodes need root or an admin session; else the mode bits decide. */
export const canRead = (c, node) => {
    if (!node) return false;
    // A desktop folder with a lock opens for no one here, root included: the desktop itself has no bypass
    if (node.deny === 'locked') return false;
    if (node.deny === 'shadow' || node.deny === 'admin') return privileged(c);
    return allowed(c, node, 0);
};
const canEnter = (c, node) => (node?.deny === 'locked' ? false : node?.deny === 'admin' ? privileged(c) : allowed(c, node, 2));
/** A Windows folder or file the account can't open: admin-only without admin rights, or a desktop folder with a lock. */
const shut = (c, node) => node?.deny === 'locked' || (node?.deny === 'admin' && !privileged(c));

// Desktop files (session-desktop.js): a text file read is remembered on the run's tracker, and the lines printed
// from one carry its key in `src`, so the shell can tell the caller which files were read. Other desktop items
// (pictures, apps, files for taking) have no lines here: the reading tools say to open them on the desktop.
const deskKey = (node) => (node?.desk?.read === true ? node.desk.key : null);
const isOther = (node) => node?.desk?.other === true;
function opened(c, node) {
    if (deskKey(node) !== null && c.fs.desk) c.fs.desk.opened.add(node);
}
/** An output item, tagged with the desktop file it came from when it came from one. */
const from = (item, node) => {
    const key = deskKey(node);
    return key === null ? item : { ...item, src: key };
};
// A file whose interactionWarning is unanswered says so: the desktop asks it first, and nothing of it is shown here
// Desktop-only files a search passed over: named once per search, never whether the words are in them
const skippedNote = (names) => n(fill(NOTES.deskSearch, { path: names.map(x => clip(x)).join(', ') }));
const otherNote = (path, node) => n(fill(node?.desk?.asks === true ? NOTES.deskAsks : NOTES.deskOther, { path: clip(path) }));

/** A file for a Linux tool: `{ lines, node }` or `{ err }` with the real message. */
function openFile(c, cmd, arg) {
    const hit = resolvePath(c.fs, c.cwd, arg);
    const path = clip(arg);
    if (hit.error === 'notdir') return { err: fill(E.notDir, { cmd, path }) };
    if (hit.error === 'denied') return { err: fill(E.denied, { cmd, path }) };
    if (!hit.node) return { err: fill(E.noFile, { cmd, path }) };
    if (hit.node.dir) return { err: fill(E.isDir, { cmd, path }), dir: true };
    // `shadow`: the account may read it, but its lines aren't simulated; every tool answers with one note
    if (hit.node.deny === 'shadow' && privileged(c)) return { shadow: true };
    if (!canRead(c, hit.node)) return { err: fill(E.denied, { cmd, path }) };
    if (isOther(hit.node)) return { lines: [], node: hit.node, other: true };
    opened(c, hit.node);
    sawFile(c.fs, hit.node, hit.path);
    return { lines: hit.node.lines, node: hit.node };
}

/** The inputs of a text tool: each named file (or `-`), else what was piped in; null when there is nothing. */
function sources(c, cmd, files, input) {
    if (!files.length) return input ? [{ name: '(standard input)', lines: input, stdin: true }] : null;
    return files.map(f => (f === '-' ? { name: '(standard input)', lines: input || [], stdin: true } : { name: f, ...openFile(c, cmd, f) }));
}
const SHADOW = Object.freeze({ k: 'shadow' });
const waitNote = (cmd) => R([n(fill(NOTES.stdin, { cmd }))]);

/**
 * Short options, GNU style (anywhere among the words, grouped, `--` ends them). `flags` take no value,
 * `valued` take one; `longs` maps a long name to a key. `{ o, rest }` or `{ error }` (a result).
 */
function getopts(cmd, args, flags, valued = '', longs = {}) {
    const opt = { list: [] };
    const rest = [];
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === '--') { rest.push(...args.slice(i + 1)); break; }
        if (a.startsWith('--')) {
            const [name, val] = a.slice(2).split(/=(.*)/s);
            if (!has(longs, name)) return { error: usageErr(cmd, 'badLong', a) };
            opt[longs[name]] = val ?? true;
            continue;
        }
        if (a.startsWith('-') && a.length > 1) {
            for (let k = 1; k < a.length; k++) {
                const ch = a[k];
                if (valued.includes(ch)) {
                    const v = k + 1 < a.length ? a.slice(k + 1) : args[++i];
                    if (v === undefined) return { error: usageErr(cmd, 'needArg', ch) };
                    opt[ch] = v;
                    opt.list.push([ch, v]);
                    break;
                }
                if (!flags.includes(ch)) return { error: usageErr(cmd, 'badOption', ch) };
                opt[ch] = true;
            }
            continue;
        }
        rest.push(a);
    }
    return { o: opt, rest };
}

// ---------------------------------------------------------------------------------------------
// Linux: listing and reading
// ---------------------------------------------------------------------------------------------

const sortNames = (list) => [...list].sort((a, b) => {
    const x = a.name.replace(/^\.+/, '').toLowerCase();
    const y = b.name.replace(/^\.+/, '').toLowerCase();
    return x < y ? -1 : x > y ? 1 : (a.name < b.name ? -1 : 1);
});
export const bytesOf = (node) => node.bytes ?? (node.dir ? 4096 : node.lines.reduce((s, l) => s + l.length + 1, 0));
// A desktop folder counts as 2: its list may not be fetched, and `ls -l ~` must not ask for it
const linksOf = (node) => (node.dir ? (node.lazy ? 2 : 2 + node.children.filter(c => c.dir).length) : 1);

/** Size with a unit as ls -h, df -h and free -h print it: rounded up, one decimal under ten. */
function human(bytes, suffix = '') {
    if (bytes < 1024) return `${bytes}${suffix ? 'B' : ''}`;
    const units = ['K', 'M', 'G', 'T', 'P'];
    let v = bytes / 1024;
    let u = 0;
    while (v >= 1024 && u < units.length - 1) { v /= 1024; u++; }
    const r = Math.ceil(v * 10) / 10;
    const shown = r < 10 ? r.toFixed(1) : String(Math.ceil(v));
    return `${shown}${units[u]}${suffix}`;
}

function columns(names) {
    const lines = [];
    let cur = '';
    for (const name of names) {
        if (cur && cur.length + 2 + name.length > WIDTH) { lines.push(o(cur)); cur = ''; }
        cur = cur ? `${cur}  ${name}` : name;
    }
    if (cur) lines.push(o(cur));
    return lines;
}

/** A name as GNU ls writes it to a terminal: quoted when a shell would need it. */
export function lsQuote(name) {
    if (!/[\s!"#$&'()*;<>?[\]\\`{|}]|^~/.test(name)) return name;
    if (name.includes("'") && !/["$`\\!]/.test(name)) return `"${name}"`;
    return `'${name.replace(/'/g, "'\\''")}'`;
}

/**
 * Entries with the names ls shows. Only desktop names are quoted (the invented tree's names never need it), and
 * only on a terminal; once one is, the rest get a space in front so the columns line up, as GNU ls does.
 */
function lsShown(entries, tty) {
    if (!tty) return entries;
    const shown = entries.map(x => (x.node?.desk ? lsQuote(x.name) : x.name));
    if (!shown.some((t, i) => t !== entries[i].name)) return entries;
    return entries.map((x, i) => ({ ...x, name: shown[i] !== x.name ? shown[i] : ` ${x.name}` }));
}

function longLines(c, entries, h) {
    const size = (node) => (h ? human(bytesOf(node)) : String(bytesOf(node)));
    const wl = Math.max(...entries.map(x => String(linksOf(x.node)).length));
    const wo = Math.max(...entries.map(x => x.node.owner.length));
    const wg = Math.max(...entries.map(x => x.node.group.length));
    const ws = Math.max(...entries.map(x => size(x.node).length));
    return entries.map(x => {
        const date = fileTimes(c.opts, x.node.age)?.unix;
        return o([
            x.node.mode, String(linksOf(x.node)).padStart(wl), x.node.owner.padEnd(wo), x.node.group.padEnd(wg),
            size(x.node).padStart(ws), ...(date ? [date] : []), x.name
        ].join(' '));
    });
}

function lsFolder(c, path, flags) {
    const node = nodeAt(c.fs, path);
    let entries = sortNames(node.children).filter(x => flags.a || flags.A || !x.name.startsWith('.')).map(x => ({ name: x.name, node: x }));
    if (flags.t) entries.sort((a, b) => num(a.node.age) - num(b.node.age));
    if (flags.a) entries = [{ name: '.', node }, { name: '..', node: nodeAt(c.fs, path.slice(0, -1)) || node }, ...entries];
    if (flags.r) entries.reverse();
    entries = lsShown(entries, flags.tty);
    if (!flags.l) return flags.one ? entries.map(x => o(x.name)) : columns(entries.map(x => x.name));
    const total = entries.reduce((s, x) => s + Math.ceil(bytesOf(x.node) / 4096) * 4, 0);
    const lines = [o(`total ${flags.h ? human(total * 1024) : total}`)];
    if (entries.length) lines.push(...longLines(c, entries, flags.h));
    return lines;
}

const LS_LONG = Object.freeze({ '--all': 'a', '--recursive': 'R', '--human-readable': 'h', '--reverse': 'r', '--directory': 'd' });

/** Whether a stage's standard output is not the screen: a pipe, or sent to a file. */
const offScreen = (st) => st?.last === false || (st?.redirects ?? []).some(x => (x.op === '>' || x.op === '>>') && x.fd !== 2);

function ls(c, args, st) {
    const flags = {};
    const paths = [];
    for (const a of args) {
        if (a.startsWith('--')) {
            if (!has(LS_LONG, a)) return usageErr('ls', 'badLong', a);
            flags[LS_LONG[a]] = true;
        } else if (a.startsWith('-') && a.length > 1) {
            for (const ch of a.slice(1)) {
                if ('laAhRtrd'.includes(ch)) flags[ch] = true;
                else if (ch === '1') flags.one = true;
                else if (!'FGS'.includes(ch)) return usageErr('ls', 'badOption', ch);
            }
        } else paths.push(a);
    }
    // GNU ls prints one name per line when its output is not a terminal
    if (offScreen(st)) flags.one = true;
    else flags.tty = true;
    const targets = paths.length ? paths : ['.'];
    const items = [];
    const files = [];
    const folders = [];
    let status = 0;
    for (const t of targets) {
        const hit = resolvePath(c.fs, c.cwd, t);
        if (!hit.node) { items.push(e(fill(hit.error === 'denied' ? E.lsNoAccess : E.lsMissing, { path: clip(t) }))); status = 2; continue; }
        if (hit.node.dir && !flags.d) folders.push({ t, path: hit.path });
        else files.push({ name: t, node: hit.node });
    }
    if (files.length) {
        const list = lsShown(sortNames(files), flags.tty);
        items.push(...(flags.l ? longLines(c, list, flags.h) : flags.one ? list.map(f => o(f.name)) : columns(list.map(f => f.name))));
    }
    const walk = (shown, path, header) => {
        const node = nodeAt(c.fs, path);
        if (header) { if (items.length) items.push(o('')); items.push(o(`${clip(shown)}:`)); }
        if (!canRead(c, node)) { items.push(e(fill(E.lsDenied, { path: clip(shown) }))); status = 2; return; }
        items.push(...lsFolder(c, path, flags));
        if (flags.R) {
            for (const kid of sortNames(node.children).filter(x => x.dir && (flags.a || flags.A || !x.name.startsWith('.')))) {
                walk(shown.endsWith('/') ? `${shown}${kid.name}` : `${shown}/${kid.name}`, [...path, kid.name], true);
                if (items.length > MAX_FLOW) return;
            }
        }
    };
    folders.forEach(f => walk(f.t, f.path, targets.length > 1 || flags.R));
    const home = c.fs.home;
    if (folders.some(f => f.path.length === home.length && f.path.every((p, i) => p === home[i]))) items.push({ k: 'desk' });
    return R(items, status);
}

function cat(c, args, input, cmd = 'cat') {
    const got = getopts(cmd, args, 'nAEsvTbu', '', { number: 'n', 'show-all': 'A' });
    if (got.error) return got.error;
    const src = sources(c, cmd, got.rest, input);
    if (!src) return waitNote(cmd);
    const items = [];
    let status = 0;
    let k = 0;
    for (const s of src) {
        if (s.shadow) { items.push(SHADOW); status = 1; continue; }
        if (s.err) { items.push(e(s.err)); status = 1; continue; }
        if (s.other) { items.push(otherNote(s.name, s.node)); continue; }
        for (const l of s.lines) items.push(from(o(got.o.n ? `${String(++k).padStart(6)}  ${l}` : l), s.node));
    }
    return R(items, status);
}

function headTail(c, args, input, cmd) {
    // `-5` means `-n5`, but not where it is the value of the option before (`head -n -1`)
    const pre = args.map((a, k) => (/^-\d+$/.test(a) && !/^(-[fqvF]*[nc]|--lines)$/.test(args[k - 1] ?? '') ? `-n${a.slice(1)}` : a));
    const got = getopts(cmd, pre, 'fqvF', 'nc', { lines: 'n', follow: 'f' });
    if (got.error) return got.error;
    const chars = got.o.c !== undefined;
    const spec = chars ? got.o.c : (got.o.n ?? '10');
    const m = /^([+-]?)(\d+)$/.exec(String(spec));
    if (!m) return R([e(fill(E.lines, { cmd, x: clip(spec) }))], 1);
    const count = Number(m[2]);
    const sign = m[1];
    const src = sources(c, cmd, got.rest, input);
    if (!src) return waitNote(cmd);
    const items = [];
    let status = 0;
    const many = src.length > 1 && !got.o.q;
    src.forEach((s, k) => {
        if (s.shadow) { items.push(SHADOW); status = 1; return; }
        if (s.err) { items.push(e(s.dir ? `${cmd}: error reading '${clip(s.name)}': Is a directory` : s.err)); status = 1; return; }
        if (s.other) { items.push(otherNote(s.name, s.node)); return; }
        if (many) { if (k) items.push(o('')); items.push(o(`==> ${clip(s.name)} <==`)); }
        let lines = s.lines;
        if (chars) { cutChars(items, s, cmd, sign, count); return; }
        if (cmd === 'head') lines = m[1] === '-' ? lines.slice(0, Math.max(0, lines.length - count)) : lines.slice(0, count);
        else lines = m[1] === '+' ? lines.slice(Math.max(0, count - 1)) : (count ? lines.slice(-count) : []);
        lines.forEach(l => items.push(from(o(l), s.node)));
    });
    if (cmd === 'tail' && got.o.f) items.push(n(NOTES.follow));
    return R(items, status);
}

function wc(c, args, input) {
    const got = getopts('wc', args, 'lwcm', '', { lines: 'l', words: 'w', bytes: 'c', chars: 'm' });
    if (got.error) return got.error;
    const src = sources(c, 'wc', got.rest, input);
    if (!src) return waitNote('wc');
    const pick = ['l', 'w', 'c', 'm'].filter(k => got.o[k]);
    const cols = pick.length ? pick : ['l', 'w', 'c'];
    const counts = [];
    const items = [];
    let status = 0;
    for (const s of src) {
        if (s.shadow) { items.push(SHADOW); status = 1; continue; }
        if (s.err) {
            counts.push({ err: s.dir ? `wc: ${clip(s.name)}: Is a directory` : s.err, name: s.name, v: { l: 0, w: 0, c: 0, m: 0 }, dir: s.dir });
            status = 1;
            continue;
        }
        const body = s.lines.map(l => `${l}\n`).join('');
        counts.push({ name: s.stdin ? '' : s.name, v: { l: s.lines.length, w: body.split(/\s+/).filter(Boolean).length,
            // Bytes of a file (named, or redirected in): the size `ls -l` shows
            c: s.node ? bytesOf(s.node) : s.lines.bytes ?? body.length, m: body.length } });
    }
    if (counts.length > 1) {
        const t = { l: 0, w: 0, c: 0, m: 0 };
        counts.forEach(x => ['l', 'w', 'c', 'm'].forEach(k => { t[k] += x.v[k]; }));
        counts.push({ name: 'total', v: t });
    }
    const width = !counts.length || (cols.length === 1 && src.length === 1) ? 1 : src.some(s => s.stdin) ? 7 : Math.max(1, String(counts[counts.length - 1].v.c).length);
    for (const x of counts) {
        if (x.err) { items.push(e(x.err)); if (!x.dir) continue; }
        items.push(o(`${cols.map(k => String(x.v[k]).padStart(width)).join(' ')}${x.name ? ` ${clip(x.name)}` : ''}`));
    }
    return R(items, status);
}

const fieldsOf = (line, sep) => (sep ? line.split(sep) : line.trim().split(/[ \t]+/));

function sortTool(c, args, input) {
    const got = getopts('sort', args, 'nrufbhVsd', 'kt', { numeric: 'n', reverse: 'r', unique: 'u', 'ignore-case': 'f' });
    if (got.error) return got.error;
    if (got.o.t !== undefined && got.o.t.length !== 1) return R([e(`sort: multi-character tab '${clip(got.o.t)}'`)], 2);
    let key = null;
    if (got.o.k !== undefined) {
        const m = /^(\d+)(?:\.\d+)?[a-z]*(?:,(\d+)(?:\.\d+)?[a-z]*)?$/.exec(got.o.k);
        if (!m || Number(m[1]) < 1) return R([e(fill(E.sortKey, { x: clip(got.o.k) }))], 2);
        key = { from: Number(m[1]), to: m[2] ? Number(m[2]) : null };
    }
    const src = sources(c, 'sort', got.rest, input);
    if (!src) return waitNote('sort');
    const all = [];
    for (const s of src) {
        if (s.shadow) return R([SHADOW], 2);
        if (s.err) return R([e(s.dir ? `sort: read failed: ${clip(s.name)}: Is a directory` : `sort: cannot read: ${s.err.replace(/^sort: /, '')}`)], 2);
        all.push(...s.lines);
    }
    const keyOf = (l) => {
        if (!key) return l;
        const f = fieldsOf(l, got.o.t);
        return f.slice(key.from - 1, key.to ?? f.length).join(got.o.t ?? ' ');
    };
    const numOf = (s) => { const m = /^\s*(-?\d+(?:\.\d+)?)/.exec(s); return m ? Number(m[1]) : 0; };
    const fold = (s) => (got.o.f ? s.toUpperCase() : s);
    const cmp = (a, b) => {
        const x = keyOf(a);
        const y = keyOf(b);
        let r = got.o.n ? numOf(x) - numOf(y) : (fold(x) < fold(y) ? -1 : fold(x) > fold(y) ? 1 : 0);
        if (r === 0 && !got.o.u) r = a < b ? -1 : a > b ? 1 : 0;
        return got.o.r ? -r : r;
    };
    let sorted = all.slice(0, MAX_FLOW).sort(cmp);
    if (got.o.u) sorted = sorted.filter((l, i) => i === 0 || (got.o.n ? numOf(keyOf(l)) !== numOf(keyOf(sorted[i - 1])) : fold(keyOf(l)) !== fold(keyOf(sorted[i - 1]))));
    return R(sorted.map(o));
}

function uniq(c, args, input) {
    const got = getopts('uniq', args, 'cdui', '', { count: 'c', repeated: 'd', unique: 'u', 'ignore-case': 'i' });
    if (got.error) return got.error;
    const src = sources(c, 'uniq', got.rest.slice(0, 1), input);
    if (!src) return waitNote('uniq');
    if (src[0].shadow) return R([SHADOW], 1);
    if (src[0].err) return R([e(src[0].err)], 1);
    const same = (a, b) => (got.o.i ? a.toLowerCase() === b.toLowerCase() : a === b);
    const runs = [];
    for (const l of src[0].lines) {
        if (runs.length && same(runs[runs.length - 1].line, l)) runs[runs.length - 1].n++;
        else runs.push({ line: l, n: 1 });
    }
    return R(runs.filter(r => (!got.o.d || r.n > 1) && (!got.o.u || r.n === 1)).map(r => o(got.o.c ? `${String(r.n).padStart(7)} ${r.line}` : r.line)));
}

function cut(c, args, input) {
    const got = getopts('cut', args, 's', 'dfcb', { delimiter: 'd', fields: 'f', characters: 'c', bytes: 'b' });
    if (got.error) return got.error;
    const spec = got.o.f ?? got.o.c ?? got.o.b;
    if (spec === undefined) return R([e(E.cutList), e(fill(E.tryHelp, { cmd: 'cut' }))], 1);
    const sep = got.o.d ?? '\t';
    if (sep.length !== 1) return R([e(E.cutDelim), e(fill(E.tryHelp, { cmd: 'cut' }))], 1);
    const ranges = [];
    for (const part of String(spec).split(',')) {
        const m = /^(\d*)(-?)(\d*)$/.exec(part);
        if (!m || (m[1] === '' && m[3] === '')) return R([e(fill(E.cutField, { x: clip(part) })), e(fill(E.tryHelp, { cmd: 'cut' }))], 1);
        const lo = m[1] === '' ? 1 : Number(m[1]);
        const hi = m[2] ? (m[3] === '' ? Infinity : Number(m[3])) : lo;
        if (lo < 1 || hi < 1) return R([e(E.cutOne), e(fill(E.tryHelp, { cmd: 'cut' }))], 1);
        ranges.push([lo, hi]);
    }
    const inRange = (k) => ranges.some(([lo, hi]) => k >= lo && k <= hi);
    const src = sources(c, 'cut', got.rest, input);
    if (!src) return waitNote('cut');
    const items = [];
    let status = 0;
    for (const s of src) {
        if (s.shadow) { items.push(SHADOW); status = 1; continue; }
        if (s.err) { items.push(e(s.dir ? `cut: ${clip(s.name)}: Is a directory` : s.err)); status = 1; continue; }
        for (const l of s.lines) {
            if (got.o.f !== undefined) {
                if (!l.includes(sep)) { if (!got.o.s) items.push(o(l)); continue; }
                items.push(o(l.split(sep).filter((x, k) => inRange(k + 1)).join(sep)));
            } else items.push(o([...l].filter((x, k) => inRange(k + 1)).join('')));
        }
    }
    return R(items, status);
}

function grep(c, args, input) {
    const got = getopts('grep', args, 'invcrRlLEFwhHqsoGx', 'e', {
        'ignore-case': 'i', 'line-number': 'n', 'invert-match': 'v', count: 'c', recursive: 'r', 'files-with-matches': 'l',
        'extended-regexp': 'E', 'fixed-strings': 'F', quiet: 'q', silent: 'q', 'no-messages': 's'
    });
    if (got.error) return R([got.error.items[0], e(E.grepUsage), got.error.items[1]], 2);
    const f = got.o;
    const rest = [...got.rest];
    const patterns = f.list.filter(([k]) => k === 'e').map(([, v]) => v);
    if (!patterns.length) {
        if (!rest.length) return R([e(E.grepUsage), e(fill(E.tryHelp, { cmd: 'grep' }))], 2);
        patterns.push(rest.shift());
    }
    const m = compileMatcher(patterns.flatMap(p => p.split('\n')), { ere: !!f.E, fold: !!f.i, fixed: !!f.F });
    if (m.error) return R([e(fill(E.grepRe, { x: m.error }))], 2);
    const recursive = f.r || f.R;
    const items = [];
    let status = 1;
    let errs = false;
    const say = (text) => { if (!f.s) items.push(e(text)); errs = true; };
    const files = [];
    const walk = (shown, path) => {
        const node = nodeAt(c.fs, path);
        if (!node.dir) { files.push({ name: shown, node, path }); return; }
        if (!canRead(c, node) || !canEnter(c, node)) { say(`grep: ${clip(shown)}: Permission denied`); return; }
        for (const kid of sortNames(node.children)) {
            if (files.length > MAX_FLOW) return;
            walk(shown === '' ? kid.name : shown.endsWith('/') ? `${shown}${kid.name}` : `${shown}/${kid.name}`, [...path, kid.name]);
        }
    };
    let list;
    if (!rest.length && recursive) { walk('', c.cwd); list = files; } else if (!rest.length) {
        if (!input) return waitNote('grep');
        list = [{ name: '(standard input)', lines: input }];
    } else {
        list = [];
        for (const name of rest) {
            const hit = resolvePath(c.fs, c.cwd, name);
            if (!hit.node) { say(`grep: ${clip(name)}: ${hit.error === 'notdir' ? 'Not a directory' : hit.error === 'denied' ? 'Permission denied' : 'No such file or directory'}`); continue; }
            if (hit.node.dir) {
                if (!recursive) { say(`grep: ${clip(name)}: Is a directory`); continue; }
                files.length = 0;
                walk(name, hit.path);
                list.push(...files);
                continue;
            }
            list.push({ name, node: hit.node, path: hit.path });
        }
    }
    const prefix = (list.length > 1 || recursive) && !f.h;
    const others = [];
    try {
        for (const s of list) {
            let lines = s.lines;
            if (!lines) {
                if (isOther(s.node)) { if (s.node.desk.words) others.push(s.name); continue; }
                if (!canRead(c, s.node)) { say(`grep: ${clip(s.name)}: Permission denied`); continue; }
                if (s.node.deny === 'shadow') { items.push(SHADOW); continue; }
                lines = s.node.lines;
                opened(c, s.node);
                sawFile(c.fs, s.node, s.path);
            }
            let count = 0;
            for (let k = 0; k < lines.length; k++) {
                if (m.test(lines[k]) === !!f.v) continue;
                count++;
                if (f.q || f.l || f.c) continue;
                items.push(from(o(`${prefix ? `${s.name}:` : ''}${f.n ? `${k + 1}:` : ''}${lines[k]}`), s.node));
            }
            if (count) status = 0;
            if (f.l && count && !f.q) items.push(o(s.name));
            if (f.c && !f.q) items.push(o(`${prefix ? `${s.name}:` : ''}${count}`));
        }
    } catch (err) {
        if (!isPatternError(err)) throw err;
        items.push(e(fill(E.grepRe, { x: err.message })));
        return R(items, 2);
    }
    if (others.length && !f.q) items.push(skippedNote(others));
    if (f.q) return R(items.filter(x => x.k !== 'o'), status === 0 ? 0 : errs ? 2 : 1);
    return R(items, errs && status !== 0 ? 2 : status);
}

const FIND_VALUED = ['-name', '-iname', '-type', '-maxdepth', '-mindepth', '-path'];

function find(c, args) {
    const paths = [];
    let i = 0;
    while (i < args.length && !/^[-(!]/.test(args[i])) paths.push(args[i++]);
    const tests = [];
    let maxdepth = Infinity;
    let mindepth = 0;
    let negate = false;
    for (; i < args.length; i++) {
        const a = args[i];
        if (a === '!' || a === '-not') { negate = true; continue; }
        if (a === '-print' || a === '-a' || a === '-and') continue;
        const val = args[i + 1];
        if (FIND_VALUED.includes(a) && val === undefined) return R([e(fill(E.findArg, { x: a }))], 1);
        let t;
        if (a === '-name' || a === '-iname') { const fold = a === '-iname'; t = (x) => globMatch(val, x.name, fold); i++; } else if (a === '-path') { t = (x) => globMatch(val, x.shown); i++; } else if (a === '-type') {
            if (!['f', 'd'].includes(val)) return R([e(fill(E.findType, { x: clip(val) }))], 1);
            t = (x) => (val === 'd') === !!x.node.dir;
            i++;
        } else if (a === '-maxdepth' || a === '-mindepth') {
            if (!/^\d{1,6}$/.test(val)) return R([e(fill(E.findNum, { x: a, y: clip(val) }))], 1);
            if (a === '-maxdepth') maxdepth = Number(val); else mindepth = Number(val);
            i++;
            continue;
        } else if (c.fs.look && a === '-writable') t = (x) => writableBy(x.node, c.fs.user, c.facts.groups);
        else if (c.fs.look && a === '-perm') {
            t = permTest(val);
            if (!t) return R([e(fill(E.findPred, { x: clip(a) }))], 1);
            const bits = t;
            t = (x) => bits(x.node);
            i++;
        } else if (a === '-readable') t = (x) => canRead(c, x.node);
        else if (a === '-empty') t = (x) => (x.node.dir ? !x.node.children.length : !x.node.lines.length && !x.node.unread);
        else return R([e(fill(E.findPred, { x: clip(a) }))], 1);
        const neg = negate;
        tests.push((x) => t(x) !== neg);
        negate = false;
    }
    const items = [];
    let status = 0;
    const walk = (shown, path, depth) => {
        if (items.length > MAX_FLOW) return;
        const node = nodeAt(c.fs, path);
        const x = { name: path.length ? path[path.length - 1] : shown, shown, node };
        if (depth >= mindepth && tests.every(t => t(x))) items.push(o(shown));
        if (!node.dir || depth >= maxdepth) return;
        if (!canRead(c, node) || !canEnter(c, node)) { items.push(e(fill(E.findDenied, { path: clip(shown) }))); status = 1; return; }
        for (const kid of sortNames(node.children)) walk(shown.endsWith('/') ? `${shown}${kid.name}` : `${shown}/${kid.name}`, [...path, kid.name], depth + 1);
    };
    for (const p of paths.length ? paths : ['.']) {
        const hit = resolvePath(c.fs, c.cwd, p);
        if (!hit.node) { items.push(e(fill(hit.error === 'denied' ? E.findDenied : E.findMissing, { path: clip(p) }))); status = 1; continue; }
        walk(p, hit.path, 0);
    }
    return R(items, status);
}

function fileTool(c, args) {
    const names = args.filter(a => !a.startsWith('-'));
    if (!names.length) return R([e(E.fileUsage), e("Try `file --help' for more information.")], 1);
    return R(names.map(a => {
        const hit = resolvePath(c.fs, c.cwd, a);
        if (!hit.node) return o(fill(hit.error === 'denied' ? E.fileDenied : E.fileOpen, { path: clip(a) }));
        if (hit.node.dir) return o(`${clip(a)}: directory`);
        if (!canRead(c, hit.node)) return o(`${clip(a)}: regular file, no read permission`);
        if (hit.node.deny === 'shadow') return o(`${clip(a)}: ASCII text`);
        if (isOther(hit.node)) return o(`${clip(a)}: data`);
        if (hit.node.binary) return o(`${clip(a)}: ELF 64-bit LSB pie executable, x86-64, dynamically linked, stripped`);
        const lines = hit.node.lines;
        if (!lines.length) return o(`${clip(a)}: ${hit.node.unread ? 'ASCII text' : bytesOf(hit.node) > 0 ? 'data' : 'empty'}`);
        const ascii = lines.every(l => /^[\x20-\x7e\t]*$/.test(l));
        if (/^#!\s*\/(usr\/)?bin\/(env )?(ba)?sh/.test(lines[0])) return o(`${clip(a)}: ${lines[0].includes('bash') ? 'Bourne-Again shell script' : 'POSIX shell script'}, ASCII text executable`);
        return o(`${clip(a)}: ${ascii ? 'ASCII text' : 'Unicode text, UTF-8 text'}`);
    }));
}

function pager(c, args, input, cmd) {
    const names = args.filter(a => !a.startsWith('-'));
    if (!names.length && !input) return R([e(cmd === 'less' ? E.lessNone : E.moreUsage), ...(cmd === 'more' ? [e(fill(E.tryHelp, { cmd }))] : [])], 1);
    const r = cat(c, names, input, cmd);
    return R([...r.items, n(fill(NOTES.paged, { cmd }))], r.status);
}

function baseDir(args, cmd) {
    if (!args.length) return R([e(fill(E.missing, { cmd })), e(fill(E.tryHelp, { cmd }))], 1);
    const p = args[0];
    if (cmd === 'basename') {
        let b = p.replace(/\/+$/, '').split('/').pop() || (p.startsWith('/') ? '/' : '');
        if (args[1] && b.endsWith(args[1]) && b !== args[1]) b = b.slice(0, -args[1].length);
        return R([o(b)]);
    }
    const t = p.replace(/\/+$/, '');
    const at = t.lastIndexOf('/');
    return R([o(at < 0 ? '.' : at === 0 ? '/' : t.slice(0, at))]);
}

// ---------------------------------------------------------------------------------------------
// Linux: the system, from facts
// ---------------------------------------------------------------------------------------------

const GIDS = Object.freeze({ root: 0, daemon: 1, bin: 2, sys: 3, adm: 4, tty: 5, disk: 6, lp: 7, mail: 8, dialout: 20, cdrom: 24, floppy: 25, sudo: 27, audio: 29, dip: 30, 'www-data': 33, backup: 34, operator: 37, video: 44, plugdev: 46, staff: 50, games: 60, users: 100, systemd_journal: 101, netdev: 106, lpadmin: 113, nogroup: 65534 });

function groupList(c) {
    const own = c.fs.user;
    return [own, ...c.facts.groups.filter(g => g !== own)];
}
// A dressed kind's groups (facts.groupIds) come first, so id and /etc/group agree
const gidOf = (c, g) => (has(c.fs.facts.groupIds || {}, g) ? c.fs.facts.groupIds[g]
    : g === c.fs.user ? (c.fs.user === 'root' ? 0 : c.fs.uid) : has(GIDS, g) ? GIDS[g] : 1100 + (c.fs.seed + g.length * 7) % 100);

function id(c, args) {
    const g = groupList(c);
    const uid = c.fs.user === 'root' ? 0 : c.fs.uid;
    const bad = args.find(a => a.startsWith('-') && !/^-[ugGn]+$/.test(a));
    if (bad) return usageErr('id', 'badOption', bad.slice(1, 2));
    const names = args.some(a => /^-[ugG]*n/.test(a));
    if (args.some(a => /^-[gGn]*u/.test(a))) return R([o(names ? c.fs.user : uid)]);
    const gid = gidOf(c, c.fs.user);
    if (args.some(a => /^-[uGn]*g/.test(a))) return R([o(names ? c.fs.user : gid)]);
    if (args.some(a => /^-[ugn]*G/.test(a))) return R([o(names ? g.join(' ') : g.map(x => gidOf(c, x)).join(' '))]);
    const who2 = args.find(a => !a.startsWith('-'));
    if (who2 && who2 !== c.fs.user) return R([e(`id: '${clip(who2)}': no such user`)], 1);
    return R([o(`uid=${uid}(${c.fs.user}) gid=${gid}(${c.fs.user}) groups=${g.map(x => `${gidOf(c, x)}(${x})`).join(',')}`)]);
}

const ownTty = (c) => c.facts.session?.tty || txt(c.facts.logins[0]?.tty) || 'pts/0';

function procs(c) {
    const list = c.facts.processes.map(p => ({
        pid: Math.floor(num(p.pid)), ppid: Math.floor(num(p.ppid)), user: txt(p.user) || 'root', cpu: num(p.cpu), mem: num(p.mem),
        vsz: Math.floor(num(p.vsz)), rss: Math.floor(num(p.rss)), tty: txt(p.tty) || '?', stat: txt(p.stat) || 'S',
        start: txt(p.start) || '00:00', time: txt(p.time) || '0:00', command: txt(p.command) || '[kworker]'
    }));
    const shell = list.find(p => c.facts.session?.pid && p.pid === c.facts.session.pid) || [...list].reverse().find(p => p.user === c.fs.user && p.tty === ownTty(c));
    const top = list.reduce((m, p) => Math.max(m, p.pid), 1000);
    const psPid = top + 1 + (c.fs.seed % 40);
    return { list, psLine: (cmd) => ({ pid: psPid, ppid: shell?.pid ?? top, user: c.fs.user, cpu: 0, mem: 0.1, vsz: 11084, rss: 4412, tty: ownTty(c), stat: 'R+', start: shell?.start ?? '00:00', time: '0:00', command: cmd }) };
}

const longTime = (t) => {
    const m = /^(\d+):(\d{2})$/.exec(t);
    return m ? `00:${two(Math.min(59, Number(m[1])))}:${m[2]}` : /^\d{2}:\d{2}:\d{2}$/.test(t) ? t : '00:00:00';
};

function psMode(args) {
    const joined = args.join(' ').trim();
    if (joined === '') return 'plain';
    if (/^-?(aux|axu)[a-z]*$/.test(joined)) return 'aux';
    if (['-ef', '-e -f', '-f -e', '-eF', '-fe'].includes(joined)) return 'ef';
    if (['-e', '-A', 'ax', '-ax'].includes(joined)) return 'e';
    return null;
}

/** ps keeps its user column 8 wide: a longer name is cut to 7 and marked `+`. */
const psUser = (u) => (u.length > 8 ? `${u.slice(0, 7)}+` : u.padEnd(8));

function ps(c, args) {
    const mode = psMode(args);
    if (!mode) return R([e(E.psBad), e(''), e(E.psMore)], 1);
    const { list, psLine } = procs(c);
    const cmd = `ps${args.length ? ` ${args.join(' ')}` : ''}`;
    if (mode === 'plain' || mode === 'e') {
        const rows = mode === 'plain' ? list.filter(p => p.user === c.fs.user && p.tty === ownTty(c)) : list;
        return R([o('    PID TTY          TIME CMD'), ...[...rows, psLine('ps')].map(p => o(`${String(p.pid).padStart(7)} ${p.tty.padEnd(8)} ${longTime(p.time).padStart(8)} ${p.command.split(' ')[0].split('/').pop()}`))]);
    }
    const all = [...list, psLine(cmd)];
    if (mode === 'aux') {
        return R([o('USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND'), ...all.map(p => o([
            psUser(p.user), String(p.pid).padStart(7), p.cpu.toFixed(1).padStart(4), p.mem.toFixed(1).padStart(4),
            String(p.vsz).padStart(6), String(p.rss).padStart(5), p.tty.padEnd(8), p.stat.padEnd(4), p.start.padStart(5), p.time.padStart(6), p.command
        ].join(' ')))]);
    }
    return R([o('UID          PID    PPID  C STIME TTY          TIME CMD'), ...all.map(p => o([
        psUser(p.user), String(p.pid).padStart(7), String(p.ppid).padStart(7), String(Math.round(p.cpu)).padStart(2),
        p.start.padEnd(5), p.tty.padEnd(8), longTime(p.time).padStart(8), p.command
    ].join(' ')))]);
}

const PORT_NAMES = Object.freeze({ 21: 'ftp', 22: 'ssh', 23: 'telnet', 25: 'smtp', 53: 'domain', 67: 'bootps', 68: 'bootpc', 80: 'http', 110: 'pop3', 123: 'ntp', 135: 'epmap', 137: 'netbios-ns', 138: 'netbios-dgm', 139: 'netbios-ssn', 143: 'imap2', 161: 'snmp', 389: 'ldap', 443: 'https', 445: 'microsoft-ds', 514: 'syslog', 631: 'ipp', 993: 'imaps', 995: 'pop3s', 1433: 'ms-sql-s', 3306: 'mysql', 3389: 'ms-wbt-server', 5432: 'postgresql', 5900: 'rfb', 8080: 'http-alt' });

// A connection row carries its own far end (`peer`); one without a peer is not shown, as no
// connection exists without one
const peerOf = (s) => (isObj(s.peer) && txt(s.peer.address) && Number.isInteger(s.peer.port) ? { address: txt(s.peer.address), port: s.peer.port } : null);

function sockets(c) {
    const byPid = new Map(procs(c).list.map(p => [p.pid, p]));
    return c.facts.sockets.map((s) => {
        const proto = s.proto === 'udp' ? 'udp' : 'tcp';
        const state = txt(s.state).toUpperCase() || (proto === 'udp' ? 'UNCONN' : 'LISTEN');
        const address = txt(s.address) || '0.0.0.0';
        const pid = Math.floor(num(s.pid));
        const listen = ['LISTEN', 'UNCONN', 'LISTENING'].includes(state);
        const peer = listen ? null : peerOf(s);
        return { proto, state, address, port: Math.floor(num(s.port)), pid, program: txt(s.program) || '-', owner: byPid.get(pid)?.user ?? 'root', listen, peer, fd: Math.floor(num(s.fd)) };
    }).filter(s => s.listen || s.peer);
}
const portName = (p, numeric) => (numeric || !has(PORT_NAMES, p) ? String(p) : PORT_NAMES[p]);
const showAddr = (a) => (a.includes(':') ? `[${a}]` : a);
const wildPeer = (a) => (a.includes(':') ? '[::]' : '0.0.0.0');

function netFlags(cmd, args, allowedChars) {
    const flags = new Set();
    for (const a of args) {
        if (!/^-[a-zA-Z]+$/.test(a)) return { error: usageErr(cmd, a.startsWith('--') ? 'badLong' : 'badOption', a.startsWith('--') ? a : a.replace(/^-+/, '').slice(0, 1) || a) };
        for (const ch of a.slice(1)) { if (!allowedChars.includes(ch)) return { error: usageErr(cmd, 'badOption', ch) }; flags.add(ch); }
    }
    return { flags };
}

function socketRows(c, flags) {
    const kinds = flags.has('t') || flags.has('u') ? [flags.has('t') && 'tcp', flags.has('u') && 'udp'].filter(Boolean) : ['tcp', 'udp'];
    return { kinds, rows: sockets(c).filter(s => kinds.includes(s.proto) && (flags.has('a') || (flags.has('l') ? s.listen : !s.listen))) };
}

function ss(c, args) {
    const got = netFlags('ss', args, 'tulpnaeH');
    if (got.error) return got.error;
    const { flags } = got;
    const { kinds, rows } = socketRows(c, flags);
    const see = (s) => c.fs.user === 'root' || s.owner === c.fs.user;
    const cells = rows.map(s => ({
        netid: s.proto, state: s.state === 'LISTENING' ? 'LISTEN' : s.state === 'ESTABLISHED' ? 'ESTAB' : s.state, rq: '0', sq: s.state === 'LISTEN' ? '128' : '0',
        la: showAddr(s.address), lp: portName(s.port, flags.has('n')), pa: s.peer ? showAddr(s.peer.address) : wildPeer(s.address),
        pp: s.peer ? String(s.peer.port) : '*', proc: flags.has('p') && see(s) && s.pid ? `users:(("${s.program}",pid=${s.pid},fd=${s.fd || 3 + (s.port % 5)}))` : ''
    }));
    const w = (k, head) => Math.max(head.length, ...cells.map(x => x[k].length));
    const wLa = w('la', 'Local Address');
    const wLp = w('lp', 'Port') + 1;
    const wPa = w('pa', 'Peer Address');
    const wPp = w('pp', 'Port') + 1;
    const netid = kinds.length > 1;
    const line = (x) => `${netid ? `${x.netid.padEnd(5)} ` : ''}${x.state.padEnd(6)} ${x.rq.padEnd(6)} ${x.sq.padEnd(6)} ${x.la.padStart(wLa)}:${x.lp.padEnd(wLp)}${x.pa.padStart(wPa)}:${x.pp.padEnd(wPp)}${x.proc}`;
    const head = line({ netid: 'Netid', state: 'State', rq: 'Recv-Q', sq: 'Send-Q', la: 'Local Address', lp: 'Port', pa: 'Peer Address', pp: 'Port', proc: flags.has('p') ? 'Process' : '' }).trimEnd();
    return R([...(flags.has('H') ? [] : [o(head)]), ...cells.map(x => o(line(x).trimEnd()))]);
}

function netstatLinux(c, args) {
    const got = netFlags('netstat', args, 'tulpnae');
    if (got.error) return got.error;
    const { flags } = got;
    const { rows } = socketRows(c, flags);
    const items = [];
    const root = c.fs.user === 'root';
    if (flags.has('p') && !root) items.push(o(E.netstatNote1), o(E.netstatNote2));
    items.push(o(flags.has('a') ? 'Active Internet connections (servers and established)' : flags.has('l') ? 'Active Internet connections (only servers)' : 'Active Internet connections (w/o servers)'));
    items.push(o(`Proto Recv-Q Send-Q Local Address           Foreign Address         State      ${flags.has('p') ? ' PID/Program name' : ''}`.trimEnd()));
    for (const s of rows) {
        const v6 = s.address.includes(':');
        const local = `${s.address}:${portName(s.port, flags.has('n'))}`;
        const foreign = s.peer ? `${s.peer.address}:${s.peer.port}` : v6 ? ':::*' : '0.0.0.0:*';
        const state = s.proto === 'udp' ? '' : s.state === 'ESTAB' ? 'ESTABLISHED' : s.state;
        const pid = flags.has('p') ? ` ${(root || s.owner === c.fs.user) && s.pid ? `${s.pid}/${s.program}` : '-'}` : '';
        items.push(o(`${(s.proto + (v6 ? '6' : '')).padEnd(5)} ${'0'.padStart(6)} ${'0'.padStart(6)} ${local.padEnd(23)} ${foreign.padEnd(23)} ${state.padEnd(11)}${pid}`.trimEnd()));
    }
    return R(items);
}

function df(c, args) {
    const bad = args.find(a => a.startsWith('-') && !/^-[hTa]+$/.test(a));
    if (bad) return usageErr('df', 'badOption', bad.slice(1, 2));
    const h = args.some(a => /^-[a-zA-Z]*h/.test(a));
    const rows = c.facts.mounts.map(m => ({
        src: txt(m.source) || 'none', size: num(m.size), used: num(m.used), avail: num(m.avail),
        pct: txt(m.percent) ? `${txt(m.percent).replace(/%$/, '')}%` : '-', target: txt(m.target) || '/'
    }));
    const val = (kb) => (h ? human(kb * 1024) : String(Math.floor(kb)));
    const ws = Math.max(15, ...rows.map(r => r.src.length));
    const cols = h ? [4, 5, 5] : [9, 8, 9];
    const head = `${'Filesystem'.padEnd(ws)} ${(h ? 'Size' : '1K-blocks').padStart(cols[0])} ${'Used'.padStart(cols[1])} ${(h ? 'Avail' : 'Available').padStart(cols[2])} Use% Mounted on`;
    return R([o(head), ...rows.map(r => o(`${r.src.padEnd(ws)} ${val(r.size).padStart(cols[0])} ${val(r.used).padStart(cols[1])} ${val(r.avail).padStart(cols[2])} ${r.pct.padStart(4)} ${r.target}`))]);
}

export function envLines(c, vars = {}) {
    return c.facts.env.length ? c.facts.env.map(([k, v]) => `${k}=${v}`) : Object.entries(vars).filter(([k]) => /^[A-Z]/.test(k)).map(([k, v]) => `${k}=${v}`);
}

function bootSec(c) {
    const now = clockOf(c.opts);
    return now === null ? null : now - c.facts.uptimeSeconds;
}

function upText(c) {
    const up = c.facts.uptimeSeconds;
    const days = Math.floor(up / 86400);
    const h = Math.floor((up % 86400) / 3600);
    const m = Math.floor((up % 3600) / 60);
    const dayPart = days ? `${days} day${days === 1 ? '' : 's'}, ` : '';
    const clock = h ? `${String(h).padStart(2)}:${two(m)}` : `${m} min`;
    const users = signedIn(c).length;
    const load = (c.facts.load || [0, 1, 2].map(k => ((c.fs.seed >>> (k * 5)) % 9 / 100).toFixed(2))).join(', ');
    const now = clockOf(c.opts);
    return `${now === null ? '' : ` ${hhmmss(stamp(now))}`} up ${dayPart}${clock},  ${users} user${users === 1 ? '' : 's'},  load average: ${load}`;
}

function logins(c) {
    const now = clockOf(c.opts);
    return c.facts.logins.map(l => {
        const ago = Math.max(0, Math.floor(num(l.secondsAgo)));
        const minutes = l.minutes === null || l.minutes === undefined ? null : Math.max(0, Math.floor(num(l.minutes)));
        return { user: txt(l.user) || c.fs.user, tty: txt(l.tty) || 'pts/0', from: txt(l.from), at: now === null ? null : stamp(now - ago), minutes, startSec: now === null ? null : now - ago };
    });
}

/** Who `w`, `who`, `users` and `uptime` count: the live logins. A reverse shell is no login, so it isn't one. */
function signedIn(c) {
    return logins(c).filter(l => l.minutes === null);
}

function last(c) {
    const items = [];
    for (const l of logins(c)) {
        const when = l.at ? lastStamp(l.at) : ''.padEnd(16);
        let tail = '   still logged in';
        if (l.minutes !== null) {
            const end = l.startSec === null ? null : stamp(l.startSec + l.minutes * 60);
            tail = ` - ${end ? hhmm(end) : '     '}  (${two(Math.floor(l.minutes / 60))}:${two(l.minutes % 60)})`;
        }
        items.push(o(`${l.user.slice(0, 8).padEnd(8)} ${l.tty.padEnd(12)} ${l.from.slice(0, 16).padEnd(16)} ${when}${tail}`));
    }
    const boot = bootSec(c);
    const b = boot === null ? null : stamp(boot);
    items.push(o(`${'reboot'.padEnd(8)} ${'system boot'.padEnd(12)} ${KERNEL.slice(0, 16).padEnd(16)} ${b ? lastStamp(b) : ''.padEnd(16)}   still running`));
    items.push(o(''));
    if (b) items.push(o(`wtmp begins ${b.dow} ${b.mon} ${String(b.d).padStart(2)} ${hhmmss(b)} ${b.y}`));
    return R(items);
}

function w(c) {
    const items = [o(upText(c)), o('USER     TTY      FROM             LOGIN@   IDLE   JCPU   PCPU WHAT')];
    for (const l of signedIn(c)) {
        const mine = l.tty === ownTty(c);
        items.push(o(`${l.user.slice(0, 8).padEnd(8)} ${l.tty.padEnd(8)} ${(l.from || '-').slice(0, 16).padEnd(16)} ${(l.at ? hhmm(l.at) : '').padEnd(8)} ${'0.00s'.padEnd(6)} ${'0.02s'.padEnd(6)} ${'0.00s'.padEnd(4)} ${mine ? 'w' : '-bash'}`));
    }
    return R(items);
}

function who(c) {
    return R(signedIn(c).map(l => o(`${l.user.padEnd(8)} ${l.tty.padEnd(12)} ${l.at ? isoStamp(l.at) : ''}${l.from ? ` (${l.from})` : ''}`)));
}

function free(c, args) {
    const h = args.some(a => /^-[a-z]*h/.test(a));
    // The machine's one memory figure, as /proc/meminfo has it; hand-made facts without one get a steady stand-in
    const total0 = [2, 4, 8][c.fs.seed % 3] * 1024 * 1024 - 180000 - (c.fs.seed % 9000);
    const m = c.facts.memory || { total: total0, free: Math.floor(total0 * 0.4), available: Math.floor(total0 * 0.6), buffers: 40000,
        cached: Math.floor(total0 * 0.18), shared: 1200 + (c.fs.seed % 4000), swapTotal: 0, swapFree: 0 };
    const cache = m.buffers + m.cached;
    const used = Math.max(0, m.total - m.free - cache);
    const v = (kb) => (h ? human(kb * 1024, 'i') : String(kb));
    const row = (label, vals) => o(`${label.padEnd(8)}${vals.map(x => x.padStart(12)).join('')}`);
    return R([
        o(`${''.padEnd(8)}${['total', 'used', 'free', 'shared', 'buff/cache', 'available'].map(x => x.padStart(12)).join('')}`),
        row('Mem:', [m.total, used, m.free, m.shared, cache, m.available].map(v)),
        row('Swap:', [m.swapTotal, m.swapTotal - m.swapFree, m.swapFree].map(v))
    ]);
}

function sudo(c, args) {
    if (args[0] !== '-l' && args[0] !== '--list') return R([n(NOTES.sudoRun)], 1);
    const host = c.fs.host;
    const user = c.fs.user;
    const rules = user === 'root' ? ['(ALL : ALL) ALL'] : c.facts.sudo;
    const items = user === 'root' ? [] : [n(NOTES.sudoPass)];
    if (!rules) return R([...items, e(fill(E.sudoNo, { user, host }))], 1);
    items.push(o(`Matching Defaults entries for ${user} on ${host}:`));
    items.push(o('    env_reset, mail_badpass, secure_path=/usr/local/sbin\\:/usr/local/bin\\:/usr/sbin\\:/usr/bin\\:/sbin\\:/bin, use_pty'));
    items.push(o(''));
    items.push(o(`User ${user} may run the following commands on ${host}:`));
    rules.forEach(r => items.push(o(`    ${r}`)));
    return R(items);
}

function crontab(c, args) {
    if (args.includes('-l')) return c.facts.cron.length ? R(c.facts.cron.map(o)) : R([e(fill(E.noCron, { user: c.fs.user }))], 1);
    return R([n(fill(NOTES.changes, { cmd: 'crontab' }))], 1);
}
/**
 * `head -c N` / `tail -c N`: the file as one text (a newline after each line) cut at characters, then shown line by
 * line. Only a line shown whole, with its newline, is tagged with its file: a cut part is not the file's text.
 */
function cutChars(items, s, cmd, sign, count) {
    const full = s.lines.map(l => `${l}\n`).join('');
    let begin = 0;
    let to = full.length;
    if (cmd === 'head') to = sign === '-' ? Math.max(0, full.length - count) : Math.min(full.length, count);
    else begin = sign === '+' ? Math.min(full.length, Math.max(0, count - 1)) : Math.max(0, full.length - count);
    const starts = new Set();
    let at = 0;
    for (const l of s.lines) { starts.add(at); at += l.length + 1; }
    let p = begin;
    while (p < to) {
        const nl = full.indexOf('\n', p);
        const end = nl < 0 || nl >= to ? to : nl;
        const piece = full.slice(p, end);
        const whole = starts.has(p) && end === nl && nl < to;
        items.push(whole ? from(o(piece), s.node) : o(piece));
        p = end + 1;
    }
}

/** `tac`: each file's lines last first. */
function tac(c, args, input) {
    const got = getopts('tac', args, '', '', {});
    if (got.error) return got.error;
    const src = sources(c, 'tac', got.rest, input);
    if (!src) return waitNote('tac');
    const items = [];
    let status = 0;
    for (const s of src) {
        if (s.shadow) { items.push(SHADOW); status = 1; continue; }
        if (s.err) { items.push(e(s.dir ? `tac: ${clip(s.name)}: read error: Is a directory` : s.err)); status = 1; continue; }
        if (s.other) { items.push(otherNote(s.name, s.node)); continue; }
        for (const l of [...s.lines].reverse()) items.push(from(o(l), s.node));
    }
    return R(items, status);
}

/** `nl`: lines numbered, blank ones not (`-b a` numbers every line), numbering on across files as GNU nl does. */
function nl(c, args, input) {
    const got = getopts('nl', args, '', 'b', { 'body-numbering': 'b' });
    if (got.error) return got.error;
    const style = got.o.b ?? 't';
    if (style !== 'a' && style !== 't' && style !== 'n') return R([e(`nl: invalid body numbering style: '${clip(style)}'`)], 1);
    const src = sources(c, 'nl', got.rest, input);
    if (!src) return waitNote('nl');
    const items = [];
    let status = 0;
    let k = 0;
    for (const s of src) {
        if (s.shadow) { items.push(SHADOW); status = 1; continue; }
        if (s.err) { items.push(e(s.dir ? `nl: ${clip(s.name)}: Is a directory` : s.err)); status = 1; continue; }
        if (s.other) { items.push(otherNote(s.name, s.node)); continue; }
        for (const l of s.lines) {
            const numbered = style === 'a' || (style === 't' && l !== '');
            // A line left unnumbered is still printed, indented past the number column, as GNU nl does
            items.push(from(o(numbered ? `${String(++k).padStart(6)}  ${l}` : (l === '' ? '' : `${' '.repeat(8)}${l}`)), s.node));
        }
    }
    return R(items, status);
}

// ---------------------------------------------------------------------------------------------
// man: a short real-shaped page for each command here
// ---------------------------------------------------------------------------------------------

const MAN = Object.freeze({
    ls: [1, 'list directory contents', 'ls [OPTION]... [FILE]...', 'List information about the FILEs (the current directory by default).'],
    cat: [1, 'concatenate files and print on the standard output', 'cat [OPTION]... [FILE]...', 'Concatenate FILE(s) to standard output.'],
    head: [1, 'output the first part of files', 'head [OPTION]... [FILE]...', 'Print the first 10 lines of each FILE to standard output.'],
    tail: [1, 'output the last part of files', 'tail [OPTION]... [FILE]...', 'Print the last 10 lines of each FILE to standard output.'],
    tac: [1, 'concatenate and print files in reverse', 'tac [OPTION]... [FILE]...', 'Write each FILE to standard output, last line first.'],
    nl: [1, 'number lines of files', 'nl [OPTION]... [FILE]...', 'Write each FILE to standard output, with line numbers added.'],
    grep: [1, 'print lines that match patterns', 'grep [OPTION...] PATTERNS [FILE...]', 'grep searches for PATTERNS in each FILE.'],
    find: [1, 'search for files in a directory hierarchy', 'find [starting-point...] [expression]', 'find searches the directory tree rooted at each given starting-point.'],
    wc: [1, 'print newline, word, and byte counts for each file', 'wc [OPTION]... [FILE]...', 'Print newline, word, and byte counts for each FILE, and a total line.'],
    sort: [1, 'sort lines of text files', 'sort [OPTION]... [FILE]...', 'Write sorted concatenation of all FILE(s) to standard output.'],
    uniq: [1, 'report or omit repeated lines', 'uniq [OPTION]... [INPUT [OUTPUT]]', 'Filter adjacent matching lines from INPUT, writing to standard output.'],
    cut: [1, 'remove sections from each line of files', 'cut OPTION... [FILE]...', 'Print selected parts of lines from each FILE to standard output.'],
    file: [1, 'determine file type', 'file [-bcdEhiklLNnprsSvzZ0] [file ...]', 'file tests each argument in an attempt to classify it.'],
    less: [1, 'opposite of more', 'less [options] [file ...]', 'Less is a program similar to more, but allows backward movement.'],
    more: [1, 'display the contents of a file in a terminal', 'more [options] file ...', 'more is a filter for paging through text one screenful at a time.'],
    ps: [1, 'report a snapshot of the current processes.', 'ps [options]', 'ps displays information about a selection of the active processes.'],
    ss: [8, 'another utility to investigate sockets', 'ss [options] [ FILTER ]', 'ss is used to dump socket statistics.'],
    arp: [8, 'manipulate the system ARP cache', 'arp [-vn] [-a] [<hostname>]', 'Arp manipulates or displays the kernel\'s IPv4 network neighbour cache.'],
    netstat: [8, 'Print network connections, routing tables, interface statistics', 'netstat [--tcp|-t] [--udp|-u] [--listening|-l]', 'Netstat prints information about the Linux networking subsystem.'],
    df: [1, 'report file system space usage', 'df [OPTION]... [FILE]...', 'df displays the amount of space available on each file system.'],
    env: [1, 'run a program in a modified environment', 'env [OPTION]... [-] [NAME=VALUE]... [COMMAND [ARG]...]', 'Set each NAME to VALUE in the environment and run COMMAND.'],
    printenv: [1, 'print all or part of environment', 'printenv [OPTION]... [VARIABLE]...', 'Print the values of the specified environment VARIABLE(s).'],
    last: [1, 'show a listing of last logged in users', 'last [options] [username...] [tty...]', 'last searches back through the wtmp file for logins and logouts.'],
    w: [1, 'Show who is logged on and what they are doing.', 'w [options] [user]', 'w displays information about the users currently on the machine.'],
    who: [1, 'show who is logged on', 'who [OPTION]... [ FILE | ARG1 ARG2 ]', 'Print information about users who are currently logged in.'],
    groups: [1, 'print the groups a user is in', 'groups [OPTION]... [USERNAME]...', 'Print group memberships for each USERNAME or the current process.'],
    id: [1, 'print real and effective user and group IDs', 'id [OPTION]... [USER]...', 'Print user and group information for each specified USER.'],
    whoami: [1, 'print effective user name', 'whoami [OPTION]...', 'Print the user name associated with the current effective user ID.'],
    uptime: [1, 'Tell how long the system has been running.', 'uptime [options]', 'uptime gives the current time and how long the system has been running.'],
    free: [1, 'Display amount of free and used memory in the system', 'free [options]', 'free displays the total amount of free and used physical and swap memory.'],
    uname: [1, 'print system information', 'uname [OPTION]...', 'Print certain system information.  With no OPTION, same as -s.'],
    sudo: [8, 'execute a command as another user', 'sudo -l [-U user] [command]', 'sudo allows a permitted user to execute a command as the superuser.'],
    crontab: [1, 'maintain crontab files for individual users', 'crontab [ -u user ] { -l | -r | -e }', 'crontab is the program used to install or list the tables for cron.'],
    man: [1, 'an interface to the system reference manuals', 'man [man options] [[section] page ...] ...', "man is the system's manual pager."],
    hostname: [1, "show or set the system's host name", 'hostname [-a|-d|-f|-i|-I|-s]', "Hostname is used to display the system's DNS name."],
    ip: [8, 'show / manipulate routing, network devices, interfaces and tunnels', 'ip [ OPTIONS ] OBJECT { COMMAND | help }', 'ip shows and changes network settings.'],
    echo: [1, 'display a line of text', 'echo [SHORT-OPTION]... [STRING]...', 'Echo the STRING(s) to standard output.'],
    pwd: [1, 'print name of current/working directory', 'pwd [OPTION]...', 'Print the full filename of the current working directory.'],
    basename: [1, 'strip directory and suffix from filenames', 'basename NAME [SUFFIX]', 'Print NAME with any leading directory components removed.'],
    dirname: [1, 'strip last component from file name', 'dirname [OPTION] NAME...', 'Output each NAME with its last non-slash component removed.']
});

function man(c, args) {
    const name = args.find(a => !a.startsWith('-') && !/^\d$/.test(a));
    if (!name) return R([e(E.manWhat), e(E.manTry)], 1);
    if (!has(MAN, name)) return R([e(fill(E.manNone, { x: clip(name) }))], 16);
    const [sec, what, syn, desc] = MAN[name];
    const tag = `${name.toUpperCase()}(${sec})`;
    const mid = sec === 8 ? 'System Administration' : 'User Commands';
    const gap = WIDTH - tag.length * 2 - mid.length;
    const left = Math.floor(gap / 2);
    return R([
        o(`${tag}${''.padEnd(left)}${mid}${''.padEnd(gap - left)}${tag}`), o(''), o('NAME'), o(`       ${name} - ${what}`), o(''),
        o('SYNOPSIS'), o(`       ${syn}`), o(''), o('DESCRIPTION'), o(`       ${desc}`), n(fill(NOTES.paged, { cmd: 'man' }))
    ]);
}

/** Names with a man page. */
export const MAN_PAGES = Object.freeze(Object.keys(MAN));

// ---------------------------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------------------------

const serialOf = (seed) => `${((seed >>> 16) & 0xffff).toString(16).toUpperCase().padStart(4, '0')}-${(seed & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
const isHome = (fs, path) => path.length === fs.home.length && path.every((p, i) => p === fs.home[i]);

function dir(c, args) {
    const bare = args.some(a => /^\/b$/i.test(a));
    const target = args.find(a => !a.startsWith('/')) ?? '.';
    const hit = resolvePath(c.fs, c.cwd, target);
    const serial = serialOf(c.fs.seed);
    const head = (path) => [o(WE.volume), o(fill(WE.serial, { serial })), o(''), o(fill(WE.dirOf, { path: displayPath(c.fs, path) })), o('')];
    if (hit.error === 'denied') return R([e(WE.denied)], 1);
    if (!hit.node) {
        if (hit.error === 'missing' && hit.parentFound) {
            const t = target.replace(/\//g, '\\');
            const up = t.replace(/\\?[^\\]*$/, '') || (t.startsWith('\\') ? '\\' : '.');
            const parent = resolvePath(c.fs, c.cwd, up);
            return bare ? R([e(WE.fileNotFound)], 1) : R([...head(parent.path || c.cwd), e(WE.fileNotFound)], 1);
        }
        return R([e(WE.noPath)], 1);
    }
    if (shut(c, hit.node)) return R([e(WE.denied)], 1);
    let entries;
    let folder;
    if (hit.node.dir) {
        folder = hit.path;
        entries = sortNames(hit.node.children).map(x => ({ name: x.name, node: x }));
        if (!bare && hit.path.length) entries = [{ name: '.', node: hit.node }, { name: '..', node: hit.node }, ...entries];
    } else {
        folder = hit.path.slice(0, -1);
        entries = [{ name: hit.node.name, node: hit.node }];
    }
    if (bare) return R(entries.map(x => o(x.name)));
    const items = head(folder);
    for (const x of entries) {
        const date = fileTimes(c.opts, x.node.age)?.windows || ''.padEnd(17);
        const mid = x.node.dir ? WE.dirTag.padEnd(14) : thousands(bytesOf(x.node)).padStart(14);
        items.push(o(`${date}    ${mid} ${x.name}`));
    }
    const fileList = entries.filter(x => !x.node.dir);
    const bytes = fileList.reduce((s, x) => s + bytesOf(x.node), 0);
    const freeBytes = thousands(20000000000 + (c.fs.seed % 90000) * 1000000);
    items.push(o(`${String(fileList.length).padStart(16)} File(s) ${thousands(bytes).padStart(14)} bytes`));
    items.push(o(`${String(entries.length - fileList.length).padStart(16)} Dir(s) ${freeBytes.padStart(15)} bytes free`));
    if (hit.node.dir && (isHome(c.fs, folder) || (isHome(c.fs, folder.slice(0, -1)) && (folder[folder.length - 1] || '').toLowerCase() === deskDirName(c.fs).toLowerCase()))) items.push({ k: 'desk' });
    return R(items);
}

/** A file for a Windows tool: `{ lines }` or `{ err }`. */
function winOpen(c, arg) {
    const hit = resolvePath(c.fs, c.cwd, arg);
    if (hit.error === 'denied') return { err: WE.denied };
    if (!hit.node) return { err: hit.error === 'missing' && hit.parentFound ? WE.noFile : WE.noPath, missing: true };
    if (hit.node.dir || shut(c, hit.node)) return { err: WE.denied, dir: hit.node.dir };
    if (isOther(hit.node)) return { lines: [], other: true, node: hit.node };
    opened(c, hit.node);
    sawFile(c.fs, hit.node, hit.path);
    return { lines: hit.node.lines, node: hit.node };
}

function type(c, args) {
    if (!args.length) return R([e(WE.syntax)], 1);
    const items = [];
    let status = 0;
    for (const a of args) {
        const f = winOpen(c, a);
        if (f.err) { items.push(e(f.err)); status = 1; continue; }
        if (f.other) { items.push(otherNote(a, f.node)); continue; }
        f.lines.forEach(l => items.push(from(o(l), f.node)));
    }
    return R(items, status);
}

function more(c, args, input) {
    const files = args.filter(a => !a.startsWith('/'));
    const r = files.length ? type(c, files) : input ? R(input.map(o)) : R([], 0);
    return R([...r.items, n(fill(NOTES.paged, { cmd: 'more' }))], r.status);
}

function winFind(c, args, input, st) {
    // A quoted word is never a switch: `find /c "/"` looks for a slash
    const offset = (st?.words?.length ?? 0) - args.length;
    const quoted = (k) => st?.words?.[offset + k]?.quoted === true;
    const bad = args.find((a, k) => !quoted(k) && /^\//.test(a) && !/^\/[vcnio]$/i.test(a));
    if (bad) return R([e('FIND: Invalid switch')], 2);
    const isSwitch = (a, k) => !quoted(k) && /^\/[a-z]$/i.test(a);
    const flags = new Set(args.filter(isSwitch).map(a => a[1].toLowerCase()));
    const rest = args.filter((a, k) => !isSwitch(a, k));
    if (!rest.length || !/"/.test(st?.raw ?? '')) return R([e(WE.findParam)], 2);
    const [needle, ...files] = rest;
    // find never matches an empty string, so `/v ""` takes every line: the usual line count
    const has1 = (l) => needle !== '' && (flags.has('i') ? l.toLowerCase().includes(needle.toLowerCase()) : l.includes(needle));
    const hit = (l) => has1(l) !== flags.has('v');
    const pick = (lines) => lines.map((l, k) => ({ l, k })).filter(x => hit(x.l));
    const items = [];
    let status = 1;
    if (!files.length) {
        if (!input) return R([n(fill(NOTES.stdin, { cmd: 'find' }))]);
        const got = pick(input);
        if (got.length) status = 0;
        if (flags.has('c')) items.push(o(String(got.length)));
        else got.forEach(x => items.push(o(flags.has('n') ? `[${x.k + 1}]${x.l}` : x.l)));
        return R(items, status);
    }
    for (const f of files) {
        const file = winOpen(c, f);
        if (file.err) { items.push(e(fill(WE.findNotFound, { path: clip(f).toUpperCase() }))); continue; }
        const got = pick(file.lines);
        if (got.length) status = 0;
        if (flags.has('c')) { items.push(o(`---------- ${clip(f).toUpperCase()}: ${got.length}`)); continue; }
        items.push(o(''), o(`---------- ${clip(f).toUpperCase()}`));
        got.forEach(x => items.push(from(o(flags.has('n') ? `[${x.k + 1}]${x.l}` : x.l), file.node)));
    }
    return R(items, status);
}

function findstr(c, args, input) {
    const flags = new Set();
    const literal = [];
    const rest = [];
    for (const a of args) {
        const m = /^\/c:(.*)$/is.exec(a);
        if (m) { literal.push(m[1]); continue; }
        if (/^\/[a-z]+$/i.test(a)) { for (const ch of a.slice(1).toLowerCase()) flags.add(ch); continue; }
        rest.push(a);
    }
    if (!literal.length && !rest.length) return R([e(WE.findstrBad)], 2);
    const needles = literal.length ? literal : rest.shift().split(' ').filter(Boolean);
    const m = flags.has('l') || literal.length ? compileMatcher(needles, { fixed: true, fold: flags.has('i') }) : compileMatcher(needles, { fold: flags.has('i') });
    if (m.error) return R([e(WE.findstrBad)], 2);
    const items = [];
    const others = [];
    let status = 1;
    const done = () => R(others.length ? [...items, skippedNote(others)] : items, status);
    const emit = (name, lines, node = null) => lines.forEach((l, k) => {
        if (m.test(l) === flags.has('v')) return;
        status = 0;
        items.push(from(o(`${name ? `${name}:` : ''}${flags.has('n') ? `${k + 1}:` : ''}${l}`), node));
    });
    try {
        if (!rest.length) {
            if (!input) return R([n(fill(NOTES.stdin, { cmd: 'findstr' }))]);
            emit('', input);
            return R(items, status);
        }
        if (flags.has('s')) {
            const walk = (path, shown, pats) => {
                for (const kid of sortNames(nodeAt(c.fs, path).children)) {
                    const name = shown ? `${shown}\\${kid.name}` : kid.name;
                    if (shut(c, kid)) continue;
                    if (kid.dir) walk([...path, kid.name], name, pats);
                    else if (pats.some(f => globMatch(f, kid.name, true))) {
                        if (isOther(kid)) { if (kid.desk.words) others.push(name); }
                        else { opened(c, kid); sawFile(c.fs, kid); emit(name, kid.lines, kid); }
                    }
                    if (items.length > MAX_FLOW) return;
                }
            };
            // `Desktop\\*.txt`: the folder part is where the search starts, the last part the names it takes
            const starts = new Map();
            for (const f of rest) {
                const cut = Math.max(f.lastIndexOf('\\'), f.lastIndexOf('/'));
                const dir = cut < 0 ? '' : f.slice(0, cut) || '\\';
                if (!starts.has(dir)) starts.set(dir, []);
                starts.get(dir).push(cut < 0 ? f : f.slice(cut + 1));
            }
            for (const [dir, pats] of starts) {
                if (dir === '') { walk(c.cwd, '', pats); continue; }
                const hit = resolvePath(c.fs, c.cwd, dir);
                if (hit.error === 'denied') continue;
                if (!hit.node || !hit.node.dir) { items.push(e(fill(WE.findstrOpen, { path: clip(`${dir}\\${pats[0]}`) }))); continue; }
                if (shut(c, hit.node)) continue;
                walk(hit.path, dir.replace(/[\\/]+$/, ''), pats);
            }
            return done();
        }
        // A wildcard in the last part takes every file there that matches, each line named by its file
        const named = [];
        for (const f of rest) {
            const cut = Math.max(f.lastIndexOf('\\'), f.lastIndexOf('/'));
            const last = f.slice(cut + 1);
            if (!/[*?]/.test(last)) { named.push({ f, wild: false }); continue; }
            const dir = cut < 0 ? null : f.slice(0, cut) || '\\';
            const hit = dir === null ? { path: c.cwd, node: nodeAt(c.fs, c.cwd) } : resolvePath(c.fs, c.cwd, dir);
            const kids = hit.node?.dir && !shut(c, hit.node) ? sortNames(hit.node.children).filter(k => !k.dir && globMatch(last, k.name, true)) : [];
            if (!kids.length) { named.push({ f, wild: false }); continue; }
            for (const k of kids) named.push({ f: dir === null ? k.name : `${dir.replace(/[\\/]+$/, '')}\\${k.name}`, wild: true });
        }
        for (const { f, wild } of named) {
            const file = winOpen(c, f);
            if (file.err) { items.push(e(fill(WE.findstrOpen, { path: clip(f) }))); continue; }
            if (file.other) { if (file.node.desk.words) others.push(f); continue; }
            emit(named.length > 1 || wild ? f : '', file.lines, file.node);
        }
    } catch (err) {
        if (!isPatternError(err)) throw err;
        return R([...items, e(WE.findstrBad)], 2);
    }
    return done();
}

/** The services each shared Windows process hosts, by its command line. */
const WIN_HOSTED = Object.freeze({
    'svchost.exe -k DcomLaunch -p': 'BrokerInfrastructure, DcomLaunch, PlugPlay, Power, SystemEventsBroker',
    'svchost.exe -k RPCSS -p': 'RpcEptMapper, RpcSs',
    'svchost.exe -k LocalServiceNetworkRestricted -p': 'Dhcp, EventLog, lmhosts',
    'svchost.exe -k netsvcs -p': 'BITS, ProfSvc, Schedule, Themes, UserManager, Winmgmt, wuauserv',
    'svchost.exe -k termsvcs -s TermService': 'TermService',
    'svchost.exe -k NetworkService -p': 'CryptSvc, Dnscache, NlaSvc, WinRM',
    'lsass.exe': 'KeyIso, SamSs, VaultSvc',
    'spoolsv.exe': 'Spooler'
});

/** `tasklist /svc`: each process with its services, a long list wrapped under its column. */
function svcTable(rows) {
    const out = ['', `${'Image Name'.padEnd(25)} ${'PID'.padStart(8)} Services`, `${'='.repeat(25)} ${'='.repeat(8)} ${'='.repeat(42)}`];
    for (const r of rows) {
        // A program installed as a service is named after itself
        const own = /^(.+)Svc\.exe$/.exec(r.command);
        const names = (WIN_HOSTED[r.command] || (own ? `${own[1]}Svc` : 'N/A')).split(', ');
        const wrapped = [''];
        for (const name of names) {
            const last = wrapped.length - 1;
            if (wrapped[last] && wrapped[last].length + name.length + 2 > 42) { wrapped[last] += ','; wrapped.push(name); }
            else wrapped[last] += wrapped[last] ? `, ${name}` : name;
        }
        out.push(`${r.name.slice(0, 25).padEnd(25)} ${String(r.pid).padStart(8)} ${wrapped[0]}`, ...wrapped.slice(1).map(w => `${' '.repeat(35)}${w}`));
    }
    return out;
}

function tasklist(c, args) {
    const bad = args.find(a => !/^\/(v|svc|fo|nh)$/i.test(a) && !/^(table|list|csv)$/i.test(a));
    if (bad) return R([e(fill(WE.badArg, { x: clip(bad) })), e(fill(WE.usage, { cmd: 'TASKLIST' }))], 1);
    const rows = procs(c).list.map(p => {
        const services = p.tty === '?' || /^services$/i.test(p.tty);
        const desk = /^rdp/i.test(p.tty) ? { sess: p.tty, num: 2 } : { sess: 'Console', num: 1 };
        return { name: p.command.split('\\').pop().split(' ')[0], pid: p.pid, command: p.command, ...(services ? { sess: 'Services', num: 0 } : desk), mem: `${thousands(p.rss)} K` };
    });
    if (args.some(a => /^\/svc$/i.test(a))) return R(svcTable(rows).map(o));
    const items = [o(''), o(`${'Image Name'.padEnd(25)} ${'PID'.padStart(8)} ${'Session Name'.padEnd(16)} ${'Session#'.padStart(11)} ${'Mem Usage'.padStart(12)}`),
        o(`${'='.repeat(25)} ${'='.repeat(8)} ${'='.repeat(16)} ${'='.repeat(11)} ${'='.repeat(12)}`)];
    rows.forEach(r => items.push(o(`${r.name.slice(0, 25).padEnd(25)} ${String(r.pid).padStart(8)} ${r.sess.padEnd(16)} ${String(r.num).padStart(11)} ${r.mem.padStart(12)}`)));
    return R(items);
}

function netstatWin(c, args) {
    const flags = new Set();
    for (const a of args) {
        if (!/^-[a-z]+$/i.test(a)) return R([e(fill(WE.badArg, { x: clip(a) }))], 1);
        for (const ch of a.slice(1).toLowerCase()) flags.add(ch);
    }
    const items = [o(''), o('Active Connections'), o(''), o(`  Proto  Local Address          Foreign Address        State           ${flags.has('o') ? 'PID' : ''}`.trimEnd())];
    const host = c.fs.host.toUpperCase();
    // NetBIOS binds 139 on each card's own address: an extra card (pivot.js) gets its own line after the first
    const list = [];
    const cards = cardsOf(c);
    for (const s of sockets(c)) {
        list.push(s);
        if (s.port === 139 && s.proto === 'tcp' && s.listen && !s.address.includes(':') && s.address !== '0.0.0.0') {
            for (const card of cards) list.push({ ...s, address: card.address });
        }
    }
    for (const s of list) {
        if (!flags.has('a') && s.listen) continue;
        const v6 = s.address.includes(':');
        const local = `${v6 ? `[${s.address}]` : s.address}:${s.port}`;
        const foreign = s.peer ? `${s.peer.address}:${s.peer.port}` : s.proto === 'udp' ? '*:*' : flags.has('n') ? `${v6 ? '[::]' : '0.0.0.0'}:0` : `${host}:0`;
        const state = s.proto === 'udp' ? '' : s.listen ? 'LISTENING' : 'ESTABLISHED';
        items.push(o(`  ${s.proto.toUpperCase().padEnd(6)} ${local.padEnd(22)} ${foreign.padEnd(22)} ${state.padEnd(15)} ${flags.has('o') ? s.pid : ''}`.trimEnd()));
    }
    return R(items);
}

/** `systeminfo`'s rows and their fixed values, in the order Windows prints them. */
const WIN_SYS = Object.freeze({
    hostName: 'Host Name', osName: 'OS Name', osVersion: 'OS Version', maker: 'OS Manufacturer', config: 'OS Configuration',
    buildType: 'OS Build Type', owner: 'Registered Owner', org: 'Registered Organization', product: 'Product ID',
    installed: 'Original Install D\u0061te', boot: 'System Boot Time', sysMaker: 'System Manufacturer', model: 'System Model',
    type: 'System Type', processor: 'Processor(s)', bios: 'BIOS Version', winDir: 'Windows Directory', sysDir: 'System Directory',
    bootDevice: 'Boot Device', sysLocale: 'System Locale', inputLocale: 'Input Locale', zone: 'Time Zone',
    total: 'Total Physical Memory', avail: 'Available Physical Memory', vmax: 'Virtual Memory: Max Size',
    vavail: 'Virtual Memory: Available', vused: 'Virtual Memory: In Use', pageFile: 'Page File Location(s)', domain: 'Domain',
    logon: 'Logon Server', hotfix: 'Hotfix(s)', nic: 'Network Card(s)',
    os: 'Microsoft Windows <n> Pro', version: '10.0.<build> N/A Build <build>', microsoft: 'Microsoft Corporation',
    standalone: 'Standalone Workstation', free: 'Multiprocessor Free', na: 'N/A', productId: '00330-80000-<a>-AA<b>',
    qemu: 'QEMU', pc: 'Standard PC (i440FX + PIIX, 1996)', x64: 'x64-based PC', processors: '1 Processor(s) Installed.',
    cpu: '[01]: Intel64 Family 6 Model 85 Stepping 7 GenuineIntel ~<mhz> Mhz', seabios: 'SeaBIOS 1.16.2-1, 01/04/2014',
    windows: 'C:\\Windows', system32: 'C:\\Windows\\system32', volume: '\\Device\\HarddiskVolume1',
    locale: 'en-gb;English (United Kingdom)', london: '(UTC+00:00) Dublin, Edinburgh, Lisbon, London', mb: '<mb> MB',
    paging: 'C:\\pagefile.sys', workgroup: 'WORKGROUP', hotfixes: '<n> Hotfix(s) Installed.', kb: '[<i>]: KB<n>',
    nics: '<n> NIC(s) Installed.', adapter: '[<i>]: Red Hat VirtIO Ethernet Adapter<k>', connection: 'Connection Name: Ethernet<k>',
    dhcp: 'DHCP Enabled:    No', addresses: 'IP address(es)', address: '[01]: <address>'
});

function systeminfo(c) {
    const W = WIN_SYS;
    const seed = Number(c.fs.seed) >>> 0;
    const build = winBuild(c).split('.')[0];
    const boot = bootSec(c);
    const when = (date, time) => `${two(date.d)}/${two(date.mo)}/${date.y}, ${time}`;
    const b = boot === null ? null : stamp(boot);
    const at = /^(\d{4})-(\d\d)-(\d\d) (.+)$/.exec(c.facts.installed);
    // The memory the processes' figures are shares of; hand-made facts without one get a steady stand-in
    const m = c.facts.memory || { total: [4193848, 8387640, 16776824][seed % 3], free: 2000000, swapTotal: 1048576, swapFree: 1000000 };
    const mb = (kb) => fill(W.mb, { mb: thousands(Math.floor(kb / 1024)) });
    const net = netOf(c.fs);
    const cards = cardsOf(c);
    const host = c.fs.host.toUpperCase();
    const kbs = [0, 1, 2].map(i => 5011000 + ((seed >>> (i * 5)) % 9000) + i * 9000);
    const rows = [
        [W.hostName, host], [W.osName, fill(W.os, { n: Number(build) >= 22000 ? 11 : 10 })], [W.osVersion, fill(W.version, { build })],
        [W.maker, W.microsoft], [W.config, W.standalone], [W.buildType, W.free], [W.owner, c.fs.account], [W.org, W.na],
        [W.product, fill(W.productId, { a: 10000 + (seed % 89999), b: 100 + (seed % 899) })],
        [W.installed, at ? `${at[3]}/${at[2]}/${at[1]}, ${at[4]}` : W.na], [W.boot, b ? when(b, hhmmss(b)) : W.na],
        [W.sysMaker, W.qemu], [W.model, W.pc], [W.type, W.x64], [W.processor, W.processors],
        ['', fill(W.cpu, { mhz: [2100, 2400, 2600, 3000][seed % 4] })], [W.bios, W.seabios], [W.winDir, W.windows],
        [W.sysDir, W.system32], [W.bootDevice, W.volume], [W.sysLocale, W.locale], [W.inputLocale, W.locale], [W.zone, W.london],
        [W.total, mb(m.total)], [W.avail, mb(m.free)], [W.vmax, mb(m.total + m.swapTotal)], [W.vavail, mb(m.free + m.swapFree)],
        [W.vused, mb(m.total + m.swapTotal - m.free - m.swapFree)], [W.pageFile, W.paging], [W.domain, W.workgroup],
        [W.logon, `\\\\${host}`], [W.hotfix, fill(W.hotfixes, { n: kbs.length })],
        ...kbs.map((n, i) => ['', fill(W.kb, { i: two(i + 1), n })]),
        [W.nic, fill(W.nics, { n: 1 + cards.length })], ['', fill(W.adapter, { i: '01', k: '' })], ['', `      ${fill(W.connection, { k: '' })}`], ['', `      ${W.dhcp}`],
        ...(net.address ? [['', `      ${W.addresses}`], ['', `      ${fill(W.address, { address: net.address })}`]] : []),
        // each extra card (pivot.js) as Windows lists a second adapter: #2, Ethernet 2
        ...cards.flatMap((card, i) => [['', fill(W.adapter, { i: two(i + 2), k: ` #${i + 2}` })], ['', `      ${fill(W.connection, { k: ` ${i + 2}` })}`],
            ['', `      ${W.dhcp}`], ['', `      ${W.addresses}`], ['', `      ${fill(W.address, { address: card.address })}`]])
    ];
    return withCards(cards, ['', ...rows.map(([k, v]) => `${(k ? `${k}:` : '').padEnd(27)}${v}`)]);
}

const WELL_KNOWN = Object.freeze({
    Everyone: ['Well-known group', 'S-1-1-0'], 'BUILTIN\\Users': ['Alias', 'S-1-5-32-545'], 'BUILTIN\\Administrators': ['Alias', 'S-1-5-32-544'],
    'BUILTIN\\Remote Desktop Users': ['Alias', 'S-1-5-32-555'], 'BUILTIN\\Remote Management Users': ['Alias', 'S-1-5-32-580'],
    'NT AUTHORITY\\INTERACTIVE': ['Well-known group', 'S-1-5-4'], 'NT AUTHORITY\\NETWORK': ['Well-known group', 'S-1-5-2'],
    'NT AUTHORITY\\Authenticated Users': ['Well-known group', 'S-1-5-11'], 'NT AUTHORITY\\This Organization': ['Well-known group', 'S-1-5-15'],
    LOCAL: ['Well-known group', 'S-1-2-0'], 'Mandatory Label\\Medium Mandatory Level': ['Label', 'S-1-16-8192'],
    'Mandatory Label\\High Mandatory Level': ['Label', 'S-1-16-12288'], 'CONSOLE LOGON': ['Well-known group', 'S-1-2-1'],
    'NT AUTHORITY\\REMOTE INTERACTIVE LOGON': ['Well-known group', 'S-1-5-14'], 'NT AUTHORITY\\Local account': ['Well-known group', 'S-1-5-113'],
    'NT AUTHORITY\\Local account and member of Administrators group': ['Well-known group', 'S-1-5-114'],
    'NT AUTHORITY\\NTLM Authentication': ['Well-known group', 'S-1-5-64-10']
});
const PRIVS = Object.freeze([
    ['SeShutdownPrivilege', 'Shut down the system', 'Disabled'], ['SeChangeNotifyPrivilege', 'Bypass traverse checking', 'Enabled'],
    ['SeUndockPrivilege', 'Remove computer from docking station', 'Disabled'], ['SeIncreaseWorkingSetPrivilege', 'Increase a process working set', 'Disabled'],
    ['SeTimeZonePrivilege', 'Change the time zone', 'Disabled']
]);
/** The account's own groups (BUILTIN\\...), from the facts; `BUILTIN\\Users` when none are given. */
const winGroups = (c) => {
    const own = c.facts.groups.filter(g => /^BUILTIN\\/i.test(g));
    return own.length ? own : ['BUILTIN\\Users'];
};

/** `whoami /groups` in the order Windows prints a local account's token: the standard rows around its own groups. */
function tokenGroups(c) {
    const own = winGroups(c);
    const admin = own.some(g => /^BUILTIN\\Administrators$/i.test(g));
    const remote = c.facts.session?.signin === true;
    return ['Everyone', ...(admin ? ['NT AUTHORITY\\Local account and member of Administrators group'] : []), ...own,
        ...(remote ? ['NT AUTHORITY\\REMOTE INTERACTIVE LOGON'] : []), 'NT AUTHORITY\\INTERACTIVE', 'CONSOLE LOGON',
        'NT AUTHORITY\\Authenticated Users', 'NT AUTHORITY\\This Organization', 'NT AUTHORITY\\Local account', 'LOCAL',
        'NT AUTHORITY\\NTLM Authentication', `Mandatory Label\\${admin ? 'High' : 'Medium'} Mandatory Level`];
}
const userSid = (c) => `S-1-5-21-${1000000000 + (c.fs.seed % 900000000)}-${1000000000 + ((c.fs.seed >>> 3) % 900000000)}-${1000000000 + ((c.fs.seed >>> 7) % 900000000)}-${1001 + (c.fs.seed % 20)}`;

function whoamiWin(c, args) {
    const me = `${c.fs.host.toLowerCase()}\\${c.fs.account.toLowerCase()}`;
    const bad = args.find(a => !['/user', '/groups', '/priv', '/all'].includes(a.toLowerCase()));
    if (bad) return R([e(fill(WE.badArg, { x: clip(bad) })), e(fill(WE.usage, { cmd: 'WHOAMI' }))], 1);
    const want = new Set(args.map(a => a.toLowerCase()));
    if (!want.size) return R([o(me)]);
    const all = want.has('/all');
    const items = [];
    const table = (title, heads, widths, rows) => {
        items.push(o(''), o(title), o('-'.repeat(title.length)), o(''));
        items.push(o(heads.map((h, k) => h.padEnd(widths[k])).join(' ').trimEnd()));
        items.push(o(widths.map(x => '='.repeat(x)).join(' ')));
        rows.forEach(r => items.push(o(r.map((x, k) => x.padEnd(widths[k])).join(' ').trimEnd())));
    };
    if (all || want.has('/user')) { const sid = userSid(c); table('USER INFORMATION', ['User Name', 'SID'], [Math.max(9, me.length), sid.length], [[me, sid]]); }
    if (all || want.has('/groups')) {
        const rows = tokenGroups(c).map(g => {
            const [kind, sid] = has(WELL_KNOWN, g) ? WELL_KNOWN[g] : ['Alias', `S-1-5-32-${550 + (g.length % 30)}`];
            const owner = /^BUILTIN\\Administrators$/i.test(g) ? ', Group owner' : '';
            return [g, kind, sid, kind === 'Label' ? '' : `Mandatory group, Enabled by default, Enabled group${owner}`];
        });
        table('GROUP INFORMATION', ['Group Name', 'Type', 'SID', 'Attributes'], [Math.max(38, ...rows.map(r => r[0].length)), 16, 12, 50], rows);
    }
    if (all || want.has('/priv')) table('PRIVILEGES INFORMATION', ['Privilege Name', 'Description', 'State'], [29, 36, 8], PRIVS.map(p => [...p]));
    return R(items);
}

function setWin(c, args, vars) {
    const list = envLines(c, vars).sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1));
    if (!args.length) return R(list.map(o));
    const pre = args.join(' ');
    if (pre.includes('=')) return R([n(fill(NOTES.changes, { cmd: 'set' }))]);
    const got = list.filter(l => l.toLowerCase().startsWith(pre.toLowerCase()));
    return got.length ? R(got.map(o)) : R([e(`Environment variable ${clip(pre)} not defined`)], 1);
}

function tree(c, args) {
    const files = args.some(a => /^\/f$/i.test(a));
    const target = args.find(a => !a.startsWith('/')) ?? '.';
    const hit = resolvePath(c.fs, c.cwd, target);
    if (!hit.node?.dir) return R([e(`Invalid path - ${clip(target).toUpperCase()}`)], 1);
    const items = [o(WE.treeHead), o(fill(WE.treeSerial, { serial: serialOf(c.fs.seed) })), o(displayPath(c.fs, hit.path).toUpperCase())];
    let any = false;
    const walk = (node, lead) => {
        if (shut(c, node)) return;
        const kids = sortNames(node.children);
        const dirs = kids.filter(k => k.dir);
        if (files) kids.filter(k => !k.dir).forEach(k => items.push(o(`${lead}${dirs.length ? '│   ' : '    '}${k.name}`)));
        dirs.forEach((k, i) => {
            any = true;
            const lastOne = i === dirs.length - 1;
            items.push(o(`${lead}${lastOne ? '└───' : '├───'}${k.name}`));
            if (items.length < MAX_FLOW) walk(k, `${lead}${lastOne ? '    ' : '│   '}`);
        });
    };
    walk(hit.node, '');
    if (!any) items.push(o(WE.noSub), o(''));
    return R(items);
}

function sortWin(c, args, input) {
    const reverse = args.some(a => /^\/r$/i.test(a));
    const files = args.filter(a => !a.startsWith('/'));
    let lines = input;
    if (files.length) { const f = winOpen(c, files[0]); if (f.err) return R([e(f.err)], 1); lines = f.lines; }
    if (!lines) return R([n(fill(NOTES.stdin, { cmd: 'sort' }))]);
    const sorted = lines.slice(0, MAX_FLOW).sort((a, b) => { const x = a.toLowerCase(); const y = b.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
    return R((reverse ? sorted.reverse() : sorted).map(o));
}

function schtasks(c, args) {
    const sub = (args[0] || '').toLowerCase();
    if (sub && sub !== '/query') return R([n(fill(NOTES.changes, { cmd: 'schtasks' }))], 1);
    if (!c.facts.cron.length) return R([o(WE.noTasks)]);
    const items = [o(''), o('Folder: \\'), o(`${'TaskName'.padEnd(40)} ${'Next Run Time'.padEnd(22)} Status`), o(`${'='.repeat(40)} ${'='.repeat(22)} ${'='.repeat(15)}`)];
    c.facts.cron.forEach(t => items.push(o(`${t.slice(0, 40).padEnd(40)} ${'N/A'.padEnd(22)} Ready`)));
    return R(items);
}

function net(c, args) {
    const sub = (args[0] || '').toLowerCase();
    if (sub !== 'user' && sub !== 'users') return R([n(fill(NOTES.changes, { cmd: 'net' }))], 1);
    const name = args[1];
    if (!name) return R([n(NOTES.netUser)]);
    if (args.length > 2) return R([n(fill(NOTES.changes, { cmd: 'net user' }))], 1);
    if (name.toLowerCase() !== c.fs.account.toLowerCase()) return R([e(WE.netNoUser), e(''), e(WE.netHelp), e('')], 2);
    const groups = winGroups(c).map(g => `*${g.replace(/^BUILTIN\\/i, '')}`.padEnd(22));
    const rows = [
        ['User name', c.fs.account], ['Full Name', ''], ['Comment', ''], ["User's comment", ''], ['Country/region code', '000 (System Default)'],
        ['Account active', 'Yes'], ['Account expires', 'Never'], null, ['Workstations allowed', 'All'], ['Logon script', ''], ['User profile', ''],
        ['Home directory', ''], null, ['Local Group Memberships', groups.join('').trimEnd()], ['Global Group memberships', '*None']
    ];
    return R([...rows.map(r => o(r ? `${r[0].padEnd(29)}${r[1]}`.trimEnd() : '')), o(WE.netDone), o('')]);
}

// ---------------------------------------------------------------------------------------------
// The player's own box (the `$` prompt)
// ---------------------------------------------------------------------------------------------

export const BOX_USER = 'agent';
// [pid, ppid, user, tty, stat, cpu time, vsz, rss, command]
const BOX_PROCS = Object.freeze([
    [1, 0, 'root', '?', 'Ss', '0:01', 168140, 11808, '/sbin/init'],
    [214, 1, 'root', '?', 'Ss', '0:00', 33100, 9984, '/lib/systemd/systemd-journald'],
    [241, 1, 'root', '?', 'Ss', '0:00', 25480, 6272, '/lib/systemd/systemd-udevd'],
    [612, 1, 'agent', 'pts/0', 'Ss', '0:00', 8672, 5248, 'bash']
]);

/**
 * `whoami`, `pwd`, `ps` and `ip` on the player's own box, printed by the code a session's shell uses:
 * `{ lines, notes }`. `address` and `prefix` are what the console's address book gives the player ('' and
 * null with no network). The card's hardware address is the one a neighbour's ARP cache holds (pivot.js).
 */
export function boxTool(name, args, { address = '', prefix = null, iface = 'eth0' } = {}) {
    const seed = hostSeed({ id: `player|${address}` });
    const mac = address ? `52:54:00:${[16, 8, 0].map(s => ((seed >>> s) & 255).toString(16).padStart(2, '0')).join(':')}` : '';
    const c = {
        fs: { system: 'linux', user: BOX_USER, address, prefix, mac, seed },
        facts: {
            processes: BOX_PROCS.map(([pid, ppid, user, tty, stat, time, vsz, rss, command]) =>
                ({ pid, ppid, user, tty, stat, time, vsz, rss, command, cpu: 0, mem: 0.1, start: '08:14' })),
            logins: [], session: { tty: 'pts/0', pid: 612 }
        }
    };
    if (name === 'whoami' && args.length && !args[0].startsWith('-')) {
        return { lines: [`whoami: extra operand '${args[0].slice(0, 20)}'`, "Try 'whoami --help' for more information."], notes: [] };
    }
    const r = name === 'ip' ? ipAddr(c, args) : name === 'ps' ? ps(c, args)
        : R([o(name === 'whoami' ? BOX_USER : `/home/${BOX_USER}`)]);
    const rename = (t) => (iface === 'eth0' ? t : t.replace(/\beth0\b/g, iface));
    return { lines: r.items.filter(i => i.k !== 'n').map(i => rename(i.text)), notes: r.items.filter(i => i.k === 'n').map(i => i.text) };
}

// ---------------------------------------------------------------------------------------------
// which, date and where
// ---------------------------------------------------------------------------------------------

/** Full paths of the programs that are running. */
const runningPaths = (c) => c.facts.processes.map(p => txt(p.command).split(' ')[0]).filter(Boolean);

/** `which name...`: the first place on PATH the tree or the process list has it. */
function which(c, args, vars = {}) {
    const names = args.filter(a => !a.startsWith('-'));
    const path = (c.facts.env.find(([k]) => k === 'PATH')?.[1] || txt(vars.PATH) || '/usr/local/bin:/usr/bin:/bin').split(':');
    const running = runningPaths(c);
    const find1 = (name) => {
        if (name.includes('/')) return resolvePath(c.fs, c.cwd, name).node?.dir === false && running.includes(name) ? name : null;
        for (const dirName of path) {
            const full = `${dirName}/${name}`;
            const node = resolvePath(c.fs, c.cwd, full).node;
            if ((node && !node.dir) || running.includes(full)) return full;
        }
        return null;
    };
    const found = names.map(find1);
    return R(found.filter(Boolean).map(o), names.length && found.every(Boolean) ? 0 : 1);
}

// ---------------------------------------------------------------------------------------------
// The machine's addresses and version: `ip a`, `ipconfig` and `ver`, from the session's own fs
// ---------------------------------------------------------------------------------------------

const IP_USAGE = 'Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }';
const IP_OTHER = "<cmd> isn't part of this console. Type help for what is.";
const IP_NO_DEVICE = 'Device "<dev>" does not exist.';
const IP_GARBAGE = 'Error: either "dev" is duplicate, or "<x>" is a garbage.';
const IP_LINES = Object.freeze([
    '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN',
    '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00',
    '    inet 127.0.0.1/8 scope host lo',
    '       valid_lft forever preferred_lft forever',
    '    inet6 ::1/128 scope host',
    '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP',
    '    link/ether <mac> brd ff:ff:ff:ff:ff:ff',
    '    inet <address>/<prefix> scope global eth0',
    '    inet <address>/<prefix> brd <broadcast> scope global eth0',
    '    inet6 <address>/<prefix> scope global',
    '    inet6 <address>/64 scope link'
]);
const LFT = IP_LINES[3];
const WIN_IP = Object.freeze({
    head: 'Windows IP Configuration',
    hostName: '   Host Name . . . . . . . . . . . . : <host>',
    dnsSuffix: '   Primary Dns Suffix  . . . . . . . :',
    nodeType: '   Node Type . . . . . . . . . . . . : Hybrid',
    routing: '   IP Routing Enabled. . . . . . . . : No',
    wins: '   WINS Proxy Enabled. . . . . . . . : No',
    adapter: 'Ethernet adapter Ethernet:',
    adapterN: 'Ethernet adapter Ethernet <k>:',
    descriptionN: '   Description . . . . . . . . . . . : Red Hat VirtIO Ethernet Adapter #<k>',
    suffix: '   Connection-specific DNS Suffix  . :',
    description: '   Description . . . . . . . . . . . : Red Hat VirtIO Ethernet Adapter',
    physical: '   Physical Address. . . . . . . . . : <mac>',
    dhcp: '   DHCP Enabled. . . . . . . . . . . : No',
    auto: '   Autoconfiguration Enabled . . . . : Yes',
    linkLocal: '   Link-local IPv6 Address . . . . . : <address>',
    ipv4: '   IPv4 Address. . . . . . . . . . . : <address>',
    ipv6: '   IPv6 Address. . . . . . . . . . . : <address>',
    mask: '   Subnet Mask . . . . . . . . . . . : <mask>',
    gateway: '   Default Gateway . . . . . . . . . : <gateway>',
    dns: '   DNS Servers . . . . . . . . . . . : <gateway>',
    netbios: '   NetBIOS over Tcpip. . . . . . . . : Enabled',
    bad: 'Error: unrecognized or incomplete command line.',
    ver: 'Microsoft Windows [Version <version>]'
});
/** The retail build when the machine gives none. */
const WIN_BUILD = '19045.3803';

const dotted = (v) => [24, 16, 8, 0].map(s => Math.floor(v / 2 ** s) % 256).join('.');
const isMac = (m) => typeof m === 'string' && /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/.test(m);

/** The eth0 facts: address, prefix (the caller's, else 24 or 64), mac, and on IPv4 the mask, broadcast and gateway (the network's .1). */
function netOf(fs) {
    const address = typeof fs?.address === 'string' ? fs.address : '';
    const v6 = address.includes(':');
    const v4n = address && !v6 ? ipv4(address) : null;
    const prefix = Number.isInteger(fs?.prefix) && fs.prefix >= 1 && fs.prefix <= (v6 ? 128 : 32) ? fs.prefix : (v6 ? 64 : 24);
    const net = { address: v6 || v4n !== null ? address : '', v6, prefix, mac: isMac(fs?.mac) ? fs.mac : '' };
    if (v4n !== null) {
        const size = 2 ** (32 - prefix);
        const base = v4n - (v4n % size);
        net.mask = dotted(2 ** 32 - size);
        if (prefix <= 30) {
            net.broadcast = dotted(base + size - 1);
            if (base + 1 !== v4n) net.gateway = dotted(base + 1);
        }
    }
    if (net.mac) {
        // The link-local address the kernel makes from the hardware address (modified EUI-64)
        const b = net.mac.split(':').map(x => parseInt(x, 16));
        const g = [((b[0] ^ 2) << 8) | b[1], (b[2] << 8) | 0xff, 0xfe00 | b[3], (b[4] << 8) | b[5]];
        // fe80:0:0:0 then the four groups, with leading zero groups folded into the `::` as RFC 5952 writes it
        while (g.length && g[0] === 0) g.shift();
        net.linkLocal = `fe80::${g.map(x => x.toString(16)).join(':')}`;
    }
    return net;
}

/** The host's extra network cards (pivot.js), from the shell's hook; [] when the shell gives none. */
const cardsOf = (c) => {
    try { return typeof c.links === 'function' ? c.links() : []; } catch (err) { return []; }
};
/**
 * Lines, then our note about a second card when there is one: held by the shell (session-shell.js runPipeline) and
 * shown after the last stage only when a printed line shows a card (its address, or its device name).
 */
const withCards = (cards, lines, status = 0) => {
    const text = cards.length ? pivot.pivotNote(cards) : null;
    const held = text ? [{ k: 'pivot', text, marks: cards.flatMap(card => [card.address, card.iface]) }] : [];
    return R([...lines.map(o), ...held], status);
};

function ipAddr(c, all) {
    // options before the object: -4 keeps the IPv4 lines (the only family routed here), -6 is left out
    let v4 = false;
    let k = 0;
    for (; k < all.length && /^-/.test(all[k]); k++) {
        if (all[k] === '-4') v4 = true;
        else return R([n(fill(IP_OTHER, { cmd: clip(`ip ${all[k]}`) }))], 1);
    }
    const args = all.slice(k);
    const [obj, sub] = args;
    if (obj === undefined) return R([e(IP_USAGE)], 255);
    if (['r', 'ro', 'rou', 'rout', 'route'].includes(obj)) {
        const cards = cardsOf(c);
        if ((sub === undefined || sub === 'show' || sub === 'list') && args.length <= 2) return withCards(cards, pivot.ipRouteLines(netOf(c.fs), cards));
        if (['add', 'a', 'del', 'delete', 'd', 'flush', 'f', 'change', 'replace', 'append'].includes(sub)) return R([n(fill(NOTES.routes, { cmd: 'ip route' }))], 1);
        if (sub === 'get' || sub === 'g') {
            const uid = c.fs.user === 'root' ? 0 : c.fs.uid;
            const r = pivot.ipRouteGetLines(netOf(c.fs), cards, args[2], uid);
            return r.error ? R([e(r.error)], 1) : withCards(cards, r.lines);
        }
        return R([n(fill(IP_OTHER, { cmd: clip(`ip route ${sub}`) }))], 1);
    }
    if (['l', 'li', 'lin', 'link'].includes(obj) && (sub === undefined || sub === 'show' || sub === 'list')) {
        // the devices as `ip a` has them, with no addresses: the head line and the link line
        const rest = args.slice(2);
        if (rest[0] === 'dev') rest.shift();
        const cards = cardsOf(c);
        const blocks = ipBlocks(c, cards).filter(b => !rest.length || b.dev === rest[0]);
        if (rest.length && !blocks.length) return R([e(fill(IP_NO_DEVICE, { dev: clip(rest[0]) }))], 1);
        return withCards(cards, blocks.flatMap(b => b.lines.filter(l => /^\d+: |^ {4}link\//.test(l))));
    }
    if (!['a', 'ad', 'add', 'addr', 'address'].includes(obj) || !(sub === undefined || sub === 'show' || sub === 'list')) {
        return R([n(fill(IP_OTHER, { cmd: clip(`ip ${obj}`) }))], 1);
    }
    // `ip a show [dev] <device>`: that device's lines only; a name no card has is the real tool's error
    const rest = args.slice(2);
    if (rest[0] === 'dev') rest.shift();
    if (rest.length > 1) return R([e(fill(IP_GARBAGE, { x: clip(rest[1]) }))], 1);
    const cards = cardsOf(c);
    const blocks = ipBlocks(c, cards).map(b => (v4 ? { ...b, lines: ipv4Only(b.lines) } : b));
    if (rest.length) {
        const one = blocks.find(b => b.dev === rest[0]);
        if (!one) return R([e(fill(IP_NO_DEVICE, { dev: clip(rest[0]) }))], 1);
        return withCards(cards, one.lines);
    }
    return withCards(cards, blocks.flatMap(b => b.lines));
}

/** `ip -4 a`: the head and inet lines of each device, each with its lifetime line. */
function ipv4Only(lines) {
    const out = [];
    lines.forEach((l, i) => {
        if (/^\d+: /.test(l)) out.push(l);
        else if (/^ {4}inet /.test(l)) out.push(l, ...(lines[i + 1] === LFT ? [LFT] : []));
    });
    return out;
}

/** `ip a`'s lines per device, in index order: `[{ dev, lines }]` (lo, eth0, then the extra cards). */
function ipBlocks(c, cards) {
    const net = netOf(c.fs);
    const eth = [IP_LINES[5]];
    if (net.mac) eth.push(fill(IP_LINES[6], { mac: net.mac }));
    if (net.address && !net.v6) eth.push(fill(IP_LINES[net.broadcast ? 8 : 7], net), LFT);
    if (net.address && net.v6) eth.push(fill(IP_LINES[9], net), LFT);
    if (net.linkLocal) eth.push(fill(IP_LINES[10], { address: net.linkLocal }), LFT);
    const blocks = [{ dev: 'lo', lines: [...IP_LINES.slice(0, 5), LFT] }, { dev: 'eth0', lines: eth }];
    for (const line of pivot.ipCardLines(cards)) {
        const head = /^\d+: ([^:]+):/.exec(line);
        if (head) blocks.push({ dev: head[1], lines: [] });
        blocks[blocks.length - 1].lines.push(line);
    }
    return blocks;
}

/** `hostname` with an option: `-I` prints every address the machine holds (eth0's, then each card's), as the real tool does. */
export function hostnameTool(c, args, upper = false) {
    const name = upper ? String(c.fs.host).toUpperCase() : String(c.fs.host);
    if (args[0] !== '-I' || args.length > 1) return R([o(name)]);
    const net = netOf(c.fs);
    const all = [...(net.address ? [net.address] : []), ...cardsOf(c).map(card => card.address)];
    return withCards(cardsOf(c), all.length ? [`${all.join(' ')} `] : ['']);
}

const ROUTE_USAGE = Object.freeze([
    'Usage: route [-nNvee] [-FC] [<AF>]           List kernel routing tables',
    '       route [-v] [-FC] {add|del|flush} ...  Modify routing table for AF.',
    '',
    '       route {-h|--help} [<AF>]              Detailed usage syntax for specified AF.',
    '       route {-V|--version}                  Display version/author and exit.'
]);

/** `route` and `route -n` on Linux (net-tools): the kernel table. Changing a route is left out; any other word is the usage. */
function routeLinux(c, args) {
    const flags = args.filter(a => a.startsWith('-'));
    const words = args.filter(a => !a.startsWith('-'));
    if (words.length) {
        return ['add', 'del', 'flush'].includes(words[0]) ? R([n(fill(NOTES.routes, { cmd: 'route' }))], 1) : R(ROUTE_USAGE.map(l => e(l)), 4);
    }
    const bad = flags.find(f => !['-n', '-e', '-v', '-4', '--numeric'].includes(f));
    if (bad) return usageErr('route', 'badOption', bad.replace(/^-+/, '').slice(0, 1));
    const cards = cardsOf(c);
    const numeric = flags.includes('-n') || flags.includes('--numeric');
    return withCards(cards, pivot.kernelRouteLines(netOf(c.fs), cards, numeric, flags.includes('-e')));
}

/** `ifconfig [-a] [iface]`: the cards as net-tools prints them. Setting an address is left out. */
function ifconfig(c, args) {
    const rest = args.filter(a => a !== '-a' && a !== '-s');
    if (rest.length > 1) return R([n(fill(NOTES.changes, { cmd: 'ifconfig' }))], 1);
    const cards = cardsOf(c);
    const short = args.includes('-s');
    const r = (short ? pivot.ifconfigShortLines : pivot.ifconfigLines)(netOf(c.fs), cards, c.fs.seed, rest.length ? rest[0] : null);
    if (r.error) return R([e(r.error)], 1);
    return withCards(cards, r.lines);
}

/** `route print` on Windows (`-4` for the IPv4 half); other forms change routes, or print the usage. */
function routeWin(c, args) {
    const words = args.map(a => a.toLowerCase());
    if (!words.length) return R(pivot.routeUsageLines().map(o), 1);
    if (words.includes('/?') || words.includes('-?')) return R(pivot.routeUsageLines().map(o));
    // switches before the command: -f, -p, -4, -6
    const command = words.find(w => !/^-[fp46]$/.test(w));
    if (['add', 'delete', 'change'].includes(command) || words.includes('-f')) return R([n(fill(NOTES.routes, { cmd: 'route' }))], 1);
    if (command !== 'print') return R(pivot.routeUsageLines().map(o), 1);
    const cards = cardsOf(c);
    const index = 3 + ((Number(c.fs.seed) >>> 0) % 14);
    return withCards(cards, pivot.routePrintLines(netOf(c.fs), cards, index, words.includes('-4')));
}

// `arp`: the neighbours the map already shows on this machine's networks (pivot.js arpNeighbours)
const ARP = Object.freeze({
    bsd: '? (<address>) at <mac> [ether] on <iface>',
    head: 'Address                  HWtype  HWaddress           Flags Mask            Iface',
    winIface: 'Interface: <address> --- 0x<index>',
    winHead: '  Internet Address      Physical Address      Type',
    winNone: 'No ARP Entries Found.',
    winUsage: 'Displays and modifies the IP-to-Physical address translation tables used by',
    winUsage2: 'address resolution protocol (ARP).',
    winUsage3: 'ARP -a [inet_addr] [-N if_addr] [-v]',
    dynamic: 'dynamic', static: 'static', badOpt: "arp: invalid option -- '<x>'", noEntry: '<address> (<address>) -- no entry'
});
const neighboursOf = (c) => {
    try { return typeof c.neighbours === 'function' ? c.neighbours() : []; } catch (err) { return []; }
};

/** `arp`, `arp -n`, `arp -a` on Linux (net-tools); -d and -s would change the cache. */
function arpLinux(c, args) {
    if (args.some(a => /^-[a-z]*[dsf]/.test(a) || a === '--delete' || a === '--set')) return R([n(fill(NOTES.changes, { cmd: 'arp' }))], 1);
    const bad = args.find(a => a.startsWith('-') && !/^-[aenv]+$/.test(a) && !/^--(all|numeric|verbose)$/.test(a));
    if (bad) return R([e(fill(ARP.badOpt, { x: clip(bad.replace(/^-+/, '').slice(0, 1)) }))], 255);
    const named = args.filter(a => !a.startsWith('-')).map(a => clip(a));
    const list = neighboursOf(c).filter(x => !named.length || named.includes(x.address));
    if (named.length && !list.length) return R(named.map(a => e(fill(ARP.noEntry, { address: a }))), 1);
    if (args.some(a => a === '--all' || (/^-[a-z]+$/.test(a) && a.includes('a')))) return R(list.map(x => o(fill(ARP.bsd, x))));
    if (!list.length) return R([]);
    return R([o(ARP.head), ...list.map(x => o(`${x.address.padEnd(25)}${'ether'.padEnd(8)}${x.mac.padEnd(20)}${'C'.padEnd(22)}${x.iface}`))]);
}

/** `arp -a` (or -g) on Windows: one block per card, the neighbours then the broadcast and multicast entries. */
function arpWin(c, args) {
    const words = args.map(a => a.toLowerCase().replace(/^\//, '-'));
    if (words.includes('-d') || words.includes('-s')) return R([n(fill(NOTES.changes, { cmd: 'arp' }))], 1);
    if (!words.some(w => w === '-a' || w === '-g')) return R([o(ARP.winUsage), o(ARP.winUsage2), o(''), o(ARP.winUsage3)], words.includes('-?') ? 0 : 1);
    const net = netOf(c.fs);
    const cards = cardsOf(c);
    const index = 3 + ((Number(c.fs.seed) >>> 0) % 14);
    const ifaces = [...(net.address && !net.v6 && net.broadcast ? [{ iface: 'eth0', address: net.address, broadcast: net.broadcast, index }] : []),
        ...cards.map((card, i) => ({ iface: card.iface, address: card.address, broadcast: card.broadcast, index: index + 2 + i }))];
    if (!ifaces.length) return R([o(ARP.winNone)], 1);
    const list = neighboursOf(c);
    const win = (mac) => mac.replace(/:/g, '-');
    const row = (address, mac, type) => o(`  ${address.padEnd(22)}${mac.padEnd(22)}${type}`);
    const lines = [];
    for (const f of ifaces) {
        lines.push(o(''), o(fill(ARP.winIface, { address: f.address, index: f.index.toString(16) })), o(ARP.winHead));
        for (const x of list.filter(x => x.iface === f.iface)) lines.push(row(x.address, win(x.mac), ARP.dynamic));
        lines.push(row(f.broadcast, 'ff-ff-ff-ff-ff-ff', ARP.static));
        for (const [m, mac] of [['224.0.0.22', '01-00-5e-00-00-16'], ['224.0.0.251', '01-00-5e-00-00-fb'], ['224.0.0.252', '01-00-5e-00-00-fc'],
            ['239.255.255.250', '01-00-5e-7f-ff-fa'], ['255.255.255.255', 'ff-ff-ff-ff-ff-ff']]) lines.push(row(m, mac, ARP.static));
    }
    return R(lines);
}

function ipconfig(c, args) {
    const all = args.length === 1 && args[0].toLowerCase() === '/all';
    if (args.length && !all) {
        const sw = args[0].toLowerCase();
        if (['/release', '/renew', '/flushdns', '/registerdns', '/setclassid'].includes(sw)) return R([n(fill(NOTES.changes, { cmd: 'ipconfig' }))], 1);
        return R([o(WIN_IP.bad)], 1);
    }
    const net = netOf(c.fs);
    const pref = all ? '(Preferred)' : '';
    const lines = ['', WIN_IP.head, ''];
    if (all) lines.push(fill(WIN_IP.hostName, { host: String(c.fs.host || '').split('.')[0].toUpperCase() }), WIN_IP.dnsSuffix, WIN_IP.nodeType, WIN_IP.routing, WIN_IP.wins);
    lines.push('', WIN_IP.adapter, '', WIN_IP.suffix);
    if (all) {
        lines.push(WIN_IP.description);
        if (net.mac) lines.push(fill(WIN_IP.physical, { mac: net.mac.toUpperCase().replace(/:/g, '-') }));
        lines.push(WIN_IP.dhcp, WIN_IP.auto);
    }
    if (net.v6 && net.address) lines.push(fill(WIN_IP.ipv6, { address: `${net.address}${pref}` }));
    const index = 3 + ((Number(c.fs.seed) >>> 0) % 14);
    if (net.linkLocal) lines.push(fill(WIN_IP.linkLocal, { address: `${net.linkLocal}%${index}${pref}` }));
    if (net.address && !net.v6) lines.push(fill(WIN_IP.ipv4, { address: `${net.address}${pref}` }), fill(WIN_IP.mask, net));
    lines.push(net.gateway ? fill(WIN_IP.gateway, net) : WIN_IP.gateway.replace(' <gateway>', ''));
    if (all) {
        if (net.gateway) lines.push(fill(WIN_IP.dns, net));
        lines.push(WIN_IP.netbios);
    }
    const cards = cardsOf(c);
    cards.forEach((card, i) => {
        lines.push('', fill(WIN_IP.adapterN, { k: i + 2 }), '', WIN_IP.suffix);
        if (all) lines.push(fill(WIN_IP.descriptionN, { k: i + 2 }), fill(WIN_IP.physical, { mac: card.mac.toUpperCase().replace(/:/g, '-') }), WIN_IP.dhcp, WIN_IP.auto);
        if (card.linkLocal) lines.push(fill(WIN_IP.linkLocal, { address: `${card.linkLocal}%${index + 2 + i}${pref}` }));
        lines.push(fill(WIN_IP.ipv4, { address: `${card.address}${pref}` }), fill(WIN_IP.mask, card), WIN_IP.gateway.replace(' <gateway>', ''));
        if (all) lines.push(WIN_IP.netbios);
    });
    return withCards(cards, lines);
}

/** `ver`: the one Windows build the machine carries (the same one setupapi and systeminfo print). */
const winBuild = (c) => c.facts?.build || WIN_BUILD;
const ver = (c) => R([o(''), o(fill(WIN_IP.ver, { version: `10.0.${winBuild(c)}` }))]);

const DATE_INVALID = "date: invalid date '<x>'";
const NO_CLOCK = '(this console has no time to read here)';

/** `date`, with the usual `+` formats, from `opts.env.when`. */
function date(c, args) {
    const bad = args.find(a => !a.startsWith('+') && a !== '-u' && a !== '--utc');
    if (bad) {
        if (bad === '-s' || bad.startsWith('--set')) return R([n(fill(NOTES.changes, { cmd: 'date -s' }))], 1);
        return bad.startsWith('-') ? usageErr('date', 'badOption', bad.replace(/^-+/, '').slice(0, 1)) : R([e(fill(DATE_INVALID, { x: clip(bad) }))], 1);
    }
    const now = clockOf(c.opts);
    if (now === null) return R([n(NO_CLOCK)], 1);
    const t = stamp(now);
    const zone = args.some(a => a === '-u' || a === '--utc') ? 'UTC' : /\s([A-Z]{2,5})$/.exec(String(c.opts?.env?.when ?? '').slice(0, 40))?.[1] ?? 'UTC';
    const fields = {
        Y: t.y, y: two(t.y % 100), m: two(t.mo), d: two(t.d), e: String(t.d).padStart(2), H: two(t.h), M: two(t.mi), S: two(t.s),
        a: t.dow, b: t.mon, Z: zone, F: `${t.y}-${two(t.mo)}-${two(t.d)}`, T: hhmmss(t), R: hhmm(t), s: now, '%': '%'
    };
    const format = args.find(a => a.startsWith('+'))?.slice(1) ?? '%a %e %b %T %Z %Y';
    return R([o(format.replace(/%(.)/g, (m, k) => (has(fields, k) ? String(fields[k]) : m)))]);
}

const WHERE_NONE = 'INFO: Could not find files for the given pattern(s).';
const WHERE_NO_DIR = 'ERROR: The system cannot find the file specified.';
const SYSTEM32 = 'C:\\Windows\\System32';
const SYSTEM32_EXES = Object.freeze(['attrib', 'certutil', 'cmd', 'curl', 'find', 'findstr', 'hostname', 'icacls', 'ipconfig', 'more',
    'mstsc', 'net', 'netsh', 'netstat', 'notepad', 'nslookup', 'ping', 'reg', 'runas', 'sc', 'schtasks', 'sort', 'systeminfo',
    'taskkill', 'tasklist', 'tracert', 'tree', 'where', 'whoami']);

/** `where name...`: the current folder, then the programs the system folders and the process list hold. */
function where(c, args) {
    const names = args.filter(a => !a.startsWith('/'));
    if (!names.length) return R([e(WE.syntax)], 2);
    const known = [
        ...SYSTEM32_EXES.map(x => `${SYSTEM32}\\${x}.exe`), `${SYSTEM32}\\wbem\\WMIC.exe`,
        `${SYSTEM32}\\WindowsPowerShell\\v1.0\\powershell.exe`, 'C:\\Windows\\explorer.exe', 'C:\\Windows\\notepad.exe',
        ...runningPaths(c).filter(p => /^[a-z]:\\.*\.exe$/i.test(p))
    ];
    const here = nodeAt(c.fs, c.cwd);
    const items = [];
    let status = 0;
    const lower = args.map(a => a.toLowerCase());
    const r = lower.indexOf('/r');
    if (r >= 0) {
        // `where /r <folder> <pattern>...`: every file under the folder whose name matches, by its full path
        const dir = args[r + 1];
        const pats = args.filter((a, k) => k !== r && k !== r + 1 && !a.startsWith('/'));
        if (dir === undefined || !pats.length) return R([e(WE.syntax)], 2);
        const hit = resolvePath(c.fs, c.cwd, dir);
        if (!hit.node || !hit.node.dir) return R([e(WHERE_NO_DIR)], 2);
        const walk = (path) => {
            if (items.length > MAX_FLOW) return;
            for (const kid of sortNames(nodeAt(c.fs, path).children)) {
                if (shut(c, kid)) continue;
                if (kid.dir) walk([...path, kid.name]);
                else if (pats.some(p => globMatch(p, kid.name, true) || (!/[.*?]/.test(p) && /\.(exe|bat|cmd|com)$/i.test(kid.name)
                    && kid.name.toLowerCase().replace(/\.[^.]+$/, '') === p.toLowerCase()))) {
                    items.push(o(`${displayPath(c.fs, path).replace(/\\$/, '')}\\${kid.name}`));
                }
            }
        };
        if (!shut(c, hit.node)) walk(hit.path);
        return items.length ? R(items, 0) : R([e(WHERE_NONE)], 1);
    }
    let missed = false;
    for (const name of names) {
        const want = name.toLowerCase();
        const isIt = (file) => file.toLowerCase() === want || file.toLowerCase() === `${want}.exe`;
        const hits = [
            ...(here?.children ?? []).filter(x => !x.dir && /\.(exe|bat|cmd|com)$/i.test(x.name) && isIt(x.name))
                .map(x => `${displayPath(c.fs, c.cwd).replace(/\\$/, '')}\\${x.name}`),
            ...known.filter(p => isIt(p.split('\\').pop()))
        ];
        const unique = hits.filter((p, i) => hits.findIndex(q => q.toLowerCase() === p.toLowerCase()) === i);
        if (unique.length) items.push(...unique.map(o));
        else { missed = true; status = 1; }
    }
    // One line for every pattern that found nothing, as where says it
    if (missed) items.push(e(WHERE_NONE));
    return R(items, status);
}

// ---------------------------------------------------------------------------------------------
// The tables
// ---------------------------------------------------------------------------------------------

/** Tools that change files or reach the network: one honest note, never "command not found". */
export const CHANGES = Object.freeze({
    linux: Object.freeze(['rm', 'rmdir', 'mv', 'cp', 'mkdir', 'touch', 'ln', 'chmod', 'chown', 'chgrp', 'wget', 'curl', 'ssh', 'scp',
        'sftp', 'ftp', 'telnet', 'nc', 'ncat', 'ping', 'vim', 'vi', 'nano', 'emacs', 'ed', 'python', 'python3', 'perl',
        'ruby', 'php', 'gcc', 'make', 'apt', 'apt-get', 'dpkg', 'tar', 'zip', 'unzip', 'gzip', 'gunzip', 'dd', 'tee', 'sed', 'awk',
        'kill', 'killall', 'pkill', 'systemctl', 'service', 'su', 'passwd', 'mount', 'umount', 'rsync', 'dig', 'nslookup',
        'host', 'traceroute', 'bash', 'sh', 'zsh', 'export', 'unset', 'alias', 'truncate', 'shred']),
    windows: Object.freeze(['copy', 'xcopy', 'robocopy', 'del', 'erase', 'move', 'ren', 'rename', 'mkdir', 'md', 'rmdir', 'rd',
        'notepad', 'ping', 'tracert', 'nslookup', 'curl', 'ssh', 'certutil', 'powershell', 'pwsh', 'attrib', 'icacls', 'runas',
        'taskkill', 'reg', 'sc', 'wmic', 'netsh', 'mstsc', 'start', 'cmd', 'bitsadmin', 'ftp', 'tftp'])
});

/** The tools, by system. Each reads `(c, args, input, stage, vars)`. */
export const TOOLS = Object.freeze({
    linux: Object.freeze({
        which: (c, a, i, st, vars) => which(c, a, vars),
        date: (c, a) => date(c, a),
        ls: (c, a, i, st) => ls(c, a, st),
        cat: (c, a, i) => cat(c, a, i),
        head: (c, a, i) => headTail(c, a, i, 'head'),
        tail: (c, a, i) => headTail(c, a, i, 'tail'),
        tac: (c, a, i) => tac(c, a, i),
        nl: (c, a, i) => nl(c, a, i),
        grep: (c, a, i) => grep(c, a, i),
        egrep: (c, a, i) => grep(c, ['-E', ...a], i),
        fgrep: (c, a, i) => grep(c, ['-F', ...a], i),
        find: (c, a) => find(c, a),
        wc: (c, a, i) => wc(c, a, i),
        sort: (c, a, i) => sortTool(c, a, i),
        uniq: (c, a, i) => uniq(c, a, i),
        cut: (c, a, i) => cut(c, a, i),
        file: (c, a) => fileTool(c, a),
        less: (c, a, i) => pager(c, a, i, 'less'),
        more: (c, a, i) => pager(c, a, i, 'more'),
        basename: (c, a) => baseDir(a, 'basename'),
        dirname: (c, a) => baseDir(a, 'dirname'),
        id: (c, a) => id(c, a),
        groups: (c) => R([o(groupList(c).join(' '))]),
        ps: (c, a) => ps(c, a),
        ss: (c, a) => ss(c, a),
        netstat: (c, a) => netstatLinux(c, a),
        df: (c, a) => df(c, a),
        env: (c, a, i, st, vars) => R(envLines(c, vars).map(o)),
        printenv: (c, a, i, st, vars) => {
            const lines = envLines(c, vars);
            if (!a.length) return R(lines.map(o));
            const got = a.map(k => lines.find(l => l.startsWith(`${k}=`))).filter(Boolean).map(l => l.slice(l.indexOf('=') + 1));
            return R(got.map(o), got.length === a.length ? 0 : 1);
        },
        last: (c) => last(c),
        w: (c) => w(c),
        who: (c) => who(c),
        users: (c) => R(signedIn(c).length ? [o(signedIn(c).map(l => l.user).join(' '))] : []),
        uptime: (c) => R([o(upText(c))]),
        free: (c, a) => free(c, a),
        sudo: (c, a) => sudo(c, a),
        crontab: (c, a) => crontab(c, a),
        man: (c, a) => man(c, a),
        ip: (c, a) => ipAddr(c, a),
        route: (c, a) => routeLinux(c, a),
        arp: (c, a) => arpLinux(c, a),
        ifconfig: (c, a) => ifconfig(c, a)
    }),
    windows: Object.freeze({
        where: (c, a) => where(c, a),
        dir: (c, a) => dir(c, a),
        type: (c, a) => type(c, a),
        more: (c, a, i) => more(c, a, i),
        find: (c, a, i, st) => winFind(c, a, i, st),
        findstr: (c, a, i) => findstr(c, a, i),
        tasklist: (c, a) => tasklist(c, a),
        netstat: (c, a) => netstatWin(c, a),
        systeminfo: (c) => systeminfo(c),
        whoami: (c, a) => whoamiWin(c, a),
        set: (c, a, i, st, vars) => setWin(c, a, vars),
        tree: (c, a) => tree(c, a),
        sort: (c, a, i) => sortWin(c, a, i),
        schtasks: (c, a) => schtasks(c, a),
        net: (c, a) => net(c, a),
        ipconfig: (c, a) => ipconfig(c, a),
        ver: (c) => ver(c),
        route: (c, a) => routeWin(c, a),
        arp: (c, a) => arpWin(c, a)
    })
});

/** Options offered by tab completion, per command. */
export const OPTIONS = Object.freeze({
    linux: Object.freeze({
        ls: ['-a', '-A', '-h', '-l', '-R', '-r', '-t', '-1', '--all'], cat: ['-n', '-A'], head: ['-c', '-n'], tail: ['-c', '-f', '-n'], nl: ['-b'],
        grep: ['-c', '-E', '-F', '-i', '-l', '-n', '-r', '-v'], find: ['-iname', '-maxdepth', '-mindepth', '-name', '-type'],
        wc: ['-c', '-l', '-w'], sort: ['-k', '-n', '-r', '-t', '-u'], uniq: ['-c', '-d', '-u'], cut: ['-c', '-d', '-f'],
        ps: ['-ef', 'aux'], ss: ['-tulpn', '-a', '-l', '-n', '-p', '-t', '-u'], netstat: ['-tulpn', '-a', '-l', '-n', '-p'],
        df: ['-h'], free: ['-h'], sudo: ['-l'], crontab: ['-l'], uname: ['-a', '-m', '-n', '-r', '-s'], id: ['-G', '-g', '-n', '-u'],
        ip: ['addr', 'route'], route: ['-n'], ifconfig: ['-a'], arp: ['-a', '-n']
    }),
    windows: Object.freeze({
        dir: ['/b'], find: ['/c', '/i', '/n', '/v'], findstr: ['/c:', '/i', '/n', '/s', '/v'], tasklist: ['/svc', '/v'],
        netstat: ['-ano', '-a', '-n', '-o'], whoami: ['/all', '/groups', '/priv', '/user'], tree: ['/f'], sort: ['/r'],
        schtasks: ['/query'], net: ['user'], ipconfig: ['/all'], route: ['print'], where: ['/r'], arp: ['-a']
    })
});

/** Every fixed string these tools can print. Strings with a `<...>` part are patterns. */
export const TEMPLATES = Object.freeze([
    DATE_INVALID, NO_CLOCK, WHERE_NONE, WHERE_NO_DIR, IP_USAGE, IP_OTHER, ...IP_LINES, ...pivot.TEMPLATES, ...Object.values(WIN_IP), ...Object.values(WIN_SYS), ...Object.values(WIN_HOSTED),
    ...Object.values(NOTES), ...Object.values(ARP), ...Object.values(E), ...Object.values(WE), SYNTAX, EOF_QUOTE, EOF_END, CMD_UNEXPECTED,
    'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND', 'UID          PID    PPID  C STIME TTY          TIME CMD',
    '    PID TTY          TIME CMD', 'USER     TTY      FROM             LOGIN@   IDLE   JCPU   PCPU WHAT',
    'Active Internet connections (servers and established)', 'Active Internet connections (only servers)',
    'Active Internet connections (w/o servers)', 'Active Connections', 'wtmp begins <date>', 'still logged in', 'still running',
    'Matching Defaults entries for <user> on <host>:', 'User <user> may run the following commands on <host>:',
    'USER INFORMATION', 'GROUP INFORMATION', 'PRIVILEGES INFORMATION', ...PRIVS.flat(), ...Object.keys(WELL_KNOWN),
    ...Object.values(MAN).flatMap(m => m.slice(1)), 'NAME', 'SYNOPSIS', 'DESCRIPTION', 'User Commands', 'System Administration'
]);
