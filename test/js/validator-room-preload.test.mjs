// Room preload S4: scripts/validate_room_preload.rb. One positive, one negative and one flag-off case per rule,
// plus a pin that the key lists the validator parses are the ones NPCManager.DORMANCY_KEYS holds.
// Run with: node --test test/js/validator-room-preload.test.mjs
import './helpers/phaser-alive-fs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
// Keep Bundler's RUBYOPT: CI installs json-schema through Bundler only, and validate_scenario.rb
// needs it. None of these spawns pass a command-line -r, so the default-json clash that makes
// validator-capture-log.test.mjs strip -rbundler/setup does not arise here.
const PLAIN_RUBY_ENV = { ...process.env, LANG: 'C.UTF-8' };
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function rubyJson(expr, input) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_room_preload.rb'))}
      data = JSON.parse(STDIN.read)
      puts JSON.generate(${expr})`;
    const r = rubySync(['-e', script], { input: JSON.stringify(input ?? {}), encoding: 'utf8', env: PLAIN_RUBY_ENV });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const issues = scenario => rubyJson('check_room_preload(data)', scenario);
const has = (list, frag) => list.some(s => s.includes(frag));

function scenario(mapping, npcExtra = {}, top = {}) {
    return {
        startRoom: 'lobby',
        roomPreload: true,
        rooms: {
            lobby: { npcs: [{ id: 'greeter', npcType: 'person', eventMappings: [mapping] }] },
            annex: { npcs: [{ id: 'clerk', npcType: 'person', eventMappings: [mapping], ...npcExtra }] }
        },
        ...top
    };
}
const MIXED = { eventPattern: 'door_opened', bark: 'x', emitEvent: { name: 'done' } };

let managerPromise = null;
function loadNpcManager() {
    managerPromise ??= importNpcManager();
    return managerPromise;
}

async function importNpcManager() {
    const dir = mkdtempSync(join(tmpdir(), 'dormancy-keys-'));
    const sys = join(root, 'public/break_escape/js/systems');
    writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sys, 'npc-los.js'), 'utf8'));
    writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sys, 'talk-busy.js'), 'utf8'));
    writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sys, 'timed-text-hold.js'), 'utf8'));
    writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(sys, '../minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
    writeFileSync(join(dir, 'npc-manager.mjs'),
        readFileSync(join(sys, 'npc-manager.js'), 'utf8').replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
            .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'"));
    for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};
    globalThis.window = { gameState: { globalVariables: {} } };
    const anything = () => new Proxy(function () {}, {
        get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : anything()),
        apply: () => anything(), construct: () => anything()
    });
    globalThis.AudioContext = function () { return anything(); };
    globalThis.Audio = function () { return anything(); };
    const { default: NPCManager } = await import(pathToFileURL(join(dir, 'npc-manager.mjs')).href);
    return NPCManager;
}

test('DORMANCY_KEYS pin: the validator parses the constant the engine holds', { skip }, async () => {
    const NPCManager = await loadNpcManager();
    const parsed = rubyJson('ValidateRoomPreload.dormancy_keys');
    assert.deepEqual(parsed, JSON.parse(JSON.stringify(NPCManager.DORMANCY_KEYS)));
});

// ROOM_PRELOAD_S4_R1 m5: a scenario key only counts as held if _buildMappingConfig really carries it into the config.
// message is not held because the builder never copies it (a dead key), so it is not in DORMANCY_KEYS.
test('DORMANCY_KEYS pin: every held key reaches the config, and the validator knows each alias', { skip }, async () => {
    const NPCManager = await loadNpcManager();
    const build = mapping => NPCManager.prototype._buildMappingConfig.call({}, mapping, 0);
    const sentinels = ['sentinel', true, 5, { a: 1 }, [1]];
    const base = build({});
    // scenario key -> the config keys it changes, found by feeding the builder each key it reads from `mapping.`
    const src = readFileSync(join(root, 'public/break_escape/js/systems/npc-manager.js'), 'utf8');
    const body = src.slice(src.indexOf('  _buildMappingConfig('), src.indexOf('  _mappingWouldFire('));
    const read = [...new Set([...body.matchAll(/\bmapping\.(\w+)/g)].map(m => m[1]))];
    const lands = {};
    for (const key of read) {
        lands[key] = new Set();
        for (const s of sentinels) {
            const cfg = build({ [key]: s });
            for (const c of Object.keys(cfg)) {
                if (JSON.stringify(cfg[c]) !== JSON.stringify(base[c])) lands[key].add(c);
            }
        }
    }
    const { agency, idempotent, repeating } = NPCManager.DORMANCY_KEYS;
    const held = [...agency, ...idempotent, ...repeating];
    for (const k of held) {
        const sources = read.filter(key => lands[key].has(k));
        assert.ok(sources.length > 0, `'${k}' is in DORMANCY_KEYS but no mapping key reaches config.${k}`);
    }
    // scenario keys that land in a held config key under a different name must be the validator's AGENCY_ALIASES
    const aliases = read.filter(key => [...lands[key]].some(c => held.includes(c) && c !== key) && !held.includes(key)).sort();
    const known = rubyJson('ValidateRoomPreload::AGENCY_ALIASES');
    assert.deepEqual(aliases, [...known].sort());
    assert.ok(!held.includes('message'));
    assert.ok(!read.includes('message'), 'if the builder starts reading mapping.message, hold it and put it back in DORMANCY_KEYS');
});

test('mixed mapping: ERROR for a previewable NPC, with the NPC and mapping named', { skip }, () => {
    const out = issues(scenario(MIXED));
    assert.ok(has(out, '❌ ERROR: [room_preload_mixed_mapping] NPC \'clerk\''), out.join('\n'));
    assert.ok(has(out, 'eventMappings[0]'));
    assert.ok(!has(out, "NPC 'greeter'"), 'the start room is not previewed');
});

test('mixed mapping: silent for state-only, idempotent partner, phone NPC, runWhilePreviewed', { skip }, () => {
    assert.ok(!has(issues(scenario({ eventPattern: 'e', emitEvent: { name: 'x' } })), 'room_preload_mixed_mapping'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e', bark: 'x', setGlobal: { a: true } })), 'room_preload_mixed_mapping'));
    assert.ok(!has(issues(scenario(MIXED, { npcType: 'phone' })), 'room_preload_mixed_mapping'));
    assert.ok(!has(issues(scenario(MIXED, { runWhilePreviewed: true })), 'room_preload_mixed_mapping'));
    assert.ok(!has(issues(scenario(MIXED, {}, { runWhilePreviewed: true })), 'room_preload_mixed_mapping'));
});

test('mixed mapping: targetKnot counts as agency', { skip }, () => {
    const out = issues(scenario({ eventPattern: 'e', targetKnot: 'k', needs: { set: {} } }));
    assert.ok(has(out, 'room_preload_mixed_mapping'));
});

test('self condition: WARNING when the condition reads a global the mapping sets', { skip }, () => {
    const out = issues(scenario({ eventPattern: 'e', bark: 'x', condition: '!globalVars.seen', setGlobal: { seen: true } }));
    assert.ok(has(out, '⚠️ WARNING: [room_preload_self_condition] NPC \'clerk\''), out.join('\n'));
    assert.ok(!has(out, 'room_preload_mixed_mapping'));
});

test('self condition: silent for a different global or no agency half', { skip }, () => {
    assert.ok(!has(issues(scenario({ eventPattern: 'e', bark: 'x', condition: 'globalVars.a', setGlobal: { b: true } })), 'room_preload_self_condition'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e', condition: '!globalVars.seen', setGlobal: { seen: true } })), 'room_preload_self_condition'));
});

test('delay gate state: WARNING for delayMs + whenPerceivable + a state key', { skip }, () => {
    const out = issues(scenario({ eventPattern: 'e', delayMs: 3000, whenPerceivable: true, setGlobal: { a: true } }));
    assert.ok(has(out, '⚠️ WARNING: [room_preload_delay_gate_state] NPC \'clerk\''), out.join('\n'));
    assert.ok(has(issues(scenario({ eventPattern: 'e', delayMs: 3000, whenInView: true, unlockDoor: 'annex' })), 'room_preload_delay_gate_state'));
});

test('delay gate state: silent without the gate, without a delay, or with agency only', { skip }, () => {
    assert.ok(!has(issues(scenario({ eventPattern: 'e', delayMs: 3000, setGlobal: { a: true } })), 'room_preload_delay_gate_state'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e', whenPerceivable: true, setGlobal: { a: true } })), 'room_preload_delay_gate_state'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e', delayMs: 3000, whenPerceivable: true, bark: 'x' })), 'room_preload_delay_gate_state'));
});

test('flag shape: ERROR for a non-boolean runWhilePreviewed, silent for a boolean', { skip }, () => {
    const out = issues(scenario({ eventPattern: 'e' }, { runWhilePreviewed: 'yes' }));
    assert.ok(has(out, '❌ ERROR: [room_preload_flag_shape] NPC \'clerk\''), out.join('\n'));
    assert.ok(has(issues(scenario({ eventPattern: 'e' }, {}, { runWhilePreviewed: 1 })), 'room_preload_flag_shape'));
    assert.ok(!has(issues(scenario({ eventPattern: 'e' }, { runWhilePreviewed: false })), 'room_preload_flag_shape'));
});

// ROOM_PRELOAD_S4_R1 M1: events that cannot fire while the NPC's own room sleeps
const SELF_BOUND_STATE = { bark: 'x', emitEvent: { name: 'done' } };
const ruleHits = (mapping, rule = 'room_preload_mixed_mapping') => has(issues(scenario(mapping)), rule);

test('self-bound: room_entered of the NPC\'s own room is skipped, another room is not', { skip }, () => {
    assert.ok(!ruleHits({ eventPattern: 'room_entered:annex', ...SELF_BOUND_STATE }));
    assert.ok(ruleHits({ eventPattern: 'room_entered:lobby', ...SELF_BOUND_STATE }), 'the player enters the start room from outside it');
    assert.ok(!ruleHits({ eventPattern: 'room_entered:annex', bark: 'x', condition: '!globalVars.s', setGlobal: { s: true } }, 'room_preload_self_condition'));
    assert.ok(ruleHits({ eventPattern: 'room_entered:lobby', bark: 'x', condition: '!globalVars.s', setGlobal: { s: true } }, 'room_preload_self_condition'));
});

test('self-bound: npc_arrived and npc_left of the NPC itself are skipped, another NPC is not', { skip }, () => {
    for (const ev of ['npc_arrived', 'npc_left']) {
        assert.ok(!ruleHits({ eventPattern: `${ev}:clerk`, ...SELF_BOUND_STATE }), ev);
        assert.ok(ruleHits({ eventPattern: `${ev}:greeter`, ...SELF_BOUND_STATE }), ev);
    }
    assert.ok(!ruleHits({ eventPattern: 'npc_arrived:clerk', delayMs: 100, whenInView: true, setGlobal: { a: true } }, 'room_preload_delay_gate_state'));
    assert.ok(ruleHits({ eventPattern: 'npc_arrived:greeter', delayMs: 100, whenInView: true, setGlobal: { a: true } }, 'room_preload_delay_gate_state'));
});

test('self-bound: npc_used is skipped only when the condition pins the NPC itself', { skip }, () => {
    const used = condition => ({ eventPattern: 'npc_used:drum', condition, ...SELF_BOUND_STATE });
    assert.ok(!ruleHits(used('data.npcId === "clerk" && data.tag === "t"')));
    assert.ok(!ruleHits(used("data.npcId == 'clerk'")));
    assert.ok(ruleHits(used('data.npcId === "greeter"')), 'another NPC');
    assert.ok(ruleHits(used('data.tag === "t"')), 'no pin');
    assert.ok(ruleHits(used('data.npcId === "clerk" || data.tag === "t"')), 'an alternative lets others in');
    assert.ok(ruleHits({ eventPattern: 'npc_used:drum', ...SELF_BOUND_STATE }), 'no condition');
    assert.ok(ruleHits({ eventPattern: 'global_variable_changed:g', condition: 'data.npcId === "clerk"', ...SELF_BOUND_STATE }), 'pin on another event kind');
});

test('empty values count as present, as in the runtime', { skip }, () => {
    assert.ok(ruleHits({ eventPattern: 'e', bark: 'x', actions: [] }));
    assert.ok(ruleHits({ eventPattern: 'e', bark: 'x', needs: {} }));
    assert.ok(ruleHits({ eventPattern: 'e', knot: '', emitEvent: { name: 'x' } }));
    assert.ok(!ruleHits({ eventPattern: 'e', bark: 'x', actions: null }));
    assert.ok(!ruleHits({ eventPattern: 'e', bark: 'x', actions: false }));
});

test('run_everywhere: WARNING for a top-level runWhilePreviewed true, silent for false or absent', { skip }, () => {
    const m = { eventPattern: 'e', bark: 'x' };
    const out = issues(scenario(m, {}, { runWhilePreviewed: true }));
    assert.ok(has(out, '⚠️ WARNING: [room_preload_run_everywhere]'), out.join('\n'));
    assert.ok(!has(issues(scenario(m, {}, { runWhilePreviewed: false })), 'room_preload_run_everywhere'));
    assert.ok(!has(issues(scenario(m)), 'room_preload_run_everywhere'));
    assert.ok(!has(issues(scenario(m, { runWhilePreviewed: true })), 'room_preload_run_everywhere'), 'a per-NPC flag is the intended use');
    const off = scenario(m, {}, { runWhilePreviewed: true });
    delete off.roomPreload;
    assert.deepEqual(issues(off), []);
});

// ROOM_PRELOAD_S4_R1 M2: the start component, check_unheard_room_triggers, carry_receptacle_loaded, --preload-report
function rubyScenario(expr, input) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      data = JSON.parse(STDIN.read)
      puts JSON.generate(${expr})`;
    const r = rubySync(['-e', script], { input: JSON.stringify(input), encoding: 'utf8', env: PLAIN_RUBY_ENV });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
