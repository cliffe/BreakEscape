// eh_lodge (EH1 small, part 1): the handler says once a game that one more mistake ends the evening. The count is the
// rite screen's (deduction_accusation.rb deduction_last_mistake): members wrongly accused, plus cultists helped by a
// hand-in that revealed them, where a reveal counts for the player only once its chat has ended (pq_ded_l_<s>_seen).
// One text at exactly three, none at two, none for a helper the player hasn't been shown, none once everyone is judged
// or the evening is over; never twice, and a reload neither repeats nor loses it. The go-below talk says the same line.
// Real code: the rendered scenario, npc-manager.js safeEvaluateCondition for mapping conditions, apply-actions.js
// applyActions with global-condition.js evaluateActionCondition for the action rows, and the compiled handler ink.
// Run with: node test/js/lodge-last-mistake-warning.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const js = join(root, 'public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');

globalThis.window = globalThis.window || {};
window.gameState = { globalVariables: {} };
const { safeEvaluateCondition } = await import('../../public/break_escape/js/systems/npc-manager.js');
await import('../../public/break_escape/js/utils/global-condition.js'); // sets window.evaluateActionCondition

// apply-actions.js with its imports stubbed; set_global's writeGlobal goes to the small game below
let writeHook = () => {};
const { applyActions } = await import(dataUrl(readFileSync(join(js, 'systems/apply-actions.js'), 'utf8')
    .split("'../utils/display-dashes.js'").join(`'${dataUrl('export const displayDashes = (s) => s;')}'`)
    .split("'../utils/escape-html.js'").join(`'${dataUrl('export const escapeHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/author-html.js'").join(`'${dataUrl('export const authorHtml = (s) => String(s == null ? "" : s);')}'`)
    .split("'../utils/conditional-text.js'").join(`'${dataUrl('export const resolveObjectField = (o, k) => o && o[k];')}'`)
    .split("'./global-writer.js'").join(`'${dataUrl('export function writeGlobal(k, v, o) { globalThis.__lmWrite(k, v, o); }')}'`)
    .split("'./social-intel.js'").join(`'${dataUrl('export function grantFact() {} export function readyToastText() { return ""; } export function readyToastTitle() { return ""; }')}'`)));
globalThis.__lmWrite = (k, v, o) => writeHook(k, v, o);

const { Story } = createRequire(import.meta.url)(join(root, 'public/break_escape/assets/vendor/ink.js'));
const compiled = readFileSync(join(root, 'scenarios/eh_lodge/ink/ded_l_handler.json'), 'utf8').replace(/^\uFEFF/, '');

const erb = readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8');
function render(fed) {
    const src = erb.replace(/<% cp_fed = (true|false) %>/, `<% cp_fed = ${fed} %>`);
    const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
        { input: src, encoding: 'utf8', env: plainRubyEnv(), maxBuffer: 1 << 28 });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
}

const LINE = "That's three mistakes tonight. One more and they'll finish the rite.";
const WHO = ['quayle', 'menon', 'oduya', 'wrona', 'hargreaves'];
const matches = (pattern, event) => pattern === event || (pattern.endsWith('*') && event.startsWith(pattern.slice(0, -1)));
const findKey = (o, key) => {
    if (!o || typeof o !== 'object') return undefined;
    if (key in o) return o[key];
    for (const v of Object.values(o)) { const f = findKey(v, key); if (f !== undefined) return f; }
    return undefined;
};

for (const fed of [true, false]) {
    const sc = render(fed);
    const handler = Object.values(sc.rooms).flatMap((rm) => rm.npcs || []).find((n) => n.id === 'ded_l_handler');
    const maps = handler.eventMappings;

    // A small game: saved globals, the handler's mappings as the engine runs them (onceOnly per page load).
    // Texts wait for a clear screen; skipIfGlobal is read when one would show (flush).
    function game(saved = {}, mappings = maps) {
        const G = { ...sc.globalVariables, lodge_evening_started: true, ...saved };
        window.gameState.globalVariables = G;
        const g = { G, texts: [], pending: [] };
        const fired = new Set();
        g.emit = (event, data = {}) => {
            mappings.forEach((m, i) => {
                if (!matches(m.eventPattern, event)) return;
                if (m.onceOnly && fired.has(i)) return;
                if (m.condition !== undefined && !safeEvaluateCondition(m.condition, data)) return;
                if (m.onceOnly) fired.add(i);
                for (const [k, v] of Object.entries(m.setGlobal || {})) G[k] = v;
                if (m.sendTimedMessage) g.pending.push(m.sendTimedMessage);
                if (m.actions) applyActions(m.actions, { source: 'event_mapping' });
            });
        };
        writeHook = (k, v, o) => {
            const changed = G[k] !== v;
            G[k] = v;
            if (changed || o?.emitAlways) g.emit(`global_variable_changed:${k}`, { name: k, value: v });
        };
        // A server or ink write, as the game applies it: the value, then its change event
        g.set = (k, v = true) => { const changed = G[k] !== v; G[k] = v; if (changed) g.emit(`global_variable_changed:${k}`, { name: k, value: v }); };
        g.flush = () => {
            for (const t of g.pending.splice(0)) if (G[t.skipIfGlobal] !== true) g.texts.push(t.message);
            return g.texts;
        };
        g.wrong = (s) => g.set(`pq_ded_l_${s}_wronged`);
        g.beat = (s) => { g.set(`pq_ded_l_${s}_revealed`); g.set(`pq_ded_l_${s}_beaten`); };
        g.handInnocent = (s) => g.set(`pq_ded_l_${s}_handed`);
        g.handCultist = (s) => { g.set(`pq_ded_l_${s}_handed`); g.set(`pq_ded_l_${s}_revealed`); };
        g.seen = (s) => g.set(`pq_ded_l_${s}_seen`);
        // One server write of several keys: every value is in place before the first change event
        g.batch = (...keys) => { for (const k of keys) G[k] = true; for (const k of keys) g.emit(`global_variable_changed:${k}`, { name: k, value: true }); };
        g.reload = () => game({ ...G }, mappings).load();
        g.load = () => { g.emit('game_loaded', {}); return g; };
        return g;
    }

    // The go-below talk under the same globals, through the compiled ink
    function goBelowLines(G) {
        const story = new Story(compiled);
        for (const k of Object.keys(G)) {
            if (typeof G[k] !== 'boolean') continue;
            try { story.variablesState[k] = G[k]; } catch (e) { /* not an ink VAR */ }
        }
        story.variablesState.rite_call = 0;
        story.ChoosePathString('go_below');
        const out = [];
        while (story.canContinue) out.push(story.Continue().trim());
        return out;
    }

    test(`three rows appended last, the text waits and is declared, cp_fed ${fed}`, () => {
        const rows = maps.slice(-3);
        assert.equal(rows[0].eventPattern, 'global_variable_changed:pq_ded_l_*');
        assert.equal(rows[1].eventPattern, 'global_variable_changed:lodge_last_mistake_due');
        assert.equal(rows[2].eventPattern, 'game_loaded');
        assert.equal(maps.filter((m) => m.sendTimedMessage?.message === LINE).length, 1);
        const t = rows[1].sendTimedMessage;
        assert.equal(t.waitUntilIdle, true);
        assert.ok(t.maxWaitMs >= 600000);
        assert.equal(rows[1].onceOnly, true);
        for (const k of ['lodge_last_mistake_due', 'lodge_last_mistake_told', 'lodge_gone_below', 'pq_finale', t.skipIfGlobal,
            ...WHO.flatMap((s) => [`lodge_judged_${s}`, `pq_ded_l_${s}_seen`, `pq_ded_l_${s}_handed`, `pq_ded_l_${s}_revealed`, `pq_ded_l_${s}_beaten`, `pq_ded_l_${s}_wronged`])]) {
            assert.ok(k in sc.globalVariables, `${k} declared`);
        }
        // Every action condition is in the strict grammar (a malformed one would silently never hold)
        for (const a of rows[0].actions) assert.equal(typeof window.parseActionCondition(a.condition), 'function', a.condition.slice(0, 80));
        assert.deepEqual(rows[2].actions, rows[0].actions);
        const fedAt = findKey(sc, 'fedAt');
        if (fedAt !== undefined) assert.equal(fedAt, 4, 'the count warns at fedAt - 1');
    });

    test(`three wrong accusations: one text at the third, none at two, cp_fed ${fed}`, () => {
        const g = game();
        g.wrong('quayle'); g.wrong('menon');
        assert.deepEqual(g.flush(), []);
        assert.equal(g.G.lodge_last_mistake_due, false);
        g.wrong('oduya');
        assert.deepEqual(g.flush(), [LINE]);
        assert.equal(g.G.lodge_last_mistake_told, true);
        g.beat('wrona'); g.seen('oduya');
        assert.deepEqual(g.flush(), [LINE], 'never twice');
    });

    test(`a mix: two wrong and a cultist helped, counted once the reveal chat ends, cp_fed ${fed}`, () => {
        const g = game();
        g.wrong('menon'); g.handCultist('wrona');
        assert.deepEqual(g.flush(), []);
        g.wrong('hargreaves');
        assert.deepEqual(g.flush(), [], 'the reveal chat has not ended');
        g.seen('wrona');
        assert.deepEqual(g.flush(), [LINE]);
        // the helper first, the third wrong last
        const h = game();
        h.handCultist('quayle'); h.seen('quayle'); h.wrong('oduya');
        assert.deepEqual(h.flush(), []);
        h.wrong('wrona');
        assert.deepEqual(h.flush(), [LINE]);
    });

    test(`gone below: a third mistake sends no text, cp_fed ${fed}`, () => {
        const third = (g) => { g.wrong('quayle'); g.wrong('menon'); g.set('lodge_gone_below'); g.wrong('oduya'); return g; };
        const g = third(game());
        assert.deepEqual(g.flush(), []);
        assert.equal(g.G.lodge_last_mistake_due, false);
        assert.deepEqual(g.reload().flush(), []);
        // The case bites: the same rows blind to lodge_gone_below (in memory only) do send it
        const blind = JSON.parse(JSON.stringify(maps).split('lodge_gone_below').join('lodge_never_set'));
        assert.deepEqual(third(game({}, blind)).flush(), [LINE]);
    });

    test(`the third mistake in one write, keys in reverse order: one text, cp_fed ${fed}`, () => {
        const g = game();
        g.wrong('quayle'); g.wrong('menon');
        g.batch('pq_ded_l_wrona_revealed', 'pq_ded_l_wrona_handed');
        assert.deepEqual(g.flush(), [], 'the reveal chat has not ended');
        g.seen('wrona');
        assert.deepEqual(g.flush(), [LINE]);
        const h = game();
        h.wrong('quayle'); h.wrong('menon');
        h.batch('pq_ded_l_oduya_wronged', 'pq_ded_l_oduya_revealed', 'pq_ded_l_oduya_beaten');
        assert.deepEqual(h.flush(), [LINE]);
    });

    test(`two only, and helpers the player hasn't been shown: no text, cp_fed ${fed}`, () => {
        const g = game();
        g.wrong('quayle'); g.handCultist('menon'); g.seen('menon');
        g.handInnocent('oduya'); g.handInnocent('wrona');
        assert.deepEqual(g.flush(), [], 'two mistakes, two innocents handed in');
        const h = game();
        h.wrong('quayle'); h.wrong('menon'); h.handInnocent('oduya');
        assert.deepEqual(h.flush(), [], 'a handed-in innocent is no mistake');
        h.set('pq_ded_l_oduya_seen'); // never written for an innocent; even so, not revealed means not counted
        assert.deepEqual(h.flush(), []);
        assert.notEqual(h.G.lodge_judged_oduya, 'mistake');
    });

    test(`everyone judged: no text, cp_fed ${fed}`, () => {
        const g = game();
        g.beat('wrona'); g.beat('hargreaves'); g.wrong('quayle'); g.wrong('menon');
        g.wrong('oduya');
        assert.deepEqual(g.flush(), []);
        // one beaten, one still unjudged: the text
        const h = game();
        h.beat('wrona'); h.wrong('quayle'); h.wrong('menon'); h.wrong('oduya');
        assert.deepEqual(h.flush(), [LINE]);
    });

    test(`a reload neither repeats the text nor loses it, cp_fed ${fed}`, () => {
        const g = game();
        g.wrong('quayle'); g.wrong('menon'); g.wrong('oduya');
        assert.deepEqual(g.flush(), [LINE]);
        const r = g.reload();
        r.wrong('wrona');
        assert.deepEqual(r.flush(), [], 'told already');
        // three mistakes written while the page was away: told on load
        const away = game({ pq_ded_l_quayle_wronged: true, pq_ded_l_menon_wronged: true, pq_ded_l_oduya_wronged: true }).load();
        assert.deepEqual(away.flush(), [LINE]);
        assert.deepEqual(away.reload().flush(), []);
        // revealed, reloaded before the reveal chat ends: nothing yet, then the text when the replayed chat ends
        const mid = game();
        mid.wrong('quayle'); mid.wrong('menon'); mid.handCultist('hargreaves');
        const back = mid.reload();
        assert.deepEqual(back.flush(), []);
        back.seen('hargreaves');
        assert.deepEqual(back.flush(), [LINE]);
    });

    test(`the evening over: no text, and a waiting text is dropped, cp_fed ${fed}`, () => {
        const g = game();
        g.wrong('quayle'); g.wrong('menon'); g.set('pq_finale');
        g.wrong('oduya');
        assert.deepEqual(g.flush(), []);
        assert.deepEqual(game({ ...g.G }).load().flush(), []);
        const h = game();
        h.wrong('quayle'); h.wrong('menon'); h.wrong('oduya');
        h.set('pq_finale');
        assert.deepEqual(h.flush(), [], 'skipped when it would show');
        // the fourth wrong and the finale in one server write, either order: never a text
        for (const order of [['w', 'f'], ['f', 'w']]) {
            const k = game({ pq_ded_l_quayle_wronged: true, pq_ded_l_menon_wronged: true });
            for (const o of order) if (o === 'w') { k.wrong('oduya'); k.wrong('wrona'); } else k.set('pq_finale');
            assert.deepEqual(k.flush(), [], order.join(''));
        }
    });

    test(`the go-below talk says the same line from the same count, cp_fed ${fed}`, () => {
        const three = { ...sc.globalVariables, pq_ded_l_quayle_wronged: true, pq_ded_l_menon_wronged: true, pq_ded_l_oduya_wronged: true };
        assert.equal(goBelowLines(three)[0], LINE);
        assert.notEqual(goBelowLines({ ...three, pq_ded_l_oduya_wronged: false })[0], LINE, 'two');
        assert.ok(!goBelowLines({ ...three, pq_ded_l_wrona_revealed: true, pq_ded_l_wrona_beaten: true,
            pq_ded_l_hargreaves_revealed: true, pq_ded_l_hargreaves_beaten: true }).includes(LINE), 'all judged');
        const mix = { ...sc.globalVariables, pq_ded_l_quayle_wronged: true, pq_ded_l_menon_wronged: true,
            pq_ded_l_wrona_handed: true, pq_ded_l_wrona_revealed: true };
        assert.ok(!goBelowLines(mix).includes(LINE), 'reveal chat not ended');
        assert.equal(goBelowLines({ ...mix, pq_ded_l_wrona_seen: true })[0], LINE);
        assert.equal(goBelowLines({ ...three, pq_ded_l_wrona_handed: true, pq_ded_l_hargreaves_handed: true })[0], LINE, 'handed-in innocents stay unjudged');
        assert.ok(!goBelowLines({ ...three, pq_ded_l_wrona_handed: true, pq_ded_l_wrona_revealed: true }).includes(LINE), 'server count four');
        assert.ok(!goBelowLines({ ...three, pq_finale: true }).includes(LINE));
    });
}
