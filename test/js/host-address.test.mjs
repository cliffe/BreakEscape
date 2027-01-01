// Steady addresses (HACK1 slice F): written addresses kept, made-up ones ending .100 to .199, inside the
// range and clear of every reserved or used address, unmoved while hosts are discovered (with the
// caller's record), one per network for a host on two, valid DNS names, typed words resolved.
// Run with: node test/js/host-address.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const HA = await import(pathToFileURL(join(NV, 'cli-gen/host-address.js')));
const { hostAddressBook, addressOf, dnsName, resolve, playerAddress, latencyOf, macOf, ipv4, MADE_UP_ENDINGS } = HA;
const key = (netId, rowId) => JSON.stringify([netId, rowId]);
const last = (a) => Number(a.split('.')[3]);

const clone = (v) => JSON.parse(JSON.stringify(v));
const pc = (id, extra = {}) => ({ id, kind: 'pc', name: id, ...extra });
const net = (id, range, hosts, extra = {}) => ({ id, name: `${id} network`, ...(range === undefined ? {} : { range }), hosts, ...extra });
const viewOf = (networks, own = networks[0]?.id) => ({ id: 'jack_a', network: { id: own, name: 'Own' }, networks, hosts: [] });
const inRange = (addr, base, prefix) => {
    const size = 2 ** (32 - prefix);
    const n = ipv4(addr), b = ipv4(base);
    return n >= b && n < b + size;
};
const values = (book) => Object.values(book.addresses).filter(a => a !== null);
const NAME_RE = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

/** A seeded number source for the simulations (mulberry32), so every run measures the same thing. */
function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ---------------------------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------------------------

test('a written IPv4 or IPv6 address is printed as written; non-address text is not used', () => {
    const v = viewOf([net('lab', '10.20.0.0/24', [
        pc('a', { address: '10.20.0.10' }), pc('b', { address: 'FE80::1' }), pc('c', { address: 'LAB-01' }),
        pc('d', { address: '10.20.0.256' }), pc('e', { address: '010.20.0.7' }), pc('f', { address: '<b>10.20.0.9</b>' }),
        pc('g', { address: '10.20.0.11\u0000' }), pc('h', { address: 12 }), pc('i', { address: '1:2:3' })
    ])]);
    const book = hostAddressBook(v);
    assert.equal(book.addresses.a, '10.20.0.10');
    assert.equal(book.addresses.b, 'fe80::1');
    for (const id of ['c', 'd', 'e', 'f', 'g', 'h', 'i']) {
        assert.ok(inRange(book.addresses[id], '10.20.0.0', 24), `${id}: ${book.addresses[id]}`);
        assert.ok(last(book.addresses[id]) >= 100 && last(book.addresses[id]) <= 199, book.addresses[id]);
    }
});

test('the made-up endings are the ones the validator keeps missions out of', () => {
    const rb = readFileSync(join(here, '../../scripts/validate_network_ops.rb'), 'utf8');
    const m = /^NETWORK_OPS_MADE_UP_ENDINGS = \((\d+)\.\.(\d+)\)/m.exec(rb);
    assert.ok(m, 'constant found');
    assert.deepEqual({ ...MADE_UP_ENDINGS }, { from: Number(m[1]), to: Number(m[2]) });
});

test('made-up addresses, the player\'s too, end .100 to .199, inside the range and clear of written ones and each other', () => {
    const hosts = Array.from({ length: 40 }, (_, i) => pc(`host_${i}`));
    hosts.push(pc('w1', { address: '10.20.0.10' }), pc('w2', { address: '10.20.0.150' }));
    const book = hostAddressBook(viewOf([net('lab', '10.20.0.0/24', hosts)]));
    assert.ok(inRange(book.player, '10.20.0.0', 24));
    const all = values(book);
    assert.equal(new Set([...all, book.player]).size, all.length + 1, 'no duplicates');
    for (const a of [...hosts.slice(0, 40).map(h => book.addresses[h.id]), book.player]) {
        assert.ok(inRange(a, '10.20.0.0', 24));
        assert.ok(last(a) >= 100 && last(a) <= 199, a);
    }
});

