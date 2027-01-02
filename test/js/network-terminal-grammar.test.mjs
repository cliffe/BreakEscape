// terminal-grammar.js (Ops S6 unit 09)
// Run with: node test/js/network-terminal-grammar.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { fixtureNames, loadFixture } from './support/network-view-harness.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../public/break_escape/js/minigames/network-view');
const file = join(dir, 'terminal-grammar.js');
const G = await import(pathToFileURL(file));
const C = await import(pathToFileURL(join(dir, 'view-controls.js')));
const D = await import(pathToFileURL(join(dir, 'cli-gen/defaults.js')));

const SHELL = Object.freeze({ prompt: 'shell', module: null, technique: null });
const MSF = Object.freeze({ prompt: 'msf', module: null, technique: null });
const clone = (v) => JSON.parse(JSON.stringify(v));

/** A fixture as the scene holds it: the first foothold with the body's held techniques. */
function viewOf(name) {
    const body = loadFixture(name);
    return { ...clone(body.footholds[0]), techniques: clone(body.techniques ?? body.footholds[0].techniques ?? {}) };
}
const offersFor = (view, jack = null) => C.offers(view, { unplugJack: jack });
const p = (line, view, offers, mode = SHELL) => G.parse(line, offers ?? offersFor(view), view, mode);
// A path several targets share loads with RHOSTS unset (as the real tool): this names the module's own target
const aim = (view, m) => (m.shared ? `; set RHOSTS ${G.hostAddress(view, m.row)}` : '');
const RHOSTS_REQUIRED = '[-] Msf::OptionValidateError One or more options failed to validate: RHOSTS.';
const sameOffer = (r, offer) => { assert.equal(r.kind, 'offer', JSON.stringify(r)); assert.deepEqual(r.offer, offer); };
// What a refusal says: the tool's lines, or our note where it is a sentence of our own
const msg = (r) => { assert.equal(r.kind, 'message', JSON.stringify(r)); return (r.lines.length ? r.lines : r.notes || []).join('\n'); };

// A hand-built view: one block, two hosts of one service each, one finding each
function build(rows, extra = {}) {
    return {
        id: 'jack_a', via: 'jack', network: { id: 'lab_net', name: 'Lab' }, hosts: rows,
        networks: [{ id: 'lab_net', name: 'Lab', route: 'up', via: null, hosts: rows, swept: true, ops: true, ...(extra.block || {}) }],
        techniques: extra.techniques ?? {}
    };
}
const svc = (name, port, extra = {}) => ({ name, label: name, port, product: 'Prod', version: '1', ...extra });
const finding = (host, service, alias, extra = {}) => ({ id: `${host}.${service}.${alias}x`, alias, hostId: host, service, class: 'unpatched', severity: 'high', summary: `Summary ${alias}.`, status: 'unconfirmed', ...extra });
const hostRow = (id, extra = {}) => ({ id, kind: 'device', name: id, scanned: true, services: [svc('web', 80)], findings: [], ...extra });

test('the module imports only the permitted modules and names no unsafe drawing', () => {
    const text = readFileSync(file, 'utf8');
    const imports = [...text.matchAll(/from\s+'([^']+)'/g)].map(m => m[1]).sort();
    assert.deepEqual(imports, ['./attack-fit.js', './attack-order.js', './cli-gen/defaults.js', './cli-gen/session-tools.js', './ops-model.js', './realism/index.js', './terminal-addresses.js', './view-controls.js', './view-texts.js']);
    assert.doesNotMatch(text, /\b(document|window|localStorage|fetch)\b|innerHTML|outerHTML|insertAdjacentHTML|\beval\b|new Function/);
});

test('GRAMMAR_TEXT is a frozen list holding every quoted answer', () => {
    assert.ok(Object.isFrozen(G.GRAMMAR_TEXT));
    for (const t of ['One action at a time.', 'One target at a time in this console.', "Pipes and redirects aren't part of this console.",
        'Still waiting for the last answer.', "Reading targets from a file isn't part of this console.",
        '-sn only finds hosts. Use nmap -sV <host> to list its services.', 'Versions are listed per host: nmap -sV <host>.',
        'Name a port with -p:', 'Select a module first: use <module>',
        'RHOSTS and RPORT come from the scan. Set them to another host or port to move the module there.', 'No such option in this console. Type show options.', 'Not part of this console. Type show options.',
        'Ignored by this console: <flag>', '<port> is a <protocol> port here.', 'There is no TECHNIQUE option: the module is the attack. Pick another with search and use.']) {
        assert.ok(G.GRAMMAR_TEXT.includes(t), t);
    }
});

// ---------------------------------------------------------------------------------------------
// The round trip
// ---------------------------------------------------------------------------------------------

test('round trip: every offer of every fixture parses back to itself, in both modes, with and without a mark', () => {
    let count = 0;
    for (const name of fixtureNames()) {
        const view = viewOf(name);
        const offers = offersFor(view, name === 'planted_box' ? 'jack_a' : null);
        for (const offer of offers) {
            const line = G.commandFor(offer, view);
            assert.equal(typeof line, 'string', `${name} ${offer.action}`);
            assert.ok(!line.includes(offer.ids.findingId ?? '\u0000'), 'the built finding id is never printed');
            for (const mode of [SHELL, MSF]) {
                // a framework line carries its own mark (msf >); the others may start with $
                for (const mark of line.startsWith('msf') ? [''] : ['', '$ ']) {
                    const r = G.parse(mark + line, offers, view, mode);
                    sameOffer(r, offer);
                    count++;
                }
            }
        }
    }
    assert.ok(count > 100);
});

test('commandFor: the table of the brief', () => {
    const view = viewOf('swept_hosts');
    const offers = offersFor(view);
    const by = (a, id) => offers.find(o => o.action === a && (o.ids.hostId === id));
    const at = (id) => G.hostAddress(view, id);
    assert.match(at('print02'), /^10\.\d+\.\d+\.1\d\d$/);
    assert.equal(G.commandFor(by('scan', 'print02'), view), `nmap -sV ${at('print02')}`);
    assert.equal(G.commandFor(by('check', 'print01'), view), `nmap -sV --script vuln -p 80 ${at('print01')}`);
    assert.equal(G.commandFor(by('sign-in', 'desk_pc'), view), `signin ${at('desk_pc')}`);
    const disc = viewOf('discovery_unswept');
    assert.match(G.commandFor(offersFor(disc)[0], disc), /^nmap -sn 10\.\d+\.\d+\.0\/24$/);
    disc.networks[0].range = '10.0.0.0/24';
    assert.equal(G.commandFor(offersFor(disc)[0], disc), 'nmap -sn 10.0.0.0/24');
    const sh = viewOf('shares');
    const so = offersFor(sh);
    assert.equal(G.commandFor(so.find(o => o.action === 'open'), sh), 'open open_share');
    assert.match(G.commandFor(so.find(o => o.action === 'observe'), sh), /^look \d+\.\d+\.\d+\.\d+$/);
    const pb = viewOf('planted_box');
    assert.equal(G.commandFor(offersFor(pb, 'jack_a')[0], pb), 'unplug');
    const tq = viewOf('techniques');
    const to = offersFor(tq);
    const use = to.find(o => o.action === 'use' && o.ids.techniqueId === 'phish');
    const m = G.modulesOf(tq).find(x => x.findingId === use.ids.findingId && x.attackId === 'phish');
    // A path, never a number; a path another target shares carries set RHOSTS
    assert.match(G.commandFor(use, tq), new RegExp(`^msf > use ${m.module.replace(/[/.]/g, '\\$&')}(; set RHOSTS \\S+)?; run$`));
    const tu = viewOf('techniques_unconfirmed');
    // A path (with RHOSTS where it is shared), or the game verb where two findings share the path on one port
    assert.match(G.commandFor(offersFor(tu).find(o => o.action === 'confirm'), tu), /^(msf > use \S+(; set R(HOSTS|PORT) \S+)*; check|confirm f\d+)$/);
    const udp = build([hostRow('dns1', { services: [svc('dns', 53, { cli: { protocol: 'udp' } })] })]);
    assert.equal(G.commandFor(offersFor(udp).find(o => o.action === 'check'), udp), `nmap -sV --script vuln -sU -p 53 ${G.hostAddress(udp, 'dns1')}`);
});

// ---------------------------------------------------------------------------------------------
// Verbs, forgiving input, answers
// ---------------------------------------------------------------------------------------------

test('game verbs give the same offer as the scanner form', () => {
    const view = viewOf('swept_hosts');
    const offers = offersFor(view);
    const scan = offers.find(o => o.action === 'scan' && o.ids.hostId === 'print02');
    sameOffer(p('scan print02', view), scan);
    sameOffer(p('nmap -sV print02', view), scan);
    sameOffer(p('nmap print02', view), scan);
    const check = offers.find(o => o.action === 'check');
    sameOffer(p('check print01 web', view), check);
    sameOffer(p('check print01 80', view), check);
    sameOffer(p('check print01', view), check);
    sameOffer(p('nmap --script vuln -p 80 print01', view), check);
    sameOffer(p('nmap -sV --script=vuln print01', view), check);
    const signin = offers.find(o => o.action === 'sign-in');
    for (const v of ['signin', 'login', 'connect']) sameOffer(p(`${v} desk_pc`, view), signin);
});

test('check and run give the same offers as confirm and use', () => {
    const view = viewOf('techniques_unconfirmed');
    const offers = offersFor(view);
    const confirm = offers.find(o => o.action === 'confirm');
    const alias = confirm.ids.findingId && G.modulesOf(view).find(m => m.findingId === confirm.ids.findingId).alias;
    const first = G.allModules(view).find(m => m.alias === alias);
    sameOffer(p(`confirm ${alias}`, view), confirm);
    sameOffer(p(`msf > use ${first.module}${aim(view, first)}; check`, view), confirm);
    sameOffer(p('check', view, offers, { prompt: 'msf', module: confirm.ids.findingId, technique: 'phish' }), confirm);
    const use = offers.find(o => o.action === 'use' && o.ids.findingId === confirm.ids.findingId && o.ids.techniqueId === 'phish');
    sameOffer(p(`use phish on ${alias}`, view), use);
    sameOffer(p(`use phish ${alias}`, view), use);
    sameOffer(p(`run phish on ${alias}`, view), use);
    for (const verb of ['run', 'exploit']) {
        sameOffer(p(verb, view, offers, { prompt: 'msf', module: confirm.ids.findingId, technique: 'phish' }), use);
    }
});

