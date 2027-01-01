/**
 * Looking round a signed-in PC from the Console (CONTRACT_LOOK.md). Pure: no DOM, no requests.
 *
 * A session's `look` puts the rule, files, modes and help text into the made-up machine. The commands that count as
 * a look are noted on the run's tracker (`fs.look`), and the terminal posts them. Nothing here is on unless the
 * shell's options carry `looked` (the mission has looking round); without it every command answers as before.
 */

export const VIAS = Object.freeze(['sudo', 'cron', 'perms', 'config']);
export const LOOK_NOTE = '(Something here looks out of place. It is on the list for this machine now.)';

const SHAPES = Object.freeze({ sudo: ['sudo_rule'], cron: ['root_job'], perms: ['service_perms', 'root_job'], config: ['settings'] });
const MAX_LINES = 8;
const MAX_TEXT = 200;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** One line of plain text: no control, bidi or zero-width characters. */
const text = (v) => (typeof v === 'string'
    ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, '').slice(0, MAX_TEXT) : '');
const textList = (v) => (Array.isArray(v) ? v.slice(0, MAX_LINES).map(text) : []);

/** The session's `look` list, keeping only known shapes and their own fields. */
export function cleanLooks(raw) {
    const out = [];
    for (const l of Array.isArray(raw) ? raw.slice(0, MAX_LINES) : []) {
        if (!isObj(l) || !VIAS.includes(l.via) || !SHAPES[l.via].includes(l.shape)) continue;
        if (l.shape === 'sudo_rule') out.push({ via: l.via, shape: l.shape, rule: text(l.rule), help: textList(l.help) });
        else if (l.shape === 'root_job') out.push({ via: l.via, shape: l.shape, file: text(l.file), job: text(l.job), script: text(l.script), mode: text(l.mode) });
        else if (l.shape === 'service_perms') out.push({ via: l.via, shape: l.shape, service: text(l.service), path: text(l.path), acl: text(l.acl) });
        else out.push({ via: l.via, shape: l.shape, file: text(l.file) });
    }
    return out;
}

/** A path's parts, from either system's writing of it. */
const partsOf = (path) => path.replace(/^[A-Za-z]:/, '').split(/[\\/]+/).filter(p => p && p !== '.' && p !== '..');

const same = (system, a, b) => (system === 'windows' ? a.toLowerCase() === b.toLowerCase() : a === b);

/** Put a file into the tree being built (before it is frozen), making the folders above it; the node, or null. */
function put(system, root, path, lines, owner = 'root', group = owner, mode = '-rw-r--r--') {
    const parts = partsOf(path);
    if (!parts.length) return null;
    let node = root;
    for (const name of parts.slice(0, -1)) {
        let next = node.children.find(c => same(system, c.name, name));
        if (!next) { next = { name, dir: true, children: [], owner: 'root', group: 'root', mode: 'drwxr-xr-x' }; node.children.push(next); }
        if (!next.dir || !Array.isArray(next.children)) return null;
        node = next;
    }
    const name = parts[parts.length - 1];
    const file = { name, dir: false, lines, owner, group, mode };
    const at = node.children.findIndex(c => same(system, c.name, name));
    if (at >= 0 && node.children[at].dir) return null;
    if (at >= 0) node.children[at] = file;
    else node.children.push(file);
    node.children.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return file;
}

/** The tool a sudo rule names: its path and name. */
function toolOf(rule) {
    const path = /(?:^|[\s:,])(\/[^\s,]+)/.exec(rule)?.[1] ?? null;
    return path ? { path, name: path.slice(path.lastIndexOf('/') + 1) } : null;
}

/**
 * The tracker for one run, with the session's `look` put into the machine. `opts.looked` (the vias already sent for
 * this PC) switches it on; `opts.localLines` are a found settings file's lines. Returns `{ tracker, facts }`.
 */
