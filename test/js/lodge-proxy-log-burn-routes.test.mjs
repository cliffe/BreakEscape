// R1 fix round (eh/plroutes-r1): the mail link log takes one flag and a wrong one burns it. It grants no casebook
// cell since the move to topic clues, so the old closedBy route checks are gone.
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
const ENGINE_BURN = 'ops_flag_burned:members_proxy';
const BURN = 'lodge_proxy_log_burned';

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
