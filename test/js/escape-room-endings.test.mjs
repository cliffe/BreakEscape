// Escape rooms end like a campaign mission (ENDING_PATTERN.md): the last task stays locked until the
// prize task unlocks it, a silent contact completes it when the player walks into a room next to the
// prize room carrying the prize, and that task sets the global whose change starts the credits.
// Ids are worked out from the structure, so adding a room is one line in ROOMS. List a room only once its
// ending is on main; each room's branch adds its own line.
// One room whose ending is already on main is left out for now; its line comes back later.
// Failure messages name ids only, never scenario text.
// Run with: node test/js/escape-room-endings.test.mjs

import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const ROOMS = [
    'biometric_breach',
];

// Rooms whose ending shows an outcome before the credits: the doorway mapping sets an "out" global
// instead of completing the last task, and a phone chat opens on that global. The outcome knot sets a
// "read" global, and a timer on that completes the last task once the player is idle with no window
// open (so the credits never come before the outcome or across the chat). A reload with "out" set and
// "read" not opens the chat again on game_loaded, and a nudge timer on "out" reopens it once if the
// player closed it on the first text. Every other room must use the direct completer.
const STAGED = new Set(['biometric_breach']);

// The ink source beside a compiled story path.
const inkSource = (storyPath) => readFileSync(join(root, String(storyPath).replace(/\.json$/, '.ink')), 'utf8');

// The text of one knot (from its === line to the next knot), or '' when it is missing.
function knotText(ink, knot) {
    const lines = ink.split('\n');
    const start = lines.findIndex(l => new RegExp(`^===\\s*${knot}\\s*===`).test(l.trim()));
    if (start < 0) return '';
    const rest = lines.slice(start + 1);
    const end = rest.findIndex(l => /^===/.test(l.trim()));
    return [lines[start], ...(end < 0 ? rest : rest.slice(0, end))].join('\n');
}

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

// The ending is the locked task whose global starts the credits (a room may lock earlier tasks too).
function endingTask(scenario, tasks) {
    const starts = ((scenario.music && scenario.music.events) || []).filter(e => Array.isArray(e.credits) && e.credits.length)
        .map(e => String(e.trigger || '').replace(/^global_variable_changed:/, ''));
    return tasks.find(t => t.status === 'locked' && Object.keys((t.onComplete && t.onComplete.setGlobal) || {}).some(k => starts.includes(k)));
}

