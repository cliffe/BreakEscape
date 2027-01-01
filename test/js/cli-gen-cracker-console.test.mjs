// The console cracker (HACK2 H4 part 1): john and the loot files at the drop box prompt.
// Run with: node test/js/cli-gen-cracker-console.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const FILE = join(here, '../../public/break_escape/js/minigames/network-view/cli-gen/cracker-console.js');
const C = await import(pathToFileURL(FILE));
const CM = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/ops-cracker/ops-cracker-model.js')));

const PLANTED = 'Hunter2-PLANTED-pw';
const T0 = Date.UTC(2027, 0, 2, 10, 19, 0);
const FAST = { id: 'h1', kind: 'hash', token: 'N4L9-E9K3-8PBA', salted: false, status: 'ready', account: { username: 'rmorgan', displayName: 'R Morgan' } };
const SALTED = { id: 'h2', kind: 'hash', token: 'Q7PX-2KDM-44AA', salted: true, status: 'ready', account: { username: 'dchen' } };
const FACTS = ['f_dog', 'f_year', 'f_team', 'f_street', 'f_mum'];
const INTEL = { f_dog: { label: 'Biscuit' }, f_year: { label: '1998' }, f_team: { label: 'Rovers' }, f_street: { label: 'Elm' }, f_mum: { label: 'Joan' } };

const mk = (over = {}) => C.createState({ rows: [FAST, SALTED], crackFacts: FACTS, intelFacts: INTEL, ...over }, T0);
const words = (line) => line.trim().split(/\s+/);
const run = (s, line, t = T0) => C.command(s, words(line), t);
const text = (lines) => lines.map(l => l.map(x => x.text).join('')).join('\n');
const notes = (lines) => lines.filter(l => l.some(x => x.cls === 'note')).map(l => l.map(x => x.text).join(''));

test('templates: frozen, at most 78 characters, no banned words, no em dash', () => {
    assert.ok(Object.isFrozen(C.TEXT) && Object.isFrozen(C.TEMPLATES));
    for (const t of C.TEMPLATES) {
        // N_LONG is one sentence over the width: the log wraps it
        assert.ok(t.length <= (t === C.TEXT.N_LONG ? 85 : 78), `${t.length}: ${t}`);
        assert.ok(!/simulat|weakness|\u2014/i.test(t), t);
    }
});

test('ls ~/loot lists one .hash per held hash, intel.txt and saved lists', () => {
    let s = mk();
    assert.equal(text(run(s, 'ls ~/loot').lines), 'dchen.hash  intel.txt  rmorgan.hash');
    s = run(s, 'head -n 2 intel.txt > short.txt').state;
    assert.equal(text(run(s, 'ls -1 ~/loot').lines), 'dchen.hash\nintel.txt\nrmorgan.hash\nshort.txt');
    assert.equal(C.handles(['ls', '~/loot']), true);
    assert.equal(C.handles(['ls']), false, 'bare ls stays the grammar\'s');
});

test('two hashes for one username get distinct names that do not move when the row order changes', () => {
    const a = { ...FAST, id: 'h9' };
    const s1 = C.createState({ rows: [FAST, a], crackFacts: FACTS, intelFacts: INTEL });
    const s2 = C.createState({ rows: [a, FAST], crackFacts: FACTS, intelFacts: INTEL });
    assert.deepEqual(C.hashFiles(s1).map(f => [f.name, f.row.id]), [['rmorgan.hash', 'h1'], ['rmorgan-2.hash', 'h9']]);
    assert.deepEqual(C.hashFiles(s2).map(f => [f.name, f.row.id]), C.hashFiles(s1).map(f => [f.name, f.row.id]));
});

