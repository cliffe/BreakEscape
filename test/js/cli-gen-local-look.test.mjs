// The harmless files of looking round: a clean PC and one with each kind of mistake hold the same kinds of file and
// post the same looks for the same commands.  Run with: node test/js/cli-gen-local-look.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../public/break_escape/js/minigames/network-view/cli-gen');
const load = (f) => import(pathToFileURL(join(dir, f)));
const SH = await load('session-shell.js');
const FS = await load('session-fs.js');
const LL = await load('local-look.js');

const PLANTED = {
    linux: {
        clean: null,
        sudo_rule: { via: 'sudo', shape: 'sudo_rule', rule: '(root) NOPASSWD: /opt/deskbook/bin/dbctl *', help: ['Usage: dbctl <command>'] },
        root_job: { via: 'cron', shape: 'root_job', file: '/etc/cron.d/rota', job: '*/5 * * * * root /opt/rota/sync.sh', script: '/opt/rota/sync.sh', mode: '-rwxrwxrwx root root' },
        service_perms: { via: 'perms', shape: 'service_perms', service: 'BookingSync (runs as root)', path: '/opt/deskbook/sync/syncd', acl: '' },
        settings: { via: 'config', shape: 'settings', file: '/etc/deskbook/deskbook.conf' }
    },
    windows: {
        clean: null,
        sudo_rule: { via: 'sudo', shape: 'sudo_rule', rule: '(root) NOPASSWD: /opt/deskbook/bin/dbctl *', help: [] },
        root_job: { via: 'cron', shape: 'root_job', file: 'unused', job: 'C:\\Rota\\sync.cmd (hourly)', script: 'C:\\Rota\\sync.cmd', mode: '-rwxrwxr-x root frontdesk' },
        service_perms: { via: 'perms', shape: 'service_perms', service: 'BookingSync (runs as LocalSystem)', path: 'C:\\Deskbook\\Sync\\sync.exe', acl: 'BUILTIN\\Users:(OI)(CI)(M)' },
        settings: { via: 'config', shape: 'settings', file: 'C:\\ProgramData\\Deskbook\\deskbook.ini' }
    }
};
const SYSTEMS = Object.keys(PLANTED);
const KINDS = Object.keys(PLANTED.linux);

const rowFor = (system, id = 'fd-desk-01') => ({ id, kind: 'pc', name: system === 'windows' ? 'Windows PC' : 'Linux PC',
    session: { username: 'sam', displayName: 'Sam' } });
const optsFor = (system, kind, looked = []) => ({ system, env: { when: '2027-01-11 10:30:00' }, session: { opened: 'signin' },
    look: PLANTED[system][kind] ? [PLANTED[system][kind]] : [], looked });
const run = (system, kind, line, looked) => SH.run(line, {}, rowFor(system), null, optsFor(system, kind, looked));
/** The looks a command posts. */
const posted = (system, kind, line) => { const r = run(system, kind, line); return r.request?.kind === 'look' ? r.request.via : []; };
const printed = (system, kind, line) => run(system, kind, line, [...LL.VIAS]).lines.map(l => [l].flat().map(s => s.text ?? "").join("")).join("\n");

const harmless = (system) => LL.harmlessFor(system, FS.hostSeed(rowFor(system)));
const parent = (p) => p.slice(0, p.lastIndexOf(p.includes('\\') ? '\\' : '/'));

/** Each command and the looks it posts, the same on every machine. */
const COMMANDS = {
    linux: (h) => [
        ['sudo -l', ['sudo']], ['crontab -l', ['cron']], ['ls /etc/cron.d', ['cron']], [`cat ${h.job.file}`, ['cron']],
        [`ls -l ${parent(h.job.script)}`, ['perms']], [`ls -l ${h.program.path}`, ['perms']], ['ls -l /etc', []], ['ls /opt', []],
        ['find / -writable', ['cron', 'perms']], ['find / -perm -u=s', ['cron', 'perms']], ['find /opt -perm -o+w', ['perms']],
        ['find /tmp -writable', []], ['find /etc -writable', ['cron']],
        [`cat ${h.settings.file}`, ['config']], ['cat /etc/passwd', []], ['cat /etc/hosts', []], ['ps aux', []]
    ],
    windows: (h) => [
        ['schtasks', ['cron']], [`icacls ${h.job.script}`, ['perms']], [`icacls ${h.program.path}`, ['perms']],
        [`icacls ${parent(h.program.path)}`, []], ['icacls C:\\Windows\\win.ini', []],
        [`sc qc ${h.program.name}`, ['perms']], ['sc qc NoSuchService', []],
        [`type ${h.settings.file}`, ['config']], ['type C:\\Windows\\win.ini', []], ['tasklist', []]
    ]
};

