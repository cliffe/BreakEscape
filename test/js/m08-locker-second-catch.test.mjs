// m08 fixes v2 (locker review): after the off-duty agent's warning the next pick in front of
// him gets a second, cost-free telling-off; only the touch after that opens the pick screen.
// Renders the real scenario ERB and runs the compiled ink.
// Run with: node test/js/m08-locker-second-catch.test.mjs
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
const agent = () => sc.rooms && Object.values(sc.rooms).flatMap((r) => r.npcs || []).find((n) => n.id === 'background_agent');
const catches = () => agent().eventMappings.filter((m) => m.eventPattern === 'lockpick_used_in_view');
const holds = (m, g) => evaluateActionCondition(m.condition, g);

const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || (inkjs.default && inkjs.default.Story);
const story = () => new Story(readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_background_agent.json'), 'utf8').replace(/^\uFEFF/, ''));

test('two catch mappings, the second appended after the first, both person-chat and once only', { skip }, () => {
    const c = catches();
    assert.equal(c.length, 2);
    assert.equal(c[0].targetKnot, 'on_locker_picked');
    assert.equal(c[1].targetKnot, 'on_locker_picked_again');
    const all = agent().eventMappings;
    assert.ok(all.indexOf(c[1]) > all.indexOf(c[0]), 'appended after');
    for (const m of c) { assert.equal(m.conversationMode, 'person-chat'); assert.equal(m.onceOnly, true); }
});

test('the two never fire on one touch: the second needs the warning, which the first knot sets later', { skip }, () => {
    const [first, second] = catches();
    assert.ok(holds(first, {}) && !holds(second, {}), 'touch 1: the warning only');
    assert.ok(holds(second, { locker_warned: true }), 'touch 2: the second line (the first is spent)');
    for (const g of ['locker_seen_picked', 'mole_identified', 'offduty_agent_ko', 'offduty_agent_hostile']) {
        assert.ok(!holds(second, { locker_warned: true, [g]: true }), g);
    }
});

test('the second line costs nothing: no tip-off or seen-picked global, and its exact words', () => {
    const s = story();
    s.ChoosePathString('on_locker_picked_again');
    const out = []; const tags = [];
    while (s.canContinue) { out.push(s.Continue().trim()); tags.push(...(s.currentTags || [])); }
    assert.ok(out.includes("Off-Duty Agent: Last time I say it. Leave that lock alone."));
    assert.equal(s.variablesState.locker_seen_picked, false);
    assert.ok(!tags.some((t) => /locker_seen_picked|tipped_off|tipoff_source/.test(t)), tags.join(','));
});

test('the cost is still only a successful lockpick after the warning, never a key', { skip }, () => {
    const hax = Object.values(sc.rooms).flatMap((r) => r.npcs || []).concat(sc.phoneNPCs || [])
        .flatMap((n) => n.eventMappings || []).find((m) => m.eventPattern === 'item_unlocked' && m.setGlobal?.locker_seen_picked === true);
    assert.ok(hax, 'item_unlocked mapping');
    const g = { locker_warned: true };
    assert.ok(holds(hax, g) || evaluateActionCondition(hax.condition, g, { method: 'lockpick', itemId: 'agent_0x47_locker' }) !== undefined);
    assert.match(hax.condition, /data\.method === 'lockpick'/);
    assert.match(hax.condition, /globalVars\.locker_warned === true/);
});
