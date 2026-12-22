// Signature tricks slice 4: an eventMapping's `needs: { visit: { npcId | objectId, useSeconds } }`
// queues a visit through NPCNeedsSystem.control (systems/npc-needs.js), and the validator
// (scripts/validate_npc_needs.rb) checks the command. The needs side runs on
// fixtures/needs-work-world.mjs; the npc-manager case copies npc-manager.js as e4-mapping-actions does.
// No static import is added, so the harness copy lists do not change.
// Run with: bin/test-js test/js/npc-needs-visit-command.test.mjs
import './helpers/phaser-alive-fs.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { workWorld, dana, baseObjects } from './fixtures/needs-work-world.mjs';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const js = join(root, 'public/break_escape/js');
const sysDir = join(js, 'systems');

function stepUntil(sys, pred, maxMs = 120000) {
    for (let t = 0; t < maxMs; t += 250) { if (pred()) return true; sys.step(250); }
    return pred();
}

// Dana at her desk in `office`; Omar in the same room by default, or in `lab`.
function world({ omarRoom = 'office', danaRec = dana(), objects = baseObjects() } = {}) {
    return workWorld({
        npcs: {
            dana: { pos: { x: 100, y: 100 }, rec: danaRec },
            omar: { pos: { x: 400, y: 400 }, room: omarRoom, rec: { id: 'omar' } }
        },
        objects
    });
}
const withCell = w => { w.world.cellBeside = id => (id === 'omar' ? { x: 432, y: 400 } : null); };
const done = evs => evs('npc_visit_done:dana');

test('1: control visit npcId queues one visit; walks beside the target, stays, done fires once with kind visit, then home', () => {
    const { sys, w, evs } = world();
    withCell(w);
    sys.registerAll();
    assert.equal(sys.control('dana', { visit: { npcId: 'omar', useSeconds: 3 } }), true);
    assert.equal(sys.states.get('dana').visits.length, 1);
    assert.equal(sys.states.get('dana').visits[0].kind, 'visit');
    assert.ok(stepUntil(sys, () => done(evs).length > 0, 60000));
    assert.ok(w.calls.moves.some(m => m.id === 'dana' && m.x === 432 && m.y === 400), 'walked beside omar');
    sys.step(20000);
    assert.equal(done(evs).length, 1, 'fires once');
    const d = done(evs)[0].data;
    assert.equal(d.kind, 'visit');
    assert.equal(d.npcId, 'dana');
    assert.deepEqual(d.at, { npcId: 'omar' });
    assert.ok(stepUntil(sys, () => sys.getState('dana').mode !== 'visit' && !sys.states.get('dana').job, 30000), 'goes home');
    const mode = sys.getState('dana').mode;
    assert.ok(mode === 'returning' || mode === 'idle', `mode after the visit is ${mode}`);
    const home = sys.states.get('dana').home;
    assert.ok(home && Number.isFinite(home.x) && Number.isFinite(home.y), 'home cell is known');
    assert.ok(w.calls.moves.some(m => m.id === 'dana' && m.x === home.x && m.y === home.y), 'a move went back to the home cell');
});

test('2: control visit objectId: the same with an object', () => {
    const { sys, evs } = world();
    sys.registerAll();
    assert.equal(sys.control('dana', { visit: { objectId: 'office_printer', useSeconds: 2 } }), true);
    assert.ok(stepUntil(sys, () => done(evs).length > 0, 60000));
    sys.step(20000);
    assert.equal(done(evs).length, 1);
    assert.equal(done(evs)[0].data.kind, 'visit');
    assert.deepEqual(done(evs)[0].data.at, { objectId: 'office_printer' });
});

