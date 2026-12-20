// R1 fix round (eh/plroutes-r1): the mail link log burns on one wrong flag, so its route to each of the three M cells
// closes with the burn (closedBy), and every one of those cells keeps a second route the burn cannot close.
// Also pins the second-route object text: it must fit any dealt value, so it names the link log and no value.
// Run with: bin/test-js test/js/lodge-proxy-log-burn-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const facts = sc.social.intelFacts;

// The engine's burn global has a colon, which no trigger condition (strict grammar) or DL7 gate can name, so a trigger
// copies it to a plain global and the routes close on that one.
const ENGINE_BURN = 'ops_flag_burned:members_proxy';
const BURN = 'lodge_proxy_log_burned';
const PROXY_CELLS = ['lodge_menon_m', 'lodge_wrona_m', 'lodge_hargreaves_m'];
const PROXY_TRIGGER = 't_lodge_pq_proxy_log';

function findObject(id) {
    let found = null;
    const walk = (n) => {
        if (!n || typeof n !== 'object' || found) return;
        if (Array.isArray(n)) { n.forEach(walk); return; }
        if (n.id === id && n.type) { found = n; return; }
        Object.values(n).forEach(walk);
    };
    walk(sc.rooms);
    return found;
}

test('the mail link log burns on a wrong flag, under the source name the closing global is built from', () => {
    const log = findObject('lodge_proxy_log');
    assert.ok(log, 'lodge_proxy_log exists');
    assert.equal(log.minigameData.burnOnWrongFlag, true);
    assert.equal(`ops_flag_burned:${log.minigameData.logSource}`, ENGINE_BURN);
    assert.equal(typeof log.minigameData.instructionText, 'string');
    assert.match(log.minigameData.instructionText, /wrong one locks the log/, 'the instruction warns it is one try');
    assert.equal(sc.globalVariables[ENGINE_BURN], false, 'the engine burn global is declared, starting false');
    assert.equal(sc.globalVariables[BURN], false, 'the closing global is declared, starting false');
});

test('a trigger copies the engine burn to the plain global, and the grant is gated on it', () => {
    const bridge = sc.triggers.find((t) => t.on === `global_variable_changed:${ENGINE_BURN}`);
    assert.ok(bridge, 'a trigger listens for the engine burn global');
    assert.deepEqual(bridge.where, { value: true });
    assert.deepEqual(bridge.actions, [{ type: 'set_global', key: BURN, value: true }]);
    const grant = sc.triggers.find((t) => t.id === PROXY_TRIGGER);
    assert.equal(grant.condition, `!globalVars.${BURN}`, 'a burned log grants nothing');
});

test('each proxy-log route closes with the burn, and each of its cells keeps a route the burn cannot close', () => {
    for (const cell of PROXY_CELLS) {
        const routes = facts[cell].deduction.routes;
        const proxy = routes.filter((x) => x.via === 'trigger' && x.id === PROXY_TRIGGER);
        assert.equal(proxy.length, 1, `${cell}: one proxy-log route`);
        assert.deepEqual(proxy[0].closedBy, [BURN], `${cell}: the proxy-log route is closed by the burn`);
        const open = routes.filter((x) => !(Array.isArray(x.closedBy) && x.closedBy.includes(BURN)));
        assert.ok(open.length >= 1, `${cell}: at least one route survives a burn`);
        assert.ok(open.every((x) => x.id !== PROXY_TRIGGER), `${cell}: the survivor is not the proxy log`);
    }
});

test('no other route of the lodge is closed by the burn global (it is the proxy log only)', () => {
    for (const [id, f] of Object.entries(facts)) {
        for (const route of (f.deduction && f.deduction.routes) || []) {
            if ([].concat(route.closedBy || []).includes(BURN)) {
                assert.ok(PROXY_CELLS.includes(id) && route.id === PROXY_TRIGGER, `${id}: ${route.id}`);
            }
        }
    }
});

test('the second-route objects name the link log and state no value (they fit any dealt value)', () => {
    const thermos = findObject('lodge_item_11');
    const printout = findObject('lodge_item_66');
    for (const [o, who] of [[thermos, /Wrona/], [printout, /Menon/]]) {
        assert.ok(o, 'object exists');
        assert.match(o.text, /link log/, `${o.id}: names the link log`);
        assert.match(o.text, who, `${o.id}: for that person's account`);
        assert.doesNotMatch(o.text, /unopened|never opened|opened|clicked|read it|read the/i, `${o.id}: no value in the text`);
    }
});