// Returns a list of failures, each naming ids only.
export function checkEnding(scenario, staged = false, readInk = inkSource) {
    const fails = [];
    const aim = (scenario.objectives || []).find(a => a.missionConclusion);
    if (!aim) return ['no aim with missionConclusion'];
    const tasks = aim.tasks || [];
    const last = endingTask(scenario, tasks);
    const prize = last && tasks.find(p => p.onComplete && p.onComplete.unlockTask === last.taskId);
    if (!prize) return [`${aim.aimId}: no locked last task that starts the credits and that another task unlocks`];
    if (prize.type !== 'collect_items' || !(prize.targetItemIds || []).length) fails.push(`${prize.taskId}: not a collect_items task with targetItemIds`);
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

    // The silent contact completes the last task next to the prize room, only while carrying it.
    const prizeRoom = roomHolding(scenario, prize.targetItemIds[0]);
    if (!prizeRoom) return fails.concat(`${prize.targetItemIds[0]}: not found in any room`);
    if (prizeRoom === scenario.startRoom) fails.push(`${prizeRoom}: prize is in the start room`);
    const next = neighbours(scenario.rooms[prizeRoom]);
    const allMaps = [];
    for (const room of Object.values(scenario.rooms)) {
        for (const npc of room.npcs || []) for (const m of npc.eventMappings || []) allMaps.push({ npc, m });
    }
    const direct = allMaps.filter(({ m }) => m.completeTask === last.taskId);

    // Staged rooms: the timer that completes the last task, the "read" global that starts it, the
    // once-only outcome chat on the "out" global, its reload and nudge reopeners, and the knot setting "read".
    let out = null;
    if (staged) {
        if (direct.length) fails.push(`${last.taskId}: completed straight from a mapping in a staged room`);
        const timers = (scenario.timers || []).filter(t => (t.actions || []).some(a => a.type === 'complete_task' && a.taskId === last.taskId));
        if (timers.length !== 1) return fails.concat(`${last.taskId}: needs exactly one timer that completes it`);
        const [t] = timers;
        const read = t.startOnGlobal;
        if (!read) return fails.concat(`${t.id}: no startOnGlobal`);
        if (globals[read] !== false) fails.push(`${read}: not declared false`);
        if (t.waitUntilIdle !== true) fails.push(`${t.id}: not waitUntilIdle`);
        if (t.waitForScreens !== true) fails.push(`${t.id}: not waitForScreens`);
        if (t.showCountdown) fails.push(`${t.id}: shows a countdown`);
        if (!String(t.condition || '').includes(`!globalVars.${recovered}`)) fails.push(`${t.id}: not gated on not ${recovered}`);
        // The outcome chat opens once on a global change, not on the read global, gated on not read.
        const chat = allMaps.find(({ m }) => /^global_variable_changed:/.test(m.eventPattern || '') && m.conversationMode === 'phone-chat'
            && m.targetKnot && m.onceOnly === true && String(m.condition || '').includes('value === true'));
        if (!chat) return fails.concat(`${read}: no once-only phone chat opens before it`);
        out = chat.m.eventPattern.replace(/^global_variable_changed:/, '');
        const knot = chat.m.targetKnot;
        if (out === read) fails.push(`${t.id}: starts on ${out}, the global that opens the outcome, not on one the outcome sets`);
        if (globals[out] !== false) fails.push(`${out}: not declared false`);
        const gated = (m) => { const c = String(m.condition || ''); return c.includes(`!globalVars.${read}`) && c.includes(`!globalVars.${recovered}`); };
        if (!gated(chat.m)) fails.push(`${chat.npc.id}: outcome chat not gated on not ${read} and not ${recovered}`);
        // The knot sets the read global (in the knot's text, stitches included).
        let ink = '';
        try { ink = readInk(chat.npc.storyPath); } catch (e) { ink = ''; }
        const body = knotText(ink, knot);
        if (!body) fails.push(`${chat.npc.id}: no ${knot} knot in its ink`);
        else if (!new RegExp(`~\\s*${read}\\s*=\\s*true`).test(body)) fails.push(`${chat.npc.id}: ${knot} does not set ${read}`);
        if (!new RegExp(`^VAR\\s+${read}\\s*=\\s*false`, 'm').test(ink)) fails.push(`${chat.npc.id}: ink does not declare ${read}`);
        // A reload in the window opens it again: a game_loaded chat to the same knot, not once-only.
        const sameChat = (m) => m.conversationMode === 'phone-chat' && m.targetKnot === knot;
        const reload = chat.npc.eventMappings.find(m => m.eventPattern === 'game_loaded' && sameChat(m));
        if (!reload) fails.push(`${chat.npc.id}: no game_loaded chat to ${knot}`);
        else {
            if (reload.onceOnly || reload.once || reload.maxTriggers) fails.push(`${chat.npc.id}: game_loaded chat is limited`);
            if (!String(reload.condition || '').includes(`globalVars.${out} === true`) || !gated(reload)) fails.push(`${chat.npc.id}: game_loaded chat not gated on ${out}, not ${read} and not ${recovered}`);
        }
        // A nudge timer on the out global sends an event that reopens the same knot, gated on not read.
        const nudge = (scenario.timers || []).find(n => n.startOnGlobal === out && (n.actions || []).some(a => a.type === 'emit_event'));
        if (!nudge) fails.push(`${out}: no nudge timer`);
        else {
            const ev = nudge.actions.find(a => a.type === 'emit_event').event_name;
            if (!String(nudge.condition || '').includes(`!globalVars.${read}`)) fails.push(`${nudge.id}: not gated on not ${read}`);
            if (nudge.waitForScreens !== true) fails.push(`${nudge.id}: not waitForScreens`);
            const reopen = chat.npc.eventMappings.find(m => m.eventPattern === ev && sameChat(m));
            if (!reopen) fails.push(`${nudge.id}: nothing reopens ${knot} on its event`);
            else if (!gated(reopen)) fails.push(`${chat.npc.id}: nudge chat not gated on not ${read} and not ${recovered}`);
        }
    }
    if (staged && fails.length) return fails;

    // The silent contact acts next to the prize room, only while carrying it: completes the last task,
    // or in a staged room sets the out global.
    const acts = (m) => staged ? (m.setGlobal && m.setGlobal[out] === true) : m.completeTask === last.taskId;
    const mappings = allMaps.filter(({ m }) => acts(m));
    if (!mappings.length) fails.push(`${last.taskId}: nothing completes it`);
    for (const { npc, m } of mappings) {
        const r = String(m.eventPattern || '').replace(/^room_entered:/, '');
        if (!String(m.eventPattern || '').startsWith('room_entered:') || !next.includes(r)) fails.push(`${npc.id}: completes ${last.taskId} outside a room next to ${prizeRoom}`);
        const cond = String(m.condition || '');
        if (!cond.includes(`globalVars.${taken} === true`) || !cond.includes(`!globalVars.${recovered}`)) fails.push(`${npc.id}: mapping for ${last.taskId} is not gated on ${taken} and not ${recovered}`);
        if (staged && !cond.includes(`!globalVars.${out}`)) fails.push(`${npc.id}: mapping for ${out} is not gated on not ${out}`);
        if (npc.displayName) fails.push(`${npc.id}: silent contact has a display name`);
    }
    for (const r of next) {
        if (!mappings.some(({ m }) => m.eventPattern === `room_entered:${r}`)) fails.push(`${r}: next to ${prizeRoom} but has no mapping for ${last.taskId}`);
    }

    // No sample flag in what the player is told to do or in the credits.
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
        const fails = checkEnding(loaded[name], STAGED.has(name));
        assert.ok(fails.length === 0, `${name}: ${fails.join('; ')}`);
    });
}

