// m08 case board, slice 2 (data only): the three door cells, both grant routes, the solution,
// the profile text in the brief, the Director-named trigger, and the knockout opt-out.
// Renders the real scenario ERB. Run with: node test/js/m08-caseboard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const sc = skip ? null : render();
const walk = (o, fn, path = '') => {
    if (Array.isArray(o)) o.forEach((v, i) => walk(v, fn, `${path}[${i}]`));
    else if (o && typeof o === 'object') { fn(o, path); for (const [k, v] of Object.entries(o)) walk(v, fn, `${path}.${k}`); }
};
const all = (pred) => { const out = []; walk(sc, (o, p) => { if (pred(o)) out.push({ o, p }); }); return out; };
const CELLS = ['m08_door_vector', 'm08_door_phantom', 'm08_door_nightshade'];
const ded = () => sc.social.deduction;

test('three door cells, one per suspect, each tied to a door clue', { skip }, () => {
    assert.deepEqual(Object.keys(sc.social.intelFacts).sort(), [...CELLS].sort());
    const pairs = CELLS.map((c) => [sc.social.intelFacts[c].deduction.suspect, sc.social.intelFacts[c].deduction.clue]);
    assert.deepEqual(pairs, [['agent_vector', 'lab_1024_1032'], ['agent_phantom', 'flight_1009_1154'], ['agent_nightshade', 'lab_1015_1143']]);
    for (const [, clue] of pairs) assert.equal(ded().clues[clue].slot, 'door');
    assert.deepEqual(sc.social.people.map((p) => p.id), ['agent_vector', 'agent_phantom', 'agent_nightshade']);
});

test('the board gives no conclusion: no minute and no verdict wording in cells or profile', { skip }, () => {
    const known = new Set(['10:15', '10:24', '10:32', '10:35', '10:09', '11:43', '11:54']);
    const text = JSON.stringify([sc.social.intelFacts, ded().profiles.map((p) => [p.label, p.text]), ded().clues]);
    for (const m of text.match(/\d{1,2}:\d{2}/g) || []) assert.ok(known.has(m), `unexpected time ${m}`);
    assert.ok(!/\d/.test(ded().profiles[0].text), 'profile text holds no minute');
    assert.equal(ded().nudge, false);
    assert.ok(!('hearsay' in ded()) && !('hearsay' in sc.social));
});

test('route 1: the printout reveals all three cells on pickup', { skip }, () => {
    const p = all((o) => o.id === 'badge_audit_printout' && o.type === 'notes');
    assert.equal(p.length, 1);
    assert.deepEqual([...p[0].o.revealsFacts].sort(), [...CELLS].sort());
    assert.equal(p[0].o.onRead.setVariable.found_badge_audit, true);
});

test('route 2: one trigger grants the three cells when found_badge_audit is set', { skip }, () => {
    const t = sc.triggers.filter((x) => x.on === 'global_variable_changed:found_badge_audit');
    assert.equal(t.length, 1);
    assert.deepEqual(t[0].where, { value: true });
    assert.equal(t[0].actions.length, 1);
    assert.equal(t[0].actions[0].type, 'grant_facts');
    assert.deepEqual([...t[0].actions[0].facts].sort(), [...CELLS].sort());
    for (const c of CELLS) assert.ok(sc.social.intelFacts[c].deduction.routes.some((r) => r.via === 'trigger' && r.id === t[0].id));
});

test('no cell is granted anywhere else in the scenario data', { skip }, () => {
    const granters = all((o) => (Array.isArray(o.facts) && o.facts.some((f) => f.startsWith('m08_door_'))) || (typeof o.fact === 'string' && o.fact.startsWith('m08_door_')) || (Array.isArray(o.revealsFacts) && o.revealsFacts.some((f) => f.startsWith('m08_door_'))));
    assert.deepEqual(granters.map((g) => g.o.id || g.p.replace(/\.actions.*/, '')).sort(), ['.triggers[0]', 'badge_audit_printout']);
    assert.equal(sc.triggers[0].id, 't_m08_door_audit');
});

test('solution: Nightshade is the leak, the others are clear; the rule is the lab-door row', { skip }, () => {
    assert.deepEqual(ded().solution, { agent_vector: null, agent_phantom: null, agent_nightshade: 'in_the_window' });
    assert.deepEqual(ded().profiles[0].rule, { has: 'lab_1015_1143' });
    assert.equal(ded().guiltyCount, 1);
    assert.deepEqual(ded().suspects, ['agent_vector', 'agent_phantom', 'agent_nightshade']);
});

test('profile text appears in scenario_brief (first letter may change case)', { skip }, () => {
    const text = ded().profiles[0].text;
    const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
    assert.ok(sc.scenario_brief.includes(lc(text)) || sc.scenario_brief.includes(text), 'brief carries the profile sentence');
    assert.deepEqual(ded().brief, { source: 'scenario_brief' });
    assert.ok(sc.scenario_brief.includes(ded().stakes.briefText));
});

