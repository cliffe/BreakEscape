// FIX_M: more forms the typed-password mask reads, a pasted tab in a shell's history, and `hosts -R` with kept rows
// Run with: node test/js/console-mask-forms.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFixture } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

const tmp = mkdtempSync(join(tmpdir(), 'console-mask-forms-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}\n');
const copyFolder = (rel) => {
    for (const name of readdirSync(join(js, rel))) {
        const sub = `${rel}/${name}`;
        if (statSync(join(js, sub)).isDirectory()) copyFolder(sub);
        else if (name.endsWith('.js')) { mkdirSync(dirname(join(tmp, sub)), { recursive: true }); writeFileSync(join(tmp, sub), readFileSync(join(js, sub), 'utf8')); }
    }
};
copyFolder('minigames/network-view');
// The terminal's desktop helpers (and what they import) sit outside the folder
for (const f of ['utils/desktop-answer.js', 'utils/sync-before-fetch.js', 'utils/conditional-text.js', 'utils/parse-literal.js',
    'utils/container-read.js', 'utils/read-action.js', 'minigames/container/container-item-image.js', 'minigames/ops-cracker/ops-cracker-model.js']) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    writeFileSync(join(tmp, f), readFileSync(join(js, f), 'utf8'));
}
const load = (f) => import(pathToFileURL(join(tmp, 'minigames/network-view', f)).href);
const { TerminalRenderer, _resetShells } = await load('network-view-terminal.js');
const C = await load('view-controls.js');
const G = await load('terminal-grammar.js');
const F = await load('cli-gen/framework-console.js');
const FMT = await load('terminal-format.js');
const { maskLine, hideTyped } = G;

const SECRET = 'hunter2';
const M = '********';
const clone = (v) => JSON.parse(JSON.stringify(v));
const table = (cases) => { for (const [typed, shown] of cases) assert.equal(maskLine(typed), shown, typed); };

test('a: each command on a line is read on its own, and the separators stay as typed', () => {
    table([
        ['ls | signin a admin hunter2', `ls | signin a ${M} ${M}`],
        ['ls||signin a admin hunter2', `ls||signin a ${M} ${M}`],
        ['ls  &&  signin a admin hunter2', `ls  &&  signin a ${M} ${M}`],
        ['ls & signin a admin hunter2', `ls & signin a ${M} ${M}`],
        ['cat x |sshpass -p hunter2 ssh a@b', `cat x |sshpass -p ${M} ssh a@b`],
        ['mysql -u root 2>&1 -phunter2', `mysql -u root 2>&1 -p${M}`],
        ['signin a admin hun|ter2', `signin a ${M} ${M}`],
        ['curl http://admin:hun&ter2@h/', `curl http://admin:${M}@h/`]
    ]);
});

test('b: the quoted argument of bash -c, sh -c and zsh -c is a command line of its own', () => {
    table([
        ['bash -c "signin a admin hunter2"', `bash -c "signin a ${M} ${M}"`],
        ["sh -c 'signin a admin hunter2'", `sh -c 'signin a ${M} ${M}'`],
        ['/bin/zsh -c "cd x; signin a admin hunter2" && ls', `/bin/zsh -c "cd x; signin a ${M} ${M}" && ls`],
        ['sudo bash -c "mysql -phunter2"', `sudo bash -c "mysql -p${M}"`],
        ['bash -c "signin a admin hunter2', `bash -c "signin a ${M} ${M}`],
        ['bash -c "ls -p"', 'bash -c "ls -p"']
    ]);
});

test('c: a joined -p is read after a path or a backslash', () => {
    table([
        ['/usr/bin/mysql -phunter2', `/usr/bin/mysql -p${M}`],
        ['./mysql -phunter2', `./mysql -p${M}`],
        ['mysql\\ -phunter2', `mysql\\ -p${M}`],
        ['env X=1 /usr/bin/mysql -phunter2', `env X=1 /usr/bin/mysql -p${M}`],
        ['find /var/lib/mysql -print', 'find /var/lib/mysql -print']
    ]);
});

test('d: NAME=value as the first word, and MYSQL_PWD', () => {
    table([
        // the value of NAME=value runs to the end of the line, as everywhere else
        ['PASSWORD=hunter2 ./x', `PASSWORD=${M}`],
        ['MYSQL_PWD=hunter2', `MYSQL_PWD=${M}`],
        ['export MYSQL_PWD=hunter2', `export MYSQL_PWD=${M}`],
        ['OLDPWD=/tmp ls', 'OLDPWD=/tmp ls']
    ]);
    assert.ok(!maskLine('MYSQL_PWD=hunter2 mysql -u root').includes(SECRET));
});

