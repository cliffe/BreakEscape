// The session shell's line handling: pipes, chains, redirects, history, completion, the output cap and
// hostile input. A text generator over invented machines; it runs nothing and sends nothing.
// Assertions avoid exact file contents, process numbers and sizes.
// Run with: node test/js/session-shell-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const SH = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/network-view/cli-gen/session-shell.js')));

const linuxRow = (session = {}) => ({
    id: 'zq_row_one', host: 'PRN-01', kind: 'pc', address: '10.20.0.12', scanned: true,
    services: [{ name: 'ssh', port: 22 }, { name: 'ipp', port: 631 }],
    session: { username: 'svc_print', displayName: 'Print Service', ...session }
});
const winRow = () => ({
    id: 'zq_row_two', host: 'WS-07', kind: 'pc', address: '10.20.0.30', scanned: true,
    services: [{ name: 'smb', port: 445 }], session: { displayName: 'Raffle' }
});
const rootRow = () => linuxRow({ access: 'admin' });

const REDIRECT_NOTE = "(this console doesn't change files, so output can't be saved)";
const SHADOW_NOTE = "The password hashes in /etc/shadow aren't part of this console.";

const textOf = (line) => line.map(s => s.text).join('');
const texts = (r) => r.lines.map(textOf);
const isNote = (line) => line.length > 0 && line.every(s => s.cls === 'note');
const start = (row) => SH.enter(row, null).state;
const one = (row, line, state = null) => SH.run(line, state ?? start(row), row, null, {});
const out = (row, line) => texts(one(row, line));
/** Run lines in order in one session; every result. */
function session(row, lines) {
    let state = start(row);
    return lines.map(line => {
        const r = SH.run(line, state, row, null, {});
        state = r.state;
        return r;
    });
}
const complete = (row, line) => SH.complete(line, start(row), row, null, {});

// ---------------------------------------------------------------------------------------------
// Pipes and chains
// ---------------------------------------------------------------------------------------------

test('pipes pass standard output from stage to stage', () => {
    const row = linuxRow();
    assert.deepEqual(out(row, 'cat /etc/passwd | grep svc | cut -d: -f1'), ['svc_print']);
    const all = out(row, 'cat /etc/passwd');
    assert.deepEqual(out(row, 'cat /etc/passwd | wc -l').map(s => s.trim()), [String(all.length)]);
    assert.deepEqual(out(row, 'cat /etc/passwd | head -n 2'), all.slice(0, 2));
    assert.deepEqual(out(row, 'echo one | cat | cat'), ['one']);
});

test('errors go to the screen, not down the pipe', () => {
    const got = out(linuxRow(), 'ls /nope | wc -l');
    assert.equal(got.length, 2);
    assert.match(got[0], /\/nope/);
    assert.equal(got[1].trim(), '0');
    const win = out(winRow(), 'type nope | findstr zzz');
    assert.deepEqual(win, ['The system cannot find the file specified.']);
});

test('&& runs on success, || on failure, ; always', () => {
    const row = linuxRow();
    assert.deepEqual(out(row, 'cd /etc && pwd'), ['/etc']);
    const failed = out(row, 'cd /nope && pwd');
    assert.deepEqual(failed, ['bash: cd: /nope: No such file or directory']);
    const fell = out(row, 'cd /nope || pwd');
    assert.deepEqual(fell, ['bash: cd: /nope: No such file or directory', '/home/svc_print']);
    assert.deepEqual(out(row, 'whoami || hostname'), ['svc_print']);
    assert.deepEqual(out(row, 'cd /nope ; whoami').slice(-1), ['svc_print']);
    assert.deepEqual(out(row, 'nosuch || echo fell').slice(-1), ['fell']);
});

test('Windows: && || and & chain', () => {
    const row = winRow();
    assert.deepEqual(out(row, 'cd \\Windows && cd'), ['C:\\Windows']);
    assert.deepEqual(out(row, 'cd \\nope || echo no'), ['The system cannot find the path specified.', 'no']);
    assert.deepEqual(out(row, 'echo a & echo b').map(s => s.trim()), ['a', 'b']);
});

