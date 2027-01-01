// A session reached through another machine (hack1 FIX_G, live check G1 step 4): its far end is that machine's
// card on the shared network, not the drop box, and that machine lists the same connection. Run with:
// node test/js/cli-gen-way-in.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const PV = await import(pathToFileURL(join(NV, 'cli-gen/pivot.js')));
const SH = await import(pathToFileURL(join(NV, 'cli-gen/session-shell.js')));
const HA = await import(pathToFileURL(join(NV, 'cli-gen/host-address.js')));

const texts = (r) => r.lines.map(l => l.map(s => s.text).join(''));
const DROP = '10.40.0.130';

// Row ids unlike the host names. Front desk (Windows, direct), jump (Linux, attack through the front desk),
// vault (Linux, signed in through jump): two hops
const desk = { id: 'zq_desk', kind: 'pc', host: 'FRONT-DESK', address: '10.40.0.20', services: [{ name: 'smb', port: 445 }],
    session: { displayName: 'Raffle', finding: 'f0' } };
const jump = { id: 'zq_jump', kind: 'server', host: 'jump01', address: '10.50.0.5', services: [{ name: 'ssh', port: 22 }], session: { username: 'mo', finding: 'f1' } };
const vault = { id: 'zq_vault', kind: 'server', host: 'vault', address: '10.60.0.7', services: [{ name: 'ssh', port: 22 }], session: { username: 'kit' } };
const office = () => ({ id: 'office_lan', name: 'Office', range: '10.40.0.0/24', hosts: [desk] });
const comms = (via = { hostId: desk.id }, hosts = [jump]) => ({ id: 'comms_net', name: 'Comms', range: '10.50.0.0/24', hosts, via });
const plant = (via = { hostId: jump.id }, hosts = [vault]) => ({ id: 'plant_net', name: 'Plant', range: '10.60.0.0/24', hosts, via });
const viewOf = (networks) => ({ id: 'jack_a', network: { id: 'office_lan', name: 'Office' }, networks, hosts: [] });
// as the Terminal tells the shell: a session with a finding was won by an attack, any other is a sign-in
const optsOf = (row) => ({ from: DROP, session: { opened: row.session?.finding != null ? 'attack' : 'signin' } });
const sh = (row, v, cmd) => texts(SH.run(cmd, SH.enter(row, v, optsOf(row)).state, row, v, optsOf(row)));
const est = (lines) => lines.filter(l => l.includes('ESTAB'));

test('one hop: an attack session through the front desk comes from its card on that network; the front desk lists it', () => {
    const v = viewOf([office(), comms()]);
    const card = PV.linkCards(desk, v).find(c => c.netId === 'comms_net').address;
    assert.match(card, /^10\.50\.0\.\d+$/);
    const jn = est(sh(jump, v, 'netstat -tn'));
    assert.equal(jn.length, 1, jn.join('\n'));
    assert.ok(jn[0].includes(`${card}:4444`), jn[0]);
    assert.ok(!jn.some(l => l.includes(DROP)), 'never the drop box');
    const jAddr = /\s(10\.50\.0\.\d+):(\d+)\s/.exec(jn[0]);
    assert.ok(jAddr, jn[0]);
    assert.ok(est(sh(jump, v, 'ss -tn')).some(l => l.includes(`${card}:4444`)), 'ss agrees');
    // the front desk's own netstat: its connection from the drop box, and the matching one on its card
    const dn = est(sh(desk, v, 'netstat -an'));
    assert.ok(dn.some(l => l.includes(`${card}:4444`) && l.includes(`${jAddr[1]}:${jAddr[2]}`)), dn.join('\n'));
    assert.ok(dn.some(l => l.includes(DROP)), 'its own session still comes from the drop box');
    // an attack session is no sign-in: who and last show nothing
    assert.deepEqual(sh(jump, v, 'who'), []);
    assert.ok(!sh(jump, v, 'last').some(l => l.includes(card) || l.includes(DROP)));
});

