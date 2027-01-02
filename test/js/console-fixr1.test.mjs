// FIX_R1: passwords typed in a shell, the Tab list echo, a shell kept over a remount, held lines in a shell, keys
// Run with: node test/js/console-fixr1.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mount as mountPanels, loadFixture, fixtureNames, settle } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const NVSRC = join(js, 'minigames/network-view');

// The renderer and the pure modules it imports, copied beside a package.json (the repository folder is not an ES module package)
const tmp = mkdtempSync(join(tmpdir(), 'console-fixr1-'));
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
const { offers: offersOf } = await load('view-controls.js');
const { commandFor, maskLine, shownLine } = await load('terminal-grammar.js');
const FMT = await load('terminal-format.js');
const OM = await load('ops-model.js');

const clone = (v) => JSON.parse(JSON.stringify(v));
const viewOf = (name) => {
    const d = loadFixture(name);
    return clone({ ...d.footholds[0], techniques: d.techniques || loadFixture('techniques').techniques });
};
let n = 0;

/** A mounted Terminal on a view, with a recording ctx. */
function setup(view, { pending = [], unplugJack = null, keys = true } = {}) {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const paused = [];
    window.pauseKeyboardInput = () => paused.push(1);
    const t = { calls: [], closed: 0, skins: [], paused, root };
    const footholdId = `term_${(n += 1)}`;
    t.footholdId = footholdId;
    t.log = FMT.logFor(footholdId, { create: true });
    t.ctx = {
        perform: (offer, echo) => { t.calls.push([offer, echo]); return undefined; },
        requestClose: () => { t.closed += 1; },
        requestSkin: (name) => { t.skins.push(name); return false; }
    };
    t.view = view;
    t.pendingSet = new Set(pending);
    t.offers = () => offersOf(t.view, { pending: t.pendingSet, unplugJack }).map(o => ({ ...o, command: commandFor(o, t.view) }));
    t.r = new TerminalRenderer();
    t.r.mount(root, t.ctx);
    t.draw = () => t.r.render(t.view, t.offers(), { footholdId });
    t.draw();
    t.input = root.querySelector('input');
    t.type = (text) => { t.input.value = text; t.input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    t.enter = (text) => { if (text !== undefined) t.type(text); t.input.form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); };
    t.key = (key, extra = {}) => {
        const e = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
        t.input.dispatchEvent(e);
        return e;
    };
    t.logText = () => [...root.querySelectorAll('.network-term-line-out')].map(e => e.textContent);
    t.buttons = () => [...root.querySelectorAll('.network-term-list button')];
    return t;
}

function sessionView(session = { username: 'sam', displayName: 'Sam' }) {
    const v = viewOf('swept_hosts');
    v.networks = [];
    Object.assign(v.hosts[0], { kind: 'pc', name: 'Linux PC', session: { ...session } });
    return v;
}
const lines = (t) => t.log.lines.map(l => l.map(s => s.text).join(''));
const SECRET = 'hunter2';
const leaks = (t) => lines(t).filter(l => l.includes(SECRET));
const shellAt = (t) => { t.enter('msfconsole'); t.enter('sessions -i 1'); assert.equal(t.r.testState().shell, 1); };

// ---- 1 and 4: the mask ----

test('1: the mask hides the shell forms of a password and leaves ordinary flags alone', () => {
    const hidden = [
        ['smbclient -U admin%hunter2 //x/y', 'smbclient -U admin%******** //x/y'],
        ["smbclient -U 'admin%hunter2' //x/y", "smbclient -U 'admin%********' //x/y"],
        ['rpcclient -Uadmin%hunter2 10.0.0.5', 'rpcclient -Uadmin%******** 10.0.0.5'],
        ['smbclient --user=admin%hunter2 //x', 'smbclient --user=admin%******** //x'],
        ['mysql -u root -phunter2 -h db', 'mysql -u root -p******** -h db'],
        ['mysql -phunter2; ls -p', 'mysql -p********; ls -p'],
        ['mysql --password hunter2 -h db', 'mysql --password ******** -h db'],
        ['sshpass -p hunter2 ssh -p 22 a@b', 'sshpass -p ******** ssh -p 22 a@b'],
        ['curl http://admin:hunter2@10.0.0.5/x', 'curl http://admin:********@10.0.0.5/x']
    ];
    for (const [typed, shown] of hidden) assert.equal(maskLine(typed), shown, typed);
    assert.ok(!maskLine('mysql --password=hunter2 -h db').includes(SECRET));
    assert.equal(maskLine('cat x | mysql -phunter2'), 'cat x | mysql -p********');
    for (const plain of ['nmap -p22,80 10.0.0.5', 'ls -p', 'mkdir -p dir', 'ssh -p 22 a@b', 'mysql -p', 'curl http://host:8080/x', 'mysql -P3306 -u root']) {
        assert.equal(maskLine(plain), plain, plain);
    }
});