test('intel.txt is the cracker window\'s chips, in order, one per line', () => {
    const s = mk();
    const want = CM.chipsFor(FACTS, INTEL).map(c => c.label).join('\n');
    assert.equal(text(run(s, 'cat ~/loot/intel.txt').lines), want);
    assert.equal(text(run(s, 'head -2 intel.txt').lines), 'Biscuit\n1998');
    assert.equal(text(run(s, 'head -n -3 intel.txt').lines), 'Biscuit\n1998');
    assert.equal(text(run(s, 'tail -n 1 intel.txt').lines), 'Joan');
    assert.equal(text(run(s, 'tail -n +4 intel.txt').lines), 'Elm\nJoan');
    assert.equal(text(run(s, 'grep -i ROV intel.txt').lines), 'Rovers');
    assert.equal(text(run(s, 'grep -v -e o -e 9 intel.txt').lines), 'Biscuit\nElm');
    assert.equal(text(run(s, 'cat rmorgan.hash').lines), 'rmorgan:N4L9-E9K3-8PBA');
    assert.equal(text(run(s, 'grep -e Elm intel.txt short.txt').lines), "intel.txt:Elm\ngrep: short.txt: No such file or directory\nType ls ~/loot to see the files you can use.");
});

test('shell errors: the real shapes, then one note', () => {
    const s = mk();
    assert.equal(text(run(s, 'cat nope.txt').lines), 'cat: nope.txt: No such file or directory\nType ls ~/loot to see the files you can use.');
    assert.match(text(run(s, 'head nope.txt').lines), /^head: cannot open 'nope.txt' for reading: No such file or directory/);
    assert.match(text(run(s, 'head -n x intel.txt').lines), /^head: invalid number of lines: 'x'/);
    const g = run(s, 'grep -z a intel.txt').lines;
    assert.equal(text(g).split('\n')[0], "grep: invalid option -- 'z'");
    assert.equal(notes(g).length, 1);
    assert.match(text(run(s, 'ls /etc').lines), /^ls: cannot access '\/etc': No such file or directory/);
    assert.deepEqual(notes(run(s, 'grep a').lines), ['Name a file to read, as in: grep intel.txt']);
    assert.deepEqual(notes(run(s, 'cat intel.txt | grep a').lines), ['Pipes do not work here. Save a list with > and read that.']);
    assert.match(text(run(s, 'cat ~/loot').lines), /Is a directory/);
});

test('> and >> save a list of fact ids; hash files and intel.txt are kept', () => {
    let s = mk();
    let r = run(s, 'grep -e Elm -e Joan intel.txt > pick.txt');
    assert.deepEqual(r.state.lists['pick.txt'], ['f_street', 'f_mum']);
    assert.deepEqual(notes(r.lines), ['Saved as pick.txt: 2 lines.']);
    r = run(r.state, 'head -n 1 intel.txt >> ~/loot/pick.txt');
    assert.deepEqual(r.state.lists['pick.txt'], ['f_street', 'f_mum', 'f_dog']);
    r = run(r.state, 'tail -1 intel.txt >pick.txt');
    assert.deepEqual(r.state.lists['pick.txt'], ['f_mum']);
    s = r.state;
    assert.deepEqual(notes(run(s, 'head -1 intel.txt > intel.txt').lines), ['intel.txt is kept as it is. Save the list under another name.']);
    assert.deepEqual(notes(run(s, 'head -1 intel.txt > rmorgan.hash').lines), ['rmorgan.hash is kept as it is. Save the list under another name.']);
    assert.deepEqual(notes(run(s, 'cat rmorgan.hash > x.txt').lines), ['Only lines from intel.txt or your saved lists can be saved here.']);
    assert.deepEqual(notes(run(s, 'head -1 intel.txt > /tmp/x').lines), ['Save lists in ~/loot with a plain name, such as short.txt.']);
    assert.deepEqual(notes(run(s, 'head -1 intel.txt > -x.txt').lines), ['Save lists in ~/loot with a plain name, such as short.txt.']);
    // a list read back is the labels of its ids
    assert.equal(text(run(s, 'cat pick.txt').lines), 'Joan');
});

