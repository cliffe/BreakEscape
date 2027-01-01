/**
 * CRACKER CONSOLE (HACK2 H4, part 1)
 * ==================================
 * Password cracking typed at the drop box prompt: `ls ~/loot`, `cat`, `head`, `tail` and `grep` on
 * the loot files, and `john` on a held hash. Output takes John the Ripper's (jumbo) shapes; each
 * outcome ends with one note of ours carrying what the cracker window says, no more.
 *
 * Pure: no DOM, no window, no storage, no clock. Every time is `nowMs` (epoch ms) passed in. The
 * server decides every result through POST /games/:id/crack; this module reuses the cracker window's
 * model (ops-cracker-model.js) for state, request and status, and only turns them into lines.
 *
 * The password never reaches this module's lines or state: an answer is cut down to its status
 * fields before the model sees it, and a cracked password shows as MASKED_SECRET.
 *
 * Lines are arrays of spans `{ text, cls? }` (scanner-output.js shape). Classes: 'bad', 'note'.
 * Every player-written or server-written word passes through cleanText, so it can't add a line.
 *
 * A saved list is a name and the fact ids behind its lines, held in page memory (`state.lists`).
 *
 * Entry points (each returns { state, lines } plus the fields named):
 *   createState({ rows, crackFacts, intelFacts, home, tzOffsetMin })     -> state
 *   adopt(state, { rows, crackFacts, intelFacts }, nowMs)                -> state   (keyring refresh)
 *   handles(words)                                                       -> boolean (is this line ours?)
 *   command(state, words, nowMs)      -> { state, lines, post, wait }    post: { hashId, seq, body } | null
 *   answer(state, hashId, seq, body, nowMs) -> { state, lines, wait, done }
 *   autoPost(state, hashId, nowMs)    -> { state, post } | null          (a running wait has ended)
 *   statusLines(state, nowMs)         -> lines                           (a key pressed during a run)
 *   abort(state, nowMs)               -> { state, lines }                (Ctrl+C or q during a run)
 * `wait` is the seconds a salted run has left (the server's figure), or null.
 */
import * as CM from '../../ops-cracker/ops-cracker-model.js';
import { refusalText } from '../ops-model.js';
import { cleanText } from './clean-text.js';

/** A held password is never printed: the same mask as framework-console.js's MASKED_SECRET. */
export const MASK = '********';
export const MAX_WORDS = CM.MAX_PICKS;
const WIDTH = 78;