test('4: sign-in lines the grammar reads as signin are masked however the verb is dressed', () => {
    for (const s of ['"signin" a admin hunter2', '\\signin a admin hunter2', 'signin\u200b a admin hunter2', 'user@kali:~$ signin a admin hunter2',
        'root@kali:/tmp# signin a admin hunter2', 'sudo -u root signin a admin hunter2', 'sudo -E signin a admin hunter2']) {
        assert.ok(!maskLine(s).includes(SECRET), s);
        assert.ok(!maskLine(s).includes('admin'), s);
    }
});

// ---- 1, 2 and 8: what a shell shows and keeps ----

test('1: a password typed in a shell is masked in the echo, the history, Up, Ctrl+C, Ctrl+Z and testState; the line still runs', () => {
    _resetShells();
    const t = setup(sessionView());
    shellAt(t);
    for (const line of ['signin 10.0.0.5 admin hunter2', 'smbclient -U admin%hunter2 //x/y', 'mysql -u root -phunter2', 'sshpass -p hunter2 ssh a@b',
        'curl http://admin:hunter2@10.0.0.5/', 'mysql --password=hunter2',
        // error lines that quote the line back, and a tool named after a pipe
        'ls http://admin:hunter2@x', 'ls --user=a%hunter2', 'cat x | mysql -phunter2']) t.enter(line);
    t.enter('history');
    assert.deepEqual(leaks(t), []);
    assert.ok(lines(t).some(l => /smbclient -U admin%\*{8} \/\/x\/y/.test(l)), 'the masked line is echoed');
    t.key('ArrowUp');
    assert.ok(!t.input.value.includes(SECRET));
    t.input.value = 'mysql -phunter2';
    t.key('c', { ctrlKey: true });
    t.input.value = 'mysql -phunter2';
    t.key('z', { ctrlKey: true });
    assert.deepEqual(leaks(t), []);
    assert.deepEqual(t.r.testState().log.filter(l => l.includes(SECRET)), []);
    assert.ok(lines(t).some(l => l.endsWith('mysql -p********^C')));
    // What the command reads is what was typed: echo prints it back, as a shell would
    t.enter('n');
    t.enter('echo hunter2');
    assert.ok(lines(t).some(l => l === SECRET));
});

test('2: a second Tab lists under the masked line', () => {
    _resetShells();
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.type("set PASSWORD 'hunter2'; se");
    t.key('Tab'); t.key('Tab');
    assert.deepEqual(leaks(t), []);
    assert.ok(lines(t).some(l => l.includes("set PASSWORD ********; se")), lines(t).slice(-4).join('\n'));
});

test('8: a long shell line is echoed clipped as the msf prompt clips one', () => {
    _resetShells();
    const t = setup(sessionView());
    shellAt(t);
    t.enter('x'.repeat(3000));
    const longest = Math.max(...lines(t).map(l => l.length));
    assert.ok(longest < 1100, `longest line ${longest}`);
    assert.ok(lines(t).some(l => l.endsWith(`${'x'.repeat(20)}...`)));
});

// ---- 3: a shell kept over a remount ----

/** The Terminal unmounted and a new one mounted on the same log, as a skin switch or Escape and reopen does. */
function remount(t) {
    t.r.unmount();
    t.r = new TerminalRenderer();
    t.r.mount(t.root, t.ctx);
    t.draw = () => t.r.render(t.view, t.offers(), { footholdId: t.footholdId });
    t.draw();
    t.input = t.root.querySelector('input');
    const mark = () => t.root.querySelector('.network-term-mark').textContent.trim();
    return mark;
}