test('every /24 a wider range covers is used, computed and not listed', () => {
    const hosts = Array.from({ length: 200 }, (_, i) => pc(`w${i}`));
    const wide = hostAddressBook(viewOf([net('lab', '10.0.0.0/8', hosts)]));
    const got = values(wide);
    assert.equal(new Set(got).size, 200);
    for (const a of got) assert.ok(a.startsWith('10.') && last(a) >= 100 && last(a) <= 199, a);
    assert.ok(new Set(got.map(a => a.split('.').slice(0, 3).join('.'))).size > 150);
    const two = values(hostAddressBook(viewOf([net('lab', '10.8.0.0/23', hosts)], 'x')));
    assert.equal(two.length, 200);
    assert.deepEqual([...new Set(two.map(a => a.split('.')[2]))].sort(), ['0', '1']);
});

test('the gateway, the network address and the broadcast address are never handed out', () => {
    const hosts = Array.from({ length: 5 }, (_, i) => pc(`h${i}`));
    // .96/29 holds .96 to .103: only .100, .101 and .102 can be made up
    const v = viewOf([net('lab', '10.9.9.96/29', hosts, { gateway: '10.9.9.101' })], 'elsewhere');
    assert.deepEqual(values(hostAddressBook(v)).sort(), ['10.9.9.100', '10.9.9.102']);
    // .192/29 ends at .199, its broadcast
    const top = hostAddressBook(viewOf([net('lab', '10.9.9.192/29', hosts)], 'x'));
    assert.deepEqual(values(top).sort(), ['10.9.9.194', '10.9.9.195', '10.9.9.196', '10.9.9.197', '10.9.9.198']);
    // no ending in the range at all
    const none = hostAddressBook(viewOf([net('lab', '10.0.0.8/29', hosts)]));
    assert.equal(none.player, null);
    assert.equal(values(none).length, 0);
});

test('deterministic for one view, whatever order it lists networks and hosts in, and inputs are not changed', () => {
    const hosts = Array.from({ length: 12 }, (_, i) => pc(`m${i}`, i % 3 ? {} : { host: `LAB-${i}` }));
    const v = viewOf([net('lab', '10.20.0.0/24', hosts), net('far', '10.30.0.0/24', hosts.slice(0, 4))]);
    const before = clone(v);
    const a = hostAddressBook(v);
    const b = hostAddressBook(clone(v));
    const shuffled = clone(v);
    shuffled.networks.reverse();
    shuffled.networks.forEach(n => n.hosts.reverse());
    const c = hostAddressBook(shuffled);
    for (const other of [b, c]) {
        assert.deepEqual(JSON.parse(JSON.stringify([a.byNetwork, a.addresses, a.names, a.player])),
            JSON.parse(JSON.stringify([other.byNetwork, other.addresses, other.names, other.player])));
    }
    assert.deepEqual(v, before);
    assert.ok([a, a.addresses, a.names, a.byNetwork, a.byNetwork.lab].every(Object.isFrozen));
    assert.deepEqual(JSON.parse(JSON.stringify(a.record)), clone(a.record), 'the record is plain JSON');
});

test('with the record, no shown address or name moves while more hosts are discovered', () => {
    const r = rng(7);
    for (let trial = 0; trial < 200; trial++) {
        const all = Array.from({ length: 20 }, (_, i) => pc(`t${trial}_${Math.floor(r() * 1e6)}_${i}`, { host: r() < 0.3 ? 'SAME' : undefined }));
        let record = null;
        const shown = new Map();
        for (let k = 1; k <= all.length; k++) {
            const v = viewOf([net('lab', '10.20.0.0/27', all.slice(0, k))], 'other');
            const book = hostAddressBook(v, record);
            for (const [id, [addr, name]] of shown) {
                assert.equal(book.addresses[id], addr, `${id} moved`);
                assert.equal(book.names[id], name, `${id} renamed`);
            }
            for (const h of all.slice(0, k)) shown.set(h.id, [book.addresses[h.id], book.names[h.id]]);
            record = JSON.parse(JSON.stringify(book.record)); // what a caller would save
        }
    }
});

test('a host that drops out of the view keeps its slot in the record and gets it back', () => {
    const a = pc('alpha'), b = pc('bravo');
    // .100/30 holds .100 to .103: the gateway is .101, leaving .102
    const book1 = hostAddressBook(viewOf([net('lab', '10.1.1.100/30', [a])], 'x'));
    assert.equal(book1.addresses.alpha, '10.1.1.102');
    const book2 = hostAddressBook(viewOf([net('lab', '10.1.1.100/30', [b])], 'x'), book1.record);
    assert.equal(book2.addresses.bravo, null, 'the only slot stays with alpha');
    const book3 = hostAddressBook(viewOf([net('lab', '10.1.1.100/30', [a, b])], 'x'), book2.record);
    assert.equal(book3.addresses.alpha, '10.1.1.102');
});