test('the check fails when the ending is missing or broken (altered copies in memory)', () => {
    for (const [name, base] of Object.entries(loaded)) {
    const staged = STAGED.has(name);
    const clone = () => JSON.parse(JSON.stringify(base));
    const aimOf = (s) => s.objectives.find(a => a.missionConclusion);
    const lastOf = (s) => endingTask(s, aimOf(s).tasks);
    const npcMaps = (s) => Object.values(s.rooms).flatMap(r => (r.npcs || []).flatMap(n => n.eventMappings || []));

    const cases = {
        'no objectives': (s) => { delete s.objectives; },
        'last task not locked': (s) => { lastOf(s).status = 'active'; },
        'no credits': (s) => { delete s.music; },
        'no completer': (s) => { for (const r of Object.values(s.rooms)) delete r.npcs; },
        'ungated completer': (s) => { for (const m of npcMaps(s)) m.condition = 'true'; },
        'completer in the prize room': (s) => {
            const id = aimOf(s).tasks.find(t => t.onComplete && t.onComplete.unlockTask === lastOf(s).taskId).targetItemIds[0];
            for (const m of npcMaps(s)) m.eventPattern = `room_entered:${roomHolding(s, id)}`;
        },
        'flag in a task title': (s) => { aimOf(s).tasks[0].title += ' flag{x}'; },
    };
    const outTimer = (s) => (s.timers || []).find(t => (t.actions || []).some(a => a.type === 'complete_task' && a.taskId === lastOf(s).taskId));
    const outChat = (s) => npcMaps(s).find(m => m.onceOnly && m.conversationMode === 'phone-chat' && /^global_variable_changed:/.test(m.eventPattern || ''));
    const outOf = (s) => outChat(s).eventPattern.replace(/^global_variable_changed:/, '');
    const readOf = (s) => outTimer(s).startOnGlobal;
    const nudgeTimer = (s) => (s.timers || []).find(t => (t.actions || []).some(a => a.type === 'emit_event'));
    if (staged) Object.assign(cases, {
        'timer removed': (s) => { s.timers = s.timers.filter(t => t !== outTimer(s)); },
        'timer without waitUntilIdle': (s) => { delete outTimer(s).waitUntilIdle; },
        'timer without waitForScreens': (s) => { delete outTimer(s).waitForScreens; },
        'timer not gated on the finish': (s) => { outTimer(s).condition = 'true'; },
        'timer starts on the out global, before the outcome is read': (s) => { outTimer(s).startOnGlobal = outOf(s); },
        'no outcome chat': (s) => { for (const m of npcMaps(s)) if (m.conversationMode === 'phone-chat') delete m.conversationMode; },
        'outcome chat not gated on read': (s) => { const m = outChat(s); m.condition = m.condition.replace(` && !globalVars.${readOf(s)}`, ''); },
        'no reload chat': (s) => { for (const m of npcMaps(s)) if (m.eventPattern === 'game_loaded') m.eventPattern = 'never'; },
        'reload chat once-only': (s) => { for (const m of npcMaps(s)) if (m.eventPattern === 'game_loaded') m.onceOnly = true; },
        'reload chat not gated on read': (s) => {
            const read = readOf(s);
            for (const m of npcMaps(s)) if (m.eventPattern === 'game_loaded') m.condition = m.condition.replace(` && !globalVars.${read}`, '');
        },
        'no nudge timer': (s) => { s.timers = s.timers.filter(t => t !== nudgeTimer(s)); },
        'nudge event reopens nothing': (s) => { nudgeTimer(s).actions.find(a => a.type === 'emit_event').event_name = 'nothing_listens'; },
        'doorway mapping not gated on the out global': (s) => {
            const out = outOf(s);
            for (const m of npcMaps(s)) if (m.setGlobal && m.setGlobal[out]) m.condition = m.condition.replace(` && !globalVars.${out}`, '');
        },
        'doorway completes the task directly too': (s) => {
            const out = outOf(s);
            for (const m of npcMaps(s)) if (m.setGlobal && m.setGlobal[out]) m.completeTask = lastOf(s).taskId;
        },
    });
    for (const [label, alter] of Object.entries(cases)) {
        const s = clone();
        alter(s);
        assert.ok(checkEnding(s, staged).length > 0, `${name}: altered copy passed: ${label}`);
    }
    // The outcome knot must set the read global: the same file with that line taken out fails.
    if (staged) {
        const s = clone();
        const read = readOf(s);
        const noSet = (p) => inkSource(p).replace(new RegExp(`~\\s*${read}\\s*=\\s*true`, 'g'), '');
        assert.ok(checkEnding(s, staged, noSet).length > 0, `${name}: altered copy passed: outcome knot does not set the read global`);
    }
    // A staged room checked as a direct one fails, so the staged shape cannot slip into the others.
    if (staged) assert.ok(checkEnding(clone(), false).length > 0, `${name}: staged room passed the direct check`);
    assert.equal(checkEnding(base, staged).length, 0, 'the real file still passes after cloning');
    }
});
