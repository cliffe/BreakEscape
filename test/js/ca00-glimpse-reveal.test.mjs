// ca00 first-play glimpse (Option B1): osint_done is flipped by three appended host eventMappings, one
// per fact, not by a readiness board. Loads the generated scenario (ERB rendered through the server's
// ScenarioBinding, never rails runner) and models the mappings with the real NPCManager condition
// checks: any tap order sets osint_done on the third fact only, once, and the reveal blocks gate on it.
// Run with: node --test test/js/ca00-glimpse-reveal.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { showIfHolds } from '../../public/break_escape/js/minigames/osint-browser/osint-model.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const ERB = join(root, 'scenarios/ca00_first_play/scenario.json.erb');
const RUBY = 'print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]))';
const r = spawnSync('ruby', ['-r', join(root, 'lib/break_escape/scenario_binding.rb'), '-e', RUBY, ERB], { encoding: 'utf8', maxBuffer: 1 << 26 });
assert.equal(r.status, 0, r.stderr);
const scenario = JSON.parse(r.stdout);
const host = Object.values(scenario.rooms).flatMap((rm) => rm.npcs || []).find((n) => (n.eventMappings || []).some((m) => m.setGlobal?.osint_done));
assert.ok(host, 'a host NPC carries the osint_done mappings');
const mappings = host.eventMappings;
const FACTS = ['ff_niamh_role', 'ff_niamh_townhall', 'ff_niamh_away'];
const factMappings = mappings.map((m, i) => ({ m, i })).filter(({ m }) => m.setGlobal?.osint_done);

// The real NPCManager condition and once-only checks
const sysDir = join(root, 'public/break_escape/js/systems');
const tmp = mkdtempSync(join(tmpdir(), 'ca00-glimpse-'));
writeFileSync(join(tmp, 'npc-los.mjs'), readFileSync(join(sysDir, 'npc-los.js'), 'utf8'));
writeFileSync(join(tmp, 'phone-chat-speaker.mjs'), readFileSync(join(sysDir, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(tmp, 'npc-manager.mjs'), readFileSync(join(sysDir, 'npc-manager.js'), 'utf8')
    .replace("'./npc-los.js'", "'./npc-los.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
globalThis.window = { gameState: { globalVariables: {} } };
const { default: NPCManager } = await import(pathToFileURL(join(tmp, 'npc-manager.mjs')).href);

// One play: globals reset, then facts granted. A grant writes the global and emits
// global_variable_changed:<name> only on a change (global-writer.js step 4); each matching host mapping is
// checked with _mappingWouldFire, marked fired, and its setGlobal goes through the same write path.
function newPlay() {
    const g = { ...scenario.globalVariables };
    window.gameState = { globalVariables: g };
    const mgr = new NPCManager(null, null);
    mgr.npcs.set(host.id, { id: host.id, npcType: 'person' });
    const log = { completed: [], osintWrites: 0 };
    const err = console.error; console.error = () => {};
    function emit(name, value) {
        mappings.forEach((m, i) => {
            if (m.eventPattern !== `global_variable_changed:${name}`) return;
            const cfg = { handlerIndex: i, once: m.onceOnly === true, condition: m.condition, cooldown: m.cooldown ?? 0 };
            const w = mgr._mappingWouldFire(host.id, m.eventPattern, cfg, { name, value });
            if (!w.fire) return;
            w.triggered.count++; w.triggered.lastTime = w.now; mgr.triggeredEvents.set(w.eventKey, w.triggered);
            if (m.completeTask) log.completed.push(m.completeTask);
            for (const [k, v] of Object.entries(m.setGlobal || {})) { if (k === 'osint_done') log.osintWrites++; write(k, v); }
        });
    }
    function write(name, value) {
        if (g[name] === value) return;
        g[name] = value;
        emit(name, value);
    }
    return { g, log, grant: (fact) => write(`se_intel_${fact}`, true), emit, done: () => { console.error = err; } };
}

const perms = (a) => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));

test('three fact mappings are appended after the osint_done task mapping', () => {
    assert.equal(factMappings.length, 3);
    const taskIdx = mappings.findIndex((m) => m.eventPattern === 'global_variable_changed:osint_done' && m.completeTask === 'see_attacker_glimpse');
    assert.ok(taskIdx >= 0);
    for (const { m, i } of factMappings) { assert.ok(i > taskIdx); assert.equal(m.onceOnly, true); }
    assert.deepEqual(factMappings.map(({ m }) => m.eventPattern).sort(),
        FACTS.map((f) => `global_variable_changed:se_intel_${f}`).sort());
});

test('the third fact flips osint_done in all 6 orders, and neither of the first two does', () => {
    assert.equal(perms(FACTS).length, 6);
    for (const order of perms(FACTS)) {
        const p = newPlay();
        assert.equal(p.g.osint_done, false);
        p.grant(order[0]);
        assert.equal(p.g.osint_done, false, `after ${order[0]} in ${order}`);
        p.grant(order[1]);
        assert.equal(p.g.osint_done, false, `after ${order[1]} in ${order}`);
        p.grant(order[2]);
        assert.equal(p.g.osint_done, true, `after ${order[2]} in ${order}`);
        assert.deepEqual(p.log.completed, ['see_attacker_glimpse'], order.join());
        p.done();
    }
});

test('it fires once: a repeat of the last fact event writes osint_done no second time', () => {
    const p = newPlay();
    FACTS.forEach((f) => p.grant(f));
    assert.equal(p.log.osintWrites, 1);
    for (const f of FACTS) p.emit(`se_intel_${f}`, true); // re-announced events change nothing
    assert.equal(p.log.osintWrites, 1);
    assert.deepEqual(p.log.completed, ['see_attacker_glimpse']);
    p.done();
});

test('osint_done already true stops the fact mappings firing at all', () => {
    const p = newPlay();
    p.g.osint_done = true;
    FACTS.forEach((f) => p.grant(f));
    assert.equal(p.log.osintWrites, 0);
    p.done();
});

test('the reveal blocks are gated on osint_done', () => {
    const site = scenario.social.osint.sites.find((s) => s.type === 'social');
    const blocks = site.profiles.flatMap((pf) => pf.blocks || []);
    assert.ok(blocks.length >= 3 && blocks.some((b) => b.id === 'rv_head'));
    for (const b of blocks) assert.equal(b.showIf, 'osint_done', JSON.stringify(b).slice(0, 60));
    for (const b of blocks) {
        assert.equal(showIfHolds(b.showIf, { osint_done: false }), false);
        assert.equal(showIfHolds(b.showIf, { osint_done: true }), true);
    }
    // The posts themselves (the facts) are not gated
    for (const pf of site.profiles) for (const post of pf.posts) assert.equal(post.showIf, undefined);
    assert.deepEqual(site.profiles.flatMap((pf) => pf.posts.map((x) => x.fact)).sort(), [...FACTS].sort());
});
