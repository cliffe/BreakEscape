// A mistake never shuts a way in: the mail link log takes any number of wrong flags, the lodge's
// password policy sets no attempt limit, and the reset desk's three tries come back after a wait.
// (The file keeps its old name; the log used to burn on one wrong flag.)
// Run with: bin/test-js test/js/lodge-proxy-log-burn-routes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = rubySync(['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
    { input: readFileSync(join(root, 'scenarios/eh_lodge/scenario.json.erb'), 'utf8'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);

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

test('a wrong flag on the mail link log only says so', () => {
    const log = findObject('lodge_proxy_log');
    assert.ok(log, 'lodge_proxy_log exists');
    const data = log.minigameData;
    assert.equal(data.burnOnWrongFlag, undefined);
    assert.equal(data.burnMessage, undefined);
    assert.doesNotMatch(data.instructionText, /locks the log|one flag/);
    for (const key of ['named', 'unnamed']) {
        const note = data.wrongNotes?.[key];
        assert.ok(typeof note === 'string' && note.length > 0 && note.length <= 200, `wrongNotes.${key}`);
    }
    assert.equal(sc.globalVariables[`ops_flag_burned:${data.logSource}`], undefined);
    assert.equal(sc.globalVariables.lodge_proxy_log_burned, undefined);
});

test('no password or reset desk limit is permanent', () => {
    assert.equal(sc.policies.lodge_default.maxAttempts, undefined);
    const desk = sc.helpdesks.lodge_desk;
    assert.equal(desk.onFailGlobal, undefined);
    assert.equal(desk.maxTries, 3);
});

test('no keypad in the lodge sets its own try limit', () => {
    for (const id of ['lodge_till', 'wrona_tablet', 'lodge_oduya_phone', 'lodge_hargreaves_phone']) {
        const lock = findObject(id);
        assert.ok(lock, `${id} exists`);
        assert.equal(lock.maxAttempts, undefined, id);
    }
});

test('the log has several rows and only the anomaly was opened before the notice went out', () => {
    const data = findObject('lodge_proxy_log').minigameData;
    const rows = sc.logSources[data.logSource].seedRows;
    assert.ok(rows.length >= 5 && rows.length <= 6);
    assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
    const NOTICE_AT = '20:15';
    assert.deepEqual(rows.filter((row) => row.result === 'ok' && row.at < NOTICE_AT).map((row) => row.id), [data.anomaly.rowId]);
    // nothing else happens to a notice before it is sent
    assert.deepEqual(rows.filter((row) => row.at < NOTICE_AT).map((row) => row.id), [data.anomaly.rowId]);
    assert.ok(rows.every((row) => row.as === undefined), 'no row names a person');
    assert.doesNotMatch(data.instructionText, /\d\d:\d\d/);
});
