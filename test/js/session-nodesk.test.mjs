// A NAS and a door controller have no screen: no desktop folders in the home, the mission's files are in `~/files`,
// and nothing promises a desktop. Every other machine reads as it did.
// Run with: node test/js/session-nodesk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const SH = await import(pathToFileURL(join(NV, 'cli-gen/session-shell.js')));
const FS = await import(pathToFileURL(join(NV, 'cli-gen/session-fs.js')));

const row = (extra = {}) => ({
    id: 'zq_row_one', host: 'BOX-01', kind: 'pc', address: '10.20.0.12', scanned: true,
    services: [{ name: 'ssh', port: 22 }], session: { username: 'sam' }, ...extra
});
const NAS = row({ machineKind: 'nas' });
const DOOR = row({ machineKind: 'door_controller' });
const GUESSED = [
    { ...row({ name: 'NAS 1' }), kind: 'server' },
    { ...row({ name: 'Door controller' }), kind: 'server' }
];
const ITEMS = [
    { id: 'memo_1', type: 'text_file', name: 'memo.txt', text: 'Rota for Friday' },
    { id: 'pic_1', type: 'image', name: 'holiday.png' },
    { id: 'vault', type: 'folder', name: 'Vault', locked: true }
];
const desk = (items = ITEMS) => ({ items, folders: new Map(), settled: false });
const NOTE = '(files here holds what is kept on this machine; some of it only opens with desktop)';
const texts = (r) => r.lines.map(l => l.map(s => s.text).join(''));
const run = (r, line, opts = { desktop: desk() }) => SH.run(line, SH.enter(r, null).state, r, null, opts);
const homeNames = (r, opts) => FS.nodeAt(FS.fsFor(r, null, opts), FS.fsFor(r, null, opts).home).children.map(c => c.name);
const DESKTOPISH = ['Desktop', 'Documents', 'Downloads', 'Music', 'Pictures', 'Public', 'Templates', 'Videos'];

test('the home folder of a NAS and a door controller has files and no desktop folders', () => {
    for (const r of [NAS, DOOR]) {
        // Several hosts: the home folders are drawn from each host's own seed
        for (let i = 0; i < 12; i += 1) {
            const one = { ...r, id: `zq_${i}`, session: { username: `user${i}` } };
            const names = homeNames(one, { desktop: desk() });
            assert.ok(names.includes('files'), names.join());
            assert.deepEqual(names.filter(x => DESKTOPISH.includes(x)), []);
        }
        const shown = texts(run(r, 'ls ~'));
        assert.deepEqual(shown, ['files', NOTE]);
        assert.match(texts(run(r, 'ls -l ~'))[0], /total|^d/);
    }
    for (const r of GUESSED) {
        for (let i = 0; i < 12; i += 1) {
            const one = { ...r, id: `zq_${i}` };
            assert.deepEqual(homeNames(one, {}).filter(x => DESKTOPISH.includes(x)), [], one.name);
        }
    }
});

test('a Windows machine guessed as a NAS has no desktop folders either', () => {
    const r = { ...row({ name: 'NAS Windows box' }), kind: 'server', session: { username: 'sam' } };
    assert.equal(FS.fsFor(r, null).system, 'windows');
    assert.equal(FS.fsFor(r, null).kind, 'nas');
    assert.deepEqual(homeNames(r, {}).filter(x => DESKTOPISH.includes(x)), []);
});

test('files: fetched when looked into, read, locked folder, search messages', () => {
    for (const r of [NAS, DOOR]) {
        const unfetched = { desktop: { items: null, folders: new Map(), settled: false } };
        assert.equal(run(r, 'ls ~', unfetched).action, null);
        assert.deepEqual(run(r, 'cat ~/files/memo.txt', unfetched).request, { kind: 'desktop' });
        const read = run(r, 'cat ~/files/memo.txt');
        assert.deepEqual(texts(read), ['Rota for Friday']);
        assert.deepEqual(read.reads, ['memo_1']);
        assert.match(texts(run(r, 'ls ~/files/Vault')).join(), /Permission denied/);
        assert.match(texts(run(r, 'cd ~/files/Vault')).join(), /Permission denied/);
        assert.match(texts(run(r, 'cat ~/files/holiday.png')).join(), /open it on the desktop \(type desktop\)/);
        assert.match(texts(run(r, 'ls ~/Desktop')).join(), /No such file/);
    }
});