test('cd inside a pipe does not move; cd alone or chained does', () => {
    const row = linuxRow();
    const piped = session(row, ['cd /etc | pwd', 'pwd']);
    assert.deepEqual(texts(piped[0]), ['/home/svc_print']);
    assert.deepEqual(texts(piped[1]), ['/home/svc_print']);
    assert.deepEqual(texts(session(row, ['cd /etc', 'pwd'])[1]), ['/etc']);
    const win = session(winRow(), ['cd \\Windows | ver', 'cd']);
    assert.deepEqual(texts(win[1]), ['C:\\Users\\raffle']);
});

test('exit, clear, desktop and background inside a pipe do nothing', () => {
    for (const [row, words, reader] of [
        [linuxRow(), ['exit', 'logout', 'clear', 'desktop', 'background'], 'cat'],
        [winRow(), ['exit', 'cls', 'desktop', 'background'], 'ver']
    ]) {
        for (const w of words) {
            for (const line of [`${w} | ${reader}`, `echo a | ${w}`]) {
                const r = one(row, line);
                assert.equal(r.action, null, line);
                assert.equal(r.state.pending, null, line);
                assert.ok(!texts(r).some(t => /session 1 closed|Opening the desktop/.test(t)), line);
            }
        }
    }
});

test('alone or chained, they act', () => {
    const row = linuxRow();
    const cleared = one(row, 'clear; whoami');
    assert.equal(cleared.action, 'clear');
    assert.deepEqual(texts(cleared), ['svc_print']);
    const left = one(row, 'exit; whoami');
    assert.equal(left.action, 'exit');
    assert.ok(!texts(left).includes('svc_print'));
    assert.equal(one(row, 'desktop').action, 'desktop');
    const asked = session(row, ['background', 'y']);
    assert.equal(asked[0].state.pending, 'background');
    assert.equal(asked[1].action, 'background');
});

test('cat with no file and no pipe answers with one note', () => {
    const r = one(linuxRow(), 'cat');
    assert.equal(r.lines.length, 1);
    assert.ok(isNote(r.lines[0]));
    assert.equal(r.action, null);
    assert.equal(r.state.pending, null);
});

// ---------------------------------------------------------------------------------------------
// Redirects
// ---------------------------------------------------------------------------------------------

test('Linux: redirects that change no file work', () => {
    const row = linuxRow();
    assert.deepEqual(out(row, 'echo hi >/dev/null'), []);
    assert.deepEqual(out(row, 'echo hi &>/dev/null'), []);
    assert.deepEqual(out(row, 'ls /nope 2>/dev/null'), []);
    assert.deepEqual(out(row, 'ls /nope >/dev/null 2>&1'), []);
    assert.deepEqual(out(row, 'echo hi 1>&2'), ['hi']);
    assert.deepEqual(out(row, 'ls /nope 2>&1 | wc -l').map(s => s.trim()), ['1']);
    assert.deepEqual(out(row, 'wc -l < /etc/passwd').map(s => s.trim()), [String(out(row, 'cat /etc/passwd').length)]);
    assert.deepEqual(out(row, 'wc -l < /nope'), ['bash: /nope: No such file or directory']);
    assert.deepEqual(out(row, 'wc -l < /etc'), ['bash: /etc: Is a directory']);
});

test('Linux: a redirect that would write gets our note only; the rest of the line runs', () => {
    for (const line of ['echo hi > /tmp/x', 'echo hi >> notes', 'ls /etc > log']) {
        const r = one(linuxRow(), line);
        assert.deepEqual(texts(r), [REDIRECT_NOTE], line);
        assert.ok(isNote(r.lines[0]), line);
    }
    assert.deepEqual(out(linuxRow(), 'ls /nope 2> log'), [REDIRECT_NOTE], 'the error went to the file');
    const after = session(linuxRow(), ['echo hi > x && echo yes', 'ls']);
    assert.deepEqual(texts(after[0]), [REDIRECT_NOTE, 'yes']);
    assert.ok(!texts(after[1]).some(t => /(^|\s)x(\s|$)/.test(t)), 'nothing was written');
});

test('Windows: nul works; writing gets our note only', () => {
    const row = winRow();
    assert.deepEqual(out(row, 'echo hi > nul'), []);
    assert.deepEqual(out(row, 'ver > NUL'), []);
    assert.deepEqual(out(row, 'type nope 2>nul'), []);
    for (const line of ['dir > x.txt', 'echo hi >> notes.txt']) {
        const r = one(row, line);
        assert.deepEqual(texts(r), [REDIRECT_NOTE], line);
        assert.ok(isNote(r.lines[0]), line);
    }
    assert.deepEqual(out(row, 'findstr x < nope'), ['The system cannot find the file specified.']);
});

