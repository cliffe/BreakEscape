// scripts/validate_attack_fit.rb: the Ruby copy of attack-fit.js's kind rules agrees with the JS,
// and the validator warnings on made-up scenarios. No mission file is read.
// Run with: node test/js/validate-attack-fit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const NV = join(root, 'public/break_escape/js/minigames/network-view');
const SCRIPT = JSON.stringify(join(root, 'scripts/validate_attack_fit.rb'));
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
if (ruby.status !== 0 && process.env.CI) {
    test('ruby is available (required under CI)', () => assert.fail('ruby not found'));
}

const tmp = mkdtempSync(join(tmpdir(), 'attack-fit-'));
for (const f of ['attack-fit.js', 'attack-words.js', 'ops-model.js']) copyFileSync(join(NV, f), join(tmp, f));
writeFileSync(join(tmp, 'package.json'), '{"type":"module"}');
const F = await import(pathToFileURL(join(tmp, 'attack-fit.js')));

// No -rjson: under bundle exec (CI) it loads the default json before the Gemfile's. The script requires json.
const run = (body, input) => {
    const r = rubySync(['-e', `require ${SCRIPT}\ninput = JSON.parse($stdin.read)\n${body}`],
        { encoding: 'utf8', input: JSON.stringify(input), cwd: root, env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
};

const WORDS = ['bluetooth', 'ble', 'nfc', 'cctv', 'rtsp', 'recorder', 'printer', 'ipp', 'lpd', 'mail', 'smtp', 'imap', 'pop3',
    'sql', 'db', 'redis', 'smb', 'file share', 'ftp', 'sftp', 'tftp', 'nas', 'rdp', 'remote', 'vnc', 'ssh', 'telnet', 'router',
    'gateway', 'snmp', 'dns', 'wifi', 'wi-fi', 'http', 'https', 'web', 'portal', 'forum', 'wiki', 'admin page', 'workstation',
    'sign-in', 'login', 'ldap', 'ldaps', 'Camera', 'thing', ''];
const PORTS = [20, 21, 22, 23, 25, 53, 69, 80, 110, 139, 143, 161, 389, 443, 445, 465, 515, 548, 554, 587, 631, 993, 995, 1433,
    1521, 2049, 3306, 3389, 5432, 5900, 5901, 6379, 7547, 8000, 8008, 8080, 8443, 8554, 8888, 9100, 27017, 37777, 4444, '554'];
const SERVICES = [
    ...WORDS.flatMap(w => [{ name: w }, { name: 'x', label: w }, { name: 'x', cli: { service: w } },
        { name: 'x', port: 3389, cli: { protocol: w } }]),
    ...PORTS.map(port => ({ name: 'x', port })),
    { name: 'db', product: 'Ledger', version: '9' }, { name: 'rdp', version: '2' }, { name: 'web', product: 'Forum' },
    ...['80', '0x50', '80.0', ' 80', [80], 80.5].map(port => ({ name: 'x', port })),
    { name: 'web', version: 9 }, { name: 'web', product: 7 }, { name: 'rdp', version: 9 }
];
const CARDS = [
    ['a', { worksOn: { class: 'default_creds' } }], ['b', { worksOn: { class: 'unpatched' } }],
    ['c', { worksOn: { class: 'cleartext' } }], ['d', { worksOn: { class: 'weak_auth' } }],
    ['e', { worksOn: { class: 'misconfig' } }], ['f', { worksOn: { class: 'talk' } }],
    ['urgency', { worksOn: { class: 'default_creds' } }], ['g', { worksOn: { class: 'unpatched', product: 'Forum' } }],
    ['h', { worksOn: { class: 'unpatched', versions: ['9'] } }], ['i', {}]
];

test('the Ruby kind rules give the same answers as attack-fit.js', { skip }, () => {
    const ruby_ = run(`puts JSON.generate(input['services'].flat_map { |s| [false, true].map { |pc|
        [AttackFitRules.service_kind(s, pc_host: pc), AttackFitRules.plain_text?(s)] +
        input['cards'].map { |id, card| AttackFitRules.relevant?(id, card, s, pc_host: pc) } } })`,
    { services: SERVICES, cards: CARDS });
    const js = SERVICES.flatMap(s => [false, true].map(pc => {
        const row = pc ? { kind: 'pc' } : null;
        return [F.serviceKind(s, row), F.plainText(s), ...CARDS.map(([id, card]) => F.relevant(id, card, s, row))];
    }));
    js.forEach((want, i) => assert.deepEqual(ruby_[i], want, `${JSON.stringify(SERVICES[i >> 1])} pc=${i % 2}`));
    assert.equal(ruby_.length, js.length);
});

test('the class list in attack-fit.js is the one the Ruby copy handles', () => {
    assert.deepEqual(Object.keys(F.CLASS_KINDS), ['default_creds', 'unpatched', 'misconfig', 'weak_auth', 'cleartext']);
    for (const c of ['default_creds', 'unpatched', 'misconfig', 'weak_auth']) assert.equal(F.CLASS_KINDS[c], F.SERVICE_KINDS);
    assert.match(readFileSync(join(root, 'scripts/validate_scenario.rb'), 'utf8'), /check_attack_fit\(json_data\)/);
});

const scenario = (service, cls) => ({
    networks: { lab: { name: 'Lab' } },
    hosts: { box: { name: 'Box', network: 'lab', services: [{ ...service, weaknesses: [{ id: 'w1', class: cls, severity: 'low' }] }] } },
    techniques: { card: { name: 'Card', worksOn: { class: cls } } }
});
const warnings = (data) => run('puts JSON.generate(check_attack_fit(input))', data);

test('a finding whose attack would not be listed is warned about, with what to set', { skip }, () => {
    const got = warnings(scenario({ name: 'store', port: 5432 }, 'cleartext'));
    assert.equal(got.length, 1);
    assert.match(got[0], /service 'store' finding 'box\.store\.w1'/);
    assert.match(got[0], /not listed for this service.*kind 'db'.*`cli\.protocol`/);
    const flaw = warnings(scenario({ name: 'web' }, 'unpatched'));
    assert.match(flaw[0], /Set the service's `product` and `version`/);
});

test('no warning when the attack is listed', { skip }, () => {
    assert.deepEqual(warnings(scenario({ name: 'store', port: 5432, cli: { protocol: 'telnet' } }, 'cleartext')), []);
    assert.deepEqual(warnings(scenario({ name: 'web', product: 'Forum', version: '1' }, 'unpatched')), []);
    assert.deepEqual(warnings({}), []);
});

const OLD = 'puts JSON.generate(check_old_attack_names(input))';

test('old attack names in mission text and technique names are warned about', { skip }, () => {
    const got = run(OLD, {
        techniques: { read_in_clear: { name: 'Read in the clear' }, urgency: { name: 'Urgency' } },
        rooms: { hall: { objects: [{ name: 'Technique: Default logins', text: 'Try "Missing updates" or \'Cover story\'.' }] } }
    });
    assert.equal(got.length, 5, got.join('\n'));
    assert.match(got.join('\n'), /'techniques\.read_in_clear\.name' says 'Read in the clear'; that attack is now called 'Sniff sign-ins'/);
    assert.match(got.join('\n'), /says 'Default logins'; that attack is now called 'Default account sign-in'/);
});

test('ordinary prose, author notes and new names are left alone', { skip }, () => {
    assert.deepEqual(run(OLD, {
        _comment: 'Fake sign-in page',
        text: 'Urgency matters: default logins and shared accounts are common. Your cover story holds.',
        name: 'Pretexting',
        techniqueFamilies: { cleartext: 'Read in the clear', fixed: { name: 'Missing updates' } },
        rooms: { hall: { objects: [{ type: 'notes', name: 'Cover story' }, { type: 'notes', name: 'Technique: Urgency pressure' }] } }
    }), []);
    assert.equal(run(OLD, { rooms: { hall: { objects: [{ type: 'technique_card', name: 'Cover story' }] } } }).length, 1);
});

test('ink lines are checked too, comments aside', { skip }, () => {
    const got = run('puts JSON.generate(check_ink_old_attack_names(input, "x.ink"))',
        ['// Forum reset module', 'You need the Forum reset module. // Read in the clear']);
    assert.equal(got.length, 1, got.join('\n'));
    assert.match(got[0], /'x\.ink' line 2 says 'Forum reset module'; that attack is now called 'Password-reset bypass'/);
});

test('every old name points at a listed attack and is not its current name', { skip }, () => {
    const names = JSON.parse(readFileSync(join(root, 'config/break_escape/attack_names.json'), 'utf8')).techniques;
    const old = run('puts JSON.generate(OLD_ATTACK_NAMES.merge(OLD_ATTACK_NAMES_IF_QUOTED))', {});
    for (const [was, id] of Object.entries(old)) assert.notEqual(names[id].name, was);
});
