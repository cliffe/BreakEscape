// cli-gen/defaults.js (Ops S6 unit 06)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, '../../public/break_escape/js/minigames/network-view/cli-gen/defaults.js');
const D = await import(pathToFileURL(file));
const OM = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/network-view/ops-model.js')));

const svc = { name: 'file-share', label: 'files', port: 445 };
const finding = { id: 'a.file-share.x', alias: 'f1', service: 'file-share', class: 'unpatched', severity: 'high' };

test('service defaults', () => {
    assert.deepEqual(D.serviceCli(svc), { protocol: 'tcp', service: 'file-share' });
    assert.deepEqual(D.serviceCli({ name: 'dns', cli: { protocol: 'udp', service: 'domain', banner: 'B' } }), { protocol: 'udp', service: 'domain', banner: 'B' });
    assert.deepEqual(D.serviceCli({ name: 'dns', cli: { protocol: 'udp' } }), { protocol: 'udp', service: 'dns' });
});

test('finding defaults', () => {
    assert.deepEqual(D.findingCli(finding, svc), {
        title: `${OM.classWord(finding.class)} on files`,
        module: 'auxiliary/scanner/file_share/unpatched_f1',
        script: 'file-share-unpatched',
        advisories: ['CVE-2026-917946'],
        disclosure: '2026-11-10'
    });
    // The start day sets the year; a saved number wins over the seeded one
    const adv = { day: '2031-03-02', numbers: { [finding.id]: '17947' } };
    assert.deepEqual(D.findingCli(finding, svc, adv).advisories, ['CVE-2031-917947']);
    assert.equal(D.findingCli(finding, svc, adv).disclosure, '2030-11-10');
});

test('a served field wins field by field', () => {
    const f = { ...finding, cli: { module: 'm/x', advisories: ['A-0000-1'], output: ['line'] } };
    const out = D.findingCli(f, svc);
    assert.equal(out.module, 'm/x');
    assert.equal(out.script, 'file-share-unpatched');
    assert.equal(out.title, `${OM.classWord(f.class)} on files`);
    assert.deepEqual(out.advisories, ['A-0000-1']);
    assert.deepEqual(out.output, ['line']);
});

test('a decoy and a weakness with no cli get defaults of the same form', () => {
    const decoy = { id: 'd', alias: 'f2', service: 'web', class: 'unpatched', severity: 'low', status: 'false' };
    const weak = { id: 'w', alias: 'f3', service: 'web', class: 'weak_auth', severity: 'medium' };
    const web = { name: 'web', label: 'web' };
    const a = D.findingCli(decoy, web), b = D.findingCli(weak, web);
    assert.deepEqual(Object.keys(a), Object.keys(b));
    assert.deepEqual(Object.keys(a), ['title', 'module', 'script', 'advisories', 'disclosure']);
    assert.match(a.advisories[0], /^CVE-2026-9\d{5}$/);
    assert.deepEqual(b.advisories, []);
    assert.equal(b.disclosure, '');
});

test('hostTarget and rangeSize', () => {
    assert.equal(D.hostTarget({ id: 'h1', address: '10.0.0.5' }), '10.0.0.5');
    assert.equal(D.hostTarget({ id: 'h1' }), 'h1');
    assert.equal(D.rangeSize('10.0.0.0/24'), 256);
    assert.equal(D.rangeSize('10.0.0.0/30'), 4);
    assert.equal(D.rangeSize('lan'), 0);
});

test('pure: equal output twice, no global read', () => {
    assert.deepEqual(D.findingCli(finding, svc), D.findingCli(finding, svc));
    assert.deepEqual(D.serviceCli(svc), D.serviceCli(svc));
    assert.doesNotMatch(readFileSync(file, 'utf8'), /\b(window|document|localStorage|Date|Math\.random)\b/);
});

// R2-10: `sessionShown` mirrors `hostAction` (a generator may not import view-controls.js), so the two must agree
test('sessionShown is open or locked exactly when hostAction is, over the session fixtures and every row shape', async () => {
    const VC = await import(pathToFileURL(join(here, '../../public/break_escape/js/minigames/network-view/view-controls.js')));
    const rows = [];
    const dir = join(here, 'fixtures/network-view');
    for (const name of ['locked_session', 'admin_session', 'technique_session', 'host_states', 'swept_hosts', 'pivot_open', 'pivot_locked', 'planted_box']) {
        const d = JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));
        for (const f of d.footholds || []) rows.push(...(f.hosts || []), ...(f.networks || []).flatMap(b => b.hosts || []));
    }
    // every combination of the fields the two functions read
    for (const responding of [undefined, false]) for (const remote of [undefined, true, false]) {
        for (const session of [undefined, { via: 'claim' }, { via: 'technique' }, { via: 'technique', locked: true }, { via: 'technique', openHere: true }, { via: 'technique', locked: true, openHere: true }]) {
            rows.push({ id: 'x', kind: 'pc', responding, remoteSignIn: remote, session });
        }
    }
    assert.ok(rows.length > 40);
    for (const row of rows) {
        const action = VC.hostAction(row);
        const shown = D.sessionShown(row);
        if (row.kind !== 'pc') { assert.equal(shown, null); continue; }
        assert.equal(shown, action === 'open' || action === 'locked' ? action : null, JSON.stringify(row));
    }
});