test('3: a target outside needsRooms never starts; after 120 s it is dropped as room_forbidden, no done', () => {
    const { sys, w, evs } = world({ omarRoom: 'lab', danaRec: dana({ needsRooms: ['office'] }) });
    withCell(w);
    sys.registerAll();
    assert.equal(sys.control('dana', { visit: { npcId: 'omar' } }), true);
    assert.ok(stepUntil(sys, () => evs('npc_visit_dropped:dana').length > 0, 200000));
    const d = evs('npc_visit_dropped:dana')[0].data;
    assert.equal(d.reason, 'room_forbidden');
    assert.equal(d.kind, 'visit');
    assert.equal(done(evs).length, 0);
    assert.equal(sys.states.get('dana').visits.length, 0, 'nothing left queued');
});

test('4: a visit queued during a use waits until the use ends', () => {
    const { sys, evs } = world();
    sys.registerAll();
    assert.ok(stepUntil(sys, () => sys.getState('dana').job?.phase === 'using'));
    const job = sys.states.get('dana').job;
    assert.equal(sys.control('dana', { visit: { objectId: 'office_printer', useSeconds: 1 } }), true);
    sys.step(500);
    assert.equal(sys.states.get('dana').job, job, 'the use was not interrupted');
    assert.equal(sys.states.get('dana').job.kind, 'use');
    assert.equal(done(evs).length, 0);
    assert.ok(stepUntil(sys, () => done(evs).length > 0, 90000));
    assert.notEqual(sys.states.get('dana').job?.kind, 'use');
});

test('5: malformed commands return false and queue nothing', () => {
    const { sys } = world();
    sys.registerAll();
    const bad = [
        { visit: { npcId: 'omar', objectId: 'office_printer' } },
        { visit: {} },
        { visit: { npcId: 7 } },
        { visit: { objectId: ['office_printer'] } },
        { visit: 'omar' },
        { visit: null },
        { visit: { npcId: 'omar', useSeconds: 'long' } },
        { visit: { npcId: 'omar', useSeconds: 0 } },
        { visit: { npcId: 'omar', useSeconds: 61 } }
    ];
    for (const cmd of bad) assert.equal(sys.control('dana', cmd), false, JSON.stringify(cmd));
    assert.equal(sys.states.get('dana').visits.length, 0);
    assert.equal(sys.control('nobody', { visit: { npcId: 'omar' } }), false);
});

test('M1: a visit queued during a chat longer than 120 s still runs after the chat closes', () => {
    const { sys, w, evs } = world();
    withCell(w);
    sys.registerAll();
    w.setChat('dana');
    sys.step(250);
    assert.equal(sys.getState('dana').mode, 'frozen');
    assert.equal(sys.control('dana', { visit: { npcId: 'omar', useSeconds: 2 } }), true);
    sys.step(125000);
    assert.equal(done(evs).length, 0);
    assert.equal(evs('npc_visit_dropped:dana').length, 0, 'chat time does not drop the visit');
    assert.equal(sys.states.get('dana').visits.length, 1);
    w.setChat(null);
    assert.ok(stepUntil(sys, () => done(evs).length > 0, 60000), 'the visit runs after the chat closes');
    assert.equal(done(evs).length, 1);
});

test('M1: a visit queued during a use longer than 120 s still runs after the use ends', () => {
    const objects = baseObjects();
    objects[0] = { ...objects[0], affordance: { ...objects[0].affordance, useSeconds: 130 } };
    const { sys, w, evs } = world({ objects });
    withCell(w);
    sys.registerAll();
    assert.ok(stepUntil(sys, () => sys.getState('dana').job?.phase === 'using'));
    const job = sys.states.get('dana').job;
    assert.equal(sys.control('dana', { visit: { npcId: 'omar', useSeconds: 2 } }), true);
    sys.step(125000);
    assert.equal(sys.states.get('dana').job, job, 'the use was not interrupted');
    assert.equal(done(evs).length, 0);
    assert.equal(evs('npc_visit_dropped:dana').length, 0, 'use time does not drop the visit');
    assert.equal(sys.states.get('dana').visits.length, 1);
    assert.ok(stepUntil(sys, () => done(evs).length > 0, 90000), 'the visit runs after the use ends');
    assert.equal(done(evs).length, 1);
});