test('a written address still wins over a recorded one, and a recorded one outside the pool is dropped', () => {
    const a = pc('alpha');
    const view = (rows) => viewOf([net('lab', '10.20.0.0/24', rows)], 'x');
    const book1 = hostAddressBook(view([a]));
    // the validator stops a mission doing this; the client still never prints a clash
    const clash = pc('late', { address: book1.addresses.alpha });
    const book2 = hostAddressBook(view([a, clash]), book1.record);
    assert.equal(book2.addresses.late, book1.addresses.alpha);
    assert.notEqual(book2.addresses.alpha, book1.addresses.alpha);
    for (const old of ['10.20.0.50', '10.20.0.200', '10.99.0.150']) {
        const book = hostAddressBook(view([a]), { addresses: { [key('lab', 'alpha')]: old }, player: null });
        assert.equal(book.addresses.alpha, book1.addresses.alpha, old);
        assert.ok(!Object.values(book.record.addresses).includes(old));
    }
});

test('a range with little room: hosts fill it, then get none; /31 and /32 have no room', () => {
    const six = Array.from({ length: 6 }, (_, i) => pc(`s${i}`));
    const b29 = hostAddressBook(viewOf([net('lab', '10.0.0.96/29', six)]));
    assert.equal(values(b29).length, 2, 'three endings, one of them the player');
    assert.equal(Object.values(b29.addresses).filter(x => x === null).length, 4);
    assert.deepEqual([...values(b29), b29.player].sort(), ['10.0.0.100', '10.0.0.101', '10.0.0.102']);

    const b30 = hostAddressBook(viewOf([net('lab', '10.0.0.100/30', [pc('p'), pc('q')])], 'x'));
    assert.deepEqual(values(b30), ['10.0.0.102']);
    const b30own = hostAddressBook(viewOf([net('lab', '10.0.0.100/30', [pc('p')])]));
    assert.equal(b30own.player, '10.0.0.102');
    assert.equal(b30own.addresses.p, null);

    for (const range of ['10.0.0.104/31', '10.0.0.104/32']) {
        const book = hostAddressBook(viewOf([net('lab', range, [pc('p', { address: '10.0.0.104' }), pc('q')])]));
        assert.equal(book.addresses.p, '10.0.0.104');
        assert.equal(book.addresses.q, null);
        assert.equal(book.player, null);
    }
});

test('a full /24 gives the rest none and never a duplicate', () => {
    const hosts = Array.from({ length: 260 }, (_, i) => pc(`f${String(i).padStart(3, '0')}`));
    const book = hostAddressBook(viewOf([net('lab', '172.16.5.0/24', hosts)]));
    const got = values(book);
    assert.equal(got.length, 99, 'a hundred endings, one of them the player');
    assert.equal(new Set(got).size, got.length);
    assert.equal(Object.values(book.addresses).filter(x => x === null).length, 260 - 99);
});

test('malformed or missing ranges give a private /24 made from the network id', () => {
    const bad = ['10.0.0/24', '10.0.0.0/33', 'abc', '300.0.0.0/24', '10.0.0.0/4', '10.0.0.0', '', ' /24', '10.0.0.0/24/8', null, 42];
    const seen = new Set();
    for (const range of bad) {
        const book = hostAddressBook(viewOf([net('lab_net', range, [pc('h1')])]));
        const a = book.addresses.h1;
        assert.match(a, /^10\.\d+\.\d+\.\d+$/, String(range));
        seen.add(a.split('.').slice(0, 3).join('.'));
        assert.equal(a.split('.').slice(0, 3).join('.'), book.player.split('.').slice(0, 3).join('.'));
    }
    assert.equal(seen.size, 1, 'the same network id gives the same /24');
    const none = hostAddressBook(viewOf([net('lab_net', undefined, [pc('h1')]), net('far_net', undefined, [pc('h2')])]));
    assert.notEqual(none.addresses.h1.split('.').slice(0, 3).join('.'), none.addresses.h2.split('.').slice(0, 3).join('.'));
    const second = Number(none.addresses.h1.split('.')[1]);
    assert.ok(second >= 16 && second <= 239);
});

