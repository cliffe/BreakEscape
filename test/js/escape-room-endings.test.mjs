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
// A room that ends on opening a locked container and then reading what was in it goes in
// ENDS_ON_UNLOCK_WAIT: the prize task is the unlock_object task. A first timer on its global sets a
// "texted" global once the player is idle with no window open, a phone contact's last text goes out on
// that global, and a second timer on it completes the last task, so the credits never cover the prize
// and wait a fixed time after the last text was sent (the toasts after the prize can hide it a while).
// Failure messages name ids only, never scenario text.
// Run with: node test/js/escape-room-endings.test.mjs
// One room only: ENDINGS_ROOM=<name> node test/js/escape-room-endings.test.mjs

import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const inkjs = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const Story = inkjs.Story || inkjs.default.Story;

// cybok_heist ends with a hand-over to a person instead, checked by checkHandOver below.
const ROOMS = [
    'biometric_breach',
    'crypto1_captain_meow',
    'crypto2_rsa_asymmetric',
    'crypto3_aes_symmetric',
    'crypto4_encoding_encryption',
].filter(n => !process.env.ENDINGS_ROOM || n === process.env.ENDINGS_ROOM);
assert.ok(ROOMS.length, 'ENDINGS_ROOM names no room in the list');

// Rooms whose ending shows an outcome before the credits: the doorway mapping sets an "out" global
// instead of completing the last task, and a phone chat opens on that global. The outcome knot sets a
// "read" global, and a timer on that completes the last task once the player is idle with no window
// open (so the credits never come before the outcome or across the chat). A reload with "out" set and
// "read" not opens the chat again on game_loaded, and a nudge timer on "out" reopens it once if the
// player closed it on the first text. Every other room must use the direct completer.
const STAGED = new Set(['biometric_breach']);

