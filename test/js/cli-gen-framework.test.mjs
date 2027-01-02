// cli-gen/framework-console.js (Ops S6 unit 11)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import * as AU from './support/cli-authored.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const NV = join(here, '../../public/break_escape/js/minigames/network-view');
const F = await import(pathToFileURL(join(NV, 'cli-gen/framework-console.js')));
const OM = await import(pathToFileURL(join(NV, 'ops-model.js')));
const GOLD = join(here, 'fixtures/network-view/cli-golden/framework');
const fx = (name) => JSON.parse(readFileSync(join(here, 'fixtures/network-view', `${name}.json`), 'utf8'));
const CODES = JSON.parse(readFileSync(join(here, '../fixtures/files/ops_refusal_codes.json'), 'utf8'));

const viewOf = (name) => { const d = fx(name); return { ...d.footholds[0], techniques: d.techniques || fx('techniques').techniques }; };
const states = viewOf('findings_states');
const withCli = structuredClone(states);
for (const r of [...withCli.hosts, ...withCli.networks[0].hosts]) {
    for (const f of r.findings) if (f.alias === 'f2') f.cli = { module: 'training/web/sample_check', title: 'Sample check on web', advisories: ['TRN-0000-0001', 'TRN-0000-0002'] };
}

const show = (lines) => lines.map(l => l.map(s => (s.cls ? `[${s.cls}|${s.text}]` : s.text)).join('')).join('\n') + '\n';
// The golden form also shows a cell's width: `[cls@w|text]`
const showW = (lines) => lines.map(l => l.map(s => (s.w ? `[${s.cls || ''}@${s.w}|${s.text}]` : (s.cls ? `[${s.cls}|${s.text}]` : s.text))).join('')).join('\n') + '\n';
function golden(name, lines) {
    const file = join(GOLD, `${name}.txt`);
    const got = showW(lines);
    if (process.env.UPDATE_GOLDEN === '1' && !existsSync(file)) writeFileSync(file, got);
    assert.equal(got, readFileSync(file, 'utf8'), name);
}
const offer = (action, fid, tid) => ({ action, ids: { findingId: fid, ...(tid ? { techniqueId: tid, itemId: `card_${tid}` } : {}) }, target: fid });
const fid = (alias) => OM.findFinding(states, alias).finding.id;
// A selected module is a finding and a held attack: with no attack named, the finding's first module
const mode = (alias, technique = null) => ({ prompt: 'msf', module: alias ? fid(alias) : null, technique: alias ? (technique || F.moduleFor(states, alias).attackId) : null });

test('banner, search, info, show options, sessions', () => {
    golden('banner', F.banner(states));
    golden('search.all', F.search(states));
    golden('search.word', F.search(states, 'cosmetic'));
    golden('search.none', F.search(states, 'zzz'));
    golden('search.cli', F.search(withCli, 'TRN-0000-0001'));
    golden('info.unconfirmed', F.info(states, mode('f1')));
    golden('info.false', F.info(states, mode('f3')));
    golden('info.cli', F.info(withCli, mode('f2')));
    golden('info.nomodule', F.info(states, mode(null)));
    golden('options.set', F.showOptions(states, { ...mode('f1'), opts: { USERNAME: 'spat' } }));
    golden('options.unset', F.showOptions(states, mode('f1')));
    golden('sessions.some', F.sessions(viewOf('technique_session')));
    golden('sessions.none', F.sessions(states));
});

test('the banner counts the modules search all lists, each path once', () => {
    const counts = show(F.banner(states)).match(/(\d+) exploits?(?: - (\d+) auxiliary)?(?: - (\d+) post)?/);
    const paths = new Set(show(F.search(states, 'all')).split('\n').map(l => l.match(/\b(exploit|auxiliary|post)\/\S+/)?.[0]).filter(Boolean));
    assert.ok(paths.size > 0);
    assert.equal([1, 2, 3].reduce((n, i) => n + Number(counts[i] || 0), 0), paths.size);
});

test('show options fills SESSION with the session the need rests on, and leaves it blank when none or no one fits', () => {
    const sessionRow = (view, m) => show(F.showOptions(view, m)).split('\n').find(l => l.includes('SESSION'));
    const build = (need, rows) => {
        const v = structuredClone(states);
        // The fixture shows the finding in the flat list and again under its network
        for (const r of [...v.hosts, ...v.networks.flatMap(b => b.hosts)]) {
            // An admin-session need: the module does not run inside that session, so its SESSION is filled in
            for (const f of r.findings || []) if (f.alias === 'f1') f.needs = [{ kind: 'session', level: 'admin', label: 'Desk PC', met: true, ...need }];
        }
        for (const [i, name] of rows.entries()) v.hosts.push({ id: `desk_${i}`, kind: 'pc', name, host: `DESK-${i}`, session: { username: 'kim', access: 'user', via: 'technique' } });
        return v;
    };
    const held = F.sessions(build({}, ['Desk PC', 'Other PC']));
    assert.match(show(held), /desk-0/);
    assert.match(sessionRow(build({}, ['Other PC', 'Desk PC']), mode('f1')), /SESSION +2 +yes/);
    assert.match(sessionRow(build({ label: 'the desk' }, ['Desk PC']), mode('f1')), /SESSION +1 +yes/);
    assert.match(sessionRow(build({ label: 'the desk' }, ['Desk PC', 'Other PC']), mode('f1')), /SESSION +yes/);
    assert.match(sessionRow(build({ met: false }, ['Other PC']), mode('f1')), /SESSION +yes/);
    assert.match(sessionRow(build({}, ['Desk PC', 'Other PC']), { ...mode('f1'), session: '2' }), /SESSION +2 +yes/);
    // A user-session need runs inside that session (a step-up): blank until the player sets it
    assert.match(sessionRow(build({ level: undefined }, ['Other PC', 'Desk PC']), mode('f1')), /SESSION +yes/);
});

test('an account whose name says administrator takes no second admin tag', () => {
    const row = (name, username) => ({ kind: 'pc', responding: true, session: { displayName: name, username, access: 'admin', via: 'technique' } });
    assert.equal(F.hostAccount(row('Ledgerline administrator', 'ledgeradmin')), 'Ledgerline administrator');
    assert.equal(F.hostAccount(row('Kim', 'kim')), 'Kim admin');
});