test('a network with no range never lands on a listed one', () => {
    const rangeless = () => net('far_net', undefined, [pc('h2')]);
    const home = hostAddressBook(viewOf([rangeless()])).addresses.h2;
    const taken = `${home.split('.').slice(0, 3).join('.')}.0/24`;
    for (const range of [taken, `${home.split('.').slice(0, 2).join('.')}.0.0/16`]) {
        const book = hostAddressBook(viewOf([net('own', range, [pc('h1')]), rangeless()]));
        const [base, prefix] = range.split('/');
        assert.ok(!inRange(book.addresses.h2, base, Number(prefix)), `${book.addresses.h2} inside ${range}`);
        assert.match(book.addresses.h2, /^10\./);
    }
    // everything private listed: nothing to step to, and still no clash
    const all = hostAddressBook(viewOf([net('own', '10.0.0.0/8', [pc('h1')]), rangeless()]));
    assert.notEqual(all.addresses.h1, all.addresses.h2);
});

test('a host on two networks has an address in each, whatever order they are listed in', () => {
    const shared = pc('shared');
    const office = net('a_office', '10.20.0.0/24', [shared], { name: 'Office' });
    const lab = net('b_lab', '10.30.0.0/24', [shared], { name: 'Lab' });
    const one = viewOf([office, lab], 'a_office'), two = viewOf([lab, office], 'a_office');
    const book = hostAddressBook(one);
    const near = book.byNetwork.a_office.shared, far = book.byNetwork.b_lab.shared;
    assert.match(near, /^10\.20\.0\./);
    assert.match(far, /^10\.30\.0\./);
    assert.equal(book.addresses.shared, near);
    assert.equal(book.names.shared, 'shared.office.lan');
    const other = hostAddressBook(two, book.record);
    assert.deepEqual([other.byNetwork.a_office.shared, other.byNetwork.b_lab.shared, other.names.shared], [near, far, 'shared.office.lan']);
    assert.equal(resolve(near, one), shared);
    assert.equal(resolve(far, one), shared);
    // a listing's own written address is for that network only
    const written = hostAddressBook(viewOf([office, net('b_lab', '10.30.0.0/24', [pc('shared', { address: '10.30.0.9' })])]));
    assert.equal(written.byNetwork.b_lab.shared, '10.30.0.9');
    assert.equal(written.byNetwork.a_office.shared, near);
});

test('record keys cannot be forged by ids', () => {
    const v = viewOf([net('a', '10.1.0.0/24', [pc('b","c')]), net('a","b', '10.2.0.0/24', [pc('c')])], 'x');
    const book = hostAddressBook(v);
    assert.equal(Object.keys(book.record.addresses).length, 2);
    const again = hostAddressBook(v, clone(book.record));
    assert.deepEqual(clone(again.record.addresses), clone(book.record.addresses));
});

test('a learned Hostname changes the printed name; earlier names still resolve and go to no one else', () => {
    const view = (rows) => viewOf([net('lab', '10.20.0.0/24', rows)]);
    const before = pc('print01', { name: 'Second floor printer' });
    const one = hostAddressBook(view([before]));
    assert.equal(one.names.print01, 'second-floor-printer.lab.lan');
    const after = { ...before, host: 'PRN-01' };
    const thief = pc('a_thief', { name: 'Second floor printer' });
    const two = hostAddressBook(view([after, thief]), clone(one.record));
    assert.equal(two.names.print01, 'prn-01.lab.lan');
    assert.match(two.names.a_thief, /^second-floor-printer-[0-9a-f]{4}\.lab\.lan$/);
    const record = clone(two.record);
    const v = view([after, thief]);
    assert.equal(resolve('second-floor-printer.lab.lan', v, record), after);
    assert.equal(resolve('prn-01.lab.lan', v, record), after);
    assert.equal(resolve('second-floor-printer', v, record), after);
    // and it lasts through further records, with the printer gone for a while
    const three = hostAddressBook(view([thief]), record);
    const four = hostAddressBook(v, clone(three.record));
    assert.equal(four.names.print01, 'prn-01.lab.lan');
    assert.equal(four.aliases['second-floor-printer.lab.lan'], 'print01');
});

