// session-tools.js: the reader, the safe matcher, globs and the tools over hand-made facts. Run: node test/js/session-tools.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as T from '../../public/break_escape/js/minigames/network-view/cli-gen/session-tools.js';

let passed = 0;
let failed = 0;
function test(name, fn) {
    try { fn(); passed++; } catch (err) { failed++; console.error(`FAIL ${name}\n  ${err.message}`); }
}

const file = (name, lines, extra = {}) => ({ name, dir: false, lines, owner: 'svc_print', group: 'svc_print', mode: '-rw-r--r--', ...extra });
const folder = (name, children, extra = {}) => ({ name, dir: true, children, owner: 'root', group: 'root', mode: 'drwxr-xr-x', ...extra });
const root = folder('', [
    folder('etc', [file('hostname', ['print01'], { owner: 'root', group: 'root' }), file('shadow', ['x'], { owner: 'root', group: 'shadow', mode: '-rw-r-----', deny: 'shadow' })]),
    folder('home', [folder('svc_print', [file('notes.txt', ['alpha', 'beta', 'Alpha two', 'gamma', 'beta']), file('.profile', ['# profile'])], { owner: 'svc_print', group: 'svc_print' })]),
    folder('root', [file('todo', ['x'], { owner: 'root', group: 'root', mode: '-rw-------' })], { mode: 'drwx------' }),
    folder('srv', [file('secret.cfg', ['x'])], { deny: 'admin', mode: 'drwx------' })
]);
const facts = {
    processes: [
        { pid: 1, ppid: 0, user: 'root', cpu: 0, mem: 0.3, vsz: 167000, rss: 12000, tty: '?', stat: 'Ss', start: '08:00', time: '0:02', command: '/sbin/init' },
        { pid: 812, ppid: 1, user: 'root', cpu: 0, mem: 0.2, vsz: 15400, rss: 8000, tty: '?', stat: 'Ss', start: '08:00', time: '0:00', command: 'sshd: /usr/sbin/sshd -D' },
        { pid: 1502, ppid: 1500, user: 'svc_print', cpu: 0, mem: 0.1, vsz: 8900, rss: 5200, tty: 'pts/0', stat: 'Ss', start: '10:00', time: '0:00', command: '-bash' }
    ],
    sockets: [{ proto: 'tcp', address: '0.0.0.0', port: 22, state: 'LISTEN', pid: 812, program: 'sshd' }],
    mounts: [{ source: '/dev/sda1', type: 'ext4', size: 20511312, used: 4194304, avail: 15251952, percent: '22%', target: '/' }],
    env: [['HOME', '/home/svc_print'], ['USER', 'svc_print'], ['SHELL', '/bin/bash']],
    logins: [{ user: 'svc_print', tty: 'pts/0', from: '10.0.0.5', secondsAgo: 60, minutes: null }],
    groups: ['users'],
    cron: [],
    sudo: null,
    uptimeSeconds: 7260
};
const fs = { system: 'linux', account: 'svc_print', user: 'svc_print', admin: false, host: 'print01', home: ['home', 'svc_print'], root, uid: 1001, seed: 12345, facts };
const ctx = (over = {}) => ({ fs: { ...fs, ...over }, facts: T.factsOf({ ...fs, ...over }), cwd: ['home', 'svc_print'], opts: { env: { when: '2026-12-31 22:02' } } });
const run = (cmd, args, input = null, c = ctx()) => T.TOOLS.linux[cmd](c, args, input, { raw: '' }, { HOME: '/home/svc_print' });
const out = (r) => r.items.filter(x => x.k === 'o').map(x => x.text);
const all = (r) => r.items.map(x => `${x.k}:${x.text ?? ''}`);

test('file: no text but a stated size is data; size 0 is empty', () => {
    const tree = folder('', [file('cards.db', [], { bytes: 8192 }), file('none', [], { bytes: 0 }), file('blank', [])]);
    const c = ctx({ root: tree, home: [] });
    c.cwd = [];
    assert.deepEqual(out(run('file', ['cards.db', 'none', 'blank'], null, c)), ['cards.db: data', 'none: empty', 'blank: empty']);
});