test('grep patterns are plain text: hostile patterns never become a pattern', () => {
    const s = mk({ intelFacts: { ...INTEL, f_dog: { label: 'a.*(b' } } });
    assert.equal(text(run(s, 'grep .* intel.txt').lines.slice(0, -1)), 'a.*(b');
    assert.equal(notes(run(s, 'grep .* intel.txt').lines).at(-1), C.TEXT.N_GREP_PLAIN);
    assert.equal(text(run(s, 'grep ( intel.txt').lines.slice(0, -1)), 'a.*(b');
    assert.equal(text(run(s, 'grep [ intel.txt').lines.slice(0, -1)), '');
    const src = readFileSync(FILE, 'utf8');
    assert.ok(!/new RegExp|RegExp\(/.test(src), 'no RegExp is built from typed words');
});

test('john <hash> uses the tool\'s own list and sends no facts', () => {
    const r = run(mk(), 'john rmorgan.hash');
    assert.deepEqual(r.post, { hashId: 'h1', seq: 1, body: { hash_id: 'h1', facts: [] } });
    assert.equal(text(r.lines), [C.TEXT.ENCODING, C.TEXT.LOADED_FAST, C.TEXT.PRESS, C.TEXT.BUILTIN].join('\n'));
});

test('john --wordlist sends exactly { hash_id, facts } with the ids behind the list', () => {
    let s = run(mk(), 'grep -e Elm -e Biscuit intel.txt > two.txt').state;
    for (const line of ['john --wordlist=two.txt rmorgan.hash', 'john --wordlist two.txt rmorgan.hash', 'john -w=two.txt rmorgan.hash',
        'john -w:~/loot/two.txt ~/loot/rmorgan.hash', 'john --wordlist=./two.txt rmorgan.hash']) {
        const r = run(s, line);
        assert.deepEqual(Object.keys(r.post.body), ['hash_id', 'facts'], line);
        assert.deepEqual(r.post.body, { hash_id: 'h1', facts: ['f_dog', 'f_street'] }, line);
        assert.ok(!JSON.stringify(r.post.body).includes('Biscuit'), 'labels are never sent');
    }
    // --wordlist with no value and one file after it is the built-in list (jumbo's optional parameter)
    assert.deepEqual(run(s, 'john --wordlist rmorgan.hash').post.body.facts, []);
});

test('a list over four lines sends nothing and says to cut it', () => {
    const r = run(mk(), 'john --wordlist=intel.txt rmorgan.hash');
    assert.equal(r.post, null);
    assert.deepEqual(notes(r.lines), ['intel.txt has 5 lines. Cut it to four with grep or head.', 'Nothing was sent.']);
    const four = run(mk(), 'head -n 4 intel.txt > four.txt').state;
    assert.equal(run(four, 'john --wordlist=four.txt rmorgan.hash').post.body.facts.length, 4);
});

test('a list whose ids are no longer earned sends only earned ids', () => {
    let s = run(mk(), 'head -n 2 intel.txt > two.txt').state;
    s = C.adopt(s, { crackFacts: ['f_year', 'f_team'] });
    assert.deepEqual(run(s, 'john -w=two.txt rmorgan.hash').post.body.facts, ['f_year']);
});

test('john errors: no arguments, unknown option, missing files, empty list, wrong kinds', () => {
    let s = mk();
    const none = run(s, 'john').lines;
    assert.equal(text(none).split('\n')[3], 'Usage: john [OPTIONS] [PASSWORD-FILES]');
    assert.deepEqual(notes(none), ['Give john a hash file, as in: john --wordlist=intel.txt rmorgan.hash']);
    assert.equal(text(run(s, 'john --fork=4 rmorgan.hash').lines).split('\n')[0], 'Unknown option: "--fork=4"');
    assert.equal(text(run(s, 'john nope.hash').lines).split('\n')[0], 'stat: nope.hash: No such file or directory');
    assert.match(text(run(s, 'john -w=nope.txt rmorgan.hash').lines), /fopen: nope.txt: No such file or directory/);
    s = run(s, 'grep zzz intel.txt > empty.txt').state;
    const e = run(s, 'john -w=empty.txt rmorgan.hash');
    assert.equal(e.post, null);
    assert.match(text(e.lines), /Error, wordlist file is empty/);
    assert.deepEqual(notes(e.lines), [C.TEXT.N_EMPTY]);
    assert.deepEqual(notes(run(s, 'john intel.txt').lines), [C.TEXT.N_NOT_HASH]);
    assert.deepEqual(notes(run(s, 'john -w=rmorgan.hash dchen.hash').lines), [C.TEXT.N_WORDLIST_KIND]);
    assert.deepEqual(notes(run(s, 'john rmorgan.hash dchen.hash').lines), [C.TEXT.N_ONE_HASH]);
    assert.deepEqual(notes(run(s, 'john --format=sha512crypt rmorgan.hash').lines), ['This hash is NT. Leave out --format, or use --format=NT.']);
    assert.ok(run(s, 'john --format=NT rmorgan.hash').post);
    assert.deepEqual(notes(run(s, 'john --restore').lines), [C.TEXT.N_NO_RESTORE]);
    for (const line of ['john', 'john --x', 'john nope.hash', 'john -w=empty.txt rmorgan.hash']) assert.equal(run(s, line).post, null, line);
});

const ANSWERS = {
    cracked: { success: true, status: 'cracked', why: 'guessable', password: PLANTED, accountId: 'a1', credentialIds: ['c1'] },
    nomatch: { success: true, status: 'nomatch', password: PLANTED },
    needMoreFacts: { success: true, status: 'needMoreFacts', missingCount: 2, password: PLANTED },
    infeasible: { success: true, status: 'infeasible', runs: 2, password: PLANTED }
};

test('each answer: real-shaped lines, then the window\'s words; the password never appears', () => {
    const want = {
        cracked: ['Cracked. It was built from the facts you picked.', 'The password is now in your keyring.'],
        nomatch: ['No match', C.TEXT.N_NEXT_LIST], needMoreFacts: ['2 facts still missing', C.TEXT.N_NEXT_FACTS], infeasible: [CM.STATUS_TEXT.infeasible]
    };
    for (const [status, body] of Object.entries(ANSWERS)) {
        const started = run(run(mk(), 'grep -e Elm intel.txt > l.txt').state, 'john -w=l.txt rmorgan.hash');
        const r = C.answer(started.state, 'h1', started.post.seq, body, T0 + 3000);
        const out = text(r.lines);
        assert.ok(!out.includes(PLANTED) && !JSON.stringify(r.state).includes(PLANTED), status);
        assert.deepEqual(notes(r.lines), want[status], status);
        assert.equal(r.done, true);
        if (status === 'cracked') {
            assert.equal(out.split('\n')[0], '********         (rmorgan)');
            assert.equal(out.split('\n')[1], '1g 0:00:00:03 DONE (2027-01-02 10:19)');
            assert.ok(out.includes(C.TEXT.USE_SHOW));
        } else assert.equal(out.split('\n')[0], '0g 0:00:00:03 DONE (2027-01-02 10:19)');
        assert.ok(out.includes('Session completed.'));
    }
});

test('a wrong list never uses a hash up: the player can run again', () => {
    let s = run(mk(), 'grep Elm intel.txt > l.txt').state;
    let r = run(s, 'john -w=l.txt rmorgan.hash');
    s = C.answer(r.state, 'h1', r.post.seq, ANSWERS.nomatch, T0).state;
    r = run(s, 'john -w=intel.txt rmorgan.hash');
    assert.equal(r.post, null, 'over four, for its own reason');
    r = run(s, 'john -w=l.txt rmorgan.hash');
    assert.ok(r.post && r.post.seq === 2);
    s = C.answer(r.state, 'h1', r.post.seq, ANSWERS.needMoreFacts, T0).state;
    assert.ok(run(s, 'john rmorgan.hash').post);
});

test('refusals: the real shape, then the window\'s words', () => {
    const cases = [
        [{ success: false, reason: 'not_found' }, 'No password hashes loaded (see FAQ)', CM.STATUS_TEXT.not_found],
        [{ success: false, reason: 'no_recipe' }, 'No password hashes loaded (see FAQ)', 'This hash cannot be cracked.'],
        [{ success: false, reason: 'fact_not_held' }, 'Session aborted', 'You have not learned that yet.'],
        [null, 'Session aborted', 'The link did not answer. Try again.']
    ];
    for (const [body, line, words2] of cases) {
        const st = run(mk(), 'john rmorgan.hash');
        const r = C.answer(st.state, 'h1', 1, body, T0);
        assert.deepEqual(text(r.lines).split('\n'), [line, words2]);
        assert.equal(r.state.fg, null);
        assert.ok(run(r.state, 'john rmorgan.hash').post, 'a refusal never closes the hash');
    }
});

test('salted: the server\'s wait drives the status line, one automatic post, then the verdict', () => {
    const s0 = run(run(mk(), 'grep Joan intel.txt > j.txt').state, 'john --wordlist=j.txt dchen.hash');
    assert.ok(text(s0.lines).includes(C.TEXT.LOADED_SALTED) && text(s0.lines).includes(C.TEXT.COST_SALTED));
    assert.deepEqual(s0.post.body, { hash_id: 'h2', facts: ['f_mum'] });
    let r = C.answer(s0.state, 'h2', 1, { success: true, status: 'running', readyInSeconds: 20, password: PLANTED }, T0);
    assert.equal(r.wait, 20);
    assert.deepEqual(notes(r.lines), ['This will take about 20 seconds. You can close this and come back: it keeps running.', C.TEXT.N_LONG_KEYS]);
    assert.equal(text(C.statusLines(r.state, T0 + 7000)), '0g 0:00:00:07 35.00% (ETA: 10:19:20)');
    assert.equal(C.autoPost(r.state, 'h2', T0 + 19000), null, 'not before the wait ends');
    const ap = C.autoPost(r.state, 'h2', T0 + 20000);
    assert.deepEqual(ap.post, { hashId: 'h2', seq: 2, body: { hash_id: 'h2', facts: [] } });
    assert.equal(C.autoPost(ap.state, 'h2', T0 + 21000), null, 'only once');
    r = C.answer(ap.state, 'h2', 2, { ...ANSWERS.cracked, why: 'common' }, T0 + 21000);
    assert.equal(text(r.lines).split('\n')[1], '1g 0:00:00:20 DONE (2027-01-02 10:19)', 'the wait\'s end, not the reply');
    assert.deepEqual(notes(r.lines), [CM.CRACKED_WHY.common, C.TEXT.N_KEYRING]);
    assert.ok(!JSON.stringify(r.state).includes(PLANTED));
    // the time zone is passed in, never read
    const tz = C.createState({ rows: [SALTED], crackFacts: FACTS, intelFacts: INTEL, tzOffsetMin: 60 }, T0);
    const st = run(tz, 'john dchen.hash');
    const rr = C.answer(st.state, 'h2', 1, { success: true, status: 'running', readyInSeconds: 10 }, T0);
    assert.equal(text(C.statusLines(rr.state, T0)), '0g 0:00:00:00 0.00% (ETA: 11:19:10)');
});

test('Ctrl+C: status, Session aborted, a note; --restore picks the wait up without sending facts', () => {
    const st = run(mk(), 'john dchen.hash');
    const r = C.answer(st.state, 'h2', 1, { success: true, status: 'running', readyInSeconds: 30 }, T0);
    const ab = C.abort(r.state, T0 + 6000);
    assert.deepEqual(text(ab.lines).split('\n'), ['0g 0:00:00:06 20.00% (ETA: 10:19:30)', 'Session aborted', C.TEXT.N_ABORT_WAIT]);
    assert.equal(ab.state.fg, null);
    // a running john again, with any list, says it picks up the first run and sends nothing
    const again = run(ab.state, 'john -w=l.txt dchen.hash', T0 + 8000);
    assert.equal(again.post, null);
    const re = run(ab.state, 'john --restore', T0 + 9000);
    assert.equal(re.post, null);
    assert.equal(re.wait, 21);
    assert.deepEqual(notes(re.lines), ['This will take about 21 seconds. You can close this and come back: it keeps running.', C.TEXT.N_LONG_KEYS]);
    // after the wait ends, --restore posts with no facts
    const late = run(ab.state, 'john --restore', T0 + 31000);
    assert.deepEqual(late.post.body, { hash_id: 'h2', facts: [] });
    // an unsalted run stopped mid-post: the answer is still taken, silently
    const f = run(mk(), 'john rmorgan.hash');
    const fa = C.abort(f.state, T0 + 1000);
    assert.deepEqual(notes(fa.lines), [C.TEXT.N_ABORT_FAST]);
    const quiet = C.answer(fa.state, 'h1', 1, ANSWERS.cracked, T0 + 2000);
    assert.deepEqual(text(quiet.lines), 'rmorgan.hash cracked while you were away. The password is in your keyring.');
    assert.ok(!JSON.stringify(quiet).includes(PLANTED));
    assert.equal(CM.statusOf(quiet.state.runs.h1), 'cracked');
    assert.deepEqual(text(run(quiet.state, 'john rmorgan.hash').lines).split('\n').slice(-2), [C.TEXT.NONE_LEFT, C.TEXT.N_IN_KEYRING]);
});

test('--show: cracked as the mask, or not cracked, in john\'s shape', () => {
    const st = run(mk(), 'john rmorgan.hash');
    const done = C.answer(st.state, 'h1', 1, ANSWERS.cracked, T0).state;
    assert.equal(text(run(done, 'john --show rmorgan.hash').lines), `rmorgan:********\n\n1 password hash cracked, 0 left\n${C.TEXT.N_IN_KEYRING}`);
    assert.equal(text(run(mk(), 'john --show rmorgan.hash').lines), `0 password hashes cracked, 1 left\n${C.TEXT.N_NOT_CRACKED}`);
    // a cracked row from the keyring (no answer this page) counts too
    const kr = mk({ rows: [{ ...FAST, status: 'cracked' }] });
    assert.match(text(run(kr, 'john --show rmorgan.hash').lines), /^rmorgan:\*{8}/);
});

test('hostile usernames and facts stay text: no forged file names or extra lines', () => {
    const evil = { ...FAST, id: 'h5', account: { username: '../-rf\n<b>x</b>/etc' }, token: 'A\nB' };
    const intel = { f_dog: { label: 'line1\nline2 <img src=x>' }, f_year: { label: '--wordlist=/etc/passwd' }, f_team: { label: 'Same' }, f_street: { label: 'Same' } };
    const s = C.createState({ rows: [evil], crackFacts: ['f_dog', 'f_year', 'f_team', 'f_street'], intelFacts: intel });
    const [file] = C.hashFiles(s);
    assert.match(file.name, /^[A-Za-z0-9_][A-Za-z0-9._-]*\.hash$/);
    assert.ok(!file.name.includes('/') && !file.name.startsWith('-'));
    const all = [run(s, 'ls ~/loot'), run(s, 'cat intel.txt'), run(s, `cat ${file.name}`), run(s, `john --show ${file.name}`)];
    for (const r of all) for (const l of r.lines) for (const sp of l) assert.ok(!/[\n\r]/.test(sp.text), JSON.stringify(sp.text));
    assert.equal(run(s, 'cat intel.txt').lines.length, 4, 'one line per fact');
    // two facts with one label: grep finds both, and the saved list keeps both ids
    const r = run(s, 'grep Same intel.txt > same.txt');
    assert.deepEqual(r.state.lists['same.txt'], ['f_team', 'f_street']);
    assert.deepEqual(run(r.state, `john -w=same.txt ${file.name}`).post.body, { hash_id: 'h5', facts: ['f_team', 'f_street'] });
    // a fact that looks like an option is a word in a list, never an option
    const opt = run(s, 'grep wordlist intel.txt > o.txt');
    assert.deepEqual(run(opt.state, `john -w=o.txt ${file.name}`).post.body.facts, ['f_year']);
    // a typed name with a line break cannot add a line
    const typed = C.command(s, ['cat', 'a\nb'], T0);
    assert.equal(typed.lines[0].length, 1);
    assert.ok(!/\n/.test(typed.lines[0][0].text));
    const cracked = C.answer(run(s, `john ${file.name}`).state, 'h5', 1, ANSWERS.cracked, T0);
    for (const l of cracked.lines) for (const sp of l) assert.ok(!/\n/.test(sp.text));
});

test('notes use class note; every note line fits 78 characters', () => {
    let s = mk({ rows: [{ ...FAST, account: { username: 'x'.repeat(60) } }] });
    s = run(s, 'head -n 3 intel.txt > ' + 'n'.repeat(39) + '.txt').state;
    const lines = [
        ...run(s, 'john').lines, ...run(s, 'john -w=intel.txt ' + C.hashFiles(s)[0].name).lines,
        ...run(s, 'head -1 intel.txt > intel.txt').lines
    ];
    for (const l of lines) for (const sp of l) if (sp.cls === 'note') assert.ok(sp.text.length <= 78, sp.text);
    const src = readFileSync(FILE, 'utf8');
    assert.ok(!/\.password\b/.test(src), 'the module never reads a password field');
    assert.ok(!/document\.|window\.|localStorage|Date\.now|performance\./.test(src));
});

test('a hash id named like an object prototype key is an ordinary id', () => {
    for (const id of ['__proto__', 'constructor', 'toString']) {
        const row = { ...SALTED, id };
        const s = C.adopt(mk({ rows: [row] }), { rows: [row], crackFacts: FACTS, intelFacts: INTEL }, T0);
        assert.equal(Object.getPrototypeOf(s.runs), Object.prototype, id);
        assert.equal(text(run(s, 'ls ~/loot').lines), 'dchen.hash  intel.txt', id);
        const r = run(s, 'john dchen.hash');
        assert.equal(r.post?.hashId, id);
        assert.equal(Object.getPrototypeOf(r.state.runs), Object.prototype, id);
        const waiting = C.answer(r.state, id, r.post.seq, { success: true, status: 'running', readyInSeconds: 30 }, T0);
        assert.equal(waiting.wait, 30, id);
        assert.equal(C.statusLines(waiting.state, T0).length, 1, id);
        assert.ok(C.abort(waiting.state, T0).lines.length, id);
    }
});

test('after a lost reply, john sends the typed list, not an empty one', () => {
    const first = run(mk({ crackFacts: ['f_dog', 'f_year'] }), 'john dchen.hash');
    let s = C.answer(first.state, 'h2', first.post.seq, { success: true, status: 'running', readyInSeconds: 30 }, T0).state;
    const auto = C.autoPost(s, 'h2', T0 + 30000);
    s = C.answer(auto.state, 'h2', auto.post.seq, null, T0 + 30000).state;
    const again = run(s, 'john -w=intel.txt dchen.hash', T0 + 31000);
    assert.deepEqual(again.post?.body.facts, ['f_dog', 'f_year']);
    assert.ok(!notes(again.lines).includes(C.TEXT.N_ALREADY));
});

test('outcome notes say what to try next; an empty intel.txt has its own advice', () => {
    const none = run(mk({ crackFacts: [] }), 'john -w=intel.txt dchen.hash');
    assert.deepEqual(notes(none.lines), [C.TEXT.N_INTEL_EMPTY]);
    const end = (line, body) => { const r = run(mk({ crackFacts: ['f_dog', 'f_year'] }), line); return notes(C.answer(r.state, 'h1', r.post.seq, body, T0).lines); };
    assert.ok(end('john -w=intel.txt rmorgan.hash', { success: true, status: 'needMoreFacts', missingCount: 2 }).includes(C.TEXT.N_NEXT_FACTS));
    assert.ok(end('john -w=intel.txt rmorgan.hash', { success: true, status: 'nomatch' }).includes(C.TEXT.N_NEXT_LIST));
    assert.ok(!end('john rmorgan.hash', { success: true, status: 'nomatch' }).includes(C.TEXT.N_NEXT_LIST));
});

test('a redirect needs no space before the >', () => {
    const r = run(mk(), 'head -n 2 intel.txt>s.txt');
    assert.deepEqual(r.lines, run(mk(), 'head -n 2 intel.txt > s.txt').lines);
    assert.equal(text(run(r.state, 'cat s.txt').lines), 'Biscuit\n1998');
});

// The DONE line says when the crack finished, not when it was looked at
const doneLine = (lines) => text(lines).split('\n').find(l => l.includes(' DONE ('));
const LATE = T0 + 630000; // ten minutes after a 30s wait ends
const waiting = (s = mk()) => {
    const st = run(s, 'john dchen.hash');
    return C.answer(st.state, 'h2', st.post.seq, { success: true, status: 'running', readyInSeconds: 30 }, T0).state;
};

test('DONE: looked at ten minutes after the wait ended', () => {
    const away = C.abort(waiting(), T0 + 5000).state;
    const ap = C.autoPost(away, 'h2', LATE);
    const got = C.answer(ap.state, 'h2', ap.post.seq, ANSWERS.cracked, LATE);
    assert.equal(doneLine(run(got.state, 'john --restore', LATE + 60000).lines), '1g 0:00:00:30 DONE (2027-01-02 10:19)');
    // still at the prompt when the late answer comes
    const front = C.autoPost(waiting(), 'h2', LATE);
    assert.equal(doneLine(C.answer(front.state, 'h2', front.post.seq, ANSWERS.nomatch, LATE).lines), '0g 0:00:00:30 DONE (2027-01-02 10:19)');
    // john typed again after a lost reply picks the same run up: its start stays
    const lost = C.answer(front.state, 'h2', front.post.seq, null, LATE).state;
    const again = run(lost, 'john dchen.hash', LATE + 1000);
    assert.equal(doneLine(C.answer(again.state, 'h2', again.post.seq, ANSWERS.cracked, LATE + 1000).lines), '1g 0:00:00:30 DONE (2027-01-02 10:19)');
});

test('DONE: answered at once with no wait, and the time stays when shown later', () => {
    const st = run(mk(), 'john rmorgan.hash');
    const away = C.abort(st.state, T0 + 1000).state;
    const got = C.answer(away, 'h1', 1, ANSWERS.nomatch, T0 + 2000);
    assert.equal(got.state.ended.h1, T0 + 2000);
    const shown = run({ ...got.state, restorable: 'h1' }, 'john --restore', LATE);
    assert.equal(doneLine(shown.lines), '0g 0:00:00:02 DONE (2027-01-02 10:19)');
});

test('DONE: finished elsewhere takes the old run\'s deadline', () => {
    const away = C.abort(waiting(), T0 + 5000).state;
    const s = C.adopt(away, { rows: [FAST, { ...SALTED, status: 'cracked' }] }, LATE);
    assert.equal(doneLine(run(s, 'john --restore', LATE + 60000).lines), '1g 0:00:00:30 DONE (2027-01-02 10:19)');
});

test('DONE: a hash done before the console opened has no DONE line, and keeps the others', () => {
    const s = mk({ rows: [{ ...FAST, status: 'cracked' }, { ...SALTED, status: 'infeasible' }] });
    const inf = run(s, 'john dchen.hash', LATE);
    assert.equal(doneLine(inf.lines), undefined);
    assert.ok(text(inf.lines).includes(`${C.TEXT.BUILTIN}\n${C.TEXT.COMPLETED}\n${CM.STATUS_TEXT.infeasible}`));
    const shown = run({ ...s, restorable: 'h1' }, 'john --restore', LATE);
    assert.deepEqual(text(shown.lines).split('\n'), ['********         (rmorgan)', C.TEXT.USE_SHOW, C.TEXT.COMPLETED,
        CM.STATUS_TEXT.cracked, C.TEXT.N_KEYRING]);
    // one this page saw finish keeps its time when started again
    const st = run(mk(), 'john rmorgan.hash');
    const done = C.answer(st.state, 'h1', 1, ANSWERS.infeasible, T0 + 2000).state;
    assert.equal(doneLine(run(done, 'john rmorgan.hash', LATE).lines), '0g 0:00:00:02 DONE (2027-01-02 10:19)');
});

test('DONE: starting a hash again clears the old finish time', () => {
    const st = run(mk(), 'john rmorgan.hash');
    const first = C.answer(st.state, 'h1', 1, ANSWERS.nomatch, T0 + 2000).state;
    const next = run(first, 'john rmorgan.hash', LATE);
    assert.equal(next.state.ended.h1, undefined);
    assert.equal(doneLine(C.answer(next.state, 'h1', next.post.seq, ANSWERS.cracked, LATE + 4000).lines), '1g 0:00:00:04 DONE (2027-01-02 10:29)');
});

test('the wait note: short as before, from 20s it says it keeps running; --restore uses the time left', () => {
    const st = run(mk(), 'john dchen.hash');
    const at = (s) => C.answer(st.state, 'h2', 1, { success: true, status: 'running', readyInSeconds: s }, T0);
    assert.deepEqual(notes(at(19).lines), ['Working on it: about 19s left. Press a key for status, Ctrl+C to stop.']);
    for (const [s, about] of [[20, '20 seconds'], [44, '44 seconds'], [45, 'a minute'], [75, 'a minute'], [76, '76 seconds'],
        [119, '119 seconds'], [120, '2 minutes'], [600, '10 minutes']]) {
        assert.deepEqual(notes(at(s).lines), [`This will take about ${about}. You can close this and come back: it keeps running.`,
            C.TEXT.N_LONG_KEYS], `${s}s`);
    }
    const stopped = C.abort(at(60).state, T0 + 1000).state;
    assert.deepEqual(notes(run(stopped, 'john --restore', T0 + 50000).lines), ['Working on it: about 10s left. Press a key for status, Ctrl+C to stop.']);
});