// ---------------------------------------------------------------------------------------------
// The shadow file
// ---------------------------------------------------------------------------------------------

test('cat of the shadow file: root gets only the note, others only the error', () => {
    const root = one(rootRow(), 'cat /etc/shadow');
    assert.deepEqual(texts(root), [SHADOW_NOTE]);
    assert.ok(isNote(root.lines[0]));
    const user = one(linuxRow(), 'cat /etc/shadow');
    assert.deepEqual(texts(user), ['cat: /etc/shadow: Permission denied']);
    assert.ok(!isNote(user.lines[0]));
});

test('no reader prints a password hash, whoever asks', () => {
    const readers = ['cat /etc/shadow', 'head /etc/shadow', 'tail /etc/shadow', 'grep : /etc/shadow', 'sort /etc/shadow',
        'cut -d: -f2 /etc/shadow', 'uniq /etc/shadow', 'cat < /etc/shadow', 'cat /etc/sh*', 'cat /etc/shadow | cat',
        'grep -r root /etc'];
    for (const row of [linuxRow(), rootRow()]) {
        for (const line of readers) assert.ok(!out(row, line).some(t => /\$[0-9a-z]{1,2}\$|^root:[^x]/.test(t)), line);
    }
});

// ---------------------------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------------------------

test('history numbers the typed lines; history N and -c', () => {
    const r = session(linuxRow(), ['whoami', 'pwd', 'history', 'history 2', 'history -c', 'history']);
    const rows = (x) => texts(x).map(t => t.trim().replace(/\s+/, ' '));
    assert.deepEqual(rows(r[2]), ['1 whoami', '2 pwd', '3 history']);
    assert.deepEqual(rows(r[3]), ['3 history', '4 history 2']);
    assert.deepEqual(texts(r[4]), []);
    assert.deepEqual(rows(r[5]), ['1 history']);
});

test('history keeps the last MAX_HISTORY lines', () => {
    const typed = Array.from({ length: SH.MAX_HISTORY + 20 }, (_, i) => `echo n${i}`);
    const r = session(linuxRow(), [...typed, 'history']);
    const last = r[r.length - 1];
    assert.equal(last.lines.length, SH.MAX_HISTORY);
    assert.equal(last.state.history.length, SH.MAX_HISTORY);
    assert.ok(texts(last)[0].endsWith('echo n21'));
    assert.ok(texts(last)[SH.MAX_HISTORY - 1].endsWith('history'));
});

test('Windows: doskey /history lists the typed lines', () => {
    const r = session(winRow(), ['ver', 'hostname', 'doskey /history']);
    assert.deepEqual(texts(r[2]), ['ver', 'hostname', 'doskey /history']);
});

// ---------------------------------------------------------------------------------------------
// Completion
// ---------------------------------------------------------------------------------------------

test('a command completes after a pipe and a chain', () => {
    const row = linuxRow();
    assert.equal(complete(row, 'cat x | ec').completed, 'cat x | echo ');
    assert.equal(complete(row, 'cd /etc && hostn').completed, 'cd /etc && hostname ');
    assert.ok(complete(row, 'ls ; who').matches.includes('whoami'));
    assert.ok(complete(row, 'false || who').matches.includes('whoami'));
    assert.equal(complete(row, 'echo "a|b" | so').completed, 'echo "a|b" | sort ');
    assert.equal(complete(winRow(), 'dir & hostn').completed, 'dir & hostname ');
});

test('options complete for the command they follow', () => {
    const ls = complete(linuxRow(), 'ls -');
    assert.ok(ls.matches.includes('-l') && ls.matches.includes('-a'));
    assert.ok(ls.matches.every(m => m.startsWith('-')));
    assert.equal(complete(linuxRow(), 'ls --').completed, 'ls --all ');
    const piped = complete(linuxRow(), 'cat x | grep -');
    assert.ok(piped.matches.includes('-i') && piped.matches.includes('-v'));
    assert.ok(complete(winRow(), 'dir /').matches.includes('/b'));
    assert.ok(complete(winRow(), 'type x | find /').matches.includes('/c'));
});