test('the reader splits pipes, chains and redirects, with quotes and variables', () => {
    const r = T.readLine(`grep -i 'a b' "$HOME"/x | sort -r && echo \\* ; ls ~ 2>/dev/null`, 'linux', { HOME: '/home/u' });
    assert.equal(r.list.length, 3);
    assert.deepEqual(r.list[0].stages.map(s => s.words.map(w => w.text)), [['grep', '-i', 'a b', '/home/u/x'], ['sort', '-r']]);
    assert.equal(r.list[1].op, '&&');
    assert.equal(r.list[1].stages[0].words[1].glob, false);
    assert.deepEqual(r.list[2].stages[0].redirects, [{ fd: 2, op: '>', target: '/dev/null' }]);
    assert.equal(r.list[2].stages[0].words[1].text, '/home/u');
});

test('the reader gives bash syntax errors and notes', () => {
    assert.deepEqual(T.readLine('| ls', 'linux').error, ["bash: syntax error near unexpected token `|'"]);
    assert.deepEqual(T.readLine("echo 'x", 'linux').error, ["bash: unexpected EOF while looking for matching `''", 'bash: syntax error: unexpected end of file']);
    assert.equal(T.readLine('echo $(id)', 'linux').note, 'subst');
    assert.equal(T.readLine('sleep 5 &', 'linux').note, 'jobs');
    assert.equal(T.readLine(Array(10).fill('cat').join(' | '), 'linux').note, 'stages');
    assert.deepEqual(T.readLine('ls >', 'linux').error, ["bash: syntax error near unexpected token `newline'"]);
});

test('the Windows reader takes ^, quotes, %VAR% and &', () => {
    const r = T.readLine('type "%USERPROFILE%\\a b.txt" & echo x^&y', 'windows', { USERPROFILE: 'C:\\Users\\u' });
    assert.equal(r.list[0].stages[0].words[1].text, 'C:\\Users\\u\\a b.txt');
    assert.equal(r.list[1].stages[0].words[1].text, 'x&y');
});

test('globs expand against the tree; hidden files need a dot; no match stays literal', () => {
    const c = ctx();
    const w = (pat) => ({ text: pat, pat, glob: true });
    assert.deepEqual(T.expandGlob(c.fs, c.cwd, w('*')), ['notes.txt']);
    assert.deepEqual(T.expandGlob(c.fs, c.cwd, w('.*')), ['.profile']);
    assert.deepEqual(T.expandGlob(c.fs, c.cwd, w('/etc/h*')), ['/etc/hostname']);
    assert.deepEqual(T.expandGlob(c.fs, c.cwd, w('*.zip')), ['*.zip']);
    assert.equal(T.globMatch('a*b*c*d', 'a'.repeat(3000)), false);
});

test('the matcher: BRE, ERE, case, classes, and GNU error text', () => {
    assert.equal(T.compileMatcher('^al').test('alpha'), true);
    assert.equal(T.compileMatcher('a\\|z').test('zz'), true);
    assert.equal(T.compileMatcher('(be|ga)m?', { ere: true }).test('gamma'), true);
    assert.equal(T.compileMatcher('ALPHA', { fold: true }).test('alpha'), true);
    assert.equal(T.compileMatcher('[[:digit:]]\\{2\\}').test('a12'), true);
    assert.equal(T.compileMatcher('\\bbeta\\b').test('alphabeta'), false);
    assert.equal(T.compileMatcher('[a').error, 'Unmatched [, [^, [:, [., or [=');
    assert.equal(T.compileMatcher('(a', { ere: true }).error, 'Unmatched ( or \\(');
    assert.equal(T.compileMatcher('a\\{2').error, 'Unmatched \\{');
    assert.equal(T.compileMatcher('\\1').error, 'Invalid back reference');
    assert.equal(T.compileMatcher('x\\').error, 'Trailing backslash');
});

test('hostile patterns finish fast', () => {
    const start = process.hrtime.bigint();
    const lines = [`${'a'.repeat(3000)}!`];
    for (const p of ['(a+)+$', '(a|aa)*c', '(a*)*b', '^(a?){30}a{30}$', '(x+x+)+y', '((a{1,100}){1,100}){1,100}']) {
        const r = run('grep', ['-E', p], lines);
        assert.ok(r.status === 1 || r.status === 2, p);
    }
    assert.ok(Number(process.hrtime.bigint() - start) / 1e6 < 3000);
    assert.deepEqual(all(run('grep', ['-E', '((a{1,100}){1,100}){1,100}'], ['a'])), ['e:grep: Regular expression too big']);
});

