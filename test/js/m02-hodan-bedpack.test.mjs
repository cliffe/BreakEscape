// m02 D74: Hodan walks onto the ward with a bed pack after the first Bay B death. Two instances plus walkIn/walkOut, no engine feature.
// Run with: node test/js/m02-hodan-bedpack.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());

// The engine's own condition evaluator, cut out of npc-manager.js
const src = readFileSync(join(root, 'public/break_escape/js/systems/npc-manager.js'), 'utf8');
const start = src.indexOf('function safeEvaluateCondition(');
const end = src.indexOf('\n}\n', start) + 3;
globalThis.window = { gameState: { globalVariables: {} } };
const { safeEvaluateCondition } = await import(`data:text/javascript;base64,${Buffer.from(`import { parseLiteral } from '${pathToFileURL(join(root, 'public/break_escape/js/utils/parse-literal.js')).href}';\n${src.slice(start, end)}\nexport { safeEvaluateCondition };`).toString('base64')}`);
const holds = (cond, G, ev) => { window.gameState.globalVariables = { ...SC.globalVariables, ...G }; return !!safeEvaluateCondition(cond, ev); };

const npc = (room, id) => SC.rooms[room].npcs.find(n => n.id === id);
const BP = npc('hospital_ward', 'hodan_bedpack');
const HW = npc('staff_room', 'hodan_warsame');
const WALK_IN = BP.eventMappings.filter(m => m.walkIn);
const OUT = BP.eventMappings.filter(m => m.walkOut);
const connections = r => Object.values(SC.rooms[r].connections || {}).flat();

test('hodan_bedpack: hidden second instance in hospital_ward with the bed-pack sprite', () => {
    assert.ok(BP);
    assert.equal(BP.displayName, 'Hodan Warsame');
    assert.equal(BP.behavior.initiallyHidden, true);
    assert.equal(BP.spriteSheet, 'hodan_warsame_bedpack');
    for (const ext of ['png', 'json']) assert.ok(existsSync(join(root, `public/break_escape/assets/characters/hodan_warsame_bedpack.${ext}`)));
    assert.equal(BP.voice.name, HW.voice.name);
    assert.ok(!BP.globalVarOnKO && !BP.needs && !BP.chatter && !BP.behavior.hostile, 'no needs, chatter, KO or hostile of her own');
    assert.ok(existsSync(join(root, BP.storyPath)));
});

test('atlas has all eight walk directions and an idle per direction', () => {
    const a = JSON.parse(readFileSync(join(root, 'public/break_escape/assets/characters/hodan_warsame_bedpack.json'), 'utf8'));
    const names = Object.keys(a.animations);
    for (const d of ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']) {
        assert.ok(names.includes(`walk_${d}`), `walk_${d}`);
        assert.ok(names.includes(`breathing-idle_${d}`), `idle ${d}`);
        assert.equal(a.animations[`walk_${d}`].length, 6);
    }
});

test('walk is wired to adjacent rooms: in from ward_hall, out to ward_approach', () => {
    assert.equal(WALK_IN.length, 6);
    for (const m of WALK_IN) assert.deepEqual(m.walkIn, { from: 'ward_hall' });
    assert.equal(OUT.length, 2);
    for (const m of OUT) assert.deepEqual(m.walkOut, { to: 'ward_approach' });
    for (const room of ['ward_hall', 'ward_approach']) assert.ok(connections('hospital_ward').includes(room), room);
});

test('every mapping: operators only && ! === !==, onceOnly, the four gates on every walk start', () => {
    for (const m of BP.eventMappings) {
        assert.equal(m.onceOnly, true);
        assert.ok(!/\|\||[<>]=?|!=[^=]/.test(m.condition), m.condition);
    }
    for (const m of WALK_IN) {
        for (const g of ['!globalVars.hodan_bedpack_walked', '!globalVars.hodan_warsame_ko', '!globalVars.night_staff_attacked', '!globalVars.bed2_ward_busy'])
            assert.ok(m.condition.includes(g), `${g} in ${m.condition}`);
        assert.deepEqual(m.setGlobal, { hodan_bedpack_walked: true });
        assert.ok(m.delayMs >= 4000);
        assert.ok(!m.bark, 'bark waits for the arrival mapping, which never writes the global it reads');
        assert.ok(m.condition.includes('globalVars.in_hospital_ward === true'), 'rechecked at the delay: still on the ward');
    }
});

