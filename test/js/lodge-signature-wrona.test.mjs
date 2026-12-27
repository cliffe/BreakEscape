// Signature tricks slice 5 (eh_lodge): Wrona's harbour-office pretext. A failed try sends him to warn Gwen.
// (a) the fail global queues one visit, he walks beside Gwen, the bark mapping and the trigger each fire once;
// (b) the one-stage clamp through socialInfluence.applyAction with the trigger's own action;
// (c) the Cold skip; (d) once, and an open_room visit never fires either; (e) ink fixtures and tags; (f) validator.
// The scenario is the rendered eh_lodge template (plain ruby ERB, no database); the needs side runs on
// fixtures/needs-work-world.mjs. No static import is added, so the harness copy lists do not change.
// Run with: bin/test-js test/js/lodge-signature-wrona.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import { workWorld, dana } from './fixtures/needs-work-world.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const sysDir = join(js, 'systems');
const inkDir = join(root, 'scenarios/eh_lodge/ink');
const routesDir = join(root, 'scripts/ink_runtime_check/eh_lodge_routes');

const rendered = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
assert.equal(rendered.status, 0, rendered.stderr);
const J = JSON.parse(rendered.stdout);
const allNpcs = () => Object.values(J.rooms).flatMap((r) => r.npcs || []);
const wrona = allNpcs().find((n) => n.id === 'ded_l_wrona');
const FAIL_EVENT = 'global_variable_changed:lodge_wrona_trick_failed';
const trigger = J.triggers.find((t) => t.id === 't_lodge_wrona_warns_gwen');
const failMapping = wrona.eventMappings.find((m) => m.eventPattern === FAIL_EVENT);
const barkMapping = wrona.eventMappings.find((m) => m.eventPattern === 'npc_visit_done:ded_l_wrona');