/** Every fixed line or line pattern this module prints. `<name>` slots are filled with cleaned words. */
export const TEXT = Object.freeze({
    ENCODING: 'Using default input encoding: UTF-8',
    // sha512crypt: the usual Linux salted hash ($6$). NT: the usual unsalted hash a Windows PC keeps.
    LOADED_SALTED: 'Loaded 1 password hash (sha512crypt, crypt(3) $6$ [SHA512 256/256 AVX2 4x])',
    COST_SALTED: 'Cost 1 (iteration count) is 5000 for all loaded hashes',
    LOADED_FAST: 'Loaded 1 password hash (NT [MD4 256/256 AVX2 8x3])',
    PRESS: "Press 'q' or Ctrl-C to abort, almost any other key for status",
    BUILTIN: 'Proceeding with wordlist:/usr/share/john/password.lst',
    CRACKED_LINE: '<mask> (<user>)',
    STATUS: '<g>g <time> <pct>% (ETA: <eta>)',
    STATUS_NA: '<g>g <time> N/A',
    DONE: '<g>g <time> DONE (<date>)',
    USE_SHOW: 'Use the "--show" option to display all of the cracked passwords reliably',
    COMPLETED: 'Session completed.',
    ABORTED: 'Session aborted',
    NONE_LEFT: 'No password hashes left to crack (see FAQ)',
    NONE_LOADED: 'No password hashes loaded (see FAQ)',
    SHOW_LINE: '<user>:<mask>',
    SHOW_ONE: '1 password hash cracked, 0 left',
    SHOW_NONE: '0 password hashes cracked, 1 left',
    BANNER: 'John the Ripper 1.9.0-jumbo-1 OMP [linux-gnu 64-bit x86_64 AVX2 AC]',
    COPYRIGHT: 'Copyright (c) 1996-2019 by Solar Designer and others',
    USAGE: 'Usage: john [OPTIONS] [PASSWORD-FILES]',
    USE_HELP: 'Use --help to list all available options.',
    UNKNOWN_OPT: 'Unknown option: "<opt>"',
    STAT_MISSING: 'stat: <file>: No such file or directory',
    FOPEN_MISSING: 'fopen: <file>: No such file or directory',
    WORDLIST_EMPTY: 'Error, wordlist file is empty',
    RESTORE_MISSING: 'fopen: <home>/.john/john.rec: No such file or directory',
    CAT_MISSING: 'cat: <file>: No such file or directory',
    CAT_DIR: 'cat: <file>: Is a directory',
    HEAD_MISSING: "<cmd>: cannot open '<file>' for reading: No such file or directory",
    HEAD_DIR: "<cmd>: error reading '<file>': Is a directory",
    HEAD_BAD_N: "<cmd>: invalid number of lines: '<n>'",
    GREP_MISSING: 'grep: <file>: No such file or directory',
    GREP_DIR: 'grep: <file>: Is a directory',
    GREP_USAGE: 'Usage: grep [OPTION]... PATTERNS [FILE]...',
    GREP_NEEDS_ARG: "grep: option requires an argument -- 'e'",
    LS_MISSING: "ls: cannot access '<file>': No such file or directory",
    INVALID_OPT: "<cmd>: invalid option -- '<ch>'",
    TRY_HELP: "Try '<cmd> --help' for more information.",
    N_TOO_MANY: '<file> has <n> lines. Cut it to four with grep or head.',
    N_NOTHING_SENT: 'Nothing was sent.',
    N_EMPTY: 'That list is empty. Save some lines of intel.txt into it first.',
    N_INTEL_EMPTY: 'intel.txt is empty: learn about people here, or try john <file> alone.',
    N_NEXT_FACTS: 'Learn more about this person: intel.txt grows as you do.',
    N_NEXT_LIST: 'Try a different list of up to four lines.',
    N_MISSING: 'Type ls ~/loot to see the files you can use.',
    N_NO_ARGS: 'Give john a hash file, as in: john --wordlist=intel.txt <file>',
    N_NO_HASHES: 'You hold no hashes yet. Capture one first.',
    N_UNKNOWN_OPT: 'This john takes --wordlist=FILE, --format, --show and --restore.',
    N_ONE_HASH: 'Crack one hash at a time: name one .hash file.',
    N_NOT_HASH: 'That file holds no hash. Hash files end in .hash.',
    N_WORDLIST_KIND: 'Use intel.txt or a list you saved as the wordlist.',
    N_FORMAT: 'This hash is <fmt>. Leave out --format, or use --format=<fmt>.',
    N_ALREADY: 'This hash is already being cracked. Showing that run.',
    N_BUSY: 'john is already working on this hash. Wait for its answer.',
    N_WAIT: 'Working on it: about <s>s left. Press a key for status, Ctrl+C to stop.',
    N_LONG: 'This will take about <about>. You can close this and come back: it keeps running.',
    N_LONG_KEYS: 'Press a key for status, Ctrl+C to stop.',
    N_ABORT_WAIT: 'Back at the prompt. The crack goes on; john --restore shows it again.',
    N_BG_CRACKED: '<file> cracked while you were away. The password is in your keyring.',
    N_BG_DONE: '<file>: the crack finished. <outcome>',
    N_ABORT_FAST: 'Stopped. If it cracks, the password still goes to your keyring.',
    N_KEYRING: 'The password is now in your keyring.',
    N_IN_KEYRING: 'Cracked. The password is in your keyring.',
    N_NOT_CRACKED: 'Not cracked yet.',
    N_NO_RESTORE: 'There is no stopped crack to pick up.',
    N_SAVE_FACTS: 'Only lines from intel.txt or your saved lists can be saved here.',
    N_SAVE_NAME: 'Save lists in ~/loot with a plain name, such as short.txt.',
    N_SAVE_KEEP: '<file> is kept as it is. Save the list under another name.',
    N_SAVED: 'Saved as <file>: <n> lines.',
    N_GREP_PLAIN: 'This grep looks for the text exactly as typed. ^ and * are not special.',
    N_STDIN: 'Name a file to read, as in: <cmd> intel.txt',
    N_PIPE: 'Pipes do not work here. Save a list with > and read that.',
    N_TAKES_GREP: 'Here grep takes -i, -v and -e, and files in ~/loot.',
    N_TAKES_LINES: 'Here <cmd> takes -n N, and files in ~/loot.',
    N_TAKES_CAT: 'Here cat takes files in ~/loot.',
    N_TAKES_LS: 'Here ls lists the names of the files in ~/loot.'
});

export const TEMPLATES = Object.freeze(Object.values(TEXT));

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;
const span = (text, cls) => (cls ? [{ text, cls }] : [{ text }]);
const note = (text) => span(text, 'note');
const bad = (text) => span(text, 'bad');
/** Fill `<slot>`s in one pass: a filled word is never read again for slots. Words are cleaned. */
const fill = (t, vars) => t.replace(/<(\w+)>/g, (m, k) => (Object.hasOwn(vars, k) ? cleanText(vars[k]) : m));
/** A typed or served name clipped for a note, so the note stays within the width. */
const clip = (v, n = 24) => { const s = cleanText(v); return s.length > n ? `${s.slice(0, n - 3)}...` : s; };

// ---------------------------------------------------------------------------------------------
// State

/** Only an own property: ids come from scenario keys. */
const own = (obj, k) => (isObj(obj) && Object.hasOwn(obj, k) ? obj[k] : undefined);

const hashRows = (rows) => (Array.isArray(rows) ? rows : []).filter(r => isObj(r) && isStr(r.id) && r.kind === 'hash');

const FINISHED = Object.freeze(['cracked', 'nomatch', 'needMoreFacts', 'infeasible']);

/** When a run finished (epoch ms), set once. Starting the hash again clears it. */
const withEnded = (ended, hashId, ms) => (Number.isFinite(own(ended, hashId)) ? ended : { ...ended, [hashId]: ms });

