// The session shell (hack1 slice C): the pretend shell inside a session on a made-up machine. A text
// generator over a small invented file tree, built from the row only. It runs nothing and sends nothing.
// Wordings not yet checked on a real machine are tested by shape only.
// Run with: node test/js/session-shell.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const SH = await import(pathToFileURL(join(NV, 'cli-gen/session-shell.js')));
const FS = await import(pathToFileURL(join(NV, 'cli-gen/session-fs.js')));

const CLASSES = ['prompt', 'head', 'ok', 'bad', 'note'];
const ENV = { env: { when: '2026-12-31 22:02 GMT' } };

// Row ids are unlike the host names: an id is never printed
const linuxRow = (session = {}) => ({
    id: 'zq_row_one', host: 'PRN-01', kind: 'pc', address: '10.20.0.12', scanned: true,
    services: [{ name: 'ssh', port: 22 }, { name: 'ipp', port: 631 }],
    session: { username: 'svc_print', displayName: 'Print Service', ...session }
});
const winRow = (session = {}) => ({
    id: 'zq_row_two', host: 'WS-07', kind: 'pc', address: '10.20.0.30', scanned: true,
    services: [{ name: 'smb', port: 445 }],
    session: { displayName: 'Raffle', ...session }
});

const texts = (r) => r.lines.map(l => l.map(s => s.text).join(''));
const home = (row) => SH.enter(row, null).state;
/** Run lines in order from the home folder; returns every result. */
function session(row, lines, opts = {}) {
    let state = home(row);
    return lines.map(line => {
        const r = SH.run(line, state, row, null, opts);
        state = r.state;
        return r;
    });
}
const one = (row, line, state = null, opts = {}) => SH.run(line, state ?? home(row), row, null, opts);
const at = (row, cwd) => ({ cwd });
const deepFreeze = (o) => {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); }
    return o;
};

// ---------------------------------------------------------------------------------------------
// The file tree
// ---------------------------------------------------------------------------------------------

test('system: Windows for 135, 445 or 3389 or a Windows banner; else Linux; same row, same answer', () => {
    assert.equal(FS.systemFor(linuxRow()), 'linux');
    assert.equal(FS.systemFor(winRow()), 'windows');
    const smb = { name: 'smb', port: 445 };
    assert.equal(FS.systemFor({ scanned: true, services: [smb, { name: 'ssh', port: 22 }] }), 'linux');
    assert.equal(FS.systemFor({ scanned: true, services: [{ ...smb, cli: { banner: 'Samba 4.17' } }] }), 'linux');
    assert.equal(FS.systemFor({ scanned: true, services: [{ name: 'rdp', port: 3389 }, { name: 'ssh', port: 22 }] }), 'linux');
    assert.equal(FS.systemFor({ scanned: true, services: [smb, { name: 'web', port: 80 }] }), 'windows');
    for (const port of [135, 3389]) assert.equal(FS.systemFor({ scanned: true, id: 'x', services: [{ name: 'a', port }] }), 'windows');
    assert.equal(FS.systemFor({ scanned: true, id: 'x', services: [{ name: 'web', port: 80, cli: { banner: 'Microsoft-IIS on Windows Server' } }] }), 'windows');
    assert.equal(FS.systemFor({ scanned: true, id: 'x' }), 'linux');
    assert.equal(FS.systemFor(null), 'linux');
    assert.equal(FS.systemFor(winRow()), FS.systemFor(winRow()));
    assert.equal(FS.systemFor({ id: 'x', services: [smb] }), 'linux', 'an unscanned row\'s services are not read');
});

test('account: username, else displayName slugged, else user; admin from access', () => {
    assert.equal(FS.accountFor(linuxRow()), 'svc_print');
    assert.equal(FS.accountFor(winRow()), 'raffle');
    assert.equal(FS.accountFor({ session: { displayName: 'Sam Jones' } }), 'sam_jones');
    assert.equal(FS.accountFor({ session: {} }), 'user');
    assert.equal(FS.accountFor({}), 'user');
    assert.equal(FS.fsFor(linuxRow({ access: 'admin' })).admin, true);
    assert.equal(FS.fsFor(linuxRow()).admin, false);
});

test('the tree is frozen and holds only the listed files', () => {
    const fs = FS.fsFor(linuxRow());
    assert.ok(Object.isFrozen(fs) && Object.isFrozen(fs.root) && Object.isFrozen(fs.root.children));
    const names = (path) => FS.nodeAt(fs, path).children.map(c => c.name);
    assert.deepEqual(names([]), ['bin', 'boot', 'dev', 'etc', 'home', 'lib', 'opt', 'proc', 'root', 'run', 'sbin', 'srv', 'sys', 'tmp', 'usr', 'var']);
    assert.deepEqual(names(['etc']), ['crontab', 'fstab', 'group', 'gshadow', 'hostname', 'hosts', 'ippd', 'issue', 'motd',
        'os-release', 'passwd', 'resolv.conf', 'shadow', 'ssh', 'sudoers', 'timezone']);
    assert.deepEqual(names(['home']), ['svc_print']);
    assert.deepEqual(names(['home', 'svc_print']), ['.bash_logout', '.bashrc', '.config', '.profile', '.selected_editor',
        'Desktop', 'Downloads', 'Music', 'Pictures', 'Public', 'Templates', 'Videos']);
    for (const d of ['Desktop', 'Downloads', 'Music', 'Pictures', 'Public', 'Templates', 'Videos']) assert.deepEqual(names(['home', 'svc_print', d]), []);
    assert.deepEqual(names(['var']), ['log']);
    assert.deepEqual(names(['var', 'log']), ['apt', 'auth.log', 'dpkg.log', 'ippd', 'kern.log', 'syslog']);
    assert.deepEqual(names(['tmp']), ['.ICE-unix', '.X11-unix']);
    assert.deepEqual(names(['opt']), []);
    const w = FS.fsFor(winRow());
    assert.deepEqual(FS.nodeAt(w, ['Users', 'raffle']).children.map(c => c.name), ['AppData', 'Desktop', 'Documents', 'Downloads', 'Favorites', 'Music', 'Videos']);
    assert.ok(FS.nodeAt(w, ['Windows', 'System32', 'drivers', 'etc', 'hosts']));
    for (const d of ['Desktop', 'Documents', 'Downloads']) assert.deepEqual(FS.nodeAt(w, ['Users', 'raffle', d]).children, []);
});

test('/etc/passwd: root, daemon, nobody and the account, no hashes; /etc/hosts: this machine and localhost', () => {
    const out = texts(one(linuxRow(), 'cat /etc/passwd'));
    assert.equal(out.length, 14);
    assert.deepEqual(out.map(l => l.split(':')[0]), ['root', 'daemon', 'bin', 'sys', 'man', 'lp', 'www-data', '_apt', 'nobody',
        'systemd-network', 'systemd-timesync', 'messagebus', 'sshd', 'svc_print']);
    for (const l of out) assert.equal(l.split(':')[1], 'x');
    assert.match(out[13], /^svc_print:x:(\d+):\1:Print Service,,,:\/home\/svc_print:\/bin\/bash$/);
    const hosts = texts(one(linuxRow(), 'cat /etc/hosts'));
    assert.equal(hosts.length, 2);
    assert.match(hosts[0], /^127\.0\.0\.1\s+localhost$/);
    assert.match(hosts[1], /^10\.20\.0\.12\s+PRN-01$/);
    assert.match(texts(one(linuxRow(), 'cat /etc/hostname'))[0], /^PRN-01$/);
    assert.ok(texts(one(linuxRow(), 'cat /etc/os-release')).some(l => l.includes(FS.OS_NAME)));
});

// ---------------------------------------------------------------------------------------------
// Entering, the prompt, leaving
// ---------------------------------------------------------------------------------------------

test('entering: the framework line, a gap, the prompt note; state in the home folder', () => {
    const r = SH.enter(linuxRow(), null, { session: 3 });
    assert.deepEqual(texts(r), ['[*] Starting interaction with 3...', '', '(prompt added by this console; a raw shell may show none)']);
    assert.equal(r.lines[0][0].cls, 'note');
    assert.deepEqual(r.state, { cwd: '/home/svc_print', pending: null, history: [] });
    assert.equal(r.action, null);
    assert.equal(SH.enter(winRow(), null).state.cwd, 'C:\\Users\\raffle');
});

test('the session number comes from sessions when not given', () => {
    const other = { id: 'WS-01', kind: 'pc', address: '10.20.0.5', session: { username: 'amy' } };
    const row = linuxRow();
    const view = { hosts: [other, row] };
    assert.equal(texts(SH.enter(row, view))[0], '[*] Starting interaction with 2...');
    assert.equal(texts(SH.enter(row, null))[0], '[*] Starting interaction with 1...');
});