for (const system of SYSTEMS) {
    test(`${system}: the same commands post the same looks on a clean PC and on each kind of mistake`, () => {
        for (const [line, via] of COMMANDS[system](harmless(system))) {
            for (const kind of KINDS) assert.deepEqual(posted(system, kind, line), via, `${kind}: ${line}`);
        }
    });

    test(`${system}: every PC has the harmless job, admin program and settings file, and they read the same`, () => {
        const h = harmless(system);
        const win = system === 'windows';
        for (const kind of KINDS) {
            assert.match(printed(system, kind, win ? 'schtasks' : `cat ${h.job.file}`), new RegExp(win ? 'tidy\\.cmd' : '\\* \\* \\* root /opt/'), kind);
            const listing = printed(system, kind, win ? `icacls ${h.job.script}` : `ls -l ${h.job.script}`);
            if (win) assert.match(listing, /Users:\(RX\)/, kind); else assert.match(listing, /^-rwxr-xr-x\s+1\s+root\s+root/m, kind);
            const running = printed(system, kind, win ? 'tasklist' : 'ps aux');
            assert.ok(running.includes(win ? `${h.program.name}Svc.exe` : h.program.path), kind);
            if (win) assert.ok(printed(system, kind, `sc qc ${h.program.name}`).includes(h.program.path), kind);
            const settings = printed(system, kind, `${win ? 'type' : 'cat'} ${h.settings.file}`);
            assert.equal(settings, h.settings.lines.join('\n'), kind);
            assert.doesNotMatch(settings, /pass|secret|key|token/i);
        }
    });

    test(`${system}: a planted program, script or settings file posts its look beside the harmless ones`, () => {
        const own = system === 'windows'
            ? { root_job: ['icacls C:\\Rota\\sync.cmd', ['perms']], service_perms: ['sc qc BookingSync', ['perms']],
                settings: ['type C:\\ProgramData\\Deskbook\\deskbook.ini', ['config']] }
            : { sudo_rule: ['ls -l /opt/deskbook/bin', ['perms']], root_job: ['ls -l /opt/rota', ['perms']],
                service_perms: ['ls -l /opt/deskbook/sync', ['perms']], settings: ['cat /etc/deskbook/deskbook.conf', ['config']] };
        for (const [kind, [line, via]] of Object.entries(own)) assert.deepEqual(posted(system, kind, line), via, line);
        // and the harmless ones are still there with it
        assert.ok(printed(system, 'settings', `${system === 'windows' ? 'type' : 'cat'} ${harmless(system).settings.file}`).includes('workers'));
    });

    test(`${system}: a mission without looking round has none of it`, () => {
        const h = harmless(system);
        const plain = (kind) => {
            const o = optsFor(system, kind);
            delete o.looked;
            return FS.fsFor(rowFor(system), null, o);
        };
        const clean = JSON.stringify(plain('clean'));
        for (const kind of KINDS) assert.equal(JSON.stringify(plain(kind)), clean, kind);
        for (const path of [h.job.script, h.program.path, h.settings.file]) {
            assert.ok(FS.resolvePath(plain('clean'), [], path).error, path);
            assert.ok(FS.resolvePath(FS.fsFor(rowFor(system), null, optsFor(system, 'clean')), [], path).node, path);
        }
        assert.ok(!clean.includes(h.program.path.split(/[\\/]/).pop()));
    });
}