test('two hops: a sign-in through jump01 comes from its card on the far network, and who, w and last name it', () => {
    const v = viewOf([office(), comms(), plant()]);
    const jcard = PV.linkCards(jump, v).find(c => c.netId === 'plant_net').address;
    const dcard = PV.linkCards(desk, v).find(c => c.netId === 'comms_net').address;
    const vn = est(sh(vault, v, 'netstat -tn'));
    assert.equal(vn.length, 1, vn.join('\n'));
    const m = new RegExp(`\\s(10\\.60\\.0\\.\\d+):22\\s+${jcard.replace(/\./g, '\\.')}:(\\d+)\\s`).exec(vn[0]);
    assert.ok(m, vn[0]);
    assert.ok(sh(vault, v, 'who').some(l => l.includes(`(${jcard})`)), 'who names the way in');
    assert.ok(sh(vault, v, 'w').some(l => l.includes(jcard)), 'w names the way in');
    assert.ok(sh(vault, v, 'last').some(l => l.includes(jcard)), 'last names the way in');
    assert.ok(sh(vault, v, 'env').some(l => l === `SSH_CLIENT=${jcard} ${m[2]} 22`));
    // jump01 lists both: its own connection from the front desk's card and the sign-in going out of its own card
    const jn = est(sh(jump, v, 'netstat -tn'));
    assert.ok(jn.some(l => l.includes(`${dcard}:4444`)), jn.join('\n'));
    assert.ok(jn.some(l => l.includes(`${jcard}:${m[2]}`) && l.includes(`${m[1]}:22`)), jn.join('\n'));
    assert.ok(!jn.concat(vn).some(l => l.includes(DROP)));
    // the front desk knows nothing of the second hop
    assert.ok(!est(sh(desk, v, 'netstat -an')).some(l => l.includes(m[1])));
});

test('direct, locked or unknown way in: the drop box as before', () => {
    // direct
    const v = viewOf([office(), comms()]);
    assert.ok(est(sh(desk, v, 'netstat -an')).some(l => l.includes(`${DROP}:4444`)));
    // a locked way in
    const locked = viewOf([office(), comms({ hostId: desk.id, locked: true })]);
    const ln = est(sh(jump, locked, 'netstat -tn'));
    assert.equal(ln.length, 1);
    assert.ok(ln[0].includes(`${DROP}:4444`), ln[0]);
    assert.ok(!est(sh(desk, locked, 'netstat -an')).some(l => /10\.50\./.test(l)), 'no card the map hides');
    // no way in drawn at all
    const none = viewOf([office(), comms(null)]);
    assert.ok(est(sh(jump, none, 'netstat -tn'))[0].includes(`${DROP}:4444`));
    // a locked way-in session on the way-in machine itself: its card is gone, so nothing names it
    const lockedDesk = { ...desk, session: { ...desk.session, locked: true } };
    const v2 = viewOf([{ ...office(), hosts: [lockedDesk] }, comms({ hostId: desk.id, locked: true })]);
    assert.ok(est(sh(jump, v2, 'netstat -tn'))[0].includes(`${DROP}:4444`));
});

test('the session route names the way in when that machine has a card there', () => {
    const other = { id: 'zq_other', kind: 'pc', host: 'WS-2', address: '10.40.0.21', services: [{ name: 'smb', port: 445 }], session: { displayName: 'Ana' } };
    const j = { ...jump, session: { username: 'mo', route: { from: other.id } } };
    const v = viewOf([{ ...office(), hosts: [desk, other] }, comms({ hostId: desk.id }, [j])]);
    // `other` has no card on Comms (the map draws Comms through the front desk only): the drawn way in is used
    const dcard = PV.linkCards(desk, v).find(c => c.netId === 'comms_net').address;
    assert.ok(sh(j, v, 'who').some(l => l.includes(`(${dcard})`)));
    assert.equal(PV.wayIn(j, v).hostId, desk.id);
    assert.equal(PV.wayIn(desk, v), null, 'a row on the player\'s own network is direct');
});

// ---------------------------------------------------------------------------------------------
// arp: only the machines the map already shows on this machine's networks
// ---------------------------------------------------------------------------------------------

test('Windows arp -a: one block per card, the map\'s machines on each, then broadcast and multicast; nothing hidden', () => {
    const peer = { id: 'zq_peer', kind: 'pc', host: 'WS-3', address: '10.40.0.33', services: [] };
    const hidden = { id: 'zq_hidden', kind: 'pc', host: 'secret', services: [] };
    const v = viewOf([{ ...office(), hosts: [desk, peer] }, comms(), plant(), { id: 'dark_net', name: 'Dark', range: '10.70.0.0/24', hosts: [hidden] }]);
    const card = PV.linkCards(desk, v).find(c => c.netId === 'comms_net').address;
    const out = sh(desk, v, 'arp -a');
    const ifaces = out.filter(l => l.startsWith('Interface: '));
    assert.equal(ifaces.length, 2, out.join('\n'));
    assert.match(ifaces[0], /^Interface: 10\.40\.0\.20 --- 0x[0-9a-f]+$/);
    assert.match(ifaces[1], new RegExp(`^Interface: ${card.replace(/\./g, '\\.')} --- 0x`));
    assert.ok(out.some(l => /^ {2}10\.40\.0\.33 +02-[0-9a-f]{2}(-[0-9a-f]{2}){4} +dynamic$/.test(l)), 'a machine on its own network');
    assert.ok(out.some(l => /^ {2}10\.50\.0\.5 +.*dynamic$/.test(l)), 'jump01 on the card\'s network');
    assert.ok(out.some(l => /^ {2}10\.40\.0\.255 +ff-ff-ff-ff-ff-ff +static$/.test(l)));
    assert.ok(!out.some(l => /10\.60\.|10\.70\./.test(l)), 'no network this machine is not on');
    assert.ok(!sh(desk, v, 'arp').some(l => l.includes('isn\'t part of this console')));
    assert.match(sh(desk, v, 'arp -d 10.40.0.33')[0], /leaves it out/);
    // the map draws no way in through it: no card, so only eth0 and nothing of that network
    const locked = viewOf([{ ...office(), hosts: [desk, peer] }, comms(null)]);
    const lo = sh(desk, locked, 'arp -a');
    assert.equal(lo.filter(l => l.startsWith('Interface: ')).length, 1);
    assert.ok(!lo.some(l => /10\.50\./.test(l)));
});