test('show options names the module options, with no TECHNIQUE', () => {
    const lines = show(F.showOptions(states, mode('f1'))).split('\n');
    const names = lines.map(l => l.trim()).filter(l => /^[A-Z]{4,}\b/.test(l)).map(l => l.split(' ')[0]);
    assert.deepEqual(names.slice(0, 2), ['RHOSTS', 'RPORT']);
    assert.ok(!names.includes('TECHNIQUE'));
});

test('prompt marks', () => {
    assert.equal(F.promptMark({ prompt: 'shell', module: null, technique: null }, states), '$');
    assert.equal(F.promptMark(mode(null), states), 'msf >');
    const path = F.moduleFor(states, 'f1').module;
    assert.equal(F.promptMark(mode('f1'), states), `msf ${path.split('/')[0]}(${path.split('/').slice(1).join('/')}) >`);
    assert.match(F.promptMark(mode('f1'), states), /^msf (exploit|auxiliary|post)\([^ ()]+\) >$/);
});

test('confirm: started and results', () => {
    const o = offer('confirm', fid('f1'));
    golden('confirm.started', F.started(o, states));
    const f2 = OM.findFinding(states, 'f2').finding;
    golden('confirm.confirmed', F.result(offer('confirm', f2.id), { success: true, finding: f2 }, states));
    const fixed = OM.findFinding(states, 'f4').finding;
    golden('confirm.fixed', F.result(offer('confirm', fixed.id), { success: true, finding: fixed }, states));
    const f3 = OM.findFinding(states, 'f3').finding;
    golden('confirm.false', F.result(offer('confirm', f3.id), { success: true, finding: f3 }, states));
    golden('confirm.refused', F.result(o, { success: false, reason: 'not_responding' }, states));
    golden('confirm.null', F.result(o, null, states));
});

test('use: started and each outcome', () => {
    const o = offer('use', fid('f1'), 'phish');
    golden('use.started', F.started(o, states));
    golden('use.session', F.result(o, { success: true, grant: 'session', session: { displayName: 'Sam' } }, states));
    golden('use.session_admin', F.result(o, { success: true, grant: 'session', session: { displayName: 'Sam', access: 'admin' } }, states));
    golden('use.credential', F.result(o, { success: true, grant: 'credential' }, states));
    golden('use.already', F.result(o, { success: true, grant: 'session', already: true, session: { displayName: 'Sam' } }, states));
    golden('use.null', F.result(o, null, states));
    golden('use.refused_need', F.result(o, { success: false, reason: 'need_unmet', need: { label: 'Admin login' } }, states));
    // need_unmet is served with the need it lacks
    for (const code of CODES) golden(`use.refused.${code}`, F.result(o, { success: false, reason: code, ...(code === 'need_unmet' ? { need: { label: 'Admin login' } } : {}) }, states));
});

// A card with a realism entry: the lines a player sees while it runs, when it works and when it does not
test('use: a realism card running, succeeding and failing', () => {
    const view = { ...states, techniques: { default_logins: { name: 'Default logins', itemId: 'card_default_logins', worksOn: { class: 'default_creds' } } } };
    const o = offer('use', fid('f1'), 'default_logins');
    golden('realism.info', F.info(view, { prompt: 'msf', module: fid('f1'), technique: 'default_logins' }));
    golden('realism.running', F.started(o, view));
    golden('realism.success', F.result(o, { success: true, grant: 'session', session: { displayName: 'Sam', username: 'sam' } }, view));
    golden('realism.failure', F.result(o, { success: false, reason: 'wrong_class' }, view));
});

// An attack with no console text keeps the shared words; a framework run (a module with console text) has the tool's own
test('refusal words: the shared ones with no console text', () => {
    for (const code of CODES) {
        const text = show(F.result(offer('use', fid('f1'), 'phish'), { success: false, reason: code }, states));
        assert.ok(text.includes(OM.refusalText(code)), code);
    }
});

// ---------------------------------------------------------------------------------------------
// Framework runs (slice D1c2): one exploit/ and one auxiliary/ module over the same finding
// ---------------------------------------------------------------------------------------------
const held = {
    ...states,
    techniques: {
        missing_updates: { name: 'Missing updates', itemId: 'card_missing_updates' },
        default_logins: { name: 'Default logins', itemId: 'card_default_logins' }
    }
};
const plain = (lines) => lines.map(l => l.map(s => s.text).join(''));
const NEED = { label: 'Admin login' };
const kinds = { exploit: 'missing_updates', auxiliary: 'default_logins' };
const runOffer = (kind) => offer('use', fid('f1'), kinds[kind]);
const msfOn = (kind) => ({ prompt: 'msf', module: fid('f1'), technique: kinds[kind] });
const ENV = { when: '2027-01-01 10:11 UTC', stamp: '2027-01-01 10:11:12' };
const LHOST = plain(F.showOptions(held, msfOn('exploit'))).map(l => l.trim()).find(l => l.startsWith('LHOST')).split(/\s+/)[1];
const AUX_END = ['[*] Scanned 1 of 1 hosts (100% complete)', '[*] Auxiliary module execution completed'];
const TARGET = '10.221.42.123:80';
const P = (() => { const s = OM.rowServices(OM.findFinding(states, 'f1').row).find(x => x.name === OM.findFinding(states, 'f1').finding.service); return [s.product, s.version].filter(Boolean).join(' '); })();
const REFUSALS = [
    ['not_found', 'bad-config', 'No such target.'],
    ['not_responding', 'unreachable', 'The connection timed out.'],
    ['not_confirmed', 'unknown', 'f1 has not been checked. Run check first.'],
    ['false_positive', 'not-vulnerable', 'f1 is not exploitable.'],
    ['no_grant', 'no-access', 'f1 gives nothing to use.'],
    ['fixed', 'not-vulnerable', `f1 on ${P} has been fixed.`],
    ['wrong_class', 'not-vulnerable', `f1 on ${P} is not the kind of vulnerability this module targets.`],
    ['wrong_family', 'not-vulnerable', `f1 on ${P} is a different variant from the one this module targets.`],
    ['wrong_product', 'no-target', `This module is for a different product. The target is ${P}.`],
    ['wrong_version', 'not-vulnerable', `${P} is not affected.`],
    ['need_unmet', 'no-access', OM.needLine({ ...NEED, met: false })],
    ['no_answer', 'disconnected', 'The connection was reset. Run it again.'],
    ['a_code_nobody_sent', 'unknown', 'That did not work.']
];

test('framework run: the modules are one exploit/ and one auxiliary/', () => {
    for (const [kind, id] of Object.entries(kinds)) assert.ok(F.moduleFor(held, 'f1', id).module.startsWith(`${kind}/`), id);
    assert.match(LHOST, /^\d+\.\d+\.\d+\.\d+$/);
    assert.notEqual(LHOST, '10.20.0.5');
});