for (const system of SYSTEMS) {
    test(`${system}: help and Tab offer the looking commands, and records only when the desktop has them`, () => {
        const win = system === 'windows';
        const opts = (looked, records) => {
            const o = { ...optsFor(system, 'clean', [...LL.VIAS]), ...(records ? { desktop: { items: [], folders: new Map(), records: true } } : {}) };
            if (!looked) delete o.looked;
            return o;
        };
        const help = (o) => SH.run('help', {}, rowFor(system), null, o).lines.map(l => [l].flat().map(s => s.text ?? '').join('')).join('\n');
        const tab = (line, o) => SH.complete(line, {}, rowFor(system), null, o);
        const lines = win ? ['icacls PATH', 'sc qc NAME'] : ['find PATH -perm -u=s', 'find PATH -writable'];
        for (const l of lines) {
            assert.ok(help(opts(true)).includes(l), l);
            assert.ok(!help(opts(false)).includes(l), l);
        }
        assert.match(help(opts(true, true)), /records\s+open the staff records/);
        assert.doesNotMatch(help(opts(true)), /records/);
        assert.equal(tab('reco', opts(true, true)).completed, 'records ');
        assert.equal(tab('reco', opts(true)).completed, 'reco');
        if (win) {
            assert.equal(tab('icac', opts(true)).completed, 'icacls ');
            assert.equal(tab('icac', opts(false)).completed, 'icac');
            assert.equal(tab('sc ', opts(true)).completed, 'sc qc ');
        } else {
            for (const [typed, done] of [['find / -wr', 'find / -writable '], ['find / -per', 'find / -perm ']]) {
                assert.equal(tab(typed, opts(true)).completed, done);
                assert.equal(tab(typed, opts(false)).completed, typed);
            }
        }
    });
}

test('the names are the PC\'s own, from the made-up list', () => {
    const of = (id) => JSON.stringify(LL.harmlessFor('linux', FS.hostSeed({ id })));
    assert.equal(of('fd-desk-01'), of('fd-desk-01'));
    assert.ok(new Set(['fd-desk-01', 'fd-desk-02', 'fd-desk-03', 'office-pc', 'till-1'].map(of)).size > 1);
});

// Sizes of the application settings files, with nothing looked at yet
const sizeFrom = (text, name) => {
    const line = text.split('\n').find(l => l.includes(name));
    return Number(/(\d[\d,]*)\s+\S+\s+\d+\s+[\d:]+\s+\S+$/.exec(line)?.[1] ?? NaN);
};
const textOf = (r) => r.lines.map(l => [l].flat().map(s => s.text ?? '').join('')).join('\n');
const shown = (system, kind, line, id) => SH.run(line, {}, rowFor(system, id), null, optsFor(system, kind, [])).lines
    .map(l => [l].flat().map(s => s.text ?? '').join('')).join('\n');

test('linux: a planted settings file has the size of a harmless one until it is read, on every seed', () => {
    const file = PLANTED.linux.settings.file;
    for (let n = 1; n <= 20; n += 1) {
        const id = `fd-desk-${n}`;
        const own = LL.harmlessFor('linux', FS.hostSeed(rowFor('linux', id))).settings.file;
        const size = (kind, path) => sizeFrom(shown('linux', kind, `ls -l ${parent(path)}`, id), path.split('/').pop());
        const planted = size('settings', file);
        assert.ok(planted >= 83 && planted <= 96, `${id}: ${planted}`);
        assert.equal(size('settings', own), size('clean', own), id);
        assert.ok(size('clean', own) >= 85 && size('clean', own) <= 94, id);
        for (const kind of ['settings', 'clean']) {
            const path = kind === 'settings' ? file : own;
            assert.equal(shown('linux', kind, `find ${path} -empty`, id), '', `find -empty, ${id} ${kind}`);
            assert.match(shown('linux', kind, `file ${path}`, id), /: ASCII text$/, `file, ${id} ${kind}`);
        }
        // Reading it, by name or by redirection, is a look: nothing is printed until it has been sent
        for (const line of [`wc -c ${file}`, `wc -c < ${file}`, `cat ${file}`]) {
            const r = SH.run(line, {}, rowFor('linux', id), null, optsFor('linux', 'settings', []));
            assert.deepEqual([r.request?.via, r.lines], [['config'], []], line);
        }
        // Once read, ls -l and wc -c still give that size, not that of its own lines
        const read = (line) => textOf(SH.run(line, {}, rowFor('linux', id), null,
            { ...optsFor('linux', 'settings', ['config']), localLines: ['a = 1', 'b = 2'] }));
        assert.equal(sizeFrom(read(`ls -l ${parent(file)}`), file.split('/').pop()), planted, id);
        assert.equal(read(`wc -c ${file}`), `${planted} ${file}`, id);
        assert.equal(read(`wc -c < ${file}`), `${planted}`, id);
    }
});