test('Linux arp, arp -n and arp -a list the same neighbours, on eth0 and each card', () => {
    const v = viewOf([office(), comms(), plant()]);
    const bsd = sh(jump, v, 'arp -a');
    assert.ok(bsd.some(l => /^\? \(10\.60\.0\.7\) at 02(:[0-9a-f]{2}){5} \[ether\] on eth1$/.test(l)), bsd.join('\n'));
    const dcard = PV.linkCards(desk, v).find(c => c.netId === 'comms_net').address;
    const dmac = PV.linkCards(desk, v).find(c => c.netId === 'comms_net').mac;
    assert.ok(bsd.includes(`? (${dcard}) at ${dmac} [ether] on eth0`), 'the way in, by the card its own ipconfig prints');
    assert.ok(!bsd.some(l => l.includes(DROP) || /10\.40\./.test(l)), 'not on the player\'s network');
    const table = sh(jump, v, 'arp -n');
    assert.equal(table[0], 'Address                  HWtype  HWaddress           Flags Mask            Iface');
    assert.equal(table.length - 1, bsd.length);
    assert.deepEqual(sh(jump, v, 'arp 10.60.0.7').length, 2);
    assert.match(sh(jump, v, 'arp 10.60.0.99')[0], /no entry/);
    assert.match(sh(jump, v, 'arp -z')[0], /^arp: invalid option -- 'z'$/);
});

