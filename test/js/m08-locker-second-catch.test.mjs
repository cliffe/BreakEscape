// m08 fixes v2 (locker review): after the off-duty agent's warning the next pick in front of
// him gets a second, cost-free telling-off; only the touch after that opens the pick screen.
// Renders the real scenario ERB and runs the compiled ink.
// Run with: node test/js/m08-locker-second-catch.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { rubySync } from './helpers/ruby-preload.mjs';
import { holds as simHolds } from './helpers/mapping-sim.mjs';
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

test('a key never starts the cost and never triggers either catch', { skip }, async () => {
    const hax = Object.values(sc.rooms).flatMap((r) => r.npcs || []).concat(sc.phoneNPCs || [])
        .flatMap((n) => n.eventMappings || []).find((m) => m.eventPattern === 'item_unlocked' && m.setGlobal?.locker_seen_picked === true);
    assert.ok(hax, 'item_unlocked mapping');
    const at = (method) => ({ globals: { locker_warned: true }, data: { method, itemId: 'agent_0x47_locker' } });
    assert.equal(simHolds(hax.condition, at('lockpick')), true, 'the pick costs, so the key case below means something');
    assert.equal(simHolds(hax.condition, at('key')), false, 'the key does not');
    // both catches listen for a pick only, and nothing on the agent reacts to a lock opening
    assert.deepEqual(catches().map((m) => m.eventPattern), ['lockpick_used_in_view', 'lockpick_used_in_view']);
    assert.deepEqual(agent().eventMappings.filter((m) => m.eventPattern === 'item_unlocked'), []);
});

// The engine's own gate (lockpick-catch.js and NPCManager), with the agent's rendered mappings.
// Sight is not under test: his line of sight is switched off, so he counts as watching.
test('the gate: first and second pick attempts are stopped, the third opens the pick screen', { skip }, async () => {
    const sys = join(root, 'public/break_escape/js/systems');
    const dir = mkdtempSync(join(tmpdir(), 'm08-catch-'));
    const copy = (rel, as) => writeFileSync(join(dir, as), readFileSync(join(sys, rel), 'utf8'));
    copy('npc-los.js', 'npc-los.mjs'); copy('talk-busy.js', 'talk-busy.mjs'); copy('timed-text-hold.js', 'timed-text-hold.mjs');
    copy('../minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
    writeFileSync(join(dir, 'npc-manager.mjs'), readFileSync(join(sys, 'npc-manager.js'), 'utf8')
        .replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", JSON.stringify(pathToFileURL(join(sys, '../utils/parse-literal.js')).href)));

    const globals = {};
    globalThis.window = { gameState: { globalVariables: globals }, currentPlayerRoom: 'break_room', gameScenario: { catchHint: false } };
    const log = console.log;
    console.log = () => {};
    try {
        const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
        const { catchLockpickInView } = await import(pathToFileURL(join(sys, 'lockpick-catch.js')).href);
        const listeners = [];
        const manager = new NPCManager({
            on: (name, cb) => listeners.push([name, cb]), off() {},
            emit: (name, data) => listeners.filter(([n]) => n === name).forEach(([, cb]) => cb(data)),
        }, null);
        window.npcManager = manager;
        manager.npcs.set('background_agent', { ...agent(), roomId: 'break_room', npcType: 'person', los: { enabled: false } });
        const opened = [];
        manager._handleEventMapping = (npcId, pattern, config, data) => {
            const check = manager._mappingWouldFire(npcId, pattern, config, data);
            if (!check.fire) return;
            check.triggered.count++; check.triggered.lastTime = check.now;
            manager.triggeredEvents.set(check.eventKey, check.triggered);
            opened.push(config.knot);
        };
        // The chat opens after the event has been handled, so what its knot sets lands between touches
        const runKnot = (knot) => {
            const s = story();
            s.ChoosePathString(knot);
            while (s.canContinue) s.Continue();
            if (s.variablesState.locker_warned) globals.locker_warned = true;
        };
        manager._setupEventMappings('background_agent', agent().eventMappings);
        // a new lock object each time: the one-second repeat hold on a lock is not what is tested
        const touch = () => {
            const from = opened.length;
            const caught = catchLockpickInView({ roomId: 'break_room' })?.id || null;
            opened.slice(from).forEach(runKnot);
            return caught;
        };
        assert.equal(touch(), 'background_agent', 'first attempt stopped');
        assert.equal(touch(), 'background_agent', 'second attempt stopped');
        assert.equal(touch(), null, 'third attempt goes ahead');
        assert.deepEqual(opened, ['on_locker_picked', 'on_locker_picked_again']);
    } finally {
        console.log = log;
        delete globalThis.window;
    }
});
