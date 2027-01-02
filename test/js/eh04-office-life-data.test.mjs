// eh04_rlyeh office life, slice 1: data rules for the eight walkers, on the rendered mission.
// Each rule is a function returning "who field" problems, run on the render (must be empty) and on a
// tampered in-memory copy (must not be), so a rule that stops looking fails here.
// Failure messages name a person, room or object id and a field. Never print mission values.
// Run with: node test/js/eh04-office-life-data.test.mjs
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
const RENDER = 'begin; srand(1); puts ERB.new(STDIN.read).result(binding); rescue Exception => e; '
    + 'warn "eh04-render #{e.class} #{e.name if e.is_a?(NameError)}"; exit 1; end';

function render() {
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-rjson', '-e', RENDER],
        { input: readFileSync(join(root, 'scenarios/eh04_rlyeh/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error(`eh04 does not render: ${r.stderr.match(/^eh04-render .*$/m)?.[0] || `ruby status ${r.status}`}`);
    try { return JSON.parse(r.stdout); } catch { throw new Error('the eh04 render is not JSON'); }
}
const sc = render();

const SUSPECTS = ['solheim', 'ito', 'brooks', 'bell', 'karimi'];
const WALKERS = [...SUSPECTS, 'kit', 'captain', 'pilar'];
const AVOID = ['engine_room', 'basin', 'square', 'lab_hut', 'door_steps', 'run_deck', 'brig'];
const OWN_ROOM = { captain: 'captain_cabin', pilar: 'brig' };
const BRIDGE_PEOPLE = ['solheim', 'ito']; // the only ones with reload rows: their room loads with the game

// decayPerMin, urgentAt, jitterPct per need (OLB4b_REPORT "Need rates"); fresh_air is faster for brooks and kit, and
// rest for solheim, so her long sit-down in the mess comes round while the player is about.
const rate = (id, need) => ({
    tea: [4, 40, 0], fresh_air: [['brooks', 'kit'].includes(id) ? 6 : 4, 40, 12], rest: [id === 'solheim' ? 6 : 3, 35, 12],
    warmth: [6, 40, 12], log: [6, 40, 12], survey: [5, 40, 12], online: [25, 40, 12]
}[need]);
// home: room, x, y of the feet; the NPC's own position (spawn) is one tile above, unless spawn says otherwise.
// levels: starting levels. online: the two who sign in to the crew Wi-Fi.
const PEOPLE = {
    solheim: { home: ['bridge', 4.95, 3.7], minHomeS: 45, levels: { tea: 84, fresh_air: 60, rest: 80, log: 70 } },
    ito: { home: ['bridge', 7.4, 5.5], levels: { tea: 72, fresh_air: 84, rest: 80 } },
    brooks: { home: ['mess', 13.5, 4.8], levels: { tea: 60, fresh_air: 52, rest: 80, online: 73 } },
    // Marcus starts three tiles east of his laptop, so the player sees him walk to it.
    bell: { home: ['mess', 5.75, 4.2], spawn: [8.3, 3.3], minHomeS: 45, levels: { tea: 56, fresh_air: 72, rest: 80, survey: 80, online: 65 } },
    karimi: { home: ['open_deck', 4.4, 4.6], levels: { tea: 76, fresh_air: 56, warmth: 49 } },
    kit: { home: ['mess', 13.8, 6.1], levels: { tea: 44, fresh_air: 88, rest: 80 } },
    captain: { home: ['captain_cabin', 6.2, 3.45], levels: { tea: 70 } },
    pilar: { home: ['brig', 2.7, 5.95], levels: { tea: 70, rest: 80 } }
};
const PROPS = ['bridge_flask', 'brig_flask', 'cabin_kettle', 'mess_kettle', 'mess_heater'];
const MARKERS = ['bridge_lamp_warm', 'mess_bench_a', 'mess_bench_b', 'mess_bench_c', 'brig_stool_rest', 'deck_rail'];

const npcsOf = (s) => {
    const out = {};
    for (const [roomId, room] of Object.entries(s.rooms)) for (const n of room.npcs || []) out[n.id] = { n, roomId };
    return out;
};
const objectsOf = (s) => Object.entries(s.rooms).flatMap(([roomId, room]) => (room.objects || []).map((o) => ({ o, roomId })));
const meets = (o, need) => !!(o.affordance?.satisfies || []).includes(need);
const privateTo = (s, roomId) => s.rooms[roomId]?.needsPrivateTo;

/** The objects a person can get to that meet a need: an allowed room that is not somebody else's. */
function sourcesFor(s, id, need) {
    const { n } = npcsOf(s)[id];
    return objectsOf(s).filter(({ o, roomId }) => meets(o, need)
        && !(n.needsAvoidRooms || []).includes(roomId)
        && (!n.needsRooms?.length || n.needsRooms.includes(roomId))
        && (!privateTo(s, roomId) || privateTo(s, roomId).includes(id)));
}

const RULES = {
    'needs, rates and starting levels match the tables': {
        check(s) {
            const out = [], npcs = npcsOf(s);
            for (const id of WALKERS) {
                const n = npcs[id]?.n;
                if (!n) { out.push(`${id} missing`); continue; }
                const want = PEOPLE[id].levels;
                if (!same(Object.keys(n.needs || {}).sort(), Object.keys(want).sort())) out.push(`${id} needs list`);
                for (const [need, level] of Object.entries(want)) {
                    const got = n.needs?.[need] || {};
                    const [decay, urgent, jitter] = rate(id, need);
                    if (got.decayPerMin !== decay) out.push(`${id} ${need} decayPerMin`);
                    if (got.urgentAt !== urgent) out.push(`${id} ${need} urgentAt`);
                    if (got.jitterPct !== jitter) out.push(`${id} ${need} jitterPct`);
                    if (got.initial !== level) out.push(`${id} ${need} initial`);
                }
                if (n.needsMinHomeS !== (PEOPLE[id].minHomeS || 30)) out.push(`${id} needsMinHomeS`);
                const [room, x, y] = PEOPLE[id].home;
                if (!same(n.needsHome, { room, x, y })) out.push(`${id} needsHome`);
                if (npcs[id].roomId !== room) out.push(`${id} room`);
                const [spawnX, spawnY] = PEOPLE[id].spawn || [x, y - 1];
                if (n.position?.x !== spawnX || Math.abs(n.position?.y - spawnY) > 0.001) out.push(`${id} position`);
                if (s.globalVariables?.[`needs_hold_${id}`] !== true) out.push(`${id} needs_hold global`);
            }
            for (const [id, { n }] of Object.entries(npcs)) if (n.needs && !WALKERS.includes(id)) out.push(`${id} has needs but is not in the table`);
            if (s.officePresets !== true) out.push('mission officePresets');
            return out;
        },
        break: (s) => { npcsOf(s).brooks.n.needs.fresh_air.decayPerMin = 4; }
    },
    'tea rates and restores are identical over the five suspects (starting levels differ)': {
        check(s) {
            const npcs = npcsOf(s);
            const block = (id) => { const { initial, ...rest } = npcs[id].n.needs?.tea || {}; return rest; };
            const restores = (id) => [...new Set(sourcesFor(s, id, 'tea').map(({ o }) => o.affordance.restores))].sort();
            const out = [];
            for (const id of SUSPECTS) {
                if (!same(block(id), block(SUSPECTS[0]))) out.push(`${id} tea rates`);
                if (!same(restores(id), restores(SUSPECTS[0])) || restores(id).length !== 1) out.push(`${id} tea restores`);
            }
            return out;
        },
        break: (s) => { npcsOf(s).bell.n.needs.tea.decayPerMin += 1; }
    },
    'rest is identical over those who have it (solheim\'s rate aside)': {
        check(s) {
            const have = WALKERS.filter((id) => npcsOf(s)[id].n.needs?.rest);
            // Her rate is pinned by the rates rule above; everything else in her block must match the others'.
            const block = (id) => { const { decayPerMin, ...b } = npcsOf(s)[id].n.needs.rest; return id === 'solheim' ? b : { decayPerMin, ...b }; };
            const others = have.filter((id) => id !== 'solheim');
            const out = others.filter((id) => !same(block(id), block(others[0]))).map((id) => `${id} rest block`);
            const { decayPerMin, ...common } = block(others[0]);
            if (have.includes('solheim') && !same(block('solheim'), common)) out.push('solheim rest block');
            return out;
        },
        break: (s) => { npcsOf(s).kit.n.needs.rest.urgentAt += 1; }
    },
    'needs rows follow all older rows, in order, and every reload or room-entry resume checks muster and Door': {
        check(s) {
            const out = [], npcs = npcsOf(s);
            const open = ['globalVars.pq_last_bell !== true', 'globalVars.s_door_full !== true'];
            const terms = (c) => String(c || '').split('&&').map((t) => t.trim()).filter(Boolean).sort();
            for (const id of WALKERS) {
                const rows = npcs[id].n.eventMappings || [];
                const first = rows.findIndex((m) => m.needs !== undefined);
                if (first < 0) { out.push(`${id} has no needs rows`); continue; }
                // Rows added later go after the needs rows (saved once-only rows are keyed by their place), never among them.
                const mine = rows.filter((m) => m.needs !== undefined);
                if (rows.slice(first, first + mine.length).some((m) => m.needs === undefined)) out.push(`${id} a row without needs sits among the needs rows`);
                const set = mine.findIndex((m) => m.needs?.set), resume = mine.findIndex((m) => m.needs === 'resume');
                if (set < 0 || resume < 0 || set > resume) out.push(`${id} set does not come before resume`);
                for (const m of mine) {
                    if (m.needs !== 'resume' || !/^(game_loaded$|room_entered:)/.test(m.eventPattern)) continue;
                    if (!open.every((t) => terms(m.condition).includes(t))) out.push(`${id} a ${m.eventPattern.split(':')[0]} resume misses the muster or Door check`);
                }
                const home = PEOPLE[id].home[0];
                const call = 'globalVars.r_call_answered === true', told = 'globalVars.cap_rules_told === true';
                const bell = 'globalVars.pq_last_bell === true', door = 'globalVars.s_door_full === true';
                const row = (eventPattern, condition, needs) => ({ eventPattern, terms: terms(condition), needs });
                const gated = (c) => [c, ...open].join(' && ');
                const want = [
                    row('global_variable_changed:r_call_answered', call, { set: PEOPLE[id].levels }),
                    row('global_variable_changed:r_call_answered', call, 'resume'),
                    ...(BRIDGE_PEOPLE.includes(id) ? [row('game_loaded', gated(call), 'resume'), row('game_loaded', gated(told), 'resume')] : []),
                    row('global_variable_changed:pq_last_bell', bell, 'suspend_at_post'),
                    row('global_variable_changed:s_door_full', door, 'suspend_at_post'),
                    row(`room_entered:${home}`, gated(call), 'resume'),
                    row(`room_entered:${home}`, gated(told), 'resume'),
                    row(`room_entered:${home}`, bell, 'suspend_at_post'),
                    row(`room_entered:${home}`, door, 'suspend_at_post')
                ];
                if (mine.length !== want.length) out.push(`${id} number of needs rows`);
                want.forEach((w, i) => {
                    const m = mine[i];
                    if (!m) return;
                    if (m.eventPattern !== w.eventPattern) out.push(`${id} needs row ${i + 1} eventPattern`);
                    if (!same(terms(m.condition), w.terms)) out.push(`${id} needs row ${i + 1} condition`);
                    if (!same(m.needs, w.needs)) out.push(`${id} needs row ${i + 1} needs`);
                    if (m.onceOnly) out.push(`${id} needs row ${i + 1} onceOnly`);
                });
            }
            return out;
        },
        break: (s) => {
            const m = npcsOf(s).ito.n.eventMappings.find((r) => r.needs === 'resume' && r.eventPattern === 'game_loaded');
            m.condition = m.condition.replace(/&&\s*globalVars\.s_door_full !== true/, '');
        }
    },
    'the captain and Pilar keep to their rooms, and nobody else can go in': {
        check(s) {
            const out = [];
            for (const [id, room] of Object.entries(OWN_ROOM)) {
                if (!same(npcsOf(s)[id].n.needsRooms, [room])) out.push(`${id} needsRooms`);
                if (!same(privateTo(s, room), [id])) out.push(`${room} needsPrivateTo`);
            }
            for (const id of [...SUSPECTS, 'kit']) {
                const { n } = npcsOf(s)[id];
                if (!same([...(n.needsAvoidRooms || [])].sort(), [...AVOID].sort())) out.push(`${id} needsAvoidRooms`);
                if (Object.values(OWN_ROOM).some((r) => (n.needsRooms || []).includes(r) || n.needsKnownRooms?.[r])) out.push(`${id} is sent to a private room`);
            }
            return out;
        },
        break: (s) => { delete s.rooms.captain_cabin.needsPrivateTo; }
    },
    'no room on the avoid list has an object that meets a need (a private room keeps its own)': {
        check(s) {
            const needs = new Set(WALKERS.flatMap((id) => Object.keys(npcsOf(s)[id].n.needs || {})));
            return objectsOf(s).filter(({ o, roomId }) => AVOID.includes(roomId) && !privateTo(s, roomId) && [...needs].some((k) => meets(o, k)))
                .map(({ o, roomId }) => `${roomId} ${o.id || o.type} affordance`);
        },
        break: (s) => { (s.rooms.basin.objects ||= []).push({ id: 'test_obj', affordance: { satisfies: ['tea'] } }); }
    },
    'every need a person has is met by at least one object they can reach': {
        check(s) {
            return WALKERS.flatMap((id) => Object.keys(npcsOf(s)[id].n.needs || {})
                .filter((need) => sourcesFor(s, id, need).length === 0).map((need) => `${id} ${need} has no source`));
        },
        break: (s) => { s.rooms.brig.objects = s.rooms.brig.objects.filter((o) => o.id !== 'brig_flask'); }
    },
    'every flask, kettle, heater and marker is plain scenery: not notes, nothing to read (the heater hides the Wi-Fi box)': {
        check(s) {
            const out = [], all = objectsOf(s);
            const spot = all.find(({ o }) => o.id === 'mess_heater')?.o;
            if (!spot?.observations) out.push('mess_heater is a hiding spot with nothing to say so');
            for (const id of [...PROPS, ...MARKERS]) {
                const hit = all.find(({ o }) => o.id === id);
                if (!hit) { out.push(`${id} missing`); continue; }
                if (hit.o.type === 'notes') out.push(`${id} type`);
                if (id === 'mess_heater') continue;
                for (const field of ['observations', 'observationVariants', 'text', 'readable']) if (hit.o[field] !== undefined) out.push(`${id} ${field}`);
            }
            // a new flask, kettle or heater joins the list above by being caught here
            for (const { o } of all) if (/flask|kettle|heater/i.test(o.id || '') && o.affordance && !PROPS.includes(o.id)) out.push(`${o.id} not in the prop list`);
            return out;
        },
        break: (s) => { objectsOf(s).find(({ o }) => o.id === 'mess_kettle').o.observations = 'x'; }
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
        break: (s) => { s.chatter.rail.push('x'.repeat(41)); }
    }
};

// The needs the office presets meet (office-presets.js, the preset table; PLAN_eh04 section C). The table is not
// exported, so add a need here when a preset gains one.
const PRESET_NEEDS = ['work', 'caffeine'];
RULES['no crew need shares an id with an office preset need'] = {
    check(s) {
        return WALKERS.flatMap((id) => Object.keys(npcsOf(s)[id].n.needs || {})
            .filter((need) => PRESET_NEEDS.includes(need)).map((need) => `${id} ${need} is a preset need`));
    },
    break: (s) => { npcsOf(s).captain.n.needs.caffeine = {}; }
};

for (const [name, rule] of Object.entries(RULES)) {
    test(name, () => {
        const problems = rule.check(sc);
        assert.ok(problems.length === 0, `eh04: ${problems.join('; ')}`);
        const copy = structuredClone(sc);
        rule.break(copy);
        assert.ok(rule.check(copy).length > 0, 'this rule does not catch a tampered copy');
    });
}