test('line -> exact output for the text tools', () => {
    const cases = [
        [['cat', ['notes.txt']], ['alpha', 'beta', 'Alpha two', 'gamma', 'beta']],
        [['head', ['-n', '2', 'notes.txt']], ['alpha', 'beta']],
        [['tail', ['-1', 'notes.txt']], ['beta']],
        [['grep', ['-in', 'alpha', 'notes.txt']], ['1:alpha', '3:Alpha two']],
        [['grep', ['-c', 'beta', 'notes.txt']], ['2']],
        [['grep', ['-v', 'a', 'notes.txt']], []],
        [['wc', ['-l', 'notes.txt']], ['5 notes.txt']],
        [['sort', ['-u', 'notes.txt']], ['Alpha two', 'alpha', 'beta', 'gamma']],
        [['cut', ['-d', ' ', '-f', '2', 'notes.txt']], ['alpha', 'beta', 'two', 'gamma', 'beta']],
        [['find', ['/etc', '-name', 'host*']], ['/etc/hostname']],
        [['find', ['.', '-maxdepth', '1', '-type', 'f']], ['./notes.txt', './.profile']],
        [['file', ['notes.txt', '/etc']], ['notes.txt: ASCII text', '/etc: directory']],
        [['id', []], ['uid=1001(svc_print) gid=1001(svc_print) groups=1001(svc_print),100(users)']],
        [['groups', []], ['svc_print users']],
        [['basename', ['/a/b.txt', '.txt']], ['b']],
        [['dirname', ['/a/b.txt']], ['/a']]
    ];
    for (const [[cmd, args], want] of cases) assert.deepEqual(out(run(cmd, args)), want, `${cmd} ${args.join(' ')}`);
    assert.deepEqual(out(run('uniq', ['-c'], ['a', 'a', 'b'])), ['      2 a', '      1 b']);
    assert.deepEqual(out(run('sort', ['-n', '-r'], ['2', '10', '1'])), ['10', '2', '1']);
    assert.deepEqual(out(run('sort', ['-t', ':', '-k', '2', '-n'], ['a:3', 'b:1'])), ['b:1', 'a:3']);
});

test('real errors, word for word', () => {
    assert.deepEqual(all(run('cat', ['nope'])), ['e:cat: nope: No such file or directory']);
    assert.deepEqual(all(run('cat', ['/etc'])), ['e:cat: /etc: Is a directory']);
    assert.deepEqual(all(run('cat', ['/root/todo'])), ['e:cat: /root/todo: Permission denied']);
    assert.deepEqual(all(run('ls', ['/root'])), ["e:ls: cannot open directory '/root': Permission denied"]);
    assert.deepEqual(all(run('ls', ['-z'])), ["e:ls: invalid option -- 'z'", "e:Try 'ls --help' for more information."]);
    assert.deepEqual(all(run('ls', ['/srv'])), ["e:ls: cannot open directory '/srv': Permission denied"]);
    assert.deepEqual(all(run('head', ['-n'])), ["e:head: option requires an argument -- 'n'", "e:Try 'head --help' for more information."]);
    assert.deepEqual(all(run('basename', [])), ['e:basename: missing operand', "e:Try 'basename --help' for more information."]);
    assert.deepEqual(all(run('grep', [])), ['e:Usage: grep [OPTION]... PATTERNS [FILE]...', "e:Try 'grep --help' for more information."]);
    assert.deepEqual(all(run('man', ['nmap'])), ['e:No manual entry for nmap']);
    assert.deepEqual(all(run('crontab', ['-l'])), ['e:no crontab for svc_print']);
    assert.deepEqual(all(run('cat', ['/etc/shadow'])), ['e:cat: /etc/shadow: Permission denied']);
    assert.equal(run('cat', ['/etc/shadow'], null, ctx({ admin: true })).items[0].k, 'shadow');
    assert.deepEqual(out(run('cat', ['/srv/secret.cfg'], null, ctx({ admin: true }))), ['x']);
});

