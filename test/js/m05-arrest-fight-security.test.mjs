// m05 arrest route, Torres punched before Security has collected him (M08 walk hostile v2 review, M1).
// A walk cut short by a fight reports no npc_arrived or npc_left (npc-walk.js), so the arrest chain,
// which waits on those, would stall with a hostile Torres and no Security. The punch latches
// torres_arrest_fight, which walks Security in; his arrival walks Torres out (a hostile fades where he
// stands) and the npc_left rows hide and collect him. Also the act-1 sighting (torres_seen) punched on
// his way through: counted as seen and hidden on the next corridor entry.
// Evaluates the real rendered mappings against a small model of the walk engine.
// Run with: node test/js/m05-arrest-fight-security.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function render() {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      d, _ = render_erb_to_json(${JSON.stringify(join(root, 'scenarios/m05_insider_trading/scenario.json.erb'))}, {}, include_rendered: true)
      puts JSON.generate(d)`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' }, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

const scenario = skip ? null : render();
const npcs = scenario ? Object.entries(scenario.rooms).flatMap(([roomId, r]) => (r.npcs || []).map(n => ({ ...n, roomId }))) : [];
const npc = id => npcs.find(n => n.id === id);

// The NPC condition grammar: && of !, ===, !== terms on globalVars.x, data.x and value.
function evalCond(cond, { globalVars = {}, data = {}, value } = {}) {
    if (cond === undefined || cond === '') return true;
    const val = x => {
        x = x.trim();
        if (x === 'true') return true;
        if (x === 'false') return false;
        const q = x.match(/^'(.*)'$/);
        if (q) return q[1];
        if (x === 'value') return value;
        if (x.startsWith('globalVars.')) return globalVars[x.slice(11)];
        if (x.startsWith('data.')) return data[x.slice(5)];
        throw new Error('bad term ' + x);
    };
    return cond.split('&&').every(t => {
        t = t.trim();
        let neg = false;
        if (t.startsWith('!') && !t.startsWith('!=')) { neg = true; t = t.slice(1).trim(); }
        const m = t.match(/^(.+?)\s*(===|!==)\s*(.+)$/);
        const r = m ? (m[2] === '===' ? val(m[1]) === val(m[3]) : val(m[1]) !== val(m[3])) : !!val(t);
        return neg ? !r : r;
    });
}

// The walk engine, as far as these rows need it (npc-walk.js):
// - walkIn on a hidden NPC starts a walk (recorded visible at once); on one walking in, nothing; on one
//   walking out, it turns back; on one standing visible, npc_arrived how 'already' only with arriveIfPresent.
// - walkOut on a conscious hostile fades it where it stands, then hides it with npc_left. Otherwise a walk
//   starts (a KO'd body is cleared in the end too); on a hidden NPC, nothing.
// - a punch or KO mid walk ends the walk with no event, unless the walk began on an NPC already in that state.
function makeGame(globals = {}) {
    const ids = ['david_torres', 'qdc_vault_guard', 'torres_seen'];
    const g = {
        torres_identified: true, torres_called_in: false, final_choice: '', vault_walkin_done: true,
        vault_chat_started: true, torres_collected: false, torres_arrest_fight: false, torres_ko: false,
        torres_sighted: false, envelope_posted: false, ...globals
    };
    const st = Object.fromEntries(ids.map(id => [id, { visible: false, walk: null, hostile: false, ko: false }]));
    const fired = new Set();
    const log = [];
    function walkIn(id, o = {}) {
        const s = st[id];
        if (s.walk?.dir === 'in') return;
        if (s.walk?.dir === 'out') { s.walk = { dir: 'in', hostileAtStart: s.hostile, koAtStart: s.ko }; s.visible = true; return; }
        if (s.visible) { if (o.arriveIfPresent) emit(`npc_arrived:${id}`, { how: 'already' }); return; }
        s.visible = true;
        s.walk = { dir: 'in', hostileAtStart: s.hostile, koAtStart: s.ko };
        log.push(['walkIn', id]);
    }
    function walkOut(id) {
        const s = st[id];
        // A walk-out already going is kept, unless he turned hostile since it began (npc-walk ends it and fades him)
        if (s.walk?.dir === 'out' && !(s.hostile && !s.ko && !s.walk.hostileAtStart)) return;
        if (!s.visible) return;
        log.push(['walkOut', id]);
        // A conscious hostile fades where he stands; a KO before the fade ends keeps the body (npc-walk m3)
        if (s.hostile && !s.ko) { s.walk = { dir: 'out', hostileAtStart: true, koAtStart: false, fade: true }; return; }
        s.walk = { dir: 'out', hostileAtStart: s.hostile, koAtStart: s.ko };
    }
    function setVisible(id, v) {
        const s = st[id];
        s.walk = null;
        s.visible = v;
    }
    function emit(event, data = {}, value) {
        for (const id of ids) {
            (npc(id).eventMappings || []).forEach((m, i) => {
                if (m.eventPattern !== event) return;
                const key = `${id}#${i}`;
                if (m.onceOnly && fired.has(key)) return;
                if (!evalCond(m.condition, { globalVars: g, data, value })) return;
                if (m.onceOnly) fired.add(key);
                for (const [k, v] of Object.entries(m.setGlobal || {})) {
                    const changed = g[k] !== v;
                    g[k] = v;
                    if (changed) emit(`global_variable_changed:${k}`, { name: k, value: v }, v);
                }
                if (m.walkIn) walkIn(id, m.walkIn);
                if (m.walkOut) walkOut(id);
                if (m.setVisible !== undefined) setVisible(id, m.setVisible);
            });
        }
    }
    return {
        g, st, log, emit,
        choose(fate) { g.final_choice = fate; emit('global_variable_changed:final_choice', {}, fate); },
        // The walk in progress reaches its end
        finish(id) {
            const s = st[id];
            const w = s.walk;
            assert.ok(w, `${id} is walking`);
            s.walk = null;
            if (w.dir === 'in') emit(`npc_arrived:${id}`, { how: 'walked' });
            else { s.visible = false; emit(`npc_left:${id}`, { how: 'walked' }); }
        },
        punch(id = 'david_torres') {
            const s = st[id];
            if (s.hostile) return;
            s.hostile = true;
            // The engine's order: the mappings run inside the punch, and the next tick ends the walk
            emit('npc_hostile_state_changed', { npcId: id, isHostile: true });
            if (s.walk && !s.walk.hostileAtStart && !s.walk.koAtStart) s.walk = null;   // 'hostile', no event
        },
        knockOut(id = 'david_torres') {
            const s = st[id];
            s.ko = true;
            if (s.walk && !s.walk.koAtStart) s.walk = null;   // 'ko', no event
            if (id === 'david_torres') { g.torres_ko = true; }
            emit(`npc_ko:${id}`, { npcId: id });
        },
        // Page reload: globals and recorded visibility are kept, walks and once-only marks are not. The
        // player starts elsewhere; a still-hostile Torres is announced again when his room loads.
        reload() {
            fired.clear();
            for (const id of ids) st[id].walk = null;
            emit('game_loaded');
        },
        enterVault() {
            emit('room_entered:data_center');
            if (st.david_torres.hostile && !st.david_torres.ko && st.david_torres.visible) {
                emit('npc_hostile_state_changed', { npcId: 'david_torres', isHostile: true, restored: true });
            }
        }
    };
}

