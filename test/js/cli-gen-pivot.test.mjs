// Pivot commands (hack1 slice XA): a bridge host's second network card in the session shell, and the framework's
// `route`. Everything here is made up from the view; nothing is sent. Run with: node test/js/cli-gen-pivot.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const HA = await import(pathToFileURL(join(NV, 'cli-gen/host-address.js')));
const PV = await import(pathToFileURL(join(NV, 'cli-gen/pivot.js')));
const SH = await import(pathToFileURL(join(NV, 'cli-gen/session-shell.js')));

const texts = (r) => r.lines.map(l => l.map(s => s.text).join(''));
const clone = (v) => JSON.parse(JSON.stringify(v));

// Row ids are unlike the host names: an id is never printed
const bridge = { id: 'zq_bridge_row', kind: 'pc', host: 'JUMP-01', address: '10.40.0.20', scanned: true, services: [{ name: 'ssh', port: 22 }],
    session: { username: 'mo', displayName: 'Mo' } };
const winBridge = { id: 'zq_win_bridge', kind: 'pc', host: 'WS-09', address: '10.40.0.30', scanned: true, services: [{ name: 'smb', port: 445 }],
    session: { displayName: 'Raffle' } };
const farHost = (i) => ({ id: `zq_far_${String(i).padStart(3, '0')}`, kind: 'pc', name: `far ${i}` });
const office = (hosts = [bridge, winBridge]) => ({ id: 'office_lan', name: 'Office', range: '10.40.0.0/24', hosts });
const plant = (hosts = [], via = { hostId: bridge.id }) => ({ id: 'plant_net', name: 'Plant', range: '10.60.0.0/24', hosts, ...(via ? { via } : {}) });
const viewOf = (networks) => ({ id: 'jack_a', network: { id: 'office_lan', name: 'Office' }, networks, hosts: [] });
const farAddresses = (book) => Object.entries(book.byNetwork.plant_net ?? {}).filter(([id]) => id !== bridge.id).map(([, a]) => a).filter(Boolean);

// ---------------------------------------------------------------------------------------------
// The bridge host's second address is reserved in the book
// ---------------------------------------------------------------------------------------------

test('bridge printed first: far hosts found later never take its address, and it never moves', () => {
    const v1 = viewOf([office(), plant()]);
    const r1 = HA.hostAddressBook(v1, null).record;
    const first = HA.bridgeAddress('plant_net', bridge.id, v1, r1).address;
    assert.match(first, /^10\.60\.0\.1\d\d$/);
    assert.equal(r1.addresses[JSON.stringify(['plant_net', bridge.id])], first, 'kept in the record under its listing key');
    // 99 far hosts: every other made-up slot in the /24
    let record = r1;
    for (const n of [5, 40, 99]) {
        const v = viewOf([office(), plant(Array.from({ length: n }, (_, i) => farHost(i)))]);
        const book = HA.hostAddressBook(v, record);
        record = book.record;
        assert.equal(HA.bridgeAddress('plant_net', bridge.id, v, record).address, first, `${n} far hosts: the bridge keeps its address`);
        assert.ok(!farAddresses(book).includes(first), `${n} far hosts: none given the bridge's address`);
        assert.equal(new Set(farAddresses(book)).size, farAddresses(book).length);
    }
    // the same in one step, with no record at all: the bridge is placed before any new listing
    const all = viewOf([office(), plant(Array.from({ length: 99 }, (_, i) => farHost(i)))]);
    const fresh = HA.hostAddressBook(all, null);
    assert.equal(farAddresses(fresh).length, 99);
    assert.ok(!farAddresses(fresh).includes(HA.bridgeAddress('plant_net', bridge.id, all, fresh.record).address));
});

test('far hosts printed first: the bridge takes a free slot and no far host moves', () => {
    const hosts = Array.from({ length: 60 }, (_, i) => farHost(i));
    const before = viewOf([office(), plant(hosts, null)]);
    const b1 = HA.hostAddressBook(before, null);
    const printed = clone(b1.byNetwork.plant_net);
    const after = viewOf([office(), plant(hosts)]);
    const b2 = HA.hostAddressBook(after, b1.record);
    assert.deepEqual({ ...b2.byNetwork.plant_net }, printed, 'every far host keeps the address it had');
    const there = HA.bridgeAddress('plant_net', bridge.id, after, b2.record).address;
    assert.ok(!Object.values(printed).includes(there), 'the bridge is clear of every far host');
    // and it stays put as more are found
    const more = viewOf([office(), plant([...hosts, ...Array.from({ length: 30 }, (_, i) => farHost(100 + i))])]);
    const b3 = HA.hostAddressBook(more, b2.record);
    assert.equal(HA.bridgeAddress('plant_net', bridge.id, more, b3.record).address, there);
    assert.ok(!farAddresses(b3).includes(there));
});

test('a bridge the far block lists keeps its listed address; a locked route still reserves', () => {
    const listed = { ...bridge, address: undefined };
    const v = viewOf([office(), plant([listed])]);
    const book = HA.hostAddressBook(v, null);
    assert.equal(HA.bridgeAddress('plant_net', bridge.id, v, book.record).address, book.byNetwork.plant_net[bridge.id]);
    const locked = viewOf([office(), plant([], { hostId: bridge.id, locked: true })]);
    const rec = HA.hostAddressBook(locked, null).record;
    assert.ok(rec.addresses[JSON.stringify(['plant_net', bridge.id])], 'reserved before the route opens, so it never moves');
});

