// m03 story fixes (m5): the flag-3 text names Sterling's own shift, so it needs draft_seen; a neutral
// twin appended last on HaX's list covers everyone else and sets flag_http_submitted itself (a false
// condition stops the whole mapping, setGlobal included). Run with: node test/js/m03-flag3-gating.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const script = `$stdout = File.open(File::NULL, 'w'); $stderr = File.open(File::NULL, 'w')
  require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
  json, = render_erb_to_json(File.join(${JSON.stringify(root)}, 'scenarios/m03_ghost_in_the_machine/scenario.json.erb'))
  STDOUT.puts JSON.generate(json)`;
const out = rubySync(['-e', script], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const scenario = JSON.parse(out.stdout.slice(out.stdout.indexOf('{')));
const npcs = Object.values(scenario.rooms).flatMap(r => r.npcs || []);
const hax = npcs.find(n => n.id === 'agent_0x99');
const flag3 = hax.eventMappings.filter(m => m.eventPattern === 'objective_task_completed:submit_http_flag');
// HaX's list held 65 mappings on main; the twin was appended at that index, and later appends do not move it.
const TWIN_INDEX = 65;
const words = t => t.trim().split(/\s+/).length;

// The real engine evaluator (as test/js/m02-handovers.test.mjs does), on a copy of npc-manager.js.
const sys = join(root, 'public/break_escape/js/systems');
const dir = mkdtempSync(join(tmpdir(), 'm03-flag3-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(root, 'public/break_escape/js/minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'),
    readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
        .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
        .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(sys, '../utils/parse-literal.js')).href}'`));
globalThis.window = { gameState: { globalVariables: {} } };
const quiet = { log: console.log, warn: console.warn, info: console.info };
console.log = console.warn = console.info = () => {};
const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
Object.assign(console, quiet);
const manager = new NPCManager({ on() {}, off() {}, emit() {} }, null);
const EVENT = { value: true };
const norm = manager._normalizeEventMappings(hax.eventMappings);
const firing = (globals) => {
    window.gameState.globalVariables = globals;
    console.log = console.warn = console.info = () => {};
    try {
        return flag3.map(m => {
            const i = hax.eventMappings.indexOf(m);
            return manager._mappingWouldFire(hax.id, norm[i].eventPattern, manager._buildMappingConfig(norm[i], i), EVENT).fire;
        });
    } finally { Object.assign(console, quiet); }
};

test('flag-3 mapping is conditioned on draft_seen and keeps its setter', () => {
    assert.equal(flag3.length, 2);
    const [guarded, twin] = flag3;
    assert.equal(guarded.condition, 'globalVars.draft_seen === true');
    assert.match(guarded.sendTimedMessage.message, /shift Sterling mails out/);
    assert.equal(guarded.setGlobal.flag_http_submitted, true);
    assert.ok(words(guarded.sendTimedMessage.message) <= 25);
    assert.ok(twin);
});

test('the neutral twin sits at its append position and sets the flag unguarded by the shift text', () => {
    const twin = flag3[1];
    assert.equal(hax.eventMappings.indexOf(twin), TWIN_INDEX);
    assert.equal(twin.condition, 'globalVars.draft_seen !== true');
    assert.equal(twin.setGlobal.flag_http_submitted, true);
    assert.ok(!/shift/.test(twin.sendTimedMessage.message));
    assert.ok(words(twin.sendTimedMessage.message) <= 25);
    assert.ok(twin.onceOnly);
});

// Mutation check: changing the twin's condition to `=== false` makes the "unset" case fire neither,
// and this test fails; so does `=== true` on both (both fire when the draft is seen).
test('the engine fires exactly one flag-3 mapping, whether draft_seen is true, false or unset', () => {
    for (const [label, globals, expected] of [
        ['true', { draft_seen: true }, [true, false]],
        ['false', { draft_seen: false }, [false, true]],
        ['unset', {}, [false, true]]
    ]) {
        const fires = firing(globals);
        assert.equal(fires.filter(Boolean).length, 1, `draft_seen ${label}: exactly one fires`);
        assert.deepEqual(fires, expected, `draft_seen ${label}`);
        const setter = flag3[fires.indexOf(true)].setGlobal;
        assert.equal(setter.flag_http_submitted, true, `draft_seen ${label}: the firing mapping sets flag_http_submitted`);
    }
});

test('no condition uses || or parentheses (NPC condition grammar)', () => {
    for (const m of flag3) assert.ok(!/\|\||[()]/.test(m.condition));
});