test('notes read as notes: paged, follow, stdin, sudo', () => {
    const r = run('less', ['notes.txt']);
    assert.equal(r.items.at(-1).k, 'n');
    assert.match(r.items.at(-1).text, /^\(less isn't paged here/);
    assert.equal(run('tail', ['-f', 'notes.txt']).items.at(-1).text, T.NOTES.follow);
    assert.deepEqual(all(run('cat', [])), [`n:${T.fill(T.NOTES.stdin, { cmd: 'cat' })}`]);
    const s = run('sudo', ['-l']);
    assert.deepEqual(all(s), [`n:${T.NOTES.sudoPass}`, 'e:Sorry, user svc_print may not run sudo on print01.']);
});

test('system tools from facts', () => {
    assert.deepEqual(out(run('ps', [])), ['    PID TTY          TIME CMD', '   1502 pts/0    00:00:00 -bash', `${String(1503 + 12345 % 40).padStart(7)} pts/0    00:00:00 ps`]);
    const aux = out(run('ps', ['aux']));
    assert.equal(aux[0], 'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND');
    assert.equal(aux[1], 'root           1  0.0  0.3 167000 12000 ?        Ss   08:00   0:02 /sbin/init');
    assert.equal(out(run('ps', ['-ef']))[0], 'UID          PID    PPID  C STIME TTY          TIME CMD');
    assert.deepEqual(all(run('ps', ['-Z'])), ['e:error: unsupported option (BSD syntax)', 'e:', 'e:For more details see ps(1).']);
    const ssOut = out(run('ss', ['-tlnp']));
    assert.equal(ssOut.length, 2);
    assert.match(ssOut[1], /^LISTEN 0\s+128\s+0\.0\.0\.0:22\s+0\.0\.0\.0:\*$/);
    const ns = out(run('netstat', ['-tulpn']));
    assert.equal(ns[0], '(Not all processes could be identified, non-owned process info');
    assert.match(ns[4], /^tcp\s+0\s+0 0\.0\.0\.0:22\s+0\.0\.0\.0:\*\s+LISTEN\s+-$/);
    assert.deepEqual(out(run('df', ['-h'])), ['Filesystem      Size  Used Avail Use% Mounted on', '/dev/sda1        20G  4.0G   15G  22% /']);
    assert.deepEqual(out(run('env', [])), ['HOME=/home/svc_print', 'USER=svc_print', 'SHELL=/bin/bash']);
    assert.match(out(run('uptime', []))[0], /^ 22:02:00 up  2:01,  1 user,  load average: /);
    const l = out(run('last', []));
    assert.equal(l[0], 'svc_print pts/0        10.0.0.5         Thu Dec 31 22:01   still logged in'.replace('svc_print ', 'svc_prin '));
    assert.match(l[1], /^reboot   system boot  6\.1\.0-12-brackmo Thu Dec 31 20:01   still running$/);
    assert.equal(l[3], 'wtmp begins Thu Dec 31 20:01:00 2026');
    assert.deepEqual(out(run('who', [])), ['svc_print pts/0        2026-12-31 22:01 (10.0.0.5)']);
    assert.equal(out(run('free', ['-h']))[0], '               total        used        free      shared  buff/cache   available');
    assert.deepEqual(out(run('man', ['ls'])).slice(0, 4), ['LS(1)                           User Commands                            LS(1)', '', 'NAME', '       ls - list directory contents']);
});

test('ls gains -l -a -h -R -t', () => {
    const r = out(run('ls', ['-la']));
    assert.equal(r[0], 'total 16');
    assert.equal(r[1], 'drwxr-xr-x 2 svc_print svc_print 4096 Dec 31 22:02 .');
    assert.ok(r.includes('-rw-r--r-- 1 svc_print svc_print   32 Dec 31 22:02 notes.txt'));
    assert.deepEqual(out(run('ls', ['-R', '/home'])), ['/home:', 'svc_print', '', '/home/svc_print:', 'notes.txt']);
    assert.equal(out(run('ls', ['-lh', 'notes.txt']))[0], '-rw-r--r-- 1 svc_print svc_print 32 Dec 31 22:02 notes.txt');
});

test('Windows tools', () => {
    const wroot = folder('', [folder('Users', [folder('svc', [file('a.txt', ['one', 'Two', 'three']), folder('Desktop', [])])])]);
    const wfs = { system: 'windows', account: 'svc', user: 'svc', admin: false, host: 'desk01', home: ['Users', 'svc'], root: wroot, uid: 1001, seed: 99, facts: { ...facts, groups: [] } };
    const c = { fs: wfs, facts: T.factsOf(wfs), cwd: ['Users', 'svc'], opts: { env: { when: '2026-12-31 22:02' } } };
    const W = (cmd, args, input = null, raw = '') => T.TOOLS.windows[cmd](c, args, input, { raw }, {});
    assert.deepEqual(out(W('type', ['a.txt'])), ['one', 'Two', 'three']);
    assert.deepEqual(all(W('type', ['b.txt'])), ['e:The system cannot find the file specified.']);
    assert.deepEqual(out(W('findstr', ['/i', 'two', 'a.txt'])), ['Two']);
    assert.deepEqual(out(W('find', ['/c', 'o', 'a.txt'], null, 'find /c "o" a.txt')), ['---------- A.TXT: 2']);
    assert.deepEqual(all(W('find', ['o', 'a.txt'])), ['e:FIND: Parameter format not correct']);
    assert.deepEqual(out(W('sort', ['/r', 'a.txt'])), ['Two', 'three', 'one']);
    assert.equal(out(W('whoami', []))[0], 'desk01\\svc');
    assert.ok(out(W('whoami', ['/priv'])).includes('SeChangeNotifyPrivilege       Bypass traverse checking             Enabled'));
    assert.deepEqual(out(W('schtasks', ['/query'])), ['INFO: There are no scheduled tasks presently available at your access level.']);
    assert.deepEqual(all(W('net', ['user', 'administrator'])), ['e:The user name could not be found.', 'e:', 'e:More help is available by typing NET HELPMSG 2221.', 'e:']);
    assert.equal(out(W('tasklist', []))[1].trimEnd(), 'Image Name                     PID Session Name        Session#    Mem Usage');
    assert.equal(out(W('netstat', ['-ano']))[1], 'Active Connections');
    assert.equal(out(W('tree', []))[0], 'Folder PATH listing');
    assert.ok(out(W('dir', [])).some(l => /<DIR>\s+Desktop$/.test(l)));
});

test('2,000 junk lines never throw, and every tool takes junk args', () => {
    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed; };
    const alphabet = `ab*?[]{}()|&;<>$"'\\\`~ -./%^!\t0123456789`;
    const names = [...Object.keys(T.TOOLS.linux), ...Object.keys(T.TOOLS.windows)];
    for (let k = 0; k < 2000; k++) {
        let line = '';
        const len = rnd() % 60;
        for (let j = 0; j < len; j++) line += alphabet[rnd() % alphabet.length];
        T.readLine(line, k % 2 ? 'windows' : 'linux', { HOME: '/h' });
        const name = names[rnd() % names.length];
        const sys = T.TOOLS.linux[name] && k % 2 === 0 ? 'linux' : T.TOOLS.windows[name] ? 'windows' : 'linux';
        const args = line.split(/\s+/).filter(Boolean).slice(0, 5);
        T.TOOLS[sys][name](ctx(), args, k % 3 ? null : [line], { raw: line }, {});
        T.compileMatcher(line, { ere: k % 2 === 0 });
    }
});

test('pure: no clock, random source, DOM or storage', () => {
    const src = readFileSync(fileURLToPath(new URL('../../public/break_escape/js/minigames/network-view/cli-gen/session-tools.js', import.meta.url)), 'utf8');
    for (const word of ['Date', 'Math.random', 'window', 'document', 'localStorage', 'fetch', 'XMLHttpRequest', 'innerHTML']) assert.ok(!new RegExp(`\\b${word.replace('.', '\\.')}\\b`).test(src), word);
});

test('TEMPLATES is frozen and notes are bracketed', () => {
    assert.ok(Object.isFrozen(T.TEMPLATES));
    for (const note of Object.values(T.NOTES)) assert.match(note, /^\(.*\)$/);
});

test('a connection shows its own peer, none without one; a reverse shell is 0 users and has no tty', () => {
    const sockets = [...facts.sockets,
        { proto: 'tcp', address: '10.0.0.9', port: 51234, state: 'ESTABLISHED', pid: 1502, program: 'bash', peer: { address: '10.0.0.5', port: 4444 } },
        { proto: 'tcp', address: '10.0.0.9', port: 51999, state: 'ESTABLISHED', pid: 1502, program: 'bash' }];
    const c = ctx({ facts: { ...facts, sockets, logins: [], session: { signin: false, tty: '?', pid: 1502 } } });
    const rows = out(run('ss', ['-tn'], null, c));
    assert.equal(rows.length, 2, rows.join('\n'));
    assert.match(rows[1], /^ESTAB\s+0\s+0\s+10\.0\.0\.9:51234\s+10\.0\.0\.5:4444$/);
    assert.match(out(run('uptime', [], null, c))[0], / 0 users, /);
    assert.deepEqual(out(run('users', [], null, c)), []);
    assert.equal(T.factsOf({ facts: { session: { tty: '?', pid: 1502 } } }).session.tty, '?');
    assert.ok(out(run('ps', ['aux'], null, c)).at(-1).includes(' ?        R+'));
});

test('ip, ipconfig and ver are tools; one build from the facts', () => {
    assert.ok(T.TOOLS.linux.ip && T.TOOLS.windows.ipconfig && T.TOOLS.windows.ver);
    const v4 = ctx({ address: '10.0.0.9', prefix: 24, mac: '52:54:00:aa:bb:cc' });
    assert.ok(out(run('ip', ['a'], null, v4)).includes('    inet 10.0.0.9/24 brd 10.0.0.255 scope global eth0'));
    assert.equal(run('ip', []).status, 255);
    const wfs = { ...fs, system: 'windows', host: 'ws-07', address: '10.0.0.9', prefix: 24, facts: { ...facts, build: '22631.4317' } };
    const wc = { fs: wfs, facts: T.factsOf(wfs), cwd: [], opts: {} };
    assert.deepEqual(out(T.TOOLS.windows.ver(wc, [])), ['', 'Microsoft Windows [Version 10.0.22631.4317]']);
    assert.equal(T.factsOf({ facts: { build: '10.0.1; x' } }).build, '');
    assert.ok(out(T.TOOLS.windows.ipconfig(wc, [])).includes('   Default Gateway . . . . . . . . . : 10.0.0.1'));
});

test('systeminfo reads the build, memory, install date and address of the facts', () => {
    const memory = { total: 8387640, free: 3000000, available: 3000000, buffers: 0, cached: 0, shared: 0, swapTotal: 2096910, swapFree: 2000000 };
    for (const [build, name] of [['19045.3803', '10'], ['22631.4317', '11']]) {
        const wfs = { ...fs, system: 'windows', host: 'ws-07', address: '10.0.0.9', prefix: 24, facts: { ...facts, build, memory, installed: '2024-03-05 10:11:12' } };
        const wc = { fs: wfs, facts: T.factsOf(wfs), cwd: [], opts: { env: { when: '2026-12-31 22:02' } } };
        const text = out(T.TOOLS.windows.systeminfo(wc, []));
        assert.ok(text.includes(`OS Name:                   Microsoft Windows ${name} Pro`), text.join('\n'));
        assert.ok(text.includes(`OS Version:                10.0.${build.slice(0, 5)} N/A Build ${build.slice(0, 5)}`));
        assert.ok(text.includes('Original Install Date:     05/03/2024, 10:11:12'));
        assert.ok(text.includes('Total Physical Memory:     8,191 MB'), text.join('\n'));
        assert.ok(text.some(l => l.includes('Red Hat VirtIO Ethernet Adapter')) && text.some(l => l.includes('10.0.0.9')));
    }
});

test('tasklist takes the session from each process and /svc lists services', () => {
    const p = (pid, command, tty) => ({ pid, ppid: 4, user: 'SYSTEM', cpu: 0, mem: 0, vsz: 2000, rss: 1000, tty, stat: 'Running', start: '', time: '0:00', command });
    const wfs = { ...fs, system: 'windows', facts: { ...facts, processes: [p(4, 'svchost.exe -k netsvcs -p', 'Services'), p(8, 'csrss.exe', 'Console'), p(12, 'cmd.exe', 'RDP-Tcp#0')] } };
    const wc = { fs: wfs, facts: T.factsOf(wfs), cwd: [], opts: {} };
    const table = out(T.TOOLS.windows.tasklist(wc, []));
    assert.ok(table.some(l => /^cmd\.exe +12 RDP-Tcp#0 +2 /.test(l)) && table.some(l => /^csrss\.exe +8 Console +1 /.test(l)), table.join('\n'));
    const svc = out(T.TOOLS.windows.tasklist(wc, ['/svc']));
    assert.ok(svc.some(l => /^svchost\.exe +4 BITS, ProfSvc/.test(l)) && svc.some(l => /^csrss\.exe +8 N\/A$/.test(l)), svc.join('\n'));
    assert.ok(svc.every(l => l.length <= 78), svc.join('\n'));
});

console.log(`session-tools: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