test('a book can be passed instead of a view; a view changed in place is read again', () => {
    const row = pc('cam', { name: 'Guest Cam' });
    const v = viewOf([net('lab', '10.20.0.0/24', [row])]);
    const book = hostAddressBook(v);
    for (const source of [book, v]) {
        assert.equal(addressOf(row, source), book.addresses.cam);
        assert.equal(dnsName(row, source), 'guest-cam.lab.lan');
        assert.equal(playerAddress(source), book.player);
        assert.equal(resolve('guest-cam', source), row);
    }
    row.host = 'CAM-2';
    assert.equal(dnsName(row, v), 'cam-2.lab.lan');
    v.networks[0].hosts.push(pc('new_one'));
    assert.equal(resolve('new-one', v)?.id, 'new_one');
    v.networks[0].range = '10.60.0.0/24';
    assert.match(addressOf(row, v), /^10\.60\./);
    const record = { addresses: {} };
    assert.match(addressOf(row, v, record), /^10\.60\./);
    const other = addressOf(row, v) === '10.60.0.101' ? '10.60.0.102' : '10.60.0.101';
    record.addresses[key('lab', 'cam')] = other;
    assert.equal(addressOf(row, v, record), other);
});

test('a base with host bits set is masked down to its network', () => {
    const book = hostAddressBook(viewOf([net('lab', '192.168.7.77/24', [pc('h')])]));
    assert.ok(inRange(book.addresses.h, '192.168.7.0', 24));
    assert.notEqual(book.addresses.h, '192.168.7.1');
});

test('two networks sharing a range, or overlapping, never share an address', () => {
    const a = Array.from({ length: 30 }, (_, i) => pc(`a${i}`));
    const b = Array.from({ length: 30 }, (_, i) => pc(`b${i}`));
    const c = Array.from({ length: 30 }, (_, i) => pc(`c${i}`));
    const book = hostAddressBook(viewOf([net('one', '10.5.0.128/26', a), net('two', '10.5.0.128/26', b), net('three', '10.5.0.0/24', c)]));
    const got = values(book);
    assert.equal(new Set([...got, book.player]).size, got.length + 1);
    assert.ok(got.every(a => last(a) >= 100 && last(a) <= 199));
});

test('a row listed in the view and in its own block counts once; shares and accounts get no address', () => {
    const shared = pc('dup');
    const v = { id: 'x', network: { id: 'lab' }, networks: [net('lab', '10.3.0.0/24', [shared, { id: 'sh', kind: 'file_share', host: 'FILES' }, { id: 'cr', kind: 'credential' }])], hosts: [shared] };
    const book = hostAddressBook(v);
    assert.ok(book.addresses.dup);
    assert.equal(book.addresses.sh, null);
    assert.equal(book.addresses.cr, null);
    assert.equal(dnsName({ id: 'sh' }, v), '');
    const printer = hostAddressBook(viewOf([net('lab', '10.3.0.0/24', [{ id: 'prn', kind: 'printer', host: 'PRN-01' }])]));
    assert.ok(printer.addresses.prn);
});

test('view rows outside any block, no own network: addresses from a private range, no player', () => {
    const book = hostAddressBook({ hosts: [pc('lonely')] });
    assert.match(book.addresses.lonely, /^10\./);
    assert.equal(book.player, null);
    assert.equal(hostAddressBook(null).player, null);
    assert.equal(addressOf(null, null), null);
    assert.equal(addressOf({ id: 'gone', address: '10.0.0.9' }, {}), '10.0.0.9', 'a row not listed keeps its own address');
});

test('a written player address is used and kept free', () => {
    const v = viewOf([net('lab', '10.0.0.100/30', [pc('p')])]);
    v.network.address = '10.0.0.102';
    assert.equal(playerAddress(v), '10.0.0.102');
    assert.equal(addressOf(v.networks[0].hosts[0], v), null);
});