test('windows: dir shows a planted settings file with the size of a harmless one until it is read', () => {
    const file = PLANTED.windows.settings.file;
    for (let n = 1; n <= 20; n += 1) {
        const id = `fd-desk-${n}`;
        const own = LL.harmlessFor('windows', FS.hostSeed(rowFor('windows', id))).settings.file;
        const size = (kind, path) => {
            const line = shown('windows', kind, `dir ${parent(path)}`, id).split('\n').find(l => l.endsWith(` ${path.split('\\').pop()}`));
            return Number(line.trim().split(/\s+/).at(-2).replace(/,/g, ''));
        };
        for (const [kind, path] of [['settings', file], ['clean', own], ['settings', own]]) {
            assert.ok(size(kind, path) >= 70 && size(kind, path) <= 82, `${id} ${kind}: ${size(kind, path)}`);
        }
    }
});

test('windows: findstr /s reading a settings file is a look, as type is', () => {
    const file = PLANTED.windows.settings.file;
    for (const kind of ['settings', 'clean']) {
        assert.deepEqual(posted('windows', kind, `findstr /s = ${parent(kind === 'settings' ? file : harmless('windows').settings.file)}\\*`), ['config'], kind);
    }
});

// ---------------------------------------------------------------------------------------------
// Every sign-in PC of a mission lists the same; only a look tells a faulty one from a clean one
// ---------------------------------------------------------------------------------------------

const kindsOf = (system) => KINDS.filter(k => k !== 'clean' && !(system === 'windows' && k === 'sudo_rule'));
const setsOf = (system) => { const k = kindsOf(system); return [...k.map(x => [x]), ...k.flatMap((a, i) => k.slice(i + 1).map(b => [a, b]))]; };
const SEEDS = Array.from({ length: 40 }, (_, n) => `desk-${n}`);

