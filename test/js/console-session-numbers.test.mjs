// Session numbers (terminal-grammar.js numberedSessions, kept per game in terminal-addresses.js): one number per
// session for the whole game, read the same by sessions, sessions -i, set SESSION, desktop, completion and the shell
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const NV = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js/minigames/network-view');
const load = (f) => import(pathToFileURL(join(NV, f)));
const C = await load('view-controls.js');
const G = await load('terminal-grammar.js');
const F = await load('cli-gen/framework-console.js');
const SH = await load('cli-gen/session-shell.js');
const TA = await load('terminal-addresses.js');

const MSF = { prompt: 'msf' };

/** A page with a game id and a working localStorage (a Map), put back after the test. */
function inGame(t, gameId = 'g_sessions', stored = new Map()) {
    const saved = globalThis.window;
    globalThis.window = {
        breakEscapeConfig: { gameId },
        localStorage: { getItem: (k) => (stored.has(k) ? stored.get(k) : null), setItem: (k, v) => stored.set(k, String(v)), removeItem: (k) => stored.delete(k) }
    };
    TA._resetAddressMemory();
    t.after(() => { globalThis.window = saved; TA._resetAddressMemory(); });
    return stored;
}

const pc = (id, n, session = { username: `u${id}` }) => ({ id, kind: 'pc', name: id, scanned: true, address: `10.0.0.${n}`, services: [], ...(session ? { session } : {}) });
const view = (rows) => ({ id: 'j', via: 'jack', network: { id: 'n' }, hosts: rows, networks: [] });
const numbers = (v) => Object.fromEntries(G.numberedSessions(v).map(e => [e.row.id, e.number]));
const parse = (line, v, mode = MSF) => G.parse(line, C.offers(v, {}), v, mode);

test('outside a game the numbers are the places in the list', () => {
    TA._resetAddressMemory();
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 1, B: 2 });
    assert.deepEqual(numbers(view([pc('B', 2)])), { B: 1 });
});

test('a number stays with its session when an earlier one goes, and is never given again', (t) => {
    inGame(t);
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 1, B: 2 });
    // A goes for good: B keeps 2
    const onlyB = view([pc('A', 1, null), pc('B', 2)]);
    assert.deepEqual(numbers(onlyB), { B: 2 });
    // A new session on A (the same machine) takes 3, as msfconsole does
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { B: 2, A: 3 });
    // Every user of the number reads the same one
    const v = view([pc('A', 1), pc('B', 2)]);
    assert.equal(G.sessionNumberOf(v, 'A'), 3);
    assert.equal(SH.sessionNumber(v.hosts[0], v), 3);
    const table = F.sessions(v).map(l => l.map(s => s.text).join('')).join('\n');
    assert.match(table, /^\s*2\s+shell windows\s+uB @ b\.lan\s+10\.0\.0\.2$/m);
    assert.match(table, /^\s*3\s+shell windows\s+uA @ a\.lan\s+10\.0\.0\.1$/m);
    assert.doesNotMatch(table, /^\s*1\s/m);
    assert.match(table, /^Active sessions\n=+$/m);
    const r = parse('sessions -i 3', v);
    assert.equal(r.kind, 'local', JSON.stringify(r));
    assert.equal(r.args.rowId, 'A');
    assert.match(JSON.stringify(parse('sessions -i 1', v)), /No session 1\./);
    assert.match(JSON.stringify(parse('desktop 1', v)), /No session 1\./);
    assert.equal(parse('desktop 2', v).offer.ids.hostId, 'B');
});

test('a new session is numbered before the view lists it, and keeps that number after', (t) => {
    inGame(t);
    const before = view([pc('A', 1), pc('B', 2, null)]);
    assert.equal(G.sessionNumberOf(before, 'A'), 1);
    assert.equal(G.sessionNumberOf(before, 'B'), 2);
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 1, B: 2 });
});

test('a session kept through an outage keeps its number', (t) => {
    inGame(t);
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 1, B: 2 });
    const down = { ...pc('A', 1, null), responding: false, heldAs: 'Sam' };
    const v = view([down, pc('B', 2)]);
    const listed = G.numberedSessions(v);
    assert.deepEqual(listed.map(e => [e.row.id, e.number, e.kept]), [['A', 1, true], ['B', 2, false]]);
    // sessions lists it under its number, with our note (note class) saying it is kept, not lost
    const lines = F.sessions(v);
    const flat = lines.map(l => l.map(s => s.text).join('')).join('\n');
    assert.match(flat, /^\s*1\s+shell windows\s+Sam @ a\.lan\s+10\.0\.0\.1$/m);
    const kept = lines.find(l => l.some(s => /Session 1 on 10\.0\.0\.1 is not responding/.test(s.text)));
    assert.ok(kept && kept.every(s => s.cls === 'note'), flat);
    assert.doesNotMatch(flat, /No active sessions|locked|tries|lost/i);
    // It cannot be opened while kept, and its number is not offered
    assert.match(JSON.stringify(parse('sessions -i 1', v)), /No session 1\./);
    assert.match(JSON.stringify(parse('set SESSION 1', v, { prompt: 'msf' })), /No session 1\.|module/);
    // Back up: the same number
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 1, B: 2 });
});

