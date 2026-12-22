// The objectives pill and the scenario's `objectivesFocus` rules: the pill names what the player has just
// been told to do, not an earlier open aim. Reads the real m02 rules, so a renamed aim or global fails here.
// Run with: node test/js/objectives-focus.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { shimAim } from './helpers/aim-shim.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = { gameState: { globalVariables: {} } };
globalThis.document = { querySelector: () => null };
await import(join(js, 'utils/global-condition.js'));
const panelSrc = shimAim(readFileSync(join(js, 'ui/objectives-panel.js'), 'utf8'))
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'./modal-stack.js'").join(`'${dataUrl('export const openModalCount = () => 0;')}'`)
    .split("'./hud-lanes.js'").join(`'${dataUrl(readFileSync(join(js, 'ui/hud-lanes.js'), 'utf8'))}'`);
const { ObjectivesPanel } = await import(dataUrl(panelSrc));

// The rules are plain JSON inside the ERB file, so they are read straight from it: no child ruby.
const m02Source = readFileSync(join(root, 'scenarios/m02_ransomed_trust/scenario.json.erb'), 'utf8');
const m02 = JSON.parse(m02Source.match(/"objectivesFocus": (\[[\s\S]*?\n  \])/)[1]);

const aims = (over = {}) => [
    { aimId: 'identify_inside_asset', title: 'Put A Name To The Badge', status: 'active', tasks: [{ taskId: 'unmask_identify', title: 'Find whose badge', status: 'active' }] },
    { aimId: 'restore_hospital_systems', title: 'Bring The Wards Back', status: 'active', tasks: [{ taskId: 'initiate_backup_recovery', title: 'Choose a restore method', status: 'active' }], ...over }
];
const pill = (globals, list = aims()) => {
    const focus = ObjectivesPanel.focusRule(m02, list, globals);
    return ObjectivesPanel.nextTaskTitle(list, { focus }) || ObjectivesPanel.pillSummary(list, { focus })?.title;
};

test('m02: the pill follows the strike, then the restore choice, then the badge', () => {
    const g = { flag_ghost_log_submitted: true };
    assert.equal(pill(g), 'Choose a restore method', 'before the strike lands');
    assert.equal(pill({ ...g, bed2_crisis_live: true }), "Ward 3: pull Ghost's pump off the network");
    assert.equal(pill({ ...g, bed2_crisis_live: true, ghost_clinical_cut: true }), "Ward 3: get to Bed 2's pump");
    for (const ghost_clinical_cut of [false, true]) {
        assert.equal(pill({ ...g, bed2_crisis_live: true, bed2_pump_isolated: true, ghost_clinical_cut }), "Ward 3: Doyle is on Bed 2's pump", 'the step is done');
    }
    assert.equal(pill({ ...g, bed2_crisis_live: false, bed2_crisis_over: true }), 'Choose a restore method', 'after the strike');
    assert.equal(pill({ ...g, ransom_decision_made: true }), 'Find whose badge', 'the choice is made');
});

test('m02: Bed 4 holds the pill until his window closes', () => {
    const g = { flag_ghost_log_submitted: true, ransom_decision_made: true, slow_path_window_open: true };
    assert.equal(pill(g), 'Ward 3: get to Bed 4');
    assert.equal(pill({ ...g, bed4_manually_stabilised: true }), 'Find whose badge');
    assert.equal(pill({ ...g, patient_bed4_deceased: true }), 'Find whose badge');
});

test('an aim rule is passed over while its aim is locked or completed; no rules leaves the first active aim', () => {
    const g = { flag_ghost_log_submitted: true };
    assert.equal(pill(g, aims({ status: 'locked' })), 'Find whose badge');
    assert.equal(pill(g, aims({ status: 'completed' })), 'Find whose badge');
    assert.equal(ObjectivesPanel.focusRule(undefined, aims(), g), null);
    assert.equal(ObjectivesPanel.nextTaskTitle(aims(), { focus: null }), 'Find whose badge');
    assert.equal(ObjectivesPanel.focusRule([{ condition: 'not a condition', title: 'x' }], aims(), g), null);
});

test('the pill redraws on each watched global, and a title rule shows no task count', () => {
    const subs = [];
    window.gameScenario = { objectivesFocus: m02 };
    window.eventDispatcher = { on: (n) => subs.push(n) };
    window.gameState.globalVariables = { bed2_crisis_live: true };
    const nodes = {};
    const node = (k) => (nodes[k] ||= { setAttribute() {}, querySelector: (s) => node(s) });
    const panel = Object.create(ObjectivesPanel.prototype);
    Object.assign(panel, { container: { querySelector: (s) => node(s) }, _ensureBeatSub() {}, manager: { getActiveAims: aims } });
    panel.updatePill(aims());
    assert.equal(nodes['.objectives-pill-text'].textContent, "Ward 3: pull Ghost's pump off the network");
    assert.equal(nodes['.objectives-pill-count'].hidden, true);
    for (const n of ['bed2_crisis_live', 'ghost_clinical_cut', 'ransom_decision_made', 'slow_path_window_open']) {
        assert.ok(subs.includes(`global_variable_changed:${n}`), n);
    }
    const before = subs.length;
    panel.updatePill(aims());
    assert.equal(subs.length, before, 'subscribed once');
});

test('the validator refuses a bad rule', () => {
    const dir = mkdtempSync(join(tmpdir(), 'focus-'));
    const run = (rules) => {
        const f = join(dir, 'scenario.json.erb');
        writeFileSync(f, JSON.stringify({ scenario_brief: 'x', startRoom: 'a', rooms: { a: { type: 'room_office', connections: {} } }, globalVariables: { known: false },
            objectives: [{ aimId: 'one', title: 'One', status: 'active', order: 0, tasks: [{ taskId: 't', title: 'T', type: 'manual', status: 'active' }] }], objectivesFocus: rules }));
        const r = spawnSync('ruby', ['scripts/validate_scenario.rb', f], { cwd: root, encoding: 'utf8' });
        return (r.stdout + r.stderr).split('\n').filter(l => /objectivesFocus/.test(l) && /ERROR|❌|not|needs/.test(l)).join('\n');
    };
    assert.equal(run([{ condition: 'globalVars.known', aimId: 'one' }, { condition: '!globalVars.known', title: 'Go' }]), '');
    assert.match(run([{ condition: 'globalVars.typo', title: 'Go' }]), /globalVars\.typo, which is not a declared global/);
    assert.match(run([{ condition: 'known', title: 'Go' }]), /would never apply/);
    assert.match(run([{ condition: 'globalVars.known' }]), /exactly one of/);
    assert.match(run([{ condition: 'globalVars.known', title: 'Go', aimId: 'one' }]), /exactly one of/);
    assert.match(run([{ condition: 'globalVars.known', aimId: 'gone' }]), /gone/);
});