test('e: the other tools that take a password on the line', () => {
    table([
        ['curl -u admin:hunter2 http://h/', `curl -u admin:${M} http://h/`],
        ['curl --user admin:hunter2 http://h/', `curl --user admin:${M} http://h/`],
        ['/usr/bin/curl -u "admin:hunter2" http://h/', `/usr/bin/curl -u "admin:${M}" http://h/`],
        ['xfreerdp /u:admin /p:hunter2 /v:h', `xfreerdp /u:admin /p:${M} /v:h`],
        ['hydra -l admin -p hunter2 ssh://h', `hydra -l admin -p ${M} ssh://h`],
        ['evil-winrm -i h -u a -p hunter2', `evil-winrm -i h -u a -p ${M}`],
        ['nxc smb h -u a -p hunter2', `nxc smb h -u a -p ${M}`],
        ['netexec smb h -u a -p hunter2', `netexec smb h -u a -p ${M}`],
        ['crackmapexec smb h -u a -p hunter2', `crackmapexec smb h -u a -p ${M}`],
        ['impacket-psexec corp/admin:hunter2@10.0.0.5', `impacket-psexec corp/admin:${M}@10.0.0.5`],
        ['impacket-smbexec admin:hun@ter2@10.0.0.5', `impacket-smbexec admin:${M}@10.0.0.5`],
        ['net use \\\\h\\s hunter2 /user:x', `net use \\\\h\\s ${M} /user:x`]
    ]);
    assert.ok(!maskLine("impacket-psexec 'admin:hunter2 x@h'").includes(SECRET));
});

test('h: command substitution, backticks and ( ) subshells, nested too, are read as commands of their own', () => {
    table([
        ['$(mysql -uroot -phunter2)', `$(mysql -uroot -p${M})`],
        ['echo $(mysql -uroot -phunter2)', `echo $(mysql -uroot -p${M})`],
        ['echo "$(mysql -uroot -phunter2)"', `echo "$(mysql -uroot -p${M})"`],
        ['echo `mysql -uroot -phunter2`', `echo \`mysql -uroot -p${M}\``],
        ['echo "`mysql -phunter2` done"', `echo "\`mysql -p${M}\` done"`],
        ['(mysql -uroot -phunter2)', `(mysql -uroot -p${M})`],
        ['( mysql -phunter2 ); ls', `( mysql -p${M} ); ls`],
        ['echo $(echo $(mysql -phunter2))', `echo $(echo $(mysql -p${M}))`],
        ['x=$( (signin a admin hunter2) )', `x=$( (signin a ${M} ${M}) )`],
        ['echo $(cat f) `mysql -phunter2`', `echo $(cat f) \`mysql -p${M}\``]
    ]);
    for (const typed of ['echo $(mysql -uroot -phunter2)', 'echo `mysql -phunter2`', '(mysql -phunter2)']) {
        assert.ok(!hideTyped(`error near ${typed}`, typed).includes(SECRET), typed);
    }
});

test('i: impacket scripts named with .py and no prefix', () => {
    table([
        ['psexec.py admin:hunter2@10.0.0.5', `psexec.py admin:${M}@10.0.0.5`],
        ['python3 wmiexec.py corp/admin:hunter2@h', `python3 wmiexec.py corp/admin:${M}@h`],
        ['./smbexec.py admin:hunter2@h', `./smbexec.py admin:${M}@h`],
        ['secretsdump.py corp/admin:hunter2@h', `secretsdump.py corp/admin:${M}@h`],
        ['atexec.py admin:hunter2@h whoami', `atexec.py admin:${M}@h whoami`],
        ['dcomexec.py admin:hunter2@h', `dcomexec.py admin:${M}@h`],
        ['mssqlclient.py sa:hunter2@h', `mssqlclient.py sa:${M}@h`],
        ['GetUserSPNs.py corp/u:hunter2@h', `GetUserSPNs.py corp/u:${M}@h`]
    ]);
});