test('hostile records are ignored, not trusted', () => {
    const v = viewOf([net('lab', '10.20.0.0/24', [pc('a'), pc('b', { address: '10.20.0.10' })])]);
    const plain = hostAddressBook(v);
    const at = (address) => ({ addresses: { [key('lab', 'a')]: address } });
    for (const record of [42, 'x', [], { addresses: 'x' }, at(5), at('10.20.0.10'), at('10.20.0.1'), at('10.20.0.255'), at('8.8.8.8'),
        at('<b>'), { addresses: { a: '10.20.0.150', '["lab"]': '10.20.0.150', '["lab", "a"]': '10.20.0.150' } },
        { player: '10.20.0.10' }, { names: { a: '<b>.lan' } }, { names: { a: ['<b>.lan', 7] } }, { names: { a: ['evil.example.com'] } }]) {
        const book = hostAddressBook(v, record);
        assert.deepEqual({ ...book.addresses }, { ...plain.addresses }, JSON.stringify(record));
        assert.deepEqual({ ...book.names }, { ...plain.names }, JSON.stringify(record));
    }
    const huge = { addresses: Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [key('gone', `z${i}`), `10.21.${i >> 8 & 255}.${100 + (i % 100)}`])) };
    const book = hostAddressBook(v, huge);
    assert.ok(Object.keys(book.record.addresses).length <= 1024 + 2);
    const record = { addresses: { [key('lab', '__proto__')]: '10.20.0.150' } };
    const proto = hostAddressBook(viewOf([net('lab', '10.20.0.0/24', [pc('__proto__'), pc('constructor')])]), record);
    assert.match(book.addresses.a, /^10\.20\.0\./);
    assert.equal(Object.getOwnPropertyDescriptor(proto.addresses, '__proto__')?.value, '10.20.0.150');
    assert.equal(resolve('10.20.0.150', viewOf([net('lab', '10.20.0.0/24', [pc('__proto__')])]), record)?.id, '__proto__');
    assert.match(proto.addresses.constructor, /^10\.20\.0\./);
});

// ---------------------------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------------------------

test('DNS names: Hostname first, then name, then a seeded one; lower case, hyphens, a domain from the network', () => {
    const v = viewOf([net('lab_net', '10.20.0.0/24', [pc('desk_pc', { host: 'LAB-01', name: 'Desk PC' }), pc('print_room', { name: 'Print Room' })])]);
    v.networks[0].name = 'Lab network';
    assert.equal(dnsName(v.networks[0].hosts[0], v), 'lab-01.lab.lan');
    assert.equal(dnsName(v.networks[0].hosts[1], v), 'print-room.lab.lan');
    const noName = viewOf([net('far_net', '10.20.0.0/24', [{ id: 'x_1', kind: 'device' }])]);
    noName.networks[0].name = undefined;
    assert.match(dnsName({ id: 'x_1' }, noName), /^host-[0-9a-f]{4}\.lan$/);
    const bare = viewOf([net('net', '10.20.0.0/24', [{ id: 'q', kind: 'device', name: 'Q' }])]);
    bare.networks[0].name = 'Network';
    assert.equal(dnsName({ id: 'q' }, bare), 'q.lan');
});

test('DNS names stay valid for underscores, spaces, non-ASCII, empty, long and hostile text', () => {
    const cases = [
        ['under_score_name', 'under-score-name'], ['  spaced   out  ', 'spaced-out'], ['Café Ñandú', 'cafe-nandu'],
        ['東京サーバー', null], ['', null], ['-_-', null], ['<b>bold</b>\u0007\u001b[31m', 'b-bold-b-31m'],
        ['x'.repeat(200), 'x'.repeat(63)], ['a-'.repeat(40), null]
    ];
    for (const [hostText, want] of cases) {
        const row = pc('row_id', { host: hostText, name: hostText });
        const v = viewOf([net('lab', '10.20.0.0/24', [row])]);
        const name = dnsName(row, v);
        assert.match(name, NAME_RE, JSON.stringify(hostText));
        const label = name.split('.')[0];
        assert.ok(label.length <= 63);
        if (want) assert.equal(label, want);
        if (hostText === '東京サーバー' || hostText === '' || hostText === '-_-') assert.match(label, /^host-[0-9a-f]{4}$/);
        assert.doesNotMatch(name, /[<>_\s]/);
    }
    const hostile = pc('<script>', { host: '\u0000', name: '' });
    const v = viewOf([net('lab', '10.20.0.0/24', [hostile])]);
    assert.match(dnsName(hostile, v), /^host-[0-9a-f]{4}\.lab\.lan$/);
    const blank = pc('___', { host: '', name: '' });
    const vb = viewOf([net('lab', '10.20.0.0/24', [blank])]);
    assert.match(dnsName(blank, vb), /^host-[0-9a-f]{4}\.lab\.lan$/);
});

test('no id reaches a printed name; the old id still resolves', () => {
    const row = pc('trap_box_zz', { name: undefined });
    const v = viewOf([{ id: 'zz_internal', hosts: [row] }]);
    const name = dnsName(row, v);
    assert.match(name, /^host-[0-9a-f]{4}\.lan$/);
    assert.equal(dnsName(row, clone(v)), name, 'steady');
    assert.equal(resolve('trap_box_zz', v), row);
    assert.equal(resolve(name, v), row);
    const labelled = viewOf([{ id: 'zz_internal', label: 'Back office', hosts: [row] }]);
    assert.match(dnsName(row, labelled), /^host-[0-9a-f]{4}\.back-office\.lan$/);
});