// start -> hall -> vault: hall is open, vault is locked; cell is open but its door carries a gate; study has a secondStep
function map(extra = {}) {
    return {
        startRoom: 'start',
        roomPreload: true,
        rooms: {
            start: { connections: { east: 'hall', north: 'cell', south: 'study' }, doors: [{ connectedRoom: 'cell', gate: { openFor: [] } }], npcs: [] },
            hall: { connections: { west: 'start', east: 'vault' }, npcs: [{ id: 'clerk', npcType: 'person', eventMappings: [] }] },
            vault: { locked: true, connections: { west: 'hall' }, npcs: [] },
            cell: { connections: { south: 'start' }, npcs: [] },
            study: { secondStep: { x: 1 }, connections: { north: 'start' }, npcs: [] },
            ...extra
        }
    };
}

test('start component: open, ungated rooms without a secondStep, from either side of a connection', { skip }, () => {
    const comp = rubyJson('ValidateRoomPreload.start_component(data)', map());
    assert.deepEqual([...comp].sort(), ['hall', 'start']);
    const oneSided = map();
    delete oneSided.rooms.hall.connections.west; // only the start room names the edge
    assert.deepEqual([...rubyJson('ValidateRoomPreload.start_component(data)', oneSided)].sort(), ['hall', 'start']);
    const gateOnFarSide = map();
    gateOnFarSide.rooms.hall.doors = [{ connectedRoom: 'start', gate: {} }];
    assert.deepEqual(rubyJson('ValidateRoomPreload.start_component(data)', gateOnFarSide), ['start']);
});

