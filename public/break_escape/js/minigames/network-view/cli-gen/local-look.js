/**
 * Looking round a signed-in PC from the Console (CONTRACT_LOOK.md). Pure: no DOM, no requests.
 *
 * A session's `look` puts the rule, files, modes and help text into the made-up machine. The commands that count as
 * a look are noted on the run's tracker (`fs.look`), and the terminal posts them. Nothing here is on unless the
 * shell's options carry `looked` (the mission has looking round); without it every command answers as before.
 */

export const VIAS = Object.freeze(['sudo', 'cron', 'perms', 'config']);
export const LOOK_NOTE = '(Something here looks out of place. It is on the list for this machine now.)';

export const SHAPES = Object.freeze({ sudo: ['sudo_rule'], cron: ['root_job'], perms: ['service_perms', 'root_job'], config: ['settings'] });
const MAX_LINES = 8;
const MAX_TEXT = 200;
// As NetworkModel::LOOK_PATHS_MAX: the two must agree, or a path past the smaller one shows on the faulty PC alone
const MAX_PATHS = 24;

// What the Console says when a look finds nothing of its kind wrong: why that thing is fine
export const LOOK_FINE = Object.freeze({
    sudo: '(This account has no admin rules, which is how it should be.)',
    cron: '(The timed jobs are set up properly: only admin can change the scripts they run.)',
    perms: '(These are set up properly: only admin can change the programs that run as admin.)',
    config: '(This settings file is set up properly: there is no password in it.)'
});

/**
 * The LOOK_FINE lines for one answered look: `vias` the kinds it asked for, `doneBefore` those already looked at on
 * this PC, `looks` the session's `look` (its planted mistakes). Admin rules are a Linux look.
 */
export function fineLines(system, vias, doneBefore, looks) {
    const planted = cleanLooks(looks).map(l => l.shape);
    return VIAS.filter(v => vias.includes(v) && !doneBefore.includes(v) && !(v === 'sudo' && system === 'windows')
        && !SHAPES[v].some(shape => planted.includes(shape))).map(v => LOOK_FINE[v]);
}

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

const GROUPS = Object.freeze(['tools', 'jobs', 'services', 'settings']);

/**
 * The row's `lookPaths` for one system (the planted paths of the whole mission, the same on every sign-in PC):
 * `{ tools, jobs: [{ script, file }], services: [{ path, service }], settings }`, strings only, at most MAX_PATHS of each.
 */
export function cleanLookPaths(raw, system) {
    const mine = isObj(raw) && isObj(raw[system]) ? raw[system] : {};
    const out = {};
    for (const g of GROUPS) {
        const list = Array.isArray(mine[g]) ? mine[g].slice(0, MAX_PATHS) : [];
        if (g === 'jobs') out[g] = list.filter(isObj).map(j => ({ script: text(j.script), file: text(j.file) })).filter(j => j.script);
        else if (g === 'services') out[g] = list.filter(isObj).map(s => ({ path: text(s.path), service: text(s.service) })).filter(s => s.path);
        else out[g] = list.map(text).filter(Boolean);
    }
    return out;
}