test('paths complete, but nothing under a folder the account cannot read', () => {
    assert.equal(complete(linuxRow(), 'cat /etc/pas').completed, 'cat /etc/passwd ');
    for (const line of ['cd /root/', 'cat /root/', 'ls /root/.']) {
        assert.deepEqual(complete(linuxRow(), line), { completed: line, matches: [] });
    }
});

// ---------------------------------------------------------------------------------------------
// The output cap
// ---------------------------------------------------------------------------------------------

test('output stops at the line cap with a note; a pipe still counts every line', () => {
    const row = linuxRow();
    const long = `cat${' /etc/passwd'.repeat(80)}`;
    const total = 80 * out(row, 'cat /etc/passwd').length;
    assert.ok(total > 500, 'enough lines to reach the cap');
    const r = one(row, long);
    assert.equal(r.lines.length, 501);
    assert.equal(textOf(r.lines[500]), '(output stopped at 500 lines)');
    assert.ok(isNote(r.lines[500]));
    assert.deepEqual(out(row, `${long} | wc -l`).map(s => s.trim()), [String(total)]);
    const short = one(row, 'cat /etc/passwd');
    assert.ok(!texts(short).some(t => t.startsWith('(output stopped')));
});

// ---------------------------------------------------------------------------------------------
// Hostile input
// ---------------------------------------------------------------------------------------------

/** Run a line, check it is quick and that every line is spans of plain strings. */
function hostile(row, line) {
    const state = start(row);
    const began = performance.now();
    const r = SH.run(line, state, row, null, {});
    const took = performance.now() - began;
    const name = line.slice(0, 40);
    assert.ok(took < 200, `${name}: ${took.toFixed(0)} ms`);
    assert.ok(r.lines.length <= 501, name);
    for (const l of r.lines) {
        for (const s of l) {
            assert.equal(typeof s.text, 'string', name);
            assert.ok(Object.keys(s).every(k => k === 'text' || k === 'cls'), name);
        }
    }
    return r;
}

test('1,000 pipes, long chains and 10,000 characters finish quickly', () => {
    for (const row of [linuxRow(), winRow()]) {
        for (const line of [`echo a${' | cat'.repeat(1000)}`, '|'.repeat(1000), ';'.repeat(1000), `echo a${' && echo a'.repeat(1000)}`,
            'a'.repeat(10000), `echo ${'b'.repeat(10000)}`, `echo ${'$HOME%CD%'.repeat(1000)}`, '"'.repeat(10000),
            '>'.repeat(10000), `cd ${'../'.repeat(3000)}`]) hostile(row, line);
    }
});

test('nested-star patterns finish quickly', () => {
    const many = 'a'.repeat(400);
    for (const line of [`echo ${many} | grep '(a*)*b'`, `echo ${many} | grep -E '(a|a)*(a|a)*c'`, `echo ${many} | grep -E '((a+)+)+b'`,
        `echo ${many} | grep '${'a*'.repeat(100)}b'`, `echo ${'*'.repeat(500)}x`, `ls ${'*/'.repeat(300)}`,
        `ls /etc/${'*a'.repeat(200)}b`, `find / -name '${'*'.repeat(200)}a${'*'.repeat(200)}zz'`, `grep -r '(.*)*zzzz' /etc`]) {
        hostile(linuxRow(), line);
    }
    hostile(winRow(), `echo ${many} | findstr /r "${'a*'.repeat(100)}b"`);
    hostile(winRow(), `dir ${'*a'.repeat(200)}b`);
});

test('markup comes back as plain text', () => {
    const markup = '<img src=x onerror=alert(1)>';
    assert.deepEqual(texts(hostile(linuxRow(), `echo "${markup}"`)), [markup]);
    assert.deepEqual(texts(hostile(linuxRow(), "echo '<script>x</script>'")), ['<script>x</script>']);
    assert.deepEqual(texts(hostile(winRow(), 'echo "<img onerror>"')), ['"<img onerror>"']);
    assert.ok(texts(hostile(linuxRow(), "'<img>'")).some(t => t.includes('<img>')));
    assert.ok(texts(hostile(linuxRow(), "cat '<img onerror>'")).some(t => t.includes('<img onerror>')));
    for (const row of [linuxRow(), winRow()]) hostile(row, '<img onerror>');
});

