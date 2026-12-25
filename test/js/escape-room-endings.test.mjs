// Escape rooms end like a campaign mission (ENDING_PATTERN.md): the last task stays locked until the
// prize task unlocks it, a silent contact completes it when the player walks into a room next to the
// prize room carrying the prize, and that task sets the global whose change starts the credits.
// Ids are worked out from the structure, so adding a room is one line in ROOMS. List a room only once its
// ending is on main; each room's branch adds its own line.
// One room whose ending is already on main is left out for now; its line comes back later.
// A room that ends on opening a locked container instead goes in ENDS_ON_UNLOCK as well: its last
// task is an unlock_object task that starts the credits itself, with nothing to carry out.
// A room that ends on a choice made in conversation goes in ENDS_ON_TALK as well: its last task is
// completed by the ink of a person standing in a room, and starts the credits the same way.
// Failure messages name ids only, never scenario text.
// Run with: node test/js/escape-room-endings.test.mjs
// One room only: ENDINGS_ROOM=<name> node test/js/escape-room-endings.test.mjs

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const ROOMS = [
    'biometric_breach',
].filter(n => !process.env.ENDINGS_ROOM || n === process.env.ENDINGS_ROOM);
assert.ok(ROOMS.length, 'ENDINGS_ROOM names no room in the list');

const ENDS_ON_UNLOCK = new Set([]);
const ENDS_ON_TALK = new Set([]);
const endingKind = (name) => ({ endsOnUnlock: ENDS_ON_UNLOCK.has(name), endsOnTalk: ENDS_ON_TALK.has(name) });