/** Returns { runs, ended }: a hash that finished elsewhere finished at the old run's deadline. */
function syncRuns(state, rows, crackFacts, intelFacts, nowMs) {
    let ended = state.ended;
    // fromEntries, so an id such as __proto__ becomes an own key
    const runs = Object.fromEntries(rows.map((row) => {
        const old = own(state.runs, row.id);
        // A wait whose time is over, on a row that no longer says running, was settled elsewhere
        const stale = old && !CM.isBusy(old) && CM.statusOf(old) === 'running' && Number.isFinite(old.deadline)
            && old.deadline <= nowMs && isStr(row.status) && row.status !== 'running';
        if (stale && FINISHED.includes(row.status)) ended = withEnded(ended, row.id, old.deadline);
        const base = stale ? { ...old, intelFacts, answer: null, refusal: null, deadline: null, autoPosted: false }
            : old ? { ...old, intelFacts } : CM.initialState({ row, crackFacts, intelFacts });
        return [row.id, CM.adoptRow(base, row, crackFacts, nowMs)];
    }));
    return { runs, ended };
}

export function createState({ rows = [], crackFacts = [], intelFacts = {}, home = '/home/kali', tzOffsetMin = 0 } = {}, nowMs = 0) {
    const s = {
        home: cleanText(home),
        tzOffsetMin: Number.isFinite(tzOffsetMin) ? tzOffsetMin : 0,
        crackFacts: Array.isArray(crackFacts) ? crackFacts.filter(isStr) : [],
        intelFacts: isObj(intelFacts) ? intelFacts : {},
        rows: hashRows(rows),
        lists: {},
        runs: {},
        started: {},
        ended: {},
        fg: null,
        restorable: null,
        finishedAway: [] // hashes that finished out of the foreground and have not been noted on screen
    };
    Object.assign(s, syncRuns(s, s.rows, s.crackFacts, s.intelFacts, nowMs));
    return s;
}

/** A keyring refresh: new rows, earned facts and labels. Saved lists keep their ids. */
export function adopt(state, { rows, crackFacts, intelFacts } = {}, nowMs = 0) {
    const next = {
        ...state,
        rows: rows === undefined ? state.rows : hashRows(rows),
        crackFacts: Array.isArray(crackFacts) ? crackFacts.filter(isStr) : state.crackFacts,
        intelFacts: isObj(intelFacts) ? intelFacts : state.intelFacts
    };
    Object.assign(next, syncRuns(next, next.rows, next.crackFacts, next.intelFacts, nowMs));
    if (next.fg && !own(next.runs, next.fg.hashId)) next.fg = null;
    if (next.restorable && !own(next.runs, next.restorable)) next.restorable = null;
    return next;
}

/** Only the status fields of a crack answer: any other field (a password included) is never read. */
function safeAnswer(a) {
    if (!isObj(a)) return a;
    const out = {};
    if (typeof a.success === 'boolean') out.success = a.success;
    for (const k of ['status', 'reason', 'why']) if (isStr(a[k])) out[k] = a[k];
    for (const k of ['missingCount', 'readyInSeconds', 'runs']) if (Number.isFinite(a[k])) out[k] = a[k];
    return out;
}

// ---------------------------------------------------------------------------------------------
// Files in ~/loot

const usernameOf = (row) => cleanText(isObj(row.account) && isStr(row.account.username) ? row.account.username : 'account');

/** A name safe to show as a file: letters, digits, dot, dash and underscore; never a leading dash or dot. */
function fileStem(v) {
    let s = cleanText(v).replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 32);
    if (/^[-.]/.test(s)) s = `_${s.slice(1)}`;
    return s || 'account';
}

/** One `<user>.hash` per held hash. Two for one name get -2, -3 in row id order, so names stay put. */
export function hashFiles(state) {
    const rows = [...state.rows].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const used = new Set();
    return rows.map(row => {
        const stem = fileStem(usernameOf(row));
        let name = `${stem}.hash`;
        for (let i = 2; used.has(name); i++) name = `${stem}-${i}.hash`;
        used.add(name);
        return { name, row };
    });
}

/** intel.txt: one earned fact's word per line, in the cracker window's order. */
export function intelLines(state) {
    return CM.chipsFor(state.crackFacts, state.intelFacts).map(c => ({ text: cleanText(c.label), id: c.id }));
}

const labelOf = (state, id) => {
    const f = state.intelFacts[id];
    return cleanText(isObj(f) && isStr(f.label) ? f.label : (isObj(f) && isStr(f.text) ? f.text : id));
};

/** Every file name in ~/loot, sorted as ls sorts them. */
export function lootNames(state) {
    const names = [...hashFiles(state).map(f => f.name), 'intel.txt', ...Object.keys(state.lists)];
    return names.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase(), 'en') || (a < b ? -1 : 1));
}

const DIR_WORDS = ['~/loot', '~/loot/', 'loot', 'loot/', '.', './'];

/** A path as typed to a name in ~/loot, '' for the folder itself, or null for anywhere else. */
function lootName(state, path) {
    const p = String(path ?? '');
    const homeLoot = `${state.home}/loot`;
    if (DIR_WORDS.includes(p) || p === homeLoot || p === `${homeLoot}/`) return '';
    for (const pre of ['~/loot/', `${homeLoot}/`, 'loot/', './']) if (p.startsWith(pre)) return p.slice(pre.length);
    return p.includes('/') ? null : p;
}

/** The file a path names: { kind: 'dir' | 'hash' | 'intel' | 'list', name, lines: [{ text, id? }], row? } or null. */
function openFile(state, path) {
    const name = lootName(state, path);
    if (name === null) return null;
    if (name === '') return { kind: 'dir', name, lines: [] };
    if (name === 'intel.txt') return { kind: 'intel', name, lines: intelLines(state) };
    if (Object.hasOwn(state.lists, name)) {
        return { kind: 'list', name, lines: state.lists[name].map(id => ({ text: labelOf(state, id), id })) };
    }
    const h = hashFiles(state).find(f => f.name === name);
    if (h) return { kind: 'hash', name, row: h.row, lines: [{ text: `${usernameOf(h.row)}:${cleanText(CM.groupToken(h.row.token))}` }] };
    return null;
}

