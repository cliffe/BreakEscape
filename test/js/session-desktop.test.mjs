// The desktop in the session shell (hack1 stage 2a): `~/Desktop` holds the list the friendly desktop is served.
// The generator stays pure: it asks for a list with action 'request', the caller runs the line again with it,
// and `reads` names the desktop files whose text reached the screen.
// Run with: node test/js/session-desktop.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const SH = await import(pathToFileURL(join(NV, 'cli-gen/session-shell.js')));
const FS = await import(pathToFileURL(join(NV, 'cli-gen/session-fs.js')));
const D = await import(pathToFileURL(join(NV, 'cli-gen/session-desktop.js')));

const linuxRow = (session = {}) => ({
    id: 'zq_row_one', host: 'PRN-01', kind: 'pc', address: '10.20.0.12', scanned: true,
    services: [{ name: 'ssh', port: 22 }],
    session: { username: 'svc_print', displayName: 'Print Service', ...session }
});
const winRow = (session = {}) => ({
    id: 'zq_row_two', host: 'WS-07', kind: 'pc', address: '10.20.0.30', scanned: true,
    services: [{ name: 'smb', port: 445 }], session: { displayName: 'Raffle', ...session }
});

const ITEMS = [
    { id: 'memo_1', type: 'text_file', name: 'memo.txt', text: 'Rota for Friday\nbackup at 02:00\nask Priya about the printer' },
    { id: 'notes_1', type: 'text_file', name: 'My notes.txt', text: 'kettle is broken' },
    { id: 'pic_1', type: 'image', name: 'holiday.png' },
    { id: 'take_1', type: 'notes', name: 'sticky.txt', text: 'a note to take away', readable: true, takeable: true },
    { id: 'proj', type: 'folder', name: 'Projects' },
    { id: 'vault', type: 'folder', name: 'Vault', locked: true }
];
const PROJECTS = [{ id: 'plan_1', type: 'text_file', name: 'plan.txt', text: 'phase one\nphase two' }];
const desk = (over = {}) => ({ items: ITEMS, folders: new Map([['proj', { items: PROJECTS }]]), settled: false, ...over });
const texts = (r) => r.lines.map(l => l.map(s => s.text).join(''));
const start = (row) => SH.enter(row, null).state;
const runOne = (row, line, opts = {}, state = start(row)) => SH.run(line, state, row, null, opts);

test('no desktop option: no request, no reads, the old note', () => {
    const row = linuxRow();
    for (const line of ['ls ~', 'ls ~/Desktop', 'cat ~/Desktop/x', 'find ~']) {
        const r = runOne(row, line);
        assert.notEqual(r.action, 'request');
        assert.equal(r.reads, undefined);
    }
    assert.equal(texts(runOne(row, 'ls ~')).at(-1), 'The desktop is separate: type desktop to open it.');
});

test('an unscanned machine prints the same with or without services on its row', () => {
    const bare = { id: 'zq_row_three', host: 'PC-9', kind: 'pc', address: '10.20.0.40', session: { username: 'ann' } };
    const withServices = { ...bare, services: [{ name: 'ssh', port: 22 }, { name: 'http', port: 80, product: 'nginx' }] };
    for (const line of ['ls -la ~', 'dir', 'cat ~/Desktop/memo.txt', 'type Desktop\\memo.txt', 'ls ~/Desktop', 'dir Desktop']) {
        const a = runOne(bare, line, { desktop: desk() });
        const b = runOne(withServices, line, { desktop: desk() });
        assert.deepEqual(a, b, line);
    }
});

test('listing the home folder or going into Desktop asks for nothing', () => {
    const row = linuxRow();
    const opts = { desktop: { items: null, folders: new Map(), settled: false } };
    for (const line of ['ls ~', 'ls -l ~', 'ls -la ~', 'ls', 'cd ~/Desktop', 'ls -d ~/Desktop', 'file ~/Desktop']) {
        const r = runOne(row, line, opts);
        assert.notEqual(r.action, 'request', line);
    }
    const ll = texts(runOne(row, 'ls -l ~', opts));
    assert.ok(ll.some(l => / Desktop$/.test(l) && l.startsWith('drwx')));
    for (const line of ['ls ~/', 'cat ~/De', 'cd ']) assert.equal(SH.complete(line, start(row), row, null, opts).action, undefined, line);
    assert.equal(SH.complete('cd ~/De', start(row), row, null, opts).completed, 'cd ~/Desktop/');
});