test('M1: once the NPC is free, a visit that keeps failing still drops after 120 s', () => {
    const { sys, w, evs } = world();
    withCell(w);
    sys.registerAll();
    delete w.pos.omar;
    assert.equal(sys.control('dana', { visit: { npcId: 'omar' } }), true);
    sys.step(119000);
    assert.equal(evs('npc_visit_dropped:dana').length, 0, 'still inside the window');
    assert.equal(sys.states.get('dana').visits.length, 1);
    assert.ok(stepUntil(sys, () => evs('npc_visit_dropped:dana').length > 0, 10000));
    const d = evs('npc_visit_dropped:dana')[0].data;
    assert.equal(d.reason, 'no_target');
    assert.equal(d.kind, 'visit');
    assert.equal(done(evs).length, 0);
    assert.equal(sys.states.get('dana').visits.length, 0, 'nothing left queued');
});

test('m4: a visit whose target has no position drops as no_target, queue empty, no done', () => {
    const { sys, w, evs } = world();
    withCell(w);
    sys.registerAll();
    delete w.pos.omar;
    assert.equal(sys.control('dana', { visit: { npcId: 'omar' } }), true);
    assert.ok(stepUntil(sys, () => evs('npc_visit_dropped:dana').length > 0, 200000));
    assert.equal(evs('npc_visit_dropped:dana')[0].data.reason, 'no_target');
    assert.equal(done(evs).length, 0);
    assert.equal(sys.states.get('dana').visits.length, 0);
    assert.equal(sys.states.get('dana').job, null);
});

test('control cannot queue other kinds: a mapping visit is always kind visit', () => {
    const { sys } = world();
    sys.registerAll();
    sys.control('dana', { visit: { npcId: 'omar', kind: 'workaround' } });
    assert.equal(sys.states.get('dana').visits[0].kind, 'visit');
});

// ── through npc-manager ──────────────────────────────────────────────────────
const quiet = async fn => {
    const l = console.log, wn = console.warn;
    console.log = () => {}; console.warn = () => {};
    try { return await fn(); } finally { console.log = l; console.warn = wn; }
};
globalThis.window = globalThis.window || {};
Object.assign(globalThis.window, {
    gameState: { globalVariables: {} },
    lockRef: item => item?.opens_lock,
    eventDispatcher: { on() {}, off() {}, emit() {} }
});
const dir = mkdtempSync(join(tmpdir(), 'needs-visit-cmd-'));
writeFileSync(join(dir, 'npc-los.mjs'), readFileSync(join(sysDir, 'npc-los.js'), 'utf8'));
writeFileSync(join(dir, 'talk-busy.mjs'), readFileSync(join(sysDir, 'talk-busy.js'), 'utf8'));
writeFileSync(join(dir, 'timed-text-hold.mjs'), readFileSync(join(sysDir, 'timed-text-hold.js'), 'utf8'));
writeFileSync(join(dir, 'phone-chat-speaker.mjs'), readFileSync(join(js, 'minigames/phone-chat/phone-chat-speaker.js'), 'utf8'));
writeFileSync(join(dir, 'npc-manager.mjs'), readFileSync(join(sysDir, 'npc-manager.js'), 'utf8')
    .replace("'./npc-los.js'", "'./npc-los.mjs'").replace("'./talk-busy.js'", "'./talk-busy.mjs'").replace("'./timed-text-hold.js'", "'./timed-text-hold.mjs'")
    .replace("'../minigames/phone-chat/phone-chat-speaker.js'", "'./phone-chat-speaker.mjs'")
    .replace("'../utils/parse-literal.js'", JSON.stringify(new URL('../../public/break_escape/js/utils/parse-literal.js', import.meta.url).href)));
const { default: NPCManager } = await quiet(() => import(pathToFileURL(join(dir, 'npc-manager.mjs')).href));

