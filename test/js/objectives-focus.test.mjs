// The objectives pill and the scenario's `objectivesFocus` rules: the pill names what the player has just
// been told to do, not an earlier open aim. Reads the real m01 and m02 rules, so a renamed aim or global fails here.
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

test('m02: after the relay send the pill names the close, then the debrief', () => {
    const done = { status: 'completed' };
    const list = [
        { aimId: 'identify_inside_asset', title: 'Put A Name To The Badge', status: 'completed', tasks: [] },
        { aimId: 'restore_hospital_systems', title: 'Bring The Wards Back', status: 'active', tasks: [
            { taskId: 'decide_hospital_exposure', title: 'Decide what goes out on the comms relay', ...done },
            { taskId: 'hear_debrief', title: 'Report back to Agent HaX', status: 'active' }] }
    ];
    const g = { flag_ghost_log_submitted: true, ransom_decision_made: true };
    assert.equal(pill({ ...g, relay_decision_sent: true }, list), 'Boardroom: close the comms relay', 'sent, still open');
    assert.equal(pill({ ...g, relay_decision_sent: true, relay_closed: true }, list), 'Report back to Agent HaX', 'closed');
    assert.equal(pill(g, aims()), 'Find whose badge', 'nothing sent yet');
});

const m01Source = readFileSync(join(root, 'scenarios/m01_first_contact/scenario.json.erb'), 'utf8');
const m01 = JSON.parse(m01Source.match(/"objectivesFocus": (\[[\s\S]*?\n  \])/)[1]);
const m01Aims = (done = [], locked = []) => ['search_derek_office', 'capture_technical_evidence', 'decrypt_entropy_intel', 'return_intel', 'disrupt_the_cell', 'deactivate_the_launch', 'close_the_case'].map(id => ({
    aimId: id, title: id, tasks: [{ taskId: `${id}_task`, title: id, status: 'active' }],
    status: done.includes(id) ? 'completed' : locked.includes(id) ? 'locked' : 'active'
}));
const m01Pill = (globals, done, locked) => {
    const list = m01Aims(done, locked);
    return ObjectivesPanel.nextTaskTitle(list, { focus: ObjectivesPanel.focusRule(m01, list, globals) });
};

test('m01: the pill follows the report, Derek, the launch and the debrief past open optional evidence', () => {
    const read = { entropy_reveal_read: true };
    const told = { ...read, operation_shatter_reported: true };
    const late = ['deactivate_the_launch', 'close_the_case'];
    assert.equal(m01Pill({}, [], ['return_intel', 'disrupt_the_cell', ...late]), 'search_derek_office', 'before the archive: first open aim');
    assert.equal(m01Pill(read, [], late), 'return_intel');
    assert.equal(m01Pill(told, ['return_intel'], late), 'disrupt_the_cell');
    assert.equal(m01Pill({ ...told, derek_confronted: true }, ['return_intel', 'disrupt_the_cell'], ['close_the_case']), 'deactivate_the_launch');
    const after = ['return_intel', 'disrupt_the_cell', 'deactivate_the_launch'];
    for (const end of ['player_aborted_attack', 'player_launched_attack']) {
        assert.equal(m01Pill({ ...told, derek_confronted: true, [end]: true, ready_for_debrief: true }, after), 'close_the_case', end);
    }
});

test('m01: the pill keeps up when the stages come out of order', () => {
    const read = { entropy_reveal_read: true };
    const late = ['deactivate_the_launch', 'close_the_case'];
    assert.equal(m01Pill({ ...read, m01_derek_sending: true }, [], late), 'disrupt_the_cell', 'Derek is typing, nothing reported');
    const out = { ...read, operation_shatter_reported: true, m01_derek_sending: true, launch_timed_out: true, player_launched_attack: true };
    assert.equal(m01Pill(out, ['return_intel'], late), 'disrupt_the_cell', 'the clock ran out with Derek still up');
    assert.equal(m01Pill({ ...out, derek_confronted: true }, ['return_intel', 'disrupt_the_cell'], ['close_the_case']), 'deactivate_the_launch', 'the code is still owed');
    assert.equal(m01Pill({ ...read, derek_confronted: true, player_aborted_attack: true, ready_for_debrief: true }, ['disrupt_the_cell', 'deactivate_the_launch']), 'return_intel', 'launch settled, not reported');
    assert.equal(m01Pill({ derek_confronted: true }, ['disrupt_the_cell'], ['return_intel', 'close_the_case']), 'search_derek_office', 'an early knockout leaves the way to the archive');
});