// Render with the validator's renderer, as other JS tests do (no Rails, no database).
function load(name) {
    const out = execFileSync('ruby', ['-e', 'require "./scripts/validate_scenario.rb"; puts render_erb_to_json(ARGV[0]).to_json',
        `scenarios/${name}/scenario.json.erb`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return JSON.parse(out.split('\n').filter(l => l.startsWith('{')).pop());
}

const neighbours = (room) => Object.values(room.connections || {}).flat().filter(r => typeof r === 'string');

function roomHolding(scenario, itemId) {
    const holds = (o) => Array.isArray(o) ? o.some(holds)
        : (o && typeof o === 'object') && (o.id === itemId || o.name === itemId || Object.values(o).some(holds));
    return Object.keys(scenario.rooms || {}).find(r => holds(scenario.rooms[r].objects || []));
}

function objectWithId(scenario, id) {
    const find = (o) => {
        if (!o || typeof o !== 'object') return null;
        if (!Array.isArray(o) && o.id === id) return o;
        for (const v of Object.values(o)) { const hit = find(v); if (hit) return hit; }
        return null;
    };
    for (const [room, r] of Object.entries(scenario.rooms || {})) {
        const object = find(r.objects || []);
        if (object) return { room, object };
    }
    return null;
}

// The ending is the locked task whose global starts the credits (a room may lock earlier tasks too).
function endingTask(scenario, tasks) {
    const starts = ((scenario.music && scenario.music.events) || []).filter(e => Array.isArray(e.credits) && e.credits.length)
        .map(e => String(e.trigger || '').replace(/^global_variable_changed:/, ''));
    return tasks.find(t => t.status === 'locked' && Object.keys((t.onComplete && t.onComplete.setGlobal) || {}).some(k => starts.includes(k)));
}

// Returns a list of failures, each naming ids only.
export function checkEnding(scenario, { endsOnUnlock = false, endsOnTalk = false, readInk = readInkFile } = {}) {
    const fails = [];
    const aim = (scenario.objectives || []).find(a => a.missionConclusion);
    if (!aim) return ['no aim with missionConclusion'];
    const tasks = aim.tasks || [];
    const last = endingTask(scenario, tasks);
    const prize = last && tasks.find(p => p.onComplete && p.onComplete.unlockTask === last.taskId);
    if (!prize) return [`${aim.aimId}: no locked last task that starts the credits and that another task unlocks`];
    if (!endsOnUnlock && !endsOnTalk && (prize.type !== 'collect_items' || !(prize.targetItemIds || []).length)) fails.push(`${prize.taskId}: not a collect_items task with targetItemIds`);
    const takenVars = Object.keys((prize.onComplete && prize.onComplete.setGlobal) || {}).filter(k => prize.onComplete.setGlobal[k] === true);
    if (takenVars.length !== 1) fails.push(`${prize.taskId}: should set exactly one global true`);
    const recVars = Object.keys((last.onComplete && last.onComplete.setGlobal) || {}).filter(k => last.onComplete.setGlobal[k] === true);
    if (recVars.length !== 1) fails.push(`${last.taskId}: should set exactly one global true`);
    if (fails.length) return fails;
    const [taken] = takenVars, [recovered] = recVars;
    const globals = scenario.globalVariables || {};
    if (globals[taken] !== false) fails.push(`${taken}: not declared false`);
    if (globals[recovered] !== false) fails.push(`${recovered}: not declared false`);

    // Credits start on the last task's global.
    const events = (scenario.music && scenario.music.events) || [];
    const creditsEvent = events.find(e => e.trigger === `global_variable_changed:${recovered}` && Array.isArray(e.credits) && e.credits.length);
    if (!creditsEvent) fails.push(`${recovered}: no music event with credits on its change`);
    else if (creditsEvent.condition !== 'value === true') fails.push(`${recovered}: credits event condition is not value === true`);

    if (endsOnUnlock) return fails.concat(unlockEndingFails(scenario, last), flagFails(scenario, events));
    if (endsOnTalk) return fails.concat(talkEndingFails(scenario, last, readInk), flagFails(scenario, events));

    // The silent contact completes the last task next to the prize room, only while carrying it.
    const prizeRoom = roomHolding(scenario, prize.targetItemIds[0]);
    if (!prizeRoom) return fails.concat(`${prize.targetItemIds[0]}: not found in any room`);
    if (prizeRoom === scenario.startRoom) fails.push(`${prizeRoom}: prize is in the start room`);
    const next = neighbours(scenario.rooms[prizeRoom]);
    const mappings = [];
    for (const room of Object.values(scenario.rooms)) {
        for (const npc of room.npcs || []) {
            for (const m of npc.eventMappings || []) if (m.completeTask === last.taskId) mappings.push({ npc, m });
        }
    }
    if (!mappings.length) fails.push(`${last.taskId}: nothing completes it`);
    for (const { npc, m } of mappings) {
        const r = String(m.eventPattern || '').replace(/^room_entered:/, '');
        if (!String(m.eventPattern || '').startsWith('room_entered:') || !next.includes(r)) fails.push(`${npc.id}: completes ${last.taskId} outside a room next to ${prizeRoom}`);
        const cond = String(m.condition || '');
        if (!cond.includes(`globalVars.${taken} === true`) || !cond.includes(`!globalVars.${recovered}`)) fails.push(`${npc.id}: mapping for ${last.taskId} is not gated on ${taken} and not ${recovered}`);
        if (npc.displayName) fails.push(`${npc.id}: silent contact has a display name`);
    }
    for (const r of next) {
        if (!mappings.some(({ m }) => m.eventPattern === `room_entered:${r}`)) fails.push(`${r}: next to ${prizeRoom} but has no mapping for ${last.taskId}`);
    }

    return fails.concat(flagFails(scenario, events));
}

// The last task ticks on opening a locked container away from the start room, and nothing else ticks it.
function unlockEndingFails(scenario, last) {
    const fails = [];
    if (last.type !== 'unlock_object') return [`${last.taskId}: not an unlock_object task`];
    const target = objectWithId(scenario, last.targetObject);
    if (!target) return [`${last.taskId}: its container is not in any room`];
    if (target.object.locked !== true || !target.object.lockType) fails.push(`${last.targetObject}: not locked`);
    if (target.room === scenario.startRoom) fails.push(`${target.room}: last container is in the start room`);
    for (const room of Object.values(scenario.rooms)) {
        for (const npc of room.npcs || []) {
            if ((npc.eventMappings || []).some(m => m.completeTask === last.taskId)) fails.push(`${npc.id}: completes ${last.taskId} without the container being opened`);
        }
    }
    return fails;
}

function readInkFile(storyPath) {
    const file = join(root, storyPath);
    return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

// The last task ticks on a tag in the ink of a person in a room, and no event ticks it for the player.
function talkEndingFails(scenario, last, readInk) {
    const fails = [];
    if (!['custom', 'manual'].includes(last.type)) fails.push(`${last.taskId}: not a custom or manual task`);
    const tag = new RegExp(`complete_task:\\s*${last.taskId}(?![\\w-])`);
    let talkers = 0;
    for (const room of Object.values(scenario.rooms)) {
        for (const npc of room.npcs || []) {
            if ((npc.eventMappings || []).some(m => m.completeTask === last.taskId)) fails.push(`${npc.id}: completes ${last.taskId} without the last talk`);
            if (npc.npcType === 'person' && npc.storyPath && tag.test(readInk(npc.storyPath))) talkers++;
        }
    }
    if (!talkers) fails.push(`${last.taskId}: no person's ink completes it`);
    return fails;
}

// No sample flag in what the player is told to do or in the credits.
function flagFails(scenario, events) {
    const fails = [];
    for (const a of scenario.objectives || []) {
        if (String(a.title || '').includes('flag{')) fails.push(`${a.aimId}: title holds flag{`);
        for (const t of a.tasks || []) if (String(t.title || '').includes('flag{')) fails.push(`${t.taskId}: title holds flag{`);
    }
    for (const e of events) {
        if (JSON.stringify(e.credits || []).includes('flag{')) fails.push(`${e.trigger}: credits hold flag{`);
    }
    return fails;
}

const loaded = Object.fromEntries(ROOMS.map(n => [n, load(n)]));

for (const name of ROOMS) {
    test(`${name}: ending follows the escape-room pattern`, () => {
        const fails = checkEnding(loaded[name], endingKind(name));
        assert.ok(fails.length === 0, `${name}: ${fails.join('; ')}`);
    });
}

test('the check fails when the ending is missing or broken (altered copies in memory)', () => {
    for (const [name, base] of Object.entries(loaded)) {
    const kind = endingKind(name);
    const clone = () => JSON.parse(JSON.stringify(base));
    const aimOf = (s) => s.objectives.find(a => a.missionConclusion);
    const lastOf = (s) => endingTask(s, aimOf(s).tasks);
    const npcMaps = (s) => Object.values(s.rooms).flatMap(r => (r.npcs || []).flatMap(n => n.eventMappings || []));

    const cases = {
        'no objectives': (s) => { delete s.objectives; },
        'last task not locked': (s) => { lastOf(s).status = 'active'; },
        'no credits': (s) => { delete s.music; },
        'flag in a task title': (s) => { aimOf(s).tasks[0].title += ' flag{x}'; },
    };
    if (kind.endsOnTalk) Object.assign(cases, {
        'last task of another type': (s) => { lastOf(s).type = 'enter_room'; },
        'no person completes it': (s) => { for (const r of Object.values(s.rooms)) delete r.npcs; },
        'completed by an event': (s) => {
            Object.values(s.rooms)[0].npcs = [...(Object.values(s.rooms)[0].npcs || []), { id: 'x', eventMappings: [{ completeTask: lastOf(s).taskId }] }];
        },
    });
    else if (kind.endsOnUnlock) Object.assign(cases, {
        'last task of another type': (s) => { lastOf(s).type = 'enter_room'; },
        'container missing': (s) => { lastOf(s).targetObject = 'no_such_object'; },
        'container open': (s) => { objectWithId(s, lastOf(s).targetObject).object.locked = false; },
        'container in the start room': (s) => { s.startRoom = objectWithId(s, lastOf(s).targetObject).room; },
        'completed by a contact': (s) => {
            Object.values(s.rooms)[0].npcs = [{ id: 'x', eventMappings: [{ completeTask: lastOf(s).taskId }] }];
        },
    });
    else Object.assign(cases, {
        'no completer': (s) => { for (const r of Object.values(s.rooms)) delete r.npcs; },
        'ungated completer': (s) => { for (const m of npcMaps(s)) m.condition = 'true'; },
        'completer in the prize room': (s) => {
            const id = aimOf(s).tasks.find(t => t.onComplete && t.onComplete.unlockTask === lastOf(s).taskId).targetItemIds[0];
            for (const m of npcMaps(s)) m.eventPattern = `room_entered:${roomHolding(s, id)}`;
        },
    });
    for (const [label, alter] of Object.entries(cases)) {
        const s = clone();
        alter(s);
        assert.ok(checkEnding(s, kind).length > 0, `altered copy passed: ${label}`);
    }
    assert.equal(checkEnding(base, kind).length, 0, 'the real file still passes after cloning');
    }
});

// Pinfold Locks ends by phone, not by walking out with a prize. The last task itself starts the credits:
// when the phone chat set the global, the job was scored about a second before that task ticked.
test('lockpick_gauntlet: finishing the last task is what starts the credits', () => {
    const scenario = load('lockpick_gauntlet');
    const aim = (scenario.objectives || []).find(a => a.missionConclusion);
    assert.ok(aim, 'no aim with missionConclusion');
    const setters = (scenario.objectives || []).flatMap(a => a.tasks || [])
        .filter(t => t.onComplete && t.onComplete.setGlobal && t.onComplete.setGlobal.job_done === true).map(t => t.taskId);
    assert.deepEqual(setters, ['report_in']);
    assert.ok((aim.tasks || []).some(t => t.taskId === 'report_in' && !t.optional), 'report_in: not a required task of the concluding aim');
    assert.equal((scenario.globalVariables || {}).job_done, false, 'job_done: not declared false');
    const credits = ((scenario.music && scenario.music.events) || []).filter(e => Array.isArray(e.credits) && e.credits.length);
    assert.ok(credits.length > 0, 'no music event with credits');
    assert.ok(credits.every(e => e.trigger === 'global_variable_changed:job_done'), 'credits start on something other than job_done');
    for (const f of ['hardwire', 'hardwire_phone', 'hardwire_hints', 'grace']) {
        const ink = readFileSync(join(root, `scenarios/lockpick_gauntlet/ink/${f}.json`), 'utf8');
        assert.ok(!ink.includes('set_global:job_done'), `${f}: a chat sets job_done ahead of the last task`);
    }
});

// A made-up room, so the talk ending is checked even while no listed room uses it.
test('talk ending: a small made-up room passes, and broken copies fail', () => {
    const base = {
        startRoom: 'hall',
        globalVariables: { choice_made: false, talk_done: false },
        objectives: [{ aimId: 'a', title: 'Aim', missionConclusion: true, tasks: [
            { taskId: 'choose', title: 'Choose', type: 'custom', status: 'active', onComplete: { unlockTask: 'last_talk', setGlobal: { choice_made: true } } },
            { taskId: 'last_talk', title: 'Talk', type: 'custom', status: 'locked', onComplete: { setGlobal: { talk_done: true } } },
        ] }],
        music: { events: [{ trigger: 'global_variable_changed:talk_done', condition: 'value === true', credits: ['x'] }] },
        rooms: { hall: { npcs: [{ id: 'host', npcType: 'person', storyPath: 'host.json' }] } },
    };
    const readInk = () => '"#","^complete_task:last_talk","/#"';
    const run = (alter = () => {}, ink = readInk) => {
        const s = JSON.parse(JSON.stringify(base));
        alter(s);
        return checkEnding(s, { endsOnTalk: true, readInk: ink });
    };
    assert.deepEqual(run(), []);
    const broken = {
        'tag missing': [() => {}, () => ''],
        'tag for a longer id': [() => {}, () => '^complete_task:last_talk_two'],
        'only a phone contact': [(s) => { s.rooms.hall.npcs[0].npcType = 'phone'; }],
        'completed by an event': [(s) => { s.rooms.hall.npcs[0].eventMappings = [{ completeTask: 'last_talk' }]; }],
        'last task already active': [(s) => { s.objectives[0].tasks[1].status = 'active'; }],
        'credits unconditioned': [(s) => { delete s.music.events[0].condition; }],
        'global undeclared': [(s) => { delete s.globalVariables.talk_done; }],
    };
    for (const [label, args] of Object.entries(broken)) assert.ok(run(...args).length > 0, `broken copy passed: ${label}`);
});