// ---------------------------------------------------------------------------------------------
// Shell verbs: ls, cat, head, tail, grep

const SHELL_VERBS = Object.freeze(['ls', 'cat', 'head', 'tail', 'grep']);

/** Whether a line (as words) is one this module answers. `ls` only when it names ~/loot or a file in it. */
export function handles(words) {
    const w = Array.isArray(words) ? words.map(String) : [];
    if (!w.length) return false;
    if (w[0] === 'john' || ['cat', 'head', 'tail', 'grep'].includes(w[0])) return true;
    return w[0] === 'ls' && w.slice(1).some(a => /(^|\/)loot(\/|$)/.test(a) || /\.(hash|txt)$/.test(a));
}

/** Split off `> file` / `>> file` (also `>file`). Returns { args, out: { name, append } | null, error }. */
function splitRedirect(args) {
    const rest = [];
    let out = null;
    // bash needs no space before a redirect: word>file is a word and then >file
    args = args.flatMap((a) => {
        const at = a.indexOf('>');
        return at > 0 ? [a.slice(0, at), a.slice(at)] : [a];
    });
    for (let i = 0; i < args.length; i++) {
        const m = /^(>>?)(.*)$/.exec(args[i]);
        if (!m) { rest.push(args[i]); continue; }
        const target = m[2] || args[i + 1];
        if (!m[2]) i++;
        if (target === undefined) return { error: true };
        out = { name: target, append: m[1] === '>>' };
    }
    return { args: rest, out };
}

const result = (state, lines) => ({ state, lines, post: null, wait: null });

/** Save printed lines as a list, or say why not. `printed` are { text, id? }. */
function saveList(state, out, printed) {
    const name = lootName(state, out.name);
    if (name === null || name === '' || !/^[A-Za-z0-9_][A-Za-z0-9._-]{0,39}$/.test(name)) return result(state, [note(TEXT.N_SAVE_NAME)]);
    if (name === 'intel.txt' || name.endsWith('.hash')) return result(state, [note(fill(TEXT.N_SAVE_KEEP, { file: clip(name) }))]);
    if (printed.some(p => !isStr(p.id))) return result(state, [note(TEXT.N_SAVE_FACTS)]);
    const before = out.append && Object.hasOwn(state.lists, name) ? state.lists[name] : [];
    const ids = [...before, ...printed.map(p => p.id)];
    const next = { ...state, lists: { ...state.lists, [name]: ids } };
    return result(next, [note(fill(TEXT.N_SAVED, { file: clip(name), n: String(ids.length) }))]);
}

function wrapNames(names) {
    const rows = [];
    for (const n of names) {
        if (rows.length && rows[rows.length - 1].length + 2 + n.length <= WIDTH) rows[rows.length - 1] += `  ${n}`;
        else rows.push(n);
    }
    return rows;
}

function ls(state, args) {
    let one = false;
    let plainNote = false;
    const paths = [];
    for (const a of args) {
        if (a.startsWith('-') && a.length > 1) {
            for (const ch of a.slice(1)) {
                if (ch === '1') one = true;
                else if ('la'.includes(ch)) plainNote = true;
                else return result(state, [bad(fill(TEXT.INVALID_OPT, { cmd: 'ls', ch })), span(fill(TEXT.TRY_HELP, { cmd: 'ls' })), note(TEXT.N_TAKES_LS)]);
            }
        } else paths.push(a);
    }
    const lines = [];
    for (const p of paths.length ? paths : ['~/loot']) {
        const f = openFile(state, p);
        if (!f) { lines.push(bad(fill(TEXT.LS_MISSING, { file: p }))); continue; }
        if (f.kind !== 'dir') { lines.push(span(cleanText(p))); continue; }
        const names = lootNames(state);
        (one ? names : wrapNames(names)).forEach(n => lines.push(span(n)));
    }
    if (plainNote) lines.push(note(TEXT.N_TAKES_LS));
    return result(state, lines);
}

/** Read the files a reader names. Returns { printed: [{ text, id? }], errors: lines }. */
function readAll(state, files, missingText, dirText, cmd) {
    const printed = [];
    const errors = [];
    for (const p of files) {
        const f = openFile(state, p);
        if (!f) errors.push(bad(fill(missingText, { cmd, file: p })));
        else if (f.kind === 'dir') errors.push(bad(fill(dirText, { cmd, file: p })));
        else printed.push(...f.lines.map(l => ({ ...l, file: f.name })));
    }
    return { printed, errors };
}

function finishReader(state, printed, errors, out, missing) {
    if (out && !errors.length) return saveList(state, out, printed);
    const lines = [...printed.map(p => span(p.prefix ? `${p.prefix}${p.text}` : p.text)), ...errors];
    if (missing) lines.push(note(TEXT.N_MISSING));
    return result(state, lines);
}

function cat(state, args, out) {
    const files = [];
    for (const a of args) {
        if (a.startsWith('-') && a.length > 1) {
            return result(state, [bad(fill(TEXT.INVALID_OPT, { cmd: 'cat', ch: a.replace(/^-+/, '').charAt(0) })), span(fill(TEXT.TRY_HELP, { cmd: 'cat' })), note(TEXT.N_TAKES_CAT)]);
        }
        files.push(a);
    }
    if (!files.length) return result(state, [note(fill(TEXT.N_STDIN, { cmd: 'cat' }))]);
    const { printed, errors } = readAll(state, files, TEXT.CAT_MISSING, TEXT.CAT_DIR, 'cat');
    return finishReader(state, printed, errors, out, errors.length > 0);
}