test('the note about where the desktop is shows once per console, after dir or ls (live G1)', async () => {
    const T = await import(pathToFileURL(join(NV, 'network-view-terminal.js')));
    T._resetShells();
    const once = T.TerminalRenderer.prototype._deskNoteOnce;
    assert.equal(typeof once, 'function');
    const [deskNote, plainNote] = SH.SHELL_DESK_NOTES.map(t => [{ text: t, cls: 'note' }]);
    assert.match(deskNote[0].text, /^\(Desktop here holds the files/);
    const a = { _logKey: 'log_a' };
    assert.deepEqual(once.call(a, [[{ text: 'Desktop' }], deskNote]), [[{ text: 'Desktop' }], deskNote]);
    assert.deepEqual(once.call(a, [[{ text: 'Desktop' }], deskNote]), [[{ text: 'Desktop' }]], 'the second dir: no note');
    assert.deepEqual(once.call(a, [plainNote]), [], 'the other desktop note counts as the same note');
    assert.deepEqual(once.call({ _logKey: 'log_b' }, [deskNote, deskNote]), [deskNote], 'another console: once there too');
    T._resetShells();
    assert.deepEqual(once.call(a, [deskNote]), [deskNote], 'a fresh start shows it again');
    const src = (await import('node:fs')).readFileSync(join(NV, 'network-view-terminal.js'), 'utf8');
    assert.ok(src.includes('this._deskNoteOnce(this._pivotNoteOnce(out.lines))'), 'applied to every shell answer');
    T._resetShells();
});

test('a full ARP cache keeps the machines this one is connected to, then fills, listed by address', () => {
    const fill = (net) => Array.from({ length: 15 }, (_, i) => ({ id: `zq_f${net}_${i}`, kind: 'pc', host: `F${net}-${i}`, address: `10.${net}.0.${i + 2}`, services: [] }));
    const far = { ...vault, address: '10.60.0.250' };
    const v = viewOf([{ ...office(), hosts: [desk, ...fill(40)] }, comms(undefined, [jump, ...fill(50)]), plant(undefined, [far, ...fill(60)])]);
    const last = (a) => Number(a.split('.')[3]);
    const check = (row, iface, peer) => {
        const got = PV.arpNeighbours(row, v, null, PV.linkCards(row, v)).filter(x => x.iface === iface).map(x => x.address);
        assert.equal(got.length, PV.ARP_MAX);
        assert.ok(got.includes(peer), `${peer} not in ${got.join(' ')}`);
        assert.deepEqual(got.map(last), got.map(last).sort((a, b) => a - b), 'by address');
    };
    check(jump, 'eth1', far.address); // a session that came through it
    check(jump, 'eth0', PV.wayIn(jump, v).address); // its own way in
    check(desk, 'eth0', HA.playerAddress(v)); // the player's machine
});

test('an outgoing sign-in is owned by an ssh or mstsc.exe process; an attack hop stays with the shell', () => {
    // Linux: jump01 signs in to the vault
    const v = viewOf([office(), comms(), plant()]);
    const line = est(sh(jump, v, 'netstat -tnp')).find(l => l.includes('10.60.0.7:22'));
    const pid = /(\d+)\/ssh\b/.exec(line ?? '')?.[1];
    assert.ok(pid, line);
    assert.ok(sh(jump, v, 'ps -ef').some(l => l.split(/\s+/)[1] === pid && l.endsWith('ssh 10.60.0.7')), 'ps lists it');
    // the front desk's hop to jump01 is an attack: no client program
    assert.ok(!sh(desk, v, 'tasklist').some(l => l.startsWith('mstsc.exe')));

    // Windows: the front desk signs in to a PC behind it
    const pc = { id: 'zq_pc', kind: 'pc', host: 'WS-9', address: '10.50.0.9', services: [{ name: 'smb', port: 445 }], session: { displayName: 'Ana' } };
    const w = viewOf([office(), comms(undefined, [pc])]);
    const row = est(sh(desk, w, 'netstat -ano')).find(l => l.includes('10.50.0.9:3389'));
    const owner = row?.trim().split(/\s+/).pop();
    assert.ok(owner, 'the hop is listed');
    assert.ok(sh(desk, w, 'tasklist').some(l => l.startsWith('mstsc.exe ') && l.split(/\s+/)[1] === owner), 'tasklist lists it');

    // The program follows the port: a Windows PC reaches a Linux machine with ssh.exe
    const box = { id: 'zq_box', kind: 'server', host: 'box01', address: '10.50.0.9', services: [{ name: 'ssh', port: 22 }], session: { displayName: 'Ana' } };
    const x = viewOf([office(), comms(undefined, [box])]);
    const hop = est(sh(desk, x, 'netstat -ano')).find(l => l.includes('10.50.0.9:22'));
    const list = sh(desk, x, 'tasklist');
    assert.ok(list.some(l => l.startsWith('ssh.exe ') && l.split(/\s+/)[1] === hop?.trim().split(/\s+/).pop()), 'ssh.exe owns it');
    assert.ok(!list.some(l => l.startsWith('mstsc.exe')));
});

test('many sign-ins going out: every process number is used once', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ id: `zq_m${i}`, kind: 'server', host: `M${i}`, address: `10.50.0.${i + 20}`, services: [{ name: 'ssh', port: 22 }], session: { displayName: 'Ana' } }));
    const v = viewOf([office(), comms(undefined, many)]);
    const pids = est(sh(desk, v, 'netstat -ano')).filter(l => /10\.50\.0\.\d+:22\b/.test(l)).map(l => l.trim().split(/\s+/).pop());
    assert.equal(pids.length, 40);
    assert.equal(new Set(pids).size, 40);
});

test('a target listed on two networks: its end of the session is its address on the way in\'s network, as the way in sees it', () => {
    const j2 = { ...jump, address: '10.45.0.5' };
    const aaa = { id: 'aaa_net', name: 'AAA', range: '10.45.0.0/24', hosts: [j2], via: { hostId: 'zq_nowhere', locked: true } };
    const v = viewOf([office(), aaa, comms(undefined, [{ ...jump }])]);
    const card = PV.linkCards(desk, v).find(c => c.netId === 'comms_net').address;
    const jn = est(sh(j2, v, 'netstat -tn'));
    assert.equal(jn.length, 1, jn.join('\n'));
    const mine = /\s(10\.\d+\.0\.\d+):(\d+)\s/.exec(jn[0]);
    assert.ok(mine && mine[1] === '10.50.0.5', jn[0]);
    assert.ok(jn[0].includes(`${card}:4444`), jn[0]);
    const dn = est(sh(desk, v, 'netstat -an'));
    assert.ok(dn.some(l => l.includes(`${card}:4444`) && l.includes(`${mine[1]}:${mine[2]}`)), dn.join('\n'));
});
