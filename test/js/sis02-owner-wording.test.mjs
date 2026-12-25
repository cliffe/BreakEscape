// sis02 owner wording changes (24 Dec): the end-screen Trent Water line follows whether the
// extract was read; the stale "unknown" chips carry a note once the thing is found; the
// "never said which you believed" lines drop after a shutdown argued on the hazard; the
// hydrogen panel heads its figures "Certified settings". Text only: no global is set here.
// Run with: node test/js/sis02-owner-wording.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { rubySync } from './helpers/ruby-preload.mjs';
import { normaliseConfig, applyShowIf, assessReport, chipNotes, concernRecord } from '../../public/break_escape/js/minigames/concern-form/concern-form-model.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const inkjs = require(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);

let cached = null;
function scenario() {
    if (!cached) {
        const script = `require 'json'
          require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
          STDOUT.write JSON.generate(JSON.parse(BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/sis02_energy/scenario.json.erb'))}, encoding: 'UTF-8'))))`;
        const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
        assert.equal(r.status, 0, r.stderr);
        cached = JSON.parse(r.stdout);
    }
    return cached;
}

function findArray(node, key) {
    if (Array.isArray(node)) { for (const v of node) { const f = findArray(v, key); if (f) return f; } return null; }
    if (node && typeof node === 'object') {
        if (Array.isArray(node[key])) return node[key];
        for (const v of Object.values(node)) { const f = findArray(v, key); if (f) return f; }
    }
    return null;
}

// The end-screen lines that print for a set of globals (declared defaults first).
function creditLines(g) {
    const s = scenario();
    const globalVars = { ...s.globalVariables, ...g };
    return findArray(s, 'credits')
        .filter((c) => !c.condition || new Function('globalVars', `return (${c.condition});`)(globalVars))
        .map((c) => c.text);
}

const TRENT_READ = 'Trent Water warned after checking the evidence first';
const TRENT_UNREAD = 'Trent Water warned after a wait, without reading the extract';
const DIAL_CREDIT = 'Dial or screen: you read the dial but never said which you believed';

test('end screen, Trent Water: the wait line follows whether the extract was read', () => {
    const base = { trent_water_notified: true, trent_water_verify_first: true };
    const unread = creditLines({ ...base, trent_lateral_ioc_viewed: false });
    assert.ok(unread.includes(TRENT_UNREAD), 'unread: the new line');
    assert.ok(!unread.includes(TRENT_READ), 'unread: not the evidence line');
    const read = creditLines({ ...base, trent_lateral_ioc_viewed: true });
    assert.ok(read.includes(TRENT_READ), 'read: the evidence line');
    assert.ok(!read.includes(TRENT_UNREAD), 'read: not the new line');
    const straight = creditLines({ trent_water_notified: true, trent_water_verify_first: false });
    assert.ok(!straight.includes(TRENT_UNREAD) && !straight.includes(TRENT_READ), 'straight away: neither');
});

test('end screen, dial: the "never said" line drops after a shutdown argued on the hazard', () => {
    const base = { anomaly_detected: true, gauge_verdict: '', esd_before_dial: false };
    assert.ok(!creditLines({ ...base, shutdown_argument: 'hazard' }).includes(DIAL_CREDIT), 'hazard: dropped');
    assert.ok(creditLines({ ...base, shutdown_argument: '' }).includes(DIAL_CREDIT), 'no argument: shown');
    assert.ok(creditLines({ ...base, shutdown_argument: 'evidence' }).includes(DIAL_CREDIT), 'evidence: shown');
});

function priyaHall(vars) {
    const s = new Story(readFileSync(join(root, 'scenarios/sis02_energy/ink/npc_priya_s.json'), 'utf8').replace(/^\uFEFF/, ''));
    for (const [k, v] of Object.entries(vars)) s.variablesState[k] = v;
    s.ChoosePathString('the_hall');
    let out = '';
    for (let i = 0; i < 6; i++) {
        while (s.canContinue) out += s.Continue() + '\n';
        if (!s.currentChoices.length) break;
        s.ChooseChoiceIndex(0);
    }
    return out;
}
const DIAL_PRIYA = /never said whether you believed it/;