test('a huge saved record is only partly read', () => {
    const row = pc('a');
    const v = viewOf([net('lab', '10.20.0.0/24', [row])]);
    const many = (f) => Object.fromEntries(Array.from({ length: 20000 }, (_, i) => f(i)));
    const record = JSON.parse(JSON.stringify({ addresses: many(i => [key('gone', `z${i}`), '10.21.0.100']), names: {} }));
    // Count the work done on the saved entries, not the time it takes (a busy machine changes only the time).
    let looked = 0, read = 0;
    const counted = { ...record, addresses: new Proxy(record.addresses, {
        getOwnPropertyDescriptor(o, k) { looked++; return Reflect.getOwnPropertyDescriptor(o, k); },
        get(o, k) { read++; return Reflect.get(o, k); }
    }) };
    addressOf(row, v, counted);
    addressOf(row, v, counted);
    const limit = 2 * 1024; // RECORD_MAX entries a call
    assert.ok(read > 0 && read <= limit, `${read} saved addresses read`);
    assert.ok(looked <= 3 * limit, `${looked} saved keys looked at`); // for-in and the own() check each look once
});

test('two hosts with the same name: one keeps it, the other takes a steady suffix', () => {
    const a = pc('aaa', { host: 'LAB-01' }), b = pc('bbb', { host: 'lab_01' });
    const v = viewOf([net('lab', '10.20.0.0/24', [b, a])]);
    const book = hostAddressBook(v);
    assert.equal(book.names.aaa, 'lab-01.lab.lan');
    assert.match(book.names.bbb, /^lab-01-[0-9a-f]{4}\.lab\.lan$/);
    // found the other way round, with the record: the first one seen keeps the plain name
    const first = hostAddressBook(viewOf([net('lab', '10.20.0.0/24', [b])]));
    const later = hostAddressBook(v, first.record);
    assert.equal(later.names.bbb, 'lab-01.lab.lan');
    assert.match(later.names.aaa, /^lab-01-[0-9a-f]{4}\.lab\.lan$/);
    const long = pc('l1', { host: 'y'.repeat(70) }), long2 = pc('l2', { host: 'y'.repeat(80) });
    const lb = hostAddressBook(viewOf([net('lab', '10.20.0.0/24', [long, long2])]));
    for (const n of Object.values(lb.names)) assert.match(n, NAME_RE);
    assert.notEqual(lb.names.l1, lb.names.l2);
});

// ---------------------------------------------------------------------------------------------
// Resolving what the player types
// ---------------------------------------------------------------------------------------------

test('resolve: address, generated address, full name, short name, old id; null for anything else', () => {
    const a = pc('desk_pc', { host: 'LAB-01', address: '10.20.0.10' });
    const b = pc('cam', { name: 'Guest Cam' });
    const c = pc('far_box', { host: 'BOX' });
    const d = pc('far_box2', { host: 'BOX' });
    const v6 = pc('six', { address: 'fe80::1' });
    const v = viewOf([net('lab', '10.20.0.0/24', [a, b, v6]), net('far', '10.40.0.0/28', [c]), net('farther', '10.41.0.0/28', [d])]);
    const book = hostAddressBook(v);
    assert.equal(resolve('10.20.0.10', v), a);
    assert.equal(resolve(` ${book.addresses.cam} `, v), b);
    assert.equal(resolve('LAB-01.lab.lan.', v), a);
    assert.equal(resolve('lab-01', v), a);
    assert.equal(resolve('guest-cam', v), b);
    assert.equal(resolve('Desk_PC', v), a, 'old ids still work when typed');
    assert.equal(resolve('FE80::1', v), v6);
    assert.equal(resolve('box', v), null, 'a short name two hosts share');
    assert.equal(resolve('box.far.lan', v), c);
    assert.equal(resolve(book.player, v), null, 'the player is not a host row');
    for (const w of ['', null, 'nope', '10.20.0.0', '10.20.0.255', '999.1.1.1', '<b>', 'x'.repeat(5000)]) assert.equal(resolve(w, v), null, String(w).slice(0, 20));
    const dup = viewOf([net('lab', '10.20.0.0/24', [pc('p1', { address: '10.20.0.9' }), pc('p2', { address: '10.20.0.9' })])]);
    assert.equal(resolve('10.20.0.9', dup), null, 'a written address two hosts share names neither');
});