test('object-property names are ordinary unknown words', () => {
    for (const word of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
        assert.deepEqual(texts(hostile(linuxRow(), word)), [`bash: ${word}: command not found`]);
        assert.ok(texts(hostile(winRow(), word))[0].startsWith(`'${word}' is not recognized`));
        assert.ok(!out(linuxRow(), `echo $${word}`).some(t => /function|object/i.test(t)), word);
        for (const line of [`help ${word}`, `man ${word}`, `cat ${word}`]) hostile(linuxRow(), line);
    }
});

const PROTO_WORDS = ['constructor', '__proto__', 'toString', 'hasOwnProperty'];

test('Tab after an object-property name does not throw, both systems', () => {
    for (const word of PROTO_WORDS) {
        assert.deepEqual(complete(linuxRow(), `${word} -`), { completed: `${word} -`, matches: [] }, word);
        // cmd: `/` also starts a path, so a folder may be offered; no option of any command is
        for (const line of [`${word} /`, `${word} -`]) {
            assert.ok(!complete(winRow(), line).matches.some(m => /^[-/]/.test(m)), line);
        }
        for (const row of [linuxRow(), winRow()]) {
            assert.deepEqual(complete(row, word), { completed: word, matches: [] }, word);
            for (const line of [`${word} x`, `help ${word} x`, `cd ${word}`, `cat $${word}`, `${word}: x`]) complete(row, line);
        }
    }
});

test('run, man and $NAME with an object-property name give the ordinary not-found answer', () => {
    for (const word of PROTO_WORDS) {
        assert.deepEqual(out(linuxRow(), word), [`bash: ${word}: command not found`]);
        assert.deepEqual(out(linuxRow(), `man ${word}`), [`No manual entry for ${word}`]);
        assert.deepEqual(out(linuxRow(), `echo [$${word}] [\${${word}}]`), ['[] []']);
        assert.deepEqual(out(linuxRow(), `printenv ${word}`), []);
        assert.deepEqual(out(linuxRow(), `ls --${word}`)[0], `ls: unrecognized option '--${word}'`);
        assert.ok(out(winRow(), word)[0].startsWith(`'${word}' is not recognized`), word);
        assert.deepEqual(out(winRow(), `man ${word}`)[0], "'man' is not recognized as an internal or external command,");
        assert.deepEqual(out(winRow(), `echo %${word}%`), [`%${word}%`]);
        assert.deepEqual(out(winRow(), `echo $${word}`), [`$${word}`]);
        assert.deepEqual(out(winRow(), `set ${word}`), [`Environment variable ${word} not defined`]);
        assert.ok(out(winRow(), `${word}:`)[0].startsWith(`'${word}:' is not recognized`), word);
    }
});

test('Windows: find /v "" counts every line, find "" matches none', () => {
    const row = winRow();
    assert.deepEqual(out(row, 'echo a | find /c /v ""'), ['1']);
    const all = out(row, 'dir \\Windows');
    assert.deepEqual(out(row, 'dir \\Windows | find /c /v ""'), [String(all.length)]);
    assert.deepEqual(out(row, 'dir \\Windows | find /v ""'), all);
    assert.deepEqual(out(row, 'dir \\Windows | find ""'), []);
    assert.deepEqual(out(row, 'dir \\Windows | find /c ""'), ['0']);
    const hosts = '\\Windows\\System32\\drivers\\etc\\hosts';
    assert.match(out(row, `find /c /v "" ${hosts}`)[0], new RegExp(`: ${out(row, `type ${hosts}`).length}$`));
});

const SHADOW_READS = ['cat /etc/shadow', 'head /etc/shadow', 'head -n 3 /etc/shadow', 'tail /etc/shadow', 'sort /etc/shadow',
    'uniq /etc/shadow', 'cut -d: -f2 /etc/shadow', 'wc /etc/shadow', 'wc -l /etc/shadow', 'grep : /etc/shadow',
    'grep -c root /etc/shadow', 'grep -q root /etc/shadow', 'less /etc/shadow', 'more /etc/shadow', 'cat < /etc/shadow',
    'wc -l < /etc/shadow', 'grep -c root < /etc/shadow', 'cat /etc/shadow | wc -l', 'sort /etc/shadow | head', 'head /etc/gshadow'];