test('case and extra spaces are ignored; a short verb is refused with a suggestion; a target prefix works when unique', () => {
    const view = viewOf('techniques');
    // web beside web01
    const offers = offersFor(view);
    sameOffer(p('  CHECK   WEB   ', view), offers.find(o => o.action === 'check' && o.ids.hostId === 'web'));
    // bash runs no short form of a command: our note names the one meant
    assert.equal(msg(p('chec web01', view)), 'bash: chec: command not found');
    assert.deepEqual(p('chec web01', view).after, ['Did you mean check? Game commands: help game']);
    sameOffer(p('check web01 w', view), offers.find(o => o.action === 'check' && o.ids.hostId === 'web01'));
    // f1 beside f10: exact first
    const f = viewOf('alias_out_of_order');
    const fo = offersFor(f);
    const aliasOf = (id) => G.modulesOf(f).find(m => m.findingId === id).alias;
    const c1 = fo.find(o => o.action === 'confirm' && aliasOf(o.ids.findingId) === 'f1');
    sameOffer(p('confirm f1', f), c1);
    assert.equal(msg(p('conf f1', f)), 'bash: conf: command not found');
    // f2 is the only unconfirmed beside f1; f is ambiguous
    assert.match(msg(p('confirm f', f)), /Could be: f1, f2|Could be: f2, f1/);
    // a short verb that fits several: all are named, none is run
    assert.equal(msg(p('s', f)), 'bash: s: command not found');
    assert.deepEqual(p('s', f).after, ['Did you mean sweep, scan, signin or show? Game commands: help game']);
});

test('the server\'s alias resolves even when findings arrive out of alias order, and the built id is never accepted', () => {
    const view = viewOf('alias_out_of_order');
    const offers = offersFor(view);
    const f1 = view.hosts[0].findings.find(f => f.alias === 'f1');
    const f2 = view.hosts[0].findings.find(f => f.alias === 'f2');
    sameOffer(p('confirm f1', view), offers.find(o => o.action === 'confirm' && o.ids.findingId === f1.id));
    sameOffer(p('confirm f2', view), offers.find(o => o.action === 'confirm' && o.ids.findingId === f2.id));
    const built = p(`confirm ${f1.id}`, view);
    assert.equal(built.kind, 'message');
    assert.ok(!built.lines.join('\n').includes(f1.id));
    assert.deepEqual(built, p('confirm nothing_here', view));
});

test('unknown verb: the nearest verb; unlisted target: what the verb works on, whether or not the id exists', () => {
    const view = viewOf('swept_hosts');
    assert.equal(msg(p('scna print02', view)), 'bash: scna: command not found');
    assert.equal(msg(p('xyzzy', view)), msg(p('xyzzy', view)));
    const a = msg(p('scan nothere', view));
    assert.equal(a, `scan works on: ${G.hostAddress(view, 'desk_pc')}, ${G.hostAddress(view, 'print02')}`);
    // a scanned row scanned again prints its scan from the view
    const again = p('scan print01', view);
    assert.equal(again.kind, 'local');
    assert.equal(again.name, 'scan.listed');
    assert.equal(msg(p('look nothere', view)), 'look has nothing to work on here.');
});

test('a listed target with no offer answers the row\'s status text', () => {
    const rows = [
        hostRow('off01', { kind: 'pc', host: 'OFF-01', remoteSignIn: false, scanned: false, services: undefined }),
        hostRow('dead01', { responding: false, scanned: false }),
        hostRow('web02', { scanned: true })
    ];
    const view = build(rows);
    const offers = offersFor(view);
    assert.equal(msg(p('signin off01', view, offers)), 'Remote sign-in off');
    assert.equal(msg(p('scan dead01', view, offers)), 'Powered down');
    assert.equal(msg(p('check dead01', view, offers)), 'Powered down');
    // nmap's own host-down report, drawn without asking
    assert.deepEqual(p('nmap -sV dead01', view, offers), { kind: 'local', name: 'nmap.error', args: { kind: 'down' } });
    // a block with no route
    const down = build([hostRow('far01', { scanned: false })]);
    down.networks.push({ id: 'far_net', name: 'Far', route: 'down', via: null, hosts: [hostRow('far02', { scanned: false })] });
    assert.equal(msg(p('scan far02', down)), 'No route');
    assert.equal(msg(p('sweep far_net', down)), 'No route');
    // a locked share
    const sh = viewOf('shares');
    assert.match(msg(p('open locked_share', sh)), /Needs an account with access/);
    assert.match(msg(p('look locked_share', sh)), /Needs an account with access/);
    // the name `show` prints reads too, whatever its case
    assert.match(msg(p('look Locked-Share', sh)), /Needs an account with access/);
    assert.match(msg(p('open Locked-Share', sh)), /Needs an account with access/);
    assert.equal(p('open Open-Share', sh).kind, 'offer');
    assert.equal(msg(p('look Open-Share', sh)), 'Use open open_share for that.');
    // a settled finding
    const f = viewOf('findings_states');
    const listed = [...f.hosts, ...f.networks.flatMap(n => n.hosts)].flatMap(h => h.findings ?? []);
    const confirmed = listed.find(x => x.status === 'confirmed');
    // a confirmed finding checked again prints its answer again from the view (terminal-format.js check.again), nothing sent
    assert.deepEqual(p(`confirm ${confirmed.alias}`, f), { kind: 'local', name: 'check.again', args: { findingId: confirmed.id } });
    // a false one too (FIX_L2 G): its first answer again, nothing sent
    const falsy = listed.find(x => x.status === 'false');
    assert.deepEqual(p(`confirm ${falsy.alias}`, f), { kind: 'local', name: 'check.again', args: { findingId: falsy.id } });
});

test('a pending offer answers that it is waiting', () => {
    const view = viewOf('swept_hosts');
    const offers = C.offers(view, { pending: new Set(['scan:print02']) });
    assert.equal(msg(p('scan print02', view, offers)), 'Still waiting for the last answer.');
    assert.equal(msg(p('nmap -sV print02', view, offers)), 'Still waiting for the last answer.');
});

test('operand counts', () => {
    const view = viewOf('swept_hosts');
    // Two different listed targets: one target at a time
    const [host, other] = view.hosts.filter(r => r.id).map(r => r.id);
    for (const line of [`scan ${host} ${other}`, `nmap ${host} ${other}`, `sweep ${host} ${other}`, `check ${host} b ${other}`]) {
        assert.equal(msg(p(line, view)), 'One target at a time in this console.', line);
    }
    // Any other leftover word is named, in the note class, and nothing is sent
    for (const line of ['scan a b', 'signin a b', 'open a b', 'look a b', 'unplug x', 'sweep a b', 'confirm a b', 'check a b c', 'exit now', 'clear x', 'panels x', 'nmap a b', 'use a on b c']) {
        const r = p(line, view);
        assert.equal(r.kind, 'message', line);
        assert.deepEqual(r.lines, [], line);
        assert.match(r.notes[0], /^Nothing was sent\. Not read here: \S/, line);
        assert.doesNotMatch(r.notes.join(' '), /One target/, line);
    }
    const msfSel = { prompt: 'msf', module: null, technique: null };
    // With no module loaded, run is not a command yet, whatever follows it
    const bare = p('run now', view, undefined, msfSel);
    assert.equal(bare.kind, 'message');
    assert.equal(bare.offer, undefined);
    assert.equal(bare.lines[0], '[-] Unknown command: run. Run the help command for more details.');
    assert.match(p('hosts extra', view, undefined, msfSel).notes[0], /Not read here: extra$/);
});

// ---------------------------------------------------------------------------------------------
// Sweep
// ---------------------------------------------------------------------------------------------

test('sweep: the one block, a named block, and a block with no sweep on offer', () => {
    const view = viewOf('discovery_unswept');
    const offers = offersFor(view);
    sameOffer(p('sweep', view), offers[0]);
    sameOffer(p('sweep lab_net', view), offers[0]);
    sameOffer(p('nmap -sn lab_net', view), offers[0]);
    const ranged = clone(view);
    ranged.networks[0].range = '10.20.0.0/24';
    const ro = offersFor(ranged);
    sameOffer(p('nmap -sn 10.20.0.0/24', ranged), ro[0]);
    sameOffer(p('sweep 10.20.0.0/24', ranged), ro[0]);
    // addresses and ranges match whole only
    assert.equal(msg(p('sweep 10.20.0', ranged)), 'sweep works on: 10.20.0.0/24');

    const swept = viewOf('swept_hosts');
    for (const line of ['sweep lab_net', 'sweep', 'nmap -sn lab_net', 'nmap lab_net']) {
        const r = p(line, swept);
        assert.equal(r.kind, 'local', line);
        assert.equal(r.name, 'sweep.listed');
        assert.equal(r.args.networkId, 'lab_net');
        assert.ok(Array.isArray(r.args.rows) && r.args.rows.length === 3);
    }
});

test('sweep with several blocks on offer asks which', () => {
    const view = viewOf('discovery_unswept');
    view.networks.push({ id: 'other_net', name: 'Other', route: 'up', via: null, hosts: [], swept: false });
    const offers = offersFor(view);
    assert.match(msg(p('sweep', view, offers)), /^Name a network: 10\.\d+\.\d+\.0\/24, 10\.\d+\.\d+\.0\/24$/);
});

// ---------------------------------------------------------------------------------------------
// The scanner form
// ---------------------------------------------------------------------------------------------