/** head / tail: -n N, -nN, -N, --lines=N; head -n -K (all but the last K), tail -n +K (from line K). */
function headTail(state, cmd, args, out) {
    let count = '10';
    const files = [];
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        let m;
        if (a === '-n') { if (args[i + 1] === undefined) return result(state, [bad(fill(TEXT.HEAD_BAD_N, { cmd, n: '' })), note(fill(TEXT.N_TAKES_LINES, { cmd }))]); count = args[++i]; }
        else if ((m = /^-n(.+)$/.exec(a)) || (m = /^--lines=(.*)$/.exec(a))) count = m[1];
        else if ((m = /^-(\d+)$/.exec(a))) count = m[1];
        else if (a.startsWith('-') && a.length > 1) {
            return result(state, [bad(fill(TEXT.INVALID_OPT, { cmd, ch: a.replace(/^-+/, '').charAt(0) })), span(fill(TEXT.TRY_HELP, { cmd })), note(fill(TEXT.N_TAKES_LINES, { cmd }))]);
        } else files.push(a);
    }
    const m = /^([+-]?)(\d{1,6})$/.exec(String(count));
    if (!m) return result(state, [bad(fill(TEXT.HEAD_BAD_N, { cmd, n: clip(count) })), note(fill(TEXT.N_TAKES_LINES, { cmd }))]);
    if (!files.length) return result(state, [note(fill(TEXT.N_STDIN, { cmd }))]);
    const n = Number(m[2]);
    const printed = [];
    const errors = [];
    for (const p of files) {
        const { printed: got, errors: err } = readAll(state, [p], TEXT.HEAD_MISSING, TEXT.HEAD_DIR, cmd);
        errors.push(...err);
        let pick;
        if (cmd === 'head') pick = m[1] === '-' ? got.slice(0, Math.max(0, got.length - n)) : got.slice(0, n);
        else pick = m[1] === '+' ? got.slice(Math.max(0, n - 1)) : (n === 0 ? [] : got.slice(-n));
        printed.push(...pick);
    }
    return finishReader(state, printed, errors, out, errors.length > 0);
}

/** grep [-i] [-v] [-e P]... [P] FILE...: plain text only, never a built pattern. */
function grep(state, args, out) {
    const patterns = [];
    let fold = false;
    let invert = false;
    const rest = [];
    let opts = true;
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (opts && a === '--') { opts = false; continue; }
        if (opts && a.startsWith('-') && a.length > 1) {
            const body = a.slice(1);
            for (let j = 0; j < body.length; j++) {
                const ch = body[j];
                if (ch === 'i') fold = true;
                else if (ch === 'v') invert = true;
                else if (ch === 'e') {
                    const val = body.slice(j + 1) || args[++i];
                    if (val === undefined) return result(state, [bad(TEXT.GREP_NEEDS_ARG), span(TEXT.GREP_USAGE), span(fill(TEXT.TRY_HELP, { cmd: 'grep' })), note(TEXT.N_TAKES_GREP)]);
                    patterns.push(val);
                    break;
                } else return result(state, [bad(fill(TEXT.INVALID_OPT, { cmd: 'grep', ch })), span(TEXT.GREP_USAGE), span(fill(TEXT.TRY_HELP, { cmd: 'grep' })), note(TEXT.N_TAKES_GREP)]);
            }
            continue;
        }
        rest.push(a);
    }
    if (!patterns.length) {
        if (!rest.length) return result(state, [span(TEXT.GREP_USAGE), span(fill(TEXT.TRY_HELP, { cmd: 'grep' })), note(TEXT.N_TAKES_GREP)]);
        patterns.push(rest.shift());
    }
    if (!rest.length) return result(state, [note(fill(TEXT.N_STDIN, { cmd: 'grep' }))]);
    const norm = (s) => (fold ? s.toLowerCase() : s);
    const wanted = patterns.map(p => norm(String(p)));
    const hits = (text) => wanted.some(p => norm(text).includes(p));
    const { printed, errors } = readAll(state, rest, TEXT.GREP_MISSING, TEXT.GREP_DIR, 'grep');
    const many = rest.length > 1;
    const kept = printed.filter(p => hits(p.text) !== invert).map(p => (many ? { ...p, prefix: `${p.file}:` } : p));
    const res = finishReader(state, kept, errors, out, errors.length > 0);
    if (patterns.some(p => /[\^$*.[\]\\+?(){}|]/.test(p))) res.lines.push(note(TEXT.N_GREP_PLAIN));
    return res;
}

// ---------------------------------------------------------------------------------------------
// john