test('k: net user sets a password as its second word; * and /switches are not one', () => {
    table([
        ['net user x abc /add', `net user x ${M} /add`],
        ['net user x abc /add /domain', `net user x ${M} /add /domain`],
        ['net user x abc', `net user x ${M}`],
        ['NET USER bob hunter2 /domain', `NET USER bob ${M} /domain`],
        ['net user /domain x abc', `net user /domain x ${M}`]
    ]);
    for (const line of ['net user x', 'net user x *', 'net user x /add', 'net user x /delete', 'net user', 'net user /domain', 'net user x * /add']) {
        assert.equal(maskLine(line), line, line);
    }
});

test('l: --password= and --pass= hide only their value and keep the rest of the line', () => {
    table([
        ['mysql --password=abc -u x', `mysql --password=${M} -u x`],
        ['mysql --password="a b" -u x', `mysql --password=${M} -u x`],
        ["mysql --password='abc' -u x db", `mysql --password=${M} -u x db`],
        ['tool --pass=abc --host h', `tool --pass=${M} --host h`],
        ['tool --passwd=abc -v', `tool --passwd=${M} -v`],
        ['mysql --password=abc; ls', `mysql --password=${M}; ls`]
    ]);
    assert.equal(hideTyped("unknown option --password=abcdef", 'mysql --password=abcdef -u x'), `unknown option --password=${M}`);
});

test('f: ordinary lines come through byte for byte', () => {
    for (const line of ['grep -p', 'ps -p 1', 'ls -p', 'mkdir -p dir', 'nmap -p22,80 10.0.0.1', 'ssh -p 22 h', 'scp -P 22', 'tar -pxf a', 'mysql -p',
        'echo -p', 'date +%H:%M', 'curl http://host:80/a@b', 'curl -u admin http://h/', 'set KEY_PATH x', 'echo $PWD', 'PWD=/tmp ls', 'ls | grep a',
        'ls && pwd', 'a & b', 'echo "a | b"', 'net use', 'net use \\\\h\\s /user:x', 'run -j', 'set RHOSTS 10.0.0.1',
        'echo $(pwd)', 'ls `pwd`', '(cd /tmp && ls)', 'echo "(a) b"', "echo '$(x) `y`'", 'echo $((1 + 2))', 'f(x)', 'psexec.py -h',
        'python3 psexec.py', 'cat notes.py', 'echo a:b@c']) {
        assert.equal(maskLine(line), line, line);
    }
});

test('g: output is masked where it quotes the typed text, not wherever the letters turn up', () => {
    assert.equal(hideTyped('/home/sam', 'mysql -psam; pwd'), '/home/sam');
    assert.equal(hideTyped('bad option -psam', 'mysql -psam; pwd'), `bad option -p${M}`);
    assert.equal(hideTyped('x: http://a:pw@h', 'ls http://a:pw@h'), `x: http://a:${M}@h`);
    assert.equal(hideTyped("password='pw'", 'x password=pw'), `password='${M}'`);
    assert.equal(hideTyped('no: sam; /home/samuel', 'signin a b sam'), `no: ${M}; /home/samuel`);
    assert.equal(hideTyped('pw is pw', 'signin a b pw'), 'pw is pw');
});

test('j: a long pasted line is masked in bounded time, and nothing past the cut shows', () => {
    const hostile = [
        'mysql -pX '.repeat(800),
        'mysql -phunter2 '.repeat(500),
        'signin a b ' + 'x '.repeat(4000),
        '$('.repeat(4000),
        '`'.repeat(8000),
        '"$('.repeat(2700),
        '( '.repeat(4000),
        'impacket-psexec ' + 'a:b@'.repeat(2000),
        'curl -u a:b '.repeat(700),
        'echo a;'.repeat(1200)
    ];
    for (const line of hostile) {
        // Processor time, not time on the clock, which runs on while a busy machine does other work. The
        // fastest of ten tries: a pattern that backtracks slows them all
        let took = Infinity, shown = '', masked = '';
        for (let i = 0; i < 10 && took >= 100; i++) {
            const started = process.cpuUsage();
            shown = G.shownLine(line);
            masked = maskLine(line);
            hideTyped(line.slice(0, 8000), line);
            G.parse(line, [], {}, { prompt: 'msf' });
            const used = process.cpuUsage(started);
            took = Math.min(took, (used.user + used.system) / 1000);
        }
        assert.ok(took < 250, `${took.toFixed(0)} ms for ${line.slice(0, 20)}`);
        assert.ok(shown.length <= 1003 && masked.length <= 1003, line.slice(0, 20));
    }
    // A secret cut at the limit is masked up to the cut, and nothing of it shows after
    const straddle = `mysql ${'a'.repeat(987)} -phunter2xyz`;
    for (const out of [G.shownLine(straddle), maskLine(straddle)]) {
        assert.ok(!/hun|ter2|xyz/.test(out), out.slice(-30));
        assert.ok(out.endsWith('...'), out.slice(-30));
    }
    assert.ok(!hideTyped(`bad option -phunter2xyz`, straddle).includes('hun'));
    assert.equal(G.parse(straddle, [], {}, { prompt: 'msf' }).kind, G.parse('x'.repeat(1001), [], {}, { prompt: 'msf' }).kind);
});

