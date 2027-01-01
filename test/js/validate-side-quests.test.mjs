// Side quests through the Ruby validator and the schema: an item's onPickup/onRead addGlobal, a task's
// reward and lostWhenKO, and the warning for a reward a knock-out would not drop.
// Run with: node test/js/validate-side-quests.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const env = { ...process.env, LANG: 'C.UTF-8' };

// Every case in one Ruby process: each answer is [check issues, schema errors]
function run(cases) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      JSON::Validator.use_multi_json = false
      puts JSON.generate(JSON.parse($stdin.read).map { |json|
        issues = check_item_add_globals(json) + check_side_quest_reward_drops(json) +
                 check_objectives_wiring(json, '.').grep(/reward|lostWhenKO/)
        [issues, validate_json(json, ${JSON.stringify(join(root, 'scripts/scenario-schema.json'))}).map(&:to_s).grep(/addGlobal|reward|lostWhenKO/)]
      })`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env, input: JSON.stringify(cases), maxBuffer: 64 << 20 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

function scenario(change = () => {}) {
    const json = {
        scenarioName: 'quests', startRoom: 'office',
        globalVariables: { tokens: 600, flag: false },
        rooms: { office: { type: 'room_office', connections: {},
            npcs: [{ id: 'mara', displayName: 'Mara', itemsHeld: [
                { type: 'lockpick', id: 'picks', name: 'Picks', takeable: true, giveRequires: { npcKo: 'mara' }, koDrop: true }] }],
            objects: [{ type: 'pc', id: 'pc', name: 'PC', takeable: false, contents: [
                { type: 'text_file', id: 'file', name: 'tokens.txt', takeable: true, onPickup: { addGlobal: { tokens: 1400 } } }] }] } },
        objectives: [{ aimId: 'a', title: 'A', status: 'active', order: 0, tasks: [
            { taskId: 'q', title: 'Q', type: 'custom', status: 'active', optional: true, reward: 'Lockpicks', lostWhenKO: 'mara' }] }],
    };
    change(json, json.rooms.office, json.objectives[0].tasks[0], json.rooms.office.objects[0].contents[0]);
    return json;
}

test('the three settings and the drop warning', { skip }, () => {
    const cases = {
        clean: scenario(),
        onRead: scenario((j, room, task, file) => { file.onRead = file.onPickup; delete file.onPickup; }),
        undeclared: scenario((j, room, task, file) => { file.onPickup.addGlobal = { toknes: 5 }; }),
        notNumber: scenario((j, room, task, file) => { file.onPickup.addGlobal = { flag: 5 }; }),
        negative: scenario((j, room, task, file) => { file.onPickup.addGlobal = { tokens: -5 }; }),
        fraction: scenario((j, room, task, file) => { file.onPickup.addGlobal = { tokens: 1.5 }; }),
        imported: scenario((j) => { j.importGlobals = [{ from: 'm01_first_contact', var: 'contacts', as: 'tokens' }]; }),
        serverOwned: scenario((j, room, task, file) => { j.playerRoles = [{ id: 'a', name: 'A' }]; j.globalVariables.player_role = 0; file.onPickup.addGlobal = { player_role: 5 }; }),
        stationItem: scenario((j, room, task, file) => { room.objects.push({ type: 'flag-station', id: 'st', name: 'Station', itemsHeld: [{ ...file, id: 'won' }] }); }),
        noId: scenario((j, room, task, file) => { delete file.id; }),
        fixed: scenario((j, room, task, file) => { file.takeable = false; }),
        startItem: scenario((j, room, task, file) => { j.startItemsInInventory = [{ ...file, id: 'kit' }]; }),
        longReward: scenario((j, room, task) => { task.reward = 'x'.repeat(61); }),
        sixty: scenario((j, room, task) => { task.reward = 'x'.repeat(60); }),
        emptyReward: scenario((j, room, task) => { task.reward = ' '; }),
        unknownNpc: scenario((j, room, task) => { task.lostWhenKO = 'nobody'; }),
        required: scenario((j, room, task) => { task.optional = false; }),
        noKoDrop: scenario((j, room) => { delete room.npcs[0].itemsHeld[0].koDrop; }),
        noReward: scenario((j, room, task) => { delete room.npcs[0].itemsHeld[0].koDrop; delete task.reward; }),
    };
    const answers = run(Object.values(cases));
    const got = Object.fromEntries(Object.keys(cases).map((k, i) => [k, answers[i]]));
    const has = (key, re) => assert.ok(got[key][0].some((s) => re.test(s)), `${key}: ${JSON.stringify(got[key])}`);

    for (const key of ['clean', 'onRead', 'sixty', 'noReward']) assert.deepEqual(got[key], [[], []], key);
    has('undeclared', /^❌ ERROR: .*'toknes'.*declared in globalVariables/);
    has('notNumber', /^❌ ERROR: .*'flag'.*declared in globalVariables with a number/);
    has('negative', /^❌ ERROR: .*positive whole number/);
    has('fraction', /^❌ ERROR: .*positive whole number/);
    has('imported', /^❌ ERROR: .*'tokens', which is imported or written only by the server/);
    has('serverOwned', /^❌ ERROR: .*'player_role', which is imported or written only by the server/);
    has('stationItem', /^❌ ERROR: .*flag station's reward item, which is never counted/);
    has('noId', /^❌ ERROR: .*needs the item to have an id/);
    has('fixed', /^❌ ERROR: .*cannot be taken/);
    has('startItem', /^❌ ERROR: .*never counted for a start item/);
    has('longReward', /^❌ ERROR: .*reward is 61 characters/);
    has('emptyReward', /^❌ ERROR: .*reward must be a short text/);
    has('unknownNpc', /^❌ ERROR: .*lostWhenKO must be the id of an NPC/);
    has('required', /^❌ ERROR: .*lostWhenKO is on a required task/);
    has('noKoDrop', /^⚠️ WARNING: .*giveRequires without "koDrop": true/);
    assert.ok(got.negative[1].length > 0, 'the schema refuses a negative amount');
    assert.ok(got.longReward[1].length > 0, 'the schema refuses a long reward');
});
