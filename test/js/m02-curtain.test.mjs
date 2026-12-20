// m02 ZDVM slice A5: the drawn curtain across Bed 2 after Mrs Hargreaves dies. Examine-only, no engine change.
// Run with: node test/js/m02-curtain.test.mjs
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const DIR = join(root, 'scenarios/m02_ransomed_trust');
const ink = f => readFileSync(join(DIR, 'ink', f + '.ink'), 'utf8');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(${JSON.stringify(join(DIR, 'scenario.json.erb'))})
  STDOUT.puts JSON.generate(json)`;
const r = rubySync(['-e', script], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const SC = JSON.parse(r.stdout.trim().split('\n').pop());

const findAll = (n, f, out = []) => {
    if (Array.isArray(n)) n.forEach(x => findAll(x, f, out));
    else if (n && typeof n === 'object') { if (f(n)) out.push(n); Object.values(n).forEach(x => findAll(x, f, out)); }
    return out;
};
const knot = (text, name) => {
    const lines = text.split('\n');
    const i = lines.findIndex(l => l.trim() === `=== ${name} ===`);
    assert.ok(i >= 0, `knot ${name}`);
    let j = i + 1; while (j < lines.length && !/^=== /.test(lines[j])) j++;
    return lines.slice(i, j).join('\n');
};

const room = SC.rooms.hospital_ward;
const byId = id => room.objects.find(o => o.id === id);
const pngSize = f => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('ward_bed2_curtain: object, reveal global, quoted observations', () => {
    const c = byId('ward_bed2_curtain');
    assert.ok(c);
    assert.equal(c.revealOnGlobal, 'patient_bed2_deceased');
    assert.equal(c.takeable, false);
    assert.equal(c.observations, "The curtain's drawn round Mrs Hargreaves. Her family's inside.");
    assert.ok(!/curtain-divider/.test(c.type) && !/curtain-divider/.test(c.sprite));
    assert.equal(c.sprite, 'curtain-drawn-bed2');
});

test('asset is 115x64 and game.js preloads it', () => {
    assert.deepEqual(pngSize(join(root, 'public/break_escape/assets/objects/curtain-drawn-bed2.png')), [115, 64]);
    assert.match(readFileSync(join(root, 'public/break_escape/js/core/game.js'), 'utf8'), /this\.load\.image\('curtain-drawn-bed2', 'objects\/curtain-drawn-bed2\.png'\)/);
});

test('position: top-left (202,82), bottom edge 146', () => {
    const c = byId('ward_bed2_curtain');
    assert.equal(c.position.x * 32, 202);
    assert.equal(c.position.y * 32, 82);
    assert.equal(c.position.y * 32 + 64, 146);
});

test('nothing under the curtain is referenced by a task, aim or mapping', () => {
    const logic = JSON.stringify({ objectives: SC.objectives, maps: findAll(SC, n => Array.isArray(n.eventMappings)).map(n => n.eventMappings), timers: SC.timers });
    for (const id of ['bed2_paper_chart', 'bed2_monitor', 'bed2_pump_dock']) assert.ok(!logic.includes(id), `${id} not referenced by logic`);
    for (const id of ['bed2_paper_chart', 'bed2_monitor']) assert.ok(byId(id), `${id} object exists`);
});
