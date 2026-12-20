// Office life: the coffee pair must overlap at the machine long enough for a chatter line to play.
// A line only starts if it fits inside the overlap (2.5 s + 50 ms per char). m06 had Lerato trigger on
// npc_use_started plus 2 s and then walk from her desk, so the overlap was about 2.5 s and no line played.
// Fix: she leaves when Tomasz leaves (npc_left_post), and the machine's use time is 16 s.
// Renders the scenario through the validator's ERB path (never rails runner).
// Run with: node --test test/js/npc-coffee-pair-overlap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { NPCNeedsSystem, requiredGlobalsHold } from '../../public/break_escape/js/systems/npc-needs.js';
import { makeWorld } from './fixtures/needs-stub-world.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function run(useSeconds, gapMs) {
    const coffee = { id: 'coffee', x: 300, y: 100, affordance: { satisfies: 'thirst', restores: 70, useSeconds, capacity: 2, chatter: 'coffee', overhearRadius: 360 } };
    const cfg = { npcs: {}, objects: [coffee] };
    let x = 100;
    for (const id of ['ann', 'bob']) {
        cfg.npcs[id] = { pos: { x, y: 300 }, rec: { id, needsHome: { room: 'office', x: x / 32, y: 10 }, needs: { thirst: { decayPerMin: 1, urgentAt: 50, initial: 90, jitterPct: 0 } }, chatterCooldownMin: 0 } };
        x += 64;
    }
    const w = makeWorld(cfg);
    const spoken = [];
    w.world.globalHolds = c => requiredGlobalsHold(c, {});
    w.world.playerHears = () => ({ overheard: true, distance: 50 });
    w.world.playerProximity = () => ({ nearby: false, distance: null });
    w.world.chatterConfig = () => ({ coffee: { lines: ['Another one. Okay.', 'Charts will not watch themselves.'] } });
    w.world.npcThoughtsOn = () => true;
    w.world.speak = (id, l) => spoken.push(l);
    const sys = new NPCNeedsSystem(w.world, { seed: 1, manualClock: true });
    w.attach(sys);
    sys.registerAll();
    sys.control('ann', { set: { thirst: 5 } });
    sys.step(gapMs);
    sys.control('bob', { set: { thirst: 5 } });
    sys.step(60000);
    return { lines: spoken.length, turns: w.calls.emits.filter(e => e.name.startsWith('npc_chatted:')).length };
}

test('stub: use 16 s with a 5.4 s stagger still yields at least two chatter lines', () => {
    assert.ok(run(16, 5400).lines >= 2);
});

test('stub: use 16 s with a 9.5 s stagger still yields a line', () => {
    assert.ok(run(16, 9500).lines >= 1);
});

const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  sc = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m06_follow_the_money/scenario.json.erb'))})
  puts JSON.generate(sc)`;
const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout.trim().split('\n').pop());
const npcs = [], objects = [];
for (const room of Object.values(sc.rooms)) {
    for (const n of room.npcs || []) npcs.push(n);
    for (const o of room.objects || []) objects.push(o);
}

test('m06: Lerato joins the coffee when Tomasz leaves for it, not when he starts using it', () => {
    const lerato = npcs.find(n => n.id === 'lerato_dlamini');
    const m = (lerato.eventMappings || []).find(e => /floor_coffee/.test(e.condition || '') || /tomasz/.test(e.eventPattern));
    assert.ok(m, 'coupled mapping exists');
    assert.equal(m.eventPattern, 'npc_left_post:tomasz_wisniewski');
    assert.match(m.condition, /data\.targetId === 'floor_coffee'/);
    assert.match(m.condition, /!globalVars\.floor_staff_upset/);
    assert.equal(m.delayMs, 0);
    assert.equal(m.needs.set.caffeine, 20);
});

test('m06: the floor coffee machine takes 14 to 18 s to use, under Tomasz\'s screen-lock limit', () => {
    const c = objects.find(o => o.id === 'floor_coffee');
    const s = c.affordance.useSeconds;
    assert.ok(s >= 14 && s <= 18, `useSeconds ${s}`);
});