// Run every walk still going to its end, as the engine would; at most a few rounds.
function settle(game) {
    for (let i = 0; i < 6; i++) {
        const walking = Object.keys(game.st).filter(id => game.st[id].walk);
        if (!walking.length) return;
        for (const id of walking) if (game.st[id].walk) game.finish(id);
    }
    assert.fail('walks never settle');
}

function assertCollected(game, what) {
    const t = game.st.david_torres, sec = game.st.qdc_vault_guard;
    assert.equal(game.g.torres_collected, true, `${what}: torres_collected`);
    assert.equal(t.visible, false, `${what}: Torres is gone`);
    assert.equal(sec.visible, false, `${what}: Security has left`);
    assert.equal(game.log.filter(l => l[0] === 'walkIn' && l[1] === 'qdc_vault_guard').length, 1, `${what}: Security walks in once`);
}

// After the choice he walks into the vault (10b); arrival brings Security, whose arrival walks him out.
function arrest() {
    const game = makeGame();
    game.choose('arrest');
    assert.equal(game.st.david_torres.walk?.dir, 'in', 'the arrest walk-in starts');
    return game;
}

test('no fight: unchanged, Security comes on his arrival and they both leave', { skip }, () => {
    const game = arrest();
    settle(game);
    assertCollected(game, 'no fight');
    assert.equal(game.g.torres_arrest_fight, false);
});

test('punched mid walk-in: Security walks in at once, Torres fades out, both gone, collected', { skip }, () => {
    const game = arrest();
    game.punch();
    assert.equal(game.st.david_torres.visible, true, 'he stays in the fight');
    assert.equal(game.g.torres_arrest_fight, true);
    assert.equal(game.st.qdc_vault_guard.walk?.dir, 'in', 'Security is on his way');
    settle(game);
    assertCollected(game, 'mid walk-in');
});

test('punched once he is standing there, before Security arrives: one Security walk-in, collected', { skip }, () => {
    const game = arrest();
    game.finish('david_torres');
    assert.equal(game.st.qdc_vault_guard.walk?.dir, 'in');
    game.punch();
    settle(game);
    assertCollected(game, 'standing');
});