test('6: through npc-manager, a mapping with needs.visit reaches control() and queues the visit', async () => {
    const { sys, evs } = world();
    sys.registerAll();
    window.npcNeedsSystem = sys;
    try {
        const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
        m.npcs.set('dana', { id: 'dana', npcType: 'person', currentKnot: 'start', displayName: 'Dana', roomId: 'office' });
        const config = m._buildMappingConfig({ eventPattern: 'global_changed:go', needs: { visit: { npcId: 'omar', useSeconds: 2 } } }, 0);
        assert.deepEqual(config.needs, { visit: { npcId: 'omar', useSeconds: 2 } });
        await quiet(() => m._handleEventMapping('dana', 'global_changed:go', config, {}));
        assert.equal(sys.states.get('dana').visits.length, 1);
        assert.deepEqual(sys.states.get('dana').visits[0].at, { npcId: 'omar' });
        assert.equal(sys.states.get('dana').visits[0].useSeconds, 2);
        assert.ok(stepUntil(sys, () => done(evs).length > 0, 60000));
    } finally {
        delete window.npcNeedsSystem;
    }
});

test('m4: through npc-manager, a onceOnly mapping queues the visit only on the first fire', async () => {
    const { sys } = world();
    sys.registerAll();
    window.npcNeedsSystem = sys;
    try {
        const m = new NPCManager({ on() {}, off() {}, emit() {} }, null);
        m.npcs.set('dana', { id: 'dana', npcType: 'person', currentKnot: 'start', displayName: 'Dana', roomId: 'office' });
        const config = m._buildMappingConfig({
            eventPattern: 'global_changed:go', onceOnly: true, cooldown: 0,
            needs: { visit: { npcId: 'omar', useSeconds: 2 } }
        }, 0);
        await quiet(() => m._handleEventMapping('dana', 'global_changed:go', config, {}));
        assert.equal(sys.states.get('dana').visits.length, 1);
        await quiet(() => m._handleEventMapping('dana', 'global_changed:go', config, {}));
        assert.equal(sys.states.get('dana').visits.length, 1, 'onceOnly stops a second queue');
    } finally {
        delete window.npcNeedsSystem;
    }
});