test('scanner form: notes, value flags, known flags, and the answers', () => {
    const view = viewOf('swept_hosts');
    const offers = offersFor(view);
    const scan = offers.find(o => o.action === 'scan' && o.ids.hostId === 'print02');
    const r = G.parse('nmap -sS -T4 -Pn -n -v -vv -sC -A -O -oN out.txt --top-ports 20 --min-rate 5 --max-retries 2 -e eth0 print02', offers, view, SHELL);
    sameOffer(r, scan);
    assert.deepEqual(r.notes, []);
    const ignored = G.parse('nmap --reason -d print02', offers, view, SHELL);
    sameOffer(ignored, scan);
    assert.deepEqual(ignored.notes, ['Ignored by this console: --reason', 'Ignored by this console: -d']);
    assert.equal(msg(p('nmap -iL targets.txt', view)), "Reading targets from a file isn't part of this console.");
    assert.equal(msg(p('nmap -sn print02', view)), '-sn only finds hosts. Use nmap -sV <host> to list its services.');
    const withP = G.parse('nmap -sV -p 80 print02', offers, view, SHELL);
    sameOffer(withP, scan);
    assert.deepEqual(withP.notes, []);
    // the typed port list goes with the offer, for the scanner's port table; no -p: null
    assert.deepEqual(withP.typed, { ports: '80', versions: true });
    assert.deepEqual(G.parse('nmap -p1-1024 print02', offers, view, SHELL).typed, { ports: '1-1024', versions: false });
    assert.equal(G.parse('nmap -A print02', offers, view, SHELL).typed.versions, true);
    assert.equal(G.parse('nmap print02', offers, view, SHELL).typed.ports, null);
    assert.equal(G.parse('nmap -sU -p 161 print02', offers, view, SHELL).typed.ports, 'U:161');
    // the game verb is not a typed scanner line
    assert.equal(G.parse('scan print02', offers, view, SHELL).typed, undefined);
    // a value flag's value is never the target
    sameOffer(p('nmap -oN print02 print02', view), scan);
    // network targets
    const disc = viewOf('discovery_unswept');
    const sw = G.parse('nmap -sS lab_net', offersFor(disc), disc, SHELL);
    sameOffer(sw, offersFor(disc)[0]);
    assert.deepEqual(sw.notes, ['Versions are listed per host: nmap -sV <host>.']);
    // -sV on a network: the range version scan (cli-gen/range-scan.js), nothing sent by the grammar
    const ranged = G.parse('nmap -sV lab_net', offersFor(disc), disc, SHELL);
    assert.equal(ranged.name, 'nmap.range');
    assert.equal(ranged.args.networkId, 'lab_net');
    assert.deepEqual(G.parse('nmap -sn lab_net', offersFor(disc), disc, SHELL).notes, []);
    // -p on a network: still the sweep, with one note that it scans no ports
    const ported = G.parse('nmap -p 80 lab_net', offersFor(disc), disc, SHELL);
    sameOffer(ported, offersFor(disc)[0]);
    assert.deepEqual(ported.notes, ['A sweep does not scan ports, so -p was ignored. For ports, name one machine: nmap -p <ports> <host>.']);
});

test('scanner form: a line nmap refuses is drawn here, one answer per kind, and nothing is sent', () => {
    const view = build([hostRow('srv1', { scanned: false, services: undefined }), hostRow('dead01', { responding: false, scanned: false })]);
    const offers = offersFor(view);
    const bad = (line, args) => {
        const r = p(line, view, offers);
        assert.equal(r.offer, undefined, line);
        assert.deepEqual([r.kind, r.name, r.args], ['local', 'nmap.error', args], line);
    };
    bad('nmap --badflag srv1', { kind: 'flag', flag: '--badflag' });
    bad('nmap -z srv1', { kind: 'flag', flag: '-z' });
    bad('nmap -p', { kind: 'missing', flag: '-p' });
    bad('nmap -sV', { kind: 'noTarget' });
    bad('nmap frobbox', { kind: 'name', name: 'frobbox', machines: ['srv1.lab.lan', 'dead01.lab.lan'] });
    bad('nmap -p abc srv1', { kind: 'ports', value: 'abc' });
    bad('nmap dead01', { kind: 'down' });
});

test('scanner form: the check names its service by port', () => {
    const rows = [hostRow('multi', { services: [svc('web', 80), svc('ssh', 22)] })];
    const view = build(rows);
    const offers = offersFor(view);
    assert.equal(offers.filter(o => o.action === 'check').length, 2);
    const web = offers.find(o => o.action === 'check' && o.ids.service === 'web');
    sameOffer(p('nmap --script vuln -p 80 multi', view, offers), web);
    assert.equal(msg(p('nmap --script vuln multi', view, offers)), 'Name a port with -p: 80, 22');
    assert.equal(msg(p('nmap --script vuln -p 99 multi', view, offers)), 'Name a port with -p: 80, 22');
    // a protocol that disagrees: the check still goes, with a note
    const r = G.parse('nmap --script vuln -sU -p 80 multi', offers, view, SHELL);
    sameOffer(r, web);
    assert.deepEqual(r.notes, ['80 is a tcp port here.']);
    const udp = build([hostRow('dns1', { services: [svc('dns', 53, { cli: { protocol: 'udp' } })] })]);
    const ur = G.parse('nmap --script vuln -p 53 dns1', offersFor(udp), udp, SHELL);
    assert.deepEqual(ur.notes, ['53 is a udp port here.']);
    assert.deepEqual(G.parse('nmap --script vuln -sU -p 53 dns1', offersFor(udp), udp, SHELL).notes, []);
    // game form names the service
    assert.match(msg(p('check multi', view, offers)), /^Name a service or port: web \(80\), ssh \(22\)$/);
    sameOffer(p('check multi ssh', view, offers), offers.find(o => o.ids.service === 'ssh'));
    sameOffer(p('check multi 22', view, offers), offers.find(o => o.ids.service === 'ssh'));
});

test('an address names its host, exactly only', () => {
    const rows = [hostRow('srv1', { address: '10.1.2.3', scanned: false, services: undefined })];
    const view = build(rows);
    const offers = offersFor(view);
    const scan = offers.find(o => o.action === 'scan');
    sameOffer(p('nmap -sV 10.1.2.3', view, offers), scan);
    sameOffer(p('scan 10.1.2.3', view, offers), scan);
    assert.match(msg(p('scan 10.1.2', view, offers)), /^scan works on: 10\.1\.2\.3$/);
});

// ---------------------------------------------------------------------------------------------
// Both-matches answers
// ---------------------------------------------------------------------------------------------

test('hand-built fixtures: two services on one port, one address on two hosts, a network id equal to a host id', () => {
    const same = build([hostRow('dup', { services: [svc('web', 80), svc('alt', 80)] })]);
    const so = offersFor(same);
    for (const line of ['nmap --script vuln -p 80 dup', 'check dup 80']) {
        const r = p(line, same, so);
        assert.equal(r.kind, 'message', line);
        assert.match(r.lines[0], /^More than one matches: /);
    }
    const addr = build([hostRow('h1', { address: '10.9.9.9', scanned: false, services: undefined }), hostRow('h2', { address: '10.9.9.9', scanned: false, services: undefined })]);
    const ao = offersFor(addr);
    const both = `More than one matches: scan ${G.hostDnsName(addr, 'h1')}, scan ${G.hostDnsName(addr, 'h2')}`;
    assert.equal(msg(p('scan 10.9.9.9', addr, ao)), both);
    assert.equal(msg(p('nmap 10.9.9.9', addr, ao)), both);
    const clash = build([hostRow('lab_net', { scanned: false, services: undefined })], { block: { swept: false } });
    const co = offersFor(clash);
    assert.equal(co.filter(o => o.action === 'sweep' || o.action === 'scan').length, 2);
    const r = p('nmap lab_net', clash, co);
    assert.equal(r.kind, 'message');
    assert.equal(r.lines[0].replace(/10\.\d+\.\d+\.0\/24/, 'RANGE'), `More than one matches: sweep RANGE, scan ${G.hostDnsName(clash, 'lab_net')}`);
    // each game verb still works alone
    sameOffer(p('sweep lab_net', clash, co), co.find(o => o.action === 'sweep'));
    sameOffer(p('scan lab_net', clash, co), co.find(o => o.action === 'scan'));
});

// ---------------------------------------------------------------------------------------------
// Line rules
// ---------------------------------------------------------------------------------------------

test('line rules: ; splits, one request per line, a failing command stops the rest, pipes, empty', () => {
    const view = viewOf('swept_hosts');
    const offers = offersFor(view);
    assert.equal(msg(p('scan print02; signin desk_pc', view, offers)), 'One action at a time.');
    assert.equal(msg(p('scan print02; scan print02', view, offers)), 'One action at a time.');
    // a local before an offer
    const r = p('help; scan print02', view, offers);
    sameOffer(r, offers.find(o => o.action === 'scan' && o.ids.hostId === 'print02'));
    assert.equal(r.before[0].name, 'help');
    // a failing command stops the rest
    assert.equal(msg(p('look nothere; scan print02', view, offers)), 'look has nothing to work on here.');
    // locals only
    const l = p('help; show', view, offers);
    assert.equal(l.kind, 'local');
    assert.equal(l.name, 'show');
    assert.equal(l.before[0].name, 'help');
    for (const line of ['scan a | cat', 'show > out', 'show >> out', 'show < in', 'help |']) {
        assert.equal(msg(p(line, view, offers)), "Pipes and redirects aren't part of this console.", line);
    }
    assert.deepEqual(p('', view, offers), { kind: 'message', lines: [] });
    assert.deepEqual(p('   ;  ; ', view, offers), { kind: 'message', lines: [] });
});

test('the local verbs and their names', () => {
    const view = viewOf('techniques');
    const offers = offersFor(view);
    assert.deepEqual(p('help', view, offers), { kind: 'local', name: 'help', args: { verb: null } });
    assert.deepEqual(p('help scan', view, offers), { kind: 'local', name: 'help', args: { verb: 'scan' } });
    assert.deepEqual(p('help nmap', view, offers), { kind: 'local', name: 'help', args: { verb: 'nmap' } });
    for (const w of ['show', 'ls']) assert.deepEqual(p(w, view, offers), { kind: 'local', name: 'show', args: {} });
    assert.deepEqual(p('clear', view, offers), { kind: 'local', name: 'clear', args: {} });
    assert.deepEqual(p('panels', view, offers), { kind: 'local', name: 'panels', args: {} });
    for (const w of ['exit', 'quit']) assert.deepEqual(p(w, view, offers), { kind: 'local', name: 'exit', args: {} });
    assert.deepEqual(p('msfconsole', view, offers), { kind: 'local', name: 'msfconsole', args: {}, mode: { ...MSF, session: null, opts: {} } });
    assert.equal(msg(p('help bogus', view, offers)).startsWith('bash: bogus: command not found'), true);
});

// ---------------------------------------------------------------------------------------------
// The framework form
// ---------------------------------------------------------------------------------------------