test('m01: after a drop-site flag the pill names the server work, then the archive until its documents are taken', () => {
    const locked = ['return_intel', 'disrupt_the_cell', 'deactivate_the_launch', 'close_the_case'];
    const late = ['deactivate_the_launch', 'close_the_case'];
    const shut = ['decrypt_entropy_intel', ...locked];
    assert.equal(m01Pill({}, [], shut), 'search_derek_office', 'before any flag');
    // The two drop-site flags come first, in either order. ssh_flag_submitted is the key going in at the archive.
    for (const first of ['linux_flag_submitted', 'sudo_flag_submitted']) {
        assert.equal(m01Pill({ [first]: true }, [], shut), 'capture_technical_evidence', first);
        // Derek met early: && binds tighter than ||, so no flag brings the rule back.
        assert.equal(m01Pill({ [first]: true, derek_confronted: true }, [], shut), 'search_derek_office', `Derek confronted, ${first}`);
    }
    const both = { linux_flag_submitted: true, sudo_flag_submitted: true };
    assert.equal(m01Pill(both, [], shut), 'capture_technical_evidence', 'both in, the key still to use');
    const flag = { ...both, ssh_flag_submitted: true };
    assert.equal(m01Pill(flag, [], locked), 'decrypt_entropy_intel', 'key in: the archive, even with a server task left open');
    assert.equal(m01Pill({ ssh_flag_submitted: true }, [], shut), 'capture_technical_evidence', 'key in first, archive aim still locked');
    const served = ['capture_technical_evidence'];
    assert.equal(m01Pill(flag, served, locked), 'decrypt_entropy_intel', 'server work done, archive not finished');
    // Archive finished, Derek not confronted: never the finished aim, never blank.
    const taken = [...served, 'decrypt_entropy_intel'];
    assert.equal(m01Pill(flag, taken, late), 'search_derek_office', 'documents taken, the reveal not read yet');
    const read = { ...flag, entropy_reveal_read: true };
    assert.equal(m01Pill(read, taken, late), 'return_intel', 'read: report it');
    assert.equal(m01Pill({ ...read, operation_shatter_reported: true }, [...taken, 'return_intel'], late), 'disrupt_the_cell', 'reported: find Derek');
    // The earlier rules win even while the archive aim is still open.
    assert.equal(m01Pill(read, [], late), 'return_intel', 'the reveal read first');
    const met = { ...read, operation_shatter_reported: true, derek_confronted: true };
    assert.equal(m01Pill(met, ['return_intel', 'disrupt_the_cell'], ['close_the_case']), 'deactivate_the_launch', 'Derek confronted');
    assert.equal(m01Pill({ ...met, ready_for_debrief: true }, ['return_intel', 'disrupt_the_cell', 'deactivate_the_launch']), 'close_the_case', 'launch settled');
    assert.equal(m01Pill({ ...flag, derek_confronted: true }, ['disrupt_the_cell'], ['decrypt_entropy_intel', 'return_intel', 'close_the_case', 'deactivate_the_launch']), 'search_derek_office', 'Derek met early: unchanged');
});

test('m01: every focus rule names an aim the mission has', () => {
    for (const r of m01) assert.ok(m01Source.includes(`"aimId": "${r.aimId}",`), r.aimId);
});

const m03Source = readFileSync(join(root, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'), 'utf8');
const m03 = JSON.parse(m03Source.match(/"objectivesFocus": (\[[\s\S]*?\n  \])/)[1]);

test('m03: the pill names the conference room only while Sterling is leaving', () => {
    const list = [
        { aimId: 'search_executive_office', title: "Search Sterling's Office", status: 'active', tasks: [{ taskId: 'access_victoria_computer', title: "Crack Sterling's office computer", status: 'active', optional: true }] },
        { aimId: 'moral_choices', title: 'Settle Accounts', status: 'locked', tasks: [{ taskId: 'victoria_choice_made', title: 'Face Sterling in the conference room', status: 'active' }] }
    ];
    const m03Pill = (globals) => ObjectivesPanel.nextTaskTitle(list, { focus: ObjectivesPanel.focusRule(m03, list, globals) });
    const before = { victoria_fate: '', sterling_clock_armed: false, sterling_gone: false };
    const leaving = { ...before, sterling_clock_armed: true };
    assert.equal(m03Pill(before), "Crack Sterling's office computer", 'before the message');
    assert.equal(m03Pill(leaving), 'Face Sterling in the conference room', 'during it, with Settle Accounts still locked');
    for (const victoria_fate of ['recruited', 'arrested', 'escaped', 'ko']) {
        assert.equal(m03Pill({ ...leaving, victoria_fate }), "Crack Sterling's office computer", victoria_fate);
    }
    assert.equal(m03Pill({ ...leaving, sterling_gone: true }), "Crack Sterling's office computer", 'after she has gone');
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

const labSource = readFileSync(join(root, 'scenarios/lab_social_engineering/scenario.json.erb'), 'utf8');
const lab = JSON.parse(labSource.replace(/<%#[\s\S]*?%>/g, ''));

test('social engineering lab: the pill names the report, then the defence, ahead of the optional aim', () => {
    const list = (states) => lab.objectives.map((a) => ({ ...a, status: states[a.aimId] || 'completed' }));
    const named = (globals, states) => {
        const aims = list(states);
        return ObjectivesPanel.pillAim(aims, { focus: ObjectivesPanel.focusRule(lab.objectivesFocus, aims, globals) })?.aimId;
    };
    assert.equal(named({ sends_done: true }, { escalate: 'active', report: 'active', defend: 'locked' }), 'report');
    assert.equal(named({ sends_done: true, report_filed: true }, { escalate: 'active', defend: 'active' }), 'defend');
    assert.equal(named({}, { phish_hard: 'active', escalate: 'locked', report: 'locked', defend: 'locked' }), 'phish_hard', 'no rule holds yet');
    // Between the last send and the report opening, and once the lab is over, the usual first-active rule stands
    assert.equal(named({ sends_done: true }, { escalate: 'active', report: 'locked', defend: 'locked' }), 'escalate');
});