test('looking inside asks for the list and hands back the same state', () => {
    const row = linuxRow();
    const opts = { desktop: { items: null, folders: new Map(), settled: false } };
    const state = start(row);
    for (const line of ['ls ~/Desktop', 'cat ~/Desktop/memo.txt', 'find ~', 'grep -r x ~', 'ls -R ~', 'cat ~/Desktop/*']) {
        const r = SH.run(line, state, row, null, opts);
        assert.equal(r.action, 'request', line);
        assert.deepEqual(r.request, { kind: 'desktop' });
        assert.deepEqual(r.lines, []);
        assert.equal(r.state, state, 'the state passed in, untouched');
    }
    const tab = SH.complete('cat ~/Desktop/', state, row, null, opts);
    assert.equal(tab.action, 'request');
    assert.deepEqual(tab.request, { kind: 'desktop' });
    // A folder inside: asked for by its id
    const r = SH.run('ls ~/Desktop/Projects', state, row, null, { desktop: { items: ITEMS, folders: new Map(), settled: false } });
    assert.deepEqual(r.request, { kind: 'folder', id: 'proj' });
});

test('the run after the answer adds the line to the history once', () => {
    const row = linuxRow();
    const state = start(row);
    const first = SH.run('ls ~/Desktop', state, row, null, { desktop: { items: null, folders: new Map() } });
    assert.equal(first.action, 'request');
    const again = SH.run('ls ~/Desktop', first.state, row, null, { desktop: desk() });
    assert.deepEqual(again.state.history, ['ls ~/Desktop']);
    assert.equal(again.state.status, undefined);
});

test('ls shows the names, quoted as GNU ls does on a terminal; ls and find never count as reading', () => {
    const row = linuxRow();
    const opts = { desktop: desk() };
    const ls = runOne(row, 'ls ~/Desktop', opts);
    assert.deepEqual(texts(ls), [" holiday.png   memo.txt  'My notes.txt'   Projects   sticky.txt   Vault"]);
    assert.equal(ls.reads, undefined);
    // Down a pipe, no quotes and one per line
    assert.deepEqual(texts(runOne(row, 'ls ~/Desktop | cat', opts)), ['holiday.png', 'memo.txt', 'My notes.txt', 'Projects', 'sticky.txt', 'Vault']);
    const find = runOne(row, 'find ~/Desktop', opts);
    assert.equal(find.reads, undefined);
    assert.ok(texts(find).includes('/home/svc_print/Desktop/Projects/plan.txt'));
    assert.ok(texts(find).includes("find: '/home/svc_print/Desktop/Vault': Permission denied"));
    const ll = texts(runOne(row, 'ls -l ~/Desktop', opts));
    assert.ok(ll.some(l => /^drwx------ \d+ root +root .* Vault$/.test(l)));
});

test('cat prints a text file and reports it read; a picture or a file for taking points to the desktop', () => {
    const row = linuxRow();
    const opts = { desktop: desk() };
    const r = runOne(row, 'cat ~/Desktop/memo.txt', opts);
    assert.deepEqual(texts(r), ['Rota for Friday', 'backup at 02:00', 'ask Priya about the printer']);
    assert.deepEqual(r.reads, ['memo_1']);
    const spaced = runOne(row, 'cat ~/Desktop/My\\ notes.txt', opts);
    assert.deepEqual(spaced.reads, ['notes_1']);
    for (const name of ['holiday.png', 'sticky.txt']) {
        const other = runOne(row, `cat ~/Desktop/${name}`, opts);
        assert.equal(other.reads, undefined);
        assert.equal(other.lines.length, 1);
        assert.equal(other.lines[0][0].cls, 'note');
        assert.match(texts(other)[0], /open it on the desktop \(type desktop\)/);
        assert.ok(!texts(other)[0].includes('take away'));
    }
    assert.deepEqual(runOne(row, 'head -1 ~/Desktop/Projects/plan.txt', opts).reads, ['plan_1']);
    assert.equal(runOne(row, 'cat ~/Desktop/memo.txt > /dev/null', opts).reads, undefined);
    assert.equal(runOne(row, 'wc -l ~/Desktop/memo.txt', opts).reads, undefined);
    assert.deepEqual(runOne(row, 'sort ~/Desktop/memo.txt', opts).reads, ['memo_1']);
});