test('a pasted tab does not leave the password in a shell history, Up or testState', () => {
    _resetShells();
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.pauseKeyboardInput = () => {};
    const d = loadFixture('swept_hosts');
    const view = clone({ ...d.footholds[0], techniques: d.techniques || loadFixture('techniques').techniques });
    view.networks = [];
    Object.assign(view.hosts[0], { kind: 'pc', name: 'Linux PC', session: { username: 'sam', displayName: 'Sam' } });
    const footholdId = 'term_mask_forms';
    const log = FMT.logFor(footholdId, { create: true });
    const r = new TerminalRenderer();
    r.mount(root, { perform: () => undefined, requestClose: () => {}, requestSkin: () => false });
    r.render(view, C.offers(view, {}).map(o => ({ ...o, command: G.commandFor(o, view) })), { footholdId });
    const input = root.querySelector('input');
    const enter = (text) => {
        input.value = text;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    };
    enter('msfconsole');
    enter('sessions -i 1');
    assert.equal(r.testState().shell, 1);
    // an <input> keeps a pasted tab; the shell stores it as U+FFFD
    enter('signin\ta admin hunter2');
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    assert.match(input.value, /^signin.a \*{8} \*{8}$/);
    enter('history');
    const shown = log.lines.map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(!shown.includes(SECRET), shown);
    assert.ok(!JSON.stringify(r.testState()).includes(SECRET));
});

// ---- the framework console ----

const pc = (id, n) => ({ id, kind: 'pc', scanned: true, name: `PC ${id}`, address: `10.0.0.${n}`, services: [{ name: 'http', port: 80, product: `Prod${id}`, version: '1.0' }] });
const viewWith = (hosts) => ({ ...clone(loadFixture('swept_hosts').footholds[0]), networks: [], hosts });
const text = (lines) => lines.map(l => l.map(s => s.text).join(''));

test('hosts -R / services -R say which kept rows they left out, and never set one', () => {
    F.forgetListed();
    const game = 'g_kept';
    const both = viewWith([pc('A', 1), pc('B', 2)]);
    const onlyA = viewWith([pc('A', 1)]);
    for (const [key, list] of [['hosts', F.hosts], ['services', F.services]]) {
        list(both, { game });
        list(onlyA, { game });
        const LEFT = 'Left out, not reachable right now: 10.0.0.2';
        const some = F.rhostsPick(onlyA, key, { game });
        assert.ok(some.address, key);
        assert.notEqual(some.address, '10.0.0.2');
        assert.deepEqual(text(some.lines), [LEFT], key);
        const kept = F.rhostsPick(onlyA, key, { search: key === 'hosts' ? '10.0.0.2' : 'ProdB', game });
        assert.equal(kept.address, null, key);
        assert.deepEqual(text(kept.lines), [LEFT, 'RHOSTS is unchanged.'], key);
        assert.deepEqual(text(F.rhostsPick(onlyA, key, { search: 'zzz', game }).lines), ['Nothing matched, so RHOSTS is unchanged.'], key);
    }
    F.forgetListed();
});