test('damaged storage starts the count again and never stops the console', (t) => {
    for (const bad of ['{', '[]', JSON.stringify({ sessions: 'x' }), JSON.stringify({ sessions: { numbers: { A: -1, B: 'x', __proto__: 7 }, next: 'y' } })]) {
        inGame(t, 'g_bad', new Map([['breakEscape.consoleAddresses.g_bad', bad]]));
        assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 1, B: 2 }, bad);
    }
    // A saved record is read back after a reload
    const stored = inGame(t, 'g_keep');
    numbers(view([pc('A', 1), pc('B', 2)]));
    // A shown with no session: gone for good
    numbers(view([pc('A', 1, null), pc('B', 2)]));
    TA._resetAddressMemory();
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { B: 2, A: 3 });
    assert.ok(stored.get('breakEscape.consoleAddresses.g_keep').includes('"sessions"'));
});

test('building the address book keeps the session numbers', (t) => {
    inGame(t);
    numbers(view([pc('A', 1), pc('B', 2)]));
    // A shown with no session: gone for good
    numbers(view([pc('A', 1, null), pc('B', 2)]));
    TA.addressBook(view([pc('B', 2), pc('C', 3, null)]));
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { B: 2, A: 3 });
});

test('a view that does not contain a session leaves its number alone (two footholds in one game)', (t) => {
    inGame(t);
    const footA = { ...view([pc('a1', 1)]), id: 'fA' };
    const footB = { ...view([pc('b1', 5)]), id: 'fB' };
    assert.deepEqual(numbers(footA), { a1: 1 });
    assert.deepEqual(numbers(footB), { b1: 2 });
    assert.deepEqual(numbers(footA), { a1: 1 });
    assert.deepEqual(numbers(footB), { b1: 2 });
});

test('a probe writes nothing and burns nothing; the opened line, completion and listing agree', (t) => {
    const stored = inGame(t);
    const before = view([pc('a1', 1), pc('a2', 2, null), pc('a3', 3, null)]);
    assert.deepEqual(numbers(before), { a1: 1 });
    const text = stored.get('breakEscape.consoleAddresses.g_sessions');
    // Two sessions open one after the other before the refetch lands
    assert.equal(G.sessionNumberOf(before, 'a2'), 2);
    assert.equal(G.sessionNumberOf(before, 'a2'), 2, 'asking again is the same number');
    assert.equal(G.sessionNumberOf(before, 'a3'), 3);
    assert.equal(stored.get('breakEscape.consoleAddresses.g_sessions'), text, 'a probe writes nothing');
    // A redraw (completion, suggestions) before the refetch changes nothing
    assert.deepEqual(numbers(before), { a1: 1 });
    assert.deepEqual(G.complete('desktop ', C.offers(before, {}), before, MSF).matches, ['1']);
    // The refetch lists both, under the numbers the opened lines gave
    const after = view([pc('a1', 1), pc('a2', 2), pc('a3', 3)]);
    assert.deepEqual(numbers(after), { a1: 1, a2: 2, a3: 3 });
    const r = parse('sessions -i 3', after);
    assert.equal(r.name, 'msf.interact', JSON.stringify(r));
    assert.equal(r.args.rowId, 'a3');
    // Numbers are never given again: a2 goes, a new session on it is 4
    assert.deepEqual(numbers(view([pc('a1', 1), pc('a2', 2, null), pc('a3', 3)])), { a1: 1, a3: 3 });
    assert.deepEqual(numbers(after), { a1: 1, a3: 3, a2: 4 });
    // A reload forgets nothing that was listed
    TA._resetAddressMemory();
    assert.deepEqual(numbers(after), { a1: 1, a3: 3, a2: 4 });
});

test('two ids saved on one number: the later one gets a fresh number', (t) => {
    inGame(t, 'g_dup', new Map([['breakEscape.consoleAddresses.g_dup', JSON.stringify({ sessions: { numbers: { A: 2, B: 2 }, next: 3 } })]]));
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 2, B: 3 });
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2), pc('C', 3)])), { A: 2, B: 3, C: 4 });
});

test('a second tab of the game: storage is read again and joined, next the larger', (t) => {
    const stored = inGame(t, 'g_tabs');
    const key = 'breakEscape.consoleAddresses.g_tabs';
    assert.deepEqual(numbers(view([pc('A', 1)])), { A: 1 });
    // The other tab opened sessions on B and C (its own foothold) and wrote its record
    const other = JSON.parse(stored.get(key));
    other.sessions = { numbers: { A: 1, B: 2, C: 3 }, next: 4 };
    other.advisory = { day: other.advisory?.day ?? null, numbers: { ...(other.advisory?.numbers ?? {}), fX: '12345' } };
    stored.set(key, JSON.stringify(other));
    // This tab lists A and a new D: D takes 4, and the other tab's B and C are still there
    assert.deepEqual(numbers(view([pc('A', 1), pc('D', 4)])), { A: 1, D: 4 });
    const after = JSON.parse(stored.get(key));
    assert.deepEqual(after.sessions.numbers, { A: 1, B: 2, C: 3, D: 4 });
    assert.equal(after.sessions.next, 5);
    assert.equal(after.advisory.numbers.fX, '12345');
});