/** Whether a path is written in full for this system (NetworkModel.look_path_system): only such a one has copies on the other PCs. */
const fullPath = (system, path) => (system === 'windows' ? /^[A-Za-z]:\\/ : /^\//).test(path);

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

/** A service's name as typed: a note after it, such as "(runs as ...)", is not part of it. */
const serviceName = (service) => service.replace(/\s+\(.*$/, '');

/**
 * The program file of a service: its own path, or, when a Windows path names the service's folder (no file ending on
 * its last part), a program in that folder named after the service.
 */
function serviceProgram(system, path, service) {
    const last = partsOf(path).pop() ?? '';
    if (system !== 'windows' || !last || /\.[A-Za-z0-9]{1,4}$/.test(last)) return path;
    return `${path.replace(/[\\/]+$/, '')}\\${serviceName(service).replace(/[^\w.-]/g, '') || last}.exe`;
}

/** The node at a path in the tree being built, or null. */
function nodeAt(system, root, path) {
    return partsOf(path).reduce((node, name) => node?.children?.find(c => same(system, c.name, name)) ?? null, root);
}

/** The tool a sudo rule names: its path and name. */
function toolOf(rule) {
    const path = /(?:^|[\s:,])(\/[^\s,]+)/.exec(rule)?.[1] ?? null;
    return path ? { path, name: path.slice(path.lastIndexOf('/') + 1) } : null;
}

// ---------------------------------------------------------------------------------------------
// The harmless files every PC has, so a clean PC and one with a mistake hold the same kinds of thing
// ---------------------------------------------------------------------------------------------

/** Made-up product names, none longer than 11 characters (a task's name column cuts at 40). */
const MADE_UP = Object.freeze(['quillstow', 'lanternby', 'mosswick', 'tallyfen', 'brindlepost', 'cobnutdesk', 'marlhatch', 'fernledger']);
/** A program file, as far as text goes. */
const PROGRAM = Object.freeze(['ELF']);
const SCRIPT = Object.freeze({ linux: Object.freeze(['#!/bin/sh', '# run as root by a scheduled job']),
    windows: Object.freeze(['@echo off', 'rem run by a scheduled task']) });

/** A number from the PC's seed and a purpose, the same every time. */
function draw(seed, salt) {
    let h = (seed >>> 0) ^ 0x811c9dc5;
    for (const ch of salt) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The three harmless things on a PC: a scheduled job run as admin whose script only admin can change, a program run
 * as admin that only admin can change, and an application's settings file with no password. Named from the PC's seed.
 */
export function harmlessFor(system, seed) {
    const first = draw(seed, 'job') % MADE_UP.length;
    const job = MADE_UP[first];
    const app = MADE_UP[(first + 1 + draw(seed, 'app') % (MADE_UP.length - 1)) % MADE_UP.length];
    const minute = draw(seed, 'minute') % 60;
    const hour = 6 + draw(seed, 'hour') % 12;
    if (system === 'windows') {
        const cap = (w) => w[0].toUpperCase() + w.slice(1);
        const script = `C:\\${cap(job)}\\tidy.cmd`;
        const path = `C:\\${cap(app)}\\${cap(app)}Svc.exe`;
        return {
            job: { script, line: `${script} (daily, SYSTEM)` },
            program: { name: cap(app), path },
            settings: { file: `C:\\ProgramData\\${cap(app)}\\${app}.ini`,
                lines: [`; ${cap(app)}: settings`, '[service]', 'workers=2', `log=C:\\ProgramData\\${cap(app)}\\logs`] }
        };
    }
    const script = `/opt/${job}/bin/${job}-tidy.sh`;
    return {
        job: { script, file: `/etc/cron.d/${job}`, line: `${minute} ${hour} * * * root ${script}` },
        program: { name: `${app}d`, path: `/opt/${app}/bin/${app}d` },
        settings: { file: `/etc/${app}/${app}.conf`,
            lines: [`# ${app}: settings`, 'listen = local', 'workers = 2', `log = /var/log/${app}/${app}.log`] }
    };
}

/**
 * The size a found-later settings file shows until it is read: that of a harmless settings file here, under a name
 * drawn from the PC's seed, and a few bytes either way, so its size says no more than theirs.
 */
function unreadSize(system, seed) {
    const like = harmlessFor(system, draw(seed, 'planted')).settings.lines;
    return like.reduce((s, l) => s + l.length + 1, 0) + draw(seed, 'planted size') % 5 - 2;
}

/** The program as a running process owned by the admin account, on a free process id. */
function withProcess(system, processes, seed, command) {
    const list = [...(processes || [])];
    const taken = new Set(list.map(p => p.pid));
    const win = system === 'windows';
    const step = win ? 4 : 1;
    let pid = (win ? 1200 : 300) + step * (draw(seed, 'pid') % 500);
    while (taken.has(pid)) pid += step;
    const parent = win ? list.find(p => p.command.endsWith('services.exe')) : list.find(p => p.pid === 1);
    const rss = 4000 + draw(seed, 'rss') % 12000;
    list.push(Object.freeze({ pid, ppid: parent?.pid ?? 1, user: win ? 'SYSTEM' : 'root', cpu: 0, mem: 0.1, vsz: rss * 3, rss,
        tty: win ? 'Services' : '?', stat: win ? 'Running' : 'Ss', start: parent?.start ?? '', time: '0:00', command }));
    return Object.freeze(list.sort((a, b) => a.pid - b.pid));
}

/** The product a planted path belongs to: the folder under `/opt`, `/etc`, `C:\` or `C:\ProgramData`. */
function productOf(system, parts) {
    const top = system === 'windows' && parts[0]?.toLowerCase() === 'programdata' ? 1 : system === 'linux' && ['opt', 'etc'].includes(parts[0]) ? 1 : 0;
    const name = parts.length > top + 1 ? parts[top] : parts[parts.length - 1].replace(/\.[^.]*$/, '');
    return name.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20) || 'app';
}

/**
 * Every planted path of the mission (`lookPaths`) that this PC has not got planted itself gets an ordinary copy
 * there: a program owned by root (755), a scheduled job running a script only root can change, a settings file with no
 * password (size as an unread planted one), and a service program only admins can change. So every PC of a system
 * lists the same names, and only a look tells a faulty PC from a clean one.
 */
function graftCopies(system, root, next, seed, t, looks, paths) {
    const win = system === 'windows';
    const key = (p) => { const k = partsOf(p).join('/'); return win ? k.toLowerCase() : k; };
    const planted = new Set(looks.flatMap(l => [l.file, l.script, l.path && serviceProgram(system, l.path, l.service), toolOf(l.rule ?? '')?.path]).filter(Boolean).map(key));
    const program = (path, lines) => {
        if (planted.has(key(path))) return null;
        const node = put(system, root, path, [...lines], 'root', 'root', '-rwxr-xr-x');
        if (node) { t.admin.add(node); t.adminPaths.push(partsOf(path)); }
        return node;
    };
    if (!win) for (const path of paths.tools) program(path, PROGRAM);
    for (const job of paths.jobs) {
        const made = program(job.script, SCRIPT[system]);
        if (win) {
            if (made) next.cron = Object.freeze([...(next.cron || []), `${job.script} (daily, SYSTEM)`]);
        } else if (job.file && !planted.has(key(job.file))) {
            const when = `${draw(seed, 'copy minute ' + job.script) % 60} ${6 + draw(seed, 'copy hour ' + job.script) % 12}`;
            put(system, root, job.file, ['SHELL=/bin/sh', `${when} * * * root ${job.script}`]);
        }
    }
    for (const { path: at, service } of paths.services) {
        const path = serviceProgram(system, at, service);
        if (!program(path, PROGRAM)) continue;
        if (path !== at) t.admin.add(nodeAt(system, root, at));
        const name = serviceName(service) || partsOf(path).pop().replace(/\.[^.]*$/, '');
        if (!t.services.some(s => s.name.toLowerCase() === name.toLowerCase())) t.services.push({ name, path, acl: null });
    }
    for (const path of paths.settings) {
        if (planted.has(key(path))) continue;
        const app = productOf(system, partsOf(path));
        const cap = app[0].toUpperCase() + app.slice(1);
        const lines = win ? [`; ${cap}: settings`, '[service]', 'workers=2', `log=C:\\ProgramData\\${cap}\\logs`]
            : [`# ${app}: settings`, 'listen = local', 'workers = 2', `log = /var/log/${app}/${app}.log`];
        const config = put(system, root, path, lines);
        if (config) { config.bytes = unreadSize(system, seed); t.configs.add(config); }
    }
}

/** Put the harmless files in, noting them beside any planted ones. */
function graftHarmless(system, root, facts, seed, t) {
    const h = harmlessFor(system, seed);
    const admin = (path, lines) => {
        const node = put(system, root, path, [...lines], 'root', 'root', '-rwxr-xr-x');
        if (node) { t.admin.add(node); t.adminPaths.push(partsOf(path)); }
    };
    admin(h.job.script, SCRIPT[system]);
    admin(h.program.path, PROGRAM);
    if (system === 'windows') {
        facts.cron = Object.freeze([...(facts.cron || []), h.job.line]);
        t.services.push({ name: h.program.name, path: h.program.path, acl: null });
    } else {
        put(system, root, h.job.file, ['SHELL=/bin/sh', h.job.line]);
    }
    facts.processes = withProcess(system, facts.processes, seed, h.program.path);
    const config = put(system, root, h.settings.file, h.settings.lines);
    if (config) t.configs.add(config);
}

/**
 * The tracker for one run, with the session's `look` put into the machine. `opts.looked` (the vias already sent for
 * this PC) switches it on; `opts.localLines` are a found settings file's lines; `opts.lookPaths` the row's planted
 * paths of the whole mission (copies go in at each). Returns `{ tracker, facts }`.
 */
export function graftLook(system, root, facts, admin, opts, seed = 0) {
    if (!Array.isArray(opts?.looked)) return null;
    const looks = cleanLooks(opts.look);
    const t = { done: new Set(opts.looked), needs: new Set(), tool: null, help: [],
        // What a planted Windows file's rights line for ordinary users says, by its node
        rights: new Map(),
        // Programs and scripts run as admin, services and application settings files: planted and harmless alike
        admin: new Set(), adminPaths: [], services: [], configs: new Set() };
    const runs = (node, path) => { if (node) { t.admin.add(node); t.adminPaths.push(partsOf(path)); } };
    const next = { ...facts };
    for (const l of looks) {
        // (a Windows job has no file of its own)
        const own = l.shape === 'root_job' && system === 'windows' ? [l.script] : [l.file, l.script, l.path];
        if (own.some(p => p && !fullPath(system, p))) continue;
        if (l.shape === 'sudo_rule') {
            const tool = toolOf(l.rule);
            if (!admin) next.sudo = Object.freeze([l.rule]);
            if (tool && system === 'linux') {
                t.tool = tool;
                t.help = l.help;
                runs(put(system, root, tool.path, [...PROGRAM], 'root', 'root', '-rwxr-xr-x'), tool.path);
            }
        } else if (l.shape === 'root_job') {
            const [mode, owner, group] = l.mode.split(/\s+/);
            const body = [...SCRIPT[system]];
            const script = put(system, root, l.script, body, owner || 'root', group || owner || 'root', /^-[rwxstST-]{9}$/.test(mode || '') ? mode : '-rwxr-xr-x');
            runs(script, l.script);
            if (script) t.rights.set(script, 'BUILTIN\\Users:(M)');
            if (system === 'windows') next.cron = Object.freeze([...(next.cron || []), l.job]);
            else put(system, root, l.file, ['SHELL=/bin/sh', l.job]);
        } else if (l.shape === 'service_perms') {
            const path = serviceProgram(system, l.path, l.service);
            const program = put(system, root, path, [...PROGRAM], 'root', 'root', '-rwxr-xr-x');
            runs(program, path);
            // Rights given on the folder reach the program in it
            if (program) t.rights.set(program, path === l.path ? l.acl : l.acl.replace(/\((?:OI|CI)\)/g, ''));
            const folder = program && path !== l.path ? nodeAt(system, root, l.path) : null;
            if (folder) { t.admin.add(folder); t.rights.set(folder, l.acl); }
            t.services.push({ name: serviceName(l.service), path, acl: l.acl });
        } else if (l.shape === 'settings') {
            const config = put(system, root, l.file, textList(opts.localLines));
            if (config) t.configs.add(config);
            // The size a harmless copy at this path shows, read or not; no lines yet: `unread` too, so that `file` and
            // `find -empty` treat it as text
            if (config) config.bytes = unreadSize(system, seed);
            if (config && !config.lines.length) config.unread = true;
        }
    }
    graftHarmless(system, root, next, seed, t);
    graftCopies(system, root, next, seed, t, looks, cleanLookPaths(opts.lookPaths, system));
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
    if (t.configs.has(node)) sawLook(fs, 'config');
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
        // A program run as admin, run by its path: the sudo rule's tool shows its help once the rule has been seen
        // (`sudo -l`), by itself or through sudo; before that, and for every other such program, a usage line alike
        const sudoSeen = t.done.has('sudo') || t.needs.has('sudo');
        if (t.tool && sudoSeen) {
            const words = name === 'sudo' ? args : [cmd, ...args];
            if (words[0] === t.tool.name || words[0] === t.tool.path) {
                const help = words.length === 1 ? name !== 'sudo' : words.includes('--help') || words.includes('-h');
                if (help) return { lines: [...t.help], code: 0 };
            }
        }
        const ran = cmd.includes('/') ? resolve(cmd) : null;
        if (ran && !ran.error && ran.node && t.admin.has(ran.node)) return { lines: [`Usage: ${ran.node.name} [options]`], code: 1 };
        if (name === 'ls' || name === 'find') {
            const hits = (plain.length ? plain : ['.']).map(resolve).filter(h => h && !h.error);
            const opts = args.filter(a => /^-/.test(a));
            if (name === 'ls') {
                // -R lists everything below: the job files, and every program's rights with -l
                const deep = opts.some(a => /^-[a-zA-Z]*R/.test(a) || a === '--recursive');
                const cronBelow = (h) => inCron(fs, h.path) || (deep && under(fs, ['etc', 'cron.d'], h.path));
                if (hits.some(cronBelow)) sawLook(fs, 'cron');
                const long = opts.some(a => /^-[a-zA-Z]*l/.test(a));
                const below = (h) => deep && t.adminPaths.some(p => under(fs, p, h.path));
                if (long && hits.some(h => t.admin.has(h.node) || h.node?.children?.some(k => t.admin.has(k)) || below(h))) sawLook(fs, 'perms');
            } else {
                const roots = resolveRoots(args, resolve);
                // find from at or above the job folder lists the job files, as `ls` of it does
                if (roots.some(h => inCron(fs, h.path) || under(fs, ['etc', 'cron.d'], h.path))) sawLook(fs, 'cron');
                if ((args.includes('-perm') || args.includes('-writable')) && t.adminPaths.some(p => roots.some(h => under(fs, p, h.path)))) sawLook(fs, 'perms');
            }
        }
        return null;
    }
    if (name === 'schtasks' && (!args[0] || args[0].toLowerCase() === '/query')) sawLook(fs, 'cron');
    if (name === 'sc' && (args[0] || '').toLowerCase() === 'qc') {
        const s = t.services.find(x => (args[1] || '').toLowerCase() === x.name.toLowerCase());
        if (!s) return null;
        sawLook(fs, 'perms');
        return { lines: scConfig(s), code: 0 };
    }
    if (name === 'icacls' && plain.length === 1 && args.length === 1) {
        const hit = resolve(plain[0]);
        if (!hit || hit.error || !hit.node) return null;
        if (t.admin.has(hit.node)) sawLook(fs, 'perms');
        const path = windowsPath(hit.path);
        // A folder's rights are passed on to what is in it
        const on = hit.node.dir ? '(OI)(CI)' : '';
        const acl = [`NT AUTHORITY\\SYSTEM:${on}(F)`, `BUILTIN\\Administrators:${on}(F)`,
            t.rights.get(hit.node) ?? `BUILTIN\\Users:${on}(RX)`];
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