export function graftLook(system, root, facts, admin, opts) {
    if (!Array.isArray(opts?.looked)) return null;
    const looks = cleanLooks(opts.look);
    const t = { done: new Set(opts.looked), needs: new Set(), tool: null, help: [], script: null, scriptPath: null, service: null, config: null };
    const next = { ...facts };
    for (const l of looks) {
        if (l.shape === 'sudo_rule') {
            const tool = toolOf(l.rule);
            if (!admin) next.sudo = Object.freeze([l.rule]);
            if (tool && system === 'linux') {
                t.tool = tool;
                t.help = l.help;
                put(system, root, tool.path, [], 'root', 'root', '-rwxr-xr-x');
            }
        } else if (l.shape === 'root_job') {
            const [mode, owner, group] = l.mode.split(/\s+/);
            const body = system === 'windows' ? ['@echo off', 'rem run by a scheduled task'] : ['#!/bin/sh', '# run as root by a scheduled job'];
            t.script = put(system, root, l.script, body, owner || 'root', group || owner || 'root', /^-[rwxstST-]{9}$/.test(mode || '') ? mode : '-rwxr-xr-x');
            t.scriptPath = partsOf(l.script);
            if (system === 'windows') next.cron = Object.freeze([...(next.cron || []), l.job]);
            else put(system, root, l.file, ['SHELL=/bin/sh', l.job]);
        } else if (l.shape === 'service_perms') {
            t.script = put(system, root, l.path, [], 'root', 'root', '-rwxr-xr-x');
            t.scriptPath = partsOf(l.path);
            t.service = { name: l.service, path: l.path, acl: l.acl };
        } else if (l.shape === 'settings') {
            t.config = put(system, root, l.file, textList(opts.localLines));
        }
    }
    return { tracker: t, facts: Object.freeze(next) };
}

/** Note a look: sent once, so a via already sent is left alone. */
export function sawLook(fs, via) {
    const t = fs?.look;
    if (t && !t.done.has(via)) t.needs.add(via);
}

const inCron = (fs, path) => fs.system === 'linux' && path[0] === 'etc' && (path[1] === 'cron.d' || path[1] === 'crontab');

/** A file a tool has just read: the settings file, or one of the scheduled job files. */
export function sawFile(fs, node, path) {
    const t = fs?.look;
    if (!t || !node) return;
    if (node === t.config) sawLook(fs, 'config');
    if (Array.isArray(path) && inCron(fs, path)) sawLook(fs, 'cron');
}

const under = (fs, path, above) => above.length <= path.length && above.every((p, i) => same(fs.system, p, path[i]));
const windowsPath = (parts) => `C:\\${parts.join('\\')}`;

/** What `sc qc <service>` prints. */
const scConfig = (s) => ['[SC] QueryServiceConfig SUCCESS', '', `SERVICE_NAME: ${s.name}`,
    '        TYPE               : 10  WIN32_OWN_PROCESS', '        START_TYPE         : 2   AUTO_START',
    '        ERROR_CONTROL      : 1   NORMAL', `        BINARY_PATH_NAME   : ${s.path}`, '        LOAD_ORDER_GROUP   :',
    '        TAG                : 0', `        DISPLAY_NAME       : ${s.name}`, '        DEPENDENCIES       :',
    '        SERVICE_START_NAME : LocalSystem'];

/**
 * A command line as looking round sees it, before the shell's own tools run: notes the look, and answers the few
 * commands the machine's tools don't have (`{ lines, code }`), else null. `resolve(path)` is the shell's resolver.
 */