test('the shell card shows the reserved address when the caller passes its record', () => {
    const v1 = viewOf([office(), plant()]);
    const r1 = HA.hostAddressBook(v1, null).record;
    const address = HA.bridgeAddress('plant_net', bridge.id, v1, r1).address;
    const v2 = viewOf([office(), plant(Array.from({ length: 99 }, (_, i) => farHost(i)))]);
    const r2 = HA.hostAddressBook(v2, r1).record;
    assert.equal(PV.linkCards(bridge, v2, r2)[0].address, address);
    const st = SH.enter(bridge, v2, { addressRecord: r2 }).state;
    const out = texts(SH.run('ip a', st, bridge, v2, { addressRecord: r2 }));
    assert.ok(out.some(l => l.startsWith(`    inet ${address}/24 `)), 'ip a prints the reserved address on eth1');
});

// ---------------------------------------------------------------------------------------------
// Shell help, which, and the beginner's note once per console
// ---------------------------------------------------------------------------------------------

test('help lists the route and card commands; which finds ifconfig and route', () => {
    const v = viewOf([office(), plant()]);
    const lin = texts(SH.run('help', SH.enter(bridge, v).state, bridge, v));
    assert.ok(lin.some(l => l.trimStart().startsWith('route -n, ip route')));
    assert.ok(lin.some(l => l.trimStart().startsWith('ifconfig [<card>]')));
    const w = texts(SH.run('help', SH.enter(winBridge, v).state, winBridge, v));
    assert.ok(w.some(l => l.trimStart().startsWith('ipconfig [/all]')));
    assert.ok(w.some(l => l.trimStart().startsWith('route print')));
    const wh = texts(SH.run('which ifconfig route ip', SH.enter(bridge, v).state, bridge, v));
    assert.deepEqual(wh, ['/usr/bin/ifconfig', '/usr/bin/route', '/usr/bin/ip']);
});

test('the note under a second card is shown once per console, the other lines always', async () => {
    const T = await import(pathToFileURL(join(NV, 'network-view-terminal.js')));
    T._resetShells();
    const once = T.TerminalRenderer.prototype._pivotNoteOnce;
    const note = [{ text: SH.SHELL_PIVOT_NOTE, cls: 'note' }];
    const a = { _logKey: 'log_a' };
    assert.deepEqual(once.call(a, [[{ text: 'eth1' }], note]), [[{ text: 'eth1' }], note]);
    assert.deepEqual(once.call(a, [[{ text: 'eth1' }], note]), [[{ text: 'eth1' }]]);
    assert.deepEqual(once.call({ _logKey: 'log_b' }, [note, note]), [note], 'another console: once there too');
    assert.deepEqual(once.call(a, [[{ text: 'plain' }]]), [[{ text: 'plain' }]]);
    T._resetShells();
});

test('the second-card note names the network, comes after the output (after the last pipe stage), only when the card was printed', () => {
    const v = viewOf([office(), plant()]);
    const st = SH.enter(bridge, v).state;
    const run = (cmd) => SH.run(cmd, st, bridge, v).lines.map(l => l.map(s => s.text).join(''));
    const isNote = (t) => SH.isPivotNote(t);
    const expected = "(this machine has more than one network card: it also sits on Plant, which you can't reach directly)";
    for (const cmd of ['ip a', 'ifconfig', 'route -n', 'ip route', 'ip a | grep inet', 'ifconfig | grep eth1', 'ip a | grep eth1 | head -1']) {
        const out = run(cmd);
        assert.equal(out.filter(isNote).length, 1, cmd);
        assert.equal(out[out.length - 1], expected, `${cmd}: the note is the last line`);
    }
    for (const cmd of ['ifconfig lo', 'ifconfig eth0', 'ip a | grep eth0', 'ip a | grep -c inet', 'ip a > /tmp/cards', 'hostname']) {
        assert.ok(!run(cmd).some(isNote), `${cmd}: no card printed, no note`);
    }
    // a network's name is clipped and shown as the map shows it
    const named = viewOf([office(), { ...plant(), name: 'Plant\u0007 floor network with a very long name that goes on' }]);
    const t = SH.run('ip a', SH.enter(bridge, named).state, bridge, named).lines.map(l => l.map(s => s.text).join(''));
    assert.ok(t[t.length - 1].includes('on Plant floor network with a very long nam,'), t[t.length - 1]);
});