test('punched on his way out with Security there: Security arrives again and Torres is taken', { skip }, () => {
    const game = arrest();
    game.finish('david_torres');
    game.finish('qdc_vault_guard');
    assert.equal(game.st.david_torres.walk?.dir, 'out', 'Security\'s arrival walks him out');
    game.punch();
    assert.equal(game.st.david_torres.walk?.fade, true, 'fading where he stands');
    settle(game);
    assertCollected(game, 'walk-out');
});

test('knocked out at each point: collected, and Security still comes and goes', { skip }, () => {
    const points = {
        'mid walk-in': g => g,
        standing: g => { g.finish('david_torres'); return g; },
        'walk-out': g => { g.finish('david_torres'); g.finish('qdc_vault_guard'); return g; }
    };
    for (const [what, at] of Object.entries(points)) {
        const game = at(arrest());
        game.punch();
        game.knockOut();
        assert.equal(game.g.torres_collected, true, `${what}: the KO row collects him`);
        settle(game);
        // Knocked out while fading on his way out, the body stays (npc-walk), and Security stands by it
        // until the player leaves and comes back, as after any KO; the hide twins clear both.
        game.emit('room_entered');
        game.enterVault();
        assert.equal(game.st.david_torres.visible, false, `${what}: Torres is gone after a room change`);
        assert.equal(game.st.qdc_vault_guard.visible, false, `${what}: Security has left`);
        assert.equal(game.log.filter(l => l[0] === 'walkIn' && l[1] === 'qdc_vault_guard').length, 1, `${what}: one Security walk-in`);
    }
});

test('reload mid fight, before Security arrives: back in the vault, Security finishes the job', { skip }, () => {
    const game = arrest();
    game.punch();
    game.reload();   // Security's walk-in was recorded visible at its trigger
    game.enterVault();
    settle(game);
    assertCollected(game, 'reload');
});

test('reload after a punch on the way out: the same', { skip }, () => {
    const game = arrest();
    game.finish('david_torres');
    game.finish('qdc_vault_guard');
    game.punch();
    game.reload();
    game.enterVault();
    settle(game);
    assert.equal(game.g.torres_collected, true);
    assert.equal(game.st.qdc_vault_guard.visible, false);
});

test('the called-in route never uses the arrest-fight rows', { skip }, () => {
    const game = makeGame({ torres_called_in: true, final_choice: 'arrest' });
    game.st.david_torres.visible = true;
    game.punch();
    assert.equal(game.g.torres_arrest_fight, false);
    for (const m of npc('qdc_vault_guard').eventMappings.concat(npc('david_torres').eventMappings)) {
        if (/torres_arrest_fight/.test(m.condition || '') || m.setGlobal?.torres_arrest_fight !== undefined) {
            assert.match(m.condition, /torres_called_in !== true/, m._comment);
        }
    }
});

test('a calm Torres re-entering the vault is not walked out by a leftover row (v2 m1)', { skip }, () => {
    const game = makeGame({ final_choice: 'arrest', torres_called_in: true, torres_fought: true });
    game.st.david_torres.visible = true;
    game.enterVault();
    assert.equal(game.log.filter(l => l[0] === 'walkOut' && l[1] === 'david_torres').length, 0);
});

test('new rows sit last in their lists; the new global is declared false', { skip }, () => {
    const t = npc('david_torres').eventMappings, sec = npc('qdc_vault_guard').eventMappings, seen = npc('torres_seen').eventMappings;
    assert.equal(t.at(-1).eventPattern, 'npc_ko:david_torres', 'Torres keeps no npc_hostile_state_changed row');
    assert.equal(sec.at(-3).setGlobal?.torres_arrest_fight, true);
    assert.equal(sec.at(-2).eventPattern, 'global_variable_changed:torres_arrest_fight');
    assert.equal(sec.at(-1).eventPattern, 'room_entered:data_center');
    assert.equal(seen.at(-1).setGlobal?.torres_sighted, true);
    assert.equal(scenario.globalVariables.torres_arrest_fight, false);
});

test('act-1 sighting punched on his way through: counted as seen, hidden on the next corridor entry', { skip }, () => {
    const game = makeGame({ torres_identified: false, vault_walkin_done: false, vault_chat_started: false });
    game.emit('room_entered:main_corridor');
    assert.equal(game.st.torres_seen.walk?.dir, 'in');
    game.punch('torres_seen');
    assert.equal(game.g.torres_sighted, true);
    game.emit('room_entered:main_corridor');
    assert.equal(game.st.torres_seen.visible, false, 'no second Torres in the corridor');
    game.reload();
    game.emit('room_entered:main_corridor');
    assert.equal(game.st.torres_seen.visible, false);
});