test('two tabs give out the same number: this tab keeps the one it announced, the other tab\'s session moves', (t) => {
    const stored = inGame(t, 'g_clash');
    const key = 'breakEscape.consoleAddresses.g_clash';
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 1, B: 2 });
    // The other tab, which had not seen B, gave 2 to its own C
    const other = JSON.parse(stored.get(key));
    other.sessions = { numbers: { A: 1, C: 2 }, next: 3 };
    stored.set(key, JSON.stringify(other));
    assert.deepEqual(numbers(view([pc('A', 1), pc('B', 2)])), { A: 1, B: 2 });
    const after = JSON.parse(stored.get(key));
    assert.equal(after.sessions.numbers.B, 2);
    assert.equal(after.sessions.numbers.C, 3);
});

test('sessions takes the real tool\'s other forms: a bare number, --interact, -l and --list', (t) => {
    inGame(t);
    const v = view([pc('A', 1), pc('B', 2)]);
    const nB = G.sessionNumberOf(v, 'B');
    for (const line of [`sessions ${nB}`, `sessions -i ${nB}`, `sessions --interact ${nB}`]) {
        const r = parse(line, v);
        assert.equal(r.name, 'msf.interact', line);
        assert.equal(r.args.rowId, 'B', line);
        assert.equal(r.args.number, nB, line);
    }
    for (const line of ['sessions', 'sessions -l', 'sessions --list']) assert.equal(parse(line, v).name, 'msf.sessions', line);
    assert.match(JSON.stringify(parse('sessions 99', v)), /No session 99\./);
    assert.match(JSON.stringify(parse('sessions --interact 99', v)), /No session 99\./);
    assert.match(JSON.stringify(parse(`sessions ${nB} extra`, v)), /extra/);
    assert.notEqual(parse(`sessions ${nB} extra`, v).name, 'msf.interact');
    assert.match(JSON.stringify(parse('sessions -x', v)), /Type sessions or sessions -i <n>\./);
});

test('hosts and services keep rows shown earlier in this game, listing only, with one note; another game starts empty', (t) => {
    inGame(t);
    const G1 = { game: 'g_listed' };
    F.forgetListed();
    t.after(() => F.forgetListed());
    const svc = (id, n) => ({ ...pc(id, n, null), services: [{ name: 'http', port: 80, product: `Prod${id}`, version: '1.0' }] });
    const txt = (ls) => ls.map(l => l.map(s => s.text).join('')).join('\n');
    const both = view([svc('A', 1), svc('B', 2)]);
    const first = txt(F.hosts(both, G1));
    assert.match(first, /10\.0\.0\.2/);
    assert.doesNotMatch(first, /earlier scan/);
    const onlyA = view([svc('A', 1)]);
    const later = txt(F.hosts(onlyA, G1));
    const rowB = (s) => s.split('\n').find(l => /10\.0\.0\.2/.test(l));
    assert.equal(rowB(later), rowB(first), 'same columns as when last seen');
    assert.equal((later.match(/from an earlier scan/g) || []).length, 1);
    assert.match(txt(F.services(onlyA, G1)), /ProdB/);
    assert.match(txt(F.services(onlyA, G1)), /from an earlier scan/);
    // listing only: not a target
    assert.notEqual(G.parse('nmap 10.0.0.2', C.offers(onlyA, {}), onlyA, { prompt: 'shell' }).kind, 'offer');
    assert.equal(F.rhostsPick(onlyA, 'hosts', { search: '10.0.0.2' }).address, null);
    // another game starts empty
    assert.doesNotMatch(txt(F.hosts(onlyA, { game: 'another-game' })), /10\.0\.0\.2|earlier scan/);
    assert.doesNotMatch(txt(F.hosts(onlyA)), /10\.0\.0\.2|earlier scan/, 'no game id, nothing kept');
});

test('five sessions opened one by one keep their numbers after a reload that lists them in another order', (t) => {
    inGame(t, 'g_reload');
    const order = ['till', 'nas', 'door', 'web', 'office'];
    for (let n = 1; n <= 5; n++) numbers(view(order.map((id, i) => pc(id, i + 1, i < n ? undefined : null))));
    TA._resetAddressMemory();
    // Before the port is reopened the page shows no machines at all
    numbers(view([]));
    const after = numbers(view(['door', 'nas', 'office', 'till', 'web'].map((id) => pc(id, order.indexOf(id) + 1))));
    assert.deepEqual(after, { till: 1, nas: 2, door: 3, web: 4, office: 5 });
});
