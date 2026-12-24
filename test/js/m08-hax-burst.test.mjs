// m08: HaX's texts after "Nightshade." on the Director-KO route are folded to two (the audit
// result, then the next step). Renders the real scenario ERB and reads the compiled ink.
// Run with: bin/test-js test/js/m08-hax-burst.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const scenario = skip ? null : render();
const npcs = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') {
        if (o.npcType && Array.isArray(o.eventMappings)) npcs.push(o);
        Object.values(o).forEach(walk);
    }
};
if (scenario) walk(scenario);
const hax = () => npcs.find((n) => n.id === 'agent_0x99');
const inkText = readFileSync(join(root, 'scenarios/m08_the_mole/ink/m08_phone_agent_0x99.json'), 'utf8');

test('the KO-route naming is one bubble: no "You finish the chain", no "when he can stand"; the standing route keeps its cost line', () => {
    assert.ok(inkText.includes("That's Nightshade. I trained with him."));
    assert.ok(!inkText.includes('You finish the chain'));
    assert.ok(!inkText.includes('when he can stand'));
    // Punched-and-standing route only (not netherton_ko): the cost of hitting him stays.
    assert.ok(inkText.includes("He won't take it from you tonight."));
});

test('KO route, flags already in: one next-step text carries the chain, the table and the safe', { skip }, () => {
    const ms = hax().eventMappings.filter((m) => m.sendTimedMessage
        && /Whole chain's in/.test(m.sendTimedMessage.message)
        && /out cold/.test(m.sendTimedMessage.message));
    const withSafe = ms.filter((m) => /suite code's in his safe/.test(m.sendTimedMessage.message));
    assert.equal(withSafe.length, 2, 'one per event (flags last, name last)');
    for (const m of withSafe) {
        assert.match(m.condition, /netherton_ko === true/);
        assert.match(m.condition, /suite_code_found !== true/);
    }
    const bare = ms.filter((m) => !/safe/.test(m.sendTimedMessage.message));
    for (const m of bare) assert.match(m.condition, /suite_code_found === true/, 'bare text only once the code is held');
    assert.ok(!hax().eventMappings.some((m) => m.sendTimedMessage && m.sendTimedMessage.message === "Suite code's in the Director's safe."));
});

test('"With the Director down" and the audit-arrived texts are skipped once the mole is named', { skip }, () => {
    const ms = hax().eventMappings.filter((m) => m.sendTimedMessage
        && /^(With the Director down|That's the door audit)/.test(m.sendTimedMessage.message));
    assert.equal(ms.length, 4);
    for (const m of ms) assert.equal(m.sendTimedMessage.skipIfGlobal, 'mole_identified');
});

test('all flags in, nobody named: exactly one next-step text, and it drops "Door audit next" once the audit is read', { skip }, () => {
    const ms = hax().eventMappings.filter((m) => m.eventPattern === 'global_variable_changed:all_flags_submitted' && m.sendTimedMessage);
    const fired = (globalVars) => ms
        .filter((m) => new Function('value', 'globalVars', `return ${m.condition || 'true'};`)(true, { all_flags_submitted: true, mole_identified: false, ...globalVars }))
        .map((m) => m.sendTimedMessage.message);
    const directors = [
        [{ netherton_ko: false, netherton_hostile: false }, 'Give the Director the person.', 'Door audit next. Give the Director the person.'],
        [{ netherton_ko: true, netherton_hostile: false }, 'Give me the person.', 'Door audit next. Read it to me and give me the person.'],
        [{ netherton_ko: false, netherton_hostile: true }, 'Give me the person.', 'Door audit next. Read it to me and give me the person.'],
        [{ netherton_ko: true, netherton_hostile: true }, 'Give me the person.', 'Door audit next. Read it to me and give me the person.'],
    ];
    for (const [vars, read, unread] of directors) {
        assert.deepEqual(fired({ ...vars, found_badge_audit: false }), [unread]);
        assert.deepEqual(fired({ ...vars, found_badge_audit: true }), [read]);
        // Named already: neither set of texts.
        for (const found_badge_audit of [false, true]) {
            assert.ok(!fired({ ...vars, found_badge_audit, mole_identified: true }).some((t) => t === read || t === unread));
        }
    }
});
