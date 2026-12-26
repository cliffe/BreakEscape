// m08 fixes v2, item 8: objective lines that stay true, Netherton's row step on the pill,
// and the two aims that ticked early (name_the_mole, confront_nightshade) with every
// other route still ticking them. Renders the real scenario ERB and runs the compiled ink.
// Run with: node test/js/m08-objective-ticks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { rubySync } from './helpers/ruby-preload.mjs';
import { evaluateActionCondition } from '../../public/break_escape/js/utils/global-condition.js';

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
const walk = (o, fn) => {
    if (Array.isArray(o)) o.forEach((v) => walk(v, fn));
    else if (o && typeof o === 'object') { fn(o); for (const v of Object.values(o)) walk(v, fn); }
};
const all = (pred) => { const out = []; walk(sc, (o) => { if (pred(o)) out.push(o); }); return out; };
const task = (id) => sc.objectives.flatMap((a) => a.tasks).find((t) => t.taskId === id);

const inkDir = join(root, 'scenarios/m08_the_mole/ink');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const story = (n) => new Story(readFileSync(join(inkDir, `${n}.json`), 'utf8').replace(/^\uFEFF/, ''));
const runOut = (s) => { const out = []; while (s.canContinue) { out.push({ t: s.Continue().trim(), tags: s.currentTags }); } return out; };
const ticked = (lines, id) => lines.some((l) => l.tags.includes(`complete_task:${id}`));
const pick = (s, text) => { const i = s.currentChoices.findIndex((c) => c.text === text); assert.ok(i >= 0, `choice ${text}`); s.ChooseChoiceIndex(i); };

test('8a/8b: the card and naming lines stay true after the card is cloned and the audit read', { skip }, () => {
    assert.match(task('breach_server_room').title, /^Get into the server room/);
    assert.match(task('name_the_mole').title, /^Name the leak to the Director/);
    assert.equal(sc.objectives.flatMap((a) => a.tasks).length, 15);
    assert.equal(sc.objectives.length, 6);
});

test('8c: Netherton sending the player to the lab-door men puts it on the pill until a row is owned', { skip }, () => {
    const net = story('m08_director_netherton');
    Object.assign(net.variablesState, { found_badge_audit: true, found_timeline: true });
    net.ChoosePathString('audit_case');
    const lines = runOut(net);
    assert.ok(lines.some((l) => l.tags.includes('set_global:row_check_sent:true')), 'his line sets row_check_sent');
    const rules = sc.objectivesFocus;
    const live = (g) => rules.find((r) => evaluateActionCondition(r.condition, g))?.title;
    const base = { row_check_sent: true };
    assert.match(live(base), /^Ask Vector or Nightshade about his row/);
    assert.match(live({ ...base, nightshade_ko: true }), /^Ask Vector about/);
    assert.match(live({ ...base, vector_hostile: true }), /^Ask Nightshade about/);
    for (const done of ['vector_audit_confirmed', 'nightshade_audit_confirmed', 'mole_identified', 'audit_closed', 'netherton_ko']) {
        assert.equal(live({ ...base, [done]: true }), undefined, done);
    }
    assert.equal(live({ ...base, vector_ko: true, nightshade_hostile: true }), undefined, 'both down');
    assert.equal(live({}), undefined, 'not before he says it');
});

test('8d: a right name ticks name_the_mole only once the minute is answered', () => {
    const net = story('m08_director_netherton');
    Object.assign(net.variablesState, { found_access_logs: true, deduction_outcome_agent_nightshade: 'right_guilty', deduction_closed: true });
    net.ChoosePathString('audit_report'); runOut(net);
    pick(net, 'Nightshade.');
    assert.ok(!ticked(runOut(net), 'name_the_mole'), 'not at the name');
    pick(net, '10:15 UTC.');
    assert.ok(!ticked(runOut(net), 'name_the_mole'), 'not on a wrong minute');
    pick(net, '10:38 UTC.');
    assert.ok(ticked(runOut(net), 'name_the_mole'), 'at the reading');
});

test('8d: a right name whose minute is never answered still ticks (Director down or hostile, or the fate first)', { skip }, () => {
    const maps = all((o) => o.completeTask === 'name_the_mole' && typeof o.eventPattern === 'string');
    for (const g of ['netherton_ko', 'netherton_hostile', 'fate_decided']) {
        const m = maps.find((x) => x.eventPattern === `global_variable_changed:${g}`);
        assert.ok(m, g);
        assert.match(m.condition, /named_on_evidence === true/);
    }
});

test('8e: confront_nightshade ticks when he breaks, not as the scene opens', () => {
    const ns = story('m08_nightshade_confrontation');
    ns.ChoosePathString('start');
    const first = runOut(ns);
    assert.ok(!ticked(first, 'confront_nightshade'), 'not on entry');
    pick(ns, '(Point to the mail to the Architect.)');
    assert.ok(ticked(runOut(ns), 'confront_nightshade'), 'when he admits it');
    const back = story('m08_nightshade_confrontation');
    back.variablesState.nightshade_scene_opened = true;
    back.ChoosePathString('start');
    assert.ok(ticked(runOut(back), 'confront_nightshade'), 'after a reload once he has broken');
});

test('8e: knocked out first, the confrontation NPC still ticks it', { skip }, () => {
    const npc = all((o) => o.id === 'nightshade_confrontation' && o.npcType)[0];
    assert.equal(npc.taskOnKO, 'confront_nightshade');
});