test('Priya, dial: the "never said" line drops after a shutdown argued on the hazard', () => {
    const base = { anomaly_detected: true, gauge_verdict: '', esd_before_dial: false };
    const hazard = priyaHall({ ...base, shutdown_argument: 'hazard' });
    assert.ok(!DIAL_PRIYA.test(hazard), 'hazard: dropped');
    assert.ok(/argued to shut down on the hazard/.test(hazard), 'hazard: her shutdown line still plays');
    assert.ok(DIAL_PRIYA.test(priyaHall({ ...base, shutdown_argument: '' })), 'no argument: shown');
    assert.ok(DIAL_PRIYA.test(priyaHall({ ...base, shutdown_argument: 'evidence' })), 'evidence: shown');
});

function draft(g) {
    const s = scenario();
    const ex = s.social.exercises.find((e) => e.id === 'nis_initial');
    return applyShowIf(normaliseConfig(ex.config), { ...s.globalVariables, ...g });
}
const noteIds = (c, picks) => chipNotes(assessReport(c, picks)).map((n) => n.id);

test('NIS draft: an "unknown" chip carries a note only once that thing has been found', () => {
    const found = draft({ jump_server_confirmed: true, sis_tamper_confirmed: true });
    const foundIds = found.factChips.map((c) => c.id);
    assert.ok(foundIds.includes('unk_entry_stale') && foundIds.includes('unk_safety_stale'));
    assert.deepEqual(noteIds(found, ['unk_entry_stale', 'unk_safety_stale', 'unk_data']), ['unk_entry_stale', 'unk_safety_stale']);
    for (const n of chipNotes(assessReport(found, ['unk_entry_stale', 'unk_safety_stale']))) {
        assert.ok(/unknown/.test(n.text) && !/^Good/.test(n.text), n.id);
    }
    // Leaving the way in unknown is accepted (the data froze before the session began), and the note
    // points at the session as a known fact.
    const entry = chipNotes(assessReport(found, ['unk_entry_stale']))[0].text;
    assert.ok(/fair/.test(entry) && /session/.test(entry) && !/not as unknown/.test(entry), entry);
    const notYet = draft({ jump_server_confirmed: false, sis_tamper_confirmed: false });
    const notYetIds = notYet.factChips.map((c) => c.id);
    assert.ok(notYetIds.includes('unk_entry') && !notYetIds.includes('unk_entry_stale'));
    assert.deepEqual(noteIds(notYet, ['unk_entry', 'unk_safety', 'unk_data']), [], 'not yet found: no note');
});

test('NIS draft: the notes are text only, and stay out of the result record', () => {
    const found = draft({ jump_server_confirmed: true, sis_tamper_confirmed: true });
    const picks = ['unk_entry_stale', 'unk_safety_stale', 'unk_data', 'what_jump'];
    assert.ok(!JSON.stringify(concernRecord(found, picks)).includes('unknown.'), 'no note text in the record');
});

test('hydrogen panel: "Certified settings" heads the figures in every variant', () => {
    const panel = (function find(n) {
        if (Array.isArray(n)) { for (const v of n) { const f = find(v); if (f) return f; } return null; }
        if (n && typeof n === 'object') { if (n.id === 'hydrogen_detector') return n; for (const v of Object.values(n)) { const f = find(v); if (f) return f; } }
        return null;
    })(scenario());
    assert.ok(panel.text.includes('\nCertified settings\nAlarm and ventilate:'), 'main text');
    assert.equal(panel.textVariants.length, 3);
    for (const v of panel.textVariants) assert.ok(v.value.includes('\nCertified settings\nAlarm:'), v.condition);
});