test('systeminfo lists both cards; hostname -I prints the addresses; ip a show <dev> prints one card; netstat binds 139 on each', () => {
    const v = viewOf([office(), plant()]);
    const lx = (cmd) => texts(SH.run(cmd, SH.enter(bridge, v).state, bridge, v));
    const vw = viewOf([office(), plant([], { hostId: winBridge.id })]);
    const wn = (cmd) => texts(SH.run(cmd, SH.enter(winBridge, vw).state, winBridge, vw));
    const card = PV.linkCards(bridge, v)[0].address;
    const wcard = PV.linkCards(winBridge, vw)[0].address;
    // Linux
    assert.equal(lx('hostname -I')[0], `10.40.0.20 ${card} `);
    const eth1 = lx('ip a show eth1');
    assert.match(eth1[0], /^3: eth1: /);
    assert.ok(eth1.some(l => l.includes(`inet ${card}/24`)) && !eth1.some(l => /eth0|\blo\b/.test(l)));
    assert.deepEqual(lx('ip a show dev eth0').filter(l => /^\d+: /.test(l)), ['2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP']);
    assert.ok(!lx('ip a show eth0').some(l => SH.isPivotNote(l)), 'no card printed, no note');
    assert.deepEqual(lx('ip a show eth9'), ['Device "eth9" does not exist.']);
    // Windows
    const si = wn('systeminfo');
    assert.ok(si.includes('Network Card(s):           2 NIC(s) Installed.'));
    assert.ok(si.includes('                           [02]: Red Hat VirtIO Ethernet Adapter #2'));
    assert.ok(si.includes('                                 Connection Name: Ethernet 2'));
    assert.ok(si.includes(`                                 [01]: ${wcard}`));
    // Windows' own listeners show until a scan says which ports are open (then netstat agrees with the scan)
    const fresh = { ...winBridge, scanned: false };
    const vf = viewOf([{ ...office(), hosts: office().hosts.map(h => (h.id === fresh.id ? fresh : h)) }, plant([], { hostId: fresh.id })]);
    const ns = texts(SH.run('netstat -an', SH.enter(fresh, vf).state, fresh, vf));
    assert.ok(ns.some(l => l.includes(`${wcard}:139 `) && l.includes('LISTENING')), 'NetBIOS on the second card');
    assert.ok(ns.some(l => l.includes('10.40.0.30:139 ')), 'and on the first');
    // one card only: as before
    const one = viewOf([office()]);
    assert.ok(texts(SH.run('systeminfo', SH.enter(winBridge, one).state, winBridge, one)).includes('Network Card(s):           1 NIC(s) Installed.'));
    assert.equal(texts(SH.run('hostname -I', SH.enter(bridge, one).state, bridge, one))[0], '10.40.0.20 ');
});