test('framework: use, set, unset, back, exit, sessions, search, info, show options', () => {
    const view = viewOf('techniques');
    const offers = offersFor(view);
    const mods = G.modulesOf(view);
    assert.deepEqual(mods.map(m => m.number), [0, 1], 'numbered from 0, as msfconsole search numbers them');
    const m1 = mods[0];
    const u = p(`use ${m1.number}`, view, offers, MSF);
    // A path several targets share loads the first listed, as the real tool loads one module; set RHOSTS moves it
    assert.deepEqual(p(`use ${m1.module}`, view, offers, MSF).args, u.args);
    assert.equal(u.name, 'msf.use');
    assert.deepEqual(u.args, { findingId: m1.findingId, alias: m1.alias, attackId: m1.attackId, module: m1.module, number: m1.number });
    assert.deepEqual([u.mode.prompt, u.mode.module, u.mode.technique], ['msf', m1.findingId, m1.attackId]);
    // by search number; an alias with one module listed loads it, and with two asks for the number
    assert.deepEqual(p(`use ${m1.alias}`, view, offers, MSF).args, u.args);
    const every = p('search all', view, offers, MSF).mode;
    assert.match(msg(p(`use ${m1.alias}`, view, offers, every)), /number/i);
    assert.deepEqual(p('use 0', view, offers, MSF).args, u.args);
    assert.equal(p('use 1', view, offers, MSF).args.number, 1);
    assert.equal(msg(p('use nothing', view, offers, MSF)), '[-] Failed to load module: nothing');
    // a search that matched nothing: use <n> says that number is not listed, in a note after the tool's line
    const none = p('search zzzz', view, offers, MSF).mode;
    const bad = p('use 0', view, offers, none);
    assert.deepEqual(bad.lines, ['[-] Failed to load module: 0']);
    assert.deepEqual(bad.after, ['The last search listed no module 0. Type search to list the modules.']);
    assert.match(msg(p(`use ${m1.findingId}`, view, offers, MSF)), /^\[-\] Failed to load module: /);
    assert.equal(msg(p('use', view, offers, MSF)), 'Select a module first: use <module>');

    const sel = u.mode;
    assert.match(msg(p('set TECHNIQUE phish', view, offers, sel)), /module is the attack/i);
    assert.match(msg(p('set RHOSTS 192.0.2.4', view, offers, sel)), /^No host 192\.0\.2\.4 is listed\./);
    assert.equal(p('set LHOST x', view, offers, sel).args.warning, '[!] Unknown datastore option: LHOST.');
    assert.equal(msg(p('show payloads', view, offers, sel)), 'Payloads are chosen for you here. In a module, type run.');
    assert.equal(msg(p('show', view, offers, sel)), 'Not part of this console. Type show options.');
    assert.equal(p('show options', view, offers, sel).name, 'msf.options');
    assert.equal(p('info', view, offers, sel).name, 'msf.info');
    assert.deepEqual(p('sessions', view, offers, sel), { kind: 'local', name: 'msf.sessions', args: {} });
    // search keeps the module and records the rows it printed, which `use <n>` now reads
    const printed = G.modulesOf(view, 'web').map(m => [m.findingId, m.attackId]);
    assert.deepEqual(p('search web', view, offers, sel), { kind: 'local', name: 'msf.search', args: { word: 'web' }, mode: { ...sel, listing: printed } });
    assert.deepEqual(p('search', view, offers, sel).args, { word: '' });
    assert.equal(p('back', view, offers, sel).mode.module, null);
    for (const w of ['exit', 'quit']) assert.deepEqual(p(w, view, offers, sel), { kind: 'local', name: 'exit', args: {}, mode: { ...SHELL, session: null, opts: {} } });
});

test('framework: no module, no technique, and the game verbs still work', () => {
    const view = viewOf('techniques');
    const offers = offersFor(view);
    for (const w of ['check', 'run', 'exploit']) {
        assert.equal(msg(p(w, view, offers, MSF)), `[-] Unknown command: ${w}. Run the help command for more details.`, w);
    }
    assert.equal(msg(p('info', view, offers, MSF)), 'Select a module first: use <module>');
    assert.deepEqual(p('show options', view, offers, MSF), { kind: 'local', name: 'msf.options', args: {} });
    const m1 = G.modulesOf(view)[0];
    // with no attack held there are no modules, so nothing is selected
    const none = viewOf('plain');
    const bare = G.parse('run', [], { ...none, hosts: view.hosts, networks: view.networks, techniques: {} }, { prompt: 'msf', module: m1.findingId, technique: m1.attackId });
    assert.deepEqual(bare.after, ['You have no attacks yet.']);
    // the game verbs work in framework mode; help names both meanings of check
    const check = offers.find(o => o.action === 'check' && o.ids.hostId === 'web');
    sameOffer(p('nmap --script vuln -p 80 web', view, offers, MSF), check);
    assert.match(G.helpFor('check', SHELL).join(' '), /check <host>/);
    assert.match(G.helpFor('check', MSF).join(' '), /selected module/);
    assert.match(G.helpFor('check', SHELL).join(' '), /msfconsole/);
    assert.match(G.helpFor('check', MSF).join(' '), /Outside msfconsole/);
});

test('mode words: a leading $ reads in shell mode, msf > in framework mode against a module local to the line', () => {
    const view = viewOf('techniques');
    const offers = offersFor(view);
    const m1 = G.modulesOf(view)[0];
    const use = offers.find(o => o.action === 'use' && o.ids.findingId === m1.findingId && o.ids.techniqueId === 'phish');
    sameOffer(p(`msf > use ${m1.number}${aim(view, m1)}; run`, view, offers), use);
    sameOffer(p(`msf > use ${m1.number}${aim(view, m1)}; run`, view, offers, SHELL), use);
    sameOffer(p('$ use phish on ' + m1.alias, view, offers, MSF), use);
    // a prefixed line never changes the terminal's mode
    assert.equal('mode' in p(`msf > use ${m1.number}`, view, offers, SHELL), false);
    assert.equal(msg(p(`msf (nothing) > check`, view, offers)), '[-] Failed to load module: nothing');
    // a pasted prompt in the real form (type outside the brackets) selects its module, as the older form does
    const first = m1.module.indexOf('/');
    const real = `msf ${m1.module.slice(0, first)}(${m1.module.slice(first + 1)}) >`;
    if (m1.shared) {
        // A pasted prompt names a path, not a target: a shared one has RHOSTS unset, in either form
        assert.equal(msg(p(`${real} run`, view, offers, SHELL)), RHOSTS_REQUIRED);
        assert.equal(msg(p(`msf (${m1.module}) > run`, view, offers, SHELL)), RHOSTS_REQUIRED);
    } else {
        sameOffer(p(`${real} run`, view, offers, SHELL), p(`msf (${m1.module}) > run`, view, offers, SHELL).offer);
        sameOffer(p(`${real} run`, view, offers, SHELL), use);
    }
    sameOffer(p(`msf6 > use ${m1.number}${aim(view, m1)}; run`, view, offers, SHELL), use);
    assert.equal(msg(p(`msf exploit(nothing) > check`, view, offers)), '[-] Failed to load module: exploit/nothing');
    // an unprefixed line in framework mode keeps its changes
    const r = p(`use ${m1.number}${aim(view, m1)}; run`, view, offers, MSF);
    sameOffer(r, use);
    assert.deepEqual([r.mode.prompt, r.mode.module, r.mode.technique], ['msf', m1.findingId, m1.attackId]);
});

// ---------------------------------------------------------------------------------------------
// complete
// ---------------------------------------------------------------------------------------------

test('complete: verbs, targets and the longest common prefix', () => {
    const view = viewOf('swept_hosts');
    const offers = offersFor(view);
    const c = (line, mode = SHELL) => G.complete(line, offers, view, mode);
    assert.deepEqual(c('sca'), { completed: 'scan ', matches: ['scan'] });
    assert.deepEqual(c('si').matches, ['signin']);
    assert.deepEqual(c('s').matches.sort(), ['scan', 'show', 'signin', 'sweep']);
    assert.equal(c('s').completed, 's');
    // A letter completes DNS names, a digit or nothing the addresses; a row id is never offered
    const dns2 = G.hostDnsName(view, 'print02');
    const dns1 = G.hostDnsName(view, 'print01');
    assert.deepEqual(c(`scan ${dns2.slice(0, 3)}`).matches, [dns2]);
    assert.equal(c(`scan ${dns2.slice(0, 3)}`).completed, `scan ${dns2} `);
    assert.deepEqual(c(`check ${dns1.slice(0, 3)}`).matches, [dns1]);
    assert.deepEqual(c('scan ').matches.sort(), [G.hostAddress(view, 'print02'), G.hostAddress(view, 'desk_pc')].sort());
    assert.deepEqual(c('scan pri').matches, []);
    assert.deepEqual(c(`check ${G.hostAddress(view, 'print01')} w`).matches, ['web']);
    assert.deepEqual(c(`check ${dns1} w`).matches, ['web']);
    assert.deepEqual(c('scan nothing'), { completed: 'scan nothing', matches: [] });
    assert.deepEqual(c('help sw').matches, ['sweep']);
    assert.deepEqual(c('nmap -s').matches.slice(0, 3), ['-sC', '-sS', '-sT']);
    const tq = viewOf('techniques');
    const to = offersFor(tq);
    const cm = G.complete('use phi', to, tq, SHELL);
    assert.deepEqual(cm.matches, ['phish', 'phish_sms']);
    assert.equal(cm.completed, 'use phish');
    const picked = G.modulesOf(tq)[0];
    const sel = { prompt: 'msf', module: picked.findingId, technique: picked.attackId };
    const names = G.complete('set ', to, tq, sel).matches;
    assert.ok(names.includes('RHOSTS') && names.includes('RPORT') && !names.includes('TECHNIQUE'), names.join());
    assert.deepEqual(G.complete('show o', to, tq, MSF).matches, ['options']);
    assert.ok(G.complete('use ', to, tq, MSF).matches.some(m => m === G.modulesOf(tq)[0].module));
});

// ---------------------------------------------------------------------------------------------
// Hostile input
// ---------------------------------------------------------------------------------------------

test('hostile input returns no offer and never throws; a typed line never yields an offer outside the list', () => {
    const view = viewOf('techniques');
    const offers = offersFor(view);
    const lines = [
        '<img src=x onerror=alert(1)>', 'scan <script>', '"; DROP TABLE', '\u0000\u0001\u001b[31mscan web', 'scan\tweb\u0007',
        'x'.repeat(10000), `scan ${'a'.repeat(10000)}`, 'scan web '.repeat(2000), '‮scan web', ';;;;', '$', 'msf >', 'msf () >',
        'msf (', '{}', '__proto__', 'constructor', 'toString', 'scan __proto__', 'use constructor on toString', 'nmap -p', 'nmap --script',
        'nmap -', 'set', 'unset', 'help help help', 'use on on on', 'check ;', '|'
    ];
    for (const mode of [SHELL, MSF, { prompt: 'msf', module: 'nothing', technique: 'nothing' }, null, undefined, { prompt: 5 }]) {
        for (const line of lines) {
            let r;
            assert.doesNotThrow(() => { r = G.parse(line, offers, view, mode); }, line.slice(0, 20));
            if (r.kind === 'offer') assert.ok(offers.some(o => o === r.offer), `an offer outside the list: ${line.slice(0, 30)}`);
            if (/^x{100}|^scan a{100}|^scan web scan/.test(line)) assert.notEqual(r.kind, 'offer');
            assert.doesNotThrow(() => G.complete(line, offers, view, mode));
        }
    }
    for (const bad of [null, undefined, 5, {}, []]) {
        assert.doesNotThrow(() => G.parse('scan web', bad, bad, bad));
        assert.doesNotThrow(() => G.parse(bad, bad, bad, bad));
        assert.doesNotThrow(() => G.commandFor(bad, bad));
    }
    assert.equal(msg(p('x'.repeat(10000), view, offers)), 'That line is too long.');
    // the typed word is never echoed unsafely: a flag is cut and made printable
    const sw = viewOf('swept_hosts');
    const r = G.parse('nmap -\u202e' + 'z'.repeat(50) + ' print02', offersFor(sw), sw, SHELL);
    assert.equal(r.name, 'nmap.error');
    assert.match(r.args.flag, /^[ -~]{1,80}$/);
});