const two = (n) => String(n).padStart(2, '0');
/** John's elapsed time: days, then HH:MM:SS. */
function elapsedText(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 86400)}:${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}
const local = (state, ms) => new Date(ms + state.tzOffsetMin * 60000);
const clockText = (state, ms) => { const d = local(state, ms); return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`; };
const dateText = (state, ms) => {
    const d = local(state, ms);
    return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
};
const sinceStart = (state, hashId, nowMs) => (Number.isFinite(own(state.started, hashId)) ? (nowMs - own(state.started, hashId)) / 1000 : 0);

function startLines(row, builtin) {
    const lines = [span(TEXT.ENCODING)];
    if (row.salted === true) lines.push(span(TEXT.LOADED_SALTED), span(TEXT.COST_SALTED));
    else lines.push(span(TEXT.LOADED_FAST));
    return { head: lines, press: [span(TEXT.PRESS), ...(builtin ? [span(TEXT.BUILTIN)] : [])] };
}

/** The status line at `nowMs` for the foreground run: percentage and ETA come only from the server's wait. */
export function statusLines(state, nowMs) {
    if (!state.fg) return [];
    const run = own(state.runs, state.fg.hashId);
    const time = elapsedText(sinceStart(state, state.fg.hashId, nowMs));
    const left = run ? CM.secondsLeft(run, nowMs) : null;
    const total = run && Number.isFinite(run.waitTotal) && run.waitTotal > 0 ? run.waitTotal : null;
    if (left === null || !total) return [span(fill(TEXT.STATUS_NA, { g: '0', time }))];
    const pct = (Math.min(1, Math.max(0, 1 - left / total)) * 100).toFixed(2);
    return [span(fill(TEXT.STATUS, { g: '0', time, pct, eta: clockText(state, nowMs + left * 1000) }))];
}

/** John's closing lines. The DONE line is left out when the finish time is not known. */
function doneLines(state, hashId, cracked, user) {
    const end = own(state.ended, hashId);
    const lines = [];
    if (cracked) lines.push(span(fill(TEXT.CRACKED_LINE, { mask: MASK.padEnd(16), user })));
    if (Number.isFinite(end)) {
        const time = elapsedText(sinceStart(state, hashId, end));
        lines.push(span(fill(TEXT.DONE, { g: cracked ? '1' : '0', time, date: dateText(state, end) })));
    }
    if (cracked) lines.push(span(TEXT.USE_SHOW));
    lines.push(span(TEXT.COMPLETED));
    return lines;
}

/** The note for a finished status: the cracker window's words for it. */
function outcomeNotes(run) {
    const st = CM.statusOf(run);
    const a = run.answer || {};
    if (st === 'cracked') return [note((Object.hasOwn(CM.CRACKED_WHY, a.why) && CM.CRACKED_WHY[a.why]) || CM.STATUS_TEXT.cracked), note(TEXT.N_KEYRING)];
    if (st === 'needMoreFacts') return [note(CM.missingText(a.missingCount)), note(TEXT.N_NEXT_FACTS)];
    if (st === 'nomatch') return [note(CM.STATUS_TEXT.nomatch), ...(run.listed ? [note(TEXT.N_NEXT_LIST)] : [])];
    if (st === 'infeasible') return [note(CM.STATUS_TEXT.infeasible)];
    return [note(refusalText('unknown_status'))];
}

/** Parse john's words. Returns { files, wordlist (string|null|true for the built-in list), format, show, restore, bad }. */
function parseJohn(args) {
    const opts = { files: [], wordlist: true, format: null, show: false, restore: false, bad: null };
    const NAMES = ['wordlist', 'format', 'show', 'restore'];
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (!(a.startsWith('-') && a.length > 1)) { opts.files.push(a); continue; }
        const body = a.replace(/^--?/, '');
        const cut = body.search(/[=:]/);
        const key = cut < 0 ? body : body.slice(0, cut);
        const val = cut < 0 ? null : body.slice(cut + 1);
        const found = key ? NAMES.filter(n => n.startsWith(key)) : [];
        if (found.length !== 1) { opts.bad = a; return opts; }
        const name = found[0];
        if (name === 'wordlist') {
            // jumbo: --wordlist alone is the built-in list; a value after a space is taken when a hash file follows it
            if (val !== null) opts.wordlist = val;
            else if (args[i + 1] !== undefined && !args[i + 1].startsWith('-') && args[i + 2] !== undefined) opts.wordlist = args[++i];
        } else if (name === 'format') opts.format = val !== null ? val : (args[++i] ?? '');
        else opts[name] = true;
    }
    return opts;
}

const FORMAT_NAMES = Object.freeze({ salted: ['sha512crypt', 'crypt'], fast: ['nt'] });

function usageLines(state) {
    const first = hashFiles(state)[0];
    return [span(TEXT.BANNER), span(TEXT.COPYRIGHT), span(''), span(TEXT.USAGE), span(''), span(TEXT.USE_HELP),
        note(first ? fill(TEXT.N_NO_ARGS, { file: clip(first.name, 20) }) : TEXT.N_NO_HASHES)];
}

/** A wait from this many seconds also says it keeps running with the console closed. */
const LONG_WAIT_S = 20;
const aboutText = (s) => (s >= 45 && s <= 75 ? 'a minute' : s <= 119 ? `${s} seconds` : `${Math.round(s / 60)} minutes`);
/** The note lines for a wait with `left` seconds to go. */
const waitNotes = (left) => (left < LONG_WAIT_S
    ? [note(fill(TEXT.N_WAIT, { s: String(left) }))]
    : [note(fill(TEXT.N_LONG, { about: aboutText(left) })), note(TEXT.N_LONG_KEYS)]);

/** Start (or pick up) a run on one hash. `ids` are the fact ids to send ([] for the built-in list or a pick-up). */
function startRun(state, file, ids, builtin, nowMs, { resume = false } = {}) {
    const hashId = file.row.id;
    let run = own(state.runs, hashId);
    const { head, press } = startLines(file.row, builtin);
    const user = usernameOf(file.row);
    const st = CM.statusOf(run);
    if (st === 'cracked') return result(state, [...head, span(TEXT.NONE_LEFT), note(TEXT.N_IN_KEYRING)]);
    const restorable = state.restorable === hashId ? null : state.restorable;
    if (st === 'infeasible') {
        // nothing runs: a run another console holds stays in front, and the old finish time stands
        return result({ ...state, restorable }, [...head, ...press, ...doneLines(state, hashId, false, user), ...outcomeNotes(run)]);
    }
    // a run that is picked up keeps the time it started
    let started = state.started;
    if (!((resume || st === 'running') && Number.isFinite(own(started, hashId)))) started = { ...started, [hashId]: nowMs };
    const { [hashId]: gone, ...ended } = state.ended;
    let next = { ...state, started, ended, fg: { hashId, user }, restorable };
    if (CM.isBusy(run)) return { state: next, lines: [...head, ...press, note(TEXT.N_BUSY)], post: null, wait: CM.secondsLeft(run, nowMs) };
    if (st === 'running') {
        const left = CM.secondsLeft(run, nowMs);
        if (left !== null && left > 0) return { state: next, lines: [...head, ...press, ...(resume ? waitNotes(left) : [note(TEXT.N_ALREADY)])], post: null, wait: left };
        // The wait is over (a reply was lost): send what was typed, as the window's Finish does
        let pickRun = { ...run, picks: ids.length ? [] : run.picks };
        for (const id of ids) pickRun = CM.togglePick(pickRun, id);
        const req = CM.buildRequest(pickRun);
        const lines = [...head, ...press];
        // autoPosted: this post stands in for the automatic one, which must not follow it with no facts
        next = { ...next, runs: { ...next.runs, [hashId]: { ...req.state, autoPosted: true, listed: ids.length > 0 } } };
        return { state: next, lines, post: { hashId, seq: req.seq, body: req.body }, wait: null };
    }
    run = { ...run, picks: [] };
    for (const id of ids) run = CM.togglePick(run, id);
    const req = CM.buildRequest(run);
    next = { ...next, runs: { ...next.runs, [hashId]: { ...req.state, listed: ids.length > 0 } } };
    return { state: next, lines: [...head, ...press], post: { hashId, seq: req.seq, body: req.body }, wait: null };
}

function john(state, args, nowMs) {
    const o = parseJohn(args);
    if (o.bad !== null) return result(state, [bad(fill(TEXT.UNKNOWN_OPT, { opt: clip(o.bad, 40) })), note(TEXT.N_UNKNOWN_OPT)]);
    if (o.restore) {
        const id = state.restorable;
        const over = id && own(state.runs, id);
        if (over && ['cracked', 'nomatch', 'needMoreFacts', 'infeasible'].includes(CM.statusOf(over))) {
            const file = hashFiles(state).find(h => h.row.id === id);
            return result({ ...state, restorable: null },
                [...doneLines(state, id, CM.statusOf(over) === 'cracked', usernameOf(file.row)), ...outcomeNotes(over)]);
        }
        const f = id && hashFiles(state).find(h => h.row.id === id);
        if (!f) return result(state, [bad(fill(TEXT.RESTORE_MISSING, { home: state.home })), note(TEXT.N_NO_RESTORE)]);
        return startRun(state, f, [], false, nowMs, { resume: true });
    }
    if (!o.files.length) return result(state, usageLines(state));
    if (o.files.length > 1) return result(state, [note(TEXT.N_ONE_HASH)]);
    const typed = o.files[0];
    const f = openFile(state, typed);
    if (!f) return result(state, [bad(fill(TEXT.STAT_MISSING, { file: clip(typed, 40) })), note(TEXT.N_MISSING)]);
    if (f.kind !== 'hash') return result(state, [span(TEXT.NONE_LOADED), note(TEXT.N_NOT_HASH)]);
    const salted = f.row.salted === true;
    if (o.format !== null && !FORMAT_NAMES[salted ? 'salted' : 'fast'].includes(String(o.format).toLowerCase())) {
        return result(state, [span(TEXT.NONE_LOADED), note(fill(TEXT.N_FORMAT, { fmt: salted ? 'sha512crypt' : 'NT' }))]);
    }
    if (o.show) {
        if (state.restorable === f.row.id && CM.statusOf(own(state.runs, f.row.id)) !== 'running') state = { ...state, restorable: null };
        const cracked = CM.statusOf(own(state.runs, f.row.id)) === 'cracked';
        const user = usernameOf(f.row);
        return result(state, cracked
            ? [span(fill(TEXT.SHOW_LINE, { user, mask: MASK })), span(''), span(TEXT.SHOW_ONE), note(TEXT.N_IN_KEYRING)]
            : [span(TEXT.SHOW_NONE), note(TEXT.N_NOT_CRACKED)]);
    }
    if (o.wordlist === true) return startRun(state, f, [], true, nowMs);
    const wl = openFile(state, o.wordlist);
    const { head } = startLines(f.row, false);
    if (!wl) return result(state, [...head, bad(fill(TEXT.FOPEN_MISSING, { file: clip(o.wordlist, 40) })), note(TEXT.N_MISSING)]);
    if (wl.kind !== 'intel' && wl.kind !== 'list') return result(state, [note(TEXT.N_WORDLIST_KIND)]);
    if (!wl.lines.length) return result(state, [...head, bad(TEXT.WORDLIST_EMPTY), note(wl.kind === 'intel' ? TEXT.N_INTEL_EMPTY : TEXT.N_EMPTY)]);
    if (wl.lines.length > MAX_WORDS) {
        return result(state, [note(fill(TEXT.N_TOO_MANY, { file: clip(wl.name), n: String(wl.lines.length) })), note(TEXT.N_NOTHING_SENT)]);
    }
    const ids = [...new Set(wl.lines.map(l => l.id).filter(isStr))];
    return startRun(state, f, ids, false, nowMs);
}

/** One typed line as words (the grammar's tokens). */
export function command(state, words, nowMs = 0) {
    const w = (Array.isArray(words) ? words : []).map(x => String(x ?? ''));
    const verb = w[0];
    if (w.some(x => x === '|' || x === '||' || x.includes('|'))) return result(state, [note(TEXT.N_PIPE)]);
    if (verb === 'john') return john(state, w.slice(1), nowMs);
    if (!SHELL_VERBS.includes(verb)) return result(state, []);
    const split = splitRedirect(w.slice(1));
    if (split.error) return result(state, [note(TEXT.N_SAVE_NAME)]);
    if (verb === 'ls') return ls(state, split.args);
    if (verb === 'cat') return cat(state, split.args, split.out);
    if (verb === 'grep') return grep(state, split.args, split.out);
    return headTail(state, verb, split.args, split.out);
}

function awayNote(state, hashId) {
    const run = own(state.runs, hashId);
    const file = clip(hashFiles(state).find(f => f.row.id === hashId)?.name || 'A hash', 40);
    const outcome = outcomeNotes(run)[0]?.[0]?.text || '';
    return note(fill(CM.statusOf(run) === 'cracked' ? TEXT.N_BG_CRACKED : TEXT.N_BG_DONE, { file, outcome }));
}

/** The note for one hash has been drawn. */
export const seenAway = (state, hashId) => ({ ...state, finishedAway: state.finishedAway.filter(id => id !== hashId) });

/** Notes not yet drawn (the console was shut when the answer came), each given once. */
export function takeAway(state) {
    const lines = state.finishedAway.filter(id => own(state.runs, id)).map(id => awayNote(state, id));
    return { state: { ...state, finishedAway: [] }, lines };
}

/** A crack answer (or a refusal body) for request `seq`. Lines only while the run is in the foreground. */
export function answer(state, hashId, seq, body, nowMs = 0) {
    const run = own(state.runs, hashId);
    if (!run) return { state, lines: [], wait: null, done: true };
    const took = CM.acceptAnswer(run, seq, safeAnswer(body), nowMs);
    let next = { ...state, runs: { ...state.runs, [hashId]: took } };
    const fg = state.fg && state.fg.hashId === hashId;
    if (took === run) return { state, lines: [], wait: null, done: false };
    const st = CM.statusOf(took);
    if (took.refusal) {
        if (!fg) return { state: next, lines: [], wait: null, done: true };
        const gone = took.refusal === 'not_found' || took.refusal === 'no_recipe';
        const text = took.refusal === 'not_found' ? CM.STATUS_TEXT.not_found : refusalText(took.refusal);
        return { state: { ...next, fg: null }, lines: [span(gone ? TEXT.NONE_LOADED : TEXT.ABORTED), note(text)], wait: null, done: true };
    }
    if (st === 'running') {
        const left = CM.secondsLeft(took, nowMs);
        if (!fg) return { state: next, lines: [], wait: left, done: false };
        return { state: next, lines: left > 0 ? waitNotes(left) : [], wait: left, done: false };
    }
    // finished: at the end of a wait that is over, else now (run still holds the deadline the answer clears)
    const endMs = Number.isFinite(run.deadline) && run.deadline <= nowMs ? run.deadline : nowMs;
    next = { ...next, ended: withEnded(next.ended, hashId, endMs) };
    // away from the prompt: one note, and --restore can still show the run
    if (!fg) {
        const away = { ...next, finishedAway: [...state.finishedAway.filter(id => id !== hashId), hashId] };
        return { state: away, lines: [awayNote(away, hashId)], wait: null, done: true };
    }
    if (state.restorable === hashId) next = { ...next, restorable: null };
    const user = state.fg.user;
    const lines = [...doneLines(next, hashId, st === 'cracked', user), ...outcomeNotes(took)];
    return { state: { ...next, fg: null }, lines, wait: null, done: true };
}

/** The one automatic post when a running wait ends (the window's rule): facts [], by buildRequest. */
export function autoPost(state, hashId, nowMs) {
    const run = own(state.runs, hashId);
    if (!run || !CM.shouldAutoPost(run, nowMs)) return null;
    const req = CM.buildRequest(run, { auto: true });
    return { state: { ...state, runs: { ...state.runs, [hashId]: req.state } }, post: { hashId, seq: req.seq, body: req.body } };
}

/** Ctrl+C or q: the status line, John's abort line, and where the crack stands. */
export function abort(state, nowMs = 0) {
    if (!state.fg) return { state, lines: [] };
    const hashId = state.fg.hashId;
    const run = own(state.runs, hashId);
    const waiting = run && CM.statusOf(run) === 'running';
    const lines = [...statusLines(state, nowMs), span(TEXT.ABORTED), note(waiting ? TEXT.N_ABORT_WAIT : TEXT.N_ABORT_FAST)];
    return { state: { ...state, fg: null, restorable: waiting ? hashId : state.restorable }, lines };
}