test('ip r, ip -4 a, ip link, ip route get|add, route -e, ifconfig -s, route /? and a long IPv6 destination', () => {
    const v = viewOf([office(), plant()]);
    const lx = (cmd) => texts(SH.run(cmd, SH.enter(bridge, v).state, bridge, v));
    const card = PV.linkCards(bridge, v)[0].address;
    assert.deepEqual(lx('ip r').slice(0, 3), lx('ip route').slice(0, 3));
    const a4 = lx('ip -4 a');
    assert.ok(a4.some(l => l.includes(`inet ${card}/24`)) && !a4.some(l => /inet6|link\//.test(l)));
    const link = lx('ip link');
    assert.ok(link.some(l => l.startsWith('3: eth1: ')) && !link.some(l => / inet/.test(l)));
    assert.deepEqual(lx('ip route get 10.60.0.9').slice(0, 2), [`10.60.0.9 dev eth1 src ${card} uid ${lx('id -u')[0]} `, '    cache ']);
    assert.match(lx('ip route get 10.99.0.9')[0], /^10\.99\.0\.9 via 10\.40\.0\.1 dev eth0 src 10\.40\.0\.20 /);
    for (const x of ['add 10.9.0.0/24 via 10.40.0.1', 'del 10.60.0.0/24', 'flush all']) {
        assert.deepEqual(lx(`ip route ${x}`), ["(ip route would change this machine's routing table: this console leaves it out)"]);
    }
    assert.equal(lx('route -e')[1], 'Destination     Gateway         Genmask         Flags   MSS Window  irtt Iface');
    assert.equal(lx('ifconfig -s')[0], 'Iface      MTU    RX-OK RX-ERR RX-DRP RX-OVR    TX-OK TX-ERR TX-DRP TX-OVR Flg');
    assert.ok(lx('ifconfig -s').some(l => /^eth1 {6}1500 /.test(l)));
    const vw = viewOf([office(), plant([], { hostId: winBridge.id })]);
    const wn = (cmd) => texts(SH.run(cmd, SH.enter(winBridge, vw).state, winBridge, vw));
    assert.equal(wn('route /?')[0], 'Manipulates network routing tables.');
    const pr = wn('route print');
    pr.forEach((l, i) => {
        const m = /^ +\d+ +\d+ (\S+)/.exec(l);
        if (m && m[1].length >= 25) assert.equal(pr[i + 1], `${' '.repeat(36)}On-link`, l);
        if (m && m[1].length < 25) assert.equal(l.indexOf('On-link'), 36, l);
    });
    assert.ok(pr.some(l => l === `${' '.repeat(36)}On-link`), 'a long link-local destination wraps');
});

test('route print on Linux prints the usage: the word is Windows only and changes nothing', () => {
    const v = viewOf([office(), plant()]);
    const out = texts(SH.run('route print', SH.enter(bridge, v).state, bridge, v));
    assert.match(out[0], /^Usage: route /);
    assert.ok(!out.join(' ').includes('would change'));
});

test('route add in a shell: the note says it would change the routing table, not files', () => {
    const v = viewOf([office(), plant()]);
    const out = texts(SH.run('route add -net 10.9.0.0/24 gw 10.40.0.1', SH.enter(bridge, v).state, bridge, v));
    assert.deepEqual(out, ["(route would change this machine's routing table: this console leaves it out)"]);
    const w = texts(SH.run('route add 10.9.0.0 mask 255.255.255.0 10.40.0.1', SH.enter(winBridge, v).state, winBridge, v));
    assert.deepEqual(w, ["(route would change this machine's routing table: this console leaves it out)"]);
});

// ---------------------------------------------------------------------------------------------
// The framework's `route`: keeps no record; lists what the game routes while the bridge's session lives
// ---------------------------------------------------------------------------------------------

const RT = await import(pathToFileURL(join(NV, 'cli-gen/msf-route.js')));
const HP = await import(pathToFileURL(join(NV, 'cli-gen/help-pages.js')));
const GR = await import(pathToFileURL(join(NV, 'terminal-grammar.js')));
const FMT = await import(pathToFileURL(join(NV, 'terminal-format.js')));
const MSF = { prompt: 'msf' };
const lines = (ls) => ls.map(l => l.map(s => s.text).join(''));
const routeOut = (view, line) => lines(RT.route(view, line.split(' ').filter(Boolean).slice(1)));
const numberOf = (view, id) => GR.numberedSessions(view).find(e => e.row.id === id && !e.kept)?.number ?? null;
// The bridge with no session: a network drawn through it is not routed
const lostBridge = { ...bridge, session: undefined };
const office1 = (b = bridge) => ({ id: 'office_lan', name: 'Office', range: '10.40.0.0/24', hosts: [b, winBridge] });

test('route and route print list the network drawn through the bridge, under its session', () => {
    const v = viewOf([office1(), plant()]);
    const n = numberOf(v, bridge.id);
    assert.ok(Number.isInteger(n));
    const out = routeOut(v, 'route');
    assert.deepEqual(out, routeOut(v, 'route print'));
    assert.deepEqual(out, [
        '', 'IPv4 Active Routing Table', '=========================', '',
        '   Subnet             Netmask            Gateway',
        '   ------             -------            -------',
        `   10.60.0.0          255.255.255.0      Session ${n}`,
        '', '[*] There are currently no IPv6 routes defined.'
    ]);
    // the real tool's classes: [*] a note, the rest plain
    const last = RT.route(v, []).at(-1);
    assert.deepEqual(last.map(s => s.cls), ['note', undefined]);
    // the own network and a locked route are not listed
    assert.deepEqual(routeOut(viewOf([office1(), plant([], { hostId: bridge.id, locked: true })]), 'route'), ['[*] There are currently no routes defined.']);
});

test('route add answers the real forms and errors; nothing is added or sent', () => {
    const v = viewOf([office1(), plant()]);
    const n = numberOf(v, bridge.id);
    const exists = ['[*] Route already exists', '(this console sets up this route when the session opens)'];
    assert.deepEqual(routeOut(v, `route add 10.60.0.0/24 ${n}`), exists);
    assert.deepEqual(routeOut(v, `route add 10.60.0.0 255.255.255.0 ${n}`), exists);
    assert.deepEqual(routeOut(v, 'route add -1'), ['[-] Missing arguments to route add.']);
    assert.deepEqual(routeOut(v, 'route add'), ['[-] Missing arguments to route add.']);
    assert.deepEqual(routeOut(v, 'route remove 10.60.0.0/24'), ['[-] Missing arguments to route remove.']);
    assert.deepEqual(routeOut(v, 'route add 10.60.0.0/24 77'), ['[-] Not a session: 77']);
    assert.deepEqual(routeOut(v, 'route add 10.60.0.0/24 sess'), ['[-] Invalid gateway']);
    assert.match(routeOut(v, 'route add 10.60.0.0/24 LocalHost')[0], /^\(this console keeps no routes/);
    const other = numberOf(v, winBridge.id);
    assert.deepEqual(routeOut(v, `route add 10.60.0.0/24 ${other}`), [`(session ${n} carries this route: the console set it up. Nothing was added)`]);
    assert.deepEqual(routeOut(v, 'route add fe80::1/64 1'), ['(use an IPv4 subnet and mask: 192.168.0.0 255.255.255.0 or 192.168.0.0/24)']);
    // remove, del and flush change nothing
    const stays = ['(the route stays while its session lives: nothing was removed)'];
    assert.deepEqual(routeOut(v, `route remove 10.60.0.0/24 ${n}`), stays);
    assert.deepEqual(routeOut(v, `route del 10.60.0.0 255.255.255.0 ${n}`), stays);
    assert.deepEqual(routeOut(v, `route del 10.60.0.0/24 ${other}`), ['[*] Route not found']);
    assert.deepEqual(routeOut(v, 'route flush'), ['(the routes stay while their sessions live: nothing was removed)']);
    assert.equal(routeOut(v, 'route print').at(-3), `   10.60.0.0          255.255.255.0      Session ${n}`, 'still listed after remove and flush');
    // get
    assert.deepEqual(routeOut(v, 'route get 10.60.0.77'), [`10.60.0.77 routes through: Session ${n}`]);
    assert.deepEqual(routeOut(v, 'route get 10.40.0.9'), ['10.40.0.9 routes through: Local']);
    assert.deepEqual(routeOut(v, 'route get'), ['[-] You must supply an IP address.']);
    // every form parses to a local command: nothing reaches the server
    for (const line of ['route', 'route print', `route add 10.60.0.0/24 ${n}`, 'route del 10.60.0.0/24 1', 'route flush', 'route get 10.60.0.1', 'route x']) {
        assert.equal(GR.parse(line, [], v, MSF).kind, 'local', line);
    }
    assert.deepEqual(GR.parse('route -h', [], v, MSF), { kind: 'local', name: 'help', args: { verb: 'route' } });
});

test('a subnet the map does not show answers the same, invented or real but hidden', () => {
    const shown = viewOf([office1(), plant()]);
    const n = numberOf(shown, bridge.id);
    // hidden: the same network with no route drawn, or a locked one; invented: a range nowhere in the scenario
    const hidden = [viewOf([office1(), plant([], null)]), viewOf([office1(), plant([], { hostId: bridge.id, locked: true })]), viewOf([office1()])];
    for (const v of hidden) {
        assert.equal(numberOf(v, bridge.id), n);
        for (const form of ['add <net>/24 <n>', 'add <net> 255.255.255.0 <n>', 'del <net>/24 <n>', 'remove <net> 255.255.255.0 <n>', 'add <net>/24 local', 'flush', 'print', 'get <net>', 'get <host>']) {
            const real = routeOut(v, `route ${form.replace(/<net>/g, '10.60.0.0').replace(/<host>/g, '10.60.0.9').replace(/<n>/g, n)}`);
            const made = routeOut(v, `route ${form.replace(/<net>/g, '10.99.0.0').replace(/<host>/g, '10.99.0.9').replace(/<n>/g, n)}`)
                .map(l => l.replace(/10\.99\.0\./g, '10.60.0.'));
            assert.deepEqual(real, made, form);
        }
        assert.deepEqual(routeOut(v, `route add 10.60.0.0/24 ${n}`), [UNSHOWN]);
    }
    // one neutral line for every subnet with no route: own network, wrong mask, locked, made-up and hidden alike
    const drawn = viewOf([office1(), plant()]);
    for (const net of ['10.40.0.0/24', '10.60.0.0/16', '10.99.0.0/24']) assert.deepEqual(routeOut(drawn, `route add ${net} ${n}`), [UNSHOWN], net);
    assert.ok(!/map|show|hidden|exist/i.test(UNSHOWN), 'the note never says whether the map draws the network');
});

const UNSHOWN = '(this console sets up its routes itself as sessions open: nothing was added)';

test('route -h and unknown actions print the route page; help lists it under Core Commands', () => {
    const v = viewOf([office1(), plant()]);
    const page = lines(HP.helpPage('route'));
    assert.equal(page[0], 'Route traffic for a subnet through a session.');
    assert.ok(page.includes('  route [add/remove] subnet netmask [comm/sid]'));
    assert.ok(page.every(l => l.length <= 78 && !/192\.168\.(?!0\.)/.test(l)));
    assert.deepEqual(routeOut(v, 'route nonsense'), page);
    assert.deepEqual(lines(FMT.localLines(GR.parse('route -h', [], v, MSF), v, MSF)), page);
    assert.deepEqual(lines(FMT.localLines(GR.parse('help route', [], v, MSF), v, MSF)), page);
    const list = lines(HP.helpPage('help'));
    const core = list.indexOf('Core Commands');
    const next = list.indexOf('Module Commands');
    assert.ok(list.slice(core, next).some(l => /^\s+route\s+Route traffic through a session$/.test(l)));
    // our note under the page is the note class, in parentheses
    const notes = HP.helpPage('route').filter(l => l.some(s => s.cls === 'note'));
    assert.ok(notes.length && notes.every(l => l.every(s => s.cls === 'note')));
    // what the real framework needs before a session can carry a route, with no error quoted
    const said = notes.map(l => l.map(s => s.text).join('')).join('');
    assert.match(said, /every session can carry a route; the real framework needs a session type that can forward connections, such as Meterpreter or SSH\)/);
    assert.ok(!/\[-\]|error/i.test(said));
    assert.ok(GR.helpFor(null, MSF).some(l => l.startsWith('route: ')));
});

test('route completes its actions, then live session numbers as the gateway', () => {
    const v = viewOf([office1(), plant()]);
    const live = GR.numberedSessions(v).filter(e => !e.kept).map(e => String(e.number)).sort();
    assert.deepEqual(GR.complete('route ', [], v, MSF).matches, ['add', 'flush', 'get', 'print', 'remove']);
    assert.deepEqual(GR.complete('route fl', [], v, MSF).completed, 'route flush ');
    assert.deepEqual([...GR.complete('route add 10.60.0.0/24 ', [], v, MSF).matches].sort(), live);
    assert.deepEqual([...GR.complete('route add 10.60.0.0 255.255.255.0 ', [], v, MSF).matches].sort(), live);
    assert.deepEqual(GR.complete('route add 10.60.0.0 ', [], v, MSF).matches, []);
    assert.deepEqual(GR.complete('route get ', [], v, MSF).matches, []);
});

test('every route line comes from a template or a view value, and our notes look like ours', () => {
    const v = viewOf([office1(), plant()]);
    const n = numberOf(v, bridge.id);
    const pattern = (t) => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/<\w+>/g, '.+')}$`);
    const known = [...RT.TEMPLATES, ...HP.TEMPLATES].map(pattern);
    const table = /^ {3}(Subnet|------|\d+\.\d+\.\d+\.\d+) +(Netmask|-------|\d+\.\d+\.\d+\.\d+) +(Gateway|-------|Session \d+)$/;
    const forms = ['route', 'route add 10.60.0.0/24 ' + n, 'route add 10.60.0.0/24 9', 'route add 10.60.0.0/24 x', 'route add 10.60.0.0/24 local',
        'route add 10.99.0.0/24 ' + n, 'route add 10.60.0.0/24 ' + numberOf(v, winBridge.id), 'route add ::1 1', 'route del 10.60.0.0/24 ' + n,
        'route del 10.9.0.0/16 ' + n, 'route flush', 'route get 10.60.0.2', 'route get', 'route add', 'route what'];
    let count = 0;
    for (const f of forms) {
        for (const l of RT.route(v, f.split(' ').slice(1))) {
            const text = l.map(s => s.text).join('');
            count += 1;
            assert.ok(text === '' || /^=+$/.test(text) || table.test(text) || known.some(p => p.test(text)) || known.some(p => p.test(text.replace(/^\[[*+-]\] /, '[*] '))), `${f}: "${text}"`);
            assert.ok(!/weak spot|simulat/i.test(text), text);
            // our notes: one span, the note class, in parentheses; a real line never is
            if (text.startsWith('(')) assert.deepEqual(l.map(s => s.cls), ['note'], text);
            else assert.ok(!l.some(s => s.cls === 'note' && s.text.startsWith('(')), text);
            if (text.startsWith('(')) assert.ok(text.length <= 78, text);
        }
    }
    assert.ok(count > 20);
    const src = readFileSync(join(NV, 'cli-gen/msf-route.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.ok(!/\b(Date|Math\.random|fetch|XMLHttpRequest|localStorage|sessionStorage|document|window|setTimeout)\b/.test(src), 'pure');
});

const TA = await import(pathToFileURL(join(NV, 'terminal-addresses.js')));
/** A page with a game id and a Map for localStorage, so session numbers are kept as in a game (console-session-numbers.test.mjs). */
function inGame(t) {
    const saved = globalThis.window;
    const stored = new Map();
    globalThis.window = { breakEscapeConfig: { gameId: 'g_pivot_route' },
        localStorage: { getItem: (k) => (stored.has(k) ? stored.get(k) : null), setItem: (k, v) => stored.set(k, String(v)), removeItem: (k) => stored.delete(k) } };
    TA._resetAddressMemory();
    t.after(() => { globalThis.window = saved; TA._resetAddressMemory(); });
}

test('session lost: no shell, no route, and route add says it is not a session; retaken: same address, route back', (t) => {
    inGame(t);
    const before = viewOf([office1(), plant()]);
    const record = HA.hostAddressBook(before, null).record;
    const address = HA.bridgeAddress('plant_net', bridge.id, before, record).address;
    const n = numberOf(before, bridge.id);
    // lost: the bridge has no session, so no shell shows its second card and no route is held
    const lost = viewOf([office1(lostBridge), plant()]);
    const lostRecord = HA.hostAddressBook(lost, record).record;
    assert.equal(numberOf(lost, bridge.id), null);
    assert.equal(GR.parse(`sessions -i ${n}`, [], lost, MSF).kind, 'message', 'no shell to see eth1 in');
    assert.ok(!GR.numberedSessions(lost).some(e => e.row.id === bridge.id));
    assert.deepEqual(routeOut(lost, 'route print'), ['[*] There are currently no routes defined.']);
    assert.deepEqual(routeOut(lost, `route add 10.60.0.0/24 ${n}`), [`[-] Not a session: ${n}`]);
    assert.deepEqual(routeOut(lost, 'route get 10.60.0.5'), ['10.60.0.5 routes through: Local']);
    // retaken: the card keeps its address and the route is back, under the session's number now
    const back = viewOf([office1(), plant()]);
    const backRecord = HA.hostAddressBook(back, lostRecord).record;
    assert.equal(HA.bridgeAddress('plant_net', bridge.id, back, backRecord).address, address);
    const m = numberOf(back, bridge.id);
    assert.ok(Number.isInteger(m));
    const st = SH.enter(bridge, back, { addressRecord: backRecord }).state;
    assert.ok(texts(SH.run('ip a', st, bridge, back, { addressRecord: backRecord })).some(l => l.startsWith(`    inet ${address}/24 `)));
    assert.equal(routeOut(back, 'route').at(-3), `   10.60.0.0          255.255.255.0      Session ${m}`);
    assert.deepEqual(routeOut(back, `route add 10.60.0.0/24 ${m}`)[0], '[*] Route already exists');
});

// ---------------------------------------------------------------------------------------------
// A card stays on its machine (fix XA item 1): two held bridges each keep their own card, whoever is the way in
// ---------------------------------------------------------------------------------------------

const other = { id: 'zq_other_row', kind: 'pc', host: 'JUMP-02', address: '10.40.0.21', scanned: true, services: [{ name: 'ssh', port: 22 }],
    session: { username: 'sam', displayName: 'Sam' } };
const officeBoth = (b = bridge, c = other) => ({ id: 'office_lan', name: 'Office', range: '10.40.0.0/24', hosts: [b, c, winBridge] });
/** The cards a row shows on a view with the record chained on, as `iface address` strings; and the next record. */
function cardsAfter(view, record, row) {
    const next = HA.hostAddressBook(view, record).record;
    return { record: next, cards: PV.linkCards(row, view, next).map(c => `${c.iface} ${c.address}`) };
}

test('way in B, then C with B still held, then B again: each keeps its own card and address', () => {
    const viaB = viewOf([officeBoth(), plant([], { hostId: bridge.id })]);
    const viaC = viewOf([officeBoth(), plant([], { hostId: other.id })]);
    const s1 = cardsAfter(viaB, null, bridge);
    assert.equal(s1.cards.length, 1);
    assert.deepEqual(cardsAfter(viaB, s1.record, other).cards, [], 'C was never the way in: no card, nothing the map does not draw');
    const s2b = cardsAfter(viaC, s1.record, bridge);
    const s2c = cardsAfter(viaC, s2b.record, other);
    assert.deepEqual(s2b.cards, s1.cards, 'B keeps its card while C is the way in');
    assert.equal(s2c.cards.length, 1);
    assert.notEqual(s2c.cards[0].split(' ')[1], s1.cards[0].split(' ')[1], 'two machines, two addresses');
    const s3b = cardsAfter(viaB, s2c.record, bridge);
    const s3c = cardsAfter(viaB, s3b.record, other);
    assert.deepEqual(s3b.cards, s1.cards);
    assert.deepEqual(s3c.cards, s2c.cards, 'C keeps the card it was given');
    // the framework's route still lists only the way in
    assert.deepEqual(RT.activeRoutes(viaB).map(r => r.number), [numberOf(viaB, bridge.id)]);
    assert.deepEqual(RT.activeRoutes(viaC).map(r => r.number), [numberOf(viaC, other.id)]);
    // the shell prints both, each on its own machine
    const ipOf = (row) => texts(SH.run('ip a', SH.enter(row, viaB, { addressRecord: s3c.record }).state, row, viaB, { addressRecord: s3c.record }));
    assert.ok(ipOf(bridge).some(l => l.startsWith(`    inet ${s1.cards[0].split(' ')[1]}/24 `)));
    assert.ok(ipOf(other).some(l => l.startsWith(`    inet ${s2c.cards[0].split(' ')[1]}/24 `)));
});

test('B lost then retaken while C is the way in: B gets its old card back; a lost or locked B shows none', () => {
    const viaB = viewOf([officeBoth(), plant([], { hostId: bridge.id })]);
    const s1 = cardsAfter(viaB, null, bridge);
    const lost = viewOf([officeBoth(lostBridge), plant([], { hostId: other.id })]);
    const s2 = cardsAfter(lost, s1.record, other);
    assert.deepEqual(cardsAfter(lost, s2.record, lostBridge).cards, [], 'no session, no card');
    const locked = { ...bridge, session: { ...bridge.session, locked: true } };
    const lockedView = viewOf([officeBoth(locked), plant([], { hostId: other.id })]);
    assert.deepEqual(cardsAfter(lockedView, s2.record, locked).cards, [], 'a locked session shows none');
    const back = viewOf([officeBoth(), plant([], { hostId: other.id })]);
    const s3 = cardsAfter(back, s2.record, bridge);
    assert.deepEqual(s3.cards, s1.cards, 'retaken: the same card and address');
    assert.deepEqual(cardsAfter(back, s3.record, other).cards, s2.cards);
    // the network no longer drawn: no card on either
    const gone = viewOf([officeBoth()]);
    assert.deepEqual(cardsAfter(gone, s3.record, bridge).cards, []);
    assert.deepEqual(cardsAfter(gone, s3.record, other).cards, []);
});

// ---------------------------------------------------------------------------------------------
// The extra card's address is a real address (fix XA item 2): scan, sweep, RHOSTS; hosts keeps one row
// ---------------------------------------------------------------------------------------------

const VC = await import(pathToFileURL(join(NV, 'view-controls.js')));
const FC = await import(pathToFileURL(join(NV, 'cli-gen/framework-console.js')));
const SHELLMODE = { prompt: 'shell', module: null, technique: null };
const farOne = { id: 'zq_far_001', kind: 'pc', name: 'far 1' };
/** The bridge on the own network, a swept far network drawn through it (`own hosts` as the scene lists them). */
function scanView(row = bridge) {
    return { id: 'jack_a', network: { id: 'office_lan', name: 'Office' }, hosts: [row],
        networks: [{ id: 'office_lan', name: 'Office', range: '10.40.0.0/24', route: 'up', hosts: [row] },
            { id: 'plant_net', name: 'Plant', range: '10.60.0.0/24', route: 'up', via: { hostId: row.id, host: row.host }, hosts: [farOne], swept: true }] };
}
const drop = (ls, a, b) => lines(ls).filter(l => !l.startsWith('Starting Nmap') && !l.startsWith('MAC Address')).map(l => l.split(a).join(b));

test('nmap of the address ip a printed answers as that machine, with the facts of its first address', () => {
    const view = scanView();
    const card = PV.linkCards(bridge, view)[0].address;
    const first = HA.addressOf(bridge, view);
    assert.equal(HA.resolve(card, view)?.id, bridge.id);
    assert.equal(HA.resolve(card, HA.hostAddressBook(view))?.id, bridge.id, 'from a book too');
    const offers = VC.offers(view, {});
    const byCard = GR.parse(`nmap -sV ${card}`, offers, view, SHELLMODE);
    const byFirst = GR.parse(`nmap -sV ${first}`, offers, view, SHELLMODE);
    assert.equal(byCard.kind, byFirst.kind);
    assert.equal(byCard.name, byFirst.name);
    assert.deepEqual({ ...byCard.args, word: null }, { ...byFirst.args, word: null }, 'the same command mapping');
    const outCard = lines(FMT.scanListed(byCard.args, view));
    assert.ok(outCard.includes(`Nmap scan report for jump-01.office.lan (${card})`), 'the report names the address typed');
    assert.ok(!outCard.some(l => l.startsWith('MAC Address')), 'a far card is not on this segment');
    assert.deepEqual(drop(FMT.scanListed(byCard.args, view), card, 'X'), drop(FMT.scanListed(byFirst.args, view), first, 'X'));
    // an unscanned bridge: typed either way, the same answer (a scan offer, or the same refusal)
    const un = { ...bridge, scanned: false, services: undefined };
    const v2 = scanView(un);
    const o2 = VC.offers(v2, {});
    const a = GR.parse(`nmap ${card}`, o2, v2, SHELLMODE);
    const b = GR.parse(`nmap ${first}`, o2, v2, SHELLMODE);
    assert.deepEqual({ ...a, args: a.args ? { ...a.args, word: null } : a.args }, { ...b, args: b.args ? { ...b.args, word: null } : b.args });
    // an address no card has: nothing
    assert.equal(HA.resolve('10.60.0.199', view), null);
});

test('a sweep of the far subnet lists the bridge at its card address; hosts keeps one row', () => {
    const view = scanView();
    const card = PV.linkCards(bridge, view)[0].address;
    const sw = GR.parse('nmap -sn 10.60.0.0/24', VC.offers(view, {}), view, SHELLMODE);
    assert.equal(sw.name, 'sweep.listed');
    const out = lines(FMT.sweepListed(sw.args, view));
    assert.ok(out.includes(`Nmap scan report for jump-01.office.lan (${card})`));
    assert.ok(out.some(l => /^Nmap done: 256 IP addresses \(2 hosts up\)/.test(l)), out.join('\n'));
    // no card, no listing: the route locked and the session gone
    const locked = scanView({ ...bridge, session: undefined });
    locked.networks[1].via.locked = true;
    assert.ok(!lines(FMT.sweepListed(sw.args, locked)).some(l => l.includes('jump-01')));
    const hostRows = lines(FC.hosts(view)).filter(l => l.includes('jump-01'));
    assert.equal(hostRows.length, 1, 'one machine, one hosts row');
});

test('set RHOSTS takes the extra card address', () => {
    const body = JSON.parse(readFileSync(join(here, 'fixtures/network-view/techniques.json'), 'utf8'));
    const base = { ...clone(body.footholds[0]), techniques: clone(body.techniques ?? body.footholds[0].techniques ?? {}) };
    const m0 = GR.modulesOf(base)[0];
    const target = base.hosts.find(r => Object.values(m0).includes(r.id) || JSON.stringify(m0).includes(`"${r.id}"`)) ?? base.hosts[0];
    assert.ok(target, 'the module has a host');
    // a new view object, as each update of the map is (the address book is kept per view object)
    const view = { ...base, networks: [...base.networks, { id: 'zz_far_net', name: 'Far', range: '10.77.0.0/24', route: 'up', via: { hostId: target.id }, hosts: [] }] };
    const offers = VC.offers(view, {});
    const m1 = GR.modulesOf(view)[0];
    const sel = GR.parse(`use ${m1.number}`, view.offers ?? offers, view, MSF).mode;
    const card = PV.linkCards(target, view)[0].address;
    const first = HA.addressOf(target, view);
    const byCard = GR.parse(`set RHOSTS ${card}`, offers, view, sel);
    const byFirst = GR.parse(`set RHOSTS ${first}`, offers, view, sel);
    assert.notEqual(byCard.kind, 'message', JSON.stringify(byCard));
    assert.deepEqual(byCard.mode, byFirst.mode);
    assert.equal(GR.parse('set RHOSTS 10.77.0.199', offers, view, sel).kind, 'message', 'an address no card has is not listed');
});