test('parse is pure: a second call gives an equal answer and the inputs are not changed', () => {
    const view = viewOf('techniques');
    const offers = offersFor(view);
    const before = JSON.stringify({ view, offers });
    for (const line of ['scan web', 'check web', 'msfconsole', 'help', 'use phish on f1', 'nmap -sV web']) {
        assert.deepEqual(G.parse(line, offers, view, SHELL), G.parse(line, offers, view, SHELL));
    }
    assert.equal(JSON.stringify({ view, offers }), before);
});

test('R1-C3: two findings with one authored module path, and two services on one port, still read back to their offers', () => {
    // the same weakness on two hosts: one authored module path, two aliases
    const rows = [
        hostRow('web1', { findings: [finding('web1', 'web', 'a1', { cli: { module: 'exploit/training/shared_flaw' } })] }),
        hostRow('web2', { findings: [finding('web2', 'web', 'b1', { cli: { module: 'exploit/training/shared_flaw' } })] })
    ];
    for (const r of rows) r.findings[0].cli = { module: 'exploit/training/shared_flaw' };
    const view = build(rows, { techniques: { tk: { id: 'tk', name: 'Tk', held: true } } });
    const offers = offersFor(view);
    const confirms = offers.filter(o => o.action === 'confirm');
    assert.equal(confirms.length, 2);
    for (const offer of confirms) sameOffer(p(G.commandFor(offer, view), view, offers), offer);
    assert.notEqual(G.commandFor(confirms[0], view), G.commandFor(confirms[1], view));
    // two services of one host on one port number, one of them udp
    const dual = build([hostRow('print01', { services: [svc('print', 80), svc('printu', 80, { cli: { protocol: 'udp' } })], findings: [] })]);
    const dOffers = offersFor(dual);
    const checks = dOffers.filter(o => o.action === 'check');
    assert.equal(checks.length, 2);
    for (const offer of checks) {
        const line = G.commandFor(offer, dual);
        sameOffer(p(line, dual, dOffers), offer);
    }
});

test('a short form of a move that ends the trip is refused at both prompts; whole verbs resolve as before', () => {
    const view = viewOf('planted_box');
    const offers = offersFor(view, 'jack_a');
    assert.ok(offers.some(o => o.action === 'unplug'), 'an unplug offer is present');
    const unplug = offers.find(o => o.action === 'unplug');
    const exitLocal = (r) => { assert.equal(r.kind, 'local', JSON.stringify(r)); assert.equal(r.name, 'exit'); };
    for (const mode of [SHELL, MSF]) {
        for (const [line, verb] of [['un', 'unplug'], ['unplu', 'unplug'], ['ex', 'exit'], ['q', 'exit'], ['qui', 'exit']]) {
            const r = p(line, view, offers, mode);
            // In the msf prompt `un` also fits unset: the framework's own command is the one suggested
            if (mode === MSF && line === 'un') { assert.equal(msg(r), '[-] Unknown command: un. Did you mean unset? Run the help command for more details.'); continue; }
            if (mode === SHELL) {
                assert.equal(msg(r), `bash: ${line}: command not found`, line);
                const where = verb === 'unplug' ? 'Game commands: help game' : 'Type help for the commands here.';
                assert.deepEqual(r.after, [`Did you mean ${verb}? ${where}`], line);
            } else if (verb === 'exit') {
                assert.equal(msg(r), `[-] Unknown command: ${line}. Did you mean exit? Run the help command for more details.`, line);
            } else {
                // A game verb is never suggested on the tool's own line
                assert.equal(msg(r), `[-] Unknown command: ${line}. Run the help command for more details.`, line);
            }
            const chained = p(`${line}; look`, view, offers, mode);
            assert.match([...chained.lines, ...(chained.after || [])].join('\n'), /Did you mean/);
        }
        for (const line of ['unplug', 'UNPLUG', '  unplug  ']) sameOffer(p(line, view, offers, mode), unplug);
        for (const line of ['exit', 'quit', 'EXIT', '  quit  ']) exitLocal(p(line, view, offers, mode));
    }
    assert.equal(G.complete('un', offers, view, SHELL).completed, 'unplug ');
});

test('use accepts the card name as well as its id, and a wrong word names the usable ones', () => {
    const view = viewOf('techniques_unconfirmed');
    const offers = offersFor(view);
    const use = offers.find(o => o.action === 'use' && o.ids.techniqueId === 'phish');
    const alias = G.modulesOf(view).find(m => m.findingId === use.ids.findingId).alias;
    const card = Object.values(view.techniques).length ? view.techniques.phish : null;
    assert.ok(card && card.name, 'fixture card has a name');
    sameOffer(p(`use ${card.name.toLowerCase()} on ${alias}`, view), use);
    sameOffer(p(`use ${card.name} ${alias}`, view), use);
    const stray = p(`use ${card.name} on ${alias} extra`, view);
    sameOffer(stray, use);
    assert.deepEqual(stray.notes, ['Ignored by this console: extra']);
    const wrong = msg(p(`use nonsense card on ${alias}`, view));
    assert.match(wrong, /Type one of these words: .*phish/);
});

test('plain use lists the usable words, and signin says the window is opening', () => {
    const view = viewOf('swept_hosts');
    const r = p('use', view);
    assert.equal(r.kind, 'message');
    assert.equal(r.lines[0], 'Use a held technique on a finding: use <technique> on <alias>');
    assert.match(r.lines[1], /^(Words you can use: |You have no attacks yet)/);
    const offers = C.offers(view);
    const so = offers.find(o => o.action === 'sign-in');
    if (so) {
        const sr = p(`signin ${so.ids.hostId}`, view, offers);
        assert.equal(sr.kind, 'offer');
        assert.deepEqual(sr.notes, [`Opening the sign-in screen for ${G.hostAddress(view, so.ids.hostId)}...`]);
        assert.deepEqual(p(`signin ${G.hostAddress(view, so.ids.hostId)}`, view, offers).offer, sr.offer);
    }
});

test('common options are ignored or work, and a wrong command says one thing to try', () => {
    const view = viewOf('swept_hosts');
    const run = (line, mode = { prompt: 'msf' }) => p(line, view, undefined, mode);
    for (const line of ['hosts -v', 'services -v', 'vulns -v -d']) {
        const r = run(line);
        assert.equal(r.kind, 'local', line);
        assert.match(r.notes[0], /^Ignored by this console: -/, line);
    }
    for (const line of ['msfconsole -q', 'msfconsole --quiet']) {
        const q = run(line, SHELL);
        assert.equal(q.notes, undefined, line);
        assert.deepEqual(q.args, { quiet: true }, line);
    }
    assert.deepEqual(run('msfconsole', SHELL).args, {});
    assert.equal(run('search type:exploit zzz').args.word, 'zzz');
    assert.equal(run('search name:zzz').args.word, 'zzz');
    assert.equal(run('show exploits').name, 'msf.search');
    assert.equal(run('show modules').name, 'msf.search');
    assert.equal(run('show sessions').name, 'msf.sessions');
    assert.equal(run('man search').name, 'help');
    assert.equal(run('?').name, 'help');
    assert.equal(run('search -h').args.verb, 'search');
    assert.equal(run('sudo hosts').name, 'msf.hosts');
    for (const line of ['search', 'exploit', 'set RHOSTS x', 'sessions']) {
        assert.match(msg(run(line, SHELL)), /works inside the framework console\. Type msfconsole first\.$/, line);
    }
    assert.match(msg(run('ping 192.0.2.1', SHELL)), /nmap -sn/);
    assert.equal(msg(run('frobnicate', SHELL)), 'bash: frobnicate: command not found');
    assert.match(msg(run('show options', SHELL)), /inside msfconsole/);
});

test('an option that takes no value is ignored; any other word refuses the line, and nothing is sent', () => {
    const view = viewOf('swept_hosts');
    const msf = { prompt: 'msf' };
    const run = (line, mode = msf) => p(line, view, undefined, mode);
    for (const line of ['exploit -j 10.20.0.13', 'run -z 10.20.0.13', 'run -x', 'run 10.20.0.13 -j', 'check -j web', 'hosts -x',
        'services -x', 'hosts -v; run -j 10.20.0.13']) {
        const r = run(line);
        assert.equal(r.kind, 'message', line);
        assert.equal(r.offer, undefined, line);
        assert.ok(r.notes.some(n => /^Nothing was sent\. Not read here: /.test(n)), line);
    }
    const long = run('exploit -j RHOSTS=10.20.0.13 10.20.0.250');
    assert.equal(long.notes[0], 'Ignored by this console: -j');
    assert.match(long.notes[1], /Not read here: 10\.20\.0\.250$/);
    // a refused command gets its error alone; a note from an earlier command on the line stays
    const bare = run('run -j');
    assert.equal(bare.kind, 'message');
    assert.deepEqual(bare.notes || [], []);
    assert.ok(run('hosts -v; sweep nowhere').notes.includes('Ignored by this console: -v'));
    // at the shell prompt the operands stay: no option is dropped, and nothing is said to be ignored
    const r = run('check -p 8080 10.20.0.12', SHELL);
    assert.equal(r.kind, 'message');
    assert.ok(!(r.notes || []).some(n => /^Ignored/.test(n)), JSON.stringify(r));
    assert.doesNotMatch(msg(r), /One target/, JSON.stringify(r));
    // a word exit does not take is named, not said to be ignored
    assert.deepEqual(run('exit -y', SHELL).notes, ['Nothing was sent. Not read here: -y', 'Type exit on its own.']);
});

// ---------------------------------------------------------------------------------------------
// Modules never sort by fit
// ---------------------------------------------------------------------------------------------