// The lines a search printed, without its note naming the desktop-only files it passed over (sticky.txt)
const searched = (r) => texts(r).filter(l => !/^\(not searched/.test(l));

test('grep reports only files it printed a line from; -l, -c and -q report none', () => {
    const row = linuxRow();
    const opts = { desktop: desk() };
    const r = runOne(row, 'grep -r phase ~/Desktop', opts);
    assert.match(texts(r).at(-1), /not searched.*sticky\.txt/);
    assert.deepEqual(searched(r), ['grep: /home/svc_print/Desktop/Vault: Permission denied',
        '/home/svc_print/Desktop/Projects/plan.txt:phase one', '/home/svc_print/Desktop/Projects/plan.txt:phase two']);
    assert.deepEqual(r.reads, ['plan_1']);
    for (const f of ['-rl', '-rc', '-rq']) assert.equal(runOne(row, `grep ${f} phase ~/Desktop`, opts).reads, undefined, f);
    assert.equal(runOne(row, 'grep -r nothing-here ~/Desktop', opts).reads, undefined);
    // Through a pipe: the file whose line reached the screen
    assert.deepEqual(runOne(row, 'cat ~/Desktop/memo.txt | grep backup', opts).reads, ['memo_1']);
    assert.equal(runOne(row, 'cat ~/Desktop/memo.txt | grep zzz', opts).reads, undefined);
    assert.equal(runOne(row, 'cat ~/Desktop/memo.txt | wc -l', opts).reads, undefined);
    assert.deepEqual(runOne(row, 'grep Rota < ~/Desktop/memo.txt', opts).reads, ['memo_1']);
});

test('a locked folder is never asked for and never opens, for root too', () => {
    for (const row of [linuxRow(), linuxRow({ access: 'admin' })]) {
        const opts = { desktop: { items: ITEMS, folders: new Map(), settled: false } };
        for (const line of ['ls ~/Desktop/Vault', 'cd ~/Desktop/Vault', 'cat ~/Desktop/Vault/x', 'find ~/Desktop/Vault']) {
            const r = runOne(row, line, opts);
            assert.notEqual(r.action, 'request', line);
        }
        assert.match(texts(runOne(row, 'ls ~/Desktop/Vault', opts))[0], /Permission denied/);
        assert.match(texts(runOne(row, 'cd ~/Desktop/Vault', opts))[0], /Permission denied/);
        assert.equal(SH.complete('ls ~/Desktop/Vault/', start(row), row, null, opts).matches.length, 0);
    }
    const win = winRow({ access: 'admin' });
    const opts = { desktop: desk() };
    assert.deepEqual(texts(runOne(win, 'dir Desktop\\Vault', opts)), ['Access is denied.']);
    assert.ok(!texts(runOne(win, 'dir /s Desktop', opts)).some(l => /Vault\\/.test(l) || /Directory of .*Vault/.test(l)));
});

test('a folder the server refused reads as locked; past the limit a folder shows empty with a note', () => {
    const row = linuxRow();
    const refused = { desktop: { items: ITEMS, folders: new Map([['proj', { refused: true }]]), settled: false } };
    assert.match(texts(runOne(row, 'ls ~/Desktop/Projects', refused))[0], /Permission denied/);
    const settled = { desktop: { items: ITEMS, folders: new Map(), settled: true } };
    const r = runOne(row, 'ls ~/Desktop/Projects', settled);
    assert.notEqual(r.action, 'request');
    assert.match(texts(r).at(-1), /at most 8 desktop folders/);
    assert.equal(r.lines.at(-1)[0].cls, 'note');
});

test('the home folder note says Desktop is real', () => {
    const r = runOne(linuxRow(), 'ls ~', { desktop: desk() });
    assert.equal(texts(r).at(-1), "(Desktop here holds the files on this PC's desktop; type desktop for the desktop view)");
});

test('Tab completes a desktop name with a space, escaped for bash and quoted for cmd', () => {
    const row = linuxRow();
    const opts = { desktop: desk() };
    const st = start(row);
    assert.equal(SH.complete('cat ~/Desktop/My', st, row, null, opts).completed, 'cat ~/Desktop/My\\ notes.txt ');
    assert.equal(SH.complete('cat ~/Desktop/My\\ n', st, row, null, opts).completed, 'cat ~/Desktop/My\\ notes.txt ');
    assert.equal(SH.complete("cat '~/Desktop/My", st, row, null, opts).completed, "cat '~/Desktop/My notes.txt' ");
    assert.equal(SH.complete('cd ~/Desktop/Pro', st, row, null, opts).completed, 'cd ~/Desktop/Projects/');
    const inside = SH.run('cd ~/Desktop', st, row, null, opts).state;
    assert.equal(SH.complete('cat me', inside, row, null, opts).completed, 'cat memo.txt ');
    const win = winRow();
    assert.equal(SH.complete('type Desktop\\My', start(win), win, null, opts).completed, 'type "Desktop\\My notes.txt" ');
    assert.deepEqual(texts(SH.run('type "Desktop\\My notes.txt"', start(win), win, null, opts)), ['kettle is broken']);
});

test('windows: dir lists the desktop, type reads a file and reports it', () => {
    const row = winRow();
    const opts = { desktop: desk() };
    const dir = texts(runOne(row, 'dir Desktop', opts));
    assert.ok(dir.some(l => /<DIR>\s+Projects$/.test(l)));
    assert.ok(dir.some(l => / memo\.txt$/.test(l)));
    const t = runOne(row, 'type Desktop\\memo.txt', opts);
    assert.equal(texts(t)[0], 'Rota for Friday');
    assert.deepEqual(t.reads, ['memo_1']);
    assert.match(texts(runOne(row, 'type Desktop\\holiday.png', opts))[0], /open it on the desktop/);
    assert.deepEqual(runOne(row, 'findstr backup Desktop\\memo.txt', opts).reads, ['memo_1']);
    assert.equal(runOne(row, 'dir /s Desktop', opts).reads, undefined);
});

test('hostile names and text: cleaned, never a path, distinct, bounded', () => {
    const row = linuxRow();
    const long = Array.from({ length: 10000 }, (_, i) => `line ${i}`).join('\n');
    const items = [
        { id: 'h1', type: 'text_file', name: '<img src=x onerror=alert(1)>.txt', text: '<script>alert(1)</script>' },
        { id: 'h2', type: 'text_file', name: 'evil\u202Etxt.exe', text: 'bidi\u200Fmark and \u001b[31mred' },
        { id: 'h3', type: 'text_file', name: '..', text: 'dots' },
        { id: 'h4', type: 'text_file', name: '/', text: 'slash' },
        { id: 'h5', type: 'text_file', name: '', text: 'empty' },
        { id: 'h6', type: 'text_file', name: '-rf', text: 'dash' },
        { id: 'h7', type: 'text_file', name: 'same.txt', text: 'one' },
        { id: 'h8', type: 'text_file', name: 'same.txt', text: 'two' },
        { id: 'h9', type: 'text_file', name: 'big.txt', text: long },
        { id: 'h10', type: 'text_file', name: 'tab.txt', text: 'a\tb' }
    ];
    const opts = { desktop: { items, folders: new Map(), settled: false } };
    const names = texts(runOne(row, 'ls -1 ~/Desktop', opts));
    for (const n of names) {
        assert.ok(!/[\u0000-\u001F\u202A-\u202E\u200E\u200F]/.test(n), n);
        assert.ok(!n.includes('/'));
    }
    assert.ok(names.includes("'_ (2)'") || names.includes('_ (2)') || names.some(n => n.includes('(2)')));
    assert.ok(names.some(n => n.includes('same (2).txt')));
    assert.ok(!names.includes('..') && !names.includes('.'));
    assert.deepEqual(texts(runOne(row, 'cat ~/Desktop/same.txt', opts)), ['one']);
    assert.deepEqual(texts(runOne(row, "cat ~/Desktop/'same (2).txt'", opts)), ['two']);
    assert.deepEqual(texts(runOne(row, 'cat -- ~/Desktop/-rf', opts)), ['dash']);
    const script = runOne(row, "cat ~/Desktop/'<img src=x onerror=alert(1)>.txt'", opts);
    assert.deepEqual(texts(script), ['<script>alert(1)</script>']);
    assert.ok(script.lines.every(l => l.every(s => typeof s.text === 'string')));
    const bidi = texts(runOne(row, 'cat ~/Desktop/*.exe', opts));
    assert.equal(bidi.length, 1);
    assert.ok(!/[\u001b\u200F]/.test(bidi[0]));
    assert.equal(FS.fsFor(row, null, opts).root && D.fileLines(long).length, D.MAX_FILE_LINES);
    const big = runOne(row, 'wc -l ~/Desktop/big.txt', opts);
    assert.equal(texts(big)[0], `${D.MAX_FILE_LINES} /home/svc_print/Desktop/big.txt`);
    assert.deepEqual(texts(runOne(row, 'cat ~/Desktop/tab.txt', opts)), ['a       b']);
    assert.equal(D.fileLines('x'.repeat(50000))[0].length, D.MAX_LINE);
});

test('a row with no desktop list and a row with an empty one differ only inside Desktop', () => {
    const row = linuxRow();
    const none = texts(runOne(row, 'ls -la ~'));
    const some = texts(runOne(row, 'ls -la ~', { desktop: desk() }));
    assert.equal(none.length, some.length);
    assert.deepEqual(none.slice(0, -1), some.slice(0, -1).map(l => l));
});

// An item whose interactionWarning is unanswered: the desktop asks it first, so the shell never prints, reads or opens it
const WARNED = [
    { id: 'hr_1', type: 'text_file', name: 'hr.txt', text: 'salary review list', interactionWarning: { title: 'Private', message: 'Open HR file?' } },
    { id: 'box_1', type: 'folder', name: 'Private', interactionWarning: { title: 'Private', message: 'Open?' } },
    { id: 'memo_1', type: 'text_file', name: 'memo.txt', text: 'Rota for Friday' }
];

test('an unanswered warning: cat says to open it on the desktop, nothing printed or read; a warned folder is shut and never asked for', () => {
    const row = linuxRow();
    for (const asks of [undefined, () => true]) {
        const opts = { desktop: { items: WARNED, folders: new Map(), settled: false, ...(asks ? { asks } : {}) } };
        for (const line of ['cat ~/Desktop/hr.txt', 'head ~/Desktop/hr.txt', 'grep -r salary ~/Desktop', 'sort ~/Desktop/hr.txt']) {
            const r = runOne(row, line, opts);
            assert.equal(r.reads, undefined, line);
            assert.ok(!texts(r).some(t => t.includes('salary')), line);
        }
        const cat = runOne(row, 'cat ~/Desktop/hr.txt', opts);
        assert.equal(cat.lines.length, 1, 'one note');
        assert.equal(cat.lines[0][0].cls, 'note');
        assert.match(texts(cat)[0], /question to answer before it opens: open it on the desktop \(type desktop\)/);
        for (const line of ['ls ~/Desktop/Private', 'cd ~/Desktop/Private', 'find ~/Desktop']) {
            const r = runOne(row, line, opts);
            assert.notEqual(r.action, 'request', line);
        }
        assert.match(texts(runOne(row, 'ls ~/Desktop/Private', opts)).join('\n'), /Permission denied/);
    }
    // Windows type says the same
    const win = runOne(winRow(), 'type Desktop\\hr.txt', { desktop: { items: WARNED, folders: new Map(), settled: false } });
    assert.equal(win.reads, undefined);
    assert.match(texts(win).join('\n'), /question to answer before it opens/);
});

test('an answered warning reads as any file; an asks test that throws counts as asking', () => {
    const row = linuxRow();
    const answered = { desktop: { items: WARNED, folders: new Map([['box_1', { items: PROJECTS }]]), settled: false, asks: () => false } };
    const r = runOne(row, 'cat ~/Desktop/hr.txt', answered);
    assert.deepEqual(texts(r), ['salary review list']);
    assert.deepEqual(r.reads, ['hr_1']);
    assert.deepEqual(runOne(row, 'cat ~/Desktop/Private/plan.txt', answered).reads, ['plan_1']);
    const throws = { desktop: { items: WARNED, folders: new Map(), settled: false, asks: () => { throw new Error('x'); } } };
    assert.equal(runOne(row, 'cat ~/Desktop/hr.txt', throws).reads, undefined);
    assert.deepEqual(runOne(row, 'cat ~/Desktop/memo.txt', throws).reads, ['memo_1'], 'an item with no warning is not asked about');
});

test('an item that does more when opened (actions, a lock type, a gate...) is never shown or credited by any tool', () => {
    const MORE = [
        { id: 'trig_1', type: 'text_file', name: 'clue.txt', text: 'the vault code is 4411', triggerOnInteract: [{ type: 'grant_fact', fact: 'f1' }] },
        { id: 'gate_1', type: 'text_file', name: 'gated.txt', text: 'the vault code is 4411', minigameData: { requiresGlobal: 'stage_two' } },
        { id: 'old_1', type: 'notes', name: 'old.txt', text: 'the vault code is 4411', readable: true, onInteract: { show: true } },
        { id: 'plain_1', type: 'text_file', name: 'plain.txt', text: 'nothing here' }
    ];
    const opts = { desktop: { items: MORE, folders: new Map(), settled: false } };
    const row = linuxRow();
    for (const line of ['cat ~/Desktop/clue.txt', 'cat ~/Desktop/gated.txt', 'cat ~/Desktop/old.txt', 'head ~/Desktop/clue.txt', 'tail -n 1 ~/Desktop/clue.txt',
        'grep -r vault ~/Desktop', 'grep 4411 ~/Desktop/clue.txt', 'wc -l ~/Desktop/clue.txt', 'cat ~/Desktop/clue.txt | grep vault', 'cat ~/Desktop/*',
        'more ~/Desktop/clue.txt', 'sort ~/Desktop/clue.txt']) {
        const r = runOne(row, line, opts);
        assert.ok(!texts(r).some(l => /4411/.test(l)), `${line}: ${texts(r).join(' | ')}`);
        assert.ok(!(r.reads || []).some(k => k !== 'plain_1'), `${line} credits ${r.reads}`);
    }
    assert.match(texts(runOne(row, 'cat ~/Desktop/clue.txt', opts)).join('\n'), /desktop/i);
    const win = winRow();
    for (const line of ['type Desktop\\clue.txt', 'findstr vault Desktop\\clue.txt', 'findstr /s vault *', 'type Desktop\\clue.txt | findstr vault', 'more Desktop\\clue.txt']) {
        const r = runOne(win, line, opts);
        assert.ok(!texts(r).some(l => /4411/.test(l)), `${line}: ${texts(r).join(' | ')}`);
        assert.equal(r.reads, undefined, line);
    }
    assert.deepEqual(runOne(row, 'cat ~/Desktop/plain.txt', opts).reads, ['plain_1']);
    for (const item of MORE.slice(0, 3)) assert.equal(D.isTextItem(item), false, item.id);
    assert.equal(D.isTextItem({ ...MORE[3], lockType: 'login' }), false);
    assert.equal(D.isTextItem({ ...MORE[3], triggerOnInteract: [] }), false, 'an empty list still goes through the desktop');
});

test('a read followed by clear on the same line credits nothing; clear then a read credits it', () => {
    for (const line of ['cat ~/Desktop/memo.txt; clear', 'cat ~/Desktop/memo.txt && clear', 'cat ~/Desktop/memo.txt || true; clear']) {
        const r = runOne(linuxRow(), line, { desktop: desk() });
        assert.equal(r.action, 'clear', line);
        assert.equal(r.reads, undefined, line);
    }
    assert.deepEqual(runOne(linuxRow(), 'clear; cat ~/Desktop/memo.txt', { desktop: desk() }).reads, ['memo_1']);
    for (const line of ['type Desktop\\memo.txt & cls', 'type Desktop\\memo.txt && cls']) {
        const r = runOne(winRow(), line, { desktop: desk() });
        assert.equal(r.action, 'clear', line);
        assert.equal(r.reads, undefined, line);
    }
    assert.deepEqual(runOne(winRow(), 'cls & type Desktop\\memo.txt', { desktop: desk() }).reads, ['memo_1']);
});

test('a file sent to standard error with 1>&2 still reaches the screen and is credited', () => {
    const r = runOne(linuxRow(), 'cat ~/Desktop/memo.txt 1>&2', { desktop: desk() });
    assert.ok(texts(r).includes('Rota for Friday'), texts(r).join('\n'));
    assert.deepEqual(r.reads, ['memo_1']);
    assert.equal(runOne(linuxRow(), 'cat ~/Desktop/memo.txt 1>&2 2>/dev/null', { desktop: desk() }).reads, undefined);
    assert.deepEqual(runOne(winRow(), 'type Desktop\\memo.txt 1>&2', { desktop: desk() }).reads, ['memo_1']);
});

test('findstr /s with a folder in the pattern searches that folder; where /r lists matches and says "Could not find" once', () => {
    const row = winRow();
    const opts = () => ({ desktop: desk() });
    for (const line of ['findstr /s /i rota Desktop\\*', 'findstr /s /i rota Desktop\\*.txt', 'findstr /s /i ROTA Desktop\\memo.txt']) {
        const r = runOne(row, line, opts());
        assert.deepEqual(searched(r), ['Desktop\\memo.txt:Rota for Friday'], line);
        assert.deepEqual(r.reads, ['memo_1'], line);
    }
    // Into a subfolder the listing is fetched first, as cd and dir do
    const sub = runOne(row, 'findstr /s phase Desktop\\*', opts());
    assert.ok(texts(sub).includes('Desktop\\Projects\\plan.txt:phase one'), texts(sub).join('\n'));
    // A folder that is not there: findstr's own message
    assert.match(texts(runOne(row, 'findstr /s x Nowhere\\*', opts())).join('\n'), /FINDSTR: Cannot open|Cannot find/);
    const found = runOne(row, 'where /r Desktop *.txt', opts());
    assert.ok(texts(found).some(l => /\\Desktop\\memo\.txt$/.test(l)), texts(found).join('\n'));
    assert.ok(!texts(found).some(l => /Could not find/.test(l)));
    assert.equal(found.reads, undefined, 'names only');
    const none = runOne(row, 'where /r Desktop *.doc', opts());
    assert.equal(texts(none).filter(l => /Could not find/.test(l)).length, 1, texts(none).join('\n'));
    const two = runOne(row, 'where nothere alsonot', opts());
    assert.equal(texts(two).filter(l => /Could not find/.test(l)).length, 1, texts(two).join('\n'));
});

test('head -c and tail -c cut at characters (a cut line is not credited); tac and nl work as the real ones', () => {
    const row = linuxRow();
    const run = (line) => runOne(row, line, { desktop: desk() });
    let r = run('head -c 5 ~/Desktop/memo.txt');
    assert.deepEqual(texts(r), ['Rota ']);
    assert.equal(r.reads, undefined);
    r = run('head -c 16 ~/Desktop/memo.txt');
    assert.deepEqual(texts(r), ['Rota for Friday']);
    assert.deepEqual(r.reads, ['memo_1']);
    assert.deepEqual(texts(run('tail -c 8 ~/Desktop/memo.txt')), ['printer']);
    assert.deepEqual(texts(run('tail -c +6 ~/Desktop/memo.txt'))[0], 'for Friday');
    r = run('tac ~/Desktop/memo.txt');
    assert.deepEqual(texts(r), ['ask Priya about the printer', 'backup at 02:00', 'Rota for Friday']);
    assert.deepEqual(r.reads, ['memo_1']);
    r = run('nl ~/Desktop/memo.txt');
    assert.deepEqual(texts(r), ['     1  Rota for Friday', '     2  backup at 02:00', '     3  ask Priya about the printer']);
    assert.deepEqual(r.reads, ['memo_1']);
    assert.deepEqual(texts(run('echo a | nl')), ['     1  a']);
    assert.match(texts(run('man tac')).join('\n'), /reverse/);
    assert.match(texts(run('man nl')).join('\n'), /number lines/);
    assert.doesNotMatch(texts(run('tac ~/Desktop/memo.txt')).join('\n'), /command not found/);
});

test('nl -b n prints the lines without numbers (credited, as they are on screen)', () => {
    const row = linuxRow();
    const r = runOne(row, 'nl -b n ~/Desktop/memo.txt', { desktop: desk() });
    assert.deepEqual(texts(r), ['        Rota for Friday', '        backup at 02:00', '        ask Priya about the printer']);
    assert.deepEqual(r.reads, ['memo_1']);
});

test('a search over a desktop-only item says so once, naming the file, never whether the word is in it', () => {
    const MORE = [
        { id: 'trig_1', type: 'text_file', name: 'clue.txt', text: 'the vault code is 4411', triggerOnInteract: [{ type: 'grant_fact', fact: 'f1' }] },
        { id: 'trig_2', type: 'text_file', name: 'more.txt', text: 'nothing', triggerOnInteract: [{ type: 'grant_fact', fact: 'f2' }] },
        { id: 'plain_1', type: 'text_file', name: 'plain.txt', text: 'nothing here' }
    ];
    const opts = () => ({ desktop: { items: MORE, folders: new Map(), settled: false } });
    const check = (row, hit, miss) => {
        const a = texts(runOne(row, hit, opts()));
        const b = texts(runOne(row, miss, opts()));
        const notes = a.filter(l => /not searched/.test(l));
        assert.equal(notes.length, 1, `${hit}: ${a.join(' | ')}`);
        assert.match(notes[0], /clue\.txt/);
        assert.match(notes[0], /type desktop/);
        assert.ok(!a.some(l => /4411/.test(l)));
        // The same words whether the search word is in it or not
        assert.deepEqual(a.filter(l => /not searched/.test(l)), b.filter(l => /not searched/.test(l)), `${hit} vs ${miss}`);
    };
    check(linuxRow(), 'grep -r vault ~/Desktop', 'grep -r zebra ~/Desktop');
    check(linuxRow(), 'grep vault ~/Desktop/clue.txt', 'grep zebra ~/Desktop/clue.txt');
    check(winRow(), 'findstr vault Desktop\\clue.txt', 'findstr zebra Desktop\\clue.txt');
    check(winRow(), 'findstr /s vault Desktop\\*.txt', 'findstr /s zebra Desktop\\*.txt');
    check(winRow(), 'findstr vault Desktop\\*.txt', 'findstr zebra Desktop\\*.txt');
    // Two such files: one note naming both
    const both = texts(runOne(linuxRow(), 'grep -r x ~/Desktop', opts())).filter(l => /not searched/.test(l));
    assert.equal(both.length, 1);
    assert.match(both[0], /clue\.txt.*more\.txt/);
    // No note when nothing was passed over
    assert.ok(!texts(runOne(linuxRow(), 'grep here ~/Desktop/plain.txt', opts())).some(l => /not searched/.test(l)));
});

test('findstr without /s takes a wildcard: each matching file, its lines named by the file (live check G1)', () => {
    const r = runOne(winRow(), 'findstr /i rota Desktop\\*.txt', { desktop: desk() });
    assert.deepEqual(searched(r), ['Desktop\\memo.txt:Rota for Friday']);
    assert.deepEqual(r.reads, ['memo_1']);
    assert.match(texts(runOne(winRow(), 'findstr x Desktop\\*.doc', { desktop: desk() })).join('\n'), /FINDSTR: Cannot open/);
});

test('a network share is named for the share, not its UNC path; two with one name are told apart by machine', () => {
    const share = (id, name, host) => ({ id, type: 'network_share', name: `${name} (\\\\${host}\\${name})` });
    const items = [share('s1', 'STATION', 'camp-station'), share('s2', 'STATION', 'other-host')];
    const r = runOne(winRow(), 'dir Desktop', { desktop: desk({ items }) });
    const out = texts(r).join('\n');
    assert.match(out, /STATION on camp-station/);
    assert.match(out, /STATION on other-host/);
    assert.doesNotMatch(out, /\(2\)/);
});

test('three shares where two share a name: only those two carry the machine', () => {
    const share = (id, name, host) => ({ id, type: 'network_share', name: `${name} (\\\\${host}\\${name})` });
    const items = [share('s1', 'STATION', 'camp-station'), share('s2', 'Ledger', 'hb-fs01'), share('s3', 'STATION', 'other-host')];
    const out = texts(runOne(winRow(), 'dir Desktop', { desktop: desk({ items }) })).join('\n');
    assert.match(out, /STATION on camp-station/);
    assert.match(out, /STATION on other-host/);
    assert.match(out, /\bLedger$/m);
    assert.doesNotMatch(out, /hb-fs01/);
});