test('the case file sits in Netherton itemsHeld beside his keycard and opens the board', { skip }, () => {
    const holders = all((o) => Array.isArray(o.itemsHeld) && o.itemsHeld.some((i) => i.id === 'm08_leak_inquiry'));
    assert.equal(holders.length, 1);
    const held = holders[0].o.itemsHeld;
    assert.ok(held.some((i) => i.id === 'netherton_keycard'));
    const f = held.find((i) => i.id === 'm08_leak_inquiry');
    assert.equal(f.type, 'case-file');
    assert.equal(f.takeable, true);
    assert.equal(f.minigameData.mode, 'deduction');
});

test('named_by_director trigger: verdict report on Nightshade, then verdict_close', { skip }, () => {
    const t = sc.triggers.filter((x) => x.on === 'global_variable_changed:named_by_director');
    assert.equal(t.length, 1);
    assert.deepEqual(t[0].where, { value: true });
    assert.equal(t[0].actions.length, 2);
    assert.deepEqual(t[0].actions[0], { type: 'verdict', suspect: 'agent_nightshade', value: 'guilty', kind: 'report' });
    assert.deepEqual(t[0].actions[1], { type: 'verdict_close' });
});

test('knockouts are fights: opt-out set, ko not allowed, story closes, report only', { skip }, () => {
    const v = ded().verdicts;
    assert.equal(v.knockouts, 'fight');
    assert.equal(v.closeBeat, 'story');
    assert.ok(!v.allowed.includes('ko'));
    assert.deepEqual(v.allowed, ['report']);
});

test('cell globals declared, and only the three top-level triggers exist', { skip }, () => {
    for (const c of CELLS) assert.equal(sc.globalVariables[`se_intel_${c}`], false);
    // t_m08_personnel_print_taken is the blind-fix toast (m08-blind-fixes-r1).
    assert.deepEqual(sc.triggers.map((t) => t.id).sort(), ['t_m08_door_audit', 't_m08_named_by_director', 't_m08_personnel_print_taken']);
});

// ---- slice 3: the ink side of the report and the close ----
const inkDir = join(root, 'scenarios/m08_the_mole/ink');
const inkSrc = (n) => readFileSync(join(inkDir, `${n}.ink`), 'utf8');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const story = (n) => new Story(readFileSync(join(inkDir, `${n}.json`), 'utf8').replace(/^\uFEFF/, ''));
const runOut = (s) => { const out = []; while (s.canContinue) { out.push({ t: s.Continue().trim(), tags: s.currentTags }); } return out; };

test('ink: each of Netherton and HaX reports all three names; only Nightshade is right_guilty', () => {
    for (const f of ['m08_director_netherton', 'm08_phone_agent_0x99']) {
        const src = inkSrc(f);
        for (const id of ['agent_vector', 'agent_phantom', 'agent_nightshade']) assert.match(src, new RegExp(`#verdict:report:${id}`), `${f} reports ${id}`);
        assert.match(src, /right_guilty/);
    }
});