test('framework run: each refusal code, exploit/ and auxiliary/', () => {
    for (const [reason, code, message] of REFUSALS) {
        const answer = { success: false, reason, ...(reason === 'need_unmet' ? { need: NEED } : {}) };
        const next = reason === 'not_confirmed' ? '' : OM.refusalLine(answer, held, 'f1').slice(OM.refusalText(reason).length);
        for (const kind of Object.keys(kinds)) {
            const lines = F.result(runOffer(kind), answer, held, msfOn(kind), ENV);
            const text = plain(lines);
            const head = kind === 'exploit'
                ? [`[-] Exploit aborted due to failure: ${code}: ${TARGET} - ${message}`, '[*] Exploit completed, but no session was created.']
                : [`[-] ${TARGET} - ${message}`, ...AUX_END];
            assert.deepEqual(text.slice(0, head.length), head, `${kind} ${reason}`);
            // everything after the tool's lines is ours, and none of it is the shared line in bad class
            for (const l of lines.slice(head.length)) assert.ok(l.every(s => s.cls === 'note'), `${kind} ${reason}`);
            if (reason === 'not_confirmed') assert.equal(lines.length, head.length, 'the message already says it');
            else if (next.trim()) assert.ok(text.slice(head.length).some(t => next.includes(t)), `${kind} ${reason}: ${text}`);
        }
    }
});

test('a false finding is said in the views’ words, after a check and after a run with either module', () => {
    const sentence = 'The check shows this finding is a false positive, so no attack will work on it.';
    const f3 = OM.findFinding(states, 'f3').finding;
    assert.ok(plain(F.result(offer('confirm', f3.id), { success: true, finding: f3 }, states)).includes(`${sentence} Try another finding.`));
    // After the tool's own lines, ours are the same whichever module ran
    // The tool's lines: two for an exploit, three for an auxiliary module
    const ours = Object.keys(kinds).map(kind => plain(F.result(runOffer(kind), { success: false, reason: 'false_positive' }, held, msfOn(kind), ENV))
        .slice(kind === 'exploit' ? 2 : 1 + AUX_END.length));
    assert.deepEqual(ours[0], [sentence, 'Try another finding.']);
    assert.deepEqual(ours[1], ours[0]);
});

test('a wrong pick says in the console that the finding is real, then the views’ reason', () => {
    for (const reason of ['wrong_class', 'wrong_family', 'wrong_product', 'wrong_version']) {
        const why = `This finding is real. ${OM.refusalText(reason)}`;
        for (const kind of Object.keys(kinds)) {
            assert.ok(plain(F.result(runOffer(kind), { success: false, reason }, held, msfOn(kind), ENV)).includes(why), `${kind} ${reason}`);
        }
        assert.ok(plain(F.result(offer('use', fid('f1'), 'phish'), { success: false, reason }, states)).some(t => t.startsWith(why)), reason);
    }
});

test('framework run: a wrong kind or variant names no other attack held', () => {
    for (const reason of ['wrong_class', 'wrong_family']) {
        for (const [kind, other] of [['exploit', 'default_logins'], ['auxiliary', 'missing_updates']]) {
            const text = plain(F.result(runOffer(kind), { success: false, reason }, held, msfOn(kind), ENV)).join('\n').toLowerCase();
            const m = F.moduleFor(held, 'f1', other);
            for (const name of [held.techniques[other].name, m.title, m.module, other]) assert.ok(!text.includes(name.toLowerCase()), `${reason}: ${name}`);
        }
    }
});

test('framework run: the handler line, LHOST and the session line, with and without a clock', () => {
    const handler = plain(F.started(runOffer('exploit'), held, msfOn('exploit'), ENV))[0];
    assert.equal(handler, `[*] Started reverse TCP handler on ${LHOST}:4444 `);
    assert.ok(!plain(F.started(runOffer('auxiliary'), held, msfOn('auxiliary'), ENV)).some(l => l.includes('handler')));
    const won = { success: true, grant: 'session', session: { displayName: 'Sam' } };
    const session = (env) => plain(F.result(runOffer('exploit'), won, held, msfOn('exploit'), env)).find(l => l.includes('session 1 opened'));
    const base = `[*] Command shell session 1 opened (${LHOST}:4444 -> ${TARGET})`;
    assert.equal(session(ENV), `${base} at 2027-01-01 10:11:12 +0000`);
    assert.equal(session({ when: '2027-01-01 10:11 UTC' }), `${base} at 2027-01-01 10:11:00 +0000`);
    assert.equal(session(null), base);
    // no network, no player address: no handler line and no bracket
    const lost = { ...held, network: null, networks: [] };
    assert.ok(lost.hosts.length, 'the target is still listed');
    const lines = [...F.started(runOffer('exploit'), lost, msfOn('exploit')), ...F.result(runOffer('exploit'), won, lost, msfOn('exploit'))];
    const text = plain(lines).join('\n');
    assert.doesNotMatch(text, /handler/);
    assert.match(text, /Command shell session 1 opened$/m);
});

test('framework run: an exploit that worked with no session says so; auxiliary and a session do not', () => {
    const END = '[*] Exploit completed, but no session was created.';
    const run = (kind, answer) => plain(F.result(runOffer(kind), answer, held, msfOn(kind), ENV));
    for (const grant of ['credential', 'record']) {
        const lines = run('exploit', { success: true, grant });
        assert.equal(lines.filter(l => l === END).length, 1, grant);
        assert.ok(!run('auxiliary', { success: true, grant }).includes(END), grant);
    }
    assert.ok(!run('exploit', { success: true, grant: 'session', session: { displayName: 'Sam' } }).includes(END));
    // the request itself failed: our note alone
    assert.equal(F.result(runOffer('exploit'), null, held, msfOn('exploit'), ENV).length, 1);
});

test('framework run: a need with no label falls back to the shared words, with no dangling dash', () => {
    const shared = OM.refusalText('need_unmet');
    const answer = { success: false, reason: 'need_unmet' };
    for (const kind of Object.keys(kinds)) {
        const first = plain(F.result(runOffer(kind), answer, held, msfOn(kind), ENV))[0];
        assert.ok(first.endsWith(` - ${shared}`), first);
    }
});