test('Tab completes files and the names in it', () => {
    for (const r of [NAS, DOOR]) {
        const opts = { desktop: desk() };
        const tab = (line, o = opts) => SH.complete(line, SH.enter(r, null).state, r, null, o);
        assert.equal(tab('cd ~/fi').completed, 'cd ~/files/');
        assert.equal(tab('cat ~/files/me').completed, 'cat ~/files/memo.txt ');
        assert.equal(tab('cat ~/files/', { desktop: { items: null, folders: new Map(), settled: false } }).action, 'request');
    }
});

test('the note and help promise no desktop', () => {
    for (const r of [NAS, DOOR]) {
        assert.equal(texts(run(r, 'ls ~', { desktop: desk([]) })).join(), 'files');
        assert.ok(!texts(run(r, 'ls ~', {})).some(l => /desktop/i.test(l)));
        const help = texts(run(r, 'help'));
        assert.equal(help.at(-1), NOTE);
        assert.ok(help.some(l => /^ {2}desktop +game command: open a file this shell can't show$/.test(l)), help.join('\n'));
        assert.ok(!help.some(l => /machine's desktop/.test(l)));
        for (const o of [{ desktop: desk([]) }, {}]) assert.ok(!texts(run(r, 'help', o)).includes(NOTE));
        assert.deepEqual(texts(run(r, 'help desktop')), ["Game command: opens a file this shell can't show."]);
    }
});

test('desktop: asks for the list, then says there is none or opens', () => {
    for (const r of [NAS, DOOR]) {
        const asked = run(r, 'desktop', { desktop: { items: null, folders: new Map(), settled: false } });
        assert.equal(asked.action, 'request');
        assert.deepEqual(asked.request, { kind: 'desktop' });
        const none = run(r, 'desktop', { desktop: desk([]) });
        assert.equal(none.action, null);
        assert.deepEqual(texts(none), ['This machine has no desktop. Look round it with ls and cat.']);
        assert.equal(run(r, 'desktop').action, 'desktop');
    }
});

// ---- every other machine reads as it did ----

test('a till and a plain Linux PC are as before', () => {
    const till = row({ machineKind: 'till' });
    const pc = row({ name: 'Office PC' });
    for (const r of [till, pc]) {
        const unfetched = { desktop: { items: null, folders: new Map(), settled: false } };
        const opened = run(r, 'desktop', unfetched);
        assert.equal(opened.action, 'desktop', 'no list is asked for first');
        assert.deepEqual(texts(opened), ['[*] Opening the desktop...']);
        assert.equal(run(r, 'desktop', { desktop: desk([]) }).action, 'desktop');
        assert.equal(texts(run(r, 'ls ~')).at(-1), "(Desktop here holds the files on this PC's desktop; type desktop for the desktop view)");
        assert.equal(texts(run(r, 'ls ~', {})).at(-1), 'The desktop is separate: type desktop to open it.');
        assert.ok(homeNames(r, { desktop: desk() }).includes('Desktop'));
        assert.ok(!homeNames(r, { desktop: desk() }).includes('files'));
        const help = texts(run(r, 'help'));
        assert.ok(help.some(l => /^ {2}desktop +game command: open this machine's desktop$/.test(l)));
        assert.match(help.at(-1), /^ {2}exit /);
        assert.deepEqual(texts(run(r, 'help desktop')), ["Game command: opens the session's desktop view."]);
        assert.equal('screenless' in FS.fsFor(r, null), false);
    }
});