test('ink: Netherton hands the file over once, at the brief', () => {
    assert.equal((inkSrc('m08_director_netherton').match(/#give_item:case-file:m08_leak_inquiry/g) || []).length, 1);
    const item = all((o) => o.id === 'm08_leak_inquiry').map((x) => x.o).find((o) => o.type === 'case-file');
    assert.ok(item, 'the case file object exists');
});

test('ink: a wrong name warns on the first call and closes the check on the second', () => {
    const run = (calls, vars) => { const s = story('m08_director_netherton'); Object.assign(s.variablesState, { audit_reply: 3, deduction_wrong_calls: calls, ...vars }); s.ChoosePathString('audit_wrong'); runOut(s); return s.variablesState; };
    const one = run(1, { found_access_logs: true });
    assert.equal(one.audit_warned, true); assert.equal(one.audit_closed, false);
    const twoLate = run(2, { found_access_logs: true });
    assert.equal(twoLate.audit_closed, true); assert.equal(twoLate.named_by_director, true); assert.equal(twoLate.mole_identified, true);
    const twoEarly = run(2, { found_access_logs: false });
    assert.equal(twoEarly.audit_closed, true); assert.equal(twoEarly.nightshade_tipped_off, true); assert.equal(twoEarly.named_by_director, false);
});

test('ink: the right call closes the board on the question line, and wrong minutes cost nothing', () => {
    const s = story('m08_director_netherton'); Object.assign(s.variablesState, { found_access_logs: true });
    s.ChoosePathString('audit_right');
    const first = runOut(s);
    assert.ok(first.some((l) => l.tags.includes('verdict_close')));
    assert.equal(s.variablesState.deduction_wrong_calls, 0);
    const wrong = s.currentChoices.findIndex((c) => /^10:15/.test(c.text));
    s.ChooseChoiceIndex(wrong); runOut(s);
    assert.equal(s.variablesState.deduction_wrong_calls, 0);
    assert.ok(s.currentChoices.some((c) => /^10:38/.test(c.text)), 'the question is asked again');
});

test('ink: the debrief backstop closes the board only when it is not already closed', () => {
    const src = inkSrc('m08_closing_debrief');
    assert.match(src, /\{ not deduction_closed: #verdict_close \}/);
    assert.match(src, /VAR deduction_closed = false/);
});

test('ink: the debrief backstop open branch emits verdict_close and no blank line; skipped it shows nothing extra', () => {
    const run = (closed) => { const s = story('m08_closing_debrief'); s.variablesState.deduction_closed = closed; s.ChoosePathString('start'); return runOut(s); };
    const open = run(false);
    assert.ok(open.some((l) => l.tags.includes('verdict_close')), 'closes the board when it is still open');
    assert.ok(!open.some((l) => l.t === '' && l.tags.length === 0), 'no blank line');
    assert.ok(open.every((l) => l.t !== '' || l.tags.length > 0), 'every empty line carries a tag');
    const closed = run(true);
    assert.ok(!closed.some((l) => l.tags.includes('verdict_close')), 'nothing re-closes it');
    assert.ok(closed.every((l) => l.t !== '' || l.tags.length > 0), 'no blank line when skipped either');
});

test('ink: after a reload on the verdict line, a right Nightshade call goes to the right knot (Netherton and HaX)', () => {
    const net = story('m08_director_netherton'); Object.assign(net.variablesState, { found_access_logs: true, deduction_outcome_agent_nightshade: 'right_guilty', deduction_closed: true });
    net.ChoosePathString('audit_report');
    runOut(net);
    assert.deepEqual(net.currentChoices.map((c) => c.text), ['Nightshade.', 'Not yet, sir.'], 'only the right name is offered again');
    net.ChooseChoiceIndex(0);
    const n = runOut(net);
    assert.equal(net.variablesState.mole_identified, true); assert.equal(net.variablesState.named_on_evidence, true);
    // m08 fixes v2 (8d): the naming ticks once the minute is answered, not at the name
    assert.ok(!n.some((l) => l.tags.includes('complete_task:name_the_mole')));
    const hax = story('m08_phone_agent_0x99'); Object.assign(hax.variablesState, { deduction_outcome_agent_nightshade: 'right_guilty', deduction_closed: true });
    hax.ChoosePathString('hax_read_1');
    runOut(hax);
    assert.deepEqual(hax.currentChoices.map((c) => c.text), ['Nightshade.', 'Not yet.']);
    hax.ChooseChoiceIndex(0);
    const h = runOut(hax);
    assert.equal(hax.variablesState.mole_identified, true); assert.equal(hax.variablesState.named_by_hax, true);
    assert.ok(h.some((l) => l.tags.includes('complete_task:name_the_mole')));
});

test('ink: after a reload on a wrong verdict line the warning is not skipped', () => {
    const net = story('m08_director_netherton'); Object.assign(net.variablesState, { found_access_logs: true, deduction_outcome_agent_vector: 'wrong_guilty', deduction_wrong_calls: 1 });
    net.ChoosePathString('audit_report'); runOut(net);
    assert.equal(net.variablesState.audit_misread, true); assert.equal(net.variablesState.audit_warned, true);
    const hax = story('m08_phone_agent_0x99'); Object.assign(hax.variablesState, { deduction_outcome_agent_vector: 'wrong_guilty', deduction_wrong_calls: 1 });
    hax.ChoosePathString('hax_read_1');
    assert.ok(runOut(hax).some((l) => l.tags.includes('set_global:audit_misread:true')));
});

test('ink: HaX still hears a report after the Director closed the check (two wrong before flag 4)', () => {
    const hax = story('m08_phone_agent_0x99'); Object.assign(hax.variablesState, { audit_closed: true, netherton_ko: true, audit_misread: true, deduction_wrong_calls: 2, deduction_outcome_agent_vector: 'wrong_guilty', deduction_outcome_agent_phantom: 'wrong_guilty' });
    hax.ChoosePathString('hax_read_1');
    runOut(hax);
    const names = hax.currentChoices.map((c) => c.text);
    assert.deepEqual(names, ['Nightshade.', 'Not yet.']);
});

test('ink: the close time answer is the voiced "That\'s when it was closed."', () => {
    const s = story('m08_director_netherton'); Object.assign(s.variablesState, { found_access_logs: true });
    s.ChoosePathString('audit_right'); runOut(s);
    s.ChooseChoiceIndex(s.currentChoices.findIndex((c) => /^11:25/.test(c.text)));
    assert.ok(runOut(s).some((l) => /That's when it was closed\./.test(l.t)));
});

test('data: the credits name the Director read, costly rigidity carries a header, the count is declared', { skip }, () => {
    assert.equal(ded().stakes.rigidity, 'costly');
    assert.equal(sc.globalVariables.deduction_wrong_calls, 0);
    assert.match(JSON.stringify(sc.music), /THE CASE: Two wrong names\. The Director read the door audit himself\./);
    assert.match(JSON.stringify(sc.music), /"headerText":"THE LEAK: NAMED"/);
});