test('framework run: the why line shows a finding\'s placeholder id and date as the rest of the console does', () => {
    const view = structuredClone(held);
    Object.assign(OM.findFinding(view, 'f1').finding, { class: 'unpatched', summary: 'Fixed in CVE-0000-31416 on 0000-03-01.' });
    view.techniques.missing_updates.families = [{ name: 'Old builds', about: 'a build with published fixes missing' }];
    view.techniques.default_logins.families = [{ name: 'Factory accounts', about: 'an account left as shipped' }];
    for (const kind of Object.keys(kinds)) {
        const o = offer('use', fid('f1'), kinds[kind]);
        o.target = OM.useTarget(kinds[kind], fid('f1'));
        const text = plain(F.result(o, { success: false, reason: 'wrong_class' }, view, msfOn(kind), ENV)).join('\n');
        assert.match(text, /didn't fit\..*This one: Fixed in CVE-\d{4}-\d+ on \d{4}-\d\d-\d\d/, `${kind}: ${text}`);
        assert.doesNotMatch(text, /0000/, kind);
    }
});

test('framework run: a repeat prints the whole run again and says it has worked here before', () => {
    for (const kind of Object.keys(kinds)) {
        const won = { success: true, grant: 'session', session: { displayName: 'Sam' } };
        const first = plain(F.result(runOffer(kind), won, held, msfOn(kind), ENV));
        const again = plain(F.result(runOffer(kind), { ...won, already: true }, held, msfOn(kind), ENV));
        assert.deepEqual(again.filter(l => l !== 'Already worked here.'), first, kind);
        assert.equal(again.length, first.length + 1, kind);
        assert.ok(first.some(l => l.includes('Command shell session 1 opened')));
        const end = first.indexOf(AUX_END[1]);
        assert.equal(end >= 0, kind === 'auxiliary');
    }
});

test('framework check: at the msf prompt with the module, and the plain lines elsewhere', () => {
    const f1 = OM.findFinding(states, 'f1').finding;
    const o = offer('confirm', f1.id);
    for (const kind of Object.keys(kinds)) {
        const yes = plain(F.result(o, { success: true, finding: { ...f1, status: 'confirmed' } }, held, msfOn(kind)));
        assert.deepEqual(yes.slice(0, 2), [`[+] ${TARGET} - The target is vulnerable.`, 'f1 is real.']);
        const no = plain(F.result(o, { success: true, finding: { ...f1, status: 'false', falseBecause: 'It is patched.' } }, held, msfOn(kind)));
        assert.deepEqual(no.slice(0, 2), [`[-] ${TARGET} - The target is not exploitable. It is patched.`, 'f1 is not real.']);
    }
    for (const mode of [null, { prompt: 'shell' }, { prompt: 'msf', module: null }]) {
        assert.equal(plain(F.result(o, { success: true, finding: { ...f1, status: 'confirmed' } }, held, mode))[0], `[+] ${TARGET} - f1 is real.`);
    }
});

test('a decoy and a weakness read the same before a confirm', () => {
    const v = structuredClone(states);
    const web = v.hosts[0];
    const mk = (id, alias, status) => ({ id, alias, hostId: web.id, service: 'web', class: 'unpatched', severity: 'low', summary: 'S.', status });
    web.findings = [mk('print01.web.weak', 'f7', 'unconfirmed'), mk('print01.web.decoy', 'f8', 'unconfirmed')];
    v.networks = [];
    const norm = (lines, alias) => show(lines).replace(/CVE-\d{4}-9\d{5}/g, 'ADV').replace(/\d{4}-\d\d-\d\d/g, 'DATE').replace(new RegExp(alias, 'g'), 'fX').replace(/auxiliary\/scanner\/web\/\w+/g, 'MOD');
    for (const [name, fn] of [['info', (a) => F.info(v, { prompt: 'msf', module: OM.findFinding(v, a).finding.id, technique: 'phish' })],
        ['options', (a) => F.showOptions(v, { prompt: 'msf', module: OM.findFinding(v, a).finding.id, technique: 'phish' })]]) {
        assert.equal(norm(fn('f7'), 'f7'), norm(fn('f8'), 'f8'), name);
    }
    const one = (alias) => norm(F.started(offer('confirm', alias), v).concat(F.started(offer('use', alias, 'phish'), v)), alias);
    assert.equal(one('f7'), one('f8'));
    // Both sit on one path: search lists it once, as the real tool does, and the row names neither finding
    const rows = show(F.search(v)).split('\n').map(l => l.trim()).filter(l => /^\d/.test(l));
    assert.ok(rows.length >= 1, show(F.search(v)));
    assert.equal(new Set(rows.map(l => l.split(/\s+/)[1])).size, rows.length, 'one row per path');
    assert.ok(!rows.some(l => /\bf[78]\b/.test(l)), rows.join('\n'));
});

test('every fixed string is listed, pure and safe', () => {
    assert.ok(Object.isFrozen(F.TEMPLATES));
    assert.equal(F.id, 'framework-console');
    assert.deepEqual(F.result(offer('use', fid('f1'), 'phish'), { success: false, reason: 'locked' }, states), F.result(offer('use', fid('f1'), 'phish'), { success: false, reason: 'locked' }, states));
    const src = readFileSync(join(NV, 'cli-gen/framework-console.js'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'|"[^"\n]*"/g, "''");
    assert.doesNotMatch(code, /\b(window|document|localStorage|Date|Math\.random|innerHTML|outerHTML|eval|setTimeout|setInterval)\b/);
    assert.doesNotMatch(src.replace(/^import[\s\S]*?;\n/gm, ''), /simulated/i);
    const imports = [...src.matchAll(/from '([^']+)'/g)].map(m => m[1]).sort();
    assert.deepEqual(imports, ['../attack-fit.js', '../attack-words.js', '../ops-model.js', '../realism/failures.js', '../realism/index.js', '../terminal-grammar.js', '../view-texts.js', './defaults.js', './msf-banner.js', './msf-table.js', './run-lands.js', './session-fs.js']);
    for (const t of F.TEMPLATES) assert.equal(typeof t, 'string');
});

test('the built finding id is never printed', () => {
    const all = [F.search(states), F.info(states, mode('f1')), F.started(offer('confirm', fid('f1')), states)].map(show).join('');
    assert.ok(!all.includes(fid('f1')));
});

// ---------------------------------------------------------------------------------------------
// The *.before-confirm goldens cover the generator only: in play `run` checks an untested finding first.
// The authored `cli` fixtures (Ops S6 unit 24): golden files over a view with every `cli` field served. A confirm
// and a use are written as the Terminal logs them (the echo, the `started` lines, the result). New files only.
// ---------------------------------------------------------------------------------------------
const authoredSteps = [];
for (const name of AU.AUTHORED) {
    const listing = AU.stageView(name, 'confirm');
    const ans = AU.answers(name);
    const id = (alias) => OM.findFinding(listing, alias).finding.id;
    const confirmed = (alias) => {
        const v = AU.clone(listing);
        for (const r of [...v.hosts, ...v.networks.flatMap(b => b.hosts)]) for (const f of r.findings || []) if (f.alias === alias) { f.status = 'confirmed'; f.needs = []; }
        return v;
    };
    const msf = (alias, technique = null) => ({ prompt: 'msf', module: id(alias), technique: technique || F.moduleFor(listing, alias).attackId });
    authoredSteps.push(
        [name, 'search.all', () => F.search(listing)],
        [name, 'search.word', () => F.search(listing, 'filehold')],
        [name, 'search.address', () => F.search(listing, '10.40.0.4')],
        [name, 'info.f1', () => F.info(listing, msf('f1'))],
        [name, 'info.f2', () => F.info(listing, msf('f2'))],
        [name, 'info.f3', () => F.info(listing, msf('f3'))],
        [name, 'info.f4', () => F.info(listing, msf('f4'))],
        [name, 'info.f1.confirmed', () => F.info(confirmed('f1'), msf('f1'))],
        [name, 'options.f1', () => F.showOptions(listing, msf('f1'))],
        [name, 'options.f1.technique', () => F.showOptions(listing, msf('f1', 'update_notes'))],
        [name, 'options.f4', () => F.showOptions(listing, msf('f4'))],
        [name, 'confirm.f1.confirmed', () => AU.moveLines(listing, AU.confirmOffer(id('f1')), ans.confirm(id('f1')))],
        [name, 'confirm.f2.false', () => AU.moveLines(listing, AU.confirmOffer(id('f2')), ans.confirm(id('f2'), 'false'))],
        [name, 'confirm.f4.confirmed', () => AU.moveLines(listing, AU.confirmOffer(id('f4')), ans.confirm(id('f4')))],
        [name, 'use.f1.session', () => AU.moveLines(confirmed('f1'), AU.useOffer(id('f1'), 'update_notes'), ans.session)],
        [name, 'use.f1.before-confirm', () => AU.moveLines(listing, AU.useOffer(id('f1'), 'update_notes'), { success: false, reason: 'not_confirmed' })],
        [name, 'use.f2.before-confirm', () => AU.moveLines(listing, AU.useOffer(id('f2'), 'update_notes'), { success: false, reason: 'not_confirmed' })]
    );
}

for (const [name, step, make] of authoredSteps) {
    test(`golden ${name}.${step}`, () => {
        const file = join(GOLD, `${name}.${step}.txt`);
        const got = AU.show(make());
        if (process.env.UPDATE_GOLDEN === '1' && !existsSync(file)) writeFileSync(file, got);
        assert.equal(got, readFileSync(file, 'utf8'), `${name}.${step}`);
        assert.equal(AU.show(make()), got, 'called twice, equal lines');
    });
}

test('authored fixtures: the address, the references and the module reach the lines', () => {
    const v = AU.stageView('cli_authored_entries', 'confirm');
    const f = (a) => OM.findFinding(v, a).finding;
    const msf = (a, technique) => ({ prompt: 'msf', module: f(a).id, technique });
    const info = show(F.info(v, msf('f1', 'update_notes')));
    assert.match(info, /Target: \]files01\.office\.lan \(10\.20\.0\.10\)\n\[head\|  Port: \]445\n/);
    assert.match(info, /References:/);
    assert.match(info, /TRN-2026-0101/);
    assert.match(info, /exploit\/multi\/smb\/tarnwick_filehold_update_notes/);
    assert.match(show(F.showOptions(v, msf('f1', 'update_notes'))), /RHOSTS\s+10\.20\.0\.10/);
    assert.match(show(F.showOptions(v, msf('f4', 'settings_review'))), /RHOSTS\s+10\.40\.0\.4/);
    const lines = AU.show(AU.moveLines(v, AU.confirmOffer(f('f1').id), AU.answers('cli_authored_entries').confirm(f('f1').id)));
    assert.match(lines, /\[note\|\[\*\]\] 10\.20\.0\.10:445 - Checking whether f1 is real/);
    assert.match(lines, /\[ok\|\[\+\]\] 10\.20\.0\.10:445 - f1 is real\./);
    // The line after a session opens names the machine by its address, never its row id
    for (const [mode, want] of [[null, 'Type open 10.20.0.10 to use it.'], [{ prompt: 'msf' }, 'Type sessions -i 1 to use it.']]) {
        const after = F.result(AU.useOffer(f('f1').id, 'update_notes'), AU.answers('cli_authored_entries').session, v, mode);
        assert.equal(after[after.length - 1][0].text, want);
    }
    const bare = show(F.info(AU.stageView('cli_authored_bare', 'confirm'), msf('f1', 'update_notes')));
    assert.match(bare, /CVE-2026-9\d{5}/);
});

test('authored fixtures: a decoy and a weakness with entries of equal form read the same before a confirm', () => {
    for (const name of AU.AUTHORED) {
        const v = AU.stageView(name, 'confirm');
        const ans = AU.answers(name);
        const a = OM.findFinding(v, 'f1').finding;
        const d = OM.findFinding(v, 'f2').finding;
        assert.equal(a.class, d.class);
        assert.equal(a.severity, d.severity);
        assert.equal(a.status, d.status);
        assert.deepEqual(Object.keys(a.cli), Object.keys(d.cli), 'the entries have the same form');
        assert.equal((a.cli.advisories || []).length, (d.cli.advisories || []).length);
        assert.equal((a.cli.output || []).length, (d.cli.output || []).length);
        // one placeholder for every text an entry carries (and the summary, which is also the entry's)
        const flat = (f) => (text) => {
            let out = text;
            for (const t of [...AU.entryTexts(f), f.summary].flatMap(x => [x, x.replace('-0000-', '-2026-')]).sort((x, y) => y.length - x.length)) out = out.split(t).join('TEXT');
            return out.replace(/\b\d{4}-\d\d-\d\d\b/g, 'DATE').replace(/use \d+;/g, 'use N;').replace(/CVE-\d{4}-9\d{5}/g, 'ADV').replace(new RegExp(`\\b${f.alias}\\b`, 'g'), 'fX').replace(/^[ ]*\d+ /gm, 'N ').replace(/[ ]+/g, ' ');
        };
        const lines = (f) => {
            const m = () => ({ prompt: 'msf', module: f.id, technique: 'update_notes' });
            const offerC = AU.confirmOffer(f.id);
            const offerU = AU.useOffer(f.id, 'update_notes');
            return {
                info: show(F.info(v, m())),
                options: show(F.showOptions(v, m())),
                confirmStarted: show(F.started(offerC, v)),
                useStarted: show(F.started(offerU, v)),
                useBefore: AU.show(AU.moveLines(v, offerU, { success: false, reason: 'not_confirmed' })),
                // one row for the path both share, naming neither
                row: show(F.search(v)).split('\n').filter(l => l.includes('_update_notes ') && !l.includes(`(${f.alias})`)).join('\n')
            };
        };
        const x = lines(a), y = lines(d);
        for (const key of Object.keys(x)) {
            assert.notEqual(x[key].length, 0, key);
            assert.equal(flat(a)(x[key]), flat(d)(y[key]), `${name} ${key}`);
        }
        assert.ok(ans);
    }
});

test('R1-C11: sessions names the account only where Panels do: a locked session reads Locked', () => {
    const v = viewOf('technique_session');
    const text = (view) => show(F.sessions(view));
    const open = JSON.parse(JSON.stringify(v));
    const rows = [...open.hosts, ...(open.networks || []).flatMap(n => n.hosts || [])].filter(r => r.session);
    assert.ok(rows.length, 'the fixture holds a session');
    const who = rows[0].session.displayName || rows[0].session.username;
    assert.ok(text(open).includes(who));
    for (const r of rows) { r.kind = 'pc'; r.session.locked = true; }
    assert.ok(!text(open).includes(who), text(open));
    assert.ok(text(open).includes('Locked'));
});

// One span per cell (Ops follow-up B3). msf-table pads each cell's text to its width, so the plain text lines up too
test('framework tables: one span per cell, a width on every cell but the last, text padded to the width', () => {
    const tables = [F.search(states), F.showOptions(states, mode('f1')), F.sessions(states), F.hosts(states)].filter(t => t.length);
    let checked = 0;
    for (const lines of tables) {
        // The narrow log's line break (an empty span, msf-table.js breakAt) is not a cell
        const rows = lines.filter(l => l.some(s => s.w !== undefined)).map(l => (/^ +$/.test(l[0].text) ? l.slice(1) : l))
            .map(l => l.filter(s => !(s.cls === 'network-term-break' && s.text === '')));
        if (rows.length < 2) continue;
        checked++;
        for (const r of rows) {
            assert.equal(r.length, rows[0].length, 'one cell per column');
            r.forEach((s, i) => {
                if (i === r.length - 1) { assert.equal(s.w, undefined, 'the last cell has no width'); return; }
                assert.equal(s.w, rows[0][i].w, 'one width per column');
                assert.ok(s.w >= 1 && s.w <= 80 && Number.isInteger(s.w));
                assert.ok(s.text.length === s.w || s.w === 80, JSON.stringify(s.text));
                assert.ok(s.text.endsWith(' '), JSON.stringify(s.text));
            });
        }
        assert.equal(rows[0][0].cls, 'head');
    }
    assert.ok(checked >= 3, `tables checked: ${checked}`);
    assert.ok(F.search(states).some(l => l.some(s => s.w !== undefined)), 'search draws cells');
    assert.ok(F.showOptions(states, mode('f1')).some(l => l.some(s => s.w !== undefined)), 'options draws cells');
});

// Sweep honesty (R4): the sweep no longer prints a host's name, state or account; `hosts` shows them, as Panels do
test('hosts shows each found host\'s state as downState has it, its own name and its open account', async () => {
    const { downState } = await import(pathToFileURL(join(NV, 'view-controls.js')));
    const d = fx('host_states');
    const base = { ...d.footholds[0], techniques: {} };
    for (const row of base.hosts) {
        const v = { ...base, hosts: [row], networks: [] };
        const flat = F.hosts(v).map(l => l.map(s => s.text).join(''));
        const body = flat.slice(6).join('\n');
        const ds = downState(row);
        for (const t of [ds.tag, ds.reason, ds.kept ? `Session kept: ${ds.kept}` : null].filter(Boolean)) assert.ok(body.includes(t), `${row.id} ${t}`);
        if (typeof row.name === 'string' && row.name) assert.ok(body.includes(row.name), `${row.id} name`);
    }
    const pc = { ...base.hosts[0], kind: 'pc', responding: true, remoteSignIn: true, session: { username: 'sam', displayName: 'Sam', access: 'admin' } };
    const open = F.hosts({ ...base, hosts: [pc], networks: [] }).map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(open.includes('account: Sam admin') && !open.includes('no screen'));
    // LF6: a headless machine (the server's host_row flag) says so in comments
    const box = F.hosts({ ...base, hosts: [{ ...pc, headless: true }], networks: [] }).map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(box.includes(`${pc.name}; no screen; account: Sam admin`), box);
    const locked = F.hosts({ ...base, hosts: [{ ...pc, session: { ...pc.session, locked: true } }], networks: [] }).map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(locked.includes('Locked') && !locked.includes('Sam'));
    const down = F.hosts({ ...base, hosts: [{ ...pc, responding: false, heldAs: 'Sam' }], networks: [] }).map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(down.includes('(powered down); Session kept: Sam') && !down.includes('account:'));
    const head = F.hosts({ ...base, hosts: [pc], networks: [] }).find(l => l.some(s => s.cls === 'head' && s.w !== undefined));
    assert.deepEqual(head.map(s => s.text.trim()).filter(Boolean), ['address', 'name', 'purpose', 'info', 'comments']);
    // LF7: a network with no route keeps its rows, marked as the map marks them, with no account
    const downBlocks = base.networks.filter(b => b.route === 'down');
    assert.ok(downBlocks.length, 'the fixture has a network with no route');
    const all = F.hosts(base).map(l => l.map(s => s.text).join('')).join('\n');
    for (const b of downBlocks) for (const row of b.hosts) {
        const ds = downState(row, { inDownBlock: true });
        const line = all.split('\n').find(l => l.includes(row.name));
        assert.ok(line, `${row.id} listed`);
        for (const t of [ds.tag, ds.reason]) assert.ok(line.includes(t), `${row.id} ${t}`);
    }
    const kept = F.hosts({ ...base, networks: [{ ...downBlocks[0], hosts: [{ ...pc, id: 'far_pc', heldAs: 'Sam' }] }] })
        .map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(kept.includes('(down); No route; Session kept: Sam') && !kept.includes('account:'));
    // A row through a link whose PC is off reads as the map reads it
    const via = { ...pc, via: 'desk_pc', sourceHost: 'Desk PC', responding: false };
    const viaText = F.hosts({ ...base, hosts: [via], networks: [] }).map(l => l.map(s => s.text).join('')).join('\n');
    const vds = downState(via);
    assert.ok(viaText.includes(`${vds.tag}; ${vds.reason}`), viaText);
    // Nothing listable and a network with no route: the link is named as the reason, not a sweep
    const none = F.hosts({ ...base, hosts: [], networks: [{ ...downBlocks[0], hosts: [] }] }).map(l => l.map(s => s.text).join('')).join('\n');
    assert.ok(none.includes('A network link is not responding') && !none.includes('Sweep the network first'));
});

// hosts -c/-S and services -p/-S (grammar: terminal-grammar.js doListing); -R picks one address for the renderer
test('hosts and services: -S matches any cell as plain text, -p keeps ports in range, -c picks columns', () => {
    const d = fx('host_states');
    const v = { ...d.footholds[0], techniques: {} };
    const flat = (ls) => ls.map(l => l.map(s => s.text).join('').trimEnd());
    const all = flat(F.hosts(v));
    const some = flat(F.hosts(v, { search: 'KIOSK' }));
    assert.equal(some.filter(l => /^ +\d/.test(l)).length, 1);
    assert.ok(some.some(l => l.includes('Kiosk')));
    // Three on the own network and one in far_net, which has no route
    assert.equal(all.filter(l => /^ +\d/.test(l)).length, 4);
    // A pattern character is only a character
    assert.equal(flat(F.hosts(v, { search: '.*' })).filter(l => /^ +\d/.test(l)).length, 0);
    // Nothing kept: the empty table, as the real tool prints it, not the "sweep first" note
    const none = F.hosts(v, { search: 'nothing-here' });
    assert.ok(none.some(l => l.some(s => s.cls === 'head' && s.text.trim() === 'address')));
    assert.ok(!flat(none).join('\n').includes('Sweep the network first'));
    const cols = F.hosts(v, { columns: ['address', 'info'] }).find(l => l.some(s => s.cls === 'head' && s.w !== undefined));
    assert.deepEqual(cols.map(s => s.text.trim()).filter(Boolean), ['address', 'info']);
    const svc = { ...v, hosts: [{ ...v.hosts[0], scanned: true, services: [{ name: 'ssh', port: 22, product: 'OpenSSH' }, { name: 'http', port: 80, product: 'nginx' }, { name: 'rdp', port: 3389 }] }], networks: [] };
    const ports = (o) => flat(F.services(svc, o)).filter(l => /^ +\d/.test(l)).map(l => l.trim().split(/ +/)[1]);
    assert.deepEqual(ports({}), ['22', '80', '3389']);
    assert.deepEqual(ports({ ports: [[1, 100]] }), ['22', '80']);
    assert.deepEqual(ports({ ports: [[3389, 3389]], search: 'rdp' }), ['3389']);
    assert.deepEqual(ports({ search: 'nginx' }), ['80']);
});

test('hosts -R / services -R: one match gives the address; none, several or a link down set nothing and say why', () => {
    const d = fx('host_states');
    const v = { ...d.footholds[0], techniques: {} };
    const one = F.rhostsPick(v, 'hosts', { search: 'kiosk' });
    assert.match(one.address, /^\d+\.\d+\.\d+\.\d+$/);
    assert.deepEqual(one.lines, []);
    const none = F.rhostsPick(v, 'hosts', { search: 'nothing-here' });
    assert.equal(none.address, null);
    assert.deepEqual(none.lines, [[{ text: 'Nothing matched, so RHOSTS is unchanged.', cls: 'note' }]]);
    const many = F.rhostsPick(v, 'hosts', {});
    assert.equal(many.address, null);
    assert.equal(many.lines[0][0].cls, 'note');
    for (const l of F.hosts(v).slice(6, -1)) assert.ok(many.lines[0][0].text.includes(l[1].text.trim()), 'names every match');
    const svc = { ...v, hosts: [{ ...v.hosts[0], scanned: true, services: [{ name: 'ssh', port: 22 }, { name: 'http', port: 80 }] }], networks: [] };
    // Two services on one host are one target
    assert.ok(F.rhostsPick(svc, 'services', {}).address);
    assert.equal(F.rhostsPick(svc, 'services', { ports: [[443, 443]] }).address, null);
    // A host in a network with no route is behind a link that is not responding
    const far = F.rhostsPick(v, 'hosts', { search: 'far pc' });
    assert.equal(far.address, null);
    assert.match(far.lines[0][0].text, /^The link to \S+ is not responding, so RHOSTS is unchanged\.$/);
    const off = { ...v, hosts: [{ ...v.hosts[0], via: 'desk_pc', responding: false }], networks: [] };
    const down = F.rhostsPick(off, 'hosts', {});
    assert.equal(down.address, null);
    assert.match(down.lines[0][0].text, /not responding, so RHOSTS is unchanged/);
});

test('services info: product and version, then the served banner; a banner holding both stands alone', () => {
    const v = { ...fx('host_states').footholds[0], techniques: {}, networks: [] };
    const info = (svc) => F.services({ ...v, hosts: [{ ...v.hosts[0], scanned: true, services: [svc] }] })
        .map(l => l.map(s => s.text).join('').trimEnd()).find(l => /^ +\d/.test(l));
    assert.match(info({ name: 'ssh', port: 22, product: 'OpenSSH', version: '8.2' }), /OpenSSH 8\.2$/);
    assert.match(info({ name: 'ssh', port: 22, product: 'OpenSSH', version: '8.2', cli: { banner: 'protocol 2.0' } }), /OpenSSH 8\.2 protocol 2\.0$/);
    assert.match(info({ name: 'ssh', port: 22, product: 'OpenSSH', version: '8.2', cli: { banner: 'SSH-2.0-OpenSSH 8.2 Ubuntu' } }), / SSH-2\.0-OpenSSH 8\.2 Ubuntu$/);
});

test('creds: a count of held, uncracked hashes is one note after the list; no count, no note', () => {
    const flat = (ls) => ls.map(l => l.map(s => s.text).join(''));
    const rows = [{ owner: 'R. Patel', source: 'captured', where: 'Phish page', value: 'never-printed' }];
    assert.ok(!flat(F.creds(rows)).some(l => /hash/.test(l)));
    const three = F.creds(rows, 3);
    assert.deepEqual(three.slice(-2), [[{ text: 'You hold 3 captured password hashes that are not cracked yet. Your capture log opens the cracker.', cls: 'note' }],
        [{ text: 'Crack a captured hash at the $ prompt: ls ~/loot, then john.', cls: 'note' }]]);
    assert.ok(!JSON.stringify(three).includes('never-printed'));
    assert.equal(flat(F.creds(null, 1)).at(-2), 'You hold 1 captured password hash that is not cracked yet. Your capture log opens the cracker.');
    for (const bad of [0, -2, 1.5, '2', null]) assert.ok(!flat(F.creds([], bad)).some(l => /hash/.test(l)), String(bad));
});

// FIX_J1 open item: while a finding's kind is hidden ('ask' mode, no class), nothing the framework prints
// may depend on its real kind. One finding, five real kinds (each with its own id, name and kind-naming cli
// words, as the server sends them), masked as the Terminal masks them; once the finding's own id and name
// are replaced by a placeholder, every printout must be the same.
test('masked print: a finding whose kind is hidden prints the same whatever its real kind', () => {
    const CLASSES = ['default_creds', 'unpatched', 'misconfig', 'weak_auth', 'cleartext'];
    const orig = fid('f1');
    const printed = (cls) => {
        const id = `print01.web.${cls}_flaw`;
        const name = `The ${cls.replace('_', ' ')} flaw`;
        const view = structuredClone(held);
        view.techniqueHints = 'ask';
        for (const r of [...view.hosts, ...view.networks[0].hosts]) {
            for (const f of r.findings) {
                if (f.id !== orig) continue;
                Object.assign(f, { id, name, class: cls, cli: { title: `${cls} title`, module: `auxiliary/${cls}/check`, script: `${cls}-check`, advisories: ['TRN-0000-0009'], output: [`${cls} output`] } });
            }
        }
        const masked = OM.maskKinds(view);
        const f = OM.findFinding(masked, 'f1').finding;
        assert.equal(f.kindHidden, true, cls);
        assert.equal(f.class, undefined, cls);
        const first = F.moduleFor(masked, 'f1');
        const m = { prompt: 'msf', module: id, technique: first?.attackId ?? null };
        const out = [
            ['banner', F.banner(masked)], ['search', F.search(masked)], ['search.f1', F.search(masked, 'f1')],
            ['modules', [[{ text: JSON.stringify(F.moduleList(masked).map(x => [x.module, x.title, x.attackId, x.rank])) }]]],
            ['info', F.info(masked, m)], ['options', F.showOptions(masked, m)], ['vulns', F.vulns(masked)],
            ['prompt', [[{ text: JSON.stringify(F.promptMark(m, masked)) }]]]
        ];
        for (const tid of Object.keys(held.techniques)) {
            const o = offer('use', id, tid);
            const mt = { ...m, technique: tid };
            out.push([`info.${tid}`, F.info(masked, mt)], [`started.${tid}`, F.started(o, masked, mt, ENV)]);
            for (const reason of ['wrong_class', 'not_found', 'needs_credentials']) {
                out.push([`fail.${tid}.${reason}`, F.result(o, { success: false, reason }, masked, mt, ENV)]);
            }
        }
        const c = offer('confirm', id);
        out.push(['confirm.started', F.started(c, masked, m, ENV)], ['confirm.false', F.result(c, { success: false, reason: 'wrong_class' }, masked, m, ENV)]);
        const swap = (s) => s.split(id).join('<ID>').split(name).join('<NAME>');
        return out.map(([k, lines]) => `== ${k}\n${swap(show(lines))}`).join('');
    };
    const base = printed(CLASSES[0]);
    assert.ok(base.includes('<ID>') || base.includes('f1'), 'the finding is printed');
    for (const cls of CLASSES.slice(1)) {
        const got = printed(cls);
        if (got === base) continue;
        const a = base.split('\n'), b = got.split('\n');
        const at = a.findIndex((l, i) => l !== b[i]);
        assert.fail(`${cls} prints differently from ${CLASSES[0]} at line ${at}:\n  ${a.slice(Math.max(0, at - 3), at + 2).join('\n  ')}\nvs\n  ${b.slice(Math.max(0, at - 3), at + 2).join('\n  ')}`);
    }
    for (const cls of CLASSES) assert.ok(!base.includes(cls), `the printout names ${cls}`);
});

test('vulns: a finding on the machine also says Panels\u2019 sentence; a hidden kind stays unnamed', () => {
    const sentence = 'Something here looks out of place. Test it to see what.';
    const network = { id: 'pc1.web.a', alias: 'f1', service: 'web', status: 'unconfirmed', summary: 'A network one.' };
    const local = { id: 'pc1.this_machine.a', alias: 'f2', service: 'this_machine', local: true, status: 'unconfirmed',
        summary: sentence, class: 'misconfig', family: { id: 'x', name: 'Loose rule' }, kindHidden: true };
    const view = (findings) => ({ techniqueHints: 'ask', hosts: [{ id: 'pc1', kind: 'pc', host: 'PC1',
        services: [{ name: 'web', port: 80 }], findings }] });
    const text = (findings) => F.vulns(OM.maskKinds(view(findings))).map(l => l.map(s => s.text).join(''));
    const alone = text([network]);
    const both = text([network, local]);
    const at = both.findIndex(l => l.trim() === sentence);
    assert.ok(at > 0);
    assert.equal(both[at].indexOf(sentence), both[at - 1].length - both[at - 1].trimStart().length);
    assert.equal(alone.some(l => l.includes('A network one.')), false);
    assert.doesNotMatch(both.join('\n'), /misconfig|Loose rule/i);
});

test('wrong_class says "machine" for a finding on the machine, and "service" as before for one on a service', () => {
    const view = { hosts: [{ id: 'pc1', kind: 'pc', findings: [
        { id: 'net', alias: 'f1', service: 'web' }, { id: 'loc', alias: 'f2', service: 'this_machine', local: true }] }] };
    const target = (id) => OM.useTarget('card_x', id);
    const line = (id) => OM.refusalLine({ success: false, reason: 'wrong_class' }, view, target(id), { next: false });
    assert.match(line('loc'), /from the one on this machine\.$/);
    assert.match(line('net'), /from the one on this service\.$/);
});