const LASTING = { eventPattern: 'global_variable_changed:g', setGlobal: { a: true } };
const OPENER = { eventPattern: 'global_variable_changed:g', conversationMode: 'person-chat', targetKnot: 'k' };
const unheard = (mapping, tweak = d => d) => {
    const d = map();
    d.rooms.hall.npcs[0].eventMappings = [mapping];
    return rubyScenario('check_unheard_room_triggers(data, "/nonexistent")', tweak(d));
};

test('check_unheard_room_triggers: an opted-in start-component NPC passes state effects, openers are still judged', { skip }, () => {
    assert.equal(unheard(LASTING).length, 0);
    assert.equal(unheard(OPENER).length, 1, 'a conversation opener is still judged');
    assert.equal(unheard({ ...LASTING, targetKnot: 'k' }).length, 1, 'state plus opener is judged');
});

test('check_unheard_room_triggers: no flag, or a room outside the component, keeps today\'s rule', { skip }, () => {
    const noFlag = d => { delete d.roomPreload; return d; };
    assert.equal(unheard(LASTING, noFlag).length, 1);
    assert.equal(unheard(OPENER, noFlag).length, 1);
    const behindLock = d => { d.rooms.vault.npcs = d.rooms.hall.npcs; d.rooms.hall.npcs = []; return d; };
    assert.equal(unheard(LASTING, behindLock).length, 1, 'a locked room is not preloaded');
});