// ── harness: npc-manager, social influence and scenario triggers, copied as the neighbouring tests do ──
const quiet = (fn) => {
    const l = console.log, w = console.warn, e = console.error;
    console.log = () => {}; console.warn = () => {}; console.error = () => {};
    try { return fn(); } finally { console.log = l; console.warn = w; console.error = e; }
};
const dir = mkdtempSync(join(tmpdir(), 'lodge-sig-wrona-'));
const copy = (src, name, fix = (s) => s) => writeFileSync(join(dir, name), fix(readFileSync(join(js, src), 'utf8')));
copy('systems/npc-los.js', 'npc-los.mjs');
copy('systems/talk-busy.js', 'talk-busy.mjs');
copy('systems/timed-text-hold.js', 'timed-text-hold.mjs');
copy('minigames/phone-chat/phone-chat-speaker.js', 'phone-chat-speaker.mjs');
copy('systems/npc-manager.js', 'npc-manager.mjs', (s) => s.replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../utils/parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
copy('systems/npc-conversation-state.js', 'npc-conversation-state.mjs');
copy('systems/global-writer.js', 'global-writer.mjs');
copy('systems/social-influence.js', 'social-influence.mjs', (s) => s.replace("'./global-writer.js'", "'./global-writer.mjs'"));
copy('utils/global-condition.js', 'global-condition.mjs',
    (s) => s.replace("'./parse-literal.js'", `'${pathToFileURL(join(js, 'utils/parse-literal.js')).href}'`));
copy('systems/scenario-triggers.js', 'scenario-triggers.mjs',
    (s) => s.replace("'../utils/global-condition.js'", "'./global-condition.mjs'").replace("'./global-writer.js'", "'./global-writer.mjs'"));
globalThis.window = { gameState: { globalVariables: {} }, lockRef: (i) => i?.opens_lock, eventDispatcher: { on() {}, off() {}, emit() {} } };
const { default: NPCManager } = await quiet(() => import(pathToFileURL(join(dir, 'npc-manager.mjs')).href));
const { default: stateSingleton } = await import(pathToFileURL(join(dir, 'npc-conversation-state.mjs')).href);
const StateManager = stateSingleton.constructor;
const { installSocialInfluence } = await import(pathToFileURL(join(dir, 'social-influence.mjs')).href);
const { installScenarioTriggers } = await import(pathToFileURL(join(dir, 'scenario-triggers.mjs')).href);

function makeDispatcher() {
    const listeners = new Map();
    return {
        on(name, cb) { listeners.set(name, [...(listeners.get(name) || []), cb]); },
        off(name, cb) { listeners.set(name, (listeners.get(name) || []).filter((f) => f !== cb)); },
        emit(name, data) { (listeners.get(name) || []).slice().forEach((cb) => cb(data)); }
    };
}

// The real Gwen config and her globals from the rendered scenario; Wrona and Gwen share the bar fixture room.
const steward = J.social.characters.ded_l_steward;
function setup({ influence = 0, cold = false, burned = false, failed = false } = {}) {
    const sc = {
        globalVariables: {}, triggers: [trigger],
        social: { characters: { ded_l_steward: steward } }
    };
    for (const [k, v] of Object.entries(J.globalVariables)) if (/^(ded_l_steward_|lodge_wrona_trick_failed|lodge_gwen_warned_harbour)/.test(k)) sc.globalVariables[k] = v;
    const dispatcher = makeDispatcher();
    const manager = new StateManager();
    const g = { ...sc.globalVariables, ded_l_steward_influence: influence, ded_l_steward_cold: cold, ded_l_steward_burned: burned, lodge_wrona_trick_failed: failed };
    const calls = { end: [], barks: [] };
    globalThis.window = {
        gameScenario: sc, gameState: { globalVariables: g }, eventDispatcher: dispatcher, npcConversationStateManager: manager,
        npcManager: { inkEngineCache: new Map() }, stateSync: { sync() {} }, lockRef: (i) => i?.opens_lock
    };
    manager.setDeclaredGlobals(Object.keys(sc.globalVariables));
    const hooks = { now: () => 1000, wallSeconds: () => 1_700_000_000, toast() {}, endConversation: (i) => calls.end.push(i), setHostile() {} };
    const service = quiet(() => installSocialInfluence({ scenario: sc, dispatcher, hooks }));
    const applyActions = (actions) => actions.forEach((a) => quiet(() => service.applyAction(a, {})));
    installScenarioTriggers({ scenario: sc, dispatcher, applyActions });
    dispatcher.emit('game_loaded', {});
    return { service, g, dispatcher, calls };
}
const warn = (s, extra = {}) => s.dispatcher.emit('npc_visit_done:ded_l_wrona', { npcId: 'ded_l_wrona', kind: 'visit', at: { npcId: 'ded_l_steward' }, ...extra });

// ── (a) the chain: fail global -> one visit -> walk -> done -> bark and trigger once ──
test('(a) the fail global queues one visit to Gwen; he walks beside her; the bark and the trigger each fire once', () => {
    const w = workWorld({ npcs: {
        ded_l_wrona: { pos: { x: 100, y: 100 }, rec: dana({ id: 'ded_l_wrona' }) },
        ded_l_steward: { pos: { x: 400, y: 400 }, room: 'office', rec: { id: 'ded_l_steward' } }
    } });
    w.w.world.cellBeside = (id) => (id === 'ded_l_steward' ? { x: 432, y: 400 } : null);
    w.sys.registerAll();
    const s = setup({ influence: 0 });
    window.npcNeedsSystem = w.sys;
    const m = new NPCManager(s.dispatcher, null);
    m.npcs.set('ded_l_wrona', { id: 'ded_l_wrona', npcType: 'person', currentKnot: 'start', displayName: 'Tomasz Wrona', roomId: 'office' });
    m.barkSystem = { showBark: (o) => { s.calls.barks.push(o); return true; } };
    quiet(() => m._setupEventMappings('ded_l_wrona', [failMapping, barkMapping]));
    // forward the needs system's own events to the dispatcher, as the game does
    let seen = 0;
    const pump = () => { const ev = w.w.calls.emits; while (seen < ev.length) { const e = ev[seen++]; quiet(() => s.dispatcher.emit(e.name, e.data)); } };
    const runUntil = (pred, max = 60000) => { for (let t = 0; t < max && !pred(); t += 250) { w.sys.step(250); pump(); } return pred(); };
    try {
        s.g.lodge_wrona_trick_failed = true;
        quiet(() => s.dispatcher.emit(FAIL_EVENT, { name: 'lodge_wrona_trick_failed', value: true, oldValue: false }));
        const visits = w.sys.states.get('ded_l_wrona').visits;
        assert.equal(visits.length, 1, 'one visit queued');
        assert.equal(visits[0].kind, 'visit');
        assert.deepEqual(visits[0].at, { npcId: 'ded_l_steward' });
        assert.equal(visits[0].useSeconds, 4);
        assert.equal(s.calls.barks.length, 0, 'no bark before he arrives');
        assert.equal(s.service.getInfluence('ded_l_steward'), 0, 'no change before he arrives');
        assert.ok(runUntil(() => w.evs('npc_visit_done:ded_l_wrona').length > 0), 'the visit finishes');
        assert.ok(w.w.calls.moves.some((mv) => mv.id === 'ded_l_wrona' && mv.x === 432 && mv.y === 400), 'he walked beside Gwen');
        assert.equal(w.evs('npc_visit_done:ded_l_wrona')[0].data.kind, 'visit');
        assert.equal(s.calls.barks.length, 1, 'the bark fires once');
        assert.equal(s.calls.barks[0].message, "Gwen, someone's going round saying they're from the harbour office.");
        assert.equal(s.service.getInfluence('ded_l_steward'), -10, 'exactly -10');
        assert.equal(s.g.lodge_gwen_warned_harbour, true);
        assert.equal(s.g.ded_l_steward_burned, false);
        // a second fail event queues nothing (onceOnly)
        quiet(() => s.dispatcher.emit(FAIL_EVENT, { name: 'lodge_wrona_trick_failed', value: true, oldValue: false }));
        assert.equal(w.sys.states.get('ded_l_wrona').visits.length, 0, 'onceOnly: no second walk');
        // a false value never queues one either
        const fresh = setup();
        window.npcNeedsSystem = w.sys;
        const m2 = new NPCManager(fresh.dispatcher, null);
        m2.npcs.set('ded_l_wrona', { id: 'ded_l_wrona', npcType: 'person', currentKnot: 'start', displayName: 'Tomasz Wrona', roomId: 'office' });
        quiet(() => m2._setupEventMappings('ded_l_wrona', [failMapping]));
        const before = w.sys.states.get('ded_l_wrona').visits.length;
        quiet(() => fresh.dispatcher.emit(FAIL_EVENT, { name: 'lodge_wrona_trick_failed', value: false, oldValue: true }));
        assert.equal(w.sys.states.get('ded_l_wrona').visits.length, before, 'value false queues nothing');
    } finally { delete globalThis.window.npcNeedsSystem; }
});

// ── (b) the clamp, through applyAction with the trigger's own action ──
const action = () => JSON.parse(JSON.stringify(trigger.actions[0]));
test('(b) the trigger action is -10, one stage, once', () => {
    const a = action();
    assert.deepEqual({ type: a.type, npc: a.npc, delta: a.delta, oneStage: a.oneStage, once: a.once }, { type: 'influence', npc: 'ded_l_steward', delta: -10, oneStage: true, once: 'lodge_gwen_warned_harbour' });
});
test('(b) clamp: -15 goes to -25; delta -30 from -15 lands at -39, not -45; -35 goes to -45', () => {
    let s = setup({ influence: -15 });
    quiet(() => s.service.setInfluence('ded_l_steward', -15, 'test'));
    quiet(() => s.service.applyAction(action(), {}));
    assert.equal(s.service.getInfluence('ded_l_steward'), -25, 'Friendly to Cool, one boundary');
    s = setup();
    quiet(() => s.service.setInfluence('ded_l_steward', -15, 'test'));
    quiet(() => s.service.applyAction({ ...action(), delta: -30, once: undefined }, {}));
    assert.equal(s.service.getInfluence('ded_l_steward'), -39, 'oneStage holds a drop that would cross two boundaries');
    assert.equal(s.g.ded_l_steward_cold, false, 'Cool, not Cold');
    s = setup();
    quiet(() => s.service.setInfluence('ded_l_steward', -35, 'test'));
    quiet(() => s.service.applyAction(action(), {}));
    assert.equal(s.service.getInfluence('ded_l_steward'), -45, 'Cool to Cold is allowed');
});

// ── (c) the Cold skip ──
test('(c) Cold skip: at -55 with Cold true the trigger applies nothing; a direct applyAction would reach -65', () => {
    let s = setup({ influence: -55, cold: true, failed: true });
    quiet(() => s.service.setInfluence('ded_l_steward', -55, 'test'));
    s.g.ded_l_steward_cold = true;
    warn(s);
    assert.equal(s.service.getInfluence('ded_l_steward'), -55, 'she stays at -55');
    assert.equal(s.g.lodge_gwen_warned_harbour, false, 'the once flag is not spent either');
    s = setup({ failed: true });
    quiet(() => s.service.setInfluence('ded_l_steward', -55, 'test'));
    quiet(() => s.service.applyAction(action(), {}));
    assert.equal(s.service.getInfluence('ded_l_steward'), -65, 'direct: Cold has no further stage limit, which is why the trigger skips');
    // and Burned
    s = setup({ influence: -70, burned: true, cold: true, failed: true });
    quiet(() => s.service.setInfluence('ded_l_steward', -70, 'test'));
    s.g.ded_l_steward_burned = true;
    warn(s);
    assert.equal(s.service.getInfluence('ded_l_steward'), -70);
});

// ── (d) once; an open_room visit never fires either; no failure, no warning ──
test('(d) a second visit-done applies nothing; an open_room visit and a non-failed run never fire the trigger or the bark', () => {
    const s = setup({ failed: true });
    warn(s);
    assert.equal(s.service.getInfluence('ded_l_steward'), -10);
    warn(s);
    assert.equal(s.service.getInfluence('ded_l_steward'), -10, 'second visit-done applies nothing');
    const o = setup({ failed: true });
    warn(o, { kind: 'open_room' });
    assert.equal(o.service.getInfluence('ded_l_steward'), 0, 'open_room does not fire the trigger');
    const n = setup({ failed: false });
    warn(n);
    assert.equal(n.service.getInfluence('ded_l_steward'), 0, 'no failed trick, no warning');
    // the bark condition, as the npc-manager evaluates it
    const m = new NPCManager(makeDispatcher(), null);
    m.npcs.set('ded_l_wrona', { id: 'ded_l_wrona', npcType: 'person', currentKnot: 'start', displayName: 'Tomasz Wrona', roomId: 'office' });
    const cfg = m._buildMappingConfig(barkMapping, 0);
    globalThis.window.gameState = { globalVariables: { lodge_wrona_trick_failed: true } };
    assert.equal(quiet(() => m._mappingWouldFire('ded_l_wrona', barkMapping.eventPattern, cfg, { kind: 'open_room' })).fire, false);
    assert.equal(quiet(() => m._mappingWouldFire('ded_l_wrona', barkMapping.eventPattern, cfg, { kind: 'visit' })).fire, true);
    globalThis.window.gameState = { globalVariables: { lodge_wrona_trick_failed: false } };
    assert.equal(quiet(() => m._mappingWouldFire('ded_l_wrona', barkMapping.eventPattern, cfg, { kind: 'visit' })).fire, false);
});

// ── (e) ink and data shape ──
const ink = (f) => readFileSync(join(inkDir, f), 'utf8');
test('(e) ink: the trick is gated on the board, the hook and its own closers; the ink never writes the intel global', () => {
    const w = ink('ded_l_wrona.ink');
    const line = w.split('\n').find((l) => l.startsWith('+') && l.endsWith('-> wrona_trick'));
    for (const c of ['lodge_harbour_name_seen', 'wrona_job_heard', 'not se_intel_lodge_wrona_w', 'not wrona_trick_done', 'not wrona_trick_won', 'not ded_l_wrona_cold', 'not wrona_went_cold', 'not pq_ded_l_wrona_revealed', 'not pq_ded_l_wrona_beaten', 'not pq_ded_l_wrona_wronged']) assert.ok(line.includes(c), c);
    assert.ok(/=== wrona_talk_job ===\n~ wrona_job_heard = true/.test(w), 'the hook sets an NPC-local flag, so a reload keeps the option');
    assert.ok(!/^\s*~\s*se_intel_lodge_wrona_w\b/m.test(w), 'the grant tag sets se_intel_lodge_wrona_w, never a pre-write');
    assert.ok(/#grant_fact:lodge_wrona_w/.test(w) && /#set_global:lodge_wrona_trick_failed:true/.test(w) && /#set_global:wrona_trick_done:true/.test(w));
    assert.ok(/The harbour office checks my tide log every season\. I would not cross them\./.test(w), 'the hook line');
    assert.ok(/wrona_trick_done or ded_l_wrona_cascade_heard/.test(w), 'a failed trick is not a catch');
    const g = ink('ded_l_steward.ink');
    assert.ok(/lodge_gwen_warned_harbour and not gwen_harbour_noted:[\s\S]*?Tomasz says someone's posing as the harbour office\. I'll be watching the door\./.test(g));
    assert.ok(g.indexOf('- lodge_gwen_warned_harbour and not gwen_harbour_noted:') < g.indexOf('- else:\n    Gwen Pryce: {&Hello again'), 'before the else');
    // M1: it must show whatever her stance, so it sits above the Cold and wary branches (below Burned and the cascade)
    const hi = g.indexOf('- lodge_gwen_warned_harbour and not gwen_harbour_noted:');
    assert.ok(hi < g.indexOf('- ded_l_steward_cold:'), 'above Cold');
    assert.ok(hi < g.indexOf('- ded_l_steward_wary and ded_l_steward_influence < -10:'), 'above wary');
    assert.ok(hi > g.indexOf('- ded_l_steward_cascade_heard and not gwen_cascade_noted:'), 'below the cascade');
    // m1: no trick option can come back in the same chat after its win
    for (const [f, v] of [['ded_l_wrona.ink', 'wrona'], ['ded_l_quayle.ink', 'quayle'], ['ded_l_hargreaves.ink', 'hargreaves']]) {
        const tl = ink(f).split('\n').find((l) => l.startsWith('+') && l.endsWith(`-> ${v}_trick`));
        assert.ok(tl.includes(`not ${v}_trick_won`), `${v} trick option gated on its win`);
    }
});
test('(e) every ink line the slice adds is at most 30 words', () => {
    const w = ink('ded_l_wrona.ink');
    const knots = [...w.matchAll(/^=== (wrona_trick\w*) ===\n([\s\S]*?)(?=^===)/gm)].map((m) => m[2]).join('\n');
    const lines = [...knots.matchAll(/^(?:Tomasz Wrona|Narrator): (.*?)(?: #.*)?$/gm)].map((m) => m[1]).concat(["The harbour office checks my tide log every season. I would not cross them.", "Tomasz says someone's posing as the harbour office. I'll be watching the door."]);
    assert.ok(lines.length >= 5);
    for (const l of lines) assert.ok(l.split(/\s+/).length <= 30, l);
});
test('(e) the route fixtures named in the slice exist', () => {
    for (const f of ['option_gated', 'option_needs_hook', 'success', 'price_prompt', 'failure', 'push_granted', 'cold_closed', 'done_closed']) assert.ok(existsSync(join(routesDir, `wrona_trick_${f}.json`)), f);
    assert.ok(existsSync(join(routesDir, 'steward_harbour_warning_greeting.json')));
    for (const f of ['steward_harbour_warning_wary', 'steward_harbour_warning_cold', 'wrona_trick_option_gone_after_win']) assert.ok(existsSync(join(routesDir, `${f}.json`)), f);
    assert.ok(/goes to find Gwen\. #exit_conversation/.test(ink('ded_l_wrona.ink')), 'M2: the failure ends the chat');
});
test('(e) data: new mappings are last, the bark mapping is bark-only, the route, board, globals and roll are declared', () => {
    const ms = wrona.eventMappings;
    assert.equal(ms.indexOf(barkMapping), ms.indexOf(failMapping) + 1);
    // later slices append after these two; nothing after them may be another trick mapping
    assert.ok(ms.slice(ms.indexOf(barkMapping) + 1).every((m) => !m.eventPattern.includes('trick')));
    assert.deepEqual(failMapping.needs, { visit: { npcId: 'ded_l_steward', useSeconds: 4 } });
    assert.equal(failMapping.condition, 'data.value === true');
    assert.equal(failMapping.onceOnly, true);
    for (const k of ['needs', 'actions', 'targetKnot']) assert.equal(barkMapping[k], undefined, `bark-only: no ${k}`);
    assert.ok(barkMapping.bark && barkMapping.bark.split(/\s+/).length <= 30);
    assert.ok(barkMapping.condition.includes("data.kind === 'visit'") && barkMapping.condition.includes('lodge_wrona_trick_failed === true'));
    assert.equal(barkMapping.onceOnly, true);
    const w = J.social.intelFacts.lodge_wrona_w.deduction.routes;
    const r = w.find((x) => x.via === 'npc');
    assert.ok(r && r.id === 'ded_l_wrona' && /^Talk: /.test(r.place) && r.room, 'the talk route');
    assert.deepEqual(r.closedBy, ['ded_l_wrona_cold', 'wrona_trick_done', 'pq_ded_l_wrona_revealed', 'pq_ded_l_wrona_wronged']);
    assert.ok(w.length >= 2 && w.some((x) => x.via !== 'npc'), 'the tablet route stays');
    for (const k of ['lodge_harbour_name_seen', 'wrona_trick_done', 'wrona_trick_won', 'lodge_wrona_trick_failed', 'lodge_gwen_warned_harbour']) assert.equal(J.globalVariables[k], false, k);
    assert.ok(J.globalVariables.lodge_push_wrona_trick >= 1 && J.globalVariables.lodge_push_wrona_trick <= 100);
    assert.ok(J.social.characters.ded_l_wrona.syncedVars.includes('wrona_trick_done'));
    const board = allNpcs() && Object.values(J.rooms).flatMap((r2) => r2.objects || []).find((o) => o.id === 'lodge_notice_board');
    assert.ok(board.triggerOnInteract.some((a) => a.type === 'set_global' && a.key === 'lodge_harbour_name_seen' && a.value === true));
    assert.ok(board.text.includes('Morwenna Treloar'), 'the name is on the board');
    assert.ok(board.text.split(/\s+/).length <= 30);
    // the name clashes with no cast member
    const names = allNpcs().map((n) => n.displayName).filter(Boolean).join(' ');
    assert.ok(!/Treloar|Morwenna/.test(names), 'the harbourmaster is not anyone in the cast');
    // the existing alarm line stays
    assert.ok(board.text.includes('ALARM SERVICE'));
});

// ── (f) the validator ──
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
test('(f) the needs validator raises nothing for the new needs.visit mapping', { skip }, () => {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_npc_needs.rb'))}
      data = JSON.parse(STDIN.read)
      # As scripts/validate_scenario.rb does before its checks: written cards are items too (they supply needsTag).
      require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      fold_in_writable_cards!(data)
      puts JSON.generate(ValidateNpcNeeds.check(data))`;
    // Not plainRubyEnv(): validate_scenario.rb needs the json-schema gem, which CI finds only through bundle exec.
    const r = rubySync(['-e', script], { input: JSON.stringify(J), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 1 << 28 });
    assert.equal(r.status, 0, r.stderr);
    const issues = JSON.parse(r.stdout.trim().split('\n').pop());
    const mine = issues.filter((i) => /needs\.visit|\bvisit\b/i.test(i) && /ded_l_wrona|ded_l_steward/.test(i));
    assert.deepEqual(issues.filter((i) => /ERROR/.test(i)), [], 'no needs validator errors');
    assert.deepEqual(mine, [], 'no visit message about Wrona or Gwen');
});