test('a written placeholder id is shown for the start day; a real-looking id stays; an id naming no year has no date', () => {
    const adv = { day: '2027-06-15', numbers: {} };
    const cli = (id) => D.findingCli({ id: 'x', class: 'unpatched', cli: { advisories: [id] } }, { name: 'web' }, adv);
    assert.deepEqual(cli('CVE-0000-31416').advisories, ['CVE-2027-931416']);
    assert.deepEqual(cli('cve-0000-20201').advisories, ['cve-2027-920201']);
    for (const id of ['CVE-0000-31416', 'cve-0000-20201']) assert.match(cli(id).disclosure, /^202[67]-\d\d-\d\d$/, id);
    for (const id of ['CVE-0000-31416', 'cve-0000-20201']) assert.ok(cli(id).disclosure <= adv.day, id);
    assert.deepEqual(cli('CVE-2019-1234').advisories, ['CVE-2019-1234']);
    assert.match(cli('VDB-2023-31416').disclosure, /^2023-\d\d-\d\d$/);
    // A written id with a year after the start day: the date still comes no later than the start day
    assert.ok(cli('VDB-2031-31416').disclosure <= adv.day);
    assert.equal(cli('VDB-31416').disclosure || '', '');
});

test('written text: placeholder ids and dates are shown for the start day, in title, module, script and output', () => {
    const adv = { day: '2027-01-01', numbers: {} };
    const f = { id: 'x', class: 'unpatched', cli: { title: 'Fix for CVE-0000-31416', module: 'exploit/x/cve_0000_31416_thing', script: 'x-cve-0000-31416',
        output: ['Disclosed: 0000-07-04', 'Published 0000-01-01, see CVE-0000-31416', 7] } };
    const out = D.findingCli(f, { name: 'web' }, adv);
    // with no written advisories, the words name the finding's one shown id and date
    const [id] = out.advisories;
    assert.match(id, /^CVE-2027-9\d{5}$/);
    assert.equal(out.title, `Fix for ${id}`);
    const number = id.split('-')[2];
    assert.equal(out.module, `exploit/x/cve_2027_${number}_thing`);
    assert.equal(out.script, `x-cve-2027-${number}`);
    // each line is read on its own, so the first date in each is the finding's
    assert.deepEqual(out.output, [`Disclosed: ${out.disclosure}`, `Published ${out.disclosure}, see ${id}`, 7]);
    assert.doesNotMatch(JSON.stringify(out), /0000/);
});

test('one text with two placeholder ids and dates keeps them apart; repeats of the first are the finding\'s own', () => {
    const adv = { day: '2027-01-01', numbers: {} };
    const f = { id: 'x', class: 'unpatched', cli: { output: ['CVE-0000-11111 and CVE-0000-22222, CVE-0000-11111', 'Published 0000-01-01, patched 0000-05-01'] } };
    const out = D.findingCli(f, { name: 'web' }, adv);
    const [id] = out.advisories;
    assert.equal(out.output[0], `${id} and CVE-2027-922222, ${id}`);
    assert.equal(out.output[1], `Published ${out.disclosure}, patched 2026-05-01`);
});

test('a kind opened in the window keeps its words; a hidden kind is not named', () => {
    const hidden = D.findingCli({ id: 'a', alias: 'f1', service: 'web', kindHidden: true }, { name: 'web' });
    assert.equal(hidden.module, 'auxiliary/scanner/web/check_f1');
    assert.equal(hidden.script, 'web-check');
    assert.equal(hidden.title, 'Possible vulnerability on web');
    const opened = D.findingCli({ id: 'a', alias: 'f1', service: 'web', class: 'misconfig', kindHidden: true }, { name: 'web' });
    assert.equal(opened.module, 'auxiliary/scanner/web/misconfig_f1');
    assert.equal(opened.script, 'web-misconfig');
    assert.equal(opened.title, `${OM.classWord('misconfig')} on web`);
});
