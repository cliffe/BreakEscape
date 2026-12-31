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
    golden('banner', F.banner());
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

test('show options names the module options, with no TECHNIQUE', () => {
    const lines = show(F.showOptions(states, mode('f1'))).split('\n');
    const names = lines.filter(l => /^[A-Z]{4,}\b/.test(l)).map(l => l.split(' ')[0]);
    assert.deepEqual(names.slice(0, 2), ['RHOSTS', 'RPORT']);
    assert.ok(!names.includes('TECHNIQUE'));
});

test('prompt marks', () => {
    assert.equal(F.promptMark({ prompt: 'shell', module: null, technique: null }, states), '$');
    assert.equal(F.promptMark(mode(null), states), 'msf >');
    assert.equal(F.promptMark(mode('f1'), states), `msf (${F.moduleFor(states, 'f1').module}) >`);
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

test('refusal words are the shared ones', () => {
    for (const code of CODES) {
        const text = show(F.result(offer('use', fid('f1'), 'phish'), { success: false, reason: code }, states));
        assert.ok(text.includes(OM.refusalText(code)), code);
    }
});

test('a decoy and a weakness read the same before a confirm', () => {
    const v = structuredClone(states);
    const web = v.hosts[0];
    const mk = (id, alias, status) => ({ id, alias, hostId: web.id, service: 'web', class: 'unpatched', severity: 'low', summary: 'S.', status });
    web.findings = [mk('print01.web.weak', 'f7', 'unconfirmed'), mk('print01.web.decoy', 'f8', 'unconfirmed')];
    v.networks = [];
    const norm = (lines, alias) => show(lines).replace(/VDB-\d{4}-\d+/g, 'ADV').replace(/\d{4}-\d\d-\d\d/g, 'DATE').replace(new RegExp(alias, 'g'), 'fX').replace(/auxiliary\/scanner\/web\/\w+/g, 'MOD');
    for (const [name, fn] of [['info', (a) => F.info(v, { prompt: 'msf', module: OM.findFinding(v, a).finding.id, technique: 'phish' })],
        ['options', (a) => F.showOptions(v, { prompt: 'msf', module: OM.findFinding(v, a).finding.id, technique: 'phish' })]]) {
        assert.equal(norm(fn('f7'), 'f7'), norm(fn('f8'), 'f8'), name);
    }
    const one = (alias) => norm(F.started(offer('confirm', alias), v).concat(F.started(offer('use', alias, 'phish'), v)), alias);
    assert.equal(one('f7'), one('f8'));
    const rows = show(F.search(v)).split('\n').filter(l => /^\d/.test(l)).map(l => l.replace(/f[78]/g, 'fX').replace(/^\d+/, 'N').replace(/\d{4}-\d\d-\d\d/, 'DATE').replace(/auxiliary\/scanner\/web\/\w+/, 'MOD'));
    assert.ok(rows.length >= 2 && rows.length % 2 === 0);
    assert.deepEqual(rows.slice(0, rows.length / 2), rows.slice(rows.length / 2));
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
    assert.deepEqual(imports, ['../attack-fit.js', '../attack-words.js', '../ops-model.js', '../realism/failures.js', '../realism/index.js', '../terminal-grammar.js', '../view-texts.js', './defaults.js']);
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
    assert.match(info, /Target: \]files01 \(10\.20\.0\.10\)\n\[head\|Port: \]445\n/);
    assert.match(info, /References:/);
    assert.match(info, /TRN-0000-0101/);
    assert.match(info, /exploit\/multi\/smb\/tarnwick_filehold_update_notes/);
    assert.match(show(F.showOptions(v, msf('f1', 'update_notes'))), /RHOSTS\s+10\.20\.0\.10/);
    assert.match(show(F.showOptions(v, msf('f4', 'settings_review'))), /RHOSTS\s+10\.40\.0\.4/);
    const lines = AU.show(AU.moveLines(v, AU.confirmOffer(f('f1').id), AU.answers('cli_authored_entries').confirm(f('f1').id)));
    assert.match(lines, /\[note\|\[\*\]\] 10\.20\.0\.10:445 \(File server\) - Checking whether f1 is real/);
    assert.match(lines, /\[ok\|\[\+\]\] 10\.20\.0\.10:445 \(File server\) - f1 is real\./);
    const bare = show(F.info(AU.stageView('cli_authored_bare', 'confirm'), msf('f1', 'update_notes')));
    assert.match(bare, /VDB-\d{4}-\d+/);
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
            for (const t of [...AU.entryTexts(f), f.summary].sort((x, y) => y.length - x.length)) out = out.split(t).join('TEXT');
            return out.replace(/\b\d{4}-\d\d-\d\d\b/g, 'DATE').replace(/use \d+;/g, 'use N;').replace(/VDB-\d{4}-\d+/g, 'ADV').replace(new RegExp(`\\b${f.alias}\\b`, 'g'), 'fX').replace(/^\d+ /gm, 'N ').replace(/[ ]+/g, ' ');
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
                row: show(F.search(v)).split('\n').filter(l => l.includes('_update_notes ') && l.includes(`(${f.alias})`)).join('\n')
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

// One span per cell (Ops follow-up B3)
test('framework tables: one span per cell, a width on every cell but the last, no padding spaces', () => {
    const tables = [F.search(states), F.showOptions(states, mode('f1')), F.sessions(states)].filter(t => t.length);
    for (const lines of tables) {
        const rows = lines.filter(l => l.some(s => s.w !== undefined));
        if (rows.length < 2) continue;
        for (const r of rows) {
            r.forEach((s, i) => {
                if (i === r.length - 1) { assert.equal(s.w, undefined, 'the last cell has no width'); return; }
                assert.equal(s.w, rows[0][i].w, 'one width per column');
                assert.ok(s.w >= 1 && s.w <= 80 && Number.isInteger(s.w));
                assert.ok(s.text.endsWith(' ') && !/ {2}/.test(s.text), JSON.stringify(s.text));
            });
        }
        assert.equal(rows[0][0].cls, 'head');
    }
    assert.ok(F.search(states).some(l => l.some(s => s.w !== undefined)), 'search draws cells');
    assert.ok(F.showOptions(states, mode('f1')).some(l => l.some(s => s.w !== undefined)), 'options draws cells');
});
