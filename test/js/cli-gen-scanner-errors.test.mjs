// The scanner's error lines (HACK1 slice A): the real tool's wording, then one hint line of ours.
// Run with: node test/js/cli-gen-scanner-errors.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, '../../public/break_escape/js/minigames/network-view/cli-gen/scanner-errors.js');
const E = await import(pathToFileURL(file));

const flat = (lines) => lines.map(l => l.map(s => s.text).join(''));
const NO_TARGET = [
    'WARNING: No targets were specified, so 0 hosts scanned.',
    'Nmap done: 0 IP addresses (0 hosts up) scanned'
];
const BANNER = 'Starting Nmap 7.95 ( https://nmap.org )';
const SEE_HELP = 'See the output of nmap -h for a summary of options.';

test('each case prints its lines and ends on a note of our own', () => {
    const cases = [
        [E.unknownFlag('--frob'), ["nmap: unrecognized option '--frob'", SEE_HELP]],
        [E.noTarget(), [BANNER, ...NO_TARGET]],
        [E.unknownName('nas', ['files01']), [BANNER, 'Failed to resolve "nas".', ...NO_TARGET]],
        [E.missingArgument('-p'), ["nmap: option requires an argument -- 'p'", SEE_HELP]],
        [E.badPortList('abc'), [BANNER, "Found no matches for the service mask 'abc' and your specified protocols", 'QUITTING!']]
    ];
    for (const [lines, expected] of cases) {
        assert.deepEqual(flat(lines).slice(0, -1), expected);
        const last = lines.at(-1);
        assert.equal(last[0].cls, 'note');
        assert.match(last[0].text, /^[A-Z]/);
        assert.ok(!last[0].text.startsWith('Hint:'), last[0].text);
    }
});

test('a bad port list is worded as the real tool words it, item by item', () => {
    const illegal = /^Error #487: Your port specifications are illegal\./;
    const mask = (w) => `Found no matches for the service mask '${w}' and your specified protocols`;
    const range = 'Ports specified must be between 0 and 65535 inclusive';
    const cases = {
        '80,x': mask('x'), 'x,80': mask('x'), 'nosuch,80': mask('nosuch'), '10-5': 'Your port range 10-5 is backwards. Did you mean 5-10?',
        99999: range, '1-70000': range, Http: illegal, '80,Http': illegal, '80;90': illegal, '80,,90': illegal, ',80': illegal,
        '1-2-3': illegal, '': illegal
    };
    for (const [value, expected] of Object.entries(cases)) {
        const out = flat(E.badPortList(value));
        assert.deepEqual([out[0], out[2]], [BANNER, 'QUITTING!'], value);
        if (expected instanceof RegExp) assert.match(out[1], expected, value);
        else assert.equal(out[1], expected, value);
        assert.match(out.at(-1), /^(This terminal takes|Give ports as) /);
    }
});

test('a list the real tool would take is not called wrong: only our own line', () => {
    for (const value of ['http', 'http,ftp', '1-', '-5', '-', '80,', 'T:80', 'h*']) {
        assert.deepEqual(flat(E.badPortList(value)), ['This terminal takes port numbers, such as -p 80 or -p 80,443.'], value);
    }
});

test('a missing value: a single letter and a long option are worded differently, each with its own hint', () => {
    const first = (flag) => flat(E.missingArgument(flag));
    assert.equal(first('p')[0], "nmap: option requires an argument -- 'p'");
    assert.equal(first('-e')[0], "nmap: option requires an argument -- 'e'");
    for (const flag of ['--script', '-oN', '--top-ports']) {
        assert.equal(first(flag)[0], `nmap: option '${flag}' requires an argument`);
        assert.ok(first(flag).at(-1).includes(`such as ${flag} `), flag);
    }
    assert.equal(first('--odd').at(-1), 'Put a value after that option.');
});

test('the no-target lines give the time only when given', () => {
    assert.ok(flat(E.noTarget({ seconds: 0.1 })).includes('Nmap done: 0 IP addresses (0 hosts up) scanned in 0.10 seconds'));
});

test('a host that is down: the shape (wording in CONFIRM.md)', () => {
    const down = flat(E.hostDown());
    assert.equal(down.length, 4);
    assert.equal(down[0], BANNER);
    assert.match(down[1], /^Note: Host seems down\./);
    assert.match(down[2], /^Nmap done: 1 IP address \(0 hosts up\) scanned$/);
    assert.equal(down[3], 'Find out why it is switched off, then scan it again.');
});

test('the start time prints on the banner when given', () => {
    assert.equal(flat(E.noTarget({ when: '2026-12-31 22:02 GMT' }))[0], `${BANNER} at 2026-12-31 22:02 GMT`);
});

test('the name hint lists the machines, wrapped to 78, or says none are listed', () => {
    assert.equal(flat(E.unknownName('nas', ['files01', 'print01'])).at(-1), 'Machines listed here: files01, print01');
    const names = Array.from({ length: 30 }, (_, i) => `machine${i}`);
    const hints = E.unknownName('nas', names).filter(l => l[0].cls === 'note');
    assert.ok(hints.length > 1);
    for (const l of flat(hints)) assert.ok(l.length <= 78, l);
    for (const n of names) assert.ok(flat(hints).join(' ').split(/[\s,]+/).includes(n), n);
    for (const none of [[], undefined, null]) assert.match(flat(E.unknownName('nas', none)).at(-1), /No machines are listed/);
});

test('the time taken on a down host prints only when given', () => {
    assert.equal(flat(E.hostDown({ seconds: 1.5 }))[2], 'Nmap done: 1 IP address (0 hosts up) scanned in 1.50 seconds');
    for (const env of [undefined, {}, { seconds: -1 }, { seconds: NaN }]) assert.ok(flat(E.hostDown(env))[2].endsWith(' scanned'));
});

test('hostile words stay text, in the one shape', () => {
    const nasty = '<b>x</b>\u001b[2J\n' + 'y'.repeat(300);
    for (const lines of [E.unknownFlag(nasty), E.unknownName(nasty, [nasty, 'ok01']), E.missingArgument(nasty), E.unknownFlag(undefined)]) {
        for (const l of lines) {
            assert.ok(Array.isArray(l));
            for (const s of l) {
                assert.equal(typeof s.text, 'string');
                assert.ok(s.cls === undefined || ['head', 'bad', 'note'].includes(s.cls));
            }
        }
    }
    assert.equal(flat(E.unknownFlag(nasty))[0], `nmap: unrecognized option '${nasty}'`);
});

test('the module is pure and imports nothing', () => {
    const src = readFileSync(file, 'utf8');
    assert.doesNotMatch(src, /^import/m);
    for (const bad of ['innerHTML', 'document', 'window', 'localStorage', 'Date', 'Math.random', 'eval', 'setTimeout']) assert.ok(!src.includes(bad), bad);
    assert.ok(Object.isFrozen(E.TEMPLATES));
});

test('an address where nothing answers: nmap\'s own host-down report, no line of ours, and -Pn drops the note', () => {
    const lines = E.noHostUp({ seconds: 3.04 });
    assert.deepEqual(flat(lines).slice(1), [
        'Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn',
        'Nmap done: 1 IP address (0 hosts up) scanned in 3.04 seconds'
    ]);
    assert.ok(flat(lines)[0].startsWith('Starting Nmap'));
    assert.ok(!lines.some(l => l.some(s => s.cls === 'note')), 'no note of ours');
    assert.deepEqual(flat(E.noHostUp({ seconds: 3.04 }, true)).slice(1), ['Nmap done: 1 IP address (0 hosts up) scanned in 3.04 seconds']);
});