test('root: every read of the shadow file gives the single note, no content, count or refusal', () => {
    for (const line of SHADOW_READS) {
        const r = one(rootRow(), line);
        const got = texts(r).filter(t => !/^\((this|press|output|less|more)/.test(t));
        assert.deepEqual(got, [SHADOW_NOTE], line);
        assert.ok(isNote(r.lines[0]), line);
    }
    const recursive = out(rootRow(), 'grep -r root /etc');
    assert.equal(recursive.filter(t => t === SHADOW_NOTE).length, 2, 'one note each for shadow and gshadow');
    assert.ok(!recursive.some(t => /shadow:|Permission denied/.test(t)));
    const both = out(rootRow(), 'wc -l /etc/hosts /etc/shadow');
    assert.ok(!both.some(t => t !== SHADOW_NOTE && /\/etc\/shadow/.test(t)), 'no count line for the shadow file');
});

test('an ordinary account keeps Permission denied, and 2>/dev/null hides it', () => {
    for (const line of SHADOW_READS.filter(l => !l.includes('|'))) {
        const got = out(linuxRow(), line);
        assert.ok(got.some(t => /Permission denied/.test(t)) || line.includes('-q'), `${line}: ${got}`);
        assert.ok(!got.includes(SHADOW_NOTE), line);
    }
    for (const cmd of ['cat', 'head', 'wc', 'sort']) assert.deepEqual(out(linuxRow(), `${cmd} /etc/shadow 2>/dev/null`).filter(t => /denied/.test(t)), [], cmd);
});

test('Windows: echo ^<x^> prints <x> as plain text', () => {
    const row = winRow();
    assert.deepEqual(out(row, 'echo ^<x^>'), ['<x>']);
    assert.deepEqual(out(row, 'echo a^|b^&c ^^ d'), ['a|b&c ^ d']);
    assert.deepEqual(out(row, 'echo "a^b"'), ['"a^b"']);
    assert.deepEqual(out(row, 'echo ^<x^> | findstr x').map(s => s.trimEnd()), ['<x>']);
    assert.ok(one(row, 'echo ^<x^>').lines[0].every(s => Object.keys(s).every(k => k === 'text')));
});

test('Linux: true, false and : print nothing and set the status', () => {
    const row = linuxRow();
    for (const w of ['true', 'false', ':']) assert.deepEqual(out(row, w), [], w);
    assert.deepEqual(out(row, 'true && echo y || echo n'), ['y']);
    assert.deepEqual(out(row, ': && echo y || echo n'), ['y']);
    assert.deepEqual(out(row, 'false && echo y || echo n'), ['n']);
    assert.deepEqual(out(row, 'false | wc -l').map(s => s.trim()), ['0']);
    assert.equal(complete(row, 'fal').completed, 'false ');
});

test('history numbers keep counting past the kept lines', () => {
    const typed = Array.from({ length: SH.MAX_HISTORY + 20 }, (_, i) => `echo n${i}`);
    const r = session(linuxRow(), [...typed, 'history', 'history 2', 'history -c', 'history']);
    const rows = (x) => texts(x).map(t => t.trim().replace(/\s+/, ' '));
    const full = rows(r[typed.length]);
    assert.equal(full.length, SH.MAX_HISTORY);
    assert.equal(full[0], '22 echo n21');
    assert.equal(full[SH.MAX_HISTORY - 1], '121 history');
    assert.deepEqual(rows(r[typed.length + 1]), ['121 history', '122 history 2']);
    assert.deepEqual(rows(r[typed.length + 3]), ['1 history']);
    // Suspending and refusals carry the count with them
    const state = r[typed.length].state;
    const back = SH.suspend(state, linuxRow(), null, {}).state;
    const resumed = SH.run('n', back, linuxRow(), null, {}).state;
    assert.deepEqual(rows(SH.run('history 1', resumed, linuxRow(), null, {})), ['122 history 1']);
});

test('Windows: echo never prints its own redirection', () => {
    assert.deepEqual(out(winRow(), 'echo hi 2>nul'), ['hi']);
    assert.deepEqual(out(winRow(), 'echo hi 2>&1'), ['hi']);
    assert.deepEqual(out(winRow(), 'echo "a>b" 2>nul'), ['"a>b"']);
    assert.deepEqual(out(winRow(), 'echo hi > nul'), []);
});