test('carry_receptacle_loaded: preload counts the preview component, and warns only behind a lock or gate', { skip }, () => {
    const call = (json, rooms, accepterRoom) => rubyScenario(
        `(i = []; ValidateNpcNeeds.carry_receptacle_loaded('w', 't', [ValidateNpcNeeds::Obj.new(id: 'r', room: '${accepterRoom}')], ${JSON.stringify(rooms)}, i, json: data); i)`, json);
    assert.equal(call(map(), ['hall'], 'start').length, 0, 'the start room is in hall\'s component');
    assert.equal(call(map(), ['hall'], 'vault').length, 1, 'a locked room');
    assert.match(call(map(), ['hall'], 'vault')[0], /behind a lock or gate/);
    assert.equal(call(map(), ['hall'], 'cell').length, 1, 'a gated room');
    const off = map();
    delete off.roomPreload;
    assert.equal(call(off, ['hall'], 'start').length, 1, 'without the flag only the NPC room and home room are loaded');
    assert.equal(call(off, ['hall'], 'hall').length, 0);
});

test('--preload-report lists fireOnlyWhenLoaded mappings with a lasting effect, names only', { skip }, () => {
    const d = map();
    d.rooms.hall.npcs[0].eventMappings = [
        { ...LASTING, fireOnlyWhenLoaded: true },
        { eventPattern: 'x', bark: 'hi', fireOnlyWhenLoaded: true },
        { eventPattern: 'y', setGlobal: { b: 1 } }
    ];
    d.rooms.vault.npcs = [{ id: 'locked_npc', eventMappings: [{ ...LASTING, fireOnlyWhenLoaded: true }] }];
    const lines = rubyJson('ValidateRoomPreload.preload_report(data)', d);
    assert.equal(lines.length, 1, lines.join('\n'));
    assert.match(lines[0], /NPC 'clerk' \(room 'hall'\) eventMappings\[0\] \(eventPattern global_variable_changed:g\): lasting keys setGlobal/);
    d.rooms.hall.npcs[0].eventMappings[0].setGlobal = { secret: 'hunter2' };
    assert.ok(!rubyJson('ValidateRoomPreload.preload_report(data)', d).join('').includes('hunter2'));
});