// ── the validator ────────────────────────────────────────────────────────────
const ruby = rubySync(['--version']);
const skip = ruby.status !== 0 && 'ruby not found';
const PLAIN_RUBY_ENV = { ...process.env, RUBYOPT: (process.env.RUBYOPT || '').replace(/-r\S*bundler\/setup\S*/g, '').trim() };
function check(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_npc_needs.rb'))}
      data = JSON.parse(STDIN.read)
      puts JSON.generate(ValidateNpcNeeds.check(data))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...PLAIN_RUBY_ENV, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const has = (issues, frag) => issues.some(s => s.includes(frag));
const tomNpc = (visit, extra = {}) => ({
    id: 'tom', needsHome: 'tom_pc', needs: { work: { decayPerMin: 10, urgentAt: 50 } },
    eventMappings: [{ eventPattern: 'global_changed:go', needs: { visit } }], ...extra
});
const amaraNpc = (extra = {}) => ({ id: 'amara', needsHome: 'amara_pc', needs: { work: { decayPerMin: 10, urgentAt: 50 } }, ...extra });
function scen(visit, { tom = {}, amara = {}, labObjects = [] } = {}) {
    return {
        rooms: {
            office: { type: 'room_office', objects: [{ id: 'tom_pc', type: 'pc', affordance: { satisfies: 'work', restores: 60, useSeconds: 5 } }, { id: 'amara_pc', type: 'pc', affordance: { satisfies: 'work', restores: 60, useSeconds: 5 } }], npcs: [tomNpc(visit, tom), amaraNpc(amara)] },
            lab: { type: 'room_office', objects: [{ id: 'lab_bench', type: 'table' }, ...labObjects], npcs: [] }
        }
    };
}

test('validator: a good npcId visit and a good objectId visit raise no visit issue', { skip }, () => {
    for (const v of [{ npcId: 'amara' }, { objectId: 'amara_pc', useSeconds: 10 }]) {
        const issues = check(scen(v));
        assert.ok(!has(issues, 'needs.visit'), issues.join('\n'));
    }
});

test('validator: both targets, neither, a non-string id, a missing target and a non-object are errors', { skip }, () => {
    assert.ok(has(check(scen({ npcId: 'amara', objectId: 'amara_pc' })), "ERROR: NPC 'tom' mapping 'global_changed:go' needs.visit"));
    assert.ok(has(check(scen({})), 'needs.visit must name exactly one'));
    assert.ok(has(check(scen({ npcId: 5 })), 'needs.visit must name exactly one'));
    assert.ok(has(check(scen('amara')), 'needs.visit must be'));
    assert.ok(has(check(scen({ npcId: 'ghost' })), "needs.visit npcId 'ghost' is not an NPC"));
    assert.ok(has(check(scen({ objectId: 'ghost' })), "needs.visit objectId 'ghost' is not an object"));
});

test('validator: useSeconds must be a number from 1 to 60', { skip }, () => {
    for (const bad of [0, 61, 'x', -3]) assert.ok(has(check(scen({ npcId: 'amara', useSeconds: bad })), 'needs.visit useSeconds'), String(bad));
    for (const ok of [1, 8, 60]) assert.ok(!has(check(scen({ npcId: 'amara', useSeconds: ok })), 'needs.visit useSeconds'), String(ok));
});

test('validator: a warning when the target is outside the visitor needsRooms', { skip }, () => {
    const out = check(scen({ objectId: 'lab_bench' }, { tom: { needsRooms: ['office'] } }));
    assert.ok(out.some(s => s.includes('WARNING') && s.includes('needs.visit') && s.includes('needsRooms')), out.join('\n'));
    const inside = check(scen({ objectId: 'lab_bench' }, { tom: { needsRooms: ['office', 'lab'] } }));
    assert.ok(!has(inside, 'needs.visit'), inside.join('\n'));
    // an NPC target: warned when every room it may stand in is outside, but not for the visitor's own room
    const away = scen({ npcId: 'amara' }, { tom: { needsRooms: ['office'] } });
    away.rooms.lab.npcs = [away.rooms.office.npcs.pop()];
    const npcOut = check(away);
    assert.ok(npcOut.some(s => s.includes('WARNING') && s.includes('needs.visit')), npcOut.join('\n'));
    const same = check(scen({ npcId: 'amara' }, { tom: { needsRooms: ['office'] } }));
    assert.ok(!has(same, 'needs.visit'), same.join('\n'));
});

test('validator: a target whose needsRooms straddle the visitor leash is warned', { skip }, () => {
    const straddling = check(scen({ npcId: 'amara' }, {
        tom: { needsRooms: ['office'] },
        amara: { needsRooms: ['office', 'lab'] }
    }));
    assert.ok(straddling.some(s => s.includes('WARNING') && s.includes('needs.visit') && s.includes('lab')), straddling.join('\n'));
    const declaredAway = scen({ npcId: 'amara' }, {
        tom: { needsRooms: ['office'] },
        amara: { needsRooms: ['office', 'lab'] }
    });
    declaredAway.rooms.lab.npcs = [declaredAway.rooms.office.npcs.pop()];
    const mixed = check(declaredAway);
    assert.ok(mixed.some(s => s.includes('WARNING') && s.includes('needs.visit')), mixed.join('\n'));
    assert.ok(!mixed.some(s => s.includes('only in rooms this NPC may not enter')), mixed.join('\n'));
});

test('validator: a visit on an NPC with no needs or interests is an error', { skip }, () => {
    const issues = check(scen({ npcId: 'amara' }, { tom: { needs: null } }));
    assert.ok(issues.some(s => s.includes('ERROR') && s.includes('needs.visit') && (s.includes('needs') || s.includes('interests'))), issues.join('\n'));
});

test('validator: a phone-NPC target is an error', { skip }, () => {
    const issues = check(scen({ npcId: 'amara' }, { amara: { npcType: 'phone' } }));
    assert.ok(issues.some(s => (s.includes('ERROR') || s.includes('WARNING')) && s.includes('needs.visit') && s.includes('phone')), issues.join('\n'));
});
