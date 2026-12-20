// m05 office delta: Owen's mug is scenery. One single mug on the right end of his desk, takeable false and
// consumable false, so the player can neither take it nor drink it (consumables.js treats the office-misc-cup
// sprites as drinkable unless consumable is false). It must not be the dirty_mugs1 cluster again.
// The scenario is rendered by the validator's ERB renderer (no rails runner: the CI node job has no DB).
// Run with: node --test test/js/m05-owen-mug.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');

const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m05_insider_trading/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const sc = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));
const mug = sc.rooms.open_office_area.objects.find(o => o.id === 'owen_mug');

const dir = mkdtempSync(join(tmpdir(), 'm05-owen-mug-'));
writeFileSync(join(dir, 'consumables.mjs'), readFileSync(join(js, 'systems/consumables.js'), 'utf8'));
globalThis.window = { eventDispatcher: { emit: () => {} } };
const { consumableHealAmount, shouldConsumeOnInteract } = await import(pathToFileURL(join(dir, 'consumables.mjs')).href);

test('owen_mug exists, owned by Owen, and is the single-mug sprite, not the dirty_mugs1 cluster', () => {
    assert.ok(mug, 'owen_mug is in open_office_area');
    assert.deepEqual(mug.owner, ['owen_gallagher']);
    assert.equal(mug.type, 'office-misc-cup');
    assert.notEqual(mug.type, 'dirty_mugs1');
    assert.equal(mug.name, "Owen's Mug");
});

test('owen_mug is scenery: takeable false, consumable false, heals nothing', () => {
    assert.equal(mug.takeable, false);
    assert.equal(mug.consumable, false);
    assert.equal(consumableHealAmount(mug), 0);
    assert.equal(consumableHealAmount(mug, { inInventory: true }), 0);
    // Even a copy that somehow reached the inventory would not be consumed on interact
    const sprite = { scenarioData: mug };
    assert.equal(shouldConsumeOnInteract(sprite, [sprite]), false);
    assert.equal(shouldConsumeOnInteract(sprite, []), false);
});

test('owen_mug sits on the right end of his desk, clear of the phone, with the approach cell unchanged', () => {
    const p = mug.position;
    const x = p.x * 32, y = p.y * 32;       // top-left, room px
    assert.equal(p.elevation, 32, 'elevation 32 draws above the desk art (16 drew under it)');
    // Desk slab x 120..198, top y 139..155; phone 172..190 x 137..153. Cup sprite is 11x11, body 8 wide.
    assert.ok(x >= 188.5 && x + 8 <= 198, `mug body ${x}..${x + 8} lies on the desk end`);
    assert.ok(y >= 139 && y + 11 <= 156, `mug ${y}..${y + 11} lies on the desk top`);
    // Centre to Owen's body (192,128): within 25 px
    const cx = x + 5.5, cy = y + 5.5;
    assert.ok(Math.hypot(cx - 192, cy - 128) < 25, 'right beside Owen');
    // useFrom = (body - centre)/32 keeps his approach cell: centre + useFrom*32 = body (192,128)
    const uf = mug.affordance.useFrom;
    assert.ok(Math.abs(cx + uf.dx * 32 - 192) < 0.01 && Math.abs(cy + uf.dy * 32 - 128) < 0.01);
});