test('--preload-report runs from the validator and changes no exit code', { skip }, () => {
    // the real m05 scenario has no fireOnlyWhenLoaded in its start component; the flag must print its header and exit as without
    const base = rubySync([join(root, 'scripts/validate_scenario.rb'), join(root, 'scenarios/m05_insider_trading/scenario.json.erb'), '--no-graph', '--skip-ink'], { encoding: 'utf8', env: PLAIN_RUBY_ENV });
    const rep = rubySync([join(root, 'scripts/validate_scenario.rb'), join(root, 'scenarios/m05_insider_trading/scenario.json.erb'), '--no-graph', '--skip-ink', '--preload-report'], { encoding: 'utf8', env: PLAIN_RUBY_ENV });
    assert.equal(rep.status, base.status);
    assert.match(rep.stdout, /PRELOAD REPORT: \d+ fireOnlyWhenLoaded mapping/);
    assert.ok(!base.stdout.includes('PRELOAD REPORT'));
});

test('--preload-report on the CLI prints a positive line, names only, and changes no exit code (S4 R2 m7)', { skip }, () => {
    const d = map();
    d.rooms.hall.npcs[0].eventMappings = [{ ...LASTING, setGlobal: { secret_flag: 'hunter2' }, fireOnlyWhenLoaded: true }];
    delete d.roomPreload;   // the report runs without the flag: it is the check before opting in
    const dir = mkdtempSync(join(tmpdir(), 'preload-report-'));
    const file = join(dir, 'scenario.json.erb');
    writeFileSync(file, JSON.stringify(d));
    const run = (...extra) => rubySync([join(root, 'scripts/validate_scenario.rb'), file, '--no-graph', '--skip-ink', ...extra], { encoding: 'utf8', env: PLAIN_RUBY_ENV });
    const base = run();
    const rep = run('--preload-report');
    assert.equal(rep.status, base.status);
    assert.match(rep.stdout, /PRELOAD REPORT: 1 fireOnlyWhenLoaded mapping/);
    assert.match(rep.stdout, /NPC 'clerk' \(room 'hall'\) eventMappings\[0\] \(eventPattern global_variable_changed:g\): lasting keys setGlobal/);
    assert.ok(!rep.stdout.includes('hunter2'), 'values are never printed');
    assert.ok(!base.stdout.includes('PRELOAD REPORT'));
});