// ---------------------------------------------------------------------------------------------
// Latency and hardware address
// ---------------------------------------------------------------------------------------------

test('latency and MAC are seeded from the host id only, in nmap shapes', () => {
    const seen = new Set();
    for (let i = 0; i < 300; i++) {
        const row = pc(`h${i}`);
        const lat = latencyOf(row);
        assert.match(lat, /^0\.0{2,4}[1-9]\ds$/);
        const mac = macOf(row);
        assert.match(mac, /^02(:[0-9A-F]{2}){5}$/);
        seen.add(mac);
        assert.equal(latencyOf({ ...row, name: 'other', findings: [{ id: 'f' }], address: '1.2.3.4' }), lat);
        assert.equal(macOf({ id: row.id, kind: 'device' }), mac);
    }
    assert.equal(seen.size, 300);
    assert.equal(latencyOf(null), latencyOf({}));
    assert.match(macOf(undefined), /^02:/);
});

test('generated values never depend on findings or on hosts outside the view', () => {
    const base = [pc('a'), pc('b')];
    const withFindings = [pc('a', { findings: [{ id: 'f1', class: 'x', status: 'false' }] }), pc('b', { services: [{ name: 'http' }], scanned: true })];
    const one = hostAddressBook(viewOf([net('lab', '10.20.0.0/24', base)]));
    const two = hostAddressBook(viewOf([net('lab', '10.20.0.0/24', withFindings)]));
    assert.deepEqual({ ...one.addresses }, { ...two.addresses });
    assert.deepEqual({ ...one.names }, { ...two.names });
    assert.deepEqual(Object.keys(one.record.addresses).sort(), [key('lab', 'a'), key('lab', 'b')], 'the record names only hosts the player has seen');
});

// ---------------------------------------------------------------------------------------------
// Moves while hosts are discovered
// ---------------------------------------------------------------------------------------------

/**
 * `runs` random discovery orders of n hosts in a /24: the hosts with no written address first, in any order,
 * then the other half, whose written addresses end outside 100 to 199. Counts runs in which a made-up
 * address the player saw changes, and runs in which two things shown at once share an address.
 */
function discover(n, runs, useRecord) {
    const r = rng(1000 + n);
    const half = Math.floor(n / 2);
    let moved = 0, clashed = 0;
    for (let t = 0; t < runs; t++) {
        const used = new Set();
        const written = Array.from({ length: half }, (_, i) => {
            let end;
            do end = r() < 0.6 ? 2 + Math.floor(r() * 98) : 200 + Math.floor(r() * 55); while (used.has(end));
            used.add(end);
            return pc(`w${t}_${i}_${Math.floor(r() * 1e9)}`, { address: `10.20.0.${end}` });
        });
        const bare = Array.from({ length: n - half }, (_, i) => pc(`h${t}_${i}_${Math.floor(r() * 1e9)}`));
        const order = [...bare.map(h => [r(), h]).sort((x, y) => x[0] - y[0]).map(x => x[1]), ...written];
        let record = null;
        const shown = new Map();
        let move = false, clash = false;
        for (let k = 1; k <= n; k++) {
            const book = hostAddressBook(viewOf([net('lab', '10.20.0.0/24', order.slice(0, k))]), useRecord ? record : null);
            const now = [...values(book), book.player];
            if (new Set(now).size !== now.length) clash = true;
            const made = [['player', book.player], ...order.slice(0, k).filter(h => !h.address).map(h => [h.id, book.addresses[h.id]])];
            for (const [id, a] of made) {
                if (shown.has(id) && shown.get(id) !== a) move = true;
                shown.set(id, a);
            }
            record = clone(book.record);
        }
        if (move) moved++;
        if (clash) clashed++;
    }
    return { moved, clashed };
}

test('with a carried record no made-up address moves or clashes; without one, printed', () => {
    const rows = [];
    for (const n of [5, 10, 20]) {
        assert.deepEqual(discover(n, 500, true), { moved: 0, clashed: 0 }, `n=${n}`);
        const bare = discover(n, 500, false);
        assert.equal(bare.clashed, 0);
        rows.push(`n=${n}: with record 0 of 500 moved; without record ${(bare.moved / 5).toFixed(1)}%`);
    }
    console.log(`# moves\n# ${rows.join('\n# ')}`);
});
