// The Social Engineering lab's Escalate payoff in writing: Sofia's machine as a foothold in the
// report and the capture log, the password-reuse finding, and a closing-log line for each, all
// only once the player did that task. Display only: se_captures is never changed. A report
// filed before the archive was opened stays as filed. Without the new keys nothing changes.
// Run with: node test/js/social-lab-sofia-payoff.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');
const dir = mkdtempSync(join(tmpdir(), 'sofia-payoff-'));
writeFileSync(join(dir, 'package.json'), '{"type":"module"}\n');
for (const rel of ['systems/captures.js', 'minigames/engagement-report/report-model.js',
    'minigames/capture-log/capture-log-model.js', 'minigames/capture-log/signin-rows.js', 'utils/remote-host-text.js']) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), readFileSync(join(js, rel), 'utf8'));
}
const { buildReportModel } = await import(pathToFileURL(join(dir, 'minigames/engagement-report/report-model.js')));
const { buildSections } = await import(pathToFileURL(join(dir, 'minigames/capture-log/capture-log-model.js')));

const erb = readFileSync(join(here, '../../scenarios/lab_social_engineering/scenario.json.erb'), 'utf8');
const scenario = JSON.parse(erb.replace(/<%#[\s\S]*?%>/g, ''));
const { social } = scenario;

// Sofia's credential capture holds her one store slot, as in a real run.
const captures = () => ({ lord: { targetId: 'lord', kind: 'credential', roleLabel: 'Finance (intern)', at: 5 } });
const holder = { scenarioData: { id: 'log', holds: { captures: true } } };
const footholdRows = (globals) => buildSections({ holder, items: [], globals, social }).captures
    .filter((r) => r.kinds.includes('foothold'));
const findingIds = (globals) => buildReportModel(social, globals, {}).findings.map((f) => f.id);

test('a player who skipped Escalate sees no foothold, no new finding', () => {
    const g = { se_captures: captures() };
    assert.deepEqual(buildReportModel(social, g, {}).results.footholds, []);
    assert.deepEqual(footholdRows(g), []);
    assert.ok(!findingIds(g).includes('password_reuse'));
});

test('running Setup.exe shows her machine as a foothold in the report and the capture log, display only', () => {
    const g = { se_captures: captures(), phish_lord_foothold: true };
    const before = JSON.stringify(g);
    const fh = buildReportModel(social, g, {}).results.footholds;
    assert.equal(fh.length, 1);
    assert.equal(fh[0].targetId, 'lord');
    assert.equal(fh[0].host, social.phishTargets.find((t) => t.id === 'lord').foothold.host);
    const rows = footholdRows(g);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].captures[0].displayOnly, true);
    assert.equal(JSON.stringify(g), before, 'se_captures and the globals are not changed');
    // Footholds panel is listed now that there is one
    assert.ok(buildReportModel(social, g, {}).panels.includes('footholds'));
});

test('opening the archive adds the password-reuse finding, with one correct cause and control', () => {
    const g = { se_captures: captures(), phish_lord_foothold: true, sofia_archive_opened: true };
    assert.ok(findingIds(g).includes('password_reuse'));
    const f = social.engagement.report.findings.find((x) => x.id === 'password_reuse');
    assert.equal(f.rootCauses.filter((o) => o.correct).length, 1);
    assert.equal(f.controls.filter((o) => o.correct).length, 1);
    assert.ok(f.rootCauses.some((o) => o.blame));
});

test('a report filed before the archive was opened stays complete; one with answers keeps them', () => {
    const g = { se_captures: captures(), report_filed: true, sofia_archive_opened: true };
    assert.ok(!findingIds(g).includes('password_reuse'));
    const answered = { ...g, se_report_state: { findings: { password_reuse: { cause: 'no_unique_passwords' } } } };
    assert.ok(findingIds(answered).includes('password_reuse'));
});

test('the closing log mentions each Escalate task only when it was done', () => {
    const lines = scenario.music.events.flatMap((e) => e.credits || []).flatMap((c) => c.lines || []);
    const fh = lines.find((l) => /Setup\.exe/.test(l.text || ''));
    const arc = lines.find((l) => /archive/.test(l.text || ''));
    assert.equal(fh.condition, 'globalVars.phish_lord_foothold');
    assert.equal(arc.condition, 'globalVars.sofia_archive_opened');
});

test('without earnedBy or shownWhen nothing changes', () => {
    const plain = structuredClone(social);
    delete plain.phishTargets.find((t) => t.id === 'lord').foothold.earnedBy;
    for (const f of plain.engagement.report.findings) delete f.shownWhen;
    const g = { se_captures: captures(), phish_lord_foothold: true };
    assert.deepEqual(buildReportModel(plain, g, {}).results.footholds, []);
    assert.deepEqual(buildSections({ holder, items: [], globals: g, social: plain }).captures.filter((r) => r.kinds.includes('foothold')), []);
    // A finding with no shownWhen is always listed, as before
    assert.equal(buildReportModel(plain, { se_captures: captures() }, {}).findings.length, plain.engagement.report.findings.length);
});