for (const how of ['exit', 'background', 'ctrl-d', 'lost']) {
    test(`3: after a remount, leaving the shell by ${how} lands at msf > with the set values kept`, () => {
        _resetShells();
        const t = setup(sessionView());
        t.enter('msfconsole');
        t.enter('setg LHOST 10.9.9.9');
        t.enter('sessions -i 1');
        const mark = remount(t);
        assert.equal(t.r.testState().shell, 1);
        if (how === 'exit') t.enter('exit');
        else if (how === 'background') { t.enter('background'); t.enter('y'); }
        else if (how === 'ctrl-d') { t.input.value = ''; t.key('d', { ctrlKey: true }); }
        else { delete t.view.hosts[0].session; t.draw(); }
        assert.equal(t.r.testState().shell, null);
        assert.equal(t.r.testState().mode.prompt, 'msf');
        assert.match(mark(), /^msf\d* >$/);
        t.enter('setg');
        assert.ok(lines(t).some(l => /LHOST\s+10\.9\.9\.9/.test(l)), lines(t).slice(-6).join('\n'));
        if (how !== 'lost') {
            t.enter('sessions');
            assert.ok(!lines(t).some(l => /Type msfconsole first/.test(l)), lines(t).slice(-6).join('\n'));
        }
    });
}

// ---- 5: lines typed in a shell while a win is awaited ----

test('5: in a shell while a win is awaited, a line runs once under the shell prompt; Ctrl+C and the background answer stay the shell\'s', () => {
    _resetShells();
    const t = setup(sessionView());
    shellAt(t);
    t.r.holdsWin();
    const start = lines(t).length;
    t.enter('pwd');
    t.input.value = 'whoami';
    t.key('c', { ctrlKey: true });
    t.enter('background');
    t.enter('y');
    t.r.focusWin();
    const after = lines(t).slice(start);
    assert.ok(!after.some(l => /^msf\d* >/.test(l)), after.join('\n'));
    assert.equal(after.filter(l => /\$ pwd$/.test(l)).length, 1, after.join('\n'));
    assert.ok(after.some(l => /\$ whoami\^C$/.test(l)), after.join('\n'));
    assert.ok(!after.some(l => /Interrupt: use the 'exit' command/.test(l)), after.join('\n'));
    assert.equal(t.r.testState().shell, null, 'y answered the background question');
});

// ---- 6 and 7: keys ----

test('6: Ctrl+Z is taken only in a shell (elsewhere the field\'s undo); Ctrl+A still goes to the start of the line', () => {
    _resetShells();
    const t = setup(sessionView());
    t.type('nmap');
    assert.equal(t.key('z', { ctrlKey: true }).defaultPrevented, false, 'at $');
    t.enter('msfconsole');
    t.type('sessions');
    assert.equal(t.key('z', { ctrlKey: true }).defaultPrevented, false, 'at msf >');
    assert.equal(t.input.value, 'sessions');
    t.input.setSelectionRange(8, 8);
    assert.equal(t.key('a', { ctrlKey: true }).defaultPrevented, true);
    assert.equal(t.input.selectionStart, 0);
    t.enter('sessions -i 1');
    t.type('ls');
    assert.equal(t.key('z', { ctrlKey: true }).defaultPrevented, true, 'in a shell');
});

test('7: keys during input-method composition are left to the input method', () => {
    _resetShells();
    const t = setup(sessionView());
    t.enter('msfconsole');
    t.enter('version');
    t.type('かな');
    for (const key of ['ArrowUp', 'ArrowDown', 'Tab']) {
        const e = t.key(key, { isComposing: true });
        assert.equal(e.defaultPrevented, false, key);
        assert.equal(t.input.value, 'かな', key);
    }
    assert.equal(t.key('u', { ctrlKey: true, isComposing: true }).defaultPrevented, false);
    assert.equal(t.input.value, 'かな');
    const e229 = { key: 'ArrowUp', keyCode: 229, preventDefault() { this.prevented = true; } };
    t.r._onKey(e229);
    assert.ok(!e229.prevented);
    assert.equal(t.input.value, 'かな');
});