// Empty for now: kept for a room whose last task is the container's own unlock, with no wait after it.
const ENDS_ON_UNLOCK = new Set([]);
const ENDS_ON_UNLOCK_WAIT = new Set(['crypto2_rsa_asymmetric']);
const ENDS_ON_TALK = new Set(['crypto1_captain_meow', 'crypto3_aes_symmetric', 'crypto4_encoding_encryption']);
const endingKind = (name) => ({ staged: STAGED.has(name), endsOnUnlock: ENDS_ON_UNLOCK.has(name), endsOnUnlockWait: ENDS_ON_UNLOCK_WAIT.has(name), endsOnTalk: ENDS_ON_TALK.has(name) });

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
export function checkEnding(scenario, { staged = false, endsOnUnlock = false, endsOnUnlockWait = false, endsOnTalk = false, readInk = readInkFile } = {}) {
    const fails = [];
    const aim = (scenario.objectives || []).find(a => a.missionConclusion);
    if (!aim) return ['no aim with missionConclusion'];
    const tasks = aim.tasks || [];
    const last = endingTask(scenario, tasks);
    const prize = last && tasks.find(p => p.onComplete && p.onComplete.unlockTask === last.taskId);
    if (!prize) return [`${aim.aimId}: no locked last task that starts the credits and that another task unlocks`];
    if (!endsOnUnlock && !endsOnUnlockWait && !endsOnTalk && (prize.type !== 'collect_items' || !(prize.targetItemIds || []).length)) fails.push(`${prize.taskId}: not a collect_items task with targetItemIds`);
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
    if (endsOnUnlockWait) return fails.concat(unlockWaitEndingFails(scenario, prize, last, taken, recovered, readInk), flagFails(scenario, events));
    if (endsOnTalk) return fails.concat(talkEndingFails(scenario, last, readInk), flagFails(scenario, events));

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
        try { ink = readInk(String(chat.npc.storyPath).replace(/\.json$/, '.ink')); } catch (e) { ink = ''; }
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

// The prize task ticks on opening a locked container away from the start room. A text timer on its
// global sets one "texted" global once the player is idle and every window has closed: it waits out
// the container window (it opens up to 4 s after the unlock) and settles after the last window closes.
// A phone contact sends its last text once, on that global. One end timer, started on the texted
// global, completes the last task at least LAST_TEXT_READ_MS later, idle with no window open (a phone
// thread opened from the text holds it), with no countdown and only while the credits have not
// started; no mapping completes it. Only the text timer sets the texted global, and only the last
// task's onComplete sets the end global.
const LAST_TEXT_READ_MS = 10000;
const LAST_TEXT_DELAY_MAX_MS = 2000;

// Every place that sets a global apart from `own` (the one setGlobal map allowed to): setGlobal maps,
// set_global actions, setVariable (a map on a note's read or pickup, a name on a decode watch) and ink.
function globalSetters(scenario, name, own, readInk) {
    const found = [];
    const names = (v) => v === name || (v && typeof v === 'object' && name in v);
    const walk = (o, path) => {
        if (!o || typeof o !== 'object') return;
        if (!Array.isArray(o)) {
            if (o.setGlobal !== own && names(o.setGlobal)) found.push(path);
            if (names(o.setVariable)) found.push(path);
            if (o.type === 'set_global' && o.key === name) found.push(path);
        }
        for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
    };
    walk(scenario, 'scenario');
    for (const room of Object.values(scenario.rooms)) {
        for (const npc of room.npcs || []) {
            if (!npc.storyPath) continue;
            const ink = readInk(npc.storyPath);
            if (ink.includes(`set_global:${name}`) || new RegExp(`"VAR=":\\s*"${name}",\\s*"re":\\s*true`).test(ink)) found.push(`${npc.id}'s ink`);
        }
    }
    return found;
}

function unlockWaitEndingFails(scenario, prize, last, taken, recovered, readInk = readInkFile) {
    const fails = unlockEndingFails(scenario, prize);
    if (['unlock_object', 'collect_items', 'enter_room'].includes(last.type)) fails.push(`${last.taskId}: a ${last.type} task, so something other than the wait ticks it`);
    // completeTask may be a task id or a list of them.
    const completes = (m, id) => [].concat(m.completeTask ?? []).includes(id);
    for (const room of Object.values(scenario.rooms)) {
        for (const npc of room.npcs || []) {
            const maps = npc.eventMappings || [];
            if (maps.some(m => completes(m, prize.taskId))) fails.push(`${npc.id}: completes ${prize.taskId} without the container being opened`);
            if (maps.some(m => completes(m, last.taskId))) fails.push(`${npc.id}: completes ${last.taskId} without the wait`);
        }
    }
    // The end global is set by the last task's onComplete and nothing else in the scenario or the ink.
    const ownSet = last.onComplete && last.onComplete.setGlobal;
    for (const p of globalSetters(scenario, recovered, ownSet, readInk)) fails.push(`${p}: sets ${recovered} as well as ${last.taskId}`);
    const timers = (scenario.timers || []).filter(t => (t.actions || []).some(a => a.type === 'complete_task' && a.taskId === last.taskId));
    if (timers.length !== 1) return [...new Set(fails.concat(`${last.taskId}: needs exactly one timer that completes it`))];
    const [t] = timers;
    const waits = (x, minDelay, why) => {
        if (x.waitUntilIdle !== true) fails.push(`${x.id}: not waitUntilIdle`);
        if (x.waitForScreens !== true) fails.push(`${x.id}: not waitForScreens`);
        if (x.showCountdown) fails.push(`${x.id}: shows a countdown`);
        if (!(Number(x.delayMs) >= minDelay)) fails.push(`${x.id}: delayMs under ${minDelay}, ${why}`);
        if (!(Number(x.settleMs) > 0)) fails.push(`${x.id}: no settleMs after the last window closes`);
        if (x.condition !== `!globalVars.${recovered}`) fails.push(`${x.id}: condition is not exactly !globalVars.${recovered}`);
    };
    waits(t, LAST_TEXT_READ_MS, 'too short to read the last text');
    // The text timer: starts on the prize's global, sets exactly one texted global and does nothing else.
    const texters = (scenario.timers || []).filter(x => x !== t && x.startOnGlobal === taken && x.setGlobal
        && Object.values(x.setGlobal).some(v => v === true));
    if (texters.length !== 1) return [...new Set(fails.concat(`${taken}: needs exactly one timer that sets the texted global`))];
    const [tx] = texters;
    const textedVars = Object.keys(tx.setGlobal);
    if (textedVars.length !== 1 || tx.setGlobal[textedVars[0]] !== true) fails.push(`${tx.id}: should set exactly one global true and nothing else`);
    const texted = textedVars[0];
    if ((tx.actions || []).length) fails.push(`${tx.id}: has actions as well as its global`);
    if (texted === recovered || texted === taken) fails.push(`${tx.id}: sets ${texted}, not a global of its own`);
    if ((scenario.globalVariables || {})[texted] !== false) fails.push(`${texted}: not declared false`);
    waits(tx, 4000, 'shorter than the container window');
    if (t.startOnGlobal !== texted) fails.push(`${t.id}: does not start on ${texted}`);
    // Only the text timer sets the texted global (anything else could start the end timer early).
    for (const p of globalSetters(scenario, texted, tx.setGlobal, readInk)) fails.push(`${p}: sets ${texted} as well as ${tx.id}`);
    // A phone contact sends one text, once, on the texted global.
    const texts = [];
    for (const room of Object.values(scenario.rooms)) {
        for (const npc of room.npcs || []) {
            for (const m of npc.eventMappings || []) {
                if (m.eventPattern === `global_variable_changed:${texted}` && m.sendTimedMessage) texts.push({ npc, m });
            }
        }
    }
    if (texts.length !== 1) fails.push(`${texted}: needs exactly one text sent on it`);
    for (const { npc, m } of texts) {
        if (npc.npcType !== 'phone') fails.push(`${npc.id}: sends the last text but is not a phone contact`);
        if (m.onceOnly !== true) fails.push(`${npc.id}: last text not once-only`);
        if (m.condition !== 'value === true') fails.push(`${npc.id}: last text condition is not value === true`);
        if (!(Number(m.sendTimedMessage.delay || 0) <= LAST_TEXT_DELAY_MAX_MS)) fails.push(`${npc.id}: last text delayed over ${LAST_TEXT_DELAY_MAX_MS}, so the credits could cover it`);
        if (!String(m.sendTimedMessage.message || '').trim()) fails.push(`${npc.id}: last text is empty`);
    }
    return [...new Set(fails)];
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

// cybok_heist: the prize goes to a client in the start room. Taking the drive unlocks the hand-over,
// the hand-over unlocks the findings task, and the findings task sets the global that starts the
// credits. Both are completed in the client's ink; a phone contact in the start room completes both,
// in order, if the client is knocked out while the player holds the drive.
const HANDOVER = { room: 'cybok_heist', prize: 'take_cybok_hdd', handOver: 'leave_with_cybok_hdd', last: 'file_findings',
    taken: 'cybok_hdd_taken', recovered: 'cybok_hdd_recovered', client: 'rosa_fenwick', koGlobal: 'rosa_ko' };

export function checkHandOver(scenario, h = HANDOVER) {
    const fails = [];
    const aim = (scenario.objectives || []).find(a => a.missionConclusion);
    if (!aim) return ['no aim with missionConclusion'];
    const task = (id) => (aim.tasks || []).find(t => t.taskId === id);
    const prize = task(h.prize), handOver = task(h.handOver), last = task(h.last);
    if (!prize || !handOver || !last) return [`${aim.aimId}: missing ${h.prize}, ${h.handOver} or ${h.last}`];
    if (prize.type !== 'collect_items') fails.push(`${h.prize}: not collect_items`);
    if (prize.onComplete?.setGlobal?.[h.taken] !== true) fails.push(`${h.prize}: does not set ${h.taken}`);
    if (prize.onComplete?.unlockTask !== h.handOver) fails.push(`${h.prize}: does not unlock ${h.handOver}`);
    if (handOver.status !== 'locked') fails.push(`${h.handOver}: not locked`);
    if (handOver.onComplete?.unlockTask !== h.last) fails.push(`${h.handOver}: does not unlock ${h.last}`);
    if (handOver.onComplete?.setGlobal?.[h.recovered]) fails.push(`${h.handOver}: starts the credits early`);
    if (last.status !== 'locked') fails.push(`${h.last}: not locked`);
    if (last.onComplete?.setGlobal?.[h.recovered] !== true) fails.push(`${h.last}: does not set ${h.recovered}`);
    const globals = scenario.globalVariables || {};
    for (const g of [h.taken, h.recovered, h.koGlobal]) if (globals[g] !== false) fails.push(`${g}: not declared false`);

    const events = (scenario.music && scenario.music.events) || [];
    const creditsEvent = events.find(e => e.trigger === `global_variable_changed:${h.recovered}` && Array.isArray(e.credits) && e.credits.length);
    if (!creditsEvent) fails.push(`${h.recovered}: no music event with credits on its change`);
    else if (creditsEvent.condition !== 'value === true') fails.push(`${h.recovered}: credits event condition is not value === true`);

    const start = scenario.rooms?.[scenario.startRoom] || {};
    const client = (start.npcs || []).find(n => n.id === h.client);
    if (!client) fails.push(`${h.client}: not in the start room`);
    else if (client.globalVarOnKO !== h.koGlobal) fails.push(`${h.client}: globalVarOnKO is not ${h.koGlobal}`);

    // The KO fallback: start-room mappings that complete both tasks, in order, gated on the KO and the drive.
    const fallbacks = (start.npcs || []).filter(n => n.npcType === 'phone')
        .flatMap(n => (n.eventMappings || []).map(m => ({ n, m })))
        .filter(({ m }) => Array.isArray(m.completeTask) && m.completeTask.includes(h.last));
    for (const pattern of [`room_entered:${scenario.startRoom}`, `global_variable_changed:${h.koGlobal}`]) {
        if (!fallbacks.some(({ m }) => m.eventPattern === pattern)) fails.push(`${pattern}: no KO fallback mapping`);
    }
    for (const { n, m } of fallbacks) {
        if (JSON.stringify(m.completeTask) !== JSON.stringify([h.handOver, h.last])) fails.push(`${n.id}: KO fallback does not complete ${h.handOver} then ${h.last}`);
        const cond = String(m.condition || '');
        for (const part of [`globalVars.${h.koGlobal} === true`, `globalVars.${h.taken} === true`, `!globalVars.${h.recovered}`]) {
            if (!cond.includes(part)) fails.push(`${n.id}: KO fallback on ${m.eventPattern} is not gated on ${part}`);
        }
        if (n.displayName) fails.push(`${n.id}: silent contact has a display name`);
    }
    // Nothing else may complete the last task from a mapping (the old walk-out ending is gone).
    for (const room of Object.values(scenario.rooms || {})) {
        for (const npc of room.npcs || []) {
            for (const m of npc.eventMappings || []) {
                const ids = [].concat(m.completeTask || []);
                if ((ids.includes(h.handOver) || ids.includes(h.last)) && !fallbacks.some(f => f.m === m)) fails.push(`${npc.id}: ${m.eventPattern} completes the hand-over outside the KO fallback`);
            }
        }
    }
    if (JSON.stringify(creditsEvent?.credits || []).includes('flag{')) fails.push(`${h.recovered}: credits hold flag{`);
    return fails;
}

test(`${HANDOVER.room}: ending follows the hand-over pattern`, () => {
    const fails = checkHandOver(load(HANDOVER.room));
    assert.ok(fails.length === 0, `${HANDOVER.room}: ${fails.join('; ')}`);
});

test(`${HANDOVER.room}: the hand-over check fails on broken copies (altered in memory)`, () => {
    const base = load(HANDOVER.room);
    const aimOf = (s) => s.objectives.find(a => a.missionConclusion);
    const taskOf = (s, id) => aimOf(s).tasks.find(t => t.taskId === id);
    const maps = (s) => s.rooms[s.startRoom].npcs.flatMap(n => n.eventMappings || []);
    const cases = {
        'findings task not locked': (s) => { taskOf(s, HANDOVER.last).status = 'active'; },
        'hand-over starts the credits': (s) => { taskOf(s, HANDOVER.handOver).onComplete = { setGlobal: { [HANDOVER.recovered]: true } }; },
        'no KO fallback': (s) => { for (const n of s.rooms[s.startRoom].npcs) delete n.eventMappings; },
        'fallback out of order': (s) => { for (const m of maps(s)) m.completeTask = [HANDOVER.last, HANDOVER.handOver]; },
        'ungated fallback': (s) => { for (const m of maps(s)) m.condition = 'true'; },
        'old walk-out ending': (s) => { s.rooms[s.startRoom].npcs[0].eventMappings.push({ eventPattern: 'room_entered:admin_office', completeTask: HANDOVER.handOver }); },
        'client without KO global': (s) => { delete s.rooms[s.startRoom].npcs.find(n => n.id === HANDOVER.client).globalVarOnKO; },
    };
    for (const [label, alter] of Object.entries(cases)) {
        const s = JSON.parse(JSON.stringify(base));
        alter(s);
        assert.ok(checkHandOver(s).length > 0, `altered copy passed: ${label}`);
    }
    assert.equal(checkHandOver(base).length, 0, 'the real file still passes after cloning');
});

// cybok_heist's porter, letter, reading room and the globals Rosa's hints read. Ids only in messages.
const PORTER = { npc: 'winston_achebe', story: 'scenarios/cybok_heist/ink/winston.json', key: 'admin_office_key', koGlobal: 'porter_ko',
    caught: 'porter_caught_you', letter: 'head_letter', letterGlobal: 'letter_taken', readingRoom: 'reading_room',
    readingObjects: ['cybok_chart', 'cybok_areas_sheet', 'cyberchef_howto'],
    roomTasks: { enter_admin_office: 'admin_open', enter_professors_office: 'prof_open' },
    unlocks: { prof_pc: 'pc_open', prof_safe: 'safe_open' },
    declared: ['letter_taken', 'porter_read_letter', 'porter_lent_key', 'porter_caught_you', 'porter_ko', 'admin_open', 'prof_open', 'pc_open', 'safe_open'] };

export function checkPorter(scenario, p = PORTER) {
    const fails = [];
    const globals = scenario.globalVariables || {};
    for (const g of p.declared) if (globals[g] !== false) fails.push(`${g}: not declared false`);
    if (scenario.catchHint !== false) fails.push('catchHint: not false');

    const start = scenario.rooms?.[scenario.startRoom] || {};
    const allMaps = Object.values(scenario.rooms || {}).flatMap(r => (r.npcs || []).flatMap(n => n.eventMappings || []));
    const porter = (start.npcs || []).find(n => n.id === p.npc);
    if (!porter) return fails.concat(`${p.npc}: not in the start room`);
    if (porter.npcType !== 'person') fails.push(`${p.npc}: not a person NPC`);
    if (porter.storyPath !== p.story || (porter.currentKnot || 'start') !== 'start') fails.push(`${p.npc}: story or entry knot wrong`);
    if (porter.globalVarOnKO !== p.koGlobal) fails.push(`${p.npc}: globalVarOnKO is not ${p.koGlobal}`);
    if (!porter.spriteTalk || !porter.spriteVisemes) fails.push(`${p.npc}: _v2 sheet without explicit spriteTalk and spriteVisemes`);

    // The key he lends opens the admin office door.
    const key = (porter.itemsHeld || []).find(i => i.id === p.key);
    const door = Object.values(scenario.rooms || {}).find(r => r.requires === p.key);
    if (!key || key.type !== 'key') fails.push(`${p.npc}: does not hold key ${p.key}`);
    else if (!door || key.opens_lock !== door.requires) fails.push(`${p.key}: opens no door`);
    else if (JSON.stringify(key.keyPins) !== JSON.stringify(door.keyPins)) fails.push(`${p.key}: pins do not match the door`);

    // One catch: the mapping sets the global itself and stops firing once it is set.
    const catches = (porter.eventMappings || []).filter(m => m.eventPattern === 'lockpick_used_in_view');
    if (catches.length !== 1) fails.push(`${p.npc}: should have exactly one catch mapping`);
    for (const m of catches) {
        if (!String(m.condition || '').includes(`!globalVars.${p.caught}`)) fails.push(`${p.npc}: catch not gated on ${p.caught}`);
        if (m.setGlobal?.[p.caught] !== true) fails.push(`${p.npc}: catch does not set ${p.caught}`);
        if (m.conversationMode !== 'person-chat' || m.targetKnot !== 'caught') fails.push(`${p.npc}: catch does not open the caught knot`);
    }

    // The letter is a loose note in the start room; picking it up sets its global.
    const letter = (start.objects || []).find(o => o.id === p.letter);
    if (!letter || letter.type !== 'notes' || letter.takeable !== true) fails.push(`${p.letter}: not a takeable note in the start room`);
    if (!allMaps.some(m => m.eventPattern === 'item_picked_up:notes' && String(m.condition || '').includes(`'${p.letter}'`) && m.setGlobal?.[p.letterGlobal] === true)) {
        fails.push(`${p.letterGlobal}: no pickup mapping for ${p.letter}`);
    }

    // The reading room is open, joined to the start room both ways, and holds the chart, areas sheet and how-to.
    const reading = scenario.rooms?.[p.readingRoom];
    if (!reading) fails.push(`${p.readingRoom}: missing`);
    else {
        if (reading.locked) fails.push(`${p.readingRoom}: locked`);
        if (!neighbours(reading).includes(scenario.startRoom) || !neighbours(start).includes(p.readingRoom)) fails.push(`${p.readingRoom}: not joined to the start room both ways`);
        for (const id of p.readingObjects) if (!(reading.objects || []).some(o => o.id === id)) fails.push(`${id}: not in ${p.readingRoom}`);
    }

    // Task-state globals for the hints: room tasks set two, unlock mappings set two.
    const tasks = (scenario.objectives || []).flatMap(a => a.tasks || []);
    for (const [taskId, g] of Object.entries(p.roomTasks)) {
        if (tasks.find(t => t.taskId === taskId)?.onComplete?.setGlobal?.[g] !== true) fails.push(`${taskId}: does not set ${g}`);
    }
    const objects = Object.values(scenario.rooms || {}).flatMap(r => r.objects || []);
    for (const [itemId, g] of Object.entries(p.unlocks)) {
        if (!objects.some(o => o.id === itemId && o.locked)) fails.push(`${itemId}: no locked object with that id`);
        if (!allMaps.some(m => m.eventPattern === 'item_unlocked' && String(m.condition || '').includes(`'${itemId}'`) && m.setGlobal?.[g] === true)) fails.push(`${g}: no unlock mapping for ${itemId}`);
    }

    // Every global a credits line reads is declared.
    const events = (scenario.music && scenario.music.events) || [];
    for (const e of events) {
        for (const line of (e.credits || []).flatMap(c => c.lines || [])) {
            for (const [, g] of String(line.condition || '').matchAll(/globalVars\.(\w+)/g)) {
                if (!(g in globals)) fails.push(`${g}: read by a credits line but not declared`);
            }
        }
    }
    const creditGlobals = JSON.stringify(events.map(e => e.credits || []));
    for (const g of ['porter_lent_key', 'porter_read_letter', p.caught, p.koGlobal]) {
        if (!creditGlobals.includes(`globalVars.${g}`)) fails.push(`${g}: no credits line`);
    }
    return fails;
}

test(`${HANDOVER.room}: porter, letter, reading room and hint globals are wired`, () => {
    const fails = checkPorter(load(HANDOVER.room));
    assert.ok(fails.length === 0, `${HANDOVER.room}: ${fails.join('; ')}`);
});

test(`${HANDOVER.room}: the porter check fails on broken copies (altered in memory)`, () => {
    const base = load(HANDOVER.room);
    const porter = (s) => s.rooms[s.startRoom].npcs.find(n => n.id === PORTER.npc);
    const cases = {
        'catch not gated': (s) => { porter(s).eventMappings[0].condition = 'true'; },
        'catch sets nothing': (s) => { delete porter(s).eventMappings[0].setGlobal; },
        'key opens nothing': (s) => { porter(s).itemsHeld[0].opens_lock = 'nowhere'; },
        'porter without KO global': (s) => { delete porter(s).globalVarOnKO; },
        'catch hint left on': (s) => { delete s.catchHint; },
        'letter not takeable': (s) => { s.rooms[s.startRoom].objects.find(o => o.id === PORTER.letter).takeable = false; },
        'reading room cut off': (s) => { delete s.rooms[s.startRoom].connections.east; },
        'safe id gone': (s) => { for (const r of Object.values(s.rooms)) for (const o of r.objects || []) if (o.id === 'prof_safe') delete o.id; },
        'undeclared global': (s) => { delete s.globalVariables.porter_lent_key; },
    };
    for (const [label, alter] of Object.entries(cases)) {
        const s = JSON.parse(JSON.stringify(base));
        alter(s);
        assert.ok(checkPorter(s).length > 0, `altered copy passed: ${label}`);
    }
    assert.equal(checkPorter(base).length, 0, 'the real file still passes after cloning');
});

// cybok_heist's findings sort: every card has one best area, and the door card refuses two areas.
// The model has no imports, so it is loaded straight from its source.
const sortModel = await import('data:text/javascript,' + encodeURIComponent(
    readFileSync(join(root, 'public/break_escape/js/minigames/sort-drill/sort-drill-model.js'), 'utf8')));

export function checkCards(scenario) {
    const raw = (scenario.social?.exercises || []).find(e => e.id === 'cybok_findings')?.config;
    if (!raw) return ['cybok_findings: no config'];
    const config = sortModel.normaliseConfig(raw);
    const fails = [];
    if (config.cards.length !== 3 || (raw.cards || []).length !== 3) fails.push('cybok_findings: not three usable cards');
    if (!config.scored || !config.retryWrong) fails.push('cybok_findings: not a scored retry drill');
    for (const card of config.cards) {
        if (sortModel.answersOf(card).length !== 1) fails.push(`${card.id}: not exactly one best area`);
    }
    const door = config.cards.find(c => c.id === 'old_locks');
    if (!door) return fails.concat('old_locks: missing');
    for (const bin of ['human_factors', 'cryptography']) {
        if (sortModel.settles(config, door, bin)) fails.push(`old_locks: accepts ${bin}`);
        if (!door.wrongReasons?.[bin]) fails.push(`old_locks: no reason against ${bin}`);
    }
    if (sortModel.answersOf(door)[0] !== 'rmg') fails.push('old_locks: best area is not rmg');
    if (!sortModel.settles(config, door, 'aaa') || !sortModel.scoreCard(config, door, 'aaa').caution) fails.push('old_locks: aaa is not the close choice');
    return fails;
}

test(`${HANDOVER.room}: each findings card has one best area`, () => {
    const fails = checkCards(load(HANDOVER.room));
    assert.ok(fails.length === 0, `${HANDOVER.room}: ${fails.join('; ')}`);
});

test(`${HANDOVER.room}: the card check fails on broken copies (altered in memory)`, () => {
    const base = load(HANDOVER.room);
    const cardsOf = (s) => s.social.exercises[0].config.cards;
    const door = (s) => cardsOf(s).find(c => c.id === 'old_locks');
    const cases = {
        'two best areas': (s) => { cardsOf(s)[0].answer = ['cryptography', 'human_factors']; },
        'door accepts human factors': (s) => { door(s).acceptable.push('human_factors'); },
        'door accepts cryptography': (s) => { door(s).acceptable.push('cryptography'); },
        'any area accepted': (s) => { door(s).answer = ['human_factors', 'cryptography', 'aaa', 'rmg']; },
    };
    for (const [label, alter] of Object.entries(cases)) {
        const s = JSON.parse(JSON.stringify(base));
        alter(s);
        assert.ok(checkCards(s).length > 0, `altered copy passed: ${label}`);
    }
});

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
    // The doorway mappings only: they complete the last task, or in a staged room set the out global.
    const completers = (s) => npcMaps(s).filter(m => m.completeTask === lastOf(s).taskId || (kind.staged && m.setGlobal && m.setGlobal[outOf(s)] === true));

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
    else if (kind.endsOnUnlockWait) {
        const prizeOf = (s) => aimOf(s).tasks.find(t => t.onComplete && t.onComplete.unlockTask === lastOf(s).taskId);
        const waitTimer = (s) => (s.timers || []).find(t => (t.actions || []).some(a => a.type === 'complete_task' && a.taskId === lastOf(s).taskId));
        const textTimer = (s) => (s.timers || []).find(t => t !== waitTimer(s) && t.startOnGlobal === Object.keys(prizeOf(s).onComplete.setGlobal)[0] && t.setGlobal);
        const textedOf = (s) => Object.keys(textTimer(s).setGlobal)[0];
        const textMaps = (s) => npcMaps(s).filter(m => m.eventPattern === `global_variable_changed:${textedOf(s)}` && m.sendTimedMessage);
        const addContact = (s, taskId) => {
            Object.values(s.rooms)[0].npcs = [...(Object.values(s.rooms)[0].npcs || []), { id: 'x', eventMappings: [{ completeTask: taskId }] }];
        };
        Object.assign(cases, {
            'prize of another type': (s) => { prizeOf(s).type = 'enter_room'; },
            'container missing': (s) => { prizeOf(s).targetObject = 'no_such_object'; },
            'container open': (s) => { objectWithId(s, prizeOf(s).targetObject).object.locked = false; },
            'container in the start room': (s) => { s.startRoom = objectWithId(s, prizeOf(s).targetObject).room; },
            'prize completed by a contact': (s) => { addContact(s, prizeOf(s).taskId); },
            'last task completed by a contact': (s) => { addContact(s, lastOf(s).taskId); },
            'last task ticks on the unlock itself': (s) => {
                const p = prizeOf(s); Object.assign(lastOf(s), { type: 'unlock_object', targetObject: p.targetObject });
            },
            'timer removed': (s) => { s.timers = s.timers.filter(t => t !== waitTimer(s)); },
            'two timers complete it': (s) => { s.timers.push({ ...waitTimer(s), id: 'second' }); },
            'timer without waitUntilIdle': (s) => { delete waitTimer(s).waitUntilIdle; },
            'timer without waitForScreens': (s) => { delete waitTimer(s).waitForScreens; },
            'timer shows a countdown': (s) => { waitTimer(s).showCountdown = true; },
            'timer not gated on the finish': (s) => { waitTimer(s).condition = 'true'; },
            'timer gate made always true': (s) => { waitTimer(s).condition += ' || true'; },
            'timer starts on another global': (s) => { waitTimer(s).startOnGlobal = 'something_else'; },
            'timer fires inside the container window': (s) => { waitTimer(s).delayMs = 3999; },
            'timer has no delay': (s) => { delete waitTimer(s).delayMs; },
            'timer has no settle': (s) => { delete waitTimer(s).settleMs; },
            'timer settle of zero': (s) => { waitTimer(s).settleMs = 0; },
            'last task completed by a contact, as a list': (s) => {
                Object.values(s.rooms)[0].npcs = [...(Object.values(s.rooms)[0].npcs || []), { id: 'x', eventMappings: [{ completeTask: ['other', lastOf(s).taskId] }] }];
            },
            'prize completed by a contact, as a list': (s) => {
                Object.values(s.rooms)[0].npcs = [...(Object.values(s.rooms)[0].npcs || []), { id: 'x', eventMappings: [{ completeTask: [prizeOf(s).taskId] }] }];
            },
            'end global set by the prize too': (s) => {
                const end = Object.keys(lastOf(s).onComplete.setGlobal)[0];
                prizeOf(s).onComplete.setGlobal[end] = true;
            },
            'end global set by a contact': (s) => {
                const end = Object.keys(lastOf(s).onComplete.setGlobal)[0];
                Object.values(s.rooms)[0].npcs = [...(Object.values(s.rooms)[0].npcs || []), { id: 'x', eventMappings: [{ setGlobal: { [end]: true } }] }];
            },
            'end global set by a timer action': (s) => {
                const end = Object.keys(lastOf(s).onComplete.setGlobal)[0];
                waitTimer(s).actions.push({ type: 'set_global', key: end, value: true });
            },
            'end timer starts on the prize, not the text': (s) => { waitTimer(s).startOnGlobal = Object.keys(prizeOf(s).onComplete.setGlobal)[0]; },
            'end timer too short to read the text': (s) => { waitTimer(s).delayMs = 9999; },
            'text timer removed': (s) => { s.timers = s.timers.filter(t => t !== textTimer(s)); },
            'two text timers': (s) => { s.timers.push({ ...textTimer(s), id: 'second_text' }); },
            'text timer without waitForScreens': (s) => { delete textTimer(s).waitForScreens; },
            'text timer without waitUntilIdle': (s) => { delete textTimer(s).waitUntilIdle; },
            'text timer has no settle': (s) => { delete textTimer(s).settleMs; },
            'text timer inside the container window': (s) => { textTimer(s).delayMs = 3999; },
            'text timer not gated on the finish': (s) => { textTimer(s).condition = 'true'; },
            'text timer shows a countdown': (s) => { textTimer(s).showCountdown = true; },
            'text timer completes a task too': (s) => { textTimer(s).actions = [{ type: 'complete_task', taskId: 'other' }]; },
            'text timer sets two globals': (s) => { textTimer(s).setGlobal.extra_global = true; },
            'texted global undeclared': (s) => { delete s.globalVariables[textedOf(s)]; },
            'texted global set by a contact too': (s) => {
                Object.values(s.rooms)[0].npcs = [...(Object.values(s.rooms)[0].npcs || []), { id: 'x', eventMappings: [{ setGlobal: { [textedOf(s)]: true } }] }];
            },
            'texted global set by a timer action too': (s) => { waitTimer(s).actions.push({ type: 'set_global', key: textedOf(s), value: true }); },
            'texted global set by reading a note': (s) => { Object.values(s.rooms)[0].objects.push({ type: 'notes', id: 'x', onRead: { setVariable: { [textedOf(s)]: true } } }); },
            'texted global set by a decode watch': (s) => { Object.values(s.rooms)[0].objects.push({ type: 'notes', id: 'x', decodeWatch: { setVariable: textedOf(s) } }); },
            'end global set by reading a note': (s) => {
                const end = Object.keys(lastOf(s).onComplete.setGlobal)[0];
                Object.values(s.rooms)[0].objects.push({ type: 'notes', id: 'x', onRead: { setVariable: { [end]: true } } });
            },
            'last text sent too late to read': (s) => { for (const m of textMaps(s)) m.sendTimedMessage.delay = 2001; },
            'no text on the texted global': (s) => { for (const m of textMaps(s)) m.eventPattern = 'global_variable_changed:something_else'; },
            'two texts on the texted global': (s) => { const [m] = textMaps(s); Object.values(s.rooms)[0].npcs[0].eventMappings.push({ ...m }); },
            'last text not once-only': (s) => { for (const m of textMaps(s)) delete m.onceOnly; },
            'last text ungated': (s) => { for (const m of textMaps(s)) delete m.condition; },
        });
    }
    else Object.assign(cases, {
        'no completer': (s) => {
            const gone = new Set(completers(s));
            for (const r of Object.values(s.rooms)) for (const n of r.npcs || []) if (n.eventMappings) n.eventMappings = n.eventMappings.filter(m => !gone.has(m));
        },
        'ungated completer': (s) => { for (const m of completers(s)) m.condition = 'true'; },
        'completer in the prize room': (s) => {
            const id = aimOf(s).tasks.find(t => t.onComplete && t.onComplete.unlockTask === lastOf(s).taskId).targetItemIds[0];
            for (const m of completers(s)) m.eventPattern = `room_entered:${roomHolding(s, id)}`;
        },
    });
    const outTimer = (s) => (s.timers || []).find(t => (t.actions || []).some(a => a.type === 'complete_task' && a.taskId === lastOf(s).taskId));
    const outChat = (s) => npcMaps(s).find(m => m.onceOnly && m.conversationMode === 'phone-chat' && /^global_variable_changed:/.test(m.eventPattern || ''));
    const outOf = (s) => outChat(s).eventPattern.replace(/^global_variable_changed:/, '');
    const readOf = (s) => outTimer(s).startOnGlobal;
    const nudgeTimer = (s) => (s.timers || []).find(t => (t.actions || []).some(a => a.type === 'emit_event'));
    if (kind.staged) Object.assign(cases, {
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
        assert.ok(checkEnding(s, kind).length > 0, `${name}: altered copy passed: ${label}`);
    }
    // The outcome knot must set the read global: the same file with that line taken out fails.
    if (kind.staged) {
        const s = clone();
        const read = readOf(s);
        const noSet = (p) => readInkFile(p).replace(new RegExp(`~\\s*${read}\\s*=\\s*true`, 'g'), '');
        assert.ok(checkEnding(s, { ...kind, readInk: noSet }).length > 0, `${name}: altered copy passed: outcome knot does not set the read global`);
    }
    // Neither the end global nor the texted one may be set from the ink: an ink tag that sets it fails.
    if (kind.endsOnUnlockWait) {
        const s = clone();
        const end = Object.keys(lastOf(s).onComplete.setGlobal)[0];
        const texted = (s.timers || []).find(t => (t.actions || []).some(x => x.type === 'complete_task' && x.taskId === lastOf(s).taskId)).startOnGlobal;
        for (const g of [end, texted]) {
            const withTag = (p) => readInkFile(p) + `"#","^set_global:${g}:true","/#"`;
            assert.ok(checkEnding(s, { ...kind, readInk: withTag }).length > 0, `${name}: altered copy passed: ink sets ${g}`);
        }
    }
    // A staged room checked as a direct one fails, so the staged shape cannot slip into the others.
    if (kind.staged) assert.ok(checkEnding(clone(), { ...kind, staged: false }).length > 0, `${name}: staged room passed the direct check`);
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

// The credits open as soon as the last task is done, without waiting for the chat, so Hardwire's last line has to
// be read first: the task goes with the player's goodbye, and no line follows it.
for (const f of ['hardwire', 'hardwire_phone']) {
    const story = () => new Story(JSON.parse(readFileSync(join(root, `scenarios/lockpick_gauntlet/ink/${f}.json`), 'utf8').replace(/^\uFEFF/, '')));
    // Reads on to the next choices; returns the lines and the tags.
    const read = (s) => {
        const lines = [], tags = [];
        while (s.canContinue) { const t = s.Continue().trim(); if (t) lines.push(t); tags.push(...s.currentTags); }
        return { lines, tags: tags.map(t => t.trim()) };
    };
    const done = (r) => r.tags.includes('complete_task:report_in');
    const signOff = () => {
        const s = story();
        s.variablesState.record_secured = true;
        s.ChoosePathString('wrap_up');
        read(s);
        s.ChooseChoiceIndex(0);
        return { s, r: read(s) };
    };

    test(`lockpick_gauntlet ${f}: the last line waits for the player before the job is finished`, () => {
        const { s, r } = signOff();
        assert.equal(r.lines.length, 1, 'one last line');
        assert.ok(!done(r), 'the last task is finished before the last line is read');
        assert.equal(s.currentChoices.length, 1, 'no goodbye to tap');
        s.ChooseChoiceIndex(0);
        const end = read(s);
        assert.ok(done(end), 'the goodbye does not finish the last task');
        assert.ok(end.tags.includes('exit_conversation'), 'the goodbye does not close the chat');
        assert.deepEqual(end.lines, [], 'a line follows the last task, under the credits');
    });

    test(`lockpick_gauntlet ${f}: a chat closed on the last line can still finish the job`, () => {
        // Reopened from the saved place: the goodbye is still offered.
        const saved = signOff().s.state.toJson();
        const again = story();
        again.state.LoadJson(saved);
        assert.equal(again.currentChoices.length, 1, 'goodbye lost on reopening');
        again.ChooseChoiceIndex(0);
        assert.ok(done(read(again)), 'goodbye does nothing after reopening');
        // Started afresh, with the saved place lost: the hub leads back to the ending.
        const fresh = story();
        fresh.variablesState.record_secured = true;
        fresh.ChoosePathString('hub');
        read(fresh);
        const back = fresh.currentChoices.findIndex(c => String(c.sourcePath).startsWith('hub') && /hospital record/.test(c.text));
        assert.ok(back >= 0, 'the hub has no way back to the ending');
        fresh.ChooseChoiceIndex(back);
        read(fresh);
        fresh.ChooseChoiceIndex(0);
        assert.ok(!done(read(fresh)));
        fresh.ChooseChoiceIndex(0);
        assert.ok(done(read(fresh)), 'the job cannot be finished from the hub');
    });
}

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
