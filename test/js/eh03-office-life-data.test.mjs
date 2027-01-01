// eh03_dead_reckoning office life, slice 1: data rules for the six walkers, on the rendered mission.
// Each rule is a function returning "who field" problems, run on the render (must be empty) and on a
// tampered in-memory copy (must not be), so a rule that stops looking fails here.
// Failure messages name a person, room or object id and a field. Never print mission values.
// Run with: node test/js/eh03-office-life-data.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { isDeepStrictEqual as same } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

// Only the error class and the missing name ever leave ruby: a backtrace or source line would show mission text.
const RENDER = 'begin; srand(1); puts BreakEscape::ScenarioBinding.render(STDIN.read); rescue Exception => e; '
    + 'warn "eh03-render #{e.class} #{e.name if e.is_a?(NameError)}"; exit 1; end';

function render() {
    const r = spawnSync('/usr/bin/ruby', [`-r${join(root, 'lib/break_escape/scenario_binding')}`, '-e', RENDER],
        { input: readFileSync(join(root, 'scenarios/eh03_dead_reckoning/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`eh03 does not render: ${r.stderr.match(/^eh03-render .*$/m)?.[0] || `ruby status ${r.status}`}`);
    try { return JSON.parse(r.stdout); } catch { throw new Error('the eh03 render is not JSON'); }
}
const sc = render();

const WALKERS = ['dev', 'joan', 'conor', 'luis', 'beatrix', 'kit'];
const CABIN_OWNERS = ['dev', 'joan', 'conor', 'luis', 'beatrix'];   // Kit has no cabin
const AVOID = ['foredeck'];

// decayPerMin and urgentAt are the same for everyone (OLB3_REPORT "Need rates").
// online: Luis and Beatrix go online on their own device in the mess, in every game.
const RATES = { thirst: [5, 40], rest: [2, 40], chores: [4, 40], online: [45, 40] };
// need: [starting level, jitterPct]
const PEOPLE = {
    dev: { room: 'bridge', needs: { thirst: [55, 0], rest: [90, 12] }, knows: { mess: ['thirst'] } },
    joan: { room: 'engine_control', needs: { thirst: [46, 0], rest: [90, 12], chores: [70, 12] } },
    conor: { room: 'radio_room', needs: { thirst: [45, 0], rest: [88, 12] }, knows: { mess: ['thirst'] } },
    luis: { room: 'mess', needs: { thirst: [90, 12], rest: [86, 12], online: [62, 12] } },
    beatrix: { room: 'mess', needs: { thirst: [52, 0], rest: [92, 12], online: [50, 12] } },
    kit: { room: 'mess', needs: { thirst: [87, 12], rest: [94, 12], chores: [48, 0] }, position: [13.7, 4.6] }
};
// The objects office life added: [room, need, the one person it is private to or null].
const PROPS = {
    tea_urn: ['mess', 'thirst', null],
    mess_cot: ['mess', 'rest', 'kit'],
    engine_kettle: ['engine_control', 'thirst', 'joan'],
    engine_bench: ['engine_control', 'rest', 'joan'],
    ...Object.fromEntries(CABIN_OWNERS.map((id) => [`bunk_${id}`, [`cabin_${id}`, 'rest', id]]))
};
// Older objects that gained an affordance. They keep their own words.
const OLD_OBJECTS = { galley_counter: ['mess', 'thirst', null], bosun_locker: ['mess', 'chores', null], engine_clipboard: ['engine_control', 'chores', null],
    galley_tablet: ['mess', 'online', null], mess_pc: ['mess', 'online', null] };

const npcsOf = (s) => {
    const out = {};
    for (const [roomId, room] of Object.entries(s.rooms)) for (const n of room.npcs || []) out[n.id] = { n, roomId };
    return out;
};
const objectsOf = (s) => Object.entries(s.rooms).flatMap(([roomId, room]) => (room.objects || []).map((o) => ({ o, roomId })));
const objectById = (s, id) => objectsOf(s).find(({ o }) => o.id === id);
const meets = (o, need) => !!(o.affordance?.satisfies || []).includes(need);
const privateTo = (s, roomId) => s.rooms[roomId]?.needsPrivateTo;
const ownersOf = (o) => [o.owner].flat().filter(Boolean);
const terms = (c) => String(c || '').split('&&').map((t) => t.trim()).filter(Boolean).sort();
// From the first needs row to the last. New rows are only ever appended (the Wi-Fi catch, the favours), so others may follow.
const needsRows = (n) => {
    const rows = n.eventMappings || [], isNeeds = (m) => m.needs !== undefined;
    const first = rows.findIndex(isNeeds);
    return first < 0 ? [] : rows.slice(first, rows.findLastIndex(isNeeds) + 1);
};

/** The objects a person can get to that meet a need: not an avoided room, somebody else's room or somebody else's thing. */
function sourcesFor(s, id, need) {
    const { n } = npcsOf(s)[id];
    return objectsOf(s).filter(({ o, roomId }) => meets(o, need)
        && !(n.needsAvoidRooms || []).includes(roomId)
        && (!n.needsRooms?.length || n.needsRooms.includes(roomId))
        && (!privateTo(s, roomId) || privateTo(s, roomId).includes(id))
        && (!o.private || ownersOf(o).includes(id)));
}

// ---- the rows each person should carry, in order (OLB3_REPORT "Rows added to each person") ----
const NIGHT = 'globalVars.s_evening_started === true';
const forwardFlags = (id) => (id === 'kit' ? ['s_cap_forward'] : [`s_${id}_forward`, 's_cap_forward']);
const NOT_ALL_HANDS = 'globalVars.s_all_hands !== true';
const STARTING = [NIGHT, NOT_ALL_HANDS];   // the level-setting rows
const awake = (id) => [NIGHT, 'globalVars.pq_last_bell !== true', NOT_ALL_HANDS, ...forwardFlags(id).map((f) => `globalVars.${f} !== true`)];

function wantedRows(id) {
    const { room, needs } = PEOPLE[id];
    const set = { set: Object.fromEntries(Object.entries(needs).map(([k, [level]]) => [k, level])) };
    const offBridge = room !== 'bridge';
    const row = (eventPattern, condition, value, extra = {}) =>
        ({ eventPattern, terms: [condition].flat().sort(), needs: value, onceOnly: false, loaded: false, ...extra });
    const entered = `room_entered:${room}`;
    let rows;
    if (id === 'joan') {
        rows = [
            row(entered, STARTING, set, { onceOnly: true, joanOn: true }),
            row(entered, awake(id), 'resume'),
            row('game_loaded', [...awake(id), 'globalVars.s_joan_routine_on === true'], 'resume', { loaded: true })
        ];
    } else {
        rows = [
            row('global_variable_changed:s_evening_started', STARTING, set),
            row('global_variable_changed:s_evening_started', NIGHT, 'resume'),
            row('game_loaded', awake(id), 'resume', { loaded: offBridge }),
            ...(offBridge ? [row(entered, STARTING, set, { onceOnly: true }), row(entered, awake(id), 'resume')] : [])
        ];
    }
    for (const g of [...forwardFlags(id), 'pq_last_bell', 's_all_hands']) {
        const cond = `globalVars.${g} === true`;
        rows.push(row(`global_variable_changed:${g}`, cond, 'suspend_at_post'));
        rows.push(row('game_loaded', cond, 'suspend_at_post', { loaded: offBridge }));
        if (offBridge) rows.push(row(entered, cond, 'suspend_at_post'));
    }
    return rows;
}

const RULES = {
    'needs, rates and starting levels match the tables': {
        check(s) {
            const out = [], npcs = npcsOf(s);
            for (const id of WALKERS) {
                const n = npcs[id]?.n;
                if (!n) { out.push(`${id} missing`); continue; }
                const { room, needs, knows, position } = PEOPLE[id];
                if (!same(Object.keys(n.needs || {}).sort(), Object.keys(needs).sort())) out.push(`${id} needs list`);
                for (const [need, [level, jitter]] of Object.entries(needs)) {
                    const got = n.needs?.[need] || {};
                    const [decay, urgent] = RATES[need];
                    if (got.decayPerMin !== decay) out.push(`${id} ${need} decayPerMin`);
                    if (got.urgentAt !== urgent) out.push(`${id} ${need} urgentAt`);
                    if ((got.jitterPct ?? 0) !== jitter) out.push(`${id} ${need} jitterPct`);
                    if (got.initial !== level) out.push(`${id} ${need} initial`);
                }
                if (n.needsMinHomeS !== 30) out.push(`${id} needsMinHomeS`);
                if (npcs[id].roomId !== room) out.push(`${id} room`);
                if (n.needsHome?.room !== room) out.push(`${id} needsHome room`);
                if (n.needsHome?.x !== n.position?.x || !(Math.abs(n.position?.y + 1 - n.needsHome?.y) <= 0.001)) out.push(`${id} needsHome is not one tile below position`);
                if (position && (n.position?.x !== position[0] || n.position?.y !== position[1])) out.push(`${id} position`);
                if (!same(n.needsKnownRooms || {}, knows || {})) out.push(`${id} needsKnownRooms`);
                if (s.globalVariables?.[`needs_hold_${id}`] !== true) out.push(`${id} needs_hold global`);
            }
            for (const [id, { n }] of Object.entries(npcs)) if (n.needs && !WALKERS.includes(id)) out.push(`${id} has needs but is not in the table`);
            if (s.globalVariables?.s_joan_routine_on !== false) out.push('s_joan_routine_on global');
            if (s.globalVariables?.s_all_hands !== false) out.push('s_all_hands global');
            if (s.officePresets !== true) out.push('mission officePresets');
            return out;
        },
        break: (s) => { npcsOf(s).luis.n.needs.thirst.decayPerMin += 1; }
    },
    'rates are identical over the six (starting levels differ)': {
        check(s) {
            const npcs = npcsOf(s), out = [], seen = {};
            for (const id of WALKERS) for (const [need, block] of Object.entries(npcs[id].n.needs || {})) {
                const { initial, jitterPct, ...rates } = block;
                seen[need] ||= rates;
                if (!same(rates, seen[need])) out.push(`${id} ${need} rates`);
            }
            return out;
        },
        break: (s) => { npcsOf(s).kit.n.needs.rest.urgentAt += 1; }
    },
    'a need is restored by the same amount for everybody, wherever they meet it': {
        check(s) {
            const out = [], seen = {};
            for (const id of WALKERS) for (const need of Object.keys(npcsOf(s)[id].n.needs || {})) {
                for (const { o } of sourcesFor(s, id, need)) {
                    seen[need] ??= o.affordance.restores;
                    if (o.affordance.restores !== seen[need]) out.push(`${id} ${need} restores at ${o.id || o.type}`);
                }
            }
            return out;
        },
        break: (s) => { objectById(s, 'mess_cot').o.affordance.restores += 1; }
    },
    'needs rows are one block, in the listed order, each with its condition': {
        check(s) {
            const out = [], npcs = npcsOf(s);
            for (const id of WALKERS) {
                const mine = needsRows(npcs[id].n);
                if (!mine.length) { out.push(`${id} has no needs rows`); continue; }
                if (mine.some((m) => m.needs === undefined)) out.push(`${id} a row without needs sits among the needs rows`);
                const want = wantedRows(id);
                if (mine.length !== want.length) out.push(`${id} number of needs rows`);
                want.forEach((w, i) => {
                    const m = mine[i];
                    if (!m) return;
                    const at = `${id} needs row ${i + 1}`;
                    if (m.eventPattern !== w.eventPattern) out.push(`${at} eventPattern`);
                    if (!same(terms(m.condition), w.terms)) out.push(`${at} condition`);
                    if (!same(m.needs, w.needs)) out.push(`${at} needs`);
                    if (!!m.onceOnly !== w.onceOnly) out.push(`${at} onceOnly`);
                    if (!!m.fireOnlyWhenLoaded !== w.loaded) out.push(`${at} fireOnlyWhenLoaded`);
                    if (w.joanOn && m.setGlobal?.s_joan_routine_on !== true) out.push(`${at} setGlobal`);
                });
            }
            return out;
        },
        break: (s) => { const rows = npcsOf(s).conor.n.eventMappings; rows.splice(rows.findIndex((m) => m.needs !== undefined) + 1, 0, { eventPattern: 'x' }); }
    },
    'set comes before resume, and every reload or room-entry resume checks last bell and both forward flags': {
        check(s) {
            const out = [];
            for (const id of WALKERS) {
                const mine = needsRows(npcsOf(s)[id].n);
                const set = mine.findIndex((m) => m.needs?.set), resume = mine.findIndex((m) => m.needs === 'resume');
                if (set < 0 || resume < 0 || set > resume) out.push(`${id} set does not come before resume`);
                const open = awake(id).filter((t) => t !== NIGHT);
                if (id === 'joan') open.push('globalVars.s_joan_routine_on === true');
                for (const m of mine) {
                    if (m.needs !== 'resume' || !/^(game_loaded$|room_entered:)/.test(m.eventPattern)) continue;
                    const need = m.eventPattern === 'game_loaded' ? open : open.filter((t) => !t.includes('s_joan_routine_on'));
                    const has = terms(m.condition);
                    for (const t of need) if (!has.includes(t)) out.push(`${id} a ${m.eventPattern.split(':')[0]} resume does not check ${t.split(' ')[0].split('.')[1]}`);
                }
            }
            return out;
        },
        break: (s) => {
            const m = needsRows(npcsOf(s).joan.n).find((r) => r.needs === 'resume' && r.eventPattern === 'game_loaded');
            m.condition = m.condition.replace(/&&\s*globalVars\.s_joan_routine_on === true/, '');
        }
    },
    'no office-life condition reads pq_finale': {
        check(s) {
            return WALKERS.flatMap((id) => needsRows(npcsOf(s)[id].n)
                .filter((m) => /\bpq_finale\b/.test(`${m.eventPattern} ${m.condition || ''}`)).map(() => `${id} condition`));
        },
        break: (s) => { needsRows(npcsOf(s).beatrix.n)[0].condition += ' && globalVars.pq_finale !== true'; }
    },
    'nobody uses another person\'s cabin or private things': {
        check(s) {
            const out = [], npcs = npcsOf(s);
            for (const owner of CABIN_OWNERS) if (!same(privateTo(s, `cabin_${owner}`), [owner])) out.push(`cabin_${owner} needsPrivateTo`);
            for (const id of WALKERS) {
                const { n } = npcs[id];
                for (const owner of CABIN_OWNERS.filter((o) => o !== id)) {
                    const cabin = `cabin_${owner}`;
                    if ((n.needsRooms || []).includes(cabin) || n.needsKnownRooms?.[cabin]) out.push(`${id} is sent to ${cabin}`);
                }
            }
            for (const [id, [, , owner]] of Object.entries(PROPS)) {
                const o = objectById(s, id)?.o;
                if (!o) continue;
                if (!!o.private !== !!owner) out.push(`${id} private`);
                if (owner && !same(ownersOf(o), [owner])) out.push(`${id} owner`);
            }
            return out;
        },
        break: (s) => { delete s.rooms.cabin_luis.needsPrivateTo; }
    },
    'the foredeck is on everybody\'s avoid list and nothing there meets a need': {
        check(s) {
            const out = [], needs = new Set(Object.keys(RATES));
            if (!s.rooms.foredeck) out.push('foredeck missing');
            for (const id of WALKERS) if (!same(npcsOf(s)[id].n.needsAvoidRooms, AVOID)) out.push(`${id} needsAvoidRooms`);
            for (const { o, roomId } of objectsOf(s)) if (AVOID.includes(roomId) && [...needs].some((k) => meets(o, k))) out.push(`${roomId} ${o.id || o.type} affordance`);
            return out;
        },
        break: (s) => { (s.rooms.foredeck.objects ||= []).push({ id: 'test_obj', affordance: { satisfies: ['thirst'] } }); }
    },
    'every need a person has is met by at least one object they can reach': {
        check(s) {
            return WALKERS.flatMap((id) => Object.keys(npcsOf(s)[id].n.needs || {})
                .filter((need) => sourcesFor(s, id, need).length === 0).map((need) => `${id} ${need} has no source`));
        },
        break: (s) => { s.rooms.mess.objects = s.rooms.mess.objects.filter((o) => o.id !== 'mess_cot'); }
    },
    'each object that meets a need is listed, in its room, takes no carrying and meets that need': {
        check(s) {
            const out = [], table = { ...PROPS, ...OLD_OBJECTS };
            for (const [id, [room, need]] of Object.entries(table)) {
                const hit = objectById(s, id);
                if (!hit) { out.push(`${id} missing`); continue; }
                if (hit.roomId !== room) out.push(`${id} room`);
                if (!same([hit.o.affordance?.satisfies].flat(), [need])) out.push(`${id} satisfies`);
                if (hit.o.takeable !== false) out.push(`${id} takeable`);
            }
            for (const { o, roomId } of objectsOf(s)) {
                if (Object.keys(RATES).some((k) => meets(o, k)) && !(o.id in table)) out.push(`${o.id || `${roomId} ${o.type}`} not in the object table`);
            }
            return out;
        },
        break: (s) => { objectById(s, 'tea_urn').o.takeable = true; }
    },
    'no office-life prop is notes or has anything to read': {
        check(s) {
            const out = [];
            for (const id of Object.keys(PROPS)) {
                const o = objectById(s, id)?.o;
                if (!o) { out.push(`${id} missing`); continue; }
                if (o.type === 'notes') out.push(`${id} type`);
                for (const field of ['observations', 'observationVariants', 'text', 'readable']) if (o[field] !== undefined) out.push(`${id} ${field}`);
            }
            return out;
        },
        break: (s) => { objectById(s, 'engine_kettle').o.observations = 'x'; }
    },
    'chatter lines are 40 characters or fewer': {
        check(s) {
            const pools = Object.entries(s.chatter || {});
            const out = pools.length ? [] : ['mission has no chatter pool'];
            for (const [pool, lines] of pools) {
                if (!Array.isArray(lines)) { out.push(`${pool} is not a list of lines`); continue; }
                lines.forEach((l, i) => { if (typeof l !== 'string' || l.length > 40) out.push(`${pool} line ${i + 1} length`); });
            }
            return out;
        },
        break: (s) => { s.chatter.urn.push('x'.repeat(41)); }
    }
};

// The needs the office presets meet (office-presets.js, the preset table). The table is not exported, so add a
// need here when a preset gains one.
const PRESET_NEEDS = ['work', 'caffeine'];
RULES['no crew need shares an id with an office preset need'] = {
    check(s) {
        return WALKERS.flatMap((id) => Object.keys(npcsOf(s)[id].n.needs || {})
            .filter((need) => PRESET_NEEDS.includes(need)).map((need) => `${id} ${need} is a preset need`));
    },
    break: (s) => { npcsOf(s).dev.n.needs.caffeine = {}; }
};

for (const [name, rule] of Object.entries(RULES)) {
    test(name, () => {
        const problems = rule.check(sc);
        assert.ok(problems.length === 0, `eh03: ${problems.join('; ')}`);
        const copy = structuredClone(sc);
        rule.break(copy);
        assert.ok(rule.check(copy).length > 0, 'this rule does not catch a tampered copy');
    });
}
