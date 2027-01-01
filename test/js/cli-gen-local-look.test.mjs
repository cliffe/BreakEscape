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
        root_job: { via: 'cron', shape: 'root_job', file: '/etc/cron.d/rota', job: '*/5 * * * * root /opt/rota/sync.sh', script: '/opt/rota/sync.sh', mode: '-rwxrwxr-x root frontdesk' },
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
        ['find / -writable', ['perms']], ['find / -perm -u=s', ['perms']], ['find /opt -perm -o+w', ['perms']],
        ['find /tmp -writable', []], ['find /etc -writable', []],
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
        // Once read, the size is that of its own lines
        const read = SH.run(`wc -c ${file}`, {}, rowFor('linux', id), null,
            { ...optsFor('linux', 'settings', ['config']), localLines: ['a = 1', 'b = 2'] });
        assert.match(read.lines.map(l => [l].flat().map(s => s.text ?? '').join('')).join(''), /^12 /);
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

// Folders a player can list before any look must not tell a faulty PC from a clean one
const unlooked = (system, looks, id, line) => SH.run(line, {}, rowFor(system, id), null,
    { ...optsFor(system, 'clean'), look: looks }).lines.map(l => [l].flat().map(s => s.text ?? '').join(''));
const PLACES = { linux: ['ls /opt', 'ls /etc', 'ls /', 'ls -l /opt', 'ps aux', 'help'], windows: ['dir C:\\', 'dir C:\\ProgramData', 'help', 'tasklist'] };
const words = (system, line, out) => (system === 'linux' && /^ls \S+$/.test(line) ? out.join(' ').split(/\s+/).filter(Boolean) : out).length;

for (const system of SYSTEMS) {
    test(`${system}: a PC lists as many things with any mistake, or two, as with none, on every seed`, () => {
        const kinds = KINDS.filter(k => k !== 'clean' && !(system === 'windows' && k === 'sudo_rule'));
        const sets = [...kinds.map(k => [k]), ...kinds.flatMap((a, i) => kinds.slice(i + 1).map(b => [a, b]))];
        for (let n = 0; n < 40; n++) {
            const id = `desk-${n}`;
            for (const line of PLACES[system]) {
                const clean = words(system, line, unlooked(system, [], id, line));
                assert.ok(clean > 0, line);
                for (const set of sets) {
                    const out = unlooked(system, set.map(k => PLANTED[system][k]), id, line);
                    assert.equal(words(system, line, out), clean, `${id} ${line} ${set}: ${out.join(' | ')}`);
                }
            }
        }
    });
}