test('prompts: user@host:path$, # for an admin root shell, C:\\path>', () => {
    const row = linuxRow();
    assert.equal(SH.promptFor(row, home(row)), 'svc_print@PRN-01:~$');
    assert.equal(SH.promptFor(row, { cwd: '/etc' }), 'svc_print@PRN-01:/etc$');
    assert.equal(SH.promptFor(row, { cwd: '/' }), 'svc_print@PRN-01:/$');
    const admin = linuxRow({ access: 'admin' });
    assert.equal(SH.promptFor(admin, home(admin)), 'root@PRN-01:~#');
    assert.equal(SH.promptFor(winRow(), home(winRow())), 'C:\\Users\\raffle>');
    assert.equal(SH.promptFor(winRow(), { cwd: 'C:\\' }), 'C:\\>');
});

test('exit closes the session as the real tool says, with or without an address', () => {
    for (const row of [linuxRow(), winRow()]) {
        const r = one(row, 'exit', null, { session: 1 });
        assert.equal(r.action, 'exit');
        assert.deepEqual(texts(r), [`[*] ${row.address} - Command shell session 1 closed.  Reason: User exit`]);
        assert.ok(!/stays open/.test(texts(r)[0]));
    }
    assert.equal(one(linuxRow(), 'logout').action, 'exit');
    const bare = { ...linuxRow(), address: undefined };
    assert.deepEqual(texts(one(bare, 'exit')), ['[*] Command shell session 1 closed.  Reason: User exit']);
    assert.deepEqual(texts(one(bare, 'exit', null, { address: '10.9.9.9' })), ['[*] 10.9.9.9 - Command shell session 1 closed.  Reason: User exit']);
});

test('background and Ctrl+Z ask first; y backgrounds, anything else returns to the prompt', () => {
    for (const row of [linuxRow(), winRow()]) {
        const start = home(row);
        for (const asked of [one(row, 'background', start), SH.suspend(start, row, null)]) {
            assert.equal(asked.action, null);
            assert.equal(asked.state.pending, 'background');
            assert.equal(SH.promptFor(row, asked.state), 'Background session 1? [y/N]');
            assert.deepEqual(SH.complete('ca', asked.state, row).matches, []);
            for (const yes of ['y', 'Y', 'yes']) {
                const r = SH.run(yes, asked.state, row, null);
                assert.equal(r.action, 'background');
                assert.equal(r.state.pending, null);
                assert.equal(r.state.cwd, start.cwd);
            }
            for (const no of ['', 'n', 'N', 'ls', 'exit']) {
                const r = SH.run(no, asked.state, row, null);
                assert.equal(r.action, null, no);
                assert.deepEqual(r.lines, []);
                assert.equal(r.state.pending, null);
            }
        }
    }
});

test('desktop is the one command that asks the caller to send; help desktop names it a game command', () => {
    for (const row of [linuxRow(), winRow()]) {
        const r = one(row, 'desktop');
        assert.equal(r.action, 'desktop');
        assert.deepEqual(texts(one(row, 'help desktop')), ["Game command: opens the session's desktop view."]);
    }
});

test('clear and cls give the clear action and no lines', () => {
    assert.deepEqual([one(linuxRow(), 'clear').action, one(linuxRow(), 'clear').lines], ['clear', []]);
    assert.deepEqual([one(winRow(), 'cls').action, one(winRow(), 'CLS').lines], ['clear', []]);
    assert.equal(one(linuxRow(), 'cls').action, null);
});

// ---------------------------------------------------------------------------------------------
// Linux commands and errors
// ---------------------------------------------------------------------------------------------

