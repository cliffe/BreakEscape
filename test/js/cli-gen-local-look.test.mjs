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