test('modules: the default list holds the matching attacks, the same with or without fits outside them and in every hint mode; every held one is usable by path', async () => {
    const F = await import(pathToFileURL(join(dir, 'cli-gen/framework-console.js')));
    // One attack a web service usually takes, one it never would (another product)
    const techniques = {
        a_fits: { name: 'Fits', worksOn: { class: 'default_creds' } },
        b_never: { name: 'Never', worksOn: { class: 'unpatched', product: 'OtherProd', versions: ['9'] } }
    };
    const rows = [
        hostRow('w1', { services: [svc('web', 80)], findings: [finding('w1', 'web', 'f1')] }),
        hostRow('w2', { services: [svc('web', 8080)], findings: [finding('w2', 'web', 'f2')] })
    ];
    const base = build(rows, { techniques });
    const variant = (fits, hints) => {
        const v = structuredClone(base);
        for (const r of v.networks[0].hosts) for (const f of r.findings) if (fits) f.fits = [fits];
        v.hosts = v.networks[0].hosts;
        if (hints) v.techniqueHints = hints;
        return v;
    };
    const shape = (v, listing = '') => G.modulesOf(v, listing).map(m => [m.number, m.alias, m.attackId, m.module, m.title, m.rank]);
    const plain = variant(null, null);
    const want = shape(plain);
    // One row per path, as the real tool lists a module once: f1 and f2 take the same module
    assert.deepEqual(want.map(r => [r[0], r[1], r[2]]), [[0, 'f1', 'a_fits']]);
    // search all: every module any search can list, the matching ones first as a word lists them
    assert.deepEqual(shape(plain, 'all').map(r => [r[0], r[1], r[2]]), [[0, 'f1', 'a_fits'], [1, 'f1', 'b_never']]);
    const text = (lines) => lines.map(l => l.map(s => s.text).join('')).join('\n');
    const searchText = text(F.search(plain, ''));
    const tab = G.complete('use ', offersFor(plain), plain, MSF).matches;
    for (const fits of [null, 'a_fits']) {
        for (const hints of [null, 'ask', 'show']) {
            const v = variant(fits, hints);
            const label = `fits ${fits} hints ${hints}`;
            assert.deepEqual(shape(v), want, label);
            assert.equal(text(F.search(v, '')), searchText, label);
            assert.deepEqual(G.complete('use ', offersFor(v), v, MSF).matches, tab, label);
            for (const m of G.modulesOf(v)) {
                const mode = p(`use ${m.number}`, v, offersFor(v), MSF).mode;
                const twin = G.modulesOf(plain)[m.number];
                const twinMode = p(`use ${twin.number}`, plain, offersFor(plain), MSF).mode;
                assert.equal(text(F.info(v, mode)), text(F.info(plain, twinMode)), `info ${label} #${m.number}`);
                assert.equal(text(F.showOptions(v, mode)), text(F.showOptions(plain, twinMode)), `options ${label} #${m.number}`);
            }
        }
    }
    // A fit the hint setting sends is listed even where it is no usual match; it is of the kind on show, so the other waits in search all
    assert.deepEqual(shape(variant('b_never', 'show')).map(r => [r[0], r[1], r[2]]), [[0, 'f1', 'b_never']]);
    assert.deepEqual(shape(variant('b_never', 'show'), 'all').map(r => [r[0], r[1], r[2]]), [[0, 'f1', 'b_never'], [1, 'f1', 'a_fits']]);
    // No search lists a module that search all leaves out, and the default list's note counts the rest of them
    for (const v of [plain, variant('b_never', 'show'), variant('a_fits', 'ask')]) {
        const every = new Set(G.modulesOf(v, 'all').map(m => m.module));
        for (const word of ['prod', 'never', 'fits', 'web', 'http', G.hostAddress(v, 'w2')]) {
            for (const m of G.modulesOf(v, word)) assert.ok(every.has(m.module), `search ${word} lists ${m.module}, search all must too`);
        }
        const shown = new Set(G.modulesOf(v).map(m => m.module));
        assert.equal(G.modulesCut(v), [...every].filter(x => !shown.has(x)).length, 'the note counts what search all adds');
    }
    // Tab completes every held module's path, listed or not; info completes as use does
    assert.deepEqual(tab, [...new Set(G.allModules(plain).map(m => m.module))].sort());
    assert.deepEqual(G.complete('info ', offersFor(plain), plain, MSF).matches, tab);
    assert.deepEqual(G.complete('info exploit/multi/http/prod_b', offersFor(plain), plain, MSF), G.complete('use exploit/multi/http/prod_b', offersFor(plain), plain, MSF).completed === 'use exploit/multi/http/prod_b_never '
        ? { completed: 'info exploit/multi/http/prod_b_never ', matches: ['exploit/multi/http/prod_b_never'] } : null);
    assert.deepEqual(G.complete('info 0', offersFor(plain), plain, MSF).matches, ['0']);
    // A shared path's row names no finding: it is loaded with RHOSTS unset
    assert.doesNotMatch(searchText, /\(f[12]\)/);
    assert.match(searchText, /1 more module matches\. Type search <word> or search all to list it\./, 'the one search all adds is counted');
    assert.deepEqual(G.complete('use 0', offersFor(plain), plain, MSF).matches, ['0']);
    assert.deepEqual(G.complete('use 1', offersFor(plain), plain, MSF).matches, []);
    // Not listed, still reachable: by path, and by number once a search with a word lists it (matching ones first)
    const never = G.allModules(plain).find(m => m.attackId === 'b_never' && m.alias === 'f1');
    assert.equal(never.matching, false);
    const picked = p(`use ${never.module}`, plain, offersFor(plain), MSF);
    assert.deepEqual([picked.mode.module, picked.mode.technique, picked.mode.opts], [never.findingId, 'b_never', { RHOSTS: '' }]);
    const s = p('search web', plain, offersFor(plain), MSF);
    assert.equal(s.name, 'msf.search');
    assert.deepEqual(s.mode.listing, G.modulesOf(plain, 'web').map(m => [m.findingId, m.attackId]));
    const listed = G.modulesOf(plain, 'web');
    assert.deepEqual(listed.map(m => m.number), listed.map((_, i) => i), 'numbered from 0 with no gaps');
    assert.deepEqual(listed.map(m => m.matching), [true, false], 'matching ones first');
    const n = listed.find(m => m.attackId === 'b_never' && m.alias === 'f1').number;
    const byNumber = p(`use ${n}`, plain, offersFor(plain), s.mode);
    assert.deepEqual([byNumber.mode.module, byNumber.mode.technique, byNumber.mode.listing], [never.findingId, 'b_never', s.mode.listing]);
    // The same number before the search reads the default list
    assert.match(msg(p(`use ${n}`, plain, offersFor(plain), MSF)), /Failed to load module/);
    assert.deepEqual(G.complete('use ', offersFor(plain), plain, s.mode).matches, tab);
    assert.deepEqual(G.complete('use 1', offersFor(plain), plain, s.mode).matches, ['1']);
    // search with no word goes back to the default list
    assert.deepEqual(p('search', plain, offersFor(plain), s.mode).mode.listing, G.modulesOf(plain).map(m => [m.findingId, m.attackId]));
});

test('search: the default list shows the first few per finding and says how many more match', async () => {
    const F = await import(pathToFileURL(join(dir, 'cli-gen/framework-console.js')));
    const techniques = {};
    for (const k of ['k1', 'k2', 'k3', 'k4', 'k5']) techniques[k] = { name: k, worksOn: { class: 'default_creds' } };
    const v = build([hostRow('w1', { services: [svc('web', 80)], findings: [finding('w1', 'web', 'f1')] })], { techniques });
    const text = (lines) => lines.map(l => l.map(s => s.text).join('')).join('\n');
    const def = F.search(v, '');
    assert.equal(G.modulesOf(v).length, 3);
    assert.equal(G.modulesOf(v, 'all').length, 5);
    const last = def[def.length - 1];
    assert.equal(last[0].cls, 'note', 'our own note, not the tool\'s wording');
    assert.match(text([last]), /^2 more modules match\. Type search <word> or search all to list them\.$/);
    assert.doesNotMatch(text(F.search(v, 'all')), /more module/);
    assert.equal(G.modulesCut(v), 2);
});

test('search: `use <n>` and Tab read the rows that were printed, whatever changes afterwards', () => {
    const techniques = {};
    for (const k of ['k1', 'k2', 'k3', 'k4', 'k5']) techniques[k] = { name: k, worksOn: { class: 'default_creds' } };
    const row = (id, alias, findings = true) => hostRow(id, { findings: findings ? [finding(id, 'web', alias)] : [] });
    const make = (rows, extra) => ({ ...build(rows, { techniques }), ...extra });
    const run = (line, v, mode = MSF) => p(line, v, offersFor(v), mode);
    const picked = (v, mode, n) => { const r = run(`use ${n}`, v, mode); return r.kind === 'message' ? msg(r) : [r.args.findingId, r.args.attackId]; };
    const unset = (v, mode, n) => run(`use ${n}`, v, mode).mode?.opts?.RHOSTS === '';

    // A finding appears on an earlier host after the search. The rows stand for paths, which both hosts now share:
    // the number still loads the attack printed, with RHOSTS unset, on the first of the path in finding order
    const before = make([row('w1', 'f1', false), row('w2', 'f2')]);
    const after = make([row('w1', 'f1'), row('w2', 'f2')]);
    const s = run('search all', before).mode;
    const f2 = G.allModules(before)[0].findingId;
    const f1 = G.allModules(after)[0].findingId;
    assert.deepEqual(picked(before, s, 0), [f2, 'k1']);
    assert.equal(unset(before, s, 0), false, 'one target: RHOSTS set');
    assert.deepEqual(picked(after, s, 0), [f1, 'k1']);
    assert.deepEqual(picked(after, s, 4), [f1, 'k5']);
    assert.equal(unset(after, s, 0), true, 'two targets: RHOSTS unset');
    assert.deepEqual(G.complete('use ', offersFor(after), after, s).matches.length > 0, true);
    assert.equal(G.complete('use 5', offersFor(after), after, s).matches.length, 0, 'no number past the printed table');

    // A host goes down: its rows are gone, and the others keep their numbers
    const far = (route) => {
        const v = build([row('w2', 'f2')], { techniques });
        v.networks.unshift({ id: 'far_net', name: 'Far', route, via: null, hosts: [row('w1', 'f1')], swept: true, ops: true });
        return v;
    };
    // (one row per path: the first host's rows stand for both, so with it gone the numbers go too, until a new search)
    const both = run('search all', far('up')).mode;
    assert.equal(both.listing.length, 5);
    assert.match(picked(far('down'), both, 0), /^\[-\] Failed to load module: /);
    assert.deepEqual(G.complete('use 0', offersFor(far('down')), far('down'), both).matches, []);
    assert.deepEqual(picked(far('down'), run('search all', far('down')).mode, 0), [f2, 'k1']);

    // A hint arrives after the search and would reorder the default list
    const plain = make([row('w1', 'f1')]);
    const hinted = make([hostRow('w1', { findings: [finding('w1', 'web', 'f1', { fits: ['k5'] })] })]);
    const d = run('search', plain).mode;
    assert.deepEqual(picked(hinted, d, 2), [G.allModules(plain)[0].findingId, 'k3']);

    // A new search replaces the list, even one that finds nothing
    const word = run('search f2', after, s).mode;
    assert.deepEqual(picked(after, word, 0), [f1, 'k1']);
    assert.equal(unset(after, word, 0), true, 'a search word picks no target');
    assert.match(picked(after, run('search nothing', after, word).mode, 0), /^\[-\] Failed to load module: /);
    // one line: the number is read from the table that line prints
    assert.deepEqual(run('search f1; use 0', after, s).mode.module, G.allModules(after)[0].findingId);
});