export function lookCommand(fs, cmd, args, resolve) {
    const t = fs?.look;
    if (!t) return null;
    const win = fs.system === 'windows';
    const name = win ? cmd.toLowerCase().replace(/\.exe$/, '') : cmd;
    const plain = args.filter(a => !(win ? a.startsWith('/') : a.startsWith('-')));
    if (!win) {
        if (name === 'sudo' && (args[0] === '-l' || args[0] === '--list')) sawLook(fs, 'sudo');
        if (name === 'crontab' && args.includes('-l')) sawLook(fs, 'cron');
        if (t.tool) {
            const words = name === 'sudo' ? args : [cmd, ...args];
            if (words[0] === t.tool.name || words[0] === t.tool.path) {
                const help = words.length === 1 ? name !== 'sudo' : words.includes('--help') || words.includes('-h');
                if (help) return { lines: [...t.help], code: 0 };
            }
        }
        if (name === 'ls' || name === 'find') {
            const hits = (plain.length ? plain : ['.']).map(resolve).filter(h => h && !h.error);
            if (name === 'ls') {
                if (hits.some(h => inCron(fs, h.path))) sawLook(fs, 'cron');
                const long = args.some(a => /^-[a-zA-Z]*l/.test(a));
                if (long && t.script && hits.some(h => h.node === t.script || h.node?.children?.includes(t.script))) sawLook(fs, 'perms');
            } else if (args.includes('-perm') || args.includes('-writable')) {
                const roots = resolveRoots(args, resolve);
                if (!t.scriptPath || roots.some(h => under(fs, t.scriptPath, h.path))) sawLook(fs, 'perms');
            }
        }
        return null;
    }
    if (name === 'schtasks' && (!args[0] || args[0].toLowerCase() === '/query')) sawLook(fs, 'cron');
    if (name === 'sc' && (args[0] || '').toLowerCase() === 'qc') {
        const s = t.service;
        const match = s && (args[1] || '').toLowerCase() === s.name.toLowerCase();
        if (match || !s) sawLook(fs, 'perms');
        if (match) return { lines: scConfig(s), code: 0 };
        return null;
    }
    if (name === 'icacls' && plain.length === 1 && args.length === 1) {
        const hit = resolve(plain[0]);
        if (!hit || hit.error || !hit.node) return null;
        const mine = t.scriptPath && hit.node === t.script;
        if (mine || !t.scriptPath) sawLook(fs, 'perms');
        const path = windowsPath(hit.path);
        const acl = ['NT AUTHORITY\\SYSTEM:(F)', 'BUILTIN\\Administrators:(F)',
            mine && t.service ? t.service.acl : (mine ? 'BUILTIN\\Users:(M)' : 'BUILTIN\\Users:(RX)')];
        const pad = ' '.repeat(path.length + 1);
        return { lines: [`${path} ${acl[2]}`, `${pad}${acl[0]}`, `${pad}${acl[1]}`, '', 'Successfully processed 1 files; Failed processing 0 files'], code: 0 };
    }
    return null;
}

/** `find`'s starting folders: the words before the first option. */
function resolveRoots(args, resolve) {
    const roots = [];
    for (const a of args) {
        if (/^[-(!]/.test(a)) break;
        roots.push(a);
    }
    return (roots.length ? roots : ['.']).map(resolve).filter(h => h && !h.error);
}

/** `find -perm MODE` (`-mode` all of these bits, `/mode` any, octal or `u+w`) and `-writable`. */
export function permTest(value) {
    const m = /^([-/]?)(?:([0-7]{3,4})|([ugoa]+)[+=]([rwxs]+))$/.exec(String(value ?? ''));
    if (!m) return null;
    let want = 0;
    if (m[2]) want = parseInt(m[2], 8);
    else {
        for (const who of m[3] === 'a' ? 'ugo' : m[3]) {
            const shift = who === 'u' ? 6 : who === 'g' ? 3 : 0;
            if (m[4].includes('r')) want |= 4 << shift;
            if (m[4].includes('w')) want |= 2 << shift;
            if (m[4].includes('x')) want |= 1 << shift;
            if (m[4].includes('s') && who !== 'o') want |= who === 'u' ? 0o4000 : 0o2000;
        }
    }
    return (node) => {
        const bits = bitsOf(node.mode);
        if (m[1] === '-') return (bits & want) === want;
        if (m[1] === '/') return (bits & want) !== 0;
        return bits === want;
    };
}

function bitsOf(mode) {
    const s = String(mode ?? '').slice(1, 10);
    let bits = 0;
    for (let i = 0; i < 9; i++) if (s[i] && !'-ST'.includes(s[i])) bits |= 1 << (8 - i);
    if ('sS'.includes(s[2] || '-')) bits |= 0o4000;
    if ('sS'.includes(s[5] || '-')) bits |= 0o2000;
    if ('tT'.includes(s[8] || '-')) bits |= 0o1000;
    return bits;
}

export function writableBy(node, user, groups) {
    if (user === 'root') return true;
    const bits = bitsOf(node.mode);
    if (node.owner === user) return (bits & 0o200) !== 0;
    if (groups.includes(node.group)) return (bits & 0o020) !== 0;
    return (bits & 0o002) !== 0;
}