test('arrival mapping: bark under 40 chars, then walkOut; bark is a plain line', () => {
    const arr = BP.eventMappings.find(m => m.eventPattern === 'npc_arrived:hodan_bedpack');
    assert.ok(arr.walkOut && arr.bark);
    assert.ok(arr.bark.length <= 40, arr.bark.length);
    assert.equal(arr.bark, "Bed pack for Bay B. Won't be long.");
});

const FIRE = (G, ev = {}) => WALK_IN.filter(m => holds(m.condition, { in_hospital_ward: true, ...G }, ev));
const ROOM = { eventPattern: 'room_entered:hospital_ward' };
const entry = G => FIRE(G).filter(m => m.eventPattern === 'room_entered:hospital_ward');
const live = (pattern, G) => FIRE(G, { value: true }).filter(m => m.eventPattern === pattern);

test('paid route: fires on entry and live (restore_aftermath_shown), once each', () => {
    const G = { restore_aftermath_shown: true, paid_ransom: true };
    assert.equal(entry(G).length, 1);
    assert.equal(live('global_variable_changed:restore_aftermath_shown', G).length, 1);
});
test('free-keys route: fires on entry and live', () => {
    const G = { restore_aftermath_shown: true, ghost_keys_used: true };
    assert.equal(entry(G).length, 1);
    assert.equal(live('global_variable_changed:restore_aftermath_shown', G).length, 1);
});
test('combined route: bay_b_cr_death fires on entry and live', () => {
    const G = { bay_b_cr_death: true };
    assert.equal(entry(G).length, 1);
    assert.equal(live('global_variable_changed:bay_b_cr_death', G).length, 1);
});
test('offline-keys-only, before the aftermath, and a wrong place never fire', () => {
    assert.equal(FIRE({ restore_aftermath_shown: true, ward_recovering: true, offline_keys_recovered: true }).length, 0);
    assert.equal(FIRE({ restore_aftermath_shown: true, slow_path_window_open: true }).length, 0);
    assert.equal(FIRE({ paid_ransom: true }).length, 0, 'before the aftermath');
    assert.equal(FIRE({ restore_aftermath_shown: true, paid_ransom: true, in_hospital_ward: false }).length, 0, 'not on the ward');
});
test('blocked by KO, night-staff attack, a busy Bed 2 and a walk already made', () => {
    for (const block of [{ hodan_warsame_ko: true }, { night_staff_attacked: true }, { bed2_ward_busy: true }, { hodan_bedpack_walked: true }]) {
        for (const route of [{ restore_aftermath_shown: true, paid_ransom: true }, { restore_aftermath_shown: true, ghost_keys_used: true }, { bay_b_cr_death: true }])
            assert.equal(FIRE({ ...route, ...block }, { value: true }).length, 0, JSON.stringify(block));
    }
});

test('staff-room Hodan: new mappings appended last (indexes 3 and 4) and hide her', () => {
    assert.equal(HW.eventMappings.length, 5);
    const [a, b] = HW.eventMappings.slice(3);
    assert.equal(a.eventPattern, 'global_variable_changed:hodan_bedpack_walked');
    assert.equal(a.setVisible, false);
    assert.equal(b.eventPattern, 'room_entered:staff_room');
    assert.equal(b.setVisible, false);
    assert.equal(holds(b.condition, { hodan_bedpack_walked: true }, {}), true);
    assert.equal(holds(b.condition, {}, {}), false);
    assert.equal(HW.eventMappings[2].eventPattern, 'item_picked_up:workstation');
});

test('hodan_bedpack_walked declared false; Ernesto exchanges skip a hidden Hodan', () => {
    assert.strictEqual(SC.globalVariables.hodan_bedpack_walked, false);
    assert.equal(HW.exchanges.length, 3);
    for (const e of HW.exchanges) assert.strictEqual(e.requireGlobal.hodan_bedpack_walked, false);
});

test('reload catch-up: finishes the walk out once she has been sent in', () => {
    const c = BP.eventMappings.find(m => m.eventPattern === 'room_entered:hospital_ward' && m.walkOut);
    assert.equal(holds(c.condition, { hodan_bedpack_walked: true }, {}), true);
    assert.equal(holds(c.condition, {}, {}), false);
});

test('knot is one plain line then ends', () => {
    const ink = readFileSync(join(DIR, 'ink/m02_npc_hodan_bedpack.ink'), 'utf8');
    assert.match(ink, /Hodan Warsame: Can't stop\. Bay B's waiting\.\n#exit_conversation\n-> DONE/);
});