test('use <alias> and Tab reach a finding or module the last table left out', () => {
    const techniques = { a_fits: { name: 'Fits', worksOn: { class: 'default_creds' } }, b_never: { name: 'Never', worksOn: { class: 'unpatched', product: 'OtherProd', versions: ['9'] } } };
    const v = build([
        hostRow('w1', { services: [svc('web', 80)], findings: [finding('w1', 'web', 'f1')] }),
        hostRow('w2', { services: [svc('web', 80, { product: 'Second' })], findings: [finding('w2', 'web', 'f2')] })
    ], { techniques });
    const run = (line, mode = MSF) => p(line, v, offersFor(v), mode);
    const narrowed = run(`search ${G.hostAddress(v, 'w2')}`).mode;
    assert.deepEqual(G.modulesOf(v, G.hostAddress(v, 'w2')).map(m => m.alias).filter(a => a !== 'f2'), []);
    const r = run('use f1', narrowed);
    assert.deepEqual([r.name, r.args.alias, r.args.attackId], ['msf.use', 'f1', 'a_fits']);
    // Tab: paths from every held module, numbers from the last table only
    const paths = G.complete('use ', offersFor(v), v, narrowed).matches;
    assert.deepEqual(paths, [...new Set(G.allModules(v).map(m => m.module))].sort());
    assert.ok(G.modulesOf(v).length < G.allModules(v).length);
    assert.equal(G.complete('use 3', offersFor(v), v, MSF).matches.length, 0);
});

test('search: the more findings have matches, the fewer the default list shows of each', async () => {
    const F = await import(pathToFileURL(join(dir, 'cli-gen/framework-console.js')));
    const techniques = {};
    for (const k of ['k1', 'k2', 'k3', 'k4', 'k5']) techniques[k] = { name: k, worksOn: { class: 'default_creds' } };
    const make = (count, extra = {}) => build(Array.from({ length: count }, (_, i) =>
        hostRow(`w${i}`, { findings: [finding(`w${i}`, 'web', `f${i + 1}`, i === 0 ? extra : {})] })), { techniques });
    // Every finding takes the same five paths, and a path is listed once
    for (const [count, each] of [[1, 3], [4, 3], [5, 2], [8, 2], [9, 1], [12, 1]]) {
        const v = make(count);
        assert.equal(G.modulesOf(v).length, each, `${count} findings`);
        assert.equal(G.modulesCut(v), 5 - each, `${count} findings: left out`);
        assert.equal(G.modulesOf(v, 'all').length, 5);
        assert.equal(G.modulesOf(v, 'f1').filter(m => m.alias === 'f1').length, 5);
        const def = F.search(v, '');
        assert.equal(def[def.length - 1].map(s => s.text).join(''), `${5 - each} more modules match. Type search <word> or search all to list them.`);
    }
    // A served fit is shown even where only one of each is
    const fitted = G.modulesOf(make(9, { fits: ['k4'] })).filter(m => m.alias === 'f1').map(m => m.attackId);
    assert.deepEqual(fitted, ['k4']);
});

test('set RHOSTS to a host with several modules of the path moves the module as the real tool would, never asking for a number', () => {
    const mod = { cli: { module: 'exploit/training/shared_flaw' } };
    const rows = [
        hostRow('web1', { findings: [finding('web1', 'web', 'a1', mod)] }),
        hostRow('web2', { services: [svc('web', 80), svc('alt', 443)], findings: [finding('web2', 'web', 'b1', mod), finding('web2', 'web', 'b2', mod), finding('web2', 'alt', 'b3', mod)] }),
        hostRow('web3', { services: [svc('alt', 443)], findings: [finding('web3', 'alt', 'c1', mod)] })
    ];
    const view = build(rows, { techniques: { tk: { id: 'tk', name: 'Tk', held: true } } });
    const offers = offersFor(view);
    // (the listing shows the shared path once; the modules behind it, one per finding, are allModules)
    assert.equal(G.modulesOf(view, 'all').length, 1);
    const all = G.allModules(view);
    const start = all.find(m => m.row.id === 'web1');
    assert.ok(start, all.map(m => m.findingId).join());
    const sel = { prompt: 'msf', module: start.findingId, technique: start.attackId, session: null, opts: {} };
    // The same port is there (80): the first listed of the two on it
    const to2 = p('set RHOSTS web2', view, offers, sel);
    assert.equal(to2.kind, 'local', JSON.stringify(to2));
    const first80 = all.find(m => m.row.id === 'web2' && m.service.port === 80);
    assert.equal(to2.mode.module, first80.findingId);
    // No port 80 there: the first listed
    const to3 = p('set RHOSTS web3', view, offers, sel);
    assert.equal(to3.kind, 'local', JSON.stringify(to3));
    assert.equal(to3.mode.module, 'web3.alt.c1x');
    // RPORT on a host with two findings on that port: the one loaded stays if it is there, else the first listed
    const onB2 = { ...sel, module: 'web2.web.b2x' };
    assert.equal(p('set RPORT 80', view, offers, onB2).mode.module, 'web2.web.b2x');
    assert.equal(p('set RPORT 443', view, offers, onB2).mode.module, 'web2.alt.b3x');
    for (const line of ['set RHOSTS web2', 'set RHOSTS web3', 'set RPORT 80']) {
        const r = p(line, view, offers, sel);
        assert.ok(r.kind !== 'message' || !/Use its number/.test(r.lines.join('\n')), line);
    }
});

test('a password with ; or quotes is masked to its end, and its tail never runs', () => {
    const cases = {
        'signin 10.0.0.5 admin pa;ss': 'signin 10.0.0.5 ******** ********',
        'set PASSWORD ab;cd': 'set PASSWORD ********',
        'set PASSWORD=ab;cd': 'set PASSWORD=********',
        "set PASSWORD 'a;b'": 'set PASSWORD ********',
        "set PASSWORD 'a;b'; sweep": 'set PASSWORD ********; sweep',
        'setg SMBPass x;y': 'setg SMBPass ********',
        'run PASSWORD=a;b RHOSTS=x': 'run PASSWORD=********',
        'signin 10.0.0.5 admin 10.0.0.9': 'signin 10.0.0.5 ******** ********',
        'creds add user:admin password:hun;ter2': 'creds add user:admin password:********',
        'creds add user:admin pass:x': 'creds add user:admin pass:********',
        'sweep; set token abc': 'sweep; set token ********',
        'signin 10.0.0.5; sweep': 'signin 10.0.0.5; sweep'
    };
    for (const [line, want] of Object.entries(cases)) assert.equal(G.maskLine(line), want, line);
    const view = viewOf('swept_hosts');
    const addr = G.hostAddress(view, view.hosts.find(r => r.kind === 'pc').id);
    const r = p(`set PASSWORD ab;db_nmap ${addr}`, view, undefined, MSF);
    assert.notEqual(r.kind, 'offer', JSON.stringify(r));
    assert.ok(!JSON.stringify(r).includes('db_nmap'), JSON.stringify(r));
});

test('nothing completes inside a typed password; a quoted ; in one does not start a command', () => {
    const view = viewOf('swept_hosts');
    const offers = offersFor(view);
    assert.deepEqual(G.complete('set PASSWORD ab;sc', offers, view, MSF).matches, []);
    assert.deepEqual(G.complete('signin 10.0.0.5 admin x;sw', offers, view, SHELL).matches, []);
    const after = G.complete("set PASSWORD 'a;b'; sho", offers, view, MSF);
    assert.ok(after.matches.includes('show'), JSON.stringify(after));
});

test('check again on a confirmed finding prints the first answer from the view, in the same words, and sends nothing', async () => {
    const FMT = await import(pathToFileURL(join(dir, 'terminal-format.js')));
    const FW = await import(pathToFileURL(join(dir, 'cli-gen/framework-console.js')));
    const f = viewOf('findings_states');
    const listed = [...f.hosts, ...f.networks.flatMap(n => n.hosts)].flatMap(h => h.findings ?? []);
    const confirmed = listed.find(x => x.status === 'confirmed');
    const r = p(`confirm ${confirmed.alias}`, f);
    assert.equal(r.kind, 'local');
    const text = (ls) => ls.map(l => l.map(s => s.text).join(''));
    const again = text(FMT.localLines(r, f, SHELL));
    const first = text(FW.result({ action: 'confirm', ids: { findingId: confirmed.id } }, { success: true, finding: confirmed }, f, SHELL));
    assert.deepEqual(again, first);
    assert.ok(again[0].includes(`${confirmed.alias} is real.`), again[0]);
    assert.ok(!again.some(l => /nothing more to find out/.test(l)));
});

test('check again on a finding found false prints the first answer from the view, in the same words, and sends nothing', async () => {
    const FMT = await import(pathToFileURL(join(dir, 'terminal-format.js')));
    const FW = await import(pathToFileURL(join(dir, 'cli-gen/framework-console.js')));
    const f = viewOf('findings_states');
    const listed = [...f.hosts, ...f.networks.flatMap(n => n.hosts)].flatMap(h => h.findings ?? []);
    const falsy = listed.find(x => x.status === 'false');
    const text = (ls) => ls.map(l => l.map(s => s.text).join(''));
    const first = (mode) => text(FW.result({ action: 'confirm', ids: { findingId: falsy.id } }, { success: true, finding: falsy }, f, mode));
    // confirm at the shell
    const r = p(`confirm ${falsy.alias}`, f);
    assert.equal(r.kind, 'local', JSON.stringify(r));
    const again = text(FMT.localLines(r, f, SHELL));
    assert.deepEqual(again, first(SHELL));
    assert.ok(again[0].includes(`${falsy.alias} is not real.`), again[0]);
    assert.ok(!again.some(l => /turned out to be false/.test(l)), again.join('\n'));
    // (no module is listed for a false finding, so msf's check never reaches one: confirm is the way back to it)
});

