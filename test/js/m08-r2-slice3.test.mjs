// m08 R2 slice 3: shorter Darkside wait, analyst bark in view, fight opener, no unused words.
// Run with: node test/js/m08-r2-slice3.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ruby = spawnSync('ruby', ['--version']);
const skip = ruby.status !== 0 && 'ruby not found';

function render() {
    const script = `require 'json'; require ${JSON.stringify(join(root, 'lib/break_escape/scenario_binding'))}
      puts BreakEscape::ScenarioBinding.render(File.read(${JSON.stringify(join(root, 'scenarios/m08_the_mole/scenario.json.erb'))}), {})`;
    const r = spawnSync('ruby', ['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const scenario = skip ? null : render();
const npcs = [];
const walk = (o) => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') { if (o.npcType && Array.isArray(o.eventMappings)) npcs.push(o); Object.values(o).forEach(walk); }
};
if (scenario) walk(scenario);
const npc = (id) => npcs.find((n) => n.id === id);
const all = [];
const walkAll = (o) => { if (Array.isArray(o)) o.forEach(walkAll); else if (o && typeof o === 'object') { all.push(o); Object.values(o).forEach(walkAll); } };
if (scenario) walkAll(scenario);

test('the Director card cracks in 15 s, not the 30 s default', { skip }, () => {
    const d = all.find((o) => o.id === 'director_netherton' && o.rfidCard);
    assert.ok(d, 'Director NPC');
    assert.equal(d.rfidCard.darksideMs, 15000);
    assert.equal(d.rfidCard.rfid_protocol, 'MIFARE_Classic_Custom_Keys');
});

test('the analyst floor bark waits until she is in view', { skip }, () => {
    const m = npc('background_analyst').eventMappings.find((x) => x.bark && /on this floor for an hour/.test(x.bark));
    assert.ok(m, 'analyst bark mapping');
    assert.equal(m.whenInView, true);
    assert.equal(m.onceOnly, true);
});

test('the confrontation fight tip does not frame the player as the one attacked', { skip }, () => {
    const texts = [];
    const find = (o) => {
        if (Array.isArray(o)) o.forEach(find);
        else if (o && typeof o === 'object') {
            if (o.sendTimedMessage && /npc_hostile_state_changed/.test(o.eventPattern || '') && /nightshade_confrontation/.test(o.condition || '')) texts.push(o.sendTimedMessage.message);
            Object.values(o).forEach(find);
        }
    };
    find(scenario);
    const tip = texts.find((t) => /F to punch/.test(t));
    assert.ok(tip, 'fight tip');
    assert.match(tip, /^You've started it\./);
    assert.doesNotMatch(tip, /coming over the table/);
});