test('hosts -R / services -R: the kept rows left out follow -s, -u and the search words, and never name a host that is up', () => {
    F.forgetListed();
    const game = 'g_kept_filters';
    const sshA = { ...pc('A', 1), services: [{ name: 'ssh', port: 22, product: 'OpenSSH', version: '8' }, { name: 'http', port: 80, product: 'ProdA', version: '1.0' }] };
    const both = viewWith([sshA, pc('B', 2)]);
    const onlyA = viewWith([sshA]);
    F.hosts(both, { game });
    F.services(both, { game });
    // B was only ever web: `-s ssh` does not reach it, so it is not "left out"
    assert.deepEqual(text(F.rhostsPick(onlyA, 'services', { game, names: ['ssh'] }).lines), []);
    assert.equal(F.rhostsPick(onlyA, 'services', { game, names: ['ssh'] }).address, '10.0.0.1');
    assert.deepEqual(text(F.rhostsPick(onlyA, 'services', { game, names: ['http'] }).lines), ['Left out, not reachable right now: 10.0.0.2']);
    // `-u` asks only for what answers now: no kept row is named
    for (const key of ['hosts', 'services']) {
        const up = F.rhostsPick(onlyA, key, { game, up: true });
        assert.equal(up.address, '10.0.0.1', key);
        assert.deepEqual(text(up.lines), [], key);
    }
    // A search word that only the live host matches names no kept row
    assert.deepEqual(text(F.rhostsPick(onlyA, 'hosts', { game, search: '10.0.0.1' }).lines), []);
    // A kept row whose address a host that is up now holds is not called unreachable
    const moved = viewWith([sshA, { ...pc('C', 2), name: 'PC C' }]);
    const pick = F.rhostsPick(moved, 'hosts', { game, search: 'PC B' });
    assert.ok(!text(pick.lines).some(l => /not reachable/.test(l) && /10\.0\.0\.2/.test(l)), text(pick.lines).join('\n'));
    F.forgetListed();
});

test('check again on a finding that has worked prints no met-need sentences, and names no attack', () => {
    const needs = [{ kind: 'item', label: 'printer manual', met: true }, { kind: 'session', label: 'WEB-01', level: 'admin', met: true }];
    const finding = { id: 'A.http.x', alias: 'f1', hostId: 'A', service: 'http', class: 'default_creds', severity: 'high', summary: 'S.', status: 'confirmed', needs };
    const view = viewWith([{ ...pc('A', 1), findings: [finding] }]);
    view.techniques = { shared_accounts: { name: 'Shared accounts', itemId: 'b', worksOn: { class: 'default_creds' } } };
    const again = (v, scene) => text(FMT.localLines({ kind: 'local', name: 'check.again', args: { findingId: 'A.http.x' } }, v, { prompt: 'msf' }, scene)).join('\n');
    const before = again(view, {});
    assert.match(before, /printer manual/i, 'not worked yet: the needs show');
    const MET = /printer manual|administrator session/i;
    // worked, as the scene's own record has it
    const byScene = again(view, { workedBy: new Map([['A.http.x', { name: 'Shared accounts', grant: 'session', gain: '' }]]) });
    assert.doesNotMatch(byScene, MET, byScene);
    assert.doesNotMatch(byScene, /Shared accounts/, byScene);
    // worked, as the view has it
    const carded = clone(view);
    carded.networks = [];
    carded.hosts[0].findings[0] = { ...finding, workedWith: 'shared_accounts', workedGrant: 'session' };
    const byView = again(carded, {});
    assert.doesNotMatch(byView, MET, byView);
    assert.doesNotMatch(byView, /Shared accounts/, byView);
    assert.match(byView, /f1 is real/, byView);
});

test('services keeps no rows for a host the host listing still shows', () => {
    F.forgetListed();
    const game = 'g_live';
    F.services(viewWith([pc('A', 1), pc('B', 2)]), { game });
    const bare = { ...pc('B', 2), services: [] };
    const later = text(F.services(viewWith([pc('A', 1), bare]), { game })).join('\n');
    assert.doesNotMatch(later, /ProdB|earlier scan/);
    // A host that can't be reached now keeps its earlier services under the note, listed as down or gone altogether
    const down = { ...viewWith([pc('A', 1)]), networks: [{ id: 'n', name: 'Far', known: true, route: 'down', hosts: [pc('B', 2)] }] };
    assert.match(text(F.hosts(down, { game })).join('\n'), /PC B/);
    for (const view of [down, viewWith([pc('A', 1)])]) {
        const rows = text(F.services(view, { game })).join('\n');
        assert.equal(rows.split('ProdB').length, 2, 'once');
        assert.match(rows, /earlier scan/);
    }
    F.forgetListed();
});

test('an impacket script run by python3 from any folder masks its password', () => {
    for (const line of [
        'python3 /usr/share/doc/python3-impacket/examples/psexec.py admin:hunter2@10.0.0.5',
        'python3 ~/impacket/examples/smbexec.py admin:hunter2@h',
        "python3 '/opt/x/wmiexec.py' admin:hunter2@h",
        'sudo python3 /opt/impacket/examples/secretsdump.py corp/admin:hunter2@h'
    ]) assert.ok(!maskLine(line).includes('hunter2'), line);
    // A script that is not one of impacket's keeps its words
    assert.equal(maskLine('python3 /opt/x/tool.py admin:hunter2@h'), 'python3 /opt/x/tool.py admin:hunter2@h');
});