test('nmap at an address nothing listed has: nmap finds no host up, the same for an invented address and a hidden one', () => {
    const v = viewOf('swept_hosts');
    const MSF = { prompt: 'msf', module: null, technique: null };
    const nohost = (pn) => ({ kind: 'local', name: 'nmap.error', args: { kind: 'nohost', pn } });
    assert.deepEqual(p('nmap 203.0.113.77', v), nohost(false));
    assert.deepEqual(p('nmap -sV 203.0.113.77', v), nohost(false));
    assert.deepEqual(p('nmap -Pn 203.0.113.77', v), nohost(true));
    assert.deepEqual(p('db_nmap 203.0.113.77', v, undefined, MSF), nohost(false));
    const r = p('nmap 203.0.113.77', v, undefined, MSF);
    assert.deepEqual(r.before?.[0]?.name, 'nmap.exec');
    // an address no listed machine has, even when it starts a listed one's, is not completed
    const listed = G.complete('nmap ', offersFor(v), v, SHELL).matches;
    assert.ok(listed.length >= 2, JSON.stringify(listed));
    const a = listed[0];
    const shorter = a.slice(0, -1);
    assert.ok(!listed.includes(shorter));
    assert.deepEqual(p(`nmap ${shorter}`, v), nohost(false));
    assert.notDeepEqual(p(`nmap ${a}`, v), nohost(false));
});

test('bare nmap prints the nmap help, nothing sent', () => {
    const r = p('nmap', viewOf('swept_hosts'));
    assert.notEqual(r.kind, 'offer');
    assert.equal(r.kind, 'local');
    assert.equal(r.name, 'help');
});

test('signin with nothing to sign in to says so in words, not by the command name', () => {
    const v = viewOf('discovery_unswept');
    const r = p('signin', v);
    if (r.kind === 'message' && /nothing|Nothing/.test(msg(r))) assert.equal(msg(r), 'Nothing to sign in to here.');
    assert.equal(msg(p('signin nothere', { ...v, hosts: [], networks: [] })), 'Nothing to sign in to here.');
    assert.equal(msg(p('look nothere', viewOf('swept_hosts'))), 'look has nothing to work on here.');
});

// H1 (honest prompts): neither prompt runs a short command; the game's verbs work typed whole and are listed apart
test('H1: a short command runs nothing at either prompt; the whole verb still works', () => {
    const view = viewOf('swept_hosts');
    const offers = offersFor(view);
    const scanOffer = offers.find(o => o.action === 'scan');
    assert.ok(scanOffer, 'a scan offer is present');
    const host = scanOffer.ids.hostId;
    const r = p(`sc ${host}`, view, offers);
    assert.equal(msg(r), 'bash: sc: command not found');
    assert.deepEqual(r.after, ['Did you mean scan? Game commands: help game']);
    sameOffer(p(`scan ${host}`, view, offers), scanOffer);
    const m = p('hos', view, offers, MSF);
    assert.equal(msg(m), '[-] Unknown command: hos. Did you mean hosts? Run the help command for more details.');
    assert.equal(p('hosts', view, offers, MSF).name, 'msf.hosts');
    // a game verb typed whole works inside msfconsole too
    sameOffer(p(`scan ${host}`, view, offers, MSF), scanOffer);
    // msfc is not msfconsole
    assert.equal(msg(p('msfc', view, offers)), 'bash: msfc: command not found');
    assert.deepEqual(p('msfc', view, offers).after, ['Did you mean msfconsole? Type help for the commands here.']);
});

test('H1: help takes a topic by its start, as bash does, when only one fits', () => {
    const view = viewOf('techniques');
    for (const mode of [SHELL, MSF]) {
        for (const [line, verb] of [['help sc', 'scan'], ['help nm', 'nmap']]) {
            const r = p(line, view, offersFor(view), mode);
            assert.deepEqual([r.kind, r.name, r.args?.verb], ['local', 'help', verb], line);
        }
        assert.equal(p('help s', view, offersFor(view), mode).kind, 'message');
    }
});

test('H1: help says vulnerability, not weakness', () => {
    for (const mode of [SHELL, MSF]) {
        const all = [null, 'check'].flatMap(v => G.helpFor(v, mode)).join('\n');
        assert.doesNotMatch(all, /weakness/i);
        assert.match(all, /vulnerabilit/);
    }
});

test('H1: help lists the game verbs under Game Commands, and help game lists only them', () => {
    const shell = G.helpFor(null, SHELL);
    const at = shell.findIndex(l => l.startsWith('Game Commands'));
    assert.ok(at > 0, 'the shell help has a Game Commands heading');
    const before = shell.slice(1, at).map(l => l.split(/[ :]/)[0]);
    assert.deepEqual(before, ['nmap', 'msfconsole', 'whoami', 'pwd', 'ps', 'ip', 'help', 'clear', 'exit', 'john', 'cat', 'head', 'tail', 'grep']);
    const after = shell.slice(at + 1).map(l => l.split(/[ :]/)[0]);
    for (const v of ['sweep', 'scan', 'check', 'confirm', 'signin', 'open', 'look', 'unplug', 'use', 'show', 'panels']) assert.ok(after.includes(v), v);
    assert.deepEqual(G.helpFor('game', SHELL), shell.slice(at));
    const game = G.helpFor('game', MSF);
    assert.equal(game[0], shell[at]);
    assert.deepEqual(game.slice(1).map(l => l.split(/[ :]/)[0]), ['sweep', 'scan', 'confirm', 'signin', 'open', 'look', 'unplug', 'desktop', 'panels']);
    const view = viewOf('techniques');
    for (const mode of [SHELL, MSF]) {
        const r = p('help game', view, offersFor(view), mode);
        assert.equal(r.kind, 'local');
        assert.deepEqual(r.args, { verb: 'game' });
    }
    assert.ok(G.complete('help ga', offersFor(view), view, SHELL).matches.includes('game'));
});

test('H1: exit at msf with a session open asks for exit -y; exit -y leaves with a note; no session, exit leaves', () => {
    const held = viewOf('technique_session');
    assert.equal(G.numberedSessions(held).length, 1);
    const offers = offersFor(held);
    for (const line of ['exit', 'quit']) {
        const r = p(line, held, offers, MSF);
        assert.equal(msg(r), '[-] You have active sessions open, to exit anyway type "exit -y"');
        assert.equal(r.mode, undefined, 'the prompt stays msf');
    }
    for (const line of ['exit -y', 'quit -y']) {
        const r = p(line, held, offers, MSF);
        assert.equal(r.kind, 'local');
        assert.equal(r.name, 'exit');
        assert.equal(r.mode.prompt, 'shell');
        assert.deepEqual(r.before.map(b => b.notes), [['(here your sessions stay open after exit -y: msfconsole lists them again)']]);
    }
    // nothing open: exit leaves at once, with no note
    const none = viewOf('techniques');
    const r = p('exit', none, offersFor(none), MSF);
    assert.equal(r.name, 'exit');
    assert.equal(r.notes, undefined);
    assert.equal(r.before, undefined);
    // at the shell prompt exit is bash's and needs no -y
    assert.equal(p('exit', held, offers, SHELL).name, 'exit');
});

test('H1: the box at $ has whoami, pwd, ps and ip, agreeing with the address and ARP entry the game gives it', async () => {
    const view = build([hostRow('h1', { address: '10.20.30.40' })], { block: { range: '10.20.30.0/24' } });
    view.network.range = '10.20.30.0/24';
    const own = G.playerWord(view);
    assert.match(own, /^10\.20\.30\.\d+$/);
    const out = (line) => { const r = p(line, view, []); assert.equal(r.kind, 'message', line); return r.lines; };
    assert.deepEqual(out('whoami'), ['agent']);
    assert.deepEqual(out('pwd'), ['/home/agent']);
    assert.deepEqual(out('whoami extra'), ["whoami: extra operand 'extra'", "Try 'whoami --help' for more information."]);
    const P = await import(pathToFileURL(join(dir, 'cli-gen/pivot.js')));
    const mac = P.arpNeighbours(view.hosts[0], view, null, []).find(n => n.address === own).mac;
    const a = out('ip a');
    assert.equal(a[0], '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN');
    assert.ok(a.includes(`    link/ether ${mac} brd ff:ff:ff:ff:ff:ff`));
    assert.ok(a.includes(`    inet ${own}/24 brd 10.20.30.255 scope global eth0`));
    assert.deepEqual(out('ip route').map(l => l.trimEnd()), ['default via 10.20.30.1 dev eth0', `10.20.30.0/24 dev eth0 proto kernel scope link src ${own}`]);
    assert.match(out('ps')[0], /^ +PID TTY +TIME CMD$/);
    assert.ok(out('ps').some(l => / bash$/.test(l)));
    assert.match(out('ps aux')[0], /^USER +PID %CPU/);
    for (const word of ['whoami', 'pwd', 'ps', 'ip']) assert.ok(G.complete(word.slice(0, -1), [], view, SHELL).matches.concat(G.complete(word.slice(0, -1), [], view, SHELL).completed.trim()).includes(word), word);
});

test('H1: the box on a Wi-Fi view names its card wlan0, as the read-in-clear module does', () => {
    const view = { ...build([hostRow('h1', { address: '10.20.30.40' })], { block: { range: '10.20.30.0/24' } }), via: 'wifi' };
    view.network.range = '10.20.30.0/24';
    const out = (line) => p(line, view, []).lines.join('\n');
    assert.match(out('ip a'), /^2: wlan0:/m);
    assert.match(out('ip route'), /dev wlan0/);
    assert.doesNotMatch(out('ip a') + out('ip route'), /eth0/);
});

test('H1: nmap reads 010 as ten and /32 as the one machine, as the real tool does', () => {
    const view = build([hostRow('h1', { address: '10.20.30.40', scanned: false, services: [] })], { block: { range: '10.20.30.0/24' } });
    const offers = offersFor(view);
    const plain = p('nmap 10.20.30.40', view, offers);
    assert.equal(plain.kind, 'offer', JSON.stringify(plain));
    for (const word of ['010.020.030.040', '10.20.30.40/32', '010.20.30.40/32']) {
        assert.deepEqual(p(`nmap ${word}`, view, offers).offer, plain.offer, word);
    }
    assert.deepEqual(p('nmap -sn 010.20.30.0/24', view, offers), p('nmap -sn 10.20.30.0/24', view, offers));
    // an address with nobody on it is still nobody
    assert.equal(p('nmap 010.20.30.99/32', view, offers).args.kind, 'nohost');
});

test('check with an address before anything is scanned says to scan it first', () => {
    const empty = { ...viewOf('swept_hosts'), hosts: [] };
    assert.equal(msg(p('check 10.20.0.11 8443', empty)), 'Scan 10.20.0.11 first.');
    assert.equal(msg(p('check 10.20.0.11', empty)), 'Scan 10.20.0.11 first.');
    assert.equal(msg(p('check nothere', empty)), 'check has nothing to work on here.');
});