test('--preload-report leaves out the start room: its NPCs hear events today', { skip }, () => {
    const d = map();
    const m = { ...LASTING, fireOnlyWhenLoaded: true };
    d.rooms.start.npcs = [{ id: 'greeter', npcType: 'person', eventMappings: [m] }];
    d.rooms.hall.npcs[0].eventMappings = [m];
    const lines = rubyJson('ValidateRoomPreload.preload_report(data)', d);
    assert.equal(lines.length, 1, lines.join('\n'));
    assert.match(lines[0], /NPC 'clerk' \(room 'hall'\)/);
    assert.ok(!lines.join('').includes('greeter'));
});

test('self-bound: a wildcard is never skipped (npc_arrived:*, npc_left:*, room_entered:*, npc_used:* with another pin)', { skip }, () => {
    for (const ev of ['npc_arrived:*', 'npc_left:*', 'room_entered:*']) {
        assert.ok(ruleHits({ eventPattern: ev, ...SELF_BOUND_STATE }), ev);
    }
    assert.ok(ruleHits({ eventPattern: 'npc_used:*', condition: 'data.npcId === "greeter"', ...SELF_BOUND_STATE }), 'pin on another NPC');
    assert.ok(ruleHits({ eventPattern: 'npc_used:*', ...SELF_BOUND_STATE }), 'no pin');
    assert.ok(!ruleHits({ eventPattern: 'npc_used:*', condition: 'data.npcId === "clerk"', ...SELF_BOUND_STATE }), 'a self pin is the one skip');
});

test('check_unheard_room_triggers: navigateToPlayer, walkIn and walkOut are judged like the other openers (S4 R2 m1)', { skip }, () => {
    const keys = rubyJson('ValidateRoomPreload::OPENER_KEYS', {});
    for (const k of ['navigateToPlayer', 'walkIn', 'walkOut']) {
        assert.ok(keys.includes(k), k);
        assert.equal(unheard({ eventPattern: 'global_variable_changed:g', setGlobal: { a: true }, [k]: k === 'walkIn' ? { room: 'hall' } : true }).length, 1, k);
    }
    // every key the README names as judged is in the list, and the list names nothing else
    const readme = readFileSync(join(root, 'README_scenario_design.md'), 'utf8');
    const line = readme.split('\n').find(l => l.includes('is still judged') && l.includes('check_unheard_room_triggers'));
    assert.ok(line, 'README_scenario_design.md has no line naming check_unheard_room_triggers as "is still judged"');
    const listMatch = line.match(/A mapping that opens[^(]*\(([^)]*)\)/);
    assert.ok(listMatch, 'README "is still judged" line has no "A mapping that opens ... (keys)" list');
    const named = [...listMatch[1].matchAll(/`([^`]+)`/g)].flatMap(m => m[1].split('/'));
    assert.deepEqual([...named].sort(), [...keys].sort());
});

test('flag off or absent: every rule is silent', { skip }, () => {
    const bad = scenario({ eventPattern: 'e', bark: 'x', emitEvent: {}, condition: 'globalVars.s', setGlobal: { s: 1 }, delayMs: 5, whenInView: true }, { runWhilePreviewed: 'yes' });
    delete bad.roomPreload;
    assert.deepEqual(issues(bad), []);
    bad.roomPreload = false;
    assert.deepEqual(issues(bad), []);
});

test('schema: roomPreload and runWhilePreviewed are booleans', () => {
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8'));
    assert.equal(schema.properties.roomPreload.type, 'boolean');
    assert.equal(schema.properties.runWhilePreviewed.type, 'boolean');
    assert.equal(schema.definitions?.npc?.properties?.runWhilePreviewed?.type
        ?? schema.$defs?.npc?.properties?.runWhilePreviewed?.type, 'boolean');
});