test('impacket domain/user:pass with no @, and NT hashes after -hashes, --hashes and an NT tool\'s -H, are masked', () => {
    table([
        ['impacket-GetUserSPNs corp/admin:hunter2 -dc-ip h', `impacket-GetUserSPNs corp/admin:${M} -dc-ip h`],
        ['GetNPUsers.py corp/admin:hunter2', `GetNPUsers.py corp/admin:${M}`],
        ['getTGT.py corp/admin:hunter2', `getTGT.py corp/admin:${M}`],
        ["impacket-GetUserSPNs 'corp/admin:hunter2' -request", `impacket-GetUserSPNs 'corp/admin:${M}' -request`],
        ['impacket-psexec -hashes aad3b435:31d6cfe0 corp/admin@h', `impacket-psexec -hashes ${M} corp/admin@h`],
        ['impacket-psexec --hashes aad3b435:31d6cfe0 corp/admin@h', `impacket-psexec --hashes ${M} corp/admin@h`],
        ['impacket-psexec -hashes=aad3b435:31d6cfe0 corp/admin@h', `impacket-psexec -hashes=${M} corp/admin@h`],
        ['nxc smb h -u admin -H 31d6cfe0 --shares', `nxc smb h -u admin -H ${M} --shares`],
        ['evil-winrm -i h -u admin -H 31d6cfe0', `evil-winrm -i h -u admin -H ${M}`],
        ['crackmapexec smb h -u admin --hash 31d6cfe0', `crackmapexec smb h -u admin --hash ${M}`]
    ]);
    assert.ok(!hideTyped('bad hash 31d6cfe0', 'nxc smb h -u admin -H 31d6cfe0').includes('31d6cfe0'));
    // An ordinary -H (curl's header) and impacket with no password stay as typed; a secret curl already masks still is
    for (const line of ['curl -H "X-Token: abc" http://h/', 'impacket-smbclient corp/admin@h', 'impacket-GetUserSPNs corp/admin -no-pass', 'nmap -sn 10.0.0.0/24']) {
        assert.equal(maskLine(line), line, line);
    }
    assert.equal(maskLine('curl -H "Accept: x" -u bob:hunter2 http://h/'), `curl -H "Accept: x" -u bob:${M} http://h/`);
});

test('xfreerdp /pth:, an impacket module run with -m, and a curl sign-in header are masked', () => {
    table([
        ['xfreerdp /v:h /u:admin /pth:31d6cfe0 /cert:ignore', `xfreerdp /v:h /u:admin /pth:${M} /cert:ignore`],
        ['python3 -m impacket.examples.psexec admin:hunter2@h', `python3 -m impacket.examples.psexec admin:${M}@h`],
        ['curl -H "Authorization: Bearer hunter2" http://h/', `curl -H "Authorization: Bearer ${M}" http://h/`],
        ['curl -H "Authorization: Basic aGk6aGk=" -u admin:hunter2 http://h/', `curl -H "Authorization: Basic ${M}" -u admin:${M} http://h/`]
    ]);
    for (const line of ['curl -H "Accept: basic text" http://h/', 'python3 -m http.server 80', 'xfreerdp /v:h /u:admin', 'echo bearer of news']) assert.equal(maskLine(line), line);
});

test('set PASSPHRASE, SECRET and NTLM mask their values; the kept-mode list names the same secrets', () => {
    table([
        ['set PASSPHRASE hunter2', `set PASSPHRASE ${M}`],
        ['set SECRET hunter2', `set SECRET ${M}`],
        ['setg NTLM hunter2', `setg NTLM ${M}`],
        ['set RHOSTS 10.0.0.1', 'set RHOSTS 10.0.0.1']
    ]);
    const src = (f) => readFileSync(join(js, 'minigames/network-view', f), 'utf8');
    const grammar = /const SECRET_NAME = (\/.*\/i);/.exec(src('terminal-grammar.js'))[1];
    const terminal = /const SECRET_OPTION = (\/.*\/i);/.exec(src('network-view-terminal.js'))[1];
    assert.equal(terminal, grammar);
});
