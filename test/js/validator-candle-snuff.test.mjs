// scripts/validate_candle_snuff.rb check_candle_snuff: a snuffable object needs a spriteVariants row on its
// <id>_snuffed global (with an existing sprite), and an id-keyed emitter list whose first entry reads that
// global and whose second entry is the lit pool. A clean fixture and one per rule.
// Run with: node test/js/validator-candle-snuff.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function issues(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_candle_snuff.rb'))}
      require 'json'
      puts JSON.generate(check_candle_snuff(JSON.parse(STDIN.read), ${JSON.stringify(root)}))`;
    const r = rubySync(['-e', script], {
        input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }
    });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const errors = list => list.filter(s => s.startsWith('❌'));
const warnings = list => list.filter(s => s.startsWith('⚠️'));
const has = (list, frag) => list.some(s => s.includes(frag));
const assertHas = (list, frag) => assert.ok(has(list, frag), `expected "${frag}" in:\n${list.join('\n')}`);

function clean() {
    return {
        startRoom: 'hall',
        rooms: {
            hall: {
                type: 'room_lodge_undercroft',
                lighting: {
                    mode: 'on',
                    emitters: {
                        cand: [
                            { condition: 'globalVars.cand_snuffed', intensity: 0 },
                            { color: '#ffb066', radius: 36, intensity: 0.75 }
                        ]
                    }
                },
                objects: [{
                    id: 'cand', type: 'spooky-candles-eh_lodge_stand', name: 'Candle', snuffable: {},
                    spriteVariants: [{ condition: 'globalVars.cand_snuffed', value: 'spooky-candles-eh_lodge_stand_out' }]
                }]
            }
        }
    };
}
const obj = s => s.rooms.hall.objects[0];
const room = s => s.rooms.hall;

test('a clean snuffable candle has no issues', { skip }, () => {
    assert.deepEqual(issues(clean()), []);
});

test('a scenario with no snuffable is left alone', { skip }, () => {
    const s = clean();
    delete obj(s).snuffable;
    delete obj(s).spriteVariants;
    delete room(s).lighting;
    assert.deepEqual(issues(s), []);
});

test('a missing spriteVariants row is an error', { skip }, () => {
    const s = clean();
    delete obj(s).spriteVariants;
    assertHas(errors(issues(s)), 'has no spriteVariants row with condition globalVars.cand_snuffed');
});

test('a variant on another global does not count', { skip }, () => {
    const s = clean();
    obj(s).spriteVariants[0].condition = 'globalVars.other_snuffed';
    assertHas(errors(issues(s)), 'has no spriteVariants row');
});

test('an unlit sprite with no file is an error', { skip }, () => {
    const s = clean();
    obj(s).spriteVariants[0].value = 'spooky-candles-no_such_out';
    assertHas(errors(issues(s)), 'has no file assets/objects/spooky-candles-no_such_out.png');
});

test('no id-keyed emitter list is an error', { skip }, () => {
    const s = clean();
    room(s).lighting.emitters = {};
    assertHas(errors(issues(s)), 'has no id-keyed list in lighting.emitters');
});

test('a room with no lighting block is an error', { skip }, () => {
    const s = clean();
    delete room(s).lighting;
    assertHas(errors(issues(s)), 'has no id-keyed list in lighting.emitters');
});

test('a first emitter entry that does not read the global is an error', { skip }, () => {
    const s = clean();
    room(s).lighting.emitters.cand[0].condition = 'globalVars.nope';
    assertHas(errors(issues(s)), 'the first emitter entry must have condition globalVars.cand_snuffed');
});

test('a lit pool without colour or radius is an error', { skip }, () => {
    const s = clean();
    delete room(s).lighting.emitters.cand[1].radius;
    assertHas(errors(issues(s)), 'the second emitter entry (the lit pool) needs a colour and a radius');
    const t = clean();
    t.rooms.hall.lighting.emitters.cand.pop();
    assertHas(errors(issues(t)), 'the second emitter entry');
});

test('a single-hash emitter entry is read as a one-item list', { skip }, () => {
    const s = clean();
    room(s).lighting.emitters.cand = { condition: 'globalVars.cand_snuffed', intensity: 0 };
    const e = errors(issues(s));
    assertHas(e, 'the second emitter entry');
    assert.ok(!has(e, 'first emitter entry'));
});

test('a snuffable with no id is an error', { skip }, () => {
    const s = clean();
    delete obj(s).id;
    assertHas(errors(issues(s)), 'has no id');
});

test('a lighting variant that sets the id without the snuffed entry first is a warning', { skip }, () => {
    const s = clean();
    room(s).lighting.variants = [{
        condition: 'globalVars.night',
        emitters: { cand: [{ color: '#ffffff', radius: 40, intensity: 1 }] }
    }];
    const list = issues(s);
    assert.equal(errors(list).length, 0);
    assertHas(warnings(list), 'lighting.variants[0] sets emitters for snuffable');
});

test('a lighting variant that keeps the snuffed entry first is fine', { skip }, () => {
    const s = clean();
    room(s).lighting.variants = [{
        condition: 'globalVars.night',
        emitters: { cand: [{ condition: 'globalVars.cand_snuffed', intensity: 0 }, { color: '#ffffff', radius: 40 }] }
    }];
    assert.deepEqual(issues(s), []);
});

test('a lighting variant that does not name the id is ignored', { skip }, () => {
    const s = clean();
    room(s).lighting.variants = [{ condition: 'globalVars.night', ambient: '#000000' }];
    assert.deepEqual(issues(s), []);
});

test('"snuffable": false is ignored, as the game ignores it', { skip }, () => {
    const s = clean();
    obj(s).snuffable = false;
    delete obj(s).spriteVariants;
    delete room(s).lighting;
    assert.deepEqual(issues(s), []);
});

test('candle_1 does not satisfy candle_10: whole-name match on the variant and the emitter', { skip }, () => {
    const s = clean();
    obj(s).id = 'candle_1';
    obj(s).spriteVariants[0].condition = 'globalVars.candle_10_snuffed';
    assertHas(errors(issues(s)), 'has no spriteVariants row with condition globalVars.candle_1_snuffed');
    const t = clean();
    obj(t).id = 'candle_1';
    obj(t).spriteVariants[0].condition = 'globalVars.candle_1_snuffed';
    room(t).lighting.emitters = { candle_1: [{ condition: 'globalVars.candle_10_snuffed', intensity: 0 }, { color: '#ffb066', radius: 36 }] };
    assertHas(errors(issues(t)), 'the first emitter entry must have condition globalVars.candle_1_snuffed');
    room(t).lighting.emitters.candle_1[0].condition = 'globalVars.candle_1_snuffed';
    assert.deepEqual(issues(t), []);
});

test('the real test_candle_snuff candles are referenced: true in a room payload (their own emitter key names them)', { skip }, () => {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      require ${JSON.stringify(join(root, 'app/services/break_escape/referenced_objects.rb'))}
      require 'json'
      data = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/test_candle_snuff/scenario.json.erb'))})
      ids = BreakEscape::ReferencedObjects.compute(data, []).to_a
      candles = data['rooms'].values.flat_map { |r| Array(r['objects']) }.select { |o| o['snuffable'] }.map { |o| o['id'] }
      puts JSON.generate({ candles: candles, referenced: candles & ids })`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout.trim().split('\n').pop());
    assert.ok(out.candles.length >= 3);
    assert.deepEqual(out.referenced.sort(), out.candles.sort());
});

test('a snuffable named outside lighting.emitters gets a warning; its own emitter key and condition do not', { skip }, () => {
    assert.equal(warnings(issues(clean())).length, 0);
    const s = clean();
    s.objectives = [{ title: 'Light cand', tasks: [{ type: 'collect_items', targetItems: ['cand'] }] }];
    assertHas(warnings(issues(s)), "snuffable 'cand' in room 'hall' is named outside lighting.emitters");
    const t = clean();
    t.rooms.hall.objects.push({ id: 'door_note', type: 'notes', onRead: { setVariable: 'x', note: 'cand' } });
    assertHas(warnings(issues(t)), 'is named outside lighting.emitters');
    const u = clean();
    u.rooms.hall.lighting.variants = [{ condition: 'globalVars.night', emitters: { cand: [{ condition: 'globalVars.cand_snuffed', intensity: 0 }, { color: '#fff', radius: 40 }] } }];
    assert.equal(warnings(issues(u)).length, 0, 'a lighting variant keyed by the id is the candle itself');
});