/** The row's `lookPaths` for a mission with these planted looks, as NetworkModel.look_paths makes it. */
function lookPathsOf(system, looks) {
    const g = { jobs: [], services: [], settings: [], tools: [] };
    for (const l of looks) {
        if (l.shape === 'sudo_rule') g.tools.push(/(?:^|[\s:,])(\/[^\s,]+)/.exec(l.rule)[1]);
        else if (l.shape === 'root_job') g.jobs.push(system === 'linux' ? { script: l.script, file: l.file } : { script: l.script });
        else if (l.shape === 'service_perms') g.services.push({ path: l.path, service: l.service.replace(/\s+\(.*$/, '') });
        else g.settings.push(l.file);
    }
    return { [system]: Object.fromEntries(Object.entries(g).filter(([, list]) => list.length)) };
}

/** Every planted kind of the system, so each PC also has the paths planted only elsewhere. */
const missionOf = (system) => lookPathsOf(system, kindsOf(system).map(k => PLANTED[system][k]));

/** A sign-in PC of that mission: `looks` are its own mistakes (none: a clean one). */
const pcOf = (system, id, paths, looks, looked = [], extra = {}) => ({
    row: { ...rowFor(system, id), lookPaths: paths },
    opts: { ...optsFor(system, 'clean', looked), look: looks, ...extra }
});
const runOn = (pc, line) => SH.run(line, {}, pc.row, null, pc.opts);
const viaOf = (r) => (r.request?.kind === 'look' ? r.request.via : null);

/** Every program and script run as admin, and every settings file, that a PC of the mission holds. */
function filesOf(system, id, paths) {
    const mine = paths[system];
    const h = LL.harmlessFor(system, FS.hostSeed(rowFor(system, id)));
    return {
        h,
        programs: [h.job.script, h.program.path, ...(mine.tools ?? []), ...(mine.jobs ?? []).map(j => j.script), ...(mine.services ?? []).map(x => x.path)],
        settings: [h.settings.file, ...(mine.settings ?? [])],
        services: system === 'windows' ? [h.program.name, ...(mine.services ?? []).map(x => x.service)] : []
    };
}

function commandsOf(system, id, paths) {
    const { h, programs, settings, services } = filesOf(system, id, paths);
    const files = [...programs, ...settings, ...(paths[system].jobs ?? []).map(j => j.file).filter(Boolean), h.job.file].filter(Boolean);
    const folders = [...new Set(files.map(parent))];
    if (system === 'windows') {
        return ['dir C:\\', 'dir /s C:\\', 'dir C:\\ProgramData', 'dir /s C:\\ProgramData', 'tree C:\\', 'tree C:\\ /f',
            'tree C:\\ProgramData /f', 'tasklist', 'help', 'schtasks', ...services.map(n => `sc qc ${n}`),
            ...folders.flatMap(f => [`dir ${f}`, `icacls ${f}`]), ...files.flatMap(f => [`type ${f}`, `icacls ${f}`]), ...programs];
    }
    return [...['ls', 'ls -l', 'ls -R', 'ls -lR', 'find'].flatMap(c => ['/opt', '/etc', '/'].map(f => `${c} ${f}`)),
        'ps', 'ps aux', 'help', 'sudo -l', 'crontab -l',
        ...folders.flatMap(f => [`ls ${f}`, `ls -l ${f}`, `ls -a ${f}`]),
        ...files.flatMap(f => [`ls -l ${f}`, `file ${f}`, `wc -c ${f}`, `cat ${f}`]), ...programs];
}

const tabsOf = (system, id, paths) => {
    const { programs, settings } = filesOf(system, id, paths);
    const folders = [...programs, ...settings].map(parent);
    return system === 'windows'
        ? ['dir C:\\', 'dir C:\\ProgramData\\', 'cd C:\\', ...folders.map(f => `dir ${f}\\`)]
        : ['ls /opt/', 'ls /etc/', '/opt/', '/etc/', 'ls /etc/cron.d/', ...folders.map(f => `ls ${f}/`)];
};

test('windows: a job script and a service program on one PC each show their own rights', () => {
    const looks = ['root_job', 'service_perms'].map(k => PLANTED.windows[k]);
    for (const set of [looks, [...looks].reverse()]) {
        const pc = pcOf('windows', 'desk-1', missionOf('windows'), set, ['perms']);
        assert.match(textOf(runOn(pc, 'icacls C:\\Rota\\sync.cmd')), /BUILTIN\\Users:\(M\)/);
        assert.match(textOf(runOn(pc, 'icacls C:\\Deskbook\\Sync\\sync.exe')), /BUILTIN\\Users:\(OI\)\(CI\)\(M\)/);
    }
});

test('windows: a service path that names a folder is a folder on the faulty PC and on a clean one', () => {
    const look = { ...PLANTED.windows.service_perms, path: 'C:\\Deskbook\\Sync' };
    const paths = lookPathsOf('windows', [look]);
    const faulty = pcOf('windows', 'desk-1', paths, [look], ['perms']);
    const clean = pcOf('windows', 'desk-1', paths, [], ['perms']);
    for (const line of ['dir C:\\', 'dir C:\\Deskbook', 'dir C:\\Deskbook\\Sync', 'dir /s C:\\', 'tree C:\\ /f', 'cd C:\\Deskbook\\Sync', 'sc qc BookingSync',
        'type C:\\Deskbook\\Sync\\BookingSync.exe', 'icacls C:\\Deskbook']) {
        assert.equal(textOf(runOn(faulty, line)), textOf(runOn(clean, line)), line);
        assert.doesNotMatch(textOf(runOn(faulty, line)), /directory name is invalid|File Not Found/, line);
    }
    assert.match(textOf(runOn(faulty, 'dir C:\\Deskbook')), /<DIR>\s+Sync/);
    assert.match(textOf(runOn(faulty, 'sc qc BookingSync')), /C:\\Deskbook\\Sync\\BookingSync\.exe/);
    assert.match(textOf(runOn(faulty, 'icacls C:\\Deskbook\\Sync')), /BUILTIN\\Users:\(OI\)\(CI\)\(M\)/);
    assert.match(textOf(runOn(faulty, 'icacls C:\\Deskbook\\Sync\\BookingSync.exe')), /BUILTIN\\Users:\(M\)/);
    assert.match(textOf(runOn(clean, 'icacls C:\\Deskbook\\Sync')), /BUILTIN\\Users:\(OI\)\(CI\)\(RX\)/);
    // and checking either one counts as the same look before anything is known
    for (const line of ['icacls C:\\Deskbook\\Sync', 'icacls C:\\Deskbook\\Sync\\BookingSync.exe', 'sc qc BookingSync']) {
        for (const looks of [[look], []]) assert.deepEqual(viaOf(runOn(pcOf('windows', 'desk-1', paths, looks), line)), ['perms'], line);
    }
});

test('a path no other PC could have a copy of is not planted, so no listing gives the PC away', () => {
    const odd = {
        linux: [{ ...PLANTED.linux.root_job, script: 'opt/acme/run.sh' }, { ...PLANTED.linux.root_job, script: 'C:\\Acme\\run.cmd' },
            { ...PLANTED.linux.settings, file: 'C:\\Acme\\acme.ini' }, { ...PLANTED.linux.settings, file: 'opt/acme.conf' }],
        windows: [{ ...PLANTED.windows.service_perms, path: 'C:/Acme/acme.exe' }, { ...PLANTED.windows.root_job, script: '/opt/acme/run.sh' },
            { ...PLANTED.windows.root_job, script: 'C:/Acme/run.cmd' }, { ...PLANTED.windows.settings, file: 'Acme\\acme.ini' }]
    };
    const lines = { linux: ['ls -R /', 'ls /etc/cron.d', 'ls /opt'], windows: ['dir C:\\', 'dir /s C:\\', 'tree C:\\ /f', 'schtasks'] };
    for (const system of SYSTEMS) {
        for (const look of odd[system]) {
            const looked = ['cron', 'perms', 'config'];
            const clean = pcOf(system, 'desk-1', {}, [], looked);
            const faulty = pcOf(system, 'desk-1', {}, [look], looked);
            for (const line of lines[system]) assert.equal(textOf(runOn(faulty, line)), textOf(runOn(clean, line)), `${look.shape} ${look.script || look.path || look.file}: ${line}`);
        }
    }
});

test('linux: names differing only by capitals are two files, and each PC has both', () => {
    const conf = (file) => ({ ...PLANTED.linux.settings, file });
    const both = [conf('/etc/acme/App.conf'), conf('/etc/acme/app.conf')];
    const paths = lookPathsOf('linux', both);
    for (const look of both) {
        assert.equal(textOf(runOn(pcOf('linux', 'desk-1', paths, [look]), 'ls /etc/acme')),
            textOf(runOn(pcOf('linux', 'desk-1', paths, []), 'ls /etc/acme')));
    }
});

test('more than eight planted paths of a kind all have copies', () => {
    const many = Array.from({ length: 12 }, (_, n) => ({ ...PLANTED.linux.settings, file: `/etc/acme/part-${n}.conf` }));
    const paths = lookPathsOf('linux', many);
    const listing = (looks) => textOf(runOn(pcOf('linux', 'desk-1', paths, looks), 'ls /etc/acme'));
    assert.match(listing([]), /part-11\.conf/);
    assert.equal(listing([many[11]]), listing([]));
});

for (const system of SYSTEMS) {
    test(`${system}: a PC with any mistake, or two, prints what a clean one prints until a look, on every seed`, () => {
        const differences = new Set();
        let compared = 0;
        for (const id of SEEDS) {
            for (const set of setsOf(system)) {
                const looks = set.map(k => PLANTED[system][k]);
                const paths = missionOf(system);
                const clean = pcOf(system, id, paths, []);
                const faulty = pcOf(system, id, paths, looks);
                for (const line of commandsOf(system, id, paths)) {
                    const a = runOn(clean, line);
                    const b = runOn(faulty, line);
                    const same = viaOf(a) || viaOf(b) ? String(viaOf(a)) === String(viaOf(b)) : textOf(a) === textOf(b);
                    if (!same) differences.add(`${set}: ${line} [${viaOf(a)}|${viaOf(b)}]`);
                    compared += 1;
                }
                for (const line of tabsOf(system, id, paths)) {
                    const tab = (pc) => JSON.stringify(SH.complete(line, {}, pc.row, null, pc.opts));
                    if (tab(clean) !== tab(faulty)) differences.add(`${set}: Tab on ${line}`);
                }
            }
        }
        assert.ok(compared > 1000);
        assert.deepEqual([...differences].slice(0, 30), [], `${differences.size} differences`);
    });

    test(`${system}: running an admin program by its path reads alike on a faulty and a clean PC`, () => {
        for (const id of SEEDS) {
            for (const set of setsOf(system)) {
                const looks = set.map(k => PLANTED[system][k]);
                const paths = missionOf(system);
                // Before `sudo -l`: once the rule has been seen, its tool shows its help (the find itself)
                for (const looked of [[], ['cron', 'perms', 'config']]) {
                    for (const path of filesOf(system, id, paths).programs) {
                        for (const line of [path, `${path} --help`]) {
                            const [a, b] = [[], looks].map(own => runOn(pcOf(system, id, paths, own, looked), line));
                            assert.deepEqual([textOf(b), viaOf(b)], [textOf(a), viaOf(a)], `${id} ${set}: ${line}`);
                            if (system === 'linux') assert.match(textOf(a), /^Usage: \S+ \[options\]$/, line);
                        }
                    }
                }
            }
        }
    });

    test(`${system}: a planted settings file keeps one size, before and after it is read, the clean copy's`, () => {
        const file = PLANTED[system].settings.file;
        const name = file.split(/[\\/]/).pop();
        const paths = missionOf(system);
        const localLines = ['[service]', 'password = made-up-value'];
        for (const id of SEEDS) {
            const sizes = [[], [PLANTED[system].settings]].flatMap(own => [[], ['config']].flatMap((looked) => {
                const pc = pcOf(system, id, paths, own, looked, looked.length && own.length ? { localLines } : {});
                if (system === 'windows') {
                    const line = textOf(runOn(pc, `dir ${parent(file)}`)).split('\n').find(l => l.endsWith(` ${name}`));
                    return [Number(line.trim().split(/\s+/).at(-2).replace(/,/g, ''))];
                }
                const ls = sizeFrom(textOf(runOn(pc, `ls -l ${parent(file)}`)), name);
                // Unread, wc is a look and prints nothing; read, it agrees with ls -l
                if (!looked.length) return [ls];
                return [ls, Number(textOf(runOn(pc, `wc -c ${file}`)).split(' ')[0]), Number(textOf(runOn(pc, `wc -c < ${file}`)))];
            }));
            assert.ok(sizes[0] > 0, id);
            assert.deepEqual(new Set(sizes), new Set([sizes[0]]), `${id}: ${sizes}`);
        }
    });

    test(`${system}: a clean PC is set up properly, with every look done`, () => {
        const paths = missionOf(system);
        for (const id of SEEDS) {
            const pc = pcOf(system, id, paths, [], [...LL.VIAS]);
            const out = (line) => textOf(runOn(pc, line));
            const { programs, settings } = filesOf(system, id, paths);
            for (const path of programs) {
                if (system === 'windows') {
                    const users = out(`icacls ${path}`).split('\n').filter(l => l.includes('BUILTIN\\Users'));
                    assert.equal(users.length, 1, path);
                    assert.match(users[0], /BUILTIN\\Users:\(RX\)$/, `${id} ${path}`);
                } else {
                    // Owner root; no write for group or others
                    assert.match(out(`ls -l ${path}`), /^-rwxr-xr-x\s+1\s+root\s+root\s/, `${id} ${path}`);
                }
            }
            for (const path of settings) {
                const body = out(`${system === 'windows' ? 'type' : 'cat'} ${path}`);
                assert.match(body, /workers/, `${id} ${path}`);
                assert.doesNotMatch(body, /pass|pwd|secret|key|token/i, `${id} ${path}`);
            }
            if (system === 'linux') assert.match(out('sudo -l'), /not (allowed|permitted)|may not run/i, id);
        }
    });
}