test('linux: whoami, id, hostname, pwd, uname, echo', () => {
    const row = linuxRow();
    assert.deepEqual(texts(one(row, 'whoami')), ['svc_print']);
    const uid = FS.uidFor(row);
    assert.match(texts(one(row, 'id'))[0], new RegExp(`^uid=${uid}\\(svc_print\\) gid=${uid}\\(svc_print\\) groups=${uid}\\(svc_print\\)(,\\d+\\([\\w-]+\\))*$`));
    assert.equal(FS.uidFor(row), FS.uidFor(linuxRow()), 'steady for the row');
    assert.deepEqual(texts(one(row, 'hostname')), ['PRN-01']);
    assert.deepEqual(texts(one(row, 'pwd')), ['/home/svc_print']);
    assert.deepEqual(texts(one(row, 'uname')), ['Linux']);
    assert.match(texts(one(row, 'uname -a'))[0], /^Linux PRN-01 \S+ #1 SMP PREEMPT_DYNAMIC Brackmoor Linux x86_64 GNU\/Linux$/);
    assert.deepEqual(texts(one(row, 'echo hello   world')), ['hello world']);
    assert.deepEqual(texts(one(row, 'echo "a  b" \'$HOME\' $HOME $NOPE')), ['a  b $HOME /home/svc_print ']);
    assert.deepEqual(texts(one(row, 'echo')), ['']);
});

test('linux admin: a root shell; shadow says it is not part of this console', () => {
    const row = linuxRow({ access: 'admin' });
    assert.deepEqual(texts(one(row, 'whoami')), ['root']);
    assert.deepEqual(texts(one(row, 'id')), ['uid=0(root) gid=0(root) groups=0(root)']);
    assert.deepEqual(texts(one(row, 'pwd')), ['/root']);
    const r = one(row, 'cat /etc/shadow');
    assert.equal(texts(r).length, 1);
    assert.match(texts(r)[0], /part of this console/);
    assert.equal(r.lines[0][0].cls, 'note');
    assert.deepEqual(texts(one(linuxRow(), 'cat /etc/shadow')), ['cat: /etc/shadow: Permission denied']);
    assert.ok(texts(one(linuxRow(), 'ls /etc')).join(' ').includes('shadow'), 'listed for everyone');
});

test('linux: the spec errors, word for word', () => {
    const row = linuxRow();
    assert.deepEqual(texts(one(row, 'foo')), ['bash: foo: command not found']);
    assert.deepEqual(texts(one(row, 'cat foo')), ['cat: foo: No such file or directory']);
    assert.deepEqual(texts(one(row, 'cat /etc')), ['cat: /etc: Is a directory']);
    assert.deepEqual(texts(one(row, 'cd foo')), ['bash: cd: foo: No such file or directory']);
    assert.deepEqual(texts(one(row, 'cat /etc/shadow')), ['cat: /etc/shadow: Permission denied']);
    assert.deepEqual(texts(one(row, 'ls foo')), ["ls: cannot access 'foo': No such file or directory"]);
    assert.deepEqual(texts(one(row, 'cd /etc/hosts')), ['bash: cd: /etc/hosts: Not a directory']);
    assert.deepEqual(texts(one(row, 'cd a b')), ['bash: cd: too many arguments']);
    assert.deepEqual(texts(one(row, 'LS')), ['bash: LS: command not found'], 'case matters on Linux');
});

test('a real command we do not have says so honestly, on both systems', () => {
    const changes = (cmd) => `(${cmd} changes files or reaches the network: this console leaves it out)`;
    for (const cmd of ['ssh', 'wget', 'nano', 'rm']) {
        const r = one(linuxRow(), `${cmd} -x`);
        assert.deepEqual(texts(r), [changes(cmd)]);
        assert.equal(r.lines[0][0].cls, 'note');
    }
    for (const cmd of ['top']) assert.deepEqual(texts(one(linuxRow(), cmd)), [`${cmd} isn't part of this console. Type help for what is.`]);
    assert.match(texts(one(linuxRow(), 'sudo -x'))[0], /^\(.*this console.*\)$/);
    for (const cmd of ['powershell', 'del']) assert.deepEqual(texts(one(winRow(), cmd)), [changes(cmd)]);
    assert.deepEqual(texts(one(winRow(), 'PowerShell.exe')), [changes('powershell')]);
    assert.deepEqual(texts(one(winRow(), 'quser')), ["quser isn't part of this console. Type help for what is."]);
    // Tools that read, on both systems, are real now
    assert.ok(texts(one(linuxRow(), 'ps')).length > 1);
    assert.ok(texts(one(winRow(), 'tasklist')).length > 1);
});

test('linux ls: plain, -l, -a, -la, folders and files, the desktop note in the home folder', () => {
    const row = linuxRow();
    assert.deepEqual(texts(one(row, 'ls /')), ['bin  boot  dev  etc  home  lib  opt  proc  root  run  sbin  srv  sys  tmp  usr', 'var']);
    assert.deepEqual(texts(one(row, 'ls')), ['Desktop  Downloads  Music  Pictures  Public  Templates  Videos',
        'The desktop is separate: type desktop to open it.']);
    assert.equal(one(row, 'ls').lines[1][0].cls, 'note');
    assert.deepEqual(texts(one(row, 'ls -a /tmp')), ['.  ..  .ICE-unix  .X11-unix']);
    const la = texts(one(row, 'ls -la', null, ENV));
    assert.match(la[0], /^total \d+$/);
    // System and home folders carry the install's date, not today's
    assert.match(la[1], /^drwxr-x--- 10 svc_print svc_print 4096 [A-Z][a-z]{2} [ \d]\d  202\d \.$/);
    assert.match(la[2], /^drwxr-xr-x  3 root      root      4096 [A-Z][a-z]{2} [ \d]\d  202\d \.\.$/);
    assert.equal(la[la.length - 1], 'The desktop is separate: type desktop to open it.');
    for (const flags of ['-al', '-l -a']) assert.deepEqual(texts(one(row, `ls ${flags}`, null, ENV)), la);
    const l = texts(one(row, 'ls -l /etc', null, ENV));
    assert.match(l[0], /^total \d+$/);
    assert.equal(l.length, 17);
    assert.match(l[13], /^-rw-r----- 1 root shadow\s+0 [A-Z][a-z]{2} [ \d]\d  202\d shadow$/);
    // No time given: the date is left out, never invented
    assert.match(texts(one(row, 'ls -l /etc'))[13], /^-rw-r----- 1 root shadow\s+0 shadow$/);
    assert.deepEqual(texts(one(row, 'ls /etc/hosts')), ['/etc/hosts']);
    assert.match(texts(one(row, 'ls -z'))[0], /^ls: invalid option -- 'z'$/);
});

test('linux ip a: the real layout, only the row address on eth0', () => {
    const out = texts(one(linuxRow(), 'ip a'));
    assert.match(out[0], /^1: lo: /);
    assert.ok(out.some(l => /^2: eth0: /.test(l)));
    assert.ok(out.includes('    inet 10.20.0.12/24 brd 10.20.0.255 scope global eth0'), 'no prefix given: /24');
    const mac = out.find(l => /link\/ether/.test(l)).trim().split(' ')[1];
    assert.match(mac, /^52:54:00(:[0-9a-f]{2}){3}$/, 'no MAC given: a steady one from the row');
    assert.deepEqual(texts(one(linuxRow(), 'ip a')), out);
    assert.ok(out.includes('    inet6 ::1/128 scope host'));
    const eui = mac.split(':').map(x => parseInt(x, 16));
    assert.equal(out[out.length - 2], `    inet6 fe80::5054:ff:fe${eui[3].toString(16)}:${((eui[4] << 8) | eui[5]).toString(16)}/64 scope link`);
    assert.equal(out.filter(l => l === '       valid_lft forever preferred_lft forever').length, 4, 'lo v4, lo v6, eth0 v4, eth0 link');
    assert.ok(!out.some(l => /10\.20\.0\.1\b/.test(l)), 'no gateway in ip a');
    const inet = out.filter(l => /^\s+inet /.test(l));
    assert.equal(inet.length, 2, 'loopback and the row address');
    assert.deepEqual(texts(one(linuxRow(), 'ip addr')), out);
    const bare = texts(one({ ...linuxRow(), address: '' }, 'ip a'));
    assert.equal(bare.filter(l => /^\s+inet /.test(l)).length, 1);
    assert.deepEqual(texts(one(linuxRow(), 'ip route')), ['default via 10.20.0.1 dev eth0', '10.20.0.0/24 dev eth0 proto kernel scope link src 10.20.0.12'],
        'one card: the default route and the link route, as ip route prints them');
});

test('linux help lists the commands', () => {
    const out = texts(one(linuxRow(), 'help'));
    for (const c of ['whoami', 'id', 'hostname', 'pwd', 'cd', 'ls', 'cat', 'uname', 'ip a', 'echo', 'clear', 'desktop', 'background', 'exit']) {
        assert.ok(out.some(l => l.trimStart().startsWith(c)), c);
    }
});

// ---------------------------------------------------------------------------------------------
// Windows commands and errors
// ---------------------------------------------------------------------------------------------

test('windows: whoami lower case, hostname, ver, ipconfig, echo', () => {
    const row = winRow();
    assert.deepEqual(texts(one(row, 'whoami')), ['ws-07\\raffle']);
    assert.deepEqual(texts(one({ ...winRow(), host: 'PRN-01', session: { username: 'svc_print' } }, 'whoami')), ['prn-01\\svc_print']);
    assert.deepEqual(texts(one(row, 'hostname')), ['WS-07']);
    assert.ok(texts(one(row, 'ver')).some(l => /^Microsoft Windows \[Version 10\.0\.(19045|22621|22631)\.\d{4}\]$/.test(l)));
    const ip = texts(one(row, 'ipconfig'));
    assert.ok(ip.includes('Windows IP Configuration'));
    assert.deepEqual(ip.slice(-3), ['   IPv4 Address. . . . . . . . . . . : 10.20.0.30',
        '   Subnet Mask . . . . . . . . . . . : 255.255.255.0', '   Default Gateway . . . . . . . . . : 10.20.0.1']);
    assert.match(ip.find(l => /Link-local/.test(l)), /: fe80::5054:ff:fe[0-9a-f]{1,2}:[0-9a-f]{1,4}%\d+$/);
    assert.ok(!texts(one({ ...winRow(), address: null }, 'ipconfig')).some(l => /IPv4/.test(l)));
    assert.deepEqual(texts(one(row, 'echo %USERNAME% on %COMPUTERNAME% %NOPE%')), ['raffle on WS-07 %NOPE%']);
    assert.deepEqual(texts(one(row, 'echo')), ['ECHO is on.']);
    assert.deepEqual(texts(one(row, 'WHOAMI')), ['ws-07\\raffle'], 'case does not matter');
});

test('windows: the spec errors, word for word', () => {
    const row = winRow();
    assert.deepEqual(texts(one(row, 'foo')), ["'foo' is not recognized as an internal or external command,", 'operable program or batch file.']);
    assert.equal(texts(one(row, 'foo')).join(' '), "'foo' is not recognized as an internal or external command, operable program or batch file.");
    assert.deepEqual(texts(one(row, 'cd nope')), ['The system cannot find the path specified.']);
    assert.deepEqual(texts(one(row, 'type nope.txt')), ['The system cannot find the file specified.']);
    assert.deepEqual(texts(one(row, 'type nope\\x.txt')), ['The system cannot find the path specified.']);
    assert.deepEqual(texts(one(row, 'cd D:\\')), ['The system cannot find the drive specified.']);
});

test('windows dir: volume, directory and totals lines; /b; the desktop note', () => {
    const out = texts(one(winRow(), 'dir', null, ENV));
    assert.match(out[0], /^ Volume in drive C/);
    assert.match(out[1], /^ Volume Serial Number is [0-9A-F]{4}-[0-9A-F]{4}$/);
    assert.equal(out[3], ' Directory of C:\\Users\\raffle');
    assert.ok(out.some(l => /^\d\d\/\d\d\/202\d  \d\d:\d\d\s+<DIR>\s+Desktop$/.test(l)));
    assert.ok(out.some(l => /^\s+0 File\(s\)\s+0 bytes$/.test(l)));
    assert.ok(out.some(l => /^\s+9 Dir\(s\)\s+[\d,]+ bytes free$/.test(l)));
    assert.equal(out[out.length - 1], 'The desktop is separate: type desktop to open it.');
    assert.deepEqual(texts(one(winRow(), 'dir /b')), ['AppData', 'Desktop', 'Documents', 'Downloads', 'Favorites', 'Music', 'Videos']);
    assert.ok(!texts(one(winRow(), 'dir')).some(l => /2026/.test(l)), 'no time given: no date');
    const etc = texts(one(winRow(), 'dir C:\\Windows\\System32\\drivers\\etc'));
    assert.ok(etc.some(l => /\s\d+ hosts$/.test(l)));
    assert.ok(etc.some(l => /^\s+4 File\(s\)/.test(l)));
    assert.deepEqual(texts(one(winRow(), 'dir nope\\deeper')), ['The system cannot find the path specified.']);
    assert.equal(texts(one(winRow(), 'dir nope')).pop(), 'File Not Found');
});

test('windows cd and type: case ignored, .., \\, forward slashes, cd.. and cd\\', () => {
    const row = winRow();
    const r = session(row, ['cd ..', 'cd', 'cd\\', 'cd', 'cd users\\RAFFLE\\desktop', 'cd', 'cd..', 'cd ../..', 'cd',
        'cd c:/windows/SYSTEM32/drivers/ETC', 'type HOSTS', 'cd ..\\..\\..\\..\\..\\..', 'cd']);
    assert.deepEqual(texts(r[1]), ['C:\\Users']);
    assert.deepEqual(texts(r[3]), ['C:\\']);
    assert.deepEqual(texts(r[5]), ['C:\\Users\\raffle\\Desktop'], 'canonical case shown');
    assert.deepEqual(texts(r[8]), ['C:\\']);
    assert.equal(r[9].state.cwd, 'C:\\Windows\\System32\\drivers\\etc');
    const hostsFile = texts(r[10]);
    assert.equal(hostsFile.length, 6);
    assert.ok(hostsFile.slice(0, 4).every(l => l.startsWith('#')), 'only comments above the entries');
    assert.match(hostsFile[4], /^127\.0\.0\.1\s+localhost$/);
    assert.match(hostsFile[5], /^10\.20\.0\.30\s+WS-07$/);
    assert.deepEqual(texts(r[12]), ['C:\\'], 'never above the root');
    assert.deepEqual(texts(one(row, 'type C:\\Users')), ['Access is denied.']);
    assert.deepEqual(texts(one(row, 'cd C:\\Windows\\System32\\drivers\\etc\\hosts')), ['The directory name is invalid.']);
    assert.ok(texts(one(row, 'help')).some(l => /^\s+dir/.test(l)));
});

// ---------------------------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------------------------

test('linux paths: .., ., ~, absolute, relative, never above the root', () => {
    const row = linuxRow();
    const r = session(row, ['cd ..', 'pwd', 'cd ./svc_print/.', 'pwd', 'cd /var/log', 'pwd', 'cd ../../etc', 'pwd',
        'cd ~', 'pwd', 'cd /../../..', 'pwd', 'cd', 'pwd', 'cd ~/../..//tmp/', 'pwd', 'cat ../etc/hostname']);
    assert.deepEqual([1, 3, 5, 7, 9, 11, 13, 15].map(i => texts(r[i])[0]),
        ['/home', '/home/svc_print', '/var/log', '/etc', '/home/svc_print', '/', '/home/svc_print', '/tmp']);
    assert.deepEqual(texts(r[16]), ['PRN-01']);
    assert.deepEqual(texts(one(row, 'cat /etc/hosts/')), ['cat: /etc/hosts/: Not a directory']);
});

test('a bad or hostile state folder falls back to the home folder', () => {
    const row = linuxRow();
    for (const cwd of [undefined, null, '', 'etc', '/nope', '/etc/hosts', '/__proto__', 'C:\\', 42, 'x'.repeat(5000)]) {
        assert.equal(one(row, 'pwd', { cwd }).state.cwd, '/home/svc_print', String(cwd).slice(0, 20));
    }
    assert.equal(one(winRow(), 'cd', { cwd: '/etc' }).state.cwd, 'C:\\Users\\raffle');
    assert.equal(one(row, 'pwd', 'nonsense').state.cwd, '/home/svc_print');
});

test('no path reaches an object key', () => {
    for (const row of [linuxRow(), winRow()]) {
        const cmds = FS.systemFor(row) === 'windows' ? ['cd', 'type', 'dir'] : ['cd', 'cat', 'ls'];
        for (const key of ['__proto__', 'constructor', 'prototype', 'hasOwnProperty', 'toString', '__proto__/..', 'constructor/name']) {
            for (const c of cmds) {
                const r = one(row, `${c} ${key}`);
                assert.equal(r.state.cwd, home(row).cwd, `${c} ${key}`);
                assert.ok(!texts(r).some(l => /function|\[object|native code/.test(l)), `${c} ${key}`);
            }
        }
    }
    assert.equal({}.polluted, undefined);
    assert.equal(FS.nodeAt(FS.fsFor(linuxRow()), ['__proto__']), null);
});

// ---------------------------------------------------------------------------------------------
// Missing fields and hostile text
// ---------------------------------------------------------------------------------------------

test('missing row fields: no throw, plain fallbacks, no invented address', () => {
    for (const row of [null, undefined, {}, { id: 'H' }, { id: 'H', session: null }, { id: 'H', services: 'x', session: 'y' }]) {
        const r = SH.enter(row, null);
        assert.equal(r.state.cwd, '/home/user');
        for (const line of ['whoami', 'id', 'hostname', 'ip a', 'cat /etc/hosts', 'cat /etc/passwd', 'ls -la', 'exit', 'help']) {
            const out = texts(SH.run(line, r.state, row, null));
            assert.ok(!out.some(l => /undefined|null|NaN|\[object/.test(l)), `${line}: ${out}`);
        }
        assert.deepEqual(texts(SH.run('cat /etc/hosts', r.state, row, null)).length, 1, 'localhost only');
    }
    assert.equal(SH.promptFor(null, null), 'user@host:~$');
    assert.equal(SH.promptFor({ id: 'H', session: { displayName: '' } }, null), 'user@host:~$');
});

test('hostile text: control characters, markup, long names, path tricks in the account', () => {
    const nasty = {
        id: `<b>PRN\u0007${'x'.repeat(500)}`, kind: 'pc', label: 'Linux box', address: '10.0.0.1\u001b[31m', services: [],
        session: { username: '../../etc\u0000', displayName: `<script>\u202e${'y'.repeat(500)}:root:0` }
    };
    const fs = FS.fsFor(nasty);
    assert.match(fs.account, /^[A-Za-z0-9._-]{1,32}$/);
    assert.notEqual(fs.account, '..');
    assert.match(fs.host, /^[A-Za-z0-9.-]{1,32}$/);
    assert.equal(fs.address, '', 'an address that is not one is left out');
    const all = [];
    let state = SH.enter(nasty, null).state;
    for (const line of ['whoami', 'id', 'hostname', 'cat /etc/passwd', 'cat /etc/hosts', 'ls -la /home', 'ip a', 'pwd', 'exit',
        'echo \u0007\u001b[2J<i>hi</i>', `cat ${'z'.repeat(3000)}`, `\u0000${'q'.repeat(5000)}`]) {
        const r = SH.run(line, state, nasty, null);
        state = r.state;
        all.push(...r.lines);
    }
    all.push([{ text: SH.promptFor(nasty, state) }]);
    for (const l of all) {
        for (const s of l) {
            assert.ok(!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e]/.test(s.text), JSON.stringify(s.text).slice(0, 80));
            assert.ok(s.text.length <= 1100);
        }
    }
    const passwd = texts(SH.run('cat /etc/passwd', state, nasty, null));
    assert.equal(passwd.length, 14);
    assert.equal(passwd[13].split(':').length, 7, 'the display name cannot add passwd fields');
});

test('input: at most 1000 characters; control characters cleaned', () => {
    const r = one(linuxRow(), `echo ${'a'.repeat(2000)}`);
    assert.equal(texts(r)[0].length, 1000 - 5);
    assert.ok(!/\u0007/.test(texts(one(linuxRow(), 'echo a\u0007b'))[0]));
});

// ---------------------------------------------------------------------------------------------
// State, purity, no hints
// ---------------------------------------------------------------------------------------------

test('the state, row and view passed in are never changed', () => {
    const row = deepFreeze(linuxRow());
    const view = deepFreeze({ hosts: [row] });
    const state = deepFreeze({ cwd: '/home/svc_print', pending: null });
    for (const line of ['cd /etc', 'ls -la', 'background', 'exit', 'desktop', 'cat passwd', 'clear']) {
        const r = SH.run(line, state, row, view);
        assert.notEqual(r.state, state);
    }
    SH.suspend(state, row, view);
    SH.complete('cat /e', state, row, view);
    SH.promptFor(row, state, view);
    assert.deepEqual(state, { cwd: '/home/svc_print', pending: null });
});

test('pure: the same call gives the same answer; no clock, random source, storage or DOM in the code', () => {
    const run = () => ['id', 'ls -la /etc', 'ip a', 'dir', 'exit'].map(l => [texts(one(linuxRow(), l, null, ENV)), texts(one(winRow(), l, null, ENV))]);
    assert.deepEqual(run(), run());
    for (const f of ['cli-gen/session-shell.js', 'cli-gen/session-fs.js']) {
        const src = readFileSync(join(NV, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
            .replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
        for (const re of [/\bDate\b/, /Math\.random/, /performance\.now/, /\bcrypto\b/, /localStorage/, /\bdocument\b/, /\bwindow\b/, /fetch\(/, /\bimport\s*\(/]) {
            assert.doesNotMatch(src, re, `${f}: ${re}`);
        }
    }
});

test('no hint: findings, decoys and attacks on the row change nothing the shell prints', () => {
    const base = linuxRow();
    const variants = [
        { ...base, findings: [{ id: 'f1', alias: 'weak-1', status: 'unconfirmed', service: 'ssh' }] },
        { ...base, findings: [{ id: 'f1', alias: 'weak-1', status: 'false', decoy: true, service: 'ssh' }] },
        { ...base, findings: [{ id: 'f2', alias: 'weak-2', status: 'confirmed', class: 'default_credentials', service: 'ipp' }] }
    ];
    const lines = ['id', 'ls -la /', 'ls -la /etc', 'cat /etc/passwd', 'cat /etc/hosts', 'ip a', 'uname -a', 'help', 'exit'];
    const of = (row) => lines.map(l => texts(one(row, l, null, ENV)));
    for (const v of variants) assert.deepEqual(of(v), of(base));
});

test('lines: classes from the five, fixed text within 78 characters, TEMPLATES frozen', () => {
    assert.ok(Object.isFrozen(SH.TEMPLATES));
    assert.equal(SH.id, 'session-shell');
    for (const row of [linuxRow({ access: 'admin' }), linuxRow(), winRow()]) {
        const lines = ['help', 'ls -la /etc', 'ip a', 'dir', 'ipconfig', 'ver', 'exit', 'sudo', 'ls | x', 'cat /etc/passwd', 'cat /etc/shadow']
            .flatMap(l => one(row, l, null, ENV).lines).concat(SH.enter(row, null).lines);
        for (const l of lines) {
            for (const s of l) if (s.cls) assert.ok(CLASSES.includes(s.cls), s.cls);
            const t = l.map(s => s.text).join('');
            assert.ok(t.length <= 78, t);
        }
    }
});

test('the fixed text says nothing that looks like a clue: no passwords, notes or tempting names', () => {
    const fs = FS.fsFor(linuxRow());
    const walk = (node, out = []) => { out.push(node.name); (node.children || []).forEach(c => walk(c, out)); return out; };
    for (const name of walk(fs.root).concat(walk(FS.fsFor(winRow()).root))) {
        assert.doesNotMatch(name, /password|secret|key|backup|note|todo|flag|cred|\.bak|\.txt/i, name);
    }
    assert.equal(FS.nodeAt(fs, ['etc', 'shadow']).lines.length, 0);
});

// ---------------------------------------------------------------------------------------------
// Completion
// ---------------------------------------------------------------------------------------------

test('completion: commands first, then paths; folders take their separator', () => {
    const row = linuxRow();
    const st = home(row);
    assert.deepEqual(SH.complete('whoa', st, row), { completed: 'whoami ', matches: ['whoami'] });
    assert.deepEqual(SH.complete('wh', st, row), { completed: 'wh', matches: ['which', 'who', 'whoami'] });
    assert.deepEqual(SH.complete('c', st, row).matches, ['cat', 'cd', 'clear', 'crontab', 'cut']);
    assert.equal(SH.complete('c', st, row).completed, 'c');
    assert.deepEqual(SH.complete('cd /e', st, row), { completed: 'cd /etc/', matches: ['etc/'] });
    assert.deepEqual(SH.complete('cat /etc/pa', st, row), { completed: 'cat /etc/passwd ', matches: ['passwd'] });
    assert.deepEqual(SH.complete('cat /etc/ho', st, row), { completed: 'cat /etc/host', matches: ['hostname', 'hosts'] });
    assert.deepEqual(SH.complete('cat /nope/x', st, row).matches, []);
    assert.deepEqual(SH.complete('cd __pro', st, row).matches, []);
    assert.deepEqual(SH.complete('zz', st, row), { completed: 'zz', matches: [] });
    const w = winRow();
    assert.deepEqual(SH.complete('IPC', home(w), w), { completed: 'ipconfig ', matches: ['ipconfig'] });
    assert.deepEqual(SH.complete('cd do', home(w), w).matches, ['Documents\\', 'Downloads\\']);
    assert.deepEqual(SH.complete('cd c:\\win', home(w), w), { completed: 'cd c:\\Windows\\', matches: ['Windows\\'] });
    assert.ok(!SH.complete('', st, row).completed.includes('\u0000'));
});

// ---------------------------------------------------------------------------------------------
// What the caller's address book says, and where a beginner goes next
// ---------------------------------------------------------------------------------------------

const BOOK = { hostname: 'prn-01.office.lan', address: '10.20.0.140', mac: '02:00:51:6B:0E:C6', prefix: 24 };
const COMMANDS = ['whoami', 'id', 'hostname', 'pwd', 'uname -a', 'ip a', 'ipconfig', 'cat /etc/hosts', 'cat /etc/hostname',
    'cat /etc/passwd', 'ls -la', 'dir', 'type C:\\Windows\\System32\\drivers\\etc\\hosts', 'echo $HOSTNAME %COMPUTERNAME%',
    'help', 'sessions', 'exit'];

test('the row id appears in no output, prompt or completion', () => {
    const rows = [linuxRow(), winRow(), { ...linuxRow(), host: undefined, name: 'Second floor printer' },
        { ...winRow(), host: undefined, name: undefined, session: {} }];
    for (const row of rows) {
        for (const opts of [{}, BOOK]) {
            const state = SH.enter(row, null, opts).state;
            const said = [SH.promptFor(row, state, null, opts), ...texts(SH.enter(row, null, opts))];
            for (const line of COMMANDS) {
                const r = SH.run(line, state, row, null, opts);
                said.push(...texts(r), SH.promptFor(row, r.state, null, opts));
            }
            said.push(...SH.complete('cat /etc/', state, row, null, opts).matches);
            assert.ok(!said.join('\n').toLowerCase().includes(row.id), said.join('\n'));
        }
    }
});

test('host name: the caller\'s, else the row\'s Hostname, else its name, else host', () => {
    assert.equal(FS.hostFor(linuxRow(), 'lab-9.lab.lan'), 'lab-9');
    assert.equal(FS.hostFor(linuxRow()), 'PRN-01');
    assert.equal(FS.hostFor({ id: 'print01', name: 'Second floor printer' }), 'second-floor-printer');
    assert.equal(FS.hostFor({ id: 'print01' }), 'host');
    assert.deepEqual(texts(one(linuxRow(), 'hostname', null, BOOK)), ['prn-01']);
    assert.deepEqual(texts(one(winRow(), 'hostname', null, { hostname: 'ws-07' })), ['WS-07']);
});

test('ip a and ipconfig print the caller\'s address, MAC and prefix', () => {
    const ip = texts(one(linuxRow(), 'ip a', null, BOOK));
    assert.deepEqual(ip.slice(-5, -2), ['    link/ether 02:00:51:6b:0e:c6 brd ff:ff:ff:ff:ff:ff',
        '    inet 10.20.0.140/24 brd 10.20.0.255 scope global eth0', '       valid_lft forever preferred_lft forever']);
    assert.equal(ip[ip.length - 2], '    inet6 fe80::51ff:fe6b:ec6/64 scope link');
    const last = (opts) => texts(one(linuxRow(), 'ip a', null, opts)).find(l => /^    inet6? (?!127|::1)\S+ .*global/.test(l));
    assert.equal(last({ address: '10.20.5.9', prefix: 22 }), '    inet 10.20.5.9/22 brd 10.20.7.255 scope global eth0');
    assert.equal(last({ address: '10.20.5.9', prefix: 32 }), '    inet 10.20.5.9/32 scope global eth0');
    assert.equal(last({ address: 'fd00::12', prefix: 64 }), '    inet6 fd00::12/64 scope global');
    for (const prefix of [0, 33, '24', 2.5]) assert.equal(last({ prefix }), '    inet 10.20.0.12/24 brd 10.20.0.255 scope global eth0');
    const win = texts(one(winRow(), 'ipconfig', null, BOOK));
    assert.deepEqual(win.slice(-3), ['   IPv4 Address. . . . . . . . . . . : 10.20.0.140',
        '   Subnet Mask . . . . . . . . . . . : 255.255.255.0', '   Default Gateway . . . . . . . . . : 10.20.0.1']);
    assert.equal(texts(one(winRow(), 'ipconfig', null, { address: '10.20.5.9', prefix: 22 })).pop(), '   Default Gateway . . . . . . . . . : 10.20.4.1');
    assert.equal(texts(one(winRow(), 'ipconfig', null, { address: '10.20.0.1' })).pop(), '   Default Gateway . . . . . . . . . :', 'never itself');
    const all = texts(one(winRow(), 'ipconfig /ALL', null, BOOK));
    for (const l of ['   Host Name . . . . . . . . . . . . : PRN-01', '   Physical Address. . . . . . . . . : 02-00-51-6B-0E-C6',
        '   IPv4 Address. . . . . . . . . . . : 10.20.0.140(Preferred)', '   DNS Servers . . . . . . . . . . . : 10.20.0.1']) assert.ok(all.includes(l), l);
    assert.deepEqual(texts(one(winRow(), 'ipconfig /nope')), ['Error: unrecognized or incomplete command line.']);
    assert.match(texts(one(winRow(), 'ipconfig /flushdns'))[0], /changes files/);
});

test('only a real address is printed', () => {
    for (const address of ['....', '::::::', '10.20.0.999', '10.20.0', '1:2', 'abc', ' 10.0.0.1', '010.0.0.1']) {
        assert.equal(FS.addressFor({ address }), '', address);
        assert.equal(FS.addressFor({ address: '10.0.0.2' }, address), '10.0.0.2', address);
    }
    assert.equal(FS.addressFor({ address: 'fd00::1' }), 'fd00::1');
    assert.equal(FS.addressFor({ address: '10.0.0.2' }, '10.0.0.3'), '10.0.0.3');
});

test('--help prints the help line the error sends you to; cat on its own says it would wait for input', () => {
    const row = linuxRow();
    for (const [line, cmd] of [['ls --help', 'ls'], ['uname --help', 'uname'], ['cat --help', 'cat']]) {
        const out = texts(one(row, line));
        assert.deepEqual(out, texts(one(row, `help ${cmd}`)), line);
        assert.ok(out[0].startsWith(cmd), line);
    }
    const r = one(row, 'cat');
    assert.equal(r.lines.length, 1);
    assert.equal(r.lines[0][0].cls, 'note');
    assert.match(texts(r)[0], /^\(cat would wait for typed input/);
});

test('habits from the other system get the real error and then a pointer', () => {
    for (const cmd of ['ls', 'cat hosts', 'pwd', 'ifconfig', 'clear']) {
        const r = one(winRow(), cmd);
        const word = cmd.split(' ')[0];
        assert.equal(texts(r)[0], `'${word}' is not recognized as an internal or external command,`);
        assert.equal(texts(r)[2], 'This is a Windows command shell: type help for its commands.');
        assert.equal(r.lines[2][0].cls, 'note');
    }
    for (const cmd of ['dir', 'ipconfig', 'type x', 'cls']) {
        const out = texts(one(linuxRow(), cmd));
        assert.equal(out.length, 2, cmd);
        assert.equal(out[1], 'This is a Linux shell: type help for its commands.');
    }
});

test('framework commands inside a session say where you are and how to get back', () => {
    for (const row of [linuxRow(), winRow()]) {
        for (const cmd of ['sessions', 'sessions -i 1', 'back', 'msfconsole', 'use 0', 'search smb']) {
            assert.deepEqual(texts(one(row, cmd, null, { session: 2 })),
                ["You are in session 2's shell. background (Ctrl+Z) returns to msf."], cmd);
        }
    }
});

test('a huge row field is cut before it is used', () => {
    const big = 'a'.repeat(2000000);
    const fs = FS.fsFor({ id: big, host: big, name: big, session: { displayName: big } });
    assert.equal(FS.hostSeed({ id: big }), FS.hostSeed({ id: 'a'.repeat(256) }));
    assert.equal(fs.host.length, 32);
});

// ---------------------------------------------------------------------------------------------
// Slice S1f part T: variables, statuses, and the commands answered since review S1
// ---------------------------------------------------------------------------------------------

const said = (row, ...lines) => session(row, lines, ENV).map(texts);
const READS = (cmd) => `(${cmd} only reads, but this console leaves it out)`;

test('$PWD and $? are read command by command; cd - goes back and sets $OLDPWD', () => {
    const row = linuxRow();
    const r = said(row, 'cd /etc; echo $PWD $OLDPWD', 'false; echo $?', 'echo $?', 'cd -', 'env | grep PWD');
    assert.deepEqual(r[0], ['/etc /home/svc_print']);
    assert.deepEqual(r[1], ['1']);
    assert.deepEqual(r[2], ['0']);
    assert.deepEqual(r[3], ['/home/svc_print']);
    assert.deepEqual(r[4], ['PWD=/home/svc_print', 'OLDPWD=/etc']);
    assert.deepEqual(said(row, 'cd -')[0], ['bash: cd: OLDPWD not set']);
});

test('$? after each kind of tool: found, no match, not found, wrong option', () => {
    const status = (line) => said(linuxRow(), `${line} >/dev/null 2>&1; echo $?`)[0].at(-1);
    for (const [line, want] of [['cat /etc/hosts', '0'], ['grep zzz /etc/passwd', '1'], ['nosuch', '127'], ['ls /nope', '2'],
        ['ls -%', '2'], ['ss -Z', '255'], ['ps -%', '1'], ['uname -z', '1'], ['help nosuch', '1'], ['which nosuch', '1'], ['ssh x', '1']]) {
        assert.equal(status(line), want, line);
    }
});

test('Windows: %errorlevel% carries from line to line', () => {
    const r = said(winRow(), 'type nope', 'echo %errorlevel%', 'nosuch', 'echo %ERRORLEVEL%', 'ver', 'echo %errorlevel%');
    assert.deepEqual([r[1], r[3], r[5]], [['1'], ['9009'], ['0']]);
});

test('uname flags and ver read the machine’s own files', () => {
    const release = said(linuxRow(), 'cat /proc/version')[0][0].split(' ')[2];
    const r = said(linuxRow(), 'uname -r', 'uname -sm', 'uname -n');
    assert.deepEqual(r, [[release], ['Linux x86_64'], ['PRN-01']]);
    const build = said(winRow(), 'type C:\\Windows\\INF\\setupapi.dev.log')[0].join('\n').match(/OS Version = (10\.0\.\d+)/)[1];
    assert.match(build, /^10\.0\.(19045|22621|22631)$/, 'a retail build');
    const full = said(winRow(), 'ver')[0].join('\n').match(/\[Version (10\.0\.\d+\.\d+)\]/)[1];
    assert.ok(full.startsWith(`${build}.`), full);
    const cbs = said({ ...winRow(), session: { displayName: 'Raffle', access: 'admin' } }, 'type C:\\Windows\\Logs\\CBS\\CBS.log')[0].join('\n');
    for (const v of cbs.match(/10\.0\.\d+\.\d+/g) || []) assert.equal(v, full, 'CBS names the same build');
});

test('commands that only read and are left out get our note, not the "changes" one', () => {
    for (const [row, line, cmd] of [[linuxRow(), 'systemctl status ssh', 'systemctl'], [linuxRow(), 'systemctl list-units', 'systemctl'],
        [linuxRow(), 'mount', 'mount'], [winRow(), 'sc query', 'sc'], [winRow(), 'wmic os get caption', 'wmic']]) {
        const r = one(row, line);
        assert.deepEqual(texts(r), [READS(cmd)], line);
        assert.equal(r.lines[0][0].cls, 'note', line);
    }
    assert.match(texts(one(linuxRow(), 'systemctl stop ssh'))[0], /changes files/);
});

test('which, date and where answer from the machine', () => {
    assert.deepEqual(said(linuxRow(), 'which ls nosuch')[0], ['/usr/bin/ls']);
    assert.deepEqual(said(linuxRow(), 'date')[0], ['Thu 31 Dec 22:02:00 GMT 2026']);
    assert.deepEqual(said(linuxRow(), 'date +%F')[0], ['2026-12-31']);
    assert.deepEqual(said(winRow(), 'where cmd')[0], ['C:\\Windows\\System32\\cmd.exe']);
    assert.deepEqual(said(winRow(), 'where nosuch')[0], ['INFO: Could not find files for the given pattern(s).']);
});

test('dir /s walks the folders, /b gives bare paths, /a says it does not filter', () => {
    const bare = said(winRow(), 'dir /s /b C:\\Users')[0];
    assert.ok(bare.includes('C:\\Users\\raffle\\AppData\\Local'), 'reaches nested folders');
    const full = said(winRow(), 'dir /s C:\\Users')[0];
    assert.ok(full.some(t => t.includes('Total Files Listed')));
    const a = said(winRow(), 'dir /a:h')[0];
    assert.ok(a.some(t => /doesn't filter by attribute/.test(t)) && a.some(t => t.includes('Directory of C:\\Users\\raffle')));
});

test('ps cuts a long user name with + and ss writes ESTAB', () => {
    const row = linuxRow({ username: 'svc_printing' });
    const ps = said(row, 'ps aux')[0];
    assert.ok(ps.some(t => t.startsWith('svc_pri+ ')));
    assert.ok(!ps.some(t => t.startsWith('svc_printing ')));
    // A connection needs a far end: the session's own address comes in `from`
    const ss = session(row, ['ss -tna'], { ...ENV, from: '10.20.0.5' }).map(texts)[0].join('\n');
    assert.match(ss, /^ESTAB /m);
    assert.doesNotMatch(ss, /ESTABLISHED/);
});

test('a line past the limit says the line was too long, with or without a quote left open', () => {
    const plain = one(linuxRow(), `echo ${'a'.repeat(1100)}`);
    assert.equal(texts(plain).at(-1), '(line too long: only its first 1000 characters were read)');
    const quoted = one(linuxRow(), `echo "${'a'.repeat(1100)}"`);
    assert.deepEqual(texts(quoted), ['(line too long: nothing was run; this console reads 1000 characters)']);
});

const FROM = { ...ENV, from: '10.20.0.5' };
const saidAs = (opts, row, ...lines) => session(row, lines, opts).map(texts);

test('a reverse shell: its socket goes out to the listener, no tty, no login in who, w or last, 0 users', () => {
    const row = linuxRow();
    const [ss, ps, who, w, last, up, tty] = saidAs(FROM, row, 'ss -tnp', 'ps aux', 'who', 'w', 'last', 'uptime', 'ps');
    const estab = ss.find(t => t.startsWith('ESTAB'));
    assert.match(estab, /10\.20\.0\.12:\d{5}\s+10\.20\.0\.5:4444\s+users:\(\("bash",pid=\d+/);
    assert.ok(!ps.some(t => / pts\/0 /.test(t)), 'no tty for a reverse shell');
    assert.ok(ps.some(t => /\?\s+R\+\s+\S+\s+0:00 ps aux$/.test(t)), ps.join('\n'));
    assert.deepEqual(who, []);
    assert.equal(w.length, 2);
    assert.ok(!last.some(t => t.startsWith('svc_prin')));
    assert.match(up[0], / 0 users, /);
    assert.ok(tty.some(t => / ps$/.test(t)));
});

test('a sign-in: sshd owns :22 to the player, pts/0, still logged in, 1 user', () => {
    const opts = { ...FROM, session: { opened: 'signin' } };
    const row = linuxRow();
    const [ss, ps, who, w, last, up] = saidAs(opts, row, 'ss -tn', 'ps aux', 'who', 'w', 'last', 'uptime');
    assert.match(ss.find(t => t.startsWith('ESTAB')), /10\.20\.0\.12:22\s+10\.20\.0\.5:\d{5}/);
    assert.ok(ps.some(t => / pts\/0 .* ps aux$/.test(t)));
    assert.equal(who.length, 1);
    assert.match(who[0], /^svc_print pts\/0 .*\(10\.20\.0\.5\)$/);
    assert.equal(w.length, 3);
    assert.match(last[0], /still logged in$/);
    assert.match(up[0], / 1 user, /);
});

test('with no from there is no established row at all', () => {
    const [ss] = said(linuxRow(), 'ss -tan');
    assert.ok(!ss.some(t => /ESTAB/.test(t)), ss.join('\n'));
});

test('no printed template, note or help line says simulation', async () => {
    const T = await import(pathToFileURL(join(NV, 'cli-gen/session-tools.js')));
    const M = await import(pathToFileURL(join(NV, 'cli-gen/session-machine.js')));
    for (const t of [...SH.TEMPLATES, ...T.TEMPLATES, ...M.TEMPLATES]) assert.ok(!/simulat/i.test(t), t);
    const lines = [linuxRow(), winRow()].flatMap(row => ['help', 'sudo -l', 'date -d x', 'tail -f /etc/hostname', 'echo $(id)', 'sleep 1 &',
        'net user', 'net user bob', 'cat /etc/shadow', 'dir /a:h', 'echo x > y'].flatMap(l => texts(one(row, l))));
    for (const t of lines) assert.ok(!/simulat/i.test(t), t);
});

test('reg query and netsh show only read; reg add and netsh set change things', () => {
    const row = winRow();
    assert.deepEqual(texts(one(row, 'reg query HKLM\\Software')), ['(reg only reads, but this console leaves it out)']);
    assert.deepEqual(texts(one(row, 'netsh interface show interface')), ['(netsh only reads, but this console leaves it out)']);
    assert.match(texts(one(row, 'reg add HKLM\\Software\\x'))[0], /changes files/);
    assert.match(texts(one(row, 'netsh advfirewall set allprofiles state off'))[0], /changes files/);
});

test('ps aux and ps -ef list the command once, as typed', () => {
    for (const line of ['ps aux', 'ps -ef']) {
        const t = texts(one(linuxRow(), line));
        assert.equal(t.filter(x => /\bps (aux|-ef)$/.test(x)).length, 1, t.join('\n'));
        assert.ok(t.some(x => x.endsWith(line)), line);
    }
});

test('one memory, swap and load figure: free, meminfo, df and uptime agree', () => {
    for (const id of ['zq_row_one', 'mem_a', 'mem_b', 'mem_c', 'mem_d']) {
        const row = { ...linuxRow(), id };
        const info = texts(one(row, 'cat /proc/meminfo'));
        for (const l of info) assert.match(l, /^[A-Za-z]+:\s+\d+ kB$/, l);
        assert.equal(info[0].length, 'MemTotal:        4025356 kB'.length, info[0]);
        const kb = (name) => Number(info.find(l => l.startsWith(`${name}:`)).match(/(\d+) kB/)[1]);
        const free = texts(one(row, 'free'));
        const mem = free[1].trim().split(/\s+/).slice(1).map(Number);
        const swap = free[2].trim().split(/\s+/).slice(1).map(Number);
        assert.equal(mem[0], kb('MemTotal'));
        assert.equal(mem[2], kb('MemFree'));
        assert.equal(mem[5], kb('MemAvailable'));
        assert.equal(swap[0], kb('SwapTotal'));
        const shm = texts(one(row, 'df')).find(l => l.endsWith('/dev/shm')).trim().split(/\s+/);
        assert.ok(Math.abs(Number(shm[1]) - kb('MemTotal') / 2) <= 4, shm.join(' '));
        const avg = texts(one(row, 'cat /proc/loadavg'))[0].split(' ').slice(0, 3).join(', ');
        assert.ok(texts(one(row, 'uptime'))[0].endsWith(`load average: ${avg}`));
    }
});

test('Windows groups carry BUILTIN\\ with the right SIDs, the standard rows, and net user agrees', () => {
    const g = texts(one(winRow(), 'whoami /groups'));
    const sid = (name) => g.find(l => l.startsWith(`${name} `)).split(/\s+/).find(x => /^S-1-/.test(x));
    assert.equal(sid('BUILTIN\\Users'), 'S-1-5-32-545');
    assert.equal(sid('BUILTIN\\Remote Desktop Users'), 'S-1-5-32-555');
    for (const std of ['Everyone', 'NT AUTHORITY\\Authenticated Users', 'LOCAL', 'Mandatory Label\\Medium Mandatory Level']) assert.ok(sid(std), std);
    assert.ok(!g.some(l => /^(Users|Remote Desktop Users) /.test(l)));
    const nu = texts(one(winRow(), 'net user raffle')).find(l => l.startsWith('Local Group Memberships'));
    assert.match(nu, /\*Remote Desktop Users\s+\*Users$/);
    const admin = texts(one(winRow({ access: 'admin' }), 'whoami /groups'));
    assert.ok(admin.some(l => /^BUILTIN\\Administrators\s+Alias\s+S-1-5-32-544 .*Group owner$/.test(l)));
    assert.ok(admin.some(l => /^Mandatory Label\\High Mandatory Level\s+Label\s+S-1-16-12288$/.test(l)));
});

test('ls into a pipe or a file prints one name per line', () => {
    const row = linuxRow();
    const [piped, one1, head, all] = said(row, 'ls /etc | wc -l', 'ls -1 /etc | wc -l', 'ls /etc | head -3', 'ls -1 /etc');
    assert.deepEqual(piped, one1);
    assert.deepEqual(head, all.slice(0, 3));
    assert.deepEqual(said(row, 'ls /etc/hosts /etc/passwd | cat')[0], ['/etc/hosts', '/etc/passwd']);
    assert.ok(said(row, 'ls /etc')[0].length < all.length, 'columns on the screen');
});

test('w, who, users and uptime show a signed-in session, since env.since', () => {
    const opts = { ...FROM, env: { when: '2026-12-31 11:00 GMT', since: '2026-12-31 10:52 GMT' } };
    {
        const o = { ...opts, session: { opened: 'signin' } };
        const tty = 'pts/0';
        const [who, w, users, up] = saidAs(o, linuxRow(), 'who', 'w', 'users', 'uptime');
        assert.equal(who.length, 1);
        assert.ok(who[0].startsWith(`svc_print ${tty} `) || who[0].startsWith(`svc_print ${tty.padEnd(12)}`), who[0]);
        assert.match(who[0], /2026-12-31 10:52/);
        assert.match(w[2], /^svc_prin .* 10:52 .* w$/);
        assert.deepEqual(users, ['svc_print']);
        assert.match(up[0], / 1 user, /);
    }
});

test('cmd ends the command word at ; , and =', () => {
    const row = winRow();
    for (const [typed, plain] of [['dir;', 'dir'], ['whoami;', 'whoami'], ['hostname,', 'hostname'], ['dir=/b', 'dir /b'], ['echo;', 'echo'], ['echo;hi', 'echo hi']]) {
        assert.deepEqual(texts(one(row, typed)), texts(one(row, plain)), typed);
    }
});

test('head -n -N, tail -n +BIG and a bad count', () => {
    const row = linuxRow();
    const [all, most, short, big, bad, dash] = said(row, 'cat /etc/passwd', 'head -n -1 /etc/passwd', 'head -2 /etc/passwd',
        'tail -n +999999999 /etc/passwd', 'head -n -1x /etc/passwd', 'tail -n -2 /etc/passwd');
    assert.deepEqual(most, all.slice(0, -1));
    assert.deepEqual(short, all.slice(0, 2));
    assert.deepEqual(big, []);
    assert.deepEqual(bad, ["head: invalid number of lines: '-1x'"]);
    assert.deepEqual(dash, all.slice(-2));
});

test('a long unset name, yes, for', () => {
    const row = linuxRow();
    assert.deepEqual(said(row, `echo \${${'n'.repeat(200)}}`)[0], ['']);
    assert.deepEqual(said(row, 'yes')[0], ["yes isn't part of this console. Type help for what is."]);
    assert.deepEqual(texts(one(winRow(), 'for %i in (*) do echo %i')), ["for isn't part of this console. Type help for what is."]);
});

test('find /c "/" counts slashes, and ~root is /root', () => {
    const win = winRow();
    const piped = texts(one(win, 'echo a/b | find /c "/"'));
    assert.deepEqual(piped, ['1']);
    assert.deepEqual(texts(one(win, 'echo ab | find /c "/"')), ['0']);
    assert.deepEqual(texts(one(win, 'echo a | find /q "a"')), ['FIND: Invalid switch']);
    assert.deepEqual(said(linuxRow(), 'cd ~root')[0], ['bash: cd: /root: Permission denied']);
    assert.deepEqual(said(linuxRow({ access: 'admin' }), 'cd ~root', 'pwd')[1], ['/root']);
});

// ---------------------------------------------------------------------------------------------
// Account folders (live-g2 item 2): one for every account the shell shows, none for any other; a folder it
// can't open says so, never "not found"
// ---------------------------------------------------------------------------------------------

const dbRow = (session = {}, scanned = true) => ({
    id: 'zq_row_db', host: 'DB-02', kind: 'server', name: 'Database server', address: '10.20.0.41', scanned,
    services: [{ name: 'ssh', port: 22 }, { name: 'http', port: 80, product: 'Apache httpd' }, { name: 'mysql', port: 3306, product: 'MySQL' }],
    session: { username: 'dbops', ...session }
});
const homeDirs = (passwd, re) => passwd.map(l => l.split(':')).filter(f => f.length === 7 && re.test(f[5])).map(f => [f[0], f[5]]);

test('account folders: /home and every service home passwd lists are there; nothing else is', () => {
    for (const row of [linuxRow(), dbRow(), dbRow({ access: 'admin' })]) {
        const [passwd, homes] = session(row, ['cat /etc/passwd', 'ls -1 /home']).map(texts);
        assert.deepEqual(homes, homeDirs(passwd, /^\/home\//).map(([, h]) => h.split('/')[2]).sort());
        for (const [name, dir] of homeDirs(passwd, /^\/var\/lib\//)) {
            const [got] = session(row, [`ls -ld ${dir}`]).map(texts);
            assert.match(got[0], new RegExp(`^drwx------ \\d+ ${name} ${name} .* ${dir}$`), got.join('\n'));
        }
    }
    // the service account's folder, as that account can't share it
    assert.ok(homeDirs(texts(one(dbRow(), 'cat /etc/passwd')), /^\/var\/lib\//).length >= 1, 'a service account with its own home');
    const mine = dbRow();
    const dir = homeDirs(texts(one(mine, 'cat /etc/passwd')), /^\/var\/lib\//)[0][1];
    assert.deepEqual(said(mine, `ls ${dir}`, `cd ${dir}`)[0], [`ls: cannot open directory '${dir}': Permission denied`]);
    assert.deepEqual(said(mine, `cd ${dir}`)[0], [`bash: cd: ${dir}: Permission denied`]);
    assert.deepEqual(said(dbRow({ access: 'admin' }), `ls ${dir}`)[0], []);
    // a machine no other test has signed in on: an admin would find their profiles too
    const fresh = (session) => ({ ...winRow(session), id: 'zq_row_fresh' });
    const win = texts(one(fresh(), 'dir /b C:\\Users'));
    assert.deepEqual(win, ['Public', 'raffle']);
    assert.deepEqual(texts(one(fresh({ access: 'admin' }), 'dir /b C:\\Users')), ['Public', 'raffle']);
});

test('account folders: an unscanned row prints the same with or without services', () => {
    const lines = ['cat /etc/passwd', 'ls -la /home', 'ls -la /var/lib', 'ls -la /var/lib/mysql', 'ls /'];
    const bare = { ...dbRow({}, false) };
    delete bare.services;
    assert.deepEqual(session(dbRow({}, false), lines).map(texts), session(bare, lines).map(texts));
    const winLines = ['dir C:\\Users', 'dir /b C:\\Users\\raffle', 'dir /b C:\\'];
    const winBare = { ...winRow(), scanned: false };
    delete winBare.services;
    assert.deepEqual(session({ ...winRow(), scanned: false }, winLines).map(texts), session(winBare, winLines).map(texts));
});

test('account folders: below a folder the session cannot open, every tool says denied, never not found', () => {
    const row = linuxRow();
    for (const p of ['/root/.bashrc', '/root/no_such_file']) {
        assert.deepEqual(said(row, `cat ${p}`)[0], [`cat: ${p}: Permission denied`]);
        assert.deepEqual(said(row, `ls ${p}`)[0], [`ls: cannot access '${p}': Permission denied`]);
        assert.deepEqual(said(row, `cd ${p}`)[0], [`bash: cd: ${p}: Permission denied`]);
        assert.deepEqual(said(row, `find ${p}`)[0], [`find: '${p}': Permission denied`]);
        assert.deepEqual(said(row, `grep x ${p}`)[0], [`grep: ${p}: Permission denied`]);
    }
    assert.ok(said(linuxRow({ access: 'admin' }), 'cat /root/.bashrc')[0].length > 3, 'root reads its own files');
    const win = winRow();
    for (const p of ['C:\\Windows\\Temp\\x.log', 'C:\\Windows\\Temp\\sub\\x.log']) {
        for (const cmd of ['dir', 'type', 'cd']) assert.deepEqual(said(win, `${cmd} ${p}`)[0], ['Access is denied.'], `${cmd} ${p}`);
    }
    // a folder that is not there at all still says so
    assert.deepEqual(said(win, 'dir C:\\Users\\nobody_here\\Desktop')[0], ['The system cannot find the path specified.']);
});

test('H1: an admin dir of C:\\Users lists every account that has had a session there', () => {
    const on = (session) => ({ ...winRow(session), id: 'zq_row_users' });
    const listed = (row) => texts(one(row, 'dir C:\\Users')).filter(l => l.includes('<DIR>')).map(l => l.split(/\s+/).at(-1));
    assert.ok(listed(on({ username: 'samj' })).includes('samj'));
    // signed in again as someone else, without admin: that profile only
    assert.ok(!listed(on({ username: 'priya' })).includes('samj'));
    const admin = listed(on({ username: 'itadmin', access: 'admin' }));
    for (const name of ['samj', 'priya', 'itadmin', 'Public']) assert.equal(admin.filter(n => n === name).length, 1, name);
    // another machine's accounts stay on that machine
    assert.ok(!listed({ ...winRow({ username: 'itadmin', access: 'admin' }), id: 'zq_row_elsewhere' }).includes('samj'));
});
